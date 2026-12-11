import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { Avatar as AvatarPrimitive } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type AvatarSize = "xs" | "sm" | "md" | "lg";
export type AvatarKind = "person" | "agent" | "workspace";
export type AvatarStatus = "online" | "away" | "busy" | "offline";
export type AvatarTone = "brown" | "navy" | "teal" | "purple" | "green" | "neutral";

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Full name; used for the initials fallback, the accessible label and the automatic tone. */
  name: string;
  /** Image URL. Falls back to initials while loading or on error. */
  src?: string;
  /** `person` is round, `workspace` a rounded square, `agent` a bordered tile with a dot-matrix glyph. */
  kind?: AvatarKind;
  /** Diameter: xs 20px, sm 24px, md 32px, lg 40px. */
  size?: AvatarSize;
  /** Presence dot at the bottom right. */
  status?: AvatarStatus;
  /** Fallback colour. Defaults to a stable tone derived from `name`. */
  tone?: AvatarTone;
  /** Overrides the computed initials. */
  initials?: string;
  /** Custom glyph instead of initials (e.g. a brand mark). */
  icon?: ReactNode;
  /** Agent only: animates the dot-matrix glyph while the agent is working. */
  active?: boolean;
  /** Draws a ring in the surface colour; used when avatars overlap. */
  ring?: boolean;
}

const sizes: Record<AvatarSize, { box: string; text: string; dot: string; radius: string; glyph: number }> = {
  xs: { box: "size-5", text: "text-[0.5rem]", dot: "size-[0.4375rem]", radius: "rounded-[0.3125rem]", glyph: 2 },
  sm: { box: "size-6", text: "text-[0.5625rem]", dot: "size-2", radius: "rounded-[0.375rem]", glyph: 3 },
  md: { box: "size-8", text: "text-[0.75rem]", dot: "size-[0.625rem]", radius: "rounded-md", glyph: 4 },
  lg: { box: "size-10", text: "text-[0.8125rem]", dot: "size-3", radius: "rounded-lg", glyph: 5 },
};

const tones: Record<AvatarTone, string> = {
  brown: "bg-[#503a2e] text-[#efcebb]",
  navy: "bg-[#2b3a4d] text-[#b2cced]",
  teal: "bg-[#2b4f4b] text-[#acebf4]",
  purple: "bg-[#3a2f52] text-[#d3c0f5]",
  green: "bg-[#27452f] text-[#b5e6c3]",
  neutral: "bg-[#2f2f31] text-[#a5a5a9]",
};
const autoTones: AvatarTone[] = ["brown", "navy", "teal", "purple", "green"];

const statusColors: Record<AvatarStatus, string> = {
  online: "bg-[#79cb9d]",
  away: "bg-[#e9bf53]",
  busy: "bg-[#fd695d]",
  offline: "bg-[#6f6f75]",
};
const statusLabels: Record<AvatarStatus, string> = { online: "online", away: "away", busy: "busy", offline: "offline" };

/** First letters of the first and last word ("Priya Raman" → "PR"); single words give one letter. */
export function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.charAt(0).toUpperCase();
  return (words[0]!.charAt(0) + words[1]!.charAt(0)).toUpperCase();
}

function toneFor(name: string): AvatarTone {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return autoTones[h % autoTones.length]!;
}

/** Static resting pattern of the agent glyph (bottom row lit, like a level meter). */
const REST = [0.12, 0.12, 0.12, 1, 0.12, 0.35, 1, 1, 1];

function AgentGlyph({ cell, active }: { cell: number; active?: boolean }) {
  const reduced = useReducedMotion();
  const gap = Math.max(1, Math.round(cell / 2));
  return (
    <span aria-hidden className="grid grid-cols-3" style={{ gap }}>
      {REST.map((rest, i) => {
        const diag = Math.floor(i / 3) + (i % 3);
        const style = { width: cell, height: cell, borderRadius: Math.max(1, cell / 4) };
        return active && !reduced ? (
          <motion.span
            key={i}
            className="bg-[#4a7fe0]"
            style={style}
            animate={{ opacity: [1, 0.22, 1] }}
            transition={{ duration: 1.1, ease: "easeInOut", repeat: Infinity, delay: diag * 0.11 }}
          />
        ) : (
          <span key={i} className="bg-[#4a7fe0]" style={{ ...style, opacity: active ? 1 : rest }} />
        );
      })}
    </span>
  );
}

/** Person, agent or workspace avatar with image, initials fallback and presence. */
export const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  { name, src, kind = "person", size = "md", status, tone, initials, icon, active, ring, className, ...props },
  ref,
) {
  const s = sizes[size];
  const radius = kind === "person" ? "rounded-full" : s.radius;
  const label = status ? `${name}, ${statusLabels[status]}` : name;
  return (
    <span
      ref={ref}
      role="img"
      aria-label={label}
      data-kind={kind}
      className={cn("relative inline-flex shrink-0 select-none", s.box, className)}
      {...props}
    >
      <AvatarPrimitive.Root
        className={cn(
          "flex size-full items-center justify-center overflow-hidden",
          radius,
          kind === "agent" ? "border border-line bg-[#19191b]" : tones[tone ?? toneFor(name)],
          ring && "shadow-[0_0_0_2px_var(--avatar-ring,var(--color-surface))]",
        )}
      >
        {kind === "agent" ? (
          (icon ?? <AgentGlyph cell={s.glyph} active={active} />)
        ) : (
          <>
            {src && <AvatarPrimitive.Image src={src} alt="" className="size-full object-cover" />}
            <AvatarPrimitive.Fallback
              delayMs={src ? 300 : 0}
              className={cn("flex size-full items-center justify-center font-medium leading-none", s.text)}
            >
              {icon ?? initials ?? getInitials(name)}
            </AvatarPrimitive.Fallback>
          </>
        )}
      </AvatarPrimitive.Root>
      {status && (
        <span
          aria-hidden
          className={cn(
            "absolute bottom-0 right-0 animate-pop-in rounded-full shadow-[0_0_0_2px_var(--avatar-ring,var(--color-surface))]",
            s.dot,
            statusColors[status],
          )}
        />
      )}
    </span>
  );
});

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Avatars to stack, in order. */
  avatars: AvatarProps[];
  /** How many avatars to show before collapsing into a counter. */
  max?: number;
  /** Total member count when it exceeds `avatars.length` (the counter shows `total - shown`). */
  total?: number;
  /** Size of every avatar in the stack. */
  size?: AvatarSize;
  /** Colour of the separating ring; should match the surface behind the group. */
  ringColor?: string;
}

const overlap: Record<AvatarSize, string> = { xs: "-ml-[0.3125rem]", sm: "-ml-[0.375rem]", md: "-ml-2", lg: "-ml-[0.625rem]" };

/** Overlapping stack of avatars with a `+N` overflow counter. */
export function AvatarGroup({ avatars, max = 4, total, size = "sm", ringColor, className, style, ...props }: AvatarGroupProps) {
  const shown = avatars.slice(0, max);
  const count = total ?? avatars.length;
  const rest = count - shown.length;
  return (
    <div
      role="group"
      aria-label={`${count} members`}
      className={cn("flex items-center", className)}
      style={{ ...(ringColor ? { ["--avatar-ring" as string]: ringColor } : null), ...style }}
      {...props}
    >
      {shown.map((a, i) => (
        <Avatar
          key={`${a.name}-${i}`}
          {...a}
          size={size}
          status={undefined}
          ring
          className={cn(i > 0 && overlap[size], a.className)}
          style={{ zIndex: i + 1, ...a.style }}
        />
      ))}
      {rest > 0 && (
        <span
          aria-label={`${rest} more`}
          className={cn(
            "relative z-0 inline-flex shrink-0 items-center justify-center rounded-full bg-[#2f2f31] font-medium tabular-nums text-[#a5a5a9]",
            sizes[size].box,
            sizes[size].text,
            overlap[size],
          )}
        >
          <span className="pl-1">+{rest}</span>
        </span>
      )}
    </div>
  );
}
