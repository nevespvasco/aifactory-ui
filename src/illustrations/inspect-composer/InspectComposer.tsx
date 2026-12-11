// Reuses: _parts/tilted-fade, _parts/inspect-overlay (shared with inspect-agent-card). Composer chrome is drawn
// flat here because the recording shows a faded, tilted, non-interactive copy (the real one is @/components/chat-composer).
import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowUp, ChevronDown, Cloud, Hand, Mic, Plus } from "lucide-react";
import { useFitScale } from "@/lib/use-fit-scale";
import { InspectBox, InspectCursor, InspectGuide } from "../_parts/inspect-overlay";
import { TiltedFade } from "../_parts/tilted-fade";

export type InspectComposerHighlight = "message" | "toolbar" | "footer" | null;

export interface InspectComposerProps {
  /** Message text of the composer. */
  message: string;
  /** Mode shown in the toolbar. */
  mode: string;
  /** Footer: workspace label. */
  folder: string;
  /** Footer: connectors label. */
  connect: string;
  /** Connector marks at the end of the footer. */
  apps: ReactNode[];
  /** Controlled highlight. Omit to let `autoPlay` walk through the inspector. */
  highlight?: InspectComposerHighlight;
  /** Loop the inspector over message, toolbar and footer. Off under `prefers-reduced-motion`. */
  autoPlay?: boolean;
  className?: string;
}

/** Width of the composer cards (px, before the tilt). */
const CARD = 470;

const steps: { h: InspectComposerHighlight; ms: number }[] = [
  { h: null, ms: 400 },
  { h: "message", ms: 2200 },
  { h: null, ms: 400 },
  { h: "toolbar", ms: 1900 },
  { h: null, ms: 500 },
  { h: "footer", ms: 1600 },
  { h: null, ms: 500 },
];

function Toolbar({ mode, plus }: { mode: string; plus?: boolean }) {
  return (
    <div className="relative h-8 text-muted">
      {plus && <Plus className="absolute top-1.5 left-[2.5625rem] size-[1.125rem] text-subtle" strokeWidth={1.5} aria-hidden />}
      <span className="absolute top-0 left-[5.375rem] flex h-8 items-center gap-2 text-[1.125rem]">
        <Hand className="size-[1.125rem]" strokeWidth={1.5} aria-hidden />
        {mode}
        <ChevronDown className="size-3.5 text-subtle" aria-hidden />
      </span>
      <Mic className="absolute top-[0.4375rem] left-[24rem] size-[1.125rem]" strokeWidth={1.5} aria-hidden />
      <span className="absolute top-0 left-[26.5rem] grid size-8 place-items-center rounded-full bg-[#2a2a2e] text-subtle">
        <ArrowUp className="size-4" aria-hidden />
      </span>
    </div>
  );
}

/** A chat composer seen through a design inspector: message, toolbar and footer are picked out in turn. */
export function InspectComposer({ message, mode, folder, connect, apps, highlight, autoPlay = true, className }: InspectComposerProps) {
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(620);
  const [i, setI] = useState(0);
  const auto = highlight === undefined && autoPlay && !reduced;
  useEffect(() => {
    if (!auto) return;
    const id = setTimeout(() => setI((n) => (n + 1) % steps.length), steps[i].ms);
    return () => clearTimeout(id);
  }, [auto, i]);
  const h = highlight !== undefined ? highlight : auto ? steps[i].h : null;
  return (
    <TiltedFade
      ref={fit.ref}
      style={fit.style}
      width={620}
      height={300}
      rotateX={5}
      rotateY={-12}
      mask="radial-gradient(ellipse 60% 62% at 62% 48%, #000 38%, transparent 100%)"
      className={className}
    >
      <div className="absolute" style={{ left: 120, top: 0 }}>
        {/* upper composer: only its toolbar and footer are in view */}
        <div className="absolute rounded-b-[1.125rem] bg-[#1a1a1d] shadow-[0_0_0_1px_rgb(255_255_255/0.05)]" style={{ left: -120, top: -80, width: CARD, height: 135 }} />
        <div className="absolute" style={{ left: -120, top: 14, width: CARD }}>
          <Toolbar mode={mode} plus />
        </div>
        <div className="absolute flex h-[2.5625rem] items-center rounded-b-[1rem] bg-[#131315] text-[1rem] text-muted" style={{ left: -120, top: 56, width: CARD }}>
          <Cloud className="ml-[3.5625rem] size-[1.125rem] fill-[#3d86d8] text-[#3d86d8]" aria-hidden />
          <span className="ml-2.5 text-[#8f8f93]">{folder}</span>
          <span className="ml-auto mr-[0.625rem] flex items-center gap-2.5 text-[#b9b9bd]">
            {connect}
            <span className="flex gap-2 text-[1rem]">{apps}</span>
          </span>
          <span className="w-[0px]" />
        </div>
        {/* lower composer */}
        <div className="absolute rounded-[1.25rem] bg-[#1b1b1e] shadow-[0_0_0_1px_rgb(255_255_255/0.06)]" style={{ left: -120, top: 107, width: CARD, height: 132 }} />
        <p className="absolute text-[1.125rem] whitespace-nowrap text-muted" style={{ left: -120 + 17, top: 124 }}>
          {message}
        </p>
        <div className="absolute" style={{ left: -120, top: 190, width: CARD }}>
          <Toolbar mode={mode} />
        </div>
        <div className="absolute flex items-center text-[1rem] text-subtle opacity-50" style={{ left: -120, top: 246, width: CARD }}>
          <span className="ml-[5.625rem]">{folder}</span>
          <span className="ml-auto mr-[2.5rem]">{connect}</span>
        </div>
        {h === "message" && (
          <>
            <InspectBox x={-130} y={110} w={CARD + 4} h={72} label="Message" labelAlign="right" size="W Fill 292px" sizeX={CARD - 105} />
            <InspectGuide x={CARD - 127} y={90} h={150} />
            <InspectCursor x={324} y={160} />
          </>
        )}
        {h === "toolbar" && (
          <>
            <InspectBox x={-130} y={178} w={CARD + 4} h={58} label="Toolbar" labelAlign="right" size="W Fill 300px" sizeX={CARD - 105} />
            <InspectGuide x={CARD - 123} y={100} h={150} />
            <InspectCursor x={334} y={214} />
          </>
        )}
        {h === "footer" && (
          <>
            <InspectBox x={-130} y={46} w={CARD + 8} h={60} label="Footer" labelAlign="right" size={undefined} />
            <InspectCursor x={346} y={86} />
          </>
        )}
      </div>
    </TiltedFade>
  );
}
