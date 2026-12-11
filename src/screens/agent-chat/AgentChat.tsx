/**
 * Screen: agent chat with a campaign brief panel. Reuses: _shared/{chat-screens (AssistantShell), chat-aside},
 * @/components/{switch,badge,avatar}, radix-ui (RadioGroup, Tabs), lucide-react.
 * Gaps: ChatComposer has no header slot, so the "Orchestrator" agent row is placed above it.
 */
import { useState, type ReactNode } from "react";
import { RadioGroup, Tabs } from "radix-ui";
import { Ellipsis } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/badge";
import { Switch } from "@/components/switch";
import type { ChatComposerProps } from "@/components/chat-composer";
import { AssistantMark, AssistantShell, type AssistantShellProps } from "../_shared/chat-screens";
import { AsideFrame, ThreadColumn, UserMessage, type AsideTab } from "../_shared/chat-aside";

export interface BriefAngle { id: string; title: string; hint: string; /** 1-3 bars. */ strength: 1 | 2 | 3 }
export interface BriefChannel { id: string; title: string; hint: string; icon: ReactNode; on: boolean }
export interface BriefSwatch { id: string; label: string; color: string }
export interface AgentChatProps extends Omit<AssistantShellProps, "children" | "header" | "headerActions" | "aside" | "asideWidth"> {
  breadcrumb: string[];
  userMessage: string;
  paragraphs: string[];
  workedFor: string;
  agentsLabel: string;
  agents: { id: string; label: string; icon: ReactNode }[];
  activeAgent: string;
  orchestrator: { name: string; role: string };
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
  onGenerate?: () => void;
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
  const { breadcrumb, userMessage, paragraphs, workedFor, agentsLabel, agents, activeAgent, orchestrator, composer, tab, views, product, angles, anglesLabel, audience, audienceLabel, channels, channelsLabel, palette, paletteLabel, formatsLabel, footer, onGenerate, ...shell } = p;
  const [angle, setAngle] = useState(angles[0]?.id);
  const [on, setOn] = useState(() => Object.fromEntries(channels.map((c) => [c.id, c.on])));
  return (
    <AssistantShell
      {...shell}
      asideWidth={389}
      header={
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 pl-2 text-[0.875rem] text-muted">
          {breadcrumb.map((b, i) => (
            <span key={b} className="flex items-center gap-2">
              {i > 0 && <span className="text-[#909096]">/</span>}
              <span className={i === breadcrumb.length - 1 ? "font-medium text-fg" : ""}>{b}</span>
            </span>
          ))}
          <Ellipsis className="size-4" />
        </nav>
      }
      aside={
        <AsideFrame tabs={[tab]} activeId={tab.id} bodyClassName="px-4 pb-0">
          <Tabs.Root defaultValue={views[0]}>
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
          <RadioGroup.Root value={angle} onValueChange={setAngle} aria-label={anglesLabel} className={cn(box, "p-1")}>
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
                  <span className="block text-[0.8125rem] leading-[1.125rem] text-muted">{a.hint}</span>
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
                  <span className="block text-[0.8125rem] leading-[1.125rem] text-[#909096]">{c.hint}</span>
                </span>
                <Switch size="sm" checked={on[c.id]} onCheckedChange={(v) => setOn((s) => ({ ...s, [c.id]: v }))} aria-label={c.title} />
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
