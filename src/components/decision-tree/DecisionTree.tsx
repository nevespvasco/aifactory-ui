import { useCallback, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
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
  /** Footer hint before the option numbers, once a branch is picked. */
  then: string;
  /** Footer hint before the branch numbers. */
  pickBranch: string;
  /** Footer hint before the next-decision key. */
  next: string;
  /** Shown instead of the tree when there are no decisions. */
  empty: string;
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
  then: "Then",
  pickBranch: "Pick a branch",
  next: "next",
  empty: "No decisions waiting",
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
      "grid h-[0.9375rem] min-w-[0.875rem] place-items-center rounded-xs bg-white/[0.08] px-1 font-sans text-[0.6875rem] leading-none text-muted",
      className,
    )}
  >
    {children}
  </kbd>
);

const Tile = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn("grid size-[1.125rem] shrink-0 place-items-center rounded-[0.3125rem] bg-black/35 [&_svg]:size-3", className)}>
    {children}
  </span>
);

const Tools = ({ tools }: { tools?: ReactNode[] }) =>
  tools?.length ? (
    <span className="flex shrink-0 -space-x-0.5">
      {tools.map((t, i) => (
        <Tile key={i}>{t}</Tile>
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

const glow = "border-[#4f9be6] shadow-[0_10px_28px_-8px_rgb(79_155_230/0.55),0_0_0_1px_rgb(79_155_230/0.15)]";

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
  const reduce = useReducedMotion();
  const [current, setIndex] = useControllableState({ value: index, defaultValue: defaultIndex, onChange: onIndexChange });
  const i = Math.min(current, decisions.length - 1);
  const decision: Decision | undefined = decisions[i];
  const [picked, setPicked] = useControllableState<string | null>({
    value: branchId,
    defaultValue: defaultBranchId ?? null,
    onChange: onBranchIdChange,
  });
  const [hot, setHot] = useState<string | null>(null);
  const [hotOpt, setHotOpt] = useState<string | null>(null);
  const [other, setOther] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const fit = useFitScale<HTMLElement>(756);
  const zoomRef = useRef(1);
  zoomRef.current = fit.scale;

  const go = useCallback(
    (n: number) => {
      const next = (n + decisions.length) % decisions.length;
      setIndex(next);
      setPicked(null);
      setHot(null);
      setHotOpt(null);
      setOther("");
    },
    [decisions.length, setIndex, setPicked],
  );

  const measure = useCallback(() => {
    const el = wrap.current;
    if (!el) return;
    const o = el.getBoundingClientRect();
    const k = zoomRef.current;
    const next: Record<string, Box> = {};
    el.querySelectorAll<HTMLElement>("[data-node]").forEach((n) => {
      const r = n.getBoundingClientRect();
      next[n.dataset.node!] = { l: (r.left - o.left) / k, r: (r.right - o.left) / k, t: (r.top - o.top) / k, b: (r.bottom - o.top) / k };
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
  }, [measure, decision?.id, picked, fit.scale]);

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

  const pickBranch = (b: DecisionBranch) => {
    if (picked) return;
    onPickBranch?.(decision.id, b.id);
    if (b.followUp) setPicked(b.id);
    else onResolve?.(decision.id, [b.id]);
  };
  const pickOption = (b: DecisionBranch, o: DecisionOption) => onResolve?.(decision.id, [b.id, o.id]);

  const pickedBranch = decision.branches.find((b) => b.id === picked);
  const optionCount = pickedBranch?.followUp?.options.length ?? 0;
  const branchCount = decision.branches.length + (decision.otherPlaceholder ? 1 : 0);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    onKeyDownProp?.(e);
    if ((e.target as HTMLElement).tagName === "INPUT") return;
    if (e.key === "ArrowRight") return go(i + 1);
    if (e.key === "ArrowLeft") return go(i - 1);
    if ((e.key === "Escape" || e.key === "Backspace") && picked) return setPicked(null);
    const n = Number(e.key);
    if (!Number.isInteger(n) || n < 1) return;
    if (pickedBranch?.followUp) {
      const o = pickedBranch.followUp.options[n - 1];
      if (o) pickOption(pickedBranch, o);
    } else if (decision.branches[n - 1]) pickBranch(decision.branches[n - 1]);
    else if (n === branchCount) wrap.current?.querySelector<HTMLInputElement>("input")?.focus();
  };

  const edges: { key: string; d: string; state: "idle" | "lit" | "dim" | "gone" }[] = [];
  const root = boxes.root;
  const focus = picked ?? hot;
  const stateOf = (id: string) => (picked ? (picked === id ? "lit" : "gone") : hot ? (hot === id ? "lit" : "dim") : "idle");
  if (root) {
    for (const b of decision.branches) {
      const bb = boxes[`b:${b.id}`];
      if (!bb) continue;
      const st = stateOf(b.id);
      edges.push({ key: `r-${b.id}`, d: sidePath(root, bb), state: st });
      const q = boxes[`q:${b.id}`];
      if (q) edges.push({ key: `q-${b.id}`, d: sidePath(bb, q), state: st });
      const out = boxes[`out:${b.id}`];
      if (out) edges.push({ key: `o-${b.id}`, d: sidePath(bb, out), state: st === "lit" ? "idle" : st });
      if (q)
        for (const o of b.followUp?.options ?? []) {
          const ob = boxes[`o:${b.id}:${o.id}`];
          if (ob)
            edges.push({
              key: `opt-${b.id}-${o.id}`,
              d: railPath(q, ob),
              state: st === "gone" || st === "dim" ? st : hotOpt === o.id || (o.agentPick && !hotOpt && st === "lit") ? "lit" : "idle",
            });
        }
    }
    const ot = boxes.other;
    if (ot) edges.push({ key: "r-other", d: sidePath(root, ot), state: picked ? "gone" : hot ? (hot === "other" ? "lit" : "dim") : "idle" });
  }

  const rowClass = (id: string) =>
    cn(
      "flex items-center transition-opacity duration-300",
      picked ? picked !== id && "pointer-events-none opacity-0" : hot && hot !== id && "opacity-40",
    );

  return (
    <section
      {...rest}
      ref={fit.ref}
      style={{ ...rest.style, ...fit.style }}
      aria-label={title}
      onKeyDown={onKeyDown}
      className={cn("flex h-[33.875rem] w-[47.25rem] flex-col", className)}
    >
      <header className="flex h-[1.625rem] items-center gap-2 text-[0.8125rem]">
        {icon && <span className="grid size-4 place-items-center text-info [&_svg]:size-4">{icon}</span>}
        <h3 className="font-medium text-fg">{title}</h3>
        <span className="text-[0.78125rem] text-subtle">{text.waiting(decisions.length)}</span>
        <div className="ml-auto flex items-center gap-2.5 text-[0.8125rem] text-subtle">
          <div role="tablist" aria-label={text.decision} className="flex items-center gap-1">
            {decisions.map((d, n) => (
              <button
                key={d.id}
                type="button"
                role="tab"
                aria-selected={n === i}
                aria-label={text.decisionN(n + 1)}
                onClick={() => go(n)}
                className={cn(
                  "size-1 rounded-[1.5px] transition-colors after:absolute after:-inset-1.5 relative",
                  n === i ? "size-[0.3125rem] bg-fg" : "bg-faint hover:bg-muted",
                )}
              />
            ))}
          </div>
          <span>{text.position(i + 1, decisions.length)}</span>
        </div>
      </header>

      <div ref={wrap} key={decision.id} className="relative flex flex-1 items-center pt-7">
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none">
          {edges.map((e) => (
            <motion.path
              key={e.key}
              d={e.d}
              strokeWidth={1.25}
              initial={reduce ? false : { opacity: 0 }}
              animate={{
                opacity: e.state === "gone" ? 0 : e.state === "dim" ? 0.4 : 1,
                stroke: e.state === "lit" ? "#4f9be6" : "#34343a",
              }}
              transition={{ duration: 0.3 }}
            />
          ))}
        </svg>

        <motion.div
          className="relative w-[12.75rem] shrink-0"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6 }}
        >
          {decision.risk && (
            <span className="absolute bottom-full left-0.5 mb-1.5 rounded-sm bg-danger-bg px-[0.4375rem] text-xs leading-5 font-medium text-danger">
              {decision.risk}
            </span>
          )}
          <div data-node="root" className="rounded-xl border border-line bg-surface p-[0.9375rem] shadow-card">
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-md border border-line bg-sunken/60 [&_svg]:size-3.5">
                {decision.agent.icon}
              </span>
              <span>
                <span className="block text-[0.8125rem] leading-[1.125rem] text-fg">{decision.agent.name}</span>
                <span className="block text-[0.78125rem] leading-[1.125rem] text-muted">{decision.agent.model}</span>
              </span>
            </div>
            <p className="mt-3 text-[0.84375rem] leading-5 font-medium text-fg">{decision.question}</p>
            {decision.detail && <p className="mt-2 text-[0.7625rem] leading-[1.0625rem] text-muted">{decision.detail}</p>}
          </div>
        </motion.div>

        <motion.div
          className="ml-7 flex flex-col gap-[0.9375rem]"
          initial={reduce ? false : { opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.45 }}
          onAnimationComplete={measure}
        >
          {decision.branches.map((b, n) => {
            const lit = focus === b.id;
            return (
              <div key={b.id} className={rowClass(b.id)} onMouseEnter={() => setHot(b.id)} onMouseLeave={() => setHot(null)}>
                <button
                  type="button"
                  data-node={`b:${b.id}`}
                  aria-pressed={picked === b.id}
                  onClick={() => pickBranch(b)}
                  onFocus={() => setHot(b.id)}
                  onBlur={() => setHot(null)}
                  className={cn(
                    "w-[11.5rem] shrink-0 rounded-md border bg-surface px-3 py-[0.5625rem] text-left transition-[border-color,box-shadow,background-color] duration-200",
                    b.agentPick ? "border-[#2b4566]" : "border-line",
                    lit ? glow : "hover:border-line-strong",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Kbd className="mr-0.5">{n + 1}</Kbd>
                    {b.icon && <Tile className="text-fg">{b.icon}</Tile>}
                    <span className="text-[0.84375rem] leading-4 whitespace-nowrap text-fg">{b.title}</span>
                  </span>
                  {b.agentPick && <span className="mt-0.5 block pl-[1.5625rem] text-xs leading-4 text-info">{text.agentPick}</span>}
                </button>

                {b.followUp && (
                  <div className="ml-6" role="group" aria-label={b.followUp.question}>
                    <p
                      data-node={`q:${b.id}`}
                      className="w-fit rounded-md border border-line bg-surface px-2.5 text-[0.78125rem] leading-[1.625rem] text-fg-soft"
                    >
                      {b.followUp.question}
                    </p>
                    <div className="mt-2 ml-[1.375rem] flex flex-col items-start gap-1.5">
                      {b.followUp.options.map((o, k) => {
                        const active = picked === b.id;
                        const oLit = active && hotOpt === o.id;
                        return (
                          <button
                            key={o.id}
                            type="button"
                            data-node={`o:${b.id}:${o.id}`}
                            tabIndex={active ? 0 : -1}
                            onClick={() => (active ? pickOption(b, o) : pickBranch(b))}
                            onMouseEnter={() => setHotOpt(o.id)}
                            onMouseLeave={() => setHotOpt(null)}
                            onFocus={() => setHotOpt(o.id)}
                            onBlur={() => setHotOpt(null)}
                            className={cn(
                              "rounded-md border bg-surface px-2.5 py-[0.4375rem] text-left transition-[border-color,box-shadow,opacity] duration-200",
                              o.agentPick ? "border-[#2b4566]" : "border-line",
                              oLit && glow,
                              active && hotOpt && !oLit && "opacity-50",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              {active && <Kbd>{k + 1}</Kbd>}
                              {o.icon && <Tile className="size-4">{o.icon}</Tile>}
                              <span className="text-[0.78125rem] leading-[1.125rem] whitespace-nowrap text-fg">{o.title}</span>
                              {o.agentPick && <span className="text-xs whitespace-nowrap text-info">{text.agentPick}</span>}
                            </span>
                            <span className="mt-0.5 flex items-center gap-2.5">
                              <span
                                className={cn(
                                  "text-xs leading-[1.125rem] whitespace-nowrap text-muted",
                                  o.descriptionTone === "warning" && "rounded-xs bg-warning-bg px-0.5 text-warning",
                                )}
                              >
                                {o.description}
                              </span>
                              <Tools tools={o.tools} />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {b.outcome && (
                  <div
                    data-node={`out:${b.id}`}
                    className="ml-6 flex items-center gap-4 rounded-md border border-line bg-surface px-2.5 py-2"
                  >
                    <span className="text-[0.78125rem] leading-[1.0625rem] whitespace-nowrap text-fg-soft">
                      {b.outcome.lines.map((l) => (
                        <span key={l} className="block">
                          {l}
                        </span>
                      ))}
                    </span>
                    <Tools tools={b.outcome.tools} />
                  </div>
                )}
              </div>
            );
          })}

          {decision.otherPlaceholder && (
            <form
              className={rowClass("other")}
              onSubmit={(e) => {
                e.preventDefault();
                if (other.trim()) onResolve?.(decision.id, ["other", other.trim()]);
              }}
            >
              <label
                data-node="other"
                className="flex h-[2.1875rem] w-[11.5rem] items-center gap-2 rounded-md border border-line px-3 transition-colors focus-within:border-[#4f9be6] hover:border-line-strong"
                onMouseEnter={() => setHot("other")}
                onMouseLeave={() => setHot(null)}
              >
                <Kbd>{branchCount}</Kbd>
                <input
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                  placeholder={decision.otherPlaceholder}
                  aria-label={decision.otherPlaceholder}
                  disabled={!!picked}
                  className="min-w-0 flex-1 bg-transparent text-[0.84375rem] text-fg outline-none placeholder:text-subtle"
                />
              </label>
            </form>
          )}
        </motion.div>
      </div>

      <footer className="mb-2.5 flex h-6 items-center gap-1.5 text-[0.78125rem] text-subtle">
        {picked ? (
          <motion.span
            key="then"
            className="flex items-center gap-1.5"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          >
            {`${text.then} `}<Kbd>1</Kbd>
            {optionCount > 1 && (
              <>
                – <Kbd>{optionCount}</Kbd>
              </>
            )}
          </motion.span>
        ) : (
          <motion.span
            key="pick"
            className="flex items-center gap-1.5"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.5 }}
          >
            {`${text.pickBranch} `}<Kbd>1</Kbd> – <Kbd>{branchCount}</Kbd>
            {decisions.length > 1 && (
              <>
                <span className="px-1">·</span>{` ${text.next} `}<Kbd>→</Kbd>
              </>
            )}
          </motion.span>
        )}
      </footer>
    </section>
  );
}
