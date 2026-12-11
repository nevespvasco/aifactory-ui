import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { CircleDashed, CornerDownRight, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export interface RouterTag {
  label: string;
  tone?: "neutral" | "danger" | "warning";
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
}

export interface RouterTask {
  id: string;
  title: string;
  from: string;
  icon?: ReactNode;
  confidence: number;
  tags?: RouterTag[];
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
  const [flash, setFlash] = useState<string | null>(null);
  const cb = useRef(onRoute);
  cb.current = onRoute;

  const request: RouterRequest | undefined = requests[index];
  useEffect(() => {
    if (!playing) return;
    if (!request) {
      if (!loop || !requests.length) return;
      const id = window.setTimeout(() => {
        setAdded({});
        setWorking({});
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
          const task: RouterTask = { id: request.id, title: request.title, from: request.from, icon: request.icon, confidence: request.confidence, tags: request.tags };
          setAdded((m) => ({ ...m, [target.id]: [task, ...(m[target.id] ?? [])] }));
          if (request.workingLabel) setWorking((m) => ({ ...m, [target.id]: request.workingLabel! }));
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

      <div ref={fit.ref} className="relative mt-4" style={{ height: 417, ...fit.style }}>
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
        {agents.map((a, i) => {
          const tasks = [...(added[a.id] ?? []), ...(a.queue ?? [])];
          const extra = (added[a.id] ?? []).length;
          const queued = (a.queued ?? a.queue?.length ?? 0) + extra;
          const busy = !!working[a.id];
          return (
            <div key={a.id} className="absolute" style={{ left: i * (colW + GAP), top: 291, width: colW }}>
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
                  <span className="ml-auto flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] bg-[#26262a]" role="img" aria-label={busy ? text.agentStatus.working : text.agentStatus.idle}>
                    {busy ? <LoaderCircle className="size-[0.625rem] animate-spin text-[#5aa2f2]" strokeWidth={2.5} /> : <CircleDashed className="size-[0.625rem] text-muted" strokeWidth={2.25} />}
                  </span>
                </div>
                <p key={working[a.id] ?? "idle"} className="mt-[0.375rem] animate-fade-in truncate text-[0.78125rem] leading-5 text-fg-soft">{working[a.id] ?? text.waitingForWork}</p>
                <div className="mt-[0.1875rem] flex h-4 items-center gap-2">
                  <span className="h-[0.15625rem] flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                    <span
                      className="block h-full rounded-full transition-[width] duration-700 ease-out-quint"
                      style={{ width: `${Math.min(1, (a.load ?? 0.1) + extra * 0.25) * 100}%`, background: a.color }}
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
                      <li key={t.id} className="animate-slide-up">
                        <button
                          type="button"
                          onClick={() => onTaskSelect?.(t, a)}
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
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          );
        })}
      </div>
    </section>
  );
}
