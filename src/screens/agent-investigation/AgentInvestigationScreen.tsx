/**
 * Screen: agent investigation (Northwind). A multi-agent run drawn as a scrolling span chart (lead line, fan-out /
 * join of sub-agents, "now" at the right edge) that replays in a loop, with per-agent context bars, a step list that
 * follows the spans and a usage breakdown.
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,badge}, lucide-react.
 */
import { useEffect, useLayoutEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { GitBranch, Pause, Play, Share2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { AgentFrame, navSection, type AgentShell } from "../_shared/agent-frame";
import { PixelGlyph } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export interface InvAgent {
  id: string;
  name: string;
  /** Span colour. */
  color: string;
  /** Lighter text colour for labels. */
  text: string;
  glyph: string[];
  /** Vertical slot under the lead line (0..2); omit for the lead. */
  slot?: number;
  lead?: boolean;
  /** Context tokens (k) keyframes: [run second, k]. */
  context: [number, number][];
}

export interface InvSpan {
  id: string;
  agent: string;
  label: string;
  /** Run seconds. */
  start: number;
  end: number;
  failed?: boolean;
  /** Extra text in the step list once finished ("1,284 events"). */
  stat?: string;
}

export interface InvGroup {
  /** Fan-out point on the lead line (run seconds). */
  forkAt: number;
  /** Join point (run seconds). */
  joinAt: number;
  /** Badge at the join ("3/3"). */
  joinLabel: string;
  /** Sub-agent ids that are spawned. */
  agents: string[];
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentInvestigationLabels {
  /** Replay button. */
  replay: string;
  /** Share button. */
  share: string;
  /** Accessible name of the pause button. */
  pause: string;
  /** Play (reserved, not drawn today). */
  play: string;
  /** Marker on the right edge of the chart. */
  now: string;
  /** Context section heading. */
  context: string;
  /** Hint right of the context heading. */
  contextHint: string;
  /** Steps section heading and accessible name. */
  steps: string;
  /** Usage section heading and accessible name. */
  usage: string;
  /** Heading of the per-agent usage list. */
  byAgent: string;
  /** Headline while agents work: `subCount` sub-agents, or the lead's name in `names` when only the lead runs. */
  working: (names: string[], subCount: number) => string;
  /** Badge of a running step. */
  running: string;
  /** Badge of a failed step. */
  failed: string;
  /** Time marker on the chart grid: `s` seconds before now. Default marker is "−15s" style. */
  secondsAgo?: (s: number) => string;
  /** Shown when the run has no agents. */
  noAgents: string;
}

const defaultLabels: AgentInvestigationLabels = {
  replay: "Replay",
  share: "Share",
  pause: "Pause",
  play: "Play",
  now: "now",
  context: "Context",
  contextHint: "200k window each",
  steps: "Steps",
  usage: "Usage",
  byAgent: "By agent",
  working: (names, n) => (n > 0 ? `${n} sub-agent${n === 1 ? "" : "s"} at work` : `${names[0]} at work`),
  running: "Running",
  failed: "Failed",
  noAgents: "No agents in this run",
};

export interface AgentInvestigationScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  title: string;
  status: string;
  meta: string[];
  runName: string;
  agents: InvAgent[];
  spans: InvSpan[];
  groups: InvGroup[];
  /** Loop length in run seconds, and the run's own length (shown as "0:26"). */
  period: number;
  runLength: number;
  /** Run second at load and speed (run seconds per real second). */
  startAt?: number;
  speed?: number;
  autoPlay?: boolean;
  /** Translated texts; English by default. */
  labels?: Partial<AgentInvestigationLabels>;
  usage: {
    model: string;
    vendor: string;
    icon: ReactNode;
    total: string;
    totalSuffix: string;
    segments: { id: string; label: string; value: string; share: number; color: string }[];
    byAgent: { agent: string; value: string; share: number; color: string }[];
  };
  /** Window shown in the chart, seconds. */
  windowSeconds?: number;
  /** Called when the Replay button is pressed. */
  onReplay?: () => void;
  /** Called when the Share button is pressed. */
  onShare?: () => void;
  /** Called when the pause button next to the run clock is pressed (the replay itself keeps looping; the app decides, e.g. by passing `autoPlay={false}`). */
  onPause?: () => void;
}

const PX = 50.6; // native px per second
const NOWX_DESIGN = 1029; // now line, native px from the left of the timeline canvas (canvas is 1050 wide at design size)
const NOW_GAP = 20; // canvas width - now line, kept when the canvas is narrower
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const LEAD_Y = 120;
const SLOT_Y = [175, 230, 285];

const hex = (c: string, a: number) => `${c}${Math.round(a * 255).toString(16).padStart(2, "0")}`;
const clock = (s: number) => `0:${String(Math.floor(Math.max(0, s))).padStart(2, "0")}`;
const lerp = (kf: [number, number][], r: number) => {
  if (!kf.length || r <= kf[0]![0]) return 0;
  for (let i = 1; i < kf.length; i++) {
    const [r1, v1] = kf[i]!;
    const [r0, v0] = kf[i - 1]!;
    if (r <= r1) return v0 + ((v1 - v0) * (r - r0)) / (r1 - r0 || 1);
  }
  return kf[kf.length - 1]![1];
};

/** Agent investigation screen. */
export function AgentInvestigationScreen({
  shell, title, status: statusProp, meta, runName, agents, spans: spansProp, groups, period, runLength, startAt, speed, autoPlay, labels: labelsProp, usage, windowSeconds, onReplay, onShare, onPause, ...rest
}: AgentInvestigationScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const A = useSimClock(autoPlay ?? true, startAt ?? 0, speed ?? 4, 1e6, 60);
  // Narrow containers: the visible window gets shorter (the now line stays 21px from the right edge) instead of overflowing.
  const [canvas, setCanvas] = useState<HTMLDivElement | null>(null);
  const [canvasW, setCanvasW] = useState<number | null>(null);
  useIsoLayoutEffect(() => {
    if (!canvas) return;
    const read = () => setCanvasW(canvas.clientWidth);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [canvas]);
  const NOWX = canvasW === null ? NOWX_DESIGN : Math.min(NOWX_DESIGN, canvasW - NOW_GAP);
  const narrow = NOWX < NOWX_DESIGN;
  const cycle = Math.floor(A / period);
  const r = A - cycle * period;
  const byId = useMemo(() => Object.fromEntries(agents.map((a) => [a.id, a])), [agents]);
  const lead = agents.find((a) => a.lead) ?? agents[0];
  const frame = (children: ReactNode) => (
    <AgentFrame
      {...rest}
      shell={shell}
      brand="Northwind"
      activeId="Runs"
      nav={[navSection("a", ["Overview", "Agents", "Runs", "Workload", "Guardrails"])]}
      contentClassName="overflow-y-auto"
    >
      {children}
    </AgentFrame>
  );
  if (!lead) return frame(<p className="px-5 pt-4 text-[0.875rem] text-muted">{labels.noAgents}</p>);
  const x = (c: number, t: number) => NOWX - (A - (c * period + t)) * PX;

  const spans = spansProp.filter((s) => byId[s.agent]);
  const status = (s: InvSpan) => (r < s.start ? "pending" : r < s.end ? "running" : s.failed ? "failed" : "done");
  const running = spans.filter((s) => status(s) === "running");
  const subCount = new Set(running.filter((s) => !byId[s.agent]!.lead).map((s) => s.agent)).size;
  const runningLead = running.some((s) => byId[s.agent]!.lead);
  const headline = subCount > 0 ? labels.working([], subCount) : runningLead ? labels.working([lead.name], 0) : "";

  const cycles = [cycle - 1, cycle];

  return frame(
      <div className="relative">
        <header className="flex h-[2.875rem] items-center justify-between px-5 @max-[28rem]/main:h-auto @max-[28rem]/main:flex-wrap @max-[28rem]/main:gap-2 @max-[28rem]/main:py-2">
          <span className="text-[0.875rem] font-medium text-fg">{title}</span>
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" leadingIcon={<RotateCcw />} onClick={onReplay}>{labels.replay}</Button>
            <Button variant="secondary" size="sm" leadingIcon={<Share2 />} onClick={onShare}>{labels.share}</Button>
          </div>
        </header>
        <div className="mx-auto w-full max-w-[65.75rem] @max-[66rem]/main:px-4">
          <div className="mt-2 flex items-center gap-3 text-[0.875rem] text-muted @max-[58rem]/main:flex-wrap @max-[58rem]/main:gap-y-1">
            <span className="rounded-md bg-warning-bg px-2 text-[0.8125rem] font-medium leading-6 text-warning">{statusProp}</span>
            {meta.map((m) => (
              <span key={m} className="flex items-center gap-3"><span className="text-[#909096] light:text-[#68686e]">·</span>{m}</span>
            ))}
          </div>
          <section className="mt-3 overflow-hidden rounded-xl border border-line bg-surface @max-[40rem]/main:!h-auto" style={{ height: 452 }} aria-label={runName}>
            <div className="flex h-[3.375rem] items-center justify-between px-4 @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-2 @max-[40rem]/main:py-2">
              <div className="flex items-center gap-2.5 text-[0.875rem] @max-[40rem]/main:flex-wrap">
                <GitBranch className="size-4 text-muted" />
                <span className="font-medium text-fg">{runName}</span>
                {headline && (
                  <span className="flex items-center gap-1.5 text-muted"><span className="size-3 animate-spin rounded-full border-[1.5px] border-info border-r-transparent" />{headline}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-raised px-2 text-[0.8125rem] leading-6 text-fg">{clock(r)} / {clock(runLength)}</span>
                <button type="button" aria-label={labels.pause} onClick={onPause} className="inline-flex size-6 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
                  <Pause className="size-3.5 fill-current" />
                </button>
              </div>
            </div>
            <div ref={setCanvas} className="relative overflow-hidden border-t border-line" style={{ height: 268 }} role="img" aria-label={runName}>
              {[15, 10, 5].filter((s) => !narrow || NOWX - s * PX >= 24).map((s) => (
                <div key={s} className="absolute inset-y-0 border-l border-white/[0.05]" style={{ left: NOWX - s * PX }}>
                  <span className="absolute left-0 top-[0.5rem] -translate-x-1/2 text-[0.75rem] text-[#909096] light:text-[#68686e]">{labels.secondsAgo ? labels.secondsAgo(s) : <>−{s}s</>}</span>
                </div>
              ))}
              <span className="absolute top-[0.5rem] -translate-x-1/2 rounded-[0.3125rem] bg-info-bg px-1.5 text-[0.6875rem] leading-[1rem] text-info" style={{ left: NOWX }}>{labels.now}</span>
              <div className="absolute inset-y-0 border-l border-info/70" style={{ left: NOWX }} />
              <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-surface to-transparent" style={{ zIndex: 3 }} />
              <svg className="absolute inset-0" width="100%" height="100%" aria-hidden>
                <line x1="0" x2={NOWX} y1={LEAD_Y - 54} y2={LEAD_Y - 54} stroke={hex(lead.color, 0.55)} strokeDasharray="3 4" />
                {cycles.flatMap((c) =>
                  groups.map((g, gi) => {
                    const fx = x(c, g.forkAt);
                    const jx = x(c, g.joinAt);
                    return g.agents.map((id, ai) => {
                      const ag = byId[id];
                      if (!ag) return null;
                      const mine = spans.filter((s) => s.agent === id && s.start >= g.forkAt && s.end <= g.joinAt + 0.5);
                      if (!mine.length) return null;
                      const y = SLOT_Y[ag.slot ?? 0]! - 54;
                      const ly = LEAD_Y - 54;
                      const first = x(c, mine[0]!.start);
                      const last = x(c, mine[mine.length - 1]!.end);
                      const fOff = ai * 8;
                      const jOff = ai * 8;
                      const col = hex(ag.color, 0.75);
                      const started = c < cycle || r >= mine[0]!.start;
                      const ended = c < cycle || r >= g.joinAt;
                      return (
                        <g key={`${c}-${gi}-${id}`} fill="none" strokeWidth="1.4" stroke={col} opacity={started ? 1 : 0.35}>
                          <path d={`M${fx + fOff},${ly} V${y - 8} Q${fx + fOff},${y} ${fx + fOff + 8},${y} H${first}`} />
                          <path d={`M${last},${y} H${jx + jOff - 8} Q${jx + jOff},${y} ${jx + jOff},${y - 8} V${ly}`} strokeDasharray={ended ? undefined : "4 4"} />
                        </g>
                      );
                    });
                  }),
                )}
                {cycles.flatMap((c) => groups.map((g, gi) => <circle key={`o-${c}-${gi}`} cx={x(c, g.forkAt)} cy={LEAD_Y - 54} r="4" fill="#1b1b1d" stroke={lead.color} strokeWidth="1.5" />))}
              </svg>
              {cycles.flatMap((c) =>
                groups.map((g, gi) => {
                  const jx = x(c, g.joinAt);
                  if (narrow && (jx < -60 || jx > NOWX + NOW_GAP + 60)) return null; // fully outside the canvas (only dropped when the canvas is narrower than at reference)
                  return (
                    <span key={`j-${c}-${gi}`} className="absolute -translate-x-1/2 rounded-[0.25rem] bg-info-bg px-1 text-[0.6875rem] leading-4 text-info" style={{ left: jx, top: LEAD_Y - 54 - 20 }}>{g.joinLabel}</span>
                  );
                }),
              )}
              <span className="absolute flex items-center gap-2 text-[0.875rem] text-fg" style={{ left: 27, top: LEAD_Y - 54 - 24 }}>
                <PixelGlyph pattern={lead.glyph} color={lead.color} size={14} />
                {lead.name}
              </span>
              {cycles.flatMap((c) =>
                spans.map((s) => {
                  const ag = byId[s.agent]!;
                  const left = x(c, s.start);
                  const w = (s.end - s.start) * PX;
                  if (left + w < 0 || left > NOWX + 20) return null;
                  const y = (ag.lead ? LEAD_Y : SLOT_Y[ag.slot ?? 0]!) - 54;
                  const visibleNow = c < cycle || r >= s.start;
                  const clipped = Math.min(w, Math.max(0, NOWX - left));
                  const grp = groups.find((g) => !ag.lead && s.start >= g.forkAt && s.end <= g.joinAt + 0.5);
                  const first = grp && spans.find((q) => q.agent === s.agent && q.start >= grp.forkAt)?.id === s.id;
                  if (!visibleNow) return null;
                  return (
                    <div key={`${c}-${s.id}`}>
                      {first && (
                        <span className="absolute flex items-center gap-2 whitespace-nowrap text-[0.875rem] text-fg" style={{ left: left + 8, top: y - 36 }}>
                          <PixelGlyph pattern={ag.glyph} color={ag.color} size={14} />
                          {ag.name}
                        </span>
                      )}
                      <div
                        className="absolute flex h-[1.5rem] items-center overflow-hidden whitespace-nowrap rounded-md border px-2 text-[0.875rem]"
                        style={{
                          left,
                          top: y - 12,
                          width: clipped,
                          color: s.failed ? "#f2a29a" : ag.text,
                          borderColor: s.failed ? "#8a4a42aa" : hex(ag.color, 0.35),
                          background: s.failed ? "#4a2a2a" : hex(ag.color, 0.2),
                        }}
                      >
                        {s.label}
                      </div>
                    </div>
                  );
                }),
              )}
            </div>
            <div className="border-t border-line px-4 pt-3">
              <div className="flex items-center justify-between text-[0.8125rem] text-muted">
                <span className="text-fg">{labels.context}</span>
                <span className="text-[#909096] light:text-[#68686e]">{labels.contextHint}</span>
              </div>
              <ul className="mt-2.5 grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-6 gap-y-1.5 @max-[40rem]/main:grid-flow-row @max-[40rem]/main:grid-cols-1 @max-[40rem]/main:grid-rows-none">
                {agents.map((a) => {
                  const k = Math.round(lerp(a.context, r));
                  return (
                    <li key={a.id} className="flex h-[1.375rem] items-center gap-2 text-[0.8125rem]">
                      <PixelGlyph pattern={a.glyph} color={a.color} size={13} />
                      <span className="w-[5.625rem] truncate text-fg">{a.name}</span>
                      <span className="h-1 flex-1 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full" style={{ width: `${(k / 200) * 100}%`, background: a.color }} /></span>
                      <span className="w-8 text-right text-muted">{k ? `${k}k` : "–"}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
          <div className="mt-6 grid grid-cols-2 gap-[0.8125rem] pb-8 @max-[48rem]/main:grid-cols-1">
            <section aria-label={labels.steps}>
              <div className="flex items-center gap-2 text-[0.8125rem] text-muted">{labels.steps}<span className="text-[#909096] light:text-[#68686e]">{spans.length}</span></div>
              <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
                {spans.map((s) => {
                  const st = status(s);
                  const ag = byId[s.agent]!;
                  return (
                    <li key={s.id} className={cn("flex h-[2.875rem] items-center gap-2.5 border-b border-line/60 px-4 text-[0.875rem] last:border-0 @max-[34rem]/main:h-auto @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-y-0.5 @max-[34rem]/main:py-2")}>
                      {/* pending steps are dimmed on the glyph and with lighter text tones (no row opacity), so the text keeps 4.5:1 */}
                      <PixelGlyph pattern={ag.glyph} color={ag.color} size={13} className={st === "pending" ? "opacity-45" : undefined} />
                      <span className={st === "pending" ? "text-muted" : "text-fg"}>{s.label}</span>
                      <span className={st === "pending" ? "text-subtle" : "text-muted"}>{ag.name}</span>
                      <span className={cn("ml-auto text-[0.8125rem]", st === "pending" ? "text-subtle" : "text-muted")}>
                        {st === "running" && <span className="rounded-md bg-info-bg px-2 py-0.5 text-[0.75rem] text-info">{labels.running}</span>}
                        {st === "failed" && <span className="rounded-md bg-danger-bg px-2 py-0.5 text-[0.75rem] text-danger">{labels.failed}</span>}
                        {(st === "done" || st === "pending") && `${(s.end - s.start).toFixed(1)}s${s.stat ? ` · ${s.stat}` : ""}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section aria-label={labels.usage}>
              <div className="text-[0.8125rem] text-muted">{labels.usage}</div>
              <div className="mt-2 rounded-xl border border-line bg-surface p-4">
                <div className="flex items-center gap-2.5 text-[0.875rem] text-fg">
                  <span className="[&_svg]:size-[1.125rem]">{usage.icon}</span>
                  <span className="leading-[1.125rem]">{usage.model}<span className="block text-[0.8125rem] text-muted">{usage.vendor}</span></span>
                </div>
                <div className="mt-3 flex items-baseline gap-2"><span className="text-[1.375rem] font-medium text-fg">{usage.total}</span><span className="text-[0.875rem] text-muted">{usage.totalSuffix}</span></div>
                <div className="mt-2 flex h-1.5 gap-px overflow-hidden rounded-full">{usage.segments.map((sg) => <span key={sg.id} style={{ flex: sg.share, background: sg.color }} />)}</div>
                <ul className="mt-2.5 flex gap-4 text-[0.8125rem] text-muted @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-y-1">
                  {usage.segments.map((sg) => <li key={sg.id} className="flex items-center gap-1.5"><span className="size-2 rounded-[0.1875rem]" style={{ background: sg.color }} />{sg.label}<span className="text-fg">{sg.value}</span></li>)}
                </ul>
                <div className="mt-4 text-[0.8125rem] text-muted">{labels.byAgent}</div>
                <ul className="mt-1.5">
                  {usage.byAgent.map((b) => {
                    const ag = agents.find((a) => a.name === b.agent);
                    if (!ag) return null;
                    return (
                      <li key={b.agent} className="flex h-8 items-center gap-2.5 text-[0.875rem] text-fg">
                        <PixelGlyph pattern={ag.glyph} color={ag.color} size={13} />
                        <span className="w-[6.875rem]">{b.agent}</span>
                        <span className="h-1 flex-1 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full" style={{ width: `${b.share * 100}%`, background: b.color }} /></span>
                        <span className="w-10 text-right">{b.value}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </section>
          </div>
        </div>
      </div>,
  );
}
void Play;
