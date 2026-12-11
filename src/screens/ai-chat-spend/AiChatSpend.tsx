/**
 * Screen: AI spend chat. Collapsed rail + centred thread: a spend answer (stat tiles, stacked bar chart) followed by
 * a savings plan answer (levers with sliders + a switch, forecast chart). Self-playing (autoPlay) like the recording.
 * Reuses: _shared/{chat-screens (CenterChat), chat-thread, use-sim-clock}, @/components/{switch,badge}, radix-ui Slider.
 * Gaps: RevenueChat block cannot show the levers / forecast, so the thread pieces are in _shared/chat-thread.
 */
import { useState, type ReactNode } from "react";
import { Slider } from "radix-ui";
import { Badge } from "@/components/badge";
import { Switch } from "@/components/switch";
import type { ChatComposerProps } from "@/components/chat-composer";
import type { AppShellProps } from "../_layouts";
import { CenterChat } from "../_shared/chat-screens";
import { AnswerRow, FollowUps, Hint, SourcesBar, StatTiles, ThreadScroll, UserBubble, type Tile } from "../_shared/chat-thread";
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
export interface AiChatSpendProps {
  shell: Omit<AppShellProps, "children">;
  composer: ChatComposerProps;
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
  onTurnIntoRules?: () => void;
}

const T = { q2: 3.0, reading: 3.3, typing: 4.0, typed: 4.7, plan: 4.9 };
const COL = 732;

function BarCard({ c }: { c: AiChatSpendProps["chart"] }) {
  const hi = c.yTicks[0]!, lo = c.yTicks[c.yTicks.length - 1]!;
  const top = 65, bottom = 257.7, L = 61, R = COL - 15;
  const y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const slot = (R - L) / c.bars.length;
  return (
    <>
      <figure className="relative mt-[0.9375rem] h-[18.625rem] rounded-xl border border-line bg-[#1b1b1d]">
        <figcaption className="absolute left-[0.875rem] top-[0.875rem] flex h-6 items-center gap-2 text-[0.875rem] text-muted">
          {c.period}
          <span className="font-medium text-fg">{c.total}</span>
          <Badge variant="success" size="md">{c.growth}</Badge>
        </figcaption>
        <svg viewBox={`0 0 ${COL} 298`} className="absolute inset-0 size-full" role="img" aria-label={c.hint}>
          {c.yTicks.map((v) => (
            <g key={v}>
              <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#2c2c2f" />
              <text x="14" y={y(v) + 4} fontSize="13" fill="#6f6f75">{v === 0 ? "$0" : `$${v}k`}</text>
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
          <Slider.Root value={[value]} onValueChange={([v]) => onValue(v ?? 0)} max={100} step={1} aria-label={l.title} className="relative flex h-4 flex-1 touch-none items-center">
            <Slider.Track className="relative h-[0.1875rem] grow rounded-full bg-raised">
              <Slider.Range className="absolute h-full rounded-full bg-[#2a7de1]" />
            </Slider.Track>
            <Slider.Thumb className="block size-3.5 rounded-full bg-white shadow-card outline-none focus-visible:ring-2 focus-visible:ring-info" />
          </Slider.Root>
          <span className="w-9 text-right text-[0.8125rem] text-muted">{value}%</span>
        </div>
      )}
    </li>
  );
}

const fmtK = (v: number) => `${v < 0 ? "−" : ""}$${Math.abs(v).toFixed(1)}K`;

function Planner(p: AiChatSpendProps) {
  const [vals, setVals] = useState<Record<string, number>>(() => Object.fromEntries(p.levers.map((l) => [l.id, l.value ?? 100])));
  const [on, setOn] = useState(true);
  const savingOf = (l: SpendLever) => (l.toggle ? (on ? l.saving : 0) : (l.saving * (vals[l.id] ?? 0)) / (l.value ?? 100));
  const total = p.levers.reduce((a, l) => a + savingOf(l), 0);
  const base = p.levers.reduce((a, l) => a + l.saving, 0);
  const ratio = base ? total / base : 1;
  const pristine = Math.abs(ratio - 1) < 1e-9;
  const saveNum = parseFloat(p.planTiles.save.value.replace(/[^0-9.]/g, ""));
  const nowNum = parseFloat(p.planTiles.now.value.replace(/[^0-9.]/g, ""));
  const saveShown = pristine ? p.planTiles.save.value : `$${(saveNum * ratio).toFixed(1)}K`;
  const planShown = pristine ? p.planTiles.plan.value : `$${(nowNum - saveNum * ratio).toFixed(1)}K`;
  const f = p.forecast;
  const W = 732, H = 214, L = 40, R = W - 15, top = 40, bottom = 170;
  const hi = f.yTicks[0]!, lo = f.yTicks[f.yTicks.length - 1]!;
  const x = (i: number) => L + (i / (f.today.length - 1)) * (R - L);
  const y = (v: number) => top + ((hi - v) / (hi - lo)) * (bottom - top);
  const path = (d: number[]) => d.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const plan = f.plan.map((v, i) => v + (pristine ? 0 : (f.today[i]! - v) * (1 - ratio)));
  return (
    <>
      <StatTiles
        tiles={[
          { ...p.planTiles.now, tone: "muted" },
          { ...p.planTiles.plan, value: planShown, tone: "muted" },
          { ...p.planTiles.save, value: saveShown },
        ]}
      />
      <ul className="mt-[0.625rem] divide-y divide-line rounded-xl border border-line bg-[#1b1b1d]">
        {p.levers.map((l) => (
          <Lever key={l.id} l={l} value={vals[l.id] ?? 0} onValue={(v) => setVals((s) => ({ ...s, [l.id]: v }))} saving={fmtK(-savingOf(l))} on={on} onToggle={setOn} />
        ))}
      </ul>
      <figure className="relative mt-[0.625rem] h-[13.375rem] rounded-xl border border-line bg-[#1b1b1d]">
        <figcaption className="absolute left-3.5 top-3 text-[0.8125rem] leading-5 text-muted">{f.title}</figcaption>
        <div className="absolute right-[0.9375rem] top-3 flex items-center gap-4 text-[0.8125rem] leading-5 text-muted">
          <span className="flex items-center gap-1.5"><span className="w-3 border-t border-dashed border-subtle" />{f.series[0]}</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-full bg-[#2a7de1]" />{f.series[1]}</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" role="img" aria-label={f.title}>
          <defs>
            <linearGradient id="sp-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2a7de1" stopOpacity="0.28" />
              <stop offset="1" stopColor="#2a7de1" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          {f.yTicks.map((v) => (
            <g key={v}>
              <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="#2c2c2f" />
              <text x="14" y={y(v) - 4} fontSize="12.5" fill="#6f6f75">{`$${v}K`}</text>
            </g>
          ))}
          <path d={`${path(plan)} L${R} ${bottom} L${L} ${bottom} Z`} fill="url(#sp-area)" />
          <path d={path(f.today)} fill="none" stroke="#6f6f75" strokeWidth="1.2" strokeDasharray="4 3" />
          <path d={path(plan)} fill="none" stroke="#2a7de1" strokeWidth="1.6" />
          {f.xLabels.map((t, i) => (
            <text key={t} x={i === 0 ? L : i === f.xLabels.length - 1 ? R : (L + R) / 2} y="190" fontSize="12.5" fill="#6f6f75" textAnchor={i === 0 ? "start" : i === f.xLabels.length - 1 ? "end" : "middle"}>{t}</text>
          ))}
        </svg>
      </figure>
      <div className="mt-[0.625rem] flex h-8 items-center justify-between text-[0.8125rem] text-muted">
        <span>{f.summary}</span>
        <button type="button" onClick={p.onTurnIntoRules} className="h-8 rounded-lg bg-solid px-3 text-[0.875rem] font-medium text-solid-fg transition-colors hover:bg-solid-hover">
          {f.cta}
        </button>
      </div>
    </>
  );
}

/** Spend chat screen. */
export function AiChatSpend(p: AiChatSpendProps) {
  const t = useSimClock(p.autoPlay ?? true, p.time ?? 0, 1, 8);
  const chars = Math.round(Math.max(0, Math.min(1, (t - T.typing) / (T.typed - T.typing))) * p.planAnswer.lead.length);
  const showQ2 = t >= T.q2;
  const showReading = t >= T.reading && t < T.typing;
  const showTyping = t >= T.typing;
  const showPlan = t >= T.plan;
  const stage = [showQ2, showReading, showTyping, showPlan].filter(Boolean).length;
  return (
    <CenterChat shell={p.shell} composer={p.composer} width={805}>
      <ThreadScroll watch={stage}>
        <UserBubble>{p.userQuestion}</UserBubble>
        <AnswerRow>{p.answer}</AnswerRow>
        <StatTiles tiles={p.tiles} />
        <BarCard c={p.chart} />
        <SourcesBar from={p.from} sources={p.sources} />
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
            <Planner {...p} />
            <SourcesBar from={p.from} sources={p.planSources} />
            <FollowUps items={p.planFollowUps} onAsk={p.onAsk} />
          </>
        )}
      </ThreadScroll>
    </CenterChat>
  );
}
