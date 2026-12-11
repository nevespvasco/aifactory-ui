import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Check, RotateCw } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SpinnerProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Diameter in px. The recording shows 12, 14, 16 and 20. */
  size?: number;
  /** Accessible label announced to screen readers. Pass `""` when a visible label sits next to it. */
  label?: string;
}

/** Indeterminate progress ring: a quiet track with a quarter arc that rotates. */
export function Spinner({ size = 16, label = "Loading", className, style, ...props }: SpinnerProps) {
  const stroke = size >= 20 ? 2 : 1.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={cn("inline-flex shrink-0 text-muted", className)}
      style={{ width: size, height: size, ...style }}
      {...props}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        fill="none"
        className="animate-[spin_0.9s_cubic-bezier(0.45,0.2,0.55,0.8)_infinite]"
      >
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeOpacity={0.22} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${c * 0.27} ${c}`}
        />
      </svg>
    </span>
  );
}

export interface SpinnerCheck {
  /** Stable id. */
  id: string;
  /** Row label. */
  label: ReactNode;
  /** Time shown once the check is done, e.g. `12s`. */
  duration?: string;
  /** With `autoPlay`: ms after the run starts at which this check completes. */
  completeAt?: number;
  /** Controlled state for this check (ignored while `autoPlay` drives the list). */
  done?: boolean;
}

/** Every piece of UI text the checklist owns, so it can be translated. */
export interface SpinnerChecklistLabels {
  /** Button label while checks are running (overridden by `runningLabel`). */
  running: string;
  /** Button label once every check is done (overridden by `rerunLabel`). */
  rerun: string;
  /** Accessible name of the spinner on a running row. */
  checkRunning: string;
  /** Accessible name of the tick on a finished row. */
  done: string;
}

export interface SpinnerChecklistProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Card title. */
  title: ReactNode;
  /** Checks, run in parallel. */
  checks: SpinnerCheck[];
  /** Plays the run on mount using each check's `completeAt`. */
  autoPlay?: boolean;
  /** Button label while checks are running; wins over `labels.running`. */
  runningLabel?: string;
  /** Button label once every check is done; wins over `labels.rerun`. */
  rerunLabel?: string;
  /** Called when the re-run button is pressed (the run restarts when `autoPlay` is on). */
  onRerun?: () => void;
  /** Called once when every check has completed. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<SpinnerChecklistLabels>;
  className?: string;
}

const defaultLabels: SpinnerChecklistLabels = { running: "Running", rerun: "Re-run", checkRunning: "Running", done: "Done" };

/** A card of parallel checks: each row spins until done, then shows a tick and its duration. */
export function SpinnerChecklist({
  title,
  checks,
  autoPlay = false,
  runningLabel,
  rerunLabel,
  onRerun,
  onComplete,
  labels,
  className,
  ...rest
}: SpinnerChecklistProps) {
  const t = { ...defaultLabels, ...labels };
  const [run, setRun] = useState(0);
  const [played, setPlayed] = useState<Record<string, boolean>>({});
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!autoPlay) return;
    setPlayed({});
    const timers = checks.map((c) =>
      window.setTimeout(() => setPlayed((p) => ({ ...p, [c.id]: true })), c.completeAt ?? 0),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, run]);

  const isDone = (c: SpinnerCheck) => (autoPlay ? !!played[c.id] : !!c.done);
  const doneCount = checks.filter(isDone).length;
  const allDone = doneCount === checks.length;

  useEffect(() => {
    if (allDone) onCompleteRef.current?.();
  }, [allDone]);

  return (
    <section
      {...rest}
      aria-busy={!allDone}
      className={cn("w-[22.5rem] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card", className)}
    >
      <header className="flex h-12 items-center justify-between pl-4 pr-2.5">
        <h3 className="flex items-baseline gap-2 text-[0.8125rem] font-medium text-fg">
          {title}
          <span className="text-xs font-normal tabular-nums tracking-wide text-subtle" aria-live="polite">
            {doneCount}/{checks.length}
          </span>
        </h3>
        <button
          type="button"
          disabled={!allDone}
          onClick={() => {
            onRerun?.();
            if (autoPlay) setRun((r) => r + 1);
          }}
          className={cn(
            "inline-flex h-7 items-center gap-2 rounded-md border border-line px-2.5 text-[0.8125rem] font-medium",
            "transition-[background-color,color,transform] duration-150 ease-out-quint",
            allDone
              ? "bg-surface text-fg hover:bg-raised active:scale-[0.97]"
              : "pointer-events-none bg-raised/70 text-muted",
          )}
        >
          {allDone ? <RotateCw className="size-3 stroke-2 text-fg-soft" /> : <Spinner size={12} label="" />}
          {allDone ? (rerunLabel ?? t.rerun) : (runningLabel ?? t.running)}
        </button>
      </header>
      <ul>
        {checks.map((c) => {
          const done = isDone(c);
          return (
            <li key={c.id} className="flex h-10 items-center gap-2.5 border-t border-line px-4 text-[0.8125rem] text-fg">
              <span className="relative flex size-4 items-center justify-center">
                <span
                  className={cn(
                    "absolute inset-0 flex items-center justify-center transition-[opacity,scale] duration-200 ease-out-quint",
                    done ? "scale-50 opacity-0" : "scale-100 opacity-100",
                  )}
                >
                  {done ? null : <Spinner size={12} label={t.checkRunning} />}
                </span>
                <span
                  className={cn(
                    "absolute inset-0 flex items-center justify-center transition-[opacity,scale] duration-200 ease-out-quint",
                    done ? "scale-100 opacity-100" : "scale-50 opacity-0",
                  )}
                >
                  {done ? <Check aria-label={t.done} className="size-3.5 stroke-2 text-muted" /> : null}
                </span>
              </span>
              <span className="min-w-0 flex-1 truncate">{c.label}</span>
              {done && c.duration ? (
                <span className="animate-fade-in text-xs tabular-nums tracking-wide text-subtle">{c.duration}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
