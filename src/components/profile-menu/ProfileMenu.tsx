import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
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
  /** Translatable copy. */
  labels?: {
    /** Accessible name of the menu. */
    menu?: string;
  };
  /** Class for the card. */
  className?: string;
}

/** Account card: identity header, menu rows and an onboarding progress footer. */
export function ProfileMenu({
  name,
  email,
  avatar,
  items,
  onSelect,
  setup,
  onNextStep,
  labels,
  className,
}: ProfileMenuProps) {
  const menuLabel = labels?.menu ?? "Account";
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const listRef = useRef<HTMLDivElement>(null);
  const ratio = setup
    ? Math.min(1, Math.max(0, setup.completed / Math.max(1, setup.total)))
    : 0;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rows = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>(
        "[role=menuitem]:not(:disabled)",
      ) ?? [],
    );
    const index = rows.indexOf(document.activeElement as HTMLButtonElement);
    let next = -1;
    if (event.key === "ArrowDown") next = (index + 1) % rows.length;
    else if (event.key === "ArrowUp")
      next = (index - 1 + rows.length) % rows.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = rows.length - 1;
    if (next < 0) return;
    event.preventDefault();
    rows[next]?.focus();
  };

  return (
    <div
      className={cn(
        "w-[299px] max-w-full relative overflow-hidden rounded-[11.5px] bg-surface ring-card before:absolute before:inset-x-0 before:top-[67.5px] before:h-px before:bg-white/8",
        !setup && "pb-[6.5px]",
        className,
      )}
    >
      <div className="flex items-start gap-[11px] px-[14px] pb-[18px] pt-[16px]">
        <span className="flex size-[37px] shrink-0 items-center justify-center overflow-hidden rounded-full text-[#4fb0fe]">
          {avatar ?? (
            <svg aria-hidden viewBox="0 0 37 37" className="size-[37px]">
              <circle
                cx="18.5"
                cy="18.5"
                r="18.5"
                fill="currentColor"
                fillOpacity="0.16"
              />
              <circle cx="18.5" cy="15" r="4.2" fill="currentColor" />
              <path
                d="M8.5 29.5c1.2-5 5.2-7.5 10-7.5s8.8 2.5 10 7.5a18.5 18.5 0 0 1-20 0Z"
                fill="currentColor"
              />
            </svg>
          )}
        </span>
        <span className="min-w-0 pt-px">
          <span className="mb-1 block truncate text-[15px] font-medium leading-[18px] text-white">
            {name}
          </span>
          {email && (
            <span className="block truncate text-[14px] leading-4 text-muted">
              {email}
            </span>
          )}
        </span>
      </div>

      <div>
        <div
          ref={listRef}
          role="menu"
          aria-label={menuLabel}
          onKeyDown={onKeyDown}
          className="mx-[4.5px]"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => onSelect?.(item.id)}
              className={cn(
                "group flex h-[36.75px] w-full items-center gap-[11px] rounded-lg pr-2 pl-[9.5px] text-left text-[15px] text-fg",
                "transition-colors duration-60 hover:bg-fill focus:bg-fill focus:duration-140",
                "disabled:pointer-events-none disabled:opacity-45",
              )}
            >
              {item.icon && (
                <span className="flex size-[18.5px] shrink-0 items-center justify-center text-muted transition-colors duration-140 ease-[ease] group-hover:text-fg group-focus:text-fg [&_svg]:size-[18.5px] [&_svg]:stroke-[1.5]">
                  {item.icon}
                </span>
              )}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.badge && (
                <span className="rounded-[6px] bg-[#ff6b5f]/14 px-[7px] py-[1.5px] text-[12.5px] font-medium leading-[15px] text-[#ff8a7a]">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {setup && (
        <div className="mt-[4.5px] border-t border-white/8 px-[14px] pb-[6.5px] pt-[13.5px]">
          <div className="flex items-center justify-between text-[14px] leading-4">
            <span className="font-medium text-fg-soft">{setup.label}</span>
            <span className="tabular-nums text-muted">
              {setup.completed}/{setup.total}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={setup.label}
            aria-valuemin={0}
            aria-valuemax={setup.total}
            aria-valuenow={setup.completed}
            className="mt-[11px] h-[4.5px] overflow-hidden rounded-[2.5px] bg-white/10"
          >
            <div
              className="h-full origin-left rounded-[1.5px] bg-[#4fb0fe] transition-[scale] duration-900 delay-150 ease-out-quint"
              style={{ scale: `${mounted ? ratio : 0} 1` }}
            />
          </div>
          {setup.nextLabel && (
            <button
              type="button"
              onClick={onNextStep}
              className="group -mx-[9.5px] mt-[6.5px] flex h-8 w-[calc(100%+19px)] items-center gap-1 rounded-lg px-[9.5px] text-left text-[15px] transition-colors duration-140 hover:bg-white/4"
            >
              {setup.nextPrefix && (
                <span className="text-muted">{setup.nextPrefix}</span>
              )}
              <span className="min-w-0 flex-1 truncate text-fg">
                {setup.nextLabel}
              </span>
              <ArrowRight
                aria-hidden
                className="size-[18.5px] stroke-[1.5] text-muted [transition:transform_0.2s_var(--ease-out-quint),color_0.14s_ease] group-hover:text-fg group-hover:[transform:translateX(2px)]"
              />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
