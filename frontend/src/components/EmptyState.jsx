// components/EmptyState.jsx — Workspace welcome screen with real quick actions

import {
  BrainIcon,
  ChatIcon,
  QuizIcon,
  FlashcardIcon,
  CompassIcon,
  UploadIcon,
} from "./Icons";

export default function EmptyState({
  hasDocuments = false,
  selectedCount = 0,
  onAskDocuments = () => {},
  onOpenQuiz = () => {},
  onOpenFlashcards = () => {},
  onExploreInsights = () => {},
  onUploadClick = () => {},
  onPromptSelect = () => {},
}) {
  const quickActions = [
    {
      id: "ask",
      Icon: ChatIcon,
      title: "Ask your documents",
      description: hasDocuments
        ? "Query concepts, facts, and comparisons with page-level citations."
        : "Upload a PDF to start asking grounded questions.",
      onClick: hasDocuments ? onAskDocuments : onUploadClick,
    },
    {
      id: "quiz",
      Icon: QuizIcon,
      title: "Generate an AI Quiz",
      description: "Test comprehension with MCQs, True/False, and short answers.",
      onClick: onOpenQuiz,
    },
    {
      id: "flashcards",
      Icon: FlashcardIcon,
      title: "Create Flashcards",
      description: "Build interactive 3D study cards with progress tracking.",
      onClick: onOpenFlashcards,
    },
    {
      id: "insights",
      Icon: CompassIcon,
      title: "Explore document insights",
      description: hasDocuments
        ? "Generate a structured summary and key takeaways."
        : "Upload PDFs to unlock instant document summaries.",
      onClick: hasDocuments ? onExploreInsights : onUploadClick,
    },
  ];

  const suggestedPrompts =
    selectedCount > 1
      ? [
          "Compare the main concepts and findings across the selected documents.",
          "What are the key similarities and differences between these PDFs?",
          "Synthesize the most important takeaways from all selected documents.",
        ]
      : [
          "What is the main topic and purpose of this document?",
          "Summarize the key points and conclusions.",
          "List any important definitions, metrics, or dates mentioned.",
        ];

  return (
    <div className="empty-state animate-fade-in" role="region" aria-label="Workspace welcome">
      <div className="empty-state-hero">
        <div className="empty-state-badge" aria-hidden="true">
          <BrainIcon size={26} />
        </div>

        <h1 className="empty-state-title">Your documents. Your intelligence.</h1>

        <p className="empty-state-text">
          Ask questions, explore concepts, and discover insights from your documents.
        </p>

        {!hasDocuments && (
          <button
            type="button"
            className="empty-upload-cta"
            onClick={onUploadClick}
          >
            <UploadIcon size={16} />
            <span>Upload PDF Documents</span>
          </button>
        )}
      </div>

      <div className="quick-actions-grid">
        {quickActions.map(({ id, Icon, title, description, onClick }) => (
          <button
            key={id}
            type="button"
            className="quick-action-card"
            onClick={onClick}
          >
            <span className="quick-action-icon" aria-hidden="true">
              <Icon size={18} />
            </span>
            <span className="quick-action-body">
              <span className="quick-action-title">{title}</span>
              <span className="quick-action-desc">{description}</span>
            </span>
          </button>
        ))}
      </div>

      {hasDocuments && selectedCount > 0 && (
        <div className="suggested-prompts-wrap">
          <div className="suggested-prompts-label">Try asking</div>
          <div className="example-questions">
            {suggestedPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="example-chip"
                onClick={() => onPromptSelect(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
