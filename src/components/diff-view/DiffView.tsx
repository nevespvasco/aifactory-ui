import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type DiffRowKind = "add" | "del" | "ctx" | "gap";

export interface DiffRow {
  /** Added, removed, unchanged, or a fold of unchanged lines (`text` says how many). */
  kind: DiffRowKind;
  /** Line number before the change. */
  oldLine?: number;
  /** Line number after the change. */
  newLine?: number;
  /** The line (or the fold's description). */
  text: string;
}

export interface DiffViewProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
> {
  /** Lines in order. */
  rows: DiffRow[];
  /** Counts shown above the lines. */
  stats?: { added: number; removed: number };
  /** Accessible name, for example "Change to src/a.ts". */
  label: string;
  /** Tallest the box gets before it scrolls. */
  maxHeight?: number | string;
  /** Called with the row index when a fold is pressed; the app then replaces it with the lines it hid. Without it folds are plain text. */
  onGapExpand?: (index: number) => void;
}

const rowTone: Record<DiffRowKind, string> = {
  add: "bg-success-bg/60 text-fg",
  del: "bg-danger-bg/60 text-fg",
  ctx: "text-fg-soft",
  gap: "bg-sunken text-subtle italic",
};
const sign: Record<DiffRowKind, string> = {
  add: "+",
  del: "−",
  ctx: " ",
  gap: "",
};

/** A unified diff: line numbers, a sign, the text, and added and removed lines tinted. */
export function DiffView({
  rows,
  stats,
  label,
  maxHeight = "18rem",
  onGapExpand,
  className,
  style,
  ...props
}: DiffViewProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "overflow-hidden rounded-lg border border-line bg-code-bg",
        className,
      )}
      {...props}
    >
      {stats && (
        <div className="flex gap-2 border-b border-line px-2.5 py-1 text-[0.6875rem] tabular-nums">
          <span className="text-success">+{stats.added}</span>
          <span className="text-danger">−{stats.removed}</span>
        </div>
      )}
      <div
        tabIndex={0}
        className="overflow-auto font-mono text-[0.75rem] leading-[1.125rem]"
        style={{ maxHeight, ...style }}
      >
        {rows.map((row, i) =>
          row.kind === "gap" && onGapExpand ? (
            <button
              key={i}
              type="button"
              onClick={() => onGapExpand(i)}
              className={cn(
                "flex w-full min-w-max cursor-pointer text-left hover:text-fg",
                rowTone.gap,
              )}
            >
              <span aria-hidden className="w-[4.75rem] shrink-0" />
              <span className="whitespace-pre pr-3">{row.text}</span>
            </button>
          ) : (
            <div key={i} className={cn("flex min-w-max", rowTone[row.kind])}>
              <span
                aria-hidden
                className="w-9 shrink-0 select-none px-1 text-right text-subtle"
              >
                {row.oldLine ?? ""}
              </span>
              <span
                aria-hidden
                className="w-9 shrink-0 select-none px-1 text-right text-subtle"
              >
                {row.newLine ?? ""}
              </span>
              <span
                aria-hidden
                className="w-4 shrink-0 select-none text-center"
              >
                {sign[row.kind]}
              </span>
              <span className="whitespace-pre pr-3">{row.text}</span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
