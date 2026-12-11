import { forwardRef, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SecretFieldLabels {
  /** Name of the toggle while the text is hidden. */
  show: string;
  /** Name of the toggle while the text is shown. */
  hide: string;
}

const defaultLabels: SecretFieldLabels = { show: "Show", hide: "Hide" };

export interface SecretFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  /** Draw the text in the monospace font (keys, tokens). */
  mono?: boolean;
  /** Class for the outer wrapper. */
  wrapperClassName?: string;
  /** Override any UI text. */
  labels?: Partial<SecretFieldLabels>;
}

/** A password-style field with a show/hide toggle inside it. Give it its own label through `aria-label` or a `<label htmlFor>`. */
export const SecretField = forwardRef<HTMLInputElement, SecretFieldProps>(function SecretField(
  { mono = true, wrapperClassName, labels, className, disabled, ...props },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const text = { ...defaultLabels, ...labels };
  return (
    <div className={cn("relative flex min-w-0 items-center", wrapperClassName)}>
      <input
        ref={ref}
        type={visible ? "text" : "password"}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        className={cn(
          "h-8 w-full min-w-0 rounded-lg bg-surface pl-2.5 pr-8 text-[0.8125rem] text-fg outline-none ring-1 ring-line placeholder:text-subtle focus:ring-line-strong disabled:opacity-45",
          mono && "font-mono",
          className,
        )}
        {...props}
      />
      <button
        type="button"
        aria-label={visible ? text.hide : text.show}
        aria-pressed={visible}
        disabled={disabled}
        onClick={() => setVisible((v) => !v)}
        className="absolute right-1.5 grid size-5 place-items-center rounded-sm text-subtle hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-45"
      >
        {visible ? <EyeOff aria-hidden className="size-3.5" /> : <Eye aria-hidden className="size-3.5" />}
      </button>
    </div>
  );
});
