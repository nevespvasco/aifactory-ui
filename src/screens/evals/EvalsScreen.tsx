/**
 * Screen: prompt evals (Acme > Evals > Support reply prompt). KPI tiles with deltas, pass-rate-by-version line chart,
 * a word-level prompt diff with Accept/Reject, and a filterable test-case table with score tags.
 * Reuses: screens/_shared/{product-app,product-charts,product-bits}, @/components/button, lucide-react.
 */
import type { HTMLAttributes } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Cog, Play, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { ScreenBreadcrumb, type ScreenCrumb, type ScreenShell } from "../_layouts";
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
/** A button of the screen: optional text override, click handler and disabled state. */
export interface EvalsAction {
  /** Replaces the text from the screen's props or labels. */
  label?: string;
  /** Called when the button is pressed. */
  onClick?: () => void;
  /** Disables the button. */
  disabled?: boolean;
}
/** Fixed words of the screen. */
export interface EvalsLabels {
  /** Accessible name of the breadcrumb. */
  breadcrumb: string;
  /** Accessible name of the previous-change button. */
  previousChange: string;
  /** Accessible name of the next-change button. */
  nextChange: string;
  /** Accessible name of the case filter tabs. */
  filter: string;
  /** Accessible name of the cases table. */
  cases: string;
  /** Status words of the score tags. */
  status: Record<CaseStatus, string>;
  /** Shown in the table when no case matches the filter. */
  noCases: string;
}
const defaultLabels: EvalsLabels = {
  breadcrumb: "Breadcrumb",
  previousChange: "Previous change",
  nextChange: "Next change",
  filter: "Filter",
  cases: "Cases",
  status: { pass: "Pass", partial: "Partial", fail: "Fail" },
  noCases: "No test cases",
};

export interface EvalsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes for the scrolling content area (added to `overflow-hidden`). */
  contentClassName?: string;
  /** Fixed words (aria-labels, status words, empty state). */
  labels?: Partial<Omit<EvalsLabels, "status">> & { status?: Partial<EvalsLabels["status"]> };
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  /** Breadcrumb trail, last item is the current page; plain strings are used as id and label. */
  crumbs: readonly (string | ScreenCrumb)[];
  /** Called with the crumb id and the crumb when a crumb before the last is pressed. Without it they stay plain text. */
  onCrumbSelect?: (id: string, crumb: ScreenCrumb) => void;
  version: { name: string; tag: string };
  /** Called with the version when the version chip is pressed. */
  onVersionClick?: (version: { name: string; tag: string }) => void;
  model: string;
  lastRun: string;
  runLabel: string;
  /** Header and diff buttons: `run` (text from `runLabel`), `reject` / `accept` (text from `diff`). */
  actions?: { run?: EvalsAction; reject?: EvalsAction; accept?: EvalsAction };
  /** Called with `"previous"` or `"next"` when a diff arrow is pressed. */
  onDiffNavigate?: (direction: "previous" | "next") => void;
  /** Controlled case filter id. */
  filter?: "all" | CaseStatus;
  /** Initial case filter id when uncontrolled; the first filter by default. */
  defaultFilter?: "all" | CaseStatus;
  /** Called with the filter id when another filter is chosen. */
  onFilterChange?: (id: "all" | CaseStatus) => void;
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

/** Prompt evals screen. */
export function EvalsScreen({
  shell,
  labels,
  workspace,
  nav,
  active,
  footer,
  crumbs,
  onCrumbSelect,
  version,
  onVersionClick,
  model,
  lastRun,
  runLabel,
  actions,
  onDiffNavigate,
  filter: selectedFilter,
  defaultFilter,
  onFilterChange,
  kpis,
  chart,
  diff,
  cases,
  contentClassName,
  ...rest
}: EvalsScreenProps) {
  const t = { ...defaultLabels, ...labels, status: { ...defaultLabels.status, ...labels?.status } };
  const [filter, setFilter] = useControllableState<"all" | CaseStatus>({
    value: selectedFilter,
    defaultValue: defaultFilter ?? cases.filters[0]?.id ?? "all",
    onChange: onFilterChange,
  });
  const rows = cases.rows.filter((r) => filter === "all" || r.status === filter);
  return (
    <ProductApp shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName={cn("overflow-hidden", contentClassName)} {...rest}>
      <div className="flex h-full flex-col px-[1.0625rem] @max-[76rem]/main:overflow-y-auto @max-[76rem]/main:pb-4">
        <header className="flex h-[4rem] shrink-0 justify-between pl-[0.5rem] pt-3 items-start @max-[48rem]/main:h-auto @max-[48rem]/main:flex-wrap @max-[48rem]/main:gap-y-2 @max-[48rem]/main:pb-3">
          <div className="flex items-center gap-2 text-[0.875rem] text-muted @max-[48rem]/main:flex-wrap">
            <ScreenBreadcrumb items={crumbs} onSelect={onCrumbSelect} label={t.breadcrumb} inline />
            <button type="button" onClick={() => onVersionClick?.(version)} className="ml-1 inline-flex h-7 items-center gap-1.5 rounded-lg bg-surface px-2.5 text-[0.875rem] text-fg hover:bg-raised">
              <span className="font-medium">{version.name}</span>
              <span className="text-muted">{version.tag}</span>
              <ChevronDown className="size-3.5 text-muted" />
            </button>
            <span className="inline-flex h-7 items-center gap-2 rounded-lg bg-surface px-2.5 font-mono text-[0.8125rem] text-fg-soft">
              <Cog className="size-3.5 text-muted" />
              {model}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[0.875rem] text-muted">{lastRun}</span>
            <Button variant="primary" size="sm" className="h-7" leadingIcon={<Play className="!size-3.5" />} onClick={actions?.run?.onClick} disabled={actions?.run?.disabled}>
              {actions?.run?.label ?? runLabel}
            </Button>
          </div>
        </header>
        <div className="grid grid-cols-4 gap-3 @max-[56rem]/main:grid-cols-2 @max-[30rem]/main:grid-cols-1">
          {kpis.map((k) => (
            <div key={k.id} className="flex h-[5.75rem] flex-col rounded-xl bg-surface px-[1.125rem] pt-[0.9375rem] @max-[56rem]/main:h-auto @max-[56rem]/main:pb-3">
              <div className="text-[0.875rem] text-fg-soft">{k.label}</div>
              <div className="mt-2.5 flex items-baseline justify-between @max-[56rem]/main:flex-wrap @max-[56rem]/main:gap-x-2">
                <span className="text-[1.34375rem] font-medium leading-9 text-fg">
                  {k.value}
                  {k.unit && <span className="text-[0.9375rem] font-normal text-[#909096] light:text-[#68686e]">{k.unit}</span>}
                </span>
                <span className="text-[0.8125rem] text-muted">
                  <span className={k.tone === "success" ? "text-success" : "text-danger"}>{k.delta}</span> {k.vs}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 grid h-[20.25rem] shrink-0 grid-cols-[757px_1fr] gap-3 @max-[76rem]/main:h-auto @max-[76rem]/main:grid-cols-1">
          <section className="flex flex-col rounded-xl bg-surface">
            <div className="flex-1 px-[1.125rem] pt-[1.125rem]">
              <div className="text-[0.875rem] text-fg-soft">{chart.title}</div>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-[1.34375rem] font-medium leading-9 text-fg">{chart.value}</span>
                <DeltaBadge className="mt-1">{chart.delta}</DeltaBadge>
              </div>
              <LineChart
                className="mt-[1.125rem]"
                series={[{ id: "pass", color: "#4aa8ff", values: chart.values }]}
                yMax={100}
                yTicks={[{ value: 100, label: "100%" }, { value: 50, label: "50%" }, { value: 0, label: "0%" }]}
                xLabels={chart.xLabels}
                height={148}
                gutter={44}
                inset={6}
                aria-label={chart.title}
              />
            </div>
            <div className="border-t border-line px-[1.125rem] py-[0.6875rem] text-[0.875rem] text-muted">{chart.footer}</div>
          </section>
          <section className="flex flex-col rounded-xl bg-surface px-[1.0625rem] pt-[1.0625rem]">
            <div className="flex items-center gap-2.5 pl-[0.625rem] text-[0.875rem] text-muted">
              <Sparkles className="size-3.5 shrink-0 text-accent" />
              <span className="truncate">{diff.title}</span>
            </div>
            <p className="mt-2.5 flex-1 text-[0.85rem] leading-[1.375rem] text-fg">
              {diff.segments.map((s, i) =>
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
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-[0.3125rem] bg-raised px-1 text-[0.8125rem] text-fg">{diff.count}</span>
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label={t.previousChange} onClick={() => onDiffNavigate?.("previous")} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
                  <ChevronLeft className="size-4" />
                </button>
                <button type="button" aria-label={t.nextChange} onClick={() => onDiffNavigate?.("next")} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
                  <ChevronRight className="size-4" />
                </button>
                <Button variant="ghost" size="sm" className="h-8 text-fg" onClick={actions?.reject?.onClick} disabled={actions?.reject?.disabled}>
                  {actions?.reject?.label ?? diff.reject}
                </Button>
                <Button variant="primary" size="sm" className="h-8" onClick={actions?.accept?.onClick} disabled={actions?.accept?.disabled}>
                  {actions?.accept?.label ?? diff.accept}
                </Button>
              </div>
            </div>
          </section>
        </div>
        <div className="mt-[2.5625rem] flex h-8 shrink-0 items-center justify-between pl-[0.1875rem] @max-[48rem]/main:mt-6 @max-[48rem]/main:h-auto @max-[48rem]/main:flex-wrap @max-[48rem]/main:gap-y-2">
          <div className="flex items-baseline gap-2">
            <span className="text-[0.96875rem] text-fg">{cases.title}</span>
            <span className="text-[0.96875rem] text-[#909096] light:text-[#68686e]">{cases.total}</span>
          </div>
          <div role="tablist" aria-label={t.filter} className="flex items-center gap-1 @max-[48rem]/main:flex-wrap">
            {cases.filters.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={f.id === filter}
                onClick={() => setFilter(f.id)}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[0.875rem] transition-colors", f.id === filter ? "bg-raised text-fg" : "bg-surface text-muted hover:text-fg")}
              >
                {f.label}
                {f.count !== undefined && <span className="text-[0.75rem] text-[#909096] light:text-[#68686e]">{f.count}</span>}
              </button>
            ))}
          </div>
        </div>
        <div role="table" aria-label={t.cases} className="mt-2.5 min-h-0 flex-1 overflow-hidden rounded-xl bg-surface @max-[76rem]/main:flex-none @max-[76rem]/main:overflow-x-auto">
          <div className="grid h-[2.625rem] grid-cols-[351px_263px_369px_1fr_auto] items-center pl-[1.125rem] pr-[1.125rem] text-[0.875rem] text-fg-soft @max-[76rem]/main:min-w-[74rem]" role="row">
            <span role="columnheader">{cases.headers[0]}</span>
            <span role="columnheader">{cases.headers[1]}</span>
            <span role="columnheader">{cases.headers[2]}</span>
            <span role="columnheader">{cases.headers[3]}</span>
            <span role="columnheader" className="w-[3.5rem] text-right">{cases.headers[4]}</span>
          </div>
          {rows.map((r) => (
            <div key={r.id} role="row" className="grid h-[3.1875rem] grid-cols-[351px_263px_369px_1fr_auto] items-center border-t border-line pl-[1.125rem] pr-[1.125rem] text-[0.875rem] hover:bg-white/[0.02] @max-[76rem]/main:min-w-[74rem]">
              <span role="cell" className="flex min-w-0 items-center gap-2 pr-3">
                <span className="shrink-0 font-mono text-[0.75rem] text-[#909096] light:text-[#68686e]">{r.id}</span>
                <span className="truncate text-fg">{r.input}</span>
              </span>
              <span role="cell" className="truncate pr-4 text-muted">{r.expected}</span>
              <span role="cell" className="truncate pr-4 text-fg-soft">{r.output}</span>
              <span role="cell">
                <span className={cn("inline-flex h-[1.375rem] items-center gap-1.5 rounded-[0.3125rem] px-1.5 text-[0.8125rem]", statusTone[r.status])}>
                  <span className="size-1.5 rounded-full bg-current" />
                  {t.status[r.status]} <span className="tabular-nums">{r.score}</span>
                </span>
              </span>
              <span role="cell" className="w-[3.5rem] text-right tabular-nums text-fg-soft">{r.latency}</span>
            </div>
          ))}
          {rows.length === 0 && (
            <div role="row" className="flex h-[3.1875rem] items-center justify-center border-t border-line text-[0.875rem] text-muted">
              <span role="cell">{t.noCases}</span>
            </div>
          )}
        </div>
      </div>
    </ProductApp>
  );
}
