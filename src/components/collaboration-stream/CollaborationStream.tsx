import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Dialog, Popover } from "radix-ui";
import { useReducedMotion } from "motion/react";
import { ArrowUp, Code, FileText, Sheet, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------ types */

/** A participant in the stream: the user or an agent. */
export interface StreamAgent {
  /** Stable id, referenced by items. */
  id: string;
  /** Display name. */
  name: string;
  /** Glyph colour (any CSS colour, alpha included). */
  color: string;
  /**
   * 3x3 dot glyph, row by row (9 entries, truthy = dot). A full grid is drawn while the agent is writing.
   * Defaults to a full grid.
   */
  pattern?: ReadonlyArray<0 | 1 | boolean>;
  /** The local user: their messages are right-aligned bubbles without a glyph. */
  self?: boolean;
  /** Model shown next to the name in the "name an agent" menu. */
  model?: string;
}

/** Inline part of a message body: plain text or an app/entity reference with a small icon tile. */
export type StreamBodyPart = string | { icon: ReactNode; text: string };

/** File or tool-call chip under a message. */
export interface StreamAttachment {
  /** `tool` shows a code glyph, `sheet` a spreadsheet, `file` a document. */
  kind: "tool" | "file" | "sheet";
  label: string;
  /** Lines listed in the detail panel the chip opens (for a tool: its calls). */
  calls?: string[];
  /** Table shown in the detail panel the chip opens. */
  table?: { columns: string[]; rows: string[][] };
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
  /** Agent id the message is addressed to, when it is not the one of `target`. Used for the accessible name and the filter. */
  to?: string;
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
  /** Accessible name of the filter toolbar. */
  filterMessages: string;
  /** Accessible name of the message log. */
  agentMessages: string;
  /** Accessible name of the composer's send button. */
  send: string;
  /** Prefix before the addressed agent when a target has `to`. */
  to: string;
  /** Accessible name of the composer's message field. */
  messageAgents: string;
  /** Accessible name of the "@" button that opens the agent menu. */
  nameAgent: string;
  /** Accessible prefix of a quoted brief ("Replying to Orchestrator: ..."). */
  replyingTo: string;
  /** Accessible prefix of an attachment chip ("Open web_search"). */
  open: string;
  /** Accessible name of the detail panel's close button. */
  close: string;
  /** Word after the number of calls in the detail panel title. */
  calls: string;
  /** Word after the number of rows in the detail panel title. */
  rows: string;
  /** Accessible state of a message its author is still writing ("Researcher to Writer, 14:05: writing"). */
  writing: string;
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
  /** Controlled filter (`"all"` or an agent id). Items outside it are dimmed, not removed. */
  filter?: string;
  /** Initial filter when uncontrolled. */
  defaultFilter?: string;
  /** Called when a filter tab is picked. */
  onFilterChange?: (filter: string) => void;
  /** Controlled focused item id (everything else is dimmed), or `null`. */
  selected?: string | null;
  /** Initial focused item when uncontrolled. */
  defaultSelected?: string | null;
  /** Called when a message or event is focused or released by a click. */
  onSelectedChange?: (id: string | null) => void;
  /** Controlled agent id the composer addresses (`null` = everyone). */
  mention?: string | null;
  /** Initial addressee when uncontrolled. */
  defaultMention?: string | null;
  /** Called when the addressee changes in the "name an agent" menu. */
  onMentionChange?: (agent: string | null) => void;
  /** Called when a quoted brief is clicked, with the addressed agent id and the message id. */
  onQuoteClick?: (agent: string, messageId: string) => void;
  /** Called when an attachment chip is clicked (its detail panel opens when it has `calls` or `table`). */
  onAttachmentClick?: (attachment: StreamAttachment, messageId: string) => void;
  /** Live badge label. `null` hides the badge. */
  liveLabel?: string | null;
  /** Label shown while an agent is writing. */
  writingLabel?: string;
  /** Composer placeholder. */
  placeholder?: string;
  /**
   * Composer layout. `"inline"` is a single input row; `"stacked"` is a taller box with the input on top and a
   * second row holding the "@" agent menu, the addressee and a round send button. Defaults to `"inline"`.
   */
  composer?: "inline" | "stacked";
  /** Addressee shown next to the "@" button when nobody is named. Defaults to "to everyone". Ignored when `composer` is "inline". */
  audienceLabel?: string;
  /** Called with the composer text (and the agent named with `@name` or in the menu, if any) on Enter. */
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
  messageAgents: "Message the agents",
  nameAgent: "Name an agent",
  replyingTo: "Replying to",
  open: "Open",
  close: "Close preview",
  calls: "calls",
  rows: "rows",
  writing: "writing…",
};

/* ------------------------------------------------------------------ glyph */

const FULL = [1, 1, 1, 1, 1, 1, 1, 1, 1] as const;

/** 3x3 dot glyph used as an agent avatar. */
export function CollabAgentGlyph({
  agent,
  size = 12,
  active,
  full,
  inset = 0,
  className,
}: {
  agent: StreamAgent;
  /** Width/height of the dot grid in px. */
  size?: number;
  /** Draw the full grid and pulse it (agent is busy). */
  active?: boolean;
  /** Draw the full grid without pulsing it (e.g. while its filter tab is hovered). */
  full?: boolean;
  /** Empty space around the grid in px; the glyph box grows by twice this. */
  inset?: number;
  className?: string;
}) {
  const pattern = active || full ? FULL : (agent.pattern ?? FULL);
  const dot = size / 4;
  const step = (size - dot) / 2;
  const box = size + inset * 2;
  return (
    <span aria-hidden className={cn("relative block shrink-0", className)} style={{ width: box, height: box }}>
      {pattern.map((on, i) =>
        on ? (
          <i
            key={i}
            className={cn(
              "absolute block",
              dot >= 3 ? "rounded-[1px]" : "rounded-[0.5px]",
              active && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
            )}
            style={{
              left: inset + (i % 3) * step,
              top: inset + Math.floor(i / 3) * step,
              width: dot,
              height: dot,
              background: agent.color,
              animationDelay: active ? `${((i % 3) + Math.floor(i / 3)) * 0.12}s` : undefined,
            }}
          />
        ) : null,
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ timeline */

function useTimeline(items: StreamItem[], autoPlay: boolean, loop: boolean, duration: number, time?: number) {
  const [t, setT] = useState(0);
  const start = useRef<number | null>(null);
  const boundaries = useMemo(() => {
    const set = new Set<number>();
    for (let k = 100; k < duration; k += 100) set.add(k);
    for (const it of items) {
      if (it.at && it.at > 0) set.add(it.at);
      if (it.type === "message" && it.doneAt && it.doneAt > 0) set.add(it.doneAt);
    }
    return [...set].sort((a, b) => a - b);
  }, [items, duration]);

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
      className="bg-clip-text text-transparent"
      style={{
        backgroundImage:
          "linear-gradient(90deg, var(--color-muted) 0%, var(--color-muted) 35%, var(--color-fg) 50%, var(--color-muted) 65%, var(--color-muted) 100%)",
        backgroundSize: "250% 100%",
      }}
    >
      {children}
    </span>
  );
}

function Body({ parts }: { parts: StreamBodyPart[] }) {
  return (
    <p className="mt-[7px] text-[13px] leading-5 text-white/62 transition-colors duration-[160ms] group-hover/row:text-white/90">
      {parts.map((p, i) =>
        typeof p === "string" ? (
          p
        ) : (
          <span key={i} className="relative ml-5 whitespace-nowrap">
            <span className="absolute top-px -left-5 inline-flex size-4 items-center justify-center rounded-[4px] bg-card ring-card [&_svg]:size-2.5">
              {p.icon}
            </span>
            {p.text}
          </span>
        ),
      )}
    </p>
  );
}

const attachmentIcon = { tool: Code, file: FileText, sheet: Sheet };

function Attachments({
  list,
  open,
  onOpen,
}: {
  list: StreamAttachment[];
  open: string;
  onOpen: (a: StreamAttachment) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {list.map((a, i) => {
        const Icon = attachmentIcon[a.kind];
        return (
          <button
            key={i}
            type="button"
            data-attachment=""
            aria-label={`${open} ${a.label}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(a);
            }}
            className="inline-flex h-6 items-center gap-[5px] rounded-[7px] bg-white/5 pr-2 pl-[7px] text-[12px] text-white/62 transition-colors outline-offset-1 hover:bg-white/8 hover:text-white/90 focus-visible:outline focus-visible:outline-white/40"
          >
            <Icon aria-hidden className="size-3 shrink-0 text-white/50" strokeWidth={2} />
            <span>{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function TargetChip({
  target,
  agent,
  toLabel,
  replyingTo,
  onQuote,
  beat,
}: {
  target: StreamTarget;
  agent?: StreamAgent;
  toLabel: string;
  replyingTo: string;
  onQuote?: () => void;
  beat: number;
}) {
  if (!agent) return null;
  if (!target.quote)
    return (
      <span className="mt-[7px] inline-flex h-6 w-fit items-center rounded-[8px] bg-white/5 pr-2.5 pl-2 text-[11.5px]">
        {target.to && <span className="mr-[12.5px] text-white/56">{toLabel}</span>}
        <CollabAgentGlyph key={beat} agent={agent} size={10} className="mr-2" />
        <span className="font-medium text-white/62">{agent.name}</span>
      </span>
    );
  return (
    <button
      type="button"
      aria-label={`${replyingTo} ${agent.name}: ${target.quote}`}
      onClick={(e) => {
        e.stopPropagation();
        onQuote?.();
      }}
      className="mt-[7px] flex w-full flex-col rounded-[8px] bg-white/5 pr-2.5 pl-2 pt-1.5 pb-[7px] text-left transition-colors outline-offset-1 hover:bg-white/7 focus-visible:outline focus-visible:outline-white/40"
    >
      <span className="flex h-3.5 items-center text-[11.5px]">
        {target.to && <span className="mr-[4.5px] text-white/56">{toLabel}</span>}
        {target.to && " "}
        <CollabAgentGlyph key={beat} agent={agent} size={10} className="mr-2" />
        <span className="font-medium text-white/62">{agent.name}</span>
      </span>{" "}
      <span className="mt-[3px] block text-[12px] leading-[15px] text-white/50 light:text-black/60">{target.quote}</span>
    </button>
  );
}

function plainText(parts: StreamBodyPart[]) {
  return parts.map((p) => (typeof p === "string" ? p : p.text)).join("");
}

function Detail({
  attachment,
  title,
  rowsWord,
  callsWord,
  close,
  container,
  onClose,
}: {
  attachment: { att: StreamAttachment; author: string; time?: string } | null;
  title: string;
  rowsWord: string;
  callsWord: string;
  close: string;
  container: HTMLElement | null;
  onClose: () => void;
}) {
  const att = attachment?.att;
  const count = att?.table ? att.table.rows.length : (att?.calls?.length ?? 0);
  const Icon = att ? attachmentIcon[att.kind] : null;
  const heading = attachment
    ? [attachment.author, attachment.time, `${count} ${att?.table ? rowsWord : callsWord}`].filter(Boolean).join(" · ")
    : "";
  return (
    <Dialog.Root open={!!attachment} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="absolute inset-x-2 inset-y-0 z-20 grid place-items-center bg-black/40 animate-[ui-fade_0.18s_ease_both] motion-reduce:animate-none">
          <Dialog.Content
            className="flex max-h-full w-[35rem] max-w-[calc(100%-1rem)] flex-col overflow-hidden rounded-2xl bg-card ring-card-strong outline-none [--in-scale:0.98] [--in-y:6px] animate-[ui-in_0.26s_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none"
          >
            <div className="flex h-[60px] shrink-0 items-center gap-2.5 border-b border-line pr-3 pl-3.5">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-card text-white/50 ring-card">
                {Icon && <Icon aria-hidden className="size-3.5" strokeWidth={2} />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <Dialog.Title className="truncate text-[13px] leading-5 font-medium text-fg">{title}</Dialog.Title>
                <Dialog.Description className="truncate text-[12px] leading-4 text-white/50 light:text-black/60">{heading}</Dialog.Description>
              </span>
              <Dialog.Close
                aria-label={close}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-white/50 transition-colors outline-offset-1 hover:bg-white/7 hover:text-fg focus-visible:outline focus-visible:outline-white/40"
              >
                <X aria-hidden className="size-4" />
              </Dialog.Close>
            </div>
            {att?.table ? (
              <div className="overflow-auto px-3.5 pt-3 pb-3.5">
                <table className="w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="h-[26px] text-white/50 light:text-black/60">
                      {att.table.columns.map((c) => (
                        <th key={c} className="px-2 font-normal first:pl-0">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {att.table.rows.map((r, i) => (
                      <tr key={i} className="h-[34px] border-t border-line text-white/62">
                        {r.map((c, j) => (
                          <td key={j} className={cn("px-2 tabular-nums first:pl-0", j === 0 && "text-fg")}>
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-auto px-3.5 pt-3 pb-3.5">
                <pre className="font-mono text-[12px] leading-[19px] whitespace-pre-wrap text-white/62">
                  {att?.calls?.join("\n")}
                </pre>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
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
  selected: selectedProp,
  defaultSelected = null,
  onSelectedChange,
  mention: mentionProp,
  defaultMention = null,
  onMentionChange,
  onQuoteClick,
  onAttachmentClick,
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
  height = 636,
  labels,
  className,
  style,
  ...props
}: CollaborationStreamProps) {
  const text = { ...defaultLabels, ...labels };
  const reduced = useReducedMotion();
  const now = useTimeline(items, autoPlay, loop, duration, time);
  const byId = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);
  const [filter, setFilter] = useControllableState({
    value: filterProp,
    defaultValue: defaultFilter,
    onChange: onFilterChange,
  });
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedProp,
    defaultValue: defaultSelected,
    onChange: onSelectedChange,
  });
  const [mention, setMention] = useControllableState<string | null>({
    value: mentionProp,
    defaultValue: defaultMention,
    onChange: onMentionChange,
  });
  const tabs = (filters ?? agents.map((a) => a.id)).map((id) => byId.get(id)).filter(Boolean) as StreamAgent[];
  const root = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState<{
    att: StreamAttachment;
    author: string;
    time?: string;
  } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoverTab, setHoverTab] = useState<string | null>(null);
  const beat = Number.isFinite(now) ? Math.floor(now / 100) : 0;

  const shown = items.filter((it) => (it.at ?? 0) <= now);
  const matches = (it: StreamItem) => {
    if (filter === "all") return true;
    if (it.type === "system") return it.actor === filter || it.subject === filter;
    return it.from === filter || (it.to ?? it.target?.agent) === filter;
  };
  const doneCount = shown.filter((it) => it.type === "message" && (it.doneAt ?? 0) <= now).length;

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
    if (jump) {
      el.scrollTo({ top: el.scrollHeight });
      return;
    }
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }));
    });
    return () => cancelAnimationFrame(frame);
  }, [shown.length, doneCount, reduced]);

  const [draft, setDraft] = useState("");
  const submit = useCallback(
    (e?: FormEvent) => {
      e?.preventDefault();
      const value = draft.trim();
      if (!value) return;
      const m = /@(\w+)/.exec(value);
      const typed = m ? agents.find((a) => a.name.toLowerCase() === m[1].toLowerCase())?.id : undefined;
      onSend?.(value, typed ?? mention ?? undefined);
      setDraft("");
    },
    [draft, agents, onSend, mention],
  );
  const onFieldKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  const enterFrom = useRef(now);
  const enter = reduced
    ? "animate-[ui-fade_0.42s_ease_backwards]"
    : "animate-[ui-collaboration-stream-in_0.42s_cubic-bezier(0.22,1,0.36,1)_backwards]";

  const named = mention ? byId.get(mention) : undefined;
  const stacked = composer === "stacked";

  const toggleSelected = (id: string) => setSelected(selected === id ? null : id);
  const rowKey = (id: string) => (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleSelected(id);
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const rows = [...(scroller.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
      rows[rows.indexOf(e.currentTarget) + (e.key === "ArrowUp" ? -1 : 1)]?.focus();
    }
  };
  const hasFresh = shown.some((it) => it.type === "message" && (it.at ?? 0) > enterFrom.current);
  const lastMessage = [...shown].reverse().find((it) => it.type === "message")?.id;
  const dimmed = (it: StreamItem) => !matches(it) || (selected !== null && selected !== it.id);

  return (
    <div
      ref={root}
      className={cn("@container relative w-[48.25rem] max-w-full", className)}
      style={{ height, ...style }}
      {...props}
    >
      {/* header */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-3 pr-2">
        <div
          role="toolbar"
          aria-label={text.filterMessages}
          className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {[{ id: "all", name: everyoneLabel } as StreamAgent, ...tabs].map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={filter === a.id}
              onClick={() => setFilter(a.id)}
              onMouseEnter={() => setHoverTab(a.id)}
              onMouseLeave={() => setHoverTab((h) => (h === a.id ? null : h))}
              className={cn(
                "inline-flex h-7 shrink-0 items-center rounded-[7px] text-[12.5px] text-white/50 light:text-black/60 transition-[color,background-color] duration-[160ms] outline-offset-1",
                "hover:text-white/62 focus-visible:outline focus-visible:outline-white/40 aria-pressed:bg-white/7 aria-pressed:text-fg aria-pressed:hover:text-fg",
                a.id === "all" ? "px-2" : "gap-[7px] pr-2 pl-2",
              )}
            >
              {a.id !== "all" && <CollabAgentGlyph key={beat} agent={a} size={12} inset={2} full={hoverTab === a.id && filter !== a.id} />}
              {a.id === "all" ? a.name : <span>{a.name}</span>}
            </button>
          ))}
        </div>
        {liveLabel !== null && (
          <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-white/50 light:text-black/60">
            <span aria-hidden className="size-1.5 animate-pulse rounded-[50%] bg-[#4fb0fe] light:bg-[#3b84e8]" />
            {liveLabel}
          </span>
        )}
      </div>

      {/* stream */}
      <div className="absolute inset-x-2 top-7 z-0 overflow-hidden" style={{ bottom: stacked ? 104 : 48 }}>
        <div
          ref={scroller}
          role="log"
          aria-live="polite"
          aria-label={text.agentMessages}
          className="absolute inset-x-0 -top-24 h-[calc(100%+6rem)] overflow-y-auto pt-[118px] pb-5 outline-offset-[-0.125rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{
            maskImage: "linear-gradient(to bottom, transparent 96px, #000 126px)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent 96px, #000 126px)",
          }}
        >
          {shown.map((it) => {
            const fresh = (it.at ?? 0) > enterFrom.current;
            const dim = dimmed(it);
            if (it.type === "system") {
              const actor = byId.get(it.actor);
              const subject = byId.get(it.subject);
              return (
                <div
                  key={it.id}
                  className={cn(
                    "-mx-2 flex h-[30px] items-center pr-2 pl-[34px] text-[12px] text-white/50 light:text-black/60 transition-opacity duration-[240ms]",
                    dim && "opacity-30",
                    fresh && enter,
                  )}
                >
                  <span>
                    {`${actor?.name ?? it.actor} ${it.action} `}
                    <span className="text-white/50 light:text-black/60">{subject?.name ?? it.subject}</span>
                  </span>
                </div>
              );
            }
            const author = byId.get(it.from);
            if (!author) return null;
            const writing = (it.doneAt ?? 0) > now;
            const target = it.target ? byId.get(it.target.agent) : undefined;
          const addressee = byId.get(it.to ?? it.target?.agent ?? "");
            const label = [
              author.name,
              addressee ? ` ${text.to} ${addressee.name}` : "",
              ",",
              it.time ? ` ${it.time}:` : "",
              ` ${writing ? text.writing : plainText(it.body)}`,
            ].join("");
            return (
              <div
                key={it.id}
                data-row=""
                tabIndex={fresh || (!hasFresh && it.id === lastMessage) ? 0 : -1}
                aria-label={label}
                aria-current={selected === it.id || undefined}
                aria-busy={writing || undefined}
                onClick={() => toggleSelected(it.id)}
                onKeyDown={rowKey(it.id)}
                className={cn(
                  "group/row -mx-2 flex rounded-xl py-1 pr-2 pl-2.5 transition-opacity duration-[240ms] outline-offset-[-2px] focus-visible:outline focus-visible:outline-white/40",
                  author.self && "justify-end",
                  dim && "opacity-30",
                  fresh && enter,
                )}
              >
                {!author.self && (
                  <span className="mt-[13px] flex w-6 shrink-0">
                    <CollabAgentGlyph key={beat} agent={author} active={writing} />
                  </span>
                )}
                <article
                  className={cn(
                    "flex w-fit max-w-[37.5rem] min-w-0 flex-col rounded-xl px-3 pt-2.5 pb-[11px] transition-shadow duration-200",
                    author.self
                      ? "bg-white/5 ring-inset-soft"
                      : "bg-card ring-card group-hover/row:shadow-[0_0_0_0.5px_rgb(255_255_255/0.16),0_2px_6px_-2px_rgb(0_0_0/0.5)]",
                  )}
                >
                  <header className="flex h-5 items-center justify-between gap-6">
                    <span className="text-[13px] leading-4 font-medium text-fg">{author.name}</span>
                    {!writing && it.time && (
                      <time className="translate-y-px text-[12px] tabular-nums text-white/50 light:text-black/60">{it.time}</time>
                    )}
                  </header>
                  {it.target && (
                    <TargetChip
                      target={it.target}
                      agent={target}
                      toLabel={text.to}
                      replyingTo={text.replyingTo}
                      beat={beat}
                      onQuote={() => onQuoteClick?.(it.target!.agent, it.id)}
                    />
                  )}
                  {writing ? (
                    <p className="mt-[7px] text-[13px] leading-5">
                      <Shimmer>{writingLabel}</Shimmer>
                    </p>
                  ) : (
                    <>
                      <Body parts={it.body} />
                      {it.attachments && it.attachments.length > 0 && (
                        <Attachments
                          list={it.attachments}
                          open={text.open}
                          onOpen={(att) => {
                            onAttachmentClick?.(att, it.id);
                            if (att.calls || att.table)
                              setDetail({
                                att,
                                author: author.name,
                                time: it.time,
                              });
                          }}
                        />
                      )}
                    </>
                  )}
                </article>
              </div>
            );
          })}
        </div>
      </div>

      {/* composer */}
      {stacked ? (
        <form
          onSubmit={submit}
          className="absolute inset-x-2 bottom-0 flex h-[98px] flex-col rounded-2xl bg-card px-2.5 pt-3 pb-2.5 ring-card -outline-offset-1 has-[textarea:focus-visible]:outline has-[textarea:focus-visible]:outline-white/20"
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onFieldKey}
            placeholder={placeholder}
            aria-label={text.messageAgents}
            rows={2}
            className="h-10 w-full resize-none bg-transparent text-[13px] leading-5 text-fg outline-none placeholder:text-white/50"
          />
          <div className="mt-2 flex items-center gap-2">
            <Popover.Root open={menuOpen} onOpenChange={setMenuOpen}>
              <Popover.Trigger
                type="button"
                aria-label={text.nameAgent}
                className="grid size-7 place-items-center rounded-lg text-[14px] font-medium text-white/50 transition-[color,background-color] duration-[160ms] outline-offset-1 hover:bg-white/7 hover:text-fg focus-visible:outline focus-visible:outline-white/40 data-[state=open]:bg-white/7 data-[state=open]:text-fg"
              >
                @
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  side="top"
                  align="start"
                  sideOffset={8}
                  className="z-50 w-56 rounded-xl bg-card p-1 ring-card-strong outline-none animate-[ui-fade_0.16s_ease_both] motion-reduce:animate-none"
                >
                  <div role="menu">
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={mention === null}
                      onClick={() => {
                        setMention(null);
                        setMenuOpen(false);
                      }}
                      className="flex h-8 w-full items-center rounded-lg px-2 text-left text-[12.5px] text-fg transition-colors hover:bg-white/7 focus-visible:bg-white/7 focus-visible:outline-none aria-checked:bg-white/5"
                    >
                      {everyoneLabel}
                    </button>
                    {agents
                      .filter((a) => !a.self)
                      .map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={mention === a.id}
                          onClick={() => {
                            setMention(a.id);
                            setMenuOpen(false);
                          }}
                          className="flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[12.5px] text-fg transition-colors hover:bg-white/7 focus-visible:bg-white/7 focus-visible:outline-none aria-checked:bg-white/5"
                        >
                          <CollabAgentGlyph agent={a} size={12} />
                          <span>{a.name}</span>
                          {a.model && <span className="ml-auto text-[11.5px] text-white/50 light:text-black/60">{a.model}</span>}
                        </button>
                      ))}
                  </div>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
            <span className="text-[12px] text-white/50 light:text-black/60">{named ? `${text.to} ${named.name}` : audienceLabel}</span>
            <button
              type="submit"
              aria-label={text.send}
              disabled={!draft.trim()}
              className="ml-auto grid size-7 place-items-center rounded-[999px] bg-white/7 text-white/28 transition-colors outline-offset-1 focus-visible:outline focus-visible:outline-white/40 enabled:text-fg enabled:hover:bg-white/12"
            >
              <ArrowUp aria-hidden className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} className="absolute inset-x-2 bottom-0">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            aria-label={text.messageAgents}
            className="h-[2.625rem] w-full rounded-xl border border-line-strong bg-surface px-[0.875rem] text-[0.8125rem] text-fg outline-none placeholder:text-subtle focus-visible:border-[#3a3a3e]"
          />
        </form>
      )}

      <style href="ui-collaboration-stream-in" precedence="default">
        {
          "@keyframes ui-collaboration-stream-in{from{opacity:0;transform:translateY(6px);filter:blur(3px)}to{opacity:1;transform:none;filter:none}}"
        }
      </style>
      <Detail
        attachment={detail}
        title={detail?.att.label ?? ""}
        rowsWord={text.rows}
        callsWord={text.calls}
        close={text.close}
        container={root.current}
        onClose={() => setDetail(null)}
      />
    </div>
  );
}
