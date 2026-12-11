import type { ReactNode } from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";

export interface TooltipProviderProps {
  /** Delay before a tooltip opens on hover, in ms. */
  delayDuration?: number;
  /** Window in which moving to another trigger opens its tooltip instantly, in ms. */
  skipDelayDuration?: number;
  children: ReactNode;
}

/** Shares open delays between tooltips, so moving along a toolbar shows the next label instantly. */
export function TooltipProvider({ delayDuration = 300, skipDelayDuration = 400, children }: TooltipProviderProps) {
  return (
    <TooltipPrimitive.Provider delayDuration={delayDuration} skipDelayDuration={skipDelayDuration}>
      {children}
    </TooltipPrimitive.Provider>
  );
}

export interface TooltipProps {
  /** Label shown in the bubble. */
  content: ReactNode;
  /** Keyboard shortcut hint rendered after the label, e.g. `⌘K`. */
  shortcut?: ReactNode;
  /** Side of the trigger the bubble appears on. */
  side?: "top" | "right" | "bottom" | "left";
  /** Alignment along the trigger edge. */
  align?: "start" | "center" | "end";
  /** Gap between trigger and bubble in px. */
  sideOffset?: number;
  /** Hover delay in ms (overrides the provider). */
  delayDuration?: number;
  /** Controlled open state. */
  open?: boolean;
  /** Open on first render (uncontrolled). */
  defaultOpen?: boolean;
  /** Called when the open state changes. */
  onOpenChange?: (open: boolean) => void;
  /** Disables the tooltip without touching the trigger. */
  disabled?: boolean;
  /** `inverse` is the light bubble on dark UI; `raised` is a dark bubble on the raised surface with a hairline border. */
  variant?: "inverse" | "raised";
  /** Allow the label to wrap onto several lines (up to about 18rem wide) instead of one line. */
  wrap?: boolean;
  /** Extra classes for the bubble. */
  className?: string;
  /** The trigger: a single focusable element (button, link). */
  children: ReactNode;
}

/**
 * Label bubble for icon-only controls. Opens on hover and keyboard focus, closes on Escape,
 * and is announced to assistive tech through `aria-describedby` (Radix Tooltip).
 */
export function Tooltip({
  content,
  shortcut,
  side = "bottom",
  align = "center",
  sideOffset = 6,
  delayDuration,
  open,
  defaultOpen,
  onOpenChange,
  disabled,
  variant = "inverse",
  wrap,
  className,
  children,
}: TooltipProps) {
  if (disabled) return <>{children}</>;
  return (
    <TooltipPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      delayDuration={delayDuration}
    >
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          className={cn(
            "z-50 flex select-none items-center gap-[0.3125rem] rounded-sm px-2 text-[0.8125rem] font-medium shadow-overlay",
            wrap ? "min-h-6 max-w-[18rem] whitespace-normal py-1.5 leading-snug" : "h-6 whitespace-nowrap leading-none",
            variant === "raised" ? "border border-line-strong bg-raised text-fg" : "bg-solid text-solid-fg",
            "origin-(--radix-tooltip-content-transform-origin) animate-pop-in data-[state=closed]:animate-none",
            className,
          )}
        >
          {content}
          {shortcut != null && (
            <kbd className={cn("font-sans text-[0.75rem] font-normal", variant === "raised" ? "text-muted" : "text-subtle")}>{shortcut}</kbd>
          )}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
