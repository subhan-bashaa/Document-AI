// components/CitationCard.jsx — Compact clickable source citation card

export default function CitationCard({ citation, onClick = () => {} }) {
  return (
    <button
      type="button"
      className="citation-card"
      onClick={onClick}
      title={`Open ${citation.document} at Page ${citation.page}`}
    >
      <div className="citation-card-top">
        <span className="citation-index-badge">[{citation.id}]</span>
        <span className="citation-doc-name" title={citation.document}>
          {citation.document}
        </span>
        <span className="citation-page-badge">p.{citation.page}</span>
      </div>
      {citation.snippet && (
        <p className="citation-snippet">“{citation.snippet}”</p>
      )}
    </button>
  );
}
