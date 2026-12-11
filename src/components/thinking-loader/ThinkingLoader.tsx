import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface ThinkingLoaderProps {
  /** Status labels shown one after another. A single entry stays put. */
  steps: string[];
  /** Cycle through `steps` automatically, typing each label out. */
  autoPlay?: boolean;
  /** Index of the shown step when `autoPlay` is off (controlled). */
  activeStep?: number;
  /** Milliseconds each step stays before the next one starts typing. */
  stepDuration?: number;
  /** Milliseconds per typed character. */
  typingSpeed?: number;
  /** Loop back to the first step after the last one. */
  loop?: boolean;
  /** Called whenever a new step starts. */
  onStepChange?: (index: number, label: string) => void;
  /** Extra classes for the pill. */
  className?: string;
}

const SPOKES = 8;
const ACCENT = "#6f9be8";

function Spinner({ animate }: { animate: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" strokeLinecap="round" strokeWidth={1.4}>
      {Array.from({ length: SPOKES }, (_, i) => (
        <motion.line
          key={i}
          x1="8"
          y1="1.6"
          x2="8"
          y2="4.2"
          stroke={ACCENT}
          transform={`rotate(${i * (360 / SPOKES)} 8 8)`}
          initial={{ opacity: 0.25 }}
          animate={animate ? { opacity: [1, 0.2] } : { opacity: 0.25 + (i / SPOKES) * 0.75 }}
          transition={{ duration: 0.8, repeat: Infinity, ease: "linear", delay: (i * 0.8) / SPOKES - 0.8 }}
        />
      ))}
    </svg>
  );
}

/** Compact "assistant is working" pill: a spinner and a shimmering status label that types out each new step. */
export function ThinkingLoader({
  steps,
  autoPlay = true,
  activeStep = 0,
  stepDuration = 1900,
  typingSpeed = 38,
  loop = true,
  onStepChange,
  className,
}: ThinkingLoaderProps) {
  const reduce = useReducedMotion() ?? false;
  const [auto, setAuto] = useState(0);
  const index = Math.min(autoPlay ? auto : activeStep, Math.max(steps.length - 1, 0));
  const label = steps[index] ?? "";
  const [typed, setTyped] = useState(reduce ? label.length : 0);

  useEffect(() => {
    onStepChange?.(index, label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (reduce) return setTyped(label.length);
    setTyped(0);
    let n = 0;
    const t = window.setInterval(() => {
      n += 1;
      setTyped(n);
      if (n >= label.length) window.clearInterval(t);
    }, typingSpeed);
    return () => window.clearInterval(t);
  }, [label, typingSpeed, reduce]);

  useEffect(() => {
    if (!autoPlay || steps.length < 2) return;
    const t = window.setTimeout(
      () => setAuto((i) => (i + 1 < steps.length ? i + 1 : loop ? 0 : i)),
      label.length * typingSpeed + stepDuration,
    );
    return () => window.clearTimeout(t);
  }, [autoPlay, steps.length, label, typingSpeed, stepDuration, loop, auto]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-lg border border-line bg-[#1a1a1c] px-2 text-[0.8125rem] leading-5",
        className,
      )}
    >
      <Spinner animate={!reduce} />
      <span className="sr-only">{label}</span>
      <motion.span
        aria-hidden
        className="whitespace-pre text-transparent"
        style={{
          backgroundImage:
            "linear-gradient(100deg, #9b9ba0 0%, #9b9ba0 35%, #f4f4f6 50%, #9b9ba0 65%, #9b9ba0 100%)",
          backgroundSize: "250% 100%",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
        }}
        animate={reduce ? undefined : { backgroundPositionX: ["100%", "-100%"] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
      >
        {label.slice(0, typed)}
      </motion.span>
    </div>
  );
}
