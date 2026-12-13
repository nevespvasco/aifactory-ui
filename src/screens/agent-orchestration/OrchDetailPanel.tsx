/** Floating agent panel of the orchestration canvas: Overview, Tasks and Context tabs for the selected agent. */
import { useId, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { compactTokens, SectionTitle, StatusPill } from "./orch-bits";
import { fmtDur, nodeSeconds, ownCost, ownTokens, type AgentOrchestrationLabels, type OrchContextTone, type OrchModel, type OrchNode, type OrchStatus } from "./orch-types";

export const DETAIL_TABS = ["overview", "tasks", "context"] as const;
export type OrchDetailTab = (typeof DETAIL_TABS)[number];

interface PanelProps {
  node: OrchNode;
  model: OrchModel;
  labels: AgentOrchestrationLabels;
  statusLabels: Record<OrchStatus, string>;
  /** Seconds since load on the simulated clock; live agents tick with it. */
  t: number;
  tab: OrchDetailTab;
  onTabChange: (tab: OrchDetailTab) => void;
  onClose: () => void;
  onSelect: (id: string) => void;
  formatCost: (n: number) => string;
  formatTokens: (n: number) => string;
  formatContextTokens: (n: number) => string;
  className?: string;
}

const tone: Record<OrchContextTone, string> = {
  gray: "border-[#3a3a3e] bg-[#27272a]",
  teal: "border-[#25565c] bg-[#173236]",
  violet: "border-[#463a66] bg-[#2a2140]",
  amber: "border-[#6a4a1f] bg-[#382a17]",
  blue: "border-[#2a4f8a] bg-[#16294a]",
  rose: "border-[#6b2f2f] bg-[#3a1b1b]",
};
const dot: Record<OrchContextTone, string> = {
  gray: "bg-[#5a5a60]",
  teal: "bg-[#3f9aa5]",
  violet: "bg-[#8b74c9]",
  amber: "bg-[#d19a4a]",
  blue: "bg-[#4a86e0]",
  rose: "bg-[#d4574f]",
};

function IconBox({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-sunken text-muted [&_svg]:size-4", className)}>{children}</span>;
}

/** Subtree rows (sub-agents, started by, retries): a button that selects the agent. */
function AgentRow({ n, statusLabels, onSelect, trailing }: { n: OrchNode; statusLabels: Record<OrchStatus, string>; onSelect: (id: string) => void; trailing?: ReactNode }) {
  return (
    <li>
      <button type="button" onClick={() => onSelect(n.id)} className="flex h-9 w-full items-center gap-2.5 rounded-md px-1 text-left text-[0.875rem] text-fg hover:bg-white/[0.04]">
        <IconBox className="size-6 [&_svg]:size-3.5">{n.icon}</IconBox>
        <span className="min-w-0 flex-1 truncate">{n.name}</span>
        {trailing ?? <span className="shrink-0 text-[0.8125rem] text-muted">{n.model}</span>}
        <StatusPill s={n.status} label={statusLabels[n.status]} />
      </button>
    </li>
  );
}

function Overview({ node, model, labels, statusLabels, t, onSelect, formatCost, formatTokens }: PanelProps) {
  const kids = (model.children[node.id] ?? []).map((id) => model.byId[id]!).filter(Boolean);
  const branch = model.subtree(node.id).reduce((sum, id) => sum + ownCost(model.byId[id]!, t), 0);
  const tk = ownTokens(node, t);
  const secs = nodeSeconds(node, t);
  const attempts: OrchNode[] = [];
  for (let p = node.retryOf ? model.byId[node.retryOf] : undefined; p && attempts.length < 10; p = p.retryOf ? model.byId[p.retryOf] : undefined) attempts.unshift(p);
  const parent = node.parent && !node.retryOf ? model.byId[node.parent] : undefined;
  const stats: [string, string][] = [
    [labels.time, secs !== undefined ? fmtDur(secs) : (node.time ?? "–")],
    [labels.tokens, formatTokens(tk.input + tk.output)],
    [labels.cost, formatCost(ownCost(node, t))],
    kids.length > 0 ? [labels.branch, formatCost(branch)] : [labels.cached, tk.cached === 0 ? "0" : formatTokens(tk.cached)],
  ];
  return (
    <div className="space-y-5">
      <p className="text-[0.875rem] leading-5 text-fg">{node.taskFull ?? node.task}</p>
      <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-line bg-sunken/60">
        {stats.map(([k, v], i) => (
          <div key={k} className={cn("px-3 py-2.5", i % 2 === 1 && "border-l border-line", i > 1 && "border-t border-line")}>
            <dt className="text-[0.625rem] uppercase tracking-wide text-muted">{k}</dt>
            <dd className="mt-1 text-[1rem] font-medium text-fg tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {node.toolUsage && node.toolUsage.length > 0 && (
        <section>
          <SectionTitle>{labels.tools}</SectionTitle>
          <ul>
            {node.toolUsage.map((x) => (
              <li key={x.id} className="flex h-9 items-center gap-2.5 px-1 text-[0.875rem] text-fg">
                <IconBox className="size-6 [&_svg]:size-3.5">{x.icon}</IconBox>
                <span className="min-w-0 flex-1 truncate">{x.name}</span>
                <span className="text-[0.8125rem] text-muted">{x.calls === 0 ? labels.notUsed : labels.calls(x.calls)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {kids.length > 0 && (
        <section>
          <SectionTitle count={`${kids.filter((k) => k.status === "done").length}/${kids.length}`}>{labels.subAgents}</SectionTitle>
          <ul>{kids.map((k) => <AgentRow key={k.id} n={k} statusLabels={statusLabels} onSelect={onSelect} />)}</ul>
        </section>
      )}
      {parent && (
        <section>
          <SectionTitle>{labels.startedBy}</SectionTitle>
          <ul><AgentRow n={parent} statusLabels={statusLabels} onSelect={onSelect} /></ul>
        </section>
      )}
      {attempts.length > 0 && (
        <section>
          <SectionTitle>{labels.retries}</SectionTitle>
          <ul>{attempts.map((a, i) => <AgentRow key={a.id} n={a} statusLabels={statusLabels} onSelect={onSelect} trailing={<span className="shrink-0 text-[0.8125rem] text-muted">{labels.attempt(i + 1)}</span>} />)}</ul>
        </section>
      )}
    </div>
  );
}

function Tasks({ node, labels, formatTokens }: PanelProps) {
  const tasks = node.tasks ?? [];
  const done = tasks.filter((x) => x.status === "done").length;
  return (
    <section>
      <SectionTitle count={`${done}/${tasks.length}`}>{labels.tasksTitle}</SectionTitle>
      <ul className="space-y-1">
        {tasks.map((x) => (
          <li key={x.id} className="flex items-start gap-3 rounded-md px-1 py-1.5">
            <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center">
              {x.status === "done" && <span className="inline-flex size-4 items-center justify-center rounded-full bg-[#3a3a3e] text-fg"><Check className="size-2.5 stroke-[3]" /></span>}
              {x.status === "running" && <span className="size-3.5 animate-spin rounded-full border-2 border-muted border-r-transparent" />}
              {x.status === "queued" && <span className="size-3.5 rounded-full border border-dashed border-muted" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.875rem] text-fg">{x.title}</span>
              {(x.tool || x.result) && (
                <span className="mt-0.5 flex items-center gap-1.5 truncate text-[0.75rem] text-muted [&_svg]:size-3">
                  {x.tool?.icon}
                  {[x.tool?.name, x.result].filter(Boolean).join(" · ")}
                </span>
              )}
            </span>
            <span className="shrink-0 text-right text-[0.75rem] leading-4 text-muted tabular-nums">
              <span className="block">{x.tokens !== undefined ? formatTokens(x.tokens) : ""}</span>
              <span className="block">{x.seconds !== undefined ? fmtDur(x.seconds) : "–"}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ContextView({ node, labels, formatContextTokens }: PanelProps) {
  const ctx = node.context;
  const [active, setActive] = useState<string | null>(null);
  if (!ctx) return null;
  const used = ctx.segments.reduce((s, x) => s + x.tokens, 0);
  const pct = (n: number) => `${(n / ctx.window * 100).toFixed(1)}%`;
  return (
    <div>
      <div className="flex items-center gap-2 text-[0.875rem] text-fg">
        <span className="inline-flex size-4 items-center justify-center rounded-[0.25rem] bg-[#2a7fd4]/90" aria-hidden />
        <span className="font-medium">{labels.context}</span>
        <span className="inline-flex items-center gap-1.5 rounded-md px-1 text-muted [&_svg]:size-3.5">{ctx.modelIcon}{ctx.model}</span>
        <span className="rounded-md bg-raised px-1.5 text-[0.75rem] leading-5 text-muted">{compactTokens(ctx.window)}</span>
      </div>
      <p className="mt-2 flex justify-between text-[0.8125rem] text-muted">
        <span><span className="text-fg">{formatContextTokens(used)}</span> / {formatContextTokens(ctx.window)}</span>
        <span>{Math.round((used / ctx.window) * 100)}%</span>
      </p>
      <div className="mt-3 flex h-[14.2rem] gap-1.5">
        <ul className="flex w-7 shrink-0 flex-col gap-1">
          {ctx.segments.map((s) => (
            <li key={s.id} className="relative min-h-[1.125rem]" style={{ flexGrow: s.tokens, flexBasis: 0 }}>
              <button
                type="button"
                aria-label={`${s.label}: ${labels.segmentLine(s.kind, formatContextTokens(s.tokens), pct(s.tokens))}`}
                onMouseEnter={() => setActive(s.id)}
                onMouseLeave={() => setActive((a) => (a === s.id ? null : a))}
                onFocus={() => setActive(s.id)}
                onBlur={() => setActive((a) => (a === s.id ? null : a))}
                className={cn("block size-full rounded-md border transition-shadow", tone[s.tone], active === s.id && "ring-1 ring-fg/80")}
              />
              {active === s.id && (
                <div role="tooltip" className="absolute left-full top-3 z-20 ml-1.5 w-max max-w-[17rem] rounded-lg border border-line-strong bg-raised p-2.5 text-[0.8125rem] shadow-overlay">
                  <p className="flex items-center gap-2 font-medium text-fg"><span className={cn("size-2 rounded-[0.1875rem]", dot[s.tone])} />{s.label}</p>
                  <p className="mt-1 text-muted">{labels.segmentLine(s.kind, formatContextTokens(s.tokens), pct(s.tokens))}</p>
                  {s.chips && s.chips.length > 0 && (
                    <>
                      <p className="mt-1 text-muted">{labels.toolCount(s.chips.length)}</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {s.chips.map((c) => <li key={c.id} className="inline-flex items-center gap-1.5 rounded-md bg-sunken px-1.5 py-0.5 text-fg [&_svg]:size-3">{c.icon}{c.label}</li>)}
                      </ul>
                    </>
                  )}
                  {s.description && <p className="mt-1 text-fg">{s.description}</p>}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="min-w-0 flex-1 rounded-lg border border-dashed border-line-strong bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgba(255,255,255,0.025)_6px_7px)] p-2.5 text-[0.75rem] leading-4 text-muted">
          {labels.free}
          <br />
          <span className="text-subtle">{formatContextTokens(Math.max(0, ctx.window - used))}</span>
        </div>
      </div>
    </div>
  );
}

export function OrchDetailPanel(props: PanelProps) {
  const { node, labels, statusLabels, tab, onTabChange, onClose, className } = props;
  const uid = useId();
  const reduced = useReducedMotion();
  const tasksCount = node.tasks?.length;
  const tabs: { id: OrchDetailTab; label: string; badge?: number; hidden?: boolean }[] = [
    { id: "overview", label: labels.overview },
    { id: "tasks", label: labels.tasks, badge: tasksCount },
    { id: "context", label: labels.context, hidden: !node.context },
  ];
  const visible = tabs.filter((x) => !x.hidden);
  const current = visible.some((x) => x.id === tab) ? tab : "overview";
  const ease: [number, number, number, number] = [0.22, 1, 0.36, 1];
  return (
    <motion.aside
      role="complementary"
      aria-label={`${labels.panel}: ${node.name}`}
      data-no-pan
      initial={reduced ? false : { opacity: 0, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 14 }}
      transition={{ duration: reduced ? 0 : 0.2, ease }}
      className={cn("absolute inset-y-2.5 right-2.5 z-20 flex w-[25.5rem] max-w-[calc(100%-1.25rem)] flex-col overflow-hidden rounded-xl border border-line-strong bg-surface shadow-overlay", className)}
    >
      <header className="flex items-start gap-3 px-3 pt-3">
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-sunken [&_svg]:size-[1.125rem]">{node.icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[0.875rem] font-medium leading-5 text-fg">{node.name}</h2>
          <p className="truncate text-[0.75rem] leading-4 text-muted">{[node.model, node.role].filter(Boolean).join(" · ")}</p>
        </div>
        <StatusPill s={node.status} label={statusLabels[node.status]} />
        <button type="button" aria-label={labels.closePanel} onClick={onClose} className="inline-flex size-6 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
          <X className="size-4" />
        </button>
      </header>
      <div role="tablist" aria-label={node.name} className="flex gap-1 border-b border-line px-3 pb-2 pt-3">
        {visible.map((x) => (
          <button key={x.id} role="tab" type="button" id={`${uid}-tab-${x.id}`} aria-selected={x.id === current} aria-controls={`${uid}-panel`} onClick={() => onTabChange(x.id)} className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.875rem] hover:text-fg", x.id === current ? "bg-raised text-fg" : "text-muted")}>
            {x.label}
            {x.badge !== undefined && <span className="text-[0.75rem] text-muted">{x.badge}</span>}
          </button>
        ))}
      </div>
      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${current}`} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto px-3 py-3.5">
        <motion.div key={`${node.id}-${current}`} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.16 }}>
          {current === "overview" && <Overview {...props} />}
          {current === "tasks" && <Tasks {...props} />}
          {current === "context" && <ContextView {...props} />}
        </motion.div>
      </div>
    </motion.aside>
  );
}
