import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Popover } from "radix-ui";
import { Check, ChevronDown, CornerDownRight, Folder, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export type CrewAgentStatus = "idle" | "working" | "done";

/** A 3x3 dot pattern, row-major, e.g. `"x.x.x.x.x"`. Any non-`.` character is a lit dot. */
export type CrewGlyphPattern = string;

export interface CrewTool {
  /** Stable key. */
  id: string;
  /** Accessible name of the tool (e.g. "GitHub"). */
  label: string;
  /** Brand mark, rendered at 11px. */
  icon: ReactNode;
}

export interface CrewHandoff {
  /** `id` of the agent that handed the work over. */
  from: string;
  /** Message shown (truncated) in the receiving card's footer. */
  text?: string;
}

export interface CrewAgentState {
  /** Current status; drives the status pill and the avatar twinkle. */
  status?: CrewAgentStatus;
  /** One-line description of what the agent is doing. */
  task?: string;
  /** Tokens used so far. */
  used?: number;
  /** Latest hand-off received. Triggers the connector pulse and card glow when it changes. */
  handoff?: CrewHandoff;
  /** The task the agent was given, shown in the detail panel. */
  brief?: string;
  /** Spend so far, in dollars. Formatted by `formatCost`. */
  cost?: number;
  /** Seconds the agent has been running (or ran). Formatted by `formatDuration`. */
  elapsed?: number;
}

export interface CrewAgent extends CrewAgentState {
  /** Stable id, referenced by steps and hand-offs. */
  id: string;
  /** Display name. */
  name: string;
  /** Model label under the name (omitted on compact sub-agent cards). Also shown in the detail panel. */
  model?: string;
  /** Mark shown before the model in the detail panel, rendered at 12px. */
  modelIcon?: ReactNode;
  /** Accent colour for avatar, bar, connectors and glow. */
  color: string;
  /** Idle avatar glyph (3x3). Defaults to a full grid. */
  glyph?: CrewGlyphPattern;
  /** Context window size in tokens. */
  limit: number;
  /** Tools the agent can use, shown as stacked tiles. */
  tools?: CrewTool[];
  /** Agents this one delegates to. Depth 1 lays out as a row, depth 2 as an indented stack. */
  children?: CrewAgent[];
}

export interface CrewStep {
  /** Milliseconds after start at which the step applies. */
  at: number;
  /** State patches keyed by agent id. */
  updates: Record<string, CrewAgentState>;
}

/** Every UI text of the crew, so it can be translated. Entries with values are functions. */
export interface AgentCrewLabels {
  /** Accessible name of an agent's context bar. */
  contextUsed: string;
  /** Header count of working agents, e.g. "2 working". */
  working: (count: number) => string;
  /** Header count of all agents, e.g. "4 agents". */
  agents: (count: number) => string;
  /** Status pill text while an agent works. */
  statusWorking: string;
  /** Status pill text once an agent is done. */
  statusDone: string;
  /** Status pill text while an agent is idle. */
  statusIdle: string;
  /** Accessible name of the detail panel, e.g. "Coder details". */
  details: (name: string) => string;
  /** Accessible name of the panel's close button. */
  close: string;
  /** Panel stat label while the agent works. */
  running: string;
  /** Panel stat label while the agent is idle or done. */
  time: string;
  /** Panel stat label for the spend. */
  cost: string;
  /** Panel stat label for the tokens used. */
  tokens: string;
  /** Panel action: write to the agent. */
  message: string;
  /** Panel action: pause a working agent. */
  pause: string;
  /** Panel action: stop a working agent. */
  stop: string;
}

export interface AgentCrewProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Run title shown in the header. */
  title: string;
  /** Root (lead) agent with its delegation tree. */
  lead: CrewAgent;
  /** Scripted state changes played over time. */
  steps?: CrewStep[];
  /** Play `steps` on mount. When false the crew renders at `defaultStep`. Ignored while `step` is set. */
  autoPlay?: boolean;
  /** Number of steps applied (controlled). While set, the built-in playback stays off and the app moves the crew along. */
  step?: number;
  /** Number of steps already applied on first render when uncontrolled (0 = initial state). */
  defaultStep?: number;
  /** Restart the script after the last step. */
  loop?: boolean;
  /** Pause after the last step before looping, in ms. */
  loopDelay?: number;
  /** Called with the number of applied steps whenever it changes (playback, loop restart). */
  onStepChange?: (step: number) => void;
  /** Called when the title button is activated. */
  onTitleClick?: () => void;
  /** Called when an agent card is activated. */
  onAgentSelect?: (id: string) => void;
  /**
   * Id of the agent whose detail panel is open (controlled), `null` for none. Pressing a card only opens a panel for agents
   * that carry `brief`, `cost` or `elapsed`, so crews without those fields behave as before.
   */
  openAgent?: string | null;
  /** Agent whose detail panel is open on first render when uncontrolled. */
  defaultOpenAgent?: string | null;
  /** Called with the agent id (or `null`) when a card, the close button, Esc or an outside press changes the open panel. */
  onOpenAgentChange?: (id: string | null) => void;
  /** Panel action: write to the agent. */
  onAgentMessage?: (id: string, agent: CrewAgent) => void;
  /** Panel action: pause a working agent. */
  onAgentPause?: (id: string, agent: CrewAgent) => void;
  /** Panel action: stop a working agent. */
  onAgentStop?: (id: string, agent: CrewAgent) => void;
  /** Context share (0-1) from which the bar and the token count turn amber. Use `Infinity` to turn it off. */
  warnAt?: number;
  /** Disables all cards and the title button. */
  disabled?: boolean;
  /** Formats a token count, e.g. 36000 -> "36k". */
  formatTokens?: (tokens: number) => string;
  /** Currency prefix of the spend. */
  currency?: string;
  /** Locale of the spend number (two decimals). Without it the number is written with a `.` decimal point. */
  locale?: string;
  /** Formats a spend, e.g. 0.41 -> "$0.41"; replaces `currency` and `locale`. */
  formatCost?: (cost: number) => string;
  /** Formats a duration in seconds, e.g. 75 -> "1m 15s". */
  formatDuration?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<AgentCrewLabels>;
}

const W = 208;
const GAP = 36;
const ROW_GAP = 40;
const INDENT = 28;
const STACK_GAP = 10;
const H_FULL = 115;
const H_COMPACT = 83;
const PORT_X = 21;
const R = 6;

const EASE = [0.22, 1, 0.36, 1] as const;

function defaultFormatTokens(n: number) {
  return n < 1000 ? String(n) : `${Math.round(n / 1000)}k`;
}

function defaultFormatDuration(s: number) {
  const t = Math.max(0, Math.round(s));
  if (t < 60) return `${t}s`;
  if (t < 3600) return `${Math.floor(t / 60)}m ${t % 60}s`;
  return `${Math.floor(t / 3600)}h ${Math.floor((t % 3600) / 60)}m`;
}

/** An agent has a detail panel once it carries any of the detail fields. */
function hasDetail(st: CrewAgentState) {
  return st.brief != null || st.cost != null || st.elapsed != null;
}

const WARN_BAR = "#b7a17d";
const WARN_TEXT = "#e9a04a";

const defaultLabels: AgentCrewLabels = {
  contextUsed: "Context used",
  working: (n) => `${n} working`,
  agents: (n) => `${n} agents`,
  statusWorking: "Working",
  statusDone: "Done",
  statusIdle: "Idle",
  details: (name) => `${name} details`,
  close: "Close",
  running: "Running",
  time: "Time",
  cost: "Cost",
  tokens: "Tokens",
  message: "Message",
  pause: "Pause",
  stop: "Stop",
};

interface Placed {
  agent: CrewAgent;
  x: number;
  y: number;
  h: number;
  compact: boolean;
  parent?: string;
}
interface Edge {
  id: string;
  from: string;
  to: string;
  d: string;
  length: number;
  color: string;
  port: [number, number];
}

function layout(lead: CrewAgent) {
  const members = lead.children ?? [];
  const n = Math.max(members.length, 1);
  const rowW = n * W + (n - 1) * GAP;
  const nested = members.some((m) => m.children?.length);
  const placed: Placed[] = [];
  const edges: Edge[] = [];
  const rootX = (rowW - W) / 2;
  placed.push({ agent: lead, x: rootX, y: 0, h: H_FULL, compact: false });
  const rcx = rootX + W / 2;
  const midY = H_FULL + ROW_GAP / 2;
  const rowY = H_FULL + ROW_GAP;
  let height = members.length ? rowY + H_FULL : H_FULL;
  members.forEach((m, i) => {
    const x = i * (W + GAP);
    placed.push({ agent: m, x, y: rowY, h: H_FULL, compact: false, parent: lead.id });
    const cx = x + W / 2;
    let d: string;
    let length: number;
    if (Math.abs(cx - rcx) < 1) {
      d = `M${rcx},${H_FULL + 3} V${rowY}`;
      length = ROW_GAP;
    } else {
      const s = cx < rcx ? -1 : 1;
      d =
        `M${rcx},${H_FULL + 3} V${midY - R} Q${rcx},${midY} ${rcx + s * R},${midY} ` +
        `H${cx - s * R} Q${cx},${midY} ${cx},${midY + R} V${rowY}`;
      length = ROW_GAP + Math.abs(cx - rcx);
    }
    edges.push({ id: `${lead.id}>${m.id}`, from: lead.id, to: m.id, d, length, color: lead.color, port: [rcx, H_FULL] });
    let y = rowY + H_FULL + STACK_GAP;
    const px = x + PORT_X;
    (m.children ?? []).forEach((c) => {
      placed.push({ agent: c, x: x + INDENT, y, h: H_COMPACT, compact: true, parent: m.id });
      const cy = y + 21;
      edges.push({
        id: `${m.id}>${c.id}`,
        from: m.id,
        to: c.id,
        d: `M${px},${rowY + H_FULL + 3} V${cy - R} Q${px},${cy} ${px + R},${cy} H${x + INDENT}`,
        length: cy - rowY - H_FULL + INDENT - PORT_X,
        color: m.color,
        port: [px, rowY + H_FULL],
      });
      height = Math.max(height, y + H_COMPACT);
      y += H_COMPACT + STACK_GAP;
    });
  });
  return { placed, edges, width: rowW + (nested ? INDENT : 0), height };
}

function initialState(lead: CrewAgent) {
  const out: Record<string, CrewAgentState> = {};
  const walk = (a: CrewAgent) => {
    out[a.id] = {
      status: a.status ?? "idle",
      task: a.task,
      used: a.used ?? 0,
      handoff: a.handoff,
      brief: a.brief,
      cost: a.cost,
      elapsed: a.elapsed,
    };
    a.children?.forEach(walk);
  };
  walk(lead);
  return out;
}

function stateAt(lead: CrewAgent, steps: CrewStep[], count: number) {
  const state = initialState(lead);
  steps.slice(0, count).forEach((s) => {
    for (const [id, patch] of Object.entries(s.updates)) state[id] = { ...state[id], ...patch };
  });
  return state;
}

interface Signal {
  key: number;
  edge: Edge;
  reverse: boolean;
  to: string;
  side: "top" | "left" | "bottom";
  color: string;
  duration: number;
}

/** A crew of agents laid out as a delegation tree, with live status, context usage and hand-off pulses. */
export function AgentCrew({
  title,
  lead,
  steps = [],
  autoPlay = true,
  step: stepProp,
  defaultStep = 0,
  loop = false,
  loopDelay = 2400,
  onStepChange,
  onTitleClick,
  onAgentSelect,
  openAgent: openProp,
  defaultOpenAgent = null,
  onOpenAgentChange,
  onAgentMessage,
  onAgentPause,
  onAgentStop,
  warnAt = 0.8,
  disabled,
  formatTokens = defaultFormatTokens,
  // api-audit-ignore format default of the explicit `currency` prop; apps override it with `currency`, `locale` or `formatCost`.
  currency = "$",
  locale,
  formatCost: formatCostProp,
  formatDuration = defaultFormatDuration,
  labels: labelOverrides,
  className,
  style,
  ...rest
}: AgentCrewProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const { placed, edges, width, height } = useMemo(() => layout(lead), [lead]);
  const [step, setStep] = useControllableState({
    value: stepProp,
    defaultValue: Math.min(defaultStep, steps.length),
    onChange: onStepChange,
  });
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openProp,
    defaultValue: defaultOpenAgent,
    onChange: onOpenAgentChange,
  });
  const panelId = useId();
  const anchorRef = useRef<HTMLElement | null>(null);
  const outsideRef = useRef(false);
  const playing = autoPlay && stepProp === undefined;
  const [run, setRun] = useState(0);
  const [signals, setSignals] = useState<Signal[]>([]);
  const signalKey = useRef(0);

  const byId = useMemo(() => Object.fromEntries(placed.map((p) => [p.agent.id, p])), [placed]);

  /** Hand-off pulses of one step: a light travels along the edge between the two agents. */
  const emitSignals = (s: CrewStep): Signal[] => {
    const fresh: Signal[] = [];
    for (const [id, patch] of Object.entries(s.updates)) {
      const from = patch.handoff?.from;
      if (!from) continue;
      const edge = edges.find((e) => (e.from === from && e.to === id) || (e.from === id && e.to === from));
      if (!edge) continue;
      const reverse = edge.to === from;
      fresh.push({
        key: ++signalKey.current,
        edge,
        reverse,
        to: id,
        side: reverse ? "bottom" : byId[id]?.compact ? "left" : "top",
        color: byId[from]?.agent.color ?? edge.color,
        duration: 0.2 + edge.length / 420,
      });
    }
    return fresh;
  };
  const emitRef = useRef(emitSignals);
  emitRef.current = emitSignals;

  // Controlled steps: pulse the hand-offs of every step the app just applied.
  const lastStep = useRef(step);
  useEffect(() => {
    const prev = lastStep.current;
    lastStep.current = step;
    if (playing || step <= prev) return;
    const fresh = steps.slice(prev, step).flatMap((s) => emitRef.current(s));
    if (fresh.length) setSignals((cur) => [...cur.slice(-4), ...fresh]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    if (!playing || steps.length === 0) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (run > 0) {
      setStep(0);
      setSignals([]);
    }
    steps.forEach((s, i) => {
      timers.push(
        setTimeout(() => {
          setStep(i + 1);
          const fresh = emitSignals(s);
          if (fresh.length) setSignals((prev) => [...prev.slice(-4), ...fresh]);
        }, s.at),
      );
    });
    if (loop) {
      const last = steps[steps.length - 1]?.at ?? 0;
      timers.push(setTimeout(() => setRun((r) => r + 1), last + loopDelay));
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, steps, loop, loopDelay, run, edges, byId]);

  const state = useMemo(() => stateAt(lead, steps, step), [lead, steps, step]);
  const working = placed.filter((p) => state[p.agent.id]?.status === "working").length;
  const intro = autoPlay && !reduce;
  const fit = useFitScale<HTMLDivElement>(width + 34);
  const formatCost =
    formatCostProp ??
    ((n: number) => `${currency}${locale ? new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) : n.toFixed(2)}`);
  const openPlaced = openId ? byId[openId] : undefined;
  const openState = openPlaced ? (state[openPlaced.agent.id] ?? {}) : undefined;
  const panelOpen = !!openPlaced && !!openState && hasDetail(openState);

  return (
    <div
      {...rest}
      ref={fit.ref}
      className={cn("flex flex-col gap-5 [&_[data-radix-popper-content-wrapper]]:[zoom:calc(1/var(--fit-zoom,1))]", className)}
      style={{ width: width + 34, ...style, ...fit.style, ...(fit.scale < 1 ? ({ "--fit-zoom": fit.scale } as CSSProperties) : null) }}
    >
      <div className="flex h-5 items-center justify-between">
        <button
          type="button"
          disabled={disabled}
          onClick={onTitleClick}
          className="group -mx-1.5 flex h-7 items-center gap-1.5 rounded-md px-1.5 text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-raised disabled:pointer-events-none disabled:opacity-45"
        >
          <Folder aria-hidden className="size-3.5 text-muted" strokeWidth={1.5} />
          {title}
          <ChevronDown aria-hidden className="size-3.5 text-subtle transition-colors group-hover:text-fg-soft" strokeWidth={1.75} />
        </button>
        <p className="flex gap-2.5 text-xs" aria-live="polite">
          <span className="text-info">{t.working(working)}</span>
          <span className="text-subtle">{t.agents(placed.length)}</span>
        </p>
      </div>

      <div className="relative mx-auto" style={{ width, height }} role="group" aria-label={title}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height} fill="none">
          {edges.map((e) => (
            <motion.path
              key={e.id}
              d={e.d}
              stroke={e.color}
              strokeOpacity={0.5}
              strokeWidth={1.5}
              strokeLinecap="round"
              initial={intro ? { pathLength: 0, opacity: 0 } : false}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.35, ease: "easeOut" }}
            />
          ))}
          {!reduce &&
            signals.map((s) => (
              <motion.path
                key={s.key}
                d={s.edge.d}
                stroke={s.color}
                strokeWidth={2}
                strokeLinecap="round"
                style={{ filter: `drop-shadow(0 0 3px ${s.color})` }}
                initial={{ pathLength: 0.3, pathOffset: s.reverse ? 0.7 : 0, opacity: 0 }}
                animate={{ pathOffset: s.reverse ? 0 : 0.7, opacity: [0, 1, 1, 0] }}
                transition={{ duration: s.duration, ease: "easeInOut" }}
              />
            ))}
        </svg>

        {placed.map((p, i) => {
          const st = state[p.agent.id] ?? {};
          const glow = signals.filter((s) => s.to === p.agent.id).at(-1);
          return (
            <motion.div
              key={p.agent.id}
              className="absolute"
              style={{ left: p.x, top: p.y, width: W, height: p.h, zIndex: panelOpen && openId === p.agent.id ? 20 : undefined }}
              initial={intro ? { opacity: 0, filter: "blur(6px)", y: 6 } : false}
              animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
              transition={{ duration: 0.5, delay: 0.05 + (p.compact ? 0.1 : p.parent ? 0.05 : 0) + i * 0.01, ease: EASE }}
            >
              <AgentCard
                agent={p.agent}
                state={st}
                compact={p.compact}
                fromName={st.handoff ? byId[st.handoff.from]?.agent.name : undefined}
                glow={reduce ? undefined : glow}
                disabled={disabled}
                onSelect={onAgentSelect}
                labels={t}
                formatTokens={formatTokens}
                warnAt={warnAt}
                detail={hasDetail(st)}
                open={panelOpen && openId === p.agent.id}
                panelId={panelId}
                onToggle={() => setOpenId((cur) => (cur === p.agent.id ? null : p.agent.id))}
                anchorRef={anchorRef}
              />
            </motion.div>
          );
        })}

        <Popover.Root
          open={panelOpen}
          modal={false}
          onOpenChange={(o) => {
            if (!o) setOpenId(null);
          }}
        >
          <Popover.Anchor virtualRef={anchorRef} />
          {panelOpen && openPlaced && openState && (
            <Popover.Content
              id={panelId}
              side="top"
              align="start"
              sideOffset={5}
              aria-label={t.details(openPlaced.agent.name)}
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                outsideRef.current = false;
                (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                if (!outsideRef.current) anchorRef.current?.focus({ preventScroll: true });
              }}
              onInteractOutside={(e) => {
                // A card handles its own press (it toggles or switches the open panel).
                if ((e.target as HTMLElement | null)?.closest?.("[data-crew-card]")) e.preventDefault();
                else outsideRef.current = true;
              }}
              style={{ width: W, ...fit.style }}
              className="z-50 origin-[var(--radix-popover-content-transform-origin)] animate-pop-in rounded-xl border border-white/[0.025] bg-[#1c1c1e] p-[0.5625rem] pb-[0.6875rem] text-left shadow-overlay outline-none"
            >
              <DetailPanel
                agent={openPlaced.agent}
                state={openState}
                fromName={openState.handoff ? byId[openState.handoff.from]?.agent.name : undefined}
                labels={t}
                formatTokens={formatTokens}
                formatCost={formatCost}
                formatDuration={formatDuration}
                onMessage={onAgentMessage}
                onPause={onAgentPause}
                onStop={onAgentStop}
              />
            </Popover.Content>
          )}
        </Popover.Root>

        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height} fill="none">
          {edges
            .filter((e, i) => edges.findIndex((o) => o.from === e.from) === i)
            .map((e) => (
              <circle key={e.from} cx={e.port[0]} cy={e.port[1]} r={3} className="fill-canvas" stroke={e.color} strokeOpacity={0.7} strokeWidth={1.5} />
            ))}
        </svg>
      </div>
    </div>
  );
}

function AgentCard({
  agent,
  state,
  compact,
  fromName,
  glow,
  disabled,
  onSelect,
  labels: t,
  formatTokens,
  warnAt,
  detail,
  open,
  panelId,
  onToggle,
  anchorRef,
}: {
  agent: CrewAgent;
  state: CrewAgentState;
  compact: boolean;
  fromName?: string;
  glow?: Signal;
  disabled?: boolean;
  onSelect?: (id: string) => void;
  labels: AgentCrewLabels;
  formatTokens: (tokens: number) => string;
  warnAt: number;
  /** The agent has a detail panel: pressing the card toggles it. */
  detail: boolean;
  open: boolean;
  panelId: string;
  onToggle: () => void;
  anchorRef: { current: HTMLElement | null };
}) {
  const status = state.status ?? "idle";
  const used = state.used ?? 0;
  const pct = Math.min(100, (used / agent.limit) * 100);
  const warn = used / agent.limit >= warnAt;
  const usage = `${formatTokens(used)} / ${formatTokens(agent.limit)}`;
  const origin = glow?.side === "top" ? "50% 0%" : glow?.side === "left" ? "0% 50%" : "50% 100%";

  return (
    <button
      ref={(el) => {
        // Keep the last opened card after the panel closes, so focus can return to it.
        if (open && el) anchorRef.current = el;
      }}
      type="button"
      data-crew-card=""
      disabled={disabled}
      onClick={() => {
        if (detail) onToggle();
        onSelect?.(agent.id);
      }}
      aria-haspopup={detail ? "dialog" : undefined}
      aria-expanded={detail ? open : undefined}
      aria-controls={detail && open ? panelId : undefined}
      className={cn(
        "relative block size-full overflow-hidden rounded-xl border border-white/[0.05] bg-[#1d1d1f] px-2.5 text-left shadow-card",
        "transition-[border-color,background-color] duration-150 ease-out-quint hover:border-line-strong hover:bg-[#212123]",
        "disabled:pointer-events-none disabled:opacity-45",
      )}
    >
      <AnimatePresence>
        {glow && (
          <motion.span
            key={glow.key}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(130% 130% at ${origin}, color-mix(in srgb, ${glow.color} 62%, transparent), transparent 62%)`,
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.85, 0.85, 0] }}
            transition={{ duration: 0.95, delay: glow.duration * 0.85, times: [0, 0.2, 0.55, 1], ease: "easeOut" }}
          />
        )}
      </AnimatePresence>

      <span className={cn("relative flex items-center gap-2", compact ? "h-[2.625rem]" : "h-[2.8125rem] pt-0.5")}>
        <CrewGlyph pattern={agent.glyph} color={agent.color} active={status === "working"} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[0.8125rem] leading-[1.0625rem] font-medium text-fg">{agent.name}</span>
          {!compact && agent.model && <span className="truncate text-[0.6875rem] leading-[0.875rem] text-subtle">{agent.model}</span>}
        </span>
        <StatusPill status={status} compact={compact} labels={t} />
      </span>

      <span className={cn("relative block h-5 truncate text-xs leading-5 text-muted", compact ? "-mt-1.5" : "-mt-px")}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={state.task}
            className="block truncate"
            initial={{ opacity: 0, filter: "blur(3px)", y: 3 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            exit={{ opacity: 0, filter: "blur(3px)", y: -3 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            {state.task}
          </motion.span>
        </AnimatePresence>
      </span>

      <span className="relative mt-[0.1875rem] flex h-4 items-center gap-2">
        <span
          role="progressbar"
          aria-label={t.contextUsed}
          aria-valuemin={0}
          aria-valuemax={agent.limit}
          aria-valuenow={used}
          className="relative h-[0.1875rem] flex-1 overflow-hidden rounded-full bg-white/[0.07]"
        >
          <span
            className="absolute inset-y-0 left-0 min-w-1 rounded-full transition-[width] duration-700 ease-out-quint"
            style={{ width: `${pct}%`, background: warn ? WARN_BAR : agent.color }}
          />
        </span>
        <span className={cn("text-[0.6875rem] tabular-nums", !warn && "text-subtle")} style={warn ? { color: WARN_TEXT } : undefined}>
          {usage}
        </span>
      </span>

      {!compact && (
        <span className="relative mt-[0.4375rem] flex h-4 items-center gap-2.5">
          {agent.tools && agent.tools.length > 0 && (
            <span className="flex shrink-0">
              {agent.tools.map((t, i) => (
                <span
                  key={t.id}
                  title={t.label}
                  className={cn(
                    "grid size-4 place-items-center rounded-[0.3125rem] bg-[#161618] text-fg ring-1 ring-white/[0.06] [&_svg]:size-[0.6875rem]",
                    i > 0 && "-ml-[0.1875rem]",
                  )}
                >
                  {t.icon}
                  <span className="sr-only">{t.label}</span>
                </span>
              ))}
            </span>
          )}
          <AnimatePresence mode="popLayout" initial={false}>
            {state.handoff?.text && (
              <motion.span
                key={`${state.handoff.from}:${state.handoff.text}`}
                className="flex min-w-0 flex-1 items-center gap-1 text-[0.6875rem] leading-4 text-subtle"
                initial={{ opacity: 0, filter: "blur(3px)", x: -4 }}
                animate={{ opacity: 1, filter: "blur(0px)", x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <CornerDownRight aria-hidden className="size-2.5 shrink-0 text-faint" strokeWidth={1.75} />
                <span className="truncate">
                  {fromName && <span className="mr-1 font-medium text-muted">{fromName}</span>}
                  {state.handoff.text}
                </span>
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      )}
    </button>
  );
}

function DetailPanel({
  agent,
  state,
  fromName,
  labels: t,
  formatTokens,
  formatCost,
  formatDuration,
  onMessage,
  onPause,
  onStop,
}: {
  agent: CrewAgent;
  state: CrewAgentState;
  fromName?: string;
  labels: AgentCrewLabels;
  formatTokens: (tokens: number) => string;
  formatCost: (cost: number) => string;
  formatDuration: (seconds: number) => string;
  onMessage?: (id: string, agent: CrewAgent) => void;
  onPause?: (id: string, agent: CrewAgent) => void;
  onStop?: (id: string, agent: CrewAgent) => void;
}) {
  const working = state.status === "working";
  const tools = agent.tools ?? [];
  const handoff = state.handoff;
  const action = "h-[1.625rem] flex-1 rounded-md border border-black/[0.16] text-xs font-medium text-fg transition-colors duration-150 hover:bg-white/[0.04]";
  return (
    <>
      <div className="flex h-[1.0625rem] items-center justify-between">
        <h4 className="m-0 truncate text-[0.8125rem] leading-[1.0625rem] font-medium text-fg">{agent.name}</h4>
        <Popover.Close
          aria-label={t.close}
          className="relative grid size-3.5 shrink-0 place-items-center rounded-sm text-subtle transition-colors duration-150 after:absolute after:-inset-1.5 hover:text-fg"
        >
          <X aria-hidden className="size-3.5" strokeWidth={1.25} />
        </Popover.Close>
      </div>
      {state.brief && <p className="m-0 mt-2 text-xs leading-4 text-muted">{state.brief}</p>}
      {agent.model && (
        <span className="mt-[0.4375rem] inline-flex h-[1.375rem] items-center gap-[0.3125rem] rounded-md bg-[#282829] px-1.5 text-xs text-muted [&_svg]:size-3">
          {agent.modelIcon}
          {agent.model}
        </span>
      )}
      <dl className="m-0 mt-2 grid grid-cols-3 gap-x-2 border-t border-[#2e2e30] pt-2 pb-[0.4375rem]">
        <Stat label={working ? t.running : t.time} value={state.elapsed != null ? formatDuration(state.elapsed) : "–"} />
        <Stat label={t.cost} value={state.cost != null ? formatCost(state.cost) : "–"} />
        <Stat label={t.tokens} value={formatTokens(state.used ?? 0)} />
      </dl>
      {(tools.length > 0 || handoff) && (
        <div className="flex flex-col gap-2 border-t border-[#2e2e30] pt-2">
          {tools.length > 0 && (
            <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
              {tools.map((tool) => (
                <li
                  key={tool.id}
                  className="inline-flex h-[1.375rem] items-center gap-[0.3125rem] rounded-md bg-[#282829] px-1.5 text-xs text-muted [&_svg]:size-3"
                >
                  <span aria-hidden className="grid place-items-center text-fg">
                    {tool.icon}
                  </span>
                  {tool.label}
                </li>
              ))}
            </ul>
          )}
          {handoff && (
            <p className="m-0 flex gap-[0.28rem] text-xs leading-4 text-subtle">
              <CornerDownRight aria-hidden className="mt-0.5 size-3 shrink-0 text-faint" strokeWidth={1.75} />
              <span className="min-w-0 break-words">
                {fromName && <span className="mr-1 font-medium text-muted">{fromName}</span>}
                {handoff.text}
              </span>
            </p>
          )}
        </div>
      )}
      <div className="mt-2.5 flex gap-[0.3125rem]">
        <button type="button" className={action} onClick={() => onMessage?.(agent.id, agent)}>
          {t.message}
        </button>
        {working && (
          <>
            <button type="button" className={action} onClick={() => onPause?.(agent.id, agent)}>
              {t.pause}
            </button>
            <button type="button" className={action} onClick={() => onStop?.(agent.id, agent)}>
              {t.stop}
            </button>
          </>
        )}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.6875rem] leading-[0.875rem] text-subtle">{label}</dt>
      <dd className="m-0 mt-px truncate text-[0.8125rem] leading-[1.0625rem] font-medium text-fg tabular-nums">{value}</dd>
    </div>
  );
}

function StatusPill({ status, compact, labels: t }: { status: CrewAgentStatus; compact: boolean; labels: AgentCrewLabels }) {
  const tone =
    status === "working" ? "bg-info-bg text-info" : status === "done" ? "bg-success-bg text-success" : "bg-raised text-muted";
  const label = status === "working" ? t.statusWorking : status === "done" ? t.statusDone : t.statusIdle;
  return (
    <span
      className={cn(
        "flex h-[1.125rem] shrink-0 items-center justify-center gap-1.5 rounded-[0.3125rem] text-[0.6875rem] transition-colors duration-200",
        compact ? "w-[1.125rem]" : "self-start px-1.5",
        !compact && "mt-[0.5625rem]",
        tone,
      )}
    >
      {status === "working" ? (
        <span aria-hidden className="size-2.5 animate-spin rounded-full border-[1.5px] border-current/35 border-t-current" />
      ) : status === "done" ? (
        <Check aria-hidden className="size-3" strokeWidth={2} />
      ) : (
        <span aria-hidden className="size-1 rounded-full bg-current opacity-80" />
      )}
      {!compact && label}
    </span>
  );
}

/** 12px pixel-dot avatar on a 22px tile. Twinkles through the full grid while `active`. */
function CrewGlyph({ pattern = "xxxxxxxxx", color, active }: { pattern?: CrewGlyphPattern; color: string; active?: boolean }) {
  const cells = pattern.replace(/[\s/]/g, "").padEnd(9, ".").slice(0, 9).split("");
  return (
    <span className="grid size-[1.375rem] shrink-0 place-items-center rounded-md bg-[#19191b] shadow-[0_1px_2px_rgb(0_0_0/0.4),inset_0_0_0_1px_rgb(255_255_255/0.04)]">
      <svg aria-hidden width={12} height={12} viewBox="0 0 12 12">
        {cells.map((c, i) => {
          const on = c !== ".";
          if (!on && !active) return null;
          return (
            <rect
              key={i}
              x={0.5 + (i % 3) * 4.25}
              y={0.5 + Math.floor(i / 3) * 4.25}
              width={2.5}
              height={2.5}
              rx={0.5}
              fill={color}
              className={active ? "animate-pulse-soft" : undefined}
              style={active ? { animationDelay: `${-((i * 7) % 9) * 0.18}s`, animationDuration: "1.3s" } : undefined}
            />
          );
        })}
      </svg>
    </span>
  );
}
