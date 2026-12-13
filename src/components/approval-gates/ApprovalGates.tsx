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
  /** Steps the agent already took before asking, listed above the actions. */
  steps?: string[];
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
  /** "Full context" while the context is open. */
  lessContext: string;
  /** Heading above the note field of "Ask for changes". */
  whatShouldChange: string;
  /** Placeholder of the note field. */
  changesPlaceholder: string;
  cancel: string;
  approveWithChanges: string;
  /** Status badge once a gate was rejected. */
  stopped: string;
  /** Run state once a gate was rejected; `title` is the gate title. */
  runStopped: (title: string) => string;
  /** Decision shown on a rejected row of the decided list. */
  stoppedRun: string;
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
  /** Accessible name of the open gate card; `title` is the gate title. */
  waitingForYou: (title: string) => string;
  /** Accessible name of the stack of open gates. */
  requestsWaiting: (open: number, position: number) => string;
  /** Accessible name of the list of earlier steps. */
  stepsBefore: string;
  /** Screen-reader announcement after a decision. */
  decisionAnnouncement: (decision: "approved" | "rejected", title: string) => string;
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
  /** Called with the note when a gate is approved from the "Ask for changes" form. */
  onApproveWithChanges?: (gate: ApprovalGate, note: string) => void;
}

const label = "text-[0.625rem] font-medium uppercase leading-3 tracking-[0.05em] text-white/45";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const NONE: DecidedGate[] = [];
const mono = "font-[ui-monospace,SFMono-Regular,Menlo,monospace]";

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
  lessContext: "Less context",
  whatShouldChange: "What should change?",
  changesPlaceholder: "e.g. Keep the old price for existing customers",
  cancel: "Cancel",
  approveWithChanges: "Approve with changes",
  stopped: "Stopped",
  runStopped: (title) => `Stopped at “${title}”`,
  stoppedRun: "Stopped the run",
  askForChanges: "Ask for changes",
  reject: "Reject",
  approve: "Approve",
  nothingWaiting: "Nothing is waiting on you",
  holds: (n) => `Holds ${plural(n, "step", "steps")}:`,
  pageOf: (i, n) => `${i} of ${n}`,
  previousGate: "Previous request",
  nextGate: "Next request",
  pendingGates: "Pending gates",
  changes: "Changes",
  message: "Message",
  diff: () => "Changes",
  added: "Added:",
  removed: "Removed:",
  requestsWaiting: (n, i) => `${plural(n, "request", "requests")} waiting – ${i} of ${n}`,
  waitingForYou: (title) => `${title} – waiting for you`,
  stepsBefore: "Steps before this",
  decisionAnnouncement: (decision, title) => `${decision === "approved" ? "Approved" : "Rejected"}: ${title}`,
  justNow: "just now",
  decidedDetail: (decision, time) => `${decision === "approved" ? "Approved" : "Rejected"} by you ${time}.`,
};

function Preview({ preview, open, labels }: { preview: GatePreview; open: boolean; labels: ApprovalGatesLabels }) {
  return (
    <div>
      <p className={label}>{preview.label ?? (preview.type === "diff" ? labels.changes : labels.message)}</p>
      {preview.type === "diff" ? (
        <div
          className={cn(
            "mt-2 overflow-hidden rounded-[8px] bg-white/4 text-[11.5px] leading-[18px] ring-inset-soft transition-[max-height] duration-300 ease-out-quint",
            mono,
            open ? "max-h-[26.25rem] overflow-y-auto" : "max-h-[128px]",
          )}
          tabIndex={0}
          role="group"
          aria-label={labels.diff(preview.file)}
        >
          {preview.file && <p className="px-[10px] pb-1.5 pt-[7px] text-[11px] leading-[13px] text-white/45">{preview.file}</p>}
          <pre>
            {preview.lines.map((l, i) => (
              <span
                key={i}
                className={cn(
                  "relative block whitespace-pre pl-[22px]",
                  l.type === "add" && "bg-[#7dcf9f]/10 text-[#5fc88a]",
                  l.type === "remove" && "bg-[#ff6b5f]/10 text-[#ff8a7a]",
                  l.type === "context" && "text-white/90",
                )}
              >
                <span aria-hidden className="absolute left-2 select-none">
                  {l.type === "add" ? "+" : l.type === "remove" ? "−" : " "}
                </span>
                <span className="sr-only left-[9px] top-0">{l.type === "add" ? labels.added : l.type === "remove" ? labels.removed : ""}</span>
                {l.text}
              </span>
            ))}
          </pre>
        </div>
      ) : (
        <div className="mt-2 whitespace-pre-line rounded-[8px] bg-white/4 px-2.5 py-2 text-[12px] leading-[18px] text-white/90 ring-inset-soft">
          {preview.paragraphs.join("\n\n")}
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
  onApproveWithChanges,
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
  const [fresh, setFresh] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [askingId, setAskingId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [settled, setSettled] = useState(false);
  const [stopped, setStopped] = useState<string | null>(null);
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
  const position = Math.min(index, gates.length - 1);
  const current = gates[position] ?? leaving?.gate;
  const peekIndex = gates.length > 1 ? (position + 1 < gates.length ? position + 1 : position - 1) : -1;
  const peek = peekIndex >= 0 ? gates[peekIndex] : undefined;
  const total = gates.length + decided.length;
  const heldSteps = gates.reduce((n, g) => n + (g.holds?.length ?? 0), 0);
  const runText = stopped ? t.runStopped(stopped) : gates.length === 0 ? t.runIdle : t.runPaused(heldSteps, gates.length);

  const decide = (gate: ApprovalGate, decision: "approved" | "rejected", withNote?: string) => {
    if (leaving) return;
    if (withNote !== undefined) onApproveWithChanges?.(gate, withNote);
    (decision === "approved" ? onApprove : onReject)?.(gate);
    setLeaving({ gate, decision });
    setAnnouncement(t.decisionAnnouncement(decision, gate.title));
    timer.current = setTimeout(() => {
      setGates((g) => g.filter((x) => x.id !== gate.id));
      setDecided((d) => [{ id: gate.id, title: gate.title, agentName: gate.agentName, decision, time: t.justNow }, ...d]);
      setFresh(gate.id);
      setSettled(true);
      if (decision === "rejected") setStopped(gate.title);
      setAskingId(null);
      setNote("");
      setIndex((i) => Math.max(0, Math.min(i, gates.length - 2)));
      setContext(false);
      setLeaving(null);
    }, 360);
  };

  const go = (next: number) => {
    setIndex(next);
    setContext(false);
    setAskingId(null);
    setSettled(false);
  };
  const pagerButton =
    "flex size-6 items-center justify-center rounded-md text-white/45 transition-colors hover:bg-white/7 hover:text-white/90 disabled:pointer-events-none";
  const isLeaving = current && leaving?.gate.id === current.id;
  const asking = !!current && askingId === current.id;
  const badge = "inline-flex h-5 shrink-0 items-center rounded-[5px] px-[7px] text-[11.5px] font-medium";

  return (
    <section {...rest} aria-labelledby={`${id}-title`} className={cn("w-[35rem] max-w-full", className)}>
      <style href="ui-approval-gates-rise" precedence="default">
        {"@keyframes ui-approval-gates-rise{from{opacity:.6;transform:translateY(-11px) scale(.96)}}@keyframes ui-approval-gates-leave{to{opacity:0;transform:scale(.96)}}@keyframes ui-approval-gates-li{from{opacity:0;transform:translateY(-10px) scale(.98)}}"}
      </style>

      <div className="rounded-xl bg-card ring-card">
        <header className="flex h-[2.375rem] items-center gap-2 border-b border-line pl-3 pr-[0.625rem]">
          <Inbox className="size-4 shrink-0 fill-white/27 text-white/45" strokeWidth={1.5} aria-hidden />
          <h3 id={`${id}-title`} className="shrink-0 text-[0.8125rem] font-medium text-white">{title}</h3>
          {subject && <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-white/45">{subject}</p>}
          <span
            className={cn(
              badge,
              "ml-auto gap-[5px]",
              "transition-colors duration-200",
              stopped ? "bg-[#ff3523]/17 text-[#ff8a7a]" : gates.length ? "bg-[#fb6a00]/14 text-[#ffb35c]" : "bg-[#7dcf9f]/14 text-[#5fc88a]",
            )}
          >
            {!stopped && <span className={cn("size-1.5 rounded-[50%] bg-current", gates.length > 0 && "animate-pulse")} aria-hidden />}
            {stopped ? t.stopped : gates.length ? t.waitingOnYou : t.allClear}
          </span>
        </header>
        <dl className="flex h-[57px] items-stretch px-3 py-3" aria-live="polite">
          <div className="w-[7.5rem]">
            <dt className={label}>{t.waitingOnYou}</dt>
            <dd className="mt-[5px] text-[0.8125rem] font-medium tabular-nums leading-4 text-white/90">{gates.length}</dd>
          </div>
          <div className="w-[6.125rem] border-l border-line pl-3">
            <dt className={label}>{t.decided}</dt>
            <dd className="mt-[5px] text-[0.8125rem] font-medium tabular-nums leading-4 text-white/90">
              {decided.length}/{total}
            </dd>
          </div>
          <div className="min-w-0 flex-1 border-l border-line pl-3">
            <dt className={label}>{t.run}</dt>
            <dd className="mt-[5px] truncate text-[0.8125rem] font-medium tabular-nums leading-4 text-white/90">{runText}</dd>
          </div>
        </dl>
      </div>

      <div role="group" aria-label={t.requestsWaiting(gates.length, position + 1)} className="relative mt-3.5 pt-[22px]">
        {peek && (
          <button
            type="button"
            disabled={!!leaving}
            onClick={() => go(peekIndex)}
            className="absolute inset-x-3.5 top-[11px] h-[321px] rounded-[13.5px] bg-card px-[15px] pt-[9.5px] text-left ring-card"
          >
            <span className="block truncate text-[0px] leading-[15px] text-white/45">{peek.title}</span>
          </button>
        )}
        {current ? (
          <section
            key={current.id}
            aria-label={t.waitingForYou(current.title)}
            className={cn(
              "relative flex min-h-[21.125rem] flex-col rounded-[14px] bg-card px-4 pb-[14px] pt-[14px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]",
              !settled && "animate-[ui-approval-gates-rise_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both]",
            )}
          >
            <div className="flex h-5 items-center gap-2">
              {current.agentIcon && (
                <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-card text-[0.6875rem] text-white/62 ring-card [&_svg]:size-3">
                  {current.agentIcon}
                </span>
              )}
              <p className="min-w-0 flex-1 truncate text-[12px] leading-[15px] text-white/45">
                <span className="text-white/62">{current.agentName}</span> · {current.kind} · {current.time}
              </p>
              {current.blocking && (
                <span className={cn(badge, "gap-1 bg-[#fb6a00]/14 text-[#ffb35c]")}>
                  <Lock className="size-[11px]" strokeWidth={2} aria-hidden />
                  {t.blocking}
                </span>
              )}
            </div>
            <div className={cn("mt-[11px]", isLeaving && "animate-[ui-approval-gates-leave_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both]")}>
              <h4 className="text-[0.9375rem] font-medium leading-[19px] text-white">{current.title}</h4>
              {current.description && <p className="mt-[13px] text-[12.5px] leading-[15px] text-white/62">{current.description}</p>}
            </div>
            {asking ? (
              <div className="mt-3.5">
                <label htmlFor={`${id}-note`} className={cn(label, "block")}>{t.whatShouldChange}</label>
                <textarea
                  id={`${id}-note`}
                  autoFocus
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.changesPlaceholder}
                  className="mt-2 block h-[72px] w-full resize-y rounded-[8px] bg-card px-2.5 py-2 text-[12px] leading-[18px] text-white/90 outline-none [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.28)] placeholder:text-white/30"
                />
              </div>
            ) : (
              current.preview && (
                <div className="mt-3.5">
                  <Preview preview={current.preview} open={context} labels={t} />
                </div>
              )
            )}
            {(current.context || current.preview || current.steps?.length) && (
              <div className="mt-2">
                <button
                  type="button"
                  aria-expanded={context}
                  onClick={() => setContext((c) => !c)}
                  className="-ml-1.5 inline-flex h-[22px] items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-white/62 transition-colors hover:bg-white/7 hover:text-white/90"
                >
                  {context ? t.lessContext : t.fullContext}
                  <ChevronDown className={cn("size-3 text-white/28 transition-transform duration-200 ease-out-quint", context && "rotate-180")} strokeWidth={1.75} />
                </button>
                {context && (
                  <div className="mt-2 animate-[ui-fade_0.2s_ease_both] space-y-2">
                    {current.context && <p className="text-[12px] leading-[18px] text-white/45">{current.context}</p>}
                  </div>
                )}
              </div>
            )}

            {current.steps && current.steps.length > 0 && (
              <ul tabIndex={0} aria-label={t.stepsBefore} className={cn("space-y-1 text-[12px] leading-[15px] text-white/45", context ? "mt-2" : "sr-only")}>
                {current.steps.map((step) => (
                  <li key={step} className="flex items-center gap-2">
                    <Check className="size-3 shrink-0 text-white/28" strokeWidth={2} aria-hidden />
                    {step}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-auto flex items-center gap-1.5 pt-2.5">
              {asking ? (
                <>
                  <span className="flex-1" />
                  <button
                    type="button"
                    disabled={!!leaving}
                    onClick={() => {
                      setAskingId(null);
                      setNote("");
                    }}
                    className="inline-flex h-[30px] items-center rounded-[7px] px-2 text-[0.8125rem] font-medium text-white/62 transition-colors hover:bg-white/7 hover:text-white/90 disabled:pointer-events-none"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={!!leaving || note.trim() === ""}
                    onClick={() => decide(current, "approved", note.trim())}
                    className="inline-flex h-[30px] items-center rounded-[7px] bg-white/92 px-3 text-[0.8125rem] font-medium text-[#141416] hover:opacity-[0.88] disabled:pointer-events-none disabled:opacity-40"
                  >
                    {t.approveWithChanges}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={!!leaving}
                    onClick={() => {
                      onSecondary?.(current);
                      setAskingId(current.id);
                    }}
                    className="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] px-1.5 text-[0.8125rem] font-medium text-white/62 transition-[background-color] hover:bg-white/7 hover:text-white/90 disabled:pointer-events-none"
                  >
                    <Pencil className="size-3.5 text-white/45" strokeWidth={1.5} aria-hidden />
                    {current.secondaryLabel ?? t.askForChanges}
                  </button>
                  <span className="flex-1" />
                  <button
                    type="button"
                    disabled={!!leaving}
                    onClick={() => decide(current, "rejected")}
                    className="inline-flex h-[30px] items-center rounded-[7px] bg-card px-3 text-[0.8125rem] font-medium text-white/90 ring-card transition-colors hover:bg-white/4 disabled:pointer-events-none"
                  >
                    {t.reject}
                  </button>
                  <button
                    type="button"
                    disabled={!!leaving}
                    onClick={() => decide(current, "approved")}
                    className="inline-flex h-[30px] items-center rounded-[7px] bg-white/92 px-3 text-[0.8125rem] font-medium text-[#141416] transition-opacity hover:opacity-[0.88] disabled:pointer-events-none"
                  >
                    {t.approve}
                  </button>
                </>
              )}
            </div>
          </section>
        ) : (
          <div className="flex min-h-[7.5rem] animate-fade-in flex-col items-center justify-center rounded-[0.875rem] border border-dashed border-line-strong text-[0.8125rem] text-white/45">
            <Check className="mb-2 size-4 text-[#5fc88a]" strokeWidth={2} aria-hidden />
            {t.nothingWaiting}
          </div>
        )}
      </div>

      {current && (
        <div className="mt-[11px] flex h-6 items-center gap-2 pl-0.5">
          {current.holds && current.holds.length > 0 && (
            <p key={current.id} className={cn("flex min-w-0  items-center gap-1.5 text-[12px] leading-4 text-white/45", !settled && "animate-[ui-fade_0.3s_ease_both]")}>
              <Lock className="size-[11px] shrink-0 text-[#ffb35c]" strokeWidth={2} aria-hidden />
              <span className="truncate">
                <span className="text-[#ffb35c]">{t.holds(current.holds.length)} </span>
                {current.holds.join(", ")}
              </span>
            </p>
          )}
          {gates.length > 1 && (
            <nav
              aria-label={t.pendingGates}
              className={cn("ml-auto flex shrink-0 items-center text-[12px] tabular-nums text-white/45 transition-opacity duration-200", leaving && "opacity-0")}
            >
              <button type="button" aria-label={t.previousGate} disabled={!!leaving} onClick={() => go((position - 1 + gates.length) % gates.length)} className={pagerButton}>
                <ChevronLeft className="size-3" strokeWidth={1.75} />
              </button>
              <span aria-live="polite" className="px-[7px]">
                {t.pageOf(position + 1, gates.length)}
              </span>
              <button type="button" aria-label={t.nextGate} disabled={!!leaving} onClick={() => go((position + 1) % gates.length)} className={pagerButton}>
                <ChevronRight className="size-3" strokeWidth={1.75} />
              </button>
            </nav>
          )}
        </div>
      )}

      {decided.length > 0 && (
        <div className="mt-[9px]">
          <p className={label}>{t.decided}</p>
          <ul className="mt-2 space-y-1">
            {decided.map((d) => {
              const open = openRow === d.id;
              return (
                <li
                  key={d.id}
                  className={cn("rounded-[9px] bg-card ring-card", d.id === fresh && "animate-[ui-approval-gates-li_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenRow(open ? null : d.id)}
                    className="flex h-8 w-full items-center gap-2 rounded-[9px] px-[9px] text-left text-[0.75rem] transition-colors hover:bg-white/4"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-3.5 shrink-0 items-center justify-center rounded-[50%]",
                        d.decision === "approved" ? "bg-white/7 text-white/45" : "bg-[#ff3523]/17 text-[#ff8a7a]",
                      )}
                    >
                      {d.decision === "approved" ? <Check className="size-2.5" strokeWidth={2.5} /> : <X className="size-2.5" strokeWidth={2.5} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium text-white/90">{d.title}</span>
                    <span className="shrink-0 text-[11.5px] text-white/45">{d.agentName}</span>
                    <span className="shrink-0 text-[11.5px] text-white/62">
                      {d.decision === "approved" ? (
                        t.approved
                      ) : (
                        <span className="rounded-[5px] bg-[#ff3523]/17 px-1.5 py-0.5 text-[11px] font-medium text-[#ff8a7a]">{t.stoppedRun}</span>
                      )}
                      <span className="text-white/28"> · {d.time}</span>
                    </span>
                    <span aria-hidden className={cn("shrink-0 text-white/28 transition-transform duration-[240ms] ease-grow", open && "[transform:rotate(180deg)]")}>
                      <ChevronDown className="size-3" strokeWidth={1.75} />
                    </span>
                  </button>
                  {open && (
                    <p className="animate-[ui-fade_0.2s_ease_both] border-t border-line px-[0.625rem] py-2 text-[0.78125rem] leading-[1.125rem] text-white/45">
                      {d.detail ?? t.decidedDetail(d.decision, d.time)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <span role="status" className="sr-only">{announcement}</span>
    </section>
  );
}
