/**
 * Screen: agent permissions (Fieldwork). Autonomy level cards, per-app summary rows with share bars, red lines,
 * and a detail panel for the selected app (what it reads / needs care for, with per-action levels and recent use).
 * Reuses: screens/_shared/{agent-frame,agent-bits}, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { AgentFrame, DetailPanel, navSection, type AgentShell } from "../_shared/agent-frame";
import { Caption, InlineSelect } from "../_shared/agent-bits";

export interface AutonomyLevel {
  id: string;
  label: string;
  hint: string;
  icon: ReactNode;
}

export interface PermissionApp {
  id: string;
  name: string;
  sub: string;
  icon: ReactNode;
  own: number;
  ask: number;
  never: number;
}

export interface AppAction {
  id: string;
  label: string;
  level: "own" | "ask" | "never";
  /** Extra line under an "On its own" action: label, amount, unit, tail. */
  limit?: { before: string; amount: string; unit: string; after: string };
}

export interface AppActionGroup {
  id: string;
  title: string;
  count: number;
  /** Summary level shown right of the group heading ("Mixed"). Omit to show none. */
  summary?: string;
  actions: AppAction[];
}

export interface AppRecent {
  id: string;
  title: string;
  meta: string;
  outcome: string;
}

export interface RedLine {
  id: string;
  label: string;
  app: string;
  icon: ReactNode;
  level: string;
}

export interface AgentPermissionsScreenProps {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  title: string;
  intro: string;
  levelsTitle: string;
  levels: AutonomyLevel[];
  levelId: string;
  summary: { own: number; ask: number; never: number; template: (own: number, ask: number, never: number) => ReactNode };
  appsTitle: string;
  apps: PermissionApp[];
  selectedAppId: string;
  summaryLabels: { own: string; ask: string; never: string };
  redLines: { title: string; hint: string; items: RedLine[] };
  detail: { vendor: string; groups: AppActionGroup[]; latelyTitle: string; recent: AppRecent[]; levelLabels: Record<AppAction["level"], string> };
  inboxBadge: string;
  onLevelChange?: (id: string) => void;
  onSelectApp?: (id: string) => void;
}

const levelDot = { own: "#4a9cf5", ask: "#d6a83a", never: "#6b6b70" } as const;

function ShareBar({ own, ask, never, className }: { own: number; ask: number; never: number; className?: string }) {
  return (
    <span className={cn("flex h-1 w-[2.875rem] gap-px overflow-hidden rounded-full", className)} aria-hidden>
      {own > 0 && <span style={{ flex: own, background: "#7aa7f0" }} />}
      {ask > 0 && <span style={{ flex: ask, background: "#d6a83a" }} />}
      {never > 0 && <span style={{ flex: never, background: "#4a4a50" }} />}
    </span>
  );
}

/** Agent permissions screen. */
export function AgentPermissionsScreen(p: AgentPermissionsScreenProps) {
  const [level, setLevel] = useState(p.levelId);
  const [sel, setSel] = useState(p.selectedAppId);
  const [levels, setLevels] = useState<Record<string, AppAction["level"]>>(() => Object.fromEntries(p.detail.groups.flatMap((g) => g.actions.map((a) => [a.id, a.level]))));
  const app = p.apps.find((a) => a.id === sel) ?? p.apps[0]!;
  const opts = (["own", "ask", "never"] as const).map((k) => ({ value: k, label: p.detail.levelLabels[k], dot: levelDot[k] }));
  const text = (a: PermissionApp) =>
    [a.own && `${a.own} ${p.summaryLabels.own}`, a.ask && `${p.summaryLabels.ask} ${a.ask}`, a.never && `${p.summaryLabels.never} ${a.never}`].filter(Boolean).join(" · ");
  const total = p.summary.own + p.summary.ask + p.summary.never;

  return (
    <AgentFrame
      shell={p.shell}
      brand="Fieldwork"
      activeId="Permissions"
      nav={[
        navSection("a", ["Thread", "Inbox", "Tasks", "Memory"], { Inbox: p.inboxBadge }),
        navSection("w", ["Schedules", "Activity", "Usage", "Permissions", "Settings"], {}, "Workspace"),
      ]}
      aside={
        <DetailPanel tab={app.name} tabIcon={<span className="[&_svg]:size-4">{app.icon}</span>}>
          <div className="flex items-center gap-3">
            <span className="inline-flex size-[2.375rem] items-center justify-center rounded-lg bg-[#635bff] [&_svg]:size-6">{app.icon}</span>
            <div>
              <div className="text-[1rem] font-medium leading-5 text-fg">{app.name}</div>
              <div className="text-[0.8125rem] text-muted">{p.detail.vendor}</div>
            </div>
          </div>
          {p.detail.groups.map((g) => (
            <section key={g.id} className="mt-6">
              <div className="flex items-center justify-between">
                <Caption count={g.count}>{g.title}</Caption>
                {g.summary && (
                  <InlineSelect aria-label={g.title} value="mixed" options={[{ value: "mixed", label: g.summary, dot: "#8b8b8f" }]} />
                )}
              </div>
              <ul className="mt-2 flex flex-col gap-1.5">
                {g.actions.map((a) => (
                  <li key={a.id} className="rounded-lg border border-line bg-sunken px-3 py-2">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2.5 text-[0.875rem] text-fg"><span className="size-3.5 rounded-sm border border-line-strong" aria-hidden />{a.label}</span>
                      <InlineSelect aria-label={a.label} value={levels[a.id]!} options={opts} onValueChange={(v) => setLevels((l) => ({ ...l, [a.id]: v as AppAction["level"] }))} />
                    </div>
                    {a.limit && levels[a.id] === "own" && (
                      <div className="ml-6 mt-1 flex items-center gap-2 text-[0.8125rem] text-muted">
                        {a.limit.before}
                        <input aria-label={a.limit.before} defaultValue={a.limit.amount} className="h-6 w-11 rounded-md border border-line bg-surface px-1.5 text-center text-[0.8125rem] text-fg outline-none focus-visible:border-line-strong" />
                        {a.limit.unit} {a.limit.after}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Caption className="mt-6">{p.detail.latelyTitle}</Caption>
          <ul className="mt-2">
            {p.detail.recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-lg px-1 py-2 hover:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="truncate text-[0.875rem] text-fg">{r.title}</div>
                  <div className="text-[0.8125rem] text-muted">{r.meta}</div>
                </div>
                <span className={cn("ml-3 shrink-0 rounded-md px-2 text-[0.75rem] leading-5", r.outcome === "Approved" ? "bg-[#2a2e3d] text-[#a9b6f5]" : "bg-raised text-muted")}>{r.outcome}</span>
              </li>
            ))}
          </ul>
        </DetailPanel>
      }
      asideWidth={410}
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center px-4">
          <span className="text-[0.875rem] font-medium text-fg">{p.title}</span>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-[41.875rem] pb-8 pt-7">
            <p className="text-[0.875rem] leading-5 text-muted">{p.intro}</p>
            <Caption className="mt-5">{p.levelsTitle}</Caption>
            <div className="mt-2 rounded-xl border border-line bg-surface p-2">
              <div role="radiogroup" aria-label={p.levelsTitle} className="grid grid-cols-3 gap-1.5">
                {p.levels.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={l.id === level}
                    onClick={() => { setLevel(l.id); p.onLevelChange?.(l.id); }}
                    className={cn("h-[6.1875rem] rounded-lg border px-3 py-2.5 text-left transition-colors", l.id === level ? "border-line-strong bg-raised" : "border-transparent hover:bg-white/[0.03]")}
                  >
                    <span className={cn("flex items-center gap-2 text-[0.875rem]", l.id === level ? "text-fg" : "text-muted")}><span className="[&_svg]:size-4 [&_svg]:stroke-[1.5]">{l.icon}</span>{l.label}</span>
                    <span className="mt-1.5 block text-[0.8125rem] leading-[1.125rem] text-muted">{l.hint}</span>
                  </button>
                ))}
              </div>
              <div className="px-2 pb-1 pt-7 text-[0.875rem] text-muted">{p.summary.template(p.summary.own, p.summary.ask, p.summary.never)}</div>
              <div className="mx-2 mb-4 mt-1 flex h-1 gap-px overflow-hidden rounded-full" aria-hidden>
                <span style={{ flex: p.summary.own, background: "#c9c9cc" }} />
                <span style={{ flex: p.summary.ask, background: "#d6a83a" }} />
                <span style={{ flex: p.summary.never, background: "#3a3a3e" }} />
              </div>
              <span className="sr-only">{total}</span>
            </div>
            <Caption className="mt-5" count={p.apps.length}>{p.appsTitle}</Caption>
            <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
              {p.apps.map((a) => (
                <li key={a.id} className="border-b border-line/60 last:border-0">
                  <button
                    type="button"
                    aria-pressed={a.id === sel}
                    onClick={() => { setSel(a.id); p.onSelectApp?.(a.id); }}
                    className={cn("flex h-[3.4375rem] w-full items-center gap-3 px-3 text-left transition-colors hover:bg-white/[0.03]", a.id === sel && "bg-[#202022]")}
                  >
                    <span className="inline-flex size-[1.875rem] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white [&_svg]:size-5">{a.icon}</span>
                    <span className="min-w-0 flex-1 leading-[1.125rem]">
                      <span className="block text-[0.875rem] text-fg">{a.name}</span>
                      <span className="block truncate text-[0.8125rem] text-muted">{a.sub}</span>
                    </span>
                    <ShareBar own={a.own} ask={a.ask} never={a.never} />
                    <span className="text-[0.8125rem] text-muted">{text(a)}</span>
                    <ChevronRight className="size-3.5 text-[#909096]" />
                  </button>
                </li>
              ))}
            </ul>
            <Caption className="mt-5">{p.redLines.title}</Caption>
            <p className="mt-0.5 text-[0.8125rem] text-[#909096]">{p.redLines.hint}</p>
            <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
              {p.redLines.items.map((r) => (
                <li key={r.id} className="flex h-[3.4375rem] items-center gap-3 border-b border-line/60 px-3 last:border-0">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white [&_svg]:size-4">{r.icon}</span>
                  <span className="min-w-0 flex-1 leading-[1.125rem]"><span className="block text-[0.875rem] text-fg">{r.label}</span><span className="block text-[0.8125rem] text-muted">{r.app}</span></span>
                  <InlineSelect aria-label={r.label} value="never" options={[{ value: "never", label: r.level, dot: levelDot.never }]} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </AgentFrame>
  );
}
void ChevronDown;
