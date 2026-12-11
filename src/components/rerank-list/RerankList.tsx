import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FileText, MessageSquare, Pause, Play, ScrollText, Search } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type RerankChunkTone = "blue" | "orange" | "purple" | "red";
export type RerankChunkKind = "doc" | "changelog" | "chat";
export type RerankPhase = "retrieved" | "reranking" | "done";

export interface RerankChunk {
  /** Stable id. */
  id: string;
  /** Chunk title, e.g. "API keys › Creating a key". */
  title: string;
  /** One-line excerpt (truncated with an ellipsis). */
  snippet: string;
  /** Tint of the source tile. */
  tone?: RerankChunkTone;
  /** Glyph in the source tile. Ignored when `icon` is set. */
  kind?: RerankChunkKind;
  /** Custom glyph for the source tile. */
  icon?: ReactNode;
  /** First-stage (embedding) similarity, 0..1. Defines the initial order. */
  similarity: number;
  /** Cross-encoder relevance, 0..1. Defines the final order. */
  relevance: number;
}

export interface RerankListLabels {
  /** Badge before reranking, e.g. `(n) => "6 found"`. */
  found?: (count: number) => string;
  /** Badge while reranking, e.g. `(k, n) => "Reranking 2/6"`. */
  reranking?: (step: number, count: number) => string;
  /** Badge once ranked, e.g. `(k) => "Top 3 → prompt"`. */
  done?: (topK: number) => string;
  /** List header count, e.g. `(n) => "6 chunks"`. */
  chunks?: (count: number) => string;
  /** Score column header before reranking. */
  similarity?: string;
  /** Score column header while/after reranking. */
  relevance?: string;
  /** Label on the cut-off divider. */
  cutoff?: string;
  /** Accessible label of the pause button. */
  pause?: string;
  /** Accessible label of the play button. */
  play?: string;
}

export interface RerankListProps {
  /** Card title. */
  title: string;
  /** Model / method line under the title. */
  subtitle?: string;
  /** The query being reranked for. */
  query: string;
  /** Retrieved chunks, in first-stage order. */
  chunks: RerankChunk[];
  /** How many chunks make it into the prompt. */
  topK?: number;
  /** Plays the whole pipeline (retrieve → rerank → cut-off) on mount. */
  autoPlay?: boolean;
  /** Static phase when `autoPlay` is off. */
  phase?: RerankPhase;
  /** Number of chunks already scored when `phase` is `"reranking"`. */
  progress?: number;
  /** Delay before reranking starts, ms. */
  startDelay?: number;
  /** Time spent scoring each chunk, ms. */
  stepMs?: number;
  /** Overrides for the UI copy. */
  labels?: RerankListLabels;
  /** Fired when the pause/play button toggles; receives the new paused state. */
  onPausedChange?: (paused: boolean) => void;
  /** Fired once the final ranking is shown, with chunk ids in rank order. */
  onRanked?: (ids: string[]) => void;
  className?: string;
}

const defaultLabels: Required<RerankListLabels> = {
  found: (n) => `${n} found`,
  reranking: (k, n) => `Reranking ${k}/${n}`,
  done: (k) => `Top ${k} → prompt`,
  chunks: (n) => `${n} chunks`,
  similarity: "Similarity",
  relevance: "Relevance",
  cutoff: "Into the prompt",
  pause: "Pause",
  play: "Play",
};

const toneBg: Record<RerankChunkTone, string> = {
  blue: "bg-[#2289e0]",
  orange: "bg-[#ef8d2f]",
  purple: "bg-[#9b5ad3]",
  red: "bg-[#d0565c]",
};

const kindIcon: Record<RerankChunkKind, typeof FileText> = {
  doc: FileText,
  changelog: ScrollText,
  chat: MessageSquare,
};

const ROW = 46;
const GAP = 26;
const INTRO = 250;
const EASE = [0.22, 1, 0.36, 1] as const;

/** Elapsed-time clock that can be paused. */
function useClock(running: boolean, paused: boolean) {
  const [t, setT] = useState(0);
  const acc = useRef(0);
  useEffect(() => {
    if (!running || paused) return;
    let last = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      acc.current += now - last;
      last = now;
      setT(acc.current);
    }, 16);
    return () => window.clearInterval(id);
  }, [running, paused]);
  const reset = () => {
    acc.current = 0;
    setT(0);
  };
  return [t, reset] as const;
}

function fmt(v: number) {
  return v.toFixed(2);
}

/** A retrieval result list that reranks its chunks with a cross-encoder and cuts off the top K. */
export function RerankList({
  title,
  subtitle,
  query,
  chunks,
  topK = 3,
  autoPlay = true,
  phase: phaseProp = "retrieved",
  progress = 0,
  startDelay = 900,
  stepMs = 270,
  labels: labelsProp,
  onPausedChange,
  onRanked,
  className,
}: RerankListProps) {
  const reduce = useReducedMotion();
  const labels = { ...defaultLabels, ...labelsProp };
  const n = chunks.length;
  const [paused, setPaused] = useState(false);
  const endAt = startDelay + n * stepMs;
  // The last score holds for one step before the list reorders.
  const doneAt = endAt + stepMs;
  const [t, resetClock] = useClock(autoPlay && !reduce, paused);
  const finished = autoPlay && !reduce && t >= doneAt + 3500;

  // Derive the visible state from the clock (autoPlay) or from props.
  let phase: RerankPhase;
  let scored: number;
  let intro = false;
  let sweep = false;
  if (autoPlay && reduce) {
    phase = "done";
    scored = n;
  } else if (autoPlay) {
    intro = t < INTRO;
    sweep = t >= INTRO && t < startDelay;
    if (t < startDelay) {
      phase = "retrieved";
      scored = 0;
    } else if (t < doneAt) {
      phase = "reranking";
      scored = Math.min(n, Math.floor((t - startDelay) / stepMs) + 1);
    } else {
      phase = "done";
      scored = n;
    }
  } else {
    phase = phaseProp;
    scored = phase === "retrieved" ? 0 : phase === "done" ? n : Math.max(0, Math.min(n, progress));
  }
  const done = phase === "done";
  const settled = done && (!autoPlay || !!reduce || t >= doneAt + 300);

  const rankOf = useMemo(() => {
    const order = chunks.map((c, i) => ({ i, r: c.relevance })).sort((a, b) => b.r - a.r);
    const rank: number[] = new Array(n);
    order.forEach((o, p) => (rank[o.i] = p));
    return rank;
  }, [chunks, n]);

  const rankedIds = useMemo(
    () => chunks.map((c, i) => ({ id: c.id, p: rankOf[i] })).sort((a, b) => a.p - b.p).map((x) => x.id),
    [chunks, rankOf],
  );
  const firedRef = useRef(false);
  useEffect(() => {
    if (settled && !firedRef.current) {
      firedRef.current = true;
      onRanked?.(rankedIds);
    }
    if (!done) firedRef.current = false;
  }, [settled, done, rankedIds, onRanked]);

  const highlight = phase === "reranking" ? Math.min(scored, n - 1) : -1;

  const badge =
    phase === "retrieved"
      ? labels.found(n)
      : phase === "reranking"
        ? labels.reranking(scored, n)
        : labels.done(Math.min(topK, n));

  const togglePause = () => {
    if (finished) {
      resetClock();
      setPaused(false);
      onPausedChange?.(false);
      return;
    }
    const next = !paused;
    setPaused(next);
    onPausedChange?.(next);
  };

  const showPlay = autoPlay && (paused || finished);
  const listH = n * ROW + GAP;

  return (
    <div
      className={cn(
        "w-[33.1875rem] max-w-full rounded-2xl border border-line bg-surface p-1.5 pb-[0.375rem] shadow-card",
        className,
      )}
    >
      {/* Header */}
      <div className="flex h-[2.625rem] items-center gap-2.5 px-1.5 pt-[0.125rem]">
        <DotGrid active={phase === "reranking" && !paused} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.8125rem] leading-[1.0625rem] font-medium text-fg">{title}</p>
          {subtitle && (
            <p className="truncate text-[0.71875rem] leading-[0.9375rem] tracking-[0.05em] text-muted">{subtitle}</p>
          )}
        </div>
        <span
          aria-live="polite"
          className={cn(
            "inline-flex h-[1.125rem] items-center rounded-[0.3125rem] px-1.5 text-[0.71875rem] tabular-nums transition-colors duration-200",
            done ? "bg-info-bg text-info" : "bg-raised text-fg-soft",
          )}
        >
          {badge}
        </span>
        {autoPlay && (
          <button
            type="button"
            onClick={togglePause}
            aria-label={showPlay ? labels.play : labels.pause}
            aria-pressed={autoPlay ? paused : undefined}
            className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-raised hover:text-fg disabled:opacity-45 [&_svg]:size-3"
          >
            {showPlay ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
          </button>
        )}
      </div>

      {/* Query */}
      <div className="mt-[0.3125rem] flex h-[2.3125rem] items-center gap-2.5 rounded-xl border border-line px-3.5">
        <Search aria-hidden className="size-[0.875rem] shrink-0 text-muted" strokeWidth={2} />
        <p className="truncate text-[0.8125rem] text-fg">{query}</p>
      </div>

      {/* Results */}
      <div className="mt-[0.4375rem] overflow-hidden rounded-xl border border-line bg-overlay">
        <div className="flex h-[1.8125rem] items-center justify-between px-3 text-[0.71875rem] text-muted">
          <span>{labels.chunks(n)}</span>
          <span className="relative h-4">
            <span
              key={phase === "retrieved" ? "sim" : "rel"}
              className={cn(
                "block leading-4 transition-[opacity,filter] duration-300 starting:opacity-0 starting:blur-[0.1875rem]",
                phase === "retrieved" ? "text-subtle" : "text-muted",
              )}
            >
              {phase === "retrieved" ? labels.similarity : labels.relevance}
            </span>
          </span>
        </div>

        <ol className="relative" style={{ height: listH + 3 }} aria-label={labels.chunks(n)}>
          {/* Top-K group */}
          <motion.li
            aria-hidden
            className="pointer-events-none absolute inset-x-1 top-0 rounded-lg border border-line bg-surface"
            initial={false}
            animate={{ opacity: done ? 1 : 0, height: Math.min(topK, n) * ROW }}
            transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
          >
            {Array.from({ length: Math.max(0, Math.min(topK, n) - 1) }, (_, k) => (
              <span key={k} className="absolute inset-x-0 h-px bg-line" style={{ top: (k + 1) * ROW - 1 }} />
            ))}
          </motion.li>
          {/* Cut-off divider */}
          <motion.li
            aria-hidden
            className="pointer-events-none absolute inset-x-3 flex items-center gap-1.5"
            style={{ top: Math.min(topK, n) * ROW + 3, height: 20 }}
            initial={false}
            animate={{ opacity: settled ? 1 : 0 }}
            transition={{ duration: reduce ? 0 : 0.3, ease: EASE }}
          >
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#2f4f6e]" />
            <span className="size-[0.3125rem] rounded-[1px] border border-[#4d84bd]" />
            <span className="px-2 text-[0.71875rem] text-info">{labels.cutoff}</span>
            <span className="size-[0.3125rem] rounded-[1px] border border-[#4d84bd]" />
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#2f4f6e]" />
          </motion.li>

          {chunks.map((c, i) => {
            const p = done ? rankOf[i] : i;
            const y = p * ROW + (done && p >= topK ? GAP : 0);
            const isScored = i < scored;
            const inTop = done && p < topK;
            const dim = done && !inTop;
            const value = isScored ? c.relevance : c.similarity;
            const delta = i - rankOf[i];
            const Icon = kindIcon[c.kind ?? "doc"];
            return (
              <motion.li
                key={c.id}
                className="absolute inset-x-0 top-0 flex items-center pr-3 pl-[0.875rem]"
                style={{ height: ROW }}
                initial={false}
                animate={{ y }}
                transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
              >
                {/* Scoring highlight */}
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-x-1 inset-y-[0.125rem] rounded-lg bg-gradient-to-r from-[#25303f] via-[#26292f] to-transparent transition-opacity duration-100",
                    highlight === i ? "opacity-100" : "opacity-0",
                  )}
                />
                {sweep && i === 0 && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-[0.125rem] left-[68%] w-[30%] rounded-lg bg-gradient-to-r from-transparent via-[#28324099] to-transparent transition-[left] ease-in-out starting:left-[2%]"
                    style={{ transitionDuration: `${startDelay - INTRO}ms` }}
                  />
                )}
                <span
                  className={cn(
                    "relative w-6 text-center text-[0.71875rem] tabular-nums transition-colors duration-300",
                    inTop ? "font-semibold text-fg" : dim ? "text-faint" : "text-subtle",
                  )}
                >
                  {p + 1}
                </span>
                <span
                  className={cn(
                    "relative ml-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-[#1a1a1c] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.05)] transition-opacity duration-300",
                    dim && "opacity-60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-4 place-items-center rounded-[0.25rem] text-white [&_svg]:size-2.5",
                      toneBg[c.tone ?? "blue"],
                    )}
                  >
                    {c.icon ?? <Icon strokeWidth={2.25} />}
                  </span>
                </span>
                <span className="relative ml-2.5 flex min-w-0 flex-1 flex-col">
                  <span
                    className={cn(
                      "truncate text-[0.78125rem] leading-[1rem] font-medium transition-colors duration-300",
                      dim ? "text-muted" : "text-fg",
                    )}
                  >
                    {c.title}
                  </span>
                  <span
                    className={cn(
                      "truncate text-[0.6875rem] leading-[0.9375rem] transition-colors duration-300",
                      dim ? "text-subtle" : "text-muted",
                    )}
                  >
                    {c.snippet}
                  </span>
                </span>
                <span
                  className={cn(
                    "relative ml-[1.125rem] w-[1.625rem] shrink-0 text-[0.65625rem] tabular-nums transition-opacity duration-300",
                    !settled && "opacity-0",
                    delta > 0 ? (dim ? "text-subtle" : "text-muted") : "text-faint",
                  )}
                >
                  {delta !== 0 && (
                    <>
                      <span className="mr-0.5 text-[0.5625rem]">{delta > 0 ? "▲" : "▼"}</span>
                      {Math.abs(delta)}
                    </>
                  )}
                </span>
                <span
                  className={cn(
                    "relative h-[0.3125rem] w-14 shrink-0 overflow-hidden rounded-full",
                    dim ? "bg-[#2a2a2c]" : "bg-[#2e2e31]",
                  )}
                >
                  <span
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-full transition-[width,background-color] ease-out-quint",
                      isScored ? "duration-300" : "duration-[450ms]",
                      dim
                        ? "bg-[#454547]"
                        : isScored
                          ? "bg-gradient-to-r from-[#4d6075] to-[#56728a]"
                          : "bg-[#5a5a5e]",
                    )}
                    style={{ width: intro ? "0%" : `${Math.round(value * 100)}%` }}
                  />
                </span>
                <span
                  className={cn(
                    "relative w-[2.625rem] shrink-0 text-right text-[0.75rem] tabular-nums transition-colors duration-300",
                    inTop ? "text-fg" : "text-muted",
                  )}
                >
                  <span
                    key={fmt(value)}
                    className={cn(
                      "inline-block transition-[opacity,filter] duration-200 starting:opacity-0 starting:blur-[0.25rem]",
                      intro && "opacity-0",
                    )}
                  >
                    {fmt(value)}
                  </span>
                </span>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/** 3x3 dot grid; ripples while the cross-encoder is scoring. */
function DotGrid({ active }: { active: boolean }) {
  const reduce = useReducedMotion();
  return (
    <span
      aria-hidden
      className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#1a1a1c] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
    >
      <span className="grid grid-cols-3 gap-[0.15625rem]">
        {Array.from({ length: 9 }, (_, k) => (
          <motion.span
            key={k}
            className="size-[0.21875rem] rounded-[1px] bg-[#4f86e0]"
            initial={false}
            animate={
              active && !reduce
                ? { opacity: [1, 0.3, 1] }
                : { opacity: 1 }
            }
            transition={
              active && !reduce
                ? { duration: 0.9, repeat: Infinity, delay: ((k % 3) + Math.floor(k / 3)) * 0.1 }
                : { duration: 0.2 }
            }
          />
        ))}
      </span>
    </span>
  );
}
