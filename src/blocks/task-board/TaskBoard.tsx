/**
 * Kanban task board with breadcrumb, search, filter and compact toggle.
 * Reuses: Avatar (assignees, photos replaced by tone-only placeholders) and Button (filter / compact).
 * Columns, cards and the search field are block-specific markup.
 */
import { useMemo, useState, type ReactNode } from "react";
import { CheckSquare2, Clock, Eye, GitPullRequest, LayoutPanelTop, ListFilter, Search, Square, Star } from "lucide-react";
import { Avatar, type AvatarTone } from "@/components/avatar";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";

export type TaskStatus = "todo" | "in-review" | "in-progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface TaskLabel {
  name: string;
  /** Dot colour. */
  color: string;
}

export interface TaskCardData {
  id: string;
  /** Ticket key, e.g. `NW-214`. */
  key: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** T-shirt estimate shown in the meta line. */
  estimate?: string;
  /** Creation date, already formatted. */
  created: string;
  labels?: TaskLabel[];
  /** Copy for the empty label row. */
  noLabelsText?: string;
  /** Due / overdue chip (`warn`) or quiet age (`quiet`). */
  due?: { label: string; tone: "warn" | "quiet" };
  /** Sub-task progress, e.g. `2/4`. */
  progress?: string;
  /** Pull request reference, e.g. `#412`. */
  pullRequest?: string;
  /** Assignee placeholder tone. */
  assignee?: { name: string; tone?: AvatarTone };
}

export interface TaskColumnData {
  status: TaskStatus;
  title: string;
}

export interface TaskBoardProps {
  /** Breadcrumb trail; the last item is emphasised. */
  breadcrumb: string[];
  columns: TaskColumnData[];
  tasks: TaskCardData[];
  /** Text of the task counter, e.g. `11 tasks`. Defaults to the number of matching tasks. */
  countLabel?: string;
  searchPlaceholder?: string;
  filterLabel?: string;
  compactLabel?: string;
  onFilter?: () => void;
  onTaskOpen?: (task: TaskCardData) => void;
  className?: string;
}

const statusLabel: Record<TaskStatus, string> = { todo: "Todo", "in-review": "In review", "in-progress": "In progress", done: "Done" };
const statusIcon: Record<TaskStatus, ReactNode> = {
  todo: <Square />,
  "in-review": <Eye />,
  "in-progress": <Clock />,
  done: <CheckSquare2 className="fill-current text-[#9b9ba0] [&_path]:stroke-[#1c1c1e]" />,
};

const prio: Record<TaskPriority, { on: number; color: string }> = {
  low: { on: 1, color: "#6f93c8" },
  medium: { on: 2, color: "#e8b63c" },
  high: { on: 3, color: "#ef5a4c" },
};

function Priority({ level }: { level: TaskPriority }) {
  const { on, color } = prio[level];
  return (
    <svg role="img" aria-label={`${level} priority`} viewBox="0 0 7 6" className="h-[0.375rem] w-[0.4375rem]">
      {[0, 1, 2].map((i) => (
        <rect key={i} x={i * 2.5} y={4 - i * 2} width="1.6" height={2 + i * 2} rx=".4" fill={i < on ? color : "#44444a"} />
      ))}
    </svg>
  );
}

function Card({ task, compact, onOpen }: { task: TaskCardData; compact: boolean; onOpen?: (t: TaskCardData) => void }) {
  const meta = [task.key, task.estimate && `Estimate ${task.estimate}`, `Created ${task.created}`].filter(Boolean).join(" · ");
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen?.(task)}
        className={cn(
          "relative block w-full rounded-[0.5rem] border border-white/[0.04] bg-[#1c1c1e] text-left transition-colors hover:bg-[#202023]",
          compact ? "h-[3rem]" : "h-[5.46875rem]",
        )}
      >
        <span className="absolute left-[0.59375rem] top-[0.6875rem]">
          <Priority level={task.priority} />
        </span>
        <span className="absolute left-[1.4375rem] right-[0.5rem] top-[0.46875rem] line-clamp-2 text-[0.5125rem] font-medium leading-[0.78125rem] text-fg">{task.title}</span>
        {!compact && (
          <>
            <span className="absolute left-[1.4375rem] top-[2.25rem] text-[0.496875rem] leading-[0.75rem] text-[#85858a]">{meta}</span>
            <span className="absolute left-[1.4375rem] top-[2.96875rem] flex items-center gap-[0.4375rem] text-[0.49375rem] leading-[0.75rem] text-[#9b9ba0]">
              {task.labels?.length ? (
                task.labels.map((l) => (
                  <span key={l.name} className="flex items-center gap-[0.21875rem]">
                    <span aria-hidden className="size-[0.3125rem] rounded-full" style={{ background: l.color }} />
                    {l.name}
                  </span>
                ))
              ) : (
                <span className="text-[#909096]">{task.noLabelsText ?? "No labels"}</span>
              )}
            </span>
          </>
        )}
        <span className={cn("absolute inset-x-[0.53125rem] flex items-center justify-between", compact ? "bottom-[0.375rem]" : "bottom-[0.375rem]")}>
          <span className="flex items-center gap-[0.28125rem] pl-[0.9375rem] text-[0.4875rem] leading-[0.75rem] text-[#9b9ba0] [&_svg]:size-[0.40625rem] [&_svg]:stroke-[1.75]">
            {statusIcon[task.status]}
            {statusLabel[task.status]}
          </span>
          <span className="flex items-center gap-[0.3125rem] text-[0.4875rem] text-[#909096] [&_svg]:size-[0.40625rem]">
            {task.pullRequest && (
              <span className="flex items-center gap-[0.15625rem]">
                <GitPullRequest />
                {task.pullRequest}
              </span>
            )}
            {task.progress && (
              <span className="flex items-center gap-[0.15625rem]">
                <svg aria-hidden viewBox="0 0 10 10" className="size-[0.375rem]">
                  <circle cx="5" cy="5" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.4" opacity=".4" />
                  <path d="M5 1.2A3.8 3.8 0 0 1 8.8 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                {task.progress}
              </span>
            )}
            {task.due && (
              <span className={cn("flex items-center gap-[0.15625rem]", task.due.tone === "warn" && "h-[0.65625rem] rounded-[0.1875rem] bg-[#3a2f17] px-[0.21875rem] text-[#e8b63c]")}>
                <Clock />
                {task.due.label}
              </span>
            )}
            {task.assignee && <Avatar name={task.assignee.name} tone={task.assignee.tone ?? "neutral"} initials="" className="size-[0.78125rem]" />}
          </span>
        </span>
      </button>
    </li>
  );
}

/** Four-column kanban board. */
export function TaskBoard({
  breadcrumb,
  columns,
  tasks,
  countLabel,
  searchPlaceholder = "Search",
  filterLabel = "Filter",
  compactLabel = "Compact",
  onFilter,
  onTaskOpen,
  className,
}: TaskBoardProps) {
  const [query, setQuery] = useState("");
  const [compact, setCompact] = useState(false);
  const [starred, setStarred] = useState(false);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? tasks.filter((t) => `${t.key} ${t.title}`.toLowerCase().includes(q)) : tasks;
  }, [tasks, query]);
  const ghost = "h-[1.15625rem] gap-[0.25rem] rounded-[0.3125rem] px-[0.25rem] text-[0.5rem] [&_svg]:size-[0.5rem]";
  return (
    <section aria-label="Task board" className={cn("h-[22.25rem] w-full max-w-[48.375rem] rounded-[0.625rem] border border-line bg-[#19191b] px-2", className)}>
      <header className="flex h-[2.0625rem] items-center justify-between pl-[0.28125rem] pr-0">
        <nav aria-label="Breadcrumb" className="flex items-center gap-[0.375rem] text-[0.50625rem] text-[#909096]">
          {breadcrumb.map((b, i) => (
            <span key={b} className="flex items-center gap-[0.375rem]">
              {i > 0 && <span aria-hidden>/</span>}
              <span className={cn(i === breadcrumb.length - 1 && "font-medium text-fg")}>{b}</span>
            </span>
          ))}
          <button
            type="button"
            aria-pressed={starred}
            aria-label="Star"
            onClick={() => setStarred((s) => !s)}
            className="ml-[0.125rem] grid size-[0.625rem] place-items-center text-muted transition-colors hover:text-fg"
          >
            <Star className={cn("size-[0.5rem]", starred && "fill-[#e8b63c] text-[#e8b63c]")} strokeWidth={1.5} />
          </button>
        </nav>
        <div className="flex items-center gap-[0.4375rem]">
          <span className="text-[0.53125rem] text-[#909096]">{countLabel ?? `${shown.length} tasks`}</span>
          <label className="flex h-[1.15625rem] w-[7.75rem] items-center gap-[0.3125rem] rounded-[0.3125rem] border border-line bg-[#1c1c1e] px-[0.375rem] text-muted focus-within:border-line-strong">
            <Search className="size-[0.5rem]" strokeWidth={1.5} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-[0.49375rem] text-fg outline-none placeholder:text-muted"
            />
          </label>
          <Button variant="ghost" size="sm" className={ghost} leadingIcon={<ListFilter />} onClick={onFilter}>
            {filterLabel}
          </Button>
          <Button variant="ghost" size="sm" className={cn(ghost, compact && "bg-raised text-fg")} aria-pressed={compact} leadingIcon={<LayoutPanelTop />} onClick={() => setCompact((c) => !c)}>
            {compactLabel}
          </Button>
        </div>
      </header>

      <div className="grid h-[19.75rem] grid-cols-4 gap-2">
        {columns.map((col) => {
          const items = shown.filter((t) => t.status === col.status);
          return (
            <section key={col.status} aria-label={col.title} className="rounded-[0.625rem] bg-[#1a1a1c] px-[0.125rem]">
              <h3 className="flex h-[1.59375rem] items-center justify-between px-[0.375rem] text-[0.4875rem] font-medium uppercase tracking-[0.14em] text-[#909096] [&_svg]:size-[0.5rem] [&_svg]:stroke-[1.5]">
                <span aria-hidden className="text-muted">{statusIcon[col.status]}</span>
                <span>{col.title}</span>
                <span className="grid h-[0.6875rem] min-w-[0.78125rem] place-items-center rounded-[0.1875rem] bg-[#27272a] px-[0.125rem] text-[0.4875rem] tracking-normal text-[#909096]">{items.length}</span>
              </h3>
              <ul className="flex flex-col gap-[0.15625rem]">
                {items.map((t) => (
                  <Card key={t.id} task={t} compact={compact} onOpen={onTaskOpen} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </section>
  );
}
