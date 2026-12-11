/**
 * Shared pieces of the files / folder screens: a file card (document glyph with PDF/XLS/DOC badge + title + meta),
 * a folder glyph, and the folder tile. Reuses: lucide-react.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type FileKind = "pdf" | "xls" | "doc";
const badge: Record<FileKind, { label: string; color: string }> = {
  pdf: { label: "PDF", color: "#e8493f" },
  xls: { label: "XLS", color: "#19b8a2" },
  doc: { label: "DOC", color: "#4aa8f2" },
};

/** Document silhouette with a coloured type badge. */
export function DocGlyph({ kind, className }: { kind: FileKind; className?: string }) {
  const b = badge[kind];
  return (
    <svg viewBox="0 0 80 96" className={cn("h-[4.6875rem] w-[3.9375rem]", className)} aria-hidden>
      <path d="M12 6h40l16 16v62a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6Z" fill="#1b1b1d" stroke="#2c2c2f" strokeWidth="1.5" />
      <path d="M52 6v12a4 4 0 0 0 4 4h12" fill="none" stroke="#2c2c2f" strokeWidth="1.5" />
      {kind === "pdf" ? (
        <>
          <rect x="14" y="16" width="38" height="16" rx="2" fill="#262628" />
          <rect x="14" y="42" width="40" height="2" fill="#262628" />
          <rect x="14" y="50" width="18" height="2" fill="#262628" />
          <rect x="36" y="50" width="18" height="2" fill="#262628" />
          <rect x="14" y="58" width="40" height="2" fill="#262628" />
        </>
      ) : (
        [18, 26, 34, 42, 50, 58].map((y) => (
          <g key={y} fill="#262628">
            <rect x="14" y={y} width="19" height="2" />
            <rect x="37" y={y} width="19" height="2" />
          </g>
        ))
      )}
      <rect x="-4" y="58" width="34" height="17" rx="3" fill={b.color} />
      <text x="13" y="70.2" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#fff" fontFamily="Inter, sans-serif" letterSpacing=".3">
        {b.label}
      </text>
    </svg>
  );
}

/** Sky-blue open folder glyph. */
export function FolderGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 24" className={cn("h-6 w-7 shrink-0", className)} aria-hidden>
      <path d="M2 4.5A2.5 2.5 0 0 1 4.5 2H10l3 3h10.5A2.5 2.5 0 0 1 26 7.5V9H2z" fill="#29a9f0" />
      <path d="M3.2 9h22.2c1.2 0 2 1 1.8 2.100l-1.400 9.200A2.500 2.500 0 0 1 23.400 22H4.600A2.500 2.500 0 0 1 2.100 20L1.100 11.200C1 10 1.900 9 3.200 9Z" fill="#37c5ff" />
    </svg>
  );
}

export interface FileCardProps {
  name: string;
  kind: FileKind;
  /** Muted second line. */
  meta: ReactNode;
  onOpen?: () => void;
  /** Extra classes on the root button. */
  className?: string;
}

/** File tile: 252x160 preview card + name + meta. */
export function FileCard({ name, kind, meta, onOpen, className }: FileCardProps) {
  return (
    <button type="button" onClick={onOpen} className={cn("group/file w-[15.75rem] text-left", className)}>
      <span className="flex h-[10rem] items-center justify-center rounded-xl border border-line bg-surface transition-colors group-hover/file:border-line-strong group-hover/file:bg-[#1f1f21]">
        <DocGlyph kind={kind} />
      </span>
      <span className="mt-2.5 block text-[0.875rem] font-medium leading-5 text-fg">{name}</span>
      <span className="mt-0.5 flex items-center gap-1 text-[0.8125rem] leading-5 text-[#909096] [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">{meta}</span>
    </button>
  );
}
