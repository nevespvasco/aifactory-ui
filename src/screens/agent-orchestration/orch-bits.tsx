import { AlertTriangle, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import type { OrchStatus } from "./orch-types";

const pill: Record<OrchStatus, string> = {
  done: "bg-[#12301d] text-[#6fd196]",
  running: "bg-[#12294a] text-[#6db3ff]",
  failed: "bg-[#3a1b1b] text-[#f2756b]",
  needs: "bg-[#38250f] text-[#f5a95a]",
  queued: "bg-transparent text-[#909096] light:text-[#68686e]",
};

/** `dim`: the node sits under a 60% opacity wrapper (queued), so the label tone is lifted to stay at 4.5:1 after the fade. */
export function StatusPill({ s, label, dim }: { s: OrchStatus; label: string; dim?: boolean }) {
  return (
    <span className={cn("inline-flex h-[1.125rem] shrink-0 items-center gap-1 rounded-[0.3125rem] px-1 text-[0.625rem]", pill[s], dim && s === "queued" && "text-[#cdcdd0]")}>
      {s === "done" && <Check className="size-2.5 stroke-[2.5]" />}
      {s === "running" && <span className="size-2.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />}
      {s === "failed" && <AlertTriangle className="size-2.5" />}
      {s === "queued" && <span className="size-2 rounded-full border border-current" />}
      {label}
    </span>
  );
}

/** Small uppercase section title. */
export function SectionTitle({ children, count }: { children: React.ReactNode; count?: string }) {
  return (
    <h3 className="mb-2 flex items-baseline gap-1.5 text-[0.6875rem] font-normal uppercase tracking-wide text-muted">
      {children}
      {count !== undefined && <span className="normal-case tracking-normal text-subtle">{count}</span>}
    </h3>
  );
}

/** Compact token count with a lowercase unit ("2.4k", "128k", "117k"). */
export function compactTokens(n: number) {
  if (n < 1000) return String(Math.round(n));
  const k = n / 1000;
  return `${k >= 100 ? Math.round(k) : Number(k.toFixed(1))}k`;
}
