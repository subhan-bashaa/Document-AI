// components/ChatArea.jsx — Main Conversational Workspace

import { useState, useRef, useEffect } from "react";
import EmptyState from "./EmptyState";
import ChatMessage from "./ChatMessage";
import ChatInput from "./ChatInput";
import useVoiceInteraction from "../hooks/useVoiceInteraction";
import {
  BrandIcon,
  PlusIcon,
  TrashIcon,
  CloseIcon,
} from "./Icons";

export default function ChatArea({
  messages             = [],
  isLoading            = false,
  hasDocuments         = false,
  documents            = [],
  selectedDocumentIds  = [],
  conversationTitle    = null,
  onToggleDocument     = () => {},
  onSelectAllDocuments = () => {},
  onSendMessage        = () => {},
  inputValue           = "",
  onInputChange        = () => {},
  onClearChat          = () => {},
  onNewConversation    = () => {},
  onCitationClick      = () => {},
  onModeChange         = () => {},
  onSummarize          = () => {},
  onOpenSidebarUpload  = () => {},
}) {
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const voice = useVoiceInteraction({ onTranscriptChange: onInputChange });

  const selectedDocs = documents.filter(
    (d) => d.document_id && selectedDocumentIds.includes(d.document_id)
  );
  const unselectedDocs = documents.filter(
    (d) => d.document_id && d.status !== "loading" && !selectedDocumentIds.includes(d.document_id)
  );

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Cancel TTS/STT when switching conversations
  useEffect(() => {
    voice.stopSpeech();
    voice.stopListening();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationTitle]);

  function showToast(msg) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    if (voice.isListening) {
      voice.stopListening();
    }
    if (!hasDocuments) {
      showToast("Please upload a PDF document first using the sidebar.");
      return;
    }
    if (selectedDocs.length === 0) {
      showToast("Please select at least one PDF document.");
      return;
    }
    onSendMessage(trimmed);
  }

  async function handleCopy(text, index) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // clipboard not available
    }
  }

  function handleExploreInsights() {
    if (selectedDocs.length === 1) {
      onSummarize();
    } else if (selectedDocs.length > 1) {
      onInputChange("Synthesize the key insights and common themes across the selected documents.");
      inputRef.current?.focus();
    } else {
      onSelectAllDocuments();
      inputRef.current?.focus();
    }
  }

  return (
    <section className="chat-area" role="main" aria-label="Chat workspace">
      {/* ── Top Context Bar ───────────────────────────────────── */}
      {(messages.length > 0 || hasDocuments) && (
        <div className="chat-topbar">
          <div className="chat-topbar-left">
            <span className="chat-topbar-title">
              {conversationTitle || "Current Session"}
            </span>
            <span className="chat-topbar-count">
              {messages.filter((m) => m.role === "user").length} question
              {messages.filter((m) => m.role === "user").length !== 1 ? "s" : ""}
            </span>
          </div>

          <div className="chat-topbar-actions">
            <button
              type="button"
              className="topbar-btn"
              onClick={onNewConversation}
              title="Start a new conversation"
            >
              <PlusIcon size={13} />
              <span>New Chat</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                className="topbar-btn"
                onClick={() => {
                  voice.stopSpeech();
                  voice.stopListening();
                  onClearChat();
                }}
                title="Clear current messages"
                aria-label="Clear conversation"
              >
                <TrashIcon size={13} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Active Document Selection Bar ─────────────────────── */}
      {hasDocuments && (
        <div className="active-docs-bar" aria-label="Active documents in conversation">
          <span className="active-docs-label">
            Context ({selectedDocs.length}):
          </span>

          <div className="active-docs-chips">
            {selectedDocs.length === 0 ? (
              <span className="active-docs-empty">
                No PDFs selected — choose documents in the sidebar or click Select All
              </span>
            ) : (
              selectedDocs.map((doc) => (
                <button
                  key={doc.document_id}
                  type="button"
                  className="active-doc-chip"
                  onClick={() => onToggleDocument(doc)}
                  title={`Remove "${doc.name}" from context`}
                >
                  <span className="active-doc-chip-name">{doc.name}</span>
                  <CloseIcon size={11} />
                </button>
              ))
            )}
          </div>

          {unselectedDocs.length > 0 && (
            <div className="active-docs-controls">
              <select
                className="add-doc-select"
                aria-label="Add document to conversation"
                value=""
                onChange={(e) => {
                  const target = unselectedDocs.find((d) => d.document_id === e.target.value);
                  if (target) onToggleDocument(target);
                }}
              >
                <option value="" disabled>+ Add PDF…</option>
                {unselectedDocs.map((doc) => (
                  <option key={doc.document_id} value={doc.document_id}>
                    {doc.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="sidebar-mini-btn"
                onClick={onSelectAllDocuments}
              >
                Select All
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Message List / Empty State ────────────────────────── */}
      <div
        className="chat-messages"
        id="chat-messages-container"
        aria-live="polite"
        aria-label="Conversation"
      >
        {messages.length === 0 ? (
          <EmptyState
            hasDocuments={hasDocuments}
            selectedCount={selectedDocs.length}
            onAskDocuments={() => inputRef.current?.focus()}
            onOpenQuiz={() => onModeChange("quiz")}
            onOpenFlashcards={() => onModeChange("flashcards")}
            onExploreInsights={handleExploreInsights}
            onUploadClick={onOpenSidebarUpload}
            onPromptSelect={(prompt) => {
              onInputChange(prompt);
              inputRef.current?.focus();
            }}
          />
        ) : (
          <div className="chat-messages-inner">
            {messages.map((message, index) => (
              <ChatMessage
                key={index}
                message={message}
                index={index}
                copiedIndex={copiedIndex}
                onCopy={handleCopy}
                onCitationClick={onCitationClick}
                ttsProps={voice}
              />
            ))}

            {isLoading && (
              <div className="chat-message assistant animate-fade-in" role="status">
                <div className="message-avatar" aria-hidden="true">
                  <BrandIcon size={16} />
                </div>
                <div className="message-content">
                  <div className="message-bubble loading-bubble">
                    <div className="loading-skeleton-wrap">
                      <div className="typing-indicator" aria-label="Generating answer">
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                        <div className="typing-dot" />
                      </div>
                      <span className="loading-status-text">
                        Searching documents and synthesizing answer…
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* ── Toast ──────────────────────────────────────────────── */}
      {toastMessage && (
        <div className="no-doc-toast animate-fade-in" role="alert">
          {toastMessage}
        </div>
      )}

      {/* ── Floating Input Area ───────────────────────────────── */}
      <ChatInput
        inputRef={inputRef}
        inputValue={inputValue}
        onInputChange={onInputChange}
        onSubmit={handleSubmit}
        isLoading={isLoading}
        hasDocuments={hasDocuments}
        selectedCount={selectedDocs.length}
        voice={voice}
      />
    </section>
  );
}
