import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Inbox, Lock, Pencil, X } from "lucide-react";
import { cn } from "@/lib/cn";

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

export interface ApprovalGatesProps {
  /** Panel title. */
  title?: string;
  /** Run the gates belong to. */
  subject?: string;
  /** Gates waiting on the user when the panel mounts, most urgent first. */
  gates: ApprovalGate[];
  /** Gates decided before the panel mounted, newest first. */
  decided?: DecidedGate[];
  /** Gates that arrive later (e.g. pushed by a running agent). */
  incoming?: { afterMs: number; gate: ApprovalGate }[];
  /** Called when a gate is approved. */
  onApprove?: (gate: ApprovalGate) => void;
  /** Called when a gate is rejected. */
  onReject?: (gate: ApprovalGate) => void;
  /** Called from the secondary action. */
  onSecondary?: (gate: ApprovalGate) => void;
  className?: string;
}

const label = "text-[10px] font-medium uppercase tracking-[0.05em] text-[#909092]";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Preview({ preview, open }: { preview: GatePreview; open: boolean }) {
  return (
    <div>
      <p className={cn(label, "leading-[14px]")}>{preview.label ?? (preview.type === "diff" ? "Changes" : "Message")}</p>
      {preview.type === "diff" ? (
        <div
          className={cn(
            "mt-[7px] overflow-hidden rounded-md border border-line bg-[#242426] font-mono text-[11.5px] leading-[18px] transition-[max-height] duration-300 ease-out-quint",
            open ? "max-h-[420px] overflow-y-auto" : "max-h-[127px]",
          )}
          tabIndex={0}
          role="group"
          aria-label={preview.file ? `Diff of ${preview.file}` : "Diff"}
        >
          {preview.file && <p className="px-[10px] pb-[3px] pt-[5px] text-[11px] text-[#8f8f91]">{preview.file}</p>}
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
                <span aria-hidden className="w-[22px] shrink-0 select-none pl-2">
                  {l.type === "add" ? "+" : l.type === "remove" ? "−" : " "}
                </span>
                <span className="sr-only">{l.type === "add" ? "added: " : l.type === "remove" ? "removed: " : ""}</span>
                {l.text}
              </span>
            ))}
          </pre>
        </div>
      ) : (
        <div className="mt-[5px] space-y-[12px] rounded-md border border-line bg-[#242426] px-2 py-[7px] text-[11.5px] leading-[15px] text-[#dedee0]">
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
  gates: initialGates,
  decided: initialDecided = [],
  incoming,
  onApprove,
  onReject,
  onSecondary,
  className,
}: ApprovalGatesProps) {
  const id = useId();
  const [gates, setGates] = useState(initialGates);
  const [decided, setDecided] = useState(initialDecided);
  const [index, setIndex] = useState(0);
  const [context, setContext] = useState(false);
  const [leaving, setLeaving] = useState<{ gate: ApprovalGate; decision: "approved" | "rejected" } | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setGates(initialGates);
    setDecided(initialDecided);
    setIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialGates]);

  useEffect(() => {
    if (!incoming?.length) return;
    const timers = incoming.map((n) =>
      setTimeout(() => setGates((g) => (g.some((x) => x.id === n.gate.id) ? g : [...g, n.gate])), n.afterMs),
    );
    return () => timers.forEach(clearTimeout);
  }, [incoming]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const current = gates[Math.min(index, gates.length - 1)];
  const total = gates.length + decided.length;
  const heldSteps = gates.reduce((n, g) => n + (g.holds?.length ?? 0), 0);
  const runText =
    gates.length === 0
      ? "Running – no gates open"
      : `Paused – ${plural(heldSteps, "step waits", "steps wait")} on ${plural(gates.length, "gate", "gates")}`;

  const decide = (gate: ApprovalGate, decision: "approved" | "rejected") => {
    if (leaving) return;
    (decision === "approved" ? onApprove : onReject)?.(gate);
    setLeaving({ gate, decision });
    timer.current = setTimeout(() => {
      setGates((g) => g.filter((x) => x.id !== gate.id));
      setDecided((d) => [{ id: gate.id, title: gate.title, agentName: gate.agentName, decision, time: "just now" }, ...d]);
      setIndex((i) => Math.max(0, Math.min(i, gates.length - 2)));
      setContext(false);
      setLeaving(null);
    }, 420);
  };

  const pagerButton =
    "flex size-6 items-center justify-center rounded-sm text-[#8a8a8c] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40";
  const isLeaving = current && leaving?.gate.id === current.id;

  return (
    <section aria-labelledby={`${id}-title`} className={cn("w-[560px] max-w-full", className)}>
      <style>{"@keyframes approval-gates-out{to{opacity:0;transform:translateY(-10px) scale(.98)}}"}</style>

      <div className="rounded-xl border border-line bg-[#1c1c1e] shadow-card">
        <header className="flex h-[38px] items-center gap-2 border-b border-line pl-[13px] pr-[10px]">
          <Inbox className="size-[15px] shrink-0 fill-[#8a8a8c]/60 text-[#8a8a8c]" strokeWidth={1.5} aria-hidden />
          <h3 id={`${id}-title`} className="ml-[1px] shrink-0 text-[13px] font-medium text-fg">{title}</h3>
          {subject && <p className="min-w-0 flex-1 truncate text-[13px] text-[#8d8d8f]">{subject}</p>}
          <span
            className={cn(
              "ml-auto inline-flex h-5 shrink-0 items-center gap-[6px] rounded-[5px] px-[7px] text-[12px] font-medium",
              gates.length ? "bg-[#3a2719] text-[#ffb567]" : "bg-[#1f3329] text-[#74c696]",
            )}
          >
            <span className="size-[5px] rounded-full bg-current" aria-hidden />
            {gates.length ? "Waiting on you" : "All clear"}
          </span>
        </header>
        <dl className="flex h-[56px] items-stretch px-3 py-[9px]" aria-live="polite">
          <div className="w-[120px]">
            <dt className={label}>Waiting on you</dt>
            <dd className="mt-px text-[13px] font-medium tabular-nums leading-[18px] text-fg">{gates.length}</dd>
          </div>
          <div className="w-[98px] border-l border-line pl-3">
            <dt className={label}>Decided</dt>
            <dd className="mt-px text-[13px] font-medium tabular-nums leading-[18px] text-fg">
              {decided.length}/{total}
            </dd>
          </div>
          <div className="min-w-0 flex-1 border-l border-line pl-3">
            <dt className={label}>Run</dt>
            <dd className="mt-px truncate text-[13px] font-medium leading-[18px] text-fg">{runText}</dd>
          </div>
        </dl>
      </div>

      <div className="relative mt-[36px]">
        {gates.length > 1 && (
          <span aria-hidden className="absolute inset-x-[14px] -top-[11px] h-6 rounded-t-xl border border-b-0 border-line bg-[#1b1b1d]" />
        )}
        {current ? (
          <article
            key={current.id}
            aria-labelledby={`${id}-gate`}
            className="relative flex min-h-[338px] animate-slide-up flex-col rounded-[14px] border border-line bg-[#1c1c1e] px-4 pb-[14px] pt-[13px] shadow-card"
            style={isLeaving ? { animation: "approval-gates-out 0.3s 0.12s ease-in both" } : undefined}
          >
            <div className="flex h-[22px] items-center gap-2">
              {current.agentIcon && (
                <span aria-hidden className="flex size-5 shrink-0 items-center justify-center rounded-[5px] border border-line text-[11px] [&_svg]:size-[11px]">
                  {current.agentIcon}
                </span>
              )}
              <p className="min-w-0 flex-1 truncate text-[12px] text-[#8d8d8f]">
                <span className="text-[#b0b0b2]">{current.agentName}</span> · {current.kind} · {current.time}
              </p>
              {isLeaving ? (
                <span
                  className={cn(
                    "inline-flex h-[19px] shrink-0 animate-pop-in items-center rounded-[5px] px-[7px] text-[12px] font-medium",
                    leaving!.decision === "approved" ? "bg-[#1f3329] text-[#74c696]" : "bg-[#3d2a26] text-[#ff8f81]",
                  )}
                >
                  {leaving!.decision === "approved" ? "Approved" : "Rejected"}
                </span>
              ) : (
                current.blocking && (
                  <span className="inline-flex h-[19px] shrink-0 items-center gap-[5px] rounded-[5px] bg-[#3b281a] px-[7px] text-[12px] font-medium text-[#ffba75]">
                    <Lock className="size-[10px]" strokeWidth={2} aria-hidden />
                    Blocking
                  </span>
                )
              )}
            </div>
            <h4 id={`${id}-gate`} className="mt-[10px] text-[15px] font-medium leading-[22px] text-fg">{current.title}</h4>
            {current.description && <p className="mt-[8px] text-[12.5px] leading-5 text-[#b6b6b8]">{current.description}</p>}
            {current.preview && (
              <div className="mt-[8px]">
                <Preview preview={current.preview} open={context} />
              </div>
            )}
            {(current.context || current.preview) && (
              <div className="mt-[9px]">
                <button
                  type="button"
                  aria-expanded={context}
                  onClick={() => setContext((c) => !c)}
                  className="inline-flex h-5 items-center gap-[7px] rounded-sm text-[12px] text-[#b3b3b5] transition-colors duration-150 ease-out-quint hover:text-fg"
                >
                  Full context
                  <ChevronDown className={cn("size-[11px] text-[#77777b] transition-transform duration-200 ease-out-quint", context && "rotate-180")} strokeWidth={1.75} />
                </button>
                {context && current.context && (
                  <p className="mt-[6px] animate-fade-in text-[12.5px] leading-[18px] text-[#8d8d8f]">{current.context}</p>
                )}
              </div>
            )}

            <div className="mt-auto flex items-center gap-[6px] pt-[11px]">
              <button
                type="button"
                disabled={!!leaving}
                onClick={() => onSecondary?.(current)}
                className="inline-flex h-[30px] items-center gap-[7px] rounded-md px-[6px] text-[13px] text-[#b1b1b3] transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-45"
              >
                <Pencil className="size-[13px]" strokeWidth={1.5} aria-hidden />
                {current.secondaryLabel ?? "Ask for changes"}
              </button>
              <span className="flex-1" />
              <button
                type="button"
                disabled={!!leaving}
                onClick={() => decide(current, "rejected")}
                className="inline-flex h-[30px] items-center rounded-md border border-line bg-[#1c1c1e] px-3 text-[13px] font-medium text-fg shadow-button transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={!!leaving}
                onClick={() => decide(current, "approved")}
                className="inline-flex h-[30px] items-center rounded-md bg-[#e5e5e7] px-3 text-[13px] font-medium text-solid-fg shadow-button transition-[background-color,transform,opacity] duration-150 ease-out-quint hover:bg-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60"
              >
                Approve
              </button>
            </div>
          </article>
        ) : (
          <div className="flex min-h-[120px] animate-fade-in flex-col items-center justify-center rounded-[14px] border border-dashed border-line-strong text-[13px] text-[#8d8d8f]">
            <Check className="mb-2 size-4 text-[#74c696]" strokeWidth={2} aria-hidden />
            Nothing is waiting on you
          </div>
        )}
      </div>

      {current && (
        <div className="mt-[10px] flex h-6 items-center gap-2 pl-[3px]">
          {current.holds && current.holds.length > 0 && (
            <p key={current.id} className="flex min-w-0 animate-fade-in items-center gap-[6px] text-[12.5px] text-[#8a8a8c]">
              <Lock className="size-[11px] shrink-0 text-[#f3b876]" strokeWidth={2} aria-hidden />
              <span className="truncate">
                <span className="font-medium text-[#f3b876]">Holds {plural(current.holds.length, "step", "steps")}:</span>{" "}
                {current.holds.join(", ")}
              </span>
            </p>
          )}
          {gates.length > 1 && (
            <nav aria-label="Pending gates" className="ml-auto flex shrink-0 animate-fade-in items-center gap-1 text-[12.5px] tabular-nums text-[#8a8a8c]">
              <button type="button" aria-label="Previous gate" disabled={index === 0 || !!leaving} onClick={() => { setIndex((i) => i - 1); setContext(false); }} className={pagerButton}>
                <ChevronLeft className="size-[13px]" strokeWidth={1.75} />
              </button>
              <span aria-live="polite" className="px-[6px]">
                {Math.min(index, gates.length - 1) + 1} of {gates.length}
              </span>
              <button type="button" aria-label="Next gate" disabled={index >= gates.length - 1 || !!leaving} onClick={() => { setIndex((i) => i + 1); setContext(false); }} className={pagerButton}>
                <ChevronRight className="size-[13px]" strokeWidth={1.75} />
              </button>
            </nav>
          )}
        </div>
      )}

      {decided.length > 0 && (
        <div className="mt-[5px]">
          <p className={label}>Decided</p>
          <ul className="mt-[4px] space-y-1">
            {decided.map((d) => {
              const open = openRow === d.id;
              return (
                <li key={d.id} className="animate-slide-up rounded-lg border border-line bg-[#18181a]">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenRow(open ? null : d.id)}
                    className="flex h-[31px] w-full items-center gap-2 pl-[9px] pr-[10px] text-left text-[12px] transition-colors duration-150 ease-out-quint hover:bg-[#1d1d1f]"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-[14px] shrink-0 items-center justify-center rounded-full",
                        d.decision === "approved" ? "bg-[#2c2c2e] text-[#b5b5b7]" : "bg-[#3d2a26] text-[#ff8f81]",
                      )}
                    >
                      {d.decision === "approved" ? <Check className="size-[9px]" strokeWidth={2.5} /> : <X className="size-[9px]" strokeWidth={2.5} />}
                    </span>
                    <span className="ml-[2px] min-w-0 flex-1 truncate font-medium text-fg">{d.title}</span>
                    <span className="shrink-0 text-[11.5px] text-[#8b8b8d]">{d.agentName}</span>
                    <span className="ml-[2px] shrink-0 text-[11.5px] text-[#b5b5b7]">
                      {d.decision === "approved" ? "Approved" : "Rejected"}
                      <span className="text-[#6f6f75]"> · {d.time}</span>
                    </span>
                    <ChevronDown className={cn("ml-[2px] size-[11px] shrink-0 text-[#6f6f75] transition-transform duration-200 ease-out-quint", open && "rotate-180")} strokeWidth={1.75} aria-hidden />
                  </button>
                  {open && (
                    <p className="animate-fade-in border-t border-line px-[10px] py-2 text-[12.5px] leading-[18px] text-[#8d8d8f]">
                      {d.detail ?? `${d.decision === "approved" ? "Approved" : "Rejected"} by you ${d.time}.`}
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
