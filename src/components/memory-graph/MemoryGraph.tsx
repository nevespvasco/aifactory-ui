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
  /** Accessible name of the centre node: assistant, idle line, current status. */
  hub: (assistant: string, idle: string, status?: string) => string;
  /** Accessible name of a memory card. */
  memory: (title: string, source: string, active: boolean) => string;
  /** Live summary of the current activity, e.g. "Assistant is using Linear". */
  summary: (assistant: string, status: string) => string;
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
  /** Called when the centre node is activated. */
  onAssistantSelect?: () => void;
  /** Called when a memory or tool card is activated. */
  onSelect?: (kind: "memory" | "tool", id: string) => void;
  /** Override any UI text. */
  labels?: Partial<MemoryGraphLabels>;
}

const defaultLabels: MemoryGraphLabels = {
  memories: (n) => <>{n} memories</>,
  tools: (n) => <>{n} tools</>,
  toolsList: "Tools",
  hub: (a, idle, status) => `${a}, ${idle}${status ? ` \u2013 ${status}` : ""}. Add files or tools`,
  memory: (title, source, active) => `${title}, from ${source}${active ? ", recalled now" : ""}`,
  summary: (a, status) => `${a} is ${status.charAt(0).toLowerCase()}${status.slice(1)}`,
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
    <span aria-hidden className="grid grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <motion.span
          key={i}
          className="size-[3px] rounded-[1px] bg-[#4d8dff]/85"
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
  "absolute flex flex-col overflow-hidden rounded-[8px] px-[11px] text-left transition-[background-color,box-shadow] duration-200 ease-[ease]";
const cardIdle = "bg-surface ring-card-soft";
const cardActive = "bg-[#20262e] [box-shadow:inset_0_0_0_0.5px_rgb(79_176_254/0.5),0_0_0_2px_rgb(79_176_254/0.09)]";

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
  onAssistantSelect,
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
        <h3 className="text-[13px] font-medium text-white">{title}</h3>
        <p className="flex gap-2.5 text-xs tabular-nums text-muted" aria-live="polite">
          <span>{l.memories(visibleCount)}</span>
          <span>{l.tools(tools.length)}</span>
        </p>
      </header>

      <div ref={fit.ref} className="relative" style={{ width: W, height: 602, ...fit.style }}>
        <svg aria-hidden className="absolute top-2.5 left-0 overflow-visible" width={760} height={592} viewBox="0 34 760 592">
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
              aria-label={l.memory(m.title, m.source, active)}
              className={cn(cardBase, "pt-[8.5px]", active ? cardActive : cardIdle)}
              style={{ left: p.x, top: p.y - 24, width: CARD_W, height: CARD_H }}
            >
              <span className="relative truncate text-[13px] leading-4 font-medium text-white">{m.title}</span>
              <span className="relative mt-[3px] truncate text-xs leading-[15px] text-muted">{m.origin}</span>
              <span className="relative mt-[7px] flex items-center gap-1.5 text-xs leading-[15px] text-fg-soft">
                {m.sourceIcon && <span className="flex size-4 shrink-0 items-center justify-center [&_svg]:size-4">{m.sourceIcon}</span>}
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
              aria-label={`${t.name}, ${t.scope.replace(" · ", ", ")}${active ? `, ${inUseLabel.toLowerCase()}` : ""}`}
              className={cn(cardBase, "pt-[11px]", active ? cardActive : cardIdle)}
              style={{ left: p.x, top: p.y - 24, width: CARD_W, height: CARD_H }}
            >
              <AnimatePresence>{active && !reduce && <Sheen key="sheen" />}</AnimatePresence>
              <span className="relative flex h-4 items-center gap-1.5">
                {t.icon && <span className={cn("flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-3.5", active ? "text-white/90" : "text-white")}>{t.icon}</span>}
                <span className="truncate text-[13px] leading-4 font-medium text-white">{t.name}</span>
                <span className="ml-auto shrink-0 text-[11px] leading-[14px] tabular-nums text-muted">{active ? inUseLabel : t.lastUsed}</span>
              </span>
              <span className="relative mt-[3px] truncate text-xs leading-[15px] text-fg-soft">{t.scope}</span>
              <span className="relative mt-[3px] truncate text-xs leading-[15px] text-muted">{t.lastAction}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onAssistantSelect?.()}
          aria-label={l.hub(assistantName, idleLabel, current?.label)}
          className="absolute rounded-[8px] bg-surface text-left [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.4),0_6px_18px_-8px_rgb(0_0_0/0.16)]"
          style={{ left: HUB.x, top: HUB.y - 24, width: HUB.w, height: HUB.h }}
        >
          <span className="absolute top-[18px] left-[15px] flex size-[30px] items-center justify-center rounded-[8px] bg-surface ring-card-soft">
            {assistantIcon ?? <DotMatrix active={busy} />}
          </span>
          <span className="absolute top-[17px] left-[54px] right-[15px] block min-w-0">
            <span className="block truncate text-[13px] leading-4 font-medium text-white">{assistantName}</span>
            <span className="mt-px block truncate text-xs leading-[15px] text-muted">{current?.label ?? idleLabel}</span>
          </span>
          <span className="absolute top-[62px] left-4 flex gap-[5px]" aria-label={l.toolsList}>
            {(hubToolOrder ? hubToolOrder.map((id) => tools.find((t) => t.id === id)).filter((t): t is MemoryGraphTool => Boolean(t)) : tools).map((t) => {
              const active = t.id === current?.toolId;
              return (
                <span
                  key={t.id}
                  title={t.name}
                  className={cn(
                    "flex size-[22px] items-center justify-center rounded-[6px] transition-[background-color,opacity] duration-[240ms] ease-[ease] [&_svg]:size-3",
                    active ? "bg-[#212932] text-white/90 [box-shadow:inset_0_0_0_0.5px_rgb(79_176_254/0.5)]" : "bg-surface text-white ring-card-soft",
                  )}
                >
                  {t.icon}
                </span>
              );
            })}
          </span>
        </button>
        <svg aria-hidden className="pointer-events-none absolute top-2.5 left-0 overflow-visible" width={760} height={592} viewBox="0 34 760 592">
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
      {current?.label && <p className="sr-only text-[13px] text-fg-soft" aria-live="polite">{l.summary(assistantName, current.label)}</p>}
    </section>
  );
}
