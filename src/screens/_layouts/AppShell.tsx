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
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronDown, ChevronRight, PanelLeft } from "lucide-react";
import { cn } from "@/lib/cn";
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
  /** Open state of a menu the switcher controls; when set, the switcher announces it (`aria-haspopup`, `aria-expanded`). */
  expanded?: boolean;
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
  /** Accessible name of the sidebar resize handle (`resizable`). */
  resizeSidebar: string;
  /** Accessible name of the right panel resize handle (`resizable`). */
  resizeAside: string;
}

const defaultLabels: AppShellLabels = {
  sidebar: "Sidebar",
  toggleSidebar: "Collapse sidebar",
  primary: "Primary",
  details: "Details",
  resizeSidebar: "Resize sidebar",
  resizeAside: "Resize panel",
};

/** Initials of a name ("Alex Morgan" → "AM"). */
function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/** Default workspace mark: a small tile with the workspace initial. */
function BrandTile({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-[18.75px] shrink-0 items-center justify-center rounded-[5px] bg-[#2a2a2e] text-[11.13px] font-medium leading-none text-white/90 [box-shadow:0_0_0_0.5px_rgba(0,0,0,0.08),0_1px_1px_0_rgba(0,0,0,0.12)] light:bg-[#fff]",
        className,
      )}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Signed-in user mark: initials on an accent-tinted circle. */
function UserMark({ initials }: { initials: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex size-[22.25px] shrink-0 items-center justify-center rounded-[53px] bg-[#4fb0fe]/16 pt-[1.5px] text-[10.07px] font-medium leading-none text-[#4fb0fe] light:bg-[#0060e2]/8 light:text-[#005bb0]"
    >
      {initials}
    </span>
  );
}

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
  /** Open state of a dialog the search field opens; when set, the field announces it (`aria-haspopup`, `aria-expanded`). */
  searchExpanded?: boolean;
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
  /** Sidebar padding as a CSS `padding` value in native px (e.g. `"0 10px"`). Defaults to 1px 9.5px 1px 10.25px (4px when `collapsed`). */
  sidebarPadding?: CSSProperties["padding"];
  /** Gap in native px between the navigation sections in the sidebar. Defaults to 10.25 (4 when `collapsed`). */
  navGap?: number;
  /** Gap in native px between the search field and the navigation. Defaults to 12.75. */
  searchGap?: number;
  /** Space in native px between a navigation section label and its first item. Defaults to 4.5. */
  navLabelGap?: number;
  /** Height in native px of the top bar shown when `header` / `headerActions` are given. Defaults to 40. */
  headerHeight?: number;
  /** Extra classes for the root (overrides the native size if needed). */
  className?: string;
  /** Extra classes for the scrolling content area. */
  contentClassName?: string;
  /** Extra classes for the right panel (`aside`). */
  asideClassName?: string;
  /**
   * Adds drag handles (role `separator`, arrow keys too) on the sidebar's and the right panel's inner edges that resize them.
   * Off by default.
   */
  resizable?: boolean;
  /** Called with the new sidebar width in native px while it is resized (`resizable`). */
  onSidebarResize?: (width: number) => void;
  /** Called with the new right panel width in native px while it is resized (`resizable`). */
  onAsideResize?: (width: number) => void;
  /** Layer drawn over the whole frame, inside its zoom (menus and dialogs the screen opens). Position it absolutely. */
  overlay?: ReactNode;
  /** Also show the sidebar toggle in the icon rail, so a collapsed sidebar can be expanded again. Off by default. */
  railToggle?: boolean;
}

/** Native px of the expanded sidebar. */
const SIDEBAR_WIDTH = 288.5;
const SIDEBAR_MIN = 220;
const SIDEBAR_MAX = 420;
const ASIDE_MIN = 280;
const ASIDE_MAX = 640;
const RESIZE_STEP = 16;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A vertical drag handle that reports a new width (pointer drag and arrow keys). */
function ResizeHandle({
  label,
  value,
  min,
  max,
  dir,
  onResize,
  className,
  style,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  /** 1 when dragging right grows the width, -1 when dragging left does. */
  dir: 1 | -1;
  onResize: (w: number) => void;
  className?: string;
  style?: CSSProperties;
}) {
  const start = useRef<{ x: number; w: number; z: number } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    start.current = { x: e.clientX, w: value, z: el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    onResize(clamp(s.w + (dir * (e.clientX - s.x)) / s.z, min, max));
  };
  const onPointerUp = () => {
    start.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    onResize(clamp(value + d * dir * RESIZE_STEP, min, max));
  };
  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuenow={Math.round(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      className={cn(
        "absolute z-10 w-[12.75px] cursor-col-resize touch-none outline-none focus-visible:bg-[#4fb0fe]/20",
        className,
      )}
      style={style}
    />
  );
}

const row =
  "group/nav flex h-[31.75px] w-full items-center gap-[8.5px] rounded-[8.5px] px-[6.75px] text-left text-[13.77px] text-white/62 transition-colors " +
  "outline-none focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60 not-data-[active=true]:hover:bg-white/5 hover:text-white/90 " +
  "data-[active=true]:bg-white/8 light:data-[active=true]:bg-black/[0.055] data-[active=true]:font-medium data-[active=true]:text-white/90 " +
  "[&_svg]:size-[17px] [&_svg]:shrink-0 [&_svg]:stroke-[1.5] [&>svg]:text-white/50 data-[active=true]:[&>svg]:text-white/90";

/** Sidebar navigation list shared by AppShell and SettingsLayout. */
export function AppNav({
  label = "Primary",
  sections,
  activeId,
  onNavigate,
  collapsed,
  gap,
  labelGap,
}: {
  /** Accessible name of the navigation. */
  label?: string;
  sections: AppNavSection[];
  activeId?: string;
  onNavigate?: (id: string) => void;
  collapsed?: boolean;
  /** Gap in px between sections (default 10.25; ignored when collapsed). */
  gap?: number;
  /** Space in px under a section label (default 4.5). */
  labelGap?: number;
}) {
  return (
    <nav aria-label={label} className={cn("flex flex-col", collapsed ? "items-center gap-1" : "gap-[10.25px]")} style={!collapsed && gap !== undefined ? { gap } : undefined}>
      {sections.map((s) => (
        <div key={s.id} className={cn("flex flex-col", collapsed && "items-center gap-1")}>
          {s.label && !collapsed && (
            <div
              className="px-[6.75px] pb-[4.5px] pt-[6.75px] text-[13.24px] leading-[17px] text-white/50 light:text-black/60"
              style={labelGap === undefined ? undefined : { paddingBottom: labelGap }}
            >
              {s.label}
            </div>
          )}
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
              {!collapsed && <span className="mt-[2.5px] min-w-0 flex-1 truncate">{it.label}</span>}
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
  searchExpanded,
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
  searchGap,
  navLabelGap,
  headerHeight,
  children,
  className,
  contentClassName,
  asideClassName,
  resizable,
  onSidebarResize,
  onAsideResize,
  overlay,
  railToggle,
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
  const [sideW, setSideW] = useState(SIDEBAR_WIDTH);
  const [asideW, setAsideW] = useState<number | null>(null);
  const asideWidthNow = asideW ?? asideWidth;
  const handles = resizable && !compact;
  const brandMark = brand ? (brand.icon ?? <BrandTile name={brand.name} />) : null;
  const userInitials = user ? (user.initials ?? initialsOf(user.name)) : "";
  return (
    <div
      {...rest}
      ref={ref}
      className={cn(
        screenRootClass,
        "@container flex gap-0 pl-0",
        flat ? "pr-0" : "py-[8.5px] pr-[8.5px]",
        fluid ? "h-full w-full" : "max-[879px]:!h-dvh max-[879px]:!w-full max-[879px]:![zoom:1]",
        className,
      )}
      style={fluid ? style : { ...screenRootStyle, ...style }}
    >
      <aside
        aria-label={t.sidebar}
        className={cn(
          "flex shrink-0 flex-col overflow-hidden transition-[width] duration-[420ms] ease-out-quint",
          rail ? "w-[3.1875rem] items-center" : !handles && "w-[288.5px]",
          sidebarPadding === undefined && (rail ? "px-0 py-1" : flat ? "pb-[11px] pl-[10.25px] pr-[11px] pt-[9.5px]" : "py-px pl-[10.25px] pr-[9.5px]"),
        )}
        style={{ ...(handles && !rail ? { width: sideW } : null), ...(sidebarPadding === undefined ? null : { padding: sidebarPadding }) }}
      >
        {rail ? (
          <div className="mb-3 mt-0.5 flex flex-col items-center gap-2">
            {brandMark}
            {railToggle && (
              <button
                type="button"
                aria-label={t.toggleSidebar}
                aria-expanded={false}
                onClick={onToggleSidebar}
                className="inline-flex size-[29.75px] items-center justify-center rounded-[8.5px] text-white/50 outline-none transition-colors hover:bg-white/5 hover:text-white/90 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
              >
                <PanelLeft className="size-[17px] stroke-[1.5]" />
              </button>
            )}
          </div>
        ) : (
          <div className="mb-[12px] flex h-[31.5px] shrink-0 items-center justify-between">
            {sidebarHeader ?? (
              <button
                type="button"
                data-workspace-switcher=""
                aria-haspopup={brand?.expanded === undefined ? undefined : "menu"}
                aria-expanded={brand?.expanded}
                onClick={brand?.onClick}
                className="flex h-[31.5px] items-center rounded-[8.5px] pl-[6.75px] pr-[6px] text-[14.83px] font-medium text-white/90 outline-none hover:bg-white/5 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
              >
                {brandMark}
                <span className="ml-[7.75px]">{brand?.name}</span>
                <ChevronDown className="ml-[6px] size-[13.65px] text-white/28" />
              </button>
            )}
            <button
              type="button"
              aria-label={t.toggleSidebar}
              aria-expanded={railToggle ? true : undefined}
              onClick={onToggleSidebar}
              className="inline-flex size-[29.75px] shrink-0 items-center justify-center rounded-[8.5px] text-white/50 outline-none transition-colors hover:bg-white/5 hover:text-white/90 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
            >
              <PanelLeft className="size-[17px] stroke-[1.5]" />
            </button>
          </div>
        )}
        {searchPlaceholder !== undefined && (
          <button
            type="button"
            onClick={onSearch}
            aria-haspopup={searchExpanded === undefined ? undefined : "dialog"}
            aria-expanded={searchExpanded}
            aria-label={rail ? searchPlaceholder : undefined}   // expanded: the visible text is the accessible name
            className={cn(
              "flex shrink-0 items-center rounded-[8.5px] bg-surface text-[13.77px] text-white/50 light:text-black/60 outline-none ring-card transition-[color,box-shadow] hover:text-white/62",
              "hover:[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.16),0_1px_2px_0_rgba(0,0,0,0.4)] focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60",
              rail ? "mb-3 size-8 justify-center" : "mb-[12.75px] h-[31.5px] w-full gap-[8.5px] pl-[8.5px] pr-[6px]",
            )}
            style={!rail && searchGap !== undefined ? { marginBottom: searchGap } : undefined}
          >
            <SearchGlyph />
            {!rail && (
              <>
                <span className="flex-1 truncate text-left">{searchPlaceholder}</span>
                {searchShortcut && (
                  <kbd className="rounded-[4.25px] px-[4.6px] font-sans text-[11.66px] leading-[14.5px] text-white/50 light:text-black/60 ring-inset">{searchShortcut}</kbd>
                )}
              </>
            )}
          </button>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <AppNav label={t.primary} sections={nav} activeId={activeId} onNavigate={onNavigate} collapsed={rail} gap={navGap} labelGap={navLabelGap} />
        </div>
        {!rail && sidebarFooter && <div className="mb-[7.75px] flex shrink-0 flex-col gap-[9.5px]">{sidebarFooter}</div>}
        {user && (
          <button
            type="button"
            onClick={user.onClick}
            aria-label={rail ? `${user.initials ?? ""} ${user.name}`.trim() : undefined}   // expanded: the visible name is the accessible name; rail: starts with the visible initials
            className={cn(
              "flex h-[35.75px] shrink-0 items-center gap-[7.75px] rounded-[8.5px] text-[13.77px] font-medium text-white/90 outline-none hover:bg-white/5 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60",
              rail ? "mt-auto justify-center px-[6.75px]" : "w-full pl-[6.75px] pr-[6px]",
            )}
          >
            <UserMark initials={userInitials} />
            {!rail && (
              <>
                <span className="mt-[2.5px] flex-1 truncate text-left">{user.name}</span>
                <ChevronDown className="size-[13.65px] text-white/28" />
              </>
            )}
          </button>
        )}
      </aside>

      <div className={cn("flex min-w-0 flex-1 @max-3xl:flex-col", !flat && "gap-[4.25px]")}>
        <div
          className={cn(
            "flex min-w-0 flex-1 flex-col",
            !flat && "overflow-hidden rounded-[12.75px] border-[0.5px] border-white/8 bg-sunken",
          )}
        >
          {(header || headerActions) && (
            <div
              className={cn("flex shrink-0 items-center justify-between", flat ? "h-[51.25px] bg-sunken pl-[11px] pr-[13.75px]" : "h-10 px-3")}
              style={headerHeight === undefined ? undefined : { height: headerHeight }}
            >
              <div className="flex min-w-0 items-center gap-1">{header}</div>
              <div className={cn("flex items-center", flat ? "gap-[1.75px]" : "gap-1")}>{headerActions}</div>
            </div>
          )}
          <main className={cn("@container/main min-h-0 flex-1 overflow-y-auto", flat && "bg-sunken", contentClassName)}>{children}</main>
        </div>
        {aside && (
          <aside
            aria-label={t.details}
            style={{ width: asideWidthNow }}
            className={cn(
              "shrink-0 overflow-hidden @max-3xl:!w-full @max-3xl:max-h-[45%] @max-3xl:overflow-y-auto",
              flat ? "bg-sunken" : "rounded-[12.75px] border-[0.5px] border-white/8 bg-sunken",
              asideClassName,
            )}
          >
            {aside}
          </aside>
        )}
      </div>
      {handles && !rail && (
        <ResizeHandle
          label={t.resizeSidebar}
          value={sideW}
          min={SIDEBAR_MIN}
          max={SIDEBAR_MAX}
          dir={1}
          onResize={(w) => {
            setSideW(w);
            onSidebarResize?.(w);
          }}
          className={flat ? (header || headerActions ? "bottom-0 top-[51.25px]" : "inset-y-0") : "inset-y-[8.5px]"}
          style={{ left: sideW - 6.75 }}
        />
      )}
      {handles && aside && (
        <ResizeHandle
          label={t.resizeAside}
          value={asideWidthNow}
          min={ASIDE_MIN}
          max={ASIDE_MAX}
          dir={-1}
          onResize={(w) => {
            setAsideW(w);
            onAsideResize?.(w);
          }}
          className={flat ? (header || headerActions ? "bottom-0 top-[51.25px]" : "inset-y-0") : "inset-y-[8.5px]"}
          style={{ right: (flat ? 0 : 8.5) + asideWidthNow + 6 - 12.75 }}
        />
      )}
      {overlay}
    </div>
  );
}

function SearchGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-[16.25px] shrink-0 text-white/28" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

/** Right-chevron helper used by sidebar cards. */
export const NavChevron = ChevronRight;
