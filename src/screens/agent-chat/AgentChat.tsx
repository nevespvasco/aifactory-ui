/**
 * Screen: agent chat with a campaign brief panel. Reuses: _shared/{chat-screens (AssistantShell), chat-aside},
 * @/components/{switch,badge,avatar}, radix-ui (RadioGroup, Tabs), lucide-react.
 * Gaps: ChatComposer has no header slot, so the "Orchestrator" agent row is placed above it.
 */
import { type ReactNode } from "react";
import { RadioGroup, Tabs } from "radix-ui";
import { Ellipsis } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Badge } from "@/components/badge";
import { Switch } from "@/components/switch";
import type { ChatComposerProps } from "@/components/chat-composer";
import { normalizeCrumbs, type ScreenCrumb } from "../_layouts";
import { AssistantMark, AssistantShell, type AssistantShellProps } from "../_shared/chat-screens";
import { AsideFrame, ThreadColumn, UserMessage, type AsideTab } from "../_shared/chat-aside";

export interface BriefAngle { id: string; title: string; hint: string; /** 1-3 bars. */ strength: 1 | 2 | 3 }
export interface BriefChannel { id: string; title: string; hint: string; icon: ReactNode; on: boolean }
export interface BriefSwatch { id: string; label: string; color: string }
/** Fixed words of the screen (accessible names); English by default. */
export interface AgentChatLabels {
  /** Accessible name of the breadcrumb. */
  breadcrumb: string;
  /** Accessible name of the "+" button of the panel's tab strip. */
  newTab: string;
  /** Accessible name of a closable panel tab's "x". */
  closeTab: string;
  /** Accessible name of the panel toggle. */
  togglePanel: string;
}
const defaultLabels: AgentChatLabels = { breadcrumb: "Breadcrumb", newTab: "New tab", closeTab: "Close tab", togglePanel: "Toggle panel" };

export interface AgentChatProps extends Omit<AssistantShellProps, "children" | "header" | "headerActions" | "aside" | "asideWidth"> {
  /** Breadcrumb trail; plain strings are both id and label. The last item is the current page. */
  breadcrumb: (string | ScreenCrumb)[];
  userMessage: string;
  paragraphs: string[];
  workedFor: string;
  agentsLabel: string;
  agents: { id: string; label: string; icon: ReactNode }[];
  activeAgent: string;
  orchestrator: { name: string; role: string };
  /** The docked composer: pass `onSubmit`, `value` / `onValueChange`, `onModeChange`... to let the app send a message. */
  composer: ChatComposerProps;
  tab: AsideTab;
  views: string[];
  product: { icon: ReactNode; name: string; meta: string; badge: string };
  anglesLabel: string;
  angles: BriefAngle[];
  audienceLabel: string;
  audience: string[];
  channelsLabel: string;
  channels: BriefChannel[];
  paletteLabel: string;
  palette: BriefSwatch[];
  formatsLabel: string;
  footer: { chips: string[]; cta: string };
  /** Called by the footer button ("Generate ads"). */
  onGenerate?: () => void;
  /** Called with the crumb id and the crumb when a breadcrumb before the last one is pressed (they become buttons only then). */
  onBreadcrumbSelect?: (id: string, crumb: ScreenCrumb) => void;
  /** Selected selling angle id (controlled). */
  angle?: string;
  /** Initially selected angle id; the first angle by default. */
  defaultAngle?: string;
  /** Called with the angle id when another angle is chosen. */
  onAngleChange?: (id: string) => void;
  /** Called with the angle id and the angle when another angle is chosen. */
  onAngleSelect?: (id: string, angle: BriefAngle) => void;
  /** Panel view shown (controlled): one of `views`. */
  view?: string;
  /** Initially shown view; the first by default. */
  defaultView?: string;
  /** Called with the view when another view tab is chosen. */
  onViewChange?: (view: string) => void;
  /** Channel switches by channel id (controlled). */
  channelsOn?: Record<string, boolean>;
  /** Initial channel switches; each channel's `on` by default. */
  defaultChannelsOn?: Record<string, boolean>;
  /** Called with the next switches after a channel is toggled. */
  onChannelsOnChange?: (on: Record<string, boolean>) => void;
  /** Called with the channel id, the new state and the channel when its switch is toggled. */
  onChannelToggle?: (id: string, on: boolean, channel: BriefChannel) => void;
  /** Called with the tab id and the tab when the panel tab is pressed. */
  onTabSelect?: (id: string, tab: AsideTab) => void;
  /** Called with the tab id and the tab when its "x" is pressed; without it the "x" stays a plain glyph. */
  onTabClose?: (id: string, tab: AsideTab) => void;
  /** Called by the "+" button of the panel's tab strip. */
  onAddTab?: () => void;
  /** Called by the panel toggle (top right of the panel). */
  onTogglePanel?: () => void;
  /** Translated fixed words (accessible names). */
  labels?: Partial<AgentChatLabels>;
}

const label = "px-1 pb-1.5 pt-4 text-[0.8125rem] text-muted";
const box = "rounded-xl border border-line bg-[#18181a]";

function Strength({ n }: { n: number }) {
  return (
    <span aria-hidden className="flex h-3 items-end gap-[0.125rem]">
      {[1, 2, 3].map((i) => (
        <span key={i} className={cn("w-[0.125rem] rounded-[1px]", i <= n ? "bg-success" : "bg-success/40")} style={{ height: 4 + i * 2.5 }} />
      ))}
    </span>
  );
}

/** Agent chat screen. */
export function AgentChat(p: AgentChatProps) {
  const { breadcrumb, userMessage, paragraphs, workedFor, agentsLabel, agents, activeAgent, orchestrator, composer, tab, views, product, angles, anglesLabel, audience, audienceLabel, channels, channelsLabel, palette, paletteLabel, formatsLabel, footer, onGenerate, onBreadcrumbSelect, angle: angleProp, defaultAngle, onAngleChange, onAngleSelect, view: viewProp, defaultView, onViewChange, channelsOn, defaultChannelsOn, onChannelsOnChange, onChannelToggle, onTabSelect, onTabClose, onAddTab, onTogglePanel, labels, ...shell } = p;
  const t = { ...defaultLabels, ...labels };
  const crumbs = normalizeCrumbs(breadcrumb);
  const [angle, setAngle] = useControllableState<string | undefined>({ value: angleProp, defaultValue: defaultAngle ?? angles[0]?.id, onChange: (id) => id !== undefined && onAngleChange?.(id) });
  const [view, setView] = useControllableState<string | undefined>({ value: viewProp, defaultValue: defaultView ?? views[0], onChange: (v) => v !== undefined && onViewChange?.(v) });
  const [on, setOn] = useControllableState<Record<string, boolean>>({
    value: channelsOn,
    defaultValue: defaultChannelsOn ?? Object.fromEntries(channels.map((c) => [c.id, c.on])),
    onChange: onChannelsOnChange,
  });
  return (
    <AssistantShell
      {...shell}
      asideWidth={389}
      header={
        <nav aria-label={t.breadcrumb} className="flex items-center gap-2 pl-2 text-[0.875rem] text-muted">
          {crumbs.map((b, i) => (
            <span key={b.id} className="flex items-center gap-2">
              {i > 0 && <span className="text-[#909096] light:text-[#68686e]">/</span>}
              {onBreadcrumbSelect && i < crumbs.length - 1 ? (
                <button type="button" onClick={() => onBreadcrumbSelect(b.id, b)} className="transition-colors hover:text-fg">{b.label}</button>
              ) : (
                <span className={i === crumbs.length - 1 ? "font-medium text-fg" : ""}>{b.label}</span>
              )}
            </span>
          ))}
          <Ellipsis className="size-4" />
        </nav>
      }
      aside={
        <AsideFrame
          tabs={[tab]}
          activeId={tab.id}
          onTabSelect={onTabSelect}
          onTabClose={onTabClose}
          onAdd={onAddTab}
          onTogglePanel={onTogglePanel}
          labels={{ newTab: t.newTab, closeTab: t.closeTab, togglePanel: t.togglePanel }}
          bodyClassName="px-4 pb-0"
        >
          <Tabs.Root value={view} onValueChange={setView}>
            <Tabs.List className="flex h-[2.125rem] rounded-lg bg-[#1d1d1f] p-0.5">
              {views.map((v) => (
                <Tabs.Trigger key={v} value={v} aria-controls={undefined} className="flex-1 rounded-md text-[0.875rem] text-muted transition-colors hover:text-fg data-[state=active]:bg-[#141416] data-[state=active]:text-fg">
                  {v}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs.Root>
          <div className={cn(box, "mt-2.5 flex items-center gap-3 p-2.5")}>
            <span className="flex size-9 items-center justify-center rounded-lg bg-[#3a2f27] text-[#e8c9a8] [&_svg]:size-5">{product.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.875rem] font-medium leading-5 text-fg">{product.name}</p>
              <p className="text-[0.8125rem] leading-5 text-muted">{product.meta}</p>
            </div>
            <Badge variant="success" size="md">{product.badge}</Badge>
          </div>
          <p className={label}>{anglesLabel}</p>
          <RadioGroup.Root value={angle} onValueChange={(id) => { setAngle(id); const picked = angles.find((x) => x.id === id); if (picked) onAngleSelect?.(id, picked); }} aria-label={anglesLabel} className={cn(box, "p-1")}>
            {angles.map((a) => (
              <RadioGroup.Item
                key={a.id}
                value={a.id}
                className="group flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-2 focus-visible:ring-info data-[state=checked]:bg-[#222225]"
              >
                <span className="flex size-3.5 items-center justify-center rounded-full border border-line-strong group-data-[state=checked]:border-fg">
                  <RadioGroup.Indicator className="size-1.5 rounded-full bg-fg" />
                </span>
                <span className="min-w-0 flex-1 group-data-[state=unchecked]:opacity-60">
                  <span className="block text-[0.875rem] leading-5 text-fg">{a.title}</span>
                  <span className="block text-[0.8125rem] leading-[1.125rem] text-muted group-data-[state=unchecked]:text-[#cdcdd0]">{a.hint}</span>
                </span>
                <Strength n={a.strength} />
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <p className={label}>{audienceLabel}</p>
          <ul className={cn(box, "flex flex-wrap gap-2 p-2.5")}>
            {audience.map((a) => (
              <li key={a} className="rounded-full border border-line px-3 py-1 text-[0.8125rem] leading-5 text-fg-soft">{a}</li>
            ))}
          </ul>
          <p className={label}>{channelsLabel}</p>
          <ul className={cn(box, "p-2.5")}>
            {channels.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-1">
                <span className="flex size-6 items-center justify-center rounded-md border border-line text-muted [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">{c.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.875rem] leading-5 text-fg">{c.title}</span>
                  <span className="block text-[0.8125rem] leading-[1.125rem] text-[#909096] light:text-[#68686e]">{c.hint}</span>
                </span>
                <Switch size="sm" checked={on[c.id] ?? c.on} onCheckedChange={(v) => { setOn((s) => ({ ...s, [c.id]: v })); onChannelToggle?.(c.id, v, c); }} aria-label={c.title} />
              </li>
            ))}
          </ul>
          <div className={cn(box, "mt-3 rounded-b-none border-b-0 p-2.5")}>
            <p className="text-[0.8125rem] text-muted">{paletteLabel}</p>
            <ul className="mt-2 flex gap-4">
              {palette.map((s) => (
                <li key={s.id} className="flex flex-col items-center gap-1 text-[0.8125rem] text-muted">
                  <span className="size-6 rounded-full" style={{ background: s.color }} />
                  {s.label}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[0.8125rem] text-muted">{formatsLabel}</p>
          </div>
          <div className="sticky bottom-0 -mx-4 flex h-[3.375rem] items-center gap-2 border-t border-line bg-[#161618] px-3">
            {footer.chips.map((c) => (
              <span key={c} className="rounded-full border border-line px-3 py-1 text-[0.8125rem] text-fg-soft">{c}</span>
            ))}
            <span className="flex-1" />
            <button type="button" onClick={onGenerate} className="h-8 rounded-lg bg-solid px-3 text-[0.875rem] font-medium text-solid-fg transition-colors hover:bg-solid-hover">
              {footer.cta}
            </button>
          </div>
        </AsideFrame>
      }
    >
      <ThreadColumn
        composer={composer}
        className="[&>div]:max-w-full [&>div>div]:max-w-full @max-[46rem]/main:[&>div]:px-4 @max-[46rem]/main:[&>div>div]:px-4 @max-[22rem]/main:[&_form>div.pb-3]:flex-wrap"
        composerHeader={
          <div className="flex items-center gap-2 pb-2 pl-1 text-[0.875rem]">
            <span className="flex size-5 items-center justify-center rounded-full border border-line"><AssistantMark className="size-2.5" /></span>
            <span className="font-medium text-fg">{orchestrator.name}</span>
            <span className="text-muted">{orchestrator.role}</span>
          </div>
        }
      >
        <UserMessage>{userMessage}</UserMessage>
        <p className="mt-6">{paragraphs[0]}</p>
        <p className="mt-4 flex items-center gap-2 text-[0.8125rem] text-muted"><AssistantMark className="size-3" />{workedFor}</p>
        {paragraphs.slice(1).map((t) => (
          <p key={t} className="mt-4">{t}</p>
        ))}
        <p className="mt-5 text-[0.8125rem] text-muted">{agentsLabel}</p>
        <ul className="mt-1.5 flex flex-wrap gap-2">
          {agents.map((a) => (
            <li key={a.id} className={cn("flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[0.8125rem] [&_svg]:size-3.5", a.id === activeAgent ? "bg-surface text-fg" : "text-muted")}>
              {a.icon}
              {a.label}
            </li>
          ))}
        </ul>
      </ThreadColumn>
    </AssistantShell>
  );
}
