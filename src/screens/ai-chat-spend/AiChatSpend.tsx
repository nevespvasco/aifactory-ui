/**
 * Screen: AI spend chat. Collapsed rail + centred thread: a spend answer (stat tiles, stacked bar chart) followed by
 * a savings plan answer (levers with sliders + a switch, forecast chart). Self-playing (autoPlay) like the recording.
 * Reuses: _shared/{chat-screens (CenterChat), chat-thread, use-sim-clock}, @/components/{switch,badge}, radix-ui Slider.
 * Gaps: RevenueChat block cannot show the levers / forecast, so the thread pieces are in _shared/chat-thread.
 * Wiring: `shell` (rail), `composer` (a full ChatComposer config: `onSubmit`, `value` / `onValueChange`...), message actions,
 * lever state (`x` / `defaultX` / `onXChange`), `locale` / `currency` / `formatAmount`, `labels`.
 */
// api-audit-ignore format the default amount formatter keeps the original "$12.3K" output; apps pass `locale` + `currency` or `formatAmount`.
import { useId, type ReactNode } from "react";
import { Slider } from "radix-ui";
import { Badge } from "@/components/badge";
import { Switch } from "@/components/switch";
import type { ChatComposerProps } from "@/components/chat-composer";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import type { AppShellProps, ScreenShellExtras } from "../_layouts";
import { CenterChat } from "../_shared/chat-screens";
import { AnswerRow, FollowUps, Hint, SourcesBar, StatTiles, ThreadScroll, UserBubble, type SourcesBarLabels, type Tile } from "../_shared/chat-thread";
import { useSimClock } from "../_shared/use-sim-clock";

export interface SpendBar {
  label: string;
  icon: ReactNode;
  total: string;
  /** Stacked segments, bottom to top (in thousands). */
  segments: number[];
  colors: string[];
}
export interface SpendLever {
  id: string;
  title: string;
  hint: string;
  /** Saving at the default setting, in thousands. */
  saving: number;
  /** "40%" style label, when the lever is a slider. */
  value?: number;
  /** Toggle lever (no slider). */
  toggle?: boolean;
}
/** Where an amount is shown; `formatAmount` receives it with the value in thousands. */
export type SpendAmountKind =
  /** Tick of the bar chart's y-axis ("$20k"; 0 is "$0"). */
  | "barAxis"
  /** Tick of the forecast chart's y-axis ("$40K"). */
  | "forecastAxis"
  /** Saving next to a lever, negative ("−$6.1K"), one decimal. */
  | "lever"
  /** Value of the "with the plan" / "you save" tiles once a lever moved, one decimal. */
  | "tile";

/** UI text of the spend screen that is not data. */
export interface AiChatSpendLabels {
  /** Accessible names of the message actions under each answer. */
  sourcesBar: Partial<SourcesBarLabels>;
}

/** Which answer a message action belongs to. */
export type SpendAnswerId = "spend" | "plan";

/** Lever state passed to `onTurnIntoRules`. */
export interface SpendPlanState {
  /** Slider value per lever id (0-100). */
  values: Record<string, number>;
  /** On / off per toggle lever id. */
  toggles: Record<string, boolean>;
  /** Total saving of the current setting, in thousands. */
  saving: number;
}

export interface AiChatSpendProps {
  /** Rail props (see `railShell`); also accepts `navLabels`, `sectionLabels`, `brandIcon`, `onBrandClick`. */
  shell: Omit<AppShellProps, "children"> & ScreenShellExtras;
  /** The docked composer. Pass `onSubmit`, `value` / `onValueChange`... to let the app send a message. */
  composer: ChatComposerProps;
  /** Extra classes on the root. */
  className?: string;
  /** Override the screen's fixed text. */
  labels?: Partial<AiChatSpendLabels>;
  /** Locale of the amounts the screen computes and the axis ticks (used with `currency`). */
  locale?: string;
  /** ISO currency code. With `locale` or `currency` the amounts are formatted with Intl (compact, e.g. "13.1K"); otherwise "$12.3K". */
  currency?: string;
  /** Formats an amount in thousands; wins over `locale` / `currency`. */
  formatAmount?: (thousands: number, kind: SpendAmountKind) => string;
  /**
   * The plan's now / saving in thousands. Without it they are parsed from `planTiles.now.value` / `planTiles.save.value`,
   * which only works for "$12.3K" style text.
   */
  planAmounts?: { now: number; save: number };
  /** Slider value per lever id (controlled). */
  leverValues?: Record<string, number>;
  /** Initial slider values; each lever's `value` (or 100) by default. */
  defaultLeverValues?: Record<string, number>;
  /** Called with the next slider values when a slider moves. */
  onLeverValuesChange?: (values: Record<string, number>) => void;
  /** On / off per toggle lever id (controlled). */
  leverToggles?: Record<string, boolean>;
  /** Initial toggle state; every toggle lever is on by default. */
  defaultLeverToggles?: Record<string, boolean>;
  /** Called with the next toggle state when a switch flips. */
  onLeverTogglesChange?: (toggles: Record<string, boolean>) => void;
  /** Called with the lever id, its new value (number for a slider, boolean for a switch) and the lever. */
  onLeverChange?: (id: string, value: number | boolean, lever: SpendLever) => void;
  /** Called with a source chip's text and the answer it belongs to. Makes the chips buttons. */
  onSourceSelect?: (source: string, answer: SpendAnswerId) => void;
  /** Called by the copy / download / good answer / regenerate actions under an answer. */
  onMessageAction?: (action: "copy" | "download" | "goodAnswer" | "regenerate", answer: SpendAnswerId) => void;
  userQuestion: string;
  answer: string;
  tiles: Tile[];
  chart: { period: string; total: string; growth: string; yTicks: number[]; bars: SpendBar[]; hint: string };
  from: string;
  sources: string[];
  followUps: string[];
  followUpQuestion: string;
  reading: ReactNode;
  planAnswer: { lead: string; rest: string };
  planTiles: { now: Tile; plan: Tile; save: Tile };
  levers: SpendLever[];
  forecast: { title: string; series: [string, string]; xLabels: string[]; yTicks: number[]; today: number[]; plan: number[]; summary: ReactNode; cta: string };
  planSources: string[];
  planFollowUps: string[];
  /** Play the timeline (second question at ~3s, plan answer at ~4.4s). */
  autoPlay?: boolean;
  /** Frozen time in seconds when autoPlay is off. */
  time?: number;
  onAsk?: (q: string) => void;
  /** Called by the forecast's call-to-action with the current lever setting. */
  onTurnIntoRules?: (plan: SpendPlanState) => void;
}

type AmountFormat = (thousands: number, kind: SpendAmountKind) => string;

/** Default formatter: the recording's "$12.3K" text. */
const plainAmount: AmountFormat = (v, kind) => {
  if (kind === "barAxis") return v === 0 ? "$0" : `$${v}k`;
  if (kind === "forecastAxis") return `$${v}K`;
  return `${v < 0 ? "−" : ""}$${Math.abs(v).toFixed(1)}K`;
};

/** The amount formatter for the `locale` / `currency` / `formatAmount` props. */
function makeFormat(locale?: string, currency?: string, custom?: AmountFormat): AmountFormat {
  if (custom) return custom;
  if (locale === undefined && currency === undefined) return plainAmount;
  return (v, kind) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency ?? "USD",
      notation: "compact",
      maximumFractionDigits: kind === "lever" || kind === "tile" ? 1 : 0,
      minimumFractionDigits: kind === "lever" || kind === "tile" ? 1 : 0,
    }).format(v * 1000);
}

const T = { q2: 3.0, reading: 3.3, typing: 4.0, typed: 4.7, plan: 4.9 };
const COL = 732;
/** Narrow content: the composer's approval toggle keeps only its icon so the row fits. */
const COMPOSER_NARROW = "@max-[26rem]/main:[&_button[aria-pressed]]:gap-0 @max-[26rem]/main:[&_button[aria-pressed]]:text-[0px]";
/** Below 50rem of content width the 732px thread column follows its parent; message action rows wrap. */
const THREAD_NARROW = cn("@max-[50rem]/main:[&>div]:max-w-full", "@max-[34rem]/main:[&_div.mt-4.flex.items-center.gap-2]:flex-wrap");

function BarCard({ c, fmt }: { c: AiChatSpendProps["chart"]; fmt: AmountFormat }) {
  const hi = c.yTicks[0] ?? 1, lo = c.yTicks[c.yTicks.length - 1] ?? 0;
  const top = 65, bottom = 257.7, L = 61, R = COL - 15;
  const y = (v: number) => bottom - ((v - lo) / (hi - lo || 1)) * (bottom - top);
  const slot = (R - L) / Math.max(1, c.bars.length);
  return (
    <>
      <figure className="relative mt-[0.9375rem] h-[18.625rem] rounded-xl border border-line bg-[#1b1b1d]">
        <figcaption className="absolute left-[0.875rem] top-[0.875rem] flex h-6 items-center gap-2 text-[0.875rem] text-muted @max-[34rem]/main:right-3.5 @max-[34rem]/main:h-auto @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-y-1">
          {c.period}
          <span className="font-medium text-fg">{c.total}</span>
          <Badge variant="success" size="md">{c.growth}</Badge>
        </figcaption>
        <svg viewBox={`0 0 ${COL} 298`} className="absolute inset-0 size-full" role="img" aria-label={c.hint}>
          {c.yTicks.map((v) => (
            <g key={v}>
              <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#2c2c2f" />
              <text x="14" y={y(v) + 4} fontSize="13" fill="#6f6f75">{fmt(v, "barAxis")}</text>
            </g>
          ))}
          {c.bars.map((b, i) => {
            const cx = L + slot * i + slot / 2;
            const sum = b.segments.reduce((a, s) => a + s, 0);
            let acc = 0;
            return (
              <g key={b.label}>
                {b.segments.map((s, k) => {
                  const y1 = y(acc + s), y0 = y(acc);
                  acc += s;
                  return <rect key={k} x={cx - 31} width="62" y={y1} height={Math.max(1.5, y0 - y1 - 1.5)} fill={b.colors[k]} />;
                })}
                <text x={cx} y={y(sum) - 10} fontSize="13" fill="#8a8a90" textAnchor="middle">{b.total}</text>
                <foreignObject x={cx - 50} y="268" width="100" height="22">
                  <div className="flex h-[1.375rem] items-center justify-center gap-1.5 text-[0.84375rem] text-[#9b9ba0] [&_svg]:size-3">
                    {b.icon}
                    {b.label}
                  </div>
                </foreignObject>
              </g>
            );
          })}
        </svg>
      </figure>
      <Hint>{c.hint}</Hint>
    </>
  );
}

function Lever({ l, value, onValue, saving, on, onToggle }: { l: SpendLever; value: number; onValue: (v: number) => void; saving: string; on: boolean; onToggle: (v: boolean) => void }) {
  return (
    <li className="px-4 py-2.5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[0.875rem] font-medium leading-5 text-fg">{l.title}</p>
          <p className="text-[0.8125rem] leading-[1.125rem] text-muted">{l.hint}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[0.8125rem] text-danger">{saving}</span>
          {l.toggle && <Switch size="sm" checked={on} onCheckedChange={onToggle} aria-label={l.title} className="data-[state=checked]:bg-[#2a7de1] data-[state=checked]:hover:bg-[#3b8cf0]" />}
        </div>
      </div>
      {!l.toggle && (
        <div className="mt-2 flex items-center gap-3">
          <Slider.Root value={[value]} onValueChange={([v]) => onValue(v ?? 0)} max={100} step={1} className="relative flex h-4 flex-1 touch-none items-center">
            <Slider.Track className="relative h-[0.1875rem] grow rounded-full bg-raised">
              <Slider.Range className="absolute h-full rounded-full bg-[#2a7de1]" />
            </Slider.Track>
            <Slider.Thumb aria-label={l.title} className="block size-3.5 rounded-full bg-white shadow-card outline-none focus-visible:ring-2 focus-visible:ring-info" />
          </Slider.Root>
          <span className="w-9 text-right text-[0.8125rem] text-muted">{value}%</span>
        </div>
      )}
    </li>
  );
}

interface PlannerProps extends AiChatSpendProps {
  fmt: AmountFormat;
  vals: Record<string, number>;
  setVals: (next: (prev: Record<string, number>) => Record<string, number>) => void;
  toggles: Record<string, boolean>;
  setToggles: (next: (prev: Record<string, boolean>) => Record<string, boolean>) => void;
}

function Planner(p: PlannerProps) {
  const { fmt, vals, setVals, toggles, setToggles } = p;
  const areaId = useId();
  const savingOf = (l: SpendLever) => (l.toggle ? ((toggles[l.id] ?? true) ? l.saving : 0) : (l.saving * (vals[l.id] ?? 0)) / (l.value ?? 100));
  const total = p.levers.reduce((a, l) => a + savingOf(l), 0);
  const base = p.levers.reduce((a, l) => a + l.saving, 0);
  const ratio = base ? total / base : 1;
  const pristine = Math.abs(ratio - 1) < 1e-9;
  const saveNum = p.planAmounts?.save ?? parseFloat(p.planTiles.save.value.replace(/[^0-9.]/g, ""));
  const nowNum = p.planAmounts?.now ?? parseFloat(p.planTiles.now.value.replace(/[^0-9.]/g, ""));
  const saveShown = pristine ? p.planTiles.save.value : fmt(saveNum * ratio, "tile");
  const planShown = pristine ? p.planTiles.plan.value : fmt(nowNum - saveNum * ratio, "tile");
  const f = p.forecast;
  const W = 732, H = 214, L = 40, R = W - 15, top = 40, bottom = 170;
  const hi = f.yTicks[0] ?? 1, lo = f.yTicks[f.yTicks.length - 1] ?? 0;
  const x = (i: number) => L + (i / Math.max(1, f.today.length - 1)) * (R - L);
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * (bottom - top);
  const path = (d: number[]) => d.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const plan = f.plan.map((v, i) => v + (pristine ? 0 : ((f.today[i] ?? v) - v) * (1 - ratio)));
  return (
    <>
      <StatTiles
        className="@max-[34rem]/main:grid-cols-1"
        tiles={[
          { ...p.planTiles.now, tone: "muted" },
          { ...p.planTiles.plan, value: planShown, tone: "muted" },
          { ...p.planTiles.save, value: saveShown },
        ]}
      />
      <ul className="mt-[0.625rem] divide-y divide-line rounded-xl border border-line bg-[#1b1b1d]">
        {p.levers.map((l) => (
          <Lever
            key={l.id}
            l={l}
            value={vals[l.id] ?? 0}
            onValue={(v) => {
              setVals((s) => ({ ...s, [l.id]: v }));
              p.onLeverChange?.(l.id, v, l);
            }}
            saving={fmt(-savingOf(l), "lever")}
            on={toggles[l.id] ?? true}
            onToggle={(v) => {
              setToggles((s) => ({ ...s, [l.id]: v }));
              p.onLeverChange?.(l.id, v, l);
            }}
          />
        ))}
      </ul>
      <figure className="relative mt-[0.625rem] h-[13.375rem] rounded-xl border border-line bg-[#1b1b1d]">
        <figcaption className="absolute left-3.5 top-3 text-[0.8125rem] leading-5 text-muted">{f.title}</figcaption>
        <div className="absolute right-[0.9375rem] top-3 flex items-center gap-4 text-[0.8125rem] leading-5 text-muted @max-[34rem]/main:left-3.5 @max-[34rem]/main:right-auto @max-[34rem]/main:top-9 @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-x-3">
          <span className="flex items-center gap-1.5"><span className="w-3 border-t border-dashed border-subtle" />{f.series[0]}</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-full bg-[#2a7de1]" />{f.series[1]}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" role="img" aria-label={f.title}>
          <defs>
            <linearGradient id={areaId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2a7de1" stopOpacity="0.28" />
              <stop offset="1" stopColor="#2a7de1" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          {f.yTicks.map((v) => (
            <g key={v}>
              <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#2c2c2f" />
              <text x="14" y={y(v) - 4} fontSize="12.5" fill="#6f6f75">{fmt(v, "forecastAxis")}</text>
            </g>
          ))}
          <path d={`${path(plan)} L${R} ${bottom} L${L} ${bottom} Z`} fill={`url(#${areaId})`} />
          <path d={path(f.today)} fill="none" stroke="#6f6f75" strokeWidth="1.2" strokeDasharray="4 3" />
          <path d={path(plan)} fill="none" stroke="#2a7de1" strokeWidth="1.6" />
          {f.xLabels.map((t, i) => (
            <text key={t} x={i === 0 ? L : i === f.xLabels.length - 1 ? R : (L + R) / 2} y="190" fontSize="12.5" fill="#6f6f75" textAnchor={i === 0 ? "start" : i === f.xLabels.length - 1 ? "end" : "middle"}>{t}</text>
          ))}
        </svg>
      </figure>
      <div className="mt-[0.625rem] flex h-8 items-center justify-between text-[0.8125rem] text-muted @max-[34rem]/main:h-auto @max-[34rem]/main:flex-wrap @max-[34rem]/main:gap-2">
        <span>{f.summary}</span>
        <button type="button" onClick={() => p.onTurnIntoRules?.({ values: vals, toggles, saving: total })} className="h-8 rounded-lg bg-solid px-3 text-[0.875rem] font-medium text-solid-fg transition-colors hover:bg-solid-hover">
          {f.cta}
        </button>
      </div>
    </>
  );
}

/** Spend chat screen. */
export function AiChatSpend(p: AiChatSpendProps) {
  const fmt = makeFormat(p.locale, p.currency, p.formatAmount);
  const [vals, setVals] = useControllableState<Record<string, number>>({
    value: p.leverValues,
    defaultValue: { ...Object.fromEntries(p.levers.map((l) => [l.id, l.value ?? 100])), ...p.defaultLeverValues },
    onChange: p.onLeverValuesChange,
  });
  const [toggles, setToggles] = useControllableState<Record<string, boolean>>({
    value: p.leverToggles,
    defaultValue: { ...Object.fromEntries(p.levers.filter((l) => l.toggle).map((l) => [l.id, true])), ...p.defaultLeverToggles },
    onChange: p.onLeverTogglesChange,
  });
  const sourceActions = (answer: SpendAnswerId) => ({
    onSourceSelect: p.onSourceSelect && ((source: string) => p.onSourceSelect?.(source, answer)),
    onCopy: p.onMessageAction && (() => p.onMessageAction?.("copy", answer)),
    onDownload: p.onMessageAction && (() => p.onMessageAction?.("download", answer)),
    onGoodAnswer: p.onMessageAction && (() => p.onMessageAction?.("goodAnswer", answer)),
    onRegenerate: p.onMessageAction && (() => p.onMessageAction?.("regenerate", answer)),
    labels: p.labels?.sourcesBar,
  });
  const t = useSimClock(p.autoPlay ?? true, p.time ?? 0, 1, 8);
  const chars = Math.round(Math.max(0, Math.min(1, (t - T.typing) / (T.typed - T.typing))) * p.planAnswer.lead.length);
  const showQ2 = t >= T.q2;
  const showReading = t >= T.reading && t < T.typing;
  const showTyping = t >= T.typing;
  const showPlan = t >= T.plan;
  const stage = [showQ2, showReading, showTyping, showPlan].filter(Boolean).length;
  return (
    <CenterChat shell={p.shell} composer={{ ...p.composer, className: cn(p.composer.className, COMPOSER_NARROW) }} width={805} className={p.className}>
      <ThreadScroll watch={stage} className={THREAD_NARROW}>
        <UserBubble>{p.userQuestion}</UserBubble>
        <AnswerRow>{p.answer}</AnswerRow>
        <StatTiles tiles={p.tiles} className="@max-[34rem]/main:grid-cols-1" />
        <BarCard c={p.chart} fmt={fmt} />
        <SourcesBar from={p.from} sources={p.sources} {...sourceActions("spend")} />
        <FollowUps items={p.followUps} onAsk={p.onAsk} />
        {showQ2 && <UserBubble>{p.followUpQuestion}</UserBubble>}
        {showReading && (
          <p className="mt-[1.625rem] flex items-center gap-3 text-[0.875rem] leading-6 text-muted">
            <span aria-hidden className="size-3.5 animate-pulse-soft rounded-[0.1875rem] bg-[#4a7fe0]/70" />
            {p.reading}
          </p>
        )}
        {showTyping && (
          <AnswerRow caret={!showPlan}>
            {showPlan ? p.planAnswer.lead : p.planAnswer.lead.slice(0, chars)}
            {showPlan && ` ${p.planAnswer.rest}`}
          </AnswerRow>
        )}
        {showPlan && (
          <>
            <Planner {...p} fmt={fmt} vals={vals} setVals={setVals} toggles={toggles} setToggles={setToggles} />
            <SourcesBar from={p.from} sources={p.planSources} {...sourceActions("plan")} />
            <FollowUps items={p.planFollowUps} onAsk={p.onAsk} />
          </>
        )}
      </ThreadScroll>
    </CenterChat>
  );
}
