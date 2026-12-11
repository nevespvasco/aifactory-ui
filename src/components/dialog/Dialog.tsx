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
          container ? "absolute rounded-[inherit]" : "fixed",
          "inset-0 z-50 grid grid-cols-[minmax(0,1fr)] place-items-center overflow-y-auto bg-black/65 p-4",
          "data-[state=open]:animate-fade-in data-[state=closed]:opacity-0 data-[state=closed]:transition-opacity data-[state=closed]:duration-150",
          overlayClassName,
        )}
      >
        <RadixDialog.Content
          ref={ref}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "relative max-w-full rounded-2xl border border-line bg-surface px-5 pt-[0.9375rem] pb-[0.9375rem] shadow-overlay outline-none",
            "data-[state=open]:animate-pop-in",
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
          <RadixDialog.Title className="pr-8 text-[0.9375rem] leading-[1.375rem] font-medium text-fg">{title}</RadixDialog.Title>
          {description && (
            <RadixDialog.Description className="mt-1 -mb-0.5 text-[0.8125rem] leading-5 text-muted">{description}</RadixDialog.Description>
          )}
          {!hideClose && (
            <RadixDialog.Close
              aria-label={closeLabel}
              className="absolute top-[0.8125rem] right-3.5 grid size-6 place-items-center rounded-sm text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
            >
              <X className="size-3.5" strokeWidth={1.75} />
            </RadixDialog.Close>
          )}
          {children}
          {footer && <div className="mt-5 -mr-1 flex justify-end gap-2">{footer}</div>}
        </RadixDialog.Content>
      </RadixDialog.Overlay>
    </RadixDialog.Portal>
  );
});
