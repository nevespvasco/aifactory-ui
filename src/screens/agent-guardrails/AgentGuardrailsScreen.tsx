/**
 * Screen: agent guardrails (Northwind). Live check counters, a rule table (agents, last-60s dots, action chip,
 * enable switch) and a rule detail panel with an approval card, a test box and the latest catches.
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,switch,segmented-control}.
 */
import { useState, type ReactNode } from "react";
import { Check, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { SegmentedControl } from "@/components/segmented-control";
import { AgentFrame, DetailPanel, navSection } from "../_shared/agent-frame";
import { Caption, GlyphTile, PixelGlyph } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export type RuleAction = "redact" | "block" | "ask" | "warn" | "monitor";

export interface GuardAgent {
  id: string;
  color: string;
  glyph: string[];
}

export interface GuardRule {
  id: string;
  name: string;
  description: string;
  icon: ReactNode;
  agents: GuardAgent[];
  /** Agents beyond the shown ones ("+2"). */
  moreAgents?: number;
  /** Dot positions 0-100 across the last 60 s. */
  dots: number[];
  /** Count in the last hour at load, and how many are added per second. */
  count: number;
  perSecond?: number;
  action: RuleAction;
  enabled?: boolean;
}

export interface GuardCatch {
  id: string;
  agent: string;
  /** Age in seconds at load. */
  age: number;
  /** Text before / highlighted amount / text after. */
  before: string;
  amount: string;
  after: string;
  outcome?: string;
}

export interface GuardCounter {
  id: string;
  label: string;
  /** Value at load. */
  value: number;
  perSecond?: number;
  /** Bar share 0-1 and colour. */
  color: string;
  share: number;
}

export interface AgentGuardrailsScreenProps {
  title: string;
  checks: { value: number; perSecond: number; suffix: string };
  needsYou: string;
  counters: GuardCounter[];
  columns: { rule: string; agents: string; last60: string; lastHour: string; action: string };
  rules: GuardRule[];
  actionLabels: Record<RuleAction, string>;
  selectedId: string;
  detail: {
    description: string;
    when: string;
    whenCode: string;
    then: string;
    thenText: string;
    agents: string;
    agentName: string;
    caught: string;
    caughtText: string;
    modes: { enforce: string; monitor: string };
    approval: GuardCatch;
    reject: string;
    approve: string;
    testTitle: string;
    tryExample: string;
    testPlaceholder: string;
    latestTitle: string;
    latest: GuardCatch[];
  };
  labels: { live: string; newRule: string; now: string };
  autoPlay?: boolean;
  onToggleRule?: (id: string, enabled: boolean) => void;
  onApprove?: () => void;
  onReject?: () => void;
}

const chip: Record<RuleAction, string> = {
  redact: "bg-raised text-muted",
  block: "bg-[#3a1f26] text-[#f28b9d]",
  ask: "bg-[#3a2c12] text-[#f2b955]",
  warn: "bg-raised text-muted",
  monitor: "bg-raised text-muted",
};
const dotColor: Record<RuleAction, string> = { redact: "#d8d8dc", block: "#f0506e", ask: "#f5a524", warn: "#c9c9cc", monitor: "#9a9a9e" };
const fmt = (n: number) => n.toLocaleString("en-US");

function Glyphs({ agents, more }: { agents: GuardAgent[]; more?: number }) {
  return (
    <span className="flex items-center gap-0.5">
      {agents.map((a) => (
        <GlyphTile key={a.id} className="size-5 border-0 bg-transparent">
          <PixelGlyph pattern={a.glyph} color={a.color} size={13} />
        </GlyphTile>
      ))}
      {more ? <span className="ml-0.5 text-[0.8125rem] text-muted">+{more}</span> : null}
    </span>
  );
}

function CatchLine({ c }: { c: GuardCatch }) {
  return (
    <span className="text-[0.875rem] leading-5 text-fg">
      {c.before}
      <span className="mx-0.5 rounded-[0.25rem] bg-warning-bg px-1 text-warning">{c.amount}</span>
      {c.after}
    </span>
  );
}

/** Agent guardrails screen. */
export function AgentGuardrailsScreen(p: AgentGuardrailsScreenProps) {
  const t = useSimClock(p.autoPlay ?? true, 0, 1.1, 7);
  const [sel, setSel] = useState(p.selectedId);
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(p.rules.map((r) => [r.id, r.enabled ?? true])));
  const [mode, setMode] = useState("enforce");
  const rule = p.rules.find((r) => r.id === sel) ?? p.rules[0]!;
  const d = p.detail;
  const age = (a: number) => (a + Math.floor(t) <= 0 ? p.labels.now : `${a + Math.floor(t)}s ago`);
  const COLS = "grid-cols-[289px_93px_205px_60px_104px_1fr] pl-[0.6875rem] pr-[0.9375rem]";

  return (
    <AgentFrame
      brand="Northwind"
      activeId="Guardrails"
      nav={[navSection("a", ["Overview", "Agents", "Executions", "Guardrails", "Tools"])]}
      asideWidth={366}
      aside={
        <DetailPanel tab={rule.name} tabIcon={rule.icon}>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-muted [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{rule.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[0.9375rem] font-medium text-fg">{rule.name}</div>
              <div className="text-[0.8125rem] leading-[1.125rem] text-muted">{d.description}</div>
            </div>
            <Switch size="sm" aria-label={rule.name} checked={on[rule.id]} onCheckedChange={(v) => { setOn((o) => ({ ...o, [rule.id]: v })); p.onToggleRule?.(rule.id, v); }} />
          </div>
          <dl className="mt-3 flex flex-col text-[0.875rem]">
            <div className="flex min-h-8 items-center"><dt className="w-[4.875rem] text-muted">{d.when}</dt><dd><code className="rounded-md bg-raised px-2 py-0.5 text-[0.8125rem] text-fg">{d.whenCode}</code></dd></div>
            <div className="flex min-h-8 items-center"><dt className="w-[4.875rem] text-muted">{d.then}</dt><dd className="text-fg">{d.thenText}</dd></div>
            <div className="flex min-h-8 items-center"><dt className="w-[4.875rem] text-muted">{d.agents}</dt><dd className="flex items-center gap-1.5 text-fg"><GlyphTile className="size-5 border-0 bg-transparent"><PixelGlyph pattern={["101", "010", "101"]} color="#2cb59a" size={13} /></GlyphTile>{d.agentName}</dd></div>
            <div className="flex min-h-8 items-center"><dt className="w-[4.875rem] text-muted">{d.caught}</dt><dd className="text-fg">{rule.count + Math.floor((rule.perSecond ?? 0) * t)} <span className="text-[0.8125rem] text-[#909096]">{d.caughtText}</span></dd></div>
          </dl>
          <SegmentedControl
            className="mt-3 h-8 w-full [&_button]:h-full [&_button]:grow [&_button]:basis-0 [&_button]:justify-center [&_button]:text-[0.8125rem]"
            variant="track"
            aria-label={rule.name}
            value={mode}
            onValueChange={setMode}
            options={[{ value: "enforce", label: d.modes.enforce }, { value: "monitor", label: d.modes.monitor }]}
          />
          <div className="mt-3 rounded-lg border border-warning/25 bg-warning-bg px-3 pb-3 pt-2.5">
            <div className="flex items-center gap-1.5 text-[0.8125rem] text-fg">
              <PixelGlyph pattern={["101", "010", "101"]} color="#2cb59a" size={13} />
              {d.approval.agent}
              <span className="text-[#909096]">{age(d.approval.age)}</span>
            </div>
            <p className="mt-2 text-[0.875rem] leading-5 text-warning">
              {d.approval.before}
              <span className="mx-0.5 rounded-[0.25rem] bg-warning/20 px-1 text-warning">{d.approval.amount}</span>
              {d.approval.after}
            </p>
            <div className="mt-2.5 flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={p.onReject}>{d.reject}</Button>
              <Button variant="primary" size="sm" leadingIcon={<Check />} onClick={p.onApprove}>{d.approve}</Button>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <Caption>{d.testTitle}</Caption>
            <button type="button" className="text-[0.8125rem] text-muted hover:text-fg">{d.tryExample}</button>
          </div>
          <textarea aria-label={d.testTitle} placeholder={d.testPlaceholder} rows={2} className="mt-2 block w-full resize-none rounded-lg border border-line bg-sunken px-3 py-2 text-[0.875rem] leading-5 text-fg outline-none placeholder:text-[#909096] focus-visible:border-line-strong" />
          <Caption className="mt-4">{d.latestTitle}</Caption>
          <ul className="mt-2 flex flex-col gap-3">
            {d.latest.map((c) => (
              <li key={c.id} className="grid grid-cols-[auto_1fr_auto] gap-x-2 gap-y-0.5 text-[0.8125rem]">
                <PixelGlyph pattern={["101", "010", "101"]} color="#2cb59a" size={13} className="mt-1" />
                <span className="flex items-center gap-2 text-fg">{c.agent}<span className="text-[#909096]">{age(c.age)}</span></span>
                <span className="text-fg">{c.outcome}</span>
                <span />
                <span className="col-span-2"><CatchLine c={c} /></span>
              </li>
            ))}
          </ul>
        </DetailPanel>
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[3.75rem] shrink-0 items-start justify-between pl-[1.125rem] pr-[0.6875rem] pt-[0.9375rem]">
          <span className="text-[0.875rem] font-medium text-fg">{p.title}</span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[0.875rem] text-muted"><span className="size-1.5 rounded-full bg-success" />{p.labels.live}</span>
            <Button variant="secondary" size="sm" leadingIcon={<Plus />}>{p.labels.newRule}</Button>
          </div>
        </header>
        <div className="px-[2.0625rem]">
          <div className="flex items-center justify-between text-[0.875rem]">
            <span className="text-muted"><span className="text-fg">{fmt(p.checks.value + Math.floor(p.checks.perSecond * t))}</span> {p.checks.suffix}</span>
            <span className="rounded-md bg-warning-bg px-2 text-[0.75rem] leading-[1.375rem] text-warning">{p.needsYou}</span>
          </div>
          <div className="mt-2 flex h-1 gap-px overflow-hidden rounded-full" aria-hidden>
            {p.counters.map((c) => <span key={c.id} style={{ flex: c.share, background: c.color }} />)}
          </div>
          <ul className="mt-3 flex items-center gap-5 text-[0.8125rem] text-muted">
            {p.counters.map((c) => (
              <li key={c.id} className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full" style={{ background: c.color }} />
                {c.label}
                <span className="text-fg">{fmt(c.value + Math.floor((c.perSecond ?? 0) * t))}</span>
              </li>
            ))}
          </ul>
        </div>
        <div role="table" className="mt-5 min-h-0 flex-1 overflow-y-auto px-5">
          <div role="row" className={cn("grid h-9 items-center whitespace-nowrap text-[0.8125rem] text-[#909096]", COLS)}>
            <span role="columnheader">{p.columns.rule}</span>
            <span role="columnheader">{p.columns.agents}</span>
            <span role="columnheader">{p.columns.last60}</span>
            <span role="columnheader" className="text-right">{p.columns.lastHour}</span>
            <span role="columnheader" className="pl-5">{p.columns.action}</span>
            <span />
          </div>
          {p.rules.map((r) => (
            <div
              key={r.id}
              role="row"
              tabIndex={0}
              aria-selected={r.id === sel}
              onClick={() => setSel(r.id)}
              onKeyDown={(e) => { if (e.key === "Enter") setSel(r.id); }}
              className={cn("grid h-[3.6875rem] cursor-pointer items-center rounded-lg border-t border-line/60 transition-colors hover:bg-white/[0.03]", COLS, r.id === sel && "bg-white/[0.04]")}
            >
              <div role="cell" className="flex min-w-0 items-center gap-3 pr-4">
                <span className="text-muted [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{r.icon}</span>
                <div className="min-w-0">
                  <div className="truncate text-[0.875rem] text-fg">{r.name}</div>
                  <div className="truncate text-[0.8125rem] text-muted">{r.description}</div>
                </div>
              </div>
              <div role="cell"><Glyphs agents={r.agents} more={r.moreAgents} /></div>
              <div role="cell" className="relative h-4 w-[11.125rem]">
                {r.dots.map((x, i) => (
                  <span key={i} className="absolute top-1/2 size-[0.375rem] -translate-y-1/2 rounded-full" style={{ left: `${x}%`, background: dotColor[r.action], opacity: 0.9 }} />
                ))}
              </div>
              <div role="cell" className="text-right text-[0.875rem] text-fg">{r.count + Math.floor((r.perSecond ?? 0) * t)}</div>
              <div role="cell" className="pl-5"><span className={cn("inline-flex h-6 items-center rounded-[0.3125rem] px-2 text-[0.8125rem]", chip[r.action])}>{p.actionLabels[r.action]}</span></div>
              <div role="cell" className="flex justify-end pr-1" onClick={(e) => e.stopPropagation()}>
                <Switch size="sm" aria-label={r.name} checked={on[r.id]} onCheckedChange={(v) => { setOn((o) => ({ ...o, [r.id]: v })); p.onToggleRule?.(r.id, v); }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </AgentFrame>
  );
}
