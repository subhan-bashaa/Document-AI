// components/Header.jsx — Compact Top Navigation Bar

import {
  BrandIcon,
  ChatIcon,
  QuizIcon,
  FlashcardIcon,
  MenuIcon,
  SidebarCollapseIcon,
  SidebarExpandIcon,
} from "./Icons";

export default function Header({
  backendStatus = "checking",
  onMenuToggle = () => {},
  showMenuButton = false,
  sidebarCollapsed = false,
  onToggleSidebar = () => {},
  activeMode = "chat",
  onModeChange = () => {},
}) {
  const statusConfig = {
    checking:     { label: "Connecting", dotClass: "checking"     },
    connected:    { label: "Online",     dotClass: "connected"    },
    disconnected: { label: "Offline",    dotClass: "disconnected" },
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
            aria-label="Toggle document drawer"
            title="Toggle document drawer"
          >
            <MenuIcon size={18} />
          </button>
        )}

        <button
          type="button"
          className="sidebar-collapse-btn"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? <SidebarExpandIcon size={16} /> : <SidebarCollapseIcon size={16} />}
        </button>

        <div className="header-brand">
          <div className="header-logo" aria-hidden="true">
            <BrandIcon size={18} />
          </div>
          <div className="header-brand-text">
            <div className="header-title">DocuMind AI</div>
            <div className="header-subtitle">Document Intelligence Workspace</div>
          </div>
        </div>
      </div>

      <div className="header-center-group">
        <nav className="mode-tabs" aria-label="Workspace navigation">
          <button
            type="button"
            className={`mode-tab-btn ${activeMode === "chat" ? "active" : ""}`}
            onClick={() => onModeChange("chat")}
            aria-current={activeMode === "chat" ? "page" : undefined}
          >
            <ChatIcon size={15} />
            <span>Chat</span>
          </button>
          <button
            type="button"
            className={`mode-tab-btn ${activeMode === "quiz" ? "active" : ""}`}
            onClick={() => onModeChange("quiz")}
            aria-current={activeMode === "quiz" ? "page" : undefined}
          >
            <QuizIcon size={15} />
            <span>AI Quiz</span>
          </button>
          <button
            type="button"
            className={`mode-tab-btn ${activeMode === "flashcards" ? "active" : ""}`}
            onClick={() => onModeChange("flashcards")}
            aria-current={activeMode === "flashcards" ? "page" : undefined}
          >
            <FlashcardIcon size={15} />
            <span>Flashcards</span>
          </button>
        </nav>
      </div>

      <div className="header-right-group">
        <div
          className={`header-status ${dotClass}`}
          title={`Backend status: ${label}`}
          role="status"
          aria-label={`Backend ${label}`}
        >
          <span className={`status-dot ${dotClass}`} aria-hidden="true" />
          <span className="status-label">{label}</span>
        </div>
      </div>
    </header>
  );
}
