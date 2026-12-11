/**
 * Live multi-agent session: collaboration stream on the left, team plan and shared context on the right.
 * Reuses: CollaborationStream (agent chat) and ContextWindow (shared context). The team plan card is
 * block-specific. Drawn at 83.3% of the native component size to fit the stage (see SCALE).
 */
import { useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { CollaborationStream, type CollaborationStreamProps } from "@/components/collaboration-stream";
import { ContextWindow, type ContextWindowCategory, type ContextWindowProps } from "@/components/context-window";
import { cn } from "@/lib/cn";

const SCALE = 0.833;

export interface LiveSessionPlanStep {
  id: string;
  title: string;
  /** Final duration, shown once the step is done (e.g. `1m 24s`). */
  duration: string;
  /** Seconds the step has run for when it becomes active; ticks from there. */
  startSeconds?: number;
}

export interface TeamPlanProps {
  title: string;
  /** Text before the step counter, e.g. `4 agents`. */
  agentsLabel: string;
  steps: LiveSessionPlanStep[];
  /** Number of finished steps (the next one is running). */
  done: number;
  /** Seconds since the plan started, shown as `9m 05s`. */
  elapsedSeconds: number;
  /** Seconds the active step has run. */
  stepSeconds?: number;
  className?: string;
}

const mss = (s: number) => `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s`;

function StepIcon({ state }: { state: "done" | "running" | "pending" }) {
  if (state === "done")
    return (
      <span className="grid size-4 place-items-center rounded-full bg-[#4aa8f5] text-[#101012]">
        <Check className="size-[0.625rem]" strokeWidth={3} />
      </span>
    );
  if (state === "running")
    return (
      <svg viewBox="0 0 16 16" className="size-4 animate-spin-slow" fill="none" strokeWidth="1.6">
        <circle cx="8" cy="8" r="6.2" stroke="#34506e" />
        <path d="M8 1.8a6.2 6.2 0 0 1 6.2 6.2" stroke="#4aa8f5" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none">
      <circle cx="8" cy="8" r="6.2" stroke="#4b4b50" strokeWidth="1.2" strokeDasharray="2 2.4" />
    </svg>
  );
}

/** Plan card: the team's steps with one running. */
export function TeamPlan({ title, agentsLabel, steps, done, elapsedSeconds, stepSeconds, className }: TeamPlanProps) {
  return (
    <section aria-label={title} className={cn("w-[22.625rem] rounded-xl border border-line bg-[#1c1c1e]", className)}>
      <header className="relative h-[5rem] border-b border-line px-4 pt-[0.75rem]">
        <svg aria-hidden viewBox="0 0 12 12" className="absolute left-4 top-[1.0625rem] size-[0.875rem] text-[#4aaaf6]" fill="currentColor">
          <path d="M5 .8c.3 2.6 1.4 3.7 4 4-2.6.3-3.7 1.4-4 4-.3-2.6-1.4-3.7-4-4 2.6-.3 3.7-1.4 4-4Z" />
          <circle cx="9.6" cy="9.6" r="1" />
        </svg>
        <h3 className="ml-[1.4375rem] text-[0.8125rem] font-medium leading-[1.125rem] text-fg">{title}</h3>
        <p className="ml-[1.4375rem] text-[0.75rem] leading-[1.125rem] text-muted">
          {agentsLabel}
          <span aria-hidden className="mx-[0.4375rem]">·</span>
          Step {Math.min(done + 1, steps.length)} of {steps.length}
        </p>
        <p className="mt-[0.3125rem] flex items-center gap-[0.375rem] text-[0.8125rem] leading-5 text-fg-soft">
          <span aria-hidden className="grid size-[1.125rem] place-items-center rounded-full bg-[#1d3552]">
            <span className="size-[0.375rem] rounded-full bg-[#4aa8f5]" />
          </span>
          Running · {mss(elapsedSeconds)}
        </p>
      </header>
      <ol className="relative px-4 pb-[0.375rem] pt-[0.4375rem]">
        {steps.map((s, i) => {
          const state = i < done ? "done" : i === done ? "running" : "pending";
          return (
            <li key={s.id} className="relative flex h-[1.875rem] items-center gap-[0.625rem] text-[0.8125rem]">
              {i < steps.length - 1 && <span aria-hidden className="absolute left-[0.46875rem] top-[1.4375rem] h-[0.875rem] border-l border-dashed border-[#3a3a3e]" />}
              <StepIcon state={state} />
              <span className={cn("min-w-0 flex-1 truncate", state === "pending" ? "text-subtle" : state === "running" ? "font-medium text-fg" : "text-[#c4c4c8]")}>{s.title}</span>
              {state !== "pending" && (
                <span className="text-[0.75rem] tabular-nums text-subtle">{state === "done" ? s.duration : mss(stepSeconds ?? s.startSeconds ?? 0)}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export interface ContextStage {
  /** Time in ms (looping timeline) at which this usage applies. */
  at: number;
  /** Tokens per category id. */
  tokens: Record<string, number>;
}

export interface LiveSessionProps {
  stream: Pick<CollaborationStreamProps, "agents" | "items" | "filters" | "placeholder">;
  plan: Omit<TeamPlanProps, "done" | "elapsedSeconds" | "stepSeconds" | "className"> & {
    /** Seconds the plan has already run when the block mounts. */
    elapsedSeconds: number;
    /** Time in ms at which step i finishes; steps before the first entry are already done. */
    completeAt: number[];
    /** Finished steps at time 0. */
    initialDone: number;
  };
  context: Pick<ContextWindowProps, "title" | "model" | "limit" | "unit"> & {
    categories: ContextWindowCategory[];
    /** Usage over the looping timeline; the last stage whose `at` has passed applies. */
    stages: ContextStage[];
  };
  /** Length of the looping timeline in ms. */
  duration?: number;
  /** Plays the timeline; when false everything stays at time 0. */
  autoPlay?: boolean;
  /** Fixed time in ms; overrides `autoPlay`. */
  time?: number;
  className?: string;
}

function useLoop(duration: number, play: boolean, fixed?: number) {
  const reduced = useReducedMotion();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (fixed !== undefined || !play || reduced) return;
    const t0 = performance.now();
    const id = setInterval(() => setT((performance.now() - t0) % duration), 50);
    return () => clearInterval(id);
  }, [duration, play, fixed, reduced]);
  return fixed ?? t;
}

/** Session overview for a team of agents working on one goal. */
export function LiveSession({ stream, plan, context, duration = 6000, autoPlay = true, time, className }: LiveSessionProps) {
  const reduced = useReducedMotion();
  // Reduced motion: no looping timeline, show the settled final state.
  const fixed = time ?? (reduced && autoPlay ? duration : undefined);
  const t = useLoop(duration, autoPlay, fixed);
  const done = plan.initialDone + plan.completeAt.filter((c) => c <= t).length;
  const last = [...plan.completeAt].filter((c) => c <= t).pop() ?? 0;
  const stage = [...context.stages].filter((s) => s.at <= t).pop() ?? context.stages[0];
  const categories = useMemo(
    () => context.categories.map((c) => ({ ...c, tokens: stage?.tokens[c.id] ?? c.tokens })),
    [context.categories, stage],
  );
  const active = plan.steps[done];
  return (
    <div className={cn("w-full max-w-[53.4375rem]", className)}>
      <div className="flex items-start gap-[0.9rem]" style={{ zoom: SCALE, width: 855 / SCALE }}>
        <CollaborationStream
          {...stream}
          autoPlay={autoPlay && fixed === undefined}
          time={fixed}
          loop
          duration={duration}
          composer="stacked"
          height={624}
          className="w-[40.6875rem]"
        />
        <div className="flex w-[22.625rem] shrink-0 flex-col gap-[0.975rem]">
          <TeamPlan
            title={plan.title}
            agentsLabel={plan.agentsLabel}
            steps={plan.steps}
            done={done}
            elapsedSeconds={plan.elapsedSeconds + t / 1000}
            stepSeconds={(active?.startSeconds ?? 0) + (t - last) / 1000}
          />
          <ContextWindow title={context.title} model={context.model} categories={categories} limit={context.limit} unit={context.unit} freeLabel="free" showAction={false} columns={30} rows={4} />
        </div>
      </div>
    </div>
  );
}

