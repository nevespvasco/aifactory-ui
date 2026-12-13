import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ConsensusAgent {
  /** Stable id, referenced by round votes and dissent notes. */
  id: string;
  /** Display name. */
  name: string;
  /** Agent colour (any CSS colour); used for the glyph, vote line and vote dot. */
  color: string;
  /** Pixel glyph: rows of `1`/`0`, e.g. `["101", "101", "111"]`. */
  pattern: string[];
}

export interface ConsensusOption {
  /** Stable id, referenced by round votes. */
  id: string;
  /** Option name. */
  label: string;
  /** Short qualifier shown after the vote count. */
  detail?: string;
  /** Icon shown before the qualifier (14px). */
  detailIcon?: ReactNode;
}

export interface ConsensusRound {
  /** Vote of every agent in this round: agent id -> option id. */
  votes: Record<string, string>;
}

export interface ConsensusDissent {
  /** Agent that disagrees with the winning option. */
  agentId: string;
  /** Why it disagrees, e.g. "disagrees – keeps customer events inside our own VPC". */
  note: string;
}

/** Every UI text of the vote, so it can be translated. Entries with values are functions. */
export interface AgentConsensusLabels {
  /** Accessible name of the agents list. */
  agents: string;
  /** Accessible name of the options list. */
  options: string;
  /** Accessible name of the dissent notes list. */
  dissentingAgents: string;
  /** Accessible name of an agent row: its vote, or `null` while it has not answered. Superseded by `agentAnswer`. */
  agentVote: (name: string, option: string | null) => string;
  /** Badge when consensus is reached, e.g. "4/5 agree". */
  agree: (count: number, total: number) => string;
  /** Progress while voting, e.g. "Round 1 · 2/5 answered". `round` starts at 1. */
  progress: (round: number, answered: number, total: number) => string;
  /** Spoken version of the progress, e.g. "Round 1 · 2 of 5 answered". */
  progressSpoken: (round: number, answered: number, total: number) => string;
  /** Spoken suffix after an agent's name: its vote, or `null` while it has not answered, e.g. ": ClickHouse". */
  agentAnswer: (option: string | null) => string;
  /** Vote count of an option, e.g. "1 vote" / "3 votes". */
  votes: (count: number) => string;
}

export interface AgentConsensusProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Heading shown before the question. */
  title?: string;
  /** The question the agents vote on. */
  question: string;
  /** Voting agents, top to bottom. They answer in this order. */
  agents: ConsensusAgent[];
  /** Options the agents can vote for, top to bottom. */
  options: ConsensusOption[];
  /** Voting rounds in order. A new round starts when the previous one ends without consensus. */
  rounds: ConsensusRound[];
  /** Notes shown under the vote once consensus is reached. */
  dissents?: ConsensusDissent[];
  /** Votes an option needs to win. Defaults to a strict majority of the agents. */
  quorum?: number;
  /** Plays the vote: agents answer one by one, round after round. When false the final result is shown. */
  autoPlay?: boolean;
  /** Restart from round 1 after the result has been shown. */
  loop?: boolean;
  /** Time between two answers, in ms. */
  stepMs?: number;
  /** Time the final result stays on screen before looping, in ms. */
  holdMs?: number;
  /** Begin on the finished result (as after a loop) instead of round 1; it is replaced by the vote after `firstHoldMs`. */
  startAtResult?: boolean;
  /** How long the finished result of `startAtResult` stays before the vote starts, in ms. Defaults to `holdMs`. */
  firstHoldMs?: number;
  /** Badge text when a round ends without a winner. */
  noConsensusLabel?: string;
  /** Badge text on the winning option. */
  consensusLabel?: string;
  /** Called when an agent row is activated. */
  onAgentSelect?: (agent: ConsensusAgent) => void;
  /** Called when an option card is activated. */
  onOptionSelect?: (option: ConsensusOption) => void;
  /** Called every time a round resolves. `winnerId` is null without consensus. */
  onResolve?: (result: { round: number; winnerId: string | null }) => void;
  /** Override any UI text. */
  labels?: Partial<AgentConsensusLabels>;
}

const ROW_H = 36;
const ROW_GAP = 6;
const OPT_H = 58;
const OPT_GAP = 10;
const AGENT_W = 168;
const OPT_W = 216;
const BODY_W = 608;
const GAP_X = 3;
const LINES_W = BODY_W - AGENT_W - OPT_W - GAP_X * 2;
const RING = "0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.4)";
const EASE = [0.22, 1, 0.36, 1] as const;

/** 12px pixel-dot agent glyph. `pulse` twinkles the pixels while the agent is thinking. */
export function AgentGlyph({ pattern, color, className, pulse }: { pattern: string[]; color: string; className?: string; pulse?: boolean }) {
  const cols = Math.max(...pattern.map((r) => r.length), 1);
  const cell = 3;
  const gap = 1.5;
  const w = cols * cell + (cols - 1) * gap;
  return (
    <span aria-hidden className={cn("relative block size-3 shrink-0", className)}>
      {pattern.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "1" ? (
            <span
              key={`${x}-${y}`}
              className={cn("absolute rounded-[0.4px]", pulse && "animate-[ui-pixel_1.2s_ease-in-out_infinite]")}
              style={{
                left: (12 - w) / 2 + x * (cell + gap),
                top: y * (cell + gap),
                width: cell,
                height: cell,
                background: color,
                animationDelay: pulse ? `${(x + y) * 0.12}s` : undefined,
              }}
            />
          ) : null,
        ),
      )}
    </span>
  );
}

function ProgressPie({ value }: { value: number }) {
  const r = 3.4;
  const a = Math.min(Math.max(value, 0), 1) * Math.PI * 2;
  const x = 7 + r * Math.sin(a);
  const y = 7 - r * Math.cos(a);
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-3 shrink-0">
      <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
      {value >= 1 ? (
        <circle cx="7" cy="7" r={r} fill="currentColor" />
      ) : value > 0 ? (
        <path d={`M7 7 L7 ${7 - r} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x} ${y} Z`} fill="currentColor" />
      ) : null}
    </svg>
  );
}

const defaultLabels: AgentConsensusLabels = {
  agents: "Agents",
  options: "Options",
  dissentingAgents: "Dissenting agents",
  agentVote: (name, option) => `${name}${option ? `, voted ${option}` : ", waiting"}`,
  agree: (c, n) => `${c}/${n} agree`,
  progress: (round, answered, n) => `Round ${round} · ${answered}/${n} answered`,
  progressSpoken: (round, answered, n) => `Round ${round} · ${answered} of ${n} answered`,
  agentAnswer: (option) => `: ${option ?? "thinking"}`,
  votes: (n) => `${n} ${n === 1 ? "vote" : "votes"}`,
};

interface Phase {
  round: number;
  answered: number;
  resolved: boolean;
}

/**
 * Multi-agent vote: agents on the left draw a line to the option they pick, round after round,
 * until one option reaches the quorum.
 */
export function AgentConsensus({
  title = "Consensus",
  question,
  agents,
  options,
  rounds,
  dissents = [],
  quorum,
  autoPlay = true,
  loop = true,
  stepMs = 925,
  holdMs = 3000,
  startAtResult = false,
  firstHoldMs,
  noConsensusLabel = "No consensus",
  consensusLabel = "Consensus",
  onAgentSelect,
  onOptionSelect,
  onResolve,
  labels: labelOverrides,
  className,
  ...props
}: AgentConsensusProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const play = autoPlay && !reduced && rounds.length > 0;
  const last = Math.max(rounds.length - 1, 0);
  const n = agents.length;
  const need = quorum ?? Math.floor(n / 2) + 1;

  const [phase, setPhase] = useState<Phase>(() =>
    play && !startAtResult ? { round: 0, answered: 0, resolved: false } : { round: last, answered: n, resolved: true },
  );
  const [cycle, setCycle] = useState(0);
  const [hover, setHover] = useState<{ kind: "agent" | "option"; id: string } | null>(null);

  useEffect(() => {
    if (!play) setPhase({ round: last, answered: n, resolved: true });
    else if (!startAtResult) setPhase({ round: 0, answered: 0, resolved: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, last, n]);

  const tally = (round: number) => {
    const counts = new Map<string, number>();
    for (const a of agents) {
      const v = rounds[round]?.votes[a.id];
      if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    let winner: string | null = null;
    for (const [id, c] of counts) if (c >= need) winner = id;
    return winner;
  };

  const winnerId = phase.resolved ? tally(phase.round) : null;

  useEffect(() => {
    if (!play) return;
    let t: ReturnType<typeof setTimeout>;
    if (!phase.resolved) {
      if (phase.answered < n) {
        t = setTimeout(() => setPhase((p) => ({ ...p, answered: p.answered + 1 })), stepMs);
      } else {
        t = setTimeout(() => {
          setPhase((p) => ({ ...p, resolved: true }));
          onResolve?.({ round: phase.round + 1, winnerId: tally(phase.round) });
        }, Math.min(stepMs, 250));
      }
    } else if (!winnerId && phase.round < last) {
      t = setTimeout(() => setPhase({ round: phase.round + 1, answered: 0, resolved: false }), stepMs * 2);
    } else if (loop) {
      t = setTimeout(() => {
        setCycle((c) => c + 1);
        setPhase({ round: 0, answered: 0, resolved: false });
      }, cycle === 0 && startAtResult ? (firstHoldMs ?? holdMs) : holdMs);
    }
    return () => clearTimeout(t!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, phase, stepMs, holdMs, firstHoldMs, startAtResult, cycle, loop, last, n, winnerId]);

  /** Current vote of each agent: this round's if it already answered, otherwise last round's. */
  const current = useMemo(() => {
    const m = new Map<string, string>();
    agents.forEach((a, i) => {
      const v = i < phase.answered ? rounds[phase.round]?.votes[a.id] : rounds[phase.round - 1]?.votes[a.id];
      if (v) m.set(a.id, v);
    });
    return m;
  }, [agents, rounds, phase.round, phase.answered]);

  const agentsH = n * ROW_H + Math.max(n - 1, 0) * ROW_GAP;
  const optsH = options.length * OPT_H + Math.max(options.length - 1, 0) * OPT_GAP;
  const bodyH = Math.max(agentsH, optsH);
  const agentY = (i: number) => (bodyH - agentsH) / 2 + i * (ROW_H + ROW_GAP) + ROW_H / 2;
  const optY = (j: number) => (bodyH - optsH) / 2 + j * (OPT_H + OPT_GAP) + OPT_H / 2;
  const x1 = -GAP_X;
  const x2 = LINES_W + GAP_X;

  const lines = agents.flatMap((a, i) => {
    const optId = current.get(a.id);
    const j = options.findIndex((o) => o.id === optId);
    if (!optId || j < 0) return [];
    // Fan the lines that land on one option, using the round the vote belongs to.
    const r = i < phase.answered ? phase.round : phase.round - 1;
    const group = agents.filter((b) => rounds[r]?.votes[b.id] === optId);
    const k = group.findIndex((b) => b.id === a.id);
    const y1 = agentY(i);
    const y2 = optY(j) + (k - (group.length - 1) / 2) * 5;
    const mx = (x1 + x2) / 2;
    const end = x2;
    return [{ agent: a, optId, d: `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${end} ${y2}` }];
  });

  const lastLines = useRef(lines);
  const prevCycle = useRef(cycle);
  const [ghosts, setGhosts] = useState<typeof lines>([]);
  useEffect(() => {
    if (prevCycle.current === cycle) {
      lastLines.current = lines;
      return;
    }
    prevCycle.current = cycle;
    if (!lastLines.current.length) return;
    setGhosts(lastLines.current);
    lastLines.current = lines;
  }, [cycle, lines]);
  useEffect(() => {
    if (!ghosts.length) return;
    const t = setTimeout(() => setGhosts([]), 450);
    return () => clearTimeout(t);
  }, [ghosts]);

  const isLit = (agentId: string, optId: string) =>
    !hover || (hover.kind === "agent" ? hover.id === agentId : hover.id === optId);

  const answeredAll = phase.answered >= n;
  let status: React.ReactNode;
  if (phase.resolved && winnerId) {
    const c = agents.filter((a) => rounds[phase.round]?.votes[a.id] === winnerId).length;
    status = (
      <span className="inline-flex h-5 animate-[ui-fade_0.4s_ease_both] items-center gap-1 rounded-sm bg-success-bg px-1.5 text-[0.78125rem] font-medium text-[#4ade80]">
        <Check aria-hidden className="size-3" strokeWidth={2.5} />
        {t.agree(c, n)}
      </span>
    );
  } else if (phase.resolved) {
    status = (
      <span className="inline-flex h-5 items-center rounded-sm bg-warning-bg px-1.5 text-[0.75rem] font-medium text-[#f0b849]">
        {noConsensusLabel}
      </span>
    );
  } else {
    status = (
      <span className="inline-flex h-5 items-center text-xs text-white/45">
        <span className="sr-only tabular-nums">{t.progressSpoken(phase.round + 1, phase.answered, n)}</span>
        <span aria-hidden className="inline-flex items-center gap-1.5">
          <ProgressPie value={n ? phase.answered / n : 0} />
          <span className="tabular-nums">{t.progress(phase.round + 1, phase.answered, n)}</span>
        </span>
      </span>
    );
  }

  const shownDissents = winnerId
    ? dissents.filter((d) => rounds[phase.round]?.votes[d.agentId] !== winnerId && agents.some((a) => a.id === d.agentId))
    : [];

  return (
    <div
      role="group"
      aria-label={title}
      {...props}
      className={cn("@container w-[40rem] max-w-full rounded-xl bg-[#1c1c1f] px-4 pb-[18px] pt-4", className)}
      style={{ boxShadow: RING, ...props.style }}
    >
      <div className="flex h-4 items-center gap-2">
        <h3 className="text-[0.8125rem] font-medium leading-4 text-white">{title}</h3>
        <p className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4 text-white/45">{question}</p>
        <div role="status" aria-live="polite" className="shrink-0">
          {status}
        </div>
      </div>

      <div className="relative mt-5" style={{ height: bodyH }}>
        <ul aria-label={t.agents} className="absolute left-0 flex flex-col @max-[37rem]:w-[27.63%]!" style={{ top: (bodyH - agentsH) / 2, width: AGENT_W, gap: ROW_GAP }}>
          {agents.map((a) => {
            const vote = current.get(a.id);
            const voted = !!vote;
            const dissent = !!winnerId && vote !== winnerId;
            const optLabel = options.find((o) => o.id === vote)?.label;
            return (
              <li key={a.id} className={cn(play && "animate-[ui-in_0.3s_var(--ease-grow)_both] [--in-y:3px] [--in-blur:4px]")}>
                <button
                  type="button"
                  onClick={() => onAgentSelect?.(a)}
                  onPointerEnter={() => setHover({ kind: "agent", id: a.id })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover({ kind: "agent", id: a.id })}
                  onBlur={() => setHover(null)}
                  className="flex w-full items-center gap-[9px] rounded-[10px] bg-white/5 px-3 text-left text-[0.8125rem] font-medium transition-colors hover:bg-hover"
                  style={{ height: ROW_H }}
                >
                  <AgentGlyph pattern={a.pattern} color={a.color} pulse={play && !voted} />
                  <span className={cn("truncate", voted && !dissent ? "text-fg" : "text-white/45")}>{a.name}</span>
                  <span className="sr-only font-normal text-fg-soft">{t.agentAnswer(optLabel ?? null)}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <ul aria-label={t.options} className="absolute right-0 flex flex-col @max-[37rem]:w-[35.53%]!" style={{ top: (bodyH - optsH) / 2, width: OPT_W, gap: OPT_GAP }}>
          {options.map((o) => {
            const voters = agents.filter((a) => current.get(a.id) === o.id);
            const won = winnerId === o.id;
            const lost = !!winnerId && !won;
            return (
              <li key={o.id} className={cn(play && "animate-[ui-in_0.3s_var(--ease-grow)_both] [--in-y:3px] [--in-blur:4px]")}>
                <button
                  type="button"
                  onClick={() => onOptionSelect?.(o)}
                  onPointerEnter={() => setHover({ kind: "option", id: o.id })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover({ kind: "option", id: o.id })}
                  onBlur={() => setHover(null)}
                  className={cn(
                    "@max-[37rem]:relative flex w-full flex-col justify-start transition-[background-color,box-shadow,opacity] rounded-xl pb-0 pl-3.5 pr-3 pt-2.5 text-left duration-300 hover:bg-hover",
                    lost && "opacity-60",
                    won ? "bg-[#1f1f21]" : "bg-[#1c1c1f]",
                  )}
                  style={{ height: OPT_H, boxShadow: won ? `${RING}, 0 12px 32px -8px rgba(0,0,0,0.6)` : RING }}
                >
                  <span className="flex h-4 w-full items-center gap-2">
                    <span className={cn("min-w-0 flex-1 truncate text-[0.8125rem] font-medium leading-4", "text-fg")}>
                      {o.label}
                    </span>
                    {won && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.3, ease: EASE }}
                        className="inline-flex h-5 items-center rounded-sm bg-success-bg px-1.5 text-[0.75rem] @max-[37rem]:absolute @max-[37rem]:-top-2.5 @max-[37rem]:right-2 font-medium text-[#4ade80]"
                      >
                        {consensusLabel}
                      </motion.span>
                    )}
                  </span>
                  <span className={cn("mt-1.5 flex h-[15px] w-full items-center justify-between gap-2 text-xs leading-[15px] @max-[37rem]:overflow-hidden @max-[37rem]:whitespace-nowrap", "text-white/45")}>
                    <span className="flex shrink-0 items-center">
                      {voters.length > 0 && (
                        <span className="mr-1.5 flex items-center gap-[3px]">
                          {voters.map((a) => (
                            <span
                              key={a.id}
                              className="h-[11px] w-[3px] rounded-[1px]"
                              style={{ background: a.color }}
                            />
                          ))}
                        </span>
                      )}
                      <span className="tabular-nums">{t.votes(voters.length)}</span>
                    </span>
                    {o.detail && (
                      <span className="flex min-w-0 items-center gap-[5px]">
                        {o.detailIcon && <span aria-hidden className="flex shrink-0 [&_svg]:size-3.5">{o.detailIcon}</span>}
                        <span className="truncate tabular-nums">{o.detail}</span>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <svg
          aria-hidden
          className="pointer-events-none absolute top-0 overflow-visible @max-[37rem]:left-[calc(27.63%+3px)]! @max-[37rem]:w-[calc(36.84%-6px)]! @max-[37rem]:[&_*]:[vector-effect:non-scaling-stroke]"
          style={{ left: AGENT_W + GAP_X, width: LINES_W }}
          height={bodyH}
          viewBox={`0 0 ${LINES_W} ${bodyH}`}
          preserveAspectRatio="none"
        >
          <style href="ui-consensus-spark" precedence="default">
            {"@keyframes ui-consensus-back{from{stroke-dashoffset:0;opacity:1}to{stroke-dashoffset:1;opacity:0}}@keyframes ui-consensus-spark{from{stroke-dashoffset:0.1;opacity:0.7}to{stroke-dashoffset:-1;opacity:0}}"}
          </style>
          {ghosts.map(({ agent, optId, d }) => (
            <path
              key={`ghost-${agent.id}-${optId}`}
              d={d}
              pathLength={1}
              fill="none"
              stroke={agent.color}
              strokeWidth={1.25}
              strokeLinecap="round"
              strokeDasharray={1}
              className="animate-[ui-consensus-back_0.42s_cubic-bezier(0.55,0,0.75,0.2)_both]"
            />
          ))}
          {lines.map(({ agent, optId, d }) => {
            const dissent = !!winnerId && optId !== winnerId;
            const lit = isLit(agent.id, optId);
            return (
              <g key={`${cycle}-${agent.id}-${optId}`} style={{ opacity: lit ? (dissent ? 0.55 : 1) : 0.15, transition: "opacity 0.3s" }}>
                {dissent ? (
                  <path d={d} fill="none" stroke={agent.color} strokeWidth={1.25} strokeLinecap="round" strokeDasharray="3 2" />
                ) : (
                  <>
                    <path
                      d={d}
                      pathLength={1}
                      fill="none"
                      stroke={agent.color}
                      strokeWidth={1.25}
                      strokeLinecap="round"
                      strokeDasharray={1}
                      className={cn(play && "animate-[ui-draw_0.62s_cubic-bezier(0.65,0,0.35,1)_both]")}
                    />
                    {play && (
                      <path
                        d={d}
                        pathLength={1}
                        fill="none"
                        stroke="white"
                        strokeWidth={1.25}
                        strokeLinecap="round"
                        strokeDasharray="0.1 2"
                        className="animate-[ui-consensus-spark_0.82s_cubic-bezier(0.65,0,0.35,1)_both]"
                      />
                    )}
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {agents.map((a, i) => {
          const line = lines.find((l) => l.agent.id === a.id);
          const dissent = !!line && !!winnerId && line.optId !== winnerId;
          const lit = !line || isLit(a.id, line.optId);
          return (
            <span
              key={`${a.id}-dot`}
              aria-hidden
              className={cn(
                "pointer-events-none absolute -ml-[3px] -mt-[3px] size-1.5 transition-[transform,opacity] duration-300 [transition-timing-function:cubic-bezier(0.32,0.72,0.24,1),ease] @max-[37rem]:left-[27.63%]!",
                line ? "rounded-[50%]" : "rounded-[50px]",
              )}
              style={{
                left: AGENT_W,
                top: agentY(i),
                background: a.color,
                boxShadow: "0 0 0 1.5px #1c1c1f",
                transform: line ? "none" : "scale(0.5)",
                opacity: !line ? 0.4 : lit ? (dissent ? 0.55 : 1) : 0.15,
              }}
            />
          );
        })}
        {options.map((o, j) => {
          const won = winnerId === o.id;
          return (
            <span
              key={o.id}
              aria-hidden
              className={cn("pointer-events-none absolute size-1.5 rounded-[50%] transition-[background-color,box-shadow] duration-300 @max-[37rem]:right-[35.53%]!", play && "animate-[ui-pop_0.3s_var(--ease-grow)_both]")}
              style={{
                right: OPT_W,
                top: optY(j),
                transform: "translate(50%, -50%)",
                background: won ? "#4ade80" : "#1c1c1f",
                boxShadow: won ? undefined : "inset 0 0 0 1.25px rgb(255 255 255 / 0.28)",
              }}
            />
          );
        })}
      </div>

      {shownDissents.length > 0 && (
        <ul aria-label={t.dissentingAgents}>
          {shownDissents.map((d, i) => {
            const a = agents.find((x) => x.id === d.agentId)!;
            return (
              <li
                key={`${cycle}-${d.agentId}`}
                className={cn(
                  "flex h-9 items-center gap-2.5 rounded-lg bg-[#252527] px-3 text-[0.8125rem]",
                  play && "animate-[ui-in_0.3s_var(--ease-grow)_both] [--in-blur:4px]",
                  i === 0 ? "mt-3.5" : "mt-1.5",
                )}
              >
                <AgentGlyph pattern={a.pattern} color={a.color} />
                <span className="shrink-0 font-medium text-fg">{a.name}</span>
                <span className="-ml-1 truncate text-[#828284]">{d.note}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
