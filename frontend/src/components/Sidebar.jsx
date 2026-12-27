// components/Sidebar.jsx — Multi-PDF Library & Conversation History Sidebar

import { useState, useRef } from "react";
import {
  UploadIcon,
  FileIcon,
  TrashIcon,
  SparklesIcon,
  ChatIcon,
  PlusIcon,
  AlertIcon,
} from "./Icons";

const MAX_FILE_SIZE_BYTES = 16 * 1024 * 1024;

function formatUploadDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function Sidebar({
  documents = [],
  selectedDocumentIds = [],
  activeDocument = null,
  onToggleDocument = () => {},
  onSelectAllDocuments = () => {},
  onClearDocuments = () => {},
  onUpload = () => {},
  onDelete = () => {},
  onSummarize = () => {},
  uploadDisabled = false,
  uploadError = null,
  conversations = [],
  activeConversationId = null,
  onNewConversation = () => {},
  onSelectConversation = () => {},
  onDeleteConversation = () => {},
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [localError, setLocalError] = useState(null);
  const fileInputRef = useRef(null);

  function validateAndUploadFiles(fileList) {
    setLocalError(null);
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const validFiles = [];
    const errors = [];

    for (const file of files) {
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

      if (!isPdf) {
        errors.push(`"${file.name}" is not a PDF.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
        errors.push(`"${file.name}" is too large (${sizeMB} MB, max 16 MB).`);
        continue;
      }

      validFiles.push(file);
    }

    if (errors.length > 0) {
      setLocalError(errors.join(" "));
    }

    if (validFiles.length > 0) {
      onUpload(validFiles);
    }
  }

  function handleDragEnter(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!uploadDisabled) setIsDragOver(true);
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!uploadDisabled) setIsDragOver(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (uploadDisabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndUploadFiles(e.dataTransfer.files);
    }
  }

  function handleFileInputChange(e) {
    if (e.target.files && e.target.files.length > 0) {
      validateAndUploadFiles(e.target.files);
    }
    e.target.value = "";
  }

  const displayError = localError || uploadError;
  const readyDocs = documents.filter((d) => d.status !== "loading");

  return (
    <aside className="sidebar" role="complementary" aria-label="Document and conversation panel">

      {/* ── Section 1: Upload Zone ─────────────────────────────── */}
      <div className="sidebar-section">
        <div className="sidebar-section-title">
          <UploadIcon size={13} />
          <span>Upload PDFs</span>
        </div>

        <div
          className={[
            "upload-zone",
            isDragOver ? "drag-over" : "",
            uploadDisabled ? "disabled" : "",
          ].join(" ")}
          role="button"
          tabIndex={uploadDisabled ? -1 : 0}
          aria-label="Upload one or more PDFs — drag and drop or click to browse"
          aria-disabled={uploadDisabled}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => {
            if (!uploadDisabled) fileInputRef.current?.click();
          }}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !uploadDisabled) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <input
            ref={fileInputRef}
            id="pdf-upload-input"
            type="file"
            accept=".pdf"
            multiple
            className="upload-input"
            style={{ display: "none" }}
            disabled={uploadDisabled}
            aria-label="Select PDF files"
            onChange={handleFileInputChange}
          />

          <span className="upload-icon" aria-hidden="true">
            <UploadIcon size={24} />
          </span>

          <div className="upload-zone-text">
            {uploadDisabled
              ? "Uploading PDF(s)…"
              : isDragOver
              ? "Drop PDFs here"
              : "Drag & Drop PDFs here"}
          </div>

          <div className="upload-zone-hint">
            {uploadDisabled
              ? "Extracting and indexing pages…"
              : isDragOver
              ? "Release to upload"
              : <>or <span>browse multiple files</span> · Max 16 MB each</>}
          </div>
        </div>

        {displayError && (
          <div className="upload-error" role="alert">
            <AlertIcon size={14} /> <span>{displayError}</span>
          </div>
        )}
      </div>

      {/* ── Section 2: Document Library ────────────────────────── */}
      <div className="sidebar-section sidebar-section-compact">
        <div className="sidebar-section-title" style={{ marginBottom: 0 }}>
          <FileIcon size={13} />
          <span>Document Library</span>
          {documents.length > 0 && (
            <span className="sidebar-count-pill">
              {selectedDocumentIds.length}/{documents.length}
            </span>
          )}
        </div>

        {readyDocs.length > 0 && (
          <div className="sidebar-bulk-actions">
            <button
              type="button"
              className="sidebar-mini-btn"
              onClick={onSelectAllDocuments}
              disabled={selectedDocumentIds.length === readyDocs.length}
            >
              Select All
            </button>
            <button
              type="button"
              className="sidebar-mini-btn"
              onClick={onClearDocuments}
              disabled={selectedDocumentIds.length === 0}
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="document-list" role="list" aria-label="Uploaded documents">
        {documents.length === 0 ? (
          <div className="sidebar-empty-hint">
            No documents yet.<br />
            Upload one or more PDFs to start.
          </div>
        ) : (
          documents.map((doc) => {
            const isSelected = doc.document_id
              ? selectedDocumentIds.includes(doc.document_id)
              : false;
            const dateStr = formatUploadDate(doc.uploaded_at);

            return (
              <div
                key={doc.document_id || doc.name}
                className={`document-item ${isSelected ? "active" : ""}`}
                role="listitem"
                onClick={() => doc.status !== "loading" && onToggleDocument(doc)}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && doc.status !== "loading") {
                    e.preventDefault();
                    onToggleDocument(doc);
                  }
                }}
                tabIndex={0}
                aria-label={`Document: ${doc.name}, ${isSelected ? "selected" : "not selected"}`}
                aria-pressed={isSelected}
              >
                <input
                  type="checkbox"
                  className="document-checkbox"
                  checked={isSelected}
                  disabled={doc.status === "loading"}
                  onChange={() => {}}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (doc.status !== "loading") onToggleDocument(doc);
                  }}
                  aria-label={`Select ${doc.name} for conversation`}
                />

                <div className="document-info">
                  <div className="document-name" title={doc.name}>
                    {doc.name}
                  </div>
                  <div className="document-meta">
                    {doc.pages ? `${doc.pages}p` : ""}
                    {doc.pages && doc.size_mb !== undefined ? " · " : ""}
                    {doc.size_mb !== undefined ? `${doc.size_mb} MB` : ""}
                    {dateStr ? ` · ${dateStr}` : ""}
                  </div>
                </div>

                <button
                  type="button"
                  className="document-delete-btn"
                  aria-label={`Delete ${doc.name}`}
                  title={`Delete ${doc.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(doc.name);
                  }}
                >
                  <TrashIcon size={13} />
                </button>

                <div
                  className={`document-status ${doc.status ?? "ready"}`}
                  title={doc.status === "loading" ? "Uploading…" : "Ready"}
                  aria-hidden="true"
                />
              </div>
            );
          })
        )}
      </div>

      {/* ── Summarize Button ───────────────────────────────────── */}
      <button
        className="summarize-btn"
        onClick={onSummarize}
        disabled={!activeDocument}
        title={activeDocument ? `Summarize ${activeDocument}` : "Select a document first"}
        aria-label={activeDocument ? `Summarize ${activeDocument}` : "Select a document to enable summarization"}
      >
        <SparklesIcon size={14} />
        <span>Summarize {activeDocument ? `"${activeDocument.slice(0, 18)}${activeDocument.length > 18 ? "…" : ""}"` : "Document"}</span>
      </button>

      {/* ── Section 3: Conversations ───────────────────────────── */}
      <div className="sidebar-section sidebar-section-compact conversations-header-section">
        <div className="sidebar-section-title" style={{ marginBottom: 0 }}>
          <ChatIcon size={13} />
          <span>Conversations</span>
        </div>
        <button
          type="button"
          className="new-chat-btn"
          onClick={onNewConversation}
          title="Start a new conversation"
        >
          <PlusIcon size={12} />
          <span>New Chat</span>
        </button>
      </div>

      <div className="conversation-list" role="list" aria-label="Saved conversations">
        {conversations.length === 0 ? (
          <div className="sidebar-empty-hint" style={{ padding: "8px 0" }}>
            No saved chats yet.
          </div>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              role="listitem"
              tabIndex={0}
              className={`conversation-item ${conv.id === activeConversationId ? "active" : ""}`}
              onClick={() => onSelectConversation(conv.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSelectConversation(conv.id);
              }}
              aria-current={conv.id === activeConversationId ? "true" : undefined}
            >
              <div className="conversation-info">
                <div className="conversation-title" title={conv.title}>
                  {conv.title || "New Conversation"}
                </div>
                <div className="conversation-meta">
                  {(conv.selected_document_ids || []).length} PDF{(conv.selected_document_ids || []).length !== 1 ? "s" : ""} · {conv.message_count || 0} msg{(conv.message_count || 0) !== 1 ? "s" : ""}
                </div>
              </div>
              <button
                type="button"
                className="document-delete-btn"
                aria-label={`Delete conversation ${conv.title}`}
                title="Delete conversation"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteConversation(conv.id);
                }}
              >
                <TrashIcon size={13} />
              </button>
            </div>
          ))
        )}
      </div>

    </aside>
  );
}
