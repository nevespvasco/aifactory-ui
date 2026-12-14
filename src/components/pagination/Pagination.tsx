import { useEffect, useMemo, useRef, type HTMLAttributes } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

// api-audit-ignore format the default `locale` is the original "en-US" so the look does not change; apps pass `locale` or `formatNumber`.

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

/** Every piece of UI text, so the footer can be translated. */
export interface PaginationLabels {
  /** Accessible name of the nav landmark. */
  pagination: string;
  /** Label before the page-size select (overridden by `pageSizeLabel`). */
  rowsPerPage: string;
  /** The "of" in "1–25 of 1,284". */
  of: string;
  previousPage: string;
  nextPage: string;
  /** Accessible name of a numbered page button. */
  page: (page: number) => string;
}

export interface PaginationProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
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
  /** Label before the page-size select; wins over `labels.rowsPerPage`. */
  pageSizeLabel?: string;
  /** Pages shown on each side of the current one. */
  siblings?: number;
  /** Disables every control. */
  disabled?: boolean;
  /** BCP 47 locale used to format the range summary. Defaults to `en-US`. */
  locale?: string;
  /** Formats a number in the range summary; wins over `locale`. */
  formatNumber?: (n: number) => string;
  /** Override any UI text. */
  labels?: Partial<PaginationLabels>;
  className?: string;
}

const defaultLabels: PaginationLabels = {
  pagination: "",
  rowsPerPage: "Rows per page",
  of: "of",
  previousPage: "Previous page",
  nextPage: "Next page",
  page: (n) => `Page ${n}`,
};

const pageBtn =
  "inline-flex h-7 min-w-[30.5px] items-center justify-center rounded-[6px] px-[7px] text-[0.8125rem] tabular-nums " +
  "transition-[color,background-color] duration-[120ms] ease aria-disabled:opacity-40 " +
  "hover:bg-white/6 hover:text-fg aria-disabled:hover:bg-transparent aria-disabled:hover:text-subtle disabled:pointer-events-none disabled:opacity-40";
const arrowBtn = cn(pageBtn, "min-w-7 px-0 text-subtle");

/** Table footer: rows-per-page select, range summary and numbered page buttons. */
export function Pagination({
  page,
  onPageChange,
  total,
  pageSize,
  pageSizeOptions = [10, 25, 50, 100],
  onPageSizeChange,
  pageSizeLabel,
  siblings = 1,
  disabled,
  locale = "en-US",
  formatNumber,
  labels,
  className,
  ...rest
}: PaginationProps) {
  const t = { ...defaultLabels, ...labels };
  const fmt = formatNumber ?? ((n: number) => n.toLocaleString(locale));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), pageCount);
  const items = useMemo(() => getPaginationItems(current, pageCount, siblings), [current, pageCount, siblings]);
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  const go = (p: number) => p !== current && p >= 1 && p <= pageCount && onPageChange?.(p);
  const listRef = useRef<HTMLUListElement>(null);
  const refocus = useRef<number | null>(null);
  useEffect(() => {
    const p = refocus.current;
    refocus.current = null;
    const list = listRef.current;
    if (p !== current || !list || !list.contains(document.activeElement)) return;
    list.querySelector<HTMLButtonElement>(`[data-page="${p}"]`)?.focus();
  }, [current]);
  const options = pageSizeOptions.includes(pageSize) ? pageSizeOptions : [...pageSizeOptions, pageSize].sort((a, b) => a - b);

  return (
    <nav {...rest} aria-label={rest["aria-label"] ?? (t.pagination || undefined)} className={cn("flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2 pl-4 pr-3 text-[0.8125rem] text-subtle", className)}>
      {pageSizeOptions.length > 0 && (
        <label className="flex items-center gap-2">
          <span>{pageSizeLabel ?? t.rowsPerPage}</span>
          <span className="relative">
            <select
              value={pageSize}
              disabled={disabled}
              onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
              className="h-7 w-[3.875rem] cursor-pointer appearance-none rounded-[6px] bg-[#1b1b1e] light:bg-[#fff] pl-2.5 pr-6 text-[0.8125rem] text-fg ring-card transition-shadow hover:shadow-[0_0_0_0.5px_rgba(255,255,255,0.1),0_0_0_0.5px_rgba(255,255,255,0.16)] disabled:opacity-45"
            >
              {options.map((o) => (
                <option key={o} value={o} className="bg-overlay">
                  {o}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 size-3 -translate-y-1/2 text-subtle" />
          </span>
        </label>
      )}
      <span aria-live="polite" className="tabular-nums text-fg-soft">
        {fmt(from)}–{fmt(to)} <span className="text-subtle">{t.of}</span> {fmt(total)}
      </span>
      <ul ref={listRef} className="ml-auto flex items-center gap-0.5">
        <li className="flex">
          <button
            type="button"
            aria-label={t.previousPage}
            disabled={disabled}
            aria-disabled={current <= 1 || undefined}
            onClick={() => {
              refocus.current = null;
              go(current - 1);
            }}
            className={arrowBtn}
          >
            <ChevronLeft className="size-3.5" />
          </button>
        </li>
        {items.map((it, i) =>
          typeof it === "number" ? (
            <li key={i} className="flex">
              <button
                type="button"
                data-page={it}
                disabled={disabled}
                aria-label={t.page(it)}
                aria-current={it === current ? "page" : undefined}
                onClick={() => {
                  refocus.current = it;
                  go(it);
                }}
                className={cn(pageBtn, it === current ? "bg-white/9 font-medium text-fg hover:bg-white/9 light:bg-white/6 light:hover:bg-white/6" : "text-fg-soft")}
              >
                {it}
              </button>
            </li>
          ) : (
            <li key={i} aria-hidden className="inline-flex h-7 min-w-5 items-center text-[0.8125rem] text-white/50 light:text-black/60">
              …
            </li>
          ),
        )}
        <li className="flex">
          <button
            type="button"
            aria-label={t.nextPage}
            disabled={disabled}
            aria-disabled={current >= pageCount || undefined}
            onClick={() => {
              refocus.current = null;
              go(current + 1);
            }}
            className={arrowBtn}
          >
            <ChevronRight className="size-3.5" />
          </button>
        </li>
      </ul>
    </nav>
  );
}
