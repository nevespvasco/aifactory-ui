/**
 * Screen: issue board (Acme > Inbox > Overview). Toolbar with Filter / Sort / Board-List toggle, task-status tabs and four
 * priority columns of task cards (priority bars, title, two-line description, status, comment + attachment counts).
 * Reuses: screens/_shared/product-app, @/components/button, lucide-react.
 */
import type { HTMLAttributes, KeyboardEvent } from "react";
import { Check, Funnel, MessageCircle, Paperclip, Plus, Star, ArrowDownUp, ChevronDown } from "lucide-react";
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
  if (priority === "done") return <Check className={cn("size-[0.9375rem] stroke-[2]", "text-success", className)} aria-label={label ?? defaultKanbanLabels.completed} />;
  const level = priority === "low" ? 1 : priority === "medium" ? 2 : 3;
  return (
    <svg viewBox="0 0 14 14" className={cn("size-[0.875rem]", className)} role="img" aria-label={label ?? defaultKanbanLabels.priority(priority)}>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1 + i * 4.4}
          y={9 - i * 3.2}
          width="2.6"
          height={4 + i * 3.2}
          rx=".8"
          fill={i < level ? barColor[priority] : "#55555a"}
        />
      ))}
    </svg>
  );
}

const statusIcon = "size-[13.65px] shrink-0";
function StatusIcon({ s }: { s: BoardTaskStatus }) {
  if (s === "attention")
    return (
      <svg viewBox="0 0 16 16" className={statusIcon} aria-hidden>
        <path d="M8 1.6 15 14H1z" fill="#e8b000" stroke="#e8b000" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
    );
  if (s === "fixed")
    return (
      <svg viewBox="0 0 16 16" className={statusIcon} aria-hidden>
        <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1m3.1 5.2L7.4 10.3 5 8" fill="#1e8a4f" stroke="#1e8a4f" strokeWidth="0" fillRule="evenodd" />
      </svg>
    );
  if (s === "progress")
    return (
      <svg viewBox="0 0 16 16" className={statusIcon} aria-hidden>
        <circle cx="8" cy="8" r="6" fill="none" stroke="#a651f0" strokeWidth="1.6" strokeDasharray="28 10" transform="rotate(-90 8 8)" />
        <circle cx="8" cy="8" r="2.2" fill="#a651f0" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16" className={statusIcon} aria-hidden>
      <circle cx="8" cy="8" r="6" fill="none" stroke="#4fb0fe" strokeWidth="1.6" />
      <path d="M8 4.2a3.8 3.8 0 0 1 0 7.6z" fill="#4fb0fe" />
    </svg>
  );
}

const toolbarBtn =
  "inline-flex h-[28.2px] items-center gap-[6px] rounded-[8.5px] px-[11.1px] text-[13.77px] text-subtle outline-none transition-colors hover:text-fg focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60 [&_svg]:size-[16.2px] [&_svg]:stroke-[1.5]";
const counts = "inline-flex items-center gap-[4.3px] text-[12.71px] tabular-nums text-white/50 [&_svg]:size-[13.65px] [&_svg]:stroke-[1.5]";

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
  const views = ["board", "list"] as const;
  return (
    <ProductApp {...rest} shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col">
        <header className="flex h-[51.2px] shrink-0 items-center justify-between pl-[21.3px] pr-[12.8px] @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:gap-y-1 @max-[44rem]/main:py-2">
          <div className="flex items-center gap-2 text-[13.77px] text-subtle">
            {onCrumbSelect ? (
              <button type="button" onClick={() => onCrumbSelect(first!.id, first!)} className="transition-colors hover:text-fg">
                {first!.label}
              </button>
            ) : (
              <span>{first!.label}</span>
            )}
            <span className="text-subtle">/</span>
            <b className="font-medium text-fg">{current!.label}</b>
            <button type="button" aria-label={lbl.favourite} onClick={onFavourite} className="inline-flex size-[27.3px] items-center justify-center rounded-[8.5px] text-subtle outline-none transition-colors hover:bg-white/5 hover:text-fg focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60">
              <Star className="size-[16.2px] stroke-[1.5]" />
            </button>
          </div>
          <div className="flex items-center gap-[8.5px] @max-[44rem]/main:flex-wrap">
            <div className="flex items-center">
              <button type="button" onClick={onFilter} className={toolbarBtn}>
                <Funnel />
                {lbl.filter}
              </button>
              <button type="button" onClick={onSort} className={toolbarBtn}>
                <ArrowDownUp />
                {lbl.sort}
                <ChevronDown className="!size-[14.5px]" />
              </button>
            </div>
            <div
              role="radiogroup"
              aria-label={lbl.view}
              onKeyDown={(e) => {
                const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!step) return;
                e.preventDefault();
                const next = views[(views.indexOf(view) + step + views.length) % views.length]!;
                setView(next);
                e.currentTarget.querySelector<HTMLElement>(`[data-view="${next}"]`)?.focus();
              }}
              className="flex h-[34.1px] items-center rounded-[10.2px] bg-white/6 p-[3px]"
            >
              {views.map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  data-view={v}
                  aria-checked={view === v}
                  tabIndex={view === v ? 0 : -1}
                  onClick={() => setView(v)}
                  className={cn(
                    "h-[28.2px] rounded-[7.7px] px-[14.5px] text-[13.77px] outline-none transition-colors focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60",
                    view === v ? "bg-surface font-medium text-fg ring-card" : "text-subtle hover:text-fg",
                  )}
                >
                  {v === "board" ? lbl.board : lbl.list}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="flex h-[29.9px] shrink-0 items-center justify-between pl-[14.5px] pr-[12.8px] @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:gap-y-2">
          <div role="tablist" aria-label={lbl.tasks} className="flex items-center gap-[3.4px] @max-[44rem]/main:flex-wrap">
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
                  "inline-flex h-[29.9px] items-center gap-[6px] rounded-[8.5px] px-[11.1px] text-[13.77px] outline-none transition-colors focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60",
                  t.id === tab ? "bg-white/6 font-medium text-fg" : "text-subtle ring-inset hover:text-fg",
                )}
              >
                {t.label}
                <span className="text-[12.71px] font-normal tabular-nums text-white/50 light:text-black/60">{t.count}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onNewTask}
            className="inline-flex h-[29.9px] items-center gap-[6px] rounded-[8.5px] bg-fg px-[12.8px] text-[13.77px] font-medium text-surface outline-none transition-colors hover:bg-white focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4fb0fe]/60 [&_svg]:size-[14.5px] [&_svg]:stroke-[2]"
          >
            <Plus />
            {lbl.newTask}
          </button>
        </div>
        <div className="mx-[12.8px] mb-[13.7px] mt-[10.2px] grid min-h-0 flex-1 grid-cols-4 gap-[10.2px] @max-[76rem]/main:grid-cols-[repeat(4,minmax(17.5rem,1fr))] @max-[76rem]/main:overflow-x-auto">
          {columns.map((c) => (
            <section key={c.id} aria-label={c.label} className="flex min-h-0 flex-col overflow-hidden rounded-[14.5px] bg-white/3">
              <div className="grid h-[44.4px] shrink-0 grid-cols-[1fr_auto_1fr] items-center px-[10.2px] pt-[1.5px]">
                <PriorityBars priority={c.id} label={priorityLabel(c.id)} className="size-[16.2px] justify-self-start" />
                <span className="text-[11.66px] font-medium uppercase tracking-[0.93px] text-subtle">{c.label}</span>
                <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center justify-self-end rounded-[6px] bg-white/6 px-[7.7px] text-[12.19px] tabular-nums text-white/50 light:text-black/60">{c.tasks.length}</span>
              </div>
              <ul className="flex flex-col gap-[6px] px-[4.3px] pb-1">
                {c.tasks.map((t) => (
                  <li key={t.id}>
                    <article
                      aria-label={onSelectTask ? undefined : t.title}
                      {...(onSelectTask && {
                        role: "button",
                        tabIndex: 0,
                        onClick: () => onSelectTask(t.id, t, c),
                        onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
                          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                            e.preventDefault();
                            onSelectTask(t.id, t, c);
                          }
                        },
                      })}
                      className={cn(
                        "flex h-[125.4px] flex-col rounded-[10.2px] bg-surface p-[14.5px] pb-[15px] outline-none ring-card focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60",
                        onSelectTask && "cursor-pointer",
                      )}
                    >
                      <div className="flex items-start gap-[8.5px]">
                        <PriorityBars priority={c.id} label={priorityLabel(c.id)} className={cn("size-[16.2px] shrink-0", c.id === "done" && "text-subtle")} />
                        <span className="min-w-0 flex-1 truncate text-[13.77px] font-medium leading-[17px] text-fg">{t.title}</span>
                      </div>
                      <p className="mt-[11.2px] line-clamp-2 pl-[24.7px] pr-[7px] text-[13.24px] leading-[20.5px] text-white/50 light:text-black/60">{t.description}</p>
                      <div className="mt-auto flex h-[17px] items-center gap-[7.7px] pl-[24.7px] text-[13.24px] text-fg-soft">
                        <StatusIcon s={t.status} />
                        <span className="flex-1">{t.statusLabel}</span>
                        <span className={counts}>
                          <MessageCircle />
                          {t.comments}
                        </span>
                        {t.attachments !== undefined && (
                          <span className={cn(counts, "ml-[2.6px] pl-[8.5px] shadow-[-0.5px_0_0_0_rgb(255_255_255/0.14)]")}>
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
