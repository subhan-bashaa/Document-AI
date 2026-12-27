// components/QuizPanel.jsx — AI Quiz Workspace

import { useState, useEffect } from "react";
import { generateQuiz, getQuizzes, getQuiz, submitQuiz } from "../services/api";
import QuizConfiguration from "./QuizConfiguration";
import QuizQuestionCard from "./QuizQuestionCard";
import QuizResults from "./QuizResults";
import {
  QuizIcon,
  BookOpenIcon,
  CheckIcon,
  AlertIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LoaderIcon,
} from "./Icons";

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
      prev.includes(typeId) ? prev.filter((t) => t !== typeId) : [...prev, typeId]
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
        documentIds: selectedDocs.map((d) => d.document_id),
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
      <section className="workspace-scroll-panel" aria-label="AI Quiz Generator">
        <div className="quiz-container animate-fade-in">
          <div className="workspace-page-header">
            <div className="workspace-page-icon" aria-hidden="true">
              <QuizIcon size={20} />
            </div>
            <div>
              <h1 className="quiz-title">AI Quiz Workspace</h1>
              <p className="quiz-subtitle">
                Generate grounded assessments from your selected PDFs with page-level citations.
              </p>
            </div>
          </div>

          {error && (
            <div className="quiz-error-banner" role="alert">
              <AlertIcon size={15} />
              <span>{error}</span>
            </div>
          )}

          <QuizConfiguration
            documents={documents}
            selectedDocs={selectedDocs}
            numQuestions={numQuestions}
            difficulty={difficulty}
            questionTypes={questionTypes}
            isGenerating={isGenerating}
            onSelectAllDocuments={onSelectAllDocuments}
            onNumQuestionsChange={setNumQuestions}
            onDifficultyChange={setDifficulty}
            onToggleType={toggleType}
            onStartQuiz={handleStartQuiz}
          />

          <div className="quiz-history-section">
            <h2 className="quiz-section-heading">
              <BookOpenIcon size={16} />
              <span>Quiz History ({history.length})</span>
            </h2>

            {history.length === 0 ? (
              <div className="quiz-history-empty">
                No quizzes generated yet. Configure your options above and click Generate Quiz.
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
                        <span className="quiz-status-badge">Unattempted</span>
                      )}
                    </div>
                    <div className="quiz-history-meta">
                      {item.question_count} questions · {item.difficulty} ·{" "}
                      {(item.document_names || []).join(", ")}
                    </div>
                    <div className="quiz-history-actions">
                      {item.latest_attempt && (
                        <button
                          type="button"
                          className="secondary-btn compact"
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
                        {item.latest_attempt ? "Retake" : "Start Quiz"}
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
    const progressPct =
      questions.length > 0 ? Math.round(((currentIdx + 1) / questions.length) * 100) : 0;

    return (
      <section className="workspace-scroll-panel" aria-label="Quiz attempt">
        <div className="quiz-container animate-fade-in">
          <div className="quiz-attempt-topbar">
            <div>
              <h2 className="quiz-title">{activeQuiz.title}</h2>
              <div className="quiz-subtitle">
                Question {currentIdx + 1} of {questions.length} · {answeredCount} answered
              </div>
            </div>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setView("setup")}
            >
              <ChevronLeftIcon size={14} />
              <span>Exit Quiz</span>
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
                  className={`quiz-num-pill ${idx === currentIdx ? "current" : ""} ${
                    isAnswered ? "answered" : ""
                  }`}
                  onClick={() => setCurrentIdx(idx)}
                  aria-label={`Question ${q.number}${isAnswered ? ", answered" : ""}`}
                >
                  {q.number}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="quiz-error-banner" role="alert">
              <AlertIcon size={15} />
              <span>{error}</span>
            </div>
          )}

          <QuizQuestionCard
            question={currentQ}
            difficulty={activeQuiz.difficulty}
            answer={currentQ ? answers[currentQ.id] || "" : ""}
            onAnswerChange={(val) =>
              currentQ && setAnswers((prev) => ({ ...prev, [currentQ.id]: val }))
            }
          />

          <div className="quiz-attempt-footer">
            <button
              type="button"
              className="secondary-btn"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              <ChevronLeftIcon size={14} />
              <span>Previous</span>
            </button>

            <div className="quiz-attempt-actions">
              {currentIdx < questions.length - 1 && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                >
                  <span>Next</span>
                  <ChevronRightIcon size={14} />
                </button>
              )}
              <button
                type="button"
                className="primary-cta-btn compact"
                onClick={handleSubmitQuiz}
                disabled={isSubmitting}
              >
                {isSubmitting ? <LoaderIcon size={15} /> : <CheckIcon size={15} />}
                <span>{isSubmitting ? "Evaluating…" : "Submit Quiz"}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ── Results Screen ────────────────────────────────────────────────────────
  if (view === "results" && attemptResult) {
    return (
      <section className="workspace-scroll-panel" aria-label="Quiz results">
        <QuizResults
          activeQuiz={activeQuiz}
          attemptResult={attemptResult}
          onRetake={handleRetake}
          onBack={() => setView("setup")}
          onCitationClick={onCitationClick}
        />
      </section>
    );
  }

  return null;
}
