import { useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface MemoryGraphMemory {
  /** Stable id, referenced by `activity` and `sequence`. */
  id: string;
  /** What the assistant remembers. */
  title: string;
  /** Where the memory came from, in words. */
  origin: string;
  /** Icon of the source (file type, chat…). */
  sourceIcon?: ReactNode;
  /** Source label, e.g. a file name. */
  source: string;
}

export interface MemoryGraphTool {
  /** Stable id, referenced by `activity` and `sequence`. */
  id: string;
  /** Tool name. */
  name: string;
  /** Brand mark. */
  icon?: ReactNode;
  /** Access scope, e.g. "Read · Design wiki". */
  scope: string;
  /** Last thing the assistant did with the tool. */
  lastAction: string;
  /** Relative time of the last use, replaced by `inUseLabel` while active. */
  lastUsed: string;
}

export interface MemoryGraphActivity {
  /** Status line under the assistant name. The tool name inside it is emphasised. */
  label?: string;
  /** Tool currently in use. */
  toolId?: string;
  /** Memories being read for this action. */
  memoryIds?: string[];
  /** Memory being written: a pulse travels to its slot and it appears once the step ends. */
  learnId?: string;
}

export interface MemoryGraphStep extends MemoryGraphActivity {
  /** How long the step lasts in ms. */
  duration: number;
}

/** Every UI text, so the graph can be translated. Entries with numbers return nodes so the number stays its own text node. */
export interface MemoryGraphLabels {
  /** Counter in the header, e.g. "3 memories". */
  memories: (count: number) => ReactNode;
  /** Counter in the header, e.g. "4 tools". */
  tools: (count: number) => ReactNode;
  /** Accessible name of the tool tile list inside the centre node. */
  toolsList: string;
}

export interface MemoryGraphProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children" | "onSelect"> {
  /** Heading above the graph. */
  title: string;
  /** Assistant name in the centre node. */
  assistantName: string;
  /** Status line when nothing is active. */
  idleLabel: string;
  /** Icon tile of the centre node. Defaults to an animated dot matrix. */
  assistantIcon?: ReactNode;
  /** Left column. A fifth memory sits top-left. */
  memories: MemoryGraphMemory[];
  /** Right column. With five tools the first sits top-right. */
  tools: MemoryGraphTool[];
  /** Controlled activity. Ignored while `sequence` is playing. */
  activity?: MemoryGraphActivity | null;
  /** Self-playing script of activities, looped. */
  sequence?: MemoryGraphStep[];
  /** Play `sequence` on mount. */
  autoPlay?: boolean;
  /** Label replacing the timestamp of the active tool. */
  inUseLabel?: string;
  /** Order of the tool tiles inside the centre node (tool ids). Defaults to `tools` order. */
  hubToolOrder?: string[];
  /** Called when a memory or tool card is activated. */
  onSelect?: (kind: "memory" | "tool", id: string) => void;
  /** Override any UI text. */
  labels?: Partial<MemoryGraphLabels>;
}

const defaultLabels: MemoryGraphLabels = {
  memories: (n) => <>{n} memories</>,
  tools: (n) => <>{n} tools</>,
  toolsList: "Tools",
};

const W = 759;
const H = 514;
const CARD_W = 208;
const CARD_H = 74;
const HUB = { x: 267.5, y: 280, w: 224, h: 100 };
const PORT_Y = [298, 319, 341, 362];
const LEFT_SLOTS = [
  { x: 38.5, y: 146, elbow: 257.5 },
  { x: 5.5, y: 242, elbow: 240.5 },
  { x: 5.5, y: 344, elbow: 240.5 },
  { x: 38.5, y: 440, elbow: 257.5 },
];
const RIGHT_SLOTS = [
  { x: 512.5, y: 146, elbow: 502.5 },
  { x: 545.5, y: 242, elbow: 518.5 },
  { x: 545.5, y: 344, elbow: 518.5 },
  { x: 512.5, y: 440, elbow: 502.5 },
];
const TOP_LEFT = { x: 138.5, y: 38, port: 287.5 };
const TOP_RIGHT = { x: 412.5, y: 38, port: 471.5 };

type Pt = [number, number];

function roundedPath(pts: Pt[], r = 9) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const r1 = Math.min(r, Math.hypot(cx - px, cy - py) / 2, Math.hypot(nx - cx, ny - cy) / 2);
    const ax = cx + Math.sign(px - cx) * r1;
    const ay = cy + Math.sign(py - cy) * r1;
    const bx = cx + Math.sign(nx - cx) * r1;
    const by = cy + Math.sign(ny - cy) * r1;
    d += ` L${ax} ${ay} Q${cx} ${cy} ${bx} ${by}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]} ${last[1]}`;
}

interface Placed {
  id: string;
  x: number;
  y: number;
  /** Path from the hub port to the card. */
  path: string;
  port: Pt;
}

function place(ids: string[], side: "left" | "right", topIndex: number | null): Placed[] {
  const slots = side === "left" ? LEFT_SLOTS : RIGHT_SLOTS;
  const top = side === "left" ? TOP_LEFT : TOP_RIGHT;
  const hubX = side === "left" ? HUB.x : HUB.x + HUB.w;
  let s = 0;
  return ids.map((id, i) => {
    if (i === topIndex) {
      const cx = top.x + CARD_W / 2;
      const port: Pt = [top.port, HUB.y];
      return {
        id,
        x: top.x,
        y: top.y,
        port,
        path: roundedPath([port, [top.port, top.y + CARD_H + 14], [cx, top.y + CARD_H + 14], [cx, top.y + CARD_H]]),
      };
    }
    const slot = slots[Math.min(s, slots.length - 1)];
    const py = PORT_Y[Math.min(s, PORT_Y.length - 1)];
    s++;
    const edgeX = side === "left" ? slot.x + CARD_W : slot.x;
    const cy = slot.y + CARD_H / 2;
    const port: Pt = [hubX, py];
    return { id, x: slot.x, y: slot.y, port, path: roundedPath([port, [slot.elbow, py], [slot.elbow, cy], [edgeX, cy]]) };
  });
}

const EDGE = "#34618c";
const EDGE_ACTIVE = "#4c9be6";

function DotMatrix({ active }: { active: boolean }) {
  const reduce = useReducedMotion();
  return (
    <span aria-hidden className="grid grid-cols-3 gap-[0.125rem]">
      {Array.from({ length: 9 }, (_, i) => (
        <motion.span
          key={i}
          className="size-[0.1875rem] rounded-[1px] bg-[#4f7fe0]"
          animate={reduce ? { opacity: 1 } : { opacity: active ? [1, 0.35, 1] : [0.9, 0.5, 0.9] }}
          transition={{ duration: active ? 0.9 : 2.4, repeat: Infinity, delay: ((i % 3) + Math.floor(i / 3)) * 0.12 }}
        />
      ))}
    </span>
  );
}

function Sheen() {
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(90deg,rgb(96_160_230/0.55),rgb(96_160_230/0)_70%)]"
      initial={{ opacity: 0, x: "-30%" }}
      animate={{ opacity: [0, 1, 0], x: ["-30%", "0%", "60%"] }}
      transition={{ duration: 0.9, ease: "easeOut" }}
    />
  );
}

const cardBase =
  "absolute flex flex-col overflow-hidden rounded-[0.625rem] border px-[0.6875rem] text-left transition-[background-color,border-color,box-shadow] duration-300 ease-out-quint " +
  "hover:border-line-strong";
const cardIdle = "border-line bg-surface";
const cardActive = "border-[#2f5f8f] bg-[#1c2733] shadow-[0_0_0_1px_rgb(76_155_230/0.12)] hover:border-[#3a73ab]";

function EmphasisedLabel({ label, strong }: { label: string; strong?: string }) {
  if (!strong || !label.includes(strong)) return <>{label}</>;
  const i = label.indexOf(strong);
  return (
    <>
      {label.slice(0, i)}
      <span className="text-fg-soft">{strong}</span>
      {label.slice(i + strong.length)}
    </>
  );
}

/** Hub-and-spoke map of what an assistant remembers (left) and which tools it can reach (right). */
export function MemoryGraph({
  title,
  assistantName,
  idleLabel,
  assistantIcon,
  memories,
  tools,
  activity = null,
  sequence,
  autoPlay = true,
  inUseLabel = "In use",
  hubToolOrder,
  onSelect,
  labels,
  className,
  ...rest
}: MemoryGraphProps) {
  const l = { ...defaultLabels, ...labels };
  const reduce = useReducedMotion();
  const playing = Boolean(autoPlay && sequence?.length);
  const [stepIndex, setStepIndex] = useState(0);
  const [learned, setLearned] = useState<string[]>([]);
  const fit = useFitScale<HTMLDivElement>(W);

  useEffect(() => {
    if (!playing || !sequence) return;
    const step = sequence[stepIndex % sequence.length];
    const t = setTimeout(() => {
      const next = (stepIndex + 1) % sequence.length;
      const nextStep = sequence[next];
      if (next === 0) setLearned([]);
      else if (step.learnId && nextStep.learnId !== step.learnId) setLearned((l) => [...l, step.learnId!]);
      setStepIndex(next);
    }, step.duration);
    return () => clearTimeout(t);
  }, [playing, sequence, stepIndex]);

  const current: MemoryGraphActivity | null = playing && sequence ? sequence[stepIndex % sequence.length] : activity;

  /** Memories that only exist once the script has learned them. */
  const pendingIds = useMemo(
    () => new Set(playing && sequence ? sequence.map((s) => s.learnId).filter(Boolean) : []),
    [playing, sequence],
  );
  const isVisible = (id: string) => !pendingIds.has(id) || learned.includes(id);

  const memLayout = useMemo(
    () => place(memories.map((m) => m.id), "left", memories.length > 4 ? memories.length - 1 : null),
    [memories],
  );
  const toolLayout = useMemo(() => place(tools.map((t) => t.id), "right", tools.length > 4 ? 0 : null), [tools]);

  const activeTool = tools.find((t) => t.id === current?.toolId);
  const activeMemories = new Set(current?.memoryIds ?? []);
  const visibleCount = memories.filter((m) => isVisible(m.id)).length + (current?.learnId && !isVisible(current.learnId) ? 1 : 0);
  const busy = Boolean(current?.toolId || current?.learnId);

  const renderEdge = (p: Placed, active: boolean) => (
    <g key={p.id}>
      <motion.path
        d={p.path}
        fill="none"
        strokeLinecap="round"
        strokeWidth={1.5}
        initial={false}
        animate={{
          stroke: active ? EDGE_ACTIVE : EDGE,
          strokeDashoffset: active && !reduce ? [0, -20] : 0,
        }}
        strokeDasharray={active ? "5 5" : undefined}
        transition={{
          stroke: { duration: 0.3 },
          strokeDashoffset: active ? { duration: 0.9, ease: "linear", repeat: Infinity } : { duration: 0 },
        }}
      />
    </g>
  );

  return (
    <section {...rest} className={cn("w-[47.4375rem] max-w-full", className)} aria-label={title}>
      <header className="flex h-6 items-center justify-between">
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        <p className="flex gap-[0.6875rem] text-xs text-subtle" aria-live="polite">
          <span>{l.memories(visibleCount)}</span>
          <span>{l.tools(tools.length)}</span>
        </p>
      </header>

      <div ref={fit.ref} className="relative" style={{ width: W, height: H - 24, ...fit.style }}>
        <svg aria-hidden className="absolute left-0 top-[-1.5rem] overflow-visible" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {memLayout.map((p) =>
            isVisible(p.id) ? (
              <motion.g key={p.id} initial={pendingIds.has(p.id) ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
                {renderEdge(p, activeMemories.has(p.id))}
              </motion.g>
            ) : current?.learnId === p.id ? (
              <g key={p.id}>
                {!reduce && (
                  <motion.path
                    d={p.path}
                    fill="none"
                    stroke={EDGE_ACTIVE}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="0.22 1"
                    initial={{ strokeDashoffset: 0.22, opacity: 0 }}
                    animate={{ strokeDashoffset: -1, opacity: [0, 1, 1, 0] }}
                    transition={{ duration: 1.1, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.15 }}
                  />
                )}
              </g>
            ) : null,
          )}
          {toolLayout.map((p) => renderEdge(p, p.id === current?.toolId))}
        </svg>

        {memories.map((m, i) => {
          const p = memLayout[i];
          if (!isVisible(m.id)) return null;
          const active = activeMemories.has(m.id);
          return (
            <motion.button
              key={m.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect?.("memory", m.id)}
              initial={pendingIds.has(m.id) && !reduce ? { opacity: 0, scale: 0.96 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className={cn(cardBase, "pt-[0.34375rem]", active ? cardActive : cardIdle)}
              style={{ left: p.x, top: p.y - 24, width: CARD_W, height: CARD_H }}
            >
              <span className="relative truncate text-[0.8125rem] font-medium leading-5 text-fg">{m.title}</span>
              <span className="relative truncate text-xs leading-[1.125rem] text-subtle">{m.origin}</span>
              <span className="relative mt-1 flex items-center gap-[0.4375rem] text-xs leading-[1.125rem] text-fg-soft">
                {m.sourceIcon && <span className="flex size-[0.9375rem] shrink-0 items-center justify-center [&_svg]:size-[0.9375rem]">{m.sourceIcon}</span>}
                <span className="truncate">{m.source}</span>
              </span>
            </motion.button>
          );
        })}

        {tools.map((t, i) => {
          const p = toolLayout[i];
          const active = t.id === current?.toolId;
          return (
            <button
              key={t.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect?.("tool", t.id)}
              className={cn(cardBase, "pt-2", active ? cardActive : cardIdle)}
              style={{ left: p.x, top: p.y - 24, width: CARD_W, height: CARD_H }}
            >
              <AnimatePresence>{active && !reduce && <Sheen key="sheen" />}</AnimatePresence>
              <span className="relative flex items-center gap-[0.375rem]">
                {t.icon && <span className="flex size-[0.9375rem] shrink-0 items-center justify-center text-fg [&_svg]:size-[0.9375rem]">{t.icon}</span>}
                <span className="truncate text-[0.8125rem] font-medium leading-5 text-fg">{t.name}</span>
                <span className={cn("ml-auto shrink-0 text-[0.6875rem]", active ? "text-fg-soft" : "text-subtle")}>
                  {active ? inUseLabel : t.lastUsed}
                </span>
              </span>
              <span className="relative truncate text-xs leading-[1.125rem] text-muted">{t.scope}</span>
              <span className="relative truncate text-xs leading-[1.125rem] text-subtle">{t.lastAction}</span>
            </button>
          );
        })}

        <div
          className="absolute rounded-xl border border-line bg-surface"
          style={{ left: HUB.x, top: HUB.y - 24, width: HUB.w, height: HUB.h }}
          role="status"
        >
          <div className="flex items-center gap-[0.5625rem] px-[0.9375rem] pt-[1.0625rem]">
            <span className="flex size-[1.875rem] shrink-0 items-center justify-center rounded-lg border border-line bg-sunken">
              {assistantIcon ?? <DotMatrix active={busy} />}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[0.8125rem] font-medium leading-[1.125rem] text-fg">{assistantName}</span>
              <span className="block truncate text-xs leading-4 text-muted">
                <EmphasisedLabel label={current?.label ?? idleLabel} strong={activeTool?.name} />
              </span>
            </span>
          </div>
          <ul className="mt-[0.625rem] flex gap-[0.3125rem] px-[1rem]" aria-label={l.toolsList}>
            {(hubToolOrder ? hubToolOrder.map((id) => tools.find((t) => t.id === id)).filter((t): t is MemoryGraphTool => Boolean(t)) : tools)
              .map((t) => {
                const active = t.id === current?.toolId;
                return (
                  <li
                    key={t.id}
                    title={t.name}
                    className={cn(
                      "flex size-[1.375rem] items-center justify-center rounded-md border transition-[background-color,border-color,opacity] duration-300 [&_svg]:size-[0.8125rem]",
                      active ? "border-[#35679c] bg-[#1f3044] opacity-100" : "border-transparent opacity-60",
                    )}
                  >
                    {t.icon}
                  </li>
                );
              })}
          </ul>
        </div>
        <svg aria-hidden className="pointer-events-none absolute left-0 top-[-1.5rem] overflow-visible" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {[...memLayout.filter((p) => isVisible(p.id) || current?.learnId === p.id), ...toolLayout].map((p) => (
            <circle
              key={p.id}
              cx={p.port[0]}
              cy={p.port[1]}
              r={3}
              fill="var(--color-canvas)"
              stroke={p.id === current?.toolId || activeMemories.has(p.id) ? EDGE_ACTIVE : "#3f79b3"}
              strokeWidth={1.5}
            />
          ))}
        </svg>
      </div>
    </section>
  );
}
