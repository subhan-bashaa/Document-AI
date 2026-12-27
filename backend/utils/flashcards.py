"""
utils/flashcards.py — SQLite persistence for AI Flashcard Generator.

Stores generated flashcard sets and per-card learning progress
("know_it" | "need_practice") in config.CONVERSATIONS_DB_PATH.
"""

from datetime import datetime, timezone
import json
import os
import sqlite3
import uuid

from config import config

VALID_STATUSES = {"know_it", "need_practice"}


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_connection() -> sqlite3.Connection:
    db_path = config.CONVERSATIONS_DB_PATH
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_flashcard_db() -> None:
    """Create flashcard_sets table if it does not exist."""
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS flashcard_sets (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                document_ids TEXT NOT NULL DEFAULT '[]',
                document_names TEXT NOT NULL DEFAULT '[]',
                conversation_id TEXT,
                difficulty TEXT NOT NULL,
                content_type TEXT NOT NULL,
                requested_count INTEGER NOT NULL,
                cards_json TEXT NOT NULL DEFAULT '[]',
                progress_json TEXT NOT NULL DEFAULT '{}',
                provider TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def compute_progress_stats(cards: list[dict], progress: dict) -> dict:
    """Compute learning progress metrics without counting mere views as completed."""
    total = len(cards)
    card_ids = {c["id"] for c in cards}
    know_it = sum(1 for cid, st in progress.items() if cid in card_ids and st == "know_it")
    need_practice = sum(1 for cid, st in progress.items() if cid in card_ids and st == "need_practice")
    remaining = max(0, total - know_it - need_practice)
    completion_pct = round((know_it / total) * 100, 1) if total > 0 else 0.0

    return {
        "total_cards":           total,
        "know_it_count":         know_it,
        "need_practice_count":   need_practice,
        "remaining_count":       remaining,
        "completion_percentage": completion_pct,
    }


def _row_to_set(row: sqlite3.Row, include_cards: bool = True) -> dict:
    cards = json.loads(row["cards_json"] or "[]")
    progress = json.loads(row["progress_json"] or "{}")
    stats = compute_progress_stats(cards, progress)

    payload = {
        "id":              row["id"],
        "title":           row["title"],
        "document_ids":    json.loads(row["document_ids"] or "[]"),
        "document_names":  json.loads(row["document_names"] or "[]"),
        "conversation_id": row["conversation_id"],
        "difficulty":      row["difficulty"],
        "content_type":    row["content_type"],
        "requested_count": row["requested_count"],
        "card_count":      len(cards),
        "progress":        progress,
        "stats":           stats,
        "provider":        row["provider"],
        "created_at":      row["created_at"],
        "updated_at":      row["updated_at"],
    }
    if include_cards:
        payload["cards"] = cards
    return payload


def save_flashcard_set(
    title: str,
    document_ids: list[str],
    document_names: list[str],
    conversation_id: str | None,
    difficulty: str,
    content_type: str,
    requested_count: int,
    cards: list[dict],
    provider: str | None = None,
) -> dict:
    """Persist a newly generated flashcard set."""
    init_flashcard_db()
    set_id = f"fc_{uuid.uuid4().hex[:12]}"
    now = _utc_now()

    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO flashcard_sets (
                id, title, document_ids, document_names, conversation_id,
                difficulty, content_type, requested_count, cards_json,
                progress_json, provider, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                set_id,
                title,
                json.dumps(document_ids),
                json.dumps(document_names),
                conversation_id,
                difficulty,
                content_type,
                int(requested_count),
                json.dumps(cards),
                json.dumps({}),
                provider,
                now,
                now,
            ),
        )
        conn.commit()

    return get_flashcard_set(set_id)


def list_flashcard_sets() -> list[dict]:
    """List all flashcard sets with progress summaries."""
    init_flashcard_db()
    with _get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM flashcard_sets ORDER BY updated_at DESC"
        ).fetchall()
    return [_row_to_set(r, include_cards=False) for r in rows]


def get_flashcard_set(set_id: str) -> dict | None:
    """Fetch a flashcard set with its cards and learning progress."""
    init_flashcard_db()
    with _get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM flashcard_sets WHERE id = ?",
            (set_id,),
        ).fetchone()
        if not row:
            return None
    return _row_to_set(row, include_cards=True)


def update_flashcard_progress(
    set_id: str,
    updates: dict | None = None,
    reset: bool = False,
) -> dict | None:
    """
    Update learning progress for a flashcard set.
    - reset=True clears all progress.
    - updates maps card_id -> "know_it" | "need_practice" | None (to clear).
    """
    init_flashcard_db()
    with _get_connection() as conn:
        row = conn.execute(
            "SELECT cards_json, progress_json FROM flashcard_sets WHERE id = ?",
            (set_id,),
        ).fetchone()
        if not row:
            return None

        cards = json.loads(row["cards_json"] or "[]")
        valid_ids = {c["id"] for c in cards}
        progress = {} if reset else json.loads(row["progress_json"] or "{}")

        if not reset and isinstance(updates, dict):
            for cid, status in updates.items():
                if cid not in valid_ids:
                    continue
                if status is None or status == "":
                    progress.pop(cid, None)
                elif status in VALID_STATUSES:
                    progress[cid] = status

        now = _utc_now()
        conn.execute(
            "UPDATE flashcard_sets SET progress_json = ?, updated_at = ? WHERE id = ?",
            (json.dumps(progress), now, set_id),
        )
        conn.commit()

    return get_flashcard_set(set_id)


def delete_flashcard_set(set_id: str) -> bool:
    """Delete a flashcard set."""
    init_flashcard_db()
    with _get_connection() as conn:
        cur = conn.execute("DELETE FROM flashcard_sets WHERE id = ?", (set_id,))
        conn.commit()
        return cur.rowcount > 0
