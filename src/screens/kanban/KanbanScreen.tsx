/**
 * Screen: issue board (Acme > Inbox > Overview). Toolbar with Filter / Sort / Board-List toggle, task-status tabs and four
 * priority columns of task cards (priority bars, title, two-line description, status, comment + attachment counts).
 * Reuses: screens/_shared/product-app, @/components/button, lucide-react.
 */
import type { HTMLAttributes, KeyboardEvent } from "react";
import { AlertTriangle, Check, ListFilter, MessageCircle, Paperclip, Plus, Star, ArrowDownUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { normalizeCrumbs, type ScreenCrumb, type ScreenShell } from "../_layouts";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export type BoardPriority = "low" | "medium" | "high" | "done";
export type BoardTaskStatus = "review" | "progress" | "attention" | "fixed";

export interface KanbanTask {
  id: string;
  title: string;
  description: string;
  status: BoardTaskStatus;
  statusLabel: string;
  comments: number;
  attachments?: number;
}
export interface KanbanColumn {
  id: BoardPriority;
  label: string;
  tasks: KanbanTask[];
}
export type KanbanView = "board" | "list";

/** Fixed words of the kanban screen; English by default. */
export interface KanbanLabels {
  /** Filter button. */
  filter: string;
  /** Sort button. */
  sort: string;
  /** Board option of the view toggle. */
  board: string;
  /** List option of the view toggle. */
  list: string;
  /** New task button. */
  newTask: string;
  /** Accessible name of the favourite star. */
  favourite: string;
  /** Accessible name of the Board / List toggle group. */
  view: string;
  /** Accessible name of the task-status tab list. */
  tasks: string;
  /** Accessible name of the check mark of the completed column. */
  completed: string;
  /** Accessible name of the priority bars of a column or card. */
  priority: (priority: Exclude<BoardPriority, "done">) => string;
}
export const defaultKanbanLabels: KanbanLabels = {
  filter: "Filter",
  sort: "Sort by",
  board: "Board",
  list: "List",
  newTask: "New task",
  favourite: "Favourite",
  view: "View",
  tasks: "Tasks",
  completed: "Completed",
  priority: (priority) => `${priority} priority`,
};

export interface KanbanScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title" | "placeholder"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translations, `fluid`. */
  shell?: ScreenShell;
  /** Translated fixed words (button text and aria-labels). */
  labels?: Partial<KanbanLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  /** Breadcrumb: a parent and the current page. Plain strings are both id and label. */
  crumbs: readonly [string | ScreenCrumb, string | ScreenCrumb];
  /** Called with the id and crumb when the parent crumb is pressed; without it the crumb stays plain text. */
  onCrumbSelect?: (id: string, crumb: ScreenCrumb) => void;
  tabs: { id: string; label: string; count: number }[];
  /** Initially active task-status tab. */
  activeTab: string;
  /** Controlled active tab id (`activeTab` stays the initial value). */
  tab?: string;
  /** Initial active tab id when uncontrolled; defaults to `activeTab`. */
  defaultTab?: string;
  /** Called when the active tab changes. */
  onTabChange?: (id: string) => void;
  /** Called with the tab id and tab when a status tab is pressed. */
  onSelectTab?: (id: string, tab: KanbanScreenProps["tabs"][number]) => void;
  /** Controlled board / list view. */
  view?: KanbanView;
  /** Initial view when uncontrolled; "board" by default. */
  defaultView?: KanbanView;
  /** Called when the view changes. */
  onViewChange?: (view: KanbanView) => void;
  columns: KanbanColumn[];
  /** Called when the favourite star is pressed. */
  onFavourite?: () => void;
  /** Called when the Filter button is pressed. */
  onFilter?: () => void;
  /** Called when the Sort button is pressed. */
  onSort?: () => void;
  /** Called when the New task button is pressed. */
  onNewTask?: () => void;
  /** Called with the task id, task and its column when a card is pressed (cards are inert without it). */
  onSelectTask?: (id: string, task: KanbanTask, column: KanbanColumn) => void;
}

const barColor: Record<BoardPriority, string> = { low: "#4aa8ff", medium: "#f2c14a", high: "#ef5b4c", done: "#52c98b" };

/** Three signal bars; `level` of them are lit. */
export function PriorityBars({ priority, className, label }: { priority: BoardPriority; className?: string; label?: string }) {
  if (priority === "done") return <Check className={cn("size-[0.9375rem] stroke-[2] text-success", className)} aria-label={label ?? defaultKanbanLabels.completed} />;
  const level = priority === "low" ? 1 : priority === "medium" ? 2 : 3;
  return (
    <svg viewBox="0 0 14 14" className={cn("size-[0.875rem]", className)} role="img" aria-label={label ?? defaultKanbanLabels.priority(priority)}>
      {[0, 1, 2].map((i) => (
        <rect key={i} x={1 + i * 4.4} y={9 - i * 3.2} width="2.6" height={4 + i * 3.2} rx=".8" fill={i < level ? barColor[priority] : "#55555a"} />
      ))}
    </svg>
  );
}

function StatusIcon({ s }: { s: BoardTaskStatus }) {
  if (s === "attention") return <AlertTriangle className="size-[0.9375rem] fill-warning stroke-warning" aria-hidden />;
  if (s === "fixed") return <span className="inline-flex size-[0.9375rem] items-center justify-center"><span className="size-1.5 rounded-full bg-success" /></span>;
  if (s === "progress")
    return (
      <svg viewBox="0 0 16 16" className="size-[0.9375rem]" aria-hidden>
        <circle cx="8" cy="8" r="6" fill="none" stroke="#a45fe0" strokeWidth="1.6" strokeDasharray="28 10" transform="rotate(-90 8 8)" />
        <circle cx="8" cy="8" r="2.2" fill="#a45fe0" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16" className="size-[0.9375rem]" aria-hidden>
      <circle cx="8" cy="8" r="6" fill="none" stroke="#4aa8ff" strokeWidth="1.6" />
      <path d="M8 4.2a3.8 3.8 0 0 1 0 7.6z" fill="#4aa8ff" />
    </svg>
  );
}

/** Kanban board screen. */
export function KanbanScreen({
  shell, labels, workspace, nav, active, footer, crumbs, onCrumbSelect, tabs, activeTab, tab: tabProp, defaultTab, onTabChange, onSelectTab,
  view: viewProp, defaultView = "board", onViewChange, columns, onFavourite, onFilter, onSort, onNewTask, onSelectTask, ...rest
}: KanbanScreenProps) {
  const lbl = { ...defaultKanbanLabels, ...labels };
  const [first, current] = normalizeCrumbs(crumbs);
  const [tab, setTab] = useControllableState({ value: tabProp, defaultValue: defaultTab ?? activeTab, onChange: onTabChange });
  const [view, setView] = useControllableState<KanbanView>({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
  const priorityLabel = (id: BoardPriority) => (id === "done" ? lbl.completed : lbl.priority(id));
  return (
    <ProductApp {...rest} shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col">
        <header className="flex h-[3.25rem] shrink-0 items-center justify-between pl-[1.375rem] pr-[0.875rem] @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:gap-y-1 @max-[44rem]/main:py-2">
          <div className="flex items-center gap-2 text-[0.875rem] text-muted">
            {onCrumbSelect ? (
              <button type="button" onClick={() => onCrumbSelect(first!.id, first!)} className="transition-colors hover:text-fg">
                {first!.label}
              </button>
            ) : (
              <span>{first!.label}</span>
            )}
            <span className="text-faint">/</span>
            <span className="text-fg">{current!.label}</span>
            <button type="button" aria-label={lbl.favourite} onClick={onFavourite} className="ml-0.5 inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <Star className="size-[1.0625rem] stroke-[1.5]" />
            </button>
          </div>
          <div className="flex items-center gap-2 @max-[44rem]/main:flex-wrap">
            <button type="button" onClick={onFilter} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[0.875rem] text-muted hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]">
              <ListFilter />
              {lbl.filter}
            </button>
            <button type="button" onClick={onSort} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[0.875rem] text-muted hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]">
              <ArrowDownUp />
              {lbl.sort}
              <ChevronDown className="!size-3.5" />
            </button>
            <div role="group" aria-label={lbl.view} className="flex h-[2.125rem] items-center rounded-lg bg-surface p-[0.1875rem]">
              {(["board", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={cn("h-7 rounded-md px-3 text-[0.875rem] transition-colors", view === v ? "bg-[#2a2a2c] text-fg" : "text-muted hover:text-fg")}
                >
                  {v === "board" ? lbl.board : lbl.list}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="flex h-[1.8125rem] shrink-0 items-center justify-between pl-[0.875rem] pr-[0.875rem] @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:gap-y-2">
          <div role="tablist" aria-label={lbl.tasks} className="flex items-center gap-1 @max-[44rem]/main:flex-wrap">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === tab}
                onClick={() => {
                  setTab(t.id);
                  onSelectTab?.(t.id, t);
                }}
                className={cn(
                  "inline-flex h-[1.8125rem] items-center gap-1.5 rounded-lg border px-2.5 text-[0.875rem] transition-colors",
                  t.id === tab ? "border-line-strong bg-surface text-fg" : "border-line text-muted hover:text-fg",
                )}
              >
                {t.label}
                <span className="text-[0.8125rem] text-[#909096]">{t.count}</span>
              </button>
            ))}
          </div>
          <Button variant="primary" size="sm" className="h-[1.8125rem]" leadingIcon={<Plus className="!size-4" />} onClick={onNewTask}>{lbl.newTask}</Button>
        </div>
        <div className="mx-[0.875rem] mb-[0.9375rem] mt-[0.6875rem] grid min-h-0 flex-1 grid-cols-4 gap-3 @max-[76rem]/main:grid-cols-[repeat(4,minmax(17.5rem,1fr))] @max-[76rem]/main:overflow-x-auto">
          {columns.map((c) => (
            <section key={c.id} aria-label={c.label} className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-surface">
              <div className="flex h-[2.5rem] shrink-0 items-center justify-between px-[0.8125rem]">
                <PriorityBars priority={c.id} label={priorityLabel(c.id)} />
                <span className="text-[0.78125rem] uppercase tracking-[0.08em] text-fg-soft">{c.label}</span>
                <span className="inline-flex h-[1.375rem] min-w-[1.375rem] items-center justify-center rounded-md bg-raised px-1 text-[0.8125rem] text-muted">{c.tasks.length}</span>
              </div>
              <ul className="flex flex-col gap-[0.375rem] px-[0.25rem] pb-1">
                {c.tasks.map((t) => (
                  <li key={t.id}>
                    <article
                      {...(onSelectTask && {
                        tabIndex: 0,
                        onClick: () => onSelectTask(t.id, t, c),
                        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
                          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                            e.preventDefault();
                            onSelectTask(t.id, t, c);
                          }
                        },
                      })}
                      className={cn("flex h-[7.8125rem] flex-col rounded-xl border border-line bg-[#18181a] pl-[0.8125rem] pr-[0.5rem] pt-[0.875rem] pb-[0.5rem] transition-colors hover:border-line-strong", onSelectTask && "cursor-pointer")}
                    >
                      <div className="flex items-center gap-[0.8125rem] text-[0.90625rem] font-medium leading-5 text-fg">
                        <PriorityBars priority={c.id} label={priorityLabel(c.id)} className="size-[0.8125rem] opacity-90" />
                        <span className="truncate">{t.title}</span>
                      </div>
                      <p className="mt-2 line-clamp-2 pl-[1.6875rem] text-[0.84375rem] leading-[1.21875rem] text-muted">{t.description}</p>
                      <div className="mt-auto flex h-[2.125rem] items-center gap-2 pl-[1px] text-[0.875rem] text-fg-soft">
                        <StatusIcon s={t.status} />
                        <span className="flex-1">{t.statusLabel}</span>
                        <span className="inline-flex items-center gap-1 text-muted [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">
                          <MessageCircle />
                          {t.comments}
                        </span>
                        {t.attachments !== undefined && (
                          <span className="ml-1 inline-flex h-full items-center gap-1 border-l border-line pl-2 text-muted [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">
                            <Paperclip />
                            {t.attachments}
                          </span>
                        )}
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </ProductApp>
  );
}
