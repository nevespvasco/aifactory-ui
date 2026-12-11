/**
 * Shared frame for the agent-management screens (screens/agent-*): AppShell sidebar (Fieldwork / Northwind nav with
 * icons, optional promo + progress footer) and an optional right detail panel with a tab strip.
 * Reuses: screens/_layouts AppShell, screens/app-shell (ShellPromoCard, ShellProgressCard), lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import {
  Activity,
  BarChart3,
  Brain,
  CalendarClock,
  ClipboardList,
  Cog,
  Database,
  FlaskConical,
  Gauge,
  GitBranch,
  Home,
  Inbox,
  ListChecks,
  MessageCircle,
  PanelRight,
  Play,
  Rocket,
  ScrollText,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
  Workflow,
  Wrench,
  X,
  BookOpen,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { AppShell, shellProgressProps, shellPromoProps, shellProps, translateNav, type AppNavSection, type ScreenShell } from "../_layouts";
import { ShellProgressCard, ShellPromoCard, type ShellProgress, type ShellPromo } from "../app-shell/AppShellScreen";

const ic = "size-[1.125rem] stroke-[1.5]";

const icons: Record<string, ReactNode> = {
  Thread: <MessageCircle className={ic} />,
  Inbox: <Inbox className={ic} />,
  Tasks: <ListChecks className={ic} />,
  Memory: <Brain className={ic} />,
  Skills: <Sparkles className={ic} />,
  Schedules: <CalendarClock className={ic} />,
  Activity: <ClipboardList className={ic} />,
  Usage: <BarChart3 className={ic} />,
  Permissions: <Shield className={ic} />,
  Settings: <Cog className={ic} />,
  Overview: <Home className={ic} />,
  Agents: <Users className={ic} />,
  "Model usage": <Gauge className={ic} />,
  Runs: <Play className={ic} />,
  Tools: <Wrench className={ic} />,
  Executions: <Activity className={ic} />,
  Workflows: <Workflow className={ic} />,
  Guardrails: <ShieldCheck className={ic} />,
  Releases: <Rocket className={ic} />,
  Workload: <Layers className={ic} />,
  Orchestrations: <GitBranch className={ic} />,
  Traces: <ScrollText className={ic} />,
  Datasets: <Database className={ic} />,
  Knowledge: <BookOpen className={ic} />,
  Evals: <FlaskConical className={ic} />,
};

/** One sidebar section built from labels (icon looked up by label). `badges` maps label -> trailing text. */
export function navSection(id: string, labels: string[], badges: Record<string, string> = {}, label?: string): AppNavSection {
  return {
    id,
    label,
    items: labels.map((l) => ({
      id: l,
      label: l,
      icon: icons[l] ?? <Settings className={ic} />,
      trailing: badges[l] ? <span className="text-[0.8125rem] text-[#909096]">{badges[l]}</span> : undefined,
    })),
  };
}

/** What the app plugs into the frame (see `ScreenShell`). Nav item ids are the English labels, e.g. "Inbox". */
export type AgentShell = ScreenShell;

export interface AgentFrameProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring (navigation, search, user, translations). */
  shell?: AgentShell;
  /** Workspace name in the sidebar header. */
  brand: string;
  /** Sidebar sections (see `navSection`). */
  nav: AppNavSection[];
  /** Id (= label) of the active item. */
  activeId: string;
  /** Promo + progress cards pinned above the profile row. */
  footer?: { promo: ShellPromo; progress: ShellProgress };
  /** Right detail panel (see `DetailPanel`). */
  aside?: ReactNode;
  /** Width of the aside in native px. Default 410. */
  asideWidth?: number;
  /** Main card content. */
  children?: ReactNode;
  /** Extra classes on the scrolling main area. */
  contentClassName?: string;
}

/** Sidebar + main card (+ detail panel) used by every agent screen. */
export function AgentFrame({ shell, brand, nav, activeId, footer, aside, asideWidth = 410, children, contentClassName, ...rest }: AgentFrameProps) {
  return (
    <AppShell
      {...rest}
      {...shellProps(shell, { name: brand })}
      nav={translateNav(nav, shell)}
      activeId={activeId}
      sidebarFooter={
        footer && (
          <>
            <ShellPromoCard promo={footer.promo} {...shellPromoProps(shell)} />
            <ShellProgressCard p={footer.progress} {...shellProgressProps(shell)} />
          </>
        )
      }
      aside={aside}
      asideWidth={asideWidth}
      contentClassName={cn("overflow-hidden", contentClassName)}
    >
      {children}
    </AppShell>
  );
}

export interface DetailPanelProps {
  /** Tab label. */
  tab: string;
  /** Leading icon of the tab. */
  tabIcon?: ReactNode;
  /** Called when the tab's close button is pressed. */
  onClose?: () => void;
  /** Called when the panel toggle (top right) is pressed. */
  onTogglePanel?: () => void;
  /** Accessible names of the two buttons. */
  labels?: { closeTab?: string; togglePanel?: string };
  /** Panel body. */
  children: ReactNode;
  className?: string;
}

/** Right-hand detail panel: tab strip (tab pill + panel toggle) above a scrolling body. */
export function DetailPanel({ tab, tabIcon, onClose, onTogglePanel, labels, children, className }: DetailPanelProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between px-2">
        <div className="flex h-7 w-[10.3125rem] max-w-full items-center gap-2 rounded-md bg-surface px-2.5 text-[0.875rem] text-fg">
          {tabIcon && <span className="inline-flex shrink-0 text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">{tabIcon}</span>}
          <span className="min-w-0 flex-1 truncate">{tab}</span>
          <button type="button" aria-label={labels?.closeTab ?? "Close tab"} onClick={onClose} className="inline-flex text-muted hover:text-fg">
            <X className="size-3.5" />
          </button>
        </div>
        <button type="button" aria-label={labels?.togglePanel ?? "Toggle panel"} onClick={onTogglePanel} className="mr-1 inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
          <PanelRight className="size-[1.125rem] stroke-[1.5]" />
        </button>
      </div>
      <div className={cn("mx-1.5 mb-1.5 min-h-0 flex-1 overflow-hidden rounded-lg bg-surface px-4 pt-4", className)}>{children}</div>
    </div>
  );
}

/** Live indicator + primary action used in several screen headers. */
export function LiveDot({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.875rem] text-muted">
      <span className="size-1.5 rounded-full bg-success" />
      {label}
    </span>
  );
}

export { Search as AgentSearchIcon };
