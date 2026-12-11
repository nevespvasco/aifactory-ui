import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { CircleDashed, CornerDownRight, LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export interface RouterTag {
  label: string;
  tone?: "neutral" | "danger" | "warning";
}

/** One agent the router weighed for a request, shown in the details panel of the routed task. */
export interface RouterCandidate {
  /** Id of a specialist in `agents` (name, icon and colour come from it), or any other id for someone outside the map. */
  id: string;
  /** Name shown in the panel; defaults to the specialist's name, then the id. */
  name?: string;
  /** Glyph shown before the name; defaults to the specialist's icon. */
  icon?: ReactNode;
  /** Colour of the confidence bar; defaults to the specialist's colour. */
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
  /** Agents the router weighed, best first. The routed task carries them into its details panel. */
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
  /** Agents the router weighed, best first (details panel). */
  candidates?: RouterCandidate[];
  /** Why the router picked this agent (details panel). */
  reason?: string;
}

export interface RouterAgent {
  id: string;
  name: string;
  /** Glyph in the tile. */
  icon?: ReactNode;
  model: string;
  modelIcon?: ReactNode;
  /** Accent colour of the load bar. */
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
  /** Accessible reading of one candidate row, e.g. "Tech support: 90% match". */
  candidateConfidence: (name: string, confidence: number) => string;
}

export interface AgentRouterProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: string;
  /** The routing agent. */
  router: { name: string; icon?: ReactNode; model: string; modelIcon?: ReactNode };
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
  /** Called when a task card in an agent's queue is activated. */
  onTaskSelect?: (task: RouterTask, agent: RouterAgent) => void;
  /** Id of the task whose routing details are open, or `null` for none (controlled). Only tasks with `body`, `candidates` or `reason` have details. */
  selectedTaskId?: string | null;
  /** Task whose details are open before anything happens when uncontrolled. */
  defaultSelectedTaskId?: string | null;
  /** Called with the id of the task whose details open, or `null` when they close (× button, Esc, click outside or the same card again). */
  onSelectedTaskChange?: (id: string | null) => void;
  /** Seconds a specialist works on a routed request before it finishes: the work line and busy tile clear and the load goes back down. Omit and the work never finishes, as in the recording. */
  workSeconds?: number;
  /** Size the map to its real content, task queues included, instead of the recorded 417 px (the queues then push whatever follows down). */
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
  taskQueueOf: (name) => `${name} task queue`,
  taskQueue: "Task queue",
  noTasks: "No tasks yet",
  closeDetails: "Close details",
  candidates: "Routing candidates",
  candidateConfidence: (name, c) => `${name}: ${c}% match`,
};

const W = 760;
const GAP = 11;
const CARD = "absolute rounded-xl border border-line bg-[#1c1c1e] px-[0.625rem] pt-[0.5625rem] shadow-card";
const LINE = "#2c4a70";

const Chip = ({ kind, label }: { kind: "new" | "routing" | "idle"; label: string }) => (
  <span
    key={kind}
    className={cn(
      "ml-auto flex h-[1.125rem] shrink-0 animate-fade-in items-center gap-[0.3125rem] rounded-[0.3125rem] px-[0.375rem] text-[0.71875rem] font-medium",
      kind === "new" && "bg-[#40213a] text-[#f08ac0]",
      kind === "routing" && "bg-[#1b2f4d] text-[#5aa2f2]",
      kind === "idle" && "bg-[#29292c] text-muted",
    )}
  >
    {kind === "routing" && <LoaderCircle className="size-[0.625rem] animate-spin" strokeWidth={2.5} />}
    {kind === "idle" && <CircleDashed className="size-[0.625rem]" strokeWidth={2.25} />}
    {label}
  </span>
);

const Tile = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn("flex size-[1.375rem] shrink-0 items-center justify-center rounded-md border border-line bg-[#19191b] text-fg-soft", className)}>{children}</span>
);

const Tags = ({ tags }: { tags?: RouterTag[] }) =>
  tags?.length ? (
    <span className="mt-[0.3125rem] flex gap-1">
      {tags.map((t) => (
        <span
          key={t.label}
          className={cn(
            "rounded-[0.3125rem] px-[0.375rem] text-[0.6875rem] font-medium leading-[1.0625rem]",
            t.tone === "danger" ? "bg-[#4a2224] text-[#f0625f]" : t.tone === "warning" ? "bg-[#3a2819] text-[#f0a955]" : "bg-[#29292c] text-fg-soft",
          )}
        >
          {t.label}
        </span>
      ))}
    </span>
  ) : null;

// The details panel is not portalled (it must scale with the map under `zoom`), so Radix's fixed positioning is replaced by plain
// absolute offsets from the task card: beside it, 8px away, vertically centred.
const PANEL_RIGHT =
  "[&>[data-radix-popper-content-wrapper]]:[position:absolute!important] [&>[data-radix-popper-content-wrapper]]:[left:calc(100%+0.5rem)!important] [&>[data-radix-popper-content-wrapper]]:[top:50%!important] [&>[data-radix-popper-content-wrapper]]:[transform:translateY(-50%)!important]";
const PANEL_LEFT =
  "[&>[data-radix-popper-content-wrapper]]:[position:absolute!important] [&>[data-radix-popper-content-wrapper]]:[left:auto!important] [&>[data-radix-popper-content-wrapper]]:[right:calc(100%+0.5rem)!important] [&>[data-radix-popper-content-wrapper]]:[top:50%!important] [&>[data-radix-popper-content-wrapper]]:[transform:translateY(-50%)!important]";

interface TaskItemProps {
  task: RouterTask;
  agent: RouterAgent;
  agents: RouterAgent[];
  humanLabel: string;
  open: boolean;
  /** Place the panel on the left of the card (last column, where the right side would leave the map). */
  flip: boolean;
  text: AgentRouterLabels;
  onActivate: () => void;
  onOpenChange: (open: boolean) => void;
}

const hasDetails = (t: RouterTask) => !!(t.body || t.reason || t.candidates?.length);

function TaskItem({ task: t, agent: a, agents, humanLabel, open, flip, text, onActivate, onOpenChange }: TaskItemProps) {
  const titleId = useId();
  const details = hasDetails(t);
  const button = useRef<HTMLButtonElement>(null);
  // Focus only moves into the panel (and back) when the person opened it; a panel opened by the app leaves focus alone.
  const byUser = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const top = Math.max(0, ...(t.candidates ?? []).map((c) => c.confidence));
  return (
    <Popover.Root open={open && details} onOpenChange={onOpenChange} modal={false}>
      <Popover.Anchor asChild>
        <li className={cn("relative animate-slide-up", flip ? PANEL_LEFT : PANEL_RIGHT)}>
          <button
            ref={button}
            type="button"
            aria-haspopup={details ? "dialog" : undefined}
            aria-expanded={details ? open : undefined}
            onClick={() => {
              byUser.current = true;
              onActivate();
            }}
            className="block h-[4.6875rem] w-full rounded-[0.625rem] border border-line bg-[#1c1c1e] px-[0.625rem] pt-[0.5rem] text-left align-top shadow-card transition-colors hover:bg-[#222224]"
          >
            <span className="block truncate text-[0.8125rem] font-medium leading-[1.0625rem] text-fg">{t.title}</span>
            <span className="mt-[0.125rem] flex items-center gap-[0.375rem] text-[0.71875rem] leading-4 text-muted">
              {t.icon && <span className="flex size-[0.6875rem] items-center justify-center [&>svg]:size-full">{t.icon}</span>}
              <span className="truncate">{t.from}</span>
              <span className="ml-auto tabular-nums text-fg-soft">{t.confidence}%</span>
            </span>
            <Tags tags={t.tags} />
          </button>
          <Popover.Content
            ref={panel}
            side={flip ? "left" : "right"}
            sideOffset={8}
            aria-labelledby={titleId}
            onOpenAutoFocus={(e) => {
              if (!byUser.current) e.preventDefault();
            }}
            onEscapeKeyDown={() => {
              // Esc pressed inside the panel hands focus back to the card, whoever opened the panel.
              if (panel.current?.contains(document.activeElement)) byUser.current = true;
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              if (byUser.current) button.current?.focus();
              byUser.current = false;
            }}
            onInteractOutside={(e) => {
              // The card itself toggles the panel; letting the outside-press close it first would reopen it on click.
              if (button.current?.contains(e.target as Node)) e.preventDefault();
            }}
            className="relative z-50 w-[15.625rem] origin-[var(--radix-popover-content-transform-origin)] animate-pop-in rounded-xl border border-line bg-[#1c1c1e] pt-2 text-left shadow-overlay outline-none"
          >
            <Popover.Close
              aria-label={text.closeDetails}
              onClick={() => {
                byUser.current = true;
              }}
              className="absolute right-[0.4375rem] top-[0.4375rem] flex size-5 items-center justify-center rounded-md text-muted transition-colors hover:bg-white/[0.06] hover:text-fg"
            >
              <X className="size-3" strokeWidth={1.5} aria-hidden />
            </Popover.Close>
            <h4 id={titleId} className="m-0 truncate px-2.5 pr-7 text-[0.8125rem] font-medium leading-[1.0625rem] text-fg">
              {t.title}
            </h4>
            {t.body && <p className="m-0 mt-[0.5625rem] px-2.5 text-[0.78125rem] leading-4 text-fg-soft">{t.body}</p>}
            {t.candidates?.length ? (
              <ul aria-label={text.candidates} className="mx-2.5 mb-0 mt-[0.4375rem] list-none border-t border-line p-0 py-[0.3125rem]">
                {t.candidates.map((c) => {
                  const spec = agents.find((x) => x.id === c.id);
                  const name = c.name ?? spec?.name ?? (c.id === "human" ? humanLabel : c.id);
                  const color = c.color ?? spec?.color ?? "#6f6f75";
                  const icon = c.icon ?? spec?.icon;
                  return (
                    <li key={c.id} className="grid h-7 grid-cols-[0.625rem_1fr_3.5rem_1.6875rem] items-center gap-x-2.5 pl-2.5 pr-[0.4375rem] text-[0.78125rem]">
                      <span className="sr-only">{text.candidateConfidence(name, c.confidence)}</span>
                      <span aria-hidden className="flex size-[0.625rem] items-center justify-center text-fg-soft [&>svg]:size-full">
                        {icon}
                      </span>
                      <span aria-hidden className={cn("truncate", c.confidence === top ? "font-medium text-fg" : "text-fg-soft")}>
                        {name}
                      </span>
                      <span aria-hidden className="h-[0.1875rem] overflow-hidden rounded-full bg-white/[0.07]">
                        <span className="block h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, c.confidence))}%`, background: color }} />
                      </span>
                      <span aria-hidden className="text-right tabular-nums text-muted">
                        {c.confidence}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {t.reason && <p className="mx-2.5 mb-0 mt-0 border-t border-line pb-2.5 pt-[0.5625rem] text-[0.78125rem] leading-4 text-muted">{t.reason}</p>}
          </Popover.Content>
        </li>
      </Popover.Anchor>
    </Popover.Root>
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
  const [selectedTask, setSelectedTask] = useControllableState<string | null>({ value: selectedTaskProp, defaultValue: defaultSelectedTaskId, onChange: onSelectedTaskChange });
  const [flash, setFlash] = useState<string | null>(null);
  const cb = useRef(onRoute);
  cb.current = onRoute;
  const finishing = useRef<number[]>([]);
  useEffect(() => {
    const timers = finishing.current;
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  const request: RouterRequest | undefined = requests[index];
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
        const target = agents.find((a) => a.id === request.routeTo);
        if (target) {
          const task: RouterTask = {
            id: request.id,
            title: request.title,
            from: request.from,
            icon: request.icon,
            body: request.body,
            confidence: request.confidence,
            tags: request.tags,
            candidates: request.candidates,
            reason: request.reason,
          };
          setAdded((m) => ({ ...m, [target.id]: [task, ...(m[target.id] ?? [])] }));
          setPending((m) => ({ ...m, [target.id]: (m[target.id] ?? 0) + 1 }));
          if (request.workingLabel) setWorking((m) => ({ ...m, [target.id]: request.workingLabel! }));
          if (workSeconds !== undefined) {
            const agentId = target.id;
            finishing.current.push(window.setTimeout(() => setPending((m) => ({ ...m, [agentId]: Math.max(0, (m[agentId] ?? 0) - 1) })), workSeconds * 1000));
          }
        }
        setFlash(request.routeTo);
        setLast({ title: request.title, confidence: request.confidence });
        setRouted((n) => n + 1);
        setPhase("queued");
        setIndex((i) => i + 1);
        cb.current?.(request, target ?? "human");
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

  return (
    <section {...props} aria-label={title} className={cn("max-w-full", className)} style={{ ...style, width: W }}>
      <header className="flex h-5 items-center gap-[0.6875rem] text-[0.78125rem]">
        <h3 className="mr-auto text-[0.875rem] font-medium text-fg">{title}</h3>
        <span aria-live="polite" className="contents">
          {routing && <span className="animate-fade-in text-[#5aa2f2]">{text.routingNow}</span>}
          <span className="tabular-nums text-muted">{text.routed(routed)}</span>
        </span>
      </header>

      <div ref={fit.ref} className="relative mt-4" style={{ height: fitContent ? undefined : 417, ...fit.style }}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" strokeWidth="1.25">
          <path d={`M${mid} 95V136`} stroke={routing ? "#4a8be0" : LINE} className="transition-[stroke] duration-300" />
          <path d={`M${mid + 112} 194H${mid + 150}`} stroke={flash === "human" ? "#4a8be0" : LINE} />
          <path d={`M${mid + 212} 194H${W - 8}`} stroke={`url(#${uid}fade)`} />
          <defs>
            <linearGradient id={`${uid}fade`} x1={mid + 212} x2={W - 8} y1="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop stopColor={LINE} />
              <stop offset="1" stopColor={LINE} stopOpacity="0" />
            </linearGradient>
          </defs>
          {agents.map((a, i) => {
            const x = cx(i);
            const d = Math.abs(x - mid) < 1 ? `M${mid} 251V291` : `M${mid} 251V265q0 6 ${x < mid ? -6 : 6} 6H${x + (x < mid ? 6 : -6)}q${x < mid ? -6 : 6} 0 ${x < mid ? -6 : 6} 6V291`;
            return (
              <g key={a.id}>
                <path d={d} stroke={LINE} />
                <path d={d} stroke="#5a9cf0" strokeWidth="1.5" className="transition-opacity duration-500" opacity={flash === a.id ? 1 : 0} />
              </g>
            );
          })}
          {[
            [mid, 95],
            [mid, 251],
            [mid + 112, 194],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#1f1f21" stroke="#3f6ba8" />
          ))}
        </svg>

        {/* Incoming request */}
        <div className={cn(CARD, "h-[5.9375rem] w-[14rem]")} style={{ left: mid - 112, top: 0 }} aria-live="polite">
          {request ? (
            <div key={request.id} className="animate-slide-up">
              <div className="flex items-center gap-[0.5625rem]">
                <Tile>{request.icon}</Tile>
                <span className="min-w-0">
                  <span className="block truncate text-[0.84375rem] font-medium leading-[1rem] text-fg">{request.title}</span>
                  <span className="block truncate text-[0.71875rem] leading-[0.875rem] text-muted">{request.from}</span>
                </span>
                <Chip kind={routing ? "routing" : "new"} label={routing ? text.chips.routing : text.chips.new} />
              </div>
              <p className="mt-[0.375rem] truncate text-[0.78125rem] leading-5 text-fg-soft">{request.body}</p>
              <p className="mt-[0.25rem] text-[0.71875rem] leading-4 text-subtle">{routing ? text.matching : text.inQueue}</p>
            </div>
          ) : (
            <p className="flex h-[4.75rem] items-center justify-center text-[0.78125rem] text-faint">{text.inboxEmpty}</p>
          )}
        </div>

        {/* Router */}
        <div className={cn(CARD, "h-[7.1875rem] w-[14rem] transition-[border-color,background-color] duration-300", routing && "border-[#2c4a70] bg-[#1d1f24]")} style={{ left: mid - 112, top: 136 }}>
          <div className="flex items-center gap-[0.5625rem]">
            <Tile className={routing ? "[&>*]:animate-pulse-soft" : undefined}>{router.icon}</Tile>
            <span className="min-w-0">
              <span className="block truncate text-[0.84375rem] font-medium leading-[1rem] text-fg">{router.name}</span>
              <span className="flex items-center gap-[0.25rem] text-[0.71875rem] leading-[0.875rem] text-muted">
                {router.modelIcon}
                {router.model}
              </span>
            </span>
            <Chip kind={routing ? "routing" : "idle"} label={routing ? text.chips.routing : text.chips.idle} />
          </div>
          <p className="mt-[0.375rem] truncate text-[0.78125rem] leading-5 text-fg-soft">{routing ? text.reading(request!.title) : text.waitingForRequests}</p>
          <div className="mt-[0.1875rem] flex h-4 items-center gap-2">
            <span className="h-[0.15625rem] flex-1 overflow-hidden rounded-full bg-white/[0.07]">
              <span className="block h-full rounded-full bg-[#4a86e8] transition-[width] duration-700 ease-out-quint" style={{ width: `${conf}%` }} />
            </span>
            <span className="shrink-0 whitespace-nowrap text-right text-[0.71875rem] tabular-nums text-subtle">{conf ? text.sure(conf) : text.noConfidence}</span>
          </div>
          <p className="mt-[0.375rem] flex items-center gap-[0.375rem] truncate pl-[0.125rem] text-[0.71875rem] leading-4 text-subtle">
            <CornerDownRight className="size-[0.5625rem] shrink-0" strokeWidth={2} />
            <span className="truncate">{routing ? request!.title : (last?.title ?? text.nothingYet)}</span>
          </p>
        </div>

        <span
          className={cn(
            "absolute flex h-[1.1875rem] w-[3.125rem] items-center justify-center rounded-[0.375rem] bg-[#1b2c47] text-[0.71875rem] font-medium text-[#6aa8f5] transition-colors duration-300",
            flash === "human" && "bg-[#27467a] text-white",
          )}
          style={{ left: mid + 156, top: 184.5 }}
        >
          {humanLabel}
        </span>

        {/* Specialists */}
        <div className={fitContent ? "flex items-start" : "contents"} style={fitContent ? { paddingTop: 291, columnGap: GAP } : undefined}>
          {agents.map((a, i) => {
            const tasks = [...(added[a.id] ?? []), ...(a.queue ?? [])];
            const extra = (added[a.id] ?? []).length;
            const active = pending[a.id] ?? 0;
            // Work routed here shows the busy tile while it lasts; a line the agent starts with (`working`) is only shown.
            const routedBusy = active > 0 && !!working[a.id];
            const doing = routedBusy ? working[a.id] : a.working;
            const busy = !!doing;
            const queued = (a.queued ?? a.queue?.length ?? 0) + extra + (routedBusy ? 1 : 0);
            const open = tasks.some((t) => t.id === selectedTask);
            return (
              <div
                key={a.id}
                className={fitContent ? "relative shrink-0" : "absolute"}
                style={fitContent ? { width: colW, zIndex: open ? 20 : undefined } : { left: i * (colW + GAP), top: 291, width: colW, zIndex: open ? 20 : undefined }}
              >
                <div className={cn(CARD, "relative h-[7.1875rem] transition-[border-color] duration-500", flash === a.id && "border-[#35527c]")}>
                  <div className="flex items-center gap-[0.5625rem]">
                    <Tile className={busy ? "[&>*]:animate-pulse-soft" : undefined}>{a.icon}</Tile>
                    <span className="min-w-0">
                      <span className="block truncate text-[0.84375rem] font-medium leading-[1rem] text-fg">{a.name}</span>
                      <span className="flex items-center gap-[0.25rem] text-[0.71875rem] leading-[0.875rem] text-muted">
                        {a.modelIcon}
                        {a.model}
                      </span>
                    </span>
                    <span className={cn("ml-auto flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] bg-[#2c2c2e]", busy && "bg-[#23313e]")} role="img" aria-label={busy ? text.agentStatus.working : text.agentStatus.idle}>
                      {busy ? <LoaderCircle className="size-[0.625rem] animate-spin text-[#5aa2f2]" strokeWidth={2.5} /> : <CircleDashed className="size-[0.625rem] text-muted" strokeWidth={2.25} />}
                    </span>
                  </div>
                  <p key={doing ?? "idle"} className="mt-[0.375rem] animate-fade-in truncate text-[0.78125rem] leading-5 text-fg-soft">{doing ?? text.waitingForWork}</p>
                  <div className="mt-[0.1875rem] flex h-4 items-center gap-2">
                    <span className="h-[0.15625rem] flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                      <span
                        className="block h-full rounded-full transition-[width] duration-700 ease-out-quint"
                        style={{ width: `${Math.min(1, (a.load ?? 0.1) + active * 0.25) * 100}%`, background: a.color }}
                      />
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-right text-[0.71875rem] tabular-nums text-subtle">{text.inQueueCount(queued)}</span>
                  </div>
                  <p className="mt-[0.375rem] flex items-center gap-[0.375rem] pl-[0.125rem] text-[0.71875rem] leading-4 text-subtle">
                    <CornerDownRight className="size-[0.5625rem] shrink-0" strokeWidth={2} />
                    <span className="truncate">{tasks[0]?.title ?? text.nothingYet}</span>
                  </p>
                </div>

                <section aria-label={text.taskQueueOf(a.name)} className="mt-[0.6875rem] min-h-[10.625rem] rounded-xl bg-[#161618] p-1">
                  <header className="flex h-[1.375rem] items-center justify-between pl-2 pr-[0.3125rem] text-[0.78125rem] text-muted">
                    {text.taskQueue}
                    <span className="min-w-[1.125rem] rounded-[0.3125rem] bg-[#262628] px-[0.3125rem] text-center text-[0.71875rem] font-medium leading-[1.0625rem] tabular-nums text-fg-soft">{tasks.length}</span>
                  </header>
                  {tasks.length === 0 ? (
                    <p className="pt-[1.125rem] text-center text-[0.78125rem] text-subtle">{text.noTasks}</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {tasks.map((t) => (
                        <TaskItem
                          key={t.id}
                          task={t}
                          agent={a}
                          agents={agents}
                          humanLabel={humanLabel}
                          open={selectedTask === t.id}
                          flip={n > 1 && i === n - 1}
                          text={text}
                          onActivate={() => {
                            onTaskSelect?.(t, a);
                            if (hasDetails(t)) setSelectedTask(selectedTask === t.id ? null : t.id);
                          }}
                          onOpenChange={(o) => setSelectedTask(o ? t.id : null)}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
