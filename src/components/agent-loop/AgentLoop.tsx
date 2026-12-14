import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** A 3×3 dot-matrix stage mark: lit cells as `[column, row]`, 0 to 2. */
export interface AgentLoopGlyph {
  color: string;
  cells: [number, number][];
}

export interface AgentLoopStage {
  id: string;
  /** Stage name, e.g. "Build". */
  name: string;
  /** Small coloured glyph before the name (used when `glyph` is not set). */
  icon?: ReactNode;
  /** Dot-matrix mark before the name; every cell pulses while the stage runs. */
  glyph?: AgentLoopGlyph;
  /** Model vendor mark of the agent that owns the stage. */
  agentIcon?: ReactNode;
  /** Model name, e.g. "Opus 5.5". */
  model?: string;
  /** Agent role shown in the details, e.g. "Planner". */
  role?: string;
  /** Tool marks shown bottom right. */
  tools?: ReactNode[];
  /** Tool names, by index of `tools`, e.g. "GitHub – the repo". */
  toolLabels?: string[];
  /** Copy while the stage has not started. */
  waitingText?: string;
  /** Copy while the stage is running. */
  runningText: string;
  /** Copy once the stage finished. */
  doneText: string;
  /** How long the stage runs, in loop seconds. */
  duration: number;
  /** Tokens the stage has used by the time it finishes. */
  tokens: number;
}

export interface AgentLoopFeedback {
  /** Stage that can bounce work back. */
  from: string;
  /** Stage that receives the work again. */
  to: string;
  /** Reason, e.g. "checks failed". */
  label: string;
  /** How many times this edge fired. */
  count?: number;
}

export interface AgentLoopArtifact {
  id: string;
  name: string;
  icon?: ReactNode;
  /** Stage that produces it; the artifact resolves when that stage finishes. */
  stageId: string;
  /** Kind label shown once produced, e.g. "Log", "Screenshot". */
  kind: string;
  /** One line about the artifact, shown in its details, e.g. "QA · Desktop · Chrome". */
  description?: string;
  /** Thumbnail content shown once produced. */
  preview?: ReactNode;
  /** Result badge on the thumbnail, e.g. "Pass". */
  badge?: string;
  /** Badge colour. */
  badgeTone?: "success" | "danger" | "warning";
}

/** What a details popover is open on: a stage, a feedback edge (`from-to`) or an artifact. */
export type AgentLoopOpenItem = { kind: "stage" | "feedback" | "artifact"; id: string } | null;

type StageState = "pending" | "running" | "done";

/** Every UI text of the loop, so it can be translated. Entries with values are functions. */
export interface AgentLoopLabels {
  /** Header iteration counter, e.g. "Iteration 2". */
  iteration: (iteration: number) => string;
  /** Header token total and per-stage token count; `tokens` is already formatted (see `formatTokens`). */
  tokens: (tokens: string) => string;
  /** Header status while a stage runs, e.g. "Running · Build". */
  running: (stageName: string) => string;
  /** Header status once every stage finished. */
  done: string;
  /** Header status before the loop started. */
  idle: string;
  /** Stage copy while waiting, when the stage has no `waitingText`. */
  waiting: string;
  /** Token slot of a stage that has not started, and empty values in the details. */
  noTokens: string;
  /** Accessible description of a stage by state. */
  stageStates: Record<StageState, string>;
  /** State word of a stage, shown in its details and read in its accessible name. */
  stateNames: Record<StageState, string>;
  /** Accessible name of a stage card. Starts with the card's visible text (`name`, `text`, `tokens`), in that order. */
  stageLabel: (stage: {
    name: string;
    step: number;
    total: number;
    state: string;
    model?: string;
    text?: string;
    time?: string;
    tokens?: string;
    tools: string[];
  }) => string;
  /** Step counter in the details, e.g. "Step 2 of 5". */
  step: (step: number, total: number) => string;
  /** @deprecated The progress bar is decorative now (the stage name carries time and tokens); kept for compatibility. */
  stepProgress: string;
  /** Heading of the artifacts strip. */
  artifacts: string;
  /** Kind placeholder of an artifact whose stage has not finished. */
  pending: string;
  /**
   * Accessible name of an artifact; `ready` is false while its stage has not finished. `detail` is the visible line under
   * the name (e.g. "Screenshot · QA", "Pending · QA"): keep it in the name, after `name`.
   */
  artifactLabel: (name: string, stageName: string, ready: boolean, detail?: string) => string;
  /** Fire count on a feedback edge, e.g. "2×". */
  count: (count: number) => string;
  /** Accessible name of a feedback edge. `countText` is the visible count (from `count`): keep it in the name, right after `label`. */
  feedbackLabel: (label: string, from: string, to: string, count: number, countText?: string) => string;
  /** Details: close button. */
  close: string;
  /** Details: time term. */
  time: string;
  /** Details: tokens term. */
  tokensTerm: string;
  /** Details: run count term. */
  ran: string;
  /** Details: run count value, e.g. "1×". */
  runs: (runs: number) => string;
  /** Details: run count of a stage that has not started. */
  notYet: string;
  /** Details: accessible name of the tool list. */
  tools: string;
  /** Details: accessible name of the feedback list. */
  loops: string;
  /** Feedback details: badge. */
  wentBack: string;
  /** Feedback details: an edge that never fired. */
  never: string;
}

export interface AgentLoopProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Loop name. */
  title: string;
  /** Mark before the context label (e.g. the repo host). */
  contextIcon?: ReactNode;
  /** Context label, e.g. "shop · feat/coupons". */
  context?: string;
  /** Iteration counter. */
  iteration?: number;
  stages: AgentLoopStage[];
  /** Backward edges drawn under the stage row. */
  feedback?: AgentLoopFeedback[];
  artifacts?: AgentLoopArtifact[];
  /** Run the loop clock. When false the loop is frozen at `startAt`. */
  autoPlay?: boolean;
  /** Loop seconds at mount (also the frozen position when `autoPlay` is off). */
  startAt?: number;
  /** Controlled loop clock in loop seconds. When set the loop does not tick by itself; the app advances it. */
  now?: number;
  /** Called with the loop clock whenever it changes (every tick while the loop runs its own clock). */
  onNowChange?: (now: number) => void;
  /** Formats the loop clock in the header. Defaults to `42s` / `1m 05s`. */
  formatTime?: (seconds: number) => string;
  /** Formats a token count. Defaults to `842` / `1.4K` / `12K`. */
  formatTokens?: (tokens: number) => string;
  /** Locale of exact numbers in the details. */
  locale?: string;
  /** Formats an exact number in the details. Defaults to `15,400` in `locale`. */
  formatNumber?: (value: number) => string;
  /** Loop seconds per real second. */
  timeScale?: number;
  /** Details popover that is open (controlled). */
  openItem?: AgentLoopOpenItem;
  /** Details popover open at mount. */
  defaultOpenItem?: AgentLoopOpenItem;
  /** Called when a details popover opens or closes. */
  onOpenItemChange?: (item: AgentLoopOpenItem) => void;
  onStageSelect?: (stage: AgentLoopStage) => void;
  onFeedbackSelect?: (id: string, feedback: AgentLoopFeedback) => void;
  /** Fired when a produced artifact is clicked (a pending one only opens its details). */
  onArtifactSelect?: (artifact: AgentLoopArtifact) => void;
  /** Fired once when the last stage finishes. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentLoopLabels>;
}

const defaultLabels: AgentLoopLabels = {
  iteration: (n) => `Iteration ${n}`,
  tokens: (t) => `${t} tokens`,
  running: (name) => `Running · ${name}`,
  done: "Done",
  idle: "Idle",
  waiting: "Waiting for its turn",
  noTokens: "–",
  stageStates: { pending: "pending", running: "running", done: "done" },
  stateNames: { pending: "Queued", running: "Running", done: "Done" },
  stageLabel: ({ name, step, total, state, model, text, time, tokens, tools }) =>
    `${name}${text ? `, ${text}` : ""}${tokens ? `, ${tokens}` : ""}. Step ${step} of ${total}: ${state}${model ? `, ${model}` : ""}.` +
    (time ? ` ${time}.` : "") +
    (tools.length ? ` Tools: ${tools.join(", ")}` : ""),
  step: (step, total) => `Step ${step} of ${total}`,
  stepProgress: "Step progress",
  artifacts: "Artifacts",
  pending: "Pending",
  artifactLabel: (name, stage, ready, detail) => (detail ? `${name}, ${detail}` : `${name}, from ${stage}${ready ? "" : ", pending"}`),
  count: (n) => `${n}×`,
  feedbackLabel: (label, from, to, n, countText) => `${label}, ${countText ?? `${n}×`}: ${from} back to ${to}`,
  close: "Close",
  time: "Time",
  tokensTerm: "Tokens",
  ran: "Ran",
  runs: (n) => `${n}×`,
  notYet: "Not yet",
  tools: "Tools",
  loops: "Loops",
  wentBack: "Went back",
  never: "Never",
};

const fmtTime = (s: number) => {
  const t = Math.floor(s + 1e-6);
  return t < 60 ? `${t}s` : `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, "0")}s`;
};
const fmtTokens = (n: number) =>
  n < 1000 ? `${Math.round(n)}` : n < 10000 ? `${(n / 1000).toFixed(1)}K` : `${Math.round(n / 1000)}K`;

const TICK = 120;
const GAP = 18;
const EDGE_TOP = 30;
const EDGE_STEP = 26;
const POP_W = 264;
const ART_POP_W = 360;
const EASE_GROW = "cubic-bezier(0.32,0.72,0.24,1)";

const badgeTones = {
  success: "bg-[#1f3a2b] text-[#6fd39a]",
  danger: "bg-danger-bg text-danger",
  warning: "bg-warning-bg text-warning",
};

const KEYFRAMES =
  "@keyframes ui-alpc-in{from{opacity:0;transform:scale(.96)}}" +
  "@keyframes ui-alpc-tick{from{opacity:0;transform:translateY(4px)}}" +
  "@keyframes ui-alpc-chip{from{opacity:0;transform:translate(-50%,-50%) scale(.85)}}" +
  "@keyframes ui-alpc-sheen{from{background-position:150% 0}to{background-position:-50% 0}}";

const boxCls =
  "flex shrink-0 items-center justify-center rounded-[4px] bg-[#2c2c2f] ring-card-strong light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.08)]";
const lift =
  "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_3px_0_rgb(0_0_0/0.5),0_4px_10px_-4px_rgb(0_0_0/0.1)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.14),0_1px_1px_-1px_rgb(0_0_0/0.12),0_2px_4px_0_rgb(0_0_0/0.06),0_4px_10px_-4px_rgb(0_0_0/0.1)]";
const sheen =
  "bg-[#242427] light:bg-[#f8f8f8] bg-[linear-gradient(100deg,transparent_30%,rgb(255_255_255/0.03)_50%,transparent_70%)] bg-[length:200%_100%] [box-shadow:0_0_0_0.5px_var(--color-fill)] animate-[ui-alpc-sheen_1.6s_ease-in-out_infinite]";

function Glyph({ glyph, running, size, inset, pitch }: { glyph: AgentLoopGlyph; running: boolean; size: number; inset: number; pitch: number }) {
  const lit = new Set(glyph.cells.map(([x, y]) => `${x}:${y}`));
  return (
    <span aria-hidden className="relative shrink-0" style={{ width: size, height: size }}>
      {[0, 1, 2].flatMap((y) =>
        [0, 1, 2].map((x) => (
          <i
            key={`${x}${y}`}
            className={cn(
              "absolute size-[3px] rounded-[1px]",
              running ? "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]" : !lit.has(`${x}:${y}`) && "opacity-0",
            )}
            style={{
              left: inset + x * pitch,
              top: inset + y * pitch,
              backgroundColor: glyph.color,
              animationDelay: running ? `${(x + y) * 0.12}s` : undefined,
            }}
          />
        )),
      )}
    </span>
  );
}

const Arrow = () => (
  <svg aria-hidden viewBox="0 0 12 12" className="size-3 shrink-0 text-white/50" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 6h7M6.5 3l3 3-3 3" />
  </svg>
);

/** A multi-agent loop (plan → build → QA → …) with feedback edges and the artifacts each stage leaves behind. */
export function AgentLoop({
  title,
  contextIcon,
  context,
  iteration = 1,
  stages,
  feedback = [],
  artifacts = [],
  autoPlay = true,
  startAt = 0,
  now: nowProp,
  onNowChange,
  formatTime = fmtTime,
  formatTokens = fmtTokens,
  locale = "en",
  formatNumber,
  timeScale = 1,
  openItem: openProp,
  defaultOpenItem = null,
  onOpenItemChange,
  onStageSelect,
  onFeedbackSelect,
  onArtifactSelect,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: AgentLoopProps) {
  const text = {
    ...defaultLabels,
    ...labelOverrides,
    stageStates: { ...defaultLabels.stageStates, ...labelOverrides?.stageStates },
    stateNames: { ...defaultLabels.stateNames, ...labelOverrides?.stateNames },
  };
  const fmtNumber = formatNumber ?? ((v: number) => Math.round(v).toLocaleString(locale));
  const total = stages.reduce((a, s) => a + s.duration, 0);
  const [now, setNow] = useControllableState({ value: nowProp, defaultValue: startAt, onChange: onNowChange });
  const ticking = nowProp === undefined;
  useEffect(() => {
    if (!ticking) return;
    setNow(startAt);
    if (!autoPlay) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const t = Math.round((startAt + ((performance.now() - t0) / 1000) * timeScale) * 1e6) / 1e6;
      setNow(Math.min(t, total));
      if (t >= total) window.clearInterval(id);
    }, TICK);
    return () => window.clearInterval(id);
  }, [autoPlay, ticking, startAt, timeScale, total, setNow]);

  const completed = useRef(false);
  useEffect(() => {
    if (now >= total && !completed.current) {
      completed.current = true;
      onComplete?.();
    }
    if (now < total) completed.current = false;
  }, [now, total, onComplete]);

  const rootRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(790);
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const [open, setOpen] = useControllableState<AgentLoopOpenItem>({ value: openProp, defaultValue: defaultOpenItem, onChange: onOpenItemChange });
  const [hover, setHover] = useState<AgentLoopOpenItem>(null);

  let acc = 0;
  const view = stages.map((s, i) => {
    const begin = acc;
    acc += s.duration;
    const p = Math.max(0, Math.min(1, (now - begin) / s.duration));
    const state: StageState = now >= acc ? "done" : now >= begin ? "running" : "pending";
    return { stage: s, i, p, state, elapsed: Math.max(0, Math.min(s.duration, now - begin)), tokens: Math.round(s.tokens * p) };
  });
  const active = view.find((v) => v.state === "running");
  const totalTokens = view.reduce((a, v) => a + v.tokens, 0);

  const n = stages.length;
  const colW = (width - GAP * (n - 1)) / n;
  const cx = (i: number) => i * (colW + GAP) + colW / 2;
  const idx = (id: string) => stages.findIndex((s) => s.id === id);
  const nameOf = (id: string) => stages[idx(id)]?.name ?? id;
  const edges = feedback
    .map((f) => ({ ...f, key: `${f.from}-${f.to}`, a: idx(f.from), b: idx(f.to) }))
    .filter((f) => f.a >= 0 && f.b >= 0)
    .sort((p, q) => Math.abs(p.a - p.b) - Math.abs(q.a - q.b));
  const ends = (e: { a: number; b: number }, k: number) => {
    const back = e.a > e.b;
    return { x0: cx(e.a) + (back ? 14 : -14), x1: cx(e.b) + (back ? -1 : 1) * (14 + 10 * k) };
  };
  const rowH = 92;
  const loopH = edges.length ? EDGE_TOP + EDGE_STEP * (edges.length - 1) + 14 : 0;

  const focus = hover ?? open;
  const focusStage = focus?.kind === "stage" ? focus.id : null;
  const focusEdge = focus?.kind === "feedback" ? edges.find((e) => e.key === focus.id) : undefined;
  const lit = focusStage != null || focusEdge != null;
  const edgeOn = (e: (typeof edges)[number]) =>
    focusStage ? e.from === focusStage || e.to === focusStage : focusEdge ? e.key === focusEdge.key : false;
  const stageOn = (id: string) => (focusEdge ? id === focusEdge.from || id === focusEdge.to : true);
  const artOn = (a: AgentLoopArtifact) =>
    focusStage ? a.stageId === focusStage : focusEdge ? a.stageId === focusEdge.from || a.stageId === focusEdge.to : true;

  const same = (a: AgentLoopOpenItem, b: AgentLoopOpenItem) => !!a && !!b && a.kind === b.kind && a.id === b.id;
  const toggle = (item: NonNullable<AgentLoopOpenItem>) => setOpen((prev) => (same(prev, item) ? null : item));
  const hoverProps = (item: NonNullable<AgentLoopOpenItem>) => ({
    onPointerEnter: () => setHover(item),
    onPointerLeave: () => setHover((h) => (same(h, item) ? null : h)),
    onFocus: () => setHover(item),
    onBlur: () => setHover((h) => (same(h, item) ? null : h)),
  });

  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const place = useCallback(() => {
    const root = rootRef.current;
    if (!root || !open) return setPos(null);
    const trigger = root.querySelector<HTMLElement>(`[data-loop-item="${open.kind}:${CSS.escape(open.id)}"]`);
    if (!trigger) return setPos(null);
    const r = root.getBoundingClientRect();
    const t = trigger.getBoundingClientRect();
    const w = open.kind === "artifact" ? ART_POP_W : POP_W;
    const left = Math.max(0, Math.min(root.scrollWidth - w, t.left - r.left + root.scrollLeft + t.width / 2 - w / 2));
    setPos(
      open.kind === "artifact"
        ? { left, bottom: r.height - (t.top - r.top) + 8 }
        : { left, top: t.bottom - r.top + 8.5 },
    );
  }, [open]);
  useLayoutEffect(place, [place, width]);

  const popRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (!t || popRef.current?.contains(t) || t.closest?.("[data-loop-item]")) return;
      setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const trigger = rootRef.current?.querySelector<HTMLElement>(`[data-loop-item="${open.kind}:${CSS.escape(open.id)}"]`);
      setOpen(null);
      trigger?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  const stateText = (v: (typeof view)[number]) =>
    v.state === "pending" ? (v.stage.waitingText ?? text.waiting) : v.state === "running" ? v.stage.runningText : v.stage.doneText;
  const runsInto = (id: string) => 1 + feedback.filter((f) => f.to === id).reduce((a, f) => a + (f.count ?? 0), 0);

  const popHead = (badge: ReactNode, aside: ReactNode) => (
    <div className="flex h-5 items-center gap-1.5">
      {badge}
      {aside}
      <button
        type="button"
        aria-label={text.close}
        onClick={() => setOpen(null)}
        className="-mr-1 ml-auto flex size-[22px] items-center justify-center rounded-md text-white/50 outline-none transition-colors hover:bg-white/8 focus-visible:ring-2 focus-visible:ring-white/30"
      >
        <svg aria-hidden viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
          <path d="M3 3l6 6M9 3 3 9" />
        </svg>
      </button>
    </div>
  );
  const pill = (state: StageState | "neutral", label: string) => (
    <span
      className={cn(
        "flex h-[18px] items-center rounded-[5px] px-1.5 text-[11px] font-medium tracking-[-0.15px]",
        state === "done" && "bg-[#46c878]/14 text-[#6fd398]",
        state === "running" && "bg-[#4d8dff]/14 text-[#7fb0ff]",
        (state === "pending" || state === "neutral") && "text-white/50 light:text-black/60 ring-inset-soft",
      )}
    >
      {label}
    </span>
  );

  const renderPopover = () => {
    if (!open || !pos) return null;
    let body: ReactNode = null;
    let label = "";
    if (open.kind === "stage") {
      const v = view.find((x) => x.stage.id === open.id);
      if (!v) return null;
      const s = v.stage;
      const loops = edges.filter((e) => e.from === s.id || e.to === s.id);
      label = s.name;
      body = (
        <>
          {popHead(pill(v.state, text.stateNames[v.state]), <span className="text-[12px] leading-4 tracking-[-0.15px] text-white/50 light:text-black/60">{text.step(v.i + 1, n)}</span>)}
          <p className="text-[13px] font-medium leading-[18px] tracking-[-0.15px] text-white">{s.name}</p>
          <p className="flex h-4 items-center gap-1.5 text-[12px] leading-4 tracking-[-0.15px]">
            {s.glyph ? <Glyph glyph={s.glyph} running={v.state === "running"} size={16} inset={2} pitch={4.5} /> : s.icon && <span className="flex size-4 items-center justify-center">{s.icon}</span>}
            {s.role && <span className="text-white/90">{s.role}</span>}
            {s.agentIcon && <span className={cn(boxCls, "size-4 text-white/90 [&>svg]:size-2.5")}>{s.agentIcon}</span>}
            {s.model && <span className="text-white/50 light:text-black/60">{s.model}</span>}
          </p>
          {v.state !== "pending" && <p className="truncate text-[12px] leading-4 tracking-[-0.15px] text-white/62">{stateText(v)}</p>}
          {s.toolLabels && s.toolLabels.length > 0 && (
            <ul aria-label={text.tools} className="flex flex-col gap-1">
              {s.toolLabels.map((t, k) => (
                <li key={t} className="flex h-4 items-center gap-1.5 text-[12px] leading-4 tracking-[-0.15px] text-white/90">
                  <span className={cn(boxCls, "size-4 text-white/90 [&>svg]:size-2.5")}>{s.tools?.[k]}</span>
                  <span className="truncate">{t}</span>
                </li>
              ))}
            </ul>
          )}
          <dl className="grid grid-cols-3 gap-x-1.5 border-t border-white/8 pt-2 tracking-[-0.15px]">
            {[
              [text.time, v.state === "pending" ? text.noTokens : formatTime(v.state === "done" ? s.duration : v.elapsed)],
              [text.tokensTerm, v.state === "pending" ? text.noTokens : fmtNumber(v.tokens)],
              [text.ran, v.state === "pending" ? text.notYet : text.runs(runsInto(s.id))],
            ].map(([dt, dd]) => (
              <div key={dt}>
                <dt className="text-[11px] leading-[14px] text-white/50 light:text-black/60">{dt}</dt>
                <dd className="text-[12px] font-medium leading-4 tabular-nums text-white/90">{dd}</dd>
              </div>
            ))}
          </dl>
          {loops.length > 0 && (
            <ul aria-label={text.loops} className="flex flex-col gap-1 border-t border-white/8 pt-2">
              {loops.map((e) => (
                <li key={e.key} className="flex h-4 items-center gap-[5px] text-[12px] leading-4 tracking-[-0.15px] text-white/90">
                  <span>{nameOf(e.from)}</span>
                  <Arrow />
                  <span>{nameOf(e.to)}</span>
                  <span className="ml-auto tabular-nums text-white/50 light:text-black/60">{text.count(e.count ?? 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      );
    } else if (open.kind === "feedback") {
      const e = edges.find((x) => x.key === open.id);
      if (!e) return null;
      const c = e.count ?? 0;
      label = e.label;
      body = (
        <>
          {popHead(<span className="flex h-[18px] items-center rounded-[5px] bg-white/8 px-1.5 text-[11px] tracking-[-0.15px] text-white/62">{text.wentBack}</span>, <span className="text-[12px] leading-4 tracking-[-0.15px] text-white/50 light:text-black/60">{c === 0 ? text.never : text.count(c)}</span>)}
          <p className="text-[13px] font-medium leading-[18px] tracking-[-0.15px] text-white">{e.label}</p>
          <p className="flex h-4 items-center gap-[5px] text-[12px] font-medium leading-4 tracking-[-0.15px] text-white/90">
            <span>{nameOf(e.from)}</span>
            <Arrow />
            <span>{nameOf(e.to)}</span>
          </p>
        </>
      );
    } else {
      const a = artifacts.find((x) => x.id === open.id);
      if (!a) return null;
      const ready = view.find((v) => v.stage.id === a.stageId)?.state === "done";
      label = a.name;
      body = (
        <>
          {popHead(pill("neutral", a.kind), null)}
          <p className="text-[13px] font-medium leading-[18px] tracking-[-0.15px] text-white">{a.name}</p>
          {a.description && <p className="truncate text-[12px] leading-4 tracking-[-0.15px] text-white/62">{a.description}</p>}
          <span className={cn("relative mt-0.5 block aspect-[16/10] overflow-hidden rounded-[8px]", ready ? "bg-[#242427] [box-shadow:0_0_0_0.5px_var(--color-fill)] light:bg-[#f8f8f8]" : sheen)}>
            {ready && a.preview}
          </span>
        </>
      );
    }
    return (
      <div
        ref={popRef}
        role="dialog"
        aria-label={label}
        className={cn(
          "absolute z-10 flex flex-col gap-2 rounded-[8px] bg-surface px-2.5 pb-[11px] pt-2.5 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6)]",
          open.kind === "artifact" ? "w-[360px] [--pop-y:3px]" : "w-[264px] [--pop-y:-3px]",
          "animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.98]",
        )}
        style={{ left: pos.left, top: pos.top, bottom: pos.bottom }}
      >
        {body}
      </div>
    );
  };

  return (
    <section
      {...props}
      ref={rootRef}
      aria-label={title}
      className={cn(
        "@container relative w-[52.375rem] max-w-full overflow-x-auto rounded-[14px] bg-surface px-6 pb-6 pt-[22px] tracking-[-0.15px] ring-card-soft",
        className,
      )}
    >
      <style href="ui-agent-loop-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      <header className="flex h-5 items-center justify-between gap-3 @max-[49.2rem]:min-w-[49.25rem]">
        <span className="flex min-w-0 items-center gap-2">
          <b className="text-[13px] font-medium leading-4 text-white">{title}</b>
          {contextIcon && <span className={cn(boxCls, "size-4 text-white [&>svg]:size-2.5")}>{contextIcon}</span>}
          {context && <span className="-ml-0.5 truncate text-[12px] leading-[15px] text-white/50 light:text-black/60">{context}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-2.5 text-[12px] leading-[15px] text-white/50 light:text-black/60">
          <span className="tabular-nums">{text.iteration(iteration)}</span>
          <span className="tabular-nums" role="timer">
            {formatTime(now)}
          </span>
          <span className="tabular-nums">{text.tokens(formatTokens(totalTokens))}</span>
          <span
            role="status"
            className={cn(
              "ml-0.5 flex h-5 items-center gap-[5px] rounded-[5px] px-[7px] font-medium",
              active ? "bg-[#4d8dff]/14 text-[#7fb0ff] light:text-[#0a62ad]" : now >= total ? "bg-[#46c878]/14 text-[#6fd398]" : "text-white/50 ring-inset-soft",
            )}
          >
            <span className={cn("size-1.5 rounded-[50%] bg-current", active && "animate-[ui-pulse_1.6s_ease-in-out_infinite]")} />
            {active ? text.running(active.stage.name) : now >= total ? text.done : text.idle}
          </span>
        </span>
      </header>

      <div className="relative mt-6 @max-[49.2rem]:min-w-[49.25rem]" style={{ height: rowH + loopH }}>
        <svg aria-hidden className="pointer-events-none absolute inset-x-0 top-0 overflow-visible text-white/62" width="100%" height={rowH + loopH}>
          {view.slice(0, -1).map((v, i) => {
            const mid = i * (colW + GAP) + colW + GAP / 2;
            const on = focusStage != null && v.state === "done" && (stages[i].id === focusStage || stages[i + 1].id === focusStage);
            return (
              <g key={v.stage.id} className={cn("transition-colors duration-200", on ? "text-white/50 light:text-black/60" : "text-white/18")}>
                <path d={`M${mid - 2.75} 42L${mid + 2.75} 46L${mid - 2.75} 50Z`} fill="currentColor" />
              </g>
            );
          })}
          {edges.map((e, k) => {
            const { x0, x1 } = ends(e, k);
            const y = rowH + EDGE_TOP + EDGE_STEP * k;
            const d = e.a > e.b ? -1 : 1;
            const on = edgeOn(e);
            return (
              <g
                key={e.key}
                className={cn(
                  "[transition:color_0.28s_ease,opacity_0.28s_ease]",
                  on ? "text-white/56" : "text-white/18",
                  lit && !on && "opacity-30",
                )}
              >
                <path d={`M${x0} ${rowH + 6}V${y - 4}q0 4 ${4 * d} 4H${x1 - 4 * d}q${4 * d} 0 ${4 * d} -4V${rowH + 6}`} fill="none" stroke="currentColor" />
                <path
                  d={`M${x1 - 3.5} ${rowH + 12}L${x1} ${rowH + 6}L${x1 + 3.5} ${rowH + 12}Z`}
                  fill="currentColor"
                  className="animate-[ui-fade_0.24s_ease_backwards]"
                  style={{ animationDelay: `${0.76 + 0.05 * k}s` }}
                />
              </g>
            );
          })}
        </svg>

        <div ref={rowRef} className="relative flex" style={{ gap: GAP }}>
          {view.map((v) => {
            const { stage, state, p, i } = v;
            const item = { kind: "stage" as const, id: stage.id };
            const pending = state === "pending";
            const on = focusStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                data-loop-item={`stage:${stage.id}`}
                {...hoverProps(item)}
                onClick={() => {
                  toggle(item);
                  onStageSelect?.(stage);
                }}
                aria-current={state === "running" ? "step" : undefined}
                aria-description={text.stageStates[state]}
                aria-haspopup="dialog"
                aria-expanded={same(open, item)}
                aria-label={text.stageLabel({
                  name: stage.name,
                  step: i + 1,
                  total: n,
                  state: text.stateNames[state],
                  model: stage.model,
                  text: stateText(v),
                  time: pending ? undefined : formatTime(state === "done" ? stage.duration : v.elapsed),
                  tokens: pending ? undefined : text.tokens(formatTokens(v.tokens)),
                  tools: stage.toolLabels ?? [],
                })}
                className={cn(
                  "relative flex h-[92px] min-w-0 flex-1 flex-col items-stretch rounded-[10px] px-3 pt-[13px] text-left outline-none [transition:box-shadow_0.2s_ease,background-color_0.3s_ease,opacity_0.28s_ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40",
                  "animate-[ui-alpc-in_0.36s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                  pending ? "bg-[#242427] [box-shadow:0_0_0_0.5px_var(--color-fill)] light:bg-[#f8f8f8]" : "bg-[#2c2c2f] light:bg-[#fff]",
                  state === "done" && (on ? lift : "ring-card-soft"),
                  state === "running" &&
                    cn(lift, "bg-[radial-gradient(90%_130%_at_0%_0%,rgb(77_141_255/0.12),transparent_60%),radial-gradient(70%_90%_at_100%_100%,rgb(77_141_255/0.04),transparent_70%),linear-gradient(180deg,rgb(255_255_255/0.03),transparent_50%)] [background-position:0_0,0_0,0_0]"),
                  focusEdge && !stageOn(stage.id) && "opacity-45",
                )}
                style={{ animationDelay: `${0.06 * (i + 1)}s` }}
              >
                <span className="flex h-4 items-center gap-[7px]">
                  <span className={cn("flex size-3.5 shrink-0 items-center justify-center", pending && "opacity-45")}>
                    {stage.glyph ? <Glyph glyph={stage.glyph} running={state === "running"} size={14} inset={1.5} pitch={4} /> : stage.icon}
                  </span>
                  <span className={cn("text-[13px] font-medium leading-4", pending ? "text-white/50 light:text-black/60" : "text-white")}>{stage.name}</span>
                  {stage.agentIcon && (
                    <span className={cn(boxCls, "size-4 text-white [&>svg]:size-2.5", pending && "opacity-45")}>
                      {stage.agentIcon}
                    </span>
                  )}
                  <span className="ml-auto flex shrink-0 items-center">
                    {state === "done" && (
                      <svg aria-hidden width="14" height="12" viewBox="0 0 14 12" className="text-white/50">
                        <circle cx="7" cy="6" r="5.5" fill="currentColor" />
                        <path d="m4.6 6.1 1.7 1.7 3.1-3.4" fill="none" stroke="#2c2c2f" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                    {pending && (
                      <svg aria-hidden width="14" height="12" viewBox="0 0 14 12" className="text-white/34">
                        <circle cx="7" cy="6" r="5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2.2" />
                      </svg>
                    )}
                  </span>
                </span>{" "}
                {/* AA on the card fill: white/47 on the pending #242427, white/49 on #2c2c2f */}
                <span className={cn("mt-[7px] block h-[15px] truncate text-[12px] leading-[15px]", pending ? "text-white/50 light:text-black/60" : "text-white/49")}>{stateText(v)}</span>{" "}
                <span className="mt-[7px] flex h-4 items-center justify-between">
                  <span className={cn("text-[11px] leading-[14px] tabular-nums", pending ? "text-white/50 light:text-black/60" : "text-white/49")}>
                    {pending ? text.noTokens : text.tokens(formatTokens(v.tokens))}
                  </span>
                  {stage.tools && stage.tools.length > 0 && (
                    <span className="flex items-center">
                      {stage.tools.map((t, k) => {
                        const big = k > 0 && k === stage.tools!.length - 1;
                        return (
                          <span
                            key={k}
                            className={cn(
                              boxCls,
                              big ? "-ml-[4.5px] size-[17px] [&>svg]:size-[10.5px]" : cn("size-4 [&>svg]:size-2.5", k > 0 && "-ml-[4.5px]"),
                              "text-white",
                              pending && "opacity-45",
                            )}
                          >
                            {t}
                          </span>
                        );
                      })}
                    </span>
                  )}
                </span>
                {state === "running" && (
                  <span
                    aria-hidden
                    className="absolute inset-x-[11px] top-20 h-1 overflow-hidden rounded-[2px] bg-[#4d8dff]/9 light:bg-[#ebf3fd]"
                  >
                    <i
                      className="block h-full rounded-[2px] bg-[linear-gradient(90deg,rgb(77_141_255/0.25),rgb(77_141_255))] [box-shadow:inset_0_0_0_0.5px_rgb(77_141_255/0.51)] transition-[width] duration-[600ms] ease-grow"
                      style={{ width: `${p * 100}%` }}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {edges.map((e, k) => {
          const { x0, x1 } = ends(e, k);
          const item = { kind: "feedback" as const, id: e.key };
          const on = edgeOn(e);
          const c = e.count ?? 0;
          return (
            <button
              key={e.key}
              type="button"
              data-loop-item={`feedback:${e.key}`}
              {...hoverProps(item)}
              onClick={() => {
                toggle(item);
                onFeedbackSelect?.(e.key, { from: e.from, to: e.to, label: e.label, count: e.count });
              }}
              aria-haspopup="dialog"
              aria-expanded={same(open, item)}
              aria-label={text.feedbackLabel(e.label, nameOf(e.from), nameOf(e.to), c, text.count(c))}
              className={cn(
                "absolute flex h-5 items-center gap-[5px] whitespace-nowrap rounded-[10px] bg-[#2c2c2f] px-[7px] light:bg-[#fff] text-[11px] leading-[14px] outline-none [transform:translate(-50%,-50%)] [transition:box-shadow_0.2s_ease,opacity_0.28s_ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40",
                "animate-[ui-alpc-chip_0.3s_cubic-bezier(0.32,0.72,0.24,1)_0.76s_backwards]",
                c > 0 ? "text-warning" : "text-white/49",
                on && focusEdge ? lift : "ring-card-soft",
                lit && !on && (focusEdge || open?.kind === "stage") && "opacity-35",
              )}
              style={{ left: (x0 + x1) / 2, top: rowH + EDGE_TOP + EDGE_STEP * k }}
            >
              <span>{e.label}</span>{" "}
              <span key={c} className="font-medium tabular-nums animate-[ui-alpc-tick_0.42s_cubic-bezier(0.32,0.72,0.24,1)]">
                {text.count(c)}
              </span>
            </button>
          );
        })}
      </div>

      {artifacts.length > 0 && (
        <div className="mt-6 border-t border-white/8 @max-[49.2rem]:min-w-[49.25rem]">
          <h4 className="mt-5 flex h-5 items-center gap-1.5 text-[12px] font-medium leading-[15px] text-white/90">
            {text.artifacts}
            <span className="font-normal tabular-nums text-white/50 light:text-black/60">{artifacts.length}</span>
          </h4>
          <ul className="mt-[10.5px] grid gap-2.5" style={{ gridTemplateColumns: `repeat(${artifacts.length}, minmax(0, 1fr))` }}>
            {artifacts.map((a, k) => {
              const owner = view.find((v) => v.stage.id === a.stageId);
              const ready = owner?.state === "done";
              const item = { kind: "artifact" as const, id: a.id };
              const stageName = owner?.stage.name ?? a.stageId;
              return (
                <li
                  key={a.id}
                  className="min-w-0 animate-[ui-alpc-in_0.36s_cubic-bezier(0.32,0.72,0.24,1)_backwards]"
                  style={{ animationDelay: `${0.3 + 0.05 * k}s` }}
                >
                  <button
                    type="button"
                    data-loop-item={`artifact:${a.id}`}
                    onClick={() => {
                      toggle(item);
                      if (ready) onArtifactSelect?.(a);
                    }}
                    aria-haspopup="dialog"
                    aria-expanded={same(open, item)}
                    aria-label={text.artifactLabel(a.name, stageName, ready, `${ready ? a.kind : text.pending} · ${stageName}${ready && a.badge ? `, ${a.badge}` : ""}`)}
                    className={cn(
                      "relative block w-full rounded-xl p-1 pb-2 text-left outline-none [transition:background-color_0.16s_ease,opacity_0.28s_ease] hover:bg-white/7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40",
                      same(open, item) && "bg-white/7",
                      lit && !artOn(a) && "opacity-40",
                    )}
                  >
                    <span className={cn("relative block h-[89px] overflow-hidden rounded-[8px]", ready ? "bg-[#242427] [box-shadow:0_0_0_0.5px_var(--color-fill)] light:bg-[#f8f8f8]" : sheen)}>
                      {ready && (
                        <span className="absolute inset-0 animate-[ui-fade_0.4s_ease_both]">
                          {a.preview}
                        </span>
                      )}
                    </span>
                    <span className="mt-[11px] flex h-4 items-start gap-1.5 px-0.5">
                      {a.icon && <span className={cn(boxCls, "size-4 text-white/62 [&>svg]:size-2.5")}>{a.icon}</span>}
                      <span className="truncate text-[12px] font-medium leading-[15px] text-white/90">{a.name}</span>
                    </span>{" "}
                    <span className="mt-1 block truncate px-0.5 text-[11px] leading-[14px] text-white/50 light:text-black/60">
                      {ready ? a.kind : text.pending} · {stageName}
                    </span>
                    {ready && a.badge && (
                      <>
                        {" "}
                        <span className={cn("absolute right-[0.625rem] top-[0.625rem] animate-[ui-fade_0.4s_ease_both] rounded-[0.25rem] px-[0.3125rem] text-[0.6875rem] font-medium leading-4", badgeTones[a.badgeTone ?? "success"])}>
                          {a.badge}
                        </span>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {renderPopover()}
    </section>
  );
}
