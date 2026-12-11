/**
 * Shared pieces for the settings-* screens (batch scr4).
 * Reuses: screens/_layouts SettingsLayout, screens/settings-general (nav data), @/components/switch, radix-ui Select.
 */
import type { ReactNode } from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Switch } from "@/components/switch";
import { SettingsLayout, SettingsRow, type AppNavSection, type SettingsLayoutProps } from "../_layouts";
import { settingsGroups } from "../settings-general";

export { settingsGroups };

/**
 * Settings page frame with the standard navigation, search and signed-in user pre-wired. Nav item ids are the page
 * keys ("profile", "general", ...), separate from the labels; `shell` (see SettingsLayout) wires navigation and search.
 */
export function SettingsPage({
  activeKey,
  userName,
  title,
  groups = settingsGroups,
  ...rest
}: Omit<SettingsLayoutProps, "groups" | "activeKey"> & {
  activeKey: string;
  /** Signed-in user's name (overridden by `shell.user`). */
  userName: string;
  /** Navigation groups; defaults to the standard Personal / Workspace groups (`settingsGroups`). */
  groups?: AppNavSection[];
}) {
  return (
    <SettingsLayout
      groups={groups}
      activeKey={activeKey}
      searchPlaceholder="Search..."
      searchShortcut="⌘K"
      user={{ name: userName, initials: userName.split(" ").map((w) => w[0]).join("").slice(0, 2) }}
      contentWidth={737}
      title={title && <span className="block pt-[0.8125rem]">{title}</span>}
      {...rest}
    />
  );
}

export interface PickOption {
  value: string;
  label: string;
  icon?: ReactNode;
}

/** Compact dropdown used inside settings rows (Radix Select). */
export function PickSelect({
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  icon,
  className,
}: {
  options: PickOption[];
  /** Selected value (controlled). */
  value?: string;
  /** Initial value when uncontrolled; defaults to the first option. */
  defaultValue?: string;
  /** Called with the new value when the selection changes. */
  onValueChange?: (v: string) => void;
  /** Accessible name. */
  label: string;
  /** Leading glyph shown in the trigger when the option has none. */
  icon?: ReactNode;
  className?: string;
}) {
  const [cur, setCur] = useControllableState<string | undefined>({
    value,
    defaultValue: defaultValue ?? options[0]?.value,
    onChange: (v) => v !== undefined && onValueChange?.(v),
  });
  const sel = options.find((o) => o.value === cur);
  return (
    <SelectPrimitive.Root value={cur} onValueChange={setCur}>
      <SelectPrimitive.Trigger
        aria-label={label}
        className={cn(
          "flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-[0.875rem] text-fg outline-none transition-colors hover:bg-raised data-[placeholder]:text-[#909096] [&_svg]:shrink-0",
          className,
        )}
      >
        <span className="text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">{sel?.icon ?? icon}</span>
        <span className="flex-1 truncate text-left">
          <SelectPrimitive.Value placeholder={label} />
        </span>
        <ChevronDown className="size-3.5 text-faint" />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content position="popper" sideOffset={4} className="z-50 min-w-[var(--radix-select-trigger-width)] rounded-lg border border-line bg-overlay p-1 shadow-overlay">
          <SelectPrimitive.Viewport>
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                className="relative flex h-8 cursor-default select-none items-center gap-2 rounded-md pl-2 pr-8 text-[0.8125rem] text-fg-soft outline-none data-[highlighted]:bg-hover data-[highlighted]:text-fg"
              >
                {o.icon && <span className="text-muted [&_svg]:size-4">{o.icon}</span>}
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2">
                  <Check className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

/** SettingsRow whose control is a Switch. */
export function ToggleRow({
  label,
  hint,
  checked,
  defaultChecked,
  onCheckedChange,
  children,
  ariaLabel,
}: {
  label: ReactNode;
  /** Accessible name when `label` is not a plain string. */
  ariaLabel?: string;
  hint?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (v: boolean) => void;
  /** Extra content under the hint (link). */
  children?: ReactNode;
}) {
  return (
    <SettingsRow
      label={label}
      hint={
        <>
          {hint}
          {children}
        </>
      }
    >
      <Switch
        aria-label={ariaLabel ?? (typeof label === "string" ? label : undefined)}
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={onCheckedChange}
      />
    </SettingsRow>
  );
}
