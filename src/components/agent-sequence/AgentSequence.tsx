import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useControllableState } from "@/lib/use-controllable-state";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface SequenceParticipant {
  id: string;
  name: string;
  /** Custom icon. Ignored when `pixels` is set. */
  icon?: ReactNode;
  /** Cells (column, row) of a 3×3 pixel grid drawn in the participant's colour; the pixels pulse while it is working. */
  pixels?: [number, number][];
  /** Cells lit while it is working, in place of `pixels`. Default: `pixels`. */
  workingPixels?: [number, number][];
  /** Accent used for this participant's messages and activation bar. Omit for neutral grey. */
  color?: string;
  /** Accent in the light theme. Default: `color`. */
  lightColor?: string;
  /** Who this is; picks the badge and the numbers in its detail card. Default `"agent"`. */
  kind?: "person" | "agent" | "tool";
  /** Model badge in the detail card, e.g. "Claude Opus". */
  model?: string;
  /** One or two lines in the detail card. */
  description?: string;
}

export type SequenceSelection = { type: "participant" | "message"; id: string };

export interface SequenceMessage {
  id: string;
  /** Sender participant id. */
  from: string;
  /** Receiver participant id. Same as `from` for a note-to-self. */
  to: string;
  label: string;
  /** Clock label in the gutter, e.g. "0:03". */
  time?: string;
  /** Returns are dashed and close the sender's activation. */
  kind?: "call" | "return";
  /** Consecutive messages with the same frame label are boxed together (e.g. "par", "retry"). */
  frame?: string;
  /** Seconds after mount at which this message appears while auto-playing. Defaults to the previous one plus `interval`. */
  at?: number;
}

export interface AgentSequenceLabels {
  /** Count of participants working, e.g. "2 working". */
  working: (count: number) => string;
  /** Count of messages shown, e.g. "3 messages". */
  messages: (count: number) => string;
  /** Accessible name of a message row. */
  message: (from: string, to: string, label: string, time?: string) => string;
  close: string;
  person: string;
  agent: string;
  tool: string;
  statusWorking: string;
  statusIdle: string;
  sent: string;
  received: string;
  tasks: string;
  busy: string;
  calls: string;
  call: string;
  returned: string;
  /** "Sent 0:00" */
  sentAt: (time: string) => string;
  waiting: string;
  /** Seconds of work, e.g. "3s". */
  seconds: (n: number) => string;
}

export interface AgentSequenceProps {
  title: string;
  participants: SequenceParticipant[];
  messages: SequenceMessage[];
  /** Reveal messages one by one. */
  autoPlay?: boolean;
  /** Messages visible when not auto-playing (defaults to all). */
  visibleCount?: number;
  /** Seconds before the first message. */
  startDelay?: number;
  /** Seconds between messages without their own `at`. */
  interval?: number;
  /** Copy for the empty state. */
  emptyLabel?: string;
  /** Translatable copy. */
  labels?: Partial<AgentSequenceLabels>;
  /** Open detail card: a participant or a message. */
  selected?: SequenceSelection | null;
  defaultSelected?: SequenceSelection | null;
  onSelectedChange?: (selected: SequenceSelection | null) => void;
  onMessageSelect?: (message: SequenceMessage) => void;
  onParticipantSelect?: (participant: SequenceParticipant) => void;
  className?: string;
}

const defaultLabels: AgentSequenceLabels = {
  working: (n) => `${n} working`,
  messages: (n) => `${n} ${n === 1 ? "message" : "messages"}`,
  message: (from, to, label, time) => `${from} to ${to}: ${label}${time ? `, ${time}` : ""}`,
  close: "Close",
  person: "Person",
  agent: "Agent",
  tool: "Tool",
  statusWorking: "Working",
  statusIdle: "Idle",
  sent: "Sent",
  received: "Received",
  tasks: "Tasks",
  busy: "Busy",
  calls: "Calls",
  call: "Call",
  returned: "Return",
  sentAt: (time) => `Sent ${time}`,
  waiting: "Waiting for the reply",
  seconds: (n) => `${n}s`,
};

const seconds = (t?: string) => {
  const m = t?.match(/^(\d+):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

const GUTTER = 100;
const LANE = 120;
const NEUTRAL = "#8a8a90";
const FULL: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));

const mix = (c: string, pct: number, into = "transparent") => `color-mix(in srgb, ${c} ${pct}%, ${into})`;
const ink = (pct: number) => mix("var(--color-white)", pct);
const K = "var(--seq-k)";
const ACCENT = "[--seq-k:var(--seq-c)] light:[--seq-k:var(--seq-cl)]";
const accent = (c?: string, light?: string) => (c ? ({ "--seq-c": c, "--seq-cl": light ?? c }) as CSSProperties : undefined);


function Pixels({ cells, workingCells, color, lightColor, active, size = 12 }: { cells: [number, number][]; workingCells?: [number, number][]; color?: string; lightColor?: string; active: boolean; size?: number }) {
  const lit = active && workingCells ? workingCells : cells;
  return (
    <span aria-hidden className={cn("grid grid-cols-3 gap-[1.5px]", ACCENT)} style={{ width: size, height: size, ...accent(color, lightColor) }}>
      {FULL.map(([cx, cy]) => {
        const on = lit.some(([x, y]) => x === cx && y === cy);
        return (
          <i
            key={`${cx}${cy}`}
            className={cn("size-[3px] rounded-[1px]", !on ? "opacity-0" : active && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
            style={{ background: color ? mix(K, 85) : ink(90), animationDelay: on && active ? `${(cx + cy) * 0.12}s` : undefined }}
          />
        );
      })}
    </span>
  );
}

const Badge = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn("h-[18px] rounded-[5px] bg-white/5 px-1.5 text-[11px] leading-[18px] text-fg-soft", className)}>{children}</span>
);

/** Sequence diagram of a multi-agent run: who asked whom for what, in order, with parallel work boxed in frames. */
export function AgentSequence({
  title,
  participants,
  messages,
  autoPlay = true,
  visibleCount,
  startDelay = 0.6,
  interval = 0.75,
  emptyLabel = "No messages yet",
  labels: labelOverrides,
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
  onMessageSelect,
  onParticipantSelect,
  className,
}: AgentSequenceProps) {
  const labels = { ...defaultLabels, ...labelOverrides };
  const [selected, setSelected] = useControllableState<SequenceSelection | null>({ value: selectedProp, defaultValue: defaultSelected, onChange: onSelectedChange });
  const [played, setPlayed] = useState(0);
  const playedRef = useRef(0);
  const plan = messages.map((m) => m.at ?? "").join("|") + messages.length;
  useEffect(() => {
    if (!autoPlay) return;
    const at = (i: number): number => messages[i].at ?? (i === 0 ? startDelay : at(i - 1) + interval);
    const from = playedRef.current;
    const base = from ? at(from - 1) : 0;
    const timers = messages.slice(from).map((_, k) =>
      window.setTimeout(() => {
        playedRef.current = from + k + 1;
        setPlayed(from + k + 1);
      }, Math.max(0, at(from + k) - base) * 1000),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, plan, startDelay, interval]);

  const count = Math.min(messages.length, autoPlay ? played : (visibleCount ?? messages.length));

  const lane = new Map(participants.map((p, i) => [p.id, GUTTER + i * LANE]));
  const person = new Map(participants.map((p) => [p.id, p]));
  const width = GUTTER + (participants.length - 1) * LANE + 60;
  const fit = useFitScale<HTMLDivElement>(width);

  // Vertical layout, relative to the participant row.
  let y = 60.5;
  const ys = messages.map((m, i) => {
    const prev = messages[i - 1];
    if (i > 0) y += m.from === m.to ? 29.5 : 36;
    if (m.frame && prev?.frame !== m.frame) y += 36.5;
    if (!m.frame && prev?.frame) y += 14;
    return y;
  });
  const frames: { label: string; a: number; b: number }[] = [];
  messages.forEach((m, i) => {
    if (!m.frame) return;
    const f = frames[frames.length - 1];
    if (f && f.label === m.frame && f.b === i - 1) f.b = i;
    else frames.push({ label: m.frame, a: i, b: i });
  });

  // Activation bars: opened by an incoming call, closed when the participant returns.
  const bars: { id: string; from: number; to: number | null }[] = [];
  messages.slice(0, count).forEach((m, i) => {
    if (m.kind === "return") {
      const open = [...bars].reverse().find((b) => b.id === m.from && b.to === null);
      if (open) open.to = i;
    } else if (m.from !== m.to && !bars.some((b) => b.id === m.to && b.to === null)) bars.push({ id: m.to, from: i, to: null });
  });
  const working = new Set(bars.filter((b) => b.to === null).map((b) => b.id));
  const lastY = count ? ys[count - 1] : 60.5;
  const bottom = lastY + 31.5;
  const height = (messages.length ? ys[ys.length - 1] : 60.5) + 40;
  const barSpan = (b: (typeof bars)[number]) => [ys[b.from] + 0.5, b.to !== null ? ys[b.to] : lastY + 24] as const;
  const now = seconds(messages[count - 1]?.time);
  const nameOf = (id: string) => person.get(id)?.name ?? id;

  const stats = (p: SequenceParticipant) => {
    const sent = messages.slice(0, count).filter((m) => m.from === p.id && m.to !== p.id).length;
    const got = messages.slice(0, count).filter((m) => m.to === p.id && m.from !== p.id);
    const mine = bars.filter((b) => b.id === p.id);
    const busy = mine.reduce((sum, b) => {
      const a = seconds(messages[b.from].time);
      const z = b.to !== null ? seconds(messages[b.to].time) : now;
      return sum + (a !== null && z !== null ? Math.max(0, z - a) : 0);
    }, 0);
    const kind = p.kind ?? "agent";
    const rows: [string, string | number][] = [
      [labels.sent, sent],
      [labels.received, got.length],
    ];
    if (kind === "agent") {
      rows.push([labels.tasks, mine.length]);
      if (mine.length) rows.push([labels.busy, labels.seconds(busy)]);
    }
    if (kind === "tool") rows.push([labels.calls, got.filter((m) => m.kind !== "return").length]);
    return rows;
  };

  const select = (next: SequenceSelection) => setSelected(selected?.type === next.type && selected.id === next.id ? null : next);
  const chosen = selected && (selected.type === "participant" ? person.get(selected.id) : messages.slice(0, count).find((m) => m.id === selected.id));
  const cardLeft = (x: number) => Math.max(0, Math.min(width - 248, x - 124));

  return (
    <section
      aria-label={title}
      className={cn(
        "max-w-full [--seq-hi:#fff] [--seq-pill-hover:#3d3d40] [--seq-pill:#333335] [--seq-ret-hover:#323235] [--seq-ret:#29292c] light:[--seq-hi:#000] light:[--seq-pill-hover:#dcdcdc] light:[--seq-pill:#e6e6e6] light:[--seq-ret-hover:#e6e6e6] light:[--seq-ret:#efefef]",
        className,
      )} style={{ width: 760 }} onKeyDown={(e) => e.key === "Escape" && selected && setSelected(null)}>
      <header className="flex h-5 items-center gap-2 text-[12px]">
        <p className="flex-1 text-[13px] font-medium text-white">{title}</p>
        <span className="flex gap-2.5">
          {working.size > 0 && <span className="tabular-nums text-[#6cbcff] light:text-[#006dcb]/95">{labels.working(working.size)}</span>}
          <span className="tabular-nums text-muted">{labels.messages(count)}</span>
          {count > 0 && messages[count - 1].time && <span className="tabular-nums text-muted">{messages[count - 1].time}</span>}
        </span>
      </header>

      <div ref={fit.ref} className="relative mt-[18px]" style={{ height, width, ...fit.style }}>
        <style href="ui-agent-sequence-motion" precedence="default">
          {`@keyframes ui-agent-sequence-reveal{from{clip-path:inset(-6px 100% -6px 0)}to{clip-path:inset(-6px 0 -6px 0)}}@keyframes ui-agent-sequence-pulse{0%{left:0;opacity:0}40%{opacity:1}100%{left:calc(100% - 30px);opacity:0}}@keyframes ui-agent-sequence-ring{from{opacity:.7;transform:translate(-7px,-7px) scale(.4)}to{opacity:0;transform:translate(-7px,-7px) scale(2.6)}}@keyframes ui-agent-sequence-label{from{opacity:0;transform:translateY(4px)}}`}
        </style>

        {frames.map((f) => {
          if (f.a >= count) return null;
          const last = Math.min(f.b, count - 1);
          const xs = messages.slice(f.a, last + 1).flatMap((m) => [lane.get(m.from) ?? 0, lane.get(m.to) ?? 0]);
          const x = Math.min(...xs);
          return (
            <span
              key={f.a}
              className="absolute rounded-[8px] bg-surface ring-inset transition-[height,width] duration-300 ease-out-quint"
              style={{ left: x - 22, top: ys[f.a] - 42.5, width: Math.max(...xs) - x + 44, height: ys[last] - ys[f.a] + 56 }}
            >
              <b className="absolute left-1.5 top-1 rounded-[4px] bg-surface px-[5.5px] py-px text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-muted [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.12)]">
                {f.label}
              </b>
            </span>
          );
        })}

        {participants.map((p) => {
          const spans = bars.filter((b) => b.id === p.id).map(barSpan);
          const segments: [number, number][] = [];
          let from = 28;
          [...spans].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => {
            if (a > from) segments.push([from, a]);
            from = Math.max(from, b);
          });
          if (bottom > from) segments.push([from, bottom]);
          return segments.map(([a, b], i) => (
            <i
              key={`${p.id}-${i}`}
              aria-hidden
              className="absolute w-px transition-[top,height] duration-[360ms] ease-grow"
              style={{
                left: (lane.get(p.id) ?? 0) - 0.5,
                top: a,
                height: b - a,
                backgroundImage: `repeating-linear-gradient(${ink(13)} 0 3px, transparent 3px 6px)`,
              }}
            />
          ));
        })}

        {bars.map((b) => {
          const who = person.get(b.id);
          const [y0, y1] = barSpan(b);
          return (
            <span
              key={`${b.id}-${b.from}`}
              aria-hidden
              className={cn("absolute w-1.5 origin-top animate-[ui-grow-y_0.42s_cubic-bezier(0.32,0.72,0.24,1)_0.38s_both] rounded-[3px] transition-[height] duration-[360ms] ease-grow", ACCENT)}
              style={{
                left: (lane.get(b.id) ?? 0) - 3,
                top: y0,
                height: Math.max(4, y1 - y0),
                ...accent(who?.color ?? NEUTRAL, who?.color ? who.lightColor : undefined),
                background: mix(K, 12),
                boxShadow: `inset 0 0 0 0.5px ${mix(K, 47)}`,
              }}
            />
          );
        })}

        {participants.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-expanded={selected?.type === "participant" && selected.id === p.id}
            onClick={() => {
              select({ type: "participant", id: p.id });
              onParticipantSelect?.(p);
            }}
            className={cn(
              "absolute top-0 flex h-7 -translate-x-1/2 items-center whitespace-nowrap rounded-[7px] bg-surface pr-[9px] text-[12px] font-medium text-white/90 ring-card-soft transition-shadow duration-[160ms] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_0_0_0.5px_rgb(0_0_0/0.1)]",
              p.pixels ? "gap-2 pl-2" : "gap-[7px] pl-[7px]",
            )}
            style={{ left: lane.get(p.id) }}
          >
            {p.pixels ? <Pixels cells={p.pixels} workingCells={p.workingPixels} color={p.color} lightColor={p.lightColor} active={working.has(p.id)} /> : p.icon && <span className="flex size-3.5 items-center justify-center">{p.icon}</span>}
            <span>{p.name}</span>
          </button>
        ))}

        {count === 0 && !autoPlay && (
          <p className="absolute top-[2.8125rem] -translate-x-1/2 animate-fade-in text-[0.75rem] text-subtle" style={{ left: GUTTER + ((participants.length - 1) * LANE) / 2 }}>
            {emptyLabel}
          </p>
        )}

        <ol>
          {messages.slice(0, count).map((m, i) => {
            const sender = person.get(m.from);
            const c = sender?.color ? K : undefined;
            const x0 = lane.get(m.from) ?? 0;
            const x1 = lane.get(m.to) ?? 0;
            const self = m.from === m.to;
            const rtl = x1 < x0;
            const dx = Math.abs(x1 - x0);
            const mid = (x0 + x1) / 2;
            const isReturn = m.kind === "return";
            const line = c ? mix(c, 72) : ink(77);
            const ring = c ?? ink(77);
            const pillStyle = (c
              ? { "--pill": mix(c, 10, "var(--color-surface)"), "--pill-hover": mix(c, 16, "var(--color-surface)"), color: mix(mix(c, 70, "var(--seq-hi)"), 89) }
              : { "--pill": isReturn ? "var(--seq-ret)" : "var(--seq-pill)", "--pill-hover": isReturn ? "var(--seq-ret-hover)" : "var(--seq-pill-hover)", color: isReturn ? ink(46) : ink(93) }) as CSSProperties;
            const open = selected?.type === "message" && selected.id === m.id;
            const pill = (
              <span
                className={cn("block h-[18px] whitespace-nowrap rounded-[5px] bg-(--pill) px-1.5 text-[12px] leading-[18px] transition-[background-color,box-shadow] duration-[160ms] group-hover:bg-(--pill-hover)", open && "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2)]")}
                style={pillStyle}
              >
                {m.label}
              </span>
            );
            return (
              <li key={m.id}>
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={open}
                  onClick={() => {
                    select({ type: "message", id: m.id });
                    onMessageSelect?.(m);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") e.preventDefault();
                    if (e.key === "Enter" && !e.repeat) {
                      select({ type: "message", id: m.id });
                      onMessageSelect?.(m);
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === " ") {
                      select({ type: "message", id: m.id });
                      onMessageSelect?.(m);
                    }
                  }}
                  aria-label={labels.message(nameOf(m.from), nameOf(m.to), m.label, m.time)}
                  className={cn("group absolute inset-x-0 h-9 cursor-pointer text-left transition-opacity duration-200", ACCENT, selected?.type === "message" && !open && "opacity-50")}
                  style={{ top: ys[i] - 24.5, ...accent(sender?.color, sender?.lightColor) }}
                >
                  {self ? (
                    <>
                      <svg aria-hidden width="18" height="26" viewBox="0 0 18 26" fill="none" className="absolute overflow-visible text-white/62" style={{ left: x0 + 4, top: 11.5 }} stroke="currentColor">
                        <path d="M0 1h10a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H0" pathLength={1} strokeDasharray={1} className="animate-[ui-draw_0.46s_cubic-bezier(0.32,0.72,0.24,1)_both]" />
                        <path d="M4.5 22.5 0.5 25l4 2.5" />
                      </svg>
                      <span
                        aria-hidden
                        className="absolute size-3.5 animate-[ui-agent-sequence-ring_0.62s_cubic-bezier(0.2,0.7,0.3,1)_0.4s_both] rounded-full border"
                        style={{ left: x0 + 5, top: 36.5, borderColor: ring }}
                      />
                      <span className="absolute top-[15.5px] animate-[ui-agent-sequence-label_0.32s_cubic-bezier(0.32,0.72,0.24,1)_0.12s_backwards]" style={{ left: x0 + 30 }}>
                        {pill}
                      </span>
                    </>
                  ) : (
                    <>
                      <span
                        aria-hidden
                        className={cn("absolute h-2.5 animate-[ui-agent-sequence-reveal_0.46s_cubic-bezier(0.32,0.72,0.24,1)_backwards]", rtl && "-scale-x-100")}
                        style={{ left: Math.min(x0, x1) + 4, top: 20, width: dx - 8 }}
                      >
                        <i
                          className="absolute inset-x-0 top-[4.5px] h-px"
                          style={isReturn ? { backgroundImage: `repeating-linear-gradient(90deg, ${line} 0 4px, transparent 4px 7px)` } : { background: line }}
                        />
                        <span
                          className="absolute top-[3px] h-1 w-[30px] animate-[ui-agent-sequence-pulse_0.58s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-full"
                          style={{ backgroundImage: `linear-gradient(90deg, transparent, ${c ?? "var(--color-white)"})` }}
                        />
                      </span>
                      <span
                        aria-hidden
                        className="absolute size-3.5 animate-[ui-agent-sequence-ring_0.62s_cubic-bezier(0.2,0.7,0.3,1)_0.4s_both] rounded-full border"
                        style={{ left: rtl ? x1 + 4 : x1 - 4, top: 25, borderColor: ring }}
                      />
                      <span
                        className="absolute top-0.5 flex animate-[ui-agent-sequence-label_0.32s_cubic-bezier(0.32,0.72,0.24,1)_0.12s_backwards] justify-center"
                        style={{ left: mid - (dx + LANE) / 2, width: dx + LANE }}
                      >
                        {pill}
                      </span>
                    </>
                  )}
                  {/* after the message so the visible text reads in the order of the accessible name (label, then time) */}
                  {m.time && " "}
                  {m.time && <span className="absolute left-[5.5px] top-[18px] text-[11px] leading-[14px] tabular-nums text-white/[0.32]">{m.time}</span>}
                </div>
                {open && (
                  <div
                    role="dialog"
                    aria-label={m.label}
                    className="absolute z-10 w-[248px] origin-top animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-[8px] bg-surface p-2.5 pb-[11px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6)] [--pop-from:0.98] [--pop-y:-3px]"
                    style={{ left: cardLeft(mid), top: ys[i] + 12 }}
                  >
                    <div className="flex h-5 items-center gap-2 pr-7">
                      <Badge>{isReturn ? labels.returned : labels.call}</Badge>
                      <span className="truncate text-[13px] font-medium text-white">{m.label}</span>
                    </div>
                    <p className="mt-2 text-[12px] leading-4 text-fg-soft">
                      {nameOf(m.from)} → {nameOf(m.to)}
                    </p>
                    <div className="mt-2 flex items-center gap-1 border-t border-white/8 pt-2 text-[12px] leading-4 text-muted">
                      {m.time && <span className="tabular-nums">{labels.sentAt(m.time)}</span>}
                      {!isReturn && !self && !messages.slice(i + 1, count).some((r) => r.kind === "return" && r.from === m.to) && <span className="ml-auto">{labels.waiting}</span>}
                    </div>
                    <button
                      type="button"
                      aria-label={labels.close}
                      onClick={() => setSelected(null)}
                      className="absolute right-1.5 top-[9px] flex size-[22px] items-center justify-center rounded-md text-muted transition-colors hover:bg-white/8 hover:text-fg"
                    >
                      <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
                        <path d="m3 3 6 6M9 3 3 9" />
                      </svg>
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {selected?.type === "participant" && chosen && "name" in chosen && (
          <div
            role="dialog"
            aria-label={chosen.name}
            className="absolute z-10 w-[248px] origin-top animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-[8px] bg-surface p-2.5 pb-[11px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6)] [--pop-from:0.98] [--pop-y:-3px]"
            style={{ left: cardLeft(lane.get(chosen.id) ?? 0), top: 36 }}
          >
            <div className="flex h-5 items-center gap-2 pl-0.5">
              {chosen.pixels ? <Pixels cells={chosen.pixels} workingCells={chosen.workingPixels} color={chosen.color} lightColor={chosen.lightColor} active={working.has(chosen.id)} /> : chosen.icon && <span className="flex size-3 items-center justify-center">{chosen.icon}</span>}
              <span className="flex-1 truncate text-[13px] font-medium leading-5 text-white">{chosen.name}</span>
            </div>
            <div className="mt-2 flex gap-1">
              <Badge>{labels[chosen.kind ?? "agent"]}</Badge>
              {(chosen.kind ?? "agent") !== "person" && (
                <Badge className={working.has(chosen.id) ? "bg-[#4d8dff]/10 text-[#6cbcff]" : undefined}>{working.has(chosen.id) ? labels.statusWorking : labels.statusIdle}</Badge>
              )}
              {chosen.model && <Badge>{chosen.model}</Badge>}
            </div>
            {chosen.description && <p className="mt-2 text-[12px] leading-4 text-fg-soft">{chosen.description}</p>}
            <dl className="mt-2 grid gap-1.5 border-t border-white/8 pt-2" style={{ gridTemplateColumns: `repeat(${stats(chosen).length}, minmax(0, 1fr))` }}>
              {stats(chosen).map(([k, v]) => (
                <div key={k} className="flex flex-col">
                  <dt className="text-[11px] leading-[14px] text-muted">{k}</dt>
                  <dd className="text-[12px] font-medium leading-4 tabular-nums text-white/90">{v}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              aria-label={labels.close}
              onClick={() => setSelected(null)}
              className="absolute right-1.5 top-[9px] flex size-[22px] items-center justify-center rounded-md text-muted transition-colors hover:bg-white/8 hover:text-fg"
            >
              <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
                <path d="m3 3 6 6M9 3 3 9" />
              </svg>
            </button>
          </div>
        )}
        <span aria-live="polite" className="absolute left-0 size-px overflow-hidden whitespace-nowrap text-[13px] text-fg-soft" style={{ top: bottom }}>
          {count > 0 ? labels.message(nameOf(messages[count - 1].from), nameOf(messages[count - 1].to), messages[count - 1].label) : ""}
        </span>
      </div>
    </section>
  );
}
