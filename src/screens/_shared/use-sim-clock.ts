import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Simulated clock for self-playing screens. Returns `start + elapsedRealSeconds * speed`, capped at `end`.
 * When `autoPlay` is false (or reduced motion is on) it returns `start` and does not tick.
 * While `paused` is true the clock holds its value and carries on from it when resumed.
 */
export function useSimClock(autoPlay: boolean, start: number, speed = 1, end = Infinity, stepMs = 80, paused = false) {
  const reduced = useReducedMotion();
  const [t, setT] = useState(start);
  /** Real seconds played so far; survives a pause. */
  const played = useRef(0);
  useEffect(() => {
    played.current = 0;
    setT(start);
  }, [autoPlay, reduced, start, speed, end]);
  useEffect(() => {
    if (!autoPlay || reduced || paused) return;
    const began = performance.now() - played.current * 1000;
    const id = setInterval(() => {
      played.current = (performance.now() - began) / 1000;
      setT(Math.min(start + played.current * speed, end));
    }, stepMs);
    return () => clearInterval(id);
  }, [autoPlay, reduced, start, speed, end, stepMs, paused]);
  return t;
}
