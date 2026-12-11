/**
 * Agent overview: six live status cards in a two-column grid.
 * Composes ToolActivity, AgentTimeSplit, TokenBudget, LatencyRange, RunTransit and RunWindow, each drawn at
 * 76.3% of its native 500px width (SCALE) so the whole grid fits the stage.
 */
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { AgentTimeSplit, type AgentTimeSplitProps } from "@/components/agent-time-split";
import { LatencyRange, type LatencyRangeProps } from "@/components/latency-range";
import { RunTransit, type RunTransitProps } from "@/components/run-transit";
import { RunWindow, type RunWindowProps } from "@/components/run-window";
import { TokenBudget, type TokenBudgetProps } from "@/components/token-budget";
import { ToolActivity, type ToolActivityProps } from "@/components/tool-activity";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

/** Scale of every card relative to its native 500px width. */
const SCALE = 0.763;

export interface AgentOverviewProps extends HTMLAttributes<HTMLDivElement> {
  /** Props of the tool-activity card, including its callbacks, controlled state and `labels`. */
  toolActivity: ToolActivityProps;
  /** Props of the time-split card. */
  timeSplit: AgentTimeSplitProps;
  /** Props of the token-budget card. */
  tokenBudget: TokenBudgetProps;
  /** Props of the latency card. */
  latency: LatencyRangeProps;
  /** Props of the run-transit card. */
  transit: RunTransitProps;
  /** Props of the run-window card. */
  runWindow: RunWindowProps;
  /** Zoom of every card relative to its native 500px width. Defaults to 0.763 (the recording). */
  scale?: number;
}

function Cell({ children, scale }: { children: ReactNode; scale: number }) {
  // In a parent narrower than one card (500 * scale) the zoom drops further so the card fits instead of overflowing.
  const fit = useFitScale<HTMLDivElement>(500 * scale);
  return (
    <div ref={fit.ref} className="shrink-0" style={{ zoom: scale * fit.scale, width: 500 }}>
      {children}
    </div>
  );
}

/** Two-column dashboard of live agent widgets. */
export function AgentOverview({ toolActivity, timeSplit, tokenBudget, latency, transit, runWindow, scale = SCALE, className, style, ...rest }: AgentOverviewProps) {
  // Two columns of one card each (500 * scale); in a parent too narrow for two, auto-fit drops to one column (and a column
  // never exceeds its parent), so no breakpoint is needed whatever `scale` is.
  const col = 500 * scale;
  const columns: CSSProperties | undefined = scale === SCALE ? undefined : { gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${col}px), ${col}px))` };
  return (
    <div
      {...rest}
      style={{ maxWidth: 2 * col + 10, ...columns, ...style }}
      className={cn(
        "grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,381.5px),381.5px))] justify-center items-start gap-x-[0.625rem] gap-y-[0.5rem]",
        className,
      )}
    >
      <Cell scale={scale}>
        <ToolActivity {...toolActivity} />
      </Cell>
      <Cell scale={scale}>
        <AgentTimeSplit {...timeSplit} />
      </Cell>
      <Cell scale={scale}>
        <TokenBudget {...tokenBudget} />
      </Cell>
      <Cell scale={scale}>
        <LatencyRange {...latency} />
      </Cell>
      <Cell scale={scale}>
        <RunTransit {...transit} />
      </Cell>
      <Cell scale={scale}>
        <RunWindow {...runWindow} />
      </Cell>
    </div>
  );
}
