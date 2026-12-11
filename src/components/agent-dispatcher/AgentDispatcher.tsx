import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CircleCheck, Clock, Inbox, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";
import { Badge } from "@/components/badge";
import { Spinner } from "@/components/spinner";

/** Rows of a 3x3 dot-matrix glyph: `"1"` is a lit dot, anything else an empty cell, e.g. `["101", "111", "010"]`. */
export type DotPattern = readonly string[];

/** Where a request is in the flow: waiting in the inbox, being read by the dispatcher, or placed with a team (or with you). */
export type DispatcherStatus = "inbox" | "sorting" | "sorted";

/** A specialist agent of a team. Requests the dispatcher hands to it show its name and glyph. */
export interface DispatcherAgent {
  id: string;
  name: string;
  /** Dot-matrix glyph, drawn in the team colour. Defaults to every dot lit. */
  pattern?: DotPattern;
}

/** A column of sorted requests. */
export interface DispatcherTeam {
  id: string;
  name: string;
  /** Colour of the team dot and of its agents' glyphs. */
  color: string;
  /** Agents of the team; their glyphs form the column header. */
  agents?: DispatcherAgent[];
  /** Requests the team handled earlier that are not in `items`: they are added to the count in the column header. */
  earlier?: number;
}

/** A node of the flow (dispatcher or human) drawn with a dot-matrix glyph. */
export interface DispatcherNode {
  name: string;
  /** Line under the name. */
  description: string;
  /** Dot-matrix glyph in the tile. */
  pattern?: DotPattern;
  /** Colour of the glyph; also tints the tile of the human node. */
  color?: string;
}

/** The inbox node: where requests arrive. */
export interface DispatcherInbox {
  name: string;
  /** Line under the name, e.g. the channels it collects. */
  description: string;
  /** Icon in the tile; defaults to an inbox icon. */
  icon?: ReactNode;
}

export interface DispatcherItem {
  id: string;
  title: string;
  /** Longer text shown in the details card. */
  body?: string;
  /** Who or what the request comes from (sender, channel, ticket id). */
  from: string;
  /** Name of the source, e.g. "Linear". */
  source: string;
  /** Brand mark of the source; drawn in the rows, in the cards and in the details card. */
  sourceIcon?: ReactNode;
  /** Age shown on the row or card, e.g. "12m". */
  age: string;
  /** Text of the "Received" field in the details card; defaults to `labels.ago(age)`. */
  received?: string;
  /** Where the request is. Defaults to `"sorted"` when it has a `team`, else `"inbox"`. Requests that wait in the inbox may already carry the `team` they will be given. */
  status?: DispatcherStatus;
  /** Id of a team in `teams`, or of the human node (`"human"`). */
  team?: string;
  /** Id of an agent of the team. */
  agent?: string;
  /** Why the dispatcher chose this team. */
  why?: string;
  /** Who sorted the request. */
  sortedBy?: "dispatcher" | "human";
}

/** Every UI text of the dispatcher, so it can be translated. Entries that carry values are functions. */
export interface AgentDispatcherLabels {
  /** Accessible name of the whole map. */
  region: string;
  /** Pill on the dispatcher while it reads a request. */
  sorting: string;
  /** Pill on the dispatcher while it has nothing to read. */
  idle: string;
  /** Status on the request the dispatcher is reading. */
  reading: string;
  /** Dispatcher line when there is nothing to sort. */
  nothingToSort: string;
  /** Empty state of the human node. */
  nothingForYou: string;
  /** Empty state of the inbox. */
  inboxEmpty: string;
  /** Empty state of a team column. */
  teamEmpty: string;
  /** Accessible reading of the inbox count, e.g. "3 waiting". */
  waiting: (count: number) => string;
  /** Accessible name of a team column. */
  teamColumn: (team: string) => string;
  /** Accessible reading of a team count, e.g. "Support: 7 sorted". */
  teamCount: (team: string, count: number) => string;
  /** Time since a request arrived, e.g. "12m ago". */
  ago: (age: string) => string;
  /** Field names of the details card. */
  fields: { from: string; source: string; received: string; status: string; team: string; agent: string; why: string; sortedBy: string };
  /** Status words of the details card. */
  statuses: Record<DispatcherStatus, string>;
  /** Value of a field that has no data yet. */
  none: string;
  /** Accessible name of the close button of the details card. */
  closeDetails: string;
}

export interface AgentDispatcherProps extends HTMLAttributes<HTMLElement> {
  /** The inbox node. */
  inbox: DispatcherInbox;
  /** The dispatcher node: reads one request at a time and sorts it. */
  dispatcher: DispatcherNode;
  /** The human node: gets the requests the dispatcher is not sure about (items with `team: "human"`). */
  human: DispatcherNode;
  /** One column per team. */
  teams: DispatcherTeam[];
  /** Every request, wherever it is. Controlled; while set, `autoPlay` does not run. */
  items?: DispatcherItem[];
  /** Requests before anything happens when uncontrolled. The demo moves them through the flow. */
  defaultItems?: DispatcherItem[];
  /** Called with the next list whenever the demo moves a request (rows added to a column come first). */
  onItemsChange?: (items: DispatcherItem[]) => void;
  /** Id of the request the dispatcher is reading, or `null` for none (controlled). While set, `autoPlay` does not run. */
  sortingId?: string | null;
  /** Request read before anything happens when uncontrolled. */
  defaultSortingId?: string | null;
  /** Called with the id of the request the dispatcher starts reading, or `null` when it is done. */
  onSortingIdChange?: (id: string | null) => void;
  /** Id of the request whose details card is open, or `null` for none (controlled). */
  openId?: string | null;
  /** Request whose details are open before anything happens when uncontrolled. */
  defaultOpenId?: string | null;
  /** Called with the id of the request whose details open, or `null` when they close (× button, Esc, click outside or the same row again). */
  onOpenIdChange?: (id: string | null) => void;
  /** Called when a row or card is activated, before its details open or close. */
  onItemSelect?: (id: string, item: DispatcherItem) => void;
  /** Called with each request the demo sorts into a team (or to the human). The demo never calls it for anything else. */
  onSorted?: (id: string, item: DispatcherItem) => void;
  /** Sort the inbox automatically. Only when `items` and `sortingId` are uncontrolled; moves are reported through `onItemsChange`, `onSortingIdChange` and `onSorted`. */
  autoPlay?: boolean;
  /** Start over when the inbox is empty. */
  loop?: boolean;
  /** Seconds the dispatcher spends reading one request. */
  sortSeconds?: number;
  /** Override any UI text. */
  labels?: Partial<AgentDispatcherLabels>;
}

const defaultLabels: AgentDispatcherLabels = {
  region: "Request dispatcher",
  sorting: "Sorting",
  idle: "Idle",
  reading: "Reading…",
  nothingToSort: "Nothing to sort",
  nothingForYou: "Nothing for you",
  inboxEmpty: "Inbox is empty",
  teamEmpty: "Nothing sorted yet",
  waiting: (n) => `${n} waiting`,
  teamColumn: (team) => `${team} requests`,
  teamCount: (team, n) => `${team}: ${n} sorted`,
  ago: (age) => `${age} ago`,
  fields: { from: "From", source: "Source", received: "Received", status: "Status", team: "Team", agent: "Agent", why: "Why", sortedBy: "Sorted by" },
  statuses: { inbox: "In the inbox", sorting: "Sorting", sorted: "Sorted" },
  none: "–",
  closeDetails: "Close details",
};

const W = 758;
const H = 432;
const LINE = "#3d8fd8";
const IDLE_LINE = "#4a4a4d";
const ALL: DotPattern = ["111", "111", "111"];
const CHIP = "ml-auto flex h-[1.125rem] shrink-0 items-center";
const NODE = "relative rounded-2xl border border-line bg-[#1a1a1d] p-2.5 shadow-card";
const BOX = "flex h-[1.875rem] items-center rounded-lg bg-[#151517] px-[0.6875rem]";

const statusOf = (it: DispatcherItem, sortingId: string | null): DispatcherStatus =>
  sortingId === it.id ? "sorting" : (it.status ?? (it.team ? "sorted" : "inbox"));

/** Small inline 3x3 dot-matrix glyph (12px design grid, scaled to `size`). While `active` its dots pulse in a diagonal wave. */
function Dots({ pattern = ALL, color, size = 12, active, className }: { pattern?: DotPattern; color: string; size?: number; active?: boolean; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 12 12" style={{ width: size, height: size }} className={cn("shrink-0", className)}>
      {pattern.flatMap((row, y) =>
        [...row].map((c, x) => {
          if (c !== "1") return null;
          const cell = { x: x * 4.5, y: y * 4.5, width: 3, height: 3, rx: 0.6, fill: color };
          return active && !reduce ? (
            <motion.rect key={`${x}-${y}`} {...cell} animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: 1.3, ease: "easeInOut", repeat: Infinity, delay: (x + y) * 0.14 }} />
          ) : (
            <rect key={`${x}-${y}`} {...cell} opacity={active ? 0.5 : 1} />
          );
        }),
      )}
    </svg>
  );
}

const Mark = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span aria-hidden className={cn("flex size-[0.875rem] shrink-0 items-center justify-center [&>svg]:size-full", className)}>
    {children}
  </span>
);

interface ItemButtonProps extends Omit<HTMLAttributes<HTMLButtonElement>, "onClick"> {
  item: DispatcherItem;
  open: boolean;
  register: (id: string, el: HTMLButtonElement | null) => void;
  onActivate: (item: DispatcherItem, el: HTMLButtonElement) => void;
}

/** Button that opens the details of one request. */
function ItemButton({ item, open, register, onActivate, className, children, ...rest }: ItemButtonProps) {
  return (
    <button
      {...rest}
      ref={(el) => register(item.id, el)}
      type="button"
      data-dispatcher-item=""
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={(e) => onActivate(item, e.currentTarget)}
      className={cn("text-left transition-colors", className)}
    >
      {children}
    </button>
  );
}

const Link = ({ active, className }: { active: boolean; className?: string }) => (
  <span aria-hidden className={cn("pointer-events-none absolute -right-[1.875rem] top-[1.6875rem] z-10 flex h-[0.5625rem] w-[1.875rem] -translate-y-1/2 items-center", className)}>
    <span className="absolute inset-x-0 h-[0.09375rem] transition-colors duration-300" style={{ background: active ? LINE : IDLE_LINE }} />
    {[-0.25, 1.75].map((x) => (
      <span key={x} className="absolute size-2 rounded-full border-[0.09375rem] bg-[#1d1d1f] transition-colors duration-300" style={{ left: `${x}rem`, borderColor: active ? LINE : IDLE_LINE }} />
    ))}
  </span>
);

/** A dispatcher agent reading an inbox and sorting each request to the team (or the person) best placed to take it. */
export function AgentDispatcher({
  inbox,
  dispatcher,
  human,
  teams,
  items: itemsProp,
  defaultItems,
  onItemsChange,
  sortingId: sortingProp,
  defaultSortingId = null,
  onSortingIdChange,
  openId: openProp,
  defaultOpenId = null,
  onOpenIdChange,
  onItemSelect,
  onSorted,
  autoPlay = true,
  loop = false,
  sortSeconds = 2.2,
  labels: labelOverrides,
  className,
  style,
  ...props
}: AgentDispatcherProps) {
  const text = { ...defaultLabels, ...labelOverrides, fields: { ...defaultLabels.fields, ...labelOverrides?.fields }, statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses } };
  const reduce = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(W);
  const initial = useRef(defaultItems ?? []);
  const [items, setItems] = useControllableState<DispatcherItem[]>({ value: itemsProp, defaultValue: defaultItems ?? [], onChange: onItemsChange });
  const [sortingId, setSortingId] = useControllableState<string | null>({ value: sortingProp, defaultValue: defaultSortingId, onChange: onSortingIdChange });
  const [openId, setOpenId] = useControllableState<string | null>({ value: openProp, defaultValue: defaultOpenId, onChange: onOpenIdChange });
  // The demo owns the list and the item being read, so it only plays while the app does not control them.
  const playing = autoPlay && itemsProp === undefined && sortingProp === undefined;
  const sortedCb = useRef(onSorted);
  sortedCb.current = onSorted;

  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const register = (id: string, el: HTMLButtonElement | null) => {
    if (el) triggers.current.set(id, el);
    else triggers.current.delete(id);
  };
  // Focus only moves into the card (and back to the row) when the person opened it; a card opened by the app leaves focus alone.
  const byUser = useRef(false);
  const lastTrigger = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const waiting = items.filter((it) => statusOf(it, sortingId) === "inbox");
  const reading = items.find((it) => statusOf(it, sortingId) === "sorting");
  const sorted = items.filter((it) => statusOf(it, sortingId) === "sorted");
  const mine = sorted.filter((it) => it.team === "human");
  const open = items.find((it) => it.id === openId);

  const [flash, setFlash] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(
      () => {
        if (reading) {
          const done: DispatcherItem = { ...reading, status: "sorted" };
          setItems((list) => [done, ...list.filter((it) => it.id !== reading.id)]);
          setFlash(done.team ?? null);
          sortedCb.current?.(done.id, done);
          const next = waiting[0];
          setSortingId(next?.id ?? null);
        } else if (waiting[0]) setSortingId(waiting[0].id);
        else if (loop && initial.current.length) {
          setItems(initial.current);
          setSortingId(null);
          setRound((r) => r + 1);
        }
      },
      reading ? sortSeconds * 1000 : waiting[0] ? 600 : 2500,
    );
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, reading?.id, waiting.length, round, loop]);
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 1400);
    return () => window.clearTimeout(id);
  }, [flash]);

  const activate = (item: DispatcherItem, el: HTMLButtonElement) => {
    byUser.current = true;
    lastTrigger.current = el;
    onItemSelect?.(item.id, item);
    setOpenId(openId === item.id ? null : item.id);
  };

  const teamOf = (it: DispatcherItem) => (it.team === "human" ? { name: human.name, color: human.color ?? "#e0609a", agents: [] as DispatcherAgent[] } : teams.find((t) => t.id === it.team));

  const row = (it: DispatcherItem, tail: ReactNode, className?: string) => (
    <ItemButton item={it} open={openId === it.id} register={register} onActivate={activate} className={cn("flex h-6 w-full items-center gap-[0.5625rem] rounded-md px-[0.1875rem] text-[0.75rem] text-muted hover:bg-white/[0.04]", className)}>
      <Mark>{it.sourceIcon}</Mark>
      <span className="min-w-0 flex-1 truncate">{it.title}</span>
      {tail}
    </ItemButton>
  );

  const humanColor = human.color ?? "#e0609a";
  const dispatcherColor = dispatcher.color ?? "#3b82f6";
  const sortingNow = !!reading;

  return (
    <section aria-label={text.region} {...props} className={cn("max-w-full", className)} style={{ ...style, width: W }}>
      {/* Non-modal dialog, not portalled: the card lives inside the map, so it scales with it under `zoom`. */}
      <Dialog.Root open={!!open} onOpenChange={(o) => !o && setOpenId(null)} modal={false}>
        <div ref={fit.ref} className="relative" style={{ height: H, ...fit.style }}>
            {/* Inbox -> dispatcher -> human */}
            <div className="grid h-[9.0625rem] grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)] gap-[1.875rem]">
              <div className={NODE}>
                <Link active={sortingNow} />
                <div className="flex items-center gap-[0.5625rem]">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-[0.625rem] bg-[#1f2431] text-[#4680e6] [&>svg]:size-[0.9375rem]">{inbox.icon ?? <Inbox strokeWidth={1.75} aria-hidden />}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.8125rem] font-medium leading-[0.875rem] text-[#d4d4d6]">{inbox.name}</span>
                    <span className="block truncate text-[0.71875rem] leading-[0.875rem] text-subtle">{inbox.description}</span>
                  </span>
                  <Badge size="sm" className={cn(CHIP, "min-w-[1.0625rem] bg-[#262629] px-1 tabular-nums text-muted")}>
                    <span aria-hidden>{waiting.length}</span>
                    <span className="sr-only">{text.waiting(waiting.length)}</span>
                  </Badge>
                </div>
                <ul className="m-0 mt-2.5 flex list-none flex-col p-0">
                  {waiting.length === 0 ? (
                    <li className="flex h-6 items-center px-[0.1875rem] text-[0.78125rem] text-subtle">{text.inboxEmpty}</li>
                  ) : (
                    waiting.map((it) => (
                      <li key={it.id}>{row(it, <span className="shrink-0 text-[0.71875rem] tabular-nums text-subtle">{it.age}</span>)}</li>
                    ))
                  )}
                </ul>
              </div>

              <div className={NODE}>
                <Link active={flash === "human"} />
                <div className="flex items-center gap-[0.5625rem]">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-[0.625rem] border border-line bg-[#1d1d1f]">
                    <Dots pattern={dispatcher.pattern ?? ["101", "111", "010"]} color={dispatcherColor} active={sortingNow} className={sortingNow ? undefined : "opacity-45"} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.8125rem] font-medium leading-[0.875rem] text-[#d4d4d6]">{dispatcher.name}</span>
                    <span className="block truncate text-[0.71875rem] leading-[0.875rem] text-subtle">{dispatcher.description}</span>
                  </span>
                  <Badge size="sm" variant={sortingNow ? "info" : "neutral"} icon={sortingNow ? <Spinner size={10} label="" className="text-current" /> : undefined} className={cn(CHIP, sortingNow && "bg-[#212f3d] text-[#4a9fe6]")} aria-live="polite">
                    {sortingNow ? text.sorting : text.idle}
                  </Badge>
                </div>
                <div className="mt-2.5">
                  {reading ? (
                    <div key={reading.id} className={cn(BOX, "animate-fade-in")}>
                      {row(
                        reading,
                        <span className="shrink-0 pl-2 text-[0.6875rem] text-subtle">{text.reading}</span>,
                        "h-[1.875rem] min-w-0 px-0 text-[#d4d4d6] hover:bg-transparent",
                      )}
                    </div>
                  ) : (
                    <p className={cn(BOX, "text-[0.78125rem] text-subtle")}>{text.nothingToSort}</p>
                  )}
                </div>
              </div>

              <div className={NODE}>
                <div className="flex items-center gap-[0.5625rem]">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-[0.625rem]" style={{ background: `color-mix(in srgb, ${humanColor} 17%, #1a1a1d)` }}>
                    <Dots pattern={human.pattern} color={humanColor} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.8125rem] font-medium leading-[0.875rem] text-[#d4d4d6]">{human.name}</span>
                    <span className="block truncate text-[0.71875rem] leading-[0.875rem] text-subtle">{human.description}</span>
                  </span>
                </div>
                <div className="mt-2.5">
                  {mine.length === 0 ? (
                    <p className={cn(BOX, "gap-2 text-[0.78125rem] text-subtle")}>
                      <CircleCheck className="size-3 shrink-0" strokeWidth={1.75} aria-hidden />
                      {text.nothingForYou}
                    </p>
                  ) : (
                    <ul className="m-0 flex list-none flex-col rounded-lg bg-[#151517] p-0 px-2">
                      {mine.map((it) => (
                        <li key={it.id}>{row(it, <span className="shrink-0 text-[0.71875rem] tabular-nums text-subtle">{it.age}</span>)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Teams */}
            <div
              className="absolute inset-x-0 top-[11.8125rem] grid h-[15.1875rem] grid-cols-3 items-start gap-4"
              style={{ maskImage: "linear-gradient(to bottom, #000 80%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, #000 80%, transparent)" }}
            >
              {teams.map((team) => {
                const cards = sorted.filter((it) => it.team === team.id);
                const count = (team.earlier ?? 0) + cards.length;
                return (
                  <section key={team.id} aria-label={text.teamColumn(team.name)} className="h-full rounded-[0.875rem] bg-[#151517] p-1">
                    <header className="flex h-[1.8125rem] items-center gap-[0.4375rem] px-2.5">
                      {team.agents?.map((a) => <Dots key={a.id} pattern={a.pattern} color={team.color} size={10} />)}
                      <span className="ml-auto pr-0.5 text-[0.71875rem] tabular-nums text-subtle">
                        <span aria-hidden>{count}</span>
                        <span className="sr-only">{text.teamCount(team.name, count)}</span>
                      </span>
                    </header>
                    {cards.length === 0 ? (
                      <p className="m-0 pt-3 text-center text-[0.78125rem] text-subtle">{text.teamEmpty}</p>
                    ) : (
                      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                        <AnimatePresence initial={false}>
                          {cards.map((it) => {
                            const agent = team.agents?.find((a) => a.id === it.agent);
                            return (
                              <motion.li
                                key={it.id}
                                layout={reduce ? false : "position"}
                                initial={reduce ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                              >
                                <ItemButton
                                  item={it}
                                  open={openId === it.id}
                                  register={register}
                                  onActivate={activate}
                                  className="flex h-[4.875rem] w-full flex-col justify-start rounded-[0.625rem] border border-line bg-[#1c1c1f] px-[0.6875rem] pt-[0.5625rem] hover:bg-[#212124] aria-expanded:border-line-strong aria-expanded:bg-[#232326]"
                                >
                                  <span className="flex items-start gap-[0.4375rem]">
                                    <Mark className="mt-[0.1875rem]">{it.sourceIcon}</Mark>
                                    <span className="min-w-0 flex-1">
                                      <span className="block truncate text-[0.78125rem] font-medium leading-5 text-[#d4d4d6]">{it.title}</span>
                                      <span className="block truncate text-[0.75rem] leading-4 text-subtle">{it.from}</span>
                                    </span>
                                  </span>
                                  <span className="mt-[0.3125rem] flex h-5 items-center gap-[0.4375rem] pl-[1.375rem] text-[0.71875rem] text-muted">
                                    {agent && (
                                      <>
                                        <Dots pattern={agent.pattern} color={team.color} size={9} />
                                        <span className="min-w-0 flex-1 truncate">{agent.name}</span>
                                      </>
                                    )}
                                    <span className="ml-auto flex shrink-0 items-center gap-1 text-subtle">
                                      <Clock className="size-3" strokeWidth={1.75} aria-hidden />
                                      <span className="tabular-nums">{it.age}</span>
                                    </span>
                                  </span>
                                </ItemButton>
                              </motion.li>
                            );
                          })}
                        </AnimatePresence>
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>

            {/* Details */}
            <Dialog.Content
              ref={panel}
              aria-describedby={undefined}
              onOpenAutoFocus={(e) => {
                if (!byUser.current) e.preventDefault();
              }}
              onEscapeKeyDown={() => {
                // Esc pressed inside the card hands focus back to the row, whoever opened the card.
                if (panel.current?.contains(document.activeElement)) byUser.current = true;
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                const el = lastTrigger.current ?? (openId ? triggers.current.get(openId) : undefined);
                if (byUser.current && el?.isConnected) el.focus();
                byUser.current = false;
              }}
              onInteractOutside={(e) => {
                // A row toggles the card itself; letting the outside-press close it first would reopen it on click.
                if ((e.target as HTMLElement | null)?.closest?.("[data-dispatcher-item]")) e.preventDefault();
              }}
              className="absolute inset-x-0 top-[4.625rem] z-30 mx-auto h-fit max-h-[calc(100%-5rem)] w-[35.125rem] max-w-full overflow-y-auto origin-center animate-pop-in rounded-2xl border border-line bg-[#1c1c1f] p-4 text-left shadow-overlay outline-none"
            >
              {open && (
                <DetailBody
                  item={open}
                  status={statusOf(open, sortingId)}
                  team={teamOf(open)}
                  agent={teamOf(open)?.agents?.find((a) => a.id === open.agent)}
                  sortedBy={open.sortedBy === "human" ? { name: human.name, pattern: human.pattern, color: humanColor } : open.sortedBy === "dispatcher" ? { name: dispatcher.name, pattern: dispatcher.pattern ?? ["101", "111", "010"], color: dispatcherColor } : undefined}
                                  text={text}
                  onClose={() => {
                    byUser.current = true;
                    setOpenId(null);
                  }}
                />
              )}
            </Dialog.Content>
        </div>
      </Dialog.Root>
    </section>
  );
}

interface DetailBodyProps {
  item: DispatcherItem;
  status: DispatcherStatus;
  team?: { name: string; color: string };
  agent?: DispatcherAgent;
  sortedBy?: { name: string; pattern?: DotPattern; color: string };
  text: AgentDispatcherLabels;
  onClose: () => void;
}

function DetailBody({ item, status, team, agent, sortedBy, text, onClose }: DetailBodyProps) {
  const received = item.received ?? text.ago(item.age);
  const f = text.fields;
  const none = <span className="text-subtle">{text.none}</span>;
  // Each column is a two-track grid (labels | values): the label track is at least 76px and grows with a longer translation.
  const field = (label: string, value: ReactNode) => (
    <div className="contents">
      <dt className="flex h-6 items-center whitespace-nowrap pr-2 text-[0.75rem] text-[#8a8a8e]">{label}</dt>
      <dd className="m-0 flex h-6 min-w-0 items-center text-[0.75rem] text-[#adadb1]">{value}</dd>
    </div>
  );
  const withIcon = (icon: ReactNode, label: ReactNode) => (
    <>
      <Mark className="mr-1.5">{icon}</Mark>
      <span className="truncate">{label}</span>
    </>
  );
  return (
    <>
      <div className="-ml-px -mt-px flex size-[1.8125rem] items-center justify-center rounded-[0.625rem] border border-line bg-[#19191b] [&>svg]:size-3.5">{item.sourceIcon}</div>
      <Dialog.Close
        aria-label={text.closeDetails}
        onClick={onClose}
        className="absolute right-2.5 top-2.5 flex size-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-white/[0.06] hover:text-fg"
      >
        <X className="size-3" strokeWidth={1.5} aria-hidden />
      </Dialog.Close>
      <div className="mt-2.5 rounded-xl bg-[#29292c] px-3 pb-[0.6875rem] pt-2">
        <p className="m-0 flex items-center gap-1.5 text-[0.71875rem] leading-4 text-[#939397]">
          <Clock className="size-3" strokeWidth={1.75} aria-hidden />
          {received}
        </p>
        <Dialog.Title className="m-0 mt-[0.1875rem] text-[0.875rem] font-medium leading-5 text-fg">{item.title}</Dialog.Title>
        {item.body && <p className="m-0 mt-px text-[0.75rem] leading-5 text-[#939397]">{item.body}</p>}
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-x-[1.375rem] px-0.5">
        <dl className="m-0 grid grid-cols-[minmax(4.75rem,max-content)_minmax(0,1fr)] content-start">
          {field(f.from, withIcon(<Dots color="#ececee" size={9} />, item.from))}
          {field(f.source, withIcon(item.sourceIcon, item.source))}
          {field(f.received, withIcon(<Clock strokeWidth={1.75} className="text-muted" />, received))}
        </dl>
        <dl className="m-0 grid grid-cols-[minmax(4.75rem,max-content)_minmax(0,1fr)] content-start">
          {field(f.status, withIcon(<CircleCheck strokeWidth={1.75} className="text-muted" />, text.statuses[status]))}
          {field(f.team, team ? withIcon(<span className="size-2.5 rounded-[0.1875rem]" style={{ background: team.color }} />, team.name) : none)}
          {field(f.agent, agent && team ? withIcon(<Dots pattern={agent.pattern} color={team.color} size={9} />, agent.name) : none)}
          {field(f.why, item.why ? <span className="truncate">{item.why}</span> : none)}
          {field(f.sortedBy, sortedBy ? withIcon(<Dots pattern={sortedBy.pattern} color={sortedBy.color} size={9} />, sortedBy.name) : none)}
        </dl>
      </div>
    </>
  );
}
