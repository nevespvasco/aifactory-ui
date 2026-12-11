import { useId, useState, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { cn } from "@/lib/cn";

interface FieldBase {
  /** Unique field id, passed to callbacks. */
  id: string;
  /** Section label. */
  label: string;
  /** Helper text under the control. */
  hint?: ReactNode;
  /** Trailing icon inside the control. */
  icon?: ReactNode;
}

export interface ActionField extends FieldBase {
  kind: "action";
  /** Text of the full-width action button. */
  text: string;
}

export interface TextFieldDef extends FieldBase {
  kind: "text";
  /** Fixed, non-editable prefix such as `https://`. */
  prefix?: string;
  /** Initial value. */
  defaultValue?: string;
  placeholder?: string;
  /** Returns whether the value is valid; drives the trailing check / cross. */
  validate?: (value: string) => boolean;
}

export interface SelectField extends FieldBase {
  kind: "select";
  /** Initial value. */
  defaultValue?: string;
  options: { value: string; label: string }[];
}

export type IntegrationField = ActionField | TextFieldDef | SelectField;

export interface IntegrationSettingsProps {
  /** Brand mark of the integration. */
  icon: ReactNode;
  /** Integration name. */
  name: string;
  /** Small counter badge next to the name. */
  badge?: ReactNode;
  /** Line under the name, e.g. connection date. */
  description?: ReactNode;
  /** Controlled enabled state. */
  enabled?: boolean;
  /** Initial enabled state when uncontrolled. */
  defaultEnabled?: boolean;
  /** Called when the switch is toggled. */
  onEnabledChange?: (enabled: boolean) => void;
  /** Settings sections. */
  fields: IntegrationField[];
  /** Called when a text or select field changes. */
  onFieldChange?: (id: string, value: string) => void;
  /** Called when an action field is pressed. */
  onAction?: (id: string) => void;
  className?: string;
}

const shell =
  "flex h-9 w-full items-center rounded-md border border-line bg-surface px-[0.625rem] text-[0.90625rem] text-fg " +
  "transition-[border-color,box-shadow,background-color] duration-150 ease-out-quint " +
  "hover:border-line-strong focus-within:border-accent focus-within:shadow-[0_0_0_3px_rgb(91_141_239/0.22)]";
const trailing = "ml-2 grid size-4 shrink-0 place-items-center text-muted [&_svg]:size-4 [&_svg]:stroke-[1.6]";

/** Settings card for a connected integration: header with on/off switch and a list of field sections. */
export function IntegrationSettings({
  icon,
  name,
  badge,
  description,
  enabled: enabledProp,
  defaultEnabled = true,
  onEnabledChange,
  fields,
  onFieldChange,
  onAction,
  className,
}: IntegrationSettingsProps) {
  const uid = useId();
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultEnabled);
  const enabled = enabledProp ?? inner;
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.filter((f) => f.kind !== "action").map((f) => [f.id, (f as TextFieldDef | SelectField).defaultValue ?? ""])),
  );
  const set = (id: string, v: string) => {
    setValues((p) => ({ ...p, [id]: v }));
    onFieldChange?.(id, v);
  };

  return (
    <section className={cn("w-[35.125rem] overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}>
      <header className="flex h-[5rem] items-center gap-[0.875rem] pr-[1.125rem] pl-[1.0625rem]">
        <span className="grid size-[2.75rem] shrink-0 place-items-center rounded-[0.625rem] bg-sunken shadow-[0_0_0_1px_rgb(255_255_255/0.05)] [&_svg]:size-[1.875rem]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-[0.5625rem] text-[1.0625rem] leading-[1.375rem] font-medium text-fg">
            <span className="truncate">{name}</span>
            {badge !== undefined && (
              <span className="rounded-[0.3125rem] bg-raised px-[0.375rem] text-[0.71875rem] leading-[1.0625rem] tracking-[0.03em] text-muted tabular-nums">{badge}</span>
            )}
          </h3>
          {description && <p className="mt-px truncate text-[0.90625rem] leading-[1.125rem] text-subtle">{description}</p>}
        </div>
        <Switch.Root
          checked={enabled}
          aria-label={`Enable ${name}`}
          onCheckedChange={(c) => {
            if (enabledProp === undefined) setInner(c);
            onEnabledChange?.(c);
          }}
          className="relative h-[1.125rem] w-[2rem] shrink-0 rounded-full bg-hover transition-colors duration-200 ease-out-quint data-[state=checked]:bg-[#3d9df3]"
        >
          <Switch.Thumb className="block size-[0.8125rem] translate-x-[0.15625rem] rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.35)] transition-transform duration-200 ease-spring data-[state=checked]:translate-x-[1.03125rem]" />
        </Switch.Root>
      </header>

      <div className={cn("transition-opacity duration-200", !enabled && "opacity-45")}>
        {fields.map((f) => {
          const id = `${uid}-${f.id}`;
          const hintId = f.hint ? `${id}-hint` : undefined;
          const v = values[f.id] ?? "";
          const valid = f.kind === "text" && f.validate ? f.validate(v) : undefined;
          return (
            <div key={f.id} className="border-t border-line px-[1.125rem] pt-[1.0625rem] pb-[1.0625rem]">
              <label htmlFor={id} className="block text-[0.90625rem] leading-5 font-medium text-fg">
                {f.label}
              </label>
              <div className="mt-[0.5rem]">
                {f.kind === "action" && (
                  <button
                    id={id}
                    type="button"
                    disabled={!enabled}
                    aria-describedby={hintId}
                    onClick={() => onAction?.(f.id)}
                    className="flex h-9 w-full items-center rounded-md bg-raised px-[0.6875rem] text-left text-[0.90625rem] text-muted shadow-[0_0_0_1px_rgb(255_255_255/0.04)] transition-[background-color,color,transform] duration-150 ease-out-quint hover:bg-hover hover:text-fg active:scale-[0.995] disabled:pointer-events-none"
                  >
                    <span className="flex-1 truncate">{f.text}</span>
                    {f.icon && <span className={trailing}>{f.icon}</span>}
                  </button>
                )}
                {f.kind === "text" && (
                  <div className={shell}>
                    {f.prefix && <span className="mr-[0.125rem] text-faint select-none">{f.prefix}</span>}
                    <input
                      id={id}
                      value={v}
                      disabled={!enabled}
                      placeholder={f.placeholder}
                      aria-invalid={valid === false || undefined}
                      aria-describedby={hintId}
                      spellCheck={false}
                      onChange={(e) => set(f.id, e.target.value)}
                      className="h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-subtle"
                    />
                    <span className={trailing}>
                      <AnimatePresence mode="wait" initial={false}>
                        {valid === undefined ? (
                          f.icon
                        ) : (
                          <motion.span
                            key={String(valid)}
                            initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.5, opacity: 0 }}
                            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                            className={valid ? "text-success" : "text-danger"}
                          >
                            {valid ? <Check aria-label="Valid" /> : <X aria-label="Invalid" />}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                  </div>
                )}
                {f.kind === "select" && (
                  <div className={cn(shell, "relative")}>
                    <select
                      id={id}
                      value={v}
                      disabled={!enabled}
                      aria-describedby={hintId}
                      onChange={(e) => set(f.id, e.target.value)}
                      className="absolute inset-0 cursor-pointer appearance-none rounded-md bg-transparent px-[0.625rem] pr-9 text-fg outline-none"
                    >
                      {f.options.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <span className={cn(trailing, "pointer-events-none ml-auto")}>{f.icon ?? <ChevronsUpDown />}</span>
                  </div>
                )}
              </div>
              {f.hint && (
                <p id={hintId} className="mt-[0.375rem] text-[0.84375rem] leading-[1.125rem] text-subtle">
                  {f.hint}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
