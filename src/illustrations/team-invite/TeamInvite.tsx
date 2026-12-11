// Reuses: _parts/portrait-avatar (PortraitAvatar), _parts/pointer-cursor (ArrowCursor).
import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { PortraitAvatar, type PortraitTone } from "../_parts/portrait-avatar";

export interface TeamInvitePerson {
  /** Accessible name. */
  name: string;
  /** Placeholder portrait tone. */
  tone: PortraitTone;
}

export interface TeamInviteProps {
  /** The teammate at the root of the tree. */
  owner: TeamInvitePerson;
  /** Teammate already connected to the owner. */
  member: TeamInvitePerson;
  /** The person dragged into the open slot. */
  invitee: TeamInvitePerson;
  /** Play the drag-and-drop loop. Off under `prefers-reduced-motion` (shows the connected state). */
  autoPlay?: boolean;
  /** Freeze the loop at this many seconds (0-5.2); useful for stories. */
  time?: number;
  className?: string;
}

const PERIOD = 5.2;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const START = { x: 392, y: 225 };
const SLOT = { x: 238, y: 192 };
const AV = 73;
const H = (AV + 5) / 2;
/** Presence dot as drawn in the recording: bigger ring, lighter green, tucked into the corner. */
const dotFix = "[&>span]:!size-6 [&>span]:!-right-px [&>span]:!bottom-[1.5px] [&>span]:!bg-[#273e2e] [&>span>span]:!size-2.5 [&>span>span]:!bg-[#3dd17d]";

/** Chunky collaborator cursor: navy fill, white rounded outline. */
function Pointer({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg width="42" height="44" viewBox="0 0 42 44" fill="none" aria-hidden className={className} style={style}>
      <path d="M6 5 36 26 25 28 6.500 40z" fill="#060b26" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
  );
}

function frame(t: number) {
  const drag = ease(clamp((t - 0.15) / 1.25));
  const x = START.x + (SLOT.x - START.x) * drag;
  const y = START.y + (SLOT.y - START.y) * drag;
  const connected = t >= 2.7 && t < 3.9;
  const dotIn = clamp((t - 2.9) / 0.25);
  const gone = t >= 3.9 && t < 4.2;
  const back = t >= 4.2;
  let opacity = 1;
  let px = x;
  let py = y;
  if (t >= 3.9 && t < 4.2) opacity = 1 - clamp((t - 3.9) / 0.3);
  if (back) {
    px = START.x;
    py = START.y;
    opacity = clamp((t - 4.2) / 0.8);
  }
  if (gone) opacity = 1 - clamp((t - 3.9) / 0.3);
  const cursor = t < 2.7 ? 1 : t < 3.1 ? 1 - clamp((t - 2.7) / 0.4) : back ? clamp((t - 4.2) / 0.8) * 0.9 : 0;
  return { px, py, opacity, connected, dot: connected ? dotIn : 0, cursor, slotVisible: !connected && !(t >= 2.7 && t < 3.9) };
}

/** Inviting a teammate: a portrait is dragged into an open slot on the team tree and plugs in with a presence dot. */
export function TeamInvite({ owner, member, invitee, autoPlay = true, time, className }: TeamInviteProps) {
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(480);
  const [clock, setClock] = useState(0);
  const run = time === undefined && autoPlay && !reduced;
  useEffect(() => {
    if (!run) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (n: number) => {
      setClock(((n - t0) / 1000) % PERIOD);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  const t = time ?? (run ? clock : 3.4);
  const f = frame(t);
  return (
    <div ref={fit.ref} className={cn("relative h-[18.75rem] w-[30rem]", className)} style={fit.style}>
      <svg className="absolute inset-0" width="480" height="300" fill="none" aria-hidden>
        <path d="M118 111C152 111 172 61 208 61" stroke="#505055" strokeWidth="1.8" />
        <path d="M118 113C150 113 160 192 198 192" stroke="#505055" strokeWidth="1.8" strokeDasharray="6 5" style={{ opacity: f.connected ? 0 : 1 }} />
        <path d="M118 113C150 113 160 192 198 192" stroke="#505055" strokeWidth="1.8" style={{ opacity: f.connected ? 1 : 0, transition: "opacity .3s" }} />
      </svg>
      <div className="absolute" style={{ left: 79 - H, top: 111 - H }}>
        <PortraitAvatar tone={owner.tone} size={AV} online label={owner.name} className={dotFix} />
      </div>
      <div className="absolute" style={{ left: 247 - H, top: 61 - H }}>
        <PortraitAvatar tone={member.tone} size={AV} online label={member.name} className={dotFix} />
      </div>
      <span
        aria-hidden
        className="absolute grid size-[5rem] place-items-center text-[#5a5a5f] transition-opacity duration-300"
        style={{ left: SLOT.x - 40, top: SLOT.y - 40, opacity: f.connected ? 0 : t >= 3.9 && t < 4.2 ? 0.6 : 1 }}
      >
        <svg className="absolute inset-0" width="80" height="80" viewBox="0 0 80 80" fill="none">
          <circle cx="40" cy="40" r="39.2" stroke="#444447" strokeWidth="1.5" strokeDasharray="7 5.5" />
        </svg>
        <Plus className="size-9" strokeWidth={0.9} />
      </span>
      <div className="absolute" style={{ left: f.px - H, top: f.py - H, opacity: f.opacity }}>
        <PortraitAvatar tone={invitee.tone} size={AV} online={f.dot > 0.5} label={invitee.name} className={dotFix} />
      </div>
      <Pointer className="pointer-events-none absolute" style={{ left: f.px + 10.5, top: f.py + 10.5, opacity: f.cursor }} />
    </div>
  );
}
