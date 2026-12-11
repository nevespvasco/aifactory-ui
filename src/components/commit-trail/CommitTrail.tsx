import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, GitBranch } from "lucide-react";
import { cn } from "@/lib/cn";

/** A piece of a commit message: plain text, or an inline file / branch chip. */
export type CommitSegment = string | { kind: "file" | "branch"; label: string; icon?: ReactNode };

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
  /** Commits of the merged branch, drawn on a side rail below this commit. */
  branchCommits?: Commit[];
}

export type CommitTrailPhase = "idle" | "committing" | "committed";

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
  /** Plays idle → committing → committed once on mount. */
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
  className?: string;
}

const RAIL = "#5aadef";
const tagTones: Record<CommitTagTone, string> = {
  pink: "bg-[#3a2233] text-[#e87bb3]",
  orange: "bg-[#3a2b24] text-[#f3a867]",
  blue: "bg-info-bg text-info",
  green: "bg-success-bg text-success",
  neutral: "bg-raised text-fg-soft",
};

function NoteIcon() {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7.5 10.5H3.5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v4z" />
      <path d="M7.5 10.5v-2a1 1 0 0 1 1-1h2M4 4.5h4M4 6.5h2" />
    </svg>
  );
}

function Message({ segments }: { segments: CommitSegment[] }) {
  return (
    <span className="flex min-w-0 items-center gap-[0.3125rem] truncate">
      {segments.map((s, i) =>
        typeof s === "string" ? (
          <span key={i} className="truncate">{s}</span>
        ) : (
          <span
            key={i}
            className="inline-flex h-[1.0625rem] shrink-0 items-center gap-[0.1875rem] rounded-[0.3125rem] border border-line bg-[#29292b] px-[0.25rem] font-mono text-[0.6875rem] leading-none text-[#a6a6aa]"
          >
            <span aria-hidden className="text-subtle [&_svg]:size-[0.6875rem]">
              {s.icon ?? (s.kind === "file" ? <NoteIcon /> : <GitBranch strokeWidth={1.75} />)}
            </span>
            {s.label}
          </span>
        ),
      )}
    </span>
  );
}

function Tag({ tag }: { tag: CommitTag }) {
  return (
    <span className={cn("inline-flex h-5 items-center rounded-sm px-[0.4375rem] text-[0.6875rem] font-medium", tagTones[tag.tone ?? "neutral"])}>
      {tag.label}
    </span>
  );
}

function Node({ pending }: { pending?: boolean }) {
  return (
    <span aria-hidden className="absolute left-px top-1/2 z-10 size-4 -translate-y-1/2">
      {pending ? (
        <span className="block size-4 rounded-full border-2 border-[#2e4152] bg-surface">
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#5aadef]" />
        </span>
      ) : (
        <span className="grid size-4 place-items-center rounded-full bg-[#213649] text-[#61b0eb]">
          <Check className="size-[0.625rem] stroke-[3.5]" />
        </span>
      )}
    </span>
  );
}

/** Git history list with merged branches on a side rail and a live "committing" row. */
export function CommitTrail({
  branch,
  commits,
  total,
  incoming,
  phase: phaseProp,
  autoPlay = false,
  startDelay = 1500,
  commitDuration = 3600,
  committingLabel = "Committing",
  onBranchClick,
  onPhaseChange,
  className,
}: CommitTrailProps) {
  const reduce = useReducedMotion();
  const [auto, setAuto] = useState<CommitTrailPhase>("idle");
  const phase = phaseProp ?? (incoming ? auto : "idle");

  useEffect(() => {
    if (!autoPlay || !incoming || phaseProp !== undefined) return;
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
  }, [autoPlay, incoming?.id, phaseProp, startDelay, commitDuration]);

  const count = (total ?? commits.length) + (phase === "committed" && incoming ? 1 : 0);
  const rows: { commit: Commit; pending: boolean }[] = [
    ...(incoming && phase !== "idle" ? [{ commit: incoming, pending: phase === "committing" }] : []),
    ...commits.map((commit) => ({ commit, pending: false })),
  ];

  return (
    <section
      aria-label={`${branch} commits`}
      className={cn("w-[27.5rem] max-w-full rounded-xl border border-line bg-[#1c1c1e] px-4 pb-[0.625rem]", className)}
    >
      <header className="flex h-10 items-center justify-between pt-1">
        <button
          type="button"
          onClick={onBranchClick}
          className="-mx-1.5 inline-flex h-7 items-center gap-1.5 rounded-sm px-1.5 text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-raised"
        >
          {branch}
          <ChevronDown aria-hidden className="size-3 text-subtle" />
        </button>
        <span className="text-[0.75rem] text-muted tabular-nums" aria-live="polite">
          {count} commits
        </span>
      </header>
      <ol className="m-0 list-none p-0">
        <AnimatePresence initial={false}>
          {rows.map(({ commit, pending }, i) => {
            const last = i === rows.length - 1;
            const hasBranch = !!commit.branchCommits?.length;
            return (
              <motion.li
                key={commit.id}
                initial={reduce ? false : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ height: { duration: 0.3, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.25, delay: 0.12 } }}
                className="overflow-hidden"
              >
                <div className="relative flex h-8 items-center gap-2 pl-8" aria-busy={pending || undefined}>
                  {/* rail */}
                  {i > 0 && (
                    <span aria-hidden className="absolute left-[0.515625rem] top-0 h-1/2 w-[1.5px]" style={{ background: rows[i - 1].pending ? "#38383b" : RAIL }} />
                  )}
                  {!hasBranch && (
                    <span
                      aria-hidden
                      className="absolute left-[0.515625rem] top-1/2 h-1/2 w-[1.5px] transition-colors duration-300"
                      style={{ background: pending ? "#38383b" : RAIL }}
                    />
                  )}
                  <Node pending={pending} />
                  <span className={cn("flex min-w-0 flex-1 text-[0.8125rem] transition-colors duration-300", pending ? "text-fg" : "text-[#b9b9bd]")}>
                    <Message segments={commit.message} />
                  </span>
                  {pending ? (
                    <span className="animate-shimmer bg-[linear-gradient(90deg,#5aadef_35%,#2c5a86_50%,#5aadef_65%)] bg-[length:200%_100%] bg-clip-text text-[0.75rem] font-medium text-transparent">
                      {committingLabel}
                    </span>
                  ) : (
                    <span className={cn("flex items-center gap-3.5", commit.id === incoming?.id && "animate-fade-in")}>
                      {commit.tag && <Tag tag={commit.tag} />}
                      {commit.time && <span className="min-w-[1.625rem] text-right text-[0.75rem] text-subtle tabular-nums">{commit.time}</span>}
                    </span>
                  )}
                </div>
                {hasBranch && (
                  <ol className="relative m-0 list-none p-0 pb-[0.875rem] pt-[0.125rem]">
                    <svg aria-hidden className="pointer-events-none absolute left-0 top-0 h-full w-8 overflow-visible" fill="none">
                      <path
                        d={`M9 -8 C9 0 21 -2 21 6 V${2 + commit.branchCommits!.length * 24 + 1} c0 8 -12 6 -12 14 V${2 + commit.branchCommits!.length * 24 + 14 + 8}`}
                        stroke={RAIL}
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    {commit.branchCommits!.map((c) => (
                      <li key={c.id} className="relative flex h-6 items-center gap-2 pl-[2.375rem] text-[0.75rem] text-[#8b8b90]">
                        <span aria-hidden className="absolute left-[1.15625rem] top-1/2 size-[0.3125rem] -translate-y-1/2 rounded-full" style={{ background: RAIL }} />
                        <span className="flex min-w-0 flex-1">
                          <Message segments={c.message} />
                        </span>
                        {c.time && <span className="text-[0.6875rem] text-subtle tabular-nums">{c.time}</span>}
                      </li>
                    ))}
                  </ol>
                )}
                {last && (
                  <span aria-hidden className="relative block h-[0.875rem]">
                    <span className="absolute left-[0.515625rem] top-0 h-full w-[1.5px]" style={{ background: `linear-gradient(${RAIL}, transparent)` }} />
                  </span>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </section>
  );
}
