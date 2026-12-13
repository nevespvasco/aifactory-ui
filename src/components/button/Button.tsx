import { forwardRef, isValidElement, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual style. */
  variant?: ButtonVariant;
  /** Height: sm 28px, md 32px, lg 37px. */
  size?: ButtonSize;
  /** Icon rendered before the label. */
  leadingIcon?: ReactNode;
  /** Icon rendered after the label. */
  trailingIcon?: ReactNode;
  /** Square button for a lone icon. Requires `aria-label`. */
  iconOnly?: boolean;
  /** Shows a spinner in place of the leading icon, dims the label and ignores clicks. The button stays focusable (`aria-disabled`, not `disabled`), so keyboard focus survives the wait. */
  loading?: boolean;
  /** Render as the child element (e.g. a link) instead of a `<button>`. */
  asChild?: boolean;
  /**
   * Play the label and icon entrance (rise, unblur) when the button mounts. Without it the entrance only plays when
   * the label text or an icon changes, e.g. "Copy link" → "Copied".
   */
  animateOnMount?: boolean;
}

const base =
  "group/button relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-[7px] font-medium " +
  "transition-[background-color,color,border-color,box-shadow,opacity,transform] " +
  "[transition-duration:140ms,140ms,140ms,140ms,140ms,160ms] " +
  "[transition-timing-function:ease,ease,ease,ease,ease,var(--ease-out-quint)] " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 " +
  "[&_svg]:shrink-0 [&_svg]:stroke-[1.5]";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-white/90 text-[#161618] hover:bg-white/82 " +
    "light:bg-solid light:text-solid-fg light:hover:bg-solid-hover",
  secondary:
    "bg-[#1c1c1e] text-white/90 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)] [--btn-icon:rgb(255_255_255/0.5)] " +
    "light:bg-surface light:text-fg light:shadow-button light:hover:shadow-button light:hover:bg-raised light:[--btn-icon:var(--color-fg-soft)]",
  ghost:
    "text-white/62 hover:bg-white/6 hover:text-white/90 [--btn-icon:rgb(255_255_255/0.5)] hover:[--btn-icon:rgb(255_255_255/0.9)] " +
    "light:text-muted light:hover:bg-raised light:hover:text-fg light:[--btn-icon:currentColor] light:hover:[--btn-icon:currentColor]",
  danger: "bg-[#3e2a2a] text-[#ff8a7a] hover:bg-[#4a3030] light:bg-danger-bg light:text-danger light:hover:bg-danger-bg-hover",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-7 gap-[5px] px-[9px] text-sm [&_svg]:size-4 [--btn-icon-edge:-2.5px] [--in-y:4px]",
  md: "h-8 gap-[6.5px] px-[11.5px] text-[0.9375rem] [&_svg]:size-[18.5px] [--btn-icon-edge:-2px] [--in-y:5px]",
  lg: "h-[37px] gap-[7px] px-[13.75px] text-[0.9375rem] [&_svg]:size-[18.5px] [--btn-icon-edge:-2px] [--in-y:5px]",
};

const labelLeading: Record<ButtonSize, string> = { sm: "leading-[18.5px]", md: "leading-[23px]", lg: "leading-[23px]" };

const iconSizes: Record<ButtonSize, string> = { sm: "size-7 px-0", md: "size-8 px-0", lg: "size-[37px] px-0" };

const LABEL_IN = "animate-[ui-in_0.48s_cubic-bezier(0.25,1,0.5,1)_both] [--in-blur:3px]";
const ICON_IN = "animate-[ui-in_0.52s_cubic-bezier(0.25,1,0.5,1)_both] [--in-y:0px] [--in-scale:0.7] [--in-blur:2px]";

function contentKey(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(contentKey).join("|");
  if (isValidElement(node)) {
    const type = node.type as string | { displayName?: string; name?: string; render?: { name?: string } };
    const name =
      typeof type === "string" ? type : (type.displayName ?? type.name ?? type.render?.name ?? "c");
    return `<${name}${node.key != null ? `#${node.key}` : ""}>`;
  }
  return "?";
}

/** True once `key` has differed from its first value (or from the start when `onMount`). */
function useEntrance(key: string, onMount: boolean) {
  const [first] = useState(key);
  const [changed, setChanged] = useState(false);
  if (!changed && key !== first) setChanged(true);
  return onMount || changed || key !== first;
}

function isText(node: ReactNode): node is string | number {
  return typeof node === "string" || typeof node === "number";
}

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
    animateOnMount = false,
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
  const spinner = (
    <span aria-hidden className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
  );
  const lead = loading ? spinner : leadingIcon;
  const leadKey = loading ? "<spinner>" : contentKey(leadingIcon);
  const trailKey = contentKey(trailingIcon);
  const labelKey = contentKey(children);
  const leadIn = useEntrance(leadKey, animateOnMount);
  const trailIn = useEntrance(trailKey, animateOnMount);
  const labelIn = useEntrance(labelKey, animateOnMount);

  const icon = (node: ReactNode, key: string, play: boolean, edge?: "start" | "end") =>
    node == null || node === false ? null : (
      <span
        key={key}
        data-slot="icon"
        className={cn(
          "inline-flex shrink-0 items-center justify-center text-(--btn-icon,currentColor) transition-colors",
          edge === "start" && "ml-(--btn-icon-edge)",
          edge === "end" && "mr-(--btn-icon-edge)",
          play && ICON_IN,
        )}
      >
        {node}
      </span>
    );

  let body: ReactNode;
  if (asChild) body = children;
  else if (iconOnly) body = loading ? icon(spinner, "<spinner>", leadIn) : icon(children, labelKey, labelIn);
  else
    body = (
      <>
        {icon(lead, leadKey, leadIn, "start")}
        {isText(children) ? (
          <span
            key={labelKey}
            data-slot="label"
            className={cn(labelLeading[size], "transition-opacity", loading && "opacity-50", labelIn && LABEL_IN)}
          >
            {children}
          </span>
        ) : (
          children
        )}
        {icon(trailingIcon, trailKey, trailIn, "end")}
      </>
    );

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
      {body}
    </Comp>
  );
});
