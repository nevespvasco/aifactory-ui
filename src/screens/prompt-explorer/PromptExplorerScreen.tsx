/**
 * Screen: prompt explorer (Northwind > Conversations). Gradient hero with a prompt composer (search / link buttons,
 * Bulk analysis switch, Analyse) and two keyword tables: popular keywords (delta + volume) and trending keywords
 * (sparkline + delta + volume) with a chart/table toggle.
 * Reuses: screens/_shared/{product-app,product-charts}, @/components/switch, @/components/button, lucide-react.
 */
import { useState } from "react";
import { ArrowDown, ArrowUp, ChartLine, ChartNoAxesCombined, Link2, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { Sparkline } from "../_shared/product-charts";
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
export interface PromptExplorerScreenProps {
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
  onAnalyse?: (prompt: string, bulk: boolean) => void;
}

function Change({ r }: { r: KeywordRow }) {
  const Arrow = r.direction === "up" ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex w-[3.625rem] items-center gap-1 tabular-nums", r.direction === "up" ? "text-success" : "text-danger")}>
      <Arrow className="size-3.5 stroke-[1.75]" aria-label={r.direction === "up" ? "Up" : "Down"} />
      {r.change}
    </span>
  );
}

/** Prompt explorer screen. */
export function PromptExplorerScreen(p: PromptExplorerScreenProps) {
  const [text, setText] = useState("");
  const [bulk, setBulk] = useState(false);
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="h-full px-[0.875rem] pt-[0.875rem]">
        <section
          className="relative flex h-[23.0625rem] flex-col items-center overflow-hidden rounded-t-xl pt-[4.6875rem]"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,20,22,0) 60%, #141416 100%), radial-gradient(ellipse 42% 75% at 0% 38%, rgba(62,98,178,.9), transparent 70%), radial-gradient(ellipse 40% 75% at 100% 35%, rgba(52,80,148,.8), transparent 70%), linear-gradient(180deg, #202850 0%, #181b2c 100%)",
          }}
        >
          <h1 className="w-[21.25rem] text-center text-[1.75rem] font-normal leading-[2.4375rem] tracking-[-0.005em] text-fg">{p.title}</h1>
          <div className="mt-[1.8125rem] flex h-[6.9375rem] w-[39.6875rem] flex-col justify-between rounded-xl border border-line bg-surface p-3.5 shadow-card">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={p.placeholder}
              aria-label={p.placeholder}
              rows={1}
              className="w-full resize-none bg-transparent px-1 text-[0.9375rem] leading-6 text-fg outline-none placeholder:text-[#909096]"
            />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Search" className="inline-flex size-[1.8125rem] items-center justify-center rounded-lg bg-raised text-fg-soft hover:text-fg">
                  <Search className="size-4 stroke-[1.5]" />
                </button>
                <button type="button" aria-label="Attach link" className="inline-flex size-[1.8125rem] items-center justify-center rounded-lg text-[#909096] hover:text-fg">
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
        <div className="mt-[2.0625rem] grid h-[24.5rem] grid-cols-2 rounded-xl bg-surface">
          <section className="border-r border-line">
            <h2 className="px-[1.3125rem] pt-[1.375rem] text-[1rem] font-medium leading-6 text-fg">{p.popular.title}</h2>
            <ul className="mt-[0.4375rem] px-[0.625rem]">
              {p.popular.rows.map((r) => (
                <li key={r.id} className="flex h-[2.9375rem] items-center border-b border-line px-[0.75rem] text-[0.875rem] last:border-0">
                  <span className="flex-1 text-fg">{r.keyword}</span>
                  <Change r={r} />
                  <span className="ml-5 w-[3.25rem] text-right tabular-nums text-fg-soft">{r.volume}</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <div className="flex items-start justify-between px-[1.3125rem] pt-[1.125rem]">
              <h2 className="pt-1 text-[1rem] font-medium leading-6 text-fg">{p.trending.title}</h2>
              <div role="group" aria-label="View" className="flex gap-1.5">
                {(["chart", "table"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    aria-label={v === "chart" ? "Chart view" : "Table view"}
                    onClick={() => setView(v)}
                    className={cn("inline-flex size-[2.125rem] items-center justify-center rounded-lg transition-colors", view === v ? "bg-[#262826] text-success" : "text-[#909096] hover:text-fg")}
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
                  <Change r={r} />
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
