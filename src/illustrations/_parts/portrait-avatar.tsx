import { cn } from "@/lib/cn";

export type PortraitTone = "rose" | "sand" | "slate" | "dusk" | "olive" | "ember";

const tones: Record<PortraitTone, { bg: [string, string]; skin: string; hair: string; shirt: string }> = {
  rose: { bg: ["#cfc6c0", "#8f857f"], skin: "#e7b7a0", hair: "#5a2e22", shirt: "#a3202e" },
  sand: { bg: ["#a8b4bf", "#6b7886"], skin: "#d9a98b", hair: "#2a2220", shirt: "#d8dde3" },
  slate: { bg: ["#a7a1f0", "#6c6ad2"], skin: "#d8a98f", hair: "#2a2a3a", shirt: "#1d3a78" },
  dusk: { bg: ["#c9d2da", "#8da0b0"], skin: "#e2b49a", hair: "#a2512f", shirt: "#1d2336" },
  olive: { bg: ["#b8b8b8", "#7a7a7a"], skin: "#e0b8a2", hair: "#c8c8c8", shirt: "#3b4a35" },
  ember: { bg: ["#5a5e66", "#2f3238"], skin: "#8a5a40", hair: "#1c1514", shirt: "#e8e8ea" },
};

export interface PortraitAvatarProps {
  /** Colour set of the placeholder portrait. */
  tone?: PortraitTone;
  /** Diameter in px (without the ring). */
  size?: number;
  /** Accessible name. */
  label?: string;
  /** Shows the green presence dot at the bottom right. */
  online?: boolean;
  className?: string;
}

/** Neutral stand-in for a profile photo: a tinted backdrop with a drawn head and shoulders, ringed like the recordings. */
export function PortraitAvatar({ tone = "rose", size = 64, label, online, className }: PortraitAvatarProps) {
  const t = tones[tone];
  const id = `pa-${tone}`;
  return (
    <span
      role="img"
      aria-label={label ?? "Avatar"}
      className={cn("relative inline-flex shrink-0 rounded-full bg-[#1c1c1f] p-[0.15625rem] shadow-[0_2px_8px_rgb(0_0_0/0.45)] ring-1 ring-white/10", className)}
      style={{ width: size + 5, height: size + 5 }}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} className="rounded-full" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={t.bg[0]} />
            <stop offset="1" stopColor={t.bg[1]} />
          </linearGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${id})`} />
        <path d="M6 66c1-14 11-20 26-20s25 6 26 20z" fill={t.shirt} />
        <path d="M27 40h10v8c-2 2-8 2-10 0z" fill={t.skin} />
        <ellipse cx="32" cy="28" rx="11" ry="13" fill={t.skin} />
        <path d="M20.500 27c-1-10 5-15 12-15 8 0 13 5 11.500 15-1-5-3-8-6-9-4 2-10 2-13 0-2 2-4 5-4.500 9z" fill={t.hair} />
      </svg>
      {online ? (
        <span className="absolute -right-[0.1875rem] -bottom-[0.1875rem] grid size-[1.125rem] place-items-center rounded-full bg-[#1c2a21] shadow-[0_0_0_1.5px_#1f2023]">
          <span className="size-2 rounded-full bg-[#2fcf6a]" />
        </span>
      ) : null}
    </span>
  );
}
