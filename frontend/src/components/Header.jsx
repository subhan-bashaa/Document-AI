// components/Header.jsx
// The top navigation bar of DocuMind AI.
//
// Shows:
// - App logo + name + subtitle
// - Mobile menu icon for the document drawer

import {
  BrandIcon,
  ChatIcon,
  QuizIcon,
  FlashcardIcon,
  MenuIcon,
} from "./Icons";

export default function Header({
  backendStatus = "checking",
  onMenuToggle = () => {},
  showMenuButton = false,
  activeMode = "chat",
  onModeChange = () => {},
}) {
  const statusConfig = {
    checking:     { label: "Connecting",   dotClass: "checking"     },
    connected:    { label: "Online",       dotClass: "connected"    },
    disconnected: { label: "Offline",      dotClass: "disconnected" },
  };

  const { label, dotClass } = statusConfig[backendStatus] ?? statusConfig.checking;

  return (
    <header className="app-header" role="banner">
      <div className="header-left-group">
        {showMenuButton && (
          <button
            type="button"
            className="mobile-menu-button"
            onClick={onMenuToggle}
            aria-label="Toggle document panel"
            title="Toggle document panel"
          >
            <MenuIcon size={18} />
          </button>
        )}

        <div className="header-brand">
          <div className="header-logo" aria-hidden="true">
            <BrandIcon size={20} />
          </div>
          <div>
            <div className="header-title">DocuMind AI</div>
            <div className="header-subtitle">Document Intelligence Workspace</div>
          </div>
        </div>
      </div>

      <div className="header-right-group">
        <nav className="mode-tabs" aria-label="Workspace mode">
          <button
            type="button"
            className={`mode-tab-btn ${activeMode === "chat" ? "active" : ""}`}
            onClick={() => onModeChange("chat")}
          >
            <ChatIcon size={14} />
            <span>Chat</span>
          </button>
          <button
            type="button"
            className={`mode-tab-btn ${activeMode === "quiz" ? "active" : ""}`}
            onClick={() => onModeChange("quiz")}
          >
            <QuizIcon size={14} />
            <span>AI Quiz</span>
          </button>
          <button
            type="button"
            className={`mode-tab-btn ${activeMode === "flashcards" ? "active" : ""}`}
            onClick={() => onModeChange("flashcards")}
          >
            <FlashcardIcon size={14} />
            <span>Flashcards</span>
          </button>
        </nav>

        <div className={`header-status ${dotClass}`} title={`Backend ${label}`}>
          <span className={`status-dot ${dotClass}`} aria-hidden="true" />
          <span>{label}</span>
        </div>
      </div>
    </header>
  );
}
