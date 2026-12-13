import { cloneElement, isValidElement, useEffect, type FocusEvent, type ReactElement, type ReactNode } from "react";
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
  /** Render the bubble in a portal on `document.body` (default). Turn off to keep it inside its parent in the DOM. */
  portal?: boolean;
  /** Extra classes for the bubble. */
  className?: string;
  /** The trigger: a single focusable element (button, link). */
  children: ReactNode;
}

let keyboardModality = false;
let modalityTracked = false;

function trackModality() {
  if (modalityTracked || typeof document === "undefined") return;
  modalityTracked = true;
  document.addEventListener("keydown", () => (keyboardModality = true), true);
  document.addEventListener("pointerdown", () => (keyboardModality = false), true);
}

function PortalIf({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return enabled ? <TooltipPrimitive.Portal>{children}</TooltipPrimitive.Portal> : <>{children}</>;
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
  portal = true,
  className,
  children,
}: TooltipProps) {
  useEffect(trackModality, []);
  if (disabled) return <>{children}</>;
  return (
    <TooltipPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      delayDuration={delayDuration}
    >
      <style href="ui-tooltip-in" precedence="default">{"@keyframes ui-tooltip-in{from{opacity:0;transform:translate(var(--in-x),var(--in-y))}to{opacity:1;transform:none}}"}</style>
      <TooltipPrimitive.Trigger asChild>
        {isValidElement(children)
          ? cloneElement(children as ReactElement<{ onFocus?: (event: FocusEvent<HTMLElement>) => void }>, {
              onFocus: (event: FocusEvent<HTMLElement>) => {
                (children.props as { onFocus?: (event: FocusEvent<HTMLElement>) => void }).onFocus?.(event);
                if (!keyboardModality) event.preventDefault();
              },
            })
          : children}
      </TooltipPrimitive.Trigger>
      <PortalIf enabled={portal}>
        <TooltipPrimitive.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          className={cn(
            "z-50 flex select-none items-center gap-1.5 rounded-sm px-2 text-xs font-medium",
            wrap ? "min-h-6 max-w-[18rem] whitespace-normal py-1.5 leading-snug" : "h-6 whitespace-nowrap leading-4",
            variant === "raised"
              ? "border border-line-strong bg-raised text-fg shadow-overlay"
              : "bg-[#fafafa]/94 text-[#111113] [box-shadow:0_4px_12px_-4px_rgb(0_0_0/0.6)]",
            "origin-(--radix-tooltip-content-transform-origin) animate-[ui-tooltip-in_0.14s_cubic-bezier(0.22,1,0.36,1)_both] [--in-x:0px] [--in-y:-2px]",
            "data-[side=top]:[--in-y:2px] data-[side=left]:[--in-x:2px] data-[side=right]:[--in-x:-2px] data-[side=left]:[--in-y:0px] data-[side=right]:[--in-y:0px]",
            "data-[state=closed]:animate-none",
            className,
          )}
        >
          <span>{content}</span>
          {shortcut != null && (
            <kbd className={cn("font-sans text-xs font-medium tracking-[0.24px]", variant === "raised" ? "text-muted" : "text-black/50")}>{shortcut}</kbd>
          )}
        </TooltipPrimitive.Content>
      </PortalIf>
    </TooltipPrimitive.Root>
  );
}
