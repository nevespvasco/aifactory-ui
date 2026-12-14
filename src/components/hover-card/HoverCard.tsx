import { useLayoutEffect, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import { HoverCard as RadixHoverCard } from "radix-ui";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
 * Besides its own props, the card takes the HTML attributes of its trigger link (`onClick`, `id`, `aria-*`, ...),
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
  /** Destination of the trigger link. Without it the trigger is a link-role element that goes nowhere. */
  href?: string;
  /** Class for the trigger. */
  triggerClassName?: string;
  /** Class for the card. */
  className?: string;
  /** Lets the pointer through to what lies under the card, except on its action: for a card pinned open over content. */
  passThrough?: boolean;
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
  sideOffset = 8,
  href,
  triggerClassName,
  className,
  passThrough,
  onClick,
  ...triggerProps
}: HoverCardProps) {
  const actionClass =
    "pointer-events-auto mt-2.5 flex h-7 w-full items-center justify-center gap-1 rounded-md text-[13px] font-medium text-fg [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12)] hover:bg-white/4 light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)]";
  const [isOpen, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen ?? false, onChange: onOpenChange });
  const pressed = useRef(false);
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const [scope, setScope] = useState<{ theme?: string; style?: string }>({});
  useLayoutEffect(() => {
    const el = triggerRef.current;
    setScope({
      theme: el?.closest("[data-theme]")?.getAttribute("data-theme") ?? undefined,
      style: el?.closest("[data-style]")?.getAttribute("data-style") ?? undefined,
    });
  }, [isOpen]);
  const actionBody = action && (
    <>
      {action.label}
      <span className="text-muted [&_svg]:size-3.5 [&_svg]:stroke-[1.5]">{action.icon ?? <ArrowUpRight />}</span>
    </>
  );

  return (
    <RadixHoverCard.Root
      open={isOpen}
      onOpenChange={(v) => {
        if (!(v && pressed.current)) setOpen(v);
      }}
      openDelay={openDelay}
      closeDelay={closeDelay}
    >
      <RadixHoverCard.Trigger asChild>
        <a
          {...(triggerProps as AnchorHTMLAttributes<HTMLAnchorElement>)}
          ref={triggerRef}
          onPointerDown={(e) => {
            pressed.current = true;
            (triggerProps.onPointerDown as ((e: unknown) => void) | undefined)?.(e);
          }}
          onPointerLeave={(e) => {
            pressed.current = false;
            (triggerProps.onPointerLeave as ((e: unknown) => void) | undefined)?.(e);
          }}
          href={href ?? "#"}
          onClick={(e) => {
            if (!href) e.preventDefault();
            (onClick as ((e: unknown) => void) | undefined)?.(e);
          }}
          className={cn(
            "cursor-default rounded-[3px] text-[13px] font-medium text-fg underline decoration-white/30 decoration-dotted decoration-1 underline-offset-4 transition-[text-decoration-color] duration-[120ms] hover:decoration-white/60 data-[state=open]:decoration-white/60",
            triggerClassName,
          )}
        >
          {children}
        </a>
      </RadixHoverCard.Trigger>
      <RadixHoverCard.Portal>
        <RadixHoverCard.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          data-pass-through={passThrough || undefined}
          data-theme={scope.theme}
          data-style={scope.style}
          className={cn(
            passThrough && "pointer-events-none",
            "z-50 w-72 origin-(--radix-hover-card-content-transform-origin) rounded-xl bg-card px-3.5 pt-4 pb-3.5 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_12px_32px_-8px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_12px_32px_-8px_rgb(0_0_0/0.16)]",
            "data-[state=open]:animate-[ui-in_0.2s_cubic-bezier(0.22,1,0.36,1)_both] data-[state=open]:[--in-scale:0.97] data-[state=open]:[--in-y:-3.88px]",
            "data-[state=closed]:animate-[ui-fade_0.12s_ease-in_reverse_both]",
            className,
          )}
        >
          <div className="flex items-center gap-2.5">
            {avatar && <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-white/6">{avatar}</span>}
            <div className="min-w-0">
              <p className="truncate text-[13px] leading-4 font-medium text-white">{title}</p>
              {subtitle && <p className="mt-0.5 truncate text-[12px] leading-[15px] text-muted">{subtitle}</p>}
            </div>
          </div>
          {description && <p className="mt-[11px] text-[13px] leading-[20.3px] text-fg-soft">{description}</p>}
          {stats && stats.length > 0 && (
            <dl className="mt-[9.5px] pt-1.5 [box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">
              {stats.map((s) => (
                <div key={s.label} className="flex justify-between pt-1 pb-px text-[12px] leading-[15px]">
                  <dt className="text-muted">{s.label}</dt>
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
          {passThrough && (
            <style href="ui-hover-card-pass-through" precedence="default">
              {"[data-radix-popper-content-wrapper]:has(>[data-pass-through]){pointer-events:none}"}
            </style>
          )}
        </RadixHoverCard.Content>
      </RadixHoverCard.Portal>
    </RadixHoverCard.Root>
  );
}
