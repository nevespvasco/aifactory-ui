import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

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
  /** Called when a finding row is activated. Rows are only interactive when set. */
  onFindingSelect?: (finding: AgentFinding) => void;
  /** Override any UI text. */
  labels?: Partial<AgentFindingsLabels>;
}

const tone: Record<FindingSeverity, { text: string; cells: string }> = {
  critical: { text: "text-[#f58b7f]", cells: "#f58b7f" },
  warning: { text: "text-[#f5ad5c]", cells: "#f5ad5c" },
  info: { text: "text-[#4a7fc4]", cells: "#3f74bd" },
};

/** 2x2 pixel glyph; `count === 0` renders it muted. */
function SeverityGlyph({ severity, muted }: { severity: FindingSeverity; muted?: boolean }) {
  const fill = muted ? "#3a3a3d" : tone[severity].cells;
  const o = muted ? [1, 0.75, 0.75, 0.5] : [1, severity === "critical" ? 1 : 0.6, severity === "critical" ? 1 : 0.6, 0.5];
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0">
      <rect x="0" y="0" width="4.500" height="4.500" rx="1" fill={fill} opacity={o[0]} className="transition-[fill] duration-300" />
      <rect x="5.500" y="0" width="4.500" height="4.500" rx="1" fill={fill} opacity={o[1]} className="transition-[fill] duration-300" />
      <rect x="0" y="5.500" width="4.500" height="4.500" rx="1" fill={fill} opacity={o[2]} className="transition-[fill] duration-300" />
      <rect x="5.500" y="5.500" width="4.500" height="4.500" rx="1" fill={fill} opacity={o[3]} className="transition-[fill] duration-300" />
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
  now: "now",
  ageUnits: { seconds: "s", minutes: "m", hours: "h" },
};

const formatAge = (age: number, nowThreshold: number, t: AgentFindingsLabels) => {
  if (age < nowThreshold) return t.now;
  if (age < 60) return `${Math.floor(age)}${t.ageUnits.seconds}`;
  if (age < 3600) return `${Math.floor(age / 60)}${t.ageUnits.minutes}`;
  return `${Math.floor(age / 3600)}${t.ageUnits.hours}`;
};

function Counter({ severity, count, label }: { severity: FindingSeverity; count: number; label: string }) {
  const active = count > 0;
  return (
    <span className={cn("inline-flex items-center gap-1.5 transition-colors duration-500", active ? tone[severity].text : "text-subtle")}>
      <span aria-hidden className="size-[0.3125rem] rounded-full bg-current" />
      <span className="tabular-nums">{count}</span>
      <span className="ml-0.5">{label}</span>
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
  labels: labelOverrides,
  className,
  ...props
}: AgentFindingsProps) {
  const t: AgentFindingsLabels = { ...defaultLabels, ...labelOverrides };
  const findingsLabel = findingsLabelProp ?? t.latestFindings;
  const reduce = useReducedMotion();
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

  return (
    <div
      className={cn("@container w-[40.0625rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface text-xs leading-5", className)}
      {...props}
    >
      <div className="flex h-12 items-center gap-2.5 border-b border-line pl-[1.125rem] pr-4 @max-[34rem]:h-auto @max-[34rem]:min-h-12 @max-[34rem]:flex-wrap @max-[34rem]:gap-y-1 @max-[34rem]:py-2">
        <span className="flex size-3.5 items-center justify-center [&_svg]:size-3.5">{icon ?? <Spark />}</span>
        <h3 className="ml-0.5 text-[0.8125rem] font-medium text-fg">{title}</h3>
        <p className="text-muted/80 tabular-nums" aria-live="off">
          {t.checks(done, total)}
        </p>
        <div className="ml-auto flex items-center gap-3" role="status" aria-label={t.summary(critical, warnings)}>
          <Counter severity="critical" count={critical} label={t.critical} />
          <Counter severity="warning" count={warnings} label={t.warnings(warnings)} />
        </div>
      </div>

      <ul className="pb-1" aria-label={t.agents}>
        {state.rows.map((a) => (
          <li key={a.id} className="flex h-12 items-center pl-[0.5625rem] pr-[0.625rem]">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-line bg-sunken shadow-card [&_svg]:size-3.5">
              {a.icon}
            </span>
            <div className="ml-3 min-w-0 flex-1">
              <p className="truncate text-[0.8125rem] font-medium leading-[1.0625rem] text-fg-soft">{a.name}</p>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.p
                  key={a.activity}
                  initial={reduce ? false : { opacity: 0, y: 3, filter: "blur(3px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, y: -3, filter: "blur(3px)" }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="truncate leading-[1.0625rem] text-subtle"
                >
                  {a.activity}
                </motion.p>
              </AnimatePresence>
            </div>
            <div
              role="progressbar"
              aria-label={t.agentChecks(a.name)}
              aria-valuemin={0}
              aria-valuemax={a.total}
              aria-valuenow={a.done}
              className="h-[0.3125rem] w-32 shrink-0 overflow-hidden @max-[34rem]:w-16 rounded-full bg-[#2b2b2e]"
            >
              <div
                className={cn(
                  "h-full rounded-full bg-linear-to-r from-[#2b4668] to-[#4a8ad0] shadow-[inset_0_0_0_0.5px_rgb(120_175_235/0.55)] transition-[width,opacity] duration-500 ease-out-quint",
                  a.done === 0 && "opacity-0",
                )}
                style={{ width: `max(5px, ${(a.done / Math.max(1, a.total)) * 100}%)` }}
              />
            </div>
            <span className="w-[3.1875rem] shrink-0 text-right tracking-[0.02em] text-muted tabular-nums">
              {a.done}/{a.total}
            </span>
            <span
              className={cn("ml-[1.1875rem] flex w-[1.375rem] shrink-0 items-center gap-1 font-medium tabular-nums", a.critical ? tone.critical.text : "font-normal text-faint/70")}
              aria-label={t.agentCritical(a.critical)}
            >
              <SeverityGlyph severity="critical" muted={!a.critical} />
              {a.critical}
            </span>
            <span
              className={cn("ml-2.5 flex w-[1.375rem] shrink-0 items-center gap-1 font-medium tabular-nums", a.warnings ? tone.warning.text : "font-normal text-faint/70")}
              aria-label={t.agentWarnings(a.warnings)}
            >
              <SeverityGlyph severity="warning" muted={!a.warnings} />
              {a.warnings}
            </span>
          </li>
        ))}
      </ul>

      <div className="border-t border-line pb-[0.78125rem]">
        <h4 className="flex h-10 items-center px-4 text-[0.625rem] font-medium uppercase tracking-[0.05em] text-subtle">{findingsLabel}</h4>
        <ul aria-label={findingsLabel}>
          <AnimatePresence initial={false}>
            {state.list.slice(0, maxFindings).map((f) => {
              const agent = state.rows.find((r) => r.id === f.agentId);
              const age = (elapsed - f.raisedAt) / 1000;
              const body = (
                <>
                  <SeverityGlyph severity={f.severity} />
                  <span className="ml-2.5 truncate text-[0.8125rem] text-fg">{f.title}</span>
                  {agent && <span className="ml-2.5 shrink-0 text-subtle">{agent.name}</span>}
                  {f.location && (
                    <>
                      <span aria-hidden className="mx-[0.4375rem] text-faint">·</span>
                      <span className="shrink-0 font-mono text-[0.6875rem] text-subtle">{f.location}</span>
                    </>
                  )}
                  <span className="ml-auto shrink-0 pl-3 text-subtle/80 tabular-nums">{formatAge(age, nowThreshold, t)}</span>
                </>
              );
              const row = "flex h-10 w-full items-center pl-[0.625rem] pr-[0.625rem] text-left";
              return (
                <motion.li
                  key={f.id}
                  initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0, filter: "blur(6px)" }}
                  animate={{ height: 40, opacity: 1, filter: "blur(0px)" }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  {onFindingSelect ? (
                    <button
                      type="button"
                      onClick={() => onFindingSelect(f)}
                      className={cn(row, "transition-colors duration-150 hover:bg-white/[0.035] focus-visible:-outline-offset-2")}
                    >
                      {body}
                    </button>
                  ) : (
                    <div className={row}>{body}</div>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </div>
    </div>
  );
}
