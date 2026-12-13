import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Dialog as RadixDialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface DialogProps extends RadixDialog.DialogProps {}

/** Root: holds the open state. Accepts `open`, `defaultOpen`, `onOpenChange`, `modal`. */
export const Dialog = RadixDialog.Root;
/** Element that opens the dialog (use `asChild` to wrap a `Button`). */
export const DialogTrigger = RadixDialog.Trigger;
/** Element that closes the dialog (use `asChild` to wrap a `Button`). */
export const DialogClose = RadixDialog.Close;

export interface DialogContentProps extends Omit<ComponentPropsWithoutRef<typeof RadixDialog.Content>, "title"> {
  /** Heading; announced as the dialog's accessible name. */
  title: ReactNode;
  /** Supporting line under the heading. */
  description?: ReactNode;
  /** Action row, right aligned (typically Cancel + primary button). */
  footer?: ReactNode;
  /** Hide the corner close button. */
  hideClose?: boolean;
  /** Accessible label of the close button. */
  closeLabel?: string;
  /**
   * Element to portal into. When set, the scrim covers only that element (it must be
   * `position: relative`) instead of the viewport.
   */
  container?: HTMLElement | null;
  /** Width preset: sm 380px, md 480px, lg 600px. */
  size?: "sm" | "md" | "lg";
  /** Class for the scrim. */
  overlayClassName?: string;
}

const widths = { sm: "w-[23.75rem]", md: "w-[30rem]", lg: "w-[37.5rem]" };

/** Modal surface with heading, optional description, body and footer. */
export const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(function DialogContent(
  { title, description, footer, hideClose, closeLabel = "Close", container, size = "md", className, overlayClassName, children, ...props },
  ref,
) {
  return (
    <RadixDialog.Portal container={container ?? undefined}>
      <RadixDialog.Overlay
        className={cn(
          container ? "absolute" : "fixed",
          "inset-0 z-50 grid grid-cols-[minmax(0,1fr)] place-items-center overflow-y-auto bg-black/50 p-4",
          "transition-colors duration-[180ms] ease-[ease] starting:bg-black/0",
          "data-[state=closed]:animate-[ui-pixel_0.18s_ease_both] data-[state=closed]:bg-black/0 data-[state=closed]:[--pixel-min:1]",
          overlayClassName,
        )}
      >
        <RadixDialog.Content
          ref={ref}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "relative flex max-w-full flex-col rounded-[14px] bg-surface outline-none",
            "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_24px_48px_-12px_rgb(0_0_0/0.6)]",
            "data-[state=open]:animate-[ui-in_0.24s_cubic-bezier(0.22,1,0.36,1)_both] data-[state=open]:[--in-y:6px] data-[state=open]:[--in-scale:0.97]",
            "data-[state=closed]:animate-[ui-out_0.15s_ease-in_both] data-[state=closed]:[--out-scale:0.98] data-[state=closed]:[--out-blur:0px]",
            widths[size],
            className,
          )}
          onOpenAutoFocus={(e) => {
            // focus the surface itself so no control shows a focus ring until the user tabs
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          tabIndex={-1}
          {...props}
        >
          <div className={cn("px-5 pt-[17px]", description && "pb-0.5")}>
            <RadixDialog.Title className="pr-8 text-[15px] leading-[19px] font-medium tracking-[-0.075px] text-white">{title}</RadixDialog.Title>
            {description && (
              <RadixDialog.Description className="mt-2 text-[13px] leading-4 text-fg-soft">{description}</RadixDialog.Description>
            )}
          </div>
          {!hideClose && (
            <RadixDialog.Close
              aria-label={closeLabel}
              className="absolute top-[13px] right-3 grid size-7 place-items-center rounded-md text-muted transition-colors duration-[140ms] ease-[ease] hover:bg-white/6 hover:text-fg"
            >
              <X className="size-[15px]" strokeWidth={1.5} />
            </RadixDialog.Close>
          )}
          {children != null && children !== false && <div className="bg-surface px-5 pt-3 pb-5">{children}</div>}
          {footer && <div className={cn("flex justify-end gap-2 px-4 pb-4", (children == null || children === false) && "pt-4")}>{footer}</div>}
        </RadixDialog.Content>
      </RadixDialog.Overlay>
    </RadixDialog.Portal>
  );
});
