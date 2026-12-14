/**
 * Conversation pieces for the analytics chat screens (ai-chat-spend): zoomed thread wrapper, user bubble, answer row,
 * stat tiles, figure card, source chips + message actions, follow-up suggestions.
 * Reuses: @/components/badge, lucide-react. (RevenueChat does not export these pieces, so they are rebuilt here.)
 */
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRight, Copy, Download, RotateCw, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { AssistantMark } from "./chat-screens";

/** The analytics recordings render their thread ~1.1x larger than the 732px block column. */
export const THREAD_ZOOM = 1.1;

/** Native width of the thread column of the analytics screens (472 px of the recording / 0.586). */
const THREAD_W = 805;

/** Scroll container that sticks to the bottom whenever `watch` changes. The column is drawn in native px (no zoom). */
export function ThreadScroll({ watch, children, className }: { watch: unknown; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [watch]);
  return (
    <div ref={ref} className={cn("h-full overflow-y-auto [scrollbar-width:none]", className)} role="log" aria-live="polite">
      <div style={{ width: THREAD_W }} className="mx-auto flex flex-col pb-[25.6px] pt-9">
        {children}
      </div>
    </div>
  );
}

export function UserBubble({ children }: { children: ReactNode }) {
  return (
    <div className="mt-[27.6px] flex justify-end first:mt-0">
      <p className="rounded-[17px] bg-white/6 px-[14.5px] py-[10px] text-[14.83px] leading-[21px] text-fg">{children}</p>
    </div>
  );
}

export function AnswerRow({ children, caret }: { children: ReactNode; caret?: boolean }) {
  return (
    <div className="mt-[29.7px] flex gap-[14.5px]">
      <AssistantMark className="mt-[4.3px]" />
      <p className="text-[14.83px] leading-[21px] text-fg">
        {children}
        {caret && <span aria-hidden className="ml-0.5 inline-block h-3.5 w-[0.1875rem] translate-y-0.5 animate-pulse-soft bg-info" />}
      </p>
    </div>
  );
}

export interface Tile {
  label: string;
  value: string;
  delta: string;
  tone?: "good" | "bad" | "muted";
}
export function StatTiles({ tiles, className }: { tiles: Tile[]; className?: string }) {
  return (
    <ul className={cn("mt-[20.5px] grid grid-cols-3 gap-[11px]", className)}>
      {tiles.map((t) => (
        <li key={t.label} className="h-[93px] rounded-[12.8px] bg-card px-[14.5px] pt-[11px] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.09)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.09)]">
          <p className="text-[12.71px] leading-[19.8px] tabular-nums text-muted">{t.label}</p>
          <p className="text-[21.2px] font-medium leading-[30.8px] tabular-nums text-fg">{t.value}</p>
          <p className={cn("text-[12.71px] leading-[19.8px] tabular-nums", t.tone === "bad" ? "text-[#ff8a7a] light:text-[#c4320a]" : t.tone === "muted" ? "text-[#909096]" : "text-[#7dcf9f] light:text-[#197a45]")}>{t.delta}</p>
        </li>
      ))}
    </ul>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-[9.4px] text-[12.71px] leading-[16px] text-[#909096] light:text-[#68686e]">{children}</p>;
}

const act =
  "flex size-[30px] items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/6 hover:text-fg focus-visible:bg-white/6 [&_svg]:size-[14.5px] [&_svg]:stroke-[1.5]";
/** Accessible names of the message actions of `SourcesBar`. */
export interface SourcesBarLabels {
  copy: string;
  download: string;
  goodAnswer: string;
  regenerate: string;
}
const defaultSourcesLabels: SourcesBarLabels = { copy: "Copy answer", download: "Download chart", goodAnswer: "Good answer", regenerate: "Try again" };

export function SourcesBar({
  from,
  sources,
  onSourceSelect,
  onCopy,
  onDownload,
  onGoodAnswer,
  onRegenerate,
  labels,
}: {
  from: string;
  sources: string[];
  /** Makes each source chip a button; called with the source text. */
  onSourceSelect?: (source: string) => void;
  /** Called by the copy action. */
  onCopy?: () => void;
  /** Called by the download action. */
  onDownload?: () => void;
  /** Called by the "good answer" (thumbs up) action. */
  onGoodAnswer?: () => void;
  /** Called by the regenerate action. */
  onRegenerate?: () => void;
  /** Accessible names of the four actions. */
  labels?: Partial<SourcesBarLabels>;
}) {
  const t = { ...defaultSourcesLabels, ...labels };
  const actions = [
    [t.copy, <Copy key="c" />, onCopy],
    [t.download, <Download key="d" />, onDownload],
    [t.goodAnswer, <ThumbsUp key="t" />, onGoodAnswer],
    [t.regenerate, <RotateCw key="r" />, onRegenerate],
  ] as const;
  return (
    <div className="mt-[19.8px] flex items-center gap-[7px] text-[12.71px] text-white/50 light:text-black/60">
      {from}
      {sources.map((s) => {
        const chip = (
          <span key={s} className="rounded-[6px] bg-white/6 px-[7px] py-[2px] leading-[16px] text-white/62">
            {s}
          </span>
        );
        return onSourceSelect ? (
          <button key={s} type="button" onClick={() => onSourceSelect(s)} className="rounded-[6px]">
            {chip}
          </button>
        ) : (
          chip
        );
      })}
      <div className="ml-auto flex gap-[1.7px]">
        {actions.map(([l, i, onClick]) => (
          <button key={l} type="button" aria-label={l} onClick={onClick} className={act}>
            {i}
          </button>
        ))}
      </div>
    </div>
  );
}

export function FollowUps({ items, onAsk }: { items: string[]; onAsk?: (q: string) => void }) {
  return (
    <ul className="mt-[19.2px] flex flex-wrap gap-[6px]">
      {items.map((q) => (
        <li key={q}>
          <button
            type="button"
            onClick={() => onAsk?.(q)}
            className="flex h-[31.6px] items-center gap-[6px] rounded-[9.4px] bg-card px-[12.8px] text-[13.77px] text-fg-soft [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.09),0_1px_2px_rgb(0_0_0/0.05)] transition-colors hover:bg-white/6 hover:text-fg light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.09),0_1px_2px_rgb(0_0_0/0.05)]"
          >
            {q}
            <ArrowUpRight className="size-[13.65px] text-white/35" />
          </button>
        </li>
      ))}
    </ul>
  );
}
