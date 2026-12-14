// Reuses: radix-ui RadioGroup for the list semantics (roving focus, arrow keys); marks come from _parts/logos.
import { useEffect, useId, useState, type ReactNode } from "react";
import { RadioGroup } from "radix-ui";
import { useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ModelMenuItem {
  /** Stable id. */
  id: string;
  /** Model name. */
  name: string;
  /** Model mark. */
  icon: ReactNode;
}

export interface ModelMenuProps {
  /** Group heading. */
  heading: string;
  /** Models, top to bottom. */
  models: ModelMenuItem[];
  /** Controlled selection. */
  value?: string;
  /** Initial selection when uncontrolled. */
  defaultValue?: string;
  /** Called when a model is chosen. */
  onValueChange?: (id: string) => void;
  /** Ids to step through while uncontrolled and `autoPlay` is on. */
  sequence?: string[];
  /** Milliseconds each step of `sequence` is held. */
  interval?: number;
  /** Step through `sequence`. Stops once the user picks a model. Off under `prefers-reduced-motion`. */
  autoPlay?: boolean;
  className?: string;
}

const fadeMask = "linear-gradient(90deg,#000 82%,transparent 100%), linear-gradient(180deg,#000 62%,transparent 98%)";

/** Model list fading out at its edges, with a rose selection bar that glides between rows. */
export function ModelMenu({ heading, models, value, defaultValue, onValueChange, sequence, interval = 2200, autoPlay = true, className }: ModelMenuProps) {
  const reduced = useReducedMotion();
  const uid = useId();
  const [inner, setInner] = useState(defaultValue ?? sequence?.[0] ?? models[0]?.id);
  const [touched, setTouched] = useState(false);
  const current = value ?? inner;
  const playing = value === undefined && autoPlay && !reduced && !touched && !!sequence && sequence.length > 1;
  useEffect(() => {
    if (!playing || !sequence) return;
    let i = Math.max(0, sequence.indexOf(current ?? ""));
    const id = setInterval(() => {
      i = (i + 1) % sequence.length;
      setInner(sequence[i]);
    }, interval);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, sequence, interval]);

  return (
    <div
      className={cn("relative w-[23.1875rem] rounded-[0.875rem] bg-[#141415] px-0 pt-[0.875rem] pb-[2rem] shadow-[0_0_0_1px_rgb(255_255_255/0.05)]", className)}
      style={{ maskImage: fadeMask, WebkitMaskImage: fadeMask, maskComposite: "intersect", WebkitMaskComposite: "source-in" }}
    >
      <p id={`${uid}-h`} className="px-[1.125rem] text-[0.875rem] leading-5 text-[#909096] light:text-[#68686e]">
        {heading}
      </p>
      <RadioGroup.Root
        aria-labelledby={`${uid}-h`}
        value={current}
        onValueChange={(v) => {
          setTouched(true);
          setInner(v);
          onValueChange?.(v);
        }}
        className="mt-[0.3125rem] flex flex-col"
      >
        {models.map((m) => {
          const on = m.id === current;
          return (
            <RadioGroup.Item
              key={m.id}
              value={m.id}
              className={cn(
                "relative flex h-10 items-center px-[1.125rem] text-left text-[1rem] outline-none transition-colors",
                on ? "text-fg" : "text-fg-soft hover:text-fg focus-visible:text-fg",
                "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#7a8cff]/60",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute inset-0 border-y bg-gradient-to-r transition-[opacity] duration-300 ease-out",
                  on ? "border-[#7a3d55] from-[#3b2230] to-[#2a1c25] opacity-100" : "border-transparent from-transparent to-transparent opacity-0",
                )}
              />
              <span className="relative z-10 mr-[0.625rem] grid size-[1.375rem] place-items-center text-[1.375rem]">{m.icon}</span>
              <span className="relative z-10">{m.name}</span>
              <RadioGroup.Indicator className="absolute top-3 left-[18.5rem] z-10" asChild>
                <Check className="size-4 text-fg" aria-hidden />
              </RadioGroup.Indicator>
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
    </div>
  );
}
