import { AnimatedGradient, type AnimatedGradientProps } from "@/motion/animated-gradient";

/** Colour ramp for ApricotGradient, darkest first. */
export const apricotColors = ["#111113", "#4a2418", "#8b4c2e", "#e28d58"];

/** Accent hue that appears in patches along the ribbons. */
export const apricotAccent = "#8c2f62";

export type ApricotGradientProps = Omit<AnimatedGradientProps, "colors"> & {
  /** Override the preset colour ramp (darkest first). */
  colors?: string[];
};

/** Slow flowing apricot gradient. Preset of `AnimatedGradient`; fills its parent, so give it a size. */
export function ApricotGradient({ colors = apricotColors, accent = apricotAccent, topFade = 0.6, seed = 0, ...props }: ApricotGradientProps) {
  return <AnimatedGradient colors={colors} accent={accent} topFade={topFade} seed={seed} {...props} />;
}
