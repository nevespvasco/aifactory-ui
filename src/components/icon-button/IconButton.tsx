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
    "bg-[#1b1b1e] text-white/50 light:text-black/60 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)] " +
    "hover:text-white/90 hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)] " +
    "aria-pressed:bg-white/9 aria-pressed:text-white/90 aria-pressed:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)] " +
    "light:bg-surface light:text-muted light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)] light:hover:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)] " +
    "light:hover:bg-raised light:hover:text-fg light:aria-pressed:bg-raised light:aria-pressed:text-fg light:aria-pressed:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)]",
  ghost:
    "text-white/50 light:text-black/60 hover:bg-white/6 hover:text-white/90 aria-pressed:bg-white/9 aria-pressed:text-white/90 aria-pressed:hover:bg-white/6 " +
    "light:text-muted light:hover:bg-raised light:hover:text-fg light:aria-pressed:bg-raised light:aria-pressed:text-fg light:aria-pressed:hover:bg-raised",
  solid: "bg-white/90 text-[#161618] hover:bg-white/82 light:bg-solid light:text-solid-fg light:hover:bg-solid-hover",
  danger: "bg-[#3e2a2a] text-[#ff8a7a] hover:bg-[#4a3030] light:bg-danger-bg light:text-danger light:hover:bg-danger-bg-hover",
};

const sizes: Record<IconButtonSize, string> = {
  sm: "size-6 [&_svg]:size-[0.875rem]",
  md: "size-7 [&_svg]:size-[0.9375rem]",
  lg: "size-8 [&_svg]:size-[1.0625rem]",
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
        "inline-grid shrink-0 place-items-center rounded-[6px] select-none",
        "transition-[background-color,color,border-color,box-shadow,opacity,transform]",
        "[transition-duration:140ms,140ms,140ms,140ms,140ms,160ms]",
        "[transition-timing-function:ease,ease,ease,ease,ease,var(--ease-out-quint)]",
        "active:scale-[0.94] disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0 [&_svg]:stroke-[1.6]",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      <span data-slot="icon" className="inline-flex items-center justify-center">
        {loading ? (
          <span aria-hidden className="size-3 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
        ) : (
          children
        )}
      </span>
    </button>
  );
});
