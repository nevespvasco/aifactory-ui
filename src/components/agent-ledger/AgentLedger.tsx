import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface AgentLedgerEntry {
  id: string;
  /** Mark of the system that was changed (passed in; brand marks are never bundled). */
  icon?: ReactNode;
  /** What the agent did, e.g. "Merged PR #482". */
  action: string;
  /** What it was done to, e.g. "Pricing page v2". */
  subject?: string;
  /** Previous value, rendered struck through. */
  before?: string;
  /** New value. With `before` it renders as `before → after`; alone it is a plain detail line. */
  after?: string;
  /** System name shown after the age, e.g. "GitHub". */
  source: string;
  /** When the change happened, in seconds on the ledger clock (0 = when the component mounted). */
  at: number;
}

/** Every UI text of the ledger, so it can be translated. Entries with values are functions. */
export interface AgentLedgerLabels {
  /** Screen-reader text between the old and the new value (keep the surrounding spaces). */
  changedTo: string;
  /** Age of an entry, e.g. "just now", "42s ago", "3m ago". `seconds` is how long ago it happened. */
  age: (seconds: number) => string;
  /** Word between the old and the new value for screen readers ("#481 to #483"). */
  to: string;
  /** Text of the undo button; the accessible name adds the entry ("Undo: Deployed acme.dev"). */
  undo: string;
  /** Unit word after the header count: "change" for 1, "changes" otherwise. */
  changes: (count: number) => string;
}

export interface AgentLedgerProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading. */
  title?: string;
  /** Agent / run the ledger belongs to. */
  subtitle?: string;
  /** Icon before the heading. */
  icon?: ReactNode;
  /** All changes. Entries whose `at` is still in the future appear when the clock reaches them. */
  entries: AgentLedgerEntry[];
  /** Run the ledger clock (reveals future entries and keeps ages ticking). */
  autoPlay?: boolean;
  /** Ledger seconds per real second. 1 = real time. */
  timeScale?: number;
  /** Clock value at mount, in ledger seconds. Also the origin the running clock counts from. */
  startAt?: number;
  /** Controlled clock value in ledger seconds. When set the ledger does not tick by itself; the app advances it. */
  now?: number;
  /** Called with the clock value on every tick while the ledger runs its own clock (`autoPlay`, uncontrolled `now`). */
  onNowChange?: (now: number) => void;
  /** Shows an undo button on row hover or focus and calls it with the entry. */
  onEntryUndo?: (entry: AgentLedgerEntry) => void;
  /** Called when a row is activated. */
  onEntrySelect?: (entry: AgentLedgerEntry) => void;
  /** Override any UI text. */
  labels?: Partial<AgentLedgerLabels>;
}

function age(seconds: number) {
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${Math.floor(seconds)}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

const defaultLabels: AgentLedgerLabels = {
  changedTo: " changed to ",
  to: "to",
  undo: "Undo",
  age,
  changes: (n) => (n === 1 ? "change" : "changes"),
};

function Row({
  entry,
  now,
  animate,
  first,
  onSelect,
  onUndo,
  t,
}: {
  entry: AgentLedgerEntry;
  now: number;
  animate: boolean;
  first: boolean;
  onSelect?: (e: AgentLedgerEntry) => void;
  onUndo?: (e: AgentLedgerEntry) => void;
  t: AgentLedgerLabels;
}) {
  const [open, setOpen] = useState(!animate);
  useEffect(() => {
    if (open) return;
    const id = window.setTimeout(() => setOpen(true), 30);
    return () => window.clearTimeout(id);
  }, [open]);
  const enter = animate
    ? "animate-[ui-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)_0.14s_backwards] [--in-y:-4px] [--in-blur:0px]"
    : undefined;
  const undoName = [entry.action, entry.subject].filter(Boolean).join(" ");
  return (
    <li
      className={cn(
        "grid transition-[grid-template-rows] duration-[520ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div className="group relative min-h-0 overflow-hidden">
        {onSelect && (
          <button
            type="button"
            aria-label={undoName}
            onClick={() => onSelect(entry)}
            className="absolute inset-0 rounded-lg outline-offset-[-2px]"
          />
        )}
        <div
          className={cn(
            "relative flex h-14 w-full items-center gap-3 px-2.5",
            !first && "before:absolute before:left-[50px] before:right-3 before:top-0 before:h-px before:bg-fill",
            onSelect && "pointer-events-none",
          )}
        >
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-fill-faint ring-card", enter)}>
            {entry.icon}
          </span>
          <span className={cn("min-w-0 flex-1", enter)}>
            <span className="block truncate text-[13px] leading-4">
              <span className="font-medium text-fg">{entry.action}</span>
              {entry.subject && <span className="ml-1.5 text-fg-soft">{entry.subject}</span>}
            </span>
            {(entry.before || entry.after) && (
              <span className="mt-[3px] block truncate text-xs leading-[15px] text-subtle">
                {entry.before && (
                  <>
                    <s>{entry.before}</s>
                    <span aria-label={t.to} className="mx-1.5 text-white/[0.28]">→</span>
                  </>
                )}
                <span className={entry.before ? "text-fg-soft" : undefined}>{entry.after}</span>
              </span>
            )}
          </span>
          <div className={cn("relative flex h-6 w-[108px] shrink-0 items-center justify-end pr-0.5", enter)}>
            <span
              className={cn(
                "whitespace-nowrap text-xs leading-[15px] text-subtle transition-opacity",
                onUndo && "group-focus-within:opacity-0 group-hover:opacity-0",
              )}
            >
              {t.age(now - entry.at)} <span>· {entry.source}</span>
            </span>
            {onUndo && (
              <button
                type="button"
                aria-label={`${t.undo}: ${undoName}`}
                onClick={() => onUndo(entry)}
                className="pointer-events-auto absolute -right-1.5 top-[-13px] flex h-6 w-[63px] items-center justify-center gap-1 rounded-md bg-fill text-xs text-fg-soft opacity-0 transition-[opacity,background-color] hover:bg-white/[0.14] focus-visible:opacity-100 group-hover:opacity-100"
              >
                <Undo2 className="size-3" strokeWidth={1.75} aria-hidden />
                {t.undo}
              </button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

/** Append-only list of every side effect an agent has had on external systems, newest first. */
export function AgentLedger({
  title = "Ledger",
  subtitle,
  icon,
  entries,
  autoPlay = true,
  timeScale = 1,
  startAt = 0,
  now: nowProp,
  onNowChange,
  onEntrySelect,
  onEntryUndo,
  labels: labelOverrides,
  className,
  ...props
}: AgentLedgerProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [now, setNow] = useControllableState({ value: nowProp, defaultValue: startAt, onChange: onNowChange });
  const ticking = nowProp === undefined;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    if (!autoPlay || !ticking) return;
    const t0 = performance.now();
    const id = window.setInterval(() => setNow(startAt + ((performance.now() - t0) / 1000) * timeScale), 100);
    return () => window.clearInterval(id);
  }, [autoPlay, ticking, timeScale, startAt, setNow]);

  const visible = entries.filter((e) => e.at <= now).sort((a, b) => b.at - a.at);
  const n = visible.length;

  return (
    <section {...props} aria-label={title} className={cn("flex w-[40rem] max-w-full flex-col gap-4", className)}>
      <header className="flex h-5 items-center gap-2">
        {icon && <span className="flex size-4 items-center justify-center text-[#4fb0fe]">{icon}</span>}
        <h3 className="text-[13px] font-medium text-white">{title}</h3>
        {subtitle && <span className="text-[13px] text-subtle">{subtitle}</span>}
        <span className="ml-auto text-xs text-subtle" aria-live="polite">
          <b className="font-medium text-fg">{n}</b> {t.changes(n)}
        </span>
      </header>
      {n > 0 && (
        <ol className="rounded-[10px] bg-card p-1 ring-card">
          {visible.map((e, i) => (
            <Row key={e.id} entry={e} now={now} animate={mounted.current} first={i === 0} onSelect={onEntrySelect} onUndo={onEntryUndo} t={t} />
          ))}
        </ol>
      )}
    </section>
  );
}
