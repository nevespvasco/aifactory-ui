import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

/** Which details popover is open: the assistant, one file or one tool. */
export type WorkbenchOpen = { kind: "assistant" } | { kind: "file" | "tool"; id: string };

/** One label / value row of a details popover. */
export interface WorkbenchDetail {
  label: string;
  value: string;
}

export interface WorkbenchFile {
  /** Stable id. */
  id: string;
  /** File name. */
  name: string;
  /** File-type mark. */
  icon?: ReactNode;
  /** Size or page count. */
  meta?: string;
  /** Rows of the popover opened by clicking the file. */
  details?: WorkbenchDetail[];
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
  /** Rows of the popover opened by clicking the tool. */
  details?: WorkbenchDetail[];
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
  /** Accessible name of a card's details popover (and of the button that opens it). */
  details: (name: string) => string;
  /** Chip of a file while the assistant reads it. */
  reading: string;
  /** Rows the assistant popover adds to the ones given in `assistant.details`. */
  now: string;
  steps: string;
  stepsDone: (count: number) => string;
  toolsUsed: string;
  toolsUsedCount: (used: number, total: number) => string;
  /** Footer of a tool popover. */
  thisRequest: string;
  notCalled: string;
  callingNow: string;
}

export interface AgentWorkbenchProps extends HTMLAttributes<HTMLDivElement> {
  /** Person who made the request. */
  user: { name: string; avatar?: ReactNode; message: string };
  /** The assistant in the middle. */
  assistant: { name: string; description?: string; icon?: ReactNode; details?: WorkbenchDetail[] };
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
  /** Milliseconds before the first step during auto-play. */
  startDelayMs?: number;
  /** Open details popover (controlled); `null` closes it. */
  open?: WorkbenchOpen | null;
  /** Called when a popover opens or closes. */
  onOpenChange?: (open: WorkbenchOpen | null) => void;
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
  activity: "What it does",
  fileCount: (n) => `${n} ${n === 1 ? "file" : "files"}`,
  tools: "Tools",
  calling: "Calling",
  ready: "Ready",
  details: (name) => `${name} – details`,
  reading: "Reading",
  now: "Now",
  steps: "Steps",
  stepsDone: (n) => `${n} done`,
  toolsUsed: "Tools used",
  toolsUsedCount: (used, total) => `${used} of ${total}`,
  thisRequest: "This request",
  notCalled: "Not called yet",
  callingNow: "Calling now",
};

const IDLE = "rgb(77 141 255 / 0.28)";
const ACTIVE = "rgb(77 141 255 / 0.85)";
const PORT_IDLE = "rgb(77 141 255 / 0.34)";
const card = "rounded-xl bg-surface ring-card-soft transition-[box-shadow] duration-300 ease-[ease]";
const cardHover = "hover:ring-card-strong";
const tile = "flex shrink-0 items-center justify-center bg-surface text-white/62 ring-card-soft";
const panel = "bg-white/4 ring-inset-soft";

function Spinner({ className, seconds = 0.9 }: { className?: string; seconds?: number }) {
  return (
    <svg viewBox="0 0 12 12" className={cn("animate-spin", className)} style={{ animationDuration: `${seconds}s`, animationTimingFunction: "linear" }} aria-hidden>
      <circle cx="6" cy="6" r="4.8" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="1.4" />
      <path d="M6 1.2A4.8 4.8 0 0 1 10.8 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** Nine dots that breathe in a diagonal wave while the assistant works. */
function Dots({ working }: { working: boolean }) {
  return (
    <span aria-hidden className="grid grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn("size-[3px] rounded-[1px] bg-[#4d8dff]/85", working && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
          style={working ? { animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` } : undefined}
        />
      ))}
    </span>
  );
}

/** Link between two neighbouring cards, with a port on each card edge. */
function LinkLine({ x1, x2, y, active }: { x1: number; x2: number; y: number; active: boolean }) {
  return (
    <g>
      <line x1={x1} x2={x2} y1={y} y2={y} stroke={active ? ACTIVE : IDLE} strokeWidth="1.5" className="transition-[stroke] duration-300" />
      {active && <line x1={x1} x2={x2} y1={y} y2={y} pathLength={100} stroke="#9cc0ff" strokeWidth="2" strokeLinecap="round" strokeDasharray="22 100" style={{ animation: "agent-workbench-flow 1s linear infinite" }} />}
      {[x1, x2].map((cx) => (
        <circle key={cx} cx={cx} cy={y} r="3.25" className="fill-surface transition-[stroke] duration-300" stroke={active ? ACTIVE : PORT_IDLE} strokeWidth="1.5" />
      ))}
    </g>
  );
}

function Details({ rows, className }: { rows: WorkbenchDetail[]; className?: string }) {
  return (
    <dl className={cn("mx-3 mt-[11px] rounded-[8px] px-[10px] py-1", panel, className)}>
      {rows.map((r) => (
        <div key={r.label} className="flex h-6 items-center justify-between gap-3 text-[12px]">
          <dt className="text-white/50 light:text-black/60">{r.label}</dt>
          <dd className="truncate text-white/90">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const popover =
  "absolute z-20 animate-[ui-in_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-xl bg-[#232326] pb-3 pt-3 shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_16px_40px_-8px_rgb(0_0_0/0.7)] [--in-scale:0.97] [--in-y:-4px]";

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
  startDelayMs = 0,
  open: openProp,
  onOpenChange,
  onStepChange,
  maxVisibleSteps = 3,
  labels: labelOverrides,
  className,
  ...props
}: AgentWorkbenchProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const playing = autoPlay && activeProp === undefined;
  const uid = useId();
  const [auto, setAuto] = useState<number>(() => (startDelayMs > 0 ? -1 : 0));
  const cb = useRef(onStepChange);
  cb.current = onStepChange;
  type Open = WorkbenchOpen;
  const [open, setOpen] = useControllableState<WorkbenchOpen | null>({ value: openProp, defaultValue: null, onChange: onOpenChange });
  const isOpen = (kind: Open["kind"], id?: string) => open?.kind === kind && (kind === "assistant" || (open as { id: string }).id === id);
  const toggle = (next: Open) => setOpen((o) => (o && o.kind === next.kind && (next.kind === "assistant" || (o as { id: string }).id === (next as { id: string }).id) ? null : next));

  useEffect(() => {
    if (!playing) return;
    setAuto(startDelayMs > 0 ? -1 : 0);
    let i = startDelayMs > 0 ? -1 : 0;
    let interval: ReturnType<typeof setInterval> | undefined;
    const advance = () => {
      i += 1;
      if (i >= steps.length) {
        if (interval) clearInterval(interval);
        return;
      }
      setAuto(i);
      cb.current?.(i);
    };
    const first = setTimeout(() => {
      advance();
      interval = setInterval(advance, stepMs);
    }, startDelayMs > 0 ? startDelayMs : stepMs);
    return () => {
      clearTimeout(first);
      if (interval) clearInterval(interval);
    };
  }, [playing, stepMs, startDelayMs, steps.length]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!(e.target as Element | null)?.closest?.("[data-workbench-open]")) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const active = Math.max(playing ? -1 : 0, Math.min(steps.length, playing ? auto : (activeProp ?? steps.length)));
  const current = steps[active];
  const done = active >= steps.length;
  const target = current?.target;
  const log = active < 0 ? [] : steps.slice(0, Math.min(steps.length, active + 1)).reverse().slice(0, maxVisibleSteps);
  const doneCount = Math.max(0, Math.min(steps.length, active));
  const toolsUsed = new Set(steps.slice(0, doneCount).flatMap((s) => (s.target?.type === "tool" ? [s.target.id] : []))).size;

  // Geometry of the fan-out lines between the assistant and the tools.
  const rootRef = useRef<HTMLDivElement>(null);
  // Fixed-size map: below its design width (the three cards and their links) it shrinks with CSS zoom.
  const fit = useFitScale<HTMLDivElement>(804);
  const k = fit.scale;
  const assistantRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLElement>(null);
  const filesRef = useRef<HTMLElement>(null);
  const toolRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [geo, setGeo] = useState<{ w: number; h: number; y0: number; y1: number; from: number[]; to: number[]; link: { y: number; a: [number, number]; b: [number, number] } } | null>(null);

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
      const ur = userRef.current?.getBoundingClientRect();
      const fr = filesRef.current?.getBoundingClientRect();
      const link = {
        y: (ar.top + ar.height / 2 - r.top) / k,
        a: [((ur?.right ?? ar.left) - r.left) / k, (ar.left - r.left) / k] as [number, number],
        b: [(ar.right - r.left) / k, ((fr?.left ?? ar.right) - r.left) / k] as [number, number],
      };
      setGeo({ link, w: r.width / k, h: r.height / k, y0: (ar.bottom - r.top) / k, y1: ((first?.top ?? r.bottom) - r.top) / k, from, to });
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

  const header = (icon: ReactNode, tileClass: string, name: string, sub: string | undefined, id?: string, chip?: ReactNode, gap = 10) => (
    <div className="flex items-center" style={{ gap }}>
      <span className={cn(tile, tileClass)} aria-hidden>{icon}</span>
      <div className="min-w-0 flex-1">
        <b id={id} className="block truncate text-[13px] font-medium leading-4 text-white">{name}</b>
        {sub && <p className="truncate text-[12px] leading-[15px] text-white/50 light:text-black/60">{sub}</p>}
      </div>
      {chip}
    </div>
  );

  const assistantRows: WorkbenchDetail[] = [
    ...(assistant.details ?? []),
    { label: text.now, value: done ? text.done : (current?.label ?? "—") },
    { label: text.steps, value: text.stepsDone(doneCount) },
    { label: text.toolsUsed, value: text.toolsUsedCount(toolsUsed, tools.length) },
  ];
  const assistantName = text.details(assistant.name);

  return (
    <div {...props} ref={(el) => { rootRef.current = el; fit.ref.current = el; }} className={cn("relative w-[50.25rem] max-w-full tabular-nums", className)} style={{ ...props.style, ...fit.style }} role="group" aria-label={text.workbench(assistant.name)}>
      <style>{"@keyframes agent-workbench-flow{from{stroke-dashoffset:22}to{stroke-dashoffset:-100}}"}</style>

      <div className="flex items-center">
        <section ref={userRef} aria-label={text.request(user.name)} className={cn(card, "w-[12.875rem] shrink-0 px-[14px] pb-[14px] pt-3")}>
          <div className="flex h-[26px] items-center gap-2">
            {user.avatar && <span className="flex size-[26px] shrink-0 overflow-hidden rounded-[50px] bg-surface shadow-[0_0_0_0.5px_rgb(0_0_0/0.08)]" aria-hidden>{user.avatar}</span>}
            <p className="truncate text-[13px] font-medium text-white">{user.name}</p>
          </div>
          <p className={cn("mt-[10px] rounded-[4px] px-[10px] py-2", panel)}>
            <span className="block text-[13px] leading-5 text-white/90">{user.message}</span>
          </p>
        </section>

        <span className="w-9 shrink-0" aria-hidden />

        <section
          ref={assistantRef}
          aria-labelledby={`${uid}-assistant`}
          data-workbench-open=""
          className={cn(card, cardHover, "relative w-[18.6875rem] shrink-0 px-[14px] pb-[14px] pt-3")}
        >
          {header(
            assistant.icon ?? <Dots working={!done} />,
            "size-[26px] rounded-[7px]",
            assistant.name,
            assistant.description,
            `${uid}-assistant`,
            <span
              role="status"
              className={cn(
                "inline-flex h-[21px] shrink-0 items-center gap-[5.5px] rounded-[6px] px-2 text-[12px] font-medium transition-colors duration-300",
                done ? "bg-[#5fc88a]/12 text-[#77d09c]" : "bg-[#4d8dff]/12 text-[#8ab4ff]",
              )}
            >
              {done ? <Check className="size-[13.5px]" strokeWidth={2.5} aria-hidden /> : <Spinner className="size-[13.5px]" />}
              {done ? text.done : text.working}
            </span>,
            8,
          )}
          <ol
            aria-label={text.activity}
            aria-live="polite"
            className={cn("mt-[11px] flex flex-col rounded-[8px] px-[10px] py-[6px]", panel)}
            style={{ minHeight: maxVisibleSteps * 24 + 12 }}
          >
            {log.map((s, n) => {
              const running = n === 0 && !done;
              const t = s.target;
              const icon =
                t?.type === "tool" ? tools.find((x) => x.id === t.id)?.icon : t?.type === "file" ? (files.items.find((x) => x.id === t.id)?.icon ?? files.icon) : undefined;
              return (
                <li key={s.id} className="flex h-6 animate-[ui-in_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center gap-2 [--in-y:-8px]">
                  <span className="flex w-4 shrink-0 items-center justify-center" aria-hidden>
                    {running ? (
                      <i className="size-[13.5px] animate-[spin_0.8s_linear_infinite] rounded-full border border-[#4d8dff]/85 border-t-[#4d8dff]/20" />
                    ) : (
                      <Check className="size-3 text-[#77d09c]" strokeWidth={2.25} />
                    )}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-[13px]",
                      running
                        ? "animate-[ui-shine_2s_linear_infinite] bg-[linear-gradient(90deg,rgba(255,255,255,0.9)_0px,rgba(255,255,255,0.9)_calc(50%-24px),#fff_50%,rgba(255,255,255,0.9)_calc(50%+24px),rgba(255,255,255,0.9)_100%)] bg-[length:200%_100%] bg-clip-text text-white/90 [-webkit-text-fill-color:transparent]"
                        : "text-white/50 light:text-black/60",
                    )}
                  >
                    {s.label}
                  </span>
                  {icon && <span className="flex shrink-0 text-white/90 [&_svg]:size-[13px]" aria-hidden>{icon}</span>}
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            aria-label={assistantName}
            aria-haspopup="dialog"
            aria-expanded={isOpen("assistant")}
            onClick={() => toggle({ kind: "assistant" })}
            className="absolute inset-0 rounded-xl outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-[#4d8dff]/60"
          />
          {isOpen("assistant") && (
            <div role="dialog" aria-label={assistantName} className={cn(popover, "inset-x-0 top-full mt-2")}>
              <div className="px-[14px]">{header(assistant.icon ?? <Dots working={!done} />, "size-[30px] rounded-[8px]", assistant.name, assistant.description)}</div>
              <Details rows={assistantRows} />
            </div>
          )}
        </section>

        <span className="w-9 shrink-0" aria-hidden />

        <section ref={filesRef} aria-labelledby={`${uid}-files`} className={cn(card, open?.kind === "file" && "ring-card-strong", "w-[14.1875rem] shrink-0 px-[10px] pb-[10px] pt-3")}>
          <div className="px-1">{header(files.icon, "size-[30px] rounded-[8px] [&_svg]:h-[15px] [&_svg]:w-[18px]", files.title, text.fileCount(files.items.length), `${uid}-files`)}</div>
          <ul className="mt-[9px]">
            {files.items.map((f) => {
              const hot = target?.type === "file" && target.id === f.id;
              const opened = isOpen("file", f.id);
              const name = text.details(f.name);
              return (
                <li key={f.id} data-workbench-open="" className="relative">
                  <button
                    type="button"
                    aria-label={text.details(f.meta ? `${f.name} ${f.meta}` : f.name)}
                    aria-haspopup="dialog"
                    aria-expanded={opened}
                    aria-current={hot || undefined}
                    onClick={() => toggle({ kind: "file", id: f.id })}
                    className={cn(
                      "flex h-7 w-full items-center gap-[8.5px] rounded-[6px] pl-[28px] pr-[4.5px] text-left outline-none transition-colors duration-[240ms] ease-[ease] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-[#4d8dff]/60",
                      opened ? "bg-white/4" : hot ? "bg-[#4d8dff]/12" : "hover:bg-white/4",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate text-[13px] text-white/90">{f.name}</span>{" "}
                    {f.meta && <span className="shrink-0 text-[12px] text-white/50 light:text-black/60">{f.meta}</span>}
                  </button>
                  {/* Outside the button: brand icons may carry letters, which would count as visible text of the control. */}
                  <span className="pointer-events-none absolute left-[4.5px] top-0 flex h-7 shrink-0 items-center text-white/62 [&_svg]:size-[15px]" aria-hidden>{f.icon}</span>
                  {opened && (
                    <div role="dialog" aria-label={name} className={cn(popover, "left-[-10px] top-[34px] w-[227px]")}>
                      <div className="px-[14px]">
                        {header(f.icon, "size-[30px] rounded-[8px] [&_svg]:size-[17px]", f.name, f.meta, undefined,
                          hot && <span className="inline-flex h-[18px] items-center rounded-[5px] bg-[#4d8dff]/12 px-[6px] text-[11px] font-medium text-[#8ab4ff]">{text.reading}</span>)}
                      </div>
                      {f.details && <Details rows={f.details} />}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <ul className="mt-[4rem] flex gap-4" aria-label={text.tools}>
        {tools.map((t, i) => {
          const calling = target?.type === "tool" && target.id === t.id;
          const opened = isOpen("tool", t.id);
          const name = text.details(t.name);
          const chip = (
            <span
              key={calling ? "calling" : "ready"}
              className={cn(
                "inline-flex h-[18px] shrink-0 items-center rounded-[5px] px-[6px] text-[11px] font-medium",
                calling ? "bg-[#4d8dff]/12 text-[#8ab4ff]" : "bg-white/7 text-white/62",
              )}
            >
              {calling ? text.calling : text.ready}
            </span>
          );
          return (
            <li
              key={t.id}
              ref={(el) => {
                toolRefs.current[i] = el;
              }}
              data-workbench-open=""
              className={cn(card, cardHover, "relative min-w-0 flex-1 px-[14px] pb-[15px] pt-3")}
            >
              <div className="flex items-start">
                <div className="mr-[14px] min-w-0 flex-1">{header(t.icon, "size-[30px] rounded-[8px] [&_svg]:size-[17px]", t.name, t.description)}</div>
                {chip}
              </div>
              <p className="mt-[13px] flex items-center justify-between gap-3 text-[12px] leading-[15px]">
                <span className="truncate text-white/62">{calling ? (current!.detail ?? current!.label) : t.lastAction}</span>
                {!calling && t.lastTime && <span className="shrink-0 text-white/50 light:text-black/60">{t.lastTime}</span>}
              </p>
              <button
                type="button"
                aria-label={name}
                aria-haspopup="dialog"
                aria-expanded={opened}
                onClick={() => toggle({ kind: "tool", id: t.id })}
                className="absolute inset-0 rounded-xl outline-none focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-[#4d8dff]/60"
              />
              {opened && (
                <div role="dialog" aria-label={name} className={cn(popover, "inset-x-0 top-full mt-2 pb-[17px]")}>
                  <div className="px-[14px]">{header(t.icon, "size-[30px] rounded-[8px] [&_svg]:size-[17px]", t.name, t.description, undefined, chip)}</div>
                  {t.details && <Details rows={t.details} />}
                  <p className="mx-[14px] mt-[11px] text-[12px] leading-[15px] text-white/50 light:text-black/60">{text.thisRequest}</p>
                  <p className="mx-[14px] mt-2 text-[12px] leading-[15px] text-white/50 light:text-black/60">{calling ? text.callingNow : text.notCalled}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {geo && (
        <svg aria-hidden width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} fill="none" className="pointer-events-none absolute left-0 top-0 overflow-visible">
          <LinkLine x1={geo.link.a[0]} x2={geo.link.a[1]} y={geo.link.y} active={target?.type === "user"} />
          <LinkLine x1={geo.link.b[0]} x2={geo.link.b[1]} y={geo.link.y} active={target?.type === "file"} />
        </svg>
      )}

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
                  <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.25" className="fill-surface transition-[stroke] duration-300" stroke={calling ? ACTIVE : PORT_IDLE} strokeWidth="1.5" />
                ))}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
