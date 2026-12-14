import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface BeliefStep {
  /** Stable id. */
  id: string;
  /** Title of the source the agent read. */
  title: string;
  /** Mark of the source. */
  icon?: ReactNode;
  /** How many points the source moved the belief towards "yes" (negative: towards "no"). */
  delta: number;
  /** What the agent took from the source; read out after the new belief, e.g. "Chatbots must tell people they talk to an AI". */
  summary?: string;
}

export type BeliefTrailStatus = "waiting" | "reading" | "done";

/** Every UI text of the trail that is not a prop of its own (card label and axis have props). Entries with values are functions. */
export interface BeliefTrailLabels {
  /** Header status before the first source is read. */
  waiting: string;
  /** Header status while reading, e.g. "Reading 2/6". */
  progress: (current: number, total: number) => string;
  /** Word before the source being read right now. */
  isReading: string;
  /** Word before a source that was read. */
  read: string;
  /** Word before the final verdict. */
  concluded: string;
  /** Accessible name of a source's delta, e.g. "plus 18 points". `delta` is signed. */
  delta: (delta: number) => string;
  /** Spoken after a source that was read: the new belief and the summary, e.g. ", now 68% yes. Chatbots must tell…". */
  after: (percent: number, side: string, summary?: string) => string;
}

export interface BeliefTrailProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card label. */
  label?: string;
  /** The yes/no question the agent is settling. */
  question: string;
  /** Sources in reading order. */
  steps: BeliefStep[];
  /** Belief in "yes" before any source, 0–100. */
  start?: number;
  /** Name of the agent reading the sources; spoken before each source, e.g. "Researcher". */
  agent?: string;
  /** Left / right axis labels. */
  axis?: [no: string, yes: string];
  /** Number of sources already read (controlled). Ignored while `autoPlay` runs. */
  readCount?: number;
  /** Whether the next source is being read right now (controlled). */
  reading?: boolean;
  /** Plays the trail from "waiting" to the conclusion on mount. */
  autoPlay?: boolean;
  /** With `autoPlay`, animates the placeholder rows in when the trail mounts. Turn it off when the trail restarts in place, e.g. after a tab switch. Defaults to `true`. */
  entrance?: boolean;
  /** Auto-play pacing in milliseconds: before the header starts counting, between the header naming a source and the row reading it, and while the row reads. */
  timing?: { waitMs: number; readMs: number; settleMs: number; /** Settle before the very first row reads; defaults to `settleMs`. */ firstSettleMs?: number };
  /** With `autoPlay` and a `timing.waitMs` above 0, shows the finished trail until the replay starts instead of the empty one. */
  startConcluded?: boolean;
  /** Called when auto-play reaches the conclusion. */
  onConclude?: (belief: number) => void;
  /** Override any UI text. */
  labels?: Partial<BeliefTrailLabels>;
}

const defaultLabels: BeliefTrailLabels = {
  waiting: "Waiting for sources",
  progress: (current, total) => `Reading ${current}/${total}`,
  isReading: "is reading",
  read: "read",
  concluded: "concluded",
  delta: (d) => `${d >= 0 ? "plus" : "minus"} ${Math.abs(d)} points`,
  after: (percent, side, summary) => `, now ${percent}% ${side}.${summary ? ` ${summary}` : ""}`,
};

const W = 112; // chart width
const ROW = 36;
const UP = "#4d8dff";
const DOWN = "#e753a7";
const x = (belief: number) => W / 2 + (Math.min(100, Math.max(0, belief)) - 50) * 0.94;
const skeleton = [46.3, 67.6, 42.5, 54, 63.7, 32.8];
const bar = (i: number) => skeleton[(i + skeleton.length - 1) % skeleton.length]!;
const defaultTiming = { waitMs: 800, readMs: 800, settleMs: 800 };

function Glyph({ busy }: { busy?: boolean }) {
  return (
    <span aria-hidden className="grid shrink-0 grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) =>
        i === 7 ? (
          <span key={i} />
        ) : (
          <span
            key={i}
            className={cn("size-[3px] rounded-[0.5px] bg-[#4d8dff]/85 light:bg-[#1f74e5]/89", busy && "animate-pixel motion-reduce:animate-none")}
            style={busy ? { animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` } : undefined}
          />
        ),
      )}
    </span>
  );
}

function Pie({ value }: { value: number }) {
  const r = 2.4;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 12 12" className="size-3 text-subtle" aria-hidden>
      <circle cx="6" cy="6" r="5" fill="none" stroke="currentColor" strokeWidth="1.2" />
      {value > 0 && (
        <circle
          cx="6"
          cy="6"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={r * 2}
          strokeDasharray={`${c * value} ${c}`}
          transform="rotate(-90 6 6)"
          className="transition-[stroke-dasharray] duration-300"
        />
      )}
    </svg>
  );
}

/** Shows how each source an agent read moved its belief on a yes/no question, ending in a conclusion. */
export function BeliefTrail({
  label = "Belief trail",
  question,
  steps,
  start = 50,
  axis = ["No", "Yes"],
  agent,
  readCount: readCountProp,
  reading: readingProp = false,
  autoPlay = false,
  entrance = true,
  timing = defaultTiming,
  startConcluded = false,
  onConclude,
  labels: labelOverrides,
  className,
  ...props
}: BeliefTrailProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const n = steps.length;
  const firstSettle = timing.firstSettleMs ?? timing.settleMs;
  const startsReading = autoPlay && n > 0 && timing.waitMs === 0 && firstSettle === 0;
  const showsConcluded = autoPlay && startConcluded && timing.waitMs > 0 && n > 0;
  const freshAuto = () =>
    showsConcluded
      ? { count: 0, reading: false, headed: false, concluded: true }
      : { count: 0, reading: startsReading, headed: autoPlay && timing.waitMs === 0, concluded: false };
  const [auto, setAuto] = useState(freshAuto);
  const replayed = useRef(!showsConcluded);
  const firstFrame = useRef(true);
  useEffect(() => {
    firstFrame.current = false;
  }, []);

  useEffect(() => {
    if (!autoPlay) return;
    if (!showsConcluded) setAuto(freshAuto());
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, next: typeof auto) =>
      timers.push(
        setTimeout(() => {
          replayed.current = true;
          setAuto(next);
        }, ms),
      );
    let t = timing.waitMs;
    for (let i = 0; i < n; i++) {
      const now = i === 0 && startsReading;
      if (!now) at(t, { count: i, reading: false, headed: true, concluded: false });
      t += i === 0 ? firstSettle : timing.settleMs;
      if (!now) at(t, { count: i, reading: true, headed: true, concluded: false });
      t += timing.readMs;
      at(t, { count: i + 1, reading: false, headed: i + 1 < n, concluded: false });
    }
    at(n === 0 ? timing.waitMs : t + timing.settleMs / 2, { count: n, reading: false, headed: false, concluded: true });
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, n, timing.waitMs, timing.readMs, timing.settleMs, timing.firstSettleMs]);

  const count = autoPlay ? auto.count : Math.min(n, readCountProp ?? n);
  const reading = autoPlay ? auto.reading : readingProp && count < n;
  const concluded = autoPlay ? auto.concluded : count >= n && !reading;

  const beliefs: number[] = [];
  steps.reduce((b, s) => {
    const next = b + s.delta;
    beliefs.push(next);
    return next;
  }, start);
  const final = beliefs[n - 1] ?? start;
  const verdict = final >= 50 ? `${axis[1]} · ${Math.round(final)}%` : `${axis[0]} · ${Math.round(100 - final)}%`;

  useEffect(() => {
    if (autoPlay && auto.concluded && replayed.current) onConclude?.(final);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto.concluded]);

  const rows = n + 1;
  const cy = (i: number) => ROW / 2 + ROW * i;
  const px = (i: number) => (i < 0 ? x(start) : x(beliefs[i]!));
  const segment = (i: number) => {
    const xp = px(i - 1);
    const xn = px(i);
    if (i === 0) return `M${xp} 0C${xp} 9 ${xn} 6 ${xn} 14L${xn} ${cy(0)}`;
    const y0 = cy(i - 1);
    return `M${xp} ${y0}L${xp} ${y0 + 5}C${xp} ${y0 + 14} ${xn} ${y0 + 9} ${xn} ${y0 + 18}L${xn} ${cy(i)}`;
  };

  const statusText = concluded
    ? verdict
    : (autoPlay ? auto.headed : count > 0 || reading)
      ? text.progress(Math.min(n, count + 1), n)
      : text.waiting;
  const badge = "inline-flex h-[1.1875rem] items-center rounded-[0.3125rem] bg-[#20243d] px-[0.4375rem] text-[0.75rem] font-medium tabular-nums text-[#73a1ef]";
  const IN = "animate-[ui-in_0.24s_var(--ease-grow)_both] [--in-y:4px] [--in-blur:4px] motion-reduce:animate-none";
  const POP = "animate-[ui-pop_0.14s_var(--ease-grow)_0.22s_both] [--pop-from:0.3] motion-reduce:animate-none";
  const HIDDEN = "pointer-events-none absolute top-[21.5px] max-w-full text-[13px] leading-4 text-fg-soft [clip-path:inset(50%)]";
  const center = { transformBox: "fill-box", transformOrigin: "center" } as const;

  return (
    <section
      {...props}
      aria-label={label}
      className={cn("w-[38.75rem] max-w-full rounded-xl bg-card px-4 pb-3 pt-3 ring-card", className)}
    >
      <style>{
        "@keyframes belief-trail-rung{from{opacity:0;transform:scaleX(0)}}" +
        "@keyframes belief-trail-flow{to{stroke-dashoffset:-4.5}}"
      }</style>
      <header className="flex h-6 items-center gap-2">
        <h3 className="shrink-0 text-[0.8125rem] font-medium leading-6 text-white">{label}</h3>
        <p className="min-w-0 flex-1 truncate text-[0.8125rem] leading-6 text-subtle">{question}</p>
        <span role="status" className="relative flex shrink-0 items-center">
          <span className="pointer-events-none absolute left-0 top-[9.5px] whitespace-nowrap text-[12px] tabular-nums text-subtle [clip-path:inset(50%)]">{statusText}</span>
          {concluded ? (
            <span key="verdict" aria-hidden className={cn(badge, autoPlay && IN)}>{verdict}</span>
          ) : (
            <span
              key={autoPlay ? `${auto.headed}-${count}` : "progress"}
              aria-hidden
              className={cn("flex h-5 items-center gap-1.5 text-[0.75rem] tabular-nums text-subtle", autoPlay && count > 0 && IN)}
            >
              <Pie value={n ? count / n : 0} />
              {statusText}
            </span>
          )}
        </span>
      </header>

      <div className="mt-3 flex h-[1.125rem] w-[7rem] items-center text-[0.6875rem] text-subtle" aria-hidden>
        <span className="w-[1.1875rem] text-center">{axis[0]}</span>
        <span className="ml-auto w-[1.4375rem] text-center">{axis[1]}</span>
      </div>

      <div className="relative mt-[0.125rem]" style={{ height: rows * ROW }}>
        <svg aria-hidden width={W} height={rows * ROW} viewBox={`0 0 ${W} ${rows * ROW}`} fill="none" className="absolute left-0 top-0 overflow-visible">
          <line x1={W / 2} x2={W / 2} y1="0" y2={cy(rows - 1)} stroke="#363638" strokeWidth="1" />
          {steps.map((s, i) =>
            i < count || (i === count && reading) ? (
              <line
                key={`g-${s.id}`}
                x1="0"
                x2={W}
                y1={cy(i)}
                y2={cy(i)}
                stroke="#303032"
                strokeWidth="1"
                strokeDasharray="1.5 3"
                style={autoPlay ? { ...center, transformOrigin: "left", animation: "belief-trail-rung 0.3s var(--ease-grow) 0.22s both" } : undefined}
                className="motion-reduce:!animate-none"
              />
            ) : null,
          )}
          {steps.slice(0, count).map((s, i) => (
            <g key={s.id}>
              <path d={segment(i)} pathLength={1} stroke={s.delta >= 0 ? UP : DOWN} strokeWidth="1.3" strokeLinecap="round" style={{ strokeDasharray: 1 }} className={autoPlay ? "animate-[ui-draw_0.26s_ease-out_both] motion-reduce:animate-none" : undefined} />
              <g className={autoPlay ? POP : undefined} style={center}>
                <circle cx={px(i)} cy={cy(i)} r="2.4" fill={s.delta >= 0 ? UP : DOWN} stroke="#1b1b1d" strokeWidth="1" />
              </g>
            </g>
          ))}
          {reading && count < n && (
            <g>
              <line
                x1={px(count - 1)}
                x2={px(count - 1)}
                y1={count === 0 ? 0 : cy(count - 1)}
                y2={cy(count)}
                stroke={UP}
                strokeWidth="1.25"
                strokeDasharray="2 2.5"
                style={{ animation: "belief-trail-flow 0.9s linear infinite" }}
                className="motion-reduce:!animate-none"
              />
              <g className={POP} style={center}>
                <circle cx={px(count - 1)} cy={cy(count)} r="2.4" fill={UP} stroke="#1b1b1d" strokeWidth="1" />
                <circle cx={px(count - 1)} cy={cy(count)} r="3" fill={UP} style={center} className="animate-[ui-ping_1.4s_ease-out_infinite] motion-reduce:animate-none" />
              </g>
            </g>
          )}
          {concluded && n > 0 && (
            <g>
              <line
                x1="0"
                x2={W}
                y1={cy(n)}
                y2={cy(n)}
                stroke="#303032"
                strokeWidth="1"
                strokeDasharray="1.5 3"
                style={autoPlay ? { ...center, transformOrigin: "left", animation: "belief-trail-rung 0.3s var(--ease-grow) 0.22s both" } : undefined}
                className="motion-reduce:!animate-none"
              />
              <path d={`M${px(n - 1)} ${cy(n - 1)}L${px(n - 1)} ${cy(n)}`} pathLength={1} stroke={UP} strokeWidth="1.3" strokeLinecap="round" style={{ strokeDasharray: 1 }} className={autoPlay ? "animate-[ui-draw_0.26s_ease-out_both] motion-reduce:animate-none" : undefined} />
              <g className={autoPlay ? POP : undefined} style={center}>
                <circle cx={px(n - 1)} cy={cy(n)} r="2" fill={UP} />
              </g>
            </g>
          )}
        </svg>

        <ol className="pl-[7.5rem]">
          {steps.map((s, i) => {
            const isRead = i < count;
            const isReading = i === count && reading;
            if (!isRead && !isReading) {
              return (
                <li key={`${s.id}-wait`} aria-hidden className={cn("flex h-9 items-center pl-2", autoPlay && entrance && IN)}>
                  <span className="-ml-0.5 h-[7px] rounded-[4px] bg-white/6" style={{ width: `${bar(i)}%` }} />
                </li>
              );
            }
            return (
              <li
                key={s.id}
                className={cn(
                  "relative flex h-9 items-center pl-2",
                  isReading
                    ? cn(
                        "[mask-image:linear-gradient(90deg,#000_40%,rgb(0_0_0/0.55)_50%,#000_60%)] [mask-size:250%_100%] motion-reduce:animate-none",
                        autoPlay
                          ? "animate-[ui-in_0.24s_var(--ease-grow)_both,ui-sweep_0.7s_cubic-bezier(0.4,0,0.6,1)_0.04s_infinite] [--in-y:4px] [--in-blur:4px]"
                          : "animate-[ui-sweep_0.7s_cubic-bezier(0.4,0,0.6,1)_0.04s_infinite]",
                      )
                    : autoPlay && IN,
                )}
              >
                {agent && <span className={cn(HIDDEN, "left-[6px]")}>{agent}</span>}
                <Glyph busy={isReading} />
                <span className="ml-2 shrink-0 text-[0.8125rem] text-fg-soft">{isReading ? text.isReading : text.read}</span>
                <span className="ml-1.5 inline-flex h-[1.375rem] min-w-0 items-center gap-1.5 rounded-[0.375rem] bg-white/7 pl-[0.3125rem] pr-[0.4375rem] text-[0.78125rem] text-fg">
                  {s.icon && <span className="flex shrink-0 text-[0.875rem] [&_svg]:size-[0.875rem]" aria-hidden>{s.icon}</span>}
                  <span className="truncate">{s.title}</span>
                </span>
                {isRead && (
                  <>
                    <span className={cn(HIDDEN, "left-0")}>
                      {text.after(Math.round(beliefs[i]! >= 50 ? beliefs[i]! : 100 - beliefs[i]!), beliefs[i]! >= 50 ? axis[1].toLowerCase() : axis[0].toLowerCase(), s.summary)}
                    </span>
                    <span
                      className={cn(
                        "ml-auto shrink-0 pl-3 pr-1.5 text-[0.75rem] tabular-nums",
                        s.delta >= 0 ? "text-[#4d8dff] light:text-[#1f7fe8]" : "text-[#dd5f9c]",
                      )}
                      aria-label={text.delta(s.delta)}
                    >
                      {s.delta >= 0 ? "+" : "−"}
                      {Math.abs(s.delta)}
                    </span>
                  </>
                )}
              </li>
            );
          })}
          {concluded ? (
            <li key="verdict" className={cn("relative flex h-9 items-center pl-2", autoPlay && IN)}>
              {agent && <span className={cn(HIDDEN, "left-[6px]")}>{agent}</span>}
              <Glyph />
              <span className="ml-2 text-[0.8125rem] text-fg-soft">{text.concluded}</span>
              <span className={cn(badge, "ml-1.5 h-[1.375rem] rounded-[0.375rem] text-[0.8125rem] text-[#7a9ff7]", autoPlay && IN)}>{verdict}</span>
            </li>
          ) : (
            <li key="pending" aria-hidden className={cn("flex h-9 items-center pl-2", autoPlay && entrance && firstFrame.current && IN)}>
              <span className="-ml-0.5 h-[7px] rounded-[4px] bg-white/6" style={{ width: `${bar(n)}%` }} />
            </li>
          )}
        </ol>
      </div>
    </section>
  );
}
