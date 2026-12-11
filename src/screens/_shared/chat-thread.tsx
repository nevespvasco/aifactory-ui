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
      <p className="rounded-xl bg-[#2a2a2c] px-4 py-2 text-[14px] leading-[21px] text-fg">{children}</p>
    </div>
  );
}

export function AnswerRow({ children, caret }: { children: ReactNode; caret?: boolean }) {
  return (
    <div className="mt-[27px] flex gap-3">
      <AssistantMark className="mt-[7px]" />
      <p className="text-[14px] leading-[22px] text-fg">
        {children}
        {caret && <span aria-hidden className="ml-0.5 inline-block h-3.5 w-[3px] translate-y-0.5 animate-pulse-soft bg-info" />}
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
    <ul className={cn("mt-4 grid grid-cols-3 gap-[10.5px]", className)}>
      {tiles.map((t) => (
        <li key={t.label} className="h-[84px] rounded-xl border border-line bg-[#1b1b1d] px-4 pb-3 pt-[8px]">
          <p className="text-[13px] leading-[18px] text-muted">{t.label}</p>
          <p className="text-[22px] font-medium leading-7 text-fg">{t.value}</p>
          <p className={cn("text-[13px] leading-[18px]", t.tone === "bad" ? "text-danger" : t.tone === "muted" ? "text-[#909096]" : "text-[#6fcf97]")}>{t.delta}</p>
        </li>
      ))}
    </ul>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[13px] leading-5 text-[#909096]">{children}</p>;
}

const act =
  "flex size-7 items-center justify-center rounded-md text-[#909096] transition-colors hover:bg-white/[0.06] hover:text-fg focus-visible:bg-white/[0.06] [&_svg]:size-[15px] [&_svg]:stroke-[1.6]";
export function SourcesBar({ from, sources }: { from: string; sources: string[] }) {
  return (
    <div className="mt-4 flex items-center gap-2 text-[13px] text-muted">
      {from}
      {sources.map((s) => (
        <Badge key={s} variant="neutral" size="md" className="h-6 rounded-md px-2 text-[13px] font-normal">
          {s}
        </Badge>
      ))}
      <div className="ml-auto flex gap-2.5">
        {(
          [
            ["Copy", <Copy key="c" />],
            ["Download", <Download key="d" />],
            ["Good answer", <ThumbsUp key="t" />],
            ["Regenerate", <RotateCw key="r" />],
          ] as const
        ).map(([l, i]) => (
          <button key={l} type="button" aria-label={l} className={act}>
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
            className="flex h-8 items-center gap-2 rounded-lg border border-line px-3 text-[14px] text-fg-soft transition-colors hover:border-line-strong hover:bg-white/[0.03] hover:text-fg"
          >
            {q}
            <ArrowUpRight className="size-3 text-[#909096]" />
          </button>
        </li>
      ))}
    </ul>
  );
}
