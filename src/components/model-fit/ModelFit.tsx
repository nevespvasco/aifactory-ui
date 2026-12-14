import { useEffect, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { RadioGroup } from "radix-ui";
import { Layers, MemoryStick } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** How well a model runs in the free memory. */
export type ModelFitLevel = "fast" | "well" | "tight" | "none";

export interface ModelFitDevice {
  /** Device name, e.g. "MacBook Pro M3 Max". */
  name: string;
  /** Second line, e.g. "36 GB memory". */
  detail?: string;
  /** Device mark shown in the tile. */
  icon?: ReactNode;
}

export interface ModelFitQuantization {
  /** Stable id, used as the key of `ModelFitModel.sizes`. */
  id: string;
  /** Button text, e.g. "Q4". */
  label: string;
}

export interface ModelFitModel {
  /** Stable id. */
  id: string;
  /** Model name. */
  name: string;
  /** Parameter count as read out, e.g. "8B". */
  params?: string;
  /** Model mark shown in the tile. */
  icon?: ReactNode;
  /** Memory the model needs, in GB, per quantization id. */
  sizes: Record<string, number>;
}

/** Every piece of UI text, so the card can be translated. */
export interface ModelFitLabels {
  /** Accessible name of the card. */
  card: string;
  /** Accessible name of the quantization switch. */
  quantization: string;
  /** Text after the needed size, e.g. `/ 28 GB`. */
  of: (free: string) => string;
  /** Read-out after the model name. */
  model: (m: { params?: string; needs: string; free: string; quantization: string; fit: string }) => string;
  /** Name of each fit level. */
  fit: Record<ModelFitLevel, string>;
  /** Footer summary. */
  summary: (fitting: number, total: number, quantization: string) => string;
  /** Footer free-memory text. */
  free: (free: string) => string;
  /** Shown when there are no models. */
  empty: string;
}

export interface ModelFitProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** The machine the models are measured against. */
  device: ModelFitDevice;
  /** Memory free for models, in GB. Drawn as the dashed mark on every bar. */
  freeGb: number;
  /** Memory at the right end of the bars, in GB. Defaults to `freeGb * 1.6`. */
  scaleGb?: number;
  /** Quantizations to switch between, left to right. */
  quantizations: ModelFitQuantization[];
  /** Selected quantization id (controlled). */
  quantization?: string;
  /** Initially selected quantization id when uncontrolled. Defaults to the first one. */
  defaultQuantization?: string;
  /** Called when the quantization changes. */
  onQuantizationChange?: (id: string) => void;
  /** Models, in reading order (two columns). */
  models: ModelFitModel[];
  /** Fit level of a model that needs `needs` GB with `free` GB free. Defaults to fast < 50 %, well < 75 %, tight <= 100 %. */
  fitOf?: (needs: number, free: number) => ModelFitLevel;
  /** Locale for numbers. */
  locale?: string;
  /** Formats a size in GB: `visible` for the figure next to the bar, `spoken` for the read-out. */
  formatGb?: (gb: number, kind: "visible" | "spoken") => string;
  /** Counts the figures up from zero on mount. */
  countUp?: boolean;
  /** Override any UI text. */
  labels?: Partial<ModelFitLabels>;
}

const defaultLabels: ModelFitLabels = {
  card: "Model fit",
  quantization: "Quantization",
  of: (free) => ` / ${free} GB`,
  model: ({ params, needs, free, quantization, fit }) => `${params ? `, ${params}` : ""}, needs ${needs} GB of ${free} GB free at ${quantization} – ${fit}`,
  fit: { fast: "Runs fast", well: "Runs well", tight: "Tight", none: "Won't fit" },
  summary: (fitting, total, q) => `${fitting} of ${total} fit at ${q}`,
  free: (free) => `${free} GB free`,
  empty: "No models",
};

const defaultFit = (needs: number, free: number): ModelFitLevel => {
  const r = needs / free;
  return r < 0.5 ? "fast" : r < 0.75 ? "well" : r <= 1 ? "tight" : "none";
};

const TONE: Record<ModelFitLevel, string> = {
  fast: "[--fit:#7dcf9f] light:[--fit:#5fc88a]",
  well: "[--fit:#0190fe]",
  tight: "[--fit:#e6c24d] light:[--fit:#d19a00]",
  none: "[--fit:#ff6b5f] light:[--fit:#f04438]",
};
const COUNT_STEPS = 10;
const BARS = ["h-[3.5px]", "h-[5.5px]", "h-[7px]", "h-[9px]"];
const IN = "animate-[ui-in_0.48s_var(--ease-grow)_both] [--in-y:4px] motion-reduce:animate-none";

/** Which local models fit in a machine's memory at a chosen quantization. */
export function ModelFit({
  device,
  freeGb,
  scaleGb,
  quantizations,
  quantization: quantizationProp,
  defaultQuantization,
  onQuantizationChange,
  models,
  fitOf = defaultFit,
  locale,
  formatGb,
  countUp = false,
  labels: labelOverrides,
  className,
  ...rest
}: ModelFitProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [qId, setQId] = useControllableState<string | undefined>({
    value: quantizationProp,
    defaultValue: defaultQuantization ?? quantizations[0]?.id,
    onChange: (id) => id !== undefined && onQuantizationChange?.(id),
  });
  const q = quantizations.find((x) => x.id === qId) ?? quantizations[0];
  const [count, setCount] = useState(COUNT_STEPS * Number(!countUp));
  useEffect(() => {
    if (!countUp) return;
    let k = 0, id: ReturnType<typeof setInterval> | undefined;
    const step = () => {
      setCount(++k);
      if (k >= COUNT_STEPS) clearInterval(id);
    };
    const first = setTimeout(() => {
      step();
      id = setInterval(step, 48);
    }, 4);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const scale = scaleGb ?? freeGb * 1.6;
  const fmt = (gb: number, kind: "visible" | "spoken") => {
    if (formatGb) return formatGb(gb, kind);
    const digits = kind === "visible" && gb < 100 ? 1 : 0;
    return new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: kind === "spoken" ? 1 : digits }).format(gb);
  };
  const free = fmt(freeGb, "spoken");
  const mark = `${Math.min(100, (freeGb / scale) * 100)}%`;
  const rows = models.map((m) => {
    const needs = q ? (m.sizes[q.id] ?? 0) : 0;
    return { m, needs, fit: fitOf(needs, freeGb) };
  });
  const fitting = rows.filter((r) => r.fit !== "none").length;

  return (
    <section
      {...rest}
      aria-label={t.card}
      className={cn("@container w-full max-w-[520px] rounded-[14px] bg-surface p-4 text-[13px] tabular-nums ring-card-soft", className)}
    >
      <div className={cn("flex min-h-8 items-center gap-3 @max-[26rem]:flex-wrap", IN)}>
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-md bg-surface text-white/90 ring-card-soft [&_svg]:size-4">
          {device.icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col -ml-0.5">
          <span className="truncate font-medium leading-4 text-white">{device.name}</span>
          {device.detail && <span className="truncate text-[12px] leading-[15px] text-white/50 light:text-black/60">{device.detail}</span>}
        </span>
        {quantizations.length > 0 && (
          <RadioGroup.Root
            aria-label={t.quantization}
            value={q?.id}
            onValueChange={setQId}
            orientation="horizontal"
            className="flex shrink-0 gap-0.5 rounded-md bg-white/6 p-0.5"
          >
            {quantizations.map((x) => (
              <RadioGroup.Item
                key={x.id}
                value={x.id}
                className={cn(
                  "h-6 min-w-[34px] rounded-[6px] px-[7px] text-[12px] font-medium text-white/50 light:text-black/60 outline-none [transition:color_0.18s_ease,background-color_0.18s_ease,box-shadow_0.18s_ease]",
                  "hover:text-white/90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0190fe]/60",
                  "data-[state=checked]:bg-surface data-[state=checked]:text-white/90 data-[state=checked]:ring-card-soft",
                )}
              >
                {x.label}
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
        )}
      </div>

      {rows.length === 0 ? (
        <p className="mt-7 text-white/50 light:text-black/60">{t.empty}</p>
      ) : (
        <ul className="mt-7 grid grid-cols-2 gap-x-7 gap-y-[18px] @max-[30rem]:grid-cols-1">
          {rows.map(({ m, needs, fit }, i) => {
            const lit = Math.max(1, Math.min(4, Math.ceil((needs / freeGb) * 4)));
            const width = Math.min(100, (needs / scale) * 100);
            const stop = needs > 0 ? `${Math.min(100, (freeGb / Math.min(needs, scale)) * 100)}%` : "100%";
            return (
              <li
                key={m.id}
                className={cn("relative min-w-0", TONE[fit], IN)}
                style={{ animationDelay: `${i * 0.06}s` }}
              >
                <div className="flex h-[22px] items-center">
                  <span aria-hidden className="flex size-[22px] shrink-0 items-center justify-center rounded-[6px] bg-surface text-white/50 ring-card-soft [&_svg]:size-[13px]">
                    {m.icon}
                  </span>
                  <span className="ml-[7px] truncate font-medium leading-4 text-white">{m.name}</span>
                  <span aria-hidden className="ml-2 flex h-[9px] shrink-0 items-end gap-[1.5px]">
                    {BARS.map((h, b) => (
                      <i key={b} className={cn("w-[2.5px] rounded-[1px] transition-[background-color] duration-300 ease-[ease]", h, b < lit ? "bg-(--fit)" : "bg-white/14")} />
                    ))}
                  </span>
                  <span aria-hidden className="ml-auto shrink-0 whitespace-pre pl-2 leading-4">
                    <b className="font-medium text-white">{fmt(count < COUNT_STEPS ? (needs * count) / COUNT_STEPS : needs, "visible")}</b>
                    <span className="text-white/50 light:text-black/60">{t.of(free)}</span>
                  </span>
                </div>
                <span
                  aria-hidden
                  className="relative mt-2 block h-1.5 rounded-[3px] bg-white/5 before:absolute before:top-[-3px] before:left-(--mark) before:h-3 before:w-px before:bg-[repeating-linear-gradient(to_bottom,rgb(255_255_255/0.38)_0_3px,transparent_3px_4.5px)] before:content-['']"
                  style={{ "--mark": mark } as CSSProperties}
                >
                  <span
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-[3px] [transition:width_0.56s_var(--ease-grow),background-color_0.3s_ease]",
                      "animate-[ui-model-fit-grow_0.9s_var(--ease-grow)_both] motion-reduce:animate-none",
                      fit === "none"
                        ? "bg-[linear-gradient(90deg,var(--fit)_0px,var(--fit)_var(--stop),color-mix(in_srgb,var(--fit)_40%,transparent)_var(--stop))]"
                        : "bg-(--fit)",
                    )}
                    style={{ width: `${width}%`, animationDelay: `${0.12 + i * 0.06}s`, "--stop": stop } as CSSProperties}
                  />
                </span>
                <span className="sr-only top-0 left-0 m-0 leading-5 text-white/62">
                  {t.model({ params: m.params, needs: fmt(needs, "spoken"), free, quantization: q?.label ?? "", fit: t.fit[fit] })}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <p
        className={cn("mt-7 flex min-h-[38px] items-center gap-2 rounded-md bg-white/6 px-3 py-1 @max-[26rem]:flex-wrap", IN)}
        style={{ animationDelay: `${models.length * 0.06}s` }}
      >
        <Layers aria-hidden className="size-[15px] shrink-0 text-white/50" strokeWidth={1.75} />
        <span className="leading-4 text-white/90">{t.summary(fitting, models.length, q?.label ?? "")}</span>
        <MemoryStick aria-hidden className="ml-auto size-[15px] shrink-0 text-white/50" strokeWidth={1.75} />
        <span className="-ml-0.5 leading-4 text-white/50 light:text-black/60">{t.free(free)}</span>
      </p>
      <style href="ui-model-fit-grow" precedence="default">
        {"@keyframes ui-model-fit-grow{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0% 0 0)}}"}
      </style>
    </section>
  );
}
