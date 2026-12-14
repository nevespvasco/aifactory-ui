/**
 * Shared frame for the agent-management screens (screens/agent-*): AppShell sidebar (Fieldwork / Northwind nav with
 * icons, optional promo + progress footer) and an optional right detail panel with a tab strip.
 * Reuses: screens/_layouts AppShell, screens/app-shell (ShellPromoCard, ShellProgressCard), lucide-react.
 */
import { useId, type HTMLAttributes, type ReactNode } from "react";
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
import { AppShell, shellProgressProps, shellPromoProps, shellProps, translateNav, useScreenLayout, type AppNavSection, type ScreenShell } from "../_layouts";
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
      trailing: badges[l] ? <span className="text-[0.8125rem] text-[#909096] light:text-[#68686e]">{badges[l]}</span> : undefined,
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
  /** Accessible name of the aside ("Step"); its resize handle is "Resize step". `shell.labels` overrides both. */
  asideName?: string;
  /** Drag handles on the sidebar and aside edges. Default: off, or `ScreenLayoutProvider resizable`. */
  resizable?: boolean;
  /** Main card content. */
  children?: ReactNode;
  /** Extra classes on the scrolling main area. */
  contentClassName?: string;
}

/** Sidebar + main card (+ detail panel) used by every agent screen. */
export function AgentFrame({ shell, brand, nav, activeId, footer, aside, asideWidth = 410, asideName, resizable, children, contentClassName, ...rest }: AgentFrameProps) {
  const layout = useScreenLayout();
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
      labels={{ ...(asideName ? { details: asideName, resizeAside: `Resize ${asideName.toLowerCase()}` } : {}), ...shell?.labels }}
      resizable={resizable ?? layout.resizable ?? false}
      aside={aside}
      asideWidth={asideWidth}
      asideClassName="[background-image:linear-gradient(rgb(0_0_0/0.12),rgb(0_0_0/0.12))]"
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
  /** Accessible names of the two buttons; `{tab}` in `closeTab` is replaced by the tab label. */
  labels?: { closeTab?: string; togglePanel?: string };
  /** Accessible name of the tab strip and the body ("Step"). Default "Details". */
  name?: string;
  /** Panel body. */
  children: ReactNode;
  className?: string;
}

/** Right-hand detail panel: tab strip (tab pill + panel toggle) above a scrolling body. */
export function DetailPanel({ tab, tabIcon, onClose, onTogglePanel, labels, name = "Details", children, className }: DetailPanelProps) {
  const id = useId();
  const closeName = (labels?.closeTab ?? "Close tab").replace("{tab}", tab);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[51px] shrink-0 items-start justify-between px-[5px] pt-[8.5px]">
        <div className="flex min-w-0 items-center px-[1.7px] py-[2px]">
          <span className="relative flex h-[30px] w-[165.5px] max-w-full items-center rounded-[7.7px] bg-surface ring-card">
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
