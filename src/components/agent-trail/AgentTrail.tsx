import { useEffect, useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type TrailStepStatus = "done" | "running" | "pending" | "approval";

export interface TrailSubstep {
  /** Stable id. */
  id: string;
  /** What the agent did. */
  label: string;
  /** Right-aligned detail such as a file reference or a diff stat. */
  meta?: string;
}

export interface TrailStep {
  /** Stable id. */
  id: string;
  /** Step name. */
  label: string;
  /** Tool mark shown in the round tile. */
  icon?: ReactNode;
  /** Where the step is. `approval` is a pending step that will need sign-off. */
  status: TrailStepStatus;
  /** Final duration of a finished step, already formatted ("34s"). */
  duration?: string;
  /** Seconds a running step has been going; counts up on its own while `tick` is on. */
  elapsedSeconds?: number;
  /** Current activity of a running step ("Editing"). */
  activity?: string;
  /** Finer-grained progress under a step. The last one of a running step is the live one. */
  substeps?: TrailSubstep[];
  /** Badge text for `approval` steps. */
  badge?: string;
  /** Name of the tool the step uses ("GitHub"); read out with the step. */
  tool?: string;
}

/** Every piece of UI text, so the trail can be translated. */
export interface AgentTrailLabels {
  /** Accessible name of the "2/5" count. */
  stepsDone: (done: number, total: number) => string;
  /** Spoken status of a finished step. */
  done: string;
  /** Spoken status of a step that has not started. */
  upNext: string;
  /** Spoken status and default badge of a step waiting for sign-off. */
  approval: string;
  /** Spoken status of a running step without an `activity`. */
  inProgress: string;
}

export interface AgentTrailProps {
  /** Task title. */
  title: string;
  /** Name of the agent doing the work. */
  agentName?: string;
  /** Mark of the agent doing the work. */
  agentIcon?: ReactNode;
  /** Steps in order. */
  steps: TrailStep[];
  /** Counts the running step's timer up every second. */
  tick?: boolean;
  /** Whether the running step's sub-steps are shown (controlled). */
  expanded?: boolean;
  /** Initial `expanded` when uncontrolled. */
  defaultExpanded?: boolean;
  /** Called when the user folds or unfolds the running step. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Override any UI text. */
  labels?: Partial<AgentTrailLabels>;
  className?: string;
}

const BLUE = "#4fb0fe";
const ease = [0.22, 1, 0.36, 1] as const;
const defaultLabels: AgentTrailLabels = {
  stepsDone: (done, total) => `${done} of ${total} steps done`,
  done: "Done",
  upNext: "Up next",
  approval: "Approval",
  inProgress: "In progress",
};
const tileShadow = "[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.4)]";
const rise = "animate-[ui-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:3px]";

function Node({ status }: { status: TrailStepStatus }) {
  if (status === "done") {
    return (
      <svg viewBox="0 0 16 16" className="size-4 text-white/90" aria-hidden>
        <circle cx="8" cy="8" r="8" fill="#1f3b5a" />
        <path
          d="M4.9 8.2 7 10.3l4.1-4.5"
          fill="none"
          stroke={BLUE}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          className="animate-[ui-draw_0.36s_cubic-bezier(0.22,1,0.36,1)_0.12s_both]"
        />
      </svg>
    );
  }
  if (status === "running") {
    return (
      <svg viewBox="0 0 16 16" className="size-4 text-white/90" aria-hidden>
        <circle cx="8" cy="8" r="6.6" fill="none" stroke="#1f3550" strokeWidth="1.5" />
        <path
          d="M8 1.4A6.6 6.6 0 0 1 14.6 8"
          fill="none"
          stroke={BLUE}
          strokeWidth="1.5"
          strokeLinecap="round"
          className="origin-center animate-[spin_0.9s_linear_infinite] [transform-box:fill-box]"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="size-4 text-white/90" aria-hidden>
      <circle cx="8" cy="8" r="6.6" fill="none" stroke="#f0a251" strokeWidth="1.5" strokeDasharray="3.2 2.72" strokeLinecap="round" />
    </svg>
  );
}

function Timer({ seconds, tick }: { seconds: number; tick: boolean }) {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    setExtra(0);
    if (!tick) return;
    const t = setInterval(() => setExtra((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [seconds, tick]);
  return <span className="tabular-nums">{seconds + extra}s</span>;
}

/** Vertical trail of an agent's steps with live sub-progress under the running one. */
export function AgentTrail({
  title,
  agentName,
  agentIcon,
  steps,
  tick = true,
  expanded: expandedProp,
  defaultExpanded = true,
  onExpandedChange,
  labels,
  className,
}: AgentTrailProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const t = { ...defaultLabels, ...labels };
  const [expanded, setExpanded] = useControllableState({ value: expandedProp, defaultValue: defaultExpanded, onChange: onExpandedChange });
  const done = steps.filter((s) => s.status === "done").length;

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("w-[22.5rem] max-w-full rounded-xl bg-surface pb-2.5 pt-[11px] ring-card", className)}
    >
      <header className="flex h-[22px] items-center gap-3 px-4">
        <h3 id={`${id}-title`} className="min-w-0 flex-1 truncate text-[13px] font-medium text-white">
          {title}
        </h3>
        {agentName && (
          <span className="inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-[5px] bg-white/5 pl-[7px] pr-2 text-xs text-fg-soft [&_svg]:size-3 [&_svg]:text-white">
            {agentIcon}
            <span>{agentName}</span>
          </span>
        )}
        <span className="shrink-0 text-xs tabular-nums text-muted" aria-label={t.stepsDone(done, steps.length)}>
          {done}/{steps.length}
        </span>
      </header>

      <ol className="mx-2 mt-[7px]">
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          const subs = step.substeps ?? [];
          const running = step.status === "running";
          const hasSubs = subs.length > 0;
          const status =
            step.status === "done"
              ? t.done
              : running
                ? (step.activity ?? t.inProgress)
                : step.status === "approval"
                  ? (step.badge ?? t.approval)
                  : t.upNext;
          const detail = step.status === "done" ? step.duration : undefined;
          const name = `${step.label}${step.tool ? ` (${step.tool})` : ""} – ${status}${detail ? `, ${detail}` : ""}`;
          const tile = step.icon && (
            <span
              aria-hidden
              className={cn(
                "ml-[15px] flex size-5 shrink-0 items-center justify-center rounded-[50px] bg-surface text-white [&_svg]:size-[11px]",
                tileShadow,
              )}
            >
              {step.icon}
            </span>
          );
          const labelCls = cn(
            "ml-1.5 min-w-0 truncate text-[13px]",
            running ? "text-fg" : step.status === "done" ? "text-fg-soft" : "text-muted",
          );
          const nodeSlot = (
            <span className="ml-[9px] flex size-4 shrink-0 items-center justify-center">{step.status !== "pending" && <Node status={step.status} />}</span>
          );
          return (
            <li key={step.id} className="relative" aria-current={running ? "step" : undefined}>
              {running ? (
                <button
                  type="button"
                  aria-label={name}
                  aria-expanded={hasSubs ? expanded : undefined}
                  onClick={() => hasSubs && setExpanded(!expanded)}
                  className="group flex h-8 w-full items-center rounded-lg text-left transition-colors hover:bg-white/5 focus-visible:outline-none"
                >
                  {nodeSlot}
                  {tile}
                  <span className={labelCls}>{step.label}</span>
                  {hasSubs && (
                    <ChevronDown
                      aria-hidden
                      className={cn(
                        "ml-1 size-3 shrink-0 text-white/45 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
                      )}
                    />
                  )}
                  <span className="ml-auto flex shrink-0 items-center gap-[2.5px] pr-2">
                    {step.activity && (
                      <span
                        key={step.activity}
                        className="animate-[ui-shine_1.3s_linear_infinite] bg-clip-text text-xs font-medium text-transparent motion-reduce:animate-none"
                        style={{
                          backgroundImage: `linear-gradient(90deg, ${BLUE} 35%, #25527d 50%, ${BLUE} 65%)`,
                          backgroundSize: "200% 100%",
                        }}
                      >
                        {step.activity}
                      </span>
                    )}
                    {step.elapsedSeconds !== undefined && (
                      <span className={cn("w-[26px] text-right text-xs text-faint", rise)}>
                        <Timer seconds={step.elapsedSeconds} tick={tick} />
                      </span>
                    )}
                  </span>
                </button>
              ) : (
                <div role="group" aria-label={name} className="flex h-8 items-center">
                  {nodeSlot}
                  {tile}
                  <span className={labelCls}>{step.label}</span>
                  <span className="ml-auto flex shrink-0 items-center pr-2">
                    {step.status === "done" && step.duration && <span className={cn("w-[26px] text-right text-xs tabular-nums text-faint", rise)}>{step.duration}</span>}
                    {step.status === "approval" && (
                      <span className="mr-1 rounded-[6px] bg-[#f2a15c]/14 px-[3px] text-xs font-medium text-[#ffb35c]">{step.badge ?? t.approval}</span>
                    )}
                  </span>
                </div>
              )}

              {hasSubs && (
                <div className={cn("grid transition-[grid-template-rows] duration-[360ms] ease-out-quint", expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <div className="min-h-0 overflow-hidden">
                    <div className="relative py-0.5">
                      <svg aria-hidden viewBox="0 0 28 14" className="absolute -top-2 left-2 h-3.5 w-7 text-white/12" fill="none">
                        <path d="M9 0C9 9 21 5 21 14" stroke="currentColor" strokeWidth="1.5" />
                      </svg>
                      <span aria-hidden className="absolute left-[28.5px] top-1.5 w-[1.5px] bg-white/12" style={{ bottom: last ? 6 : 6 }} />
                      {!last && (
                        <svg aria-hidden viewBox="0 0 28 14" className="absolute left-2 top-[calc(100%-6px)] h-3.5 w-7 text-white/12" fill="none">
                          <path d="M21 0C21 9 9 5 9 14" stroke="currentColor" strokeWidth="1.5" />
                        </svg>
                      )}
                      {running && !reduced && (
                        <span
                          aria-hidden
                          className={cn(
                            "pointer-events-none absolute -top-2 left-2 h-4 w-7 transition-opacity duration-[420ms] ease-out-quint",
                            expanded ? "opacity-100" : "opacity-0",
                          )}
                        >
                          <svg
                            key={subs.length}
                            className="absolute left-0 top-0 w-7 overflow-visible"
                            style={{ height: 24 * subs.length }}
                            viewBox={`0 0 28 ${24 * subs.length}`}
                            fill="none"
                          >
                            {Array.from({ length: 14 }, (_, k) => (
                              <motion.path
                                key={k}
                                d={`M9 0C9 9 21 5 21 14L21 ${24 * subs.length - 2}`}
                                stroke={BLUE}
                                strokeWidth="1.5"
                                strokeDasharray="2 200"
                                opacity={0.15 + (0.85 * k) / 13}
                                initial={{ strokeDashoffset: 28 - 2 * k }}
                                animate={{ strokeDashoffset: [28 - 2 * k, -52 - 2 * k, -52 - 2 * k] }}
                                transition={{ duration: 2.4, times: [0, 0.625, 1], ease: "linear", repeat: Infinity }}
                              />
                            ))}
                          </svg>
                        </span>
                      )}
                      <ul>
                        <AnimatePresence initial={false}>
                          {subs.map((sub, k) => {
                            const live = running && k === subs.length - 1;
                            return (
                              <motion.li
                                key={sub.id}
                                initial={reduced ? false : { height: 0, opacity: 0 }}
                                animate={{ height: 24, opacity: expanded ? 1 : 0 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ height: { duration: 0.3, ease }, opacity: { duration: 0.26, ease: "easeInOut" } }}
                                className="relative flex h-6 items-center pl-[46px]"
                              >
                                <span
                                  aria-hidden
                                  className={cn(
                                    "absolute left-[26.5px] top-[9.5px] size-[5px] rounded-[50px] transition-colors",
                                    live
                                      ? "bg-[#4fb0fe]"
                                      : "bg-surface bg-[linear-gradient(rgb(255_255_255/0.3),rgb(255_255_255/0.3))]",
                                  )}
                                />
                                <span className={cn("min-w-0 flex-1 truncate text-xs transition-colors", live ? "text-fg-soft" : "text-muted")}>
                                  {sub.label}
                                </span>
                                {sub.meta && <span className={cn("ml-2 shrink-0 pr-2 text-[11px] tabular-nums text-faint", rise)}>{sub.meta}</span>}
                              </motion.li>
                            );
                          })}
                        </AnimatePresence>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <span role="status" className="sr-only ml-2" />
    </section>
  );
}
