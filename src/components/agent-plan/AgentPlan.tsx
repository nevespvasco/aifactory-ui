import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Check, Clock, GripVertical, List, Loader, Plus, X } from "lucide-react";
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
  /** Moves the step that starts at `from` to where the step that starts at `to` is now; skipped if either was removed. */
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
  /** Placeholder of the field that appends a step. */
  addStep: string;
  /** Accessible name of the field that appends a step. */
  addStepLabel: string;
  /** Title of a step added from an empty field. */
  newStep: string;
  /** Accessible name of a step's remove button, e.g. "Remove step 2: Summarize product launches". */
  removeStep: (position: number, title: string) => string;
  /** Spoken confirmation after a step is removed. */
  removed: (title: string) => string;
  /** Keyboard help read with each step. */
  keyboardHelp: string;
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
  /** Timed actions (seconds after mount) that drive the plan without user input. Only when `phase` is uncontrolled; never calls `onRun` or `onComplete`. Scripted moves stop once the user presses a step or edits the plan. */
  script?: AgentPlanScriptAction[];
  /** Bring the footer in a beat after mount (hint and buttons fade up) instead of with the first paint. */
  intro?: boolean;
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
  addStepLabel: "Add a step at the end",
  newStep: "New step",
  removeStep: (n, title) => `Remove step ${n}: ${title}`,
  removed: (title) => `Removed \u201c${title}\u201d`,
  keyboardHelp: "Press Enter to rename, Alt plus arrow keys to move, Delete to remove.",
  cancel: "Cancel",
  run: "Run plan",
};

const ROW = 54;
const PlayGlyph = () => (
  <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
    <path d="M5.75 4.25v7.5l5.5-3.75z" fill="currentColor" />
  </svg>
);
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
  intro = false,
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
  const helpId = useId();
  const titleId = useId();
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  // True while the current run was started by `script`: such a run is a demo and never reports `onRun` / `onComplete`.
  const scripted = useRef(false);
  const [elapsed, setElapsed] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [footerIn, setFooterIn] = useState(!intro);
  useEffect(() => {
    if (!intro) return;
    const id = window.setTimeout(() => setFooterIn(true), 84);
    return () => window.clearTimeout(id);
  }, [intro]);
  const [leaving, setLeaving] = useState<{ id: string; step: AgentPlanStep; at: number }[]>([]);
  const [draft, setDraft] = useState("");
  const [drag, setDrag] = useState<{ id: string; from: number; dy: number } | null>(null);
  const dragStart = useRef<{ y: number; id: string; from: number; active: boolean } | null>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const tops = useRef(new Map<string, number>());
  const settle = useRef(false);
  const refocus = useRef<string | null>(null);
  const stepsRef = useRef(steps);
  const userEdited = useRef(false);
  stepsRef.current = steps;

  // Rows that changed place start at their old position and glide to the new one (FLIP); a dropped drag is already there.
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    rows.current.forEach((el, id) => next.set(id, el.offsetTop));
    if (!settle.current) {
      rows.current.forEach((el, id) => {
        const was = tops.current.get(id);
        const now = next.get(id) ?? 0;
        if (was === undefined || was === now) return;
        el.style.transition = "none";
        el.style.transform = `translateY(${was - now}px)`;
        void el.offsetHeight;
        el.style.transition = "";
        el.style.transform = "";
      });
    }
    settle.current = false;
    tops.current = next;
    if (refocus.current) {
      rows.current.get(refocus.current)?.focus();
      refocus.current = null;
    }
  });

  const commit = (next: AgentPlanStep[], scripted = false) => {
    if (!scripted) userEdited.current = true;
    setSteps(next);
    onStepsChange?.(next);
  };
  const remove = (id: string, focusNext = false) => {
    const at = stepsRef.current.findIndex((x) => x.id === id);
    if (at < 0) return;
    const gone = stepsRef.current[at];
    const next = stepsRef.current[at + 1] ?? stepsRef.current[at - 1];
    setLeaving((l) => [...l, { id, step: gone, at }]);
    window.setTimeout(() => setLeaving((l) => l.filter((x) => x.id !== id)), 250);
    setAnnounce(text.removed(gone.title));
    if (focusNext && next) refocus.current = next.id;
    commit(stepsRef.current.filter((x) => x.id !== id));
  };
  const append = () => {
    const title = draft.trim();
    const id = `step-${Date.now()}`;
    commit([...steps, { id, title: title || text.newStep }]);
    setDraft("");
    if (!title) setEditing(id);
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
    const first = stepsRef.current.map((x) => x.id);
    const ids = script.map((a) =>
      window.setTimeout(() => {
        if (a.type === "run") return run(true);
        const list = stepsRef.current;
        const from = list.findIndex((x) => x.id === first[a.from]);
        const to = list.findIndex((x) => x.id === first[a.to]);
        if (from >= 0 && to >= 0 && !userEdited.current) commit(move(list, from, to), true);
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
    userEdited.current = true;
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
    if (s?.active && drag && target !== drag.from) {
      settle.current = true;
      commit(move(steps, drag.from, target));
    }
    setDrag(null);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLLIElement>, i: number) => {
    if (phase !== "edit" || editing || e.target !== e.currentTarget) return;
    const dir = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (dir && e.altKey && i + dir >= 0 && i + dir < steps.length) {
      e.preventDefault();
      refocus.current = steps[i].id;
      commit(move(steps, i, i + dir));
    } else if (dir) {
      e.preventDefault();
      (e.currentTarget.parentElement?.children[i + dir] as HTMLElement | undefined)?.focus();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove(steps[i].id, true);
    } else if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault();
      setEditing(steps[i].id);
    }
  };

  const live = phase !== "edit";
  const rowsShown: { step: AgentPlanStep; i: number; gone: boolean }[] = steps.map((step, i) => ({ step, i, gone: false }));
  [...leaving]
    .sort((a, b) => a.at - b.at)
    .forEach((g) => rowsShown.splice(g.at, 0, { step: g.step, i: g.at, gone: true }));

  return (
    <section {...props} aria-labelledby={titleId} className={cn("relative w-[27.5rem] max-w-full rounded-[10px] bg-surface ring-card", className)}>
      <p role="status" className="sr-only text-[0.8125rem]">
        {announce}
      </p>
      <header className="px-4 pt-4">
        <div className="flex h-4 items-center gap-1.5 text-[0.75rem] leading-[15px] tabular-nums text-muted">
          <List className="size-4 text-white/50" strokeWidth={1.5} aria-hidden />
          <span>{text.plan(steps.length)}</span>
          {estimate && (
            <span className={cn("ml-auto flex items-center gap-1.5 transition-opacity duration-300", live && "opacity-0")}>
              <Clock className="size-4 text-white/50" strokeWidth={1.5} aria-hidden />
              {estimate}
            </span>
          )}
        </div>
        <h3 id={titleId} className="mt-1.5 text-[0.9375rem] font-medium leading-[19px] text-white">{title}</h3>
      </header>

      <div className="mt-[0.8125rem]">
      <p id={helpId} className="sr-only text-[0.8125rem] leading-5 text-fg">
        {text.keyboardHelp}
      </p>
      <ol
        className="relative transition-[height] duration-[260ms] ease-out-quint"
        style={{ height: steps.length * ROW + 6 }}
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
        {rowsShown.map(({ step: s, i, gone }) => {
          const dragging = drag?.id === s.id;
          const st = timing[i] ?? { state: "idle" as const, spent: 0 };
          return (
            <li
              key={s.id}
              ref={(el) => {
                if (el) rows.current.set(s.id, el);
                else rows.current.delete(s.id);
              }}
              inert={gone || undefined}
              tabIndex={live ? -1 : 0}
              aria-current={st.state === "running" ? "step" : undefined}
              aria-describedby={live ? undefined : helpId}
              onPointerDown={(e) => onPointerDown(e, s.id, i)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={(e) => onKeyDown(e, i)}
              onDoubleClick={() => phase === "edit" && setEditing(s.id)}
              className={cn(
                "group/row relative mx-1.5 flex h-[3.375rem] items-start rounded-[6px] pr-2.5 outline-offset-[-0.1875rem] [transition-property:transform,padding,background-color,box-shadow] [transition-duration:420ms,300ms,140ms,140ms] [transition-timing-function:var(--ease-out-quint),var(--ease-out-quint),ease,ease]",
                live ? "pl-2" : "cursor-grab touch-none select-none pl-[1.875rem] hover:bg-white/4",
                gone && "pointer-events-none h-0 overflow-hidden opacity-0 [transition-property:opacity,height,transform] [transition-duration:200ms,223ms,420ms] [transition-timing-function:cubic-bezier(0.4,0,0.2,1),ease,var(--ease-out-quint)]",
                dragging && "z-10 cursor-grabbing bg-[#242426] shadow-overlay [transition-duration:0ms]",
              )}
              style={drag ? { transform: `translateY(${dragging ? drag.dy : (slot(i) - i) * ROW}px)` } : undefined}
            >
              <span
                className={cn(
                  "relative mt-2 mr-2.5 flex size-5 shrink-0 items-center justify-center rounded-[50%] bg-surface text-[0.6875rem] font-medium tabular-nums text-muted transition-[box-shadow] duration-300",
                  live ? "shadow-none" : "ring-inset light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_1px_-1px_rgb(0_0_0/0.1)]",
                )}
              >
                {st.state === "running" ? (
                  <Loader className="size-[0.8125rem] animate-spin text-[#5a9cf0] [animation-duration:1.4s]" strokeWidth={2.25} aria-label={text.running} />
                ) : st.state === "done" ? (
                  <span className="flex size-4 animate-pop-in items-center justify-center rounded-full bg-[#4b96f2]">
                    <Check className="size-[0.625rem] text-white" strokeWidth={3} aria-label={text.done} />
                  </span>
                ) : (
                  <span>{i + 1}</span>
                )}
              </span>
              <span className="min-w-0 flex-1 pt-2">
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
                    className="-mx-[0.3125rem] -my-px block h-[1.375rem] w-full rounded-[0.3125rem] border border-line-strong bg-[#161618] px-1 text-[0.8125rem] font-medium text-fg outline-none focus:border-accent"
                  />
                ) : (
                  <span className={cn("block truncate text-[0.8125rem] font-medium leading-5 text-fg transition-colors duration-300", st.state === "pending" && "text-fg-soft")}>
                    {s.title}
                  </span>
                )}
                <span className="flex min-h-5 items-center gap-2 text-[0.75rem] leading-5 text-muted">
                  {s.description && <span className="truncate">{s.description}</span>}
                  {s.tool && (
                    <code className="shrink-0 rounded-[0.3125rem] bg-white/[0.07] light:bg-white/[0.043] px-[0.3125rem] font-mono text-[0.6875rem] leading-4 text-fg-soft">{s.tool}</code>
                  )}
                </span>
              </span>
              {!live && (
                <>
                  <span aria-hidden className="absolute left-1 top-2 flex h-5 w-[18px] items-center justify-center text-white/50 light:text-black/60 opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-visible/row:opacity-100">
                    <GripVertical className="size-3.5" strokeWidth={1.5} />
                  </span>
                  <button
                    type="button"
                    aria-label={text.removeStep(i + 1, s.title)}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => remove(s.id)}
                    className="group/rm absolute right-1 top-1 flex size-7 items-center justify-center rounded-[6px] stroke-white/50 text-white/50 opacity-0 [transition:opacity_140ms_ease,color_140ms_ease,background-color_140ms_ease,stroke_100ms_cubic-bezier(0.4,0,0.2,1)] hover:bg-white/4 hover:stroke-white/90 hover:text-white/90 focus-visible:opacity-100 group-hover/row:opacity-100 group-focus-visible/row:opacity-100"
                  >
                    <X className="size-4 text-white/50 transition-colors duration-100 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover/rm:text-white/90" strokeWidth={1.5} aria-hidden />
                  </button>
                </>
              )}
              {live && st.state !== "pending" && (
                <span className={cn("ml-2 animate-fade-in pt-[0.375rem] text-[0.75rem] tabular-nums leading-5", st.state === "running" ? "text-fg-soft" : "text-subtle")}>
                  {text.seconds(st.spent.toFixed(1))}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      </div>

      <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out-quint", live ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr]")}>
        <div className="min-h-0 overflow-hidden">
          <label className="mx-1.5 -mt-1 mb-2 flex h-8 cursor-text items-center gap-3 rounded-[6px] pl-8 pr-2.5 transition-colors hover:bg-white/4">
            <Plus className="size-4 shrink-0 text-white/50" strokeWidth={1.5} aria-hidden />
            <input
              type="text"
              tabIndex={live ? -1 : 0}
              aria-label={text.addStepLabel}
              placeholder={text.addStep}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  append();
                }
              }}
              className="h-5 min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-white/30"
            />
          </label>
        </div>
      </div>

      <footer className={cn("flex h-12 items-center border-t border-white/8 pl-4 pr-[0.5625rem]", live && "-mt-[0.1875rem] pr-4")} aria-live="polite">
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
        ) : footerIn ? (
          <>
            <span className="animate-[ui-in_0.32s_cubic-bezier(0.22,1,0.36,1)_both] text-[0.75rem] text-muted [--in-y:3px]">{hint}</span>
            <span className="ml-auto flex animate-[ui-in_0.32s_cubic-bezier(0.22,1,0.36,1)_both] items-center gap-2 [--in-y:3px]">
              <button
                type="button"
                onClick={onCancel}
                className="h-7 select-none rounded-[6px] bg-surface px-[0.6875rem] text-[0.8125rem] font-medium text-white ring-card transition-shadow hover:ring-card-strong active:scale-[0.97]"
              >
                {text.cancel}
              </button>
              <button
                type="button"
                onClick={() => run()}
                disabled={steps.length === 0}
                className="flex h-7 select-none items-center gap-1.5 rounded-[6px] bg-white/90 px-[0.5625rem] text-[0.8125rem] font-medium text-surface transition-[background-color,transform] hover:bg-white/82 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
              >
                {text.run}
                <PlayGlyph />
              </button>
            </span>
          </>
        ) : null}
      </footer>
    </section>
  );
}
