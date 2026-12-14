import { cloneElement, isValidElement, useEffect, useId, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { useControllableState } from "@/lib/use-controllable-state";
import { Popover as RadixPopover } from "radix-ui";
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
  /** Close the panel when focus moves outside it (default). Turn off to keep it open until a pointer press outside, Escape or an action. */
  closeOnFocusOutside?: boolean;
  /** Pressing the trigger while the panel is open closes it (default). Turn off to leave it open. */
  closeOnTriggerClick?: boolean;
  /** Class for the panel. */
  className?: string;
  /** Render the panel in a portal on `document.body` (default). Turn off to keep it inside its parent in the DOM. */
  portal?: boolean;
  /** Translatable text; `options` is the accessible name of the option list (defaults to `title`). */
  labels?: { options?: string };
}

const footerButton =
  "inline-flex h-7 select-none items-center rounded-sm px-2.5 text-[13px] leading-4 font-medium transition-[background-color,box-shadow,transform] active:scale-[0.97]";

function PortalIf({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return enabled ? <RadixPopover.Portal>{children}</RadixPopover.Portal> : <>{children}</>;
}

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
  portal = true,
  closeOnFocusOutside = true,
  closeOnTriggerClick = true,
  labels,
}: PopoverProps) {
  const [shown, setOpen] = useControllableState({ value: open, defaultValue: defaultOpen ?? false, onChange: onOpenChange });
  const [current, setCurrent] = useControllableState<string | undefined>({
    value,
    defaultValue: defaultValue,
    onChange: (next) => next !== undefined && onValueChange?.(next),
  });
  const groupName = useId();
  const [draft, setDraft] = useState(current);

  useEffect(() => {
    if (shown) setDraft(current);
  }, [shown, current]);

  const commit = (next: string | undefined) => {
    if (next === undefined) return;
    setCurrent(next);
  };

  return (
    <RadixPopover.Root open={shown} onOpenChange={setOpen}>
      <style href="ui-popover-in" precedence="default">{"@keyframes ui-popover-in{from{opacity:0;transform:translateY(var(--in-y)) scale(.96)}to{opacity:1;transform:none}}"}</style>
      <RadixPopover.Trigger asChild>
        {closeOnTriggerClick || !isValidElement(trigger)
          ? trigger
          : cloneElement(trigger as ReactElement<{ onClick?: (event: MouseEvent) => void }>, {
              onClick: (event: MouseEvent) => {
                (trigger.props as { onClick?: (event: MouseEvent) => void }).onClick?.(event);
                if (shown) event.preventDefault();
              },
            })}
      </RadixPopover.Trigger>
      <PortalIf enabled={portal}>
        <RadixPopover.Content
          aria-label={title ?? labels?.options}
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          tabIndex={-1}
          onFocusOutside={(event) => {
            if (!closeOnFocusOutside) event.preventDefault();
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement | null)?.focus();
          }}
          className={cn(
            "z-50 w-70 origin-(--radix-popover-content-transform-origin) rounded-xl bg-surface p-3.5 pt-4 outline-none",
            "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_12px_32px_-8px_rgb(0_0_0/0.6)]",
            "data-[state=open]:animate-[ui-popover-in_0.22s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:-3.84px] data-[side=top]:[--in-y:3.84px]",
            "data-[state=closed]:animate-none",
            className,
          )}
        >
          {(title || description) && (
            <div>
              {title && <p className="w-fit text-[13px] leading-4 font-medium text-white">{title}</p>}
              {description && <p className="mt-1 w-fit max-w-full text-xs leading-[1.3] text-muted">{description}</p>}
            </div>
          )}
          {options && options.length > 0 && (
            <div role="radiogroup" aria-label={labels?.options ?? title} className="-mx-1.5 mt-[13px] flex flex-col gap-0.5">
              {options.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "group relative flex h-12 w-full cursor-default items-center gap-2.5 rounded-md px-1.5 text-left transition-colors",
                    "has-checked:after:absolute has-checked:after:right-2.5 has-checked:after:top-1/2 has-checked:after:size-1.5 has-checked:after:-translate-y-1/2 has-checked:after:rounded-full has-checked:after:bg-white",
                    "hover:bg-fill-faint has-checked:bg-white/7 has-disabled:pointer-events-none has-disabled:opacity-45 has-focus-visible:outline-1 has-focus-visible:-outline-offset-1 has-focus-visible:outline-white/40",
                  )}
                >
                  <input
                    type="radio"
                    name={groupName}
                    value={option.value}
                    checked={draft === option.value}
                    disabled={option.disabled}
                    onChange={() => {
                      setDraft(option.value);
                      if (!saveLabel) commit(option.value);
                    }}
                    className="pointer-events-none absolute size-0 appearance-none opacity-0"
                  />
                  {option.icon && (
                    <span className="flex size-4 shrink-0 items-center justify-center text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">
                      {option.icon}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block w-fit max-w-full truncate text-[13px] leading-4 text-fg">{option.label}</span>
                    {option.description && (
                      <span className="mt-0.5 block w-fit max-w-full truncate text-xs leading-[15px] text-muted">{option.description}</span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          )}
          {children}
          {(cancelLabel || saveLabel) && (
            <div className="mt-3.5 flex justify-end gap-2 first:mt-0">
              {cancelLabel && (
                <button
                  type="button"
                  className={cn(footerButton, "bg-fill-faint text-fg ring-card-strong transition-[box-shadow,transform] duration-[19ms] hover:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.14),0_1px_1px_-1px_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.06)]")}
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
                  className={cn(footerButton, "bg-[#f4f4f5] text-[#111113] transition-[background-color,transform] duration-[26ms] hover:bg-white")}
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
      </PortalIf>
    </RadixPopover.Root>
  );
}
