/**
 * Screen: agent inbox board (Fieldwork). Kanban of agent tasks (Needs you / Running / Done) with live timers
 * and a detail panel for the selected task (approve / reject, status, sources, what it did).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,icon-button,spinner}, agent-inbox types.
 */
import { useState, type ReactNode } from "react";
import { AlertTriangle, Check, CircleAlert, Columns3, Filter, Inbox, List, Plus, Search, Wrench } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import type { AgentInboxItem, AgentInboxLogEntry } from "@/components/agent-inbox";
import { AgentFrame, DetailPanel, navSection } from "../_shared/agent-frame";
import { Caption, KeyValue, PillTabs, PixelGlyph } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export interface BoardTask extends AgentInboxItem {
  /** Pixel glyph rows + colour of the task's agent. */
  glyph: string[];
  color: string;
  /** Agent that runs it (detail panel). */
  agent?: string;
  /** Status line text in the detail panel, e.g. "Waiting for you". */
  statusText?: string;
  /** Detail-panel timestamp next to the status ("6m 12s"). */
  waited?: string;
  log?: AgentInboxLogEntry[];
}

export interface AgentInboxBoardScreenProps {
  tasks: BoardTask[];
  columns: { id: string; label: string; statuses: BoardTask["status"][] }[];
  tabs: { id: string; label: string; count: number }[];
  labels: {
    agents: string;
    newTask: string;
    board: string;
    list: string;
    approve: string;
    reject: string;
    status: string;
    agent: string;
    sources: string;
    tools: string;
    whatItDid: string;
    read: (n: number) => string;
    calls: (n: number) => string;
    failed: string;
    inboxBadge: string;
  };
  selectedId: string;
  /** Tick the timers. */
  live?: boolean;
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onNewTask?: () => void;
}

const mmss = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s` : `${Math.floor(s)}s`);

function StatusIcon({ s }: { s: BoardTask["status"] }) {
  if (s === "waiting") return <AlertTriangle className="size-3.5 text-warning" fill="currentColor" strokeWidth={1} />;
  if (s === "failed") return <CircleAlert className="size-3.5 text-danger" fill="currentColor" strokeWidth={1} />;
  if (s === "running") return <span className="size-3.5 animate-spin rounded-full border-2 border-info border-r-transparent" />;
  return <span className="inline-flex size-3.5 items-center justify-center rounded-full border border-success"><span className="size-1.5 rounded-full bg-success" /></span>;
}

/** Agent inbox board screen. */
export function AgentInboxBoardScreen({ tasks, columns, tabs, labels, selectedId, live = true, onApprove, onReject, onNewTask }: AgentInboxBoardScreenProps) {
  const t = useSimClock(live, 0, 1, 1e6, 250);
  const [sel, setSel] = useState(selectedId);
  const [view, setView] = useState<"board" | "list">("board");
  const [filter, setFilter] = useState("all");
  const [overrides, setOverrides] = useState<Record<string, BoardTask["status"]>>({});
  const items = tasks.map((x) => ({ ...x, status: overrides[x.id] ?? x.status }));
  const cur = items.find((x) => x.id === sel) ?? items[0]!;
  const time = (x: BoardTask) => {
    if (x.status === "waiting") return mmss((x.waitingSeconds ?? 0) + t);
    if (x.status === "running") return mmss((x.elapsedSeconds ?? 0) + t);
    if (x.status === "failed") return labels.failed;
    return mmss(x.elapsedSeconds ?? 0);
  };
  const cols = columns.filter((c) => filter === "all" || (filter === "needs" && c.id === "needs") || (filter === "running" && c.id === "running") || (filter === "done" && c.id === "done"));
  const decide = (to: BoardTask["status"], cb?: (id: string) => void) => {
    setOverrides((o) => ({ ...o, [cur.id]: to }));
    cb?.(cur.id);
  };

  return (
    <AgentFrame
      brand="Fieldwork"
      activeId="Inbox"
      nav={[
        navSection("a", ["Thread", "Inbox", "Tasks", "Memory", "Skills"], { Inbox: labels.inboxBadge }),
        navSection("w", ["Schedules", "Activity", "Usage", "Permissions", "Settings"], {}, "Workspace"),
      ]}
      asideWidth={366}
      aside={
        <DetailPanel tab={cur.title} tabIcon={<Inbox />}>
          <h2 className="text-[1.0625rem] font-medium leading-6 text-fg">{cur.title}</h2>
          <p className="mt-1 text-[0.875rem] leading-6 text-muted">{cur.description}</p>
          {cur.status === "waiting" && cur.approval && (
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => decide("running", onApprove)}>{labels.approve}</Button>
              <Button variant="ghost" size="sm" onClick={() => decide("failed", onReject)}>{labels.reject}</Button>
            </div>
          )}
          <div className="mt-4">
            <KeyValue label={labels.status}>
              <span className="inline-flex items-center gap-2"><StatusIcon s={cur.status} />{cur.statusText}<span className="text-[#909096]">{time(cur)}</span></span>
            </KeyValue>
            <KeyValue label={labels.agent}>
              <span className="inline-flex items-center gap-2"><PixelGlyph pattern={cur.glyph} color={cur.color} size={14} />{cur.agent}</span>
            </KeyValue>
            <KeyValue label={labels.sources}>
              <span className="inline-flex items-center gap-2"><Search className="size-3.5 text-muted" />{labels.read(cur.searches ?? 0)}</span>
            </KeyValue>
            <KeyValue label={labels.tools}>
              <span className="inline-flex items-center gap-2"><Wrench className="size-3.5 text-muted" />{labels.calls(cur.toolCalls ?? 0)}</span>
            </KeyValue>
          </div>
          {cur.log && (
            <>
              <Caption className="mt-5" count={cur.log.length}>{labels.whatItDid}</Caption>
              <ul className="mt-2 rounded-lg border border-line bg-sunken px-3 py-2">
                {cur.log.map((l, i) => (
                  <li key={l.id} className="flex items-start gap-2.5 py-1 text-[0.875rem] leading-5 text-fg">
                    <span className={cn("mt-2 size-1 shrink-0 rounded-full", i === cur.log!.length - 1 ? "bg-fg" : "bg-subtle")} />
                    <span className="flex-1">{l.text}</span>
                    <span className="shrink-0 text-[0.8125rem] text-[#909096]">{l.time}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DetailPanel>
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center gap-2 px-3">
          <PillTabs
            value={filter}
            onValueChange={setFilter}
            aria-label="Tasks"
            tabs={tabs.map((x) => ({ id: x.id, label: x.label, count: x.count }))}
          />
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.875rem] text-muted hover:bg-white/[0.05] hover:text-fg"><Filter className="size-4 stroke-[1.5]" />{labels.agents}</button>
            <div role="group" aria-label="View" className="flex gap-0.5">
              {([["board", Columns3, labels.board], ["list", List, labels.list]] as const).map(([id, Icon, label]) => (
                <button key={id} type="button" aria-label={label} aria-pressed={view === id} onClick={() => setView(id)} className={cn("inline-flex size-7 items-center justify-center rounded-md text-muted hover:text-fg", view === id && "bg-raised text-fg")}>
                  <Icon className="size-4 stroke-[1.5]" />
                </button>
              ))}
            </div>
            <Button variant="primary" size="sm" leadingIcon={<Plus />} onClick={onNewTask}>{labels.newTask}</Button>
          </div>
        </header>
        <div className={cn("flex min-h-0 flex-1 gap-3 overflow-y-auto px-3 pb-3 pt-1", view === "list" && "flex-col")}>
          {cols.map((c) => {
            const list = items.filter((x) => c.statuses.includes(x.status));
            return (
              <section key={c.id} aria-label={c.label} className={cn("self-start rounded-xl border border-line bg-[#141416]", view === "board" ? "w-[16.5625rem] shrink-0" : "w-full")}>
                <header className="flex h-9 items-center justify-between px-3 text-[0.75rem] tracking-wide text-muted">
                  <span className="inline-flex w-4 justify-center">{c.id === "needs" ? <AlertTriangle className="size-3.5 text-warning" fill="currentColor" strokeWidth={1} /> : c.id === "running" ? <StatusIcon s="running" /> : <StatusIcon s="done" />}</span>
                  <span className="uppercase">{c.label}</span>
                  <span className="rounded-md bg-raised px-1.5 text-[0.75rem] leading-[1.125rem] text-muted">{list.length}</span>
                </header>
                <ul className="flex flex-col gap-1.5 p-1.5 pt-0">
                  {list.map((x) => (
                    <li key={x.id}>
                      <button
                        type="button"
                        aria-pressed={x.id === sel}
                        onClick={() => setSel(x.id)}
                        className={cn("w-full rounded-lg border bg-[#18181a] px-3 py-2.5 text-left transition-colors hover:bg-[#1d1d1f]", x.id === sel ? "border-line-strong" : "border-line")}
                      >
                        <div className="flex items-center gap-2 text-[0.875rem] font-medium text-fg"><PixelGlyph pattern={x.glyph} color={x.color} size={14} />{x.title}</div>
                        <p className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-[1.1875rem] text-muted">{x.description}</p>
                        <div className="mt-2 flex items-center gap-1.5 text-[0.8125rem] text-fg">
                          <StatusIcon s={x.status} />
                          {time(x)}
                          <span className="ml-auto flex items-center gap-2 text-[#909096]"><span className="inline-flex items-center gap-1"><Search className="size-3" />{x.searches}</span><span className="h-4 w-px bg-line" /><span className="inline-flex items-center gap-1"><Wrench className="size-3" />{x.toolCalls}</span></span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </AgentFrame>
  );
}
void Check;
export type { ReactNode };
