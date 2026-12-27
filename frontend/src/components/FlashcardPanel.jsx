import { useState, useEffect } from "react";
import {
  generateFlashcards,
  getFlashcardSets,
  getFlashcardSet,
  updateFlashcardProgress,
  deleteFlashcardSet,
} from "../services/api";
import {
  FlashcardIcon,
  FileIcon,
  SparklesIcon,
  BookOpenIcon,
  ShuffleIcon,
  RotateCcwIcon,
  CheckIcon,
  AlertIcon,
} from "./Icons";

const CARD_COUNTS = [5, 10, 15, 20];
const DIFFICULTIES = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];
const CONTENT_TYPES = [
  { id: "important_concepts", label: "Important Concepts" },
  { id: "definitions", label: "Definitions" },
  { id: "key_points", label: "Key Points" },
  { id: "technical_terms", label: "Technical Terms" },
  { id: "mixed", label: "Mixed Flashcards" },
];

export default function FlashcardPanel({
  documents = [],
  selectedDocumentIds = [],
  activeConversationId = null,
  onSelectAllDocuments = () => {},
  onCitationClick = () => {},
}) {
  const [view, setView] = useState("setup"); // "setup" | "study"
  const [numCards, setNumCards] = useState(10);
  const [difficulty, setDifficulty] = useState("medium");
  const [contentType, setContentType] = useState("mixed");

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);

  const [activeSet, setActiveSet] = useState(null);
  const [deckOrder, setDeckOrder] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [practiceOnly, setPracticeOnly] = useState(false);
  const [history, setHistory] = useState([]);

  const selectedDocs = documents.filter(
    (d) => d.document_id && selectedDocumentIds.includes(d.document_id)
  );

  async function refreshHistory() {
    try {
      const res = await getFlashcardSets();
      if (Array.isArray(res?.flashcard_sets)) {
        setHistory(res.flashcard_sets);
      }
    } catch (err) {
      console.warn("[WARN] Could not load flashcard history:", err.message);
    }
  }

  useEffect(() => {
    let mounted = true;
    getFlashcardSets()
      .then((res) => {
        if (mounted && Array.isArray(res?.flashcard_sets)) {
          setHistory(res.flashcard_sets);
        }
      })
      .catch((err) => {
        console.warn("[WARN] Could not load flashcard history:", err.message);
      });
    return () => {
      mounted = false;
    };
  }, []);

  function openStudySet(fcSet) {
    setActiveSet(fcSet);
    setDeckOrder((fcSet.cards || []).map((c) => c.id));
    setCurrentIdx(0);
    setIsFlipped(false);
    setPracticeOnly(false);
    setView("study");
  }

  async function handleGenerate() {
    setError(null);
    if (selectedDocs.length === 0) {
      setError("Please select at least one PDF document from the sidebar.");
      return;
    }

    setIsGenerating(true);
    try {
      const res = await generateFlashcards({
        documentIds:    selectedDocs.map((d) => d.document_id),
        numCards,
        difficulty,
        contentType,
        conversationId: activeConversationId,
      });
      openStudySet(res.flashcard_set);
      refreshHistory();
    } catch (err) {
      setError(err.message || "Failed to generate flashcards.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleOpenSet(setId) {
    setError(null);
    try {
      const res = await getFlashcardSet(setId);
      if (res?.flashcard_set) {
        openStudySet(res.flashcard_set);
      }
    } catch (err) {
      setError(err.message || "Failed to load flashcard set.");
    }
  }

  async function handleDeleteSet(setId) {
    try {
      await deleteFlashcardSet(setId);
      setHistory((prev) => prev.filter((item) => item.id !== setId));
      if (activeSet?.id === setId) {
        setActiveSet(null);
        setView("setup");
      }
    } catch (err) {
      setError(err.message || "Failed to delete flashcard set.");
    }
  }

  async function handleMarkCard(cardId, status) {
    if (!activeSet) return;
    try {
      const res = await updateFlashcardProgress(activeSet.id, {
        progress: { [cardId]: status },
      });
      if (res?.flashcard_set) {
        setActiveSet(res.flashcard_set);
        refreshHistory();
      }
    } catch (err) {
      setError(err.message || "Failed to save card progress.");
    }
  }

  async function handleRestartSession() {
    if (!activeSet) return;
    try {
      const res = await updateFlashcardProgress(activeSet.id, { reset: true });
      if (res?.flashcard_set) {
        openStudySet(res.flashcard_set);
        refreshHistory();
      }
    } catch (err) {
      setError(err.message || "Failed to restart session.");
    }
  }

  function handleShuffle() {
    if (!activeSet) return;
    const copy = [...deckOrder];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setDeckOrder(copy);
    setCurrentIdx(0);
    setIsFlipped(false);
  }

  // ── Setup & History Screen ────────────────────────────────────────────────
  if (view === "setup") {
    return (
      <section className="quiz-panel" aria-label="AI Flashcard Generator">
        <div className="quiz-container">
          <div className="quiz-header-card">
            <div>
              <h2 className="quiz-title"><FlashcardIcon size={20} /> AI Flashcard Generator</h2>
              <p className="quiz-subtitle">
                Generate source-grounded study flashcards from your selected PDFs with progress tracking and citations.
              </p>
            </div>
          </div>

          {error && (
            <div className="quiz-error-banner" role="alert">
              <AlertIcon size={15} /> <span>{error}</span>
            </div>
          )}

          <div className="quiz-setup-card">
            <div className="quiz-field">
              <div className="quiz-field-label">
                Selected PDFs ({selectedDocs.length})
              </div>
              {selectedDocs.length === 0 ? (
                <div className="quiz-empty-docs">
                  <span>No PDFs selected in the sidebar.</span>
                  {documents.length > 0 && (
                    <button
                      type="button"
                      className="sidebar-mini-btn"
                      onClick={onSelectAllDocuments}
                    >
                      Select All PDFs
                    </button>
                  )}
                </div>
              ) : (
                <div className="quiz-doc-chips">
                  {selectedDocs.map((d) => (
                    <span key={d.document_id} className="quiz-doc-chip">
                      <FileIcon size={13} /> {d.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="quiz-config-grid">
              <div className="quiz-field">
                <div className="quiz-field-label">Number of Flashcards</div>
                <div className="quiz-option-row">
                  {CARD_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className={`quiz-pill-btn ${numCards === cnt ? "active" : ""}`}
                      onClick={() => setNumCards(cnt)}
                    >
                      {cnt} Cards
                    </button>
                  ))}
                </div>
              </div>

              <div className="quiz-field">
                <div className="quiz-field-label">Difficulty</div>
                <div className="quiz-option-row">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`quiz-pill-btn ${difficulty === d.id ? "active" : ""}`}
                      onClick={() => setDifficulty(d.id)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="quiz-field">
              <div className="quiz-field-label">Content Type</div>
              <div className="quiz-option-row">
                {CONTENT_TYPES.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    className={`quiz-pill-btn ${contentType === ct.id ? "active" : ""}`}
                    onClick={() => setContentType(ct.id)}
                  >
                    {ct.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="quiz-start-row">
              <button
                type="button"
                className="ask-button"
                onClick={handleGenerate}
                disabled={isGenerating || selectedDocs.length === 0}
              >
                <SparklesIcon size={15} />
                <span>{isGenerating ? "Generating Flashcards..." : "Generate Flashcards"}</span>
              </button>
            </div>
          </div>

          <div className="quiz-history-section">
            <h3 className="quiz-section-heading"><BookOpenIcon size={16} /> Flashcard History ({history.length})</h3>
            {history.length === 0 ? (
              <div className="quiz-history-empty">
                No flashcard sets generated yet. Configure options above and click Generate Flashcards.
              </div>
            ) : (
              <div className="quiz-history-grid">
                {history.map((item) => (
                  <div key={item.id} className="quiz-history-card">
                    <div className="quiz-history-top">
                      <div className="quiz-history-title" title={item.title}>
                        {item.title}
                      </div>
                      <span className="quiz-score-badge">
                        {item.stats?.completion_percentage ?? 0}%
                      </span>
                    </div>
                    <div className="quiz-history-meta">
                      {item.card_count} cards · {item.difficulty} · {(item.document_names || []).join(", ")}
                    </div>
                    <div className="quiz-history-meta">
                      ✅ {item.stats?.know_it_count ?? 0} Know It · 🔁 {item.stats?.need_practice_count ?? 0} Need Practice
                    </div>
                    <div className="quiz-history-actions">
                      <button
                        type="button"
                        className="sidebar-mini-btn"
                        onClick={() => handleOpenSet(item.id)}
                      >
                        Study / Resume
                      </button>
                      <button
                        type="button"
                        className="sidebar-mini-btn"
                        onClick={() => handleDeleteSet(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // ── Interactive Study Screen ──────────────────────────────────────────────
  if (view === "study" && activeSet) {
    const cardMap = new Map((activeSet.cards || []).map((c) => [c.id, c]));
    const progress = activeSet.progress || {};
    const stats = activeSet.stats || {
      total_cards: (activeSet.cards || []).length,
      know_it_count: 0,
      need_practice_count: 0,
      remaining_count: (activeSet.cards || []).length,
      completion_percentage: 0,
    };

    const orderedCards = deckOrder.map((id) => cardMap.get(id)).filter(Boolean);
    const visibleCards = practiceOnly
      ? orderedCards.filter((c) => progress[c.id] === "need_practice")
      : orderedCards;

    const safeIdx = Math.min(currentIdx, Math.max(0, visibleCards.length - 1));
    const currentCard = visibleCards[safeIdx] || null;
    const currentStatus = currentCard ? progress[currentCard.id] : null;
    const allCitations = (activeSet.cards || []).map((c) => c.citation).filter(Boolean);

    return (
      <section className="quiz-panel" aria-label="Flashcard study session">
        <div className="quiz-container">
          <div className="quiz-attempt-topbar">
            <div>
              <h2 className="quiz-title">{activeSet.title}</h2>
              <div className="quiz-subtitle">
                {(activeSet.document_names || []).join(", ")} · {activeSet.difficulty}
              </div>
            </div>
            <div className="quiz-attempt-actions">
              <button type="button" className="sidebar-mini-btn" onClick={handleShuffle}>
                <ShuffleIcon size={12} /> Shuffle
              </button>
              <button type="button" className="sidebar-mini-btn" onClick={handleRestartSession}>
                <RotateCcwIcon size={12} /> Restart
              </button>
              <button type="button" className="clear-chat-btn" onClick={() => setView("setup")}>
                ← Back
              </button>
            </div>
          </div>

          {/* Learning Progress Dashboard */}
          <div className="quiz-stats-grid">
            <div className="quiz-stat-card highlight">
              <div className="quiz-stat-value">{stats.completion_percentage}%</div>
              <div className="quiz-stat-label">Completed</div>
            </div>
            <div className="quiz-stat-card">
              <div className="quiz-stat-value">{stats.total_cards}</div>
              <div className="quiz-stat-label">Total Cards</div>
            </div>
            <div className="quiz-stat-card success">
              <div className="quiz-stat-value">{stats.know_it_count}</div>
              <div className="quiz-stat-label">Know It</div>
            </div>
            <div className="quiz-stat-card warning">
              <div className="quiz-stat-value">{stats.need_practice_count}</div>
              <div className="quiz-stat-label">Need Practice</div>
            </div>
            <div className="quiz-stat-card">
              <div className="quiz-stat-value">{stats.remaining_count}</div>
              <div className="quiz-stat-label">Remaining</div>
            </div>
          </div>

          <div className="fc-mode-bar">
            <div className="quiz-option-row">
              <button
                type="button"
                className={`quiz-pill-btn ${!practiceOnly ? "active" : ""}`}
                onClick={() => {
                  setPracticeOnly(false);
                  setCurrentIdx(0);
                  setIsFlipped(false);
                }}
              >
                All Cards ({orderedCards.length})
              </button>
              <button
                type="button"
                className={`quiz-pill-btn ${practiceOnly ? "active" : ""}`}
                disabled={stats.need_practice_count === 0}
                onClick={() => {
                  setPracticeOnly(true);
                  setCurrentIdx(0);
                  setIsFlipped(false);
                }}
              >
                🔁 Need Practice Only ({stats.need_practice_count})
              </button>
            </div>
            {visibleCards.length > 0 && (
              <span className="fc-counter">
                Card {safeIdx + 1} of {visibleCards.length}
              </span>
            )}
          </div>

          {error && (
            <div className="quiz-error-banner" role="alert">
              ⚠️ {error}
            </div>
          )}

          {!currentCard ? (
            <div className="quiz-history-empty">
              {practiceOnly
                ? "No cards marked Need Practice! Switch back to All Cards to continue."
                : "No flashcards available in this set."}
            </div>
          ) : (
            <>
              {/* 3D Flip Card */}
              <div
                className={`fc-scene ${isFlipped ? "is-flipped" : ""}`}
                onClick={() => setIsFlipped((f) => !f)}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    setIsFlipped((f) => !f);
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={isFlipped ? "Flashcard back, click to flip" : "Flashcard front, click to flip"}
              >
                <div className="fc-card">
                  <div className="fc-face fc-front">
                    <div className="fc-card-header">
                      <span className="quiz-type-badge">{currentCard.topic}</span>
                      <span className="fc-side-label">FRONT · Click to flip</span>
                    </div>
                    <div className="fc-card-body">{currentCard.front}</div>
                    <div className="fc-card-footer">
                      {currentStatus === "know_it" && <span className="fc-badge-know"><CheckIcon size={13} /> Marked: Know It</span>}
                      {currentStatus === "need_practice" && <span className="fc-badge-practice"><RotateCcwIcon size={13} /> Marked: Need Practice</span>}
                    </div>
                  </div>

                  <div className="fc-face fc-back">
                    <div className="fc-card-header">
                      <span className="quiz-type-badge">{currentCard.topic}</span>
                      <span className="fc-side-label">BACK · Answer</span>
                    </div>
                    <div className="fc-card-body fc-back-body">{currentCard.back}</div>
                    <div className="fc-card-footer" onClick={(e) => e.stopPropagation()}>
                      {currentCard.citation && (
                        <button
                          type="button"
                          className="quiz-citation-btn"
                          onClick={() => onCitationClick(currentCard.citation, allCitations)}
                        >
                          <FileIcon size={13} /> {currentCard.document} · Page {currentCard.page} (Open PDF)
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Study Controls */}
              <div className="fc-controls-row">
                <button
                  type="button"
                  className="clear-chat-btn"
                  disabled={safeIdx === 0}
                  onClick={() => {
                    setCurrentIdx((i) => Math.max(0, i - 1));
                    setIsFlipped(false);
                  }}
                >
                  ← Previous
                </button>

                <div className="fc-mark-buttons">
                  <button
                    type="button"
                    className={`fc-mark-btn practice ${currentStatus === "need_practice" ? "active" : ""}`}
                    onClick={() => handleMarkCard(currentCard.id, "need_practice")}
                  >
                    <RotateCcwIcon size={14} /> Need Practice
                  </button>
                  <button
                    type="button"
                    className={`fc-mark-btn know ${currentStatus === "know_it" ? "active" : ""}`}
                    onClick={() => handleMarkCard(currentCard.id, "know_it")}
                  >
                    <CheckIcon size={14} /> Know It
                  </button>
                </div>

                <button
                  type="button"
                  className="new-chat-btn"
                  disabled={safeIdx >= visibleCards.length - 1}
                  onClick={() => {
                    setCurrentIdx((i) => Math.min(visibleCards.length - 1, i + 1));
                    setIsFlipped(false);
                  }}
                >
                  Next →
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    );
  }

  return null;
}
