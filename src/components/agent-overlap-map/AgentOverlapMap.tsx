import { useId, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import { Popover } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type OverlapSeverity = "decision" | "heads-up" | "minor";

export interface OverlapAgent {
  id: string;
  /** Person the agent session belongs to. */
  name: string;
  /** Full name, shown as the heading of the detail card. Defaults to `name`. */
  fullName?: string;
  /** What the session is working on, shown in the detail card, e.g. "Design tokens". */
  task?: ReactNode;
  /** Small glyph identifying the session. */
  icon?: ReactNode;
  /** Coding tool name, e.g. "Claude Code". */
  tool?: string;
  /** Vendor mark of the tool. */
  toolIcon?: ReactNode;
  /** Column the agent is drawn in. */
  side: "left" | "right";
}

export interface AgentOverlap {
  id: string;
  /** Kind of overlap, e.g. "Same files". */
  label: string;
  severity: OverlapSeverity;
  /** Ids of the agents involved (two or more). */
  agents: string[];
  /** Explanation shown next to the label in the detail card of an involved agent, e.g. "Sam's and Ava's agents both touched tokens/colors.css". */
  detail?: ReactNode;
}

/** Every UI text of the map, so it can be translated. */
export interface AgentOverlapMapLabels {
  /** Legend copy per severity. */
  severities: Record<OverlapSeverity, string>;
  /** Footer note listing the agents without overlaps, e.g. "Jonas is in sync". */
  inSync: (names: string[]) => string;
  /** Accessible name of an overlap pill: its label and the people involved. */
  overlap: (label: string, names: string[]) => string;
  /** Accessible name of the detail card's close button. */
  close: string;
}

export interface AgentOverlapMapProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title?: string;
  agents: OverlapAgent[];
  overlaps: AgentOverlap[];
  /** Names of agents with no overlaps, summarised in the footer. */
  inSync?: string[];
  /** Icon before the footer note. */
  inSyncIcon?: ReactNode;
  /** @deprecated Use `labels.severities`. */
  severityLabels?: Record<OverlapSeverity, string>;
  /** Stagger the nodes in on mount. */
  animate?: boolean;
  onOverlapSelect?: (overlap: AgentOverlap) => void;
  /** Called when an agent is activated, in addition to toggling its detail card. */
  onAgentSelect?: (agent: OverlapAgent) => void;
  /** Id of the selected agent, or `null` for none (controlled). The selected agent stays highlighted with its detail card open until it is deselected, beyond hover. */
  selectedAgent?: string | null;
  /** Initial selection when `selectedAgent` is not set. Nothing is selected by default. */
  defaultSelectedAgent?: string | null;
  /** Called with the id of the agent that becomes selected, or `null` when the selection is cleared (Esc, ×, click outside, activating the agent again). */
  onSelectedAgentChange?: (id: string | null) => void;
  /** Override any UI text. */
  labels?: Partial<AgentOverlapMapLabels>;
}

const defaultLabels: AgentOverlapMapLabels = {
  severities: { decision: "Needs a decision", "heads-up": "Heads-up", minor: "Minor" },
  inSync: (names) => (names.length === 1 ? `${names[0]} is in sync` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} are in sync`),
  overlap: (label, names) => `${label}: ${names.join(", ")}`,
  close: "Close",
};

const tone: Record<OverlapSeverity, { pill: string; stroke: string; dot: string }> = {
  decision: { pill: "bg-[#45262a] text-[#f28b82] shadow-[inset_0_0_0_1px_rgb(242_139_130/0.12)]", stroke: "#8c4750", dot: "#f0625f" },
  "heads-up": { pill: "bg-[#3d2c19] text-[#f2b45c] shadow-[inset_0_0_0_1px_rgb(242_180_92/0.1)]", stroke: "#86703c", dot: "#f2c044" },
  minor: { pill: "bg-[#2c2c2f] text-fg-soft", stroke: "#5a5a60", dot: "#77777c" },
};

const NODE_W = 196;
const NODE_H = 32.5;
const NODE_PITCH = 44;
const PILL_PITCH = 38;
const WIDTH = 684;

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
  labels: labelOverrides,
  className,
  ...props
}: AgentOverlapMapProps) {
  const text = { ...defaultLabels, ...labelOverrides, severities: { ...defaultLabels.severities, ...severityLabels, ...labelOverrides?.severities } };
  const [selectedId, setSelectedId] = useControllableState<string | null>({ value: selectedAgent, defaultValue: defaultSelectedAgent, onChange: onSelectedAgentChange });
  const detailId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const lastSelected = useRef<string | null>(null);
  const nodeEls = useRef(new Map<string, HTMLButtonElement>());
  const selectedRef = useRef<string | null>(null);
  // The card is anchored to the selected agent's button.
  const anchor = useMemo(() => ({ get current() { return nodeEls.current.get(selectedRef.current ?? "") ?? null; } }) as { current: HTMLButtonElement }, []);
  // 682 = the section's content width at its native 720px (the 684px map overhangs by 2px there).
  const fit = useFitScale<HTMLDivElement>(WIDTH - 2);
  const [hot, setHot] = useState<{ agent?: string; overlap?: string } | null>(null);
  const left = agents.filter((a) => a.side === "left");
  const right = agents.filter((a) => a.side === "right");
  const height = Math.max(left.length * NODE_PITCH, right.length * NODE_PITCH, overlaps.length * 40);
  const nodeY = (list: OverlapAgent[], i: number) => height / 2 + (i - (list.length - 1) / 2) * NODE_PITCH;
  const pillY = (i: number) => height / 2 + (i - (overlaps.length - 1) / 2) * PILL_PITCH;
  const pillHalf = (label: string) => (label.length * 6 + 21) / 2;
  const cx = WIDTH / 2;

  // A selection (outside hover) lights the selected agent, its overlaps and the agents on them; the rest recedes.
  const selected = selectedId == null ? undefined : agents.find((a) => a.id === selectedId);
  selectedRef.current = selected?.id ?? null;
  if (selected) lastSelected.current = selected.id;
  const picking = !!selected && !hot;
  const pickedOverlap = (o: AgentOverlap) => !!selected && o.agents.includes(selected.id);
  const pickedAgent = (a: OverlapAgent) => a.id === selected?.id || overlaps.some((o) => pickedOverlap(o) && o.agents.includes(a.id));

  const overlapHot = (o: AgentOverlap) => !hot || hot.overlap === o.id || (!!hot.agent && o.agents.includes(hot.agent));
  const agentHot = (a: OverlapAgent) =>
    !hot || hot.agent === a.id || overlaps.some((o) => overlapHot(o) && (hot.overlap || hot.agent) && o.agents.includes(a.id) && (hot.overlap === o.id || o.agents.includes(hot.agent ?? "")));
  const delay = (ms: number) => (animate ? { animationDelay: `${ms}ms` } : undefined);
  const enter = animate && "animate-pop-in [animation-duration:420ms]";

  const sync = inSync.length === 0 ? null : text.inSync(inSync);

  const renderAgent = (a: OverlapAgent, list: OverlapAgent[], i: number) => (
    <button
      key={a.id}
      ref={(el) => {
        if (el) nodeEls.current.set(a.id, el);
        else nodeEls.current.delete(a.id);
      }}
      type="button"
      data-overlap-agent={a.id}
      aria-haspopup="dialog"
      aria-expanded={selected?.id === a.id}
      onClick={() => {
        onAgentSelect?.(a);
        setSelectedId((cur) => (cur === a.id ? null : a.id));
      }}
      onMouseEnter={() => setHot({ agent: a.id })}
      onMouseLeave={() => setHot(null)}
      onFocus={() => setHot({ agent: a.id })}
      onBlur={() => setHot(null)}
      className={cn(
        "absolute flex items-center gap-[0.4375rem] rounded-lg border border-line bg-[#1e1e20] pl-[0.625rem] pr-2 text-left text-[0.78125rem] shadow-card transition-[opacity,background-color,border-color] duration-200 hover:border-line-strong hover:bg-[#242426]",
        enter,
        !agentHot(a) && "opacity-35",
        selected?.id === a.id && "border-[#444446] bg-[#242426]",
        picking && !pickedAgent(a) && "opacity-40",
      )}
      style={{
        left: a.side === "left" ? 0 : WIDTH - NODE_W,
        top: nodeY(list, i) - NODE_H / 2,
        width: NODE_W,
        height: NODE_H,
        ...delay((a.side === "left" ? 0 : 260) + i * 50),
      }}
    >
      {a.icon && <span className="flex size-[0.8125rem] shrink-0 items-center justify-center">{a.icon}</span>}
      <span className="ml-[0.125rem] font-medium text-fg">{a.name}</span>
      {a.toolIcon && <span className="ml-[1px] flex size-[0.875rem] shrink-0 items-center justify-center">{a.toolIcon}</span>}
      {a.tool && <span className="-ml-[0.1875rem] truncate text-muted">{a.tool}</span>}
    </button>
  );

  return (
    <section
      {...props}
      ref={rootRef}
      aria-label={title}
      className={cn("w-[45rem] max-w-full rounded-2xl border border-line bg-[#1c1c1e] px-[1.125rem] pt-4 shadow-card", className)}
    >
      <header className="flex h-5 items-center gap-2">
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        <span className="rounded-[0.3125rem] bg-[#28282b] px-[0.375rem] text-[0.75rem] leading-[1.0625rem] text-muted tabular-nums">{overlaps.length}</span>
        <ul className="ml-auto flex items-center gap-3 text-[0.75rem] text-muted">
          {(Object.keys(tone) as OverlapSeverity[]).map((s) => (
            <li key={s} className="flex items-center gap-[0.4375rem]">
              <span className="size-[0.375rem] rounded-full" style={{ background: tone[s].dot }} />
              {text.severities[s]}
            </li>
          ))}
        </ul>
      </header>

      <div ref={fit.ref} className="relative mx-auto mt-[1.125rem]" style={{ width: WIDTH, height, ...fit.style }}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" strokeWidth="1">
          {overlaps.flatMap((o, j) => {
            const y = pillY(j);
            const half = pillHalf(o.label);
            const t = tone[o.severity];
            return o.agents.map((id) => {
              const a = agents.find((x) => x.id === id);
              if (!a) return null;
              const list = a.side === "left" ? left : right;
              const ay = nodeY(list, list.indexOf(a));
              const ax = a.side === "left" ? NODE_W : WIDTH - NODE_W;
              const px = a.side === "left" ? cx - half + 4 : cx + half - 4;
              const mid = (ax + px) / 2;
              const on = overlapHot(o) && (!hot?.agent || hot.agent === id || o.agents.includes(hot.agent));
              const picked = picking && pickedOverlap(o);
              return (
                <path
                  key={`${o.id}-${id}`}
                  d={`M${ax} ${ay}C${mid} ${ay} ${mid} ${y} ${px} ${y}`}
                  stroke={picked ? "#98989c" : t.stroke}
                  strokeDasharray={o.severity === "minor" || picked ? "4 3" : undefined}
                  className={cn("transition-opacity duration-200", animate && "animate-fade-in [animation-duration:600ms]")}
                  opacity={on ? (hot ? 1 : picking && !picked ? 0.65 : 0.85) : 0.15}
                  strokeWidth={(hot && on) || picked ? 1.5 : 1}
                />
              );
            });
          })}
        </svg>
        {left.map((a, i) => renderAgent(a, left, i))}
        {right.map((a, i) => renderAgent(a, right, i))}
        {overlaps.map((o, j) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onOverlapSelect?.(o)}
            onMouseEnter={() => setHot({ overlap: o.id })}
            onMouseLeave={() => setHot(null)}
            onFocus={() => setHot({ overlap: o.id })}
            onBlur={() => setHot(null)}
            aria-label={text.overlap(o.label, o.agents.map((id) => agents.find((a) => a.id === id)?.name ?? id))}
            className={cn("absolute -translate-x-1/2 transition-opacity duration-200", !overlapHot(o) && "opacity-35", picking && !pickedOverlap(o) && "opacity-65")}
            style={{ left: cx, top: pillY(j) - 13 }}
          >
            <span
              className={cn(
                "flex h-[1.625rem] items-center whitespace-nowrap rounded-lg px-[0.625rem] text-[0.78125rem] font-medium transition-[filter] duration-150 hover:brightness-125",
                tone[o.severity].pill,
                picking && pickedOverlap(o) && "shadow-[inset_0_0_0_1px_#575759]",
                enter,
              )}
              style={delay(120 + j * 70)}
            >
              {o.label}
            </span>
          </button>
        ))}
      </div>

      <footer className="mt-[1.125rem] flex h-10 items-center gap-[0.625rem] border-t border-line pl-[0.125rem] text-[0.75rem] text-subtle">
        {sync && (
          <>
            {inSyncIcon && <span className="flex size-[0.8125rem] items-center justify-center">{inSyncIcon}</span>}
            {sync}
          </>
        )}
      </footer>

      {/* Outside the scaled map: the card is placed in screen px, then scaled like the map (`zoom`) so it follows the map. */}
      <Popover.Root
        modal={false}
        open={!!selected}
        onOpenChange={(o) => {
          if (!o) setSelectedId(null);
        }}
      >
        <Popover.Anchor virtualRef={anchor} />
        <Popover.Content
          ref={contentRef}
          side="bottom"
          align="start"
          sideOffset={fit.scale}
          collisionPadding={8}
          tabIndex={-1}
          style={fit.style}
          aria-labelledby={detailId}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            contentRef.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            rootRef.current?.querySelector<HTMLElement>(`[data-overlap-agent="${lastSelected.current}"]`)?.focus({ preventScroll: true });
          }}
          onInteractOutside={(e) => {
            // The agent buttons toggle the card themselves; a press on one must not close it first.
            if ((e.target as Element | null)?.closest("[data-overlap-agent]")) e.preventDefault();
          }}
          className="group/detail relative z-50 w-[17.0625rem] origin-[var(--radix-popover-content-transform-origin)] animate-pop-in rounded-xl border border-line bg-[#1c1c1e] px-3 pb-3 pt-3.5 shadow-overlay outline-none"
        >
          {selected && (
            <>
              <div className="flex items-center gap-2">
                <span className="flex size-4 shrink-0 items-center justify-center">{selected.icon}</span>
                <div className="min-w-0">
                  <p id={detailId} className="m-0 truncate text-[0.8125rem] font-semibold leading-[1.0625rem] text-white">
                    {selected.fullName ?? selected.name}
                  </p>
                  {(selected.tool || selected.toolIcon) && (
                    <p className="m-0 flex items-center gap-[0.3125rem] text-[0.75rem] leading-[1.0625rem] text-[#85858a]">
                      {selected.toolIcon && <span className="flex size-[0.875rem] shrink-0 items-center justify-center">{selected.toolIcon}</span>}
                      <span className="truncate">{selected.tool}</span>
                    </p>
                  )}
                </div>
              </div>
              {selected.task != null && <p className="m-0 mt-[0.4375rem] text-[0.75rem] leading-[1.125rem] text-[#a9a9ac]">{selected.task}</p>}
              {overlaps.some(pickedOverlap) && (
                <ul className="m-0 mt-1.5 list-none space-y-1.5 border-t border-white/[0.1] p-0 pt-2">
                  {overlaps.filter(pickedOverlap).map((o) => (
                    <li key={o.id} className="flex items-start gap-2">
                      <span className="inline-flex h-[1.125rem] shrink-0 items-center whitespace-nowrap rounded-[0.375rem] bg-[#2e2e30] px-[0.375rem] text-[0.65625rem] font-medium text-fg-soft">{o.label}</span>
                      {o.detail != null && <span className="min-w-0 flex-1 text-[0.75rem] leading-4 text-[#a8a8ac]">{o.detail}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                aria-label={text.close}
                onClick={() => setSelectedId(null)}
                className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-md text-muted opacity-0 transition-opacity hover:bg-white/[0.06] hover:text-fg focus-visible:opacity-100 group-hover/detail:opacity-100"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            </>
          )}
        </Popover.Content>
      </Popover.Root>
    </section>
  );
}
