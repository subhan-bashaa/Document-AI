import { useEffect } from "react";
import { getDocumentFileUrl } from "../services/api";
import { FileIcon, ExternalLinkIcon, CloseIcon, SearchIcon } from "./Icons";

export default function PdfViewerModal({
  citation = null,
  citations = [],
  onSelectCitation = () => {},
  onClose = () => {},
}) {
  useEffect(() => {
    if (!citation) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [citation, onClose]);

  if (!citation) return null;

  const docRef = citation.document_id || citation.document;
  const baseUrl = getDocumentFileUrl(docRef);
  const pageNum = Math.max(1, Number(citation.page) || 1);
  const pdfPageUrl = `${baseUrl}#page=${pageNum}`;

  function renderHighlightedText() {
    const fullText = citation.text || citation.snippet || "";
    const snippet = (citation.snippet || "").replace(/\.\.\.$/, "").trim();
    if (!snippet || !fullText) {
      return fullText;
    }

    const probe = snippet.slice(0, Math.min(80, snippet.length));
    const idx = fullText.toLowerCase().indexOf(probe.toLowerCase());
    if (idx === -1) {
      return <mark className="citation-highlight">{fullText}</mark>;
    }

    const endIdx = Math.min(fullText.length, idx + snippet.length);
    return (
      <>
        {fullText.slice(0, idx)}
        <mark className="citation-highlight">{fullText.slice(idx, endIdx)}</mark>
        {fullText.slice(endIdx)}
      </>
    );
  }

  return (
    <div
      className="pdf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Source preview: ${citation.document}, Page ${pageNum}`}
      onClick={onClose}
    >
      <div className="pdf-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pdf-modal-header">
          <div className="pdf-modal-title-group">
            <span className="pdf-modal-icon" aria-hidden="true"><FileIcon size={18} /></span>
            <div>
              <h3 className="pdf-modal-title" title={citation.document}>
                {citation.document}
              </h3>
              <div className="pdf-modal-subtitle">
                Citation [{citation.id}] · Page {pageNum}
              </div>
            </div>
          </div>

          <div className="pdf-modal-actions">
            <a
              href={pdfPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pdf-modal-link-btn"
              title="Open PDF in new browser tab"
            >
              <ExternalLinkIcon size={13} />
              <span>Open in Tab</span>
            </a>
            <button
              type="button"
              className="pdf-modal-close-btn"
              onClick={onClose}
              aria-label="Close source preview"
              title="Close (Esc)"
            >
              <CloseIcon size={15} />
            </button>
          </div>
        </div>

        {citations.length > 1 && (
          <div className="pdf-modal-switcher" aria-label="Switch cited source">
            {citations.map((item) => (
              <button
                key={`${item.id}-${item.chunk_id || item.page}`}
                type="button"
                className={`pdf-switcher-pill ${item.id === citation.id ? "active" : ""}`}
                onClick={() => onSelectCitation(item)}
              >
                [{item.id}] {item.document} · p.{item.page}
              </button>
            ))}
          </div>
        )}

        <div className="pdf-excerpt-box">
          <div className="pdf-excerpt-label">
            <SearchIcon size={13} /> Cited Source Excerpt (Page {pageNum})
          </div>
          <div className="pdf-excerpt-text">{renderHighlightedText()}</div>
        </div>

        <div className="pdf-viewer-container">
          <iframe
            key={`${docRef}-${pageNum}-${citation.id}`}
            src={pdfPageUrl}
            title={`${citation.document} Page ${pageNum}`}
            className="pdf-viewer-frame"
          />
        </div>
      </div>
    </div>
  );
}
