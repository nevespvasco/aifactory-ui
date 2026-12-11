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
  /** Called by the back link. */
  onBack?: () => void;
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
  onBack,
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
      onSearch={shell?.onSearch}
      onToggleSidebar={shell?.onToggleSidebar}
      sidebarHeader={
        <button
          type="button"
          onClick={onBack}
          className="flex h-7 items-center gap-1 rounded-md pr-2 text-[1.0625rem] font-semibold text-fg hover:bg-white/[0.04]"
        >
          <ChevronLeft className="size-4 text-muted" />
          {backLabel}
        </button>
      }
      nav={translateNav(groups, shell)}
      activeId={activeKey}
      onNavigate={navigate}
      searchPlaceholder={shell?.searchPlaceholder ?? searchPlaceholder}
      searchShortcut={shortcut}
      user={shell?.user ?? user}
    >
      <div className={cn("mx-auto flex flex-col pb-8 pt-9 @max-[42.5rem]/main:px-4")} style={{ width: contentWidth, maxWidth: "100%" }}>
        {title && <h1 className="text-[1.5rem] font-medium leading-8 text-fg">{title}</h1>}
        {description && <p className="mt-1 text-[0.875rem] text-muted">{description}</p>}
        <div className={cn(title && "mt-[2.25rem]", "flex flex-col gap-6")}>{children}</div>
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
    <section {...rest} className={cn("flex flex-col gap-2", className)}>
      {(title || description) && (
        <div>
          {title && <h2 className="text-[0.9375rem] font-medium leading-6 text-fg">{title}</h2>}
          {description && <p className="max-w-[35rem] text-[0.875rem] text-muted">{description}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Rounded card holding settings rows separated by hairlines. */
export function SettingsCard({ children, className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cn("divide-y divide-line rounded-xl border border-line bg-surface", className)}>
      {children}
    </div>
  );
}

/** One row of a SettingsCard: label + hint on the left, control on the right. */
export function SettingsRow({
  label,
  hint,
  children,
  className,
  ...rest
}: Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  /** Row title. */
  label: ReactNode;
  /** Muted helper text. */
  hint?: ReactNode;
  /** Control rendered on the right. */
  children?: ReactNode;
}) {
  return (
    <div {...rest} className={cn("flex items-center justify-between gap-6 px-4 py-3", className)}>
      <div className="min-w-0">
        <div className="text-[0.875rem] font-medium text-fg">{label}</div>
        {hint && <div className="text-[0.8125rem] text-muted">{hint}</div>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}
