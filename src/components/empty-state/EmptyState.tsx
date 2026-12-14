import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Icon shown inside the tile above the title. */
  icon?: ReactNode;
  /** Heading text. */
  title: ReactNode;
  /** Supporting copy below the title. */
  description?: ReactNode;
  /** Call to action, typically a `Button`. */
  action?: ReactNode;
  /** `card` draws a bordered raised surface; `bare` has no chrome (for use inside panels). */
  variant?: "card" | "bare";
}

/** Empty state with an icon tile, title, supporting copy and a call to action; as a bordered card or bare inside a panel. */
export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  { icon, title, description, action, variant = "card", className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        "flex flex-col items-center text-center",
        variant === "card" ? "ring-inset-soft rounded-xl bg-white/3 px-6 py-12" : "px-6 py-[0.9375rem]",
        className,
      )}
      {...props}
    >
      {icon && (
        <div
          aria-hidden
          className="mb-4 grid size-[2.625rem] shrink-0 place-items-center rounded-[0.6875rem] bg-white/6 text-white/50 [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]"
        >
          {icon}
        </div>
      )}
      <h3 className="text-[0.8125rem] font-medium leading-5 text-white">{title}</h3>
      {description && <p className="mt-1 max-w-[13.875rem] text-[0.8125rem] leading-5 text-white/50 light:text-black/60">{description}</p>}
      {action && <div className="mt-[1.09375rem]">{action}</div>}
    </div>
  );
});
