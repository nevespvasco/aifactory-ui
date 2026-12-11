import { useCallback, useEffect, useId, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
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
  modeSwitch: "Stack behaviour",
  stack: "stack",
  cycle: "cycle",
  issues: "Issues",
  slide: (i, n, title) => `${i} of ${n}: ${title}`,
  priorityPrefix: "Priority: ",
  priorities: { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" },
  previous: "Previous issue",
  next: "Next issue",
  issuePrefix: "Issue ",
};

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Keyframes for the glyph pulse; hoisted and de-duplicated by React. */
const GLYPH_CSS =
  "@keyframes issue-glyph-pulse{0%,45%{opacity:1}60%,85%{opacity:.22}100%{opacity:1}}";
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
  working = true,
  className,
}: {
  pattern: string[];
  color: string;
  working?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const rows = Math.max(pattern.length, 1);
  const cols = Math.max(...pattern.map((r) => r.length), 1);
  const cell = 3;
  const gap = 1.5;
  const w = cols * cell + (cols - 1) * gap;
  const h = rows * cell + (rows - 1) * gap;
  return (
    <svg aria-hidden viewBox="0 0 12 12" className={cn("size-3 shrink-0", className)}>
      <style href="issue-glyph-pulse" precedence="default">
        {GLYPH_CSS}
      </style>
      <g transform={`translate(${(12 - w) / 2} ${(12 - h) / 2})`} fill={color}>
        {pattern.flatMap((row, y) =>
          [...row.padEnd(cols, "0")].map((c, x) => {
            const lit = c === "1";
            const common = { x: x * (cell + gap), y: y * (cell + gap), width: cell, height: cell, rx: 0.5 };
            const pulse = lit && working && !reduced;
            return (
              <rect
                key={`${x}-${y}`}
                x={x * (cell + gap)}
                y={y * (cell + gap)}
                width={cell}
                height={cell}
                rx={0.5}
                opacity={lit ? 1 : 0.22}
                style={
                  pulse
                    ? { animation: `issue-glyph-pulse 1.8s ease-in-out ${(x + (rows - 1 - y)) * 0.14}s infinite` }
                    : undefined
                }
              />
            );
          }),
        )}
      </g>
    </svg>
  );
}

function PriorityBars({ priority }: { priority: IssuePriority }) {
  const { bars } = PRIORITY[priority];
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0">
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

function IssueCardBody({ issue, agentStatusLabel, t }: { issue: AgentIssue; agentStatusLabel: string; t: AgentIssueStackLabels }) {
  const RefIcon = REF_ICON[issue.refKind ?? "issue"];
  return (
    <>
      <div className="flex h-6 items-center">
        <span
          aria-hidden
          className="grid size-6 shrink-0 place-items-center rounded-sm [&_svg]:size-3.5"
          style={{ color: issue.color, background: `color-mix(in srgb, ${issue.color} 24%, #1c1c1e)` }}
        >
          {issue.icon}
        </span>
        <RefIcon aria-hidden className="ml-2.5 size-3.5 shrink-0 text-[#85858b]" strokeWidth={1.75} />
        <span className="ml-1.5 min-w-0 truncate text-[0.8125rem] font-medium tracking-[0.01em] text-[#85858b]">{issue.refLabel}</span>
        <span className="ml-auto shrink-0 pl-3 text-[0.75rem] tracking-[-0.01em] text-[#7c7c82]">{issue.time}</span>
      </div>
      <h3 className="mt-2.5 truncate text-[0.875rem] leading-5 tracking-[-0.01em] font-medium text-white">{issue.title}</h3>
      <p className="mt-1 line-clamp-2 text-[0.8125rem] leading-5 tracking-[-0.012em] text-[#9d9da2]">{issue.description}</p>
      <div className="mt-[1.125rem] flex h-5 items-center text-[0.75rem] text-[#9d9da2]">
        <span className="flex items-center gap-1.5">
          <PriorityBars priority={issue.priority} />
          <span>
            <span className="sr-only">{t.priorityPrefix}</span>
            {t.priorities[issue.priority]}
          </span>
        </span>
        {issue.stats?.map((s, i) => (
          <span
            key={i}
            title={s.title}
            className={cn("flex items-center gap-1.5 tabular-nums [&_svg]:size-3.5 [&_svg]:text-[#85858b]", s.icon || i === 0 ? "ml-2.5" : "ml-2")}
          >
            {s.icon}
            {s.label}
          </span>
        ))}
        {issue.agent && (
          <span className="ml-auto flex shrink-0 items-center gap-2 pl-3 tracking-[-0.02em] text-[#7c7c82]">
            <span>
              {issue.agent.name} {issue.agent.status ?? agentStatusLabel}
            </span>
            <IssueAgentGlyph pattern={issue.agent.pattern} color={issue.agent.color} working={issue.agent.working} />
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
  const [leaving, setLeaving] = useState<string | null>(null);
  // The dealt card snaps (no transition) to the back of the pile once it has faded out.
  const [leavingJustEnded, setLeavingJustEnded] = useState<string | null>(null);

  const go = useCallback(
    (next: number) => {
      if (n === 0) return;
      const target = ((next % n) + n) % n;
      if (target === index) return;
      // Stack mode deals the front card off the pile when moving forward.
      setLeaving(mode === "stack" && target === (index + 1) % n ? (issues[index]?.id ?? null) : null);
      setIndex(target);
    },
    [n, mode, issues, index, setIndex],
  );

  const canPrev = !disabled && n > 1;
  const canNext = canPrev;

  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => {
      setLeavingJustEnded(leaving);
      setLeaving(null);
    }, 280);
    return () => clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    if (!leavingJustEnded) return;
    const t = setTimeout(() => setLeavingJustEnded(null), 60);
    return () => clearTimeout(t);
  }, [leavingJustEnded]);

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
    "grid size-7 place-items-center rounded-md border border-line bg-[#1c1c1e] text-[#b4b4b9] shadow-card " +
    "transition-[background-color,color,transform,opacity] duration-150 ease-out-quint hover:bg-raised hover:text-fg " +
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
          className="mb-[3.25rem] flex h-7 items-center gap-0.5 rounded-md bg-[#2a2a2d] p-0.5"
        >
          {(["stack", "cycle"] as const).map((m) => (
            <ToggleGroup.Item
              key={m}
              value={m}
              className={cn(
                "h-6 rounded-sm px-3 text-[0.75rem] font-medium capitalize transition-colors duration-150 ease-out-quint",
                "text-[#9d9da2] hover:text-fg data-[state=on]:bg-[#434346] data-[state=on]:text-white data-[state=on]:shadow-card",
                "disabled:pointer-events-none",
              )}
            >
              {t[m]}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      )}

      <div
        role="group"
        aria-roledescription="carousel"
        aria-label={t.issues}
        onKeyDown={onKeyDown}
        className={cn("grid w-full @max-[22rem]:grid-cols-[minmax(0,1fr)]", hideModeSwitch && "mt-5")}
      >
        {issues.map((issue, i) => {
          // Position in the pile: 0 front, 1..2 visible behind, deeper ones hidden.
          const offset = (((i - index) % n) + n) % n;
          const front = offset === 0;
          const depth = Math.min(Math.max(offset, 0), 3);
          const dealt = leaving === issue.id && !front;
          const hidden = dealt || offset > 2;
          const interactive = front && !disabled && !!onIssueSelect;
          return (
            <div
              key={issue.id}
              id={`${uid}-${issue.id}`}
              role="group"
              aria-roledescription="slide"
              aria-label={t.slide(i + 1, n, issue.title)}
              aria-hidden={!front}
              tabIndex={interactive ? 0 : undefined}
              onClick={interactive ? () => onIssueSelect?.(issue) : undefined}
              onKeyDown={
                interactive
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onIssueSelect?.(issue);
                      }
                    }
                  : undefined
              }
              style={{
                zIndex: dealt ? n + 1 : n - offset,
                transformOrigin: "50% 0%",
                transform: dealt ? "translateY(10px)" : `translateY(${-10 * depth}px) scale(${1 - 0.053 * depth})`,
                opacity: hidden ? 0 : depth === 2 ? 0.6 : 1,
                backgroundColor: front || dealt ? "#1c1c1e" : depth === 1 ? "#1a1a1c" : "#19191a",
                transition: reduced
                  ? "none"
                  : dealt
                    ? `transform 0.26s ${EASE}, opacity 0.22s ease-out`
                    : leavingJustEnded === issue.id
                      ? "none"
                      : `transform 0.42s ${EASE}, opacity 0.3s ease-out, background-color 0.3s ease-out, border-color 0.15s`,
              }}
              className={cn(
                "col-start-1 row-start-1 rounded-2xl border border-line px-4 pt-3.5 pb-3.5 text-left",
                front ? "shadow-[0_10px_24px_-10px_rgb(0_0_0/0.55)]" : "pointer-events-none",
                dealt && "pointer-events-none",
                interactive && "cursor-pointer hover:border-line-strong",
              )}
            >
              <div
                style={{
                  opacity: front || dealt ? 1 : 0,
                  transition: reduced ? "none" : "opacity 0.25s ease-out",
                }}
              >
                <IssueCardBody issue={issue} agentStatusLabel={agentStatusLabel} t={t} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center">
        <button type="button" aria-label={t.previous} disabled={!canPrev} onClick={() => go(index - 1)} className={pagerBtn}>
          <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
        </button>
        <span aria-live="polite" className="w-[3.75rem] text-center text-[0.8125rem] text-[#7c7c82] tabular-nums">
          <span className="sr-only">{t.issuePrefix}</span>
          {n ? index + 1 : 0} / {n}
        </span>
        <button type="button" aria-label={t.next} disabled={!canNext} onClick={() => go(index + 1)} className={pagerBtn}>
          <ChevronRight aria-hidden className="size-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
