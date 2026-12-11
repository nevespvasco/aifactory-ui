/**
 * Mission timeline: filter header, "since you looked" chart, AgentLanes (agent-lanes, drawn at 72.5% of its
 * native size to fit the block) and the "needs you" queue. Chart, queue and header come from ../mission-control.
 */
import { type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { AgentLanes, type AgentLane, type AgentLaneTask, type AgentLanesLabels } from "@/components/agent-lanes";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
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

/** Fixed UI texts of the block (the heading stays the `title` prop). */
export interface MissionTimelineLabels {
  /** Title of the activity chart. */
  sinceYouLooked: string;
  /** Title of the queue panel. */
  needsYou: string;
  /** Text after the count in the lanes header chip ("1 need you"). */
  lanesNeedYou: string;
}

const defaultLabels: MissionTimelineLabels = {
  sinceYouLooked: "Since you looked",
  needsYou: "Needs you",
  lanesNeedYou: "need you",
};

export interface MissionTimelineProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Block heading. */
  title?: string;
  filters: MissionFilter[];
  /** Active filter value (controlled). */
  filter?: string;
  /** Initial filter value when uncontrolled. Defaults to the first filter. */
  defaultFilter?: string;
  /** Called when a filter is picked. */
  onFilterChange?: (value: string) => void;
  /** Override any UI text of the block. */
  labels?: Partial<MissionTimelineLabels>;
  /** Override the lanes card texts (status words, range, ticks). */
  lanesLabels?: Partial<AgentLanesLabels>;
  /** Zoom of the lanes card relative to its native size. Defaults to 0.725. */
  lanesScale?: number;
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
  /** Called when the lanes range chip is pressed. */
  onRangeClick?: () => void;
}

/** Operations overview with a per-agent timeline instead of a fleet tree. */
export function MissionTimeline({
  title = "Mission timeline",
  filters,
  filter,
  defaultFilter,
  onFilterChange,
  labels,
  lanesLabels,
  lanesScale = SCALE,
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
  onRangeClick,
  className,
  ...rest
}: MissionTimelineProps) {
  const text = { ...defaultLabels, ...labels };
  const [active, setActive] = useControllableState<string | undefined>({
    value: filter,
    defaultValue: defaultFilter ?? filters[0]?.value,
    onChange: onFilterChange ? (v) => v !== undefined && onFilterChange(v) : undefined,
  });
  return (
    <div {...rest} className={cn("@container flex w-full max-w-[52.875rem] flex-col gap-3", className)}>
      <MissionHeader
        title={title}
        filters={filters}
        value={active}
        onValueChange={setActive}
      />
      <SinceYouLooked title={text.sinceYouLooked} startMinutes={windowStart} windowMinutes={windowMinutes} events={events} speed={speed} />
      <div className="flex items-stretch gap-3 @max-[44rem]:flex-col">
        <div
          className="shrink-0 @max-[44rem]:w-full! @max-[44rem]:overflow-x-auto"
          style={{ zoom: lanesScale, width: 572 / lanesScale, "--lanes-w": `${572 / lanesScale}px` } as CSSProperties}
        >
          <AgentLanes
            lanes={lanes}
            icon={lanesIcon}
            windowMinutes={lanesWindowMinutes}
            autoPlay={minutesPerSecond > 0}
            minutesPerSecond={minutesPerSecond}
            onTaskSelect={onTaskSelect}
            onRangeClick={onRangeClick}
            labels={lanesLabels}
            needsLabel={text.lanesNeedYou}
            labelWidth={194}
            className="w-full @max-[44rem]:min-w-(--lanes-w)"
          />
        </div>
        <NeedsYouPanel flush title={text.needsYou} items={needsYou} onOpen={onOpenItem} className="min-w-0 flex-1" />
      </div>
    </div>
  );
}
