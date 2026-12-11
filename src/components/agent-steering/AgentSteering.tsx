import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Check, CircleDashed, CornerDownLeft, CornerDownRight, Pause, Play, X, Zap } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SteeringStep {
  id: string;
  title: string;
  /** Title to show instead when the step starts with a steering note attached. */
  revisedTitle?: string;
  /** Seconds the step takes. */
  duration: number;
}

export type SteeringMode = "next-step" | "interrupt";

/** A scripted input, used to self-play the component. */
export type SteeringScriptAction =
  | { at: number; type: "type"; text: string; charsPerSecond?: number }
  | { at: number; type: "send"; mode: SteeringMode };

export interface AgentSteeringProps {
  /** Task name. */
  title: string;
  /** Model label. */
  model?: string;
  /** Icon before the title. */
  icon?: ReactNode;
  steps: SteeringStep[];
  /** Index of the step running at mount. */
  initialStep?: number;
  /** Seconds the current step has already been running at mount. */
  initialStepElapsed?: number;
  /** Seconds the whole run has taken at mount. */
  initialElapsed?: number;
  /** Advance the run automatically. */
  autoPlay?: boolean;
  /** Timed typing / sending that drives the input without a user. */
  script?: SteeringScriptAction[];
  placeholder?: string;
  /** Called when the user sends a message. `next-step` queues it; `interrupt` applies it to the running step. */
  onSteer?: (message: string, mode: SteeringMode) => void;
  onPauseChange?: (paused: boolean) => void;
  onComplete?: () => void;
  className?: string;
}

interface Sim {
  index: number;
  stepElapsed: number;
  total: number;
  spent: Record<string, number>;
  notes: Record<string, string[]>;
}

const fmt = (s: number) => {
  const t = Math.floor(s);
  return t < 60 ? `${t}s` : `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, "0")}s`;
};
const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="flex h-[1.0625rem] min-w-[1.0625rem] items-center justify-center rounded-[0.3125rem] border border-line bg-[#232325] px-[0.25rem] font-sans text-[0.65625rem] font-medium text-muted">
    {children}
  </kbd>
);

/** Steer a running agent: queue guidance for its next step or interrupt the current one, and see when it lands. */
export function AgentSteering({
  title,
  model,
  icon,
  steps,
  initialStep = 0,
  initialStepElapsed = 0,
  initialElapsed = 0,
  autoPlay = true,
  script,
  placeholder = "Steer the agent...",
  onSteer,
  onPauseChange,
  onComplete,
  className,
}: AgentSteeringProps) {
  const inputId = useId();
  const [sim, setSim] = useState<Sim>(() => ({
    index: initialStep,
    stepElapsed: initialStepElapsed,
    total: initialElapsed,
    spent: Object.fromEntries(steps.slice(0, initialStep).map((s) => [s.id, s.duration])),
    notes: {},
  }));
  const [queue, setQueue] = useState<{ id: number; text: string }[]>([]);
  const [paused, setPaused] = useState(false);
  const [value, setValue] = useState("");
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const valueRef = useRef(value);
  valueRef.current = value;
  const seq = useRef(0);
  const done = sim.index >= steps.length;

  useEffect(() => {
    if (!autoPlay || paused || done) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setSim((s) => {
        const step = steps[s.index];
        if (!step) return s;
        const stepElapsed = s.stepElapsed + dt;
        if (stepElapsed < step.duration) return { ...s, stepElapsed, total: s.total + dt };
        const next = steps[s.index + 1];
        const pending = queueRef.current;
        const notes = next && pending.length ? { ...s.notes, [next.id]: [...(s.notes[next.id] ?? []), ...pending.map((q) => q.text)] } : s.notes;
        if (next && pending.length) window.setTimeout(() => setQueue([]), 0);
        return { index: s.index + 1, stepElapsed: 0, total: s.total + dt, spent: { ...s.spent, [step.id]: step.duration }, notes };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [autoPlay, paused, done, steps]);

  const completed = useRef(false);
  useEffect(() => {
    if (done && !completed.current) {
      completed.current = true;
      onComplete?.();
    }
  }, [done, onComplete]);

  const send = (mode: SteeringMode, text = valueRef.current) => {
    const message = text.trim();
    if (!message || done) return;
    if (mode === "interrupt") interrupt(message);
    else setQueue((q) => [...q, { id: seq.current++, text: message }]);
    setValue("");
    onSteer?.(message, mode);
  };
  const interrupt = (message: string) =>
    setSim((s) => {
      const step = steps[s.index];
      return step ? { ...s, stepElapsed: 0, notes: { ...s.notes, [step.id]: [...(s.notes[step.id] ?? []), message] } } : s;
    });

  // Scripted self-play.
  useEffect(() => {
    if (!script?.length) return;
    const timers: number[] = [];
    script.forEach((a) => {
      if (a.type === "send") timers.push(window.setTimeout(() => send(a.mode), a.at * 1000));
      else
        [...a.text].forEach((_, i) =>
          timers.push(window.setTimeout(() => setValue(a.text.slice(0, i + 1)), (a.at + i / (a.charsPerSecond ?? 24)) * 1000)),
        );
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script]);

  return (
    <section aria-label={title} className={cn("w-[28.75rem] max-w-full rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card", className)}>
      <header className="flex h-[4.125rem] items-center gap-[0.4375rem] border-b border-line pl-[1.0625rem] pr-[0.8125rem]">
        {icon && <span className="flex size-[0.9375rem] shrink-0 items-center justify-center text-[#4ea1f3]">{icon}</span>}
        <div className="min-w-0 flex-1 pl-[0.3125rem]">
          <h3 className="truncate text-[0.875rem] font-medium leading-[1.1875rem] text-fg">{title}</h3>
          <p className="truncate text-[0.8125rem] leading-[1.1875rem] text-muted">
            {model && (
              <>
                {model} <span className="mx-[0.3125rem] text-faint">·</span>
              </>
            )}
            Step {Math.min(sim.index + 1, steps.length)} of {steps.length}
          </p>
        </div>
        <span role="status" className="flex items-center gap-[0.4375rem] whitespace-nowrap text-[0.8125rem] tabular-nums text-fg-soft">
          <span className={cn("relative size-[0.4375rem] rounded-full", done ? "bg-[#4ec98a]" : paused ? "bg-[#f0a955]" : "bg-[#4ea1f3]")}>
            {!done && !paused && <span className="absolute -inset-[0.1875rem] animate-pulse-soft rounded-full bg-[#4ea1f3]/35" />}
          </span>
          {done ? "Done" : paused ? "Paused" : "Running"} · {fmt(sim.total)}
        </span>
        <button
          type="button"
          aria-label={paused ? "Resume" : "Pause"}
          aria-pressed={paused}
          disabled={done}
          onClick={() => {
            setPaused(!paused);
            onPauseChange?.(!paused);
          }}
          className="ml-[-0.125rem] flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-[#19191b] text-fg-soft shadow-card transition-colors hover:bg-raised hover:text-fg active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40"
        >
          {paused ? <Play className="size-[0.6875rem] fill-current" /> : <Pause className="size-[0.75rem] fill-current" strokeWidth={0} />}
        </button>
      </header>

      <ol className="pl-4 pr-[0.875rem] pb-[0.6875rem] pt-[0.53125rem]">
        {steps.map((s, i) => {
          const state = i < sim.index ? "done" : i === sim.index ? "running" : "pending";
          const notes = sim.notes[s.id];
          const label = notes?.length && s.revisedTitle ? s.revisedTitle : s.title;
          return (
            <li key={s.id} className="relative" aria-current={state === "running" ? "step" : undefined}>
              {i < steps.length - 1 && <span aria-hidden className="absolute bottom-[-0.5rem] left-[0.40625rem] top-[1.5625rem] w-px bg-line-strong" />}
              <div className="flex h-[2.0625rem] items-center gap-[0.4375rem]">
                <span className="flex size-[0.875rem] shrink-0 items-center justify-center">
                  {state === "done" ? (
                    <span className="flex size-[0.875rem] animate-pop-in items-center justify-center rounded-full bg-[#4ea1f3]">
                      <Check className="size-[0.5625rem] text-[#10233b]" strokeWidth={3.5} aria-label="Done" />
                    </span>
                  ) : state === "running" ? (
                    <span className={cn("size-[0.8125rem] rounded-full border-[1.75px] border-[#2a3a55] border-r-[#4ea1f3]", !paused && "animate-spin")} role="img" aria-label="Running" />
                  ) : (
                    <CircleDashed className="size-[0.875rem] text-faint" strokeWidth={1.75} aria-label="Pending" />
                  )}
                </span>
                <span
                  key={label}
                  className={cn(
                    "min-w-0 flex-1 truncate pl-[0.3125rem] text-[0.875rem]",
                    state === "done" && "text-fg-soft",
                    state === "pending" && "text-subtle",
                    state === "running" &&
                      (paused
                        ? "font-medium text-fg"
                        : "animate-shimmer bg-[linear-gradient(90deg,#ececee_35%,#77777c_50%,#ececee_65%)] bg-[length:200%_100%] bg-clip-text font-medium text-transparent [animation-duration:2.2s]"),
                  )}
                >
                  {label}
                </span>
                {state !== "pending" && (
                  <span className="text-[0.8125rem] tabular-nums text-subtle">{(state === "done" ? (sim.spent[s.id] ?? s.duration) : sim.stepElapsed).toFixed(1)}s</span>
                )}
              </div>
              {notes?.map((n, k) => (
                <p
                  key={k}
                  className="mb-[-1.5px] ml-[1.5rem] mr-[0.125rem] mt-[0.6875rem] flex h-[1.625rem] animate-slide-up items-center gap-[0.5625rem] rounded-md border border-[#2c4f85] bg-[#1a2536] pl-[0.5rem] pr-2 text-[0.8125rem] text-fg"
                >
                  <CornerDownRight className="size-[0.6875rem] shrink-0 text-muted" strokeWidth={2} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{n}</span>
                  <span className="flex shrink-0 items-center gap-[0.3125rem] font-medium text-[#4ea1f3]">
                    <Check className="size-[0.625rem]" strokeWidth={3} aria-hidden />
                    Picked up
                  </span>
                </p>
              ))}
            </li>
          );
        })}
      </ol>

      <div className="border-t border-line px-[0.9375rem] pb-[0.8125rem] pt-3">
        {queue.length > 0 && (
          <div className="mb-4 animate-slide-up" aria-live="polite">
            <p className="flex items-center gap-[0.4375rem] text-[0.65625rem] font-medium uppercase tracking-[0.06em] text-muted">
              Queued for the next step
              <span className="rounded-[0.25rem] bg-[#29292c] px-[0.3125rem] text-[0.65625rem] leading-[0.9375rem] tabular-nums text-fg-soft">{queue.length}</span>
            </p>
            <ul className="mt-[0.5625rem]">
              {queue.map((q) => (
                <li key={q.id} className="flex h-[1.875rem] items-center gap-1">
                  <span aria-hidden className="h-[0.9375rem] w-[0.125rem] shrink-0 rounded-full bg-[#4ea1f3]" />
                  <span className="min-w-0 flex-1 truncate pl-[0.4375rem] text-[0.84375rem] text-fg">{q.text}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setQueue((list) => list.filter((x) => x.id !== q.id));
                      interrupt(q.text);
                      onSteer?.(q.text, "interrupt");
                    }}
                    className="flex h-6 items-center gap-[0.3125rem] rounded-md px-[0.4375rem] text-[0.8125rem] text-fg-soft transition-colors hover:bg-raised hover:text-fg"
                  >
                    <Zap className="size-[0.625rem] fill-current" strokeWidth={0} aria-hidden />
                    Now
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove “${q.text}”`}
                    onClick={() => setQueue((list) => list.filter((x) => x.id !== q.id))}
                    className="flex size-6 items-center justify-center rounded-md text-subtle transition-colors hover:bg-raised hover:text-fg"
                  >
                    <X className="size-[0.6875rem]" strokeWidth={2} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send("next-step");
          }}
          className="flex h-[2.5625rem] items-center rounded-[0.625rem] bg-[#262628] pl-[0.6875rem] pr-[0.28125rem] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.04)] transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)]"
        >
          <label htmlFor={inputId} className="sr-only">
            Steer the agent
          </label>
          <input
            id={inputId}
            value={value}
            disabled={done}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                send("interrupt");
              }
            }}
            placeholder={placeholder}
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-subtle disabled:opacity-50"
          />
          <button
            type="submit"
            aria-label="Send for the next step"
            disabled={!value.trim() || done}
            className="flex size-[1.875rem] shrink-0 items-center justify-center rounded-[0.4375rem] bg-solid text-solid-fg shadow-button transition-[background-color,color,transform] duration-150 hover:bg-solid-hover active:scale-[0.95] disabled:bg-[#3a3a3d] disabled:text-[#1f1f21] disabled:shadow-none"
          >
            <ArrowUp className="size-[0.875rem]" strokeWidth={2.25} />
          </button>
        </form>
        <p className="mt-[0.5625rem] flex items-center gap-[0.25rem] text-[0.8125rem] text-muted">
          <Kbd><CornerDownLeft className="size-[0.5rem]" strokeWidth={2.5} aria-label="Enter" /></Kbd>
          <span className="mr-[0.6875rem]">next step</span>
          <Kbd>Ctrl</Kbd>
          <Kbd><CornerDownLeft className="size-[0.5rem]" strokeWidth={2.5} aria-label="Enter" /></Kbd>
          <span>interrupt now</span>
        </p>
      </div>
    </section>
  );
}
