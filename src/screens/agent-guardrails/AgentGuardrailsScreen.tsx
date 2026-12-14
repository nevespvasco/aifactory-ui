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
import { Caption, PixelGlyph } from "../_shared/agent-bits";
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
  redact: "bg-white/6 text-subtle",
  block: "bg-[#ff3523]/17 text-[#ff8a7a]",
  ask: "bg-[#ffb224]/14 text-[#ffb84d]",
  warn: "bg-white/6 text-subtle",
  monitor: "text-subtle shadow-[inset_0_0_0_1.7px_rgb(255_255_255/0.14)]",
};
const dotColor: Record<RuleAction, string> = { redact: "rgb(255 255 255 / 0.52)", block: "#ff6b5f", ask: "#ffb224", warn: "rgb(255 255 255 / 0.31)", monitor: "rgb(255 255 255 / 0.31)" };
const tileShadow = "shadow-[0_0_0_0.85px_rgb(255_255_255/0.09),0_1.7px_2.6px_rgb(0_0_0/0.06)]";

function Glyph({ agent, className }: { agent: GuardAgent; className?: string }) {
  return (
    <span className={cn("inline-flex size-[18.8px] shrink-0 items-center justify-center rounded-[5.1px] bg-card", tileShadow, className)}>
      <PixelGlyph pattern={agent.glyph} color={agent.color} size={12.3} />
    </span>
  );
}

function Glyphs({ agents, more }: { agents: GuardAgent[]; more?: number }) {
  return (
    <span className="flex items-center">
      {agents.map((a, i) => <Glyph key={a.id} agent={a} className={i > 0 ? "-ml-[4.3px]" : undefined} />)}
      {more ? <span className="ml-[6.8px] text-[12.18px] tabular-nums text-subtle">+{more}</span> : null}
    </span>
  );
}

function CatchLine({ c }: { c: GuardCatch }) {
  return (
    <span className="text-[13.77px] leading-[18.4px] text-fg">
      {c.before}
      <mark className="rounded-[3.4px] bg-[#ffb224]/24 text-inherit">{c.amount}</mark>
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
  const COLS = "grid-cols-[288.5px_93px_178.3px_84.5px_96.5px_1fr] pl-[10.2px]";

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
          <div className="px-[8.5px] pt-[9.4px]">
            <div className="flex items-start gap-[8.5px]">
              <span className={cn("inline-flex size-[27.3px] shrink-0 items-center justify-center rounded-[7.7px] bg-card text-[#ffb84d] [&_svg]:size-[16.2px] [&_svg]:stroke-[1.5]", tileShadow)}>{rule.icon}</span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[13.77px] font-medium leading-[17px] text-fg">{rule.name}</h2>
                <div className="text-[12.71px] leading-[16.2px] text-subtle">{d.description}</div>
              </div>
              <Switch size="sm" aria-label={rule.name} checked={isOn(rule.id, rule.enabled)} onCheckedChange={(v) => toggle(rule, v)} />
            </div>
            <dl className="mt-[20px] flex flex-col text-[13.77px]">
              <div className="flex h-[29.9px] items-center"><dt className="w-[73.4px] text-subtle">{d.when}</dt><dd><code className="rounded-[5.1px] bg-white/6 px-[6.8px] py-[1px] text-[12.71px] text-fg">{d.whenCode}</code></dd></div>
              <div className="flex h-[29.9px] items-center"><dt className="w-[73.4px] text-subtle">{d.then}</dt><dd className="text-fg">{d.thenText}</dd></div>
              <div className="flex h-[29.9px] items-center"><dt className="w-[73.4px] text-subtle">{d.agents}</dt><dd className="flex items-center gap-[10.2px] text-fg"><PixelGlyph pattern={["111", "101", "110"]} color="#13b3a0" size={12.3} />{d.agentName}</dd></div>
              <div className="flex h-[29.9px] items-center"><dt className="w-[73.4px] text-subtle">{d.caught}</dt><dd className="flex items-baseline gap-[6.8px] text-fg"><span className="tabular-nums">{rule.count + Math.floor((rule.perSecond ?? 0) * t)}</span><small className="text-[12.71px] text-subtle">{d.caughtText}</small></dd></div>
            </dl>
            <SegmentedControl
              className="mt-[18.3px] h-[29.9px] w-full [&_button]:h-full [&_button]:grow [&_button]:basis-0 [&_button]:justify-center [&_button]:text-[13.24px]"
              variant="track"
              aria-label={rule.name}
              value={mode}
              onValueChange={(v) => setMode(v as GuardMode)}
              options={[{ value: "enforce", label: d.modes.enforce }, { value: "monitor", label: d.modes.monitor }]}
            />
            <section className="mt-[23px] h-[125.4px] rounded-[10.2px] bg-[#ffb224]/14 px-[11.9px] pt-[12px] shadow-[inset_0_0_0_0.85px_rgb(255_178_36/0.28)]" aria-label="Needs you">
              <div className="flex items-center gap-[6.8px] text-[12.71px] font-medium text-[#ffb84d]">
                <PixelGlyph pattern={["111", "101", "110"]} color="#13b3a0" size={12.3} />
                {d.approval.agent}
                <small className="text-[10.6px] font-normal text-[#ffb84d]">{age(d.approval.age)}</small>
              </div>
              <p className="mt-[8px] text-[13.77px] leading-[18.4px] text-fg">
                {d.approval.before}
                <mark className="rounded-[3.4px] bg-[#ffb224]/24 text-inherit">{d.approval.amount}</mark>
                {d.approval.after}
              </p>
              <div className="mt-[10px] flex justify-end gap-[8.5px]">
                <Button variant="secondary" size="sm" onClick={() => onReject?.(d.approval.id, d.approval)}>{d.reject}</Button>
                <Button variant="primary" size="sm" leadingIcon={<Check />} onClick={() => onApprove?.(d.approval.id, d.approval)}>{d.approve}</Button>
              </div>
            </section>
            <div className="mt-[25.6px] flex items-center justify-between">
              <Caption>{d.testTitle}</Caption>
              <button type="button" onClick={() => onTryExample?.(rule.id, rule)} className="text-[12.71px] font-medium text-subtle hover:text-fg">{d.tryExample}</button>
            </div>
            <textarea value={test} onChange={(e) => setTest(e.target.value)} aria-label={d.testTitle} placeholder={d.testPlaceholder} rows={2} className="mt-[11px] block h-[59.7px] w-full resize-none rounded-[10.2px] bg-card px-[10.2px] py-[8px] text-[13.77px] leading-[18px] text-fg shadow-[0_0_0_0.85px_rgb(255_255_255/0.09),inset_0_0_0_1.7px_rgb(255_255_255/0.08)] outline-none placeholder:text-subtle focus-visible:ring-1 focus-visible:ring-white/40" />
            <Caption className="mt-[23px]">{d.latestTitle}</Caption>
            <ul className="mt-[11px] flex flex-col gap-[18px]">
              {d.latest.map((c) => (
                <li key={c.id} className="grid grid-cols-[21.3px_1fr_auto] items-center gap-y-[4px] text-[12.71px]">
                  <PixelGlyph pattern={["111", "101", "110"]} color="#13b3a0" size={12.3} />
                  <span className="flex items-baseline gap-[6.8px] text-fg">{c.agent}<small className="text-[10.6px] tabular-nums text-subtle">{age(c.age)}</small></span>
                  <span className="text-[12.18px] font-medium text-[#7dcf9f]">{c.outcome}</span>
                  <span className="col-start-2 col-span-2"><CatchLine c={c} /></span>
                </li>
              ))}
            </ul>
          </div>
        </DetailPanel>
        )
      }
    >
      <div className="flex h-full flex-col">
        <header className="mt-[12px] flex h-[29.9px] shrink-0 items-center justify-between pl-[22.2px] pr-[13.7px] @max-[26rem]/main:h-auto @max-[26rem]/main:flex-wrap @max-[26rem]/main:gap-2 @max-[26rem]/main:pb-2">
          <h1 className="text-[13.77px] font-medium text-fg">{title}</h1>
          <div className="flex items-center gap-[18.8px]">
            <span className="inline-flex items-center gap-[6.8px] text-[13.24px] text-subtle"><span className="size-[6px] rounded-full bg-[#12a150]" />{labels.live}</span>
            <Button variant="secondary" size="sm" leadingIcon={<Plus />} onClick={onNewRule}>{labels.newRule}</Button>
          </div>
        </header>
        <div className="mt-[14px] px-[32.4px] @max-[34rem]/main:px-4">
          <div className="flex h-[30px] items-center justify-between text-[13.77px] @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-y-1">
            <p className="text-subtle"><b className="font-medium tabular-nums text-fg">{fmt(checks.value + Math.floor(checks.perSecond * t))}</b> {checks.suffix}</p>
            <span role="button" className="rounded-[6px] bg-[#ffb224]/14 px-[6.8px] py-[2.5px] text-[12.18px] font-medium text-[#ffb84d]">{needsYou}</span>
          </div>
          <div className="mt-[6.4px] flex h-[6px] gap-[2.56px]" aria-hidden>
            {counters.map((c) => <i key={c.id} className="rounded-[1.7px]" style={{ flex: c.share, background: c.color }} />)}
          </div>
          <ul className="mt-[11.5px] flex h-[17px] items-center gap-[17px] text-[12.71px] text-subtle @max-[34rem]/main:h-auto @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-x-4 @max-[34rem]/main:gap-y-1">
            {counters.map((c) => (
              <li key={c.id} className="flex items-center gap-[6.8px]">
                <i className="size-[6px] rounded-[1.7px]" style={{ background: c.color }} />
                {c.label}
                <span className="tabular-nums text-fg">{fmt(c.value + Math.floor((c.perSecond ?? 0) * t))}</span>
              </li>
            ))}
          </ul>
        </div>
        <div role="table" className="mt-[22.6px] min-h-0 flex-1 overflow-y-auto px-[22.2px] @max-[34rem]/main:px-2">
          <div role="row" className={cn("grid h-[29.9px] items-center whitespace-nowrap text-[12.18px] text-subtle @max-[52rem]/main:hidden", COLS)}>
            <span role="columnheader">{columns.rule}</span>
            <span role="columnheader">{columns.agents}</span>
            <span role="columnheader">{columns.last60}</span>
            <span role="columnheader" className="text-right">{columns.lastHour}</span>
            <span role="columnheader" className="pl-[17px]">{columns.action}</span>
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
              className={cn("mt-[0.5px] grid h-[59.7px] cursor-pointer items-center rounded-[10.2px] transition-colors hover:bg-fill-faint focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 @max-[52rem]/main:flex @max-[52rem]/main:h-auto @max-[52rem]/main:flex-wrap @max-[52rem]/main:gap-x-5 @max-[52rem]/main:gap-y-2 @max-[52rem]/main:py-3", COLS, r.id === sel && "bg-fill-faint")}
            >
              <div role="cell" className="flex min-w-0 items-center gap-[11.1px] pr-4 @max-[52rem]/main:basis-full">
                <span className={cn("inline-flex size-[23px] shrink-0 items-center justify-center rounded-[6px] bg-card text-subtle [&_svg]:size-[13.7px] [&_svg]:stroke-[1.5]", tileShadow, r.action === "block" && "text-[#ff8a7a]", r.action === "ask" && "text-[#ffb84d]")}>{r.icon}</span>
                <div className="min-w-0">
                  <div className="truncate text-[13.77px] font-medium leading-[17px] text-fg">{r.name}</div>
                  <div className="truncate text-[12.71px] leading-[16.2px] text-subtle">{r.description}</div>
                </div>
              </div>
              <div role="cell" data-label={columns.agents} className="@max-[52rem]/main:flex @max-[52rem]/main:items-center @max-[52rem]/main:gap-2 @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]"><Glyphs agents={r.agents} more={r.moreAgents} /></div>
              <div role="cell" data-label={columns.last60} className="relative h-[18.8px] w-[178.3px] rounded-[5.1px] bg-white/2 @max-[52rem]/main:mt-4 @max-[52rem]/main:before:absolute @max-[52rem]/main:before:-top-4 @max-[52rem]/main:before:left-0 @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]">
                {r.dots.map((x, i) => (
                  <i key={i} className="absolute top-1/2 size-[6px] -translate-y-1/2 rounded-full" style={{ left: `calc(${x} * (100% - 12px) / 100 + 6px - 3px)`, background: dotColor[r.action] }} />
                ))}
              </div>
              <div role="cell" data-label={columns.lastHour} className="text-right text-[13.77px] tabular-nums text-fg @max-[52rem]/main:flex @max-[52rem]/main:items-center @max-[52rem]/main:gap-2 @max-[52rem]/main:text-left @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]">{r.count + Math.floor((r.perSecond ?? 0) * t)}</div>
              <div role="cell" data-label={columns.action} className="pl-[17px] @max-[52rem]/main:flex @max-[52rem]/main:items-center @max-[52rem]/main:gap-2 @max-[52rem]/main:pl-0 @max-[52rem]/main:before:text-[0.75rem] @max-[52rem]/main:before:text-[#909096] @max-[52rem]/main:before:content-[attr(data-label)]"><span className={cn("inline-flex h-[18px] items-center rounded-[6px] px-[6.8px] text-[12.18px] font-medium", chip[r.action])}>{actionLabels[r.action]}</span></div>
              <div role="cell" className="flex justify-end pr-[16px] @max-[52rem]/main:ml-auto" onClick={(e) => e.stopPropagation()}>
                <Switch size="sm" aria-label={r.name} checked={isOn(r.id, r.enabled)} onCheckedChange={(v) => toggle(r, v)} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </AgentFrame>
  );
}
