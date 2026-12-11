/**
 * Screen: agent memory (Fieldwork). What the agent remembers, grouped (About you, Northwind, ...), with use counts
 * that tick live, and a detail panel for the selected memory (where it came from, where it was used, forget).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/button, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { Brain, ChevronDown, ChevronRight, FileText, FolderOpen, Globe, Inbox, MessageCircle, Plus, Search, Trash2, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { AgentFrame, DetailPanel, navSection } from "../_shared/agent-frame";
import { Caption, KeyValue, PillTabs } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export interface MemoryRow {
  id: string;
  text: string;
  /** Where it was learned from: "Thread", "You", "Decision", a file name. */
  source: string;
  uses: number;
  /** "26m". */
  last: string;
  /** Live bump: at `at` seconds the row shows the new count and last-used text. */
  bump?: { at: number; uses: number; last: string };
}

export interface MemoryGroup {
  id: string;
  label: string;
  rows: MemoryRow[];
}

export interface MemoryDetail {
  appliesTo: string;
  learned: string;
  used: string;
  cameFrom: { question: string; answer: string; meta: string; open: string };
  usedIn: { id: string; icon: ReactNode; title: string; note: string }[];
}

export interface AgentMemoryScreenProps {
  groups: MemoryGroup[];
  tabs: { id: string; label: string; count?: number; hot?: boolean }[];
  selectedId: string;
  detail: MemoryDetail;
  labels: {
    search: string;
    remember: string;
    appliesTo: string;
    learned: string;
    used: string;
    cameFrom: string;
    usedWhere: string;
    forget: string;
    inboxBadge: string;
  };
  autoPlay?: boolean;
  onForget?: (id: string) => void;
  onRemember?: () => void;
}

/** Agent memory screen. */
export function AgentMemoryScreen({ groups, tabs, selectedId, detail, labels, autoPlay = true, onForget, onRemember }: AgentMemoryScreenProps) {
  const t = useSimClock(autoPlay, 0, 1, 99, 200);
  const [sel, setSel] = useState(selectedId);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [gone, setGone] = useState<string[]>([]);
  const [filter, setFilter] = useState("saved");
  const all = groups.flatMap((g) => g.rows);
  const cur = all.find((r) => r.id === sel) ?? all[0]!;

  return (
    <AgentFrame
      brand="Fieldwork"
      activeId="Memory"
      nav={[navSection("a", ["Thread", "Inbox", "Tasks", "Memory"], { Inbox: labels.inboxBadge }), navSection("w", ["Settings"], {}, "Workspace")]}
      asideWidth={389}
      aside={
        <DetailPanel tab={cur.text} tabIcon={<Brain />}>
          <h2 className="text-[1.0625rem] font-medium leading-6 text-fg">{cur.text}</h2>
          <div className="mt-3">
            <KeyValue label={labels.appliesTo} labelWidth={78}>
              <span className="inline-flex items-center gap-1.5"><Globe className="size-4 stroke-[1.5] text-muted" />{detail.appliesTo}<ChevronDown className="size-3.5 text-[#909096]" /></span>
            </KeyValue>
            <KeyValue label={labels.learned} labelWidth={78}>{detail.learned}</KeyValue>
            <KeyValue label={labels.used} labelWidth={78}>{detail.used}</KeyValue>
          </div>
          <Caption className="mt-4">{labels.cameFrom}</Caption>
          <div className="mt-2 rounded-lg border border-line bg-sunken p-3">
            <p className="text-[0.875rem] leading-5 text-muted">{detail.cameFrom.question}</p>
            <p className="mt-1.5 border-l-2 border-line-strong pl-2.5 text-[0.875rem] leading-5 text-fg">{detail.cameFrom.answer}</p>
            <div className="mt-2 flex items-center justify-between text-[0.8125rem] text-[#909096]">
              {detail.cameFrom.meta}
              <button type="button" className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-muted hover:bg-white/[0.04] hover:text-fg">{detail.cameFrom.open}<ChevronRight className="size-3.5" /></button>
            </div>
          </div>
          <Caption className="mt-4" count={detail.usedIn.length}>{labels.usedWhere}</Caption>
          <ul className="mt-2 flex flex-col gap-1">
            {detail.usedIn.map((u) => (
              <li key={u.id} className="flex items-start gap-2.5 rounded-lg px-1 py-1.5 hover:bg-white/[0.03]">
                <span className="mt-0.5 text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">{u.icon}</span>
                <div className="min-w-0 text-[0.875rem] leading-5">
                  <div className="text-fg">{u.title}</div>
                  <div className="text-[0.8125rem] text-muted">{u.note}</div>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => { setGone((g) => [...g, cur.id]); onForget?.(cur.id); }} className="mt-3 inline-flex h-8 items-center gap-2 rounded-md px-1 text-[0.875rem] text-muted hover:bg-white/[0.04] hover:text-danger">
            <Trash2 className="size-4 stroke-[1.5]" />{labels.forget}
          </button>
        </DetailPanel>
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center gap-3 px-3">
          <PillTabs tabs={tabs} value={filter} onValueChange={setFilter} aria-label="Memory" />
          <label className="ml-auto flex h-8 w-[14.5rem] items-center gap-2 rounded-lg bg-surface px-2.5 text-[#909096] focus-within:ring-1 focus-within:ring-line-strong">
            <Search className="size-4 stroke-[1.5]" />
            <input placeholder={labels.search} aria-label={labels.search} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
          </label>
          <Button variant="secondary" size="sm" leadingIcon={<Plus />} onClick={onRemember}>{labels.remember}</Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-[0.625rem] pb-3 pt-3">
          {groups.map((g) => {
            const rows = g.rows.filter((r) => !gone.includes(r.id));
            const isOpen = open[g.id] ?? true;
            return (
              <section key={g.id} className="mb-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen((o) => ({ ...o, [g.id]: !isOpen }))}
                  className="flex h-9 w-full items-center gap-2 rounded-lg bg-[#1e1e1e] px-3 text-[0.875rem] font-medium text-fg hover:bg-[#222]"
                >
                  <FolderOpen className="size-4 stroke-[1.5] text-muted" />
                  {g.label}
                  <span className="rounded-md bg-raised px-1.5 text-[0.75rem] font-normal leading-[1.125rem] text-muted">{rows.length}</span>
                  <ChevronDown className={cn("ml-auto size-3.5 text-[#909096] transition-transform", !isOpen && "-rotate-90")} />
                </button>
                {isOpen && (
                  <ul className="mt-1">
                    {rows.map((r) => {
                      const b = r.bump && t >= r.bump.at ? r.bump : undefined;
                      return (
                        <li key={r.id}>
                          <button
                            type="button"
                            aria-pressed={r.id === sel}
                            onClick={() => setSel(r.id)}
                            className={cn("flex h-[2.875rem] w-full items-center gap-3 rounded-lg px-3 text-left text-[0.875rem] transition-colors hover:bg-white/[0.03]", r.id === sel && "bg-[#202022]")}
                          >
                            <SourceIcon source={r.source} />
                            <span className="min-w-0 flex-1 truncate text-fg">{r.text}</span>
                            <span className="w-[6.875rem] truncate text-right text-[0.8125rem] text-[#909096]">{r.source}</span>
                            <span className="w-[2.75rem] text-right text-[0.8125rem] text-muted">{b ? b.uses : r.uses}×</span>
                            <span className="w-[2.75rem] text-right text-[0.8125rem] text-muted">{b ? b.last : r.last}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </AgentFrame>
  );
}

function SourceIcon({ source }: { source: string }) {
  const Icon = source === "Thread" ? MessageCircle : source === "You" ? User : source === "Decision" ? Inbox : source.includes(".") ? FileText : Brain;
  return <Icon className="size-4 shrink-0 stroke-[1.5] text-[#909096]" />;
}
