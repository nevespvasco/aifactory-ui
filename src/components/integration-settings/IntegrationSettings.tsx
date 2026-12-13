import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { Check, ChevronsUpDown, Copy, Eye, EyeOff, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Value the action produces (a generated key). When set, pressing the button reveals it with a regenerate button. */
  result?: string;
  /** Text under the revealed result. */
  resultHint?: ReactNode;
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
  /** Placeholder of a search box above the options; without it the list has none. */
  searchPlaceholder?: string;
  options: { value: string; label: string }[];
}

export type IntegrationField = ActionField | TextFieldDef | SelectField;

/** Every piece of UI text, so the card can be translated. */
export interface IntegrationSettingsLabels {
  /** Accessible name of the on/off switch. */
  enable: (name: string) => string;
  /** Accessible name of the card. */
  settings: (name: string) => string;
  /** Accessible name of the check mark shown for a valid text field. */
  valid: string;
  /** Accessible name of the cross shown for an invalid text field. */
  invalid: string;
  /** Description shown under the name while the switch is off. */
  paused: string;
  /** Button that runs an action again once its result is shown. */
  regenerate: string;
  /** Accessible names of the buttons beside a shown result. */
  hideResult: string;
  showResult: string;
  copyResult: string;
  /** Text of the unsaved-changes bar. */
  unsaved: string;
  discard: string;
  save: string;
}

const defaultLabels: IntegrationSettingsLabels = {
  enable: (name) => `${name} sync`,
  settings: (name) => `${name} settings`,
  valid: "Valid",
  invalid: "Invalid",
  paused: "Paused – no data is synced",
  regenerate: "Regenerate",
  hideResult: "Hide key",
  showResult: "Show key",
  copyResult: "Copy key",
  unsaved: "Unsaved changes",
  discard: "Discard",
  save: "Save",
};

export interface IntegrationSettingsProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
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
  /** Current values of the text and select fields keyed by field id (controlled). Without it each field starts from its `defaultValue`. */
  values?: Record<string, string>;
  /** Called with all values after a text or select field changes. */
  onValuesChange?: (values: Record<string, string>) => void;
  /** Called with the field id, the new value and the field when a text or select field changes. */
  onFieldChange?: (id: string, value: string, field: TextFieldDef | SelectField) => void;
  /** Called with the field id and the field when an action field is pressed. */
  onAction?: (id: string, field: ActionField) => void;
  /** Whether the unsaved-changes bar is shown. Without it the bar shows while the values differ from where they started. */
  dirty?: boolean;
  /** Called with all values when Save is pressed. */
  onSave?: (values: Record<string, string>) => void;
  /** Called when Discard is pressed (the values go back to where they started). */
  onDiscard?: () => void;
  /** Override any UI text. */
  labels?: Partial<IntegrationSettingsLabels>;
}

const shell =
  "flex h-9 w-full items-center rounded-[9px] bg-surface px-[11px] text-[14.5px] ring-card transition-shadow duration-[160ms] hover:ring-card-strong focus-within:ring-card-strong";
const trailing = "grid size-[18px] shrink-0 place-items-center text-white/50 [&_svg]:size-[18px] [&_svg]:stroke-[1.6]";
const field = "border-t border-white/8 px-[18px] pb-[17.5px] pt-[18px]";
const labelClass = "block text-[14.5px] leading-[18px] font-medium text-white/90";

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
  values: valuesProp,
  onValuesChange,
  onFieldChange,
  onAction,
  dirty: dirtyProp,
  onSave,
  onDiscard,
  labels,
  className,
  ...rest
}: IntegrationSettingsProps) {
  const uid = useId();
  const t = { ...defaultLabels, ...labels };
  const [open, setOpen] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [enabled, setEnabled] = useControllableState({ value: enabledProp, defaultValue: defaultEnabled, onChange: onEnabledChange });
  const [values, setValues] = useControllableState<Record<string, string>>({
    value: valuesProp,
    defaultValue: Object.fromEntries(fields.filter((f) => f.kind !== "action").map((f) => [f.id, (f as TextFieldDef | SelectField).defaultValue ?? ""])),
    onChange: onValuesChange,
  });
  const initial = useRef(values);
  const dirty = dirtyProp ?? (Object.keys(values).some((k) => values[k] !== initial.current[k]) || Object.values(revealed).some(Boolean));
  const [query, setQuery] = useState("");
  const [masked, setMasked] = useState(false);
  const selectRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    setQuery("");
    const away = (e: PointerEvent) => {
      if (!selectRef.current?.contains(e.target as Node)) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  useEffect(() => {
    if (!enabled) setOpen(null);
  }, [enabled]);
  const set = (f: TextFieldDef | SelectField, v: string) => {
    setValues((p) => ({ ...p, [f.id]: v }));
    onFieldChange?.(f.id, v, f);
  };

  return (
    <section aria-label={t.settings(name)} className={cn("relative w-[35rem] max-w-full rounded-[11px] bg-surface ring-card", className)} {...rest}>
      <header className="flex h-[80.5px] items-center gap-[13px] px-[18px]">
        <span className="grid size-[45px] shrink-0 place-items-center rounded-[9px] bg-surface ring-card [&_svg]:size-[24.5px]">{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-[7.5px] text-[17px] leading-5 font-medium text-white">
            <span className="truncate">{name}</span>
            {badge !== undefined && (
              <span className="rounded-[5.5px] bg-white/8 px-[5px] text-[12.5px] leading-[15px] text-white/62 tabular-nums">{badge}</span>
            )}
          </h3>
          {(description || !enabled) && <p className="mt-1 truncate text-[13.5px] leading-4 text-muted">{enabled ? description : t.paused}</p>}
        </div>
        <Switch.Root
          checked={enabled}
          aria-label={t.enable(name)}
          onCheckedChange={setEnabled}
          className="relative h-[18px] w-[31.5px] shrink-0 rounded-[9px] bg-white/16 transition-colors duration-[220ms] data-[state=checked]:bg-[#4fb0fe]"
        >
          <Switch.Thumb className="block size-[13.5px] [transform:translateX(2.25px)] rounded-[56px] bg-[#f4f4f5] shadow-[0_1px_2px_rgb(0_0_0/0.4)] transition-[transform] duration-[280ms] ease-out-quint data-[state=checked]:[transform:translateX(15.75px)]" />
        </Switch.Root>
      </header>

      <div className={cn("grid transition-[grid-template-rows] duration-[380ms] ease-out-quint", enabled ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} inert={!enabled}>
        <div className={cn("min-h-0", !enabled && "overflow-hidden")}>
          {fields.map((f) => {
            const id = `${uid}-${f.id}`;
            const hintId = f.hint ? `${id}-hint` : undefined;
            const v = values[f.id] ?? "";
            const valid = f.kind === "text" && f.validate ? f.validate(v) : undefined;
            const shown = f.kind === "action" && !!f.result && !!revealed[f.id];
            return (
              <div key={f.id} className={field}>
                <label htmlFor={id} className={labelClass}>
                  {f.label}
                </label>
                <div className="mt-[9px]">
                  {f.kind === "action" && !shown && (
                    <button
                      id={id}
                      type="button"
                      aria-describedby={hintId}
                      onClick={() => {
                        if (f.result) setRevealed((p) => ({ ...p, [f.id]: true }));
                        onAction?.(f.id, f);
                      }}
                      className="flex h-9 w-full items-center rounded-[9px] bg-white/4 pl-[11px] pr-[9px] text-left text-[14.5px] text-white/62 ring-inset-soft transition-[background-color,color] hover:bg-white/8 hover:text-white/90"
                    >
                      <span className="flex-1 truncate">{f.text}</span>
                      {f.icon && <span className={trailing}>{f.icon}</span>}
                    </button>
                  )}
                  {f.kind === "text" && (
                    <div className={shell}>
                      {f.prefix && <span className="text-white/30 select-none">{f.prefix}</span>}
                      <input
                        id={id}
                        value={v}
                        placeholder={f.placeholder}
                        aria-invalid={valid === false || undefined}
                        aria-describedby={hintId}
                        spellCheck={false}
                        onChange={(e) => set(f, e.target.value)}
                        className="h-full min-w-0 flex-1 bg-transparent text-white/90 outline-none placeholder:text-white/30"
                      />
                      <span className={trailing}>
                        {valid === undefined ? (
                          f.icon
                        ) : (
                          <span
                            key={String(valid)}
                            className={cn("animate-[ui-in_0.24s_var(--ease-out-quint)_both] [--in-y:2px]", valid ? "text-[#5fc88a]" : "text-danger")}
                          >
                            {valid ? <Check aria-label={t.valid} /> : <X aria-label={t.invalid} />}
                          </span>
                        )}
                      </span>
                    </div>
                  )}
                  {f.kind === "select" && (
                    <div ref={open === f.id ? selectRef : undefined} className="relative">
                      <button
                        id={id}
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={open === f.id}
                        aria-describedby={hintId}
                        onClick={() => setOpen(open === f.id ? null : f.id)}
                        className={cn(shell, "text-left text-white/90")}
                      >
                        <span className="flex-1 truncate">{f.options.find((o) => o.value === v)?.label ?? v}</span>
                        <span className={trailing}>{f.icon ?? <ChevronsUpDown />}</span>
                      </button>
                      {open === f.id && (
                        <div className="absolute inset-x-0 top-full z-10 mt-[6.5px] origin-top animate-[ui-in_0.22s_var(--ease-out-quint)_both] rounded-[11px] bg-[#232326] p-[5px] shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] [--in-scale:0.98] [--in-y:-4px]">
                          {f.searchPlaceholder && (
                            <input
                              autoFocus
                              value={query}
                              onChange={(e) => setQuery(e.target.value)}
                              placeholder={f.searchPlaceholder}
                              aria-label={f.searchPlaceholder}
                              className="mb-1 h-9 w-full rounded-lg bg-white/4 px-[11px] text-[14.5px] text-white/90 outline-none placeholder:text-white/30"
                            />
                          )}
                          <div role="listbox" aria-labelledby={id} className="max-h-56 overflow-y-auto">
                            {f.options
                              .filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
                              .map((o) => (
                                <button
                                  key={o.value}
                                  type="button"
                                  role="option"
                                  aria-selected={o.value === v}
                                  onClick={() => {
                                    set(f, o.value);
                                    setOpen(null);
                                  }}
                                  className="flex h-9 w-full items-center gap-2 rounded-lg px-[10px] text-left text-[14.5px] text-white/90 transition-colors hover:bg-white/8"
                                >
                                  <span className="flex-1 truncate">{o.label}</span>
                                  {o.value === v && <Check className="size-[18px] animate-[ui-pop_0.26s_var(--ease-out-quint)_both] text-white/62" />}
                                </button>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {shown && (
                    <div className="flex h-[41px] animate-[ui-in_0.32s_var(--ease-out-quint)_both] items-center rounded-[9px] bg-surface pl-[11px] pr-1.5 ring-card [--in-y:2px] gap-0.5">
                      <code className="flex-1 truncate font-mono text-[13.5px] text-white/90">{masked ? "•".repeat(f.result?.length ?? 0) : f.result}</code>
                      <button
                        type="button"
                        aria-label={masked ? t.showResult : t.hideResult}
                        onClick={() => setMasked((m) => !m)}
                        className="grid size-8 place-items-center rounded-lg text-white/50 transition-colors hover:bg-white/8 hover:text-white/90"
                      >
                        {masked ? <Eye className="size-[18px]" /> : <EyeOff className="size-[18px]" />}
                      </button>
                      <button
                        type="button"
                        aria-label={t.copyResult}
                        onClick={() => {
                          void navigator.clipboard?.writeText(f.result ?? "");
                          onAction?.(f.id, f);
                        }}
                        className="grid size-8 place-items-center rounded-lg text-white/50 transition-colors hover:bg-white/8 hover:text-white/90"
                      >
                        <Copy className="size-[18px]" />
                      </button>
                    </div>
                  )}
                </div>
                {shown && f.kind === "action" && f.resultHint && (
                  <p className="mt-[6.5px] animate-[ui-in_0.24s_var(--ease-out-quint)_both] text-[13.5px] leading-4 text-muted [--in-y:2px]">{f.resultHint}</p>
                )}
                {f.hint && (
                  <p id={hintId} className="mb-0.5 mt-[6.5px] text-[13.5px] leading-4 text-muted">
                    {f.hint}
                  </p>
                )}
              </div>
            );
          })}
          {dirty && (
            <div className="flex h-[55px] animate-[ui-in_0.26s_ease_both] items-center gap-2 border-t border-white/8 px-[18px]">
              <span className="flex-1 text-[14.5px] text-white/62">{t.unsaved}</span>
              <button
                type="button"
                onClick={() => {
                  setValues(initial.current);
                  setRevealed({});
                  onDiscard?.();
                }}
                className="h-8 rounded-[6.5px] bg-surface px-3 text-[14.5px] font-medium text-white ring-card transition-colors hover:bg-white/8"
              >
                {t.discard}
              </button>
              <button
                type="button"
                onClick={() => onSave?.(values)}
                className="h-8 rounded-[6.5px] bg-white/90 px-4 text-[14.5px] font-medium text-[#161618] transition-colors hover:bg-white"
              >
                {t.save}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
