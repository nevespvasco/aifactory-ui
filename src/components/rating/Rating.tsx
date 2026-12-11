import { useId, useState } from "react";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";

export interface RatingProps {
  /** Current rating (controlled). Fractions are drawn as partial stars in read-only mode. */
  value?: number;
  /** Initial rating (uncontrolled). */
  defaultValue?: number;
  /** Fires when the user picks a rating. */
  onValueChange?: (value: number) => void;
  /** Number of stars. */
  max?: number;
  /** Star size: sm 14px (summaries), md 18px (input). */
  size?: "sm" | "md";
  /** Display only: no hover, focus or selection. */
  readOnly?: boolean;
  /** Disables the control. */
  disabled?: boolean;
  /** Word for each star value (index 0 = one star), shown next to the stars by `showLabel`. */
  labels?: string[];
  /** Renders the word for the hovered or selected value after the stars. */
  showLabel?: boolean;
  /** Accessible name of the group. */
  "aria-label"?: string;
  /** Class for the root. */
  className?: string;
}

const STAR = "M12 3.6l2.5 5.3 5.8.8-4.2 4 1 5.8L12 16.8l-5.1 2.7 1-5.8-4.2-4 5.8-.8z";

function Star({ fill, px, id }: { fill: number; px: number; id: string }) {
  const partial = fill > 0 && fill < 1;
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={px} height={px} className="block">
      {partial && (
        <defs>
          <clipPath id={id}>
            <rect x="0" y="0" width={24 * fill} height="24" />
          </clipPath>
        </defs>
      )}
      <path
        d={STAR}
        strokeWidth="2.6"
        strokeLinejoin="round"
        className={cn("transition-[fill,stroke] duration-150", fill >= 1 ? "fill-[#f1be17] stroke-[#f1be17]" : "fill-[#363636] stroke-[#363636]")}
      />
      {partial && (
        <path d={STAR} strokeWidth="2.6" strokeLinejoin="round" className="fill-[#f1be17] stroke-[#f1be17]" clipPath={`url(#${id})`} />
      )}
    </svg>
  );
}

/** Star rating: a radio group with hover preview, or a read-only fractional summary. */
export function Rating({
  value,
  defaultValue = 0,
  onValueChange,
  max = 5,
  size = "md",
  readOnly,
  disabled,
  labels,
  showLabel,
  className,
  ...props
}: RatingProps) {
  const id = useId().replace(/:/g, "");
  const [inner, setInner] = useState(defaultValue);
  const [hover, setHover] = useState<number | null>(null);
  const current = value ?? inner;
  const px = size === "sm" ? 15 : 19;
  const stars = Array.from({ length: max }, (_, i) => i + 1);

  if (readOnly) {
    return (
      <span
        role="img"
        aria-label={props["aria-label"] ?? `${current} out of ${max}`}
        className={cn("inline-flex items-center", size === "sm" ? "gap-0" : "gap-[0.4375rem]", className)}
      >
        {stars.map((n) => (
          <Star key={n} px={px} id={`${id}-${n}`} fill={Math.min(1, Math.max(0, current - n + 1))} />
        ))}
      </span>
    );
  }

  const shown = hover ?? current;
  return (
    <span className={cn("inline-flex items-center", className)}>
      <RadioGroup.Root
        aria-label={props["aria-label"]}
        orientation="horizontal"
        disabled={disabled}
        value={current ? String(current) : ""}
        onValueChange={(next) => {
          setInner(Number(next));
          onValueChange?.(Number(next));
        }}
        onMouseLeave={() => setHover(null)}
        className={cn("inline-flex items-center", disabled && "opacity-45")}
      >
        {stars.map((n) => (
          <RadioGroup.Item
            key={n}
            value={String(n)}
            aria-label={labels?.[n - 1] ? `${n} – ${labels[n - 1]}` : `${n}`}
            onMouseEnter={() => setHover(n)}
            className={cn(
              "rounded-sm transition-transform duration-150 ease-spring hover:scale-115 active:scale-95 disabled:pointer-events-none",
              size === "sm" ? "p-0" : "px-[0.21875rem] py-1",
            )}
          >
            <Star px={px} id={`${id}-${n}`} fill={n <= shown ? 1 : 0} />
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      {showLabel && (
        <span aria-hidden className="ml-auto min-w-16 pl-3 text-right text-xs text-muted">
          {labels?.[shown - 1] ?? ""}
        </span>
      )}
    </span>
  );
}
