import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export type AwayTaskStatus = "needs-you" | "failed" | "done";

export interface AwayTask {
  /** Stable id. */
  id: string;
  /** Task name. */
  title: string;
  /** What happened or what it is waiting on. */
  detail: string;
  /** Outcome while the user was away. */
  status: AwayTaskStatus;
  /** Overrides the default action label (Decide / Retry / Open). */
  actionLabel?: string;
}

export interface AwayTaskUpdate {
  /** Delay after mount, in milliseconds. */
  afterMs: number;
  /** Task to change. */
  taskId: string;
  /** Fields to overwrite. */
  patch: Partial<Omit<AwayTask, "id">>;
}

export interface AwaySummaryProps {
  /** Card heading. */
  title?: string;
  /** How long the user was away, already formatted ("2h 14m"). */
  duration?: string;
  /** Everything the agent did, most important first. */
  tasks: AwayTask[];
  /** Rows shown before "Show N more". */
  visibleCount?: number;
  /** Controlled expanded state. */
  expanded?: boolean;
  /** Initial expanded state when uncontrolled. */
  defaultExpanded?: boolean;
  /** Called when the list is expanded or collapsed. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Called from a row's action button. */
  onAction?: (task: AwayTask) => void;
  /** Called from "Got it". Omit to hide the button. */
  onDismiss?: () => void;
  /** Label of the dismiss button. */
  dismissLabel?: string;
  /** Scripted task changes applied after mount, e.g. an agent that keeps resolving work while the card is open. */
  updates?: AwayTaskUpdate[];
  className?: string;
}

const statusMeta: Record<AwayTaskStatus, { color: string; action: string; one: string; many: string; a11y: string }> = {
  "needs-you": { color: "#e9bf53", action: "Decide", one: "needs you", many: "need you", a11y: "Needs you" },
  failed: { color: "#f2655a", action: "Retry", one: "failed", many: "failed", a11y: "Failed" },
  done: { color: "#4aa8f5", action: "Open", one: "done", many: "done", a11y: "Done" },
};
const order: AwayTaskStatus[] = ["needs-you", "failed", "done"];
const ease = [0.22, 1, 0.36, 1] as const;

function StatusIcon({ status }: { status: AwayTaskStatus }) {
  const reduced = useReducedMotion();
  const color = statusMeta[status].color;
  return (
    <span className="relative flex size-3 shrink-0" role="img" aria-label={statusMeta[status].a11y}>
      <AnimatePresence initial={false}>
        <motion.svg
          key={status}
          viewBox="0 0 12 12"
          className="absolute inset-0 size-3"
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.3, ease }}
        >
          {status === "needs-you" && (
            <>
              <circle cx="6" cy="6" r="5.1" fill="none" stroke={color} strokeWidth="1.5" />
              <circle cx="6" cy="6" r="2" fill={color} />
            </>
          )}
          {status === "failed" && (
            <>
              <circle cx="6" cy="6" r="6" fill={color} />
              <path d="M6 3.2v3.3" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
              <circle cx="6" cy="8.7" r=".85" fill="#fff" />
            </>
          )}
          {status === "done" && (
            <>
              <circle cx="6" cy="6" r="6" fill={color} />
              <motion.path
                d="M3.6 6.2 5.3 7.9 8.5 4.5"
                fill="none"
                stroke="#fff"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.3, delay: 0.12, ease: "easeOut" }}
              />
            </>
          )}
        </motion.svg>
      </AnimatePresence>
    </span>
  );
}

/** Re-mounts its content with a short blur-in whenever `id` changes. */
function Swap({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  const first = useRef(true);
  useEffect(() => {
    first.current = false;
  }, []);
  return (
    <motion.span
      key={id}
      className={cn("inline-block", className)}
      initial={first.current ? false : reduced ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)" }}
      animate={{ opacity: 1, filter: "blur(0px)" }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {children}
    </motion.span>
  );
}

/** Recap card for a chat thread: what an agent finished, failed at or is waiting on since the user left. */
export function AwaySummary({
  title = "While you were away",
  duration,
  tasks: tasksProp,
  visibleCount = 5,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  onAction,
  onDismiss,
  dismissLabel = "Got it",
  updates,
  className,
}: AwaySummaryProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const [patches, setPatches] = useState<Record<string, Partial<AwayTask>>>({});
  const [expandedInner, setExpandedInner] = useState(defaultExpanded);
  const expanded = expandedProp ?? expandedInner;

  useEffect(() => {
    setPatches({});
    if (!updates?.length) return;
    const timers = updates.map((u) =>
      setTimeout(() => setPatches((p) => ({ ...p, [u.taskId]: { ...p[u.taskId], ...u.patch } })), u.afterMs),
    );
    return () => timers.forEach(clearTimeout);
  }, [updates]);

  const tasks = useMemo(() => tasksProp.map((t) => ({ ...t, ...patches[t.id] })), [tasksProp, patches]);
  const counts = order.map((s) => [s, tasks.filter((t) => t.status === s).length] as const).filter(([, n]) => n > 0);
  const head = tasks.slice(0, visibleCount);
  const rest = tasks.slice(visibleCount);

  const toggle = () => {
    setExpandedInner(!expanded);
    onExpandedChange?.(!expanded);
  };

  const row = (t: AwayTask, i: number) => {
    const meta = statusMeta[t.status];
    const label = t.actionLabel ?? meta.action;
    const primary = t.status === "needs-you";
    return (
      <li key={t.id} className="flex h-12 items-center gap-[0.6875rem] pl-[0.875rem] pr-[0.6875rem]">
        <span className="-mt-[1.125rem] flex">
          <StatusIcon status={t.status} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.8125rem] font-medium leading-[1.125rem] text-fg">{t.title}</p>
          <p
            className="animate-fade-in truncate text-[0.75rem] leading-[1.125rem] text-[#8e8e90]"
            style={{ animationDuration: "0.4s", animationDelay: `${150 + i * 50}ms` }}
          >
            <Swap id={t.detail}>{t.detail}</Swap>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAction?.(t)}
          aria-label={`${label}: ${t.title}`}
          className={cn(
            "inline-flex h-[1.625rem] min-w-[3.75rem] leading-none shrink-0 items-center justify-center rounded-md px-[0.625rem] text-[0.75rem] font-medium",
            "transition-[background-color,color,border-color,box-shadow,transform] duration-200 ease-out-quint active:scale-[0.97]",
            primary
              ? "border border-line bg-[#1c1c1e] text-fg shadow-button hover:bg-raised"
              : "border border-transparent text-[#b5b5b7] hover:bg-raised hover:text-fg",
          )}
        >
          <Swap id={label}>{label}</Swap>
        </button>
      </li>
    );
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("w-[37.5rem] max-w-full overflow-hidden rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      <header className="flex h-[2.4375rem] items-center justify-between gap-4 border-b border-line pl-[0.875rem] pr-[0.875rem]">
        <h3 id={`${id}-title`} className="truncate text-[0.8125rem] font-medium text-fg">
          {title}
          {duration && <span className="font-normal text-[#8e8e90]"> · {duration}</span>}
        </h3>
        <ul className="flex shrink-0 items-center text-[0.75rem] text-[#8e8e90]" aria-live="polite">
          {counts.map(([s, n], i) => (
            <li key={s} className="flex items-center">
              {i > 0 && <span aria-hidden className="mx-[0.4375rem] text-[#5a5a5e]">·</span>}
              <span aria-hidden className="mr-[0.5625rem] size-[0.3125rem] rounded-full" style={{ background: statusMeta[s].color }} />
              <Swap id={`${s}-${n}`} className="tabular-nums">
                {n} {n === 1 ? statusMeta[s].one : statusMeta[s].many}
              </Swap>
            </li>
          ))}
        </ul>
      </header>

      <ul className="pb-[0.1875rem] pt-[0.3125rem]">
        {head.map(row)}
        <AnimatePresence initial={false}>
          {expanded && rest.length > 0 && (
            <motion.li
              key="rest"
              className="overflow-hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.3, ease }}
            >
              <ul id={`${id}-rest`}>{rest.map((t, i) => row(t, i))}</ul>
            </motion.li>
          )}
        </AnimatePresence>
      </ul>

      {(rest.length > 0 || onDismiss) && (
        <footer className="flex h-[2.375rem] items-center justify-between border-t border-line pl-[0.375rem] pr-[0.4375rem]">
          {rest.length > 0 ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={`${id}-rest`}
              onClick={toggle}
              className="inline-flex h-[1.625rem] items-center gap-[0.375rem] rounded-md px-2 text-[0.75rem] font-medium text-[#b5b5b7] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg"
            >
              {expanded ? "Show less" : `Show ${rest.length} more`}
              <ChevronDown
                className={cn("size-3 text-[#77777b] transition-transform duration-200 ease-out-quint", expanded && "rotate-180")}
                strokeWidth={1.75}
              />
            </button>
          ) : (
            <span />
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex h-[1.625rem] items-center gap-[0.5625rem] rounded-md px-2 text-[0.75rem] font-medium text-[#b5b5b7] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg"
            >
              <Check className="size-3 text-[#8e8e90]" strokeWidth={1.75} />
              {dismissLabel}
            </button>
          )}
        </footer>
      )}
    </section>
  );
}
