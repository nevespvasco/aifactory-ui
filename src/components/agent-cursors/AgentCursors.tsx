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
import { Check, FileText } from "lucide-react";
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
  | { id: string; type: "code"; code: string };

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
  /** Spend shown in the label: `base` when it joins plus `perSecond` while it is present. */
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

export interface CursorTable {
  /** Column headers. */
  columns: string[];
  /** Rows of cells, same order as `columns`. */
  rows: string[][];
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
  /** Accessible name of a comment pin and of its open thread. */
  commentBy: (name: string) => string;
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
  /** Override any UI text. */
  labels?: Partial<AgentCursorsLabels>;
}

/* ---------------------------------------------------------------- derive */

const defaultLabels: AgentCursorsLabels = {
  view: "View",
  agents: "Agents",
  here: "here",
  away: "away",
  agentStatus: (name, status) => `${name}: ${status}`,
  agentTitle: (name, status) => `${name}${status ? ` – ${status}` : ""}`,
  suggestions: (n) => `${n} ${n === 1 ? "suggestion" : "suggestions"}`,
  present: (n) => `${n} here`,
  commentBy: (name) => `Comment by ${name}`,
  now: "now",
  you: "You",
  reply: "Reply",
  sendReply: "Send reply",
  resolve: "Resolve",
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

function derive(t: number, agents: CursorAgent[], blocks: CursorDocBlock[]) {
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
      st.cost = a.cost.base + (a.cost.perSecond * (Math.min(t, leftAt) - joinedAt)) / 1000;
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

function CursorArrow() {
  return (
    <svg aria-hidden width="18" height="20" viewBox="0 0 18 20" className="absolute -top-px -left-px drop-shadow-[0_1px_2px_rgb(0_0_0/0.45)]">
      <path d="M2.2 2.400v15.600l4.400-5 8.600-1.100Z" fill="#dedee2" stroke="#dedee2" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function AgentAvatar({
  agent,
  state,
  dimmed,
  pressed,
  spin,
  labels: t,
  onClick,
}: {
  agent: CursorAgent;
  state: AgentState;
  dimmed: boolean;
  pressed: boolean;
  spin: boolean;
  labels: AgentCursorsLabels;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={t.agentStatus(agent.name, state.present ? state.status || t.here : t.away)}
      title={t.agentTitle(agent.name, state.present && state.status ? state.status : null)}
      disabled={!state.present}
      onClick={onClick}
      className={cn(
        "relative grid size-[1.4375rem] shrink-0 place-items-center rounded-full transition-[opacity,background-color] duration-300 ease-out-quint",
        state.present ? "bg-[#29292b] hover:bg-[#343437]" : "opacity-45",
        dimmed && "opacity-40",
        pressed && "bg-[#3a3a3d]",
      )}
    >
      <span className={cn("grid size-3 place-items-center transition-transform duration-300 ease-out-quint [&>svg]:size-full", !state.present && "scale-[0.85]")}>
        {agent.icon}
      </span>
      <svg
        aria-hidden
        viewBox="0 0 23 23"
        className={cn(
          "absolute inset-0 size-full -rotate-90 transition-opacity duration-300",
          state.present ? "opacity-100" : "opacity-0",
          state.present && spin && "animate-spin [animation-duration:2.6s]",
        )}
      >
        <circle cx="11.5" cy="11.5" r="10.75" fill="none" stroke="#a0a0a6" strokeWidth="1" strokeLinecap="round" strokeDasharray="50 17.5" />
      </svg>
    </button>
  );
}

function CursorLabel({ agent, state, money }: { agent: CursorAgent; state: AgentState; money: (amount: number) => string }) {
  const muted = agent.tone === "muted";
  // Narrow cards: the label slides left so it never leaves the card (--cx is the cursor x, set by the caller).
  return (
    <div className="absolute top-[1.125rem] left-[0.875rem] isolate animate-slide-up whitespace-nowrap [animation-delay:120ms] @max-[43.5rem]:[translate:min(0px,calc(100cqw-var(--cx,0px)-100%-1.5rem))_0]">
      <span aria-hidden className="absolute inset-x-3 -bottom-1 -z-20 h-4 rounded-full bg-linear-to-r from-[#ff5aa5] via-[#9d6bff] to-[#4a8dff] opacity-60 blur-[0.4375rem]" />
      <span aria-hidden className="absolute inset-0 -z-10 translate-y-[1.5px] rounded-[0.5625rem] bg-linear-to-r from-[#ff7ab6] via-[#a77bff] to-[#5b9bff]" />
      <div className={cn("rounded-[0.5625rem] px-[0.5625rem] pt-[0.25rem] pb-[0.3125rem] shadow-[0_4px_14px_rgb(0_0_0/0.35)]", muted ? "bg-[#cfcfd2]" : "bg-[#f8f8f9]")}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[0.75rem] leading-[1.125rem] font-medium text-[#1b1b1d]">{agent.name}</span>
          {agent.cost && (
            <span className={cn("rounded-[0.25rem] px-[0.3125rem] text-[0.6875rem] leading-[1rem] text-[#2c2c2f] tabular-nums", muted ? "bg-[#bcbcc0]" : "bg-[#e6e6e9]")}>
              {money(state.cost)}
            </span>
          )}
        </div>
        {state.status && <div className="text-[0.725rem] leading-[1.03125rem] text-[#48484d]">{state.status}</div>}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- component */

interface Pt {
  x: number;
  y: number;
}

/**
 * A shared document that several agents edit at once: live cursors with a status and spend label,
 * selections, tracked suggestions typed letter by letter, image resizing and comments beside the page.
 */
export function AgentCursors({
  path,
  blocks,
  agents,
  comments = [],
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
  currency = "$",
  locale,
  formatCost,
  acceptLabel = "Accept all",
  pixelRatio = 2,
  onAcceptAll,
  onAgentSelect,
  onReply,
  labels: labelOverrides,
  className,
  ...props
}: AgentCursorsProps) {
  const l = { ...defaultLabels, ...labelOverrides };
  const [view, setView] = useControllableState<"doc" | "table">({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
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

  const t = play ? tick * TICK : (time ?? end + 1000);

  useEffect(() => {
    setTick(0);
    setAcceptedAt(null);
  }, [play, agents, blocks, comments]);

  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => {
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

  const { marks, figures, states } = useMemo(() => derive(t, agents, blocks), [t, agents, blocks]);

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

  const rootRef = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const setEl = useCallback(
    (k: string) => (el: HTMLElement | null) => {
      if (el) els.current.set(k, el);
      else els.current.delete(k);
    },
    [],
  );

  const [pos, setPos] = useState<Record<string, Pt>>({});
  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const o = root.getBoundingClientRect();
    const next: Record<string, Pt> = {};
    for (const a of agents) {
      const tg = states.get(a.id)?.target;
      if (!tg) continue;
      if (tg.match) {
        const k = key(tg.block, tg.match);
        const el = els.current.get(tg.end ? `ins:${k}` : `a:${k}`);
        const rects = el?.getClientRects();
        if (!rects?.length) continue;
        const r = tg.end ? rects[rects.length - 1] : rects[0];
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
    setPos((prev) => {
      const ks = Object.keys(next);
      if (
        ks.length === Object.keys(prev).length &&
        ks.every((k) => prev[k] && Math.abs(prev[k].x - next[k].x) < 0.5 && Math.abs(prev[k].y - next[k].y) < 0.5)
      )
        return prev;
      return next;
    });
  }, [agents, comments, states]);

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

  return (
    <Tabs.Root {...props} value={table ? view : "doc"} onValueChange={(v) => setView(v as "doc" | "table")} className={cn("@container w-[43.875rem] max-w-full", className)}>
      {table && (
        <Tabs.List aria-label={l.view} className="mb-[0.3125rem] flex gap-1.5">
          {(["doc", "table"] as const).map((v) => (
            <Tabs.Trigger
              key={v}
              value={v}
              className="h-7 rounded-lg border border-transparent bg-[#29292b] px-[0.625rem] text-[0.78125rem] font-medium text-[#8e8e94] transition-colors duration-150 ease-out-quint hover:text-fg data-[state=active]:border-line data-[state=active]:bg-[#1c1c1e] data-[state=active]:text-fg"
            >
              {tabLabels[v]}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      )}

      <div ref={rootRef} className="relative rounded-xl border border-line bg-[#1c1c1e]">
        {/* Header */}
        <div className="flex h-11 items-center border-b border-line pr-[0.625rem] pl-4 @max-[40rem]:h-auto @max-[40rem]:min-h-11 @max-[40rem]:flex-wrap @max-[40rem]:gap-y-1 @max-[40rem]:py-1.5">
          <FileText aria-hidden className="size-[0.875rem] shrink-0 text-[#77777d]" strokeWidth={1.75} />
          <span className="ml-[0.5625rem] min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-[#8a8a90]">{path}</span>
          <div role="group" aria-label={l.agents} className="flex shrink-0 items-center gap-1">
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
                spin={play}
                labels={l}
                onClick={() => {
                  const next = focus === a.id ? null : a.id;
                  setFocus(next);
                  onAgentSelect?.(next ? a : null);
                }}
              />
            ))}
          </div>
          <span role="status" className="ml-[0.5625rem] shrink-0 text-[0.78125rem] text-[#77777d] tabular-nums">
            {suggestions > 0 ? l.suggestions(suggestions) : l.present(presentCount)}
          </span>
          {hasCost && spend > 0 && (
            <span className="ml-2 shrink-0 text-[0.8125rem] font-semibold text-fg tabular-nums">
              {money(spend)}
            </span>
          )}
          <button
            type="button"
            disabled={!suggestions}
            onClick={acceptAll}
            className="ml-2 h-7 shrink-0 rounded-lg bg-[#f4f4f5] px-[0.625rem] text-[0.8125rem] font-medium text-[#1c1c1e] transition-[background-color,color,transform] duration-200 ease-out-quint hover:bg-white active:scale-[0.97] disabled:bg-[#38383b] disabled:text-[#6f6f75]"
          >
            {acceptLabel}
          </button>
        </div>

        {/* Document */}
        <Tabs.Content value="doc" className="outline-none">
          <div
            className={cn(
              "px-[2.75rem] pt-8 pb-7 transition-[opacity,filter] duration-300 ease-out-quint",
              contentIn ? "opacity-100 blur-none" : "opacity-0 blur-[0.1875rem]",
            )}
          >
            {blocks.map((b, i) => {
              const prev = blocks[i - 1];
              const gap = !prev
                ? ""
                : b.type === "heading"
                  ? "mt-[1.625rem]"
                  : prev.type === "heading"
                    ? prev.level === 2
                      ? "mt-2"
                      : "mt-3"
                    : "mt-4";
              if (b.type === "heading") {
                const H = b.level === 2 ? "h4" : "h3";
                return (
                  <H
                    key={b.id}
                    ref={setEl(`b:${b.id}`)}
                    className={cn(
                      gap,
                      b.level === 2 ? "text-[0.90625rem] leading-[1.375rem] font-medium" : "text-[1.25rem] leading-7 font-medium tracking-[-0.012em]",
                      b.muted ? "text-[#6c6c72]" : "text-[#f4f4f5]",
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
                    className={cn(gap, "text-[0.84375rem] leading-[1.375rem]", b.muted ? "text-[#66666c]" : "text-[#c2c2c7]")}
                  >
                    {renderText(b.id, b.text)}
                  </p>
                );
              if (b.type === "code")
                return (
                  <pre
                    key={b.id}
                    ref={setEl(`b:${b.id}`)}
                    className={cn(gap, "overflow-x-auto rounded-lg border border-line bg-[#222224] px-[0.875rem] py-[0.6875rem] font-mono text-[0.78125rem] leading-[1.1875rem] text-[#c2c2c7]")}
                  >
                    <code>{renderText(b.id, b.code)}</code>
                  </pre>
                );
              const f = figures.get(b.id)!;
              return (
                <div key={b.id} ref={setEl(`b:${b.id}`)} className={cn(gap, "flex items-start gap-6 @max-[34rem]:flex-col @max-[34rem]:gap-3")}>
                  <div
                    ref={setEl(`fig:${b.id}`)}
                    role="img"
                    aria-label={b.alt}
                    className="relative shrink-0 overflow-visible rounded-lg bg-linear-to-br from-[#2b2b2d] to-[#39393b]"
                    style={{ width: f.width, height: b.height }}
                  >
                    {b.media && <div className="absolute inset-0 overflow-hidden rounded-lg [&>*]:size-full [&>*]:object-cover">{b.media}</div>}
                    <span
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute -inset-px rounded-[0.1875rem] border-[1.5px] border-white/90 transition-opacity duration-150",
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
                  {b.text && <p className="min-w-0 flex-1 text-[0.84375rem] leading-[1.375rem] text-[#c2c2c7]">{renderText(b.id, b.text)}</p>}
                </div>
              );
            })}
          </div>

          {/* Comment pins beside the page */}
          {posted.map((c) => {
            const p = pos[`c:${c.id}`];
            const a = agentById(c.agentId);
            if (!p || !a || open?.id === c.id) return null;
            return (
              <button
                key={c.id}
                type="button"
                aria-label={l.commentBy(a.name)}
                aria-expanded={false}
                onClick={() => setOpenId(c.id)}
                className={cn(
                  "absolute left-[1.1875rem] grid size-7 place-items-center rounded-full rounded-bl-[0.3125rem] bg-[#f8f8f9] shadow-[0_2px_8px_rgb(0_0_0/0.4)] transition-[opacity,transform] duration-300 ease-out-quint hover:scale-110",
                  contentIn ? "opacity-100" : "opacity-50",
                )}
                style={{ top: p.y - 16 }}
              >
                <span className="grid size-[0.8125rem] place-items-center [&>svg]:size-full">{a.icon}</span>
              </button>
            );
          })}

          {/* Open thread */}
          {open && pos[`c:${open.id}`] && agentById(open.agentId) && (
              <div
                key={`${cycle}-${open.id}`}
                role="dialog"
                aria-label={l.commentBy(agentById(open.agentId)!.name)}
                onKeyDown={(e) => e.key === "Escape" && closeThread(open)}
                className="absolute left-[1.125rem] z-30 w-[15.375rem] origin-top-left animate-pop-in rounded-[0.6875rem] bg-[#f8f8f9] p-[0.6875rem] pt-[0.5625rem] text-[#1b1b1d] shadow-[0_10px_30px_-6px_rgb(0_0_0/0.6),0_2px_6px_rgb(0_0_0/0.3)]"
                style={{ top: pos[`c:${open.id}`].y - (open.match ? 20 : -18) }}
              >
                <div className="flex h-[1.125rem] items-center gap-2">
                  <span className="grid size-3 shrink-0 place-items-center [&>svg]:size-full">{agentById(open.agentId)!.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-[0.78125rem] font-medium">{agentById(open.agentId)!.name}</span>
                  <span className="text-[0.75rem] text-[#9a9aa0]">{open.time ?? l.now}</span>
                </div>
                <p className="mt-1 min-h-[1.125rem] text-[0.78125rem] leading-[1.125rem] text-[#3a3a3f]">
                  {open.at != null && play ? open.text.slice(0, Math.max(0, Math.floor((t - open.at - 200) / 28))) : open.text}
                </p>
                {(replies[open.id] ?? []).map((r, i) => (
                  <p key={i} className="mt-1 border-t border-black/[0.07] pt-1 text-[0.78125rem] leading-[1.125rem] text-[#3a3a3f]">
                    <span className="font-medium text-[#1b1b1d]">{l.you}</span> {r}
                  </p>
                ))}
                <form
                  className="mt-[0.5625rem] flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendReply(open);
                  }}
                >
                  <input
                    aria-label={l.reply}
                    placeholder={l.reply}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="h-7 min-w-0 flex-1 rounded-[0.4375rem] border border-[#cfcfd3] bg-[#e5e5e8] px-2 text-[0.8125rem] text-[#1b1b1d] outline-none placeholder:text-[#8e8e94] focus-visible:border-[#5b8def]"
                  />
                  <button
                    type="submit"
                    aria-label={draft.trim() ? l.sendReply : l.resolve}
                    onClick={(e) => {
                      if (!draft.trim()) {
                        e.preventDefault();
                        closeThread(open);
                      }
                    }}
                    className="grid size-7 shrink-0 place-items-center rounded-[0.4375rem] bg-[#111113] text-white transition-[background-color,transform] duration-150 hover:bg-[#2a2a2d] active:scale-95"
                  >
                    <Check aria-hidden className="size-[0.8125rem]" strokeWidth={2.5} />
                  </button>
                </form>
              </div>
            )}

          {/* Cursors */}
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
                    transition: play
                      ? `transform ${fast ? 140 : 520}ms ${fast ? "linear" : "cubic-bezier(0.22, 1, 0.36, 1)"}, opacity 250ms`
                      : undefined,
                  }}
                >
                  <div className="animate-pop-in">
                    <CursorArrow />
                    <CursorLabel agent={a} state={st} money={money} />
                  </div>
                </div>
              );
            })}
          </div>
        </Tabs.Content>

        {table && (
          <Tabs.Content value="table" className="px-[2.75rem] pt-7 pb-7 outline-none">
            <table className="w-full border-collapse text-left text-[0.8125rem]">
              <thead>
                <tr>
                  {table.columns.map((c) => (
                    <th key={c} scope="col" className="border-b border-line-strong px-3 py-2 text-[0.75rem] font-medium text-[#8a8a90] first:pl-0">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i} className="transition-colors hover:bg-white/[0.03]">
                    {r.map((cell, j) => (
                      <td key={j} className={cn("border-b border-line px-3 py-2 first:pl-0", j === 0 ? "font-medium text-fg" : "text-[#c2c2c7]")}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Tabs.Content>
        )}
      </div>
    </Tabs.Root>
  );
}
