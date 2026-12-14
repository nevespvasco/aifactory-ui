import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import { Activity, Check, Pause } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type RoadmapStatus = "on-track" | "behind" | "at-risk" | "off-track" | "paused" | "needs-you" | "done" | "planned";

export interface RoadmapMilestone {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  label?: string;
  done?: boolean;
}

/** The agent working on a task, drawn as a 3×3 pixel glyph. */
export interface RoadmapAgent {
  name: string;
  /** Colour of the glyph's pixels. */
  color: string;
  /** Lit cells of the 3×3 glyph, 0–8 row by row. All nine when omitted. */
  cells?: number[];
}

export interface RoadmapTask {
  id: string;
  title: string;
  /** Small icon before the title. */
  icon?: ReactNode;
  /** Glyph of the agent that owns the task (custom artwork; `agent` draws the built-in pixel glyph). */
  agentIcon?: ReactNode;
  /** The agent that owns the task: name in the details, pixel glyph next to the title. */
  agent?: RoadmapAgent;
  /** ISO dates (YYYY-MM-DD). `end` is the target date. */
  start: string;
  end: string;
  /** Share of the work finished, 0–1. */
  progress?: number;
  status?: RoadmapStatus;
  /** Projected finish when the task will overrun `end`; drawn as a dashed extension. */
  forecastEnd?: string;
  milestones?: RoadmapMilestone[];
  /** Ids of tasks that must finish first. */
  dependsOn?: string[];
  /** Amount of work done, shown after the percentage in the details, e.g. "1,002 of 1,284 repos". */
  detail?: string;
  /** What the agent is doing now, shown in the details. */
  now?: string;
  /** Progress samples (0–1) from `start` to today, drawn as a chart in the details. */
  history?: number[];
  /** A request for the user shown in the details, with an optional action button. */
  callout?: { text: string; action?: string };
  /** ISO date the task finished; shown in the details of a done task (defaults to `end`). */
  finishedAt?: string;
}

/** Every UI text of the roadmap, so it can be translated. Entries that carry values are functions. */
export interface AgentRoadmapLabels {
  /** Accessible name of the roadmap. */
  roadmap: string;
  /** Status word on a task (badge name and accessible text). */
  statuses: Record<RoadmapStatus, string>;
  /** Accessible name of a task, e.g. "Backfill, At risk, 12% done, Indexer, target Jul 31, 7 days late". Dates come formatted. */
  task: (title: string, status: string, percent: number, from: string, to: string, agent?: string, late?: string) => string;
  /** Short month names, January first, used on the date axis. */
  months: readonly string[];
  /** Text of the "today" marker, e.g. "Jun 9". */
  today: (month: string, day: number) => string;
  /** A date in the details, e.g. "Jul 31". */
  date: (month: string, day: number) => string;
  /** Accessible name of the details panel. */
  details: (title: string) => string;
  /** Word after the percentage in the details. */
  done: string;
  now: string;
  target: string;
  projected: string;
  finished: string;
  /** Overrun after the projected date, e.g. "6 weeks late". */
  late: (days: number) => string;
}

export interface AgentRoadmapProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  tasks: RoadmapTask[];
  /** First day of the timeline, ISO date. Ticks fall every 7 days from here. */
  start: string;
  /** Number of weeks on the timeline; what does not fit scrolls sideways. */
  weeks?: number;
  /** Day shown at the left edge when the roadmap mounts. Defaults to `start`. */
  viewStart?: string;
  /** Today, ISO date. Draws the "now" marker. */
  today?: string;
  /** Pixels per week. */
  weekWidth?: number;
  /** Play the intro (rows rise, bars grow, links draw) and the live pixel glyphs. */
  animate?: boolean;
  /** Called when a task bar is activated. */
  onTaskSelect?: (task: RoadmapTask) => void;
  /** Task whose details are open (controlled). `null` closes them. */
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectedIdChange?: (id: string | null) => void;
  /** Called by the button of a task's `callout`. */
  onTaskAction?: (id: string, task: RoadmapTask) => void;
  /** Override any UI text. */
  labels?: Partial<Omit<AgentRoadmapLabels, "statuses">> & { statuses?: Partial<Record<RoadmapStatus, string>> };
}

const defaultLabels: AgentRoadmapLabels = {
  roadmap: "",
  statuses: {
    "on-track": "On track",
    behind: "Behind",
    "at-risk": "At risk",
    "off-track": "Off track",
    paused: "Paused",
    "needs-you": "Needs you",
    done: "Done",
    planned: "Planned",
  },
  task: (title, status, percent, _from, to, agent, late) =>
    `${title}, ${status}, ${percent}% done${agent ? `, ${agent}` : ""}, target ${to}${late ? `, ${late}` : ""}`,
  months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  today: (month, day) => `${month} ${day}`,
  date: (month, day) => `${month} ${day}`,
  details: (title) => `${title} progress`,
  done: "done",
  now: "Now",
  target: "Target",
  projected: "Projected",
  finished: "Finished",
  late: (days) => (days >= 14 ? `${Math.round(days / 7)} weeks late` : `${days} ${days === 1 ? "day" : "days"} late`),
};

const DAY = 86400000;
const day = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);
const PAD = 24;
const HEAD = 80;
const ROW = 62;
const BAR = 24;
const FADE = 48;
const POP_W = 272;

const tone: Record<Exclude<RoadmapStatus, "planned">, { badge: string; pill: string; icon: string; glyph: ReactNode }> = {
  "on-track": { badge: "bg-[#5fc88a]/16", pill: "bg-[#5fc88a]/16", icon: "text-[#5fc88a]", glyph: <Activity className="size-2.5" strokeWidth={2} /> },
  behind: { badge: "bg-[#f28a2e]/18", pill: "bg-[#f28a2e]/18", icon: "text-[#f5a35c]", glyph: <Activity className="size-2.5" strokeWidth={2} /> },
  "at-risk": { badge: "bg-[#f28a2e]/18", pill: "bg-[#f28a2e]/18", icon: "text-[#f5a35c]", glyph: <Activity className="size-2.5" strokeWidth={2} /> },
  "off-track": { badge: "bg-[#ff6369]/16", pill: "bg-[#ff6369]/16", icon: "text-[#ff7a6b]", glyph: <Activity className="size-2.5" strokeWidth={2} /> },
  paused: { badge: "bg-[#4fb0fe]/14", pill: "bg-[#4fb0fe]/16", icon: "text-[#4fb0fe]", glyph: <Pause className="size-2.5 fill-current" strokeWidth={0} /> },
  "needs-you": { badge: "bg-[#4fb0fe]/14", pill: "bg-[#4fb0fe]/16", icon: "text-[#4fb0fe]", glyph: <Pause className="size-2.5 fill-current" strokeWidth={0} /> },
  done: { badge: "bg-[#8c8cff]/16", pill: "bg-[#8c8cff]/16", icon: "text-[#9d9dff]", glyph: <Check className="size-2.5" strokeWidth={2.5} /> },
};
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const QUEUED = [0, 1, 2, 6, 7, 8];
const HATCH =
  "before:absolute before:inset-0 before:rounded-[inherit] before:bg-[repeating-linear-gradient(135deg,rgb(167_139_250/0.2)_0_1px,transparent_1px_5.657px),linear-gradient(rgb(167_139_250/0.07),rgb(167_139_250/0.07))] before:content-['']";
const KEYFRAMES =
  "@keyframes ui-agent-roadmap-halo{from{box-shadow:0 0 0 0 rgb(247 153 200/0.3)}to{box-shadow:0 0 0 8px rgb(247 153 200/0)}}";

const isLive = (t: RoadmapTask) => {
  const s = t.status ?? "planned";
  return (t.progress ?? 0) > 0 && (s === "on-track" || s === "behind" || s === "at-risk" || s === "off-track");
};
const isQueued = (t: RoadmapTask) => (t.status ?? "planned") !== "done" && !(t.progress ?? 0);
const hot = (t: RoadmapTask) => t.status === "off-track" || t.status === "at-risk" || t.status === "behind";

function PixelGlyph({ agent, cells, live, className }: { agent: RoadmapAgent; cells: number[]; live: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-3 shrink-0 grid-cols-3 gap-[1.5px]", className)}>
      {ALL.filter((c) => cells.includes(c)).map((c) => (
        <i
          key={c}
          className={cn("block size-[3px] rounded-[1px]", live && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
          style={{
            gridColumn: (c % 3) + 1,
            gridRow: Math.floor(c / 3) + 1,
            background: agent.color,
            animationDelay: live ? `${((c % 3) + Math.floor(c / 3)) * 0.12}s` : undefined,
          }}
        />
      ))}
    </span>
  );
}

/** Gantt-style roadmap of long-running agent work: progress, slips, milestones and dependencies against today. */
export function AgentRoadmap({
  tasks,
  start,
  weeks = 23,
  viewStart,
  today,
  weekWidth = 36,
  animate = true,
  onTaskSelect,
  selectedId: selectedIdProp,
  defaultSelectedId = null,
  onSelectedIdChange,
  onTaskAction,
  labels: labelOverrides,
  className,
  style,
  ...props
}: AgentRoadmapProps) {
  const text = { ...defaultLabels, ...labelOverrides, statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses } };
  const MONTHS = text.months;
  const uid = useId();
  const [selectedId, setSelectedId] = useControllableState<string | null>({
    value: selectedIdProp,
    defaultValue: defaultSelectedId,
    onChange: onSelectedIdChange,
  });

  const rootRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const [viewW, setViewW] = useState(772);
  const [popH, setPopH] = useState(0);

  const d0 = day(start);
  const ppd = weekWidth / 7;
  const x = useCallback((iso: string) => PAD + (day(iso) - d0) * ppd, [d0, ppd]);
  const trackW = PAD * 2 + weeks * weekWidth;
  const height = HEAD + tasks.length * ROW + 12;
  const fmt = (iso: string, f: (m: string, d: number) => string = text.date) => {
    const d = new Date(day(iso) * DAY);
    return f(MONTHS[d.getUTCMonth()], d.getUTCDate());
  };

  const sync = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setViewW(el.clientWidth);
    setEdges({ left: el.scrollLeft > 0.5, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 0.5 });
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, x(viewStart ?? start) - 23);
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sync]);

  const selected = tasks.find((t) => t.id === selectedId) ?? null;
  const related = new Set<string>();
  if (selected) {
    related.add(selected.id);
    (selected.dependsOn ?? []).forEach((id) => related.add(id));
    tasks.forEach((t) => t.dependsOn?.includes(selected.id) && related.add(t.id));
  }

  const [openAt, setOpenAt] = useState(0);
  useLayoutEffect(() => {
    if (popRef.current) setPopH(popRef.current.offsetHeight);
    if (selectedId !== null && scrollRef.current) setOpenAt(scrollRef.current.scrollLeft);
  }, [selectedId]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelectedId(null);
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setSelectedId(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [selected, setSelectedId]);

  const geo = new Map(
    tasks.map((t, i) => {
      const x0 = x(t.start);
      const x1 = x(t.end);
      const fx = t.forecastEnd ? x(t.forecastEnd) : null;
      return [t.id, { i, x0, x1, xe: Math.max(x1, fx ?? x1), fx, y: HEAD + i * ROW, task: t }];
    }),
  );

  const reveal = (t: RoadmapTask) => {
    const el = scrollRef.current;
    const g = geo.get(t.id);
    if (!el || !g) return;
    const lo = g.x0 - FADE - PAD;
    if (lo < el.scrollLeft) el.scrollTo({ left: Math.max(0, lo), behavior: "smooth" });
  };

  const ticks = Array.from({ length: weeks + 1 }, (_, i) => ({ i, x: PAD + i * weekWidth, label: new Date((d0 + i * 7) * DAY).getUTCDate() }));
  const months: { x: number; label: string }[] = [];
  for (let d = d0; d <= d0 + weeks * 7; d++) {
    const date = new Date(d * DAY);
    if (date.getUTCDate() === 1) months.push({ x: PAD + (d - d0) * ppd, label: MONTHS[date.getUTCMonth()] });
  }
  const todayX = today ? x(today) : null;

  const anim = (cls: string, delay: number): { className?: string; style?: CSSProperties } =>
    animate ? { className: cls, style: { animationDelay: `${delay}s` } } : {};

  const links = tasks.flatMap((t) =>
    (t.dependsOn ?? []).flatMap((id) => {
      const a = geo.get(id);
      const b = geo.get(t.id);
      if (!a || !b) return [];
      const by = b.y + BAR + BAR / 2 - 64;
      let d: string;
      if (a.xe > b.x0 - 8) {
        const sx = b.x0 - 24;
        const ay = a.y + BAR * 2 - 64;
        d = `M${sx} ${ay}V${by - 8}Q${sx} ${by} ${sx + 8} ${by}H${b.x0}`;
      } else {
        const ay = a.y + BAR + BAR / 2 - 64;
        const mx = b.x0 - 20;
        const down = by >= ay ? 1 : -1;
        d = `M${a.xe} ${ay}H${mx - 8}Q${mx} ${ay} ${mx} ${ay + 8 * down}V${by - 8 * down}Q${mx} ${by} ${mx + 8} ${by}H${b.x0}`;
      }
      const isHot = hot(a.task);
      const on = selected ? related.has(a.task.id) && related.has(t.id) && (a.task.id === selected.id || t.id === selected.id) : null;
      const stroke = on ? (isHot ? "rgb(247 153 200 / 0.75)" : "rgb(196 193 240 / 0.75)") : on === false ? "rgb(167 139 250 / 0.22)" : isHot ? "rgb(247 153 200 / 0.4)" : "rgb(167 139 250 / 0.4)";
      return [{ key: `${id}-${t.id}`, d, stroke }];
    }),
  );

  const pop = (() => {
    if (!selected) return null;
    const g = geo.get(selected.id)!;
    const minX = openAt + FADE;
    const maxX = openAt + viewW - FADE - POP_W;
    const left = Math.min(Math.max(g.x0, minX), maxX);
    const above = g.y + BAR - 8 - popH >= 0;
    const top = above ? g.y + BAR - 8 - popH : g.y + BAR * 2 + 8;
    return { left, top };
  })();

  return (
    <section
      {...props}
      ref={rootRef}
      aria-label={text.roadmap || undefined}
      className={cn("relative w-[48.25rem] max-w-full overflow-hidden rounded-[14px] bg-surface ring-card", className)}
      style={{ ...style, height }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 z-20 w-12 rounded-[14px] bg-[linear-gradient(90deg,var(--color-surface),transparent)] transition-opacity duration-200" style={{ opacity: edges.left ? 1 : 0 }} />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 z-20 w-12 bg-[linear-gradient(270deg,var(--color-surface),transparent)] transition-opacity duration-200" style={{ opacity: edges.right ? 1 : 0 }} />
      <div ref={scrollRef} onScroll={sync} className="absolute inset-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="relative h-full overflow-clip" style={{ width: trackW }}>
          <div aria-hidden>
            {ticks.map((t) => (
              <span key={`t${t.i}`} className="absolute top-[22px] h-1.5 w-px -translate-x-1/2 rounded-[0.5px] bg-white/28 opacity-70" style={{ left: t.x }} />
            ))}
            {months.map((m) => (
              <span key={`m${m.x}`} className="absolute top-[17px] z-[1] bg-surface text-[11px] font-medium uppercase leading-4 tracking-[0.44px] tabular-nums text-fg-soft [box-shadow:4px_0_0_0_var(--color-surface)]" style={{ left: m.x + 1 }}>
                {m.label}
              </span>
            ))}
            {ticks.map((t) => (
              <span key={`d${t.i}`} className="absolute top-[37px] z-[1] -translate-x-1/2 bg-surface text-[11px] leading-[18px] tabular-nums text-white/50 light:text-black/45" style={{ left: t.x }}>
                {t.label}
              </span>
            ))}
            {todayX !== null && today && (
              <span className="absolute top-[37px] z-[2] -translate-x-1/2 whitespace-nowrap rounded-[5px] bg-[#b9b6f2] px-1.5 light:bg-[#2b2552] text-[11px] font-medium leading-[18px] tabular-nums text-surface" style={{ left: todayX }}>
                {fmt(today, text.today)}
              </span>
            )}
            {months.map((m) => (
              <span key={`l${m.x}`} className="absolute bottom-0 top-[18px] w-px bg-[repeating-linear-gradient(180deg,rgb(255_255_255/0.08)_0_3px,transparent_3px_7px)] light:bg-[repeating-linear-gradient(180deg,rgb(0_0_0/0.09)_0_3px,transparent_3px_7px)]" style={{ left: m.x }} />
            ))}
            {todayX !== null && <span className="absolute bottom-0 top-[55px] w-px -translate-x-1/2 bg-[#a78bfa]/26 light:bg-[#a593ed]/50" style={{ left: todayX }} />}
          </div>

          <svg aria-hidden className="pointer-events-none absolute left-0 top-16" width={trackW} height={height - 64} fill="none">
            {links.map((l) => (
              <path
                key={l.key}
                d={l.d}
                pathLength={1}
                strokeDasharray={1}
                stroke={l.stroke}
                className={cn("transition-[stroke] duration-[220ms]", animate && "[stroke-dashoffset:1] animate-[ui-draw_0.7s_cubic-bezier(0.32,0.72,0.24,1)_0.7s_forwards]")}
              />
            ))}
          </svg>

          {tasks.map((t) => {
            const g = geo.get(t.id)!;
            const status = t.status ?? "planned";
            const p = status === "done" ? 1 : Math.max(0, Math.min(1, t.progress ?? 0));
            const total = g.xe - g.x0;
            const b = status === "planned" || isQueued(t) ? null : tone[status];
            const live = animate && isLive(t);
            const on = selected?.id === t.id;
            const dim = selected !== null && !related.has(t.id);
            const late = t.forecastEnd ? day(t.forecastEnd) - day(t.end) : 0;
            const fs = g.fx !== null ? Math.max(g.x1 - g.x0, total * p) : null;
            const fw = g.fx !== null && fs !== null ? g.fx - g.x0 - fs : 0;
            const label = anim("animate-[ui-in_0.5s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-y:3px]", 0.2 + g.i * 0.07);
            const grow = anim("animate-[ui-grow-x_0.8s_cubic-bezier(0.32,0.72,0.24,1)_both] [--grow-radius:0px]", 0.1 + g.i * 0.07);
            return (
              <div
                key={t.id}
                className="group/row pointer-events-none absolute left-0 h-[76px] w-full transition-opacity duration-[220ms]"
                style={{ top: g.y, opacity: dim ? 0.4 : 1 }}
              >
                <div className={cn("absolute top-0 flex h-5 items-center whitespace-nowrap", label.className)} style={{ left: g.x0, ...label.style }}>
                  {t.icon && <span className="mr-1.5 flex size-[13px] items-center justify-center text-white/28 [&>svg]:size-[13px]">{t.icon}</span>}
                  <bdi className={cn("text-[12px] font-medium tabular-nums text-white/72 transition-colors duration-200 group-hover/row:text-white", on && "text-white")}>{t.title}</bdi>
                  {b && (
                    <span aria-hidden className={cn("ml-2 flex size-4 items-center justify-center rounded-[50%]", b.badge, b.icon)}>
                      {b.glyph}
                    </span>
                  )}
                  {t.agent && !isQueued(t) && <PixelGlyph agent={t.agent} cells={t.agent.cells ?? ALL} live={live} className="ml-2 mr-0.5" />}
                  {t.agentIcon && !t.agent && <span className="ml-2 flex size-3 items-center justify-center">{t.agentIcon}</span>}
                </div>
                <div className={cn("absolute top-6 h-6", grow.className)} style={{ left: g.x0, width: total, ...grow.style }}>
                  <span
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-[4px] bg-white/4 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.09)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.08)]",
                      on && "[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.18)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.16)]",
                    )}
                    style={{ width: g.x1 - g.x0 }}
                  />
                  {fs !== null && fw > 0 && (
                    <span className="absolute inset-y-0 rounded-r-[4px] bg-[linear-gradient(90deg,transparent,rgb(247_153_200/0.12))]" style={{ left: fs, width: fw }}>
                      <svg aria-hidden className="absolute inset-0 size-full overflow-visible" fill="none">
                        <path
                          d={`M0 0.5H${fw - 4.5}Q${fw - 0.5} 0.5 ${fw - 0.5} 4.5V${BAR - 4.5}Q${fw - 0.5} ${BAR - 0.5} ${fw - 4.5} ${BAR - 0.5}H0`}
                          stroke="#f799c8"
                          strokeDasharray="4 3"
                        />
                      </svg>
                    </span>
                  )}
                  {p > 0 && (
                    <span
                      className={cn("absolute inset-y-0 left-0 rounded-[4px] [box-shadow:inset_0_0_0_1px_rgb(167_139_250/0.32)]", HATCH, live && "animate-[ui-shine_0s_ease]")}
                      style={{ width: total * p }}
                    />
                  )}
                  {p > 0 && status !== "done" && (
                    <span
                      className={cn(
                        "absolute inset-y-0 w-0.5 rounded-[1px]",
                        status === "paused" || status === "needs-you" ? "bg-[#c4c1f0] light:bg-[#5b5585]" : "bg-[#f799c8] light:bg-[#f0529c]",
                        live && "animate-[ui-agent-roadmap-halo_2.4s_ease-out_1.2s_infinite]",
                      )}
                      style={{ left: total * p - 1 }}
                    />
                  )}
                  {t.milestones?.map((m) => {
                    const fade = anim("animate-[ui-fade_0.4s_ease_both]", 0.7 + g.i * 0.07);
                    return (
                      <span
                        key={m.date}
                        title={m.label}
                        className={cn(
                          "absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] [box-shadow:inset_0_0_0_1.5px_#c4c1f0,0_0_0_2px_var(--color-surface)] light:[box-shadow:inset_0_0_0_1.5px_#5b5585,0_0_0_2px_var(--color-surface)]",
                          m.done ? "bg-[#c4c1f0] light:bg-[#5b5585]" : "bg-surface",
                          fade.className,
                        )}
                        style={{ left: x(m.date) - g.x0, ...fade.style }}
                      />
                    );
                  })}
                </div>
                <button
                  type="button"
                  aria-expanded={on}
                  aria-controls={on ? `${uid}-pop` : undefined}
                  aria-label={text.task(t.title, text.statuses[status], Math.round(p * 100), fmt(t.start), fmt(t.end), t.agent?.name, late > 0 ? text.late(late) : undefined)}
                  onFocus={() => reveal(t)}
                  onClick={() => {
                    setSelectedId(on ? null : t.id);
                    onTaskSelect?.(t);
                  }}
                  className="pointer-events-auto absolute -top-0.5 h-[54px] rounded-[6px] outline-offset-0"
                  style={{ left: g.x0 - 4, width: total + 8 }}
                />
              </div>
            );
          })}

          {selected && pop && (
            <Details
              ref={popRef}
              id={`${uid}-pop`}
              task={selected}
              text={text}
              fmt={fmt}
              today={today}
              x={x}
              onAction={onTaskAction}
              style={{ left: pop.left, top: pop.top, visibility: popH ? undefined : "hidden" }}
            />
          )}
        </div>
      </div>
      <style href="ui-agent-roadmap-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
    </section>
  );
}

function Details({
  ref,
  id,
  task: t,
  text,
  fmt,
  today,
  x,
  onAction,
  style,
}: {
  ref: Ref<HTMLDivElement>;
  id: string;
  task: RoadmapTask;
  text: AgentRoadmapLabels;
  fmt: (iso: string) => string;
  today?: string;
  x: (iso: string) => number;
  onAction?: (id: string, task: RoadmapTask) => void;
  style: CSSProperties;
}) {
  const status = t.status ?? "planned";
  const p = status === "done" ? 1 : Math.max(0, Math.min(1, t.progress ?? 0));
  const b = status === "planned" ? null : tone[status];
  const late = t.forecastEnd ? day(t.forecastEnd) - day(t.end) : 0;
  return (
    <div
      ref={ref}
      id={id}
      role="group"
      aria-label={text.details(t.title)}
      className="absolute z-10 w-[272px] animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-[12px] bg-[#2c2c2e] p-3 [--pop-from:0.98] [--pop-y:-4px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_4px_12px_-4px_rgb(0_0_0/0.5)]"
      style={style}
    >
      <div className="flex h-5 items-center">
        {t.agent && (
          <span className="flex size-4 items-center justify-center">
            <PixelGlyph agent={t.agent} cells={isQueued(t) ? QUEUED : (t.agent.cells ?? ALL)} live={isLive(t)} />
          </span>
        )}
        {t.agent && <bdi className="ml-2 text-[13px] font-medium tabular-nums text-white">{t.agent.name}</bdi>}
        {b && (
          <span className="ml-auto flex h-[18px] items-center gap-1 rounded-[10px] bg-white/6 pl-0.5 pr-1.5 text-[12px] font-medium tabular-nums text-white/66 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.1)]">
            <span className={cn("flex size-3.5 items-center justify-center rounded-[50%]", b.pill, b.icon)}>{b.glyph}</span>
            {text.statuses[status]}
          </span>
        )}
      </div>
      <p className="mt-[5.75px] text-[12px] leading-[16.5px] tabular-nums text-white/50 light:text-black/60">
        <b className="font-medium text-white/90">{Math.round(p * 100)}%</b>
        {` ${text.done}${t.detail ? " · " : ""}`}
        {t.detail && <bdi>{t.detail}</bdi>}
      </p>
      {t.history && t.history.length > 1 && <Chart task={t} today={today} x={x} />}
      <dl className="mt-[9.75px] flex flex-col gap-0.5 border-t border-white/10 pt-2 text-[12px] leading-[18px] tabular-nums">
        {t.now && (
          <div className="flex justify-between gap-6">
            <dt className="shrink-0 text-white/50 light:text-black/60">{text.now}</dt>
            <dd className="text-right text-white/90">
              <bdi>{t.now}</bdi>
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-6">
          <dt className="shrink-0 text-white/50 light:text-black/60">{text.target}</dt>
          <dd className="text-right text-white/90">{fmt(t.end)}</dd>
        </div>
        {t.forecastEnd && late > 0 && (
          <div className="flex justify-between gap-6">
            <dt className="shrink-0 text-white/50 light:text-black/60">{text.projected}</dt>
            <dd className="text-right text-white/90">
              {fmt(t.forecastEnd)}
              <span className="text-[#f799c8]">{` · ${text.late(late)}`}</span>
            </dd>
          </div>
        )}
        {status === "done" && (
          <div className="flex justify-between gap-6">
            <dt className="shrink-0 text-white/50 light:text-black/60">{text.finished}</dt>
            <dd className="text-right text-white/90">{fmt(t.finishedAt ?? t.end)}</dd>
          </div>
        )}
      </dl>
      {t.callout && (
        <div className="mt-2.5 flex items-center gap-3 rounded-[8px] bg-[#4fb0fe]/16 px-2.5 py-1.5">
          <bdi className="min-w-0 flex-1 text-[12px] leading-4 tabular-nums text-white/90">{t.callout.text}</bdi>
          {t.callout.action && (
            <button
              type="button"
              onClick={() => onAction?.(t.id, t)}
              className="shrink-0 rounded-[6px] bg-white/10 px-1.5 py-1 text-[12px] font-medium leading-4 tabular-nums text-white [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14)] outline-none focus-visible:[box-shadow:0_0_0_2px_var(--color-accent)]"
            >
              {t.callout.action}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Chart({ task: t, today, x }: { task: RoadmapTask; today?: string; x: (iso: string) => number }) {
  const W = 248;
  const H = 64;
  const top = 6;
  const bottom = 60;
  const x0 = x(t.start);
  const xe = x(t.forecastEnd ?? t.end);
  const span = Math.max(1, xe - x0);
  const sx = (px: number) => ((px - x0) / span) * W;
  const sy = (v: number) => bottom - v * (bottom - top);
  const h = t.history ?? [];
  const nowX = today ? Math.min(W, Math.max(0, sx(x(today)))) : W;
  const pts = h.map((v, i) => [(i / (h.length - 1)) * nowX, sy(v)] as const);
  const line = pts.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(1)} ${b.toFixed(1)}`).join("");
  const [lx, ly] = pts[pts.length - 1];
  const targetX = sx(x(t.end));
  const isLate = !!t.forecastEnd;
  const gid = useId();
  return (
    <svg aria-hidden className="mt-[9.75px] block" width={W} height={H} viewBox={`0 0 ${W} ${H}`} fill="none">
      <defs>
        <linearGradient id={`${gid}a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a78bfa" stopOpacity="0.35" />
          <stop offset="1" stopColor="#a78bfa" stopOpacity="0.08" />
        </linearGradient>
        <linearGradient id={`${gid}l`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c4c1f0" stopOpacity="0.3" />
          <stop offset="1" stopColor="#c4c1f0" />
        </linearGradient>
        <linearGradient id={`${gid}p`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f799c8" stopOpacity="0" />
          <stop offset="1" stopColor="#f799c8" stopOpacity="0.18" />
        </linearGradient>
        <pattern id={`${gid}h`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#a78bfa" strokeOpacity="0.3" />
        </pattern>
      </defs>
      <line x1="0" x2={W} y1={top} y2={top} stroke="white" strokeOpacity="0.08" />
      <line x1="0" x2={W} y1={bottom} y2={bottom} stroke="white" strokeOpacity="0.08" />
      {isLate && <path d={`M${lx} ${top}H${W}L${lx} ${ly}Z`} fill={`url(#${gid}p)`} />}
      <path d={`${line}V${bottom}H0Z`} fill={`url(#${gid}a)`} />
      <path d={`${line}V${bottom}H0Z`} fill={`url(#${gid}h)`} />
      <path d={line} stroke={`url(#${gid}l)`} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1={isLate ? targetX : W - 0.5} x2={isLate ? targetX : W - 0.5} y1={top} y2={bottom} stroke="white" strokeOpacity="0.45" strokeDasharray="2 2" />
      <path d={`M${lx} ${ly}L${W} ${top}`} stroke={isLate ? "#f799c8" : "white"} strokeOpacity={isLate ? 1 : 0.3} strokeWidth="1.5" strokeDasharray="4 3" />
      <circle cx={lx} cy={ly} r="2.5" fill="#f799c8" stroke="#2c2c2e" strokeWidth="1" />
    </svg>
  );
}
