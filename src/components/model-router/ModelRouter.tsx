import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { DropdownMenu, Switch, ToggleGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface ModelRoute {
  /** Stable id. */
  id: string;
  /** Model name. */
  name: string;
  /** Vendor mark. */
  icon?: ReactNode;
  /** Line colour (any CSS colour). */
  color: string;
}

export interface ModelRouteStats {
  /** Traffic share, 0–100. */
  share: number;
  /** Formatted p95 latency. */
  p95: string;
  /** Formatted price per 1K tokens. */
  price: string;
}

export interface ModelRouterStrategy {
  /** Stable id. */
  id: string;
  /** Segment label. */
  label: string;
  /** Formatted blended cost for this strategy. */
  blendedCost: string;
  /** Change against the live policy, formatted ("−44%"). Derived from the two blended costs when omitted. */
  vsLive?: string;
  /** Stats per route id. */
  stats: Record<string, ModelRouteStats>;
}

export interface ModelRouterFallback {
  enabled: boolean;
  /** Route id that fails over. */
  from: string;
  /** Route id that takes over. */
  to: string;
}

/** Every piece of UI text that has no dedicated prop, so the editor can be translated. */
export interface ModelRouterLabels {
  /** Accessible name of the strategy segmented control. */
  routingStrategy: string;
  /** Heading of the routes table. */
  routes: string;
  /** Column heading: traffic share. */
  share: string;
  /** Column heading: p95 latency. */
  p95: string;
  /** Column heading: price per 1K tokens. */
  pricePer1k: string;
  /** Label of the fallback switch. */
  fallback: string;
  /** Title and accessible name of the "from" route menu. */
  fallBackFrom: string;
  /** Title and accessible name of the "to" route menu. */
  fallBackTo: string;
  /** Footer status while the policy differs from the deployed one. */
  unsavedChanges: string;
  /** Caption next to the blended cost while the live policy is shown. */
  livePolicy: string;
  /** Caption while only the fallback differs from the live policy. */
  sameAsLive: string;
  /** Suffix of the cost change badge ("−44% vs live"). */
  vsLive: string;
  /** Button that drops the pending changes. */
  revert: string;
}

const defaultLabels: ModelRouterLabels = {
  routingStrategy: "Strategy",
  routes: "Routes",
  share: "Share",
  p95: "p95",
  pricePer1k: "$ / 1K",
  fallback: "Fallback",
  fallBackFrom: "If this model fails",
  fallBackTo: "Retry on",
  unsavedChanges: "Unsaved changes",
  livePolicy: "Live policy",
  sameAsLive: "Same as live",
  vsLive: "vs live",
  revert: "Revert",
};

export interface ModelRouterProps extends HTMLAttributes<HTMLElement> {
  /** Card heading. */
  title: string;
  /** Environment the policy runs in. */
  environment: string;
  /** Caption above the blended cost. */
  costCaption?: string;
  /** Unit after the blended cost. */
  costUnit?: string;
  /** Routes, top to bottom. */
  routes: ModelRoute[];
  /** Routing strategies offered in the segmented control. */
  strategies: ModelRouterStrategy[];
  /** Selected strategy id (controlled). */
  strategy?: string;
  /** Strategy that is currently deployed (initial selection when uncontrolled; defaults to the first strategy). */
  defaultStrategy?: string;
  /** Fallback rule (controlled). */
  fallback?: ModelRouterFallback;
  /** Deployed fallback rule (initial value when uncontrolled; defaults to off, first route to second). */
  defaultFallback?: ModelRouterFallback;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<ModelRouterLabels>;
  /** Status line in the footer. */
  status: string;
  /** Footer status while there are pending changes (defaults to the status' first part + `labels.unsavedChanges`). */
  unsavedStatus?: string;
  /** Deploy button label. */
  deployLabel?: string;
  /** Animate traffic pulses along the routes. */
  animated?: boolean;
  /** Called when the strategy changes. */
  onStrategyChange?: (id: string) => void;
  /** Called when the fallback rule changes. */
  onFallbackChange?: (fallback: ModelRouterFallback) => void;
  /** Called when the pending changes are dropped. */
  onRevert?: () => void;
  /** Called with the pending policy. The button is enabled only when something changed. */
  onDeploy?: (policy: { strategy: string; fallback: ModelRouterFallback }) => void;
}

const FLOW_W = 444;
const FLOW_H = 154;
const SRC = { x: 4, y: 71 };
const END_X = 258;
const ROW_GAP = 30;
const FIRST_Y = 26;
const PULSE_POOL = 18;
const PULSE_TAIL = 12;
/** Gap between a pulse taking its route's colour and setting off, in ms. */
const PULSE_LEAD = 100;
/** Distance a pulse travels along its route, in px. */
const PULSE_RUN = 390;
/** The demo's first pulses: ms after mount when the pulse takes its colour, when it sets off, its route index,
 * its cruising speed (px/ms) and when, after setting off, it reaches the start of the route. */
const DEMO_PULSES: Array<[number, number, number, number, number]> = [
  [616, 716, 1, 0.119, 191],
  [799, 883, 2, 0.137, 155],
  [1066, 1116, 0, 0.1153, 184],
  [1283, 1399, 1, 0.141, 159],
  [1449, 1566, 3, 0.1375, 172],
  [1833, 1949, 2, 0.127, 185],
  [1933, 2066, 1, 0.127, 185],
];
const PULSE_KEYFRAMES =
  `@keyframes ui-model-router-pulse-a{from{stroke-dashoffset:var(--o)}to{stroke-dashoffset:calc(var(--o) - ${PULSE_RUN}px)}}` +
  `@keyframes ui-model-router-pulse-b{from{stroke-dashoffset:var(--o)}to{stroke-dashoffset:calc(var(--o) - ${PULSE_RUN}px)}}`;

/** A pulse pulls back a little, then runs at `speed` px/ms as if it had left `reach` ms after setting off: its duration and `linear()` easing. */
function pulseTiming(speed: number, reach: number) {
  const dur = reach + PULSE_RUN / speed;
  const at = (ms: number) => `${((ms / dur) * 100).toFixed(2)}%`;
  return {
    dur,
    ease: `linear(0, ${(-1.7 / PULSE_RUN).toFixed(4)} ${at(150)}, ${((speed * 40) / PULSE_RUN).toFixed(4)} ${at(reach + 40)}, 1)`,
  };
}

function routePath(y: number) {
  return `M${SRC.x} ${SRC.y} H74 C104 ${SRC.y} 100 ${y} 132 ${y} H${END_X}`;
}

function parseCost(v: string | undefined) {
  const n = parseFloat((v ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

const iconBox = "flex size-[14px] shrink-0 items-center justify-center [&_svg]:size-[14px]";

/** Digits that roll out and in when the value changes. */
function RollValue({ value, distance = 21 }: { value: string; distance?: number }) {
  const [state, setState] = useState({ cur: value, n: 0, prev: null as { v: string; n: number } | null });
  if (state.cur !== value) setState({ cur: value, n: state.n + 1, prev: { v: state.cur, n: state.n } });
  useEffect(() => {
    if (state.prev === null) return;
    const t = setTimeout(() => setState((s) => ({ ...s, prev: null })), 460);
    return () => clearTimeout(t);
  }, [state.n, state.prev]);
  const items = [...(state.prev ? [{ ...state.prev, out: true }] : []), { v: state.cur, n: state.n, out: false }];
  return (
    <span className="relative inline-flex" style={{ ["--roll" as string]: `${distance}px` }}>
      <style href="ui-model-router-roll" precedence="default">
        {"@keyframes ui-model-router-roll-in{from{opacity:0;transform:translateY(var(--roll,21px));filter:blur(2px)}to{opacity:1;transform:translateY(0);filter:blur(0px)}}@keyframes ui-model-router-roll-out{to{opacity:0;transform:translateY(calc(var(--roll,21px) * -1));filter:blur(2px)}}"}
      </style>
      {items.map((it) => (
        <span
          key={it.n}
          aria-hidden={it.out || undefined}
          className={cn(
            it.out
              ? "pointer-events-none absolute right-0 top-0 animate-[ui-model-router-roll-out_0.5s_cubic-bezier(0.65,0,0.35,1)_both]"
              : it.n > 0 && "animate-[ui-model-router-roll-in_0.46s_cubic-bezier(0.65,0,0.35,1)_both]",
          )}
        >
          {it.v}
        </span>
      ))}
    </span>
  );
}

function RouteMenu({
  value,
  onChange,
  routes,
  label,
  prices,
  disabled,
  align,
}: {
  value: string;
  onChange: (v: string) => void;
  routes: ModelRoute[];
  label: string;
  prices: Record<string, ModelRouteStats | undefined>;
  disabled?: boolean;
  align: "start" | "end";
}) {
  const current = routes.find((r) => r.id === value);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        disabled={disabled}
        aria-label={`${label}: ${current?.name ?? ""}`}
        className="flex h-[26px] items-center gap-[7px] rounded-[7px] bg-surface pl-2 pr-1.5 text-xs text-fg ring-card-soft disabled:pointer-events-none"
      >
        <span className={iconBox}>{current?.icon}</span>
        <span>{current?.name}</span>
        <ChevronDown aria-hidden className="-ml-px size-3 text-muted" strokeWidth={1.75} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        side="top"
        align={align}
        sideOffset={6}
        collisionPadding={8}
        className="z-50 w-[223px] origin-bottom animate-[ui-model-router-menu_0.16s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-[10px] bg-[#232326] p-1 shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_16px_40px_-8px_rgb(0_0_0/0.7)]"
      >
        <style href="ui-model-router-menu" precedence="default">
          {"@keyframes ui-model-router-menu{from{opacity:0;transform:translateY(4px) scale(0.98)}to{opacity:1;transform:none}}"}
        </style>
        <DropdownMenu.Label className="flex h-7 items-center px-2 text-[11px] text-muted">{label}</DropdownMenu.Label>
        <DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
          {routes.map((r) => (
            <DropdownMenu.RadioItem
              key={r.id}
              value={r.id}
              className="flex h-[30px] cursor-default select-none items-center gap-[9px] rounded-lg px-[9px] text-xs text-fg outline-none data-[highlighted]:bg-fill"
            >
              <span className={iconBox}>{r.icon}</span>
              <span>{r.name}</span>
              <em className="ml-auto not-italic text-muted">{prices[r.id]?.price}</em>
              <span className="ml-[8.5px] flex size-[13px] items-center justify-center">
                <DropdownMenu.ItemIndicator>
                  <Check aria-hidden className="size-[13px] text-[#4d8dff]" strokeWidth={2} />
                </DropdownMenu.ItemIndicator>
              </span>
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}

interface PulseSlot {
  route: number;
  colored: boolean;
  active: boolean;
  n: number;
  speed: number;
  reach: number;
}

/** Routing policy editor: live traffic split across models, per-route stats, fallback rule and deploy. */
export function ModelRouter({
  title,
  environment,
  costCaption = "Blended cost",
  costUnit = "/ 1K tokens",
  routes,
  strategies,
  strategy: strategyProp,
  defaultStrategy = strategies[0]?.id ?? "",
  fallback: fallbackProp,
  defaultFallback = { enabled: false, from: routes[0]?.id ?? "", to: routes[1]?.id ?? routes[0]?.id ?? "" },
  labels: labelOverrides,
  status,
  unsavedStatus,
  deployLabel = "Deploy policy",
  animated = true,
  onStrategyChange,
  onFallbackChange,
  onRevert,
  onDeploy,
  className,
  ...rest
}: ModelRouterProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const [strategyId, setStrategyId] = useControllableState({ value: strategyProp, defaultValue: defaultStrategy, onChange: onStrategyChange });
  const [fallback, setFallback] = useControllableState({ value: fallbackProp, defaultValue: defaultFallback, onChange: onFallbackChange });
  const [deployed, setDeployed] = useState({ strategy: strategyId, fallback });
  const strategy = strategies.find((s) => s.id === strategyId) ?? strategies[0];
  const live = strategies.find((s) => s.id === deployed.strategy) ?? strategies[0];
  const strategyDirty = strategyId !== deployed.strategy;
  const dirty =
    strategyDirty ||
    fallback.enabled !== deployed.fallback.enabled ||
    fallback.from !== deployed.fallback.from ||
    fallback.to !== deployed.fallback.to;

  const updateFallback = (patch: Partial<ModelRouterFallback>) => {
    setFallback((prev) => ({ ...prev, ...patch }));
  };

  const delta = (() => {
    if (!strategyDirty || !strategy || !live) return null;
    if (strategy.vsLive) return { text: strategy.vsLive, good: /^[−-]/.test(strategy.vsLive) };
    const a = parseCost(strategy.blendedCost);
    const b = parseCost(live.blendedCost);
    if (!b) return null;
    const pct = Math.round(((a - b) / b) * 100);
    return { text: `${pct < 0 ? "−" : "+"}${Math.abs(pct)}%`, good: pct < 0 };
  })();

  // 444 = the section content width at the reference size (480 - 2 × 18 padding).
  const fit = useFitScale<HTMLDivElement>(FLOW_W);
  const gap = routes.length > 1 ? Math.min(ROW_GAP, (FLOW_H - 2 * FIRST_Y) / (routes.length - 1)) : 0;
  const y0 = SRC.y - (gap * (routes.length - 1)) / 2;

  const [slots, setSlots] = useState<PulseSlot[]>(() =>
    Array.from({ length: PULSE_POOL }, () => ({ route: 0, colored: false, active: false, n: 0, speed: 0.127, reach: 185 })),
  );
  const nextSlot = useRef(0);
  const shares = useRef<number[]>([]);
  shares.current = routes.map((r) => strategy?.stats[r.id]?.share ?? 0);
  const seed = useRef(7);
  const pickRoute = () => {
    seed.current = (seed.current * 16807) % 2147483647;
    const total = shares.current.reduce((a, b) => a + b, 0);
    if (total <= 0) return -1;
    let r = (seed.current / 2147483647) * total;
    return shares.current.findIndex((sh) => (r -= sh) < 0);
  };
  const flowOn = animated && !reduce;
  useEffect(() => {
    if (!flowOn) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const patch = (i: number, p: Partial<PulseSlot> | ((s: PulseSlot) => Partial<PulseSlot>)) =>
      setSlots((all) => all.map((s, j) => (j === i ? { ...s, ...(typeof p === "function" ? p(s) : p) } : s)));
    const launch = (route: number, lead: number, speed = 0.127, reach = 185, at = 0) => {
      if (route < 0) return;
      const i = nextSlot.current;
      nextSlot.current = (i + 1) % PULSE_POOL;
      const later = (fn: () => void, ms: number) => {
        const id = setTimeout(() => {
          timers.delete(id);
          fn();
        }, at ? at + ms : ms);
        timers.add(id);
      };
      later(() => patch(i, { route, colored: true, active: false, speed, reach }), 0);
      later(() => patch(i, (s) => ({ active: true, n: s.n + 1 })), lead);
      later(() => patch(i, { active: false }), lead + pulseTiming(speed, reach).dur);
    };
    DEMO_PULSES.forEach(([colorAt, startAt, route, speed, reach]) => launch(route % routes.length, startAt - colorAt, speed, reach, colorAt));
    let loop: ReturnType<typeof setInterval> | undefined;
    const begin = setTimeout(() => {
      loop = setInterval(() => launch(pickRoute(), PULSE_LEAD), 900);
    }, 2066);
    timers.add(begin);
    return () => {
      timers.forEach(clearTimeout);
      if (loop) clearInterval(loop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowOn, routes.length]);

  const rowLabel = (i: number): CSSProperties => ({ top: y0 + i * gap });

  return (
    <section
      {...rest}
      className={cn("w-[30rem] max-w-full rounded-[14px] bg-surface px-[18px] pb-3.5 pt-4 tabular-nums text-white ring-card-soft", className)}
      aria-label={title}
    >
      <header className="flex h-6 items-center justify-between">
        <h3 className="text-[13px] font-medium">{title}</h3>
        <span className="flex h-6 items-center gap-1.5 rounded-[6px] bg-white/4 px-2 text-xs text-fg ring-inset-soft">
          <span aria-hidden className="size-1.5 rounded-[50%] bg-[#2fb36a]" style={{ boxShadow: "0 0 0 3px color-mix(in srgb, #2fb36a 18%, transparent)" }} />
          <span>{environment}</span>
        </span>
      </header>

      <div className="mt-3.5 flex items-start justify-between">
        <div>
          <p className="flex h-5 items-center text-xs text-muted">
            <span>{costCaption}</span>
            <span
              className={cn(
                "ml-2 flex items-center",
                delta
                  ? cn("h-5 gap-[3px] rounded-[5px] px-1.5 font-medium", delta.good ? "bg-[#5fc88a]/14 text-[#6fd49a]" : "bg-[#f04438]/16 text-[#ff8a80]")
                  : "before:mr-2 before:content-['·']",
              )}
            >
              {delta ? (
                <>
                  <span className={delta.good ? "text-[#6fd49a]" : "text-[#ff8a80]"}>{delta.text}</span>
                  {t.vsLive}
                </>
              ) : dirty ? (
                t.sameAsLive
              ) : (
                t.livePolicy
              )}
            </span>
          </p>
          <p className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[22px] font-medium leading-[26px] tracking-[-0.44px] text-white">
              <RollValue value={strategy?.blendedCost ?? ""} />
            </span>
            <span className="text-xs text-muted">{costUnit}</span>
          </p>
        </div>
        <ToggleGroup.Root
          type="single"
          value={strategyId}
          onValueChange={(v) => {
            if (!v) return;
            setStrategyId(v);
          }}
          aria-label={t.routingStrategy}
          className="flex gap-0.5"
        >
          {strategies.map((s) => (
            <ToggleGroup.Item
              key={s.id}
              value={s.id}
              className="h-[26px] rounded-[6px] px-2.5 text-[13px] text-fg-soft transition-colors duration-[160ms] hover:text-fg data-[state=on]:bg-fill data-[state=on]:text-white"
            >
              <span>{s.label}</span>
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>

      <div ref={fit.ref} className="relative mt-4 w-[444px]" style={{ height: FLOW_H, ...fit.style }}>
        <svg aria-hidden width={FLOW_W} height={FLOW_H} viewBox={`0 0 ${FLOW_W} ${FLOW_H}`} className="absolute inset-0 overflow-visible text-fg-soft">
          <style href="ui-model-router-pulse" precedence="default">
            {PULSE_KEYFRAMES}
          </style>
          {routes.map((r, i) => {
            const y = y0 + i * gap;
            const share = strategy?.stats[r.id]?.share ?? 0;
            const d = routePath(y);
            const width = 1.25 + (share / 100) * 7;
            return (
              <g key={r.id}>
                <motion.path d={d} fill="none" stroke={r.color} strokeOpacity={0.14} strokeLinecap="round" initial={false} animate={{ strokeWidth: width + 3 }} />
                <motion.path d={d} fill="none" stroke={r.color} strokeOpacity={0.55} strokeLinecap="round" initial={false} animate={{ strokeWidth: Math.max(1.25, width * 0.45) }} />
                <circle cx={END_X} cy={y} r={3} fill={r.color} />
              </g>
            );
          })}
          {flowOn &&
            slots.map((p, i) => {
              const r = routes[p.route] ?? routes[0];
              if (!r) return null;
              const share = strategy?.stats[r.id]?.share ?? 0;
              const w = Math.max(1.75, (1.25 + (share / 100) * 7) * 0.5);
              const d = p.colored ? routePath(y0 + Math.min(p.route, routes.length - 1) * gap) : undefined;
              const timing = pulseTiming(p.speed, p.reach);
              return (
                <g
                  key={i}
                  stroke={p.colored ? r.color : undefined}
                  style={{
                    opacity: p.active ? 1 : 0,
                    color: p.colored ? r.color : undefined,
                    filter: "drop-shadow(0 0 2.5px color-mix(in srgb, currentColor 70%, transparent))",
                  }}
                >
                  {Array.from({ length: PULSE_TAIL }, (_, k) => (
                    <path
                      key={k}
                      d={d}
                      fill="none"
                      strokeOpacity={1 - k * 0.07}
                      strokeWidth={w}
                      strokeLinecap="round"
                      strokeDasharray="1.5 900"
                      style={{
                        ["--o" as string]: `${1.5 * k}px`,
                        animation: p.active ? `ui-model-router-pulse-${p.n % 2 ? "a" : "b"} ${Math.round(timing.dur)}ms ${timing.ease} both` : undefined,
                      }}
                    />
                  ))}
                </g>
              );
            })}
          <circle cx={SRC.x} cy={SRC.y} r={3.25} fill="var(--color-surface)" stroke="currentColor" strokeWidth={1.5} />
        </svg>
        {routes.map((r, i) => (
          <span key={r.id} className="absolute left-[269px] flex -translate-y-1/2 items-center gap-[9px] text-xs text-fg" style={rowLabel(i)}>
            <span className={iconBox}>{r.icon}</span>
            {r.name}
          </span>
        ))}
      </div>

      <table className="mt-3.5 w-full table-fixed border-collapse text-xs text-fg">
        <thead>
          <tr className="h-7 text-[11px] text-muted">
            <th className="text-left text-[13px] font-medium text-white">{t.routes}</th>
            <th className="w-[66px] text-right font-normal">{t.share}</th>
            <th className="w-12 text-right font-normal">{t.p95}</th>
            <th className="w-[62px] text-right font-normal">{t.pricePer1k}</th>
          </tr>
        </thead>
        <tbody>
          {routes.map((r) => {
            const s = strategy?.stats[r.id];
            return (
              <tr key={r.id} className="h-8">
                <td>
                  <span className="flex items-center gap-2 text-[13px]">
                    <span className="flex size-4 shrink-0 items-center justify-center [&_svg]:size-[14px]">{r.icon}</span>
                    {r.name}
                  </span>
                </td>
                <td>
                  <span className="flex items-center justify-end gap-2.5">
                    <span className="h-1 w-7 relative top-px overflow-hidden rounded-[2px] bg-white/10 light:bg-black/[0.07]" aria-hidden>
                      <motion.span
                        className="block h-full rounded-[2px]"
                        style={{ background: r.color }}
                        initial={false}
                        animate={{ width: `${s?.share ?? 0}%` }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </span>
                    <span className="relative top-px flex w-7 justify-end"><RollValue value={`${s?.share ?? 0}%`} distance={14} /></span>
                  </span>
                </td>
                <td className="text-right">{s?.p95}</td>
                <td className="text-right">{s?.price}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-2.5 flex h-[42px] items-center rounded-[10px] bg-white/4 px-2.5 ring-inset-soft">
        <div className="flex items-center gap-2.5 text-[13px] font-medium text-white">
          <Switch.Root
            aria-label={t.fallback}
            checked={fallback.enabled}
            onCheckedChange={(v) => {
              updateFallback({ enabled: v });
            }}
            className="relative h-4 w-7 shrink-0 rounded-[999px] bg-white/18 transition-colors duration-200 data-[state=checked]:bg-[#4d8dff] light:data-[state=checked]:bg-[#0060e2]"
          >
            <Switch.Thumb style={{ boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.2)" }} className="absolute left-0.5 top-0.5 block size-3 rounded-[50%] bg-white light:bg-[#fff] transition-[transform] duration-[220ms] ease-grow [transform:none] data-[state=checked]:[transform:translateX(12px)]" />
          </Switch.Root>
          <b className="font-medium">{t.fallback}</b>
        </div>
        <span className={cn("ml-auto flex items-center gap-1.5 transition-opacity duration-200", !fallback.enabled && "opacity-50")}>
          <RouteMenu label={t.fallBackFrom} value={fallback.from} onChange={(v) => updateFallback({ from: v })} routes={routes} prices={strategy?.stats ?? {}} disabled={!fallback.enabled} align="start" />
          <ArrowRight aria-hidden className="size-3.5 text-muted" strokeWidth={1.5} />
          <RouteMenu label={t.fallBackTo} value={fallback.to} onChange={(v) => updateFallback({ to: v })} routes={routes} prices={strategy?.stats ?? {}} disabled={!fallback.enabled} align="end" />
        </span>
      </div>

      <footer className="mt-3.5 flex h-[30px] items-center justify-between">
        <p className="flex items-center gap-2 text-xs text-muted" role="status">
          <span aria-hidden className={cn("size-1.5 rounded-[50%] transition-colors duration-200", dirty ? "bg-[#e8b000]" : "bg-[#2fb36a]")} />
          {dirty ? (unsavedStatus ?? `${status.split(" · ")[0]} · ${t.unsavedChanges}`) : status}
        </p>
        <div className="flex items-center gap-2">
          {dirty && (
            <button
              type="button"
              onClick={() => {
                setStrategyId(deployed.strategy);
                setFallback(deployed.fallback);
                onRevert?.();
              }}
              className="h-[30px] px-3 text-[13px] text-fg-soft"
            >
              {t.revert}
            </button>
          )}
          <button
            type="button"
            aria-disabled={!dirty}
            onClick={() => {
              if (!dirty) return;
              const policy = { strategy: strategyId, fallback };
              setDeployed(policy);
              onDeploy?.(policy);
            }}
            className="h-[30px] rounded-[8px] bg-white px-3 text-[13px] text-black light:text-[#fff] transition-opacity duration-200 aria-disabled:opacity-35"
          >
            {deployLabel}
          </button>
        </div>
      </footer>
    </section>
  );
}
