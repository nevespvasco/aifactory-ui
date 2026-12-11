import { useEffect, useState, type ReactNode } from "react";
import { Activity, Check, Pause } from "lucide-react";
import { cn } from "@/lib/cn";

export type RoadmapStatus = "on-track" | "behind" | "at-risk" | "paused" | "done" | "planned";

export interface RoadmapMilestone {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  label?: string;
  done?: boolean;
}

export interface RoadmapTask {
  id: string;
  title: string;
  /** Small icon before the title. */
  icon?: ReactNode;
  /** Glyph of the agent that owns the task. */
  agentIcon?: ReactNode;
  /** ISO dates (YYYY-MM-DD). */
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
}

export interface AgentRoadmapProps {
  tasks: RoadmapTask[];
  /** First day shown, ISO date. Ticks fall every 7 days from here. */
  start: string;
  /** Number of weeks shown. */
  weeks?: number;
  /** Today, ISO date. Draws the "now" marker. */
  today?: string;
  /** Pixels per week. */
  weekWidth?: number;
  /** Grow the bars in on mount. */
  animate?: boolean;
  onTaskSelect?: (task: RoadmapTask) => void;
  className?: string;
}

const DAY = 86400000;
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LEFT = 23.5;
const ROW = 62;
const TOP = 104;
const BAR = 23.5;

const badge: Record<Exclude<RoadmapStatus, "planned">, { cls: string; label: string; icon: ReactNode }> = {
  "on-track": { cls: "bg-[#1f3a2b] text-[#5fd08f]", label: "On track", icon: <Activity className="size-[10px]" strokeWidth={2.5} /> },
  behind: { cls: "bg-[#44301c] text-[#f0983e]", label: "Behind", icon: <Activity className="size-[10px]" strokeWidth={2.5} /> },
  "at-risk": { cls: "bg-[#4a2224] text-[#f0625f]", label: "At risk", icon: <Activity className="size-[10px]" strokeWidth={2.5} /> },
  paused: { cls: "bg-[#1f3350] text-[#5aa2f2]", label: "Paused", icon: <Pause className="size-[8px] fill-current" strokeWidth={1} /> },
  done: { cls: "bg-[#2e2c52] text-[#a79df5]", label: "Done", icon: <Check className="size-[10px]" strokeWidth={3} /> },
};
const HATCH = "repeating-linear-gradient(135deg, rgb(150 135 230 / 0.2) 0 1px, transparent 1px 6px)";

/** Gantt-style roadmap of long-running agent work: progress, slips, milestones and dependencies against today. */
export function AgentRoadmap({ tasks, start, weeks = 23, today, weekWidth = 36, animate = true, onTaskSelect, className }: AgentRoadmapProps) {
  const [intro, setIntro] = useState(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return setIntro(1);
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / 900);
      setIntro(1 - Math.pow(1 - p, 3));
      if (p >= 1) window.clearInterval(id);
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [animate]);

  const d0 = day(start);
  const ppd = weekWidth / 7;
  const x = (iso: string) => LEFT + (day(iso) - d0) * ppd;
  const height = TOP + tasks.length * ROW - 12;
  const todayDay = today ? day(today) : null;
  const todayX = today ? x(today) : null;

  const ticks = Array.from({ length: weeks }, (_, i) => {
    const date = new Date((d0 + i * 7) * DAY);
    return { i, x: LEFT + i * weekWidth, label: date.getUTCDate(), hidden: todayDay !== null && Math.abs(d0 + i * 7 - todayDay) < 4 };
  });
  const months: { x: number; label: string }[] = [];
  for (let d = d0; d < d0 + weeks * 7; d++) {
    const date = new Date(d * DAY);
    if (date.getUTCDate() === 1) months.push({ x: LEFT + (d - d0) * ppd, label: MONTHS[date.getUTCMonth()] });
  }

  const geo = new Map(tasks.map((t, i) => [t.id, { x0: x(t.start), x1: x(t.end), y: TOP + i * ROW, task: t }]));
  const todayLabel = today ? `${MONTHS[new Date(day(today) * DAY).getUTCMonth()]} ${new Date(day(today) * DAY).getUTCDate()}` : "";

  return (
    <section
      aria-label="Roadmap"
      className={cn(
        "relative w-[772px] max-w-full overflow-hidden rounded-2xl border border-line bg-[#1c1c1e] shadow-card [mask-image:linear-gradient(90deg,transparent,#000_37px,#000_calc(100%-94px),transparent)]",
        className,
      )}
      style={{ height }}
    >
      <div aria-hidden className="absolute inset-0">
        {ticks.map((t) => (
          <span key={t.i} className="absolute top-[20px] h-[9px] w-px bg-white/[0.14]" style={{ left: t.x }} />
        ))}
        {months.map((m) => (
          <span key={m.x}>
            <span className="absolute top-[17px] bg-[#1c1c1e] pl-[1px] pr-[5px] text-[11.5px] font-medium uppercase leading-4 tracking-[0.05em] text-muted" style={{ left: m.x }}>
              {m.label}
            </span>
            <span className="absolute bottom-0 top-[54px] w-px bg-[repeating-linear-gradient(180deg,rgb(255_255_255/0.09)_0_3px,transparent_3px_6px)]" style={{ left: m.x }} />
          </span>
        ))}
        {ticks.map((t) =>
          t.hidden ? null : (
            <span key={t.i} className="absolute top-[37px] -translate-x-1/2 text-[12px] leading-[18px] tabular-nums text-subtle" style={{ left: t.x }}>
              {t.label}
            </span>
          ),
        )}
        {todayX !== null && (
          <>
            <span className="absolute bottom-0 top-[54px] w-px bg-[#4f4a80]" style={{ left: todayX }} />
            <span className="absolute top-[37px] -translate-x-1/2 whitespace-nowrap rounded-[6px] bg-[#b9b1f7] px-[6px] text-[12px] font-medium leading-[18px] text-[#1c1a30]" style={{ left: todayX }}>
              {todayLabel}
            </span>
          </>
        )}
      </div>

      {/* Dependencies */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full transition-opacity duration-500" fill="none" strokeWidth="1" opacity={intro >= 1 ? 1 : 0}>
        {tasks.flatMap((t) =>
          (t.dependsOn ?? []).map((id) => {
            const a = geo.get(id);
            const b = geo.get(t.id);
            if (!a || !b) return null;
            const by = b.y + BAR / 2;
            const hot = a.task.status === "at-risk" || a.task.status === "behind";
            const stroke = hot ? "#7d4763" : "#484272";
            if (a.x1 + 8 > b.x0) {
              // Successor starts at or before the predecessor's end: drop down from under the bar.
              const sx = Math.min(a.x1, b.x0) - 24;
              return <path key={`${id}-${t.id}`} d={`M${sx} ${a.y + BAR}V${by - 8}q0 8 8 8H${b.x0}`} stroke={stroke} />;
            }
            const mx = Math.min(a.x1 + 32, b.x0 - 8);
            const ay = a.y + BAR / 2;
            return <path key={`${id}-${t.id}`} d={`M${a.x1} ${ay}H${mx - 6}q6 0 6 6V${by - 6}q0 6 6 6H${b.x0}`} stroke={stroke} />;
          }),
        )}
      </svg>

      <ul>
        {tasks.map((t) => {
          const g = geo.get(t.id)!;
          const w = g.x1 - g.x0;
          const status = t.status ?? "planned";
          const p = status === "done" ? 1 : Math.max(0, Math.min(1, t.progress ?? 0));
          const b = status === "planned" ? null : badge[status];
          const marker = status === "paused" ? "#bdb5f7" : "#f27ab1";
          const fx = t.forecastEnd ? x(t.forecastEnd) : null;
          return (
            <li key={t.id}>
              <div className="absolute flex h-5 items-center gap-[7px] whitespace-nowrap" style={{ left: g.x0, top: g.y - 24 }}>
                {t.icon && <span className="flex size-3 items-center justify-center text-subtle">{t.icon}</span>}
                <span className="text-[12px] font-medium text-fg-soft">{t.title}</span>
                {b && (
                  <span title={b.label} className={cn("ml-[2px] flex size-4 items-center justify-center rounded-full", b.cls)}>
                    {b.icon}
                    <span className="sr-only">{b.label}</span>
                  </span>
                )}
                {t.agentIcon && (
                  <span className={cn("ml-[3px] flex size-3 items-center justify-center", status !== "done" && status !== "planned" && status !== "paused" && "animate-pulse-soft")}>
                    {t.agentIcon}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onTaskSelect?.(t)}
                aria-label={`${t.title}: ${b?.label ?? "Planned"}, ${Math.round(p * 100)}% done, ${t.start} to ${t.forecastEnd ?? t.end}`}
                className="group absolute rounded-[5px] outline-offset-2"
                style={{ left: g.x0, top: g.y, width: (fx ?? g.x1) - g.x0, height: BAR }}
              >
                <span
                  className="absolute inset-y-0 left-0 overflow-hidden rounded-[5px] border border-white/[0.05] bg-[#242426] transition-colors group-hover:bg-[#29292c]"
                  style={{ width: w * intro }}
                >
                  {p > 0 && (
                    <span
                      className={cn("absolute inset-y-0 left-0 border-[#4d4780] bg-[#2a2740]", p >= 1 ? "rounded-[5px] border" : "rounded-l-[5px] border-y border-l")}
                      style={{ width: w * p, backgroundImage: HATCH }}
                    >
                      {status !== "done" && status !== "paused" && (
                        <span className="absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_35%,rgb(190_175_255/0.13)_50%,transparent_65%)] bg-[length:200%_100%] [animation-duration:3s]" />
                      )}
                    </span>
                  )}
                </span>
                {status !== "done" && p > 0 && intro >= p && (
                  <span className="absolute inset-y-0 w-[2.5px] -translate-x-1/2 rounded-full" style={{ left: w * p, background: marker }} />
                )}
                {fx !== null && (
                  <span
                    className="absolute inset-y-0 rounded-r-[5px] border border-l-0 border-dashed border-[#e86aa0] bg-[linear-gradient(90deg,rgb(232_106_160/0.03),rgb(232_106_160/0.16))] transition-opacity duration-500"
                    style={{ left: w, width: fx - g.x1, opacity: intro >= 1 ? 1 : 0 }}
                  />
                )}
                {t.milestones?.map((m) => (
                  <span
                    key={m.date}
                    title={m.label}
                    className={cn(
                      "absolute top-1/2 size-[9px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1.5px] border-[1.5px] border-[#c9c2fa] shadow-[0_0_0_1.5px_#1c1c1e] transition-opacity duration-300",
                      m.done ? "bg-[#c9c2fa]" : "bg-[#1c1c1e]",
                    )}
                    style={{ left: x(m.date) - g.x0, opacity: intro >= 1 ? 1 : 0 }}
                  />
                ))}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
