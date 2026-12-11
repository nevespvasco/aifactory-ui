/**
 * Agent overview: six live status cards in a two-column grid.
 * Composes ToolActivity, AgentTimeSplit, TokenBudget, LatencyRange, RunTransit and RunWindow, each drawn at
 * 76.3% of its native 500px width (SCALE) so the whole grid fits the stage.
 */
import type { ReactNode } from "react";
import { AgentTimeSplit, type AgentTimeSplitProps } from "@/components/agent-time-split";
import { LatencyRange, type LatencyRangeProps } from "@/components/latency-range";
import { RunTransit, type RunTransitProps } from "@/components/run-transit";
import { RunWindow, type RunWindowProps } from "@/components/run-window";
import { TokenBudget, type TokenBudgetProps } from "@/components/token-budget";
import { ToolActivity, type ToolActivityProps } from "@/components/tool-activity";
import { cn } from "@/lib/cn";

/** Scale of every card relative to its native 500px width. */
const SCALE = 0.763;

export interface AgentOverviewProps {
  toolActivity: ToolActivityProps;
  timeSplit: AgentTimeSplitProps;
  tokenBudget: TokenBudgetProps;
  latency: LatencyRangeProps;
  transit: RunTransitProps;
  runWindow: RunWindowProps;
  className?: string;
}

function Cell({ children }: { children: ReactNode }) {
  return (
    <div className="shrink-0" style={{ zoom: SCALE, width: 500 }}>
      {children}
    </div>
  );
}

/** Two-column dashboard of live agent widgets. */
export function AgentOverview({ toolActivity, timeSplit, tokenBudget, latency, transit, runWindow, className }: AgentOverviewProps) {
  return (
    <div className={cn("grid w-fit max-w-full grid-cols-[repeat(2,381.5px)] items-start gap-x-[0.625rem] gap-y-[0.5rem]", className)}>
      <Cell>
        <ToolActivity {...toolActivity} />
      </Cell>
      <Cell>
        <AgentTimeSplit {...timeSplit} />
      </Cell>
      <Cell>
        <TokenBudget {...tokenBudget} />
      </Cell>
      <Cell>
        <LatencyRange {...latency} />
      </Cell>
      <Cell>
        <RunTransit {...transit} />
      </Cell>
      <Cell>
        <RunWindow {...runWindow} />
      </Cell>
    </div>
  );
}
