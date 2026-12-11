// Reuses: @/motion/number-ticker (NumberTicker), @/motion/shimmer-loader (ShimmerLoader), _parts/soft-glow (SoftGlow).
import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { NumberTicker } from "@/motion/number-ticker";
import { ShimmerLoader } from "@/motion/shimmer-loader";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";
import { SoftGlow } from "../_parts/soft-glow";

export interface ProgressPillStage {
  /** Percentage at which this stage starts. */
  from: number;
  /** Step label shown after the agent name. */
  label: string;
}

export interface ProgressPillProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** Job title. */
  title: string;
  /** Agent role shown before the step. */
  agent: string;
  /** Steps of the job, ordered by `from`. */
  stages: ProgressPillStage[];
  /** Controlled progress (0-100). Omit to let `autoPlay` drive it. */
  progress?: number;
  /** Initial progress (0-100) when uncontrolled. Defaults to the first keyframe. */
  defaultProgress?: number;
  /** Called when the progress changes by a whole percent while `autoPlay` drives it. */
  onProgressChange?: (progress: number) => void;
  /** Time / percentage pairs the self-playing demo follows (seconds, percent). */
  keyframes?: [number, number][];
  /** Seconds the finished job rests before the demo restarts. */
  hold?: number;
  /** Self-play the progress. Off under `prefers-reduced-motion` (shows the last keyframe-free state). */
  autoPlay?: boolean;
  /** Glyph in the round badge; defaults to a 3x3 dot grid. */
  icon?: ReactNode;
}

const defaultKeys: [number, number][] = [
  [0, 6],
  [1, 28],
  [1.5, 33],
  [2.2, 34],
  [3, 41],
  [4, 51],
  [4.5, 56],
  [5, 70],
  [5.5, 76],
  [7.5, 100],
];

function at(keys: [number, number][], t: number) {
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    }
  }
  return keys[keys.length - 1][1];
}

const Grid = () => (
  <span aria-hidden className="grid grid-cols-3 gap-[0.15625rem]">
    {Array.from({ length: 9 }, (_, i) => (
      <span
        key={i}
        className="size-[0.25rem] rounded-[1px] bg-[#4b82e8] motion-safe:animate-[pp-dot_1.6s_ease-in-out_infinite]"
        style={{ animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.18}s` }}
      />
    ))}
    <style>{`@keyframes pp-dot{0%,100%{opacity:.35}50%{opacity:1}}`}</style>
  </span>
);

/** Floating status pill for a long-running agent job: title, current step, percentage and a progress bar. */
export function ProgressPill({ title, agent, stages, progress, defaultProgress, onProgressChange, keyframes = defaultKeys, hold = 1.2, autoPlay = true, icon, className, style, ...rest }: ProgressPillProps) {
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(470);
  const reported = useRef<number | null>(null);
  const [value, setPct] = useControllableState<number>({
    value: progress,
    defaultValue: defaultProgress ?? keyframes[0]?.[1] ?? 0,
    onChange: (v) => {
      // The demo ticks every frame; report only when the whole percent moves.
      const whole = Math.round(v);
      if (reported.current === whole) return;
      reported.current = whole;
      onProgressChange?.(v);
    },
  });
  const play = progress === undefined && autoPlay && !reduced && keyframes.length > 1;
  useEffect(() => {
    if (!play) return;
    const end = keyframes[keyframes.length - 1][0];
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = ((now - t0) / 1000) % (end + hold);
      setPct(at(keyframes, Math.min(t, end)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, keyframes, hold, setPct]);

  const stage = [...stages].reverse().find((s) => value >= s.from) ?? stages[0];
  return (
    <div {...rest} ref={fit.ref} className={cn("relative w-[29.375rem] pb-[4rem]", className)} style={{ maskImage: "linear-gradient(90deg,#000 74%,transparent)", WebkitMaskImage: "linear-gradient(90deg,#000 74%,transparent)", ...style, ...fit.style }}>
      <SoftGlow className="top-[5.125rem] left-[2.5rem] h-[2.75rem] w-[24.375rem]" colors={["#2f6aa8", "#5a3a86"]} blur={26} opacity={0.3} />
      <div className="relative flex h-[5.125rem] items-center rounded-full bg-[#161618] pl-3 shadow-[0_0_0_1px_rgb(255_255_255/0.05),0_16px_30px_-10px_rgb(0_0_0/0.6)]">
        <span className="grid size-[3.5rem] shrink-0 place-items-center rounded-full bg-[#212122] shadow-[0_0_0_1px_rgb(255_255_255/0.04)]">{icon ?? <Grid />}</span>
        <div className="ml-[1rem] w-[15.75rem]" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
          <div className="flex items-baseline justify-between leading-[1.25rem]">
            <p className="text-[1rem] tracking-[-0.01em] text-fg">{title}</p>
            <NumberTicker value={Math.round(value)} format={(v) => `${v}%`} duration={0.35} className="text-[0.875rem] text-muted tabular-nums" />
          </div>
          <p className="mt-px flex items-center gap-1 text-[0.875rem] leading-5 tracking-[-0.005em] text-subtle">
            <span>{agent} ·</span>
            {stage && <ShimmerLoader key={stage.label} text={stage.label} baseColor="#8a8a8f" highlightColor="#e4e4e6" duration={2.4} />}
          </p>
          <div className="mt-[0.5rem] h-[0.28125rem] overflow-hidden rounded-full bg-[#28282a]">
            <div className="h-full rounded-full bg-gradient-to-r from-[#ececee] to-[#d6d6d9]" style={{ width: `${value}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
