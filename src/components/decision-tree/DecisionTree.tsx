import { useCallback, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export interface DecisionOption {
  id: string;
  title: string;
  /** Leading brand/tool glyph. */
  icon?: ReactNode;
  /** Second line. */
  description?: string;
  /** `warning` highlights the description as a caveat. */
  descriptionTone?: "default" | "warning";
  /** Caveat note: makes a `warning` description a focusable control named "<description> – <note>". */
  descriptionNote?: string;
  /** Tool glyphs shown after the description. */
  tools?: ReactNode[];
  /** Marks the option the agent recommends. */
  agentPick?: boolean;
}

export interface DecisionBranch {
  id: string;
  title: string;
  icon?: ReactNode;
  /** Marks the branch the agent recommends. */
  agentPick?: boolean;
  /** A follow-up question asked once this branch is picked. */
  followUp?: { question: string; options: DecisionOption[] };
  /** A plain consequence shown next to a branch without a follow-up. */
  outcome?: { lines: string[]; tools?: ReactNode[] };
}

export interface Decision {
  id: string;
  /** Risk label above the card, e.g. "High risk". */
  risk?: string;
  /** Who is asking. */
  agent: { name: string; model?: string; icon?: ReactNode };
  /** The question. */
  question: string;
  /** Supporting facts. */
  detail?: string;
  branches: DecisionBranch[];
  /** Placeholder of the free-text branch; omit to hide it. */
  otherPlaceholder?: string;
}

/** Fixed UI texts of the tree, so they can be translated. Entries with values are functions. */
export interface DecisionTreeLabels {
  /** Heading counter: "3 waiting for you". */
  waiting: (count: number) => ReactNode;
  /** Pager position: "1 of 3". */
  position: (position: number, total: number) => ReactNode;
  /** Accessible name of the pager tabs. */
  decision: string;
  /** Accessible name of one pager tab (1-based). */
  decisionN: (position: number) => string;
  /** Tag on the branch or option the agent recommends. */
  agentPick: string;
  /** Accessible name of a recommended branch or option. */
  agentPickName: (title: string) => string;
  /** Accessible name of the free-text instruction field. */
  otherInstruction: (agent: string) => string;
  /** Accessible name of the group of branches. */
  branches: string;
  /** Footer hint before the option numbers, once a branch is picked. */
  then: string;
  /** Footer hint before the branch numbers. */
  pickBranch: string;
  /** Footer hint before the next-decision key. */
  next: string;
  /** Shown instead of the tree when there are no decisions. */
  empty: string;
  /** Status line once a branch with a follow-up is picked. */
  pickedNext: (branch: string, question: string) => string;
  /** Status line once a branch without a follow-up is picked. */
  pickedGoesAhead: (branch: string, agent: string) => string;
  /** Result of a picked branch without a follow-up. */
  approved: string;
  /** Hint after `approved`. */
  running: string;
}

const defaultLabels: DecisionTreeLabels = {
  waiting: (n) => <>{n} waiting for you</>,
  position: (p, n) => (
    <>
      {p} of {n}
    </>
  ),
  decision: "Decision",
  decisionN: (n) => `Decision ${n}`,
  agentPick: "Agent's pick",
  agentPickName: (title) => `${title} – the agent's pick`,
  otherInstruction: (agent) => `Your own instruction for the ${agent.toLowerCase()} – Enter sends, Shift+Enter for a new line`,
  branches: "How should the agent go on?",
  then: "Then",
  pickBranch: "Pick a branch",
  next: "next",
  empty: "No decisions waiting",
  pickedNext: (branch, question) => `${branch} – picked. Next: ${question}`,
  pickedGoesAhead: (branch, agent) => `${branch} – picked. ${agent} goes ahead.`,
  approved: "Approved",
  running: "· running",
};

export interface DecisionTreeProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "title"> {
  /** Heading. */
  title?: string;
  /** Glyph before the heading. */
  icon?: ReactNode;
  /** Queue of decisions waiting for the user. */
  decisions: Decision[];
  /** Controlled index of the visible decision. */
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  /** Id of the picked branch whose follow-up is open, or `null` for none (controlled). */
  branchId?: string | null;
  /** Pre-picked branch id (uncontrolled start). */
  defaultBranchId?: string;
  /** Called when a branch with a follow-up is opened, or closed again (`null`, also when the decision changes). */
  onBranchIdChange?: (branchId: string | null) => void;
  /** A branch was picked. */
  onPickBranch?: (decisionId: string, branchId: string) => void;
  /** A decision is fully answered: `path` is `[branchId, optionId?]` or `["other", text]`. */
  onResolve?: (decisionId: string, path: string[]) => void;
  /** Override any fixed UI text. */
  labels?: Partial<DecisionTreeLabels>;
}

const Kbd = ({ children, className }: { children: ReactNode; className?: string }) => (
  <kbd
    className={cn(
      "grid h-[0.9375rem] min-w-[0.875rem] place-items-center rounded-[4px] bg-white/8 px-1 font-sans text-[10.5px] leading-none font-medium text-subtle",
      className,
    )}
  >
    {children}
  </kbd>
);

const Tile = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-card ring-card [&_svg]:size-[11px]", className)}>
    {children}
  </span>
);

const Tools = ({ tools }: { tools?: ReactNode[] }) =>
  tools?.length ? (
    <span className="flex shrink-0 -space-x-[3px]">
      {tools.map((t, i) => (
        <span
          key={i}
          className="grid size-5 place-items-center rounded-[6px] bg-card [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4),0_0_0_1.5px_var(--color-card)] [&_svg]:size-3"
        >
          {t}
        </span>
      ))}
    </span>
  ) : null;

type Box = { l: number; r: number; t: number; b: number };

function sidePath(a: Box, b: Box, anchorB?: number) {
  const y1 = (a.t + a.b) / 2;
  const y2 = anchorB ?? (b.t + b.b) / 2;
  const mx = Math.round((a.r + b.l) / 2);
  const r = Math.min(6, Math.abs(y2 - y1) / 2);
  if (r < 0.5) return `M${a.r} ${y1}H${b.l}`;
  const s = y2 > y1 ? 1 : -1;
  return `M${a.r} ${y1}H${mx - r}Q${mx} ${y1} ${mx} ${y1 + s * r}V${y2 - s * r}Q${mx} ${y2} ${mx + r} ${y2}H${b.l}`;
}

function railPath(a: Box, b: Box) {
  const x = a.l + 14;
  const y = b.t + 16;
  return `M${x} ${a.b}V${y - 6}Q${x} ${y} ${x + 6} ${y}H${b.l}`;
}


const EASE_OUT = "cubic-bezier(0.32,0.72,0.24,1)";
const blue = "#4fb0fe";
const restPick = "[box-shadow:0_0_0_0.5px_rgb(79_176_254/0.34),0_4px_12px_-4px_rgb(79_176_254/0.24),0_1px_2px_rgb(0_0_0/0.4)]";
const litPick = "[box-shadow:0_0_0_0.5px_rgb(79_176_254/0.55),0_10px_26px_-6px_rgb(79_176_254/0.5),0_1px_2px_rgb(0_0_0/0.4)]";
const litPlain = "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_3px_rgb(0_0_0/0.5)]";

const nodeIn = (delay: number, dur = 0.42) => ({ animation: `ui-dctc-node ${dur}s ${EASE_OUT} ${delay}s backwards` });

/**
 * A queue of agent questions laid out as a tree: the question, its branches and each branch's
 * follow-up. Hover or focus previews a path, click or number keys pick it.
 */
export function DecisionTree({
  title = "Decisions",
  icon,
  decisions,
  index,
  defaultIndex = 0,
  onIndexChange,
  branchId,
  defaultBranchId,
  onBranchIdChange,
  onPickBranch,
  onResolve,
  labels,
  className,
  onKeyDown: onKeyDownProp,
  ...rest
}: DecisionTreeProps) {
  const text = { ...defaultLabels, ...labels };
  const [current, setIndex] = useControllableState({ value: index, defaultValue: defaultIndex, onChange: onIndexChange });
  const i = Math.min(current, decisions.length - 1);
  const decision: Decision | undefined = decisions[i];
  const [picked, setPicked] = useControllableState<string | null>({
    value: branchId,
    defaultValue: defaultBranchId ?? null,
    onChange: onBranchIdChange,
  });
  const [resolved, setResolved] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [hotOpt, setHotOpt] = useState<string | null>(null);
  const [other, setOther] = useState("");
  const [editing, setEditing] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const fit = useFitScale<HTMLElement>(756);

  const go = useCallback(
    (n: number) => {
      const next = (n + decisions.length) % decisions.length;
      setIndex(next);
      setPicked(null);
      setResolved(null);
      setHot(null);
      setHotOpt(null);
      setOther("");
      setEditing(false);
    },
    [decisions.length, setIndex, setPicked],
  );

  const measure = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    const next: Record<string, Box> = {};
    el.querySelectorAll<HTMLElement>("[data-node]").forEach((n) => {
      let l = 0;
      let t = 0;
      for (let e: HTMLElement | null = n; e && e !== el; e = e.offsetParent as HTMLElement | null) {
        l += e.offsetLeft;
        t += e.offsetTop;
      }
      next[n.dataset.node!] = { l, r: l + n.offsetWidth, t, b: t + n.offsetHeight };
    });
    setBoxes(next);
  }, []);

  useLayoutEffect(() => {
    measure();
    const el = wrap.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.querySelectorAll("[data-node]").forEach((n) => ro.observe(n));
    return () => ro.disconnect();
  }, [measure, decision?.id, picked, resolved, fit.scale]);

  if (!decision)
    return (
      <section
        {...rest}
        ref={fit.ref}
        style={{ ...rest.style, ...fit.style }}
        aria-label={title}
        className={cn("grid h-[33.875rem] w-[47.25rem] place-items-center text-[0.8125rem] text-subtle", className)}
      >
        {text.empty}
      </section>
    );

  const chosen = picked ?? resolved;
  const pickBranch = (b: DecisionBranch) => {
    if (chosen) return;
    onPickBranch?.(decision.id, b.id);
    if (b.followUp) setPicked(b.id);
    else {
      setResolved(b.id);
      onResolve?.(decision.id, [b.id]);
    }
  };
  const pickOption = (b: DecisionBranch, o: DecisionOption) => onResolve?.(decision.id, [b.id, o.id]);

  const pickedBranch = decision.branches.find((b) => b.id === picked);
  const chosenBranch = decision.branches.find((b) => b.id === chosen);
  const optionCount = pickedBranch?.followUp?.options.length ?? 0;
  const branchCount = decision.branches.length + (decision.otherPlaceholder ? 1 : 0);

  const openOther = () => {
    setEditing(true);
    requestAnimationFrame(() => wrap.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus());
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    onKeyDownProp?.(e);
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key === "ArrowRight") return go(i + 1);
    if (e.key === "ArrowLeft") return go(i - 1);
    if ((e.key === "Escape" || e.key === "Backspace") && chosen) {
      setResolved(null);
      return setPicked(null);
    }
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1) return;
    if (pickedBranch?.followUp) {
      const o = pickedBranch.followUp.options[n - 1];
      if (o) pickOption(pickedBranch, o);
    } else if (decision.branches[n - 1]) pickBranch(decision.branches[n - 1]);
    else if (n === branchCount && decision.otherPlaceholder) openOther();
  };

  type Edge = { key: string; d: string; opacity: number; stroke: string; delay: number; dur?: number };
  const edges: Edge[] = [];
  const root = boxes.root;
  const stateOf = (id: string) => (chosen ? (chosen === id ? "lit" : "gone") : editing ? "dim" : hot ? (hot === id ? "lit" : "dim") : "idle");
  const strokeOf = (b: DecisionBranch | undefined, st: string) =>
    b?.agentPick ? blue : st === "lit" ? "rgb(255 255 255 / 0.36)" : "rgb(255 255 255 / 0.16)";
  const opacityOf = (st: string, b: DecisionBranch) => (st === "gone" ? 0 : st === "dim" && (b.followUp || editing) ? 0.25 : 1);
  if (root) {
    decision.branches.forEach((b, bi) => {
      const bb = boxes[`b:${b.id}`];
      if (!bb) return;
      const st = stateOf(b.id);
      edges.push({ key: `r-${b.id}`, d: sidePath(root, bb), opacity: opacityOf(st, b), stroke: strokeOf(b, st), delay: 0.18 + 0.08 * bi });
      const q = boxes[`q:${b.id}`];
      if (q) edges.push({ key: `q-${b.id}`, d: sidePath(bb, q), opacity: opacityOf(st, b), stroke: strokeOf(b, st), delay: 0.36 + 0.08 * bi });
      const out = boxes[`out:${b.id}`];
      const res = boxes.res;
      if (out && !(resolved === b.id))
        edges.push({ key: `o-${b.id}`, d: sidePath(bb, out), opacity: opacityOf(st, b), stroke: strokeOf(b, st), delay: 0.36 + 0.08 * bi });
      if (out && res && resolved === b.id)
        edges.push({
          key: `res-${b.id}`,
          d: `M${out.l + 12} ${out.b}V${(res.t + res.b) / 2 - 6}Q${out.l + 12} ${(res.t + res.b) / 2} ${out.l + 18} ${(res.t + res.b) / 2}H${res.l}`,
          opacity: 1,
          stroke: "rgb(255 255 255 / 0.16)",
          delay: 0.12,
          dur: 0.38,
        });
      if (q)
        (b.followUp?.options ?? []).forEach((o, k) => {
          const ob = boxes[`o:${b.id}:${o.id}`];
          if (!ob) return;
          const opacity = st === "gone" ? 0 : picked === b.id ? 1 : 0.6;
          const delay = 0.52 + 0.08 * bi + 0.06 * k;
          edges.push({ key: `opt-${b.id}-${o.id}`, d: railPath(q, ob), opacity, stroke: "rgb(255 255 255 / 0.16)", delay });
        });
    });
    const ot = boxes.other;
    if (ot)
      edges.push({
        key: "r-other",
        d: sidePath(root, ot),
        opacity: chosen ? 0 : 1,
        stroke: hot === "other" || editing ? "rgb(255 255 255 / 0.36)" : "rgb(255 255 255 / 0.16)",
        delay: 0.18 + 0.08 * decision.branches.length,
      });
  }

  const gone = (id: string) => chosen && chosen !== id && "pointer-events-none opacity-0";
  const rowClass = (id: string) =>
    cn(
      "flex items-center transition-opacity duration-[280ms]",
      gone(id) ||
        (!chosen &&
          id !== "other" &&
          (editing || (hot && hot !== id && decision.branches.find((b) => b.id === id)?.agentPick)) &&
          "opacity-[0.38]"),
    );

  return (
    <section
      {...rest}
      ref={fit.ref}
      style={{ ...rest.style, ...fit.style }}
      aria-label={title}
      onKeyDown={onKeyDown}
      className={cn("flex w-[47.25rem] flex-col pb-[13px]", className)}
    >
      <style href="ui-dctc-keyframes" precedence="default">
        {"@keyframes ui-dctc-node{from{opacity:0;transform:translateX(-8px)}}@keyframes ui-dctc-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes ui-dctc-fade{from{opacity:0}}"}
      </style>
      <header className="flex h-4 items-center gap-2 text-[13px]">
        {icon && <span className="grid size-4 place-items-center text-[#4fb0fe] [&_svg]:size-4">{icon}</span>}
        <h3 className="font-medium text-white">{title}</h3>
        <span className="text-xs tabular-nums text-subtle">{text.waiting(decisions.length)}</span>
        <div className="ml-auto flex items-center gap-2.5 text-xs text-subtle">
          <div aria-hidden className="flex items-center gap-[3.5px]">
            {decisions.map((d, n) => (
              <span key={d.id} className={cn("rounded-[1.5px]", n === i ? "size-1.5 bg-fg" : "size-[5px] bg-white/16")} />
            ))}
          </div>
          <span className="tabular-nums">{text.position(i + 1, decisions.length)}</span>
        </div>
      </header>

      <div ref={wrap} key={decision.id} className="relative mt-[46px] flex items-center transition-[height] duration-[286ms] ease-[cubic-bezier(0.32,0.72,0.24,1)]"
        style={{ height: editing ? 445 : 429 }}>
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none">
          {edges.map((e) => (
            <path
              key={e.key}
              d={e.d}
              pathLength={1}
              strokeDasharray={1}
              strokeWidth={1.25}
              style={{
                stroke: e.stroke,
                opacity: e.opacity,
                transition: "stroke 0.2s ease, opacity 0.26s ease",
                animation: `ui-dctc-draw ${e.dur ?? 0.46}s ${EASE_OUT} ${e.delay}s both`,
              }}
            />
          ))}
        </svg>

        <div className="relative w-[204px] shrink-0" style={nodeIn(0.04)}>
          {decision.risk && (
            <span className="absolute bottom-full left-0.5 mb-[9px] rounded-[5px] bg-[#ff3523]/17 px-[7px] text-[11.5px] leading-[14px] font-medium text-[#ff8a7a]">
              {decision.risk}
            </span>
          )}
          <div data-node="root" className="rounded-[8px] bg-card px-4 pt-[15px] pb-4 ring-card">
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-[6px] bg-card ring-card [&_svg]:size-3.5">{decision.agent.icon}</span>
              <span className="flex flex-col gap-0.5">
                <span className="block text-[13px] leading-4 font-medium text-fg">{decision.agent.name}</span>
                <span className="block text-xs leading-[15px] text-subtle">{decision.agent.model}</span>
              </span>
            </div>
            <h3 className="mt-[12.5px] text-[13.5px] leading-[18.67px] font-medium text-white">{decision.question}</h3>
            {decision.detail && <p className="mt-[9px] text-xs leading-[16.33px] text-subtle">{decision.detail}</p>}
          </div>
        </div>

        <div className="ml-7 flex w-[524px] flex-col gap-3.5" role="group" aria-label={text.branches}>
          {decision.branches.map((b, n) => {
            const colLit = chosen === b.id;
            return (
              <div
                key={b.id}
                className={rowClass(b.id)}
                style={nodeIn(0.14 + 0.08 * n)}
                onMouseEnter={() => setHot(b.id)}
                onMouseLeave={() => setHot(null)}
              >
                <button
                  type="button"
                  data-node={`b:${b.id}`}
                  aria-pressed={picked === b.id}
                  aria-label={b.agentPick ? text.agentPickName(b.title) : b.title}
                  onClick={() => pickBranch(b)}
                  className={cn(
                    "w-[184px] shrink-0 rounded-[8px] bg-card px-3 py-[9px] text-left [transition:box-shadow_0.2s_ease,transform_0.14s_ease] active:scale-[0.985]",
                    chosen === b.id ? litPick : b.agentPick ? restPick : hot === b.id ? litPlain : "ring-card",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Kbd className="mr-px ml-px">{n + 1}</Kbd>
                    {b.icon && <Tile className="text-white">{b.icon}</Tile>}
                    <span className="-ml-px text-[13px] leading-4 font-medium whitespace-nowrap text-fg">{b.title}</span>
                  </span>
                  {b.agentPick && <span className="mt-0.5 block pl-6 text-[11.5px] leading-[14px] text-[#4fb0fe]">{text.agentPick}</span>}
                </button>

                {b.followUp && (
                  <div
                    className={cn("ml-6 w-[316px] transition-opacity duration-[280ms]", colLit ? "opacity-100" : "opacity-[0.62]")}
                    style={nodeIn(0.3 + 0.08 * n)}
                  >
                    <p
                      data-node={`q:${b.id}`}
                      className={cn("w-fit rounded-[8px] bg-card px-2.5 py-[7px] text-[12.5px] leading-[15px] font-medium text-fg", chosen === b.id ? litPlain : "ring-card")}
                    >
                      {b.followUp.question}
                    </p>
                    <div className="mt-2 flex w-fit flex-col items-start gap-1.5 pl-[22px]" role="group" aria-label={b.followUp.question}>
                      {b.followUp.options.map((o, k) => {
                        const active = picked === b.id;
                        const oLit = active && hotOpt === o.id;
                        return (
                          <button
                            key={o.id}
                            type="button"
                            data-node={`o:${b.id}:${o.id}`}
                            tabIndex={active ? 0 : -1}
                            aria-label={o.agentPick ? text.agentPickName(o.title) : o.title}
                            onClick={() => (active ? pickOption(b, o) : pickBranch(b))}
                            onMouseEnter={() => setHotOpt(o.id)}
                            onMouseLeave={() => setHotOpt(null)}
                            onFocus={() => setHotOpt(o.id)}
                            onBlur={() => setHotOpt(null)}
                            style={nodeIn(0.56 + 0.08 * n + 0.06 * k)}
                            className={cn(
                              "rounded-[8px] bg-card px-2.5 pt-1.5 pb-[7px] text-left transition-[box-shadow,opacity] duration-200 ease-[ease]",
                              oLit ? litPick : o.agentPick ? restPick : "ring-card",
                              active && hotOpt && !oLit && "opacity-50",
                            )}
                          >
                            <span className="flex h-[18px] items-center gap-[7px]">
                              {active && <Kbd className="mr-[3px]">{k + 1}</Kbd>}
                              {o.icon && <Tile>{o.icon}</Tile>}
                              <span className="text-[12.5px] leading-[15px] font-medium whitespace-nowrap text-fg">{o.title}</span>
                              {o.agentPick && <span className="ml-px text-[11.5px] whitespace-nowrap text-[#4fb0fe]">{text.agentPick}</span>}
                            </span>
                            <span className="mt-0.5 flex h-5 items-center gap-2.5">
                              {o.descriptionTone === "warning" ? (
                                <mark
                                  tabIndex={o.descriptionNote ? 0 : undefined}
                                  aria-label={o.descriptionNote ? `${o.description} – ${o.descriptionNote}` : undefined}
                                  onClick={(e) => e.stopPropagation()}
                                  className="-mx-px rounded-[3px] bg-[#f2a15c]/16 px-0.5 py-px text-xs leading-[15px] whitespace-nowrap text-[#ffc88a] transition-[background-color,box-shadow] duration-[160ms] ease-[ease] [box-shadow:inset_0_-1px_0_rgb(242_161_92/0.55)] outline-none hover:bg-[#f2a15c]/26 hover:[box-shadow:inset_0_-1px_0_rgb(242_161_92/0.8)] focus-visible:bg-[#f2a15c]/26 focus-visible:[box-shadow:inset_0_-1px_0_rgb(242_161_92/0.8)]"
                                >
                                  {o.description}
                                </mark>
                              ) : (
                                <span className="text-xs leading-[15px] whitespace-nowrap text-fg-soft">{o.description}</span>
                              )}
                              <Tools tools={o.tools} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {b.outcome && (
                  <div className="relative ml-6" style={nodeIn(0.3 + 0.08 * n)}>
                    <div
                      data-node={`out:${b.id}`}
                      className="flex items-center gap-3 rounded-[8px] bg-white/2 px-3 py-[9.5px] ring-inset-soft"
                    >
                      <span className="text-[12.5px] leading-[15px] whitespace-nowrap text-fg-soft">
                        {b.outcome.lines.map((l) => (
                          <span key={l} className="mb-1 block last:mb-0">
                            {l}
                          </span>
                        ))}
                      </span>
                      <Tools tools={b.outcome.tools} />
                    </div>
                    {resolved === b.id && (
                      <div
                        data-node="res"
                        className="absolute top-full left-6 mt-[14.5px] flex h-[38px] w-[166px] items-center gap-2 rounded-[8px] bg-card pl-3 ring-card"
                        style={nodeIn(0.32, 0.36)}
                      >
                        <svg viewBox="0 0 15 15" className="size-[15px] shrink-0" aria-hidden fill="none" stroke="#5fc88a" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="7.5" cy="7.5" r="6.25" />
                          <path d="m4.8 7.7 1.9 1.9 3.5-3.9" />
                        </svg>
                        <span className="text-[13px] font-medium text-fg">{text.approved}</span>
                        <span className="text-[13px] text-subtle">{text.running}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {decision.otherPlaceholder && (
            <form
              className={rowClass("other")}
              style={nodeIn(0.14 + 0.08 * decision.branches.length)}
              onSubmit={(e) => {
                e.preventDefault();
                if (other.trim()) onResolve?.(decision.id, ["other", other.trim()]);
              }}
            >
              <div
                data-node="other"
                className={cn(
                  "w-[184px] rounded-[8px] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.16)] [transition:box-shadow_0.2s_ease,height_0.286s_cubic-bezier(0.32,0.72,0.24,1),background-color_0.03s]",
                  "focus-within:[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.36)]",
                  editing ? "h-[52px] bg-card" : "h-9",
                )}
                onMouseEnter={() => setHot("other")}
                onMouseLeave={() => setHot(null)}
              >
                {editing ? (
                  <textarea
                    value={other}
                    onChange={(e) => setOther(e.target.value)}
                    onBlur={() => !other && setEditing(false)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (other.trim()) onResolve?.(decision.id, ["other", other.trim()]);
                      }
                    }}
                    placeholder={decision.otherPlaceholder}
                    aria-label={text.otherInstruction(decision.agent.name)}
                    disabled={!!chosen}
                    className="h-[52px] w-[166px] resize-none bg-transparent px-3 py-3.5 text-[13px] leading-6 text-fg outline-none placeholder:text-subtle"
                  />
                ) : (
                  <button type="button" disabled={!!chosen} onClick={openOther} className="flex h-9 items-center gap-2 pr-3 pl-3 text-left">
                    <Kbd className="mr-px ml-px">{branchCount}</Kbd>{" "}
                    <span className="text-[13px] text-subtle">{decision.otherPlaceholder}</span>
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>

      {!resolved && (
        <footer className="mt-[18px] flex h-[15px] items-center gap-1.5 text-xs text-subtle">
          {picked ? (
            <span key="then" className="flex items-center gap-1.5" style={{ animation: "ui-dctc-fade 0.3s ease 0.6s backwards" }}>
              {`${text.then} `}
              <Kbd>1</Kbd>
              {optionCount > 1 && (
                <>
                  – <Kbd>{optionCount}</Kbd>
                </>
              )}
            </span>
          ) : (
            <span key="pick" className="flex items-center gap-1.5" style={{ animation: "ui-dctc-fade 0.3s ease 0.6s backwards" }}>
              {`${text.pickBranch} `}
              <Kbd>1</Kbd> – <Kbd>{branchCount}</Kbd>
              {decisions.length > 1 && (
                <>
                  <span className="px-0.5 text-white/50">·</span>
                  {` ${text.next} `}
                  <Kbd className="-ml-px">→</Kbd>
                </>
              )}
            </span>
          )}
        </footer>
      )}

      {chosenBranch && (
        <div role="status" className="mt-[13px] text-[13px] leading-4 text-fg-soft">
          {chosenBranch.followUp
            ? text.pickedNext(chosenBranch.title, chosenBranch.followUp.question)
            : text.pickedGoesAhead(chosenBranch.title, decision.agent.name)}
        </div>
      )}
    </section>
  );
}
