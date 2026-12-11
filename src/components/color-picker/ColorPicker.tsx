import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Popover } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ---------------------------------------------------------------- colour math */

export interface Hsv {
  /** Hue, 0-360. */
  h: number;
  /** Saturation, 0-1. */
  s: number;
  /** Value (brightness), 0-1. */
  v: number;
}

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));

/** Parses `#rgb` / `#rrggbb` (with or without `#`). Returns uppercase `#RRGGBB` or `null`. */
export function normalizeHex(input: string): string | null {
  let s = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split("").map((c) => c + c).join("");
  return /^[0-9a-f]{6}$/i.test(s) ? `#${s.toUpperCase()}` : null;
}

export function hexToHsv(hex: string): Hsv {
  const n = normalizeHex(hex) ?? "#000000";
  const r = parseInt(n.slice(1, 3), 16) / 255;
  const g = parseInt(n.slice(3, 5), 16) / 255;
  const b = parseInt(n.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  const to = (x: number) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${to(f(5))}${to(f(3))}${to(f(1))}`.toUpperCase();
}

/* ------------------------------------------------------------------ component */

/** Every piece of UI text, so the picker can be translated. */
export interface ColorPickerLabels {
  /** Accessible name of the trigger (overridden by `aria-label`); the hex value is appended. */
  chooseColour: string;
  /** Accessible name of the saturation / brightness area. */
  saturationBrightness: string;
  /** Spoken value of the saturation / brightness area; both arguments are percentages. */
  saturationBrightnessValue: (saturation: number, brightness: number) => string;
  /** Accessible name of the hue slider. */
  hue: string;
  /** Accessible name of the hex input. */
  hexColour: string;
  /** Accessible name of the preset swatch group. */
  presetColours: string;
}

const defaultLabels: ColorPickerLabels = {
  chooseColour: "Choose colour",
  saturationBrightness: "Saturation and brightness",
  saturationBrightnessValue: (s, v) => `Saturation ${s}%, brightness ${v}%`,
  hue: "Hue",
  hexColour: "Hex colour",
  presetColours: "Preset colours",
};

export interface ColorPickerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "defaultValue" | "onChange" | "children" | "aria-label"> {
  /** Controlled colour as `#RRGGBB`. */
  value?: string;
  /** Initial colour when uncontrolled. */
  defaultValue?: string;
  /** Called with an uppercase `#RRGGBB` string whenever the colour changes. */
  onValueChange?: (hex: string) => void;
  /** Quick-pick swatches shown under the hex field. */
  presets?: string[];
  /** Controlled open state of the popover. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called when the popover opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Popover alignment against the trigger. */
  align?: "start" | "center" | "end";
  /** Disables the trigger. */
  disabled?: boolean;
  /** Accessible name of the trigger. Defaults to `labels.chooseColour`. */
  "aria-label"?: string;
  /** Override any UI text. */
  labels?: Partial<ColorPickerLabels>;
  /** Custom trigger content; defaults to a swatch plus the hex value. */
  trigger?: ReactNode;
}

const GRADIENT_THUMB = "pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.35),0_1px_3px_rgb(0_0_0/0.5)]";

function useDrag(onMove: (x: number, y: number) => void) {
  const dragging = useRef(false);
  const apply = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMove(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.focus();
      apply(e);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => dragging.current && apply(e),
    onPointerUp: () => {
      dragging.current = false;
    },
  };
}

/** Colour field: a swatch-and-hex trigger that opens a popover with a saturation/brightness area, a hue slider, a hex input and preset swatches. */
export const ColorPicker = forwardRef<HTMLButtonElement, ColorPickerProps>(function ColorPicker(
  {
    value,
    defaultValue = "#A651F0",
    onValueChange,
    presets = [],
    open,
    defaultOpen,
    onOpenChange,
    align = "end",
    disabled,
    trigger,
    labels,
    className,
    "aria-label": ariaLabelProp,
    ...rest
  },
  ref,
) {
  const t = { ...defaultLabels, ...labels };
  const ariaLabel = ariaLabelProp ?? t.chooseColour;
  const [hex, setHex] = useControllableState<string>({
    value: value === undefined ? undefined : (normalizeHex(value) ?? "#000000"),
    defaultValue: normalizeHex(defaultValue) ?? "#000000",
    onChange: onValueChange,
  });
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(hex));
  const [draft, setDraft] = useState<string | null>(null);

  // Re-sync HSV when the colour changes from outside, keeping hue on greys.
  useEffect(() => {
    setHsv((cur) => {
      if (hsvToHex(cur) === hex) return cur;
      const next = hexToHsv(hex);
      return { h: next.s === 0 || next.v === 0 ? cur.h : next.h, s: next.s, v: next.v };
    });
  }, [hex]);

  const commit = useCallback(
    (next: Hsv) => {
      setHsv(next);
      setHex(hsvToHex(next));
    },
    [setHex],
  );

  const area = useDrag((x, y) => commit({ ...hsv, s: x, v: 1 - y }));
  const hue = useDrag((x) => commit({ ...hsv, h: x * 360 }));

  const areaKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
    };
    const m = d[e.key];
    if (!m) return;
    e.preventDefault();
    commit({ ...hsv, s: clamp(hsv.s + m[0]), v: clamp(hsv.v + m[1]) });
  };
  const hueKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 1;
    const dir = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    commit({ ...hsv, h: clamp(hsv.h + dir * step, 0, 360) });
  };

  const submitDraft = () => {
    if (draft === null) return;
    const n = normalizeHex(draft);
    if (n) commit(hexToHsv(n));
    setDraft(null);
  };

  const pure = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  return (
    <Popover.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button
          {...rest}
          ref={ref}
          type="button"
          disabled={disabled}
          aria-label={trigger ? ariaLabel : `${ariaLabel} ${hex}`}
          className={cn(
            "inline-flex h-7 items-center gap-2 rounded-lg border border-line bg-surface px-2 font-mono text-xs text-fg",
            "transition-colors duration-150 ease-out-quint hover:bg-raised disabled:pointer-events-none disabled:opacity-45",
            className,
          )}
        >
          {trigger ?? (
            <>
              <span aria-hidden className="size-4 rounded-[0.3125rem]" style={{ background: hex }} />
              {hex}
            </>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={4}
          collisionPadding={8}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="z-50 w-[16rem] rounded-xl border border-line bg-surface p-[0.6875rem] shadow-overlay outline-none data-[state=open]:animate-pop-in"
        >
          <div
            role="slider"
            tabIndex={0}
            aria-label={t.saturationBrightness}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.s * 100)}
            aria-valuetext={t.saturationBrightnessValue(Math.round(hsv.s * 100), Math.round(hsv.v * 100))}
            onKeyDown={areaKey}
            {...area}
            className="relative h-[9.1875rem] w-full cursor-crosshair touch-none rounded-md"
            style={{
              backgroundColor: pure,
              backgroundImage: "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
            }}
          >
            <span className={GRADIENT_THUMB} style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
          </div>

          <div
            role="slider"
            tabIndex={0}
            aria-label={t.hue}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            onKeyDown={hueKey}
            {...hue}
            className="relative mt-2.5 h-4 w-full cursor-pointer touch-none"
          >
            <span
              aria-hidden
              className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full"
              style={{
                background:
                  "linear-gradient(to right,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%)",
              }}
            />
            <span
              className={cn(GRADIENT_THUMB, "top-1/2")}
              style={{ left: `${(hsv.h / 360) * 100}%`, background: pure }}
            />
          </div>

          <div className="mt-2 flex items-center gap-2">
            <span aria-hidden className="size-7 shrink-0 rounded-md" style={{ background: hex }} />
            <label className="flex h-7 min-w-0 flex-1 items-center rounded-lg border border-line bg-sunken px-2 font-mono text-xs focus-within:border-line-strong">
              <span aria-hidden className="text-subtle">#</span>
              <input
                aria-label={t.hexColour}
                spellCheck={false}
                maxLength={7}
                value={draft ?? hex.slice(1)}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={submitDraft}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitDraft();
                  if (e.key === "Escape") setDraft(null);
                }}
                className="ml-px w-full min-w-0 bg-transparent uppercase text-fg outline-none"
              />
            </label>
          </div>

          {presets.length > 0 && (
            <div role="radiogroup" aria-label={t.presetColours} className="mt-[0.4375rem] flex items-center gap-0.5 py-1">
              {presets.map((p) => {
                const selected = normalizeHex(p) === hex;
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={p}
                    onClick={() => commit(hexToHsv(p))}
                    className={cn(
                      "grid size-[1.625rem] place-items-center rounded-full border-2 border-transparent transition-[border-color,transform] duration-150 ease-out-quint active:scale-90",
                      selected && "border-[color:var(--ring)]",
                    )}
                    style={{ "--ring": `${p}B3` } as React.CSSProperties}
                  >
                    <span className={cn("rounded-full transition-[width,height] duration-150", "size-5")} style={{ background: p }} />
                  </button>
                );
              })}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
});
