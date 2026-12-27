// components/QuizConfiguration.jsx — AI Quiz setup panel

import { FileIcon, SparklesIcon, CheckIcon, LoaderIcon } from "./Icons";

const QUESTION_COUNTS = [5, 10, 15];
const DIFFICULTIES = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];
const QUESTION_TYPES = [
  { id: "mcq", label: "Multiple Choice" },
  { id: "true_false", label: "True / False" },
  { id: "short_answer", label: "Short Answer" },
];

export default function QuizConfiguration({
  documents = [],
  selectedDocs = [],
  numQuestions = 5,
  difficulty = "medium",
  questionTypes = [],
  isGenerating = false,
  onSelectAllDocuments = () => {},
  onNumQuestionsChange = () => {},
  onDifficultyChange = () => {},
  onToggleType = () => {},
  onStartQuiz = () => {},
}) {
  return (
    <div className="workspace-card">
      <div className="quiz-field">
        <div className="quiz-field-header">
          <span className="quiz-field-label">Selected Documents ({selectedDocs.length})</span>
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
            <span>Select one or more PDF documents from the sidebar to generate a quiz.</span>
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
          <div className="quiz-field-label">Number of Questions</div>
          <div className="segmented-control" role="group" aria-label="Number of questions">
            {QUESTION_COUNTS.map((cnt) => (
              <button
                key={cnt}
                type="button"
                className={`segmented-btn ${numQuestions === cnt ? "active" : ""}`}
                onClick={() => onNumQuestionsChange(cnt)}
              >
                {cnt} Questions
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
                onClick={() => onDifficultyChange(d.id)}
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
          {QUESTION_TYPES.map((t) => {
            const active = questionTypes.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                className={`quiz-check-pill ${active ? "active" : ""}`}
                onClick={() => onToggleType(t.id)}
                aria-pressed={active}
              >
                <span className="pill-check-box" aria-hidden="true">
                  {active && <CheckIcon size={11} />}
                </span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="quiz-start-row">
        <button
          type="button"
          className="primary-cta-btn"
          onClick={onStartQuiz}
          disabled={isGenerating || selectedDocs.length === 0 || questionTypes.length === 0}
        >
          {isGenerating ? <LoaderIcon size={16} /> : <SparklesIcon size={16} />}
          <span>{isGenerating ? "Generating Quiz…" : "Generate Quiz"}</span>
        </button>
      </div>
    </div>
  );
}
