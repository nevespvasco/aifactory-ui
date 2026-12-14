import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type AwayTaskStatus = "needs-you" | "failed" | "done";

export interface AwayTaskResolution {
  /** Detail line once the action went through. */
  detail: string;
  /** Status after the action. Defaults to `done`. */
  status?: AwayTaskStatus;
  /** Action label after the action. Defaults to the status' own action. */
  actionLabel?: string;
  /** Spinner time in the button before the result is applied, in milliseconds. */
  delayMs?: number;
}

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
  /** What the card shows once the row's action ran (an answered question, a retried job). Rows without one only call `onAction`. */
  resolution?: AwayTaskResolution;
}

export interface AwayTaskUpdate {
  /** Delay after mount, in milliseconds. */
  afterMs: number;
  /** Task to change. */
  taskId: string;
  /** Fields to overwrite. */
  patch: Partial<Omit<AwayTask, "id">>;
}

export interface AwaySummaryLabels {
  needsYouOne: string;
  needsYouMany: string;
  failed: string;
  done: string;
  decide: string;
  retry: string;
  open: string;
  showLess: string;
  /** "Show 3 more". */
  showMore: (count: number) => string;
  /** Screen-reader announcement after a row changed: "Ingest pipeline: done. 1 needs you". */
  announce: (title: string, needsYou: string) => string;
  /** Text of the collapsed pill: "You were away 2h 14m · 8 updates". */
  collapsedSummary: (duration: string | undefined, updates: number) => string;
  /** Added for screen readers to the collapsed pill while tasks wait on the user: ", 2 need you". */
  collapsedNeedsYou: (needsYou: string) => string;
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
  /** Translatable copy. */
  labels?: Partial<AwaySummaryLabels>;
  /** Lets the card fold into a one-line pill: "Got it" collapses it (after `onDismiss`), the pill opens it again. */
  collapsible?: boolean;
  /** Controlled collapsed state (with `collapsible`). */
  collapsed?: boolean;
  /** Initial collapsed state when uncontrolled. */
  defaultCollapsed?: boolean;
  /** Called when "Got it" collapses the card or the pill opens it. */
  onCollapsedChange?: (collapsed: boolean) => void;
  className?: string;
}

const defaultLabels: AwaySummaryLabels = {
  needsYouOne: "needs you",
  needsYouMany: "need you",
  failed: "failed",
  done: "done",
  decide: "Decide",
  retry: "Retry",
  open: "Open",
  showLess: "Show less",
  showMore: (n) => `Show ${n} more`,
  announce: (title, needsYou) => `${title}: done. ${needsYou}`,
  collapsedSummary: (duration, n) => `You were away${duration ? ` ${duration}` : ""} · ${n} ${n === 1 ? "update" : "updates"}`,
  collapsedNeedsYou: (needsYou) => `, ${needsYou}`,
};

const tone: Record<AwayTaskStatus, string> = {
  "needs-you": "text-[#e6c24d] light:text-[#e8b000]",
  failed: "text-[#ff6b5f] light:text-[#f04438]",
  done: "text-[#4fb0fe] light:text-[#0190fe]",
};
const order: AwayTaskStatus[] = ["needs-you", "failed", "done"];

const keyframes = `@keyframes ui-awc-tick{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
@keyframes ui-awc-pop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:scale(1)}}
@keyframes ui-awc-fade{from{opacity:0}to{opacity:1}}
@keyframes ui-awc-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes ui-awc-breathe{from{opacity:.35;transform:scale(1)}to{opacity:0;transform:scale(1.6)}}
@keyframes ui-awc-spin{to{transform:rotate(360deg)}}`;

function StatusIcon({ status, label }: { status: AwayTaskStatus; label: string }) {
  return (
    <span
      key={status}
      className="relative mt-[9px] flex size-[14px] shrink-0 animate-[ui-awc-pop_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both]"
    >
      <span className="sr-only left-[7.5px] top-[9.5px] text-[13px] font-normal leading-4 text-fg-soft">{label}:</span>
      <svg viewBox="0 0 14 14" className={cn("relative size-[14px] overflow-visible", tone[status])} aria-hidden>
        {status === "needs-you" && (
          <>
            <circle cx="7" cy="7" r="5.25" fill="currentColor" className="origin-center animate-[ui-awc-breathe_2.4s_ease-out_infinite] [transform-box:fill-box]" />
            <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.25" />
            <circle cx="7" cy="7" r="2.25" fill="currentColor" />
          </>
        )}
        {status === "failed" && (
          <>
            <circle cx="7" cy="7" r="7" fill="currentColor" />
            <path d="M7 3.8v3.7" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="7" cy="10.2" r=".9" fill="#fff" />
          </>
        )}
        {status === "done" && (
          <>
            <circle cx="7" cy="7" r="7" fill="currentColor" />
            <path
              d="M4.5 7.2 6.2 9 10 5"
              pathLength={1}
              fill="none"
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={1}
              className="animate-[ui-awc-draw_0.36s_ease-out_0.12s_both]"
            />
          </>
        )}
      </svg>
    </span>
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
  labels: labelsProp,
  collapsible = false,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  className,
}: AwaySummaryProps) {
  const id = useId();
  const labels = { ...defaultLabels, ...labelsProp };
  const [patches, setPatches] = useState<Record<string, Partial<AwayTask>>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [announcement, setAnnouncement] = useState("");
  const [expanded, setExpanded] = useControllableState({
    value: expandedProp,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  });
  const [collapsed, setCollapsed] = useControllableState({
    value: collapsedProp,
    defaultValue: defaultCollapsed,
    onChange: onCollapsedChange,
  });
  const pillRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (collapsed ? pillRef.current : cardRef.current)?.focus();
  }, [collapsed]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    setPatches({});
    if (!updates?.length) return;
    const list = updates.map((u) =>
      setTimeout(() => setPatches((p) => ({ ...p, [u.taskId]: { ...p[u.taskId], ...u.patch } })), u.afterMs),
    );
    return () => list.forEach(clearTimeout);
  }, [updates]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const tasks = useMemo(() => tasksProp.map((t) => ({ ...t, ...patches[t.id] })), [tasksProp, patches]);
  const counts = order.map((s) => [s, tasks.filter((t) => t.status === s).length] as const).filter(([, n]) => n > 0);
  const head = tasks.slice(0, visibleCount);
  const rest = tasks.slice(visibleCount);
  const needsYou = tasks.filter((t) => t.status === "needs-you").length;
  const statusText = (s: AwayTaskStatus, n = 2) =>
    s === "needs-you" ? (n === 1 ? labels.needsYouOne : labels.needsYouMany) : s === "failed" ? labels.failed : labels.done;
  const actionOf = (s: AwayTaskStatus) => (s === "needs-you" ? labels.decide : s === "failed" ? labels.retry : labels.open);

  const run = (t: AwayTask) => {
    onAction?.(t);
    const r = t.resolution;
    if (!r || t.status === "done" || pending[t.id]) return;
    const apply = () => {
      setPending((p) => ({ ...p, [t.id]: false }));
      setPatches((p) => ({
        ...p,
        [t.id]: { ...p[t.id], status: r.status ?? "done", detail: r.detail, actionLabel: r.actionLabel },
      }));
      const left = tasks.filter((x) => x.id !== t.id && x.status === "needs-you").length;
      setAnnouncement(labels.announce(t.title, `${left} ${left === 1 ? labels.needsYouOne : labels.needsYouMany}`));
    };
    if (r.delayMs) {
      setPending((p) => ({ ...p, [t.id]: true }));
      timers.current.push(setTimeout(apply, r.delayMs));
    } else apply();
  };

  const row = (t: AwayTask) => {
    const label = t.actionLabel ?? actionOf(t.status);
    const primary = t.status === "needs-you";
    const busy = !!pending[t.id];
    return (
      <li
        key={t.id}
        className="flex h-12 items-start gap-[10px] rounded-[8px] pl-[10px] pr-2 transition-colors hover:bg-white/4"
      >
        <StatusIcon status={t.status} label={statusText(t.status, 1)} />
        <div className="mt-2 flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[13px] font-medium leading-4 text-fg">{t.title}</span>
          <span
            key={t.detail}
            className="block truncate text-[12px] leading-[15px] text-white/50 light:text-black/60 animate-[ui-awc-fade_0.32s_ease_both]"
          >
            {t.detail}
          </span>
        </div>
        <button
          type="button"
          onClick={() => run(t)}
          aria-label={`${label}: ${t.title}`}
          aria-busy={busy || undefined}
          className={cn(
            "relative inline-flex h-[26px] shrink-0 items-center justify-center self-center rounded-[6px] px-[10px] text-[12px] font-medium leading-[15px] transition-[background-color,color,box-shadow]",
            primary ? "ring-card min-w-[60px] bg-card text-fg hover:bg-white/4" : "min-w-[56px] text-fg-soft hover:bg-white/7 hover:text-fg",
          )}
        >
          <span className={cn(busy && "opacity-0")}>{label}</span>
          {busy && (
            <span
              aria-hidden
              className="absolute inset-0 m-auto size-3 animate-[ui-awc-spin_0.7s_linear_infinite] rounded-full border-[1.5px] border-[color-mix(in_srgb,currentColor_25%,transparent)] border-t-current"
            />
          )}
        </button>
      </li>
    );
  };

  const folded = collapsible && collapsed;
  const card = (
    <section
      ref={cardRef}
      tabIndex={collapsible ? -1 : undefined}
      hidden={folded}
      aria-labelledby={`${id}-title`}
      className={cn("ring-card relative overflow-hidden rounded-xl bg-card", collapsible ? "w-full outline-none" : ["w-[600px] max-w-full", className])}
    >
      <style href="ui-awc-keyframes" precedence="default">
        {keyframes}
      </style>
      <span role="status" className="sr-only text-[13px] font-normal leading-4 text-fg-soft" style={{ margin: 0 }}>
        {announcement}
      </span>
      <header className="relative flex h-10 items-center justify-between gap-4 px-[14px] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-white/8">
        <h3 id={`${id}-title`} className="text-[13px] font-medium leading-4 text-white">
          {title}
          {duration && (
            <span className="font-normal tabular-nums text-white/50 light:text-black/60">
              <span aria-hidden className="whitespace-pre">
                {" · "}
              </span>
              <span className="sr-only" style={{ margin: 0 }}>
                ,
              </span>
              {duration}
            </span>
          )}
        </h3>
        <div className="flex shrink-0 items-center gap-[6px] pt-[3px] text-[12px] leading-[15px] text-white/50 light:text-black/60" aria-live="polite">
          {counts.map(([s, n], i) => (
            <span key={s} className="flex items-center gap-[6px]">
              {i > 0 && (
                <span aria-hidden className="text-white/50 light:text-black/60">
                  ·
                </span>
              )}
              <span aria-hidden className={cn("size-[6px] rounded-[50%] bg-current", tone[s])} />
              <span key={n} className="animate-[ui-awc-tick_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both] tabular-nums">
                {n} {statusText(s, n)}
              </span>
            </span>
          ))}
        </div>
      </header>

      <div className="p-1">
        <ul>{head.map(row)}</ul>
        {rest.length > 0 && (
          <div
            inert={!expanded}
            className={cn(
              "grid transition-[grid-template-rows,opacity] duration-[380ms,260ms] ease-[cubic-bezier(0.32,0.72,0.24,1),ease]",
              expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
            )}
          >
            <ul id={`${id}-rest`} className="min-h-0 overflow-hidden">
              {rest.map(row)}
            </ul>
          </div>
        )}
      </div>

      {(rest.length > 0 || onDismiss) && (
        <footer className="flex h-[39px] items-center justify-between border-t border-white/8 pl-1.5 pr-2">
          {rest.length > 0 ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={`${id}-rest`}
              onClick={() => setExpanded(!expanded)}
              className="inline-flex h-7 items-center gap-1 pb-[3px] rounded-[6px] px-2 text-[12px] font-medium leading-[15px] text-fg-soft transition-colors hover:bg-fill-soft hover:text-fg"
            >
              {expanded ? labels.showLess : labels.showMore(rest.length)}
              <ChevronDown className={cn("size-3 text-white/28", expanded && "[transform:rotate(180deg)]")} strokeWidth={1.75} />
            </button>
          ) : (
            <span />
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={() => {
                onDismiss();
                if (!collapsible) return;
                moveFocus.current = true;
                setCollapsed(true);
              }}
              className="inline-flex h-7 items-center gap-1.5 pb-[3px] rounded-[6px] px-2 text-[12px] font-medium leading-[15px] text-fg-soft transition-colors hover:bg-fill-soft hover:text-fg"
            >
              <Check className="size-[14px] text-white/50" strokeWidth={1.75} />
              {dismissLabel}
            </button>
          )}
        </footer>
      )}
    </section>
  );
  if (!collapsible) return card;

  return (
    <div className={cn("relative w-[600px] max-w-full", className)}>
      <div
        inert={!folded}
        className={cn("flex justify-center transition-opacity duration-[260ms]", folded ? "relative" : "absolute inset-x-0 top-0 opacity-0")}
      >
        <button
          ref={pillRef}
          type="button"
          onClick={() => {
            moveFocus.current = true;
            setCollapsed(false);
          }}
          className="ring-card inline-flex h-7 items-center gap-[6px] rounded-full bg-card px-3 text-[12px] leading-[15px] text-fg-soft tabular-nums transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40"
        >
          {needsYou > 0 && <span aria-hidden className={cn("size-[6px] rounded-[50%] bg-current", tone["needs-you"])} />}
          {labels.collapsedSummary(duration, tasks.length)}
          {needsYou > 0 && (
            <span className="sr-only" style={{ margin: 0 }}>
              {labels.collapsedNeedsYou(`${needsYou} ${statusText("needs-you", needsYou)}`)}
            </span>
          )}
        </button>
      </div>
      {card}
    </div>
  );
}
