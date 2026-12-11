/**
 * Screen: app shell (sidebar + content card + right browser panel). Also the flat variant via `flat`.
 * Reuses: screens/_layouts AppShell, @/components/{avatar,icon-button-like buttons}, lucide-react.
 */
import type { ReactNode } from "react";
import { ChevronRight, FileText, FolderClosed, FolderOpen, Globe, LayoutGrid, Link2, Plus, SquarePen, SquareTerminal, StickyNote, X, PanelRight, ChevronDown } from "lucide-react";
import { AppShell, type AppNavSection } from "../_layouts";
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
export interface AppShellScreenProps {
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

export function ShellPromoCard({ promo }: { promo: ShellPromo }) {
  return (
    <div>
      <div className="flex h-7 w-[16.875rem] items-center justify-between rounded-lg bg-surface px-3 text-[0.8125rem] text-accent">
        {promo.tab}
        <X className="size-3.5" />
      </div>
      <div className="rounded-lg border border-line bg-sunken">
        <div className="px-3 pt-2">
          <div className="text-[0.8125rem] text-accent">{promo.eyebrow}</div>
          <div className="text-[0.875rem] text-fg">{promo.title}</div>
        </div>
        <button type="button" className="mt-2 flex h-8 w-full items-center justify-between border-t border-line px-3 text-[0.875rem] text-muted hover:text-fg">
          {promo.link}
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ShellProgressCard({ p }: { p: ShellProgress }) {
  return (
    <div className="rounded-lg border border-line bg-sunken px-3 py-2.5">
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
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-11 items-center justify-between border-b border-line px-2">
        <div className="flex items-center gap-1">
          <div className="flex h-7 items-center gap-2 rounded-md bg-surface px-2.5 text-[0.875rem] text-fg">
            <Globe className="size-4 stroke-[1.5] text-muted" />
            {s.tabLabel}
            <X className="size-3.5 text-muted" />
          </div>
          <button type="button" aria-label="New tab" className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
            <Plus className="size-4" />
          </button>
        </div>
        <PanelRight className="mr-1 size-[1.125rem] stroke-[1.5] text-muted" />
      </div>
      <div className="px-3 pt-4">
        <div className="flex h-9 items-center rounded-lg border border-line bg-sunken px-3 text-[0.875rem] text-[#909096]">{s.urlPlaceholder}</div>
        <div className="mt-4 text-[0.8125rem] text-muted">{s.toolsLabel}</div>
        <ul className="mt-1 divide-y divide-line rounded-lg border border-line bg-sunken p-1">
          {s.tools.map((t) => (
            <li key={t.id} className="flex h-10 items-center gap-3 rounded-md px-2 text-[0.875rem] text-fg hover:bg-white/[0.04]">
              <span className="inline-flex size-6 items-center justify-center rounded-md bg-raised text-muted">{t.icon}</span>
              <span className="flex-1">{t.label}</span>
              <kbd className="rounded-sm bg-raised px-1.5 text-[0.6875rem] leading-[1.125rem] text-[#909096]">{t.shortcut}</kbd>
            </li>
          ))}
        </ul>
        <div className="mt-4 text-[0.8125rem] text-muted">{s.suggestedLabel}</div>
        <ul className="mt-1 flex flex-col divide-y divide-line rounded-lg border border-line bg-sunken p-1">
          {s.suggestions.map((t) => (
            <li key={t.id} className="flex h-12 items-center gap-3 rounded-md px-2 hover:bg-white/[0.04]">
              <span className="inline-flex size-6 items-center justify-center rounded-md bg-raised text-[0.75rem] text-muted">{t.letter}</span>
              <span className="min-w-0 leading-4">
                <span className="block truncate text-[0.875rem] text-fg">{t.title}</span>
                <span className="block text-[0.75rem] text-[#909096]">{t.host}</span>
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
  const toolbarBtn = "inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg";
  return (
    <AppShell
      flat={s.flat}
      brand={{ name: s.workspace }}
      nav={s.nav}
      activeId={s.activeId}
      searchPlaceholder="Search..."
      searchShortcut="⌘K"
      user={{ name: s.userName, initials: "AM" }}
      sidebarFooter={
        <>
          <ShellPromoCard promo={s.promo} />
          <ShellProgressCard p={s.progress} />
        </>
      }
      header={
        s.flat && s.headerTitle ? (
          <button type="button" className="ml-1 flex h-7 items-center gap-1 rounded-md px-2 text-[0.9375rem] font-medium text-fg hover:bg-white/[0.04]">
            {s.headerTitle}
            <ChevronDown className="size-3.5 text-[#909096]" />
          </button>
        ) : undefined
      }
      headerActions={
        s.flat ? (
          <>
            <button type="button" aria-label="Share" className={toolbarBtn}><Link2 className="size-4" /></button>
            <button type="button" aria-label="More" className={toolbarBtn}><FileText className="size-4" /></button>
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
        <div className="text-[0.9375rem] font-medium text-fg">{s.emptyTitle}</div>
        <p className="mt-1 max-w-[18.125rem] text-[0.875rem] leading-5 text-muted">{s.emptyText}</p>
      </div>
    </AppShell>
  );
}
