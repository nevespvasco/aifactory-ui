/**
 * Screen: an agent's tools as a graph plus a live tool-call table.
 * Reuses: _shared/agent-app (AgentApp, StatusTag), @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Check, ChevronDown, ChevronsUpDown, Clock, Hand, Plus, X, Zap, AlertTriangle, PanelRight, Gauge } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";
import { AgentApp, type AgentNavGroup } from "../_shared/agent-app";
import type { ScreenShell } from "../_layouts";

export interface ToolNode {
  id: string;
  name: string;
  icon: ReactNode;
  /** "4 calls". */
  calls: string;
  /** "5.9s" / "Ask first" / undefined. */
  detail?: ReactNode;
  /** Muted / dashed node (no calls yet). */
  idle?: boolean;
  /** Small marker top-right: "ask" (hand) or "off". */
  marker?: "ask" | "off";
}
export interface ToolCallRow {
  id: string;
  time: string;
  tool: string;
  icon: ReactNode;
  input: string;
  status: "done" | "needs" | "failed";
  statusLabel: string;
  duration: string;
  tokens: string;
  run: string;
}
/** Fixed text of the screen (accessible names, empty state); English by default. */
export interface AgentToolCallsLabels {
  /** Accessible name of the call log section. */
  toolCalls: string;
  /** Shown in the table when no call matches the tab. */
  noCalls: string;
}
const defaultLabels: AgentToolCallsLabels = { toolCalls: "Tool calls", noCalls: "No tool calls" };

export interface AgentToolCallsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Translated fixed text. */
  labels?: Partial<AgentToolCallsLabels>;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  agent: { name: string; live: string; model: string; modelIcon: ReactNode; icon: ReactNode; status: string };
  range: string;
  connectTool: string;
  pauseAgent: string;
  /** First row (4) and second row (3) of tools. */
  toolsTop: ToolNode[];
  toolsBottom: ToolNode[];
  tabs: { id: string; label: string; count?: number }[];
  stats: { icon: ReactNode; value: string; suffix?: string }[];
  columns: string[];
  calls: ToolCallRow[];
  /** Selected tab id (controlled). The "failed" tab filters the log to failed calls. */
  tab?: string;
  /** Initial tab when uncontrolled; the first tab by default. */
  defaultTab?: string;
  /** Called with the tab id when the tab changes. */
  onTabChange?: (id: string) => void;
  /** Called by the "Connect tool" button. */
  onConnectTool?: () => void;
  /** Called by the "Pause agent" button. */
  onPauseAgent?: () => void;
}

const W = 185;
/** Width the tool graph is designed for; narrower parents shrink it with `useFitScale`. */
const GRAPH_W = 1200;
const ROW_TOP = [256, 341];
const LEFTS = [223, 421, 618, 816];

function Node({ n, left, top }: { n: ToolNode; left: number; top: number }) {
  return (
    <div
      className={cn("absolute flex flex-col justify-center rounded-xl border px-3.5", n.idle ? "border-line bg-[#161618] text-muted" : "border-line-strong bg-surface")}
      style={{ left, top, width: W, height: 66 }}
    >
      <div className="flex items-center gap-2 text-[0.875rem] font-medium text-fg [&_svg]:size-4">{n.icon}{n.name}</div>
      <div className="mt-0.5 flex items-center gap-2 text-[0.78125rem] text-muted">{n.calls}{n.detail && <span className="flex items-center gap-1"><Clock className="size-3" />{n.detail}</span>}</div>
      {n.marker && (
        <span className="absolute -right-1.5 -top-1.5 inline-flex size-4 items-center justify-center rounded-full border border-line-strong bg-sunken text-muted [&_svg]:size-2.5">
          {n.marker === "ask" ? <Hand /> : <X />}
        </span>
      )}
    </div>
  );
}

const statusStyle = { done: "bg-success-bg text-success", needs: "bg-warning-bg text-warning", failed: "bg-danger-bg text-danger" } as const;

/** Tool graph + call log. */
export function AgentToolCallsScreen({
  shell, labels, workspace, nav, activeNav, agent, range, connectTool, pauseAgent, toolsTop, toolsBottom, tabs, stats, columns, calls,
  tab: tabProp, defaultTab, onTabChange, onConnectTool, onPauseAgent, ...rest
}: AgentToolCallsScreenProps) {
  const t = { ...defaultLabels, ...labels };
  const [tab, setTab] = useControllableState({ value: tabProp, defaultValue: defaultTab ?? tabs[0]?.id ?? "", onChange: onTabChange });
  const rows = tab === "failed" ? calls.filter((c) => c.status === "failed") : calls;
  const fit = useFitScale<HTMLDivElement>(GRAPH_W);
  const opsLeft = 614 - 158;
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      header={
        <>
          <span className="flex h-7 items-center gap-2 rounded-md px-1.5 text-[0.875rem] font-medium text-fg hover:bg-white/[0.04] @max-[32rem]/main:gap-1 @max-[32rem]/main:whitespace-nowrap @max-[32rem]/main:px-1">
            {agent.name}<span className="rounded-[0.25rem] bg-raised px-1 text-[0.625rem] font-medium tracking-wide text-muted">{agent.live}</span><ChevronDown className="size-3 text-[#909096]" />
          </span>
          <span className="text-muted @max-[24rem]/main:hidden">/</span>
          <span className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[0.875rem] text-fg @max-[32rem]/main:whitespace-nowrap @max-[32rem]/main:px-1 @max-[24rem]/main:hidden">{range}<ChevronDown className="size-3 text-[#909096]" /></span>
        </>
      }
      headerActions={
        <>
          <Button size="sm" variant="secondary" className="@max-[32rem]/main:text-[0px]" leadingIcon={<Plus />} onClick={onConnectTool}>{connectTool}</Button>
          <Button size="sm" variant="secondary" className="@max-[32rem]/main:text-[0px]" leadingIcon={<PanelRight />} onClick={onPauseAgent}>{pauseAgent}</Button>
        </>
      }
      contentClassName="overflow-hidden"
    >
      <div className="flex h-full flex-col @max-[48rem]/main:overflow-y-auto">
        <div ref={fit.ref} className="relative -mt-4 min-h-0 flex-1 @max-[48rem]/main:h-[26rem] @max-[48rem]/main:flex-none" style={fit.style}>
          <svg className="pointer-events-none absolute inset-0 size-full" fill="none" aria-hidden>
            <g stroke="#3a6fb0" strokeWidth="1.5">
              <path d="M614 214 V 340" />
              <path d={`M315 256 V 244 Q315 238 321 238 H 902 Q908 238 908 244 V256`} />
              <path d={`M513 256 V 238 M710 256 V 238`} />
              <path d={`M315 341 V 330 Q315 324 321 324 H 705 Q711 324 711 330 V341`} />
              <path d={`M513 341 V 324`} />
            </g>
            <circle cx="614" cy="214" r="4" fill="#161618" stroke="#3a6fb0" strokeWidth="1.5" />
          </svg>
          <div className="absolute flex h-[4.1875rem] items-center gap-3 rounded-xl border border-line-strong bg-surface px-4" style={{ left: opsLeft, top: 147, width: 316 }}>
            <span className="text-muted [&_svg]:size-5">{agent.icon}</span>
            <div className="min-w-0 flex-1"><div className="text-[0.9375rem] font-medium leading-5 text-fg">{agent.name}</div><div className="flex items-center gap-1.5 text-[0.8125rem] text-muted [&_svg]:size-3.5">{agent.modelIcon}{agent.model}</div></div>
            <span className="inline-flex h-6 items-center gap-1 rounded-md bg-warning-bg px-2 text-[0.78125rem] text-warning"><AlertTriangle className="size-3" />{agent.status}</span>
          </div>
          {toolsTop.map((n, i) => <Node key={n.id} n={n} left={LEFTS[i]!} top={ROW_TOP[0]!} />)}
          {toolsBottom.map((n, i) => <Node key={n.id} n={n} left={LEFTS[i]!} top={ROW_TOP[1]!} />)}
        </div>

        <section className="h-[21.1875rem] shrink-0 overflow-hidden border-t border-line bg-[#141416] @max-[48rem]/main:h-auto" aria-label={t.toolCalls}>
          <div className="flex h-11 items-center justify-between px-3 @max-[48rem]/main:h-auto @max-[48rem]/main:flex-wrap @max-[48rem]/main:gap-x-4 @max-[48rem]/main:py-1">
            <div role="tablist" className="flex items-center gap-1">
              {tabs.map((x) => (
                <button key={x.id} role="tab" type="button" aria-selected={tab === x.id} onClick={() => setTab(x.id)}
                  className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.875rem]", tab === x.id ? "bg-raised text-fg" : "text-muted hover:bg-white/[0.04] hover:text-fg")}>
                  {x.label}{x.count !== undefined && <span className="rounded-[0.25rem] bg-danger-bg px-1 text-[0.6875rem] text-danger">{x.count}</span>}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-4 text-[0.8125rem] text-muted [&_svg]:size-3.5 @max-[48rem]/main:flex-wrap @max-[48rem]/main:gap-x-3">
              {stats.map((s, i) => <span key={i} className="flex items-center gap-1.5">{s.icon}<span className="text-fg">{s.value}</span>{s.suffix}</span>)}
              <ChevronsUpDown className="size-3.5 text-[#909096]" />
            </div>
          </div>
          <table className="w-full table-fixed border-collapse text-left text-[0.8125rem] @max-[48rem]/main:block">
            <colgroup><col style={{ width: 100 }} /><col style={{ width: 150 }} /><col /><col style={{ width: 130 }} /><col style={{ width: 90 }} /><col style={{ width: 90 }} /><col style={{ width: 110 }} /></colgroup>
            <thead className="@max-[48rem]/main:hidden">
              <tr className="h-8 border-y border-line text-[0.6875rem] uppercase tracking-wider text-[#909096] light:text-[#68686e]">
                {columns.map((c, i) => <th key={c} className={cn("px-2 font-normal", i === 0 && "pl-4", (i === 4 || i === 5) && "text-right")}>{c}</th>)}
              </tr>
            </thead>
            <tbody className="@max-[48rem]/main:block">
              {rows.map((r) => (
                <tr key={r.id} className="h-9 text-fg hover:bg-white/[0.03] @max-[48rem]/main:flex @max-[48rem]/main:h-auto @max-[48rem]/main:flex-wrap @max-[48rem]/main:items-center @max-[48rem]/main:gap-x-4 @max-[48rem]/main:gap-y-1 @max-[48rem]/main:border-t @max-[48rem]/main:border-line/60 @max-[48rem]/main:px-4 @max-[48rem]/main:py-2">
                  <td className="pl-4 pr-2 tabular-nums text-muted @max-[48rem]/main:p-0">{r.time}</td>
                  <td className="px-2 @max-[48rem]/main:p-0"><span className="flex items-center gap-2 [&_svg]:size-4">{r.icon}{r.tool}</span></td>
                  <td className="truncate px-2 font-mono text-[0.75rem] text-muted @max-[48rem]/main:order-last @max-[48rem]/main:basis-full @max-[48rem]/main:p-0">{r.input}</td>
                  <td className="px-2 @max-[48rem]/main:p-0"><span className={cn("inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[0.75rem]", statusStyle[r.status])}>{r.status === "done" && <Check className="size-3" />}{r.status === "needs" && <Hand className="size-3" />}{r.status === "failed" && <X className="size-3" />}{r.statusLabel}</span></td>
                  <td data-label={columns[4]} className="px-2 text-right tabular-nums @max-[48rem]/main:p-0 @max-[48rem]/main:before:mr-1.5 @max-[48rem]/main:before:text-[0.6875rem] @max-[48rem]/main:before:uppercase @max-[48rem]/main:before:tracking-wider @max-[48rem]/main:before:text-[#909096] @max-[48rem]/main:before:content-[attr(data-label)]">{r.duration}</td>
                  <td data-label={columns[5]} className="px-2 text-right tabular-nums @max-[48rem]/main:p-0 @max-[48rem]/main:before:mr-1.5 @max-[48rem]/main:before:text-[0.6875rem] @max-[48rem]/main:before:uppercase @max-[48rem]/main:before:tracking-wider @max-[48rem]/main:before:text-[#909096] @max-[48rem]/main:before:content-[attr(data-label)]">{r.tokens}</td>
                  <td data-label={columns[6]} className="px-2 pl-4 font-mono text-[0.75rem] text-muted @max-[48rem]/main:p-0 @max-[48rem]/main:before:mr-1.5 @max-[48rem]/main:before:text-[0.6875rem] @max-[48rem]/main:before:uppercase @max-[48rem]/main:before:tracking-wider @max-[48rem]/main:before:text-[#909096] @max-[48rem]/main:before:content-[attr(data-label)]">{r.run}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr className="h-9 @max-[48rem]/main:flex @max-[48rem]/main:items-center">
                  <td colSpan={columns.length || 7} className="px-4 text-muted">{t.noCalls}</td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      </div>
    </AgentApp>
  );
}
void Zap; void Gauge;
