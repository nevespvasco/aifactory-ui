import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { Tabs } from "radix-ui";
import { useReducedMotion } from "motion/react";
import { Check, FileText, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ types */

export type CursorDocBlock =
  | {
      /** Stable id, referenced by steps and comments. */
      id: string;
      type: "heading";
      /** 1 = document title, 2 = section heading. */
      level?: 1 | 2;
      text: string;
      /** Dimmed (not yet reviewed / below the fold). */
      muted?: boolean;
    }
  | { id: string; type: "paragraph"; text: string; muted?: boolean }
  | {
      id: string;
      type: "figure";
      /** Image box size in CSS px. Agents can resize the width. */
      width: number;
      height: number;
      /** Accessible description of the image. */
      alt: string;
      /** Image content. A neutral placeholder is drawn when omitted. */
      media?: ReactNode;
      /** Text that flows beside the image. */
      text?: string;
    }
  | { id: string; type: "code"; code: string }
  | { id: string; type: "list"; items: string[] };

export type CursorStep =
  | {
      /** Time from the start of the session, in ms. */
      at: number;
      /** Move the cursor: to the start of `match` in a text block, or to a point (`x`,`y` as 0..1) of a figure. */
      type: "move";
      block: string;
      match?: string;
      x?: number;
      y?: number;
      /** New status line in the cursor label. */
      status?: string;
    }
  | { at: number; type: "select"; block: string; match: string; status?: string }
  | {
      at: number;
      /** Suggest replacing `match` with `text`: the old text is struck, the new one typed letter by letter. */
      type: "replace";
      block: string;
      match: string;
      text: string;
      /** Pause between striking and the first letter, in ms. */
      delay?: number;
      /** Time per typed letter, in ms. */
      typeMs?: number;
      status?: string;
    }
  | {
      at: number;
      /** Select a figure and drag its bottom-right handle until it is `width` px wide. */
      type: "resize";
      block: string;
      width: number;
      /** Pause between selecting and dragging, in ms. */
      delay?: number;
      /** Drag time, in ms. */
      duration?: number;
      status?: string;
    }
  | { at: number; type: "status"; status: string }
  | { at: number; type: "leave" };

export interface CursorAgent {
  /** Stable id. */
  id: string;
  /** Name in the cursor label. */
  name: string;
  /** Brand mark of the model behind the agent (about 12px). */
  icon: ReactNode;
  /** Label surface: `solid` is white, `muted` light grey. */
  tone?: "solid" | "muted";
  /** What the agent does and when. The first step is when it joins. */
  steps: CursorStep[];
  /** Spend shown in the label: `base` when it joins plus `perSecond` for the time up to its latest step (or, with `costTick`, up to the latest tick). */
  cost?: { base: number; perSecond: number };
}

export interface CursorComment {
  /** Stable id. */
  id: string;
  /** Author. */
  agentId: string;
  /** Block the comment belongs to. */
  block: string;
  /** Text inside the block the thread is anchored to. Omit to anchor to the block itself. */
  match?: string;
  /** Comment body. Typed letter by letter when it is posted during playback. */
  text: string;
  /** When it is posted, in ms. Omit for a comment that is already there (shown as a pin beside the page). */
  at?: number;
  /** Timestamp label. */
  time?: string;
  /** Added to the session spend when posted. */
  cost?: number;
}

/** A table cell: plain text, or text drawn as a status pill. */
export type CursorTableCell = string | { text: string; tone?: "blue" | "neutral" | "orange" };

export interface CursorTable {
  /** Column headers. */
  columns: string[];
  /** Rows of cells, same order as `columns`. Agents of the table point at a cell with the block id `cell:<row>:<column>`. */
  rows: CursorTableCell[][];
  /** Heading above the table. */
  title?: string;
  /** Agents working in the table view; the session restarts when the view changes. Default: the document's agents. */
  agents?: CursorAgent[];
}

/** Every UI text of the document, so it can be translated. Entries with values are functions. */
export interface AgentCursorsLabels {
  /** Accessible name of the Doc / Table tab list. */
  view: string;
  /** Accessible name of the agent avatars group. */
  agents: string;
  /** Status in an avatar's accessible name when the agent is here but has no status line. */
  here: string;
  /** Status in an avatar's accessible name when the agent has left. */
  away: string;
  /** Accessible name of an agent avatar, e.g. "Claude: Reading the intro". */
  agentStatus: (name: string, status: string) => string;
  /** Tooltip of an agent avatar. */
  agentTitle: (name: string, status: string | null) => string;
  /** Header count of pending suggestions, e.g. "2 suggestions". */
  suggestions: (count: number) => string;
  /** Header count of agents present, e.g. "3 here". */
  present: (count: number) => string;
  /** Accessible name of a comment pin and of its open thread; `text` is the comment body. */
  commentBy: (name: string, text?: string) => string;
  /** Timestamp of a comment without a `time`. */
  now: string;
  /** Author of the viewer's own replies. */
  you: string;
  /** Accessible name and placeholder of the reply field. */
  reply: string;
  /** Accessible name of the thread button while a reply is typed. */
  sendReply: string;
  /** Accessible name of the thread button while the reply is empty. */
  resolve: string;
  /** Accessible name of the avatar of the agent being followed. */
  unfollow: (name: string, status: string) => string;
  /** Accessible name of the avatar of an agent that is not in the document. */
  absent: (name: string) => string;
  /** Accessible name of the reply field of a thread. */
  replyTo: (name: string) => string;
  /** Label of the add-row button under the table (shown with `onAddRow`). */
  addRow: string;
}

export interface AgentCursorsProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "defaultValue" | "dir"> {
  /** Breadcrumb of the document, e.g. "Product / Launches". */
  path: string;
  /** Document content. */
  blocks: CursorDocBlock[];
  /** Agents working in the document. */
  agents: CursorAgent[];
  /** Comment threads beside the page. */
  comments?: CursorComment[];
  /** Optional second view of the same content, shown in a "Table" tab. */
  table?: CursorTable;
  /** Tab shown (controlled). */
  view?: "doc" | "table";
  /** Tab shown first when uncontrolled. */
  defaultView?: "doc" | "table";
  /** Called when the Doc / Table tab changes. */
  onViewChange?: (view: "doc" | "table") => void;
  /** Tab labels. */
  tabLabels?: { doc: string; table: string };
  /** Plays the session. When false the document is shown at `time`. Keep `blocks`, `agents` and `comments` referentially stable: a new array restarts the session. */
  autoPlay?: boolean;
  /** Restart when the session ends. */
  loop?: boolean;
  /** Length of the session, in ms. */
  duration?: number;
  /** Position in the session when `autoPlay` is off, in ms. Defaults to the end. */
  time?: number;
  /** Spend meter step in ms: when set, every agent's spend grows on this clock while it is present instead of only at its steps. */
  costTick?: number;
  /** Currency prefix of the spend. */
  currency?: string;
  /** Locale of the spend number (two decimals). Without it the number is written with a `.` decimal point. */
  locale?: string;
  /** Formats a spend amount; replaces `currency` and `locale`. */
  formatCost?: (amount: number) => string;
  /** Label of the accept button. */
  acceptLabel?: string;
  /** Factor between CSS px and the size shown on the resize badge. */
  pixelRatio?: number;
  /** Called when all pending suggestions are accepted. */
  onAcceptAll?: (count: number) => void;
  /** Called when an agent avatar is activated; `null` when the spotlight is cleared. */
  onAgentSelect?: (agent: CursorAgent | null) => void;
  /** Called when a reply is sent in a comment thread. */
  onReply?: (commentId: string, text: string) => void;
  /** Called by the add-row button under the table; without it the row is a plain label. */
  onAddRow?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentCursorsLabels>;
}

/* ---------------------------------------------------------------- derive */

const defaultLabels: AgentCursorsLabels = {
  view: "Views",
  agents: "Agents in this document",
  here: "here",
  away: "away",
  agentStatus: (name, status) => `Follow ${name} \u2013 ${status}`,
  agentTitle: (name, status) => `${name}${status ? ` – ${status}` : ""}`,
  suggestions: (n) => `${n} ${n === 1 ? "suggestion" : "suggestions"}`,
  present: (n) => `${n} here`,
  commentBy: (name, text) => `Comment from ${name}${text ? `: ${text}` : ""}`,
  now: "now",
  you: "You",
  reply: "Reply",
  sendReply: "Send reply",
  resolve: "Resolve",
  unfollow: (name, status) => `Stop following ${name} \u2013 ${status}`,
  absent: (name) => `Follow ${name} (not in the document)`,
  replyTo: (name) => `Reply to ${name}`,
  addRow: "Add row",
};

const TICK = 50;
const key = (block: string, match: string) => `${block}\u0000${match}`;
const easeInOut = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

interface Mark {
  selected: boolean;
  caret: false | "start" | "end";
  edit?: { text: string; typed: number; at: number };
}
interface AgentState {
  present: boolean;
  status: string;
  cost: number;
  target?: { block: string; match?: string; x: number; y: number; end: boolean };
  joinedAt: number;
}
interface FigureState {
  width: number;
  selected: boolean;
  handles: boolean;
}

function derive(t: number, agents: CursorAgent[], blocks: CursorDocBlock[], costTick?: number) {
  const marks = new Map<string, Mark>();
  const figures = new Map<string, FigureState>();
  const states = new Map<string, AgentState>();
  for (const b of blocks) if (b.type === "figure") figures.set(b.id, { width: b.width, selected: false, handles: false });
  const mark = (block: string, match: string) => {
    const k = key(block, match);
    let m = marks.get(k);
    if (!m) marks.set(k, (m = { selected: false, caret: false }));
    return m;
  };

  for (const a of agents) {
    const steps = [...a.steps].sort((p, q) => p.at - q.at);
    const joinedAt = steps[0]?.at ?? Infinity;
    const leave = steps.find((s) => s.type === "leave");
    const leftAt = leave ? leave.at : Infinity;
    const present = t >= joinedAt && t < leftAt;
    const st: AgentState = { present, status: "", cost: 0, joinedAt };
    if (t >= joinedAt && a.cost) {
      const lastAt = costTick ? Math.floor(t / costTick) * costTick : steps.reduce((m, s) => (s.at <= t ? Math.max(m, s.at) : m), joinedAt);
      st.cost = a.cost.base + (a.cost.perSecond * Math.max(0, Math.min(lastAt, leftAt) - joinedAt)) / 1000;
    }
    let sel: string | null = null;
    for (const s of steps) {
      if (s.at > t) break;
      if ("status" in s && s.status) st.status = s.status;
      if (s.type === "move") {
        sel = null;
        st.target = { block: s.block, match: s.match, x: s.x ?? 0.5, y: s.y ?? 0.5, end: false };
      } else if (s.type === "select") {
        sel = key(s.block, s.match);
        st.target = { block: s.block, match: s.match, x: 0, y: 0, end: false };
      } else if (s.type === "replace") {
        sel = null;
        const typeMs = s.typeMs ?? 130;
        const since = t - s.at - (s.delay ?? 250);
        const typed = since < 0 ? 0 : Math.min(s.text.length, Math.floor(since / typeMs) + 1);
        mark(s.block, s.match).edit = { text: s.text, typed, at: s.at };
        st.target = { block: s.block, match: s.match, x: 0, y: 0, end: true };
      } else if (s.type === "resize") {
        sel = null;
        const f = figures.get(s.block);
        if (f) {
          const delay = s.delay ?? 300;
          const dur = s.duration ?? 500;
          const p = Math.min(Math.max((t - s.at - delay) / dur, 0), 1);
          const from = f.width;
          f.width = from + (s.width - from) * easeInOut(p);
          const end = s.at + delay + dur;
          const next = steps.find((n) => n.at > s.at);
          const until = Math.min(next ? next.at : Infinity, leftAt);
          const stop = Number.isFinite(until) ? Math.max(end, until) : end + 100;
          f.handles = present && t < stop;
          f.selected = present && t < stop + 150;
        }
        st.target = { block: s.block, x: 1, y: 1, end: false };
      }
    }
    if (present && sel) {
      const m = marks.get(sel) ?? { selected: false, caret: false as const };
      m.selected = true;
      marks.set(sel, m);
    }
    if (present && st.target?.match) {
      const m = mark(st.target.block, st.target.match);
      m.caret = st.target.end ? "end" : "start";
    }
    states.set(a.id, st);
  }
  return { marks, figures, states };
}

const NO_COMMENTS: CursorComment[] = [];
const cellText = (c: CursorTableCell) => (typeof c === "string" ? c : c.text);
const PILL = {
  blue: "bg-[#162b3f] text-[#8bcbfe]",
  neutral: "bg-white/8 text-[#a1a1a6]",
  orange: "bg-[#3a2610] text-[#ffb35c]",
} as const;

/** End of the scripted session: the last thing that happens, plus a short hold. */
function scriptEnd(agents: CursorAgent[], comments: CursorComment[]) {
  let end = 0;
  for (const a of agents)
    for (const s of a.steps) {
      let e = s.at;
      if (s.type === "replace") e += (s.delay ?? 250) + s.text.length * (s.typeMs ?? 130);
      if (s.type === "resize") e += (s.delay ?? 300) + (s.duration ?? 500) + 200;
      end = Math.max(end, e);
    }
  for (const c of comments) if (c.at != null) end = Math.max(end, c.at + c.text.length * 28 + 400);
  return end;
}

/* ------------------------------------------------------------ small parts */

function Caret() {
  return (
    <span aria-hidden className="relative inline-block h-[1.15em] w-0 align-[-0.2em]">
      <span className="absolute inset-y-[-1px] -left-px w-px bg-white/85" />
    </span>
  );
}

function Keyframes() {
  return (
    <>
      <style href="ui-agent-cursors-blink" precedence="default">
        {"@keyframes ui-agent-cursors-blink{50%{opacity:0}}"}
      </style>
      <style href="ui-agent-cursors-row" precedence="default">
        {"@keyframes ui-agent-cursors-row{from{opacity:0;transform:translateY(-6px)}}"}
      </style>
      <style href="ui-agent-cursors-shimmer" precedence="default">
        {"@keyframes ui-agent-cursors-shimmer{from{background-position:100% 0}to{background-position:0 0}}"}
      </style>
    </>
  );
}

function CursorArrow() {
  return (
    <svg aria-hidden width="17" height="21" viewBox="0 0 17 21" className="absolute top-0 left-0 text-white/70 drop-shadow-[0_1px_2px_rgb(0_0_0/0.45)]">
      <path d="M2.2 2.4v16.6l4.4-5.2 7.6-1.1Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function AgentAvatar({
  agent,
  state,
  dimmed,
  pressed,
  labels: t,
  legacyAway,
  onClick,
}: {
  agent: CursorAgent;
  state: AgentState;
  dimmed: boolean;
  pressed: boolean;
  labels: AgentCursorsLabels;
  legacyAway: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={
        state.present
          ? pressed
            ? t.unfollow(agent.name, state.status || t.here)
            : t.agentStatus(agent.name, state.status || t.here)
          : legacyAway
            ? t.agentStatus(agent.name, t.away)
            : t.absent(agent.name)
      }
      title={t.agentTitle(agent.name, state.present && state.status ? state.status : null)}
      onClick={onClick}
      className={cn(
        "relative grid size-6 shrink-0 place-items-center rounded-[50px] bg-card text-white/70 [box-shadow:0_0_0_1.5px_var(--color-card),inset_0_0_0_1px_rgb(255_255_255/0.08)] light:[box-shadow:0_0_0_1.5px_var(--color-card),inset_0_0_0_1px_rgb(0_0_0/0.06)] [transition:opacity_0.22s_ease,background-color_0.22s_ease,transform_0.22s_cubic-bezier(0.32,0.72,0.24,1)] hover:[transform:translateY(-1px)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60",
        state.present ? (dimmed ? "opacity-40" : "opacity-100") : "opacity-40",
        "group/av",
        pressed && "bg-white/14",
      )}
    >
      <span className="grid size-3 place-items-center [&>svg]:size-full">{agent.icon}</span>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-8 left-0 z-40 w-max rounded-[6px] bg-white/92 px-2 pt-1 pb-[5px] text-left text-[#141416] [transition:opacity_0.14s_ease,transform_0.14s_ease] light:text-[#fcfcfc]",
          pressed ? "opacity-100" : "[transform:translateY(-2px)] opacity-0 group-hover/av:[transform:none] group-hover/av:opacity-100 group-focus-visible/av:[transform:none] group-focus-visible/av:opacity-100",
        )}
      >
        <b className="block text-[12px] leading-[15px] font-medium">{agent.name}</b>
        {state.present && state.status && <span className="mt-0.5 block text-[12px] leading-[15px]">{state.status}</span>}
      </span>
    </button>
  );
}

function CursorLabel({ agent, state, money, quiet }: { agent: CursorAgent; state: AgentState; money: (amount: number) => string; quiet?: boolean }) {
  // Narrow cards: the label slides left so it never leaves the card (--cx is the cursor x, set by the caller).
  return (
    <div className="absolute top-[19px] left-[15px] whitespace-nowrap rounded-[8px] bg-linear-to-b from-[#f4f4f5] to-[#f4f4f5] px-[9px] pt-[5px] pb-[7px] text-[#141416] light:from-[#141416] light:to-[#141416] light:text-[#fff] [box-shadow:0_8px_18px_-8px_rgb(238_62_158/0.5),6px_8px_18px_-8px_rgb(1_144_254/0.5),0_2px_6px_rgb(0_0_0/0.3)] @max-[43.5rem]:[translate:min(0px,calc(100cqw-var(--cx,0px)-100%-1.5rem))_0]">
      <div className="flex h-4 items-center justify-between gap-3">
        <span className="text-[12px] leading-[15px] font-medium">{agent.name}</span>
        {agent.cost && (
          <span className="rounded-[4px] bg-black/8 px-[5px] light:bg-[#fff]/14 text-[10.5px] leading-4 font-medium tabular-nums">{money(state.cost)}</span>
        )}
      </div>
      {state.status && !quiet && <div className="mt-0.5 text-[11.5px] leading-[14px]">{state.status}</div>}
    </div>
  );
}

/* -------------------------------------------------------------- component */

interface Pt {
  x: number;
  y: number;
}
interface Rect extends Pt {
  w: number;
  h: number;
}

/** Client rects of `len` characters starting at `at` inside the text nodes of `root`. */
function textRects(root: HTMLElement, at: number, len: number): DOMRect[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let pos = 0;
  let start: [Node, number] | null = null;
  let end: [Node, number] | null = null;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const l = n.nodeValue?.length ?? 0;
    if (!start && at < pos + l) start = [n, at - pos];
    if (start && at + len <= pos + l) {
      end = [n, at + len - pos];
      break;
    }
    pos += l;
  }
  if (!start || !end) return [];
  const r = document.createRange();
  r.setStart(...start);
  r.setEnd(...end);
  return Array.from(r.getClientRects());
}

/**
 * A shared document that several agents edit at once: live cursors with a status and spend label,
 * selections, tracked suggestions typed letter by letter, image resizing and comments beside the page.
 */
export function AgentCursors({
  path,
  blocks,
  agents: docAgents,
  comments: docComments = NO_COMMENTS,
  table,
  view: viewProp,
  defaultView = "doc",
  onViewChange,
  tabLabels = { doc: "Doc", table: "Table" },
  autoPlay = true,
  loop = true,
  duration,
  time,
  // api-audit-ignore format default of the explicit `currency` prop; apps override it with `currency`, `locale` or `formatCost`.
  costTick,
  currency = "$",
  locale,
  formatCost,
  acceptLabel = "Accept all",
  pixelRatio = 2,
  onAcceptAll,
  onAgentSelect,
  onReply,
  onAddRow,
  labels: labelOverrides,
  className,
  ...props
}: AgentCursorsProps) {
  const l = { ...defaultLabels, ...labelOverrides };
  const [view, setView] = useControllableState<"doc" | "table">({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
  const activeView = table ? view : "doc";
  const agents = activeView === "table" && table?.agents ? table.agents : docAgents;
  const comments = activeView === "doc" ? docComments : NO_COMMENTS;
  const money = (amount: number) =>
    formatCost
      ? formatCost(amount)
      : `${currency}${locale ? new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount) : amount.toFixed(2)}`;
  const reduced = useReducedMotion();
  const play = autoPlay && !reduced;
  const end = useMemo(() => scriptEnd(agents, comments), [agents, comments]);
  const total = duration ?? end + 2500;

  const [tick, setTick] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [acceptedAt, setAcceptedAt] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [replies, setReplies] = useState<Record<string, string[]>>({});
  const [draft, setDraft] = useState("");
  const [peek, setPeek] = useState<string | null>(null);

  const t = play ? tick * TICK : (time ?? end + 1000);

  useEffect(() => {
    setTick(0);
    setAcceptedAt(null);
  }, [play, agents, blocks, comments]);

  useEffect(() => {
    if (!play) return;
    const id = window.setInterval(() => {
      setTick((n) => {
        if ((n + 1) * TICK < total) return n + 1;
        if (!loop) return n;
        return -1;
      });
    }, TICK);
    return () => clearInterval(id);
  }, [play, total, loop]);

  // A new cycle starts: forget what the viewer did in the previous one.
  useEffect(() => {
    if (tick !== -1) return;
    setTick(0);
    setCycle((c) => c + 1);
    setAcceptedAt(null);
    setOpenId(null);
    setClosed(new Set());
    setReplies({});
    setDraft("");
  }, [tick]);

  const { marks, figures, states } = useMemo(() => derive(t, agents, blocks, costTick), [t, agents, blocks, costTick]);

  const contentIn = !play || (t >= 200 && t < total - 250);
  const presentCount = agents.filter((a) => states.get(a.id)?.present).length;
  const suggestions = [...marks.values()].filter((m) => m.edit && (acceptedAt == null || m.edit.at > acceptedAt)).length;
  const posted = comments.filter((c) => c.at == null || t >= c.at);
  const spend =
    agents.reduce((s, a) => s + (states.get(a.id)?.cost ?? 0), 0) +
    posted.reduce((s, c) => s + (c.at != null ? (c.cost ?? 0) : 0), 0);
  const hasCost = agents.some((a) => a.cost);

  // The thread on screen: the one the viewer opened, otherwise the newest comment posted during playback.
  const autoOpen = [...posted].reverse().find((c) => c.at != null && !closed.has(c.id));
  const open = posted.find((c) => c.id === openId) ?? (openId == null ? autoOpen : undefined);

  /* ---- anchors: every piece of text a step or comment points at gets a span */
  const anchors = useMemo(() => {
    const m = new Map<string, string[]>();
    const add = (block: string, match?: string) => {
      if (!match) return;
      const l = m.get(block) ?? [];
      if (!l.includes(match)) l.push(match);
      m.set(block, l);
    };
    for (const a of agents) for (const s of a.steps) if ("match" in s) add(s.block, s.match);
    for (const c of comments) add(c.block, c.match);
    return m;
  }, [agents, comments]);

  /** Blocks with a tracked change: their anchors are wrapped in spans, every other block keeps its text in one node. */
  const spanned = useMemo(() => {
    const set = new Set<string>();
    for (const [k, m] of marks) if (m.edit) set.add(k.split("\u0000")[0]);
    return set;
  }, [marks]);

  const rootRef = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const setEl = useCallback(
    (k: string) => (el: HTMLElement | null) => {
      if (el) els.current.set(k, el);
      else els.current.delete(k);
    },
    [],
  );

  const blockText = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of blocks) m.set(b.id, b.type === "code" ? b.code : b.type === "list" ? b.items.join("") : b.type === "figure" ? (b.text ?? "") : b.text);
    table?.rows.forEach((r, ri) => r.forEach((c, ci) => m.set(`cell:${ri}:${ci}`, cellText(c))));
    return m;
  }, [blocks, table]);
  const [pos, setPos] = useState<Record<string, Pt>>({});
  const [rects, setRects] = useState<Record<string, Rect>>({});
  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const o = root.getBoundingClientRect();
    const next: Record<string, Pt> = {};
    const nextRects: Record<string, Rect> = {};
    for (const [block, ms] of anchors) {
      if (spanned.has(block)) continue;
      const el = els.current.get(`tx:${block}`) ?? els.current.get(`b:${block}`);
      const text = blockText.get(block);
      if (!el || text == null) continue;
      for (const m of ms) {
        const i = text.indexOf(m);
        const r = i < 0 ? undefined : textRects(el, i, m.length)[0];
        if (r) nextRects[`a:${key(block, m)}`] = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
      }
    }
    for (const a of agents) {
      const tg = states.get(a.id)?.target;
      if (!tg) continue;
      if (tg.match) {
        const k = key(tg.block, tg.match);
        const plain = nextRects[`a:${k}`];
        if (plain) {
          next[a.id] = { x: plain.x, y: plain.y + plain.h - 6 };
          continue;
        }
        const el = els.current.get(tg.end ? `ins:${k}` : `a:${k}`);
        const rs = el?.getClientRects();
        if (!rs?.length) continue;
        const r = tg.end ? rs[rs.length - 1] : rs[0];
        next[a.id] = { x: (tg.end ? r.right : r.left) - o.left, y: r.bottom - o.top - 5 };
      } else {
        const r = els.current.get(`fig:${tg.block}`)?.getBoundingClientRect();
        if (r) next[a.id] = { x: r.left - o.left + r.width * tg.x, y: r.top - o.top + r.height * tg.y };
      }
    }
    for (const c of comments) {
      const el = c.match ? els.current.get(`a:${key(c.block, c.match)}`) : els.current.get(`b:${c.block}`);
      const r = c.match ? el?.getClientRects()[0] : el?.getBoundingClientRect();
      if (r) next[`c:${c.id}`] = { x: 0, y: r.top - o.top };
    }
    // Keep every cursor inside the card (text scrolled out of a code block on a narrow card would park it outside).
    for (const a of agents) if (next[a.id]) next[a.id].x = Math.min(next[a.id].x, Math.max(0, o.width - 20));
    setRects((prev) => {
      const ks = Object.keys(nextRects);
      if (
        ks.length === Object.keys(prev).length &&
        ks.every((k) => prev[k] && Math.abs(prev[k].x - nextRects[k].x) < 0.5 && Math.abs(prev[k].y - nextRects[k].y) < 0.5 && Math.abs(prev[k].w - nextRects[k].w) < 0.5)
      )
        return prev;
      return nextRects;
    });
    setPos((prev) => {
      const ks = Object.keys(next);
      if (
        ks.length === Object.keys(prev).length &&
        ks.every((k) => prev[k] && Math.abs(prev[k].x - next[k].x) < 0.5 && Math.abs(prev[k].y - next[k].y) < 0.5)
      )
        return prev;
      return next;
    });
  }, [agents, comments, states, anchors, spanned, blockText]);

  useLayoutEffect(measure);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(root);
    let live = true;
    document.fonts?.ready.then(() => live && measure());
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [measure]);

  /* ---- text with anchors, selections and tracked changes */
  const renderText = (blockId: string, text: string) => {
    if (!spanned.has(blockId)) return text;
    const found = (anchors.get(blockId) ?? [])
      .map((m) => ({ m, i: text.indexOf(m) }))
      .filter((f) => f.i >= 0)
      .sort((p, q) => p.i - q.i);
    const out: ReactNode[] = [];
    let at = 0;
    for (const f of found) {
      if (f.i < at) continue;
      if (f.i > at) out.push(<Fragment key={at}>{text.slice(at, f.i)}</Fragment>);
      const k = key(blockId, f.m);
      const mk = marks.get(k);
      const edit = mk?.edit;
      const accepted = !!edit && acceptedAt != null && edit.at <= acceptedAt;
      out.push(
        <span key={k} ref={setEl(`a:${k}`)}>
          {mk?.caret === "start" && <Caret />}
          {edit ? (
            <>
              {!accepted && <del className="text-[#5d5d63] decoration-[#6b6b71] decoration-1">{f.m}</del>}
              <ins
                ref={setEl(`ins:${k}`)}
                className={cn(
                  "no-underline transition-colors duration-500",
                  !accepted &&
                    edit.typed > 0 &&
                    "rounded-[0.1875rem] bg-white/[0.08] text-white underline decoration-white/90 decoration-1 underline-offset-[0.1875rem]",
                )}
              >
                {edit.text.slice(0, accepted ? edit.text.length : edit.typed)}
              </ins>
              {mk?.caret === "end" && <Caret />}
            </>
          ) : (
            <span className={cn("rounded-[0.1875rem] transition-colors duration-200", mk?.selected && "bg-white/[0.14]")}>{f.m}</span>
          )}
        </span>,
      );
      at = f.i + f.m.length;
    }
    if (at < text.length) out.push(<Fragment key="tail">{text.slice(at)}</Fragment>);
    return out;
  };

  const acceptAll = () => {
    if (!suggestions) return;
    onAcceptAll?.(suggestions);
    setAcceptedAt(t);
  };

  const sendReply = (c: CursorComment) => {
    const v = draft.trim();
    if (!v) return;
    setReplies((r) => ({ ...r, [c.id]: [...(r[c.id] ?? []), v] }));
    setDraft("");
    onReply?.(c.id, v);
  };

  const closeThread = (c: CursorComment) => {
    setOpenId(null);
    setClosed((s) => new Set(s).add(c.id));
  };

  const agentById = (id: string) => agents.find((a) => a.id === id);
  const ordered = [...agents].sort((p, q) => (states.get(p.id)?.joinedAt ?? 0) - (states.get(q.id)?.joinedAt ?? 0));

  /* Selections and carets over text that keeps its single text node */
  const presence = (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {agents.flatMap((a) => {
        const st = states.get(a.id)!;
        const tg = st.target;
        if (!st.present || !tg?.match || tg.end) return [];
        const k = key(tg.block, tg.match);
        const r = rects[`a:${k}`];
        if (!r || spanned.has(tg.block)) return [];
        const sel = marks.get(k)?.selected;
        return [
          sel && (
            <span
              key={`s-${cycle}-${a.id}`}
              className="absolute rounded-[3px] bg-[#e4e4e7]/16 light:bg-[#1f1f22]/16 animate-[ui-fade_0.22s_ease_both]"
              style={{ left: r.x - 1, top: r.y, width: r.w + 2.5, height: r.h, opacity: focus && focus !== a.id ? 0.25 : undefined }}
            />
          ),
          <span
            key={`c-${cycle}-${a.id}`}
            className="absolute w-[1.5px] rounded-[1px] bg-[#e4e4e7] light:bg-[#1f1f22] animate-[ui-agent-cursors-blink_1.1s_steps(1)_infinite]"
            style={{ left: r.x - 0.5, top: r.y, height: r.h, opacity: focus && focus !== a.id ? 0.25 : undefined }}
          />,
        ];
      })}
    </div>
  );

  const cursors = (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
      {ordered.map((a, i) => {
        const st = states.get(a.id)!;
        const p = pos[a.id];
        if (!p || t < st.joinedAt) return null;
        const shown = st.present && contentIn;
        const fast = !!st.target && (st.target.end || figures.get(st.target.block)?.handles);
        return (
          <div
            key={`${cycle}-${a.id}`}
            className="absolute top-0 left-0"
            style={{
              zIndex: i + 1,
              transform: `translate(${p.x}px, ${p.y}px)`,
              ["--cx" as string]: `${p.x}px`,
              opacity: shown ? (focus && focus !== a.id ? 0.25 : 1) : 0,
              transition: play ? `transform ${fast ? 140 : 520}ms ${fast ? "linear" : "cubic-bezier(0.22, 1, 0.36, 1)"}, opacity 250ms` : undefined,
            }}
          >
            <div className="animate-[ui-pop_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both]">
              <CursorArrow />
              <CursorLabel agent={a} state={st} money={money} quiet={!!focus && focus !== a.id} />
            </div>
          </div>
        );
      })}
    </div>
  );

  const pad = "px-11";

  return (
    <Tabs.Root {...props} activationMode="manual" value={table ? view : "doc"} onValueChange={(v) => setView(v as "doc" | "table")} className={cn("@container w-[43.75rem] max-w-full", className)}>
      <Keyframes />
      {table && (
        <Tabs.List aria-label={l.view} className="mb-1.5 flex gap-1.5">
          {(["doc", "table"] as const).map((v) => (
            <Tabs.Trigger
              key={v}
              value={v}
              className="h-7 rounded-[6px] bg-white/6 px-2.5 text-[13px] font-medium text-white/50 light:text-black/60 transition-[color,background-color,box-shadow] duration-[160ms] hover:text-fg data-[state=active]:bg-card data-[state=active]:text-fg data-[state=active]:ring-card"
            >
              {tabLabels[v]}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      )}

      <div className="relative">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-xl [box-shadow:0_0_0_1px_rgb(255_255_255/0.09),0_1px_2px_rgb(0_0_0/0.043),0_2px_10px_rgb(0_0_0/0.05)]"
        />
        <div ref={rootRef} className="relative min-h-[620px] rounded-xl bg-card">
          {/* Header */}
          <div className="flex h-11 items-center pr-2.5 pl-3.5 @max-[40rem]:h-auto @max-[40rem]:min-h-11 @max-[40rem]:flex-wrap @max-[40rem]:gap-y-1 @max-[40rem]:py-1.5">
            <FileText aria-hidden className="size-4 shrink-0 text-subtle" strokeWidth={1.75} />
            <span className="ml-2 min-w-0 flex-1 truncate text-[13px] leading-4 font-medium text-subtle">{path}</span>
            <div role="group" aria-label={l.agents} className="flex shrink-0 items-center gap-[3px]">
              {agents.map((a) => (
                <AgentAvatar
                  key={a.id}
                  agent={a}
                  state={
                    // An agent whose comment was just posted stays lit even after its cursor has left.
                    posted.some((c) => c.at != null && c.agentId === a.id) ? { ...states.get(a.id)!, present: true } : states.get(a.id)!
                  }
                  dimmed={!!focus && focus !== a.id}
                  pressed={focus === a.id}
                  labels={l}
                  legacyAway={labelOverrides?.away !== undefined && labelOverrides.absent === undefined}
                  onClick={() => {
                    const next = focus === a.id ? null : a.id;
                    setFocus(next);
                    onAgentSelect?.(next ? a : null);
                  }}
                />
              ))}
            </div>
            <span className="relative -top-px ml-2 shrink-0 text-[12px] leading-[15px] text-subtle tabular-nums">
              {suggestions > 0 ? l.suggestions(suggestions) : l.present(presentCount)}
              {hasCost && spend > 0 && <b className="ml-2 font-medium text-white">{money(spend)}</b>}
            </span>
            <button
              type="button"
              disabled={!suggestions}
              onClick={acceptAll}
              className="ml-2 h-7 shrink-0 rounded-[6px] bg-white/92 px-2.5 text-[13px] font-medium text-[#141416] light:bg-white/88 light:text-[#fcfcfc] transition-[background-color,transform] duration-200 ease-out-quint hover:bg-white active:scale-[0.97] disabled:bg-white/18 disabled:text-[#141416]/88 light:disabled:text-[#fcfcfc]"
            >
              {acceptLabel}
            </button>
          </div>

          {/* Document */}
          <Tabs.Content value="doc" forceMount className="outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/60 data-[state=inactive]:hidden">
            <div
              key={cycle}
              className={cn(
                pad,
                "pt-[34px] pb-7 transition-opacity duration-300 animate-[ui-in_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-blur:2px] [--in-y:4px]",
                contentIn ? "opacity-100" : "opacity-0",
              )}
            >
              {blocks.map((b, i) => {
                const prev = blocks[i - 1];
                const gap = !prev
                  ? ""
                  : b.type === "heading"
                    ? b.level === 2
                      ? "mt-7"
                      : "mt-[26px]"
                    : prev.type === "heading"
                      ? prev.level === 2
                        ? "mt-[11px]"
                        : "mt-3.5"
                      : "mt-4";
                if (b.type === "heading") {
                  const H = b.level === 2 ? "h4" : "h3";
                  return (
                    <H
                      key={b.id}
                      ref={setEl(`b:${b.id}`)}
                      className={cn(
                        gap,
                        b.level === 2 ? "text-[14.5px] leading-[17px] font-medium tracking-[-0.145px]" : "text-[20px] leading-6 font-medium tracking-[-0.2px]",
                        b.muted ? "text-white/50 light:text-black/60" : "text-white",
                      )}
                    >
                      {renderText(b.id, b.text)}
                    </H>
                  );
                }
                if (b.type === "paragraph")
                  return (
                    <p
                      key={b.id}
                      ref={setEl(`b:${b.id}`)}
                      className={cn(gap, "text-[13.5px] leading-[22px]", b.muted ? "text-white/50 light:text-black/60" : "text-white/70")}
                    >
                      {renderText(b.id, b.text)}
                    </p>
                  );
                if (b.type === "list")
                  return (
                    <ul key={b.id} ref={setEl(`b:${b.id}`)} className={cn(gap, "list-disc space-y-1 pl-5 text-[13.5px] leading-[22px] text-white/70 marker:text-white/30")}>
                      {b.items.map((it) => (
                        <li key={it}>{it}</li>
                      ))}
                    </ul>
                  );
                if (b.type === "code")
                  return (
                    <pre
                      key={b.id}
                      ref={setEl(`b:${b.id}`)}
                      className={cn(gap, "overflow-x-auto rounded-[8px] bg-white/4 px-3.5 py-3 text-[12px] leading-[19px] text-white/90 ring-inset-soft")}
                    >
                      <code className="[font-family:ui-monospace,SFMono-Regular,Menlo,monospace]">{renderText(b.id, b.code)}</code>
                    </pre>
                  );
                const f = figures.get(b.id)!;
                return (
                  <div key={b.id} ref={setEl(`b:${b.id}`)} className={cn(gap, "flex items-start gap-6 @max-[34rem]:flex-col @max-[34rem]:gap-3")}>
                    <div
                      ref={setEl(`fig:${b.id}`)}
                      role="img"
                      aria-label={b.alt}
                      className="relative shrink-0 overflow-visible rounded-[8px] bg-white/5"
                      style={{ width: f.width, height: b.height }}
                    >
                      {b.media ? (
                        <div className="absolute inset-0 overflow-hidden rounded-lg [&>*]:size-full [&>*]:object-cover">{b.media}</div>
                      ) : (
                        <span
                          aria-hidden
                          className="absolute inset-0 rounded-[8px] bg-[linear-gradient(100deg,transparent_20%,rgb(255_255_255/0.06)_50%,transparent_80%)] bg-[length:200%_100%] animate-[ui-agent-cursors-shimmer_1.6s_linear_infinite]"
                        />
                      )}
                      <span
                        aria-hidden
                        className={cn(
                          "pointer-events-none absolute -inset-px rounded-[0.1875rem] border-[1.5px] border-white/90 transition-opacity",
                          f.selected ? "opacity-100" : "opacity-0",
                        )}
                      />
                      {f.handles && (
                        <>
                          {["-top-1 -left-1", "-top-1 -right-1", "-bottom-1 -left-1", "-bottom-1 -right-1"].map((p) => (
                            <span key={p} aria-hidden className={cn("absolute size-2 rounded-[0.15625rem] border-[1.5px] border-white bg-[#232325]", p)} />
                          ))}
                          <span
                            aria-hidden
                            className="absolute bottom-[0.6875rem] left-1/2 -translate-x-1/2 rounded-[0.25rem] bg-white/80 px-[0.4375rem] text-[0.6875rem] leading-[1.125rem] font-medium whitespace-nowrap text-white tabular-nums"
                          >
                            {Math.round(f.width * pixelRatio)} × {Math.round(b.height * pixelRatio)}
                          </span>
                        </>
                      )}
                    </div>
                    {b.text && (
                      <p ref={setEl(`tx:${b.id}`)} className="min-w-0 flex-1 text-[13.5px] leading-[22px] text-white/70">
                        {renderText(b.id, b.text)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {activeView === "doc" && presence}

          {/* Comment threads beside the page: a pin that grows into the thread */}
          {posted.map((c) => {
            const p = pos[`c:${c.id}`];
            const a = agentById(c.agentId);
            if (!p || !a) return null;
            const expanded = open?.id === c.id || peek === c.id;
            const typing = c.at != null && play && open?.id === c.id;
            return (
              <div
                key={`${cycle}-${c.id}`}
                data-open={expanded || undefined}
                onPointerEnter={() => setPeek(c.id)}
                onPointerLeave={() => setPeek((v) => (v === c.id ? null : v))}
                onFocus={(e) => (e.target as HTMLElement).matches(":focus-visible") && setPeek(c.id)}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setPeek((v) => (v === c.id ? null : v))}
                onKeyDown={(e) => e.key === "Escape" && closeThread(c)}
                className={cn(
                  "absolute left-[18px] z-30 overflow-hidden bg-[#f4f4f5] text-[#141416] light:bg-[#141416] light:text-[#fff] [interpolate-size:allow-keywords] [transition:width_0.34s_cubic-bezier(0.32,0.72,0.24,1),height_0.34s_cubic-bezier(0.32,0.72,0.24,1),border-radius_0.34s_cubic-bezier(0.32,0.72,0.24,1),box-shadow_0.34s_ease]",
                  expanded
                    ? "h-auto w-[248px] rounded-[10px] [box-shadow:0_0_0_1px_rgb(0_0_0/0.08),0_16px_32px_-14px_rgb(0_0_0/0.4)] light:[box-shadow:0_0_0_1px_rgb(255_255_255/0.14),0_16px_32px_-14px_rgb(0_0_0/0.4)]"
                    : "size-7 rounded-[14px] [box-shadow:0_0_0_1px_rgb(0_0_0/0.08),0_8px_20px_-8px_rgb(0_0_0/0.45)] light:[box-shadow:0_0_0_1px_rgb(255_255_255/0.14),0_8px_20px_-8px_rgb(0_0_0/0.45)]",
                  !contentIn && "invisible",
                )}
                style={{ top: p.y - 16 }}
              >
                <span
                  className={cn(
                    "absolute grid place-items-center [transition:top_0.34s_cubic-bezier(0.32,0.72,0.24,1),left_0.34s_cubic-bezier(0.32,0.72,0.24,1),width_0.34s_cubic-bezier(0.32,0.72,0.24,1),height_0.34s_cubic-bezier(0.32,0.72,0.24,1)] [&>svg]:size-full",
                    expanded ? "top-2.5 left-[11px] size-3" : "top-[7px] left-[7px] size-3.5",
                  )}
                >
                  {a.icon}
                </span>
                <button
                  type="button"
                  aria-label={l.commentBy(a.name, c.text)}
                  aria-expanded={expanded}
                  onClick={() => (open?.id === c.id ? closeThread(c) : setOpenId(c.id))}
                  className="absolute inset-0 rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-[#141416]/40"
                />
                <div
                  role="group"
                  aria-label={l.commentBy(a.name)}
                  className={cn(
                    "pointer-events-none relative w-[248px] origin-top-left px-[11px] pt-[9px] pb-[9px]",
                    expanded
                      ? "opacity-100 [transition:opacity_0.2s_ease_0.14s]"
                      : "[transform:scale(0.1129)] opacity-0 [transition:opacity_0.2s_ease,transform_0s_0.2s]",
                  )}
                >
                  <div className="flex h-[15px] items-center pl-[19px]">
                    <b className="min-w-0 flex-1 truncate text-[12px] leading-[15px] font-medium">{a.name}</b>
                    <span className="-mr-0.5 text-[12px] leading-[15px] text-[#141416]/60 light:text-[#fff]/60">{c.time ?? l.now}</span>
                  </div>
                  <p className="mt-[3px] min-h-5 text-[13px] leading-5 text-[#141416]/86 light:text-[#fff]/86">
                    {typing ? c.text.slice(0, Math.max(0, Math.floor((t - c.at! - 200) / 28))) : c.text}
                  </p>
                  {(replies[c.id] ?? []).map((r, i) => (
                    <p key={i} className="mt-1 border-t border-black/[0.07] pt-1 text-[13px] leading-5 text-[#141416]/86 light:border-[#fff]/10 light:text-[#fff]/86">
                      <span className="font-medium text-[#141416] light:text-[#fff]">{l.you}</span> {r}
                    </p>
                  ))}
                  <form
                    className="mt-2 flex gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendReply(c);
                    }}
                  >
                    <input
                      aria-label={l.replyTo(a.name)}
                      placeholder={l.reply}
                      value={openId === c.id || peek === c.id ? draft : ""}
                      onChange={(e) => setDraft(e.target.value)}
                      className="pointer-events-auto h-7 min-w-0 flex-1 rounded-[6px] bg-black/8 px-2 text-[13px] text-[#141416] [box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.08)] light:bg-[#fff]/8 light:text-[#fff] light:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.08)] light:placeholder:text-[#fff]/45 outline-none placeholder:text-[#141416]/45 focus-visible:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.3)]"
                    />
                    <button
                      type="submit"
                      aria-label={draft.trim() ? l.sendReply : l.resolve}
                      onClick={(e) => {
                        if (!draft.trim()) {
                          e.preventDefault();
                          closeThread(c);
                        }
                      }}
                      className="pointer-events-auto grid size-7 shrink-0 place-items-center rounded-[6px] bg-[#141416] text-[#f4f4f5] light:bg-[#f4f4f5] light:text-[#141416] outline-none focus-visible:ring-2 focus-visible:ring-[#141416]/40"
                    >
                      <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
                    </button>
                  </form>
                </div>
              </div>
            );
          })}

          {activeView === "doc" && cursors}
        </Tabs.Content>

        {table && (
          <Tabs.Content value="table" forceMount className="outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/60 data-[state=inactive]:hidden">
            <div className="px-11 pt-[34px] pb-11 animate-[ui-in_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-blur:2px] [--in-y:4px]">
              {table.title && <h3 className="text-[20px] leading-6 font-medium tracking-[-0.2px] text-white">{table.title}</h3>}
              <div className={cn("overflow-hidden rounded-[10px] ring-card", table.title && "mt-3.5")}>
                <table className="w-full table-fixed border-collapse [border-style:hidden] text-left">
                  <colgroup>
                    {table.columns.map((c, i) => (
                      <col key={c} style={i === 0 ? { width: "38%" } : undefined} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr>
                      {table.columns.map((c) => (
                        <th key={c} scope="col" className="h-10 border border-white/8 px-3 align-middle text-[12px] leading-[15px] font-normal text-subtle">
                          <span>{c}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((r, ri) => (
                      <tr key={`${cycle}-${ri}`} className="animate-[ui-agent-cursors-row_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]">
                        {r.map((cell, ci) => (
                          <td key={ci} className="h-10 border border-white/8 px-3 align-middle text-[13px] leading-4 text-fg">
                            {typeof cell === "string" ? (
                              <span ref={setEl(`b:cell:${ri}:${ci}`)}>{cell}</span>
                            ) : (
                              <span className={cn("inline-flex h-5 items-center rounded-[5px] px-[7px] text-[11.5px] leading-[14px] font-medium", PILL[cell.tone ?? "neutral"])}>
                                <span ref={setEl(`b:cell:${ri}:${ci}`)}>{cell.text}</span>
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={table.columns.length} className="h-10 border border-white/8 p-0">
                        {onAddRow ? (
                          <button
                            type="button"
                            onClick={onAddRow}
                            className="flex h-10 w-full items-center gap-2 px-3.5 text-[13px] leading-4 font-medium text-subtle transition-colors outline-none hover:text-fg focus-visible:bg-white/4"
                          >
                            <Plus aria-hidden className="size-3.5" strokeWidth={1.75} />
                            {l.addRow}
                          </button>
                        ) : (
                          <span className="flex h-10 items-center gap-2 px-3.5 text-[13px] leading-4 font-medium text-subtle">
                            <Plus aria-hidden className="size-3.5" strokeWidth={1.75} />
                            {l.addRow}
                          </span>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            {activeView === "table" && presence}
            {activeView === "table" && cursors}
          </Tabs.Content>
        )}
        <span role="status" className="sr-only absolute top-full left-0 m-0" />
        </div>
      </div>
    </Tabs.Root>
  );
}
