import { useId, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Lock, LockOpen, OctagonAlert, TriangleAlert } from "lucide-react";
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
  autonomyLevel: "Autonomy level",
  risk: { risky: "Risky", destructive: "Destructive" },
  row: (action, risk, group, locked) => `${action}${risk ? `, ${risk.toLowerCase()}` : ""}: ${group.toLowerCase()}${locked ? ", locked" : ""}`,
  unlock: (action) => `Unlock ${action}`,
  lock: (action) => `Always ask before: ${action}`,
  lockedTitle: "Locked: always asks first",
  lockTitle: "Lock to always ask",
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

const riskTag: Record<Exclude<AutonomyRisk, "safe">, { cls: string; Icon: typeof Lock }> = {
  risky: { cls: "bg-[#392620] text-[#ffb56b]", Icon: TriangleAlert },
  destructive: { cls: "bg-[#451f1e] text-[#fd8e85]", Icon: OctagonAlert },
};

function Count({ value }: { value: number }) {
  const reduced = useReducedMotion();
  return (
    <span className="relative inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center overflow-hidden rounded-[0.3125rem] border border-line px-1 text-[0.6875rem] font-medium tabular-nums text-[#ababad]">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={reduced ? false : { y: 9, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { y: -9, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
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
  const text = { ...defaultLabels, ...labelOverrides, risk: { ...defaultLabels.risk, ...labelOverrides?.risk } };
  const id = useId();
  const reduced = useReducedMotion();
  const [mode, setModeState] = useControllableState<AutonomyMode>({ value: modeProp, defaultValue: defaultMode, onChange: onModeChange });
  const [locked, setLocked] = useControllableState<string[]>({ value: lockedProp, defaultValue: defaultLockedIds, onChange: onLockedChange });

  const setMode = (v: string) => {
    if (!v) return; // keep one level selected
    setModeState(v as AutonomyMode);
  };
  const toggleLock = (actionId: string) => setLocked((list) => (list.includes(actionId) ? list.filter((x) => x !== actionId) : [...list, actionId]));

  const auto = actions.filter((a) => runsOnItsOwn(a, mode, locked.includes(a.id)));
  const ask = actions.filter((a) => !runsOnItsOwn(a, mode, locked.includes(a.id)));
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 420, damping: 38, mass: 0.9 };

  const row = (a: AutonomyAction, group: string) => {
    const isLocked = locked.includes(a.id);
    const tag = a.risk === "safe" ? null : riskTag[a.risk];
    return (
      <motion.li
        key={a.id}
        layout="position"
        transition={spring}
        aria-label={text.row(a.label, a.risk === "safe" ? undefined : text.risk[a.risk], group, isLocked)}
        className="group/row flex h-[2.025rem] items-center gap-3"
      >
        <span className="flex size-[1.125rem] shrink-0 items-center justify-center text-[1.125rem] text-fg" aria-hidden>
          {a.icon}
        </span>
        <span className="truncate text-[0.875rem] text-fg">{a.label}</span>
        {tag && (
          <span className={cn("-ml-[0.1875rem] inline-flex h-[1.1875rem] shrink-0 items-center gap-1 rounded-[0.3125rem] px-[0.3125rem] text-[0.75rem] font-medium", tag.cls)}>
            <tag.Icon className="size-[0.6875rem]" strokeWidth={1.75} aria-hidden />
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
            onClick={() => toggleLock(a.id)}
            className={cn(
              "ml-auto flex size-6 shrink-0 items-center justify-center rounded-sm text-[#77777b] transition-[opacity,color,background-color] duration-150 ease-out-quint",
              "hover:bg-raised hover:text-fg disabled:pointer-events-none",
              isLocked ? "opacity-100" : "opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100",
            )}
          >
            {isLocked ? <Lock className="size-[0.875rem]" strokeWidth={1.5} /> : <LockOpen className="size-[0.875rem]" strokeWidth={1.5} />}
          </button>
        )}
      </motion.li>
    );
  };

  return (
    <section
      {...props}
      aria-labelledby={`${id}-title`}
      className={cn("w-[27rem] max-w-full overflow-hidden rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      <div className="px-[1.0625rem] pb-[1.1875rem] pt-[1.125rem]">
        <div className="-ml-[0.1875rem] flex items-center gap-[0.75rem]">
          {icon && <span className="flex w-[1.125rem] shrink-0 justify-center text-[#47b1ff] [&_svg]:size-[0.9375rem]">{icon}</span>}
          <div className="min-w-0">
            <h3 id={`${id}-title`} className="truncate text-[0.875rem] font-medium leading-[1.1875rem] text-fg">{title}</h3>
            {description && <p className="truncate text-[0.78125rem] leading-[1.1875rem] text-[#8e8e90]">{description}</p>}
          </div>
        </div>
        <ToggleGroup.Root
          type="single"
          value={mode}
          onValueChange={setMode}
          disabled={disabled}
          aria-label={text.autonomyLevel}
          className="mt-[1rem] grid gap-2"
          style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}
        >
          {modes.map((m) => (
            <ToggleGroup.Item
              key={m.value}
              value={m.value}
              className={cn(
                "h-[1.625rem] rounded-[0.4375rem] border text-[0.8125rem] font-medium transition-[background-color,color,border-color,box-shadow] duration-200 ease-out-quint",
                "border-transparent bg-[#2d2d2f] text-[#bbbbbd] hover:bg-[#353537] hover:text-fg",
                "data-[state=on]:border-line data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-white data-[state=on]:shadow-card",
                "disabled:pointer-events-none disabled:opacity-45",
              )}
            >
              {m.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>

      <LayoutGroup id={id}>
        <ul className="border-t border-line px-[1.0625rem] pb-[0.8125rem] pt-[0.875rem]" aria-live="polite">
          <motion.li layout="position" transition={spring} className="flex h-5 items-center gap-[0.4375rem] text-[0.8125rem] text-[#8f8f91]">
            {autoLabel} <Count value={auto.length} />
          </motion.li>
          <li aria-hidden className="h-[0.1875rem]" />
          {auto.map((a) => row(a, autoLabel))}
          <motion.li
            layout="position"
            transition={spring}
            className="mt-[0.875rem] flex h-5 items-center gap-[0.4375rem] text-[0.8125rem] text-[#8f8f91]"
          >
            {askLabel} <Count value={ask.length} />
          </motion.li>
          <motion.li layout="position" transition={spring} aria-hidden className="h-[0.1875rem]" />
          {ask.map((a) => row(a, askLabel))}
        </ul>
      </LayoutGroup>
    </section>
  );
}
