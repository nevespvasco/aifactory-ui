// Reuses: @/components/kbd (Kbd), _parts/soft-glow (SoftGlow).
import { useEffect, useMemo, useState, type HTMLAttributes } from "react";
import { useReducedMotion } from "motion/react";
import { Kbd } from "@/components/kbd";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { SoftGlow } from "../_parts/soft-glow";

export interface VoiceCaptureShortcut {
  /** Action label, e.g. "Done". */
  label: string;
  /** Key caps shown next to the label, one cap each. */
  keys: string[];
}

/** Translatable text of the capture bar. */
export interface VoiceCaptureLabels {
  /** Accessible name of the waveform (read when the illustration is exposed). */
  audioLevel: string;
  /** Accessible name of the timer (read when the illustration is exposed). */
  elapsedTime: string;
}

export const defaultVoiceCaptureLabels: VoiceCaptureLabels = { audioLevel: "Audio level", elapsedTime: "Elapsed time" };

export interface VoiceCaptureProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Footer actions, left to right. The first is emphasised. */
  actions: VoiceCaptureShortcut[];
  /** Elapsed seconds at mount (and the fixed value when `autoPlay` is off). */
  seconds?: number;
  /** Scroll the waveform and count the timer up. Always off under `prefers-reduced-motion`. */
  autoPlay?: boolean;
  /** Number of bars in the waveform. */
  bars?: number;
  /** Milliseconds between waveform steps. */
  stepMs?: number;
  /** Accessible name of the whole bar. Omit to keep it decorative (`aria-hidden`); set it to expose it as `role="img"`. */
  label?: string;
  /** Translatable text. Applies to the inner parts, which are only exposed when the root is (`aria-hidden={false}` without `label`). */
  labels?: Partial<VoiceCaptureLabels>;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function makeAmps(n: number, seed: number) {
  let a = seed;
  const rnd = () => ((a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const out: number[] = [];
  let env = 0;
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.09) env = 0.6 + rnd() * 0.4;
    env *= 0.78;
    out.push(Math.max(0, env * (0.5 + rnd() * 0.6) + (rnd() < 0.14 ? rnd() * 0.25 : 0)));
  }
  return out;
}

/** Dictation capture bar: a scrolling level meter, a recording timer and the Done / Cancel shortcuts. */
export function VoiceCapture({ actions, seconds = 0, autoPlay = true, bars = 85, stepMs = 120, label, labels, className, style, ...rest }: VoiceCaptureProps) {
  const text = { ...defaultVoiceCaptureLabels, ...labels };
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(450);
  const live = autoPlay && !reduced;
  const stream = useMemo(() => makeAmps(bars + 4000, 7), [bars]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTick((t) => t + 1), stepMs);
    return () => clearInterval(id);
  }, [live, stepMs]);
  const t = live ? seconds + Math.floor((tick * stepMs) / 1000) : seconds;
  const offset = live ? tick % 4000 : 0;
  const visible = stream.slice(offset, offset + bars);
  return (
    <div {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} {...rest} ref={fit.ref} className={cn("relative w-[28.125rem]", className)} style={{ maskImage: "linear-gradient(90deg,#000 80%,transparent)", WebkitMaskImage: "linear-gradient(90deg,#000 80%,transparent)", ...style, ...fit.style }}>
      <SoftGlow className="top-[78%] left-[8%] h-12 w-[70%]" colors={["#2a5fa8", "#6a3a98"]} opacity={0.3} />
      <div className="relative rounded-[1.125rem] bg-[#161618] p-1 shadow-[0_0_0_1px_rgb(255_255_255/0.05),0_20px_40px_-12px_rgb(0_0_0/0.6)]">
        <div role="img" aria-label={text.audioLevel} className="flex h-[6rem] items-center gap-[0.1875rem] rounded-[0.875rem] bg-[#1d1d20] px-[1.375rem]">
          {visible.map((a, i) => {
            const h = 2 + a * 36;
            const fade = i > bars * 0.72 ? Math.max(0.15, 1 - (i - bars * 0.72) / (bars * 0.3)) : 1;
            return <span key={i} className="w-[0.125rem] shrink-0 rounded-full bg-[#e8e8ea]" style={{ height: h, opacity: (a < 0.05 ? 0.55 : 0.95) * fade }} />;
          })}
        </div>
        <div className="flex h-[2.75rem] items-center px-3 text-[0.9375rem]">
          <span className="flex items-center gap-2 text-fg">
            <span className="size-[0.4375rem] rounded-full bg-[#e5484d] motion-safe:animate-pulse" aria-hidden />
            <span className="tabular-nums" aria-label={text.elapsedTime}>{fmt(t)}</span>
          </span>
          <span className="mx-4 h-4 w-px bg-line" aria-hidden />
          {actions.map((a, i) => (
            <span key={a.label} className={cn("flex items-center gap-2", i === 0 ? "mr-[0.9375rem] text-fg" : "text-muted")}>
              {a.label}
              {a.keys.map((k) => (
                <Kbd key={k} size="sm" className="mr-0 bg-[#2a2a2d] px-[0.3125rem] text-muted [&:not(:last-child)]:mr-[-0.1875rem]">{k}</Kbd>
              ))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
