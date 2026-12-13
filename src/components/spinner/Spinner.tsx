import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode, type SVGAttributes } from "react";
import { Check, RotateCw } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SpinnerProps extends Omit<SVGAttributes<SVGSVGElement>, "children"> {
  /** Diameter in px. The recording shows 12, 14, 16 and 20. */
  size?: number;
  /** Accessible label announced to screen readers. Pass `""` when a visible label sits next to it. */
  label?: string;
}

/** Indeterminate progress ring: a quiet track with a quarter arc that rotates. */
export function Spinner({ size = 16, label = "Loading", className, style, ...props }: SpinnerProps) {
  const stroke = ((size >= 20 ? 2 : 1.5) * 16) / size;
  const r = 6;
  const c = 2 * Math.PI * r;
  return (
    <svg
      role={label ? "status" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      className={cn("shrink-0 animate-[spin_0.8s_linear_infinite] text-muted motion-reduce:animate-none", className)}
      style={style}
      {...props}
    >
      <circle cx={8} cy={8} r={r} stroke="currentColor" strokeOpacity={0.22} strokeWidth={stroke} />
      <circle
        cx={8}
        cy={8}
        r={r}
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${c * 0.27} ${c}`}
      />
    </svg>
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
  /** Appended to the row label for the accessible name of a running row ("Unit tests running"). */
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

const defaultLabels: SpinnerChecklistLabels = { running: "Running", rerun: "Re-run", checkRunning: "running", done: "Passed" };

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

  const titleId = useId();
  return (
    <section
      aria-label={typeof title === "string" ? title : undefined}
      aria-labelledby={typeof title === "string" ? undefined : titleId}
      {...rest}
      aria-busy={!allDone}
      className={cn("w-[22.5rem] max-w-full overflow-hidden rounded-[10px] bg-sunken", className)}
      style={{ boxShadow: "0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.4)", ...rest.style }}
    >
      <header className="flex h-12 items-center justify-between pl-4 pr-2.5 shadow-[inset_0_-0.5px_0_rgb(255_255_255/0.08)]">
        <h3 className="flex items-baseline gap-2 text-[0.8125rem] font-medium text-[#e8e8e8]">
          <b id={titleId} className="font-medium leading-4">{title}</b>
          <span className="text-xs font-normal leading-[15px] tabular-nums text-[#808081]" aria-live="polite">
            {doneCount}/{checks.length}
          </span>
        </h3>
        <button
          type="button"
          aria-disabled={!allDone}
          onClick={() => {
            if (!allDone) return;
            onRerun?.();
            if (autoPlay) setRun((r) => r + 1);
          }}
          style={{ boxShadow: "0 0 0 0.5px rgba(255,255,255,0.12)" }}
          className={cn(
            "inline-flex h-7 items-center gap-2 rounded-[6px] pl-2 pr-[11px] text-[0.8125rem] font-medium",
            "transition-[background-color,color,transform]",
            allDone
              ? "bg-surface text-fg hover:bg-raised active:scale-[0.97]"
              : "cursor-default bg-[#222224] text-[#808081]",
          )}
        >
          {allDone ? <RotateCw className="size-3.5 stroke-2 text-fg-soft" /> : <Spinner size={14} label="" className="text-[#919191]" />}
          {allDone ? (rerunLabel ?? t.rerun) : (runningLabel ?? t.running)}
        </button>
      </header>
      <ul className="py-1">
        {checks.map((c, i) => {
          const done = isDone(c);
          const name = typeof c.label === "string" ? `${c.label} ${t.checkRunning}` : t.checkRunning;
          return (
            <li
              key={c.id}
              className={cn(
                "flex h-10 items-center gap-2.5 px-4 text-[0.8125rem] text-[#e8e8e8]",
                i > 0 && "shadow-[inset_0_0.5px_0_rgb(255_255_255/0.08)]",
              )}
            >
              <span className="flex size-4 shrink-0 items-center justify-center">
                {done ? (
                  <Check
                    role="img"
                    aria-label={t.done}
                    className="size-3.5 animate-[ui-in_0.24s_cubic-bezier(0.22,1,0.36,1)_both] stroke-2 text-[#8a8a8b] [--in-y:0px]"
                  />
                ) : (
                  <Spinner size={14} label={name} className="text-[#8a8a8b]" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{c.label}</span>
              {done && c.duration ? <span className="text-xs tabular-nums text-[#646465]">{c.duration}</span> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
