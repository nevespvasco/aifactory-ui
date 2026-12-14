/**
 * Screen: Files overview (Acme). Page title, a FOLDERS section (filter pills, sort/view toggles, search, create) with four
 * folder tiles, and a FILE TEMPLATES section (filter pills, type filter, search, add) with file cards.
 * Reuses: screens/_shared/{product-app,product-files}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronDown, Filter, LayoutGrid, List, Plus, Search, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import type { ScreenShell } from "../_layouts";
import { FileCard, FolderGlyph, type FileCardProps } from "../_shared/product-files";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface FolderTile {
  id: string;
  name: string;
  /** Muted meta line (icon + text). */
  meta: ReactNode;
}
/** A button of the screen: optional text override, click handler and disabled state. */
export interface FilesAction {
  /** Replaces the text from the screen's props. */
  label?: string;
  /** Called when the button is pressed. */
  onClick?: () => void;
  /** Disables the button. */
  disabled?: boolean;
}
/** The two sections of the screen. */
export type FilesSection = "folders" | "templates";
/** Fixed words of the screen (accessible names of the icon buttons). */
export interface FilesLabels {
  /** Accessible name of the sort buttons. */
  sort: string;
  /** Accessible name of the grid-view toggle. */
  gridView: string;
  /** Accessible name of the list-view toggle. */
  listView: string;
}
const defaultLabels: FilesLabels = { sort: "Sort", gridView: "Grid view", listView: "List view" };

export interface FilesScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes for the scrolling content area (added to `overflow-hidden`). */
  contentClassName?: string;
  /** Fixed words (aria-labels of the icon buttons). */
  labels?: Partial<FilesLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  title: string;
  description: ReactNode;
  folders: { label: string; count: number; filters: string[]; searchPlaceholder: string; create: string; items: FolderTile[] };
  templates: { label: string; count: number; filters: string[]; type: string; searchPlaceholder: string; add: string; items: (FileCardProps & { id: string })[] };
  /** Controlled filter of the folders section. */
  folderFilter?: string;
  /** Initial folders filter when uncontrolled; the first filter by default. */
  defaultFolderFilter?: string;
  /** Called with the filter when another folders filter is chosen. */
  onFolderFilterChange?: (filter: string) => void;
  /** Controlled filter of the templates section. */
  templateFilter?: string;
  /** Initial templates filter when uncontrolled; the first filter by default. */
  defaultTemplateFilter?: string;
  /** Called with the filter when another templates filter is chosen. */
  onTemplateFilterChange?: (filter: string) => void;
  /** Controlled folder view mode. */
  view?: "grid" | "list";
  /** Initial folder view mode when uncontrolled. Defaults to `"grid"`. */
  defaultView?: "grid" | "list";
  /** Called with the mode when the grid / list toggle changes. */
  onViewChange?: (view: "grid" | "list") => void;
  /** Controlled text of the folders search field. */
  folderQuery?: string;
  /** Initial folders search text when uncontrolled. */
  defaultFolderQuery?: string;
  /** Called with the text as the folders search changes. */
  onFolderQueryChange?: (query: string) => void;
  /** Controlled text of the templates search field. */
  templateQuery?: string;
  /** Initial templates search text when uncontrolled. */
  defaultTemplateQuery?: string;
  /** Called with the text as the templates search changes. */
  onTemplateQueryChange?: (query: string) => void;
  /** Called with the section when its sort button is pressed. */
  onSort?: (section: FilesSection) => void;
  /** Called with the folder id and the tile when a folder is opened. */
  onOpenFolder?: (id: string, folder: FolderTile) => void;
  /** Called with the template id and the card data when a template is opened (in addition to the card's own `onOpen`). */
  onOpenTemplate?: (id: string, template: FileCardProps & { id: string }) => void;
  /** Buttons: `createFolder` (text from `folders.create`), `addTemplate` (`templates.add`), `templateType` (`templates.type`). */
  actions?: { createFolder?: FilesAction; addTemplate?: FilesAction; templateType?: FilesAction };
}

const iconBtn = "inline-flex size-[1.8125rem] items-center justify-center rounded-lg bg-surface text-muted transition-colors hover:bg-raised hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]";

function FilterPills({ items, label, value, defaultValue, onValueChange }: { items: string[]; label: string; value?: string; defaultValue?: string; onValueChange?: (v: string) => void }) {
  const [cur, setCur] = useControllableState<string>({ value, defaultValue: defaultValue ?? items[0] ?? "", onChange: onValueChange });
  return (
    <div role="tablist" aria-label={label} className="flex items-center gap-1.5 @max-[40rem]/main:flex-wrap">
      {items.map((f) => (
        <button
          key={f}
          type="button"
          role="tab"
          aria-selected={f === cur}
          onClick={() => setCur(f)}
          className={cn("h-[1.8125rem] rounded-lg px-3 text-[0.875rem] transition-colors", f === cur ? "bg-raised text-fg" : "bg-surface text-muted hover:text-fg")}
        >
          {f}
        </button>
      ))}
    </div>
  );
}

function SearchField({ placeholder, width, value, defaultValue, onValueChange }: { placeholder: string; width: number; value?: string; defaultValue?: string; onValueChange?: (v: string) => void }) {
  const [query, setQuery] = useControllableState<string>({ value, defaultValue: defaultValue ?? "", onChange: onValueChange });
  return (
    <label className="flex h-[1.8125rem] items-center gap-2 rounded-lg bg-surface px-2.5 text-[0.875rem] text-[#909096] light:text-[#68686e] focus-within:ring-1 focus-within:ring-line-strong" style={{ width, maxWidth: "100%" }}>
      <Search className="size-4 shrink-0 stroke-[1.5]" />
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-[#909096]" />
    </label>
  );
}

function SectionLabel({ children, count }: { children: ReactNode; count: number }) {
  return (
    <div className="flex items-baseline gap-2 text-[0.75rem] uppercase leading-4 tracking-[0.06em] text-[#909096] light:text-[#68686e]">
      <span>{children}</span>
      <span>{count}</span>
    </div>
  );
}

/** Files overview screen. */
export function FilesScreen({
  shell,
  labels,
  workspace,
  nav,
  active,
  footer,
  title,
  description,
  folders,
  templates,
  folderFilter,
  defaultFolderFilter,
  onFolderFilterChange,
  templateFilter,
  defaultTemplateFilter,
  onTemplateFilterChange,
  view: viewProp,
  defaultView = "grid",
  onViewChange,
  folderQuery,
  defaultFolderQuery,
  onFolderQueryChange,
  templateQuery,
  defaultTemplateQuery,
  onTemplateQueryChange,
  onSort,
  onOpenFolder,
  onOpenTemplate,
  actions,
  contentClassName,
  ...rest
}: FilesScreenProps) {
  const t = { ...defaultLabels, ...labels };
  const [view, setView] = useControllableState<"grid" | "list">({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
  return (
    <ProductApp shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName={cn("overflow-hidden", contentClassName)} {...rest}>
      <div className="h-full px-[2.1875rem] pt-[3.125rem] @max-[72rem]/main:overflow-y-auto @max-[72rem]/main:pb-6 @max-[24rem]/main:px-4 @max-[40rem]/main:pt-8">
        <h1 className="h-8 text-[1.625rem] font-medium leading-8 tracking-[-0.01em] text-fg">{title}</h1>
        <p className="mt-1.5 text-[0.875rem] leading-5 text-muted [&_a]:text-fg-soft [&_a]:underline [&_a]:decoration-line-strong [&_a]:underline-offset-[0.1875rem]">{description}</p>
        <div className="mt-[2.4375rem]">
          <SectionLabel count={folders.count}>{folders.label}</SectionLabel>
        </div>
        <div className="mt-[0.8125rem] flex items-center justify-between @max-[48rem]/main:flex-wrap @max-[48rem]/main:gap-y-2">
          <FilterPills items={folders.filters} label={folders.label} value={folderFilter} defaultValue={defaultFolderFilter} onValueChange={onFolderFilterChange} />
          <div className="flex items-center gap-1.5 @max-[48rem]/main:flex-wrap">
            <button type="button" aria-label={t.sort} onClick={() => onSort?.("folders")} className={iconBtn}><ArrowUpDown /></button>
            <div className="flex gap-px rounded-lg bg-surface p-0">
              <button type="button" aria-label={t.gridView} aria-pressed={view === "grid"} onClick={() => setView("grid")} className={cn(iconBtn, view === "grid" && "bg-raised text-fg")}><LayoutGrid /></button>
              <button type="button" aria-label={t.listView} aria-pressed={view === "list"} onClick={() => setView("list")} className={cn(iconBtn, view === "list" && "bg-raised text-fg")}><List /></button>
            </div>
            <SearchField placeholder={folders.searchPlaceholder} width={181} value={folderQuery} defaultValue={defaultFolderQuery} onValueChange={onFolderQueryChange} />
            <Button variant="primary" size="sm" className="h-[1.8125rem]" leadingIcon={<Plus className="!size-4" />} onClick={actions?.createFolder?.onClick} disabled={actions?.createFolder?.disabled}>{actions?.createFolder?.label ?? folders.create}</Button>
          </div>
        </div>
        <ul className="mt-[1.0625rem] grid grid-cols-4 gap-[0.8125rem] @max-[72rem]/main:grid-cols-3 @max-[56rem]/main:grid-cols-2 @max-[32rem]/main:grid-cols-1">
          {folders.items.map((f) => (
            <li key={f.id}>
              <button type="button" onClick={() => onOpenFolder?.(f.id, f)} className="flex h-[3.8125rem] w-full items-center gap-3 rounded-xl border border-transparent bg-surface px-[0.9375rem] text-left transition-colors hover:border-line-strong hover:bg-[#1f1f21]">
                <FolderGlyph />
                <span className="min-w-0">
                  <span className="block text-[0.875rem] font-medium leading-5 text-fg">{f.name}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[0.8125rem] leading-4 text-[#909096] [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">{f.meta}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-[2.3125rem]">
          <SectionLabel count={templates.count}>{templates.label}</SectionLabel>
        </div>
        <div className="mt-[0.8125rem] flex items-center justify-between @max-[48rem]/main:flex-wrap @max-[48rem]/main:gap-y-2">
          <FilterPills items={templates.filters} label={templates.label} value={templateFilter} defaultValue={defaultTemplateFilter} onValueChange={onTemplateFilterChange} />
          <div className="flex items-center gap-1.5 @max-[48rem]/main:flex-wrap">
            <button type="button" onClick={actions?.templateType?.onClick} disabled={actions?.templateType?.disabled} className="inline-flex h-[1.8125rem] items-center gap-2 rounded-lg bg-surface px-2.5 text-[0.875rem] text-muted hover:text-fg">
              <Filter className="size-4 stroke-[1.5]" />
              {actions?.templateType?.label ?? templates.type}
              <ChevronDown className="size-3.5" />
            </button>
            <button type="button" aria-label={t.sort} onClick={() => onSort?.("templates")} className={iconBtn}><ArrowUpDown /></button>
            <SearchField placeholder={templates.searchPlaceholder} width={181} value={templateQuery} defaultValue={defaultTemplateQuery} onValueChange={onTemplateQueryChange} />
            <Button variant="secondary" size="sm" className="h-[1.8125rem]" leadingIcon={<Plus className="!size-4" />} onClick={actions?.addTemplate?.onClick} disabled={actions?.addTemplate?.disabled}>{actions?.addTemplate?.label ?? templates.add}</Button>
          </div>
        </div>
        <ul className="mt-[1.125rem] flex gap-[0.8125rem] @max-[72rem]/main:flex-wrap">
          {templates.items.map((item) => {
            const { id, ...f } = item;
            return (
              <li key={id}>
                <FileCard
                  {...f}
                  onOpen={() => {
                    f.onOpen?.();
                    onOpenTemplate?.(id, item);
                  }}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </ProductApp>
  );
}
