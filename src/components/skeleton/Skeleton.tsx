import { forwardRef, type CSSProperties, type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  /** `line` is a pill-shaped text placeholder, `block` a rounded square (icons, thumbnails), `circle` an avatar. */
  shape?: "line" | "block" | "circle";
  /** CSS width (number = px). Defaults to 100% for lines. */
  width?: number | string;
  /** CSS height (number = px). Defaults: line 10px, block/circle 16px. */
  height?: number | string;
  /** Sweep a highlight across the placeholder. */
  animated?: boolean;
  /** Delay the sweep (ms) so stacked placeholders ripple instead of flashing in unison. */
  delay?: number;
}

/** Placeholder for content that is still loading. Wrap a group in an element with `aria-busy`. */
export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(function Skeleton(
  { shape = "line", width, height, animated = true, delay = 0, className, style, ...props },
  ref,
) {
  const size: CSSProperties = {
    width: width ?? (shape === "line" ? "100%" : 16),
    height: height ?? (shape === "line" ? 10 : 16),
  };
  return (
    <div
      ref={ref}
      aria-hidden
      data-shape={shape}
      className={cn(
        "relative shrink-0 overflow-hidden bg-[#29292c]",
        shape === "line" && "rounded-full",
        shape === "block" && "rounded-[0.3125rem]",
        shape === "circle" && "rounded-full",
        className,
      )}
      style={{ ...size, ...style }}
      {...props}
    >
      {animated && (
        <span
          className="absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_35%,rgb(255_255_255/0.09)_50%,transparent_65%)] bg-[length:300%_100%]"
          style={{ animationDuration: "2s", animationDelay: `${delay}ms` }}
        />
      )}
    </div>
  );
});
