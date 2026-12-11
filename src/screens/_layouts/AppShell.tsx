/**
 * AppShell: sidebar + content card (+ optional right panel).
 * Reuses: lucide-react icons, @/components/avatar (Avatar), @/components/kbd is intentionally inlined (tiny).
 *
 * SCALE: screen recordings are captured at 894x558 CSS px but show a UI designed at ~1.5x (button 32px, text 14px
 * render as 19px / 8.2px). Every layout therefore renders its root at the NATIVE size (1526x952) with CSS
 * `zoom: 0.586`, so existing components (Button, Avatar, ...) keep their real sizes and still match the recording.
 * Design screens in NATIVE px: native = recording CSS px / 0.586 = full-res frame px * 0.853.
 * Portalled overlays (menus, tooltips) render outside the zoomed root at 1:1; that is acceptable for static stories.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { ChevronDown, ChevronRight, PanelLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/avatar";
import { useScreenLayout } from "./layout-context";

/** Zoom factor applied to every screen root (~894 / 1526). */
export const SCREEN_ZOOM = 0.586;
/** Native (pre-zoom) stage size. */
export const SCREEN_NATIVE = { width: 1526, height: 952 } as const;

/** Viewport width (px) below which a stage screen switches itself to `fluid` real size (about the 894px recordings + margin). */
export const SCREEN_AUTO_FLUID_BELOW = 880;
/** Container width (px) below which a fluid screen shows the icon rail and stacks its right panel under the content. */
export const SCREEN_COMPACT_BELOW = 768;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** True when the frame is too narrow for sidebar + content side by side (container width when `fluid`, else the auto-fluid viewport). */
function useShellCompact(ref: { current: HTMLElement | null }, fluid: boolean) {
  const [compact, setCompact] = useState(false);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (fluid) {
      const ro = new ResizeObserver(([e]) => setCompact(e.contentRect.width < SCREEN_COMPACT_BELOW));
      ro.observe(el);
      return () => ro.disconnect();
    }
    const mq = window.matchMedia(`(max-width: ${SCREEN_AUTO_FLUID_BELOW - 1}px)`);
    const on = () => setCompact(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [ref, fluid]);
  return compact;
}

/** Root class + style that every screen layout uses to render at native size scaled into the 894x558 stage. */
export const screenRootClass = "relative box-border overflow-hidden bg-page text-fg [font-size:14px] [line-height:20px]";
export const screenRootStyle: CSSProperties = {
  zoom: SCREEN_ZOOM,
  width: SCREEN_NATIVE.width,
  height: SCREEN_NATIVE.height,
};

export interface AppNavItem {
  /** Stable id (used by `activeId` / `onNavigate`). */
  id: string;
  /** Visible label. Also the accessible name when collapsed. */
  label: string;
  /** Leading icon (18px lucide icon). */
  icon?: ReactNode;
  /** Trailing content (badge, count). */
  trailing?: ReactNode;
}

export interface AppNavSection {
  /** Stable id. */
  id: string;
  /** Muted section heading. Omit for an unlabeled section. */
  label?: string;
  /** Items of the section. */
  items: AppNavItem[];
}

export interface AppShellUser {
  /** Full name. */
  name: string;
  /** Overrides the avatar initials. */
  initials?: string;
  /** Called when the profile row is clicked. */
  onClick?: () => void;
}

export interface AppShellBrand {
  /** Workspace name. */
  name: string;
  /** Workspace mark (defaults to a workspace Avatar from the name). */
  icon?: ReactNode;
  /** Called when the switcher is clicked. */
  onClick?: () => void;
}

/** UI text of the frame, so it can be translated. */
export interface AppShellLabels {
  /** Accessible name of the sidebar. */
  sidebar: string;
  /** Accessible name of the sidebar toggle button. */
  toggleSidebar: string;
  /** Accessible name of the main navigation. */
  primary: string;
  /** Accessible name of the right panel. */
  details: string;
}

const defaultLabels: AppShellLabels = { sidebar: "Sidebar", toggleSidebar: "Toggle sidebar", primary: "Primary", details: "Details" };

export interface AppShellProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Override the frame's UI text. */
  labels?: Partial<AppShellLabels>;
  /** Called when the sidebar toggle button is pressed. */
  onToggleSidebar?: () => void;
  /**
   * Fill the parent (width/height 100%) at real size instead of the fixed 1526x952 stage scaled with CSS zoom.
   * Use it when the screen is the app itself and not a picture of one.
   */
  fluid?: boolean;
  /** Workspace switcher in the sidebar header. Ignored when `sidebarHeader` is set. */
  brand?: AppShellBrand;
  /** Replaces the brand row (SettingsLayout puts its back link here). */
  sidebarHeader?: ReactNode;
  /** Navigation sections. */
  nav: AppNavSection[];
  /** Id of the active item. */
  activeId?: string;
  /** Called with an item id when it is chosen. */
  onNavigate?: (id: string) => void;
  /** Search field placeholder; the field is hidden when omitted. */
  searchPlaceholder?: string;
  /** Shortcut hint inside the search field. */
  searchShortcut?: string;
  /** Called when the search field is activated. */
  onSearch?: () => void;
  /** Content pinned to the bottom of the sidebar, above the profile row (promo / progress cards). */
  sidebarFooter?: ReactNode;
  /** Signed-in user shown at the bottom of the sidebar. */
  user?: AppShellUser;
  /** Icon-only sidebar rail (used by ChatLayout). */
  collapsed?: boolean;
  /** Flat variant: no bordered card around the content, a top bar sits above it instead. */
  flat?: boolean;
  /** Top bar content (flat variant: left side, e.g. a title dropdown; card variant: shown only when provided). */
  header?: ReactNode;
  /** Top bar right side. */
  headerActions?: ReactNode;
  /** Optional right-hand panel (rendered as its own rounded panel next to the content). */
  aside?: ReactNode;
  /** Width of `aside` in native px. Default 300. */
  asideWidth?: number;
  /** Main content. Scrolls vertically. */
  children?: ReactNode;
  /** Sidebar padding as a CSS `padding` value in native px (e.g. `"0 10px"`). Defaults to 8px 10px (4px when `collapsed`). */
  sidebarPadding?: CSSProperties["padding"];
  /** Gap in native px between the navigation sections in the sidebar. Defaults to 20 (4 when `collapsed`). */
  navGap?: number;
  /** Height in native px of the top bar shown when `header` / `headerActions` are given. Defaults to 40. */
  headerHeight?: number;
  /** Extra classes for the root (overrides the native size if needed). */
  className?: string;
  /** Extra classes for the scrolling content area. */
  contentClassName?: string;
}

const row =
  "group/nav flex h-8 w-full items-center gap-2 rounded-md px-1.5 text-left text-[0.875rem] text-muted transition-colors duration-150 " +
  "hover:bg-white/[0.04] hover:text-fg data-[active=true]:bg-surface data-[active=true]:text-fg [&_svg]:size-[1.125rem] [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";

/** Sidebar navigation list shared by AppShell and SettingsLayout. */
export function AppNav({
  label = "Primary",
  sections,
  activeId,
  onNavigate,
  collapsed,
  gap,
}: {
  /** Accessible name of the navigation. */
  label?: string;
  sections: AppNavSection[];
  activeId?: string;
  onNavigate?: (id: string) => void;
  collapsed?: boolean;
  /** Gap in px between sections (default 20; ignored when collapsed). */
  gap?: number;
}) {
  return (
    <nav aria-label={label} className={cn("flex flex-col", collapsed ? "items-center gap-1" : "gap-5")} style={!collapsed && gap !== undefined ? { gap } : undefined}>
      {sections.map((s) => (
        <div key={s.id} className={cn("flex flex-col", collapsed ? "items-center gap-1" : "gap-px")}>
          {s.label && !collapsed && <div className="px-2 pb-1 pt-0.5 text-[0.8125rem] text-subtle">{s.label}</div>}
          {s.items.map((it) => (
            <button
              key={it.id}
              type="button"
              data-active={it.id === activeId}
              aria-current={it.id === activeId ? "page" : undefined}
              aria-label={collapsed ? it.label : undefined}
              title={collapsed ? it.label : undefined}
              onClick={() => onNavigate?.(it.id)}
              className={cn(row, collapsed && "size-7 justify-center px-0")}
            >
              {it.icon}
              {!collapsed && <span className="min-w-0 flex-1 truncate">{it.label}</span>}
              {!collapsed && it.trailing}
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}

/**
 * Application frame: sidebar (brand, search, nav, footer, profile) + content card + optional right panel.
 * Used by screens: app-shell, app-shell-flat, settings-* (via SettingsLayout), onboarding-* (via OnboardingLayout),
 * ai-chat-* / agent-* (via ChatLayout, `collapsed`).
 */
export function AppShell({
  brand,
  sidebarHeader,
  nav,
  activeId,
  onNavigate,
  searchPlaceholder,
  searchShortcut,
  onSearch,
  sidebarFooter,
  user,
  collapsed,
  flat,
  header,
  headerActions,
  aside,
  asideWidth = 300,
  sidebarPadding,
  navGap,
  headerHeight,
  children,
  className,
  contentClassName,
  labels,
  onToggleSidebar,
  fluid: fluidProp,
  style,
  ...rest
}: AppShellProps) {
  const t = { ...defaultLabels, ...labels };
  const layout = useScreenLayout();
  const fluid = fluidProp ?? layout.fluid ?? false;
  const ref = useRef<HTMLDivElement>(null);
  const compact = useShellCompact(ref, fluid);
  const rail = collapsed || compact;
  return (
    <div
      {...rest}
      ref={ref}
      className={cn(
        screenRootClass,
        "@container flex gap-0 pl-0",
        flat ? "pr-0" : "py-2 pr-2.5",
        fluid ? "h-full w-full" : "max-[879px]:!h-dvh max-[879px]:!w-full max-[879px]:![zoom:1]",
        className,
      )}
      style={fluid ? style : { ...screenRootStyle, ...style }}
    >
      <aside
        aria-label={t.sidebar}
        className={cn(
          "flex shrink-0 flex-col",
          rail ? "w-[3.1875rem] items-center" : "w-[18rem]",
          sidebarPadding === undefined && (rail ? "px-0 py-1" : "px-2.5 py-2"),
        )}
        style={sidebarPadding === undefined ? undefined : { padding: sidebarPadding }}
      >
        {rail ? (
          <div className="mb-3 mt-0.5">
            {brand?.icon ?? (brand && <Avatar name={brand.name} kind="workspace" size="xs" />)}
          </div>
        ) : (
          <div className="mb-3 flex h-8 items-center justify-between">
            {sidebarHeader ?? (
              <button
                type="button"
                onClick={brand?.onClick}
                className="flex h-8 items-center gap-2 rounded-md px-1 text-[0.9375rem] font-semibold text-fg hover:bg-white/[0.04]"
              >
                {brand?.icon ?? (brand && <Avatar name={brand.name} kind="workspace" size="xs" />)}
                {brand?.name}
                <ChevronDown className="size-3.5 text-subtle" />
              </button>
            )}
            <button
              type="button"
              aria-label={t.toggleSidebar}
              onClick={onToggleSidebar}
              className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"
            >
              <PanelLeft className="size-[1.125rem] stroke-[1.5]" />
            </button>
          </div>
        )}
        {searchPlaceholder !== undefined && (
          <button
            type="button"
            onClick={onSearch}
            aria-label={rail ? searchPlaceholder : undefined}   // expanded: the visible text is the accessible name
            className={cn(
              "mb-3 flex items-center rounded-lg bg-surface text-[0.9375rem] text-subtle transition-colors hover:bg-raised",
              rail ? "size-8 justify-center" : "h-8 w-full gap-2 px-2.5",
            )}
          >
            <SearchGlyph />
            {!rail && (
              <>
                <span className="flex-1 text-left">{searchPlaceholder}</span>
                {searchShortcut && (
                  <kbd className="rounded-sm bg-raised px-1.5 text-[0.75rem] leading-[1.125rem] text-subtle">{searchShortcut}</kbd>
                )}
              </>
            )}
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <AppNav label={t.primary} sections={nav} activeId={activeId} onNavigate={onNavigate} collapsed={rail} gap={navGap} />
        </div>
        {!rail && sidebarFooter && <div className="mb-1 flex flex-col gap-1.5">{sidebarFooter}</div>}
        {user && (
          <button
            type="button"
            onClick={user.onClick}
            aria-label={rail ? `${user.initials ?? ""} ${user.name}`.trim() : undefined}   // expanded: the visible name is the accessible name; rail: starts with the visible initials
            className={cn(
              "flex h-9 items-center gap-2 rounded-md text-[0.875rem] text-fg hover:bg-white/[0.04]",
              rail ? "mt-auto justify-center" : "w-full px-1",
            )}
          >
            <Avatar name={user.name} initials={user.initials} size="xs" />
            {!rail && (
              <>
                <span className="flex-1 truncate text-left">{user.name}</span>
                <ChevronDown className="size-3.5 text-subtle" />
              </>
            )}
          </button>
        )}
      </aside>

      <div className={cn("flex min-w-0 flex-1 @max-3xl:flex-col", !flat && "gap-2")}>
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            !flat && "overflow-hidden rounded-xl border border-line-strong bg-sunken",
          )}
        >
          {(header || headerActions) && (
            <div className="flex h-10 shrink-0 items-center justify-between px-3" style={headerHeight === undefined ? undefined : { height: headerHeight }}>
              <div className="flex min-w-0 items-center gap-1">{header}</div>
              <div className="flex items-center gap-1">{headerActions}</div>
            </div>
          )}
          <main className={cn("@container/main min-h-0 flex-1 overflow-y-auto", contentClassName)}>{children}</main>
        </div>
        {aside && (
          <aside
            aria-label={t.details}
            style={{ width: asideWidth }}
            className={cn("shrink-0 overflow-hidden @max-3xl:!w-full @max-3xl:max-h-[45%] @max-3xl:overflow-y-auto", !flat && "rounded-xl border border-line-strong bg-[#161618]")}
          >
            {aside}
          </aside>
        )}
      </div>
    </div>
  );
}

function SearchGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-[1.125rem] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

/** Right-chevron helper used by sidebar cards. */
export const NavChevron = ChevronRight;
