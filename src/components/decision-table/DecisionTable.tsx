import { useEffect, useId, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type DecisionCondition =
  | { op: ">" | ">=" | "<" | "<="; value: number }
  | { op: "between"; value: [number, number] }
  | { op: "in"; value: string[] };

export interface DecisionColumn {
  /** Key into each case's `inputs`. */
  key: string;
  /** Column heading. */
  label: string;
  /** Type caption under the heading. */
  type: string;
}

export type DecisionTone = "success" | "warning" | "danger" | "neutral";

export interface DecisionRule {
  /** One condition per column key; a missing key is a wildcard ("–"). */
  when: Record<string, DecisionCondition | undefined>;
  /** Decision badge. */
  decision: { label: string; tone: DecisionTone };
  /** Follow-up action. `icon` carries the destination's brand mark. */
  next: { label: string; icon?: ReactNode };
}

export interface DecisionCase {
  id: string;
  /** Person the case belongs to. */
  name: string;
  /** Avatar image; initials are shown without it. */
  avatarSrc?: string;
  /** Where the case came from, e.g. "Intercom". */
  source?: { label: string; icon?: ReactNode };
  /** Secondary reference, e.g. "Order #4821". */
  reference?: string;
  /** Raw values per column key (evaluated) and their display strings. */
  inputs: Record<string, { value: number | string; display: string }>;
}

/** Every piece of UI text, so the table can be translated. Entries with numbers are functions. */
export interface DecisionTableLabels {
  /** Hit policy shown when `hitPolicy` is not set. */
  first: string;
  /** Rule count in the header, e.g. "5 rules". */
  rules: (count: number) => string;
  /** Tooltip of the hit-policy column header. */
  hitPolicy: (policy: string) => string;
  /** Accessible name of the rules table; `title` is the table title. */
  rulesTable: (title: string) => string;
  /** Heading of the decision column. */
  decision: string;
  /** Heading of the next-step column. */
  nextStep: string;
  /** Screen-reader text of a passed cell. */
  passes: string;
  /** Screen-reader text of a failed cell. */
  fails: string;
  /** Result line prefix, e.g. "Rule 2". */
  rule: (position: number) => string;
  /** Progress line while rules are checked. */
  checking: (position: number, total: number) => string;
  /** Result line when no rule matched. */
  noRuleMatched: string;
  /** Caption of the case picker. */
  recent: string;
}

const defaultLabels: DecisionTableLabels = {
  first: "First",
  rules: (n) => `${n} rules`,
  hitPolicy: (policy) => `Hit policy: ${policy}`,
  rulesTable: (title) => `${title} rules`,
  decision: "Decision",
  nextStep: "Next step",
  passes: "passes",
  fails: "fails",
  rule: (n) => `Rule ${n}`,
  checking: (n, total) => `Checking rule ${n} of ${total}…`,
  noRuleMatched: "No rule matched",
  recent: "Recent",
};

const EMPTY_CASE: DecisionCase = { id: "", name: "", inputs: {} };

export interface DecisionTableProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Table name. */
  title: string;
  /** Version chip next to the title. */
  version?: string;
  /** Glyph before the title. */
  icon?: ReactNode;
  /** Hit policy label, e.g. "First" (default `labels.first`). Only first-hit evaluation is implemented. */
  hitPolicy?: string;
  columns: DecisionColumn[];
  rules: DecisionRule[];
  /** Cases that can be run against the table, shown as "Recent" avatars. */
  cases: DecisionCase[];
  /** Selected case id (controlled). */
  caseId?: string;
  /** Initially selected case id when uncontrolled. */
  defaultCaseId?: string;
  /** Override any UI text. */
  labels?: Partial<DecisionTableLabels>;
  /** Animate the rule-by-rule evaluation; otherwise the result is shown at once. */
  animate?: boolean;
  /** After a result has been shown for `holdMs`, move on to the next case. Only runs while `caseId` is uncontrolled. */
  autoCycle?: boolean;
  /** Time per checked cell, ms. */
  cellMs?: number;
  /** Time a result stays before auto-cycling, ms. */
  holdMs?: number;
  /** Called when another case is picked (or auto-cycled to). */
  onCaseChange?: (id: string) => void;
  /** Called with the matched rule index (or -1) when evaluation finishes. */
  onResult?: (ruleIndex: number, caseId: string) => void;
}

function test(cond: DecisionCondition | undefined, v: number | string | undefined) {
  if (!cond) return true;
  if (v === undefined) return false;
  switch (cond.op) {
    case ">":
      return Number(v) > cond.value;
    case ">=":
      return Number(v) >= cond.value;
    case "<":
      return Number(v) < cond.value;
    case "<=":
      return Number(v) <= cond.value;
    case "between":
      return Number(v) >= cond.value[0] && Number(v) <= cond.value[1];
    case "in":
      return cond.value.includes(String(v));
  }
}

function ConditionText({ cond, skipped }: { cond: DecisionCondition | undefined; skipped?: boolean }) {
  if (!cond) return <span className="opacity-50">–</span>;
  if (cond.op === "in")
    return (
      <span className="flex gap-1.5">
        {cond.value.map((v) => (
          <span key={v} className={cn("rounded-xs px-[0.3125rem] text-[0.78125rem] leading-5 whitespace-nowrap", skipped ? "bg-white/[0.04]" : "bg-white/[0.08]")}>
            {v}
          </span>
        ))}
      </span>
    );
  if (cond.op === "between") return <span>{`[${cond.value[0]}..${cond.value[1]}]`}</span>;
  const sym = { ">": ">", ">=": "≥", "<": "<", "<=": "≤" }[cond.op];
  return <span>{`${sym} ${cond.value}`}</span>;
}

const tones: Record<DecisionTone, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-raised text-fg-soft",
};

function Mark({ ok, labels }: { ok: boolean; labels: DecisionTableLabels }) {
  return (
    <motion.span
      initial={{ scale: 0.3, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 24 }}
      className={cn(
        "grid size-4 shrink-0 place-items-center rounded-full",
        ok ? "bg-[#2a5240] text-success" : "bg-danger-bg text-danger-strong",
      )}
    >
      {ok ? <Check className="size-2.5" strokeWidth={3} /> : <X className="size-2.5" strokeWidth={3} />}
      <span className="sr-only">{ok ? labels.passes : labels.fails}</span>
    </motion.span>
  );
}

function Outcome({ rule, skipped, className }: { rule: DecisionRule; skipped?: boolean; className?: string }) {
  return (
    <>
      <span className={cn("rounded-sm px-2 text-[0.8125rem] leading-6 font-medium", skipped ? "bg-raised text-subtle" : tones[rule.decision.tone], className)}>
        {rule.decision.label}
      </span>
    </>
  );
}

function NextStep({ rule, skipped }: { rule: DecisionRule; skipped?: boolean }) {
  return (
    <span className={cn("flex items-center gap-1.5 text-[0.8125rem]", skipped ? "text-subtle" : "text-fg")}>
      {rule.next.icon && (
        <span className={cn("grid size-5 place-items-center overflow-hidden rounded-[0.3125rem] bg-white [&_svg]:size-3.5", skipped && "opacity-35")}>
          {rule.next.icon}
        </span>
      )}
      {rule.next.label}
    </span>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
}

function Avatar({ c, size }: { c: DecisionCase; size: number }) {
  return c.avatarSrc ? (
    <img src={c.avatarSrc} alt="" className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      aria-hidden
      className="grid place-items-center rounded-full bg-[#4a4f63] font-medium text-fg"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(c.name)}
    </span>
  );
}

interface Frame {
  rule: number;
  checked: number;
  matched: boolean;
  delay: number;
}

/**
 * A first-hit decision table: a case's inputs are checked against each rule, cell by cell,
 * until one rule matches and yields a decision and next step.
 */
export function DecisionTable({
  title,
  version,
  icon,
  hitPolicy: hitPolicyProp,
  columns,
  rules,
  cases,
  caseId: caseIdProp,
  defaultCaseId,
  labels: labelOverrides,
  animate = true,
  autoCycle = false,
  cellMs = 200,
  holdMs = 2800,
  onCaseChange,
  onResult,
  className,
  ...rest
}: DecisionTableProps) {
  const reduce = useReducedMotion();
  const recentId = useId();
  const t = { ...defaultLabels, ...labelOverrides };
  const hitPolicy = hitPolicyProp ?? t.first;
  const [caseId, setCaseId] = useControllableState<string | undefined>({
    value: caseIdProp,
    defaultValue: defaultCaseId ?? cases[0]?.id,
    onChange: (id) => id !== undefined && onCaseChange?.(id),
  });
  const current = cases.find((c) => c.id === caseId) ?? cases[0] ?? EMPTY_CASE;

  const { frames, failAt, match } = useMemo(() => {
    const frames: Frame[] = [];
    const failAt: number[] = [];
    let match = -1;
    for (let r = 0; r < rules.length && match < 0; r++) {
      frames.push({ rule: r, checked: 0, matched: false, delay: cellMs * 1.25 });
      let fail = -1;
      for (let c = 0; c < columns.length; c++) {
        const ok = test(rules[r].when[columns[c].key], current?.inputs[columns[c].key]?.value);
        if (!ok) fail = c;
        const last = c === columns.length - 1;
        if (!ok || !last) frames.push({ rule: r, checked: c + 1, matched: false, delay: ok ? cellMs : cellMs * 1.5 });
        if (!ok) break;
      }
      failAt.push(fail);
      if (fail < 0) {
        match = r;
        frames.push({ rule: r, checked: columns.length, matched: true, delay: holdMs });
      }
    }
    if (match < 0) frames.push({ rule: rules.length, checked: 0, matched: false, delay: holdMs });
    return { frames, failAt, match };
  }, [rules, columns, current, cellMs, holdMs]);

  const instant = !animate || !!reduce;
  const [step, setStep] = useState(instant ? frames.length - 1 : 0);
  useEffect(() => setStep(instant ? frames.length - 1 : 0), [caseId, frames, instant]);

  const frame = frames[Math.min(step, frames.length - 1)];
  const finished = step >= frames.length - 1;

  useEffect(() => {
    if (finished) {
      onResult?.(match, current.id);
      if (!autoCycle || caseIdProp !== undefined || cases.length < 2) return;
      const t = setTimeout(() => {
        const next = cases[(cases.findIndex((c) => c.id === current.id) + 1) % cases.length];
        setCaseId(next.id);
      }, frame.delay);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStep((s) => s + 1), frame.delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, finished, frames, autoCycle, caseIdProp]);

  const cols = "44px 106px 148px 143px 70px 109px 1fr";

  return (
    <section
      {...rest}
      aria-label={title}
      className={cn("@container w-[47.25rem] max-w-full overflow-x-auto overflow-y-hidden rounded-2xl border border-line bg-surface shadow-card", className)}
    >
      <header className="flex h-[3.0625rem] items-center gap-2.5 pt-0.5 pr-[0.9375rem] pl-5 @max-[47rem]:h-auto @max-[47rem]:flex-wrap @max-[47rem]:py-2">
        {icon && <span className="grid size-3 place-items-center text-accent [&_svg]:size-3">{icon}</span>}
        <h3 className="text-sm font-medium text-fg">{title}</h3>
        {version && <span className="rounded-sm bg-raised px-1.5 text-xs leading-5 text-muted">{version}</span>}
        <span className="ml-auto text-[0.8125rem] text-subtle">{t.rules(rules.length)}</span>
        <span className="flex h-[1.375rem] items-center gap-1.5 rounded-md border border-line bg-sunken/50 pr-2 pl-0.5 text-[0.8125rem] text-muted">
          <span className="grid size-[1.0625rem] place-items-center rounded-[0.3125rem] bg-white text-[0.6875rem] font-semibold text-black">
            {hitPolicy[0]}
          </span>
          {hitPolicy}
        </span>
      </header>

      <div className="mx-[0.8125rem] flex h-16 items-center gap-2.5 rounded-xl border border-line bg-white/[0.03] px-3 @max-[47rem]:h-auto @max-[47rem]:flex-wrap @max-[47rem]:py-3">
        <motion.div
          key={current.id}
          className="flex min-w-0 flex-1 items-center gap-2.5 @max-[47rem]:min-w-[12rem]"
          initial={reduce ? false : { opacity: 0, filter: "blur(4px)" }}
          animate={{ opacity: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.5 }}
        >
          <Avatar c={current} size={32} />
          <div className="min-w-0">
            <p className="truncate text-sm leading-4 font-medium text-fg">{current.name}</p>
            <p className="flex items-center gap-1 text-[0.8125rem] leading-4 text-subtle">
              {current.source?.icon && <span className="grid size-3 place-items-center [&_svg]:size-3">{current.source.icon}</span>}
              <span>{current.source?.label}</span>
              {current.reference && <span className="ml-1">{current.reference}</span>}
            </p>
          </div>
        </motion.div>
        <dl key={`${current.id}-inputs`} className="flex gap-1.5 @max-[47rem]:flex-wrap">
          {columns.map((col, i) => (
            <motion.div
              key={col.key}
              className="flex h-[1.625rem] items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[0.8125rem] shadow-card"
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.25 + i * 0.07 }}
            >
              <dt className="text-subtle">{col.label}</dt>
              <dd className="font-medium text-fg">{current.inputs[col.key]?.display}</dd>
            </motion.div>
          ))}
        </dl>
      </div>

      <div role="table" aria-label={t.rulesTable(title)} className="mx-[0.8125rem] mt-3 overflow-hidden rounded-xl border border-line @max-[47rem]:overflow-x-auto">
        <div role="row" className="grid h-[2.875rem] items-center border-b border-line @max-[47rem]:min-w-[45rem]" style={{ gridTemplateColumns: cols }}>
          <span role="columnheader" className="pl-[0.8125rem] text-xs text-subtle" title={t.hitPolicy(hitPolicy)}>
            {hitPolicy[0]}
          </span>
          {columns.map((col) => (
            <span role="columnheader" key={col.key} className="text-[0.8125rem] leading-4">
              <span className="block font-medium text-fg">{col.label}</span>
              <span className="block text-xs text-subtle">{col.type}</span>
            </span>
          ))}
          <span role="columnheader" className="flex h-full items-center border-l border-line pl-2.5 text-[0.8125rem] font-medium text-fg">
            {t.decision}
          </span>
          <span role="columnheader" className="text-[0.8125rem] font-medium text-fg">
            {t.nextStep}
          </span>
        </div>
        {rules.map((rule, r) => {
          const active = r === frame.rule && !frame.matched;
          const matched = r === frame.rule && frame.matched;
          const failed = r < frame.rule;
          const skipped = frame.matched && r > frame.rule;
          return (
            <div
              role="row"
              key={r}
              aria-selected={matched || undefined}
              className={cn(
                "relative grid h-11 items-center border-b border-line transition-[background-color] duration-300 last:border-b-0 @max-[47rem]:min-w-[45rem]",
                active && "bg-[#1f2a42]",
                matched && "bg-[#263a30]",
              )}
              style={{ gridTemplateColumns: cols }}
            >
              {(active || matched) && (
                <span aria-hidden className={cn("absolute inset-y-0 left-0 w-0.5", matched ? "bg-success" : "bg-accent")} />
              )}
              <span
                role="cell"
                className={cn("pl-[0.8125rem] text-[0.8125rem] text-muted", skipped && "text-subtle", matched && "font-medium text-success", active && "text-fg-soft")}
              >
                {r + 1}
              </span>
              {columns.map((col, c) => {
                const cond = rule.when[col.key];
                const shown = failed ? (failAt[r] < 0 ? columns.length : failAt[r] + 1) : active || matched ? frame.checked : 0;
                const mark = c < shown ? !(failAt[r] === c) : null;
                return (
                  <span
                    role="cell"
                    key={col.key}
                    className={cn(
                      "flex items-center gap-2 text-sm text-fg-soft transition-colors duration-300",
                      failed && "text-muted",
                      skipped && "text-subtle",
                      (active || matched) && "text-fg",
                    )}
                  >
                    <ConditionText cond={cond} skipped={skipped} />
                    {mark !== null && (cond || !failed) && <Mark ok={mark} labels={t} />}
                  </span>
                );
              })}
              <span role="cell" className={cn("flex h-full items-center border-l border-line pl-2.5 transition-opacity duration-300", failed && "opacity-90")}>
                <motion.span key={matched ? "m" : "i"} initial={matched && !reduce ? { opacity: 0 } : false} animate={{ opacity: 1 }} className="flex">
                  <Outcome rule={rule} skipped={skipped} />
                </motion.span>
              </span>
              <span role="cell" className={cn("transition-opacity duration-300", failed && "opacity-50")}>
                <motion.span key={matched ? "m" : "i"} initial={matched && !reduce ? { opacity: 0 } : false} animate={{ opacity: 1 }} className="flex">
                  <NextStep rule={rule} skipped={skipped} />
                </motion.span>
              </span>
            </div>
          );
        })}
      </div>

      <footer className="mt-3 flex h-14 items-center justify-between border-t border-line pr-[0.8125rem] pl-[1.125rem] @max-[47rem]:h-auto @max-[47rem]:flex-wrap @max-[47rem]:gap-y-2 @max-[47rem]:py-3">
        <p aria-live="polite" className="flex items-center gap-2.5 text-[0.8125rem] text-subtle">
          {frame.matched ? (
            <motion.span
              key="res"
              className="flex items-center gap-2.5"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
            >
              <span>{t.rule(frame.rule + 1)}</span>
              <span aria-hidden className="text-faint">
                →
              </span>
              <Outcome rule={rules[frame.rule]} />
              <NextStep rule={rules[frame.rule]} />
            </motion.span>
          ) : frame.rule >= rules.length ? (
            <span>{t.noRuleMatched}</span>
          ) : (
            <span>{t.checking(frame.rule + 1, rules.length)}</span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <span id={recentId} className="text-[0.8125rem] text-subtle">
            {t.recent}
          </span>
          <div role="radiogroup" aria-labelledby={recentId} className="flex items-center gap-1.5">
            {cases.map((c) => {
              const on = c.id === current.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={c.name}
                  onClick={() => setCaseId(c.id)}
                  className={cn(
                    "rounded-full transition-[box-shadow,opacity,transform] duration-200 hover:opacity-100 active:scale-95",
                    on ? "shadow-[0_0_0_1.5px_var(--color-surface),0_0_0_3px_var(--color-accent)]" : "opacity-80",
                  )}
                >
                  <Avatar c={c} size={22} />
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </section>
  );
}
