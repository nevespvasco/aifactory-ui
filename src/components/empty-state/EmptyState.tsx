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

export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  { icon, title, description, action, variant = "card", className, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(
        "flex flex-col items-center text-center",
        variant === "card" ? "rounded-2xl border border-line bg-raised px-6 py-12" : "px-6 py-[15px]",
        className,
      )}
      {...props}
    >
      {icon && (
        <div
          aria-hidden
          className={cn("grid size-[42px] shrink-0 place-items-center rounded-lg bg-hover text-muted [&_svg]:size-[18px] [&_svg]:stroke-[1.5]", "mb-4")}
        >
          {icon}
        </div>
      )}
      <h3 className="text-[13px] font-medium leading-5 text-fg">{title}</h3>
      {description && <p className="mt-1 max-w-[222px] text-[13px] leading-5 text-[#85858a]">{description}</p>}
      {action && <div className="mt-[17.5px]">{action}</div>}
    </div>
  );
});
