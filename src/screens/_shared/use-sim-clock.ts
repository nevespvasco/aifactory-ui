import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Simulated clock for self-playing screens. Returns `start + elapsedRealSeconds * speed`, capped at `end`.
 * When `autoPlay` is false (or reduced motion is on) it returns `start` and does not tick.
 */
export function useSimClock(autoPlay: boolean, start: number, speed = 1, end = Infinity, stepMs = 80) {
  const reduced = useReducedMotion();
  const [t, setT] = useState(start);
  useEffect(() => {
    setT(start);
    if (!autoPlay || reduced) return;
    const began = performance.now();
    const id = setInterval(() => setT(Math.min(start + ((performance.now() - began) / 1000) * speed, end)), stepMs);
    return () => clearInterval(id);
  }, [autoPlay, reduced, start, speed, end, stepMs]);
  return t;
}
