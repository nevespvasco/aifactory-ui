import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
}

export interface ToolAccessAgent {
  /** Stable id, used by the agent switcher. */
  id: string;
  /** Agent name. */
  name: string;
  /** Agent glyph (~12px). */
  icon?: ReactNode;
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
  /** Override any UI text. */
  labels?: Partial<ToolAccessMapLabels>;
}

const defaultLabels: ToolAccessMapLabels = {
  agent: "Agent",
  running: (n) => <>{n} running</>,
  tools: (granted, total) => (
    <>
      {granted}/{total} tools
    </>
  ),
  calls: (n) => <>· {n} calls</>,
  toolCalls: (n) => <>{n}×</>,
  notUsed: "Not used yet",
  noAccess: "No access",
  noAccessDescription: "no access",
  statusRunning: "Running",
  statusFailed: "Failed",
};

/* Layout (CSS px), measured from the recording. */
const W = 675;
const CARD_W = 131;
const RIGHT_W = 130;
const CARD_H = 46;
const PITCH = 58;
const L_TRUNK = 185.5;
const CODER_X = 240.5;
const CODER_W = 200.5;
const CODER_H = 87;
const R_TRUNK = 496;
const RIGHT_X = W - RIGHT_W;
const R = 8;
const BLUE = "#1d88dd";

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

const Spinner = ({ className }: { className?: string }) => (
  <span
    aria-hidden
    className={cn("inline-block size-[0.5625rem] animate-spin rounded-full border-[1.5px] border-current border-r-transparent", className)}
    style={{ animationDuration: "0.9s" }}
  />
);

const Tile = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <span
    className={cn(
      "grid size-[0.9375rem] shrink-0 place-items-center rounded-[0.25rem] bg-[#232325] ring-1 ring-white/[0.04] [&_svg]:size-3",
      className,
    )}
  >
    {children}
  </span>
);

const StatusPill = ({ tone, children }: { tone: "info" | "danger"; children: ReactNode }) => (
  <span
    className={cn(
      "inline-flex h-4 items-center gap-1 rounded-[0.25rem] px-1 text-[0.6875rem] leading-none font-medium",
      tone === "info" ? "bg-[#15365f] text-[#79b8ff]" : "bg-[#4a2423] text-[#f2908a]",
    )}
  >
    {children}
  </span>
);

const HeaderGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="text-subtle">
    <rect x="4.5" y="4.5" width="5" height="5" rx="1.2" fill="currentColor" />
    <circle cx="1.6" cy="7" r="1.2" fill="currentColor" />
    <circle cx="12.4" cy="7" r="1.2" fill="currentColor" />
    <path d="M2.8 7h1.7M9.5 7h1.7M7 1.5v3M7 9.5v3" stroke="currentColor" strokeWidth="1" opacity=".55" />
  </svg>
);

/**
 * Tool access map: which tools an agent can reach, which it has called, and which are off-limits.
 * Used tools sit left of the agent node, unused and blocked tools on the right; running calls pulse
 * along their edge.
 */
export function ToolAccessMap({
  title = "Tool access",
  agents,
  activeAgentId: activeAgentIdProp,
  defaultActiveAgentId,
  onAgentChange,
  agent,
  tools: toolsProp,
  playback,
  autoPlay = true,
  onToolSelect,
  labels: labelOverrides,
  className,
  ...props
}: ToolAccessMapProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(W);
  const [activeAgentId, setActiveAgentId] = useControllableState<string | undefined>({
    value: activeAgentIdProp,
    defaultValue: defaultActiveAgentId,
    onChange: (id) => {
      if (id !== undefined) onAgentChange?.(id);
    },
  });
  const [overrides, setOverrides] = useState<Record<string, Partial<ToolAccessTool>>>({});
  const baseRef = useRef(toolsProp);
  baseRef.current = toolsProp;

  useEffect(() => {
    setOverrides({});
    if (!autoPlay || !playback?.length) return;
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
  }, [autoPlay, playback]);

  const tools = useMemo(
    () => toolsProp.map((t) => ({ ...t, ...overrides[t.id] })),
    [toolsProp, overrides],
  );
  const used = tools.filter((t) => t.granted && (t.calls ?? 0) > 0);
  const rest = tools.filter((t) => !(t.granted && (t.calls ?? 0) > 0));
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

  return (
    <div {...props} className={cn("@container w-[42.1875rem] max-w-full text-fg", className)}>
      <div className="flex h-5 items-center gap-[0.5625rem] @max-[40rem]:h-auto @max-[40rem]:flex-wrap">
        <HeaderGlyph />
        <h3 className="text-[0.8125rem] font-medium">{title}</h3>
        <div className="ml-auto flex items-center gap-[1.375rem] text-[0.75rem] text-muted tabular-nums @max-[40rem]:flex-wrap @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1">
          <AnimatePresence>
            {running > 0 && (
              <motion.span
                key="running"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.2 }}
                className="inline-flex h-[1.125rem] items-center gap-[0.3125rem] rounded-[0.3125rem] bg-[#15365f] px-[0.4375rem] text-[0.6875rem] font-medium text-[#79b8ff]"
                aria-live="polite"
              >
                <Spinner />
                {text.running(running)}
              </motion.span>
            )}
          </AnimatePresence>
          <span>{text.tools(grantedCount, tools.length)}</span>
          <span className="-ml-2.5">{text.calls(totalCalls)}</span>
        </div>
      </div>

      {agents && agents.length > 0 && (
        <ToggleGroup.Root
          type="single"
          value={activeAgentId ?? ""}
          onValueChange={(v) => v && setActiveAgentId(v)}
          aria-label={text.agent}
          className="mt-[0.625rem] flex gap-[0.3125rem] @max-[40rem]:flex-wrap"
        >
          {agents.map((a) => (
            <ToggleGroup.Item
              key={a.id}
              value={a.id}
              className={cn(
                "flex h-7 items-center gap-[0.4375rem] rounded-[0.4375rem] pr-3 pl-[0.3125rem] text-[0.78125rem] transition-colors duration-150",
                "bg-[#2e2e30] text-muted hover:bg-[#363639] hover:text-fg-soft",
                "data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-fg data-[state=on]:ring-1 data-[state=on]:ring-white/[0.06]",
                "disabled:opacity-45",
              )}
            >
              <Tile className="size-[1.125rem] bg-[#232325]">{a.icon}</Tile>
              {a.name}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      )}

      <div ref={fit.ref} className="relative mt-[1.0625rem]" style={{ height: H, ...fit.style }}>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H} aria-hidden fill="none">
          {rest.map((t, i) =>
            t.granted ? null : (
              <path
                key={t.id}
                d={elbow(coderRight, cy, R_TRUNK, RIGHT_X, yR(i))}
                stroke="#58585d"
                strokeWidth={1.4}
                strokeDasharray="1.4 3.2"
                strokeLinecap="round"
              />
            ),
          )}
          {used.map((t, i) => (
            <path key={t.id} d={elbow(CARD_W, yL(i), L_TRUNK, CODER_X, cy)} stroke={BLUE} strokeWidth={1.6} />
          ))}
          {rest.map((t, i) =>
            t.granted ? (
              <path key={t.id} d={elbow(coderRight, cy, R_TRUNK, RIGHT_X, yR(i))} stroke={BLUE} strokeWidth={1.6} />
            ) : null,
          )}
          {!reduce &&
            used.map((t, i) =>
              t.status === "running" ? (
                <motion.path
                  key={`pulse-${t.id}`}
                  d={elbow(CODER_X, cy, L_TRUNK, CARD_W, yL(i))}
                  stroke="#e8f3ff"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="0.1 2"
                  initial={{ strokeDashoffset: 0.1 }}
                  animate={{ strokeDashoffset: [0.1, -1] }}
                  transition={{ duration: 1, ease: "linear", repeat: Infinity, repeatDelay: 0.33, delay: 0.6 }}
                />
              ) : null,
            )}
          {used.length > 0 && <circle cx={CODER_X} cy={cy} r={2.6} fill="#1f1f21" stroke={BLUE} strokeWidth={1.4} />}
          {rest.some((t) => t.granted) && (
            <circle cx={coderRight} cy={cy} r={2.6} fill="#1f1f21" stroke={BLUE} strokeWidth={1.4} />
          )}
        </svg>

        {used.map((t, i) => (
          <ToolCard key={t.id} tool={t} x={0} y={yL(i) - CARD_H / 2} w={CARD_W} onSelect={onToolSelect} text={text} />
        ))}
        {rest.map((t, i) => (
          <ToolCard key={t.id} tool={t} x={RIGHT_X} y={yR(i) - CARD_H / 2} w={RIGHT_W} onSelect={onToolSelect} text={text} />
        ))}

        <div
          className="absolute rounded-xl border border-white/[0.07] bg-[#1c1c1e] px-[0.625rem] pt-[0.6875rem]"
          style={{ left: CODER_X, top: cy - CODER_H / 2, width: CODER_W, height: CODER_H }}
        >
          <div className="flex items-start gap-2">
            <Tile className="mt-[0.1875rem] size-[1.375rem] rounded-md [&_svg]:size-[0.875rem]">{agent.icon}</Tile>
            <div className="min-w-0 flex-1">
              <div className="text-[0.84375rem] leading-[1.1875rem] font-medium">{agent.name}</div>
              {agent.model && <div className="text-[0.71875rem] leading-[0.8125rem] text-subtle">{agent.model}</div>}
            </div>
            {agent.status && (
              <span className="inline-flex h-[1.125rem] items-center gap-[0.3125rem] rounded-[0.3125rem] bg-[#15365f] px-[0.375rem] text-[0.75rem] font-medium text-[#79b8ff]">
                {agent.busy && <Spinner />}
                {agent.status}
              </span>
            )}
          </div>
          {agent.task && <p className="mt-[0.4375rem] text-[0.75rem] leading-[0.9375rem] text-fg-soft">{agent.task}</p>}
        </div>
      </div>
    </div>
  );
}

function ToolCard({
  tool,
  x,
  y,
  w,
  onSelect,
  text,
}: {
  tool: ToolAccessTool;
  x: number;
  y: number;
  w: number;
  onSelect?: (id: string) => void;
  text: ToolAccessMapLabels;
}) {
  const idleDetail = tool.detail ?? (tool.granted ? ((tool.calls ?? 0) > 0 ? "" : text.notUsed) : text.noAccess);
  const Comp = onSelect ? "button" : "div";
  return (
    <Comp
      {...(onSelect ? { type: "button" as const, onClick: () => onSelect(tool.id) } : {})}
      aria-description={tool.granted ? undefined : text.noAccessDescription}
      className={cn(
        "absolute flex flex-col rounded-[0.625rem] border bg-[#1c1c1e] pt-[0.375rem] pr-[0.625rem] pl-[0.5625rem] text-left",
        tool.granted ? "border-white/[0.07]" : "border-white/[0.05] bg-transparent",
        onSelect && "transition-colors duration-150 hover:bg-[#232325]",
      )}
      style={{ left: x, top: y, width: w, height: CARD_H }}
    >
      <div className={cn("flex items-center gap-[0.375rem]", !tool.granted && "opacity-45")}>
        <Tile className={cn(!tool.granted && "bg-transparent ring-0")}>{tool.icon}</Tile>
        <span className="text-[0.75rem] leading-4 font-medium">{tool.name}</span>
        {(tool.calls ?? 0) > 0 && (
          <span className="ml-auto text-[0.6875rem] text-subtle tabular-nums">{text.toolCalls(tool.calls ?? 0)}</span>
        )}
      </div>
      <div className={cn("mt-[0.125rem] pl-[1.375rem] text-[0.6875rem] leading-4 whitespace-nowrap text-subtle", !tool.granted && "opacity-60")}>
        {tool.status === "running" ? (
          <StatusPill tone="info">{text.statusRunning}</StatusPill>
        ) : tool.status === "failed" ? (
          <StatusPill tone="danger">{text.statusFailed}</StatusPill>
        ) : (
          idleDetail
        )}
      </div>
    </Comp>
  );
}
