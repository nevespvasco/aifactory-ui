import { Fragment, useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Check, ChevronRight, Copy, RotateCw, Sparkles, Square, ThumbsDown, ThumbsUp } from "lucide-react";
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

export type AnswerBlock =
  | { type: "paragraph"; content: AnswerInline[] }
  | { type: "list"; items: AnswerInline[][] };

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
  /** Footer note replacing `footnote` after the answer was stopped. */
  stopped: string;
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
}

type Token = { kind: "text"; text: string; bold: boolean } | { kind: "cite"; citation: AnswerCitation };

/** Splits inline content into streamable tokens (words and chips). */
function tokenize(content: AnswerInline[]): Token[] {
  const out: Token[] = [];
  for (const part of content) {
    if (typeof part !== "string") {
      out.push({ kind: "cite", citation: part });
      continue;
    }
    part.split(/(\*\*[^*]+\*\*)/).forEach((chunk) => {
      if (!chunk) return;
      const bold = chunk.startsWith("**") && chunk.endsWith("**");
      const text = bold ? chunk.slice(2, -2) : chunk;
      (text.match(/\s*\S+\s*/g) ?? [text]).forEach((w) => out.push({ kind: "text", text: w, bold }));
    });
  }
  return out;
}

const plain = (blocks: AnswerBlock[]) =>
  blocks
    .map((b) => {
      const line = (c: AnswerInline[]) => c.map((p) => (typeof p === "string" ? p.replace(/\*\*/g, "") : "")).join("").replace(/\s+([.,])/g, "$1").trim();
      return b.type === "paragraph" ? line(b.content) : b.items.map((i) => `• ${line(i)}`).join("\n");
    })
    .join("\n\n");

const defaultLabels: AiAnswerLabels = {
  sources: "Sources",
  more: "more",
  reading: (count) => (
    <>
      Reading {count} sources
    </>
  ),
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
};

const iconButton =
  "flex size-7 items-center justify-center rounded-md text-[#8e8e90] transition-[color,background-color,transform] duration-150 ease-out-quint " +
  "hover:bg-raised hover:text-fg active:scale-[0.94] aria-pressed:text-fg [&_svg]:size-[0.9375rem] [&_svg]:stroke-[1.75]";

/** Sourced answer card: reads sources, streams the answer with inline citations, then offers follow-ups. */
export function AiAnswer({
  question,
  sources,
  maxSources = 3,
  blocks,
  related = [],
  status: statusProp = "done",
  autoPlay = false,
  readingMs = 1150,
  wordsPerSecond = 30,
  footnote,
  onStop,
  onCopy,
  onRegenerate,
  onFeedback,
  onCitationClick,
  onSourceClick,
  onShowAllSources,
  onRelatedSelect,
  vote: voteProp,
  defaultVote = null,
  labels: labelOverrides,
  className,
  ...rest
}: AiAnswerProps) {
  const id = useId();
  const t = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const tokenBlocks = useMemo(
    () => blocks.map((b) => (b.type === "paragraph" ? [tokenize(b.content)] : b.items.map(tokenize))),
    [blocks],
  );
  const total = useMemo(() => tokenBlocks.reduce((n, b) => n + b.reduce((m, t) => m + t.length, 0), 0), [tokenBlocks]);

  // Animation phases stay internal; `autoPlay` / `status` only choose where they start.
  const startPhase: AiAnswerStatus = autoPlay ? "reading" : statusProp;
  const startRevealed = autoPlay ? 0 : total;
  const [phase, setPhase] = useState<AiAnswerStatus>(startPhase);
  const [revealed, setRevealed] = useState(startRevealed);
  const [stopped, setStopped] = useState(false);
  const [vote, setVote] = useControllableState<"up" | "down" | null>({ value: voteProp, defaultValue: defaultVote, onChange: onFeedback });
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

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

  useEffect(() => {
    if (!autoPlay || phase !== "writing" || stopped) return;
    if (revealed >= total) {
      const t = setTimeout(() => setPhase("done"), 250);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setRevealed((r) => r + 1), 1000 / wordsPerSecond);
    return () => clearTimeout(t);
  }, [autoPlay, phase, revealed, total, wordsPerSecond, stopped]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const streaming = autoPlay && phase === "writing";
  const busy = phase !== "done";
  const shown = sources.slice(0, maxSources);
  const more = sources.length - shown.length;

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
  const feedback = (v: "up" | "down") => {
    setVote(vote === v ? null : v);
  };

  let cursor = 0;
  const renderTokens = (tokens: Token[]) =>
    tokens.map((t, i) => {
      const index = cursor++;
      if (index >= revealed) return null;
      const node =
        t.kind === "cite" ? (
          <button
            type="button"
            onClick={() => onCitationClick?.(t.citation)}
            className="mx-[0.1875rem] inline-flex h-[1.125rem] -translate-y-px items-center rounded-[0.3125rem] border border-line bg-[#232325] px-[0.375rem] align-middle text-[0.6875rem] font-normal text-[#9b9ba0] transition-colors duration-150 ease-out-quint hover:border-line-strong hover:bg-hover hover:text-fg"
          >
            {t.citation.cite}
          </button>
        ) : t.bold ? (
          <strong className="font-medium text-fg">{t.text}</strong>
        ) : (
          t.text
        );
      return streaming && !reduced ? (
        <span key={i} style={{ animation: "ai-answer-word 0.45s ease-out both" }}>
          {node}
        </span>
      ) : (
        <Fragment key={i}>{node}</Fragment>
      );
    });

  const sourceCard = "min-w-0 rounded-[0.625rem] border border-line bg-[#1c1c1e] p-[0.5625rem] pb-2 text-left transition-colors duration-150 ease-out-quint hover:border-line-strong hover:bg-[#222224]";

  return (
    <article
      {...rest}
      aria-labelledby={`${id}-q`}
      aria-busy={busy}
      className={cn("w-[40rem] max-w-full overflow-hidden rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      <style>{"@keyframes ai-answer-word{from{opacity:0;filter:blur(5px)}to{opacity:1;filter:blur(0)}}"}</style>
      <div className="px-5 pb-[0.875rem] pt-[1.3125rem]">
        <h3 id={`${id}-q`} className="text-[0.9375rem] font-medium leading-[1.375rem] text-fg">
          {question}
        </h3>

        <ul className="mt-[0.9375rem] flex min-h-[4.8125rem] gap-2" aria-label={t.sources}>
          {shown.map((s, i) => {
            const inner = (
              <>
                <span className="flex items-center gap-[0.4375rem] text-[0.75rem] leading-[1.125rem] text-[#9b9ba0]">
                  {s.icon && <span className="flex text-[0.875rem] [&_svg]:size-[0.875rem]" aria-hidden>{s.icon}</span>}
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="text-[0.65625rem] tabular-nums text-[#5f5f64]">{i + 1}</span>
                </span>
                <span className="mt-[0.125rem] line-clamp-2 text-[0.8125rem] font-medium leading-5 text-fg">{s.title}</span>
              </>
            );
            return (
              <li
                key={s.id}
                className={cn("flex min-w-0 flex-1", autoPlay && "animate-slide-up")}
                style={autoPlay ? { animationDelay: `${260 + i * 130}ms`, animationDuration: "0.4s" } : undefined}
              >
                {s.href ? (
                  <a href={s.href} target="_blank" rel="noreferrer" className={cn(sourceCard, "block w-full")}>
                    {inner}
                  </a>
                ) : (
                  <button type="button" onClick={() => onSourceClick?.(s)} className={cn(sourceCard, "w-full")}>
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
          {more > 0 && (
            <li
              className={cn("flex shrink-0", autoPlay && "animate-slide-up")}
              style={autoPlay ? { animationDelay: `${260 + shown.length * 130}ms`, animationDuration: "0.4s" } : undefined}
            >
              <button
                type="button"
                onClick={onShowAllSources}
                className={cn(sourceCard, "flex w-[3.25rem] flex-col justify-between")}
              >
                <span className="text-[0.8125rem] font-medium leading-[1.125rem] text-fg">+{more}</span>
                <span className="text-[0.75rem] leading-[1.125rem] text-[#9b9ba0]">{t.more}</span>
              </button>
            </li>
          )}
        </ul>

        <p className="mt-[0.875rem] flex h-5 items-center gap-[0.5625rem] text-[0.75rem] text-[#9b9ba0]" role="status">
          <Sparkles className={cn("size-[0.8125rem] fill-[#47b1ff] text-[#47b1ff]", busy && "animate-pulse-soft")} strokeWidth={1.5} aria-hidden />
          <span key={phase} className="animate-fade-in">
            {phase === "reading" ? (
              t.reading(<span className="text-[#c4c4c8]">{sources.length}</span>)
            ) : phase === "writing" ? (
              t.writing
            ) : (
              t.answer
            )}
          </span>
        </p>

        {phase !== "reading" && (
          <div className="mt-[0.25rem] space-y-2 text-[0.8125rem] leading-5 text-[#dcdcde]" aria-live={streaming ? "off" : undefined}>
            {blocks.map((b, bi) => {
              const groups = tokenBlocks[bi]!;
              if (b.type === "paragraph") {
                if (cursor >= revealed) return null;
                return <p key={bi}>{renderTokens(groups[0]!)}</p>;
              }
              if (cursor >= revealed) return null;
              return (
                <ul key={bi} className="space-y-1">
                  {groups.map((g, gi) => {
                    if (cursor >= revealed) return null;
                    return (
                      <li key={gi} className="relative pl-5">
                        <span aria-hidden className="absolute left-[0.4375rem] top-[0.5rem] size-1 rounded-full bg-[#5f5f64]" />
                        {renderTokens(g)}
                      </li>
                    );
                  })}
                </ul>
              );
            })}
          </div>
        )}

        {phase === "done" && !stopped && related.length > 0 && (
          <div className={cn("mt-[1.125rem]", autoPlay && "animate-fade-in")} style={{ animationDuration: "0.4s" }}>
            <p className="text-[0.65625rem] font-medium uppercase tracking-[0.06em] text-[#8e8e90]">{t.related}</p>
            <ul className="mt-[0.125rem]">
              {related.map((r) => (
                <li key={r} className="border-t border-line">
                  <button
                    type="button"
                    onClick={() => onRelatedSelect?.(r)}
                    className="group flex h-8 w-full items-center justify-between text-left text-[0.8125rem] text-[#c4c4c8] transition-colors duration-150 ease-out-quint hover:text-fg"
                  >
                    {r}
                    <ChevronRight className="mr-1 size-[0.8125rem] text-[#5f5f64] transition-[transform,color] duration-150 ease-out-quint group-hover:translate-x-0.5 group-hover:text-fg" strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <footer className="flex h-[2.6875rem] items-center border-t border-line px-[0.5625rem]">
        {busy ? (
          <button
            type="button"
            onClick={stop}
            className="inline-flex h-7 items-center gap-[0.5625rem] rounded-md px-[0.4375rem] text-[0.8125rem] font-medium text-fg transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97]"
          >
            <Square className="size-[0.4375rem] fill-current" strokeWidth={0} aria-hidden />
            {t.stop}
          </button>
        ) : (
          <div className={cn("flex w-full items-center gap-[0.125rem]", autoPlay && "animate-fade-in")}>
            <button type="button" onClick={copy} aria-label={copied ? t.copied : t.copyAnswer} className={iconButton}>
              {copied ? <Check /> : <Copy className="fill-current/20" />}
            </button>
            {onRegenerate && (
              <button type="button" onClick={onRegenerate} aria-label={t.regenerate} className={iconButton}>
                <RotateCw />
              </button>
            )}
            <button type="button" onClick={() => feedback("up")} aria-label={t.goodAnswer} aria-pressed={vote === "up"} className={iconButton}>
              <ThumbsUp className={cn(vote === "up" ? "fill-current" : "fill-current/25")} />
            </button>
            <button type="button" onClick={() => feedback("down")} aria-label={t.badAnswer} aria-pressed={vote === "down"} className={iconButton}>
              <ThumbsDown className={cn(vote === "down" ? "fill-current" : "fill-current/25")} />
            </button>
            {footnote && <span className="ml-auto pr-[0.1875rem] text-[0.78125rem] text-[#8e8e90]">{stopped ? t.stopped : footnote}</span>}
          </div>
        )}
      </footer>
    </article>
  );
}
