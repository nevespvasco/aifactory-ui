/**
 * Shared pieces of the assistant / chat screens (scr3 batch): sidebar data, the full "assistant" shell, the
 * collapsed-rail shell with a centred conversation column, and small glyphs.
 * Reuses: screens/_layouts AppShell, screens/app-shell (ShellPromoCard, ShellProgressCard), @/components/{chat-composer,icon-button}.
 */
import type { ReactNode } from "react";
import { FolderClosed, FolderOpen, LayoutGrid, PanelRight, SquarePen } from "lucide-react";
import { cn } from "@/lib/cn";
import { ChatComposer, type ChatComposerProps } from "@/components/chat-composer";
import { AppShell, type AppNavSection, type AppShellProps } from "../_layouts";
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
const GRID = [0.9, 0.9, 0.9, 1, 0.9, 0.35, 1, 1, 1];
export function AssistantMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-3.5 shrink-0 grid-cols-3 gap-[1.5px]", className)}>
      {GRID.map((o, i) => (
        <span key={i} className="rounded-[1px] bg-[#4a7fe0]" style={{ opacity: o }} />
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
export interface AssistantSidebar {
  /** Section labels and rows. */
  pinnedLabel: string;
  pinned: string[];
  projectsLabel: string;
  /** First project is expanded and shows `projectChats`. */
  projects: string[];
  projectChats: SidebarChat[];
  chatsLabel: string;
  chats: string[];
  newChat: string;
  folders: string;
  integrations: string;
}

/** Builds the sidebar navigation of the assistant app from data. */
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
    { id: "pinned", label: s.pinnedLabel, items: s.pinned.map((l) => ({ id: l, label: l })) },
    {
      id: "projects",
      label: s.projectsLabel,
      items: s.projects.flatMap((l, i) => [
        { id: l, label: l, icon: <FolderOpen className={ic} /> },
        ...(i === 0
          ? s.projectChats.map((c) => ({
              id: c.id,
              label: c.label,
              icon: spacer,
              trailing: c.unread ? <span className="size-1.5 rounded-full bg-info" /> : undefined,
            }))
          : []),
      ]),
    },
    { id: "chats", label: s.chatsLabel, items: s.chats.map((l) => ({ id: l, label: l })) },
  ];
}

export interface AssistantShellProps {
  workspace: string;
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
}

/** Full sidebar (search, new chat, pinned, projects, chats, promo, progress, profile) + content card (+ aside). */
export function AssistantShell({ workspace, userName, sidebar, promo, progress, activeId = "new", ...rest }: AssistantShellProps) {
  return (
    <AppShell
      brand={{ name: workspace }}
      nav={buildAssistantNav(sidebar)}
      activeId={activeId}
      searchPlaceholder="Search..."
      searchShortcut="⌘K"
      user={{ name: userName, initials: "AM" }}
      sidebarFooter={
        <>
          <ShellPromoCard promo={promo} />
          <ShellProgressCard p={progress} />
        </>
      }
      className="[&_nav]:gap-3 [&_nav>div]:gap-0"
      {...rest}
    />
  );
}

/** Top-right "toggle panel" icon shown in headers. */
export function PanelToggle({ label = "Toggle panel" }: { label?: string }) {
  return (
    <button type="button" aria-label={label} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
      <PanelRight className="size-[1.125rem] stroke-[1.5]" />
    </button>
  );
}

/** Composer config of the assistant home screens (tools row, mode menu, workspace + connected apps footer). */
export interface HomeComposerText {
  placeholder: string;
  approvalLabel: string;
  workspaceLabel: string;
  connectLabel: string;
}
export function homeComposer(t: HomeComposerText, className?: string): ChatComposerProps {
  return {
    placeholder: t.placeholder,
    approvalLabel: t.approvalLabel,
    modes: [
      { value: "auto", label: "Auto" },
      { value: "fast", label: "Fast" },
    ],
    defaultMode: "auto",
    workspaceLabel: t.workspaceLabel,
    workspaceIcon: <FolderGlyph />,
    connectLabel: t.connectLabel,
    apps: [
      { id: "mail", label: "Mail", icon: <MailGlyph /> },
      { id: "chat", label: "Chat", icon: <ChatGlyph /> },
      { id: "tasks", label: "Tasks", icon: <TasksGlyph /> },
    ],
    onAttach: () => {},
    onVoice: () => {},
    size: "compact",
    minHeight: 56,
    className,
  };
}

/** Collapsed-rail data used by the chat screens with a centred conversation (rail icons + user). */
export function railShell(brand: string, nav: AppNavSection[]): Omit<AppShellProps, "children"> {
  return {
    brand: { name: brand, icon: <span className="inline-flex size-5 items-center justify-center rounded-md bg-surface text-[0.6875rem] font-medium text-fg">{brand}</span> },
    searchPlaceholder: "Search",
    user: { name: "Alex Morgan", initials: "AM" },
    nav,
  };
}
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
  children,
}: {
  shell: Omit<AppShellProps, "children">;
  composer: ChatComposerProps;
  /** Column width in native px. */
  width?: number;
  children: ReactNode;
}) {
  return (
    <AppShell {...(shell as AppShellProps)} collapsed contentClassName="overflow-hidden">
      <div className="flex h-full flex-col overflow-hidden rounded-xl border border-line-strong bg-[#141416]">
        <div className="mx-auto flex min-h-0 w-full flex-1 flex-col" style={{ maxWidth: width }}>
          {children}
        </div>
        <div className="mx-auto w-full shrink-0 pb-3" style={{ maxWidth: width }}>
          <ChatComposer {...composer} className={cn("max-w-none", composer.className)} />
        </div>
      </div>
    </AppShell>
  );
}
