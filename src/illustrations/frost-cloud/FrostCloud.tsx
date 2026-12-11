import { CloudScene, type CloudSceneProps } from "../_parts/cloud-shape";

export type FrostCloudProps = Partial<CloudSceneProps>;

/** Looks right (towards the end of the loop) after drifting up and down. */
const lookRight = { x: [0, 0, 0, 16, 16, 16, 0], times: [0, 0.3, 0.44, 0.5, 0.78, 0.9, 1], duration: 9 };

/**
 * Frosted white cloud mascot on a blue sky. Floats gently and glances sideways.
 * Shared drawing lives in `_parts/cloud-shape`.
 */
export function FrostCloud({ eyes = lookRight, ...props }: FrostCloudProps) {
  return (
    <CloudScene
      background="linear-gradient(180deg,#165ac7 0%,#2b86dd 55%,#29a3e6 100%)"
      spot="radial-gradient(ellipse 34% 46% at 66% 38%, rgba(120,190,255,0.35), transparent 70%)"
      core="#9fd0f3"
      eye="linear-gradient(180deg,#3fb0f2,#7ccdfb)"
      eyeShadow="inset 0 2px 3px rgba(20,110,200,0.55), inset 0 -2px 3px rgba(255,255,255,0.45)"
      eyes={eyes}
      {...props}
    />
  );
}
