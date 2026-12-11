/**
 * Wiring that every screen frame shares: how the app plugs navigation, search, the signed-in user, translated sidebar
 * text and `fluid` into the AppShell. Frames (AgentFrame, ProductApp, ...) call `shellProps` / `translateNav`.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { AppNavSection, AppShellBrand, AppShellLabels, AppShellProps, AppShellUser } from "./AppShell";

/** What the app plugs into a screen's sidebar frame. Every field is optional; defaults reproduce the recording. */
export interface ScreenShell {
  /** Called with the nav item id (the English label unless the screen documents otherwise) when a sidebar item is pressed. */
  onNavigate?: (id: string) => void;
  /** Called when the search field is pressed. */
  onSearch?: () => void;
  /** Called when the sidebar toggle is pressed. */
  onToggleSidebar?: () => void;
  /** Signed-in user shown in the sidebar footer. Defaults to the demo user. */
  user?: AppShellUser;
  /** Workspace chip icon and click handler; its name comes from the screen's brand/workspace prop. */
  brandIcon?: ReactNode;
  onBrandClick?: () => void;
  /** Search field text; "Search..." by default. */
  searchPlaceholder?: string;
  /** Keyboard hint inside the search field; "⌘K" by default, empty string hides it. */
  searchShortcut?: string;
  /** Translated sidebar item text by nav item id. */
  navLabels?: Record<string, string>;
  /** Translated sidebar section titles by section id. */
  sectionLabels?: Record<string, string>;
  /** Accessible names of the frame (sidebar, toggle, navigation, details). */
  labels?: Partial<AppShellLabels>;
  /** Render at real size filling the parent, without the fixed stage and CSS zoom. */
  fluid?: boolean;
  /** Called when the link row of the sidebar promo card ("Full changelog") is pressed. */
  onPromoClick?: () => void;
  /** Called when the close control of the sidebar promo card is pressed. */
  onPromoDismiss?: () => void;
  /** Called when the sidebar progress card ("Getting started") is pressed. */
  onProgressClick?: () => void;
  /** Translated text of the promo card; `dismiss` is the accessible name of its close control. */
  promoLabels?: { dismiss?: string };
}

export const DEFAULT_SHELL_USER: AppShellUser = { name: "Alex Morgan", initials: "AM" };

/** Props to spread on AppShell for a `shell` object. `brand` carries the screen's own workspace name/icon. */
export function shellProps(
  shell: ScreenShell = {},
  brand: { name: string; icon?: ReactNode },
  defaults: { user?: AppShellUser } = {},
): Pick<
  AppShellProps,
  "brand" | "onNavigate" | "onSearch" | "onToggleSidebar" | "labels" | "fluid" | "searchPlaceholder" | "searchShortcut" | "user"
> {
  return {
    brand: { name: brand.name, icon: shell.brandIcon ?? brand.icon, onClick: shell.onBrandClick } satisfies AppShellBrand,
    onNavigate: shell.onNavigate,
    onSearch: shell.onSearch,
    onToggleSidebar: shell.onToggleSidebar,
    labels: shell.labels,
    fluid: shell.fluid,
    searchPlaceholder: shell.searchPlaceholder ?? "Search...",
    searchShortcut: shell.searchShortcut === "" ? undefined : (shell.searchShortcut ?? "⌘K"),
    user: shell.user ?? defaults.user ?? DEFAULT_SHELL_USER,
  };
}

/** Props to spread on `ShellPromoCard` for a `shell` object. */
export function shellPromoProps(shell: ScreenShell = {}) {
  return { onClick: shell.onPromoClick, onDismiss: shell.onPromoDismiss, labels: shell.promoLabels };
}

/** Props to spread on `ShellProgressCard` for a `shell` object. */
export function shellProgressProps(shell: ScreenShell = {}) {
  return { onClick: shell.onProgressClick };
}

/** Applies `navLabels` / `sectionLabels` to sidebar sections without changing item ids. */
export function translateNav(nav: AppNavSection[], shell: ScreenShell = {}): AppNavSection[] {
  const { navLabels, sectionLabels } = shell;
  if (!navLabels && !sectionLabels) return nav;
  return nav.map((sec) => ({
    ...sec,
    label: sectionLabels?.[sec.id] ?? sec.label,
    items: sec.items.map((it) => ({ ...it, label: navLabels?.[it.id] ?? it.label })),
  }));
}

/** The ScreenShell fields that a layout `shell` object (which already carries `brand` / `nav`) may add on top of AppShell props. */
export type ScreenShellExtras = Pick<ScreenShell, "navLabels" | "sectionLabels" | "brandIcon" | "onBrandClick">;

/**
 * For layouts whose `shell` prop is an AppShell props bag (OnboardingLayout, ChatLayout, CenterChat): applies the
 * ScreenShell extras (`navLabels`, `sectionLabels`, `brandIcon`, `onBrandClick`) and returns plain AppShell props.
 * Returns the same props untouched when no extra is set.
 */
export function resolveLayoutShell<T extends { nav: AppNavSection[]; brand?: AppShellBrand } & ScreenShellExtras>(
  shell: T,
): Omit<T, keyof ScreenShellExtras> {
  const { navLabels, sectionLabels, brandIcon, onBrandClick, ...rest } = shell;
  if (!navLabels && !sectionLabels && !brandIcon && !onBrandClick) return rest;
  return {
    ...rest,
    nav: translateNav(rest.nav, { navLabels, sectionLabels }),
    brand: rest.brand && { ...rest.brand, icon: brandIcon ?? rest.brand.icon, onClick: onBrandClick ?? rest.brand.onClick },
  };
}

/** One breadcrumb step. Plain strings are accepted wherever a crumb is: the string is then both id and label. */
export interface ScreenCrumb {
  /** Stable id passed to `onSelect`. */
  id: string;
  /** Visible text. */
  label: string;
}

/** Normalises `string | { id, label }` crumbs. */
export function normalizeCrumbs(items: readonly (string | ScreenCrumb)[]): ScreenCrumb[] {
  return items.map((c) => (typeof c === "string" ? { id: c, label: c } : c));
}

/**
 * Breadcrumb trail used by the screens' headers: the last item is the current page. Items before it become buttons
 * only when `onSelect` is given; without it they render exactly as plain text.
 */
export function ScreenBreadcrumb({
  items,
  onSelect,
  label = "Breadcrumb",
  className,
  inline,
  grouped,
}: {
  /** Crumbs; strings use the string as id and label. */
  items: readonly (string | ScreenCrumb)[];
  /** Called with the crumb id and the crumb when a non-last crumb is pressed. */
  onSelect?: (id: string, crumb: ScreenCrumb) => void;
  /** Accessible name of the navigation. */
  label?: string;
  /** Extra classes on the `nav`. */
  className?: string;
  /** Render the crumbs without the `nav` wrapper, as siblings inside a flex row the caller already owns. */
  inline?: boolean;
  /** Original onboarding markup: every crumb (and its separator) wrapped in its own flex span. */
  grouped?: boolean;
}) {
  const crumbs = normalizeCrumbs(items);
  const Wrap = inline
    ? ({ children }: { children: ReactNode }) => <>{children}</>
    : ({ children }: { children: ReactNode }) => (
        <nav aria-label={label} className={cn("flex items-center gap-2 text-[0.875rem]", !grouped && "text-muted", className)}>
          {children}
        </nav>
      );
  return (
    <Wrap>
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        if (grouped)
          return (
            <span key={c.id} className="flex items-center gap-2">
              {i > 0 && <span className="text-faint">/</span>}
              {onSelect && !last ? (
                <button type="button" onClick={() => onSelect(c.id, c)} className="text-muted transition-colors hover:text-fg">
                  {c.label}
                </button>
              ) : (
                <span className={last ? "text-fg" : "text-muted"}>{c.label}</span>
              )}
            </span>
          );
        return [
          i > 0 && (
            <span key={`${c.id}-sep`} className="text-faint">
              /
            </span>
          ),
          onSelect && !last ? (
            <button key={c.id} type="button" onClick={() => onSelect(c.id, c)} className="transition-colors hover:text-fg">
              {c.label}
            </button>
          ) : (
            <span key={c.id} className={last ? "text-fg" : undefined}>
              {c.label}
            </span>
          ),
        ];
      })}
    </Wrap>
  );
}
