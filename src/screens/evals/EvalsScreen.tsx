/**
 * Screen: prompt evals (Acme > Evals > Support reply prompt). KPI tiles with deltas, pass-rate-by-version line chart,
 * a word-level prompt diff with Accept/Reject, and a filterable test-case table with score tags.
 * Reuses: screens/_shared/{product-app,product-charts,product-bits}, @/components/button, lucide-react.
 */
import { useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Cog, Play, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { DeltaBadge, LineChart } from "../_shared/product-charts";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface EvalKpi {
  id: string;
  label: string;
  value: string;
  /** Unit rendered small after the value ("/5", "s"). */
  unit?: string;
  delta: string;
  /** Muted tail of the delta ("vs v11"). */
  vs: string;
  tone: "success" | "danger";
}
export interface PromptDiffSegment {
  kind: "keep" | "add" | "del";
  text: string;
}
export type CaseStatus = "pass" | "partial" | "fail";
export interface EvalCase {
  id: string;
  input: string;
  expected: string;
  output: string;
  status: CaseStatus;
  score: string;
  latency: string;
}
export interface EvalsScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  crumbs: [string, string];
  version: { name: string; tag: string };
  model: string;
  lastRun: string;
  runLabel: string;
  kpis: EvalKpi[];
  chart: { title: string; value: string; delta: string; values: number[]; xLabels: string[]; footer: string };
  diff: { title: string; segments: PromptDiffSegment[]; count: number; reject: string; accept: string };
  cases: { title: string; total: number; filters: { id: "all" | CaseStatus; label: string; count?: number }[]; headers: [string, string, string, string, string]; rows: EvalCase[] };
}

const statusTone: Record<CaseStatus, string> = {
  pass: "bg-success-bg text-success",
  partial: "bg-warning-bg text-warning",
  fail: "bg-danger-bg text-danger",
};
const statusLabel: Record<CaseStatus, string> = { pass: "Pass", partial: "Partial", fail: "Fail" };

/** Prompt evals screen. */
export function EvalsScreen(p: EvalsScreenProps) {
  const [filter, setFilter] = useState<string>(p.cases.filters[0]?.id ?? "all");
  const rows = p.cases.rows.filter((r) => filter === "all" || r.status === filter);
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col px-[1.0625rem]">
        <header className="flex h-[4rem] shrink-0 justify-between pl-[0.5rem] pt-3 items-start">
          <div className="flex items-center gap-2 text-[0.875rem] text-muted">
            <span>{p.crumbs[0]}</span>
            <span className="text-faint">/</span>
            <span className="text-fg">{p.crumbs[1]}</span>
            <button type="button" className="ml-1 inline-flex h-7 items-center gap-1.5 rounded-lg bg-surface px-2.5 text-[0.875rem] text-fg hover:bg-raised">
              <span className="font-medium">{p.version.name}</span>
              <span className="text-muted">{p.version.tag}</span>
              <ChevronDown className="size-3.5 text-muted" />
            </button>
            <span className="inline-flex h-7 items-center gap-2 rounded-lg bg-surface px-2.5 font-mono text-[0.8125rem] text-fg-soft">
              <Cog className="size-3.5 text-muted" />
              {p.model}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[0.875rem] text-muted">{p.lastRun}</span>
            <Button variant="primary" size="sm" className="h-7" leadingIcon={<Play className="!size-3.5" />}>
              {p.runLabel}
            </Button>
          </div>
        </header>
        <div className="grid grid-cols-4 gap-3">
          {p.kpis.map((k) => (
            <div key={k.id} className="flex h-[5.75rem] flex-col rounded-xl bg-surface px-[1.125rem] pt-[0.9375rem]">
              <div className="text-[0.875rem] text-fg-soft">{k.label}</div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span className="text-[1.34375rem] font-medium leading-9 text-fg">
                  {k.value}
                  {k.unit && <span className="text-[0.9375rem] font-normal text-[#909096]">{k.unit}</span>}
                </span>
                <span className="text-[0.8125rem] text-muted">
                  <span className={k.tone === "success" ? "text-success" : "text-danger"}>{k.delta}</span> {k.vs}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 grid h-[20.25rem] shrink-0 grid-cols-[757px_1fr] gap-3">
          <section className="flex flex-col rounded-xl bg-surface">
            <div className="flex-1 px-[1.125rem] pt-[1.125rem]">
              <div className="text-[0.875rem] text-fg-soft">{p.chart.title}</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[1.34375rem] font-medium leading-9 text-fg">{p.chart.value}</span>
                <DeltaBadge className="mt-1">{p.chart.delta}</DeltaBadge>
              </div>
              <LineChart
                className="mt-[1.125rem]"
                series={[{ id: "pass", color: "#4aa8ff", values: p.chart.values }]}
                yMax={100}
                yTicks={[{ value: 100, label: "100%" }, { value: 50, label: "50%" }, { value: 0, label: "0%" }]}
                xLabels={p.chart.xLabels}
                height={148}
                gutter={44}
                inset={6}
                aria-label={p.chart.title}
              />
            </div>
            <div className="border-t border-line px-[1.125rem] py-[0.6875rem] text-[0.875rem] text-muted">{p.chart.footer}</div>
          </section>
          <section className="flex flex-col rounded-xl bg-surface px-[1.0625rem] pt-[1.0625rem]">
            <div className="flex items-center gap-2.5 pl-[0.625rem] text-[0.875rem] text-muted">
              <Sparkles className="size-3.5 shrink-0 text-accent" />
              <span className="truncate">{p.diff.title}</span>
            </div>
            <p className="mt-2.5 flex-1 text-[0.85rem] leading-[1.375rem] text-fg">
              {p.diff.segments.map((s, i) =>
                s.kind === "keep" ? (
                  <span key={i}>{s.text}</span>
                ) : (
                  <span
                    key={i}
                    className={cn(
                      "rounded-[0.1875rem] px-[0.125rem] [box-decoration-break:clone]",
                      s.kind === "add" ? "bg-success-bg/70" : "bg-danger-bg/60 text-danger line-through decoration-danger/70",
                    )}
                  >
                    {s.text}
                  </span>
                ),
              )}
            </p>
            <div className="flex items-center justify-between pb-3">
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-[0.3125rem] bg-raised px-1 text-[0.8125rem] text-fg">{p.diff.count}</span>
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Previous change" className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
                  <ChevronLeft className="size-4" />
                </button>
                <button type="button" aria-label="Next change" className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
                  <ChevronRight className="size-4" />
                </button>
                <Button variant="ghost" size="sm" className="h-8 text-fg">
                  {p.diff.reject}
                </Button>
                <Button variant="primary" size="sm" className="h-8">
                  {p.diff.accept}
                </Button>
              </div>
            </div>
          </section>
        </div>
        <div className="mt-[2.5625rem] flex h-8 shrink-0 items-center justify-between pl-[0.1875rem]">
          <div className="flex items-baseline gap-2">
            <span className="text-[0.96875rem] text-fg">{p.cases.title}</span>
            <span className="text-[0.96875rem] text-[#909096]">{p.cases.total}</span>
          </div>
          <div role="tablist" aria-label="Filter" className="flex items-center gap-1">
            {p.cases.filters.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={f.id === filter}
                onClick={() => setFilter(f.id)}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[0.875rem] transition-colors", f.id === filter ? "bg-raised text-fg" : "bg-surface text-muted hover:text-fg")}
              >
                {f.label}
                {f.count !== undefined && <span className="text-[0.75rem] text-[#909096]">{f.count}</span>}
              </button>
            ))}
          </div>
        </div>
        <div role="table" aria-label="Cases" className="mt-2.5 min-h-0 flex-1 overflow-hidden rounded-xl bg-surface">
          <div className="grid h-[2.625rem] grid-cols-[351px_263px_369px_1fr_auto] items-center pl-[1.125rem] pr-[1.125rem] text-[0.875rem] text-fg-soft" role="row">
            <span role="columnheader">{p.cases.headers[0]}</span>
            <span role="columnheader">{p.cases.headers[1]}</span>
            <span role="columnheader">{p.cases.headers[2]}</span>
            <span role="columnheader">{p.cases.headers[3]}</span>
            <span role="columnheader" className="w-[3.5rem] text-right">{p.cases.headers[4]}</span>
          </div>
          {rows.map((r) => (
            <div key={r.id} role="row" className="grid h-[3.1875rem] grid-cols-[351px_263px_369px_1fr_auto] items-center border-t border-line pl-[1.125rem] pr-[1.125rem] text-[0.875rem] hover:bg-white/[0.02]">
              <span role="cell" className="flex min-w-0 items-center gap-2 pr-3">
                <span className="shrink-0 font-mono text-[0.75rem] text-[#909096]">{r.id}</span>
                <span className="truncate text-fg">{r.input}</span>
              </span>
              <span role="cell" className="truncate pr-4 text-muted">{r.expected}</span>
              <span role="cell" className="truncate pr-4 text-fg-soft">{r.output}</span>
              <span role="cell">
                <span className={cn("inline-flex h-[1.375rem] items-center gap-1.5 rounded-[0.3125rem] px-1.5 text-[0.8125rem]", statusTone[r.status])}>
                  <span className="size-1.5 rounded-full bg-current" />
                  {statusLabel[r.status]} <span className="tabular-nums">{r.score}</span>
                </span>
              </span>
              <span role="cell" className="w-[3.5rem] text-right tabular-nums text-fg-soft">{r.latency}</span>
            </div>
          ))}
        </div>
      </div>
    </ProductApp>
  );
}
