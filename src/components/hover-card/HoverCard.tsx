import type { ButtonHTMLAttributes, ReactNode } from "react";
import { HoverCard as RadixHoverCard } from "radix-ui";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface HoverCardStat {
  /** Left-hand label. */
  label: string;
  /** Right-hand value. */
  value: ReactNode;
}

export interface HoverCardAction {
  /** Button text. */
  label: string;
  /** Renders the action as a link. */
  href?: string;
  /** Click handler. */
  onClick?: () => void;
  /** Trailing icon. Defaults to an up-right arrow. */
  icon?: ReactNode;
}

/**
 * Besides its own props, the card takes the HTML attributes of its trigger button (`onClick`, `id`, `aria-*`, ...),
 * so the inline reference can be wired to the app.
 */
export interface HoverCardProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "title" | "children" | "className" | "type"> {
  /** Trigger content: rendered as an inline, dotted-underlined button. */
  children: ReactNode;
  /** Avatar or icon shown in the tile. */
  avatar?: ReactNode;
  /** Card title. */
  title: ReactNode;
  /** Line under the title. */
  subtitle?: ReactNode;
  /** Body copy. */
  description?: ReactNode;
  /** Key/value rows under the divider. */
  stats?: HoverCardStat[];
  /** Full-width action at the bottom. */
  action?: HoverCardAction;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state. */
  defaultOpen?: boolean;
  /** Called when the card opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Hover delay before opening, ms. */
  openDelay?: number;
  /** Delay before closing after the pointer leaves, ms. */
  closeDelay?: number;
  /** Preferred side. */
  side?: "top" | "right" | "bottom" | "left";
  /** Alignment against the trigger. */
  align?: "start" | "center" | "end";
  /** Gap between trigger and card, px. */
  sideOffset?: number;
  /** Class for the trigger. */
  triggerClassName?: string;
  /** Class for the card. */
  className?: string;
}

/** Rich preview shown when hovering or focusing an inline reference. */
export function HoverCard({
  children,
  avatar,
  title,
  subtitle,
  description,
  stats,
  action,
  open,
  defaultOpen,
  onOpenChange,
  openDelay = 250,
  closeDelay = 150,
  side = "bottom",
  align = "start",
  sideOffset = 5,
  triggerClassName,
  className,
  ...triggerProps
}: HoverCardProps) {
  const actionClass =
    "mt-[0.5625rem] flex h-[1.8125rem] w-full items-center justify-center gap-[0.4375rem] rounded-md border border-line bg-white/[0.015] text-[0.8125rem] font-medium text-fg " +
    "transition-[background-color,border-color,transform] duration-150 ease-out-quint hover:border-line-strong hover:bg-raised active:scale-[0.985]";
  const actionBody = action && (
    <>
      {action.label}
      <span className="text-muted [&_svg]:size-[0.8125rem] [&_svg]:stroke-[1.5]">{action.icon ?? <ArrowUpRight />}</span>
    </>
  );

  return (
    <RadixHoverCard.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} openDelay={openDelay} closeDelay={closeDelay}>
      <RadixHoverCard.Trigger asChild>
        <button
          {...triggerProps}
          type="button"
          className={cn(
            "cursor-default rounded-[0.1875rem] font-medium text-fg underline decoration-white/30 decoration-dotted decoration-1 underline-offset-[0.25rem] transition-[text-decoration-color] duration-150 hover:decoration-white/60 data-[state=open]:decoration-white/60",
            triggerClassName,
          )}
        >
          {children}
        </button>
      </RadixHoverCard.Trigger>
      <RadixHoverCard.Portal>
        <RadixHoverCard.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          className={cn(
            "z-50 w-[18.0625rem] origin-(--radix-hover-card-content-transform-origin) rounded-[0.875rem] border border-line-strong bg-canvas px-[0.875rem] pt-4 pb-[0.8125rem] shadow-overlay",
            "data-[state=open]:animate-pop-in data-[state=closed]:animate-[fade-in_0.12s_ease-in_reverse_both]",
            className,
          )}
        >
          <div className="flex items-center gap-[0.625rem]">
            {avatar && <span className="grid size-8 shrink-0 place-items-center rounded-md bg-raised">{avatar}</span>}
            <div className="min-w-0">
              <p className="truncate text-[0.84375rem] leading-[1.0625rem] font-medium text-fg">{title}</p>
              {subtitle && <p className="truncate text-[0.75rem] leading-[1.0625rem] text-subtle">{subtitle}</p>}
            </div>
          </div>
          {description && <p className="mt-[0.625rem] text-[0.8125rem] leading-[1.21875rem] text-fg-soft">{description}</p>}
          {stats && stats.length > 0 && (
            <dl className="mt-[0.625rem] border-t border-line pt-[0.4375rem]">
              {stats.map((s) => (
                <div key={s.label} className="flex justify-between text-[0.75rem] leading-5">
                  <dt className="text-subtle">{s.label}</dt>
                  <dd className="m-0 text-fg tabular-nums">{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {action &&
            (action.href ? (
              <a href={action.href} onClick={action.onClick} className={actionClass}>
                {actionBody}
              </a>
            ) : (
              <button type="button" onClick={action.onClick} className={actionClass}>
                {actionBody}
              </button>
            ))}
        </RadixHoverCard.Content>
      </RadixHoverCard.Portal>
    </RadixHoverCard.Root>
  );
}
