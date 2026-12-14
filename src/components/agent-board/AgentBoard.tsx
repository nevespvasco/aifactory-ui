import { useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface BoardAgent {
  /** Stable id, referenced by updates. */
  id: string;
  /** Display name. */
  name: string;
  /** Agent colour (any CSS colour): wires, activity bars and author label. */
  color: string;
  /** Avatar / brand mark, rendered at 20px (14px in the contributor stack). */
  icon: ReactNode;
}

export interface BoardProject {
  /** Stable id, referenced by updates. */
  id: string;
  /** Project name. */
  name: string;
  /** Where the project lives, e.g. "GitHub". */
  source: string;
  /** Brand mark of the source, rendered at 20px. */
  icon: ReactNode;
  /** Outputs this project is wired to. Defaults to the outputs its updates deliver to. */
  outputIds?: string[];
  /** Agents wired to this project. Defaults to the agents that posted an update to it. */
  agentIds?: string[];
}

export interface BoardOutput {
  /** Stable id, referenced by updates. */
  id: string;
  /** Output name, e.g. "Pull requests". */
  name: string;
  /** Icon, rendered at 20px. Defaults to a folder. */
  icon?: ReactNode;
}

export interface BoardUpdate {
  /** Agent that posted the update. */
  agentId: string;
  /** Project the update belongs to. */
  projectId: string;
  /** What the agent did; shown in the project's latest-update card. */
  text: string;
  /** Output the result is delivered to. */
  outputId?: string;
  /** Reference of the delivered item, e.g. "#601" or "ENG-215". */
  ref?: string;
}

/** Every UI text of the board, so it can be translated. */
export interface AgentBoardLabels {
  /** Accessible name of the agents row. */
  agents: string;
  /** Accessible name of the projects row. */
  projects: string;
  /** Accessible name of the outputs row. */
  outputs: string;
  /** Accessible name of an agent's status dot while it works. */
  active: string;
  /** Accessible name of an agent's status dot while it waits. */
  idle: string;
  /** Accessible name of an agent tile, e.g. "Claude Code: idle, 2 updates". */
  agentTile: (name: string, active: boolean, updates: string) => string;
  /**
   * Accessible name of a project card, e.g. "Support inbox, Intercom, Claude Code: Answered 14 tickets, 3 updates".
   * Keep the visible words in the order shown (name, source, author, latest text, update count) so the name contains
   * the card's visible text (WCAG 2.5.3).
   */
  projectCard: (name: string, latest?: string, meta?: { source?: string; author?: string; updates: string }) => string;
  /** Accessible name of an output tile, e.g. "Replies: 1 today, #4812" (`countLabel` is the visible word after the count). */
  outputTile: (name: string, count: number, latest?: string, countLabel?: string) => string;
  /** Count of updates, e.g. "1 update" / "3 updates". */
  updates: (count: number) => string;
  /** Announcement of the latest update, e.g. "Keith: Rewrote the welcome checklist in Onboarding". */
  announce: (agent: string, text: string, project: string) => string;
}

export interface AgentBoardProps extends HTMLAttributes<HTMLDivElement> {
  /** Agents, one per column (top row). */
  agents: BoardAgent[];
  /** Projects, one per column (middle row). */
  projects: BoardProject[];
  /** Outputs, one per column (bottom row). */
  outputs: BoardOutput[];
  /** Updates already on the board, oldest first. */
  updates: BoardUpdate[];
  /** Updates that arrive while the board is on screen, played one by one when `autoPlay` is on. */
  incoming?: BoardUpdate[];
  /** Play the incoming updates: a pulse travels agent -> project -> output and the cards refresh. */
  autoPlay?: boolean;
  /** Delay before the first incoming update, in ms. */
  initialDelayMs?: number;
  /** Pause between two incoming updates, in ms (after the previous one is delivered). */
  intervalMs?: number;
  /** Time between the starts of two incoming updates, in ms. Overrides `intervalMs`; pulses may overlap. */
  stepMs?: number;
  /** How long a pulse takes from the agent to the output, in ms. */
  travelMs?: number;
  /**
   * Number of incoming updates already shown when the board mounts. While playing, each of them is first taken back
   * and then travels in again.
   */
  initialApplied?: number;
  /** Start over once every incoming update has been played. */
  loop?: boolean;
  /** Play the entrance on mount: activity bars grow and contributor avatars fade in. */
  animateIn?: boolean;
  /** Number of slots in each project's activity strip. */
  slots?: number;
  /** Word after an output's item count. */
  countLabel?: string;
  /** Called when an incoming update lands on its project. */
  onUpdate?: (update: BoardUpdate) => void;
  /** Called when an agent tile is activated. */
  onAgentSelect?: (agent: BoardAgent) => void;
  /** Called when a project card is activated. */
  onProjectSelect?: (project: BoardProject) => void;
  /** Called when an output tile is activated. */
  onOutputSelect?: (output: BoardOutput) => void;
  /** Override any UI text. */
  labels?: Partial<AgentBoardLabels>;
}

const COL_W = 185.5;
const COL_GAP = 10;
const AGENT_H = 48;
const PROJECT_H = 194;
const OUTPUT_H = 48;
const WIRE_H = 72;
const TOP_Y = AGENT_H;
const MID_Y = TOP_Y + WIRE_H;
const BOT_Y = MID_Y + PROJECT_H;
const OUT_Y = BOT_Y + WIRE_H;
const HEIGHT = OUT_Y + OUTPUT_H;
const R = 5;
const TRAIL = 10;
const TRAIL_STEP = 0.016;
const TRAVEL = 1 + TRAIL * TRAIL_STEP;
const SWAP_MS = 460;

const colX = (i: number) => i * (COL_W + COL_GAP) + COL_W / 2;

function wireSegment(x1: number, x2: number, y1: number, level: number) {
  if (x1 === x2) return { d: `V${y1 + WIRE_H}`, len: WIRE_H };
  const s = x2 > x1 ? 1 : -1;
  const y = y1 + level;
  return {
    d: `V${y - R} Q${x1} ${y} ${x1 + s * R} ${y} H${x2 - s * R} Q${x2} ${y} ${x2} ${y + R} V${y1 + WIRE_H}`,
    len: WIRE_H + Math.abs(x2 - x1) - 4 * R + Math.PI * R,
  };
}

function spread(count: number, from: number, to: number) {
  if (count <= 1) return [(from + to) / 2];
  return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
}

/** Inverse of CSS `ease-in-out` (cubic-bezier(0.42, 0, 0.58, 1)): progress of time for a progress of distance. */
function easeInOutInverse(y: number) {
  const coord = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (coord(m, 0, 1) < y) lo = m;
    else hi = m;
  }
  return coord((lo + hi) / 2, 0.42, 0.58);
}

const defaultLabels: AgentBoardLabels = {
  agents: "Agents",
  projects: "Projects",
  outputs: "Outputs",
  active: "Active",
  idle: "Idle",
  agentTile: (name, active, updates) => `${name}: ${updates}, ${active ? "working" : "idle"}`,
  projectCard: (name, latest, meta) =>
    [name, meta?.source, latest ? `${meta?.author ? `${meta.author}: ` : ""}${latest}` : undefined, meta?.updates].filter(Boolean).join(", "),
  outputTile: (name, count, latest, countLabel) => `${name}: ${count}${countLabel ? ` ${countLabel}` : ""}${latest ? `, ${latest}` : ""}`,
  updates: (n) => `${n} ${n === 1 ? "update" : "updates"}`,
  announce: (agent, text, project) => `${agent}: ${text} in ${project}`,
};

function FolderIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-5">
      <path d="M2 5.2C2 4.5 2.5 4 3.2 4h4.1c.4 0 .8.2 1 .5l.9 1.2h7.6c.7 0 1.2.5 1.2 1.2V8H2V5.2Z" fill="#4a9ee0" />
      <rect x="2" y="6.6" width="16" height="9.9" rx="1.4" fill="#6bbcf5" />
    </svg>
  );
}

const pulseOffset = (k: number) => +(TRAIL_STEP * (k + 1)).toFixed(3);

/** CSS `ease-in-out` (cubic-bezier(0.42, 0, 0.58, 1)) at time progress `x`. */
function easeInOut(x: number) {
  const coord = (t: number, a: number, b: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (coord(m, 0.42, 0.58) < x) lo = m;
    else hi = m;
  }
  return coord((lo + hi) / 2, 0, 1);
}

/** A comet of short dashes running once along `d` (agent -> project -> output), frame by frame. */
function PulseTrail({ d, color, ms }: { d: string; color: string; ms: number }) {
  const refs = useRef<(SVGPathElement | null)[]>([]);
  useEffect(() => {
    let start: number | null = null;
    let raf = requestAnimationFrame(function tick(now) {
      start ??= now;
      const e = easeInOut(Math.min(1, (now - start) / ms));
      refs.current.forEach((el, k) => el?.style.setProperty("stroke-dashoffset", `${+(pulseOffset(k) - TRAVEL * e).toFixed(6)}`));
      if (e < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [ms]);
  return (
    <g style={{ filter: `drop-shadow(0 0 3px ${color})` }}>
      {Array.from({ length: TRAIL }, (_, k) => (
        <path
          key={k}
          ref={(el) => {
            refs.current[k] = el;
          }}
          d={d}
          pathLength={1}
          fill="none"
          stroke={`color-mix(in srgb, ${color} ${55 + k * 4}%, white)`}
          strokeOpacity={1 - k / TRAIL}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeDasharray={`${TRAIL_STEP} 2`}
          style={{ strokeDashoffset: pulseOffset(k) }}
        />
      ))}
    </g>
  );
}

/** Content that blurs out / in when `value` changes. */
function Swap({ value, children, block, className }: { value: string; children?: ReactNode; block?: boolean; className?: string }) {
  const content = children ?? value;
  const last = useRef<ReactNode>(content);
  const [st, setSt] = useState<{ value: string; prev: ReactNode; n: number; out: boolean }>({ value, prev: null, n: 0, out: false });
  if (st.value !== value) setSt({ value, prev: last.current, n: st.n + 1, out: true });
  useEffect(() => {
    last.current = content;
  });
  useEffect(() => {
    if (!st.out) return;
    const id = setTimeout(() => setSt((s) => (s.n === st.n ? { ...s, out: false, prev: null } : s)), SWAP_MS);
    return () => clearTimeout(id);
  }, [st.n, st.out]);
  const Tag = block ? "div" : "span";
  return (
    <Tag className={cn("relative", block ? "block h-full" : "inline-block align-top")}>
      {st.out && (
        <Tag
          key={`out-${st.n}`}
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-0 left-0 animate-[ui-out_0.26s_ease_both] [--out-blur:6px] [--out-y:-6px]",
            block ? "inset-x-0 h-full" : "whitespace-nowrap",
            className,
          )}
        >
          {st.prev}
        </Tag>
      )}
      <Tag
        key={`in-${st.n}`}
        className={cn(
          block ? "block h-full" : "inline-block",
          st.out && "animate-[ui-in_0.46s_cubic-bezier(0.32,0.72,0.24,1)_0.08s_both] [--in-blur:6px] [--in-y:6px]",
          className,
        )}
      >
        {content}
      </Tag>
    </Tag>
  );
}

interface Pulse {
  key: number;
  agentId: string;
  d: string;
  color: string;
}

const tile = "flex h-12 w-full items-center gap-[9px] rounded-xl bg-surface pr-2.5 pl-3 text-left ring-card-soft";

const keyOf = (i: number) => `n${i}`;

/**
 * Live board of agents (top), the projects they work on (middle) and where the results land (bottom).
 * Incoming updates travel down the wires and refresh the cards.
 */
export function AgentBoard({
  agents,
  projects,
  outputs,
  updates,
  incoming = [],
  autoPlay = true,
  initialDelayMs = 2100,
  intervalMs = 150,
  stepMs,
  travelMs = 1900,
  initialApplied = 0,
  loop = false,
  animateIn = false,
  slots = 14,
  countLabel = "today",
  onUpdate,
  onAgentSelect,
  onProjectSelect,
  onOutputSelect,
  labels: labelOverrides,
  className,
  ...props
}: AgentBoardProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const play = autoPlay && !reduced && incoming.length > 0;
  const preset = Math.max(0, Math.min(initialApplied, incoming.length));
  const presetSet = () => new Set(Array.from({ length: preset }, (_, i) => i));
  const allSet = () => new Set(incoming.map((_, i) => i));

  /** Incoming updates shown on agents and project cards. */
  const [shownSet, setShownSet] = useState<Set<number>>(() => (play ? presetSet() : allSet()));
  /** Incoming updates delivered to their output. */
  const [landedSet, setLandedSet] = useState<Set<number>>(() => (play ? presetSet() : allSet()));
  /** Incoming updates that have filled a slot of the activity strip. */
  const [stripSet, setStripSet] = useState<Set<number>>(() => (play ? new Set() : allSet()));
  const [pulses, setPulses] = useState<Pulse[]>([]);

  const all = useMemo(() => [...updates, ...incoming], [updates, incoming]);
  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const agentIndex = useMemo(() => new Map(agents.map((a, i) => [a.id, i])), [agents]);
  const projectIndex = useMemo(() => new Map(projects.map((p, i) => [p.id, i])), [projects]);
  const outputIndex = useMemo(() => new Map(outputs.map((o, i) => [o.id, i])), [outputs]);

  // Wiring is derived from the full history so wires do not pop in mid-play.
  const topWires = useMemo(() => {
    const list: { agent: BoardAgent; ai: number; pi: number; projectId: string }[] = [];
    projects.forEach((p, pi) => {
      const ids = p.agentIds ?? [...new Set(all.filter((u) => u.projectId === p.id).map((u) => u.agentId))];
      agents.forEach((a, ai) => {
        if (ids.includes(a.id)) list.push({ agent: a, ai, pi, projectId: p.id });
      });
    });
    list.sort((a, b) => a.ai - b.ai || a.pi - b.pi);
    const bent = list.filter((w) => w.ai !== w.pi);
    const levels = spread(bent.length, 25, 46);
    return list.map((w) => {
      const seg = wireSegment(colX(w.ai), colX(w.pi), TOP_Y, levels[bent.indexOf(w)] ?? 0);
      return { ...w, seg, d: `M${colX(w.ai)} ${TOP_Y} ${seg.d}` };
    });
  }, [agents, projects, all]);

  const bottomWires = useMemo(() => {
    const list: { pi: number; oi: number; projectId: string; outputId: string }[] = [];
    projects.forEach((p, pi) => {
      const ids =
        p.outputIds ?? [...new Set(all.filter((u) => u.projectId === p.id && u.outputId).map((u) => u.outputId!))];
      outputs.forEach((o, oi) => {
        if (ids.includes(o.id)) list.push({ pi, oi, projectId: p.id, outputId: o.id });
      });
    });
    const bent = list.filter((w) => w.pi !== w.oi);
    const levels = spread(bent.length, 30, 48);
    return list.map((w) => {
      const seg = wireSegment(colX(w.pi), colX(w.oi), BOT_Y, levels[bent.indexOf(w)] ?? 0);
      return { ...w, seg, d: `M${colX(w.pi)} ${BOT_Y} ${seg.d}` };
    });
  }, [projects, outputs, all]);

  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!play) {
      setShownSet(allSet());
      setLandedSet(allSet());
      setStripSet(allSet());
      setPulses([]);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const add = (i: number) => (s: Set<number>) => new Set(s).add(i);
    const remove = (i: number) => (s: Set<number>) => {
      if (!s.has(i)) return s;
      const next = new Set(s);
      next.delete(i);
      return next;
    };
    let key = 0;
    const run = (start: number) => {
      let tStep = start;
      incoming.forEach((u, i) => {
        const agent = agentById.get(u.agentId);
        const color = agent?.color ?? "currentColor";
        const top = topWires.find((w) => w.agent.id === u.agentId && w.projectId === u.projectId);
        const bottom = bottomWires.find((w) => w.projectId === u.projectId && w.outputId === u.outputId);
        const ai = agentIndex.get(u.agentId);
        const pi = projectIndex.get(u.projectId);
        const oi = u.outputId ? outputIndex.get(u.outputId) : undefined;
        let d = "";
        let toProject = 0;
        let total = 0;
        if (pi !== undefined) {
          const x1 = colX(ai ?? pi);
          const topSeg = top?.seg ?? wireSegment(x1, x1, TOP_Y, 0);
          d = `M${x1} ${TOP_Y} ${topSeg.d} V${BOT_Y}`;
          toProject = topSeg.len;
          total = topSeg.len + PROJECT_H;
          if (oi !== undefined) {
            const botSeg = bottom?.seg ?? wireSegment(colX(pi), colX(pi), BOT_Y, 0);
            d += ` ${botSeg.d}`;
            total += botSeg.len;
          }
        }
        const landAt = total > 0 ? travelMs * easeInOutInverse(toProject / total) : 0;
        const k = ++key;
        at(tStep, () => {
          setShownSet(remove(i));
          setLandedSet(remove(i));
          setStripSet(remove(i));
          if (d) setPulses((p) => [...p.filter((x) => x.agentId !== u.agentId), { key: k, agentId: u.agentId, d, color }]);
        });
        at(tStep + landAt, () => {
          setShownSet(add(i));
          setStripSet(add(i));
          onUpdateRef.current?.(u);
        });
        at(tStep + travelMs, () => {
          setLandedSet(add(i));
          setPulses((p) => p.filter((x) => x.key !== k));
        });
        tStep += stepMs ?? travelMs + intervalMs;
      });
      const end = tStep - (stepMs ?? travelMs + intervalMs) + travelMs;
      if (loop) {
        at(end + intervalMs * 2, () => {
          setShownSet(presetSet());
          setLandedSet(presetSet());
          setStripSet(new Set());
        });
        at(end + intervalMs * 2, () => run(0));
      }
    };
    setShownSet(presetSet());
    setLandedSet(presetSet());
    setStripSet(new Set());
    setPulses([]);
    run(initialDelayMs);
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, incoming, initialDelayMs, intervalMs, stepMs, travelMs, preset, loop, topWires, bottomWires]);

  const shown = useMemo(() => [...updates, ...incoming.filter((_, i) => shownSet.has(i))], [updates, incoming, shownSet]);
  const landed = useMemo(() => [...updates, ...incoming.filter((_, i) => landedSet.has(i))], [updates, incoming, landedSet]);
  const strip = useMemo(
    () => [
      ...updates.map((u, i) => ({ u, key: `u${i}` })),
      ...incoming.map((u, i) => ({ u, key: keyOf(i) })).filter((_, i) => stripSet.has(i)),
    ],
    [updates, incoming, stripSet],
  );
  const busy = useMemo(() => new Set(pulses.map((p) => p.agentId)), [pulses]);

  const latestAll = shown[shown.length - 1];
  const announce = latestAll
    ? t.announce(
        agentById.get(latestAll.agentId)?.name ?? latestAll.agentId,
        latestAll.text,
        projects.find((p) => p.id === latestAll.projectId)?.name ?? latestAll.projectId,
      )
    : "";

  const cols = Math.max(agents.length, projects.length, outputs.length, 1);
  const width = cols * COL_W + (cols - 1) * COL_GAP;
  const fit = useFitScale<HTMLDivElement>(width);
  const grid = { display: "grid", gridTemplateColumns: `repeat(${cols}, ${COL_W}px)`, gap: COL_GAP } as const;
  const enter = !reduced;

  const nodes: { x: number; y: number; stroke?: string }[] = [];
  agents.forEach((a, i) => {
    if (topWires.some((w) => w.ai === i)) nodes.push({ x: colX(i), y: TOP_Y, stroke: a.color });
  });
  projects.forEach((_, i) => {
    const ws = topWires.filter((w) => w.pi === i);
    if (ws.length) nodes.push({ x: colX(i), y: MID_Y, stroke: ws.length === 1 ? ws[0].agent.color : undefined });
  });
  projects.forEach((_, i) => {
    if (bottomWires.some((w) => w.pi === i)) nodes.push({ x: colX(i), y: BOT_Y });
  });
  outputs.forEach((_, i) => {
    if (bottomWires.some((w) => w.oi === i)) nodes.push({ x: colX(i), y: OUT_Y });
  });

  return (
    <div
      {...props}
      ref={fit.ref}
      className={cn("relative text-[13px] text-white/62 tabular-nums", className)}
      style={{ width, ...props.style, ...fit.style }}
    >
      <svg aria-hidden width={width} height={HEIGHT} className="pointer-events-none absolute top-0 left-0 overflow-visible">
        {topWires.map((w) => (
          <path
            key={`${w.agent.id}-${w.projectId}`}
            d={w.d}
            pathLength={1}
            fill="none"
            stroke={w.agent.color}
            strokeOpacity={0.6}
            strokeWidth={1.25}
            strokeDasharray="1 1"
            className={cn(enter && "animate-[ui-draw_0.7s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
          />
        ))}
        {bottomWires.map((w) => (
          <path
            key={`${w.projectId}-${w.outputId}`}
            d={w.d}
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.4}
            strokeWidth={1.25}
            strokeDasharray="1 1"
            className={cn(enter && "animate-[ui-draw_0.7s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
          />
        ))}
        {pulses.map((p) => (
          <PulseTrail key={p.key} d={p.d} color={p.color} ms={travelMs} />
        ))}
      </svg>
      <svg aria-hidden width={width} height={HEIGHT} className="pointer-events-none absolute top-0 left-0 z-10 overflow-visible">
        {nodes.map((n) => (
          <circle
            key={`${n.x}-${n.y}`}
            cx={n.x}
            cy={n.y}
            r={3.25}
            strokeWidth={1.25}
            className={cn("fill-canvas", !n.stroke && "stroke-white/40", enter && "animate-[ui-fade_0.3s_ease_0.2s_both]")}
            stroke={n.stroke}
          />
        ))}
      </svg>

      <ul aria-label={t.agents} className="relative" style={grid}>
        {agents.map((a) => {
          const count = shown.filter((u) => u.agentId === a.id).length;
          const active = busy.has(a.id);
          return (
            <li key={a.id}>
              <button
                type="button"
                aria-label={t.agentTile(a.name, active, t.updates(count))}
                className={tile}
                onClick={() => onAgentSelect?.(a)}
              >
                <span className="flex size-5 shrink-0 items-center justify-center text-white [&>svg]:size-5">{a.icon}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-[13px] leading-4 font-medium text-white">{a.name}</b>{" "}
                  <span className="truncate text-xs leading-4 text-muted">
                    <Swap value={t.updates(count)} />
                  </span>
                </span>
                <i
                  aria-hidden
                  className={cn(
                    "size-1.5 shrink-0 rounded-[50px] transition-[opacity,background-color,box-shadow] duration-[0.24s] ease-[ease]",
                    active
                      ? "bg-[#5fc88a] opacity-100 [box-shadow:0_0_0_3px_color-mix(in_srgb,#5fc88a_22%,transparent)]"
                      : "bg-white/30 opacity-60",
                  )}
                />
              </button>
            </li>
          );
        })}
      </ul>

      <ul aria-label={t.projects} className="relative mt-[72px]" style={grid}>
        {projects.map((p) => {
          const mine = shown.filter((u) => u.projectId === p.id);
          const latest = mine[mine.length - 1];
          const author = latest ? agentById.get(latest.agentId) : undefined;
          const recent = strip.filter((s) => s.u.projectId === p.id).slice(-slots);
          const contributors = agents.filter((a) => mine.some((u) => u.agentId === a.id));
          return (
            <li key={p.id}>
              <div
                tabIndex={0}
                role="button"
                aria-label={t.projectCard(p.name, latest?.text, { source: p.source, author: author?.name, updates: t.updates(mine.length) })}
                onClick={() => onProjectSelect?.(p)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onProjectSelect?.(p);
                  }
                }}
                className="flex h-[194px] cursor-pointer flex-col rounded-xl bg-surface ring-card-soft"
              >
                <div className="flex shrink-0 items-center gap-2 pt-3 pl-3">
                  <span className="flex size-5 shrink-0 items-center justify-center text-white [&>svg]:size-5">{p.icon}</span>
                  <span className="flex min-w-0 flex-col">
                    <b className="truncate text-[13px] leading-4 font-medium text-white">{p.name}</b>{" "}
                    <span className="truncate text-xs leading-4 text-muted">{p.source}</span>
                  </span>
                </div>{" "}

                <div className="mx-1.5 mt-2.5 h-[74px] shrink-0 overflow-hidden rounded-md bg-white/4 px-2.5 ring-inset">
                  {latest && (
                    <Swap block value={`${mine.length}-${latest.text}`}>
                      <span
                        className="block truncate pt-2 text-[11px] leading-[18px] font-medium text-[color-mix(in_srgb,var(--author)_82%,white)] light:text-[color-mix(in_srgb,var(--author)_82%,black)]"
                        style={{ "--author": author?.color ?? "currentColor" } as CSSProperties}
                      >
                        {author?.name}
                      </span>{" "}
                      <span className="mt-px line-clamp-2 block text-xs leading-[18px] text-fg">{latest.text}</span>
                    </Swap>
                  )}
                </div>{" "}

                <div aria-hidden className="mt-2.5 flex h-4 shrink-0 justify-between pr-[11.5px] pl-3">
                  {Array.from({ length: slots - recent.length }, (_, s) => (
                    <i key={`e${s}`} className="h-4 w-[9px] rounded-[2px] bg-white/7" />
                  ))}
                  {recent.map(({ u, key }) => {
                    const color = agentById.get(u.agentId)?.color ?? "currentColor";
                    return (
                      <i
                        key={key}
                        className={cn(
                          "h-4 w-[9px] origin-bottom rounded-[2px]",
                          enter && (key.startsWith("n") ? play : animateIn) && "animate-[ui-grow-y_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                        )}
                        style={{ background: `color-mix(in srgb, ${color} 70%, transparent)` }}
                      />
                    );
                  })}
                </div>

                <div className="mt-2.5 flex h-[22px] shrink-0 items-center justify-between pr-2 pl-3">
                  <span className="flex items-center">
                    {contributors.map((a, i) => (
                      <span
                        key={a.id}
                        title={a.name}
                        className={cn(
                          "flex size-[22px] items-center justify-center rounded-[50px] bg-surface text-white [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.16),0_0_0_1.5px_var(--color-surface),0_1.5px_2px_-0.5px_rgb(0_0_0/0.12)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.12),0_0_0_1.5px_var(--color-surface),0_1.5px_2px_-0.5px_rgb(0_0_0/0.12)] [&>svg]:size-3.5",
                          i > 0 && "-ml-[5px]",
                          enter && animateIn && "animate-[ui-fade_0.3s_ease_both]",
                        )}
                      >
                        {a.icon}
                      </span>
                    ))}
                  </span>
                  <span className="text-xs leading-5 text-muted">
                    <Swap value={t.updates(mine.length)} />
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <ul aria-label={t.outputs} className="relative mt-[72px]" style={grid}>
        {outputs.map((o) => {
          const mine = landed.filter((u) => u.outputId === o.id);
          const ref = mine[mine.length - 1]?.ref;
          const label = `${mine.length} ${countLabel}${ref ? ` · ${ref}` : ""}`;
          return (
            <li key={o.id}>
              <button type="button" aria-label={t.outputTile(o.name, mine.length, ref, countLabel)} className={tile} onClick={() => onOutputSelect?.(o)}>
                <span className="flex size-5 shrink-0 items-center justify-center [&>svg]:size-5">{o.icon ?? <FolderIcon />}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-[13px] leading-4 font-medium text-white">{o.name}</b>{" "}
                  <span className="truncate text-xs leading-4 text-muted">
                    <Swap value={label}>
                      {mine.length} {countLabel}
                      {ref && <span className="text-fg-soft"> · {ref}</span>}
                    </Swap>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only top-0 left-0 m-0">
        {announce}
      </p>
    </div>
  );
}
