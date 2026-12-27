// components/ChatInput.jsx — Floating bottom chat input with voice & validation

import { useRef, useEffect } from "react";
import { MicButton } from "./VoiceControls";
import { SendIcon, AlertIcon, LoaderIcon } from "./Icons";

export default function ChatInput({
  inputRef = null,
  inputValue = "",
  onInputChange = () => {},
  onSubmit = () => {},
  isLoading = false,
  hasDocuments = false,
  selectedCount = 0,
  voice = {},
}) {
  const internalRef = useRef(null);
  const textareaRef = inputRef || internalRef;

  const isDisabledForDocs = !hasDocuments || selectedCount === 0;

  // Auto-resize textarea height up to 140px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [inputValue, textareaRef]);

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit(e);
    }
  }

  return (
    <div className="chat-input-area">
      {(voice.isListening || voice.micStatus === "requesting") && (
        <div className="voice-status-banner listening" role="status" aria-live="polite">
          <span className="voice-pulse-dot" aria-hidden="true" />
          <span>
            {voice.micStatus === "requesting"
              ? "Requesting microphone permission…"
              : "Recording voice… Speak your question clearly."}
          </span>
          {voice.interimTranscript && (
            <span className="voice-interim-pill">“{voice.interimTranscript}”</span>
          )}
        </div>
      )}

      {(voice.voiceError || voice.ttsError) && (
        <div className="voice-status-banner error" role="alert">
          <AlertIcon size={14} />
          <span>{voice.voiceError || voice.ttsError}</span>
        </div>
      )}

      <form
        className={`chat-input-wrapper ${isDisabledForDocs ? "is-disabled" : ""}`}
        onSubmit={onSubmit}
        role="search"
      >
        <label htmlFor="question-input" className="visually-hidden">
          Ask a question about your documents
        </label>

        <textarea
          ref={textareaRef}
          id="question-input"
          className="chat-input"
          placeholder={
            !hasDocuments
              ? "Upload a PDF document in the sidebar to start asking questions…"
              : selectedCount === 0
              ? "Select at least one PDF document to ask questions…"
              : "Ask a question about your selected documents…"
          }
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading || isDisabledForDocs}
          rows={1}
          aria-label="Question input"
          maxLength={2000}
        />

        <div className="chat-input-controls">
          <MicButton
            isSttSupported={voice.isSttSupported}
            isListening={voice.isListening}
            micStatus={voice.micStatus}
            disabled={isLoading || isDisabledForDocs}
            onClick={() =>
              voice.isListening
                ? voice.stopListening()
                : voice.startListening(inputValue)
            }
          />

          <button
            type="submit"
            className="ask-button"
            id="ask-button"
            disabled={isLoading || isDisabledForDocs || !inputValue.trim()}
            aria-label="Send question"
          >
            {isLoading ? (
              <LoaderIcon size={16} />
            ) : (
              <SendIcon size={16} />
            )}
          </button>
        </div>
      </form>

      <div className="chat-input-footer">
        <p className="chat-input-hint">
          Answers grounded in your selected documents.
        </p>
        {inputValue.length > 0 && (
          <span className="char-counter" aria-live="polite">
            {inputValue.length}/2000
          </span>
        )}
      </div>
    </div>
  );
}
