# rag/generator.py – Answer generation using Groq (Phases 10 & 11)
#
# Uses Groq API for ultra-fast LLM inference (Llama 3.3 70B).
# Falls back to Gemini if GROQ_API_KEY is not set.
#
# Phase 10: Calls the LLM to generate a grounded answer.
# Phase 11: Builds the RAG prompt that constrains the LLM to ONLY use
#           the provided context — no hallucination from training data.

import re
from config import config

# Groq model availability varies by account and region.
# Some keys reject the hardcoded 70B model, so try a few known-safe options
# before falling back to Gemini.
_GROQ_MODEL_CANDIDATES = (
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
    "qwen/qwen3.6-27b",
)
_GEMINI_MODEL = "models/gemini-2.5-flash"

# Maximum cosine distance to accept a retrieved chunk as relevant.
# Tuned for 384-dim all-MiniLM-L6-v2 embeddings (unrelated queries are typically >0.95).
_MAX_DISTANCE_THRESHOLD = 0.86

_NO_INFO_PHRASES = (
    "i don't have enough information in the uploaded documents",
    "i do not have enough information in the uploaded documents",
    "no relevant content was found in the uploaded documents",
)


def _make_snippet(text: str, max_len: int = 240) -> str:
    """Create a clean, readable excerpt from a retrieved chunk."""
    cleaned = re.sub(r"\s+", " ", (text or "")).strip()
    if len(cleaned) <= max_len:
        return cleaned
    truncated = cleaned[:max_len].rsplit(" ", 1)[0].strip()
    return f"{truncated}..."


def generate_answer(
    question: str,
    context_chunks: list[dict],
    provider_override: str | None = None,
) -> dict:
    """
    Generate a grounded answer using the configured LLM + retrieved document context.

    Returns:
        {
            "answer":  "...",
            "sources": [{"document": "file.pdf", "page": 4}],
            "citations": [
                {
                    "id": 1,
                    "document": "file.pdf",
                    "document_id": "doc_...",
                    "page": 4,
                    "chunk_id": "...",
                    "chunk_index": 0,
                    "snippet": "...",
                    "text": "...",
                    "distance": 0.21
                }
            ],
            "has_reliable_sources": True,
            "provider": "groq" | "gemini" | "none"
        }
    """
    if not question or not question.strip():
        raise ValueError("question must be a non-empty string.")

    # ── Filter low-relevance chunks and deduplicate ───────────────────────────
    relevant_chunks = []
    seen_chunk_keys = set()
    for chunk in context_chunks:
        passes_distance = chunk.get("distance", 1.0) <= _MAX_DISTANCE_THRESHOLD
        passes_lexical = bool(chunk.get("lexical_match", False))
        if (
            (passes_distance or passes_lexical)
            and int(chunk.get("page", 0) or 0) > 0
            and (chunk.get("text") or "").strip()
        ):
            dedup_key = (
                chunk.get("source", ""),
                int(chunk.get("page", 0) or 0),
                int(chunk.get("chunk_index", 0) or 0),
            )
            if dedup_key not in seen_chunk_keys:
                seen_chunk_keys.add(dedup_key)
                relevant_chunks.append(chunk)

    print(f"[Phase 11] {len(relevant_chunks)}/{len(context_chunks)} chunks "
          f"passed relevance threshold (max distance: {_MAX_DISTANCE_THRESHOLD})")

    if not relevant_chunks:
        return {
            "answer": (
                "I don't have enough reliable information in the uploaded documents "
                "to answer this question. Please upload a relevant PDF or try rephrasing your question."
            ),
            "sources": [],
            "citations": [],
            "has_reliable_sources": False,
            "provider": "none",
        }

    # ── Build the RAG prompt ──────────────────────────────────────────────────
    prompt = _build_rag_prompt(question, relevant_chunks)

    # ── Call Groq or Gemini ───────────────────────────────────────────────────
    if provider_override == "gemini":
        answer_text = _call_gemini(prompt)
        provider_used = "gemini"
    elif provider_override == "groq":
        answer_text, provider_used = _call_groq(prompt)
    elif config.GROQ_API_KEY:
        answer_text, provider_used = _call_groq(prompt)
    else:
        answer_text = _call_gemini(prompt)
        provider_used = "gemini"

    # Normalize full-width citation brackets (e.g., 【1】 -> [1]) for consistent UI parsing
    answer_text = re.sub(r"【(\d+)】", r"[\1]", answer_text)

    # If the model explicitly reports insufficient information, do not attach citations
    lowered = answer_text.lower()
    if any(phrase in lowered for phrase in _NO_INFO_PHRASES):
        return {
            "answer": answer_text,
            "sources": [],
            "citations": [],
            "has_reliable_sources": False,
            "provider": provider_used,
        }

    # ── Build structured citations exclusively from actual retrieved chunks ───
    citations = []
    seen_sources = set()
    sources = []

    for idx, chunk in enumerate(relevant_chunks, start=1):
        doc_name = chunk.get("source", "unknown")
        page_num = int(chunk.get("page", 0) or 0)
        citations.append({
            "id":          idx,
            "document":    doc_name,
            "document_id": chunk.get("document_id", ""),
            "page":        page_num,
            "chunk_id":    chunk.get("chunk_id", f"chunk_{idx}"),
            "chunk_index": int(chunk.get("chunk_index", 0) or 0),
            "snippet":     _make_snippet(chunk["text"]),
            "text":        chunk["text"],
            "distance":    chunk.get("distance", 0.0),
        })

        key = (doc_name, page_num)
        if key not in seen_sources:
            seen_sources.add(key)
            sources.append({"document": doc_name, "page": page_num})

    return {
        "answer":               answer_text,
        "sources":              sources,
        "citations":            citations,
        "has_reliable_sources": len(citations) > 0,
        "provider":             provider_used,
    }


# ── Phase 11: RAG Prompt Builder ─────────────────────────────────────────────

def _build_rag_prompt(question: str, chunks: list[dict]) -> str:
    """Build the grounding prompt that constrains the LLM to document context."""

    context_parts = []
    for i, chunk in enumerate(chunks, start=1):
        context_parts.append(
            f"[{i}] Document: {chunk['source']} | Page: {chunk['page']}\n{chunk['text']}"
        )
    context_block = "\n\n---\n\n".join(context_parts)

    unique_docs = list(dict.fromkeys(c.get("source", "unknown") for c in chunks))
    multi_doc_note = ""
    if len(unique_docs) > 1:
        multi_doc_note = (
            f"\n7. Multiple documents are provided ({', '.join(unique_docs)}). "
            "When comparing, synthesizing, or identifying similarities/differences/conflicts across documents, "
            "clearly attribute each point to its specific document with inline [n] citations."
        )

    return f"""You are DocuMind AI, an expert document research assistant. \
Answer questions based ONLY on the numbered document excerpts below.

STRICT RULES:
1. Answer ONLY from the provided context. Do NOT use knowledge from your training data.
2. Cite your sources inline using the exact bracketed citation number(s) such as [1] or [1][2] right after the statement they support.
3. Only use citation numbers between [1] and [{len(chunks)}]. Never invent document names, page numbers, or citation numbers.
4. When mentioning a source in prose, use the exact document name and page number shown in the context header.
5. If the context does not contain relevant information to answer the question, reply: "I don't have enough information in the uploaded documents to answer this question."
6. Be concise, accurate, and include all relevant citations when multiple sections or documents support the answer.{multi_doc_note}

---
DOCUMENT CONTEXT:

{context_block}

---
USER QUESTION:

{question}

---
ANSWER (with inline [n] citations, based only on the above context):"""


# ── LLM Callers ──────────────────────────────────────────────────────────────

def _call_groq(prompt: str, json_mode: bool = False, max_tokens: int = 1536) -> tuple[str, str]:
    """Call Groq API for fast LLM inference with a safe fallback chain."""
    from groq import Groq
    client = Groq(api_key=config.GROQ_API_KEY)

    last_error = None
    for model_name in _GROQ_MODEL_CANDIDATES:
        try:
            print(f"[Phase 10] Calling Groq ({model_name}, json_mode={json_mode})...")
            kwargs = {
                "model":       model_name,
                "messages":    [{"role": "user", "content": prompt}],
                "max_tokens":  max_tokens,
                "temperature": 0.1,
            }
            if json_mode:
                kwargs["response_format"] = {"type": "json_object"}

            response = client.chat.completions.create(**kwargs)
            answer = (response.choices[0].message.content or "").strip()
            if not answer:
                raise ValueError(f"Groq model '{model_name}' returned an empty response.")
            print(f"[Phase 10] Groq response received ({len(answer)} chars).")
            return answer, "groq"
        except Exception as exc:
            last_error = exc
            print(f"[Phase 10] Groq model '{model_name}' failed: {exc}")

    if config.GEMINI_API_KEY:
        print("[Phase 10] Groq unavailable; falling back to Gemini.")
        return _call_gemini(prompt, json_mode=json_mode), "gemini"

    raise RuntimeError(
        f"All Groq models failed. Last error: {last_error}"
    ) from last_error


def _call_gemini(prompt: str, json_mode: bool = False) -> str:
    """Fall back to Gemini if no Groq key is set or Groq fails."""
    import google.generativeai as genai
    if not config.GEMINI_API_KEY:
        raise ValueError("Neither GROQ_API_KEY nor GEMINI_API_KEY is configured.")
    genai.configure(api_key=config.GEMINI_API_KEY)
    print(f"[Phase 10] Calling Gemini ({_GEMINI_MODEL}, json_mode={json_mode})...")
    model = genai.GenerativeModel(model_name=_GEMINI_MODEL)
    gen_config = {"response_mime_type": "application/json"} if json_mode else None
    response = model.generate_content(prompt, generation_config=gen_config)
    answer = response.text.strip() if getattr(response, "text", None) else ""
    if not answer:
        raise ValueError("Gemini returned an empty response.")
    print(f"[Phase 10] Gemini response received ({len(answer)} chars).")
    return answer
