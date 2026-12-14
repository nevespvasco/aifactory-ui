/**
 * SettingsLayout: AppShell whose sidebar is the settings sub-navigation (back link + grouped items) and whose
 * content card holds a centered column with a title, description and the page body.
 * Reuses: AppShell, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { AppShell, type AppNavSection, type AppShellProps } from "./AppShell";
import { translateNav, type ScreenShell } from "./shell";

export interface SettingsLayoutProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /**
   * App wiring of the sidebar (see `ScreenShell`): search, `onSearch`, `onToggleSidebar`, `user`, `labels`, `fluid`,
   * `navLabels` / `sectionLabels` (translated by the ids of `groups`). Nav ids here are the page keys, not labels.
   * Wins over the matching props below (`user`, `searchPlaceholder`, `searchShortcut`); `onNavigate` of both is called.
   * `brandIcon` / `onBrandClick` do not apply (the sidebar header is the back link).
   */
  shell?: ScreenShell;
  /** Navigation groups (e.g. Personal / Workspace). Item ids are the `activeKey` values. */
  groups: AppNavSection[];
  /** Id of the active settings page. */
  activeKey: string;
  /** Called with an item id when it is chosen. */
  onNavigate?: (key: string) => void;
  /** Heading of the page. Hidden when omitted. */
  title?: ReactNode;
  /** Muted line under the heading. */
  description?: ReactNode;
  /** Title in the sidebar header next to the back arrow. Default "Settings". */
  backLabel?: string;
  /** Spoken after `backLabel` to say where the back link goes ("Settings, back to app"). Default "back to app". */
  backHint?: string;
  /** Called by the back link. */
  onBack?: () => void;
  /** Adds a drag handle on the sidebar's inner edge (see AppShell `resizable`). Off by default. */
  resizable?: boolean;
  /** Called with the new sidebar width in native px while it is resized (`resizable`). */
  onSidebarResize?: (width: number) => void;
  /** Search field placeholder in the sidebar. Hidden when omitted. */
  searchPlaceholder?: string;
  /** Shortcut hint in the search field. */
  searchShortcut?: string;
  /** Profile row at the bottom of the sidebar. */
  user?: AppShellProps["user"];
  /** Width of the centered content column in native px. Default 648. */
  contentWidth?: number;
  /** Page body (sections, cards, forms). */
  children?: ReactNode;
  /** Extra classes on the root. */
  className?: string;
}

/** Settings page frame. Used by screens: settings-general (and every settings-* screen). */
export function SettingsLayout({
  shell,
  groups,
  activeKey,
  onNavigate,
  title,
  description,
  backLabel = "Settings",
  backHint = "back to app",
  onBack,
  resizable,
  onSidebarResize,
  searchPlaceholder,
  searchShortcut,
  user,
  contentWidth = 648,
  children,
  className,
  ...rest
}: SettingsLayoutProps) {
  const shortcut = shell?.searchShortcut === undefined ? searchShortcut : shell.searchShortcut || undefined;
  const navigate = onNavigate || shell?.onNavigate ? (key: string) => (onNavigate?.(key), shell?.onNavigate?.(key)) : undefined;
  return (
    <AppShell
      {...rest}
      className={className}
      labels={shell?.labels}
      fluid={shell?.fluid}
      resizable={resizable}
      onSidebarResize={onSidebarResize}
      onSearch={shell?.onSearch}
      onToggleSidebar={shell?.onToggleSidebar}
      sidebarHeader={
        <button
          type="button"
          onClick={onBack}
          aria-label={`${backLabel}, ${backHint}`}
          className="group/back flex h-[31.5px] items-center gap-[6px] rounded-[8.5px] pl-[4.25px] pr-[8.5px] text-[14.83px] font-medium text-white outline-none transition-colors hover:bg-white/5 focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60"
        >
          <ChevronLeft className="size-[16.25px] stroke-[1.5] text-white/50 transition-[translate] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/back:-translate-x-[3.4px]" />
          {backLabel}
        </button>
      }
      searchGap={23.85}
      navGap={11.95}
      navLabelGap={2.8}
      nav={translateNav(groups, shell)}
      activeId={activeKey}
      onNavigate={navigate}
      searchPlaceholder={shell?.searchPlaceholder ?? searchPlaceholder}
      searchShortcut={shortcut}
      user={shell?.user ?? user}
    >
      <div className={cn("mx-auto flex flex-col pb-8 pt-[49.5px] @max-[42.5rem]/main:px-4")} style={{ width: contentWidth, maxWidth: "100%" }}>
        {title && <h1 className="text-[25.43px] font-medium leading-[32px] tracking-[-0.254px] text-white">{title}</h1>}
        {description && <p className="mt-[6px] text-[13.77px] leading-[19.25px] text-white/62">{description}</p>}
        <div className={cn(title && "mt-[27px]", "flex flex-col gap-[38px]")}>{children}</div>
      </div>
    </AppShell>
  );
}

/** Titled block inside a settings page (heading + optional description + body). */
export function SettingsSection({
  title,
  description,
  children,
  className,
  ...rest
}: Omit<HTMLAttributes<HTMLElement>, "title"> & {
  /** Section heading. */
  title?: ReactNode;
  /** Muted explanation under the heading. */
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section {...rest} className={cn("flex flex-col", description ? "gap-[12.6px]" : "gap-[15.1px]", className)}>
      {(title || description) && (
        <div className="flex flex-col gap-[3.75px]">
          {title && <h2 className="text-[14.83px] font-medium leading-[18.5px] text-white">{title}</h2>}
          {description && <p className="max-w-[40rem] text-[13.77px] leading-[21.3px] text-white/50 light:text-black/60">{description}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Rounded card holding settings rows separated by hairlines. Pass `aria-label` to render it as a named region. */
export function SettingsCard({ children, className, ...rest }: HTMLAttributes<HTMLElement>) {
  const Tag = rest["aria-label"] || rest["aria-labelledby"] ? "section" : "div";
  return (
    <Tag
      {...rest}
      className={cn(
        "rounded-[12.75px] bg-surface ring-card [&>*+*]:inset-shadow-[0_0.5px_0_0] [&>*+*]:inset-shadow-white/8",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** One row of a SettingsCard: label + hint on the left, control on the right. */
export function SettingsRow({
  label,
  hint,
  children,
  className,
  as: Tag = "div",
  ...rest
}: Omit<HTMLAttributes<HTMLElement>, "title"> & {
  /** Row title. */
  label: ReactNode;
  /** Muted helper text. */
  hint?: ReactNode;
  /** Control rendered on the right. */
  children?: ReactNode;
  /** Element of the row: `label` when the row wraps an input, so pressing the text focuses it. Default `div`. */
  as?: "div" | "label";
}) {
  return (
    <Tag {...rest} className={cn("flex min-h-[63.7px] items-center justify-between gap-6 py-2 pl-[17px] pr-[12.4px]", className)}>
      <div className="min-w-0">
        <b className="block text-[13.77px] font-medium leading-[1.4] text-white">{label}</b>
        {hint && <small className="block text-[12.71px] leading-[1.4] text-white/50 light:text-black/60">{hint}</small>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </Tag>
  );
}
