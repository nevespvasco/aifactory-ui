import { Fragment, type MouseEvent, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { CornerDownRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface BreadcrumbItem {
  /** Stable key; falls back to the label. */
  id?: string;
  /** Visible text. */
  label: string;
  /** Link target. Items without `href` render as buttons. */
  href?: string;
  /** Optional leading icon. */
  icon?: ReactNode;
}

export interface BreadcrumbProps {
  /** Trail from root to the current page; the last item is the current page. */
  items: BreadcrumbItem[];
  /**
   * Maximum number of visible items. When the trail is longer, the middle
   * items collapse into an ellipsis menu (first item and the tail stay visible).
   */
  maxItems?: number;
  /**
   * Trailing items (current page included) kept visible next to the ellipsis when the trail collapses.
   * Defaults to `maxItems - 1`.
   */
  itemsAfterCollapse?: number;
  /** Separator between items. */
  separator?: ReactNode;
  /** Called when a link (or a collapsed menu entry) is activated. */
  onNavigate?: (item: BreadcrumbItem, event: MouseEvent | Event) => void;
  /** Accessible label of the ellipsis button; a function receives the number of collapsed items. */
  moreLabel?: string | ((count: number) => string);
  /** Accessible label of the ellipsis menu. */
  menuLabel?: string;
  /** Accessible label of the `<nav>` landmark. */
  "aria-label"?: string;
  className?: string;
}

const linkClass =
  "inline-flex h-5 min-w-0 shrink-0 items-center gap-1.5 rounded-sm text-[0.8125rem] leading-4 text-white/50 light:text-black/60 " +
  "transition-colors duration-[120ms] hover:text-white/90 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";

/** Path navigation that collapses long trails into an ellipsis menu and truncates the current page. */
export function Breadcrumb({
  items,
  maxItems = 3,
  itemsAfterCollapse,
  separator = "/",
  onNavigate,
  moreLabel = (count) => `Show ${count} more crumbs`,
  menuLabel = "More crumbs",
  className,
  "aria-label": ariaLabel = "Breadcrumb",
}: BreadcrumbProps) {
  const collapse = items.length > maxItems && maxItems >= 2;
  const head = collapse ? items.slice(0, 1) : items.slice(0, -1);
  const keep = Math.max(1, itemsAfterCollapse ?? maxItems - 1);
  const hidden = collapse ? items.slice(1, items.length - keep) : [];
  const tail = collapse ? items.slice(Math.max(items.length - keep, 1), -1) : [];
  const current = items[items.length - 1];

  const Sep = () => (
    <li aria-hidden className="-ml-[0.5px] shrink-0 select-none text-[0.8125rem] leading-4 text-white/[0.28]">
      {separator}
    </li>
  );

  const renderLink = (item: BreadcrumbItem) => (
    <li key={item.id ?? item.label} className="flex shrink-0 items-center">
      {item.href ? (
        <a href={item.href} className={linkClass} onClick={(e) => onNavigate?.(item, e)}>
          {item.icon && <span className="flex size-3.5 shrink-0 items-center justify-center">{item.icon}</span>}
          <span>{item.label}</span>
        </a>
      ) : (
        <button type="button" className={linkClass} onClick={(e) => onNavigate?.(item, e)}>
          {item.icon && <span className="flex size-3.5 shrink-0 items-center justify-center">{item.icon}</span>}
          <span>{item.label}</span>
        </button>
      )}
    </li>
  );

  if (!current) return null;

  return (
    <nav aria-label={ariaLabel} className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 items-center gap-2">
        {head.map((item) => (
          <Fragment key={item.id ?? item.label}>
            {renderLink(item)}
            <Sep />
          </Fragment>
        ))}
        {hidden.length > 0 && (
          <>
            <li className="flex shrink-0 items-center">
              <DropdownMenu.Root>
                <DropdownMenu.Trigger
                  aria-label={typeof moreLabel === "function" ? moreLabel(hidden.length) : moreLabel}
                  className={cn(
                    "inline-flex h-5 w-6 items-center justify-center rounded-[0.25rem] text-white/50 light:text-black/60",
                    "transition-colors duration-[120ms] hover:bg-white/6 hover:text-white/90 data-[state=open]:bg-white/6 data-[state=open]:text-white/90",
                  )}
                >
                  <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" className="size-4">
                    <path d="M4 8h.01M8 8h.01M12 8h.01" />
                  </svg>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    aria-label={menuLabel}
                    sideOffset={6}
                    alignOffset={-4.5}
                    ref={(el) => {
                      if (el) requestAnimationFrame(() => el.querySelector<HTMLElement>("[role=menuitem]")?.focus());
                    }}
                    className="z-50 flex min-w-[10.5rem] animate-[ui-in_0.22s_var(--ease-out-quint)_both] flex-col gap-px rounded-xl bg-[#1b1b1e] p-1 shadow-[0_0_0_0.5px_rgb(255_255_255/0.14),0_12px_32px_-8px_rgb(0_0_0/0.6)] [--in-scale:0.96] [--in-y:-3.84px]"
                  >
                    {hidden.map((item, depth) => (
                      <DropdownMenu.Item
                        key={item.id ?? item.label}
                        asChild
                      >
                        {(() => {
                          const cls = cn(
                            "flex h-8 w-full cursor-default select-none items-center gap-[9px] rounded-[0.5rem] pr-2 text-left text-[0.8125rem] text-white/62 outline-none",
                            "transition-colors duration-[120ms] data-[highlighted]:bg-white/6 data-[highlighted]:text-white/90",
                          );
                          const style = { paddingLeft: 10 + depth * 12 };
                          const inner = (
                            <>
                              <span className="flex size-4 shrink-0 items-center justify-center text-white/50 [&_svg]:size-[0.9375rem] [&_svg]:stroke-[1.5]">
                                <CornerDownRight aria-hidden />
                              </span>
                              <span>{item.label}</span>
                            </>
                          );
                          return item.href ? (
                            <a href={item.href} className={cls} style={style} onClick={(e) => onNavigate?.(item, e)}>{inner}</a>
                          ) : (
                            <button type="button" className={cls} style={style} onClick={(e) => onNavigate?.(item, e)}>{inner}</button>
                          );
                        })()}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </li>
            <Sep />
          </>
        )}
        {tail.map((item) => (
          <Fragment key={item.id ?? item.label}>
            {renderLink(item)}
            <Sep />
          </Fragment>
        ))}
        <li className="flex min-w-0 items-center">
          <span
            key={current.id ?? current.label}
            aria-current="page"
            title={current.label}
            className="flex min-w-0 animate-[ui-in_0.26s_var(--ease-out-quint)_both] h-5 items-center gap-1.5 text-[0.8125rem] font-medium leading-4 text-white/90 [--in-x:-4px] [--in-y:0px] [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:stroke-[1.5] [&_svg]:text-white/50"
          >
            {current.icon}
            <span className="truncate">{current.label}</span>
          </span>
        </li>
      </ol>
    </nav>
  );
}
