import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ChevronDown, Earth } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ThinkingSource {
  /** Stable key. */
  id: string;
  /** Chip text, e.g. "Slack – #team-offsite". */
  label: string;
  /** 14px icon tile rendered before the label. */
  icon?: ReactNode;
  /** Optional link; the chip becomes an anchor. */
  href?: string;
  /** Address shown to assistive technology after the label, e.g. "slack.com". */
  domain?: string;
}

export interface ThinkingStep {
  /** Stable key. */
  id: string;
  /** Step description, e.g. "Comparing flights and hotels". */
  label: string;
}

/** Every UI text of the thinking view, so it can be translated. */
export interface ThinkingStateLabels {
  /** Header label shown next to the timer. */
  thinking: string;
  /** Search row label while sources are still being gathered. */
  searching: string;
  /** Search row label once searching has finished. */
  searched: string;
  /** Accessible name of the source chip list. */
  sources: string;
  /** Overflow chip, e.g. "+3 more". */
  more: (hidden: number) => string;
  /** Button that collapses the expanded source list. */
  less: string;
  /** Header timer, e.g. "7s". */
  seconds: (seconds: number) => ReactNode;
}

const defaultLabels: ThinkingStateLabels = {
  thinking: "Thinking",
  searching: "Searching",
  searched: "Searched",
  sources: "Sources",
  more: (n) => `+${n} more`,
  less: "Show less",
  seconds: (n) => <>{n}s</>,
};

export interface ThinkingStateProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Header label shown next to the timer. Same as `labels.thinking`; wins when both are set. */
  label?: string;
  /** Search row label while sources are still being gathered. Same as `labels.searching`; wins when both are set. */
  searchingLabel?: string;
  /** Search row label once searching has finished. Same as `labels.searched`; wins when both are set. */
  searchedLabel?: string;
  /** Sources found by the search, shown as chips. */
  sources?: ThinkingSource[];
  /** How many source chips to show before collapsing the rest into "+N more". */
  maxSources?: number;
  /** Formats the overflow chip. Same as `labels.more`; wins when both are set. */
  formatMore?: (hidden: number) => string;
  /** Reasoning steps shown under the search block. */
  steps?: ThinkingStep[];
  /**
   * Controlled progress: `-1` = still searching, `0..steps.length-1` = that step is active,
   * `>= steps.length` = finished. Ignored while `autoPlay` runs. Defaults to finished.
   */
  activeStep?: number;
  /** Plays the recording's sequence by itself: sources stream in, then each step in turn. */
  autoPlay?: boolean;
  /** Seconds shown in the header. Counted automatically while `autoPlay` runs. */
  elapsed?: number;
  /** Delay between source chips appearing (ms, autoPlay). */
  sourceStagger?: number;
  /** When searching finishes and the first step starts (ms after mount, autoPlay). */
  searchDuration?: number;
  /** Time each step stays active before the next one starts (ms, autoPlay). */
  stepDuration?: number;
  /** Called whenever the active step changes during autoPlay. */
  onActiveStepChange?: (step: number) => void;
  /** Controlled expanded state of the source list (all sources instead of `maxSources`). */
  expanded?: boolean;
  /** Initial expanded state when uncontrolled. */
  defaultExpanded?: boolean;
  /** Called when the "+N more" chip is activated. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Controlled open state of the panel under the header. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called when the header is toggled. */
  onOpenChange?: (open: boolean) => void;
  /** Override any UI text. */
  labels?: Partial<ThinkingStateLabels>;
}

const ENTER_HEAD = "animate-[ui-in_0.42s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:6px] [--in-blur:3px]";
const ENTER = "animate-[ui-in_0.52s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:6px] [--in-blur:3px]";
const CHIP = "animate-[ui-pop_0.42s_cubic-bezier(0.22,1,0.36,1)_both] [--pop-y:4px] [--pop-from:0.92]";

/** 3x3 dot grid; the dots pulse in a diagonal wave while thinking. */
function ThinkingIcon({ active }: { active: boolean }) {
  return (
    <span aria-hidden className="grid size-4 grid-cols-[repeat(3,3px)] content-center justify-center gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn(
            "size-[3px] rounded-[1px]",
            active ? "bg-[#4fb0fe] light:bg-[#3b84e8] animate-[ui-pixel_1.2s_ease-in-out_infinite_both]" : "bg-white/[0.28]",
          )}
          style={active ? { animationDelay: `${(Math.floor(i / 3) + (i % 3)) * 0.12}s` } : undefined}
        />
      ))}
    </span>
  );
}

function StepDot({ state }: { state: "active" | "done" }) {
  if (state === "done") return <span aria-hidden className="size-[5px] rounded-[50px] bg-faint" />;
  return <span aria-hidden className="block size-1.5 animate-[ui-pulse_1s_ease-in-out_infinite] rounded-[1.5px] bg-[#4fb0fe] light:bg-[#3b84e8]" />;
}

function SourceChip({ source, delay, animate }: { source: ThinkingSource; delay: number; animate: boolean }) {
  const body = (
    <>
      {source.icon && (
        <span
          aria-hidden
          className="flex size-3.5 shrink-0 items-center justify-center overflow-hidden rounded-[4px] shadow-[0_0_0_0.5px_rgb(255_255_255/0.14)]"
        >
          {source.icon}
        </span>
      )}
      <span className="truncate">{source.label}</span>
    </>
  );
  const cls = "inline-flex h-[26px] max-w-full items-center gap-1.5 rounded-[6px] bg-surface pl-1.5 pr-2 text-xs leading-[15px] text-fg ring-card";
  const style = animate ? { animationDelay: `${delay}ms` } : undefined;
  const motion = animate ? CHIP : undefined;
  return source.href ? (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      style={style}
      className={cn(cls, motion, "group relative transition-colors duration-[160ms] ease-[ease] hover:bg-white/[0.04]")}
    >
      {body}
      {source.domain && (
        <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-[7px] [transform:translate(-50%,4px)] whitespace-nowrap rounded-[6px] bg-[#232326] px-2 py-1 text-xs leading-[15px] text-fg-soft opacity-0 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] [transition:opacity_0.14s_ease_0.25s,transform_0.2s_cubic-bezier(0.22,1,0.36,1)_0.25s] group-hover:opacity-100 group-hover:[transform:translate(-50%,0)] group-focus-visible:opacity-100 group-focus-visible:[transform:translate(-50%,0)]">
          {source.domain}
        </span>
      )}
    </a>
  ) : (
    <span style={style} className={cn(cls, motion)}>
      {body}
    </span>
  );
}

/** Live view of an assistant's reasoning: a ticking "Thinking" header, the sources a search pulled in, and a timeline of steps. */
export function ThinkingState({
  label,
  searchingLabel,
  searchedLabel,
  sources = [],
  maxSources = 4,
  formatMore,
  steps = [],
  activeStep,
  autoPlay = true,
  elapsed,
  sourceStagger = 160,
  searchDuration = 2100,
  stepDuration = 1200,
  onActiveStepChange,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  labels: labelOverrides,
  className,
  ...props
}: ThinkingStateProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  // api-audit-ignore mirror-state `t` is the auto-play clock (an animation phase); `autoPlay` only picks its first frame, `activeStep` / `elapsed` are the controlled values.
  const [t, setT] = useState(autoPlay ? 0 : Infinity);
  const startRef = useRef(0);
  const [expanded, setExpanded] = useControllableState({ value: expandedProp, defaultValue: defaultExpanded, onChange: onExpandedChange });
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const [settled, setSettled] = useState(open);
  useEffect(() => {
    if (!open) setSettled(false);
  }, [open]);

  useEffect(() => {
    if (!autoPlay) {
      setT(Infinity);
      return;
    }
    startRef.current = performance.now();
    setT(0);
    let timer = 0;
    const schedule = () => {
      const now = performance.now() - startRef.current;
      const nextSecond = (Math.floor(now / 1000) + 1) * 1000;
      const nextStep = now < searchDuration ? searchDuration : searchDuration + (Math.floor((now - searchDuration) / stepDuration) + 1) * stepDuration;
      const next = Math.min(nextSecond, nextStep);
      timer = window.setTimeout(
        () => {
          setT(Math.max(next, performance.now() - startRef.current));
          schedule();
        },
        Math.max(0, next - now),
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [autoPlay, searchDuration, stepDuration]);

  const visible = expanded ? sources : sources.slice(0, maxSources);
  const hidden = Math.max(0, sources.length - visible.length);

  let step: number;
  let started: boolean;
  if (autoPlay) {
    started = t >= 0;
    step = t < searchDuration ? -1 : Math.min(steps.length - 1, Math.floor((t - searchDuration) / stepDuration));
  } else {
    started = true;
    step = activeStep ?? steps.length;
  }
  const searching = step < 0;
  const complete = step >= steps.length;
  const seconds = autoPlay ? Math.max(0, Math.floor(t / 1000)) : (elapsed ?? 0);
  const shownSeconds = elapsed ?? seconds;
  const animateIn = autoPlay;

  const lastStep = useRef(step);
  useEffect(() => {
    if (autoPlay && lastStep.current !== step) {
      lastStep.current = step;
      onActiveStepChange?.(step);
    }
  }, [autoPlay, step, onActiveStepChange]);

  if (!started) return <div {...props} className={cn("w-full", className)} aria-busy />;

  const showPanel = sources.length > 0 || searching;

  return (
    <div aria-live="polite" {...props} aria-busy={!complete} className={cn("flex w-full flex-col text-[13px] leading-5", className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="group/head relative -mx-2 -mt-2 flex h-9 w-fit items-center gap-2.5 rounded-lg pl-2 pr-[30px] text-left outline-offset-0"
      >
        <ThinkingIcon active={!complete} />
        <span className={cn("flex items-center gap-2", animateIn && ENTER_HEAD)}>
          <span className={cn("font-medium text-muted transition-colors duration-[160ms]", open && "group-hover/head:text-fg-soft")}>
            {label ?? text.thinking}
          </span>
          <span className="tabular-nums text-faint">{text.seconds(shownSeconds)}</span>
        </span>
        <ChevronDown
          aria-hidden
          className={cn(
            "absolute right-2 top-[10px] size-4 text-white/50 transition-opacity duration-[160ms]",
            open ? "rotate-180 opacity-0 group-hover/head:opacity-60 group-focus-visible/head:opacity-60" : "opacity-100",
          )}
          strokeWidth={1.75}
        />
      </button>

      {showPanel && (
        <div
          inert={!open}
          onTransitionEnd={(e) => e.target === e.currentTarget && setSettled(open)}
          className={cn(
            "grid transition-[grid-template-rows] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <ol className={cn("flex min-h-0 flex-col pt-2", open && settled ? "overflow-visible" : "overflow-hidden")}>
            <li
              className={cn(
                "relative pb-3.5",
                !searching && "before:absolute before:left-[7.5px] before:top-[22px] before:bottom-[6px] before:w-px before:origin-top before:bg-white/[0.08]",
                animateIn && ENTER,
              )}
            >
              <div className="flex h-5 items-center gap-2.5">
                <Earth aria-hidden className="size-4 text-white/90" strokeWidth={1.75} />
                <span className={cn("transition-colors duration-300", searching ? "text-muted" : "text-fg-soft")}>
                  {searching ? (searchingLabel ?? text.searching) : (searchedLabel ?? text.searched)}
                </span>
              </div>
              {visible.length > 0 && (
                <ul className="mt-[9px] flex flex-wrap gap-1.5 pl-[26px]" aria-label={text.sources}>
                  {visible.map((s, i) => (
                    <li key={s.id} className="max-w-full">
                      <SourceChip source={s} animate={animateIn} delay={120 + (i >= maxSources ? i - maxSources : i) * sourceStagger} />
                    </li>
                  ))}
                  {expanded && sources.length > maxSources && (
                    <li>
                      <button
                        type="button"
                        onClick={() => setExpanded(false)}
                        className={cn(
                          "inline-flex h-[26px] items-center rounded-[6px] px-2 text-xs font-medium leading-[15px] text-fg-soft ring-inset-soft transition-colors duration-[160ms] hover:bg-white/[0.04] hover:text-fg",
                          animateIn && CHIP,
                        )}
                      >
                        {text.less}
                      </button>
                    </li>
                  )}
                  {hidden > 0 && (
                    <li>
                      <button
                        type="button"
                        onClick={() => setExpanded(true)}
                        style={animateIn ? { animationDelay: `${120 + visible.length * sourceStagger}ms` } : undefined}
                        className={cn(
                          "inline-flex h-[26px] items-center rounded-[6px] px-2 text-xs font-medium leading-[15px] text-fg-soft ring-inset-soft transition-colors duration-[160ms] hover:bg-white/[0.04] hover:text-fg",
                          animateIn && CHIP,
                        )}
                      >
                        {(formatMore ?? text.more)(hidden)}
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </li>
            {!searching &&
              steps.slice(0, Math.min(steps.length, step + 1)).map((s, i) => {
                const state = i === step ? "active" : "done";
                return (
                  <li key={s.id} className={cn("flex h-8 items-start gap-2.5 pt-0", i === 0 && "mt-px", animateIn && ENTER)}>
                    <span className="flex h-5 w-4 items-center justify-center">
                      <StepDot state={state} />
                    </span>
                    <span className={cn("leading-5 text-muted", state === "done" && "text-fg-soft")}>{s.label}</span>
                  </li>
                );
              })}
          </ol>
        </div>
      )}
    </div>
  );
}
