// components/Flashcard.jsx — Interactive 3D flip flashcard

import { CheckIcon, RotateCcwIcon, FileIcon } from "./Icons";

export default function Flashcard({
  card,
  status = null,
  isFlipped = false,
  onFlip = () => {},
  onCitationClick = () => {},
  allCitations = [],
}) {
  if (!card) return null;

  return (
    <div
      className={`fc-scene ${isFlipped ? "is-flipped" : ""}`}
      onClick={onFlip}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onFlip();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={isFlipped ? "Flashcard back, click to flip" : "Flashcard front, click to flip"}
    >
      <div className="fc-card">
        <div className="fc-face fc-front">
          <div className="fc-card-header">
            <span className="quiz-type-badge">{card.topic}</span>
            <span className="fc-side-label">FRONT · Click or Space to flip</span>
          </div>

          <div className="fc-card-body">{card.front}</div>

          <div className="fc-card-footer">
            {status === "know_it" && (
              <span className="fc-badge-know">
                <CheckIcon size={13} />
                <span>Know It</span>
              </span>
            )}
            {status === "need_practice" && (
              <span className="fc-badge-practice">
                <RotateCcwIcon size={13} />
                <span>Needs Practice</span>
              </span>
            )}
          </div>
        </div>

        <div className="fc-face fc-back">
          <div className="fc-card-header">
            <span className="quiz-type-badge">{card.topic}</span>
            <span className="fc-side-label">BACK · Answer</span>
          </div>

          <div className="fc-card-body fc-back-body">{card.back}</div>

          <div className="fc-card-footer" onClick={(e) => e.stopPropagation()}>
            {card.citation && (
              <button
                type="button"
                className="quiz-citation-btn"
                onClick={() => onCitationClick(card.citation, allCitations)}
              >
                <FileIcon size={13} />
                <span>
                  {card.document} · Page {card.page}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
