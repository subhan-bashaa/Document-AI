# routes/quizzes.py – AI Quiz Generator endpoints

from flask import Blueprint, jsonify, request

from config import config
from utils.file_utils import validate_document_ids
from utils.conversations import get_conversation
from utils.quizzes import (
    save_quiz,
    get_quiz_raw,
    list_quizzes,
    save_quiz_attempt,
    get_latest_attempt,
    sanitize_quiz_for_attempt,
)
from rag.quiz_generator import (
    generate_quiz,
    evaluate_quiz_submission,
    ALLOWED_COUNTS,
    ALLOWED_DIFFICULTIES,
    ALLOWED_TYPES,
)

quizzes_bp = Blueprint("quizzes", __name__)


@quizzes_bp.route("/quizzes/generate", methods=["POST"])
def create_quiz():
    """POST /api/quizzes/generate — Generate a grounded quiz from selected PDFs."""
    data = request.get_json(silent=True) or {}

    document_ids = data.get("document_ids", [])
    valid, resolved_docs, err = validate_document_ids(config.UPLOAD_FOLDER, document_ids)
    if not valid:
        return jsonify({"error": err, "status": "error"}), 400
    if not resolved_docs:
        return jsonify({
            "error":  "Please select at least one PDF document to generate a quiz.",
            "status": "error",
        }), 400

    try:
        num_questions = int(data.get("num_questions", 5))
    except (TypeError, ValueError):
        return jsonify({"error": "num_questions must be 5, 10, or 15.", "status": "error"}), 400
    if num_questions not in ALLOWED_COUNTS:
        return jsonify({"error": "num_questions must be 5, 10, or 15.", "status": "error"}), 400

    difficulty = str(data.get("difficulty", "medium")).strip().lower()
    if difficulty not in ALLOWED_DIFFICULTIES:
        return jsonify({"error": "difficulty must be easy, medium, or hard.", "status": "error"}), 400

    raw_types = data.get("question_types", ["mcq", "true_false", "short_answer"])
    if not isinstance(raw_types, list):
        return jsonify({"error": "question_types must be a list.", "status": "error"}), 400
    q_types = [str(t).strip().lower() for t in raw_types if str(t).strip().lower() in ALLOWED_TYPES]
    q_types = list(dict.fromkeys(q_types))
    if not q_types:
        return jsonify({
            "error":  "Select at least one question type: mcq, true_false, or short_answer.",
            "status": "error",
        }), 400

    conversation_id = data.get("conversation_id") or None
    if conversation_id and not get_conversation(conversation_id):
        conversation_id = None

    provider_override = data.get("provider")
    if provider_override not in (None, "groq", "gemini"):
        provider_override = None

    try:
        generated = generate_quiz(
            resolved_docs=resolved_docs,
            num_questions=num_questions,
            difficulty=difficulty,
            question_types=q_types,
            provider_override=provider_override,
        )
    except ValueError as ve:
        return jsonify({"error": str(ve), "status": "error"}), 400
    except Exception as e:
        print(f"[ERROR] Quiz generation failed: {e}")
        return jsonify({"error": f"Failed to generate quiz: {str(e)}", "status": "error"}), 500

    doc_names = [d["name"] for d in resolved_docs]
    doc_ids = [d["document_id"] for d in resolved_docs]
    title_docs = doc_names[0] if len(doc_names) == 1 else f"{doc_names[0]} + {len(doc_names) - 1} more"
    title = str(data.get("title") or f"{difficulty.capitalize()} Quiz — {title_docs}").strip()[:140]

    saved = save_quiz(
        title=title,
        document_ids=doc_ids,
        document_names=doc_names,
        conversation_id=conversation_id,
        difficulty=difficulty,
        question_types=q_types,
        requested_count=num_questions,
        questions=generated["questions"],
        provider=generated["provider"],
    )

    return jsonify({
        "quiz":   sanitize_quiz_for_attempt(saved),
        "status": "success",
    }), 201


@quizzes_bp.route("/quizzes", methods=["GET"])
def get_quiz_history():
    """GET /api/quizzes — List all generated quizzes and their latest scores."""
    try:
        return jsonify({
            "quizzes": list_quizzes(),
            "status":  "success",
        }), 200
    except Exception as e:
        print(f"[ERROR] get_quiz_history failed: {e}")
        return jsonify({"error": "Failed to load quiz history.", "status": "error"}), 500


@quizzes_bp.route("/quizzes/<quiz_id>", methods=["GET"])
def get_quiz_detail(quiz_id):
    """GET /api/quizzes/<quiz_id> — Get sanitized quiz questions and latest submitted attempt."""
    quiz = get_quiz_raw(quiz_id)
    if not quiz:
        return jsonify({"error": f"Quiz '{quiz_id}' not found.", "status": "error"}), 404

    latest_attempt = get_latest_attempt(quiz_id)
    return jsonify({
        "quiz":           sanitize_quiz_for_attempt(quiz),
        "latest_attempt": latest_attempt,
        "status":         "success",
    }), 200


@quizzes_bp.route("/quizzes/<quiz_id>/submit", methods=["POST"])
def submit_quiz(quiz_id):
    """POST /api/quizzes/<quiz_id>/submit — Evaluate answers and return results + citations."""
    quiz = get_quiz_raw(quiz_id)
    if not quiz:
        return jsonify({"error": f"Quiz '{quiz_id}' not found.", "status": "error"}), 404

    data = request.get_json(silent=True) or {}
    answers = data.get("answers", {})
    if not isinstance(answers, dict):
        return jsonify({"error": "'answers' must be an object mapping question IDs to responses.", "status": "error"}), 400

    try:
        evaluation = evaluate_quiz_submission(quiz["questions"], answers)
        attempt = save_quiz_attempt(quiz_id, evaluation, answers)
        return jsonify({
            "attempt": attempt,
            "quiz":    sanitize_quiz_for_attempt(quiz),
            "status":  "success",
        }), 200
    except Exception as e:
        print(f"[ERROR] submit_quiz failed: {e}")
        return jsonify({"error": "Failed to evaluate quiz submission.", "status": "error"}), 500
