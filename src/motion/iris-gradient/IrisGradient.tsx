import { AnimatedGradient, type AnimatedGradientProps } from "@/motion/animated-gradient";

/** Colour ramp for IrisGradient, darkest first. */
export const irisColors = ["#111113", "#241d4a", "#4b4279", "#7d6dcb"];

/** Accent hue that appears in patches along the ribbons. */
export const irisAccent = "#8a2f66";

export type IrisGradientProps = Omit<AnimatedGradientProps, "colors"> & {
  /** Override the preset colour ramp (darkest first). */
  colors?: string[];
};

/** Slow flowing iris gradient. Preset of `AnimatedGradient`; fills its parent, so give it a size. */
export function IrisGradient({ colors = irisColors, accent = irisAccent, topFade = 0.6, seed = 6, ...props }: IrisGradientProps) {
  return <AnimatedGradient colors={colors} accent={accent} topFade={topFade} seed={seed} {...props} />;
}
