/** Types, default texts and pure helpers of the agent orchestration screen. */
import type { ReactNode } from "react";

export type OrchStatus = "done" | "running" | "failed" | "needs" | "queued";

/** A tool an agent used (or could use): `calls` 0 shows "Not used". */
export interface OrchTool {
  id: string;
  name: string;
  icon: ReactNode;
  calls: number;
}

/** One task of an agent's own work, listed in the panel's Tasks tab. */
export interface OrchTask {
  id: string;
  title: string;
  status: "done" | "running" | "queued";
  /** Tool the task used, shown in the second line. */
  tool?: { name: string; icon: ReactNode };
  /** Result line ("9 confirmed"); running tasks usually show a progress text instead. */
  result?: string;
  tokens?: number;
  /** Seconds the task took; omitted while it runs. */
  seconds?: number;
}

/** Colour family of a context segment. */
export type OrchContextTone = "gray" | "teal" | "violet" | "amber" | "blue" | "rose";

/** One block of an agent's context window (system prompt, tools, memory, a tool result, ...). */
export interface OrchContextSegment {
  id: string;
  label: string;
  /** Kind shown in the hover card: "System prompt", "Tools", "Memory", "Tool result". */
  kind: string;
  tokens: number;
  description?: string;
  tone: OrchContextTone;
  /** Small chips in the hover card (the tools of the "Tools" segment). */
  chips?: { id: string; label: string; icon?: ReactNode }[];
}

export interface OrchContext {
  model: string;
  modelIcon?: ReactNode;
  /** Size of the context window in tokens. */
  window: number;
  segments: OrchContextSegment[];
}

/** What an agent consumed. Branch values are summed from the agent and its sub-agents, so they are not passed. */
export interface OrchUsage {
  input: number;
  output: number;
  cached: number;
  /** Cost of this agent alone, in the app's currency unit. */
  cost: number;
  /** Seconds the agent ran; live agents use `liveSeconds` instead. */
  seconds?: number;
  /** Growth per second while the agent is live (`autoPlay` clock). */
  perSecond?: { tokens?: number; cost?: number };
}

export interface OrchNode {
  /** Also the id of its trace row (`TraceRow.id`) and of its events (`OrchEvent.nodeId`). */
  id: string;
  /** Tag above the card ("RESEARCH"). */
  tag: string;
  name: string;
  icon: ReactNode;
  status: OrchStatus;
  /** One-line task, truncated by the card. */
  task: string;
  /** Small tool glyphs in the footer chip. */
  tools: ReactNode[];
  model: string;
  /** Static cost / time text ("$0.41 · 41s"). Without `cost`, the card shows the branch cost computed from `usage`. */
  cost?: string;
  time?: string;
  /** Seconds run at load for a live card (running, or waiting for you); the card ticks from there. */
  liveSeconds?: number;
  /** Position in native px inside the canvas. */
  x: number;
  y: number;
  /** Parent node id: top-level cards hang off the orchestrator bus, others off their parent's bottom-left port. */
  parent?: string;
  /** Role shown after the model in the panel header ("Research"). */
  role?: string;
  /** Full task for the panel; the card keeps the truncated `task`. */
  taskFull?: string;
  usage?: OrchUsage;
  /** Tools with call counts, for the panel. */
  toolUsage?: OrchTool[];
  tasks?: OrchTask[];
  context?: OrchContext;
  /** Id of the attempt this one retries; that attempt is listed under "Retries". */
  retryOf?: string;
}

/** One call of an agent in the trace: a model call or a tool call. */
export interface TraceCall {
  id: string;
  kind: "model" | "tool";
  name: string;
  /** Muted text after the name ("2.6K tokens", "Plan three research tracks"). */
  detail?: string;
  /** Seconds from run start and duration. */
  start: number;
  duration: number;
  running?: boolean;
}

export interface TraceRow {
  /** Equal to the `OrchNode.id` it traces. */
  id: string;
  name: string;
  icon: ReactNode;
  depth: number;
  /** Seconds from run start and duration. Running rows grow with the clock. */
  start: number;
  duration: number;
  running?: boolean;
  /** Chevron state at load; rows with `calls` can be opened. */
  expanded?: boolean;
  /** The agent's calls, drawn as segments of its bar and listed when the row is open. */
  calls?: TraceCall[];
}

export interface OrchEvent {
  id: string;
  /** Seconds from run start. With `autoPlay`, an event appears once the clock reaches it. */
  at: number;
  /** Agent that raised it (`OrchNode.id`). */
  nodeId: string;
  kind: "tool" | "retry" | "error" | "info";
  icon?: ReactNode;
  text: string;
}

/** The run details under the canvas. Tab ids `trace`, `cost` and `events` pick the built-in views. */
export interface OrchTrace {
  tabs: { id: string; label: string; badge?: number }[];
  /** Column header of the trace ("Agent · Call"). */
  header: string;
  /** Axis ticks (`s` seconds, 7 px per second). Omit it for a one-minute axis that scales with the run. */
  axis?: { s: number; label: string }[];
  /** One row per agent, in tree order. */
  rows: TraceRow[];
  stats: { progress: string; tokens: number; tokensPerSec: number; cost: number; costPerSec: number };
  /** Run time in seconds at load. */
  runSeconds: number;
  /** The Events tab, oldest to newest or in any order. */
  events?: OrchEvent[];
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentOrchestrationLabels {
  /** Pause button. */
  pause: string;
  /** Pause button while the run is paused. */
  resume: string;
  /** Stop button. */
  stop: string;
  /** Zoom-in button. */
  zoomIn: string;
  /** Zoom-out button. */
  zoomOut: string;
  /** Fit-to-screen button. */
  fit: string;
  /** Center button. */
  center: string;
  /** Shown when there are no agents to draw. */
  noAgents: string;
  /** Accessible name of the canvas (pan and zoom with the keyboard: arrows, + - 0). */
  canvas: string;
  /** Accessible name of the agent panel. */
  panel: string;
  /** Close button of the agent panel. */
  closePanel: string;
  /** Panel tabs. */
  overview: string;
  tasks: string;
  context: string;
  /** Stat labels of the panel's Overview. */
  time: string;
  tokens: string;
  cost: string;
  branch: string;
  cached: string;
  /** Section titles of the Overview. */
  tools: string;
  subAgents: string;
  startedBy: string;
  retries: string;
  /** "1 call" / "4 calls". */
  calls: (n: number) => string;
  /** Tool with no calls. */
  notUsed: string;
  /** "Attempt 1". */
  attempt: (n: number) => string;
  /** Title of the Tasks list ("TASKS 1/2" is built from it). */
  tasksTitle: string;
  /** Free part of the context window. */
  free: string;
  /** Line of a context segment hover card: "Tools · 2.8k tokens · 2.2%". */
  segmentLine: (kind: string, tokens: string, percent: string) => string;
  /** "3 tools". */
  toolCount: (n: number) => string;
  /** Bottom tabs list. */
  traceTabs: string;
  /** Collapse / expand button of the bottom panel. */
  collapseTrace: string;
  expandTrace: string;
  /** Row chevron of the trace. */
  expandRow: string;
  collapseRow: string;
  /** Column headers of the Tokens & cost table. */
  agent: string;
  model: string;
  input: string;
  output: string;
  /** Kind chips of the Events tab. */
  eventKinds: Record<OrchEvent["kind"], string>;
  /** Empty states of the bottom tabs. */
  noEvents: string;
}

export const defaultLabels: AgentOrchestrationLabels = {
  pause: "Pause run",
  resume: "Resume run",
  stop: "Stop",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fit: "Fit to screen",
  center: "Center",
  noAgents: "No agents in this run",
  canvas: "Agent canvas",
  panel: "Agent details",
  closePanel: "Close",
  overview: "Overview",
  tasks: "Tasks",
  context: "Context",
  time: "Time",
  tokens: "Tokens",
  cost: "Cost",
  branch: "Branch",
  cached: "Cached",
  tools: "Tools",
  subAgents: "Sub-agents",
  startedBy: "Started by",
  retries: "Retries",
  calls: (n) => (n === 1 ? "1 call" : `${n} calls`),
  notUsed: "Not used",
  attempt: (n) => `Attempt ${n}`,
  tasksTitle: "Tasks",
  free: "Free",
  segmentLine: (kind, tokens, percent) => `${kind} · ${tokens} tokens · ${percent}`,
  toolCount: (n) => (n === 1 ? "1 tool" : `${n} tools`),
  traceTabs: "Run details",
  collapseTrace: "Collapse run details",
  expandTrace: "Expand run details",
  expandRow: "Show calls",
  collapseRow: "Hide calls",
  agent: "Agent",
  model: "Model",
  input: "Input",
  output: "Output",
  eventKinds: { tool: "Tool call", retry: "Retry", error: "Error", info: "Info" },
  noEvents: "No events yet",
};

export const fmtDur = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s` : s < 1 ? `${Math.round(s * 1000)}ms` : `${s < 10 ? s.toFixed(1) : Math.floor(s)}s`);
export const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const defaultFormatCost = (c: number) => `$${c.toFixed(2)}`;
export const defaultFormatTokens = (n: number) => `${(n / 1000).toFixed(1)}K`;

/** Tree and live values of the nodes, derived from the flat list. */
export interface OrchModel {
  byId: Record<string, OrchNode>;
  children: Record<string, string[]>;
  /** Ids in depth-first order from the root, then any node that is not reachable from it. */
  order: string[];
  /** The node and every agent below it. */
  subtree: (id: string) => string[];
  depth: (id: string) => number;
}

export function buildModel(nodes: OrchNode[], rootId: string): OrchModel {
  const byId: Record<string, OrchNode> = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const children: Record<string, string[]> = {};
  for (const n of nodes) if (n.parent && byId[n.parent]) (children[n.parent] ??= []).push(n.id);
  const order: string[] = [];
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id) || !byId[id]) return;
    seen.add(id);
    order.push(id);
    for (const c of children[id] ?? []) walk(c);
  };
  walk(rootId in byId ? rootId : (nodes[0]?.id ?? ""));
  for (const n of nodes) walk(n.id);
  const subtree = (id: string): string[] => {
    const out: string[] = [];
    const go = (x: string) => {
      out.push(x);
      for (const c of children[x] ?? []) go(c);
    };
    if (byId[id]) go(id);
    return out;
  };
  const depth = (id: string) => {
    let d = 0;
    for (let n = byId[id]; n?.parent && byId[n.parent] && d < 50; n = byId[n.parent]) d++;
    return d;
  };
  return { byId, children, order, subtree, depth };
}

/** A node is live while it runs or waits for the user: its time and usage tick with the clock. */
export const isLive = (n: OrchNode) => (n.status === "running" || n.status === "needs") && n.liveSeconds !== undefined;

/** Own cost of a node at clock `t` (seconds since load). */
export function ownCost(n: OrchNode, t: number) {
  if (!n.usage) return 0;
  return n.usage.cost + (isLive(n) ? (n.usage.perSecond?.cost ?? 0) * t : 0);
}

export function ownTokens(n: OrchNode, t: number) {
  if (!n.usage) return { input: 0, output: 0, cached: 0 };
  const grow = isLive(n) ? (n.usage.perSecond?.tokens ?? 0) * t : 0;
  // Live growth is split like the recorded totals: input takes most of it.
  return { input: n.usage.input + grow * 0.85, output: n.usage.output + grow * 0.15, cached: n.usage.cached };
}

/** Seconds an agent has run at clock `t`. */
export function nodeSeconds(n: OrchNode, t: number): number | undefined {
  if (isLive(n)) return n.liveSeconds! + t;
  return n.usage?.seconds;
}
