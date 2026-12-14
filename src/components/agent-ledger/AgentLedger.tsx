import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { Redo2, Undo2 } from "lucide-react";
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
  /** Ids of entries this one builds on: undoing any of them undoes this entry too. */
  dependsOn?: string[];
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
  /** Word after the count of undone entries in the header. */
  undoneCount: string;
  /** Status shown on an undone row. */
  undone: string;
  /** Text of the redo button; the accessible name adds the entry ("Redo: Deployed acme.dev"). */
  redo: string;
  /** Added to the undo button's accessible name when undoing also undoes entries that build on this one. */
  undoDependents: (count: number) => string;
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
  /** Show undo / redo buttons on row hover or focus. Defaults to on when `onEntryUndo`, `onUndoneChange` or `undone` is set. */
  undoable?: boolean;
  /** Controlled ids of undone entries (the undone entry and every entry that depends on it). */
  undone?: string[];
  /** Initial undone ids when uncontrolled. */
  defaultUndone?: string[];
  /** Called with the next undone ids when an entry is undone or redone. */
  onUndoneChange?: (undone: string[]) => void;
  /** Called when the user redoes an undone entry. */
  onEntryRedo?: (entry: AgentLedgerEntry) => void;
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
  undoneCount: "undone",
  undone: "Undone",
  redo: "Redo",
  undoDependents: (n) => ` – and ${n} that ${n === 1 ? "depends" : "depend"} on it`,
};

function dependentsOf(entries: AgentLedgerEntry[], id: string) {
  const out: string[] = [];
  const walk = (parent: string) =>
    entries.forEach((e) => {
      if (e.dependsOn?.includes(parent) && !out.includes(e.id)) {
        out.push(e.id);
        walk(e.id);
      }
    });
  walk(id);
  return out;
}

function Row({
  entry,
  now,
  revealed,
  first,
  undone,
  canRedo,
  dependents,
  onSelect,
  onUndo,
  onRedo,
  t,
}: {
  entry: AgentLedgerEntry;
  now: number;
  revealed: boolean;
  first: boolean;
  undone: boolean;
  canRedo: boolean;
  dependents: number;
  onSelect?: (e: AgentLedgerEntry) => void;
  onUndo?: (e: AgentLedgerEntry) => void;
  onRedo?: (e: AgentLedgerEntry) => void;
  t: AgentLedgerLabels;
}) {
  const [initiallyRevealed] = useState(revealed);
  const enter =
    revealed && !initiallyRevealed ? "animate-[ui-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)_0.14s_backwards] [--in-y:-4px] [--in-blur:0px]" : undefined;
  const undoName = [entry.action, entry.subject].filter(Boolean).join(" ");
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!undone) {
      setArmed(false);
      return;
    }
    const id = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(id);
  }, [undone]);
  const showRedo = undone && canRedo && onRedo;
  const showUndo = !undone && onUndo;
  const hasButton = Boolean(showRedo || showUndo);
  const cascade = undone && !canRedo;
  const dim = cascade ? "transition-colors duration-[300ms] delay-[110ms] ease-[ease]" : "transition-colors duration-[300ms] ease-[ease]";
  const instant = cascade ? "[transition:color_0s_ease_0.11s]" : undefined;
  return (
    <li
      inert={!revealed}
      className={cn(
        "group grid rounded-[7px] [transition:grid-template-rows_0.52s_cubic-bezier(0.32,0.72,0.24,1),background-color_0.2s_ease]",
        revealed ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        undone ? "bg-black/[0.02]" : onUndo && "hover:bg-[#4fb0fe]/[0.05] focus-within:bg-[#4fb0fe]/[0.05]",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="relative">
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
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-[7px] bg-fill-faint ring-card [transition:opacity_0.3s_ease_var(--ledger-delay,0s),filter_0.3s_ease_var(--ledger-delay,0s)]",
                undone && "opacity-50 [filter:grayscale(1)]",
                cascade && "[--ledger-delay:0.11s]",
                enter,
              )}
            >
              {entry.icon}
            </span>
            <span className={cn("min-w-0 flex-1", enter)}>
              <span className="block truncate text-[13px] leading-4">
                <span className="relative inline-block">
                  <span className={cn("font-medium", dim, undone ? "text-subtle" : "text-fg")}>{entry.action}</span>
                  {entry.subject && <span className={cn("ml-1.5", dim, undone ? "text-subtle" : "text-fg-soft")}>{entry.subject}</span>}
                  {undone && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute -left-0.5 -right-[2.5px] top-2 h-px origin-left rounded-[1px] bg-white/50",
                        cascade
                          ? "animate-[ui-ledger-strike_0.38s_cubic-bezier(0.32,0.72,0.24,1)_0.11s_both]"
                          : "animate-[ui-ledger-strike_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                      )}
                    />
                  )}
                </span>
              </span>
              {(entry.before || entry.after) && (
                <span className="mt-[3px] block truncate text-xs leading-[15px] text-subtle">
                  {entry.before && (
                    <>
                      <s>{entry.before}</s>
                      <span aria-label={t.to} className="mx-1.5 text-white/[0.28]">
                        →
                      </span>
                    </>
                  )}
                  <span className={cn(instant, entry.before && !undone && "text-fg-soft")}>{entry.after}</span>
                </span>
              )}
            </span>
            <div className={cn("relative flex h-6 w-[108px] shrink-0 items-center justify-end pr-0.5", enter)}>
              <span
                className={cn(
                  "-mt-0.5 whitespace-nowrap text-xs leading-[15px] tabular-nums text-subtle transition-opacity",
                  (undone || hasButton) && "group-focus-within:opacity-0 group-hover:opacity-0",
                  undone && "opacity-0",
                )}
              >
                {t.age(now - entry.at)}
                <span> · {entry.source}</span>
              </span>
              {undone && (
                <span
                  className={cn(
                    "absolute right-0.5 whitespace-nowrap text-xs leading-[15px] tabular-nums text-subtle transition-opacity",
                    hasButton && "group-focus-within:opacity-0 group-hover:opacity-0",
                  )}
                >
                  {t.undone}
                </span>
              )}
              {showUndo && (
                <button
                  type="button"
                  aria-label={`${t.undo}: ${undoName}${dependents > 0 ? t.undoDependents(dependents) : ""}`}
                  onClick={() => onUndo(entry)}
                  className="pointer-events-auto absolute -right-1 top-0 flex h-6 w-[63px] items-center justify-center gap-1 rounded-md bg-transparent text-xs font-medium text-fg opacity-0 transition-[opacity,background-color] hover:text-[#8bcbfe] focus-visible:bg-fill focus-visible:opacity-100 group-focus-within:bg-fill group-hover:bg-fill group-hover:opacity-100"
                >
                  <Undo2 className="size-[13px]" strokeWidth={1.75} aria-hidden />
                  {t.undo}
                </button>
              )}
              {showRedo && (
                <button
                  type="button"
                  aria-label={`${t.redo}: ${undoName}`}
                  onClick={() => onRedo(entry)}
                  className={cn(
                    "pointer-events-auto absolute -right-1 top-0 flex h-6 w-[61.5px] items-center justify-center gap-1 rounded-md bg-transparent text-xs font-medium text-fg opacity-0 transition-[opacity,background-color] hover:text-[#8bcbfe] focus-visible:opacity-100",
                    armed && "focus-visible:bg-fill group-focus-within:bg-fill group-hover:bg-fill group-hover:opacity-100",
                  )}
                >
                  <Redo2 className="size-[13px]" strokeWidth={1.75} aria-hidden />
                  {t.redo}
                </button>
              )}
            </div>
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
  onEntryRedo,
  undoable,
  undone: undoneProp,
  defaultUndone,
  onUndoneChange,
  labels: labelOverrides,
  className,
  ...props
}: AgentLedgerProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [now, setNow] = useControllableState({ value: nowProp, defaultValue: startAt, onChange: onNowChange });
  const ticking = nowProp === undefined;
  const [undoneIds, setUndoneIds] = useControllableState<string[]>({
    value: undoneProp,
    defaultValue: defaultUndone ?? [],
    onChange: onUndoneChange,
  });
  const canUndo = undoable ?? Boolean(onEntryUndo || onUndoneChange || undoneProp);
  const undo = (entry: AgentLedgerEntry) => {
    onEntryUndo?.(entry);
    setUndoneIds((ids) => [...new Set([...ids, entry.id, ...dependentsOf(entries, entry.id)])]);
  };
  const redo = (entry: AgentLedgerEntry) => {
    onEntryRedo?.(entry);
    const gone = [entry.id, ...dependentsOf(entries, entry.id)];
    setUndoneIds((ids) => ids.filter((id) => !gone.includes(id)));
  };
  useEffect(() => {
    if (!autoPlay || !ticking) return;
    const t0 = performance.now();
    const id = window.setInterval(() => setNow(startAt + ((performance.now() - t0) / 1000) * timeScale), 100);
    return () => window.clearInterval(id);
  }, [autoPlay, ticking, timeScale, startAt, setNow]);

  const sorted = [...entries].sort((a, b) => b.at - a.at);
  const visible = sorted.filter((e) => e.at <= now);
  const n = visible.length;
  const undoneCount = visible.filter((e) => undoneIds.includes(e.id)).length;

  return (
    <section {...props} aria-label={title} className={cn("flex w-[40rem] max-w-full flex-col gap-4", className)}>
      <style href="ui-ledger-strike" precedence="default">
        {"@keyframes ui-ledger-strike{from{transform:scaleX(0)}}"}
      </style>
      <header className="flex h-5 items-center gap-2">
        {icon && <span className="flex size-4 items-center justify-center text-[#4fb0fe] light:text-[#3b84e8]">{icon}</span>}
        <h3 className="text-[13px] font-medium text-white">{title}</h3>
        {subtitle && <span className="text-[13px] text-subtle">{subtitle}</span>}
        <span className="ml-auto flex gap-3.5 text-xs tabular-nums text-subtle" aria-live="polite">
          <span>
            <b className="font-medium tabular-nums text-fg">{n}</b> {t.changes(n)}
          </span>
          {undoneCount > 0 && (
            <span className="animate-[ui-fade_0.24s_ease_both]">
              <b className="font-medium tabular-nums text-fg">{undoneCount}</b> {t.undoneCount}
            </span>
          )}
        </span>
      </header>
      {sorted.length > 0 && (
        <ol className={cn("rounded-[10px] bg-card p-1 ring-card", n === 0 && "hidden")}>
          {sorted.map((e) => (
            <Row
              key={e.id}
              entry={e}
              now={now}
              revealed={e.at <= now}
              first={e.id === visible[0]?.id}
              undone={undoneIds.includes(e.id)}
              canRedo={!e.dependsOn?.some((d) => undoneIds.includes(d))}
              dependents={dependentsOf(entries, e.id).length}
              onSelect={onEntrySelect}
              onUndo={canUndo ? undo : undefined}
              onRedo={canUndo ? redo : undefined}
              t={t}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
