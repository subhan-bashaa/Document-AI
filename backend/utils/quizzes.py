"""
utils/quizzes.py — SQLite persistence for AI Quiz Generator.

Stores generated quizzes and user submission attempts in the existing
SQLite database (config.CONVERSATIONS_DB_PATH).
"""

from datetime import datetime, timezone
import json
import os
import sqlite3
import uuid

from config import config


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_connection() -> sqlite3.Connection:
    db_path = config.CONVERSATIONS_DB_PATH
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_quiz_db() -> None:
    """Create quizzes and quiz_attempts tables if they do not exist."""
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS quizzes (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                document_ids TEXT NOT NULL DEFAULT '[]',
                document_names TEXT NOT NULL DEFAULT '[]',
                conversation_id TEXT,
                difficulty TEXT NOT NULL,
                question_types TEXT NOT NULL DEFAULT '[]',
                requested_count INTEGER NOT NULL,
                questions_json TEXT NOT NULL DEFAULT '[]',
                provider TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS quiz_attempts (
                id TEXT PRIMARY KEY,
                quiz_id TEXT NOT NULL,
                answers_json TEXT NOT NULL DEFAULT '{}',
                evaluation_json TEXT NOT NULL DEFAULT '[]',
                total_questions INTEGER NOT NULL,
                correct_count INTEGER NOT NULL,
                incorrect_count INTEGER NOT NULL,
                unanswered_count INTEGER NOT NULL,
                uncertain_count INTEGER NOT NULL DEFAULT 0,
                score_percentage REAL NOT NULL,
                submitted_at TEXT NOT NULL,
                FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz ON quiz_attempts(quiz_id, submitted_at DESC)"
        )
        conn.commit()


def sanitize_quiz_for_attempt(quiz: dict) -> dict:
    """
    Return a copy of the quiz safe for pre-submission attempt:
    strips correct_answer and explanation from every question.
    """
    safe_questions = []
    for q in quiz.get("questions", []):
        safe_questions.append({
            "id":       q["id"],
            "number":   q["number"],
            "type":     q["type"],
            "question": q["question"],
            "options":  q.get("options", []),
        })

    return {
        "id":              quiz["id"],
        "title":           quiz["title"],
        "document_ids":    quiz["document_ids"],
        "document_names":  quiz["document_names"],
        "conversation_id": quiz.get("conversation_id"),
        "difficulty":      quiz["difficulty"],
        "question_types":  quiz["question_types"],
        "requested_count": quiz["requested_count"],
        "question_count":  len(safe_questions),
        "provider":        quiz.get("provider"),
        "created_at":      quiz["created_at"],
        "questions":       safe_questions,
    }


def save_quiz(
    title: str,
    document_ids: list[str],
    document_names: list[str],
    conversation_id: str | None,
    difficulty: str,
    question_types: list[str],
    requested_count: int,
    questions: list[dict],
    provider: str | None = None,
) -> dict:
    """Persist a generated quiz and return the full quiz record."""
    init_quiz_db()
    quiz_id = f"quiz_{uuid.uuid4().hex[:12]}"
    now = _utc_now()

    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO quizzes (
                id, title, document_ids, document_names, conversation_id,
                difficulty, question_types, requested_count, questions_json,
                provider, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                quiz_id,
                title,
                json.dumps(document_ids),
                json.dumps(document_names),
                conversation_id,
                difficulty,
                json.dumps(question_types),
                int(requested_count),
                json.dumps(questions),
                provider,
                now,
            ),
        )
        conn.commit()

    return get_quiz_raw(quiz_id)


def get_quiz_raw(quiz_id: str) -> dict | None:
    """Fetch full quiz record (including answers) for backend evaluation."""
    init_quiz_db()
    with _get_connection() as conn:
        row = conn.execute("SELECT * FROM quizzes WHERE id = ?", (quiz_id,)).fetchone()
        if not row:
            return None

    questions = json.loads(row["questions_json"] or "[]")
    return {
        "id":              row["id"],
        "title":           row["title"],
        "document_ids":    json.loads(row["document_ids"] or "[]"),
        "document_names":  json.loads(row["document_names"] or "[]"),
        "conversation_id": row["conversation_id"],
        "difficulty":      row["difficulty"],
        "question_types":  json.loads(row["question_types"] or "[]"),
        "requested_count": row["requested_count"],
        "question_count":  len(questions),
        "questions":       questions,
        "provider":        row["provider"],
        "created_at":      row["created_at"],
    }


def list_quizzes() -> list[dict]:
    """List all generated quizzes with their latest attempt summary (no answer spoilers)."""
    init_quiz_db()
    with _get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM quizzes ORDER BY created_at DESC"
        ).fetchall()

        result = []
        for row in rows:
            questions = json.loads(row["questions_json"] or "[]")
            attempts = conn.execute(
                """
                SELECT id, total_questions, correct_count, incorrect_count,
                       unanswered_count, uncertain_count, score_percentage, submitted_at
                FROM quiz_attempts
                WHERE quiz_id = ?
                ORDER BY submitted_at DESC
                """,
                (row["id"],),
            ).fetchall()

            latest = dict(attempts[0]) if attempts else None
            result.append({
                "id":              row["id"],
                "title":           row["title"],
                "document_ids":    json.loads(row["document_ids"] or "[]"),
                "document_names":  json.loads(row["document_names"] or "[]"),
                "conversation_id": row["conversation_id"],
                "difficulty":      row["difficulty"],
                "question_types":  json.loads(row["question_types"] or "[]"),
                "requested_count": row["requested_count"],
                "question_count":  len(questions),
                "provider":        row["provider"],
                "created_at":      row["created_at"],
                "attempt_count":   len(attempts),
                "latest_attempt":  latest,
            })
    return result


def save_quiz_attempt(quiz_id: str, evaluation_result: dict, answers: dict) -> dict:
    """Persist a submitted quiz attempt and return the stored attempt record."""
    init_quiz_db()
    attempt_id = f"att_{uuid.uuid4().hex[:12]}"
    now = _utc_now()

    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO quiz_attempts (
                id, quiz_id, answers_json, evaluation_json,
                total_questions, correct_count, incorrect_count,
                unanswered_count, uncertain_count, score_percentage, submitted_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                attempt_id,
                quiz_id,
                json.dumps(answers or {}),
                json.dumps(evaluation_result["review"]),
                evaluation_result["total_questions"],
                evaluation_result["correct_count"],
                evaluation_result["incorrect_count"],
                evaluation_result["unanswered_count"],
                evaluation_result.get("uncertain_count", 0),
                evaluation_result["score_percentage"],
                now,
            ),
        )
        conn.commit()

    return {
        "id":               attempt_id,
        "quiz_id":          quiz_id,
        "total_questions":  evaluation_result["total_questions"],
        "correct_count":    evaluation_result["correct_count"],
        "incorrect_count":  evaluation_result["incorrect_count"],
        "unanswered_count": evaluation_result["unanswered_count"],
        "uncertain_count":  evaluation_result.get("uncertain_count", 0),
        "score_percentage": evaluation_result["score_percentage"],
        "summary":          evaluation_result["summary"],
        "review":           evaluation_result["review"],
        "submitted_at":     now,
    }


def get_latest_attempt(quiz_id: str) -> dict | None:
    """Fetch the most recent submitted attempt for a quiz."""
    init_quiz_db()
    with _get_connection() as conn:
        row = conn.execute(
            """
            SELECT * FROM quiz_attempts
            WHERE quiz_id = ?
            ORDER BY submitted_at DESC
            LIMIT 1
            """,
            (quiz_id,),
        ).fetchone()
        if not row:
            return None

    review = json.loads(row["evaluation_json"] or "[]")
    return {
        "id":               row["id"],
        "quiz_id":          row["quiz_id"],
        "total_questions":  row["total_questions"],
        "correct_count":    row["correct_count"],
        "incorrect_count":  row["incorrect_count"],
        "unanswered_count": row["unanswered_count"],
        "uncertain_count":  row["uncertain_count"],
        "score_percentage": row["score_percentage"],
        "review":           review,
        "submitted_at":     row["submitted_at"],
    }
