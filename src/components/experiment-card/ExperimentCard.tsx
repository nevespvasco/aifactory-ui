import { useEffect, useId, useRef, useState, type HTMLAttributes } from "react";
import { Tabs } from "radix-ui";
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ExperimentStatus = "running" | "paused" | "concluded";

export interface ExperimentVariant {
  /** Stable id, also used as `values` key in each metric. */
  id: string;
  /** Short badge letter, e.g. "A". */
  letter: string;
  /** Variant name, e.g. "Start free trial". */
  name: string;
  /** Bar / chart colour (any CSS colour). */
  color: string;
  /** Badge background (any CSS colour). Defaults to a neutral tile. */
  badgeBg?: string;
  /** Badge letter colour (any CSS colour). Defaults to muted text. */
  badgeFg?: string;
}

export interface ExperimentMetricFormat {
  /** Text before the number, e.g. "$". */
  prefix?: string;
  /** Text after the number, e.g. "%". */
  suffix?: string;
  /** Fraction digits shown. */
  decimals?: number;
}

export interface ExperimentMetric {
  /** Stable id used for tabs. */
  id: string;
  /** Tab label, e.g. "Conversion". */
  label: string;
  /** Number formatting of the values. */
  format?: ExperimentMetricFormat;
  /** Whether a lower value is the better outcome (e.g. bounce rate). Affects colours and the winner. */
  lowerIsBetter?: boolean;
  /** Value per variant id. */
  values: Record<string, number>;
}

/** Every UI text of the card that is not a prop of its own (`baseLabel`, `pickWinnerLabel`, `statusLabel`). */
export interface ExperimentCardLabels {
  /** Accessible name of the metric tab list. */
  metric: string;
  /** Status pill text per status; `statusLabel` still overrides it. */
  statuses: Record<ExperimentStatus, string>;
}

export interface ExperimentCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Experiment name. */
  title: string;
  /** Lifecycle state, drives the status pill colour. */
  status?: ExperimentStatus;
  /** Status pill text. Defaults to the capitalised status. */
  statusLabel?: string;
  /** Secondary text next to the status, e.g. "Day 9 of 14". */
  progressLabel?: string;
  /** Variants in display order; the first one is the baseline. */
  variants: ExperimentVariant[];
  /** Metrics shown as tabs. */
  metrics: ExperimentMetric[];
  /** Label of the baseline pill. */
  baseLabel?: string;
  /** Footer action label. Pass `null` to hide the footer. */
  pickWinnerLabel?: string | null;
  /** Controlled expanded state. */
  expanded?: boolean;
  /** Initial expanded state when uncontrolled. */
  defaultExpanded?: boolean;
  /** Called when the header toggles the card. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Controlled active metric id. */
  metric?: string;
  /** Initial metric id when uncontrolled. */
  defaultMetric?: string;
  /** Called when a metric tab is selected. */
  onMetricChange?: (metricId: string) => void;
  /** Called when the footer action is pressed, with the variant currently leading on the active metric. */
  onPickWinner?: (variantId: string, variant: ExperimentVariant) => void;
  /** Self-plays the demo: expands, then steps through each metric once (uncontrolled state only). */
  autoPlay?: boolean;
  /** Override any UI text. */
  labels?: Partial<ExperimentCardLabels>;
}

const defaultLabels: ExperimentCardLabels = {
  metric: "Metric",
  statuses: { running: "Running", paused: "Paused", concluded: "Concluded" },
};

const STATUS_STYLES: Record<ExperimentStatus, { pill: string; dot: string }> = {
  running: { pill: "bg-[#2a352f] text-[#7ac79d]", dot: "bg-[#5fc88a] animate-pulse-soft" },
  paused: { pill: "bg-warning-bg text-warning", dot: "bg-warning" },
  concluded: { pill: "bg-raised text-muted", dot: "bg-subtle" },
};

const GOOD = "bg-[#2a352f] text-[#83c4a0]";
const BAD = "bg-[#3b2726] text-[#f59d93]";
const MINUS = "−";

function formatValue(v: number, f: ExperimentMetricFormat = {}) {
  return `${f.prefix ?? ""}${v.toFixed(f.decimals ?? 1)}${f.suffix ?? ""}`;
}

function formatDelta(d: number) {
  const s = Math.abs(d).toFixed(1);
  return `${d < 0 ? MINUS : "+"}${s}%`;
}

function delta(v: number, base: number) {
  if (!base) return 0;
  return Math.round(((v - base) / base) * 1000) / 10;
}

/** Counts from the previously shown number to the new one; formatting switches immediately. */
function AnimatedValue({ value, format, reduced }: { value: number; format?: ExperimentMetricFormat; reduced: boolean }) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  useEffect(() => {
    if (reduced) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    const ctl = animate(shownRef.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        shownRef.current = v;
        setShown(v);
      },
    });
    return () => ctl.stop();
  }, [value, reduced]);
  return <span className="tabular-nums">{formatValue(shown, format)}</span>;
}

function ChartIcon({ variants, values, reduced }: { variants: ExperimentVariant[]; values: number[]; reduced: boolean }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const n = variants.length;
  const barW = 6;
  const gap = 3;
  const total = n * barW + (n - 1) * gap;
  const x0 = (36 - total) / 2;
  const bottom = 29.5;
  return (
    <svg viewBox="0 0 36 36" className="size-full" aria-hidden>
      {variants.map((v, i) => {
        const t = max === min ? 1 : (values[i] - min) / (max - min);
        const h = 8 + t * 15;
        return (
          <motion.rect
            key={v.id}
            x={x0 + i * (barW + gap)}
            width={barW}
            rx={1.5}
            fill={v.color}
            initial={false}
            animate={{ y: bottom - h, height: h }}
            transition={reduced ? { duration: 0 } : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
        );
      })}
    </svg>
  );
}

/** A/B experiment card: status pill and progress in the header, then variants compared per metric (metric tabs, bars against the baseline), and a footer action to pick the winner. */
export function ExperimentCard({
  title,
  status = "running",
  statusLabel,
  progressLabel,
  variants,
  metrics,
  baseLabel = "Base",
  pickWinnerLabel = "Pick a winner",
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  metric: metricProp,
  defaultMetric,
  onMetricChange,
  onPickWinner,
  autoPlay,
  labels: labelOverrides,
  className,
  ...props
}: ExperimentCardProps) {
  const text = { ...defaultLabels, ...labelOverrides, statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses } };
  const reduced = !!useReducedMotion();
  const bodyId = useId();
  const [expanded, setExpanded] = useControllableState<boolean>({ value: expandedProp, defaultValue: defaultExpanded, onChange: onExpandedChange });
  const [metricId, setMetric] = useControllableState<string | undefined>({
    value: metricProp,
    defaultValue: defaultMetric ?? metrics[0]?.id,
    onChange: onMetricChange && ((id) => id !== undefined && onMetricChange(id)),
  });
  const metric = metrics.find((m) => m.id === metricId) ?? metrics[0];

  // Self-playing demo: expand, then step through the metrics once. It only runs on state the app does not control.
  const expandedControlled = expandedProp !== undefined;
  const metricControlled = metricProp !== undefined;
  useEffect(() => {
    if (!autoPlay) return;
    const timers: number[] = [];
    if (!expandedControlled) timers.push(window.setTimeout(() => setExpanded(true), 520));
    if (!metricControlled)
      metrics.slice(1).forEach((m, i) => {
        timers.push(window.setTimeout(() => setMetric(m.id), 2450 + i * 2150));
      });
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay]);

  const values = variants.map((v) => metric?.values[v.id] ?? 0);
  const maxValue = Math.max(...values, 0) || 1;
  const better = (a: number, b: number) => (metric?.lowerIsBetter ? a < b : a > b);
  let winner = 0;
  values.forEach((v, i) => {
    if (better(v, values[winner])) winner = i;
  });
  const baseValue = values[0];
  const winnerDelta = delta(values[winner], baseValue);
  const isGood = (d: number) => (metric?.lowerIsBetter ? d < 0 : d > 0);
  const statusStyle = STATUS_STYLES[status];
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <div
      {...props}
      className={cn(
        "w-[21.25rem] overflow-hidden rounded-xl border border-line bg-surface text-fg shadow-card",
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2.5 px-3 py-[0.84375rem] text-left transition-colors duration-150 hover:bg-[#202022]"
      >
        <span className="size-9 shrink-0 overflow-hidden rounded-[0.5625rem] border border-line bg-[#242426]">
          <ChartIcon variants={variants} values={values} reduced={reduced} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium leading-[1.125rem]">{title}</span>
          <span className="flex items-center gap-2 text-xs leading-5">
            <span className={cn("inline-flex h-5 items-center gap-1.5 rounded-[0.3125rem] px-1.5", statusStyle.pill)}>
              <span aria-hidden className={cn("size-1.5 rounded-full", statusStyle.dot)} />
              {statusLabel ?? text.statuses[status]}
            </span>
            {progressLabel && <span className="text-muted">{progressLabel}</span>}
          </span>
        </span>
        {winner !== 0 && (
          <span
            className={cn(
              "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs tabular-nums transition-colors duration-300",
              isGood(winnerDelta) ? GOOD : BAD,
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={`${metric?.id}-${winner}`}
                className="inline-flex items-center gap-1"
                initial={reduced ? false : { opacity: 0, filter: "blur(2px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                exit={reduced ? undefined : { opacity: 0, filter: "blur(2px)" }}
                transition={{ duration: 0.3 }}
              >
                {variants[winner].letter}
                {winnerDelta < 0 ? <TrendingDown className="size-3" /> : <TrendingUp className="size-3" />}
                {formatDelta(winnerDelta)}
              </motion.span>
            </AnimatePresence>
          </span>
        )}
      </button>

      <AnimatePresence initial={false}>
        {expanded && metric && (
          <motion.div
            key="body"
            id={bodyId}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.3, ease }}
          >
            <motion.div
              className="overflow-hidden"
              initial={reduced ? false : { height: 0 }}
              animate={{ height: "auto" }}
              exit={reduced ? undefined : { height: 0 }}
              transition={{ duration: 0.22, ease }}
            >
              <Tabs.Root value={metric.id} onValueChange={setMetric}>
                <Tabs.List aria-label={text.metric} className="flex gap-1 px-3">
                  {metrics.map((m) => {
                    const active = m.id === metric.id;
                    return (
                      <Tabs.Trigger
                        key={m.id}
                        value={m.id}
                        className={cn(
                          "relative h-7 rounded-md border border-line px-2.5 text-[0.8125rem] transition-colors duration-150",
                          active ? "border-transparent text-fg" : "text-[#aeaeb0] hover:bg-raised hover:text-fg",
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId={`${bodyId}-tab`}
                            className="absolute -inset-px z-0 rounded-md bg-[#2d2d2f]"
                            transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 42 }}
                          />
                        )}
                        <span className="relative z-10">{m.label}</span>
                      </Tabs.Trigger>
                    );
                  })}
                </Tabs.List>
                <Tabs.Content value={metric.id} forceMount className="flex flex-col gap-[1.0625rem] px-3 pb-5 pt-3.5 outline-none">
                  {variants.map((v, i) => {
                    const value = values[i];
                    const d = delta(value, baseValue);
                    return (
                      <div key={v.id} className="flex flex-col gap-1.5">
                        <div className="flex h-5 items-center gap-2.5">
                          <span
                            className="flex size-[1.125rem] shrink-0 items-center justify-center rounded-[0.3125rem] text-[0.6875rem] font-medium"
                            style={{ background: v.badgeBg ?? "#252527", color: v.badgeFg ?? "#959597" }}
                          >
                            {v.letter}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[0.8125rem]">{v.name}</span>
                          <span className="text-[0.8125rem] font-medium">
                            <AnimatedValue value={value} format={metric.format} reduced={reduced} />
                          </span>
                          <span
                            className={cn(
                              "ml-0.5 inline-flex h-[1.1875rem] min-w-12 items-center justify-center rounded-[0.3125rem] px-1.5 text-[0.6875rem] tabular-nums transition-colors duration-500",
                              i === 0 ? "bg-[#2d2d2f] text-[#b8b8ba]" : isGood(d) ? GOOD : BAD,
                            )}
                          >
                            {i === 0 ? baseLabel : formatDelta(d)}
                          </span>
                        </div>
                        <div className="ml-7 h-[0.1875rem] overflow-hidden rounded-full bg-[#2e2e30]">
                          <motion.div
                            className="h-full rounded-full"
                            style={{ background: v.color }}
                            initial={reduced ? false : { width: 0 }}
                            animate={{ width: `${(value / maxValue) * 100}%` }}
                            transition={reduced ? { duration: 0 } : { duration: 0.8, ease, delay: 0 }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </Tabs.Content>
              </Tabs.Root>
            </motion.div>
            {pickWinnerLabel !== null && (
              <button
                type="button"
                onClick={() => variants[winner] && onPickWinner?.(variants[winner].id, variants[winner])}
                className="flex h-10 w-full items-center border-t border-line px-3 text-left text-xs text-muted transition-colors duration-150 hover:bg-[#202022] hover:text-fg disabled:opacity-45"
              >
                {pickWinnerLabel}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
