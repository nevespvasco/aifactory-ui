/**
 * Screen: CRM table view (Acme > Sales > Head of Sales). Saved-view tabs with brand tiles and a spreadsheet-style table:
 * selection checkboxes, typed columns (company with logo, category tag, domain link, owner, value, stage tag, last contact).
 * Reuses: screens/_shared/{product-app,product-bits}, @/components/checkbox, lucide-react.
 */
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { ChevronDown, FolderClosed, LayoutGrid, Plus, RefreshCw, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Checkbox } from "@/components/checkbox";
import type { ScreenShell } from "../_layouts";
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
/** A toolbar button of the screen: optional text override, click handler and disabled state. */
export interface CrmAction {
  /** Replaces the text from `labels`. */
  label?: string;
  /** Called when the button is pressed. */
  onClick?: () => void;
  /** Disables the button. */
  disabled?: boolean;
}
/** Fixed words of the screen. `addRow` and `hint` are required, the rest default to English. */
export interface CrmLabels {
  /** Text of the add-row button. */
  addRow: string;
  /** Muted hint at the bottom right. */
  hint: string;
  /** Accessible name of the favourite button. */
  favourite: string;
  /** Accessible name of the refresh button. */
  refresh: string;
  /** Accessible name of the layout button. */
  layout: string;
  /** Accessible name of the saved-view tabs. */
  views: string;
  /** Accessible name of the table. */
  table: string;
  /** Accessible name of the select-all checkbox. */
  selectAll: string;
  /** Accessible name of a row checkbox. */
  selectRow: (company: string) => string;
}
const defaultLabels: CrmLabels = {
  addRow: "",
  hint: "",
  favourite: "Favourite",
  refresh: "Refresh",
  layout: "Layout",
  views: "Views",
  table: "Companies",
  selectAll: "Select all",
  selectRow: (company) => `Select ${company}`,
};

export interface CrmScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes for the scrolling content area (added to `overflow-hidden`). */
  contentClassName?: string;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  crumbs: { parent: string; title: string };
  views: CrmView[];
  /** Initial saved view (uncontrolled); use `selectedView` + `onViewChange` to control it. */
  activeView: string;
  /** Controlled saved view id. */
  selectedView?: string;
  /** Called with the view id and the view when another saved view is chosen. */
  onViewChange?: (id: string, view: CrmView) => void;
  columns: CrmColumn[];
  rows: CrmRow[];
  /** Tag tone per category / stage label. */
  tones: Record<string, TagTone>;
  /** Fixed words. */
  labels: Pick<CrmLabels, "addRow" | "hint"> & Partial<CrmLabels>;
  /** Controlled selected row ids. */
  selectedIds?: string[];
  /** Initial selected row ids when uncontrolled. */
  defaultSelectedIds?: string[];
  /** Called with the new list of selected row ids. */
  onSelectedIdsChange?: (ids: string[]) => void;
  /** Called when the title in the breadcrumb is pressed. */
  onTitleClick?: (title: string) => void;
  /** Called when the favourite star is pressed. */
  onFavourite?: () => void;
  /** Called when the refresh button is pressed. */
  onRefresh?: () => void;
  /** Called when the layout button is pressed. */
  onLayout?: () => void;
  /** Called with the row id and the row when its domain link is pressed. */
  onDomainClick?: (id: string, row: CrmRow) => void;
  /** The add-row button: text override, click handler, disabled. */
  addRowAction?: CrmAction;
}

/** CRM table screen. */
export function CrmScreen({
  shell,
  workspace,
  nav,
  active,
  footer,
  crumbs,
  views,
  activeView,
  selectedView,
  onViewChange,
  columns,
  rows,
  tones,
  labels,
  selectedIds,
  defaultSelectedIds,
  onSelectedIdsChange,
  onTitleClick,
  onFavourite,
  onRefresh,
  onLayout,
  onDomainClick,
  addRowAction,
  contentClassName,
  ...rest
}: CrmScreenProps) {
  const t = { ...defaultLabels, ...labels };
  const [sel, setSel] = useControllableState<string[]>({ value: selectedIds, defaultValue: defaultSelectedIds ?? [], onChange: onSelectedIdsChange });
  const [view, setView] = useControllableState<string>({
    value: selectedView,
    defaultValue: activeView,
    onChange: (id) => {
      const v = views.find((x) => x.id === id);
      if (v) onViewChange?.(id, v);
    },
  });
  const allOn = sel.length === rows.length ? true : sel.length ? "indeterminate" : false;
  const grid = columns.map((c, i) => (i === columns.length - 1 ? "1fr" : `${c.width ?? 150}px`)).join(" ");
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
        return <ToneTag tone={tones[c.id === "category" ? r.category : r.stage] ?? "neutral"}>{c.id === "category" ? r.category : r.stage}</ToneTag>;
      case "domain":
        return <a href={`https://${r.domain}`} onClick={(e) => { e.preventDefault(); onDomainClick?.(r.id, r); }} className="text-fg-soft underline decoration-line-strong underline-offset-[0.1875rem] hover:text-fg">{r.domain}</a>;
      case "owner":
        return <span className="text-fg-soft">{r.owner}</span>;
      case "value":
        return <span className="tabular-nums text-fg-soft">{r.value}</span>;
      default:
        return <span className="text-fg-soft">{r.last}</span>;
    }
  };
  return (
    <ProductApp shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName={cn("overflow-hidden", contentClassName)} {...rest}>
      <div className="flex h-full flex-col">
        <header className="flex h-[3.25rem] shrink-0 items-center gap-2 pl-[1.125rem] text-[0.875rem] text-muted">
          <FolderClosed className="size-[1.125rem] stroke-[1.5]" />
          <span>{crumbs.parent}</span>
          <span className="text-subtle">/</span>
          <button type="button" onClick={() => onTitleClick?.(crumbs.title)} className="inline-flex items-center gap-1 text-fg hover:text-muted">
            {crumbs.title}
            <ChevronDown className="size-3.5" />
          </button>
          <button type="button" aria-label={t.favourite} onClick={onFavourite} className="ml-1 inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
            <Star className="size-[1.125rem] stroke-[1.5]" />
          </button>
        </header>
        <div className="flex h-8 shrink-0 items-center gap-1 pl-[0.875rem]">
          {[RefreshCw, LayoutGrid].map((I, i) => (
            <button key={i} type="button" aria-label={i ? t.layout : t.refresh} onClick={i ? onLayout : onRefresh} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <I className="size-[1.0625rem] stroke-[1.5]" />
            </button>
          ))}
          <span className="mx-1.5 h-4 w-px bg-line-strong" />
          <div role="tablist" aria-label={t.views} className="flex items-center gap-1 @max-[48rem]/main:min-w-0 @max-[48rem]/main:overflow-x-auto @max-[48rem]/main:[&>button]:shrink-0 @max-[48rem]/main:[&>button]:whitespace-nowrap">
            {views.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={v.id === view}
                onClick={() => setView(v.id)}
                className={cn(
                  "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[0.875rem] transition-colors",
                  v.id === view ? "bg-surface text-fg" : "text-muted hover:text-fg",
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
        <div className="mx-3.5 mb-3.5 mt-[0.6875rem] flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-surface @max-[76rem]/main:overflow-x-auto" style={{ "--crm-min": `${grid.split(" ").slice(0, -1).reduce((n, w) => n + parseFloat(w), 160)}px` } as CSSProperties}>
          <div role="table" aria-label={t.table} className="contents">
          <div role="row" className="grid h-[2.4375rem] shrink-0 items-center border-b border-line text-[0.875rem] text-fg-soft @max-[76rem]/main:min-w-[var(--crm-min)]" style={{ gridTemplateColumns: grid }}>
            {columns.map((c, i) => (
              <div key={c.id} role="columnheader" className={cn("flex items-center gap-2", i === 0 ? "pl-[0.75rem]" : "")}>
                {i === 0 && (
                  <Checkbox aria-label={t.selectAll} checked={allOn} onCheckedChange={(v) => setSel(v ? rows.map((r) => r.id) : [])} className="mr-[1.625rem]" />
                )}
                <span className={cn("inline-flex text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]", i === 0 && "ml-2")}>{c.icon}</span>
                {c.label}
              </div>
            ))}
          </div>
          <div role="rowgroup" className="min-h-0 overflow-hidden @max-[76rem]/main:min-w-[var(--crm-min)]">
            {rows.map((r) => (
              <div key={r.id} role="row" className="grid h-[2.65rem] items-center border-b border-line text-[0.875rem] hover:bg-white/[0.02]" style={{ gridTemplateColumns: grid }}>
                {columns.map((c, i) => (
                  <div key={c.id} role="cell" className={cn("min-w-0 truncate", i === 0 && "flex items-center pl-[0.75rem]")}>
                    {i === 0 && (
                      <Checkbox
                        aria-label={t.selectRow(r.company)}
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
          <div className="flex h-[2.625rem] items-center justify-between px-[1.1875rem] text-[0.875rem] text-muted @max-[76rem]/main:sticky @max-[76rem]/main:left-0">
            <button type="button" onClick={addRowAction?.onClick} disabled={addRowAction?.disabled} className="inline-flex items-center gap-2 hover:text-fg">
              <Plus className="size-4" />
              {addRowAction?.label ?? t.addRow}
            </button>
            <span className="text-[0.8125rem] text-[#909096] light:text-[#68686e]">{t.hint}</span>
          </div>
        </div>
      </div>
    </ProductApp>
  );
}
