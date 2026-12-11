import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type IconButtonVariant = "secondary" | "ghost" | "solid" | "danger";
export type IconButtonSize = "sm" | "md" | "lg";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  /** Accessible name; icon-only buttons have no visible text. */
  "aria-label": string;
  /** The icon. */
  children: ReactNode;
  /** Visual style. */
  variant?: IconButtonVariant;
  /** Square size: sm 24px, md 28px, lg 32px. */
  size?: IconButtonSize;
  /** Toggle state. When defined the button gets `aria-pressed` and a filled background while on. */
  pressed?: boolean;
  /** Shows a spinner and blocks interaction. */
  loading?: boolean;
}

const variants: Record<IconButtonVariant, string> = {
  secondary:
    "bg-surface text-fg-soft shadow-[0_0_0_1px_rgb(255_255_255/0.07),0_1px_2px_rgb(0_0_0/0.3)] hover:bg-raised hover:text-fg",
  ghost: "text-muted hover:bg-raised hover:text-fg aria-pressed:bg-raised aria-pressed:text-fg",
  solid: "bg-solid text-solid-fg shadow-button hover:bg-solid-hover",
  danger: "bg-danger-bg text-danger hover:bg-danger-bg-hover",
};

const sizes: Record<IconButtonSize, string> = {
  sm: "size-6 rounded-sm [&_svg]:size-[0.875rem]",
  md: "size-7 rounded-md [&_svg]:size-[0.9375rem]",
  lg: "size-8 rounded-md [&_svg]:size-[1.0625rem]",
};

/** Square button holding a single icon. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { variant = "secondary", size = "md", pressed, loading, disabled, className, children, type, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      disabled={disabled || loading}
      aria-pressed={pressed}
      aria-busy={loading || undefined}
      data-variant={variant}
      className={cn(
        "inline-grid shrink-0 place-items-center select-none",
        "transition-[background-color,color,box-shadow,transform,opacity] duration-150 ease-out-quint",
        "active:scale-[0.94] disabled:pointer-events-none disabled:opacity-40 [&_svg]:stroke-[1.6]",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <span aria-hidden className="size-3 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
      ) : (
        children
      )}
    </button>
  );
});
