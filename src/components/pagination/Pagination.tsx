import { useMemo } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type PaginationItem = number | "ellipsis-start" | "ellipsis-end";

/** Builds the visible page list, e.g. `1 2 3 4 5 … 52`. */
export function getPaginationItems(page: number, pageCount: number, siblings = 1): PaginationItem[] {
  const window = siblings * 2 + 3; // current + siblings + first/last neighbours
  if (pageCount <= window + 2) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const left = Math.max(page - siblings, 1);
  const right = Math.min(page + siblings, pageCount);
  const showStart = left > 3;
  const showEnd = right < pageCount - 2;
  const edge = window; // pages shown when only one side is collapsed
  if (!showStart && showEnd) return [...range(1, edge), "ellipsis-end", pageCount];
  if (showStart && !showEnd) return [1, "ellipsis-start", ...range(pageCount - edge + 1, pageCount)];
  return [1, "ellipsis-start", ...range(left, right), "ellipsis-end", pageCount];
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export interface PaginationProps {
  /** Current page, 1-based. */
  page: number;
  /** Called with the new page. */
  onPageChange?: (page: number) => void;
  /** Total number of items across all pages. */
  total: number;
  /** Items per page. */
  pageSize: number;
  /** Options for the rows-per-page select. Omit or pass an empty array to hide it. */
  pageSizeOptions?: number[];
  /** Called with the new page size. */
  onPageSizeChange?: (size: number) => void;
  /** Label before the page-size select. */
  pageSizeLabel?: string;
  /** Pages shown on each side of the current one. */
  siblings?: number;
  /** Disables every control. */
  disabled?: boolean;
  className?: string;
}

const fmt = (n: number) => n.toLocaleString("en-US");

const pageBtn =
  "inline-flex h-7 w-8 items-center justify-center rounded-md px-1 text-[0.8125rem] tabular-nums " +
  "transition-colors duration-150 ease-out-quint disabled:pointer-events-none disabled:opacity-45";

/** Table footer: rows-per-page select, range summary and numbered page buttons. */
export function Pagination({
  page,
  onPageChange,
  total,
  pageSize,
  pageSizeOptions = [10, 25, 50, 100],
  onPageSizeChange,
  pageSizeLabel = "Rows per page",
  siblings = 1,
  disabled,
  className,
}: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), pageCount);
  const items = useMemo(() => getPaginationItems(current, pageCount, siblings), [current, pageCount, siblings]);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  const go = (p: number) => p !== current && p >= 1 && p <= pageCount && onPageChange?.(p);
  const options = pageSizeOptions.includes(pageSize) ? pageSizeOptions : [...pageSizeOptions, pageSize].sort((a, b) => a - b);

  return (
    <nav aria-label="Pagination" className={cn("flex h-12 items-center gap-4 pl-4 pr-2.5 text-[0.8125rem] text-muted", className)}>
      {pageSizeOptions.length > 0 && (
        <label className="flex items-center gap-2">
          <span>{pageSizeLabel}</span>
          <span className="relative">
            <select
              value={pageSize}
              disabled={disabled}
              onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
              className="h-7 w-[3.875rem] cursor-pointer appearance-none rounded-md border border-line-strong bg-sunken pl-2.5 pr-6 text-[0.8125rem] text-fg transition-colors duration-150 hover:bg-surface disabled:opacity-45"
            >
              {options.map((o) => (
                <option key={o} value={o} className="bg-overlay">
                  {o}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
          </span>
        </label>
      )}
      <span aria-live="polite" className="tabular-nums">
        {fmt(from)}–{fmt(to)} <span className="text-subtle">of</span> {fmt(total)}
      </span>
      <div className="ml-auto flex items-center">
        <button
          type="button"
          aria-label="Previous page"
          disabled={disabled || current <= 1}
          onClick={() => go(current - 1)}
          className={cn(pageBtn, "text-subtle hover:bg-raised hover:text-fg")}
        >
          <ChevronLeft className="size-3.5" />
        </button>
        {items.map((it) =>
          typeof it === "number" ? (
            <button
              key={it}
              type="button"
              disabled={disabled}
              aria-label={`Page ${it}`}
              aria-current={it === current ? "page" : undefined}
              onClick={() => go(it)}
              className={cn(pageBtn, it === current ? "bg-raised text-fg" : "text-muted hover:bg-raised hover:text-fg")}
            >
              {it}
            </button>
          ) : (
            <span key={it} aria-hidden className="inline-flex h-7 min-w-5 items-center justify-center text-[0.8125rem] text-subtle">
              …
            </span>
          ),
        )}
        <button
          type="button"
          aria-label="Next page"
          disabled={disabled || current >= pageCount}
          onClick={() => go(current + 1)}
          className={cn(pageBtn, "text-subtle hover:bg-raised hover:text-fg")}
        >
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </nav>
  );
}
