import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Tooltip } from "@/components/tooltip";

export interface CopyButtonLabels {
  /** Name of the button before copying. */
  copy: string;
  /** Name of the button for a moment after copying. */
  copied: string;
}

const defaultLabels: CopyButtonLabels = { copy: "Copy", copied: "Copied" };

export interface CopyButtonProps {
  /** What goes on the clipboard, or a function that makes it when the button is pressed. */
  text: string | (() => string);
  /** Called after the text reached the clipboard. */
  onCopy?: (text: string) => void;
  /** Called when the clipboard refused (no permission, no secure context). */
  onError?: (error: unknown) => void;
  /** How long the confirmation shows, in ms. */
  confirmMs?: number;
  /** Override any UI text. */
  labels?: Partial<CopyButtonLabels>;
  className?: string;
}

/** An icon button that copies text to the clipboard and turns into a check for a moment. */
export function CopyButton({ text, onCopy, onError, confirmMs = 1500, labels, className }: CopyButtonProps) {
  const label = { ...defaultLabels, ...labels };
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const value = typeof text === "function" ? text() : text;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), confirmMs);
      onCopy?.(value);
    } catch (error) {
      onError?.(error);
    }
  };

  const name = copied ? label.copied : label.copy;
  return (
    <Tooltip content={name}>
      <Button variant="ghost" size="sm" iconOnly aria-label={name} onClick={() => void copy()} className={cn(copied && "text-success", className)}>
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      </Button>
    </Tooltip>
  );
}
