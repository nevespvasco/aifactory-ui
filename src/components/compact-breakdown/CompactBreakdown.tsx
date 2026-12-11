import { useEffect, useRef, useState, type HTMLAttributes } from "react";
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
}

const defaultLabels: CompactBreakdownLabels = { range: "Range", down: "down", up: "up", total: "Total", largest: "Largest" };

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
  duration = 1000,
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

  return (
    <section {...rest} className={cn("w-[22.5rem] max-w-full rounded-xl border border-line bg-[#1c1c1e]", className)}>
      <div className="px-4 pb-[0.625rem] pt-4">
        <header className="flex h-7 items-center justify-between">
          <h3 className="m-0 text-[0.875rem] font-medium text-fg">{title}</h3>
          <ToggleGroup.Root
            type="single"
            value={selected}
            disabled={disabled}
            aria-label={t.range}
            onValueChange={(v) => {
              if (!v) return;
              setSelected(v);
            }}
            className="flex gap-1"
          >
            {ranges.map((r) => (
              <ToggleGroup.Item
                key={r.id}
                value={r.id}
                className={cn(
                  "h-7 rounded-md border border-line px-[0.5625rem] text-[0.8125rem] text-muted transition-colors duration-150",
                  "hover:bg-raised hover:text-fg data-[state=on]:bg-[#2e2e30] data-[state=on]:text-fg",
                  "disabled:pointer-events-none disabled:opacity-45",
                )}
              >
                {r.label}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        </header>

        <div className="mt-[0.875rem] flex items-center gap-2">
          <span className="text-[1.5625rem] font-semibold leading-8 tracking-[-0.01em] text-fg tabular-nums">{formatValue(total)}</span>
          {range.delta !== undefined && (
            <span
              className={cn(
                "inline-flex h-5 items-center gap-0.5 rounded-sm px-[0.3125rem] text-[0.75rem] font-medium tabular-nums transition-colors duration-300",
                down ? "bg-[#3a2325] text-[#f0706b]" : "bg-[#27362e] text-[#6fcf97]",
              )}
            >
              {down ? <ArrowDown aria-hidden className="size-3" strokeWidth={2} /> : <ArrowUp aria-hidden className="size-3" strokeWidth={2} />}
              <span className="sr-only">{down ? t.down : t.up}</span>
              {Math.abs(range.delta).toFixed(1)}%
            </span>
          )}
        </div>
        <p className="m-0 text-[0.75rem] leading-4 text-subtle">{totalLabel ?? t.total}</p>

        <div className="mt-[1rem] flex h-[0.375rem] gap-[0.125rem]" role="img" aria-label={sorted.map((it) => `${it.label} ${Math.round(((range.values[it.id] ?? 0) / (Object.values(range.values).reduce((a, b) => a + b, 0) || 1)) * 100)}%`).join(", ")}>
          {items.map((it) => (
            <span
              key={it.id}
              className="h-full min-w-[0.125rem] rounded-full"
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
                transition={{ type: "spring", stiffness: 260, damping: 30 }}
                className="flex h-8 items-center text-[0.8125rem]"
              >
                <span aria-hidden className="mr-[0.625rem] size-2 rounded-[0.125rem]" style={{ background: it.color }} />
                <span className="flex-1 truncate text-[#dcdcde]">{it.label}</span>
                <span className="font-medium text-fg tabular-nums">{formatValue(v)}</span>
                <span className="w-[2.75rem] text-right text-[0.75rem] text-subtle tabular-nums">{total ? Math.round((v / total) * 100) : 0}%</span>
              </motion.li>
            );
          })}
        </ul>
      </div>
      <footer className="flex h-10 items-center border-t border-line px-4 text-[0.75rem] text-subtle">
        {footerLabel ?? t.largest}:&nbsp;<span className="font-medium text-fg">{sorted[0]?.label}</span>
      </footer>
    </section>
  );
}
