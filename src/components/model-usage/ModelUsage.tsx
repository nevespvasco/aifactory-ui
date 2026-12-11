import { useState, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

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

export interface ModelUsageSeries {
  /** Formatted total shown above the bar. */
  label: string;
  /** Stacked values, bottom first (e.g. one per model tier). */
  segments: number[];
  /** Optional names for the segments, used in tooltips. */
  segmentLabels?: string[];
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
}

export interface ModelUsageProps {
  /** Period caption before the total. */
  period: string;
  /** Vendors, left to right. */
  vendors: ModelUsageVendor[];
  /** Switchable measures. */
  views: ModelUsageView[];
  /** Initially selected view id. */
  defaultView?: string;
  /** Called when the view changes. */
  onViewChange?: (id: string) => void;
  /** Heading of the task breakdown. */
  tasksTitle?: string;
  /** Task mix across all vendors. */
  tasks?: ModelUsageTask[];
  className?: string;
}

const PLOT_H = 200;
const TINTS = [1, 0.54, 0.33];

/** Weekly model usage: stacked bars per vendor with a switchable measure and a task-mix breakdown. */
export function ModelUsage({
  period,
  vendors,
  views,
  defaultView,
  onViewChange,
  tasksTitle = "Tasks across all models",
  tasks = [],
  className,
}: ModelUsageProps) {
  const reduce = useReducedMotion();
  const [viewId, setViewId] = useState(defaultView ?? views[0]?.id);
  const view = views.find((v) => v.id === viewId) ?? views[0];
  const [hover, setHover] = useState<string | null>(null);

  return (
    <section className={cn("w-[35rem] max-w-full rounded-[0.875rem] border border-line bg-surface shadow-card", className)} aria-label={`${period} usage`}>
      <header className="flex h-[3.875rem] items-center gap-2 px-5">
        <p className="text-[0.8125rem] text-muted">{period}</p>
        <motion.p
          key={view.total}
          initial={reduce ? false : { opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="text-sm font-semibold tabular-nums text-fg"
        >
          {view.total}
        </motion.p>
        {view.delta && (
          <span
            className={cn(
              "flex h-[1.375rem] items-center rounded-md px-1.5 text-[0.78125rem]",
              view.deltaTone === "negative" ? "bg-danger-bg text-danger" : "bg-success-bg text-success",
            )}
          >
            {view.delta}
          </span>
        )}
        <ToggleGroup.Root
          type="single"
          value={viewId}
          onValueChange={(v) => {
            if (!v) return;
            setViewId(v);
            onViewChange?.(v);
          }}
          aria-label="Measure"
          className="ml-auto flex gap-0.5"
        >
          {views.map((v) => (
            <ToggleGroup.Item
              key={v.id}
              value={v.id}
              className="h-[1.625rem] rounded-[0.4375rem] px-[0.625rem] text-[0.8125rem] text-muted transition-colors hover:text-fg data-[state=on]:bg-raised data-[state=on]:font-medium data-[state=on]:text-fg"
            >
              {v.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </header>

      <div className="relative mx-5 mt-[0.71875rem]" style={{ height: PLOT_H + 46 }}>
        {view.ticks.map((t) => (
          <div key={t.value} className="absolute inset-x-0 flex h-4 items-center" style={{ top: PLOT_H - (t.value / view.max) * PLOT_H - 8 }}>
            <span className="w-[2.09375rem] text-right text-xs tabular-nums text-subtle">{t.label}</span>
            <span className="ml-[0.65625rem] h-px flex-1 bg-line" />
          </div>
        ))}
        <div className="absolute inset-y-0 left-[2.75rem] right-0 flex justify-around px-[0.125rem]" role="list">
          {vendors.map((vendor, vi) => {
            const s = view.series[vendor.id];
            const total = s ? s.segments.reduce((a, b) => a + b, 0) : 0;
            const height = (total / view.max) * PLOT_H;
            let offset = 0;
            return (
              <div
                key={vendor.id}
                role="listitem"
                aria-label={`${vendor.name}: ${s?.label ?? "0"}`}
                className="relative w-16"
                onMouseEnter={() => setHover(vendor.id)}
                onMouseLeave={() => setHover(null)}
              >
                <motion.span
                  className="absolute inset-x-0 text-center text-xs tabular-nums text-muted"
                  initial={false}
                  animate={{ bottom: 46 + height + 4 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  {s?.label}
                </motion.span>
                <div className="absolute inset-x-0 bottom-[2.875rem] overflow-hidden rounded-t-md" style={{ height: PLOT_H }}>
                  {s?.segments.map((value, si) => {
                    const h = (value / view.max) * PLOT_H;
                    const bottom = offset;
                    offset += h;
                    return (
                      <motion.span
                        key={`${view.id}-${si}`}
                        title={s.segmentLabels?.[si]}
                        className={cn(
                          "absolute inset-x-0 origin-bottom transition-[filter] duration-150",
                          si === s.segments.length - 1 && "rounded-t-md",
                          hover === vendor.id && "brightness-110",
                        )}
                        style={{
                          bottom,
                          height: Math.max(0, h - (si === s.segments.length - 1 ? 0 : 2)),
                          background: `color-mix(in srgb, ${vendor.color} ${(TINTS[si] ?? 0.25) * 100}%, var(--color-surface))`,
                        }}
                        initial={reduce ? false : { scaleY: 0, opacity: 0 }}
                        animate={{ scaleY: 1, opacity: 1 }}
                        transition={{ duration: 0.3, delay: 0.08 + si * 0.16 + vi * 0.03, ease: [0.22, 1, 0.36, 1] }}
                      />
                    );
                  })}
                </div>
                <span className="absolute bottom-[1.0625rem] left-1/2 flex h-5 -translate-x-1/2 items-center gap-[0.4375rem] whitespace-nowrap text-xs text-fg-soft">
                  {vendor.icon && <span className="flex size-[0.875rem] items-center justify-center [&_svg]:size-[0.875rem]">{vendor.icon}</span>}
                  {vendor.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {tasks.length > 0 && (
        <div className="mx-3 border-t border-line px-2 pb-[1.1875rem] pt-[0.8125rem]">
          <p className="text-xs leading-[1.125rem] text-subtle">{tasksTitle}</p>
          <ul className="mt-[0.6875rem] grid grid-cols-2 gap-x-[2.09375rem] gap-y-[0.625rem]">
            {tasks.map((t) => (
              <li key={t.id} className="flex h-5 items-center text-[0.8125rem]">
                <span
                  aria-hidden
                  className="flex size-5 items-center justify-center rounded-[0.3125rem] [&_svg]:size-3 [&_svg]:stroke-[1.75]"
                  style={{ color: t.color, background: `color-mix(in srgb, ${t.color} 20%, transparent)` }}
                >
                  {t.icon}
                </span>
                <span className="ml-2 flex-1 text-fg-soft">{t.label}</span>
                <span aria-hidden className="h-[0.1875rem] w-14 overflow-hidden rounded-full bg-raised">
                  <motion.span
                    className="block h-full rounded-full"
                    style={{ background: t.color }}
                    initial={reduce ? false : { width: 0 }}
                    animate={{ width: `${t.share}%` }}
                    transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  />
                </span>
                <span className="w-[2.5625rem] text-right tabular-nums text-fg">{t.share}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
