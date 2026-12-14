import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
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
  chooseColour: "Agent color",
  saturationBrightness: "Saturation and brightness",
  saturationBrightnessValue: (s, v) => `Saturation ${s}%, brightness ${v}%`,
  hue: "Hue",
  hexColour: "Hex color",
  presetColours: "Presets",
};

/** A quick-pick swatch with a name for assistive tech. */
export interface ColorPreset {
  /** `#RRGGBB`. */
  value: string;
  /** Accessible name of the swatch (the hex value when omitted). */
  label?: string;
}

export interface ColorPickerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "defaultValue" | "onChange" | "children" | "aria-label"> {
  /** Controlled colour as `#RRGGBB`. */
  value?: string;
  /** Initial colour when uncontrolled. */
  defaultValue?: string;
  /** Called with an uppercase `#RRGGBB` string whenever the colour changes. */
  onValueChange?: (hex: string) => void;
  /** Quick-pick swatches shown under the hex field: hex strings or `{ value, label }`. */
  presets?: (string | ColorPreset)[];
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

const THUMB =
  "pointer-events-none absolute rounded-[50%] [box-shadow:0_0_0_2px_#fff,0_0_0_2.5px_rgb(0_0_0/0.18),0_1px_4px_1px_rgb(0_0_0/0.24)]";
const solid = (c: string) => `linear-gradient(${c},${c})`;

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
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const setTriggerRef = useCallback(
    (node: HTMLButtonElement | null) => {
      triggerRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  // The popover is portalled out of the themed stage: it carries the trigger's theme and style along.
  const [scope, setScope] = useState<{ theme?: string; style?: string }>({});
  const readScope = useCallback(() => {
    const el = triggerRef.current;
    setScope({
      theme: el?.closest("[data-theme]")?.getAttribute("data-theme") ?? undefined,
      style: el?.closest("[data-style]")?.getAttribute("data-style") ?? undefined,
    });
  }, []);
  useLayoutEffect(readScope, [readScope, open]);
  const ariaLabel = ariaLabelProp ?? t.chooseColour;
  const nameId = useId();
  const hexId = useId();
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
    <Popover.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={(next) => {
        if (next) readScope();
        onOpenChange?.(next);
      }}
    >
      <Popover.Trigger asChild>
        <button
          {...rest}
          ref={setTriggerRef}
          type="button"
          disabled={disabled}
          aria-label={trigger ? ariaLabel : undefined}
          aria-labelledby={trigger ? undefined : `${nameId} ${hexId}`}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-canvas pl-1.5 pr-2.5 font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-xs font-medium text-white",
            "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.24),0_1px_2px_0_rgb(0_0_0/0.4)] disabled:pointer-events-none disabled:opacity-45",
            "light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.14),0_1px_1px_-1px_rgb(0_0_0/0.12),0_1px_2px_0_rgb(0_0_0/0.06)]",
            className,
          )}
        >
          {trigger ?? (
            <>
              <span aria-hidden className="size-4 rounded-[4px] ring-inset" style={{ backgroundImage: solid(hex) }} />
              <span id={nameId} hidden>{`${ariaLabel}:`}</span>
              <span id={hexId} className="leading-[14px]">{hex}</span>
            </>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          collisionPadding={8}
          aria-label={ariaLabel}
          data-theme={scope.theme}
          data-style={scope.style}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="z-50 flex w-[16rem] flex-col gap-3 rounded-xl bg-[#1b1b1e] p-3 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_12px_32px_-8px_rgb(0_0_0/0.6)] light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_12px_32px_-8px_rgb(0_0_0/0.16)] [--cp-gap:#1b1b1e] [--cp-ring:rgb(255_255_255/0.14)] light:[--cp-gap:#fff] light:[--cp-ring:rgb(0_0_0/0.1)] outline-none data-[state=open]:animate-[ui-pop_0.22s_cubic-bezier(0.22,1,0.36,1)_both] [--pop-from:0.96] [--pop-y:-3.84px]"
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
            className="relative h-[9.25rem] w-full shrink-0 cursor-crosshair touch-none rounded-[6px] ring-inset"
            style={{
              backgroundColor: pure,
              backgroundImage: "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
            }}
          >
            <span className={cn(THUMB, "size-3 -translate-x-1/2 -translate-y-1/2")} style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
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
            className="relative h-2.5 w-full shrink-0 cursor-pointer touch-none rounded-full ring-inset"
            style={{
              backgroundImage:
                "linear-gradient(to right,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%)",
            }}
          >
            <span className={cn(THUMB, "top-1/2 size-3.5 -translate-y-1/2")} style={{ left: `calc((100% - 12px) * ${hsv.h / 360})`, background: pure }} />
          </div>

          <div className="flex items-center gap-2">
            <span aria-hidden className="size-7 shrink-0 rounded-[6px] ring-inset" style={{ backgroundImage: solid(hex) }} />
            <label className="flex h-7 min-w-0 flex-1 items-center gap-0.5 rounded-[6px] bg-canvas px-2 font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-xs ring-card-strong transition-shadow hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.24),0_1px_2px_0_rgb(0_0_0/0.4)] focus-within:[box-shadow:0_0_0_1px_rgb(255_255_255/0.34),0_1px_2px_0_rgb(0_0_0/0.4)]">
              <span aria-hidden className="leading-[14px] text-muted">#</span>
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
                className="h-full w-full min-w-0 bg-transparent uppercase text-white outline-none"
              />
            </label>
          </div>

          {presets.length > 0 && (
            <div role="radiogroup" aria-label={t.presetColours} className="flex items-center gap-2 p-0.5">
              {presets.map((preset) => {
                const p = typeof preset === "string" ? preset : preset.value;
                const name = typeof preset === "string" ? p : (preset.label ?? p);
                const selected = normalizeHex(p) === hex;
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={name}
                    onClick={() => commit(hexToHsv(p))}
                    className="size-5 shrink-0 rounded-full [transition:transform_0.14s_cubic-bezier(0.22,1,0.36,1),box-shadow_0.14s_ease] hover:[transform:scale(1.1)]"
                    style={{
                      backgroundImage: solid(p),
                      boxShadow: selected
                        ? `inset 0 0 0 0.5px var(--cp-ring), 0 0 0 2px var(--cp-gap), 0 0 0 3.5px ${p}`
                        : "inset 0 0 0 0.5px var(--cp-ring), 0 0 0 0 var(--cp-gap), 0 0 0 0 transparent",
                    }}
                  />
                );
              })}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
});
