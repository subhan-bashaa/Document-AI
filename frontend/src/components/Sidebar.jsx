// components/Sidebar.jsx — Collapsible Document Library & Conversation History Sidebar

import { useState, useRef } from "react";
import DocumentCard from "./DocumentCard";
import ConversationItem from "./ConversationItem";
import {
  UploadIcon,
  FileIcon,
  SparklesIcon,
  ChatIcon,
  PlusIcon,
  AlertIcon,
  LoaderIcon,
  CloseIcon,
} from "./Icons";

const MAX_FILE_SIZE_BYTES = 16 * 1024 * 1024;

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
  onCloseMobile = () => {},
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
        errors.push(`"${file.name}" exceeds 16 MB (${sizeMB} MB).`);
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
  const loadingDocsCount = documents.filter((d) => d.status === "loading").length;

  return (
    <aside className="sidebar" role="complementary" aria-label="Document and conversation panel">
      {/* Mobile drawer header */}
      <div className="sidebar-mobile-header">
        <span className="sidebar-mobile-title">Workspace Panel</span>
        <button
          type="button"
          className="sidebar-mobile-close"
          onClick={onCloseMobile}
          aria-label="Close panel"
        >
          <CloseIcon size={16} />
        </button>
      </div>

      {/* ── Section A: Upload Documents ────────────────────────── */}
      <div className="sidebar-section">
        <div className="sidebar-section-header">
          <div className="sidebar-section-title">
            <UploadIcon size={13} />
            <span>Upload Documents</span>
          </div>
          <span className="sidebar-section-hint">PDF · 16 MB max</span>
        </div>

        <div
          className={[
            "upload-zone",
            isDragOver ? "drag-over" : "",
            uploadDisabled ? "disabled" : "",
          ]
            .filter(Boolean)
            .join(" ")}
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

          <div className="upload-zone-row">
            <span className="upload-icon-wrap" aria-hidden="true">
              {uploadDisabled ? <LoaderIcon size={18} /> : <UploadIcon size={18} />}
            </span>
            <div className="upload-zone-copy">
              <div className="upload-zone-text">
                {uploadDisabled
                  ? `Processing ${loadingDocsCount || ""} PDF${loadingDocsCount > 1 ? "s" : ""}…`
                  : isDragOver
                  ? "Drop PDFs to upload"
                  : "Drop PDFs or browse"}
              </div>
              <div className="upload-zone-hint">
                {uploadDisabled
                  ? "Extracting text and indexing vectors"
                  : "Supports multiple PDF files"}
              </div>
            </div>
          </div>

          {uploadDisabled && (
            <div className="upload-progress-bar" aria-hidden="true">
              <div className="upload-progress-indeterminate" />
            </div>
          )}
        </div>

        {displayError && (
          <div className="upload-error" role="alert">
            <AlertIcon size={14} />
            <span>{displayError}</span>
          </div>
        )}
      </div>

      {/* ── Section B: Document Library ────────────────────────── */}
      <div className="sidebar-library-block">
        <div className="sidebar-section-header sidebar-padded-header">
          <div className="sidebar-section-title">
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
                Select all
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
              No PDFs uploaded yet. Drop a file above to build your library.
            </div>
          ) : (
            documents.map((doc) => {
              const isSelected = doc.document_id
                ? selectedDocumentIds.includes(doc.document_id)
                : false;
              return (
                <DocumentCard
                  key={doc.document_id || doc.name}
                  doc={doc}
                  isSelected={isSelected}
                  onToggle={onToggleDocument}
                  onDelete={onDelete}
                />
              );
            })
          )}
        </div>

        {documents.length > 0 && (
          <div className="sidebar-summarize-wrap">
            <button
              type="button"
              className="summarize-btn"
              onClick={onSummarize}
              disabled={!activeDocument}
              title={activeDocument ? `Summarize ${activeDocument}` : "Select a document first"}
            >
              <SparklesIcon size={14} />
              <span className="summarize-btn-label">
                Summarize {activeDocument ? activeDocument : "Document"}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ── Section C: Conversations ───────────────────────────── */}
      <div className="sidebar-conversations-block">
        <div className="sidebar-section-header sidebar-padded-header">
          <div className="sidebar-section-title">
            <ChatIcon size={13} />
            <span>Conversations</span>
          </div>
          <button
            type="button"
            className="new-chat-btn"
            onClick={onNewConversation}
            title="Start a new conversation"
          >
            <PlusIcon size={13} />
            <span>New Chat</span>
          </button>
        </div>

        <div className="conversation-list" role="list" aria-label="Saved conversations">
          {conversations.length === 0 ? (
            <div className="sidebar-empty-hint">
              No conversations yet. Ask a question to start one.
            </div>
          ) : (
            conversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeConversationId}
                onSelect={onSelectConversation}
                onDelete={onDeleteConversation}
              />
            ))
          )}
        </div>
      </div>
    </aside>
  );
}
