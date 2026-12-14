import { useEffect, useId, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface ReviewRound {
  /** The critic's one-line verdict on this draft. */
  critique: string;
  /** Score the critic gave the draft (0-100). */
  score: number;
  /** What the writer did in this round, announced to screen readers while the draft is written ("wrote the first draft, 182 words"). */
  summary?: string;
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
  /** Screen-reader sentence of the draft being written, e.g. "Round 1. wrote the first draft, 182 words." */
  roundSummary: (round: number, summary: string) => string;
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
  roundSummary: (n, summary) => `Round ${n}. ${summary}.`,
};

const BLUE = "#4d8dff";
const VIOLET = "#8b5cf6";
const GREEN = "#43d17c";
const BLUE_SOFT = "rgb(77 141 255 / 0.85)";
const C = 100; // dial centre
const R0 = 88.5; // outer ring radius
const STEP = 11; // gap between rings

const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
};
const arc = (a0: number, a1: number, r: number) => {
  const [x0, y0] = pt(a0, r);
  const [x1, y1] = pt(a1, r);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp = (x: number) => Math.min(1, Math.max(0, x));

const KEYFRAMES =
  "@keyframes ui-srlc-in{from{opacity:0;transform:translateY(3px);filter:blur(4px)}to{opacity:1;transform:translateY(0);filter:blur(0)}}" +
  "@keyframes ui-srlc-fill{from{stroke-dashoffset:100px}to{stroke-dashoffset:var(--o)}}" +
  "@keyframes ui-srlc-turn{from{transform:rotate(-90deg)}to{transform:rotate(270deg)}}" +
  "@keyframes ui-srlc-spark{from{stroke-dashoffset:var(--o)}to{stroke-dashoffset:calc(var(--o) - 1.43px)}}" +
  "@keyframes ui-srlc-shine{from{background-position:100% 0}to{background-position:0 0}}";

const COMET = 10;

function Comet({ d, color, delayMs = 0 }: { d: string; color: string; delayMs?: number }) {
  return (
    <g strokeLinecap="round">
      {Array.from({ length: COMET }, (_, k) => (
        <path
          key={k}
          d={d}
          pathLength={1}
          stroke={color}
          strokeWidth="1.800"
          fill="none"
          strokeDasharray="0.05 3"
          opacity={(1 - k / COMET) ** 1.6}
          className="animate-[ui-srlc-spark_1.5s_cubic-bezier(0.45,0,0.55,1)_infinite]"
          style={{ "--o": `${0.042 * (k + 1)}px`, animationDelay: delayMs ? `${delayMs}ms` : undefined } as CSSProperties}
        />
      ))}
    </g>
  );
}

const DRAW = "animate-[ui-draw_var(--d)_cubic-bezier(0.215,0.61,0.355,1)_both]";

function Draw({ d, color, ms }: { d: string; color: string; ms: number }) {
  return (
    <path
      d={d}
      pathLength={1}
      stroke={color}
      strokeWidth="1.800"
      fill="none"
      strokeLinecap="round"
      strokeDasharray="1"
      className={DRAW}
      style={{ "--d": `${ms}ms` } as CSSProperties}
    />
  );
}

function Dot({ cx, cy, r, fill, stroke, sw, delayMs }: { cx: number; cy: number; r: number; fill: string; stroke: string; sw: number; delayMs?: number }) {
  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      className={delayMs != null ? "animate-[ui-pop_0.225s_ease_both] [--pop-from:0.3] [transform-box:fill-box] [transform-origin:center]" : undefined}
      style={delayMs != null ? { animationDelay: `${delayMs}ms` } : undefined}
    />
  );
}

type RingStage = "done" | ReviewPhase;

function Ring({ r, stage, phaseMs }: { r: number; stage: RingStage; phaseMs: { writing: number; reviewing: number; revising: number } }) {
  const right = arc(0, 180, r);
  const left = arc(180, 360, r);
  const blueMs = Math.round(phaseMs.reviewing * 0.5);
  const violetMs = Math.round(phaseMs.revising * 0.42);
  return (
    <g strokeLinecap="round">
      {stage === "writing" && <Comet d={right} color={BLUE} />}
      {stage === "reviewing" && (
        <>
          <Draw d={right} color={BLUE} ms={blueMs} />
          <Comet d={left} color={VIOLET} delayMs={Math.round(phaseMs.reviewing * 0.2)} />
          <Dot cx={C} cy={C + r} r={2.2} fill={BLUE} stroke="#19191b" sw={0.8} delayMs={blueMs} />
        </>
      )}
      {(stage === "revising" || stage === "done") && (
        <>
          <path d={right} stroke={BLUE} strokeWidth="1.800" fill="none" />
          <Dot cx={C} cy={C + r} r={2.2} fill={BLUE} stroke="#19191b" sw={0.8} />
        </>
      )}
      {stage === "revising" && (
        <>
          <Draw d={left} color={VIOLET} ms={violetMs} />
          <Dot cx={C} cy={C - r} r={2.4} fill={VIOLET} stroke="#19191b" sw={1.2} delayMs={violetMs} />
        </>
      )}
      {stage === "done" && (
        <>
          <path d={left} stroke={VIOLET} strokeWidth="1.800" fill="none" />
          <Dot cx={C} cy={C - r} r={2.4} fill={VIOLET} stroke="#19191b" sw={1.2} />
        </>
      )}
    </g>
  );
}

function CountUp({ from, to, ms }: { from: number; to: number; ms: number }) {
  const [v, setV] = useState(from);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const x = clamp((now - t0) / ms);
      setV(Math.round(from + (to - from) * easeOut(x)));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms]);
  return <>{v}</>;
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
            background: on ? (variant === 0 ? `${color}d9` : color) : "transparent",
            animationDelay: live ? `${((i % 3) + Math.floor(i / 3)) * 0.12}s` : undefined,
          }}
        />
      ))}
    </span>
  );
}

function ScoreGlyph({ value, color, spinning }: { value: number; color: string; spinning?: boolean }) {
  const off = 100 - clamp(value) * 100;
  return (
    <svg viewBox="0 0 14 14" className="size-[15px] shrink-0" aria-hidden>
      <circle cx="7" cy="7" r="5" fill="none" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1.600" />
      <circle
        cx="7"
        cy="7"
        r="5"
        fill="none"
        stroke={color}
        strokeWidth="1.600"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="100"
        strokeDashoffset={off}
        transform={spinning ? undefined : "rotate(-90 7 7)"}
        className={
          spinning
            ? "animate-[ui-srlc-turn_0.9s_linear_infinite] [transform-box:fill-box] [transform-origin:center]"
            : "animate-[ui-srlc-fill_0.7s_cubic-bezier(0.32,0.72,0.24,1)_both]"
        }
        style={{ "--o": `${off}px` } as CSSProperties}
      />
    </svg>
  );
}

const SKELETON = [206, 251, 187, 219, 188];
const SHIMMER =
  "animate-[ui-srlc-shine_1.1s_linear_infinite] bg-[linear-gradient(90deg,rgb(255_255_255/0.45),rgb(255_255_255/0.9)_50%,rgb(255_255_255/0.45))] bg-[length:300%_100%] bg-clip-text text-transparent";
const IN = "animate-[ui-srlc-in_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both]";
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
  phaseMs = { writing: 1375, reviewing: 1150, revising: 1500 },
  slots = 5,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: SelfReviewLoopProps) {
  const text = { ...defaultLabels, ...labelOverrides, phases: { ...defaultLabels.phases, ...labelOverrides?.phases } };
  const uid = useId();
  const reduced = useReducedMotion();
  const steps = rounds.length * 3;
  const playing = autoPlay && !reduced && rounds.length > 0;
  const [step, setStep] = useState(playing && startDelayMs <= 0 ? 0 : steps);
  const [cycle, setCycle] = useState(0);
  const [started, setStarted] = useState(!(playing && startDelayMs > 0));
  const { writing: wMs, reviewing: vMs, revising: rMs } = phaseMs;

  useEffect(() => {
    if (!playing) {
      setStep(steps);
      return;
    }
    const lengths = { writing: wMs, reviewing: vMs, revising: rMs };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = (k: number) => {
      setStep(k);
      setStarted(true);
      if (k >= steps) {
        onComplete?.((rounds[rounds.length - 1]?.score ?? 0) >= passScore);
        if (loop) {
          timer = setTimeout(() => {
            setCycle((c) => c + 1);
            run(0);
          }, holdMs);
        }
        return;
      }
      timer = setTimeout(() => run(k + 1), lengths[PHASES[k % 3]]);
    };
    if (startDelayMs > 0) {
      setStep(steps);
      timer = setTimeout(() => run(0), startDelayMs);
    } else run(0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, steps, loop, holdMs, startDelayMs, wMs, vMs, rMs]);

  const finished = step >= steps;
  const ri = finished ? rounds.length - 1 : Math.floor(step / 3);
  const phase: ReviewPhase = finished ? "revising" : PHASES[step % 3];

  const last = rounds[rounds.length - 1];
  const passed = finished && !!last && last.score >= passScore;
  const won = passed && started;
  const scored = finished ? rounds.length : phase === "revising" ? ri + 1 : ri; // rounds with a visible score
  const counting = !finished && phase === "revising";
  const fromScore = ri > 0 ? rounds[ri - 1].score : 0;
  const display: number | null = finished ? (last?.score ?? null) : ri > 0 ? rounds[ri - 1].score : null;

  const statusText = finished
    ? passed
      ? text.passedIn(rounds.length)
      : text.below(passScore, rounds.length)
    : text.round(ri + 1, text.phases[phase]);

  const writerLive = !finished && phase !== "reviewing";
  const criticLive = !finished && phase === "reviewing";
  const activeRow = !finished && phase !== "revising" ? (phase === "writing" ? text.writingDraft(ri + 1) : text.reviewingDraft(ri + 1)) : null;
  const rowCount = scored + (activeRow ? 1 : 0);
  const summary = !finished ? rounds[ri]?.summary : undefined;

  return (
    <section
      {...props}
      className={cn("@container w-[37.5rem] max-w-full rounded-xl bg-card text-[0.8125rem] ring-card", className)}
      aria-label={typeof title === "string" ? title : undefined}
    >
      <style href="ui-self-review-loop-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      <header className="flex h-12 items-center gap-2 px-4">
        <h3 className="m-0 font-medium text-white">{title}</h3>
        {subject != null && <span className="flex-1 truncate text-muted">{subject}</span>}
        <span
          key={String(finished)}
          role="status"
          className={cn("relative top-px text-[0.75rem] leading-6 tabular-nums", won ? "text-[#43d17c]" : finished ? "text-subtle" : SHIMMER)}
        >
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
            <circle cx={C} cy={C} r="96" fill={`url(#${uid}glow)`} />
            {[85, 74, 63, 52, 41].map((r) => (
              <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="rgb(255 255 255 / 0.035)" />
            ))}
            {rounds.map((_, i) => {
              if (i > ri) return null;
              const stage: RingStage = i < ri || finished ? "done" : phase;
              return <Ring key={`${cycle}-${i}-${stage}`} r={R0 - i * STEP} stage={stage} phaseMs={phaseMs} />;
            })}
            {won && (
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
              fill={won ? "#1d3528" : "#1c1c1e"}
              stroke={won ? "rgb(67 209 124 / 0.25)" : "rgb(255 255 255 / 0.06)"}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pb-0.5">
            <span
              className={cn(
                "text-[1.375rem] font-medium leading-[26px] tracking-[-0.44px] tabular-nums",
                won ? "text-[#43d17c]" : "text-white",
              )}
            >
              {counting ? <CountUp key={`${cycle}-${ri}`} from={fromScore} to={rounds[ri].score} ms={rMs * 0.55} /> : (display ?? text.noScore)}
            </span>
            <span
              className={cn("text-[9.5px] leading-[11px] tracking-[0.095px] tabular-nums", won ? "text-[#43d17c]" : "text-subtle")}
            >
              {won ? text.passed : text.pass(passScore)}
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
                const win = won && i === rounds.length - 1;
                return (
                  <li
                    key={`${cycle}-${i}-done`}
                    className={cn("flex h-[30px] items-center gap-2 rounded-[8px] bg-card px-[9px] ring-card", IN)}
                  >
                    <ScoreGlyph value={r.score / 100} color={win ? GREEN : VIOLET} />
                    <span className={cn("flex-1 truncate leading-5 text-fg", IN)}>{r.critique}</span>
                    <span className={cn("flex items-baseline gap-2.5 leading-5", IN)}>
                      {delta != null && (
                        <span className="text-[0.6875rem] tabular-nums text-[#43d17c]">
                          {delta >= 0 ? "+" : "−"}
                          {Math.abs(delta)}
                        </span>
                      )}
                      <span className={cn("w-[1.125rem] text-right font-medium tabular-nums", win ? "text-[#43d17c]" : "text-fg")}>
                        {r.score}
                      </span>
                    </span>
                  </li>
                );
              }
              if (i === scored && activeRow) {
                return (
                  <li
                    key={`${cycle}-${i}-active`}
                    className={cn("relative flex h-[30px] items-center gap-2 rounded-[8px] bg-card px-[9px] ring-card", IN)}
                  >
                    <ScoreGlyph value={0.3} color={phase === "writing" ? BLUE_SOFT : VIOLET} spinning />
                    {summary && (
                      <span className="absolute size-px overflow-hidden text-white/62 whitespace-nowrap [clip-path:inset(50%)]">
                        {text.roundSummary(ri + 1, summary)}
                      </span>
                    )}
                    <span className={cn("flex-1 truncate leading-5", SHIMMER)}>{activeRow}</span>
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
