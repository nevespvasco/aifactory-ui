import { createContext, forwardRef, useContext, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Dialog as RadixDialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface DialogProps extends RadixDialog.DialogProps {}

const ModalContext = createContext(true);

/**
 * Root: holds the open state. Accepts `open`, `defaultOpen`, `onOpenChange`, `modal`. With `modal={false}` the scrim is
 * part of the dialog element: it still covers the page (or the `container`) but the rest is neither trapped nor hidden.
 */
export function Dialog(props: DialogProps) {
  return (
    <ModalContext.Provider value={props.modal ?? true}>
      <RadixDialog.Root {...props} />
    </ModalContext.Provider>
  );
}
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

const KEYFRAMES =
  "@keyframes ui-dialog-in{from{opacity:0;transform:translateY(6px) scale(.97)}}" +
  "@keyframes ui-dialog-out{to{opacity:0;transform:scale(.98)}}" +
  "@keyframes ui-dialog-scrim{from{background-color:transparent}}";

const scrim =
  "inset-0 z-50 grid grid-cols-[minmax(0,1fr)] place-items-center overflow-y-auto bg-black/50 p-4 outline-none light:bg-black/16 " +
  "[transition:background-color_0.16s_cubic-bezier(0.4,0,0.2,1)] data-[state=open]:animate-[ui-dialog-scrim_0.18s_ease_backwards] " +
  "data-[state=closed]:animate-[ui-pixel_0.16s_ease_both] data-[state=closed]:pointer-events-none data-[state=closed]:bg-black/0 data-[state=closed]:[--pixel-min:1]";

const surface =
  "relative flex max-w-full flex-col rounded-[14px] bg-surface outline-none [transform:scale(1)] " +
  "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_24px_48px_-12px_rgb(0_0_0/0.6)] " +
  "light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_24px_48px_-12px_rgb(0_0_0/0.22),0_4px_12px_-4px_rgb(0_0_0/0.06)]";

/** Modal surface with heading, optional description, body and footer. */
export const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(function DialogContent(
  { title, description, footer, hideClose, closeLabel = "Close", container, size = "md", className, overlayClassName, children, ...props },
  ref,
) {
  const modal = useContext(ModalContext);
  const body = (
    <>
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
    </>
  );
  const motion = (state: "open" | "closed" | "group") =>
    state === "group"
      ? "group-data-[state=open]/dlg:animate-[ui-dialog-in_0.24s_cubic-bezier(0.22,1,0.36,1)_backwards] group-data-[state=closed]/dlg:animate-[ui-dialog-out_0.15s_ease-in_both]"
      : "data-[state=open]:animate-[ui-dialog-in_0.24s_cubic-bezier(0.22,1,0.36,1)_backwards] data-[state=closed]:animate-[ui-dialog-out_0.15s_ease-in_both]";
  const focusSelf = (e: Event) => {
    // focus the surface itself so no control shows a focus ring until the user tabs
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus();
  };
  return (
    <RadixDialog.Portal container={container ?? undefined}>
      <style href="ui-dialog-motion" precedence="default">{KEYFRAMES}</style>
      {modal ? (
        <RadixDialog.Overlay className={cn(container ? "absolute" : "fixed", scrim, overlayClassName)}>
          <RadixDialog.Content
            ref={ref}
            {...(description ? {} : { "aria-describedby": undefined })}
            className={cn(surface, motion("open"), widths[size], className)}
            onOpenAutoFocus={focusSelf}
            tabIndex={-1}
            {...props}
          >
            {body}
          </RadixDialog.Content>
        </RadixDialog.Overlay>
      ) : (
        <RadixDialog.Content
          ref={ref}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn("group/dlg", container ? "absolute" : "fixed", scrim, overlayClassName)}
          onOpenAutoFocus={focusSelf}
          tabIndex={-1}
          {...props}
        >
          <div className={cn(surface, motion("group"), widths[size], className)}>{body}</div>
        </RadixDialog.Content>
      )}
    </RadixDialog.Portal>
  );
});
