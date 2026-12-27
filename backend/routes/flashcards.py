# routes/flashcards.py – AI Flashcard Generator endpoints

from flask import Blueprint, jsonify, request

from config import config
from utils.file_utils import validate_document_ids
from utils.conversations import get_conversation
from utils.flashcards import (
    save_flashcard_set,
    list_flashcard_sets,
    get_flashcard_set,
    update_flashcard_progress,
    delete_flashcard_set,
)
from rag.flashcard_generator import (
    generate_flashcards,
    ALLOWED_COUNTS,
    ALLOWED_DIFFICULTIES,
    ALLOWED_CONTENT_TYPES,
)

flashcards_bp = Blueprint("flashcards", __name__)


@flashcards_bp.route("/flashcards/generate", methods=["POST"])
def create_flashcards():
    """POST /api/flashcards/generate — Generate grounded flashcards from selected PDFs."""
    data = request.get_json(silent=True) or {}

    document_ids = data.get("document_ids", [])
    valid, resolved_docs, err = validate_document_ids(config.UPLOAD_FOLDER, document_ids)
    if not valid:
        return jsonify({"error": err, "status": "error"}), 400
    if not resolved_docs:
        return jsonify({
            "error":  "Please select at least one PDF document to generate flashcards.",
            "status": "error",
        }), 400

    try:
        num_cards = int(data.get("num_cards", 10))
    except (TypeError, ValueError):
        return jsonify({"error": "num_cards must be 5, 10, 15, or 20.", "status": "error"}), 400
    if num_cards not in ALLOWED_COUNTS:
        return jsonify({"error": "num_cards must be 5, 10, 15, or 20.", "status": "error"}), 400

    difficulty = str(data.get("difficulty", "medium")).strip().lower()
    if difficulty not in ALLOWED_DIFFICULTIES:
        return jsonify({"error": "difficulty must be easy, medium, or hard.", "status": "error"}), 400

    content_type = str(data.get("content_type", "mixed")).strip().lower()
    if content_type not in ALLOWED_CONTENT_TYPES:
        return jsonify({
            "error":  "Invalid content_type.",
            "status": "error",
        }), 400

    conversation_id = data.get("conversation_id") or None
    if conversation_id and not get_conversation(conversation_id):
        conversation_id = None

    provider_override = data.get("provider")
    if provider_override not in (None, "groq", "gemini"):
        provider_override = None

    try:
        generated = generate_flashcards(
            resolved_docs=resolved_docs,
            num_cards=num_cards,
            difficulty=difficulty,
            content_type=content_type,
            provider_override=provider_override,
        )
    except ValueError as ve:
        return jsonify({"error": str(ve), "status": "error"}), 400
    except Exception as e:
        print(f"[ERROR] Flashcard generation failed: {e}")
        return jsonify({"error": f"Failed to generate flashcards: {str(e)}", "status": "error"}), 500

    doc_names = [d["name"] for d in resolved_docs]
    doc_ids = [d["document_id"] for d in resolved_docs]
    title_docs = doc_names[0] if len(doc_names) == 1 else f"{doc_names[0]} + {len(doc_names) - 1} more"
    title = str(data.get("title") or f"{content_type.replace('_', ' ').title()} — {title_docs}").strip()[:140]

    saved = save_flashcard_set(
        title=title,
        document_ids=doc_ids,
        document_names=doc_names,
        conversation_id=conversation_id,
        difficulty=difficulty,
        content_type=content_type,
        requested_count=num_cards,
        cards=generated["cards"],
        provider=generated["provider"],
    )

    return jsonify({
        "flashcard_set": saved,
        "status":        "success",
    }), 201


@flashcards_bp.route("/flashcards", methods=["GET"])
def get_all_flashcard_sets():
    """GET /api/flashcards — List all generated flashcard sets and their progress."""
    try:
        return jsonify({
            "flashcard_sets": list_flashcard_sets(),
            "status":         "success",
        }), 200
    except Exception as e:
        print(f"[ERROR] get_all_flashcard_sets failed: {e}")
        return jsonify({"error": "Failed to load flashcard history.", "status": "error"}), 500


@flashcards_bp.route("/flashcards/<flashcard_set_id>", methods=["GET"])
def get_flashcard_set_detail(flashcard_set_id):
    """GET /api/flashcards/<id> — Fetch flashcard set with cards and learning progress."""
    fc_set = get_flashcard_set(flashcard_set_id)
    if not fc_set:
        return jsonify({"error": f"Flashcard set '{flashcard_set_id}' not found.", "status": "error"}), 404

    return jsonify({
        "flashcard_set": fc_set,
        "status":        "success",
    }), 200


@flashcards_bp.route("/flashcards/<flashcard_set_id>/progress", methods=["PATCH"])
def patch_flashcard_progress(flashcard_set_id):
    """PATCH /api/flashcards/<id>/progress — Update Know It / Need Practice or reset session."""
    data = request.get_json(silent=True) or {}
    reset = bool(data.get("reset", False))
    updates = data.get("progress", {})

    if not reset and not isinstance(updates, dict):
        return jsonify({"error": "'progress' must be an object.", "status": "error"}), 400

    updated = update_flashcard_progress(flashcard_set_id, updates=updates, reset=reset)
    if not updated:
        return jsonify({"error": f"Flashcard set '{flashcard_set_id}' not found.", "status": "error"}), 404

    return jsonify({
        "flashcard_set": updated,
        "status":        "success",
    }), 200


@flashcards_bp.route("/flashcards/<flashcard_set_id>", methods=["DELETE"])
def remove_flashcard_set(flashcard_set_id):
    """DELETE /api/flashcards/<id> — Delete a flashcard set."""
    deleted = delete_flashcard_set(flashcard_set_id)
    if not deleted:
        return jsonify({"error": f"Flashcard set '{flashcard_set_id}' not found.", "status": "error"}), 404

    return jsonify({
        "status":  "success",
        "message": "Flashcard set deleted.",
    }), 200
