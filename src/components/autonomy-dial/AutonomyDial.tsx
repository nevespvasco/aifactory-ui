import { useId, useState, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Lock, LockOpen, OctagonAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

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

export interface AutonomyDialProps {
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
  className?: string;
}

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

const riskTag: Record<Exclude<AutonomyRisk, "safe">, { cls: string; label: string; Icon: typeof Lock }> = {
  risky: { cls: "bg-[#392620] text-[#ffb56b]", label: "Risky", Icon: TriangleAlert },
  destructive: { cls: "bg-[#451f1e] text-[#fd8e85]", label: "Destructive", Icon: OctagonAlert },
};

function Count({ value }: { value: number }) {
  const reduced = useReducedMotion();
  return (
    <span className="relative inline-flex h-[18px] min-w-[18px] items-center justify-center overflow-hidden rounded-[5px] border border-line px-1 text-[11px] font-medium tabular-nums text-[#ababad]">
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
  className,
}: AutonomyDialProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const [modeInner, setModeInner] = useState(defaultMode);
  const [lockedInner, setLockedInner] = useState(defaultLockedIds);
  const mode = modeProp ?? modeInner;
  const locked = lockedProp ?? lockedInner;

  const setMode = (v: string) => {
    if (!v) return; // keep one level selected
    setModeInner(v as AutonomyMode);
    onModeChange?.(v as AutonomyMode);
  };
  const toggleLock = (actionId: string) => {
    const next = locked.includes(actionId) ? locked.filter((x) => x !== actionId) : [...locked, actionId];
    setLockedInner(next);
    onLockedChange?.(next);
  };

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
        aria-label={`${a.label}${tag ? `, ${tag.label.toLowerCase()}` : ""}: ${group.toLowerCase()}${isLocked ? ", locked" : ""}`}
        className="group/row flex h-[32.4px] items-center gap-3"
      >
        <span className="flex size-[18px] shrink-0 items-center justify-center text-[18px] text-fg" aria-hidden>
          {a.icon}
        </span>
        <span className="truncate text-[14px] text-fg">{a.label}</span>
        {tag && (
          <span className={cn("-ml-[3px] inline-flex h-[19px] shrink-0 items-center gap-1 rounded-[5px] px-[5px] text-[12px] font-medium", tag.cls)}>
            <tag.Icon className="size-[11px]" strokeWidth={1.75} aria-hidden />
            {tag.label}
          </span>
        )}
        {a.lockable !== false && (
          <button
            type="button"
            disabled={disabled}
            aria-pressed={isLocked}
            aria-label={isLocked ? `Unlock ${a.label}` : `Always ask before: ${a.label}`}
            title={isLocked ? "Locked: always asks first" : "Lock to always ask"}
            onClick={() => toggleLock(a.id)}
            className={cn(
              "ml-auto flex size-6 shrink-0 items-center justify-center rounded-sm text-[#77777b] transition-[opacity,color,background-color] duration-150 ease-out-quint",
              "hover:bg-raised hover:text-fg disabled:pointer-events-none",
              isLocked ? "opacity-100" : "opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100",
            )}
          >
            {isLocked ? <Lock className="size-[14px]" strokeWidth={1.5} /> : <LockOpen className="size-[14px]" strokeWidth={1.5} />}
          </button>
        )}
      </motion.li>
    );
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("w-[432px] max-w-full overflow-hidden rounded-[14px] border border-line bg-[#1c1c1e] shadow-card", className)}
    >
      <div className="px-[17px] pb-[19px] pt-[18px]">
        <div className="-ml-[3px] flex items-center gap-[12px]">
          {icon && <span className="flex w-[18px] shrink-0 justify-center text-[#47b1ff] [&_svg]:size-[15px]">{icon}</span>}
          <div className="min-w-0">
            <h3 id={`${id}-title`} className="truncate text-[14px] font-medium leading-[19px] text-fg">{title}</h3>
            {description && <p className="truncate text-[12.5px] leading-[19px] text-[#8e8e90]">{description}</p>}
          </div>
        </div>
        <ToggleGroup.Root
          type="single"
          value={mode}
          onValueChange={setMode}
          disabled={disabled}
          aria-label="Autonomy level"
          className="mt-[16px] grid gap-2"
          style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}
        >
          {modes.map((m) => (
            <ToggleGroup.Item
              key={m.value}
              value={m.value}
              className={cn(
                "h-[26px] rounded-[7px] border text-[13px] font-medium transition-[background-color,color,border-color,box-shadow] duration-200 ease-out-quint",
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
        <ul className="border-t border-line px-[17px] pb-[13px] pt-[14px]" aria-live="polite">
          <motion.li layout="position" transition={spring} className="flex h-5 items-center gap-[7px] text-[13px] text-[#8f8f91]">
            {autoLabel} <Count value={auto.length} />
          </motion.li>
          <li aria-hidden className="h-[3px]" />
          {auto.map((a) => row(a, autoLabel))}
          <motion.li
            layout="position"
            transition={spring}
            className="mt-[14px] flex h-5 items-center gap-[7px] text-[13px] text-[#8f8f91]"
          >
            {askLabel} <Count value={ask.length} />
          </motion.li>
          <motion.li layout="position" transition={spring} aria-hidden className="h-[3px]" />
          {ask.map((a) => row(a, askLabel))}
        </ul>
      </LayoutGroup>
    </section>
  );
}
