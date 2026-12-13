import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface BreakdownItem {
  /** Stable id, used as the key in each range's `values`. */
  id: string;
  /** Row label. */
  label: string;
  /** Colour of the bar segment and the row swatch. */
  color: string;
}

export interface BreakdownRange {
  /** Stable id. */
  id: string;
  /** Segmented-control label, e.g. "7d". */
  label: string;
  /** Change versus the previous period, in percent. Negative values render in red. */
  delta?: number;
  /** Value per item id. */
  values: Record<string, number>;
}

/** Every piece of UI text, so the card can be translated. */
export interface CompactBreakdownLabels {
  /** Accessible name of the range control. */
  range: string;
  /** Screen-reader text of a negative delta. */
  down: string;
  /** Screen-reader text of a positive delta. */
  up: string;
  /** Caption under the total (the `totalLabel` prop wins when set). */
  total: string;
  /** Footer prefix (the `footerLabel` prop wins when set). */
  largest: string;
  /** Screen-reader summary. Placeholders: `{label}`, `{total}`, `{direction}`, `{delta}`. */
  summary: string;
  /** Screen-reader summary when the range has no delta. Placeholders: `{label}`, `{total}`. */
  summaryPlain: string;
}

const defaultLabels: CompactBreakdownLabels = {
  range: "Period",
  down: "down",
  up: "up",
  total: "Total",
  largest: "Largest",
  summary: "{label}: {total}, {direction} {delta}% against the previous period",
  summaryPlain: "{label}: {total}",
};

export interface CompactBreakdownProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title: string;
  /** Caption under the total. */
  totalLabel?: string;
  /** Items in bar order. Rows are sorted by value. */
  items: BreakdownItem[];
  /** Selectable ranges. */
  ranges: BreakdownRange[];
  /** Controlled selected range id. */
  value?: string;
  /** Initial range id when uncontrolled. Defaults to the first range. */
  defaultValue?: string;
  /** Called when the user picks a range. */
  onValueChange?: (id: string) => void;
  /** Formats values and the total. Replaces `currency` and `locale`. */
  formatValue?: (value: number) => string;
  /** Currency prefix of the default formatter. */
  currency?: string;
  /** Locale of the default formatter's digit grouping. */
  locale?: string;
  /** Override any UI text. */
  labels?: Partial<CompactBreakdownLabels>;
  /** Footer prefix. The largest item's label follows it. */
  footerLabel?: string;
  /** Duration of the number / bar tween in ms. */
  duration?: number;
  /** Disables the range control. */
  disabled?: boolean;
}

const EMPTY_RANGE: BreakdownRange = { id: "", label: "", values: {} };
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Tweens a record of numbers towards `target` whenever it changes. */
function useTweenedValues(target: Record<string, number>, duration: number, animate: boolean) {
  const [current, setCurrent] = useState<Record<string, number>>(() =>
    animate ? Object.fromEntries(Object.keys(target).map((k) => [k, 0])) : target,
  );
  const currentRef = useRef(current);
  currentRef.current = current;
  useEffect(() => {
    if (!animate) {
      setCurrent(target);
      return;
    }
    const from = currentRef.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const e = easeOut(p);
      setCurrent(Object.fromEntries(Object.keys(target).map((k) => [k, (from[k] ?? 0) + (target[k] - (from[k] ?? 0)) * e])));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, animate]);
  return current;
}

/** Position and size of the selected button, for the sliding indicator. */
function useIndicator(selected: string | undefined, count: number) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = rootRef.current?.querySelector<HTMLElement>('[data-state="on"]');
    if (el) setBox({ x: el.offsetLeft, w: el.offsetWidth });
  }, [selected, count]);
  return { rootRef, box };
}

/** Compact card: a total, a stacked share bar and a ranked list, switchable between ranges. */
export function CompactBreakdown({
  title,
  totalLabel,
  items,
  ranges,
  value,
  defaultValue,
  onValueChange,
  formatValue: formatProp,
  // api-audit-ignore format default of the explicit `currency` prop; apps override it with `currency`, `locale` or `formatValue`.
  currency = "$",
  locale = "en",
  labels: labelOverrides,
  footerLabel,
  duration = 880,
  disabled,
  className,
  ...rest
}: CompactBreakdownProps) {
  const reduce = useReducedMotion();
  const t = { ...defaultLabels, ...labelOverrides };
  const formatValue = formatProp ?? ((v: number) => currency + Math.round(v).toLocaleString(locale));
  const [selected, setSelected] = useControllableState<string | undefined>({
    value,
    defaultValue: defaultValue ?? ranges[0]?.id,
    onChange: (id) => id !== undefined && onValueChange?.(id),
  });
  const range = ranges.find((r) => r.id === selected) ?? ranges[0] ?? EMPTY_RANGE;
  const values = useTweenedValues(range.values, duration, !reduce);

  const total = items.reduce((s, it) => s + (values[it.id] ?? 0), 0);
  const sorted = [...items].sort((a, b) => (range.values[b.id] ?? 0) - (range.values[a.id] ?? 0));
  const down = (range.delta ?? 0) < 0;
  const { rootRef, box } = useIndicator(range.id, ranges.length);
  const totalText = formatValue(items.reduce((s, it) => s + (range.values[it.id] ?? 0), 0));
  const summary = (range.delta === undefined ? t.summaryPlain : t.summary)
    .replace("{label}", totalLabel ?? t.total)
    .replace("{total}", totalText)
    .replace("{direction}", down ? t.down : t.up)
    .replace("{delta}", Math.abs(range.delta ?? 0).toFixed(1));

  return (
    <section {...rest} className={cn("w-[22.5rem] max-w-full rounded-[10px] bg-surface ring-card", className)}>
      <div className="px-4 pb-[0.625rem] pt-4">
        <header className="flex h-7 items-center justify-between">
          <h3 className="m-0 text-[0.9375rem] font-medium leading-tight text-white">{title}</h3>
          <ToggleGroup.Root
            ref={rootRef}
            type="single"
            value={selected}
            disabled={disabled}
            aria-label={t.range}
            onValueChange={(v) => {
              if (!v) return;
              setSelected(v);
            }}
            className="relative flex gap-1"
          >
            {box && (
              <span
                aria-hidden
                className="absolute left-0 top-0 h-full rounded-[6px] bg-fill transition-[transform,width] duration-200 ease-[cubic-bezier(0.25,0.9,0.3,1)]"
                style={{ width: box.w, transform: `translateX(${box.x}px)` }}
              />
            )}
            {ranges.map((r) => (
              <ToggleGroup.Item
                key={r.id}
                value={r.id}
                className={cn(
                  "relative h-7 rounded-[6px] px-2.5 text-[0.8125rem] font-medium text-fg-soft ring-inset-soft transition-[background-color,color] duration-90",
                  "data-[state=off]:hover:bg-white/4 data-[state=on]:text-fg",
                  "disabled:pointer-events-none disabled:opacity-45",
                )}
              >
                {r.label}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        </header>

        <div className="mt-[0.9375rem] flex items-center gap-2">
          <span className="text-[1.5rem] font-medium leading-[29px] tracking-[-0.5px] text-white tabular-nums">{totalText}</span>
          {range.delta !== undefined && (
            <span
              key={range.id}
              aria-hidden
              className={cn(
                "inline-flex h-5 animate-[ui-pop_0.38s_cubic-bezier(0.22,1,0.36,1)_both] items-center gap-0.5 rounded-[5px] pl-1 pr-1.5 text-[0.75rem] font-medium tabular-nums [--pop-from:0.85]",
                down ? "bg-[#ff6b5f]/14 text-[#ff6b5f]" : "bg-[#7dcf9f]/14 text-[#5fc88a]",
              )}
            >
              {down ? <ArrowDown className="size-3" strokeWidth={2} /> : <ArrowUp className="size-3" strokeWidth={2} />}
              {Math.abs(range.delta).toFixed(1)}%
            </span>
          )}
        </div>
        <p className="m-0 mt-0.5 animate-[ui-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] text-[0.75rem] leading-4 text-muted [--in-blur:2px]">
          {totalLabel ?? t.total}
        </p>
        <p className="sr-only text-[13px]">{summary}</p>

        <div aria-hidden className="mt-4 flex h-[0.375rem] gap-[0.125rem]">
          {items.map((it, i) => (
            <span
              key={it.id}
              className={cn("h-full min-w-[0.125rem]", i === 0 ? "rounded-[3px]" : "rounded-[1.5px]")}
              style={{ background: it.color, flexGrow: Math.max(values[it.id] ?? 0, 0.0001), flexBasis: 0 }}
            />
          ))}
        </div>

        <ul className="m-0 mt-[0.625rem] list-none p-0">
          {sorted.map((it) => {
            const v = values[it.id] ?? 0;
            return (
              <motion.li
                key={it.id}
                layout={reduce ? false : "position"}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-8 items-center text-[0.8125rem]"
              >
                <span aria-hidden className="mr-[0.625rem] size-2 rounded-[0.125rem]" style={{ background: it.color }} />
                <span className="flex-1 truncate text-fg">{it.label}</span>
                <span className="font-medium text-fg tabular-nums">{formatValue(v)}</span>
                <span className="w-[2.75rem] text-right text-[0.75rem] text-muted tabular-nums">{total ? Math.round((v / total) * 100) : 0}%</span>
              </motion.li>
            );
          })}
        </ul>
      </div>
      <footer className="flex h-10 items-center border-t border-white/8 px-4 text-[0.75rem] text-muted">
        <span key={range.id} className="animate-[ui-in_0.32s_cubic-bezier(0.22,1,0.36,1)_both] [--in-blur:2px]">
          {footerLabel ?? t.largest}:&nbsp;<b className="font-medium text-fg">{sorted[0]?.label}</b>
        </span>
      </footer>
    </section>
  );
}
