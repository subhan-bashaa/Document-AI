import { useState, useEffect } from "react";
import { generateQuiz, getQuizzes, getQuiz, submitQuiz } from "../services/api";
import {
  QuizIcon,
  FileIcon,
  BookOpenIcon,
  SparklesIcon,
  CheckIcon,
  RotateCcwIcon,
  AlertIcon,
} from "./Icons";

const QUESTION_COUNTS = [5, 10, 15];
const DIFFICULTIES = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];
const QUESTION_TYPES = [
  { id: "mcq", label: "Multiple Choice (MCQ)" },
  { id: "true_false", label: "True / False" },
  { id: "short_answer", label: "Short Answer" },
];

export default function QuizPanel({
  documents = [],
  selectedDocumentIds = [],
  activeConversationId = null,
  onSelectAllDocuments = () => {},
  onCitationClick = () => {},
}) {
  const [view, setView] = useState("setup"); // "setup" | "attempt" | "results"
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [questionTypes, setQuestionTypes] = useState(["mcq", "true_false", "short_answer"]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const [activeQuiz, setActiveQuiz] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [attemptResult, setAttemptResult] = useState(null);
  const [history, setHistory] = useState([]);

  const selectedDocs = documents.filter(
    (d) => d.document_id && selectedDocumentIds.includes(d.document_id)
  );

  async function loadHistory() {
    try {
      const res = await getQuizzes();
      if (Array.isArray(res?.quizzes)) {
        setHistory(res.quizzes);
      }
    } catch (err) {
      console.warn("[WARN] Could not load quiz history:", err.message);
    }
  }

  useEffect(() => {
    let mounted = true;
    getQuizzes()
      .then((res) => {
        if (mounted && Array.isArray(res?.quizzes)) {
          setHistory(res.quizzes);
        }
      })
      .catch((err) => {
        console.warn("[WARN] Could not load quiz history:", err.message);
      });
    return () => {
      mounted = false;
    };
  }, []);

  function toggleType(typeId) {
    setQuestionTypes((prev) =>
      prev.includes(typeId)
        ? prev.filter((t) => t !== typeId)
        : [...prev, typeId]
    );
  }

  async function handleStartQuiz() {
    setError(null);
    if (selectedDocs.length === 0) {
      setError("Please select at least one PDF document from the sidebar.");
      return;
    }
    if (questionTypes.length === 0) {
      setError("Please select at least one question type.");
      return;
    }

    setIsGenerating(true);
    try {
      const res = await generateQuiz({
        documentIds:    selectedDocs.map((d) => d.document_id),
        numQuestions,
        difficulty,
        questionTypes,
        conversationId: activeConversationId,
      });
      setActiveQuiz(res.quiz);
      setAnswers({});
      setCurrentIdx(0);
      setAttemptResult(null);
      setView("attempt");
      loadHistory();
    } catch (err) {
      setError(err.message || "Failed to generate quiz.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleSubmitQuiz() {
    if (!activeQuiz) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await submitQuiz(activeQuiz.id, answers);
      setAttemptResult(res.attempt);
      setView("results");
      loadHistory();
    } catch (err) {
      setError(err.message || "Failed to submit quiz.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleOpenHistoryQuiz(quizId, openResults = false) {
    setError(null);
    try {
      const res = await getQuiz(quizId);
      setActiveQuiz(res.quiz);
      setAnswers({});
      setCurrentIdx(0);
      if (openResults && res.latest_attempt) {
        setAttemptResult(res.latest_attempt);
        setView("results");
      } else {
        setAttemptResult(null);
        setView("attempt");
      }
    } catch (err) {
      setError(err.message || "Failed to load quiz.");
    }
  }

  function handleRetake() {
    setAnswers({});
    setCurrentIdx(0);
    setAttemptResult(null);
    setView("attempt");
  }

  // ── Setup & History Screen ────────────────────────────────────────────────
  if (view === "setup") {
    return (
      <section className="quiz-panel" aria-label="AI Quiz Generator">
        <div className="quiz-container">
          <div className="quiz-header-card">
            <div>
              <h2 className="quiz-title"><QuizIcon size={20} /> AI Quiz Generator</h2>
              <p className="quiz-subtitle">
                Generate grounded quizzes strictly from your selected PDF documents with page-level citations.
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
                <div className="quiz-field-label">Number of Questions</div>
                <div className="quiz-option-row">
                  {QUESTION_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      className={`quiz-pill-btn ${numQuestions === cnt ? "active" : ""}`}
                      onClick={() => setNumQuestions(cnt)}
                    >
                      {cnt} Questions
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
              <div className="quiz-field-label">Question Types</div>
              <div className="quiz-option-row">
                {QUESTION_TYPES.map((t) => (
                  <label key={t.id} className={`quiz-check-pill ${questionTypes.includes(t.id) ? "active" : ""}`}>
                    <input
                      type="checkbox"
                      checked={questionTypes.includes(t.id)}
                      onChange={() => toggleType(t.id)}
                    />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="quiz-start-row">
              <button
                type="button"
                className="ask-button"
                onClick={handleStartQuiz}
                disabled={isGenerating || selectedDocs.length === 0 || questionTypes.length === 0}
              >
                <SparklesIcon size={15} />
                <span>{isGenerating ? "Generating Quiz..." : "Start Quiz"}</span>
              </button>
            </div>
          </div>

          {/* ── Quiz History ─────────────────────────────────────── */}
          <div className="quiz-history-section">
            <h3 className="quiz-section-heading"><BookOpenIcon size={16} /> Quiz History ({history.length})</h3>
            {history.length === 0 ? (
              <div className="quiz-history-empty">
                No quizzes generated yet. Configure options above and click Start Quiz.
              </div>
            ) : (
              <div className="quiz-history-grid">
                {history.map((item) => (
                  <div key={item.id} className="quiz-history-card">
                    <div className="quiz-history-top">
                      <div className="quiz-history-title" title={item.title}>
                        {item.title}
                      </div>
                      {item.latest_attempt ? (
                        <span className="quiz-score-badge">
                          {item.latest_attempt.score_percentage}%
                        </span>
                      ) : (
                        <span className="quiz-status-badge">Not attempted</span>
                      )}
                    </div>
                    <div className="quiz-history-meta">
                      {item.question_count} Qs · {item.difficulty} · {(item.document_names || []).join(", ")}
                    </div>
                    <div className="quiz-history-actions">
                      {item.latest_attempt && (
                        <button
                          type="button"
                          className="sidebar-mini-btn"
                          onClick={() => handleOpenHistoryQuiz(item.id, true)}
                        >
                          View Results
                        </button>
                      )}
                      <button
                        type="button"
                        className="sidebar-mini-btn"
                        onClick={() => handleOpenHistoryQuiz(item.id, false)}
                      >
                        {item.latest_attempt ? "Retake" : "Attempt"}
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

  // ── Interactive Quiz Attempt Screen ───────────────────────────────────────
  if (view === "attempt" && activeQuiz) {
    const questions = activeQuiz.questions || [];
    const currentQ = questions[currentIdx];
    const answeredCount = questions.filter((q) => (answers[q.id] || "").trim().length > 0).length;
    const progressPct = questions.length > 0 ? Math.round(((currentIdx + 1) / questions.length) * 100) : 0;

    return (
      <section className="quiz-panel" aria-label="Quiz attempt">
        <div className="quiz-container">
          <div className="quiz-attempt-topbar">
            <div>
              <h2 className="quiz-title">{activeQuiz.title}</h2>
              <div className="quiz-subtitle">
                Question {currentIdx + 1} of {questions.length} · {answeredCount} answered
              </div>
            </div>
            <button
              type="button"
              className="clear-chat-btn"
              onClick={() => setView("setup")}
            >
              ← Exit Quiz
            </button>
          </div>

          <div className="quiz-progress-track" aria-label={`Progress ${progressPct}%`}>
            <div className="quiz-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="quiz-nav-pills">
            {questions.map((q, idx) => {
              const isAnswered = Boolean((answers[q.id] || "").trim());
              return (
                <button
                  key={q.id}
                  type="button"
                  className={`quiz-num-pill ${idx === currentIdx ? "current" : ""} ${isAnswered ? "answered" : ""}`}
                  onClick={() => setCurrentIdx(idx)}
                >
                  {q.number}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="quiz-error-banner" role="alert">
              ⚠️ {error}
            </div>
          )}

          {currentQ && (
            <div className="quiz-question-card">
              <div className="quiz-q-meta">
                <span className="quiz-type-badge">{currentQ.type.replace("_", " ").toUpperCase()}</span>
                <span className="quiz-diff-badge">{activeQuiz.difficulty}</span>
              </div>

              <h3 className="quiz-q-text">{currentQ.question}</h3>

              {currentQ.type === "mcq" && (
                <div className="quiz-options-list">
                  {currentQ.options.map((opt, i) => (
                    <label
                      key={i}
                      className={`quiz-option-item ${answers[currentQ.id] === opt ? "selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name={`q-${currentQ.id}`}
                        checked={answers[currentQ.id] === opt}
                        onChange={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              )}

              {currentQ.type === "true_false" && (
                <div className="quiz-option-row">
                  {["True", "False"].map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`quiz-pill-btn ${answers[currentQ.id] === val ? "active" : ""}`}
                      onClick={() => setAnswers((prev) => ({ ...prev, [currentQ.id]: val }))}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              )}

              {currentQ.type === "short_answer" && (
                <textarea
                  className="chat-input quiz-short-input"
                  rows={3}
                  placeholder="Type your answer based on the selected PDFs..."
                  value={answers[currentQ.id] || ""}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [currentQ.id]: e.target.value }))}
                />
              )}
            </div>
          )}

          <div className="quiz-attempt-footer">
            <button
              type="button"
              className="clear-chat-btn"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              ← Previous
            </button>

            <div className="quiz-attempt-actions">
              {currentIdx < questions.length - 1 && (
                <button
                  type="button"
                  className="new-chat-btn"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                >
                  Next →
                </button>
              )}
              <button
                type="button"
                className="ask-button"
                onClick={handleSubmitQuiz}
                disabled={isSubmitting}
              >
                <CheckIcon size={15} />
                <span>{isSubmitting ? "Evaluating..." : "Submit Quiz"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ── Results & Answer Review Dashboard ─────────────────────────────────────
  if (view === "results" && attemptResult) {
    const allCitations = (attemptResult.review || []).map((r) => r.citation).filter(Boolean);

    return (
      <section className="quiz-panel" aria-label="Quiz results">
        <div className="quiz-container">
          <div className="quiz-attempt-topbar">
            <div>
              <h2 className="quiz-title"><QuizIcon size={20} /> Quiz Results</h2>
              <div className="quiz-subtitle">{activeQuiz?.title}</div>
            </div>
            <div className="quiz-attempt-actions">
              <button type="button" className="new-chat-btn" onClick={handleRetake}>
                <RotateCcwIcon size={13} /> Retake Quiz
              </button>
              <button type="button" className="clear-chat-btn" onClick={() => setView("setup")}>
                ← Back to Setup
              </button>
            </div>
          </div>

          <div className="quiz-stats-grid">
            <div className="quiz-stat-card highlight">
              <div className="quiz-stat-value">{attemptResult.score_percentage}%</div>
              <div className="quiz-stat-label">Final Score</div>
            </div>
            <div className="quiz-stat-card">
              <div className="quiz-stat-value">{attemptResult.total_questions}</div>
              <div className="quiz-stat-label">Total</div>
            </div>
            <div className="quiz-stat-card success">
              <div className="quiz-stat-value">{attemptResult.correct_count}</div>
              <div className="quiz-stat-label">Correct</div>
            </div>
            <div className="quiz-stat-card error">
              <div className="quiz-stat-value">{attemptResult.incorrect_count}</div>
              <div className="quiz-stat-label">Incorrect</div>
            </div>
            <div className="quiz-stat-card">
              <div className="quiz-stat-value">{attemptResult.unanswered_count}</div>
              <div className="quiz-stat-label">Unanswered</div>
            </div>
            {attemptResult.uncertain_count > 0 && (
              <div className="quiz-stat-card warning">
                <div className="quiz-stat-value">{attemptResult.uncertain_count}</div>
                <div className="quiz-stat-label">Needs Review</div>
              </div>
            )}
          </div>

          {attemptResult.summary && (
            <div className="quiz-summary-banner">{attemptResult.summary}</div>
          )}

          <div className="quiz-review-list">
            {(attemptResult.review || []).map((item) => (
              <div key={item.id} className={`quiz-review-card status-${item.status}`}>
                <div className="quiz-review-header">
                  <span className="quiz-review-num">Q{item.number} · {item.type.replace("_", " ").toUpperCase()}</span>
                  <span className={`quiz-status-pill ${item.status}`}>
                    {item.status === "correct"
                      ? "Correct"
                      : item.status === "uncertain"
                      ? "Needs Self-Review"
                      : item.status === "unanswered"
                      ? "Unanswered"
                      : "Incorrect"}
                  </span>
                </div>

                <div className="quiz-review-question">{item.question}</div>

                <div className="quiz-review-answers">
                  <div>
                    <strong>Your Answer:</strong>{" "}
                    <span>{item.user_answer || <em>No answer</em>}</span>
                  </div>
                  <div>
                    <strong>Expected Answer:</strong>{" "}
                    <span className="quiz-expected-ans">{item.correct_answer}</span>
                  </div>
                </div>

                {item.evaluation_note && (
                  <div className="quiz-eval-note">{item.evaluation_note}</div>
                )}

                <div className="quiz-explanation">
                  <strong>Explanation:</strong> {item.explanation}
                </div>

                {item.citation && (
                  <button
                    type="button"
                    className="quiz-citation-btn"
                    onClick={() => onCitationClick(item.citation, allCitations)}
                  >
                    <FileIcon size={13} /> Source: {item.citation.document} · Page {item.citation.page} (Open PDF)
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return null;
}
