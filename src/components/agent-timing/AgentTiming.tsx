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
  /** Opacity of the lit glyph dots. */
  glyphOpacity?: number;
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
  /** What was handed over, shown in the hand-off tooltip. */
  task?: string;
}

export interface AgentTimingLabels {
  /** Singular and plural "tool call" counter text. */
  toolCall: string;
  toolCalls: string;
  elapsed: (time: string) => string;
  diagram: (time: string) => string;
  handoff: (from: string, to: string, task: string, time: string) => string;
  handedOver: (time: string) => string;
}

const defaultLabels: AgentTimingLabels = {
  toolCall: "tool call",
  toolCalls: "tool calls",
  elapsed: (time) => `Elapsed ${time}`,
  diagram: (time) => `Timing diagram at ${time}`,
  handoff: (from, to, task, time) => `${from} handed “${task}” to ${to} at ${time}`,
  handedOver: (time) => `Handed over at ${time}`,
};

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
  /** Texts of the component (translatable). */
  labels?: Partial<AgentTimingLabels>;
  className?: string;
}

const CHART_W = 566;
const FIRST_LANE = 52;
const LANE = 64;
const LEVEL = { think: 22, tool: 39 } as const;
const R = 5;
const IDLE_GAP = 2;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const fmtNear = (s: number) => fmt(Math.round(s));
const lighter = (c: string) => `color-mix(in srgb, color-mix(in srgb, ${c}, white 30%), transparent 11%)`;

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

function Glyph({ color, opacity, pulse, paused, seed }: { color: string; opacity: number; pulse: boolean; paused: boolean; seed: number }) {
  // Nine cells; which ones are lit differs per lane so agents are told apart at a glance.
  const patterns = [0b111111111, 0b000111101, 0b101101010, 0b111111111, 0b101010101, 0b111010111];
  const bits = patterns[seed % patterns.length]!;
  return (
    <span aria-hidden className="grid shrink-0 grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => {
        const lit = (bits >> (8 - i)) & 1;
        if (!lit) return <span key={i} className="size-[3px]" />;
        const row = Math.floor(i / 3);
        const col = i % 3;
        return (
          <i
            key={i}
            className={cn("size-[3px] rounded-[1px] transition-opacity duration-200", pulse && !paused && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
            style={{ background: `color-mix(in srgb, ${color}, transparent ${Math.round((1 - opacity) * 100)}%)`, animationDelay: pulse && !paused ? `${(row + col) * 0.12}s` : undefined }}
          />
        );
      })}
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
  labels,
  className,
}: AgentTimingProps) {
  const L = { ...defaultLabels, ...labels };
  const [pinned, setPinned] = useState<number | null>(null);
  const [hot, setHot] = useState<number | null>(null);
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
    const t0 = performance.now();
    const step = () => {
      const t = Math.min(stopAt, from + ((performance.now() - t0) / 1000) * speed);
      setAuto(t);
      cb.current?.(t);
      if (t >= stopAt) window.clearInterval(id);
    };
    const id = window.setInterval(step, 16);
    return () => window.clearInterval(id);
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

  const shown = pinned ?? hot;
  const handoffAt = (i: number) => {
    const h = handoffs[i]!;
    return { h, a: laneIndex(h.from), b: laneIndex(h.to) };
  };
  const tipPos = (() => {
    if (shown == null) return null;
    const { h, a, b } = handoffAt(shown);
    if (a < 0 || b < 0) return null;
    return { left: x(h.at) + 2.5, top: base(Math.max(a, b)) + 8 };
  })();
  const tipHandoff = shown != null ? handoffs[shown] : undefined;
  const nearTick = (s: number, i: number) => Math.abs(x(s) - px) < (i === 0 ? 38 : 30);

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className={cn("w-[45rem] max-w-full rounded-[10px] bg-surface ring-card-soft", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setPinned(null);
      }}
    >
      <header className="flex h-[2.625rem] items-center px-4 pt-[0.375rem]">
        <h3 id={`${uid}-title`} className="min-w-0 flex-1 truncate text-[13px] font-medium text-white">{title}</h3>
        {toolCalls > 0 && (
          <p className="mr-[18.5px] text-[12px] tabular-nums text-white/50 light:text-black/60">
            <b className="font-medium text-white/90">{toolCalls}</b> {toolCalls === 1 ? L.toolCall : L.toolCalls}
          </p>
        )}
        <p className="text-[12px] font-medium tabular-nums text-white/90" aria-label={L.elapsed(fmtNear(t))}>{fmtNear(t)}</p>
      </header>

      <div ref={fit.ref} className="relative flex pl-4 pr-[1.125rem]" style={fit.style}>
        <ul className="w-[7.5rem] shrink-0" style={{ height }}>
          {lanes.map((l, i) => {
            const seg = current(l);
            const hasWork = (l.segments?.length ?? 0) > 0;
            const target = shown != null && handoffAt(shown).b === i;
            return (
              <li key={l.id} className="flex items-start gap-[0.625rem]" style={{ height: i === 0 ? FIRST_LANE : LANE, paddingTop: (i === 0 ? FIRST_LANE : LANE) - 36 }}>
                <span className="mt-[2px] flex w-[0.9375rem] shrink-0 justify-start pl-[3px]">
                  {l.icon ?? <Glyph color={l.color} opacity={l.glyphOpacity ?? 0.85} pulse={!!seg} paused={pinned != null && target} seed={i} />}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium leading-4 text-white/90">{l.name}</p>
                  {hasWork && (
                    <p
                      className={cn("mt-[1px] truncate text-[11.5px] leading-4 transition-colors duration-200", !seg && "text-white/50 light:text-black/60", seg && seg.kind !== "tool" && "text-white/62")}
                      style={seg && seg.kind === "tool" ? { color: lighter(l.color) } : undefined}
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
          {ticks.slice(1).map((s) => (
            <span key={s} aria-hidden className="absolute top-0 w-px bg-white/5" style={{ left: x(s) - 0.5, height: height + 16 }} />
          ))}
          {lanes.map((l, i) => (
            <span key={l.id} aria-hidden className="absolute left-0 h-px bg-white/12" style={{ top: base(i) - 0.5, width: CHART_W }} />
          ))}

          <svg
            role="img"
            aria-label={L.diagram(fmtNear(t))}
            width={CHART_W}
            height={height + 12}
            viewBox={`0 0 ${CHART_W} ${height + 12}`}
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

            <style href="ui-agent-timing-pulse" precedence="default">
              {"@keyframes ui-agent-timing-pulse{from{opacity:.45;transform:scale(1)}to{opacity:0;transform:scale(3)}}"}
            </style>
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
                <g key={`${l.id}-${seg?.kind ?? "idle"}`}>
                  <circle
                    cx={px}
                    cy={y}
                    r="9"
                    fill={l.color}
                    className="animate-[ui-agent-timing-pulse_1.8s_cubic-bezier(0.32,0.72,0.24,1)_infinite]"
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  />
                  <circle cx={px} cy={y} r="2.5" fill={l.color} />
                </g>
              );
            })}
          </svg>

          <span
            aria-hidden
            className="pointer-events-none absolute top-0 w-px"
            style={{ left: px - 0.5, height: height + 18, background: "linear-gradient(rgba(0,0,0,0), rgb(60 81 126 / 0.9))" }}
          />

          {handoffs.map((h, hi) => {
            if (t <= h.at) return null;
            const a = laneIndex(h.from);
            const b = laneIndex(h.to);
            if (a < 0 || b < 0) return null;
            const color = lanes[a]!.segments?.length ? lanes[a]!.color : "#e6e6e8";
            const time = fmt(h.at);
            const lo = Math.min(base(a), base(b));
            const hi2 = Math.max(base(a), base(b));
            return (
              <button
                key={`${h.from}-${h.to}-${h.at}`}
                type="button"
                aria-label={L.handoff(lanes[a]!.name, lanes[b]!.name, h.task ?? title, time)}
                aria-expanded={shown === hi}
                className="absolute cursor-pointer outline-none"
                style={{ left: x(h.at) + 2.5 - 5, top: lo - 4, width: 10, height: hi2 - lo + 8 }}
                onMouseEnter={() => setHot(hi)}
                onMouseLeave={() => setHot(null)}
                onFocus={() => setHot(hi)}
                onBlur={() => {
                  setHot(null);
                  setPinned(null);
                }}
                onClick={() => setPinned((p) => (p === hi ? null : hi))}
              >
                <svg width="10" height={hi2 - lo + 8} fill="none" className="overflow-visible" aria-hidden>
                  <line x1="5" x2="5" y1="4" y2={hi2 - lo + 4} stroke={color} strokeWidth="1" strokeDasharray="2.5 3" opacity=".85" />
                  <circle cx="5" cy={hi2 - lo + 4} r="2.5" fill="#1c1c1e" stroke={color} strokeWidth="1.25" className="animate-[ui-fade_0.2s_ease_both]" />
                </svg>
              </button>
            );
          })}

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
                  className={cn("pointer-events-none absolute truncate text-[11px] leading-[14px]", s.kind === "tool" ? "font-medium" : "text-white/62")}
                  style={{
                    left: left + (s.kind === "tool" ? 4.5 : 7),
                    top: base(i) - LEVEL[s.kind] + 3,
                    width: Math.max(0, Math.min(x(s.end) - left, visible) - 11),
                    color: s.kind === "tool" ? lighter(l.color) : undefined,
                  }}
                >
                  {s.label}
                </span>
              );
            }),
          )}

          {t <= 0 && (
            <p className="absolute inset-x-0 text-center text-[0.75rem] text-white/50 light:text-black/60" style={{ top: base(2) - 2 }}>
              {emptyLabel}
            </p>
          )}

          {tipPos && tipHandoff && (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 w-[170px] animate-[ui-in_0.16s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-[10px] bg-surface px-3 pb-[11px] pt-[10px] [--in-scale:0.97] [--in-y:3px] shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_8px_20px_-8px_rgb(0_0_0/0.5),0_2px_6px_-2px_rgb(0_0_0/0.3)]"
              style={{ left: tipPos.left - 85, top: tipPos.top }}
            >
              <p className="flex items-center gap-[6px] text-[12.5px] leading-[15px] text-white/90">
                <bdi className="font-medium">{lanes[laneIndex(tipHandoff.from)]!.name}</bdi>
                <span className="text-white/50 light:text-black/60">→</span>
                <bdi className="font-medium">{lanes[laneIndex(tipHandoff.to)]!.name}</bdi>
              </p>
              <p className="mt-1 text-[12px] leading-[15px] text-white/62">{tipHandoff.task ?? title}</p>
              <p className="mt-1 text-[11.5px] leading-[14px] tabular-nums text-white/50 light:text-black/60">{L.handedOver(fmt(tipHandoff.at))}</p>
            </div>
          )}

          {/* time axis */}
          <div className="absolute inset-x-0" style={{ top: height + 17 }} aria-hidden>
            {ticks.map((s, i) =>
              nearTick(s, i) ? null : (
                <span
                  key={s}
                  className="absolute animate-[ui-fade_0.02s_ease_both] text-[11px] tabular-nums leading-[18px] text-white/50 light:text-black/60"
                  style={{ left: x(s), transform: i === 0 ? undefined : "translateX(-50%)" }}
                >
                  {fmt(s)}
                </span>
              ),
            )}
            <span
              className="absolute -translate-x-1/2 rounded-[5px] bg-[#212835]/98 px-[6px] text-[11px] font-medium tabular-nums leading-[18px] text-[#6cbcff]"
              style={{ left: Math.max(18, px) }}
            >
              {fmtNear(t)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
