/**
 * Screen: app shell (sidebar + content card + right browser panel). Also the flat variant via `flat`.
 * The sidebar cards (ShellPromoCard, ShellProgressCard) are shared by the other screen frames; their close / link / click
 * controls take optional callbacks. Reuses: screens/_layouts AppShell, lucide-react.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight, FileText, FolderClosed, FolderOpen, Globe, LayoutGrid, Link2, Plus, Search, SquarePen, SquareTerminal, StickyNote, X, PanelRight, ChevronDown } from "lucide-react";
import { AppShell, shellProgressProps, shellPromoProps, shellProps, translateNav, type AppNavSection, type ScreenShell } from "../_layouts";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { CommandMenu, type CommandMenuGroup, type CommandMenuItem, type CommandMenuProps } from "@/components/command-menu";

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
/** One row of the workspace menu that the sidebar's workspace switcher opens. */
export interface WorkspaceMenuItem {
  /** Stable id passed to `onWorkspaceAction`. */
  id: string;
  /** Visible text. */
  label: string;
  /** Leading icon (lucide icon). */
  icon?: ReactNode;
  /** Trailing icon (an external-link arrow, a submenu chevron). */
  trailing?: ReactNode;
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
  /** Accessible name of the close control on the open tab; `{tab}` is replaced with the tab label. */
  closeTab: string;
  /** Accessible name of the right panel toggle. */
  togglePanel: string;
  /** Accessible name of the right panel and of its tab strip. */
  workspace: string;
  /** Accessible name of the sidebar resize handle (`resizable`). */
  resizeSidebar: string;
  /** Accessible name of the right panel resize handle (`resizable`). */
  resizeWorkspace: string;
  /** Accessible name of the search dialog (`commandGroups`). */
  search: string;
  /** Accessible name of the share button (flat variant). */
  share: string;
  /** Accessible name of the more button (flat variant). */
  more: string;
}
export const defaultAppShellScreenLabels: AppShellScreenLabels = {
  newTab: "New tab",
  closeTab: "Close {tab}",
  togglePanel: "Close workspace",
  workspace: "Workspace",
  resizeSidebar: "Resize sidebar",
  resizeWorkspace: "Resize workspace",
  search: "Search",
  share: "Share",
  more: "More",
};
const defaultPromoLabels: ShellPromoLabels = { dismiss: "Dismiss" };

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
  /** Icon-rail sidebar (controlled). The sidebar's collapse button toggles it. */
  sidebarCollapsed?: boolean;
  /** Initial collapsed state when uncontrolled. Default false. */
  defaultSidebarCollapsed?: boolean;
  /** Called with the next collapsed state when the collapse button is pressed. */
  onSidebarCollapsedChange?: (collapsed: boolean) => void;
  /** Drag handles on the sidebar's and the right panel's edges that resize them. Default false. */
  resizable?: boolean;
  /** Plays the progress card's entrance (fade and rise) on mount. Default false. */
  animateProgress?: boolean;
  /** URL field value (controlled). */
  url?: string;
  /** Initial URL field value when uncontrolled. */
  defaultUrl?: string;
  /** Called with the URL field's text as it is typed. */
  onUrlChange?: (url: string) => void;
  /** Called with the URL field's text when Enter is pressed in it. */
  onUrlSubmit?: (url: string) => void;
  /** Sections of the menu the workspace switcher opens (separated by rules). Without it the switcher only calls `shell.onBrandClick`. */
  workspaceMenu?: WorkspaceMenuItem[][];
  /** Workspace menu open state (controlled). */
  workspaceMenuOpen?: boolean;
  /** Initial workspace menu state when uncontrolled. Default false. */
  defaultWorkspaceMenuOpen?: boolean;
  /** Called when the workspace menu opens or closes. */
  onWorkspaceMenuOpenChange?: (open: boolean) => void;
  /** Called with the item id when a workspace menu row is chosen. */
  onWorkspaceAction?: (id: string, item: WorkspaceMenuItem) => void;
  /** Sections of the command palette the sidebar's search field opens. Without it the field only calls `shell.onSearch`. */
  commandGroups?: CommandMenuGroup[];
  /** Command palette open state (controlled). */
  searchOpen?: boolean;
  /** Initial command palette state when uncontrolled. Default false. */
  defaultSearchOpen?: boolean;
  /** Called when the command palette opens or closes. */
  onSearchOpenChange?: (open: boolean) => void;
  /** Called with the chosen command (after its own `onSelect`). */
  onCommandSelect?: (item: CommandMenuItem) => void;
  /** Text of the command palette (placeholder, footer, empty state, built-in labels), so it can be translated. */
  commandMenu?: Pick<CommandMenuProps, "placeholder" | "labels" | "emptyLabel" | "footerHint" | "footerShortcut">;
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
    <div className="flex flex-col">
      <div className="ml-[11px] mr-[9.5px] flex h-[51.25px] items-start justify-between rounded-[12.75px] bg-surface pl-[9.5px] pr-[10.25px] pt-[9.5px] ring-card">
        <span className="text-[12.18px] font-medium leading-[16.25px] text-[#4fb0fe] light:text-[#005bb0]">{promo.tab}</span>
        <X aria-hidden className="size-[13.65px] text-white/28" />
      </div>
      <div className="relative -mt-[19.75px] rounded-[12.75px] bg-surface ring-card">
        <div className="px-[11px] pt-[11px]">
          <span className="block text-[12.18px] font-medium leading-[16.25px] text-[#4fb0fe] light:text-[#005bb0]">{promo.eyebrow}</span>
          <b className="mt-[5px] block text-[13.77px] font-medium leading-[18.75px] text-white/90">{promo.title}</b>
        </div>
        <button
          type="button"
          aria-label={t.dismiss}
          onClick={onDismiss}
          className="absolute right-[7.75px] top-[8.5px] inline-flex size-[18.75px] items-center justify-center rounded-[5px] text-white/34 outline-none transition-colors hover:text-white/62 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
        >
          <X className="size-[13.65px]" />
        </button>
        <button
          type="button"
          onClick={onClick}
          className="mt-[10.25px] flex h-[35.75px] w-full items-center justify-between rounded-b-[12.75px] border-t-[0.5px] border-white/5 pl-[11px] pr-[10.25px] text-[13.24px] text-white/50 light:text-black/60 outline-none transition-colors hover:text-white/90 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
        >
          {promo.link}
          <ChevronRight className="size-[13.65px]" />
        </button>
      </div>
    </div>
  );
}

export function ShellProgressCard({
  p,
  onClick,
  animateIn,
}: {
  p: ShellProgress;
  /** Called when the card is pressed. */
  onClick?: () => void;
  /** Plays the card's entrance (fade and rise) on mount. Default false. */
  animateIn?: boolean;
}) {
  return (
    <div className="rounded-[12.75px] bg-surface ring-card">
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "block w-full rounded-[12.75px] pb-[10.25px] pl-[11px] pr-[9.5px] pt-[10.25px] text-left outline-none focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60",
          animateIn && "animate-[ui-in_0.36s_var(--ease-out-quint)_both] [--in-y:6px]",
        )}
      >
        <span className="flex items-center justify-between text-[13.77px] font-medium leading-[18.75px] text-white/90">
          {p.title}
          <ChevronRight className="size-[13.65px] text-white/28" />
        </span>
        <span className="mt-[3.5px] block text-[13.24px] leading-[18px] text-white/50 light:text-black/60">
          {p.status} · <span className="text-[#4fb0fe] light:text-[#005bb0]">{p.cta}</span>
        </span>
        <span className="mt-[9.5px] block h-[4.25px] overflow-hidden rounded-[1.75px] bg-[#1d1d20] light:bg-[#f4f4f4]">
          <i className="block h-full rounded-[1.75px] bg-[#4fb0fe] light:bg-[#0070d6]" style={{ width: `${p.percent}%` }} />
        </span>
      </button>
    </div>
  );
}

const panelCard =
  "rounded-[12.75px] bg-surface p-[4.25px] [box-shadow:inset_0_0_0_0.5px_rgba(255,255,255,0.14),0_1px_2px_0_rgba(0,0,0,0.4)] light:[box-shadow:inset_0_0_0_0.5px_rgba(0,0,0,0.1),0_1px_1px_-1px_rgba(0,0,0,0.1),0_1px_2px_0_rgba(0,0,0,0.05)]";
const panelRow =
  "flex w-full items-center gap-[11px] rounded-[8.5px] pl-[8.5px] text-left outline-none transition-colors hover:bg-white/5 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60";
const panelTile = "inline-flex size-[27.25px] shrink-0 items-center justify-center rounded-[7.75px] bg-white/6 light:bg-black/4";
const panelHeading = "pl-[4.25px] text-[12.71px] font-medium leading-[17px] text-white/50 light:text-black/60";
const iconBtn =
  "inline-flex size-[29.75px] shrink-0 items-center justify-center rounded-[8.5px] text-white/50 outline-none transition-colors hover:bg-white/5 hover:text-white/90 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60";

/** Right-hand "new tab" panel (tab strip, URL field, tools, suggestions). */
export function BrowserPanel({ s }: { s: AppShellScreenProps }) {
  const t = { ...defaultAppShellScreenLabels, ...s.labels };
  const [url, setUrl] = useControllableState({ value: s.url, defaultValue: s.defaultUrl ?? "", onChange: s.onUrlChange });
  const uid = useId();
  const tabId = `${uid}-tab`;
  const panelId = `${uid}-panel`;
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[51.25px] shrink-0 items-center pl-[4.25px] pr-[6px]">
        <div className="flex p-[2.5px]">
          <span className="relative flex rounded-[7.75px] bg-surface ring-card">
            <div role="tablist" aria-label={t.workspace} className="flex">
              <button
                type="button"
                role="tab"
                id={tabId}
                aria-controls={panelId}
                aria-selected
                className="flex h-[29.75px] items-center gap-[6.75px] rounded-[7.75px] pl-[10.25px] pr-[36.75px] text-[13.77px] text-white/90 outline-none focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
              >
                <Globe className="size-[14.5px] stroke-[1.5] text-white/50" />
                <span>{s.tabLabel}</span>
              </button>
            </div>
            <button
              type="button"
              aria-label={t.closeTab.replace("{tab}", s.tabLabel)}
              onClick={s.onCloseTab}
              className="absolute right-[6px] top-[6px] inline-flex size-[17px] items-center justify-center rounded-[4.25px] text-white/50 outline-none transition-colors hover:text-white/90 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
            >
              <X className="size-[10.25px]" />
            </button>
          </span>
        </div>
        <button type="button" aria-label={t.newTab} onClick={s.onNewTab} className={cn(iconBtn, "ml-px")}>
          <Plus className="size-[14.5px]" />
        </button>
        <button type="button" aria-label={t.togglePanel} onClick={s.onTogglePanel} className={cn(iconBtn, "ml-auto")}>
          <PanelRight className="size-[17px] stroke-[1.5]" />
        </button>
      </div>
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col bg-surface",
          s.flat
            ? "[box-shadow:0_-1px_0_0_rgba(255,255,255,0.08)] light:[box-shadow:0_-1px_0_0_rgba(0,0,0,0.06)]"
            : "rounded-[10.25px] [box-shadow:0_-0.5px_0_0_rgba(255,255,255,0.08),0_-1px_2px_0_rgba(0,0,0,0.03)] light:[box-shadow:0_-0.5px_0_0_rgba(0,0,0,0.06),0_-1px_2px_0_rgba(0,0,0,0.03)]",
        )}
      >
        <div
          role="tabpanel"
          id={panelId}
          aria-labelledby={tabId}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto",
            s.flat ? "mb-[15.25px] ml-[14.5px] mr-[15.25px] mt-[16.25px] pl-[2.5px] pr-[1.75px]" : "mb-[15.25px] ml-[15.25px] mr-[14.5px] mt-[17px] pl-[1.75px] pr-[2.5px]",
          )}
        >
          <label className="flex h-[35.75px] items-center gap-[8.5px] rounded-[10.25px] bg-surface px-[12.75px] [box-shadow:inset_0_0_0_0.5px_rgba(255,255,255,0.14),0_1px_2px_0_rgba(0,0,0,0.4)] light:[box-shadow:inset_0_0_0_0.5px_rgba(0,0,0,0.1),0_1px_1px_-1px_rgba(0,0,0,0.1),0_1px_2px_0_rgba(0,0,0,0.05)] has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-[1.5px] has-[:focus-visible]:-outline-offset-[1.5px] has-[:focus-visible]:outline-[#4fb0fe]/60">
            <Search aria-hidden className="size-[14.5px] shrink-0 text-white/28" />
            <input
              type="text"
              aria-label={s.urlPlaceholder}
              placeholder={s.urlPlaceholder}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") s.onUrlSubmit?.(url);
              }}
              className="h-[22.25px] min-w-0 flex-1 bg-transparent text-[13.77px] text-white/90 outline-none placeholder:text-white/50"
            />
          </label>
          <h3 className={cn(panelHeading, "mt-[23px]")}>{s.toolsLabel}</h3>
          <div className={cn(panelCard, "mt-[8.5px]")}>
            {s.tools.map((tool) => (
              <button key={tool.id} type="button" onClick={() => s.onToolSelect?.(tool.id, tool)} className={cn(panelRow, "h-[42.25px] pr-[8.5px]")}>
                <span className={cn(panelTile, "text-white/62 [&_svg]:size-[16.25px]")}>{tool.icon}</span>
                <span className="min-w-0 flex-1 truncate text-[13.77px] font-[450] text-white/90">{tool.label}</span>
                <kbd className="rounded-[6px] bg-white/6 px-[6px] font-sans text-[11.66px] leading-[21.25px] tabular-nums text-white/50 light:text-black/60">{tool.shortcut}</kbd>
              </button>
            ))}
          </div>
          <h3 className={cn(panelHeading, "mt-[23px]")}>{s.suggestedLabel}</h3>
          <div className={cn(panelCard, "mt-[8.5px]")}>
            {s.suggestions.map((sg) => (
              <button key={sg.id} type="button" onClick={() => s.onSuggestionSelect?.(sg.id, sg)} className={cn(panelRow, "h-[51px] pr-[33.25px]")}>
                <span className={cn(panelTile, "text-[12.18px] font-medium text-white/50 light:text-black/60")}>{sg.letter}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.77px] font-[450] leading-[18.75px] text-white/90">{sg.title}</span>
                  <span className="block truncate text-[12.71px] leading-[17px] text-white/50 light:text-black/60">{sg.host}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Workspace menu: drawn inside the screen's zoom, under the workspace switcher. */
function WorkspaceMenu({
  sections,
  label,
  onAction,
  onClose,
}: {
  sections: WorkspaceMenuItem[][];
  label: string;
  onAction: (item: WorkspaceMenuItem) => void;
  onClose: () => void;
}) {
  const items = sections.flat();
  const [active, setActive] = useState(-1);
  const [hlTop, setHlTop] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]")[active];
    if (el) setHlTop(el.offsetTop);
  }, [active]);
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    return () => back?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
    setActive(0);
    const away = (e: PointerEvent) => {
      const el = e.target as Element;
      if (!ref.current?.contains(el) && !el.closest?.("[data-workspace-switcher]")) close.current();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);
  const move = (i: number) => {
    const n = (i + items.length) % items.length;
    setActive(n);
    ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]")[n]?.focus({ preventScroll: true });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") move(active + 1);
    else if (e.key === "ArrowUp") move(active - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(items.length - 1);
    else if (e.key === "Escape" || e.key === "Tab") onClose();
    else return;
    e.preventDefault();
  };
  let index = -1;
  return (
    <div
      ref={ref}
      className="absolute left-[10.25px] top-[51.25px] z-30 w-[409.5px] origin-top-left p-[6.75px] animate-[ui-in_0.22s_var(--ease-out-quint)_both] rounded-[12.75px] bg-surface [--in-scale:0.96] [--in-y:-3.84px] [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.14),0_12px_32px_-8px_rgba(0,0,0,0.6)]"
    >
      <div role="menu" aria-label={label || undefined} onKeyDown={onKeyDown} className="relative isolate flex flex-col gap-[1.75px]">
        {active >= 0 && <span aria-hidden className="absolute inset-x-0 -z-10 h-[54.5px] rounded-[8.5px] bg-white/6" style={{ top: hlTop }} />}
        {sections.map((sec, si) => (
          <div key={si} className="contents">
            {si > 0 && <span role="separator" className="mx-[10.25px] my-[6.75px] block h-[1.75px] shrink-0 bg-white/8" />}
            {sec.map((item) => {
              const i = ++index;
              const on = i === active;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  tabIndex={on || (active < 0 && i === 0) ? 0 : -1}
                  data-active={on}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => onAction(item)}
                  className="flex h-[54.5px] w-full shrink-0 items-center gap-[16.25px] rounded-[8.5px] pl-[18px] pr-[17px] text-left text-[22.25px] text-white/62 outline-none transition-colors duration-[120ms] focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60 data-[active=true]:text-white/90 [&>svg:first-child]:size-[25.5px] [&>svg:first-child]:shrink-0 [&>svg:first-child]:stroke-[1.5] [&>svg:first-child]:text-white/50 data-[active=true]:[&>svg:first-child]:text-white/90"
                >
                  {item.icon}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.trailing && (
                    <span className="inline-flex shrink-0 text-white/28 [&_svg]:size-[23.75px] [&_svg]:stroke-[1.5]">{item.trailing}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Command palette over the screen: backdrop + CommandMenu at the screen's scale. */
function SearchDialog({
  groups,
  label,
  text,
  onSelect,
  onClose,
}: {
  groups: CommandMenuGroup[];
  label: string;
  text?: AppShellScreenProps["commandMenu"];
  onSelect: (item: CommandMenuItem) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    return () => back?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div
      role="dialog"
      aria-modal
      aria-label={label}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        } else if (e.key === "Tab") {
          const f = [...e.currentTarget.querySelectorAll<HTMLElement>("input, button, [tabindex]:not([tabindex='-1'])")].filter((el) => !el.hasAttribute("disabled"));
          if (!f.length) return;
          const i = f.indexOf(document.activeElement as HTMLElement);
          const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : i === f.length - 1 ? 0 : i + 1;
          e.preventDefault();
          f[next]?.focus();
        }
      }}
      className="absolute inset-0 z-40 animate-[ui-fade_0.2s_ease_both] bg-black/45"
    >
      <div className="absolute left-[445.5px] top-[101.5px]">
        <div className="origin-top animate-[ui-in_0.26s_var(--ease-out-quint)_both] [--in-scale:0.98] [--in-y:-6px] [zoom:1.0594]">
          <CommandMenu {...text} inline groups={groups} onSelect={onSelect} />
        </div>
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
    sidebarCollapsed,
    defaultSidebarCollapsed = false,
    onSidebarCollapsedChange,
    resizable,
    animateProgress,
    url,
    defaultUrl,
    onUrlChange,
    onUrlSubmit,
    workspaceMenu,
    workspaceMenuOpen,
    defaultWorkspaceMenuOpen = false,
    onWorkspaceMenuOpenChange,
    onWorkspaceAction,
    commandGroups,
    searchOpen,
    defaultSearchOpen = false,
    onSearchOpenChange,
    onCommandSelect,
    commandMenu,
    ...rest
  } = s;
  const t = { ...defaultAppShellScreenLabels, ...labels };
  const toolbarBtn = cn(iconBtn, "[&_svg]:size-[17px] [&_svg]:stroke-[1.5]");
  const promoProps = shellPromoProps(shell);
  const progressProps = shellProgressProps(shell);
  const [collapsed, setCollapsed] = useControllableState({
    value: sidebarCollapsed,
    defaultValue: defaultSidebarCollapsed,
    onChange: onSidebarCollapsedChange,
  });
  const [menuOpen, setMenuOpen] = useControllableState({
    value: workspaceMenuOpen,
    defaultValue: defaultWorkspaceMenuOpen,
    onChange: onWorkspaceMenuOpenChange,
  });
  const [paletteOpen, setPaletteOpen] = useControllableState({ value: searchOpen, defaultValue: defaultSearchOpen, onChange: onSearchOpenChange });
  const frame = shellProps(shell, { name: workspace }, { user: { name: userName, initials: "AM" } });
  const brandClick = frame.brand?.onClick;
  return (
    <AppShell
      {...rest}
      {...frame}
      brand={{
        ...frame.brand!,
        expanded: workspaceMenu ? menuOpen : undefined,
        onClick: () => {
          if (workspaceMenu) setMenuOpen((o) => !o);
          brandClick?.();
        },
      }}
      searchExpanded={commandGroups ? paletteOpen : undefined}
      onSearch={() => {
        if (commandGroups) setPaletteOpen(true);
        frame.onSearch?.();
      }}
      overlay={
        <>
          {workspaceMenu && menuOpen && (
            <WorkspaceMenu
              sections={workspaceMenu}
              label={workspace}
              onClose={() => setMenuOpen(false)}
              onAction={(item) => {
                setMenuOpen(false);
                onWorkspaceAction?.(item.id, item);
              }}
            />
          )}
          {commandGroups && paletteOpen && (
            <SearchDialog
              groups={commandGroups}
              label={t.search}
              text={commandMenu}
              onClose={() => setPaletteOpen(false)}
              onSelect={(item) => {
                setPaletteOpen(false);
                onCommandSelect?.(item);
              }}
            />
          )}
        </>
      }
      labels={{ details: t.workspace, resizeSidebar: t.resizeSidebar, resizeAside: t.resizeWorkspace, ...frame.labels }}
      onToggleSidebar={() => {
        setCollapsed((c) => !c);
        frame.onToggleSidebar?.();
      }}
      collapsed={collapsed}
      railToggle
      resizable={resizable}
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
          <ShellProgressCard p={progress} onClick={progressProps.onClick ?? onProgressClick} animateIn={animateProgress} />
        </>
      }
      header={
        flat && headerTitle ? (
          <button
            type="button"
            onClick={onHeaderClick}
            className="flex h-[31.5px] items-center gap-[6.75px] rounded-[8.5px] pl-[8.5px] pr-[7.75px] text-[13.77px] font-medium text-white/90 outline-none hover:bg-white/5 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
          >
            {headerTitle}
            <ChevronDown className="size-[13.65px] text-white/28" />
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
      asideWidth={flat ? 381.5 : 368.5}
      asideClassName={"bg-[linear-gradient(rgba(0,0,0,0.12),rgba(0,0,0,0.12))] light:bg-[linear-gradient(rgba(0,0,0,0.01),rgba(0,0,0,0.01))]"}
    >
      <div className="flex h-full flex-col items-center justify-center text-center">
        <span className="inline-flex size-[44.25px] items-center justify-center rounded-[12px] bg-white/6 text-white/50 light:bg-black/4">
          <FileText className="size-[18.75px] stroke-[1.5]" />
        </span>
        <p className="mt-[17px] text-[13.77px] font-medium leading-[21.25px] text-white">{emptyTitle}</p>
        <p className="mt-[4.25px] max-w-[455.5px] text-balance text-[13.77px] leading-[21.25px] text-white/50 light:text-black/60">{emptyText}</p>
      </div>
    </AppShell>
  );
}
