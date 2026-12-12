import { useEffect, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { CircleCheck, TriangleAlert, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type AgentRecapStatus = "needs-you" | "failed" | "done";

export interface AgentRecapItem {
  id: string;
  status: AgentRecapStatus;
  /** Mark of the system involved. */
  icon?: ReactNode;
  title: string;
  /** Secondary line (error text for failed items). */
  detail?: string;
  /** Number of things handled, shown as a chip (done items). */
  count?: number;
  /** Clock label, e.g. "2:14 AM". */
  time: string;
  /** Minutes after the start of the away window; places the item on the activity chart. */
  at: number;
  /** Main action label ("Approve", "Merge", "Retry"). Done items get "Undo". */
  action?: string;
  /** Quiet secondary action label, e.g. "Review". */
  secondaryAction?: string;
}

/** Every UI text of the recap, so it can be translated. Entries that carry values are functions. */
export interface AgentRecapLabels {
  /** Column heading and header count word by status; `needs-you` heads the column. */
  statuses: Record<AgentRecapStatus, string>;
  /** Word after each header count, e.g. "3 need you". */
  counts: Record<AgentRecapStatus, string>;
  /** Start of the window under the title, e.g. "Since 6:40 PM". */
  since: (since: string) => ReactNode;
  /** Accessible name of the activity chart. */
  chart: (since: string, until: string) => string;
  /** Badge of a finished item that was undone. */
  undone: string;
  undo: string;
  /** Button that brings an undone item back. */
  redo: string;
}

export interface AgentRecapProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  /** Start label, e.g. "6:40 PM". */
  since: string;
  /** End label, e.g. "8:10 AM". */
  until: string;
  /** Length label, e.g. "13h 30m". */
  duration: string;
  /** Length of the away window in minutes (the chart's x range). */
  durationMinutes: number;
  items: AgentRecapItem[];
  /** Draw the chart in and reveal the items in time order on mount. */
  animate?: boolean;
  /** Ids of the items moved to Done by their primary action (controlled). */
  resolved?: string[];
  /** Ids resolved at mount when uncontrolled. */
  defaultResolved?: string[];
  /** Called with the next resolved ids when a primary action or an undo changes them. */
  onResolvedChange?: (ids: string[]) => void;
  /** Ids of the done items that were undone and are struck out (controlled). */
  undone?: string[];
  /** Ids undone at mount when uncontrolled. */
  defaultUndone?: string[];
  /** Called with the next undone ids when Undo or Redo is pressed on a done item. */
  onUndoneChange?: (ids: string[]) => void;
  /** Primary action of a needs-you / failed item. The item then moves to Done. */
  onAction?: (item: AgentRecapItem) => void;
  onSecondaryAction?: (item: AgentRecapItem) => void;
  /** Undo of a done item. */
  onUndo?: (item: AgentRecapItem) => void;
  /** Called when an undone item is brought back with Redo. */
  onRedo?: (item: AgentRecapItem) => void;
  /** Override any UI text. */
  labels?: Partial<AgentRecapLabels>;
}

const defaultLabels: AgentRecapLabels = {
  statuses: { "needs-you": "Needs you", failed: "Failed", done: "Done" },
  counts: { "needs-you": "need you", failed: "failed", done: "done" },
  since: (since) => <>Since {since}</>,
  chart: (since, until) => `Agent activity from ${since} to ${until}`,
  undone: "Undone",
  undo: "Undo",
  redo: "Redo",
};

const columns: { status: AgentRecapStatus; icon: ReactNode }[] = [
  { status: "needs-you", icon: <User className="size-[0.8125rem]" strokeWidth={1.75} /> },
  { status: "failed", icon: <TriangleAlert className="size-[0.8125rem]" strokeWidth={1.75} /> },
  { status: "done", icon: <CircleCheck className="size-[0.8125rem]" strokeWidth={1.75} /> },
];
const dot: Record<AgentRecapStatus, string> = { "needs-you": "#f0a04a", failed: "#f0625f", done: "#d9d9dc" };
const CW = 772;
const CH = 95;
const BASE = 91.5;

const quiet = "h-6 rounded-md px-[0.5625rem] text-[0.75rem] text-muted transition-colors hover:bg-raised hover:text-fg";
const solid =
  "h-6 rounded-md border border-line bg-[#19191b] px-[0.5625rem] text-[0.75rem] font-medium text-fg shadow-card transition-colors hover:bg-raised active:scale-[0.97]";

/** "While you were away": what agents finished, what failed and what is waiting on you, on one timeline. */
export function AgentRecap({
  title = "While you were away",
  since,
  until,
  duration,
  durationMinutes,
  items,
  animate = true,
  resolved: resolvedProp,
  defaultResolved = [],
  onResolvedChange,
  undone: undoneProp,
  defaultUndone = [],
  onUndoneChange,
  onAction,
  onSecondaryAction,
  onUndo,
  onRedo,
  labels: labelOverrides,
  className,
  ...props
}: AgentRecapProps) {
  const text = { ...defaultLabels, ...labelOverrides, statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses }, counts: { ...defaultLabels.counts, ...labelOverrides?.counts } };
  const uid = useId();
  // Progress of the intro animation; it only counts while `animate` is on, otherwise the chart is fully drawn.
  const [introT, setIntro] = useState(0);
  const intro = animate ? introT : 1;
  useEffect(() => {
    if (!animate) return;
    setIntro(0);
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / 900);
      setIntro(p);
      if (p >= 1) window.clearInterval(id);
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [animate]);

  // Resolution state: resolved items move to Done, undone items are struck out.
  const [resolvedIds, setResolved] = useControllableState<string[]>({ value: resolvedProp, defaultValue: defaultResolved, onChange: onResolvedChange });
  const [undoneIds, setUndone] = useControllableState<string[]>({ value: undoneProp, defaultValue: defaultUndone, onChange: onUndoneChange });
  const resolved = new Set(resolvedIds);
  const undone = new Set(undoneIds);
  const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const statusOf = (it: AgentRecapItem): AgentRecapStatus => (resolved.has(it.id) ? "done" : it.status);

  const weight = (it: AgentRecapItem) => (it.count ? 0.64 + 0.24 * Math.min(1, it.count / 38) : 0.67);
  const fx = (it: AgentRecapItem) => Math.max(0, Math.min(1, it.at / durationMinutes));
  const level = (x: number) => items.reduce((a, it) => Math.max(a, 0) + weight(it) * Math.exp(-Math.pow((x - fx(it)) / 0.031, 2)), 0);
  const y = (x: number) => BASE - Math.min(1, level(x)) * 90;
  const N = 260;
  const path = Array.from({ length: N + 1 }, (_, i) => `${i ? "L" : "M"}${((i / N) * CW).toFixed(1)} ${y(i / N).toFixed(1)}`).join("");
  const count = (s: AgentRecapStatus) => items.filter((it) => statusOf(it) === s).length;

  return (
    <section {...props} aria-label={title} className={cn("@container w-[50.25rem] max-w-full rounded-2xl border border-line bg-[#1c1c1e] p-4 pb-[0.8125rem] shadow-card", className)}>
      <header className="flex items-start @max-[36rem]:flex-wrap @max-[36rem]:gap-y-2">
        <div>
          <h3 className="mt-[0.125rem] text-[0.9375rem] font-medium leading-5 text-fg">{title}</h3>
          <p className="mt-[0.1875rem] flex items-center gap-[0.4375rem] text-[0.75rem] text-muted">
            {text.since(since)}
            <span className="rounded-[0.3125rem] bg-[#29292c] px-[0.375rem] text-[0.75rem] leading-[1.125rem] text-fg-soft">{duration}</span>
          </p>
        </div>
        <ul className="ml-auto mt-[0.125rem] flex items-center gap-[0.875rem] text-[0.75rem] text-muted @max-[36rem]:ml-0 @max-[36rem]:flex-wrap @max-[36rem]:gap-y-1" aria-live="polite">
          {[columns[2], columns[0], columns[1]].map((c) => (
            <li key={c.status} className="flex items-center gap-[0.375rem]">
              {c.icon}
              <span className="ml-[1px] font-semibold tabular-nums text-fg-soft">{count(c.status)}</span>
              {text.counts[c.status]}
            </li>
          ))}
        </ul>
      </header>

      <svg viewBox={`0 0 ${CW} ${CH}`} className="mt-[0.8125rem] block w-full overflow-visible" role="img" aria-label={text.chart(since, until)}>
        <defs>
          <linearGradient id={`${uid}fill`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.09" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.01" />
          </linearGradient>
          <clipPath id={`${uid}clip`}>
            <rect x="0" y="-6" width={CW * intro} height={CH + 12} />
          </clipPath>
        </defs>
        <g stroke="rgb(255 255 255 / 0.05)" strokeWidth="1">
          {Array.from({ length: 14 }, (_, i) => (
            <line key={i} x1={19 + i * 57.2} x2={19 + i * 57.2} y1="0" y2={CH} />
          ))}
          {[0.5, 24, 47.5, 71, 94.5].map((gy) => (
            <line key={gy} x1="0" x2={CW} y1={gy} y2={gy} />
          ))}
        </g>
        <g clipPath={`url(#${uid}clip)`}>
          <path d={`${path}L${CW} ${CH}L0 ${CH}Z`} fill={`url(#${uid}fill)`} />
          <path d={path} fill="none" stroke="#a3a3a8" strokeWidth="1.25" strokeLinejoin="round" />
        </g>
        {items.map((it) => (
          <circle
            key={it.id}
            cx={fx(it) * CW}
            cy={y(fx(it))}
            r="2.75"
            fill={dot[it.status]}
            stroke="#1c1c1e"
            strokeWidth="0.75"
            className="transition-opacity duration-200"
            opacity={intro >= fx(it) ? 1 : 0}
          />
        ))}
      </svg>
      <div className="mt-[0.25rem] flex justify-between text-[0.71875rem] text-subtle" aria-hidden>
        <span>{since}</span>
        <span>{until}</span>
      </div>

      <div className="mt-[0.8125rem] grid grid-cols-3 gap-2 @max-[40rem]:grid-cols-1">
        {columns.map((c) => {
          const list = items.filter((it) => statusOf(it) === c.status);
          return (
            <section key={c.status} aria-label={text.statuses[c.status]} className="min-h-[19.8125rem] rounded-xl bg-[#161618] p-1">
              <header className="flex h-[1.9375rem] items-center gap-[0.625rem] pl-[0.75rem] pr-[0.5625rem] text-[0.71875rem] font-medium text-muted">
                {c.icon}
                <span className="ml-[0.125rem]">{text.statuses[c.status]}</span>
                <span className="ml-auto min-w-[1.25rem] rounded-[0.3125rem] bg-[#262628] px-[0.375rem] text-center text-[0.75rem] leading-[1.125rem] tabular-nums text-fg-soft">
                  {list.length}
                </span>
              </header>
              <ul className="flex flex-col gap-1">
                {list.map((it) => {
                  const shown = intro >= fx(it) * 0.9;
                  const isDone = c.status === "done";
                  const gone = undone.has(it.id);
                  return (
                    <li
                      key={it.id}
                      className={cn(
                        "h-[5.625rem] rounded-[0.625rem] border border-line bg-[#1e1e20] px-[0.5625rem] pt-[0.5625rem] shadow-card transition-[opacity,transform] duration-300 ease-out-quint",
                        shown ? "opacity-100" : "translate-y-1 opacity-0",
                      )}
                    >
                      <div className="flex items-center gap-[0.4375rem]">
                        <span className="flex size-[1.1875rem] shrink-0 items-center justify-center rounded-[0.3125rem] border border-line bg-[#19191b]">{it.icon}</span>
                        <span className={cn("min-w-0 truncate text-[0.8125rem] font-medium leading-5 text-fg", gone && "text-muted line-through")}>{it.title}</span>
                      </div>
                      <div className="mt-[1px] flex h-[1.3125rem] items-center gap-2 pl-[1.625rem] text-[0.75rem]">
                        <span className={cn("min-w-0 flex-1 truncate", it.status === "failed" && !isDone ? "text-[#f0625f]" : "text-subtle")}>{it.detail}</span>
                        {it.count !== undefined && (
                          <span className="rounded-[0.3125rem] bg-[#29292c] px-[0.375rem] text-[0.75rem] font-medium leading-[1.125rem] tabular-nums text-fg-soft">{it.count}</span>
                        )}
                        <span className="shrink-0 text-[0.71875rem] tabular-nums text-subtle">{it.time}</span>
                      </div>
                      <div className="mt-[0.4375rem] flex items-center justify-end gap-[0.1875rem]">
                        {isDone ? (
                          <>
                            <span
                              className={cn(
                                "mr-auto rounded-[0.3125rem] px-[0.375rem] text-[0.75rem] font-medium leading-5",
                                gone ? "bg-[#29292c] text-muted" : "bg-[#1f3a2b] text-[#4ec98a]",
                              )}
                            >
                              {gone ? text.undone : text.statuses.done}
                            </span>
                            <button
                              type="button"
                              className={quiet}
                              onClick={() => {
                                if (resolved.has(it.id)) setResolved(toggle(resolvedIds, it.id));
                                else setUndone(toggle(undoneIds, it.id));
                                if (!gone) onUndo?.(it);
                                else onRedo?.(it);
                              }}
                            >
                              {gone ? text.redo : text.undo}
                            </button>
                          </>
                        ) : (
                          <>
                            {it.secondaryAction && (
                              <button type="button" className={quiet} onClick={() => onSecondaryAction?.(it)}>
                                {it.secondaryAction}
                              </button>
                            )}
                            {it.action && (
                              <button
                                type="button"
                                className={solid}
                                onClick={() => {
                                  setResolved(toggle(resolvedIds, it.id));
                                  onAction?.(it);
                                }}
                              >
                                {it.action}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
