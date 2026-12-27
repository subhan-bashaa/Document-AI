// components/ConversationItem.jsx — Reusable conversation history item

import { ChatIcon, TrashIcon } from "./Icons";

export default function ConversationItem({
  conversation,
  isActive = false,
  onSelect = () => {},
  onDelete = () => {},
}) {
  const pdfCount = (conversation.selected_document_ids || []).length;
  const msgCount = conversation.message_count || 0;

  return (
    <div
      role="listitem"
      tabIndex={0}
      className={`conversation-item ${isActive ? "active" : ""}`}
      onClick={() => onSelect(conversation.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(conversation.id);
        }
      }}
      aria-current={isActive ? "true" : undefined}
    >
      <span className="conversation-icon" aria-hidden="true">
        <ChatIcon size={14} />
      </span>

      <div className="conversation-info">
        <div className="conversation-title" title={conversation.title}>
          {conversation.title || "New Conversation"}
        </div>
        <div className="conversation-meta">
          {pdfCount} PDF{pdfCount !== 1 ? "s" : ""} · {msgCount} msg{msgCount !== 1 ? "s" : ""}
        </div>
      </div>

      <button
        type="button"
        className="document-delete-btn"
        aria-label={`Delete conversation ${conversation.title || "New Conversation"}`}
        title="Delete conversation"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(conversation.id);
        }}
      >
        <TrashIcon size={13} />
      </button>
    </div>
  );
}
