"""
rag/flashcard_generator.py — Grounded AI Flashcard generation.

Reuses selected-document chunk collection and JSON extraction from
rag/quiz_generator.py and Groq/Gemini callers from rag/generator.py.
"""

import re
from config import config
from rag.generator import _call_groq, _call_gemini, _make_snippet
from rag.quiz_generator import _collect_selected_chunks, _extract_json_payload

ALLOWED_COUNTS = {5, 10, 15, 20}
ALLOWED_DIFFICULTIES = {"easy", "medium", "hard"}
ALLOWED_CONTENT_TYPES = {
    "important_concepts",
    "definitions",
    "key_points",
    "technical_terms",
    "mixed",
}

_CONTENT_TYPE_LABELS = {
    "important_concepts": "Important Concepts",
    "definitions":        "Definitions",
    "key_points":         "Key Points",
    "technical_terms":    "Technical Terms",
    "mixed":              "Mixed Flashcards (Concepts, Definitions, Key Points, and Technical Terms)",
}


def _build_flashcard_prompt(
    chunks: list[dict],
    num_cards: int,
    difficulty: str,
    content_type: str,
) -> str:
    context_parts = []
    for idx, chunk in enumerate(chunks, start=1):
        context_parts.append(
            f"[S{idx}] Document: {chunk['source']} | Page: {chunk['page']}\n{chunk['text'][:900]}"
        )
    context_block = "\n\n---\n\n".join(context_parts)
    focus_label = _CONTENT_TYPE_LABELS.get(content_type, "Mixed Flashcards")

    return f"""You are DocuMind AI, a strict study flashcard generator.
Generate up to {num_cards} {difficulty.upper()} flashcards focused on: {focus_label}.
Use ONLY the numbered source excerpts below.

STRICT RULES:
1. Base EVERY flashcard strictly on the provided excerpts. Do NOT add outside knowledge.
2. If the excerpts do not contain enough distinct facts for {num_cards} flashcards, generate FEWER flashcards rather than inventing content.
3. Avoid duplicate or repetitive flashcards — each card must cover a distinct concept, term, or point.
4. Each card must have:
   - "source_index": integer N (1..{len(chunks)}) pointing to excerpt [SN]
   - "front": concise question, term, or concept prompt
   - "back": clear, accurate answer or explanation grounded in [SN]
   - "topic": short 1-4 word category/topic label
5. Return ONLY valid JSON (no markdown fences, no commentary) as a JSON object with key "flashcards":
{{
  "flashcards": [
    {{
      "source_index": 1,
      "front": "...",
      "back": "...",
      "topic": "..."
    }}
  ]
}}

---
SOURCE EXCERPTS:

{context_block}
"""


def _normalize_front(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()


def _validate_and_ground_flashcards(
    raw_payload: dict | list,
    chunks: list[dict],
    max_cards: int,
) -> list[dict]:
    """Validate LLM-generated flashcards, deduplicate, and attach real source citations."""
    if isinstance(raw_payload, dict):
        items = raw_payload.get("flashcards", [])
    elif isinstance(raw_payload, list):
        items = raw_payload
    else:
        raise ValueError("Flashcard payload must be a JSON object with 'flashcards' or a JSON array.")

    if not isinstance(items, list):
        raise ValueError("'flashcards' field must be a list.")

    validated = []
    seen_fronts = set()

    for item in items:
        if not isinstance(item, dict):
            continue

        front = str(item.get("front", "")).strip()
        back = str(item.get("back", "")).strip()
        topic = str(item.get("topic", "General")).strip()[:60] or "General"
        if not front or not back:
            continue

        norm_front = _normalize_front(front)
        if not norm_front or norm_front in seen_fronts:
            continue

        try:
            src_idx = int(item.get("source_index", 0))
        except (TypeError, ValueError):
            continue
        if src_idx < 1 or src_idx > len(chunks):
            continue

        seen_fronts.add(norm_front)
        chunk = chunks[src_idx - 1]
        num = len(validated) + 1

        validated.append({
            "id":          f"c{num}",
            "number":      num,
            "front":       front,
            "back":        back,
            "topic":       topic,
            "document":    chunk["source"],
            "document_id": chunk["document_id"],
            "page":        chunk["page"],
            "chunk_id":    chunk["chunk_id"],
            "citation": {
                "id":          num,
                "document":    chunk["source"],
                "document_id": chunk["document_id"],
                "page":        chunk["page"],
                "chunk_id":    chunk["chunk_id"],
                "snippet":     _make_snippet(chunk["text"]),
                "text":        chunk["text"],
            },
        })

        if len(validated) >= max_cards:
            break

    return validated


def generate_flashcards(
    resolved_docs: list[dict],
    num_cards: int = 10,
    difficulty: str = "medium",
    content_type: str = "mixed",
    provider_override: str | None = None,
) -> dict:
    """Generate a grounded flashcard set from selected PDF documents."""
    if num_cards not in ALLOWED_COUNTS:
        raise ValueError("num_cards must be 5, 10, 15, or 20.")

    diff = (difficulty or "medium").strip().lower()
    if diff not in ALLOWED_DIFFICULTIES:
        raise ValueError("difficulty must be easy, medium, or hard.")

    c_type = (content_type or "mixed").strip().lower()
    if c_type not in ALLOWED_CONTENT_TYPES:
        raise ValueError(
            "content_type must be one of: important_concepts, definitions, key_points, technical_terms, mixed."
        )

    chunks = _collect_selected_chunks(resolved_docs, max_chunks=16)
    if not chunks:
        raise ValueError("Selected documents have no indexed text available for flashcard generation.")

    prompt = _build_flashcard_prompt(chunks, num_cards, diff, c_type)

    def _run_and_parse(use_provider: str) -> tuple[list[dict], str]:
        if use_provider == "gemini":
            raw_response = _call_gemini(prompt, json_mode=True)
            prov = "gemini"
        else:
            raw_response, prov = _call_groq(prompt, json_mode=True, max_tokens=4096)
        parsed = _extract_json_payload(raw_response)
        valid_cards = _validate_and_ground_flashcards(parsed, chunks, num_cards)
        if not valid_cards:
            raise ValueError("Could not generate valid grounded flashcards from the selected documents.")
        return valid_cards, prov

    if provider_override == "gemini":
        cards, provider_used = _run_and_parse("gemini")
    elif provider_override == "groq":
        cards, provider_used = _run_and_parse("groq")
    elif config.GROQ_API_KEY:
        try:
            cards, provider_used = _run_and_parse("groq")
        except Exception as groq_err:
            if config.GEMINI_API_KEY:
                print(f"[WARN] Groq flashcard generation failed ({groq_err}); retrying with Gemini fallback.")
                cards, provider_used = _run_and_parse("gemini")
            else:
                raise
    else:
        cards, provider_used = _run_and_parse("gemini")

    return {
        "cards":    cards,
        "provider": provider_used,
    }
