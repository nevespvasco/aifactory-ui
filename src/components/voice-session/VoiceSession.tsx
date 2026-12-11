import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Clock, Gauge, MessageCircle, Mic, Pause, Play, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface VoiceSpeaker {
  /** Unique id referenced by segments. */
  id: string;
  /** Display name. */
  name: string;
  /** Avatar or glyph (16px). */
  avatar: ReactNode;
  /** Waveform colour. */
  color: string;
  /** The agent's speech is preceded by a measured voice-to-voice latency. */
  kind: "user" | "agent";
}

export interface VoiceLatencyStage {
  /** Unique id referenced by `VoiceSegment.latency`. */
  id: string;
  /** Stage name. */
  label: string;
  /** Stage icon (14px). */
  icon?: ReactNode;
  /** Segment colour. */
  color: string;
}

export interface VoiceSegment {
  /** Speaker id. */
  speaker: string;
  /** What is said. */
  text: string;
  /** Start, in ms on the session clock. */
  start: number;
  /** End, in ms on the session clock. */
  end: number;
  /** Turn number this utterance belongs to. */
  turn: number;
  /** Agent segments: latency per stage id, in ms. */
  latency?: Record<string, number>;
}

export type VoiceSessionStatus = "listening" | "thinking" | "speaking" | "paused";

/** Every UI text of the session, so it can be translated. Entries with values are functions. */
export interface VoiceSessionLabels {
  /** Accessible name of the settings button. */
  settings: string;
  /** Accessible name of the waveform graphic. */
  waveform: string;
  /** Turn counter next to the status, e.g. "Turn 6". */
  turn: (turn: number) => ReactNode;
  /** Status chip text by status (shown capitalised). */
  statuses: Record<VoiceSessionStatus, string>;
  /** A latency in milliseconds, e.g. "220 ms" (gap marker and stage values). */
  ms: (ms: number) => ReactNode;
  /** Unit next to the headline latency number. */
  msUnit: string;
  /** Caption of the headline latency. */
  voiceToVoice: string;
  /** Chip while the latency is still being measured. */
  measuring: string;
  /** Chip with the distance to the budget, e.g. "80 ms under". */
  budgetDelta: (ms: number, under: boolean) => string;
  /** Accessible name of the latency bar. */
  latencyBar: (totalMs: number, budgetMs: number) => string;
  /** Screen-reader prefix of the elapsed time chip. */
  elapsed: string;
  /** Turn count chip, e.g. "6 turns". */
  turns: (turns: number) => ReactNode;
  /** Median latency chip, e.g. "P50 630 ms". */
  p50: (ms: number) => ReactNode;
  /** Pause button. */
  pause: string;
  /** Resume button. */
  resume: string;
  /** Barge-in button. */
  bargeIn: string;
}

const defaultLabels: VoiceSessionLabels = {
  settings: "Session settings",
  waveform: "Audio waveform of both speakers",
  turn: (n) => <>Turn {n}</>,
  statuses: { listening: "listening", thinking: "thinking", speaking: "speaking", paused: "paused" },
  ms: (v) => <>{v} ms</>,
  msUnit: "ms",
  voiceToVoice: "voice to voice",
  measuring: "Measuring",
  budgetDelta: (ms, under) => `${ms} ms ${under ? "under" : "over"}`,
  latencyBar: (total, budget) => `Latency ${total} of ${budget} ms budget`,
  elapsed: "Elapsed",
  turns: (n) => <>{n} turns</>,
  p50: (v) => <>P50 {v} ms</>,
  pause: "Pause",
  resume: "Resume",
  bargeIn: "Barge in",
};

export interface VoiceSessionProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Agent name in the header. */
  name: ReactNode;
  /** Muted text after the name. */
  description?: ReactNode;
  /** The two parties, user first. */
  speakers: VoiceSpeaker[];
  /** Utterances on the session clock (may start before 0 to pre-fill the waveform). */
  segments: VoiceSegment[];
  /** Latency pipeline stages. */
  stages: VoiceLatencyStage[];
  /** Voice-to-voice budget in ms (marker on the bar). */
  budgetMs?: number;
  /** Full scale of the latency bar in ms. */
  scaleMs?: number;
  /** Voice-to-voice latencies of earlier turns, for the P50 chip. */
  previousLatencies?: number[];
  /** Session time already elapsed at clock 0, in ms. */
  elapsedOffsetMs?: number;
  /** Controlled clock in ms; omit to let the component run its own. */
  time?: number;
  /** Called with the clock whenever it changes (every tick while the component runs its own clock). */
  onTimeChange?: (time: number) => void;
  /** Run the clock on mount. */
  autoPlay?: boolean;
  /** Clock value at mount, in ms. */
  startAt?: number;
  /** Whether the clock is paused (controlled). */
  paused?: boolean;
  /** Initial paused state when uncontrolled; defaults to `!autoPlay`. */
  defaultPaused?: boolean;
  /** Called when Pause / Resume is pressed. */
  onPausedChange?: (paused: boolean) => void;
  /** Formats the elapsed-time chip. Defaults to `mm:ss`. */
  formatClock?: (ms: number) => string;
  /** Override any UI text. */
  labels?: Partial<VoiceSessionLabels>;
  /** Called when the user barges in on the agent. */
  onBargeIn?: () => void;
  /** Called when the settings button is pressed; hidden when omitted. */
  onSettings?: () => void;
  /** Disables the controls. */
  disabled?: boolean;
}

const WAVE_W = 358;
const PX_PER_MS = 0.049;
const BAR_MS = 94;

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function Wave({ segments, color, now, seed, pending }: { segments: VoiceSegment[]; color: string; now: number; seed: number; pending?: boolean }) {
  const first = Math.ceil((now - WAVE_W / PX_PER_MS) / BAR_MS);
  const last = Math.floor(now / BAR_MS);
  const bars: ReactNode[] = [];
  for (let i = first; i <= last; i++) {
    const t = i * BAR_MS;
    const x = WAVE_W - (now - t) * PX_PER_MS;
    const seg = segments.find((s) => t >= s.start && t <= Math.min(s.end, now));
    const fade = Math.min(1, x / 90);
    if (seg) {
      const edge = Math.min(1, (t - seg.start) / 260 + 0.25, (seg.end - t) / 260 + 0.25);
      const h = Math.max(3, (5 + hash(i + seed) * 13 + Math.sin(i * 0.7 + seed) * 4) * edge);
      bars.push(<rect key={i} x={x - 0.75} y={13 - h / 2} width={1.5} height={h} rx={0.75} fill={color} opacity={0.25 + 0.75 * fade} />);
    } else {
      bars.push(<rect key={i} x={x - 0.5} y={12.5} width={1} height={1} fill="#4a4a4f" opacity={fade} />);
    }
  }
  return (
    <svg viewBox={`0 0 ${WAVE_W} 26`} width={WAVE_W} height={26} aria-hidden className="block overflow-hidden">
      {bars}
      {pending && [0, 1, 2].map((d) => <rect key={d} x={WAVE_W - 10 + d * 3.5} y={12.25} width={1.5} height={1.5} rx={0.75} fill={color} className="animate-pulse-soft" style={{ animationDelay: `${d * 160}ms` }} />)}
    </svg>
  );
}

/** Live voice-agent session: rolling transcript, scrolling dual waveform and a voice-to-voice latency breakdown, replayed from timed segments. */
export function VoiceSession({
  name,
  description,
  speakers,
  segments,
  stages,
  budgetMs = 800,
  scaleMs = 1000,
  previousLatencies = [],
  elapsedOffsetMs = 0,
  time,
  onTimeChange,
  autoPlay = true,
  startAt = 0,
  paused: pausedProp,
  defaultPaused,
  onPausedChange,
  formatClock = mmss,
  labels: labelOverrides,
  onBargeIn,
  onSettings,
  disabled,
  className,
  ...props
}: VoiceSessionProps) {
  const fit = useFitScale<HTMLElement>(480);
  const text = { ...defaultLabels, ...labelOverrides, statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses } };
  const [clock, setClock] = useControllableState({ value: time, defaultValue: startAt, onChange: onTimeChange });
  const [paused, setPaused] = useControllableState({ value: pausedProp, defaultValue: defaultPaused ?? !autoPlay, onChange: onPausedChange });
  const [bargedAt, setBargedAt] = useState<number | null>(null);
  const clockRef = useRef(startAt);

  useEffect(() => {
    if (paused || time !== undefined) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let last = Date.now();
    const t = window.setInterval(() => {
      const n = Date.now();
      clockRef.current += n - last;
      last = n;
      setClock(clockRef.current);
    }, 33);
    return () => window.clearInterval(t);
  }, [paused, time, setClock]);

  const now = clock;
  const agent = speakers.find((s) => s.kind === "agent");
  const kind = (id: string) => speakers.find((s) => s.id === id)?.kind;

  // a barge-in cuts the agent utterance that was playing
  const segs = useMemo(
    () => segments.map((s) => (bargedAt != null && kind(s.speaker) === "agent" && s.start < bargedAt && s.end > bargedAt ? { ...s, end: bargedAt } : s)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [segments, bargedAt, speakers],
  );

  const started = segs.filter((s) => s.start <= now).sort((a, b) => a.start - b.start);
  const current = started[started.length - 1];
  const lines = started.slice(-2);
  const lastUser = [...started].reverse().find((s) => kind(s.speaker) === "user");
  const nextAgent = lastUser && segs.find((s) => kind(s.speaker) === "agent" && s.start >= lastUser.end);
  const thinking = !!lastUser && now > lastUser.end && !!nextAgent && now < nextAgent.start;
  const speaking = !!current && kind(current.speaker) === "agent" && now < current.end;
  const status: VoiceSessionStatus = paused && time === undefined ? "paused" : thinking ? "thinking" : speaking ? "speaking" : "listening";
  const turn = current?.turn ?? 1;

  // latency: live count while thinking, otherwise the last answered turn
  const answered = [...started].reverse().find((s) => kind(s.speaker) === "agent" && s.latency);
  const breakdown = answered?.latency ?? {};
  const totalMs = stages.reduce((s, st) => s + (breakdown[st.id] ?? 0), 0);
  const liveMs = thinking && lastUser ? Math.round(now - lastUser.end) : totalMs;
  const delta = budgetMs - totalMs;
  const done = segs.filter((s) => kind(s.speaker) === "agent" && s.latency && s.start <= now).map((s) => stages.reduce((a, st) => a + (s.latency?.[st.id] ?? 0), 0));
  const all = [...previousLatencies, ...done.slice(previousLatencies.length ? 1 : 0)].sort((a, b) => a - b);
  const p50 = all.length ? all[Math.floor((all.length - 1) / 2)] : totalMs;

  const reveal = (s: VoiceSegment) => {
    const words = s.text.split(" ");
    const p = Math.min(1, Math.max(0, (now - s.start) / Math.max(1, s.end - s.start)));
    const spoken = now >= s.end ? words.length : Math.ceil(p * words.length);
    if (kind(s.speaker) !== "agent") return { spoken: words.slice(0, spoken).join(" "), ahead: "" };
    const generated = Math.min(words.length, Math.ceil(spoken * 1.6) + 5);
    return { spoken: words.slice(0, spoken).join(" "), ahead: words.slice(spoken, generated).join(" ") };
  };

  // gap label rides the timeline between the user's last word and the agent's first
  const gap = lastUser && nextAgent && now >= lastUser.end ? { x: WAVE_W - (now - (lastUser.end + Math.min(now, nextAgent.start)) / 2) * PX_PER_MS } : null;

  const statusCls: Record<VoiceSessionStatus, string> = {
    listening: "bg-success-bg text-success",
    thinking: "bg-info-bg text-[#5ab0f0]",
    speaking: "bg-[#1b3352] text-[#5ab0f0]",
    paused: "bg-hover text-fg-soft",
  };
  const chip = "flex h-[1.375rem] items-center gap-1 whitespace-nowrap rounded-sm bg-raised px-2 text-[0.78125rem] tabular-nums text-muted [&_svg]:size-3 [&_svg]:stroke-[1.75] [&_svg]:text-subtle";

  return (
    <section {...props} ref={fit.ref} style={{ ...props.style, ...fit.style }} className={cn("w-[30rem] rounded-xl border border-line bg-surface shadow-card", className)}>
      <div className="px-5 pb-[2.0625rem] pt-5">
        <header className="flex h-5 items-center">
          {agent && <span aria-hidden className="mr-2.5 flex size-4 items-center justify-center">{agent.avatar}</span>}
          <h3 className="text-sm font-medium text-fg">{name}</h3>
          {description != null && <span className="ml-2 text-sm text-muted">{description}</span>}
          {onSettings && (
            <button type="button" onClick={onSettings} disabled={disabled} aria-label={text.settings} className="-mr-1.5 ml-auto flex size-7 items-center justify-center rounded-md text-fg-soft transition-colors duration-150 hover:bg-hover hover:text-fg disabled:pointer-events-none disabled:opacity-45">
              <SlidersHorizontal className="size-3.5 stroke-[1.75]" />
            </button>
          )}
        </header>

        <p className="mt-[1.375rem] flex h-5 items-center gap-2" role="status">
          <span className="text-sm font-medium tabular-nums text-fg">{text.turn(turn)}</span>
          <span className={cn("flex h-5 items-center rounded-[0.3125rem] px-1.5 text-[0.78125rem] capitalize transition-colors duration-200", statusCls[status])}>{text.statuses[status]}</span>
        </p>

        <ol className="mt-[0.625rem] h-12" aria-live="polite">
          {lines.map((s) => {
            const sp = speakers.find((x) => x.id === s.speaker);
            const r = reveal(s);
            return (
              <li key={`${s.speaker}-${s.start}`} className="flex h-6 items-center">
                <span aria-hidden className="flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-full">{sp?.avatar}</span>
                <span className="ml-1.5 w-[3.125rem] shrink-0 text-[0.8125rem] text-muted">{sp?.name}</span>
                <span className="truncate text-sm text-fg">
                  {r.spoken}
                  {r.ahead && <span className="text-subtle"> {r.ahead}</span>}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-[2.1875rem] flex flex-col gap-[1.625rem]" role="img" aria-label={text.waveform}>
          {speakers.map((sp, i) => (
            <div key={sp.id} className="relative flex h-[1.625rem] items-center">
              <span aria-hidden className="flex size-4 shrink-0 items-center justify-center overflow-hidden rounded-full">{sp.avatar}</span>
              <span className="ml-1.5 w-[3.4375rem] shrink-0 text-[0.8125rem] text-muted">{sp.name}</span>
              <Wave segments={segs.filter((s) => s.speaker === sp.id)} color={sp.color} now={now} seed={i * 97} pending={sp.kind === "agent" && thinking} />
              {sp.kind === "agent" && gap && lastUser && now - lastUser.end < 6000 && (
                <span
                  className={cn("absolute -top-[1.5625rem] -translate-x-1/2 whitespace-nowrap tabular-nums", thinking ? "text-[0.6875rem] text-[#5ab0f0]" : "text-[0.8125rem] text-fg")}
                  style={{ left: 77 + (thinking ? WAVE_W - 14 : Math.min(WAVE_W - 22, Math.max(20, gap.x))) }}
                >
                  {text.ms(liveMs)}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-line px-5 pb-[1.8125rem] pt-[1.6875rem]">
        <div className="flex items-center justify-between">
          <p className="flex items-baseline">
            <span className="text-[1.3125rem] font-medium leading-6 tabular-nums text-fg">{liveMs}</span>
            <span className="ml-1.5 text-[0.78125rem] text-muted">{text.msUnit}</span>
            <span className="ml-2.5 text-[0.78125rem] text-subtle">{text.voiceToVoice}</span>
          </p>
          <span
            className={cn(
              "flex h-5 items-center rounded-[0.3125rem] px-1.5 text-[0.78125rem] tabular-nums",
              thinking ? "bg-hover text-fg-soft" : delta >= 0 ? "bg-success-bg text-success" : "bg-danger-bg text-danger",
            )}
          >
            {thinking ? text.measuring : text.budgetDelta(Math.abs(delta), delta >= 0)}
          </span>
        </div>

        <div className={cn("relative mt-[1.0625rem] h-[0.3125rem] rounded-full bg-raised transition-opacity duration-300", thinking && "opacity-50")} role="img" aria-label={text.latencyBar(totalMs, budgetMs)}>
          <div className="flex h-full gap-0.5">
            {stages.map((st) => (
              <span key={st.id} className="h-full rounded-full transition-[width] duration-500 ease-out-quint" style={{ width: `calc(${((breakdown[st.id] ?? 0) / scaleMs) * 100}% - 2px)`, background: st.color }} />
            ))}
          </div>
          <span aria-hidden className="absolute -top-[0.1875rem] h-[0.6875rem] w-px bg-subtle" style={{ left: `${(budgetMs / scaleMs) * 100}%` }} />
        </div>

        <dl className={cn("mt-[0.9375rem] grid grid-cols-3 gap-x-[1.3125rem] gap-y-1.5 transition-opacity duration-300", thinking && "opacity-45")}>
          {stages.map((st) => (
            <div key={st.id} className="flex h-5 items-center text-[0.8125rem]">
              <span aria-hidden className="flex size-4 items-center justify-center [&_svg]:size-3.5 [&_svg]:stroke-[1.75]" style={{ color: st.color }}>{st.icon}</span>
              <dt className="ml-2 flex-1 text-muted">{st.label}</dt>
              <dd className="font-medium tabular-nums text-fg">{text.ms(breakdown[st.id] ?? 0)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <footer className="flex h-16 items-center gap-1.5 border-t border-line pl-5 pr-[0.875rem]">
        <span className={chip}><Clock aria-hidden /><span className="sr-only">{text.elapsed} </span>{formatClock(elapsedOffsetMs + now)}</span>
        <span className={chip}><MessageCircle aria-hidden />{text.turns(turn)}</span>
        <span className={chip}><Gauge aria-hidden />{text.p50(p50)}</span>
        <button
          type="button"
          disabled={disabled || time !== undefined}
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
          className="ml-auto inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md bg-raised pl-2 pr-2.5 text-sm font-medium text-fg shadow-button transition-[background-color,transform] duration-150 hover:bg-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
        >
          {paused ? <Play aria-hidden className="size-3.5 stroke-[1.75] text-fg-soft" /> : <Pause aria-hidden className="size-3.5 stroke-[1.75] text-fg-soft" />}
          {paused ? text.resume : text.pause}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (speaking) setBargedAt(now);
            onBargeIn?.();
          }}
          className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md bg-solid pl-2.5 pr-[0.6875rem] text-sm font-medium text-solid-fg shadow-button transition-[background-color,transform] duration-150 hover:bg-solid-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
        >
          <Mic aria-hidden className="size-3.5 stroke-[1.75]" />
          {text.bargeIn}
        </button>
      </footer>
    </section>
  );
}
