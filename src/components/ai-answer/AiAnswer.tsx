import { Fragment, useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type AiAnswerStatus = "reading" | "writing" | "done";

export interface AnswerSource {
  /** Stable id, referenced by citations. */
  id: string;
  /** Where it comes from ("Notion"). */
  name: string;
  /** Mark of the source. */
  icon?: ReactNode;
  /** Document title. */
  title: string;
  /** Link target. */
  href?: string;
  /** Short excerpt shown in the citation popover. */
  snippet?: string;
}

/** Inline citation chip. */
export interface AnswerCitation {
  /** Chip text ("Notion +1"). */
  cite: string;
  /** Sources behind the chip. */
  sourceIds?: string[];
}

/** Text (supports `**bold**`) or a citation chip. */
export type AnswerInline = string | AnswerCitation;

export type AnswerBlock = { type: "paragraph"; content: AnswerInline[] } | { type: "list"; items: AnswerInline[][] };

/** Every piece of UI text, so the card can be translated. */
export interface AiAnswerLabels {
  /** Accessible name of the source cards list. */
  sources: string;
  /** Caption of the "+N" source card. */
  more: string;
  /** Status line while reading; `count` is the (styled) number of sources. */
  reading: (count: ReactNode) => ReactNode;
  /** Status line while writing. */
  writing: string;
  /** Status line once done. */
  answer: string;
  /** Heading of the follow-up suggestions. */
  related: string;
  /** Stop button while streaming. */
  stop: string;
  /** Accessible name of the copy button. */
  copyAnswer: string;
  /** Accessible name of the copy button right after copying. */
  copied: string;
  /** Accessible name of the regenerate button. */
  regenerate: string;
  /** Accessible name of the thumbs-up button. */
  goodAnswer: string;
  /** Accessible name of the thumbs-down button. */
  badAnswer: string;
  /** Footer note shown after the answer was stopped. */
  stopped: string;
  /** Accessible name of a citation chip; `titles` are the titles of its sources. */
  citation: (titles: string) => string;
  /** Reasons offered after a thumbs-down. */
  feedbackReasons: string[];
}

export interface AiAnswerProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onCopy"> {
  /** The question being answered. */
  question: string;
  /** Sources consulted, in citation order. */
  sources: AnswerSource[];
  /** Source cards shown before the "+N more" card. */
  maxSources?: number;
  /** The answer. */
  blocks: AnswerBlock[];
  /** Follow-up suggestions shown when done. */
  related?: string[];
  /** Controlled phase. Ignored while `autoPlay` runs. */
  status?: AiAnswerStatus;
  /** Plays reading → writing → done on mount, streaming the answer word by word. */
  autoPlay?: boolean;
  /** Milliseconds spent "reading" during auto-play. */
  readingMs?: number;
  /** Streaming speed during auto-play. */
  wordsPerSecond?: number;
  /** Footer note once done ("Answered in 3.4s"). */
  footnote?: string;
  /** Stop button while streaming. */
  onStop?: () => void;
  /** Called with the plain-text answer after the built-in copy to the clipboard (it runs in addition, never instead). */
  onCopy?: (text: string) => void;
  /** Regenerate action. */
  onRegenerate?: () => void;
  /** Thumbs up / down; `null` when the vote is cleared. Also the change callback of `vote`. */
  onFeedback?: (value: "up" | "down" | null) => void;
  /** Current vote (controlled); `null` for no vote. */
  vote?: "up" | "down" | null;
  /** Initial vote when uncontrolled. */
  defaultVote?: "up" | "down" | null;
  /** Override any UI text. */
  labels?: Partial<AiAnswerLabels>;
  /** A citation chip was activated. */
  onCitationClick?: (citation: AnswerCitation) => void;
  /** A source card was activated (cards with `href` are links instead). */
  onSourceClick?: (source: AnswerSource) => void;
  /** The "+N more" card was activated. */
  onShowAllSources?: () => void;
  /** A related question was chosen. */
  onRelatedSelect?: (question: string) => void;
  /** A reason was picked after a thumbs-down (`labels.feedbackReasons`). */
  onFeedbackReason?: (reason: string) => void;
}

type Token = { kind: "text"; text: string; bold: boolean } | { kind: "cite"; citation: AnswerCitation };

/** Splits inline content into streamable tokens (words with their trailing space, and chips). */
function tokenize(content: AnswerInline[]): Token[] {
  const out: Token[] = [];
  for (const part of content) {
    if (typeof part !== "string") {
      out.push({ kind: "cite", citation: part });
      continue;
    }
    for (const [chunk] of part.matchAll(/\*\*[^*]+\*\*\s*|[^\s*]+\s*|\*+\s*/g)) {
      const b = /^\*\*([^*]+)\*\*(\s*)$/.exec(chunk);
      out.push(b ? { kind: "text", text: b[1]! + b[2]!, bold: true } : { kind: "text", text: chunk, bold: false });
    }
  }
  return out;
}

const plain = (blocks: AnswerBlock[]) =>
  blocks
    .map((b) => {
      const line = (c: AnswerInline[]) =>
        c
          .map((p) => (typeof p === "string" ? p.replace(/\*\*/g, "") : ""))
          .join("")
          .replace(/\s+([.,])/g, "$1")
          .trim();
      return b.type === "paragraph" ? line(b.content) : b.items.map((i) => `• ${line(i)}`).join("\n");
    })
    .join("\n\n");

const defaultLabels: AiAnswerLabels = {
  sources: "Sources",
  more: "more",
  reading: (count) => <>Reading {count} sources</>,
  writing: "Writing",
  answer: "Answer",
  related: "Related",
  stop: "Stop",
  copyAnswer: "Copy answer",
  copied: "Copied",
  regenerate: "Regenerate",
  goodAnswer: "Good answer",
  badAnswer: "Bad answer",
  stopped: "Stopped",
  citation: (titles) => `Source: ${titles}`,
  feedbackReasons: ["Not accurate", "Wrong source", "Too long", "Out of date"],
};

const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r}C${x + r * 0.12} ${y - r * 0.3} ${x + r * 0.3} ${y - r * 0.12} ${x + r} ${y}C${x + r * 0.3} ${y + r * 0.12} ${x + r * 0.12} ${y + r * 0.3} ${x} ${y + r}C${x - r * 0.12} ${y + r * 0.3} ${x - r * 0.3} ${y + r * 0.12} ${x - r} ${y}C${x - r * 0.3} ${y - r * 0.12} ${x - r * 0.12} ${y - r * 0.3} ${x} ${y - r}Z`;

const keyframes =
  "@keyframes ui-answer-chip{from{opacity:0;transform:scale(0.8)}}" +
  "@keyframes ui-answer-breathe{50%{transform:scale(0.86)}}" +
  "@keyframes ui-answer-twinkle{50%{opacity:0.32;transform:scale(0.6) rotate(45deg)}}";

const glyph = "size-4 shrink-0";
const CopyGlyph = () => (
  <svg viewBox="0 0 16 16" className={glyph} fill="currentColor" aria-hidden>
    <path d="M5 2.5A1.5 1.5 0 0 1 6.5 1h6A1.5 1.5 0 0 1 14 2.5v6a1.5 1.5 0 0 1-1.5 1.5H12V5.5A2.5 2.5 0 0 0 9.5 3H5zM2 6.5A1.5 1.5 0 0 1 3.5 5h6A1.5 1.5 0 0 1 11 6.5v6A1.5 1.5 0 0 1 9.5 14h-6A1.5 1.5 0 0 1 2 12.5z" />
  </svg>
);
const RegenerateGlyph = () => (
  <svg viewBox="0 0 16 16" className={glyph} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M13.2 8A5.2 5.2 0 1 1 11.6 4.3M13.2 2.4v3h-3" />
  </svg>
);
const ThumbGlyph = ({ down }: { down?: boolean }) => (
  <svg viewBox="0 0 16 16" className={cn(glyph, down && "rotate-180")} fill="currentColor" aria-hidden>
    <path d="M1.5 7.2h2.6v6.6H1.5zM5.2 7.3 8 2.2c.2-.4.6-.6 1-.5 1 .2 1.5 1.1 1.3 2.1L9.9 6.5h3.1c1.1 0 1.9 1 1.7 2.1l-.7 3.7c-.2.9-.9 1.5-1.8 1.5H5.2z" />
  </svg>
);

const iconButton =
  "flex size-7 items-center justify-center rounded-md text-white/50 transition-[color,background-color] " +
  "hover:bg-fill-soft hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 aria-pressed:text-fg";

const chipCls =
  "relative -top-px -my-0.5 ml-[2.5px] mr-[1.5px] inline-flex h-[18px] items-center gap-[3px] rounded-[5px] bg-fill px-1.5 align-middle text-[11px] font-medium text-fg-soft ring-inset-soft transition-colors duration-[160ms] hover:bg-white/13 hover:text-fg data-[active=true]:bg-white/13 data-[active=true]:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30";
const sourceCard =
  "flex h-[77px] w-full min-w-0 flex-col rounded-[8px] bg-surface px-2.5 pb-2.5 pt-[9px] text-left ring-card transition-[background-color,box-shadow] [transition-duration:160ms,200ms] data-[active=true]:bg-raised data-[active=true]:ring-card-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/30";

/** Sourced answer card: reads sources, streams the answer with inline citations, then offers follow-ups. */
export function AiAnswer({
  question,
  sources,
  maxSources = 3,
  blocks,
  related = [],
  status: statusProp = "done",
  autoPlay = false,
  readingMs = 1060,
  wordsPerSecond = 38,
  footnote,
  onStop,
  onCopy,
  onRegenerate,
  onFeedback,
  onFeedbackReason,
  onCitationClick,
  onSourceClick,
  onShowAllSources,
  onRelatedSelect,
  vote: voteProp,
  defaultVote = null,
  labels: labelOverrides,
  className,
  style,
  ...rest
}: AiAnswerProps) {
  const id = useId();
  const t = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const tokenBlocks = useMemo(() => blocks.map((b) => (b.type === "paragraph" ? [tokenize(b.content)] : b.items.map(tokenize))), [blocks]);
  const total = useMemo(() => tokenBlocks.reduce((n, b) => n + b.reduce((m, t) => m + t.length, 0), 0), [tokenBlocks]);

  // Animation phases stay internal; `autoPlay` / `status` only choose where they start.
  const startPhase: AiAnswerStatus = autoPlay ? "reading" : statusProp;
  const startRevealed = autoPlay ? 0 : total;
  const [phase, setPhase] = useState<AiAnswerStatus>(startPhase);
  const [revealed, setRevealed] = useState(startRevealed);
  const [stopped, setStopped] = useState(false);
  const [vote, setVote] = useControllableState<"up" | "down" | null>({
    value: voteProp,
    defaultValue: defaultVote,
    onChange: onFeedback,
  });
  const [reason, setReason] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inner = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const [height, setHeight] = useState<number>();
  const [active, setActive] = useState<string[]>([]);
  const [pop, setPop] = useState<{
    cite: AnswerCitation;
    x: number;
    y: number;
    above: boolean;
  } | null>(null);

  useEffect(() => {
    if (!autoPlay) {
      setPhase(statusProp);
      setRevealed(total);
      return;
    }
    setPhase("reading");
    setRevealed(0);
    setStopped(false);
    const t = setTimeout(() => setPhase("writing"), readingMs);
    return () => clearTimeout(t);
  }, [autoPlay, statusProp, readingMs, total]);

  const target = useRef(0);
  target.current = total;
  useEffect(() => {
    if (!autoPlay || phase !== "writing" || stopped) return;
    const t0 = performance.now();
    const base = revealedRef.current;
    const tick = setInterval(() => {
      const n = Math.min(target.current, base + Math.floor(((performance.now() - t0) * wordsPerSecond) / 1000));
      setRevealed((r) => Math.max(r, n));
    }, 16);
    return () => clearInterval(tick);
  }, [autoPlay, phase, wordsPerSecond, stopped]);

  const revealedRef = useRef(revealed);
  revealedRef.current = revealed;
  useEffect(() => {
    if (!autoPlay || phase !== "writing" || stopped || revealed < total) return;
    const t = setTimeout(() => setPhase("done"), 0);
    return () => clearTimeout(t);
  }, [autoPlay, phase, revealed, total, stopped]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  useEffect(() => {
    const el = inner.current;
    if (!autoPlay || reduced || !el || typeof ResizeObserver === "undefined") {
      setHeight(undefined);
      return;
    }
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [autoPlay, reduced]);

  const streaming = autoPlay && phase === "writing";
  const busy = phase !== "done";
  const shown = sources.slice(0, maxSources);
  const more = sources.length - shown.length;
  const animate = autoPlay && !reduced;

  const stop = () => {
    setStopped(true);
    setPhase("done");
    onStop?.();
  };
  const copy = () => {
    const text = plain(blocks);
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    onCopy?.(text);
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1400);
  };
  const openPop = (cite: AnswerCitation, el: HTMLElement) => {
    setActive(cite.sourceIds ?? []);
    const host = root.current;
    if (!host || !cite.sourceIds?.length) return;
    const r = host.getBoundingClientRect(),
      b = el.getBoundingClientRect();
    const w = Math.min(300, r.width - 16);
    const x = Math.max(8, Math.min(b.left - r.left + b.width / 2 - w / 2, r.width - w - 8));
    setPop({ cite, x, y: b.bottom - r.top + 6, above: false });
  };
  const closePop = () => {
    setActive([]);
    setPop(null);
  };
  const feedback = (v: "up" | "down") => {
    setReason(null);
    setVote(vote === v ? null : v);
  };

  const cursor = <span aria-hidden className="relative -top-px ml-1 inline-block size-1.5 animate-[ui-pulse_1s_ease-in-out_infinite] rounded-[1.5px] bg-[#4fb0fe] align-middle light:bg-[#3c86e9]" />;

  let index = 0;
  const renderTokens = (tokens: Token[]) =>
    tokens.map((tok, i) => {
      const at = index++;
      if (at >= revealed) return null;
      const enter = streaming && !reduced;
      const last = streaming && at === revealed - 1;
      if (tok.kind === "cite") {
        const m = /^(.*?)\s*(\+\d+)$/.exec(tok.citation.cite);
        const titles = (tok.citation.sourceIds ?? []).map((sid) => sources.find((s) => s.id === sid)?.title).filter(Boolean);
        return (
          <Fragment key={i}>
            <span className={enter ? "animate-[ui-in_0.42s_var(--ease-out-quint)_both] [--in-blur:3px] [--in-y:0px]" : undefined}>
              <button
                type="button"
                aria-label={titles.length ? `${tok.citation.cite}, ${t.citation(titles.join(", "))}` : undefined}
                onClick={() => {
                  closePop();
                  onCitationClick?.(tok.citation);
                }}
                onPointerEnter={(e) => openPop(tok.citation, e.currentTarget)}
                onPointerLeave={closePop}
                onFocus={(e) => openPop(tok.citation, e.currentTarget)}
                onBlur={closePop}
                data-active={(tok.citation.sourceIds ?? []).some((sid) => active.includes(sid))}
                className={cn(chipCls, enter && "animate-[ui-answer-chip_0.38s_var(--ease-out-quint)_both]")}
              >
                {m ? (
                  <>
                    <span>{m[1]}</span>{" "}
                    <span className="opacity-80">{m[2]}</span>
                  </>
                ) : (
                  <span>{tok.citation.cite}</span>
                )}
              </button>
            </span>
            {last && cursor}
          </Fragment>
        );
      }
      const cls = cn(tok.bold ? "font-medium text-white" : "text-fg", enter && "animate-[ui-in_0.42s_var(--ease-out-quint)_both] [--in-blur:3px] [--in-y:0px]");
      return (
        <Fragment key={i}>
          <span className={cls}>{tok.text}</span>
          {last && cursor}
        </Fragment>
      );
    });

  const reasons = t.feedbackReasons;
  const cut = footnote ? footnote.lastIndexOf(" ") : -1;
  const footnoteHead = footnote && cut > 0 ? footnote.slice(0, cut + 1) : footnote;
  const footnoteTail = footnote && cut > 0 ? footnote.slice(cut + 1) : "";

  return (
    <article
      {...rest}
      ref={root}
      aria-labelledby={`${id}-q`}
      aria-busy={busy}
      style={height !== undefined ? { ...style, height } : style}
      className={cn("relative w-[40rem] max-w-full overflow-hidden rounded-[10px] bg-surface ring-card", height !== undefined && "transition-[height] duration-[360ms] ease-out-quint", className)}
    >
      <style href="ui-ai-answer-sparkle" precedence="default">
        {keyframes}
      </style>
      <div ref={inner}>
        <div className="p-5">
          <h3 id={`${id}-q`} className="text-[15px] font-medium leading-6 text-white">
            {question}
          </h3>

          <ul role="list" className="mt-3.5 flex min-h-[77px] gap-2" aria-label={t.sources}>
            {shown.map((s, i) => {
              const inner = (
                <>
                  <span className="flex h-3.5 items-center gap-1.5 text-[12px] text-fg-soft">
                    {s.icon && (
                      <span className="flex size-3.5 items-center justify-center overflow-hidden rounded-[4px] ring-[0.5px] ring-white/14 [&_svg]:size-3.5" aria-hidden>
                        {s.icon}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    <span className="text-[10px] font-medium tracking-[0.5px] tabular-nums text-white/50 light:text-black/60">{i + 1}</span>
                  </span>
                  <span className="mt-[5px] line-clamp-2 text-[13px] font-medium leading-5 text-white">{s.title}</span>
                </>
              );
              const enter = animate ? cn("animate-[ui-in_0.46s_var(--ease-out-quint)_both] [--in-scale:0.97] [--in-y:4px]") : "";
              const delay = animate ? { animationDelay: `${120 + i * 90}ms` } : undefined;
              return (
                <li key={s.id} role="listitem" className="flex min-w-0 flex-1">
                  <a
                    href={s.href ?? "#"}
                    {...(s.href ? { target: "_blank", rel: "noreferrer" } : {})}
                    onClick={(e) => {
                      if (!s.href) e.preventDefault();
                      onSourceClick?.(s);
                    }}
                    data-active={active.includes(s.id)}
                    onPointerEnter={() => setActive([s.id])}
                    onPointerLeave={() => setActive([])}
                    className={cn(sourceCard, enter)}
                    style={delay}
                  >
                    {inner}
                  </a>
                </li>
              );
            })}
            {more > 0 && (
              <li role="listitem" className="flex shrink-0">
                {(() => {
                  const cls = cn(sourceCard, "w-[52px] justify-between p-2.5", animate && "animate-[ui-in_0.46s_var(--ease-out-quint)_both] [--in-scale:0.97] [--in-y:4px]");
                  const style = animate ? { animationDelay: `${120 + shown.length * 90}ms` } : undefined;
                  const inside = (
                    <>
                      <span className="text-[13px] font-medium leading-4 tabular-nums text-white">+{more}</span>
                      <span className="text-[12px] leading-[15px] text-fg-soft">{t.more}</span>
                    </>
                  );
                  return onShowAllSources ? (
                    <button type="button" onClick={onShowAllSources} className={cls} style={style}>
                      {inside}
                    </button>
                  ) : (
                    <div className={cls} style={style}>
                      {inside}
                    </div>
                  );
                })()}
              </li>
            )}
          </ul>

          <p className="mt-4 flex h-4 items-center gap-1.5 text-[12px] text-fg-soft" aria-live="polite">
            <svg viewBox="0 0 16 16" className="size-4 shrink-0 fill-[#4fb0fe] light:fill-[#3c86e9]" aria-hidden>
              <path d={star(6.5, 7.25, 4.1)} className={cn("[transform-box:fill-box] origin-center", busy && "animate-[ui-answer-breathe_1.4s_ease-in-out_infinite]")} />
              <path d={star(12.25, 12.25, 2.25)} className={cn("[transform-box:fill-box] origin-center", busy && "animate-[ui-answer-twinkle_1.4s_ease-in-out_infinite]")} />
            </svg>
            <span key={phase} className={animate ? "animate-[ui-in_0.32s_var(--ease-out-quint)_both] [--in-y:3px]" : undefined}>
              {phase === "reading" ? t.reading(sources.length) : phase === "writing" ? t.writing : t.answer}
            </span>
          </p>

          {phase !== "reading" && (
            <div className="mt-1.5 space-y-2 text-[13px] leading-5 text-fg" aria-live={streaming ? "off" : undefined}>
              {blocks.map((b, bi) => {
                const groups = tokenBlocks[bi]!;
                const first = index;
                const lead = bi === 0 && streaming && revealed === 0;
                if (b.type === "paragraph") {
                  const nodes = renderTokens(groups[0]!);
                  if (first >= revealed && !lead) return null;
                  return <p key={bi}>{lead ? cursor : nodes}</p>;
                }
                if (first >= revealed && !lead) {
                  groups.forEach((g) => (index += g.length));
                  return null;
                }
                return (
                  <ul key={bi} className="space-y-1">
                    {groups.map((g, gi) => {
                      const start = index;
                      const nodes = renderTokens(g);
                      if (start >= revealed) return null;
                      return (
                        <li key={gi} className="relative pl-5 before:absolute before:left-[3.5px] before:top-[8px] before:size-[3px] before:rounded-full before:bg-white/30">
                          {nodes}
                        </li>
                      );
                    })}
                  </ul>
                );
              })}
            </div>
          )}

          {phase === "done" && vote === "down" && reasons.length > 0 && (
            <div className={cn("mt-3 flex flex-wrap gap-2", animate && "animate-[ui-in_0.3s_var(--ease-out-quint)_both] [--in-y:3px]")}>
              {reasons.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={reason === r}
                  onClick={() => {
                    setReason(r);
                    onFeedbackReason?.(r);
                  }}
                  className="h-7 rounded-lg bg-fill-soft px-3 text-[13px] text-fg-soft ring-card-soft transition-colors hover:bg-fill hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 aria-pressed:bg-fill aria-pressed:text-fg"
                >
                  {r}
                </button>
              ))}
            </div>
          )}

          {phase === "done" && !stopped && related.length > 0 && (
            <div className={cn("-mb-1 mt-4", animate && "animate-[ui-in_0.4s_var(--ease-out-quint)_both] [--in-y:0px]")}>
              <p className="mb-1 text-[10px] font-medium uppercase leading-4 tracking-[0.5px] text-muted">{t.related}</p>
              <ul>
                {related.map((r) => (
                  <li key={r}>
                    <button
                      type="button"
                      onClick={() => onRelatedSelect?.(r)}
                      className="group flex h-[33px] w-full items-center justify-between border-t border-white/8 text-left text-[13px] text-fg transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
                    >
                      <span>{r}</span>
                      <ChevronRight className="size-4 text-white/28 transition-[transform,color] group-hover:translate-x-0.5 group-hover:text-fg" strokeWidth={1.5} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <footer className="flex h-11 items-center border-t border-white/8 px-2">
          {busy ? (
            <button
              type="button"
              onClick={stop}
              className={cn(
                "inline-flex h-7 items-center gap-2 rounded-[6px] bg-surface px-2.5 text-[13px] font-medium text-white ring-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30",
                animate && "animate-[ui-in_0.26s_var(--ease-out-quint)_both] [--in-y:3px]",
              )}
            >
              <span aria-hidden className="size-2 rounded-[2px] bg-white/90" />
              {t.stop}
            </button>
          ) : (
            <div className={cn("flex w-full items-center gap-0.5", animate && "animate-[ui-in_0.26s_var(--ease-out-quint)_both] [--in-y:0px]")}>
              <button type="button" onClick={copy} aria-label={copied ? t.copied : t.copyAnswer} className={iconButton}>
                {copied ? <Check className="size-4" strokeWidth={1.75} /> : <CopyGlyph />}
              </button>
              {onRegenerate && (
                <button type="button" onClick={onRegenerate} aria-label={t.regenerate} className={iconButton}>
                  <RegenerateGlyph />
                </button>
              )}
              <button type="button" onClick={() => feedback("up")} aria-label={t.goodAnswer} aria-pressed={vote === "up"} className={iconButton}>
                <ThumbGlyph />
              </button>
              <button type="button" onClick={() => feedback("down")} aria-label={t.badAnswer} aria-pressed={vote === "down"} className={iconButton}>
                <ThumbGlyph down />
              </button>
              {stopped ? (
                <span className="ml-auto pr-[3.5px] text-[12px] text-muted">{t.stopped}</span>
              ) : (
                footnote && (
                  <span className="ml-auto pr-[3.5px] text-[12px] text-muted">
                    {footnoteHead}
                    {footnoteTail && <span>{footnoteTail}</span>}
                  </span>
                )
              )}
            </div>
          )}
        </footer>
      </div>
      {pop && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 flex w-[300px] max-w-[calc(100%-16px)] animate-[ui-in_0.2s_var(--ease-out-quint)_both] flex-col gap-2.5 rounded-[10px] bg-surface p-3 ring-card-strong [--in-scale:0.98] [--in-y:-4px]"
          style={{ left: pop.x, top: pop.y }}
        >
          {(pop.cite.sourceIds ?? []).map((sid) => {
            const src = sources.find((x) => x.id === sid);
            if (!src) return null;
            return (
              <div key={sid} className="min-w-0">
                <div className="flex h-3.5 items-center gap-1.5 text-[12px] text-fg-soft">
                  {src.icon && (
                    <span className="flex size-3.5 items-center justify-center overflow-hidden rounded-[4px] ring-[0.5px] ring-white/14 [&_svg]:size-3.5" aria-hidden>
                      {src.icon}
                    </span>
                  )}
                  {src.name}
                </div>
                <div className="mt-1.5 text-[13px] font-medium leading-5 text-white">{src.title}</div>
                {src.snippet && <div className="mt-0.5 text-[12px] leading-[18px] text-fg-soft">{src.snippet}</div>}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
