/**
 * Shared pieces of the agent-* screens: workspace sidebar data builder, `AgentApp` (AppShell preconfigured with the
 * Fieldwork / Northwind sidebar), the right-hand panel tab bar and a few small tags.
 * Reuses: screens/_layouts AppShell, lucide-react.
 */
import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import {
  Activity, BarChart3, Bell, Bot, Brain, Calendar, CheckSquare, Clock, FileText, Gauge, Home, Inbox, LayoutGrid, LineChart,
  MessageSquare, PanelRight, Play, Settings, Shield, ShieldCheck, Sparkles, Users, Wrench, X, BookOpen, Workflow, Package,
  Search, Layers, Zap, ListTree,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { AppShell, shellProps, translateNav, type AppNavSection, type AppShellProps, type ScreenShell } from "../_layouts";

const ic = "size-[1.125rem] stroke-[1.5]";
const ICONS: Record<string, ReactNode> = {
  Home: <Home className={ic} />, Chat: <MessageSquare className={ic} />, Thread: <MessageSquare className={ic} />,
  Runs: <Play className={ic} />, Analytics: <BarChart3 className={ic} />, Deliverables: <Package className={ic} />,
  Inbox: <Inbox className={ic} />, Tasks: <CheckSquare className={ic} />, Memory: <Brain className={ic} />,
  Agents: <Users className={ic} />, Skills: <Sparkles className={ic} />, Schedules: <Calendar className={ic} />,
  Activity: <Activity className={ic} />, Usage: <Gauge className={ic} />, Permissions: <Shield className={ic} />,
  Settings: <Settings className={ic} />, Orchestrations: <Workflow className={ic} />, Executions: <Play className={ic} />,
  Traces: <ListTree className={ic} />, Tools: <Wrench className={ic} />, Knowledge: <BookOpen className={ic} />,
  Overview: <LayoutGrid className={ic} />, Workload: <LineChart className={ic} />, Guardrails: <ShieldCheck className={ic} />,
  Workflows: <Workflow className={ic} />, "Board prep": <FileText className={ic} />, "Revenue ops": <Layers className={ic} />,
  "Inbox triage": <Inbox className={ic} />, Notifications: <Bell className={ic} />, Clock: <Clock className={ic} />,
  Bot: <Bot className={ic} />, Search: <Search className={ic} />, Zap: <Zap className={ic} />,
};

export interface AgentNavEntry {
  /** Visible label (also the icon lookup key). */
  label: string;
  /** Trailing count. */
  count?: number;
}
export interface AgentNavGroup {
  /** Muted section heading. */
  label?: string;
  items: (string | AgentNavEntry)[];
}

/** Builds AppShell nav sections from plain labels. The item id is the label. */
export function buildAgentNav(groups: AgentNavGroup[]): AppNavSection[] {
  return groups.map((g, i) => ({
    id: `g${i}`,
    label: g.label,
    items: g.items.map((e) => {
      const it = typeof e === "string" ? { label: e } : e;
      return {
        id: it.label,
        label: it.label,
        icon: ICONS[it.label] ?? <Bot className={ic} />,
        trailing: it.count !== undefined ? <span className="text-[0.8125rem] tabular-nums text-subtle">{it.count}</span> : undefined,
      };
    }),
  }));
}

export interface AgentAppProps extends Omit<AppShellProps, "brand" | "nav" | "user"> {
  /** App wiring of the sidebar (navigation, search, user, translations, `fluid`). Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Workspace name ("Fieldwork"). */
  workspace: string;
  /** Sidebar groups. */
  nav: AgentNavGroup[];
  /** Signed-in user's name (overridden by `shell.user`). */
  userName?: string;
  /** Mark letter in the workspace switcher; defaults to the first letter. */
  mark?: string;
  /** Search placeholder (overridden by `shell.searchPlaceholder`). */
  search?: string;
}

/** AppShell with the agent app's sidebar chrome and a 56px page header drawn inside the content card. */
export function AgentApp({
  shell, workspace, nav, userName = "Alex Morgan", mark, search = "Search...", header, headerActions, contentClassName, children, ...rest
}: AgentAppProps) {
  const bar = header || headerActions;
  return (
    <AppShell
      {...shellProps(
        shell,
        {
          name: workspace,
          icon: (
            <span className="inline-flex size-5 items-center justify-center rounded-[0.3125rem] bg-raised text-[0.6875rem] font-medium text-fg">
              {mark ?? workspace[0]}
            </span>
          ),
        },
        { user: { name: userName, initials: "AM" } },
      )}
      nav={translateNav(buildAgentNav(nav), shell)}
      searchPlaceholder={shell?.searchPlaceholder ?? search}
      contentClassName="overflow-hidden"
      {...rest}
    >
      <div className="flex h-full flex-col">
        {bar && (
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-4">
            <div className="flex min-w-0 items-center gap-1.5">{header}</div>
            <div className="flex items-center gap-1.5">{headerActions}</div>
          </div>
        )}
        <div className={cn("min-h-0 flex-1 overflow-y-auto", contentClassName)}>{children}</div>
      </div>
    </AppShell>
  );
}

/** Accessible names of the two buttons of `AsideBar`. */
export interface AsideBarLabels {
  closeTab: string;
  togglePanel: string;
}
const defaultAsideLabels: AsideBarLabels = { closeTab: "Close tab", togglePanel: "Toggle panel" };

/** Tab bar at the top of the right-hand panel: one closable tab + panel toggle. */
export function AsideBar({
  title,
  icon,
  extra,
  onClose,
  onTogglePanel,
  labels,
}: {
  title: string;
  icon?: ReactNode;
  extra?: ReactNode;
  /** Called when the tab's close "x" is pressed; without it the "x" stays a plain glyph. */
  onClose?: () => void;
  /** Called when the panel toggle (top right) is pressed. */
  onTogglePanel?: () => void;
  /** Accessible names of the close and toggle buttons. */
  labels?: Partial<AsideBarLabels>;
}) {
  const t = { ...defaultAsideLabels, ...labels };
  return (
    <div className="flex h-10 shrink-0 items-center justify-between px-3">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="inline-flex h-[1.625rem] max-w-[11.875rem] items-center gap-1.5 rounded-md border border-line-strong bg-surface px-2 text-[0.875rem] text-fg [&_svg]:size-3.5 [&_svg]:text-muted">
          {icon}
          <span className="truncate">{title}</span>
          {onClose ? (
            <button type="button" aria-label={t.closeTab} onClick={onClose} className="ml-1 inline-flex shrink-0 text-subtle">
              <X className="size-3 shrink-0 text-subtle" />
            </button>
          ) : (
            <X className="ml-1 size-3 shrink-0 text-subtle" aria-label={t.closeTab} />
          )}
        </span>
        {extra}
      </div>
      <button type="button" aria-label={t.togglePanel} onClick={onTogglePanel} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
        <PanelRight className="size-[1.125rem] stroke-[1.5]" />
      </button>
    </div>
  );
}

export type TagTone = "success" | "danger" | "warning" | "info" | "neutral" | "accent";
const tone: Record<TagTone, string> = {
  success: "bg-success-bg text-success",
  danger: "bg-danger-bg text-danger",
  warning: "bg-warning-bg text-warning",
  info: "bg-info-bg text-info",
  neutral: "bg-raised text-muted",
  accent: "bg-accent-bg text-accent",
};

/** Small status tag ("Done", "Needs you", "Failed"). */
export function StatusTag({ tone: t = "neutral", children, className }: { tone?: TagTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded-[0.3125rem] px-1.5 text-[0.71875rem] leading-none", tone[t], className)}>
      {children}
    </span>
  );
}

/** Quiet section label used in side panels and lists. */
export function SectionLabel({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between text-[0.8125rem] text-muted", className)}>
      <span>{children}</span>
      {action}
    </div>
  );
}

/** Coloured dot (project / agent colours). */
export function ColorDot({ color, className }: { color: string; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-[0.4375rem] shrink-0 rounded-[0.125rem]", className)} style={{ background: color }} />;
}

/** Seconds since mount (or `start`), updated every 80ms; frozen at `start` when `autoPlay` is false. */
export function useRunClock(autoPlay: boolean, start: number, max = 60) {
  const [t, setT] = useState(start);
  const reduced = useReducedMotion();
  useEffect(() => {
    setT(reduced && autoPlay ? max : start);
    if (!autoPlay || reduced) return;
    const began = performance.now() - start * 1000;
    const id = setInterval(() => setT(Math.min((performance.now() - began) / 1000, max)), 80);
    return () => clearInterval(id);
  }, [autoPlay, start, max, reduced]);
  return t;
}
