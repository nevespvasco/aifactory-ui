import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { CornerDownRight, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export interface RouterTag {
  label: string;
  tone?: "neutral" | "danger" | "warning";
}

/** A cell of a 3×3 pixel glyph: `[column, row]`, both 0–2. */
export type RouterCell = readonly [number, number];

/** One agent the router weighed for a request, shown in the details panel of the request and of the routed task. */
export interface RouterCandidate {
  /** Id of a specialist in `agents` (name, glyph and colour come from it), or any other id for someone outside the map. */
  id: string;
  /** Name shown in the panel; defaults to the specialist's name, then the id. */
  name?: string;
  /** Glyph shown before the name; defaults to the specialist's icon. */
  icon?: ReactNode;
  /** Pixel glyph shown before the name (cells of a 3×3 grid, drawn in `color`); defaults to the specialist's cells. */
  cells?: RouterCell[];
  /** Colour of the confidence bar and the glyph; defaults to the specialist's colour. */
  color?: string;
  /** Router confidence for this candidate, 0–100. */
  confidence: number;
}

export interface RouterRequest {
  id: string;
  title: string;
  /** Sender / channel line, e.g. "maria@northwind.io" or "Jonas · Chat". */
  from: string;
  /** Channel icon. */
  icon?: ReactNode;
  /** First line of the message. */
  body: string;
  /** Id of the agent the router picks, or "human" to escalate. */
  routeTo: string;
  /** Router confidence, 0–100. */
  confidence: number;
  tags?: RouterTag[];
  /** What the receiving agent reports once it starts, e.g. "Refunding order #4821". */
  workingLabel?: string;
  /** Agents the router weighed, in the order the panel lists them. Their scores show once the request is routed. */
  candidates?: RouterCandidate[];
  /** Why the router picked this agent; the last line of the details panel. */
  reason?: string;
}

export interface RouterTask {
  id: string;
  title: string;
  from: string;
  icon?: ReactNode;
  confidence: number;
  tags?: RouterTag[];
  /** First line of the message, shown in the details panel. */
  body?: string;
  /** Agents the router weighed (details panel). */
  candidates?: RouterCandidate[];
  /** Why the router picked this agent (details panel). */
  reason?: string;
}

export interface RouterAgent {
  id: string;
  name: string;
  /** Glyph in the tile (used when `cells` is not set). */
  icon?: ReactNode;
  /** Pixel glyph in the tile: the lit cells of a 3×3 grid, drawn in `color`. While the agent works every cell lights and pulses. */
  cells?: RouterCell[];
  model: string;
  modelIcon?: ReactNode;
  /** Accent colour of the load bar and the pixel glyph. */
  color: string;
  /** Tasks already in the agent's queue, newest first. */
  queue?: RouterTask[];
  /** Number of queued tasks reported on the card (defaults to `queue.length`). */
  queued?: number;
  /** Load bar fill, 0–1. */
  load?: number;
  /** What the agent is doing right now. While set it shows the busy tile and this line instead of the "waiting" one; work routed to it later replaces it. */
  working?: string;
}

/** The last request the router handled, shown on the router card. */
export interface RouterLast {
  title: string;
  confidence: number;
}

/** Every UI text of the router, so it can be translated. Entries that carry values are functions. */
export interface AgentRouterLabels {
  /** Incoming-request card when the inbox is empty. */
  inboxEmpty: string;
  /** Chip on the incoming request and on the router card. */
  chips: { new: string; routing: string; idle: string };
  /** Header note while a request is being routed. */
  routingNow: string;
  /** Header counter, e.g. "3 routed". */
  routed: (count: number) => ReactNode;
  /** Status line of the incoming request while it is being routed. */
  matching: string;
  /** Status line of the incoming request while it waits. */
  inQueue: string;
  /** Router status line while it reads a request, e.g. "Reading “Refund for order #4821”". */
  reading: (title: string) => string;
  /** Router status line while idle. */
  waitingForRequests: string;
  /** Confidence next to the bar, e.g. "94% sure". */
  sure: (confidence: number) => string;
  /** Confidence when there is none yet. */
  noConfidence: string;
  /** Last-routed line when nothing was routed yet, and an agent's line when its queue is empty. */
  nothingYet: string;
  /** Accessible status of a specialist. */
  agentStatus: { working: string; idle: string };
  /** Specialist status line while it has no work. */
  waitingForWork: string;
  /** Queue count on a specialist, e.g. "2 in queue". */
  inQueueCount: (count: number) => ReactNode;
  /** Accessible name of a specialist's task queue. */
  taskQueueOf: (agentName: string) => string;
  /** Heading of a specialist's task queue. */
  taskQueue: string;
  /** Task queue when it is empty. */
  noTasks: string;
  /** Accessible name of the close button of the routing details panel. */
  closeDetails: string;
  /** Accessible name of the candidate list in the routing details panel. */
  candidates: string;
  /** Accessible reading of one candidate row of a routed task, e.g. "Tech support: 90% match". */
  candidateConfidence: (name: string, confidence: number) => string;
  /** Accessible name of the group holding the incoming request. */
  incoming: string;
  /** Accessible name of the list of specialists. */
  agents: string;
  /** Candidate score before the router has scored it. */
  noScore: string;
  /** Accessible name of a candidate row of a request still in the inbox, which sends it there. */
  sendTo: (name: string) => string;
  /**
   * Accessible name of the incoming-request card, e.g. "Refund for order #4821, maria@northwind.io, New, I was charged twice, In the queue".
   * Keep the visible words in the order shown (title, from, status, body, note) so the name contains the card's visible
   * text (WCAG 2.5.3); `confidence` is only known while the request is being routed.
   */
  requestCard: (title: string, from: string, status: string, confidence?: number, details?: { body?: string; note?: string }) => string;
  /** Accessible name of the router card and of a specialist card. */
  agentCard: (name: string, model: string, status: string, line: string) => string;
  /**
   * Accessible name of a task card in a queue, e.g. "Invoice address change, Kai · Chat, 96%, Invoice, in Billing's inbox".
   * Keep the visible words in the order shown (title, from, confidence, tags) so the name contains the card's visible text.
   */
  taskCard: (title: string, from: string, agentName: string, confidence: number, tags?: string[]) => string;
}

export interface AgentRouterProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: string;
  /** The routing agent. `cells` and `color` draw its pixel glyph (all cells light and pulse while it routes). */
  router: { name: string; icon?: ReactNode; cells?: RouterCell[]; color?: string; model: string; modelIcon?: ReactNode };
  agents: RouterAgent[];
  /** Incoming requests, handled in order. */
  requests: RouterRequest[];
  /** Requests routed so far (header counter, controlled). While set, `autoPlay` does not run. */
  routed?: number;
  /** Requests routed before mount when uncontrolled. */
  defaultRouted?: number;
  /** Called with the next routed count each time a request is routed (or the loop starts over). */
  onRoutedChange?: (routed: number) => void;
  /** Last routed request shown on the router card (controlled; `null` for none). While set, `autoPlay` does not run. */
  lastRouted?: RouterLast | null;
  /** Last routed request shown before anything happens when uncontrolled. */
  defaultLastRouted?: RouterLast | null;
  /** Called with the request just routed. */
  onLastRoutedChange?: (last: RouterLast | null) => void;
  /** @deprecated Use `defaultRouted`. */
  initialRouted?: number;
  /** @deprecated Use `defaultLastRouted`. */
  initialLast?: RouterLast;
  /** Process the inbox automatically. Only when `routed` and `lastRouted` are uncontrolled; each routing is reported through `onRoute` and the change callbacks. */
  autoPlay?: boolean;
  /** Start over when the inbox is empty. */
  loop?: boolean;
  /** Seconds a request waits before the router picks it up. */
  queueSeconds?: number;
  /** Seconds the router spends deciding. */
  routingSeconds?: number;
  /** Label of the human escalation exit. */
  humanLabel?: string;
  /** Called with each routing decision as the inbox is processed: the request and the agent it goes to (or "human"). */
  onRoute?: (request: RouterRequest, target: RouterAgent | "human") => void;
  /** Called when a row of the incoming request's details panel sends it to a candidate by hand: the request id, the request and the candidate's id. The request is then routed there. */
  onSendTo?: (requestId: string, request: RouterRequest, targetId: string) => void;
  /** Called when a task card in an agent's queue is activated. */
  onTaskSelect?: (task: RouterTask, agent: RouterAgent) => void;
  /** Id of the request or task whose routing details are open, or `null` for none (controlled). The incoming request always has details; a task only with `body`, `candidates` or `reason`. A request keeps its id once routed, so its panel follows it into the queue. */
  selectedTaskId?: string | null;
  /** Request or task whose details are open before anything happens when uncontrolled. */
  defaultSelectedTaskId?: string | null;
  /** Called with the id of the request or task whose details open, or `null` when they close (× button, Esc, click outside or the same card again). */
  onSelectedTaskChange?: (id: string | null) => void;
  /** Seconds a specialist works on a routed request before it finishes: the work line and busy tile clear and the load goes back down. Omit and the work never finishes, as in the recording. */
  workSeconds?: number;
  /** Size the map to its real content, task queues included, instead of the recorded 620 px with fading queues. */
  fitContent?: boolean;
  /** Override any UI text. */
  labels?: Partial<AgentRouterLabels>;
}

const defaultLabels: AgentRouterLabels = {
  inboxEmpty: "Inbox empty",
  chips: { new: "New", routing: "Routing", idle: "Idle" },
  routingNow: "1 routing",
  routed: (n) => <>{n} routed</>,
  matching: "Matching an agent…",
  inQueue: "In the queue",
  reading: (title) => `Reading “${title}”`,
  waitingForRequests: "Waiting for requests",
  sure: (c) => `${c}% sure`,
  noConfidence: "–",
  nothingYet: "Nothing yet",
  agentStatus: { working: "Working", idle: "Idle" },
  waitingForWork: "Waiting for work",
  inQueueCount: (n) => <>{n} in queue</>,
  taskQueueOf: (name) => `${name}'s task queue`,
  taskQueue: "Task queue",
  noTasks: "No tasks yet",
  closeDetails: "Close",
  candidates: "Scores",
  candidateConfidence: (name, c) => `${name}: ${c}% match`,
  incoming: "Incoming",
  agents: "Agents",
  noScore: "—",
  sendTo: (name) => `Send to ${name}`,
  requestCard: (title, from, status, c, d) =>
    [title, from, status, d?.body, d?.note].filter(Boolean).join(", ") + (c === undefined ? "" : `, ${c}% sure`),
  agentCard: (name, model, status, line) => `${name}, ${model}: ${status}, ${line}`,
  taskCard: (title, from, agent, c, tags) => `${[title, from, `${c}%`, ...(tags ?? [])].join(", ")}, in ${agent}'s inbox`,
};

const W = 760;
const GAP = 12;
const PANEL_W = 248;
const LINE = "#2c4a70";
const ROUTER_COLOR = "light-dark(#3883e8, #4d8dffd9)";
const GROW = "cubic-bezier(0.32,0.72,0.24,1)";
const CARD = "rounded-[8px] bg-surface ring-card-soft";
const CARD_IN = "animate-[ui-in_0.38s_var(--ease-grow)_both] [--in-scale:0.98] [--in-y:6px] motion-reduce:animate-none";
const SHINE =
  "[background-image:linear-gradient(90deg,rgba(255,255,255,0.62)_0px,rgba(255,255,255,0.62)_calc(50%-24px),#fff_50%,rgba(255,255,255,0.62)_calc(50%+24px),rgba(255,255,255,0.62)_100%)] [background-size:200%_100%] bg-clip-text [-webkit-text-fill-color:transparent] animate-[ui-shine_2s_linear_infinite] motion-reduce:animate-none";
const ALL: RouterCell[] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as const));
// The panel lives at the map level (queues clip and fade), so Radix's fixed positioning is replaced by an absolute offset
// from the card it belongs to, measured in layout px so it also holds under `zoom`.
const PANEL_AT =
  "[&>[data-radix-popper-content-wrapper]]:[position:absolute!important] [&>[data-radix-popper-content-wrapper]]:[left:var(--panel-x)!important] [&>[data-radix-popper-content-wrapper]]:[top:var(--panel-y)!important] [&>[data-radix-popper-content-wrapper]]:[transform:translateY(-50%)!important]";

/** 3×3 pixel glyph: the cells of `cells` lit, or every cell pulsing while `busy`. */
function Pixels({ cells, color, busy, mini }: { cells: readonly RouterCell[]; color: string; busy?: boolean; mini?: boolean }) {
  const on = new Set(cells.map(([x, y]) => y * 3 + x));
  const size = mini ? 2.5 : 3;
  const step = mini ? 3.5 : 4.5;
  return (
    <span aria-hidden className={cn("relative block shrink-0", mini ? "size-[9.5px]" : "size-[12px]")}>
      {ALL.map(([x, y], i) => (
        <i
          key={i}
          className={cn("absolute", mini ? "rounded-[0.5px]" : "rounded-[1px]", busy && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none")}
          style={{
            left: x * step,
            top: y * step,
            width: size,
            height: size,
            background: color,
            opacity: busy || on.has(i) ? 1 : 0,
            animationDelay: busy ? `${(x + y) * 0.12}s` : undefined,
          }}
        />
      ))}
    </span>
  );
}

const Tile = ({ children }: { children: ReactNode }) => (
  <span className="flex size-[22px] shrink-0 items-center justify-center rounded-[6px] bg-surface text-fg-soft ring-card-soft [&>svg]:size-[13px]">{children}</span>
);

/** Status ring: dashed while idle, a spinning arc while working. */
const Ring = ({ spinning }: { spinning: boolean }) => (
  <svg viewBox="0 0 12 12" fill="none" aria-hidden className={cn("size-3 shrink-0", spinning && "animate-[spin_0.9s_linear_infinite] motion-reduce:animate-none")}>
    <circle cx="6" cy="6" r="4.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray={spinning ? "21 30" : "1.6 2.13"} />
  </svg>
);

const Chip = ({ kind, label }: { kind: "new" | "routing" | "idle"; label: string }) => (
  <span
    className={cn(
      "flex h-[18px] shrink-0 items-center gap-1 self-start rounded-[4px] pr-[6px] text-[11px] font-medium leading-[14px]",
      kind === "new" ? "bg-[#f06db5]/16 pl-[6px] text-[#f06db5]" : "pl-1",
      kind === "routing" && "bg-[#4fb0fe]/14 text-[#6cbcff] light:text-[#0d74cd]",
      kind === "idle" && "bg-white/7 text-fg-soft",
    )}
  >
    {kind !== "new" && <Ring spinning={kind === "routing"} />}
    {label}
  </span>
);

const Tags = ({ tags }: { tags?: RouterTag[] }) =>
  tags?.length ? (
    <span className="mt-[7px] flex gap-1">
      {tags.map((t) => (
        <span
          key={t.label}
          className={cn(
            "h-[18px] rounded-[6px] px-[6px] text-[10.5px] font-medium leading-[18px]",
            t.tone === "danger" ? "bg-[#ff6b61]/12 text-[#ff6b61] light:bg-[#e5484d]/12 light:text-[#e5484d]" : t.tone === "warning" ? "bg-[#f0a955]/12 text-[#f0a955]" : "bg-white/7 text-fg-soft",
          )}
        >
          {t.label}{" "}
        </span>
      ))}
    </span>
  ) : null;

/** Name and model under it, next to the tile of a card. */
const Who = ({ name, model, modelIcon }: { name: string; model: string; modelIcon?: ReactNode }) => (
  <span className="min-w-0 flex-1">
    <span className="block truncate text-[13px] font-medium leading-4 text-white">{name}</span>
    <span className="flex items-center gap-1 text-[11px] leading-[14px] text-muted [&>svg]:size-[10px] [&>svg]:shrink-0">
      {modelIcon}
      <span className="truncate">{model}</span>
    </span>
  </span>
);

/** Load bar with its note, and the "↳ last item" line: the lower half of the router and specialist cards. */
const Meter = ({ value, color, note, last }: { value: number; color: string; note: ReactNode; last: string }) => (
  <>
    <span className="mt-[7px] flex h-[14px] items-center gap-2 px-[10px]">
      <span className="h-[3px] flex-1 overflow-hidden rounded-[2px] bg-white/7">
        <i className="block h-full rounded-[2px] transition-[width] duration-700 ease-grow" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
      </span>
      <span className="shrink-0 whitespace-nowrap text-right text-[11px] leading-[14px] tabular-nums text-muted">{note}</span>
    </span>
    <span className="mt-[9px] flex items-center gap-1 px-[10px] text-[11px] leading-[14px] text-muted">
      <CornerDownRight className="size-[11px] shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="truncate">{last}</span>
    </span>
  </>
);

interface PanelRow {
  id: string;
  name: string;
  glyph: ReactNode;
  color: string;
  confidence?: number;
}

/** A request or task the details panel can show. */
interface Detail {
  id: string;
  title: string;
  body?: string;
  reason?: string;
  rows: PanelRow[];
  /** Rows are buttons that send the request there (the request is still in the inbox). */
  sendable: boolean;
}

const hasDetails = (t: RouterTask) => !!(t.body || t.reason || t.candidates?.length);

interface TaskItemProps {
  task: RouterTask;
  agent: RouterAgent;
  open: boolean;
  text: AgentRouterLabels;
  anchor: (el: HTMLElement | null) => void | (() => void);
  onActivate: () => void;
}

function TaskItem({ task: t, agent: a, open, text, anchor, onActivate }: TaskItemProps) {
  const details = hasDetails(t);
  return (
    <li className="animate-[ui-in_0.42s_var(--ease-grow)_both] [--in-scale:0.97] [--in-y:-6px] motion-reduce:animate-none">
      <button
        ref={anchor}
        type="button"
        aria-label={text.taskCard(t.title, t.from, a.name, t.confidence, t.tags?.map((g) => g.label))}
        aria-haspopup={details ? "dialog" : undefined}
        aria-expanded={details ? open : undefined}
        onClick={onActivate}
        className="block w-full rounded-[10px] bg-surface px-[10px] pb-2 pt-2 text-left align-top [box-shadow:0_0_0_1px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.04)] transition-colors light:[box-shadow:0_0_0_1px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)] light:hover:bg-[#f7f7f7] hover:bg-[#202022]"
      >
        <span className="block truncate text-[12px] font-[450] leading-[15px] text-fg">{t.title}</span>{" "}
        <span className="mt-1 flex items-center gap-[5px] text-[11px] leading-[14px] text-muted">
          {t.icon && <span className="flex size-3 shrink-0 items-center justify-center [&>svg]:size-full">{t.icon}</span>}
          <span className="truncate">{t.from}</span>{" "}
          <b className="ml-auto font-medium tabular-nums text-fg-soft">{t.confidence}%</b>
        </span>{" "}
        <Tags tags={t.tags} />
      </button>
    </li>
  );
}

/** A router agent reading an inbox and handing each request to the specialist (or human) best placed to take it. */
export function AgentRouter({
  title,
  router,
  agents,
  requests,
  routed: routedProp,
  defaultRouted,
  onRoutedChange,
  lastRouted,
  defaultLastRouted,
  onLastRoutedChange,
  initialRouted,
  initialLast,
  autoPlay = true,
  loop = false,
  queueSeconds = 1.2,
  routingSeconds = 2.2,
  humanLabel = "Human",
  onRoute,
  onSendTo,
  onTaskSelect,
  selectedTaskId: selectedTaskProp,
  defaultSelectedTaskId = null,
  onSelectedTaskChange,
  workSeconds,
  fitContent = false,
  labels: labelOverrides,
  className,
  style,
  ...props
}: AgentRouterProps) {
  const text = { ...defaultLabels, ...labelOverrides, chips: { ...defaultLabels.chips, ...labelOverrides?.chips }, agentStatus: { ...defaultLabels.agentStatus, ...labelOverrides?.agentStatus } };
  const uid = useId();
  const fit = useFitScale<HTMLDivElement>(W);
  const startRouted = defaultRouted ?? initialRouted ?? 0;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"queued" | "routing">("queued");
  const [routed, setRouted] = useControllableState<number>({ value: routedProp, defaultValue: startRouted, onChange: onRoutedChange });
  const [last, setLast] = useControllableState<RouterLast | null>({ value: lastRouted, defaultValue: defaultLastRouted ?? initialLast ?? null, onChange: onLastRoutedChange });
  // The demo owns the counters, so it only plays while the app does not control them.
  const playing = autoPlay && routedProp === undefined && lastRouted === undefined;
  const [added, setAdded] = useState<Record<string, RouterTask[]>>({});
  const [working, setWorking] = useState<Record<string, string>>({});
  // Routed requests each specialist is still working on (drives the load bar and the busy tile).
  const [pending, setPending] = useState<Record<string, number>>({});
  const [selected, setSelected] = useControllableState<string | null>({ value: selectedTaskProp, defaultValue: defaultSelectedTaskId, onChange: onSelectedTaskChange });
  const [flash, setFlash] = useState<string | null>(null);
  const cb = useRef(onRoute);
  cb.current = onRoute;
  const finishing = useRef<number[]>([]);
  useEffect(() => {
    const timers = finishing.current;
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  // Cards that can open the details panel, by request / task id.
  const anchors = useRef(new Map<string, HTMLElement>());
  const anchorFor = (id: string) => (el: HTMLElement | null) => {
    if (!el) return;
    anchors.current.set(id, el);
    return () => {
      if (anchors.current.get(id) === el) anchors.current.delete(id);
    };
  };
  // Focus only moves into the panel (and back) when the person opened it; a panel opened by the app leaves focus alone.
  const byUser = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  const request: RouterRequest | undefined = requests[index];

  const route = (req: RouterRequest, targetId: string, confidence: number) => {
    const target = agents.find((a) => a.id === targetId);
    if (target) {
      const task: RouterTask = {
        id: req.id,
        title: req.title,
        from: req.from,
        icon: req.icon,
        body: req.body,
        confidence,
        tags: req.tags,
        candidates: req.candidates,
        reason: req.reason,
      };
      setAdded((m) => ({ ...m, [target.id]: [task, ...(m[target.id] ?? [])] }));
      setPending((m) => ({ ...m, [target.id]: (m[target.id] ?? 0) + 1 }));
      if (req.workingLabel) setWorking((m) => ({ ...m, [target.id]: req.workingLabel! }));
      if (workSeconds !== undefined) {
        const agentId = target.id;
        finishing.current.push(window.setTimeout(() => setPending((m) => ({ ...m, [agentId]: Math.max(0, (m[agentId] ?? 0) - 1) })), workSeconds * 1000));
      }
    }
    setFlash(target ? target.id : "human");
    setLast({ title: req.title, confidence });
    setRouted((n) => n + 1);
    setPhase("queued");
    setIndex((i) => i + 1);
    return target ?? ("human" as const);
  };

  useEffect(() => {
    if (!playing) return;
    if (!request) {
      if (!loop || !requests.length) return;
      const id = window.setTimeout(() => {
        finishing.current.forEach((t) => window.clearTimeout(t));
        finishing.current = [];
        setAdded({});
        setWorking({});
        setPending({});
        setRouted(startRouted);
        setIndex(0);
      }, 2500);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(
      () => {
        if (phase === "queued") return setPhase("routing");
        const target = route(request, request.routeTo, request.confidence);
        cb.current?.(request, target);
      },
      (phase === "queued" ? queueSeconds : routingSeconds) * 1000,
    );
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, index, phase, loop]);
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 1400);
    return () => window.clearTimeout(id);
  }, [flash, routed]);

  const routing = phase === "routing" && !!request;
  const n = Math.max(1, agents.length);
  const colW = (W - GAP * (n - 1)) / n;
  const cx = (i: number) => i * (colW + GAP) + colW / 2;
  const mid = W / 2;
  const conf = routing ? request!.confidence : (last?.confidence ?? 0);

  const queues = agents.map((a) => [...(added[a.id] ?? []), ...(a.queue ?? [])]);
  const rowsOf = (cands: RouterCandidate[] | undefined, scored: boolean): PanelRow[] =>
    (cands ?? agents.map((a) => ({ id: a.id, confidence: undefined as number | undefined }))).map((c) => {
      const spec = agents.find((x) => x.id === c.id);
      const cand = c as Partial<RouterCandidate> & { id: string };
      const color = cand.color ?? spec?.color ?? "#6f6f75";
      const cells = cand.cells ?? spec?.cells;
      return {
        id: c.id,
        name: cand.name ?? spec?.name ?? (c.id === "human" ? humanLabel : c.id),
        color,
        glyph: cells ? <Pixels cells={cells} color={color} mini /> : <span className="flex size-[9.5px] items-center justify-center [&>svg]:size-full">{cand.icon ?? spec?.icon}</span>,
        confidence: scored ? c.confidence : undefined,
      };
    });
  let detail: Detail | null = null;
  if (selected && request && selected === request.id) {
    detail = { id: request.id, title: request.title, body: request.body, reason: request.reason, rows: rowsOf(request.candidates, false), sendable: true };
  } else if (selected) {
    const task = queues.flat().find((t) => t.id === selected);
    if (task && hasDetails(task)) detail = { id: task.id, title: task.title, body: task.body, reason: task.reason, rows: task.candidates?.length ? rowsOf(task.candidates, true) : [], sendable: false };
  }

  // Where the panel sits: beside its card (left of it when the right side would leave the map), vertically centred.
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const map = fit.ref.current;
    const el = detail ? anchors.current.get(detail.id) : undefined;
    let next: { x: number; y: number } | null = null;
    if (map && el) {
      let x = 0;
      let y = 0;
      for (let node: HTMLElement | null = el; node && node !== map; node = node.offsetParent as HTMLElement | null) {
        x += node.offsetLeft;
        y += node.offsetTop;
      }
      const right = x + el.offsetWidth + 8;
      next = { x: right + PANEL_W > W && x - 8 - PANEL_W >= 0 ? x - 8 - PANEL_W : right, y: y + el.offsetHeight / 2 };
    }
    setAt((p) => (p?.x === next?.x && p?.y === next?.y ? p : next));
  });

  const toggle = (id: string) => {
    byUser.current = true;
    setSelected(selected === id ? null : id);
  };
  const send = (row: PanelRow) => {
    if (!request || detail?.id !== request.id) return;
    const cand = request.candidates?.find((c) => c.id === row.id);
    const target = route(request, row.id, cand?.confidence ?? request.confidence);
    onSendTo?.(request.id, request, row.id);
    cb.current?.(request, target);
  };
  const statusOf = (busy: boolean) => (busy ? text.agentStatus.working : text.agentStatus.idle);
  const routerCells = router.cells;
  const routerColor = router.color ?? ROUTER_COLOR;
  const routerLine = routing ? text.reading(request!.title) : text.waitingForRequests;

  return (
    <div {...props} className={cn("max-w-full", className)} style={{ ...style, width: W }}>
      <div className="flex h-4 items-center gap-[10px]">
        <h3 className="m-0 mr-auto truncate text-[13px] font-medium leading-4 text-white">{title}</h3>
        <span aria-live="polite" className="contents">
          {routing && <span className="text-[12px] leading-[15px] tabular-nums text-[#6cbcff] light:text-[#0d74cd]">{text.routingNow}</span>}
          <span className="text-[12px] leading-[15px] tabular-nums text-muted">{text.routed(routed)}</span>
        </span>
      </div>

      <div
        ref={fit.ref}
        role="group"
        aria-label={title}
        className={cn("relative mt-[18px]", PANEL_AT)}
        style={{ height: fitContent ? undefined : 620, ...fit.style, ...(at ? ({ "--panel-x": `${at.x}px`, "--panel-y": `${at.y}px` } as CSSProperties) : null) }}
      >
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" strokeWidth="1">
          {[
            `M${mid} 95V136`,
            ...agents.map((_, i) => {
              const x = cx(i);
              return Math.abs(x - mid) < 1 ? `M${mid} 251V291` : `M${mid} 251V265q0 6 ${x < mid ? -6 : 6} 6H${x + (x < mid ? 6 : -6)}q${x < mid ? -6 : 6} 0 ${x < mid ? -6 : 6} 6V291`;
            }),
          ].map((d) => (
            <path key={d} d={d} stroke={LINE} pathLength={1} strokeDasharray="1" className="animate-[ui-draw_0.52s_var(--ease-grow)_0.12s_both] motion-reduce:animate-none" />
          ))}
          <path
            d={`M${mid + 112} 194H${W}`}
            stroke={`url(#${uid}fade)`}
            pathLength={1}
            strokeDasharray="1"
            className="animate-[ui-draw_0.52s_var(--ease-grow)_0.12s_both] motion-reduce:animate-none"
          />
          <defs>
            <linearGradient id={`${uid}fade`} x1={mid + 112} x2={W} y1="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset={(207.5 - 112) / (W - mid - 112)} stopColor={LINE} />
              <stop offset="1" stopColor={LINE} stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
        <svg aria-hidden className="pointer-events-none absolute inset-0 z-[1] size-full overflow-visible" fill="none" strokeWidth="1.25">
          <path
            d={`M${mid} 95V136`}
            stroke="#4d8dff"
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={routing ? 0 : 1}
            opacity={routing ? 1 : 0}
            className="[transition:stroke-dashoffset_380ms_cubic-bezier(0.45,0,0.3,1),opacity_380ms_cubic-bezier(0.45,0,0.3,1)]"
          />
          {agents.map((a, i) => {
            const x = cx(i);
            const d = Math.abs(x - mid) < 1 ? `M${mid} 251V291` : `M${mid} 251V265q0 6 ${x < mid ? -6 : 6} 6H${x + (x < mid ? 6 : -6)}q${x < mid ? -6 : 6} 0 ${x < mid ? -6 : 6} 6V291`;
            return <path key={a.id} d={d} stroke="#4d8dff" opacity={flash === a.id ? 1 : 0} className="transition-opacity duration-300" />;
          })}
          {[
            [mid, 95],
            [mid, 251],
            [mid + 112, 194],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#1f1f21" stroke="#3f6ba8" strokeWidth="1" />
          ))}
        </svg>

        <div role="group" aria-label={text.incoming} className="absolute h-[96px]" style={{ left: mid - 112, top: 0, width: 224 }}>
          {request ? (
            <button
              key={request.id}
              ref={anchorFor(request.id)}
              type="button"
              aria-label={text.requestCard(request.title, request.from, routing ? text.chips.routing : text.chips.new, routing ? request.confidence : undefined, {
                body: request.body,
                note: routing ? text.matching : text.inQueue,
              })}
              aria-haspopup="dialog"
              aria-expanded={detail?.id === request.id}
              onClick={() => toggle(request.id)}
              className={cn(
                CARD,
                CARD_IN,
                "flex h-[95px] w-full flex-col p-0 text-left align-top transition-[box-shadow] duration-200 hover:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.1),0_2px_6px_-2px_rgba(0,0,0,0.12)] aria-expanded:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.1),0_2px_6px_-2px_rgba(0,0,0,0.12)]",
              )}
            >
              <span className="flex items-center gap-2 px-[10px] pt-[10px]">
                <Tile>{request.icon}</Tile>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium leading-4 text-white">{request.title}</span>{" "}
                  <span className="block truncate text-[11px] leading-[14px] text-muted">{request.from}</span>
                </span>{" "}
                <Chip kind={routing ? "routing" : "new"} label={routing ? text.chips.routing : text.chips.new} />
              </span>{" "}
              <span className={cn("mt-[6px] block truncate px-[10px] text-[12px] leading-[15px] text-fg-soft", routing && SHINE)}>{request.body}</span>{" "}
              <span className="mt-[10px] block px-[10px] text-[11px] leading-[14px] text-muted">{routing ? text.matching : text.inQueue}</span>
            </button>
          ) : (
            <p className={cn(CARD, "m-0 flex h-[95px] items-center justify-center text-[12px] text-subtle")}>{text.inboxEmpty}</p>
          )}
        </div>

        <div
          role="group"
          aria-label={text.agentCard(router.name, router.model, routing ? text.chips.routing : text.chips.idle, routerLine)}
          className={cn(CARD, CARD_IN, "absolute h-[115px] w-[224px]")}
          style={{ left: mid - 112, top: 136 }}
        >
          <span className="flex items-center gap-2 px-[10px] pt-[10px]">
            <Tile>{routerCells ? <Pixels cells={routerCells} color={routerColor} busy={routing} /> : router.icon}</Tile>
            <Who name={router.name} model={router.model} modelIcon={router.modelIcon} />
            <Chip kind={routing ? "routing" : "idle"} label={routing ? text.chips.routing : text.chips.idle} />
          </span>
          <p className={cn("m-0 mt-[6px] truncate px-[10px] text-[12px] leading-[15px] text-fg-soft", routing && SHINE)}>{routerLine}</p>
          <Meter value={conf} color={routerColor} note={conf ? text.sure(conf) : text.noConfidence} last={routing ? request!.title : (last?.title ?? text.nothingYet)} />
        </div>

        <span
          className={cn("absolute flex h-5 items-center rounded-[6px] bg-[#252e37] px-[7px] light:bg-[#e4f0fa] transition-colors duration-300", flash === "human" && "bg-[#2d4a6e]")}
          style={{ left: mid + 156, top: 184 }}
        >
          <span className="text-[11px] font-medium leading-[14px] text-[#6cbcff] light:text-[#0d74cd]">{humanLabel}</span>
        </span>

        <div role="list" aria-label={text.agents} className={cn("flex items-start", fitContent ? "relative mt-[291px]" : "absolute inset-x-0 top-[291px]")} style={{ columnGap: GAP }}>
          {agents.map((a, i) => {
            const tasks = queues[i]!;
            const extra = (added[a.id] ?? []).length;
            const active = pending[a.id] ?? 0;
            // Work routed here shows the busy tile while it lasts; a line the agent starts with (`working`) is only shown.
            const routedBusy = active > 0 && !!working[a.id];
            const doing = routedBusy ? working[a.id] : a.working;
            const busy = !!doing;
            const queued = (a.queued ?? a.queue?.length ?? 0) + extra + (routedBusy ? 1 : 0);
            const line = doing ?? text.waitingForWork;
            return (
              <div key={a.id} role="listitem" className="min-w-0 shrink-0" style={{ width: colW }}>
                <div role="group" aria-label={text.agentCard(a.name, a.model, statusOf(busy), line)} className={cn(CARD, CARD_IN, "h-[115px]")}>
                  <span className="flex items-center gap-2 px-[10px] pt-[10px]">
                    <Tile>{a.cells ? <Pixels cells={a.cells} color={a.color} busy={busy} /> : a.icon}</Tile>
                    <Who name={a.name} model={a.model} modelIcon={a.modelIcon} />
                    <span className={cn("flex size-[18px] shrink-0 items-center justify-center rounded-[4px]", busy ? "bg-[#4fb0fe]/14 text-[#6cbcff] light:text-[#0d74cd]" : "bg-white/7 text-fg-soft")}>
                      <Ring spinning={busy} />
                    </span>
                  </span>
                  <p className="m-0 mt-[6px] truncate px-[10px] text-[12px] leading-[15px] text-fg-soft">{line}</p>
                  <Meter value={Math.min(1, (a.load ?? 0.1) + active * 0.25) * 100} color={a.color} note={text.inQueueCount(queued)} last={tasks[0]?.title ?? text.nothingYet} />
                </div>

                <div
                  role="region"
                  aria-label={text.taskQueueOf(a.name)}
                  className={cn(
                    "mt-[10px] rounded-[14px] bg-[#161618] pb-1 light:bg-[#f4f4f5]",
                    fitContent ? "min-h-[204px]" : "h-[204px] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_55%,transparent)]",
                  )}
                >
                  <div className="mt-[9px] flex h-[18px] items-center justify-between pl-3 pr-[9px]">
                    <span className="text-[11.5px] font-medium leading-[14px] text-muted">{text.taskQueue}</span>
                    <span className="h-[18px] min-w-[18px] rounded-[6px] bg-white/7 px-[5.5px] text-center text-[11px] font-medium leading-[18px] tabular-nums text-fg-soft">{tasks.length}</span>
                  </div>
                  {tasks.length === 0 ? (
                    <p className="m-0 mt-[25px] text-center text-[12px] leading-[15px] text-muted">{text.noTasks}</p>
                  ) : (
                    <ul className="m-0 mt-[5px] flex list-none flex-col gap-1 p-0 px-1">
                      {tasks.map((t) => (
                        <TaskItem
                          key={t.id}
                          task={t}
                          agent={a}
                          open={detail?.id === t.id}
                          text={text}
                          anchor={anchorFor(t.id)}
                          onActivate={() => {
                            onTaskSelect?.(t, a);
                            if (hasDetails(t)) toggle(t.id);
                          }}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <Popover.Root open={!!detail && !!at} onOpenChange={(o) => !o && setSelected(null)} modal={false}>
          <Popover.Anchor virtualRef={{ current: (detail && anchors.current.get(detail.id)) || fit.ref.current || { getBoundingClientRect: () => new DOMRect() } }} />
          {detail && (
            <Popover.Content
              ref={panel}
              side="right"
              sideOffset={8}
              aria-label={detail.title}
              onOpenAutoFocus={(e) => {
                if (!byUser.current) e.preventDefault();
              }}
              onEscapeKeyDown={() => {
                // Esc pressed inside the panel hands focus back to the card, whoever opened the panel.
                if (panel.current?.contains(document.activeElement)) byUser.current = true;
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                if (byUser.current && detail) anchors.current.get(detail.id)?.focus();
                byUser.current = false;
              }}
              onInteractOutside={(e) => {
                // The card itself toggles the panel; letting the outside-press close it first would reopen it on click.
                if (detail && anchors.current.get(detail.id)?.contains(e.target as Node)) e.preventDefault();
              }}
              className="relative z-50 w-[248px] rounded-[8px] bg-surface px-[10px] pb-[11px] pt-[10px] text-left [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.12),0_20px_44px_-12px_rgba(0,0,0,0.75),0_6px_14px_-4px_rgba(0,0,0,0.5),0_1px_2px_rgba(0,0,0,0.4)] outline-none animate-[ui-in_0.2s_var(--ease-grow)_both] [--in-scale:0.98] [--in-x:-4px] [--in-y:0px] motion-reduce:animate-none"
            >
              <Popover.Close
                aria-label={text.closeDetails}
                onClick={() => {
                  byUser.current = true;
                }}
                className="absolute right-[7px] top-2 flex size-5 items-center justify-center rounded-md text-muted transition-colors hover:bg-white/7 hover:text-fg"
              >
                <X className="size-3" strokeWidth={1.5} aria-hidden />
              </Popover.Close>
              <span className="block truncate pr-6 text-[12px] font-medium leading-[15px] text-white">{detail.title}</span>
              {detail.body && <p className="m-0 mt-[9px] text-[12px] leading-4 text-fg-soft">{detail.body}</p>}
              {detail.rows.length > 0 && (
                <div role="group" aria-label={text.candidates} className="mt-2 flex flex-col gap-[2px] border-y border-white/8 py-[6px]">
                  {detail.rows.map((r) => {
                    const top = r.confidence !== undefined && r.confidence === Math.max(...detail!.rows.map((x) => x.confidence ?? 0));
                    const inner = (
                      <>
                        {r.glyph}
                        <span className={cn("ml-[11px] min-w-0 flex-1 truncate text-[12px] leading-[15px]", top ? "font-medium text-white" : "text-fg-soft")}>{r.name}</span>
                        <span className="h-[3px] w-14 shrink-0 overflow-hidden rounded-[2px] bg-white/7">
                          <i className="block h-full rounded-[2px] transition-[width] duration-700 ease-grow" style={{ width: `${Math.min(100, Math.max(0, r.confidence ?? 0))}%`, background: r.color }} />
                        </span>
                        <span className="ml-2 w-[30px] shrink-0 text-right text-[11px] leading-[14px] tabular-nums text-muted">{r.confidence === undefined ? text.noScore : `${r.confidence}%`}</span>
                      </>
                    );
                    return detail!.sendable ? (
                      <button
                        key={r.id}
                        type="button"
                        aria-label={text.sendTo(r.name)}
                        onClick={() => send(r)}
                        className="flex h-[26px] w-full items-center rounded-md pl-[9.5px] pr-[6px] text-left transition-colors hover:bg-white/5"
                      >
                        {inner}
                      </button>
                    ) : (
                      <div key={r.id} className="flex h-[26px] items-center pl-[9.5px] pr-[6px]">
                        <span className="sr-only">{text.candidateConfidence(r.name, r.confidence ?? 0)}</span>
                        <span aria-hidden className="contents">
                          {inner}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              {detail.reason && <p className="m-0 mt-2 text-[12px] leading-4 text-muted">{detail.reason}</p>}
            </Popover.Content>
          )}
        </Popover.Root>
      </div>
    </div>
  );
}
