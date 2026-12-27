// components/Icons.jsx — Clean, consistent stroke-based SVG icon set

export function IconBase({ children, size = 16, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function BrandIcon({ size = 20 }) {
  return (
    <IconBase size={size}>
      <path d="M12 2a4 4 0 0 1 4 4v1a3 3 0 0 1 3 3v1a3 3 0 0 1-1.5 2.6A4 4 0 0 1 14 20h-4a4 4 0 0 1-3.5-6.4A3 3 0 0 1 5 11v-1a3 3 0 0 1 3-3V6a4 4 0 0 1 4-4Z" />
      <path d="M12 2v18" />
      <path d="M8 9h2" />
      <path d="M14 13h2" />
    </IconBase>
  );
}

export function ChatIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </IconBase>
  );
}

export function QuizIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </IconBase>
  );
}

export function FlashcardIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <rect x="2" y="6" width="16" height="14" rx="2" />
      <path d="M6 2h14a2 2 0 0 1 2 2v12" />
    </IconBase>
  );
}

export function UploadIcon({ size = 22 }) {
  return (
    <IconBase size={size}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </IconBase>
  );
}

export function FileIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </IconBase>
  );
}

export function TrashIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </IconBase>
  );
}

export function SparklesIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <path d="M12 3l1.9 4.7L18.5 9.5l-4.6 1.8L12 16l-1.9-4.7L5.5 9.5l4.6-1.8L12 3z" />
      <path d="M5 19l1 2 1-2 2-1-2-1-1-2-1 2-2 1 2 1z" />
    </IconBase>
  );
}

export function PlusIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </IconBase>
  );
}

export function SendIcon({ size = 16 }) {
  return (
    <IconBase size={size}>
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </IconBase>
  );
}

export function MicIcon({ size = 17 }) {
  return (
    <IconBase size={size}>
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </IconBase>
  );
}

export function StopIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" />
    </IconBase>
  );
}

export function VolumeIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </IconBase>
  );
}

export function PauseIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <rect x="6" y="4" width="4" height="16" />
      <rect x="14" y="4" width="4" height="16" />
    </IconBase>
  );
}

export function PlayIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <polygon points="5 3 19 12 5 21 5 3" />
    </IconBase>
  );
}

export function CopyIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </IconBase>
  );
}

export function CheckIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <polyline points="20 6 9 17 4 12" />
    </IconBase>
  );
}

export function BookOpenIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </IconBase>
  );
}

export function MenuIcon({ size = 18 }) {
  return (
    <IconBase size={size}>
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </IconBase>
  );
}

export function CloseIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </IconBase>
  );
}

export function ExternalLinkIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </IconBase>
  );
}

export function ShuffleIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <polyline points="16 3 21 3 21 8" />
      <line x1="4" y1="20" x2="21" y2="3" />
      <polyline points="21 16 21 21 16 21" />
      <line x1="15" y1="15" x2="21" y2="21" />
      <line x1="4" y1="4" x2="9" y2="9" />
    </IconBase>
  );
}

export function RotateCcwIcon({ size = 14 }) {
  return (
    <IconBase size={size}>
      <polyline points="1 4 1 10 7 10" />
      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
    </IconBase>
  );
}

export function AlertIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </IconBase>
  );
}

export function SearchIcon({ size = 15 }) {
  return (
    <IconBase size={size}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </IconBase>
  );
}
