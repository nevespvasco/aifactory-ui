import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ThinkingSource {
  /** Stable key. */
  id: string;
  /** Chip text, e.g. "Slack – #team-offsite". */
  label: string;
  /** 14px icon tile rendered before the label. */
  icon?: ReactNode;
  /** Optional link; the chip becomes an anchor. */
  href?: string;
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
  /** Header timer, e.g. "7s". */
  seconds: (seconds: number) => ReactNode;
}

const defaultLabels: ThinkingStateLabels = {
  thinking: "Thinking",
  searching: "Searching",
  searched: "Searched",
  sources: "Sources",
  more: (n) => `+${n} more`,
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
  /** Override any UI text. */
  labels?: Partial<ThinkingStateLabels>;
}

const ACTIVE_BLUE = "#58b0fa";
const START_DELAY = 120;
const SOURCE_DELAY = 250;

const KEYFRAMES =
  "@keyframes thinking-state-in{from{opacity:0;filter:blur(6px)}to{opacity:1;filter:blur(0)}}" +
  "@keyframes thinking-state-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}" +
  "@keyframes thinking-state-shimmer{from{background-position:100% 0}to{background-position:0% 0}}" +
  "@keyframes thinking-state-twinkle{0%,100%{opacity:.22}50%{opacity:.95}}" +
  "@keyframes thinking-state-pulse{0%,100%{width:4px;height:4px;border-radius:2px}50%{width:6px;height:6px;border-radius:1.5px}}";

const ENTER = "animate-[thinking-state-in_0.4s_var(--ease-out-quint)_both]";

/** Text with a highlight sweeping left to right; static when `active` is false. */
function Shimmer({ active, children, className }: { active: boolean; children: ReactNode; className?: string }) {
  if (!active) return <span className={cn("text-[#b5b5b7]", className)}>{children}</span>;
  return (
    <span
      className={cn(
        className,
        "bg-clip-text text-transparent animate-[thinking-state-shimmer_1.6s_linear_infinite] motion-reduce:animate-none",
      )}
      style={{
        backgroundImage: "linear-gradient(90deg, #77777c 0%, #77777c 37%, #ffffff 46%, #ffffff 54%, #77777c 63%, #77777c 100%)",
        backgroundSize: "300% 100%",
        backgroundPosition: "100% 0",
      }}
    >
      {children}
    </span>
  );
}

/** 3x3 dot grid; the dots twinkle while thinking. */
function ThinkingIcon({ active }: { active: boolean }) {
  return (
    <span aria-hidden className="grid size-[0.78125rem] grid-cols-3 gap-px">
      {Array.from({ length: 9 }, (_, i) => {
        const delay = (((Math.floor(i / 3) + (i % 3)) * 0.18 + ((i * 7) % 5) * 0.07) % 1.4).toFixed(2);
        return (
          <span
            key={i}
            className={cn("rounded-[1px]", active && "animate-[thinking-state-twinkle_1.4s_ease-in-out_infinite]")}
            style={
              active
                ? { backgroundColor: ACTIVE_BLUE, animationDelay: `-${delay}s` }
                : { backgroundColor: "#6f6f75", opacity: 0.7 }
            }
          />
        );
      })}
    </span>
  );
}

/** Globe with a magnifier (lucide "earth" with the search lens cut into its edge). */
function SearchGlobeIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-4 text-[#b5b5b7]"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 3.34V5a3 3 0 0 0 3 3 2 2 0 0 1 2 2c0 1.1.9 2 2 2a2 2 0 0 0 2-2c0-1.1.9-2 2-2h3.17" />
      <path d="M11 21.95V18a2 2 0 0 0-2-2 2 2 0 0 1-2-2v-1a2 2 0 0 0-2-2H2.05" />
      <path d="M13.6 21.87A10 10 0 1 1 21.87 13.6" />
      <circle cx="18" cy="18" r="3" />
      <path d="m22 22-1.8-1.8" />
    </svg>
  );
}

function StepDot({ state }: { state: "active" | "done" }) {
  if (state === "done") return <span aria-hidden className="size-1 rounded-full bg-[#676769]" />;
  return (
    <span
      aria-hidden
      className="block size-[0.3125rem] rounded-[1.5px] animate-[thinking-state-pulse_1.1s_ease-in-out_infinite]"
      style={{ backgroundColor: ACTIVE_BLUE }}
    />
  );
}

function SourceChip({ source }: { source: ThinkingSource }) {
  const body = (
    <>
      {source.icon && (
        <span aria-hidden className="flex size-3.5 shrink-0 items-center justify-center overflow-hidden rounded-[0.1875rem]">
          {source.icon}
        </span>
      )}
      <span className="truncate">{source.label}</span>
    </>
  );
  const cls =
    "inline-flex h-[1.65625rem] max-w-full items-center gap-1.5 rounded-[0.375rem] border border-line bg-[#1c1c1e] pl-1.5 pr-[0.4375rem] " +
    "text-xs leading-none text-fg shadow-card";
  return source.href ? (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      className={cn(cls, "transition-colors duration-150 hover:border-line-strong hover:bg-raised")}
    >
      {body}
    </a>
  ) : (
    <span className={cls}>{body}</span>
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
  sourceStagger = 150,
  searchDuration = 2200,
  stepDuration = 1250,
  onActiveStepChange,
  labels: labelOverrides,
  className,
  ...props
}: ThinkingStateProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  // api-audit-ignore mirror-state `t` is the auto-play clock (an animation phase); `autoPlay` only picks its first frame, `activeStep` / `elapsed` are the controlled values.
  const [t, setT] = useState(autoPlay ? -1 : Infinity);
  const startRef = useRef(0);

  useEffect(() => {
    if (!autoPlay) {
      setT(Infinity);
      return;
    }
    startRef.current = performance.now();
    setT(0);
    const id = window.setInterval(() => setT(performance.now() - startRef.current), 50);
    return () => window.clearInterval(id);
  }, [autoPlay]);

  const visible = sources.slice(0, maxSources);
  const hidden = Math.max(0, sources.length - visible.length);
  const chipCount = visible.length + (hidden > 0 ? 1 : 0);

  let step: number;
  let shownChips: number;
  let started: boolean;
  if (autoPlay) {
    started = t >= START_DELAY;
    shownChips = t < SOURCE_DELAY ? 0 : Math.min(chipCount, Math.floor((t - SOURCE_DELAY) / sourceStagger) + 1);
    step = t < searchDuration ? -1 : Math.min(steps.length - 1, Math.floor((t - searchDuration) / stepDuration));
  } else {
    started = true;
    shownChips = chipCount;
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

  return (
    <div
      role="status"
      aria-live="polite"
      {...props}
      aria-busy={!complete}
      className={cn("flex w-full flex-col text-[0.8125rem] leading-5", className)}
    >
      <style>{KEYFRAMES}</style>
      <div className={cn("flex h-5 items-center gap-2.5", animateIn && ENTER)}>
        <span className="flex w-4 justify-center">
          <ThinkingIcon active={!complete} />
        </span>
        <Shimmer active={!complete} className="font-medium">
          {label ?? text.thinking}
        </Shimmer>
        <span className="tabular-nums text-subtle">{text.seconds(shownSeconds)}</span>
      </div>

      {(sources.length > 0 || searching) && (
        <div className={cn("relative mt-[1.03125rem]", animateIn && ENTER)}>
          <div className="flex h-5 items-center gap-2.5">
            <span className="flex w-4 justify-center">
              <SearchGlobeIcon />
            </span>
            <Shimmer active={searching}>
              {searching ? (searchingLabel ?? text.searching) : (searchedLabel ?? text.searched)}
            </Shimmer>
          </div>
          {!searching && (
            <span
              aria-hidden
              className={cn(
                "absolute bottom-[-0.5625rem] left-[0.46875rem] top-[1.375rem] w-px origin-top bg-line-strong",
                animateIn && "animate-[thinking-state-grow_0.4s_var(--ease-out-quint)_both]",
              )}
            />
          )}
          {chipCount > 0 && (
            <ul className="mt-[0.5625rem] flex flex-wrap gap-x-[0.3125rem] gap-y-[0.3125rem] pl-[1.625rem]" aria-label={text.sources}>
              {visible.slice(0, shownChips).map((s) => (
                <li key={s.id} className={cn("max-w-full", animateIn && ENTER)}>
                  <SourceChip source={s} />
                </li>
              ))}
              {hidden > 0 && shownChips > visible.length && (
                <li className={cn(animateIn && ENTER)}>
                  <span className="inline-flex h-[1.65625rem] items-center rounded-[0.375rem] border border-line bg-[#1c1c1e] px-2 text-xs leading-none text-fg-soft shadow-card">
                    {(formatMore ?? text.more)(hidden)}
                  </span>
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      {!searching && steps.length > 0 && (
        <ol className="mt-[0.875rem] flex flex-col gap-3">
          {steps.slice(0, Math.min(steps.length, step + 1)).map((s, i) => {
            const state = i === step ? "active" : "done";
            return (
              <li key={s.id} className={cn("relative flex h-5 items-center gap-2.5", animateIn && ENTER)}>
                {i > 0 && (
                  <span aria-hidden className="absolute left-[0.46875rem] top-[-0.78125rem] h-[0.4375rem] w-px bg-line-strong" />
                )}
                <span className="flex w-4 justify-center">
                  <StepDot state={state} />
                </span>
                <Shimmer active={state === "active"}>
                  {s.label}
                </Shimmer>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
