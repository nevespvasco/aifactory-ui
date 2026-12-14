/**
 * Screen: integrations directory (Acme). Title, filter pills, search + Request, and grouped two-column lists of
 * integrations (logo tile, name with verified mark, one-line description, connect / connected toggle).
 * Reuses: screens/_shared/product-app, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { BadgeCheck, Check, ChevronRight, Plus, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import type { ScreenShell } from "../_layouts";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface IntegrationEntry {
  id: string;
  name: string;
  /** One-line description (truncated with an ellipsis when long). */
  description?: string;
  /** Logo, 18-20px. */
  icon: ReactNode;
  /** Tile colour behind the logo. */
  tile?: string;
  verified?: boolean;
  connected?: boolean;
}
export interface IntegrationGroup {
  id: string;
  title: string;
  items: IntegrationEntry[];
  /** Collapsed "Stripe, Zapier and 2 more" row. */
  more?: { label: string; icons: ReactNode[] };
}
/** Fixed words of the integrations screen; English by default. */
export interface IntegrationsLabels {
  /** Accessible name of the verified badge. */
  verified: string;
  /** Accessible name of the filter tab list. */
  filter: string;
  /** Accessible name of the toggle of a disconnected integration. */
  connect: (name: string) => string;
  /** Accessible name of the toggle of a connected integration. */
  disconnect: (name: string) => string;
}
export const defaultIntegrationsLabels: IntegrationsLabels = {
  verified: "Verified",
  filter: "Filter",
  connect: (name) => `Connect ${name}`,
  disconnect: (name) => `Disconnect ${name}`,
};

export interface IntegrationsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title" | "placeholder" | "onToggle"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translations, `fluid`. */
  shell?: ScreenShell;
  /** Translated fixed words (aria-labels). */
  labels?: Partial<IntegrationsLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  title: string;
  description: string;
  filters: string[];
  searchPlaceholder: string;
  request: string;
  groups: IntegrationGroup[];
  /** Called with the integration id and its new connected state when its toggle is pressed. */
  onToggle?: (id: string, connected: boolean) => void;
  /** Controlled filter (one of `filters`). */
  filter?: string;
  /** Initial filter when uncontrolled; defaults to the first of `filters`. */
  defaultFilter?: string;
  /** Called when the filter changes. */
  onFilterChange?: (filter: string) => void;
  /** Controlled connected state by integration id. */
  connected?: Record<string, boolean>;
  /** Initial connected state when uncontrolled; defaults to each entry's `connected`. */
  defaultConnected?: Record<string, boolean>;
  /** Called with the full connected map when a toggle is pressed. */
  onConnectedChange?: (connected: Record<string, boolean>) => void;
  /** Controlled search text. The screen does not filter the list itself: filter `groups` in the app. */
  search?: string;
  /** Initial search text when uncontrolled. */
  defaultSearch?: string;
  /** Called when the search text changes. */
  onSearchChange?: (value: string) => void;
  /** Called when the request button is pressed. */
  onRequest?: () => void;
  /** Called with the group id and group when a collapsed "and N more" row is pressed. */
  onShowMore?: (groupId: string, group: IntegrationGroup) => void;
}

function Row({ it, on, onToggle, labels }: { it: IntegrationEntry; on: boolean; onToggle: () => void; labels: IntegrationsLabels }) {
  return (
    <li className="flex h-[3.8125rem] items-center gap-[0.8125rem]">
      <span className="inline-flex size-[2rem] shrink-0 items-center justify-center rounded-[0.5625rem] text-[1.125rem] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]" style={{ background: it.tile ?? "#1d1d1f" }} aria-hidden>
        {it.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[0.9375rem] font-medium leading-5 text-fg">
          {it.name}
          {it.verified && <BadgeCheck className="size-3.5 stroke-[1.5] text-[#909096]" aria-label={labels.verified} />}
        </div>
        {it.description && <div className="truncate text-[0.85rem] leading-5 text-muted">{it.description}</div>}
      </div>
      <Button
        variant={on ? "primary" : "secondary"}
        size="sm"
        iconOnly
        aria-pressed={on}
        aria-label={on ? labels.disconnect(it.name) : labels.connect(it.name)}
        onClick={onToggle}
        className={cn("size-[1.8125rem] shrink-0", !on && "bg-[#1b1b1d] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)]")}
      >
        {on ? <Check className="!size-4" /> : <Plus className="!size-4" />}
      </Button>
    </li>
  );
}

/** Integrations directory screen. */
export function IntegrationsScreen({
  shell, labels, workspace, nav, active, footer, filter: filterProp, defaultFilter, onFilterChange, connected, defaultConnected, onConnectedChange,
  search, defaultSearch = "", onSearchChange, onRequest, onShowMore, onToggle, title, description, filters, searchPlaceholder, request, groups, ...rest
}: IntegrationsScreenProps) {
  const p = { title, description, filters, searchPlaceholder, request, groups, onToggle };
  const t = { ...defaultIntegrationsLabels, ...labels };
  const [filter, setFilter] = useControllableState<string | undefined>({ value: filterProp, defaultValue: defaultFilter ?? p.filters[0], onChange: (f) => f !== undefined && onFilterChange?.(f) });
  const [on, setOn] = useControllableState<Record<string, boolean>>({
    value: connected,
    defaultValue: defaultConnected ?? Object.fromEntries(p.groups.flatMap((g) => g.items.map((i) => [i.id, !!i.connected]))),
    onChange: onConnectedChange,
  });
  const [query, setQuery] = useControllableState({ value: search, defaultValue: defaultSearch, onChange: onSearchChange });
  return (
    <ProductApp {...rest} shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName="overflow-hidden">
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-[63.375rem] pt-[2.5625rem] @max-[68rem]/main:px-6 @max-[24rem]/main:px-4">
          <h1 className="h-8 text-[1.625rem] font-medium leading-8 tracking-[-0.01em] text-fg">{p.title}</h1>
          <p className="mt-1.5 text-[0.875rem] leading-5 text-muted">{p.description}</p>
          <div className="mt-[2.75rem] flex items-center justify-between @max-[44rem]/main:flex-wrap @max-[44rem]/main:gap-y-3">
            <div role="tablist" aria-label={t.filter} className="flex items-center gap-1.5 @max-[44rem]/main:flex-wrap">
              {p.filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={f === filter}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "h-[1.8125rem] rounded-lg border px-3 text-[0.875rem] transition-colors",
                    f === filter ? "border-line-strong bg-raised text-fg" : "border-line text-muted hover:text-fg",
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-[0.3125rem] @max-[44rem]/main:w-full">
              <label className="flex h-[1.8125rem] w-[16.875rem] items-center gap-2 @max-[44rem]/main:w-auto @max-[44rem]/main:min-w-0 @max-[44rem]/main:flex-1 rounded-lg border border-line bg-surface px-2.5 text-[0.875rem] text-[#909096] light:text-[#68686e] focus-within:border-line-strong">
                <Search className="size-4 shrink-0 stroke-[1.5]" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={p.searchPlaceholder} aria-label={p.searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-[#909096]" />
              </label>
              <Button variant="primary" size="sm" className="h-[1.6875rem] px-2.5 text-[0.875rem]" leadingIcon={<Plus className="!size-3.5" />} onClick={onRequest}>{p.request}</Button>
            </div>
          </div>
          {p.groups.map((g, gi) => (
            <section key={g.id} className={gi === 0 ? "mt-[3.25rem]" : "mt-[3.0625rem]"}>
              <h2 className="text-[1.0625rem] font-medium leading-6 text-fg">{g.title}</h2>
              <ul className="mt-[0.75rem] grid grid-cols-2 gap-x-[2.125rem] gap-y-0 @max-[44rem]/main:grid-cols-1">
                {g.items.map((it) => (
                  <Row
                    key={it.id}
                    it={it}
                    labels={t}
                    on={!!on[it.id]}
                    onToggle={() => {
                      setOn((s) => ({ ...s, [it.id]: !s[it.id] }));
                      p.onToggle?.(it.id, !on[it.id]);
                    }}
                  />
                ))}
              </ul>
              {g.more && (
                <button type="button" onClick={() => onShowMore?.(g.id, g)} className="mt-[0.625rem] inline-flex h-[2.125rem] items-center gap-2.5 rounded-lg bg-surface/0 pl-1 pr-2 text-[0.90625rem] text-fg-soft hover:text-fg">
                  <span className="flex items-center gap-1 rounded-lg bg-surface p-1 text-[0.875rem] [&>*]:size-[1.375rem] [&>*]:rounded-md">{g.more.icons}</span>
                  {g.more.label}
                  <ChevronRight className="size-3.5 text-[#909096]" />
                </button>
              )}
            </section>
          ))}
          <div className="h-8" />
        </div>
      </div>
    </ProductApp>
  );
}
