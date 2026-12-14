import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { Check, Clock, Gauge, MessageCircle, Mic, Pause, Play, Settings2 } from "lucide-react";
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
  /** Segment colour in the light theme; defaults to `color`. */
  lightColor?: string;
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

export interface VoiceMenuItem {
  /** Stable id reported by the callbacks. */
  id: string;
  /** Label. */
  label: string;
  /** Leading icon (16px). */
  icon?: ReactNode;
  /** Toggles only: initial state. */
  defaultChecked?: boolean;
}

/** The menu behind the settings button. */
export interface VoiceSessionMenu {
  /** Heading of the toggles group (default "Call"). */
  title?: string;
  /** Switches, e.g. show transcript. */
  toggles?: VoiceMenuItem[];
  /** Heading of the budget group (default "Latency budget"). */
  budgetTitle?: string;
  /** Selectable voice-to-voice budgets in ms. */
  budgets?: number[];
  /** Icon of each budget row. */
  budgetIcon?: ReactNode;
  /** Plain actions at the bottom (reported through `onMenuAction`). */
  actions?: VoiceMenuItem[];
}

/** Every UI text of the session, so it can be translated. Entries with values are functions. */
export interface VoiceSessionLabels {
  /** Accessible name of the settings button and its menu. */
  settings: string;
  /** Accessible name of the session, e.g. "Voice call with Atlas" (`name` is empty unless it is a string). */
  session: (name: string) => string;
  /** Accessible name of the waveform graphic. */
  waveform: string;
  /** Plain text of the latency marker drawn on the waveform, e.g. "220 ms". */
  gapMs: (ms: number) => string;
  /** Turn counter next to the status, e.g. "Turn 6". */
  turn: (turn: number) => ReactNode;
  /** Status chip text by status. */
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
  latencyBar: (totalMs: number, budgetMs: number, stages: { label: string; ms: number }[]) => string;
  /** Accessible name of one stage, e.g. "Endpoint: 175 ms, 28% of the wait". */
  stage: (label: string, ms: number, percent: number) => string;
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
  /** Title of the budget rows, e.g. "800 ms". */
  budget: (ms: number) => string;
}

const defaultLabels: VoiceSessionLabels = {
  settings: "Call settings",
  session: (name) => `Voice call with ${name}`,
  waveform: "Audio waveform of both speakers",
  gapMs: (ms) => `${ms} ms`,
  turn: (n) => <>Turn {n}</>,
  statuses: { listening: "Listening", thinking: "Thinking", speaking: "Speaking", paused: "Paused" },
  ms: (v) => <>{v} ms</>,
  msUnit: "ms",
  voiceToVoice: "voice to voice",
  measuring: "Measuring",
  budgetDelta: (ms, under) => `${ms} ms ${under ? "under" : "over"}`,
  latencyBar: (total, budget, parts) => `${total} ms of a ${budget} ms budget: ${parts.map((p) => `${p.label} ${p.ms} ms`).join(", ")}`,
  stage: (label, ms, percent) => `${label}: ${ms} ms, ${percent}% of the wait`,
  elapsed: "Elapsed",
  turns: (n) => <>{n} turns</>,
  p50: (v) => <>P50 {v} ms</>,
  pause: "Pause",
  resume: "Resume",
  bargeIn: "Barge in",
  budget: (ms) => `${String(ms).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} ms`,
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
  /** Voice-to-voice budget in ms (controlled). */
  budgetMs?: number;
  /** Initial budget when uncontrolled. */
  defaultBudgetMs?: number;
  /** Called when a budget is chosen in the menu. */
  onBudgetChange?: (ms: number) => void;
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
  /** Called when the settings button is pressed; the button is hidden when neither this nor `menu` is given. */
  onSettings?: () => void;
  /** Disables the controls. */
  disabled?: boolean;
  /** Menu opened by the settings button. */
  menu?: VoiceSessionMenu;
  /** Whether the menu is open (controlled). */
  menuOpen?: boolean;
  /** Open the menu on mount. */
  defaultMenuOpen?: boolean;
  /** Called when the menu opens or closes. */
  onMenuOpenChange?: (open: boolean) => void;
  /** Toggle states by id (controlled). */
  checked?: Record<string, boolean>;
  /** Called with the full toggle map when a toggle changes. */
  onCheckedChange?: (checked: Record<string, boolean>) => void;
  /** Called when a menu action is chosen. */
  onMenuAction?: (id: string) => void;
}

const WAVE_W = 368;
const PX_PER_MS = 0.049;
const BAR_MS = 94;
const ROWS_Y = [16, 68];

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function drawWaves(
  ctx: CanvasRenderingContext2D,
  rows: { segments: VoiceSegment[]; color: string; seed: number; cy: number }[],
  now: number,
  idle: string,
  pending: { color: string; cy: number } | null,
  marker: { x: number; text: string; thinking: boolean; color: string; cy: number } | null,
  labelColor: string,
) {
  ctx.clearRect(0, 0, WAVE_W, 84);
  for (const row of rows) {
    const first = Math.ceil((now - WAVE_W / PX_PER_MS) / BAR_MS);
    const last = Math.floor(now / BAR_MS);
    for (let i = first; i <= last; i++) {
      const t = i * BAR_MS;
      const x = WAVE_W - (now - t) * PX_PER_MS;
      const seg = row.segments.find((s) => t >= s.start && t <= Math.min(s.end, now));
      const fade = Math.min(1, x / 90);
      if (seg) {
        const edge = Math.min(1, (t - seg.start) / 260 + 0.25, (seg.end - t) / 260 + 0.25);
        const h = Math.max(3, (8 + hash(i + row.seed) * 20 + Math.sin(i * 0.7 + row.seed) * 5) * edge);
        ctx.globalAlpha = 0.25 + 0.75 * fade;
        ctx.fillStyle = row.color;
        ctx.beginPath();
        ctx.roundRect(x - 1, row.cy - h / 2, 2, h, 1);
        ctx.fill();
      } else {
        ctx.globalAlpha = fade;
        ctx.fillStyle = idle;
        ctx.fillRect(x - 0.5, row.cy - 0.5, 1, 1);
      }
    }
  }
  if (pending) {
    ctx.fillStyle = pending.color;
    for (let d = 0; d < 3; d++) {
      ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now / 160 - d * 1.1));
      ctx.fillRect(WAVE_W - 10 + d * 3.5, pending.cy - 0.75, 1.5, 1.5);
    }
  }
  if (marker) {
    ctx.globalAlpha = 1;
    ctx.font = `${marker.thinking ? 11 : 13}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = marker.thinking ? marker.color : labelColor;
    ctx.fillText(marker.text, marker.x, marker.cy);
  }
  ctx.globalAlpha = 1;
}

const stageVars = (st: VoiceLatencyStage) => ({ "--c": st.color, "--c-light": st.lightColor ?? st.color }) as CSSProperties;

const KEYFRAMES = "@keyframes ui-vsnc-menu{from{opacity:0;transform:translateY(-2px)}}";

const itemCls =
  "flex h-8 w-full cursor-default items-center gap-2.5 rounded-sm px-2 text-left text-[13px] text-white/90 outline-none [transition:background-color_0.16s_ease] data-[highlighted]:bg-white/8 [&_svg]:size-4 [&_svg]:shrink-0";
const groupLabelCls = "px-2 pb-[3px] pt-1.5 text-xs leading-[15px] text-white/50 light:text-black/60";

/** Live voice-agent session: rolling transcript, scrolling dual waveform and a voice-to-voice latency breakdown, replayed from timed segments. */
export function VoiceSession({
  name,
  description,
  speakers,
  segments,
  stages,
  budgetMs: budgetProp,
  defaultBudgetMs = 800,
  onBudgetChange,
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
  menu,
  menuOpen: menuOpenProp,
  defaultMenuOpen = false,
  onMenuOpenChange,
  checked: checkedProp,
  onCheckedChange,
  onMenuAction,
  className,
  ...props
}: VoiceSessionProps) {
  const fit = useFitScale<HTMLElement>(480);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const setRefs = useCallback(
    (el: HTMLElement | null) => {
      fit.ref.current = el;
      setRoot(el);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const text = { ...defaultLabels, ...labelOverrides, statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses } };
  const [clock, setClock] = useControllableState({ value: time, defaultValue: startAt, onChange: onTimeChange });
  const [paused, setPaused] = useControllableState({ value: pausedProp, defaultValue: defaultPaused ?? !autoPlay, onChange: onPausedChange });
  const [budgetMs, setBudgetMs] = useControllableState({ value: budgetProp, defaultValue: defaultBudgetMs, onChange: onBudgetChange });
  const [menuOpen, setMenuOpen] = useControllableState({ value: menuOpenProp, defaultValue: defaultMenuOpen, onChange: onMenuOpenChange });
  const [checked, setChecked] = useControllableState<Record<string, boolean>>({
    value: checkedProp,
    defaultValue: Object.fromEntries((menu?.toggles ?? []).map((t) => [t.id, Boolean(t.defaultChecked)])),
    onChange: onCheckedChange,
  });
  const [bargedAt, setBargedAt] = useState<number | null>(null);
  const [hoverStage, setHoverStage] = useState<string | null>(null);
  const clockRef = useRef(startAt);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (paused || time !== undefined) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let last = performance.now();
    const t = window.setInterval(() => {
      const n = performance.now();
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

  const started = segs.filter((s) => s.start + 100 <= now).sort((a, b) => a.start - b.start);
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
    const step = Math.max(1, s.end - s.start) / words.length;
    const spoken = now >= s.end ? words.length : Math.min(words.length, Math.max(0, Math.floor((now - s.start - 100) / step) + 1));
    if (kind(s.speaker) !== "agent") return { spoken: words.slice(0, spoken), ahead: [] as string[] };
    const generated = Math.min(words.length, Math.ceil(spoken * 1.6) + 5);
    return { spoken: words.slice(0, spoken), ahead: words.slice(spoken, generated) };
  };

  // gap label rides the timeline between the user's last word and the agent's first
  const gap = lastUser && nextAgent && now >= lastUser.end ? { x: WAVE_W - (now - (lastUser.end + Math.min(now, nextAgent.start)) / 2) * PX_PER_MS } : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== WAVE_W * dpr) {
      canvas.width = WAVE_W * dpr;
      canvas.height = 84 * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWaves(
      ctx,
      speakers.map((sp, i) => ({ segments: segs.filter((s) => s.speaker === sp.id), color: sp.color, seed: i * 97, cy: ROWS_Y[i] ?? 0 })),
      now,
      getComputedStyle(canvas).color,
      thinking && agent ? { color: agent.color, cy: ROWS_Y[speakers.indexOf(agent)] ?? 0 } : null,
      gap && lastUser && now - lastUser.end < 6000
        ? {
            x: thinking ? WAVE_W - 14 : Math.min(WAVE_W - 22, Math.max(20, gap.x)),
            text: text.gapMs(liveMs),
            thinking,
            color: "#5ab0f0",
            cy: 43,
          }
        : null,
      getComputedStyle(canvas).getPropertyValue("--label").trim() || "#fff",
    );
  });

  const lastAgentLine = [...started].reverse().find((s) => kind(s.speaker) === "agent");
  const lastAgentName = lastAgentLine ? speakers.find((x) => x.id === lastAgentLine.speaker)?.name : undefined;

  const statusCls: Record<VoiceSessionStatus, string> = {
    listening: "bg-[#2fd27a]/18 text-[#4fdb8a] light:bg-[#1f9d57]/14 light:text-[#0f9a4a]",
    thinking: "bg-info-bg text-[#5ab0f0]",
    speaking: "bg-[#1b3352] text-[#5ab0f0]",
    paused: "bg-white/8 text-white/62",
  };
  const chip =
    "flex h-[22px] items-center gap-[5px] whitespace-nowrap rounded-sm bg-white/6 px-1.5 text-xs text-white/62 [&_svg]:size-3.5 [&_svg]:stroke-[1.75] [&_svg]:text-white/50";
  const pct = (ms: number) => (totalMs ? Math.round((ms / totalMs) * 100) : 0);
  const showSettings = !!onSettings || !!menu;
  const toggle = (id: string, v: boolean) => setChecked((c) => ({ ...c, [id]: v }));

  const settingsButton = (
    <button
      type="button"
      aria-label={text.settings}
      disabled={disabled}
      onClick={onSettings}
      className="ml-auto flex size-7 items-center justify-center rounded-sm text-white/90 [transition:background-color_0.16s_ease] hover:bg-white/8 data-[state=open]:bg-white/8 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:stroke-[1.5]"
    >
      <Settings2 />
    </button>
  );

  return (
    <section
      {...props}
      ref={setRefs}
      aria-label={props["aria-label"] ?? text.session(typeof name === "string" ? name : "")}
      style={{ ...props.style, ...fit.style }}
      className={cn("ring-card relative w-[30rem] rounded-[10px] bg-surface tabular-nums", className)}
    >
      <style href="ui-vsnc" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="pb-[30px] pl-5 pr-3.5 pt-4">
        <header className="flex h-7 items-center">
          {agent && (
            <span aria-hidden className="mr-2 flex size-4 items-center justify-center">
              {agent.avatar}
            </span>
          )}
          <h3 className="text-[13px] font-medium leading-4 text-white">{name}</h3>
          {description != null && <span className="ml-2 text-[13px] leading-4 text-white/50 light:text-black/60">{description}</span>}
          {showSettings &&
            (menu ? (
              <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen}>
                <DropdownMenu.Trigger asChild>{settingsButton}</DropdownMenu.Trigger>
                <DropdownMenu.Portal container={root}>
                  <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    aria-label={text.settings}
                    className="z-50 w-[220px] origin-top-right animate-[ui-vsnc-menu_0.18s_cubic-bezier(0.22,1,0.36,1)_backwards] rounded-[10px] bg-surface p-1 outline-none [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_8px_24px_-4px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_8px_24px_-4px_rgb(0_0_0/0.16)]"
                  >
                    {menu.toggles && menu.toggles.length > 0 && (
                      <DropdownMenu.Group aria-label={menu.title ?? "Call"}>
                        <div className={groupLabelCls}>{menu.title ?? "Call"}</div>
                        {menu.toggles.map((t) => (
                          <DropdownMenu.CheckboxItem
                            key={t.id}
                            checked={checked[t.id] ?? false}
                            onCheckedChange={(v) => toggle(t.id, v)}
                            onSelect={(e) => e.preventDefault()}
                            className={itemCls}
                          >
                            <span className="text-white/50 light:text-black/60">{t.icon}</span>
                            <span className="flex-1">{t.label}</span>
                            <DropdownMenu.ItemIndicator>
                              <Check strokeWidth={1.75} />
                            </DropdownMenu.ItemIndicator>
                          </DropdownMenu.CheckboxItem>
                        ))}
                      </DropdownMenu.Group>
                    )}
                    {menu.budgets && menu.budgets.length > 0 && (
                      <DropdownMenu.Group aria-label={menu.budgetTitle ?? "Latency budget"} className="mt-1 border-t border-white/10 pt-1">
                        <div className={groupLabelCls}>{menu.budgetTitle ?? "Latency budget"}</div>
                        {menu.budgets.map((b) => (
                          <DropdownMenu.CheckboxItem
                            key={b}
                            checked={b === budgetMs}
                            onCheckedChange={() => setBudgetMs(b)}
                            onSelect={(e) => e.preventDefault()}
                            className={itemCls}
                          >
                            <span className="text-white/50">{menu.budgetIcon ?? <Gauge />}</span>
                            <span className="flex-1">{text.budget(b)}</span>
                            <DropdownMenu.ItemIndicator>
                              <Check strokeWidth={1.75} />
                            </DropdownMenu.ItemIndicator>
                          </DropdownMenu.CheckboxItem>
                        ))}
                      </DropdownMenu.Group>
                    )}
                    {menu.actions && menu.actions.length > 0 && (
                      <div className="mt-1 border-t border-white/10 pt-1">
                        {menu.actions.map((a) => (
                          <DropdownMenu.Item key={a.id} onSelect={() => onMenuAction?.(a.id)} className={itemCls}>
                            <span className="text-white/50 light:text-black/60">{a.icon}</span>
                            <span className="flex-1">{a.label}</span>
                          </DropdownMenu.Item>
                        ))}
                      </div>
                    )}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            ) : (
              settingsButton
            ))}
        </header>

        <p className="mt-[18.5px] flex h-5 items-center gap-2">
          <b className="text-[13px] font-medium leading-4 text-white">{text.turn(turn)}</b>
          <span role="status" className={cn("flex h-5 items-center rounded-[5px] px-1.5 pb-0.5 text-xs font-medium leading-[15px] [transition:background-color_0.2s_ease,color_0.2s_ease]", statusCls[status])}>
            {text.statuses[status]}
          </span>
        </p>

        <ol className="mt-[9.5px] h-12">
          {lines.map((s) => {
            const sp = speakers.find((x) => x.id === s.speaker);
            const r = reveal(s);
            const n = r.spoken.length;
            return (
              <li key={`${s.speaker}-${s.start}`} className="flex h-6 items-center">
                <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
                  {sp?.avatar}
                </span>
                <span className="ml-1.5 w-[50px] shrink-0 text-xs leading-[15px] text-white/62">{sp?.name}</span>
                <span className="flex whitespace-pre text-[13px] leading-4 text-white/90">
                  {r.spoken.map((w, i) => (
                    <span key={i}>{i < n - 1 || r.ahead.length ? `${w} ` : w}</span>
                  ))}
                  {r.ahead.length > 0 && <span className="text-white/50 light:text-black/60">{r.ahead.join(" ")}</span>}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="relative mt-[34px] h-[84px]">
          {speakers.map((sp, i) => (
            <div key={sp.id} className="absolute left-0 flex h-4 items-center" style={{ top: (ROWS_Y[i] ?? 0) - 8 }}>
              <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
                {sp.avatar}
              </span>
              <span className="ml-1.5 text-xs leading-[15px] text-white/62">{sp.name}</span>
            </div>
          ))}
          <canvas ref={canvasRef} role="img" aria-label={text.waveform} className="absolute left-[72px] top-0 block text-white/50 light:text-black/60 [--label:var(--color-white)]" style={{ width: WAVE_W, height: 84 }} />
        </div>
      </div>

      <div className="border-t border-white/10 pb-[25.5px] pl-5 pr-5 pt-[30px]">
        <div className="flex items-center">
          <p className="flex items-baseline">
            <b className="text-xl font-medium leading-6 tracking-[-0.2px] text-white">{liveMs}</b>
            <span className="ml-1 text-xs leading-[15px] text-white/50 light:text-black/60">{text.msUnit}</span>
            <span className="ml-[9.5px] text-xs leading-[15px] text-white/50 light:text-black/60">{text.voiceToVoice}</span>
          </p>
          <span
            className={cn(
              "ml-auto flex h-5 items-center rounded-[5px] px-1.5 text-xs font-medium leading-[15px]",
              thinking ? "bg-white/8 text-white/62" : delta >= 0 ? "bg-[#2fd27a]/18 text-[#4fdb8a] light:bg-[#1f9d57]/14 light:text-[#0f9a4a]" : "bg-danger-bg text-danger",
            )}
          >
            {thinking ? text.measuring : text.budgetDelta(Math.abs(delta), delta >= 0)}
          </span>
        </div>

        <div
          role="img"
          aria-label={text.latencyBar(totalMs, budgetMs, stages.map((st) => ({ label: st.label, ms: breakdown[st.id] ?? 0 })))}
          className={cn("relative mt-4 flex h-1.5 gap-0.5 rounded-[3px] bg-white/4 transition-opacity duration-300 after:absolute after:-top-[3px] after:h-[11px] after:left-[var(--budget)] after:w-px after:bg-white/45 after:content-['']", thinking && "opacity-50")}
          style={{ "--budget": `${(budgetMs / scaleMs) * 100}%` } as CSSProperties}
        >
          {stages.map((st) => (
            <span
              key={st.id}
              className="h-full rounded-[2px] bg-[var(--c)] first:rounded-[3px] light:bg-[var(--c-light)] [transition:width_0.5s_cubic-bezier(0.22,1,0.36,1),opacity_0.2s_ease]"
              style={{
                ...stageVars(st),
                width: `calc(${((breakdown[st.id] ?? 0) / scaleMs) * 100}% - 1.5px)`,
                opacity: hoverStage && hoverStage !== st.id ? 0.28 : 1,
              }}
            />
          ))}
        </div>

        <dl className={cn("-mx-1.5 mt-[12.5px] grid grid-cols-3 gap-x-2 gap-y-0.5 transition-opacity duration-300", thinking && "opacity-45")}>
          {stages.map((st) => (
            <div
              key={st.id}
              tabIndex={0}
              aria-label={text.stage(st.label, breakdown[st.id] ?? 0, pct(breakdown[st.id] ?? 0))}
              onMouseEnter={() => setHoverStage(st.id)}
              onMouseLeave={() => setHoverStage(null)}
              onFocus={() => setHoverStage(st.id)}
              onBlur={() => setHoverStage(null)}
              className={cn(
                "flex h-6 items-center rounded-sm px-1.5 text-xs outline-none [transition:background-color_0.16s_ease,opacity_0.16s_ease] focus-visible:ring-1 focus-visible:ring-white/30",
                hoverStage === st.id && "bg-white/4",
                hoverStage && hoverStage !== st.id && "opacity-[0.28]",
              )}
            >
              <span aria-hidden className="flex size-4 shrink-0 items-center justify-center text-[var(--c)] light:text-[var(--c-light)] [&_svg]:size-4 [&_svg]:stroke-[1.5]" style={stageVars(st)}>
                {st.icon}
              </span>
              <dt className="ml-2 flex-1 pb-0.5 leading-[15px] text-white/62">{st.label}</dt>
              <dd className="pb-0.5 font-medium leading-[15px] text-white/90">{text.ms(breakdown[st.id] ?? 0)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <footer className="flex h-16 items-center gap-[7px] border-t border-white/10 pl-5 pr-3.5">
        <span className={chip} title={text.elapsed}>
          <Clock aria-hidden />
          {formatClock(elapsedOffsetMs + now)}
        </span>
        <span className={chip}>
          <MessageCircle aria-hidden />
          {text.turns(turn)}
        </span>
        <span className={chip}>
          <Gauge aria-hidden />
          {text.p50(p50)}
        </span>
        <button
          type="button"
          disabled={disabled || time !== undefined}
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
          className="ring-card ml-auto inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-sm bg-[#2c2c2f] pl-2 pr-2.5 text-[13px] text-white/90 [transition:box-shadow_0.16s_ease] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.4)] light:bg-surface disabled:pointer-events-none disabled:opacity-45"
        >
          {paused ? <Play aria-hidden className="size-4 stroke-[1.5] text-white/50" /> : <Pause aria-hidden className="size-4 stroke-[1.5] text-white/50" />}
          {paused ? text.resume : text.pause}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (speaking) setBargedAt(now);
            onBargeIn?.();
          }}
          className="-ml-[1.5px] inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-sm bg-white/92 pl-2 pr-2.5 text-[13px] text-[#111] [transition:box-shadow_0.16s_ease] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.4)] light:bg-[#1f1f1f] light:text-[#fcfcfc] disabled:pointer-events-none disabled:opacity-45"
        >
          <Mic aria-hidden className="size-4 stroke-[1.5]" />
          {text.bargeIn}
        </button>
      </footer>
      <p aria-live="polite" className="sr-only left-0 top-0.5 text-[13px] leading-4 text-white/90">
        {lastAgentLine ? `${lastAgentName}: ${reveal(lastAgentLine).spoken.join(" ")}` : null}
      </p>
    </section>
  );
}
