import { useEffect, useMemo, useRef, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

/** One candidate solution entering the bracket. */
export interface JudgeEntrant {
  /** Stable id. */
  id: string;
  /** Short name of the approach, shown on its bracket card. */
  name: string;
  /** Provider / model mark (about 12px). */
  icon?: ReactNode;
  /** One-line stats under the name in the comparison panel, e.g. `Sonnet · +18 −4 · 3 files · 42/42 tests`. */
  meta?: string;
  /** What the solution does, shown in the comparison panel. */
  summary?: string;
  /** Optional key line of the change, shown on its own line under the summary. */
  snippet?: string;
}

/** The judge's verdict for one match: scores for the top and bottom entrant. */
export interface JudgeMatchResult {
  /** Scores `[top, bottom]`; the higher one advances. */
  scores: [number, number];
}

export type JudgeBracketStatus = "idle" | "judging" | "done";

/** Every UI text of the bracket that is not a prop of its own (`title`, `roundLabels`, `idleLabel`, `judgingLabel`). Entries that carry values are functions. */
export interface JudgeBracketLabels {
  /** Accessible name of the whole bracket. */
  bracket: (title: string, task: string) => string;
  /** Pill label once every match is decided. */
  done: string;
  /** Name of a match in the first two rounds, e.g. "Semifinal 2". The final uses the round label alone. */
  matchTitle: (round: string, number: number) => string;
  /** Accessible name of a bracket card; `score` is formatted and only given once the match is decided. */
  entrant: (name: string, score: string | undefined, match: string) => string;
  /** Panel status of a decided match that is not the final; `scores` is e.g. "9.1 – 7.4". */
  advances: (winner: string, scores: string) => string;
  /** Panel status of the decided final. */
  wins: (winner: string, scores: string) => string;
  /** Panel status while the judge compares the open match. */
  comparing: (judge: string) => string;
  /** Header progress, e.g. "Semifinal · 5/7". */
  progress: (round: string, decided: number, total: number) => ReactNode;
}

export interface JudgeBracketProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "results"> {
  /** Label at the start of the header. */
  title?: string;
  /** The task the entrants were built for. */
  task: string;
  /** Name of the judging model, used in "<judge> is comparing...". */
  judge: string;
  /** Exactly 8 entrants, in bracket order (pairs are quarterfinals). */
  entrants: JudgeEntrant[];
  /** 7 verdicts in play order: 4 quarterfinals, 2 semifinals, the final. */
  results: JudgeMatchResult[];
  /** Controlled number of decided matches (0–7). When set, `autoPlay` does not advance it: feed `onDecidedChange` back. */
  decided?: number;
  /** Called with the new number of decided matches. */
  onDecidedChange?: (decided: number) => void;
  /** Number of matches already decided on mount (0–7) when `decided` is not controlled. */
  initialDecided?: number;
  /** Controlled judging state (the pill and the "comparing" status). Without it, a controlled `decided` above 0 counts as judging. */
  judging?: boolean;
  /** Called when judging starts. */
  onJudgingChange?: (judging: boolean) => void;
  /** Controlled match open in the comparison panel (`null` follows the live match). */
  selectedMatch?: number | null;
  /** Initial open match when uncontrolled (`null` follows the live match). */
  defaultSelectedMatch?: number | null;
  /** Called with the match opened in the panel (`null` when the pin is released). */
  onSelectedMatchChange?: (match: number | null) => void;
  /** Plays the tournament: starts judging after `startDelay`, then decides one match every `matchDuration`. */
  autoPlay?: boolean;
  /** Delay before judging starts, in ms. */
  startDelay?: number;
  /** Time the judge spends on each match, in ms. */
  matchDuration?: number;
  /** Column / round names. */
  roundLabels?: [string, string, string];
  /** Panel status before judging starts. */
  idleLabel?: string;
  /** Pill label while judging. */
  judgingLabel?: string;
  /** Called when a match is decided. */
  onDecide?: (match: number, winner: JudgeEntrant) => void;
  /** Called when a match card is pressed. */
  onSelectMatch?: (match: number) => void;
  /** Formats a score. Defaults to one decimal. */
  formatScore?: (score: number) => string;
  /** Override any UI text. */
  labels?: Partial<JudgeBracketLabels>;
}

const defaultLabels: JudgeBracketLabels = {
  bracket: (title, task) => `${title}: ${task}`,
  done: "Done",
  matchTitle: (round, number) => `${round} ${number}`,
  entrant: (name, score, match) => `${name}${score !== undefined ? ` ${score}` : ""}, ${match}`,
  advances: (winner, scores) => `${winner} advances · ${scores}`,
  wins: (winner, scores) => `${winner} wins · ${scores}`,
  comparing: (judge) => `${judge} is comparing...`,
  progress: (round, decided, total) => (
    <>
      {round} · {decided}/{total}
    </>
  ),
};

const TOTAL = 7;
const CARD_W = 208;
const CARD_H = 40;
const COL_X = [0, 236, 472];
const ELBOW = 14;
const R = 6;

/** Vertical centre of a slot in a column. */
const slotY = (col: number, i: number) =>
  col === 0 ? Math.floor(i / 2) * 100 + (i % 2) * 44 + 20 : col === 1 ? i * 100 + 42 : i * 200 + 92;

const roundOf = (m: number) => (m < 4 ? 0 : m < 6 ? 1 : 2);
const indexInRound = (m: number) => (m < 4 ? m : m < 6 ? m - 4 : 0);

/** Elbow connector from a card's right edge to the next column. */
function connector(x: number, y1: number, y2: number) {
  const ex = x + ELBOW;
  if (Math.abs(y2 - y1) < 1) return `M${x} ${y1}H${x + ELBOW * 2}`;
  const s = y2 > y1 ? 1 : -1;
  return `M${x} ${y1}H${ex - R}Q${ex} ${y1} ${ex} ${y1 + s * R}V${y2 - s * R}Q${ex} ${y2} ${ex + R} ${y2}H${x + ELBOW * 2}`;
}

const JudgeMark = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className="text-muted">
    <path d="M2 3.5h2.5v9H2M4.5 8h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="11.5" cy="8" r="2.3" fill="currentColor" />
  </svg>
);

const IconTile = ({ children, dim }: { children?: ReactNode; dim?: boolean }) => (
  <span
    className={cn(
      "flex size-[1.125rem] shrink-0 items-center justify-center rounded-[0.3125rem] border border-white/[0.06] bg-[#151517] transition-opacity duration-300",
      dim && "opacity-55",
    )}
  >
    {children}
  </span>
);

function Shimmer({ children, on }: { children: string; on: boolean }) {
  const reduce = useReducedMotion();
  if (!on || reduce) return <>{children}</>;
  return (
    <motion.span
      className="bg-clip-text text-transparent"
      style={{
        backgroundImage:
          "linear-gradient(90deg, var(--color-muted) 0%, var(--color-muted) 35%, var(--color-fg) 50%, var(--color-muted) 65%, var(--color-muted) 100%)",
        backgroundSize: "300% 100%",
      }}
      initial={{ backgroundPosition: "100% 0" }}
      animate={{ backgroundPosition: "0% 0" }}
      transition={{ duration: 1.1, ease: "linear", repeat: Infinity, repeatDelay: 0.1 }}
    >
      {children}
    </motion.span>
  );
}

/**
 * Single-elimination bracket where a judge model compares 8 candidate solutions pair by pair. Winners
 * advance column by column and the panel below opens the current (or clicked) match side by side.
 */
export function JudgeBracket({
  title = "Judge",
  task,
  judge,
  entrants,
  results,
  decided: decidedProp,
  onDecidedChange,
  initialDecided = 0,
  judging: judgingProp,
  onJudgingChange,
  selectedMatch: selectedProp,
  defaultSelectedMatch = null,
  onSelectedMatchChange,
  autoPlay = true,
  startDelay = 1600,
  matchDuration = 1820,
  roundLabels = ["Quarterfinal", "Semifinal", "Final"],
  idleLabel = "Not judged yet",
  judgingLabel = "Judging",
  onDecide,
  onSelectMatch,
  formatScore = (n) => n.toFixed(1),
  labels: labelOverrides,
  className,
  ...props
}: JudgeBracketProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const clampDecided = (n: number) => Math.min(TOTAL, Math.max(0, n));
  const [decidedRaw, setDecided] = useControllableState<number>({
    value: decidedProp,
    defaultValue: clampDecided(initialDecided),
    onChange: onDecidedChange,
  });
  const decided = clampDecided(decidedRaw);
  const decidedControlled = decidedProp !== undefined;
  const [judgingState, setJudging] = useControllableState<boolean>({
    value: judgingProp,
    defaultValue: initialDecided > 0 && initialDecided < TOTAL,
    onChange: onJudgingChange,
  });
  const judging = judgingState || (decidedControlled && judgingProp === undefined && decided > 0);
  const [selected, setSelected] = useControllableState<number | null>({
    value: selectedProp,
    defaultValue: defaultSelectedMatch,
    onChange: onSelectedMatchChange,
  });
  // Only decisions made after mount animate in; pre-decided matches render settled.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const animateIn = mounted.current && !reduce;
  const fit = useFitScale<HTMLDivElement>(COL_X[2] + CARD_W);
  const fitStyle = fit.style && { width: COL_X[2] + CARD_W, ...fit.style };

  const status: JudgeBracketStatus = decided >= TOTAL ? "done" : judging ? "judging" : "idle";

  // Participants and winners for every match given the number decided.
  const bracket = useMemo(() => {
    const winners: (JudgeEntrant | undefined)[] = [];
    const players: [JudgeEntrant | undefined, JudgeEntrant | undefined][] = [];
    for (let m = 0; m < TOTAL; m++) {
      const pair: [JudgeEntrant | undefined, JudgeEntrant | undefined] =
        m < 4 ? [entrants[m * 2], entrants[m * 2 + 1]] : m < 6 ? [winners[(m - 4) * 2], winners[(m - 4) * 2 + 1]] : [winners[4], winners[5]];
      players.push(pair);
      const r = results[m];
      winners.push(m < decided && r && pair[0] && pair[1] ? (r.scores[0] >= r.scores[1] ? pair[0] : pair[1]) : undefined);
    }
    return { players, winners };
  }, [entrants, results, decided]);

  useEffect(() => {
    // The demo clock only drives state the app does not control.
    if (!autoPlay || status === "done" || decidedControlled) return;
    if (status === "idle") {
      const t = setTimeout(() => setJudging(true), startDelay);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDecided((d) => Math.min(TOTAL, d + 1)), matchDuration);
    return () => clearTimeout(t);
  }, [autoPlay, status, decided, startDelay, matchDuration, decidedControlled]);

  useEffect(() => {
    if (decided === 0) return;
    const w = bracket.winners[decided - 1];
    if (w) onDecide?.(decided - 1, w);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decided]);

  const live = Math.min(decided, TOTAL - 1);
  const shown = selected ?? live;
  const activeMatch = status === "judging" ? decided : -1;

  const select = (m: number) => {
    setSelected((s) => (s === m ? null : m));
    onSelectMatch?.(m);
  };

  const matchTitle = (m: number) => (roundOf(m) === 2 ? roundLabels[2] : text.matchTitle(roundLabels[roundOf(m)], indexInRound(m) + 1));

  // Card in column `col`, slot `i`: the entrant there (col 0), or the winner of the feeding match.
  const slot = (col: number, i: number) => {
    const entrant = col === 0 ? entrants[i] : bracket.winners[col === 1 ? i : 4 + i];
    const match = col === 0 ? Math.floor(i / 2) : col === 1 ? 4 + Math.floor(i / 2) : 6;
    const side = i % 2;
    const r = results[match];
    const isDecided = match < decided;
    const won = isDecided && r ? (r.scores[side] ?? 0) >= (r.scores[1 - side] ?? 0) : undefined;
    return { entrant, match, side, score: isDecided ? r?.scores[side] : undefined, won, active: match === activeMatch };
  };

  const fade = (delay = 0, duration = 0.3) =>
    reduce ? { duration: 0 } : { duration, delay, ease: [0.22, 1, 0.36, 1] as const };

  const cards: ReactNode[] = [];
  const paths: ReactNode[] = [];
  const counts = [8, 4, 2];
  for (let col = 0; col < 3; col++) {
    for (let i = 0; i < counts[col]; i++) {
      const s = slot(col, i);
      const y = slotY(col, i);
      const x = COL_X[col];
      // connector to the next column (the final's two slots meet in no further column)
      if (col < 2) {
        const ny = slotY(col + 1, Math.floor(i / 2));
        const state = s.won === undefined ? "pending" : s.won ? "won" : "lost";
        paths.push(
          <path
            key={`p${col}-${i}`}
            d={connector(x + CARD_W, y, ny)}
            fill="none"
            strokeWidth={1}
            stroke={state === "won" ? "rgb(255 255 255 / 0.3)" : state === "lost" ? "rgb(255 255 255 / 0.13)" : "rgb(255 255 255 / 0.12)"}
            strokeDasharray={state === "lost" ? "2.5 2.5" : undefined}
          />,
        );
      }
      const style = { left: x, top: y - CARD_H / 2, width: CARD_W, height: CARD_H };
      if (!s.entrant) {
        cards.push(
          <div
            key={`c${col}-${i}`}
            aria-hidden
            className="absolute rounded-lg border border-dashed border-white/[0.14] bg-white/[0.012]"
            style={style}
          />,
        );
        continue;
      }
      const lost = s.won === false;
      cards.push(
        <motion.button
          key={`c${col}-${i}-${s.entrant.id}`}
          type="button"
          onClick={() => select(s.match)}
          aria-pressed={shown === s.match}
          aria-label={text.entrant(s.entrant.name, s.score !== undefined ? formatScore(s.score) : undefined, matchTitle(s.match))}
          initial={col === 0 || !animateIn ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={fade(0.05, 0.45)}
          className={cn(
            "absolute flex items-center gap-[0.4375rem] rounded-lg border bg-surface pr-2.5 pl-2.5 text-left text-[0.78125rem]",
            "transition-[border-color,background-color] duration-200 hover:border-white/[0.16] hover:bg-[#1f1f21]",
            s.active ? "border-white/[0.13]" : "border-white/[0.08]",
            shown === s.match && status !== "idle" && !s.active && "border-white/[0.13]",
          )}
          style={style}
        >
          <motion.span
            key={s.won === undefined ? "open" : "closed"}
            initial={col === 0 && s.won !== undefined && animateIn ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={fade(0.22, 0.35)}
            className="flex min-w-0 flex-1 items-center gap-[0.4375rem]"
          >
            <IconTile dim={lost}>{s.entrant.icon}</IconTile>
            <span className={cn("truncate transition-colors duration-300", lost ? "text-muted" : "text-fg")}>
              <Shimmer on={s.active}>{s.entrant.name}</Shimmer>
            </span>
          </motion.span>
          {/* flex ignores this space; it keeps name and score apart in the text that assistive tech and axe read */}
          {s.score !== undefined && " "}
          {s.score !== undefined && (
            <span className={cn("shrink-0 tabular-nums text-[0.78125rem]", lost ? "text-subtle" : "text-fg")}>{formatScore(s.score)}</span>
          )}
        </motion.button>,
      );
    }
  }

  const [a, b] = bracket.players[shown] ?? [];
  const shownDecided = shown < decided;
  const shownWinner = bracket.winners[shown];
  const panelStatus =
    shownDecided && shownWinner
      ? (shown === TOTAL - 1 ? text.wins : text.advances)(shownWinner.name, results[shown]?.scores.map(formatScore).join(" – ") ?? "")
      : status === "judging" && shown === decided
        ? text.comparing(judge)
        : idleLabel;

  return (
    <section {...props} aria-label={text.bracket(title, task)} className={cn("@container flex w-[42.5rem] max-w-full flex-col text-[0.8125rem]", className)}>
      <header className="flex h-5 items-center gap-2">
        <JudgeMark />
        <span className="font-medium text-fg">{title}</span>
        <span className="min-w-0 flex-1 truncate text-muted">{task}</span>
        {status !== "idle" && (
          <motion.span
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={fade(0, 0.12)}
            className={cn(
              "mr-[0.3125rem] flex h-[1.125rem] items-center gap-1 rounded-[0.25rem] px-1.5 text-[0.75rem]",
              status === "done" ? "bg-success-bg text-success" : "bg-[#0f3561] text-[#80b0ee]",
            )}
          >
            {status === "judging" && (
              <span aria-hidden className="size-[0.5625rem] animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
            )}
            {status === "done" ? text.done : judgingLabel}
          </motion.span>
        )}
        <span className="shrink-0 text-muted" aria-live="polite">
          {text.progress(roundLabels[roundOf(live)], decided, TOTAL)}
        </span>
      </header>

      <div className="mt-2 grid h-4 items-center text-[0.625rem] tracking-[0.06em] text-subtle uppercase" style={{ gridTemplateColumns: `${COL_X[1]}px ${COL_X[2] - COL_X[1]}px 1fr`, ...fitStyle }}>
        {roundLabels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>

      <div ref={fit.ref} className="relative mt-2 h-[24rem] w-full" style={fitStyle}>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height="384" aria-hidden>
          {paths}
        </svg>
        {cards}
      </div>

      <div className="mt-[1.0625rem] rounded-xl border border-white/[0.07] bg-surface px-3.5 pt-3 pb-3.5">
        <motion.div
          key={`h${shown}-${panelStatus}`}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={fade(0, 0.2)}
          className="flex h-5 items-center justify-between gap-4"
        >
          <span className="font-medium text-fg">{matchTitle(shown)}</span>
          <span className="truncate text-[0.78125rem] text-muted">{panelStatus}</span>
        </motion.div>
        <motion.div
          key={`b${shown}-${a?.id ?? ""}-${b?.id ?? ""}`}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={fade(0, 0.2)}
          className="mt-2.5 grid grid-cols-2 gap-2 @max-[34rem]:grid-cols-1"
        >
          {[a, b].map((e, k) => {
            // The eliminated side is dimmed on its surface, border and icon, never on its text (keeps 4.5:1).
            const out = e != null && shownDecided && shownWinner?.id !== e.id;
            return e ? (
              <div
                key={e.id}
                className={cn(
                  "min-w-0 rounded-lg border px-2.5 pt-2 pb-2.5 transition-colors duration-300",
                  out ? "border-white/[0.04] bg-[#202022]" : "border-white/[0.08] bg-[#242426]",
                )}
              >
                <div className="flex h-5 items-center gap-[0.4375rem]">
                  <IconTile dim={out}>{e.icon}</IconTile>
                  <span className={cn("truncate font-medium", out ? "text-muted" : "text-fg")}>{e.name}</span>
                  {shownDecided && (
                    <span className={cn("ml-auto text-[0.75rem] tabular-nums", out ? "text-subtle" : "text-muted")}>{results[shown]?.scores[k] !== undefined ? formatScore(results[shown].scores[k]) : undefined}</span>
                  )}
                </div>
                {e.meta && <p className="mt-[0.1875rem] truncate text-[0.6875rem] leading-4 text-subtle">{e.meta}</p>}
                {(e.summary || e.snippet) && (
                  <p className={cn("mt-1 text-[0.75rem] leading-[1.125rem]", out ? "text-muted" : "text-fg-soft")}>
                    {e.summary}
                    {e.snippet && <span className="block">{e.snippet}</span>}
                  </p>
                )}
              </div>
            ) : (
              <div key={k} aria-hidden className="h-[5.5rem] rounded-lg border border-dashed border-white/[0.12]" />
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
