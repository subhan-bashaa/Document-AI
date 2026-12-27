// components/QuizQuestionCard.jsx — Active quiz question card

import { CheckIcon } from "./Icons";

export default function QuizQuestionCard({
  question,
  difficulty,
  answer = "",
  onAnswerChange = () => {},
}) {
  if (!question) return null;

  return (
    <div className="quiz-question-card animate-fade-in">
      <div className="quiz-q-meta">
        <span className="quiz-type-badge">
          {question.type.replace("_", " ").toUpperCase()}
        </span>
        <span className="quiz-diff-badge">{difficulty}</span>
      </div>

      <h3 className="quiz-q-text">{question.question}</h3>

      {question.type === "mcq" && (
        <div className="quiz-options-list" role="radiogroup" aria-label="Answer options">
          {question.options.map((opt, i) => {
            const isSelected = answer === opt;
            const letter = String.fromCharCode(65 + i);
            return (
              <button
                key={i}
                type="button"
                className={`quiz-option-item ${isSelected ? "selected" : ""}`}
                onClick={() => onAnswerChange(opt)}
                role="radio"
                aria-checked={isSelected}
              >
                <span className="quiz-option-letter" aria-hidden="true">
                  {isSelected ? <CheckIcon size={13} /> : letter}
                </span>
                <span className="quiz-option-text">{opt}</span>
              </button>
            );
          })}
        </div>
      )}

      {question.type === "true_false" && (
        <div className="quiz-tf-grid" role="radiogroup" aria-label="True or False">
          {["True", "False"].map((val) => {
            const isSelected = answer === val;
            return (
              <button
                key={val}
                type="button"
                className={`quiz-tf-btn ${isSelected ? "selected" : ""}`}
                onClick={() => onAnswerChange(val)}
                role="radio"
                aria-checked={isSelected}
              >
                <span>{val}</span>
              </button>
            );
          })}
        </div>
      )}

      {question.type === "short_answer" && (
        <textarea
          className="quiz-short-input"
          rows={4}
          placeholder="Type your answer grounded in the selected documents…"
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value)}
        />
      )}
    </div>
  );
}
