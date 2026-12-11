/**
 * Screen: issue board (Acme > Inbox > Overview). Toolbar with Filter / Sort / Board-List toggle, task-status tabs and four
 * priority columns of task cards (priority bars, title, two-line description, status, comment + attachment counts).
 * Reuses: screens/_shared/product-app, @/components/button, lucide-react.
 */
import { useState } from "react";
import { AlertTriangle, Check, ListFilter, MessageCircle, Paperclip, Plus, Star, ArrowDownUp, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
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
export interface KanbanScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  crumbs: [string, string];
  labels: { filter: string; sort: string; board: string; list: string; newTask: string };
  tabs: { id: string; label: string; count: number }[];
  activeTab: string;
  columns: KanbanColumn[];
}

const barColor: Record<BoardPriority, string> = { low: "#4aa8ff", medium: "#f2c14a", high: "#ef5b4c", done: "#52c98b" };

/** Three signal bars; `level` of them are lit. */
export function PriorityBars({ priority, className }: { priority: BoardPriority; className?: string }) {
  if (priority === "done") return <Check className={cn("size-[15px] stroke-[2] text-success", className)} aria-label="Completed" />;
  const level = priority === "low" ? 1 : priority === "medium" ? 2 : 3;
  return (
    <svg viewBox="0 0 14 14" className={cn("size-[14px]", className)} role="img" aria-label={`${priority} priority`}>
      {[0, 1, 2].map((i) => (
        <rect key={i} x={1 + i * 4.4} y={9 - i * 3.2} width="2.6" height={4 + i * 3.2} rx=".8" fill={i < level ? barColor[priority] : "#55555a"} />
      ))}
    </svg>
  );
}

function StatusIcon({ s }: { s: BoardTaskStatus }) {
  if (s === "attention") return <AlertTriangle className="size-[15px] fill-warning stroke-warning" aria-hidden />;
  if (s === "fixed") return <span className="inline-flex size-[15px] items-center justify-center"><span className="size-1.5 rounded-full bg-success" /></span>;
  if (s === "progress")
    return (
      <svg viewBox="0 0 16 16" className="size-[15px]" aria-hidden>
        <circle cx="8" cy="8" r="6" fill="none" stroke="#a45fe0" strokeWidth="1.6" strokeDasharray="28 10" transform="rotate(-90 8 8)" />
        <circle cx="8" cy="8" r="2.2" fill="#a45fe0" />
      </svg>
    );
  return (
    <svg viewBox="0 0 16 16" className="size-[15px]" aria-hidden>
      <circle cx="8" cy="8" r="6" fill="none" stroke="#4aa8ff" strokeWidth="1.6" />
      <path d="M8 4.2a3.8 3.8 0 0 1 0 7.6z" fill="#4aa8ff" />
    </svg>
  );
}

/** Kanban board screen. */
export function KanbanScreen(p: KanbanScreenProps) {
  const [tab, setTab] = useState(p.activeTab);
  const [view, setView] = useState<"board" | "list">("board");
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col">
        <header className="flex h-[52px] shrink-0 items-center justify-between pl-[22px] pr-[14px]">
          <div className="flex items-center gap-2 text-[14px] text-muted">
            <span>{p.crumbs[0]}</span>
            <span className="text-faint">/</span>
            <span className="text-fg">{p.crumbs[1]}</span>
            <button type="button" aria-label="Favourite" className="ml-0.5 inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <Star className="size-[17px] stroke-[1.5]" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[14px] text-muted hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]">
              <ListFilter />
              {p.labels.filter}
            </button>
            <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[14px] text-muted hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]">
              <ArrowDownUp />
              {p.labels.sort}
              <ChevronDown className="!size-3.5" />
            </button>
            <div role="group" aria-label="View" className="flex h-[34px] items-center rounded-lg bg-surface p-[3px]">
              {(["board", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={cn("h-7 rounded-md px-3 text-[14px] transition-colors", view === v ? "bg-[#2a2a2c] text-fg" : "text-muted hover:text-fg")}
                >
                  {v === "board" ? p.labels.board : p.labels.list}
                </button>
              ))}
            </div>
          </div>
        </header>
        <div className="flex h-[29px] shrink-0 items-center justify-between pl-[14px] pr-[14px]">
          <div role="tablist" aria-label="Tasks" className="flex items-center gap-1">
            {p.tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === tab}
                onClick={() => setTab(t.id)}
                className={cn(
                  "inline-flex h-[29px] items-center gap-1.5 rounded-lg border px-2.5 text-[14px] transition-colors",
                  t.id === tab ? "border-line-strong bg-surface text-fg" : "border-line text-muted hover:text-fg",
                )}
              >
                {t.label}
                <span className="text-[13px] text-[#909096]">{t.count}</span>
              </button>
            ))}
          </div>
          <Button variant="primary" size="sm" className="h-[29px]" leadingIcon={<Plus className="!size-4" />}>{p.labels.newTask}</Button>
        </div>
        <div className="mx-[14px] mb-[15px] mt-[11px] grid min-h-0 flex-1 grid-cols-4 gap-3">
          {p.columns.map((c) => (
            <section key={c.id} aria-label={c.label} className="flex min-h-0 flex-col overflow-hidden rounded-xl bg-surface">
              <div className="flex h-[40px] shrink-0 items-center justify-between px-[13px]">
                <PriorityBars priority={c.id} />
                <span className="text-[12.5px] uppercase tracking-[0.08em] text-fg-soft">{c.label}</span>
                <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md bg-raised px-1 text-[13px] text-muted">{c.tasks.length}</span>
              </div>
              <ul className="flex flex-col gap-[6px] px-[4px] pb-1">
                {c.tasks.map((t) => (
                  <li key={t.id}>
                    <article className="flex h-[125px] flex-col rounded-xl border border-line bg-[#18181a] pl-[13px] pr-[8px] pt-[14px] pb-[8px] transition-colors hover:border-line-strong">
                      <div className="flex items-center gap-[13px] text-[14.5px] font-medium leading-5 text-fg">
                        <PriorityBars priority={c.id} className="size-[13px] opacity-90" />
                        <span className="truncate">{t.title}</span>
                      </div>
                      <p className="mt-2 line-clamp-2 pl-[27px] text-[13.5px] leading-[19.5px] text-muted">{t.description}</p>
                      <div className="mt-auto flex h-[34px] items-center gap-2 pl-[1px] text-[14px] text-fg-soft">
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
