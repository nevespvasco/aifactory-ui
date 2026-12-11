import { useCallback, useRef, useState } from "react";

export interface UseControllableStateOptions<T> {
  /** Controlled value. `undefined` means "uncontrolled"; `null` is a real value. */
  value?: T;
  /** Initial value when uncontrolled. */
  defaultValue: T;
  /** Called with the next value whenever it changes, controlled or not. */
  onChange?: (value: T) => void;
}

/**
 * The kit's one implementation of the `x` / `defaultX` / `onXChange` triplet.
 *
 * - Controlled when `value !== undefined` (so `null` and `false` still count as controlled).
 * - The setter is stable, accepts an updater function, only writes internal state when uncontrolled,
 *   and calls `onChange` only when the value actually changes.
 * - A functional update always sees the latest value, even several updates in one event.
 */
export function useControllableState<T>({ value, defaultValue, onChange }: UseControllableStateOptions<T>) {
  const [inner, setInner] = useState<T>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? (value as T) : inner;

  const latest = useRef(current);
  latest.current = current;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const controlledRef = useRef(controlled);
  controlledRef.current = controlled;

  const set = useCallback((next: T | ((prev: T) => T)) => {
    const resolved = typeof next === "function" ? (next as (prev: T) => T)(latest.current) : next;
    if (Object.is(resolved, latest.current)) return;
    latest.current = resolved;
    if (!controlledRef.current) setInner(resolved);
    onChangeRef.current?.(resolved);
  }, []);

  return [current, set] as const;
}
