/**
 * Screen: agent permissions (Fieldwork). Autonomy level cards, per-app summary rows with share bars, red lines,
 * and a detail panel for the selected app (what it reads / needs care for, with per-action levels and recent use).
 * Reuses: screens/_shared/{agent-frame,agent-bits}, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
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
  /** Pill colour: "approved" uses the accent tint. Defaults to "approved" when `outcome` is "Approved", else a neutral pill. */
  tone?: "approved" | "neutral";
}

export interface RedLine {
  id: string;
  label: string;
  app: string;
  icon: ReactNode;
  level: string;
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentPermissionsLabels {
  /** Accessible name of the detail tab's close button. */
  closeTab: string;
  /** Accessible name of the detail panel toggle. */
  togglePanel: string;
  /** Detail tab title when no app is available to show. */
  noApp: string;
  /** Detail body when no app is available to show. */
  noAppHint: string;
}

const defaultLabels: AgentPermissionsLabels = {
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
  noApp: "No app",
  noAppHint: "No app selected",
};

export interface AgentPermissionsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  /** Translated texts; English by default. */
  labels?: Partial<AgentPermissionsLabels>;
  title: string;
  intro: string;
  levelsTitle: string;
  levels: AutonomyLevel[];
  /** Autonomy level shown at load (use `level` to control it). */
  levelId: string;
  /** Controlled autonomy level; `onLevelChange` reports every change. */
  level?: string;
  summary: { own: number; ask: number; never: number; template: (own: number, ask: number, never: number) => ReactNode };
  appsTitle: string;
  apps: PermissionApp[];
  /** App shown in the detail panel at load (use `selectedApp` to control it). */
  selectedAppId: string;
  /** Controlled selected app id; `onSelectedAppChange` reports every change. */
  selectedApp?: string;
  /** Called with the app id when the selected app changes. */
  onSelectedAppChange?: (id: string) => void;
  /** Controlled per-action levels by action id (missing ids fall back to the action's own `level`). */
  actionLevels?: Record<string, AppAction["level"]>;
  /** Per-action levels at load when uncontrolled; merged over the levels declared in `detail.groups`. */
  defaultActionLevels?: Record<string, AppAction["level"]>;
  /** Called with the whole map when an action's level changes. */
  onActionLevelsChange?: (levels: Record<string, AppAction["level"]>) => void;
  /** Called with the action id, the new level and the action when one action's level changes. */
  onActionLevelChange?: (id: string, level: AppAction["level"], action: AppAction) => void;
  /** Controlled limit amounts by action id (missing ids fall back to the action's `limit.amount`). */
  limits?: Record<string, string>;
  /** Limit amounts at load when uncontrolled. */
  defaultLimits?: Record<string, string>;
  /** Called with the whole map when a limit amount is edited. */
  onLimitsChange?: (limits: Record<string, string>) => void;
  /** Called with the action id, the new amount and the action when a limit input is edited. */
  onLimitChange?: (id: string, amount: string, action: AppAction) => void;
  summaryLabels: { own: string; ask: string; never: string };
  redLines: { title: string; hint: string; items: RedLine[] };
  detail: { vendor: string; groups: AppActionGroup[]; latelyTitle: string; recent: AppRecent[]; levelLabels: Record<AppAction["level"], string> };
  inboxBadge: string;
  /** Called with the level id when the autonomy level changes. */
  onLevelChange?: (id: string) => void;
  /** Called with the app id and the app each time an app row is pressed. */
  onSelectApp?: (id: string, app: PermissionApp) => void;
  /** Called with the app id and the app when the detail tab's close button is pressed. */
  onCloseDetail?: (id: string, app: PermissionApp) => void;
  /** Called when the detail panel toggle is pressed. */
  onToggleDetail?: () => void;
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
export function AgentPermissionsScreen({
  shell, labels: labelsProp, title, intro, levelsTitle, levels: levelsProp, levelId, level: levelProp, summary, appsTitle, apps, selectedAppId, selectedApp, onSelectedAppChange, actionLevels, defaultActionLevels, onActionLevelsChange, onActionLevelChange, limits: limitsProp, defaultLimits, onLimitsChange, onLimitChange, summaryLabels, redLines, detail, inboxBadge, onLevelChange, onSelectApp, onCloseDetail, onToggleDetail, ...rest
}: AgentPermissionsScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const [level, setLevel] = useControllableState<string>({ value: levelProp, defaultValue: levelId, onChange: onLevelChange });
  const [sel, setSel] = useControllableState<string>({ value: selectedApp, defaultValue: selectedAppId, onChange: onSelectedAppChange });
  const [levels, setLevels] = useControllableState<Record<string, AppAction["level"]>>({
    value: actionLevels,
    defaultValue: { ...Object.fromEntries(detail.groups.flatMap((g) => g.actions.map((a) => [a.id, a.level]))), ...defaultActionLevels },
    onChange: onActionLevelsChange,
  });
  const [limits, setLimits] = useControllableState<Record<string, string>>({ value: limitsProp, defaultValue: defaultLimits ?? {}, onChange: onLimitsChange });
  const app = apps.find((a) => a.id === sel) ?? apps[0];
  const opts = (["own", "ask", "never"] as const).map((k) => ({ value: k, label: detail.levelLabels[k], dot: levelDot[k] }));
  const text = (a: PermissionApp) =>
    [a.own && `${a.own} ${summaryLabels.own}`, a.ask && `${summaryLabels.ask} ${a.ask}`, a.never && `${summaryLabels.never} ${a.never}`].filter(Boolean).join(" · ");
  const total = summary.own + summary.ask + summary.never;

  return (
    <AgentFrame
      {...rest}
      shell={shell}
      brand="Fieldwork"
      activeId="Permissions"
      nav={[
        navSection("a", ["Thread", "Inbox", "Tasks", "Memory"], { Inbox: inboxBadge }),
        navSection("w", ["Schedules", "Activity", "Usage", "Permissions", "Settings"], {}, "Workspace"),
      ]}
      aside={
        !app ? (
          <DetailPanel tab={labels.noApp} labels={labels} onTogglePanel={onToggleDetail}>
            <p className="text-[0.875rem] text-muted">{labels.noAppHint}</p>
          </DetailPanel>
        ) : (
        <DetailPanel tab={app.name} tabIcon={<span className="[&_svg]:size-4">{app.icon}</span>} labels={labels} onClose={() => onCloseDetail?.(app.id, app)} onTogglePanel={onToggleDetail}>
          <div className="flex items-center gap-3">
            <span className="inline-flex size-[2.375rem] items-center justify-center rounded-lg bg-[#635bff] [&_svg]:size-6">{app.icon}</span>
            <div>
              <div className="text-[1rem] font-medium leading-5 text-fg">{app.name}</div>
              <div className="text-[0.8125rem] text-muted">{detail.vendor}</div>
            </div>
          </div>
          {detail.groups.map((g) => (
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
                      <InlineSelect aria-label={a.label} value={levels[a.id] ?? a.level} options={opts} onValueChange={(v) => { setLevels((l) => ({ ...l, [a.id]: v as AppAction["level"] })); onActionLevelChange?.(a.id, v as AppAction["level"], a); }} />
                    </div>
                    {a.limit && (levels[a.id] ?? a.level) === "own" && (
                      <div className="ml-6 mt-1 flex items-center gap-2 text-[0.8125rem] text-muted">
                        {a.limit.before}
                        <input aria-label={a.limit.before} value={limits[a.id] ?? a.limit.amount} onChange={(e) => { const amount = e.target.value; setLimits((l) => ({ ...l, [a.id]: amount })); onLimitChange?.(a.id, amount, a); }} className="h-6 w-11 rounded-md border border-line bg-surface px-1.5 text-center text-[0.8125rem] text-fg outline-none focus-visible:border-line-strong" />
                        {a.limit.unit} {a.limit.after}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Caption className="mt-6">{detail.latelyTitle}</Caption>
          <ul className="mt-2">
            {detail.recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-lg px-1 py-2 hover:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="truncate text-[0.875rem] text-fg">{r.title}</div>
                  <div className="text-[0.8125rem] text-muted">{r.meta}</div>
                </div>
                <span className={cn("ml-3 shrink-0 rounded-md px-2 text-[0.75rem] leading-5", (r.tone ?? (r.outcome === "Approved" ? "approved" : "neutral")) === "approved" ? "bg-[#2a2e3d] text-[#a9b6f5]" : "bg-raised text-muted")}>{r.outcome}</span>
              </li>
            ))}
          </ul>
        </DetailPanel>
        )
      }
      asideWidth={410}
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center px-4">
          <span className="text-[0.875rem] font-medium text-fg">{title}</span>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[41.875rem] pb-8 pt-7 @max-[46rem]/main:px-4">
            <p className="text-[0.875rem] leading-5 text-muted">{intro}</p>
            <Caption className="mt-5">{levelsTitle}</Caption>
            <div className="mt-2 rounded-xl border border-line bg-surface p-2">
              <div role="radiogroup" aria-label={levelsTitle} className="grid grid-cols-3 gap-1.5 @max-[48rem]/main:grid-cols-1">
                {levelsProp.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={l.id === level}
                    onClick={() => setLevel(l.id)}
                    className={cn("h-[6.1875rem] rounded-lg border px-3 py-2.5 text-left transition-colors @max-[48rem]/main:h-auto", l.id === level ? "border-line-strong bg-raised" : "border-transparent hover:bg-white/[0.03]")}
                  >
                    <span className={cn("flex items-center gap-2 text-[0.875rem]", l.id === level ? "text-fg" : "text-muted")}><span className="[&_svg]:size-4 [&_svg]:stroke-[1.5]">{l.icon}</span>{l.label}</span>
                    <span className="mt-1.5 block text-[0.8125rem] leading-[1.125rem] text-muted">{l.hint}</span>
                  </button>
                ))}
              </div>
              <div className="px-2 pb-1 pt-7 text-[0.875rem] text-muted">{summary.template(summary.own, summary.ask, summary.never)}</div>
              <div className="mx-2 mb-4 mt-1 flex h-1 gap-px overflow-hidden rounded-full" aria-hidden>
                <span style={{ flex: summary.own, background: "#c9c9cc" }} />
                <span style={{ flex: summary.ask, background: "#d6a83a" }} />
                <span style={{ flex: summary.never, background: "#3a3a3e" }} />
              </div>
              <span className="sr-only">{total}</span>
            </div>
            <Caption className="mt-5" count={apps.length}>{appsTitle}</Caption>
            <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
              {apps.map((a) => (
                <li key={a.id} className="border-b border-line/60 last:border-0">
                  <button
                    type="button"
                    aria-pressed={a.id === sel}
                    onClick={() => { setSel(a.id); onSelectApp?.(a.id, a); }}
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
            <Caption className="mt-5">{redLines.title}</Caption>
            <p className="mt-0.5 text-[0.8125rem] text-[#909096] light:text-[#68686e]">{redLines.hint}</p>
            <ul className="mt-2 overflow-hidden rounded-xl border border-line bg-surface">
              {redLines.items.map((r) => (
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
