import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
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
  /** Brand mark, rendered at 10px on the card and 12px in the detail panel. */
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
  /** Accent colour of the avatar and bar in the light theme. Defaults to `color`. */
  colorLight?: string;
  /** Opacity (0-1) of the accent on the avatar dots and the context bar. */
  colorAlpha?: number;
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

export interface CrewProject {
  /** Stable key. */
  id: string;
  /** Project title, shown in the title menu. */
  title: string;
  /** Working agents shown beside the title. The current project shows the crew's live count instead. */
  working?: number;
}

/** What the accessible name of an agent card is made of. */
export interface CrewAgentLabelInfo {
  name: string;
  /** Status text, already translated (`statusWorking`, `statusIdle`, `statusDone`). */
  status: string;
  task?: string;
  /** Context used, 0-100, rounded. */
  percent: number;
  /** Model line shown under the name (full cards only). */
  model?: string;
  /** Visible token usage, e.g. "44k / 200k". */
  usage: string;
  /** Name of the agent that handed work over, shown in the footer (full cards only). */
  from?: string;
  /** Hand-off text shown in the footer (full cards only). */
  handoff?: string;
  /** Compact (nested) cards show no model, status text or footer. */
  compact: boolean;
}

/** Every UI text of the crew, so it can be translated. Entries with values are functions. */
export interface AgentCrewLabels {
  /** Kept for compatibility: the context share is now part of the card's accessible name (`agent`). */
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
  /**
   * Accessible name of an agent card, e.g. "Lead, Claude Opus, Working, Delegating, 44k / 200k, context 22%".
   * Keep the visible words in the order shown (name, model, status, task, usage, hand-off) so the name contains the
   * card's visible text (WCAG 2.5.3).
   */
  agent: (info: CrewAgentLabelInfo) => string;
  /** Announcement once a hand-off reaches its agent, e.g. "Lead handed to Researcher: Find where empty carts crash". */
  handedOff: (from: string, to: string, text?: string) => string;
  /** Accessible name of the project menu. */
  projects: string;
  /** Accessible name of the detail panel, e.g. "Coder – details". */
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
  /** Projects listed in the title menu. Without them the title is a plain button. */
  projects?: CrewProject[];
  /** Id of the current project (controlled). */
  project?: string;
  /** Current project on first render when uncontrolled. */
  defaultProject?: string;
  /** Called with the project id picked in the title menu. */
  onProjectChange?: (id: string) => void;
  /** Whether the project menu is open (controlled). */
  projectsOpen?: boolean;
  /** Project menu open on first render when uncontrolled. */
  defaultProjectsOpen?: boolean;
  /** Called when the title button, a pick, Esc or an outside press opens or closes the project menu. */
  onProjectsOpenChange?: (open: boolean) => void;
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
const R = 7;
/** Inset of the tree's content inside the full-width tree. */
const PAD = 18;

/** Hand-off pulse: travel time, the moment it reaches the card, and the length of the glow it leaves there. */
const PULSE_MS = 728;
const ARRIVE_MS = 608;
const GLOW_MS = 950;
const SIGNAL_MS = 1150;
const TRAIL = 8;
const TRAIL_LEN = 44;


const KEYFRAMES =
  "@keyframes ui-agent-crew-spin{to{transform:rotate(360deg)}}" +
  "@property --ui-agent-crew-got{syntax:'<number>';inherits:true;initial-value:0}" +
  "@keyframes ui-agent-crew-got{0%{--ui-agent-crew-got:0}20%{--ui-agent-crew-got:1}100%{--ui-agent-crew-got:0}}" +
  "@keyframes ui-agent-crew-gf-color{from{transform:translate(0,0) scale(1)}to{transform:translate(-9.3px,-66.85px) scale(1.0725,1.83)}}" +
  "@keyframes ui-agent-crew-gf-light{from{transform:translate(0,0) scale(1)}to{transform:translate(-7.8px,-58.6px) scale(1.032,1.65)}}";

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
  agent: ({ name, model, status, task, usage, from, handoff, percent, compact }) =>
    [name, model, compact ? undefined : status, task, usage, from, handoff, compact ? status : undefined, `context ${percent}%`]
      .filter(Boolean)
      .join(", "),
  handedOff: (from, to, text) => `${from} handed to ${to}${text ? `: ${text}` : ""}`,
  projects: "Projects",
  details: (name) => `${name} – details`,
  close: "Close",
  running: "Running",
  time: "Time",
  cost: "Cost",
  tokens: "Tokens",
  message: "Message",
  pause: "Pause",
  stop: "Stop",
};

function tint(color: string, alpha = 0.85) {
  return alpha >= 1 ? color : `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`;
}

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

const arc = (x: number, y: number, clockwise: boolean) => `A${R},${R} 0 0 ${clockwise ? 1 : 0} ${x},${y}`;

function layout(lead: CrewAgent) {
  const members = lead.children ?? [];
  const n = Math.max(members.length, 1);
  const rowW = n * W + (n - 1) * GAP;
  const nested = members.some((m) => m.children?.length);
  const placed: Placed[] = [];
  const edges: Edge[] = [];
  const rootX = PAD + (rowW - W) / 2;
  placed.push({ agent: lead, x: rootX, y: 0, h: H_FULL, compact: false });
  const rcx = rootX + W / 2;
  const midY = H_FULL + ROW_GAP / 2;
  const rowY = H_FULL + ROW_GAP;
  let height = members.length ? rowY + H_FULL : H_FULL;
  members.forEach((m, i) => {
    const x = PAD + i * (W + GAP);
    placed.push({ agent: m, x, y: rowY, h: H_FULL, compact: false, parent: lead.id });
    const cx = x + W / 2;
    let d: string;
    let length: number;
    if (Math.abs(cx - rcx) < 1) {
      d = `M${rcx},${H_FULL} V${rowY}`;
      length = ROW_GAP;
    } else {
      const s = cx < rcx ? -1 : 1;
      d = `M${rcx},${H_FULL} V${midY - R} ${arc(rcx + s * R, midY, s < 0)} H${cx - s * R} ${arc(cx, midY + R, s > 0)} V${rowY}`;
      length = ROW_GAP - 4 * R + Math.abs(cx - rcx) + Math.PI * R;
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
        d: `M${px},${rowY + H_FULL} V${cy - R} ${arc(px + R, cy, false)} H${x + INDENT}`,
        length: cy - R - rowY - H_FULL + (Math.PI * R) / 2 + Math.max(0, INDENT - PORT_X - R),
        color: m.color,
        port: [px, rowY + H_FULL],
      });
      height = Math.max(height, y + H_COMPACT);
      y += H_COMPACT + STACK_GAP;
    });
  });
  return { placed, edges, members, nested, width: rowW + (nested ? INDENT : 0) + 2 * PAD, height };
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

type GlowSide = "top" | "left" | "bottom";

interface Signal {
  key: number;
  edge: Edge;
  reverse: boolean;
  color: string;
}

interface Glow {
  key: number;
  to: string;
  side: GlowSide;
  color: string;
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
  projects,
  project: projectProp,
  defaultProject,
  onProjectChange,
  projectsOpen: projectsOpenProp,
  defaultProjectsOpen = false,
  onProjectsOpenChange,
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
  const tRef = useRef(t);
  tRef.current = t;
  const reduce = !!useReducedMotion();
  const { placed, edges, members, nested, width, height } = useMemo(() => layout(lead), [lead]);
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
  const [projectId, setProjectId] = useControllableState<string | undefined>({
    value: projectProp,
    defaultValue: defaultProject ?? projects?.[0]?.id,
    onChange: (id) => id != null && onProjectChange?.(id),
  });
  const [menuOpen, setMenuOpen] = useControllableState({
    value: projectsOpenProp,
    defaultValue: defaultProjectsOpen,
    onChange: onProjectsOpenChange,
  });
  const hasProjects = !!projects?.length;
  const panelId = useId();
  const groupId = useId();
  const cardPrefix = useId();
  const cardId = (agentId: string) => `${cardPrefix}-${agentId}`;
  const anchorRef = useRef<HTMLElement | null>(null);
  const outsideRef = useRef(false);
  const titleRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const menuOutsideRef = useRef(false);
  const playing = autoPlay && stepProp === undefined;
  const [run, setRun] = useState(0);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [glows, setGlows] = useState<Glow[]>([]);
  const [held, setHeld] = useState<Record<string, CrewHandoff | undefined>>({});
  const [announce, setAnnounce] = useState("");
  const signalKey = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const set = timers.current;
    return () => set.forEach(clearTimeout);
  }, []);
  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };

  const byId = useMemo(() => Object.fromEntries(placed.map((p) => [p.agent.id, p])), [placed]);

  /** Hand-offs of one step: a light travels along the edge, and the card shows the hand-off once it arrives. */
  const emitSignals = (s: CrewStep, before: Record<string, CrewAgentState>) => {
    for (const [id, patch] of Object.entries(s.updates)) {
      const from = patch.handoff?.from;
      if (!from) continue;
      const key = ++signalKey.current;
      const edge = edges.find((e) => (e.from === from && e.to === id) || (e.from === id && e.to === from));
      const reverse = edge?.to === from;
      const color = byId[from]?.agent.color ?? edge?.color ?? "currentColor";
      const side: GlowSide = reverse ? "bottom" : byId[id]?.compact ? "left" : "top";
      setHeld((h) => (id in h ? h : { ...h, [id]: before[id]?.handoff }));
      if (edge && !reduce) {
        setSignals((cur) => [...cur.slice(-6), { key, edge, reverse, color }]);
        later(() => setSignals((cur) => cur.filter((x) => x.key !== key)), SIGNAL_MS);
      }
      later(
        () => {
          setHeld((h) => {
            const next = { ...h };
            delete next[id];
            return next;
          });
          if (!reduce) {
            setGlows((g) => [...g.filter((x) => x.to !== id), { key, to: id, side, color }]);
            later(() => setGlows((g) => g.filter((x) => x.key !== key)), GLOW_MS);
          }
          const name = (agentId: string) => byId[agentId]?.agent.name ?? agentId;
          setAnnounce(tRef.current.handedOff(name(from), name(id), patch.handoff?.text));
        },
        reduce ? 0 : ARRIVE_MS,
      );
    }
  };
  const emitRef = useRef(emitSignals);
  emitRef.current = emitSignals;

  // Controlled steps: pulse the hand-offs of every step the app just applied.
  const lastStep = useRef(step);
  useEffect(() => {
    const prev = lastStep.current;
    lastStep.current = step;
    if (playing || step <= prev) return;
    for (let i = prev; i < step; i++) if (steps[i]) emitRef.current(steps[i], stateAt(lead, steps, i));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => {
    if (!playing || steps.length === 0) return;
    const ids: ReturnType<typeof setTimeout>[] = [];
    if (run > 0) {
      setStep(0);
      setSignals([]);
      setGlows([]);
      setHeld({});
      setAnnounce("");
    }
    steps.forEach((s, i) => {
      ids.push(
        setTimeout(() => {
          setStep(i + 1);
          emitRef.current(s, stateAt(lead, steps, i));
        }, s.at),
      );
    });
    if (loop) {
      const last = steps[steps.length - 1]?.at ?? 0;
      ids.push(setTimeout(() => setRun((r) => r + 1), last + loopDelay));
    }
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, steps, loop, loopDelay, run, edges, byId]);

  const state = useMemo(() => stateAt(lead, steps, step), [lead, steps, step]);
  const working = placed.filter((p) => state[p.agent.id]?.status === "working").length;
  const intro = autoPlay && !reduce;
  const fit = useFitScale<HTMLDivElement>(width);
  const formatCost =
    formatCostProp ??
    ((n: number) => `${currency}${locale ? new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) : n.toFixed(2)}`);
  const openPlaced = openId ? byId[openId] : undefined;
  const openState = openPlaced ? (state[openPlaced.agent.id] ?? {}) : undefined;
  const panelOpen = !!openPlaced && !!openState && hasDetail(openState);

  const choose = (id: string) => {
    setProjectId(id);
    setMenuOpen(false);
  };
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const opts = [...(listRef.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const i = opts.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => {
      e.preventDefault();
      opts[(n + opts.length) % opts.length]?.focus();
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i < 0 ? opts.length - 1 : i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(opts.length - 1);
    else if ((e.key === "Enter" || e.key === " ") && i >= 0) {
      e.preventDefault();
      const id = opts[i]?.dataset.project;
      if (id) choose(id);
    }
  };

  const renderCard = (p: Placed) => {
    const st = state[p.agent.id] ?? {};
    const shown = p.agent.id in held ? held[p.agent.id] : st.handoff;
    const glow = glows.filter((g) => g.to === p.agent.id).at(-1);
    return (
      <>
        {glow && <GlowField key={glow.key} glow={glow} />}
        <AgentCard
          id={cardId(p.agent.id)}
          agent={p.agent}
          state={st}
          handoff={shown}
          compact={p.compact}
          fromName={shown ? byId[shown.from]?.agent.name : undefined}
          intro={intro}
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
      </>
    );
  };

  const titleButton = (
    <button
      ref={titleRef}
      type="button"
      disabled={disabled}
      aria-haspopup={hasProjects ? "listbox" : undefined}
      aria-expanded={hasProjects ? menuOpen : undefined}
      onClick={() => {
        if (hasProjects) setMenuOpen(!menuOpen);
        onTitleClick?.();
      }}
      className="group -mx-2 flex h-7 items-center gap-1.5 rounded-sm pr-1.5 pl-2 text-[13px] leading-4 font-medium text-white transition-colors hover:bg-white/7 aria-expanded:bg-white/7 disabled:pointer-events-none disabled:opacity-45"
    >
      <Folder aria-hidden className="size-3.5 shrink-0 text-muted" strokeWidth={1.5} />
      <span>{title}</span>
      <ChevronDown
        aria-hidden
        className="size-3 shrink-0 text-muted transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] group-aria-expanded:[transform:rotate(180deg)]"
        strokeWidth={1.75}
      />
    </button>
  );

  return (
    <div
      {...rest}
      ref={fit.ref}
      className={cn("relative [&_[data-radix-popper-content-wrapper]]:[zoom:calc(1/var(--fit-zoom,1))]", className)}
      style={{ width, ...style, ...fit.style, ...(fit.scale < 1 ? ({ "--fit-zoom": fit.scale } as CSSProperties) : null) }}
    >
      <style href="ui-agent-crew" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="mb-5 flex h-5 items-center justify-between">
        {hasProjects ? (
          <Popover.Root
            open={menuOpen}
            modal={false}
            onOpenChange={(o) => {
              if (!o) setMenuOpen(false);
            }}
          >
            <Popover.Anchor asChild>{titleButton}</Popover.Anchor>
            {menuOpen && (
              <Popover.Content
                asChild
                side="bottom"
                align="start"
                sideOffset={6}
                onOpenAutoFocus={(e) => {
                  e.preventDefault();
                  menuOutsideRef.current = false;
                  const opts = listRef.current?.querySelectorAll<HTMLElement>("[role=option]");
                  const sel = listRef.current?.querySelector<HTMLElement>("[aria-selected=true]");
                  (sel ?? opts?.[0])?.focus({ preventScroll: true });
                }}
                onCloseAutoFocus={(e) => {
                  e.preventDefault();
                  if (!menuOutsideRef.current) titleRef.current?.focus({ preventScroll: true });
                }}
                onInteractOutside={(e) => {
                  if (titleRef.current?.contains(e.target as Node)) e.preventDefault();
                  else menuOutsideRef.current = true;
                }}
              >
                <div
                  ref={listRef}
                  role="listbox"
                  aria-label={t.projects}
                  onKeyDown={onListKey}
                  style={fit.style}
                  className="z-50 flex w-[300px] origin-[var(--radix-popover-content-transform-origin)] animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] flex-col gap-px rounded-lg bg-surface p-1 shadow-[0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_0_rgb(0_0_0/0.05)] outline-none [--pop-from:0.96] [--pop-y:-4px]"
                >
                  {projects!.map((p) => {
                    const selected = p.id === projectId;
                    const count = selected ? working : p.working;
                    return (
                      <div
                        key={p.id}
                        role="option"
                        aria-selected={selected}
                        tabIndex={-1}
                        data-project={p.id}
                        onClick={() => choose(p.id)}
                        className="flex h-8 shrink-0 cursor-default items-center gap-2 rounded-sm px-2 text-[13px] leading-4 text-fg outline-offset-[-2px] hover:bg-white/7 aria-selected:bg-white/7"
                      >
                        <Folder aria-hidden className="size-3.5 shrink-0 text-muted" strokeWidth={1.5} />
                        <span className="min-w-0 flex-1 truncate">{p.title}</span>
                        {count != null && <span className="shrink-0 text-[11px] leading-[14px] text-muted tabular-nums">{t.working(count)}</span>}
                        <span aria-hidden className="grid size-3 shrink-0 place-items-center">
                          {selected && <Check className="size-3 text-fg" strokeWidth={2} />}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Popover.Content>
            )}
          </Popover.Root>
        ) : (
          titleButton
        )}
        <p className="flex gap-2.5 text-xs tabular-nums" aria-live="polite">
          <span className="text-[#6cbcff] light:text-[#0d74cd]">{t.working(working)}</span>
          <span className="text-muted">{t.agents(placed.length)}</span>
        </p>
      </div>

      <div role="tree" aria-label={title} className="relative flex flex-col" style={{ width, height }}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible text-fg-soft" width={width} height={height} fill="none">
          {edges.map((e) => (
            <path
              key={e.id}
              d={e.d}
              stroke={e.color}
              strokeOpacity={0.55}
              strokeWidth={1.5}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={intro ? 1 : undefined}
              className={cn("transition-opacity duration-500", intro && "animate-[ui-draw_0.52s_cubic-bezier(0.32,0.72,0.24,1)_0.12s_both]")}
              style={{ opacity: state[e.to]?.status === "working" ? 1 : 0.55 }}
            />
          ))}
          {signals.map((s) => (
            <Pulse key={s.key} signal={s} />
          ))}
        </svg>
        <svg aria-hidden className="pointer-events-none absolute inset-0 z-[1] overflow-visible text-fg-soft" width={width} height={height} fill="none">
          {edges
            .filter((e, i) => edges.findIndex((o) => o.from === e.from) === i)
            .map((e) => (
              <circle key={e.from} cx={e.port[0]} cy={e.port[1]} r={3} className="fill-canvas" stroke={e.color} strokeOpacity={0.6} strokeWidth={1.5} />
            ))}
        </svg>

        <div
          role="treeitem"
          aria-labelledby={cardId(lead.id)}
          aria-selected={false}
          aria-expanded={members.length ? true : undefined}
          aria-owns={members.length ? groupId : undefined}
          className="relative self-center"
          style={{ width: W, height: H_FULL, marginRight: nested ? INDENT : 0, zIndex: panelOpen && openId === lead.id ? 20 : undefined }}
        >
          {renderCard(placed[0]!)}
        </div>

        {members.length > 0 && (
          <div id={groupId} role="group" className="flex items-start justify-center" style={{ marginTop: ROW_GAP, gap: nested ? GAP - INDENT : GAP }}>
            {members.map((m) => (
              <div
                key={m.id}
                role="none"
                className="relative flex flex-col items-start"
                style={{ width: W + (nested ? INDENT : 0), zIndex: panelOpen && openId === m.id ? 20 : undefined }}
              >
                <div
                  role="treeitem"
                  aria-labelledby={cardId(m.id)}
                  aria-selected={false}
                  aria-expanded={m.children?.length ? true : undefined}
                  aria-owns={m.children?.length ? `${cardPrefix}-group-${m.id}` : undefined}
                  className="relative shrink-0"
                  style={{ width: W, height: H_FULL }}
                >
                  {renderCard(byId[m.id]!)}
                </div>
                {!!m.children?.length && (
                  <div id={`${cardPrefix}-group-${m.id}`} role="group" className="flex w-full flex-col" style={{ marginTop: STACK_GAP, gap: STACK_GAP, paddingLeft: INDENT }}>
                    {m.children.map((c) => (
                      <div
                        key={c.id}
                        role="treeitem"
                        aria-labelledby={cardId(c.id)}
                        aria-selected={false}
                        className="relative"
                        style={{ width: W, height: H_COMPACT, zIndex: panelOpen && openId === c.id ? 20 : undefined }}
                      >
                        {renderCard(byId[c.id]!)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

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
              side="bottom"
              align="start"
              sideOffset={6}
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
              className="z-50 origin-[var(--radix-popover-content-transform-origin)] animate-[ui-pop_0.2s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-md bg-surface p-2.5 pb-[11px] text-left shadow-[0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_0_rgb(0_0_0/0.05)] outline-none [--pop-from:0.96] [--pop-y:-4px]"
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
      </div>

      <div aria-live="polite" className="absolute size-px overflow-hidden text-[13px] whitespace-nowrap text-fg-soft [clip-path:inset(50%)]">
        {announce}
      </div>
    </div>
  );
}

/** A comet travelling along an edge: stacked dashes with a shared head, so the tail fades out behind it. */
function Pulse({ signal }: { signal: Signal }) {
  const [go, setGo] = useState(false);
  const ref = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    // Commit the start offsets before the transition target is set.
    ref.current?.getBoundingClientRect();
    const id = requestAnimationFrame(() => setGo(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const L = signal.edge.length;
  const step = TRAIL_LEN / 16;
  return (
    <>
      {Array.from({ length: TRAIL }, (_, i) => {
        const dash = TRAIL_LEN - step * i;
        const from = signal.reverse ? -L : dash;
        const to = signal.reverse ? TRAIL_LEN : dash - L - TRAIL_LEN;
        return (
          <path
            key={i}
            ref={i === 0 ? ref : undefined}
            d={signal.edge.d}
            stroke={signal.color}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeOpacity={0.3}
            strokeDasharray={`${dash} ${L + TRAIL_LEN * 2}`}
            strokeDashoffset={go ? to : from}
            style={{ transition: `stroke-dashoffset ${PULSE_MS}ms cubic-bezier(0.45,0,0.3,1), opacity ${PULSE_MS}ms cubic-bezier(0.45,0,0.3,1)` }}
          />
        );
      })}
    </>
  );
}

/** Light that blooms where a hand-off enters a card and rises through it. */
function GlowField({ glow }: { glow: Glow }) {
  const at = (cx: number, cy: number): CSSProperties =>
    glow.side === "top"
      ? { left: cx, top: cy }
      : glow.side === "left"
        ? { left: cy - 10, top: "50%" }
        : { left: cx, top: `calc(100% - ${cy}px)` };
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 animate-[ui-agent-crew-got_0.95s_cubic-bezier(0.22,1,0.36,1)_both]">
      <span
        className="absolute h-[152px] w-[327.5px] -translate-x-1/2 -translate-y-1/2 animate-[ui-agent-crew-gf-color_0.95s_ease-in-out_both] blur-[10px] before:absolute before:inset-0 before:rounded-full before:bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--glow)_calc(var(--ui-agent-crew-got)*35%),transparent),transparent)]"
        style={{ ...at(100.75, 5), "--glow": glow.color } as CSSProperties}
      />
      <span
        className="absolute h-[126.5px] w-[275.5px] -translate-x-1/2 -translate-y-1/2 animate-[ui-agent-crew-gf-light_0.95s_ease-in-out_both] blur-[8px] before:absolute before:inset-0 before:rounded-full before:bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-white)_calc(var(--ui-agent-crew-got)*10%),transparent),transparent)]"
        style={at(100.75, -4.75)}
      />
    </span>
  );
}

function AgentCard({
  id,
  agent,
  state,
  handoff,
  compact,
  fromName,
  intro,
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
  /** DOM id of the card button (its tree item points at it with `aria-labelledby`). */
  id: string;
  agent: CrewAgent;
  state: CrewAgentState;
  /** Hand-off shown in the footer (held back while its pulse travels). */
  handoff?: CrewHandoff;
  compact: boolean;
  fromName?: string;
  intro: boolean;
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
  const share = used / agent.limit;
  const pct = Math.min(100, share * 100);
  const warn = share >= warnAt;
  const usage = `${formatTokens(used)} / ${formatTokens(agent.limit)}`;
  const statusText = status === "working" ? t.statusWorking : status === "done" ? t.statusDone : t.statusIdle;
  const alpha = agent.colorAlpha ?? 0.85;
  const tools = agent.tools ?? [];

  return (
    <button
      ref={(el) => {
        // Keep the last opened card after the panel closes, so focus can return to it.
        if (open && el) anchorRef.current = el;
      }}
      type="button"
      data-crew-card=""
      data-open={open ? "" : undefined}
      disabled={disabled}
      id={id}
      aria-label={t.agent({
        name: agent.name,
        model: compact ? undefined : agent.model,
        status: statusText,
        task: state.task,
        usage,
        from: !compact && handoff?.text ? fromName : undefined,
        handoff: !compact ? handoff?.text : undefined,
        percent: Math.round(pct),
        compact,
      })}
      onClick={() => {
        if (detail) onToggle();
        onSelect?.(agent.id);
      }}
      aria-haspopup={detail ? "dialog" : undefined}
      aria-expanded={detail ? open : undefined}
      aria-controls={detail && open ? panelId : undefined}
      className={cn(
        "relative flex size-full flex-col rounded-md bg-surface px-2.5 pt-2.5 text-left ring-card-soft transition-shadow duration-200",
        "hover:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_2px_6px_-2px_rgb(0_0_0/0.12)] data-open:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_2px_6px_-2px_rgb(0_0_0/0.12)]",
        "disabled:pointer-events-none disabled:opacity-45",
        intro && "animate-[ui-in_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-scale:0.98] [--in-y:6px]",
        "[--crew-accent:var(--crew-dark)] light:[--crew-accent:var(--crew-light)]",
      )}
      style={{ "--crew-dark": agent.color, "--crew-light": agent.colorLight ?? agent.color } as CSSProperties}
    >
      <span className={cn("relative flex gap-2", compact ? "h-[22px] items-center" : "h-[30px]")}>
        <span className={cn("flex shrink-0", !compact && "self-center")}>
          <CrewGlyph pattern={agent.glyph} color="var(--crew-accent)" alpha={alpha} active={status === "working"} />
        </span>
        <span className={cn("flex min-w-0 flex-1 flex-col", compact && "justify-center")}>
          <span className="truncate text-[13px] leading-4 font-medium text-white">{agent.name}</span>{" "}
          {!compact && agent.model && <span className="truncate text-[11px] leading-[14px] text-muted">{agent.model}</span>}
        </span>
        {" "}
        <StatusPill status={status} compact={compact} text={statusText} />
      </span>{" "}

      <span
        className={cn(
          "relative mt-1.5 block truncate text-xs leading-4 text-fg-soft",
          status === "working" &&
            "animate-[ui-shine_2s_linear_infinite] bg-[linear-gradient(90deg,rgb(255_255_255/0)_0%,rgb(255_255_255/0)_38%,rgb(255_255_255/0.85)_50%,rgb(255_255_255/0)_62%,rgb(255_255_255/0))] bg-size-[200%_100%] bg-clip-text light:bg-[linear-gradient(90deg,rgb(0_0_0/0)_0%,rgb(0_0_0/0)_38%,rgb(0_0_0/0.85)_50%,rgb(0_0_0/0)_62%,rgb(0_0_0/0))]",
        )}
      >
        {state.task}
      </span>{" "}

      <span className="relative mt-1.5 flex h-3.5 items-center gap-2">
        <span className="relative h-[3px] flex-1 rounded-[2px] bg-white/7"
        >
          <i
            className="absolute inset-y-0 left-0 rounded-[2px] transition-[width] duration-700 ease-[cubic-bezier(0.32,0.72,0.24,1)]"
            style={{ width: `${pct}%`, background: warn ? WARN_BAR : tint("var(--crew-accent)", alpha) }}
          />
        </span>
        <span className={cn("shrink-0 text-[11px] leading-[14px] tabular-nums", !warn && "text-muted")} style={warn ? { color: WARN_TEXT } : undefined}>
          {usage}
        </span>
      </span>{" "}

      {!compact && (
        <span className="relative mt-2 flex h-4 items-center gap-2">
          {tools.length > 0 && (
            <span className="flex shrink-0">
              {tools.map((tool, i) => (
                <span
                  key={tool.id}
                  className={cn(
                    "grid size-4 place-items-center rounded-[4px] bg-surface text-white ring-card-soft [&_svg]:size-2.5",
                    i > 0 && "-ml-1",
                  )}
                >
                  {tool.icon}
                </span>
              ))}
            </span>
          )}
          {handoff?.text && (
            <span className="min-w-0 flex-1 truncate text-[11px] leading-4 text-muted">
              <CornerDownRight aria-hidden className="mr-1 inline-block size-[11px] align-[-1.5px]" strokeWidth={1.75} />
              {fromName && (
                <>
                  <b className="mr-px font-medium text-fg-soft">{fromName}</b>{" "}
                </>
              )}
              <span>{handoff.text}</span>
            </span>
          )}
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
  const chip = "inline-flex h-[22px] items-center gap-[5px] rounded-sm bg-white/5 px-[5px] text-xs leading-4 text-fg-soft [&_svg]:size-3";
  const action = "h-[26px] flex-1 rounded-sm bg-surface text-xs leading-4 font-medium text-fg ring-card-soft transition-colors hover:bg-white/5";
  return (
    <>
      <div className="flex h-4 items-center justify-between">
        <span className="truncate text-xs leading-4 font-medium text-white">{agent.name}</span>
        <Popover.Close
          aria-label={t.close}
          className="-mr-[3px] grid size-5 shrink-0 place-items-center rounded-[5px] text-muted transition-colors hover:text-fg"
        >
          <X aria-hidden className="size-3" strokeWidth={1.5} />
        </Popover.Close>
      </div>
      {state.brief && <p className="m-0 mt-2 text-xs leading-4 text-fg-soft">{state.brief}</p>}
      {agent.model && (
        <div className="mt-2 flex">
          <span className={chip}>
            {agent.modelIcon}
            <span>{agent.model}</span>
          </span>
        </div>
      )}
      <dl className="m-0 mt-2 grid grid-cols-3 gap-x-2 border-y border-white/8 pt-2 pb-2">
        <Stat label={working ? t.running : t.time} value={state.elapsed != null ? formatDuration(state.elapsed) : "–"} />
        <Stat label={t.cost} value={state.cost != null ? formatCost(state.cost) : "–"} />
        <Stat label={t.tokens} value={formatTokens(state.used ?? 0)} />
      </dl>
      {tools.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {tools.map((tool) => (
            <span key={tool.id} className={cn(chip, "text-white")}>
              {tool.icon}
              <span className="text-fg-soft">{tool.label}</span>
            </span>
          ))}
        </div>
      )}
      {handoff?.text && (
        <p className="m-0 mt-2 flex gap-1 text-xs leading-4 text-muted">
          <CornerDownRight aria-hidden className="mt-0.5 size-3 shrink-0" strokeWidth={1.75} />
          <span className="min-w-0 break-words">
            {fromName && <b className="mr-1 font-medium text-fg-soft">{fromName}</b>}
            {handoff.text}
          </span>
        </p>
      )}
      <div className="mt-2.5 flex gap-1.5">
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
      <dt className="text-[11px] leading-[14px] text-muted">{label}</dt>
      <dd className="m-0 mt-px truncate text-xs leading-4 font-medium text-fg tabular-nums">{value}</dd>
    </div>
  );
}

function StatusPill({ status, compact, text }: { status: CrewAgentStatus; compact: boolean; text: string }) {
  const tone =
    status === "working"
      ? "bg-[#4fb0fe]/14 text-[#6cbcff] light:text-[#0d74cd]"
      : status === "done"
        ? "bg-success-bg text-success"
        : "bg-white/7 text-fg-soft";
  return (
    <span
      className={cn(
        "flex h-[18px] shrink-0 items-center rounded-[4px] text-[11px] leading-[14px] font-medium",
        compact ? "w-[18px] justify-center" : "gap-1 self-start pr-1.5 pl-1",
        tone,
      )}
    >
      <StatusIcon status={status} />
      {!compact && text}
    </span>
  );
}

function StatusIcon({ status }: { status: CrewAgentStatus }) {
  if (status === "done") return <Check aria-hidden className="size-3 shrink-0" strokeWidth={2} />;
  const working = status === "working";
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      fill="none"
      className={cn("size-3 shrink-0", working && "animate-[ui-agent-crew-spin_0.9s_linear_infinite]")}
    >
      {working ? (
        <>
          <circle cx="6" cy="6" r="4.25" stroke="currentColor" strokeOpacity={0.3} strokeWidth={1.5} />
          <path d="M6 1.75a4.25 4.25 0 0 1 4.25 4.25" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
        </>
      ) : (
        <circle cx="6" cy="6" r="2" fill="currentColor" />
      )}
    </svg>
  );
}

/** Pixel-dot avatar on a 22px tile: the lit dots of `pattern` at rest, the full grid twinkling while `active`. */
function CrewGlyph({ pattern = "xxxxxxxxx", color, alpha, active }: { pattern?: CrewGlyphPattern; color: string; alpha: number; active?: boolean }) {
  const cells = pattern.replace(/[\s/]/g, "").padEnd(9, ".").slice(0, 9).split("");
  const fill = tint(color, alpha);
  return (
    <span aria-hidden className="relative block size-[22px] shrink-0 rounded-sm bg-surface ring-card-soft">
      {cells.map((c, i) => {
        if (c === "." && !active) return null;
        const col = i % 3;
        const row = Math.floor(i / 3);
        return (
          <i
            key={i}
            className={cn("absolute size-[3px] rounded-[1px]", active && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
            style={{ left: 5 + col * 4.5, top: 5 + row * 4.5, background: fill, animationDelay: active ? `${(col + row) * 0.12}s` : undefined }}
          />
        );
      })}
    </span>
  );
}
