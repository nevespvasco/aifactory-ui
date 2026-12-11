import { useEffect, useState, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/cn";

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

export interface DelegateBoardProps {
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
  /** Initial state of the Auto switch (delegates remaining tasks one by one). */
  defaultAuto?: boolean;
  /** Play the delegation demo without flipping the switch. */
  autoPlay?: boolean;
  /** How long a suggested assignment is previewed before it is made, ms. */
  previewMs?: number;
  /** Pause between automatic assignments, ms. */
  gapMs?: number;
  onAssign?: (taskId: string, agentId: string) => void;
  onAutoChange?: (auto: boolean) => void;
  className?: string;
}

const clock = (m: number) => `${Math.floor(m / 60) % 24}:${String(Math.round(m) % 60).padStart(2, "0")}`;
const money = (n: number) => `$${n.toFixed(2)}`;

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
  defaultAuto = false,
  autoPlay = false,
  previewMs = 1500,
  gapMs = 800,
  onAssign,
  onAutoChange,
  className,
}: DelegateBoardProps) {
  const reduce = useReducedMotion();
  const [assigned, setAssigned] = useState<Assigned[]>([]);
  const [auto, setAuto] = useState(defaultAuto);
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

  const assign = (taskId: string, agentId: string) => {
    const task = open.find((t) => t.id === taskId);
    if (!task) return;
    setAssigned((xs) => [...xs, { task, agentId, minutes: minutesFor(task, agentId) }]);
    setHeld(null);
    setOver(null);
    setPeek(null);
    onAssign?.(taskId, agentId);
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
      assign(task.id, agent.id);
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
    <section aria-label={title} className={cn("w-[47.25rem] rounded-2xl border border-line bg-surface shadow-card", className)}>
      <header className="flex h-[3.4375rem] items-center gap-2.5 border-b border-line pr-[0.875rem] pl-5">
        {icon && <span className="grid size-3 place-items-center text-info [&_svg]:size-3">{icon}</span>}
        <h3 className="ml-0.5 text-[0.84375rem] font-medium text-fg">{title}</h3>
        <p className="text-[0.78125rem] text-muted">{hint}</p>
        <label className="ml-auto flex items-center gap-2.5 text-[0.78125rem] text-muted">
          Auto
          <Switch.Root
            checked={auto}
            onCheckedChange={(v) => {
              setAuto(v);
              onAutoChange?.(v);
            }}
            className="relative h-4 w-7 rounded-full bg-white/15 transition-colors duration-200 data-[state=checked]:bg-accent"
          >
            <Switch.Thumb className="block size-3 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out-quint data-[state=checked]:translate-x-[0.875rem]" />
          </Switch.Root>
        </label>
      </header>

      <div className="flex gap-3 p-3 pl-[0.8125rem]">
        <div className="w-[14.6875rem] shrink-0 rounded-xl bg-white/[0.035] p-1.5">
          <p id="db-unassigned" className="flex h-[1.875rem] items-center gap-1.5 px-1.5 text-[0.78125rem] text-muted">
            Unassigned
            <span className="rounded-xs border border-line bg-surface px-1.5 text-[0.6875rem] leading-4 text-fg-soft tabular-nums">
              {open.length}
            </span>
          </p>
          <ul aria-labelledby="db-unassigned" className="flex list-none flex-col p-0">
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
                      aria-describedby="db-help"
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
                          <Icons icons={t.icons} />~{t.minutes} min
                        </span>
                      </span>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          <p id="db-help" className="sr-only">
            Press Enter to pick up the task, then choose an agent. Escape cancels.
          </p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex h-5 items-center justify-between px-1 text-[0.78125rem] text-muted">
            <span id="db-agents">Agents</span>
            <span className="tabular-nums">{money(total)} in queues</span>
          </div>
          <ul aria-labelledby="db-agents" className="mt-2 flex list-none flex-col gap-1 p-0">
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
                  aria-label={held ? `Assign to ${a.name}` : undefined}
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
                          {a.model} <span className="ml-1 text-subtle tabular-nums">{money(a.rate)}/min</span>
                        </p>
                      </div>
                      {target ? (
                        <motion.span
                          key="preview"
                          initial={reduce ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex items-center gap-2 text-xs font-medium text-info tabular-nums"
                        >
                          +{money(add * a.rate)}
                          <span className="rounded-[0.3125rem] border border-line bg-surface px-[0.4375rem] leading-5">
                            +{add}m until {clock(freeAt(a) + add)}
                          </span>
                        </motion.span>
                      ) : busy ? (
                        <span className="rounded-[0.3125rem] bg-raised px-[0.4375rem] text-xs leading-[1.3125rem] text-muted tabular-nums">
                          Busy until {clock(freeAt(a))}
                        </span>
                      ) : (
                        <span className="rounded-[0.3125rem] bg-success-bg px-[0.4375rem] text-xs leading-[1.3125rem] font-medium text-success">Free</span>
                      )}
                    </div>
                    {queue.length > 0 && (
                      <ul aria-label={`${a.name} queue`} className="mt-[0.3125rem] flex list-none flex-wrap gap-1.5 p-0">
                        {queue.map((q, i) => {
                          const fresh = mine.some((x) => x.task.id === q.id);
                          return (
                            <motion.li
                              key={q.id}
                              initial={fresh && !reduce ? { opacity: 0, x: -48, scale: 0.92 } : false}
                              animate={{ opacity: 1, x: 0, scale: 1 }}
                              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                              className={cn(
                                "flex h-6 items-center gap-1.5 rounded-sm px-2 text-[0.78125rem] whitespace-nowrap",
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
