// Reuses: @/components/badge (Badge), @/components/spinner (Spinner), _parts/tilted-fade, _parts/inspect-overlay.
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Badge } from "@/components/badge";
import { Spinner } from "@/components/spinner";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { InspectBox, InspectCursor, InspectGuide } from "../_parts/inspect-overlay";
import { TiltedFade } from "../_parts/tilted-fade";

export type InspectAgentHighlight = "header" | "task" | null;

export interface InspectAgentTask {
  /** Task description. */
  text: string;
  /** Tool marks shown before the text. */
  apps: ReactNode[];
  /** Cost and duration line, e.g. "$0.42 · 48s". */
  meta: string;
}

export interface InspectAgentCardProps {
  /** Agent name shown in the header. */
  name: string;
  /** Model name under the name. */
  model: string;
  /** Model mark in the header. */
  icon: ReactNode;
  /** Status chip text. */
  status: string;
  /** The running task. */
  task: InspectAgentTask;
  /** The faded task above it. */
  previous: InspectAgentTask;
  /** Controlled highlight. Omit to let `autoPlay` step through the inspector. */
  highlight?: InspectAgentHighlight;
  /** Loop the inspector over header, task and idle. Off under `prefers-reduced-motion`. */
  autoPlay?: boolean;
  className?: string;
}

const steps: { h: InspectAgentHighlight; ms: number; label?: boolean }[] = [
  { h: null, ms: 450 },
  { h: "header", ms: 2600, label: true },
  { h: "task", ms: 700 },
  { h: "task", ms: 1500, label: true },
  { h: null, ms: 1300 },
];

function TaskText({ t, dim }: { t: InspectAgentTask; dim?: boolean }) {
  const [price, ...tail] = t.meta.split(" · ");
  const rest = tail.join(" · ");
  return (
    <div className={cn("text-[1.0625rem] leading-[1.21875rem]", dim ? "text-subtle" : "text-muted")}>
      <p className="max-w-[18.75rem]">
        <span className="mr-1.5 inline-flex translate-y-[0.125rem] gap-0.5 align-baseline">{t.apps.map((a, k) => (
            <Fragment key={k}>{a}</Fragment>
          ))}</span>
        {t.text}
      </p>
      <p className={cn("text-[1rem] font-medium text-muted", dim ? "mt-2" : "mt-[1.3125rem]")}>
        <span className="text-fg/80">{price}</span>
        {rest && <span className="text-subtle"> · {rest}</span>}
      </p>
    </div>
  );
}

/** An agent card seen through a design inspector: spacing badges, size tag and a hand cursor pick out the header and the task. */
export function InspectAgentCard({ name, model, icon, status, task, previous, highlight, autoPlay = true, className }: InspectAgentCardProps) {
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(470);
  const [i, setI] = useState(0);
  const auto = highlight === undefined && autoPlay && !reduced;
  useEffect(() => {
    if (!auto) return;
    const id = setTimeout(() => setI((n) => (n + 1) % steps.length), steps[i].ms);
    return () => clearTimeout(id);
  }, [auto, i]);
  const step = highlight !== undefined ? { h: highlight, label: true } : auto ? steps[i] : { h: null, label: false };
  const h = step.h;
  return (
    <TiltedFade ref={fit.ref} width={470} height={320} rotateY={0} rotateX={0} className={className} style={fit.style}>
      <div className="absolute" style={{ left: 18, top: 4, transform: "skewX(-8deg)", transformOrigin: "0 160px" }}>
        <div className="absolute left-0 w-[26.25rem]" style={{ top: 11 }}>
          <TaskText t={previous} dim />
        </div>
        <div className="absolute left-[0.125rem] flex w-[26.25rem] items-center rounded-[1rem] border border-white/[0.06] bg-white/[0.015] opacity-95" style={{ top: 96, height: 60 }}>
          <span className="mx-[0.875rem] grid size-[1.875rem] place-items-center rounded-[0.625rem] border border-white/[0.06] bg-white/[0.03] text-[1.25rem] text-fg">{icon}</span>
          <div className="leading-[0.9375rem]">
            <p className="text-[1.125rem] leading-[1.125rem] font-medium text-fg">{name}</p>
            <p className="text-[0.9375rem] leading-[1.125rem] text-muted">{model}</p>
          </div>
          <Badge variant="info" size="md" className="absolute left-[14.875rem] h-6 gap-1.5 rounded-[0.4375rem] px-2 text-[0.875rem]" icon={<Spinner size={12} label="" className="text-[#80bdfe]" />}>
            {status}
          </Badge>
        </div>
        <div className="absolute left-0 w-[26.25rem]" style={{ top: 163 }}>
          <TaskText t={task} />
        </div>
        {h === "header" && (
          <>
            <InspectBox x={-2} y={92} w={440} h={64} label="Header" size="W Fill 236px" sizeX={262} style={{ top: 92 }} />
            <InspectGuide x={0} y={64} h={140} />
            <InspectCursor x={248} y={128} />
          </>
        )}
        {h === "task" && (
          <>
            <InspectBox x={-4} y={160} w={440} h={64} label={step.label ? "Task" : undefined} size="W Fill 236px" sizeX={262} />
            <InspectGuide x={-2} y={96} h={170} />
            <InspectCursor x={246} y={step.label ? 168 : 176} />
          </>
        )}
      </div>
    </TiltedFade>
  );
}
