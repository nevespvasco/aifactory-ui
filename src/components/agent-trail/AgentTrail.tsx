import { useEffect, useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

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
  className?: string;
}

const BLUE = "#53b0ff";
const LINE = "#343436";
const ease = [0.22, 1, 0.36, 1] as const;
const statusLabel: Record<TrailStepStatus, string> = {
  done: "Done",
  running: "In progress",
  pending: "Not started",
  approval: "Needs approval",
};

function Node({ status }: { status: TrailStepStatus }) {
  if (status === "done") {
    return (
      <svg viewBox="0 0 16 16" className="size-4 animate-pop-in" aria-hidden>
        <circle cx="8" cy="8" r="8" fill="#1f3b5a" />
        <path d="M4.9 8.2 7 10.3l4.1-4.5" fill="none" stroke={BLUE} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (status === "running") {
    return (
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
        <circle cx="8" cy="8" r="6.6" fill="none" stroke="#1f3550" strokeWidth="1.5" />
        <g className="origin-center animate-spin-slow" style={{ transformBox: "fill-box" }}>
          <circle cx="8" cy="8" r="6.6" fill="none" stroke="none" />
          <path d="M8 1.4A6.6 6.6 0 0 1 14.6 8" fill="none" stroke={BLUE} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </svg>
    );
  }
  if (status === "approval") {
    return (
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
        <circle cx="8" cy="8" r="6.6" fill="none" stroke="#f0a251" strokeWidth="1.5" strokeDasharray="3.2 2.72" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <circle cx="8" cy="8" r="6.9" fill="none" stroke={LINE} strokeWidth="1.25" />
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
export function AgentTrail({ title, agentName, agentIcon, steps, tick = true, className }: AgentTrailProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const done = steps.filter((s) => s.status === "done").length;

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("w-[22.5rem] max-w-full rounded-[0.875rem] border border-line bg-[#1c1c1e] px-4 pb-[0.625rem] pt-[0.6875rem] shadow-card", className)}
    >
      <header className="flex h-[1.375rem] items-center gap-3">
        <h3 id={`${id}-title`} className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-fg">
          {title}
        </h3>
        {agentName && (
          <span className="inline-flex h-[1.375rem] shrink-0 items-center gap-[0.4375rem] rounded-[0.375rem] bg-[#252628] pl-[0.4375rem] pr-2 text-[0.75rem] text-[#b5b5b7] [&_svg]:size-3">
            {agentIcon}
            {agentName}
          </span>
        )}
        <span className="shrink-0 text-[0.75rem] tabular-nums text-[#909092]" aria-label={`${done} of ${steps.length} steps done`}>
          {done}/{steps.length}
        </span>
      </header>

      <ol className="mt-[0.4375rem]">
        {steps.map((step, i) => {
          const last = i === steps.length - 1;
          const subs = step.substeps ?? [];
          const running = step.status === "running";
          const hasSubs = subs.length > 0;
          const prevDone = i > 0 && steps[i - 1]!.status === "done";
          return (
            <li key={step.id} className="relative" aria-current={running ? "step" : undefined}>
              {/* connector into this node */}
              {i > 0 && !(steps[i - 1]!.substeps?.length) && (
                <span
                  aria-hidden
                  className="absolute left-[0.515625rem] top-0 h-2 w-[1.5px] transition-colors duration-300"
                  style={{ background: prevDone ? BLUE : LINE }}
                />
              )}
              {/* connector out of this node */}
              {!last && !hasSubs && (
                <span
                  aria-hidden
                  className="absolute left-[0.515625rem] top-6 h-2 w-[1.5px] transition-colors duration-300"
                  style={{ background: step.status === "done" ? BLUE : LINE }}
                />
              )}

              <div className="flex h-8 items-center">
                <span className="flex w-[1.125rem] shrink-0 justify-center">
                  <Node status={step.status} />
                </span>
                <span className="sr-only">{statusLabel[step.status]}: </span>
                {step.icon && (
                  <span
                    aria-hidden
                    className={cn(
                      "ml-[0.8125rem] flex size-[1.375rem] shrink-0 items-center justify-center rounded-full border border-line bg-[#19191b] text-fg [&_svg]:size-3",
                      (step.status === "pending" || step.status === "approval") && "[&_svg]:opacity-60",
                    )}
                  >
                    {step.icon}
                  </span>
                )}
                <span
                  className={cn(
                    "ml-[0.3125rem] min-w-0 flex-1 truncate text-[0.8125rem]",
                    running ? "text-[#f2f2f4]" : step.status === "done" ? "text-[#b4b4b6]" : "text-[#909092]",
                  )}
                >
                  {step.label}
                </span>
                {running && step.activity && (
                  <span
                    key={step.activity}
                    className="ml-2 shrink-0 animate-shimmer bg-clip-text text-[0.75rem] font-medium text-transparent motion-reduce:animate-none"
                    style={{
                      backgroundImage: `linear-gradient(90deg, ${BLUE} 35%, #25527d 50%, ${BLUE} 65%)`,
                      backgroundSize: "200% 100%",
                    }}
                  >
                    {step.activity}
                  </span>
                )}
                {running && step.elapsedSeconds !== undefined && (
                  <span className="ml-[0.4375rem] shrink-0 text-[0.75rem] text-[#676769]">
                    <Timer seconds={step.elapsedSeconds} tick={tick} />
                  </span>
                )}
                {step.status === "done" && step.duration && (
                  <span className="ml-2 shrink-0 text-[0.75rem] tabular-nums text-[#676769]">{step.duration}</span>
                )}
                {step.status === "approval" && (
                  <span className="ml-2 inline-flex h-5 shrink-0 items-center rounded-[0.3125rem] bg-[#3b2e26] px-[0.4375rem] text-[0.75rem] font-medium text-[#ffbb6d]">
                    {step.badge ?? "Approval"}
                  </span>
                )}
              </div>

              {hasSubs && (
                <div className="relative py-[0.125rem]">
                  {/* branch line: curve out, run down, curve back */}
                  <svg aria-hidden viewBox="0 0 24 15" className="absolute -top-2 left-0 h-[0.9375rem] w-6" fill="none">
                    <path d="M9 0C9 9 21 5 21 15" stroke={LINE} strokeWidth="1.5" />
                  </svg>
                  <span aria-hidden className="absolute left-[1.265625rem] top-[0.4375rem] w-[1.5px]" style={{ background: LINE, bottom: last ? 14 : 7 }} />
                  {!last && (
                    <svg aria-hidden viewBox="0 0 24 15" className="absolute -bottom-2 left-0 h-[0.9375rem] w-6" fill="none">
                      <path d="M21 0C21 10 9 6 9 15" stroke={LINE} strokeWidth="1.5" />
                    </svg>
                  )}
                  {running && !reduced && (
                    <svg
                      key={subs.length}
                      aria-hidden
                      className="absolute -top-2 left-0 w-6 overflow-visible"
                      style={{ height: 24 * subs.length - 2 }}
                      viewBox={`0 0 24 ${24 * subs.length - 2}`}
                      fill="none"
                    >
                      <motion.path
                        d={`M9 0C9 9 21 5 21 15L21 ${24 * subs.length - 2}`}
                        pathLength={100}
                        stroke={BLUE}
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeDasharray="26 200"
                        initial={{ strokeDashoffset: 27, opacity: 0 }}
                        animate={{ strokeDashoffset: [27, -100], opacity: [0, 1, 1, 0] }}
                        transition={{ duration: 0.75, ease: "easeInOut", repeat: Infinity, repeatDelay: 1.55, delay: 0.3, times: [0, 0.1, 0.8, 1] }}
                      />
                    </svg>
                  )}
                  <ul>
                    <AnimatePresence initial={false}>
                      {subs.map((sub, k) => {
                        const live = running && k === subs.length - 1;
                        return (
                          <motion.li
                            key={sub.id}
                            initial={reduced ? false : { height: 0, opacity: 0 }}
                            animate={{ height: 24, opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease }}
                            className="relative flex h-6 items-center overflow-visible pl-[2.375rem]"
                          >
                            <span
                              aria-hidden
                              className="absolute left-[1.1875rem] top-1/2 size-1 -translate-y-1/2 rounded-full transition-colors duration-300"
                              style={{ background: live ? BLUE : "#606062" }}
                            >
                              {live && !reduced && (
                                <motion.span
                                  className="absolute -inset-[0.1875rem] rounded-full border"
                                  style={{ borderColor: BLUE }}
                                  animate={{ scale: [0.5, 1.5], opacity: [0.9, 0] }}
                                  transition={{ duration: 1.1, ease: "easeOut", repeat: Infinity, repeatDelay: 1.2 }}
                                />
                              )}
                            </span>
                            <span
                              className={cn(
                                "min-w-0 flex-1 truncate text-[0.75rem] transition-colors duration-300",
                                live ? "text-[#b4b4b6]" : "text-[#929294]",
                              )}
                            >
                              {sub.label}
                            </span>
                            {sub.meta && <span className="ml-2 shrink-0 text-[0.6875rem] tabular-nums text-[#676769]">{sub.meta}</span>}
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
