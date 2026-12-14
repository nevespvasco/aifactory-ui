import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type CSSProperties,
  type FormHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { ChevronLeft, X } from "lucide-react";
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
  /** Shows the `labels.optional` tag on the right of the label. */
  optional?: boolean;
  /** Several values: Enter or a comma turns the typed text into a chip. The value is the chips joined with commas. */
  multiple?: boolean;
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
  /** Hidden text after the label of the current step. */
  current: string;
  /** Hidden text after the label of a finished step. */
  done: string;
  /** Tag of an optional field. */
  optional: string;
  /** Prefix of the accessible name of a chip's remove button. */
  remove: string;
  /** Announced when the step changes. `{n}`, `{total}` and `{label}` are replaced. */
  stepStatus: string;
}

const defaultLabels: StepperFormLabels = {
  steps: "Steps",
  notSet: "Not set",
  continue: "Continue",
  back: "Back",
  finish: "Finish",
  noSteps: "No steps",
  current: "(current)",
  done: "(done)",
  optional: "Optional",
  remove: "Remove",
  stepStatus: "Step {n} of {total}: {label}",
};

export interface StepperFormProps extends Omit<
  FormHTMLAttributes<HTMLFormElement>,
  "onSubmit" | "children"
> {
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
  /** Plays the entrance of the step bar numbers on mount. */
  animateIn?: boolean;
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
  animateIn = false,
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
  const [rawIndex, setIndex] = useControllableState({
    value: stepProp,
    defaultValue: Math.min(defaultStep, lastIndex),
    onChange: onStepChange,
  });
  const index = Math.min(Math.max(0, rawIndex), lastIndex);
  const [dir, setDir] = useState(1);
  const leavingKey = useRef(0);
  const [announce, setAnnounce] = useState(false);
  const [leaving, setLeaving] = useState<{
    step: StepperStep;
    dir: number;
    key: number;
  } | null>(null);
  const [values, setValues] = useControllableState<Record<string, string>>({
    value: valuesProp,
    defaultValue: defaultValues ?? {},
    onChange: onValuesChange,
  });
  const touched = useRef<Set<string>>(new Set());
  const allFields = steps.flatMap((s) => s.fields ?? []);
  const step = steps[index];
  const [shown, setShown] = useState({ step, index });
  if (step && shown.step && shown.step.id !== step.id) {
    const to = index > shown.index ? 1 : -1;
    setDir(to);
    setAnnounce(true);
    setLeaving({ step: shown.step, dir: to, key: leavingKey.current++ });
    setShown({ step, index });
  } else if (shown.index !== index) {
    setShown({ step: shown.step, index });
  }
  useEffect(() => {
    if (!announce) return;
    bodyRef.current
      ?.querySelector<HTMLElement>("input")
      ?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step?.id]);
  const [outKey, setOutKey] = useState(-1);
  const out = leaving !== null && outKey === leaving.key;
  useEffect(() => {
    if (!leaving) return;
    const raf = requestAnimationFrame(() => setOutKey(leaving.key));
    return () => cancelAnimationFrame(raf);
  }, [leaving]);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), 300);
    return () => clearTimeout(timer);
  }, [leaving]);
  const last = index === steps.length - 1;
  const valuesControlled = valuesProp !== undefined;
  const bodyRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    setHeight(el.offsetHeight);
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [index, steps.length]);

  const update = (name: string, v: string, byUser = true) => {
    if (byUser) touched.current.add(name);
    setValues((prev) => {
      const next = { ...prev, [name]: v };
      for (const f of allFields) {
        if (f.slugOf === name && !touched.current.has(f.name))
          next[f.name] = slugify(v);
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
      if (i < autoType.text.length)
        timer = window.setTimeout(type, autoType.charDelay ?? 80);
    }, autoType.startDelay ?? 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoType?.field, autoType?.text, reduce, valuesControlled]);

  const go = (to: number) => {
    if (to < 0 || to >= steps.length || to === index) return;
    setIndex(to);
  };

  const valid = (step?.fields ?? []).every(
    (f) => !f.required || (values[f.name] ?? "").trim() !== "",
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (last) onSubmit?.(values);
    else go(index + 1);
  };

  const card =
    "w-[30rem] max-w-full overflow-hidden rounded-[10px] bg-surface ring-card";
  if (!step) {
    return (
      <form
        {...rest}
        onSubmit={(e) => e.preventDefault()}
        className={cn(card, className)}
      >
        <p className="px-5 py-4 text-[0.8125rem] text-subtle">{t.noSteps}</p>
      </form>
    );
  }

  const renderBody = (st: StepperStep, live: boolean) => (
    <>
      <h2
        id={live ? `${uid}-title` : undefined}
        className="text-[0.9375rem] font-medium leading-5 text-white"
      >
        {st.title}
      </h2>
      {st.description ? (
        <p className="mt-1 text-[0.8125rem] leading-4 text-fg-soft">
          {st.description}
        </p>
      ) : null}

      {st.fields?.length ? (
        <div className="mt-[18px] flex flex-col gap-4">
          {st.fields.map((f) => (
            <Field
              slot={live && !f.options && (animateIn || announce)}
              key={f.name}
              id={`${uid}-${live ? "" : "x-"}${f.name}`}
              field={f}
              labels={t}
              value={values[f.name] ?? ""}
              onChange={(v) => update(f.name, v)}
            />
          ))}
        </div>
      ) : (
        <dl className="mt-[18px] divide-y divide-white/8 rounded-[8px] bg-fill-soft px-3 ring-card-soft">
          {allFields.map((f) => (
            <div
              key={f.name}
              className="flex items-baseline justify-between gap-4 py-2 text-[0.8125rem]"
            >
              <dt className="text-muted">{f.label}</dt>
              <dd className="truncate text-white">
                {values[f.name] ? (
                  <>
                    {f.prefix ? (
                      <span className="text-muted">{f.prefix}</span>
                    ) : null}
                    {f.options?.find((o) => o.value === values[f.name])
                      ?.label ?? values[f.name]}
                  </>
                ) : (
                  <span className="text-muted">{t.notSet}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );

  const stepNumber = cn(
    "inline-block w-3 text-[0.625rem] font-medium leading-4 tracking-normal tabular-nums transition-colors duration-200",
    animateIn &&
      "animate-[ui-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:3px] [--in-blur:2px]",
  );

  return (
    <form
      {...rest}
      onSubmit={submit}
      aria-labelledby={`${uid}-title`}
      className={cn(card, className)}
    >
      {announce ? (
        <div className="sr-only !m-0 text-[0.8125rem]" aria-live="polite">
          {t.stepStatus
            .replace("{n}", String(index + 1))
            .replace("{total}", String(steps.length))
            .replace("{label}", step.label)}
        </div>
      ) : null}
      <ol className="-mb-0.5 flex gap-2 px-5 pt-4" aria-label={t.steps}>
        {steps.map((s, i) => {
          const state = i === index ? "current" : i < index ? "done" : "todo";
          const inner = (
            <>
              <span
                className={cn(
                  "relative block h-0.5 overflow-hidden rounded-[1px] bg-fill",
                  "after:absolute after:inset-0 after:origin-left after:bg-[#4fb0fe] after:transition-transform after:duration-300 after:ease-out-quint",
                  state === "todo" ? "after:scale-x-0" : "after:scale-x-100",
                )}
              />
              <span
                className={cn(
                  "mt-1.5 flex items-center gap-1.5 text-[0.625rem] font-medium uppercase leading-4 tracking-[0.05em]",
                )}
              >
                {state === "done" ? (
                  <svg
                    viewBox="0 0 12 12"
                    className="size-3 shrink-0"
                    fill="none"
                    aria-hidden
                  >
                    <path
                      d="M3 6.5l2.5 2.5L10 4"
                      pathLength={1}
                      stroke="#4fb0fe"
                      strokeWidth={1.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="[stroke-dasharray:1] animate-[ui-draw_0.36s_cubic-bezier(0.22,1,0.36,1)_0.08s_both]"
                    />
                  </svg>
                ) : (
                  <span
                    className={cn(
                      stepNumber,
                      state === "current" ? "text-[#4fb0fe]" : "text-subtle",
                    )}
                  >
                    <span>{i + 1}</span>
                  </span>
                )}
                <span
                  className={cn(
                    "truncate transition-colors duration-200",
                    state === "current"
                      ? "text-white"
                      : state === "done"
                        ? "text-fg-soft"
                        : "text-muted",
                  )}
                >
                  {s.label}
                </span>
                {state !== "todo" ? (
                  <span className="sr-only !m-0 !h-[5px] text-[0.8125rem] font-normal normal-case tracking-normal text-white/90">
                    {state === "current" ? t.current : t.done}
                  </span>
                ) : null}
              </span>
            </>
          );
          return (
            <li
              key={s.id}
              className="min-w-0 flex-1"
              aria-current={state === "current" ? "step" : undefined}
            >
              {state === "done" ? (
                <button
                  type="button"
                  onClick={() => go(i)}
                  className="-mx-1 -mt-1 -mb-0.5 block w-[calc(100%+0.5rem)] cursor-pointer rounded-[6px] px-1 pb-0.5 pt-1 text-left focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {inner}
                </button>
              ) : (
                <div>{inner}</div>
              )}
            </li>
          );
        })}
      </ol>

      <div
        className="relative overflow-hidden transition-[height] duration-300 ease-out-quint motion-reduce:transition-none"
        style={{ height: height ?? undefined }}
      >
        {leaving ? (
          <div
            key={leaving.key}
            aria-hidden
            inert
            className={cn(
              "pointer-events-none absolute inset-x-0 top-0 px-5 pb-[21px] pt-[22px] transition-[opacity,transform] duration-300 ease-out-quint",
              out && "opacity-0 [transform:translateX(var(--out-x))]",
            )}
            style={{ "--out-x": `${leaving.dir * -24}px` } as CSSProperties}
          >
            {renderBody(leaving.step, false)}
          </div>
        ) : null}
        <div
          key={step.id}
          ref={bodyRef}
          className={cn(
            "px-5 pb-[21px] pt-[22px]",
            announce &&
              !reduce &&
              "animate-[ui-in_0.36s_cubic-bezier(0.22,1,0.36,1)_both]",
          )}
          style={
            { "--in-x": `${dir * 24}px`, "--in-y": "0px" } as CSSProperties
          }
        >
          {renderBody(step, true)}
        </div>
      </div>

      <footer className="bg-surface">
        <div className="flex items-center justify-between gap-2 border-t border-white/8 px-3 py-2.5">
          {index > 0 ? (
            <button
              type="button"
              onClick={() => go(index - 1)}
              className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] bg-surface pl-2 pr-3 text-[0.8125rem] font-medium text-white ring-card [transition:background-color_140ms_ease,opacity_200ms_ease] starting:opacity-0 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ChevronLeft className="size-4" aria-hidden />
              {backLabel ?? t.back}
            </button>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={!valid}
            className="inline-flex h-7 cursor-pointer items-center rounded-[6px] bg-white/90 px-2.5 text-[0.8125rem] font-medium text-[#111113] [transition:background-color_100ms_ease,opacity_200ms_ease] hover:bg-white/80 disabled:cursor-default disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span
              className={cn(
                animateIn &&
                  "animate-[ui-in_0.24s_cubic-bezier(0.22,1,0.36,1)_both] [--in-y:3px] [--in-blur:2px]",
              )}
            >
              {last ? (submitLabel ?? t.finish) : (continueLabel ?? t.continue)}
            </span>
          </button>
        </div>
      </footer>
    </form>
  );
}

const ringField =
  "rounded-[8px] bg-surface ring-card transition-shadow duration-[120ms] hover:shadow-[0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)] focus-within:shadow-[0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)]";

function Field({
  id,
  field,
  labels: t,
  value,
  onChange,
  slot,
}: {
  id: string;
  field: StepperField;
  labels: StepperFormLabels;
  value: string;
  onChange: (v: string) => void;
  slot?: boolean;
}) {
  const label: ReactNode = (
    <span className="mb-[7px] flex items-baseline justify-between text-xs leading-[15px]">
      <span className="pl-0.5 font-medium text-fg-soft">{field.label}</span>
      {field.optional ? <span className="text-muted">{t.optional}</span> : null}
    </span>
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
                "flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[0.8125rem] transition-shadow",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                value === o.value
                  ? "bg-fill text-white ring-card-strong"
                  : "bg-surface text-fg-soft ring-card hover:ring-card-strong",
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
              <span className="flex size-3.5 shrink-0 items-center justify-center rounded-full ring-inset peer-checked:shadow-[inset_0_0_0_0.5px_#4fb0fe]">
                <span
                  className={cn(
                    "size-1.5 rounded-full bg-[#4fb0fe] transition-transform",
                    value === o.value ? "scale-100" : "scale-0",
                  )}
                />
              </span>
              <span className="flex-1">{o.label}</span>
              {o.description ? (
                <span className="text-xs text-muted">{o.description}</span>
              ) : null}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      {field.multiple ? (
        <ChipsInput
          id={id}
          field={field}
          labels={t}
          value={value}
          onChange={onChange}
        />
      ) : (
        <div
          className={cn("flex h-8 items-center text-[0.8125rem]", ringField)}
        >
          {field.prefix ? (
            <span className="select-none pl-2.5 text-muted">
              {field.prefix}
            </span>
          ) : null}
          <input
            id={id}
            type={field.type ?? "text"}
            value={value}
            required={field.required}
            placeholder={field.placeholder}
            aria-describedby={field.hint ? `${id}-hint` : undefined}
            autoComplete="off"
            onChange={(e) => onChange(e.target.value)}
            className={cn(
              "h-full min-w-0 flex-1 bg-transparent pr-2.5 text-white outline-none placeholder:text-faint",
              field.prefix ? "pl-0" : "pl-2.5",
            )}
          />
        </div>
      )}
      {slot ? (
        <p
          aria-hidden
          className="-mb-1.5 h-1.5 animate-[ui-in_0.24s_cubic-bezier(0.22,1,0.36,1)_both] [--in-x:0px] [--in-y:3px] [--in-blur:2px]"
        />
      ) : null}
      {field.hint ? (
        <p
          id={`${id}-hint`}
          className="mt-1.5 pl-0.5 text-xs leading-[15px] text-muted"
        >
          {field.hint}
        </p>
      ) : null}
    </div>
  );
}

const splitList = (v: string) =>
  v
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

function ChipsInput({
  id,
  field,
  labels: t,
  value,
  onChange,
}: {
  id: string;
  field: StepperField;
  labels: StepperFormLabels;
  value: string;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const items = splitList(value);
  const commit = (text: string) => {
    const next = splitList(text).filter((x) => !items.includes(x));
    if (next.length) onChange([...items, ...next].join(","));
    setDraft("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      if (draft.trim() === "" && e.key === "Enter") return;
      e.preventDefault();
      commit(draft);
    } else if (e.key === "Backspace" && draft === "" && items.length) {
      onChange(items.slice(0, -1).join(","));
    }
  };
  return (
    <div
      className={cn(
        "flex min-h-8 flex-wrap items-center gap-1 p-1 text-[0.8125rem]",
        ringField,
      )}
    >
      {items.map((item) => (
        <span
          key={item}
          className="inline-flex h-[22px] items-center gap-1 rounded-md bg-fill pl-2 pr-1 text-xs text-white"
        >
          {item}
          <button
            type="button"
            aria-label={`${t.remove} ${item}`}
            onClick={() => onChange(items.filter((x) => x !== item).join(","))}
            className="inline-flex size-4 cursor-pointer items-center justify-center rounded-sm text-muted transition-colors hover:text-white"
          >
            <X className="size-3" aria-hidden />
          </button>
        </span>
      ))}
      <input
        id={id}
        type={field.type ?? "text"}
        value={draft}
        placeholder={items.length ? undefined : field.placeholder}
        aria-describedby={field.hint ? `${id}-hint` : undefined}
        autoComplete="off"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => draft.trim() && commit(draft)}
        className="h-6 min-w-24 flex-1 bg-transparent px-1 text-white outline-none placeholder:text-faint"
      />
    </div>
  );
}
