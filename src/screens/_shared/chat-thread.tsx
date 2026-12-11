/**
 * Conversation pieces for the analytics chat screens (ai-chat-spend): zoomed thread wrapper, user bubble, answer row,
 * stat tiles, figure card, source chips + message actions, follow-up suggestions.
 * Reuses: @/components/badge, lucide-react. (RevenueChat does not export these pieces, so they are rebuilt here.)
 */
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRight, Copy, Download, RotateCw, ThumbsUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/badge";
import { AssistantMark } from "./chat-screens";

/** The analytics recordings render their thread ~1.1x larger than the 732px block column. */
export const THREAD_ZOOM = 1.1;

/** Scroll container that sticks to the bottom whenever `watch` changes. */
export function ThreadScroll({ watch, children, className }: { watch: unknown; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [watch]);
  return (
    <div ref={ref} className={cn("h-full overflow-y-auto [scrollbar-width:none]", className)} role="log" aria-live="polite">
      <div style={{ zoom: THREAD_ZOOM, width: 732 }} className="mx-auto flex flex-col pb-14 pt-14">
        {children}
      </div>
    </div>
  );
}

export function UserBubble({ children }: { children: ReactNode }) {
  return (
    <div className="mt-8 flex justify-end first:mt-0">
      <p className="rounded-xl bg-[#2a2a2c] px-4 py-2 text-[0.875rem] leading-[1.3125rem] text-fg">{children}</p>
    </div>
  );
}

export function AnswerRow({ children, caret }: { children: ReactNode; caret?: boolean }) {
  return (
    <div className="mt-[1.6875rem] flex gap-3">
      <AssistantMark className="mt-[0.4375rem]" />
      <p className="text-[0.875rem] leading-[1.375rem] text-fg">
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
    <ul className={cn("mt-4 grid grid-cols-3 gap-[0.65625rem]", className)}>
      {tiles.map((t) => (
        <li key={t.label} className="h-[5.25rem] rounded-xl border border-line bg-[#1b1b1d] px-4 pb-3 pt-[0.5rem]">
          <p className="text-[0.8125rem] leading-[1.125rem] text-muted">{t.label}</p>
          <p className="text-[1.375rem] font-medium leading-7 text-fg">{t.value}</p>
          <p className={cn("text-[0.8125rem] leading-[1.125rem]", t.tone === "bad" ? "text-danger" : t.tone === "muted" ? "text-[#909096]" : "text-[#6fcf97]")}>{t.delta}</p>
        </li>
      ))}
    </ul>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[0.8125rem] leading-5 text-[#909096]">{children}</p>;
}

const act =
  "flex size-7 items-center justify-center rounded-md text-[#909096] transition-colors hover:bg-white/[0.06] hover:text-fg focus-visible:bg-white/[0.06] [&_svg]:size-[0.9375rem] [&_svg]:stroke-[1.6]";
/** Accessible names of the message actions of `SourcesBar`. */
export interface SourcesBarLabels {
  copy: string;
  download: string;
  goodAnswer: string;
  regenerate: string;
}
const defaultSourcesLabels: SourcesBarLabels = { copy: "Copy", download: "Download", goodAnswer: "Good answer", regenerate: "Regenerate" };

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
    <div className="mt-4 flex items-center gap-2 text-[0.8125rem] text-muted">
      {from}
      {sources.map((s) => {
        const chip = (
          <Badge key={s} variant="neutral" size="md" className="h-6 rounded-md px-2 text-[0.8125rem] font-normal">
            {s}
          </Badge>
        );
        return onSourceSelect ? (
          <button key={s} type="button" onClick={() => onSourceSelect(s)} className="rounded-md">
            {chip}
          </button>
        ) : (
          chip
        );
      })}
      <div className="ml-auto flex gap-2.5">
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
    <ul className="mt-3.5 flex flex-wrap gap-2">
      {items.map((q) => (
        <li key={q}>
          <button
            type="button"
            onClick={() => onAsk?.(q)}
            className="flex h-8 items-center gap-2 rounded-lg border border-line px-3 text-[0.875rem] text-fg-soft transition-colors hover:border-line-strong hover:bg-white/[0.03] hover:text-fg"
          >
            {q}
            <ArrowUpRight className="size-3 text-[#909096]" />
          </button>
        </li>
      ))}
    </ul>
  );
}
