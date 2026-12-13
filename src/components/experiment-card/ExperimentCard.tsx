import { useEffect, useId, useRef, type HTMLAttributes, type KeyboardEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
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
  /** Accessible name of the winner list. */
  winner: string;
  /** Accessible name of the header toggle while a variant leads, e.g. "Try it free is ahead by 11.9 percent". */
  ahead: (variant: string, percent: string) => string;
  /** Accessible name of a variant row: name, formatted value and change. */
  variantRow: (name: string, value: string, change: string) => string;
  /** Change part of the baseline row's accessible name. */
  baseline: string;
  /** Change part of a row that is up against the baseline, e.g. "up 11.9 percent". */
  up: (percent: string) => string;
  /** Change part of a row that is down against the baseline, e.g. "down 4.8 percent". */
  down: (percent: string) => string;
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
  /** Controlled id of the selected variant in the winner list. Defaults to the variant leading on the active metric. */
  variant?: string;
  /** Initial selected variant id when uncontrolled. */
  defaultVariant?: string;
  /** Called when a variant row is selected. */
  onVariantChange?: (variantId: string) => void;
  /** Called when the footer action is pressed, with the variant currently leading on the active metric. */
  onPickWinner?: (variantId: string, variant: ExperimentVariant) => void;
  /** Self-plays the demo (uncontrolled state only): `"expand"` only opens the card, `true` also steps through each metric once. */
  autoPlay?: boolean | "expand";
  /** Override any UI text. */
  labels?: Partial<ExperimentCardLabels>;
}

const defaultLabels: ExperimentCardLabels = {
  metric: "Metric",
  statuses: { running: "Running", paused: "Paused", concluded: "Concluded" },
  winner: "Winner",
  ahead: (variant, percent) => `${variant} is ahead by ${percent} percent`,
  variantRow: (name, value, change) => `${name}: ${value}, ${change}`,
  baseline: "baseline",
  up: (percent) => `up ${percent} percent`,
  down: (percent) => `down ${percent} percent`,
};

const STATUS_STYLES: Record<ExperimentStatus, { pill: string; dot: string }> = {
  running: { pill: "bg-[#7dcf9f]/14 text-[#5fc88a]", dot: "" },
  paused: { pill: "bg-warning-bg text-warning", dot: "" },
  concluded: { pill: "bg-fill text-muted", dot: "" },
};

const GOOD = "bg-[#7dcf9f]/14 text-[#5fc88a]";
const BAD = "bg-[#ff6b5f]/14 text-[#ff8a7a]";
const MINUS = "−";
const EASE_QUINT = "ease-out-quint";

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

function StatusDot() {
  return (
    <svg aria-hidden viewBox="0 0 10 10" className="size-2.5 shrink-0" fill="none">
      <circle cx="5" cy="5" r="4.25" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
      <circle cx="5" cy="5" r="2" fill="currentColor" />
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
  variant: variantProp,
  defaultVariant,
  onVariantChange,
  onPickWinner,
  autoPlay,
  labels: labelOverrides,
  className,
  ...props
}: ExperimentCardProps) {
  const text = {
    ...defaultLabels,
    ...labelOverrides,
    statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses },
  };
  const reduced = !!useReducedMotion();
  const bodyId = useId();
  const tabsRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useControllableState<boolean>({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  });
  const [metricId, setMetric] = useControllableState<string | undefined>({
    value: metricProp,
    defaultValue: defaultMetric ?? metrics[0]?.id,
    onChange: onMetricChange && ((id) => id !== undefined && onMetricChange(id)),
  });
  const [pickedId, setPicked] = useControllableState<string | undefined>({
    value: variantProp,
    defaultValue: defaultVariant,
    onChange: onVariantChange && ((id) => id !== undefined && onVariantChange(id)),
  });
  const metric = metrics.find((m) => m.id === metricId) ?? metrics[0];

  const expandedControlled = expandedProp !== undefined;
  const metricControlled = metricProp !== undefined;
  useEffect(() => {
    if (!autoPlay) return;
    const timers: number[] = [];
    if (!expandedControlled) timers.push(window.setTimeout(() => setExpanded(true), 700));
    if (autoPlay === true && !metricControlled)
      metrics.slice(1).forEach((m, i) => {
        timers.push(window.setTimeout(() => setMetric(m.id), 2450 + i * 2150));
      });
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay]);

  const values = variants.map((v) => metric?.values[v.id] ?? 0);
  const maxValue = Math.max(...values, 0) || 1;
  const minValue = Math.min(...values);
  const better = (a: number, b: number) => (metric?.lowerIsBetter ? a < b : a > b);
  let winner = 0;
  values.forEach((v, i) => {
    if (better(v, values[winner])) winner = i;
  });
  const baseValue = values[0];
  const winnerDelta = delta(values[winner], baseValue);
  const isGood = (d: number) => (metric?.lowerIsBetter ? d < 0 : d > 0);
  const statusStyle = STATUS_STYLES[status];
  const statusText = statusLabel ?? text.statuses[status];
  const selected = variants.find((v) => v.id === pickedId) ?? variants[winner];
  const pct = (d: number) => Math.abs(d).toFixed(1);
  const headerName =
    winner !== 0 ? `${title}, ${statusText}, ${text.ahead(variants[winner].name, pct(winnerDelta))}` : `${title}, ${statusText}`;

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = metrics.findIndex((m) => m.id === metric?.id);
    const next = metrics[(i + step + metrics.length) % metrics.length];
    setMetric(next.id);
    tabsRef.current?.querySelector<HTMLButtonElement>(`[data-metric="${CSS.escape(next.id)}"]`)?.focus();
  };

  const reveal = cn(
    "grid grid-rows-[0fr] opacity-0 [transition:grid-template-rows_0.52s_var(--ease-out-quint),opacity_0.38s_ease_0.12s]",
    expanded && "grid-rows-[1fr] opacity-100",
  );

  return (
    <div {...props} className={cn("w-[340px] max-w-full overflow-hidden rounded-[10px] bg-surface text-fg ring-card", className)}>
      <div className="relative h-16">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={bodyId}
          aria-label={headerName}
          onClick={() => setExpanded(!expanded)}
          className="absolute inset-0 transition-colors hover:bg-fill-faint"
        />
        <div className="pointer-events-none relative flex h-full items-center gap-2.5 px-3">
          <span
            className="flex size-9 shrink-0 items-end justify-center gap-[3px] rounded-[8px] bg-white/4 pb-1.5 ring-inset-soft"
            aria-hidden
          >
            {variants.map((v, i) => {
              const t = maxValue === minValue ? 1 : (values[i] - minValue) / (maxValue - minValue);
              return (
                <span
                  key={v.id}
                  className="w-1.5 rounded-[1.5px] transition-[height] duration-[620ms] ease-out-quint"
                  style={{ height: 8.5 + t * 14.5, background: v.color }}
                />
              );
            })}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
            <span className="truncate text-[13px] font-medium leading-4 text-white">{title}</span>
            <span className="flex items-center gap-1.5 text-xs leading-5">
              <span
                className={cn(
                  "inline-flex h-5 items-center gap-[5px] rounded-[5px] pl-[5px] pr-1.5 font-medium",
                  statusStyle.pill,
                )}
              >
                <StatusDot />
                <span className="leading-[15px]">{statusText}</span>
              </span>
              {progressLabel && <span className="leading-[15px] text-muted">{progressLabel}</span>}
            </span>
          </span>
          {winner !== 0 && (
            <span
              key={metric?.id}
              className={cn(
                "inline-flex h-6 shrink-0 items-center gap-1 rounded-[6px] px-[7px] text-xs font-medium leading-[15px] tabular-nums",
                isGood(winnerDelta) ? GOOD : BAD,
                !reduced && "animate-[ui-pop_0.36s_var(--ease-out-quint)_both] [--pop-from:0.94]",
              )}
            >
              <b className="font-medium">{variants[winner].letter}</b>
              <svg
                aria-hidden
                viewBox="0 0 12 12"
                className="size-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {winnerDelta < 0 ? (
                  <path d="M2.5 3.5 6 7l1.75-1.75L10.5 8M10.5 8V5.25M10.5 8H7.75" />
                ) : (
                  <path d="M2 8.5 5.25 5.25 7 7l3-3.25M10 3.75H7.25M10 3.75v2.75" />
                )}
              </svg>
              {formatDelta(winnerDelta)}
            </span>
          )}
        </div>
      </div>

      <div id={bodyId} inert={!expanded} className={reveal}>
        <div className="min-h-0 overflow-hidden">
          {metric && (
            <>
              <div
                ref={tabsRef}
                role="radiogroup"
                aria-label={text.metric}
                onKeyDown={onTabKey}
                className="-mt-[3px] mx-[9px] flex gap-1 p-[3px]"
              >
                {metrics.map((m) => {
                  const active = m.id === metric.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-metric={m.id}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setMetric(m.id)}
                      className={cn(
                        "relative z-0 h-7 rounded-[6px] px-2.5 text-[13px] font-medium leading-4 ring-inset-soft transition-colors",
                        active ? "text-fg" : "text-fg-soft hover:bg-white/4 hover:text-fg",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId={`${bodyId}-tab`}
                          className="absolute inset-0 -z-10 rounded-[6px] bg-fill"
                          transition={reduced ? { duration: 0 } : { duration: 0.09, ease: "easeOut" }}
                        />
                      )}
                      {m.label}
                    </button>
                  );
                })}
              </div>
              <div role="radiogroup" aria-label={text.winner} className="mx-3 mb-2.5 mt-[5px] flex flex-col gap-0.5">
                {variants.map((v, i) => {
                  const value = values[i];
                  const d = delta(value, baseValue);
                  const formatted = formatValue(value, metric.format);
                  const change = i === 0 ? text.baseline : d < 0 ? text.down(pct(d)) : text.up(pct(d));
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={selected?.id === v.id}
                      aria-label={text.variantRow(v.name, formatted, change)}
                      onClick={() => setPicked(v.id)}
                      className="-mx-1.5 flex h-11 flex-col rounded-lg px-1.5 pt-[7px] text-left outline-none focus-visible:ring-2 focus-visible:ring-white/20"
                    >
                      <span className="flex h-5 w-full items-center gap-2">
                        <span
                          className="flex size-5 shrink-0 items-center justify-center rounded-[5px] text-[11px] font-medium leading-[14px]"
                          style={{
                            background: v.badgeBg ?? "rgb(255 255 255 / 0.04)",
                            color: v.badgeFg ?? "rgb(255 255 255 / 0.48)",
                          }}
                        >
                          <span>{v.letter}</span>
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] leading-4 text-fg">{v.name}</span>
                        <span className="text-[13px] font-medium leading-4 tabular-nums text-white">{formatted}</span>
                        <span
                          className={cn(
                            "inline-flex h-5 min-w-[50px] items-center justify-center rounded-[5px] px-1.5 text-[11px] font-medium leading-[14px] tabular-nums transition-colors duration-[240ms]",
                            i === 0 ? "bg-fill text-fg-soft" : isGood(d) ? GOOD : BAD,
                          )}
                        >
                          {i === 0 ? baseLabel : formatDelta(d)}
                        </span>
                      </span>
                      <span className="ml-7 mt-1.5 block h-[3px] w-[calc(100%-28px)] overflow-hidden rounded-[1.5px] bg-fill">
                        <span
                          className={cn(
                            "block h-full origin-left rounded-[1.5px] transition-transform duration-[620ms]",
                            EASE_QUINT,
                          )}
                          style={{
                            background: v.color,
                            transform: `scaleX(${value / maxValue})`,
                          }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {pickWinnerLabel !== null && (
        <div inert={!expanded} className={reveal}>
          <div className="min-h-0 overflow-hidden">
            <button
              type="button"
              onClick={() => selected && onPickWinner?.(selected.id, selected)}
              className="flex h-11 w-full items-center border-t border-white/8 px-3 text-left text-xs transition-colors hover:bg-fill-faint hover:text-fg disabled:opacity-45"
            >
              <span className="animate-[ui-in_0.28s_var(--ease-out-quint)_both] text-muted [--in-y:3px]">{pickWinnerLabel}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
