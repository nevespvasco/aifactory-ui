import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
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
  /** Accessible name of a project card, e.g. "Support inbox, last update: Answered 14 tickets". */
  projectCard: (name: string, latest?: string) => string;
  /** Accessible name of an output tile, e.g. "Replies: 1, latest #4812". */
  outputTile: (name: string, count: number, latest?: string) => string;
  /** Count of updates, e.g. "1 update" / "3 updates". */
  updates: (count: number) => string;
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
  /** Pause between two incoming updates, in ms. */
  intervalMs?: number;
  /** Start over once every incoming update has been played. */
  loop?: boolean;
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

const COL_W = 185;
const COL_GAP = 10.5;
const WIRE_H = 72;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const NEUTRAL = "#77777d";

const colX = (i: number) => i * (COL_W + COL_GAP) + COL_W / 2;

function wirePath(x1: number, x2: number, level: number) {
  if (x1 === x2) return `M${x1} 0 V${WIRE_H}`;
  const r = 5;
  const s = x2 > x1 ? 1 : -1;
  return `M${x1} 0 V${level - r} Q${x1} ${level} ${x1 + s * r} ${level} H${x2 - s * r} Q${x2} ${level} ${x2} ${level + r} V${WIRE_H}`;
}

function spread(count: number, from: number, to: number) {
  if (count <= 1) return [(from + to) / 2];
  return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
}

const defaultLabels: AgentBoardLabels = {
  agents: "Agents",
  projects: "Projects",
  outputs: "Outputs",
  active: "Active",
  idle: "Idle",
  agentTile: (name, active, updates) => `${name}: ${active ? "working" : "idle"}, ${updates}`,
  projectCard: (name, latest) => `${name}${latest ? `, last update: ${latest}` : ""}`,
  outputTile: (name, count, latest) => `${name}: ${count}${latest ? `, latest ${latest}` : ""}`,
  updates: (n) => `${n} ${n === 1 ? "update" : "updates"}`,
};

function FolderIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-5">
      <path d="M2 5.2C2 4.5 2.5 4 3.2 4h4.1c.4 0 .8.2 1 .5l.9 1.2h7.6c.7 0 1.2.5 1.2 1.2V8H2V5.2Z" fill="#4a9ee0" />
      <rect x="2" y="6.6" width="16" height="9.9" rx="1.4" fill="#6bbcf5" />
    </svg>
  );
}

/* Keyframes are scoped by prefix; CSS animations keep running in sync with timers (and honour reduced motion globally). */
const KEYFRAMES = `
@keyframes agent-board-in { from { opacity: 0; filter: blur(5px); transform: translateY(3px); } to { opacity: 1; filter: blur(0); transform: none; } }
@keyframes agent-board-out { from { opacity: 1; filter: blur(0); transform: none; } to { opacity: 0; filter: blur(5px); transform: translateY(-3px); } }
@keyframes agent-board-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes agent-board-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes agent-board-grow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes agent-board-pulse { from { stroke-dashoffset: 0.22; } to { stroke-dashoffset: -1; } }
`;

/** Content that blurs out / in when `value` changes. */
function Swap({
  value,
  children,
  block,
  align = "left",
}: {
  value: string;
  children?: ReactNode;
  block?: boolean;
  align?: "left" | "right";
}) {
  const content = children ?? value;
  const last = useRef<ReactNode>(content);
  const [st, setSt] = useState<{ value: string; prev: ReactNode; n: number }>({ value, prev: null, n: 0 });
  if (st.value !== value) setSt({ value, prev: last.current, n: st.n + 1 });
  useEffect(() => {
    last.current = content;
  });
  const Tag = block ? "div" : "span";
  return (
    <Tag className={cn("relative", block ? "block" : "inline-block")}>
      {st.n > 0 && (
        <Tag
          key={`out-${st.n}`}
          aria-hidden
          className={cn("pointer-events-none absolute top-0", block ? "inset-x-0" : "whitespace-nowrap", !block && (align === "right" ? "right-0" : "left-0"))}
          style={{ animation: `agent-board-out 0.25s ease-in both` }}
        >
          {st.prev}
        </Tag>
      )}
      <Tag
        key={`in-${st.n}`}
        className={block ? "block" : "inline-block"}
        style={st.n > 0 ? { animation: `agent-board-in 0.4s ${EASE} 0.08s both` } : undefined}
      >
        {content}
      </Tag>
    </Tag>
  );
}

function Node({ x, y, color, show, delay }: { x: number; y: number; color: string; show: boolean; delay: number }) {
  return (
    <circle
      cx={x}
      cy={y}
      r={3}
      fill="#1f1f21"
      stroke={color}
      strokeWidth={1.25}
      style={show ? { animation: `agent-board-fade 0.25s ease-out ${delay}s both` } : undefined}
    />
  );
}

interface Pulse {
  key: number;
  kind: "top" | "bottom";
  d: string;
  color: string;
  ms: number;
}

const tile =
  "flex h-12 w-full items-center gap-[0.5625rem] rounded-xl bg-[#1c1c1e] pl-[0.6875rem] pr-2.5 text-left [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] " +
  "transition-colors duration-150 ease-out-quint hover:bg-[#232325]";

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
  loop = false,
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

  /** Incoming updates applied to project cards / delivered to outputs. */
  const [applied, setApplied] = useState(play ? 0 : incoming.length);
  const [delivered, setDelivered] = useState(play ? 0 : incoming.length);
  const [busy, setBusy] = useState<string[]>([]);
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [hoverAgent, setHoverAgent] = useState<string | null>(null);

  const all = useMemo(() => [...updates, ...incoming], [updates, incoming]);
  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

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
    const levels = spread(bent.length, 25.5, 46.5);
    return list.map((w) => ({ ...w, d: wirePath(colX(w.ai), colX(w.pi), levels[bent.indexOf(w)] ?? 0) }));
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
    const levels = spread(bent.length, 30, 49);
    return list.map((w) => ({ ...w, d: wirePath(colX(w.pi), colX(w.oi), levels[bent.indexOf(w)] ?? 0) }));
  }, [projects, outputs, all]);

  useEffect(() => {
    if (!play) {
      setApplied(incoming.length);
      setDelivered(incoming.length);
      setBusy([]);
      setPulse(null);
      return;
    }
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number) => new Promise<void>((res) => timers.push(setTimeout(res, ms)));
    let key = 0;
    (async () => {
      for (;;) {
        setApplied(0);
        setDelivered(0);
        setBusy([]);
        await wait(initialDelayMs);
        for (let i = 0; i < incoming.length; i++) {
          if (cancelled) return;
          const u = incoming[i];
          const color = agentById.get(u.agentId)?.color ?? NEUTRAL;
          setBusy((b) => (b.includes(u.agentId) ? b : [...b, u.agentId]));
          const top = topWires.find((w) => w.agent.id === u.agentId && w.projectId === u.projectId);
          if (top) {
            const ms = top.ai === top.pi ? 450 : 750;
            setPulse({ key: ++key, kind: "top", d: top.d, color, ms });
            await wait(ms);
            if (cancelled) return;
          }
          setApplied(i + 1);
          onUpdate?.(u);
          const bottom = bottomWires.find((w) => w.projectId === u.projectId && w.outputId === u.outputId);
          await wait(300);
          if (cancelled) return;
          if (bottom) {
            const ms = bottom.pi === bottom.oi ? 700 : 800;
            setPulse({ key: ++key, kind: "bottom", d: bottom.d, color, ms });
            await wait(ms);
            if (cancelled) return;
          }
          setDelivered(i + 1);
          setPulse(null);
          await wait(intervalMs);
        }
        if (!loop || cancelled) return;
        await wait(intervalMs * 2);
      }
    })();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, incoming, initialDelayMs, intervalMs, loop, topWires, bottomWires]);

  const shown = useMemo(() => [...updates, ...incoming.slice(0, applied)], [updates, incoming, applied]);
  const landed = useMemo(() => [...updates, ...incoming.slice(0, delivered)], [updates, incoming, delivered]);

  const baseCount = (projectId: string) => updates.filter((u) => u.projectId === projectId).length;

  const cols = Math.max(agents.length, projects.length, outputs.length, 1);
  const width = cols * COL_W + (cols - 1) * COL_GAP;
  const fit = useFitScale<HTMLDivElement>(width);
  const grid = { display: "grid", gridTemplateColumns: `repeat(${cols}, ${COL_W}px)`, gap: COL_GAP } as const;

  const renderPulse = (kind: Pulse["kind"]) =>
    pulse?.kind === kind && (
      <g key={pulse.key}>
        {[5, 1.75].map((w) => (
          <path
            key={w}
            d={pulse.d}
            pathLength={1}
            fill="none"
            stroke={`color-mix(in srgb, ${pulse.color} 78%, #ffd9a8)`}
            strokeWidth={w}
            strokeLinecap="round"
            strokeDasharray="0.22 2"
            opacity={w > 2 ? 0.28 : 1}
            style={{
              animation: `agent-board-pulse ${pulse.ms}ms ease-in-out both`,
            }}
          />
        ))}
      </g>
    );

  return (
    <div {...props} ref={fit.ref} className={cn("relative", className)} style={{ width, ...props.style, ...fit.style }}>
      <style>{KEYFRAMES}</style>
      <ul aria-label={t.agents} style={grid}>
        {agents.map((a) => {
          const count = shown.filter((u) => u.agentId === a.id).length;
          const active = busy.includes(a.id);
          return (
            <li key={a.id}>
              <button
                type="button"
                aria-label={t.agentTile(a.name, active, t.updates(count))}
                className={tile}
                onClick={() => onAgentSelect?.(a)}
                onPointerEnter={() => setHoverAgent(a.id)}
                onPointerLeave={() => setHoverAgent(null)}
                onFocus={() => setHoverAgent(a.id)}
                onBlur={() => setHoverAgent(null)}
              >
                <span className="flex size-5 shrink-0 items-center justify-center [&>svg]:size-5">{a.icon}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[0.8125rem] font-medium leading-4 text-white">{a.name}</span>
                  <span className="truncate text-xs leading-4 text-[#848486]">
                    <Swap value={t.updates(count)} />
                  </span>
                </span>
                <span
                  aria-hidden
                  className={cn("size-1.5 shrink-0 -translate-y-px rounded-[50px] transition-colors duration-300", active ? "bg-[#5fc88a]" : "bg-[#454547]")}
                />
              </button>
            </li>
          );
        })}
      </ul>

      <svg aria-hidden width={width} height={WIRE_H} className="relative z-10 block overflow-visible">
        {topWires.map((w) => (
          <path
            key={`${w.agent.id}-${w.projectId}`}
            d={w.d}
            pathLength={1}
            fill="none"
            stroke={w.agent.color}
            strokeWidth={1.25}
            strokeDasharray="1 1"
            className="transition-opacity duration-200"
            style={{
              opacity: hoverAgent ? (hoverAgent === w.agent.id ? 1 : 0.2) : 0.6,
              animation: reduced ? undefined : "agent-board-draw 0.45s ease-in-out both",
            }}
          />
        ))}
        {renderPulse("top")}
        {agents.map((a, i) =>
          topWires.some((w) => w.ai === i) ? (
            <Node key={a.id} x={colX(i)} y={0} color={a.color} show={!reduced} delay={0.1} />
          ) : null,
        )}
        {projects.map((p, i) => {
          const ws = topWires.filter((w) => w.pi === i);
          if (!ws.length) return null;
          return <Node key={p.id} x={colX(i)} y={WIRE_H} color={ws.length === 1 ? ws[0].agent.color : NEUTRAL} show={!reduced} delay={0.4} />;
        })}
      </svg>

      <ul aria-label={t.projects} style={grid}>
        {projects.map((p) => {
          const mine = shown.filter((u) => u.projectId === p.id);
          const latest = mine[mine.length - 1];
          const author = latest ? agentById.get(latest.agentId) : undefined;
          const recent = mine.slice(-slots);
          const contributors = agents.filter((a) => mine.some((u) => u.agentId === a.id));
          return (
            <li key={p.id}>
              <div
                tabIndex={0}
                role="button"
                aria-label={t.projectCard(p.name, latest?.text)}
                onClick={() => onProjectSelect?.(p)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onProjectSelect?.(p);
                  }
                }}
                className="flex h-[12.125rem] cursor-pointer flex-col rounded-xl bg-[#1c1c1e] p-[0.3125rem] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.4)] transition-colors duration-150 ease-out-quint hover:bg-[#202022]"
              >
                <div className="flex h-[2.875rem] shrink-0 items-center gap-[0.5625rem] px-1.5 pb-1">
                  <span className="flex size-5 shrink-0 items-center justify-center [&>svg]:size-5">{p.icon}</span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[0.8125rem] font-medium leading-4 text-white">{p.name}</span>
                    <span className="truncate text-xs leading-4 text-[#848486]">{p.source}</span>
                  </span>
                </div>

                <div aria-live="polite" className="mt-0.5 h-[4.625rem] shrink-0 overflow-hidden rounded-md bg-[#252527] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.14)] px-2.5 py-2">
                  {latest && (
                    <Swap block value={`${mine.length}-${latest.text}`}>
                      <p
                        className="truncate text-[11px] font-medium leading-[1.125rem]"
                        style={{ color: `color-mix(in srgb, ${author?.color ?? NEUTRAL} 74%, white)` }}
                      >
                        {author?.name}
                      </p>
                      <p className="line-clamp-2 text-[0.75rem] leading-[1.125rem] text-[#e9e9e9]">{latest.text}</p>
                    </Swap>
                  )}
                </div>

                <div aria-hidden className="mt-2.5 flex h-4 shrink-0 justify-between pl-2 pr-1.5">
                  {Array.from({ length: slots }, (_, s) => {
                    const u = recent[s - (slots - recent.length)];
                    const color = u ? agentById.get(u.agentId)?.color : undefined;
                    const newest = !!u && s === slots - 1;
                    return (
                      <span key={s} className="relative h-4 w-[0.5625rem] overflow-hidden rounded-[0.125rem] bg-[#2b2b2e]">
                        {color &&
                          (newest && mine.length > baseCount(p.id) ? (
                            <span
                              key={mine.length}
                              className="absolute inset-0 origin-bottom"
                              style={{ background: color, animation: play ? `agent-board-grow 0.4s ${EASE} both` : undefined }}
                            />
                          ) : (
                            <span className="absolute inset-0 transition-colors duration-300" style={{ background: color }} />
                          ))}
                      </span>
                    );
                  })}
                </div>

                <div className="mt-auto flex h-[1.875rem] shrink-0 items-center justify-between pt-[0.1875rem] pl-1.5 pr-0.5">
                  <span className="flex items-center">
                    {contributors.map((a, i) => (
                      <span
                        key={a.id}
                        title={a.name}
                        className={cn(
                          "flex size-[1.375rem] items-center justify-center rounded-[50px] bg-[#1c1c1e] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.16),0_0_0_1.5px_#1c1c1e] [&>svg]:size-3.5",
                          i > 0 && "-ml-1.5",
                        )}
                      >
                        {a.icon}
                      </span>
                    ))}
                  </span>
                  <span className="text-xs tabular-nums text-[#848486]">
                    <Swap align="right" value={t.updates(mine.length)} />
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <svg aria-hidden width={width} height={WIRE_H} className="relative z-10 block overflow-visible">
        {bottomWires.map((w) => (
          <path
            key={`${w.projectId}-${w.outputId}`}
            d={w.d}
            pathLength={1}
            fill="none"
            stroke="#55555a"
            strokeWidth={1.25}
            strokeDasharray="1 1"
            style={{ animation: reduced ? undefined : "agent-board-draw 0.45s ease-in-out both" }}
          />
        ))}
        {renderPulse("bottom")}
        {projects.map((p, i) =>
          bottomWires.some((w) => w.pi === i) ? <Node key={p.id} x={colX(i)} y={0} color={NEUTRAL} show={!reduced} delay={0.1} /> : null,
        )}
        {outputs.map((o, i) =>
          bottomWires.some((w) => w.oi === i) ? <Node key={o.id} x={colX(i)} y={WIRE_H} color={NEUTRAL} show={!reduced} delay={0.4} /> : null,
        )}
      </svg>

      <ul aria-label={t.outputs} style={grid}>
        {outputs.map((o) => {
          const mine = landed.filter((u) => u.outputId === o.id);
          const ref = mine[mine.length - 1]?.ref;
          const label = `${mine.length} ${countLabel}${ref ? ` · ${ref}` : ""}`;
          return (
            <li key={o.id}>
              <button type="button" aria-label={t.outputTile(o.name, mine.length, ref)} className={tile} onClick={() => onOutputSelect?.(o)}>
                <span className="flex size-5 shrink-0 items-center justify-center [&>svg]:size-5">{o.icon ?? <FolderIcon />}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[0.8125rem] font-medium leading-4 text-white">{o.name}</span>
                  <span className="truncate text-xs leading-4 tabular-nums text-[#848486]">
                    <Swap value={label}>
                      {mine.length} {countLabel}
                      {ref && (
                        <>
                          {" "}
                          <span className="text-muted">· {ref}</span>
                        </>
                      )}
                    </Swap>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
