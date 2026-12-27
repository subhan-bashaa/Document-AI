// components/Icons.jsx — Unified Lucide icon exports + DocuMind brand mark

import {
  MessageSquare,
  ListChecks,
  Layers,
  UploadCloud,
  FileText,
  Trash2,
  Sparkles,
  Plus,
  Send,
  Mic,
  Square,
  Volume2,
  Pause,
  Play,
  Copy,
  Check,
  BookOpen,
  Menu,
  X,
  ExternalLink,
  Shuffle,
  RotateCcw,
  AlertCircle,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Loader2,
  Compass,
  BrainCircuit,
} from "lucide-react";

export function BrandIcon({ size = 20, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="1.9" />
      <path d="M8 9.5h8M8 13h5.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="16.5" cy="14.5" r="2" fill="currentColor" />
    </svg>
  );
}

export const ChatIcon = ({ size = 16, className = "" }) => (
  <MessageSquare size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const QuizIcon = ({ size = 16, className = "" }) => (
  <ListChecks size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const FlashcardIcon = ({ size = 16, className = "" }) => (
  <Layers size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const UploadIcon = ({ size = 20, className = "" }) => (
  <UploadCloud size={size} strokeWidth={1.85} className={className} aria-hidden="true" />
);

export const FileIcon = ({ size = 15, className = "" }) => (
  <FileText size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const TrashIcon = ({ size = 14, className = "" }) => (
  <Trash2 size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const SparklesIcon = ({ size = 15, className = "" }) => (
  <Sparkles size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const PlusIcon = ({ size = 14, className = "" }) => (
  <Plus size={size} strokeWidth={2} className={className} aria-hidden="true" />
);

export const SendIcon = ({ size = 16, className = "" }) => (
  <Send size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const MicIcon = ({ size = 17, className = "" }) => (
  <Mic size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const StopIcon = ({ size = 14, className = "" }) => (
  <Square size={size} strokeWidth={1.9} fill="currentColor" className={className} aria-hidden="true" />
);

export const VolumeIcon = ({ size = 14, className = "" }) => (
  <Volume2 size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const PauseIcon = ({ size = 14, className = "" }) => (
  <Pause size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const PlayIcon = ({ size = 14, className = "" }) => (
  <Play size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const CopyIcon = ({ size = 14, className = "" }) => (
  <Copy size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const CheckIcon = ({ size = 14, className = "" }) => (
  <Check size={size} strokeWidth={2.1} className={className} aria-hidden="true" />
);

export const BookOpenIcon = ({ size = 15, className = "" }) => (
  <BookOpen size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const MenuIcon = ({ size = 18, className = "" }) => (
  <Menu size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const CloseIcon = ({ size = 15, className = "" }) => (
  <X size={size} strokeWidth={2} className={className} aria-hidden="true" />
);

export const ExternalLinkIcon = ({ size = 14, className = "" }) => (
  <ExternalLink size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const ShuffleIcon = ({ size = 14, className = "" }) => (
  <Shuffle size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const RotateCcwIcon = ({ size = 14, className = "" }) => (
  <RotateCcw size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const AlertIcon = ({ size = 15, className = "" }) => (
  <AlertCircle size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const SearchIcon = ({ size = 15, className = "" }) => (
  <Search size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const SidebarCollapseIcon = ({ size = 16, className = "" }) => (
  <PanelLeftClose size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const SidebarExpandIcon = ({ size = 16, className = "" }) => (
  <PanelLeftOpen size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const ChevronLeftIcon = ({ size = 15, className = "" }) => (
  <ChevronLeft size={size} strokeWidth={2} className={className} aria-hidden="true" />
);

export const ChevronRightIcon = ({ size = 15, className = "" }) => (
  <ChevronRight size={size} strokeWidth={2} className={className} aria-hidden="true" />
);

export const ChevronDownIcon = ({ size = 15, className = "" }) => (
  <ChevronDown size={size} strokeWidth={2} className={className} aria-hidden="true" />
);

export const CheckCircleIcon = ({ size = 15, className = "" }) => (
  <CheckCircle2 size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const XCircleIcon = ({ size = 15, className = "" }) => (
  <XCircle size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const HelpCircleIcon = ({ size = 15, className = "" }) => (
  <HelpCircle size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const LoaderIcon = ({ size = 15, className = "" }) => (
  <Loader2 size={size} strokeWidth={2} className={`animate-spin ${className}`} aria-hidden="true" />
);

export const CompassIcon = ({ size = 16, className = "" }) => (
  <Compass size={size} strokeWidth={1.9} className={className} aria-hidden="true" />
);

export const BrainIcon = ({ size = 20, className = "" }) => (
  <BrainCircuit size={size} strokeWidth={1.85} className={className} aria-hidden="true" />
);
