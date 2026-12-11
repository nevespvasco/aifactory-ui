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
      <div className="flex h-full overflow-hidden rounded-xl border border-line-strong bg-[#141416]">
        <section
          style={{ width: rail ? threadWidth : undefined }}
          className={cn("flex min-w-0 shrink-0 flex-col", rail ? "border-r border-line" : "flex-1")}
        >
          <header className="flex h-12 shrink-0 items-center justify-between px-4">
            <div className="flex items-center gap-2 text-[0.875rem] font-medium text-fg [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">
              {titleIcon}
              {title}
            </div>
            <div className="flex items-center gap-1">
              {headerActions}
              {actions?.map((a) => (
                <IconButton key={a.id} aria-label={a.label} size="sm" disabled={a.disabled} onClick={() => a.onClick?.(a.id)}>
                  {a.icon}
                </IconButton>
              ))}
            </div>
          </header>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-3" role="log" aria-live="polite">
            {children}
          </div>
          {composer && (
            <div className="shrink-0 p-3">
              <ChatComposer {...composer} className={cn("max-w-none", composer.className)} />
            </div>
          )}
        </section>
        {rail && <div className="relative min-w-0 flex-1 overflow-hidden">{rail}</div>}
      </div>
    </AppShell>
  );
}
