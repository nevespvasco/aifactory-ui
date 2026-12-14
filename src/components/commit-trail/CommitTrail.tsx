import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { cn } from "@/lib/cn";
import { EASE } from "@/lib/motion";
import { useControllableState } from "@/lib/use-controllable-state";

/** A piece of a commit message: plain text, or an inline file / branch chip. */
export type CommitSegment =
  | string
  | {
      kind: "file" | "branch";
      label: string;
      icon?: ReactNode;
      /** Shown in a small popover while the chip is hovered, e.g. a file path or "the default branch". */
      detail?: string;
    };

export type CommitTagTone = "pink" | "orange" | "blue" | "green" | "neutral";

export interface CommitTag {
  /** Tag text, e.g. "Release". */
  label: string;
  /** Colour of the tag. */
  tone?: CommitTagTone;
}

export interface Commit {
  /** Stable id. */
  id: string;
  /** Message, as text and inline chips. */
  message: CommitSegment[];
  /** Relative time shown at the right edge, e.g. "26m". */
  time?: string;
  /** Optional tag before the time. */
  tag?: CommitTag;
  /** Author, read by screen readers after the message. */
  author?: string;
  /** Co-author shown with the author when the commit is opened (and read by screen readers). */
  coAuthor?: string;
  /** Full date shown when the commit is opened, e.g. "Dec 14, 2026, 9:44 AM". */
  date?: string;
  /** Short hash shown (and copied) when the commit is opened. */
  hash?: string;
  /** Number of changed files. */
  files?: number;
  /** Added lines. */
  additions?: number;
  /** Removed lines. */
  deletions?: number;
  /** A line of description under the details. */
  description?: string;
  /** Commits of the merged branch, drawn on a side rail below this commit. */
  branchCommits?: Commit[];
  /** The branch commits start collapsed. */
  collapsed?: boolean;
}

export type CommitTrailPhase = "idle" | "committing" | "committed";

export interface CommitTrailLabels {
  /** Accessible name of the branch button. */
  switchBranch: (branch: string) => string;
  /** Number of commits in the header. */
  commits: (count: number) => string;
  /** Accessible name of the section. */
  region?: (branch: string) => string;
  /** Text of the live commit. */
  committing: string;
  /** Accessible name of the live commit group. */
  committingGroup: (author: string, committing: string, message: string) => string;
  /** Separator before the author in the accessible name of a row. */
  by: (author: string) => string;
  /** Read after a merge: how many commits it brought. */
  mergedCommits: (count: number) => string;
  /** Announced when the live commit lands. */
  committed: (message: string) => string;
  /** Title (and accessible name) of the branch menu. */
  switchBranchMenu: string;
  copyHash: string;
  /** Joins the author and the co-author, e.g. "with". */
  with: string;
  copied: string;
  files: (count: number) => string;
}

export interface CommitTrailProps {
  /** Branch name shown in the header. */
  branch: string;
  /** Commits on the branch, newest first. */
  commits: Commit[];
  /** Total number of commits on the branch (defaults to the number of commits passed in). */
  total?: number;
  /** A commit that is being created. It is inserted at the top while `phase` is not "idle". */
  incoming?: Commit;
  /** Controlled phase of the incoming commit. Leave undefined to let `autoPlay` drive it. */
  phase?: CommitTrailPhase;
  /** Plays idle → committing → committed once on mount. A press inside the card before the incoming commit appears keeps it out. */
  autoPlay?: boolean;
  /** Delay before the incoming commit appears, ms. */
  startDelay?: number;
  /** How long the incoming commit stays in "Committing", ms. */
  commitDuration?: number;
  /** Label shown while the incoming commit is being created. */
  committingLabel?: string;
  /** Called when the branch button in the header is pressed. */
  onBranchClick?: () => void;
  /** Called when the phase changes during auto play. */
  onPhaseChange?: (phase: CommitTrailPhase) => void;
  /** Branches offered by the branch menu. The menu opens from the branch button. */
  branches?: string[];
  /** Called with the branch chosen in the menu. */
  onBranchChange?: (branch: string) => void;
  /** Whether the branch menu is open (controlled). */
  menuOpen?: boolean;
  /** Initial state of the branch menu when uncontrolled. */
  defaultMenuOpen?: boolean;
  /** Called when the branch menu opens or closes. */
  onMenuOpenChange?: (open: boolean) => void;
  /** Id of the commit whose details are open (controlled). */
  openId?: string | null;
  /** Initial open commit when uncontrolled. */
  defaultOpenId?: string | null;
  /** Called when a commit is opened or closed. */
  onOpenChange?: (id: string | null) => void;
  /** Ids of merge commits whose branch commits are hidden (controlled). */
  collapsedIds?: string[];
  /** Initial hidden branches when uncontrolled (defaults to the commits marked `collapsed`). */
  defaultCollapsedIds?: string[];
  /** Called when a merge is expanded or collapsed. */
  onCollapsedIdsChange?: (ids: string[]) => void;
  /** Called when a row is pressed. */
  onCommitClick?: (commit: Commit) => void;
  /** Called with the hash after it is copied. */
  onCopyHash?: (hash: string, commit: Commit) => void;
  /** Keeps the card at the top of a box this tall, so opening details does not move it when a parent centres it. */
  minHeight?: number | string;
  /** Texts and accessible names. */
  labels?: Partial<CommitTrailLabels>;
  className?: string;
}

const defaultLabels: CommitTrailLabels = {
  switchBranch: (branch) => `Switch branch: ${branch}`,
  commits: (count) => `${count} commits`,
  committing: "Committing",
  committingGroup: (author, committing, message) => `${author}: ${committing} – ${message}`,
  by: (author) => `– ${author}`,
  mergedCommits: (count) => `, ${count} commits`,
  committed: (message) => `Committed – ${message}`,
  switchBranchMenu: "Switch branch",
  copyHash: "Copy hash",
  with: "with",
  copied: "Copied",
  files: (count) => `${count} ${count === 1 ? "file" : "files"}`,
};

const RAIL = "#4fb0fe";
const MONO = "[font-family:ui-monospace,SFMono-Regular,Menlo,monospace]";
const tagTones: Record<CommitTagTone, string> = {
  pink: "bg-[#f472b6]/12 text-[#f472b6]",
  orange: "bg-[#ffa04d]/12 text-[#ffa04d]",
  blue: "bg-info-bg text-info",
  green: "bg-success-bg text-success",
  neutral: "bg-fill text-fg-soft",
};

function FileIcon() {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7.5 10.5H3.5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v4z" />
      <path d="M7.5 10.5v-2a1 1 0 0 1 1-1h2" />
      <path d="M4 4.5h4M4 6.5h2" />
    </svg>
  );
}

function BranchIcon() {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="3.5" cy="2.8" r="1" />
      <circle cx="3.5" cy="9.2" r="1" />
      <circle cx="8.5" cy="4.2" r="1" />
      <path d="M3.5 3.8v4.4" />
      <path d="M8.5 5.2c0 2-2.2 2-5 3" />
    </svg>
  );
}

function RowButton({
  render,
  className,
  ...rest
}: Omit<React.ComponentProps<"button">, "children"> & { render: (focused: boolean) => ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <button
      type="button"
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        rest.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        rest.onBlur?.(e);
      }}
      className={className}
    >
      {render(focused)}
    </button>
  );
}

function Chip({ seg, small }: { seg: Exclude<CommitSegment, string>; small?: boolean }) {
  const [hover, setHover] = useState(false);
  const [tip, setTip] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const icon = seg.icon ?? (seg.kind === "file" ? <FileIcon /> : <BranchIcon />);
  return (
    <span
      onMouseEnter={() => {
        setHover(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setTip(true), 425);
      }}
      onMouseLeave={() => {
        setHover(false);
        setTip(false);
        clearTimeout(timer.current);
      }}
      onPointerDown={() => {
        clearTimeout(timer.current);
        setTip(true);
      }}
      className={cn(
        "relative mx-px -my-px inline-flex shrink-0 items-center gap-[3px] rounded-sm pl-1 pr-[5px] align-middle leading-none text-fg-soft transition-[background-color,box-shadow]",
        MONO,
        small ? "top-[-1px] h-3.5 text-[10.5px]" : "top-px h-[17px] text-[11px]",
        hover ? "bg-white/6 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.12)]" : "bg-fill-soft ring-inset-soft",
      )}
    >
      <span aria-hidden className="-translate-y-[0.75px] text-faint [&_svg]:size-[11px]">
        {icon}
      </span>
      <span>{seg.label}</span>
      {hover && tip && seg.detail && (
        <span className="pointer-events-none absolute inset-x-0 bottom-full z-30 mb-1.5 flex justify-center">
          <span className="flex h-6 animate-[ui-commit-trail-tip_0.14s_var(--ease-out-quint)_both] items-center gap-[5px] whitespace-nowrap rounded-[7px] bg-[#3a3a3e] px-[7px] shadow-[0_2px_8px_0_rgb(0_0_0/0.16)]">
            <span aria-hidden className="text-white/60 [&_svg]:size-3">
              {icon}
            </span>
            <span className="text-[11px] font-medium text-white">{seg.label}</span>
            <span className="font-sans text-[11px] text-fg-soft">{seg.detail}</span>
          </span>
        </span>
      )}
    </span>
  );
}

function Message({ segments, small }: { segments: CommitSegment[]; small?: boolean }) {
  return (
    <bdi>
      {segments.map((s, i) =>
        typeof s === "string" ? (
          <Fragment key={i}>{`${i > 0 ? " " : ""}${s}${i < segments.length - 1 ? " " : ""}`}</Fragment>
        ) : (
          <Chip key={i} seg={s} small={small} />
        ),
      )}
    </bdi>
  );
}

const plain = (segments: CommitSegment[]) =>
  segments.map((s) => (typeof s === "string" ? s : s.label)).join(" ");

function Tag({ tag }: { tag: CommitTag }) {
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center rounded-sm px-[7px] text-[11px] font-medium", tagTones[tag.tone ?? "neutral"])}>
      <bdi>{tag.label}</bdi>
    </span>
  );
}

function CheckNode({ delayed }: { delayed?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" className="ml-px size-4">
      <circle cx="8" cy="8" r="8" fill={RAIL} fillOpacity="0.2" />
      <path
        d="M5 8l2 2 4-4"
        stroke={RAIL}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={cn("[stroke-dasharray:1]", delayed && "animate-[ui-draw_0.36s_var(--ease-out-quint)_0.12s_both]")}
      />
    </svg>
  );
}

function PendingNode() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" className="ml-px size-4">
      <circle cx="8" cy="8" r="7.25" stroke="white" strokeOpacity="0.14" strokeWidth="1.5" />
      <circle
        cx="8"
        cy="8"
        r="7.25"
        stroke={RAIL}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="11 35"
        className="origin-center animate-[spin_0.9s_linear_infinite] [transform-box:fill-box]"
      />
    </svg>
  );
}

const MARK: [number, number][] = [[3, 0], [0, 3], [3, 3], [7, 3], [0, 7], [3, 7], [7, 7]];

function PixelMark() {
  return (
    <span aria-hidden className="relative top-[1.5px] block size-2.5">
      {MARK.map(([x, y]) => (
        <span key={`${x}-${y}`} className="absolute size-[3px] rounded-[1px] bg-[#467cdd]" style={{ left: x, top: y }} />
      ))}
    </span>
  );
}

function Details({ commit, indent, labels, onCopyHash }: { commit: Commit; indent: string; labels: CommitTrailLabels; onCopyHash?: (hash: string, commit: Commit) => void }) {
  const reduce = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = () => {
    if (!commit.hash) return;
    void navigator.clipboard?.writeText(commit.hash).catch(() => {});
    onCopyHash?.(commit.hash, commit);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1200);
  };
  return (
    <motion.div
      initial={reduce ? false : { height: 0 }}
      animate={{ height: "auto" }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ height: { duration: 0.36, ease: EASE.quint }, opacity: { duration: 0.22, ease: EASE.std } }}
      className="animate-[ui-commit-trail-fade_0.22s_ease_both,ui-commit-trail-drop_0.32s_var(--ease-out-quint)_both] overflow-hidden"
    >
      <div className={cn("pb-2.5 pt-1.5 text-[12px] leading-[15px]", indent)}>
        {(commit.author || commit.date) && (
          <div className="flex h-[15px] items-center gap-1.5 tabular-nums">
            {commit.author && (
              <span className="flex items-center">
                <span className="text-fg-soft">{commit.author}</span>
                {commit.coAuthor && (
                  <>
                    <span className="px-[3px] text-subtle">{labels.with}</span>
                    <span className="inline-flex items-center gap-[3px] pl-px text-fg-soft">
                      <PixelMark />
                      {commit.coAuthor}
                    </span>
                  </>
                )}
              </span>
            )}
            {commit.author && commit.date && <span className="text-subtle">·</span>}
            {commit.date && <span className="text-muted">{commit.date}</span>}
          </div>
        )}
        {commit.hash && (
          <div className="mt-[7px] flex h-6 items-center gap-1.5 tabular-nums">
            <code className={cn("text-fg-soft", MONO)}>{commit.hash}</code>
            <button
              type="button"
              onClick={copy}
              aria-label={copied ? labels.copied : labels.copyHash}
              className="-ml-1 -mr-0.5 grid size-6 place-items-center rounded-sm text-faint transition-colors hover:text-fg-soft"
            >
              {copied ? <Check aria-hidden className="size-[13px]" /> : <Copy aria-hidden className="size-[13px]" />}
            </button>
            {commit.files !== undefined && (
              <>
                <span className="text-subtle">·</span>
                <span className="text-muted">{labels.files(commit.files)}</span>
              </>
            )}
            {commit.additions !== undefined && <span className="ml-0.5 text-[#3ccb7f]">+{commit.additions}</span>}
            {commit.deletions !== undefined && <span className="text-[#ff6b5f]">−{commit.deletions}</span>}
          </div>
        )}
        {commit.description && <p className="m-0 mb-0.5 mt-[3px] text-fg-soft">{commit.description}</p>}
      </div>
    </motion.div>
  );
}

function Hidden({ children, branch, dim }: { children: ReactNode; branch?: boolean; dim?: boolean }) {
  return <span className={cn(branch ? "mt-px" : "mt-[3px]", "transition-opacity duration-[260ms] ease-[ease]", dim && "opacity-40", "pointer-events-none absolute size-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]")}>{children}</span>;
}

/** Git history list with merged branches on a side rail and a live "committing" row. */
export function CommitTrail({
  branch,
  commits,
  total,
  incoming,
  phase: phaseProp,
  autoPlay = false,
  startDelay = 1600,
  commitDuration = 3600,
  committingLabel,
  onBranchClick,
  onPhaseChange,
  branches,
  onBranchChange,
  menuOpen: menuOpenProp,
  defaultMenuOpen = false,
  onMenuOpenChange,
  openId: openIdProp,
  defaultOpenId = null,
  onOpenChange,
  collapsedIds: collapsedProp,
  defaultCollapsedIds,
  onCollapsedIdsChange,
  onCommitClick,
  onCopyHash,
  labels: labelsProp,
  minHeight,
  className,
}: CommitTrailProps) {
  const reduce = useReducedMotion();
  const labels: CommitTrailLabels = { ...defaultLabels, ...labelsProp };
  if (committingLabel !== undefined && labelsProp?.committing === undefined) labels.committing = committingLabel;
  const [auto, setAuto] = useState<CommitTrailPhase>("idle");
  const phase = phaseProp ?? (incoming ? auto : "idle");
  const [settled, setSettled] = useState(false);
  const [held, setHeld] = useState(false);

  const [openId, setOpenId] = useControllableState<string | null>({ value: openIdProp, defaultValue: defaultOpenId, onChange: onOpenChange });
  const [collapsed, setCollapsed] = useControllableState<string[]>({
    value: collapsedProp,
    defaultValue: defaultCollapsedIds ?? commits.filter((c) => c.collapsed).map((c) => c.id),
    onChange: onCollapsedIdsChange,
  });

  const [menuOpen, setMenuOpen] = useControllableState<boolean>({ value: menuOpenProp, defaultValue: defaultMenuOpen, onChange: onMenuOpenChange });
  const headRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const down = (e: PointerEvent) => {
      if (!headRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [menuOpen, setMenuOpen]);

  useEffect(() => {
    if (!autoPlay || !incoming || phaseProp !== undefined || held) return;
    setAuto("idle");
    const t1 = setTimeout(() => {
      setAuto("committing");
      onPhaseChange?.("committing");
    }, startDelay);
    const t2 = setTimeout(() => {
      setAuto("committed");
      onPhaseChange?.("committed");
    }, startDelay + commitDuration);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, incoming?.id, phaseProp, startDelay, commitDuration, held]);
  useEffect(() => setHeld(false), [incoming?.id]);
  const hold = () => {
    if (autoPlay && phaseProp === undefined && auto === "idle" && !held) setHeld(true);
  };

  useEffect(() => {
    if (phase === "idle") setSettled(false);
  }, [phase]);

  const count = (total ?? commits.length) + (phase === "committed" && incoming ? 1 : 0);
  const showIncoming = !!incoming && phase !== "idle";
  const pending = showIncoming && phase === "committing";
  const rows: Commit[] = [...(showIncoming ? [incoming] : []), ...commits];

  const press = (c: Commit) => {
    onCommitClick?.(c);
    setActiveId(c.id);
    if (c.branchCommits?.length) {
      setCollapsed((ids) => (ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id]));
    } else if (c.hash || c.date || c.description) {
      setOpenId((id) => (id === c.id ? null : c.id));
    }
  };

  const [activeId, setActiveId] = useState<string | null>(null);
  const dimmed = (id: string) => openId !== null && openId !== id;
  const dim = (id: string) => (dimmed(id) ? "opacity-40" : "");
  const fade = "transition-opacity duration-[260ms] ease-[ease]";
  const authorOf = (c: Commit) => (c.coAuthor ? `${c.author} ${labels.with} ${c.coAuthor}` : (c.author ?? ""));

  const renderRow = (c: Commit, index: number, last: boolean, rowIndex: number) => {
    const isIncoming = c === incoming;
    const merge = !!c.branchCommits?.length;
    const open = merge && !collapsed.includes(c.id);
    const detailsOpen = openId === c.id;
    const selected = detailsOpen || activeId === c.id;
    const hasAbove = index > 0 && !(index === 1 && pending);
    const interactive = merge || !!(c.hash || c.date || c.description);
    const rise = !isIncoming ? { animationDelay: `${rowIndex * 35}ms` } : undefined;
    const rail = "after:absolute after:left-[16.25px] after:top-6 after:bottom-0 after:w-[1.5px]";
    return (
      <motion.li
        key={c.id}
        initial={isIncoming && !reduce ? { height: 0 } : false}
        animate={{ height: "auto" }}
        exit={{ height: 0 }}
        transition={{ duration: 0.42, ease: EASE.quint }}
        onAnimationComplete={() => isIncoming && setSettled(true)}
        style={isIncoming && !settled ? { overflow: "hidden" } : undefined}
        className={cn(
          "relative",
          hasAbove && "before:absolute before:left-[16.25px] before:top-0 before:h-2 before:w-[1.5px] before:bg-[#4fb0fe]",
          last && "pb-3.5",
          !open && !(isIncoming && pending) && (last ? `${rail} after:bg-linear-to-b after:from-[#4fb0fe] after:from-40% after:to-transparent` : `${rail} after:bg-[#4fb0fe]`),
        )}
      >
        {isIncoming && pending ? (
          <div
            role="group"
            aria-label={labels.committingGroup(authorOf(c), labels.committing, plain(c.message))}
            className="relative flex h-8 animate-[ui-fade_0.52s_var(--ease-out-quint)_both] items-center gap-1 px-2 text-[13px] leading-4 text-fg"
          >
            <span className="relative z-10 w-7 shrink-0">
              <PendingNode />
            </span>
            <span className={cn("min-w-0 flex-1 whitespace-nowrap", fade, dim(c.id))}>
              <Message segments={c.message} />
            </span>
            {c.author && <Hidden dim={dimmed(c.id)}>{labels.by(authorOf(c))}</Hidden>}
            <span className="animate-[ui-shine_1.3s_linear_infinite] bg-[linear-gradient(90deg,#4fb0fe_35%,#2d6a9e_50%,#4fb0fe_65%)] bg-[length:200%_100%] bg-clip-text text-[12px] font-medium tabular-nums text-transparent">
              {labels.committing}
            </span>
            <svg aria-hidden className="pointer-events-none absolute left-2 top-6 h-6 w-7 overflow-visible" fill="none">
              <path d="M9 0V24" stroke="white" strokeOpacity="0.14" strokeWidth="1.5" />
              <path
                d="M9 0V24"
                stroke={RAIL}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeDasharray="8 16"
                className="animate-[ui-commit-trail-run_2.4s_linear_infinite]"
              />
            </svg>
          </div>
        ) : (
          <RowButton
            onClick={() => press(c)}
            aria-expanded={merge ? open : interactive ? detailsOpen : undefined}
            style={rise}
            className={cn(
              "group/row relative flex h-8 w-full animate-[ui-fade_0.52s_var(--ease-out-quint)_both] items-center gap-1 rounded-sm px-2 text-left text-[13px] leading-4 text-fg transition-[background-color] hover:bg-fill-soft",
              selected && "bg-fill-soft",
            )}
            render={(focused) => (
              <>
                <span className="relative z-10 w-7 shrink-0">
                  <CheckNode delayed={!isIncoming} />
                </span>
                <span className={cn("mr-auto min-w-0 whitespace-nowrap", fade, dim(c.id), detailsOpen ? "text-fg" : "text-fg-soft")}>
                  <Message segments={c.message} />
                  {merge && (
                    <span
                      aria-hidden
                      className={cn(
                        "relative top-px ml-[21px] inline-flex size-3 transition-opacity duration-[260ms] ease-[ease]",
                        focused || detailsOpen ? "opacity-100" : openId !== null ? "opacity-40" : "opacity-0 group-hover/row:opacity-100",
                      )}
                    >
                      <ChevronDown className={cn("size-3 text-faint transition-[rotate] duration-200 ease-out-quint", !open && "-rotate-90")} />
                    </span>
                  )}
                </span>
                {c.author && <Hidden dim={dimmed(c.id)}>{labels.by(authorOf(c))}</Hidden>}
                {merge && <Hidden dim={dimmed(c.id)}> {labels.mergedCommits(c.branchCommits!.length)}</Hidden>}
                {c.tag && (
                  <span className={cn(fade, dim(c.id))}>
                    <Tag tag={c.tag} />
                  </span>
                )}
                {c.time && (
                  <span className={cn("-ml-1 pl-3.5", fade, dim(c.id))}>
                    <span className="block min-w-[26px] text-right text-[12px] leading-[15px] tabular-nums text-subtle">{c.time}</span>
                  </span>
                )}
              </>
            )}
          />
        )}
        <AnimatePresence initial={false}>
          {detailsOpen && !merge && <Details key="d" commit={c} indent="pl-10 pr-2" labels={labels} onCopyHash={onCopyHash} />}
        </AnimatePresence>
        {merge && (
          <div
            inert={!open || undefined}
            className={cn(
              "relative grid transition-[grid-template-rows] duration-200 ease-out-quint",
              open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute bottom-0 left-2 top-[-8px] z-10 block w-7 transition-opacity duration-[420ms] ease-out-quint",
                open ? "opacity-100" : "opacity-0",
              )}
            >
              <svg className="absolute left-0 top-0 h-3.5 w-7 overflow-visible" fill="none">
                <path d="M9 0V1C9 8 21.25 6 21.25 14" stroke={RAIL} strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span className="absolute bottom-3.5 left-[20.5px] top-3.5 w-[1.5px] bg-[#4fb0fe]" />
              <svg className="absolute bottom-0 left-0 h-3.5 w-7 overflow-visible" fill="none">
                <path d="M21.25 0C21.25 8 9 6 9 14" stroke={RAIL} strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
            <div className="min-h-0 overflow-hidden">
              <ol className={cn("relative m-0 list-none pb-3.5 pt-0.5", !open && "invisible")}>
                {c.branchCommits!.map((b) => {
                  const bOpen = openId === b.id;
                  const bSelected = bOpen || activeId === b.id;
                  const bInteractive = !!(b.hash || b.date || b.description);
                  return (
                    <li
                      key={b.id}
                      className={cn(
                        "transition-[opacity,translate] [transition-duration:260ms,360ms] [transition-timing-function:ease,cubic-bezier(0.22,1,0.36,1)]",
                        open ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0",
                      )}
                    >
                      <RowButton
                        onClick={() => press(b)}
                        aria-expanded={bInteractive ? bOpen : undefined}
                        className={cn(
                          "group/row relative flex h-6 w-full items-center rounded-sm pl-[26.5px] pr-2 text-left text-[12px] leading-[15px] text-muted transition-[background-color] hover:bg-fill-soft",
                          bSelected && "bg-fill-soft",
                        )}
                        render={() => (
                          <>
                            <span aria-hidden className="absolute left-[26.5px] top-1/2 size-[5px] -translate-y-1/2 rounded-[50%] bg-[#4fb0fe]" />
                            <span className={cn("ml-[19.5px] mr-auto min-w-0 whitespace-nowrap", fade, dim(b.id), bOpen ? "text-fg" : "")}>
                              <Message segments={b.message} small />
                            </span>
                            {b.author && (
                              <Hidden branch dim={dimmed(b.id)}>
                                {labels.by(authorOf(b))}
                              </Hidden>
                            )}
                            {b.time && <span className={cn("text-[11px] leading-[14px] tabular-nums text-subtle", fade, dim(b.id))}>{b.time}</span>}
                          </>
                        )}
                      />
                      <AnimatePresence initial={false}>
                        {bOpen && <Details key="d" commit={b} indent="pl-[46px] pr-2" labels={labels} onCopyHash={onCopyHash} />}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </motion.li>
    );
  };

  let mainIndex = -1;
  const card = (
    <section
      aria-label={labels.region?.(branch)}
      onPointerDownCapture={hold}
      onKeyDownCapture={(e) => (e.key === "Enter" || e.key === " ") && hold()}
      className={cn("w-[27.5rem] max-w-full rounded-xl bg-surface px-4 pb-2.5 pt-3 ring-card", className)}
    >
      <style href="ui-commit-trail-run" precedence="default">
        {
          "@keyframes ui-commit-trail-run{from{stroke-dashoffset:24}to{stroke-dashoffset:0}}@keyframes ui-commit-trail-menu{from{opacity:0;scale:0.96;translate:0 -4px}}@keyframes ui-commit-trail-tip{from{opacity:0;translate:0 2px}}@keyframes ui-commit-trail-fade{from{opacity:0}}@keyframes ui-commit-trail-drop{from{translate:0 -4px}}"
        }
      </style>
      <header className="flex h-5 items-center justify-between">
        <div ref={headRef} className="relative">
          <button
            type="button"
            onClick={() => {
              onBranchClick?.();
              if (branches?.length) setMenuOpen((o) => !o);
            }}
            aria-label={labels.switchBranch(branch)}
            aria-haspopup={branches?.length ? "menu" : undefined}
            aria-expanded={branches?.length ? menuOpen : undefined}
            className="group/branch inline-flex h-5 items-center gap-1 text-[13px] font-medium leading-4 text-white"
          >
            <span>{branch}</span>
            <span
              aria-hidden
              className={cn("inline-flex size-3 text-faint transition-[rotate] duration-200 ease-out-quint group-hover/branch:text-fg-soft", menuOpen && "rotate-180 text-fg-soft")}
            >
              <ChevronDown className="size-3" />
            </span>
          </button>
          {menuOpen && branches?.length ? (
            <div
              role="menu"
              aria-label={labels.switchBranchMenu}
              className="absolute left-0 top-full z-40 mt-1 w-[180px] origin-top-left animate-[ui-commit-trail-menu_0.18s_var(--ease-out-quint)_both] rounded-xl bg-surface p-1 shadow-[0_0_0_0.5px_rgb(255_255_255/0.1),0_8px_24px_0_rgb(0_0_0/0.5)]"
            >
              {branches.map((b) => (
                <button
                  key={b}
                  type="button"
                  role="menuitemradio"
                  aria-checked={b === branch}
                  onClick={() => {
                    onBranchChange?.(b);
                    setMenuOpen(false);
                  }}
                  className="flex h-[30px] w-full items-center justify-between rounded-lg px-2 text-left text-[13px] leading-4 text-fg transition-colors hover:bg-fill-soft"
                >
                  <span>{b}</span>
                  {b === branch && <Check aria-hidden className="size-3.5 text-[#4fb0fe]" strokeWidth={2.2} />}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <span className="text-[12px] leading-[15px] text-muted tabular-nums" aria-live="polite">
          {labels.commits(count)}
        </span>
      </header>
      <ol className="-mx-2 mb-0 mt-2 list-none p-0">
        <AnimatePresence initial={false}>
          {rows.map((c, i) => {
            if (c !== incoming) mainIndex += 1;
            return renderRow(c, i, i === rows.length - 1, c === incoming ? 0 : mainIndex);
          })}
        </AnimatePresence>
      </ol>
      <div role="status" className="pointer-events-none absolute size-px overflow-hidden">
        {phase === "committed" && incoming ? labels.committed(plain(incoming.message)) : ""}
      </div>
    </section>
  );
  return minHeight === undefined ? card : <div style={{ minHeight }} className="w-[27.5rem] max-w-full">{card}</div>;
}
