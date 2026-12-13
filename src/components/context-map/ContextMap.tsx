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
  updates?: { at: number; tokens: number }[];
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
  system: { box: "bg-white/7 ring-inset", label: "text-white/70", sub: "text-white/70" },
  tools: { box: "bg-[#5cc6ee]/16 [box-shadow:inset_0_0_0_0.5px_rgb(92_198_238/0.42)]", label: "text-[#5cc6ee]", sub: "text-[#5cc6ee]" },
  memory: { box: "bg-[#b98af0]/18 [box-shadow:inset_0_0_0_0.5px_rgb(185_138_240/0.45)]", label: "text-[#d7bcf6]", sub: "text-[#d7bcf6]" },
  chat: { box: "bg-[#b98af0]/17 [box-shadow:inset_0_0_0_0.5px_rgb(185_138_240/0.42)]", label: "text-[#d7bcf6]", sub: "text-[#d7bcf6]" },
  file: { box: "bg-[#4fb0fe]/18 [box-shadow:inset_0_0_0_0.5px_rgb(79_176_254/0.45)]", label: "text-[#8bcbfe]", sub: "text-[#8bcbfe]" },
  "tool-result": { box: "bg-[#f5a45c]/16 [box-shadow:inset_0_0_0_0.5px_rgb(245_164_92/0.42)]", label: "text-[#f5b062]", sub: "text-[#f5b062]" },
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

/** Binary treemap: split the list where the two halves are most balanced, cut along the longer side. */
function layout(items: { id: string; v: number }[], r: Rect, out: Map<string, Rect>) {
  if (!items.length) return;
  if (items.length === 1) {
    out.set(items[0].id, r);
    return;
  }
  const total = items.reduce((s, i) => s + i.v, 0);
  let acc = 0, k = 1, best = Infinity;
  for (let i = 0; i < items.length - 1; i++) {
    acc += items[i].v;
    const d = Math.abs(total / 2 - acc);
    if (d < best) { best = d; k = i + 1; }
  }
  const a = items.slice(0, k), b = items.slice(k);
  const f = a.reduce((s, i) => s + i.v, 0) / (total || 1);
  if (r.w > r.h) {
    layout(a, { ...r, w: r.w * f }, out);
    layout(b, { ...r, x: r.x + r.w * f, w: r.w * (1 - f) }, out);
  } else {
    layout(a, { ...r, h: r.h * f }, out);
    layout(b, { ...r, y: r.y + r.h * f, h: r.h * (1 - f) }, out);
  }
}

function useTween(target: number, animate: boolean, duration = 600) {
  const [v, setV] = useState(target);
  const ref = useRef(target);
  useEffect(() => {
    if (!animate) { ref.current = target; setV(target); return; }
    const from = ref.current, start = performance.now();
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      ref.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      if (p === 1 || now - last >= 48) {
        last = now;
        setV(ref.current);
      }
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, animate, duration]);
  return v;
}

const fade = { maskImage: "linear-gradient(90deg,#000 calc(100% - 14px),transparent)", WebkitMaskImage: "linear-gradient(90deg,#000 calc(100% - 14px),transparent)" };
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
          return { ...i, tokens: ups.length ? ups[ups.length - 1].tokens : i.tokens };
        }),
    [items, elapsed],
  );

  const used = current.reduce((s, i) => s + i.tokens, 0);
  const shownUsed = useTween(used, !reduce);
  const kinds = { ...defaultKindLabels, ...kindLabels };

  const pad = 3, g = 1.5;
  const iw = width - pad * 2, ih = height - pad * 2;
  const usedW = Math.min(1, used / windowTokens) * iw;
  const rects = useMemo(() => {
    const m = new Map<string, Rect>();
    layout(current.map((i) => ({ id: i.id, v: i.tokens })), { x: pad, y: pad, w: usedW, h: ih }, m);
    return m;
  }, [current, usedW, ih]);
  const move = "transition-[left,top,width,height,opacity] duration-[550ms] ease-out-quint motion-reduce:transition-none";

  const agentButtonClass =
    "inline-flex h-7 items-center gap-[7px] rounded-[8px] bg-[#232326] pl-2 pr-1.5 text-[0.8125rem] tracking-[-0.015em] text-white/62 ring-card transition-shadow hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.4)]";
  const agentButtonBody = shownAgent && (
    <>
      {shownAgent.icon && <span aria-hidden className="[&_svg]:size-[0.875rem]">{shownAgent.icon}</span>}
      <span>{shownAgent.name}</span>
      <span className="ml-1.5 h-3.5 rounded-[4px] bg-white/7 px-[3px] text-[11px] font-medium leading-[14px] text-white/62 tabular-nums">{fmt(windowTokens)}</span>
      <ChevronDown
        aria-hidden
        className="ml-1 size-3 text-white/45"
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
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={2}
                    className="z-50 w-[250px] origin-top-left rounded-[10px] bg-[#232326] p-1 ring-card animate-[ui-in_0.16s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-y:-4px]"
                  >
                    <DropdownMenu.RadioGroup value={picked?.id} onValueChange={setPickedId}>
                      {agents.map((a) => (
                        <DropdownMenu.RadioItem
                          key={a.id}
                          value={a.id}
                          className="flex h-11 cursor-pointer items-center gap-3 rounded-[8px] px-2 outline-none data-[highlighted]:bg-white/7 data-[state=checked]:bg-white/7"
                        >
                          <span aria-hidden className="grid size-[25px] shrink-0 place-items-center rounded-[7px] bg-[#1c1c1e] ring-card [&_svg]:size-3.5">{a.icon}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[0.8125rem] font-medium leading-[1.0625rem] text-white">{a.name}</span>
                            {a.model && <span className="block truncate text-xs leading-4 text-white/45">{a.model}</span>}
                          </span>
                          <span className="rounded-[5px] bg-white/8 px-1.5 text-[0.71875rem] font-medium leading-[22px] text-white/62 tabular-nums">{fmt(a.limit ?? limit)}</span>
                        </DropdownMenu.RadioItem>
                      ))}
                    </DropdownMenu.RadioGroup>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            ) : (
              <button type="button" onClick={onAgentClick} className={agentButtonClass}>
                {agentButtonBody}
              </button>
            )}
          </div>
        )}
        <span className="ml-auto text-xs tabular-nums text-white/45">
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
        className="relative mt-3 overflow-hidden rounded-[10px] bg-[#1c1c1f] ring-card"
        style={{ height }}
      >
        {current.map((it) => {
          const r = rects.get(it.id)!;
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
              aria-label={t.item(it.label, fmt(it.tokens), kinds[it.kind])}
              className={cn(
                "absolute overflow-hidden rounded-[6px] px-[9px] pt-[7px] text-left",
                move,
                tone.box,
                onItemClick && "hover:brightness-125",
              )}
              style={{ left: r.x + g, top: r.y + g, width: Math.max(w, 0), height: Math.max(h, 0) }}
            >
              <span className={cn("flex h-[15px] items-center gap-1.5 whitespace-nowrap text-xs font-medium leading-[15px] transition-opacity duration-[220ms]", tone.label, w < 44 && "opacity-0")} style={fade}>
                {it.icon && <span aria-hidden className="shrink-0 [&_svg]:size-3">{it.icon}</span>}
                {it.label}
              </span>
              <span
                className={cn("mt-px block whitespace-nowrap text-[0.71875rem] leading-[14px] tabular-nums opacity-70 transition-opacity duration-[220ms]", tone.sub, (h < 46 || w < 44) && "opacity-0")}
                style={fade}
              >
                {fmt(it.tokens)}
                {w >= 120 && <span className="ml-[3px]">· {kinds[it.kind]}</span>}
              </span>
            </Tag>
          );
        })}
        <div
          role="listitem"
          aria-label={t.freeItem(freeLabel, fmt(Math.max(windowTokens - used, 0)))}
          className={cn("absolute overflow-hidden rounded-[6px] px-[9px] pt-[7px] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.16)]", move)}
          style={{
            left: pad + usedW + g,
            top: pad + g,
            width: Math.max(iw - usedW - g * 2, 0),
            height: ih - g * 2,
            backgroundImage: "repeating-linear-gradient(135deg, transparent 0 8px, rgb(255 255 255 / 0.035) 8px 9px)",
          }}
        >
          <span className="block h-[15px] text-xs font-medium leading-[15px] text-white/45">{freeLabel}</span>
          <span className="mt-px block text-[0.71875rem] leading-[14px] text-white/45 tabular-nums">{fmt(Math.max(windowTokens - shownUsed, 0))}</span>
        </div>
      </div>
      {note && <p className="m-0 mt-2.5 text-xs text-white/28">{note}</p>}
    </section>
  );
}
