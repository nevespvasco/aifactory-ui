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
  /** Simulated seconds that pass per real second while auto-playing (the recording runs at roughly 52x). */
  timeScale?: number;
  /** Glyph riding the head of the bar; defaults to a flickering pixel grid. */
  headIcon?: ReactNode;
  /** Label of the header action; the button is hidden without `onOpen`. */
  openLabel?: ReactNode;
  /** Called when the header action is pressed. */
  onOpen?: () => void;
  /** Called once when an auto-playing run reaches 100%. */
  onComplete?: () => void;
  /** Formats the remaining time. Defaults to the exported `formatEta` ("13M 37S"). */
  formatEta?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<RunTransitLabels>;
}

const defaultLabels: RunTransitLabels = {
  transferProgress: "Transfer progress",
  arrived: "ARRIVED",
};

/** "13M 37S" style countdown. */
export function formatEta(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}H ${String(m).padStart(2, "0")}M` : `${m}M ${sec}S`;
}

function PixelGrid() {
  return (
    <span aria-hidden className="grid size-[0.5625rem] grid-cols-3 gap-[1px]">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className="animate-pulse-soft rounded-[0.5px] bg-white"
          style={{ animationDelay: `${-((i * 7) % 9) * 0.18}s`, animationDuration: "1.1s" }}
        />
      ))}
    </span>
  );
}

function DefaultIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden>
      <path
        d="M11.500 3.800H6.800a2.100 2.100 0 0 0 0 4.200h2.400a2.100 2.100 0 0 1 0 4.200H4.500"
        stroke="#2f9bd6"
        strokeWidth="1.700"
        strokeLinecap="round"
      />
      <circle cx="12.300" cy="3.800" r="1.600" fill="#63c1f0" />
    </svg>
  );
}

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
    const start = performance.now();
    const timer = setInterval(() => setElapsed(((performance.now() - start) / 1000) * timeScale), 16);
    return () => clearInterval(timer);
  }, [autoPlay, timeScale, etaSeconds, progress]);

  const p0 = Math.min(1, Math.max(0, progress));
  let p = p0;
  let eta = etaSeconds;
  if (autoPlay && etaSeconds != null && etaSeconds > 0) {
    eta = Math.max(0, etaSeconds - elapsed);
    p = 1 - (eta / etaSeconds) * (1 - p0);
  }
  const arrived = p >= 1;

  useEffect(() => {
    if (autoPlay && arrived && !done.current) {
      done.current = true;
      onComplete?.();
    }
  }, [autoPlay, arrived, onComplete]);

  return (
    <section {...rest} className={cn("@container w-[31.25rem] max-w-full rounded-[0.875rem] border border-line bg-[#232325] p-px shadow-card", className)}>
      <header className="flex h-[3rem] items-center gap-2.5 pl-3 pr-2.5">
        <span className="flex size-7 items-center justify-center rounded-md border border-line bg-surface [&_svg]:size-4">
          {icon ?? <DefaultIcon />}
        </span>
        <h3 className="m-0 flex-1 truncate text-[0.875rem] font-medium text-fg">{title}</h3>
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="group inline-flex h-7 items-center gap-2 rounded-md border border-line bg-surface pl-2.5 pr-2 text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-raised active:scale-[0.97]"
          >
            {openLabel}
            <ArrowRight className="size-3.5 text-muted transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5" strokeWidth={1.5} />
          </button>
        )}
      </header>
      <div className="rounded-xl border border-line bg-[#1c1c1e] px-[1.125rem] pb-9 pt-[2.125rem]">
        <div className="flex items-center">
          <div className="shrink-0">
            <p className="m-0 text-[1.125rem] font-medium leading-[1.625rem] tracking-[-0.01em] text-fg">{source.name}</p>
            {source.detail != null && <p className="m-0 -mt-px text-[0.75rem] leading-4 text-subtle">{source.detail}</p>}
          </div>
          <span aria-hidden className="ml-5 h-px flex-1 bg-gradient-to-r from-transparent to-white/[0.14]" />
          <span
            role="timer"
            aria-live="off"
            className="mt-px inline-flex h-[1.375rem] shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-[0.625rem] font-medium uppercase tracking-[0.05em] shadow-card"
          >
            <span className="text-fg-soft">{etaLabel}</span>
            {eta != null && (
              <>
                <span className="text-faint">·</span>
                <span className="tabular-nums text-[#e85fa3]">{arrived ? text.arrived : formatEtaProp(eta)}</span>
              </>
            )}
          </span>
          <span aria-hidden className="mr-5 h-px flex-1 bg-gradient-to-l from-transparent to-white/[0.14]" />
          <div className="shrink-0 text-right">
            <p className="m-0 text-[1.125rem] font-medium leading-[1.625rem] tracking-[-0.01em] text-fg">{destination.name}</p>
            {destination.detail != null && (
              <p className="m-0 -mt-px text-[0.75rem] leading-4 text-subtle">{destination.detail}</p>
            )}
          </div>
        </div>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(p * 100)}
          aria-label={text.transferProgress}
          className="relative mt-[1.125rem] h-[1.375rem] rounded-full bg-[#262628] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.03)]"
        >
          <div
            className="absolute inset-y-0 left-0 flex min-w-[1.375rem] items-center justify-end overflow-hidden rounded-full bg-[#2b9ddb] pr-[0.40625rem] shadow-[0_0_14px_rgb(43_157_219/0.55),0_0_3px_rgb(120_200_245/0.6)]"
            style={{ width: `${p * 100}%` }}
          >
            <span
              aria-hidden
              className="absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_25%,rgb(190_228_250/0.75)_50%,transparent_75%)] bg-[length:200%_100%]"
              style={{ animationDuration: "2.2s" }}
            />
            <span className="relative">{headIcon ?? <PixelGrid />}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
