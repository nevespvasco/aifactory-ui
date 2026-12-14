import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** Where the model is on its way to being usable. */
export type ModelPullStage = "pull" | "verify" | "load" | "ready";

export interface ModelPullModel {
  /** Model name, e.g. "Qwen 2.5 Coder 7B". */
  name: string;
  /** Second line. Defaults to the total size of the files. */
  detail?: string;
  /** Model mark shown in the tile. */
  icon?: ReactNode;
}

export interface ModelPullFile {
  /** Stable id, used as the key of `received`. */
  id: string;
  /** File kind, e.g. "Weights". */
  name: string;
  /** Shard number and count, shown as a chip (e.g. 1 of 3). */
  part?: { index: number; count: number };
  /** Small icon before the name. */
  icon?: ReactNode;
  /** Size in bytes. */
  size: number;
  /** autoPlay only: bytes per second this file downloads at on its own. Without it the file shares `bandwidth`. */
  rate?: number;
  /** autoPlay only: share of `bandwidth` this file gets next to the other active files. Defaults to 1. */
  weight?: number;
  /** autoPlay only: ms after mount before this file starts. */
  startAfter?: number;
}

/** Every piece of UI text, so the card can be translated. */
export interface ModelPullLabels {
  /** Accessible name of the card. */
  card: string;
  /** Status pill text. */
  status: (stage: ModelPullStage, percent: number) => string;
  /** Shard chip. */
  part: (index: number, count: number) => string;
  /** Read-out after a file name while it downloads. */
  fileProgress: (percent: number, size: string) => string;
  /** Read-out after a file name once it is in. */
  fileDone: string;
  /** Downloaded / total. */
  received: (received: string, size: string) => string;
  /** Name of each stage in the footer. */
  stages: Record<ModelPullStage, string>;
  /** Accessible name of the stage list. */
  stageList: string;
  /** Download speed. */
  speed: (perSecond: string) => string;
  /** Time left. */
  left: (time: string) => string;
  /** Shown when there are no files. */
  empty: string;
}

export interface ModelPullProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** The model being pulled. */
  model: ModelPullModel;
  /** Files of the model, top to bottom. */
  files: ModelPullFile[];
  /** Bytes received per file id (controlled). */
  received?: Record<string, number>;
  /** Bytes received per file id on mount (uncontrolled). Missing files start at 0. */
  defaultReceived?: Record<string, number>;
  /** Called with every change of the received bytes. */
  onReceivedChange?: (received: Record<string, number>) => void;
  /** Current stage (controlled). */
  stage?: ModelPullStage;
  /** Stage on mount (uncontrolled). */
  defaultStage?: ModelPullStage;
  /** Called when the stage changes. */
  onStageChange?: (stage: ModelPullStage) => void;
  /** Download speed in bytes per second; also gives the time left. */
  speed?: number;
  /** autoPlay only: bytes per second shared by the active files without a `rate`. Defaults to `speed`. */
  bandwidth?: number;
  /** Plays the download (and the stages after it) by itself while uncontrolled. */
  autoPlay?: boolean;
  /** Milliseconds between two progress updates of the demo. */
  tickMs?: number;
  /** Locale for numbers. */
  locale?: string;
  /** Formats a byte count. */
  formatBytes?: (bytes: number) => string;
  /** Override any UI text. */
  labels?: Partial<ModelPullLabels>;
}

const STAGES: ModelPullStage[] = ["pull", "verify", "load", "ready"];

const defaultLabels: ModelPullLabels = {
  card: "Model pull",
  status: (stage, pct) => (stage === "pull" ? `Pulling ${pct}%` : stage === "verify" ? "Verifying" : stage === "load" ? "Loading" : "Ready"),
  part: (i, n) => `${i} of ${n}`,
  fileProgress: (pct, size) => `, ${pct}% of ${size}`,
  fileDone: ", done",
  received: (r, s) => `${r} / ${s}`,
  stages: { pull: "Pull", verify: "Verify", load: "Load", ready: "Ready" },
  stageList: "Stages",
  speed: (s) => `${s}/s`,
  left: (time) => `${time} left`,
  empty: "No files",
};

const UNITS = ["B", "KB", "MB", "GB", "TB"];
const bytesIn = (locale?: string) => (b: number) => {
  let v = b, u = 0;
  while (v >= 1000 && u < UNITS.length - 1) { v /= 1000; u++; }
  if (Math.round(v * 10) / 10 >= 1000 && u < UNITS.length - 1) { v /= 1000; u++; }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: v >= 100 ? 0 : 1 }).format(v)} ${UNITS[u]}`;
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 14 14" fill="none" aria-hidden className={cn("size-[13.5px] shrink-0 animate-[ui-model-pull-spin_0.9s_linear_infinite] motion-reduce:animate-none", className)}>
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
      <path d="M7 1.5a5.5 5.5 0 0 1 5.5 5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** A local model download: per-file progress, overall status and the stages until it is ready. */
export function ModelPull({
  model,
  files,
  received: receivedProp,
  defaultReceived,
  onReceivedChange,
  stage: stageProp,
  defaultStage = "pull",
  onStageChange,
  speed = 0,
  bandwidth,
  autoPlay = false,
  tickMs = 120,
  locale,
  formatBytes,
  labels: labelOverrides,
  className,
  ...rest
}: ModelPullProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const fmt = formatBytes ?? bytesIn(locale);
  const [received, setReceived] = useControllableState<Record<string, number>>({
    value: receivedProp,
    defaultValue: defaultReceived ?? {},
    onChange: onReceivedChange,
  });
  const [stage, setStage] = useControllableState<ModelPullStage>({ value: stageProp, defaultValue: defaultStage, onChange: onStageChange });

  const filesRef = useRef(files);
  filesRef.current = files;
  const playing = autoPlay && receivedProp === undefined;
  useEffect(() => {
    if (!playing) return;
    const cur: Record<string, number> = { ...(defaultReceived ?? {}) };
    const budget = ((bandwidth ?? speed) * tickMs) / 1000;
    let tick = 0;
    const id = setInterval(() => {
      tick++;
      const ms = tick * tickMs;
      const active = filesRef.current.filter((f) => ms > (f.startAfter ?? 0) && (cur[f.id] ?? 0) < f.size);
      const shared = active.filter((f) => f.rate === undefined);
      const weights = shared.reduce((sum, f) => sum + (f.weight ?? 1), 0);
      for (const f of active) {
        const add = f.rate !== undefined ? (f.rate * tickMs) / 1000 : (budget * (f.weight ?? 1)) / weights;
        cur[f.id] = Math.min(f.size, (cur[f.id] ?? 0) + add);
      }
      setReceived({ ...cur });
      if (filesRef.current.every((f) => (cur[f.id] ?? 0) >= f.size)) clearInterval(id);
    }, tickMs);
    return () => clearInterval(id);
  }, [playing, tickMs, speed, bandwidth]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = files.reduce((s, f) => s + f.size, 0);
  const got = files.reduce((s, f) => s + Math.min(f.size, received[f.id] ?? 0), 0);
  const allIn = files.length > 0 && got >= total;
  useEffect(() => {
    if (!playing || !allIn || stage === "ready") return;
    const id = setTimeout(() => setStage(STAGES[STAGES.indexOf(stage) + 1] ?? "ready"), 900);
    return () => clearTimeout(id);
  }, [playing, allIn, stage, setStage]);

  const pct = total ? Math.floor((got / total) * 100) : 0;
  const stageAt = STAGES.indexOf(stage);
  const left = speed > 0 ? clock((total - got) / speed) : null;

  return (
    <section
      {...rest}
      aria-label={t.card}
      className={cn("@container w-full max-w-[520px] rounded-[14px] bg-surface p-4 text-[13px] tabular-nums ring-card-soft", className)}
    >
      <div className="flex min-h-8 items-center gap-2.5">
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-md bg-surface text-white/50 ring-card-soft [&_svg]:size-4">
          {model.icon}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium leading-4 text-white">{model.name}</span>
          <span className="truncate text-[12px] leading-[15px] text-white/50 light:text-black/60">{model.detail ?? fmt(total)}</span>
        </span>
        <span role="status" className="flex h-6 shrink-0 items-center gap-[5px] rounded-[7px] bg-white/6 pr-[9px] pl-[7.5px] text-[12px] font-medium text-white/90">
          {stage === "ready" ? <Check aria-hidden className="size-[13.5px] text-[#7dcf9f] light:text-[#197a45]" strokeWidth={2} /> : <Spinner className="text-[#0190fe]" />}
          <span>{t.status(stage, pct)}</span>
        </span>
      </div>

      {files.length === 0 ? (
        <p className="mt-5 text-white/50 light:text-black/60">{t.empty}</p>
      ) : (
        <ul className="mt-5">
          {files.map((f, i) => {
            const r = Math.min(f.size, received[f.id] ?? 0);
            const done = r >= f.size;
            const started = r > 0;
            const filePct = Math.floor((r / f.size) * 100);
            return (
              <li
                key={f.id}
                className="relative flex h-8 items-center animate-[ui-in_0.42s_var(--ease-grow)_both] [--in-y:4px] motion-reduce:animate-none @max-[28rem]:h-auto @max-[28rem]:flex-wrap @max-[28rem]:py-1.5"
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <span className={cn("flex min-w-0 shrink-0 items-center @max-[28rem]:w-full", done ? "w-[210.5px]" : "w-[209px]")}>
                  <span aria-hidden className="flex size-4 shrink-0 items-center justify-center text-white/50 [&_svg]:size-[15px]">{f.icon}</span>
                  <span className={cn("ml-2.5 truncate leading-4", started ? "text-white/90" : "text-white/50 light:text-black/60")}>{f.name}</span>
                  {f.part && (
                    <span className="ml-[7px] flex h-[18px] shrink-0 items-center rounded-[5px] bg-white/6 px-1.5 text-[11.5px] text-white/62">
                      {t.part(f.part.index, f.part.count)}
                    </span>
                  )}
                </span>
                <span aria-hidden className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-[3px] bg-white/5">
                  <span
                    key={done ? "done" : "run"}
                    className={cn(
                      "absolute inset-y-0 left-0 rounded-[3px] [transition:width_0.26s_linear]",
                      done ? "bg-[#7dcf9f] light:bg-[#5fc88a]" : "bg-[#0190fe]",
                    )}
                    style={{ width: `${(r / f.size) * 100}%` }}
                  />
                </span>
                <span aria-hidden className={cn("flex w-[92px] shrink-0 justify-end text-[12px] leading-[15px] whitespace-nowrap", done ? "ml-2.5" : "ml-[12.5px]", done || !started ? "text-white/50 light:text-black/60" : "text-white/90")}>
                  {done ? fmt(f.size) : t.received(fmt(r), fmt(f.size))}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "ml-2.5 flex size-3.5 shrink-0 items-center justify-center",
                    done ? "animate-[ui-pop_0.32s_var(--ease-grow)] text-[#7dcf9f] [--pop-from:0.4] light:text-[#197a45] motion-reduce:animate-none" : "text-white/62",
                  )}
                >
                  {done && <Check className="size-[13px]" strokeWidth={2} />}
                </span>
                <span className="sr-only m-0 leading-5 text-white/62">
                  {done ? t.fileDone : t.fileProgress(filePct, fmt(f.size))}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-5 flex min-h-[42px] items-center gap-2.5 rounded-md bg-white/6 px-3 @max-[28rem]:flex-wrap @max-[28rem]:py-2">
        <ol aria-label={t.stageList} className="flex flex-1 items-center gap-3.5 text-[12.5px]">
          {STAGES.map((s, i) => (
            <li
              key={s}
              aria-current={i === stageAt ? "step" : undefined}
              className={cn("flex items-center gap-1 leading-[15px]", i === stageAt ? "font-medium text-white/90" : i < stageAt ? "text-white/62" : "text-white/50 light:text-black/60")}
            >
              {i === stageAt && s !== "ready" && <Spinner className="text-[#0190fe]" />}
              {(i < stageAt || (i === stageAt && s === "ready")) && <Check aria-hidden className="size-[13.5px] text-[#7dcf9f] light:text-[#197a45]" strokeWidth={2} />}
              {t.stages[s]}
            </li>
          ))}
        </ol>
        {stage === "pull" && speed > 0 && (
          <span className="flex shrink-0 items-center gap-2.5 leading-4">
            <span className="text-white/90">{t.speed(fmt(speed))}</span>
            {left && <span className="text-white/50 light:text-black/60">{t.left(left)}</span>}
          </span>
        )}
      </div>
      <style href="ui-model-pull-spin" precedence="default">
        {"@keyframes ui-model-pull-spin{to{transform:rotate(360deg)}}"}
      </style>
    </section>
  );
}
