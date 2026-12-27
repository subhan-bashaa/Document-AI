"""
utils/conversations.py — SQLite persistence for Multi-PDF Conversations.

Stores conversations, per-conversation selected document_ids, and messages
(including grounded citations, sources, and LLM provider info).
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


def init_db() -> None:
    """Create conversations and messages tables if they do not exist."""
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                selected_document_ids TEXT NOT NULL DEFAULT '[]',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                citations TEXT NOT NULL DEFAULT '[]',
                sources TEXT NOT NULL DEFAULT '[]',
                active_document_ids TEXT NOT NULL DEFAULT '[]',
                provider TEXT,
                has_reliable_sources INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, id)"
        )
        conn.commit()


def _row_to_conversation(row: sqlite3.Row, message_count: int = 0) -> dict:
    return {
        "id":                    row["id"],
        "title":                 row["title"],
        "selected_document_ids": json.loads(row["selected_document_ids"] or "[]"),
        "message_count":         message_count,
        "created_at":            row["created_at"],
        "updated_at":            row["updated_at"],
    }


def _row_to_message(row: sqlite3.Row) -> dict:
    return {
        "id":                   row["id"],
        "conversation_id":      row["conversation_id"],
        "role":                 row["role"],
        "content":              row["content"],
        "citations":            json.loads(row["citations"] or "[]"),
        "sources":              json.loads(row["sources"] or "[]"),
        "active_document_ids":  json.loads(row["active_document_ids"] or "[]"),
        "provider":             row["provider"],
        "has_reliable_sources": bool(row["has_reliable_sources"]),
        "created_at":           row["created_at"],
    }


def list_conversations() -> list[dict]:
    """Return all conversations ordered by most recently updated."""
    init_db()
    with _get_connection() as conn:
        rows = conn.execute(
            """
            SELECT c.*, COUNT(m.id) AS message_count
            FROM conversations c
            LEFT JOIN messages m ON m.conversation_id = c.id
            GROUP BY c.id
            ORDER BY c.updated_at DESC
            """
        ).fetchall()
    return [_row_to_conversation(r, r["message_count"]) for r in rows]


def create_conversation(
    title: str = "New Conversation",
    document_ids: list[str] | None = None,
) -> dict:
    """Create and persist a new conversation."""
    init_db()
    conv_id = f"conv_{uuid.uuid4().hex[:12]}"
    now = _utc_now()
    clean_title = (title or "New Conversation").strip()[:120] or "New Conversation"
    doc_ids = list(dict.fromkeys(document_ids or []))

    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO conversations (id, title, selected_document_ids, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (conv_id, clean_title, json.dumps(doc_ids), now, now),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM conversations WHERE id = ?",
            (conv_id,),
        ).fetchone()
    return _row_to_conversation(row, 0)


def get_conversation(conversation_id: str) -> dict | None:
    """Fetch a conversation and its ordered message history."""
    init_db()
    with _get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        if not row:
            return None
        msg_rows = conn.execute(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY id ASC",
            (conversation_id,),
        ).fetchall()

    conv = _row_to_conversation(row, len(msg_rows))
    conv["messages"] = [_row_to_message(m) for m in msg_rows]
    return conv


def update_conversation_documents(conversation_id: str, document_ids: list[str]) -> dict | None:
    """Update the active document_ids for an existing conversation without altering messages."""
    init_db()
    now = _utc_now()
    doc_ids = list(dict.fromkeys(document_ids or []))
    with _get_connection() as conn:
        cur = conn.execute(
            """
            UPDATE conversations
            SET selected_document_ids = ?, updated_at = ?
            WHERE id = ?
            """,
            (json.dumps(doc_ids), now, conversation_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return None
    return get_conversation(conversation_id)


def update_conversation_title(conversation_id: str, title: str) -> None:
    """Update a conversation's title."""
    init_db()
    clean_title = (title or "New Conversation").strip()[:120] or "New Conversation"
    with _get_connection() as conn:
        conn.execute(
            "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?",
            (clean_title, _utc_now(), conversation_id),
        )
        conn.commit()


def delete_conversation(conversation_id: str) -> bool:
    """Delete a conversation and cascade-delete its messages."""
    init_db()
    with _get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM conversations WHERE id = ?",
            (conversation_id,),
        )
        conn.commit()
        return cur.rowcount > 0


def add_message(
    conversation_id: str,
    role: str,
    content: str,
    citations: list[dict] | None = None,
    sources: list[dict] | None = None,
    active_document_ids: list[str] | None = None,
    provider: str | None = None,
    has_reliable_sources: bool = True,
) -> dict:
    """Append a message to a conversation and bump updated_at."""
    init_db()
    now = _utc_now()
    with _get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO messages (
                conversation_id, role, content, citations, sources,
                active_document_ids, provider, has_reliable_sources, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                conversation_id,
                role,
                content,
                json.dumps(citations or []),
                json.dumps(sources or []),
                json.dumps(active_document_ids or []),
                provider,
                1 if has_reliable_sources else 0,
                now,
            ),
        )
        conn.execute(
            "UPDATE conversations SET updated_at = ? WHERE id = ?",
            (now, conversation_id),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM messages WHERE id = ?",
            (cur.lastrowid,),
        ).fetchone()
    return _row_to_message(row)


def remove_document_from_all_conversations(document_id: str) -> int:
    """
    Remove a deleted document_id from all conversations' selected_document_ids.
    Preserves existing conversation messages.
    """
    if not document_id:
        return 0
    init_db()
    updated_count = 0
    now = _utc_now()
    with _get_connection() as conn:
        rows = conn.execute("SELECT id, selected_document_ids FROM conversations").fetchall()
        for row in rows:
            selected = json.loads(row["selected_document_ids"] or "[]")
            if document_id in selected:
                filtered = [d for d in selected if d != document_id]
                conn.execute(
                    "UPDATE conversations SET selected_document_ids = ?, updated_at = ? WHERE id = ?",
                    (json.dumps(filtered), now, row["id"]),
                )
                updated_count += 1
        conn.commit()
    return updated_count
