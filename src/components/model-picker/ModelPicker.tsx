import { useEffect, useId, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Popover, Switch } from "radix-ui";
import { useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp, Check, ChevronDown, CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

// api-audit-ignore format the default `formatPrice` keeps the original "$" output; apps pass `formatPrice` and `locale`.

export interface ModelPickerMetric {
  /** Column id. */
  id: string;
  /** Column heading. */
  label: string;
}

export interface ModelPickerModel {
  /** Stable id. */
  id: string;
  /** Model name. */
  name: string;
  /** One-line positioning. */
  description: string;
  /** Tile content: a letter or a small icon. */
  badge: ReactNode;
  /** 0–5 score per metric id. Omit to show `variesLabel` instead of meters. */
  scores?: Record<string, number>;
  /** Seconds to first token, shown in the footer. */
  latency?: number;
  /** Price per million tokens, shown in the footer. */
  price?: number;
}

export interface ModelPickerOption {
  /** Stable id. */
  id: string;
  /** Label. */
  label: string;
  /** Leading icon. */
  icon?: ReactNode;
  /** Initial state. */
  defaultChecked?: boolean;
}

/** Every piece of UI text that has no dedicated prop, so the picker can be translated. */
export interface ModelPickerLabels {
  /** Accessible name of the send button. */
  send: string;
  /** Footer text after the latency, e.g. "first token" (a space is put before it). */
  firstToken: string;
  /** Footer text after the price, e.g. "/ M tokens" (a space is put before it). */
  perMillionTokens: string;
  /** Accessible name of a score meter, e.g. "Speed 3 of 5". */
  meter: (metric: string, score: number) => string;
}

const defaultLabels: ModelPickerLabels = {
  send: "Send",
  firstToken: "first token",
  perMillionTokens: "/ M tokens",
  meter: (metric, score) => `${metric} ${score} of 5`,
};

export interface ModelPickerProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSubmit" | "placeholder" | "defaultValue"> {
  /** Models to choose from. */
  models: ModelPickerModel[];
  /** Metric columns shown as five-segment meters. */
  metrics: ModelPickerMetric[];
  /** Controlled selected model id. */
  value?: string;
  /** Uncontrolled initial model id. */
  defaultValue?: string;
  /** Called when a model is chosen. */
  onValueChange?: (id: string) => void;
  /** Toggles under the model list. */
  options?: ModelPickerOption[];
  /** Called when a toggle changes. */
  onOptionChange?: (id: string, checked: boolean) => void;
  /** Prompt placeholder. */
  placeholder?: string;
  /** Called with the prompt when it is sent. */
  onSubmit?: (prompt: string, modelId: string) => void;
  /** Whether the menu is open (controlled). */
  open?: boolean;
  /** Open the menu on mount. */
  defaultOpen?: boolean;
  /** Called when the menu opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Prompt text (controlled). */
  prompt?: string;
  /** Initial prompt text when uncontrolled. */
  defaultPrompt?: string;
  /** Called as the prompt text changes, and with "" after it is sent. */
  onPromptChange?: (prompt: string) => void;
  /** Toggle states by option id (controlled). */
  checked?: Record<string, boolean>;
  /** Called with the full toggle map when a toggle changes, in addition to `onOptionChange`. */
  onCheckedChange?: (checked: Record<string, boolean>) => void;
  /** Locale used to format latency and price (default: the browser's). */
  locale?: string;
  /** Formats the price per million tokens in the footer (default: `$` + rounded). */
  formatPrice?: (price: number, locale?: string) => string;
  /** Formats the seconds to first token in the footer (default: one decimal + `s`). */
  formatLatency?: (seconds: number, locale?: string) => string;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<ModelPickerLabels>;
  /** Heading of the model column. */
  modelLabel?: string;
  /** Shown in place of meters for models without scores. */
  variesLabel?: string;
  /** Disables the whole composer. */
  disabled?: boolean;
}

/** Tweens a number towards `target`. */
function useTween(target: number, duration = 450) {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduce) return setValue(target);
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = a + (target - a) * eased;
      from.current = v;
      setValue(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);
  return value;
}

function Meter({ score, active, label }: { score: number; active: boolean; label: string }) {
  return (
    <span role="img" aria-label={label} className="flex w-[2.53125rem] gap-[0.125rem]">
      {Array.from({ length: 5 }, (_, i) => {
        const on = i < score;
        return (
          <span
            key={i}
            className={cn(
              "h-[0.21875rem] flex-1 rounded-[1px] transition-colors duration-300",
              on ? (active ? "bg-[#4aa3f0]" : "bg-[#56565b]") : active ? "bg-[#3d3d42]" : "bg-[#313134]",
            )}
            style={{ transitionDelay: active ? `${i * 45}ms` : "0ms" }}
          />
        );
      })}
    </span>
  );
}

const Tile = ({ children, dim }: { children: ReactNode; dim?: boolean }) => (
  <span
    aria-hidden
    className={cn(
      "flex size-5 shrink-0 items-center justify-center rounded-[0.3125rem] border border-line bg-raised text-[0.65625rem] font-semibold transition-colors [&_svg]:size-3",
      dim ? "text-muted" : "text-fg",
    )}
  >
    {children}
  </span>
);

/** Prompt composer with a model menu comparing speed, quality and cost, plus per-chat toggles. */
export function ModelPicker({
  models,
  metrics,
  value,
  defaultValue,
  onValueChange,
  options = [],
  onOptionChange,
  placeholder = "Ask anything...",
  onSubmit,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  prompt: promptProp,
  defaultPrompt = "",
  onPromptChange,
  checked: checkedProp,
  onCheckedChange,
  locale,
  formatPrice = (n) => `$${Math.round(n)}`,
  formatLatency = (n) => `${n.toFixed(1)}s`,
  labels: labelOverrides,
  modelLabel = "Model",
  variesLabel = "Varies",
  disabled,
  className,
  ...rest
}: ModelPickerProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const listId = useId();
  const [open, setOpen] = useControllableState({ value: openProp, defaultValue: defaultOpen, onChange: onOpenChange });
  const [selectedId, setSelectedId] = useControllableState<string | undefined>({
    value,
    defaultValue: defaultValue ?? models[0]?.id,
    onChange: (id) => id !== undefined && onValueChange?.(id),
  });
  const selected = models.find((m) => m.id === selectedId) ?? models[0];
  const [highlight, setHighlight] = useState<string | null>(null);
  const [prompt, setPrompt] = useControllableState({ value: promptProp, defaultValue: defaultPrompt, onChange: onPromptChange });
  const [checked, setChecked] = useControllableState<Record<string, boolean>>({
    value: checkedProp,
    defaultValue: Object.fromEntries(options.map((o) => [o.id, Boolean(o.defaultChecked)])),
    onChange: onCheckedChange,
  });

  const activeId = highlight ?? selectedId;
  const active = models.find((m) => m.id === activeId) ?? selected;
  const latency = useTween(active?.latency ?? 0);
  const price = useTween(active?.price ?? 0);

  const choose = (id: string) => {
    setSelectedId(id);
    setOpen(false);
  };
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = models.findIndex((m) => m.id === activeId);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (i + (e.key === "ArrowDown" ? 1 : -1) + models.length) % models.length;
      setHighlight(models[next]?.id ?? null);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setHighlight(models[e.key === "Home" ? 0 : models.length - 1]?.id ?? null);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (activeId !== undefined) choose(activeId);
    }
  };
  const submit = () => {
    if (!prompt.trim() || !selected) return;
    onSubmit?.(prompt.trim(), selected.id);
    setPrompt("");
  };

  return (
    <div {...rest} className={cn("w-[22.5rem] max-w-full rounded-[0.875rem] border border-line bg-surface shadow-card", disabled && "opacity-50", className)}>
      <textarea
        rows={1}
        value={prompt}
        disabled={disabled}
        onChange={(e) => setPrompt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="block h-[2.875rem] w-full resize-none bg-transparent px-[0.875rem] pb-0 pt-[0.8125rem] text-[0.8125rem] leading-5 text-fg outline-none placeholder:text-subtle"
      />
      <div className="flex items-center justify-between px-[0.625rem] pb-[0.625rem]">
        <Popover.Root
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (!o) setHighlight(null);
          }}
        >
          <Popover.Trigger
            disabled={disabled}
            className="group flex h-7 items-center gap-[0.4375rem] rounded-lg pl-1.5 pr-2 text-[0.8125rem] font-medium text-fg-soft transition-colors hover:bg-raised hover:text-fg data-[state=open]:bg-raised data-[state=open]:text-fg"
          >
            <Tile>{selected?.badge}</Tile>
            {selected?.name}
            <ChevronDown className="size-3.5 text-muted transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180" strokeWidth={1.75} />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={4}
              avoidCollisions={false}
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                document.getElementById(listId)?.focus();
              }}
              className="z-50 w-[20rem] origin-[var(--radix-popover-content-transform-origin)] animate-pop-in rounded-xl border border-line bg-overlay shadow-overlay outline-none"
            >
              <div className="flex h-8 items-end px-3 pb-px text-[0.625rem] font-medium uppercase tracking-[0.06em] text-muted">
                <span className="flex-1">{modelLabel}</span>
                <span className="flex gap-[0.46875rem]">
                  {metrics.map((m) => (
                    <span key={m.id} className="w-[2.53125rem] whitespace-nowrap text-center">
                      <span className="-mx-2">{m.label}</span>
                    </span>
                  ))}
                </span>
              </div>
              <div
                id={listId}
                role="listbox"
                tabIndex={0}
                aria-label={modelLabel}
                aria-activedescendant={`${listId}-${activeId}`}
                onKeyDown={onListKey}
                onMouseLeave={() => setHighlight(null)}
                className="px-1 pb-1 outline-none"
              >
                {models.map((m) => {
                  const isActive = m.id === activeId;
                  const isHighlighted = m.id === highlight;
                  const dim = highlight != null && !isHighlighted;
                  const isSelected = m.id === selectedId;
                  return (
                    <div
                      key={m.id}
                      id={`${listId}-${m.id}`}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlight(m.id)}
                      onClick={() => choose(m.id)}
                      className={cn(
                        "flex h-12 cursor-default items-center gap-[0.625rem] rounded-lg px-2 transition-colors duration-150",
                        isHighlighted && "bg-raised",
                      )}
                    >
                      <Tile dim={dim}>{m.badge}</Tile>
                      <span className="min-w-0 flex-1">
                        <span className={cn("flex items-center gap-1.5 text-[0.8125rem] font-medium leading-[1.125rem] transition-colors", dim ? "text-muted" : "text-fg")}>
                          {m.name}
                          {isSelected && <Check aria-hidden className="size-3.5 text-[#4aa3f0]" strokeWidth={2} />}
                        </span>
                        <span className={cn("block truncate text-xs leading-[1.125rem] transition-colors", dim ? "text-subtle" : "text-muted")}>
                          {m.description}
                        </span>
                      </span>
                      {m.scores ? (
                        <span className="flex gap-[0.46875rem]">
                          {metrics.map((metric) => (
                            <Meter key={metric.id} label={t.meter(metric.label, m.scores?.[metric.id] ?? 0)} score={m.scores?.[metric.id] ?? 0} active={isActive} />
                          ))}
                        </span>
                      ) : (
                        <span className="text-center text-xs text-subtle" style={{ width: metrics.length * 48 - 7.5 }}>
                          {variesLabel}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {options.length > 0 && (
                <div className="border-t border-line px-3 py-1">
                  {options.map((o) => (
                    <label key={o.id} className="flex h-8 items-center gap-[0.625rem] text-[0.8125rem] text-fg">
                      <span className="flex size-5 items-center justify-center text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">{o.icon}</span>
                      <span className="flex-1">{o.label}</span>
                      <Switch.Root
                        checked={checked[o.id] ?? false}
                        onCheckedChange={(v) => {
                          setChecked((c) => ({ ...c, [o.id]: v }));
                          onOptionChange?.(o.id, v);
                        }}
                        className="relative h-4 w-[1.625rem] shrink-0 rounded-[0.3125rem] bg-[#4a4a50] transition-colors duration-200 data-[state=checked]:bg-[#4a9bee]"
                      >
                        <Switch.Thumb className="block size-3 translate-x-0.5 rounded-[0.21875rem] bg-white shadow-sm transition-transform duration-200 ease-out-quint data-[state=checked]:translate-x-3" />
                      </Switch.Root>
                    </label>
                  ))}
                </div>
              )}

              <div className="flex h-9 items-center border-t border-line pl-3 pr-2 text-xs text-subtle">
                <p className="flex-1 tabular-nums">
                  {active?.latency != null && (
                    <>
                      ~<span className="font-medium text-fg">{formatLatency(latency, locale)}</span>{` ${t.firstToken}`}
                    </>
                  )}
                  {active?.latency != null && active?.price != null && " · "}
                  {active?.price != null && (
                    <>
                      <span className="font-medium text-fg">{formatPrice(price, locale)}</span>{` ${t.perMillionTokens}`}
                    </>
                  )}
                </p>
                <span aria-hidden className="flex gap-[0.1875rem] text-muted">
                  <kbd className="flex h-5 items-center rounded-[0.3125rem] border border-line px-1">
                    <ArrowUp className="size-[0.6875rem]" />
                    <ArrowDown className="-ml-0.5 size-[0.6875rem]" />
                  </kbd>
                  <kbd className="flex size-5 items-center justify-center rounded-[0.3125rem] border border-line">
                    <CornerDownLeft className="size-[0.5625rem]" />
                  </kbd>
                </span>
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <button
          type="button"
          aria-label={t.send}
          disabled={disabled}
          onClick={submit}
          className="flex size-7 items-center justify-center rounded-[0.4375rem] bg-solid text-solid-fg shadow-button transition-[background-color,transform] duration-150 hover:bg-solid-hover active:scale-95 disabled:pointer-events-none"
        >
          <ArrowUp className="size-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
