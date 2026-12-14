import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

export type OrgAgentStatus = "working" | "waiting" | "idle";

/** A question an agent is waiting on, shown with Reply / Approve in its owner's detail card. */
export interface OrgAsk {
  /** Id of the agent that asks. */
  agentId: string;
  /** What the agent asks, e.g. "Refund €640 for order #48213?". */
  question: ReactNode;
}

export interface OrgNode {
  id: string;
  /** Id of the person / agent this node reports to. Omit for the root. */
  parentId?: string;
  kind: "person" | "agent";
  name: string;
  /** Role for people, model name for agents. */
  subtitle?: string;
  /** People: avatar (an `<img>` or initials). Agents: glyph shown in the tinted tile when `glyph` is not set. */
  avatar?: ReactNode;
  /** Agents: 3x3 pixel glyph drawn in the tint, one string per row (`"101"`); lit cells twinkle while the agent works. */
  glyph?: string[];
  /** Agents: tint colour of the card and tile. */
  color?: string;
  /** Agents: tint in the light theme (defaults to `color`). */
  colorLight?: string;
  /** Agents: model vendor mark before the model name. */
  modelIcon?: ReactNode;
  /** Agents: tool marks (rendered on small white tiles). */
  tools?: ReactNode[];
  /** Agents: names of every tool, the ones counted in `moreTools` included; read out with the card. */
  toolNames?: string[];
  /** Agents: number of further tools not shown. */
  moreTools?: number;
  /** Agents: current status. */
  status?: OrgAgentStatus;
  /** People: the open question of one of their agents, shown with Reply / Approve in the detail card. */
  ask?: OrgAsk;
}

export interface OrgStatusEvent {
  /** Seconds after mount. */
  at: number;
  nodeId: string;
  status: OrgAgentStatus;
}

/** Every UI text of the chart, so it can be translated. Entries that carry values are functions. */
export interface AgentOrgChartLabels {
  /** Header badge with the number of waiting agents, e.g. "2 waiting". */
  waiting: (count: number) => ReactNode;
  /** Header summary, e.g. "3 people · 2/5 working". */
  summary: (people: number, working: number, agents: number) => ReactNode;
  /** Detail card: who asks, e.g. "Atlas asks". */
  asks: (agentName: string) => ReactNode;
  /** Footer of a person who leads other people, e.g. "Leads 3 people". */
  leads: (count: number) => string;
  /** Footer of a person who owns agents, e.g. "Owns 1 agent". */
  owns: (count: number) => string;
  /** Status word on an agent's card. */
  statuses: Record<OrgAgentStatus, string>;
  /** Accessible description of an agent's status. */
  statusDescriptions: Record<OrgAgentStatus, string>;
  /** Detail card: label before the person this one reports to. */
  reportsTo: string;
  /** Detail card: reply button of an open question. */
  reply: string;
  /** Detail card: approve button of an open question. */
  approve: string;
  /** Detail card: accessible name of the close action. */
  close: string;
  /** Accessible name of a person's card, e.g. "Noah Bennett, Support lead, owns 2 agents, 1 request waiting". Keep the card's visible text in it, in order. */
  personLabel: (
    node: OrgNode,
    info: { leads: number; owns: number; waiting: number },
  ) => string;
  /** Accessible name of an agent's card, e.g. "Triage, Haiku 4.5, Working, uses Linear, Slack"; `status` is the status word. Keep the card's visible text (and "+N" more tools) in it, in order. */
  agentLabel: (node: OrgNode, status: string) => string;
  /** Accessible name of the detail card, e.g. "Lena Hoffmann – details". */
  details: (name: string) => string;
  /** Read out when an agent asks its owner, e.g. "Refunds asks Noah Bennett: Refund €640?". */
  announce: (
    agentName: string,
    ownerName: string,
    question?: ReactNode,
  ) => ReactNode;
}

export interface AgentOrgChartProps extends Omit<
  HTMLAttributes<HTMLElement>,
  "title"
> {
  /** Team name. */
  title: string;
  nodes: OrgNode[];
  /** Scripted status changes, applied over time while `autoPlay` is on. */
  events?: OrgStatusEvent[];
  /** Plays the intro and applies `events` over time. It never calls `onNodeSelect` or `onEscalationOpen`. */
  autoPlay?: boolean;
  /** Seconds between an agent starting to wait and its owner being asked. */
  escalationDelay?: number;
  /** Called when a card is activated. */
  onNodeSelect?: (node: OrgNode) => void;
  /** Called when the card of an owner who has been asked is activated, with the asking agent and the owner. */
  onEscalationOpen?: (agent: OrgNode, owner: OrgNode) => void;
  /** Id of the person whose detail card is open, or `null` for none (controlled). Activating a person's card toggles it. Only people open a card. */
  openNode?: string | null;
  /** Initial open card when `openNode` is not set. Closed by default. */
  defaultOpenNode?: string | null;
  /** Called with the id of the card that opens, or `null` when it closes (Esc, click outside, activating the open card again). */
  onOpenNodeChange?: (id: string | null) => void;
  /** Called when "Approve" in a person's card is activated. The card stays open until the app closes it. */
  onApprove?: (node: OrgNode, ask: OrgAsk) => void;
  /** Called when "Reply" in a person's card is activated. */
  onReply?: (node: OrgNode, ask: OrgAsk) => void;
  /** Override any UI text. */
  labels?: Partial<AgentOrgChartLabels>;
}

const defaultLabels: AgentOrgChartLabels = {
  waiting: (n) => (
    <>
      <span className="inline-block">{n}</span>{" waiting"}
    </>
  ),
  summary: (people, working, agents) => (
    <>
      {people} people · <Roll value={working} />/{agents} working
    </>
  ),
  asks: (name) => <>{name} asks</>,
  leads: (n) => `Leads ${n} people`,
  owns: (n) => `Owns ${n} ${n === 1 ? "agent" : "agents"}`,
  statuses: { working: "Working", waiting: "Waiting", idle: "Idle" },
  statusDescriptions: { working: "working", waiting: "waiting", idle: "idle" },
  reportsTo: "Reports to",
  reply: "Reply",
  approve: "Approve",
  close: "Close",
  personLabel: (n, { leads, owns, waiting }) =>
    [
      n.name,
      n.subtitle,
      leads
        ? `leads ${leads} people`
        : owns
          ? `owns ${owns} ${owns === 1 ? "agent" : "agents"}`
          : undefined,
      waiting
        ? `${waiting} ${waiting === 1 ? "request" : "requests"} waiting`
        : undefined,
    ]
      .filter(Boolean)
      .join(", "),
  agentLabel: (n, status) =>
    [
      n.name,
      n.subtitle,
      n.moreTools ? `+${n.moreTools}` : undefined,
      status,
      n.toolNames?.length ? `uses ${n.toolNames.join(", ")}` : undefined,
    ]
      .filter(Boolean)
      .join(", "),
  details: (name) => `${name} – details`,
  announce: (agent, owner, question) => (
    <>
      {agent} asks {owner}
      {question ? <>: {question}</> : null}
    </>
  ),
};

const W = 182;
const H = 80;
const GAP = 14;
const LEVEL = 116;
/** Drop from a parent's bottom edge to the horizontal run of its connectors. */
const RUN = 18;
const CORNER = 6;
/** Connector colours: a hairline mix of white into the surface, dimmer while another card is in focus; amber when escalated. */
const LINE = "color-mix(in srgb, var(--color-white) 22%, var(--color-surface))";
const LINE_DIM =
  "color-mix(in srgb, var(--color-white) 10%, var(--color-surface))";
const LINE_HOT = "color-mix(in srgb, var(--aoc-amber) 60%, var(--color-surface))";
/** Tint of an agent as CSS variables; `TINT` picks the one of the current theme into `--t`. */
const tintVars = (n: OrgNode) =>
  ({ "--tint-d": n.color ?? "#8a8a90", "--tint-l": n.colorLight ?? n.color ?? "#8a8a90" }) as CSSProperties;
const TINT = "[--t:var(--tint-d)] light:[--t:var(--tint-l)]";
const DIM = 0.45;

const STYLES =
  "@keyframes ui-aoc-sheen{from{background-position:130% 0}to{background-position:-30% 0}}" +
  "@keyframes ui-aoc-roll{from{opacity:.35;transform:translateY(.6em)}}" +
  "@keyframes ui-aoc-in{from{opacity:0;transform:translateY(4px) scale(.97)}}" +
  "@keyframes ui-aoc-card{from{opacity:0;transform:translateY(-4px) scale(.98)}}";

/** A number that rolls up into place when it changes (not on mount). */
function Roll({ value }: { value: number }) {
  const first = useRef(value);
  const changed = useRef(false);
  if (value !== first.current) changed.current = true;
  return (
    <span
      key={value}
      className={cn(
        "inline-block",
        changed.current && "animate-[ui-aoc-roll_0.36s_var(--ease-grow)_both]",
      )}
    >
      {value}
    </span>
  );
}

type Box = { x: number; y: number; w: number };

/** The escalation running up a connector, from the agent to its owner, over and over. */
function FlowPath({ d }: { d: string }) {
  const ref = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const length = el.getTotalLength?.() ?? 0;
    el.style.strokeDasharray = `${length} ${length}`;
    el.style.strokeDashoffset = `${length}px`;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      el.style.strokeDashoffset = "0px";
      return;
    }
    const anim = el.animate?.(
      [
        { strokeDashoffset: `${length}px` },
        { strokeDashoffset: `${-length}px` },
      ],
      {
        duration: 2300,
        iterations: Infinity,
        easing: "linear",
      },
    );
    return () => anim?.cancel();
  }, [d]);
  return <path ref={ref} d={d} stroke={LINE_HOT} />;
}

/** Who owns which agent: people and agents in one reporting tree; a waiting agent escalates to its owner. */
export function AgentOrgChart({
  title,
  nodes,
  events = [],
  autoPlay = true,
  escalationDelay = 1.6,
  onNodeSelect,
  onEscalationOpen,
  openNode,
  defaultOpenNode = null,
  onOpenNodeChange,
  onApprove,
  onReply,
  labels: labelOverrides,
  className,
  style,
  ...props
}: AgentOrgChartProps) {
  const text = {
    ...defaultLabels,
    ...labelOverrides,
    statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses },
    statusDescriptions: {
      ...defaultLabels.statusDescriptions,
      ...labelOverrides?.statusDescriptions,
    },
  };
  const [overrides, setOverrides] = useState<Record<string, OrgAgentStatus>>(
    {},
  );
  const [asked, setAsked] = useState<Set<string>>(
    () => new Set(nodes.filter((n) => n.status === "waiting").map((n) => n.id)),
  );
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openNode,
    defaultValue: defaultOpenNode,
    onChange: onOpenNodeChange,
  });
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastOpen = useRef<string | null>(null);

  useEffect(() => {
    if (!autoPlay) return;
    const timers = events.flatMap((e) => {
      const ask = () => setAsked((s) => new Set(s).add(e.nodeId));
      const a = window.setTimeout(() => {
        setOverrides((o) => ({ ...o, [e.nodeId]: e.status }));
        if (e.status !== "waiting")
          setAsked((s) => new Set([...s].filter((id) => id !== e.nodeId)));
        else if (escalationDelay <= 0) ask();
      }, e.at * 1000);
      if (e.status !== "waiting" || escalationDelay <= 0) return [a];
      return [a, window.setTimeout(ask, (e.at + escalationDelay) * 1000)];
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [autoPlay, events, escalationDelay]);

  const layout = useMemo(() => {
    const kids = new Map<string | undefined, OrgNode[]>();
    nodes.forEach((n) =>
      kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]),
    );
    const width = new Map<string, number>();
    const measure = (n: OrgNode): number => {
      const c = kids.get(n.id) ?? [];
      const w = Math.max(
        W,
        c.reduce((s, k) => s + measure(k), 0) + GAP * Math.max(0, c.length - 1),
      );
      width.set(n.id, w);
      return w;
    };
    const roots = kids.get(undefined) ?? [];
    roots.forEach(measure);
    const box = new Map<string, Box>();
    const order: OrgNode[] = [];
    const edges: { parent: OrgNode; child: OrgNode }[] = [];
    let depthMax = 0;
    const place = (n: OrgNode, left: number, depth: number) => {
      const w = width.get(n.id)!;
      depthMax = Math.max(depthMax, depth);
      box.set(n.id, { x: left + (w - W) / 2, y: depth * LEVEL, w });
      order.push(n);
      const c = kids.get(n.id) ?? [];
      const cw =
        c.reduce((s, k) => s + width.get(k.id)!, 0) +
        GAP * Math.max(0, c.length - 1);
      let x = left + (w - cw) / 2;
      c.forEach((k) => {
        edges.push({ parent: n, child: k });
        place(k, x, depth + 1);
        x += width.get(k.id)! + GAP;
      });
    };
    let x = 0;
    roots.forEach((r) => {
      place(r, x, 0);
      x += width.get(r.id)! + GAP;
    });
    return {
      kids,
      box,
      order,
      edges,
      width: Math.max(W, x - GAP),
      height: depthMax * LEVEL + H,
    };
  }, [nodes]);

  const outer = layout.width + 2;
  const fit = useFitScale<HTMLDivElement>(outer);
  const statusOf = (n: OrgNode) => overrides[n.id] ?? n.status ?? "idle";
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const agents = nodes.filter((n) => n.kind === "agent");
  const people = nodes.filter((n) => n.kind === "person").length;
  const working = agents.filter((a) => statusOf(a) === "working").length;
  const waiting = agents.filter((a) => statusOf(a) === "waiting").length;
  const open =
    openId == null
      ? undefined
      : nodes.find((n) => n.id === openId && n.kind === "person");
  if (open) lastOpen.current = open.id;

  /** Agents below a node, through other agents only (the ones a person owns). */
  const ownedOf = (id: string) => {
    const owned: OrgNode[] = [];
    const walk = (nodeId: string) =>
      (layout.kids.get(nodeId) ?? []).forEach((k) => {
        if (k.kind === "agent") {
          owned.push(k);
          walk(k.id);
        }
      });
    walk(id);
    return owned;
  };
  const askingOf = (n: OrgNode) =>
    (layout.kids.get(n.id) ?? []).filter(
      (k) => k.kind === "agent" && statusOf(k) === "waiting" && asked.has(k.id),
    );
  const hot = (k: OrgNode) => statusOf(k) === "waiting" && asked.has(k.id);

  // The card in focus (open, hovered or focused) and the people above it stay lit; everything else recedes.
  const activeId = open?.id ?? hoverId ?? focusId;
  const lit = useMemo(() => {
    if (activeId == null) return null;
    const s = new Set<string>();
    for (
      let n = byId.get(activeId);
      n;
      n = n.parentId ? byId.get(n.parentId) : undefined
    )
      s.add(n.id);
    return s;
  }, [activeId, byId]);
  const isLit = (id: string) => !lit || lit.has(id);

  const close = (refocus: boolean) => {
    setOpenId(null);
    if (refocus)
      rootRef.current
        ?.querySelector<HTMLElement>(`[data-org-node="${lastOpen.current}"]`)
        ?.focus({ preventScroll: true });
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  const isOpen = !!open;
  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      // The cards toggle the panel themselves; a press on one must not close it first.
      if (t?.closest?.("[data-org-node]") || dialogRef.current?.contains(t))
        return;
      closeRef.current(false);
    };
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && closeRef.current(true);
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, open?.id]);

  const announcements = nodes
    .filter((n) => n.kind === "person")
    .flatMap((owner) =>
      askingOf(owner).map((agent) => ({
        agent,
        owner,
        question:
          owner.ask?.agentId === agent.id ? owner.ask.question : undefined,
      })),
    );

  const activate = (n: OrgNode) => {
    onNodeSelect?.(n);
    const asking = askingOf(n)[0];
    if (asking) onEscalationOpen?.(asking, n);
    if (n.kind === "person") setOpenId((cur) => (cur === n.id ? null : n.id));
  };

  const edgeIndex = new Map(layout.edges.map((e, i) => [e.child.id, i]));
  const cardIndex = new Map(layout.order.map((n, i) => [n.id, i]));

  const renderCard = (n: OrgNode) => {
    const kids = layout.kids.get(n.id) ?? [];
    const owned = ownedOf(n.id);
    const leads = kids.length > 0 && kids.every((k) => k.kind === "person");
    const status = statusOf(n);
    const asking = askingOf(n);
    const flagged = n.kind === "agent" ? hot(n) : asking.length > 0;
    const active = activeId === n.id;
    const lifted = active && (hoverId === n.id || open?.id === n.id);
    const label =
      n.kind === "person"
        ? text.personLabel(n, {
            leads: leads ? kids.length : 0,
            owns: leads ? 0 : owned.length,
            waiting: asking.length,
          })
        : text.agentLabel(n, text.statuses[status]);
    return (
      <div
        role="treeitem"
        tabIndex={0}
        aria-label={label}
        aria-selected={open?.id === n.id}
        {...(n.kind === "person"
          ? {
              "aria-haspopup": "dialog" as const,
              "aria-expanded": open?.id === n.id,
            }
          : null)}
        data-org-node={n.id}
        onClick={() => activate(n)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            activate(n);
          }
        }}
        onPointerEnter={() => setHoverId(n.id)}
        onPointerLeave={() => setHoverId((h) => (h === n.id ? null : h))}
        onFocus={(e) => e.target === e.currentTarget && setFocusId(n.id)}
        onBlur={() => setFocusId((f) => (f === n.id ? null : f))}
        className={cn(
          "relative flex h-20 w-[182px] shrink-0 cursor-pointer flex-col rounded-[10px] bg-[#232326] text-left light:bg-[#f4f4f5] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          "[transition:box-shadow_0.24s_ease,transform_0.24s_var(--ease-grow),opacity_0.24s_ease]",
          active
            ? "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_8px_18px_-6px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.12),0_8px_18px_-6px_rgb(0_0_0/0.18)]"
            : "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.09),0_1px_2px_0_rgb(0_0_0/0.4)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_1px_-1px_rgb(0_0_0/0.1),0_1px_2px_0_rgb(0_0_0/0.05)]",
          lifted && "[transform:translateY(-1px)]",
          autoPlay && "animate-[ui-aoc-in_0.42s_var(--ease-grow)_backwards]",
        )}
        style={{
          opacity: isLit(n.id) ? undefined : DIM,
          animationDelay: autoPlay
            ? `${cardIndex.get(n.id)! * 0.05}s`
            : undefined,
        }}
      >
        <span
          className={cn(
            "flex h-[52px] shrink-0 items-center gap-[9px] rounded-[10px] bg-[#2c2c30] pl-2.5 pr-2 light:bg-[#fff]",
            n.kind === "agent"
              ? `${TINT} bg-[radial-gradient(90%_130%_at_0%_0%,color-mix(in_srgb,var(--t)_12%,transparent),transparent_70%)] [box-shadow:0_0_0_0.5px_color-mix(in_srgb,var(--t)_26%,transparent),0_1px_2px_0_rgb(0_0_0/0.05)]`
              : "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_0_rgb(0_0_0/0.04)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_0_rgb(0_0_0/0.04)]",
          )}
          style={n.kind === "agent" ? tintVars(n) : undefined}
        >
          {n.kind === "person" ? (
            <Avatar node={n} size={30}>
              {flagged && (
                <span className="absolute right-0 top-0 size-[7px] animate-[ui-pop_0.32s_var(--ease-grow)_both] rounded-[50%] bg-(--aoc-amber) [box-shadow:0_0_0_1.5px_#2c2c30] light:[box-shadow:0_0_0_1.5px_#fff]" />
              )}
            </Avatar>
          ) : (
            <Tile node={n} status={status} size={30}>
              {flagged && (
                <span className="absolute -right-0.5 -top-0.5 size-[9px] animate-[ui-pop_0.32s_var(--ease-grow)_both] rounded-[50%] bg-(--aoc-amber) [box-shadow:0_0_0_2px_#2c2c30] light:[box-shadow:0_0_0_2px_#fff]" />
              )}
            </Tile>
          )}
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-medium leading-[17px] text-white">
              {n.name}
            </span>{" "}
            <span className="flex min-w-0 items-center gap-1 text-[12px] leading-4 text-muted">
              {n.modelIcon && (
                <span className="flex size-3 shrink-0 items-center justify-center [&>svg]:size-3">
                  {n.modelIcon}
                </span>
              )}
              <span className="truncate">{n.subtitle}</span>
            </span>
          </span>
        </span>{" "}
        <span className="flex flex-1 items-center pl-2.5 pr-2.5">
          {n.kind === "person" ? (
            (leads ? kids : owned).length > 0 && (
              <>
                <span className="flex gap-0.5">
                  {(leads ? kids : owned).map((k) =>
                    k.kind === "person" ? (
                      <Avatar key={k.id} node={k} size={14} />
                    ) : (
                      <Tile
                        key={k.id}
                        node={k}
                        status={statusOf(k)}
                        size={14}
                      />
                    ),
                  )}
                </span>
                <span className="ml-1.5 text-[11.5px] font-medium leading-[14px] text-fg-soft">
                  {leads ? text.leads(kids.length) : text.owns(owned.length)}
                </span>
              </>
            )
          ) : (
            <>
              <span className="flex items-center">
                {n.tools?.map((t, i) => (
                  <span
                    key={i}
                    className={cn(
                      "relative flex size-[18px] items-center justify-center rounded-[5px] bg-[#fff] [box-shadow:0_0_0_1.5px_#232326,inset_0_0_0_0.5px_rgb(0_0_0/0.2)] light:[box-shadow:0_0_0_1.5px_#f4f4f5,inset_0_0_0_0.5px_rgb(0_0_0/0.1)] [&>svg]:size-[11px]",
                      i > 0 && "-ml-[5px]",
                    )}
                    style={{ zIndex: (n.tools?.length ?? 0) - i }}
                  >
                    {t}
                  </span>
                ))}
                {!!n.moreTools && (
                  <span className="ml-1 text-[11.5px] font-medium leading-[14px] text-muted tabular-nums">
                    +{n.moreTools}
                  </span>
                )}
              </span>{" "}
              <span
                className={cn(
                  "ml-auto text-[11.5px] font-medium leading-4",
                  status === "working" &&
                    "animate-[ui-aoc-sheen_2.4s_linear_infinite] bg-[linear-gradient(100deg,var(--color-fg-soft)_40%,var(--color-fg)_50%,var(--color-fg-soft)_60%)] bg-[length:250%_100%] bg-clip-text text-transparent",
                  status === "idle" && "text-subtle",
                  status === "waiting" &&
                    "-mr-1 rounded-[5px] bg-[color-mix(in_srgb,var(--aoc-amber)_14%,transparent)] px-[5px] leading-[18px] text-(--aoc-amber-fg)",
                )}
              >
                {text.statuses[status]}
              </span>
            </>
          )}
        </span>
      </div>
    );
  };

  const renderSubtree = (n: OrgNode): ReactNode => {
    const kids = layout.kids.get(n.id) ?? [];
    return (
      <div key={n.id} role="none" className="flex flex-col items-center">
        {renderCard(n)}
        {kids.length > 0 && (
          <div role="group" className="mt-9 flex gap-3.5">
            {kids.map(renderSubtree)}
          </div>
        )}
      </div>
    );
  };

  const center = (id: string) => {
    const b = layout.box.get(id)!;
    return b.x + W / 2 + 1;
  };

  return (
    <section
      {...props}
      ref={rootRef}
      aria-label={title}
      className={cn(
        "relative max-w-full [--aoc-amber-fg:#ffb35c] [--aoc-amber:#ffb35c] light:[--aoc-amber-fg:#b25e00] light:[--aoc-amber:#e08a00]",
        className,
      )}
      style={{ ...style, width: outer }}
    >
      <style href="ui-agent-org-chart" precedence="default">
        {STYLES}
      </style>
      <header className="flex h-5 items-center">
        <h3 className="m-0 text-[13px] font-medium leading-4 text-white">
          {title}
        </h3>
        <span className="ml-auto flex items-center gap-2 text-[12px] leading-4 text-muted tabular-nums">
          {waiting > 0 && (
            <span className="animate-[ui-fade_0.24s_ease_both] rounded-[6px] bg-[color-mix(in_srgb,var(--aoc-amber)_14%,transparent)] px-[7px] font-medium leading-5 text-(--aoc-amber-fg)">
              {text.waiting(waiting)}
            </span>
          )}
          <span>{text.summary(people, working, agents.length)}</span>
        </span>
      </header>

      <div ref={fit.ref} className="relative mt-[18px] w-fit" style={fit.style}>
        <div role="tree" className="relative">
          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
            fill="none"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {layout.edges.map(({ parent, child }) => {
              const i = edgeIndex.get(child.id)!;
              const px = center(parent.id);
              const kx = center(child.id);
              const y0 = layout.box.get(parent.id)!.y + H;
              const ky = layout.box.get(child.id)!.y;
              const ym = y0 + RUN;
              const s = kx < px ? -1 : 1;
              const r = Math.min(CORNER, Math.abs(kx - px) / 2);
              const d =
                kx === px
                  ? `M${px} ${y0}V${ky - 6}`
                  : `M${px} ${y0}V${ym - r}q0 ${r} ${s * r} ${r}H${kx - s * r}q${s * r} 0 ${s * r} ${r}V${ky - 6}`;
              const hotPath =
                kx === px
                  ? `M${kx} ${ky}V${y0}`
                  : `M${kx} ${ky}V${ym + r}q0 ${-r} ${-s * r} ${-r}H${px + s * r}q${-s * r} 0 ${-s * r} ${-r}V${y0}`;
              const isHot = hot(child);
              return (
                <g
                  key={child.id}
                  className="transition-[color] duration-[0.24s] ease-[ease]"
                  style={{ color: isLit(child.id) ? LINE : LINE_DIM }}
                >
                  <path
                    d={d}
                    stroke="currentColor"
                    pathLength={1}
                    strokeDasharray={autoPlay ? 1 : undefined}
                    className={
                      autoPlay
                        ? "animate-[ui-draw_0.62s_var(--ease-grow)_backwards]"
                        : undefined
                    }
                    style={
                      autoPlay
                        ? { animationDelay: `${0.16 + i * 0.06}s` }
                        : undefined
                    }
                  />
                  {isHot && <FlowPath d={hotPath} />}
                  <g
                    className="transition-[color] duration-[0.24s] ease-[ease]"
                    style={{ color: isHot ? LINE_HOT : undefined }}
                  >
                    <path
                      d={`M${kx - 4} ${ky - 7}h8l-4 7z`}
                      fill="currentColor"
                      stroke="none"
                      className={
                        autoPlay
                          ? "animate-[ui-fade_0.2s_ease_backwards]"
                          : undefined
                      }
                      style={
                        autoPlay
                          ? { animationDelay: `${0.64 + i * 0.06}s` }
                          : undefined
                      }
                    />
                  </g>
                </g>
              );
            })}
          </svg>
          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0 z-[1] size-full overflow-visible"
            strokeWidth="1.25"
          >
            {layout.order
              .filter((p) => (layout.kids.get(p.id) ?? []).length > 0)
              .map((p) => {
                const isHot = (layout.kids.get(p.id) ?? []).some(hot);
                return (
                  <circle
                    key={p.id}
                    cx={center(p.id)}
                    cy={layout.box.get(p.id)!.y + H + 0.25}
                    r={3.25}
                    fill="var(--color-canvas)"
                    stroke={isHot ? LINE_HOT : LINE}
                    opacity={isLit(p.id) || isHot ? 1 : 0.5}
                    className={cn(
                      "[transition:opacity_0.24s_ease,stroke_0.24s_ease]",
                      autoPlay && "animate-[ui-fade_0.24s_ease_0.2s_backwards]",
                    )}
                  />
                );
              })}
          </svg>
          <div role="none" className="px-px">
            {(layout.kids.get(undefined) ?? []).map(renderSubtree)}
          </div>
        </div>
        {open && (
          <div
            ref={dialogRef}
            role="dialog"
            tabIndex={-1}
            aria-label={text.details(open.name)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                close(true);
              }
            }}
            className="absolute z-10 w-[284px] animate-[ui-aoc-card_0.18s_var(--ease-grow)_both] rounded-xl bg-[#2c2c30] p-3 outline-none [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_16px_36px_-12px_rgb(0_0_0/0.7),0_4px_10px_-4px_rgb(0_0_0/0.4)] light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_16px_36px_-12px_rgb(0_0_0/0.2),0_4px_10px_-4px_rgb(0_0_0/0.1)]"
            style={{
              left: Math.min(Math.max(0, center(open.id) - 142), outer - 284),
              top: layout.box.get(open.id)!.y + H + 8,
            }}
          >
            <OrgDetail
              node={open}
              parent={nodes.find((n) => n.id === open.parentId)}
              owned={ownedOf(open.id)}
              asking={askingOf(open)}
              statusOf={statusOf}
              text={text}
              onApprove={onApprove}
              onReply={onReply}
            />
          </div>
        )}
      </div>

      <span
        role="status"
        className="sr-only left-0 top-0 text-[13px] text-fg-soft"
      >
        {announcements.map(({ agent, owner, question }, i) => (
          <Fragment key={agent.id}>
            {i > 0 && " "}
            {text.announce(agent.name, owner.name, question)}
          </Fragment>
        ))}
      </span>
    </section>
  );
}

/** Round person avatar on a faint grey disc. */
function Avatar({
  node,
  size,
  children,
}: {
  node: OrgNode;
  size: 30 | 28 | 18 | 14;
  children?: ReactNode;
}) {
  return (
    <span
      className="relative flex shrink-0 items-center justify-center rounded-[50%] bg-[#7f7f7f]/10 [&>img]:size-full [&>img]:rounded-[50%] [&>img]:object-cover [&>img]:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.08)] [&>svg]:size-full [&>svg]:rounded-[50%]"
      style={{ width: size, height: size }}
    >
      {node.avatar}
      {children}
    </span>
  );
}

/** Tinted agent tile with its pixel glyph (or `avatar`). */
function Tile({
  node,
  status,
  size,
  children,
}: {
  node: OrgNode;
  status: OrgAgentStatus;
  size: 30 | 18 | 14;
  children?: ReactNode;
}) {
  const big = size === 30;
  const px = big ? 3 : size === 18 ? 2 : 1.5;
  const gap = big ? 1.5 : 1;
  const grid = px * 3 + gap * 2;
  return (
    <span
      className={cn(
        "relative shrink-0 bg-[color-mix(in_srgb,var(--t)_16%,#2c2c30)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--t)_32%,transparent)] light:bg-[color-mix(in_srgb,var(--t)_11%,#fff)]",
        TINT,
        big ? "rounded-[8px]" : "rounded-[3.5px]",
      )}
      style={{ ...tintVars(node), width: size, height: size }}
    >
      {node.glyph ? (
        node.glyph.flatMap((row, r) =>
          [...row].map((cell, c) =>
            cell === "1" ? (
              <i
                key={`${r}${c}`}
                className={cn(
                  "absolute",
                  big ? "rounded-[1px]" : "rounded-[0.5px]",
                  status === "working" &&
                    "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]",
                )}
                style={{
                  width: px,
                  height: px,
                  left: (size - grid) / 2 + c * (px + gap),
                  top: (size - grid) / 2 + r * (px + gap),
                  background: "var(--t)",
                  opacity: status === "idle" ? 0.4 : undefined,
                  animationDelay:
                    status === "working" ? `${(r + c) * 0.12}s` : undefined,
                }}
              />
            ) : null,
          ),
        )
      ) : (
        <span className="absolute inset-0 flex items-center justify-center">
          {node.avatar}
        </span>
      )}
      {children}
    </span>
  );
}

interface OrgDetailProps {
  node: OrgNode;
  parent?: OrgNode;
  owned: OrgNode[];
  asking: OrgNode[];
  statusOf: (n: OrgNode) => OrgAgentStatus;
  text: AgentOrgChartLabels;
  onApprove?: (node: OrgNode, ask: OrgAsk) => void;
  onReply?: (node: OrgNode, ask: OrgAsk) => void;
}

/** Body of a person's detail card: who they are, the open question, who they report to, the agents they own. */
function OrgDetail({
  node,
  parent,
  owned,
  asking,
  statusOf,
  text,
  onApprove,
  onReply,
}: OrgDetailProps) {
  const ask =
    node.ask && asking.some((a) => a.id === node.ask!.agentId)
      ? node.ask
      : undefined;
  const askingAgent = ask ? owned.find((a) => a.id === ask.agentId) : undefined;
  return (
    <>
      <span className="flex items-center gap-[9px]">
        <Avatar node={node} size={28} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] font-medium leading-[18px] text-white">
            {node.name}
          </span>
          <span className="block truncate text-[12px] leading-4 text-muted">
            <span>{node.subtitle}</span>
          </span>
        </span>
      </span>

      {ask && (
        <div className="mt-[9px] rounded-lg bg-[color-mix(in_srgb,var(--aoc-amber)_10%,transparent)] p-[9px] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,var(--aoc-amber)_30%,transparent)]">
          {askingAgent && (
            <p className="m-0 flex items-center gap-1.5 text-[12px] font-medium leading-[18px] text-(--aoc-amber-fg)">
              <Tile
                node={askingAgent}
                status={statusOf(askingAgent)}
                size={18}
              />
              {text.asks(askingAgent.name)}
            </p>
          )}
          <p className="m-0 mt-1 text-[13px] font-medium leading-[18px] text-white">
            {ask.question}
          </p>
          <div className="mt-3 flex justify-end gap-1.5">
            <Button
              size="sm"
              onClick={() => onReply?.(node, ask)}
              className="h-6 px-[7px] text-[12px]"
            >
              {text.reply}
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => onApprove?.(node, ask)}
              className="h-6 px-[7px] text-[12px]"
            >
              {text.approve}
            </Button>
          </div>
        </div>
      )}

      {parent && (
        <div className="mt-2.5 flex items-center border-t border-white/[0.08] pt-2.5 text-[12px] leading-[18px] text-muted">
          <span className="w-[84px] shrink-0">{text.reportsTo}</span>
          <span className="flex min-w-0 items-center gap-[7px] text-white">
            <Avatar node={parent} size={18} />
            <span className="truncate">{parent.name}</span>
          </span>
        </div>
      )}

      {owned.length > 0 && (
        <div className="mt-2.5 border-t border-white/[0.08] pt-2.5">
          <p className="m-0 text-[12px] leading-4 text-muted">
            {text.owns(owned.length)}
          </p>
          <ul className="m-0 mt-1 list-none p-0">
            {owned.map((a) => {
              const st = statusOf(a);
              return (
                <li
                  key={a.id}
                  className="flex h-7 items-center gap-[7px] text-[12px] text-white"
                >
                  <Tile node={a} status={st} size={18} />
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  {a.modelIcon && (
                    <span className="flex size-3 shrink-0 items-center justify-center [&>svg]:size-3">
                      {a.modelIcon}
                    </span>
                  )}
                  <span
                    className={cn(
                      "text-[11.5px] font-medium",
                      st === "working" && "text-fg-soft",
                      st === "idle" && "text-subtle",
                      st === "waiting" &&
                        "rounded-[5px] bg-[color-mix(in_srgb,var(--aoc-amber)_14%,transparent)] px-[5px] leading-[18px] text-(--aoc-amber-fg)",
                    )}
                  >
                    {text.statuses[st]}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
