import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, File, Network, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type HypothesisStatus = "unchecked" | "checking" | "ruled-out" | "confirmed";
/** How a node's children combine: `or` = any one of them explains it, `and` = all of them are needed. */
export type RootCauseGate = "and" | "or";

export interface RootCauseHypothesis {
  id: string;
  /** Short hypothesis name. */
  title: string;
  /** Source mark shown in the icon tile (e.g. a vendor logo). */
  icon?: ReactNode;
  /** Evidence files (full paths). The card shows the first basename plus a `+N` count. */
  files?: string[];
  /** How `children` combine to explain this hypothesis. */
  gate?: RootCauseGate;
  /** Sub-hypotheses. */
  children?: RootCauseHypothesis[];
  /** Initial status (overridden by played steps). */
  status?: HypothesisStatus;
  /** Time spent checking, shown after the verdict (e.g. `"2:57"`). */
  time?: string;
}

export interface RootCauseFailure {
  /** What failed. */
  title: string;
  /** Mark shown in the icon tile. */
  icon?: ReactNode;
  /** Evidence files (full paths). */
  files?: string[];
  /** Short failure summary next to the badge (e.g. `"4 of 12"`). */
  summary?: string;
  /** How the top-level hypotheses combine. */
  gate?: RootCauseGate;
  /** Top-level hypotheses. */
  children: RootCauseHypothesis[];
}

/** One check in the auto-played investigation. */
export interface RootCauseStep {
  /** Hypothesis id to check. */
  id: string;
  /** Verdict once the check finishes. */
  outcome: Exclude<HypothesisStatus, "unchecked" | "checking">;
  /** Time shown with the verdict (e.g. `"2:57"`). */
  time?: string;
}

export interface RootCauseTreeLabels {
  failed: string;
  investigating: string;
  found: string;
  notChecked: string;
  checking: string;
  ruledOut: string;
  confirmed: string;
  /** Header summary. */
  summary: (total: number, ruledOut: number) => string;
  /** Detail-panel body for the failure itself. */
  failureBody: (total: number) => string;
  /** Detail-panel body for a hypothesis. */
  hypothesisBody: (status: HypothesisStatus, time?: string) => string;
}

const defaultLabels: RootCauseTreeLabels = {
  failed: "Failed",
  investigating: "Investigating",
  found: "Cause found",
  notChecked: "Not checked",
  checking: "Checking",
  ruledOut: "Ruled out",
  confirmed: "Confirmed",
  summary: (n, r) => `${n} hypotheses · ${r} ruled out`,
  failureBody: (n) => `${n} hypotheses to check.`,
  hypothesisBody: (s, t) =>
    s === "checking"
      ? "Checking this now..."
      : s === "ruled-out"
        ? `Ruled out${t ? ` after ${t}` : ""}.`
        : s === "confirmed"
          ? "Confirmed as a cause."
          : "Not checked yet.",
};

export interface RootCauseTreeProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Header title. */
  title?: string;
  /** The failure at the top of the tree and its hypotheses. */
  failure: RootCauseFailure;
  /** Checks played in order when `autoPlay` is on. */
  steps?: RootCauseStep[];
  /** Play `steps` automatically. */
  autoPlay?: boolean;
  /** Restart after the last step. */
  loop?: boolean;
  /** Hypothesis being checked right now (controlled, when not auto-playing). */
  activeId?: string;
  /** ms before the first check starts. */
  startDelay?: number;
  /** ms each check takes. */
  checkDuration?: number;
  /** ms between a verdict and the next check. */
  restDuration?: number;
  /** ms to hold the final state before looping. */
  loopDelay?: number;
  /** Total width of the tree in px. Leaves share it evenly. */
  width?: number;
  /** Width of the failure card in px. */
  rootWidth?: number;
  /** UI copy. */
  labels?: Partial<RootCauseTreeLabels>;
  /** Called when a hypothesis card is clicked (pins it in the detail panel). */
  onSelectHypothesis?: (id: string | null) => void;
  /** Called after each auto-played verdict. */
  onStepComplete?: (step: RootCauseStep) => void;
}

const CARD_H = 84;
const ROW_GAP = 44;
const GAP_X = 12.5;
const TREE_TOP = 36;
const R = 7;
const ROOT_ID = "__root__";

interface Placed {
  id: string;
  node: RootCauseHypothesis | null;
  parent: string | null;
  gate?: RootCauseGate;
  x: number;
  y: number;
  w: number;
}

function layout(failure: RootCauseFailure, width: number, rootWidth: number) {
  const leaves = (n: { children?: RootCauseHypothesis[] }): number =>
    n.children?.length ? n.children.reduce((s, c) => s + leaves(c), 0) : 1;
  const total = leaves(failure);
  const leafW = (width - GAP_X * (total - 1)) / total;
  const out: Placed[] = [];
  let depthMax = 0;
  const place = (n: RootCauseHypothesis, parent: string, depth: number, start: number) => {
    const count = leaves(n);
    const spanW = count * leafW + (count - 1) * GAP_X;
    const sx = start * (leafW + GAP_X);
    out.push({ id: n.id, node: n, parent, gate: n.gate, x: sx + spanW / 2 - leafW / 2, y: TREE_TOP + depth * (CARD_H + ROW_GAP), w: leafW });
    depthMax = Math.max(depthMax, depth);
    let s = start;
    n.children?.forEach((c) => {
      place(c, n.id, depth + 1, s);
      s += leaves(c);
    });
  };
  out.push({ id: ROOT_ID, node: null, parent: null, gate: failure.gate, x: width / 2 - rootWidth / 2, y: TREE_TOP, w: rootWidth });
  let s = 0;
  failure.children.forEach((c) => {
    place(c, ROOT_ID, 1, s);
    s += leaves(c);
  });
  return { placed: out, height: TREE_TOP + (depthMax + 1) * CARD_H + depthMax * ROW_GAP };
}

function flatten(nodes: RootCauseHypothesis[], acc: RootCauseHypothesis[] = []) {
  nodes.forEach((n) => {
    acc.push(n);
    if (n.children) flatten(n.children, acc);
  });
  return acc;
}

/** Combine explicit statuses with what the gates imply (AND fails if any child fails, OR if all do). */
function deriveStatuses(failure: RootCauseFailure, explicit: Record<string, HypothesisStatus>) {
  const out: Record<string, HypothesisStatus> = {};
  const visit = (n: { id: string; gate?: RootCauseGate; children?: RootCauseHypothesis[] }): HypothesisStatus => {
    const kids = (n.children ?? []).map(visit);
    const own = explicit[n.id] ?? "unchecked";
    let s = own;
    if (own === "unchecked" && kids.length) {
      const gate = n.gate ?? "or";
      if (gate === "and") {
        if (kids.some((k) => k === "ruled-out")) s = "ruled-out";
        else if (kids.every((k) => k === "confirmed")) s = "confirmed";
      } else {
        if (kids.some((k) => k === "confirmed")) s = "confirmed";
        else if (kids.every((k) => k === "ruled-out")) s = "ruled-out";
      }
    }
    out[n.id] = s;
    return s;
  };
  visit({ id: ROOT_ID, gate: failure.gate, children: failure.children });
  return out;
}

const basename = (p: string) => p.split("/").pop() ?? p;

function edgePath(px: number, py: number, cx: number, cy: number) {
  const bar = py + 27;
  if (Math.abs(cx - px) < 1) return `M${px} ${py}V${cy}`;
  const d = cx > px ? 1 : -1;
  return `M${px} ${py}V${bar - R}Q${px} ${bar} ${px + d * R} ${bar}H${cx - d * R}Q${cx} ${bar} ${cx} ${bar + R}V${cy}`;
}

function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-[0.5625rem] shrink-0 animate-spin rounded-full border-[1.5px] border-current border-r-transparent", className)}
    />
  );
}

function IconTile({ children, dim }: { children?: ReactNode; dim?: boolean }) {
  return (
    <span
      className={cn(
        "grid size-[1.125rem] shrink-0 place-items-center rounded-[0.3125rem] border border-line bg-[#212123] transition-[filter,opacity] duration-300 [&_svg]:size-3",
        dim && "opacity-60 grayscale",
      )}
    >
      {children}
    </span>
  );
}

function FileChip({ path, full }: { path: string; full?: boolean }) {
  return (
    <span className="inline-flex h-[1.0625rem] min-w-0 items-center gap-1 rounded-[0.25rem] bg-[#2b2b2d] pr-1.5 pl-1.5 text-[0.6875rem] leading-none text-[#b9b9bc]">
      <File aria-hidden className="size-[0.625rem] shrink-0 fill-[#6a6a6f] stroke-[#6a6a6f]" strokeWidth={1.5} />
      <span className="truncate">{full ? path : basename(path)}</span>
    </span>
  );
}

function Title({ text, status, reduced }: { text: string; status: HypothesisStatus; reduced: boolean }) {
  const checking = status === "checking" && !reduced;
  return (
    <span className="relative min-w-0 flex-1 truncate">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={status === "ruled-out" ? "out" : "in"}
          className={cn(
            "block truncate text-[0.8125rem] leading-5 font-medium",
            status === "ruled-out" ? "text-[#6f6f74]" : "text-fg",
            checking && "animate-shimmer bg-clip-text text-transparent",
          )}
          style={
            checking
              ? {
                  backgroundImage:
                    "linear-gradient(90deg, var(--color-fg) 0%, var(--color-fg) 38%, #747479 50%, var(--color-fg) 62%, var(--color-fg) 100%)",
                  backgroundSize: "250% 100%",
                }
              : undefined
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.22, delay: 0.06 } }}
          exit={{ opacity: 0, transition: { duration: 0.04 } }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function StatusLine({ status, time, labels }: { status: HypothesisStatus; time?: string; labels: RootCauseTreeLabels }) {
  if (status === "checking")
    return (
      <span className="flex items-center gap-[0.4375rem] text-muted">
        <Spinner className="text-[#8a8a8f]" />
        {labels.checking}
      </span>
    );
  if (status === "ruled-out")
    return (
      <span className="flex items-center gap-[0.375rem] text-[#8a8a8f]">
        <X aria-hidden className="size-[0.6875rem]" strokeWidth={2} />
        {labels.ruledOut}
        {time && ` · ${time}`}
      </span>
    );
  if (status === "confirmed")
    return (
      <span className="flex items-center gap-[0.375rem] text-danger">
        <Check aria-hidden className="size-[0.6875rem]" strokeWidth={2.25} />
        {labels.confirmed}
        {time && ` · ${time}`}
      </span>
    );
  return (
    <span className="flex items-center gap-[0.4375rem] text-[#6f6f75]">
      <span aria-hidden className="size-[0.5rem] shrink-0 rounded-full border-[1.25px] border-current" />
      {labels.notChecked}
    </span>
  );
}

/**
 * Root-cause tree: a failure at the top, AND/OR hypotheses below it. Checks play in order; ruled-out branches
 * go grey with dashed links, and a confirmed cause lights the path back up to the failure.
 */
export function RootCauseTree({
  title = "Root cause",
  failure,
  steps = [],
  autoPlay = false,
  loop = false,
  activeId: activeIdProp,
  startDelay = 1550,
  checkDuration = 1800,
  restDuration = 850,
  loopDelay = 3000,
  width = 676,
  rootWidth = 204,
  labels: labelsProp,
  onSelectHypothesis,
  onStepComplete,
  className,
  style,
  ...props
}: RootCauseTreeProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const reduced = !!useReducedMotion();
  const all = useMemo(() => flatten(failure.children), [failure]);
  const byId = useMemo(() => Object.fromEntries(all.map((n) => [n.id, n])), [all]);
  const { placed, height } = useMemo(() => layout(failure, width, rootWidth), [failure, width, rootWidth]);

  const initial = useMemo(() => {
    const m: Record<string, { status: HypothesisStatus; time?: string }> = {};
    all.forEach((n) => n.status && (m[n.id] = { status: n.status, time: n.time }));
    return m;
  }, [all]);

  const [played, setPlayed] = useState(initial);
  const [running, setRunning] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const cb = useRef(onStepComplete);
  cb.current = onStepComplete;

  useEffect(() => {
    if (!autoPlay || !steps.length) return;
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, ms)));
    (async () => {
      do {
        setPlayed(initial);
        setRunning(null);
        for (let i = 0; i < steps.length; i++) {
          await wait(i === 0 ? startDelay : restDuration);
          if (!alive) return;
          const step = steps[i];
          setRunning(step.id);
          await wait(checkDuration);
          if (!alive) return;
          setRunning(null);
          setPlayed((p) => ({ ...p, [step.id]: { status: step.outcome, time: step.time } }));
          cb.current?.(step);
        }
        if (!loop) return;
        await wait(loopDelay);
      } while (alive);
    })();
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [autoPlay, loop, steps, initial, startDelay, checkDuration, restDuration, loopDelay]);

  const active = autoPlay ? running : (activeIdProp ?? null);
  const explicit: Record<string, HypothesisStatus> = {};
  Object.entries(played).forEach(([k, v]) => (explicit[k] = v.status));
  if (active) explicit[active] = "checking";
  const status = deriveStatuses(failure, explicit);
  const timeOf = (id: string) => played[id]?.time;
  const found = status[ROOT_ID] === "confirmed";
  const ruledOutCount = all.filter((n) => status[n.id] === "ruled-out").length;

  const panelId = selected ?? active ?? ROOT_ID;
  const pos = Object.fromEntries(placed.map((p) => [p.id, p]));

  const select = (id: string) => {
    const next = selected === id ? null : id;
    setSelected(next);
    onSelectHypothesis?.(next);
  };

  const edges = placed
    .filter((p) => p.parent)
    .map((p) => {
      const par = pos[p.parent!];
      const s = status[p.id];
      return {
        id: p.id,
        d: edgePath(par.x + par.w / 2, par.y + CARD_H, p.x + p.w / 2, p.y),
        kind: s === "confirmed" ? "lit" : s === "ruled-out" ? "dashed" : "plain",
      };
    });
  const order = { dashed: 0, plain: 1, lit: 2 } as const;
  edges.sort((a, b) => order[a.kind as keyof typeof order] - order[b.kind as keyof typeof order]);

  const panelNode = panelId === ROOT_ID ? null : byId[panelId];
  const panelStatus = status[panelId];

  return (
    <div
      className={cn("flex w-full max-w-full flex-col overflow-x-auto", className)}
      style={{ width, ...style }}
      {...props}
    >
      <div className="relative shrink-0" style={{ width, height }}>
        {/* Header */}
        <div className="absolute inset-x-0 top-0 flex h-6 items-center gap-2 pl-[0.125rem]">
          <Network aria-hidden className="size-[0.9375rem] text-[#8a8a8f]" strokeWidth={2} />
          <span className="text-[0.8125rem] font-medium text-fg">{title}</span>
          <span className="ml-auto flex items-center gap-[0.875rem] text-[0.71875rem] text-[#8c8c8f]">
            <AnimatePresence initial={false}>
              {(active || found) && (
                <motion.span
                  key={found ? "found" : "inv"}
                  role="status"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.12 } }}
                  exit={{ opacity: 0, transition: { duration: 0.12, delay: 0.12 } }}
                  className={cn(
                    "flex h-[1.125rem] items-center gap-1.5 rounded-[0.25rem] px-[0.3125rem] text-[0.71875rem]",
                    found ? "bg-danger-bg text-danger" : "bg-[#17355a] text-[#7db4f5]",
                  )}
                >
                  {found ? <Check aria-hidden className="size-[0.6875rem]" strokeWidth={2.25} /> : <Spinner className="text-[#7db4f5]" />}
                  {found ? labels.found : labels.investigating}
                </motion.span>
              )}
            </AnimatePresence>
            <span>{labels.summary(all.length, ruledOutCount)}</span>
          </span>
        </div>

        {/* Links */}
        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={width} height={height}>
          {edges.map((e) => (
            <motion.path
              key={e.id}
              d={e.d}
              fill="none"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeDasharray={e.kind === "dashed" ? "2.5 3.5" : undefined}
              initial={false}
              animate={{ stroke: e.kind === "lit" ? "#d9655c" : "#3b3b3e" }}
              transition={{ duration: reduced ? 0 : 0.5 }}
            />
          ))}
        </svg>

        {/* Gate pills */}
        {placed
          .filter((p) => p.gate && (p.id === ROOT_ID ? failure.children.length > 1 : (p.node?.children?.length ?? 0) > 1))
          .map((p) => (
            <span
              key={`gate-${p.id}`}
              aria-hidden
              className="absolute grid h-4 -translate-x-1/2 place-items-center rounded-[0.3125rem] border border-line bg-[#1a1a1c] px-[0.25rem] text-[0.625rem] leading-none font-semibold tracking-[0.06em] text-[#8a8a8f]"
              style={{ left: p.x + p.w / 2, top: p.y + CARD_H + 5 }}
            >
              {p.gate!.toUpperCase()}
            </span>
          ))}

        {/* Failure card */}
        {(() => {
          const p = pos[ROOT_ID];
          return (
            <button
              type="button"
              onClick={() => select(ROOT_ID)}
              aria-pressed={selected === ROOT_ID}
              className={cn(
                "absolute flex flex-col items-start rounded-xl border bg-surface px-[0.625rem] pt-[0.5625rem] text-left transition-[border-color,background-color] duration-300 hover:bg-[#202022]",
                found ? "border-danger-line" : "border-line",
                selected === ROOT_ID && "border-[#4a4a4e]",
              )}
              style={{ left: p.x, top: p.y, width: p.w, height: CARD_H }}
            >
              <span className="flex h-5 w-full items-center gap-[0.4375rem]">
                <IconTile>{failure.icon}</IconTile>
                <span className="truncate text-[0.8125rem] leading-5 font-medium text-fg">{failure.title}</span>
              </span>
              {failure.files?.[0] && (
                <span className="mt-[0.375rem] flex items-center gap-1.5">
                  <FileChip path={failure.files[0]} />
                  {failure.files.length > 1 && <span className="text-[0.71875rem] leading-none text-[#8a8a8f]">+{failure.files.length - 1}</span>}
                </span>
              )}
              <span className="mt-[0.3125rem] flex h-[1.125rem] w-full items-center text-[0.71875rem]">
                <TriangleAlert aria-hidden className="mr-[0.375rem] size-[0.8125rem] text-[#f0877e]" strokeWidth={2} />
                <span className="rounded-[0.25rem] bg-[#3f2122] px-[0.3125rem] leading-[1.125rem] text-[#f38f87]">{labels.failed}</span>
                {failure.summary && <span className="ml-[0.375rem] text-[#8a8a8f]">{failure.summary}</span>}
                <AnimatePresence initial={false}>
                  {(active || found) && (
                    <motion.span
                      key={found ? "f" : "i"}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      className={cn("ml-auto", found ? "text-danger" : "text-[#8a8a8f]")}
                    >
                      {found ? labels.found : labels.investigating}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </button>
          );
        })()}

        {/* Hypothesis cards */}
        {placed
          .filter((p) => p.node)
          .map((p) => {
            const n = p.node!;
            const s = status[n.id];
            const isSel = selected === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => select(n.id)}
                aria-pressed={isSel}
                className={cn(
                  "absolute flex flex-col items-start rounded-xl border px-[0.625rem] pt-[0.5625rem] text-left transition-[border-color,background-color] duration-300 hover:bg-[#202022]",
                  s === "unchecked" && "border-line bg-surface",
                  s === "checking" && "border-line-strong bg-[#1d1d1f]",
                  s === "ruled-out" && "border-line-strong bg-[#1e1e20]",
                  s === "confirmed" && "border-danger-line bg-[#201b1c]",
                  isSel && "border-[#4a4a4e]",
                )}
                style={{ left: p.x, top: p.y, width: p.w, height: CARD_H }}
              >
                <span className="flex h-5 w-full items-center gap-[0.4375rem]">
                  <IconTile dim={s === "ruled-out"}>{n.icon}</IconTile>
                  <Title text={n.title} status={s} reduced={reduced} />
                </span>
                {n.files?.[0] && (
                  <span className="mt-[0.375rem] flex max-w-full items-center gap-1.5">
                    <FileChip path={n.files[0]} />
                    {n.files.length > 1 && <span className="text-[0.71875rem] leading-none text-[#8a8a8f]">+{n.files.length - 1}</span>}
                  </span>
                )}
                <span className="mt-[0.4375rem] flex h-4 items-center text-[0.71875rem]">
                  <StatusLine status={s} time={timeOf(n.id)} labels={labels} />
                </span>
              </button>
            );
          })}
      </div>

      {/* Detail panel */}
      <div className="mt-[1.1875rem] h-[6.0625rem] shrink-0 rounded-xl border border-line bg-surface" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${panelId}-${panelStatus}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2 } }}
            exit={{ opacity: 0, transition: { duration: 0.18 } }}
            className="flex h-full flex-col px-[0.875rem] pt-[0.75rem]"
          >
            <div className="flex h-[1.375rem] items-center gap-[0.4375rem]">
              <IconTile dim={panelStatus === "ruled-out"}>{panelNode ? panelNode.icon : failure.icon}</IconTile>
              <span className="truncate text-[0.8125rem] font-medium text-fg">{panelNode ? panelNode.title : failure.title}</span>
              {panelNode && panelStatus !== "unchecked" && (
                <span className={cn("ml-auto text-[0.71875rem]", panelStatus === "confirmed" ? "text-danger" : "text-[#8c8c8f]")}>
                  {panelStatus === "checking" ? labels.checking : panelStatus === "ruled-out" ? labels.ruledOut : labels.confirmed}
                </span>
              )}
              {!panelNode && found && <span className="ml-auto text-[0.71875rem] text-danger">{labels.found}</span>}
            </div>
            <p className="mt-[0.3125rem] text-[0.78125rem] leading-5 text-[#8c8c8f]">
              {panelNode ? labels.hypothesisBody(panelStatus, timeOf(panelId)) : labels.failureBody(all.length)}
            </p>
            <div className="mt-[0.4375rem] flex gap-1.5">
              {(panelNode ? panelNode.files : failure.files)?.map((f) => <FileChip key={f} path={f} full />)}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
