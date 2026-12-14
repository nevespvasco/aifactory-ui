import { useCallback, useEffect, useId, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { ToggleGroup } from "radix-ui";
import { ChevronLeft, ChevronRight, CircleDot, GitBranch, GitPullRequestArrow } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type IssuePriority = "low" | "medium" | "high" | "urgent";
export type IssueRefKind = "pull-request" | "branch" | "issue";
export type IssueStackMode = "stack" | "cycle";

export interface IssueAgent {
  /** Agent name, shown as "<name> <agentStatusLabel>". */
  name: string;
  /** Agent colour (any CSS colour) used by the pixel glyph. */
  color: string;
  /** Pixel glyph: rows of `1`/`0`, e.g. `["000", "101", "111"]`. Lit cells pulse while the agent works. */
  pattern: string[];
  /** Overrides the stack-wide `agentStatusLabel` for this agent, e.g. "is reviewing". */
  status?: string;
  /** Glyph colour in the light theme; defaults to `color`. */
  lightColor?: string;
  /** Set to false to stop the glyph pulsing (agent idle or finished). */
  working?: boolean;
}

export interface IssueStat {
  /** Optional 14px icon shown before the label. */
  icon?: ReactNode;
  /** Value, e.g. "78" or "+214". */
  label: ReactNode;
  /** Accessible description of the stat, e.g. "78 affected users". */
  title?: string;
}

export interface AgentIssue {
  /** Stable id. */
  id: string;
  /** Icon inside the coloured tile (14px). */
  icon: ReactNode;
  /** Tile tint (any CSS colour); the tile uses it for the icon and a translucent background. */
  color: string;
  /** What the reference points to; picks the small icon before `refLabel`. */
  refKind?: IssueRefKind;
  /** Reference text, e.g. "#412" or "feat/csv-export". */
  refLabel: string;
  /** Relative time, e.g. "4 min ago". */
  time: string;
  /** Issue title (one line). */
  title: string;
  /** Summary, clamped to two lines. */
  description: string;
  /** Priority shown as signal bars plus label. */
  priority: IssuePriority;
  /** Extra figures shown after the priority. */
  stats?: IssueStat[];
  /** Agent currently working the issue. */
  agent?: IssueAgent;
}

/** Every UI text of the stack, so it can be translated. Entries with values are functions. */
export interface AgentIssueStackLabels {
  /** Accessible name of the Stack / Cycle switch. */
  modeSwitch: string;
  /** Visible name of the `stack` mode (shown capitalised). */
  stack: string;
  /** Visible name of the `cycle` mode (shown capitalised). */
  cycle: string;
  /** Accessible name of the card carousel. */
  issues: string;
  /** Accessible name of a card; `position` starts at 1. */
  slide: (position: number, total: number, title: string) => string;
  /** Screen-reader prefix before the priority word (include the trailing space). */
  priorityPrefix: string;
  /** Priority words. */
  priorities: Record<IssuePriority, string>;
  /** Accessible name of the previous button. */
  previous: string;
  /** Accessible name of the next button. */
  next: string;
  /** Screen-reader prefix before the pager count (include the trailing space). */
  issuePrefix: string;
}

export interface AgentIssueStackProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** Issues, front to back. */
  issues: AgentIssue[];
  /** Controlled index of the front card. */
  index?: number;
  /** Initial front card when uncontrolled. */
  defaultIndex?: number;
  /** Called when the front card changes. */
  onIndexChange?: (index: number) => void;
  /** Controlled mode. `stack`: the front card is dealt off the pile (drops and fades). `cycle`: the front card lifts and tucks in at the back. Both wrap around. */
  mode?: IssueStackMode;
  /** Initial mode when uncontrolled. */
  defaultMode?: IssueStackMode;
  /** Called when the Stack / Cycle switch changes. */
  onModeChange?: (mode: IssueStackMode) => void;
  /** Clicking (or pressing Enter on) the front card also deals it off the pile. Default true. */
  advanceOnClick?: boolean;
  /** Hide the Stack / Cycle switch. */
  hideModeSwitch?: boolean;
  /** Advance to the next card on a timer. Pauses while hovered or focused. */
  autoPlay?: boolean;
  /** Time each card stays in front while auto-playing, in ms. */
  intervalMs?: number;
  /** Text after the agent name. */
  agentStatusLabel?: string;
  /** Called when the front card is activated (click, Enter or Space). */
  onIssueSelect?: (issue: AgentIssue) => void;
  /** Disables the switch, the pager and the cards. */
  disabled?: boolean;
  /** Override any UI text. */
  labels?: Partial<AgentIssueStackLabels>;
}

const defaultLabels: AgentIssueStackLabels = {
  modeSwitch: "Layout",
  stack: "Stack",
  cycle: "Cycle",
  issues: "Issues the agents found",
  slide: (i, n, title) => `${i} of ${n}: ${title}`,
  priorityPrefix: "Priority: ",
  priorities: { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" },
  previous: "Previous issue",
  next: "Next issue",
  issuePrefix: "Issue ",
};

/** Keyframes for the glyph pulse; hoisted and de-duplicated by React. */
const GLYPH_CSS = "@keyframes ui-aisc-pixel{0%,100%{opacity:1}50%{opacity:.2}}";
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
/** Opacity of the card at each depth in the pile; deeper cards are hidden. */
const DEPTH_OPACITY = [1, 0.85, 0.6, 0.35];
const PRIORITY: Record<IssuePriority, { bars: number }> = {
  low: { bars: 1 },
  medium: { bars: 2 },
  high: { bars: 3 },
  urgent: { bars: 3 },
};

/** 12px pixel-dot agent glyph: a 3x3 grid whose lit cells pulse in a wave while the agent works. */
export function IssueAgentGlyph({
  pattern,
  color,
  lightColor,
  working = true,
  className,
}: {
  pattern: string[];
  color: string;
  lightColor?: string;
  working?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const cols = Math.max(...pattern.map((r) => r.length), 1);
  return (
    <span
      aria-hidden
      className={cn("grid size-3 shrink-0 content-center justify-center gap-[1.5px]", className)}
      style={{ gridTemplateColumns: `repeat(${cols}, 3px)`, gridAutoRows: "3px" }}
    >
      <style href="ui-aisc-pixel" precedence="default">
        {GLYPH_CSS}
      </style>
      {pattern.flatMap((row, y) =>
        [...row.padEnd(cols, "0")].map((c, x) => {
          const lit = c === "1";
          const pulse = lit && working && !reduced;
          return (
            <i
              key={`${x}-${y}`}
              className="block rounded-[1px] bg-[var(--glyph)] light:bg-[var(--glyph-light)]"
              style={{
                ["--glyph" as string]: `color-mix(in srgb, ${color} 85%, transparent)`,
                ["--glyph-light" as string]: `color-mix(in srgb, ${lightColor ?? color} 85%, transparent)`,
                opacity: lit ? undefined : 0.15,
                animation: pulse ? `ui-aisc-pixel 1.2s ease-in-out ${(x + y) * 0.12}s infinite both` : undefined,
              }}
            />
          );
        }),
      )}
    </span>
  );
}

function PriorityBars({ priority }: { priority: IssuePriority }) {
  const { bars } = PRIORITY[priority];
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0 text-white/70">
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1.5 + i * 4}
          y={9 - i * 2.5}
          width={3}
          height={3.5 + i * 2.5}
          rx={1}
          fill={priority === "urgent" ? "var(--color-danger)" : "currentColor"}
          opacity={i < bars ? 1 : 0.35}
        />
      ))}
    </svg>
  );
}

const REF_ICON: Record<IssueRefKind, typeof GitBranch> = {
  "pull-request": GitPullRequestArrow,
  branch: GitBranch,
  issue: CircleDot,
};

function IssueTile({ issue }: { issue: AgentIssue }) {
  return (
    <span
      aria-hidden
      className="grid size-6 shrink-0 place-items-center rounded-[7px] bg-[color-mix(in_srgb,var(--tile)_20%,transparent)] text-white/62 light:bg-[color-mix(in_srgb,var(--tile)_12%,transparent)] [&_svg]:size-3.5"
      style={{ ["--tile" as string]: issue.color }}
    >
      {issue.icon}
    </span>
  );
}

function IssueRef({ issue, className }: { issue: AgentIssue; className?: string }) {
  const RefIcon = REF_ICON[issue.refKind ?? "issue"];
  return (
    <span className={cn("flex min-w-0 items-center", className)}>
      <RefIcon aria-hidden className="size-3.5 shrink-0 text-white/50" strokeWidth={1.75} />
      <span className="ml-1 min-w-0 truncate text-xs font-medium tracking-[-0.15px] tabular-nums text-white/50 light:text-black/60">{issue.refLabel}</span>
    </span>
  );
}

function IssueCardBody({ issue, agentStatusLabel, t, active }: { issue: AgentIssue; agentStatusLabel: string; t: AgentIssueStackLabels; active: boolean }) {
  return (
    <>
      <div className="flex h-6 items-center">
        <IssueTile issue={issue} />
        <IssueRef issue={issue} className="ml-2" />
        <span className="ml-auto shrink-0 pl-3 text-xs tracking-[-0.15px] text-white/50 light:text-black/60">{issue.time}</span>
      </div>
      <h3 className="mt-2.5 truncate text-[0.875rem] font-medium leading-5 tracking-[-0.15px] text-white">{issue.title}</h3>
      <p className="mt-1 line-clamp-2 text-[0.8125rem] leading-5 tracking-[-0.15px] text-white/62">{issue.description}</p>
      <div className="mt-[1.125rem] flex h-5 items-center text-[0.75rem] text-white/62">
        <span className="flex items-center gap-1.5">
          <PriorityBars priority={issue.priority} />
          <span role="img" aria-label={`${t.priorityPrefix}${t.priorities[issue.priority]}`} className="tracking-[-0.15px]">
            {t.priorities[issue.priority]}
          </span>
        </span>
        {issue.stats?.map((s, i) => (
          <span
            key={i}
            title={s.title}
            className={cn("flex items-center gap-1 tracking-[-0.15px] tabular-nums [&_svg]:size-3.5 [&_svg]:text-white/50", s.icon || i === 0 ? "ml-2.5" : "ml-2")}
          >
            {s.icon}
            {s.label}
          </span>
        ))}
        {issue.agent && (
          <span className="ml-auto flex shrink-0 items-center gap-2 pl-3 tracking-[-0.15px] text-white/50 light:text-black/60">
            <span>
              {issue.agent.name} {issue.agent.status ?? agentStatusLabel}
            </span>
            <IssueAgentGlyph pattern={issue.agent.pattern} color={issue.agent.color} lightColor={issue.agent.lightColor} working={active && issue.agent.working} className="mr-0.5" />
          </span>
        )}
      </div>
    </>
  );
}

/**
 * Pile of issues that agents are working on. The front card shows the issue; a pager (or auto-play)
 * deals it off the pile (`stack`) or sends it to the back (`cycle`).
 */
export function AgentIssueStack({
  issues,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
  mode: modeProp,
  defaultMode = "stack",
  onModeChange,
  hideModeSwitch = false,
  advanceOnClick = true,
  autoPlay = false,
  intervalMs = 3400,
  agentStatusLabel = "is on it",
  onIssueSelect,
  disabled = false,
  labels: labelOverrides,
  className,
  ...props
}: AgentIssueStackProps) {
  const t = { ...defaultLabels, ...labelOverrides, priorities: { ...defaultLabels.priorities, ...labelOverrides?.priorities } };
  const reduced = useReducedMotion();
  const n = issues.length;
  const uid = useId();
  const [rawIndex, setIndex] = useControllableState({ value: indexProp, defaultValue: defaultIndex, onChange: onIndexChange });
  const [mode, setModeValue] = useControllableState<IssueStackMode>({ value: modeProp, defaultValue: defaultMode, onChange: onModeChange });
  const [paused, setPaused] = useState(false);
  const index = Math.min(Math.max(rawIndex, 0), Math.max(n - 1, 0));

  // The card just dealt off the pile (stack mode, forward) leaves faster than the others move.
  const [dealt, setDealt] = useState<string | null>(null);

  const go = useCallback(
    (next: number) => {
      if (n === 0) return;
      const target = ((next % n) + n) % n;
      if (target === index) return;
      setDealt(mode === "stack" && target === (index + 1) % n ? (issues[index]?.id ?? null) : null);
      setIndex(target);
    },
    [n, mode, issues, index, setIndex],
  );

  useEffect(() => {
    if (!dealt) return;
    const id = setTimeout(() => setDealt(null), 300);
    return () => clearTimeout(id);
  }, [dealt]);

  const cycle = mode === "cycle";
  const canPrev = !disabled && n > 1;
  const canNext = canPrev;

  useEffect(() => {
    if (!autoPlay || paused || disabled || n < 2) return;
    const t = setTimeout(() => go(index + 1), intervalMs);
    return () => clearTimeout(t);
  }, [autoPlay, paused, disabled, n, index, intervalMs, go]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === "ArrowRight" && canNext) go(index + 1);
    else if (e.key === "ArrowLeft" && canPrev) go(index - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(n - 1);
    else return;
    e.preventDefault();
  };

  const setMode = (m: string) => {
    if (m !== "stack" && m !== "cycle") return;
    setModeValue(m);
  };

  const pagerBtn =
    "grid size-7 place-items-center rounded-[6px] bg-surface text-white/62 ring-card-soft " +
    "transition-[background-color,color,transform,opacity] hover:text-white/90 " +
    "active:scale-[0.94] disabled:pointer-events-none disabled:opacity-40";

  return (
    <div
      {...props}
      className={cn("@container flex w-[22.5rem] max-w-full flex-col items-center", disabled && "opacity-60", className)}
      onPointerEnter={(e) => {
        setPaused(true);
        props.onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        setPaused(false);
        props.onPointerLeave?.(e);
      }}
      onFocus={(e) => {
        setPaused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setPaused(false);
        props.onBlur?.(e);
      }}
    >
      {!hideModeSwitch && (
        <ToggleGroup.Root
          type="single"
          value={mode}
          onValueChange={setMode}
          disabled={disabled}
          aria-label={t.modeSwitch}
          className="mb-6 flex h-7 items-center gap-0.5 rounded-[8px] bg-white/6 p-0.5"
        >
          {(["stack", "cycle"] as const).map((m) => (
            <ToggleGroup.Item
              key={m}
              value={m}
              className={cn(
                "h-6 rounded-[6px] px-3 text-[0.75rem] font-medium capitalize",
                "text-white/50 light:text-black/60 hover:text-white/90 data-[state=on]:bg-white/12 data-[state=on]:text-white/90 light:data-[state=on]:bg-[#fff] light:data-[state=on]:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.08)]",
                "disabled:pointer-events-none",
              )}
            >
              {t[m]}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      )}

      <div
        key={mode}
        role="region"
        tabIndex={0}
        aria-roledescription="carousel"
        aria-label={t.issues}
        onKeyDown={onKeyDown}
        style={{ height: cycle ? 269 : 194, transition: reduced ? "none" : `height 0.42s ${EASE}` }}
        className="relative w-full"
      >
        {issues.map((issue, i) => {
          // Stack: 0 front, 1..3 visible behind, deeper ones hidden at the last slot.
          // Cycle: 0 front, the next issue peeks above, the previous one below.
          const offset = (((i - index) % n) + n) % n;
          const front = offset === 0;
          const above = offset <= n / 2;
          const depth = Math.min(offset, 3);
          const hidden = cycle ? offset > 1 && offset < n - 1 : offset > 3;
          const compact = cycle && !front;
          const interactive = !disabled && (front ? !!onIssueSelect || (advanceOnClick && !cycle) : compact && !hidden);
          const select = () => {
            if (!front) return go(i);
            onIssueSelect?.(issue);
            if (advanceOnClick && !cycle) go(index + 1);
          };
          const place: CSSProperties = cycle
            ? front
              ? { top: 52.5, left: 0, right: 0, height: 164, transform: "none", opacity: 1 }
              : { top: above ? 0 : 224, left: 13.5, right: 13.5, height: 45, transform: "none", opacity: hidden ? 0 : 1 }
            : {
                top: 30,
                left: 0,
                right: 0,
                height: 164,
                transform: `translateY(${-10 * depth}px) scale(${1 - 0.05 * depth})`,
                opacity: hidden ? 0 : DEPTH_OPACITY[depth],
              };
          return (
            <article
              key={issue.id}
              id={`${uid}-${issue.id}`}
              role="group"
              aria-roledescription="slide"
              aria-label={t.slide(i + 1, n, issue.title)}
              aria-hidden={cycle ? hidden : !front}
              tabIndex={interactive ? 0 : undefined}
              onClick={interactive ? select : undefined}
              onKeyDown={
                interactive
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        select();
                      }
                    }
                  : undefined
              }
              style={{
                ...place,
                zIndex: n - offset,
                transformOrigin: "50% 0%",
                transition: reduced
                  ? "none"
                  : dealt === issue.id
                    ? `transform 0.28s ${EASE}, opacity 0.22s ease`
                    : `transform 0.42s ${EASE}, top 0.42s ${EASE}, height 0.42s ${EASE}, left 0.42s ${EASE}, right 0.42s ${EASE}, opacity 0.32s ease, box-shadow 0.32s ease`,
              }}
              className={cn(
                "absolute overflow-hidden bg-surface text-left",
                compact ? "rounded-xl" : "rounded-[14px]",
                front ? "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_10px_28px_-12px_rgb(0_0_0/0.7)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.07),0_10px_28px_-12px_rgb(0_0_0/0.16),0_1px_2px_rgb(0_0_0/0.05)]" : "ring-card-soft",
                !interactive && "pointer-events-none",
                interactive && "cursor-pointer",
              )}
            >
              <div
                className="absolute inset-0 px-4 py-3.5"
                style={{ opacity: front ? 1 : 0, transition: reduced ? "none" : "opacity 0.24s ease" }}
              >
                <IssueCardBody issue={issue} agentStatusLabel={agentStatusLabel} t={t} active={!hidden} />
              </div>
              <div
                aria-hidden
                className="absolute inset-0 flex items-center gap-2 px-2.5"
                style={{ opacity: compact ? 1 : 0, transition: reduced ? "none" : "opacity 0.24s ease" }}
              >
                <IssueTile issue={issue} />
                <span className="min-w-0 flex-1 truncate text-[0.875rem] font-medium leading-5 text-white">{issue.title}</span>
                <IssueRef issue={issue} className="max-w-[7.5rem] shrink-0" />
              </div>
            </article>
          );
        })}
        {cycle && n > 0 && (
          <span aria-live="polite" className="sr-only">
            {t.slide(index + 1, n, issues[index]?.title ?? "")}
          </span>
        )}
      </div>

      {!cycle && (
        <div className="mt-3.5 flex items-center">
          <button type="button" aria-label={t.previous} disabled={!canPrev} onClick={() => go(index - 1)} className={pagerBtn}>
            <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
          </button>
          <span role="status" aria-label={`${t.issuePrefix}${n ? index + 1 : 0} / ${n}`} className="w-[3.75rem] text-center text-xs tracking-[-0.15px] text-white/50 light:text-black/60 tabular-nums">
            {n ? index + 1 : 0} / {n}
          </span>
          <button type="button" aria-label={t.next} disabled={!canNext} onClick={() => go(index + 1)} className={pagerBtn}>
            <ChevronRight aria-hidden className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
}
