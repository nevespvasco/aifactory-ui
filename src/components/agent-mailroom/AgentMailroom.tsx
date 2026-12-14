import { motion, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";

/** 3x3 dot-matrix pattern, row by row: "111010111" lights the outer rows and the centre dot. */
export type MailroomGlyph = string;

/** A label the dispatcher can give a request; each belongs to one team. */
export interface MailroomCategory {
  id: string;
  /** Shown on the sorted rows, the cards and the team header. */
  label: string;
  /** Dot-matrix pattern of the category mark. */
  glyph: MailroomGlyph;
  /** Colour of the mark (any CSS colour). */
  color: string;
}

/** A team column under the dispatcher. */
export interface MailroomTeam {
  id: string;
  /** Column title (drawn in capitals). */
  label: string;
  /** Categories this team takes; their marks sit in the column header. */
  categories: MailroomCategory[];
}

/** Where a request came from. */
export interface MailroomSource {
  /** Name of the channel ("Gmail", "Slack"). */
  label: string;
  /** Brand mark, drawn at 14px (12px in the details). */
  icon?: ReactNode;
}

/** One incoming request. */
export interface MailroomMessage {
  id: string;
  /** Subject line. */
  title: string;
  /** Message text, shown in the details. */
  body?: string;
  /** Who sent it. */
  from?: string;
  /** Second line of a sorted card: a channel, a ticket id or the sender. */
  subtitle?: string;
  /** Channel it came in through. */
  source?: MailroomSource;
  /** How long ago it arrived, already formatted ("5m", "1h"). */
  received: string;
  /** Category it was sorted into (sorted rows and cards). */
  categoryId?: string;
}

/** Which link just carried a request: `"inbox"` (inbox to dispatcher), `"you"`, or a team id. */
export type MailroomRoute = string;

/** Everything the mailroom shows at one moment. */
export interface MailroomState {
  /** Requests waiting in the inbox, top first (the first three are listed). */
  inbox: MailroomMessage[];
  /** Waiting count in the inbox header; defaults to `inbox.length`. */
  inboxCount?: number;
  /** The request the dispatcher is reading, or `null` when it is idle. */
  reading?: MailroomMessage | null;
  /** Category the dispatcher picked for the request it is reading; unset while it still reads. */
  readingCategoryId?: string;
  /** Requests sorted most recently (the last two are listed), each with its `categoryId`. */
  recent?: MailroomMessage[];
  /** Per team id: the column count and its cards, newest first. */
  columns: Record<string, { count: number; cards: MailroomMessage[] }>;
  /** Requests the dispatcher was not sure about and handed to you. */
  you?: MailroomMessage[];
  /** The link that just carried a request; it lights up and a pulse runs along it. */
  active?: MailroomRoute;
}

export interface AgentMailroomLabels {
  /** Accessible name of the whole diagram. */
  root: string;
  inboxTitle: string;
  inboxSubtitle: string;
  dispatcherTitle: string;
  dispatcherSubtitle: string;
  /** Pill next to the dispatcher. */
  sorting: string;
  /** Shown next to the request being read. */
  reading: string;
  youTitle: string;
  youSubtitle: string;
  /** Empty state of the "You" card. */
  nothingForYou: string;
  /** Screen-reader status line. */
  status: (title: string | null, category: string | null) => string;
  /** Accessible name of a team column. */
  team: (label: string, count: string) => string;
  /** Close button of the details. */
  close: string;
  /** "5m" -> "5m ago". */
  ago: (received: string) => string;
  from: string;
  source: string;
  received: string;
  statusLabel: string;
  upNext: string;
  /** Status of a request still in the inbox. */
  waiting: string;
  /** Status of the request being read. */
  readingStatus: string;
  /** Status of a request already sorted. */
  sorted: (category: string) => string;
}

const defaultLabels: AgentMailroomLabels = {
  root: "Agent mailroom",
  inboxTitle: "Inbox",
  inboxSubtitle: "Mail, chat and tickets",
  dispatcherTitle: "Dispatcher",
  dispatcherSubtitle: "Sorts every request",
  sorting: "Sorting",
  reading: "Reading…",
  youTitle: "You",
  youSubtitle: "When it isn’t sure",
  nothingForYou: "Nothing for you",
  status: (title, category) =>
    title
      ? category
        ? `Dispatcher sorted “${title}” into ${category}`
        : `Dispatcher is reading “${title}”`
      : "Dispatcher is idle",
  team: (label, count) => `${label}: ${count}`,
  close: "Close",
  ago: (received) => `${received} ago`,
  from: "From",
  source: "Source",
  received: "Received",
  statusLabel: "Status",
  upNext: "Up next",
  waiting: "Waiting",
  readingStatus: "Reading",
  sorted: (category) => category,
};

export interface AgentMailroomProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Team columns, left to right. */
  teams: MailroomTeam[];
  /** Snapshots of the mailroom. With one entry it is a live view; with several, `autoPlay` steps through them. */
  steps: MailroomState[];
  /** Index of the snapshot shown (controlled). */
  step?: number;
  /** Initial snapshot when uncontrolled. */
  defaultStep?: number;
  /** Called when the shown snapshot changes (also while auto-playing). */
  onStepChange?: (step: number) => void;
  /** Step through `steps` on a timer while uncontrolled. */
  autoPlay?: boolean;
  /** Time each snapshot stays, in ms. */
  stepMs?: number;
  /** Id of the request whose details are open (controlled); `null` for none. */
  openId?: string | null;
  /** Initially open request when uncontrolled. */
  defaultOpenId?: string | null;
  /** Called when the details open or close. */
  onOpenIdChange?: (id: string | null) => void;
  /** Called when a request is clicked (in addition to opening its details). */
  onOpen?: (id: string, message: MailroomMessage) => void;
  /** Locale used to format the counts. */
  locale?: string;
  /** Formats a count (inbox and team totals). */
  formatCount?: (n: number) => string;
  /** UI text. */
  labels?: Partial<AgentMailroomLabels>;
}

const EASE = "cubic-bezier(0.32,0.72,0.24,1)";
const ACCENT = "#4fb0fe";
const IDLE_STROKE = "rgb(255 255 255 / 0.16)";
const STREAK_ALPHA = [0.06, 0.13, 0.27, 0.4, 0.53, 0.67, 0.8, 0.93, 0.93, 0.8, 0.67, 0.53, 0.4, 0.27, 0.13, 0.06];

const KEYFRAMES =
  "@keyframes ui-agent-mailroom-in{from{opacity:0;transform:translateY(-6px);filter:blur(3px)}}" +
  "@keyframes ui-agent-mailroom-drop{from{opacity:0;transform:translateY(-14px) scale(0.98);filter:blur(3px)}}" +
  "@keyframes ui-agent-mailroom-swap{from{opacity:0;transform:translateY(4px);filter:blur(3px)}}" +
  "@keyframes ui-agent-mailroom-pop{40%{transform:translateY(-2px)}}" +
  "@keyframes ui-agent-mailroom-spin{to{transform:rotate(360deg)}}" +
  "@keyframes ui-agent-mailroom-pop-in{from{opacity:0;transform:translateY(6px) scale(0.97)}}" +
  "@keyframes ui-agent-mailroom-dim{from{opacity:0}}" +
  "@keyframes ui-agent-mailroom-streak{from{stroke-dashoffset:var(--s0);opacity:0}15%{opacity:var(--so)}85%{opacity:var(--so)}to{stroke-dashoffset:var(--s1);opacity:0}}";

/** Dot-matrix mark: `size` px cells, `gap` px apart; `twinkle` pulses the lit cells along the diagonal. */
function Pix({
  pattern,
  color,
  size = 2.5,
  gap = 1,
  twinkle,
  className,
}: {
  pattern: MailroomGlyph;
  color: string;
  size?: number;
  gap?: number;
  twinkle?: boolean;
  className?: string;
}) {
  const cells = pattern.padEnd(9, "0").slice(0, 9);
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0", className)}
      style={{
        gridTemplateColumns: `repeat(3, ${size}px)`,
        gridTemplateRows: `repeat(3, ${size}px)`,
        gap,
      }}
    >
      {cells.split("").map((c, i) =>
        c === "1" ? (
          <i
            key={i}
            className={cn("block rounded-[0.5px]", twinkle && "animate-[ui-pixel_1.2s_ease-in-out_infinite]")}
            style={{
              gridColumn: (i % 3) + 1,
              gridRow: Math.floor(i / 3) + 1,
              backgroundColor: color,
              animationDelay: twinkle ? `${((i % 3) + Math.floor(i / 3)) * 0.12}s` : undefined,
            }}
          />
        ) : null,
      )}
    </span>
  );
}

const Icon = ({ children, size, className }: { children?: ReactNode; size: number; className?: string }) => (
  <span
    aria-hidden
    className={cn("flex shrink-0 items-center justify-center [&_svg]:size-full", className)}
    style={{ width: size, height: size }}
  >
    {children}
  </span>
);

const InboxMark = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </svg>
);
const Spinner = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="6" cy="6" r="4.5" opacity="0.3" />
    <path d="M6 1.5a4.5 4.5 0 0 1 4.5 4.5" />
  </svg>
);
const ClockMark = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);
const CheckCircleMark = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);
const MailMark = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);
const CloseMark = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
    <path d="M3 3l6 6M9 3l-6 6" />
  </svg>
);

const DISPATCHER_GLYPH = "101111010";
const DISPATCHER_COLOR = "var(--mr-dispatcher)";
const YOU_COLOR = "var(--mr-you)";

/* Geometry of the links, in px of the 756 x 440 layout. */
const W = 756;
const LINKS = {
  inbox: {
    d: "M220.25 26.25H252.25",
    len: 32,
    ends: [
      [220.25, 26.25],
      [252.25, 26.25],
    ],
  },
  you: {
    d: "M504.75 26.25H537.25",
    len: 32.5,
    ends: [
      [504.75, 26.25],
      [537.25, 26.25],
    ],
  },
} as const;
const TEAM_X = [120.75, 378.25, 635.75];
const TEAM_FROM = [313.25, 378.25, 442.25];

function teamLink(i: number) {
  const sx = TEAM_FROM[i] ?? 378.25,
    tx = TEAM_X[i] ?? 378.25,
    y0 = 144.25,
    y1 = 188.25,
    mid = 166.25;
  if (Math.abs(tx - sx) < 0.5)
    return {
      d: `M${sx} ${y0}V${y1}`,
      len: y1 - y0,
      ends: [
        [sx, y0],
        [tx, y1],
      ] as const,
    };
  const r = 6,
    dir = tx < sx ? -1 : 1;
  const d = `M${sx} ${y0}V${mid - r}Q${sx} ${mid} ${sx + dir * r} ${mid}H${tx - dir * r}Q${tx} ${mid} ${tx} ${mid + r}V${y1}`;
  return {
    d,
    len: Math.abs(tx - sx) + (y1 - y0),
    ends: [
      [sx, y0],
      [tx, y1],
    ] as const,
  };
}

/**
 * A dispatcher agent sorting a shared inbox: requests come in on the left, the dispatcher reads each one, picks a
 * category and drops it into the team column that owns it (or hands it to you when it is not sure). Every request opens
 * its details. Feed it snapshots through `steps`; with `autoPlay` it steps through them on a timer.
 */
export function AgentMailroom({
  teams,
  steps,
  step: stepProp,
  defaultStep = 0,
  onStepChange,
  autoPlay = true,
  stepMs = 1300,
  openId: openIdProp,
  defaultOpenId = null,
  onOpenIdChange,
  onOpen,
  locale,
  formatCount,
  labels: labelOverrides,
  className,
  style,
  ...rest
}: AgentMailroomProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const [stepRaw, setStep] = useControllableState({
    value: stepProp,
    defaultValue: defaultStep,
    onChange: onStepChange,
  });
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openIdProp,
    defaultValue: defaultOpenId,
    onChange: onOpenIdChange,
  });
  const fit = useFitScale<HTMLDivElement>(W);
  const uid = useId();
  const count = useCallback(
    (n: number) => (formatCount ? formatCount(n) : new Intl.NumberFormat(locale).format(n)),
    [formatCount, locale],
  );

  const total = steps.length;
  const stepIndex = total ? ((stepRaw % total) + total) % total : 0;
  const state: MailroomState | undefined = steps[stepIndex];
  const playing = autoPlay && stepProp === undefined && total > 1;

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setStep((s) => (s + 1) % total), stepMs);
    return () => clearInterval(t);
  }, [playing, stepMs, total, setStep]);

  const categories = useMemo(() => {
    const m = new Map<string, MailroomCategory & { teamId: string }>();
    for (const t of teams) for (const c of t.categories) m.set(c.id, { ...c, teamId: t.id });
    return m;
  }, [teams]);

  const inbox = state?.inbox ?? [];
  const reading = state?.reading ?? null;
  const readingCat = state?.readingCategoryId ? categories.get(state.readingCategoryId) : undefined;
  const recent = (state?.recent ?? []).slice(-2);
  const you = state?.you ?? [];
  const active = state?.active;

  const all = useMemo(() => {
    const m = new Map<string, { message: MailroomMessage; where: "inbox" | "reading" | "sorted" }>();
    if (!state) return m;
    for (const msg of state.inbox) m.set(msg.id, { message: msg, where: "inbox" });
    for (const msg of state.recent ?? []) m.set(msg.id, { message: msg, where: "sorted" });
    for (const col of Object.values(state.columns))
      for (const msg of col.cards) m.set(msg.id, { message: msg, where: "sorted" });
    for (const msg of state.you ?? []) m.set(msg.id, { message: msg, where: "sorted" });
    if (state.reading) m.set(state.reading.id, { message: state.reading, where: "reading" });
    return m;
  }, [state]);

  // The details follow the board: once the message leaves it, they close.
  const opened = openId ? (all.get(openId) ?? null) : null;

  const triggerRef = useRef<HTMLElement | null>(null);
  const open = (message: MailroomMessage, el: HTMLElement) => {
    triggerRef.current = el;
    onOpen?.(message.id, message);
    setOpenId(message.id);
  };
  const close = () => {
    setOpenId(null);
    triggerRef.current?.focus();
  };
  const press = (message: MailroomMessage) => ({
    role: "button" as const,
    tabIndex: 0,
    onClick: (e: { currentTarget: HTMLElement }) => open(message, e.currentTarget),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        open(message, e.currentTarget);
      }
    },
  });

  const linkStroke = (id: string) => (active === id ? ACCENT : IDLE_STROKE);
  const links = [
    { id: "inbox", ...LINKS.inbox },
    { id: "you", ...LINKS.you },
    ...teams.slice(0, 3).map((t, i) => ({ id: t.id, ...teamLink(i) })),
  ];
  const streak = links.find((l) => l.id === active);

  const focusRing = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4fb0fe]/60";

  return (
    <div
      ref={fit.ref}
      role="group"
      aria-label={text.root}
      className={cn(
        "relative shrink-0 text-left [--mr-dispatcher:rgb(77_141_255/0.85)] [--mr-you:#f06aa6] light:[--mr-dispatcher:#3883e8] light:[--mr-you:#e5488e]",
        className,
      )}
      style={{ width: W, height: 440, ...fit.style, ...style }}
      {...rest}
    >
      <style href="ui-agent-mailroom" precedence="default">
        {KEYFRAMES}
      </style>
      <p role="status" className="sr-only text-[13px] text-fg-soft">
        {text.status(reading?.title ?? null, readingCat?.label ?? null)}
      </p>

      {/* links and the pulse that runs along the active one */}
      <svg aria-hidden className="pointer-events-none absolute inset-0 text-fg-soft" width={W} height={440} fill="none">
        {links.map((l) => (
          <path
            key={l.id}
            d={l.d}
            stroke={linkStroke(l.id)}
            strokeWidth={1}
            className="transition-[stroke] duration-300 ease-[ease]"
          />
        ))}
        {streak && !reduce ? (
          <g key={`${streak.id}-${stepIndex}`}>
            {STREAK_ALPHA.map((a, i) => (
              <path
                key={i}
                d={streak.d}
                stroke={ACCENT}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeDasharray={`3 ${Math.ceil(streak.len) + 80}`}
                className="animate-[ui-agent-mailroom-streak_1s_cubic-bezier(0.45,0,0.55,1)_both]"
                style={
                  {
                    "--s0": `${48 - 3 * i}px`,
                    "--s1": `${-streak.len - 3 * i}px`,
                    "--so": a,
                  } as CSSProperties
                }
              />
            ))}
          </g>
        ) : null}
      </svg>

      <div className="relative flex h-[144px] justify-between">
        {/* Inbox */}
        <div className="flex w-[219.5px] flex-col rounded-[14px] bg-card p-2.5 [box-shadow:0_0_0_1px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.4)] light:[box-shadow:0_0_0_1px_#efeeee,0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_-4px_rgba(0,0,0,0.06)]">
          <div className="flex h-7 items-center gap-[9px]">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-[#4d8dff]/10 text-[#4d8dff] light:bg-[#e6f1fb]">
              <Icon size={16}>
                <InboxMark />
              </Icon>
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] leading-4 font-medium text-fg">{text.inboxTitle}</span>
              <span className="truncate text-[11.5px] leading-[14px] text-white/50 light:text-[#6b6b6c]">
                {text.inboxSubtitle}
              </span>
            </span>
            <span
              key={`n-${stepRaw}`}
              className="flex h-[18px] min-w-5 shrink-0 items-center justify-center rounded-[4px] bg-white/6 px-1.5 text-[11px] leading-[14px] font-medium text-white/50 light:text-[#6b6b6c] tabular-nums"
            >
              {count(state?.inboxCount ?? inbox.length)}
            </span>
          </div>
          <div className="-mx-1 mt-2.5 flex flex-col">
            {inbox.slice(0, 3).map((m) => (
              <motion.div
                key={m.id}
                layout={reduce ? false : "position"}
                transition={{
                  layout: { duration: 0.46, ease: [0.32, 0.72, 0.24, 1] },
                }}
                {...press(m)}
                className={cn(
                  "flex h-6 cursor-pointer items-center rounded-sm pr-1.5 pl-[7px] transition-[background-color] duration-150 ease-[ease] hover:bg-white/6",
                  "animate-[ui-agent-mailroom-in_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  focusRing,
                )}
              >
                <Icon size={14} className="text-fg-soft">
                  {m.source?.icon}
                </Icon>
                <span className="ml-[9px] min-w-0 flex-1 truncate text-[12px] leading-5 text-fg-soft">{m.title}</span>
                <span className="ml-2 shrink-0 text-[11.5px] leading-5 text-white/50 light:text-[#6b6b6c] tabular-nums">
                  {m.received}
                </span>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Dispatcher */}
        <div className="flex w-[252.5px] flex-col rounded-[14px] bg-card p-2.5 [box-shadow:0_0_0_1px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.4)] light:[box-shadow:0_0_0_1px_#efeeee,0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_-4px_rgba(0,0,0,0.06)]">
          <div className="flex h-7 items-center gap-[9px]">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-card ring-card">
              <Pix pattern={DISPATCHER_GLYPH} color={DISPATCHER_COLOR} size={3} gap={1.5} twinkle={!reduce} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] leading-4 font-medium text-fg">{text.dispatcherTitle}</span>
              <span className="truncate text-[11.5px] leading-[14px] text-white/50 light:text-[#6b6b6c]">
                {text.dispatcherSubtitle}
              </span>
            </span>
            <span className="flex h-[18px] shrink-0 items-center gap-[3.5px] rounded-[4px] bg-[#4fb0fe]/16 pr-1.5 pl-[5.5px] text-[11px] leading-[14px] font-medium text-[#4fb0fe] tabular-nums light:bg-[#ebf2fd] light:text-[#0070d6]">
              <Icon size={12} className={cn(!reduce && "animate-[ui-agent-mailroom-spin_0.9s_linear_infinite]")}>
                <Spinner />
              </Icon>
              {text.sorting}
            </span>
          </div>
          <div className="mt-2.5 h-[30px] rounded-md bg-[#161618] light:bg-[#f4f4f5] px-1 py-0.5">
            {reading ? (
              <span
                key={`${reading.id}-${state?.readingCategoryId ?? ""}`}
                {...press(reading)}
                className={cn(
                  "flex h-[26px] cursor-pointer items-center rounded-sm pr-[4.5px] pl-1.5 transition-[background-color] duration-150 ease-[ease] hover:bg-white/6",
                  "animate-[ui-agent-mailroom-swap_0.32s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                  focusRing,
                )}
              >
                <Icon size={14} className="text-fg-soft">
                  {reading.source?.icon}
                </Icon>
                <span
                  className={cn(
                    "ml-[9px] min-w-0 flex-1 truncate text-[12px] leading-5",
                    readingCat
                      ? "text-fg"
                      : "bg-[linear-gradient(90deg,rgba(255,255,255,0.62)_0%,rgba(255,255,255,0.62)_40%,rgba(255,255,255,0.95)_50%,rgba(255,255,255,0.62)_60%,rgba(255,255,255,0.62)_100%)] bg-[length:250%_100%] bg-clip-text text-transparent light:bg-[linear-gradient(90deg,rgba(0,0,0,0.62)_0%,rgba(0,0,0,0.62)_40%,rgba(0,0,0,0.95)_50%,rgba(0,0,0,0.62)_60%,rgba(0,0,0,0.62)_100%)]",
                    !readingCat && !reduce && "animate-[ui-shine_1.1s_linear_infinite]",
                  )}
                >
                  {reading.title}
                </span>
                {readingCat ? (
                  <span className="ml-2 flex shrink-0 items-center gap-[5px] text-[11.5px] leading-5 text-fg-soft">
                    <Pix pattern={readingCat.glyph} color={readingCat.color} twinkle={!reduce} />
                    {readingCat.label}
                  </span>
                ) : (
                  <span className="ml-2 shrink-0 text-[11.5px] leading-5 text-white/50 light:text-[#6b6b6c]">
                    {text.reading}
                  </span>
                )}
              </span>
            ) : null}
          </div>
          <div className="-mx-1 mt-2 flex flex-col">
            {recent.map((m) => {
              const cat = m.categoryId ? categories.get(m.categoryId) : undefined;
              return (
                <motion.div
                  key={m.id}
                  layout={reduce ? false : "position"}
                  transition={{
                    layout: { duration: 0.46, ease: [0.32, 0.72, 0.24, 1] },
                  }}
                  {...press(m)}
                  className={cn(
                    "flex h-6 cursor-pointer items-center rounded-sm pr-[12.5px] pl-[14.5px] transition-[background-color] duration-150 ease-[ease] hover:bg-white/6",
                    "animate-[ui-agent-mailroom-in_0.38s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                    focusRing,
                  )}
                >
                  {cat ? <Pix pattern={cat.glyph} color={cat.color} /> : null}
                  <span className="ml-[7px] shrink-0 text-[12px] leading-5 font-medium text-fg-soft">{cat?.label}</span>
                  <span className="ml-2 min-w-0 flex-1 truncate text-[12px] leading-5 text-white/50 light:text-[#6b6b6c]">
                    {m.title}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* You */}
        <div className="flex w-[219.5px] flex-col rounded-[14px] bg-card p-2.5 [box-shadow:0_0_0_1px_rgba(255,255,255,0.08),0_1px_2px_rgba(0,0,0,0.4)] light:[box-shadow:0_0_0_1px_#efeeee,0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_-4px_rgba(0,0,0,0.06)]">
          <div className="flex h-7 items-center gap-[9px]">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-[#f06aa6]/10">
              <Pix pattern="111111111" color={YOU_COLOR} size={3} gap={1.5} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px] leading-4 font-medium text-fg">{text.youTitle}</span>
              <span className="truncate text-[11.5px] leading-[14px] text-white/50 light:text-[#6b6b6c]">
                {text.youSubtitle}
              </span>
            </span>
          </div>
          <div className="mt-2.5 flex flex-col gap-1">
            {you.length ? (
              you.slice(0, 2).map((m) => (
                <div
                  key={m.id}
                  {...press(m)}
                  className={cn(
                    "flex h-[30px] cursor-pointer items-center rounded-md bg-[#161618] light:bg-[#f4f4f5] pr-2.5 pl-2.5 transition-[background-color] duration-150 ease-[ease] hover:bg-white/6",
                    "animate-[ui-agent-mailroom-drop_0.46s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                    focusRing,
                  )}
                >
                  <Icon size={14} className="text-fg-soft">
                    {m.source?.icon}
                  </Icon>
                  <span className="ml-[7px] min-w-0 flex-1 truncate text-[12px] leading-5 text-fg-soft">{m.title}</span>
                  <span className="ml-2 shrink-0 text-[11.5px] leading-5 text-white/50 light:text-[#6b6b6c] tabular-nums">
                    {m.received}
                  </span>
                </div>
              ))
            ) : (
              <div className="flex h-[30px] items-center gap-[7px] rounded-md bg-[#161618] light:bg-[#f4f4f5] pl-2.5 text-[12px] leading-5 text-white/50 light:text-[#6b6b6c]">
                <Icon size={13}>
                  <CheckCircleMark />
                </Icon>
                {text.nothingForYou}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Team columns */}
      <div className="relative mt-11 grid h-[252px] grid-cols-3 gap-[15.75px]">
        {teams.slice(0, 3).map((t) => {
          const col = state?.columns[t.id] ?? { count: 0, cards: [] };
          return (
            <section
              key={t.id}
              aria-label={text.team(t.label, count(col.count))}
              className="flex min-w-0 flex-col overflow-hidden rounded-[14px] bg-[#161618] light:bg-[#f4f4f5] px-1 pt-[9px] [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
            >
              <div className="relative flex h-5 shrink-0 items-center pr-[6.5px] pl-[9.5px]">
                <span className="flex items-center gap-[5.5px]">
                  {t.categories.map((c) => (
                    <Pix
                      key={c.id}
                      pattern={c.glyph}
                      color={c.color}
                      twinkle={!reduce && state?.readingCategoryId === c.id}
                    />
                  ))}
                </span>
                <span className="pointer-events-none absolute right-0 left-[2px] text-center text-[10.5px] leading-5 font-medium tracking-[0.63px] uppercase text-white/50 light:text-[#6b6b6c]">
                  {t.label}
                </span>
                <span
                  key={`c-${col.count}`}
                  className="ml-auto px-[3px] text-[10.5px] leading-5 text-white/50 light:text-[#6b6b6c] tabular-nums animate-[ui-agent-mailroom-pop_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]"
                >
                  {count(col.count)}
                </span>
              </div>
              <div className="mt-[5px] flex flex-col gap-1">
                {col.cards.map((m) => {
                  const cat = m.categoryId ? categories.get(m.categoryId) : undefined;
                  return (
                    <motion.div
                      key={m.id}
                      layout={reduce ? false : "position"}
                      transition={{
                        layout: { duration: 0.46, ease: [0.32, 0.72, 0.24, 1] },
                      }}
                      {...press(m)}
                      className={cn(
                        "flex h-[76px] shrink-0 cursor-pointer flex-col rounded-[10px] bg-card pt-[9px] pr-[11px] pb-2 pl-2.5",
                        "[box-shadow:0_0_0_1px_#2c2c31,0_1px_2px_rgba(0,0,0,0.03)] transition-shadow duration-200 ease-[ease] hover:[box-shadow:0_0_0_1px_#2c2c31,0_2px_6px_rgba(0,0,0,0.08)]",
                        "light:[box-shadow:0_0_0_1px_#e9e9ec,0_1px_2px_rgba(0,0,0,0.03)] light:hover:[box-shadow:0_0_0_1px_#e9e9ec,0_2px_6px_rgba(0,0,0,0.08)]",
                        "animate-[ui-agent-mailroom-drop_0.46s_cubic-bezier(0.32,0.72,0.24,1)_both]",
                        focusRing,
                      )}
                    >
                      <span className="flex h-[18px] items-center gap-[7px]">
                        <span className="flex size-4 shrink-0 items-center justify-center text-fg-soft">
                          <Icon size={14}>{m.source?.icon}</Icon>
                        </span>
                        <span className="min-w-0 truncate text-[12.5px] leading-[18px] font-medium text-fg">
                          {m.title}
                        </span>
                      </span>
                      <span className="mt-px block truncate pl-[23px] text-[12px] leading-4 text-white/50 light:text-[#6b6b6c]">
                        {m.subtitle}
                      </span>
                      <span className="mt-2 flex h-4 items-center gap-2.5 pl-[23px]">
                        <span className="flex min-w-0 flex-1 items-center gap-1.5">
                          <span className="flex w-3 shrink-0 justify-center">
                            {cat ? <Pix pattern={cat.glyph} color={cat.color} /> : null}
                          </span>
                          <span className="truncate text-[11.5px] leading-4 text-fg-soft">{cat?.label}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-white/50 light:text-[#6b6b6c]">
                          <Icon size={11}>
                            <ClockMark />
                          </Icon>
                          <span className="text-[11.5px] leading-4 tabular-nums">{m.received}</span>
                        </span>
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* link ends, drawn over the cards */}
      <svg aria-hidden className="pointer-events-none absolute inset-0" width={W} height={440} fill="none">
        {links.flatMap((l) =>
          l.ends.map(([x, y], i) => (
            <circle
              key={`${l.id}-${i}`}
              cx={x}
              cy={y}
              r={2.75}
              stroke={linkStroke(l.id)}
              strokeWidth={1}
              className="fill-card transition-[stroke] duration-300 ease-[ease]"
            />
          )),
        )}
      </svg>

      {/* details */}
      {opened ? (
        <MailroomDetails
          key={opened.message.id}
          id={`${uid}-details`}
          entry={opened}
          categories={categories}
          teams={teams}
          text={text}
          reduce={!!reduce}
          onClose={close}
        />
      ) : null}
    </div>
  );
}

function MailroomDetails({
  id,
  entry,
  categories,
  teams,
  text,
  reduce,
  onClose,
}: {
  id: string;
  reduce: boolean;
  entry: { message: MailroomMessage; where: "inbox" | "reading" | "sorted" };
  categories: Map<string, MailroomCategory & { teamId: string }>;
  teams: MailroomTeam[];
  text: AgentMailroomLabels;
  onClose: () => void;
}) {
  const { message: m, where } = entry;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const cat = m.categoryId ? categories.get(m.categoryId) : undefined;
  const team = cat ? teams.find((t) => t.id === cat.teamId) : undefined;
  const teamCat = team?.categories[0];
  const titleId = `${id}-title`;

  const row = (label: string, icon: ReactNode, value: ReactNode) => (
    <div className="flex h-6 items-center">
      <dt className="w-[76px] shrink-0 text-[12px] leading-6 text-white/50 light:text-[#6b6b6c]">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2">
        <span className="flex size-3 shrink-0 items-center justify-center">{icon}</span>
        <span className="truncate text-[12px] leading-6 text-fg-soft">{value}</span>
      </dd>
    </div>
  );

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center pb-[18px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#0a0a0e]/10 animate-[ui-agent-mailroom-dim_0.2s_ease_both]"
      />
      <div
        ref={ref}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onClose();
          }
        }}
        className={cn(
          "relative w-[560px] rounded-[14px] bg-card px-4 pt-4 pb-4 outline-none",
          "[box-shadow:0_0_0_1px_rgba(255,255,255,0.08),0_24px_56px_-16px_rgba(0,0,0,0.3),0_8px_20px_-8px_rgba(0,0,0,0.12)]",
          "animate-[ui-agent-mailroom-pop-in_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both]",
        )}
      >
        <button
          type="button"
          aria-label={text.close}
          onClick={onClose}
          className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-md text-subtle transition-colors hover:bg-white/6 hover:text-fg"
        >
          <Icon size={12}>
            <CloseMark />
          </Icon>
        </button>
        <span className="flex size-7 items-center justify-center rounded-md bg-card text-fg-soft ring-card">
          <Icon size={15}>{m.source?.icon}</Icon>
        </span>
        <div className="mt-2.5 rounded-[10px] bg-white/6 px-3 pt-2.5 pb-3">
          <span className="flex h-3.5 items-center gap-[5px] text-[11.5px] leading-[14px] text-white/50 light:text-[#6b6b6c]">
            <Icon size={11}>
              <ClockMark />
            </Icon>
            {text.ago(m.received)}
          </span>
          <h2 id={titleId} className="mt-[3px] truncate text-[14px] leading-[19px] font-medium text-fg">
            {m.title}
          </h2>
          {m.body ? (
            <p className="mt-1 text-[12px] leading-[17px] text-white/50 light:text-[#6b6b6c]">{m.body}</p>
          ) : null}
        </div>
        <dl className="mt-3.5 grid grid-cols-2 gap-x-6 px-0.5">
          <div>
            {row(text.from, <Pix pattern="111111111" color="var(--color-fg)" />, m.from)}
            {row(
              text.source,
              <Icon size={12} className="text-fg-soft">
                {m.source?.icon}
              </Icon>,
              m.source?.label,
            )}
            {row(
              text.received,
              <Icon size={12} className="text-subtle">
                <ClockMark />
              </Icon>,
              text.ago(m.received),
            )}
          </div>
          <div>
            {where === "sorted" && cat
              ? row(text.statusLabel, <Pix pattern={cat.glyph} color={cat.color} />, text.sorted(cat.label))
              : where === "reading"
                ? row(
                    text.statusLabel,
                    <Pix key="reading" pattern={DISPATCHER_GLYPH} color={DISPATCHER_COLOR} />,
                    text.readingStatus,
                  )
                : row(
                    text.statusLabel,
                    <Icon size={12} className="text-subtle">
                      <MailMark />
                    </Icon>,
                    text.waiting,
                  )}
            {where === "sorted" && team
              ? row(text.upNext, teamCat ? <Pix pattern={teamCat.glyph} color={teamCat.color} /> : null, team.label)
              : row(
                  text.upNext,
                  <Pix pattern={DISPATCHER_GLYPH} color={DISPATCHER_COLOR} twinkle={where === "reading" && !reduce} />,
                  text.dispatcherTitle,
                )}
          </div>
        </dl>
      </div>
    </div>
  );
}
