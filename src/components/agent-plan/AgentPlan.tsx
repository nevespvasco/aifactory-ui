import { useEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Check, Clock, List, Loader, Play, Plus } from "lucide-react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface AgentPlanStep {
  id: string;
  title: string;
  /** One-line detail under the title. */
  description?: string;
  /** Tool the step calls, shown as a mono chip. */
  tool?: string;
  /** How long the step takes when the plan runs, in seconds. */
  duration?: number;
}

/** A scripted interaction, used to self-play the component (e.g. in a product tour). */
export type AgentPlanScriptAction =
  | { at: number; type: "move"; from: number; to: number }
  | { at: number; type: "run" };

export type AgentPlanPhase = "edit" | "running" | "done";

/** Every UI text of the plan, so it can be translated. Entries that carry values are functions. */
export interface AgentPlanLabels {
  /** Header counter, e.g. "Plan · 5 steps". */
  plan: (steps: number) => ReactNode;
  /** Accessible name of the step list while editing. */
  stepsHelp: string;
  /** Accessible name of the step list once the plan runs. */
  progress: string;
  /** Accessible name of the spinner on the running step; also the footer word while running. */
  running: string;
  /** Accessible name of the check on a finished step; also the footer word once done. */
  done: string;
  /** Accessible name of a step's rename field, e.g. "Rename step 2". */
  renameStep: (position: number) => string;
  /** Duration after a step or in the footer, e.g. "1.3s". `seconds` is already rounded. */
  seconds: (seconds: string | number) => ReactNode;
  /** Footer status while the plan runs or after it, e.g. "Running · 2 of 5"; `state` is `running` or `done` above. */
  status: (state: string, current: number, total: number) => ReactNode;
  /** Button that appends a step. */
  addStep: string;
  /** Title of a step added with the button. */
  newStep: string;
  cancel: string;
  /** Button that runs the plan. */
  run: string;
}

export interface AgentPlanProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Goal the plan achieves. */
  title: string;
  /**
   * Steps shown. The plan keeps its own copy (reorder, rename, add) and reports every change through `onStepsChange`;
   * it starts over from this list whenever the array changes, so an app that stores the reported list and passes it back controls it.
   */
  steps: AgentPlanStep[];
  /** Rough duration shown top right while editing, e.g. "~2 min". */
  estimate?: string;
  /** Phase of the plan (controlled). While set, `script` does not run and the app moves the plan on in `onPhaseChange`. */
  phase?: AgentPlanPhase;
  /** Phase to start in when uncontrolled. */
  defaultPhase?: AgentPlanPhase;
  /** Called when the plan starts, finishes or is reset to editing. */
  onPhaseChange?: (phase: AgentPlanPhase) => void;
  /** Timed actions (seconds after mount) that drive the plan without user input. Only when `phase` is uncontrolled; never calls `onRun` or `onComplete`. */
  script?: AgentPlanScriptAction[];
  /** Hint in the footer while editing. */
  hint?: string;
  /** Called with the next list after a reorder, rename or added step (also for scripted moves). */
  onStepsChange?: (steps: AgentPlanStep[]) => void;
  /** Called with the steps when the user presses Run plan. */
  onRun?: (steps: AgentPlanStep[]) => void;
  onCancel?: () => void;
  /** Called when a run started by the user finishes. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentPlanLabels>;
}

const defaultLabels: AgentPlanLabels = {
  plan: (n) => (
    <>
      Plan · {n} {n === 1 ? "step" : "steps"}
    </>
  ),
  stepsHelp: "Steps. Alt plus arrow keys reorder, Enter renames.",
  progress: "Plan progress",
  running: "Running",
  done: "Done",
  renameStep: (n) => `Rename step ${n}`,
  seconds: (s) => <>{s}s</>,
  status: (state, current, total) => (
    <>
      {state} · {current} of {total}
    </>
  ),
  addStep: "Add step",
  newStep: "New step",
  cancel: "Cancel",
  run: "Run plan",
};

const ROW = 54;
const move = <T,>(list: T[], from: number, to: number) => {
  const next = list.slice();
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
};

/** A plan the user can reorder and rename before approving; once run, it becomes a live step timeline. */
export function AgentPlan({
  title,
  steps: initial,
  estimate,
  phase: phaseProp,
  defaultPhase = "edit",
  onPhaseChange,
  script,
  hint = "Drag to reorder · double-click to rename",
  onStepsChange,
  onRun,
  onCancel,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: AgentPlanProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const [steps, setSteps] = useState(initial);
  useEffect(() => setSteps(initial), [initial]);
  const [phase, setPhase] = useControllableState<AgentPlanPhase>({ value: phaseProp, defaultValue: defaultPhase, onChange: onPhaseChange });
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  // True while the current run was started by `script`: such a run is a demo and never reports `onRun` / `onComplete`.
  const scripted = useRef(false);
  const [elapsed, setElapsed] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; from: number; dy: number } | null>(null);
  const dragStart = useRef<{ y: number; id: string; from: number; active: boolean } | null>(null);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  const commit = (next: AgentPlanStep[]) => {
    setSteps(next);
    onStepsChange?.(next);
  };
  const run = (fromScript = false) => {
    if (phaseRef.current !== "edit") return;
    scripted.current = fromScript;
    setEditing(null);
    setElapsed(0);
    setPhase("running");
    if (!fromScript) onRun?.(stepsRef.current);
  };

  // Scripted self-play: only while the phase is uncontrolled.
  const scriptable = phaseProp === undefined;
  useEffect(() => {
    if (!scriptable || !script?.length) return;
    const ids = script.map((a) =>
      window.setTimeout(() => {
        if (a.type === "run") run(true);
        else commit(move(stepsRef.current, a.from, a.to));
      }, a.at * 1000),
    );
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script, scriptable]);

  const durations = steps.map((s) => s.duration ?? 1.2);
  const total = durations.reduce((a, b) => a + b, 0);
  useEffect(() => {
    if (phase !== "running") return;
    setElapsed(0);
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      if (t >= total) {
        setElapsed(total);
        setPhase("done");
        if (!scripted.current) onComplete?.();
        window.clearInterval(id);
      } else setElapsed(t);
    }, 50);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, total]);

  const t = phase === "done" ? total : elapsed;
  let acc = 0;
  const timing = durations.map((d) => {
    const begin = acc;
    acc += d;
    return { state: phase === "edit" ? "idle" : t >= acc ? "done" : t >= begin ? "running" : "pending", spent: Math.max(0, Math.min(d, t - begin)) } as const;
  });
  const current = Math.min(steps.length, timing.filter((x) => x.state === "done").length + 1);

  // Order preview while dragging.
  const target = drag ? Math.max(0, Math.min(steps.length - 1, Math.round(drag.from + drag.dy / ROW))) : -1;
  const slot = (i: number) => {
    if (!drag) return i;
    if (i === drag.from) return i;
    if (drag.from < target && i > drag.from && i <= target) return i - 1;
    if (drag.from > target && i < drag.from && i >= target) return i + 1;
    return i;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLLIElement>, id: string, from: number) => {
    if (phase !== "edit" || editing || e.button !== 0) return;
    dragStart.current = { y: e.clientY, id, from, active: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLLIElement>) => {
    const s = dragStart.current;
    if (!s) return;
    const dy = e.clientY - s.y;
    if (!s.active && Math.abs(dy) < 4) return;
    s.active = true;
    setDrag({ id: s.id, from: s.from, dy });
  };
  const onPointerUp = () => {
    const s = dragStart.current;
    dragStart.current = null;
    if (s?.active && drag && target !== drag.from) commit(move(steps, drag.from, target));
    setDrag(null);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLLIElement>, i: number) => {
    if (phase !== "edit" || editing || e.target !== e.currentTarget) return;
    const dir = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (dir && e.altKey && i + dir >= 0 && i + dir < steps.length) {
      e.preventDefault();
      commit(move(steps, i, i + dir));
    } else if (dir) {
      e.preventDefault();
      (e.currentTarget.parentElement?.children[i + dir] as HTMLElement | undefined)?.focus();
    } else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      setEditing(steps[i].id);
    }
  };

  const live = phase !== "edit";
  // Keep DOM order stable (by id) so rows animate when the order changes.
  const domOrder = steps.map((s, i) => ({ s, i })).sort((a, b) => (a.s.id < b.s.id ? -1 : 1));

  return (
    <section {...props} aria-label={title} className={cn("w-[27.5rem] max-w-full overflow-hidden rounded-xl border border-line bg-[#1c1c1e] shadow-card", className)}>
      <header className="px-4 pt-[0.875rem]">
        <div className="flex h-5 items-center gap-2 text-[0.75rem] text-muted">
          <List className="size-[0.8125rem]" strokeWidth={1.75} aria-hidden />
          <span>{text.plan(steps.length)}</span>
          {estimate && (
            <span className={cn("ml-auto flex items-center gap-[0.375rem] transition-opacity duration-300", live && "opacity-0")}>
              <Clock className="size-[0.75rem]" strokeWidth={1.75} aria-hidden />
              {estimate}
            </span>
          )}
        </div>
        <h3 className="mt-[0.25rem] text-[0.9375rem] font-medium leading-5 text-fg">{title}</h3>
      </header>

      <ol
        className="relative mt-[0.8125rem]"
        style={{ height: steps.length * ROW }}
        aria-label={live ? text.progress : text.stepsHelp}
      >
        {live && (
          <span aria-hidden className="absolute left-[1.46875rem] top-[1.6875rem] w-px bg-line-strong" style={{ height: (steps.length - 1) * ROW }}>
            <span
              className="block w-full bg-[#3f82e0] transition-[height] duration-500 ease-out-quint"
              style={{ height: Math.min(steps.length - 1, timing.filter((x) => x.state === "done").length) * ROW }}
            />
          </span>
        )}
        {domOrder.map(({ s, i }) => {
          const dragging = drag?.id === s.id;
          const st = timing[i];
          return (
            <li
              key={s.id}
              tabIndex={live ? -1 : 0}
              aria-current={st.state === "running" ? "step" : undefined}
              onPointerDown={(e) => onPointerDown(e, s.id, i)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={(e) => onKeyDown(e, i)}
              onDoubleClick={() => phase === "edit" && setEditing(s.id)}
              className={cn(
                "absolute inset-x-0 top-0 flex h-[3.375rem] items-start rounded-lg pr-4 outline-offset-[-0.1875rem] transition-[transform,padding,background-color,box-shadow] duration-300 ease-out-quint",
                live ? "pl-[0.875rem]" : "cursor-grab touch-none select-none pl-[1.5rem] hover:bg-white/[0.02]",
                dragging && "z-10 cursor-grabbing bg-[#242426] shadow-overlay duration-0",
              )}
              style={{ transform: `translateY(${dragging ? drag.from * ROW + drag.dy : slot(i) * ROW}px)` }}
            >
              <span
                className={cn(
                  "relative mt-[0.375rem] flex size-5 shrink-0 items-center justify-center rounded-full border text-[0.6875rem] tabular-nums text-muted transition-[border-color,background-color] duration-300",
                  live ? "border-transparent bg-[#1c1c1e]" : "border-line-strong",
                  live ? "mr-[0.625rem]" : "mr-[0.6875rem]",
                )}
              >
                {st.state === "running" ? (
                  <Loader className="size-[0.8125rem] animate-spin text-[#5a9cf0] [animation-duration:1.4s]" strokeWidth={2.25} aria-label={text.running} />
                ) : st.state === "done" ? (
                  <span className="flex size-4 animate-pop-in items-center justify-center rounded-full bg-[#4b96f2]">
                    <Check className="size-[0.625rem] text-white" strokeWidth={3} aria-label={text.done} />
                  </span>
                ) : (
                  i + 1
                )}
              </span>
              <span className="min-w-0 flex-1 pt-[0.375rem]">
                {editing === s.id ? (
                  <input
                    autoFocus
                    aria-label={text.renameStep(i + 1)}
                    defaultValue={s.title}
                    onPointerDown={(e) => e.stopPropagation()}
                    onBlur={(e) => {
                      const v = e.currentTarget.value.trim();
                      if (v && v !== s.title) commit(steps.map((x) => (x.id === s.id ? { ...x, title: v } : x)));
                      setEditing(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setEditing(null);
                    }}
                    className="-mx-[0.3125rem] -my-px block h-[1.375rem] w-full rounded-[0.3125rem] border border-line-strong bg-[#161618] px-1 text-[0.84375rem] font-medium text-fg outline-none focus:border-accent"
                  />
                ) : (
                  <span className={cn("block truncate text-[0.84375rem] font-medium leading-5 transition-colors duration-300", st.state === "pending" ? "text-fg-soft" : "text-[#e4e4e7]")}>
                    {s.title}
                  </span>
                )}
                <span className="flex items-center gap-2 text-[0.75rem] leading-5 text-subtle">
                  {s.description && <span className="truncate text-[#7d7d83]">{s.description}</span>}
                  {s.tool && (
                    <code className="shrink-0 rounded-[0.3125rem] bg-[#28282b] px-[0.3125rem] font-mono text-[0.6875rem] leading-4 text-muted">{s.tool}</code>
                  )}
                </span>
              </span>
              {live && st.state !== "pending" && (
                <span className={cn("ml-2 animate-fade-in pt-[0.375rem] text-[0.75rem] tabular-nums leading-5", st.state === "running" ? "text-fg-soft" : "text-subtle")}>
                  {text.seconds(st.spent.toFixed(1))}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out-quint", live ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]")}>
        <div className="min-h-0 overflow-hidden">
          <button
            type="button"
            tabIndex={live ? -1 : 0}
            onClick={() => {
              const id = `step-${Date.now()}`;
              commit([...steps, { id, title: text.newStep }]);
              setEditing(id);
            }}
            className="ml-[1.5rem] flex h-[2.125rem] items-center gap-[1.0625rem] rounded-md pl-[0.3125rem] pr-3 text-[0.8125rem] text-subtle transition-colors hover:text-fg"
          >
            <Plus className="size-[0.6875rem]" strokeWidth={2} aria-hidden />
            {text.addStep}
          </button>
        </div>
      </div>

      <footer className={cn("mt-[0.5625rem] flex h-[2.9375rem] items-center border-t border-line pl-4 pr-[0.5625rem]", live && "mt-[0.1875rem] pr-4")} aria-live="polite">
        {live ? (
          <span key="live" className="flex flex-1 animate-fade-in items-center gap-[0.625rem] text-[0.8125rem] text-muted">
            {phase === "running" ? (
              <Loader className="size-[0.8125rem] animate-spin text-[#5a9cf0] [animation-duration:1.4s]" strokeWidth={2.25} aria-hidden />
            ) : (
              <Check className="size-[0.8125rem] text-[#6fd39a]" strokeWidth={2.5} aria-hidden />
            )}
            <span>{text.status(phase === "running" ? text.running : text.done, phase === "running" ? current : steps.length, steps.length)}</span>
            <span className="ml-auto text-[0.75rem] tabular-nums text-subtle">{text.seconds(Math.max(1, Math.ceil(t)))}</span>
          </span>
        ) : (
          <>
            <span className="text-[0.75rem] text-subtle">{hint}</span>
            <span className="ml-auto flex items-center gap-2">
              <Button variant="ghost" size="sm" className="border border-line bg-[#19191b] px-[0.6875rem] text-[0.8125rem] text-fg" onClick={onCancel}>
                {text.cancel}
              </Button>
              <Button variant="primary" size="sm" className="gap-[0.5625rem] pl-[0.625rem] pr-[0.875rem] text-[0.8125rem]" onClick={() => run()} disabled={steps.length === 0} trailingIcon={<Play className="!size-[0.5rem] fill-current" />}>
                {text.run}
              </Button>
            </span>
          </>
        )}
      </footer>
    </section>
  );
}
