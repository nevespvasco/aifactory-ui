import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { Separator as SeparatorPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";

export interface SeparatorProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Direction of the rule. Vertical separators stretch to the height of their flex parent. */
  orientation?: "horizontal" | "vertical";
  /** Purely visual separators are hidden from assistive tech (default). Set `false` for a semantic `role="separator"`. */
  decorative?: boolean;
  /** Optional caption rendered in the middle of a horizontal rule ("Today", "Earlier"). */
  label?: ReactNode;
  /** Where the caption sits along the rule. */
  labelAlign?: "start" | "center" | "end";
  /** `strong` uses the more visible line colour. */
  tone?: "default" | "strong";
}

/** A 1px rule between content, optionally carrying a centred caption. */
export const Separator = forwardRef<HTMLDivElement, SeparatorProps>(function Separator(
  { orientation = "horizontal", decorative = true, label, labelAlign = "center", tone = "default", className, ...props },
  ref,
) {
  const line = tone === "strong" ? "bg-line-strong" : "bg-line";

  if (label != null && orientation === "horizontal") {
    return (
      <div
        ref={ref}
        role={decorative ? "presentation" : "separator"}
        aria-orientation={decorative ? undefined : "horizontal"}
        className={cn("flex w-full items-center gap-2.5 text-[0.75rem] leading-4 text-subtle", className)}
        {...props}
      >
        {labelAlign !== "start" && <span aria-hidden className={cn("h-px flex-1", line)} />}
        <span className="shrink-0">{label}</span>
        {labelAlign !== "end" && <span aria-hidden className={cn("h-px flex-1", line)} />}
      </div>
    );
  }

  return (
    <SeparatorPrimitive.Root
      ref={ref}
      orientation={orientation}
      decorative={decorative}
      className={cn("shrink-0", line, orientation === "horizontal" ? "h-px w-full" : "w-px self-stretch", className)}
      {...props}
    />
  );
});
