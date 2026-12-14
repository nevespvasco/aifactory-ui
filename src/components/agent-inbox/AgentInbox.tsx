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
import { Search, Wrench } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Run time in seconds shown once the run starts after approval (default: the item's `elapsedSeconds`). */
  startSeconds?: number;
}

export interface AgentInboxRetry {
  /** Label of the retry button shown on a failed run. */
  label?: string;
  /** Log line appended when the user retries. */
  text?: string;
  /** Run time in seconds shown once the retry starts. Default 0. */
  startSeconds?: number;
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
  /** Present on a failed run to offer a retry; the run then turns `running`. */
  retry?: AgentInboxRetry;
}

export interface AgentInboxColumn {
  /** Stable id. */
  id: string;
  /** Column heading. */
  label: string;
  /** Statuses that live in this column. */
  statuses: AgentInboxStatus[];
}

/** Every UI text of the inbox, so it can be translated. */
export interface AgentInboxLabels {
  /** Default breadcrumb section (when `section` is not set). */
  section: string;
  /** Default inbox title (when `title` is not set). */
  title: string;
  /** Accessible name of the breadcrumb. */
  breadcrumb: string;
  /** Accessible name of the Board / List switch. */
  view: string;
  /** Text of the two view buttons. */
  views: Record<AgentInboxView, string>;
  /** Headings of the default columns (when `columns` is not set). */
  columns: { needsYou: string; running: string; done: string };
  /** Accessible name of a column's run count. */
  runs: (count: number) => string;
  /** Accessible name of the expanded details of a card. */
  details: (title: string) => string;
  /** Accessible name of the activity log. */
  activity: string;
  /** Status line: waiting for the user (the waiting time follows when known). */
  waitingForYou: string;
  /** Status line of a failed run. */
  failed: string;
  /** Status line of a finished run without a time. */
  done: string;
  /** Status line of a running run without a time. */
  running: string;
  /** Tooltip of the searches count. */
  searches: (count: number) => string;
  /** Screen-reader prefix of the searches count. */
  searchesPrefix: string;
  /** Tooltip of the tool-calls count. */
  toolCalls: (count: number) => string;
  /** Screen-reader prefix of the tool-calls count. */
  toolCallsPrefix: string;
  /** Default text of the reject button (when the item has no `approval.rejectLabel`). */
  reject: string;
  /** Default text of the approve button (when the item has no `approval.approveLabel`). */
  approve: string;
  /** Default label of the open button (when `openLabel` is not set). */
  open: string;
  /** Time shown on the log line added by a decision. */
  now: string;
  /** Default text of the retry button (when the item has no `retry.label`). */
  retry: string;
  /** Status line of a finished run in the list view; the time follows. */
  doneIn: string;
  /** Live summary: runs that need the user and runs in progress. */
  summary: (needsYou: number, running: number) => string;
}

export interface AgentInboxProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Breadcrumb before the title (default `labels.section`). */
  section?: string;
  /** Inbox title (default `labels.title`). */
  title?: string;
  /**
   * Agent runs. The inbox starts from this list and edits its own copy when a run is approved / rejected.
   * Pass `onItemsChange` to make it controlled: the inbox then never edits the list itself and asks you to.
   */
  items: AgentInboxItem[];
  /** Called with the next list when a run is approved or rejected. Makes `items` controlled (and turns `autoPlay` off). */
  onItemsChange?: (items: AgentInboxItem[]) => void;
  /** Board columns, left to right. */
  columns?: AgentInboxColumn[];
  /** Controlled view. */
  view?: AgentInboxView;
  /** Initial view when uncontrolled. */
  defaultView?: AgentInboxView;
  /** Called when the Board / List switch changes. */
  onViewChange?: (view: AgentInboxView) => void;
  /** Id of the expanded card, `null` for none (controlled). While set, `autoPlay` does not run. */
  expandedId?: string | null;
  /** Id of the card that starts expanded. */
  defaultExpandedId?: string | null;
  /** Called when the expanded card changes. */
  onExpandedIdChange?: (expandedId: string | null) => void;
  /** Tick the run and waiting timers every second. */
  live?: boolean;
  /** Plays the recording's script once: opens the first card awaiting approval, then approves it. Only when uncontrolled; never calls `onApprove`. */
  autoPlay?: boolean;
  /** Delay before auto-play opens the card, in ms. */
  autoPlayOpenMs?: number;
  /** Whether auto-play approves the card after opening it. Default true. */
  autoPlayApprove?: boolean;
  /** Delay between opening and approving during auto-play, in ms. */
  autoPlayApproveMs?: number;
  /** Time an approved / rejected card stays in place before it moves to its new column, in ms. */
  moveDelayMs?: number;
  /** Newest log entries shown in an expanded card. */
  maxLogEntries?: number;
  /** Label of the button shown once a run no longer needs a decision (default `labels.open`). */
  openLabel?: string;
  /** Called when a card is expanded or collapsed. */
  onItemToggle?: (item: AgentInboxItem, expanded: boolean) => void;
  /** Called when the user approves a run. */
  onApprove?: (item: AgentInboxItem) => void;
  /** Called when the user rejects a run. */
  onReject?: (item: AgentInboxItem) => void;
  /** Called when "Open" is pressed. */
  onOpen?: (item: AgentInboxItem) => void;
  /** Called when the user retries a failed run. */
  onRetry?: (item: AgentInboxItem) => void;
  /** Plays the entrance (fade and blur in, status glyphs pop). Default off. */
  intro?: boolean;
  /** Disables every control. */
  disabled?: boolean;
  /** Formats every run / waiting time given in seconds. Defaults to "3m 05s". */
  formatDuration?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<AgentInboxLabels>;
}

const defaultLabels: AgentInboxLabels = {
  section: "Agents",
  title: "Agent inbox",
  breadcrumb: "Breadcrumb",
  view: "Layout",
  views: { board: "Board", list: "List" },
  columns: { needsYou: "Needs you", running: "Running", done: "Done" },
  runs: (count) => `${count} runs`,
  details: (title) => `${title} details`,
  activity: "Activity",
  waitingForYou: "Waiting for you",
  failed: "Failed",
  done: "Done",
  running: "Running",
  searches: (count) => `${count} searches`,
  searchesPrefix: "Searches: ",
  toolCalls: (count) => `${count} tool calls`,
  toolCallsPrefix: "Tool calls: ",
  reject: "Reject",
  approve: "Approve",
  open: "Open",
  now: "now",
  retry: "Retry",
  doneIn: "Done in",
  summary: (needsYou, running) => `${needsYou} ${needsYou === 1 ? "needs" : "need"} you, ${running} running`,
};

const STATUS_COLOR: Record<AgentInboxStatus, string> = {
  waiting: "#e6c24d",
  running: "#4fb0fe",
  done: "#5fc88a",
  failed: "#ff6b5f",
};

const EASE = "cubic-bezier(0.32, 0.72, 0.24, 1)";

const STYLES = `
.ui-agent-inbox-card { box-shadow: 0 0 0 1px #2c2c31, 0 1px 2px color(srgb 0.65098 0.317647 0.941176 / 0.04); transition: box-shadow 0.2s ease; }
.ui-agent-inbox-card:hover, .ui-agent-inbox-card[data-open] { box-shadow: 0 0 0 1px #3a3a40, 0 6px 18px -8px rgb(0 0 0 / 0.6); }
`;

function defaultFormatDuration(total: number) {
  const s = Math.max(Math.floor(total), 0);
  const m = Math.floor(s / 60);
  return m === 0 ? `${s}s` : `${m}m ${String(s % 60).padStart(2, "0")}s`;
}

/** Four-point agent sparkle with its trailing dot. */
function Sparkle({ color, className }: { color: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className={cn("size-3.5 shrink-0", className)} fill="currentColor" style={{ color }}>
      <path d="M5.6 0.8c0.35 2.6 1.6 3.85 4.2 4.2v0.6c-2.6 0.35-3.85 1.6-4.2 4.2h-0.6c-0.35-2.6-1.6-3.85-4.2-4.2v-0.6c2.6-0.35 3.85-1.6 4.2-4.2z" />
      <circle cx="11.2" cy="10.9" r="1.1" />
    </svg>
  );
}

function StatusIcon({ status, intro }: { status: AgentInboxStatus; intro?: boolean }) {
  const icon =
    status === "waiting" ? (
      <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0" style={{ color: STATUS_COLOR[status] }}>
        <path d="M6 1.6c0.35 0 0.65 0.18 0.83 0.5l4 7.1c0.36 0.64-0.1 1.4-0.83 1.4H2c-0.73 0-1.19-0.76-0.83-1.4l4-7.1c0.18-0.32 0.48-0.5 0.83-0.5z" fill="currentColor" />
      </svg>
    ) : status === "running" ? (
      <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0 animate-[spin_0.9s_linear_infinite]" fill="none" style={{ color: STATUS_COLOR.running }}>
        <circle cx="6" cy="6" r="4.4" stroke="#27405c" strokeWidth="1.7" />
        <path d="M6 1.6a4.4 4.4 0 0 1 4.4 4.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ) : status === "done" ? (
      <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0" style={{ color: STATUS_COLOR[status] }}>
        <circle cx="6" cy="6" r="3.2" fill="currentColor" />
      </svg>
    ) : (
      <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0" style={{ color: STATUS_COLOR[status] }}>
        <circle cx="6" cy="6" r="5" fill="currentColor" />
        <path d="M6 3.4v3M6 8.4v0.1" stroke="#1e1e21" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  return (
    <span className={cn("flex size-3 shrink-0", intro && "animate-[ui-pop_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.6]")}>
      {icon}
    </span>
  );
}

function ListIcon() {
  return (
    <svg aria-hidden viewBox="0 0 13 13" className="size-[13px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M2 3.5h9M2 6.5h9M2 9.5h9" />
    </svg>
  );
}

function BoardIcon() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-[13px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="2.2" y="2.2" width="3.4" height="9.6" rx="1.1" />
      <rect x="8.4" y="2.2" width="3.4" height="5.6" rx="1.1" />
    </svg>
  );
}

interface InternalItem extends AgentInboxItem {
  columnId: string;
}

const toInternal = (list: AgentInboxItem[], columnOf: (status: AgentInboxStatus) => string): InternalItem[] =>
  list.map((it) => ({ ...it, columnId: columnOf(it.status) }));

/**
 * Inbox of agent runs grouped by what they need: runs waiting for a decision expand to show the
 * agent's log with Reject / Approve; an approved run turns "running" and moves to its new column.
 */
export function AgentInbox({
  section: sectionProp,
  title: titleProp,
  items,
  onItemsChange,
  columns: columnsProp,
  view: viewProp,
  defaultView = "board",
  onViewChange,
  expandedId: expandedIdProp,
  defaultExpandedId = null,
  onExpandedIdChange,
  live = true,
  autoPlay = false,
  autoPlayOpenMs = 690,
  autoPlayApprove = true,
  autoPlayApproveMs = 2500,
  moveDelayMs = 1000,
  maxLogEntries = 4,
  openLabel: openLabelProp,
  onItemToggle,
  onApprove,
  onReject,
  onOpen,
  onRetry,
  intro = false,
  disabled = false,
  formatDuration = defaultFormatDuration,
  labels: labelOverrides,
  className,
  ...props
}: AgentInboxProps) {
  const reduced = useReducedMotion();
  const uid = useId();
  const t: AgentInboxLabels = { ...defaultLabels, ...labelOverrides };
  const section = sectionProp ?? t.section;
  const title = titleProp ?? t.title;
  const openLabel = openLabelProp ?? t.open;
  const { needsYou, running, done } = t.columns;
  const columns = useMemo<AgentInboxColumn[]>(
    () =>
      columnsProp ?? [
        { id: "needs-you", label: needsYou, statuses: ["waiting", "failed"] },
        { id: "running", label: running, statuses: ["running"] },
        { id: "done", label: done, statuses: ["done"] },
      ],
    [columnsProp, needsYou, running, done],
  );
  const nowLabel = t.now;
  const itemsControlled = onItemsChange !== undefined;
  const columnOf = useCallback(
    (status: AgentInboxStatus) => columns.find((c) => c.statuses.includes(status))?.id ?? columns[0]?.id ?? "",
    [columns],
  );

  const [state, setState] = useState<InternalItem[]>(() => toInternal(items, columnOf));
  const [expandedId, setExpandedId] = useControllableState<string | null>({
    value: expandedIdProp,
    defaultValue: defaultExpandedId,
    onChange: onExpandedIdChange,
  });
  const [view, setView] = useControllableState<AgentInboxView>({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
  const [tick, setTick] = useState(0);

  // Cards that were just decided stay in their column for a beat (controlled lists only: the app owns the status).
  const holding = useRef(new Set<string>());

  // Reset when the data set changes.
  const itemsRef = useRef(items);
  useEffect(() => {
    if (itemsRef.current === items) return;
    itemsRef.current = items;
    setState((prev) =>
      toInternal(items, columnOf).map((it) => {
        const before = itemsControlled && holding.current.has(it.id) ? prev.find((x) => x.id === it.id) : undefined;
        return before ? { ...it, columnId: before.columnId } : it;
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    (id: string, approved: boolean, silent = false) => {
      const current = state.find((it) => it.id === id);
      if (!current || current.status !== "waiting") return;
      const status: AgentInboxStatus = approved ? "running" : "failed";
      const text = approved ? current.approval?.approvedText : current.approval?.rejectedText;
      const start = approved ? (current.approval?.startSeconds ?? current.elapsedSeconds) : current.elapsedSeconds;
      const apply = <T extends AgentInboxItem>(it: T): T =>
        it.id === id
          ? {
              ...it,
              status,
              elapsedSeconds: approved && start !== undefined ? start - (itemsControlled ? 0 : tick) : it.elapsedSeconds,
              log: text ? [...(it.log ?? []), { id: `${id}-decision`, text, time: nowLabel }] : it.log,
            }
          : it;
      if (itemsControlled) onItemsChange?.(items.map(apply));
      else setState((prev) => prev.map(apply));
      // The demo only reports state; it never calls the action callbacks.
      if (!silent) (approved ? onApprove : onReject)?.(current);
      const target = columnOf(status);
      if (target === current.columnId) return;
      if (itemsControlled) holding.current.add(id);
      // The card stays put for a beat, then travels to the top of its new column.
      const timer = setTimeout(() => {
        moveTimers.current.delete(timer);
        holding.current.delete(id);
        setState((prev) => {
          const it = prev.find((x) => x.id === id);
          if (!it) return prev;
          const columnId = columnOf(it.status);
          if (columnId === it.columnId) return prev;
          return [{ ...it, columnId }, ...prev.filter((x) => x.id !== id)];
        });
        // It lands still open, then folds away.
        const c = setTimeout(() => {
          moveTimers.current.delete(c);
          setExpandedId((e) => (e === id ? null : e));
        }, reduced ? 0 : 450);
        moveTimers.current.add(c);
      }, moveDelayMs);
      moveTimers.current.add(timer);
    },
    [state, items, itemsControlled, onItemsChange, columnOf, moveDelayMs, onApprove, onReject, reduced, nowLabel, setExpandedId, tick],
  );

  const retry = (id: string) => {
    const current = state.find((it) => it.id === id);
    if (!current || current.status !== "failed") return;
    const text = current.retry?.text;
    const apply = <T extends AgentInboxItem>(it: T): T =>
      it.id === id
        ? {
            ...it,
            status: "running",
            elapsedSeconds: (current.retry?.startSeconds ?? 0) - (itemsControlled ? 0 : tick),
            log: text ? [...(it.log ?? []), { id: `${id}-retry`, text, time: nowLabel }] : it.log,
          }
        : it;
    if (itemsControlled) onItemsChange?.(items.map(apply));
    else setState((prev) => prev.map(apply));
    onRetry?.(current);
  };

  // Auto-play: open the first run awaiting approval, then approve it.
  const [demoStep, setDemoStep] = useState(0);
  const decideRef = useRef(decide);
  decideRef.current = decide;
  const demoTarget = useRef<string | null>(null);
  useEffect(() => {
    if (!autoPlay || disabled || demoStep > (autoPlayApprove ? 1 : 0) || itemsControlled || expandedIdProp !== undefined) return;
    const timer = setTimeout(
      () => {
        if (demoStep === 0) {
          const target = state.find((it) => it.status === "waiting" && it.approval);
          demoTarget.current = target?.id ?? null;
          if (target) setExpandedId(target.id);
        } else if (demoTarget.current) {
          decideRef.current(demoTarget.current, true, true);
        }
        setDemoStep((s) => s + 1);
      },
      demoStep === 0 ? autoPlayOpenMs : autoPlayApproveMs,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, disabled, demoStep, autoPlayApprove, autoPlayOpenMs, autoPlayApproveMs, itemsControlled, expandedIdProp]);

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
          duration: 560,
          easing: EASE,
        });
      });
    }
    prevRects.current = next;
  });

  const toggle = (it: InternalItem) => {
    const open = expandedId !== it.id;
    setExpandedId(open ? it.id : null);
    onItemToggle?.(it, open);
  };

  const counts = (it: InternalItem) =>
    it.searches === undefined && it.toolCalls === undefined ? null : (
      <span className="flex shrink-0 items-center gap-[19px] pl-2.5 text-[12px] leading-[21.5px] text-[#85858d] tabular-nums">
        {it.searches !== undefined && (
          <span role="group" aria-label={t.searches(it.searches)} className="flex items-center gap-[5px]" title={t.searches(it.searches)}>
            <Search aria-hidden className="size-3" strokeWidth={2.25} />
            {it.searches}
          </span>
        )}
        {it.toolCalls !== undefined && (
          <span role="group" aria-label={t.toolCalls(it.toolCalls)} className="flex items-center gap-[5px]" title={t.toolCalls(it.toolCalls)}>
            <Wrench aria-hidden className="size-3" strokeWidth={2.25} />
            {it.toolCalls}
          </span>
        )}
      </span>
    );

  /** The status line as one or two spans: a lead-in (when there is one) and the time. */
  const statusParts = (it: InternalItem): [string | null, string | null] => {
    const time =
      it.elapsedSeconds === undefined ? null : formatDuration(it.elapsedSeconds + (it.status === "running" ? tick : 0));
    if (it.status === "failed") return [t.failed, null];
    if (it.status === "waiting")
      return [`${t.waitingForYou}${it.waitingSeconds === undefined ? "" : " ·"}`, it.waitingSeconds === undefined ? null : formatDuration(it.waitingSeconds + tick)];
    if (time === null) return [it.status === "done" ? t.done : t.running, null];
    if (view === "list") return [it.status === "done" ? t.doneIn : `${t.running} ·`, time];
    return [null, time];
  };

  const btn =
    "inline-flex h-7 items-center rounded-[8px] px-3 text-[12.5px] font-medium transition-[background-color,opacity] duration-[160ms] ease-[ease] disabled:pointer-events-none disabled:opacity-45";

  const renderCard = (it: InternalItem) => {
    const expanded = expandedId === it.id;
    const log = (it.log ?? []).slice(-maxLogEntries);
    const hasDetails = !!it.model || log.length > 0 || !!it.approval || !!it.retry;
    const panelId = `${uid}-${it.id}-details`;
    const [lead, time] = statusParts(it);
    return (
      <li
        key={it.id}
        ref={(el) => {
          if (el) cardEls.current.set(it.id, el);
          else cardEls.current.delete(it.id);
        }}
        data-open={expanded ? "" : undefined}
        className="ui-agent-inbox-card relative rounded-[10px] bg-[#1e1e21]"
      >
        <button
          type="button"
          disabled={disabled}
          aria-expanded={expanded}
          aria-controls={hasDetails ? panelId : undefined}
          onClick={() => toggle(it)}
          className="block w-full rounded-[10px] pt-[0.71875rem] pr-3.5 pb-[0.71875rem] pl-3 text-left disabled:pointer-events-none"
        >
          <span className="flex h-5 items-center">
            <Sparkle color={STATUS_COLOR[it.status]} className="ml-[0.0625rem]" />
            <span className="ml-[11px] min-w-0 truncate text-[14px] font-medium text-[#ededed]">{it.title}</span>
          </span>
          <span className={cn("mt-1.5 block text-[13px] leading-[19px] text-[#b6b6bd]", !expanded && "line-clamp-2", view === "list" && "ml-[26px]")}>{it.description}</span>
          <span className={cn("mt-2.5 flex flex-wrap items-center gap-y-0 text-[12.5px] leading-[21.5px]", view === "list" && "ml-[26px]")}>
            <span className="mr-auto flex items-center gap-2 text-[#b6b6bd] tabular-nums">
              <StatusIcon status={it.status} intro={intro} />
              <span className="flex gap-[3.5px]">
                {lead && <span>{lead}</span>}
                {time && <span>{time}</span>}
              </span>
            </span>
            {counts(it)}
          </span>
        </button>

        {hasDetails && (
          <div
            id={panelId}
            className="grid"
            style={{
              gridTemplateRows: expanded ? "1fr" : "0fr",
              opacity: expanded ? 1 : 0,
              transition: reduced ? "none" : `grid-template-rows 0.46s ${EASE}, opacity ${expanded ? "0.32s ease 0.1s" : "0.24s ease"}`
            }}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="mr-3.5 ml-3 border-t border-[#2c2c31] pt-3 pb-3">
                {it.model && <div className="text-[12px] leading-[15px] text-[#85858d]">{it.model}</div>}
                {log.length > 0 && (
                  <ol aria-label={t.activity} className="mt-[9px]">
                    {log.map((entry, i) => {
                      const latest = i === log.length - 1;
                      return (
                        <li key={entry.id} className={cn(
                            "relative flex items-start gap-3 pb-[5px] pl-3 text-[12.5px] leading-[18px] before:absolute before:top-[0.4375rem] before:left-0 before:size-1 before:rounded-full",
                            latest ? "before:bg-white" : "before:bg-[#5d5d62] after:absolute after:top-[0.875rem] after:bottom-[-0.25rem] after:left-[1.5px] after:w-px after:bg-[#2c2c31]",
                          )}>
                          <span className="min-w-0 flex-1 text-[#b6b6bd]">{entry.text}</span>
                          <time className="shrink-0 text-[#85858d]">{entry.time}</time>
                        </li>
                      );
                    })}
                  </ol>
                )}
                <div className="mt-[5.5px] flex justify-end gap-1.5 @max-[44rem]:flex-wrap">
                  {it.status === "waiting" && it.approval ? (
                    <>
                      <button
                        type="button"
                        disabled={disabled}
                        tabIndex={expanded ? undefined : -1}
                        onClick={() => decide(it.id, false)}
                        className={cn(btn, "bg-[#1e1e21] text-[#ededed] hover:bg-[#262629]")}
                        style={{ boxShadow: "inset 0 0 0 1px #2c2c31" }}
                      >
                        {it.approval.rejectLabel ?? t.reject}
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        tabIndex={expanded ? undefined : -1}
                        onClick={() => decide(it.id, true)}
                        className={cn(btn, "bg-[#ededed] text-[#1e1e21] hover:bg-[#d6d6da]")}
                      >
                        {it.approval.approveLabel ?? t.approve}
                      </button>
                    </>
                  ) : it.status === "failed" ? (
                    <button
                      type="button"
                      disabled={disabled}
                      tabIndex={expanded ? undefined : -1}
                      onClick={() => retry(it.id)}
                      className={cn(btn, "bg-[#ededed] text-[#1e1e21] hover:bg-[#d6d6da]")}
                    >
                      {it.retry?.label ?? t.retry}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={disabled}
                      tabIndex={expanded ? undefined : -1}
                      onClick={() => onOpen?.(it)}
                      className={cn(btn, "bg-[#1e1e21] text-[#ededed] hover:bg-[#262629]")}
                      style={{ boxShadow: "inset 0 0 0 1px #2c2c31" }}
                    >
                      {openLabel}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </li>
    );
  };

  const needsCount = state.filter((it) => it.status === "waiting" || it.status === "failed").length;
  const runningCount = state.filter((it) => it.status === "running").length;

  return (
    <div
      {...props}
      className={cn("@container w-[44.75rem] max-w-full", intro && "animate-[ui-in_0.32s_ease_backwards] [--in-blur:2px] [--in-y:0px]", disabled && "opacity-60", className)}
    >
      <style href="ui-agent-inbox" precedence="default">
        {STYLES}
      </style>
      <div className="flex h-8 items-center justify-between">
        <nav aria-label={t.breadcrumb} className="flex items-center pl-px text-[14px]">
          <span className="text-[#86868e]">{section}</span>
          <span aria-hidden className="mx-2.5 font-medium text-[#5c5c63]">
            /
          </span>
          <h2 aria-current="page" className="font-medium text-[#ededed]">
            {title}
          </h2>
        </nav>
        <ToggleGroup.Root
          type="single"
          value={view}
          onValueChange={(v) => {
            if (v === "board" || v === "list") setView(v);
          }}
          disabled={disabled}
          aria-label={t.view}
          className="flex h-8 items-center gap-0.5 rounded-[10px] bg-[#161618] p-[3px]"
        >
          {(["board", "list"] as const).map((v) => (
            <ToggleGroup.Item
              key={v}
              value={v}
              style={{ boxShadow: view === v ? "0 1px 2px color(srgb 0.65098 0.317647 0.941176 / 0.08), 0 0 0 1px color(srgb 0.65098 0.317647 0.941176 / 0.04)" : "none" }}
              className={cn(
                "flex h-[26px] items-center gap-1.5 rounded-[7px] px-2.5 text-[12.5px] font-medium transition-[color,background-color,box-shadow] duration-[180ms] ease-[ease]",
                "text-[#85858d] hover:text-[#ededed] data-[state=on]:bg-[#1e1e21] data-[state=on]:text-[#ededed] disabled:pointer-events-none",
              )}
            >
              {v === "board" ? <BoardIcon /> : <ListIcon />}
              {t.views[v]}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>

      <div className={cn("-mx-px mt-3 grid items-start gap-2", view === "board" ? "grid-cols-3 @max-[34rem]:grid-cols-1" : "grid-cols-1", intro && "animate-[ui-fade_0.32s_ease_both]")}>
        {columns.map((col) => {
          const list = state.filter((it) => it.columnId === col.id);
                  return (
            <section key={col.id} aria-label={col.label} className="min-w-0 rounded-[14px] bg-[#161618] p-1">
              <header className={cn("relative flex h-[2.125rem] items-center", view === "list" ? "gap-2.5 pl-2.5" : "justify-center")}>
                <Sparkle color="#4fb0fe" className={view === "list" ? undefined : "absolute top-[0.625rem] left-[0.625rem]"} />
                <h3 className={cn("text-[11px] leading-5 font-medium tracking-[0.88px] text-[#85858d] uppercase", view !== "list" && "mr-[28px] ml-[30px] flex-1 text-center")}>
                  {col.label}
                </h3>
                <span
                  title={t.runs(list.length)}
                  className={cn("grid h-[18px] min-w-5 place-items-center rounded-[6px] bg-white/[0.07] px-1 text-[11px] font-medium text-[#b6b6bd] tabular-nums", view !== "list" && "absolute top-[0.5rem] right-2")}
                >
                  {list.length}
                </span>
              </header>
              <ul className={cn("flex flex-col gap-1.5", list.length === 0 && "min-h-[3.75rem]")}>{list.map(renderCard)}</ul>
            </section>
          );
        })}
      </div>
      <p className="sr-only text-[13px] text-[#b6b6bd]" aria-live="polite">
        {t.summary(needsCount, runningCount)}
      </p>
    </div>
  );
}
