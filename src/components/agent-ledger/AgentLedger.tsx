import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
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
  age,
  changes: (n) => (n === 1 ? "change" : "changes"),
};

function Row({
  entry,
  now,
  animate,
  first,
  onSelect,
  t,
}: {
  entry: AgentLedgerEntry;
  now: number;
  animate: boolean;
  first: boolean;
  onSelect?: (e: AgentLedgerEntry) => void;
  t: AgentLedgerLabels;
}) {
  const [open, setOpen] = useState(!animate);
  useEffect(() => {
    if (open) return;
    const id = window.setTimeout(() => setOpen(true), 30);
    return () => window.clearTimeout(id);
  }, [open]);
  const Comp = onSelect ? "button" : "div";
  return (
    <li
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-[550ms] ease-out-quint",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <Comp
          {...(onSelect ? { type: "button" as const, onClick: () => onSelect(entry) } : {})}
          className={cn(
            "group flex h-14 w-full items-center gap-[0.6875rem] rounded-lg pl-[0.5625rem] pr-3 text-left outline-offset-[-0.125rem]",
            onSelect && "transition-colors duration-150 hover:bg-white/[0.025]",
          )}
        >
          <span className="flex size-[1.8125rem] shrink-0 items-center justify-center rounded-md border border-line bg-[#18181a] shadow-card">
            {entry.icon}
          </span>
          <span
            className={cn(
              "flex h-full min-w-0 flex-1 items-center gap-4 border-t",
              first ? "border-transparent" : "border-line",
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.8125rem] leading-[1.125rem]">
                <span className="font-medium text-fg">{entry.action}</span>
                {entry.subject && <span className="ml-[0.375rem] text-muted">{entry.subject}</span>}
              </span>
              {(entry.before || entry.after) && (
                <span className="block truncate text-[0.75rem] leading-[1.125rem] text-muted">
                  {entry.before && (
                    <>
                      <s className="text-subtle">{entry.before}</s>
                      <span aria-hidden className="mx-[0.4375rem] text-[0.625rem] text-faint">→</span>
                      <span className="sr-only">{t.changedTo}</span>
                    </>
                  )}
                  <span className={entry.before ? undefined : "text-subtle"}>{entry.after}</span>
                </span>
              )}
            </span>
            <span className="shrink-0 whitespace-nowrap text-[0.75rem] tabular-nums text-subtle">
              {t.age(now - entry.at)} · {entry.source}
            </span>
          </span>
        </Comp>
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
      <header className="flex h-5 items-center gap-2 px-px">
        {icon && <span className="flex size-[0.9375rem] items-center justify-center text-[#4ea1f3]">{icon}</span>}
        <h3 className="ml-[1px] text-[0.8125rem] font-medium text-fg">{title}</h3>
        {subtitle && <span className="text-[0.8125rem] text-subtle">{subtitle}</span>}
        <span className="ml-auto text-[0.75rem] text-subtle" aria-live="polite">
          <span className="font-medium text-fg-soft">{n}</span> {t.changes(n)}
        </span>
      </header>
      {n > 0 && (
        <ol className="rounded-xl border border-line bg-[#1c1c1e] p-1 shadow-card">
          {visible.map((e, i) => (
            <Row key={e.id} entry={e} now={now} animate={mounted.current} first={i === 0} onSelect={onEntrySelect} t={t} />
          ))}
        </ol>
      )}
    </section>
  );
}
