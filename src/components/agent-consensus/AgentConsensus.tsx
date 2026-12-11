import { useEffect, useId, useMemo, useState, type HTMLAttributes } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
  /** Accessible name of an agent row: its vote, or `null` while it has not answered. */
  agentVote: (name: string, option: string | null) => string;
  /** Badge when consensus is reached, e.g. "4/5 agree". */
  agree: (count: number, total: number) => string;
  /** Progress while voting, e.g. "Round 1 · 2/5 answered". `round` starts at 1. */
  progress: (round: number, answered: number, total: number) => string;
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
const EASE = [0.22, 1, 0.36, 1] as const;

/** 12px pixel-dot agent glyph. */
export function AgentGlyph({ pattern, color, className }: { pattern: string[]; color: string; className?: string }) {
  const cols = Math.max(...pattern.map((r) => r.length), 1);
  const rows = pattern.length;
  const cell = 3;
  const gap = 1.5;
  const w = cols * cell + (cols - 1) * gap;
  const h = rows * cell + (rows - 1) * gap;
  return (
    <svg aria-hidden viewBox="0 0 12 12" className={cn("size-3 shrink-0", className)}>
      <g transform={`translate(${(12 - w) / 2} ${(12 - h) / 2})`} fill={color}>
        {pattern.flatMap((row, y) =>
          [...row].map((c, x) =>
            c === "1" ? (
              <rect key={`${x}-${y}`} x={x * (cell + gap)} y={y * (cell + gap)} width={cell} height={cell} rx={0.4} />
            ) : null,
          ),
        )}
      </g>
    </svg>
  );
}

function ProgressPie({ value }: { value: number }) {
  const r = 3.4;
  const a = Math.min(Math.max(value, 0), 1) * Math.PI * 2;
  const x = 7 + r * Math.sin(a);
  const y = 7 - r * Math.cos(a);
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0">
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
  stepMs = 750,
  holdMs = 3000,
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
  const glowId = `consensus-glow-${useId().replace(/[^\w-]/g, "")}`;
  const reduced = useReducedMotion();
  const play = autoPlay && !reduced && rounds.length > 0;
  const last = Math.max(rounds.length - 1, 0);
  const n = agents.length;
  const need = quorum ?? Math.floor(n / 2) + 1;

  const [phase, setPhase] = useState<Phase>(() =>
    play ? { round: 0, answered: 0, resolved: false } : { round: last, answered: n, resolved: true },
  );
  const [cycle, setCycle] = useState(0);
  const [hover, setHover] = useState<{ kind: "agent" | "option"; id: string } | null>(null);

  useEffect(() => {
    if (!play) setPhase({ round: last, answered: n, resolved: true });
    else setPhase({ round: 0, answered: 0, resolved: false });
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
      }, holdMs);
    }
    return () => clearTimeout(t!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, phase, stepMs, holdMs, loop, last, n, winnerId]);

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
  const x1 = AGENT_W;
  const x2 = BODY_W - OPT_W;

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
    const end = x2 - 2.5;
    return [{ agent: a, optId, d: `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${end} ${y2}` }];
  });

  const isLit = (agentId: string, optId: string) =>
    !hover || (hover.kind === "agent" ? hover.id === agentId : hover.id === optId);

  const answeredAll = phase.answered >= n;
  let status: React.ReactNode;
  if (phase.resolved && winnerId) {
    const c = agents.filter((a) => rounds[phase.round]?.votes[a.id] === winnerId).length;
    status = (
      <span className="inline-flex h-5 items-center gap-1 rounded-sm bg-success-bg px-1.5 text-[0.78125rem] font-medium text-[#4ade80]">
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
      <span className="inline-flex h-5 items-center gap-1.5 text-[0.78125rem] text-muted">
        <ProgressPie value={n ? phase.answered / n : 0} />
        <span className="tabular-nums">
          {t.progress(phase.round + 1, phase.answered, n)}
        </span>
      </span>
    );
  }

  const shownDissents = winnerId
    ? dissents.filter((d) => rounds[phase.round]?.votes[d.agentId] !== winnerId && agents.some((a) => a.id === d.agentId))
    : [];

  return (
    <div
      {...props}
      className={cn("@container w-[40rem] max-w-full rounded-2xl border border-line bg-[#1c1c1e] p-4 pt-3.5", className)}
    >
      <div className="flex h-6 items-center gap-2">
        <h3 className="text-[0.8125rem] font-semibold text-fg">{title}</h3>
        <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-muted">{question}</p>
        <div role="status" aria-live="polite" className="shrink-0">
          {status}
        </div>
      </div>

      <div className="relative mt-3.5" style={{ height: bodyH }}>
        <ul aria-label={t.agents} className="absolute left-0 flex flex-col @max-[37rem]:w-[27.63%]!" style={{ top: (bodyH - agentsH) / 2, width: AGENT_W, gap: ROW_GAP }}>
          {agents.map((a) => {
            const vote = current.get(a.id);
            const voted = !!vote;
            const dissent = !!winnerId && vote !== winnerId;
            const optLabel = options.find((o) => o.id === vote)?.label;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onAgentSelect?.(a)}
                  onPointerEnter={() => setHover({ kind: "agent", id: a.id })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover({ kind: "agent", id: a.id })}
                  onBlur={() => setHover(null)}
                  aria-label={t.agentVote(a.name, optLabel ?? null)}
                  className="flex w-full items-center gap-2.5 rounded-lg bg-[#252527] px-3 text-left text-[0.84375rem] font-medium transition-colors duration-300 ease-out-quint hover:bg-hover"
                  style={{ height: ROW_H }}
                >
                  <AgentGlyph
                    pattern={a.pattern}
                    color={a.color}
                    className={cn("transition-opacity duration-300", voted ? "opacity-100" : "opacity-60")}
                  />
                  <span className={cn("truncate transition-colors duration-300", voted && !dissent ? "text-fg" : "text-muted")}>
                    {a.name}
                  </span>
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
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => onOptionSelect?.(o)}
                  onPointerEnter={() => setHover({ kind: "option", id: o.id })}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover({ kind: "option", id: o.id })}
                  onBlur={() => setHover(null)}
                  className={cn(
                    "@max-[37rem]:relative flex w-full flex-col justify-center rounded-xl border px-3.5 text-left transition-[background-color,border-color,box-shadow] duration-300 ease-out-quint hover:bg-hover",
                    won ? "border-line-strong bg-[#1f1f21] shadow-overlay" : "border-transparent bg-[#252527]",
                  )}
                  style={{ height: OPT_H }}
                >
                  <span className="flex w-full items-center gap-2">
                    <span className={cn("min-w-0 flex-1 truncate text-[0.84375rem] font-medium transition-colors duration-300", lost ? "text-muted" : "text-fg")}>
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
                  <span className={cn("mt-0.5 flex items-center text-[0.78125rem] transition-colors duration-300 @max-[37rem]:overflow-hidden @max-[37rem]:whitespace-nowrap", lost ? "text-subtle" : "text-muted")}>
                    {voters.length > 0 && (
                      <span className="mr-1.5 flex items-center">
                        {voters.map((a, i) => (
                          <motion.span
                            key={a.id}
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: lost ? 0.55 : 1 }}
                            transition={{ duration: 0.25, ease: EASE, delay: play ? 0.45 : 0 }}
                            className="size-[0.4375rem] rounded-full"
                            style={{ background: a.color, marginLeft: i ? -3 : 0 }}
                          />
                        ))}
                      </span>
                    )}
                    <span className="tabular-nums">
                      {t.votes(voters.length)}
                    </span>
                    {o.detail && (
                      <>
                        <span aria-hidden className="mx-1.5">
                          ·
                        </span>
                        <span className="truncate">{o.detail}</span>
                      </>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible @max-[37rem]:w-full @max-[37rem]:[&_*]:[vector-effect:non-scaling-stroke]" width={BODY_W} height={bodyH} viewBox={`0 0 ${BODY_W} ${bodyH}`} preserveAspectRatio="none">
          <defs>
            <filter id={glowId} x="-20%" y="-200%" width="140%" height="500%">
              <feGaussianBlur stdDeviation="2" />
            </filter>
          </defs>
          {agents.map((a, i) => (
            <circle key={a.id} cx={x1} cy={agentY(i)} r={1} fill={a.color} opacity={0.4} />
          ))}
          <AnimatePresence>
            {lines.map(({ agent, optId, d }) => {
              const dissent = !!winnerId && optId !== winnerId;
              const lit = isLit(agent.id, optId);
              const y = Number(d.slice(1).split(" ")[1]);
              return (
                <motion.g
                  key={`${cycle}-${agent.id}`}
                  initial={{ opacity: 1 }}
                  animate={{ opacity: lit ? (dissent ? 0.55 : 1) : 0.15 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {play && (
                    <motion.path
                      d={d}
                      fill="none"
                      stroke={agent.color}
                      strokeWidth={4}
                      strokeLinecap="round"
                      filter={`url(#${glowId})`}
                      initial={{ pathLength: 0, opacity: 0.9 }}
                      animate={{ pathLength: 1, opacity: 0, d }}
                      transition={{ pathLength: { duration: 0.6, ease: "easeInOut" }, opacity: { duration: 0.8, ease: "easeIn" }, d: { duration: 0.6, ease: EASE } }}
                    />
                  )}
                  <motion.path
                    d={d}
                    fill="none"
                    stroke={agent.color}
                    strokeWidth={1.25}
                    strokeLinecap="round"
                    strokeDasharray={dissent ? "3 2" : undefined}
                    initial={play ? { pathLength: 0 } : false}
                    animate={dissent ? { d } : { pathLength: 1, d }}
                    transition={{ pathLength: { duration: 0.6, ease: "easeInOut" }, d: { duration: 0.6, ease: EASE } }}
                  />
                  <motion.circle
                    cx={x1}
                    cy={y}
                    r={3}
                    fill={agent.color}
                    initial={play ? { scale: 0 } : false}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.2, ease: EASE }}
                  />
                </motion.g>
              );
            })}
          </AnimatePresence>
          {options.map((o, j) => {
            const won = winnerId === o.id;
            return won ? (
              <circle key={o.id} cx={x2} cy={optY(j)} r={3} fill="#4ade80" />
            ) : (
              <circle key={o.id} cx={x2} cy={optY(j)} r={2.25} fill="#1c1c1e" stroke={winnerId ? "#4d4d52" : "#77777d"} strokeWidth={1} />
            );
          })}
        </svg>
      </div>

      <AnimatePresence initial={false}>
        {shownDissents.length > 0 && (
          <motion.ul
            key="dissents"
            aria-label={t.dissentingAgents}
            initial={play ? { height: 0, opacity: 0, filter: "blur(4px)" } : false}
            animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="overflow-hidden"
          >
            {shownDissents.map((d, i) => {
              const a = agents.find((x) => x.id === d.agentId)!;
              return (
                <li key={d.agentId} className={cn("flex h-9 items-center gap-2.5 rounded-lg bg-[#252527] px-3 text-[0.84375rem]", i === 0 ? "mt-3.5" : "mt-1.5")}>
                  <AgentGlyph pattern={a.pattern} color={a.color} />
                  <span className="shrink-0 font-medium text-fg">{a.name}</span>
                  <span className="-ml-1 truncate text-muted">{d.note}</span>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
