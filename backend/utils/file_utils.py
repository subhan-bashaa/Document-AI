# utils/file_utils.py – PDF file validation utilities
#
# WHY THIS FILE EXISTS:
# We need to validate every uploaded file BEFORE saving it to disk.
# Centralizing validation here keeps route code clean and makes
# it easy to add more rules in the future.

from datetime import datetime, timezone
import hashlib
import os


# ── Constants ─────────────────────────────────────────────────────────────────

ALLOWED_EXTENSIONS = {"pdf"}

# Every valid PDF file starts with these bytes: "%PDF"
PDF_MAGIC_BYTES = b"%PDF"

# Maximum file name length (to prevent path traversal or file system issues)
MAX_FILENAME_LENGTH = 200


# ── Document ID & Safe Path Helpers ───────────────────────────────────────────

def compute_document_id(file_path: str) -> str:
    """
    Compute a stable, URL-safe document ID from a PDF file's SHA-256 hash.
    Format: "doc_<16 hex chars>".
    """
    hasher = hashlib.sha256()
    with open(file_path, "rb") as f:
        for block in iter(lambda: f.read(65536), b""):
            hasher.update(block)
    return f"doc_{hasher.hexdigest()[:16]}"


def get_uploaded_at_iso(file_path: str) -> str:
    """Return the file's modification timestamp as an ISO-8601 UTC string."""
    ts = os.path.getmtime(file_path)
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()


def list_disk_documents(upload_folder: str) -> list[dict]:
    """
    Return metadata for all valid PDFs currently stored in upload_folder:
    [{"document_id": ..., "name": ..., "path": ..., "size_mb": ..., "uploaded_at": ...}]
    """
    if not os.path.isdir(upload_folder):
        return []

    real_upload_dir = os.path.realpath(upload_folder)
    docs = []
    for entry in sorted(os.listdir(real_upload_dir)):
        if not entry.lower().endswith(".pdf"):
            continue
        candidate = os.path.realpath(os.path.join(real_upload_dir, entry))
        if not candidate.startswith(real_upload_dir + os.sep) or not os.path.isfile(candidate):
            continue
        try:
            docs.append({
                "document_id": compute_document_id(candidate),
                "name":        entry,
                "path":        candidate,
                "size_mb":     round(os.path.getsize(candidate) / (1024 * 1024), 2),
                "uploaded_at": get_uploaded_at_iso(candidate),
            })
        except OSError:
            continue
    return docs


def validate_document_ids(upload_folder: str, document_ids) -> tuple[bool, list[dict], str | None]:
    """
    Validate a list of document_ids against PDFs actually present on disk.

    Returns:
        (is_valid, resolved_docs, error_message)
    """
    if not isinstance(document_ids, list):
        return False, [], "'document_ids' must be a list of document IDs."

    disk_docs = list_disk_documents(upload_folder)
    by_id = {d["document_id"]: d for d in disk_docs}

    resolved = []
    seen = set()
    invalid = []
    for raw_id in document_ids:
        if not isinstance(raw_id, str) or not raw_id.strip():
            invalid.append(str(raw_id))
            continue
        doc_id = raw_id.strip()
        if doc_id not in by_id:
            invalid.append(doc_id)
            continue
        if doc_id not in seen:
            seen.add(doc_id)
            resolved.append(by_id[doc_id])

    if invalid:
        return False, [], f"Invalid or unavailable document ID(s): {', '.join(invalid)}"

    return True, resolved, None


def resolve_safe_pdf_path(upload_folder: str, document_ref: str) -> tuple[str | None, str | None]:
    """
    Safely resolve a document reference (either a stable document_id or a
    PDF filename) to an existing file inside upload_folder.

    Prevents path traversal by rejecting path separators/null bytes and
    verifying realpath containment within upload_folder.

    Returns:
        (real_file_path, filename) if found, else (None, None).
    """
    if not document_ref or not isinstance(document_ref, str):
        return None, None

    if not os.path.isdir(upload_folder):
        return None, None

    ref = document_ref.strip()
    if not ref or "\x00" in ref or "/" in ref or "\\" in ref or ".." in ref:
        return None, None

    real_upload_dir = os.path.realpath(upload_folder)

    # First check if ref matches a stored PDF filename directly
    for entry in os.listdir(real_upload_dir):
        if not entry.lower().endswith(".pdf"):
            continue
        candidate = os.path.realpath(os.path.join(real_upload_dir, entry))
        if not candidate.startswith(real_upload_dir + os.sep):
            continue
        if not os.path.isfile(candidate):
            continue
        if entry == ref:
            return candidate, entry

    # Otherwise check if ref matches a stable document_id (doc_<hash>)
    if ref.startswith("doc_"):
        for entry in os.listdir(real_upload_dir):
            if not entry.lower().endswith(".pdf"):
                continue
            candidate = os.path.realpath(os.path.join(real_upload_dir, entry))
            if not candidate.startswith(real_upload_dir + os.sep):
                continue
            if not os.path.isfile(candidate):
                continue
            try:
                if compute_document_id(candidate) == ref:
                    return candidate, entry
            except OSError:
                continue

    return None, None


# ── Validation Functions ───────────────────────────────────────────────────────

def has_allowed_extension(filename: str) -> bool:
    """
    Check that the filename ends with .pdf (case-insensitive).
    This is the first quick check — before reading any file bytes.

    Example:
        has_allowed_extension("report.pdf")  -> True
        has_allowed_extension("image.png")   -> False
        has_allowed_extension("tricky")      -> False
    """
    if not filename or "." not in filename:
        return False
    extension = filename.rsplit(".", 1)[1].lower()
    return extension in ALLOWED_EXTENSIONS


def is_valid_pdf_magic(file_storage) -> bool:
    """
    Read the first 4 bytes of the uploaded file to confirm it starts with %PDF.

    WHY: A user could rename a .jpg to .pdf and try to upload it.
    Checking the magic bytes catches this kind of trick.

    Args:
        file_storage: A Flask FileStorage object (from request.files).

    Returns:
        True if the file starts with PDF magic bytes, False otherwise.
    """
    # Read the first 4 bytes
    header = file_storage.stream.read(4)

    # IMPORTANT: Reset the stream back to position 0
    # Otherwise when we save the file, the first 4 bytes will be missing!
    file_storage.stream.seek(0)

    return header == PDF_MAGIC_BYTES


def is_filename_safe(filename: str) -> bool:
    """
    Make sure the filename does not contain path traversal characters.
    We never want a filename like "../../etc/passwd".

    Args:
        filename: The original filename from the upload.

    Returns:
        True if the filename is safe to use, False otherwise.
    """
    if not filename:
        return False

    # Reject filenames that are too long
    if len(filename) > MAX_FILENAME_LENGTH:
        return False

    # Reject path separators and other dangerous characters
    dangerous_chars = ["/", "\\", "..", "<", ">", ":", '"', "|", "?", "*"]
    for char in dangerous_chars:
        if char in filename:
            return False

    return True


def validate_pdf_upload(file_storage, max_size_bytes: int) -> dict:
    """
    Run ALL validation checks on an uploaded PDF file.

    This is the main function to call from the route.
    Returns a dict with:
        {
            "valid": True/False,
            "error": "human-readable error message or None"
        }

    Args:
        file_storage: Flask FileStorage object (from request.files["file"])
        max_size_bytes: Maximum allowed file size in bytes (from config)

    Example usage in a route:
        result = validate_pdf_upload(request.files["file"], config.MAX_UPLOAD_SIZE_BYTES)
        if not result["valid"]:
            return jsonify({"error": result["error"]}), 400
    """

    # ── Check 1: File was actually provided ──────────────────────────────────
    if file_storage is None:
        return {"valid": False, "error": "No file was provided. Please select a PDF to upload."}

    filename = file_storage.filename

    if not filename or filename.strip() == "":
        return {"valid": False, "error": "File has no name. Please select a valid PDF file."}

    # ── Check 2: Extension check ─────────────────────────────────────────────
    if not has_allowed_extension(filename):
        return {
            "valid": False,
            "error": f"Invalid file type. Only PDF files are accepted. Got: '{filename}'"
        }

    # ── Check 3: Filename safety ─────────────────────────────────────────────
    if not is_filename_safe(filename):
        return {
            "valid": False,
            "error": "Filename contains invalid characters. Please rename the file and try again."
        }

    # ── Check 4: PDF magic bytes (real content check) ────────────────────────
    if not is_valid_pdf_magic(file_storage):
        return {
            "valid": False,
            "error": "The uploaded file does not appear to be a valid PDF. Please check the file and try again."
        }

    # ── Check 5: File size ───────────────────────────────────────────────────
    # Seek to end to get file size, then reset
    file_storage.stream.seek(0, 2)   # Seek to end (os.SEEK_END = 2)
    file_size = file_storage.stream.tell()
    file_storage.stream.seek(0)      # Reset to beginning

    if file_size == 0:
        return {"valid": False, "error": "The uploaded PDF file is empty (0 bytes)."}

    if file_size > max_size_bytes:
        max_mb = max_size_bytes / (1024 * 1024)
        actual_mb = file_size / (1024 * 1024)
        return {
            "valid": False,
            "error": f"File too large ({actual_mb:.1f} MB). Maximum allowed size is {max_mb:.0f} MB."
        }

    # ── All checks passed ────────────────────────────────────────────────────
    return {"valid": True, "error": None}
