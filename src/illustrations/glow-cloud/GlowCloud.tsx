import { CloudScene, type CloudSceneProps } from "../_parts/cloud-shape";

export type GlowCloudProps = Partial<CloudSceneProps>;

/** Blinks around 1.5s, then looks left for a couple of seconds. */
const lookLeft = {
  x: [0, 0, 0, -17, -17, 0, 0],
  open: [1, 1, 0.12, 1, 1, 1, 1],
  times: [0, 0.2, 0.27, 0.4, 0.74, 0.8, 1],
  duration: 6.2,
};

/** Glossy coral cloud mascot with a white rim on a red-to-orange gradient. */
export function GlowCloud({ eyes = lookLeft, ...props }: GlowCloudProps) {
  return (
    <CloudScene
      background="linear-gradient(180deg,#c02823 0%,#d8532a 50%,#ec6f1f 100%)"
      spot="radial-gradient(ellipse 30% 46% at 66% 38%, rgba(255,190,150,0.35), transparent 70%)"
      core="#f95f3b"
      halo="rgba(255,236,224,0.8)"
      gloss="rgba(255,225,205,0.75)"
      eye="linear-gradient(180deg,#fff,#fbe3d6)"
      eyeShadow="inset 0 2px 3px rgba(255,255,255,0.9), 0 0 0 1px rgba(255,255,255,0.35)"
      shadow="rgba(140,40,10,0.28)"
      eyes={eyes}
      {...props}
    />
  );
}
