/**
 * Mission control: filter header, "since you looked" activity chart, an agents fleet card and the
 * "needs you" queue. Reuses SegmentedControl (via MissionParts) and the FleetAgent type of agent-fleet;
 * chart, fleet card and queue are block-specific (see MissionParts).
 */
import { useState } from "react";
import type { FleetAgent } from "@/components/agent-fleet";
import { cn } from "@/lib/cn";
import {
  MissionAgents,
  MissionHeader,
  NeedsYouPanel,
  SinceYouLooked,
  type MissionFilter,
  type NeedsYouItem,
  type PulseEvent,
} from "./MissionParts";

export type { MissionFilter, NeedsYouItem, PulseEvent };

export interface MissionControlProps {
  /** Block heading. */
  title?: string;
  /** Filter tabs with counts. */
  filters: MissionFilter[];
  /** Controlled filter. */
  filter?: string;
  onFilterChange?: (value: string) => void;
  /** Start of the activity window at mount, in minutes since midnight. */
  windowStart: number;
  /** Length of the activity window in minutes. */
  windowMinutes: number;
  /** Outcomes drawn on the activity chart. */
  events: PulseEvent[];
  /** Lead agents with their sub-agents. */
  agents: FleetAgent[];
  /** Items waiting on the user. */
  needsYou: NeedsYouItem[];
  /** Simulated seconds per real second for the chart window and the agent clocks. 1 = real time. */
  speed?: number;
  onAnswer?: (agent: FleetAgent) => void;
  onOpenItem?: (item: NeedsYouItem) => void;
  className?: string;
}

/** Operations overview for a team of agents. */
export function MissionControl({
  title = "Mission control",
  filters,
  filter,
  onFilterChange,
  windowStart,
  windowMinutes,
  events,
  agents,
  needsYou,
  speed = 1,
  onAnswer,
  onOpenItem,
  className,
}: MissionControlProps) {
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
        <MissionAgents agents={agents} speed={speed} onAnswer={onAnswer} className="w-[31.875rem] shrink-0" />
        <NeedsYouPanel items={needsYou} onOpen={onOpenItem} className="min-w-0 flex-1" />
      </div>
    </div>
  );
}
