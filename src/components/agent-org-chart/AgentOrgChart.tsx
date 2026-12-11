import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

export type OrgAgentStatus = "working" | "waiting" | "idle";

export interface OrgNode {
  id: string;
  /** Id of the person / agent this node reports to. Omit for the root. */
  parentId?: string;
  kind: "person" | "agent";
  name: string;
  /** Role for people, model name for agents. */
  subtitle?: string;
  /** People: avatar (image or initials). Agents: glyph shown in the tinted tile. */
  avatar?: ReactNode;
  /** Agents: tint colour of the card and tile. */
  color?: string;
  /** Agents: model vendor mark before the model name. */
  modelIcon?: ReactNode;
  /** Agents: tool marks (rendered on small white tiles). */
  tools?: ReactNode[];
  /** Agents: number of further tools not shown. */
  moreTools?: number;
  /** Agents: current status. */
  status?: OrgAgentStatus;
}

export interface OrgStatusEvent {
  /** Seconds after mount. */
  at: number;
  nodeId: string;
  status: OrgAgentStatus;
}

export interface AgentOrgChartProps {
  /** Team name. */
  title: string;
  nodes: OrgNode[];
  /** Scripted status changes, applied over time while `autoPlay` is on. */
  events?: OrgStatusEvent[];
  autoPlay?: boolean;
  /** Seconds between an agent starting to wait and its owner being asked. */
  escalationDelay?: number;
  /** Called when a card is activated. */
  onNodeSelect?: (node: OrgNode) => void;
  /** Called when an owner's "asks" row is activated. */
  onEscalationOpen?: (agent: OrgNode, owner: OrgNode) => void;
  className?: string;
}

const W = 183;
const H = 80.5;
const SLOT = 196;
const LEVEL = 116;
const AMBER = "#f0a955";

/** Who owns which agent: people and agents in one reporting tree; a waiting agent escalates to its owner. */
export function AgentOrgChart({
  title,
  nodes,
  events = [],
  autoPlay = true,
  escalationDelay = 1.6,
  onNodeSelect,
  onEscalationOpen,
  className,
}: AgentOrgChartProps) {
  const [overrides, setOverrides] = useState<Record<string, OrgAgentStatus>>({});
  const [asked, setAsked] = useState<Set<string>>(() => new Set(nodes.filter((n) => n.status === "waiting").map((n) => n.id)));
  const [intro, setIntro] = useState(autoPlay ? 0 : 1);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (!autoPlay) {
      setIntro(1);
      return;
    }
    const t0 = performance.now();
    const iv = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / 800);
      setIntro(p);
      if (p >= 1) window.clearInterval(iv);
    }, 1000 / 60);
    timers.current = events.flatMap((e) => {
      const a = window.setTimeout(() => {
        setOverrides((o) => ({ ...o, [e.nodeId]: e.status }));
        if (e.status !== "waiting") setAsked((s) => new Set([...s].filter((id) => id !== e.nodeId)));
      }, e.at * 1000);
      if (e.status !== "waiting") return [a];
      const b = window.setTimeout(() => setAsked((s) => new Set(s).add(e.nodeId)), (e.at + escalationDelay) * 1000);
      return [a, b];
    });
    return () => {
      window.clearInterval(iv);
      timers.current.forEach((t) => window.clearTimeout(t));
    };
  }, [autoPlay, events, escalationDelay]);

  const layout = useMemo(() => {
    const kids = new Map<string | undefined, OrgNode[]>();
    nodes.forEach((n) => kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]));
    const pos = new Map<string, { x: number; y: number }>();
    let leaf = 0;
    let depthMax = 0;
    const place = (n: OrgNode, depth: number): number => {
      depthMax = Math.max(depthMax, depth);
      const c = kids.get(n.id) ?? [];
      const x = c.length ? c.map((k) => place(k, depth + 1)).reduce((a, b) => a + b, 0) / c.length : leaf++ * SLOT;
      pos.set(n.id, { x, y: depth * LEVEL });
      return x;
    };
    (kids.get(undefined) ?? []).forEach((r) => place(r, 0));
    return { kids, pos, width: Math.max(1, leaf) * SLOT - (SLOT - W), height: depthMax * LEVEL + H };
  }, [nodes]);

  const statusOf = (n: OrgNode) => overrides[n.id] ?? n.status ?? "idle";
  const agents = nodes.filter((n) => n.kind === "agent");
  const people = nodes.filter((n) => n.kind === "person").length;
  const working = agents.filter((a) => statusOf(a) === "working").length;
  const waiting = agents.filter((a) => statusOf(a) === "waiting").length;

  return (
    <section aria-label={title} className={cn("max-w-full", className)} style={{ width: layout.width }}>
      <header className="flex h-5 items-center">
        <h3 className="text-[13.5px] font-medium text-fg">{title}</h3>
        <span className="ml-auto flex items-center gap-[9px] text-[12.5px] text-subtle" aria-live="polite">
          {waiting > 0 && (
            <span className="animate-pop-in rounded-[5px] bg-[#3a2819] px-[7px] text-[12px] font-medium leading-[19px] text-[#f0a955]">
              {waiting} waiting
            </span>
          )}
          <span className="tabular-nums">
            {people} people · {working}/{agents.length} working
          </span>
        </span>
      </header>

      <div className="relative mt-[18px]" style={{ height: layout.height }} role="tree">
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" strokeWidth="1.25" strokeLinecap="round">
          {nodes.map((p) => {
            const c = layout.kids.get(p.id) ?? [];
            if (!c.length) return null;
            const pp = layout.pos.get(p.id)!;
            const px = pp.x + W / 2;
            const y0 = pp.y + H;
            const ym = y0 + 17.5;
            return (
              <g key={p.id}>
                {c.map((k) => {
                  const kp = layout.pos.get(k.id)!;
                  const kx = kp.x + W / 2;
                  const d = kx === px ? `M${px} ${y0 + 3.5}V${kp.y - 4}` : (() => {
                    const s = kx < px ? -1 : 1;
                    const r = Math.min(6, Math.abs(kx - px) / 2);
                    return `M${px} ${y0 + 3.5}V${ym - r}q0 ${r} ${s * r} ${r}H${kx - s * r}q${s * r} 0 ${s * r} ${r}V${kp.y - 4}`;
                  })();
                  const hot = statusOf(k) === "waiting";
                  return (
                    <g key={k.id}>
                      <path d={d} stroke="#4b4b50" pathLength={1} strokeDasharray={`${intro} 1`} />
                      <path d={d} stroke="#c98a3e" strokeWidth="1.5" className="transition-opacity duration-500" opacity={hot ? 1 : 0} />
                      <path
                        d={`M${kx - 3.5} ${kp.y - 6.5}h7l-3.500 6Z`}
                        className="transition-[fill,opacity] duration-500"
                        fill={hot ? "#c98a3e" : "#55555a"}
                        opacity={intro >= 1 ? 1 : 0}
                      />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>

        {nodes.map((n) => {
          const p = layout.pos.get(n.id);
          if (!p) return null;
          const kids = layout.kids.get(n.id) ?? [];
          const owned: OrgNode[] = [];
          const walk = (id: string) =>
            (layout.kids.get(id) ?? []).forEach((k) => {
              if (k.kind === "agent") {
                owned.push(k);
                walk(k.id);
              }
            });
          walk(n.id);
          const leads = kids.length > 0 && kids.every((k) => k.kind === "person");
          const status = statusOf(n);
          const ask = kids.find((k) => k.kind === "agent" && statusOf(k) === "waiting" && asked.has(k.id));
          const flagged = n.kind === "agent" ? status === "waiting" : kids.some((k) => statusOf(k) === "waiting" && asked.has(k.id));
          const tint = n.color ?? "#8a8a90";
          return (
            <div
              key={n.id}
              role="treeitem"
              aria-description={n.kind === "agent" ? status : undefined}
              className={cn(
                "absolute rounded-[10px] bg-[#1c1c1e] shadow-[0_0_0_1px_rgb(255_255_255/0.05),0_1px_2px_rgb(0_0_0/0.3)] transition-shadow duration-500",
                ask && "shadow-[0_0_0_1px_rgb(201_138_62/0.3),0_0_0_4px_rgb(201_138_62/0.08)]",
              )}
              style={{ left: p.x, top: p.y, width: W, height: H }}
            >
              <button
                type="button"
                onClick={() => onNodeSelect?.(n)}
                className="flex h-[52px] w-full items-center gap-[9px] rounded-[10px] pl-[10px] pr-2 text-left shadow-[inset_0_0_0_1px_rgb(255_255_255/0.04)] transition-[filter] duration-150 hover:brightness-110"
                style={{
                  background:
                    n.kind === "agent"
                      ? `linear-gradient(120deg, color-mix(in srgb, ${tint} 16%, #27272a), color-mix(in srgb, ${tint} 5%, #27272a) 75%)`
                      : "#27272a",
                }}
              >
                <span className="relative shrink-0">
                  {n.kind === "person" ? (
                    <span className="flex size-[30px] items-center justify-center overflow-hidden rounded-full bg-[#3a3a3e]">{n.avatar}</span>
                  ) : (
                    <span
                      className="flex size-[30px] items-center justify-center rounded-lg border"
                      style={{ background: `color-mix(in srgb, ${tint} 22%, #27272a)`, borderColor: `color-mix(in srgb, ${tint} 30%, #27272a)` }}
                    >
                      <span className={cn("flex", status === "working" && "animate-pulse-soft", status === "idle" && "opacity-60")}>{n.avatar}</span>
                    </span>
                  )}
                  {flagged && (
                    <span className="absolute -right-[3px] -top-[3px] size-[9px] animate-pop-in rounded-full border-[1.5px] border-[#27272a] bg-[#f0a955]" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium leading-[17px] text-fg">{n.name}</span>
                  <span className="flex items-center gap-[5px] text-[12px] leading-[16px] text-muted">
                    {n.modelIcon && <span className="flex size-[11px] shrink-0 items-center justify-center">{n.modelIcon}</span>}
                    <span className="truncate">{n.subtitle}</span>
                  </span>
                </span>
              </button>

              <div className="flex h-[28.5px] items-center pl-[10px] pr-[10px]">
                {n.kind === "person" ? (
                  ask ? (
                    <button
                      type="button"
                      key="ask"
                      onClick={() => onEscalationOpen?.(ask, n)}
                      className="-mx-1 flex h-[22px] flex-1 animate-fade-in items-center gap-[6px] rounded-[5px] px-1 text-[12px] font-medium text-[#f0a955] transition-colors hover:bg-[#3a2819]"
                    >
                      <span
                        className="flex size-[15px] items-center justify-center rounded-[4px] border [&>*]:scale-[0.62]"
                        style={{ background: `color-mix(in srgb, ${ask.color ?? AMBER} 22%, #27272a)`, borderColor: `color-mix(in srgb, ${ask.color ?? AMBER} 30%, #27272a)` }}
                      >
                        {ask.avatar}
                      </span>
                      {ask.name} asks
                      <ArrowRight className="ml-auto size-[10px]" strokeWidth={2} />
                    </button>
                  ) : (
                    <span className="flex items-center gap-[6px] text-[12px] text-muted">
                      <span className="flex gap-[2px]">
                        {(leads ? kids : owned).map((k) =>
                          k.kind === "person" ? (
                            <span key={k.id} className="-mr-[3px] flex size-[14px] items-center justify-center overflow-hidden rounded-full border border-[#1c1c1e] bg-[#3a3a3e] [&>*]:size-full">
                              {k.avatar}
                            </span>
                          ) : (
                            <span
                              key={k.id}
                              className="flex size-[14px] items-center justify-center rounded-[4px] border [&>*]:scale-[0.6]"
                              style={{ background: `color-mix(in srgb, ${k.color ?? "#888"} 22%, #27272a)`, borderColor: `color-mix(in srgb, ${k.color ?? "#888"} 30%, #27272a)` }}
                            >
                              {k.avatar}
                            </span>
                          ),
                        )}
                      </span>
                      <span className={leads ? "ml-[3px]" : undefined}>
                        {leads ? `Leads ${kids.length} people` : `Owns ${owned.length} ${owned.length === 1 ? "agent" : "agents"}`}
                      </span>
                    </span>
                  )
                ) : (
                  <>
                    <span className="flex items-center">
                      {n.tools?.map((t, i) => (
                        <span key={i} className={cn("flex size-[16px] items-center justify-center rounded-[4.5px] border-[1.5px] border-[#1c1c1e] bg-white", i > 0 && "-ml-[3px]")}>
                          {t}
                        </span>
                      ))}
                      {!!n.moreTools && <span className="ml-[5px] text-[11px] text-subtle">+{n.moreTools}</span>}
                    </span>
                    <span
                      key={status}
                      className={cn(
                        "ml-auto animate-fade-in text-[11.5px]",
                        status === "working" && "text-muted",
                        status === "idle" && "text-faint",
                        status === "waiting" && "-mr-1 rounded-[4px] bg-[#3a2819] px-[5px] font-medium leading-[17px] text-[#f0a955]",
                      )}
                    >
                      {status === "working" ? "Working" : status === "waiting" ? "Waiting" : "Idle"}
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" strokeWidth="1.25">
          {nodes.map((p) => {
            const c = layout.kids.get(p.id) ?? [];
            if (!c.length) return null;
            const pp = layout.pos.get(p.id)!;
            return (
              <circle
                key={p.id}
                cx={pp.x + W / 2}
                cy={pp.y + H}
                r={3.25}
                fill="#1f1f21"
                className="transition-[stroke] duration-500"
                stroke={c.some((k) => statusOf(k) === "waiting") ? "#c98a3e" : "#55555a"}
              />
            );
          })}
        </svg>
      </div>
    </section>
  );
}
