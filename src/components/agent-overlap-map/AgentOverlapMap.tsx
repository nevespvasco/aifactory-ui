import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type OverlapSeverity = "decision" | "heads-up" | "minor";

/** A 3×3 pixel mark: `cells` are the lit cells, 0–8 row by row, painted in `color`. */
export interface OverlapGlyph {
  color: string;
  /** Colour in the light theme. Defaults to `color`. */
  lightColor?: string;
  cells: number[];
}

export interface OverlapAgent {
  id: string;
  /** Person the agent session belongs to. */
  name: string;
  /** Full name, shown as the heading of the detail card. Defaults to `name`. */
  fullName?: string;
  /** What the session is working on, shown in the detail card, e.g. "Design tokens". */
  task?: ReactNode;
  /** Pixel mark identifying the session; it pulses while the agent is active. Takes the place of `icon`. */
  glyph?: OverlapGlyph;
  /** Small glyph identifying the session, when there is no `glyph`. */
  icon?: ReactNode;
  /** Coding tool name, e.g. "Claude Code". */
  tool?: string;
  /** Vendor mark of the tool. */
  toolIcon?: ReactNode;
  /** Column the agent is drawn in. */
  side: "left" | "right";
  /** Ids of the agent's overlaps in the order its detail card lists them. The rest follow in map order. */
  overlaps?: string[];
}

export interface AgentOverlap {
  id: string;
  /** Kind of overlap, e.g. "Same files". */
  label: string;
  severity: OverlapSeverity;
  /** Ids of the agents involved (two or more). */
  agents: string[];
  /** Explanation shown next to the label in the detail cards, e.g. "Sam's and Ava's agents both touched tokens/colors.css". */
  detail?: ReactNode;
}

/** Every UI text of the map, so it can be translated. */
export interface AgentOverlapMapLabels {
  /** Legend copy per severity. */
  severities: Record<OverlapSeverity, string>;
  /** Footer note listing the agents without overlaps, e.g. "Jonas is in sync". */
  inSync: (names: string[]) => string;
  /** Accessible name of an overlap pill. `detail` is the overlap's detail when it is a string. */
  overlap: (label: string, names: string[], detail?: string) => string;
  /**
   * Accessible name of an agent node, e.g. "Lena Codex (Lena Vogel), 2 overlaps". `name` and `tool` are the visible words
   * and must come first and in this order (WCAG 2.5.3); `fullName` is the agent's `fullName` when it differs.
   */
  agent: (name: string, tool: string | undefined, overlaps: number, fullName?: string) => string;
  /** Accessible name of an agent's detail card, e.g. "Lena Vogel’s Codex". */
  card: (name: string, tool: string | undefined) => string;
  /** Accessible name of the list of overlaps in a detail card. */
  overlapList: string;
  /** Accessible name of the detail card's close button. */
  close: string;
}

export interface AgentOverlapMapProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  agents: OverlapAgent[];
  overlaps: AgentOverlap[];
  /** Names of agents with no overlaps, summarised in the footer. */
  inSync?: string[];
  /** Icon before the footer note. Defaults to a dimmed full pixel mark. */
  inSyncIcon?: ReactNode;
  /** @deprecated Use `labels.severities`. */
  severityLabels?: Record<OverlapSeverity, string>;
  /** Draw the links and stagger the nodes in on mount. */
  animate?: boolean;
  /** Called when an overlap pill is activated, in addition to toggling its detail card. */
  onOverlapSelect?: (overlap: AgentOverlap) => void;
  /** Called when an agent is activated, in addition to toggling its detail card. */
  onAgentSelect?: (agent: OverlapAgent) => void;
  /** Id of the selected agent, or `null` for none (controlled). The selected agent stays highlighted with its detail card open until it is deselected, beyond hover. */
  selectedAgent?: string | null;
  /** Initial selection when `selectedAgent` is not set. Nothing is selected by default. */
  defaultSelectedAgent?: string | null;
  /** Called with the id of the agent that becomes selected, or `null` when the selection is cleared (Esc, ×, click outside, activating the agent again). */
  onSelectedAgentChange?: (id: string | null) => void;
  /** Id of the overlap whose detail card is open, or `null` for none (controlled). */
  selectedOverlap?: string | null;
  /** Initial open overlap when `selectedOverlap` is not set. */
  defaultSelectedOverlap?: string | null;
  /** Called with the id of the overlap whose card opens, or `null` when it closes. */
  onSelectedOverlapChange?: (id: string | null) => void;
  /** Override any UI text. */
  labels?: Partial<AgentOverlapMapLabels>;
}

const defaultLabels: AgentOverlapMapLabels = {
  severities: { decision: "Needs a decision", "heads-up": "Heads-up", minor: "Minor" },
  inSync: (names) => (names.length === 1 ? `${names[0]} is in sync` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} are in sync`),
  overlap: (label, names, detail) => (detail ? `${label} – ${detail}` : `${label}: ${names.join(", ")}`),
  agent: (name, tool, n, fullName) =>
    `${name}${tool ? ` ${tool}` : ""}${fullName && fullName !== name ? ` (${fullName})` : ""}, ${n} ${n === 1 ? "overlap" : "overlaps"}`,
  card: (name, tool) => (tool ? `${name}’s ${tool}` : name),
  overlapList: "Overlaps",
  close: "Close",
};

/** `--tone` is the severity's colour (legend dot, lit link, lit ring); `--tint` the pill and chip fill. */
const tone: Record<OverlapSeverity, string> = {
  decision: "[--tone:#ff6369] [--tint:rgb(255_90_80/0.16)] text-[#ff8f8a] light:[--tone:#e5484d] light:[--tint:rgb(255_90_80/0.12)] light:text-[#dd4425]",
  "heads-up": "[--tone:#e6c24d] [--tint:rgb(255_170_60/0.16)] text-[#ffb35c] light:[--tone:#e8a200] light:[--tint:rgb(255_170_60/0.2)] light:text-[#b25e00]",
  minor: "[--tone:rgb(255_255_255/0.34)] [--tint:rgb(255_255_255/0.08)] text-white/70 light:[--tone:rgb(0_0_0/0.3)] light:[--tint:rgb(0_0_0/0.05)] light:text-black/61",
};

const NODE_W = 196;
const NODE_H = 32;
const NODE_PITCH = 44;
const PILL_PITCH = 40;
const PILL_H = 22;
const WIDTH = 684;
const CARD_W = 272;
const CARD_GAP = 6;

const keyframes =
  `@keyframes ui-agent-overlap-map-fade{from{opacity:0}}` +
  `@keyframes ui-agent-overlap-map-in{from{opacity:0;transform:translate(-50%,-50%) scale(0.9)}to{opacity:1;transform:translate(-50%,-50%)}}` +
  `@keyframes ui-agent-overlap-map-pulse{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(1.3)}}` +
  `@keyframes ui-agent-overlap-map-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}` +
  `@keyframes ui-agent-overlap-map-pixel{0%,100%{opacity:1}50%{opacity:0.2}}` +
  `@keyframes ui-agent-overlap-map-pop{from{opacity:0;transform:translateY(var(--ty,0px)) translateY(var(--pop-y,-4px)) scale(0.98)}}`;

/** The 3×3 pixel mark; while `active` every cell pulses, in a diagonal wave. */
function Glyph({ glyph, active, className, cellClassName }: { glyph: OverlapGlyph; active?: boolean; className?: string; cellClassName?: string }) {
  return (
    <span aria-hidden className={cn("flex size-4 shrink-0 items-center justify-center", className)}>
      <span className="grid size-3 grid-cols-3 gap-[1.5px]">
        {Array.from({ length: 9 }, (_, i) => (
          <i
            key={i}
            className={cn("size-[3px] rounded-[1px] bg-[var(--c)] light:bg-[var(--cl)]", cellClassName, !glyph.cells.includes(i) && "opacity-0", active && `animate-[ui-agent-overlap-map-pixel_1.2s_ease-in-out_infinite_backwards]`)}
            style={{ "--c": glyph.color, "--cl": glyph.lightColor ?? glyph.color, animationDelay: active ? `${((i % 3) + Math.floor(i / 3)) * 120}ms` : undefined } as CSSProperties}
          />
        ))}
      </span>
    </span>
  );
}

const FULL: OverlapGlyph = { color: "", cells: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
const plain = (n: ReactNode) => (typeof n === "string" ? n : undefined);

/** Where parallel agent sessions collide: agents on both sides, the overlaps between them in the middle. */
export function AgentOverlapMap({
  title = "Agent overlaps",
  agents,
  overlaps,
  inSync = [],
  inSyncIcon,
  severityLabels,
  animate = true,
  onOverlapSelect,
  onAgentSelect,
  selectedAgent,
  defaultSelectedAgent = null,
  onSelectedAgentChange,
  selectedOverlap,
  defaultSelectedOverlap = null,
  onSelectedOverlapChange,
  labels: labelOverrides,
  className,
  ...props
}: AgentOverlapMapProps) {
  const text = { ...defaultLabels, ...labelOverrides, severities: { ...defaultLabels.severities, ...severityLabels, ...labelOverrides?.severities } };
  const [selectedId, setSelectedId] = useControllableState<string | null>({ value: selectedAgent, defaultValue: defaultSelectedAgent, onChange: onSelectedAgentChange });
  const [openOverlapId, setOpenOverlapId] = useControllableState<string | null>({ value: selectedOverlap, defaultValue: defaultSelectedOverlap, onChange: onSelectedOverlapChange });
  const cardId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const fit = useFitScale<HTMLDivElement>(WIDTH);
  const [hot, setHot] = useState<{ agent?: string; overlap?: string } | null>(null);
  // Id of the open card that did not fit below its anchor and is drawn above it.
  const [flipped, setFlipped] = useState<string | null>(null);

  const left = agents.filter((a) => a.side === "left");
  const right = agents.filter((a) => a.side === "right");
  const height = Math.max(left.length * NODE_PITCH, right.length * NODE_PITCH, overlaps.length * PILL_PITCH) + 28;
  const listOf = (a: OverlapAgent) => (a.side === "left" ? left : right);
  const nodeY = (a: OverlapAgent) => { const list = listOf(a); return height / 2 + (list.indexOf(a) - (list.length - 1) / 2) * NODE_PITCH; };
  const nodeX = (a: OverlapAgent) => (a.side === "left" ? 0 : WIDTH - NODE_W);
  const pillY = (j: number) => height / 2 + (j - (overlaps.length - 1) / 2) * PILL_PITCH;
  const cx = WIDTH / 2;
  const nameOf = (id: string) => agents.find((a) => a.id === id)?.name ?? id;

  const selected = selectedId == null ? undefined : agents.find((a) => a.id === selectedId);
  const openOverlap = openOverlapId == null ? undefined : overlaps.find((o) => o.id === openOverlapId);

  // One active thing at a time: what is hovered or focused, else what is selected.
  const active = hot ?? (selected ? { agent: selected.id } : openOverlap ? { overlap: openOverlap.id } : null);
  const activeOverlaps = new Set(overlaps.filter((o) => (active?.overlap ? o.id === active.overlap : !!active?.agent && o.agents.includes(active.agent))).map((o) => o.id));
  const litAgents = new Set(active?.agent ? [active.agent] : overlaps.filter((o) => o.id === active?.overlap).flatMap((o) => o.agents));
  const related = new Set([...litAgents, ...overlaps.filter((o) => activeOverlaps.has(o.id)).flatMap((o) => o.agents)]);

  const agentOverlaps = (a: OverlapAgent) => {
    const mine = overlaps.filter((o) => o.agents.includes(a.id));
    const order = a.overlaps ?? [];
    const rank = (o: AgentOverlap) => (order.includes(o.id) ? order.indexOf(o.id) : order.length + mine.indexOf(o));
    return [...mine].sort((x, y) => rank(x) - rank(y));
  };

  const cardKey = selected ? `a:${selected.id}` : openOverlap ? `o:${openOverlap.id}` : null;
  const above = cardKey != null && flipped === cardKey;
  useLayoutEffect(() => {
    const card = cardRef.current, root = rootRef.current;
    if (!cardKey || !card || !root || flipped === cardKey) return;
    const limit = root.getBoundingClientRect().bottom - parseFloat(getComputedStyle(root).paddingBottom) * fit.scale;
    if (card.getBoundingClientRect().bottom > limit + 0.5) setFlipped(cardKey);
  }, [cardKey, flipped]);

  // Esc and a press outside close the open card; agent and pill buttons toggle it themselves.
  const close = () => {
    setSelectedId(null);
    setOpenOverlapId(null);
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!cardKey) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest("[data-overlap-card], [data-overlap-agent], [data-overlap-pill]")) return;
      closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const back = rootRef.current?.querySelector<HTMLElement>(cardKey.startsWith("a:") ? `[data-overlap-agent="${cardKey.slice(2)}"]` : `[data-overlap-pill="${cardKey.slice(2)}"]`);
      closeRef.current();
      back?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [cardKey]);

  const sync = inSync.length === 0 ? null : text.inSync(inSync);
  const enter = (anim: string, ms: number): { className?: string; style?: CSSProperties } => (animate ? { className: anim, style: { animationDelay: `${ms}ms` } } : {});

  const renderAgent = (a: OverlapAgent, i: number) => {
    const count = overlaps.filter((o) => o.agents.includes(a.id)).length;
    const isSelected = selected?.id === a.id;
    const fx = enter(`animate-[ui-agent-overlap-map-fade_0.36s_ease_backwards]`, i * 40);
    return (
      <button
        key={a.id}
        type="button"
        data-overlap-agent={a.id}
        aria-label={text.agent(a.name, a.tool, count, a.fullName)}
        aria-expanded={isSelected}
        aria-controls={isSelected ? cardId : undefined}
        onClick={() => {
          onAgentSelect?.(a);
          setOpenOverlapId(null);
          setSelectedId((cur) => (cur === a.id ? null : a.id));
        }}
        onMouseEnter={() => setHot({ agent: a.id })}
        onMouseLeave={() => setHot(null)}
        onFocus={() => setHot({ agent: a.id })}
        onBlur={() => setHot(null)}
        className={cn(
          "absolute flex items-center gap-2 rounded-[8px] bg-surface pl-2 pr-2.5 text-left text-[13px] leading-4 outline-none [transition:opacity_0.28s_ease,box-shadow_0.2s_ease,background-color_0.2s_ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40",
          litAgents.has(a.id) ? "shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_3px_0_rgb(0_0_0/0.5)]" : "ring-card-soft",
          isSelected && "bg-[#242426]",
          active && !related.has(a.id) && "opacity-40",
          fx.className,
        )}
        style={{ left: nodeX(a), top: nodeY(a) - NODE_H / 2, width: NODE_W, height: NODE_H, ...fx.style }}
      >
        {a.glyph ? <Glyph glyph={a.glyph} active={litAgents.has(a.id)} /> : a.icon && <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">{a.icon}</span>}
        <span className="font-medium text-fg">{a.name}</span>{" "}
        {(a.toolIcon || a.tool) && (
          <span className="flex min-w-0 items-center gap-[5px]">
            {a.toolIcon && <span aria-hidden className="flex size-3.5 shrink-0 items-center justify-center">{a.toolIcon}</span>}
            {a.tool && <span className="truncate text-muted">{a.tool}</span>}
          </span>
        )}
      </button>
    );
  };

  const chip = (o: AgentOverlap) => (
    <span className={cn("inline-flex h-[18px] shrink-0 items-center whitespace-nowrap rounded-[4px] bg-[var(--tint)] px-1.5 text-[11px] font-medium leading-[14px]", tone[o.severity])}>{o.label}</span>
  );

  const cardClass = cn(
    "absolute z-10 rounded-[10px] bg-surface text-left shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_2px_6px_-1px_rgb(0_0_0/0.4),0_14px_32px_-8px_rgb(0_0_0/0.6)]",
    `animate-[ui-agent-overlap-map-pop_0.2s_cubic-bezier(0.32,0.72,0.24,1)]`,
    above && "[--pop-y:4px] [--ty:-100%]",
  );

  let card: ReactNode = null;
  if (selected) {
    const top = nodeY(selected) - NODE_H / 2;
    const mine = agentOverlaps(selected);
    card = (
      <div
        key={`a:${selected.id}`}
        ref={cardRef}
        id={cardId}
        role="group"
        data-overlap-card=""
        aria-label={text.card(selected.fullName ?? selected.name, selected.tool)}
        className={cn(cardClass, "group/detail px-3 pb-3 pt-[11px]")}
        style={{ width: CARD_W, left: selected.side === "left" ? nodeX(selected) : nodeX(selected) + NODE_W - CARD_W, top: above ? top - CARD_GAP : top + NODE_H + CARD_GAP, transform: "translateY(var(--ty,0px))" }}
      >
        <div className="flex items-center gap-2">
          {selected.glyph ? <Glyph glyph={selected.glyph} /> : selected.icon && <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">{selected.icon}</span>}
          <div className="min-w-0">
            <b className="block truncate text-[13px] font-medium leading-[17px] text-white">{selected.fullName ?? selected.name}</b>
            {(selected.tool || selected.toolIcon) && (
              <span className="flex h-4 items-center gap-[5px] text-[12px] text-muted">
                {selected.toolIcon && <span aria-hidden className="flex size-3.5 shrink-0 items-center justify-center">{selected.toolIcon}</span>}
                <span className="truncate">{selected.tool}</span>
              </span>
            )}
          </div>
        </div>
        {selected.task != null && <p className="m-0 mt-2 text-[12px] leading-4 text-fg-soft">{selected.task}</p>}
        {mine.length > 0 && (
          <ul aria-label={text.overlapList} className="m-0 mt-2 list-none space-y-1.5 border-t border-white/10 p-0 pt-2">
            {mine.map((o) => (
              <li key={o.id} className="flex items-start gap-2">
                {chip(o)}
                {o.detail != null && <span className="line-clamp-2 min-w-0 flex-1 text-[12px] leading-4 text-fg-soft">{o.detail}</span>}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          aria-label={text.close}
          onClick={close}
          className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-md text-muted opacity-0 outline-none transition-opacity hover:bg-white/6 hover:text-fg focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white/40 group-hover/detail:opacity-100"
        >
          <X className="size-3.5" strokeWidth={1.75} />
        </button>
      </div>
    );
  } else if (openOverlap) {
    const j = overlaps.indexOf(openOverlap);
    card = (
      <div
        key={`o:${openOverlap.id}`}
        ref={cardRef}
        id={cardId}
        role="group"
        data-overlap-card=""
        aria-label={openOverlap.label}
        className={cn(cardClass, "flex w-max max-w-[248px] items-start gap-2 p-2.5")}
        style={{ left: cx, translate: "-50% 0", top: above ? pillY(j) - PILL_H / 2 - CARD_GAP : pillY(j) + PILL_H / 2 + CARD_GAP, transform: "translateY(var(--ty,0px))" }}
      >
        {chip(openOverlap)}
        {openOverlap.detail != null && <span className="min-w-0 text-[12px] leading-4 text-fg-soft">{openOverlap.detail}</span>}
      </div>
    );
  }

  return (
    <section
      {...props}
      ref={rootRef}
      aria-label={title}
      className={cn("relative w-[45rem] max-w-full rounded-[14px] bg-surface px-[18px] pb-[14px] pt-[18px] tracking-[-0.15px] ring-card-soft", className)}
    >
      <style href="ui-agent-overlap-map" precedence="default">{keyframes}</style>
      <header className="flex h-4 items-center">
        <h3 className="m-0 text-[13px] font-medium leading-4 text-white">{title}</h3>
        <span className="ml-2 rounded-[4px] bg-white/7 px-[5px] light:bg-black/4 text-[11px] font-medium leading-4 text-fg-soft tabular-nums">{overlaps.length}</span>
        <ul className="m-0 ml-auto flex list-none items-center gap-3 p-0 text-[12px] text-muted">
          {(Object.keys(tone) as OverlapSeverity[]).map((s) => (
            <li key={s} className={cn(tone[s], "flex items-center gap-1.5 text-muted light:text-muted")}>
              <i aria-hidden className="size-1.5 rounded-[50%] bg-[var(--tone)]" />
              {text.severities[s]}
            </li>
          ))}
        </ul>
      </header>

      <div ref={fit.ref} className="relative mt-1.5" style={{ width: WIDTH, height, ...fit.style }}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible text-fg-soft" fill="none" strokeWidth="1.25">
          {overlaps.flatMap((o, j) =>
            o.agents.map((id) => {
              const a = agents.find((x) => x.id === id);
              if (!a) return null;
              const ay = nodeY(a), y = pillY(j);
              const ax = a.side === "left" ? NODE_W : WIDTH - NODE_W;
              const mid = (ax + cx) / 2;
              const dashed = o.severity === "minor";
              return (
                <path
                  key={`${o.id}-${id}`}
                  d={`M${ax} ${ay}C${mid} ${ay} ${mid} ${y} ${cx} ${y}`}
                  pathLength={dashed ? undefined : 1}
                  strokeDasharray={dashed ? "4 3" : animate ? "1" : undefined}
                  className={cn(
                    tone[o.severity],
                    "[transition:stroke_0.28s_ease]",
                    activeOverlaps.has(o.id) ? "[stroke:var(--tone)]" : "[stroke:color-mix(in_srgb,var(--tone)_32%,transparent)]",
                    animate && (dashed ? `animate-[ui-agent-overlap-map-fade_0.48s_ease_0.2s_backwards]` : `animate-[ui-agent-overlap-map-draw_0.72s_cubic-bezier(0.32,0.72,0.24,1)_0.12s_backwards]`),
                  )}
                />
              );
            }),
          )}
        </svg>
        {left.map((a, i) => renderAgent(a, i))}
        {right.map((a, i) => renderAgent(a, left.length + i))}
        {overlaps.map((o, j) => {
          const lit = activeOverlaps.has(o.id);
          const anim = cn(
            "[animation:ui-agent-overlap-map-in_0.36s_cubic-bezier(0.32,0.72,0.24,1)_var(--d)_backwards]",
            o.severity === "decision" &&
              "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:opacity-0 after:shadow-[inset_0_0_0_1px_var(--tone)] after:[animation:ui-agent-overlap-map-pulse_0.36s_cubic-bezier(0.32,0.72,0.24,1)_var(--d)_backwards]",
          );
          const d = 160 + j * 50;
          return (
            <button
              key={o.id}
              type="button"
              data-overlap-pill={o.id}
              aria-expanded={openOverlap?.id === o.id}
              aria-controls={openOverlap?.id === o.id ? cardId : undefined}
              onClick={() => {
                onOverlapSelect?.(o);
                setSelectedId(null);
                setOpenOverlapId((cur) => (cur === o.id ? null : o.id));
              }}
              onMouseEnter={() => setHot({ overlap: o.id })}
              onMouseLeave={() => setHot(null)}
              onFocus={() => setHot({ overlap: o.id })}
              onBlur={() => setHot(null)}
              aria-label={text.overlap(o.label, o.agents.map(nameOf), plain(o.detail))}
              className={cn(
                "absolute whitespace-nowrap rounded-[6px] bg-surface bg-[linear-gradient(var(--tint),var(--tint))] px-2 py-[3px] text-[13px] leading-4 outline-none [transform:translate(-50%,-50%)] [transition:opacity_0.28s_ease,box-shadow_0.2s_ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/40",
                tone[o.severity],
                lit && "[--tint:color-mix(in_srgb,var(--tone)_22%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--tone)_60%,transparent)]",
                active && !lit && "opacity-40",
                animate && anim,
              )}
              style={{ left: cx, top: pillY(j), ...(animate ? ({ "--d": `${d}ms` } as CSSProperties) : null) }}
            >
              <span>{o.label}</span>
            </button>
          );
        })}
        {card}
      </div>

      <p className="m-0 mt-1 flex items-center gap-2 border-t border-white/10 pl-0 pt-2.5 text-[12px] leading-4 text-muted">
        {sync && (
          <>
            {inSyncIcon ? <span aria-hidden className="flex size-4 items-center justify-center">{inSyncIcon}</span> : <Glyph glyph={FULL} className="opacity-40" cellClassName="bg-white/90 light:bg-white/90" />}
            <span>{sync}</span>
          </>
        )}
      </p>
    </section>
  );
}
