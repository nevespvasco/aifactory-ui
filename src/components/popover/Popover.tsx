import { useEffect, useState, type ReactNode } from "react";
import { Popover as RadixPopover, RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";

export interface PopoverOption {
  /** Unique value of the option. */
  value: string;
  /** Primary label. */
  label: string;
  /** Secondary line under the label. */
  description?: string;
  /** Leading icon (16px). */
  icon?: ReactNode;
  /** Prevents selecting the option. */
  disabled?: boolean;
}

export interface PopoverProps {
  /** Element that opens the popover (rendered via `asChild`, so pass a button). */
  trigger: ReactNode;
  /** Heading of the panel. */
  title?: string;
  /** Supporting copy under the heading. */
  description?: string;
  /** Single-choice options listed in the panel. */
  options?: PopoverOption[];
  /** Committed option value (controlled). */
  value?: string;
  /** Initial committed value (uncontrolled). */
  defaultValue?: string;
  /** Fires with the chosen value when the user presses the save button. */
  onValueChange?: (value: string) => void;
  /** Label of the dismiss button. Omit to hide it. */
  cancelLabel?: string;
  /** Label of the confirm button. Omit to hide it (options then commit immediately). */
  saveLabel?: string;
  /** Fires when the dismiss button is pressed. */
  onCancel?: () => void;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state (uncontrolled). */
  defaultOpen?: boolean;
  /** Fires when the open state changes. */
  onOpenChange?: (open: boolean) => void;
  /** Side of the trigger the panel opens on. */
  side?: "top" | "right" | "bottom" | "left";
  /** Alignment against the trigger. */
  align?: "start" | "center" | "end";
  /** Extra content rendered between the description and the footer. */
  children?: ReactNode;
  /** Class for the panel. */
  className?: string;
}

const footerButton =
  "inline-flex h-7 select-none items-center rounded-md px-2.5 text-[0.8125rem] font-medium transition-[background-color,transform] duration-150 ease-out-quint active:scale-[0.97]";

/** Anchored panel with a heading, an optional single-choice list and confirm/dismiss actions. */
export function Popover({
  trigger,
  title,
  description,
  options,
  value,
  defaultValue,
  onValueChange,
  cancelLabel,
  saveLabel,
  onCancel,
  open,
  defaultOpen,
  onOpenChange,
  side = "bottom",
  align = "end",
  children,
  className,
}: PopoverProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen ?? false);
  const [committed, setCommitted] = useState(defaultValue);
  const current = value ?? committed;
  const [draft, setDraft] = useState(current);
  const shown = open ?? isOpen;

  useEffect(() => {
    if (shown) setDraft(current);
  }, [shown, current]);

  const setOpen = (next: boolean) => {
    setIsOpen(next);
    onOpenChange?.(next);
  };
  const commit = (next: string | undefined) => {
    if (next === undefined) return;
    setCommitted(next);
    onValueChange?.(next);
  };

  return (
    <RadixPopover.Root open={shown} onOpenChange={setOpen}>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement | null)?.focus();
          }}
          className={cn(
            "z-50 w-[17.5rem] origin-(--radix-popover-content-transform-origin) rounded-[0.875rem] border border-line bg-[#202022] p-2 pb-3.5 shadow-overlay outline-none",
            "data-[state=open]:animate-pop-in data-[state=closed]:animate-fade-in data-[state=closed]:[animation-direction:reverse] data-[state=closed]:[animation-duration:0.12s]",
            className,
          )}
        >
          {(title || description) && (
            <div className="px-1.5 pt-1.5">
              {title && <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>}
              {description && <p className="mt-0.5 text-xs leading-4 text-muted">{description}</p>}
            </div>
          )}
          {options && options.length > 0 && (
            <RadioGroup.Root
              aria-label={title}
              value={draft}
              onValueChange={(next) => {
                setDraft(next);
                if (!saveLabel) commit(next);
              }}
              className="mt-3 flex flex-col gap-0.5"
            >
              {options.map((option) => (
                <RadioGroup.Item
                  key={option.value}
                  value={option.value}
                  disabled={option.disabled}
                  className={cn(
                    "group flex h-12 w-full items-center gap-2.5 rounded-md px-1.5 text-left transition-colors duration-150",
                    "hover:bg-raised data-[state=checked]:bg-hover disabled:pointer-events-none disabled:opacity-45",
                  )}
                >
                  {option.icon && (
                    <span className="flex size-4 shrink-0 items-center justify-center text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">
                      {option.icon}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.8125rem] leading-[1.125rem] text-fg">{option.label}</span>
                    {option.description && (
                      <span className="block truncate text-xs leading-[1.125rem] text-muted">{option.description}</span>
                    )}
                  </span>
                  <RadioGroup.Indicator className="mr-0.5 size-1.5 shrink-0 animate-pop-in rounded-full bg-fg" />
                </RadioGroup.Item>
              ))}
            </RadioGroup.Root>
          )}
          {children}
          {(cancelLabel || saveLabel) && (
            <div className="mt-3.5 flex justify-end gap-2 px-1">
              {cancelLabel && (
                <button
                  type="button"
                  className={cn(footerButton, "border border-line bg-canvas text-fg hover:bg-raised")}
                  onClick={() => {
                    onCancel?.();
                    setOpen(false);
                  }}
                >
                  {cancelLabel}
                </button>
              )}
              {saveLabel && (
                <button
                  type="button"
                  className={cn(footerButton, "bg-[#f5f5f5] text-solid-fg hover:bg-white")}
                  onClick={() => {
                    commit(draft);
                    setOpen(false);
                  }}
                >
                  {saveLabel}
                </button>
              )}
            </div>
          )}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}
