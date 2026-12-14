import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type ChangeDirection = "up" | "down" | "flat";
export type ChangeSentiment = "positive" | "negative" | "neutral";

export interface ChangeItem {
  /** Stable id. */
  id: string;
  /** Metric name. */
  label: string;
  /** Plain-language summary of the change. */
  summary: string;
  /** Arrow direction. */
  direction: ChangeDirection;
  /** Whether the change is good or bad; drives the colour. */
  sentiment?: ChangeSentiment;
}

export interface ChangeSummaryProps {
  /** Card title. */
  title: string;
  /** Period label, top right. */
  period?: string;
  /** Leading header icon. */
  icon?: ReactNode;
  /** Changes, one row each. */
  items: ChangeItem[];
  /** Plays the staggered reveal on mount. */
  animate?: boolean;
  /** Fired when a row is activated; rows become buttons when set. */
  onSelect?: (id: string) => void;
  /** Override any UI text. */
  labels?: Partial<ChangeSummaryLabels>;
  className?: string;
}

const HeaderGlyph = () => (
  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
    <path d="M2 4h6.500M2 8h10M6.500 12H14" />
  </svg>
);

/** Every piece of UI text, so the summary can be translated. */
export interface ChangeSummaryLabels {
  up: string;
  down: string;
  flat: string;
  positive: string;
  negative: string;
  neutral: string;
}

const defaultLabels: ChangeSummaryLabels = {
  up: "Up",
  down: "Down",
  flat: "No change",
  positive: "positive",
  negative: "negative",
  neutral: "neutral",
};

const arrows = { up: ArrowUp, down: ArrowDown, flat: ArrowRight };
const tones: Record<ChangeSentiment, string> = {
  positive: "bg-[#7dcf9f]/14 text-[#5fc88a]",
  negative: "bg-[#ff6b5f]/14 text-[#ff6b5f]",
  neutral: "bg-fill text-muted",
};

/** Compact digest of metric changes with direction and sentiment. */
export function ChangeSummary({ title, period, icon, items, animate = true, onSelect, labels, className }: ChangeSummaryProps) {
  const reduce = useReducedMotion();
  const t = { ...defaultLabels, ...labels };
  const on = animate && !reduce;
  return (
    <section aria-label={title} className={cn("@container w-[30rem] max-w-full overflow-hidden rounded-[10px] bg-surface ring-card", className)}>
      <header className="flex h-[44px] items-center gap-2 px-4">
        <span className="text-white/50 light:text-black/60">{icon ?? <HeaderGlyph />}</span>
        <h3 className="flex-1 text-[13px] font-medium text-white">{title}</h3>
        {period && <span className="text-xs text-muted">{period}</span>}
      </header>
      <ul>
        {items.map((item, i) => {
          const Arrow = arrows[item.direction];
          const sentiment = item.sentiment ?? "neutral";
          const body = (
            <>
              <span className="w-[11.8125rem] shrink-0 truncate text-[13px] font-medium text-fg @max-[26rem]:w-[7rem]">{item.label}</span>
              <span title={`${t[item.direction]}, ${t[sentiment]}`} className={cn("grid size-5 shrink-0 place-items-center rounded-[5px]", tones[sentiment])}>
                <Arrow className="size-3" strokeWidth={2} aria-hidden />
              </span>
              <span className="ml-2 min-w-0 truncate text-[13px] text-fg-soft">{item.summary}</span>
            </>
          );
          return (
            <li
              key={item.id}
              style={on ? { animationDelay: `${120 + i * 70}ms` } : undefined}
              className={cn("h-12 border-t border-white/8", on && "animate-[ui-in_0.52s_cubic-bezier(0.22,1,0.36,1)_both]")}
            >
              {onSelect ? (
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  className="flex h-full w-full items-center px-4 text-left transition-colors hover:bg-white/[0.025] focus-visible:bg-white/[0.04] focus-visible:outline-offset-[-0.125rem]"
                >
                  {body}
                </button>
              ) : (
                <div className="flex h-full items-center px-4">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
