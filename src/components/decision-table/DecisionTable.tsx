import { useId, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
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
  /** Column width in px; columns without one share the free space. */
  width?: number;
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

export type DecisionRuleState = "pending" | "failed" | "matched";

/** Every piece of UI text, so the table can be translated. Entries with numbers are functions. */
export interface DecisionTableLabels {
  /** Hit policy shown when `hitPolicy` is not set. */
  first: string;
  /** Rule count in the header, e.g. "5 rules". */
  rules: (count: number) => string;
  /** Accessible name of the hit-policy column header. */
  hitPolicy: (policy: string) => string;
  /** Accessible name of the whole component; `title` is the table title. */
  region: (title: string) => string;
  /** Accessible name of the rules table; `title` is the table title. */
  rulesTable: (title: string) => string;
  /** Accessible name of a rule row. */
  ruleRow: (position: number, state: DecisionRuleState) => string;
  /** Heading of the decision column. */
  decision: string;
  /** Heading of the next-step column. */
  nextStep: string;
  /** Accessible name of a passed cell's mark. */
  passes: string;
  /** Accessible name of a failed cell's mark. */
  fails: string;
  /** Result line prefix, e.g. "Rule 2". */
  rule: (position: number) => string;
  /** Progress line while rules are checked. */
  checking: (position: number, total: number) => string;
  /** Screen-reader status while rules are checked. */
  checkingStatus: (position: number, total: number) => string;
  /** Screen-reader status once a rule matched. */
  ruleMatched: (position: number) => string;
  /** Result line when no rule matched. */
  noRuleMatched: string;
  /** Caption of the case picker. */
  recent: string;
  /** Accessible name of a case in the picker. */
  checkAgain: (name: string) => string;
}

const defaultLabels: DecisionTableLabels = {
  first: "First",
  rules: (n) => `${n} rules`,
  hitPolicy: (policy) => `Hit policy ${policy}`,
  region: (title) => `Decision table: ${title}`,
  rulesTable: (title) => title,
  ruleRow: (n, state) => (state === "matched" ? `Rule ${n}, matched` : state === "failed" ? `Rule ${n}, did not match` : `Rule ${n}`),
  decision: "Decision",
  nextStep: "Next step",
  passes: "true",
  fails: "false",
  rule: (n) => `Rule ${n}`,
  checking: (n, total) => `Checking rule ${n} of ${total}…`,
  checkingStatus: (n, total) => `Checking rule ${n} of ${total}`,
  ruleMatched: (n) => `Rule ${n} matched`,
  noRuleMatched: "No rule matched",
  recent: "Recent",
  checkAgain: (name) => `Check ${name} again`,
};

const EMPTY_CASE: DecisionCase = { id: "", name: "", inputs: {} };

export interface DecisionTableProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Table name. */
  title: string;
  /** Version chip next to the title. */
  version?: string;
  /** Glyph before the title; an animated pixel grid when omitted. */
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
  /** Time from showing a case to checking its first rule, ms. */
  startMs?: number;
  /** Time from starting a rule that fails to checking the next rule, ms (at least one `cellMs` after the failed cell). */
  ruleMs?: number;
  /** Time from the last passed cell to showing the result, ms. */
  resultMs?: number;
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

function ConditionText({ cond, failed }: { cond: DecisionCondition | undefined; failed?: boolean }) {
  if (!cond) return <span className="text-[13px] text-faint">–</span>;
  if (cond.op === "in")
    return (
      <span className={cn("flex gap-[3px]", failed && "opacity-50")}>
        {cond.value.map((v) => (
          <span key={v} className="rounded-[5px] bg-white/7 px-[5px] light:bg-white/4 text-[11.5px] leading-[18px] whitespace-nowrap text-fg">
            {v}
          </span>
        ))}
      </span>
    );
  const text = cond.op === "between" ? `[${cond.value[0]}..${cond.value[1]}]` : `${{ ">": ">", ">=": "≥", "<": "<", "<=": "≤" }[cond.op]} ${cond.value}`;
  return <span className={cn("text-[13px] leading-5 whitespace-nowrap text-fg", failed && "opacity-50")}>{text}</span>;
}

const tones: Record<DecisionTone, string> = {
  success: "bg-[#5fc88a]/18 text-[#72cf98] light:text-[#377450]",
  warning: "bg-[#e8b000]/18 text-[#ebb91f] light:text-[#916e00]",
  danger: "bg-[#e5484d]/18 text-[#ea6d71] light:text-[#bc3c3e]",
  neutral: "bg-white/7 text-white/62",
};

const POP = "animate-[ui-pop_0.42s_var(--ease-grow)_0.16s_both] [--pop-from:0.6] motion-reduce:animate-none";

function Mark({ ok, labels }: { ok: boolean; labels: DecisionTableLabels }) {
  return (
    <span
      role="img"
      aria-label={ok ? labels.passes : labels.fails}
      className={cn(
        "grid size-4 shrink-0 animate-[ui-pop_0.26s_var(--ease-grow)_both] place-items-center rounded-[50%] [--pop-from:0.6] motion-reduce:animate-none",
        ok ? "bg-[#5fc88a]/18 text-[#72cf98]" : "bg-[#e5484d]/18 text-[#ea6d71] light:bg-[#e5484d]/11",
      )}
    >
      {ok ? <Check className="size-2.5" strokeWidth={3} /> : <X className="size-[9px]" strokeWidth={3} />}
    </span>
  );
}

function Outcome({ rule, pop }: { rule: DecisionRule; pop?: boolean }) {
  return (
    <span className={cn("inline-flex h-6 items-center rounded-[6px] px-2 text-[12px] font-medium whitespace-nowrap", tones[rule.decision.tone], pop && POP)}>
      <span>{rule.decision.label}</span>
    </span>
  );
}

function NextStep({ rule, pop }: { rule: DecisionRule; pop?: boolean }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 pr-2 pl-[3px] text-[12px] whitespace-nowrap text-fg", pop && POP)}>
      {rule.next.icon && (
        <span className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-[#fff] [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.06)] [&_svg]:size-3">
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

function Avatar({ c, size, className }: { c: DecisionCase; size: number; className?: string }) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-[50%] bg-white/7 [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08)] light:bg-white/4", className)}
      style={{ width: size, height: size }}
    >
      {c.avatarSrc ? (
        <img src={c.avatarSrc} alt="" className="size-full rounded-[50%] object-cover" />
      ) : (
        <span aria-hidden className="font-medium text-fg" style={{ fontSize: size * 0.38 }}>
          {initials(c.name)}
        </span>
      )}
    </span>
  );
}

function PixelGlyph({ busy }: { busy: boolean }) {
  return (
    <span aria-hidden className="grid size-3 shrink-0 grid-cols-3 gap-[1.5px]">
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className={cn(
            "size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#156de4]/85",
            busy && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
            (i === 3 || i === 5) && "opacity-0",
          )}
          style={{ animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` }}
        />
      ))}
    </span>
  );
}

interface Frame {
  /** Rule being checked or matched; -1 before the first, `rules.length` when none matched. */
  rule: number;
  /** Column being checked (highlighted), -1 for none. */
  checking: number;
  /** Cells of `rule` that show their mark. */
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
  cellMs = 72,
  holdMs = 2800,
  startMs = 260,
  ruleMs = 352,
  resultMs = 347,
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
    const frames: Frame[] = [{ rule: -1, checking: -1, checked: 0, matched: false, delay: startMs }];
    const failAt: number[] = [];
    let match = -1;
    for (let r = 0; r < rules.length && match < 0; r++) {
      frames.push({ rule: r, checking: 0, checked: 0, matched: false, delay: cellMs });
      let fail = -1;
      for (let c = 0; c < columns.length; c++) {
        const ok = test(rules[r].when[columns[c].key], current.inputs[columns[c].key]?.value);
        const last = c === columns.length - 1;
        if (!ok) {
          fail = c;
          frames.push({ rule: r, checking: -1, checked: c + 1, matched: false, delay: Math.max(ruleMs - (c + 1) * cellMs, cellMs) });
          break;
        }
        frames.push({ rule: r, checking: last ? -1 : c + 1, checked: c + 1, matched: false, delay: last ? resultMs : cellMs });
      }
      failAt.push(fail);
      if (fail < 0) {
        match = r;
        frames.push({ rule: r, checking: -1, checked: columns.length, matched: true, delay: holdMs });
      }
    }
    if (match < 0) frames.push({ rule: rules.length, checking: -1, checked: 0, matched: false, delay: holdMs });
    return { frames, failAt, match };
  }, [rules, columns, current, cellMs, holdMs, startMs, ruleMs, resultMs]);

  const instant = !animate || !!reduce;
  const initial = instant ? frames.length - 1 : 0;
  const [run, setRun] = useState({ frames, step: initial });
  if (run.frames !== frames || (instant && run.step !== frames.length - 1)) setRun({ frames, step: initial });
  const step = run.frames === frames ? run.step : initial;
  const at = useMemo(() => frames.reduce<number[]>((a, f) => [...a, a[a.length - 1] + f.delay], [0]), [frames]);
  const startedAt = useRef(0);

  const frame = frames[Math.min(step, frames.length - 1)];
  const finished = step >= frames.length - 1;

  useLayoutEffect(() => {
    if (finished) {
      onResult?.(match, current.id);
      if (!autoCycle || caseIdProp !== undefined || cases.length < 2) return;
      const timer = setTimeout(() => {
        const next = cases[(cases.findIndex((c) => c.id === current.id) + 1) % cases.length];
        setCaseId(next.id);
      }, frame.delay);
      return () => clearTimeout(timer);
    }
    if (step === 0) startedAt.current = performance.now();
    const wait = Math.max(0, at[step + 1] - (performance.now() - startedAt.current));
    const timer = setTimeout(() => setRun((r) => (r.frames === frames ? { frames, step: step + 1 } : r)), wait);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, finished, frames, autoCycle, caseIdProp]);

  const cols = `34px ${columns.map((c) => (c.width ? `${c.width}px` : "minmax(80px,1fr)")).join(" ")} 98.5px minmax(118.5px,1fr)`;
  const shownRule = Math.min(Math.max(frame.rule, 0), rules.length - 1) + 1;
  const noMatch = frame.rule >= rules.length;
  const status = frame.matched ? t.ruleMatched(frame.rule + 1) : noMatch ? t.noRuleMatched : t.checkingStatus(shownRule, rules.length);
  const divider = "relative before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-white/8";

  return (
    <section
      {...rest}
      aria-label={t.region(title)}
      className={cn(
        "@container w-[47.25rem] max-w-full overflow-x-auto overflow-y-hidden rounded-2xl bg-surface tabular-nums [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_8px_24px_-8px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_-1px_rgb(0_0_0/0.06),0_6px_20px_-6px_rgb(0_0_0/0.08)]",
        className,
      )}
    >
      <header className="flex h-[50px] items-center gap-2.5 pt-0.5 pr-4 pl-5 @max-[47rem]:h-auto @max-[47rem]:flex-wrap @max-[47rem]:py-2">
        {icon ? <span className="grid size-3 place-items-center text-[#4d8dff] [&_svg]:size-3">{icon}</span> : <PixelGlyph busy={!frame.matched && !noMatch} />}
        <h3 className="text-[13px] font-medium text-white">{title}</h3>
        {version && <span className="-ml-0.5 rounded-[5px] bg-white/7 px-1.5 text-[11.5px] leading-5 text-white/62">{version}</span>}
        <span className="-mr-0.5 ml-auto text-[12px] text-muted">{t.rules(rules.length)}</span>
        <span className="flex h-6 items-center gap-1.5 rounded-[7px] pr-2 pl-[3px] text-[12px] text-white/62 ring-card-soft">
          <b className="grid size-[18px] place-items-center rounded-[5px] bg-white text-[11px] font-semibold text-surface">{hitPolicy[0]}</b>
          {hitPolicy}
        </span>
      </header>

      <div className="mx-3.5 flex h-16 items-center gap-4 rounded-xl bg-white/4 px-3 ring-inset-soft @max-[47rem]:h-auto @max-[47rem]:flex-wrap @max-[47rem]:py-3">
        <div
          key={current.id}
          className="flex shrink-0 animate-[ui-in_0.36s_var(--ease-grow)_both] items-center gap-2.5 [--in-y:-4px] motion-reduce:animate-none"
        >
          <Avatar c={current} size={32} />
          <div className="min-w-0">
            <b className="block truncate text-[13px] leading-4 font-medium text-white">{current.name}</b>
            <span className="flex h-4 items-center gap-[5px] text-[12px] text-muted">
              {current.source?.icon && <span className="grid size-[13px] place-items-center [&_svg]:size-[13px]">{current.source.icon}</span>}
              {current.source && <span>{current.source.label}</span>}
              {current.reference && <span className="ml-[3px]">{current.reference}</span>}
            </span>
          </div>
        </div>
        <div
          key={`${current.id}-inputs`}
          className="flex min-w-0 flex-1 animate-[ui-in_0.36s_var(--ease-grow)_0.08s_both] justify-end gap-1.5 [--in-y:-4px] motion-reduce:animate-none @max-[47rem]:flex-wrap @max-[47rem]:justify-start"
        >
          {columns.map((col, c) => (
            <span
              key={col.key}
              className={cn(
                "flex h-[26px] shrink-0 items-center gap-1.5 rounded-[7px] px-[9px] text-[12px] whitespace-nowrap transition-[background-color,box-shadow] duration-200",
                frame.checking === c ? "bg-[#4d8dff]/12 [box-shadow:0_0_0_1px_rgb(77_141_255/0.4),0_0_0_0_transparent]" : "bg-surface ring-card-soft",
              )}
            >
              <span className="text-muted">{col.label}</span>
              <b className="font-medium text-white">{current.inputs[col.key]?.display}</b>
            </span>
          ))}
        </div>
      </div>

      <div className="mx-3.5 mt-3 overflow-hidden rounded-xl bg-surface ring-card-soft @max-[47rem]:overflow-x-auto">
        <div role="table" aria-label={t.rulesTable(title)}>
          <div role="row" className="grid h-12 border-b border-white/8 bg-surface @max-[47rem]:min-w-[45.5rem]" style={{ gridTemplateColumns: cols }}>
            <span role="columnheader" aria-label={t.hitPolicy(hitPolicy)} className="self-center text-center text-[11.5px] font-medium text-muted">
              {hitPolicy[0]}
            </span>
            {columns.map((col, c) => (
              <span role="columnheader" key={col.key} className="pt-[7.5px] pl-2.5">
                <b className={cn("block text-[12.5px] leading-[15px] font-medium transition-colors duration-200", frame.checking === c ? "text-[#8ab4ff]" : "text-white")}>
                  {col.label}
                </b>
                <span className="mt-0.5 block text-[11px] leading-[14px] text-muted">{col.type}</span>
              </span>
            ))}
            <span role="columnheader" className={cn("flex items-center pl-[11px]", divider)}>
              <b className="text-[12.5px] font-medium text-white">{t.decision}</b>
            </span>
            <span role="columnheader" className="flex items-center pl-2.5">
              <b className="text-[12.5px] font-medium text-white">{t.nextStep}</b>
            </span>
          </div>
          {rules.map((rule, r) => {
            const active = r === frame.rule && !frame.matched;
            const matched = r === frame.rule && frame.matched;
            const failed = r < frame.rule;
            const after = frame.matched && r > frame.rule;
            const shown = failed ? (failAt[r] < 0 ? columns.length : failAt[r] + 1) : active || matched ? frame.checked : 0;
            return (
              <div
                role="row"
                key={r}
                aria-label={t.ruleRow(r + 1, matched ? "matched" : failed ? "failed" : "pending")}
                className={cn(
                  "relative grid h-11 [transition:background-color_0.24s_ease,opacity_0.32s_ease] @max-[47rem]:min-w-[45.5rem]",
                  r > 0 && "border-t border-white/8",
                  active && "bg-[#4d8dff]/12",
                  matched && "bg-[#5fc88a]/18 before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-[#5fc88a]",
                  after && "opacity-40",
                )}
                style={{ gridTemplateColumns: cols }}
              >
                <span role="cell" className={cn("self-center text-center text-[12px] text-muted", matched && "font-semibold text-[#72cf98] light:text-[#377450]")}>
                  {r + 1}
                </span>
                {columns.map((col, c) => {
                  const cond = rule.when[col.key];
                  const mark = c < shown ? failAt[r] !== c : null;
                  return (
                    <span role="cell" key={col.key} className={cn("flex items-center gap-2 pl-2.5", failed && "opacity-55")}>
                      <ConditionText cond={cond} failed={mark === false} />
                      {mark !== null && <Mark ok={mark} labels={t} />}
                    </span>
                  );
                })}
                <span role="cell" className={cn("flex items-center pl-[11px]", divider, failed && "opacity-55")}>
                  <Outcome rule={rule} pop={matched} />
                </span>
                <span role="cell" className={cn("flex items-center pl-2.5", failed && "opacity-55")}>
                  <NextStep rule={rule} pop={matched} />
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <footer className="mt-3 flex h-14 items-center justify-between gap-3 border-t border-white/8 pr-3.5 pl-[18px] @max-[47rem]:h-auto @max-[47rem]:flex-wrap @max-[47rem]:py-3">
        <div className="relative flex min-w-0 items-center text-[13px] text-white/62">
          {frame.matched ? (
            <span
              key={`${current.id}-${frame.rule}`}
              className="flex animate-[ui-in_0.36s_var(--ease-grow)_both] items-center gap-2 [--in-y:-4px] motion-reduce:animate-none"
            >
              <span className="text-[12.5px] text-muted">{t.rule(frame.rule + 1)}</span>
              <span aria-hidden className="text-faint">
                →
              </span>
              <Outcome rule={rules[frame.rule]} />
              <NextStep rule={rules[frame.rule]} />
            </span>
          ) : (
            <span className="text-[12.5px] text-muted">{noMatch ? t.noRuleMatched : t.checking(shownRule, rules.length)}</span>
          )}
          <span aria-live="polite" className="sr-only m-0">
            {status}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span id={recentId} className="text-[12.5px] text-muted">
            {t.recent}
          </span>
          <div className="flex items-center gap-1.5">
            {cases.map((c) => {
              const on = c.id === current.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={t.checkAgain(c.name)}
                  aria-pressed={on}
                  aria-describedby={recentId}
                  onClick={() => setCaseId(c.id)}
                  className={cn(
                    "rounded-full transition-opacity duration-160 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8dff]",
                    on ? "opacity-100" : "opacity-55",
                  )}
                >
                  <Avatar c={c} size={22} className={on ? "[box-shadow:0_0_0_1.5px_var(--color-surface),0_0_0_3px_rgb(77_141_255/0.85)] light:[box-shadow:0_0_0_1.5px_var(--color-surface),0_0_0_3px_rgb(0_96_226/0.78)]" : undefined} />
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </section>
  );
}
