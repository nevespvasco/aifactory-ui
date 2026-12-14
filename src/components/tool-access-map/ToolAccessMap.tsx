import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type ToolStatus = "idle" | "running" | "failed";

export interface ToolAccessTool {
  /** Stable id, referenced by playback events. */
  id: string;
  /** Tool name, e.g. "GitHub". */
  name: string;
  /** Brand glyph (~12px) shown in the icon tile. */
  icon?: ReactNode;
  /** Whether the agent is allowed to use this tool. Tools without access render dimmed with a dotted edge. */
  granted: boolean;
  /** Number of calls the agent made. Granted tools with calls sit on the left ("used"), the rest on the right. */
  calls?: number;
  /** Current call state. `running` and `failed` replace the detail line with a badge. */
  status?: ToolStatus;
  /** Secondary line, e.g. "Last call 520ms". Defaults to "Not used yet" / "No access". */
  detail?: string;
  /** Short context under the name in the calls view, e.g. "acme/web". */
  subtitle?: string;
  /** Calls the agent made, newest data first as shown in the calls view that opens when the card is clicked. */
  history?: ToolCallRecord[];
  /** Column of the card. Defaults to the left for granted tools with calls and to the right for the rest. */
  side?: "left" | "right";
}

export interface ToolCallRecord {
  /** Stable id. */
  id: string;
  /** One line of arguments, shown in the list (monospace). */
  summary: string;
  /** Duration text, e.g. "520ms". */
  duration: string;
  /** When it happened, e.g. "2:20". */
  at: string;
  /** Input sent to the tool. Non-strings are shown as indented JSON. */
  input: unknown;
  /** Output the tool returned. Non-strings are shown as indented JSON. */
  output: unknown;
}

export interface ToolAccessAgent {
  /** Stable id, used by the agent switcher. */
  id: string;
  /** Agent name. */
  name: string;
  /** Agent glyph (~12px). */
  icon?: ReactNode;
  /** Centre node shown while this agent is selected. Falls back to the `agent` prop. */
  focus?: ToolAccessFocus;
  /** Tools of this agent. Falls back to the `tools` prop. */
  tools?: ToolAccessTool[];
}

export interface ToolAccessFocus {
  /** Agent name shown in the centre node. */
  name: string;
  /** Model line under the name, e.g. "GPT-6 Sol". */
  model?: string;
  /** Agent glyph for the centre node. */
  icon?: ReactNode;
  /** Current task description. */
  task?: string;
  /** Status pill label, e.g. "Running". Omit to hide the pill. */
  status?: string;
  /** Shows a spinner in the status pill. */
  busy?: boolean;
  /** Colour of the status pill: `info` (blue, default) or `warning` (orange, e.g. "Needs you"). */
  statusTone?: "info" | "warning";
}

export interface ToolCallEvent {
  /** Tool the call targets. */
  toolId: string;
  /** Start time in ms after mount (or after `autoPlay` turns on). */
  at: number;
  /** How long the call runs, in ms. */
  duration: number;
  /** Detail line after the call completes, e.g. "Last call 10s". */
  detail?: string;
  /** Final status after completion (default `idle`). */
  result?: Exclude<ToolStatus, "running">;
}

/** Every UI text of the map that is not a prop of its own (`title` and the tool/agent data have props). Entries with values are functions. */
export interface ToolAccessMapLabels {
  /** Accessible name of the agent switcher. */
  agent: string;
  /** Accessible name of the panel of the selected agent, e.g. "Tools of Coder". */
  panel: (agentName: string) => string;
  /** Accessible name of the button that leaves the calls view. */
  back: string;
  /** Accessible name of the calls view of a tool, e.g. "Calls to GitHub". */
  callsOf: (toolName: string) => string;
  /** Count in the calls view header, e.g. "2 calls". */
  callCount: (count: number) => ReactNode;
  /** Heading of the input block. */
  input: string;
  /** Heading of the output block. */
  output: string;
  /** Button that edits the selected call's input. */
  editInput: string;
  /** Button that runs the selected call again. */
  replay: string;
  /** Message of a tool without calls. */
  noCalls: (agentName: string) => string;
  /** Accessible name of a tool card. `state` tells why the card looks the way it does. */
  tool: (name: string, state: "blocked" | "running" | "failed" | "used" | "idle", calls: number) => string;
  /** Header badge while calls run, e.g. "2 running". */
  running: (count: number) => ReactNode;
  /** Header count of granted tools, e.g. "4/7 tools". */
  tools: (granted: number, total: number) => ReactNode;
  /** Header count of all calls, e.g. "· 12 calls". */
  calls: (count: number) => ReactNode;
  /** Call count on a tool card, e.g. "3×". */
  toolCalls: (count: number) => ReactNode;
  /** Detail line of a granted tool without calls (when `detail` is not set). */
  notUsed: string;
  /** Detail line of a tool the agent may not use (when `detail` is not set). */
  noAccess: string;
  /** Accessible description of a tool the agent may not use. */
  noAccessDescription: string;
  /** Badge of a tool with a call in flight. */
  statusRunning: string;
  /** Badge of a tool whose last call failed. */
  statusFailed: string;
}

export interface ToolAccessMapProps extends HTMLAttributes<HTMLDivElement> {
  /** Heading text. */
  title?: string;
  /** Agents in the switcher row. */
  agents?: ToolAccessAgent[];
  /** Id of the selected agent (controlled). */
  activeAgentId?: string;
  /** Id of the selected agent when uncontrolled and nothing was picked yet. */
  defaultActiveAgentId?: string;
  /** Called when another agent is picked in the switcher. */
  onAgentChange?: (id: string) => void;
  /** The selected agent's centre node. */
  agent: ToolAccessFocus;
  /** All tools, in display order within each column. */
  tools: ToolAccessTool[];
  /** Scripted tool calls replayed over time (live demo / streamed activity). */
  playback?: ToolCallEvent[];
  /** Starts the playback timeline. */
  autoPlay?: boolean;
  /** Called when a tool card is clicked. Cards are buttons only when this is set. */
  onToolSelect?: (id: string) => void;
  /** Id of the tool whose calls are open (controlled). `null` shows the map. */
  openToolId?: string | null;
  /** Initially open tool when uncontrolled. */
  defaultOpenToolId?: string | null;
  /** Called when a tool's calls are opened or closed. */
  onOpenToolChange?: (id: string | null) => void;
  /** Called by "Edit input" in the calls view. */
  onEditInput?: (toolId: string, call: ToolCallRecord) => void;
  /** Called by "Replay" in the calls view. */
  onReplay?: (toolId: string, call: ToolCallRecord) => void;
  /** Plays the entrance (connectors draw, cards fade in) when the map mounts. */
  entrance?: boolean;
  /** Override any UI text. */
  labels?: Partial<ToolAccessMapLabels>;
}

const defaultLabels: ToolAccessMapLabels = {
  agent: "Agents",
  panel: (name) => `Tools of ${name}`,
  back: "Back to the map",
  callsOf: (name) => `Calls to ${name}`,
  callCount: (n) => <>{n} {n === 1 ? "call" : "calls"}</>,
  input: "Input",
  output: "Output",
  editInput: "Edit input",
  replay: "Replay",
  noCalls: (agent) => `${agent} hasn't called it yet`,
  tool: (name, state, calls) =>
    state === "blocked"
      ? `${name}, no access`
      : `${name}, ${{ running: "running", failed: "failed", used: "used", idle: "not used yet" }[state]}, ${calls} ${calls === 1 ? "call" : "calls"} – open its calls`,
  running: (n) => (
    <>
      {n}
      {/* api-audit-ignore copy default of `labels.running` */}
      <span>running</span>
    </>
  ),
  tools: (granted, total) => (
    <>
      {granted}/{total} tools
    </>
  ),
  calls: (n) => (
    <>
      <span className="absolute right-full w-[6.5px] text-center">·</span>
      {n} {n === 1 ? "call" : "calls"}
    </>
  ),
  toolCalls: (n) => <>{n}×</>,
  notUsed: "Not used yet",
  noAccess: "No access",
  noAccessDescription: "no access",
  statusRunning: "Running",
  statusFailed: "Failed",
};

/* Layout (CSS px), measured from the recording. */
const W = 680;
const CARD_W = 130;
const RIGHT_W = 130;
const CARD_H = 46;
const PITCH = 58;
const PAD = 14;
const L_TRUNK = 185;
const CODER_X = 240;
const CODER_W = 200;
const CODER_H = 87;
const R_TRUNK = 495;
const RIGHT_X = W - RIGHT_W;
const R = 8;
const BLUE = "#1d88dd";
const EASE_GROW = "var(--ease-grow)";

/** Elbow path from (x1,y1) horizontally to trunk x, vertically, then horizontally to x2 at y2. */
function elbow(x1: number, y1: number, tx: number, x2: number, y2: number) {
  const dy = y2 - y1;
  if (Math.abs(dy) < 0.5) return `M${x1} ${y1}H${x2}`;
  const r = Math.min(R, Math.abs(dy) / 2);
  const s = Math.sign(dy);
  const d1 = Math.sign(tx - x1);
  const d2 = Math.sign(x2 - tx);
  return (
    `M${x1} ${y1}H${tx - d1 * r}Q${tx} ${y1} ${tx} ${y1 + s * r}` +
    `V${y2 - s * r}Q${tx} ${y2} ${tx + d2 * r} ${y2}H${x2}`
  );
}

const Spinner = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    className="size-[11px] shrink-0 animate-[spin_0.9s_linear_infinite]"
  >
    <circle cx="12" cy="12" r="9" opacity="0.25" />
    <path d="M21 12a9 9 0 0 0-9-9" />
  </svg>
);

const Tile = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <span className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] bg-card ring-card [&_svg]:size-[10px]", className)}>{children}</span>
);

const tones = {
  info: "bg-[#0077ff]/23 text-[#70b8ff]",
  danger: "bg-[#ff3523]/17 text-[#ff8a7a]",
  warning: "bg-[#fb6a00]/14 text-[#ffb35c]",
};

const HeaderGlyph = () => (
  <svg width="16" height="16" viewBox="0 0 14 14" aria-hidden className="text-subtle">
    <rect x="4.5" y="4.5" width="5" height="5" rx="1.2" fill="currentColor" />
    <circle cx="1.6" cy="7" r="1.2" fill="currentColor" />
    <circle cx="12.4" cy="7" r="1.2" fill="currentColor" />
    <path d="M2.8 7h1.7M9.5 7h1.7M7 1.5v3M7 9.5v3" stroke="currentColor" strokeWidth="1" opacity=".55" />
  </svg>
);

const keyframes =
  "@keyframes ui-tool-access-map-swap{from{opacity:0;transform:translateY(10px)}}@keyframes ui-tool-access-map-draw{from{stroke-dashoffset:-1}to{stroke-dashoffset:0}}";

/**
 * Tool access map: which tools an agent can reach, which it has called, and which are off-limits.
 * Used tools sit left of the agent node, unused and blocked tools on the right.
 */
export function ToolAccessMap({
  title = "Tool access",
  agents,
  activeAgentId: activeAgentIdProp,
  defaultActiveAgentId,
  onAgentChange,
  agent: agentProp,
  tools: toolsProp,
  playback,
  autoPlay = true,
  onToolSelect,
  openToolId: openProp,
  defaultOpenToolId = null,
  onOpenToolChange,
  onEditInput,
  onReplay,
  entrance = false,
  labels: labelOverrides,
  className,
  ...props
}: ToolAccessMapProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const fit = useFitScale<HTMLDivElement>(W);
  const [activeAgentId, setActiveAgentId] = useControllableState<string | undefined>({
    value: activeAgentIdProp,
    defaultValue: defaultActiveAgentId,
    onChange: (id) => {
      if (id !== undefined) onAgentChange?.(id);
    },
  });
  const [openId, setOpenId] = useControllableState<string | null>({ value: openProp, defaultValue: defaultOpenToolId, onChange: onOpenToolChange });
  const [callIdx, setCallIdx] = useState(0);
  const active = agents?.find((a) => a.id === activeAgentId);
  const agent = active?.focus ?? agentProp;
  const baseTools = active?.tools ?? toolsProp;
  const [overrides, setOverrides] = useState<Record<string, Partial<ToolAccessTool>>>({});
  const baseRef = useRef(baseTools);
  baseRef.current = baseTools;

  useEffect(() => {
    setOverrides({});
    if (!autoPlay || !playback?.length || active?.tools) return;
    const timers: number[] = [];
    for (const ev of playback) {
      timers.push(
        window.setTimeout(() => {
          setOverrides((o) => {
            const base = { ...baseRef.current.find((t) => t.id === ev.toolId), ...o[ev.toolId] };
            return { ...o, [ev.toolId]: { ...o[ev.toolId], status: "running", calls: (base.calls ?? 0) + 1 } };
          });
        }, ev.at),
        window.setTimeout(() => {
          setOverrides((o) => ({
            ...o,
            [ev.toolId]: { ...o[ev.toolId], status: ev.result ?? "idle", ...(ev.detail ? { detail: ev.detail } : {}) },
          }));
        }, ev.at + ev.duration),
      );
    }
    return () => timers.forEach(clearTimeout);
  }, [autoPlay, playback, activeAgentId, active?.tools]);

  const runningNow = (baseTools.some((t) => t.status === "running") || Object.values(overrides).some((o) => o.status === "running"));
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!runningNow) { setShown(false); return; }
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [runningNow]);

  const tools = useMemo(() => baseTools.map((t) => ({ ...t, ...overrides[t.id] })), [baseTools, overrides]);
  const isLeft = (t: ToolAccessTool) => (t.side ? t.side === "left" : t.granted && (t.calls ?? 0) > 0);
  const used = tools.filter(isLeft);
  const rest = tools.filter((t) => !isLeft(t));
  const grantedCount = tools.filter((t) => t.granted).length;
  const totalCalls = tools.reduce((n, t) => n + (t.calls ?? 0), 0);
  const running = tools.filter((t) => t.status === "running").length;

  const H = Math.max(used.length, rest.length, 2) * PITCH - (PITCH - CARD_H);
  const cy = H / 2;
  const colTop = (n: number) => (H - (n * PITCH - (PITCH - CARD_H))) / 2;
  const lTop = colTop(used.length);
  const rTop = colTop(rest.length);
  const yL = (i: number) => lTop + i * PITCH + CARD_H / 2;
  const yR = (i: number) => rTop + i * PITCH + CARD_H / 2;
  const coderRight = CODER_X + CODER_W;
  // api-audit-ignore mirror-state `anim` is the animation phase: `entrance` only picks its first value.
  const [anim, setAnim] = useState(entrance);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setAnim(true);
  }, [activeAgentId]);
  const draw = (i: number, n = 0) =>
    anim
      ? {
          pathLength: 1,
          strokeDasharray: 1,
          className: entrance && first.current ? "animate-[ui-fade_0.3s_ease_both,ui-tool-access-map-draw_0.46s_var(--ease-grow)_both]" : "animate-[ui-tool-access-map-draw_0.46s_var(--ease-grow)_both]",
          style: { animationDelay: entrance && first.current ? `0s,${(i + n) * 0.045}s` : `${(i + n) * 0.045}s` },
        }
      : {};
  const openTool = openId ? tools.find((t) => t.id === openId) : undefined;
  const pickState = (t: ToolAccessTool) =>
    !t.granted ? "blocked" : t.status === "running" ? "running" : t.status === "failed" ? "failed" : (t.calls ?? 0) > 0 ? "used" : "idle";

  return (
    <div {...props} className={cn("@container w-[42.5rem] max-w-full text-fg", className)}>
      <style href="ui-tool-access-map" precedence="default">{keyframes}</style>
      <div className="flex h-5 items-center gap-2 pl-0.5 @max-[40rem]:h-auto @max-[40rem]:flex-wrap">
        <HeaderGlyph />
        <h3 className="m-0 text-[13px] font-medium leading-4 text-white">{title}</h3>
        <div className="ml-auto mr-[2.5px] flex items-center gap-[1.375rem] text-[12px] leading-[15px] text-subtle tabular-nums @max-[40rem]:flex-wrap @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1">
          {running > 0 && (
            <span
              aria-live="polite"
              className={cn(
                "mr-[3.5px] inline-flex h-[18px] items-center gap-[3.75px] rounded-[4px] bg-[#0077ff]/23 pl-[3.5px] pr-1.5 text-[11px] font-medium leading-[14px] text-[#70b8ff] [transition:opacity_0.2s_ease,transform_0.2s_var(--ease-grow)]",
                shown ? "opacity-100 [transform:none]" : "opacity-0 [transform:scale(0.96)]",
              )}
            >
              <Spinner />
              {text.running(running)}
            </span>
          )}
          <span>{text.tools(grantedCount, tools.length)}</span>
          <span className="relative ml-[6.5px]">{text.calls(totalCalls)}</span>
        </div>
      </div>

      {agents && agents.length > 0 && (
        <div role="tablist" aria-label={text.agent} className="mt-2.5 flex gap-1.5 pb-1 pl-px pt-px @max-[40rem]:flex-wrap">
          {agents.map((a) => {
            const on = a.id === activeAgentId;
            return (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setActiveAgentId(a.id)}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-[7px] pl-[5px] pr-2.5 text-[12px] font-medium leading-[15px] outline-none [transition:color_0.16s_ease,background-color_0.16s_ease,box-shadow_0.16s_ease]",
                  on ? "bg-card text-fg ring-card" : "bg-white/7 text-fg-soft hover:text-fg",
                )}
              >
                <Tile className={cn("size-[18px] rounded-[5px] [&_svg]:size-[11px]", on ? "text-white" : "text-fg-soft")}>{a.icon}</Tile>
                <span className="[transition:color_0.16s_ease]">{a.name}</span>
              </button>
            );
          })}
        </div>
      )}

      <div role="tabpanel" aria-label={text.panel(agent.name)} ref={fit.ref} className="relative" style={{ height: openTool ? 320 : H + PAD * 2, ...fit.style }}>
        {openTool ? (
          <CallsView
            tool={openTool}
            agentName={agent.name}
            index={callIdx}
            onIndex={setCallIdx}
            onBack={() => setOpenId(null)}
            onEditInput={onEditInput}
            onReplay={onReplay}
            text={text}
          />
        ) : null}
        {openTool ? null : <>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H + PAD * 2} aria-hidden fill="none">
          <g transform={`translate(0 ${PAD})`}>
            {rest.map((t, i) =>
              t.granted ? null : (
                <path
                  key={t.id}
                  className={entrance ? "animate-[ui-fade_0.3s_ease_both]" : undefined}
                  d={elbow(coderRight, cy, R_TRUNK, RIGHT_X, yR(i))}
                  stroke="#58585d"
                  strokeWidth={1.4}
                  strokeDasharray="1.4 3.2"
                  strokeLinecap="round"
                />
              ),
            )}
            {used.map((t, i) =>
              t.granted ? (
                <path key={`${activeAgentId}-${t.id}`} d={elbow(CARD_W, yL(i), L_TRUNK, CODER_X, cy)} stroke={BLUE} strokeWidth={1.6} {...draw(i)} />
              ) : null,
            )}
            {rest.map((t, i) =>
              t.granted ? (
                <path key={`${activeAgentId}-${t.id}`} d={elbow(coderRight, cy, R_TRUNK, RIGHT_X, yR(i))} stroke={BLUE} strokeWidth={1.6} {...draw(i)} />
              ) : null,
            )}
            {used.length > 0 && (
              <circle cx={CODER_X} cy={cy} r={2.6} fill="#1f1f21" stroke={BLUE} strokeWidth={1.4} className={entrance ? "animate-[ui-fade_0.2s_ease_both]" : undefined} />
            )}
            {rest.some((t) => t.granted) && (
              <circle cx={coderRight} cy={cy} r={2.6} fill="#1f1f21" stroke={BLUE} strokeWidth={1.4} className={entrance ? "animate-[ui-fade_0.2s_ease_both]" : undefined} />
            )}
          </g>
        </svg>
        <div className="absolute inset-x-0" style={{ top: PAD, height: H }}>
          {used.map((t, i) => (
            <ToolCard key={t.id} tool={t} state={pickState(t)} x={0} y={yL(i) - CARD_H / 2} w={CARD_W} delay={entrance ? 0.14 + i * 0.045 : undefined} onSelect={(id) => { setOpenId(id); setCallIdx(0); onToolSelect?.(id); }} text={text} />
          ))}
          {rest.map((t, i) => (
            <ToolCard key={t.id} tool={t} state={pickState(t)} x={RIGHT_X} y={yR(i) - CARD_H / 2} w={RIGHT_W} delay={entrance ? 0.14 + i * 0.045 : undefined} onSelect={(id) => { setOpenId(id); setCallIdx(0); onToolSelect?.(id); }} text={text} />
          ))}

          <div
            className="absolute rounded-[10px] bg-card ring-card"
            style={{ left: CODER_X, top: cy - CODER_H / 2, width: CODER_W, height: CODER_H }}
          >
            <div key={active?.id ?? agent.name} className="absolute left-2.5 top-2.5 w-[180px]" style={{ animation: "ui-tool-access-map-swap 0.34s var(--ease-grow) both" }}>
              <Tile className="absolute left-0 top-1 size-[22px] rounded-[6px] [&_svg]:size-[13px]">{agent.icon}</Tile>
              <div className="pl-[30px]">
                <div className="text-[13px] font-medium leading-4 text-white">{agent.name}</div>
                {agent.model && <div className="text-[11px] leading-[14px] text-subtle">{agent.model}</div>}
              </div>
              {agent.status && (
                <span
                  className={cn(
                    "absolute right-0 top-[2.5px] inline-flex h-3.5 items-center gap-[3.5px] rounded-[4px] pr-1.5 text-[11px] font-medium leading-[14px]",
                    agent.busy ? "pl-[3.5px]" : "pl-1.5",
                    tones[agent.statusTone === "warning" ? "warning" : "info"],
                  )}
                >
                  {agent.busy && <Spinner />}
                  {agent.status}
                </span>
              )}
              {agent.task && <p className="m-0 mt-[6.5px] text-[12px] leading-[15.5px] text-fg-soft">{agent.task}</p>}
            </div>
          </div>
        </div>
        </>}
      </div>
    </div>
  );
}

const jsonText = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v, null, 2));

function CallsView({
  tool,
  agentName,
  index,
  onIndex,
  onBack,
  onEditInput,
  onReplay,
  text,
}: {
  tool: ToolAccessTool;
  agentName: string;
  index: number;
  onIndex: (i: number) => void;
  onBack: () => void;
  onEditInput?: (toolId: string, call: ToolCallRecord) => void;
  onReplay?: (toolId: string, call: ToolCallRecord) => void;
  text: ToolAccessMapLabels;
}) {
  const history = tool.history ?? [];
  const call = history[Math.min(index, history.length - 1)];
  const heading = "block text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-subtle";
  const stamp = "text-[11px] font-medium leading-[14px] text-white/28 tabular-nums";
  const pre = "m-0 mt-[7px] whitespace-pre-wrap rounded-[7px] bg-white/4 p-2.5 font-mono text-[11.5px] leading-[1.41] text-fg ring-inset-soft";
  return (
    <section aria-label={text.callsOf(tool.name)} className="absolute inset-x-0 bottom-0 top-2 animate-[ui-fade_0.2s_ease_both] rounded-xl bg-card ring-card">
      <div className="flex h-[34px] animate-[ui-fade_0.22s_ease_0.12s_both] items-center gap-2 px-2.5 pt-2.5">
        <button type="button" aria-label={text.back} onClick={onBack} className="grid size-6 place-items-center rounded-[6px] text-subtle outline-none transition-colors hover:bg-white/8">
          <ChevronLeft className="size-3" />
        </button>
        <Tile>{tool.icon}</Tile>
        <span className="text-[13px] font-medium leading-4 text-white">{tool.name}</span>
        {tool.subtitle && <span className="text-[13px] leading-4 text-subtle">{tool.subtitle}</span>}
        <span className="ml-auto pr-0.5 text-[12px] leading-[15px] text-subtle tabular-nums">{text.callCount(tool.calls ?? history.length)}</span>
      </div>
      {call ? (
        <div className="absolute inset-x-3 bottom-3 top-10 animate-[ui-fade_0.22s_ease_0.12s_both]">
          <div className="absolute left-0.5 top-0.5 flex w-[286px] flex-col gap-0.5">
            {history.map((c, i) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={i === index}
                onClick={() => onIndex(i)}
                className={cn("flex h-[30px] items-center gap-[9px] rounded-[7px] pl-[7px] pr-2 text-left outline-none transition-colors", i === index && "bg-white/7")}
              >
                <ArrowRight className="size-3 shrink-0 text-subtle" />
                <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] leading-[14px] text-fg">{c.summary}</span>
                <span className="text-[11px] leading-[14px] text-subtle tabular-nums">{c.duration}</span>
              </button>
            ))}
          </div>
          <div className="absolute right-0 top-1 w-[354px] animate-[ui-fade_0.18s_ease_both]">
            <div className="flex items-center justify-between">
              <span className={heading}>{text.input}</span>
              <span className={stamp}>{call.at}</span>
            </div>
            <pre className={pre}>{jsonText(call.input)}</pre>
            <div className="mt-[5px] flex items-center justify-between">
              <span className={heading}>{text.output}</span>
              <span className={stamp}>{call.duration}</span>
            </div>
            <pre className={pre}>{jsonText(call.output)}</pre>
          </div>
          <div className="absolute -bottom-0.5 right-0 flex gap-[7px]">
            <button type="button" onClick={() => onEditInput?.(tool.id, call)} className="h-8 rounded-[6px] bg-card px-2.5 text-[13px] font-medium leading-4 text-fg outline-none ring-card">
              {text.editInput}
            </button>
            <button type="button" onClick={() => onReplay?.(tool.id, call)} className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-white/92 pl-2 pr-2.5 text-[13px] font-medium leading-4 text-[#141416] outline-none">
              <Play className="size-3" />
              {text.replay}
            </button>
          </div>
        </div>
      ) : (
        <p className="m-0 grid h-[250px] animate-[ui-fade_0.22s_ease_0.12s_both] place-items-center text-[12px] text-subtle">{text.noCalls(agentName)}</p>
      )}
    </section>
  );
}

function ToolCard({
  tool,
  state,
  x,
  y,
  w,
  delay,
  onSelect,
  text,
}: {
  tool: ToolAccessTool;
  state: "blocked" | "running" | "failed" | "used" | "idle";
  x: number;
  y: number;
  w: number;
  delay?: number;
  onSelect?: (id: string) => void;
  text: ToolAccessMapLabels;
}) {
  const calls = tool.calls ?? 0;
  const idleDetail = tool.detail ?? (tool.granted ? (calls > 0 ? "" : text.notUsed) : text.noAccess);
  return (
    <button
      type="button"
      onClick={() => onSelect?.(tool.id)}
      aria-label={text.tool(tool.name, state, calls)}
      aria-description={tool.granted ? undefined : text.noAccessDescription}
      className={cn(
        "absolute flex flex-col pl-2 pr-2.5 pt-1.5 text-left outline-none",
        "rounded-[9px]",
        "[transition:background-color_0.32s_ease,box-shadow_0.32s_ease]",
        tool.granted
          ? "bg-card ring-card hover:ring-card-strong"
          : "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_0_rgb(0_0_0/0)] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_0_rgb(0_0_0/0)]",
        delay !== undefined && "animate-[ui-fade_0.44s_var(--ease-grow)_both]",
      )}
      style={{ left: x, top: y, width: w, height: CARD_H, ...(delay !== undefined ? { animationDelay: `${delay}s` } : null) }}
    >
      <span className={cn("flex items-center gap-1.5 [transition:opacity_0.32s_ease]", !tool.granted && "opacity-45")}>
        <Tile className={cn("[transition:filter_0.32s_ease]", !tool.granted && "grayscale")}>{tool.icon}</Tile>
        <span className="text-[12px] font-medium leading-[15px] text-fg">{tool.name}</span>
        {calls > 0 && <span className="ml-auto relative top-px text-[11px] font-normal leading-[14px] text-subtle tabular-nums">{text.toolCalls(calls)}</span>}
      </span>
      <span className={cn("mt-1 block whitespace-nowrap pl-[22px] [transition:opacity_0.32s_ease] text-[11px] leading-[14px] text-subtle tabular-nums", !tool.granted && "opacity-45")}>
        {tool.status === "running" ? (
          <span className={cn("relative -top-[1.5px] inline-flex h-[13px] items-center rounded-[4px] px-[5px] text-[10.5px] font-medium leading-[13px]", tones.info)}>{text.statusRunning}</span>
        ) : tool.status === "failed" ? (
          <span className={cn("relative -top-[1.5px] inline-flex h-[13px] items-center rounded-[4px] px-[5px] text-[10.5px] font-medium leading-[13px]", tones.danger)}>{text.statusFailed}</span>
        ) : (
          idleDetail
        )}
      </span>
    </button>
  );
}
