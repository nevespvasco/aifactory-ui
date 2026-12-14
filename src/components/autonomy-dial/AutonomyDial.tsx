import { useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { useReducedMotion } from "motion/react";
import { LockKeyhole, LockKeyholeOpen, OctagonAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type AutonomyMode = "ask" | "risky" | "auto";
export type AutonomyRisk = "safe" | "risky" | "destructive";

export interface AutonomyAction {
  /** Stable id. */
  id: string;
  /** What the agent does. */
  label: string;
  /** Tool or integration mark. */
  icon?: ReactNode;
  /** `safe` actions run alone from "If risky" upwards; `risky`/`destructive` only in "Full auto". */
  risk: AutonomyRisk;
  /** Set to `false` to hide the lock toggle for this action. */
  lockable?: boolean;
}

export interface AutonomyModeOption {
  value: AutonomyMode;
  label: string;
}

/** Every UI text of the dial that is not a prop of its own (level names, group headings and title have props). Entries with values are functions. */
export interface AutonomyDialLabels {
  /** Accessible name of the level switch. */
  autonomyLevel: string;
  /** Tags of the actions that are not safe. */
  risk: Record<Exclude<AutonomyRisk, "safe">, string>;
  /** Accessible name of an action row. `risk` is the translated tag (none for safe actions), `group` the translated group heading. */
  row: (action: string, risk: string | undefined, group: string, locked: boolean) => string;
  /** Accessible name of the lock button while locked. */
  unlock: (action: string) => string;
  /** Accessible name of the lock button while unlocked. */
  lock: (action: string) => string;
  /** Tooltip of the lock button while locked. */
  lockedTitle: string;
  /** Tooltip of the lock button while unlocked. */
  lockTitle: string;
  /** What each level does, announced under the switch. */
  hint: Record<AutonomyMode, string>;
  /** Announced after every change: the level and how many actions fall in each group. */
  summary: (mode: string, auto: number, ask: number) => string;
  /** Row shown in place of an empty "runs on its own" group. */
  emptyAuto: string;
  /** Row shown in place of an empty "asks you first" group. */
  emptyAsk: string;
}

export interface AutonomyDialProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Agent name. */
  title: string;
  /** Line under the title. */
  description?: string;
  /** Icon next to the title. */
  icon?: ReactNode;
  /** Everything the agent can do. */
  actions: AutonomyAction[];
  /** Controlled autonomy level. */
  mode?: AutonomyMode;
  /** Initial level when uncontrolled. */
  defaultMode?: AutonomyMode;
  /** Called when the level changes. */
  onModeChange?: (mode: AutonomyMode) => void;
  /** Controlled ids of actions locked to "always ask". */
  lockedIds?: string[];
  /** Initially locked ids when uncontrolled. */
  defaultLockedIds?: string[];
  /** Called when a lock is toggled. */
  onLockedChange?: (ids: string[]) => void;
  /** Labels of the three levels. */
  modes?: AutonomyModeOption[];
  /** Heading of the autonomous group. */
  autoLabel?: string;
  /** Heading of the approval group. */
  askLabel?: string;
  /** Disables all controls. */
  disabled?: boolean;
  /** Override any UI text. */
  labels?: Partial<AutonomyDialLabels>;
}

const defaultLabels: AutonomyDialLabels = {
  autonomyLevel: "Autonomy",
  risk: { risky: "Risky", destructive: "Destructive" },
  row: (action, risk, group, locked) => `${action}${risk ? `, ${risk.toLowerCase()}` : ""}: ${group.toLowerCase()}${locked ? ", locked" : ""}`,
  unlock: (action) => `${action}: always asks – unlock`,
  lock: (action) => `Always ask before: ${action}`,
  lockedTitle: "Locked: always asks first",
  lockTitle: "Lock to always ask",
  hint: {
    ask: "Nothing happens without your OK",
    risky: "Safe actions run, risky ones wait for you",
    auto: "Everything runs, except what you locked",
  },
  summary: (mode, auto, ask) => `${mode}: ${auto} on its own, ${ask} ask first`,
  emptyAuto: "Every action waits for you",
  emptyAsk: "Nothing waits for you",
};

const defaultModes: AutonomyModeOption[] = [
  { value: "ask", label: "Always ask" },
  { value: "risky", label: "If risky" },
  { value: "auto", label: "Full auto" },
];

/** Whether an action runs without approval at a given level. */
export function runsOnItsOwn(action: AutonomyAction, mode: AutonomyMode, locked: boolean) {
  if (locked || mode === "ask") return false;
  if (mode === "auto") return true;
  return action.risk === "safe";
}

const riskTag: Record<Exclude<AutonomyRisk, "safe">, { cls: string; Icon: typeof LockKeyhole }> = {
  risky: { cls: "bg-[#fb6a00]/[0.14] text-[#ffb35c] light:text-[#9a5200]", Icon: TriangleAlert },
  destructive: { cls: "bg-[#ff3523]/[0.17] text-[#ff8a7a] light:bg-[#ff3523]/10 light:text-[#c43a1e]", Icon: OctagonAlert },
};

const MOVE_STAGGER_MS = 20;

const rollKeyframes =
  "@keyframes ui-autonomy-dial-roll-up{from{opacity:0;transform:translateY(11.2px)}to{opacity:1;transform:translateY(0)}}" +
  "@keyframes ui-autonomy-dial-roll-down{from{opacity:0;transform:translateY(-11.2px)}to{opacity:1;transform:translateY(0)}}";

function Count({ value }: { value: number }) {
  const [roll, setRoll] = useState<{ value: number; up: boolean | null }>({ value, up: null });
  if (roll.value !== value) setRoll({ value, up: value > roll.value });
  const changed = roll.up !== null;
  const up = roll.up;
  return (
    <span className="relative inline-flex size-[17.5px] min-w-[17.5px] items-center justify-center overflow-hidden rounded-[4.5px] bg-card text-[10.8px] font-medium leading-[13px] tabular-nums text-fg-soft ring-card">
      <style href="ui-autonomy-dial-roll" precedence="default">
        {rollKeyframes}
      </style>
      <span
        key={value}
        className={cn(
          changed &&
            (up
              ? "animate-[ui-autonomy-dial-roll-up_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both]"
              : "animate-[ui-autonomy-dial-roll-down_0.36s_cubic-bezier(0.32,0.72,0.24,1)_both]"),
          "motion-reduce:animate-none",
        )}
      >
        {value}
      </span>
    </span>
  );
}

/** Three-level autonomy switch that sorts an agent's actions into "runs on its own" and "asks you first". */
export function AutonomyDial({
  title,
  description,
  icon,
  actions,
  mode: modeProp,
  defaultMode = "risky",
  onModeChange,
  lockedIds: lockedProp,
  defaultLockedIds = [],
  onLockedChange,
  modes = defaultModes,
  autoLabel = "Runs on its own",
  askLabel = "Asks you first",
  disabled,
  labels: labelOverrides,
  className,
  ...props
}: AutonomyDialProps) {
  const text = {
    ...defaultLabels,
    ...labelOverrides,
    risk: { ...defaultLabels.risk, ...labelOverrides?.risk },
    hint: { ...defaultLabels.hint, ...labelOverrides?.hint },
  };
  const id = useId();
  const reduced = useReducedMotion();
  const [mode, setModeState] = useControllableState<AutonomyMode>({ value: modeProp, defaultValue: defaultMode, onChange: onModeChange });
  const [locked, setLocked] = useControllableState<string[]>({ value: lockedProp, defaultValue: defaultLockedIds, onChange: onLockedChange });
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const setMode = (v: string) => {
    if (!v) return; // keep one level selected
    setModeState(v as AutonomyMode);
  };
  const refocus = useRef<string | null>(null);
  const toggleLock = (actionId: string, button: HTMLElement) => {
    if (document.activeElement === button) refocus.current = actionId;
    setLocked((list) => (list.includes(actionId) ? list.filter((x) => x !== actionId) : [...list, actionId]));
  };

  const auto = actions.filter((a) => runsOnItsOwn(a, mode, locked.includes(a.id)));
  const ask = actions.filter((a) => !runsOnItsOwn(a, mode, locked.includes(a.id)));
  const listRef = useRef<HTMLDivElement>(null);
  const tops = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const prev = tops.current;
    const next = new Map<string, number>();
    const moving: [HTMLElement, number][] = [];
    const origin = list.getBoundingClientRect().top;
    for (const el of list.querySelectorAll<HTMLElement>("[data-action]")) {
      const top = el.getBoundingClientRect().top - origin - new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
      const was = prev.get(el.dataset.action!);
      next.set(el.dataset.action!, top);
      if (was !== undefined && Math.abs(was - top) > 0.5) moving.push([el, was - top]);
    }
    tops.current = next;
    const focusId = refocus.current;
    refocus.current = null;
    if (focusId && (!document.activeElement || document.activeElement === document.body)) list.querySelector<HTMLElement>(`[data-action="${focusId}"] button`)?.focus();
    if (reduced || !moving.length) return;
    for (const [el, dy] of moving) {
      el.style.transition = "none";
      el.style.transform = `translateY(${dy}px)`;
      el.style.zIndex = "1";
    }
    void list.offsetHeight;
    moving.forEach(([el], i) => {
      const d = `${i * MOVE_STAGGER_MS}ms`;
      el.style.transition = "";
      el.style.transitionDelay = `${d}, ${d}, 0s`;
      el.style.transform = "";
      el.style.zIndex = "";
    });
  });
  const modeLabel = modes.find((m) => m.value === mode)?.label ?? mode;

  const row = (a: AutonomyAction, group: string) => {
    const isLocked = locked.includes(a.id);
    const tag = a.risk === "safe" ? null : riskTag[a.risk];
    return (
      <li
        key={a.id}
        data-action={a.id}
        aria-description={text.row(a.label, a.risk === "safe" ? undefined : text.risk[a.risk], group, isLocked)}
        className="group/row relative mx-[11px] flex h-[32.5px] items-center gap-3 rounded-[6.5px] bg-card px-[6.5px] [transition:transform_420ms_cubic-bezier(0.4,0,0.2,1),z-index_420ms_cubic-bezier(0.4,0,0.2,1),background-color_0.16s_ease] hover:bg-white/4"
      >
        <span className="flex size-[17.5px] shrink-0 items-center justify-center text-[17.5px] text-fg" aria-hidden>
          {a.icon}
        </span>
        <span className="truncate text-[14.04px] leading-[17px] text-fg">{a.label}</span>
        {tag && (
          <span className={cn("-ml-[3px] inline-flex h-[19px] shrink-0 items-center gap-[3.5px] rounded-[4.5px] pl-1 pr-1.5 text-[11.88px] font-medium", tag.cls)}>
            <tag.Icon className="size-[13px]" strokeWidth={1.75} aria-hidden />
            {text.risk[a.risk as Exclude<AutonomyRisk, "safe">]}
          </span>
        )}
        {a.lockable !== false && (
          <button
            type="button"
            disabled={disabled}
            aria-pressed={isLocked}
            aria-label={isLocked ? text.unlock(a.label) : text.lock(a.label)}
            title={isLocked ? text.lockedTitle : text.lockTitle}
            onClick={(e) => toggleLock(a.id, e.currentTarget)}
            className={cn(
              "-mr-[1.5px] ml-auto flex size-[30px] shrink-0 items-center justify-center rounded-[6.5px] transition-[opacity,color,background-color] duration-[0.16s] ease-[ease]",
              "hover:bg-white/8 disabled:pointer-events-none",
              isLocked ? "text-white/50 light:text-black/60 opacity-100" : "text-white/50 light:text-black/60 opacity-0 hover:text-white/90 focus-visible:opacity-100 group-hover/row:opacity-100",
            )}
          >
            {isLocked ? <LockKeyhole className="size-[17.5px]" strokeWidth={1.5} /> : <LockKeyholeOpen className="size-[17.5px]" strokeWidth={1.5} />}
          </button>
        )}
      </li>
    );
  };

  const heading = (key: string, label: string, count: number, first?: boolean) => (
    <h4
      key={key}
      className={cn("mx-[17.5px] mb-1 flex items-start gap-1.5 text-[12.96px] font-normal leading-4 text-subtle", first ? "" : "mt-[14.5px]")}
    >
      {label} <Count value={count} />
    </h4>
  );
  const empty = (key: string, label: string) => (
    <li key={key} className="mx-[11px] flex h-[37px] items-center justify-center rounded-[6.5px] bg-white/4 px-[6.5px] text-center text-[12.96px] leading-4 text-subtle">
      {label}
    </li>
  );

  return (
    <section {...props} aria-labelledby={`${id}-title`} className={cn("relative w-[27rem] max-w-full", className)}>
      <div
        className="overflow-hidden rounded-[11px] bg-card ring-card transition-[height] duration-[0.42s] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
        style={{ height }}
      >
        <div ref={innerRef}>
          <div className="px-[17.5px] pb-[19.5px] pt-[19.5px]">
            <div className="flex items-center gap-3">
              {icon && <span className="ml-px flex size-[15px] shrink-0 items-center justify-center text-[#4fb0fe] [&_svg]:size-[15px]">{icon}</span>}
              <div className="min-w-0">
                <h3 id={`${id}-title`} className="truncate text-[14.04px] font-medium leading-[17px] text-white">{title}</h3>
                {description && <p className="mt-[2.5px] truncate text-[12.96px] leading-4 text-subtle">{description}</p>}
              </div>
            </div>
            <ToggleGroup.Root
              type="single"
              value={mode}
              onValueChange={setMode}
              disabled={disabled}
              aria-label={text.autonomyLevel}
              className="mt-[18.5px] grid gap-[9px]"
              style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}
            >
              {modes.map((m) => (
                <ToggleGroup.Item
                  key={m.value}
                  value={m.value}
                  className={cn(
                    "h-[26px] rounded-[6.5px] text-[12.96px] font-medium transition-[background-color,color,box-shadow] duration-[0.18s] ease-[ease]",
                    "bg-white/8 text-fg-soft hover:bg-white/11 hover:text-fg",
                    "data-[state=on]:bg-card data-[state=on]:text-white data-[state=on]:ring-card data-[state=on]:hover:bg-card data-[state=on]:hover:text-white",
                    "disabled:pointer-events-none disabled:opacity-45",
                  )}
                >
                  {m.label}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
            <span className="absolute mt-[2.5px] size-px overflow-hidden whitespace-nowrap text-[14.04px] leading-[17px] text-fg-soft" aria-live="polite">
              {text.hint[mode]}
            </span>
          </div>

          <div ref={listRef} className="border-t border-white/8 pb-[13px] pt-[15px]">
            {heading("auto-heading", autoLabel, auto.length, true)}
            <ul aria-label={autoLabel}>{auto.length ? auto.map((a) => row(a, autoLabel)) : empty("auto-empty", text.emptyAuto)}</ul>
            {heading("ask-heading", askLabel, ask.length)}
            <ul aria-label={askLabel}>{ask.length ? ask.map((a) => row(a, askLabel)) : empty("ask-empty", text.emptyAsk)}</ul>
          </div>
        </div>
      </div>
      <span className="absolute mt-[2px] size-px overflow-hidden whitespace-nowrap text-[14.04px] leading-[17px] text-fg-soft" aria-live="polite">
        {text.summary(modeLabel, auto.length, ask.length)}
      </span>
    </section>
  );
}
