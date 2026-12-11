import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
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
  /** Accessible name of the source chips list. */
  sources: string;
  /** Accessible name of a citation marker. */
  source: (position: number, name: string) => string;
  /** Accessible name of the open source panel. */
  sourcePanel: (name: string, title: string) => string;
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
  sources: "Sources",
  source: (position, name) => `Source ${position}: ${name}`,
  sourcePanel: (name, title) => `${name}: ${title}`,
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
  neutral: "bg-[#333336] text-fg-soft",
  green: "bg-[#22382d] text-success",
  blue: "bg-info-bg text-info",
  amber: "bg-warning-bg text-warning",
};

function Favicon({ source, className }: { source: CitedSource; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-[0.875rem] shrink-0 place-items-center overflow-hidden rounded-[0.25rem] text-[0.53125rem] font-semibold leading-none [&_svg]:size-full",
        tileTones[source.tone ?? "neutral"],
        className,
      )}
    >
      {source.icon ?? source.name.charAt(0).toUpperCase()}
    </span>
  );
}

const HL = "bg-[#27324d] text-fg";

/** Answer whose sentences link to numbered sources, with an inline quote panel. */
export function CitedAnswer({
  summary,
  paragraphs,
  sources,
  selected,
  defaultSelected = null,
  onSelectedChange,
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
  const [hover, setHover] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const active = hover ?? open;
  const num = (id: string) => sources.findIndex((s) => s.id === id) + 1;
  const byId = (id: string | null) => sources.find((s) => s.id === id);
  const openSource = byId(open);
  const activeSource = byId(active);

  const select = (id: string | null) => {
    setOpen(id);
    setCopied(false);
  };
  const toggle = (id: string) => select(open === id ? null : id);
  const hoverProps = (id: string) => ({
    onMouseEnter: () => setHover(id),
    onMouseLeave: () => setHover(null),
    onFocus: () => setHover(id),
    onBlur: () => setHover(null),
  });

  const all = paragraphs.flat();
  const backed = all.filter((s) => s.sources?.length).length;

  const copy = (s: CitedSource) => {
    const text = (s.quote ?? []).map((q) => q.text).join("");
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopied(true);
    onCopyQuote?.(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <motion.article
      {...rest}
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cn("w-full max-w-[27.5rem] rounded-xl border border-line bg-[#1c1c1e] text-fg", className)}
    >
      <div className="px-[1.1875rem] pb-[1.0625rem] pt-[0.875rem]">
        <header className="flex items-center gap-2">
          <span className="flex">
            {sources.map((s, i) => (
              <Favicon key={s.id} source={s} className={cn("ring-[1.5px] ring-[#1c1c1e]", i > 0 && "-ml-[0.1875rem]")} />
            ))}
          </span>
          {summary && <p className="text-[0.78125rem] leading-5 text-muted">{summary}</p>}
        </header>

        <div className="mt-[0.6875rem] max-w-[24.625rem] space-y-[0.6875rem] text-[0.8125rem] leading-[1.375rem] text-[#d6d6da]">
          {paragraphs.map((p, pi) => (
            <p key={pi}>
              {p.map((seg, si) => {
                const on = !!active && !!seg.sources?.includes(active);
                return (
                  <span key={si}>
                    <span className={cn("rounded-[0.25rem] box-decoration-clone py-[0.15625rem] transition-colors duration-200", on && HL)}>
                      {seg.text}
                    </span>
                    {seg.sources?.map((id) => {
                      const mine = active === id;
                      return (
                        <span key={id} className={cn("rounded-[0.25rem] py-[0.15625rem] pl-[0.25rem] transition-colors duration-200", on && HL)}>
                          <button
                            type="button"
                            aria-label={t.source(num(id), byId(id)?.name ?? "")}
                            aria-expanded={open === id}
                            onClick={() => toggle(id)}
                            {...hoverProps(id)}
                            className={cn(
                              "inline-grid h-[0.9375rem] min-w-[0.9375rem] -translate-y-px place-items-center rounded-[0.25rem] px-[0.1875rem] align-middle text-[0.625rem] font-medium leading-none tabular-nums transition-[background-color,color,opacity] duration-200",
                              mine ? "bg-[#3d4f7c] text-fg" : "bg-[#2c2c2f] text-muted hover:text-fg",
                              active && !mine && "opacity-45",
                            )}
                          >
                            {num(id)}
                          </button>
                        </span>
                      );
                    })}{" "}
                  </span>
                );
              })}
            </p>
          ))}
        </div>

        <ul aria-label={t.sources} className="mt-[1.0625rem] flex flex-wrap gap-1">
          {sources.map((s) => {
            const mine = active === s.id;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-expanded={open === s.id}
                  onClick={() => toggle(s.id)}
                  {...hoverProps(s.id)}
                  className={cn(
                    "flex h-[1.6875rem] items-center gap-[0.4375rem] rounded-md border px-[0.375rem] text-[0.75rem] font-medium transition-[background-color,border-color,color,opacity] duration-200 active:scale-[0.98]",
                    mine ? "border-line-strong bg-raised text-fg" : "border-line text-fg-soft hover:bg-white/[0.03]",
                    active && !mine && "opacity-55",
                  )}
                >
                  <Favicon source={s} />
                  {s.name}
                  <span className="-ml-0.5 font-normal text-subtle tabular-nums">{num(s.id)}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <AnimatePresence initial={false}>
          {openSource && (
            <motion.div
              key={openSource.id}
              initial={reduce ? false : { height: 0, opacity: 0, filter: "blur(4px)" }}
              animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
              exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0, filter: "blur(4px)" }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <section aria-label={t.sourcePanel(openSource.name, openSource.title)} className="mt-3 rounded-lg border border-line bg-[#1b1b1d] p-3 pb-[0.6875rem]">
                <div className="flex items-center gap-2">
                  <Favicon source={openSource} />
                  <p className="min-w-0 flex-1 truncate text-[0.78125rem] leading-5 text-muted">
                    {openSource.domain ?? openSource.name}
                    {openSource.date && <span className="text-subtle"> · {openSource.date}</span>}
                  </p>
                  <span className="grid h-[0.9375rem] min-w-[0.9375rem] place-items-center rounded-[0.25rem] bg-[#2c2c2f] px-[0.1875rem] text-[0.625rem] font-medium text-fg-soft">
                    {num(openSource.id)}
                  </span>
                  <button
                    type="button"
                    aria-label={t.closeSource}
                    onClick={() => select(null)}
                    className="-mr-1 grid size-6 place-items-center rounded-sm text-muted transition-colors hover:bg-raised hover:text-fg"
                  >
                    <X className="size-3.5" strokeWidth={1.75} />
                  </button>
                </div>
                <h4 className="mt-[0.3125rem] text-[0.8125rem] font-medium leading-5 text-fg">{openSource.title}</h4>
                {openSource.quote && (
                  <blockquote className="m-0 mt-2.5 border-l-2 border-white/10 pl-[0.625rem] text-[0.75rem] leading-5 text-muted">
                    {openSource.quote.map((q, i) =>
                      q.highlight ? (
                        <mark key={i} className={cn("rounded-[0.25rem] box-decoration-clone px-[0.125rem] py-[0.125rem]", HL)}>
                          {q.text}
                        </mark>
                      ) : (
                        <span key={i}>{q.text}</span>
                      ),
                    )}
                  </blockquote>
                )}
                <div className="mt-3 flex items-center gap-1.5">
                  {openSource.href ? (
                    <a
                      href={openSource.href}
                      target="_blank"
                      rel="noreferrer"
                      className="flex h-7 items-center gap-2 rounded-md border border-line px-2.5 text-[0.8125rem] font-medium text-fg transition-colors hover:bg-raised"
                    >
                      <ArrowUpRight className="size-3.5 text-muted" strokeWidth={1.75} />
                      {t.openSource}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenSource?.(openSource)}
                      className="flex h-7 items-center gap-2 rounded-md border border-line px-2.5 text-[0.8125rem] font-medium text-fg transition-colors hover:bg-raised active:scale-[0.97]"
                    >
                      <ArrowUpRight className="size-3.5 text-muted" strokeWidth={1.75} />
                      {t.openSource}
                    </button>
                  )}
                  {openSource.quote && (
                    <button
                      type="button"
                      onClick={() => copy(openSource)}
                      className="flex h-7 items-center gap-2 rounded-md px-2.5 text-[0.8125rem] font-medium text-muted transition-colors hover:bg-raised hover:text-fg active:scale-[0.97]"
                    >
                      {copied ? <Check className="size-3.5 text-success" strokeWidth={2} /> : <Copy className="size-3.5" strokeWidth={1.75} />}
                      <span aria-live="polite">{copied ? t.copied : t.copyQuote}</span>
                    </button>
                  )}
                </div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <footer className="flex h-[2.5625rem] items-center justify-between gap-3 border-t border-line pl-[1.1875rem] pr-2">
        <p key={activeSource?.id ?? "none"} className="min-w-0 animate-fade-in truncate text-[0.71875rem] text-subtle">
          {activeSource ? (
            <>
              {open === activeSource.id && !hover ? t.quoteFrom : null}
              <span className="font-medium text-fg-soft">{activeSource.name}</span> · {activeSource.title}
            </>
          ) : (
            <>
              {t.backed(<span className="font-medium text-fg-soft">{backed}</span>, all.length)}
            </>
          )}
        </p>
        {followUpLabel && (
          <button
            type="button"
            onClick={onFollowUp}
            className="group flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[0.78125rem] font-medium text-fg transition-colors hover:bg-raised active:scale-[0.97]"
          >
            {followUpLabel}
            <ArrowRight className="size-3.5 text-muted transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5" strokeWidth={1.75} />
          </button>
        )}
      </footer>
    </motion.article>
  );
}
