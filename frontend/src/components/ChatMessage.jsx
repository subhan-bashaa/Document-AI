// components/ChatMessage.jsx — User & Assistant message bubble with Markdown & citations

import CitationCard from "./CitationCard";
import { TtsControls } from "./VoiceControls";
import { BrandIcon, BookOpenIcon, CopyIcon, CheckIcon } from "./Icons";

function renderFormattedText(text, citations = [], onCitationClick) {
  const citationMap = new Map(citations.map((c) => [Number(c.id), c]));

  function renderInlineTokens(segment, keyPrefix) {
    // Handle inline code `...` and bold **...** and [n] citations
    const codeSplit = segment.split(/(`[^`]+`)/g);
    return codeSplit.map((chunk, idx) => {
      if (chunk.startsWith("`") && chunk.endsWith("`") && chunk.length >= 2) {
        return (
          <code key={`${keyPrefix}-code-${idx}`} className="inline-code">
            {chunk.slice(1, -1)}
          </code>
        );
      }

      const boldSplit = chunk.split(/\*\*(.*?)\*\*/g);
      return boldSplit.map((part, j) => {
        const content = renderCitationTokens(part, `${keyPrefix}-${idx}-${j}`);
        return j % 2 === 1 ? <strong key={`${keyPrefix}-${idx}-${j}`}>{content}</strong> : <span key={`${keyPrefix}-${idx}-${j}`}>{content}</span>;
      });
    });
  }

  function renderCitationTokens(segment, keyPrefix) {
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

  const lines = (text || "").split("\n");
  return lines.map((line, i) => {
    const trimmed = line.trim();

    if (trimmed.startsWith("### ")) {
      return (
        <h4 key={i} className="msg-h4">
          {renderInlineTokens(trimmed.slice(4), `l-${i}`)}
        </h4>
      );
    }
    if (trimmed.startsWith("## ")) {
      return (
        <h3 key={i} className="msg-h3">
          {renderInlineTokens(trimmed.slice(3), `l-${i}`)}
        </h3>
      );
    }
    if (/^[•\-*]\s+/.test(trimmed)) {
      return (
        <div key={i} className="msg-list-item">
          <span className="msg-bullet" aria-hidden="true">•</span>
          <span>{renderInlineTokens(trimmed.replace(/^[•\-*]\s+/, ""), `l-${i}`)}</span>
        </div>
      );
    }
    if (trimmed === "") {
      return <div key={i} className="msg-spacer" />;
    }

    return (
      <p key={i} className="msg-paragraph">
        {renderInlineTokens(line, `l-${i}`)}
      </p>
    );
  });
}

export default function ChatMessage({
  message,
  index,
  copiedIndex,
  onCopy,
  onCitationClick,
  ttsProps,
}) {
  const isUser = message.role === "user";
  const hasCitations = message.role === "assistant" && message.citations && message.citations.length > 0;
  const hasLegacySources =
    message.role === "assistant" &&
    !hasCitations &&
    message.sources &&
    message.sources.length > 0;

  return (
    <div
      className={`chat-message ${message.role} animate-fade-in`}
      aria-label={`${isUser ? "You" : "DocuMind AI"}`}
    >
      <div className="message-avatar" aria-hidden="true">
        {isUser ? "You" : <BrandIcon size={16} />}
      </div>

      <div className="message-content">
        <div className={`message-bubble ${message.isError ? "error" : ""}`}>
          {renderFormattedText(message.content, message.citations || [], onCitationClick)}
        </div>

        {hasCitations && (
          <div className="citations-panel" aria-label="Source citations">
            <div className="citations-panel-header">
              <span className="citations-panel-title">
                <BookOpenIcon size={13} />
                <span>Sources ({message.citations.length})</span>
              </span>
              <span className="citations-panel-hint">Click to preview PDF</span>
            </div>

            <div className="citations-grid">
              {message.citations.map((cit) => (
                <CitationCard
                  key={`${cit.id}-${cit.chunk_id || cit.page}`}
                  citation={cit}
                  onClick={() => onCitationClick(cit, message.citations)}
                />
              ))}
            </div>
          </div>
        )}

        {hasLegacySources && (
          <div className="citations-panel" aria-label="Source references">
            <div className="citations-panel-header">
              <span className="citations-panel-title">
                <BookOpenIcon size={13} />
                <span>Sources ({message.sources.length})</span>
              </span>
            </div>
            <div className="citations-grid">
              {message.sources.map((src, i) => (
                <CitationCard
                  key={i}
                  citation={{ id: i + 1, document: src.document, page: src.page, snippet: "" }}
                  onClick={() =>
                    onCitationClick(
                      { id: i + 1, document: src.document, page: src.page, snippet: "" },
                      []
                    )
                  }
                />
              ))}
            </div>
          </div>
        )}

        {!isUser && !message.isError && (
          <div className="message-actions">
            <button
              type="button"
              className="action-btn"
              onClick={() => onCopy(message.content, index)}
              title="Copy answer"
              aria-label="Copy answer to clipboard"
            >
              {copiedIndex === index ? (
                <>
                  <CheckIcon size={13} />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <CopyIcon size={13} />
                  <span>Copy</span>
                </>
              )}
            </button>

            <TtsControls
              isTtsSupported={ttsProps.isTtsSupported}
              hasVoices={ttsProps.hasVoices}
              isActive={ttsProps.speakingMessageIndex === index}
              ttsState={ttsProps.ttsState}
              speechRate={ttsProps.speechRate}
              onSpeak={() => ttsProps.speakMessage(message.content, index)}
              onPause={ttsProps.pauseSpeech}
              onResume={ttsProps.resumeSpeech}
              onStop={ttsProps.stopSpeech}
              onRateChange={(nextRate) => {
                ttsProps.setSpeechRate(nextRate);
                ttsProps.speakMessage(message.content, index, nextRate);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
