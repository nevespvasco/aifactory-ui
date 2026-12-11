import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style. */
  variant?: ButtonVariant;
  /** Height: sm 28px, md 32px, lg 36px. */
  size?: ButtonSize;
  /** Icon rendered before the label. */
  leadingIcon?: ReactNode;
  /** Icon rendered after the label. */
  trailingIcon?: ReactNode;
  /** Square button for a lone icon. Requires `aria-label`. */
  iconOnly?: boolean;
  /** Shows a spinner and ignores clicks. The button stays focusable (`aria-disabled`, not `disabled`), so keyboard focus survives the wait. */
  loading?: boolean;
  /** Render as the child element (e.g. a link) instead of a `<button>`. */
  asChild?: boolean;
}

const base =
  "relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium " +
  "transition-[background-color,color,box-shadow,transform,opacity] duration-150 ease-out-quint " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 " +
  "[&_svg]:size-[1.125rem] [&_svg]:shrink-0 [&_svg]:stroke-[1.5]";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-solid text-solid-fg shadow-button hover:bg-solid-hover",
  secondary:
    "bg-surface text-fg shadow-button hover:bg-raised [&_svg]:text-fg-soft",
  ghost: "text-muted hover:bg-raised hover:text-fg",
  danger: "bg-danger-bg text-danger hover:bg-danger-bg-hover",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-sm",
  md: "h-8 px-3 text-[0.9375rem]",
  lg: "h-9 px-3.5 text-[0.9375rem]",
};

const iconSizes: Record<ButtonSize, string> = { sm: "size-7 px-0", md: "size-8 px-0", lg: "size-9 px-0" };

/** Button with variants and sizes, optional leading and trailing icons, an icon-only form and a loading state; renders as its child (e.g. a link) with `asChild`. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "secondary",
    size = "md",
    leadingIcon,
    trailingIcon,
    iconOnly,
    loading,
    asChild,
    className,
    children,
    disabled,
    type,
    onClick,
    ...props
  },
  ref,
) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? "button")}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      data-variant={variant}
      className={cn(base, variants[variant], sizes[size], iconOnly && iconSizes[size], loading && "cursor-progress", className)}
      onClick={
        loading
          ? (event) => {
              event.preventDefault();
            }
          : onClick
      }
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? (
            <span
              aria-hidden
              className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent"
            />
          ) : (
            leadingIcon
          )}
          {children}
          {trailingIcon}
        </>
      )}
    </Comp>
  );
});
