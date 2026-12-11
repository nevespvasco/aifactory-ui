import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ProfileMenuItem {
  /** Unique id, passed to `onSelect`. */
  id: string;
  /** Row label. */
  label: string;
  /** Leading icon (18px). */
  icon?: ReactNode;
  /** Small highlighted badge on the right (e.g. "New"). */
  badge?: string;
  /** Disables the row. */
  disabled?: boolean;
}

export interface ProfileMenuSetup {
  /** Label of the progress block. */
  label: string;
  /** Completed steps. */
  completed: number;
  /** Total steps. */
  total: number;
  /** Prefix of the next-step row (e.g. "Next:"). */
  nextPrefix?: string;
  /** Description of the next step. */
  nextLabel?: string;
}

export interface ProfileMenuProps {
  /** Display name. */
  name: string;
  /** Email or secondary line. */
  email?: string;
  /** Custom avatar; defaults to a tinted person glyph. */
  avatar?: ReactNode;
  /** Menu rows. */
  items: ProfileMenuItem[];
  /** Fires with the item id when a row is activated. */
  onSelect?: (id: string) => void;
  /** Optional onboarding progress footer. */
  setup?: ProfileMenuSetup;
  /** Fires when the next-step row is activated. */
  onNextStep?: () => void;
  /** Class for the card. */
  className?: string;
}

/** Account card: identity header, menu rows and an onboarding progress footer. */
export function ProfileMenu({ name, email, avatar, items, onSelect, setup, onNextStep, className }: ProfileMenuProps) {
  const reduced = useReducedMotion();
  const listRef = useRef<HTMLDivElement>(null);
  const ratio = setup ? Math.min(1, Math.max(0, setup.completed / Math.max(1, setup.total))) : 0;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)") ?? []);
    const index = rows.indexOf(document.activeElement as HTMLButtonElement);
    let next = -1;
    if (event.key === "ArrowDown") next = (index + 1) % rows.length;
    else if (event.key === "ArrowUp") next = (index - 1 + rows.length) % rows.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = rows.length - 1;
    if (next < 0) return;
    event.preventDefault();
    rows[next]?.focus();
  };

  return (
    <div className={cn("w-[18.75rem] overflow-hidden rounded-[0.875rem] border border-line bg-[#1c1c1e] shadow-card", className)}>
      <div className="flex items-center gap-3 px-3.5 py-[0.875rem]">
        <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#222a35] text-[#5fafec]">
          {avatar ?? (
            <svg aria-hidden viewBox="0 0 24 24" className="size-[1.375rem] fill-current">
              <circle cx="12" cy="7.5" r="4" />
              <path d="M4.5 19.5a7.5 6.5 0 0 1 15 0c0 .8-.6 1.5-1.5 1.5H6c-.9 0-1.5-.7-1.5-1.5Z" />
            </svg>
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[0.9375rem] font-medium leading-5 text-fg">{name}</span>
          {email && <span className="block truncate text-[0.84375rem] leading-[1.125rem] text-[#7c7c82]">{email}</span>}
        </span>
      </div>

      <div
        ref={listRef}
        role="menu"
        aria-label={name}
        onKeyDown={onKeyDown}
        className="border-t border-line px-1.5 py-[0.3125rem]"
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => onSelect?.(item.id)}
            className={cn(
              "flex h-[2.28125rem] w-full items-center gap-[0.6875rem] rounded-md px-2 text-left text-[0.9375rem] text-[#e2e2e5]",
              "transition-colors duration-150 hover:bg-raised hover:text-fg focus-visible:bg-raised",
              "disabled:pointer-events-none disabled:opacity-45",
            )}
          >
            {item.icon && (
              <span className="flex size-[1.125rem] shrink-0 items-center justify-center text-[#85858a] [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">
                {item.icon}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.badge && (
              <span className="rounded-[0.3125rem] bg-danger-bg px-[0.4375rem] text-[0.8125rem] font-medium leading-5 text-danger">
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {setup && (
        <div className="border-t border-line px-3.5 pb-[0.4375rem] pt-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-muted">{setup.label}</span>
            <span className="tabular-nums text-subtle">
              {setup.completed}/{setup.total}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={setup.label}
            aria-valuemin={0}
            aria-valuemax={setup.total}
            aria-valuenow={setup.completed}
            className="mt-[0.5625rem] h-1 overflow-hidden rounded-full bg-[#323234]"
          >
            <motion.div
              className="h-full rounded-full bg-[#4cb0fc]"
              initial={reduced ? false : { width: 0 }}
              animate={{ width: `${ratio * 100}%` }}
              transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
            />
          </div>
          {setup.nextLabel && (
            <button
              type="button"
              onClick={onNextStep}
              className="group -mx-2 mt-2 flex h-8 w-[calc(100%+16px)] items-center gap-1 rounded-md px-2 text-left text-[0.9375rem] transition-colors duration-150 hover:bg-raised"
            >
              {setup.nextPrefix && <span className="text-subtle">{setup.nextPrefix}</span>}
              <span className="min-w-0 flex-1 truncate text-[#e2e2e5] group-hover:text-fg">{setup.nextLabel}</span>
              <ArrowRight
                aria-hidden
                className="size-4 stroke-[1.5] text-muted transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5"
              />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
