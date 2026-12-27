# routes/conversations.py – Conversation session & document selection endpoints

from flask import Blueprint, jsonify, request

from config import config
from utils.file_utils import validate_document_ids
from utils.conversations import (
    list_conversations,
    create_conversation,
    get_conversation,
    update_conversation_documents,
    delete_conversation,
)

conversations_bp = Blueprint("conversations", __name__)


@conversations_bp.route("/conversations", methods=["GET"])
def get_all_conversations():
    """GET /api/conversations — list all saved conversations."""
    try:
        conversations = list_conversations()
        return jsonify({
            "conversations": conversations,
            "count":         len(conversations),
            "status":        "success",
        }), 200
    except Exception as e:
        print(f"[ERROR] get_all_conversations failed: {e}")
        return jsonify({
            "error":  "Failed to load conversations.",
            "status": "error",
        }), 500


@conversations_bp.route("/conversations", methods=["POST"])
def create_new_conversation():
    """POST /api/conversations — create a new conversation with optional document_ids."""
    data = request.get_json(silent=True) or {}
    title = data.get("title", "New Conversation")
    document_ids = data.get("document_ids", [])

    valid, resolved_docs, err = validate_document_ids(config.UPLOAD_FOLDER, document_ids)
    if not valid:
        return jsonify({"error": err, "status": "error"}), 400

    try:
        conv = create_conversation(
            title=title,
            document_ids=[d["document_id"] for d in resolved_docs],
        )
        conv["messages"] = []
        return jsonify({
            "conversation": conv,
            "status":       "success",
        }), 201
    except Exception as e:
        print(f"[ERROR] create_new_conversation failed: {e}")
        return jsonify({
            "error":  "Failed to create conversation.",
            "status": "error",
        }), 500


@conversations_bp.route("/conversations/<conversation_id>", methods=["GET"])
def get_single_conversation(conversation_id):
    """GET /api/conversations/<id> — retrieve conversation metadata and messages."""
    try:
        conv = get_conversation(conversation_id)
        if not conv:
            return jsonify({
                "error":  f"Conversation '{conversation_id}' not found.",
                "status": "error",
            }), 404
        return jsonify({
            "conversation": conv,
            "status":       "success",
        }), 200
    except Exception as e:
        print(f"[ERROR] get_single_conversation failed: {e}")
        return jsonify({
            "error":  "Failed to load conversation.",
            "status": "error",
        }), 500


@conversations_bp.route("/conversations/<conversation_id>/documents", methods=["PATCH", "PUT"])
def set_conversation_documents(conversation_id):
    """PATCH /api/conversations/<id>/documents — update selected document_ids for a conversation."""
    data = request.get_json(silent=True)
    if not data or "document_ids" not in data:
        return jsonify({
            "error":  "Request body must include 'document_ids'.",
            "status": "error",
        }), 400

    valid, resolved_docs, err = validate_document_ids(config.UPLOAD_FOLDER, data["document_ids"])
    if not valid:
        return jsonify({"error": err, "status": "error"}), 400

    try:
        conv = update_conversation_documents(
            conversation_id,
            [d["document_id"] for d in resolved_docs],
        )
        if not conv:
            return jsonify({
                "error":  f"Conversation '{conversation_id}' not found.",
                "status": "error",
            }), 404
        return jsonify({
            "conversation": conv,
            "status":       "success",
        }), 200
    except Exception as e:
        print(f"[ERROR] set_conversation_documents failed: {e}")
        return jsonify({
            "error":  "Failed to update conversation documents.",
            "status": "error",
        }), 500


@conversations_bp.route("/conversations/<conversation_id>", methods=["DELETE"])
def remove_conversation(conversation_id):
    """DELETE /api/conversations/<id> — delete a conversation and its messages."""
    try:
        deleted = delete_conversation(conversation_id)
        if not deleted:
            return jsonify({
                "error":  f"Conversation '{conversation_id}' not found.",
                "status": "error",
            }), 404
        return jsonify({
            "status":  "success",
            "message": "Conversation deleted.",
        }), 200
    except Exception as e:
        print(f"[ERROR] remove_conversation failed: {e}")
        return jsonify({
            "error":  "Failed to delete conversation.",
            "status": "error",
        }), 500
