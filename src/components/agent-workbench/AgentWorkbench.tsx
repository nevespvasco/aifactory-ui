import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface WorkbenchFile {
  /** Stable id. */
  id: string;
  /** File name. */
  name: string;
  /** File-type mark. */
  icon?: ReactNode;
  /** Size or page count. */
  meta?: string;
}

export interface WorkbenchTool {
  /** Stable id. */
  id: string;
  /** Tool name. */
  name: string;
  /** Tool mark. */
  icon?: ReactNode;
  /** Scope of access ("Read & send · ryan@l…"). */
  description?: string;
  /** Most recent thing the assistant did with it. */
  lastAction?: string;
  /** When that was ("2h ago"). */
  lastTime?: string;
}

export interface WorkbenchStep {
  /** Stable id. */
  id: string;
  /** Short log line ("Reading budget-q4.xlsx"). */
  label: string;
  /** What the step touches; lights up the matching card and connector. */
  target?: { type: "user" } | { type: "file"; id: string } | { type: "tool"; id: string };
  /** Longer text shown on the tool card while it is being called. Defaults to `label`. */
  detail?: string;
}

/** Every UI text of the workbench, so it can be translated. Entries with values are functions. */
export interface AgentWorkbenchLabels {
  /** Accessible name of the whole map; `name` is the assistant name. */
  workbench: (name: string) => string;
  /** Accessible name of the request card; `name` is the user name. */
  request: (name: string) => string;
  /** Status chip once every step is done. */
  done: string;
  /** Status chip while the assistant works. */
  working: string;
  /** Accessible name of the live step log. */
  activity: string;
  /** Count under the files title, e.g. "3 files". */
  fileCount: (count: number) => string;
  /** Accessible name of the tool list. */
  tools: string;
  /** Tool chip while the assistant calls it. */
  calling: string;
  /** Tool chip when it is idle. */
  ready: string;
}

export interface AgentWorkbenchProps extends HTMLAttributes<HTMLDivElement> {
  /** Person who made the request. */
  user: { name: string; avatar?: ReactNode; message: string };
  /** The assistant in the middle. */
  assistant: { name: string; description?: string; icon?: ReactNode };
  /** Uploaded context. */
  files: { title: string; icon?: ReactNode; items: WorkbenchFile[] };
  /** Connected tools, left to right. */
  tools: WorkbenchTool[];
  /** What the assistant does, in order. */
  steps: WorkbenchStep[];
  /** Index of the step in progress (controlled). `steps.length` means everything is done. */
  activeStep?: number;
  /** Walks through the steps on its own. Only runs while `activeStep` is not set. */
  autoPlay?: boolean;
  /** Milliseconds per step during auto-play. */
  stepMs?: number;
  /** Called when the active step changes during auto-play. */
  onStepChange?: (index: number) => void;
  /** Log lines kept visible in the assistant card. */
  maxVisibleSteps?: number;
  /** Override any UI text. */
  labels?: Partial<AgentWorkbenchLabels>;
}

const defaultLabels: AgentWorkbenchLabels = {
  workbench: (name) => `${name} workbench`,
  request: (name) => `Request from ${name}`,
  done: "Done",
  working: "Working",
  activity: "Activity",
  fileCount: (n) => `${n} ${n === 1 ? "file" : "files"}`,
  tools: "Tools",
  calling: "Calling",
  ready: "Ready",
};

const IDLE = "#2e3d58";
const ACTIVE = "#4f7fe0";
const card = "rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card";
const tile = "flex shrink-0 items-center justify-center rounded-lg border border-line bg-[#19191b] text-fg";

function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" className={cn("animate-spin-slow", className)} aria-hidden>
      <circle cx="6" cy="6" r="4.8" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="1.4" />
      <path d="M6 1.2A4.8 4.8 0 0 1 10.8 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Short link between two neighbouring cards, with a port on each card edge. */
function Link({ active }: { active: boolean }) {
  return (
    <svg aria-hidden width="36" height="12" viewBox="0 0 36 12" fill="none" className="shrink-0 overflow-visible">
      <line x1="0" x2="36" y1="6" y2="6" stroke={active ? ACTIVE : IDLE} strokeWidth="1.5" className="transition-[stroke] duration-300" />
      {active && <line x1="0" x2="36" y1="6" y2="6" pathLength={100} stroke="#9cc0ff" strokeWidth="2" strokeLinecap="round" strokeDasharray="22 100" style={{ animation: "agent-workbench-flow 1s linear infinite" }} />}
      {[0, 36].map((cx) => (
        <circle key={cx} cx={cx} cy="6" r="3.25" fill="#1c1c1e" stroke={active ? ACTIVE : "#3a4d70"} strokeWidth="1.5" className="transition-[stroke] duration-300" />
      ))}
    </svg>
  );
}

/** Map of an assistant at work: the request, its live activity, uploaded files and the tools it calls. */
export function AgentWorkbench({
  user,
  assistant,
  files,
  tools,
  steps,
  activeStep: activeProp,
  autoPlay = false,
  stepMs = 2000,
  onStepChange,
  maxVisibleSteps = 3,
  labels: labelOverrides,
  className,
  ...props
}: AgentWorkbenchProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const playing = autoPlay && activeProp === undefined;
  const uid = useId();
  const [auto, setAuto] = useState(0);
  const cb = useRef(onStepChange);
  cb.current = onStepChange;

  useEffect(() => {
    if (!playing) return;
    setAuto(0);
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      if (i >= steps.length) return clearInterval(t);
      setAuto(i);
      cb.current?.(i);
    }, stepMs);
    return () => clearInterval(t);
  }, [playing, stepMs, steps.length]);

  const active = Math.max(0, Math.min(steps.length, playing ? auto : (activeProp ?? steps.length)));
  const current = steps[active];
  const done = active >= steps.length;
  const target = current?.target;
  const log = steps.slice(0, Math.min(steps.length, active + 1)).reverse().slice(0, maxVisibleSteps);

  // Geometry of the fan-out lines between the assistant and the tools.
  const rootRef = useRef<HTMLDivElement>(null);
  // Fixed-size map: below its design width (the three cards and their links) it shrinks with CSS zoom.
  const fit = useFitScale<HTMLDivElement>(804);
  const k = fit.scale;
  const assistantRef = useRef<HTMLDivElement>(null);
  const toolRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [geo, setGeo] = useState<{ w: number; h: number; y0: number; y1: number; from: number[]; to: number[] } | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const a = assistantRef.current;
    if (!root || !a) return;
    const measure = () => {
      // Rects are reported in zoomed (visual) px; the overlay is laid out in the zoomed space, so divide by the scale (1 at reference).
      const r = root.getBoundingClientRect();
      const ar = a.getBoundingClientRect();
      const to = toolRefs.current.slice(0, tools.length).map((el) => {
        const tr = el!.getBoundingClientRect();
        return (tr.left - r.left + tr.width / 2) / k;
      });
      const first = toolRefs.current[0]?.getBoundingClientRect();
      const from = to.map((c, i) => {
        const even = (ar.left - r.left + ((i + 1) * ar.width) / (tools.length + 1)) / k;
        return c > (ar.left - r.left + 24) / k && c < (ar.right - r.left - 24) / k ? c : even;
      });
      setGeo({ w: r.width / k, h: r.height / k, y0: (ar.bottom - r.top) / k, y1: ((first?.top ?? r.bottom) - r.top) / k, from, to });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    ro.observe(a);
    return () => ro.disconnect();
  }, [tools.length, k]);

  const fan = (i: number) => {
    if (!geo) return "";
    const a = geo.from[i]!;
    const b = geo.to[i]!;
    const mid = geo.y0 + (geo.y1 - geo.y0) / 2;
    const s = Math.sign(b - a);
    const r = Math.min(10, Math.abs(b - a) / 2);
    return `M${a} ${geo.y0}L${a} ${mid - r}Q${a} ${mid} ${a + s * r} ${mid}L${b - s * r} ${mid}Q${b} ${mid} ${b} ${mid + r}L${b} ${geo.y1}`;
  };

  return (
    <div {...props} ref={(el) => { rootRef.current = el; fit.ref.current = el; }} className={cn("relative w-[50.25rem] max-w-full", className)} style={{ ...props.style, ...fit.style }} role="group" aria-label={text.workbench(assistant.name)}>
      <style>{"@keyframes agent-workbench-flow{from{stroke-dashoffset:22}to{stroke-dashoffset:-100}}"}</style>

      <div className="flex items-center">
        <section aria-label={text.request(user.name)} className={cn(card, "w-[12.875rem] shrink-0 bg-[#19191b] p-[0.8125rem]")}>
          <div className="flex items-center gap-2">
            {user.avatar && <span className="flex size-[1.625rem] shrink-0 overflow-hidden rounded-full" aria-hidden>{user.avatar}</span>}
            <p className="truncate text-[0.8125rem] font-medium text-fg">{user.name}</p>
          </div>
          <p className="mt-[0.625rem] rounded-[0.625rem] border border-line bg-[#242426] px-[0.5625rem] py-[0.4375rem] text-[0.8125rem] leading-5 text-fg">{user.message}</p>
        </section>

        <Link active={target?.type === "user"} />

        <section ref={assistantRef} aria-labelledby={`${uid}-assistant`} className={cn(card, "w-[18.6875rem] shrink-0 p-[0.8125rem]")}>
          <div className="flex items-center gap-2">
            <span className={cn(tile, "size-[1.625rem] text-[0.8125rem]")} aria-hidden>{assistant.icon}</span>
            <div className="min-w-0 flex-1">
              <p id={`${uid}-assistant`} className="truncate text-[0.8125rem] font-medium leading-4 text-fg">{assistant.name}</p>
              {assistant.description && <p className="truncate text-[0.75rem] leading-4 text-[#8e8e90]">{assistant.description}</p>}
            </div>
            <span
              role="status"
              className={cn(
                "inline-flex h-[1.3125rem] shrink-0 items-center gap-[0.4375rem] rounded-[0.375rem] px-2 text-[0.75rem] font-medium transition-colors duration-300",
                done ? "bg-[#1f3329] text-[#74c696]" : "bg-[#222838] text-[#89b5ff]",
              )}
            >
              {done ? <Check className="size-[0.6875rem]" strokeWidth={2.5} aria-hidden /> : <Spinner className="size-[0.6875rem]" />}
              {done ? text.done : text.working}
            </span>
          </div>
          <ol
            aria-label={text.activity}
            aria-live="polite"
            className="mt-[0.5625rem] flex flex-col rounded-[0.625rem] border border-line bg-[#212123] px-[0.5625rem] py-[0.3125rem]"
            style={{ minHeight: maxVisibleSteps * 24 + 11 }}
          >
            {log.map((s, k) => {
              const running = k === 0 && !done;
              const t = s.target;
              const icon =
                t?.type === "tool" ? tools.find((x) => x.id === t.id)?.icon : t?.type === "file" ? files.icon : undefined;
              return (
                <li key={s.id} className="flex h-6 animate-slide-up items-center gap-[0.625rem]" style={{ animationDuration: "0.3s" }}>
                  <span className="flex w-[0.875rem] shrink-0 justify-center" aria-hidden>
                    {running ? <Spinner className="size-[0.8125rem] text-[#6b93e6]" /> : <Check className="size-[0.6875rem] text-[#6fcf97]" strokeWidth={2.25} />}
                  </span>
                  <span className={cn("min-w-0 flex-1 truncate text-[0.8125rem] transition-colors duration-300", running ? "text-[#e6e6e8]" : "text-[#929294]")}>
                    {s.label}
                  </span>
                  {icon && <span className="flex shrink-0 text-[0.8125rem] [&_svg]:size-[0.8125rem]" aria-hidden>{icon}</span>}
                </li>
              );
            })}
          </ol>
        </section>

        <Link active={target?.type === "file"} />

        <section aria-labelledby={`${uid}-files`} className={cn(card, "w-[14.1875rem] shrink-0 p-[0.8125rem] pb-[0.5625rem]")}>
          <div className="flex items-center gap-[0.625rem]">
            <span className={cn(tile, "size-[1.875rem] text-[1.125rem] [&_svg]:size-[1.125rem]")} aria-hidden>{files.icon}</span>
            <div className="min-w-0">
              <p id={`${uid}-files`} className="truncate text-[0.8125rem] font-medium leading-4 text-fg">{files.title}</p>
              <p className="text-[0.75rem] leading-4 text-[#8e8e90]">
                {text.fileCount(files.items.length)}
              </p>
            </div>
          </div>
          <ul className="-mx-[0.4375rem] mt-[0.4375rem]">
            {files.items.map((f) => {
              const hot = target?.type === "file" && target.id === f.id;
              return (
                <li
                  key={f.id}
                  aria-current={hot || undefined}
                  className={cn("flex h-7 items-center gap-[0.625rem] rounded-[0.375rem] px-[0.5625rem] transition-colors duration-300", hot && "bg-[#1b2740]")}
                >
                  <span className="flex shrink-0 text-[0.8125rem] [&_svg]:size-[0.8125rem]" aria-hidden>{f.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] text-fg">{f.name}</span>
                  {f.meta && <span className="shrink-0 text-[0.75rem] tabular-nums text-[#8e8e90]">{f.meta}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <ul className="mt-[4rem] flex gap-4" aria-label={text.tools}>
        {tools.map((t, i) => {
          const calling = target?.type === "tool" && target.id === t.id;
          return (
            <li
              key={t.id}
              ref={(el) => {
                toolRefs.current[i] = el;
              }}
              className={cn(card, "min-w-0 flex-1 bg-[#19191b] p-[0.8125rem] pb-[0.6875rem]")}
            >
              <div className="flex items-start gap-[0.625rem]">
                <span className={cn(tile, "size-[1.875rem] bg-[#1c1c1e] text-[1.0625rem] [&_svg]:size-[1.0625rem]")} aria-hidden>{t.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.8125rem] font-medium leading-4 text-fg">{t.name}</p>
                  {t.description && <p className="truncate text-[0.75rem] leading-4 text-[#929294]">{t.description}</p>}
                </div>
                <span
                  key={calling ? "calling" : "ready"}
                  className={cn(
                    "inline-flex h-[1.125rem] shrink-0 animate-fade-in items-center rounded-[0.3125rem] px-[0.375rem] text-[0.6875rem] font-medium",
                    calling ? "bg-[#212936] text-[#92b4fc]" : "bg-[#2a2a2c] text-[#bcbcbc]",
                  )}
                >
                  {calling ? text.calling : text.ready}
                </span>
              </div>
              <p key={calling ? "now" : "last"} className="mt-[0.625rem] flex h-[1.125rem] animate-fade-in items-center justify-between gap-3 text-[0.75rem]">
                <span className="truncate text-[#b3b3b5]">{calling ? (current!.detail ?? current!.label) : t.lastAction}</span>
                {!calling && t.lastTime && <span className="shrink-0 text-[#8e8e90]">{t.lastTime}</span>}
              </p>
            </li>
          );
        })}
      </ul>

      {geo && (
        <svg aria-hidden width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} fill="none" className="pointer-events-none absolute left-0 top-0 overflow-visible">
          {tools.map((t, i) => {
            const calling = target?.type === "tool" && target.id === t.id;
            const d = fan(i);
            return (
              <g key={t.id}>
                <path d={d} stroke={calling ? ACTIVE : IDLE} strokeWidth="1.5" className="transition-[stroke] duration-300" />
                {calling && (
                  <path d={d} pathLength={100} stroke="#9cc0ff" strokeWidth="2" strokeLinecap="round" strokeDasharray="22 100" style={{ animation: "agent-workbench-flow 1.1s linear infinite" }} />
                )}
                {[
                  [geo.from[i]!, geo.y0],
                  [geo.to[i]!, geo.y1],
                ].map(([cx, cy]) => (
                  <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.25" fill="#1c1c1e" stroke={calling ? ACTIVE : "#3a4d70"} strokeWidth="1.5" className="transition-[stroke] duration-300" />
                ))}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
