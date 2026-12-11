/**
 * Screen: agent executions (Northwind). Live Gantt of jobs on a scrolling time axis (now line fixed), with a detail
 * panel that follows the newest job: steps, handoffs and an approval box when a job needs you.
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,badge}, lucide-react.
 */
import { useState } from "react";
import { Check, ChevronLeft, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Badge } from "@/components/badge";
import { AgentFrame, DetailPanel, navSection } from "../_shared/agent-frame";
import { Caption, GlyphTile, KeyValue, PixelGlyph } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export interface ExecJob {
  id: string;
  name: string;
  /** Glyph colour. */
  color: string;
  glyph: string[];
  /** Start, in seconds on the clock axis. */
  start: number;
  /** Expected duration in seconds. Omit for a job that blocks until approved. */
  duration?: number;
  /** The job stops at `start` and waits for the user. */
  needsYou?: boolean;
  detail?: {
    agent: string;
    trigger: string;
    cost: string;
    tokens: string;
    steps: string[];
    /** Name of the job that handed this one over. */
    handoffFrom?: string;
    approval?: string;
  };
}

export interface AgentExecutionsScreenProps {
  title: string;
  jobs: ExecJob[];
  /** Clock value (seconds) at load. 0 = 11:47:00. */
  startTime: number;
  /** Clock value where the simulation stops. */
  endTime: number;
  /** Simulated seconds per real second. */
  speed?: number;
  autoPlay?: boolean;
  labels: {
    live: string;
    runNow: string;
    now: string;
    inSeconds: (n: number) => string;
    needsYou: string;
    running: string;
    started: string;
    took: string;
    soFar: (s: number) => string;
    trigger: string;
    cost: string;
    steps: string;
    handoffs: string;
    ago: (s: number) => string;
    reject: string;
    approve: string;
  };
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
}

const PX = 8.53; // native px per second
const NOW_X = 648; // now line, native px from the card's left edge
const hms = (s: number) => {
  const t = Math.floor(s);
  return `11:${String(47 + Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
const hex = (c: string, a: number) => `${c}${Math.round(a * 255).toString(16).padStart(2, "0")}`;

/** Agent executions screen. */
export function AgentExecutionsScreen({ title, jobs, startTime, endTime, speed = 1.43, autoPlay = true, labels, onApprove, onReject }: AgentExecutionsScreenProps) {
  const now = useSimClock(autoPlay, startTime, speed, endTime);
  const [picked, setPicked] = useState<string | null>(null);
  const [decided, setDecided] = useState<Record<string, "approved" | "rejected">>({});
  const visible = jobs.filter((j) => j.start - 1 <= now);
  const blocked = visible.find((j) => j.needsYou && j.start <= now && !decided[j.id]);
  const newest = blocked ?? [...visible].reverse().find((j) => j.start <= now) ?? visible[0];
  const sel = (picked && visible.find((j) => j.id === picked)) || newest;
  const x = (s: number) => NOW_X + (s - now) * PX;
  const ticks = Array.from({ length: 12 }, (_, i) => Math.floor(now / 10) * 10 - 40 + i * 10);

  const progress = (j: ExecJob) => (j.duration ? Math.min(1, Math.max(0, (now - j.start) / j.duration)) : 0);
  const state = (j: ExecJob): "pending" | "running" | "done" | "needs" =>
    j.start > now ? "pending" : j.needsYou && !decided[j.id] ? "needs" : j.duration && now >= j.start + j.duration ? "done" : "running";

  const d = sel?.detail;
  const selState = sel ? state(sel) : "pending";
  const prog = sel ? progress(sel) : 0;
  const nStep = d?.steps.length ?? 3;
  const done = selState === "needs" ? 1 : Math.min(nStep, Math.floor(prog * nStep));

  return (
    <AgentFrame
      brand="Northwind"
      activeId="Executions"
      nav={[navSection("a", ["Overview", "Agents", "Executions", "Workflows", "Tools"])]}
      asideWidth={366}
      aside={
        sel && (
          <DetailPanel tab={sel.name} tabIcon={<PixelGlyph pattern={sel.glyph} color={sel.color} />}>
            <div className="flex items-center gap-3">
              <GlyphTile className="size-7"><PixelGlyph pattern={sel.glyph} color={sel.color} /></GlyphTile>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[0.9375rem] font-medium text-fg">{sel.name}</div>
                {d && <div className="truncate text-[0.8125rem] text-muted">{d.agent}</div>}
              </div>
              <Badge variant={selState === "needs" ? "warning" : "info"}>{selState === "needs" ? labels.needsYou : labels.running}</Badge>
            </div>
            {d && (
              <>
                <div className="mt-4">
                  <KeyValue label={labels.started}>
                    {hms(sel.start)} <span className="text-[#909096]">{labels.ago(Math.max(0, Math.round(now - sel.start)))}</span>
                  </KeyValue>
                  <KeyValue label={labels.took}>{labels.soFar(Math.max(0, Math.round(now - sel.start)))}</KeyValue>
                  <KeyValue label={labels.trigger}>{d.trigger}</KeyValue>
                  <KeyValue label={labels.cost}>
                    {d.cost} <span className="text-[0.8125rem] text-[#909096]">{d.tokens}</span>
                  </KeyValue>
                </div>
                {selState === "needs" && d.approval && (
                  <div className="mt-3 rounded-lg border border-warning/30 bg-warning-bg p-3 text-[0.875rem] leading-5 text-warning">
                    {d.approval}
                    <div className="mt-2 flex justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => { setDecided((p) => ({ ...p, [sel.id]: "rejected" })); onReject?.(sel.id); }}>{labels.reject}</Button>
                      <Button variant="primary" size="sm" leadingIcon={<Check />} onClick={() => { setDecided((p) => ({ ...p, [sel.id]: "approved" })); onApprove?.(sel.id); }}>{labels.approve}</Button>
                    </div>
                  </div>
                )}
                <Caption className="mt-4" count={`${done}/${nStep}`}>{labels.steps}</Caption>
                <ol className="mt-2 flex flex-col gap-0.5">
                  {d.steps.map((s, i) => {
                    const st = i < done ? "done" : i === done ? (selState === "needs" ? "needs" : "run") : "todo";
                    return (
                      <li key={s} className="flex h-8 items-center gap-2.5 px-1 text-[0.875rem]">
                        <span
                          className={cn(
                            "size-2 rounded-full border",
                            st === "done" && "border-muted bg-muted",
                            st === "run" && "border-info",
                            st === "needs" && "border-warning bg-warning",
                            st === "todo" && "border-line-strong",
                          )}
                        />
                        <span className={cn("flex-1", st === "todo" ? "text-[#909096]" : "text-fg")}>{s}</span>
                        {st === "run" && <span className="text-[0.8125rem] text-info">{labels.running}</span>}
                        {st === "needs" && <span className="text-[0.8125rem] text-warning">{labels.needsYou}</span>}
                      </li>
                    );
                  })}
                </ol>
                {d.handoffFrom && (
                  <>
                    <Caption className="mt-4">{labels.handoffs}</Caption>
                    <div className="mt-2 flex h-8 items-center gap-2 px-1 text-[0.875rem] text-fg">
                      <ChevronLeft className="size-3.5 text-[#909096]" />
                      <span className="flex-1 truncate">{d.handoffFrom}</span>
                      <Check className="size-3.5 text-[#909096]" />
                    </div>
                  </>
                )}
              </>
            )}
          </DetailPanel>
        )
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center justify-between px-5">
          <span className="text-[0.875rem] font-medium text-fg">{title}</span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[0.875rem] text-muted">
              <span className="size-1.5 rounded-full bg-success" />
              {labels.live}
            </span>
            <Button variant="secondary" size="sm" leadingIcon={<Play />}>{labels.runNow}</Button>
          </div>
        </header>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div className="absolute inset-y-0 left-0 right-0 overflow-hidden" style={{ left: 280 }} aria-hidden>
            {ticks.map((t) => (
              <div key={t} className="absolute inset-y-0 border-l border-dashed border-white/[0.06]" style={{ left: x(t) - 280 }}>
                <span className="absolute left-0 top-[1rem] -translate-x-1/2 whitespace-nowrap text-[0.8125rem] text-[#909096]">{hms(t)}</span>
              </div>
            ))}
          </div>
          <div className="relative pt-[2.75rem]" role="list">
            {visible.map((j) => {
              const st = state(j);
              const dur = j.duration ?? Math.max(0, now - j.start);
              const left = x(j.start);
              const w = j.duration ? dur * PX : Math.max(20, (now - j.start) * PX);
              const p = progress(j);
              return (
                <div
                  key={j.id}
                  role="listitem"
                  className={cn("relative flex h-[2.125rem] cursor-pointer items-center hover:bg-white/[0.03]", sel?.id === j.id && "bg-white/[0.035]")}
                  onClick={() => setPicked(j.id)}
                >
                  <button type="button" onClick={() => setPicked(j.id)} className="flex items-center gap-2.5 px-3 text-[0.875rem] text-fg" style={{ width: 280 }}>
                    <GlyphTile className="size-6"><PixelGlyph pattern={j.glyph} color={j.color} /></GlyphTile>
                    <span className="truncate">{j.name}</span>
                  </button>
                  <div className="absolute inset-y-0 overflow-hidden" style={{ left: 280, right: 0 }}>
                    <div className="absolute top-1/2 flex -translate-y-1/2 items-center" style={{ left: left - 280 }}>
                      <div
                        className={cn("relative h-[0.875rem] overflow-hidden rounded-[0.3125rem] border", st === "pending" && "border-dashed")}
                        style={{
                          width: w,
                          borderColor: st === "needs" ? hex("#f5a524", 0.8) : st === "pending" ? "#ffffff22" : hex(j.color, 0.45),
                          background: st === "pending" ? "transparent" : st === "needs" ? hex("#f5a524", 0.28) : hex(j.color, 0.2),
                        }}
                      >
                        {st === "running" && <div className="absolute inset-y-0 left-0" style={{ width: `${p * 100}%`, background: hex(j.color, 0.55) }} />}
                      </div>
                      <span
                        className={cn("ml-2 whitespace-nowrap text-[0.8125rem]", st === "running" ? "text-info" : st === "needs" ? "text-warning" : "rounded-md bg-white/[0.04] px-1.5 text-muted")}
                      >
                        {st === "running" ? `${Math.round(p * 100)}%` : st === "needs" ? labels.needsYou.toLowerCase() : st === "pending" ? (j.start - now < 0.5 ? labels.now : labels.inSeconds(Math.ceil(j.start - now))) : `${Math.round(dur)}s`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pointer-events-none absolute bottom-0 top-[2.5rem]" style={{ left: NOW_X }}>
            <span className="absolute -left-[0.1875rem] -top-[0.1875rem] size-[0.4375rem] rounded-full bg-info" />
            <span className="block h-full w-px bg-info" />
          </div>
        </div>
      </div>
    </AgentFrame>
  );
}
