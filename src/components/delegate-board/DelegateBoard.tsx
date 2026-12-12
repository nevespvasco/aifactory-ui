import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { GripVertical } from "lucide-react";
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
  /** Work already queued; the first entry is running. */
  queue?: { id: string; title: string; icons?: ReactNode[] }[];
}

/** Every UI text of the board that is not a prop of its own. Entries that carry values are functions (they may return markup). */
export interface DelegateBoardLabels {
  /** Label of the Auto switch. */
  auto: string;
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
}

export interface DelegateBoardProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "onChange"> {
  title?: string;
  hint?: string;
  icon?: ReactNode;
  /** Unassigned tasks. */
  tasks: DelegateTask[];
  agents: DelegateAgent[];
  /** Current time, minutes since midnight. */
  now: number;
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
  /** Called when the Auto switch changes. */
  onAutoChange?: (auto: boolean) => void;
  /** Override any UI text. */
  labels?: Partial<DelegateBoardLabels>;
}

const defaultLabels: DelegateBoardLabels = {
  auto: "Auto",
  unassigned: "Unassigned",
  help: "Press Enter to pick up the task, then choose an agent. Escape cancels.",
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
};

const clock = (m: number) => `${Math.floor(m / 60) % 24}:${String(Math.round(m) % 60).padStart(2, "0")}`;

const Spinner = () => (
  <span aria-hidden className="size-2.5 shrink-0 animate-spin rounded-full border-[1.5px] border-info/30 border-l-info" />
);
const Icons = ({ icons }: { icons?: ReactNode[] }) =>
  icons?.length ? (
    <span className="flex shrink-0 items-center gap-1 [&_svg]:size-[0.8125rem]">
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
  now,
  queuedCost = 0,
  auto: autoProp,
  defaultAuto = false,
  autoPlay = false,
  previewMs = 1500,
  gapMs = 800,
  currency = "USD",
  locale,
  formatMoney,
  formatTime = clock,
  assignments: assignmentsProp,
  defaultAssignments,
  onAssignmentsChange,
  onAssign,
  onAutoChange,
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
    ((n: number) => new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency, useGrouping: locale !== undefined }).format(n));
  const reduce = useReducedMotion();
  const [pairs, setPairs] = useControllableState<DelegateAssignment[]>({
    value: assignmentsProp,
    defaultValue: defaultAssignments ?? [],
    onChange: onAssignmentsChange,
  });
  const assigned: Assigned[] = pairs.flatMap((x) => {
    const task = tasks.find((t) => t.id === x.taskId);
    return task ? [{ task, agentId: x.agentId, minutes: task.minutesByAgent?.[x.agentId] ?? task.minutes }] : [];
  });
  const [auto, setAuto] = useControllableState<boolean>({ value: autoProp, defaultValue: defaultAuto, onChange: onAutoChange });
  const autoRef = useRef(auto);
  autoRef.current = auto;
  const [held, setHeld] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);

  const open = tasks.filter((t) => !assigned.some((a) => a.task.id === t.id));
  const minutesFor = (t: DelegateTask, agentId: string) => t.minutesByAgent?.[agentId] ?? t.minutes;
  const freeAt = (a: DelegateAgent) =>
    Math.max(now, a.busyUntil ?? now) + assigned.filter((x) => x.agentId === a.id).reduce((n, x) => n + x.minutes, 0);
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
    setPeek(null);
    const agent = agents.find((a) => a.id === agentId);
    if (!silent && agent) onAssign?.(taskId, agentId, task, agent);
  };

  const driving = (auto || autoPlay) && !held;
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

  const activeTaskId = held ?? demo?.taskId ?? peek;
  const activeTask = open.find((t) => t.id === activeTaskId);
  const targetId = held ? over : (demo?.agentId ?? (peek && activeTask ? suggest(activeTask)?.id : null));

  return (
    <section {...props} aria-label={title} className={cn("@container w-[47.25rem] max-w-full rounded-2xl border border-line bg-surface shadow-card", className)}>
      <header className="flex h-[3.4375rem] items-center gap-2.5 border-b border-line pr-[0.875rem] pl-5 @max-[40rem]:h-auto @max-[40rem]:min-h-[3.4375rem] @max-[40rem]:flex-wrap @max-[40rem]:py-2">
        {icon && <span className="grid size-3 place-items-center text-info [&_svg]:size-3">{icon}</span>}
        <h3 className="ml-0.5 text-[0.84375rem] font-medium text-fg">{title}</h3>
        <p className="text-[0.78125rem] text-muted">{hint}</p>
        <label className="ml-auto flex items-center gap-2.5 text-[0.78125rem] text-muted">
          {text.auto}
          <Switch.Root
            checked={auto}
            onCheckedChange={setAuto}
            className="relative h-4 w-7 rounded-full bg-white/15 transition-colors duration-200 data-[state=checked]:bg-accent"
          >
            <Switch.Thumb className="block size-3 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out-quint data-[state=checked]:translate-x-[0.875rem]" />
          </Switch.Root>
        </label>
      </header>

      <div className="flex gap-3 p-3 pl-[0.8125rem] @max-[44rem]:flex-col">
        <div className="w-[14.6875rem] shrink-0 rounded-xl @max-[44rem]:w-full bg-white/[0.035] p-1.5">
          <p id={unassignedId} className="flex h-[1.875rem] items-center gap-1.5 px-1.5 text-[0.78125rem] text-muted">
            {text.unassigned}
            <span className="rounded-xs border border-line bg-surface px-1.5 text-[0.6875rem] leading-4 text-fg-soft tabular-nums">
              {open.length}
            </span>
          </p>
          <ul aria-labelledby={unassignedId} className="flex list-none flex-col p-0">
            <AnimatePresence initial={false}>
              {open.map((t) => {
                const on = activeTaskId === t.id;
                return (
                  <motion.li
                    key={t.id}
                    layout={reduce ? false : "position"}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: 60, scale: 0.9, height: 0, marginBottom: 0 }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="mb-[0.3125rem] last:mb-0"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      draggable
                      aria-pressed={held === t.id}
                      aria-describedby={helpId}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", t.id);
                        e.dataTransfer.effectAllowed = "move";
                        setHeld(t.id);
                      }}
                      onDragEnd={() => {
                        setHeld(null);
                        setOver(null);
                      }}
                      onMouseEnter={() => setPeek(t.id)}
                      onMouseLeave={() => setPeek(null)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setHeld(held === t.id ? null : t.id);
                        } else if (e.key === "Escape") setHeld(null);
                      }}
                      className={cn(
                        "flex h-14 cursor-grab gap-2 rounded-md border px-2.5 pt-2 transition-[background-color,border-color] duration-200 active:cursor-grabbing",
                        on ? "border-[#3b5878] bg-[#25303b]" : "border-line bg-surface hover:border-line-strong",
                      )}
                    >
                      <GripVertical className="mt-1 size-3 shrink-0 text-faint" aria-hidden />
                      <span className="min-w-0">
                        <span className="block truncate text-[0.84375rem] leading-5 text-fg">{t.title}</span>
                        <span className="mt-px flex items-center gap-1.5 text-[0.78125rem] leading-5 text-muted">
                          <Icons icons={t.icons} />
                          {text.estimate(t.minutes)}
                        </span>
                      </span>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          <p id={helpId} className="sr-only">
            {text.help}
          </p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex h-5 items-center justify-between px-1 text-[0.78125rem] text-muted">
            <span id={agentsId}>{text.agents}</span>
            <span className="tabular-nums">{text.inQueues(money(total))}</span>
          </div>
          <ul aria-labelledby={agentsId} className="mt-2 flex list-none flex-col gap-1 p-0">
            {agents.map((a) => {
              const target = targetId === a.id && activeTask;
              const mine = assigned.filter((x) => x.agentId === a.id);
              const queue = [...(a.queue ?? []), ...mine.map((x) => x.task)];
              const busy = a.busyUntil !== undefined || mine.length > 0;
              const add = target ? minutesFor(activeTask, a.id) : 0;
              return (
                <li
                  key={a.id}
                  role={held ? "button" : undefined}
                  tabIndex={held ? 0 : undefined}
                  aria-label={held ? text.assignTo(a.name) : undefined}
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
                    "flex gap-2.5 rounded-[0.625rem] px-2 pt-2 pb-[0.6875rem] transition-colors duration-200",
                    target && "bg-[#1f2835]",
                    held && "cursor-pointer",
                  )}
                >
                  <span className="grid size-[1.875rem] shrink-0 place-items-center rounded-md border border-line bg-sunken/60 text-fg [&_svg]:size-4">
                    {a.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[0.84375rem] leading-[1.1875rem] text-fg">{a.name}</p>
                        <p className="text-[0.78125rem] leading-[1.1875rem] text-muted">
                          {a.model} <span className="ml-1 text-[#8f8f95] tabular-nums">{text.perMinute(money(a.rate))}</span>
                        </p>
                      </div>
                      {target ? (
                        <motion.span
                          key="preview"
                          initial={reduce ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex items-center gap-2 text-xs font-medium text-info tabular-nums"
                        >
                          {text.addedCost(money(add * a.rate))}
                          <span className="rounded-[0.3125rem] border border-line bg-surface px-[0.4375rem] leading-5">
                            {text.addedTime(add, formatTime(freeAt(a) + add))}
                          </span>
                        </motion.span>
                      ) : busy ? (
                        <span className="rounded-[0.3125rem] bg-raised px-[0.4375rem] text-xs leading-[1.3125rem] text-muted tabular-nums">
                          {text.busyUntil(formatTime(freeAt(a)))}
                        </span>
                      ) : (
                        <span className="rounded-[0.3125rem] bg-success-bg px-[0.4375rem] text-xs leading-[1.3125rem] font-medium text-success">{text.free}</span>
                      )}
                    </div>
                    {queue.length > 0 && (
                      <ul aria-label={text.queue(a.name)} className="mt-[0.3125rem] flex list-none flex-wrap gap-1.5 p-0">
                        {queue.map((q, i) => {
                          const fresh = mine.some((x) => x.task.id === q.id);
                          return (
                            <motion.li
                              key={q.id}
                              initial={fresh && !reduce ? { opacity: 0, x: -48, scale: 0.92 } : false}
                              animate={{ opacity: 1, x: 0, scale: 1 }}
                              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                              className={cn(
                                "flex h-6 items-center gap-1.5 rounded-sm px-2 text-[0.78125rem] whitespace-nowrap @max-[44rem]:h-auto @max-[44rem]:min-h-6 @max-[44rem]:max-w-full @max-[44rem]:py-0.5 @max-[44rem]:whitespace-normal",
                                i === 0 ? "bg-[#1c3554] font-medium text-info" : "border border-line bg-surface text-muted",
                              )}
                            >
                              {i === 0 ? <Spinner /> : <Icons icons={q.icons} />}
                              {q.title}
                            </motion.li>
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
  );
}
