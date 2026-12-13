import { useEffect, useState } from "react";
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
  /** Translatable copy. */
  labels?: {
    /** Spoken value of the progress bar. */
    progress?: (count: number, total: number) => string;
  };
  /** Class for the card. */
  className?: string;
}

const defaultLabels = {
  progress: (count: number, total: number) => `${count} of ${total}`,
};

/** Onboarding checklist with an animated progress bar and a rolling counter. */
export function ProgressTracker({
  title,
  steps,
  autoPlay = false,
  interval = 2200,
  autoPlayDelay,
  onStepChange,
  onComplete,
  labels,
  className,
}: ProgressTrackerProps) {
  const l = { ...defaultLabels, ...labels };
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(steps.map((s) => [s.id, !!s.done])),
  );
  const [pulse, setPulse] = useState(0);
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
    <div
      className={cn(
        "w-[23.8125rem] max-w-full rounded-[11px] bg-surface px-[18px] pb-1.5 pt-[18.5px] ring-card",
        "animate-[ui-in_0.52s_var(--ease-out-quint)_both] [--in-y:8px]",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[17px] font-medium leading-5 text-white">
          {title}
        </h3>
        <span
          className="text-[13.5px] leading-4 tabular-nums text-muted"
          aria-live="polite"
        >
          <span
            key={count}
            className="inline-block animate-[ui-in_0.56s_var(--ease-out-quint)_both] text-fg leading-[18px] [--in-y:9.6px]"
          >
            {count}
          </span>
          /{total}
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={count}
        aria-valuetext={l.progress(count, total)}
        className="relative mt-[15px] h-[4.5px] overflow-hidden rounded-[2px] bg-fill"
      >
        <span
          className="absolute inset-0 origin-left rounded-[1px] bg-[#4fb0fe] transition-transform duration-1100 ease-out-quint"
          style={{ transform: `scaleX(${total ? count / total : 0})` }}
        />
        <span
          key={pulse}
          aria-hidden
          className="absolute inset-y-0 left-0 animate-[ui-shine_1.4s_ease-out_both,ui-out_1.4s_ease-out_both] bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.5),transparent)] bg-[length:40%_100%] bg-no-repeat [--out-blur:0px]"
          style={{ width: `${total ? (count / total) * 100 : 0}%` }}
        />
      </div>

      <ul className="mt-[9px]">
        {steps.map((step, index) => {
          const checked = !!done[step.id];
          return (
            <li
              key={step.id}
              className="animate-[ui-in_0.64s_var(--ease-out-quint)_both] [--in-blur:3px] [--in-y:8px]"
              style={{ animationDelay: `${180 + index * 90}ms` }}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={step.disabled}
                onClick={() => set(step.id, !checked)}
                className="group -mx-[11px] flex h-9 w-[calc(100%+22px)] items-center gap-[11px] rounded-lg px-[11px] text-left text-[14.5px] transition-colors duration-90 ease-[ease-out] hover:bg-white/4 disabled:pointer-events-none disabled:opacity-45"
              >
                <span
                  className={cn(
                    "flex size-[18px] shrink-0 items-center justify-center rounded-full [transition:transform_0.62s_var(--ease-out-quint),background-color_0.22s_var(--ease-out-quint),box-shadow_0.22s_var(--ease-out-quint)]",
                    checked
                      ? "bg-[#4fb0fe] [box-shadow:inset_0_0_0_1px_rgb(0_0_0/0)] group-hover:scale-[1.06]"
                      : "[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.24)] group-hover:scale-[0.94] group-hover:bg-[#4fb0fe]/30 group-hover:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.17)]",
                  )}
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-[13.5px] text-white/90"
                  >
                    <path
                      d="M6.5 12.5l3.8 3.8L17.5 8"
                      pathLength={1}
                      strokeDasharray={1}
                      strokeDashoffset={checked ? 0 : 1}
                      style={{
                        transition: checked
                          ? "stroke-dashoffset 0.42s cubic-bezier(0.22, 1, 0.36, 1) 0.16s"
                          : "stroke-dashoffset 0.12s ease-in",
                      }}
                    />
                  </svg>
                </span>
                <span
                  className={cn(
                    "inline-block bg-[linear-gradient(rgb(255_255_255/0.3),rgb(255_255_255/0.3))] bg-[position:0_55%] bg-no-repeat leading-[18px] transition-[color,background-size] duration-300 ease-[ease]",
                    checked
                      ? "bg-size-[100%_1px] text-muted"
                      : "bg-size-[0%_1px] text-fg",
                  )}
                >
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
