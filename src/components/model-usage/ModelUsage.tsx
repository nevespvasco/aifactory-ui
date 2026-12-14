import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ModelUsageVendor {
  /** Stable id. */
  id: string;
  /** Vendor name under the bar. */
  name: string;
  /** Vendor mark. */
  icon?: ReactNode;
  /** Bar colour (any CSS colour). Upper segments are tints of it. */
  color: string;
}

export interface ModelUsageBreakdownRow {
  /** Model name. */
  label: string;
  /** Share of the vendor's total, 0-100. */
  share: number;
  /** Formatted amount. */
  value: string;
}

export interface ModelUsageSeries {
  /** Formatted total shown above the bar. */
  label: string;
  /** Stacked values, bottom first (e.g. one per model tier). */
  segments: number[];
  /** Optional names for the segments, used in the tooltip. */
  segmentLabels?: string[];
  /** Rows of the tooltip, one per segment (bottom first). Defaults to the segments and their labels. */
  breakdown?: ModelUsageBreakdownRow[];
}

export interface ModelUsageView {
  /** Stable id. */
  id: string;
  /** Segment label, e.g. "Tokens". */
  label: string;
  /** Formatted grand total. */
  total: string;
  /** Change badge, e.g. "+38% since last week". */
  delta?: string;
  /** Whether the change is good or bad news. */
  deltaTone?: "positive" | "negative";
  /** Top of the y axis. */
  max: number;
  /** Y axis ticks. */
  ticks: { value: number; label: string }[];
  /** Series per vendor id. */
  series: Record<string, ModelUsageSeries>;
}

export interface ModelUsageTask {
  /** Stable id. */
  id: string;
  /** Task name. */
  label: string;
  /** Small icon. */
  icon?: ReactNode;
  /** Accent colour. */
  color: string;
  /** Share of all work, 0–100. */
  share: number;
  /**
   * Shares that replace `share`, by key: `"viewId:vendorId"`, `"vendorId"` (one vendor, any view) or `"viewId"` (all
   * vendors in that view), in that order of precedence.
   */
  shares?: Record<string, number>;
  /** Formatted amounts read out next to the share, by the same keys as `shares`. */
  values?: Record<string, string>;
}

/** Every piece of UI text, so the chart can be translated. The tasks heading is `tasksTitle`. */
export interface ModelUsageLabels {
  /** Accessible name of the card; `period` is the period caption. */
  usage: (period: string) => string;
  /** Accessible name of the measure switch. */
  measure: string;
  /** Accessible name of the bars; `view` is the label of the selected measure. */
  chart: (view: string) => string;
  /** Accessible name of one vendor's bar; `value` is the series label (`"0"` when the vendor has no series). */
  vendor: (name: string, value: string) => string;
  /** Last row of a vendor's tooltip. */
  total: string;
  /** Heading of the task mix while a vendor is highlighted, before the vendor. */
  tasks: string;
  /** Shown instead of the chart when there are no views. */
  empty: string;
}

export interface ModelUsageProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Period caption before the total. */
  period: string;
  /** Vendors, left to right. */
  vendors: ModelUsageVendor[];
  /** Switchable measures. */
  views: ModelUsageView[];
  /** Selected view id (controlled). */
  view?: string;
  /** Initially selected view id when uncontrolled. Defaults to the first view. */
  defaultView?: string;
  /** Called when the view changes. */
  onViewChange?: (id: string) => void;
  /** Id of the vendor kept highlighted by a click (controlled); `null` for none. */
  vendor?: string | null;
  /** Vendor highlighted on mount (uncontrolled). */
  defaultVendor?: string | null;
  /** Called when a vendor is selected or deselected. */
  onVendorChange?: (id: string | null) => void;
  /** Heading of the task breakdown. */
  tasksTitle?: string;
  /** Task mix across all vendors. */
  tasks?: ModelUsageTask[];
  /** Override any UI text. */
  labels?: Partial<ModelUsageLabels>;
}

const defaultLabels: ModelUsageLabels = {
  usage: (period) => `Model usage, ${period}`,
  measure: "Measure",
  chart: (view) => `${view} per company`,
  vendor: (name, value) => `${name}: ${value}`,
  total: "Total",
  tasks: "Tasks",
  empty: "No usage data",
};

const PLOT_H = 200;
const TINTS = [1, 0.5, 0.26];
const SLIDE = "0.76s cubic-bezier(0.65, 0, 0.35, 1)";
const tint = (color: string, i: number) => `color-mix(in srgb, ${color} ${(TINTS[i] ?? 0.2) * 100}%, var(--color-surface))`;
const pick = <T,>(rec: Record<string, T> | undefined, keys: string[]) => {
  for (const k of keys) if (rec && k in rec) return rec[k];
  return undefined;
};

/** A value that slides up and out when it changes while the new one rolls in from below. */
function Roll({ value, className }: { value: string; className?: string }) {
  const last = useRef(value);
  const [leaving, setLeaving] = useState<{ id: number; value: string } | null>(null);
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    if (last.current === value) return;
    const id = Date.now();
    setLeaving({ id, value: last.current });
    setAnimate(true);
    last.current = value;
    const timer = setTimeout(() => setLeaving((l) => (l?.id === id ? null : l)), 560);
    return () => clearTimeout(timer);
  }, [value]);
  return (
    <span className={cn("relative inline-block", className)}>
      <span
        key={value}
        className={cn("inline-block", animate && "animate-[ui-model-usage-roll-in_0.52s_cubic-bezier(0.65,0,0.35,1)_both] motion-reduce:animate-none")}
      >
        {value}
      </span>
      {leaving && (
        <span
          aria-hidden
          key={leaving.id}
          className="pointer-events-none absolute left-0 top-0 whitespace-nowrap animate-[ui-model-usage-roll-out_0.52s_cubic-bezier(0.65,0,0.35,1)_both] motion-reduce:animate-none"
        >
          {leaving.value}
        </span>
      )}
    </span>
  );
}

const splitDelta = (delta: string) => {
  const m = /^([+\-−]?)\s*(\d[\d.,]*%?)(.*)$/.exec(delta);
  if (!m) return { sign: "", num: "", rest: delta };
  const minus = m[1] === "-" || m[1] === "−";
  return { sign: minus ? "" : m[1], num: minus ? `${m[1]}${m[2]}` : m[2], rest: m[3] };
};

/** Weekly model usage: stacked bars per vendor with a switchable measure and a task-mix breakdown. */
export function ModelUsage({
  period,
  vendors,
  views,
  view: viewProp,
  defaultView,
  onViewChange,
  vendor: vendorProp,
  defaultVendor = null,
  onVendorChange,
  tasksTitle = "Tasks across all models",
  tasks = [],
  labels: labelOverrides,
  className,
  ...rest
}: ModelUsageProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [viewId, setViewId] = useControllableState<string | undefined>({
    value: viewProp,
    defaultValue: defaultView ?? views[0]?.id,
    onChange: (id) => id !== undefined && onViewChange?.(id),
  });
  const [selected, setSelected] = useControllableState<string | null>({
    value: vendorProp,
    defaultValue: defaultVendor,
    onChange: onVendorChange,
  });
  const view = views.find((v) => v.id === viewId) ?? views[0];
  const [hover, setHover] = useState<string | null>(null);
  const activeId = hover ?? selected;
  const active = vendors.find((v) => v.id === activeId);

  const shell = cn("@container w-[35rem] max-w-full rounded-xl bg-surface ring-card-soft", className);
  if (!view) {
    return (
      <section {...rest} className={shell} aria-label={t.usage(period)}>
        <p className="flex h-[3.875rem] items-center px-5 text-[13px] text-muted">{t.empty}</p>
      </section>
    );
  }

  const delta = view.delta ? splitDelta(view.delta) : null;
  const taskKeys = active ? [`${view.id}:${active.id}`, active.id] : [view.id];

  return (
    <section {...rest} className={cn(shell, "pb-3.5 pt-[18px] text-[13px] tabular-nums")} aria-label={t.usage(period)}>
      <header className="flex min-h-[26px] items-center gap-2 px-5 @max-[32rem]:flex-wrap @max-[32rem]:pb-2">
        <p className="text-[13px] leading-5 text-white/62">{period}</p>
        <Roll value={view.total} className="text-[13px] font-medium leading-5 text-white" />
        {view.delta && (
          <span
            className={cn(
              "inline-flex h-[22px] items-center whitespace-pre rounded-[6px] px-1.5 text-[13px] leading-5",
              view.deltaTone === "negative" ? "bg-[#f04438]/16 text-[#ff7a6b]" : "bg-[#5fc88a]/14 text-[#5fd08f]",
            )}
          >
            {delta?.sign}
            {delta?.num ? <Roll value={delta.num} className="min-w-[29.5px]" /> : null}
            {delta?.rest}
          </span>
        )}
        <ToggleGroup.Root
          type="single"
          value={viewId}
          onValueChange={(v) => {
            if (!v) return;
            setViewId(v);
          }}
          aria-label={t.measure}
          className="ml-auto flex gap-0.5"
        >
          {views.map((v) => (
            <ToggleGroup.Item
              key={v.id}
              value={v.id}
              className="h-[26px] rounded-[6px] px-2.5 text-[13px] leading-5 text-white/62 transition-[color] duration-[160ms] data-[state=off]:hover:text-fg data-[state=on]:bg-white/10 data-[state=on]:text-white"
            >
              {v.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </header>

      <div className="relative mb-[17px] ml-16 mr-5 mt-[30px] @max-[32rem]:ml-12">
        <style href="ui-model-usage-rise" precedence="default">
          {
            "@keyframes ui-model-usage-rise{from{clip-path:inset(100% 0 0)}to{clip-path:inset(0% 0 0)}}" +
            "@keyframes ui-model-usage-roll-in{from{opacity:0;transform:translateY(var(--roll-y,14px));filter:blur(2px)}to{opacity:1;transform:none;filter:none}}" +
            "@keyframes ui-model-usage-roll-out{to{opacity:0;transform:translateY(calc(var(--roll-y,14px) * -1));filter:blur(2px)}}" +
            "@keyframes ui-model-usage-tip-fade{from{opacity:0}}" +
            "@keyframes ui-model-usage-tip-right{from{transform:translate(40px,-10px)}to{transform:translate(44px,-50%)}}" +
            "@keyframes ui-model-usage-tip-left{from{transform:translate(40px,-10px)}to{transform:translate(calc(-100% - 44px),-50%)}}"
          }
        </style>
        <div className="relative" style={{ height: PLOT_H }}>
          {view.ticks.map((tick, ti) => {
            const top = PLOT_H - (tick.value / view.max) * PLOT_H - 1;
            return (
              <div key={ti} aria-hidden>
                <span className="absolute inset-x-0 h-px border-t border-white/8" style={{ top }} />
                <span
                  className="absolute right-[calc(100%+10px)] whitespace-nowrap text-right text-xs leading-[18px] text-white/50 light:text-black/60"
                  style={{ top: top - 8 }}
                >
                  <Roll value={tick.label} className="[--roll-y:12.6px]" />
                </span>
              </div>
            );
          })}
          <div role="group" aria-label={t.chart(view.label)} className="absolute inset-0 flex gap-3 px-2">
            {vendors.map((vendor, vi) => {
              const s = view.series[vendor.id];
              const total = s ? s.segments.reduce((a, b) => a + b, 0) : 0;
              const height = (total / view.max) * PLOT_H;
              const on = activeId === vendor.id;
              const dim = !!hover && !on;
              let offset = 0;
              const rows =
                s?.breakdown ??
                s?.segments.map((v, i) => ({
                  label: s.segmentLabels?.[i] ?? `${i + 1}`,
                  share: total ? Math.round((v / total) * 100) : 0,
                  value: String(v),
                })) ??
                [];
              return (
                <div key={vendor.id} className="relative min-w-0 flex-1" onMouseEnter={() => setHover(vendor.id)} onMouseLeave={() => setHover(null)}>
                  <button
                    type="button"
                    aria-label={t.vendor(vendor.name, s?.label ?? "0")}
                    aria-pressed={selected === vendor.id}
                    onClick={() => setSelected(selected === vendor.id ? null : vendor.id)}
                    onFocus={() => setHover(vendor.id)}
                    onBlur={() => setHover(null)}
                    className={cn("absolute inset-0 transition-opacity duration-200", dim && "opacity-35")}
                  >
                    <span
                      className={cn(
                        "absolute inset-x-0 text-center text-xs leading-4 transition-colors duration-[200ms]",
                        on ? "font-medium text-white" : "text-white/50 light:text-black/60",
                      )}
                      style={{ bottom: height + 6, transition: `all 0.2s ease, bottom ${SLIDE}` }}
                    >
                      {s && <Roll value={s.label} className="[--roll-y:11.2px]" />}
                    </span>
                    <span
                      className="absolute bottom-0 left-1/2 w-16 -translate-x-1/2 overflow-hidden rounded-t-[6px] animate-[ui-model-usage-rise_0.76s_var(--ease-grow)_both] @max-[32rem]:w-12 motion-reduce:animate-none"
                      style={{ height, transition: `height ${SLIDE}`, animationDelay: `${vi * 0.06}s` }}
                    >
                      {s?.segments.map((value, si) => {
                        const h = (value / view.max) * PLOT_H;
                        const bottom = offset + (si > 0 ? 2 : 0);
                        offset += h;
                        return (
                          <i
                            key={si}
                            className="absolute inset-x-0"
                            style={{
                              bottom,
                              height: Math.max(0, h - (si > 0 ? 2 : 0)),
                              background: tint(vendor.color, si),
                              transition: `bottom ${SLIDE}, height ${SLIDE}`,
                            }}
                          />
                        );
                      })}
                    </span>
                  </button>
                  {on && rows.length > 0 && (
                    <div
                      role="tooltip"
                      className={cn(
                        "pointer-events-none absolute left-[calc(50%-2.5px)] top-1/2 z-10 rounded-[10px] bg-surface px-3 py-2.5 text-xs leading-[18px] shadow-[0_0_0_0.5px_rgba(255,255,255,0.1),0_8px_24px_-6px_rgba(0,0,0,0.6)] motion-reduce:animate-none",
                        vi < vendors.length / 2
                          ? "animate-[ui-model-usage-tip-fade_0.14s_ease_both,ui-model-usage-tip-right_0.18s_var(--ease-grow)_both] [transform:translate(44px,-50%)]"
                          : "animate-[ui-model-usage-tip-fade_0.14s_ease_both,ui-model-usage-tip-left_0.18s_var(--ease-grow)_both] [transform:translate(calc(-100%-44px),-50%)]",
                      )}
                    >
                      <p className="mb-1.5 flex items-center gap-[6.5px] font-medium text-fg">
                        {vendor.icon && <span className="flex size-[13px] items-center justify-center [&_svg]:size-[13px]">{vendor.icon}</span>}
                        {vendor.name}
                      </p>
                      <ul className="grid grid-cols-[auto_auto_auto_auto] items-center gap-x-2 gap-y-0.5 whitespace-nowrap">
                        {rows.map((r, i) => (
                          <li key={i} className="contents">
                            <i className="size-2 rounded-[2px] shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.06)]" style={{ background: tint(vendor.color, i) }} />
                            <span className="text-white/62">{r.label}</span>
                            <em className="text-white/50 light:text-black/60 not-italic">{r.share}%</em>
                            <b className="w-11 text-right font-medium text-white">{r.value}</b>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1 flex items-center justify-between border-t border-white/8 pt-1.5">
                        <span className="text-white/62">{t.total}</span>
                        <b className="font-medium text-white">{s?.label}</b>
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-[9px] flex gap-3 px-2" aria-hidden>
          {vendors.map((vendor) => {
            const on = activeId === vendor.id;
            return (
              <span
                key={vendor.id}
                className={cn(
                  "flex h-5 min-w-0 flex-1 items-center justify-center gap-[5.5px] whitespace-nowrap text-xs leading-[18px] transition-[opacity,color] duration-200 @max-[32rem]:flex-col @max-[32rem]:gap-0.5",
                  on ? "font-medium text-white" : "text-white/62",
                  hover && !on && "opacity-50",
                )}
              >
                {vendor.icon && <span className="flex size-[13px] items-center justify-center text-white [&_svg]:size-[13px]">{vendor.icon}</span>}
                {vendor.name}
              </span>
            );
          })}
        </div>
      </div>

      {tasks.length > 0 && (
        <div className="mx-3 border-t border-white/8 px-2 pb-[5px] pt-3">
          <p className="flex h-5 items-center gap-2 text-xs leading-5 text-white/50 light:text-black/60">
            {active ? (
              <>
                {t.tasks}
                {active.icon && <span className="flex size-3 items-center justify-center [&_svg]:size-3">{active.icon}</span>}
                <b className="-ml-0.5 font-medium text-fg">{active.name}</b>
              </>
            ) : (
              tasksTitle
            )}
          </p>
          <ul className="mt-[11px] grid grid-cols-2 gap-x-8 gap-y-2.5 @max-[32rem]:grid-cols-1">
            {tasks.map((task) => {
              const share = pick(task.shares, taskKeys) ?? task.share;
              const value = pick(task.values, taskKeys);
              return (
                <li key={task.id} className={cn("relative flex h-5 items-center text-[13px] leading-5 transition-opacity duration-200", share === 0 && "opacity-40")}>
                  <span
                    aria-hidden
                    className="flex size-5 shrink-0 items-center justify-center rounded-[5px] [&_svg]:size-[13px] [&_svg]:stroke-[1.75]"
                    style={{ color: task.color, background: `color-mix(in srgb, ${task.color} 12%, transparent)` }}
                  >
                    {task.icon}
                  </span>
                  <span className="ml-2 w-[110px] shrink-0 truncate text-white/62">{task.label}</span>
                  <span aria-hidden className="ml-2 h-1 w-14 shrink-0 overflow-hidden rounded-[2px] bg-white/6">
                    <i
                      className="block h-full rounded-[2px]"
                      style={{ background: task.color, width: `${share}%`, transition: `width ${SLIDE}` }}
                    />
                  </span>
                  <Roll value={`${share}%`} className="ml-auto text-right text-fg" />
                  {value && <span className="absolute size-px overflow-hidden whitespace-nowrap text-white/62 [clip-path:inset(50%)]">{value}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
