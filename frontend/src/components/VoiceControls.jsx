// components/VoiceControls.jsx — Text-to-Speech & Microphone voice controls

import {
  VolumeIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
  MicIcon,
  LoaderIcon,
} from "./Icons";

export function TtsControls({
  isTtsSupported = false,
  hasVoices = false,
  isActive = false,
  ttsState = "idle",
  speechRate = 1,
  onSpeak = () => {},
  onPause = () => {},
  onResume = () => {},
  onStop = () => {},
  onRateChange = () => {},
}) {
  if (!isTtsSupported || !hasVoices) {
    return (
      <span className="tts-unavailable-note" title="Browser speech synthesis unavailable">
        Audio N/A
      </span>
    );
  }

  if (isActive && ttsState !== "idle") {
    return (
      <div className="tts-controls-group" role="group" aria-label="Audio playback controls">
        <button
          type="button"
          className="action-btn active"
          onClick={() => (ttsState === "paused" ? onResume() : onPause())}
        >
          {ttsState === "paused" ? (
            <>
              <PlayIcon size={12} />
              <span>Resume</span>
            </>
          ) : (
            <>
              <PauseIcon size={12} />
              <span>Pause</span>
            </>
          )}
        </button>

        <button type="button" className="action-btn" onClick={onStop}>
          <StopIcon size={11} />
          <span>Stop</span>
        </button>

        <select
          className="tts-rate-select"
          aria-label="Speech playback rate"
          value={speechRate}
          onChange={(e) => onRateChange(Number(e.target.value))}
        >
          <option value={0.75}>0.75x</option>
          <option value={1}>1x</option>
          <option value={1.25}>1.25x</option>
          <option value={1.5}>1.5x</option>
        </select>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="action-btn"
      onClick={onSpeak}
      title="Listen to answer"
      aria-label="Listen to answer"
    >
      <VolumeIcon size={13} />
      <span>Listen</span>
    </button>
  );
}

export function MicButton({
  isSttSupported = false,
  isListening = false,
  micStatus = "idle",
  disabled = false,
  onClick = () => {},
}) {
  const isRequesting = micStatus === "requesting";

  return (
    <button
      type="button"
      className={`mic-button ${isListening ? "recording" : ""} ${isRequesting ? "processing" : ""}`}
      onClick={onClick}
      disabled={disabled || !isSttSupported}
      title={
        !isSttSupported
          ? "Speech recognition is not supported in this browser — type your question instead"
          : isRequesting
          ? "Requesting microphone access…"
          : isListening
          ? "Stop voice recording"
          : "Speak your question"
      }
      aria-label={isListening ? "Stop voice recording" : "Start voice recording"}
      aria-pressed={isListening}
    >
      {isRequesting ? (
        <LoaderIcon size={16} />
      ) : isListening ? (
        <StopIcon size={14} />
      ) : (
        <MicIcon size={17} />
      )}
    </button>
  );
}
