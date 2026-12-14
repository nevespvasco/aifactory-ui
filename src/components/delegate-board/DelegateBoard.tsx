import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { GripVertical } from "lucide-react";
import { EASE } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface DelegateTask {
  id: string;
  title: string;
  /** Estimated minutes. */
  minutes: number;
  /** Tool glyphs the task touches (brand marks are passed in). */
  icons?: ReactNode[];
  /** Agent that auto-delegation should prefer. */
  suggestedAgentId?: string;
  /** Per-agent overrides of the estimate. */
  minutesByAgent?: Record<string, number>;
}

export interface DelegateAgent {
  id: string;
  name: string;
  model: string;
  /** Dollars per minute. */
  rate: number;
  icon?: ReactNode;
  /** Minutes since midnight until which the agent is busy; omit when free. */
  busyUntil?: number;
  /** Minutes from `now` until which the agent is busy; used when `busyUntil` is not given. */
  busyFor?: number;
  /** Work already queued; the first entry is running. */
  queue?: { id: string; title: string; icons?: ReactNode[] }[];
}

/** Every UI text of the board that is not a prop of its own. Entries that carry values are functions (they may return markup). */
export interface DelegateBoardLabels {
  /** Label of the Auto switch. */
  auto: string;
  /** Hint in the header while Auto is on. */
  autoHint: string;
  /** Heading of the unassigned column. */
  unassigned: string;
  /** Screen-reader help for picking a task up with the keyboard. */
  help: string;
  /** Heading of the agents column. */
  agents: string;
  /** Estimate shown under a task, e.g. "~12 min". */
  estimate: (minutes: number) => ReactNode;
  /** Total cost in queues; `cost` is already formatted, e.g. "$1.80 in queues". */
  inQueues: (cost: string) => ReactNode;
  /** Agent rate; `rate` is already formatted, e.g. "$0.08/min". */
  perMinute: (rate: string) => ReactNode;
  /** Preview of the extra cost; `cost` is already formatted, e.g. "+$0.36". */
  addedCost: (cost: string) => ReactNode;
  /** Preview of the extra time; `until` is already formatted, e.g. "+12m until 11:41". */
  addedTime: (minutes: number, until: string) => ReactNode;
  /** Badge of a busy agent, e.g. "Busy until 11:35". */
  busyUntil: (time: string) => ReactNode;
  /** Badge of a free agent. */
  free: string;
  /** Accessible name of an agent row while a task is held. */
  assignTo: (agent: string) => string;
  /** Accessible name of an agent's queue. */
  queue: (agent: string) => string;
  /** Announced after a task is handed over. */
  assigned: (task: string, agent: string) => string;
}

export interface DelegateBoardProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "onChange"> {
  title?: string;
  hint?: string;
  icon?: ReactNode;
  /** Unassigned tasks. */
  tasks: DelegateTask[];
  agents: DelegateAgent[];
  /** Current time, minutes since midnight. Defaults to the clock when the board mounts. */
  now?: number;
  /** Cost already sitting in queues, dollars. */
  queuedCost?: number;
  /** Controlled state of the Auto switch (delegates remaining tasks one by one). */
  auto?: boolean;
  /** Initial state of the Auto switch when uncontrolled. */
  defaultAuto?: boolean;
  /** Play the delegation demo without flipping the switch. It only animates; it never calls `onAssign`. */
  autoPlay?: boolean;
  /** How long a suggested assignment is previewed before it is made, ms. */
  previewMs?: number;
  /** Pause between automatic assignments, ms. */
  gapMs?: number;
  /** ISO 4217 currency code of every cost and rate. */
  currency?: string;
  /** BCP 47 locale of the money. Without it money renders as `en-US` (the original look). */
  locale?: string;
  /** Formats a cost or a rate in dollars. Defaults to `Intl.NumberFormat` with `currency` and `locale`, two decimals. */
  formatMoney?: (amount: number) => string;
  /** Formats a time of day given in minutes since midnight. Defaults to `H:MM`. */
  formatTime?: (minutes: number) => string;
  /** Who holds which task, by ids (controlled). Pair with `onAssignmentsChange`. */
  assignments?: DelegateAssignment[];
  /** Assignments shown before anything is handed over when uncontrolled. */
  defaultAssignments?: DelegateAssignment[];
  /** Called with the full list after a task is handed to an agent (by the user or by the `autoPlay` demo). */
  onAssignmentsChange?: (assignments: DelegateAssignment[]) => void;
  /** Called when a task is handed to an agent by the user (drag, keyboard, or the Auto switch), never by the `autoPlay` demo. */
  onAssign?: (taskId: string, agentId: string, task: DelegateTask, agent: DelegateAgent) => void;
  /** Called when a queued item of an agent is clicked. */
  onQueueItemClick?: (agentId: string, itemId: string) => void;
  /** Called when the Auto switch changes. */
  onAutoChange?: (auto: boolean) => void;
  /** Override any UI text. */
  labels?: Partial<DelegateBoardLabels>;
}

const defaultLabels: DelegateBoardLabels = {
  auto: "Auto",
  autoHint: "New tasks go to whoever is free first",
  unassigned: "Unassigned",
  help: "Drag onto an agent, or press Enter, choose with the arrow keys and press Enter again. Number keys hand it over at once.",
  agents: "Agents",
  estimate: (minutes) => <>~{minutes} min</>,
  inQueues: (cost) => <>{cost} in queues</>,
  perMinute: (rate) => <>{rate}/min</>,
  addedCost: (cost) => <>+{cost}</>,
  addedTime: (minutes, until) => (
    <>
      +{minutes}m until {until}
    </>
  ),
  busyUntil: (time) => <>Busy until {time}</>,
  free: "Free",
  assignTo: (agent) => `Assign to ${agent}`,
  queue: (agent) => `${agent} queue`,
  assigned: (task, agent) => `${task} → ${agent}`,
};

const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`;

const KEYFRAMES = "@keyframes ui-dbc-spin{to{transform:rotate(360deg)}}";
const ENTER = "animate-[ui-in_0.26s_var(--ease-grow)_both] [--in-y:2px] motion-reduce:animate-none";

const Spinner = () => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={3}
    strokeLinecap="round"
    className="size-[12.5px] shrink-0 animate-[ui-dbc-spin_0.9s_linear_infinite] motion-reduce:animate-none"
  >
    <circle cx="12" cy="12" r="9" opacity="0.25" />
    <path d="M21 12a9 9 0 0 0-9-9" />
  </svg>
);
const Icons = ({ icons, queue }: { icons?: ReactNode[]; queue?: boolean }) =>
  icons?.length ? (
    <span className={cn("flex shrink-0 items-center gap-[4.5px] [&_svg]:size-[12.5px]", queue ? "mr-[5.5px]" : "mt-[2.5px] mr-[6.3px]")}>
      {icons.map((ic, i) => (
        <span key={i} className="grid place-items-center">
          {ic}
        </span>
      ))}
    </span>
  ) : null;

/** A task handed to an agent. */
export interface DelegateAssignment {
  taskId: string;
  agentId: string;
}

interface Assigned {
  task: DelegateTask;
  agentId: string;
  minutes: number;
}

/**
 * Hand unassigned tasks to agents: drag a task onto an agent (or pick it up with Enter and choose
 * an agent) and see the added cost and finish time before dropping. Auto delegates the rest.
 */
export function DelegateBoard({
  title = "Delegate",
  hint = "Drag a task onto an agent",
  icon,
  tasks,
  agents,
  now: nowProp,
  queuedCost = 0,
  auto: autoProp,
  defaultAuto = false,
  autoPlay = false,
  previewMs = 1100,
  gapMs = 1200,
  currency = "USD",
  locale,
  formatMoney,
  formatTime = clock,
  assignments: assignmentsProp,
  defaultAssignments,
  onAssignmentsChange,
  onAssign,
  onAutoChange,
  onQueueItemClick,
  labels: labelOverrides,
  className,
  ...props
}: DelegateBoardProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const uid = useId();
  const unassignedId = `${uid}-unassigned`;
  const helpId = `${uid}-help`;
  const agentsId = `${uid}-agents`;
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original `$0.00` output).
  const money =
    formatMoney ??
    ((n: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        useGrouping: locale !== undefined,
      }).format(n));
  const reduce = useReducedMotion();
  const [mountNow] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const now = nowProp ?? mountNow;
  const [announce, setAnnounce] = useState("");
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pairs, setPairs] = useControllableState<DelegateAssignment[]>({
    value: assignmentsProp,
    defaultValue: defaultAssignments ?? [],
    onChange: onAssignmentsChange,
  });
  const assigned: Assigned[] = pairs.flatMap((x) => {
    const task = tasks.find((t) => t.id === x.taskId);
    return task
      ? [
          {
            task,
            agentId: x.agentId,
            minutes: task.minutesByAgent?.[x.agentId] ?? task.minutes,
          },
        ]
      : [];
  });
  const [auto, setAuto] = useControllableState<boolean>({
    value: autoProp,
    defaultValue: defaultAuto,
    onChange: onAutoChange,
  });
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const open = tasks.filter((t) => !assigned.some((a) => a.task.id === t.id));
  const minutesFor = (t: DelegateTask, agentId: string) => t.minutesByAgent?.[agentId] ?? t.minutes;
  const freeAt = (a: DelegateAgent) =>
    Math.max(now, a.busyUntil ?? (a.busyFor !== undefined ? now + a.busyFor : now)) +
    assigned.filter((x) => x.agentId === a.id).reduce((n, x) => n + x.minutes, 0);
  const total = queuedCost + assigned.reduce((n, x) => n + x.minutes * (agents.find((a) => a.id === x.agentId)?.rate ?? 0), 0);

  const suggest = (t: DelegateTask) =>
    agents.find((a) => a.id === t.suggestedAgentId) ??
    [...agents].sort((a, b) => freeAt(a) + minutesFor(t, a.id) - (freeAt(b) + minutesFor(t, b.id)))[0];

  /** `silent` marks the autoPlay demo, which never reports an assignment to the app. */
  const assign = (taskId: string, agentId: string, silent = false) => {
    const task = open.find((t) => t.id === taskId);
    if (!task) return;
    setPairs((xs) => [...xs, { taskId, agentId }]);
    setHeld(null);
    setOver(null);
    const agent = agents.find((a) => a.id === agentId);
    if (agent && !silent) setAnnounce(text.assigned(task.title, agent.name));
    if (!silent && agent) onAssign?.(taskId, agentId, task, agent);
  };

  const driving = auto ? !held : autoPlay && !held && !paused;
  const nextId = open[0]?.id;
  const [demo, setDemo] = useState<{ taskId: string; agentId: string } | null>(null);
  useEffect(() => {
    if (!driving || !nextId) return setDemo(null);
    const task = open[0];
    const agent = suggest(task);
    if (!agent) return;
    const t1 = setTimeout(() => setDemo({ taskId: task.id, agentId: agent.id }), gapMs);
    const t2 = setTimeout(() => {
      setDemo(null);
      assign(task.id, agent.id, autoPlay && !autoRef.current);
    }, gapMs + previewMs);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driving, nextId, gapMs, previewMs]);

  const activeTaskId = held ?? demo?.taskId ?? null;
  const activeTask = open.find((t) => t.id === activeTaskId);
  const targetId = held ? over : (demo?.agentId ?? null);
  const numbered = focused || !!held;

  const taskKey = (e: KeyboardEvent<HTMLElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (held === id && over) assign(id, over);
      else setHeld(held === id ? null : id);
    } else if (e.key === "Escape") {
      setHeld(null);
      setOver(null);
    } else if (held === id && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      const i = agents.findIndex((a) => a.id === over);
      const next = e.key === "ArrowDown" ? (i + 1) % agents.length : (i <= 0 ? agents.length : i) - 1;
      setOver(agents[next]?.id ?? null);
    } else if (held === id && /^[1-9]$/.test(e.key) && agents[+e.key - 1]) {
      e.preventDefault();
      assign(id, agents[+e.key - 1].id);
    }
  };

  return (
    <div {...props} className={cn("@container relative w-[756px] max-w-full", className)}>
      <section
        onFocus={(e) => {
          setFocused(true);
          if (!(e.target as HTMLElement).closest("[role=switch]")) setPaused(true);
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setFocused(false);
            setPaused(false);
          }
        }}
        className="rounded-[10.5px] bg-card ring-card"
      >
        <style href="ui-dbc-keyframes" precedence="default">
          {KEYFRAMES}
        </style>
        <header className="flex h-[55.5px] items-center pr-[12.5px] pb-px pl-[18px] @max-[40rem]:h-auto @max-[40rem]:min-h-[55.5px] @max-[40rem]:flex-wrap @max-[40rem]:py-2">
          {icon && <span className="mr-[11.5px] grid size-[14.5px] place-items-center text-[#4fb0fe] [&_svg]:size-[14.5px]">{icon}</span>}
          <h3 className="-translate-y-px text-[13.65px] leading-4 font-medium text-white">{title}</h3>
          <p className="ml-[10.5px] -translate-y-px text-[12.6px] leading-[15px] text-subtle">{auto ? text.autoHint : hint}</p>
          <Switch.Root
            checked={auto}
            onCheckedChange={setAuto}
            className="group ml-auto flex h-[29.5px] items-center gap-[8.5px] rounded-[7px] pr-0.5 pl-1.5 outline-none"
          >
            <span className="text-[12.6px] leading-[15px] font-medium text-white opacity-[0.47] transition-opacity duration-200 ease-[ease] group-data-[state=checked]:opacity-100">
              {text.auto}
            </span>
            <span className="flex h-[17px] w-[29.5px] shrink-0 items-center rounded-[1049px] bg-white/16 px-0.5 transition-colors duration-[0.22s] ease-[ease] group-data-[state=checked]:bg-[#4fb0fe]">
              <Switch.Thumb className="block size-[12.5px] rounded-[52.5px] bg-white [box-shadow:0_1px_2px_rgba(0,0,0,0.18),0_0_0_0.5px_rgba(0,0,0,0.04)] transition-transform duration-[0.24s] ease-grow data-[state=checked]:translate-x-3" />
            </span>
          </Switch.Root>
        </header>

        <div className="flex gap-[12.6px] p-[12.6px] pt-[12.6px] @max-[44rem]:flex-col">
          <div className="w-[235.2px] shrink-0 rounded-[10.5px] bg-white/4 p-[6.3px] @max-[44rem]:w-full">
            <p id={unassignedId} className="flex h-[23.1px] items-center gap-[6.3px] px-[6.3px] text-[12.6px] leading-[15px] text-subtle">
              {text.unassigned}
              <span className="h-[17px] rounded-[4px] bg-card px-[5px] text-[10.5px] leading-[17px] font-medium text-fg-soft tabular-nums ring-card">
                {open.length}
              </span>
            </p>
            <ul aria-labelledby={unassignedId} className="mt-[6.3px] flex list-none flex-col gap-[4.2px] p-0">
              <>
                {open.map((t) => {
                  const on = activeTaskId === t.id && held !== t.id;
                  return (
                    <motion.li key={t.id} layout={reduce ? false : "position"} transition={{ duration: 0.24, ease: EASE.grow }}>
                      <div
                        role="button"
                        tabIndex={0}
                        draggable
                        aria-pressed={held === t.id}
                        aria-describedby={helpId}
                        onClick={() => setHeld(held === t.id ? null : t.id)}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", t.id);
                          e.dataTransfer.effectAllowed = "move";
                          setHeld(t.id);
                        }}
                        onDragEnd={() => {
                          setHeld(null);
                          setOver(null);
                        }}
                        onKeyDown={(e) => taskKey(e, t.id)}
                        className={cn(
                          "flex h-[56.5px] cursor-grab items-start gap-[8.4px] rounded-[8.5px] px-[6.3px] pt-[10px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/30 active:cursor-grabbing",
                          on
                            ? "bg-[#4fb0fe]/8 [box-shadow:0_0_0_0.5px_rgba(79,176,254,0.35),0_1px_2px_rgba(0,0,0,0.4)]"
                            : held === t.id
                              ? "bg-card transition-shadow duration-[0.16s] ease-[ease] [box-shadow:0_0_0_0.5px_rgba(0,0,0,0.1),0_2px_6px_-2px_rgba(0,0,0,0.12)]"
                              : "bg-card ring-card transition-shadow duration-[0.16s] ease-[ease] hover:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.1),0_2px_6px_-2px_rgba(0,0,0,0.12)]",
                        )}
                      >
                        <GripVertical className="mt-[2.5px] size-[12.5px] shrink-0 text-white/28" aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate text-[13.65px] leading-4 font-medium text-white/90">{t.title}</span>
                          <span className="mt-[5px] flex items-start text-[12.6px] leading-[15px] text-subtle tabular-nums">
                            <Icons icons={t.icons} />
                            {text.estimate(t.minutes)}
                          </span>
                        </span>
                      </div>
                    </motion.li>
                  );
                })}
              </>
            </ul>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex h-[18.9px] items-center justify-between px-[4.2px] text-[12.6px] leading-[15px] text-subtle">
              <span id={agentsId}>{text.agents}</span>
              <span key={money(total)} className={cn("tabular-nums", ENTER)}>
                {text.inQueues(money(total))}
              </span>
            </div>
            <ul aria-labelledby={agentsId} className="mt-[8.4px] flex list-none flex-col gap-[4.2px] p-0">
              {agents.map((a, ai) => {
                const target = targetId === a.id && activeTask;
                const mine = assigned.filter((x) => x.agentId === a.id);
                const queue = [...(a.queue ?? []), ...mine.map((x) => x.task)];
                const busy = a.busyUntil !== undefined || a.busyFor !== undefined || mine.length > 0;
                const add = target ? minutesFor(activeTask, a.id) : 0;
                return (
                  <li
                    key={a.id}
                    onClick={() => held && assign(held, a.id)}
                    onKeyDown={(e) => {
                      if (held && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        assign(held, a.id);
                      }
                    }}
                    onFocus={() => held && setOver(a.id)}
                    onMouseEnter={() => held && setOver(a.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setOver(a.id);
                    }}
                    onDragLeave={() => setOver((o) => (o === a.id ? null : o))}
                    onDrop={(e) => {
                      e.preventDefault();
                      assign(e.dataTransfer.getData("text/plain") || held || "", a.id);
                    }}
                    className={cn(
                      "flex min-h-[61px] gap-[10.5px] rounded-[10.5px] p-[8.4px] transition-colors duration-[0.18s] ease-[ease]",
                      target && "bg-[#4fb0fe]/8",
                      held && "cursor-pointer",
                    )}
                  >
                    <span className="grid size-[29.5px] shrink-0 place-items-center rounded-[7.5px] bg-card text-white/62 ring-card [&_svg]:size-[15.5px]">
                      {a.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="pt-0.5">
                          <p className="flex items-center gap-[6.3px] text-[13.65px] leading-4 font-medium text-white/90">
                            {a.name}
                            {numbered && (
                              <span className="h-[17px] rounded-[4px] bg-card px-[5px] text-[10.5px] leading-[17px] font-medium text-subtle ring-card">
                                {ai + 1}
                              </span>
                            )}
                          </p>
                          <p className="mt-[3px] flex gap-[6.5px] text-[12.6px] leading-[15px] text-subtle">
                            {a.model} <span className="text-white/50 light:text-black/60 tabular-nums">{text.perMinute(money(a.rate))}</span>
                          </p>
                        </div>
                        {target ? (
                          <span key="preview" className="flex h-[21px] items-center gap-[8.4px] text-[11.55px] font-medium tabular-nums">
                            <span className={cn("text-[#4fb0fe]", ENTER)}>{text.addedCost(money(add * a.rate))}</span>
                            <span className={cn("rounded-[5.5px] bg-white/8 px-[7.35px] leading-[21px] text-fg-soft", ENTER)}>
                              {text.addedTime(add, formatTime(freeAt(a) + add))}
                            </span>
                          </span>
                        ) : busy ? (
                          <span
                            key={`busy-${formatTime(freeAt(a))}`}
                            className={cn(
                              "rounded-[5.5px] bg-white/8 px-[7.35px] text-[11.55px] leading-[21px] font-medium text-fg-soft tabular-nums",
                              ENTER,
                            )}
                          >
                            {text.busyUntil(formatTime(freeAt(a)))}
                          </span>
                        ) : (
                          <span
                            key="free"
                            className={cn(
                              "rounded-[5.5px] bg-[#22ff99]/12 px-[7.35px] text-[11.55px] leading-[21px] font-medium text-[#46fea5]/83 tabular-nums",
                              ENTER,
                            )}
                          >
                            {text.free}
                          </span>
                        )}
                      </div>
                      {queue.length > 0 && (
                        <ul aria-label={text.queue(a.name)} className="mt-[8.4px] flex list-none flex-wrap gap-[4.2px] p-0">
                          {queue.map((q, i) => {
                            const fresh = mine.some((x) => x.task.id === q.id);
                            return (
                              <li key={q.id} className={cn("flex", fresh && ENTER)}>
                                <button
                                  type="button"
                                  onClick={() => onQueueItemClick?.(a.id, q.id)}
                                  className={cn(
                                    "flex h-[25px] items-center rounded-[6.5px] pr-[8.4px] pl-1.5 text-[12.6px] leading-[15px] whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/30 @max-[44rem]:h-auto @max-[44rem]:min-h-[25px] @max-[44rem]:max-w-full @max-[44rem]:py-0.5 @max-[44rem]:whitespace-normal",
                                    i === 0
                                      ? "gap-[5.5px] bg-[#0077ff]/23 font-medium text-[#70b8ff]"
                                      : "gap-0 bg-card text-fg-soft ring-card",
                                  )}
                                >
                                  {i === 0 ? <Spinner /> : <Icons icons={q.icons} queue />}
                                  <span className="-translate-y-px">{q.title}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
      <p id={helpId} className="sr-only top-[calc(100%+2.5px)] left-0 m-0 text-[13.65px] leading-4 text-white/62">
        {text.help}
      </p>
      <p aria-live="polite" className="sr-only top-[calc(100%+2.5px)] left-0 m-0 text-[13.65px] leading-4 text-white/62">
        {announce}
      </p>
    </div>
  );
}
