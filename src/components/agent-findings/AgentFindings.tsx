import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type FindingSeverity = "critical" | "warning" | "info";

export interface FindingsAgent {
  /** Stable id, referenced by findings and events. */
  id: string;
  /** Agent name. */
  name: string;
  /** What the agent is doing right now. */
  activity: string;
  /** Brand/model mark shown in the tile. */
  icon?: ReactNode;
  /** Checks completed. */
  done: number;
  /** Checks planned. */
  total: number;
  /** Critical findings raised by this agent. */
  critical?: number;
  /** Warnings raised by this agent. */
  warnings?: number;
}

export interface AgentFinding {
  /** Stable id. */
  id: string;
  /** One-line description of the finding. */
  title: string;
  /** Severity: drives the glyph colour and the counters. */
  severity: FindingSeverity;
  /** Id of the agent that raised it. */
  agentId: string;
  /** Source location, e.g. `Vault.sol:142`. */
  location?: string;
  /** Seconds since the finding was raised (ticks up while `autoPlay` is on). */
  age?: number;
}

export interface FindingsEvent {
  /** Milliseconds after mount at which the event fires. */
  at: number;
  /** Agent the event belongs to. */
  agentId: string;
  /** Number of checks the agent completes with this event. */
  checks?: number;
  /** New activity line for the agent. */
  activity?: string;
  /** Finding raised by the agent; it is prepended to the list and bumps the counters. */
  finding?: Omit<AgentFinding, "agentId" | "age">;
}

/** Every UI text of the panel, so it can be translated. */
export interface AgentFindingsLabels {
  /** Accessible name of the agents list. */
  agents: string;
  /** Default heading of the findings section (when `findingsLabel` is not set). */
  latestFindings: string;
  /** Progress line in the header ("3 of 64 checks"). */
  checks: (done: number, total: number) => string;
  /** Accessible name of the header counters ("1 critical, 2 warnings"). */
  summary: (critical: number, warnings: number) => string;
  /** Header counter word for critical findings. */
  critical: string;
  /** Header counter word for warnings. */
  warnings: (count: number) => string;
  /** Accessible name of an agent's progress bar. */
  agentChecks: (agentName: string) => string;
  /** Accessible name of an agent's critical count. */
  agentCritical: (count: number) => string;
  /** Accessible name of an agent's warning count. */
  agentWarnings: (count: number) => string;
  /** Spoken severity prefix of a finding row. */
  severity: Record<FindingSeverity, string>;
  /** Age of a finding younger than `nowThreshold`. */
  now: string;
  /** Age suffixes: seconds, minutes, hours. */
  ageUnits: { seconds: string; minutes: string; hours: string };
}

export interface AgentFindingsProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onSelect"> {
  /** Panel title. */
  title: ReactNode;
  /** Icon before the title. Defaults to a spark. */
  icon?: ReactNode;
  /** Agents, in display order. */
  agents: FindingsAgent[];
  /** Findings already raised, newest first. */
  findings?: AgentFinding[];
  /** Heading of the findings section (default `labels.latestFindings`). */
  findingsLabel?: string;
  /** Scripted run: checks, activity changes and findings played back over time. */
  events?: FindingsEvent[];
  /** Play `events` and tick finding ages. Off renders the props as a static snapshot. */
  autoPlay?: boolean;
  /** Restart the scripted run this many ms after its last event (0 = play once). */
  loopAfter?: number;
  /** Findings younger than this many seconds read "now". */
  nowThreshold?: number;
  /** Maximum number of findings listed. */
  maxFindings?: number;
  /** Called when a finding row is activated. */
  onFindingSelect?: (finding: AgentFinding) => void;
  /** Agent whose findings are listed (controlled). `null` lists every agent. Clicking an agent row toggles it. */
  selectedAgentId?: string | null;
  /** Initial selected agent when uncontrolled. */
  defaultSelectedAgentId?: string | null;
  /** Called when the selected agent changes. */
  onSelectedAgentChange?: (agentId: string | null) => void;
  /** Override any UI text. */
  labels?: Partial<AgentFindingsLabels>;
}

const tone: Record<FindingSeverity, { text: string; cells: string }> = {
  critical: { text: "text-[#ff8a7a]", cells: "#ff8a7a" },
  warning: { text: "text-[#f5ad5c]", cells: "#f5ad5c" },
  info: { text: "text-[#4a7fc4]", cells: "#3f74bd" },
};

/** 2x2 pixel glyph; `muted` renders it grey. */
function SeverityGlyph({ severity, muted }: { severity: FindingSeverity; muted?: boolean }) {
  const fill = muted ? "#3a3a3d" : tone[severity].cells;
  const o = muted ? [1, 0.75, 0.75, 0.5] : [1, severity === "critical" ? 1 : 0.6, severity === "critical" ? 1 : 0.6, 0.5];
  const cells = [[0, 0], [5, 0], [0, 5], [5, 5]];
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0">
      {cells.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="5" height="5" rx="1" fill={fill} opacity={o[i]} />
      ))}
    </svg>
  );
}

const Spark = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
    <path d="M6 1c.35 2.700 1.800 4.150 4.500 4.500C7.800 5.850 6.350 7.300 6 10 5.650 7.300 4.200 5.850 1.500 5.500 4.200 5.150 5.650 3.700 6 1Z" fill="#4aa3f0" />
    <circle cx="10.600" cy="10.400" r="1.100" fill="#2f6fb5" />
  </svg>
);

const defaultLabels: AgentFindingsLabels = {
  agents: "Agents",
  latestFindings: "Latest findings",
  checks: (done, total) => `${done} of ${total} checks`,
  summary: (critical, warnings) => `${critical} critical, ${warnings} warnings`,
  critical: "critical",
  warnings: (count) => (count === 1 ? "warning" : "warnings"),
  agentChecks: (name) => `${name} checks`,
  agentCritical: (count) => `${count} critical`,
  agentWarnings: (count) => `${count} warnings`,
  severity: { critical: "Critical:", warning: "Warning:", info: "Note:" },
  now: "now",
  ageUnits: { seconds: "s", minutes: "m", hours: "h" },
};

const formatAge = (age: number, nowThreshold: number, t: AgentFindingsLabels) => {
  if (age < nowThreshold) return t.now;
  if (age < 60) return `${Math.floor(age)}${t.ageUnits.seconds}`;
  if (age < 3600) return `${Math.floor(age / 60)}${t.ageUnits.minutes}`;
  return `${Math.floor(age / 3600)}${t.ageUnits.hours}`;
};

/** Number that rolls in whenever its value changes. */
function Roll({ value, className }: { value: number; className?: string }) {
  return (
    <span key={value} className={cn("inline-block animate-[ui-in_0.42s_var(--ease-out-quint)_both] [--in-y:-5px]", className)}>
      {value}
    </span>
  );
}

function Counter({ severity, count, label }: { severity: FindingSeverity; count: number; label: string }) {
  const active = count > 0;
  return (
    <span className={cn("inline-flex items-center gap-1.5 transition-colors duration-300", active ? tone[severity].text : "text-[#5c5c5e]")}>
      <Roll value={count} className="font-medium tabular-nums" />
      <span>{label}</span>
    </span>
  );
}

/**
 * Live verification panel: per-agent check progress with critical/warning counters, and a feed of the
 * latest findings. With `autoPlay`, a scripted list of `events` is played back in real time.
 */
export function AgentFindings({
  title,
  icon,
  agents,
  findings = [],
  findingsLabel: findingsLabelProp,
  events,
  autoPlay = true,
  loopAfter = 0,
  nowThreshold = 6,
  maxFindings = 5,
  onFindingSelect,
  selectedAgentId,
  defaultSelectedAgentId = null,
  onSelectedAgentChange,
  labels: labelOverrides,
  className,
  ...props
}: AgentFindingsProps) {
  const t: AgentFindingsLabels = { ...defaultLabels, ...labelOverrides };
  const findingsLabel = findingsLabelProp ?? t.latestFindings;
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedAgentId,
    defaultValue: defaultSelectedAgentId,
    onChange: onSelectedAgentChange,
  });
  const [elapsed, setElapsed] = useState(0);
  const start = useRef<number | null>(null);

  const lastAt = useMemo(() => (events?.length ? Math.max(...events.map((e) => e.at)) : 0), [events]);

  useEffect(() => {
    if (!autoPlay) {
      setElapsed(0);
      return;
    }
    // Timers (not rAF) so playback also advances in background tabs and under virtual time.
    start.current = Date.now();
    const id = window.setInterval(() => {
      let e = Date.now() - (start.current ?? Date.now());
      if (loopAfter > 0 && e > lastAt + loopAfter) {
        start.current = Date.now();
        e = 0;
      }
      setElapsed(e);
    }, 50);
    return () => window.clearInterval(id);
  }, [autoPlay, loopAfter, lastAt]);

  // Fold the events that have fired so far into the initial props.
  const firedCount = events ? events.filter((e) => e.at <= elapsed).length : 0;
  const state = useMemo(() => {
    const rows = agents.map((a) => ({ ...a, critical: a.critical ?? 0, warnings: a.warnings ?? 0 }));
    const list: (AgentFinding & { raisedAt: number })[] = findings.map((f) => ({ ...f, raisedAt: -(f.age ?? 0) * 1000 }));
    const fired = (events ?? []).filter((e) => e.at <= elapsed).sort((a, b) => a.at - b.at);
    for (const e of fired) {
      const row = rows.find((r) => r.id === e.agentId);
      if (!row) continue;
      if (e.checks) row.done = Math.min(row.total, row.done + e.checks);
      if (e.activity) row.activity = e.activity;
      if (e.finding) {
        if (e.finding.severity === "critical") row.critical += 1;
        if (e.finding.severity === "warning") row.warnings += 1;
        list.unshift({ ...e.finding, agentId: e.agentId, raisedAt: e.at });
      }
    }
    return { rows, list };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agents, findings, events, firedCount]);

  const done = state.rows.reduce((n, r) => n + r.done, 0);
  const total = state.rows.reduce((n, r) => n + r.total, 0);
  const critical = state.rows.reduce((n, r) => n + r.critical, 0);
  const warnings = state.rows.reduce((n, r) => n + r.warnings, 0);

  const listed = state.list.filter((f) => !selected || f.agentId === selected).slice(0, maxFindings);

  return (
    <div
      className={cn("@container w-[40.0625rem] max-w-full overflow-hidden rounded-[10px] bg-surface text-xs leading-5", className)}
      style={{ boxShadow: "0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.4)", ...props.style }}
      {...props}
    >
      <div className="flex h-12 items-center gap-2.5 border-b border-line pl-[1.125rem] pr-[18px] @max-[34rem]:h-auto @max-[34rem]:min-h-12 @max-[34rem]:flex-wrap @max-[34rem]:gap-y-1 @max-[34rem]:py-2">
        <span className="flex size-3.5 items-center justify-center [&_svg]:size-3.5">{icon ?? <Spark />}</span>
        <h3 className="-ml-px text-[0.8125rem] font-medium text-white">{title}</h3>
        <p className="text-[#828284] tabular-nums" aria-live="off">
          {t.checks(done, total)}
        </p>
        <div className="ml-auto flex items-center gap-6">
          <Counter severity="critical" count={critical} label={t.critical} />
          <Counter severity="warning" count={warnings} label={t.warnings(warnings)} />
        </div>
      </div>

      <ul className="pb-1" aria-label={t.agents}>
        {state.rows.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              aria-pressed={selected === a.id}
              onClick={() => setSelected(selected === a.id ? null : a.id)}
              className="flex h-12 w-full items-center pl-[0.5625rem] pr-3 text-left transition-colors hover:bg-white/[0.035] focus-visible:-outline-offset-2"
            >
              <span
                className="flex size-6 shrink-0 items-center justify-center rounded-[6px] bg-[#1c1c1f] [&_svg]:size-3.5"
                style={{ boxShadow: "0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.4)" }}
              >
                {a.icon}
              </span>
              <div className="ml-3 min-w-0 flex-1">
                <p className="truncate text-[0.8125rem] font-medium leading-[1.0625rem] text-[#e8e8e9]">{a.name}</p>
                <p
                  key={a.activity}
                  className="animate-[ui-in_0.36s_var(--ease-out-quint)_both] truncate leading-[1.0625rem] text-[#828284] [--in-y:3px]"
                >
                  {a.activity}
                </p>
              </div>
              <div className="h-1.5 w-32 shrink-0 overflow-hidden rounded-[3px] bg-[#2b2b2e] @max-[34rem]:w-16">
                <div
                  className="h-full rounded-[3px] bg-[#344656] transition-[width] duration-500 ease-out-quint"
                  style={{ width: `${(a.done / Math.max(1, a.total)) * 100}%`, boxShadow: "inset 0 0 0 0.5px color(srgb 0.3098 0.6902 0.9961 / 0.5)" }}
                />
              </div>
              <span className="w-[3.1875rem] shrink-0 text-right tracking-[0.02em] text-[#828284] tabular-nums">
                {a.done}/{a.total}
              </span>
              <span
                className={cn("ml-[1.1875rem] flex w-[1.375rem] shrink-0 items-center gap-1 font-medium tabular-nums", a.critical ? tone.critical.text : "text-[#39393b]")}
              >
                <SeverityGlyph severity="critical" muted={!a.critical} />
                <Roll value={a.critical} />
              </span>
              <span
                className={cn("ml-2.5 flex w-[1.375rem] shrink-0 items-center gap-1 font-medium tabular-nums", a.warnings ? tone.warning.text : "text-[#39393b]")}
              >
                <SeverityGlyph severity="warning" muted={!a.warnings} />
                <Roll value={a.warnings} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="pb-2">
        <h4 className="flex h-10 items-center border-t border-line px-4 text-[0.625rem] font-medium uppercase tracking-[0.05em] text-[#828284]">{findingsLabel}</h4>
        <ul aria-label={findingsLabel}>
          {listed.map((f) => {
            const agent = state.rows.find((r) => r.id === f.agentId);
            const age = (elapsed - f.raisedAt) / 1000;
            return (
              <li key={f.id} className={cn(autoPlay && "animate-[ui-in_0.56s_var(--ease-out-quint)_both] [--in-y:-10px] [--in-blur:2px]")}>
                <button
                  type="button"
                  onClick={() => onFindingSelect?.(f)}
                  className="flex h-10 w-full items-center rounded-lg pl-2.5 pr-3 text-left transition-colors duration-[160ms] hover:bg-white/[0.035] focus-visible:-outline-offset-2"
                >
                  <SeverityGlyph severity={f.severity} />
                  <span className="ml-2.5 truncate text-[0.8125rem] text-fg">
                    <span className="sr-only">{t.severity[f.severity]} </span>
                    {f.title}
                  </span>
                  {agent && <span className="ml-2.5 shrink-0 text-[#828284]">{agent.name}</span>}
                  {f.location && (
                    <>
                      <span aria-hidden className="ml-[5px] mr-1.5 text-[#5c5c5e]">·</span>
                      <span className="shrink-0 font-mono text-[11.5px] text-[#828284]">{f.location}</span>
                    </>
                  )}
                  <span className="ml-auto shrink-0 pl-3 text-[#5c5c5e] tabular-nums">{formatAge(age, nowThreshold, t)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
