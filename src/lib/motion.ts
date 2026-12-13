/**
 * Motion scale for `motion/react` code, the same values as the CSS tokens in `theme.css`.
 * Durations are in seconds (what `motion/react` takes); the comment gives the CSS value.
 */
export const EASE = {
  /** `ease`: hover and state changes. */
  std: [0.25, 0.1, 0.25, 1],
  /** `--ease-out-quint`: entrances, menus, popovers, toasts, pops. */
  quint: [0.22, 1, 0.36, 1],
  /** `--ease-grow`: anything that grows or draws itself (bars, strokes, panels, graph nodes). */
  grow: [0.32, 0.72, 0.24, 1],
  /** `--ease-spring`: a small overshoot. */
  spring: [0.34, 1.36, 0.64, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export const DUR = {
  /** 140ms: hover, colour, shadow, opacity of row tools. */
  hover: 0.14,
  /** 200ms: press and pop. */
  pop: 0.2,
  /** 260ms: entrance of a card, row or menu. */
  enter: 0.26,
  /** 420ms: bars, panels and nodes growing. */
  grow: 0.42,
  /** 700ms: strokes and edges drawing. */
  draw: 0.7,
} as const;
