import { useEffect, useId, useRef, useState, type FormEvent, type FormHTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface StepperField {
  /** Key in the values object. */
  name: string;
  /** Label above the input. */
  label: string;
  /** Placeholder text. */
  placeholder?: string;
  /** Fixed text before the value, e.g. `affect.app/`. */
  prefix?: string;
  /** Helper text under the input. */
  hint?: string;
  /** Input type. */
  type?: "text" | "email" | "number";
  /** Step cannot be continued while this is empty. */
  required?: boolean;
  /** Mirror another field as a URL slug until the user edits this one by hand. */
  slugOf?: string;
  /** Choices; renders a radio list instead of a text input. */
  options?: { value: string; label: string; description?: string }[];
}

export interface StepperStep {
  /** Stable id. */
  id: string;
  /** Short name shown in the step bar. */
  label: string;
  /** Heading of the step. */
  title: string;
  /** Sentence under the heading. */
  description?: string;
  /** Fields of the step. A step without fields shows a review of everything entered. */
  fields?: StepperField[];
}

export interface StepperAutoType {
  /** Field to type into (on the first step). */
  field: string;
  /** Text to type. */
  text: string;
  /** Delay before the first keystroke, ms. */
  startDelay?: number;
  /** Delay between keystrokes, ms. */
  charDelay?: number;
}

/** Every piece of UI text, so the form can be translated. */
export interface StepperFormLabels {
  /** Accessible name of the step bar. */
  steps: string;
  /** Review value of a field nobody filled in. */
  notSet: string;
  /** Forward button (overridden by `continueLabel`). */
  continue: string;
  /** Back button (overridden by `backLabel`). */
  back: string;
  /** Forward button on the last step (overridden by `submitLabel`). */
  finish: string;
  /** Shown instead of the card body when `steps` is empty. */
  noSteps: string;
}

const defaultLabels: StepperFormLabels = {
  steps: "Steps",
  notSet: "Not set",
  continue: "Continue",
  back: "Back",
  finish: "Finish",
  noSteps: "No steps",
};

export interface StepperFormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, "onSubmit" | "children"> {
  /** Steps, in order. */
  steps: StepperStep[];
  /** Field values keyed by field name (controlled). */
  values?: Record<string, string>;
  /** Initial values keyed by field name when uncontrolled. */
  defaultValues?: Record<string, string>;
  /** Index of the visible step (controlled). */
  step?: number;
  /** Step shown first when uncontrolled. */
  defaultStep?: number;
  /** Self-playing demo: types into a field as a user would. Runs only while `values` is uncontrolled. */
  autoType?: StepperAutoType;
  /** Label of the forward button. Defaults to `labels.continue`. */
  continueLabel?: string;
  /** Label of the back button. Defaults to `labels.back`. */
  backLabel?: string;
  /** Label of the forward button on the last step. Defaults to `labels.finish`. */
  submitLabel?: string;
  /** Override any UI text. */
  labels?: Partial<StepperFormLabels>;
  /** Called whenever the visible step changes. */
  onStepChange?: (index: number) => void;
  /** Called whenever a value changes. */
  onValuesChange?: (values: Record<string, string>) => void;
  /** Called when the last step is confirmed. */
  onSubmit?: (values: Record<string, string>) => void;
}

/** Turns free text into a URL slug: lowercase letters, numbers and dashes. */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Multi-step form card with a segmented progress header, per-step validation and a review step. */
export function StepperForm({
  steps,
  values: valuesProp,
  defaultValues,
  step: stepProp,
  defaultStep = 0,
  autoType,
  continueLabel,
  backLabel,
  submitLabel,
  labels,
  onStepChange,
  onValuesChange,
  onSubmit,
  className,
  ...rest
}: StepperFormProps) {
  const uid = useId();
  const t = { ...defaultLabels, ...labels };
  const reduce = useReducedMotion();
  const lastIndex = Math.max(0, steps.length - 1);
  const [rawIndex, setIndex] = useControllableState({ value: stepProp, defaultValue: Math.min(defaultStep, lastIndex), onChange: onStepChange });
  const index = Math.min(Math.max(0, rawIndex), lastIndex);
  const [dir, setDir] = useState(1);
  const [values, setValues] = useControllableState<Record<string, string>>({ value: valuesProp, defaultValue: defaultValues ?? {}, onChange: onValuesChange });
  const touched = useRef<Set<string>>(new Set());
  const allFields = steps.flatMap((s) => s.fields ?? []);
  const step = steps[index];
  const last = index === steps.length - 1;
  const valuesControlled = valuesProp !== undefined;

  const update = (name: string, v: string, byUser = true) => {
    if (byUser) touched.current.add(name);
    setValues((prev) => {
      const next = { ...prev, [name]: v };
      for (const f of allFields) {
        if (f.slugOf === name && !touched.current.has(f.name)) next[f.name] = slugify(v);
      }
      return next;
    });
  };
  const updateRef = useRef(update);
  updateRef.current = update;

  useEffect(() => {
    if (!autoType || valuesControlled) return;
    if (reduce) {
      updateRef.current(autoType.field, autoType.text, false);
      return;
    }
    let i = 0;
    let timer = window.setTimeout(function type() {
      i += 1;
      updateRef.current(autoType.field, autoType.text.slice(0, i), false);
      if (i < autoType.text.length) timer = window.setTimeout(type, autoType.charDelay ?? 80);
    }, autoType.startDelay ?? 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoType?.field, autoType?.text, reduce, valuesControlled]);

  const go = (to: number) => {
    if (to < 0 || to >= steps.length || to === index) return;
    setDir(to > index ? 1 : -1);
    setIndex(to);
  };

  const valid = (step?.fields ?? []).every((f) => !f.required || (values[f.name] ?? "").trim() !== "");
  const reachable = (i: number) => i <= index || steps.slice(0, i).every((s) => (s.fields ?? []).every((f) => !f.required || (values[f.name] ?? "").trim()));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (last) onSubmit?.(values);
    else go(index + 1);
  };

  const card = "w-[30rem] max-w-full overflow-hidden rounded-xl border border-line bg-surface shadow-card";
  if (!step) {
    return (
      <form {...rest} onSubmit={(e) => e.preventDefault()} className={cn(card, className)}>
        <p className="px-5 py-4 text-[0.8125rem] text-subtle">{t.noSteps}</p>
      </form>
    );
  }

  return (
    <form
      {...rest}
      onSubmit={submit}
      aria-labelledby={`${uid}-title`}
      className={cn(card, className)}
    >
      <ol className="flex gap-2 px-5 pt-4" aria-label={t.steps}>
        {steps.map((s, i) => {
          const state = i === index ? "current" : i < index ? "done" : "todo";
          return (
            <li key={s.id} className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={state === "current" ? "step" : undefined}
                disabled={!reachable(i)}
                onClick={() => go(i)}
                className="group block w-full rounded-xs text-left disabled:cursor-default"
              >
                <span className="relative block h-0.5 overflow-hidden rounded-full bg-[#2c2c2f]">
                  <span
                    className={cn(
                      "absolute inset-0 origin-left rounded-full bg-[#4c9ef5] transition-transform duration-300 ease-out-quint",
                      state === "todo" ? "scale-x-0" : "scale-x-100",
                      state === "done" && "opacity-60",
                    )}
                  />
                </span>
                <span
                  className={cn(
                    "mt-2 flex items-center gap-2.5 text-[0.625rem] font-medium uppercase leading-4 tracking-[0.08em] transition-colors duration-200",
                    state === "current" ? "text-fg" : "text-subtle group-enabled:group-hover:text-muted",
                  )}
                >
                  <span className={cn("tabular-nums", state === "current" && "text-[#4c9ef5]")}>{i + 1}</span>
                  <span className="truncate">{s.label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="relative">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={step.id}
            custom={dir}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -16 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="px-5 pb-[1.125rem] pt-5"
          >
            <h2 id={`${uid}-title`} className="text-[0.9375rem] font-medium leading-5 text-fg">
              {step.title}
            </h2>
            {step.description ? <p className="mt-1 text-[0.8125rem] leading-5 text-muted">{step.description}</p> : null}

            {step.fields?.length ? (
              <div className="mt-4 flex flex-col gap-3.5">
                {step.fields.map((f) => (
                  <Field key={f.name} id={`${uid}-${f.name}`} field={f} value={values[f.name] ?? ""} onChange={(v) => update(f.name, v)} />
                ))}
              </div>
            ) : (
              <dl className="mt-3.5 divide-y divide-line rounded-md border border-line bg-[#18181a] px-3">
                {allFields.map((f) => (
                  <div key={f.name} className="flex items-baseline justify-between gap-4 py-2 text-[0.8125rem]">
                    <dt className="text-muted">{f.label}</dt>
                    <dd className="truncate text-fg">
                      {values[f.name] ? (
                        <>
                          {f.prefix ? <span className="text-subtle">{f.prefix}</span> : null}
                          {f.options?.find((o) => o.value === values[f.name])?.label ?? values[f.name]}
                        </>
                      ) : (
                        <span className="text-subtle">{t.notSet}</span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="flex items-center justify-between gap-2 border-t border-line px-3 py-2.5">
        {index > 0 ? (
          <Button type="button" variant="ghost" size="sm" className="text-[0.8125rem]" onClick={() => go(index - 1)}>
            {backLabel ?? t.back}
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" variant="primary" size="sm" disabled={!valid} className="text-[0.8125rem]">
          {last ? (submitLabel ?? t.finish) : (continueLabel ?? t.continue)}
        </Button>
      </footer>
    </form>
  );
}

function Field({ id, field, value, onChange }: { id: string; field: StepperField; value: string; onChange: (v: string) => void }) {
  const label: ReactNode = (
    <span className="mb-1.5 block pl-0.5 text-xs font-medium leading-4 text-fg-soft">{field.label}</span>
  );
  if (field.options) {
    return (
      <fieldset>
        <legend className="contents">{label}</legend>
        <div className="flex flex-col gap-1.5">
          {field.options.map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-md border px-2.5 py-1.5 text-[0.8125rem] transition-colors duration-150",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                value === o.value ? "border-line-strong bg-raised text-fg" : "border-line bg-[#18181a] text-fg-soft hover:border-line-strong",
              )}
            >
              <input
                type="radio"
                name={id}
                value={o.value}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
                className="peer sr-only"
              />
              <span className="flex size-3.5 shrink-0 items-center justify-center rounded-full border border-line-strong peer-checked:border-[#4c9ef5]">
                <span className={cn("size-1.5 rounded-full bg-[#4c9ef5] transition-transform duration-150", value === o.value ? "scale-100" : "scale-0")} />
              </span>
              <span className="flex-1">{o.label}</span>
              {o.description ? <span className="text-xs text-subtle">{o.description}</span> : null}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div
        className={cn(
          "flex h-8 items-center rounded-md border border-line bg-[#18181a] px-2.5 text-[0.8125rem] transition-[border-color,box-shadow] duration-150 ease-out-quint",
          "hover:border-line-strong focus-within:border-line-strong focus-within:shadow-[0_0_0_3px_rgb(255_255_255/0.05)]",
        )}
      >
        {field.prefix ? <span className="select-none text-subtle">{field.prefix}</span> : null}
        <input
          id={id}
          type={field.type ?? "text"}
          value={value}
          required={field.required}
          placeholder={field.placeholder}
          aria-describedby={field.hint ? `${id}-hint` : undefined}
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-faint"
        />
      </div>
      {field.hint ? (
        <p id={`${id}-hint`} className="mt-1.5 pl-0.5 text-xs leading-4 text-subtle">
          {field.hint}
        </p>
      ) : null}
    </div>
  );
}
