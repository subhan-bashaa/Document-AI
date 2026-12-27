// App.jsx — DocuMind AI Root Component (Phase 4)
//
// Phase 4 adds:
//   - handleUpload(file): sends the PDF to the backend, updates sidebar list
//   - uploadError state: shows server errors inside the Sidebar upload zone
//   - isUploading state: disables the upload zone while in progress
//   - onUpload prop passed to Sidebar
//   - getDocuments() called on mount to restore persisted documents

import { useState, useEffect, useRef } from "react";
import {
  checkHealth,
  getDocuments,
  uploadDocument,
  deleteDocument,
  askQuestion,
  summarizeDocument,
  getConversations,
  createConversation,
  getConversation,
  updateConversationDocuments,
  deleteConversation,
} from "./services/api";

import Header         from "./components/Header";
import Sidebar        from "./components/Sidebar";
import ChatArea       from "./components/ChatArea";
import QuizPanel      from "./components/QuizPanel";
import FlashcardPanel from "./components/FlashcardPanel";
import PdfViewerModal from "./components/PdfViewerModal";

import "./App.css";
import "./components/components.css";

const ACTIVE_CONV_STORAGE_KEY = "documind_active_conversation_id";

export default function App() {

  // ── Backend connection status ────────────────────────────────────────────
  const [backendStatus, setBackendStatus] = useState("checking");

  // ── Document state ────────────────────────────────────────────────────────
  const [documents,           setDocuments]           = useState([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState([]);
  const [activeDocument,      setActiveDocument]      = useState(null);
  const [mobileSidebarOpen,   setMobileSidebarOpen]   = useState(false);
  const [sidebarCollapsed,    setSidebarCollapsed]    = useState(false);
  const [appToast,            setAppToast]            = useState(null);

  // ── Upload state ──────────────────────────────────────────────────────────
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);

  // ── Conversation & Chat state ─────────────────────────────────────────────
  const [conversations,        setConversations]        = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages,             setMessages]             = useState([]);
  const [isLoading,            setIsLoading]            = useState(false);
  const [inputValue,           setInputValue]           = useState("");

  // ── Workspace mode ("chat" | "quiz") ──────────────────────────────────────
  const [activeMode, setActiveMode] = useState("chat");

  // ── Citation Preview / PDF Viewer state ──────────────────────────────────
  const [activeCitation,         setActiveCitation]         = useState(null);
  const [activeMessageCitations, setActiveMessageCitations] = useState([]);

  const messagesEndRef = useRef(null);
  const toastTimerRef = useRef(null);

  function notify(message, type = "info") {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setAppToast({ message, type });
    toastTimerRef.current = setTimeout(() => setAppToast(null), 3200);
  }

  // ── Health check + restore documents & conversations on mount ─────────────
  useEffect(() => {
    async function init() {
      try {
        await checkHealth();
        setBackendStatus("connected");

        let loadedDocs = [];
        try {
          const docsResponse = await getDocuments();
          if (Array.isArray(docsResponse?.documents)) {
            loadedDocs = docsResponse.documents;
            setDocuments(loadedDocs);
            if (loadedDocs.length > 0) {
              setActiveDocument(loadedDocs[0].name);
            }
          }
        } catch (docErr) {
          console.warn("[WARN] Could not load existing documents:", docErr.message);
        }

        try {
          const convResponse = await getConversations();
          const convList = Array.isArray(convResponse?.conversations)
            ? convResponse.conversations
            : [];
          setConversations(convList);

          const savedConvId = localStorage.getItem(ACTIVE_CONV_STORAGE_KEY);
          const targetConv =
            convList.find((c) => c.id === savedConvId) || convList[0] || null;

          if (targetConv) {
            const detail = await getConversation(targetConv.id);
            const conv = detail?.conversation;
            if (conv) {
              setActiveConversationId(conv.id);
              setMessages(conv.messages || []);
              setSelectedDocumentIds(conv.selected_document_ids || []);
              localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, conv.id);
              return;
            }
          }

          // No existing conversation yet — default to selecting all uploaded docs
          setSelectedDocumentIds(
            loadedDocs.map((d) => d.document_id).filter(Boolean)
          );
        } catch (convErr) {
          console.warn("[WARN] Could not load conversations:", convErr.message);
        }
      } catch {
        setBackendStatus("disconnected");
      }
    }

    init();
  }, []);

  // ── Auto-scroll chat to bottom ────────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 768px)");

    const handleMediaChange = (event) => {
      if (!event.matches) {
        setMobileSidebarOpen(false);
      }
    };

    handleMediaChange(mediaQuery);
    mediaQuery.addEventListener("change", handleMediaChange);

    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, []);

  async function refreshConversationsList() {
    try {
      const res = await getConversations();
      if (Array.isArray(res?.conversations)) {
        setConversations(res.conversations);
      }
    } catch (err) {
      console.warn("[WARN] Failed to refresh conversations:", err.message);
    }
  }

  async function syncSelectedDocsToConversation(nextIds) {
    setSelectedDocumentIds(nextIds);
    if (!activeConversationId) return;
    try {
      const res = await updateConversationDocuments(activeConversationId, nextIds);
      if (res?.conversation) {
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConversationId ? { ...c, ...res.conversation } : c))
        );
      }
    } catch (err) {
      console.error("[ERROR] Failed to update conversation documents:", err.message);
    }
  }

  // ── Handle Single or Multiple PDF Uploads ────────────────────────────────
  async function handleUpload(filesInput) {
    const files = Array.isArray(filesInput) ? filesInput : [filesInput];
    if (files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    const newlyUploadedIds = [];
    const uploadErrors = [];

    for (const file of files) {
      const tempDoc = {
        name:    file.name,
        size_mb: parseFloat((file.size / (1024 * 1024)).toFixed(2)),
        status:  "loading",
      };
      setDocuments((prev) => {
        const filtered = prev.filter((d) => d.name !== file.name);
        return [...filtered, tempDoc];
      });

      try {
        const response = await uploadDocument(file);
        const uploadedDoc = {
          ...response.document,
          status: "ready",
        };

        setDocuments((prev) =>
          prev.map((d) => (d.name === file.name ? uploadedDoc : d))
        );
        setActiveDocument(uploadedDoc.name);
        if (uploadedDoc.document_id) {
          newlyUploadedIds.push(uploadedDoc.document_id);
        }
      } catch (error) {
        setDocuments((prev) => prev.filter((d) => d.name !== file.name));
        uploadErrors.push(`${file.name}: ${error.message || "Upload failed"}`);
      }
    }

    if (uploadErrors.length > 0) {
      setUploadError(uploadErrors.join(" | "));
      notify("Some files could not be uploaded.", "error");
    }

    if (newlyUploadedIds.length > 0) {
      const merged = Array.from(new Set([...selectedDocumentIds, ...newlyUploadedIds]));
      await syncSelectedDocsToConversation(merged);
      notify(
        `Uploaded ${newlyUploadedIds.length} PDF${newlyUploadedIds.length > 1 ? "s" : ""} successfully.`,
        "success"
      );
    }

    setIsUploading(false);
  }

  // ── Handle Sending a Chat Question ───────────────────────────────────────
  async function handleSendMessage(question) {
    const userMessage = { role: "user", content: question };
    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
      let convId = activeConversationId;
      if (!convId) {
        const created = await createConversation("New Conversation", selectedDocumentIds);
        if (created?.conversation?.id) {
          convId = created.conversation.id;
          setActiveConversationId(convId);
          localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, convId);
        }
      }

      const response = await askQuestion(question, {
        conversationId: convId,
        documentIds:    selectedDocumentIds,
      });

      const assistantMessage = {
        role:               "assistant",
        content:            response.answer,
        sources:            response.sources || [],
        citations:          response.citations || [],
        hasReliableSources: response.has_reliable_sources,
        provider:           response.provider,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      await refreshConversationsList();
    } catch (error) {
      const errorMessage = {
        role:      "assistant",
        content:   `Sorry, something went wrong: ${error.message}`,
        sources:   [],
        citations: [],
        isError:   true,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }

  // ── Document Selection Handlers ───────────────────────────────────────────
  function handleToggleDocument(doc) {
    if (!doc?.document_id) return;
    setActiveDocument(doc.name);
    const exists = selectedDocumentIds.includes(doc.document_id);
    const nextIds = exists
      ? selectedDocumentIds.filter((id) => id !== doc.document_id)
      : [...selectedDocumentIds, doc.document_id];
    syncSelectedDocsToConversation(nextIds);
  }

  function handleSelectAllDocuments() {
    const allIds = documents
      .filter((d) => d.status !== "loading" && d.document_id)
      .map((d) => d.document_id);
    syncSelectedDocsToConversation(allIds);
  }

  function handleClearDocuments() {
    syncSelectedDocsToConversation([]);
  }

  // ── Conversation Management Handlers ──────────────────────────────────────
  async function handleNewConversation() {
    try {
      const res = await createConversation("New Conversation", selectedDocumentIds);
      const conv = res?.conversation;
      if (conv) {
        setActiveConversationId(conv.id);
        setMessages([]);
        setInputValue("");
        localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, conv.id);
        await refreshConversationsList();
      }
    } catch (err) {
      setUploadError(err.message || "Failed to create conversation.");
    }
  }

  async function handleSelectConversation(convId) {
    if (!convId || convId === activeConversationId) return;
    try {
      const res = await getConversation(convId);
      const conv = res?.conversation;
      if (conv) {
        setActiveConversationId(conv.id);
        setMessages(conv.messages || []);
        setSelectedDocumentIds(conv.selected_document_ids || []);
        setInputValue("");
        localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, conv.id);
        setMobileSidebarOpen(false);
      }
    } catch (err) {
      setUploadError(err.message || "Failed to load conversation.");
    }
  }

  async function handleDeleteConversation(convId) {
    try {
      await deleteConversation(convId);
      const remaining = conversations.filter((c) => c.id !== convId);
      setConversations(remaining);

      if (activeConversationId === convId) {
        if (remaining.length > 0) {
          const detail = await getConversation(remaining[0].id);
          const nextConv = detail?.conversation;
          if (nextConv) {
            setActiveConversationId(nextConv.id);
            setMessages(nextConv.messages || []);
            setSelectedDocumentIds(nextConv.selected_document_ids || []);
            localStorage.setItem(ACTIVE_CONV_STORAGE_KEY, nextConv.id);
            return;
          }
        }
        setActiveConversationId(null);
        setMessages([]);
        localStorage.removeItem(ACTIVE_CONV_STORAGE_KEY);
      }
    } catch (err) {
      setUploadError(err.message || "Failed to delete conversation.");
    }
  }

  // ── Handle Citation Click ────────────────────────────────────────────────
  function handleCitationClick(citation, allCitations = []) {
    if (!citation) return;
    setActiveCitation(citation);
    setActiveMessageCitations(allCitations.length > 0 ? allCitations : [citation]);
  }

  // ── Handle Clear Chat ─────────────────────────────────────────────────────
  function handleClearChat() {
    setMessages([]);
    setInputValue("");
  }

  // ── Handle Summarize (Phase 14) ───────────────────────────────────────────
  async function handleSummarize() {
    if (!activeDocument) return;

    // Add a loading message
    const loadingMsg = {
      role: "assistant",
      content: `✨ Generating summary for "${activeDocument}"... Please wait.`,
      sources: [],
    };
    setMessages((prev) => [...prev, loadingMsg]);
    setIsLoading(true);

    try {
      const result = await summarizeDocument(activeDocument);

      // Build a rich formatted summary message
      let content = `## 📄 Summary: ${activeDocument}\n\n`;
      content += `${result.summary}\n\n`;

      if (result.key_points && result.key_points.length > 0) {
        content += `**Key Points:**\n`;
        result.key_points.forEach((pt) => {
          content += `• ${pt}\n`;
        });
        content += "\n";
      }

      if (result.main_topics) {
        content += `**Main Topics:** ${result.main_topics}`;
      }

      const summaryMsg = {
        role:    "assistant",
        content: content.trim(),
        sources: [],
        isSummary: true,
      };
      // Replace loading message with real summary
      setMessages((prev) => [...prev.slice(0, -1), summaryMsg]);

    } catch (error) {
      const errorMsg = {
        role:    "assistant",
        content: `Sorry, failed to summarize "${activeDocument}": ${error.message}`,
        sources: [],
        isError: true,
      };
      setMessages((prev) => [...prev.slice(0, -1), errorMsg]);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleDeleteDocument(docName) {
    try {
      const response = await deleteDocument(docName);
      const deletedId = response?.document_id;
      setDocuments((prev) => prev.filter((doc) => doc.name !== docName));
      if (deletedId) {
        setSelectedDocumentIds((prev) => prev.filter((id) => id !== deletedId));
        setConversations((prev) =>
          prev.map((c) => ({
            ...c,
            selected_document_ids: (c.selected_document_ids || []).filter((id) => id !== deletedId),
          }))
        );
      }
      if (activeDocument === docName) {
        setActiveDocument(null);
      }
      notify(`Deleted "${docName}".`, "info");
    } catch (error) {
      setUploadError(error.message || "Failed to delete document.");
      notify(error.message || "Failed to delete document.", "error");
      console.error("[ERROR] Delete failed:", error.message);
    }
  }

  const activeConversation = conversations.find((c) => c.id === activeConversationId);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app">
      {/* Top navigation bar */}
      <Header
        backendStatus={backendStatus}
        onMenuToggle={() => setMobileSidebarOpen((prev) => !prev)}
        showMenuButton={true}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
        activeMode={activeMode}
        onModeChange={setActiveMode}
      />

      {/* 2-panel body */}
      <div
        className={`app-body ${mobileSidebarOpen ? "mobile-sidebar-open" : ""} ${
          sidebarCollapsed ? "sidebar-collapsed" : ""
        }`}
      >
        {mobileSidebarOpen && (
          <button
            type="button"
            className="mobile-sidebar-backdrop"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close document panel"
          />
        )}

        <div className="sidebar-shell">
          {/* LEFT: Sidebar — document library + conversations */}
          <Sidebar
            documents={documents}
            selectedDocumentIds={selectedDocumentIds}
            activeDocument={activeDocument}
            onToggleDocument={handleToggleDocument}
            onSelectAllDocuments={handleSelectAllDocuments}
            onClearDocuments={handleClearDocuments}
            onUpload={handleUpload}
            onDelete={handleDeleteDocument}
            onSummarize={() => {
              setActiveMode("chat");
              setMobileSidebarOpen(false);
              handleSummarize();
            }}
            uploadDisabled={isUploading}
            uploadError={uploadError}
            conversations={conversations}
            activeConversationId={activeConversationId}
            onNewConversation={handleNewConversation}
            onSelectConversation={handleSelectConversation}
            onDeleteConversation={handleDeleteConversation}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
        </div>

        <div className="chat-panel">
          {activeMode === "quiz" ? (
            <QuizPanel
              documents={documents}
              selectedDocumentIds={selectedDocumentIds}
              activeConversationId={activeConversationId}
              onSelectAllDocuments={handleSelectAllDocuments}
              onCitationClick={handleCitationClick}
            />
          ) : activeMode === "flashcards" ? (
            <FlashcardPanel
              documents={documents}
              selectedDocumentIds={selectedDocumentIds}
              activeConversationId={activeConversationId}
              onSelectAllDocuments={handleSelectAllDocuments}
              onCitationClick={handleCitationClick}
            />
          ) : (
            <ChatArea
              messages={messages}
              isLoading={isLoading}
              hasDocuments={documents.filter(d => d.status === "ready" || d.status === "indexed").length > 0}
              documents={documents}
              selectedDocumentIds={selectedDocumentIds}
              conversationTitle={activeConversation?.title || null}
              onToggleDocument={handleToggleDocument}
              onSelectAllDocuments={handleSelectAllDocuments}
              onSendMessage={handleSendMessage}
              inputValue={inputValue}
              onInputChange={setInputValue}
              onClearChat={handleClearChat}
              onNewConversation={handleNewConversation}
              onCitationClick={handleCitationClick}
              onModeChange={setActiveMode}
              onSummarize={handleSummarize}
              onOpenSidebarUpload={() => {
                setSidebarCollapsed(false);
                if (window.innerWidth <= 768) {
                  setMobileSidebarOpen(true);
                } else {
                  document.getElementById("pdf-upload-input")?.click();
                }
              }}
            />
          )}
        </div>

        {/* Invisible scroll anchor at end of messages */}
        <div ref={messagesEndRef} />
      </div>

      {appToast && (
        <div className={`app-toast ${appToast.type}`} role="status" aria-live="polite">
          {appToast.message}
        </div>
      )}

      {/* PDF Citation Preview Modal */}
      <PdfViewerModal
        citation={activeCitation}
        citations={activeMessageCitations}
        onSelectCitation={(cit) => setActiveCitation(cit)}
        onClose={() => setActiveCitation(null)}
      />
    </div>
  );
}
