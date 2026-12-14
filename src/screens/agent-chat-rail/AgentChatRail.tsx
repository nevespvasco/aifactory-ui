/**
 * Screen: agent chat with an icon rail + project list, a conversation with tool summaries and file chips, and a
 * spreadsheet viewer panel. Reuses: _layouts (AppNav, screenRootClass/Style), _shared/chat-aside (ThreadColumn, AsideFrame),
 * @/components/avatar, lucide-react. The rail + project list is a variant the AppShell cannot express (two sidebars).
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Bell, Bold, Check, ChevronDown, FileSpreadsheet, Redo2, Search, Settings, Trash2, Type, Undo2, WrapText, ArrowDownAZ, Sheet } from "lucide-react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/avatar";
import type { ChatComposerProps } from "@/components/chat-composer";
import { AppNav, screenRootClass, screenRootStyle, translateNav, useScreenLayout, type AppNavSection, type ScreenShell } from "../_layouts";
import { AssistantMark } from "../_shared/chat-screens";
import { AsideFrame, ThreadColumn, UserMessage, type AsideTab } from "../_shared/chat-aside";

export interface RailIcon { id: string; label: string; icon: ReactNode; active?: boolean }
export type RailMessage =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "assistant"; name: string; time: string; tools: string; paragraphs: string[]; files?: { id: string; name: string; icon: ReactNode }[] };
/** Fixed words of the screen (accessible names); English by default. */
export interface AgentChatRailLabels {
  /** Accessible name of the notifications button at the bottom of the rail. */
  notifications: string;
  /** Accessible name of the settings button at the bottom of the rail. */
  settings: string;
  /** Accessible name of the search button of the project list header. */
  search: string;
}
const defaultLabels: AgentChatRailLabels = { notifications: "Notifications", settings: "Settings", search: "Search" };

export interface AgentChatRailProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /**
   * App wiring: `onNavigate` (project list item id), `onSearch` (search button of the project list), `user` (avatar, pressable with
   * `onClick`), `onBrandClick` / `brandIcon` (the brand mark), `navLabels` / `sectionLabels` (project list text by id), `fluid`.
   * The rail has no sidebar toggle or search field.
   */
  shell?: ScreenShell;
  brand: string;
  railIcons: RailIcon[];
  userName: string;
  panelTitle: string;
  panel: AppNavSection[];
  activeId: string;
  messages: RailMessage[];
  /** The docked composer: pass `onSubmit`, `value` / `onValueChange`, `onModeChange`... to let the app send a message. */
  composer: ChatComposerProps;
  tabs: AsideTab[];
  activeTab: string;
  file: { name: string; meta: string };
  cell: { ref: string; value: string };
  columns: string[];
  rows: string[][];
  /** Row count shown in the grid (empty rows are padded). */
  rowCount: number;
  /** Called with the rail icon id and the icon when one is pressed. */
  onRailSelect?: (id: string, icon: RailIcon) => void;
  /** Called by the notifications button of the rail. */
  onNotifications?: () => void;
  /** Called by the settings button of the rail. */
  onSettings?: () => void;
  /** Called by the project list title ("All projects") button. */
  onPanelTitleClick?: () => void;
  /** Called with the tab id and the tab when a spreadsheet tab is pressed. */
  onTabSelect?: (id: string, tab: AsideTab) => void;
  /** Called with the tab id and the tab when its "x" is pressed; without it the "x" stays a plain glyph. */
  onTabClose?: (id: string, tab: AsideTab) => void;
  /** Called by the "+" button of the tab strip. */
  onAddTab?: () => void;
  /** Called by the panel toggle (top right). */
  onTogglePanel?: () => void;
  /** Translated fixed words (accessible names). */
  labels?: Partial<AgentChatRailLabels>;
}

const railBtn = "relative flex size-[2.125rem] items-center justify-center rounded-lg text-muted transition-colors hover:text-fg [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]";

/** Rail + project list + chat + spreadsheet. */
export function AgentChatRail(props: AgentChatRailProps) {
  const {
    shell, labels, className, style, brand, railIcons, userName, panelTitle, panel, activeId, messages, composer, tabs, activeTab, file, cell, columns, rows, rowCount,
    onRailSelect, onNotifications, onSettings, onPanelTitleClick, onTabSelect, onTabClose, onAddTab, onTogglePanel, ...rest
  } = props;
  const p = { brand, railIcons, userName, panelTitle, panel, activeId, messages, composer, tabs, activeTab, file, cell, columns, rows, rowCount };
  const t = { ...defaultLabels, ...labels };
  const layout = useScreenLayout();
  const fluid = shell?.fluid ?? layout.fluid ?? false;
  const widths = [135, 100, 81, 90];
  const user = shell?.user ?? { name: p.userName, initials: "AM" };
  const avatar = <Avatar name={user.name} initials={user.initials} size="sm" />;
  const brandClass = "mb-4 mt-0.5 flex size-[1.875rem] items-center justify-center rounded-lg border border-line bg-surface text-[0.8125rem] font-medium text-fg";
  return (
    <div
      {...rest}
      className={cn(screenRootClass, "@container flex py-2 pr-2.5", fluid ? "h-full w-full" : "max-[879px]:!h-dvh max-[879px]:!w-full max-[879px]:![zoom:1]", className)}
      style={fluid ? style : { ...screenRootStyle, ...style }}
    >
      <aside className="flex w-[3.1875rem] shrink-0 flex-col items-center py-1">
        {shell?.onBrandClick ? (
          <button type="button" aria-label={p.brand} onClick={shell.onBrandClick} className={brandClass}>{shell.brandIcon ?? p.brand}</button>
        ) : (
          <span className={brandClass}>{shell?.brandIcon ?? p.brand}</span>
        )}
        <div className="flex flex-col gap-1">
          {p.railIcons.map((r) => (
            <button key={r.id} type="button" aria-label={r.label} aria-current={r.active} onClick={() => onRailSelect?.(r.id, r)} className={cn(railBtn, r.active && "bg-surface text-fg")}>
              {r.icon}
            </button>
          ))}
        </div>
        <div className="mt-auto flex flex-col items-center gap-2">
          <button type="button" aria-label={t.notifications} onClick={onNotifications} className={railBtn}>
            <Bell />
            <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-info" />
          </button>
          <button type="button" aria-label={t.settings} onClick={onSettings} className={railBtn}><Settings /></button>
          {user.onClick ? (
            <button type="button" aria-label={user.name} onClick={user.onClick} className="rounded-full">{avatar}</button>
          ) : (
            avatar
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 overflow-hidden rounded-xl border border-line-strong bg-[#141416] @max-[76rem]:flex-col @max-[76rem]:overflow-y-auto">
        <section aria-label={p.panelTitle} className="flex w-[18.0625rem] shrink-0 flex-col border-r border-line pl-[0.875rem] pr-1.5 pt-2.5 @max-[76rem]:w-full @max-[76rem]:border-b @max-[76rem]:border-r-0 @max-[76rem]:pb-2">
          <div className="mb-2 flex h-8 items-center justify-between px-2 text-[0.9375rem] font-medium text-fg">
            <button type="button" onClick={onPanelTitleClick} className="flex items-center gap-1 rounded-md hover:text-fg-soft">
              {p.panelTitle}
              <ChevronDown className="size-3.5 text-muted" />
            </button>
            <button type="button" aria-label={t.search} onClick={shell?.onSearch} className="text-muted hover:text-fg"><Search className="size-[1.125rem] stroke-[1.5]" /></button>
          </div>
          <AppNav sections={translateNav(p.panel, shell)} activeId={p.activeId} onNavigate={shell?.onNavigate} />
        </section>
        <div className="min-w-0 flex-1 border-r border-line @max-[76rem]:h-[34rem] @max-[76rem]:flex-none @max-[76rem]:border-b @max-[76rem]:border-r-0">
          <ThreadColumn composer={p.composer} topPad={60} width={687} className="[&>div]:max-w-full [&>div>div]:max-w-full @max-[92rem]:[&>div]:px-4 @max-[92rem]:[&>div>div]:px-4 @max-[28rem]:[&_form>div.pb-3]:flex-wrap">
            {p.messages.map((m, i) =>
              m.kind === "user" ? (
                <div key={m.id} className={cn("[&>div]:w-fit", i ? "mt-[1.375rem]" : "")}><UserMessage>{m.text}</UserMessage></div>
              ) : (
                <div key={m.id} className="mt-[1.6875rem]">
                  <p className="flex items-center gap-2 text-[0.875rem]">
                    <AssistantMark className="size-3.5" />
                    <span className="font-medium text-fg">{m.name}</span>
                    <span className="text-muted">{m.time}</span>
                  </p>
                  <p className="mt-[0.9375rem] flex items-center gap-2 text-[0.875rem] text-muted"><Check className="size-4 text-success" />{m.tools}</p>
                  {m.paragraphs.map((t, pi) => (
                    <p key={t} className={cn("leading-6", pi === 0 ? "mt-4" : "mt-[0.875rem]")}>{t}</p>
                  ))}
                  {m.files && (
                    <ul className="mt-[0.875rem] flex gap-2 @max-[92rem]:flex-wrap">
                      {m.files.map((f) => (
                        <li key={f.id} className="flex h-8 items-center gap-2 rounded-lg bg-surface px-2.5 text-[0.875rem] [&_svg]:size-3.5">{f.icon}{f.name}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ),
            )}
          </ThreadColumn>
        </div>
        <div className="w-[26.9375rem] shrink-0 @max-[76rem]:h-[30rem] @max-[76rem]:w-full @max-[76rem]:[&>div>div:first-child]:h-auto @max-[76rem]:[&>div>div:first-child]:flex-wrap @max-[76rem]:[&>div>div:first-child]:py-1">
          <AsideFrame tabs={p.tabs} activeId={p.activeTab} onTabSelect={onTabSelect} onTabClose={onTabClose} onAdd={onAddTab} onTogglePanel={onTogglePanel} bodyClassName="flex flex-col overflow-hidden rounded-tl-xl bg-[#18181a]">
            <div className="flex items-center gap-3 px-4 pt-[1.5625rem]">
              <span className="flex size-9 items-center justify-center rounded-lg bg-surface text-success"><FileSpreadsheet className="size-4" /></span>
              <div>
                <p className="text-[0.875rem] font-medium leading-5 text-fg">{p.file.name}</p>
                <p className="text-[0.8125rem] leading-5 text-muted">{p.file.meta}</p>
              </div>
            </div>
            <div className="mt-[1.125rem] flex items-center gap-3 px-4 @max-[76rem]:flex-wrap text-[#909096] [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">
              <Undo2 /><Redo2 /><Bold className="text-muted" /><span className="flex items-center gap-0.5 text-muted"><Type /><ChevronDown className="!size-3" /></span><WrapText /><ArrowDownAZ />
              <Sheet className="ml-1 text-muted" /><Sheet className="text-muted" /><span className="flex items-center text-muted"><Trash2 /><ChevronDown className="!size-3" /></span>
            </div>
            <div className="mx-4 mt-[1.375rem] flex h-9 items-center rounded-lg border border-line bg-[#161618] text-[0.875rem]">
              <span className="w-[4.125rem] border-r border-line text-center text-fg">{p.cell.ref}</span>
              <span className="px-3 text-[#909096] light:text-[#68686e]">fx</span>
              <span className="text-fg">{p.cell.value}</span>
            </div>
            <div className="mt-1 flex-1 overflow-hidden border-t border-line text-[0.8125rem] leading-7">
              <div className="flex h-7 border-b border-line bg-[#1c1c1e] text-muted">
                <span className="w-[2.1875rem] shrink-0" />
                {p.columns.map((c, i) => (
                  <span key={c} style={{ width: widths[i] }} className={cn("shrink-0 border-l border-line text-center @max-[76rem]:min-w-0 @max-[76rem]:shrink", i === 0 && "bg-[#26354f] text-fg")}>{c}</span>
                ))}
              </div>
              {Array.from({ length: p.rowCount }, (_, r) => (
                <div key={r} className="flex h-7 border-b border-line">
                  <span className={cn("w-[2.1875rem] shrink-0 bg-[#1c1c1e] text-center text-[0.8125rem] text-[#909096] light:text-[#68686e]", r === 1 && "bg-[#26354f] text-fg")}>{r + 1}</span>
                  {p.columns.map((c, i) => (
                    <span
                      key={c}
                      style={{ width: widths[i] }}
                      className={cn("shrink-0 truncate border-l border-line px-2 text-fg @max-[76rem]:min-w-0 @max-[76rem]:shrink", r === 0 && "text-fg-soft", r === 1 && i === 0 && "border border-[#8a8a90]")}
                    >
                      {p.rows[r]?.[i]}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </AsideFrame>
        </div>
      </div>
    </div>
  );
}

