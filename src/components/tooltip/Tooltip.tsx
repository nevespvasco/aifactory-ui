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
            "z-50 flex h-6 select-none items-center gap-[0.3125rem] whitespace-nowrap rounded-sm bg-solid px-2 text-[0.8125rem] font-medium leading-none text-solid-fg shadow-overlay",
            "origin-(--radix-tooltip-content-transform-origin) animate-pop-in data-[state=closed]:animate-none",
            className,
          )}
        >
          {content}
          {shortcut != null && <kbd className="font-sans text-[0.75rem] font-normal text-subtle">{shortcut}</kbd>}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
