import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Check, CircleCheck, TriangleAlert, User } from "lucide-react";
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
  /** Badge shown once the main action went through, e.g. "Approved", "Merged". Defaults to the Done label. */
  resolvedLabel?: string;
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
  /** Status of a failed item whose retry is running. */
  retrying: string;
  /** Accessible name of an item's button, e.g. "Approve: Refund $240". */
  button: (action: string, title: string) => string;
  /** Spoken confirmation after an action. */
  announce: (kind: "resolved" | "retrying" | "undone" | "redone", title: string, label: string) => string;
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
  /** Reveal the chart dots and the items in time order on mount. */
  animate?: boolean;
  /** How long a retry runs before the item counts as handled, ms. */
  retryMs?: number;
  /** Ids of the items whose primary action went through (controlled). They stay in their column with a badge and an Undo. */
  resolved?: string[];
  /** Ids resolved at mount when uncontrolled. */
  defaultResolved?: string[];
  /** Called with the next resolved ids when a primary action or an undo changes them. */
  onResolvedChange?: (ids: string[]) => void;
  /** Ids of the done items that were undone (controlled). */
  undone?: string[];
  /** Ids undone at mount when uncontrolled. */
  defaultUndone?: string[];
  /** Called with the next undone ids when Undo or Redo is pressed on a done item. */
  onUndoneChange?: (ids: string[]) => void;
  /** Primary action of a needs-you / failed item. */
  onAction?: (item: AgentRecapItem) => void;
  onSecondaryAction?: (item: AgentRecapItem) => void;
  /** Undo of a done or resolved item. */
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
  retrying: "Retrying…",
  button: (action, title) => `${action}: ${title}`,
  announce: (_kind, title, label) => `${label}: ${title}`,
};

const columns: { status: AgentRecapStatus; icon: typeof User }[] = [
  { status: "needs-you", icon: User },
  { status: "failed", icon: TriangleAlert },
  { status: "done", icon: CircleCheck },
];
const dot: Record<AgentRecapStatus, string> = { "needs-you": "#f2a15c", failed: "#ff6b5f", done: "rgb(255 255 255 / 0.65)" };
const CW = 772;
const CH = 96;
const BASE = 92;
const EASE_GROW = "cubic-bezier(0.32,0.72,0.24,1)";

/** When the item at chart position `fx` (0-1) appears on load, ms. */
const REVEAL: [number, number][] = [
  [0, 0],
  [0.031, 20],
  [0.111, 84],
  [0.284, 196],
  [0.56, 436],
  [0.62, 500],
  [0.737, 660],
  [1, 900],
];
function revealAt(fx: number) {
  for (let i = 1; i < REVEAL.length; i++) {
    const [x1, t1] = REVEAL[i];
    if (fx <= x1) {
      const [x0, t0] = REVEAL[i - 1];
      return t0 + ((fx - x0) / (x1 - x0)) * (t1 - t0);
    }
  }
  return 900;
}

const quiet =
  "h-6 cursor-pointer rounded-[6px] px-2 text-[12px] leading-[15px] font-medium text-subtle transition-colors duration-[160ms] outline-none hover:bg-white/6 hover:text-fg focus-visible:bg-white/6 focus-visible:text-fg";
const solid =
  "h-6 cursor-pointer rounded-[6px] bg-card px-[9px] text-[12px] leading-[15px] font-medium text-fg ring-card outline-none active:scale-[0.97]";

const KEYFRAMES = "@keyframes ui-rcp-spin{to{transform:rotate(360deg)}}";

function RevealLi({ animate, style, ...rest }: HTMLAttributes<HTMLLIElement> & { animate: boolean }) {
  const [on, setOn] = useState(!animate);
  useEffect(() => {
    if (on) return;
    const frame = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(frame);
  }, [on]);
  return (
    <li
      {...rest}
      style={{
        opacity: on ? 1 : 0,
        transform: on ? "none" : "translateY(4px)",
        filter: on ? "none" : "blur(2px)",
        transition: `opacity 0.32s ease, filter 0.32s ease, transform 0.42s ${EASE_GROW}, background-color 0.16s ease, box-shadow 0.16s ease`,
        ...style,
      }}
    />
  );
}

function Tip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute z-10 ml-[-10px] animate-[ui-fade_0.14s_ease_both] rounded-[6px] bg-[#fafafa] px-1.5 text-[11.5px] leading-[22px] whitespace-nowrap text-[#111113]"
      style={{ left: `${(x / CW) * 100}%`, top: `${((y - 34) / CH) * 100}%` }}
    >
      {children}
    </span>
  );
}

/** "While you were away": what agents finished, what failed and what is waiting on you, on one timeline. */
export function AgentRecap({
  title = "While you were away",
  since,
  until,
  duration,
  durationMinutes,
  items,
  animate = true,
  retryMs = 1800,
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

  const fx = (it: AgentRecapItem) => Math.max(0, Math.min(1, it.at / durationMinutes));
  const [shownIds, setShown] = useState<string[]>([]);
  const idsKey = items.map((it) => `${it.id}:${it.at}`).join("|");
  useEffect(() => {
    if (!animate) return;
    setShown([]);
    const timers = items.map((it) => window.setTimeout(() => setShown((s) => [...s, it.id]), revealAt(fx(it))));
    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, idsKey, durationMinutes]);
  const isShown = (id: string) => !animate || shownIds.includes(id);

  const [resolvedIds, setResolved] = useControllableState<string[]>({ value: resolvedProp, defaultValue: defaultResolved, onChange: onResolvedChange });
  const [undoneIds, setUndone] = useControllableState<string[]>({ value: undoneProp, defaultValue: defaultUndone, onChange: onUndoneChange });
  const [retrying, setRetrying] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [hovered, setHovered] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(window.clearTimeout), []);

  const toggle = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const isResolved = (it: AgentRecapItem) => resolvedIds.includes(it.id);
  const isUndone = (it: AgentRecapItem) => it.status === "done" && undoneIds.includes(it.id);
  /** Handled: done on arrival, or its primary action went through. */
  const handled = (it: AgentRecapItem) => (it.status === "done" || isResolved(it)) && !isUndone(it);

  const weight = (it: AgentRecapItem) => (it.count ? 0.53 + 0.058 * Math.sqrt(Math.min(it.count, 38)) : 0.655);
  const level = (x: number) => items.reduce((a, it) => Math.max(a, 0) + weight(it) * Math.exp(-Math.pow((x - fx(it)) / 0.031, 2)), 0);
  const y = (x: number) => BASE - Math.min(1, level(x)) * 90;
  const N = 260;
  const path = Array.from({ length: N + 1 }, (_, i) => `${i ? "L" : "M"}${((i / N) * CW).toFixed(1)} ${y(i / N).toFixed(1)}`).join("");
  const countOf = (s: AgentRecapStatus) => items.filter((it) => (s === "done" ? handled(it) : it.status === s && !handled(it))).length;
  const columnCount = (s: AgentRecapStatus) => items.filter((it) => it.status === s && (s === "done" ? !isUndone(it) : !handled(it))).length;

  const labelOf = (it: AgentRecapItem) => it.resolvedLabel ?? text.statuses.done;
  const say = (kind: "resolved" | "retrying" | "undone" | "redone", it: AgentRecapItem, label: string) => setMessage(text.announce(kind, it.title, label));

  const act = (it: AgentRecapItem) => {
    onAction?.(it);
    setHovered(null);
    if (it.status === "failed") {
      if (retrying.includes(it.id)) return;
      setRetrying((r) => [...r, it.id]);
      say("retrying", it, text.retrying.replace("…", ""));
      timers.current.push(
        window.setTimeout(() => {
          setRetrying((r) => r.filter((x) => x !== it.id));
          setResolved((ids) => (ids.includes(it.id) ? ids : [...ids, it.id]));
          say("resolved", it, labelOf(it));
        }, retryMs),
      );
      return;
    }
    setResolved(toggle(resolvedIds, it.id));
    say("resolved", it, labelOf(it));
  };
  const undo = (it: AgentRecapItem) => {
    if (isResolved(it)) setResolved(resolvedIds.filter((x) => x !== it.id));
    else setUndone(toggle(undoneIds, it.id));
    onUndo?.(it);
    say("undone", it, text.undone);
  };
  const redo = (it: AgentRecapItem) => {
    setUndone(undoneIds.filter((x) => x !== it.id));
    onRedo?.(it);
    say("redone", it, text.statuses.done);
  };

  const hoveredItem = items.find((it) => it.id === hovered);
  const pos = (it: AgentRecapItem) => ({ x: fx(it) * CW, y: y(fx(it)) });

  return (
    <section {...props} aria-label={title} className={cn("@container relative w-[50.25rem] max-w-full rounded-[14px] bg-card p-4 pb-3 ring-card", className)}>
      <style href="ui-agent-recap" precedence="default">
        {KEYFRAMES}
      </style>
      {message && (
        <p role="status" className="sr-only top-[18px] left-4 text-[13px] leading-4 text-fg-soft">
          {message}
        </p>
      )}
      <header className="flex items-start @max-[36rem]:flex-wrap @max-[36rem]:gap-y-2">
        <div>
          <h3 className="mt-1 text-[15px] leading-[19px] font-medium text-white">{title}</h3>
          <p className="mt-[5px] flex items-center gap-1.5 text-[12px] leading-[15px] text-subtle tabular-nums">
            {text.since(since)}
            <span className="relative top-px rounded-[5px] bg-fill px-1.5 text-[11.5px] leading-4 font-medium text-fg-soft tabular-nums">{duration}</span>
          </p>
        </div>
        <ul className="mt-1.5 ml-auto flex items-center gap-3 text-[12px] leading-[15px] text-subtle @max-[36rem]:ml-0 @max-[36rem]:flex-wrap @max-[36rem]:gap-y-1" aria-live="polite">
          {[columns[2], columns[0], columns[1]].map((c) => (
            <li key={c.status} className="flex items-center gap-[5px]">
              <c.icon className="size-3.5" strokeWidth={1.75} aria-hidden />
              <b className="font-medium tabular-nums text-fg">{countOf(c.status)}</b>
              {text.counts[c.status]}
            </li>
          ))}
        </ul>
      </header>

      <div className="relative mt-4 aspect-[772/96] w-full">
        <svg viewBox={`0 0 ${CW} ${CH}`} className="absolute inset-0 block size-full overflow-visible" role="img" aria-label={text.chart(since, until)}>
          <defs>
            <linearGradient id={`${uid}fill`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0.09" />
              <stop offset="1" stopColor="#fff" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <g stroke="rgb(255 255 255 / 0.05)" strokeWidth="1">
            {Array.from({ length: 14 }, (_, i) => (
              <line key={i} x1={19 + i * 57.2} x2={19 + i * 57.2} y1="0" y2={CH} />
            ))}
            {[0.5, 24, 47.5, 71, 95.5].map((gy) => (
              <line key={gy} x1="0" x2={CW} y1={gy} y2={gy} />
            ))}
          </g>
          <path d={`${path}L${CW} ${CH}L0 ${CH}Z`} fill={`url(#${uid}fill)`} />
          <path d={path} fill="none" stroke="#a3a3a8" strokeWidth="1.25" strokeLinejoin="round" />
        </svg>
        <span aria-hidden className="pointer-events-none absolute inset-0 border border-white/5" />
        {items.map((it) => {
          const p = pos(it);
          const color = handled(it) ? dot.done : dot[it.status];
          return (
            <span
              key={it.id}
              aria-hidden
              className="absolute size-[5px] rounded-[50px]"
              style={{
                left: `${(p.x / CW) * 100}%`,
                top: `${(p.y / CH) * 100}%`,
                backgroundColor: color,
                boxShadow: "0 0 0 1.5px var(--color-card)",
                transform: `translate(-2.5px,-2.5px) scale(${!isShown(it.id) ? 0 : hovered === it.id ? 1.6 : 1})`,
                transition: `transform 0.36s ${EASE_GROW}, background-color 0.24s ease`,
              }}
            />
          );
        })}
        {hoveredItem && (
          <Tip x={pos(hoveredItem).x} y={pos(hoveredItem).y}>
            {hoveredItem.time} · {hoveredItem.title}
          </Tip>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[10.5px] leading-[13px] text-white/50 light:text-black/60 tabular-nums" aria-hidden>
        <span>{since}</span>
        <span>{until}</span>
      </div>

      <div className="mt-[15px] grid grid-cols-3 gap-2 @max-[40rem]:grid-cols-1">
        {columns.map((c) => {
          const list = items.filter((it) => (it.status === "failed" || it.status === "needs-you" ? it.status === c.status : c.status === "done"));
          return (
            <div key={c.status} className="min-h-[318px] rounded-[14px] bg-[#161618] p-1">
              <header className="flex h-8 items-center gap-2 pr-[10.5px] pl-[9px] text-[11.5px] leading-[14px] font-medium text-subtle">
                <c.icon className="h-3.5 w-[18px]" strokeWidth={1.75} aria-hidden />
                <span>{text.statuses[c.status]}</span>
                <span className="ml-auto rounded-[6px] bg-fill px-1.5 text-[11px] leading-[18px] font-medium tabular-nums text-fg-soft">{columnCount(c.status)}</span>
              </header>
              <ul className="flex flex-col gap-1">
                {list.filter((it) => isShown(it.id)).map((it) => {
                  const isDone = it.status === "done";
                  const gone = isUndone(it);
                  const ok = isResolved(it) && !isDone;
                  const busy = retrying.includes(it.id);
                  return (
                    <RevealLi
                      key={it.id}
                      animate={animate}
                      onPointerEnter={() => setHovered(it.id)}
                      onPointerLeave={() => setHovered((h) => (h === it.id ? null : h))}
                      onFocus={() => setHovered(it.id)}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHovered((h) => (h === it.id ? null : h));
                      }}
                      className={cn(
                        "relative h-[90px] rounded-[10px]",
                        hovered === it.id ? "bg-[#222226] shadow-[0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_3px_0_rgb(0_0_0/0.06)]" : "bg-card ring-card",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-2.5 left-[9px] grid size-[18px] place-items-center rounded-[5px] transition-colors duration-200 [&_svg]:size-[11px]",
                          ok ? "bg-[#7dcf9f]/16 text-[#2fb26a]" : "bg-card text-fg ring-card",
                        )}
                      >
                        {ok ? <Check strokeWidth={2.25} aria-hidden /> : it.icon}
                      </span>
                      <span
                        className={cn(
                          "absolute top-[11px] right-2.5 left-[35px] truncate text-[13px] leading-4 font-medium",
                          ok || gone ? "text-subtle" : "text-fg",
                        )}
                      >
                        {it.title}
                      </span>
                      <div className="absolute top-8 right-2.5 left-[35px] flex h-[15px] items-center gap-2 text-[12px]">
                        <span className={cn("min-w-0 flex-1 truncate", it.status === "failed" && !isDone && !busy && !ok ? "text-[#ff6b5f]" : "text-subtle")}>
                          {it.detail}
                        </span>
                        {it.count !== undefined && (
                          <span className="mr-px rounded-[4px] bg-fill px-1 text-[10.5px] leading-[13px] font-medium tabular-nums text-fg-soft">{it.count}</span>
                        )}
                        <time className="shrink-0 text-[11px] leading-[14px] tabular-nums text-white/50 light:text-black/60">{it.time}</time>
                      </div>
                      <div className="absolute top-[57px] right-2.5 left-[9px] flex h-6 items-center justify-end gap-1">
                        {isDone || ok ? (
                          <>
                            <span
                              className={cn(
                                "mr-auto rounded-[5px] px-1.5 text-[11.5px] leading-5 font-medium",
                                gone ? "bg-fill text-subtle" : "bg-[#7dcf9f]/16 text-[#32b66d]",
                              )}
                            >
                              {gone ? text.undone : ok ? labelOf(it) : text.statuses.done}
                            </span>
                            <button
                              type="button"
                              aria-label={text.button(gone ? text.redo : text.undo, it.title)}
                              className={quiet}
                              onClick={() => (gone ? redo(it) : undo(it))}
                            >
                              {gone ? text.redo : text.undo}
                            </button>
                          </>
                        ) : (
                          <>
                            {busy && <span className="mr-auto text-[12px] leading-[15px] text-subtle">{text.retrying}</span>}
                            {it.secondaryAction && !busy && (
                              <button
                                type="button"
                                aria-label={text.button(it.secondaryAction, it.title)}
                                className={quiet}
                                onClick={() => onSecondaryAction?.(it)}
                              >
                                {it.secondaryAction}
                              </button>
                            )}
                            {it.action && (
                              <button
                                type="button"
                                aria-label={text.button(it.action, it.title)}
                                disabled={busy}
                                className={cn(solid, "flex items-center gap-[3.5px]", "transition-opacity duration-[160ms]", busy && "opacity-60")}
                                onClick={() => act(it)}
                              >
                                {busy && (
                                  <span
                                    aria-hidden
                                    className="size-[12.5px] animate-[ui-rcp-spin_0.7s_linear_infinite] rounded-[50px] border border-white/25 border-t-white/90"
                                  />
                                )}
                                <span>{it.action}</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </RevealLi>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
