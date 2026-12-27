# routes/chat.py – Chat/question-answering endpoints
#
# POST /api/chat
# Accepts a user question, retrieves relevant document chunks from ChromaDB,
# and returns a grounded AI answer from Gemini with cited sources.
#
# Phase 9:  retrieve_relevant_chunks() — semantic search in ChromaDB
# Phase 10: generate_answer()          — Gemini API call
# Phase 11: RAG prompt built inside generator.py

from flask import Blueprint, jsonify, request

from rag.retriever import retrieve_relevant_chunks   # Phase 9
from rag.generator import generate_answer            # Phases 10 & 11
from config        import config
from utils.file_utils import validate_document_ids
from utils.conversations import (
    get_conversation,
    update_conversation_documents,
    update_conversation_title,
    add_message,
)

chat_bp = Blueprint("chat", __name__)


@chat_bp.route("/chat", methods=["POST"])
def chat():
    """
    POST /api/chat

    Request body (JSON):
        {
            "question": "What are the eligibility requirements?",
            "source_filter": "college_handbook.pdf"  (optional)
        }

    Response (JSON):
        {
            "answer":  "The eligibility requirements are ...",
            "sources": [
                {"document": "college_handbook.pdf", "page": 4}
            ],
            "status":  "success"
        }

    Error responses:
        400 – Missing or empty question
        503 – No documents indexed yet (upload a PDF first)
        500 – Internal error (Gemini API failure, etc.)
    """
    # ── Step 1: Parse JSON body ───────────────────────────────────────────────
    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "error":  "Request body must be JSON with a 'question' field.",
            "status": "error"
        }), 400

    # ── Step 2: Validate the question field ───────────────────────────────────
    question = data.get("question", "").strip()

    if not question:
        return jsonify({
            "error":  "The 'question' field is required and cannot be empty.",
            "status": "error"
        }), 400

    if len(question) > 2000:
        return jsonify({
            "error":  "Question is too long. Maximum 2000 characters allowed.",
            "status": "error"
        }), 400

    # Optional: restrict search to a specific document (legacy) or document_ids / conversation_id
    source_filter = data.get("source_filter", None)
    conversation_id = data.get("conversation_id", None)
    has_document_ids_param = "document_ids" in data and data.get("document_ids") is not None
    requested_doc_ids = data.get("document_ids", None)
    provider_override = data.get("provider", None)
    if provider_override not in (None, "groq", "gemini"):
        provider_override = None

    conv = None
    active_doc_ids = None
    resolved_docs = []

    if conversation_id:
        conv = get_conversation(conversation_id)
        if not conv:
            return jsonify({
                "error":  f"Conversation '{conversation_id}' not found.",
                "status": "error",
            }), 404
        active_doc_ids = requested_doc_ids if has_document_ids_param else conv["selected_document_ids"]
    elif has_document_ids_param:
        active_doc_ids = requested_doc_ids

    if active_doc_ids is not None:
        valid, resolved_docs, err = validate_document_ids(config.UPLOAD_FOLDER, active_doc_ids)
        if not valid:
            return jsonify({"error": err, "status": "error"}), 400
        if not resolved_docs:
            return jsonify({
                "error":  "Please select at least one document to ask a question.",
                "status": "error",
            }), 400
        if conv and has_document_ids_param:
            update_conversation_documents(
                conversation_id,
                [d["document_id"] for d in resolved_docs],
            )

    # ── Step 3: Phase 9 — Retrieve relevant chunks from ChromaDB ─────────────
    try:
        if resolved_docs:
            chunks = retrieve_relevant_chunks(
                query=question,
                top_k=config.TOP_K_RESULTS,
                document_ids=[d["document_id"] for d in resolved_docs],
                source_filters=[d["name"] for d in resolved_docs],
            )
        else:
            chunks = retrieve_relevant_chunks(
                query=question,
                top_k=config.TOP_K_RESULTS,
                source_filter=source_filter,
            )
    except Exception as e:
        print(f"[ERROR] Retrieval failed: {e}")
        return jsonify({
            "error":  "Failed to search documents. Please make sure you have uploaded a PDF first.",
            "status": "error"
        }), 503

    # ── Step 4: Phases 10 & 11 — Generate answer with LLM ────────────────────
    try:
        result = generate_answer(
            question=question,
            context_chunks=chunks,
            provider_override=provider_override,
        )
    except Exception as e:
        print(f"[ERROR] Generation failed: {e}")
        return jsonify({
            "error":  f"Failed to generate answer: {str(e)}",
            "status": "error"
        }), 500

    # ── Step 5: Persist messages if conversation_id is provided ──────────────
    persisted_doc_ids = [d["document_id"] for d in resolved_docs]
    conv_title = conv["title"] if conv else None
    if conv:
        try:
            add_message(
                conversation_id=conversation_id,
                role="user",
                content=question,
                active_document_ids=persisted_doc_ids,
            )
            add_message(
                conversation_id=conversation_id,
                role="assistant",
                content=result["answer"],
                citations=result.get("citations", []),
                sources=result["sources"],
                active_document_ids=persisted_doc_ids,
                provider=result.get("provider", "unknown"),
                has_reliable_sources=result.get("has_reliable_sources", bool(result["sources"])),
            )
            if conv["title"] == "New Conversation" and conv.get("message_count", 0) == 0:
                auto_title = question[:60] + ("..." if len(question) > 60 else "")
                update_conversation_title(conversation_id, auto_title)
                conv_title = auto_title
        except Exception as db_err:
            print(f"[WARN] Failed to persist conversation messages: {db_err}")

    # ── Step 6: Return the grounded answer, sources, and citations ───────────
    response_payload = {
        "answer":               result["answer"],
        "sources":              result["sources"],
        "citations":            result.get("citations", []),
        "has_reliable_sources": result.get("has_reliable_sources", bool(result["sources"])),
        "provider":             result.get("provider", "unknown"),
        "status":               "success",
    }
    if conv:
        response_payload["conversation_id"] = conversation_id
        response_payload["conversation_title"] = conv_title
        response_payload["selected_document_ids"] = persisted_doc_ids

    return jsonify(response_payload), 200
