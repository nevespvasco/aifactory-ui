/**
 * Screen: prompt explorer (Northwind > Conversations). Gradient hero with a prompt composer (search / link buttons,
 * Bulk analysis switch, Analyse) and two keyword tables: popular keywords (delta + volume) and trending keywords
 * (sparkline + delta + volume) with a chart/table toggle.
 * Reuses: screens/_shared/{product-app,product-charts}, @/components/switch, @/components/button, lucide-react.
 */
import type { HTMLAttributes } from "react";
import { ArrowDown, ArrowUp, ChartLine, ChartNoAxesCombined, Link2, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { Sparkline } from "../_shared/product-charts";
import type { ScreenShell } from "../_layouts";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface KeywordRow {
  id: string;
  keyword: string;
  /** Change text ("2.1k"). */
  change: string;
  /** Change direction. */
  direction: "up" | "down";
  volume: string;
  /** Sparkline values (trending list only). */
  trend?: number[];
}
export type PromptExplorerView = "chart" | "table";

/** Fixed words of the prompt explorer screen (aria-labels); English by default. */
export interface PromptExplorerLabels {
  /** Accessible name of the search button in the composer. */
  search: string;
  /** Accessible name of the attach-link button in the composer. */
  attachLink: string;
  /** Accessible name of the chart / table toggle group. */
  view: string;
  /** Accessible name of the chart view button. */
  chartView: string;
  /** Accessible name of the table view button. */
  tableView: string;
  /** Accessible name of the upward change arrow. */
  up: string;
  /** Accessible name of the downward change arrow. */
  down: string;
}
export const defaultPromptExplorerLabels: PromptExplorerLabels = {
  search: "Search",
  attachLink: "Attach link",
  view: "View",
  chartView: "Chart view",
  tableView: "Table view",
  up: "Up",
  down: "Down",
};

export interface PromptExplorerScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title" | "placeholder"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translations, `fluid`. */
  shell?: ScreenShell;
  /** Translated fixed words (aria-labels). */
  labels?: Partial<PromptExplorerLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  title: string;
  placeholder: string;
  bulkLabel: string;
  analyse: string;
  popular: { title: string; rows: KeywordRow[] };
  trending: { title: string; rows: KeywordRow[] };
  /** Called with the prompt text and the bulk-analysis switch when Analyse is pressed. */
  onAnalyse?: (prompt: string, bulk: boolean) => void;
  /** Controlled prompt text. */
  prompt?: string;
  /** Initial prompt text when uncontrolled. */
  defaultPrompt?: string;
  /** Called when the prompt text changes. */
  onPromptChange?: (prompt: string) => void;
  /** Controlled bulk-analysis switch. */
  bulk?: boolean;
  /** Initial bulk-analysis switch when uncontrolled. */
  defaultBulk?: boolean;
  /** Called when the bulk-analysis switch changes. */
  onBulkChange?: (bulk: boolean) => void;
  /** Controlled chart / table view of the trending list. */
  view?: PromptExplorerView;
  /** Initial view when uncontrolled; "chart" by default. */
  defaultView?: PromptExplorerView;
  /** Called when the view changes. */
  onViewChange?: (view: PromptExplorerView) => void;
  /** Called with the prompt text when the composer's search button is pressed. */
  onWebSearch?: (prompt: string) => void;
  /** Called with the prompt text when the composer's attach-link button is pressed. */
  onAttachLink?: (prompt: string) => void;
}

function Change({ r, labels }: { r: KeywordRow; labels: PromptExplorerLabels }) {
  const Arrow = r.direction === "up" ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex w-[3.625rem] items-center gap-1 tabular-nums", r.direction === "up" ? "text-success" : "text-danger")}>
      <Arrow className="size-3.5 stroke-[1.75]" aria-label={r.direction === "up" ? labels.up : labels.down} />
      {r.change}
    </span>
  );
}

/** Prompt explorer screen. */
export function PromptExplorerScreen({
  shell, labels, workspace, nav, active, footer, title, placeholder, bulkLabel, analyse, popular, trending, onAnalyse,
  prompt, defaultPrompt = "", onPromptChange, bulk: bulkProp, defaultBulk = false, onBulkChange, view: viewProp, defaultView = "chart", onViewChange,
  onWebSearch, onAttachLink, ...rest
}: PromptExplorerScreenProps) {
  const p = { title, placeholder, bulkLabel, analyse, popular, trending, onAnalyse };
  const t = { ...defaultPromptExplorerLabels, ...labels };
  const [text, setText] = useControllableState({ value: prompt, defaultValue: defaultPrompt, onChange: onPromptChange });
  const [bulk, setBulk] = useControllableState({ value: bulkProp, defaultValue: defaultBulk, onChange: onBulkChange });
  const [view, setView] = useControllableState<PromptExplorerView>({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
  return (
    <ProductApp {...rest} shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName="overflow-hidden">
      <div className="h-full px-[0.875rem] pt-[0.875rem] @max-[40rem]/main:overflow-y-auto">
        <section
          className="relative flex h-[23.0625rem] flex-col items-center overflow-hidden rounded-t-xl pt-[4.6875rem]"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,20,22,0) 60%, #141416 100%), radial-gradient(ellipse 42% 75% at 0% 38%, rgba(62,98,178,.9), transparent 70%), radial-gradient(ellipse 40% 75% at 100% 35%, rgba(52,80,148,.8), transparent 70%), linear-gradient(180deg, #202850 0%, #181b2c 100%)",
          }}
        >
          <h1 className="w-full max-w-[21.25rem] text-center text-[1.75rem] font-normal leading-[2.4375rem] tracking-[-0.005em] text-fg">{p.title}</h1>
          <div className="mt-[1.8125rem] flex h-[6.9375rem] w-full max-w-[39.6875rem] flex-col justify-between rounded-xl @max-[30rem]/main:h-auto @max-[30rem]/main:gap-3 border border-line bg-surface p-3.5 shadow-card">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={p.placeholder}
              aria-label={p.placeholder}
              rows={1}
              className="w-full resize-none bg-transparent px-1 text-[0.9375rem] leading-6 text-fg outline-none placeholder:text-[#909096]"
            />
            <div className="flex items-center justify-between @max-[30rem]/main:flex-wrap @max-[30rem]/main:gap-y-2">
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label={t.search} onClick={() => onWebSearch?.(text)} className="inline-flex size-[1.8125rem] items-center justify-center rounded-lg bg-raised text-fg-soft hover:text-fg">
                  <Search className="size-4 stroke-[1.5]" />
                </button>
                <button type="button" aria-label={t.attachLink} onClick={() => onAttachLink?.(text)} className="inline-flex size-[1.8125rem] items-center justify-center rounded-lg text-[#909096] light:text-[#68686e] hover:text-fg">
                  <Link2 className="size-4 stroke-[1.5]" />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-[0.875rem] text-fg-soft">
                  <Switch checked={bulk} onCheckedChange={setBulk} aria-label={p.bulkLabel} />
                  {p.bulkLabel}
                </label>
                <Button variant="primary" size="sm" className="h-[1.8125rem]" onClick={() => p.onAnalyse?.(text, bulk)}>
                  {p.analyse}
                </Button>
              </div>
            </div>
          </div>
        </section>
        <div className="mt-[2.0625rem] grid h-[24.5rem] grid-cols-2 rounded-xl bg-surface @max-[40rem]/main:h-auto @max-[40rem]/main:grid-cols-1">
          <section className="border-r border-line @max-[40rem]/main:border-b @max-[40rem]/main:border-r-0">
            <h2 className="px-[1.3125rem] pt-[1.375rem] text-[1rem] font-medium leading-6 text-fg">{p.popular.title}</h2>
            <ul className="mt-[0.4375rem] px-[0.625rem]">
              {p.popular.rows.map((r) => (
                <li key={r.id} className="flex h-[2.9375rem] items-center border-b border-line px-[0.75rem] text-[0.875rem] last:border-0">
                  <span className="flex-1 text-fg">{r.keyword}</span>
                  <Change r={r} labels={t} />
                  <span className="ml-5 w-[3.25rem] text-right tabular-nums text-fg-soft">{r.volume}</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <div className="flex items-start justify-between px-[1.3125rem] pt-[1.125rem]">
              <h2 className="pt-1 text-[1rem] font-medium leading-6 text-fg">{p.trending.title}</h2>
              <div role="group" aria-label={t.view} className="flex gap-1.5">
                {(["chart", "table"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    aria-label={v === "chart" ? t.chartView : t.tableView}
                    onClick={() => setView(v)}
                    className={cn("inline-flex size-[2.125rem] items-center justify-center rounded-lg transition-colors", view === v ? "bg-[#262826] text-success" : "text-[#909096] light:text-[#68686e] hover:text-fg")}
                  >
                    {v === "chart" ? <ChartLine className="size-4" /> : <ChartNoAxesCombined className="size-4" />}
                  </button>
                ))}
              </div>
            </div>
            <ul className="mt-[1px] px-[0.625rem]">
              {p.trending.rows.map((r) => (
                <li key={r.id} className="flex h-[2.9375rem] items-center border-b border-line px-[0.75rem] text-[0.875rem] last:border-0">
                  <span className="flex-1 text-fg">{r.keyword}</span>
                  {r.trend && <Sparkline values={r.trend} color="#7d7d82" width={52} height={22} className="mr-[2.4375rem]" />}
                  <Change r={r} labels={t} />
                  <span className="ml-5 w-[3.25rem] text-right tabular-nums text-fg-soft">{r.volume}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </ProductApp>
  );
}
