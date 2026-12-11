import { useId, type ButtonHTMLAttributes } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/cn";
import { Tooltip } from "@/components/tooltip";

export interface InfoTipLabels {
  /** Accessible name of the button, given what it is about. */
  more: (topic: string) => string;
}

const defaultLabels: InfoTipLabels = { more: (topic) => `More about ${topic}` };

export interface InfoTipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** The detail that does not need to be on screen all the time: a sentence or two of plain text. */
  text: string;
  /** What it is about; names the button. */
  topic: string;
  /** Side of the icon the bubble opens on. */
  side?: "top" | "right" | "bottom" | "left";
  /** Override any UI text. */
  labels?: Partial<InfoTipLabels>;
}

/** A small "i" for the detail behind a short line of helper text, shown on hover and keyboard focus. The text is also the button's description. */
export function InfoTip({ text, topic, side = "top", labels, className, ...props }: InfoTipProps) {
  const descriptionId = useId();
  const label = { ...defaultLabels, ...labels };
  return (
    <Tooltip content={text} side={side} variant="raised" wrap>
      <button
        type="button"
        aria-label={label.more(topic)}
        aria-describedby={descriptionId}
        className={cn("inline-flex size-4 shrink-0 cursor-help items-center justify-center rounded-full text-subtle transition-colors hover:text-fg focus-visible:text-fg", className)}
        {...props}
      >
        <Info aria-hidden className="size-3.5" />
        <span id={descriptionId} className="sr-only">{text}</span>
      </button>
    </Tooltip>
  );
}
