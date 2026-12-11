/**
 * Mission control: filter header, "since you looked" activity chart, an agents fleet card and the
 * "needs you" queue. Reuses SegmentedControl (via MissionParts) and the FleetAgent type of agent-fleet;
 * chart, fleet card and queue are block-specific (see MissionParts). `sinceProps`, `agentsProps` and `needsYouProps`
 * forward the props of those three parts (labels, formatters, selection), like the other composing blocks.
 */
import type { HTMLAttributes } from "react";
import type { FleetAgent } from "@/components/agent-fleet";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import {
  MissionAgents,
  MissionHeader,
  NeedsYouPanel,
  SinceYouLooked,
  type MissionAgentsLabels,
  type MissionAgentsProps,
  type MissionFilter,
  type NeedsYouItem,
  type NeedsYouLabels,
  type NeedsYouPanelProps,
  type PulseEvent,
  type SinceYouLookedLabels,
  type SinceYouLookedProps,
} from "./MissionParts";

export type {
  MissionAgentsLabels,
  MissionAgentsProps,
  MissionFilter,
  NeedsYouItem,
  NeedsYouLabels,
  NeedsYouPanelProps,
  PulseEvent,
  SinceYouLookedLabels,
  SinceYouLookedProps,
};

/** Fixed UI texts of the block (the heading stays the `title` prop). */
export interface MissionControlLabels {
  /** Accessible name of the filter tabs; `title` is the block heading. */
  filter: (title: string) => string;
  /** Title of the activity chart. */
  sinceYouLooked: string;
  /** Title of the agents card. */
  agents: string;
  /** Title of the queue panel. */
  needsYou: string;
}

const defaultLabels: MissionControlLabels = {
  filter: (title) => `${title} filter`,
  sinceYouLooked: "Since you looked",
  agents: "Agents",
  needsYou: "Needs you",
};

export interface MissionControlProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Block heading. */
  title?: string;
  /** Filter tabs with counts. */
  filters: MissionFilter[];
  /** Active filter value (controlled). */
  filter?: string;
  /** Initial filter value when uncontrolled. Defaults to the first filter. */
  defaultFilter?: string;
  /** Called when a filter is picked. */
  onFilterChange?: (value: string) => void;
  /** Override any UI text of the block. */
  labels?: Partial<MissionControlLabels>;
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
  /** Called with the sub-agent whose answer button was pressed. */
  onAnswer?: (agent: FleetAgent) => void;
  /** Called with the queue item that was pressed. */
  onOpenItem?: (item: NeedsYouItem) => void;
  /** Extra props of the activity chart: `labels`, `formatTime`, HTML attributes. */
  sinceProps?: Partial<Omit<SinceYouLookedProps, "startMinutes" | "windowMinutes" | "events" | "speed">>;
  /** Extra props of the agents card: selection (`selectedId`, `defaultSelectedId`, `onSelectedChange`), `labels`, `currency`, `locale`, `formatMoney`, `formatDuration`, `answerLabel`. */
  agentsProps?: Partial<Omit<MissionAgentsProps, "agents" | "speed" | "onAnswer">>;
  /** Extra props of the queue: `labels`, `formatDuration`, `flush`, HTML attributes. */
  needsYouProps?: Partial<Omit<NeedsYouPanelProps, "items" | "onOpen">>;
}

/** Operations overview for a team of agents. */
export function MissionControl({
  title = "Mission control",
  filters,
  filter,
  defaultFilter,
  onFilterChange,
  labels,
  windowStart,
  windowMinutes,
  events,
  agents,
  needsYou,
  speed = 1,
  onAnswer,
  onOpenItem,
  sinceProps,
  agentsProps,
  needsYouProps,
  className,
  ...rest
}: MissionControlProps) {
  const text = { ...defaultLabels, ...labels };
  const [active, setActive] = useControllableState<string | undefined>({
    value: filter,
    defaultValue: defaultFilter ?? filters[0]?.value,
    onChange: onFilterChange ? (v) => v !== undefined && onFilterChange(v) : undefined,
  });
  return (
    <div {...rest} className={cn("@container flex w-full max-w-[52.875rem] flex-col gap-3", className)}>
      <MissionHeader title={title} filterLabel={text.filter(title)} filters={filters} value={active} onValueChange={setActive} />
      <SinceYouLooked title={text.sinceYouLooked} {...sinceProps} startMinutes={windowStart} windowMinutes={windowMinutes} events={events} speed={speed} />
      <div className="flex items-stretch gap-3 @max-[44rem]:flex-col">
        <MissionAgents
          title={text.agents}
          {...agentsProps}
          agents={agents}
          speed={speed}
          onAnswer={onAnswer}
          className={cn("w-[31.875rem] shrink-0 @max-[44rem]:w-full @max-[44rem]:overflow-x-auto", agentsProps?.className)}
        />
        <NeedsYouPanel title={text.needsYou} {...needsYouProps} items={needsYou} onOpen={onOpenItem} className={cn("min-w-0 flex-1", needsYouProps?.className)} />
      </div>
    </div>
  );
}
