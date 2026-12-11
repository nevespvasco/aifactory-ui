/**
 * Pieces shared by the agent-chat screens: docked conversation column (thread + composer) and the tabbed side panel frame.
 * Reuses: @/components/chat-composer, lucide-react.
 */
import type { ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { ChatComposer, type ChatComposerProps } from "@/components/chat-composer";
import { PanelToggle } from "./chat-screens";

/** Conversation column: scrolling thread (717px wide) with the composer docked at the bottom. */
export function ThreadColumn({
  children,
  composer,
  composerHeader,
  topPad = 56,
  width = 717,
  className,
}: {
  children: ReactNode;
  composer: ChatComposerProps;
  /** Row above the composer box (agent selector). */
  composerHeader?: ReactNode;
  topPad?: number;
  width?: number;
  /** Extra classes on the root. */
  className?: string;
}) {
  return (
    <div className={cn("flex h-full flex-col", className)}>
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

export function UserMessage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("ml-auto max-w-[37.5rem] rounded-2xl bg-surface px-4 py-2 text-[0.9375rem] leading-6 text-fg", className)}>{children}</div>;
}

export interface AsideTab {
  id: string;
  label: string;
  icon?: ReactNode;
  closable?: boolean;
}
/** Accessible names of the buttons of `AsideFrame`. */
export interface AsideFrameLabels {
  newTab: string;
  closeTab: string;
  togglePanel: string;
}
const defaultAsideFrameLabels: AsideFrameLabels = { newTab: "New tab", closeTab: "Close tab", togglePanel: "Toggle panel" };

/** One tab of the aside. With `onClose` the close "x" is a button next to the tab button, not nested inside it. */
function AsideTabButton({
  tab,
  active,
  closeLabel,
  onSelect,
  onClose,
}: {
  tab: AsideTab;
  active: boolean;
  closeLabel: string;
  onSelect: () => void;
  onClose?: () => void;
}) {
  const box = cn(
    "flex h-8 max-w-[10.625rem] items-center gap-2 rounded-lg px-2.5 text-[0.875rem] [&_svg]:size-4 [&_svg]:stroke-[1.5]",
    active ? "bg-surface text-fg" : "text-muted hover:text-fg",
  );
  if (tab.closable && onClose) {
    return (
      <div className={box}>
        <button type="button" aria-current={active} onClick={onSelect} className="flex min-w-0 items-center gap-2">
          {tab.icon}
          <span className="truncate">{tab.label}</span>
        </button>
        <button type="button" aria-label={closeLabel} onClick={onClose} className="inline-flex">
          <X className="!size-3.5 text-muted" />
        </button>
      </div>
    );
  }
  return (
    <button type="button" aria-current={active} onClick={onSelect} className={box}>
      {tab.icon}
      <span className="truncate">{tab.label}</span>
      {tab.closable && <X className="!size-3.5 text-muted" />}
    </button>
  );
}

/** Side panel: tab strip (tabs, add button, panel toggle) above a scrolling body. */
export function AsideFrame({
  tabs,
  activeId,
  defaultActiveId,
  onActiveIdChange,
  onTabSelect,
  onTabClose,
  onAdd,
  onTogglePanel,
  labels,
  children,
  bodyClassName,
  hideAdd,
}: {
  tabs?: AsideTab[];
  /** Id of the active tab (controlled). */
  activeId?: string;
  /** Initial active tab id when uncontrolled. */
  defaultActiveId?: string;
  /** Called with the tab id when another tab becomes active. */
  onActiveIdChange?: (id: string) => void;
  /** Called with the tab id and the tab whenever a tab is pressed. */
  onTabSelect?: (id: string, tab: AsideTab) => void;
  /** Called with the tab id and the tab when its "x" is pressed; without it the "x" stays a plain glyph. */
  onTabClose?: (id: string, tab: AsideTab) => void;
  /** Called by the "+" button. */
  onAdd?: () => void;
  /** Called by the panel toggle (top right). */
  onTogglePanel?: () => void;
  /** Accessible names of the add, close and toggle buttons. */
  labels?: Partial<AsideFrameLabels>;
  children: ReactNode;
  bodyClassName?: string;
  hideAdd?: boolean;
}) {
  const t = { ...defaultAsideFrameLabels, ...labels };
  const [active, setActive] = useControllableState<string | undefined>({ value: activeId, defaultValue: defaultActiveId, onChange: (id) => id !== undefined && onActiveIdChange?.(id) });
  return (
    <div className="flex h-full flex-col">
      {tabs && (
        <div className="flex h-[2.875rem] shrink-0 items-center gap-1 px-2">
          {tabs.map((tab) => (
            <AsideTabButton
              key={tab.id}
              tab={tab}
              active={tab.id === active}
              closeLabel={t.closeTab}
              onSelect={() => {
                setActive(tab.id);
                onTabSelect?.(tab.id, tab);
              }}
              onClose={onTabClose && (() => onTabClose(tab.id, tab))}
            />
          ))}
          {!hideAdd && (
            <button type="button" aria-label={t.newTab} onClick={onAdd} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <Plus className="size-4" />
            </button>
          )}
          <span className="flex-1" />
          <PanelToggle label={t.togglePanel} onClick={onTogglePanel} />
        </div>
      )}
      <div className={cn("min-h-0 flex-1 overflow-y-auto", bodyClassName)}>{children}</div>
    </div>
  );
}
