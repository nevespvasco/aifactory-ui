import { Fragment, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check, Copy, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface CitedQuotePart {
  /** Text of this part of the quote. */
  text: string;
  /** Marks the part as the passage that backs the answer. */
  highlight?: boolean;
}

export interface CitedSource {
  /** Stable id, referenced from segments. */
  id: string;
  /** Publication name, e.g. "Tokenwise". */
  name: string;
  /** Favicon / brand mark. Falls back to the first letter of `name`. */
  icon?: ReactNode;
  /** Tint of the fallback letter tile. */
  tone?: "neutral" | "green" | "blue" | "amber";
  /** Domain shown in the source panel. */
  domain?: string;
  /** Publication date. */
  date?: string;
  /** Article title. */
  title: string;
  /** Quoted passage, split so backing phrases can be highlighted. */
  quote?: CitedQuotePart[];
  /** Link to the original. */
  href?: string;
}

export interface CitedSegment {
  /** Sentence (or clause) text. */
  text: string;
  /** Ids of the sources backing it, in marker order. */
  sources?: string[];
}

/** Every piece of UI text, so the answer can be translated. */
export interface CitedAnswerLabels {
  /** Accessible name of the whole answer card. */
  answer: string;
  /** Accessible name of the source chips list. */
  sources: string;
  /** Accessible name of a citation marker and of a source chip. */
  source: (position: number, name: string, title: string) => string;
  /** Accessible name of the open source panel. */
  sourcePanel: (name: string, title: string, position: number) => string;
  /** Accessible name of the panel's close button. */
  closeSource: string;
  /** Link / button that opens the original. */
  openSource: string;
  /** Copy button of the quote. */
  copyQuote: string;
  /** Copy button right after copying. */
  copied: string;
  /** Footer prefix while a source is open and nothing is hovered (keep its trailing space). */
  quoteFrom: string;
  /** Footer summary when no source is active; `backed` is the (styled) number of backed sentences. */
  backed: (backed: ReactNode, total: number) => ReactNode;
}

export interface CitedAnswerProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"> {
  /** Summary next to the favicon stack, e.g. "3 sources · 12 pages read". */
  summary?: string;
  /** Answer paragraphs, each a list of citable segments. */
  paragraphs: CitedSegment[][];
  /** Sources; their order defines the citation numbers. */
  sources: CitedSource[];
  /** Open source (controlled). `null` closes the panel. */
  selected?: string | null;
  /** Initially open source. */
  defaultSelected?: string | null;
  /** Fired when a source is opened or closed. */
  onSelectedChange?: (id: string | null) => void;
  /** Plays the self-running demo of the recording: after 0.7 s the first citation is traced, as if hovered; at 3.3 s it is let go and at 3.8 s the second source opens (uncontrolled only). */
  demo?: boolean;
  /** Label of the follow-up action. Hidden when omitted. */
  followUpLabel?: string;
  /** Fired by the follow-up action. */
  onFollowUp?: () => void;
  /** Fired after a quote is copied. */
  onCopyQuote?: (source: CitedSource) => void;
  /** Fired by "Open source" when the source has no `href`. */
  onOpenSource?: (source: CitedSource) => void;
  /** Override any UI text. */
  labels?: Partial<CitedAnswerLabels>;
}

const defaultLabels: CitedAnswerLabels = {
  answer: "Answer with sources",
  sources: "Sources",
  source: (position, name, title) => `${name} ${position}: ${title}`,
  sourcePanel: (name, title, position) => `Source ${position}: ${name}`,
  closeSource: "Close source",
  openSource: "Open source",
  copyQuote: "Copy quote",
  copied: "Copied",
  quoteFrom: "Quote from ",
  backed: (backed, total) => (
    <>
      {backed} of {total} sentences backed by a source
    </>
  ),
};

const tileTones = {
  neutral: "bg-fill text-fg-soft light:text-black/55",
  green: "bg-[#7dcf9f]/16 text-[#7dcf9f] light:bg-[#1e8a4f]/6 light:text-[#197a45]",
  blue: "bg-info-bg text-info",
  amber: "bg-warning-bg text-warning",
};

function Favicon({ source, className }: { source: CitedSource; className?: string }) {
  return (
    <span
      aria-hidden
      data-letter={source.icon ? undefined : source.name.charAt(0).toUpperCase()}
      className={cn(
        "grid size-[0.875rem] shrink-0 place-items-center overflow-hidden rounded-[4px] text-[9.5px] font-medium leading-none before:content-[attr(data-letter)] [&_svg]:size-full",
        tileTones[source.tone ?? "neutral"],
        className,
      )}
    >
      {source.icon}
    </span>
  );
}

const SWAP_IN = "animate-[ui-in_0.32s_ease_both] [--in-blur:2px] [--in-y:0px] motion-reduce:animate-none";
const SWAP_OUT = "animate-[ui-out_0.22s_ease_both] [--out-blur:2px] motion-reduce:animate-none";
const HL = "bg-[#4d8dff]/14 text-white light:bg-[#3883e8]/9";
const PANEL_HL = "bg-[#4d8dff]/24 text-white/90 light:bg-[#3883e8]/16";
const ACTION = "flex h-7 items-center gap-1.5 rounded-[6px] pl-2 pr-[11px] text-[13px] font-medium transition-colors active:scale-[0.97]";

/** Answer whose sentences link to numbered sources, with an inline quote panel. */
export function CitedAnswer({
  summary,
  paragraphs,
  sources,
  selected,
  defaultSelected = null,
  onSelectedChange,
  demo = false,
  followUpLabel,
  onFollowUp,
  onCopyQuote,
  onOpenSource,
  labels: labelOverrides,
  className,
  ...rest
}: CitedAnswerProps) {
  const reduce = useReducedMotion();
  const t = { ...defaultLabels, ...labelOverrides };
  const [open, setOpen] = useControllableState<string | null>({ value: selected, defaultValue: defaultSelected, onChange: onSelectedChange });
  const [hover, setHover] = useState<{ id: string; at: string | null } | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const active = hover?.id ?? open;
  const num = (id: string) => sources.findIndex((s) => s.id === id) + 1;
  const byId = (id: string | null) => sources.find((s) => s.id === id);
  const openSource = byId(open);
  const activeSource = byId(active);

  const select = (id: string | null) => {
    setOpen(id);
    setCopied(false);
  };
  const toggle = (id: string) => select(open === id ? null : id);
  const touched = useRef(false);
  const hoverProps = (id: string, at: string | null) => ({
    onMouseEnter: () => {
      touched.current = true;
      setHover({ id, at });
    },
    onMouseLeave: () => setHover(null),
    onFocus: () => {
      touched.current = true;
      setHover({ id, at });
    },
    onBlur: () => setHover(null),
  });

  const all = paragraphs.flat();
  const backed = all.filter((s) => s.sources?.length).length;

  useEffect(() => {
    if (!demo) return;
    const first = paragraphs.flatMap((p, pi) => p.map((seg, si) => ({ seg, at: `${pi}.${si}` }))).find((x) => x.seg.sources?.length);
    if (!first) return;
    const next = sources[1] ?? sources[0];
    const steps = [
      setTimeout(() => {
        if (!touched.current) setHover({ id: first.seg.sources![0], at: first.at });
      }, 700),
      setTimeout(() => {
        if (!touched.current) setHover(null);
      }, 3300),
      setTimeout(() => {
        if (!touched.current && selected === undefined && next) setOpen(next.id);
      }, 3800),
    ];
    return () => steps.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  const copy = (s: CitedSource) => {
    const text = (s.quote ?? []).map((q) => q.text).join("");
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
    onCopyQuote?.(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  const footKey = activeSource?.id ?? "none";
  const foot = activeSource ? (
    <>
      {open === activeSource.id && !hover ? t.quoteFrom : null}
      <b className="font-medium text-white/90">{activeSource.name}</b> <span className="text-subtle">·</span> {activeSource.title}
    </>
  ) : (
    t.backed(<span className="font-medium text-white/90">{backed}</span>, all.length)
  );
  const last = useRef<{ key: string; node: ReactNode }>({ key: footKey, node: foot });
  const ghostTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [ghost, setGhost] = useState<{ key: string; node: ReactNode } | null>(null);
  useEffect(() => {
    if (last.current.key !== footKey) {
      setGhost(last.current);
      clearTimeout(ghostTimer.current);
      ghostTimer.current = setTimeout(() => setGhost(null), 260);
      last.current = { key: footKey, node: foot };
    } else last.current.node = foot;
  });
  useEffect(() => () => clearTimeout(ghostTimer.current), []);

  const summaryParts = summary ? summary.split(" · ") : [];

  return (
    <div role="group" aria-label={t.answer} {...rest} className={cn("w-full tabular-nums max-w-[27.5rem] rounded-[10px] bg-surface text-fg ring-card", className)}>
      <div className="px-5 pb-4 pt-4">
        <header className="flex h-[15px] items-center">
          <span className="mr-[9px] ml-px flex">
            {sources.map((s, i) => (
              <Favicon key={s.id} source={s} className={cn("[box-shadow:0_0_0_1.5px_#1c1c1e] light:[box-shadow:0_0_0_1.5px_#fff]", i > 0 && "-ml-0.5")} />
            ))}
          </span>
          {summaryParts.map((part, i) => (
            <span key={i} className="text-[12px] leading-[15px] text-muted">
              {i > 0 && <span className="whitespace-pre text-subtle">{" · "}</span>}
              {part}
            </span>
          ))}
        </header>

        <div className="mt-[13px] max-w-[25rem] space-y-2.5 text-[13px] normal-nums leading-[22px] text-white/90">
          {paragraphs.map((p, pi) => (
            <p key={pi}>
              {p.map((seg, si) => {
                const at = `${pi}.${si}`;
                const on = hover?.at ? hover.at === at : !!active && !!seg.sources?.includes(active);
                const words = seg.text.lastIndexOf(" ");
                const head = words < 0 ? "" : seg.text.slice(0, words + 1);
                const tail = words < 0 ? seg.text : seg.text.slice(words + 1);
                return (
                  <Fragment key={si}>
                    <span className={cn("-mx-0.5 rounded-[4px] px-0.5 py-0.5 box-decoration-clone transition-[color,background-color] duration-200", on && HL)}>
                      {seg.sources?.length ? head : seg.text}
                      <span className="whitespace-nowrap">
                        {seg.sources?.length ? tail : null}
                        {seg.sources?.map((id) => {
                          const mine = hover?.at ? (hover.at === at && hover.id === id) || open === id : active === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              aria-label={t.source(num(id), byId(id)?.name ?? "", byId(id)?.title ?? "")}
                              aria-expanded={open === id}
                              onClick={() => toggle(id)}
                              {...hoverProps(id, at)}
                              className={cn(
                                "ml-[3px] inline-flex size-4 items-center justify-center rounded-[4px] align-text-top tabular-nums text-[10px] font-medium leading-none ring-inset-soft [transition:opacity_0.2s_ease,color_0.16s_ease,background-color_0.16s_ease]",
                                mine ? "bg-white/14 text-fg light:bg-black/10" : "bg-fill text-fg-soft",
                                hover && !mine && "opacity-50",
                              )}
                            >
                              {num(id)}
                            </button>
                          );
                        })}
                      </span>
                    </span>{" "}
                  </Fragment>
                );
              })}
            </p>
          ))}
        </div>

        <div role="list" aria-label={t.sources} className="mt-4 flex max-w-[25rem] flex-wrap gap-1">
          {sources.map((s) => {
            const mine = active === s.id;
            const picked = open === s.id;
            return (
              <span role="listitem" key={s.id}>
                <button
                  type="button"
                  aria-label={t.source(num(s.id), s.name, s.title)}
                  aria-expanded={open === s.id}
                  onClick={() => toggle(s.id)}
                  {...hoverProps(s.id, null)}
                  className={cn(
                    "flex h-7 items-center gap-[0.4375rem] rounded-[6px] pl-[0.4375rem] pr-2 text-[0.75rem] font-medium ring-inset-soft [transition:opacity_0.2s_ease,color_0.14s_ease,background-color_0.14s_ease] active:scale-[0.98]",
                    mine ? cn(picked ? "bg-fill" : "bg-white/4", "text-fg") : "text-fg-soft",
                    hover && !mine && "opacity-50",
                  )}
                >
                  <Favicon source={s} />
                  <span>{s.name}</span>{" "}
                  <span className="-ml-0.5 text-[11px] font-normal text-subtle">{num(s.id)}</span>
                </button>
              </span>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {openSource && (
            <motion.div
              key="panel"
              role="region"
              aria-label={t.sourcePanel(openSource.name, openSource.title, num(openSource.id))}
              initial={reduce ? false : { height: 0 }}
              animate={{ height: "auto", transition: { height: { duration: 0.42, ease: [0.22, 1, 0.36, 1] } } }}
              exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } }}
              className="overflow-clip [overflow-clip-margin:3px] [transition:opacity_0.32s_ease_0.08s] starting:opacity-0"
            >
              <div className="pt-3"><section key={openSource.id} className="animate-[ui-in_0.32s_ease_both] rounded-[8px] bg-surface p-3 normal-nums ring-card [--in-blur:2px] [--in-y:0px] motion-reduce:animate-none">
                <div className="flex h-4 items-center gap-2">
                  <Favicon source={openSource} className="size-4" />
                  <p className="min-w-0 flex-1 truncate text-[12px] leading-[15px] text-fg-soft">
                    <span>{openSource.domain ?? openSource.name}</span>
                    {openSource.date && (
                      <>
                        <span className="whitespace-pre text-subtle">{" · "}</span>
                        <span className="text-muted">{openSource.date}</span>
                      </>
                    )}
                  </p>
                  <span className="grid size-4 place-items-center rounded-[4px] bg-fill text-[10px] tabular-nums font-medium leading-none text-fg-soft ring-inset-soft">{num(openSource.id)}</span>
                  <button
                    type="button"
                    aria-label={t.closeSource}
                    onClick={() => select(null)}
                    className="-mr-1.5 grid size-6 place-items-center text-white/50 transition-colors hover:text-white"
                  >
                    <X className="size-4" strokeWidth={1.5} />
                  </button>
                </div>
                <h4 className="mt-2.5 text-[13px] font-medium leading-5 text-white">{openSource.title}</h4>
                {openSource.quote && (
                  <blockquote className="m-0 mt-2 border-l-2 border-white/10 pl-2.5 pr-1 text-[12px] leading-5 text-fg-soft">
                    {openSource.quote.map((q, i) =>
                      q.highlight ? (
                        <mark key={i} className={cn("rounded-[3px] box-decoration-clone", PANEL_HL)}>
                          {q.text}
                        </mark>
                      ) : (
                        <Fragment key={i}>{q.text}</Fragment>
                      ),
                    )}
                  </blockquote>
                )}
                <div className="mt-3 flex items-center gap-2">
                  {openSource.href ? (
                    <a href={openSource.href} target="_blank" rel="noreferrer" className={cn(ACTION, "bg-surface text-white ring-card hover:bg-[#232326]")}>
                      <ArrowUpRight className="size-4 text-white/50" strokeWidth={1.5} />
                      {t.openSource}
                    </a>
                  ) : (
                    <button type="button" onClick={() => onOpenSource?.(openSource)} className={cn(ACTION, "bg-surface text-white ring-card hover:bg-[#232326]")}>
                      <ArrowUpRight className="size-4 text-white/50" strokeWidth={1.5} />
                      {t.openSource}
                    </button>
                  )}
                  {openSource.quote && (
                    <button type="button" aria-label={copied ? t.copied : t.copyQuote} onClick={() => copy(openSource)} className={cn(ACTION, "text-fg-soft hover:bg-fill-soft hover:text-white")}>
                      <span key={String(copied)} className="grid animate-[ui-in_0.28s_ease_both] place-items-center [--in-blur:2px] [--in-y:0px]">
                        {copied ? <Check className="size-4 text-success" strokeWidth={1.5} /> : <Copy className="size-4 text-white/50" strokeWidth={1.5} />}
                      </span>
                      <span aria-live="polite" className="leading-5">{copied ? t.copied : t.copyQuote}</span>
                    </button>
                  )}
                </div>
              </section></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <footer className="flex h-11 items-center justify-between gap-3 border-t border-line pl-5 pr-2">
        <div className="relative min-w-0 flex-1 text-[12px] leading-[15px] text-muted">
          {ghost && (
            <p key={`out-${ghost.key}`} aria-hidden className={cn("absolute inset-x-0 top-0 truncate", SWAP_OUT)}>
              {ghost.node}
            </p>
          )}
          <p key={footKey} className={cn("truncate", SWAP_IN)}>
            {foot}
          </p>
        </div>
        {followUpLabel && (
          <button
            type="button"
            onClick={onFollowUp}
            className="group flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] bg-surface pl-2.5 pr-2 text-[13px] font-medium text-white ring-card transition-colors hover:bg-[#232326] active:scale-[0.97]"
          >
            <span>{followUpLabel}</span>
            <ArrowRight
              className="size-4 text-white/50 [transition:transform_0.22s_cubic-bezier(0.22,1,0.36,1),color_0.14s_ease] group-hover:[transform:translateX(2px)] group-hover:text-fg"
              strokeWidth={1.5}
            />
          </button>
        )}
      </footer>
    </div>
  );
}
