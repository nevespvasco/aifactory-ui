import { Fragment, useEffect, useMemo, useRef, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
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
  /** What the solution still gets wrong, shown on its own line after the snippet (see `labels.fails`). */
  fails?: string;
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
  /** Accessible name of a bracket card; `score` is formatted and only given once the match is decided. Cards are part of their match button, so the bracket no longer applies it. */
  entrant: (name: string, score: string | undefined, match: string) => string;
  /** Accessible name of the bracket group: "8 attempts, judged by Claude Opus". */
  group: (count: number, judge: string) => string;
  /** Accessible name of a match button; `top` / `bottom` are the entrant names once known (each followed by its score once decided), in the order the card shows them, so the name contains the visible text; `note` says what the judge is doing or decided. */
  match: (title: string, top: string | undefined, bottom: string | undefined, note: string | undefined) => string;
  /** Note of the match being judged, appended to its button name. */
  beingJudged: string;
  /** Name of an entrant slot that is not filled yet. */
  toBeDecided: string;
  /** Accessible name of the comparison panel. */
  panel: string;
  /** Accessible name of an entrant's answer in the panel. */
  answer: (name: string) => string;
  /** Line naming what an entrant still gets wrong: "Fails: …". */
  fails: (text: string) => string;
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
  comparing: (judge) => `${judge} is comparing…`,
  group: (count, judge) => `${count} attempts, judged by ${judge}`,
  match: (title, top, bottom, note) => `${title}: ${top ?? "to be decided"}, ${bottom ?? "to be decided"}${note ? `, ${note}` : ""}`,
  beingJudged: "being judged",
  toBeDecided: "to be decided",
  panel: "Match",
  answer: (name) => `Answer of ${name}`,
  fails: (t) => `Fails: ${t}`,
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
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden className="text-white/50">
    <path d="M2 3.5h2.5v9H2M4.5 8h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="11.5" cy="8" r="2.3" fill="currentColor" />
  </svg>
);

const IconTile = ({ children, dim }: { children?: ReactNode; dim?: boolean }) => (
  <span
    className={cn(
      "flex size-[18px] shrink-0 items-center justify-center rounded-[5px] bg-card ring-card transition-opacity duration-300 [&_svg]:size-[11px]",
      dim && "opacity-55",
    )}
  >
    {children}
  </span>
);

const shineKeyframes = "@keyframes ui-judge-bracket-shine{from{background-position:0% 0}to{background-position:120% 0}}";
const spinKeyframes = "@keyframes ui-judge-bracket-spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}";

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
  startDelay = 1800,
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

  const cards: ReactNode[] = [];
  const paths: ReactNode[] = [];
  const counts = [8, 4, 2];
  const raised =
    "[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.16),0_2px_6px_-2px_rgba(0,0,0,0.5)] light:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.1),0_2px_6px_-2px_rgba(0,0,0,0.12)]";
  const hoverRaised =
    "group-hover:[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.16),0_2px_6px_-2px_rgba(0,0,0,0.5)] light:group-hover:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.1),0_2px_6px_-2px_rgba(0,0,0,0.12)]";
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
    }
  }

  const matchBox = (m: number) => {
    const col = roundOf(m);
    const first = col === 0 ? m * 2 : col === 1 ? (m - 4) * 2 : 0;
    const top = slotY(col, first) - CARD_H / 2;
    const gap = slotY(col, first + 1) - slotY(col, first);
    return { col, first, top, gap };
  };

  for (let m = 0; m < TOTAL; m++) {
    const { col, first, top, gap } = matchBox(m);
    const [pa, pb] = bracket.players[m];
    const isDecided = m < decided;
    const win = bracket.winners[m];
    const note = m === activeMatch ? text.beingJudged : isDecided && win ? (m === TOTAL - 1 ? text.wins : text.advances)(win.name, results[m]?.scores.map(formatScore).join(" – ") ?? "") : undefined;
    const marked = m === activeMatch || shown === m;
    const withScore = (name: string | undefined, side: 0 | 1) => {
      const score = isDecided ? results[m]?.scores[side] : undefined;
      return name !== undefined && score !== undefined ? `${name} ${formatScore(score)}` : name;
    };
    cards.push(
      <button
        key={`m${m}`}
        type="button"
        onClick={() => select(m)}
        aria-pressed={shown === m}
        aria-label={text.match(matchTitle(m), withScore(pa?.name, 0), withScore(pb?.name, 1), note)}
        className={cn("group absolute block text-left transition-opacity duration-200", selected !== null && selected !== m && "opacity-45")}
        style={{ left: COL_X[col], top, width: CARD_W, height: gap + CARD_H }}
      >
        {[0, 1].map((side) => {
          const s = slot(col, first + side);
          const style = { top: side * gap, height: CARD_H };
          if (!s.entrant) {
            return (
              <span key={side} className="absolute inset-x-0 rounded-[10px] border border-white/14 bg-white/2" style={style} />
            );
          }
          // A space node between the two slots keeps their texts apart for the accessible-name check.
          const lost = s.won === false;
          return (
            <Fragment key={`${side}-${s.entrant.id}`}>
              <span
                className={cn(
                  "absolute inset-x-0 flex items-center gap-[0.4375rem] rounded-[10px] bg-card pr-[9px] pl-2.5 text-[12.5px]",
                  "transition-shadow duration-300",
                  marked ? raised : cn("ring-card", hoverRaised),
                  col > 0 && animateIn && "animate-[ui-fade_0.45s_cubic-bezier(0.22,1,0.36,1)_0.05s_both]",
                )}
                style={style}
              >
                <IconTile dim={lost}>{s.entrant.icon}</IconTile>{" "}
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate bg-clip-text text-[12.5px] leading-[18px] font-medium transition-colors duration-300",
                    s.active && !reduce
                      ? "animate-[ui-judge-bracket-shine_0.9s_linear_infinite] bg-[linear-gradient(90deg,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.95)_50%,rgba(255,255,255,0.45)_100%)] bg-[length:200%_100%] text-transparent"
                      : lost
                        ? "text-muted"
                        : "text-fg",
                  )}
                >
                  {s.entrant.name}
                </span>
                {s.score !== undefined && (
                  <>
                    {" "}
                    <span className={cn("shrink-0 text-[12.5px] tabular-nums", lost ? "text-subtle" : "text-fg")}>{formatScore(s.score)}</span>
                  </>
                )}
              </span>{" "}
            </Fragment>
          );
        })}
      </button>,
    );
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
  const activeRound = roundOf(live);

  return (
    <section {...props} aria-label={text.bracket(title, task)} className={cn("@container flex w-[42.5rem] max-w-full flex-col text-[0.8125rem]", className)}>
      <style href="ui-judge-bracket-shine" precedence="default">{shineKeyframes}</style>
      <style href="ui-judge-bracket-spin" precedence="default">{spinKeyframes}</style>
      <header className="flex h-5 items-center gap-2 px-0.5">
        <JudgeMark />
        <span className="text-[13px] leading-4 font-medium text-white">{title}</span>
        <span className="min-w-0 flex-1 truncate text-[13px] leading-4 text-white/50 light:text-black/60">{task}</span>
        <span
          className={cn(
            "mr-[1.4375rem] flex h-[18px] items-center gap-[3.5px] rounded-[4px] pr-1.5 pl-[3.5px] text-[11px] leading-[14px] font-medium transition-opacity duration-200",
            status === "idle" && "opacity-0",
            status === "done" ? "bg-success-bg text-success" : "bg-[#0077ff]/23 text-[#70b8ff] light:bg-[#e2f0fa] light:text-[#0d74cd]",
          )}
        >
          {status !== "done" && (
            <svg aria-hidden viewBox="0 0 11 11" fill="none" className="size-[11px]">
              <g className="origin-center animate-[ui-judge-bracket-spin_0.9s_linear_infinite] [transform-box:fill-box] motion-reduce:animate-none">
                <circle cx="5.5" cy="5.5" r="4.25" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
                <path d="M9.75 5.5A4.25 4.25 0 0 0 5.5 1.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </g>
            </svg>
          )}
          {status === "done" ? text.done : judgingLabel}
        </span>
        <span className="shrink-0 text-[12px] leading-[15px] text-white/50 light:text-black/60 tabular-nums" aria-live="polite">
          {text.progress(roundLabels[roundOf(live)], decided, TOTAL)}
        </span>
      </header>

      <div className="mt-[9px] grid h-4 items-center text-[10px] font-medium tracking-[0.5px] uppercase" style={{ gridTemplateColumns: `${COL_X[1]}px ${COL_X[2] - COL_X[1]}px 1fr`, ...fitStyle }}>
        {roundLabels.map((l, r) => (
          <span key={l} className={r === activeRound ? "text-white/50 light:text-black/60" : "text-white/50 light:text-black/60"}>
            {l}
          </span>
        ))}
      </div>

      <div ref={fit.ref} role="group" aria-label={text.group(entrants.length, judge)} className="relative mt-[9px] h-[24rem] w-full" style={fitStyle}>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height="384" aria-hidden>
          {paths}
        </svg>
        {cards}
      </div>

      <section aria-label={text.panel} className={cn("mt-[18px] rounded-xl bg-card px-3.5 pt-3.5 pb-3 ring-card", !reduce && "animate-[ui-fade_0.22s_ease_both]")}>
        <div className="flex h-4 items-center justify-between gap-4">
          <span className="text-[13px] leading-4 font-medium text-white">{matchTitle(shown)}</span>
          <span className="truncate text-[12px] leading-[15px] text-white/50 light:text-black/60">{panelStatus}</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 @max-[34rem]:grid-cols-1">
          {[a, b].map((e, k) => {
            // The eliminated side is dimmed on its surface and icon, never on its text (keeps 4.5:1).
            const out = e != null && shownDecided && shownWinner?.id !== e.id;
            return e ? (
              <div key={e.id} className={cn("h-[133px] min-w-0 rounded-[9px] bg-white/4 px-2.5 pt-[9px] transition-opacity duration-300 ring-inset-soft", out && "bg-white/3")}>
                <div className="flex h-[18px] items-center gap-[0.4375rem]">
                  <IconTile dim={out}>{e.icon}</IconTile>
                  <span className={cn("truncate text-[12.5px] leading-[15px] font-medium", out ? "text-muted" : "text-fg")}>{e.name}</span>
                  {shownDecided && (
                    <span className={cn("ml-auto text-[12px] tabular-nums", out ? "text-subtle" : "text-muted")}>{results[shown]?.scores[k] !== undefined ? formatScore(results[shown].scores[k]) : undefined}</span>
                  )}
                </div>
                {e.meta && <p className="mt-[5px] truncate text-[11px] leading-3.5 text-white/50 light:text-black/60 tabular-nums">{e.meta}</p>}
                {(e.summary || e.snippet || e.fails) && (
                  <p
                    role="group"
                    tabIndex={0}
                    aria-label={text.answer(e.name)}
                    className={cn("mt-[5px] max-h-[72px] overflow-y-auto rounded-[3px] text-[12px] leading-[18px] [scrollbar-width:none]", out ? "text-muted" : "text-fg-soft")}
                  >
                    {e.summary}
                    {e.snippet && (
                      <>
                        {e.summary && <> <br /></>}
                        {e.snippet}
                      </>
                    )}
                    {e.fails && (
                      <>
                        {(e.summary || e.snippet) && <> <br /></>}
                        {text.fails(e.fails)}
                      </>
                    )}
                  </p>
                )}
              </div>
            ) : (
              <div key={k} aria-hidden className="h-[133px] rounded-[9px] border border-dashed border-white/12" />
            );
          })}
        </div>
      </section>
    </section>
  );
}
