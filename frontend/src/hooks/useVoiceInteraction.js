// hooks/useVoiceInteraction.js
// Browser-native Speech-to-Text (Web Speech API) and Text-to-Speech (SpeechSynthesis).
// Privacy-first: requests microphone only on explicit user action, stores no audio,
// and stops recognition/playback automatically on unmount or conversation switch.

import { useState, useEffect, useRef, useCallback } from "react";

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function cleanTextForSpeech(text) {
  return (text || "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/#{1,6}\s*/g, "")
    .replace(/\[\d+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function useVoiceInteraction({ onTranscriptChange }) {
  const RecognitionCtor = getSpeechRecognitionCtor();
  const isSttSupported = Boolean(RecognitionCtor);
  const isTtsSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  // ── Speech-to-Text state ──────────────────────────────────────────────────
  const [isListening, setIsListening] = useState(false);
  const [micStatus, setMicStatus] = useState(isSttSupported ? "idle" : "unsupported");
  const [voiceError, setVoiceError] = useState(null);
  const [interimTranscript, setInterimTranscript] = useState("");

  const recognitionRef = useRef(null);
  const baseTextRef = useRef("");
  const finalTranscriptRef = useRef("");
  const onTranscriptRef = useRef(onTranscriptChange);
  useEffect(() => {
    onTranscriptRef.current = onTranscriptChange;
  }, [onTranscriptChange]);

  // ── Text-to-Speech state ──────────────────────────────────────────────────
  const [speakingMessageIndex, setSpeakingMessageIndex] = useState(null);
  const [ttsState, setTtsState] = useState("idle"); // "idle" | "starting" | "speaking" | "paused"
  const [speechRate, setSpeechRate] = useState(1);
  const [ttsError, setTtsError] = useState(null);
  const [voicesLoaded, setVoicesLoaded] = useState([]);

  const utteranceRef = useRef(null);
  const speakTimerRef = useRef(null);

  useEffect(() => {
    if (!isTtsSupported) return;
    function loadVoices() {
      const list = window.speechSynthesis.getVoices() || [];
      setVoicesLoaded(list);
    }
    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
    };
  }, [isTtsSupported]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (speakTimerRef.current) {
        clearTimeout(speakTimerRef.current);
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (isTtsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      utteranceRef.current = null;
    };
  }, [isTtsSupported]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsListening(false);
    setInterimTranscript("");
    setMicStatus((prev) => (prev === "denied" || prev === "unsupported" ? prev : "idle"));
  }, []);

  const startListening = useCallback(
    async (currentInputValue = "") => {
      setVoiceError(null);
      if (!RecognitionCtor) {
        setMicStatus("unsupported");
        setVoiceError(
          "Speech recognition is not supported in this browser. Please use Chrome or Edge, or type your question."
        );
        return;
      }

      if (isListening) {
        stopListening();
        return;
      }

      // Abort any lingering recognition instance before starting a new one
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      setMicStatus("requesting");

      // Explicitly request microphone permission via getUserMedia when available
      // so permission status is verified reliably before SpeechRecognition starts.
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((track) => track.stop());
        } catch (permErr) {
          const name = permErr?.name || "";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            setMicStatus("denied");
            setVoiceError(
              "Microphone permission was denied. Allow microphone access in browser settings or type your question."
            );
          } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            setMicStatus("error");
            setVoiceError("No microphone device found. Connect a microphone or type your question.");
          } else {
            setMicStatus("error");
            setVoiceError("Could not access microphone. Please check permissions or type your question.");
          }
          setIsListening(false);
          return;
        }
      }

      try {
        const recognition = new RecognitionCtor();
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
        recognition.continuous = !isMobile;
        recognition.interimResults = true;
        recognition.lang = navigator.language || "en-US";

        baseTextRef.current = currentInputValue ? `${currentInputValue.trim()} ` : "";
        finalTranscriptRef.current = "";

        recognition.onstart = () => {
          setIsListening(true);
          setMicStatus("listening");
          setVoiceError(null);
        };

        recognition.onresult = (event) => {
          let interim = "";
          let finalized = finalTranscriptRef.current;

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0]?.transcript || "";
            if (event.results[i].isFinal) {
              finalized += `${transcript} `;
            } else {
              interim += transcript;
            }
          }

          finalTranscriptRef.current = finalized;
          setInterimTranscript(interim.trim());
          const combined = `${baseTextRef.current}${finalized}${interim}`.trimStart();
          onTranscriptRef.current?.(combined);
        };

        recognition.onerror = (event) => {
          const code = event?.error || "unknown";
          if (code === "not-allowed" || code === "service-not-allowed") {
            setMicStatus("denied");
            setVoiceError(
              "Microphone permission was denied. Please allow microphone access in your browser settings or type your question."
            );
          } else if (code === "no-speech") {
            setMicStatus("error");
            setVoiceError("No speech was detected. Try speaking again or type your question.");
          } else if (code === "audio-capture") {
            setMicStatus("error");
            setVoiceError("No microphone was found. Connect a microphone or type your question.");
          } else if (code !== "aborted") {
            setMicStatus("error");
            setVoiceError(`Voice recognition error (${code}). You can continue typing your question.`);
          }
          setIsListening(false);
          setInterimTranscript("");
        };

        recognition.onend = () => {
          setIsListening(false);
          setInterimTranscript("");
          setMicStatus((prev) => (prev === "listening" || prev === "requesting" ? "idle" : prev));
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err) {
        setIsListening(false);
        setMicStatus("error");
        setVoiceError(err?.message || "Could not start voice recognition.");
      }
    },
    [RecognitionCtor, isListening, stopListening]
  );

  // ── Text-to-Speech controls ───────────────────────────────────────────────
  const stopSpeech = useCallback(() => {
    if (speakTimerRef.current) {
      clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    if (!isTtsSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    utteranceRef.current = null;
    setTtsState("idle");
    setSpeakingMessageIndex(null);
  }, [isTtsSupported]);

  const speakMessage = useCallback(
    (text, messageIndex, rateOverride = null) => {
      setTtsError(null);
      if (!isTtsSupported) {
        setTtsError("Text-to-speech is not supported in this browser.");
        return;
      }
      const clean = cleanTextForSpeech(text);
      if (!clean) return;

      if (speakTimerRef.current) {
        clearTimeout(speakTimerRef.current);
      }

      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }

      // Small delay after cancel() prevents Chromium from dropping the new utterance
      speakTimerRef.current = setTimeout(() => {
        try {
          const utterance = new window.SpeechSynthesisUtterance(clean);
          utterance.rate = rateOverride ?? speechRate;

          const voices = voicesLoaded.length > 0 ? voicesLoaded : window.speechSynthesis.getVoices() || [];
          if (voices.length > 0) {
            const langPrefix = (navigator.language || "en").slice(0, 2).toLowerCase();
            const preferred =
              voices.find((v) => v.lang?.toLowerCase().startsWith(langPrefix) && v.localService) ||
              voices.find((v) => v.lang?.toLowerCase().startsWith(langPrefix)) ||
              voices[0];
            if (preferred) utterance.voice = preferred;
          }

          utterance.onstart = () => {
            setSpeakingMessageIndex(messageIndex);
            setTtsState("speaking");
          };
          utterance.onpause = () => {
            setTtsState("paused");
          };
          utterance.onresume = () => {
            setTtsState("speaking");
          };
          utterance.onend = () => {
            utteranceRef.current = null;
            setTtsState("idle");
            setSpeakingMessageIndex(null);
          };
          utterance.onerror = (ev) => {
            utteranceRef.current = null;
            setTtsState("idle");
            setSpeakingMessageIndex(null);
            if (ev?.error !== "canceled" && ev?.error !== "interrupted") {
              setTtsError("Audio playback failed or no speech voice is available in this browser.");
            }
          };

          utteranceRef.current = utterance;
          setSpeakingMessageIndex(messageIndex);
          setTtsState("starting");
          window.speechSynthesis.speak(utterance);
        } catch {
          utteranceRef.current = null;
          setTtsState("idle");
          setSpeakingMessageIndex(null);
          setTtsError("Could not start audio playback.");
        }
      }, 45);
    },
    [isTtsSupported, speechRate, voicesLoaded]
  );

  const pauseSpeech = useCallback(() => {
    if (!isTtsSupported) return;
    try {
      window.speechSynthesis.pause();
      setTtsState("paused");
    } catch {
      // ignore
    }
  }, [isTtsSupported]);

  const resumeSpeech = useCallback(() => {
    if (!isTtsSupported) return;
    try {
      window.speechSynthesis.resume();
      setTtsState("speaking");
    } catch {
      // ignore
    }
  }, [isTtsSupported]);

  return {
    isSttSupported,
    isTtsSupported,
    hasVoices: isTtsSupported,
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
  };
}
