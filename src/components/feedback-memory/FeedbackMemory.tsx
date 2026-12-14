import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface FeedbackMemoryItem {
  /** Stable id. */
  id: string;
  /** Who gave the feedback. */
  author: string;
  /** Avatar before the name. Defaults to a dot grid. */
  avatar?: ReactNode;
  /** Where the feedback came from (tool icon and name). */
  source?: { label: string; icon?: ReactNode };
  /** When, already formatted (e.g. "Mon", "2h"). */
  time?: string;
  /** The feedback itself, shown in quotes. */
  text: string;
  /** Rule the feedback became. Without one the assistant is still learning from it. */
  ruleId?: string;
}

export interface FeedbackMemoryRule {
  /** Stable id, referenced by `FeedbackMemoryItem.ruleId`. */
  id: string;
  /** The rule as the assistant now applies it. */
  title: string;
  /** Category chip, e.g. "Tone". */
  tag?: string;
  /** Accent of the rule: chip, dots, meter and links (any CSS colour). */
  color: string;
  /** How often the rule was applied. */
  uses?: number;
  /** Meter bars lit, 0–5. Defaults to the number of corrections behind the rule. */
  strength?: number;
}

/** One state of the self-playing demo. */
export interface FeedbackMemoryFrame {
  /** Feedback ids shown, top to bottom. */
  feedback: string[];
  /** Feedback id the assistant is still learning from (shown without its rule). */
  learning?: string;
}

/** Every piece of UI text, so the panel can be translated. */
export interface FeedbackMemoryLabels {
  /** Accessible name of the panel. */
  panel: string;
  /** Heading of the feedback column. */
  feedback: string;
  /** Heading of the rules column while nothing is being learned. */
  learned: string;
  /** Heading of the rules column while feedback is being learned. */
  learning: string;
  /** Live status while feedback is being learned. */
  statusLearning: (corrections: number) => string;
  /** Live status otherwise. */
  statusLearned: (rules: number, corrections: number) => string;
  /** Read-out after a feedback that became a rule. */
  becameRule: (rule: string) => string;
  /** Read-out after a feedback still being learned. */
  stillLearning: string;
  /** Number of corrections behind a rule. */
  corrections: (n: number) => string;
  /** How often a rule was applied; `n` is formatted. */
  used: (n: string) => string;
  /** Shown when there is no feedback. */
  empty: string;
}

export interface FeedbackMemoryProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Feedback, top to bottom. */
  feedback: FeedbackMemoryItem[];
  /** Rules the feedback became, top to bottom. A rule shows while at least one shown feedback points to it. */
  rules: FeedbackMemoryRule[];
  /** Plays `script` by itself, one frame every `frameMs`, looping. */
  autoPlay?: boolean;
  /** Frames of the self-playing demo. */
  script?: FeedbackMemoryFrame[];
  /** Milliseconds per frame of the demo. */
  frameMs?: number;
  /** Locale for numbers. */
  locale?: string;
  /** Override any UI text. */
  labels?: Partial<FeedbackMemoryLabels>;
}

const defaultLabels: FeedbackMemoryLabels = {
  panel: "Feedback memory",
  feedback: "Your feedback",
  learned: "What Writer learned",
  learning: "Writer is learning",
  statusLearning: (n) => `Learning from ${n} correction${n === 1 ? "" : "s"}`,
  statusLearned: (r, n) => `${r} rule${r === 1 ? "" : "s"} learned from ${n} correction${n === 1 ? "" : "s"}`,
  becameRule: (rule) => `, became the rule: ${rule}`,
  stillLearning: ", still learning from it",
  corrections: (n) => `${n} correction${n === 1 ? "" : "s"}`,
  used: (n) => `Used ${n}×`,
  empty: "No feedback yet",
};

const ROW = 60;
const GAP = 8;
const COL = 278;
const GUTTER = 92;
const WIDTH = 680;
const SHINE =
  "bg-[linear-gradient(90deg,rgb(255_255_255/0.45)_0%,rgb(255_255_255/0.45)_35%,rgb(255_255_255/0.95)_50%,rgb(255_255_255/0.45)_65%,rgb(255_255_255/0.45)_100%)] light:bg-[linear-gradient(90deg,rgb(0_0_0/0.45)_0%,rgb(0_0_0/0.45)_35%,rgb(0_0_0/0.95)_50%,rgb(0_0_0/0.45)_65%,rgb(0_0_0/0.45)_100%)] bg-[length:200%_100%] bg-clip-text text-transparent animate-[ui-shine_1.1s_linear_infinite] motion-reduce:animate-none";
const IN = "animate-[ui-in_0.32s_var(--ease-grow)_both] [--in-y:4px] [--in-blur:4px] motion-reduce:animate-none";
const DOT_CELLS = [0, 2, 6, 7, 8];

function DotAvatar() {
  return (
    <span aria-hidden className="grid size-3 shrink-0 grid-cols-[repeat(3,2.5px)] place-content-center gap-px">
      {Array.from({ length: 9 }, (_, i) => (
        <i key={i} className="size-[2.5px] rounded-[0.5px] bg-white/90" />
      ))}
    </span>
  );
}

/** Feedback that an assistant turned into rules: each correction linked to the rule it became, with how often the rule is used. */
export function FeedbackMemory({
  feedback,
  rules,
  autoPlay = false,
  script,
  frameMs = 1100,
  locale,
  labels: labelOverrides,
  className,
  style,
  ...rest
}: FeedbackMemoryProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const fit = useFitScale<HTMLElement>(WIDTH);
  const playing = autoPlay && !!script?.length;
  const [demo, setDemo] = useState({ frame: 0, cycle: 0 });
  const scriptRef = useRef(script);
  scriptRef.current = script;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setDemo((d) => {
        const frames = scriptRef.current ?? [];
        const next = (d.frame + 1) % frames.length;
        const shown = new Set(frames[next]?.feedback);
        const kept = (frames[d.frame]?.feedback ?? []).every((f) => shown.has(f));
        return { frame: next, cycle: kept ? d.cycle : d.cycle + 1 };
      });
    }, frameMs);
    return () => clearInterval(id);
  }, [playing, frameMs]);

  const frame = playing ? script![demo.frame % script!.length] : undefined;
  const byId = new Map(feedback.map((f) => [f.id, f]));
  const items = frame ? frame.feedback.flatMap((id) => byId.get(id) ?? []) : feedback;
  const learningOf = (f: FeedbackMemoryItem) => (frame ? frame.learning === f.id : !f.ruleId) || !rules.some((r) => r.id === f.ruleId);
  const linked = items.filter((f) => !learningOf(f));
  const shownRules = rules
    .map((r) => ({ rule: r, count: linked.filter((f) => f.ruleId === r.id).length }))
    .filter((r) => r.count > 0);
  const learningCount = items.length - linked.length;
  const learning = learningCount > 0;
  const nf = new Intl.NumberFormat(locale);

  const colH = Math.max(1, items.length) * (ROW + GAP) - GAP;
  const ruleTop = (Math.max(1, items.length) - shownRules.length) * ((ROW + GAP) / 2);
  const ruleIndex = new Map(shownRules.map((r, i) => [r.rule.id, i]));
  const key = (id: string) => `${demo.cycle}-${id}`;
  const born = useRef<{ cycle: number; ids: Set<string> } | null>(null);
  if (born.current?.cycle !== demo.cycle) born.current = { cycle: demo.cycle, ids: new Set(items.map((f) => f.id)) };
  const bornIds = born.current.ids;

  return (
    <section
      {...rest}
      ref={fit.ref}
      aria-label={t.panel}
      className={cn("relative w-[680px] shrink-0 rounded-xl bg-card p-4 ring-card", className)}
      style={{ ...fit.style, ...style }}
    >
      <span role="status" className="sr-only top-0 left-0 m-0 text-[13px] leading-5 text-white/62">
        {learning ? t.statusLearning(learningCount) : t.statusLearned(shownRules.length, linked.length)}
      </span>
      <div className="grid grid-cols-[278px_278px] gap-x-[92px]">
        <span className="h-4 translate-y-px text-[12px] leading-4 font-medium text-white/50 light:text-black/60">{t.feedback}</span>
        <span className="flex h-4 translate-y-px items-center gap-1.5 text-[12px] leading-4 font-medium">
          <span aria-hidden className="relative size-4 shrink-0">
            {DOT_CELLS.map((c, i) => (
              <i
                key={c}
                className={cn(
                  "absolute size-[3px] rounded-[0.5px] bg-[#4d8dff]/85 light:bg-[#0060e2]/78",
                  learning && i === 0 && "animate-[ui-feedback-memory-twinkle_1.2s_ease-in-out_infinite] motion-reduce:animate-none",
                )}
                style={{ left: 2 + (c % 3) * 4.5, top: 2 + Math.floor(c / 3) * 4.5 }}
              />
            ))}
          </span>
          <span key={`${demo.cycle}-${learning}`} className={cn("animate-[ui-fade_0.3s_ease_both] motion-reduce:animate-none", learning ? SHINE : "text-white/50 light:text-black/60")}>
            {learning ? t.learning : t.learned}
          </span>
        </span>

        {items.length === 0 ? (
          <p className="col-span-2 mt-3 text-[13px] text-white/50 light:text-black/60">{t.empty}</p>
        ) : (
          <>
            <div className="relative mt-3">
            <ul className="flex flex-col gap-2">
              {items.map((f) => {
                const isLearning = learningOf(f);
                const rule = isLearning ? undefined : rules.find((r) => r.id === f.ruleId);
                return (
                  <li
                    key={key(f.id)}
                    className={cn(
                      "relative h-[60px] rounded-[10px] bg-white/5 px-3 pt-[11px] light:bg-black/3",
                      bornIds.has(f.id) ? IN : "animate-[ui-feedback-memory-grow_0.32s_var(--ease-grow)_both] motion-reduce:animate-none",
                    )}
                  >
                    <span className="flex h-4 items-center text-[12px] leading-4">
                      {f.avatar ?? <DotAvatar />}
                      <span className="ml-1.5 truncate font-medium text-white/90">{f.author}</span>
                      {f.source && (
                        <>
                          {f.source.icon && <span aria-hidden className="ml-1.5 flex size-3 shrink-0 text-white/50 [&_svg]:size-3">{f.source.icon}</span>}
                          <span className="ml-1 truncate text-white/50 light:text-black/60">{f.source.label}</span>
                        </>
                      )}
                      {f.time && <span className="ml-auto shrink-0 pl-2 text-white/50 light:text-black/60 tabular-nums">{f.time}</span>}
                    </span>
                    <span className={cn("mt-1 block truncate text-[13px] leading-4 text-white/90 before:content-['“'] after:content-['”']", isLearning && SHINE)}>
                      {f.text}
                    </span>
                    <span className="sr-only top-0 left-0 m-0 text-[13px] leading-5 text-white/62">
                      {rule ? t.becameRule(rule.title) : t.stillLearning}
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-1/2 right-[-3px] size-1.5 -translate-y-1/2 rounded-[50%] [box-shadow:0_0_0_1.5px_var(--color-card)]",
                        rule ? "bg-(--dot)" : "bg-[#4d8dff] light:bg-[#0070d6]",
                      )}
                      style={rule ? ({ "--dot": rule.color } as CSSProperties) : undefined}
                    />
                  </li>
                );
              })}
            </ul>
              <svg
                aria-hidden
                className="pointer-events-none absolute top-0 left-full text-white/62"
                width={GUTTER}
                height={colH}
                viewBox={`0 0 ${GUTTER} ${colH}`}
                fill="none"
              >
                {items.map((f, i) => {
                  const j = learningOf(f) ? undefined : ruleIndex.get(f.ruleId!);
                  if (j === undefined) return null;
                  const y1 = i * (ROW + GAP) + ROW / 2;
                  const y2 = ruleTop + j * (ROW + GAP) + ROW / 2;
                  const color = shownRules[j]!.rule.color;
                  return (
                    <path
                      key={key(f.id)}
                      d={`M0 ${y1}C${GUTTER / 2} ${y1} ${GUTTER / 2} ${y2} ${GUTTER} ${y2}`}
                      stroke={color}
                      strokeOpacity={0.7}
                      strokeWidth={1.5}
                    />
                  );
                })}
              </svg>
            </div>

            <ul className="mt-3 flex flex-col justify-center gap-2">
              {shownRules.map(({ rule, count }) => {
                const lit = Math.max(0, Math.min(5, rule.strength ?? count));
                return (
                  <li
                    key={key(rule.id)}
                    className={cn("relative h-[60px] rounded-[10px] bg-overlay pt-[11px] pr-3 pl-3.5 ring-card", IN)}
                    style={{ "--rule": rule.color } as CSSProperties}
                  >
                    <span aria-hidden className="absolute top-1/2 left-[-3px] size-1.5 -translate-y-1/2 rounded-[50%] bg-(--rule) [box-shadow:0_0_0_1.5px_var(--color-card)]" />
                    <span className="flex h-4 items-center gap-3">
                      <span className="truncate text-[13px] leading-4 font-medium text-white/90">{rule.title}</span>
                      <span aria-hidden className="ml-auto flex shrink-0 gap-0.5">
                        {Array.from({ length: 5 }, (_, b) => (
                          <i
                            key={b}
                            className={cn("h-3.5 w-[3px] rounded-[1.5px]", b < lit ? "bg-(--rule)" : "bg-white/10")}
                            style={b < lit ? { opacity: 0.6 + b * 0.1 } : undefined}
                          />
                        ))}
                      </span>
                    </span>
                    <span className="mt-1.5 flex h-[18px] items-center text-[12px] leading-[15px] tabular-nums animate-[ui-in_0.3s_var(--ease-grow)_both] [--in-y:4px] [--in-blur:4px] motion-reduce:animate-none">
                      {rule.tag && (
                        <span className="flex h-[18px] shrink-0 items-center rounded-[5px] bg-(--rule)/14 px-1.5 text-[11.5px] font-medium text-[color-mix(in_srgb,var(--rule)_74%,white)] light:text-[color-mix(in_srgb,var(--rule)_80%,black)]">
                          {rule.tag}
                        </span>
                      )}
                      <span key={count} className="ml-1.5 truncate text-white/50 light:text-black/60 animate-[ui-fade_0.3s_ease_0.476s_both] motion-reduce:animate-none">
                        {t.corrections(count)}
                      </span>
                      {rule.uses !== undefined && (
                        <>
                          <MessageCircle aria-hidden className="ml-auto size-3.5 shrink-0 text-white/28" strokeWidth={1.75} />
                          <span className="ml-[5px] shrink-0 text-white/50 light:text-black/60">{t.used(nf.format(rule.uses))}</span>
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      <style href="ui-feedback-memory-twinkle" precedence="default">
        {"@keyframes ui-feedback-memory-twinkle{0%,100%{opacity:1}50%{opacity:.25}}@keyframes ui-feedback-memory-grow{from{height:0;margin-top:-8px}}"}
      </style>
    </section>
  );
}
