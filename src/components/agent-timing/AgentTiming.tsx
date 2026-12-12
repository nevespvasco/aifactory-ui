import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface TimingSegment {
  /** Start, in seconds from the beginning of the run. */
  start: number;
  /** End, in seconds. */
  end: number;
  /** `think` draws the low level, `tool` the high level of the waveform. */
  kind: "think" | "tool";
  /** What the agent is doing, or the tool name. */
  label: string;
}

export interface TimingLane {
  /** Stable id. */
  id: string;
  /** Agent name. */
  name: string;
  /** Any CSS colour; used for the waveform and the glyph. */
  color: string;
  /** Custom mark instead of the default dot glyph. */
  icon?: ReactNode;
  /** Activity, in time order and without overlaps. A lane without segments (e.g. "You") only anchors hand-offs. */
  segments?: TimingSegment[];
}

export interface TimingHandoff {
  /** Lane that hands off. */
  from: string;
  /** Lane that takes over. */
  to: string;
  /** When, in seconds. */
  at: number;
}

export interface AgentTimingProps {
  /** Task title. */
  title: string;
  /** Lanes from top to bottom. */
  lanes: TimingLane[];
  /** Dashed links between lanes. */
  handoffs?: TimingHandoff[];
  /** Length of the time axis in seconds. */
  duration?: number;
  /** Seconds between axis ticks. */
  tickEvery?: number;
  /** Playhead position in seconds (controlled). Defaults to the end when not auto-playing. */
  time?: number;
  /** Moves the playhead on its own from `time` (or 0). */
  autoPlay?: boolean;
  /** Run-seconds per real second while auto-playing. */
  speed?: number;
  /** Stops auto-play at this time (defaults to the end of the last segment). */
  playUntil?: number;
  /** Called as the playhead moves during auto-play. */
  onTimeChange?: (time: number) => void;
  /** Status text of lanes that are doing nothing. */
  idleLabel?: string;
  /** Shown before anything has happened. */
  emptyLabel?: string;
  className?: string;
}

const CHART_W = 566;
const FIRST_LANE = 52;
const LANE = 64;
const LEVEL = { think: 22, tool: 39 } as const;
const R = 5;
const IDLE_GAP = 2;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Orthogonal polyline → path with rounded corners. */
function roundedPath(points: [number, number][], r: number) {
  if (points.length < 2) return "";
  let d = `M${points[0]![0]} ${points[0]![1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i - 1]!;
    const [cx, cy] = points[i]!;
    const [nx, ny] = points[i + 1]!;
    const inLen = Math.hypot(cx - px, cy - py);
    const outLen = Math.hypot(nx - cx, ny - cy);
    const rr = Math.min(r, inLen / 2, outLen / 2);
    const ax = cx - ((cx - px) / inLen) * rr;
    const ay = cy - ((cy - py) / inLen) * rr;
    const bx = cx + ((nx - cx) / outLen) * rr;
    const by = cy + ((ny - cy) / outLen) * rr;
    d += `L${ax} ${ay}Q${cx} ${cy} ${bx} ${by}`;
  }
  const last = points[points.length - 1]!;
  return `${d}L${last[0]} ${last[1]}`;
}

function Glyph({ color, active, seed }: { color: string; active: boolean; seed: number }) {
  // Nine dots; which ones are lit differs per lane so agents are told apart at a glance.
  const patterns = [0b111111111, 0b000111101, 0b101010010, 0b111111111, 0b101010101, 0b110110011];
  const bits = patterns[seed % patterns.length]!;
  return (
    <span aria-hidden className={cn("grid shrink-0 grid-cols-3 gap-[1.5px] transition-opacity duration-300", !active && "opacity-80")}>
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className="size-[0.25rem] rounded-[1px]"
          style={{ background: color, opacity: (bits >> (8 - i)) & 1 ? 1 : 0.22 }}
        />
      ))}
    </span>
  );
}

/** Timing diagram of a multi-agent run: one waveform per agent (idle, thinking, tool call) with a moving playhead. */
export function AgentTiming({
  title,
  lanes,
  handoffs = [],
  duration = 46,
  tickEvery = 10,
  time: timeProp,
  autoPlay = false,
  speed = 2.8,
  playUntil,
  onTimeChange,
  idleLabel = "Idle",
  emptyLabel = "Nothing happened yet",
  className,
}: AgentTimingProps) {
  const uid = useId().replace(/:/g, "");
  // Design width of the chart row = the card's content box at its own width (45rem minus the 1px borders).
  const fit = useFitScale<HTMLDivElement>(718);
  const reduced = useReducedMotion();
  const lastEnd = Math.max(0, ...lanes.flatMap((l) => (l.segments ?? []).map((s) => s.end)));
  const stopAt = Math.min(duration, playUntil ?? lastEnd);
  const [auto, setAuto] = useState(timeProp ?? 0);
  const cb = useRef(onTimeChange);
  cb.current = onTimeChange;

  useEffect(() => {
    if (!autoPlay) return;
    if (reduced) {
      setAuto(stopAt);
      return;
    }
    const from = timeProp ?? 0;
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(stopAt, from + ((now - t0) / 1000) * speed);
      setAuto(t);
      cb.current?.(t);
      if (t < stopAt) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay, speed, stopAt, timeProp, reduced]);

  const t = autoPlay ? auto : Math.min(duration, timeProp ?? lastEnd);
  const x = (s: number) => (s / duration) * CHART_W;
  const base = (i: number) => FIRST_LANE + LANE * i;
  const height = base(lanes.length - 1);
  const px = x(t);
  const laneIndex = (id: string) => lanes.findIndex((l) => l.id === id);
  const current = (l: TimingLane) => (l.segments ?? []).find((s) => t >= s.start && t < s.end);
  const toolCalls = lanes.filter((l) => current(l)?.kind === "tool").length;
  const ticks = Array.from({ length: Math.floor(duration / tickEvery) + 1 }, (_, i) => i * tickEvery);

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className={cn("w-[45rem] max-w-full rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      <header className="flex h-[2.625rem] items-center px-4 pt-[0.375rem]">
        <h3 id={`${uid}-title`} className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-fg">{title}</h3>
        {toolCalls > 0 && (
          <p className="mr-[0.875rem] animate-fade-in text-[0.75rem] text-[#8e8e90]">
            <span className="font-medium text-fg">{toolCalls}</span> tool {toolCalls === 1 ? "call" : "calls"}
          </p>
        )}
        <p className="text-[0.8125rem] font-medium tabular-nums text-fg" aria-label={`Elapsed ${fmt(t)}`}>{fmt(t)}</p>
      </header>

      <div ref={fit.ref} className="relative flex pl-4 pr-[1.125rem]" style={fit.style}>
        <ul className="w-[7.5rem] shrink-0" style={{ height }}>
          {lanes.map((l, i) => {
            const seg = current(l);
            const hasWork = (l.segments?.length ?? 0) > 0;
            return (
              <li key={l.id} className="flex items-start gap-[0.625rem]" style={{ height: i === 0 ? FIRST_LANE : LANE, paddingTop: (i === 0 ? FIRST_LANE : LANE) - 36 }}>
                <span className="mt-[1px] flex w-[0.9375rem] shrink-0 justify-center">
                  {l.icon ?? <Glyph color={l.color} active={!!seg} seed={i} />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[0.8125rem] font-medium leading-4 text-fg">{l.name}</p>
                  {hasWork && (
                    <p
                      className="mt-[1px] truncate text-[0.71875rem] leading-4 transition-colors duration-200"
                      style={{ color: seg ? (seg.kind === "tool" ? l.color : "#b4b4b6") : "var(--color-subtle)" }}
                    >
                      {seg ? seg.label : idleLabel}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="relative" style={{ width: CHART_W, height: height + 48 }}>
          <svg
            role="img"
            aria-label={`Timing diagram at ${fmt(t)}`}
            width={CHART_W}
            height={height + 8}
            viewBox={`0 0 ${CHART_W} ${height + 8}`}
            fill="none"
            className="absolute left-0 top-0 overflow-visible"
          >
            <defs>
              <clipPath id={`${uid}-clip`}>
                <rect x="-6" y="-4" width={px + 6} height={height + 12} />
              </clipPath>
              {lanes.map((l) => (
                <linearGradient key={l.id} id={`${uid}-g-${l.id}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={l.color} stopOpacity=".26" />
                  <stop offset="1" stopColor={l.color} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>

            {ticks.slice(1).map((s) => (
              <line key={s} x1={x(s)} x2={x(s)} y1="0" y2={height} stroke="#262628" strokeWidth="1" />
            ))}
            {lanes.map((l, i) => (
              <line key={l.id} x1="0" x2={CHART_W} y1={base(i)} y2={base(i)} stroke="#343338" strokeWidth="1" />
            ))}

            {handoffs.map((h) => {
              if (t <= h.at) return null;
              const a = laneIndex(h.from);
              const b = laneIndex(h.to);
              if (a < 0 || b < 0) return null;
              const color = lanes[a]!.segments?.length ? lanes[a]!.color : "#e6e6e8";
              return (
                <g key={`${h.from}-${h.to}-${h.at}`} className="animate-fade-in">
                  <line x1={x(h.at) + 2.5} x2={x(h.at) + 2.5} y1={base(a)} y2={base(b)} stroke={color} strokeWidth="1" strokeDasharray="2.5 3" opacity=".85" />
                  <circle cx={x(h.at) + 2.5} cy={base(b)} r="2.5" fill="#1c1c1e" stroke={color} strokeWidth="1.25" />
                </g>
              );
            })}

            <g clipPath={`url(#${uid}-clip)`}>
              {lanes.map((l, i) => {
                const segs = l.segments ?? [];
                if (!segs.length) return null;
                const y0 = base(i);
                const startAt = handoffs.find((h) => h.to === l.id)?.at ?? segs[0]!.start;
                // A lane that pauses for longer than IDLE_GAP goes quiet: its line stops and picks up again later.
                const runs: [number, number][][] = [];
                let pts: [number, number][] = [[x(startAt) + 2.5, y0]];
                let level = 0;
                segs.forEach((s, k) => {
                  const target = LEVEL[s.kind];
                  if (level !== target) {
                    pts.push([x(s.start) + 2.5, y0 - level], [x(s.start) + 2.5, y0 - target]);
                    level = target;
                  }
                  const next = segs[k + 1];
                  if (!next || next.start > s.end) {
                    pts.push([x(s.end), y0 - level], [x(s.end), y0]);
                    level = 0;
                    if (!next || next.start - s.end > IDLE_GAP) {
                      pts.push([x(s.end) + 5, y0]);
                      runs.push(pts);
                      if (next) pts = [[x(next.start) - 3, y0]];
                    }
                  }
                });
                return (
                  <g key={l.id}>
                    {runs.map((run, r) => {
                      const d = roundedPath(run, R);
                      const first = run[0]!;
                      const lastPt = run[run.length - 1]!;
                      return (
                        <g key={r}>
                          <path d={`${d}L${lastPt[0]} ${y0}L${first[0]} ${y0}Z`} fill={`url(#${uid}-g-${l.id})`} />
                          <path d={d} stroke={l.color} strokeWidth="1.5" strokeLinejoin="round" />
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </g>

            {/* playhead */}
            <line x1={px} x2={px} y1="-2" y2={height + 16} stroke="#3c517e" strokeWidth="1" />
            {lanes.map((l, i) => {
              const segs = l.segments ?? [];
              if (!segs.length) return null;
              const startAt = handoffs.find((h) => h.to === l.id)?.at ?? segs[0]!.start;
              if (t <= startAt) return null;
              const prev = [...segs].reverse().find((sg) => sg.start <= t);
              const upcoming = segs.find((sg) => sg.start > t);
              const quiet = prev ? t > prev.end + 0.4 && (!upcoming || upcoming.start - prev.end > IDLE_GAP) : false;
              if (quiet) return null;
              const seg = current(l);
              const y = base(i) - (seg ? LEVEL[seg.kind] : 0);
              return (
                <g key={l.id}>
                  <circle cx={px} cy={y} r="6" fill={l.color} opacity=".18" />
                  <circle cx={px} cy={y} r="2.5" fill={l.color} />
                </g>
              );
            })}
          </svg>

          {/* segment labels */}
          {lanes.map((l, i) =>
            (l.segments ?? []).map((s) => {
              const left = x(s.start) + 2.5;
              const visible = Math.min(x(s.end), px) - left;
              if (visible < 26 || x(s.end) - left < 36) return null;
              return (
                <span
                  key={`${l.id}-${s.start}`}
                  aria-hidden
                  className="pointer-events-none absolute animate-fade-in truncate text-[0.6875rem] leading-[0.875rem]"
                  style={{
                    left: left + 7,
                    top: base(i) - LEVEL[s.kind] + 4,
                    width: Math.max(0, Math.min(x(s.end) - left, visible) - 11),
                    color: s.kind === "tool" ? l.color : "#a9a9ab",
                    filter: s.kind === "tool" ? "brightness(1.25)" : undefined,
                  }}
                >
                  {s.label}
                </span>
              );
            }),
          )}

          {t <= 0 && (
            <p className="absolute inset-x-0 text-center text-[0.75rem] text-[#8e8e90]" style={{ top: base(2) - 2 }}>
              {emptyLabel}
            </p>
          )}

          {/* time axis */}
          <div className="absolute inset-x-0" style={{ top: height + 17 }} aria-hidden>
            {ticks.map((s, i) => (
              <span
                key={s}
                className="absolute text-[0.71875rem] tabular-nums leading-[1.125rem] text-subtle transition-opacity duration-150"
                style={{ left: x(s), transform: i === 0 ? undefined : "translateX(-50%)", opacity: Math.abs(x(s) - px) < (i === 0 ? 38 : 30) ? 0 : 1 }}
              >
                {fmt(s)}
              </span>
            ))}
            <span
              className="absolute -translate-x-1/2 rounded-[0.3125rem] bg-[#1a2b3b] px-[0.375rem] text-[0.71875rem] font-medium tabular-nums leading-[1.125rem] text-[#72c1fc]"
              style={{ left: Math.max(18, px) }}
            >
              {fmt(t)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
