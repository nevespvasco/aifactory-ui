import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ProgressTrackerStep {
  /** Unique id. */
  id: string;
  /** Step label. */
  label: string;
  /** Whether the step is already complete. */
  done?: boolean;
  /** Prevents toggling the step. */
  disabled?: boolean;
}

export interface ProgressTrackerProps {
  /** Card heading. */
  title: string;
  /** Checklist steps, in display order. */
  steps: ProgressTrackerStep[];
  /** Completes the next open step every `interval` ms (the self-playing demo of the recording). */
  autoPlay?: boolean;
  /** Milliseconds between auto-completed steps. */
  interval?: number;
  /** Delay before the first auto-completed step, in ms. Defaults to `interval`. */
  autoPlayDelay?: number;
  /** Fires when a step is checked or unchecked (by the user or by auto-play). */
  onStepChange?: (id: string, done: boolean) => void;
  /** Fires once every step is complete. */
  onComplete?: () => void;
  /** Class for the card. */
  className?: string;
}

const ease = [0.22, 1, 0.36, 1] as const;

/** Onboarding checklist with an animated progress bar and a rolling counter. */
export function ProgressTracker({
  title,
  steps,
  autoPlay = false,
  interval = 2200,
  autoPlayDelay,
  onStepChange,
  onComplete,
  className,
}: ProgressTrackerProps) {
  const reduced = useReducedMotion();
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(steps.map((s) => [s.id, !!s.done])),
  );
  const [pulse, setPulse] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    setDone(Object.fromEntries(steps.map((s) => [s.id, !!s.done])));
  }, [steps]);

  const count = steps.filter((s) => done[s.id]).length;
  const total = steps.length;
  const nextOpen = steps.find((s) => !done[s.id] && !s.disabled)?.id;

  const set = (id: string, value: boolean) => {
    setDone((prev) => ({ ...prev, [id]: value }));
    setPulse((p) => p + 1);
    onStepChange?.(id, value);
  };

  useEffect(() => {
    if (!autoPlay || !nextOpen) return;
    const first = pulse === 0 ? (autoPlayDelay ?? interval) : interval;
    const timer = window.setTimeout(() => set(nextOpen, true), first);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, nextOpen, interval, autoPlayDelay]);

  useEffect(() => {
    if (total > 0 && count === total) onComplete?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, total]);

  return (
    <section
      aria-label={title}
      className={cn(
        "w-[23.8125rem] max-w-full rounded-[0.875rem] border border-line bg-[#1c1c1e] px-[1.125rem] pb-[0.4375rem] pt-[1.0625rem] shadow-card",
        "transition-[opacity,transform] duration-350 ease-out-quint",
        mounted ? "translate-y-0 opacity-100" : "translate-y-2.5 opacity-0",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[1.0625rem] font-medium leading-6 tracking-[-0.01em] text-[#f4f4f5]">{title}</h3>
        <span className="flex text-sm tabular-nums text-subtle" aria-live="polite">
          <span className="sr-only">{`${count} of ${total}`}</span>
          <span aria-hidden className="relative block h-5 overflow-hidden text-fg-soft">
            <span
              className="flex flex-col transition-transform duration-400 ease-out-quint"
              style={{ transform: `translateY(${-(mounted ? count : count - 1) * 20}px)` }}
            >
              {Array.from({ length: total + 1 }, (_, n) => (
                <span key={n} className="block h-5">
                  {n}
                </span>
              ))}
            </span>
          </span>
          <span aria-hidden>/{total}</span>
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={count}
        className="mt-[0.8125rem] h-1 overflow-hidden rounded-full bg-[#2d2d2f]"
      >
        <motion.div
          className="relative h-full overflow-hidden rounded-l-full bg-[#52affd]"
          initial={reduced ? false : { width: 0 }}
          animate={{ width: `${total ? (count / total) * 100 : 0}%` }}
          transition={{ duration: pulse === 0 ? 0.15 : 0.7, ease }}
        >
          {pulse > 0 && (
            <span
              key={pulse}
              aria-hidden
              className="absolute inset-y-0 right-0 w-24 animate-fade-in bg-linear-to-r from-transparent to-[#cfeaff] [animation-direction:reverse] [animation-duration:1.2s] [animation-timing-function:ease-in]"
            />
          )}
        </motion.div>
      </div>

      <ul className="mt-[0.5625rem]">
        {steps.map((step, index) => {
          const checked = !!done[step.id];
          return (
            <li
              key={step.id}
              className={cn(
                "transition-[opacity,transform,filter] duration-400 ease-out-quint",
                mounted ? "translate-y-0 opacity-100 blur-none" : "translate-y-1.5 opacity-0 blur-[0.1875rem]",
              )}
              style={{ transitionDelay: mounted ? `${300 + index * 80}ms` : undefined }}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={step.disabled}
                onClick={() => set(step.id, !checked)}
                className="group -mx-1.5 flex h-9 w-[calc(100%+12px)] items-center gap-[0.6875rem] rounded-md px-1.5 text-left text-[0.9375rem] transition-colors duration-150 hover:bg-white/[0.03] disabled:pointer-events-none disabled:opacity-45"
              >
                <span
                  className={cn(
                    "flex size-[1.125rem] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-300 ease-spring",
                    checked
                      ? "scale-100 border-[#50afff] bg-[#50afff]"
                      : "border-[#505053] group-hover:border-subtle",
                  )}
                >
                  <Check
                    aria-hidden
                    className={cn(
                      "size-[0.6875rem] stroke-[3] text-white transition-[opacity,transform] duration-200 ease-out-quint",
                      checked ? "scale-100 opacity-100" : "scale-50 opacity-0",
                    )}
                  />
                </span>
                <span
                  className={cn(
                    "truncate transition-colors duration-300",
                    checked ? "text-subtle line-through decoration-subtle" : "text-fg-soft",
                  )}
                >
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
