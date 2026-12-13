import { useEffect, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface ReviewRound {
  /** The critic's one-line verdict on this draft. */
  critique: string;
  /** Score the critic gave the draft (0-100). */
  score: number;
}

export interface ReviewAgent {
  /** Display name ("Writer"). */
  name: ReactNode;
  /** Custom glyph; defaults to a pixel mark in the agent's colour. */
  icon?: ReactNode;
}

export type ReviewPhase = "writing" | "reviewing" | "revising";

/** Every UI text of the loop that is not a prop of its own (`title`, `subject` and the agent names have props). Entries with values are functions. */
export interface SelfReviewLoopLabels {
  /** Status words of the phases, capitalised ("Writing"). */
  phases: Record<ReviewPhase, string>;
  /** Header status while running, e.g. "Round 2 · Reviewing". */
  round: (round: number, phase: string) => string;
  /** Header status once the last round passed, e.g. "Passed in 3 rounds". */
  passedIn: (rounds: number) => string;
  /** Header status once the last round is below the pass score. */
  below: (passScore: number, rounds: number) => string;
  /** Small word under the dial score once passed. */
  passed: string;
  /** Small word under the dial score before passing, e.g. "Pass 85". */
  pass: (passScore: number) => string;
  /** Log row of the draft being written, e.g. "Writing draft 2". */
  writingDraft: (draft: number) => string;
  /** Log row of the draft being reviewed, e.g. "Reviewing draft 2". */
  reviewingDraft: (draft: number) => string;
  /** Dial score shown before any round is scored. */
  noScore: string;
}

export interface SelfReviewLoopProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card label. */
  title?: ReactNode;
  /** What is being written and reviewed. */
  subject?: ReactNode;
  /** The agent producing drafts (blue, right half of each ring). */
  writer: ReviewAgent;
  /** The agent scoring drafts (violet, left half of each ring). */
  critic: ReviewAgent;
  /** One entry per write → review → revise lap, in order. */
  rounds: ReviewRound[];
  /** Score a draft must reach to pass. */
  passScore: number;
  /** Self-running demo: play the laps one after another. When false the finished state is shown. */
  autoPlay?: boolean;
  /** Restart after holding the finished state for `holdMs`. */
  loop?: boolean;
  /** How long the finished state is held before looping. */
  holdMs?: number;
  /** Duration of the writing / reviewing / revising phases in ms. */
  phaseMs?: { writing: number; reviewing: number; revising: number };
  /** Delay before the demo starts its first lap; the finished state shows meanwhile. */
  startDelayMs?: number;
  /** Number of rows reserved in the log (unused rows render as placeholders). */
  slots?: number;
  /** Called once each time the last round finishes, with whether it passed. */
  onComplete?: (passed: boolean) => void;
  /** Override any UI text. */
  labels?: Partial<SelfReviewLoopLabels>;
}

const defaultLabels: SelfReviewLoopLabels = {
  phases: { writing: "Writing", reviewing: "Reviewing", revising: "Revising" },
  round: (round, phase) => `Round ${round} · ${phase}`,
  passedIn: (n) => `Passed in ${n} round${n === 1 ? "" : "s"}`,
  below: (passScore, n) => `Below ${passScore} after ${n} round${n === 1 ? "" : "s"}`,
  passed: "Passed",
  pass: (passScore) => `Pass ${passScore}`,
  writingDraft: (n) => `Writing draft ${n}`,
  reviewingDraft: (n) => `Reviewing draft ${n}`,
  noScore: "–",
};

const BLUE = "#4d8dff";
const VIOLET = "#8b5cf6";
const GREEN = "#43d17c";
const C = 100; // dial centre
const R0 = 88.5; // outer ring radius
const STEP = 11; // gap between rings

const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
};
const arc = (a0: number, a1: number, r: number) => {
  if (a1 - a0 < 0.01) return "";
  const [x0, y0] = pt(a0, r);
  const [x1, y1] = pt(a1, r);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function Comet({ head, from, r, color }: { head: number; from: number; r: number; color: string }) {
  const tail = 46;
  const n = 9;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const a1 = head - (tail * i) / n;
        const a0 = Math.max(from, head - (tail * (i + 1)) / n);
        if (a1 <= from) return null;
        return (
          <path key={i} d={arc(a0, a1 + 0.4, r)} stroke={color} strokeWidth="1.800" fill="none" opacity={(1 - i / n) ** 1.6} />
        );
      })}
    </g>
  );
}

const MARK_CELLS: Record<0 | 1, number[]> = { 0: [1, 1, 1, 0, 0, 0, 1, 1, 1], 1: [0, 0, 0, 1, 0, 1, 1, 1, 1] };

function PixelMark({ color, live, dim, variant }: { color: string; live: boolean; dim: boolean; variant: 0 | 1 }) {
  return (
    <span aria-hidden className={cn("grid grid-cols-3 gap-[1.5px] transition-opacity duration-300", dim && "opacity-45")}>
      {MARK_CELLS[variant].map((on, i) => (
        <span
          key={i}
          className={cn("size-[3px] rounded-[0.5px]", on && live && "animate-[ui-pixel_1.2s_ease-in-out_infinite]")}
          style={{
            background: on ? color : "transparent",
            opacity: on && variant === 0 ? 0.85 : undefined,
            animationDelay: live ? `${((i % 3) + Math.floor(i / 3)) * 0.12}s` : undefined,
          }}
        />
      ))}
    </span>
  );
}

function ScoreGlyph({ value, color, spinning }: { value: number; color: string; spinning?: boolean }) {
  const c = 2 * Math.PI * 5;
  return (
    <svg viewBox="0 0 14 14" className={cn("size-[15px] shrink-0", spinning && "animate-[spin_0.9s_linear_infinite]")} aria-hidden>
      <circle cx="7" cy="7" r="5" fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.600" />
      <circle
        cx="7"
        cy="7"
        r="5"
        fill="none"
        stroke={color}
        strokeWidth="1.600"
        strokeLinecap="round"
        strokeDasharray={`${clamp(value) * c} ${c}`}
        transform="rotate(-90 7 7)"
      />
    </svg>
  );
}

const SKELETON = [206, 251, 187, 219, 188];
const SHIMMER =
  "animate-[ui-shine_1.1s_linear_infinite] bg-[linear-gradient(90deg,rgb(255_255_255/0.45),rgb(255_255_255/0.9)_50%,rgb(255_255_255/0.45))] bg-[length:300%_100%] bg-clip-text text-transparent";
const ROW_IN = "animate-[ui-in_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-y:3px] [--in-blur:4px]";
const PHASES: ReviewPhase[] = ["writing", "reviewing", "revising"];

/** Writer/critic loop drawn as laps around a dial: each lap adds a ring, a critique and a score until the draft passes. */
export function SelfReviewLoop({
  title = "Self-review",
  subject,
  writer,
  critic,
  rounds,
  passScore,
  autoPlay = false,
  loop = false,
  holdMs = 2400,
  startDelayMs = 0,
  phaseMs = { writing: 1750, reviewing: 1150, revising: 1500 },
  slots = 5,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: SelfReviewLoopProps) {
  const text = { ...defaultLabels, ...labelOverrides, phases: { ...defaultLabels.phases, ...labelOverrides?.phases } };
  const uid = useId();
  const reduced = useReducedMotion();
  const lap = phaseMs.writing + phaseMs.reviewing + phaseMs.revising;
  const total = lap * rounds.length;
  const playing = autoPlay && !reduced && rounds.length > 0;
  const [t, setT] = useState(playing && startDelayMs <= 0 ? 0 : total);

  useEffect(() => {
    if (!playing) {
      setT(total);
      return;
    }
    let start = performance.now();
    let fired = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const begin = () => {
      start = performance.now();
      timer = setInterval(() => {
      let e = performance.now() - start;
      if (e >= total && !fired) {
        fired = true;
        onComplete?.((rounds[rounds.length - 1]?.score ?? 0) >= passScore);
      }
      if (e >= total + holdMs && loop) {
        start = performance.now();
        fired = false;
        e = 0;
      }
      setT(Math.min(e, total));
      if (e >= total && !loop) clearInterval(timer);
      }, 16);
    };
    let delay: ReturnType<typeof setTimeout> | undefined;
    if (startDelayMs > 0) {
      setT(total);
      delay = setTimeout(begin, startDelayMs);
    } else begin();
    return () => {
      clearInterval(timer);
      clearTimeout(delay);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, total, loop, holdMs, startDelayMs]);

  const finished = t >= total;
  const ri = finished ? rounds.length - 1 : Math.floor(t / lap);
  const tl = finished ? lap : t - ri * lap;
  let phase: ReviewPhase = "revising";
  let p = 1;
  if (!finished) {
    if (tl < phaseMs.writing) {
      phase = "writing";
      p = tl / phaseMs.writing;
    } else if (tl < phaseMs.writing + phaseMs.reviewing) {
      phase = "reviewing";
      p = (tl - phaseMs.writing) / phaseMs.reviewing;
    } else {
      phase = "revising";
      p = (tl - phaseMs.writing - phaseMs.reviewing) / phaseMs.revising;
    }
  }
  const phaseIndex = PHASES.indexOf(phase);

  const last = rounds[rounds.length - 1];
  const passed = finished && !!last && last.score >= passScore;
  const scored = finished ? rounds.length : phase === "revising" ? ri + 1 : ri; // rounds with a visible score
  const prevScore = scored > 1 || (scored === 1 && phase !== "revising") ? (rounds[(phase === "revising" && !finished ? ri : scored) - 1]?.score ?? 0) : 0;
  let display: number | null = null;
  if (finished) display = last?.score ?? null;
  else if (phase === "revising") display = Math.round(prevScore + (rounds[ri].score - prevScore) * easeOut(clamp(p / 0.55)));
  else if (ri > 0) display = rounds[ri - 1].score;

  const statusText = finished
    ? passed
      ? text.passedIn(rounds.length)
      : text.below(passScore, rounds.length)
    : text.round(ri + 1, text.phases[phase]);

  const writerLive = !finished && phase !== "reviewing";
  const criticLive = !finished && phase === "reviewing";
  const activeRow = !finished && phase !== "revising" ? (phase === "writing" ? text.writingDraft(ri + 1) : text.reviewingDraft(ri + 1)) : null;
  const rowCount = scored + (activeRow ? 1 : 0);

  return (
    <section
      {...props}
      className={cn("@container w-[37.5rem] max-w-full rounded-xl bg-card text-[0.8125rem] ring-card", className)}
      aria-label={typeof title === "string" ? title : undefined}
    >
      <header className="flex h-12 items-center gap-2 px-4">
        <h3 className="m-0 font-medium text-white">{title}</h3>
        {subject != null && <span className="flex-1 truncate text-muted">{subject}</span>}
        <span role="status" className={cn("text-[0.75rem] leading-6 tabular-nums", passed ? "text-[#43d17c]" : finished ? "text-subtle" : SHIMMER)}>
          {statusText}
        </span>
      </header>
      <div className="flex gap-6 pb-4 pl-4 pr-4 pt-px @max-[34rem]:flex-col @max-[34rem]:gap-4">
        {/* dial */}
        <div className="relative size-49 shrink-0 @max-[34rem]:mx-auto">
          <svg viewBox="0 0 200 200" className="size-full" aria-hidden>
            <defs>
              <radialGradient id={`${uid}plate`} cx="50%" cy="40%" r="60%">
                <stop offset="0" stopColor="#222224" />
                <stop offset="1" stopColor="#19191b" />
              </radialGradient>
              <radialGradient id={`${uid}glow`} cx="35%" cy="15%" r="60%">
                <stop offset="0" stopColor="#5b6cf0" stopOpacity="0.22" />
                <stop offset="1" stopColor="#5b6cf0" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx={C} cy={C} r="96" fill={`url(#${uid}plate)`} stroke="rgb(255 255 255 / 0.05)" />
            <circle cx={C} cy={C} r="96" fill={`url(#${uid}glow)`} opacity={scored > 0 || phaseIndex > 0 ? 1 : 0} style={{ transition: "opacity 600ms" }} />
            {[85, 74, 63, 52, 41].map((r) => (
              <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="rgb(255 255 255 / 0.035)" />
            ))}
            {rounds.map((_, i) => {
              if (i > ri) return null;
              const r = R0 - i * STEP;
              const done = i < ri || finished;
              const cur = i === ri && !finished;
              const blueDraw = done ? 1 : phase === "writing" ? 0 : phase === "reviewing" ? easeOut(clamp(p / 0.28)) : 1;
              const violetDraw = done ? 1 : phase === "revising" ? easeOut(clamp(p / 0.42)) : 0;
              return (
                <g key={i} strokeLinecap="round">
                  {cur && phase === "writing" && p > 0.12 && p < 0.92 && (
                    <Comet head={easeInOut((p - 0.12) / 0.8) * 180} from={0} r={r} color={BLUE} />
                  )}
                  {blueDraw > 0 && <path d={arc(0, 180 * blueDraw, r)} stroke={BLUE} strokeWidth="1.800" fill="none" />}
                  {cur && phase === "reviewing" && p > 0.2 && p < 0.95 && (
                    <Comet head={180 + easeInOut((p - 0.2) / 0.75) * 180} from={180} r={r} color={VIOLET} />
                  )}
                  {violetDraw > 0 && <path d={arc(180, 180 + 180 * violetDraw, r)} stroke={VIOLET} strokeWidth="1.800" fill="none" />}
                  {blueDraw >= 1 && <circle cx={C} cy={C + r} r="2.200" fill={BLUE} stroke="#19191b" strokeWidth="0.800" />}
                  {violetDraw >= 1 && <circle cx={C} cy={C - r} r="2.400" fill={VIOLET} stroke="#19191b" strokeWidth="1.200" />}
                </g>
              );
            })}
            {passed && (
              <line
                x1={C}
                y1={C - (R0 - (rounds.length - 1) * STEP) + 3}
                x2={C}
                y2={C - 28}
                stroke={GREEN}
                strokeWidth="1.500"
                strokeLinecap="round"
              />
            )}
            <circle
              cx={C}
              cy={C}
              r="28.500"
              fill={passed ? "#1d3528" : "#1c1c1e"}
              stroke={passed ? "rgb(67 209 124 / 0.25)" : "rgb(255 255 255 / 0.06)"}
              style={{ transition: "fill 400ms, stroke 400ms" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pb-0.5">
            <span
              className={cn(
                "text-[1.375rem] font-medium leading-[26px] tracking-[-0.5px] tabular-nums transition-colors duration-300",
                passed ? "text-[#43d17c]" : "text-white",
              )}
            >
              {display ?? text.noScore}
            </span>
            <span className={cn("text-[9.5px] leading-[11px] transition-colors duration-300", passed ? "text-[#43d17c]" : "text-subtle")}>
              {passed ? text.passed : text.pass(passScore)}
            </span>
          </div>
        </div>
        {/* log */}
        <div className="mt-[5px] h-[186px] min-w-0 flex-1 rounded-xl bg-white/4 p-1 @max-[34rem]:mt-0 @max-[34rem]:flex-none">
          <div className="flex h-6 items-center gap-4 pl-[10px] text-[0.75rem] font-medium text-fg">
            <span className="flex items-center gap-[7px]">
              {writer.icon ?? <PixelMark color={BLUE} live={writerLive} dim={false} variant={0} />}
              {writer.name}
            </span>
            <span className="flex items-center gap-[7px]">
              {critic.icon ?? <PixelMark color={VIOLET} live={criticLive} dim={false} variant={1} />}
              {critic.name}
            </span>
          </div>
          <ol className="m-0 flex list-none flex-col gap-px p-0" aria-live="polite">
            {Array.from({ length: Math.max(slots, rowCount) }, (_, i) => {
              if (i < scored) {
                const r = rounds[i];
                const delta = i > 0 ? r.score - rounds[i - 1].score : null;
                                const win = passed && i === rounds.length - 1;
                return (
                  <li
                    key={i}
                    className={cn(
                      "flex h-[30px] items-center gap-2 rounded-[8px] bg-card pl-[9px] pr-[9px] ring-card",
                      ROW_IN,
                    )}
                  >
                    <ScoreGlyph value={r.score / 100} color={win ? GREEN : VIOLET} />
                    <span className="flex-1 truncate text-fg">{r.critique}</span>
                    {delta != null && (
                      <span className="text-[0.6875rem] tabular-nums text-[#43d17c]">
                        {delta >= 0 ? "+" : "−"}
                        {Math.abs(delta)}
                      </span>
                    )}
                    <span className={cn("w-[1.125rem] text-right font-medium tabular-nums", win ? "text-[#43d17c]" : "text-fg")}>
                      {r.score}
                    </span>
                  </li>
                );
              }
              if (i === scored && activeRow) {
                return (
                  <li key={i} className={cn("flex h-[30px] items-center gap-2 rounded-[8px] bg-card pl-[9px] pr-[9px] ring-card", ROW_IN)}>
                    <ScoreGlyph value={0.3} color={phase === "writing" ? BLUE : VIOLET} spinning />
                    <span className={cn("truncate", SHIMMER)}>{activeRow}</span>
                  </li>
                );
              }
              return (
                <li key={i} aria-hidden className="flex h-[30px] items-center pl-[33px]">
                  <span className="h-[7px] rounded-[4px] bg-white/9" style={{ width: SKELETON[(i - 1 + SKELETON.length) % SKELETON.length] }} />
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
