import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pause, Play, Search } from "lucide-react";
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
  /** Source name used in the row's accessible name, e.g. "Docs". Defaults to the label of `kind`. */
  source?: string;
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
  /** Source names by chunk kind, used in the row's accessible name. */
  sources?: Record<RerankChunkKind, string>;
  /** Accessible name of a chunk row, e.g. "API keys › Creating a key, Docs: relevance 0.31". */
  row?: (chunk: { title: string; source: string; metric: string; value: string }) => string;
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
  /** Fired when a chunk row is pressed. */
  onChunkSelect?: (chunk: RerankChunk) => void;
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
  sources: { doc: "Docs", changelog: "Changelog", chat: "Support thread" },
  row: ({ title, source, metric, value }) => `${title}, ${source}: ${metric} ${value}`,
  pause: "Pause",
  play: "Play",
};

const toneBg: Record<RerankChunkTone, string> = {
  blue: "bg-[#2289e0]",
  orange: "bg-[#ef8d2f]",
  purple: "bg-[#9b5ad3]",
  red: "bg-[#d0565c]",
};

const toneFill: Record<RerankChunkTone, string> = {
  blue: "fill-[#2289e0]",
  orange: "fill-[#ef8d2f]",
  purple: "fill-[#9b5ad3]",
  red: "fill-[#d0565c]",
};

/** 16px source glyph: a tinted tile with the kind's mark. */
function KindGlyph({ kind, tone }: { kind: RerankChunkKind; tone: RerankChunkTone }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4">
      <rect width={16} height={16} rx={4} className={toneFill[tone]} />
      {kind === "doc" && (
        <>
          <path d="M5 4h4l2 2v6H5z" fill="white" />
          <path d="M7 8.5h2M7 10.5h2" stroke="rgb(0 0 0 / 0.35)" strokeWidth={0.9} strokeLinecap="round" />
        </>
      )}
      {kind === "changelog" && <path d="M5 5.5h6M5 8h6M5 10.5h4" stroke="white" strokeWidth={1.3} strokeLinecap="round" />}
      {kind === "chat" && <path d="M4.5 5h7v5H8.5L6.5 12v-2h-2z" fill="white" />}
    </svg>
  );
}

const ROW = 46;
const GAP = 26;
const LI_H = 44;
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
  stepMs = 300,
  labels: labelsProp,
  onPausedChange,
  onChunkSelect,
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
  if (autoPlay && reduce) {
    phase = "done";
    scored = n;
  } else if (autoPlay) {
    intro = t < INTRO;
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

  const [lit, setLit] = useState(-1);
  useEffect(() => {
    if (!autoPlay || phase !== "reranking" || scored < 1) {
      setLit(-1);
      return;
    }
    setLit(scored - 1);
    const id = window.setTimeout(() => setLit(-1), 40);
    return () => window.clearTimeout(id);
  }, [autoPlay, phase, scored]);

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
    <div className={cn("w-[33rem] max-w-full rounded-xl bg-surface p-1.5 ring-card-soft", className)}>
      <div className="flex h-11 items-center gap-2.5 px-1.5">
        <DotGrid active={autoPlay ? !paused && !finished && !done : phase === "reranking"} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-4 tabular-nums text-white">{title}</p>
          {subtitle && <p className="truncate text-[12px] leading-[15px] tabular-nums text-muted">{subtitle}</p>}
        </div>
        <span
          aria-live="polite"
          className={cn(
            "inline-flex h-[18px] items-center rounded-[5px] px-1.5 text-[11px] font-medium tabular-nums transition-colors duration-200",
            done ? "bg-info-bg text-info" : "bg-white/7 text-fg-soft",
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
            className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-white/6 hover:text-fg disabled:opacity-45 [&_svg]:size-3"
          >
            {showPlay ? <Play fill="currentColor" strokeWidth={0} /> : <Pause fill="currentColor" strokeWidth={0} />}
          </button>
        )}
      </div>

      <div className="mt-1 flex h-9 items-center gap-2 rounded-[8px] bg-surface px-3 ring-card-soft">
        <Search aria-hidden className="size-3.5 shrink-0 text-muted" strokeWidth={2} />
        <p className="truncate text-[13px] tabular-nums text-fg">{query}</p>
      </div>

      <div className="mt-2 overflow-hidden rounded-[8px] bg-white/4 ring-inset">
        <div className="flex h-[30px] items-center justify-between px-3 pt-0.5 text-[11px] tabular-nums text-muted">
          <span>{labels.chunks(n)}</span>
          <span className="relative h-4">
            <span
              key={phase === "retrieved" ? "sim" : "rel"}
              className={cn(
                "block leading-4 animate-[ui-in_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-y:6px] [--in-blur:6px]",
                phase === "retrieved" ? "text-subtle" : "text-muted",
              )}
            >
              {phase === "retrieved" ? labels.similarity : labels.relevance}
            </span>
          </span>
        </div>

        <ol className="relative" style={{ height: n * ROW + GAP + 4 }} aria-label={labels.chunks(n)}>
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
            const kind = c.kind ?? "doc";
            const tone = c.tone ?? "blue";
            const source = c.source ?? labels.sources[kind];
            return (
              <motion.li
                key={c.id}
                tabIndex={0}
                aria-label={labels.row({
                  title: c.title,
                  source,
                  metric: (isScored ? labels.relevance : labels.similarity).toLowerCase(),
                  value: fmt(value),
                })}
                onClick={() => onChunkSelect?.(c)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onChunkSelect?.(c);
                  }
                }}
                className={cn(
                  "absolute inset-x-0.5 top-0 flex items-center rounded-[8px] pl-[21px] pr-2.5 outline-none focus-visible:ring-1 focus-visible:ring-white/30",
                  lit === i ? "bg-[#1c1c1e]/60 transition-none" : "bg-transparent [transition:background-color_0.32s_ease,opacity_0.32s_ease]",
                )}
                style={{ height: LI_H }}
                initial={false}
                animate={{ y }}
                transition={{ duration: reduce ? 0 : 0.45, ease: EASE }}
              >
                <span
                  className={cn(
                    "pointer-events-none relative min-w-[7px] text-[11px] tabular-nums transition-colors duration-300",
                    inTop ? "font-semibold text-fg" : "text-faint",
                  )}
                >
                  {p + 1}
                </span>
                <span
                  className={cn(
                    "pointer-events-none relative ml-2.5 grid size-6 shrink-0 place-items-center rounded-[6px] bg-surface ring-card-soft transition-opacity duration-300",
                    dim && "opacity-60",
                  )}
                >
                  {c.icon ? (
                    <span className={cn("grid size-4 place-items-center rounded-[0.25rem] text-white [&_svg]:size-2.5", toneBg[tone])}>
                      {c.icon}
                    </span>
                  ) : (
                    <KindGlyph kind={kind} tone={tone} />
                  )}
                </span>
                <span className="pointer-events-none relative ml-2.5 flex min-w-0 flex-1 flex-col">
                  <span
                    className={cn(
                      "truncate text-[12px] font-medium leading-[15px] tabular-nums transition-colors duration-300",
                      dim ? "text-muted" : "text-fg",
                    )}
                  >
                    {c.title}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 truncate text-[11px] leading-[14px] tabular-nums transition-colors duration-300",
                      dim ? "text-subtle" : "text-muted",
                    )}
                  >
                    {c.snippet}
                  </span>
                </span>
                <span
                  className={cn(
                    "pointer-events-none relative ml-[18px] w-7 shrink-0 text-[0.65625rem] tabular-nums transition-opacity duration-300",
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
                <span className="pointer-events-none relative h-1.5 w-14 shrink-0 overflow-hidden rounded-[3px] bg-white/7">
                  <span
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-[3px] [transition:background-color_0.3s_ease,box-shadow_0.3s_ease,width_0.56s_cubic-bezier(0.32,0.72,0.24,1)]",
                      isScored && !dim ? "bg-[#4fb0fe]/20" : "bg-white/8",
                    )}
                    style={{
                      width: intro ? "0%" : `${Math.round(value * 100)}%`,
                      boxShadow: `inset 0 0 0 0.5px ${isScored && !dim ? "rgb(79 176 254 / 0.5)" : "rgb(255 255 255 / 0.16)"}`,
                    }}
                  />
                </span>
                <span
                  className={cn(
                    "pointer-events-none relative ml-2.5 block h-5 w-8 shrink-0 text-right text-[11px] font-medium leading-5 tabular-nums transition-colors duration-[20ms]",
                    isScored ? "text-fg" : "text-muted",
                  )}
                >
                  <span
                    key={fmt(value)}
                    className="inline-block animate-[ui-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-y:6px] [--in-blur:6px]"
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
  return (
    <span aria-hidden className="relative size-7 shrink-0 rounded-[8px] bg-surface ring-card-soft">
      {Array.from({ length: 9 }, (_, k) => {
        const r = Math.floor(k / 3);
        const c = k % 3;
        return (
          <i
            key={k}
            className={cn(
              "absolute block size-[3px] rounded-[1px] bg-[#4d8dff]/85",
              active && "animate-[ui-pixel_1.2s_ease-in-out_both_infinite]",
            )}
            style={{ left: 8 + c * 4.5, top: 8 + r * 4.5, animationDelay: active ? `${(r + c) * 0.12}s` : undefined }}
          />
        );
      })}
    </span>
  );
}
