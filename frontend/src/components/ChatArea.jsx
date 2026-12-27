// components/ChatArea.jsx — Phase 12 + 13 Complete Implementation
//
// Phase 12: Full chat UI with markdown-like rendering, copy button,
//           clear chat, character counter, better empty states
// Phase 13: Source cards with page badges, expandable source panel
//
// FIX: Chat input was disabled when hasDocuments=false.
//      Now it's always enabled so users can type; the send is just blocked
//      with a helpful toast if no docs are uploaded.

import { useState, useRef, useEffect } from "react";
import EmptyState           from "./EmptyState";
import LoadingDots          from "./LoadingDots";
import useVoiceInteraction  from "../hooks/useVoiceInteraction";
import {
  BrandIcon,
  ChatIcon,
  PlusIcon,
  TrashIcon,
  BookOpenIcon,
  CopyIcon,
  CheckIcon,
  VolumeIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
  MicIcon,
  SendIcon,
  AlertIcon,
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
}) {
  const [copiedIndex, setCopiedIndex]   = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const bottomRef = useRef(null);

  const {
    isSttSupported,
    isTtsSupported,
    hasVoices,
    isListening,
    micStatus,
    voiceError,
    interimTranscript,
    startListening,
    stopListening,
    speakingMessageIndex,
    ttsState,
    speechRate,
    setSpeechRate,
    ttsError,
    speakMessage,
    pauseSpeech,
    resumeSpeech,
    stopSpeech,
  } = useVoiceInteraction({ onTranscriptChange: onInputChange });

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
    stopSpeech();
    stopListening();
  }, [conversationTitle, stopSpeech, stopListening]);

  function showToast(msg) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  }

  // Submit handler — always allow typing, warn if no docs uploaded or none selected
  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    if (isListening) {
      stopListening();
    }
    if (!hasDocuments) {
      showToast("⚠️ Please upload a PDF document first using the left panel.");
      return;
    }
    if (selectedDocs.length === 0) {
      showToast("⚠️ Please select at least one PDF for this conversation.");
      return;
    }
    onSendMessage(trimmed);
  }

  // Enter = submit, Shift+Enter = new line
  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      handleSubmit(e);
    }
  }

  // Copy an assistant message to clipboard
  async function handleCopy(text, index) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // clipboard not available
    }
  }

  // Text renderer — preserves line breaks, renders **bold**, and turns valid [n] into clickable citations
  function renderText(text, citations = []) {
    const citationMap = new Map(citations.map((c) => [Number(c.id), c]));

    function renderSegmentWithCitations(segment, keyPrefix) {
      if (!citations.length) return segment;
      const tokens = segment.split(/(\[\d+\])/g);
      return tokens.map((token, k) => {
        const match = /^\[(\d+)\]$/.exec(token);
        if (match) {
          const citId = Number(match[1]);
          const matched = citationMap.get(citId);
          if (matched) {
            return (
              <button
                key={`${keyPrefix}-cit-${k}`}
                type="button"
                className="inline-citation-btn"
                onClick={() => onCitationClick(matched, citations)}
                title={`${matched.document} — Page ${matched.page}`}
                aria-label={`View citation ${citId}: ${matched.document}, Page ${matched.page}`}
              >
                {token}
              </button>
            );
          }
        }
        return token;
      });
    }

    return text.split("\n").map((line, i, arr) => {
      const parts = line.split(/\*\*(.*?)\*\*/g);
      return (
        <span key={i}>
          {parts.map((part, j) =>
            j % 2 === 1 ? (
              <strong key={j}>{renderSegmentWithCitations(part, `${i}-${j}`)}</strong>
            ) : (
              <span key={j}>{renderSegmentWithCitations(part, `${i}-${j}`)}</span>
            )
          )}
          {i < arr.length - 1 && <br />}
        </span>
      );
    });
  }

  return (
    <section className="chat-area" role="main" aria-label="Chat interface">

      {/* ── Top Bar ───────────────────────────────────────────── */}
      {(messages.length > 0 || hasDocuments) && (
        <div className="chat-topbar">
          <span className="chat-topbar-label">
            {conversationTitle ? `${conversationTitle} · ` : ""}
            {messages.filter(m => m.role === "user").length} question{messages.filter(m => m.role === "user").length !== 1 ? "s" : ""}
          </span>
          <div className="chat-topbar-actions">
            <button
              type="button"
              className="clear-chat-btn"
              onClick={onNewConversation}
              title="Start a new conversation"
            >
              <PlusIcon size={13} />
              <span>New Chat</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                className="clear-chat-btn"
                onClick={() => {
                  stopSpeech();
                  stopListening();
                  onClearChat();
                }}
                title="Clear current view"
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
            Active PDFs ({selectedDocs.length}):
          </span>

          <div className="active-docs-chips">
            {selectedDocs.length === 0 ? (
              <span className="active-docs-empty">
                No PDFs selected — pick documents in the sidebar or click Select All
              </span>
            ) : (
              selectedDocs.map((doc) => (
                <button
                  key={doc.document_id}
                  type="button"
                  className="active-doc-chip"
                  onClick={() => onToggleDocument(doc)}
                  title={`Remove "${doc.name}" from this conversation`}
                >
                  <span className="active-doc-chip-name">{doc.name}</span>
                  <span aria-hidden="true">×</span>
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
                All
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
        {/* Empty state — no documents uploaded */}
        {!hasDocuments && messages.length === 0 && <EmptyState />}

        {/* Empty state — docs uploaded but no messages yet */}
        {hasDocuments && messages.length === 0 && (
          <div className="empty-state animate-fade-in">
            <div className="empty-state-badge" aria-hidden="true">
              <ChatIcon size={26} />
            </div>
            <h2 className="empty-state-title">
              {selectedDocs.length > 1
                ? `${selectedDocs.length} documents active`
                : selectedDocs.length === 1
                ? `${selectedDocs[0].name} is ready`
                : "Select PDFs to start chatting"}
            </h2>
            <p className="empty-state-text">
              {selectedDocs.length > 1
                ? "Ask cross-document questions to compare, synthesize, or find differences across your selected PDFs with page-level citations."
                : "Ask questions grounded in your selected PDFs. You can add or remove documents anytime without losing your chat history."}
            </p>
            <div className="example-questions">
              <p className="example-questions-label">Suggested prompts</p>
              {selectedDocs.length > 1 ? (
                <>
                  <button className="example-chip" onClick={() => onInputChange("Compare the main concepts and findings across the selected documents.")}>
                    Compare concepts across documents
                  </button>
                  <button className="example-chip" onClick={() => onInputChange("What are the similarities and differences between these documents?")}>
                    Similarities & differences
                  </button>
                  <button className="example-chip" onClick={() => onInputChange("Summarize the common points across all selected PDFs.")}>
                    Summarize common findings
                  </button>
                </>
              ) : (
                <>
                  <button className="example-chip" onClick={() => onInputChange("What is the main topic of this document?")}>
                    What is the main topic?
                  </button>
                  <button className="example-chip" onClick={() => onInputChange("Summarize the key points.")}>
                    Summarize key points
                  </button>
                  <button className="example-chip" onClick={() => onInputChange("What are the important dates or deadlines?")}>
                    Important dates
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Render all messages */}
        {messages.map((message, index) => (
          <div
            key={index}
            className={`chat-message ${message.role} animate-fade-in`}
            aria-label={`${message.role === "user" ? "You" : "DocuMind AI"}: ${message.content}`}
          >
            {/* Avatar */}
            <div className="message-avatar" aria-hidden="true">
              {message.role === "user" ? "U" : <BrandIcon size={16} />}
            </div>

            {/* Bubble + Citations + Actions */}
            <div className="message-content">
              <div className={`message-bubble ${message.isError ? "error" : ""}`}>
                {renderText(message.content, message.citations || [])}
              </div>

              {/* ── Grounded Citations Panel ─────────────────── */}
              {message.role === "assistant" &&
               message.citations &&
               message.citations.length > 0 && (
                <div className="citations-panel" aria-label="Source citations">
                  <div className="citations-panel-header">
                    <span className="citations-panel-title">
                      <BookOpenIcon size={13} /> Sources ({message.citations.length})
                    </span>
                    <span className="citations-panel-hint">Click any citation to open PDF</span>
                  </div>

                  <div className="citations-grid">
                    {message.citations.map((cit) => (
                      <button
                        key={`${cit.id}-${cit.chunk_id || cit.page}`}
                        type="button"
                        className="citation-card"
                        onClick={() => onCitationClick(cit, message.citations)}
                        title={`Open ${cit.document} at Page ${cit.page}`}
                      >
                        <div className="citation-card-top">
                          <span className="citation-index-badge">[{cit.id}]</span>
                          <span className="citation-doc-name" title={cit.document}>
                            {cit.document}
                          </span>
                          <span className="citation-page-badge">p.{cit.page}</span>
                        </div>
                        {cit.snippet && (
                          <p className="citation-snippet">“{cit.snippet}”</p>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Fallback for legacy messages with sources but no citations */}
              {message.role === "assistant" &&
               (!message.citations || message.citations.length === 0) &&
               message.sources &&
               message.sources.length > 0 && (
                <div className="citations-panel" aria-label="Source references">
                  <div className="citations-panel-header">
                    <span className="citations-panel-title">
                      📚 Sources ({message.sources.length})
                    </span>
                  </div>
                  <div className="citations-grid">
                    {message.sources.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        className="citation-card"
                        onClick={() =>
                          onCitationClick(
                            { id: i + 1, document: src.document, page: src.page, snippet: "" },
                            []
                          )
                        }
                      >
                        <div className="citation-card-top">
                          <span className="citation-index-badge">[{i + 1}]</span>
                          <span className="citation-doc-name">{src.document}</span>
                          <span className="citation-page-badge">p.{src.page}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Copy & Text-to-Speech Controls ───────────── */}
              {message.role === "assistant" && !message.isError && (
                <div className="message-actions">
                  <button
                    type="button"
                    className="action-btn"
                    onClick={() => handleCopy(message.content, index)}
                    title="Copy answer"
                    aria-label="Copy answer to clipboard"
                  >
                    {copiedIndex === index ? <><CheckIcon size={13} /> Copied</> : <><CopyIcon size={13} /> Copy</>}
                  </button>

                  {isTtsSupported && hasVoices ? (
                    speakingMessageIndex === index && ttsState !== "idle" ? (
                      <div className="tts-controls-group" role="group" aria-label="Audio playback controls">
                        <button
                          type="button"
                          className="action-btn active"
                          onClick={() => (ttsState === "paused" ? resumeSpeech() : pauseSpeech())}
                        >
                          {ttsState === "paused" ? <><PlayIcon size={12} /> Resume</> : <><PauseIcon size={12} /> Pause</>}
                        </button>
                        <button
                          type="button"
                          className="action-btn"
                          onClick={stopSpeech}
                        >
                          <StopIcon size={12} /> Stop
                        </button>
                        <select
                          className="tts-rate-select"
                          aria-label="Speech playback rate"
                          value={speechRate}
                          onChange={(e) => {
                            const nextRate = Number(e.target.value);
                            setSpeechRate(nextRate);
                            speakMessage(message.content, index, nextRate);
                          }}
                        >
                          <option value={0.75}>0.75x</option>
                          <option value={1}>1x</option>
                          <option value={1.25}>1.25x</option>
                          <option value={1.5}>1.5x</option>
                        </select>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="action-btn"
                        onClick={() => speakMessage(message.content, index)}
                        title="Listen to answer"
                        aria-label="Listen to answer"
                      >
                        <VolumeIcon size={13} /> Listen
                      </button>
                    )
                  ) : (
                    <span className="tts-unavailable-note" title="Browser speech synthesis unavailable">
                      Audio N/A
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Typing / loading indicator */}
        {isLoading && (
          <div className="chat-message assistant animate-fade-in" role="status">
            <div className="message-avatar" aria-hidden="true"><BrandIcon size={16} /></div>
            <div className="message-content">
              <div className="message-bubble">
                <LoadingDots label="Searching documents and generating answer..." />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── Toast ──────────────────────────────────────────────── */}
      {toastMessage && (
        <div className="no-doc-toast animate-fade-in" role="alert">
          {toastMessage}
        </div>
      )}

      {/* ── Input Area ──────────────────────────────────────────── */}
      <div className="chat-input-area">
        {(isListening || micStatus === "requesting") && (
          <div className="voice-status-banner listening" role="status" aria-live="polite">
            <span className="voice-pulse-dot" aria-hidden="true" />
            <span>
              {micStatus === "requesting"
                ? "Requesting microphone permission..."
                : "Listening... Speak your question (you can edit the text below before sending)."}
            </span>
            {interimTranscript && (
              <span className="voice-interim-pill">“{interimTranscript}”</span>
            )}
          </div>
        )}

        {(voiceError || ttsError) && (
          <div className="voice-status-banner error" role="alert">
            <AlertIcon size={14} /> <span>{voiceError || ttsError}</span>
          </div>
        )}

        <form className="chat-input-wrapper" onSubmit={handleSubmit} role="search">
          <label htmlFor="question-input" className="visually-hidden">
            Ask a question about your documents
          </label>
          <textarea
            id="question-input"
            className="chat-input"
            placeholder={
              hasDocuments
                ? "Ask or speak a question about your documents..."
                : "Type your question here — upload a PDF first to get answers"
            }
            value={inputValue}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            rows={1}
            aria-label="Question input"
            maxLength={2000}
          />

          <button
            type="button"
            className={`mic-button ${isListening ? "recording" : ""}`}
            onClick={() => (isListening ? stopListening() : startListening(inputValue))}
            disabled={isLoading || !isSttSupported}
            title={
              !isSttSupported
                ? "Speech recognition is not supported in this browser — type your question instead"
                : isListening
                ? "Stop recording"
                : "Speak your question"
            }
            aria-label={isListening ? "Stop voice recording" : "Start voice recording"}
            aria-pressed={isListening}
          >
            {isListening ? <StopIcon size={15} /> : <MicIcon size={17} />}
          </button>

          <button
            type="submit"
            className="ask-button"
            id="ask-button"
            disabled={isLoading || !inputValue.trim()}
            aria-label="Send question"
          >
            {isLoading ? (
              <span>Searching...</span>
            ) : (
              <><SendIcon size={15} /><span>Ask</span></>
            )}
          </button>
        </form>

        <div className="chat-input-footer">
          <p className="chat-input-hint">
            {hasDocuments
              ? "Responsible-first answers: grounded only in uploaded documents · Enter to send"
              : "⬅ Upload a PDF document to begin with source-grounded answers"
            }
          </p>
          {inputValue.length > 0 && (
            <span className="char-counter" aria-live="polite">
              {inputValue.length}/2000
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
