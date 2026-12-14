/**
 * Shared pieces of the agent-* screens: workspace sidebar data builder, `AgentApp` (AppShell preconfigured with the
 * Fieldwork / Northwind sidebar), the right-hand panel tab bar and a few small tags.
 * Reuses: screens/_layouts AppShell, lucide-react.
 */
import { useEffect, useId, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import {
  Activity, BarChart3, Bell, Bot, Brain, Clock, FileText, Home, Inbox, LayoutGrid, LineChart,
  MessageSquare, PanelRight, Play, Shield, ShieldCheck, Sparkles, Users, Wrench, X, BookOpen, Workflow, Package,
  Search, Layers, Zap, ListTree, CalendarClock, ClipboardList, Cog, ListChecks, MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { AppShell, shellProps, translateNav, useScreenLayout, type AppNavSection, type AppShellProps, type ScreenShell } from "../_layouts";

const ic = "size-[1.125rem] stroke-[1.5]";
const ICONS: Record<string, ReactNode> = {
  Home: <Home className={ic} />, Chat: <MessageSquare className={ic} />, Thread: <MessageCircle className={ic} />,
  Runs: <Play className={ic} />, Analytics: <BarChart3 className={ic} />, Deliverables: <Package className={ic} />,
  Inbox: <Inbox className={ic} />, Tasks: <ListChecks className={ic} />, Memory: <Brain className={ic} />,
  Agents: <Users className={ic} />, Skills: <Sparkles className={ic} />, Schedules: <CalendarClock className={ic} />,
  Activity: <ClipboardList className={ic} />, Usage: <BarChart3 className={ic} />, Permissions: <Shield className={ic} />,
  Settings: <Cog className={ic} />, Orchestrations: <Workflow className={ic} />, Executions: <Play className={ic} />,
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
        trailing: it.count !== undefined ? <span className="text-[12.71px] tabular-nums text-[#909096] light:text-[#68686e]">{it.count}</span> : undefined,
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
  /** Ready-made header row drawn above the scrolling content instead of the 56px `header` bar (see `AgentHeader`). */
  bar?: ReactNode;
  /** Accessible name of the aside ("Schedule"); its resize handle is "Resize schedule". `shell.labels` overrides both. */
  asideName?: string;
}

/** AppShell with the agent app's sidebar chrome and, optionally, a page header (`header` / `headerActions` inside a 56px bar, or a ready-made `bar`). */
export function AgentApp({
  shell, workspace, nav, userName = "Alex Morgan", mark, search = "Search…", header, headerActions, bar, asideName, resizable, labels, contentClassName, children, ...rest
}: AgentAppProps) {
  const layout = useScreenLayout();
  const top = header || headerActions;
  return (
    <AppShell
      {...shellProps(
        shell,
        {
          name: workspace,
          icon: mark ? (
            <span className="inline-flex size-5 items-center justify-center rounded-[0.3125rem] bg-raised text-[0.6875rem] font-medium text-fg">{mark}</span>
          ) : undefined,
        },
        { user: { name: userName, initials: "AM" } },
      )}
      nav={translateNav(buildAgentNav(nav), shell)}
      searchPlaceholder={shell?.searchPlaceholder ?? search}
      labels={{ ...(asideName ? { details: asideName, resizeAside: `Resize ${asideName.toLowerCase()}` } : {}), ...shell?.labels, ...labels }}
      resizable={resizable ?? layout.resizable ?? false}
      asideClassName="[background-image:linear-gradient(rgb(0_0_0/0.12),rgb(0_0_0/0.12))]"
      contentClassName="overflow-hidden"
      {...rest}
    >
      <div className="flex h-full flex-col bg-sunken">
        {bar}
        {!bar && top && (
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

export interface AgentHeaderProps {
  /** Page title (h1). */
  title: string;
  /** Muted count after the title ("9", "6 / 7"). */
  count?: ReactNode;
  /** Accessible name of the count ("9 active"). */
  countLabel?: string;
  /** Gap in native px between the title and the count. Default 8.5. */
  countGap?: number;
  /** Controls between the title and the right edge (a tab strip). */
  children?: ReactNode;
  /** Controls pinned to the right edge. */
  actions?: ReactNode;
  className?: string;
}

/** 51px page header of an agent screen: title, muted count, optional tabs and right-hand actions, hairline underneath. */
export function AgentHeader({ title, count, countLabel, countGap = 8.5, children, actions, className }: AgentHeaderProps) {
  return (
    <header
      className={cn(
        "flex h-[51.2px] shrink-0 items-center gap-[12.8px] pl-[21.3px] pr-[12.8px] [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:py-1.5",
        className,
      )}
    >
      <h1 className="flex items-baseline text-[13.77px] font-medium text-fg">
        {title}
        {count !== undefined && (
          <span aria-label={countLabel} className="font-normal tabular-nums text-[#909096] light:text-[#68686e]" style={{ marginLeft: countGap }}>
            {count}
          </span>
        )}
      </h1>
      {children}
      {actions && <div className="ml-auto flex items-center gap-[8.5px]">{actions}</div>}
    </header>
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

export interface AsidePanelProps {
  /** Tab label. */
  tab: string;
  /** Leading icon of the tab. */
  tabIcon?: ReactNode;
  /** Extra control after the tab ("New tab"). */
  extra?: ReactNode;
  /** Width of the tab pill in native px. Default 165.5. */
  tabWidth?: number;
  /** Called when the tab's close button is pressed. */
  onClose?: () => void;
  /** Called when the panel toggle (top right) is pressed. */
  onTogglePanel?: () => void;
  /** Accessible names; `{tab}` in `closeTab` is replaced by the tab label. */
  labels?: { closeTab?: string; togglePanel?: string };
  /** Accessible name of the tab strip ("Schedule"). */
  name?: string;
  children: ReactNode;
  className?: string;
}

/** Right-hand panel: tab strip (tab pill, optional extra control, panel toggle) above a surface card with the body. */
export function AsidePanel({ tab, tabIcon, extra, tabWidth = 165.5, onClose, onTogglePanel, labels, name = "Details", children, className }: AsidePanelProps) {
  const id = useId();
  const closeName = (labels?.closeTab ?? "Close tab").replace("{tab}", tab);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[51px] shrink-0 items-start justify-between px-[5px] pt-[8.5px]">
        <div className="flex min-w-0 items-center">
          <div className="flex min-w-0 items-center px-[1.7px] py-[2px]">
            <span className="relative flex h-[30px] max-w-full items-center rounded-[7.7px] bg-surface ring-card" style={{ width: tabWidth }}>
              <div role="tablist" aria-label={name} className="contents">
                <button
                  type="button"
                  role="tab"
                  id={`${id}-tab`}
                  aria-selected
                  aria-controls={`${id}-panel`}
                  className="flex h-full min-w-0 flex-1 items-center gap-[6.8px] rounded-[7.7px] pl-[10.2px] pr-[28px] text-left text-[13.77px] text-fg outline-none focus-visible:ring-1 focus-visible:ring-white/40"
                >
                  {tabIcon && <span className="inline-flex shrink-0 text-subtle [&_svg]:size-[14.5px] [&_svg]:stroke-[1.5]">{tabIcon}</span>}
                  <span className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap [mask-image:linear-gradient(to_right,#000_calc(100%-14px),transparent)]">{tab}</span>
                </button>
              </div>
              <button
                type="button"
                aria-label={closeName}
                onClick={onClose}
                className="absolute right-[5px] top-1/2 inline-flex size-[17px] -translate-y-1/2 items-center justify-center rounded text-subtle outline-none hover:text-fg focus-visible:ring-1 focus-visible:ring-white/40 [&_svg]:size-[10.2px]"
              >
                <X />
              </button>
            </span>
          </div>
          {extra}
        </div>
        <button
          type="button"
          aria-label={labels?.togglePanel ?? "Toggle panel"}
          onClick={onTogglePanel}
          className="mr-px mt-[2.5px] inline-flex size-[30px] items-center justify-center rounded-md text-subtle outline-none transition-colors hover:bg-white/5 hover:text-fg focus-visible:ring-1 focus-visible:ring-white/40"
        >
          <PanelRight className="size-[17px] stroke-[1.5]" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-[10.2px] bg-surface px-[13.6px] pb-3 pt-[17px] [box-shadow:0_-0.5px_0_0_rgb(255_255_255/0.08),0_-1px_2px_0_rgb(0_0_0/0.03)]">
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab`} className={cn("flow-root h-full", className)}>
          {children}
        </div>
      </div>
    </div>
  );
}

export type TagTone = "success" | "danger" | "warning" | "info" | "neutral" | "accent";
const tone: Record<TagTone, string> = {
  success: "bg-success-bg text-success",
  danger: "bg-[#372021] text-[#ff8a7a]",
  warning: "bg-[#fb6a00]/14 text-[#ffb35c]",
  info: "bg-info-bg text-info",
  neutral: "bg-white/6 text-muted",
  accent: "bg-accent-bg text-accent",
};

/** Small status tag ("Done", "Needs you", "Failed"). */
export function StatusTag({ tone: t = "neutral", children, className }: { tone?: TagTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-[18.8px] shrink-0 items-center gap-1 rounded-[4.3px] px-[6px] text-[11.66px] font-medium leading-none whitespace-nowrap", tone[t], className)}>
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
