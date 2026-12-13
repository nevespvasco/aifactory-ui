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

  const [touched, setTouched] = useState(false);
  const set = (id: string, value: boolean, byUser = false) => {
    if (byUser) setTouched(true);
    setDone((prev) => ({ ...prev, [id]: value }));
    setPulse((p) => p + 1);
    onStepChange?.(id, value);
  };

  useEffect(() => {
    if (!autoPlay || touched || !nextOpen) return;
    const first = pulse === 0 ? (autoPlayDelay ?? interval) : interval;
    const timer = window.setTimeout(() => set(nextOpen, true), first);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, touched, nextOpen, interval, autoPlayDelay]);

  useEffect(() => {
    if (total > 0 && count === total) onComplete?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, total]);

  return (
    <>
      <style href="ui-progress-tracker-pop" precedence="default">
        {
          "@keyframes ui-progressc-pop{from{transform:scale(0.9)}to{transform:none}}@keyframes ui-progressc-roll{from{opacity:0;transform:translateY(9.601px)}to{opacity:1;transform:none}}"
        }
      </style>
      <div
        className={cn(
          "w-[23.8125rem] max-w-full rounded-[11px] bg-surface px-[18px] pb-[6.8px] pt-[18.5px] ring-card",
          "animate-[ui-in_0.52s_var(--ease-out-quint)_both] [--in-y:8px]",
          className,
        )}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[16.8px] font-medium leading-5 text-white">
            {title}
          </h3>
          <span
            className="relative top-px text-[13.44px] leading-4 tabular-nums text-muted"
            aria-live="polite"
          >
            <span
              key={count}
              className="inline-block animate-[ui-progressc-roll_0.56s_cubic-bezier(0.22,1,0.36,1)] text-fg leading-[18px]"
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
                  onClick={() => set(step.id, !checked, true)}
                  className="group -mx-[11px] flex h-[35.84px] w-[calc(100%+22.5px)] items-center gap-[11px] rounded-lg px-[11px] text-left text-[14.56px] transition-colors duration-90 ease-[ease-out] hover:bg-white/4 disabled:pointer-events-none disabled:opacity-45"
                >
                  <span
                    className={cn(
                      "flex size-[18px] shrink-0 items-center justify-center rounded-[56px] [transition:background-color_0.22s_var(--ease-out-quint),box-shadow_0.22s_var(--ease-out-quint)]",
                      checked
                        ? "animate-[ui-progressc-pop_0.56s_cubic-bezier(0.22,1,0.36,1)] bg-[#4fb0fe] [box-shadow:inset_0_0_0_1px_rgb(0_0_0/0)]"
                        : "[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.24)]",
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
                      style={{
                        strokeDashoffset: checked ? 0 : 1,
                        transition: checked
                          ? "stroke-dashoffset 0.42s cubic-bezier(0.22, 1, 0.36, 1) 0.16s"
                          : "stroke-dashoffset 0.12s ease-in",
                      }}
                    >
                      <path
                        d="M6.5 12.5l3.8 3.8L17.5 8"
                        pathLength={1}
                        strokeDasharray={1}
                      />
                    </svg>
                  </span>
                  <span
                    className={cn(
                      "flex-1 transition-colors duration-300 ease-[ease]",
                      checked ? "text-muted" : "text-fg",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block bg-[linear-gradient(rgb(255_255_255/0.3),rgb(255_255_255/0.3))] bg-[position:0_55%] bg-no-repeat leading-[18px] transition-[background-size] duration-300 ease-[ease]",
                        checked ? "bg-size-[100%_1px]" : "bg-size-[0%_1px]",
                      )}
                    >
                      {step.label}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
