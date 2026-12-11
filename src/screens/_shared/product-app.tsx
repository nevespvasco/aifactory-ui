/**
 * Shared chrome of the product screens (analytics, crm, files, kanban, ...): AppShell with a workspace mark, nav built
 * from lucide icons, and the "New in <workspace>" promo + "Getting started" progress cards pinned above the profile row.
 * Reuses: screens/_layouts AppShell, screens/app-shell (ShellPromoCard, ShellProgressCard), lucide-react.
 */
import type { ComponentType, ReactNode } from "react";
import { AppShell, type AppNavSection, type AppShellProps } from "../_layouts";
import { ShellProgressCard, ShellPromoCard, type ShellProgress, type ShellPromo } from "../app-shell/AppShellScreen";

export interface ProductNavItem {
  /** Visible label (also the item id). */
  label: string;
  /** lucide icon component. */
  icon: ComponentType<{ className?: string }>;
  /** Trailing muted count. */
  count?: string | number;
}
export interface ProductNavGroup {
  /** Muted heading ("Channels"). */
  label?: string;
  items: ProductNavItem[];
}

/** Builds AppShell sections from `{label, icon, count}` items (item id = label). */
export function productNav(groups: ProductNavGroup[]): AppNavSection[] {
  return groups.map((g, i) => ({
    id: `g${i}`,
    label: g.label,
    items: g.items.map((it) => ({
      id: it.label,
      label: it.label,
      icon: <it.icon className="size-[1.125rem] stroke-[1.5]" />,
      trailing: it.count !== undefined ? <span className="text-[0.8125rem] tabular-nums text-subtle">{it.count}</span> : undefined,
    })),
  }));
}

export interface ProductFooter {
  promo: ShellPromo;
  progress: ShellProgress;
}

export interface ProductAppProps extends Omit<AppShellProps, "brand" | "nav" | "user" | "activeId" | "sidebarFooter"> {
  /** Workspace name. */
  workspace: string;
  /** Sidebar groups. */
  nav: ProductNavGroup[];
  /** Label of the active item. */
  active: string;
  /** Promo + progress cards above the profile; omit to hide. */
  footer?: ProductFooter;
  /** Signed-in user. */
  userName?: string;
  children?: ReactNode;
}

/** AppShell preconfigured for the product screens. */
export function ProductApp({ workspace, nav, active, footer, userName = "Alex Morgan", children, ...rest }: ProductAppProps) {
  return (
    <AppShell
      brand={{
        name: workspace,
        icon: (
          <span className="inline-flex size-5 items-center justify-center rounded-[0.3125rem] bg-raised text-[0.6875rem] font-medium text-fg">
            {workspace[0]}
          </span>
        ),
      }}
      nav={productNav(nav)}
      activeId={active}
      searchPlaceholder="Search..."
      searchShortcut="⌘K"
      user={{ name: userName, initials: "AM" }}
      sidebarFooter={
        footer && (
          <>
            <ShellPromoCard promo={footer.promo} />
            <ShellProgressCard p={footer.progress} />
          </>
        )
      }
      sidebarPadding="0 10px"
      navGap={14}
      {...rest}
    >
      {children}
    </AppShell>
  );
}

/** Footer copy used by most recordings. */
export const defaultFooter = (workspace: string): ProductFooter => ({
  promo: { tab: `New in ${workspace}`, eyebrow: `New in ${workspace}`, title: "Shared folders", link: "Full changelog" },
  progress: { title: "Getting started", percent: 13, status: "13% done", cta: "Great start!" },
});
