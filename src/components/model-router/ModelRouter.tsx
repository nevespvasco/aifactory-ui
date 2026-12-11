import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Select, Switch, ToggleGroup } from "radix-ui";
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
  /** Accessible name of the "from" route select. */
  fallBackFrom: string;
  /** Accessible name of the "to" route select. */
  fallBackTo: string;
  /** Footer status while the policy differs from the deployed one. */
  unsavedChanges: string;
}

const defaultLabels: ModelRouterLabels = {
  routingStrategy: "Routing strategy",
  routes: "Routes",
  share: "Share",
  p95: "p95",
  pricePer1k: "$ / 1K",
  fallback: "Fallback",
  fallBackFrom: "Fall back from",
  fallBackTo: "Fall back to",
  unsavedChanges: "Unsaved changes",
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
  /** Deploy button label. */
  deployLabel?: string;
  /** Animate traffic pulses along the routes. */
  animated?: boolean;
  /** Called when the strategy changes. */
  onStrategyChange?: (id: string) => void;
  /** Called when the fallback rule changes. */
  onFallbackChange?: (fallback: ModelRouterFallback) => void;
  /** Called with the pending policy. The button is enabled only when something changed. */
  onDeploy?: (policy: { strategy: string; fallback: ModelRouterFallback }) => void;
}

const FLOW_W = 444;
const FLOW_H = 120;
const SRC = { x: 4, y: 60 };
const END_X = 258;

function routePath(y: number) {
  return `M${SRC.x} ${SRC.y} H74 C104 ${SRC.y} 100 ${y} 132 ${y} H${END_X}`;
}

function RouteSelect({
  value,
  onChange,
  routes,
  label,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  routes: ModelRoute[];
  label: string;
  disabled?: boolean;
}) {
  const current = routes.find((r) => r.id === value);
  return (
    <Select.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Select.Trigger
        aria-label={label}
        className="flex h-[1.6875rem] items-center gap-[0.4375rem] rounded-lg border border-line bg-surface pl-2 pr-[0.4375rem] text-xs text-fg-soft transition-colors hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-50 data-[state=open]:bg-raised"
      >
        <span className="flex size-[0.9375rem] items-center justify-center [&_svg]:size-[0.9375rem]">{current?.icon}</span>
        <Select.Value>{current?.name}</Select.Value>
        <Select.Icon>
          <ChevronDown className="size-3 text-subtle" strokeWidth={1.75} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={4}
          className="z-50 min-w-[var(--radix-select-trigger-width)] animate-pop-in rounded-lg border border-line bg-overlay p-1 shadow-overlay"
        >
          <Select.Viewport>
            {routes.map((r) => (
              <Select.Item
                key={r.id}
                value={r.id}
                className="flex h-7 cursor-default select-none items-center gap-2 rounded-md pl-2 pr-7 text-[0.8125rem] text-fg-soft outline-none data-[highlighted]:bg-hover data-[highlighted]:text-fg"
              >
                <span className="flex size-[0.9375rem] items-center justify-center [&_svg]:size-[0.9375rem]">{r.icon}</span>
                <Select.ItemText>{r.name}</Select.ItemText>
                <Select.ItemIndicator className="absolute right-2">
                  <Check className="size-3.5" />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

/** Routing policy editor: live traffic split across models, per-route stats, fallback rule and deploy. */
export function ModelRouter({
  title,
  environment,
  costCaption = "Blended cost · Live policy",
  costUnit = "/ 1K tokens",
  routes,
  strategies,
  strategy: strategyProp,
  defaultStrategy = strategies[0]?.id ?? "",
  fallback: fallbackProp,
  defaultFallback = { enabled: false, from: routes[0]?.id ?? "", to: routes[1]?.id ?? routes[0]?.id ?? "" },
  labels: labelOverrides,
  status,
  deployLabel = "Deploy policy",
  animated = true,
  onStrategyChange,
  onFallbackChange,
  onDeploy,
  className,
  ...rest
}: ModelRouterProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const glowId = `${useId().replace(/:/g, "")}-glow`;
  const reduce = useReducedMotion();
  const [strategyId, setStrategyId] = useControllableState({ value: strategyProp, defaultValue: defaultStrategy, onChange: onStrategyChange });
  const [fallback, setFallback] = useControllableState({ value: fallbackProp, defaultValue: defaultFallback, onChange: onFallbackChange });
  const [deployed, setDeployed] = useState({ strategy: strategyId, fallback });
  const strategy = strategies.find((s) => s.id === strategyId) ?? strategies[0];
  const dirty =
    strategyId !== deployed.strategy ||
    fallback.enabled !== deployed.fallback.enabled ||
    fallback.from !== deployed.fallback.from ||
    fallback.to !== deployed.fallback.to;

  const updateFallback = (patch: Partial<ModelRouterFallback>) => {
    setFallback((prev) => ({ ...prev, ...patch }));
  };

  // 442 = the section content width at the reference size (480 - borders - padding).
  const fit = useFitScale<HTMLDivElement>(442);
  const gap = routes.length > 1 ? Math.min(30, (FLOW_H - 30) / (routes.length - 1)) : 0;
  const y0 = FLOW_H / 2 - (gap * (routes.length - 1)) / 2;

  return (
    <section {...rest} className={cn("w-[30rem] max-w-full rounded-[0.875rem] border border-line bg-surface p-[1.125rem] shadow-card", className)} aria-label={title}>
      <header className="flex h-5 items-center justify-between">
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        <span className="flex h-6 items-center gap-[0.4375rem] rounded-[0.4375rem] border border-line bg-sunken px-2 text-xs text-fg-soft">
          <span aria-hidden className="size-[0.375rem] rounded-full bg-[#3fb970]" />
          {environment}
        </span>
      </header>

      <div className="mt-[1.125rem] flex items-start justify-between">
        <div>
          <p className="text-xs leading-4 text-subtle">{costCaption}</p>
          <p className="mt-[0.3125rem] flex items-baseline gap-[0.4375rem]">
            <motion.span
              key={strategy?.blendedCost}
              initial={reduce ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="text-[1.375rem] font-semibold leading-7 tracking-[-0.01em] tabular-nums text-fg"
            >
              {strategy?.blendedCost}
            </motion.span>
            <span className="text-xs text-subtle">{costUnit}</span>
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
          className="-mr-[0.125rem] mt-[0.25rem] flex"
        >
          {strategies.map((s) => (
            <ToggleGroup.Item
              key={s.id}
              value={s.id}
              className="h-[1.625rem] rounded-[0.4375rem] px-[0.625rem] text-[0.8125rem] text-muted transition-colors hover:text-fg data-[state=on]:bg-raised data-[state=on]:font-medium data-[state=on]:text-fg"
            >
              {s.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>

      <div ref={fit.ref} className="relative mt-[1.625rem] w-[27.625rem]" style={{ height: FLOW_H, ...fit.style }}>
        <svg aria-hidden width={FLOW_W} height={FLOW_H} viewBox={`0 0 ${FLOW_W} ${FLOW_H}`} className="absolute inset-0 overflow-visible">
          <defs>
            <filter id={glowId} x="-20%" y="-400%" width="140%" height="900%">
              <feGaussianBlur stdDeviation="1.6" />
            </filter>
          </defs>
          {routes.map((r, i) => {
            const y = y0 + i * gap;
            const share = strategy?.stats[r.id]?.share ?? 0;
            const d = routePath(y);
            const width = 1.25 + (share / 100) * 7;
            return (
              <g key={r.id}>
                <motion.path d={d} fill="none" stroke={r.color} strokeOpacity={0.14} strokeLinecap="round" initial={false} animate={{ strokeWidth: width + 3 }} />
                <motion.path d={d} fill="none" stroke={r.color} strokeOpacity={0.55} strokeLinecap="round" initial={false} animate={{ strokeWidth: Math.max(1.25, width * 0.45) }} />
                {animated &&
                  !reduce &&
                  share > 0 &&
                  [0, 1].map((k) => {
                    const dur = 2.6 - (share / 100) * 1.2;
                    return (
                      <motion.path
                        key={k}
                        d={d}
                        fill="none"
                        stroke={r.color}
                        strokeLinecap="round"
                        pathLength={1}
                        strokeDasharray="0.1 1"
                        filter={k === 0 ? `url(#${glowId})` : undefined}
                        initial={{ strokeDashoffset: 0.1 }}
                        animate={{ strokeDashoffset: -1, strokeWidth: Math.max(1.75, width * 0.5) + (k === 0 ? 1.5 : 0) }}
                        transition={{
                          strokeDashoffset: { duration: dur, ease: "linear", repeat: Infinity, delay: i * 0.37 },
                          strokeWidth: { duration: 0.3 },
                        }}
                      />
                    );
                  })}
                <circle cx={END_X} cy={y} r={2.75} fill={r.color} />
              </g>
            );
          })}
          <circle cx={SRC.x} cy={SRC.y} r={3.25} fill="var(--color-surface)" stroke="#8a8a8f" strokeWidth={1.5} />
        </svg>
        {routes.map((r, i) => (
          <span key={r.id} className="absolute flex -translate-y-1/2 items-center gap-[0.5625rem] text-xs text-fg-soft" style={{ left: END_X + 10, top: y0 + i * gap }}>
            <span className="flex size-4 items-center justify-center [&_svg]:size-4">{r.icon}</span>
            {r.name}
          </span>
        ))}
      </div>

      <table className="mt-[2.625rem] w-full border-collapse text-[0.78125rem] tabular-nums text-fg-soft">
        <thead>
          <tr className="h-5 text-xs text-subtle">
            <th className="text-left text-[0.8125rem] font-medium text-fg">{t.routes}</th>
            <th className="w-[6.5rem] text-right font-normal">{t.share}</th>
            <th className="w-[3.0625rem] text-right font-normal">{t.p95}</th>
            <th className="w-[3.9375rem] text-right font-normal">{t.pricePer1k}</th>
          </tr>
        </thead>
        <tbody>
          {routes.map((r, i) => {
            const s = strategy?.stats[r.id];
            return (
              <tr key={r.id} className={cn("h-8", i === 0 && "h-9 [&>td]:pt-1")}>
                <td>
                  <span className="flex items-center gap-2 text-[0.8125rem]">
                    <span className="flex size-4 items-center justify-center [&_svg]:size-4">{r.icon}</span>
                    {r.name}
                  </span>
                </td>
                <td>
                  <span className="flex items-center justify-end gap-[0.625rem]">
                    <span className="h-[0.1875rem] w-7 overflow-hidden rounded-full bg-hover" aria-hidden>
                      <motion.span
                        className="block h-full rounded-full"
                        style={{ background: r.color }}
                        initial={false}
                        animate={{ width: `${s?.share ?? 0}%` }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </span>
                    <span className="w-[1.6875rem] text-right">{s?.share ?? 0}%</span>
                  </span>
                </td>
                <td className="text-right">{s?.p95}</td>
                <td className="text-right">{s?.price}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-[0.625rem] flex h-[2.625rem] items-center rounded-[0.625rem] border border-line bg-sunken pl-[0.625rem] pr-[0.625rem]">
        <label className="flex items-center gap-[0.625rem] text-[0.8125rem] font-medium text-fg">
          <Switch.Root
            checked={fallback.enabled}
            onCheckedChange={(v) => updateFallback({ enabled: v })}
            className="relative h-4 w-7 shrink-0 rounded-full bg-hover transition-colors duration-200 data-[state=checked]:bg-[#4a8ff5]"
          >
            <Switch.Thumb className="block size-3 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out-quint data-[state=checked]:translate-x-[0.875rem]" />
          </Switch.Root>
          {t.fallback}
        </label>
        <div className={cn("ml-auto flex items-center gap-[0.4375rem] transition-opacity", !fallback.enabled && "opacity-50")}>
          <RouteSelect label={t.fallBackFrom} value={fallback.from} onChange={(v) => updateFallback({ from: v })} routes={routes} disabled={!fallback.enabled} />
          <ArrowRight aria-hidden className="size-3.5 text-subtle" strokeWidth={1.5} />
          <RouteSelect label={t.fallBackTo} value={fallback.to} onChange={(v) => updateFallback({ to: v })} routes={routes} disabled={!fallback.enabled} />
        </div>
      </div>

      <footer className="mt-[0.875rem] flex h-[1.875rem] items-center justify-between">
        <p className="flex items-center gap-[0.5625rem] text-xs text-subtle" role="status">
          <span aria-hidden className={cn("size-[0.3125rem] rounded-full", dirty ? "bg-warning" : "bg-[#3fb970]")} />
          {dirty ? t.unsavedChanges : status}
        </p>
        <button
          type="button"
          disabled={!dirty}
          onClick={() => {
            const policy = { strategy: strategyId, fallback };
            setDeployed(policy);
            onDeploy?.(policy);
          }}
          className="h-[1.875rem] rounded-lg bg-solid px-3 text-[0.8125rem] font-medium text-solid-fg shadow-button transition-[background-color,opacity,transform] duration-150 hover:bg-solid-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
        >
          {deployLabel}
        </button>
      </footer>
    </section>
  );
}
