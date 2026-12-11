/**
 * Screen: Files overview (Acme). Page title, a FOLDERS section (filter pills, sort/view toggles, search, create) with four
 * folder tiles, and a FILE TEMPLATES section (filter pills, type filter, search, add) with file cards.
 * Reuses: screens/_shared/{product-app,product-files}, @/components/button, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { ChevronDown, Filter, LayoutGrid, List, Plus, Search, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { FileCard, FolderGlyph, type FileCardProps } from "../_shared/product-files";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface FolderTile {
  id: string;
  name: string;
  /** Muted meta line (icon + text). */
  meta: ReactNode;
}
export interface FilesScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  title: string;
  description: ReactNode;
  folders: { label: string; count: number; filters: string[]; searchPlaceholder: string; create: string; items: FolderTile[] };
  templates: { label: string; count: number; filters: string[]; type: string; searchPlaceholder: string; add: string; items: (FileCardProps & { id: string })[] };
}

const iconBtn = "inline-flex size-[1.8125rem] items-center justify-center rounded-lg bg-surface text-muted transition-colors hover:bg-raised hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]";

function FilterPills({ items, label }: { items: string[]; label: string }) {
  const [cur, setCur] = useState(items[0]);
  return (
    <div role="tablist" aria-label={label} className="flex items-center gap-1.5">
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

function SearchField({ placeholder, width }: { placeholder: string; width: number }) {
  return (
    <label className="flex h-[1.8125rem] items-center gap-2 rounded-lg bg-surface px-2.5 text-[0.875rem] text-[#909096] focus-within:ring-1 focus-within:ring-line-strong" style={{ width }}>
      <Search className="size-4 shrink-0 stroke-[1.5]" />
      <input placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-[#909096]" />
    </label>
  );
}

function SectionLabel({ children, count }: { children: ReactNode; count: number }) {
  return (
    <div className="flex items-baseline gap-2 text-[0.75rem] uppercase leading-4 tracking-[0.06em] text-[#909096]">
      <span>{children}</span>
      <span>{count}</span>
    </div>
  );
}

/** Files overview screen. */
export function FilesScreen(p: FilesScreenProps) {
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="h-full px-[2.1875rem] pt-[3.125rem]">
        <h1 className="h-8 text-[1.625rem] font-medium leading-8 tracking-[-0.01em] text-fg">{p.title}</h1>
        <p className="mt-1.5 text-[0.875rem] leading-5 text-muted [&_a]:text-fg-soft [&_a]:underline [&_a]:decoration-line-strong [&_a]:underline-offset-[0.1875rem]">{p.description}</p>
        <div className="mt-[2.4375rem]">
          <SectionLabel count={p.folders.count}>{p.folders.label}</SectionLabel>
        </div>
        <div className="mt-[0.8125rem] flex items-center justify-between">
          <FilterPills items={p.folders.filters} label={p.folders.label} />
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Sort" className={iconBtn}><ArrowUpDown /></button>
            <div className="flex gap-px rounded-lg bg-surface p-0">
              <button type="button" aria-label="Grid view" aria-pressed className={cn(iconBtn, "bg-raised text-fg")}><LayoutGrid /></button>
              <button type="button" aria-label="List view" className={iconBtn}><List /></button>
            </div>
            <SearchField placeholder={p.folders.searchPlaceholder} width={181} />
            <Button variant="primary" size="sm" className="h-[1.8125rem]" leadingIcon={<Plus className="!size-4" />}>{p.folders.create}</Button>
          </div>
        </div>
        <ul className="mt-[1.0625rem] grid grid-cols-4 gap-[0.8125rem]">
          {p.folders.items.map((f) => (
            <li key={f.id}>
              <button type="button" className="flex h-[3.8125rem] w-full items-center gap-3 rounded-xl border border-transparent bg-surface px-[0.9375rem] text-left transition-colors hover:border-line-strong hover:bg-[#1f1f21]">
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
          <SectionLabel count={p.templates.count}>{p.templates.label}</SectionLabel>
        </div>
        <div className="mt-[0.8125rem] flex items-center justify-between">
          <FilterPills items={p.templates.filters} label={p.templates.label} />
          <div className="flex items-center gap-1.5">
            <button type="button" className="inline-flex h-[1.8125rem] items-center gap-2 rounded-lg bg-surface px-2.5 text-[0.875rem] text-muted hover:text-fg">
              <Filter className="size-4 stroke-[1.5]" />
              {p.templates.type}
              <ChevronDown className="size-3.5" />
            </button>
            <button type="button" aria-label="Sort" className={iconBtn}><ArrowUpDown /></button>
            <SearchField placeholder={p.templates.searchPlaceholder} width={181} />
            <Button variant="secondary" size="sm" className="h-[1.8125rem]" leadingIcon={<Plus className="!size-4" />}>{p.templates.add}</Button>
          </div>
        </div>
        <ul className="mt-[1.125rem] flex gap-[0.8125rem]">
          {p.templates.items.map(({ id, ...f }) => (
            <li key={id}>
              <FileCard {...f} />
            </li>
          ))}
        </ul>
      </div>
    </ProductApp>
  );
}
