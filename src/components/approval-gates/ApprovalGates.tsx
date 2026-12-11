import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Inbox, Lock, Pencil, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface GateDiffLine {
  /** `add` and `remove` are tinted; `context` is plain. */
  type: "add" | "remove" | "context";
  /** Source line without the +/- marker. */
  text: string;
}

export type GatePreview =
  | { type: "diff"; label?: string; file?: string; lines: GateDiffLine[] }
  | { type: "message"; label?: string; paragraphs: string[] };

export interface ApprovalGate {
  /** Stable id. */
  id: string;
  /** Agent asking for approval. */
  agentName: string;
  /** Agent mark. */
  agentIcon?: ReactNode;
  /** Kind of action ("File change", "Message"). */
  kind: string;
  /** When it was requested ("1m ago"). */
  time: string;
  /** Marks the gate as blocking the run. */
  blocking?: boolean;
  /** What will happen. */
  title: string;
  /** Why it matters. */
  description?: string;
  /** What exactly will be changed or sent. */
  preview?: GatePreview;
  /** Extra context revealed by "Full context". */
  context?: string;
  /** Steps of the run that wait on this gate. */
  holds?: string[];
  /** Label of the secondary action ("Ask for changes", "Edit"). */
  secondaryLabel?: string;
}

export interface DecidedGate {
  /** Stable id. */
  id: string;
  /** Gate title. */
  title: string;
  /** Agent that asked. */
  agentName: string;
  /** Outcome. */
  decision: "approved" | "rejected";
  /** When it was decided ("6m ago"). */
  time: string;
  /** Optional note shown when the row is expanded. */
  detail?: string;
}

/** Every piece of UI text, so the panel can be translated. Entries with counts are functions. */
export interface ApprovalGatesLabels {
  /** Status badge and counter while gates are open. */
  waitingOnYou: string;
  /** Status badge when nothing is open. */
  allClear: string;
  /** Counter and list heading for decided gates. */
  decided: string;
  /** Counter heading for the run state. */
  run: string;
  /** Run state with no open gate. */
  runIdle: string;
  /** Run state while gates hold steps back. */
  runPaused: (heldSteps: number, openGates: number) => string;
  blocking: string;
  approved: string;
  rejected: string;
  fullContext: string;
  /** Secondary action when a gate has no `secondaryLabel`. */
  askForChanges: string;
  reject: string;
  approve: string;
  /** Empty state when no gate is open. */
  nothingWaiting: string;
  /** "Holds 2 steps:" line under the gate. */
  holds: (steps: number) => string;
  /** "2 of 5" between the pager buttons. */
  pageOf: (position: number, total: number) => string;
  previousGate: string;
  nextGate: string;
  /** Accessible name of the pager. */
  pendingGates: string;
  /** Heading of a diff preview without its own `label`. */
  changes: string;
  /** Heading of a message preview without its own `label`. */
  message: string;
  /** Accessible name of a diff block; `file` is the preview's file name. */
  diff: (file?: string) => string;
  /** Screen-reader prefix of an added diff line. */
  added: string;
  /** Screen-reader prefix of a removed diff line. */
  removed: string;
  /** Time shown on a gate decided in this session. */
  justNow: string;
  /** Expanded note of a decided row without a `detail`. */
  decidedDetail: (decision: "approved" | "rejected", time: string) => string;
}

export interface ApprovalGatesProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Panel title. */
  title?: string;
  /** Run the gates belong to. */
  subject?: string;
  /**
   * Gates waiting on the user, most urgent first. The panel starts from this list and takes a new list whenever the
   * prop changes. Pass `onGatesChange` to make it fully controlled: the panel then never edits the list itself.
   */
  gates: ApprovalGate[];
  /** Called with the next list after a gate is decided (once its exit animation ends) or arrives. Makes `gates` controlled. */
  onGatesChange?: (gates: ApprovalGate[]) => void;
  /** Gates decided before the panel mounted, newest first. Controlled when `onDecidedChange` is passed. */
  decided?: DecidedGate[];
  /** Called with the next decided list. Makes `decided` controlled. */
  onDecidedChange?: (decided: DecidedGate[]) => void;
  /** Index of the gate shown in the pager (controlled). */
  gateIndex?: number;
  /** Initial pager index when uncontrolled. */
  defaultGateIndex?: number;
  /** Called when the pager moves or resets after a decision. */
  onGateIndexChange?: (index: number) => void;
  /** Whether "Full context" is open (controlled). */
  contextOpen?: boolean;
  /** Initial "Full context" state when uncontrolled. */
  defaultContextOpen?: boolean;
  /** Called when "Full context" is toggled. */
  onContextOpenChange?: (open: boolean) => void;
  /** Id of the expanded decided row, or `null` for none (controlled). */
  openDecidedId?: string | null;
  /** Initially expanded decided row when uncontrolled. */
  defaultOpenDecidedId?: string | null;
  /** Called when a decided row is expanded or collapsed. */
  onOpenDecidedChange?: (id: string | null) => void;
  /** Override any UI text. */
  labels?: Partial<ApprovalGatesLabels>;
  /** Gates that arrive later (e.g. pushed by a running agent). */
  incoming?: { afterMs: number; gate: ApprovalGate }[];
  /** Called when a gate is approved. */
  onApprove?: (gate: ApprovalGate) => void;
  /** Called when a gate is rejected. */
  onReject?: (gate: ApprovalGate) => void;
  /** Called from the secondary action. */
  onSecondary?: (gate: ApprovalGate) => void;
}

const label = "text-[0.625rem] font-medium uppercase tracking-[0.05em] text-[#909092]";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const NONE: DecidedGate[] = [];

const defaultLabels: ApprovalGatesLabels = {
  waitingOnYou: "Waiting on you",
  allClear: "All clear",
  decided: "Decided",
  run: "Run",
  runIdle: "Running – no gates open",
  runPaused: (steps, gates) => `Paused – ${plural(steps, "step waits", "steps wait")} on ${plural(gates, "gate", "gates")}`,
  blocking: "Blocking",
  approved: "Approved",
  rejected: "Rejected",
  fullContext: "Full context",
  askForChanges: "Ask for changes",
  reject: "Reject",
  approve: "Approve",
  nothingWaiting: "Nothing is waiting on you",
  holds: (n) => `Holds ${plural(n, "step", "steps")}:`,
  pageOf: (i, n) => `${i} of ${n}`,
  previousGate: "Previous gate",
  nextGate: "Next gate",
  pendingGates: "Pending gates",
  changes: "Changes",
  message: "Message",
  diff: (file) => (file ? `Diff of ${file}` : "Diff"),
  added: "added: ",
  removed: "removed: ",
  justNow: "just now",
  decidedDetail: (decision, time) => `${decision === "approved" ? "Approved" : "Rejected"} by you ${time}.`,
};

function Preview({ preview, open, labels }: { preview: GatePreview; open: boolean; labels: ApprovalGatesLabels }) {
  return (
    <div>
      <p className={cn(label, "leading-[0.875rem]")}>{preview.label ?? (preview.type === "diff" ? labels.changes : labels.message)}</p>
      {preview.type === "diff" ? (
        <div
          className={cn(
            "mt-[0.4375rem] overflow-hidden rounded-md border border-line bg-[#242426] font-mono text-[0.71875rem] leading-[1.125rem] transition-[max-height] duration-300 ease-out-quint",
            open ? "max-h-[26.25rem] overflow-y-auto" : "max-h-[7.9375rem]",
          )}
          tabIndex={0}
          role="group"
          aria-label={labels.diff(preview.file)}
        >
          {preview.file && <p className="px-[0.625rem] pb-[0.1875rem] pt-[0.3125rem] text-[0.6875rem] text-[#8f8f91]">{preview.file}</p>}
          <pre className="pb-1">
            {preview.lines.map((l, i) => (
              <span
                key={i}
                className={cn(
                  "flex whitespace-pre",
                  l.type === "add" && "bg-[#243930] text-[#74c696]",
                  l.type === "remove" && "bg-[#362e2c] text-[#ff8f81]",
                  l.type === "context" && "text-[#f8f8fa]",
                )}
              >
                <span aria-hidden className="w-[1.375rem] shrink-0 select-none pl-2">
                  {l.type === "add" ? "+" : l.type === "remove" ? "−" : " "}
                </span>
                <span className="sr-only">{l.type === "add" ? labels.added : l.type === "remove" ? labels.removed : ""}</span>
                {l.text}
              </span>
            ))}
          </pre>
        </div>
      ) : (
        <div className="mt-[0.3125rem] space-y-[0.75rem] rounded-md border border-line bg-[#242426] px-2 py-[0.4375rem] text-[0.71875rem] leading-[0.9375rem] text-[#dedee0]">
          {preview.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
    </div>
  );
}

/** Review queue for the approval gates of an agent run: one gate at a time, with what it holds up and what was decided. */
export function ApprovalGates({
  title = "Approvals",
  subject,
  gates: gatesProp,
  onGatesChange,
  decided: decidedProp,
  onDecidedChange,
  gateIndex,
  defaultGateIndex = 0,
  onGateIndexChange,
  contextOpen,
  defaultContextOpen = false,
  onContextOpenChange,
  openDecidedId,
  defaultOpenDecidedId = null,
  onOpenDecidedChange,
  labels: labelOverrides,
  incoming,
  onApprove,
  onReject,
  onSecondary,
  className,
  ...rest
}: ApprovalGatesProps) {
  const id = useId();
  const t = { ...defaultLabels, ...labelOverrides };
  // The lists are controlled only when the app listens for their changes; otherwise `gates` / `decided` seed the
  // panel and re-sync it when they change (the original behaviour).
  const gatesControlled = onGatesChange !== undefined;
  const [gates, setGates] = useControllableState<ApprovalGate[]>({ value: gatesControlled ? gatesProp : undefined, defaultValue: gatesProp, onChange: onGatesChange });
  const [decided, setDecided] = useControllableState<DecidedGate[]>({
    value: onDecidedChange ? (decidedProp ?? NONE) : undefined,
    defaultValue: decidedProp ?? NONE,
    onChange: onDecidedChange,
  });
  const [index, setIndex] = useControllableState({ value: gateIndex, defaultValue: defaultGateIndex, onChange: onGateIndexChange });
  const [context, setContext] = useControllableState({ value: contextOpen, defaultValue: defaultContextOpen, onChange: onContextOpenChange });
  const [leaving, setLeaving] = useState<{ gate: ApprovalGate; decision: "approved" | "rejected" } | null>(null);
  const [openRow, setOpenRow] = useControllableState<string | null>({ value: openDecidedId, defaultValue: defaultOpenDecidedId, onChange: onOpenDecidedChange });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (gatesControlled) return;
    setGates(gatesProp);
    if (!onDecidedChange) setDecided(decidedProp ?? NONE);
    setIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gatesProp]);

  useEffect(() => {
    if (!incoming?.length) return;
    const timers = incoming.map((n) =>
      setTimeout(() => setGates((g) => (g.some((x) => x.id === n.gate.id) ? g : [...g, n.gate])), n.afterMs),
    );
    return () => timers.forEach(clearTimeout);
  }, [incoming]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // A gate the app already removed in onApprove/onReject stays on screen until its exit animation ends.
  const current = gates[Math.min(index, gates.length - 1)] ?? leaving?.gate;
  const total = gates.length + decided.length;
  const heldSteps = gates.reduce((n, g) => n + (g.holds?.length ?? 0), 0);
  const runText = gates.length === 0 ? t.runIdle : t.runPaused(heldSteps, gates.length);

  const decide = (gate: ApprovalGate, decision: "approved" | "rejected") => {
    if (leaving) return;
    (decision === "approved" ? onApprove : onReject)?.(gate);
    setLeaving({ gate, decision });
    timer.current = setTimeout(() => {
      setGates((g) => g.filter((x) => x.id !== gate.id));
      setDecided((d) => [{ id: gate.id, title: gate.title, agentName: gate.agentName, decision, time: t.justNow }, ...d]);
      setIndex((i) => Math.max(0, Math.min(i, gates.length - 2)));
      setContext(false);
      setLeaving(null);
    }, 420);
  };

  const pagerButton =
    "flex size-6 items-center justify-center rounded-sm text-[#8a8a8c] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40";
  const isLeaving = current && leaving?.gate.id === current.id;

  return (
    <section {...rest} aria-labelledby={`${id}-title`} className={cn("w-[35rem] max-w-full", className)}>
      <style>{"@keyframes approval-gates-out{to{opacity:0;transform:translateY(-10px) scale(.98)}}"}</style>

      <div className="rounded-xl border border-line bg-[#1c1c1e] shadow-card">
        <header className="flex h-[2.375rem] items-center gap-2 border-b border-line pl-[0.8125rem] pr-[0.625rem]">
          <Inbox className="size-[0.9375rem] shrink-0 fill-[#8a8a8c]/60 text-[#8a8a8c]" strokeWidth={1.5} aria-hidden />
          <h3 id={`${id}-title`} className="ml-[1px] shrink-0 text-[0.8125rem] font-medium text-fg">{title}</h3>
          {subject && <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-[#8d8d8f]">{subject}</p>}
          <span
            className={cn(
              "ml-auto inline-flex h-5 shrink-0 items-center gap-[0.375rem] rounded-[0.3125rem] px-[0.4375rem] text-[0.75rem] font-medium",
              gates.length ? "bg-[#3a2719] text-[#ffb567]" : "bg-[#1f3329] text-[#74c696]",
            )}
          >
            <span className="size-[0.3125rem] rounded-full bg-current" aria-hidden />
            {gates.length ? t.waitingOnYou : t.allClear}
          </span>
        </header>
        <dl className="flex h-[3.5rem] items-stretch px-3 py-[0.5625rem]" aria-live="polite">
          <div className="w-[7.5rem]">
            <dt className={label}>{t.waitingOnYou}</dt>
            <dd className="mt-px text-[0.8125rem] font-medium tabular-nums leading-[1.125rem] text-fg">{gates.length}</dd>
          </div>
          <div className="w-[6.125rem] border-l border-line pl-3">
            <dt className={label}>{t.decided}</dt>
            <dd className="mt-px text-[0.8125rem] font-medium tabular-nums leading-[1.125rem] text-fg">
              {decided.length}/{total}
            </dd>
          </div>
          <div className="min-w-0 flex-1 border-l border-line pl-3">
            <dt className={label}>{t.run}</dt>
            <dd className="mt-px truncate text-[0.8125rem] font-medium leading-[1.125rem] text-fg">{runText}</dd>
          </div>
        </dl>
      </div>

      <div className="relative mt-[2.25rem]">
        {gates.length > 1 && (
          <span aria-hidden className="absolute inset-x-[0.875rem] -top-[0.6875rem] h-6 rounded-t-xl border border-b-0 border-line bg-[#1b1b1d]" />
        )}
        {current ? (
          <article
            key={current.id}
            aria-labelledby={`${id}-gate`}
            className="relative flex min-h-[21.125rem] animate-slide-up flex-col rounded-[0.875rem] border border-line bg-[#1c1c1e] px-4 pb-[0.875rem] pt-[0.8125rem] shadow-card"
            style={isLeaving ? { animation: "approval-gates-out 0.3s 0.12s ease-in both" } : undefined}
          >
            <div className="flex h-[1.375rem] items-center gap-2">
              {current.agentIcon && (
                <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-[0.3125rem] border border-line text-[0.6875rem] [&_svg]:size-[0.6875rem]">
                  {current.agentIcon}
                </span>
              )}
              <p className="min-w-0 flex-1 truncate text-[0.75rem] text-[#8d8d8f]">
                <span className="text-[#b0b0b2]">{current.agentName}</span> · {current.kind} · {current.time}
              </p>
              {isLeaving ? (
                <span
                  className={cn(
                    "inline-flex h-[1.1875rem] shrink-0 animate-pop-in items-center rounded-[0.3125rem] px-[0.4375rem] text-[0.75rem] font-medium",
                    leaving!.decision === "approved" ? "bg-[#1f3329] text-[#74c696]" : "bg-[#3d2a26] text-[#ff8f81]",
                  )}
                >
                  {leaving!.decision === "approved" ? t.approved : t.rejected}
                </span>
              ) : (
                current.blocking && (
                  <span className="inline-flex h-[1.1875rem] shrink-0 items-center gap-[0.3125rem] rounded-[0.3125rem] bg-[#3b281a] px-[0.4375rem] text-[0.75rem] font-medium text-[#ffba75]">
                    <Lock className="size-[0.625rem]" strokeWidth={2} aria-hidden />
                    {t.blocking}
                  </span>
                )
              )}
            </div>
            <h4 id={`${id}-gate`} className="mt-[0.625rem] text-[0.9375rem] font-medium leading-[1.375rem] text-fg">{current.title}</h4>
            {current.description && <p className="mt-[0.5rem] text-[0.78125rem] leading-5 text-[#b6b6b8]">{current.description}</p>}
            {current.preview && (
              <div className="mt-[0.5rem]">
                <Preview preview={current.preview} open={context} labels={t} />
              </div>
            )}
            {(current.context || current.preview) && (
              <div className="mt-[0.5625rem]">
                <button
                  type="button"
                  aria-expanded={context}
                  onClick={() => setContext((c) => !c)}
                  className="inline-flex h-5 items-center gap-[0.4375rem] rounded-sm text-[0.75rem] text-[#b3b3b5] transition-colors duration-150 ease-out-quint hover:text-fg"
                >
                  {t.fullContext}
                  <ChevronDown className={cn("size-[0.6875rem] text-[#77777b] transition-transform duration-200 ease-out-quint", context && "rotate-180")} strokeWidth={1.75} />
                </button>
                {context && current.context && (
                  <p className="mt-[0.375rem] animate-fade-in text-[0.78125rem] leading-[1.125rem] text-[#8d8d8f]">{current.context}</p>
                )}
              </div>
            )}

            <div className="mt-auto flex items-center gap-[0.375rem] pt-[0.6875rem]">
              <button
                type="button"
                disabled={!!leaving}
                onClick={() => onSecondary?.(current)}
                className="inline-flex h-[1.875rem] items-center gap-[0.4375rem] rounded-md px-[0.375rem] text-[0.8125rem] text-[#b1b1b3] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-45"
              >
                <Pencil className="size-[0.8125rem]" strokeWidth={1.5} aria-hidden />
                {current.secondaryLabel ?? t.askForChanges}
              </button>
              <span className="flex-1" />
              <button
                type="button"
                disabled={!!leaving}
                onClick={() => decide(current, "rejected")}
                className="inline-flex h-[1.875rem] items-center rounded-md border border-line bg-[#1c1c1e] px-3 text-[0.8125rem] font-medium text-fg shadow-button transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
              >
                {t.reject}
              </button>
              <button
                type="button"
                disabled={!!leaving}
                onClick={() => decide(current, "approved")}
                className="inline-flex h-[1.875rem] items-center rounded-md bg-[#e5e5e7] px-3 text-[0.8125rem] font-medium text-solid-fg shadow-button transition-[background-color,transform,opacity] duration-150 ease-out-quint hover:bg-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60"
              >
                {t.approve}
              </button>
            </div>
          </article>
        ) : (
          <div className="flex min-h-[7.5rem] animate-fade-in flex-col items-center justify-center rounded-[0.875rem] border border-dashed border-line-strong text-[0.8125rem] text-[#8d8d8f]">
            <Check className="mb-2 size-4 text-[#74c696]" strokeWidth={2} aria-hidden />
            {t.nothingWaiting}
          </div>
        )}
      </div>

      {current && (
        <div className="mt-[0.625rem] flex h-6 items-center gap-2 pl-[0.1875rem]">
          {current.holds && current.holds.length > 0 && (
            <p key={current.id} className="flex min-w-0 animate-fade-in items-center gap-[0.375rem] text-[0.78125rem] text-[#8a8a8c]">
              <Lock className="size-[0.6875rem] shrink-0 text-[#f3b876]" strokeWidth={2} aria-hidden />
              <span className="truncate">
                <span className="font-medium text-[#f3b876]">{t.holds(current.holds.length)}</span>{" "}
                {current.holds.join(", ")}
              </span>
            </p>
          )}
          {gates.length > 1 && (
            <nav aria-label={t.pendingGates} className="ml-auto flex shrink-0 animate-fade-in items-center gap-1 text-[0.78125rem] tabular-nums text-[#8a8a8c]">
              <button type="button" aria-label={t.previousGate} disabled={index === 0 || !!leaving} onClick={() => { setIndex((i) => i - 1); setContext(false); }} className={pagerButton}>
                <ChevronLeft className="size-[0.8125rem]" strokeWidth={1.75} />
              </button>
              <span aria-live="polite" className="px-[0.375rem]">
                {t.pageOf(Math.min(index, gates.length - 1) + 1, gates.length)}
              </span>
              <button type="button" aria-label={t.nextGate} disabled={index >= gates.length - 1 || !!leaving} onClick={() => { setIndex((i) => i + 1); setContext(false); }} className={pagerButton}>
                <ChevronRight className="size-[0.8125rem]" strokeWidth={1.75} />
              </button>
            </nav>
          )}
        </div>
      )}

      {decided.length > 0 && (
        <div className="mt-[0.3125rem]">
          <p className={label}>{t.decided}</p>
          <ul className="mt-[0.25rem] space-y-1">
            {decided.map((d) => {
              const open = openRow === d.id;
              return (
                <li key={d.id} className="animate-slide-up rounded-lg border border-line bg-[#18181a]">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenRow(open ? null : d.id)}
                    className="flex h-[1.9375rem] w-full items-center gap-2 pl-[0.5625rem] pr-[0.625rem] text-left text-[0.75rem] transition-colors duration-150 ease-out-quint hover:bg-[#1d1d1f]"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-[0.875rem] shrink-0 items-center justify-center rounded-full",
                        d.decision === "approved" ? "bg-[#2c2c2e] text-[#b5b5b7]" : "bg-[#3d2a26] text-[#ff8f81]",
                      )}
                    >
                      {d.decision === "approved" ? <Check className="size-[0.5625rem]" strokeWidth={2.5} /> : <X className="size-[0.5625rem]" strokeWidth={2.5} />}
                    </span>
                    <span className="ml-[0.125rem] min-w-0 flex-1 truncate font-medium text-fg">{d.title}</span>
                    <span className="shrink-0 text-[0.71875rem] text-[#8b8b8d]">{d.agentName}</span>
                    <span className="ml-[0.125rem] shrink-0 text-[0.71875rem] text-[#b5b5b7]">
                      {d.decision === "approved" ? t.approved : t.rejected}
                      <span className="text-[#6f6f75]"> · {d.time}</span>
                    </span>
                    <ChevronDown className={cn("ml-[0.125rem] size-[0.6875rem] shrink-0 text-[#6f6f75] transition-transform duration-200 ease-out-quint", open && "rotate-180")} strokeWidth={1.75} aria-hidden />
                  </button>
                  {open && (
                    <p className="animate-fade-in border-t border-line px-[0.625rem] py-2 text-[0.78125rem] leading-[1.125rem] text-[#8d8d8f]">
                      {d.detail ?? t.decidedDetail(d.decision, d.time)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
