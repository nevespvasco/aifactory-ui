import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUp, Check, Circle, CircleCheck, CornerDownRight, Pause, Play, X, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  { at: number; type: "type"; text: string; charsPerSecond?: number } | { at: number; type: "send"; mode: SteeringMode };

/** A note waiting for the next step. */
export interface SteeringQueueItem {
  id: number;
  text: string;
}

/** Every UI text of the component, so it can be translated. Entries with values are functions. */
export interface AgentSteeringLabels {
  /** Header progress, e.g. "Step 2 of 5". */
  stepOf: (step: number, total: number) => string;
  /** Run status words in the header. */
  status: { done: string; paused: string; running: string };
  /** Header elapsed time of the whole run, e.g. "2m 06s". `seconds` is the run time so far. */
  elapsed: (seconds: number) => string;
  /** Time shown beside a step, e.g. "1.4s". */
  stepTime: (seconds: number) => string;
  /** Accessible names of the pause button. */
  pause: string;
  resume: string;
  /** Accessible names of the step state icons. */
  stepStates: { done: string; running: string; pending: string };
  /** Badge on a note once the step picked it up. */
  pickedUp: string;
  /** Accessible name of the step list. */
  plan: string;
  /** Heading above the queued notes. */
  queued: string;
  /** Button that applies a queued note to the running step. */
  now: string;
  /** Accessible name of the remove button of a queued note. */
  remove: (text: string) => string;
  /** Accessible name of the input. */
  inputLabel: string;
  /** Accessible name of the send button. */
  send: string;
  /** Enter key cap in the hint. */
  enter: string;
  /** Hint beside Enter. */
  hintNext: string;
  /** Hint beside Ctrl + Enter. */
  hintInterrupt: string;
  /** Key cap for the interrupt modifier. */
  ctrl: string;
}

export interface AgentSteeringProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "placeholder"> {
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
  /** Play the entrance: the steps start pending, the finished ones tick over first, the running one starts 200 ms later. */
  intro?: boolean;
  /** Timed typing / sending that drives the input without a user. Scripted sends never call `onSteer`. */
  script?: SteeringScriptAction[];
  placeholder?: string;
  /** Called when the user sends a message. `next-step` queues it; `interrupt` applies it to the running step. */
  onSteer?: (message: string, mode: SteeringMode) => void;
  /** Controlled paused state. */
  paused?: boolean;
  /** Initial paused state when uncontrolled. */
  defaultPaused?: boolean;
  /** Called when the run is paused or resumed. */
  onPausedChange?: (paused: boolean) => void;
  /** @deprecated Use `onPausedChange`. */
  onPauseChange?: (paused: boolean) => void;
  onComplete?: () => void;
  /** Controlled notes queued for the next step. */
  queue?: SteeringQueueItem[];
  /** Initial queue when uncontrolled. */
  defaultQueue?: SteeringQueueItem[];
  /** Called with the next queue whenever a note is added, removed or handed to the next step. */
  onQueueChange?: (queue: SteeringQueueItem[]) => void;
  /** Called when the user removes a queued note. */
  onQueueRemove?: (id: number, item: SteeringQueueItem) => void;
  /** Controlled input text. */
  message?: string;
  /** Initial input text when uncontrolled. */
  defaultMessage?: string;
  /** Called with the input text as it changes. */
  onMessageChange?: (message: string) => void;
  /** Override any UI text. */
  labels?: Partial<AgentSteeringLabels>;
}

const defaultLabels: AgentSteeringLabels = {
  stepOf: (n, total) => `Step ${n} of ${total}`,
  status: { done: "Done", paused: "Paused", running: "Running" },
  elapsed: (s) => fmt(s),
  stepTime: (s) => `${s.toFixed(1)}s`,
  pause: "Pause the run",
  resume: "Resume the run",
  stepStates: { done: "Done", running: "Running", pending: "Pending" },
  pickedUp: "Picked up",
  plan: "Plan",
  queued: "Queued for the next step",
  now: "Now",
  remove: (text) => `Remove “${text}”`,
  inputLabel: "Steer the agent",
  send: "Queue for the next step",
  enter: "↵",
  hintNext: "next step",
  hintInterrupt: "interrupt now",
  ctrl: "⌘",
};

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
  <kbd className="flex h-3.5 min-w-[11px] items-center justify-center rounded-[4.5px] bg-card px-px font-sans text-[11px] text-fg-soft ring-card">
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
  intro = false,
  script,
  placeholder = "Steer the agent...",
  onSteer,
  paused: pausedProp,
  defaultPaused = false,
  onPausedChange,
  onPauseChange,
  onComplete,
  queue: queueProp,
  defaultQueue,
  onQueueChange,
  onQueueRemove,
  message: messageProp,
  defaultMessage = "",
  onMessageChange,
  labels: labelOverrides,
  className,
  ...props
}: AgentSteeringProps) {
  const text = {
    ...defaultLabels,
    ...labelOverrides,
    status: { ...defaultLabels.status, ...labelOverrides?.status },
    stepStates: { ...defaultLabels.stepStates, ...labelOverrides?.stepStates },
  };
  const inputId = useId();
  const [sim, setSim] = useState<Sim>(() => ({
    index: initialStep,
    stepElapsed: initialStepElapsed,
    total: initialElapsed,
    spent: Object.fromEntries(steps.slice(0, initialStep).map((s) => [s.id, s.duration])),
    notes: {},
  }));
  const [queue, setQueue] = useControllableState<SteeringQueueItem[]>({
    value: queueProp,
    defaultValue: defaultQueue ?? [],
    onChange: onQueueChange,
  });
  const [paused, setPaused] = useControllableState({
    value: pausedProp,
    defaultValue: defaultPaused,
    onChange: (next) => {
      onPausedChange?.(next);
      onPauseChange?.(next);
    },
  });
  const [value, setValue] = useControllableState({
    value: messageProp,
    defaultValue: defaultMessage,
    onChange: onMessageChange,
  });
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const valueRef = useRef(value);
  valueRef.current = value;
  const seq = useRef(Math.max(-1, ...(defaultQueue ?? queueProp ?? []).map((q) => q.id)) + 1);
  const done = sim.index >= steps.length;
  // api-audit-ignore mirror-state `phase` is the entrance clock (an animation phase); `intro` only picks its first frame.
  const [phase, setPhase] = useState(intro ? 0 : 2);
  useEffect(() => {
    if (!intro) return;
    const frame = requestAnimationFrame(() => setPhase(1));
    const timer = window.setTimeout(() => setPhase(2), 200);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [intro]);

  useEffect(() => {
    if (!autoPlay || paused || done || phase < 2) return;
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
        const notes =
          next && pending.length
            ? {
                ...s.notes,
                [next.id]: [...(s.notes[next.id] ?? []), ...pending.map((q) => q.text)],
              }
            : s.notes;
        if (next && pending.length) window.setTimeout(() => setQueue([]), 0);
        return {
          index: s.index + 1,
          stepElapsed: 0,
          total: s.total + dt,
          spent: { ...s.spent, [step.id]: step.duration },
          notes,
        };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [autoPlay, paused, done, steps, phase]);

  const completed = useRef(false);
  useEffect(() => {
    if (done && !completed.current) {
      completed.current = true;
      onComplete?.();
    }
  }, [done, onComplete]);

  const send = (mode: SteeringMode, scripted = false) => {
    const message = valueRef.current.trim();
    if (!message || done) return;
    if (mode === "interrupt") interrupt(message);
    else setQueue((q) => [...q, { id: seq.current++, text: message }]);
    setValue("");
    if (!scripted) onSteer?.(message, mode);
  };
  const interrupt = (message: string) =>
    setSim((s) => {
      const step = steps[s.index];
      return step
        ? {
            ...s,
            stepElapsed: 0,
            notes: {
              ...s.notes,
              [step.id]: [...(s.notes[step.id] ?? []), message],
            },
          }
        : s;
    });

  // Scripted self-play. The user focusing the input takes over: the rest of the script is dropped and so is the text it typed.
  const scriptTimers = useRef<number[]>([]);
  const scriptTyped = useRef(false);
  const takeOver = () => {
    if (!scriptTimers.current.length) return;
    scriptTimers.current.forEach((t) => window.clearTimeout(t));
    scriptTimers.current = [];
    if (scriptTyped.current) {
      scriptTyped.current = false;
      setValue("");
    }
  };
  useEffect(() => {
    if (!script?.length) return;
    const timers: number[] = [];
    scriptTimers.current = timers;
    script.forEach((a) => {
      if (a.type === "send")
        timers.push(
          window.setTimeout(() => {
            scriptTyped.current = false;
            send(a.mode, true);
          }, a.at * 1000),
        );
      else
        [...a.text].forEach((_, i) =>
          timers.push(
            window.setTimeout(() => {
              scriptTyped.current = true;
              setValue(a.text.slice(0, i + 1));
            }, (a.at + i / (a.charsPerSecond ?? 24)) * 1000),
          ),
        );
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script]);

  const iconTone = paused ? "text-[#e6c24d]" : "text-[#4fb0fe]";
  const empty = !value.trim() || done;

  return (
    <section {...props} aria-labelledby={`${inputId}-title`} className={cn("w-[28.75rem] max-w-full rounded-[11px] bg-card ring-card", className)}>
      <style href="ui-steering-pop" precedence="default">
        {"@keyframes ui-steering-pop{0%{opacity:1;transform:none}55%{opacity:0.6;transform:scale(1.15)}to{opacity:1;transform:scale(1)}}"}
      </style>
      <header className="flex h-[66px] items-center pl-4 pr-[13px]">
        {icon && <span className={cn("mr-3 flex size-[15.5px] shrink-0 items-center justify-center", iconTone)}>{icon}</span>}
        <div className="min-w-0 flex-1">
          <h3 id={`${inputId}-title`} className="truncate text-[14.3px] font-medium leading-[17px] text-white">
            {title}
          </h3>
          <p className="mt-[3px] flex items-center gap-[7px] whitespace-nowrap text-[13.2px] leading-4 text-subtle">
            {model && (
              <>
                <span>{model}</span>
                <span className="text-white/[0.28]">·</span>
              </>
            )}
            <span className="tabular-nums">{text.stepOf(Math.min(sim.index + 1, steps.length), steps.length)}</span>
          </p>
        </div>
        <span role="status" className="relative mr-[11px] ml-5 whitespace-nowrap text-[13.2px] leading-4 tabular-nums text-fg-soft">
          <span
            aria-hidden
            className={cn(
              "absolute -left-[14.5px] top-[5.5px] size-[6.5px] rounded-[55px]",
              done ? "bg-[#4ec98a]" : paused ? "bg-[#e6c24d]" : "bg-[#4fb0fe] light:bg-[#3c85e9]",
            )}
          />
          {paused && !done ? text.status.paused : `${done ? text.status.done : text.status.running} · ${text.elapsed(sim.total)}`}
        </span>
        <button
          type="button"
          aria-label={paused ? text.resume : text.pause}
          aria-pressed={paused}
          disabled={done}
          onClick={() => setPaused(!paused)}
          className="flex size-[31px] shrink-0 items-center justify-center rounded-[6.5px] bg-card text-white/50 ring-card transition-colors duration-[160ms] hover:bg-white/[0.04] hover:text-white/90 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40"
        >
          {paused ? <Play className="size-[17.5px]" strokeWidth={2} /> : <Pause className="size-[17.5px]" strokeWidth={2} />}
        </button>
      </header>

      <ol aria-label={text.plan} className="border-t border-white/[0.08] px-[15.5px] pb-[13px] pt-[11px]">
        {steps.map((s, i) => {
          const state = i < sim.index && phase >= 1 ? "done" : i === sim.index && phase >= 2 ? "running" : "pending";
          const notes = sim.notes[s.id];
          const label = notes?.length && s.revisedTitle ? s.revisedTitle : s.title;
          return (
            <li key={s.id} aria-label={`${text.stepStates[state]}: ${label}`} aria-current={state === "running" ? "step" : undefined}>
              <div className="flex h-[33px] items-center gap-[11px]">
                <span
                  className={cn(
                    "flex size-[17.5px] shrink-0 items-center justify-center",
                    state === "pending" ? "text-white/[0.28]" : "text-[#4fb0fe]",
                    state === "done" && "animate-[ui-steering-pop_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  )}
                >
                  {state === "done" ? (
                    <CircleCheck className="size-[17.5px] text-[#4fb0fe]" strokeWidth={1.75} aria-hidden />
                  ) : state === "running" ? (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden
                      className={cn("size-[19.5px] shrink-0 text-[#4fb0fe]", !paused && "animate-spin [animation-duration:0.9s]")}
                    >
                      <circle cx="12" cy="12" r="9" stroke="currentColor" opacity="0.25" />
                      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" />
                    </svg>
                  ) : (
                    <Circle className="size-[17.5px] text-white/[0.28]" strokeWidth={1.75} aria-hidden />
                  )}
                </span>
                <span
                  key={label}
                  className={cn(
                    "min-w-0 flex-1 truncate text-[14.3px] leading-[17px] transition-colors duration-[240ms] ease-[ease]",
                    state === "done" && "text-fg-soft",
                    state === "pending" && "text-subtle",
                    state === "running" &&
                      (paused
                        ? "font-medium text-white"
                        : "animate-shimmer bg-[linear-gradient(90deg,#ececee_35%,#77777c_50%,#ececee_65%)] bg-[length:200%_100%] bg-clip-text font-medium text-transparent [animation-duration:2.2s]"),
                  )}
                >
                  {label}
                </span>
                {state !== "pending" && (
                  <span className="text-[13.2px] leading-4 tabular-nums text-white/[0.28]">
                    {text.stepTime(state === "done" ? (sim.spent[s.id] ?? s.duration) : sim.stepElapsed)}
                  </span>
                )}
              </div>
              {notes?.map((n, k) => (
                <p
                  key={k}
                  className="mb-1 ml-7 mr-0.5 flex h-[1.625rem] animate-slide-up items-center gap-[0.5625rem] rounded-md border border-[#2c4f85] bg-[#1a2536] pl-2 pr-2 text-[0.8125rem] text-fg"
                >
                  <CornerDownRight className="size-[0.6875rem] shrink-0 text-muted" strokeWidth={2} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{n}</span>
                  <span className="flex shrink-0 items-center gap-[0.3125rem] font-medium text-[#4fb0fe]">
                    <Check className="size-[0.625rem]" strokeWidth={3} aria-hidden />
                    {text.pickedUp}
                  </span>
                </p>
              ))}
            </li>
          );
        })}
      </ol>

      <div className="border-t border-white/[0.08] pb-[11.5px] pl-[15.5px] pr-[13px] pt-[11px]">
        {queue.length > 0 && (
          <div className="mb-4 animate-slide-up" aria-live="polite">
            <p className="flex items-center gap-[0.4375rem] text-[0.65625rem] font-medium uppercase tracking-[0.06em] text-muted">
              {text.queued}
              <span className="rounded-[0.25rem] bg-fill px-[0.3125rem] text-[0.65625rem] leading-[0.9375rem] tabular-nums text-fg-soft">
                {queue.length}
              </span>
            </p>
            <ul className="mt-[0.5625rem]">
              {queue.map((q) => (
                <li key={q.id} className="flex h-[1.875rem] items-center gap-1">
                  <span aria-hidden className="h-[0.9375rem] w-[0.125rem] shrink-0 rounded-full bg-[#4fb0fe]" />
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
                    {text.now}
                  </button>
                  <button
                    type="button"
                    aria-label={text.remove(q.text)}
                    onClick={() => {
                      setQueue((list) => list.filter((x) => x.id !== q.id));
                      onQueueRemove?.(q.id, q);
                    }}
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
          className="flex h-[39.5px] items-center rounded-[9px] bg-white/[0.04] pl-[11px] pr-[4.5px] ring-inset-soft transition-[background-color,box-shadow] duration-[160ms] ease-[ease] has-[:focus-visible]:bg-card has-[:focus-visible]:[box-shadow:var(--ring-inset)]"
        >
          <textarea
            id={inputId}
            aria-label={text.inputLabel}
            rows={1}
            value={value}
            disabled={done}
            onFocus={takeOver}
            onChange={(e) => {
              scriptTyped.current = false;
              setValue(e.target.value.replace(/\n/g, ""));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(e.ctrlKey || e.metaKey ? "interrupt" : "next-step");
              }
            }}
            placeholder={placeholder}
            autoComplete="off"
            className="mr-[8.5px] h-[22px] min-w-0 flex-1 resize-none bg-transparent p-0 text-[14.3px] leading-[22px] text-white outline-none placeholder:text-subtle disabled:opacity-50"
          />
          <button
            type="submit"
            aria-label={text.send}
            aria-disabled={empty}
            tabIndex={empty ? -1 : 0}
            onClick={(e) => empty && e.preventDefault()}
            className={cn(
              "flex size-[31px] shrink-0 items-center justify-center rounded-[6.5px] bg-white/[0.92] light:bg-black/[0.882] text-[#141416] transition-opacity duration-[160ms] ease-[ease]",
              empty ? "opacity-[0.18]" : "opacity-100 active:scale-[0.95]",
            )}
          >
            <ArrowUp className="size-[17.5px]" strokeWidth={2} />
          </button>
        </form>
        <p className="mt-2.5 flex items-center gap-4 pl-0.5 text-[13.2px] leading-4 text-subtle">
          <span className="flex items-center gap-1.5">
            <Kbd>{text.enter}</Kbd>
            {text.hintNext}
          </span>
          <span className="flex items-center gap-[6.5px]">
            <span className="flex items-center gap-[10px]">
              <Kbd>{text.ctrl}</Kbd>
              <Kbd>{text.enter}</Kbd>
            </span>
            {text.hintInterrupt}
          </span>
        </p>
      </div>
    </section>
  );
}
