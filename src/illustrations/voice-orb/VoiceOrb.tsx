// Reuses: radix-ui ToggleGroup (same pattern as @/components/segmented-control, sized to this recording).
import { useEffect, useId, useRef, type HTMLAttributes } from "react";
import { ToggleGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type VoiceOrbState = "idle" | "listening" | "thinking" | "speaking";

export interface VoiceOrbProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Controlled state. Omit to let a click or `autoPlay` drive it. */
  state?: VoiceOrbState;
  /** Initial state when uncontrolled (defaults to the first of `states`). */
  defaultState?: VoiceOrbState;
  /** Called when a segment is chosen or `autoPlay` moves to the next state. */
  onStateChange?: (state: VoiceOrbState) => void;
  /** Accessible name of the segment control. */
  groupLabel?: string;
  /** Cycle the states on a timer while uncontrolled. */
  autoPlay?: boolean;
  /** Order of the cycle. */
  states?: VoiceOrbState[];
  /** Milliseconds per state while cycling. */
  stepMs?: number;
  /** Per-state override of `stepMs` (the recording rests longer on idle and listening). */
  holdMs?: Partial<Record<VoiceOrbState, number>>;
  /** Caption under the orb for each state. */
  captions: Record<VoiceOrbState, string>;
  /** Segment labels for each state. */
  labels: Record<VoiceOrbState, string>;
  /** Orb diameter in px. */
  size?: number;
  /** Highlight colour of the active dots. */
  accent?: string;
}

const N = 340;
const pts = Array.from({ length: N }, (_, i) => {
  const y = 1 - (i / (N - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  const th = i * Math.PI * (3 - Math.sqrt(5));
  return { x: Math.cos(th) * r, y, z: Math.sin(th) * r, k: (i * 37) % 11 };
});
const targets: Record<VoiceOrbState, { blue: number; flat: number; wave: number; spin: number }> = {
  idle: { blue: 0, flat: 0, wave: 0, spin: 0.25 },
  listening: { blue: 1, flat: 0, wave: 0.5, spin: 0.35 },
  thinking: { blue: 0.3, flat: 1, wave: 0.2, spin: 1.1 },
  speaking: { blue: 0.8, flat: 0, wave: 1, spin: 0.5 },
};
const defaultHold: Partial<Record<VoiceOrbState, number>> = { idle: 2000, listening: 3000 };
const order: VoiceOrbState[] = ["idle", "listening", "thinking", "speaking"];

/** Dot-matrix sphere that reshapes with the voice state (rest, listening glow, thinking ring, speaking ripple). */
export function VoiceOrb({
  state,
  defaultState,
  onStateChange,
  groupLabel = "Voice state",
  autoPlay = true,
  states = order,
  stepMs = 2400,
  holdMs = defaultHold,
  captions,
  labels,
  size = 156,
  accent = "#6896ff",
  className,
  ...rest
}: VoiceOrbProps) {
  const reduced = useReducedMotion();
  const [current, setCurrent] = useControllableState<VoiceOrbState>({ value: state, defaultValue: defaultState ?? states[0] ?? "idle", onChange: onStateChange });
  const cur = useRef(current);
  cur.current = current;
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (state !== undefined || !autoPlay || reduced) return;
    let i = 0;
    let id = 0;
    const next = () => {
      id = window.setTimeout(() => {
        i = (i + 1) % states.length;
        setCurrent(states[i]);
        next();
      }, holdMs[states[i]] ?? stepMs);
    };
    next();
    return () => clearTimeout(id);
  }, [state, autoPlay, reduced, states, stepMs, holdMs, setCurrent]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = size * dpr;
    el.height = size * dpr;
    ctx.scale(dpr, dpr);
    const m = { blue: 0, flat: 0, wave: 0, spin: 0.25 };
    let ang = 0;
    let last = performance.now();
    let raf = 0;
    const R = size * 0.482;
    const [ar, ag, ab] = [1, 3, 5].map((k) => parseInt(accent.slice(k, k + 2), 16));
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const tg = targets[cur.current];
      const e = reduced ? 1 : 1 - Math.exp(-dt * 4);
      (Object.keys(tg) as (keyof typeof tg)[]).forEach((k) => (m[k] += (tg[k] - m[k]) * e));
      ang += dt * m.spin;
      const t = now / 1000;
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const tilt = 0.35 + m.flat * 0.55;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const list = pts.map((p) => {
        const lat = Math.asin(p.y);
        const lon = Math.atan2(p.z, p.x);
        let rr = 1 + m.wave * 0.07 * Math.sin(lat * 6 - t * 4 + lon * 2);
        rr += m.flat * 0.05 * Math.sin(lon * 5 + t * 3);
        let y = p.y * (1 - m.flat * 0.7);
        const x0 = p.x * rr;
        const z0 = p.z * rr;
        y = y * rr;
        if (m.flat > 0.01) {
          // Thinking: the sphere opens into a ring. Every dot slides along its meridian to a belt whose
          // outer rim sits at the equator and whose inner rim is reached by the polar dots.
          const hr = Math.hypot(x0, z0) || 1;
          const target = (1.04 - 0.1 * Math.abs(p.y)) * rr;
          const s = (hr + (target - hr) * m.flat) / hr;
          const dirX = hr > 1e-3 ? x0 : Math.cos(lon) * 1e-3;
          const dirZ = hr > 1e-3 ? z0 : Math.sin(lon) * 1e-3;
          return rot(dirX * s, y, dirZ * s, ca, sa, ct, st, p.k);
        }
        return rot(x0, y, z0, ca, sa, ct, st, p.k);
      });
      list.sort((a, b) => a.z - b.z);
      if (m.blue > 0.02) {
        const halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.25);
        halo.addColorStop(0, `rgba(${ar},${ag},${ab},${0.1 * m.blue})`);
        halo.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, size, size);
      }
      for (const p of list) {
        const depth = (p.z + 1) / 2;
        const glow = m.blue * Math.min(1, Math.max(0, (Math.sin(p.x * 2.4 - p.y * 1.7 + t * 1.6 + p.k * 0.15) * 0.5 + 0.5 - 0.42) * 2.6));
        // Front-facing dots are uniform and bright; the far hemisphere shows as tiny dim specks between them.
        const front = Math.min(1, Math.max(0, (depth - 0.45) / 0.3));
        // The limb (dots seen edge-on) is brighter and a little bigger than the far side, so the rim reads as a ring.
        const limb = Math.max(0, 1 - Math.abs(p.z) / 0.45);
        // Measured on the recording: dots shrink from ~1.9 px at the centre to ~1.5 px at the limb and ~0.75 px on the far side.
        const base = p.z < 0 ? 0.75 : p.z < 0.44 ? 0.75 + (p.z / 0.44) * 0.76 : 1.51 + (p.z - 0.44) * 0.71;
        const rad = (base + limb * 0.5 + p.k * 0.01) * (1 + glow * 0.42) * (size / 152);
        const a0 = Math.min(0.95, 0.4 + front * 0.5 + limb * 0.3);
        const a = a0 + (0.97 - a0) * glow * 0.85;
        // Colour saturates faster than size so the lit dots read as the accent, not as a tint.
        const cg = Math.min(1, glow * 1.7);
        const rC = Math.round(215 + (ar - 215) * cg);
        const gC = Math.round(215 + (ag - 215) * cg);
        const bC = Math.round(220 + (ab - 220) * cg);
        ctx.fillStyle = `rgba(${rC},${gC},${bC},${a})`;
        ctx.beginPath();
        ctx.arc(cx + p.x * R, cy + p.y * R, rad, 0, 6.2832);
        ctx.fill();
      }
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size, accent, reduced, reduced ? current : ""]);

  const uid = useId();
  return (
    <div {...rest} className={cn("flex flex-col items-center", className)}>
      <canvas ref={canvas} role="img" aria-label={captions[current]} style={{ width: size, height: size }} />
      <p aria-live="polite" className={cn("mt-[2.25rem] h-4 text-[0.8125rem] leading-4 transition-colors", current === "idle" || current === "thinking" ? "text-muted" : "text-fg")}>
        {captions[current]}
      </p>
      <ToggleGroup.Root
        type="single"
        aria-label={groupLabel}
        value={current}
        onValueChange={(v) => v && setCurrent(v as VoiceOrbState)}
        className="mt-[1.4375rem] flex h-[2.25rem] items-center rounded-full bg-[#27272a] p-[0.1875rem]"
      >
        {order.map((s) => (
          <ToggleGroup.Item
            key={s}
            value={s}
            className={cn(
              "relative h-[1.875rem] rounded-full px-[0.8125rem] text-[0.8375rem] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#7a8cff]/60",
              s === current ? "text-fg" : "text-muted hover:text-fg-soft",
            )}
          >
            {s === current && (
              <motion.span layoutId={`${uid}-seg`} aria-hidden className="absolute inset-0 rounded-full bg-[#141416]" transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 40 }} />
            )}
            <span className="relative">{labels[s]}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  );
}

function rot(x: number, y: number, z: number, ca: number, sa: number, ct: number, st: number, k: number) {
  const x1 = x * ca + z * sa;
  const z1 = -x * sa + z * ca;
  const y2 = y * ct - z1 * st;
  const z2 = y * st + z1 * ct;
  return { x: x1, y: y2, z: z2, k };
}
