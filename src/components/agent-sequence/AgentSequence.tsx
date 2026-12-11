import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface SequenceParticipant {
  id: string;
  name: string;
  icon?: ReactNode;
  /** Accent used for this participant's messages and activation bar. Omit for neutral grey. */
  color?: string;
}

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
  /** Consecutive messages with the same frame label are boxed together (e.g. "PAR", "RETRY"). */
  frame?: string;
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
  /** Seconds between messages. */
  interval?: number;
  /** Copy for the empty state. */
  emptyLabel?: string;
  onMessageSelect?: (message: SequenceMessage) => void;
  className?: string;
}

const GUTTER = 100;
const LANE = 120;
const NEUTRAL = "#8a8a90";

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
  onMessageSelect,
  className,
}: AgentSequenceProps) {
  const [clock, setClock] = useState(0);
  useEffect(() => {
    if (!autoPlay) return;
    const t0 = performance.now();
    const end = startDelay + messages.length * interval + 0.5;
    const id = window.setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      setClock(Math.min(t, end));
      if (t >= end) window.clearInterval(id);
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [autoPlay, startDelay, interval, messages.length]);

  // Fractional number of messages revealed.
  const head = autoPlay ? Math.max(0, (clock - startDelay) / interval + (clock >= startDelay ? 0.0001 : 0)) : (visibleCount ?? messages.length);
  const count = Math.min(messages.length, Math.ceil(head));
  const drawn = (i: number) => (autoPlay ? Math.max(0, Math.min(1, (head - i) / 0.55)) : i < count ? 1 : 0);

  const lane = new Map(participants.map((p, i) => [p.id, GUTTER + i * LANE]));
  const colorOf = (id: string) => participants.find((p) => p.id === id)?.color;
  const width = GUTTER + (participants.length - 1) * LANE + 60;
  const fit = useFitScale<HTMLDivElement>(width);

  // Vertical layout.
  let y = 61.5;
  const ys = messages.map((m, i) => {
    const prev = messages[i - 1];
    if (i > 0) y += m.from === m.to ? 29 : 36;
    if (m.frame && prev?.frame !== m.frame) y += 37;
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
  const working = bars.filter((b) => b.to === null).length;
  const lastY = count ? ys[count - 1] : 61.5;
  const bottom = Math.max(76, (count ? lastY : 44) + 32);
  const height = (messages.length ? ys[ys.length - 1] : 61.5) + 40;

  return (
    <section aria-label={title} className={cn("max-w-full", className)} style={{ width: 760 }}>
      <header className="flex h-5 items-center gap-[0.6875rem] text-[0.75rem]">
        <h3 className="mr-auto text-[0.8125rem] font-medium text-fg">{title}</h3>
        <span aria-live="polite" className="contents">
          {working > 0 && <span className="tabular-nums text-[#5aa2f2]">{working} working</span>}
          <span className="tabular-nums text-muted">
            {count} {count === 1 ? "message" : "messages"}
          </span>
          {count > 0 && messages[count - 1].time && <span className="tabular-nums text-subtle">{messages[count - 1].time}</span>}
        </span>
      </header>

      <div ref={fit.ref} className="relative mt-[1.125rem]" style={{ height, width, ...fit.style }}>
        {/* Lifelines, frames, activations and arrows */}
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none">
          {participants.map((p) => (
            <line
              key={p.id}
              x1={lane.get(p.id)}
              x2={lane.get(p.id)}
              y1={32}
              y2={bottom}
              stroke="rgb(255 255 255 / 0.13)"
              strokeDasharray="3 3"
              className="transition-[y2] duration-300"
            />
          ))}
          {frames.map((f) => {
            if (f.a >= count) return null;
            const last = Math.min(f.b, count - 1);
            const ids = messages.slice(f.a, last + 1).flatMap((m) => [m.from, m.to]);
            const xs = ids.map((id) => lane.get(id) ?? 0);
            return (
              <rect
                key={f.a}
                x={Math.min(...xs) - 22}
                y={ys[f.a] - 43}
                width={Math.max(...xs) - Math.min(...xs) + 43}
                height={ys[last] - ys[f.a] + 55}
                rx="10"
                fill="rgb(255 255 255 / 0.012)"
                stroke="rgb(255 255 255 / 0.08)"
                className="transition-[height,width] duration-300 ease-out-quint"
                opacity={drawn(f.a)}
              />
            );
          })}
          {bars.map((b) => {
            const x = lane.get(b.id) ?? 0;
            const c = colorOf(b.id) ?? NEUTRAL;
            const y0 = ys[b.from];
            const y1 = b.to !== null ? ys[b.to] : lastY + 20;
            return (
              <g key={`${b.id}-${b.from}`} opacity={drawn(b.from)}>
                <rect x={x - 2.5} y={y0} width="5" height={Math.max(4, y1 - y0)} rx="2.5" fill={`color-mix(in srgb, ${c} 38%, #1f1f21)`} stroke={`color-mix(in srgb, ${c} 55%, #1f1f21)`} strokeWidth="0.75" className="transition-[height] duration-300 ease-out-quint" />
                {b.to === null && <rect x={x - 2.5} y={y1 - 26} width="5" height="22" rx="2.5" fill={c} opacity="0.55" className="animate-pulse-soft transition-[y] duration-300" />}
              </g>
            );
          })}
          {messages.slice(0, count).map((m, i) => {
            const c = colorOf(m.from) ?? NEUTRAL;
            const x0 = lane.get(m.from) ?? 0;
            const x1 = lane.get(m.to) ?? 0;
            const yy = ys[i];
            const d = drawn(i);
            if (m.from === m.to)
              return <path key={m.id} d={`M${x0 + 4} ${yy - 12}h9q6 0 6 6v12q0 6 -6 6h-9`} stroke={c} strokeOpacity="0.8" strokeWidth="1" pathLength={1} strokeDasharray={`${d} 1`} />;
            const dir = x1 > x0 ? 1 : -1;
            const a = x0 + dir * 4;
            const b = x1 - dir * 4;
            const tip = a + (b - a) * d;
            return (
              <g key={m.id}>
                <line x1={a} x2={tip} y1={yy} y2={yy} stroke={c} strokeOpacity={m.kind === "return" ? 0.75 : 0.9} strokeWidth="1" strokeDasharray={m.kind === "return" ? "4 3" : undefined} />
                {d > 0 && d < 1 && <circle cx={tip} cy={yy} r="4" fill={c} opacity="0.5" />}
                {d >= 1 && m.kind === "return" && <path d={`M${b - dir * 5} ${yy - 3}L${b} ${yy}L${b - dir * 5} ${yy + 3}`} stroke={c} strokeWidth="1" />}
              </g>
            );
          })}
        </svg>

        {participants.map((p) => (
          <span
            key={p.id}
            className="absolute top-0 flex h-7 -translate-x-1/2 items-center gap-[0.5rem] whitespace-nowrap rounded-lg border border-line bg-[#1e1e20] pl-[0.4375rem] pr-[0.5625rem] text-[0.75rem] font-medium text-fg-soft shadow-card"
            style={{ left: lane.get(p.id) }}
          >
            {p.icon && <span className="flex size-[0.8125rem] items-center justify-center">{p.icon}</span>}
            {p.name}
          </span>
        ))}

        {count === 0 && (
          <p className="absolute top-[2.8125rem] -translate-x-1/2 animate-fade-in text-[0.75rem] text-subtle" style={{ left: GUTTER + ((participants.length - 1) * LANE) / 2 }}>
            {emptyLabel}
          </p>
        )}

        <ol>
          {messages.slice(0, count).map((m, i) => {
            const c = colorOf(m.from);
            const x0 = lane.get(m.from) ?? 0;
            const x1 = lane.get(m.to) ?? 0;
            const self = m.from === m.to;
            return (
              <li key={m.id}>
                {m.time && (
                  <span className="absolute left-[0.375rem] animate-fade-in text-[0.75rem] leading-4 tabular-nums text-subtle" style={{ top: ys[i] - 8 }}>
                    {m.time}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onMessageSelect?.(m)}
                  aria-label={`${m.time ? `${m.time}, ` : ""}${participants.find((p) => p.id === m.from)?.name ?? m.from} to ${participants.find((p) => p.id === m.to)?.name ?? m.to}: ${m.label}`}
                  className={cn(
                    "absolute h-[1.125rem] animate-pop-in whitespace-nowrap rounded-[0.3125rem] px-[0.375rem] text-[0.75rem] leading-[1.125rem] transition-[filter] hover:brightness-125",
                    !self && "-translate-x-1/2",
                    !c && (m.kind === "return" ? "bg-[#29292c] text-muted" : "bg-[#2a2a2d] text-fg-soft"),
                  )}
                  style={{
                    left: self ? x0 + 30 : (x0 + x1) / 2,
                    top: self ? ys[i] - 9 : ys[i] - 23,
                    ...(c ? { background: `color-mix(in srgb, ${c} 20%, #1f1f21)`, color: `color-mix(in srgb, ${c} 82%, #fff)` } : null),
                  }}
                >
                  {m.label}
                </button>
              </li>
            );
          })}
        </ol>
        {frames.map((f) =>
          f.a < count ? (
            <span
              key={f.a}
              className="absolute animate-fade-in rounded-[0.3125rem] border border-line bg-[#1f1f21] px-[0.3125rem] text-[0.625rem] font-medium uppercase leading-[0.875rem] tracking-[0.04em] text-muted"
              style={{ left: Math.min(...messages.slice(f.a, f.b + 1).flatMap((m) => [lane.get(m.from) ?? 0, lane.get(m.to) ?? 0])) - 16, top: ys[f.a] - 39 }}
            >
              {f.label}
            </span>
          ) : null,
        )}
      </div>
    </section>
  );
}
