import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Check, Circle, File, Network, TriangleAlert, X } from "lucide-react";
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
  /** Name of the tree region (screen readers). */
  treeLabel: (title: string) => string;
  /** Name of the evidence panel (screen readers). */
  evidence: string;
  /** Name of a hypothesis card (screen readers). */
  itemLabel: (o: { title: string; status: HypothesisStatus; gate?: RootCauseGate; below: number }) => string;
  /** Name of the failure card (screen readers). */
  failureLabel: (o: { title: string; state: "idle" | "investigating" | "found" }) => string;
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
  treeLabel: (t) => `Why ${t}`,
  evidence: "Evidence",
  itemLabel: ({ title, status, gate, below }) =>
    `${title}, ${status === "ruled-out" ? "ruled out" : status === "unchecked" ? "not checked" : status}${below > 1 ? `, ${gate === "and" ? "all" : "any"} of ${below} below` : ""}`,
  failureLabel: ({ title, state }) => `${title}, failed${state === "idle" ? "" : state === "found" ? ", cause found" : ", investigating"}`,
  summary: (n, r) => `${n} hypotheses · ${r} ruled out`,
  failureBody: (n) => `${n} hypotheses to check.`,
  hypothesisBody: (s, t) =>
    s === "checking"
      ? "Checking this now…"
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
const GAP_X = 12;
const TREE_TOP = 0;
const HEADER_H = 36;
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

const KEYFRAMES =
  "@keyframes ui-rctc-spin{to{transform:rotate(360deg)}}@keyframes ui-rctc-fade{from{opacity:0}to{opacity:1}}@keyframes ui-rctc-shine{from{background-position:100% 0}to{background-position:0 0}}";

function Spinner({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      className={cn("size-[10px] shrink-0 animate-[ui-rctc-spin_0.9s_linear_infinite] motion-reduce:animate-none", className)}
    >
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}

function IconTile({ children, dim }: { children?: ReactNode; dim?: boolean }) {
  return (
    <span
      className={cn(
        "grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-card ring-card transition-[filter,opacity] duration-300 [&_svg]:size-[11px]",
        dim && "opacity-60 grayscale",
      )}
    >
      {children}
    </span>
  );
}

function FileChip({ path, full }: { path: string; full?: boolean }) {
  return (
    <span className="inline-flex h-[18px] min-w-0 items-center gap-1 rounded-[5px] bg-white/7 pr-1.5 pl-[5px] text-[11px] leading-none text-fg-soft">
      <File aria-hidden className="size-[11px] shrink-0 text-subtle" strokeWidth={2} />
      <span className="truncate">{full ? path : basename(path)}</span>
    </span>
  );
}

function StatusLine({ status, time, labels }: { status: HypothesisStatus; time?: string; labels: RootCauseTreeLabels }) {
  if (status === "checking")
    return (
      <span className="flex items-center gap-[4.5px] text-subtle">
        <Spinner />
        {labels.checking}
      </span>
    );
  if (status === "ruled-out")
    return (
      <span className="flex items-center gap-[5px] text-subtle">
        <X aria-hidden className="size-[11px]" strokeWidth={2} />
        {labels.ruledOut}
        {time && ` · ${time}`}
      </span>
    );
  if (status === "confirmed")
    return (
      <span className="flex items-center gap-[5px] text-danger">
        <Check aria-hidden className="size-[11px]" strokeWidth={2.25} />
        {labels.confirmed}
        {time && ` · ${time}`}
      </span>
    );
  return (
    <span className="flex items-center gap-[5px] text-white/50">
      <Circle aria-hidden className="size-[10px] shrink-0 text-subtle" strokeWidth={2} />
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
  startDelay = 1800,
  checkDuration = 1800,
  restDuration = 850,
  loopDelay = 3000,
  width = 680,
  rootWidth = 204,
  labels: labelsProp,
  onSelectHypothesis,
  onStepComplete,
  className,
  style,
  ...props
}: RootCauseTreeProps) {
  const labels = { ...defaultLabels, ...labelsProp };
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
  const badgeOn = !!(active || found);

  const cardBase =
    "absolute flex flex-col items-start rounded-[10px] bg-card px-2.5 pt-2.5 text-left outline-none transition-shadow duration-300 focus-visible:ring-2 focus-visible:ring-white/30";
  const SHADOW_ON = "[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.16),0_2px_6px_-2px_rgba(0,0,0,0.5)]";
  const keyDown = (id: string) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(id);
    }
  };

  return (
    <div className={cn("flex w-full max-w-full flex-col overflow-x-auto", className)} style={{ width, ...style }} {...props}>
      <style href="ui-rctc-keyframes" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="relative shrink-0" style={{ width, height: height + HEADER_H }}>
        <div className="absolute inset-x-0 top-0 flex h-6 items-center gap-2 pl-0.5">
          <Network aria-hidden className="size-4 text-subtle" strokeWidth={2} />
          <span className="text-[13px] leading-4 font-medium text-white">{title}</span>
          <span className="ml-auto flex items-center gap-4 pr-0.5 text-[12px] tabular-nums text-subtle">
            <span
              role="status"
              aria-hidden={!badgeOn}
              className={cn(
                "flex h-[18px] items-center gap-[3.5px] rounded-[4px] pr-1.5 pl-[3.5px] text-[11px] leading-[14px] font-medium transition-opacity duration-200 ease-[ease]",
                badgeOn ? "opacity-100" : "opacity-0",
                found ? "bg-danger-bg text-danger" : "bg-[#0077ff]/23 text-[#70b8ff]",
              )}
            >
              {found ? <Check aria-hidden className="size-[11px]" strokeWidth={2.25} /> : <Spinner />}
              {found ? labels.found : labels.investigating}
            </span>
            <span>{labels.summary(all.length, ruledOutCount)}</span>
          </span>
        </div>

        <div role="tree" aria-label={labels.treeLabel(failure.title)} className="absolute inset-x-0" style={{ top: HEADER_H, height }}>
          <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible text-white/62" width={width} height={height} fill="none">
            {edges.map((e) => (
              <path
                key={e.id}
                d={e.d}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeDasharray={e.kind === "dashed" ? "2.5 3.5" : undefined}
                className="transition-[stroke] duration-500"
                style={{ stroke: e.kind === "lit" ? "#d9655c" : "#3b3b3e" }}
              />
            ))}
          </svg>

          {placed
            .filter((p) => p.gate && (p.id === ROOT_ID ? failure.children.length > 1 : (p.node?.children?.length ?? 0) > 1))
            .map((p) => (
              <span
                key={`gate-${p.id}`}
                aria-hidden
                className="absolute grid h-4 -translate-x-1/2 place-items-center rounded-[4px] bg-card px-1 text-[9.5px] leading-none font-semibold tracking-[0.5px] text-subtle ring-card"
                style={{ left: p.x + p.w / 2, top: p.y + CARD_H + 5 }}
              >
                {p.gate!.toUpperCase()}
              </span>
            ))}

          {(() => {
            const p = pos[ROOT_ID];
            return (
              <div
                role="treeitem"
                tabIndex={0}
                aria-selected={selected === ROOT_ID}
                aria-label={labels.failureLabel({ title: failure.title, state: found ? "found" : active ? "investigating" : "idle" })}
                onClick={() => select(ROOT_ID)}
                onKeyDown={keyDown(ROOT_ID)}
                className={cn(cardBase, "cursor-pointer", panelId === ROOT_ID && !found ? SHADOW_ON : found ? "[box-shadow:0_0_0_0.5px_#7a3f3a,0_1px_2px_rgba(0,0,0,0.4)]" : "ring-card")}
                style={{ left: p.x, top: p.y, width: p.w, height: CARD_H }}
              >
                <span className="flex h-[18px] w-full items-center gap-[7px]">
                  <IconTile>{failure.icon}</IconTile>
                  <span className="truncate text-[13px] leading-4 font-medium text-white">{failure.title}</span>
                </span>
                {failure.files?.[0] && (
                  <span className="mt-1.5 flex items-center gap-1">
                    <FileChip path={failure.files[0]} />
                    {failure.files.length > 1 && <span className="text-[11px] leading-[14px] tabular-nums text-subtle">+{failure.files.length - 1}</span>}
                  </span>
                )}
                <span className="mt-1.5 flex h-[18px] w-full items-center">
                  <TriangleAlert aria-hidden className="mr-1 size-3 text-[#ff8a7a]" strokeWidth={2} />
                  <span className="rounded-[4px] bg-[#ff3523]/17 px-1 text-[10.5px] leading-[18px] font-medium text-[#ff8a7a]">{labels.failed}</span>
                  {failure.summary && <span className="ml-1.5 text-[11px] leading-[14px] text-subtle">{failure.summary}</span>}
                  {(active || found) && (
                    <span className={cn("ml-auto text-[11px] leading-[14px] tabular-nums", found ? "text-danger" : "text-subtle")}>
                      {found ? labels.found : labels.investigating}
                    </span>
                  )}
                </span>
              </div>
            );
          })()}

          {placed
            .filter((p) => p.node)
            .map((p) => {
              const n = p.node!;
              const s = status[n.id];
              const isSel = selected === n.id;
              return (
                <div
                  key={n.id}
                  role="treeitem"
                  tabIndex={0}
                  aria-selected={isSel}
                  aria-label={labels.itemLabel({ title: n.title, status: s, gate: n.gate, below: n.children?.length ?? 0 })}
                  onClick={() => select(n.id)}
                  onKeyDown={keyDown(n.id)}
                  className={cn(
                    cardBase,
                    "cursor-pointer",
                    s === "confirmed" ? "[box-shadow:0_0_0_0.5px_#7a3f3a,0_1px_2px_rgba(0,0,0,0.4)]" : s === "checking" || isSel ? SHADOW_ON : "ring-card",
                  )}
                  style={{ left: p.x, top: p.y, width: p.w, height: CARD_H }}
                >
                  <span className="flex h-[18px] w-full items-center gap-[7px]">
                    <IconTile dim={s === "ruled-out"}>{n.icon}</IconTile>
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-[13px] leading-4 font-medium transition-colors duration-300",
                        s === "ruled-out" ? "text-subtle" : "text-white/90",
                        s === "checking" && "animate-[ui-rctc-shine_0.9s_linear_infinite] bg-clip-text text-transparent motion-reduce:animate-none",
                      )}
                      style={
                        s === "checking"
                          ? {
                              backgroundImage:
                                "linear-gradient(90deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.9) 38%, rgba(255,255,255,0.35) 50%, rgba(255,255,255,0.9) 62%, rgba(255,255,255,0.9) 100%)",
                              backgroundSize: "250% 100%",
                            }
                          : undefined
                      }
                    >
                      {n.title}
                    </span>
                  </span>
                  {n.files?.[0] && (
                    <span className="mt-1.5 flex max-w-full items-center gap-1">
                      <FileChip path={n.files[0]} />
                      {n.files.length > 1 && <span className="text-[11px] leading-[14px] tabular-nums text-subtle">+{n.files.length - 1}</span>}
                    </span>
                  )}
                  <span className="mt-1.5 flex h-[18px] items-center text-[11px] leading-[14px] tabular-nums">
                    <StatusLine status={s} time={timeOf(n.id)} labels={labels} />
                  </span>
                </div>
              );
            })}
        </div>
      </div>

      <section
        key={`${panelId}-${panelStatus}`}
        aria-label={labels.evidence}
        aria-live="polite"
        className="mt-[18px] flex h-24 shrink-0 animate-[ui-rctc-fade_0.22s_ease_both] flex-col rounded-xl bg-card px-3.5 pt-[13px] ring-card motion-reduce:animate-none"
      >
        <div className="flex h-[18px] items-center gap-1.5">
          <IconTile dim={panelStatus === "ruled-out"}>{panelNode ? panelNode.icon : failure.icon}</IconTile>
          <span className="truncate text-[13px] leading-4 font-medium text-white">{panelNode ? panelNode.title : failure.title}</span>
          {panelNode && panelStatus !== "unchecked" && (
            <span className={cn("ml-auto text-[12px] leading-[15px] tabular-nums", panelStatus === "confirmed" ? "text-danger" : "text-subtle")}>
              {panelStatus === "checking" ? labels.checking : panelStatus === "ruled-out" ? labels.ruledOut : labels.confirmed}
            </span>
          )}
          {!panelNode && found && <span className="ml-auto text-[12px] leading-[15px] text-danger">{labels.found}</span>}
        </div>
        <p className="mt-[10px] text-[12.5px] leading-[15px] text-subtle">
          {panelNode ? labels.hypothesisBody(panelStatus, timeOf(panelId)) : labels.failureBody(all.length)}
        </p>
        <ul className="mt-[10px] flex gap-1.5">
          {(panelNode ? panelNode.files : failure.files)?.map((f) => (
            <li key={f} className="flex">
              <FileChip path={f} full />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
