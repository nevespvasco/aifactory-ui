/**
 * Mission timeline: filter header, "since you looked" chart, AgentLanes (agent-lanes, drawn at 72.5% of its
 * native size to fit the block) and the "needs you" queue. Chart, queue and header come from ../mission-control.
 */
import { useState, type ReactNode } from "react";
import { AgentLanes, type AgentLane, type AgentLaneTask } from "@/components/agent-lanes";
import { cn } from "@/lib/cn";
import {
  MissionHeader,
  NeedsYouPanel,
  SinceYouLooked,
  type MissionFilter,
  type NeedsYouItem,
  type PulseEvent,
} from "../mission-control/MissionParts";

export type { AgentLane, AgentLaneTask, MissionFilter, NeedsYouItem, PulseEvent };

/** Scale applied to the lanes card (native design is 760px wide). */
const SCALE = 0.725;

export interface MissionTimelineProps {
  /** Block heading. */
  title?: string;
  filters: MissionFilter[];
  filter?: string;
  onFilterChange?: (value: string) => void;
  /** Start of the activity window at mount, in minutes since midnight. */
  windowStart: number;
  windowMinutes: number;
  events: PulseEvent[];
  /** One swim lane per agent. */
  lanes: AgentLane[];
  /** Icon before the lanes title. */
  lanesIcon?: ReactNode;
  /** Visible lanes window in minutes. */
  lanesWindowMinutes?: number;
  needsYou: NeedsYouItem[];
  /** Simulated seconds per real second for the chart window. 0 freezes it. */
  speed?: number;
  /** Timeline minutes per real second for the lanes. 0 freezes them. */
  minutesPerSecond?: number;
  onTaskSelect?: (task: AgentLaneTask, lane: AgentLane) => void;
  onOpenItem?: (item: NeedsYouItem) => void;
  className?: string;
}

/** Operations overview with a per-agent timeline instead of a fleet tree. */
export function MissionTimeline({
  title = "Mission timeline",
  filters,
  filter,
  onFilterChange,
  windowStart,
  windowMinutes,
  events,
  lanes,
  lanesIcon,
  lanesWindowMinutes = 30,
  needsYou,
  speed = 1,
  minutesPerSecond = 0.16,
  onTaskSelect,
  onOpenItem,
  className,
}: MissionTimelineProps) {
  const [inner, setInner] = useState(filters[0]?.value);
  const active = filter ?? inner;
  return (
    <div className={cn("flex w-full max-w-[52.875rem] flex-col gap-3", className)}>
      <MissionHeader
        title={title}
        filters={filters}
        value={active}
        onValueChange={(v) => {
          setInner(v);
          onFilterChange?.(v);
        }}
      />
      <SinceYouLooked startMinutes={windowStart} windowMinutes={windowMinutes} events={events} speed={speed} />
      <div className="flex items-stretch gap-3">
        <div className="shrink-0" style={{ zoom: SCALE, width: 572 / SCALE }}>
          <AgentLanes
            lanes={lanes}
            icon={lanesIcon}
            windowMinutes={lanesWindowMinutes}
            autoPlay={minutesPerSecond > 0}
            minutesPerSecond={minutesPerSecond}
            onTaskSelect={onTaskSelect}
            needsLabel="need you"
            labelWidth={194}
            className="w-full"
          />
        </div>
        <NeedsYouPanel flush items={needsYou} onOpen={onOpenItem} className="min-w-0 flex-1" />
      </div>
    </div>
  );
}
