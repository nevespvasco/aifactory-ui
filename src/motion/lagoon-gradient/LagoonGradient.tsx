import { AnimatedGradient, type AnimatedGradientProps } from "@/motion/animated-gradient";

/** Colour ramp for LagoonGradient, darkest first. */
export const lagoonColors = ["#111113", "#183a3c", "#2b6966", "#3d9a94"];

/** Accent hue that appears in patches along the ribbons. */
export const lagoonAccent = "#21447a";

export type LagoonGradientProps = Omit<AnimatedGradientProps, "colors"> & {
  /** Override the preset colour ramp (darkest first). */
  colors?: string[];
};

/** Slow flowing lagoon gradient. Preset of `AnimatedGradient`; fills its parent, so give it a size. */
export function LagoonGradient({ colors = lagoonColors, accent = lagoonAccent, topFade = 0.3, seed = 11, ...props }: LagoonGradientProps) {
  return <AnimatedGradient colors={colors} accent={accent} topFade={topFade} seed={seed} {...props} />;
}
