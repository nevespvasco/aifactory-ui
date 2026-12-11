import { useId, type HTMLAttributes, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface CollapseProps extends HTMLAttributes<HTMLDivElement> {
  /** Whether the region is open. */
  open: boolean;
  children?: ReactNode;
}

/** A region whose height slides open and closed. Closed content stays in the page but is hidden from keyboard and assistive tech. */
export function Collapse({ open, children, className, ...props }: CollapseProps) {
  return (
    <div
      data-open={open}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] transition-[grid-template-rows] duration-200 ease-out-quint motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        className,
      )}
      {...props}
    >
      <div inert={!open} className="min-h-0 min-w-0 overflow-hidden">
        {children}
      </div>
    </div>
  );
}

export interface DisclosureProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** What the button says. */
  summary: ReactNode;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state. */
  defaultOpen?: boolean;
  /** Called when the button toggles the region. */
  onOpenChange?: (open: boolean) => void;
  /** Content shown when open. */
  children?: ReactNode;
  /** Class for the button. */
  summaryClassName?: string;
}

/** A button that opens and closes a region below it (`aria-expanded`, `aria-controls`, a turning chevron). */
export function Disclosure({ summary, open: openProp, defaultOpen = false, onOpenChange, children, className, summaryClassName, ...props }: DisclosureProps) {
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const id = useId();
  return (
    <div className={cn("min-w-0", className)} {...props}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={cn("inline-flex items-center gap-1 rounded-sm py-0.5 text-[0.8125rem] text-muted transition-colors duration-150 hover:text-fg", summaryClassName)}
      >
        <ChevronRight aria-hidden className={cn("size-3.5 shrink-0 transition-transform duration-200", open && "rotate-90")} />
        {summary}
      </button>
      <Collapse id={id} open={open}>
        {children}
      </Collapse>
    </div>
  );
}
