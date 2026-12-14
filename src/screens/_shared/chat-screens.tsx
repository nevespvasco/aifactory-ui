/**
 * Shared pieces of the assistant / chat screens (scr3 batch): sidebar data, the full "assistant" shell, the
 * collapsed-rail shell with a centred conversation column, and small glyphs.
 * Reuses: screens/_layouts AppShell, screens/app-shell (ShellPromoCard, ShellProgressCard), @/components/{chat-composer,icon-button}.
 */
import type { ReactNode } from "react";
import { FolderClosed, FolderOpen, LayoutGrid, PanelRight, SquarePen } from "lucide-react";
import { cn } from "@/lib/cn";
import { ChatComposer, type ChatComposerProps } from "@/components/chat-composer";
import { AppShell, resolveLayoutShell, shellProgressProps, shellPromoProps, shellProps, translateNav, type AppNavSection, type AppShellProps, type ScreenShell, type ScreenShellExtras } from "../_layouts";
import { ShellProgressCard, ShellPromoCard, type ShellProgress, type ShellPromo } from "../app-shell/AppShellScreen";

const ic = "size-[1.125rem] stroke-[1.5]";

export const FolderGlyph = () => (
  <svg viewBox="0 0 18 18" aria-hidden>
    <path d="M1.5 4.5a2 2 0 012-2h3.2l1.8 1.8h4a2 2 0 012 2V7h-13z" fill="#1d8fe6" />
    <rect x="1.5" y="5.8" width="15" height="9.7" rx="2.2" fill="#3fb4ff" />
  </svg>
);
export const MailGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M1.5 12.5v-8l2.5 1.9v6.1z" fill="#4285f4" />
    <path d="M14.5 12.5v-8L12 6.4v6.1z" fill="#34a853" />
    <path d="M1.5 4.5L8 9.3l6.5-4.8V3.7c0-1-1.2-1.6-2-1L8 6 3.5 2.7c-.8-.6-2 0-2 1z" fill="#ea4335" />
  </svg>
);
export const ChatGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="6.2" y="1" width="2.6" height="6" rx="1.3" fill="#36c5f0" />
    <rect x="1" y="7.2" width="6" height="2.6" rx="1.3" fill="#2eb67d" transform="translate(0 -.6)" />
    <rect x="7.2" y="9" width="2.6" height="6" rx="1.3" fill="#e01e5a" />
    <rect x="9" y="6.2" width="6" height="2.6" rx="1.3" fill="#ecb22e" />
  </svg>
);
export const TasksGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M3 6.5L8 2.5l5 4" stroke="#fa5fa0" />
    <path d="M3 11c1.3 1.6 3 2.5 5 2.5s3.7-.9 5-2.5" stroke="#7b68ee" />
  </svg>
);

/** Blue dot-matrix mark that leads assistant answers. */
const GRID = [0.85, 0.85, 0.85, 0.85, 0.85, 0.3, 0.85, 0.85, 0.85];
export function AssistantMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-[13.65px] shrink-0 grid-cols-3 gap-[1.7px]", className)}>
      {GRID.map((o, i) => (
        <span key={i} className="rounded-[0.85px] bg-[#4d8dff] light:bg-[#2a6fd6]" style={{ opacity: o }} />
      ))}
    </span>
  );
}

export interface SidebarChat {
  id: string;
  label: string;
  /** Show the unread dot. */
  unread?: boolean;
}
/** A sidebar row: a plain string is both its id and its label; `{ id, label }` keeps the id stable when translated. */
export type SidebarRow = string | SidebarChat;
export interface AssistantSidebar {
  /** Section labels and rows. */
  pinnedLabel: string;
  pinned: SidebarRow[];
  projectsLabel: string;
  /** First project is expanded and shows `projectChats`. */
  projects: SidebarRow[];
  projectChats: SidebarChat[];
  chatsLabel: string;
  chats: SidebarRow[];
  newChat: string;
  folders: string;
  integrations: string;
  /** Accessible name of the unread dot; "Unread" by default. */
  unreadLabel?: string;
}

const asRow = (r: SidebarRow): SidebarChat => (typeof r === "string" ? { id: r, label: r } : r);
const unreadDot = (r: SidebarChat, label = "Unread") =>
  r.unread ? <span role="img" aria-label={label} className="size-1.5 rounded-[53px] bg-[#4fb0fe] light:bg-[#0070d6]" /> : undefined;

/**
 * Builds the sidebar navigation of the assistant app from data. Item ids: "new" / "folders" / "integrations" for the
 * top rows, the row id for pinned / projects / chats (the label itself for plain strings), `SidebarChat.id` for project chats.
 */
export function buildAssistantNav(s: AssistantSidebar): AppNavSection[] {
  const spacer = <span className="size-[1.125rem]" />;
  return [
    {
      id: "main",
      items: [
        { id: "new", label: s.newChat, icon: <SquarePen className={ic} /> },
        { id: "folders", label: s.folders, icon: <FolderClosed className={ic} /> },
        { id: "integrations", label: s.integrations, icon: <LayoutGrid className={ic} /> },
      ],
    },
    { id: "pinned", label: s.pinnedLabel, items: s.pinned.map(asRow).map((r) => ({ id: r.id, label: r.label, trailing: unreadDot(r, s.unreadLabel) })) },
    {
      id: "projects",
      label: s.projectsLabel,
      items: s.projects.map(asRow).flatMap((l, i) => [
        { id: l.id, label: l.label, icon: <FolderOpen className={ic} />, trailing: unreadDot(l, s.unreadLabel) },
        ...(i === 0
          ? s.projectChats.map((c) => ({
              id: c.id,
              label: c.label,
              icon: spacer,
              trailing: unreadDot(c, s.unreadLabel),
            }))
          : []),
      ]),
    },
    { id: "chats", label: s.chatsLabel, items: s.chats.map(asRow).map((r) => ({ id: r.id, label: r.label, trailing: unreadDot(r, s.unreadLabel) })) },
  ];
}

export interface AssistantShellProps {
  /** App wiring of the sidebar (navigation, search, user, translations, `fluid`); see `buildAssistantNav` for the nav ids. */
  shell?: ScreenShell;
  workspace: string;
  /** Signed-in user's name (overridden by `shell.user`). */
  userName: string;
  sidebar: AssistantSidebar;
  promo: ShellPromo;
  progress: ShellProgress;
  activeId?: string;
  /** Breadcrumb / title row above the content. */
  header?: ReactNode;
  headerActions?: ReactNode;
  aside?: ReactNode;
  asideWidth?: number;
  children?: ReactNode;
  contentClassName?: string;
  /** Extra classes on the root. */
  className?: string;
}

/** Full sidebar (search, new chat, pinned, projects, chats, promo, progress, profile) + content card (+ aside). */
export function AssistantShell({ shell, workspace, userName, sidebar, promo, progress, activeId = "new", className, ...rest }: AssistantShellProps) {
  return (
    <AppShell
      {...shellProps(shell, { name: workspace }, { user: { name: userName, initials: "AM" } })}
      nav={translateNav(buildAssistantNav(sidebar), shell)}
      activeId={activeId}
      sidebarFooter={
        <>
          <ShellPromoCard promo={promo} {...shellPromoProps(shell)} />
          <ShellProgressCard p={progress} {...shellProgressProps(shell)} />
        </>
      }
      className={cn("[&_nav]:gap-3 [&_nav>div]:gap-0", className)}
      {...rest}
    />
  );
}

/** Top-right "toggle panel" icon shown in headers. */
export function PanelToggle({ label = "Toggle panel", onClick }: { label?: string; onClick?: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="inline-flex size-[30px] items-center justify-center rounded-md text-muted transition-colors hover:bg-white/5 hover:text-fg">
      <PanelRight className="size-[17px] stroke-[1.5]" />
    </button>
  );
}

/** Composer config of the assistant home screens (tools row, mode menu, workspace + connected apps footer). */
export interface HomeComposerText {
  placeholder: string;
  approvalLabel: string;
  workspaceLabel: string;
  connectLabel: string;
  /** Mode menu entries; "Auto" / "Fast" by default. */
  modeAuto?: string;
  modeFast?: string;
  /** Names of the connected-app marks; "Mail" / "Chat" / "Tasks" by default. */
  appMail?: string;
  appChat?: string;
  appTasks?: string;
}
/** The recordings' composers sit at 87.2% of the component's design size (13.8 px text) with the column width kept. */
export const COMPOSER_ZOOM = "[zoom:0.872]";

/**
 * Props of the assistant home composer. `extra` is merged last, so an app can drive the composer (`onSubmit`,
 * `value` / `onValueChange`, `placeholder`, `onModeChange`, `onWorkspace`, `onConnect`, `labels`...) or replace
 * the default no-op `onAttach` / `onVoice`.
 */
export function homeComposer(t: HomeComposerText, className?: string, extra?: ChatComposerProps): ChatComposerProps {
  return {
    placeholder: t.placeholder,
    approvalLabel: t.approvalLabel,
    modes: [
      { value: "auto", label: t.modeAuto ?? "Auto" },
      { value: "fast", label: t.modeFast ?? "Fast" },
    ],
    defaultMode: "auto",
    workspaceLabel: t.workspaceLabel,
    workspaceIcon: <FolderGlyph />,
    connectLabel: t.connectLabel,
    apps: [
      { id: "mail", label: t.appMail ?? "Mail", icon: <MailGlyph /> },
      { id: "chat", label: t.appChat ?? "Chat", icon: <ChatGlyph /> },
      { id: "tasks", label: t.appTasks ?? "Tasks", icon: <TasksGlyph /> },
    ],
    onAttach: () => {},
    onVoice: () => {},
    size: "small",
    ...extra,
    className: cn(COMPOSER_ZOOM, className, "max-w-[816px]", extra?.className),
  };
}

/** Collapsed-rail data used by the chat screens with a centred conversation (rail icons + user). */
export function railShell(brand: string, nav: AppNavSection[], shell: ScreenShell = {}): Omit<AppShellProps, "children"> {
  return {
    brand: {
      name: brand,
      icon: shell.brandIcon ?? <span className="inline-flex size-5 items-center justify-center rounded-md bg-surface text-[0.6875rem] font-medium text-fg">{brand}</span>,
      onClick: shell.onBrandClick,
    },
    searchPlaceholder: shell.searchPlaceholder ?? "Search",
    searchShortcut: shell.searchShortcut || undefined,
    user: shell.user ?? { name: "Alex Morgan", initials: "AM" },
    nav: translateNav(nav, shell),
    onNavigate: shell.onNavigate,
    onSearch: shell.onSearch,
    onToggleSidebar: shell.onToggleSidebar,
    labels: shell.labels,
    fluid: shell.fluid,
  };
}
/** Rail items: ids "new" / "folders" / "apps", then each project (id = its label). */
export function railNav(labels: { newChat: string; folders: string; integrations: string; projects: string[] }): AppNavSection[] {
  return [
    {
      id: "a",
      items: [
        { id: "new", label: labels.newChat, icon: <SquarePen className={ic} /> },
        { id: "folders", label: labels.folders, icon: <FolderClosed className={ic} /> },
        { id: "apps", label: labels.integrations, icon: <LayoutGrid className={ic} /> },
      ],
    },
    { id: "b", items: labels.projects.map((l) => ({ id: l, label: l, icon: <FolderOpen className={ic} /> })) },
  ];
}

/** Collapsed rail + a single centred conversation column (children scroll) with the composer docked below. */
export function CenterChat({
  shell,
  composer,
  width = 732,
  className,
  children,
}: {
  /** AppShell rail props (see `railShell`); also accepts `navLabels`, `sectionLabels`, `brandIcon`, `onBrandClick`. */
  shell: Omit<AppShellProps, "children"> & ScreenShellExtras;
  composer: ChatComposerProps;
  /** Column width in native px. */
  width?: number;
  /** Extra classes on the root. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <AppShell {...resolveLayoutShell(shell)} collapsed className={className ?? shell.className} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col overflow-hidden">
        <div className="mx-auto flex min-h-0 w-full flex-1 flex-col" style={{ maxWidth: width }}>
          {children}
        </div>
        <div className="mx-auto w-full shrink-0 pb-[22px]" style={{ maxWidth: width }}>
          <ChatComposer size="small" {...composer} className={cn(COMPOSER_ZOOM, "max-w-none", composer.className)} />
        </div>
      </div>
    </AppShell>
  );
}
