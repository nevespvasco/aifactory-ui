import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ProjectCardTone = "warning" | "success" | "info" | "danger" | "neutral";

export interface ProjectCardTask {
  /** Unique id. */
  id: string;
  /** Task label. */
  label: string;
  /** Whether the task is complete. */
  done?: boolean;
  /** Name of the member the task is assigned to (matches `ProjectCardMember.name`). */
  assignee?: string;
}

export interface ProjectCardMember {
  /** Full name (used for the accessible label and the initial). */
  name: string;
  /** Avatar background colour. */
  color?: string;
  /** Initial text colour. */
  textColor?: string;
  /** Avatar background in the light theme (defaults to `color`). */
  lightColor?: string;
  /** Initial text colour in the light theme (defaults to `textColor`). */
  lightTextColor?: string;
}

export interface ProjectCardStatus {
  /** Status label shown in the pill and in the picker. */
  label: string;
  /** Pill colour. */
  tone?: ProjectCardTone;
  /** Icon inside the pill. */
  icon?: ReactNode;
  /** Colour of the dot before the label in the picker; defaults to one per `tone`. */
  dotColor?: string;
}

export interface ProjectCardLabels {
  /** Accessible name of the header button. */
  summary: (info: { title: string; done: number; total: number; status?: string; due?: string }) => string;
  /** Accessible name of a member filter button. */
  filterMember: (name: string) => string;
  /** Footer text while a member filter is on, after the name. */
  memberProgress: (done: number, total: number) => string;
  /** Footer prefix while hovering an open task. */
  assignedTo: string;
  /** Footer prefix while hovering a finished task. */
  doneBy: string;
  /** Accessible name of the status picker. */
  statusGroup: string;
}

export interface ProjectCardProps {
  /** Project name. */
  title: string;
  /** Status label. Controlled when set. */
  status?: string;
  /** Initial status label (uncontrolled). */
  defaultStatus?: string;
  /** Fires when a status is picked. */
  onStatusChange?: (status: string) => void;
  /** Statuses offered by the pill's picker. Without any the pill is not interactive. */
  statuses?: ProjectCardStatus[];
  /** Status pill colour when `status` is not one of `statuses`. */
  statusTone?: ProjectCardTone;
  /** Icon inside the status pill when `status` is not one of `statuses`. */
  statusIcon?: ReactNode;
  /** Controlled state of the status picker. */
  statusOpen?: boolean;
  /** Initial state of the status picker (uncontrolled). */
  defaultStatusOpen?: boolean;
  /** Fires when the status picker opens or closes. */
  onStatusOpenChange?: (open: boolean) => void;
  /** Due date text next to the status. */
  due?: string;
  /** Word in front of `due` (rendered in its own span). */
  dueLabel?: string;
  /** Stacked member avatars; each one filters the checklist. */
  members?: ProjectCardMember[];
  /** Checklist revealed when the card is expanded. */
  tasks: ProjectCardTask[];
  /** Name of the member the checklist is filtered to (`null` for none). Controlled when set. */
  filter?: string | null;
  /** Initial member filter (uncontrolled). */
  defaultFilter?: string | null;
  /** Fires when the member filter changes. */
  onFilterChange?: (name: string | null) => void;
  /** Footer text; receives the number of open tasks. */
  remainingLabel?: (remaining: number) => string;
  /** Label of the footer action. */
  actionLabel?: string;
  /** Fires when the footer action is pressed. */
  onAction?: () => void;
  /** Fires when a task is toggled. */
  onTaskChange?: (id: string, done: boolean) => void;
  /** Controlled expanded state. */
  expanded?: boolean;
  /** Initial expanded state (uncontrolled). */
  defaultExpanded?: boolean;
  /** Fires when the card expands or collapses. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Expand on header click (default) or while the card is hovered/focused. */
  expandOn?: "click" | "hover";
  /** Play the opening sequence on mount: counters pop in, then the card opens to `defaultExpanded`. */
  intro?: boolean;
  /** Translatable text. */
  labels?: Partial<ProjectCardLabels>;
  /** Class for the card. */
  className?: string;
}

const defaultLabels: ProjectCardLabels = {
  summary: ({ title, done, total, status, due }) =>
    `${title}: ${done} of ${total} done${status ? `, ${status}` : ""}${due ? `, due ${due}` : ""}`,
  filterMember: (name) => `Only ${name}'s subtasks`,
  memberProgress: (done, total) => `· ${done} of ${total} done`,
  assignedTo: "Assigned to",
  doneBy: "Done by",
  statusGroup: "Status",
};

const QUINT = "cubic-bezier(0.22,1,0.36,1)";
const BLUE = "#4fb0fe";

const tones: Record<ProjectCardTone, string> = {
  warning: "bg-[#e6c24d]/[0.14] text-[#e6c24d] light:text-[#8f6c00] hover:shadow-[inset_0_0_0_0.5px_rgb(230_194_77/0.35)]",
  success: "bg-[#5fd08f]/[0.14] text-[#5fd08f] hover:shadow-[inset_0_0_0_0.5px_rgb(95_208_143/0.35)]",
  info: "bg-[#4fb0fe]/[0.14] text-[#4fb0fe] hover:shadow-[inset_0_0_0_0.5px_rgb(79_176_254/0.35)]",
  danger: "bg-[#f0867d]/[0.14] text-[#f0867d] hover:shadow-[inset_0_0_0_0.5px_rgb(240_134_125/0.35)]",
  neutral: "bg-white/8 text-white/62 hover:shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.3)]",
};

const dotColors: Record<ProjectCardTone, string> = {
  warning: "#e6c24d",
  success: "#5fc88a",
  info: "#90cdfe",
  danger: "#f0867d",
  neutral: "#b98af0",
};

const memberPalette = [
  { color: "#315432", textColor: "#b6edb7", lightColor: "#def7df", lightTextColor: "#37813a" },
  { color: "#333154", textColor: "#b9b6ed", lightColor: "#e0def7", lightTextColor: "#3c3781" },
  { color: "#313a54", textColor: "#b6c4ed", lightColor: "#dee5f7", lightTextColor: "#374b81" },
];

const avatarClass = "bg-(--av-bg) text-(--av-fg) light:bg-(--av-bg-l) light:text-(--av-fg-l)";

function avatarVars(m: ProjectCardMember, p: (typeof memberPalette)[number]): CSSProperties {
  const color = m.color ?? p.color;
  const textColor = m.textColor ?? p.textColor;
  return {
    "--av-bg": color,
    "--av-fg": textColor,
    "--av-bg-l": m.lightColor ?? (m.color ? color : p.lightColor),
    "--av-fg-l": m.lightTextColor ?? (m.textColor ? textColor : p.lightTextColor),
  } as CSSProperties;
}

const iconProps = { "aria-hidden": true, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.5 } as const;
const defaultStatuses: ProjectCardStatus[] = [
  {
    label: "To do",
    tone: "neutral",
    icon: (
      <svg {...iconProps} strokeDasharray="3.5 3.5">
        <circle cx="12" cy="12" r="9" />
      </svg>
    ),
  },
  {
    label: "In progress",
    tone: "warning",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5a4.5 4.5 0 0 1 0 9Z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: "In review",
    tone: "info",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5a4.5 4.5 0 1 1-4.5 4.5H12Z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: "Done",
    tone: "success",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.3 2.5 2.5 4.5-5" />
      </svg>
    ),
  },
];

const RING_R = 12.5;
const RING_GAP = 4.23;

function arcPath(from: number, to: number) {
  const pt = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return `${(16 + RING_R * Math.cos(rad)).toFixed(2)} ${(16 + RING_R * Math.sin(rad)).toFixed(2)}`;
  };
  return `M${pt(from)}A${RING_R} ${RING_R} 0 ${to - from > 180 ? 1 : 0} 1 ${pt(to)}`;
}

function Ring({ segments, count, shown, animate }: { segments: { done: boolean; dim: boolean; lit: boolean }[]; count: number; shown: boolean; animate: boolean }) {
  const n = segments.length;
  const pitch = 360 / Math.max(1, n);
  const gapDeg = n > 1 ? ((RING_GAP / RING_R) * 180) / Math.PI : 0;
  return (
    <>
      <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0 text-white/90">
        {segments.map((segment, i) => {
          const from = -90 + gapDeg / 2 + i * pitch;
          const to = from + pitch - gapDeg;
          return n === 1 ? (
            <circle
              key={i}
              cx="16"
              cy="16"
              r={RING_R}
              fill="none"
              strokeWidth={segment.lit ? 4 : 3}
              className={cn(segment.done ? "stroke-[#4fb0fe]" : "stroke-white/26", segment.dim && "opacity-30")}
              style={{ transition: `stroke 0.22s ease, opacity 0.22s ease, stroke-width 0.24s ${QUINT}` }}
            />
          ) : (
            <path
              key={i}
              d={arcPath(from, to)}
              fill="none"
              strokeWidth={segment.lit ? 4 : 3}
              className={cn(segment.done ? "stroke-[#4fb0fe]" : "stroke-white/26", segment.dim && "opacity-30")}
              style={{ transition: `stroke 0.22s ease, opacity 0.22s ease, stroke-width 0.24s ${QUINT}` }}
            />
          );
        })}
      </svg>
      <span
        key={count}
        className={cn(
          "absolute left-0 top-0 flex size-8 items-center justify-center text-xs font-medium tabular-nums text-white",
          !shown ? "opacity-0 [transform:scale(0.8)]" : animate && "animate-[ui-pop_0.32s_cubic-bezier(0.22,1,0.36,1)_both] [--pop-from:0.8]",
        )}
      >
        {count}
      </span>
    </>
  );
}

function Check({ checked }: { checked: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      className={cn("size-4 shrink-0", checked ? "text-white/50" : "text-white/90")}
      style={{ transition: "color 0.2s cubic-bezier(0.4,0,0.2,1)" }}
    >
      <circle
        cx="8"
        cy="8"
        r="6.25"
        strokeWidth="1.5"
        className="stroke-white/30 group-hover:stroke-white/50"
        style={{ transition: "stroke 0.16s ease" }}
      />
      <circle
        cx="8"
        cy="8"
        r="7"
        fill={BLUE}
        style={{
          transformBox: "fill-box",
          transformOrigin: "center",
          transform: checked ? "scale(1)" : "scale(0)",
          transition: `transform 0.34s ${QUINT}`,
        }}
      />
      <path
        d="M5 8l2 2 4-4"
        stroke="#fff"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={checked ? 0 : 1}
        style={{ transition: `stroke-dashoffset 0.28s ${QUINT} 0.08s` }}
      />
    </svg>
  );
}

function Collapse({
  open,
  className,
  children,
  inert,
}: {
  open: boolean;
  className?: string;
  children: ReactNode;
  inert?: boolean;
}) {
  const style: CSSProperties = {
    gridTemplateRows: open ? "1fr" : "0fr",
    opacity: open ? 1 : 0,
    transition: `grid-template-rows 0.52s ${QUINT}, opacity ${open ? "0.38s ease 0.12s" : "0.26s ease"}`,
  };
  return (
    <div className={cn("grid", className)} style={style} inert={inert ?? !open}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/** Compact project summary that expands into a task checklist with a footer action. */
export function ProjectCard({
  title,
  status,
  defaultStatus,
  onStatusChange,
  statuses = defaultStatuses,
  statusTone = "warning",
  statusIcon,
  statusOpen,
  defaultStatusOpen = false,
  onStatusOpenChange,
  due,
  dueLabel,
  members = [],
  tasks,
  filter,
  defaultFilter = null,
  onFilterChange,
  remainingLabel = (n) => `${n} left`,
  actionLabel,
  onAction,
  onTaskChange,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  expandOn = "click",
  intro = false,
  labels,
  className,
}: ProjectCardProps) {
  const text = { ...defaultLabels, ...labels };
  const panelId = useId();
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(tasks.map((t) => [t.id, !!t.done])));
  useEffect(() => setDone(Object.fromEntries(tasks.map((t) => [t.id, !!t.done]))), [tasks]);

  const [isOpen, setOpen] = useControllableState({ value: expanded, defaultValue: intro ? false : defaultExpanded, onChange: onExpandedChange });
  const [statusLabel, setStatus] = useControllableState<string | undefined>({ value: status, defaultValue: defaultStatus, onChange: (v) => v !== undefined && onStatusChange?.(v) });
  const [pickerOpen, setPickerOpen] = useControllableState({ value: statusOpen, defaultValue: defaultStatusOpen, onChange: onStatusOpenChange });
  const [member, setMember] = useControllableState<string | null>({ value: filter, defaultValue: defaultFilter, onChange: onFilterChange });
  const [previewMember, setPreviewMember] = useState<string | null>(null);
  const [hoverTask, setHoverTask] = useState<string | null>(null);
  const [counters, setCounters] = useState(!intro);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!intro) return;
    const show = setTimeout(() => setCounters(true), 288);
    const open = setTimeout(() => setOpen(defaultExpanded), 1000);
    return () => {
      clearTimeout(show);
      clearTimeout(open);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intro]);

  const animate = intro || touched;
  const count = tasks.filter((t) => done[t.id]).length;
  const hover = expandOn === "hover";
  const current = statuses.find((s) => s.label === statusLabel);
  const pillTone = current?.tone ?? statusTone;
  const pillIcon = current?.icon ?? statusIcon;
  const focusMember = previewMember ?? member;
  const inFilter = (task: ProjectCardTask, name: string | null) => name === null || task.assignee === name;
  const hovered = tasks.find((t) => t.id === hoverTask);
  const assignee = members.find((m) => m.name === hovered?.assignee);

  const memberTasks = focusMember ? tasks.filter((t) => t.assignee === focusMember) : [];
  let footer: ReactNode;
  let footerKey: string;
  if (hovered && assignee) {
    footerKey = `row-${hovered.id}-${done[hovered.id]}`;
    footer = (
      <>
        {done[hovered.id] ? text.doneBy : text.assignedTo} <span className="font-medium text-fg">{assignee.name}</span>
      </>
    );
  } else if (focusMember) {
    footerKey = `member-${focusMember}`;
    footer = (
      <>
        <span className="font-medium text-fg">{focusMember}</span>{` ${text.memberProgress(memberTasks.filter((t) => done[t.id]).length, memberTasks.length)}`}
      </>
    );
  } else {
    footerKey = "remaining";
    footer = remainingLabel(tasks.length - count);
  }

  const dueParts = due ? (dueLabel ? [dueLabel, due] : null) : null;

  return (
    <div
      className={cn("w-80 overflow-hidden rounded-[10px] bg-surface ring-card", className)}
      onMouseEnter={hover ? () => setOpen(true) : undefined}
      onMouseLeave={hover ? () => setOpen(false) : undefined}
      onFocus={hover ? () => setOpen(true) : undefined}
      onBlur={
        hover
          ? (event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
            }
          : undefined
      }
    >
      <div className="relative flex h-16 items-center gap-2.5 px-3">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-label={text.summary({ title, done: count, total: tasks.length, status: statusLabel, due: dueParts ? `${dueParts[1]}` : due })}
          onClick={() => setOpen(hover ? true : !isOpen)}
          className="absolute inset-0 focus-visible:-outline-offset-2"
        />
        <span className="pointer-events-none relative size-8 shrink-0">
          <Ring
            segments={tasks.map((t) => ({ done: !!done[t.id], dim: !inFilter(t, focusMember), lit: t.id === hoverTask }))}
            count={count}
            shown={counters}
            animate={animate}
          />
        </span>
        <span className="pointer-events-none relative min-w-0 flex-1">
          <span className="block truncate text-[0.8125rem] font-medium leading-[19px] text-white">{title}</span>
          <span className="flex items-center gap-1.5">
            {statusLabel &&
              (statuses.length > 0 ? (
                <button
                  type="button"
                  aria-expanded={pickerOpen}
                  onClick={() => setPickerOpen(!pickerOpen)}
                  className={cn(
                    isOpen ? "pointer-events-auto" : "pointer-events-none",
                    "relative inline-flex h-5 items-center gap-[5px] rounded-[5px] pl-[5px] pr-1.5 text-xs font-medium transition-shadow duration-[160ms] [&_svg]:size-3",
                    tones[pillTone],
                  )}
                >
                  {pillIcon}
                  <span>{statusLabel}</span>
                </button>
              ) : (
                <span className={cn("pointer-events-none inline-flex h-5 items-center gap-[5px] rounded-[5px] pl-[5px] pr-1.5 text-xs font-medium [&_svg]:size-3", tones[pillTone])}>
                  {pillIcon}
                  <span>{statusLabel}</span>
                </span>
              ))}
            {due && (
              <span className="pointer-events-none truncate text-xs tabular-nums text-white/50 light:text-black/60">
                {dueParts ? (
                  <>
                    <span>{`${dueParts[0]} `}</span>
                    {dueParts[1]}
                  </>
                ) : (
                  due
                )}
              </span>
            )}
          </span>
        </span>
        {members.length > 0 && (
          <span className={cn("relative flex shrink-0", !isOpen && "pointer-events-none")}>
            {members.map((m, i) => {
              const palette = memberPalette[i % memberPalette.length];
              const active = member === m.name;
              const dim = focusMember !== null && focusMember !== m.name;
              return (
                <button
                  key={m.name}
                  type="button"
                  aria-label={text.filterMember(m.name)}
                  aria-pressed={active}
                  onClick={() => setMember(active ? null : m.name)}
                  onMouseEnter={() => setPreviewMember(m.name)}
                  onMouseLeave={() => setPreviewMember(null)}
                  onFocus={() => setPreviewMember(m.name)}
                  onBlur={() => setPreviewMember(null)}
                  className={cn("relative size-5 rounded-full hover:[transform:scale(1.1)] focus-visible:[transform:scale(1.1)]", i > 0 && "-ml-[5px]")}
                  style={{
                    opacity: dim ? 0.4 : 1,
                    transition: `transform 0.24s ${QUINT}, opacity 0.22s ease`,
                  }}
                >
                  <span
                    className={cn("flex size-5 items-center justify-center rounded-[50%] text-[0.5625rem] font-medium", avatarClass)}
                    style={{
                      ...avatarVars(m, palette),
                      boxShadow: active ? `0 0 0 1.5px var(--color-surface), 0 0 0 3.5px ${BLUE}` : "0 0 0 1.5px var(--color-surface)",
                      transition: "box-shadow 0.2s ease",
                    }}
                  >
                    {m.name.charAt(0).toUpperCase()}
                  </span>
                </button>
              );
            })}
          </span>
        )}
      </div>

      <Collapse open={isOpen}>
        <div id={panelId}>
          {statuses.length > 0 && (
            <Collapse open={pickerOpen}>
              <div role="radiogroup" aria-label={text.statusGroup} className="flex gap-1 px-3 pb-3 pt-[3px]">
                {statuses.map((s) => {
                  const selected = s.label === statusLabel;
                  return (
                    <button
                      key={s.label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setStatus(s.label);
                        setPickerOpen(false);
                      }}
                      className={cn(
                        "flex h-6 items-center gap-[5px] rounded-[6px] pl-1.5 pr-[7px] text-xs font-medium ring-inset-soft transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40",
                        selected ? "bg-white/8 text-white/90" : "text-white/62",
                      )}
                    >
                      <span aria-hidden className="size-1.5 rounded-[1.5px]" style={{ background: s.dotColor ?? dotColors[s.tone ?? statusTone] }} />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </Collapse>
          )}
          <ul className="mx-1.5 border-t border-white/8 py-1.5">
            {tasks.map((task) => {
              const checked = !!done[task.id];
              const owner = members.find((m) => m.name === task.assignee);
              const ownerIndex = owner ? members.indexOf(owner) : 0;
              const palette = memberPalette[ownerIndex % memberPalette.length];
              return (
                <li key={task.id} className="list-none">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => {
                      setDone((prev) => ({ ...prev, [task.id]: !checked }));
                      setTouched(true);
                      onTaskChange?.(task.id, !checked);
                    }}
                    onMouseEnter={() => setHoverTask(task.id)}
                    onMouseLeave={() => setHoverTask(null)}
                    onFocus={() => setHoverTask(task.id)}
                    onBlur={() => setHoverTask(null)}
                    className={cn(
                      "group flex h-8 w-full items-center gap-2.5 rounded-[6px] px-1.5 text-left text-[0.8125rem] hover:bg-white/4",
                      checked ? "tabular-nums text-white/50 light:text-black/60" : "text-white/90",
                      !inFilter(task, focusMember) && "opacity-35",
                    )}
                    style={{ transition: "background-color 0.09s ease-out, color 0.2s ease, opacity 0.22s ease" }}
                  >
                    <Check checked={checked} />
                    <span className="min-w-0 flex-1 truncate [transition:color_0.2s_cubic-bezier(0.4,0,0.2,1)]">{task.label}</span>
                    {owner && (
                      <span
                        aria-hidden
                        className={cn("flex size-[18px] shrink-0 [transform:translateX(4px)] items-center justify-center rounded-[50%] text-[8px] font-medium opacity-0 group-hover:[transform:none] group-hover:opacity-100 group-focus-visible:[transform:none] group-focus-visible:opacity-100", avatarClass)}
                        style={{
                          ...avatarVars(owner, palette),
                          transition: `opacity 0.2s ease, transform 0.24s ${QUINT}`,
                        }}
                      >
                        {owner.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </Collapse>
      <Collapse open={isOpen}>
        <div className="flex h-11 items-center justify-between border-t border-white/8 pl-3 pr-2">
          <span
            key={footerKey}
            className={cn("text-xs tabular-nums text-white/50 light:text-black/60", !counters ? "opacity-0 [transform:translateY(3px)] [filter:blur(0px)]" : animate && "animate-[ui-in_0.28s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:3px]")}
          >
            {footer}
          </span>
          {actionLabel && (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex h-7 items-center gap-1 rounded-[6px] bg-white/90 pl-2.5 pr-[7px] text-[0.8125rem] font-medium text-surface transition-[background-color,transform] duration-150 ease-out-quint hover:bg-white active:scale-[0.97]"
            >
              <span>{actionLabel}</span>
              <ArrowRight aria-hidden className="size-3 stroke-[2.25]" />
            </button>
          )}
        </div>
      </Collapse>
    </div>
  );
}
