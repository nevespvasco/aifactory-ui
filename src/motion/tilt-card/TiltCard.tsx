import { useRef, type HTMLAttributes, type PointerEvent, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/cn";

export interface TiltCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Card content. Style the card itself (background, radius, size) with `className`. */
  children: ReactNode;
  /** Maximum rotation in degrees at the card edge. */
  maxTilt?: number;
  /** Perspective distance in px. */
  perspective?: number;
  /** Scale while the pointer is over the card. */
  scale?: number;
  /** Adds a soft highlight that follows the pointer. */
  glare?: boolean;
  /** Turns tilting off. */
  disabled?: boolean;
}

const spring = { stiffness: 220, damping: 20, mass: 0.6 };

/** Wraps content in a card that leans towards the pointer in 3D. Static under reduced motion. */
export function TiltCard({
  children,
  maxTilt = 10,
  perspective = 900,
  scale = 1.02,
  glare = true,
  disabled,
  className,
  style,
  onPointerMove,
  onPointerLeave,
  ...props
}: TiltCardProps) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const hover = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, [0, 1], [-maxTilt, maxTilt]), spring);
  const rotateX = useSpring(useTransform(py, [0, 1], [maxTilt, -maxTilt]), spring);
  const s = useSpring(useTransform(hover, [0, 1], [1, scale]), spring);
  const glareOpacity = useSpring(useTransform(hover, [0, 1], [0, 1]), spring);
  const glareBg = useTransform(
    [px, py],
    ([x, y]: number[]) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgb(255 255 255 / 0.22), transparent 55%)`,
  );
  const off = disabled || reduced;

  const move = (e: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    const r = ref.current?.getBoundingClientRect();
    if (!r || off) return;
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
    hover.set(1);
  };
  const leave = (e: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(e);
    px.set(0.5);
    py.set(0.5);
    hover.set(0);
  };

  return (
    <div style={{ perspective }} className="inline-block">
      <motion.div
        ref={ref}
        onPointerMove={move}
        onPointerLeave={leave}
        className={cn("relative overflow-hidden will-change-transform", className)}
        style={{ rotateX: off ? 0 : rotateX, rotateY: off ? 0 : rotateY, scale: off ? 1 : s, transformStyle: "preserve-3d", ...style }}
        {...(props as object)}
      >
        {children}
        {glare && !off && (
          <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: glareBg, opacity: glareOpacity }} />
        )}
      </motion.div>
    </div>
  );
}
