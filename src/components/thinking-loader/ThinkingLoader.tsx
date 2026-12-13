import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface ThinkingLoaderProps {
  /** Status labels shown one after another. A single entry stays put. */
  steps: string[];
  /** Cycle through `steps` automatically. */
  autoPlay?: boolean;
  /** Index of the shown step when `autoPlay` is off (controlled). */
  activeStep?: number;
  /** Milliseconds each step stays before the next one replaces it. */
  stepDuration?: number;
  /** @deprecated Labels no longer type out; kept so existing calls compile. */
  typingSpeed?: number;
  /** Loop back to the first step after the last one. */
  loop?: boolean;
  /** Called whenever a new step starts. */
  onStepChange?: (index: number, label: string) => void;
  /** Extra classes for the pill. */
  className?: string;
}

const SPOKES = 8;
const LEAVE_MS = 425;

function Spinner({ animate }: { animate: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0 text-white/62" fill="none" strokeLinecap="round" strokeWidth={1.5}>
      <style>{"@keyframes ui-tlc-ray{from{opacity:1}to{opacity:.2}}"}</style>
      {Array.from({ length: SPOKES }, (_, i) => (
        <line
          key={i}
          x1="8"
          y1="2"
          x2="8"
          y2="5"
          stroke="currentColor"
          transform={`rotate(${i * (360 / SPOKES)} 8 8)`}
          className={animate ? "animate-[ui-tlc-ray_0.8s_linear_infinite]" : undefined}
          style={{
            animationDelay: animate ? `${(i * 0.1 - 0.8).toFixed(1)}s` : undefined,
            opacity: animate ? undefined : 0.2 + (i / SPOKES) * 0.8,
          }}
        />
      ))}
    </svg>
  );
}

/** Compact "assistant is working" pill: a spinner and a status label that swaps in with each new step. */
export function ThinkingLoader({
  steps,
  autoPlay = true,
  activeStep = 0,
  stepDuration = 2000,
  loop = true,
  onStepChange,
  className,
}: ThinkingLoaderProps) {
  const reduce = useReducedMotion() ?? false;
  const [auto, setAuto] = useState(0);
  const index = Math.min(autoPlay ? auto : activeStep, Math.max(steps.length - 1, 0));
  const label = steps[index] ?? "";
  const [leaving, setLeaving] = useState<{ id: number; label: string } | null>(null);
  const [width, setWidth] = useState<number>();
  const labelRef = useRef<HTMLSpanElement>(null);
  const prev = useRef({ label, id: 0 });

  useEffect(() => {
    onStepChange?.(index, label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useLayoutEffect(() => {
    if (labelRef.current) setWidth(Math.ceil(labelRef.current.getBoundingClientRect().width));
  }, [label]);

  useEffect(() => {
    if (prev.current.label === label) return;
    const id = prev.current.id + 1;
    setLeaving({ id, label: prev.current.label });
    prev.current = { label, id };
    const t = window.setTimeout(() => setLeaving((l) => (l?.id === id ? null : l)), LEAVE_MS);
    return () => window.clearTimeout(t);
  }, [label]);

  useEffect(() => {
    if (!autoPlay || steps.length < 2) return;
    const t = window.setTimeout(
      () => setAuto((i) => (i + 1 < steps.length ? i + 1 : loop ? 0 : i)),
      stepDuration,
    );
    return () => window.clearTimeout(t);
  }, [autoPlay, steps.length, stepDuration, loop, auto]);

  const swap = prev.current.id > 0 && !reduce;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "ring-card inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-surface pl-2 pr-2.5 text-[13px] font-medium leading-5 text-white/62",
        className,
      )}
    >
      <Spinner animate={!reduce} />
      <span
        className="relative block h-5 tracking-[-0.039px] transition-[width] duration-[460ms] ease-out-quint motion-reduce:transition-none"
        style={{ width }}
      >
        {leaving && !reduce && (
          <span
            key={`out-${leaving.id}`}
            aria-hidden
            className="absolute left-0 top-0 whitespace-nowrap animate-[ui-out_0.32s_var(--ease-out-quint)_both] [--out-y:-14px] [--out-blur:3px]"
          >
            {leaving.label}
          </span>
        )}
        <span
          ref={labelRef}
          key={`in-${prev.current.id}`}
          className={cn(
            "absolute left-0 top-0 whitespace-nowrap",
            swap &&
              "animate-[ui-in_0.46s_var(--ease-out-quint)_both] [--in-y:14px] [--in-blur:3px]",
          )}
        >
          {label}
        </span>
      </span>
    </div>
  );
}
