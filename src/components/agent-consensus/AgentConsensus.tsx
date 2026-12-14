import { useEffect, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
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
const RING_WON =
  "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_1px_2px_rgb(0_0_0/0.4),0_12px_32px_-8px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_rgb(0_0_0/0.05),0_12px_32px_-8px_rgb(0_0_0/0.12)]";
const CARD = "var(--color-card)";
const GREEN = "light:text-[#197a45] text-[#4ade80]";
const LINE_OPACITY = 0.9;
const SPARK_SEGMENTS = 10;
const KEYFRAMES =
  "@keyframes ui-agent-consensus-back{from{stroke-dashoffset:0;opacity:0.9}to{stroke-dashoffset:1;opacity:0}}" +
  Array.from({ length: SPARK_SEGMENTS }, (_, k) => {
    const o = ((k + 1) * 0.04).toFixed(2);
    return `@keyframes ui-agent-consensus-spark-${k}{from{stroke-dashoffset:${o}}to{stroke-dashoffset:${(+o - 1.4).toFixed(2)}}}`;
  }).join("") +
  "@keyframes ui-agent-consensus-dash{from{opacity:0.9}to{opacity:0.5}}";

interface LineSlot {
  optId: string | null;
  d: string;
  seq: number;
  ghost: { d: string; n: number } | null;
}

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
  dissentingAgents: "Dissent",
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
  const x1 = 0;
  const x2 = LINES_W;

  const lines = agents.flatMap((a, i) => {
    const optId = current.get(a.id);
    const j = options.findIndex((o) => o.id === optId);
    if (!optId || j < 0) return [];
    const y1 = agentY(i);
    const y2 = optY(j);
    const mx = (x1 + x2) / 2;
    return [{ agent: a, optId, d: `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` }];
  });

  // A line draws when its agent answers; a cleared line leaves a retracting copy until the agent answers again.
  // Lines already on screen at mount appear without drawing.
  const slotsRef = useRef(new Map<string, LineSlot>());
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
  }, []);
  const slots = agents.map((a) => {
    const line = lines.find((l) => l.agent.id === a.id);
    let s = slotsRef.current.get(a.id);
    if (!s) {
      s = { optId: null, d: "", seq: 0, ghost: null };
      slotsRef.current.set(a.id, s);
    }
    if (line && line.optId !== s.optId) {
      s.optId = line.optId;
      s.d = line.d;
      s.seq = mountedRef.current ? s.seq + 1 : 0;
      s.ghost = null;
    } else if (line) s.d = line.d;
    else if (s.optId) {
      s.optId = null;
      s.ghost = play ? { d: s.d, n: (s.ghost?.n ?? 0) + 1 } : null;
    }
    return { agent: a, line, slot: s };
  });

  const isLit = (agentId: string, optId: string) =>
    !hover || (hover.kind === "agent" ? hover.id === agentId : hover.id === optId);

  let status: ReactNode;
  if (phase.resolved && winnerId) {
    const c = agents.filter((a) => rounds[phase.round]?.votes[a.id] === winnerId).length;
    status = (
      <span key="agree" className={`inline-flex h-5 animate-[ui-fade_0.4s_ease_both] items-center gap-1 rounded-sm bg-success-bg px-1.5 text-[0.78125rem] font-medium ${GREEN}`}>
        <Check aria-hidden className="size-3" strokeWidth={2.5} />
        {t.agree(c, n)}
      </span>
    );
  } else if (phase.resolved) {
    status = (
      <span key="none" className="inline-flex h-5 items-center rounded-sm bg-warning-bg px-1.5 text-[0.75rem] font-medium text-[#f0b849] light:text-warning">
        {noConsensusLabel}
      </span>
    );
  } else {
    status = [
      <span key="spoken" className="sr-only mt-[2px] tabular-nums">{t.progressSpoken(phase.round + 1, phase.answered, n)}</span>,
      <span key="progress" aria-hidden className="inline-flex items-center gap-1.5">
        <ProgressPie value={n ? phase.answered / n : 0} />
        <span className="tabular-nums">{t.progress(phase.round + 1, phase.answered, n)}</span>
      </span>,
    ];
  }

  const shownDissents = winnerId
    ? dissents.filter((d) => rounds[phase.round]?.votes[d.agentId] !== winnerId && agents.some((a) => a.id === d.agentId))
    : [];
  const lastDissents = useRef<ConsensusDissent[]>([]);
  if (shownDissents.length) lastDissents.current = shownDissents;
  const [dropped, setDropped] = useState(true);
  const holding = play && !shownDissents.length && lastDissents.current.length > 0 && !dropped;
  const hasDissents = shownDissents.length > 0;
  useEffect(() => {
    if (hasDissents) {
      setDropped(false);
      return;
    }
    if (!holding) return;
    const id = setTimeout(() => setDropped(true), 260);
    return () => clearTimeout(id);
  }, [hasDissents, holding]);
  const dissentList = hasDissents ? shownDissents : holding ? lastDissents.current : [];

  const innerRef = useRef<HTMLDivElement>(null);
  const [innerH, setInnerH] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (innerRef.current) setInnerH(innerRef.current.offsetHeight);
  });
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setInnerH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const badgeRef = useRef<HTMLSpanElement>(null);
  const [badgeW, setBadgeW] = useState(0);
  useLayoutEffect(() => {
    if (badgeRef.current) setBadgeW(badgeRef.current.offsetWidth);
  }, [consensusLabel]);

  return (
    <div
      role="group"
      aria-label={title}
      {...props}
      className={cn("@container w-[40rem] max-w-full rounded-xl bg-card pt-4 ring-card", className)}
    >
      <style href="ui-agent-consensus" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="flex h-4 items-center gap-2 px-4">
        <h3 className="text-[0.8125rem] font-medium leading-4 text-white">{title}</h3>
        <p className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4 text-white/50 light:text-black/60">{question}</p>
        <span role="status" aria-live="polite" className="inline-flex h-5 shrink-0 items-center text-xs text-white/50 light:text-black/60">
          {status}
        </span>
      </div>

      <div
        className="mt-1 overflow-hidden transition-[height] duration-[360ms] ease-grow"
        style={{ height: innerH ?? undefined }}
      >
        <div ref={innerRef} className="px-4 pb-[18px] pt-4">
          <div className="relative" style={{ height: bodyH }}>
            <ul aria-label={t.agents} className="absolute left-0 flex flex-col @max-[37rem]:w-[27.63%]!" style={{ top: (bodyH - agentsH) / 2, width: AGENT_W, gap: ROW_GAP }}>
              {slots.map(({ agent: a, line }) => {
                const vote = current.get(a.id);
                const voted = !!vote;
                const dissent = !!winnerId && vote !== winnerId;
                const optLabel = options.find((o) => o.id === vote)?.label;
                const lit = !line || isLit(a.id, line.optId);
                return (
                  <li key={a.id} className={cn("relative", play && "animate-[ui-in_0.3s_var(--ease-grow)_both] [--in-y:3px] [--in-blur:4px]")}>
                    <button
                      type="button"
                      onClick={() => onAgentSelect?.(a)}
                      onPointerEnter={() => setHover({ kind: "agent", id: a.id })}
                      onPointerLeave={() => setHover(null)}
                      onFocus={() => setHover({ kind: "agent", id: a.id })}
                      onBlur={() => setHover(null)}
                      className="relative flex w-full items-center gap-[9px] rounded-[10px] bg-fill-soft px-3 text-left text-[0.8125rem] font-medium transition-colors hover:bg-hover"
                      style={{ height: ROW_H }}
                    >
                      <AgentGlyph pattern={a.pattern} color={a.color} pulse={play && !voted} />
                      <span className={cn("truncate", !voted ? "text-white/50 light:text-black/60" : dissent ? "text-fg-soft" : "text-fg")}>{a.name}</span>
                      <span className="sr-only -ml-0.5 font-normal text-fg-soft">{t.agentAnswer(optLabel ?? null)}</span>
                      <span
                        aria-hidden
                        className={cn(
                          "pointer-events-none absolute -right-[3px] top-1/2 -mt-[3px] size-1.5 transition-[transform,opacity] duration-300 [transition-timing-function:cubic-bezier(0.32,0.72,0.24,1),ease]",
                          line ? "rounded-[50%]" : "rounded-[50px]",
                        )}
                        style={{
                          background: a.color,
                          boxShadow: `0 0 0 1.5px ${CARD}`,
                          transform: line ? "none" : "scale(0.5)",
                          opacity: !line ? 0.35 : lit ? 1 : 0.15,
                        }}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>

            <ul aria-label={t.options} className="absolute right-0 flex flex-col @max-[37rem]:w-[35.53%]!" style={{ top: (bodyH - optsH) / 2, width: OPT_W, gap: OPT_GAP }}>
              {options.map((o, j) => {
                const voters = agents.filter((a) => current.get(a.id) === o.id);
                const won = winnerId === o.id;
                const lost = !!winnerId && !won;
                return (
                  <li
                    key={o.id}
                    className="relative transition-opacity duration-300"
                    style={{ height: OPT_H, opacity: lost ? 0.6 : undefined }}
                  >
                    <button
                      type="button"
                      onClick={() => onOptionSelect?.(o)}
                      onPointerEnter={() => setHover({ kind: "option", id: o.id })}
                      onPointerLeave={() => setHover(null)}
                      onFocus={() => setHover({ kind: "option", id: o.id })}
                      onBlur={() => setHover(null)}
                      className={cn(
                        "@max-[37rem]:relative flex size-full flex-col justify-start rounded-xl bg-card pb-0 pl-3.5 pr-3 pt-2.5 text-left transition-[background-color,box-shadow] duration-[140ms,300ms] hover:bg-hover",
                        won ? RING_WON : "ring-card",
                      )}
                    >
                      <span className="flex h-4 w-full items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium leading-4 text-fg">{o.label}</span>
                        <span
                          aria-hidden={!won || undefined}
                          className="flex h-5 shrink-0 justify-end overflow-hidden transition-[width,opacity] duration-[320ms,220ms] [transition-timing-function:var(--ease-grow),ease] @max-[37rem]:absolute @max-[37rem]:-top-2.5 @max-[37rem]:right-2"
                          style={{ width: won ? badgeW || "auto" : 0, opacity: won ? 1 : 0 }}
                        >
                          <span
                            ref={j === 0 ? badgeRef : undefined}
                            className={cn(
                              "inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-sm bg-success-bg px-1.5 text-[0.75rem] font-medium",
                              GREEN,
                              play && "animate-[ui-in_0.3s_var(--ease-grow)_both] [--in-y:3px] [--in-blur:4px]",
                            )}
                          >
                            {consensusLabel}
                          </span>
                        </span>
                      </span>
                      <span className="mt-1.5 flex h-[15px] w-full items-center justify-between gap-2 text-xs leading-[15px] text-white/50 light:text-black/60 @max-[37rem]:overflow-hidden @max-[37rem]:whitespace-nowrap">
                        <span className="flex shrink-0 items-center">
                          {voters.length > 0 && (
                            <span className="mr-1.5 flex items-center gap-[3px]">
                              {voters.map((a) => (
                                <i key={a.id} className="h-[11px] w-[3px] rounded-[1.5px]" style={{ background: a.color }} />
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
                    <span
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute -left-[3px] top-1/2 -mt-[3px] size-1.5 rounded-[50%] transition-[background-color] duration-300",
                        won
                          ? "bg-[#4ade80] [box-shadow:0_0_0_1.5px_var(--color-card)]"
                          : "bg-card [box-shadow:inset_0_0_0_1.25px_rgb(255_255_255/0.28)] light:[box-shadow:inset_0_0_0_1.25px_rgb(0_0_0/0.27)]",
                        play && won && "animate-[ui-pop_0.3s_var(--ease-grow)_both] [--pop-from:0.3]",
                      )}
                    />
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
              {slots.map(({ agent, line, slot }) => {
                const dissent = !!line && !!winnerId && line.optId !== winnerId;
                const lit = !line || isLit(agent.id, line.optId);
                const drawing = play && !!line && !dissent && slot.seq > 0;
                return (
                  <g key={agent.id} style={{ opacity: lit ? 1 : 0.15, transition: "opacity 0.3s" }}>
                    {slot.ghost && (
                      <path
                        key={`ghost-${slot.ghost.n}`}
                        d={slot.ghost.d}
                        pathLength={1}
                        fill="none"
                        stroke={agent.color}
                        strokeWidth={1.25}
                        strokeLinecap="round"
                        strokeDasharray={1}
                        className="animate-[ui-agent-consensus-back_0.42s_cubic-bezier(0.55,0,0.75,0.2)_both]"
                      />
                    )}
                    {line && dissent && (
                      <path
                        key={`dash-${slot.seq}`}
                        d={line.d}
                        fill="none"
                        stroke={agent.color}
                        strokeWidth={1.25}
                        strokeLinecap="round"
                        strokeDasharray="3 2"
                        className={cn(play && "animate-[ui-agent-consensus-dash_0.4s_ease_both]")}
                        style={{ opacity: 0.5 }}
                      />
                    )}
                    {line && !dissent && (
                      <path
                        key={`line-${slot.seq}`}
                        d={line.d}
                        pathLength={1}
                        fill="none"
                        stroke={agent.color}
                        strokeWidth={1.25}
                        strokeLinecap="round"
                        strokeDasharray={1}
                        className={cn(drawing && "animate-[ui-draw_0.62s_cubic-bezier(0.65,0,0.35,1)_both]")}
                        style={{ opacity: LINE_OPACITY }}
                      />
                    )}
                    {drawing &&
                      Array.from({ length: SPARK_SEGMENTS }, (_, k) => (
                        <path
                          key={`spark-${slot.seq}-${k}`}
                          d={line.d}
                          pathLength={1}
                          fill="none"
                          stroke="white"
                          strokeWidth={1.25}
                          strokeLinecap="round"
                          strokeDasharray="0.04 2"
                          style={{
                            animation: `ui-agent-consensus-spark-${k} 0.82s cubic-bezier(0.65,0,0.35,1) both`,
                            opacity: 0.8 * (1 - k / SPARK_SEGMENTS),
                          }}
                        />
                      ))}
                  </g>
                );
              })}
            </svg>
          </div>

          {dissentList.length > 0 && (
            <ul
              aria-label={t.dissentingAgents}
              className={cn("-mb-1 mt-3.5 flex flex-col gap-1.5", play && "animate-[ui-in_0.3s_var(--ease-grow)_both] [--in-y:3px] [--in-blur:4px]")}
              style={holding ? { opacity: 0 } : undefined}
            >
              {dissentList.map((d) => {
                const a = agents.find((x) => x.id === d.agentId)!;
                return (
                  <li key={d.agentId} className="flex h-9 items-center gap-2.5 rounded-lg bg-[#252527] px-3 light:bg-raised text-[0.8125rem]">
                    <AgentGlyph pattern={a.pattern} color={a.color} />
                    <span className="shrink-0 font-medium text-fg">{a.name}</span>
                    <span className="-ml-1 truncate text-[#828284] light:text-muted">{d.note}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
