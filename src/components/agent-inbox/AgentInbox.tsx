import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { ToggleGroup } from "radix-ui";
import { Menu, Search, Wrench } from "lucide-react";
import { cn } from "@/lib/cn";

export type AgentInboxStatus = "waiting" | "running" | "done" | "failed";
export type AgentInboxView = "board" | "list";

export interface AgentInboxLogEntry {
  /** Stable id. */
  id: string;
  /** What the agent did, e.g. "Wrote migration 0042_split_users". */
  text: string;
  /** Relative time, e.g. "4m ago". */
  time: string;
}

export interface AgentInboxApproval {
  /** Label of the confirming button. */
  approveLabel?: string;
  /** Label of the declining button. */
  rejectLabel?: string;
  /** Log line appended when the user approves, e.g. "Approved by you – running on production". */
  approvedText?: string;
  /** Log line appended when the user rejects. */
  rejectedText?: string;
}

export interface AgentInboxItem {
  /** Stable id. */
  id: string;
  /** Task title. */
  title: string;
  /** What the agent is doing; clamped to two lines until the card is expanded. */
  description: string;
  /** Run state; decides the glyph colour, the status line and the column. */
  status: AgentInboxStatus;
  /** Run time in seconds. Ticks while `running` (and `live`). */
  elapsedSeconds?: number;
  /** How long the agent has been waiting for the user, in seconds. Ticks while `waiting`. */
  waitingSeconds?: number;
  /** Number of searches / reads the agent made. */
  searches?: number;
  /** Number of tool calls the agent made. */
  toolCalls?: number;
  /** Model name shown above the activity log, e.g. "Opus 5.5". */
  model?: string;
  /** Activity log, oldest first. Only the newest `maxLogEntries` are shown. */
  log?: AgentInboxLogEntry[];
  /** Present when the agent needs a decision; renders Reject / Approve while `waiting`. */
  approval?: AgentInboxApproval;
}

export interface AgentInboxColumn {
  /** Stable id. */
  id: string;
  /** Column heading. */
  label: string;
  /** Statuses that live in this column. */
  statuses: AgentInboxStatus[];
}

export interface AgentInboxProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Breadcrumb before the title. */
  section?: string;
  /** Inbox title. */
  title?: string;
  /** Agent runs. Used as initial state; approving / rejecting updates the run in place. */
  items: AgentInboxItem[];
  /** Board columns, left to right. */
  columns?: AgentInboxColumn[];
  /** Controlled view. */
  view?: AgentInboxView;
  /** Initial view when uncontrolled. */
  defaultView?: AgentInboxView;
  /** Called when the Board / List switch changes. */
  onViewChange?: (view: AgentInboxView) => void;
  /** Id of the card that starts expanded. */
  defaultExpandedId?: string | null;
  /** Tick the run and waiting timers every second. */
  live?: boolean;
  /** Plays the recording's script once: opens the first card awaiting approval, then approves it. */
  autoPlay?: boolean;
  /** Delay before auto-play opens the card, in ms. */
  autoPlayOpenMs?: number;
  /** Delay between opening and approving during auto-play, in ms. */
  autoPlayApproveMs?: number;
  /** Time an approved / rejected card stays in place before it moves to its new column, in ms. */
  moveDelayMs?: number;
  /** Newest log entries shown in an expanded card. */
  maxLogEntries?: number;
  /** Label of the button shown once a run no longer needs a decision. */
  openLabel?: string;
  /** Called when a card is expanded or collapsed. */
  onItemToggle?: (item: AgentInboxItem, expanded: boolean) => void;
  /** Called when the user approves a run. */
  onApprove?: (item: AgentInboxItem) => void;
  /** Called when the user rejects a run. */
  onReject?: (item: AgentInboxItem) => void;
  /** Called when "Open" is pressed. */
  onOpen?: (item: AgentInboxItem) => void;
  /** Disables every control. */
  disabled?: boolean;
}

const DEFAULT_COLUMNS: AgentInboxColumn[] = [
  { id: "needs-you", label: "Needs you", statuses: ["waiting", "failed"] },
  { id: "running", label: "Running", statuses: ["running"] },
  { id: "done", label: "Done", statuses: ["done"] },
];

const STATUS_COLOR: Record<AgentInboxStatus, string> = {
  waiting: "#e9c046",
  running: "#4aa8f7",
  done: "#52cf90",
  failed: "#f2645c",
};

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Passing `onUpdate` keeps motion on the main thread, so opacity / blur stay in step with the height animations. */
const MAIN_THREAD = () => {};

function formatDuration(total: number) {
  const s = Math.max(Math.floor(total), 0);
  const m = Math.floor(s / 60);
  return `${m}m ${String(s % 60).padStart(2, "0")}s`;
}

/** Four-point agent sparkle with its trailing dot. */
function Sparkle({ color, className }: { color: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className={cn("size-3.5 shrink-0", className)} fill={color}>
      <path d="M5.6 0.8c0.35 2.6 1.6 3.85 4.2 4.2v0.6c-2.6 0.35-3.85 1.6-4.2 4.2h-0.6c-0.35-2.6-1.6-3.85-4.2-4.2v-0.6c2.6-0.35 3.85-1.6 4.2-4.2z" />
      <circle cx="11.2" cy="10.9" r="1.1" />
    </svg>
  );
}

function StatusIcon({ status }: { status: AgentInboxStatus }) {
  if (status === "waiting")
    return (
      <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0">
        <path d="M6 1.6c0.35 0 0.65 0.18 0.83 0.5l4 7.1c0.36 0.64-0.1 1.4-0.83 1.4H2c-0.73 0-1.19-0.76-0.83-1.4l4-7.1c0.18-0.32 0.48-0.5 0.83-0.5z" fill={STATUS_COLOR.waiting} />
      </svg>
    );
  if (status === "running")
    return (
      <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0 animate-spin-slow" fill="none">
        <circle cx="6" cy="6" r="4.4" stroke="#27405c" strokeWidth="1.7" />
        <path d="M6 1.6a4.4 4.4 0 0 1 4.4 4.4" stroke={STATUS_COLOR.running} strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  if (status === "done")
    return (
      <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0">
        <circle cx="6" cy="6" r="3.2" fill={STATUS_COLOR.done} />
      </svg>
    );
  return (
    <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0">
      <circle cx="6" cy="6" r="5" fill={STATUS_COLOR.failed} />
      <rect x="5.3" y="3" width="1.4" height="3.6" rx="0.7" fill="#1f1f21" />
      <circle cx="6" cy="8.4" r="0.85" fill="#1f1f21" />
    </svg>
  );
}

function BoardIcon() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="2.2" y="2.2" width="3.4" height="9.6" rx="1.1" />
      <rect x="8.4" y="2.2" width="3.4" height="5.6" rx="1.1" />
    </svg>
  );
}

interface InternalItem extends AgentInboxItem {
  columnId: string;
}

/**
 * Inbox of agent runs grouped by what they need: runs waiting for a decision expand to show the
 * agent's log with Reject / Approve; an approved run turns "running" and moves to its new column.
 */
export function AgentInbox({
  section = "Agents",
  title = "Agent inbox",
  items,
  columns = DEFAULT_COLUMNS,
  view: viewProp,
  defaultView = "board",
  onViewChange,
  defaultExpandedId = null,
  live = true,
  autoPlay = false,
  autoPlayOpenMs = 400,
  autoPlayApproveMs = 2500,
  moveDelayMs = 1000,
  maxLogEntries = 4,
  openLabel = "Open",
  onItemToggle,
  onApprove,
  onReject,
  onOpen,
  disabled = false,
  className,
  ...props
}: AgentInboxProps) {
  const reduced = useReducedMotion();
  const uid = useId();
  const columnOf = useCallback(
    (status: AgentInboxStatus) => columns.find((c) => c.statuses.includes(status))?.id ?? columns[0]?.id ?? "",
    [columns],
  );

  const [state, setState] = useState<InternalItem[]>(() => items.map((it) => ({ ...it, columnId: columnOf(it.status) })));
  const [expandedId, setExpandedId] = useState<string | null>(defaultExpandedId);
  const [viewState, setViewState] = useState<AgentInboxView>(defaultView);
  const [tick, setTick] = useState(0);
  const view = viewProp ?? viewState;

  // Reset when the data set changes.
  const itemsRef = useRef(items);
  useEffect(() => {
    if (itemsRef.current === items) return;
    itemsRef.current = items;
    setState(items.map((it) => ({ ...it, columnId: columnOf(it.status) })));
  }, [items, columnOf]);

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [live]);

  const moveTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const timers = moveTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  const decide = useCallback(
    (id: string, approved: boolean) => {
      const current = state.find((it) => it.id === id);
      if (!current || current.status !== "waiting") return;
      const status: AgentInboxStatus = approved ? "running" : "failed";
      const text = approved ? current.approval?.approvedText : current.approval?.rejectedText;
      setState((prev) =>
        prev.map((it) =>
          it.id === id
            ? { ...it, status, log: text ? [...(it.log ?? []), { id: `${id}-decision`, text, time: "now" }] : it.log }
            : it,
        ),
      );
      (approved ? onApprove : onReject)?.(current);
      const target = columnOf(status);
      if (target === current.columnId) return;
      // The card stays put for a beat, then travels to the top of its new column.
      const t = setTimeout(() => {
        moveTimers.current.delete(t);
        setState((prev) => {
          const it = prev.find((x) => x.id === id);
          if (!it) return prev;
          return [{ ...it, columnId: target }, ...prev.filter((x) => x.id !== id)];
        });
        // It lands still open, then folds away.
        const c = setTimeout(() => {
          moveTimers.current.delete(c);
          setExpandedId((e) => (e === id ? null : e));
        }, reduced ? 0 : 450);
        moveTimers.current.add(c);
      }, moveDelayMs);
      moveTimers.current.add(t);
    },
    [state, columnOf, moveDelayMs, onApprove, onReject, reduced],
  );

  // Auto-play: open the first run awaiting approval, then approve it.
  const [demoStep, setDemoStep] = useState(0);
  const decideRef = useRef(decide);
  decideRef.current = decide;
  const demoTarget = useRef<string | null>(null);
  useEffect(() => {
    if (!autoPlay || disabled || demoStep > 1) return;
    const t = setTimeout(
      () => {
        if (demoStep === 0) {
          const target = state.find((it) => it.status === "waiting" && it.approval);
          demoTarget.current = target?.id ?? null;
          if (target) setExpandedId(target.id);
        } else if (demoTarget.current) {
          decideRef.current(demoTarget.current, true);
        }
        setDemoStep((s) => s + 1);
      },
      demoStep === 0 ? autoPlayOpenMs : autoPlayApproveMs,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, disabled, demoStep, autoPlayOpenMs, autoPlayApproveMs]);

  // FLIP: cards glide from their previous spot whenever the arrangement changes.
  const cardEls = useRef(new Map<string, HTMLElement>());
  const prevRects = useRef(new Map<string, DOMRect>());
  const layoutKey = useMemo(() => `${view}|${state.map((it) => `${it.id}:${it.columnId}`).join(",")}`, [view, state]);
  const lastKey = useRef(layoutKey);
  useLayoutEffect(() => {
    const changed = lastKey.current !== layoutKey;
    lastKey.current = layoutKey;
    const next = new Map<string, DOMRect>();
    cardEls.current.forEach((el, id) => next.set(id, el.getBoundingClientRect()));
    if (changed && !reduced) {
      next.forEach((rect, id) => {
        const before = prevRects.current.get(id);
        const el = cardEls.current.get(id);
        if (!before || !el || typeof el.animate !== "function") return;
        const dx = before.left - rect.left;
        const dy = before.top - rect.top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        // No z-index: later cards paint over a card flying in above them, as in the reference.
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
          duration: Math.abs(dx) > 1 ? 520 : 420,
          easing: EASE,
        });
      });
    }
    prevRects.current = next;
  });

  const setView = (v: string) => {
    if (v !== "board" && v !== "list") return;
    if (viewProp === undefined) setViewState(v);
    onViewChange?.(v);
  };

  const toggle = (it: InternalItem) => {
    const open = expandedId !== it.id;
    setExpandedId(open ? it.id : null);
    onItemToggle?.(it, open);
  };

  const counts = (it: InternalItem) =>
    it.searches === undefined && it.toolCalls === undefined ? null : (
      <span className="flex shrink-0 items-center pl-2.5 text-[0.78125rem] text-[#77777d] tabular-nums">
        {it.searches !== undefined && (
          <span className="flex items-center gap-1.5" title={`${it.searches} searches`}>
            <Search aria-hidden className="size-[0.6875rem]" strokeWidth={2.25} />
            <span className="sr-only">Searches: </span>
            {it.searches}
          </span>
        )}
        {it.searches !== undefined && it.toolCalls !== undefined && <span aria-hidden className="mx-2.5 h-[1.125rem] w-px bg-line" />}
        {it.toolCalls !== undefined && (
          <span className="flex items-center gap-1.5" title={`${it.toolCalls} tool calls`}>
            <Wrench aria-hidden className="size-[0.6875rem]" strokeWidth={2.25} />
            <span className="sr-only">Tool calls: </span>
            {it.toolCalls}
          </span>
        )}
      </span>
    );

  const statusLabel = (it: InternalItem) => {
    if (it.status === "failed") return "Failed";
    if (it.status === "waiting")
      return `Waiting for you${it.waitingSeconds === undefined ? "" : ` · ${formatDuration(it.waitingSeconds + tick)}`}`;
    if (it.elapsedSeconds === undefined) return it.status === "done" ? "Done" : "Running";
    return formatDuration(it.elapsedSeconds + (it.status === "running" ? tick : 0));
  };

  const btn =
    "inline-flex h-7 items-center rounded-md px-3 text-[0.8125rem] font-medium transition-[background-color,transform,opacity] duration-150 ease-out-quint " +
    "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45";

  const renderCard = (it: InternalItem) => {
    const expanded = expandedId === it.id;
    const log = (it.log ?? []).slice(-maxLogEntries);
    const hasDetails = !!it.model || log.length > 0 || !!it.approval;
    const panelId = `${uid}-${it.id}-details`;
    return (
      <li
        key={it.id}
        ref={(el) => {
          if (el) cardEls.current.set(it.id, el);
          else cardEls.current.delete(it.id);
        }}
        className={cn(
          "relative rounded-xl border bg-[#1f1f21] shadow-card transition-[border-color] duration-200",
          expanded ? "border-line-strong" : "border-line hover:border-line-strong",
        )}
      >
        <button
          type="button"
          disabled={disabled}
          aria-expanded={expanded}
          aria-controls={hasDetails ? panelId : undefined}
          onClick={() => toggle(it)}
          className="block w-full rounded-xl pt-[0.71875rem] pr-3.5 pb-[0.71875rem] pl-3 text-left disabled:pointer-events-none"
        >
          <span className="flex h-5 items-center">
            <Sparkle color={STATUS_COLOR[it.status]} className="ml-[0.1875rem]" />
            <span className="ml-2 min-w-0 truncate text-[0.875rem] font-medium tracking-[-0.005em] text-white">{it.title}</span>
          </span>
          <span className={cn("mt-1.5 block text-[0.8125rem] leading-[1.1875rem] text-[#a3a3a8]", !expanded && "line-clamp-2")}>
            {it.description}
          </span>
          <span className="mt-[0.53125rem] flex flex-wrap items-center gap-y-0 text-[0.78125rem] leading-[1.34375rem]">
            <span className="mr-auto flex items-center gap-2 text-[#c9c9cd] tabular-nums">
              <StatusIcon status={it.status} />
              {statusLabel(it)}
            </span>
            {counts(it)}
          </span>
        </button>

        {hasDetails && (
          <motion.div
            id={panelId}
            role="region"
            aria-label={`${it.title} details`}
            aria-hidden={!expanded}
            inert={!expanded}
            className="overflow-hidden"
            initial={false}
            animate={{ height: expanded ? "auto" : 0 }}
            transition={reduced ? { duration: 0 } : { duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              initial={false}
              animate={{ opacity: expanded ? 1 : 0 }}
              transition={reduced ? { duration: 0 } : { duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              onUpdate={MAIN_THREAD}
            >
              {
                <div className="pr-3.5 pb-3 pl-3">
                  <div className="h-px bg-line" />
                  {it.model && <p className="mt-3 text-[0.78125rem] leading-[1.125rem] text-[#77777d]">{it.model}</p>}
                  {log.length > 0 && (
                    <ol aria-label="Activity" className="mt-2">
                      {log.map((entry, i) => {
                        const latest = i === log.length - 1;
                        return (
                          <motion.li
                            key={entry.id}
                            className="relative flex items-start gap-3 pb-[0.3125rem] pl-3 text-[0.78125rem] leading-[1.125rem]"
                            initial={false}
                            onUpdate={MAIN_THREAD}
                            animate={
                              expanded || reduced
                                ? { opacity: 1, filter: "blur(0px)", y: 0 }
                                : { opacity: 0, filter: "blur(3px)", y: 4 }
                            }
                            transition={
                              reduced
                                ? { duration: 0 }
                                : { duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: expanded ? 0.08 + i * 0.06 : 0 }
                            }
                          >
                            <span
                              aria-hidden
                              className={cn("absolute top-[0.4375rem] left-0 size-1 rounded-full", latest ? "bg-white" : "bg-[#5d5d62]")}
                            />
                            {!latest && <span aria-hidden className="absolute top-[0.875rem] bottom-[-0.25rem] left-[1.5px] w-px bg-line" />}
                            <span className={cn("min-w-0 flex-1", latest ? "text-[#b9b9be]" : "text-[#a3a3a8]")}>{entry.text}</span>
                            <span className="shrink-0 text-[0.78125rem] text-[#77777d]">{entry.time}</span>
                          </motion.li>
                        );
                      })}
                    </ol>
                  )}
                  <div className="mt-2 flex justify-end gap-[0.4375rem]">
                    {it.status === "waiting" && it.approval ? (
                      <>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => decide(it.id, false)}
                          className={cn(btn, "border border-line bg-[#1b1b1d] text-fg hover:bg-raised")}
                        >
                          {it.approval.rejectLabel ?? "Reject"}
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => decide(it.id, true)}
                          className={cn(btn, "bg-[#f4f4f5] text-[#1f1f21] hover:bg-white")}
                        >
                          {it.approval.approveLabel ?? "Approve"}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onOpen?.(it)}
                        className={cn(btn, "border border-line bg-[#1b1b1d] text-fg hover:bg-raised")}
                      >
                        {openLabel}
                      </button>
                    )}
                  </div>
                </div>
              }
            </motion.div>
          </motion.div>
        )}
      </li>
    );
  };

  return (
    <div {...props} className={cn("w-[44.75rem] max-w-full", disabled && "opacity-60", className)}>
      <div className="flex h-8 items-center justify-between">
        <nav aria-label="Breadcrumb" className="flex items-center pl-px text-[0.875rem]">
          <span className="text-[#77777d]">{section}</span>
          <span aria-hidden className="mx-[0.6875rem] text-[#55555a]">
            /
          </span>
          <h2 aria-current="page" className="font-medium text-fg">
            {title}
          </h2>
        </nav>
        <ToggleGroup.Root
          type="single"
          value={view}
          onValueChange={setView}
          disabled={disabled}
          aria-label="View"
          className="flex h-8 items-center rounded-[0.625rem] bg-[#18181a] p-[0.1875rem]"
        >
          {(["board", "list"] as const).map((v) => (
            <ToggleGroup.Item
              key={v}
              value={v}
              className={cn(
                "flex h-[1.625rem] items-center gap-1.5 rounded-[0.4375rem] px-2.5 text-[0.8125rem] font-medium capitalize transition-colors duration-150 ease-out-quint",
                "text-[#85858b] hover:text-fg data-[state=on]:bg-[#232325] data-[state=on]:text-fg disabled:pointer-events-none",
              )}
            >
              {v === "board" ? <BoardIcon /> : <Menu aria-hidden className="size-3.5" strokeWidth={1.75} />}
              {v}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>

      <div className={cn("-mx-px mt-3 grid items-start gap-[0.5625rem]", view === "board" ? "grid-cols-3" : "grid-cols-1")}>
        {columns.map((col) => {
          const list = state.filter((it) => it.columnId === col.id);
          const headingId = `${uid}-${col.id}`;
          return (
            <section key={col.id} aria-labelledby={headingId} className="min-w-0 rounded-[0.875rem] bg-[#18181a] p-[0.1875rem]">
              <header className="relative flex h-[2.125rem] items-center justify-center">
                <Sparkle color="#3f83d6" className="absolute top-[0.8125rem] left-[0.8125rem] size-3" />
                <h3 id={headingId} className="text-[0.6875rem] font-medium tracking-[0.09em] text-[#77777d] uppercase">
                  {col.label}
                </h3>
                <span
                  aria-label={`${list.length} runs`}
                  className="absolute top-[0.5625rem] right-2 grid h-[1.125rem] min-w-5 place-items-center rounded-[0.3125rem] bg-[#252527] px-1 text-[0.71875rem] text-[#a3a3a8] tabular-nums"
                >
                  {list.length}
                </span>
              </header>
              <ul className={cn("flex flex-col gap-1.5", list.length === 0 && "min-h-[3.75rem]")}>{list.map(renderCard)}</ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
