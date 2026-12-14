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
  /** Steps the agent already took before asking, listed under "Full context". */
  steps?: string[];
  /** Files or systems the gate touches, listed under "Full context" as chips. */
  touches?: string[];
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
  /** Steps taken before the gate, shown when the row is expanded. */
  steps?: string[];
  /** Files or systems the gate touched, shown when the row is expanded. */
  touches?: string[];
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
  /** Heading above the list of earlier steps. */
  beforeThis: string;
  /** Heading above the files a gate touches. */
  touches: string;
  /** Screen-reader announcement after a decision; `left` is the number of gates still open. */
  decisionAnnouncement: (decision: "approved" | "rejected", title: string, left: number) => string;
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
  /** Decides the gate on screen by itself after `afterMs` (the self-playing demo of the recording). */
  autoDecide?: { afterMs: number; decision: "approved" | "rejected" };
}

const label = "text-[0.625rem] font-medium uppercase leading-3 tracking-[0.05em] text-white/50 light:text-black/60";
const heading = "block text-[0.625rem] font-medium uppercase leading-4 tracking-[0.05em] text-white/50 light:text-black/60";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const NONE: DecidedGate[] = [];
const mono = "[font-family:ui-monospace,SFMono-Regular,Menlo,monospace]";
const hidden = "absolute size-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]";
const collapse = "grid [transition:grid-template-rows_0.3s_var(--ease-grow),opacity_0.2s_ease]";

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
  beforeThis: "Before this",
  touches: "Touches",
  decisionAnnouncement: (decision, title, left) =>
    `${decision === "approved" ? "Approved" : "Rejected"}: ${title}.${left ? ` ${plural(left, "request", "requests")} left` : ""}`,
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
            "mt-2 overflow-hidden rounded-[8px] bg-white/4 text-[11.5px] leading-[18px] ring-inset-soft transition-[max-height] duration-300 ease-grow",
            mono,
            open ? "max-h-[26.25rem] overflow-y-auto" : "max-h-[128px]",
          )}
          tabIndex={0}
          role="group"
          aria-label={labels.diff(preview.file)}
        >
          {preview.file && <p className="px-[10px] pb-1.5 pt-[7px] text-[11px] leading-[13px] text-white/50 light:text-black/60">{preview.file}</p>}
          <pre className={cn("pb-1.5", mono)}>
            {preview.lines.map((l, i) => (
              <span
                key={i}
                className={cn(
                  "relative block whitespace-pre pl-[22px]",
                  l.type === "add" && "bg-[#7dcf9f]/10 text-[#5fc88a] light:text-[#145c35]",
                  l.type === "remove" && "bg-[#ff6b5f]/10 text-[#ff8a7a] light:text-[#c4320a]",
                  l.type === "context" && "text-white/90",
                )}
              >
                <span aria-hidden className="absolute left-2 select-none">
                  {l.type === "add" ? "+" : l.type === "remove" ? "−" : " "}
                </span>
                <span className={cn(hidden, "left-2 top-0")}>{l.type === "add" ? labels.added : l.type === "remove" ? labels.removed : ""}</span>
                {l.text}
              </span>
            ))}
          </pre>
        </div>
      ) : (
        <pre className="mt-2 whitespace-pre-wrap rounded-[8px] bg-white/4 px-2.5 py-2 font-sans text-[12px] leading-[18px] text-white/90 ring-inset-soft">
          {preview.paragraphs.join("\n\n")}
        </pre>
      )}
    </div>
  );
}

function Details({
  context,
  steps,
  touches,
  labels,
}: {
  context?: string;
  steps?: string[];
  touches?: string[];
  labels: ApprovalGatesLabels;
}) {
  return (
    <div className="space-y-2.5">
      {context && <p className="text-[12px] leading-[18px] text-white/50 light:text-black/60">{context}</p>}
      {steps && steps.length > 0 && (
        <div>
          <span className={heading}>{labels.beforeThis}</span>
          <ol tabIndex={0} aria-label={labels.stepsBefore} className="mt-1.5 space-y-0.5 rounded-[4px] text-[12px] text-white/62">
            {steps.map((step) => (
              <li key={step} className="flex h-[18px] items-center gap-2">
                <Check className="size-3 shrink-0 text-white/28" strokeWidth={2} aria-hidden />
                {step}
              </li>
            ))}
          </ol>
        </div>
      )}
      {touches && touches.length > 0 && (
        <div>
          <span className={heading}>{labels.touches}</span>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {touches.map((file) => (
              <li key={file} className={cn("inline-flex h-5 items-center rounded-[5px] bg-white/5 px-[10.5px] text-[11px] text-white/62", mono)}>
                {file}
              </li>
            ))}
          </ul>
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
  autoDecide,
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

  // A decided gate leaves the screen at once; the lists report the change once its exit animation ends.
  const open = leaving ? gates.filter((g) => g.id !== leaving.gate.id) : gates;
  const shownDecided: DecidedGate[] =
    leaving && !decided.some((d) => d.id === leaving.gate.id) ? [toDecided(leaving.gate, leaving.decision, t.justNow), ...decided] : decided;
  const position = Math.max(0, Math.min(index, open.length - 1));
  const current = open[position];
  const peekIndex = open.length > 1 ? (position + 1 < open.length ? position + 1 : position - 1) : -1;
  const peek = peekIndex >= 0 ? open[peekIndex] : undefined;
  const total = open.length + shownDecided.length;
  const heldSteps = open.reduce((n, g) => n + (g.holds?.length ?? 0), 0);
  const stoppedAt = stopped ?? (leaving?.decision === "rejected" ? leaving.gate.title : null);
  const runText = stoppedAt ? t.runStopped(stoppedAt) : open.length === 0 ? t.runIdle : t.runPaused(heldSteps, open.length);

  const decide = (gate: ApprovalGate, decision: "approved" | "rejected", withNote?: string, land = true) => {
    if (leaving) return;
    if (withNote !== undefined) onApproveWithChanges?.(gate, withNote);
    (decision === "approved" ? onApprove : onReject)?.(gate);
    const left = gates.filter((g) => g.id !== gate.id).length;
    setLeaving({ gate, decision });
    setFresh(land ? gate.id : null);
    setAskingId(null);
    setNote("");
    setAnnouncement(t.decisionAnnouncement(decision, gate.title, left));
    timer.current = setTimeout(() => {
      setGates((g) => g.filter((x) => x.id !== gate.id));
      setDecided((d) => (d.some((x) => x.id === gate.id) ? d : [toDecided(gate, decision, t.justNow), ...d]));
      if (decision === "rejected") setStopped(gate.title);
      setIndex((i) => Math.max(0, Math.min(i, left - 1)));
      setContext(false);
      setLeaving(null);
    }, 360);
  };

  const decideRef = useRef(decide);
  decideRef.current = decide;
  const currentRef = useRef(current);
  currentRef.current = current;
  useEffect(() => {
    if (!autoDecide) return;
    const handle = setTimeout(() => currentRef.current && decideRef.current(currentRef.current, autoDecide.decision, undefined, false), autoDecide.afterMs);
    return () => clearTimeout(handle);
  }, [autoDecide]);

  const go = (next: number) => {
    setIndex(next);
    setContext(false);
    setAskingId(null);
  };
  const pagerButton =
    "flex size-6 items-center justify-center rounded-[6px] text-white/50 transition-colors hover:bg-white/7 hover:text-white/90 disabled:pointer-events-none";
  const asking = !!current && askingId === current.id;
  const badge = "inline-flex h-5 shrink-0 items-center rounded-[5px] px-[7px] text-[11.5px] font-medium";
  const ghost = leaving?.gate;

  return (
    <section {...rest} aria-labelledby={`${id}-title`} className={cn("w-[35rem] max-w-full", className)}>
      <style href="ui-approval-gates-rise" precedence="default">
        {"@keyframes ui-approval-gates-rise{from{opacity:.6;transform:translateY(-11px) scale(.96)}}@keyframes ui-approval-gates-leave{to{opacity:0;transform:translateY(36px) scale(.96)}}@keyframes ui-approval-gates-li{from{opacity:0;transform:translateY(-10px) scale(.98)}}"}
      </style>

      <div className="rounded-xl bg-card ring-card">
        <header className="flex h-[2.375rem] items-center gap-2 border-b border-line pl-3 pr-[0.625rem]">
          <Inbox className="size-4 shrink-0 fill-white/27 text-white/50" strokeWidth={1.5} aria-hidden />
          <h3 id={`${id}-title`} className="shrink-0 text-[0.8125rem] font-medium text-white">{title}</h3>
          {subject && <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-white/50 light:text-black/60">{subject}</p>}
          <span
            className={cn(
              badge,
              "ml-auto gap-[5px]",
              stoppedAt ? "bg-[#ff3523]/17 text-[#ff8a7a] light:text-[#c4320a]" : open.length ? "bg-[#fb6a00]/14 text-[#ffb35c] light:text-[#9a5200]" : "bg-[#7dcf9f]/14 text-[#5fc88a] light:text-[#145c35]",
            )}
          >
            {!stoppedAt && <span className={cn("size-1.5 rounded-[50%] bg-current", open.length > 0 && "animate-pulse")} aria-hidden />}
            {stoppedAt ? t.stopped : open.length ? t.waitingOnYou : t.allClear}
          </span>
        </header>
        <dl className="flex h-[57px] items-stretch px-3 py-3" aria-live="polite">
          <div className="w-[7.5rem]">
            <dt className={label}>{t.waitingOnYou}</dt>
            <dd className="mt-[5px] text-[0.8125rem] font-medium tabular-nums leading-4 text-white/90">{open.length}</dd>
          </div>
          <div className="w-[6.125rem] border-l border-line pl-3">
            <dt className={label}>{t.decided}</dt>
            <dd className="mt-[5px] text-[0.8125rem] font-medium tabular-nums leading-4 text-white/90">
              {shownDecided.length}/{total}
            </dd>
          </div>
          <div className="min-w-0 flex-1 border-l border-line pl-3">
            <dt className={label}>{t.run}</dt>
            <dd className="mt-[5px] truncate text-[0.8125rem] font-medium tabular-nums leading-4 text-white/90">{runText}</dd>
          </div>
        </dl>
      </div>

      <div role="group" aria-label={t.requestsWaiting(open.length, position + 1)} className="relative mt-3.5 pt-[22px]">
        {peek && (
          <button
            type="button"
            disabled={!!leaving}
            onClick={() => go(peekIndex)}
            className="absolute inset-x-3.5 top-[11px] flex h-[321px] flex-col rounded-[13.5px] bg-card px-[15px] text-left opacity-[0.78] ring-card"
          >
            <span className="block truncate pt-[9.5px] text-[0px] leading-[1px] text-white/62">{peek.title}</span>
          </button>
        )}
        {current ? (
          <section
            key={current.id}
            aria-label={t.waitingForYou(current.title)}
            className="relative flex min-h-[21.125rem] animate-[ui-approval-gates-rise_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both] flex-col rounded-[14px] bg-card px-4 pb-[14px] pt-[14px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.07),0_1px_2px_0_rgb(0_0_0/0.05),0_10px_28px_-12px_rgb(0_0_0/0.16)]"
          >
            <div className="flex h-5 items-center gap-2">
              {current.agentIcon && (
                <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-card text-[9px] font-semibold leading-none text-white/62 ring-card [&_svg]:size-3">
                  {current.agentIcon}
                </span>
              )}
              <p className="min-w-0 flex-1 truncate text-[12px] leading-[15px] text-white/50 light:text-black/60">
                <span className="text-white/62">{current.agentName}</span> · {current.kind} · {current.time}
              </p>
              {current.blocking && (
                <span className={cn(badge, "gap-1 bg-[#fb6a00]/14 text-[#ffb35c] light:text-[#9a5200]")}>
                  <Lock className="size-[11px]" strokeWidth={2} aria-hidden />
                  {t.blocking}
                </span>
              )}
            </div>
            <div className="mt-[11px]">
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
            {(current.context || current.preview || current.steps?.length || current.touches?.length) && (
              <div className="mt-[11px]">
                <div className="flex h-4 items-center">
                  <button
                    type="button"
                    aria-expanded={context}
                    aria-controls={`${id}-context`}
                    onClick={() => setContext((c) => !c)}
                    className="-ml-1.5 inline-flex h-[22px] items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-white/62 transition-colors hover:bg-white/7 hover:text-white/90"
                  >
                    {context ? t.lessContext : t.fullContext}
                    <span aria-hidden className={cn("block text-white/50 light:text-black/60 transition-transform duration-[240ms] ease-grow", context && "[transform:rotate(180deg)]")}>
                      <ChevronDown className="size-3" strokeWidth={1.75} />
                    </span>
                  </button>
                </div>
                <div id={`${id}-context`} className={cn(collapse, context ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                  <div className="min-h-0 overflow-hidden" inert={!context}>
                    <div className="pb-2.5">
                      <Details context={current.context} steps={current.steps} touches={current.touches} labels={t} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-auto flex items-center gap-1.5 pt-2.5">
              {asking ? (
                <>
                  <span key="gap" className="flex-1" />
                  <button
                    key="cancel"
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
                    key="approve-with-changes"
                    type="button"
                    disabled={!!leaving || note.trim() === ""}
                    onClick={() => decide(current, "approved", note.trim())}
                    className="inline-flex h-[30px] items-center rounded-[7px] bg-white/92 px-3 text-[0.8125rem] font-medium text-[#141416] light:bg-[#1f1f1f] light:text-[#fcfcfc] hover:opacity-[0.88] disabled:pointer-events-none disabled:opacity-40"
                  >
                    {t.approveWithChanges}
                  </button>
                </>
              ) : (
                <>
                  <button
                    key="secondary"
                    type="button"
                    disabled={!!leaving}
                    onClick={() => {
                      onSecondary?.(current);
                      setAskingId(current.id);
                    }}
                    className="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] px-1.5 text-[0.8125rem] font-medium text-white/62 transition-colors hover:bg-white/7 hover:text-white/90 disabled:pointer-events-none"
                  >
                    <Pencil className="size-3.5 text-white/50" strokeWidth={1.5} aria-hidden />
                    {current.secondaryLabel ?? t.askForChanges}
                  </button>
                  <span key="gap" className="flex-1" />
                  <button
                    key="reject"
                    type="button"
                    disabled={!!leaving}
                    onClick={() => decide(current, "rejected")}
                    className="inline-flex h-[30px] items-center rounded-[7px] bg-card px-3 text-[0.8125rem] font-medium text-white/90 ring-card transition-colors hover:bg-white/4 disabled:pointer-events-none"
                  >
                    {t.reject}
                  </button>
                  <button
                    key="approve"
                    type="button"
                    disabled={!!leaving}
                    onClick={() => decide(current, "approved")}
                    className="inline-flex h-[30px] items-center rounded-[7px] bg-white/92 px-3 text-[0.8125rem] font-medium text-[#141416] light:bg-[#1f1f1f] light:text-[#fcfcfc] transition-opacity hover:opacity-[0.88] disabled:pointer-events-none"
                  >
                    {t.approve}
                  </button>
                </>
              )}
            </div>
          </section>
        ) : (
          <div className="flex min-h-[7.5rem] animate-fade-in flex-col items-center justify-center rounded-[0.875rem] border border-dashed border-line-strong text-[0.8125rem] text-white/50 light:text-black/60">
            <Check className="mb-2 size-4 text-[#5fc88a] light:text-[#145c35]" strokeWidth={2} aria-hidden />
            {t.nothingWaiting}
          </div>
        )}
        {ghost && (
          <div
            key={ghost.id}
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-[22px] z-10 rounded-[14px] bg-card px-4 pb-4 pt-[14px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.07),0_1px_2px_0_rgb(0_0_0/0.05),0_10px_28px_-12px_rgb(0_0_0/0.16)] animate-[ui-approval-gates-leave_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both]"
          >
            <div className="flex h-5 items-center gap-2">
              {ghost.agentIcon && (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-card text-[9px] font-semibold leading-none text-white/62 ring-card [&_svg]:size-3">
                  {ghost.agentIcon}
                </span>
              )}
              <p className="min-w-0 flex-1 truncate text-[12px] leading-[15px] text-white/50 light:text-black/60">
                <span className="text-white/62">{ghost.agentName}</span> · {ghost.kind} · {ghost.time}
              </p>
            </div>
            <p className="mt-[11px] text-[0.9375rem] font-medium leading-[19px] text-white">{ghost.title}</p>
          </div>
        )}
      </div>

      {(current || ghost) && (
        <div className="mt-[11px] flex h-6 items-center gap-3 pl-0.5">
          {gates.length > 1 && (
            <nav aria-label={t.pendingGates} className="order-last ml-auto shrink-0">
              <div className={cn("flex items-center text-[12px] tabular-nums text-white/50 light:text-black/60 transition-opacity duration-200", open.length < 2 && "opacity-0")}>
                <button type="button" aria-label={t.previousGate} disabled={!!leaving} onClick={() => go((position - 1 + open.length) % open.length)} className={pagerButton}>
                  <ChevronLeft className="size-3" strokeWidth={1.75} />
                </button>
                <span aria-live="polite" className="px-[7px]">
                  {t.pageOf(Math.min(index, gates.length - 1) + 1, gates.length)}
                </span>
                <button type="button" aria-label={t.nextGate} disabled={!!leaving} onClick={() => go((position + 1) % open.length)} className={pagerButton}>
                  <ChevronRight className="size-3" strokeWidth={1.75} />
                </button>
              </div>
            </nav>
          )}
          {current?.holds && current.holds.length > 0 && (
            <p key={current.id} className="flex min-w-0 flex-1 animate-[ui-fade_0.3s_ease_both] items-center gap-1.5 text-[12px] leading-4">
              <Lock className="size-[11px] shrink-0 text-[#ffb35c] light:text-[#9a5200]" strokeWidth={2} aria-hidden />
              <span className="truncate text-[#ffb35c] light:text-[#9a5200]">
                {`${t.holds(current.holds.length)} `}
                <span className="text-white/50 light:text-black/60">{current.holds.join(", ")}</span>
              </span>
            </p>
          )}
        </div>
      )}

      {shownDecided.length > 0 && (
        <div className="mt-[9px]">
          <p className={label}>{t.decided}</p>
          <ul className="mt-2 space-y-1">
            {shownDecided.map((d) => {
              const open = openRow === d.id;
              const hasDetails = !!(d.steps?.length || d.touches?.length);
              return (
                <li
                  key={d.id}
                  className={cn("rounded-[9px] bg-card ring-card", d.id === fresh && "animate-[ui-approval-gates-li_0.42s_cubic-bezier(0.32,0.72,0.24,1)_0.12s_both]")}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`${id}-${d.id}`}
                    onClick={() => setOpenRow(open ? null : d.id)}
                    className="flex h-8 w-full items-center gap-2 rounded-[9px] px-[9px] text-left text-[0.75rem] transition-colors hover:bg-white/4"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-3.5 shrink-0 items-center justify-center rounded-[50%]",
                        d.decision === "approved" ? "bg-white/7 text-white/50" : "bg-[#ff3523]/17 text-[#ff8a7a] light:text-[#c4320a]",
                      )}
                    >
                      {d.decision === "approved" ? <Check className="size-2.5" strokeWidth={2.5} /> : <X className="size-2.5" strokeWidth={2.5} />}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium text-white/90">{d.title}</span>
                    <span className="shrink-0 text-[11.5px] text-white/50 light:text-black/60">{d.agentName}</span>
                    {d.decision === "approved" ? (
                      <span className="shrink-0 text-[11.5px] text-white/62">
                        {t.approved}
                        <span className="text-white/50 light:text-black/60"> · {d.time}</span>
                      </span>
                    ) : (
                      <span className="shrink-0 text-[11.5px] text-white/62">
                        <span className="rounded-[5px] bg-[#ff3523]/17 px-1.5 py-0.5 text-[11px] font-medium text-[#ff8a7a] light:text-[#c4320a]">{t.stoppedRun}</span>
                        <span className="text-white/50 light:text-black/60"> · {d.time}</span>
                      </span>
                    )}
                    <span aria-hidden className={cn("shrink-0 text-white/50 light:text-black/60 transition-transform duration-[240ms] ease-grow", open && "[transform:rotate(180deg)]")}>
                      <ChevronDown className="size-3" strokeWidth={1.75} />
                    </span>
                  </button>
                  <div id={`${id}-${d.id}`} className={cn(collapse, open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                    <div className="min-h-0 overflow-hidden" inert={!open}>
                      <div className="pb-2 pl-[31px] pr-2.5 pt-1">
                        {(d.detail || !hasDetails) && (
                          <p className="py-1 text-[0.78125rem] leading-[1.125rem] text-white/50 light:text-black/60">{d.detail ?? t.decidedDetail(d.decision, d.time)}</p>
                        )}
                        <Details steps={d.steps} touches={d.touches} labels={t} />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <span role="status" className="sr-only text-[13px] text-white/62">{announcement}</span>
    </section>
  );
}

function toDecided(gate: ApprovalGate, decision: "approved" | "rejected", time: string): DecidedGate {
  return { id: gate.id, title: gate.title, agentName: gate.agentName, decision, time, steps: gate.steps, touches: gate.touches };
}
