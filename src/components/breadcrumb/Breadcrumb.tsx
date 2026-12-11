import { Fragment, type MouseEvent, type ReactNode } from "react";
import { DropdownMenu } from "radix-ui";
import { Ellipsis } from "lucide-react";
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
  /** Separator between items. */
  separator?: ReactNode;
  /** Called when a link (or a collapsed menu entry) is activated. */
  onNavigate?: (item: BreadcrumbItem, event: MouseEvent | Event) => void;
  /** Accessible label of the ellipsis button. */
  moreLabel?: string;
  /** Accessible label of the `<nav>` landmark. */
  "aria-label"?: string;
  className?: string;
}

const linkClass =
  "inline-flex min-w-0 shrink-0 items-center gap-[0.4375rem] rounded-sm text-[0.8125rem] leading-5 text-[#88888a] " +
  "transition-colors duration-150 ease-out-quint hover:text-fg [&_svg]:size-[0.8125rem] [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";

/** Path navigation that collapses long trails into an ellipsis menu and truncates the current page. */
export function Breadcrumb({
  items,
  maxItems = 3,
  separator = "/",
  onNavigate,
  moreLabel = "Show hidden pages",
  className,
  "aria-label": ariaLabel = "Breadcrumb",
}: BreadcrumbProps) {
  const collapse = items.length > maxItems && maxItems >= 2;
  const head = collapse ? items.slice(0, 1) : items.slice(0, -1);
  const hidden = collapse ? items.slice(1, items.length - (maxItems - 1)) : [];
  const tail = collapse ? items.slice(items.length - (maxItems - 1), -1) : [];
  const current = items[items.length - 1];

  const Sep = () => (
    <li aria-hidden className="shrink-0 select-none text-[0.8125rem] text-[#5a5a5e]">
      {separator}
    </li>
  );

  const renderLink = (item: BreadcrumbItem) => (
    <li key={item.id ?? item.label} className="flex shrink-0 items-center">
      {item.href ? (
        <a href={item.href} className={linkClass} onClick={(e) => onNavigate?.(item, e)}>
          {item.icon}
          {item.label}
        </a>
      ) : (
        <button type="button" className={linkClass} onClick={(e) => onNavigate?.(item, e)}>
          {item.icon}
          {item.label}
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
                  aria-label={moreLabel}
                  className={cn(
                    "inline-flex h-6 w-[1.4375rem] items-center justify-center rounded-sm text-[#9b9ba0]",
                    "transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg data-[state=open]:bg-raised data-[state=open]:text-fg",
                  )}
                >
                  <Ellipsis className="size-[0.8125rem]" strokeWidth={2} />
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    sideOffset={6}
                    className="z-50 min-w-[10rem] animate-pop-in rounded-lg border border-line bg-overlay p-1 shadow-overlay"
                  >
                    {hidden.map((item) => (
                      <DropdownMenu.Item
                        key={item.id ?? item.label}
                        asChild={!!item.href}
                        onSelect={(e) => onNavigate?.(item, e)}
                        className={cn(
                          "flex h-7 cursor-default select-none items-center gap-2 rounded-sm px-2 text-[0.8125rem] text-fg-soft outline-none",
                          "data-[highlighted]:bg-hover data-[highlighted]:text-fg [&_svg]:size-[0.8125rem] [&_svg]:stroke-[1.5]",
                        )}
                      >
                        {item.href ? (
                          <a href={item.href}>
                            {item.icon}
                            {item.label}
                          </a>
                        ) : (
                          <>
                            {item.icon}
                            {item.label}
                          </>
                        )}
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
            aria-current="page"
            title={current.label}
            className="flex min-w-0 items-center gap-[0.4375rem] text-[0.8125rem] font-medium leading-5 text-fg [&_svg]:size-[0.8125rem] [&_svg]:shrink-0"
          >
            {current.icon}
            <span className="truncate">{current.label}</span>
          </span>
        </li>
      </ol>
    </nav>
  );
}
