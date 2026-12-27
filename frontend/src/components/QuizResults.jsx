// components/QuizResults.jsx — Quiz results dashboard and question-wise review

import {
  QuizIcon,
  RotateCcwIcon,
  ChevronLeftIcon,
  FileIcon,
  CheckCircleIcon,
  XCircleIcon,
  HelpCircleIcon,
} from "./Icons";

export default function QuizResults({
  activeQuiz,
  attemptResult,
  onRetake = () => {},
  onBack = () => {},
  onCitationClick = () => {},
}) {
  if (!attemptResult) return null;

  const allCitations = (attemptResult.review || []).map((r) => r.citation).filter(Boolean);

  return (
    <div className="quiz-container animate-fade-in">
      <div className="quiz-attempt-topbar">
        <div>
          <h2 className="quiz-title">
            <QuizIcon size={20} />
            <span>Quiz Results</span>
          </h2>
          <div className="quiz-subtitle">{activeQuiz?.title}</div>
        </div>
        <div className="quiz-attempt-actions">
          <button type="button" className="primary-cta-btn compact" onClick={onRetake}>
            <RotateCcwIcon size={14} />
            <span>Retry Quiz</span>
          </button>
          <button type="button" className="secondary-btn" onClick={onBack}>
            <ChevronLeftIcon size={14} />
            <span>Back to Setup</span>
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
          <div className="quiz-stat-label">Total Questions</div>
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
        {(attemptResult.review || []).map((item) => {
          const StatusIcon =
            item.status === "correct"
              ? CheckCircleIcon
              : item.status === "incorrect"
              ? XCircleIcon
              : HelpCircleIcon;

          return (
            <div key={item.id} className={`quiz-review-card status-${item.status}`}>
              <div className="quiz-review-header">
                <span className="quiz-review-num">
                  Q{item.number} · {item.type.replace("_", " ").toUpperCase()}
                </span>
                <span className={`quiz-status-pill ${item.status}`}>
                  <StatusIcon size={13} />
                  <span>
                    {item.status === "correct"
                      ? "Correct"
                      : item.status === "uncertain"
                      ? "Needs Self-Review"
                      : item.status === "unanswered"
                      ? "Unanswered"
                      : "Incorrect"}
                  </span>
                </span>
              </div>

              <div className="quiz-review-question">{item.question}</div>

              <div className="quiz-review-answers">
                <div className="quiz-answer-row">
                  <span className="quiz-answer-label">Your Answer:</span>
                  <span className="quiz-answer-val">
                    {item.user_answer || <em>No answer provided</em>}
                  </span>
                </div>
                <div className="quiz-answer-row">
                  <span className="quiz-answer-label">Expected Answer:</span>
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
                  <FileIcon size={13} />
                  <span>
                    {item.citation.document} · Page {item.citation.page}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
