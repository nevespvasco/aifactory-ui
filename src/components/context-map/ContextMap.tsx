import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { DropdownMenu } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ContextMapKind = "system" | "tools" | "memory" | "file" | "chat" | "tool-result";

export interface ContextMapItem {
  /** Stable id. */
  id: string;
  /** Block title. */
  label: string;
  /** Category; sets the colour and the caption after the size. */
  kind: ContextMapKind;
  /** Size in tokens. */
  tokens: number;
  /** Optional mark before the label (e.g. a vendor glyph). */
  icon?: ReactNode;
  /** With `autoPlay`, when the block enters the window, in ms after mount. */
  at?: number;
  /** With `autoPlay`, later size changes (e.g. a growing chat). */
  updates?: { at: number; tokens: number; duration?: number }[];
}

/** Every piece of UI text except the per-kind captions (`kindLabels`), so the map can be translated. */
export interface ContextMapLabels {
  /** Default name of the unused region (when `freeLabel` is not set). */
  free: string;
  /** Accessible name of the map; sizes are already formatted ("42.4k"). Unset by default. */
  map?: (title: string, used: string, limit: string) => string;
  /** Accessible name of a block. */
  item: (label: string, size: string, kind: string) => string;
  /** Accessible name of the free region. */
  freeItem: (free: string, size: string) => string;
}

/** An agent the map can show; several of them make the agent button a picker. */
export interface ContextMapAgent {
  /** Stable id. */
  id: string;
  /** Agent name. */
  name: string;
  /** Mark before the name. */
  icon?: ReactNode;
  /** Model or second line in the picker, e.g. "Opus 5.5". */
  model?: string;
  /** Window size in tokens of this agent. Defaults to the map's `limit`. */
  limit?: number;
}

export interface ContextMapProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading. */
  title?: string;
  /** Icon before the heading. */
  icon?: ReactNode;
  /** Agent whose context is shown. */
  agent?: { name: string; icon?: ReactNode };
  /** Called when the agent selector is pressed. */
  onAgentClick?: () => void;
  /** Agents to pick from. When set (and `agent` is not), the agent button opens a picker. */
  agents?: ContextMapAgent[];
  /** Controlled id of the selected agent. */
  agentId?: string;
  /** Initial selected agent when uncontrolled. Defaults to the first one. */
  defaultAgentId?: string;
  /** Called with the id of the agent chosen in the picker. */
  onAgentChange?: (id: string) => void;
  /** Blocks in insertion order. */
  items: ContextMapItem[];
  /** Window size in tokens. */
  limit: number;
  /** Plays `at` / `updates` timings. */
  autoPlay?: boolean;
  /** Note under the map. */
  note?: ReactNode;
  /** Label of the unused region (default `labels.free`). */
  freeLabel?: string;
  /** Override any UI text. */
  labels?: Partial<ContextMapLabels>;
  /** Captions per kind. */
  kindLabels?: Partial<Record<ContextMapKind, string>>;
  /** Called when a block is pressed. */
  onItemClick?: (id: string) => void;
  /** Map width in px. */
  width?: number;
  /** Map height in px. */
  height?: number;
}

const defaultLabels: ContextMapLabels = {
  free: "Free",
  item: (label, size, kind) => `${label}, ${kind} \u2013 ${size} tokens`,
  freeItem: (free, size) => `${free} \u2013 ${size} tokens`,
};

const tones: Record<ContextMapKind, { box: string; label: string; sub: string }> = {
  system: { box: "bg-white/7 ring-inset", label: "text-white/70 light:text-black/63", sub: "text-white/70 light:text-black/63" },
  tools: {
    box: "bg-[#5cc6ee]/16 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#5cc6ee_42%,transparent)] light:bg-[#14b3f0]/8 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#14b3f0_28%,transparent)]",
    label: "text-[#5cc6ee] light:text-[#08658c]",
    sub: "text-[#5cc6ee] light:text-[#08658c]",
  },
  memory: {
    box: "bg-[#b98af0]/18 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#b98af0_45%,transparent)] light:bg-[#a651f0]/10 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#a651f0_30%,transparent)]",
    label: "text-[#d7bcf6] light:text-[#8a35d6]",
    sub: "text-[#d7bcf6] light:text-[#8a35d6]",
  },
  chat: {
    box: "bg-[#b98af0]/17 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#b98af0_42%,transparent)] light:bg-[#a651f0]/9 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#a651f0_28%,transparent)]",
    label: "text-[#d1b2f5] light:text-[#8a35d6]",
    sub: "text-[#d1b2f5] light:text-[#8a35d6]",
  },
  file: {
    box: "bg-[#4fb0fe]/18 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#4fb0fe_45%,transparent)] light:bg-[#0060e2]/8 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#0060e2_26%,transparent)]",
    label: "text-[#8bcbfe] light:text-[#005bb0]",
    sub: "text-[#8bcbfe] light:text-[#005bb0]",
  },
  "tool-result": {
    box: "bg-[#f5a45c]/16 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#f5a45c_42%,transparent)] light:bg-[#e8710a]/9 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#e8710a_28%,transparent)]",
    label: "text-[#f5b062] light:text-[#a85a00]",
    sub: "text-[#f5b062] light:text-[#a85a00]",
  },
};

const defaultKindLabels: Record<ContextMapKind, string> = {
  system: "System prompt",
  tools: "Tools",
  memory: "Memory",
  file: "File",
  chat: "Chat",
  "tool-result": "Tool result",
};

const fmt = (n: number) => {
  const k = n / 1000;
  return (k >= 100 ? Math.round(k).toString() : k.toFixed(1).replace(/\.0$/, "")) + "k";
};

interface Rect { x: number; y: number; w: number; h: number }

/** Binary treemap: try every split of the list, cut along the longer side, keep the one whose blocks come out closest to square (area-weighted). */
function layout(items: { id: string; v: number }[], r: Rect, out: Map<string, Rect>) {
  if (!items.length) return;
  if (items.length === 1) {
    out.set(items[0].id, r);
    return;
  }
  const total = items.reduce((s, i) => s + i.v, 0) || 1;
  let best: { worst: number; map: Map<string, Rect> } | null = null;
  for (let k = 1; k < items.length; k++) {
    const a = items.slice(0, k), b = items.slice(k);
    const f = a.reduce((s, i) => s + i.v, 0) / total;
    const map = new Map<string, Rect>();
    if (r.w > r.h) {
      layout(a, { ...r, w: r.w * f }, map);
      layout(b, { ...r, x: r.x + r.w * f, w: r.w * (1 - f) }, map);
    } else {
      layout(a, { ...r, h: r.h * f }, map);
      layout(b, { ...r, y: r.y + r.h * f, h: r.h * (1 - f) }, map);
    }
    let worst = 0;
    for (const q of map.values()) worst += Math.max(q.w, q.h) ** 2;
    if (!best || worst < best.worst) best = { worst, map };
  }
  best!.map.forEach((v, k) => out.set(k, v));
}

interface Segment { start: number; from: number; to: number; dur: number }
const easeOut = (p: number) => 1 - (1 - p) * (1 - p);
const valueAt = (segs: Segment[] | undefined, t: number) => {
  if (!segs?.length) return 0;
  let seg = segs[0];
  for (const x of segs) if (x.start <= t) seg = x;
  const p = Math.min(1, Math.max(0, (t - seg.start) / seg.dur));
  return seg.from + (seg.to - seg.from) * easeOut(p);
};

/**
 * Sizes that glide to their targets in steps of 48 ms. `now` is what is written out; `settled` trails it by `lag`
 * and drives the geometry and the accessible names.
 */
function useTweenedSizes(targets: Record<string, number>, durations: Record<string, number>, animate: boolean, lag = 130) {
  const segs = useRef<Record<string, Segment[]>>({});
  const [tick, setTick] = useState(0);
  const key = JSON.stringify(targets);
  const dkey = JSON.stringify(durations);
  useEffect(() => {
    const now = performance.now();
    for (const [id, to] of Object.entries(targets)) {
      const list = (segs.current[id] ??= []);
      const last = list[list.length - 1];
      if (!last) list.push({ start: now, from: to, to, dur: durations[id] });
      else if (last.to !== to) list.push({ start: now, from: valueAt(list, now), to, dur: durations[id] });
    }
    if (!animate) return;
    let raf = 0, prev = 0;
    const loop = (t: number) => {
      if (t - prev >= 48) {
        prev = t;
        setTick((n) => n + 1);
      }
      const busy = Object.values(segs.current).some((l) => performance.now() - l[l.length - 1].start < l[l.length - 1].dur + lag);
      if (busy) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, dkey, animate, lag]);
  void tick;
  const t = performance.now();
  const now: Record<string, number> = {};
  const settled: Record<string, number> = {};
  for (const id of Object.keys(targets)) {
    if (!animate) {
      now[id] = settled[id] = targets[id];
      continue;
    }
    const list = segs.current[id];
    now[id] = list ? valueAt(list, t) : targets[id];
    settled[id] = list ? valueAt(list, Math.max(t - lag, list[0].start)) : targets[id];
  }
  return { now, settled };
}

const fade = { maskImage: "linear-gradient(90deg,#000 calc(100% - 14px),transparent)", WebkitMaskImage: "linear-gradient(90deg,#000 calc(100% - 14px),transparent)" };
const DASH = "var(--cm-dash)";
const TIP_EASE = "cubic-bezier(0.32,0.72,0.24,1)";

/** Treemap of what occupies an agent's context window, with the free space alongside. */
export function ContextMap({
  title = "Context",
  icon,
  agent,
  onAgentClick,
  agents,
  agentId,
  defaultAgentId,
  onAgentChange,
  items,
  limit,
  autoPlay = false,
  note,
  freeLabel: freeLabelProp,
  labels: labelOverrides,
  kindLabels,
  onItemClick,
  width = 680,
  height = 280,
  className,
  style,
  ...rest
}: ContextMapProps) {
  const reduce = useReducedMotion();
  const [pickedId, setPickedId] = useControllableState<string | undefined>({ value: agentId, defaultValue: defaultAgentId ?? agents?.[0]?.id, onChange: (id) => id && onAgentChange?.(id) });
  const [pickerOpen, setPickerOpen] = useState(false);
  const picked = agents?.find((a) => a.id === pickedId) ?? agents?.[0];
  const shownAgent = agent ?? picked;
  const windowTokens = picked?.limit ?? limit;
  const t = { ...defaultLabels, ...labelOverrides };
  const freeLabel = freeLabelProp ?? t.free;
  // Animation clock: `autoPlay` only chooses where it starts.
  const startElapsed = autoPlay ? 0 : Infinity;
  const [elapsed, setElapsed] = useState(startElapsed);

  useEffect(() => {
    if (!autoPlay) { setElapsed(Infinity); return; }
    setElapsed(0);
    const times = new Set<number>();
    items.forEach((i) => { if (i.at) times.add(i.at); i.updates?.forEach((u) => times.add(u.at)); });
    const timers = [...times].map((t) => setTimeout(() => setElapsed((e) => Math.max(e, t)), t));
    return () => timers.forEach(clearTimeout);
  }, [autoPlay, items]);

  const current = useMemo(
    () =>
      items
        .filter((i) => (i.at ?? 0) <= elapsed)
        .map((i) => {
          const ups = (i.updates ?? []).filter((u) => u.at <= elapsed);
          const up = ups[ups.length - 1];
          return { ...i, tokens: up ? up.tokens : i.tokens, duration: up?.duration ?? 580 };
        }),
    [items, elapsed],
  );

  const targets = useMemo(() => Object.fromEntries(current.map((i) => [i.id, i.tokens])), [current]);
  const durations = useMemo(() => Object.fromEntries(current.map((i) => [i.id, i.duration])), [current]);
  const sizes = useTweenedSizes(targets, durations, !reduce && autoPlay);
  const sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
  const used = sum(sizes.settled);
  const shownUsed = sum(sizes.now);
  const kinds = { ...defaultKindLabels, ...kindLabels };

  const pad = 3, g = 1.5;
  const iw = width - pad * 2, ih = height - pad * 2;
  const usedW = Math.min(1, used / windowTokens) * iw;
  const rects = useMemo(() => {
    const m = new Map<string, Rect>();
    layout(
      current.map((i) => ({ id: i.id, v: sizes.settled[i.id] ?? i.tokens })).filter((i) => i.v > 0),
      { x: pad, y: pad, w: usedW, h: ih },
      m,
    );
    return m;
  }, [current, usedW, ih, sizes.settled]);
  // While the demo plays the sizes already glide in small steps; otherwise a change of items glides by transition.
  const stepped = autoPlay && !reduce;
  const move = stepped ? "" : "transition-[transform,width,height] duration-[550ms] ease-out-quint motion-reduce:transition-none";

  const limitPill = "h-[18px] rounded-[4px] bg-white/7 light:bg-black/4 px-1.5 text-[11px] font-medium leading-[18px] text-white/62 tabular-nums";
  const agentButtonClass =
    "inline-flex h-7 items-center gap-[7px] rounded-[8px] bg-[#232326] light:bg-[#fff] pl-2 pr-1.5 text-[0.8125rem] text-white/62 ring-card transition-shadow duration-[160ms] ease-[ease] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.4)] data-[state=open]:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_3px_rgb(0_0_0/0.45)]";
  const agentButtonBody = shownAgent && (
    <>
      {shownAgent.icon && <span aria-hidden className="[&_svg]:size-[0.875rem]">{shownAgent.icon}</span>}
      <span>{shownAgent.name}</span>
      <span className={limitPill}>{fmt(windowTokens)}</span>
      <ChevronDown
        aria-hidden
        className="-ml-0.5 size-3 text-white/50"
        strokeWidth={2.2}
        style={{ transform: pickerOpen ? "rotate(180deg)" : "none", transition: `transform 0.18s ${TIP_EASE}` }}
      />
    </>
  );
  const shining = autoPlay && !reduce && elapsed !== Infinity && Math.abs(shownUsed - used) > 1;

  return (
    <section {...rest} className={cn("max-w-full", className)} style={{ ...style, width }}>
      <header className="flex h-7 items-center">
        <span aria-hidden className="mr-2 [&_svg]:size-4">
          {icon ?? (
            <svg viewBox="0 0 14 14">
              <rect x="1" y="1" width="6.5" height="12" rx="1.6" fill="#4fb0fe" />
              <rect x="9" y="1" width="4" height="5" rx="1.3" fill="#3973a2" />
              <rect x="9" y="7.5" width="4" height="5.5" rx="1.3" fill="#2a4f73" />
            </svg>
          )}
        </span>
        <h3 className="m-0 text-[0.8125rem] font-medium text-white">{title}</h3>
        {shownAgent && (
          <div className="relative ml-2">
            {agents?.length && !agent ? (
              <DropdownMenu.Root open={pickerOpen} onOpenChange={setPickerOpen}>
                <DropdownMenu.Trigger className={agentButtonClass}>{agentButtonBody}</DropdownMenu.Trigger>
                <DropdownMenu.Content
                  align="start"
                  sideOffset={2}
                  className="z-50 w-[250px] origin-top-left rounded-[10px] bg-[#232326] light:bg-[#fff] p-1 ring-card animate-[ui-in_0.16s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-scale:0.97] [--in-y:3px]"
                >
                  <DropdownMenu.RadioGroup value={picked?.id} onValueChange={setPickedId} className="contents">
                    {agents.map((a) => (
                      <DropdownMenu.RadioItem
                        key={a.id}
                        value={a.id}
                        className="mb-px flex h-11 cursor-pointer items-center gap-[9px] rounded-[7px] pl-1.5 pr-2 outline-none last:mb-0 data-[highlighted]:bg-white/7 data-[state=checked]:bg-white/7"
                      >
                        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-[6px] bg-[#232326] light:bg-[#fff] ring-card [&_svg]:size-[13px]">{a.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.8125rem] font-medium leading-4 text-white/90">{a.name}</span>
                          {a.model && <span className="block truncate text-[11.5px] leading-[14px] text-white/50 light:text-black/60">{a.model}</span>}
                        </span>
                        <span className={limitPill}>{fmt(a.limit ?? limit)}</span>
                      </DropdownMenu.RadioItem>
                    ))}
                  </DropdownMenu.RadioGroup>
                </DropdownMenu.Content>
              </DropdownMenu.Root>
            ) : (
              <button type="button" onClick={onAgentClick} className={agentButtonClass}>
                {agentButtonBody}
              </button>
            )}
          </div>
        )}
        <span className="ml-auto text-xs tabular-nums text-white/50 light:text-black/60">
          <b
            className={cn("font-medium", shining ? "animate-[ui-shine_1.1s_linear_infinite] bg-clip-text text-transparent" : "text-white")}
            style={shining ? { backgroundImage: "linear-gradient(90deg, rgb(255 255 255/0.9) 0%, rgb(255 255 255/0.9) 35%, #fff 50%, rgb(255 255 255/0.9) 65%, rgb(255 255 255/0.9) 100%)", backgroundSize: "300% 100%" } : undefined}
          >
            {fmt(shownUsed)}
          </b>
          <span>{" / "}{fmt(windowTokens)}</span>
        </span>
        <span className="ml-2.5 h-5 rounded-[5px] bg-black/5 px-1.5 text-[0.71875rem] font-medium leading-5 text-white/62 tabular-nums">
          {Math.round((shownUsed / windowTokens) * 100)}%
        </span>
      </header>

      <div
        role="list"
        aria-label={t.map?.(title, fmt(used), fmt(windowTokens))}
        className="relative mt-3 overflow-hidden rounded-[10px] bg-card ring-card"
        style={{ height }}
      >
        {current.map((it) => {
          const r = rects.get(it.id) ?? { x: pad, y: pad, w: g * 2, h: g * 2 };
          const tone = tones[it.kind];
          const w = r.w - g * 2;
          const h = r.h - g * 2;
          const Tag = onItemClick ? "button" : "div";
          return (
            <Tag
              key={it.id}
              role={onItemClick ? undefined : "listitem"}
              type={onItemClick ? "button" : undefined}
              onClick={onItemClick ? () => onItemClick(it.id) : undefined}
              aria-label={t.item(it.label, fmt(sizes.settled[it.id] ?? it.tokens), kinds[it.kind])}
              className={cn(
                "absolute overflow-hidden rounded-[6px] px-[9px] pt-[7px] text-left",
                move,
                tone.box,
                onItemClick && "hover:brightness-125",
              )}
              style={{ left: 0, top: 0, transform: `translate(${r.x + g}px, ${r.y + g}px)`, width: Math.max(w, 0), height: Math.max(h, 0) }}
            >
              <span className={cn("flex h-[15px] items-center gap-1.5 whitespace-nowrap text-xs font-medium leading-[15px] transition-opacity duration-[220ms]", tone.label, w < 44 && "opacity-0")} style={fade}>
                {it.icon && <span aria-hidden className="shrink-0 [&_svg]:size-3">{it.icon}</span>}
                {it.label}
              </span>
              <span
                className={cn("mt-px block whitespace-nowrap text-[0.71875rem] leading-[14px] tabular-nums opacity-80 transition-opacity duration-[220ms]", tone.sub, (h < 46 || w < 44) && "opacity-0")}
                style={fade}
              >
                {fmt(sizes.now[it.id] ?? it.tokens)}
                <span className={cn("ml-[3px] transition-[opacity,visibility] duration-[220ms]", w < 120 && "invisible opacity-0")}>· {kinds[it.kind]}</span>
              </span>
            </Tag>
          );
        })}
        <div
          role="listitem"
          aria-label={t.freeItem(freeLabel, fmt(Math.max(windowTokens - used, 0)))}
          className={cn("absolute overflow-hidden rounded-[6px] px-[9px] pt-[7px] [--cm-dash:rgb(255_255_255/0.2)] [--cm-stripe:rgb(255_255_255/0.035)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#ffffff_16%,transparent)] light:[--cm-dash:rgb(0_0_0/0.18)] light:[--cm-stripe:rgb(0_0_0/0.04)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.16)]", move)}
          style={{
            left: 0,
            top: 0,
            transform: `translate(${pad + usedW + g}px, ${pad + g}px)`,
            width: Math.max(iw - usedW - g * 2, 0),
            height: ih - g * 2,
            backgroundImage: `${[90, 90, 180, 180].map((a) => `repeating-linear-gradient(${a}deg, ${DASH} 0 4px, transparent 4px 7px)`).join(", ")}, repeating-linear-gradient(135deg, transparent 0 8px, var(--cm-stripe) 8px 9px)`,
            backgroundSize: "calc(100% - 4px) 1px, calc(100% - 4px) 1px, 1px calc(100% - 4px), 1px calc(100% - 4px), auto",
            backgroundPosition: "2px 2px, 2px calc(100% - 2px), 2px 2px, calc(100% - 2px) 2px, 0 0",
            backgroundRepeat: "no-repeat, no-repeat, no-repeat, no-repeat, repeat",
          }}
        >
          <span className="block h-[15px] text-xs font-medium leading-[15px] text-white/50 light:text-black/60">{freeLabel}</span>
          <span className="mt-px block text-[0.71875rem] leading-[14px] text-white/50 light:text-black/60 tabular-nums opacity-70">{fmt(Math.max(windowTokens - shownUsed, 0))}</span>
        </div>
      </div>
      {note && <p className="m-0 mt-2.5 text-xs tabular-nums text-white/50 light:text-black/60">{note}</p>}
    </section>
  );
}
