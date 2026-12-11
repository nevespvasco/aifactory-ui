/**
 * Screen: agent guardrails (Northwind). Live check counters, a rule table (agents, last-60s dots, action chip,
 * enable switch) and a rule detail panel with an approval card, a test box and the latest catches.
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,switch,segmented-control}.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Check, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { SegmentedControl } from "@/components/segmented-control";
import { AgentFrame, DetailPanel, navSection, type AgentShell } from "../_shared/agent-frame";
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

/** Every fixed text of the screen, so it can be translated. */
export interface AgentGuardrailsLabels {
  /** Live indicator in the header. */
  live: string;
  /** New-rule button. */
  newRule: string;
  /** Age of a catch that happens right now. */
  now: string;
  /** Age of a catch, in seconds. */
  ago: (s: number) => string;
  /** Shown instead of the table when there are no rules. */
  empty: string;
  /** Accessible name of the detail tab's close button. */
  closeTab: string;
  /** Accessible name of the detail panel toggle. */
  togglePanel: string;
}

const defaultLabels: AgentGuardrailsLabels = {
  live: "Live",
  newRule: "New rule",
  now: "now",
  ago: (s) => `${s}s ago`,
  empty: "No rules yet",
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
};

/** Whether a rule blocks (enforce) or only logs (monitor). */
export type GuardMode = "enforce" | "monitor";

export interface AgentGuardrailsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  title: string;
  checks: { value: number; perSecond: number; suffix: string };
  needsYou: string;
  counters: GuardCounter[];
  columns: { rule: string; agents: string; last60: string; lastHour: string; action: string };
  rules: GuardRule[];
  actionLabels: Record<RuleAction, string>;
  /** Rule selected at load (use `selected` to control it). Defaults to the first rule. */
  selectedId: string;
  /** Controlled selected rule id; `onSelectRule` reports every choice. */
  selected?: string;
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
  /** Translated texts; English by default. */
  labels?: Partial<AgentGuardrailsLabels>;
  autoPlay?: boolean;
  /** BCP 47 locale used to format the counters. Default "en". */
  locale?: string;
  /** Formats a counter; replaces the `locale` based default. */
  formatNumber?: (n: number) => string;
  /** Enabled state per rule id (controlled). Rules not listed use their `enabled` field. */
  enabledRules?: Record<string, boolean>;
  /** Enabled state at load when uncontrolled. Defaults to each rule's `enabled` (true when omitted). */
  defaultEnabledRules?: Record<string, boolean>;
  /** Called with the next map when a rule is switched on or off. */
  onEnabledRulesChange?: (enabled: Record<string, boolean>) => void;
  /** Enforce / monitor mode of the detail panel (controlled). */
  mode?: GuardMode;
  /** Mode at load when uncontrolled. Default "enforce". */
  defaultMode?: GuardMode;
  /** Called with the mode when the segmented control changes. */
  onModeChange?: (mode: GuardMode) => void;
  /** Text of the test box (controlled). */
  test?: string;
  /** Text of the test box at load when uncontrolled. */
  defaultTest?: string;
  /** Called with the text when the test box changes. */
  onTestChange?: (value: string) => void;
  /** Called with the rule id and the rule when its switch is toggled. */
  onToggleRule?: (id: string, enabled: boolean, rule: GuardRule) => void;
  /** Called with the rule id and the rule when a table row is chosen. */
  onSelectRule?: (id: string, rule: GuardRule) => void;
  /** Called with the catch id and the catch when the pending approval is approved. */
  onApprove?: (id: string, item: GuardCatch) => void;
  /** Called with the catch id and the catch when the pending approval is rejected. */
  onReject?: (id: string, item: GuardCatch) => void;
  /** Called when the "New rule" button is pressed. */
  onNewRule?: () => void;
  /** Called with the selected rule id and rule when "Try an example" is pressed. */
  onTryExample?: (id: string, rule: GuardRule) => void;
  /** Called with the selected rule id and rule when the detail tab's close button is pressed. */
  onCloseDetail?: (id: string, rule: GuardRule) => void;
  /** Called when the detail panel toggle is pressed. */
  onTogglePanel?: () => void;
}

const chip: Record<RuleAction, string> = {
  redact: "bg-raised text-muted",
  block: "bg-[#3a1f26] text-[#f28b9d]",
  ask: "bg-[#3a2c12] text-[#f2b955]",
  warn: "bg-raised text-muted",
  monitor: "bg-raised text-muted",
};
const dotColor: Record<RuleAction, string> = { redact: "#d8d8dc", block: "#f0506e", ask: "#f5a524", warn: "#c9c9cc", monitor: "#9a9a9e" };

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
export function AgentGuardrailsScreen({
  shell, title, checks, needsYou, counters, columns, rules, actionLabels, selectedId, selected, detail, labels: labelsProp, autoPlay, locale, formatNumber, enabledRules, defaultEnabledRules, onEnabledRulesChange, mode: modeProp, defaultMode, onModeChange, test: testProp, defaultTest, onTestChange, onToggleRule, onSelectRule, onApprove, onReject, onNewRule, onTryExample, onCloseDetail, onTogglePanel, ...rest
}: AgentGuardrailsScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const t = useSimClock(autoPlay ?? true, 0, 1.1, 7);
  const [sel, setSel] = useControllableState<string>({ value: selected, defaultValue: selectedId });
  const [on, setOn] = useControllableState<Record<string, boolean>>({
    value: enabledRules,
    defaultValue: defaultEnabledRules ?? Object.fromEntries(rules.map((r) => [r.id, r.enabled ?? true])),
    onChange: onEnabledRulesChange,
  });
  const [mode, setMode] = useControllableState<GuardMode>({ value: modeProp, defaultValue: defaultMode ?? "enforce", onChange: onModeChange });
  const [test, setTest] = useControllableState<string>({ value: testProp, defaultValue: defaultTest ?? "", onChange: onTestChange });
  const rule = rules.find((r) => r.id === sel) ?? rules[0];
  const d = detail;
  const fmt = formatNumber ?? ((n: number) => n.toLocaleString(locale ?? "en"));
  const age = (a: number) => (a + Math.floor(t) <= 0 ? labels.now : labels.ago(a + Math.floor(t)));
  const isOn = (id: string, fallback?: boolean) => on[id] ?? fallback ?? true;
  const toggle = (r: GuardRule, v: boolean) => {
    setOn((o) => ({ ...o, [r.id]: v }));
    onToggleRule?.(r.id, v, r);
  };
  const choose = (r: GuardRule) => {
    setSel(r.id);
    onSelectRule?.(r.id, r);
  };
  const COLS = "grid-cols-[289px_93px_205px_60px_104px_1fr] pl-[0.6875rem] pr-[0.9375rem]";

  return (
    <AgentFrame
      {...rest}
      shell={shell}
      brand="Northwind"
      activeId="Guardrails"
      nav={[navSection("a", ["Overview", "Agents", "Executions", "Guardrails", "Tools"])]}
      asideWidth={366}
      aside={
        rule && (
        <DetailPanel
          tab={rule.name}
          tabIcon={rule.icon}
          onClose={onCloseDetail && (() => onCloseDetail?.(rule.id, rule))}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: labels.closeTab, togglePanel: labels.togglePanel }}
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-muted [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{rule.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[0.9375rem] font-medium text-fg">{rule.name}</div>
              <div className="text-[0.8125rem] leading-[1.125rem] text-muted">{d.description}</div>
            </div>
            <Switch size="sm" aria-label={rule.name} checked={isOn(rule.id, rule.enabled)} onCheckedChange={(v) => toggle(rule, v)} />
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
            onValueChange={(v) => setMode(v as GuardMode)}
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
              <Button variant="secondary" size="sm" onClick={() => onReject?.(d.approval.id, d.approval)}>{d.reject}</Button>
              <Button variant="primary" size="sm" leadingIcon={<Check />} onClick={() => onApprove?.(d.approval.id, d.approval)}>{d.approve}</Button>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <Caption>{d.testTitle}</Caption>
            <button type="button" onClick={() => onTryExample?.(rule.id, rule)} className="text-[0.8125rem] text-muted hover:text-fg">{d.tryExample}</button>
          </div>
          <textarea value={test} onChange={(e) => setTest(e.target.value)} aria-label={d.testTitle} placeholder={d.testPlaceholder} rows={2} className="mt-2 block w-full resize-none rounded-lg border border-line bg-sunken px-3 py-2 text-[0.875rem] leading-5 text-fg outline-none placeholder:text-[#909096] focus-visible:border-line-strong" />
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
        )
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[3.75rem] shrink-0 items-start justify-between pl-[1.125rem] pr-[0.6875rem] pt-[0.9375rem] @max-[26rem]/main:h-auto @max-[26rem]/main:flex-wrap @max-[26rem]/main:gap-2 @max-[26rem]/main:pb-2">
          <span className="text-[0.875rem] font-medium text-fg">{title}</span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[0.875rem] text-muted"><span className="size-1.5 rounded-full bg-success" />{labels.live}</span>
            <Button variant="secondary" size="sm" leadingIcon={<Plus />} onClick={onNewRule}>{labels.newRule}</Button>
          </div>
        </header>
        <div className="px-[2.0625rem] @max-[34rem]/main:px-4">
          <div className="flex items-center justify-between text-[0.875rem] @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-y-1">
            <span className="text-muted"><span className="text-fg">{fmt(checks.value + Math.floor(checks.perSecond * t))}</span> {checks.suffix}</span>
            <span className="rounded-md bg-warning-bg px-2 text-[0.75rem] leading-[1.375rem] text-warning">{needsYou}</span>
          </div>
          <div className="mt-2 flex h-1 gap-px overflow-hidden rounded-full" aria-hidden>
            {counters.map((c) => <span key={c.id} style={{ flex: c.share, background: c.color }} />)}
          </div>
          <ul className="mt-3 flex items-center gap-5 text-[0.8125rem] text-muted @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-x-4 @max-[34rem]/main:gap-y-1">
            {counters.map((c) => (
              <li key={c.id} className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full" style={{ background: c.color }} />
                {c.label}
                <span className="text-fg">{fmt(c.value + Math.floor((c.perSecond ?? 0) * t))}</span>
              </li>
            ))}
          </ul>
        </div>
        <div role="table" className="mt-5 min-h-0 flex-1 overflow-y-auto px-5 @max-[34rem]/main:px-2">
          <div role="row" className={cn("grid h-9 items-center whitespace-nowrap text-[0.8125rem] text-[#909096] @max-[52rem]/main:hidden", COLS)}>
            <span role="columnheader">{columns.rule}</span>
            <span role="columnheader">{columns.agents}</span>
            <span role="columnheader">{columns.last60}</span>
            <span role="columnheader" className="text-right">{columns.lastHour}</span>
            <span role="columnheader" className="pl-5">{columns.action}</span>
            <span />
          </div>
          {rules.length === 0 && <div className="px-3 py-6 text-center text-[0.875rem] text-muted">{labels.empty}</div>}
          {rules.map((r) => (
            <div
              key={r.id}
              role="row"
              tabIndex={0}
              aria-selected={r.id === sel}
              onClick={() => choose(r)}
              onKeyDown={(e) => { if (e.key === "Enter") choose(r); }}
              className={cn("grid h-[3.6875rem] cursor-pointer items-center rounded-lg border-t border-line/60 transition-colors hover:bg-white/[0.03] @max-[52rem]/main:flex @max-[52rem]/main:h-auto @max-[52rem]/main:flex-wrap @max-[52rem]/main:gap-x-5 @max-[52rem]/main:gap-y-2 @max-[52rem]/main:py-3", COLS, r.id === sel && "bg-white/[0.04]")}
            >
              <div role="cell" className="flex min-w-0 items-center gap-3 pr-4 @max-[52rem]/main:basis-full">
                <span className="text-muted [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{r.icon}</span>
                <div className="min-w-0">
                  <div className="truncate text-[0.875rem] text-fg">{r.name}</div>
                  <div className="truncate text-[0.8125rem] text-muted">{r.description}</div>
                </div>
              </div>
              <div role="cell" data-label={columns.agents} className="@max-[52rem]/main:flex @max-[52rem]/main:items-center @max-[52rem]/main:gap-2 @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]"><Glyphs agents={r.agents} more={r.moreAgents} /></div>
              <div role="cell" data-label={columns.last60} className="relative h-4 w-[11.125rem] @max-[52rem]/main:mt-4 @max-[52rem]/main:before:absolute @max-[52rem]/main:before:-top-4 @max-[52rem]/main:before:left-0 @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]">
                {r.dots.map((x, i) => (
                  <span key={i} className="absolute top-1/2 size-[0.375rem] -translate-y-1/2 rounded-full" style={{ left: `${x}%`, background: dotColor[r.action], opacity: 0.9 }} />
                ))}
              </div>
              <div role="cell" data-label={columns.lastHour} className="text-right text-[0.875rem] text-fg @max-[52rem]/main:flex @max-[52rem]/main:items-center @max-[52rem]/main:gap-2 @max-[52rem]/main:text-left @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]">{r.count + Math.floor((r.perSecond ?? 0) * t)}</div>
              <div role="cell" data-label={columns.action} className="pl-5 @max-[52rem]/main:flex @max-[52rem]/main:items-center @max-[52rem]/main:gap-2 @max-[52rem]/main:pl-0 @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]"><span className={cn("inline-flex h-6 items-center rounded-[0.3125rem] px-2 text-[0.8125rem]", chip[r.action])}>{actionLabels[r.action]}</span></div>
              <div role="cell" className="flex justify-end pr-1 @max-[52rem]/main:ml-auto" onClick={(e) => e.stopPropagation()}>
                <Switch size="sm" aria-label={r.name} checked={isOn(r.id, r.enabled)} onCheckedChange={(v) => toggle(r, v)} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </AgentFrame>
  );
}
