import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Popover, Switch } from "radix-ui";
import { ArrowUp, Check, ChevronDown } from "lucide-react";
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
  /** Seconds to first token while a toggle (by option id) is on; the first checked option that has an entry wins. */
  optionLatency?: Record<string, number>;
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
  /** Segmented choices shown under the toggle while it is on (e.g. effort levels). */
  choices?: { id: string; label: string }[];
  /** Label of the choices row. */
  choicesLabel?: string;
  /** Initially selected choice id. Defaults to the middle choice. */
  defaultChoice?: string;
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
  /** Accessible name of the menu panel. */
  dialog: string;
  /** Accessible name of the trigger; `options` are the labels of the toggles that are on. */
  trigger: (model: string, options: string[]) => string;
  /** Accessible name of a model row; `scores` is empty for models without scores. */
  option: (
    model: string,
    description: string,
    scores: { metric: string; score: number }[],
    /** The visible text shown instead of the meters (`variesLabel`) when there are no scores. */
    varies?: string,
  ) => string;
  /** Spoken summary of the shown model; `latency` and `price` are already formatted. */
  summary: (model: string, latency?: string, price?: string) => string;
}

const defaultLabels: ModelPickerLabels = {
  send: "Send",
  firstToken: "first token",
  perMillionTokens: "/ M tokens",
  meter: (metric, score) => `${metric} ${score} of 5`,
  dialog: "Model settings",
  option: (model, description, scores, varies) =>
    scores.length
      ? `${model}, ${description}. ${scores.map((s, i) => `${i === 0 ? s.metric : s.metric.toLowerCase()} ${s.score}`).join(", ")} of 5`
      : `${model}, ${description}${varies ? ` ${varies}` : ""}`,
  trigger: (model, options) =>
    [`Model: ${model}`, ...options.map((o) => o.toLowerCase())].join(", "),
  summary: (model, latency, price) =>
    `${model}: ${[latency && `about ${latency} to the first token`, price && `${price} per million tokens`].filter(Boolean).join(", ")}`,
};

export interface ModelPickerProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "onSubmit" | "placeholder" | "defaultValue"
> {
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
  /** Selected choice per option id (controlled). */
  choices?: Record<string, string>;
  /** Called when a choice changes. */
  onChoiceChange?: (optionId: string, choice: string) => void;
  /**
   * Replays the intro of the reference: the menu opens after 700 ms, the model `demoModelId` (default: the first) is
   * highlighted at 1500 ms and the trigger name fades in on mount.
   */
  demo?: boolean;
  /** Model highlighted by `demo`. */
  demoModelId?: string;
}

const EASE_GROW = "cubic-bezier(0.32,0.72,0.24,1)";
const RING_SOFT =
  "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_1px_2px_rgb(0_0_0/0.4)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_1px_1px_-1px_rgb(0_0_0/0.1)]";
const RING_KBD =
  "[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.12)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.1)]";

const keyframes = `@keyframes ui-mdpc-swap-in{from{opacity:0;filter:blur(2px)}}
@keyframes ui-mdpc-pop{from{opacity:0;transform:scale(0.6)}}
@keyframes ui-mdpc-fill{from{transform:scaleY(1.6)}}
@keyframes ui-mdpc-in{from{transform:translateY(-4px) scale(0.96)}}
@keyframes ui-mdpc-out{to{transform:translateY(-4px) scale(0.96)}}
@keyframes ui-mdpc-fade-out{to{opacity:0}}`;

function Meter({
  score,
  active,
  label,
  column,
}: {
  score: number;
  active: boolean;
  label: string;
  column: number;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setArmed(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const lit = active && armed;
  return (
    <span aria-hidden data-label={label} className="flex w-[40.5px] gap-0.5">
      {Array.from({ length: 5 }, (_, i) => {
        const on = i < score;
        const delay = `${column * 70 + i * 45}ms`;
        return (
          <span
            key={i}
            className={cn(
              "h-1 flex-1 rounded-[1px] [transition:background-color_0.18s_ease]",
              on
                ? lit
                  ? "bg-[#4fb0fe] light:bg-[#3882e5] animate-[ui-mdpc-fill_0.36s_cubic-bezier(0.32,0.72,0.24,1)_backwards]"
                  : "bg-white/24"
                : "bg-white/8 light:bg-black/6",
            )}
            style={{ transitionDelay: lit ? delay : "0ms", animationDelay: delay }}
          />
        );
      })}
    </span>
  );
}

const Tile = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span
    aria-hidden
    data-letter={typeof children === "string" ? children : undefined}
    className={cn(
      "flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-[#2a2a2d] text-[10px] font-medium leading-3 text-white before:content-[attr(data-letter)] light:bg-surface [&_svg]:size-3",
      RING_SOFT,
      className,
    )}
  >
    {typeof children === "string" ? null : children}
  </span>
);

/** Sliding pill behind a segmented radio group. */
function Segmented({
  label,
  choices,
  value,
  onChange,
}: {
  label: string;
  choices: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = refs.current[value];
    if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth });
  }, [value, choices]);
  return (
    <div role="radiogroup" aria-label={label} className="relative flex gap-1">
      {pill && (
        <span
          aria-hidden
          className="absolute left-0 top-0 h-[22px] rounded-[5px] bg-white/8 [transition:width_0.22s_cubic-bezier(0.32,0.72,0.24,1),transform_0.22s_cubic-bezier(0.32,0.72,0.24,1)]"
          style={{ width: pill.w, transform: `translateX(${pill.x}px)` }}
        />
      )}
      {choices.map((c) => (
        <button
          key={c.id}
          ref={(el) => {
            refs.current[c.id] = el;
          }}
          type="button"
          role="radio"
          aria-checked={c.id === value}
          onClick={() => onChange(c.id)}
          className={cn(
            "relative h-[22px] rounded-[5px] px-[7px] text-xs font-medium leading-[15px] [transition:color_0.16s_ease]",
            c.id === value ? "text-white/90" : "text-white/62",
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** Prompt composer with a model menu comparing speed, quality and cost, plus per-chat toggles. */
export function ModelPicker({
  models,
  metrics,
  value,
  defaultValue,
  onValueChange,
  options = [],
  onOptionChange,
  placeholder = "Ask anything…",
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
  choices: choicesProp,
  onChoiceChange,
  demo,
  demoModelId,
  className,
  ...rest
}: ModelPickerProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const listId = useId();
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const [selectedId, setSelectedId] = useControllableState<string | undefined>({
    value,
    defaultValue: defaultValue ?? models[0]?.id,
    onChange: (id) => id !== undefined && onValueChange?.(id),
  });
  const selected = models.find((m) => m.id === selectedId) ?? models[0];
  const [highlight, setHighlight] = useState<string | null>(null);
  const [swapKey, setSwapKey] = useState(0);
  const demoOpening = useRef(false);
  const [prompt, setPrompt] = useControllableState({
    value: promptProp,
    defaultValue: defaultPrompt,
    onChange: onPromptChange,
  });
  const [checked, setChecked] = useControllableState<Record<string, boolean>>({
    value: checkedProp,
    defaultValue: Object.fromEntries(
      options.map((o) => [o.id, Boolean(o.defaultChecked)]),
    ),
    onChange: onCheckedChange,
  });
  const [choices, setChoices] = useControllableState<Record<string, string>>({
    value: choicesProp,
    defaultValue: Object.fromEntries(
      options
        .filter((o) => o.choices?.length)
        .map((o) => [
          o.id,
          o.defaultChoice ?? o.choices![Math.floor(o.choices!.length / 2)]!.id,
        ]),
    ),
  });

  const demoId = demoModelId ?? models[0]?.id;
  useEffect(() => {
    if (!demo) return;
    const a = setTimeout(() => {
      demoOpening.current = true;
      setOpen(true);
    }, 700);
    const b = setTimeout(() => setHighlight(demoId ?? null), 1500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, demoId]);

  const activeId = highlight ?? selectedId;
  const lastActive = useRef(activeId);
  const swaps = useRef(0);
  if (lastActive.current !== activeId) {
    lastActive.current = activeId;
    swaps.current += 1;
  }
  const active = models.find((m) => m.id === activeId) ?? selected;
  const onOptions = options.filter((o) => checked[o.id]);
  const latency =
    onOptions
      .map((o) => active?.optionLatency?.[o.id])
      .find((v) => v !== undefined) ?? active?.latency;
  const latencyText =
    latency != null ? formatLatency(latency, locale) : undefined;
  const priceText =
    active?.price != null ? formatPrice(active.price, locale) : undefined;

  const choose = (id: string) => {
    setSwapKey((k) => k + 1);
    setSelectedId(id);
    setOpen(false);
  };
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = models.findIndex((m) => m.id === activeId);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next =
        (i + (e.key === "ArrowDown" ? 1 : -1) + models.length) % models.length;
      setHighlight(models[next]?.id ?? null);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setHighlight(
        models[e.key === "Home" ? 0 : models.length - 1]?.id ?? null,
      );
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
    <div
      {...rest}
      ref={setRoot}
      className={cn(
        "ring-card w-[22.5rem] max-w-full rounded-[10px] bg-surface",
        disabled && "opacity-50",
        className,
      )}
    >
      <style href="ui-mdpc" precedence="default">
        {keyframes}
      </style>
      <div className="relative h-12">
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
          aria-label={placeholder}
          className="block size-full resize-none bg-transparent px-3.5 pt-4 text-[13px] leading-4 text-fg outline-none"
        />
        {!prompt && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-2.5 top-3.5 h-[34px] px-1 pt-0.5 text-[13px] leading-4 text-white/50 light:text-black/27"
          >
            {placeholder}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between px-2.5 pb-2.5">
        <Popover.Root
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (o) setHighlight(null);
          }}
        >
          <Popover.Trigger
            disabled={disabled}
            aria-label={t.trigger(
              selected?.name ?? "",
              onOptions.map((o) => o.label),
            )}
            className="group flex h-7 items-center rounded-sm pl-[5px] pr-1.5 text-[13px] font-medium text-white/62 [transition:background-color_0.16s_ease,color_0.16s_ease] hover:bg-white/4 hover:text-white/90 data-[state=open]:bg-white/4 data-[state=open]:text-white/90"
          >
            <Tile className="mr-[5px]">{selected?.badge}</Tile>
            <span
              key={`${selected?.id}-${swapKey}`}
              className={cn(
                "inline-block h-5 leading-5",
                (demo || swapKey > 0) &&
                  "animate-[ui-mdpc-swap-in_0.32s_ease_both]",
              )}
            >
              {selected?.name}
            </span>
            {options.map((o) => (
              <span
                key={o.id}
                aria-hidden
                className={cn(
                  "flex h-4 shrink-0 overflow-hidden text-[#4fb0fe] light:text-[#3882e5] [transition:width_0.22s_ease,opacity_0.2s_ease] [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.5]",
                  checked[o.id] ? "w-5 opacity-100" : "w-0 opacity-0",
                )}
              >
                <span className="ml-1 shrink-0" />
                {o.icon}
              </span>
            ))}
            <ChevronDown
              className="ml-1 size-3.5 text-white/50 [transition:transform_0.3s_cubic-bezier(0.32,0.72,0.24,1)] group-data-[state=open]:[transform:rotate(180deg)]"
              strokeWidth={1.75}
            />
          </Popover.Trigger>
          <Popover.Portal container={root}>
            <Popover.Content
              align="start"
              sideOffset={6}
              avoidCollisions={false}
              aria-label={t.dialog}
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                if (demoOpening.current) {
                  demoOpening.current = false;
                  return;
                }
                document.getElementById(listId)?.focus();
              }}
              className={cn(
                "z-50 w-80 origin-[var(--radix-popover-content-transform-origin)] rounded-[10px] bg-surface outline-none",
                "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6),0_1px_2px_rgb(0_0_0/0.4)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.18),0_1px_2px_rgb(0_0_0/0.06)]",
                "data-[state=open]:animate-[ui-fade_0.2s_ease_backwards,ui-mdpc-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                "data-[state=closed]:animate-[ui-mdpc-fade-out_0.16s_ease_both,ui-mdpc-out_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both]",
              )}
            >
              <div className="flex h-8 items-end px-3 pb-1.5 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/50 light:text-black/60">
                <span className="flex-1">{modelLabel}</span>
                <span className="flex gap-[7.5px]">
                  {metrics.map((m) => (
                    <span
                      key={m.id}
                      className="w-[40.5px] whitespace-nowrap text-center"
                    >
                      <span className="-mx-2">{m.label}</span>
                    </span>
                  ))}
                </span>
              </div>
              <div className="px-1">
                <div
                  id={listId}
                  role="listbox"
                  tabIndex={0}
                  aria-label={modelLabel}
                  aria-activedescendant={`${listId}-${activeId}`}
                  onKeyDown={onListKey}
                  onFocus={(e) => {
                    if (
                      e.target === e.currentTarget &&
                      e.currentTarget.matches(":focus-visible")
                    )
                      setHighlight((h) => h ?? selectedId ?? null);
                  }}
                  onMouseLeave={() => setHighlight(null)}
                  className="outline-none"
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
                        aria-label={t.option(
                          m.name,
                          m.description,
                          m.scores
                            ? metrics.map((x) => ({
                                metric: x.label,
                                score: m.scores?.[x.id] ?? 0,
                              }))
                            : [],
                          variesLabel,
                        )}
                        onMouseEnter={() => setHighlight(m.id)}
                        onClick={() => choose(m.id)}
                        className={cn(
                          "flex h-12 cursor-default items-center gap-2.5 rounded-sm px-2 [transition:opacity_0.2s_ease,background-color_0.09s_ease-out]",
                          isHighlighted && "bg-white/8",
                          dim && "opacity-[0.55]",
                        )}
                      >
                        <Tile>{m.badge}</Tile>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="flex items-center gap-1 text-[13px] font-medium leading-4 text-white">
                            {m.name}
                            {isSelected && (
                              <Check
                                key={swapKey}
                                aria-hidden
                                className="size-4 animate-[ui-mdpc-pop_0.32s_cubic-bezier(0.32,0.72,0.24,1)_backwards] text-[#4fb0fe] light:text-[#3882e5]"
                                strokeWidth={2}
                              />
                            )}
                          </span>{" "}
                          <span className="block truncate text-xs leading-[15px] text-white/62">
                            {m.description}
                          </span>
                        </span>{" "}
                        {m.scores ? (
                          <span className="flex gap-[7.5px]">
                            {metrics.map((metric, col) => (
                              <Meter
                                key={metric.id}
                                column={col}
                                label={t.meter(
                                  metric.label,
                                  m.scores?.[metric.id] ?? 0,
                                )}
                                score={m.scores?.[metric.id] ?? 0}
                                active={isActive}
                              />
                            ))}
                          </span>
                        ) : (
                          <span
                            className="text-center text-xs leading-[15px] text-white/50 light:text-black/60"
                            style={{ width: metrics.length * 48 - 7.5 }}
                          >
                            {variesLabel}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {options.length > 0 && (
                <div className="mt-1 border-t border-white/8 px-1 pt-1">
                  {options.map((o) => {
                    const on = checked[o.id] ?? false;
                    return (
                      <div key={o.id}>
                        <Switch.Root
                          checked={on}
                          onCheckedChange={(v) => {
                            setChecked((c) => ({ ...c, [o.id]: v }));
                            onOptionChange?.(o.id, v);
                          }}
                          className="group/sw flex h-8 w-full items-center gap-3 rounded-sm pl-2.5 pr-2 text-left text-[13px] text-white/90 outline-none [transition:background-color_0.09s_ease-out] hover:bg-white/8 focus-visible:ring-1 focus-visible:ring-white/30"
                        >
                          <span
                            className={cn(
                              "flex size-4 shrink-0 items-center justify-center [transition:color_0.16s_ease] [&_svg]:size-4 [&_svg]:stroke-[1.5]",
                              on ? "text-white/90" : "text-white/50 light:text-black/60",
                            )}
                          >
                            {o.icon}
                          </span>
                          <span className="flex-1 leading-4">{o.label}</span>
                          <span
                            aria-hidden
                            className="relative h-4 w-[26px] shrink-0 rounded-[5px] bg-white/14 light:bg-black/10 transition-colors duration-200 after:absolute after:left-0.5 after:top-0.5 after:size-3 after:rounded-[3.5px] after:bg-white after:transition-transform after:duration-200 group-data-[state=checked]/sw:bg-[#4fb0fe] light:group-data-[state=checked]/sw:bg-[#3882e5] group-data-[state=checked]/sw:after:translate-x-2.5"
                          />
                        </Switch.Root>
                        {on && o.choices && o.choices.length > 0 && (
                          <div className="flex h-[30px] items-center pb-1 pl-[38px] pr-2">
                            <span className="flex-1 text-[13px] leading-4 text-white/62">
                              {o.choicesLabel ?? "Effort"}
                            </span>
                            <Segmented
                              label={o.choicesLabel ?? "Effort"}
                              choices={o.choices}
                              value={choices[o.id] ?? o.choices[0]!.id}
                              onChange={(c) => {
                                setChoices((p) => ({ ...p, [o.id]: c }));
                                onChoiceChange?.(o.id, c);
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="relative mt-1 flex h-9 items-center border-t border-white/8 pl-3 pr-[13px] text-xs tabular-nums text-white/50 light:text-black/60">
                <span
                  key={active?.id}
                  className={cn(
                    "flex flex-1 items-center",
                    swaps.current > 0 && "animate-[ui-mdpc-swap-in_0.32s_ease_both]",
                  )}
                >
                  {latencyText != null && (
                    <span>
                      ~<b className="font-medium text-white/90">{latencyText}</b>
                      {` ${t.firstToken}`}
                    </span>
                  )}
                  {latencyText != null && priceText != null && (
                    <span className="whitespace-pre text-white/50 light:text-black/27">{" · "}</span>
                  )}
                  {priceText != null && (
                    <span>
                      <b className="font-medium text-white/90">{priceText}</b>
                      {` ${t.perMillionTokens}`}
                    </span>
                  )}
                  {latencyText == null && priceText == null && active?.description}
                </span>
                <span
                  aria-hidden
                  className="ml-3 flex gap-3 text-[11px] font-medium text-white/50 light:text-black/60"
                >
                  <kbd
                    className={cn(
                      "inline-flex h-3.5 w-[19px] items-center justify-center rounded-[5px] font-[inherit]",
                      RING_KBD,
                    )}
                  >
                    ↑↓
                  </kbd>
                  <kbd
                    className={cn(
                      "inline-flex h-3.5 w-[11px] items-center justify-center rounded-[5px] font-[inherit]",
                      RING_KBD,
                    )}
                  >
                    ↵
                  </kbd>
                </span>
                <span
                  role="status"
                  className="sr-only left-3 top-5 text-[13px] text-white/90 [font-variant-numeric:normal]"
                >
                  {selected && active
                    ? t.summary(active.name, latencyText, priceText)
                    : null}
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
          className="flex size-7 items-center justify-center rounded-sm bg-white/92 text-[#161618] light:bg-[#1f1f1f] transition-[background-color,transform] hover:bg-white active:scale-95 disabled:pointer-events-none light:text-white"
        >
          <ArrowUp className="size-4" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
