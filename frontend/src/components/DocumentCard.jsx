// components/DocumentCard.jsx — Reusable document card for the Sidebar library

import { FileIcon, TrashIcon, LoaderIcon, CheckIcon } from "./Icons";

function formatUploadDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function DocumentCard({
  doc,
  isSelected = false,
  onToggle = () => {},
  onDelete = () => {},
}) {
  const isLoading = doc.status === "loading";
  const dateStr = formatUploadDate(doc.uploaded_at);

  return (
    <div
      className={`document-card ${isSelected ? "selected" : ""} ${isLoading ? "loading" : ""}`}
      role="listitem"
      tabIndex={isLoading ? -1 : 0}
      onClick={() => !isLoading && onToggle(doc)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !isLoading) {
          e.preventDefault();
          onToggle(doc);
        }
      }}
      aria-label={`Document: ${doc.name}, ${isSelected ? "selected" : "not selected"}`}
      aria-pressed={isSelected}
    >
      <button
        type="button"
        className={`doc-checkbox ${isSelected ? "checked" : ""}`}
        disabled={isLoading}
        onClick={(e) => {
          e.stopPropagation();
          if (!isLoading) onToggle(doc);
        }}
        aria-label={`Select ${doc.name}`}
      >
        {isLoading ? (
          <LoaderIcon size={12} />
        ) : isSelected ? (
          <CheckIcon size={12} />
        ) : null}
      </button>

      <div className="doc-file-badge" aria-hidden="true">
        <FileIcon size={14} />
      </div>

      <div className="document-info">
        <div className="document-name" title={doc.name}>
          {doc.name}
        </div>
        <div className="document-meta">
          {isLoading ? (
            <span>Indexing PDF…</span>
          ) : (
            <>
              {doc.pages ? <span>{doc.pages}p</span> : null}
              {doc.size_mb !== undefined ? <span>{doc.size_mb} MB</span> : null}
              {dateStr ? <span>{dateStr}</span> : null}
            </>
          )}
        </div>
      </div>

      {!isLoading && (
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
      )}
    </div>
  );
}
