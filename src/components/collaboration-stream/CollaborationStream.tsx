import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { ToggleGroup } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, AtSign, CodeXml, FileSpreadsheet, FileText } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ types */

/** A participant in the stream: the user or an agent. */
export interface StreamAgent {
  /** Stable id, referenced by items. */
  id: string;
  /** Display name. */
  name: string;
  /** Glyph colour (any CSS colour). */
  color: string;
  /**
   * 3x3 dot glyph, row by row (9 entries, truthy = dot). A full grid is drawn while the agent is writing.
   * Defaults to a full grid.
   */
  pattern?: ReadonlyArray<0 | 1 | boolean>;
  /** The local user: their messages are right-aligned bubbles without a glyph. */
  self?: boolean;
}

/** Inline part of a message body: plain text or an app/entity reference with a small icon tile. */
export type StreamBodyPart = string | { icon: ReactNode; text: string };

/** File or tool-call chip under a message. */
export interface StreamAttachment {
  /** `tool` shows a code glyph, `sheet` a spreadsheet, `file` a document. */
  kind: "tool" | "file" | "sheet";
  label: string;
}

/** Who a message is addressed to, optionally quoting the brief it answers. */
export interface StreamTarget {
  /** Agent id. */
  agent: string;
  /** Prefix the agent with "to". */
  to?: boolean;
  /** Quoted brief shown under the agent name. Without it, a compact chip is drawn. */
  quote?: string;
}

interface StreamItemBase {
  /** Stable id. */
  id: string;
  /** Time in ms at which the item appears. Omit (or 0) to show it from the start. */
  at?: number;
}

export interface StreamMessage extends StreamItemBase {
  type: "message";
  /** Author agent id. */
  from: string;
  /** Clock time shown once the message is complete. */
  time?: string;
  target?: StreamTarget;
  body: StreamBodyPart[];
  attachments?: StreamAttachment[];
  /** Time in ms at which the author finishes writing. Before it, a shimmering "Writing..." is shown. */
  doneAt?: number;
}

export interface StreamSystemEvent extends StreamItemBase {
  type: "system";
  /** Agent id doing the action. */
  actor: string;
  /** Verb, e.g. "started". */
  action: string;
  /** Agent id acted upon. */
  subject: string;
}

export type StreamItem = StreamMessage | StreamSystemEvent;

/** Fixed UI texts of the stream, so they can be translated. `everyoneLabel`, `liveLabel`, `writingLabel`, `placeholder` and `audienceLabel` stay separate props. */
export interface CollaborationStreamLabels {
  /** Accessible name of the filter tabs. */
  filterMessages: string;
  /** Accessible name of the message log. */
  agentMessages: string;
  /** Accessible name of the stacked composer's send button. */
  send: string;
  /** Prefix before the addressed agent when a target has `to`. */
  to: string;
}

export interface CollaborationStreamProps extends Omit<HTMLAttributes<HTMLDivElement>, "onChange"> {
  /** Everyone who can appear in the stream. */
  agents: StreamAgent[];
  /** Messages and system events, in order. */
  items: StreamItem[];
  /** Agent ids offered as filter tabs after "Everyone". Defaults to every agent. */
  filters?: string[];
  /** Label of the unfiltered tab. */
  everyoneLabel?: string;
  /** Controlled filter (`"all"` or an agent id). */
  filter?: string;
  /** Initial filter when uncontrolled. */
  defaultFilter?: string;
  /** Called when a filter tab is picked. */
  onFilterChange?: (filter: string) => void;
  /** Live badge label. `null` hides the badge. */
  liveLabel?: string | null;
  /** Label shown while an agent is writing. */
  writingLabel?: string;
  /** Composer placeholder. */
  placeholder?: string;
  /**
   * Composer layout. `"inline"` is a single input row; `"stacked"` is a taller box with the input on top and a
   * second row holding an "@ <audience>" hint and a round send button. Defaults to `"inline"`.
   */
  composer?: "inline" | "stacked";
  /** Text after the @ icon in the stacked composer's second row. Defaults to "to everyone". Ignored when `composer` is "inline". */
  audienceLabel?: string;
  /** Called with the composer text (and the agent named with `@name`, if any) on Enter. */
  onSend?: (text: string, mention?: string) => void;
  /** Play the timeline (`at` / `doneAt`) in real time. */
  autoPlay?: boolean;
  /** Restart from 0 after `duration`. */
  loop?: boolean;
  /** Timeline length in ms. */
  duration?: number;
  /** Freeze the timeline at this time (ms). Overrides `autoPlay`. */
  time?: number;
  /** Total height in px. */
  height?: number;
  /** Override any fixed UI text. */
  labels?: Partial<CollaborationStreamLabels>;
}

const defaultLabels: CollaborationStreamLabels = {
  filterMessages: "Filter messages",
  agentMessages: "Agent messages",
  send: "Send",
  to: "to",
};

/* ------------------------------------------------------------------ glyph */

const FULL = [1, 1, 1, 1, 1, 1, 1, 1, 1] as const;

/** 3x3 dot glyph used as an agent avatar. */
export function CollabAgentGlyph({
  agent,
  size = 12,
  active,
  className,
}: {
  agent: StreamAgent;
  /** Width/height in px. */
  size?: number;
  /** Draw the full grid (agent is busy). */
  active?: boolean;
  className?: string;
}) {
  const pattern = active ? FULL : (agent.pattern ?? FULL);
  const dot = size / 4;
  const step = (size - dot) / 2;
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={cn("shrink-0", className)}
      fill={agent.color}
    >
      {pattern.map((on, i) =>
        on ? <rect key={i} x={(i % 3) * step} y={Math.floor(i / 3) * step} width={dot} height={dot} rx={dot * 0.18} /> : null,
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ timeline */

function useTimeline(items: StreamItem[], autoPlay: boolean, loop: boolean, duration: number, time?: number) {
  const [t, setT] = useState(0);
  const start = useRef<number | null>(null);
  const boundaries = useMemo(() => {
    const set = new Set<number>();
    for (const it of items) {
      if (it.at && it.at > 0) set.add(it.at);
      if (it.type === "message" && it.doneAt && it.doneAt > 0) set.add(it.doneAt);
    }
    return [...set].sort((a, b) => a - b);
  }, [items]);

  useEffect(() => {
    if (time !== undefined || !autoPlay) {
      start.current = null;
      return;
    }
    if (start.current === null) start.current = performance.now() - t;
    let timer: ReturnType<typeof setTimeout>;
    const tick = (target: number) => {
      // timers can fire a little early: never report a time before the boundary we waited for
      const now = Math.max(target, performance.now() - (start.current ?? 0));
      if (now >= duration) {
        if (!loop) {
          setT(duration);
          return;
        }
        start.current = performance.now();
        setT(0);
        schedule(0);
        return;
      }
      setT(now);
      schedule(now);
    };
    const schedule = (now: number) => {
      const next = Math.min(boundaries.find((b) => b > now) ?? duration, duration);
      timer = setTimeout(() => tick(next), Math.max(0, next - now));
    };
    schedule(performance.now() - start.current);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, loop, duration, time, boundaries]);

  if (time !== undefined) return time;
  if (!autoPlay) return Number.POSITIVE_INFINITY;
  return t;
}

/* ------------------------------------------------------------------ pieces */

function Shimmer({ children }: { children: string }) {
  return (
    <span
      className="animate-[cs-shimmer_1.5s_linear_infinite] bg-clip-text text-transparent motion-reduce:animate-none"
      style={{
        backgroundImage:
          "linear-gradient(90deg, var(--color-muted) 0%, var(--color-muted) 35%, var(--color-fg) 50%, var(--color-muted) 65%, var(--color-muted) 100%)",
        backgroundSize: "250% 100%",
      }}
    >
      <style>{"@keyframes cs-shimmer{from{background-position:100% 0}to{background-position:-50% 0}}"}</style>
      {children}
    </span>
  );
}

function Body({ parts }: { parts: StreamBodyPart[] }) {
  return (
    <p className="text-[0.8125rem] leading-5 text-fg-soft">
      {parts.map((p, i) =>
        typeof p === "string" ? (
          <span key={i}>{p}</span>
        ) : (
          <span key={i} className="whitespace-nowrap">
            <span className="mr-1 inline-flex size-[1.0625rem] translate-y-[0.1875rem] items-center justify-center rounded-[0.3125rem] border border-line-strong bg-[#121214] [&_svg]:size-[0.8125rem]">
              {p.icon}
            </span>
            {p.text}
          </span>
        ),
      )}
    </p>
  );
}

const attachmentIcon = { tool: CodeXml, file: FileText, sheet: FileSpreadsheet };

function Attachments({ list }: { list: StreamAttachment[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {list.map((a, i) => {
        const Icon = attachmentIcon[a.kind];
        return (
          <li
            key={i}
            className="inline-flex h-6 items-center gap-1.5 rounded-md bg-raised px-2 text-[0.75rem] text-muted"
          >
            <Icon aria-hidden className="size-3 shrink-0 text-subtle" strokeWidth={2} />
            {a.label}
          </li>
        );
      })}
    </ul>
  );
}

function TargetChip({
  target,
  agent,
  onCard,
  toLabel,
}: {
  target: StreamTarget;
  agent?: StreamAgent;
  onCard: boolean;
  toLabel: string;
}) {
  if (!agent) return null;
  const head = (
    <span className="flex items-center text-[0.75rem] leading-[1.125rem]">
      {target.to && <span className="mr-2 text-subtle">{toLabel}</span>}
      <CollabAgentGlyph agent={agent} size={10} className="mr-1.5" />
      <span className="font-medium text-fg-soft">{agent.name}</span>
    </span>
  );
  if (!target.quote)
    return (
      <span
        className={cn(
          "inline-flex h-[1.375rem] w-fit items-center rounded-md px-2",
          onCard ? "bg-raised" : "bg-surface",
        )}
      >
        {head}
      </span>
    );
  return (
    <div className={cn("rounded-md px-2 pt-1 pb-[0.1875rem]", onCard ? "bg-raised" : "bg-surface")}>
      {head}
      <p className="text-[0.75rem] leading-[1.125rem] text-muted">{target.quote}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ component */

/**
 * A live, filterable stream of what the agents of a run say to each other: briefs, replies,
 * handoffs and spawns, with a composer to message them.
 */
export function CollaborationStream({
  agents,
  items,
  filters,
  everyoneLabel = "Everyone",
  filter: filterProp,
  defaultFilter = "all",
  onFilterChange,
  liveLabel = "Live",
  writingLabel = "Writing...",
  placeholder = "Message the agents",
  onSend,
  composer = "inline",
  audienceLabel = "to everyone",
  autoPlay = true,
  loop = true,
  duration = 6000,
  time,
  height = 580,
  labels,
  className,
  style,
  ...props
}: CollaborationStreamProps) {
  const text = { ...defaultLabels, ...labels };
  const reduced = useReducedMotion();
  const now = useTimeline(items, autoPlay, loop, duration, time);
  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const [filter, setFilter] = useControllableState({ value: filterProp, defaultValue: defaultFilter, onChange: onFilterChange });
  const tabs = (filters ?? agents.map((a) => a.id)).map((id) => byId.get(id)).filter(Boolean) as StreamAgent[];

  const visible = items.filter((it) => (it.at ?? 0) <= now);
  const shown = visible.filter((it) => {
    if (filter === "all") return true;
    if (it.type === "system") return it.actor === filter || it.subject === filter;
    return it.from === filter || it.target?.agent === filter;
  });
  const doneCount = visible.filter((it) => it.type === "message" && (it.doneAt ?? 0) <= now).length;

  /* keep pinned to the newest item */
  const scroller = useRef<HTMLDivElement>(null);
  const prevNow = useRef(now);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const jump = !mounted.current || now < prevNow.current || reduced;
    mounted.current = true;
    prevNow.current = now;
    el.scrollTo({ top: el.scrollHeight, behavior: jump ? "auto" : "smooth" });
  }, [shown.length, doneCount, filter, now, reduced]);

  const [draft, setDraft] = useState("");
  const submit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const text = draft.trim();
      if (!text) return;
      const m = /@(\w+)/.exec(text);
      const mention = m ? agents.find((a) => a.name.toLowerCase() === m[1].toLowerCase())?.id : undefined;
      onSend?.(text, mention);
      setDraft("");
    },
    [draft, agents, onSend],
  );

  const enter = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
    : { initial: { opacity: 0, y: 10, filter: "blur(3px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" } };

  return (
    <div
      className={cn("@container flex w-[48.25rem] max-w-full flex-col", className)}
      style={{ height, ...style }}
      {...props}
    >
      {/* header */}
      <div className="flex h-7 shrink-0 items-center justify-between pr-2 @max-[36rem]:h-auto @max-[36rem]:flex-wrap @max-[36rem]:gap-y-1">
        <ToggleGroup.Root
          type="single"
          value={filter}
          onValueChange={(v) => {
            if (!v) return;
            setFilter(v);
          }}
          aria-label={text.filterMessages}
          className="flex items-center gap-1 @max-[36rem]:flex-wrap"
        >
          {[{ id: "all", name: everyoneLabel } as StreamAgent, ...tabs].map((a) => (
            <ToggleGroup.Item
              key={a.id}
              value={a.id}
              className={cn(
                "inline-flex h-7 items-center gap-2 rounded-md px-2 text-[0.8125rem] text-muted transition-colors duration-150",
                "hover:bg-raised hover:text-fg data-[state=on]:bg-[#2f2f31] data-[state=on]:text-fg",
                "disabled:pointer-events-none disabled:opacity-45",
              )}
            >
              {a.id !== "all" && <CollabAgentGlyph agent={a} size={13} />}
              {a.name}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        {liveLabel !== null && (
          <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
            <span aria-hidden className="size-1.5 animate-pulse-soft rounded-full bg-[#4aadfd]" />
            {liveLabel}
          </span>
        )}
      </div>

      {/* stream */}
      <div
        ref={scroller}
        role="log"
        aria-live="polite"
        aria-label={text.agentMessages}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto outline-offset-[-0.125rem] px-2 pt-[1.625rem] pb-[1.875rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: "linear-gradient(to bottom, transparent 0, #000 30px)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0, #000 30px)",
        }}
      >
        <ul className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {shown.map((it) => {
              if (it.type === "system") {
                const actor = byId.get(it.actor);
                const subject = byId.get(it.subject);
                return (
                  <motion.li
                    key={it.id}
                    layout="position"
                    {...enter}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="pl-[1.625rem] text-[0.75rem] leading-5 text-subtle"
                  >
                    {actor?.name ?? it.actor} {it.action}{" "}
                    <span className="text-muted">{subject?.name ?? it.subject}</span>
                  </motion.li>
                );
              }
              const author = byId.get(it.from);
              if (!author) return null;
              const writing = (it.doneAt ?? 0) > now;
              const target = it.target ? byId.get(it.target.agent) : undefined;
              return (
                <motion.li
                  key={it.id}
                  {...enter}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className={cn("flex", author.self && "justify-end")}
                  aria-busy={writing || undefined}
                >
                  {!author.self && (
                    <span className="flex w-[1.625rem] shrink-0 pt-3.5 pl-0.5">
                      <CollabAgentGlyph agent={author} active={writing} />
                    </span>
                  )}
                  <article
                    className={cn(
                      "flex w-fit max-w-[37.5rem] min-w-0 flex-col gap-2 rounded-xl border border-line px-3 pt-2 pb-3",
                      author.self ? "bg-[#2a2a2c]" : "bg-surface",
                    )}
                  >
                    <header className="flex items-center justify-between gap-6 text-[0.8125rem] leading-5">
                      <span className="font-medium text-fg">{author.name}</span>
                      {!writing && it.time && <time className="text-[0.8125rem] text-muted">{it.time}</time>}
                    </header>
                    {it.target && <TargetChip target={it.target} agent={target} onCard={!author.self} toLabel={text.to} />}
                    {writing ? (
                      <p className="text-[0.8125rem] leading-5">
                        <Shimmer>{writingLabel}</Shimmer>
                      </p>
                    ) : (
                      <>
                        <Body parts={it.body} />
                        {it.attachments && it.attachments.length > 0 && <Attachments list={it.attachments} />}
                      </>
                    )}
                  </article>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </div>

      {/* composer */}
      {composer === "stacked" ? (
        <form onSubmit={submit} className="mx-2 flex h-[6.1875rem] shrink-0 flex-col rounded-xl border border-line bg-[#1a1a1c] focus-within:border-line-strong">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="h-[2.875rem] w-full bg-transparent px-[0.875rem] text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
          />
          <div className="flex flex-1 items-center justify-between pl-[0.875rem] pr-[0.5625rem] text-[0.78125rem] text-muted">
            <span className="flex items-center gap-[0.625rem]">
              <AtSign aria-hidden className="size-4 text-subtle" strokeWidth={1.75} />
              {audienceLabel}
            </span>
            <button
              type="submit"
              aria-label={text.send}
              disabled={!draft.trim()}
              className="grid size-7 place-items-center rounded-full bg-[#2c2c2e] text-subtle transition-colors duration-150 hover:bg-[#363639] hover:text-fg disabled:cursor-default disabled:hover:bg-[#2c2c2e] disabled:hover:text-subtle"
            >
              <ArrowUp aria-hidden className="size-[0.9375rem]" strokeWidth={1.75} />
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} className="mx-2 shrink-0">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            className="h-[2.625rem] w-full rounded-xl border border-line-strong bg-surface px-[0.875rem] text-[0.8125rem] text-fg outline-none placeholder:text-subtle focus-visible:border-[#3a3a3e]"
          />
        </form>
      )}
    </div>
  );
}
