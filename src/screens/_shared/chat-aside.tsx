/**
 * Pieces shared by the agent-chat screens: docked conversation column (thread + composer) and the tabbed side panel frame.
 * Reuses: @/components/chat-composer, lucide-react.
 */
import type { ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { ChatComposer, type ChatComposerProps } from "@/components/chat-composer";
import { PanelToggle } from "./chat-screens";

/** Conversation column: scrolling thread (717px wide) with the composer docked at the bottom. */
export function ThreadColumn({
  children,
  composer,
  composerHeader,
  topPad = 56,
  width = 717,
}: {
  children: ReactNode;
  composer: ChatComposerProps;
  /** Row above the composer box (agent selector). */
  composerHeader?: ReactNode;
  topPad?: number;
  width?: number;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto" role="log" aria-live="polite">
        <div className="mx-auto flex flex-col text-[0.9375rem] leading-[1.4375rem] text-fg" style={{ width, paddingTop: topPad }}>
          {children}
        </div>
      </div>
      <div className="mx-auto shrink-0 pb-3" style={{ width }}>
        {composerHeader}
        <ChatComposer size="compact" {...composer} className={cn("max-w-none", composer.className)} />
      </div>
    </div>
  );
}

export function UserMessage({ children }: { children: ReactNode }) {
  return <div className="ml-auto max-w-[37.5rem] rounded-2xl bg-surface px-4 py-2 text-[0.9375rem] leading-6 text-fg">{children}</div>;
}

export interface AsideTab {
  id: string;
  label: string;
  icon?: ReactNode;
  closable?: boolean;
}
/** Side panel: tab strip (tabs, add button, panel toggle) above a scrolling body. */
export function AsideFrame({ tabs, activeId, children, bodyClassName, hideAdd }: { tabs?: AsideTab[]; activeId?: string; children: ReactNode; bodyClassName?: string; hideAdd?: boolean }) {
  return (
    <div className="flex h-full flex-col">
      {tabs && (
        <div className="flex h-[2.875rem] shrink-0 items-center gap-1 px-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={t.id === activeId}
              className={cn(
                "flex h-8 max-w-[10.625rem] items-center gap-2 rounded-lg px-2.5 text-[0.875rem] [&_svg]:size-4 [&_svg]:stroke-[1.5]",
                t.id === activeId ? "bg-surface text-fg" : "text-muted hover:text-fg",
              )}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
              {t.closable && <X className="!size-3.5 text-muted" />}
            </button>
          ))}
          {!hideAdd && (
            <button type="button" aria-label="New tab" className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <Plus className="size-4" />
            </button>
          )}
          <span className="flex-1" />
          <PanelToggle />
        </div>
      )}
      <div className={cn("min-h-0 flex-1 overflow-y-auto", bodyClassName)}>{children}</div>
    </div>
  );
}
