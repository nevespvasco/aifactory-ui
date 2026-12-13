import { forwardRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Avatar as AvatarPrimitive } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type AvatarSize = "xs" | "sm" | "md" | "lg";
export type AvatarKind = "person" | "agent" | "workspace";
export type AvatarStatus = "online" | "away" | "busy" | "offline";
export type AvatarTone = "brown" | "navy" | "teal" | "purple" | "green" | "neutral" | "rose";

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
  /** Accessible status words, e.g. `{ online: "en ligne" }`. */
  labels?: Partial<Record<AvatarStatus, string>>;
  /** Scales the presence dot in when it mounts. */
  popIn?: boolean;
}

const sizes: Record<AvatarSize, { box: string; text: string; dot: string; radius: string; glyph: number }> = {
  xs: { box: "size-5", text: "text-[0.5rem]", dot: "size-[0.4375rem]", radius: "rounded-[0.3125rem]", glyph: 2 },
  sm: { box: "size-6", text: "text-[0.625rem]", dot: "size-2", radius: "rounded-[0.375rem]", glyph: 3 },
  md: { box: "size-8", text: "text-[0.75rem]", dot: "size-[9px]", radius: "rounded-[8px]", glyph: 4 },
  lg: { box: "size-10", text: "text-[0.8125rem]", dot: "size-[11px]", radius: "rounded-[0.625rem]", glyph: 5 },
};

const tones: Record<AvatarTone, string> = {
  brown: "bg-[#4e392c] text-[#ebc4ad]",
  navy: "bg-[#2c3b4e] text-[#adc8eb]",
  teal: "bg-[#2c4e4b] text-[#adebe4]",
  purple: "bg-[#3c2c4e] text-[#c8adeb]",
  green: "bg-[#27452f] text-[#b5e6c3]",
  neutral: "bg-[#2f2f31] text-[#a5a5a9]",
  rose: "bg-[#4e2c3d] text-[#ebadc8]",
};
const autoTones: AvatarTone[] = ["brown", "navy", "teal", "purple", "green", "rose"];

const statusColors: Record<AvatarStatus, string> = {
  online: "bg-[#7dcf9f]",
  away: "bg-[#e6c24d]",
  busy: "bg-[#ff6b5f]",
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

const RING_2 = "0 0 0 2px var(--avatar-ring, var(--color-surface))";

/** Static resting pattern of the agent glyph (bottom row lit, like a level meter). */
const REST = [0, 0, 0, 1, 0, 1, 1, 1, 1];

function AgentGlyph({ cell, active }: { cell: number; active?: boolean }) {
  const gap = cell / 2;
  return (
    <span aria-hidden className="grid grid-cols-3" style={{ gap }}>
      {REST.map((rest, i) => {
        const diag = Math.floor(i / 3) + (i % 3);
        return (
          <i
            key={i}
            className={cn(
              "block rounded-[1px] bg-[#467cdd]",
              active && "animate-[ui-pixel_1.2s_ease-in-out_both_infinite] motion-reduce:animate-none",
            )}
            style={{
              width: cell,
              height: cell,
              ...(active ? { animationDelay: `${diag * 0.12}s` } : { opacity: rest }),
            }}
          />
        );
      })}
    </span>
  );
}

function FadeImage({ src }: { src: string }) {
  const [shown, setShown] = useState(false);
  return (
    <AvatarPrimitive.Image
      ref={(node) => {
        if (!node) return;
        void node.getBoundingClientRect();
        setShown(true);
      }}
      src={src}
      alt=""
      className={cn("size-full object-cover transition-opacity duration-[180ms]", shown ? "opacity-100" : "opacity-0")}
    />
  );
}

/** Person, agent or workspace avatar with image, initials fallback and presence. */
export const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  { name, src, kind = "person", size = "md", status, tone, initials, icon, active, ring, labels, popIn, className, ...props },
  ref,
) {
  const s = sizes[size];
  const radius = kind === "person" ? "rounded-[50%]" : s.radius;
  const label = status ? `${name}, ${labels?.[status] ?? statusLabels[status]}` : name;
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
          kind === "agent" ? "bg-[#1c1c1e]" : tones[tone ?? toneFor(name)],
        )}
        style={ring ? { boxShadow: RING_2 } : undefined}
      >
        {kind === "agent" ? (
          (icon ?? <AgentGlyph cell={s.glyph} active={active} />)
        ) : (
          <>
            {src && <FadeImage src={src} />}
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
            "absolute bottom-0 right-0 rounded-[50%]",
            popIn && "animate-pop-in",
            s.dot,
            statusColors[status],
          )}
          style={{ boxShadow: "0 0 0 1.5px var(--avatar-ring, var(--color-surface))" }}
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
  /** Accessible texts: `group(count)` names the stack, `more(n)` names the counter. */
  labels?: { group?: (count: number) => string; more?: (n: number) => string };
}

const overlap: Record<AvatarSize, string> = { xs: "-ml-[0.3125rem]", sm: "-ml-[0.375rem]", md: "-ml-2", lg: "-ml-[0.625rem]" };

/** Overlapping stack of avatars with a `+N` overflow counter. */
export function AvatarGroup({ avatars, max = 4, total, size = "sm", ringColor, labels, className, style, ...props }: AvatarGroupProps) {
  const shown = avatars.slice(0, max);
  const count = total ?? avatars.length;
  const rest = count - shown.length;
  return (
    <div
      role="group"
      aria-label={labels?.group?.(count) ?? `${count} members`}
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
          role="img"
          aria-label={labels?.more?.(rest) ?? `${rest} more`}
          className={cn(
            "relative z-0 inline-flex shrink-0 items-center justify-center rounded-[999px] bg-[#1c1c1e] font-medium tabular-nums text-[#a9a9aa] [background-image:linear-gradient(rgba(255,255,255,0.08),rgba(255,255,255,0.08))]",
            sizes[size].box,
            sizes[size].text,
            overlap[size],
          )}
          style={{ boxShadow: RING_2 }}
        >
          {`+${rest}`}
        </span>
      )}
    </div>
  );
}
