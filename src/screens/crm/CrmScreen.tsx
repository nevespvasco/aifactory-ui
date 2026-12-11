/**
 * Screen: CRM table view (Acme > Sales > Head of Sales). Saved-view tabs with brand tiles and a spreadsheet-style table:
 * selection checkboxes, typed columns (company with logo, category tag, domain link, owner, value, stage tag, last contact).
 * Reuses: screens/_shared/{product-app,product-bits}, @/components/checkbox, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { ChevronDown, FolderClosed, LayoutGrid, Plus, RefreshCw, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { Checkbox } from "@/components/checkbox";
import { BrandTile, ToneTag, type TagTone } from "../_shared/product-bits";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface CrmView {
  id: string;
  label: string;
  /** Tile colour. */
  bg?: string;
  icon: ReactNode;
}
export interface CrmColumn {
  id: "company" | "category" | "domain" | "owner" | "value" | "stage" | "last";
  label: string;
  icon: ReactNode;
  /** Column width in native px (last column fills). */
  width?: number;
}
export interface CrmRow {
  id: string;
  company: string;
  logo: ReactNode;
  logoBg?: string;
  category: string;
  domain: string;
  owner: string;
  value: string;
  stage: string;
  last: string;
}
export interface CrmScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  crumbs: { parent: string; title: string };
  views: CrmView[];
  activeView: string;
  columns: CrmColumn[];
  rows: CrmRow[];
  /** Tag tone per category / stage label. */
  tones: Record<string, TagTone>;
  labels: { addRow: string; hint: string };
}

/** CRM table screen. */
export function CrmScreen(p: CrmScreenProps) {
  const [sel, setSel] = useState<string[]>([]);
  const allOn = sel.length === p.rows.length ? true : sel.length ? "indeterminate" : false;
  const grid = p.columns.map((c, i) => (i === p.columns.length - 1 ? "1fr" : `${c.width ?? 150}px`)).join(" ");
  const cell = (r: CrmRow, c: CrmColumn) => {
    switch (c.id) {
      case "company":
        return (
          <span className="flex items-center gap-2.5 text-fg">
            <BrandTile bg={r.logoBg} size={20} radius={6}>
              {r.logo}
            </BrandTile>
            {r.company}
          </span>
        );
      case "category":
      case "stage":
        return <ToneTag tone={p.tones[c.id === "category" ? r.category : r.stage] ?? "neutral"}>{c.id === "category" ? r.category : r.stage}</ToneTag>;
      case "domain":
        return <a href={`https://${r.domain}`} onClick={(e) => e.preventDefault()} className="text-fg-soft underline decoration-line-strong underline-offset-[0.1875rem] hover:text-fg">{r.domain}</a>;
      case "owner":
        return <span className="text-fg-soft">{r.owner}</span>;
      case "value":
        return <span className="tabular-nums text-fg-soft">{r.value}</span>;
      default:
        return <span className="text-fg-soft">{r.last}</span>;
    }
  };
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col">
        <header className="flex h-[3.25rem] shrink-0 items-center gap-2 pl-[1.125rem] text-[0.875rem] text-muted">
          <FolderClosed className="size-[1.125rem] stroke-[1.5]" />
          <span>{p.crumbs.parent}</span>
          <span className="text-faint">/</span>
          <button type="button" className="inline-flex items-center gap-1 text-fg hover:text-muted">
            {p.crumbs.title}
            <ChevronDown className="size-3.5" />
          </button>
          <button type="button" aria-label="Favourite" className="ml-1 inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
            <Star className="size-[1.125rem] stroke-[1.5]" />
          </button>
        </header>
        <div className="flex h-8 shrink-0 items-center gap-1 pl-[0.875rem]">
          {[RefreshCw, LayoutGrid].map((I, i) => (
            <button key={i} type="button" aria-label={i ? "Layout" : "Refresh"} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <I className="size-[1.0625rem] stroke-[1.5]" />
            </button>
          ))}
          <span className="mx-1.5 h-4 w-px bg-line-strong" />
          <div role="tablist" aria-label="Views" className="flex items-center gap-1">
            {p.views.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={v.id === p.activeView}
                className={cn(
                  "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[0.875rem] transition-colors",
                  v.id === p.activeView ? "bg-surface text-fg" : "text-muted hover:text-fg",
                )}
              >
                <BrandTile bg={v.bg} size={19} radius={5}>
                  {v.icon}
                </BrandTile>
                {v.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-3.5 mb-3.5 mt-[0.6875rem] flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-surface">
          <div role="table" aria-label="Companies" className="contents">
          <div role="row" className="grid h-[2.4375rem] shrink-0 items-center border-b border-line text-[0.875rem] text-fg-soft" style={{ gridTemplateColumns: grid }}>
            {p.columns.map((c, i) => (
              <div key={c.id} role="columnheader" className={cn("flex items-center gap-2", i === 0 ? "pl-[0.75rem]" : "")}>
                {i === 0 && (
                  <Checkbox aria-label="Select all" checked={allOn} onCheckedChange={(v) => setSel(v ? p.rows.map((r) => r.id) : [])} className="mr-[1.625rem]" />
                )}
                <span className={cn("inline-flex text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]", i === 0 && "ml-2")}>{c.icon}</span>
                {c.label}
              </div>
            ))}
          </div>
          <div role="rowgroup" className="min-h-0 overflow-hidden">
            {p.rows.map((r) => (
              <div key={r.id} role="row" className="grid h-[2.65rem] items-center border-b border-line text-[0.875rem] hover:bg-white/[0.02]" style={{ gridTemplateColumns: grid }}>
                {p.columns.map((c, i) => (
                  <div key={c.id} role="cell" className={cn("min-w-0 truncate", i === 0 && "flex items-center pl-[0.75rem]")}>
                    {i === 0 && (
                      <Checkbox
                        aria-label={`Select ${r.company}`}
                        checked={sel.includes(r.id)}
                        onCheckedChange={(v) => setSel((s) => (v ? [...s, r.id] : s.filter((x) => x !== r.id)))}
                        className="mr-[1.625rem]"
                      />
                    )}
                    {cell(r, c)}
                  </div>
                ))}
              </div>
            ))}
          </div>
          </div>
          <div className="flex h-[2.625rem] items-center justify-between px-[1.1875rem] text-[0.875rem] text-muted">
            <button type="button" className="inline-flex items-center gap-2 hover:text-fg">
              <Plus className="size-4" />
              {p.labels.addRow}
            </button>
            <span className="text-[0.8125rem] text-[#909096]">{p.labels.hint}</span>
          </div>
        </div>
      </div>
    </ProductApp>
  );
}
