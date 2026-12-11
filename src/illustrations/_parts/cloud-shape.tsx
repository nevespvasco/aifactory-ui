import { motion, useReducedMotion } from "motion/react";
import { RimGlowShape } from "./rim-glow";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

/** Outline of the cloud mascot, centred on (0,0), traced from the recordings (about 255 x 222 px). */
export const cloudPath =
  "M121.0 0.0 C119.8 4.2 117.9 8.3 115.9 12.2 C113.8 16.0 111.2 19.7 108.6 23.1 C106.0 26.5 101.8 29.1 100.3 32.6 C98.8 36.1 99.7 40.2 99.6 44.3 C99.5 48.5 100.1 53.2 99.6 57.5 C99.1 61.8 98.2 66.3 96.7 70.2 C95.1 74.2 92.8 77.9 90.3 81.3 C87.8 84.7 84.9 88.0 81.6 90.7 C78.3 93.3 74.5 95.4 70.5 97.1 C66.6 98.7 62.3 99.9 58.0 100.5 C53.7 101.0 49.2 101.2 44.7 100.5 C40.3 99.8 35.4 97.6 31.2 96.1 C27.0 94.5 22.9 91.1 19.3 91.0 C15.8 90.8 13.2 93.2 10.0 95.0 C6.8 96.7 3.5 99.8 0.0 101.5 C-3.5 103.2 -7.3 104.5 -11.1 105.4 C-14.9 106.4 -18.9 107.0 -22.8 107.1 C-26.7 107.2 -30.6 106.8 -34.5 106.0 C-38.3 105.3 -42.2 104.3 -45.8 102.8 C-49.3 101.3 -52.9 99.4 -56.0 97.0 C-59.1 94.6 -61.8 91.6 -64.4 88.6 C-66.9 85.6 -69.3 82.5 -71.3 79.1 C-73.2 75.8 -74.2 71.7 -76.2 68.6 C-78.1 65.4 -79.4 62.3 -82.9 60.2 C-86.5 58.2 -93.0 58.2 -97.4 56.2 C-101.9 54.3 -105.9 51.7 -109.6 48.8 C-113.4 45.9 -117.0 42.6 -119.8 38.9 C-122.7 35.3 -124.9 31.1 -126.7 26.9 C-128.4 22.7 -129.6 18.2 -130.3 13.7 C-130.9 9.2 -130.9 4.5 -130.5 0.0 C-130.1 -4.5 -129.3 -9.1 -127.8 -13.4 C-126.3 -17.7 -124.1 -22.0 -121.3 -25.8 C-118.5 -29.5 -114.6 -33.0 -110.8 -36.0 C-107.0 -39.0 -103.1 -41.8 -98.7 -43.9 C-94.3 -46.1 -87.9 -46.7 -84.4 -48.7 C-80.9 -50.8 -79.2 -53.3 -77.7 -56.4 C-76.1 -59.6 -76.2 -63.9 -75.1 -67.6 C-73.9 -71.2 -72.4 -75.0 -70.6 -78.4 C-68.8 -81.8 -66.5 -85.1 -64.1 -88.2 C-61.6 -91.3 -58.9 -94.3 -56.0 -97.0 C-53.1 -99.7 -50.0 -102.5 -46.6 -104.6 C-43.2 -106.7 -39.4 -108.4 -35.7 -109.8 C-31.9 -111.3 -28.1 -112.7 -24.1 -113.5 C-20.2 -114.2 -16.0 -114.4 -12.0 -114.4 C-8.0 -114.4 -3.9 -114.2 -0.0 -113.5 C3.9 -112.8 7.9 -111.9 11.6 -110.4 C15.3 -108.9 18.9 -106.7 22.2 -104.7 C25.6 -102.6 28.9 -100.5 31.8 -98.0 C34.8 -95.4 37.3 -92.2 39.9 -89.5 C42.4 -86.8 44.2 -83.5 47.3 -81.8 C50.3 -80.2 53.9 -80.1 57.9 -79.7 C61.9 -79.2 66.9 -79.8 71.3 -79.1 C75.6 -78.5 79.9 -77.2 84.0 -75.6 C88.1 -74.0 92.2 -72.0 95.9 -69.7 C99.6 -67.3 103.0 -64.4 106.1 -61.2 C109.1 -58.1 111.9 -54.6 114.2 -50.8 C116.5 -47.1 118.4 -43.1 119.8 -38.9 C121.3 -34.8 122.2 -30.4 122.8 -26.1 C123.3 -21.8 123.6 -17.3 123.3 -13.0 C123.0 -8.6 122.2 -4.2 121.0 0.0Z";

export interface CloudEyeTrack {
  /** Horizontal offsets of the eyes in px (negative looks left). */
  x: number[];
  /** Eye height scale per keyframe (1 = open, 0.1 = blink). Same length as `x`. */
  open?: number[];
  /** Normalised keyframe times 0..1. Same length as `x`. */
  times: number[];
  /** Seconds for one loop. */
  duration: number;
}

export interface CloudMascotProps {
  /** Fill of the outer rim. */
  rim?: string;
  /** Colour of the soft core inside the rim. */
  core: string;
  /** Soft halo colour around the cloud. */
  halo?: string;
  /** Eye fill (a colour or CSS gradient). */
  eye: string;
  /** Eye pill box-shadow. */
  eyeShadow?: string;
  /** Optional gloss blob painted at the top left of the body. */
  gloss?: string;
  /** Seconds of one float cycle. Set 0 to keep it still. */
  floatDuration?: number;
  /** Float amplitude in px. */
  floatAmplitude?: number;
  /** Eye look / blink loop. */
  eyes?: CloudEyeTrack;
  /** Colour of the ground shadow. */
  shadow?: string;
  className?: string;
}

/** A floating cloud with two pill eyes. The scene background comes from the parent. */
export function CloudMascot({
  rim = "#ffffff",
  core,
  halo = "rgba(255,255,255,0.75)",
  eye,
  eyeShadow,
  gloss,
  floatDuration = 6,
  floatAmplitude = 9,
  eyes,
  shadow = "rgba(10,60,140,0.28)",
  className,
}: CloudMascotProps) {
  const reduced = useReducedMotion();
  const loop = !reduced && floatDuration > 0;
  const gaze = !reduced && eyes ? eyes : undefined;
  return (
    <div className={cn("relative h-[16.25rem] w-[18.75rem]", className)} aria-hidden>
      <motion.div
        className="absolute left-1/2 top-[13.6875rem] h-[1.625rem] w-[10rem] -translate-x-1/2 rounded-full blur-[0.4375rem]"
        style={{ background: shadow }}
        animate={loop ? { scaleX: [1, 0.9, 1, 1.08, 1], opacity: [1, 0.8, 1, 1.15, 1] } : undefined}
        transition={{ duration: floatDuration, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute left-0 top-0 size-full"
        animate={loop ? { y: [0, floatAmplitude, 0, -floatAmplitude, 0] } : undefined}
        transition={{ duration: floatDuration, repeat: Infinity, ease: "easeInOut" }}
      >
        <motion.div
          className="absolute size-full"
          animate={gaze ? { x: gaze.x.map((v) => v * 0.25) } : undefined}
          transition={gaze ? { duration: gaze.duration, repeat: Infinity, times: gaze.times, ease: "easeInOut" } : undefined}
        >
          <svg viewBox="-150 -100 300 260" className="absolute size-full overflow-visible" style={{ filter: `drop-shadow(0 0 7px ${halo})` }}>
            <RimGlowShape d={cloudPath} rim={rim} core={core} inset={11} blur={9}>
              {gloss && <ellipse cx="-34" cy="-72" rx="40" ry="17" fill={gloss} style={{ filter: "blur(7px)" }} />}
            </RimGlowShape>
          </svg>
        </motion.div>
        <motion.div
          className="absolute left-1/2 top-[4.6875rem] flex -translate-x-1/2 gap-[1.375rem]"
          animate={gaze ? { x: gaze.x } : undefined}
          transition={gaze ? { duration: gaze.duration, repeat: Infinity, times: gaze.times, ease: "easeInOut" } : undefined}
        >
          {[0, 1].map((i) => (
            <motion.span
              key={i}
              className="block h-[3.0625rem] w-[1.6875rem] rounded-full"
              style={{ background: eye, boxShadow: eyeShadow }}
              animate={gaze?.open ? { scaleY: gaze.open } : undefined}
              transition={gaze?.open ? { duration: gaze.duration, repeat: Infinity, times: gaze.times, ease: "easeInOut" } : undefined}
            />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
}

export interface CloudSceneProps extends CloudMascotProps {
  /** CSS background of the scene (gradients allowed). */
  background: string;
  /** Soft light spot layered over the background. */
  spot?: string;
}

/** Full-bleed scene (894 x 520 by default) with a centred {@link CloudMascot}. */
export function CloudScene({ background, spot, className, ...mascot }: CloudSceneProps) {
  const fit = useFitScale<HTMLDivElement>(894);
  return (
    <div ref={fit.ref} className={cn("relative h-[32.5rem] w-[55.875rem] overflow-hidden rounded-[1.125rem]", className)} style={{ background, ...fit.style }}>
      {spot && <div aria-hidden className="absolute inset-0" style={{ background: spot }} />}
      <CloudMascot className="absolute left-1/2 top-[10.3125rem] -ml-[9.375rem]" {...mascot} />
    </div>
  );
}
