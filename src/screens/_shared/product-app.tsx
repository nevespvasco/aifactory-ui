/**
 * Shared chrome of the product screens (analytics, crm, files, kanban, ...): AppShell with a workspace mark, nav built
 * from lucide icons, and the "New in <workspace>" promo + "Getting started" progress cards pinned above the profile row.
 * Reuses: screens/_layouts AppShell, screens/app-shell (ShellPromoCard, ShellProgressCard), lucide-react.
 */
import type { ComponentType, ReactNode } from "react";
import { AppShell, shellProgressProps, shellPromoProps, shellProps, translateNav, useScreenLayout, type AppNavSection, type AppShellProps, type ScreenShell } from "../_layouts";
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
      icon: <it.icon />,
      trailing: it.count !== undefined ? <span className="text-[12.71px] tabular-nums text-subtle">{it.count}</span> : undefined,
    })),
  }));
}

export interface ProductFooter {
  promo: ShellPromo;
  progress: ShellProgress;
}

export interface ProductAppProps extends Omit<AppShellProps, "brand" | "nav" | "user" | "activeId" | "sidebarFooter"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translations, `fluid`. */
  shell?: ScreenShell;
  /** Workspace name. */
  workspace: string;
  /** Sidebar groups. */
  nav: ProductNavGroup[];
  /** Label of the active item. */
  active: string;
  /** Promo + progress cards above the profile; omit to hide. */
  footer?: ProductFooter;
  /** Signed-in user's name (overridden by `shell.user`). */
  userName?: string;
  children?: ReactNode;
}

/** AppShell preconfigured for the product screens. */
export function ProductApp({ shell, workspace, nav, active, footer, userName = "Alex Morgan", children, ...rest }: ProductAppProps) {
  const layout = useScreenLayout();
  return (
    <AppShell
      {...shellProps(
        shell,
        { name: workspace },
        { user: { name: userName, initials: "AM" } },
      )}
      nav={translateNav(productNav(nav), shell)}
      activeId={active}
      sidebarFooter={
        footer && (
          <>
            <ShellPromoCard promo={footer.promo} {...shellPromoProps(shell)} />
            <ShellProgressCard p={footer.progress} {...shellProgressProps(shell)} />
          </>
        )
      }
      resizable={layout.resizable}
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
