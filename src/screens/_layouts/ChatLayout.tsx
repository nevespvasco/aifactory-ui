/**
 * ChatLayout: collapsed icon rail + conversation column (header, scrolling thread, composer docked at the
 * bottom) + optional right rail for a canvas / graph / board.
 * Reuses: AppShell (collapsed), @/components/chat-composer (ChatComposer), lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ChatComposer, type ChatComposerProps } from "@/components/chat-composer";
import { IconButton } from "@/components/icon-button";
import { AppShell, type AppShellProps } from "./AppShell";
import { resolveLayoutShell, type ScreenShellExtras } from "./shell";

/** An icon button in the conversation header. */
export interface ChatHeaderAction {
  /** Stable id passed to `onClick`. */
  id: string;
  /** Accessible name (translatable). */
  label: string;
  /** The icon. */
  icon: ReactNode;
  /** Called with the action id. */
  onClick?: (id: string) => void;
  /** Disables the button. */
  disabled?: boolean;
}

export interface ChatLayoutProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /**
   * Props forwarded to the AppShell rail (brand, nav, activeId, user, onNavigate, onSearch, labels, fluid...).
   * `collapsed` is forced on. Also accepts the `ScreenShell` extras `navLabels`, `sectionLabels`, `brandIcon`, `onBrandClick`.
   */
  shell: Omit<AppShellProps, "children" | "header" | "headerActions" | "aside" | "collapsed" | "flat"> & ScreenShellExtras;
  /** Conversation title in the column header. */
  title?: ReactNode;
  /** Leading mark of the title. */
  titleIcon?: ReactNode;
  /** Right side of the conversation header (icon buttons). */
  headerActions?: ReactNode;
  /** Header icon buttons built by the layout (rendered after `headerActions`, small IconButtons, the same as the screens use). */
  actions?: ChatHeaderAction[];
  /** Messages: render user bubbles, assistant text, tool cards... Scrolls and sticks to its own overflow. */
  children?: ReactNode;
  /** Props for the docked ChatComposer. Omit to hide the composer. */
  composer?: ChatComposerProps;
  /** Width of the conversation column in native px. Default 393. */
  threadWidth?: number;
  /** Content of the right rail (graph, canvas, plan board...). Fills the remaining width. */
  rail?: ReactNode;
  /** Extra classes on the root. */
  className?: string;
}

/** The recordings' composers sit at 87.2% of the component's design size (13.8 px text) with the column width kept. */
const COMPOSER_ZOOM = "[zoom:0.872]";

/** Props of the conversation without the rail of the app shell. */
export type ChatPaneProps = Omit<ChatLayoutProps, "shell">;

/**
 * Conversation + composer + side rail, without the AppShell: the app puts it in its own page. `className` goes on the
 * root, which has no border or background of its own.
 */
export function ChatPane({ title, titleIcon, headerActions, actions, children, composer, threadWidth = 393, rail, className, ...rest }: ChatPaneProps) {
  return (
    <div {...rest} className={cn("flex h-full min-h-0 overflow-hidden", className)}>
      <ChatPaneParts {...{ title, titleIcon, headerActions, actions, composer, threadWidth, rail }}>{children}</ChatPaneParts>
    </div>
  );
}

function ChatPaneParts({ title, titleIcon, headerActions, actions, children, composer, threadWidth, rail }: Omit<ChatPaneProps, "className">) {
  return (
    <>
      <section
        style={{ width: rail ? threadWidth : undefined }}
        className={cn("flex min-w-0 shrink-0 flex-col", rail ? "[box-shadow:inset_-0.5px_0_0_0_rgb(255_255_255/0.14)] light:[box-shadow:inset_-0.5px_0_0_0_rgb(0_0_0/0.1)]" : "flex-1")}
      >
        <header className="flex h-[51px] shrink-0 items-center justify-between pl-[17px] pr-[17px] [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_-0.5px_0_0_rgb(0_0_0/0.08)]">
          <div className="flex items-center gap-[8.5px] text-[13.77px] font-medium text-white [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">
            {titleIcon}
            {title}
          </div>
          <div className="flex items-center gap-[1.7px]">
            {headerActions}
            {actions?.map((a) => (
              <IconButton key={a.id} aria-label={a.label} size="sm" disabled={a.disabled} onClick={() => a.onClick?.(a.id)}>
                {a.icon}
              </IconButton>
            ))}
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-[17px] pb-3 pt-[16.2px]" role="log" aria-live="polite">
          {children}
        </div>
        {composer && (
          <div className="shrink-0 px-[12.8px] pb-3">
            <ChatComposer size="small" {...composer} className={cn(COMPOSER_ZOOM, "max-w-none", composer.className)} />
          </div>
        )}
      </section>
      {rail && <div className="relative min-w-0 flex-1 overflow-hidden">{rail}</div>}
    </>
  );
}

/** Conversation + composer + side rail. Used by screens: ai-chat-agents (and ai-chat-* / agent-* screens). */
export function ChatLayout({
  shell,
  title,
  titleIcon,
  headerActions,
  actions,
  children,
  composer,
  threadWidth = 393,
  rail,
  className,
  ...rest
}: ChatLayoutProps) {
  return (
    <AppShell {...resolveLayoutShell(shell)} {...rest} collapsed className={className} contentClassName="overflow-hidden">
      <div className="flex h-full overflow-hidden">
        <ChatPaneParts {...{ title, titleIcon, headerActions, actions, composer, threadWidth, rail }}>{children}</ChatPaneParts>
      </div>
    </AppShell>
  );
}
