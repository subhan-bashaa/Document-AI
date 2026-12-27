// components/FlashcardPanel.jsx — Flashcards Learning Workspace

import { useState, useEffect } from "react";
import {
  generateFlashcards,
  getFlashcardSets,
  getFlashcardSet,
  updateFlashcardProgress,
  deleteFlashcardSet,
} from "../services/api";
import Flashcard from "./Flashcard";
import LearningProgress from "./LearningProgress";
import {
  FlashcardIcon,
  FileIcon,
  SparklesIcon,
  BookOpenIcon,
  ShuffleIcon,
  RotateCcwIcon,
  CheckIcon,
  AlertIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  TrashIcon,
  LoaderIcon,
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
  { id: "mixed", label: "Mixed" },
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
        documentIds: selectedDocs.map((d) => d.document_id),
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
      <section className="workspace-scroll-panel" aria-label="Flashcards Workspace">
        <div className="quiz-container animate-fade-in">
          <div className="workspace-page-header">
            <div className="workspace-page-icon" aria-hidden="true">
              <FlashcardIcon size={20} />
            </div>
            <div>
              <h1 className="quiz-title">Flashcards Workspace</h1>
              <p className="quiz-subtitle">
                Build active-recall study decks from your PDFs with progress tracking and citations.
              </p>
            </div>
          </div>

          {error && (
            <div className="quiz-error-banner" role="alert">
              <AlertIcon size={15} />
              <span>{error}</span>
            </div>
          )}

          <div className="workspace-card">
            <div className="quiz-field">
              <div className="quiz-field-header">
                <span className="quiz-field-label">
                  Selected Documents ({selectedDocs.length})
                </span>
                {selectedDocs.length === 0 && documents.length > 0 && (
                  <button
                    type="button"
                    className="sidebar-mini-btn"
                    onClick={onSelectAllDocuments}
                  >
                    Select All PDFs
                  </button>
                )}
              </div>

              {selectedDocs.length === 0 ? (
                <div className="quiz-empty-docs">
                  <span>Select one or more PDF documents from the sidebar to generate flashcards.</span>
                </div>
              ) : (
                <div className="quiz-doc-chips">
                  {selectedDocs.map((d) => (
                    <span key={d.document_id} className="quiz-doc-chip">
                      <FileIcon size={13} />
                      <span>{d.name}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="quiz-config-grid">
              <div className="quiz-field">
                <div className="quiz-field-label">Number of Cards</div>
                <div className="segmented-control" role="group" aria-label="Number of cards">
                  {CARD_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className={`segmented-btn ${numCards === cnt ? "active" : ""}`}
                      onClick={() => setNumCards(cnt)}
                    >
                      {cnt} Cards
                    </button>
                  ))}
                </div>
              </div>

              <div className="quiz-field">
                <div className="quiz-field-label">Difficulty</div>
                <div className="segmented-control" role="group" aria-label="Difficulty level">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`segmented-btn ${difficulty === d.id ? "active" : ""}`}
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
                className="primary-cta-btn"
                onClick={handleGenerate}
                disabled={isGenerating || selectedDocs.length === 0}
              >
                {isGenerating ? <LoaderIcon size={16} /> : <SparklesIcon size={16} />}
                <span>{isGenerating ? "Generating Flashcards…" : "Generate Flashcards"}</span>
              </button>
            </div>
          </div>

          <div className="quiz-history-section">
            <h2 className="quiz-section-heading">
              <BookOpenIcon size={16} />
              <span>Saved Flashcard Sets ({history.length})</span>
            </h2>

            {history.length === 0 ? (
              <div className="quiz-history-empty">
                No flashcard sets generated yet. Configure your deck above and click Generate Flashcards.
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
                      {item.card_count} cards · {item.difficulty} ·{" "}
                      {(item.document_names || []).join(", ")}
                    </div>
                    <div className="quiz-history-meta">
                      {item.stats?.know_it_count ?? 0} known · {item.stats?.need_practice_count ?? 0} need practice
                    </div>
                    <div className="quiz-history-actions">
                      <button
                        type="button"
                        className="secondary-btn compact"
                        onClick={() => handleOpenSet(item.id)}
                      >
                        Continue Learning
                      </button>
                      <button
                        type="button"
                        className="icon-danger-btn"
                        onClick={() => handleDeleteSet(item.id)}
                        title="Delete flashcard set"
                        aria-label={`Delete ${item.title}`}
                      >
                        <TrashIcon size={14} />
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
      <section className="workspace-scroll-panel" aria-label="Flashcard study session">
        <div className="quiz-container animate-fade-in">
          <div className="quiz-attempt-topbar">
            <div>
              <h2 className="quiz-title">{activeSet.title}</h2>
              <div className="quiz-subtitle">
                {(activeSet.document_names || []).join(", ")} · {activeSet.difficulty}
              </div>
            </div>
            <div className="quiz-attempt-actions">
              <button type="button" className="secondary-btn compact" onClick={handleShuffle}>
                <ShuffleIcon size={13} />
                <span>Shuffle</span>
              </button>
              <button type="button" className="secondary-btn compact" onClick={handleRestartSession}>
                <RotateCcwIcon size={13} />
                <span>Restart</span>
              </button>
              <button type="button" className="secondary-btn compact" onClick={() => setView("setup")}>
                <ChevronLeftIcon size={13} />
                <span>All Sets</span>
              </button>
            </div>
          </div>

          <LearningProgress stats={stats} />

          <div className="fc-mode-bar">
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-btn ${!practiceOnly ? "active" : ""}`}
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
                className={`segmented-btn ${practiceOnly ? "active" : ""}`}
                disabled={stats.need_practice_count === 0}
                onClick={() => {
                  setPracticeOnly(true);
                  setCurrentIdx(0);
                  setIsFlipped(false);
                }}
              >
                Need Practice ({stats.need_practice_count})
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
              <AlertIcon size={15} />
              <span>{error}</span>
            </div>
          )}

          {!currentCard ? (
            <div className="quiz-history-empty">
              {practiceOnly
                ? "No cards marked Need Practice. Switch back to All Cards to continue."
                : "No flashcards available in this set."}
            </div>
          ) : (
            <>
              <Flashcard
                card={currentCard}
                status={currentStatus}
                isFlipped={isFlipped}
                onFlip={() => setIsFlipped((f) => !f)}
                onCitationClick={onCitationClick}
                allCitations={allCitations}
              />

              <div className="fc-controls-row">
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={safeIdx === 0}
                  onClick={() => {
                    setCurrentIdx((i) => Math.max(0, i - 1));
                    setIsFlipped(false);
                  }}
                >
                  <ChevronLeftIcon size={14} />
                  <span>Previous</span>
                </button>

                <div className="fc-mark-buttons">
                  <button
                    type="button"
                    className={`fc-mark-btn practice ${
                      currentStatus === "need_practice" ? "active" : ""
                    }`}
                    onClick={() => handleMarkCard(currentCard.id, "need_practice")}
                  >
                    <RotateCcwIcon size={14} />
                    <span>Need Practice</span>
                  </button>
                  <button
                    type="button"
                    className={`fc-mark-btn know ${currentStatus === "know_it" ? "active" : ""}`}
                    onClick={() => handleMarkCard(currentCard.id, "know_it")}
                  >
                    <CheckIcon size={14} />
                    <span>Know It</span>
                  </button>
                </div>

                <button
                  type="button"
                  className="secondary-btn"
                  disabled={safeIdx >= visibleCards.length - 1}
                  onClick={() => {
                    setCurrentIdx((i) => Math.min(visibleCards.length - 1, i + 1));
                    setIsFlipped(false);
                  }}
                >
                  <span>Next</span>
                  <ChevronRightIcon size={14} />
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
