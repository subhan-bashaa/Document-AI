# rag/retriever.py – Semantic retrieval module (Phase 9)
#
# WHY THIS FILE EXISTS:
# When a user asks a question, we need to find the most relevant chunks
# from ChromaDB to pass as context to Gemini. This file handles that:
#   1. Embed the user's question using the same model used for documents
#      (but with task_type="retrieval_query" for better accuracy)
#   2. Ask ChromaDB for the top-K chunks closest to the query vector
#   3. Return those chunks so the generator can build a RAG prompt
#
# IMPORTANT: We use generate_query_embedding() (not generate_embeddings())
# because the query needs a different task_type than document chunks.

import re
from rag.embeddings  import generate_query_embedding
from rag.vectorstore import query_chunks, get_document_chunks, get_collection
from config          import config

_QUERY_STOP_WORDS = {
    "what", "is", "are", "was", "were", "the", "a", "an", "of", "in", "on",
    "to", "for", "and", "or", "by", "with", "about", "explain", "define",
    "describe", "tell", "me", "how", "why", "when", "where", "which", "who",
    "does", "do", "did", "can", "could", "would", "should", "this", "that",
    "these", "those", "between", "from", "its", "it",
}


def _extract_query_terms(query: str) -> tuple[list[str], list[str]]:
    """Return (meaningful_terms, short_acronym_candidates) from the query."""
    tokens = re.findall(r"[a-z0-9]+", (query or "").lower())
    terms = [t for t in tokens if t not in _QUERY_STOP_WORDS and len(t) >= 2]
    acronyms = [t for t in terms if 2 <= len(t) <= 6 and t.isalpha()]
    return terms, acronyms


def _matches_acronym(acronym: str, text: str) -> bool:
    """
    Check if a short acronym (e.g. 'cn') matches consecutive word initials
    in text (e.g. 'Computer Networks').
    """
    words = re.findall(r"[A-Za-z]+", text or "")
    n = len(acronym)
    if len(words) < n:
        return False
    for i in range(len(words) - n + 1):
        initials = "".join(words[i + j][0].lower() for j in range(n))
        if initials == acronym:
            return True
    return False


def _lexical_fallback_chunks(
    query: str,
    source_filter: str = None,
    document_ids: list[str] = None,
    source_filters: list[str] = None,
) -> list[dict]:
    """
    Find chunks matching exact query terms or acronyms (e.g. 'CN' -> 'Computer Networks')
    within the selected documents only.
    """
    terms, acronyms = _extract_query_terms(query)
    if not terms:
        return []

    raw_batches = []
    if document_ids is not None or source_filters is not None:
        doc_list = document_ids or []
        src_list = source_filters or []
        for i in range(max(len(doc_list), len(src_list))):
            ref_id = doc_list[i] if i < len(doc_list) else None
            ref_src = src_list[i] if i < len(src_list) else None
            res = get_document_chunks(ref_id) if ref_id else None
            if (not res or not res.get("documents")) and ref_src:
                res = get_document_chunks(ref_src)
            if res and res.get("documents"):
                raw_batches.append(res)
    elif source_filter:
        res = get_document_chunks(source_filter)
        if res and res.get("documents"):
            raw_batches.append(res)
    else:
        col = get_collection()
        if col.count() > 0:
            raw_batches.append(col.get(include=["documents", "metadatas"]))

    scored = []
    for batch in raw_batches:
        docs = batch.get("documents") or []
        metas = batch.get("metadatas") or []
        ids = batch.get("ids") or []
        for idx, text in enumerate(docs):
            if not text:
                continue
            meta = metas[idx] if idx < len(metas) and metas[idx] else {}
            source = meta.get("source", "unknown")
            page = int(meta.get("page", 0) or 0)
            lowered_text = text.lower()
            lowered_source = source.lower()

            score = 0
            for term in terms:
                if re.search(rf"\b{re.escape(term)}\b", lowered_text):
                    score += 2
                elif term in lowered_source:
                    score += 1
            for acr in acronyms:
                if _matches_acronym(acr, text) or _matches_acronym(acr, source.replace("_", " ")):
                    score += 3
                    if page == 1:
                        score += 1

            if score >= 2:
                scored.append((
                    score,
                    {
                        "text":          text,
                        "source":        source,
                        "document_id":   meta.get("document_id", ""),
                        "page":          page,
                        "chunk_id":      meta.get("chunk_id") or (ids[idx] if idx < len(ids) else f"{source}_lex_{idx}"),
                        "chunk_index":   int(meta.get("chunk_index", 0) or 0),
                        "distance":      round(max(0.25, 0.72 - min(score, 6) * 0.06), 4),
                        "lexical_match": True,
                    },
                ))

    scored.sort(key=lambda item: (-item[0], item[1]["page"]))
    return [item[1] for item in scored[:4]]


def retrieve_relevant_chunks(
    query: str,
    top_k: int = None,
    source_filter: str = None,
    document_ids: list[str] = None,
    source_filters: list[str] = None,
) -> list[dict]:
    """
    Find the top-k most semantically relevant document chunks for a query,
    combining ChromaDB vector search with lexical/acronym matching.
    """
    if not query or not query.strip():
        raise ValueError("query must be a non-empty string.")

    if top_k is None:
        top_k = config.TOP_K_RESULTS

    print(f"[Phase 9] Retrieving top-{top_k} chunks for query: "
          f"\"{query[:80]}{'...' if len(query) > 80 else ''}\"")

    # Step 1: Embed the query and search ChromaDB
    query_embedding = generate_query_embedding(query.strip())

    vector_chunks = query_chunks(
        query_embedding=query_embedding,
        top_k=top_k,
        source_filter=source_filter,
        document_ids=document_ids,
        source_filters=source_filters,
    )

    # Step 2: Merge with lexical/acronym matches (handles short abbreviations like "CN")
    lexical_chunks = _lexical_fallback_chunks(
        query=query.strip(),
        source_filter=source_filter,
        document_ids=document_ids,
        source_filters=source_filters,
    )

    merged_by_key = {}
    for c in vector_chunks:
        key = (c["source"], c["page"], c["chunk_index"], c["chunk_id"])
        merged_by_key[key] = c

    for c in lexical_chunks:
        key = (c["source"], c["page"], c["chunk_index"], c["chunk_id"])
        if key in merged_by_key:
            merged_by_key[key]["lexical_match"] = True
            merged_by_key[key]["distance"] = min(merged_by_key[key]["distance"], c["distance"])
        else:
            merged_by_key[key] = c

    chunks = sorted(merged_by_key.values(), key=lambda c: c["distance"])
    limit = min(max(top_k, (len(document_ids or source_filters or []) or 1) * 2), 12)
    chunks = chunks[:limit]

    print(f"[Phase 9] Retrieved {len(chunks)} relevant chunks.")
    for i, chunk in enumerate(chunks):
        print(f"  [{i+1}] source={chunk['source']} page={chunk['page']} "
              f"distance={chunk['distance']} lexical={chunk.get('lexical_match', False)}")

    return chunks
