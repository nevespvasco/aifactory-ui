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
    <svg role="img" aria-label={`${level} priority`} viewBox="0 0 7 6" className="h-[6px] w-[7px]">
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
          "relative block w-full rounded-[8px] border border-white/[0.04] bg-[#1c1c1e] text-left transition-colors hover:bg-[#202023]",
          compact ? "h-[48px]" : "h-[87.5px]",
        )}
      >
        <span className="absolute left-[9.5px] top-[11px]">
          <Priority level={task.priority} />
        </span>
        <span className="absolute left-[23px] right-[8px] top-[7.5px] line-clamp-2 text-[8.2px] font-medium leading-[12.5px] text-fg">{task.title}</span>
        {!compact && (
          <>
            <span className="absolute left-[23px] top-[36px] text-[7.95px] leading-[12px] text-[#85858a]">{meta}</span>
            <span className="absolute left-[23px] top-[47.5px] flex items-center gap-[7px] text-[7.9px] leading-[12px] text-[#9b9ba0]">
              {task.labels?.length ? (
                task.labels.map((l) => (
                  <span key={l.name} className="flex items-center gap-[3.5px]">
                    <span aria-hidden className="size-[5px] rounded-full" style={{ background: l.color }} />
                    {l.name}
                  </span>
                ))
              ) : (
                <span className="text-[#909096]">{task.noLabelsText ?? "No labels"}</span>
              )}
            </span>
          </>
        )}
        <span className={cn("absolute inset-x-[8.5px] flex items-center justify-between", compact ? "bottom-[6px]" : "bottom-[6px]")}>
          <span className="flex items-center gap-[4.5px] pl-[15px] text-[7.8px] leading-[12px] text-[#9b9ba0] [&_svg]:size-[6.5px] [&_svg]:stroke-[1.75]">
            {statusIcon[task.status]}
            {statusLabel[task.status]}
          </span>
          <span className="flex items-center gap-[5px] text-[7.8px] text-[#909096] [&_svg]:size-[6.5px]">
            {task.pullRequest && (
              <span className="flex items-center gap-[2.5px]">
                <GitPullRequest />
                {task.pullRequest}
              </span>
            )}
            {task.progress && (
              <span className="flex items-center gap-[2.5px]">
                <svg aria-hidden viewBox="0 0 10 10" className="size-[6px]">
                  <circle cx="5" cy="5" r="3.8" fill="none" stroke="currentColor" strokeWidth="1.4" opacity=".4" />
                  <path d="M5 1.2A3.8 3.8 0 0 1 8.8 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                {task.progress}
              </span>
            )}
            {task.due && (
              <span className={cn("flex items-center gap-[2.5px]", task.due.tone === "warn" && "h-[10.5px] rounded-[3px] bg-[#3a2f17] px-[3.5px] text-[#e8b63c]")}>
                <Clock />
                {task.due.label}
              </span>
            )}
            {task.assignee && <Avatar name={task.assignee.name} tone={task.assignee.tone ?? "neutral"} initials="" className="size-[12.5px]" />}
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
  const ghost = "h-[18.5px] gap-[4px] rounded-[5px] px-[4px] text-[8px] [&_svg]:size-[8px]";
  return (
    <section aria-label="Task board" className={cn("h-[356px] w-full max-w-[774px] rounded-[10px] border border-line bg-[#19191b] px-2", className)}>
      <header className="flex h-[33px] items-center justify-between pl-[4.5px] pr-0">
        <nav aria-label="Breadcrumb" className="flex items-center gap-[6px] text-[8.1px] text-[#909096]">
          {breadcrumb.map((b, i) => (
            <span key={b} className="flex items-center gap-[6px]">
              {i > 0 && <span aria-hidden>/</span>}
              <span className={cn(i === breadcrumb.length - 1 && "font-medium text-fg")}>{b}</span>
            </span>
          ))}
          <button
            type="button"
            aria-pressed={starred}
            aria-label="Star"
            onClick={() => setStarred((s) => !s)}
            className="ml-[2px] grid size-[10px] place-items-center text-muted transition-colors hover:text-fg"
          >
            <Star className={cn("size-[8px]", starred && "fill-[#e8b63c] text-[#e8b63c]")} strokeWidth={1.5} />
          </button>
        </nav>
        <div className="flex items-center gap-[7px]">
          <span className="text-[8.5px] text-[#909096]">{countLabel ?? `${shown.length} tasks`}</span>
          <label className="flex h-[18.5px] w-[124px] items-center gap-[5px] rounded-[5px] border border-line bg-[#1c1c1e] px-[6px] text-muted focus-within:border-line-strong">
            <Search className="size-[8px]" strokeWidth={1.5} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-[7.9px] text-fg outline-none placeholder:text-muted"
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

      <div className="grid h-[316px] grid-cols-4 gap-2">
        {columns.map((col) => {
          const items = shown.filter((t) => t.status === col.status);
          return (
            <section key={col.status} aria-label={col.title} className="rounded-[10px] bg-[#1a1a1c] px-[2px]">
              <h3 className="flex h-[25.5px] items-center justify-between px-[6px] text-[7.8px] font-medium uppercase tracking-[0.14em] text-[#909096] [&_svg]:size-[8px] [&_svg]:stroke-[1.5]">
                <span aria-hidden className="text-muted">{statusIcon[col.status]}</span>
                <span>{col.title}</span>
                <span className="grid h-[11px] min-w-[12.5px] place-items-center rounded-[3px] bg-[#27272a] px-[2px] text-[7.8px] tracking-normal text-[#909096]">{items.length}</span>
              </h3>
              <ul className="flex flex-col gap-[2.5px]">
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
