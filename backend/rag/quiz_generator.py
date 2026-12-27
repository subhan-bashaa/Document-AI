"""
rag/quiz_generator.py — Grounded AI Quiz generation and evaluation.

Reuses ChromaDB document chunks and Groq/Gemini LLM callers from rag/generator.py.
Every generated question is strictly grounded in selected document chunks and
carries exact source filename, document_id, and page number citations.
"""

import json
import re
from config import config
from rag.vectorstore import get_document_chunks
from rag.generator import _call_groq, _call_gemini, _make_snippet

ALLOWED_COUNTS = {5, 10, 15}
ALLOWED_DIFFICULTIES = {"easy", "medium", "hard"}
ALLOWED_TYPES = {"mcq", "true_false", "short_answer"}

_STOP_WORDS = {
    "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
    "in", "on", "at", "to", "for", "of", "and", "or", "by", "with", "that",
    "this", "it", "as", "from", "its", "into", "about", "than", "then",
}


def _collect_selected_chunks(resolved_docs: list[dict], max_chunks: int = 14) -> list[dict]:
    """
    Gather a balanced sample of chunks exclusively from the selected documents.
    Supports both new records (with document_id) and legacy records (by source name).
    """
    per_doc_lists = []
    for doc in resolved_docs:
        doc_id = doc["document_id"]
        doc_name = doc["name"]
        raw = get_document_chunks(doc_id)
        if not raw or not raw.get("documents"):
            raw = get_document_chunks(doc_name)

        docs_text = raw.get("documents") or []
        metas = raw.get("metadatas") or []
        ids = raw.get("ids") or []

        items = []
        for idx, text in enumerate(docs_text):
            if not text or not text.strip():
                continue
            meta = metas[idx] if idx < len(metas) and metas[idx] else {}
            page = int(meta.get("page", 0) or 0)
            if page <= 0:
                continue
            items.append({
                "text":        text.strip(),
                "source":      doc_name,
                "document_id": doc_id,
                "page":        page,
                "chunk_id":    meta.get("chunk_id") or (ids[idx] if idx < len(ids) else f"{doc_id}_p{page}_c{idx}"),
                "chunk_index": int(meta.get("chunk_index", idx) or 0),
            })

        items.sort(key=lambda c: (c["page"], c["chunk_index"]))
        if items:
            per_doc_lists.append(items)

    if not per_doc_lists:
        return []

    # Round-robin across selected documents so all selected PDFs are represented fairly
    sampled = []
    seen = set()
    max_len = max(len(lst) for lst in per_doc_lists)
    for i in range(max_len):
        for lst in per_doc_lists:
            if i < len(lst):
                c = lst[i]
                key = (c["document_id"], c["page"], c["chunk_index"], c["chunk_id"])
                if key not in seen:
                    seen.add(key)
                    sampled.append(c)
                    if len(sampled) >= max_chunks:
                        return sampled
    return sampled


def _build_quiz_prompt(
    chunks: list[dict],
    num_questions: int,
    difficulty: str,
    question_types: list[str],
) -> str:
    context_parts = []
    for idx, chunk in enumerate(chunks, start=1):
        context_parts.append(
            f"[S{idx}] Document: {chunk['source']} | Page: {chunk['page']}\n{chunk['text'][:900]}"
        )
    context_block = "\n\n---\n\n".join(context_parts)

    types_str = ", ".join(question_types)
    return f"""You are DocuMind AI, a strict academic quiz generator.
Generate a {difficulty.upper()} quiz of up to {num_questions} questions using ONLY the numbered source excerpts below.

STRICT RULES:
1. Base EVERY question, option, answer, and explanation strictly on the provided excerpts. Do NOT use outside knowledge.
2. If the excerpts do not contain enough distinct facts for {num_questions} questions, generate FEWER questions rather than inventing anything.
3. Allowed question types: {types_str}. Distribute across the requested types when possible.
4. For "mcq": provide exactly 4 distinct options in "options", and "correct_answer" MUST exactly match one of those 4 strings.
5. For "true_false": set "options" to ["True", "False"], and "correct_answer" to either "True" or "False".
6. For "short_answer": set "options" to [], and "correct_answer" to a concise 1-2 sentence expected answer.
7. Set "source_index" to the integer N (1..{len(chunks)}) of the excerpt [SN] that directly supports the question.
8. Return ONLY valid JSON (no markdown fences, no commentary) as a JSON object with key "questions":
{{
  "questions": [
    {{
      "source_index": 1,
      "type": "mcq",
      "question": "...",
      "options": ["...", "...", "...", "..."],
      "correct_answer": "...",
      "explanation": "..."
    }}
  ]
}}

---
SOURCE EXCERPTS:

{context_block}
"""


def _extract_json_payload(raw_text: str) -> dict | list:
    """Safely extract JSON object or array from an LLM response."""
    cleaned = (raw_text or "").strip()
    # Strip markdown code fences if present
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    cleaned = cleaned.strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # Try locating first '{' .. last '}' or '[' .. ']'
    obj_start = cleaned.find("{")
    obj_end = cleaned.rfind("}")
    if obj_start != -1 and obj_end > obj_start:
        try:
            return json.loads(cleaned[obj_start:obj_end + 1])
        except json.JSONDecodeError:
            pass

    arr_start = cleaned.find("[")
    arr_end = cleaned.rfind("]")
    if arr_start != -1 and arr_end > arr_start:
        try:
            return json.loads(cleaned[arr_start:arr_end + 1])
        except json.JSONDecodeError:
            pass

    raise ValueError("LLM returned malformed JSON that could not be parsed.")


def _validate_and_ground_questions(
    raw_payload: dict | list,
    chunks: list[dict],
    allowed_types: set[str],
    max_questions: int,
) -> list[dict]:
    """Validate LLM-generated questions and attach real chunk/page citations."""
    if isinstance(raw_payload, dict):
        items = raw_payload.get("questions", [])
    elif isinstance(raw_payload, list):
        items = raw_payload
    else:
        raise ValueError("Quiz payload must be a JSON object with 'questions' or a JSON array.")

    if not isinstance(items, list):
        raise ValueError("'questions' field must be a list.")

    validated = []
    for item in items:
        if not isinstance(item, dict):
            continue

        q_type = str(item.get("type", "")).strip().lower()
        if q_type not in allowed_types:
            continue

        question_text = str(item.get("question", "")).strip()
        correct_answer = str(item.get("correct_answer", "")).strip()
        explanation = str(item.get("explanation", "")).strip()
        if not question_text or not correct_answer:
            continue

        # Validate source_index strictly against sampled chunks
        try:
            src_idx = int(item.get("source_index", 0))
        except (TypeError, ValueError):
            continue
        if src_idx < 1 or src_idx > len(chunks):
            continue

        chunk = chunks[src_idx - 1]
        raw_options = item.get("options", [])

        if q_type == "mcq":
            if not isinstance(raw_options, list):
                continue
            options = [str(opt).strip() for opt in raw_options if str(opt).strip()]
            if len(options) < 2:
                continue
            # Ensure correct_answer matches an option (case-insensitive normalization)
            matched_opt = next((o for o in options if o.lower() == correct_answer.lower()), None)
            if not matched_opt:
                continue
            correct_answer = matched_opt
        elif q_type == "true_false":
            options = ["True", "False"]
            norm = correct_answer.lower()
            if norm in ("true", "t"):
                correct_answer = "True"
            elif norm in ("false", "f"):
                correct_answer = "False"
            else:
                continue
        else:  # short_answer
            options = []

        q_num = len(validated) + 1
        validated.append({
            "id":             f"q{q_num}",
            "number":         q_num,
            "type":           q_type,
            "question":       question_text,
            "options":        options,
            "correct_answer": correct_answer,
            "explanation":    explanation or f"Supported by {chunk['source']} (Page {chunk['page']}).",
            "document":       chunk["source"],
            "document_id":    chunk["document_id"],
            "page":           chunk["page"],
            "chunk_id":       chunk["chunk_id"],
            "snippet":        _make_snippet(chunk["text"]),
            "text":           chunk["text"],
        })

        if len(validated) >= max_questions:
            break

    return validated


def generate_quiz(
    resolved_docs: list[dict],
    num_questions: int = 5,
    difficulty: str = "medium",
    question_types: list[str] | None = None,
    provider_override: str | None = None,
) -> dict:
    """
    Generate a grounded quiz from the selected PDF documents.
    Supports Groq primary and Gemini fallback.
    """
    if num_questions not in ALLOWED_COUNTS:
        raise ValueError("num_questions must be 5, 10, or 15.")

    diff = (difficulty or "medium").strip().lower()
    if diff not in ALLOWED_DIFFICULTIES:
        raise ValueError("difficulty must be easy, medium, or hard.")

    q_types = [t.strip().lower() for t in (question_types or ["mcq", "true_false", "short_answer"]) if t]
    q_types = [t for t in dict.fromkeys(q_types) if t in ALLOWED_TYPES]
    if not q_types:
        raise ValueError("Select at least one valid question type (mcq, true_false, short_answer).")

    chunks = _collect_selected_chunks(resolved_docs)
    if not chunks:
        raise ValueError("Selected documents have no indexed text available for quiz generation.")

    prompt = _build_quiz_prompt(chunks, num_questions, diff, q_types)

    def _run_and_parse(use_provider: str) -> tuple[list[dict], str]:
        if use_provider == "gemini":
            raw_response = _call_gemini(prompt, json_mode=True)
            prov = "gemini"
        else:
            raw_response, prov = _call_groq(prompt, json_mode=True, max_tokens=4096)
        parsed = _extract_json_payload(raw_response)
        valid_qs = _validate_and_ground_questions(parsed, chunks, set(q_types), num_questions)
        if not valid_qs:
            raise ValueError("Could not generate valid grounded questions from the selected documents.")
        return valid_qs, prov

    if provider_override == "gemini":
        questions, provider_used = _run_and_parse("gemini")
    elif provider_override == "groq":
        questions, provider_used = _run_and_parse("groq")
    elif config.GROQ_API_KEY:
        try:
            questions, provider_used = _run_and_parse("groq")
        except Exception as groq_err:
            if config.GEMINI_API_KEY:
                print(f"[WARN] Groq quiz generation failed ({groq_err}); retrying with Gemini fallback.")
                questions, provider_used = _run_and_parse("gemini")
            else:
                raise
    else:
        questions, provider_used = _run_and_parse("gemini")

    return {
        "questions": questions,
        "provider":  provider_used,
    }


def _tokenize_keywords(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", (text or "").lower())
    return {w for w in words if len(w) > 2 and w not in _STOP_WORDS}


def evaluate_quiz_submission(questions: list[dict], user_answers: dict) -> dict:
    """
    Evaluate submitted quiz answers.
    - MCQ & True/False: exact normalized match.
    - Short Answer: keyword/phrase overlap with explicit uncertainty flag when ambiguous.
    """
    answers_map = user_answers if isinstance(user_answers, dict) else {}

    correct_count = 0
    incorrect_count = 0
    unanswered_count = 0
    uncertain_count = 0
    review = []

    for q in questions:
        qid = q["id"]
        user_ans = str(answers_map.get(qid, "") or "").strip()
        expected = str(q["correct_answer"]).strip()
        q_type = q["type"]

        if not user_ans:
            unanswered_count += 1
            status = "unanswered"
            is_correct = False
            eval_note = "No answer was submitted."
        elif q_type in ("mcq", "true_false"):
            is_correct = user_ans.lower() == expected.lower()
            if is_correct:
                correct_count += 1
                status = "correct"
                eval_note = "Exact match."
            else:
                incorrect_count += 1
                status = "incorrect"
                eval_note = "Selected answer does not match the expected answer."
        else:
            # Short answer evaluation: transparent keyword overlap
            user_norm = re.sub(r"\s+", " ", user_ans.lower()).strip()
            exp_norm = re.sub(r"\s+", " ", expected.lower()).strip()

            if user_norm == exp_norm or (len(user_norm) >= 6 and user_norm in exp_norm) or (len(exp_norm) >= 6 and exp_norm in user_norm):
                is_correct = True
                correct_count += 1
                status = "correct"
                eval_note = "Matches expected answer."
            else:
                exp_tokens = _tokenize_keywords(expected)
                user_tokens = _tokenize_keywords(user_ans)
                overlap = len(exp_tokens & user_tokens)
                ratio = overlap / max(1, len(exp_tokens))

                if ratio >= 0.6 and overlap >= 2:
                    is_correct = True
                    correct_count += 1
                    status = "correct"
                    eval_note = f"Matched {overlap}/{len(exp_tokens)} key terms from the expected answer."
                elif ratio >= 0.25 or overlap >= 1:
                    is_correct = False
                    uncertain_count += 1
                    status = "uncertain"
                    eval_note = (
                        "Partial keyword overlap detected; automated grading cannot confirm exact "
                        "semantic equivalence. Please compare with the expected answer and explanation."
                    )
                else:
                    is_correct = False
                    incorrect_count += 1
                    status = "incorrect"
                    eval_note = "Low overlap with the expected answer."

        review.append({
            "id":              qid,
            "number":          q["number"],
            "type":            q_type,
            "question":        q["question"],
            "options":         q.get("options", []),
            "user_answer":     user_ans,
            "correct_answer":  expected,
            "explanation":     q.get("explanation", ""),
            "status":          status,
            "is_correct":      is_correct,
            "evaluation_note": eval_note,
            "citation": {
                "id":          q["number"],
                "document":    q["document"],
                "document_id": q["document_id"],
                "page":        q["page"],
                "chunk_id":    q.get("chunk_id", ""),
                "snippet":     q.get("snippet", ""),
                "text":        q.get("text", ""),
            },
        })

    total = len(questions)
    score_pct = round((correct_count / total) * 100, 1) if total > 0 else 0.0

    if score_pct >= 80:
        summary = "Strong performance! Your answers align closely with the selected source documents."
    elif score_pct >= 50:
        summary = "Good effort. Review the missed or uncertain questions and check the cited PDF pages."
    else:
        summary = "Needs review. Open the cited PDF pages in the review below to strengthen understanding."

    return {
        "total_questions":  total,
        "correct_count":    correct_count,
        "incorrect_count":  incorrect_count,
        "unanswered_count": unanswered_count,
        "uncertain_count":  uncertain_count,
        "score_percentage": score_pct,
        "summary":          summary,
        "review":           review,
    }
