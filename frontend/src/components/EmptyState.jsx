// components/EmptyState.jsx
import { FileIcon, SearchIcon, SparklesIcon, BookOpenIcon, CheckIcon } from "./Icons";

export default function EmptyState() {
  const highlights = [
    { Icon: SearchIcon,   text: "Grounded semantic & keyword retrieval across selected PDFs" },
    { Icon: SparklesIcon, text: "Answers strictly backed by your uploaded documents" },
    { Icon: BookOpenIcon, text: "Clickable page-level citations with PDF preview" },
    { Icon: CheckIcon,    text: "AI Quizzes, Flashcards, and Voice interaction built in" },
  ];

  return (
    <div className="empty-state animate-fade-in" role="status" aria-label="No documents uploaded">
      <div className="empty-state-badge" aria-hidden="true">
        <FileIcon size={28} />
      </div>

      <h2 className="empty-state-title">Start researching with your documents</h2>

      <p className="empty-state-text">
        Upload one or more PDF files in the sidebar to ask source-grounded questions,
        generate quizzes, or study with flashcards.
      </p>

      <div className="empty-state-list">
        {highlights.map(({ Icon, text }) => (
          <div key={text} className="empty-state-item">
            <span className="empty-state-item-icon"><Icon size={15} /></span>
            <span>{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
