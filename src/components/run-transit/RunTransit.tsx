import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface RunTransitEndpoint {
  /** System name ("Postgres"). */
  name: ReactNode;
  /** Instance / region caption ("prod-eu-1"). */
  detail?: ReactNode;
}

/** Every UI text of the run, so it can be translated. */
export interface RunTransitLabels {
  /** Accessible name of the progress rail. */
  transferProgress: string;
  /** Text of the timer once the run has arrived. */
  arrived: string;
  /** Accessible name of the progress rail when both endpoint names are plain text. Falls back to `transferProgress`. */
  progressSummary: (info: { actor?: string; source: string; destination: string; percent: number; eta: string | null }) => string;
}

export interface RunTransitProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Run title in the header. */
  title: ReactNode;
  /** Glyph in the header tile. */
  icon?: ReactNode;
  /** Where the data comes from. */
  source: RunTransitEndpoint;
  /** Where the data is going. */
  destination: RunTransitEndpoint;
  /** Fraction complete, 0-1. With `autoPlay` this is the starting point. */
  progress?: number;
  /** Seconds remaining. With `autoPlay` this is the starting estimate and counts down. */
  etaSeconds?: number;
  /** Caption before the remaining time. */
  etaLabel?: ReactNode;
  /** Self-running demo: count the ETA down and move the bar until the run arrives. */
  autoPlay?: boolean;
  /** Simulated seconds that pass per real second while auto-playing. */
  timeScale?: number;
  /** While auto-playing, simulated seconds the bar needs to cover the rest of its way. Defaults to `etaSeconds`, so bar and countdown finish together. */
  progressSeconds?: number;
  /** While auto-playing, update in steps this many milliseconds apart instead of continuously. */
  tickMs?: number;
  /** While auto-playing, milliseconds to wait before the first step. */
  startDelay?: number;
  /** Name of whoever runs the transfer; prefixes the accessible name of the progress rail ("Migrator: ..."). */
  actor?: string;
  /** Glyph riding the head of the bar; defaults to a flickering pixel grid. */
  headIcon?: ReactNode;
  /** Label of the header action; the button is hidden without `onOpen`. */
  openLabel?: ReactNode;
  /** Called when the header action is pressed. */
  onOpen?: () => void;
  /** Called once when an auto-playing run reaches 100%. */
  onComplete?: () => void;
  /** Formats the remaining time. Defaults to the exported `formatEta` ("13m 37s"; shown in capitals). */
  formatEta?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<RunTransitLabels>;
}

const defaultLabels: RunTransitLabels = {
  transferProgress: "Transfer progress",
  arrived: "ARRIVED",
  progressSummary: ({ actor, source, destination, percent, eta }) =>
    `${actor ? `${actor}: ` : ""}${source} to ${destination}, ${percent}%${eta ? `, ${eta} left` : ""}`,
};

/** "13m 37s" style countdown. */
export function formatEta(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${sec}s`;
}

const PIXELS = [
  [1, 0, 1],
  [1, 1, 1],
  [1, 0, 1],
];

const PIXEL_DELAY = [
  [0, 0, 0.24],
  [0.12, 0.12, 0.24],
  [0.24, 0, 0.48],
];

function PixelGrid() {
  return (
    <span aria-hidden className="grid grid-cols-[repeat(3,2.5px)] gap-[1px]">
      <style href="ui-rtrc-pixel" precedence="default">{"@keyframes ui-rtrc-pixel{0%,100%{opacity:1}50%{opacity:0.2}}"}</style>
      {PIXELS.flatMap((row, r) =>
        row.map((on, c) =>
          on ? (
            <i
              key={`${r}${c}`}
              className="block size-[2.5px] animate-[ui-rtrc-pixel_1.2s_ease-in-out_both_infinite] rounded-[0.5px] bg-white motion-reduce:animate-none"
              style={{ animationDelay: `${PIXEL_DELAY[r][c]}s` }}
            />
          ) : (
            <span key={`${r}${c}`} />
          ),
        ),
      )}
    </span>
  );
}

function DefaultIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
      <path d="M11.5 3.8H6.8a2.1 2.1 0 0 0 0 4.2h2.4a2.1 2.1 0 0 1 0 4.2H4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="12.3" cy="3.8" r="1.6" fill="currentColor" />
    </svg>
  );
}

const nameText = (n: ReactNode) => (typeof n === "string" || typeof n === "number" ? String(n) : null);

/** A run pictured as a journey from a source to a destination, with a live ETA and a glowing progress rail. */
export function RunTransit({
  title,
  icon,
  source,
  destination,
  progress = 0,
  etaSeconds,
  etaLabel = "ETA",
  autoPlay = false,
  timeScale = 1,
  progressSeconds,
  tickMs = 0,
  startDelay = 0,
  actor,
  headIcon,
  openLabel = "Open",
  onOpen,
  onComplete,
  formatEta: formatEtaProp = formatEta,
  labels,
  className,
  ...rest
}: RunTransitProps) {
  const text = { ...defaultLabels, ...labels };
  const [elapsed, setElapsed] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    if (!autoPlay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    done.current = false;
    if (tickMs > 0) {
      let steps = 0;
      let interval: ReturnType<typeof setInterval> | undefined;
      const tick = () => setElapsed(++steps * (tickMs / 1000) * timeScale);
      const first = setTimeout(() => {
        tick();
        interval = setInterval(tick, tickMs);
      }, startDelay);
      return () => {
        clearTimeout(first);
        clearInterval(interval);
      };
    }
    const start = performance.now() + startDelay;
    const timer = setInterval(() => setElapsed(Math.max(0, ((performance.now() - start) / 1000) * timeScale)), 16);
    return () => clearInterval(timer);
  }, [autoPlay, timeScale, tickMs, startDelay, etaSeconds, progress]);

  const p0 = Math.min(1, Math.max(0, progress));
  let p = p0;
  let eta = etaSeconds;
  if (autoPlay && etaSeconds != null && etaSeconds > 0) {
    eta = Math.max(0, etaSeconds - elapsed);
    p = eta === 0 ? 1 : Math.min(1, p0 + (1 - p0) * (elapsed / (progressSeconds ?? etaSeconds)));
  }
  const arrived = p >= 1;
  const etaText = eta != null ? (arrived ? text.arrived : formatEtaProp(eta)) : null;
  const from = nameText(source.name);
  const to = nameText(destination.name);
  const percent = Math.round(p * 100);
  const progressName =
    from != null && to != null
      ? text.progressSummary({ actor, source: from, destination: to, percent, eta: etaText })
      : text.transferProgress;

  useEffect(() => {
    if (autoPlay && arrived && !done.current) {
      done.current = true;
      onComplete?.();
    }
  }, [autoPlay, arrived, onComplete]);

  return (
    <section {...rest} className={cn("@container w-[31.25rem] max-w-full rounded-xl bg-white/2 p-0.5 ring-inset-soft", className)}>
      <header className="flex h-12 items-center gap-2.5 pl-3 pr-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-card text-[#3cc2f4] ring-card [&_svg]:size-4">
          {icon ?? <DefaultIcon />}
        </span>
        <h3 className="m-0 min-w-0 flex-1 truncate text-sm font-medium text-white">{title}</h3>
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="group inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] bg-card pl-2.5 pr-2 text-[13px] font-medium text-white ring-card transition-[background-color] duration-[160ms] hover:bg-[color-mix(in_srgb,var(--color-card),white_4%)]"
          >
            {openLabel}
            <ArrowRight
              aria-hidden
              className="size-3.5 text-subtle transition-transform duration-200 ease-grow group-hover:[transform:translateX(2px)]"
              strokeWidth={1.5}
            />
          </button>
        )}
      </header>
      <div className="rounded-[10px] bg-card px-[18px] py-[35px] ring-card">
        <div className="flex items-center">
          <div className="flex shrink-0 flex-col">
            <span className="text-lg font-medium leading-6 tracking-[-0.01em] text-white">{source.name}</span>
            {source.detail != null && <span className="text-xs leading-4 text-subtle">{source.detail}</span>}
          </div>
          <div className="flex min-w-0 flex-1 items-center justify-center px-[17px] before:h-px before:flex-1 before:bg-gradient-to-r before:from-transparent before:to-white/14 after:h-px after:flex-1 after:bg-gradient-to-l after:from-transparent after:to-white/14">
            <span className="inline-flex h-[22px] shrink-0 animate-[ui-in_0.26s_var(--ease-grow)_both] items-center gap-1 rounded-[6px] bg-card px-2 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/90 ring-card [--in-y:2px] motion-reduce:animate-none">
              {etaLabel}
              {etaText != null && (
                <>
                  <span className="text-white/50 light:text-black/60">·</span>
                  <b className="font-medium tabular-nums text-[#f45cae]">{etaText}</b>
                </>
              )}
            </span>
          </div>
          <div className="flex shrink-0 flex-col text-right">
            <span className="text-lg font-medium leading-6 tracking-[-0.01em] text-white">{destination.name}</span>
            {destination.detail != null && <span className="text-xs leading-4 text-subtle">{destination.detail}</span>}
          </div>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={progressName}
          className="mt-[18px] h-[22px] rounded-[999px] bg-white/5 ring-inset-soft"
        >
          <span
            className="flex h-full min-w-[22px] items-center justify-end rounded-[999px] bg-[linear-gradient(90deg,rgb(42_159_208),rgb(47_155_255))] pr-[6.5px] shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.06),0_0_12px_-2px_rgb(47_155_255/0.55)] transition-[width] duration-[900ms] ease-grow"
            style={{ width: `${p * 100}%` }}
          >
            {headIcon ?? <PixelGrid />}
          </span>
        </div>
      </div>
    </section>
  );
}
