/**
 * Reuses: Avatar (initials placeholders; the recording shows photos, which we do not have), lucide icons.
 * New marketing piece, data-driven: columns of testimonials drift vertically in alternating directions (CSS, reduced-motion aware).
 */
import { useLayoutEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { Star } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Avatar, type AvatarTone } from "@/components/avatar";
import { cn } from "@/lib/cn";

export interface Testimonial {
  /** Unique id. */
  id: string;
  /** Quote text. */
  quote: string;
  /** Author name. */
  name: string;
  /** Role and company, e.g. "Design Lead · Fieldnote". */
  role: string;
  /** Stars (0 hides the row). */
  rating?: number;
  /** Shows the verified tick next to the name. */
  verified?: boolean;
  /** Avatar image; initials are shown when absent. */
  avatarSrc?: string;
  /** Avatar tint for the initials fallback. */
  tone?: AvatarTone;
}

export interface TestimonialColumn {
  /** Unique id. */
  id: string;
  /** Cards of this column (repeated to loop seamlessly). */
  items: Testimonial[];
  /** Drift direction. */
  direction?: "up" | "down";
  /** Drift speed in px per second. */
  speed?: number;
  /** Initial vertical offset in px (negative = already scrolled up), staggers the columns. */
  initialY?: number;
}

/** Fixed UI texts of the wall. */
export interface TestimonialWallLabels {
  /** Accessible name of the verified tick. */
  verified: string;
  /** Accessible name of the star row, e.g. "5 out of 5". */
  rating: (rating: number) => string;
}

const defaultLabels: TestimonialWallLabels = {
  verified: "Verified",
  rating: (n) => `${n} out of 5`,
};

export interface TestimonialWallProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Small uppercase line above the title. */
  eyebrow?: ReactNode;
  /** Title. */
  title: ReactNode;
  /** Columns, left to right. */
  columns: TestimonialColumn[];
  /** Height of the scrolling area in px. */
  height?: number;
  /** Pause the drift on hover. */
  pauseOnHover?: boolean;
  /** Override any fixed UI text. */
  labels?: Partial<TestimonialWallLabels>;
}

const KEYFRAMES =
  "@keyframes ui-wall-up{from{transform:translateY(0)}to{transform:translateY(-50%)}}@keyframes ui-wall-down{from{transform:translateY(-50%)}to{transform:translateY(0)}}";

function Column({ c, reduced, text }: { c: TestimonialColumn; reduced: boolean | null; text: TestimonialWallLabels }) {
  const copy = useRef<HTMLDivElement>(null);
  const [loop, setLoop] = useState(0);
  useLayoutEffect(() => {
    const el = copy.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLoop(el.offsetHeight));
    ro.observe(el);
    setLoop(el.offsetHeight);
    return () => ro.disconnect();
  }, []);
  const speed = c.speed ?? 9;
  const up = (c.direction ?? "up") === "up";
  const y0 = c.initialY ?? 0;
  const delay = loop ? (up ? -y0 / speed : -(loop + y0) / speed) : 0;
  return (
    <div className="min-w-0">
      <div
        className="flex flex-col [animation-play-state:var(--wall-play,running)]"
        style={
          {
            animation: reduced || !loop ? undefined : `ui-wall-${up ? "up" : "down"} ${loop / speed}s linear infinite`,
            animationDelay: `${delay}s`,
            transform: reduced || !loop ? `translateY(${y0}px)` : undefined,
          } as CSSProperties
        }
      >
        {[0, 1].map((rep) => (
          <div key={rep} ref={rep === 0 ? copy : undefined} aria-hidden={rep === 1 || undefined} className="flex flex-col gap-4 pb-4">
            {c.items.map((t) => (
              <Card key={t.id} t={t} text={text} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Card({ t, text }: { t: Testimonial; text: TestimonialWallLabels }) {
  return (
    <figure className="rounded-xl border border-line bg-[#1b1b1d] px-5 py-[1.1875rem]">
      {!!t.rating && (
        <div role="img" aria-label={text.rating(t.rating)} className="mb-[0.6875rem] flex gap-[0.1875rem] text-subtle">
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className={cn("size-2.5", i < t.rating! ? "fill-current" : "opacity-30")} strokeWidth={1.5} />
          ))}
        </div>
      )}
      <blockquote className="text-[0.875rem] leading-[1.375rem] tracking-[-0.01em] text-pretty text-fg">{t.quote}</blockquote>
      <figcaption className="mt-[1.0625rem] flex items-center gap-[0.5625rem]">
        <Avatar name={t.name} src={t.avatarSrc} tone={t.tone} size="md" />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium leading-[1.125rem] text-fg">
            {t.name}
            {t.verified && (
              <svg role="img" aria-label={text.verified} viewBox="0 0 16 16" className="size-3.5 text-subtle">
                <circle cx="8" cy="8" r="7.5" fill="currentColor" />
                <path d="M4.8 8.2l2.2 2.2 4.2-4.4" fill="none" stroke="#1b1b1d" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </p>
          <p className="text-[0.75rem] leading-[1.125rem] text-muted">{t.role}</p>
        </div>
      </figcaption>
    </figure>
  );
}

/** Wall of customer quotes in slowly drifting columns with faded top and bottom edges. */
export function TestimonialWall({ eyebrow, title, columns, height = 497, pauseOnHover = true, labels, className, ...rest }: TestimonialWallProps) {
  const reduced = useReducedMotion();
  const text = { ...defaultLabels, ...labels };
  return (
    <section {...rest} className={cn("flex w-[50.375rem] max-w-full flex-col items-center", className)}>
      <style>{KEYFRAMES}</style>
      {eyebrow && <p className="text-[0.625rem] font-medium uppercase leading-4 tracking-[0.05em] text-subtle">{eyebrow}</p>}
      <h2 className="mt-1.5 text-[1.5rem] font-medium leading-8 tracking-[-0.01em] text-fg">{title}</h2>
      <div
        className={cn("group/wall mt-[1.75rem] grid w-full grid-cols-3 gap-4 overflow-hidden", pauseOnHover && "hover:[--wall-play:paused]")}
        style={{
          height,
          maskImage: "linear-gradient(to bottom, transparent 0, #000 22%, #000 88%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 22%, #000 88%, transparent 100%)",
        }}
      >
        {columns.map((c) => (
          <Column key={c.id} c={c} reduced={reduced} text={text} />
        ))}
      </div>
    </section>
  );
}
