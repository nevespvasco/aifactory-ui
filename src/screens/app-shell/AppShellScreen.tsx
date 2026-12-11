/**
 * Screen: app shell (sidebar + content card + right browser panel). Also the flat variant via `flat`.
 * The sidebar cards (ShellPromoCard, ShellProgressCard) are shared by the other screen frames; their close / link / click
 * controls take optional callbacks. Reuses: screens/_layouts AppShell, lucide-react.
 */
import type { HTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { ChevronRight, FileText, FolderClosed, FolderOpen, Globe, LayoutGrid, Link2, Plus, SquarePen, SquareTerminal, StickyNote, X, PanelRight, ChevronDown } from "lucide-react";
import { AppShell, shellProgressProps, shellPromoProps, shellProps, translateNav, type AppNavSection, type ScreenShell } from "../_layouts";
import { cn } from "@/lib/cn";

export interface ShellPromo {
  /** Tab label ("New in Acme"). */
  tab: string;
  /** Eyebrow of the card. */
  eyebrow: string;
  /** Card headline. */
  title: string;
  /** Link row ("Full changelog"). */
  link: string;
}
export interface ShellProgress {
  /** Card title. */
  title: string;
  /** Percent complete 0-100. */
  percent: number;
  /** Status line parts. */
  status: string;
  /** Call to action text. */
  cta: string;
}
export interface PanelTool {
  id: string;
  label: string;
  icon: ReactNode;
  shortcut: string;
}
export interface PanelSuggestion {
  id: string;
  /** Tile letter. */
  letter: string;
  title: string;
  host: string;
}
/** UI text of the promo card, so it can be translated. */
export interface ShellPromoLabels {
  /** Accessible name of the close control on the promo tab. */
  dismiss: string;
}
/** UI text of the app shell screen, so it can be translated. */
export interface AppShellScreenLabels {
  /** Accessible name of the "new tab" button. */
  newTab: string;
  /** Accessible name of the close control on the open tab. */
  closeTab: string;
  /** Accessible name of the right panel toggle. */
  togglePanel: string;
  /** Accessible name of the share button (flat variant). */
  share: string;
  /** Accessible name of the more button (flat variant). */
  more: string;
}
export const defaultAppShellScreenLabels: AppShellScreenLabels = {
  newTab: "New tab",
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
  share: "Share",
  more: "More",
};
const defaultPromoLabels: ShellPromoLabels = { dismiss: "Dismiss" };

/** Props that make a non-button row keyboard-activatable, only when it has a handler. */
function pressable(onClick: (() => void) | undefined, role?: "button") {
  if (!onClick) return {};
  return {
    ...(role && { role }),
    tabIndex: 0,
    onClick,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick();
      }
    },
  };
}

export interface AppShellScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** Frame wiring: navigation, search, user, translated sidebar text, promo/progress callbacks and `fluid`. */
  shell?: ScreenShell;
  /** Translated screen text (aria-labels). */
  labels?: Partial<AppShellScreenLabels>;
  /** Called when the link row of the promo card is pressed (alias of `shell.onPromoClick`, which wins when both are set). */
  onPromoClick?: () => void;
  /** Called when the close control of the promo card is pressed. */
  onPromoDismiss?: () => void;
  /** Called when the progress card is pressed. */
  onProgressClick?: () => void;
  /** Called when the flat variant's header title is pressed. */
  onHeaderClick?: () => void;
  /** Called when the "new tab" button is pressed. */
  onNewTab?: () => void;
  /** Called when the close control of the open tab is pressed. */
  onCloseTab?: () => void;
  /** Called when the right panel toggle is pressed. */
  onTogglePanel?: () => void;
  /** Called when the share button is pressed (flat variant). */
  onShare?: () => void;
  /** Called when the more button is pressed (flat variant). */
  onMore?: () => void;
  /** Called with the tool id and the tool when a tool row is pressed. */
  onToolSelect?: (id: string, tool: PanelTool) => void;
  /** Called with the suggestion id and the suggestion when a suggestion row is pressed. */
  onSuggestionSelect?: (id: string, suggestion: PanelSuggestion) => void;
  /** Workspace name. */
  workspace: string;
  /** Signed-in user. */
  userName: string;
  /** Sidebar sections. */
  nav: AppNavSection[];
  activeId?: string;
  promo: ShellPromo;
  progress: ShellProgress;
  /** Centre empty state. */
  emptyTitle: string;
  emptyText: string;
  /** Right panel. */
  tabLabel: string;
  urlPlaceholder: string;
  toolsLabel: string;
  tools: PanelTool[];
  suggestedLabel: string;
  suggestions: PanelSuggestion[];
  /** Flat variant: no card border, top bar with a title. */
  flat?: boolean;
  /** Top bar title (flat). */
  headerTitle?: string;
}

const ic = "size-[1.125rem] stroke-[1.5]";

/** Default sidebar data of the recording. */
export const shellNav: AppNavSection[] = [
  {
    id: "main",
    items: [
      { id: "chat", label: "New chat", icon: <SquarePen className={ic} /> },
      { id: "folders", label: "Folders", icon: <FolderClosed className={ic} /> },
      { id: "integrations", label: "Integrations", icon: <LayoutGrid className={ic} /> },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    items: ["Q3 Campaign", "Brand assets", "Hiring", "Research"].map((l) => ({ id: l, label: l, icon: <FolderOpen className={ic} /> })),
  },
];

export const shellTools: PanelTool[] = [
  { id: "terminal", label: "Terminal", icon: <SquareTerminal className={ic} />, shortcut: "⌃`" },
  { id: "browser", label: "Browser", icon: <Globe className={ic} />, shortcut: "⌘⇧B" },
  { id: "notes", label: "Notes", icon: <StickyNote className={ic} />, shortcut: "⌘⇧N" },
];

export function ShellPromoCard({
  promo,
  onClick,
  onDismiss,
  labels,
}: {
  promo: ShellPromo;
  /** Called when the link row is pressed. */
  onClick?: () => void;
  /** Called when the close control is pressed. */
  onDismiss?: () => void;
  /** Translated text. */
  labels?: Partial<ShellPromoLabels>;
}) {
  const t = { ...defaultPromoLabels, ...labels };
  return (
    <div>
      <div className="flex h-7 w-[16.875rem] items-center justify-between rounded-lg bg-surface px-3 text-[0.8125rem] text-accent">
        {promo.tab}
        {onDismiss ? (
          <button type="button" aria-label={t.dismiss} onClick={onDismiss} className="inline-flex">
            <X className="size-3.5" />
          </button>
        ) : (
          <X className="size-3.5" />
        )}
      </div>
      <div className="rounded-lg border border-line bg-sunken">
        <div className="px-3 pt-2">
          <div className="text-[0.8125rem] text-accent">{promo.eyebrow}</div>
          <div className="text-[0.875rem] text-fg">{promo.title}</div>
        </div>
        <button type="button" onClick={onClick} className="mt-2 flex h-8 w-full items-center justify-between border-t border-line px-3 text-[0.875rem] text-muted hover:text-fg">
          {promo.link}
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ShellProgressCard({ p, onClick }: { p: ShellProgress; /** Called when the card is pressed. */ onClick?: () => void }) {
  return (
    <div className="rounded-lg border border-line bg-sunken px-3 py-2.5" {...pressable(onClick, "button")}>
      <div className="flex items-center justify-between text-[0.875rem] text-fg">
        {p.title}
        <ChevronRight className="size-3.5 text-muted" />
      </div>
      <div className="mt-0.5 text-[0.8125rem] text-muted">
        {p.status} · <span className="text-accent">{p.cta}</span>
      </div>
      <div className="mt-1.5 h-1 w-12 rounded-full bg-raised">
        <div className="h-full rounded-full bg-accent" style={{ width: `${p.percent}%` }} />
      </div>
    </div>
  );
}

/** Right-hand "new tab" panel (tab strip, URL field, tools, suggestions). */
export function BrowserPanel({ s }: { s: AppShellScreenProps }) {
  const t = { ...defaultAppShellScreenLabels, ...s.labels };
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 items-center justify-between border-b border-line px-2">
        <div className="flex items-center gap-1">
          <div className="flex h-7 items-center gap-2 rounded-md bg-surface px-2.5 text-[0.875rem] text-fg">
            <Globe className="size-4 stroke-[1.5] text-muted" />
            {s.tabLabel}
            {s.onCloseTab ? (
              <button type="button" aria-label={t.closeTab} onClick={s.onCloseTab} className="inline-flex text-muted">
                <X className="size-3.5" />
              </button>
            ) : (
              <X className="size-3.5 text-muted" />
            )}
          </div>
          <button type="button" aria-label={t.newTab} onClick={s.onNewTab} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
            <Plus className="size-4" />
          </button>
        </div>
        {s.onTogglePanel ? (
          <button type="button" aria-label={t.togglePanel} onClick={s.onTogglePanel} className="mr-1 inline-flex text-muted">
            <PanelRight className="size-[1.125rem] stroke-[1.5]" />
          </button>
        ) : (
          <PanelRight className="mr-1 size-[1.125rem] stroke-[1.5] text-muted" />
        )}
      </div>
      <div className="px-3 pt-4">
        <div className="flex h-9 items-center rounded-lg border border-line bg-sunken px-3 text-[0.875rem] text-[#909096]">{s.urlPlaceholder}</div>
        <div className="mt-4 text-[0.8125rem] text-muted">{s.toolsLabel}</div>
        <ul className="mt-1 divide-y divide-line rounded-lg border border-line bg-sunken p-1">
          {s.tools.map((tool) => (
            <li
              key={tool.id}
              className="flex h-10 items-center gap-3 rounded-md px-2 text-[0.875rem] text-fg hover:bg-white/[0.04]"
              {...pressable(s.onToolSelect && (() => s.onToolSelect?.(tool.id, tool)))}
            >
              <span className="inline-flex size-6 items-center justify-center rounded-md bg-raised text-muted">{tool.icon}</span>
              <span className="flex-1">{tool.label}</span>
              <kbd className="rounded-sm bg-raised px-1.5 text-[0.6875rem] leading-[1.125rem] text-[#909096]">{tool.shortcut}</kbd>
            </li>
          ))}
        </ul>
        <div className="mt-4 text-[0.8125rem] text-muted">{s.suggestedLabel}</div>
        <ul className="mt-1 flex flex-col divide-y divide-line rounded-lg border border-line bg-sunken p-1">
          {s.suggestions.map((sg) => (
            <li
              key={sg.id}
              className="flex h-12 items-center gap-3 rounded-md px-2 hover:bg-white/[0.04]"
              {...pressable(s.onSuggestionSelect && (() => s.onSuggestionSelect?.(sg.id, sg)))}
            >
              <span className="inline-flex size-6 items-center justify-center rounded-md bg-raised text-[0.75rem] text-muted">{sg.letter}</span>
              <span className="min-w-0 leading-4">
                <span className="block truncate text-[0.875rem] text-fg">{sg.title}</span>
                <span className="block text-[0.75rem] text-[#909096]">{sg.host}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** App shell screen: sidebar, centred empty state, right "new tab" panel. */
export function AppShellScreen(s: AppShellScreenProps) {
  const {
    shell,
    labels,
    onPromoClick,
    onPromoDismiss,
    onProgressClick,
    onHeaderClick,
    onNewTab,
    onCloseTab,
    onTogglePanel,
    onShare,
    onMore,
    onToolSelect,
    onSuggestionSelect,
    workspace,
    userName,
    nav,
    activeId,
    promo,
    progress,
    emptyTitle,
    emptyText,
    tabLabel,
    urlPlaceholder,
    toolsLabel,
    tools,
    suggestedLabel,
    suggestions,
    flat,
    headerTitle,
    ...rest
  } = s;
  const t = { ...defaultAppShellScreenLabels, ...labels };
  const toolbarBtn = "inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg";
  const promoProps = shellPromoProps(shell);
  const progressProps = shellProgressProps(shell);
  return (
    <AppShell
      {...rest}
      {...shellProps(shell, { name: workspace }, { user: { name: userName, initials: "AM" } })}
      flat={flat}
      nav={translateNav(nav, shell)}
      activeId={activeId}
      sidebarFooter={
        <>
          <ShellPromoCard
            promo={promo}
            onClick={promoProps.onClick ?? onPromoClick}
            onDismiss={promoProps.onDismiss ?? onPromoDismiss}
            labels={promoProps.labels}
          />
          <ShellProgressCard p={progress} onClick={progressProps.onClick ?? onProgressClick} />
        </>
      }
      header={
        flat && headerTitle ? (
          <button type="button" onClick={onHeaderClick} className="ml-1 flex h-7 items-center gap-1 rounded-md px-2 text-[0.9375rem] font-medium text-fg hover:bg-white/[0.04]">
            {headerTitle}
            <ChevronDown className="size-3.5 text-[#909096]" />
          </button>
        ) : undefined
      }
      headerActions={
        flat ? (
          <>
            <button type="button" aria-label={t.share} onClick={onShare} className={toolbarBtn}><Link2 className="size-4" /></button>
            <button type="button" aria-label={t.more} onClick={onMore} className={toolbarBtn}><FileText className="size-4" /></button>
          </>
        ) : undefined
      }
      aside={<BrowserPanel s={s} />}
      asideWidth={365}
    >
      <div className={cn("flex h-full flex-col items-center justify-center text-center")}>
        <span className="mb-4 inline-flex size-10 items-center justify-center rounded-lg bg-surface text-muted">
          <FileText className="size-5 stroke-[1.5]" />
        </span>
        <div className="text-[0.9375rem] font-medium text-fg">{emptyTitle}</div>
        <p className="mt-1 max-w-[18.125rem] text-[0.875rem] leading-5 text-muted">{emptyText}</p>
      </div>
    </AppShell>
  );
}
