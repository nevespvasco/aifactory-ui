/**
 * Screen: integrations directory (Acme). Title, filter pills, search + Request, and grouped two-column lists of
 * integrations (logo tile, name with verified mark, one-line description, connect / connected toggle).
 * Reuses: screens/_shared/product-app, @/components/button, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { BadgeCheck, Check, ChevronRight, Plus, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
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
export interface IntegrationsScreenProps {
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
  onToggle?: (id: string, connected: boolean) => void;
}

function Row({ it, on, onToggle }: { it: IntegrationEntry; on: boolean; onToggle: () => void }) {
  return (
    <li className="flex h-[61px] items-center gap-[13px]">
      <span className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-[9px] text-[18px] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]" style={{ background: it.tile ?? "#1d1d1f" }} aria-hidden>
        {it.icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[15px] font-medium leading-5 text-fg">
          {it.name}
          {it.verified && <BadgeCheck className="size-3.5 stroke-[1.5] text-[#909096]" aria-label="Verified" />}
        </div>
        {it.description && <div className="truncate text-[13.6px] leading-5 text-muted">{it.description}</div>}
      </div>
      <Button
        variant={on ? "primary" : "secondary"}
        size="sm"
        iconOnly
        aria-pressed={on}
        aria-label={`${on ? "Disconnect" : "Connect"} ${it.name}`}
        onClick={onToggle}
        className={cn("size-[29px] shrink-0", !on && "bg-[#1b1b1d] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.07)]")}
      >
        {on ? <Check className="!size-4" /> : <Plus className="!size-4" />}
      </Button>
    </li>
  );
}

/** Integrations directory screen. */
export function IntegrationsScreen(p: IntegrationsScreenProps) {
  const [filter, setFilter] = useState(p.filters[0]);
  const [on, setOn] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(p.groups.flatMap((g) => g.items.map((i) => [i.id, !!i.connected]))),
  );
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-[1014px] pt-[41px]">
          <h1 className="h-8 text-[26px] font-medium leading-8 tracking-[-0.01em] text-fg">{p.title}</h1>
          <p className="mt-1.5 text-[14px] leading-5 text-muted">{p.description}</p>
          <div className="mt-[44px] flex items-center justify-between">
            <div role="tablist" aria-label="Filter" className="flex items-center gap-1.5">
              {p.filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  role="tab"
                  aria-selected={f === filter}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "h-[29px] rounded-lg border px-3 text-[14px] transition-colors",
                    f === filter ? "border-line-strong bg-raised text-fg" : "border-line text-muted hover:text-fg",
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-[5px]">
              <label className="flex h-[29px] w-[270px] items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[14px] text-[#909096] focus-within:border-line-strong">
                <Search className="size-4 shrink-0 stroke-[1.5]" />
                <input placeholder={p.searchPlaceholder} aria-label={p.searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-[#909096]" />
              </label>
              <Button variant="primary" size="sm" className="h-[27px] px-2.5 text-[14px]" leadingIcon={<Plus className="!size-3.5" />}>{p.request}</Button>
            </div>
          </div>
          {p.groups.map((g, gi) => (
            <section key={g.id} className={gi === 0 ? "mt-[52px]" : "mt-[49px]"}>
              <h2 className="text-[17px] font-medium leading-6 text-fg">{g.title}</h2>
              <ul className="mt-[12px] grid grid-cols-2 gap-x-[34px] gap-y-0">
                {g.items.map((it) => (
                  <Row
                    key={it.id}
                    it={it}
                    on={!!on[it.id]}
                    onToggle={() => {
                      setOn((s) => ({ ...s, [it.id]: !s[it.id] }));
                      p.onToggle?.(it.id, !on[it.id]);
                    }}
                  />
                ))}
              </ul>
              {g.more && (
                <button type="button" className="mt-[10px] inline-flex h-[34px] items-center gap-2.5 rounded-lg bg-surface/0 pl-1 pr-2 text-[14.5px] text-fg-soft hover:text-fg">
                  <span className="flex items-center gap-1 rounded-lg bg-surface p-1 text-[14px] [&>*]:size-[22px] [&>*]:rounded-md">{g.more.icons}</span>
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
