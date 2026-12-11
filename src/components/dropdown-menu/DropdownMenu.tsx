import type { ReactNode } from "react";
import { DropdownMenu as Radix } from "radix-ui";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface DropdownMenuItem {
  type?: "item";
  /** Stable id, passed to `onSelect`. */
  id: string;
  /** Item text. */
  label: string;
  /** Leading icon (16px). */
  icon?: ReactNode;
  /** Keyboard hint at the right edge, e.g. "⌘R". */
  shortcut?: string;
  /** Destructive styling. */
  danger?: boolean;
  /** Non-interactive, dimmed. */
  disabled?: boolean;
  /** Nested entries; turns the item into a submenu trigger. */
  items?: DropdownMenuEntry[];
  /** Called when this item is chosen. */
  onSelect?: () => void;
}

export interface DropdownMenuCheckboxItem {
  type: "checkbox";
  id: string;
  label: string;
  icon?: ReactNode;
  /** Checked state (controlled by the parent). */
  checked: boolean;
  disabled?: boolean;
  /** Called with the next checked state. */
  onCheckedChange?: (checked: boolean) => void;
}

export interface DropdownMenuSeparator {
  type: "separator";
  id?: string;
}

export interface DropdownMenuLabel {
  type: "label";
  id?: string;
  label: string;
}

export type DropdownMenuEntry =
  | DropdownMenuItem
  | DropdownMenuCheckboxItem
  | DropdownMenuSeparator
  | DropdownMenuLabel;

export interface DropdownMenuProps {
  /** Menu entries, top to bottom. */
  items: DropdownMenuEntry[];
  /** The element that toggles the menu. Must be a single focusable element. */
  children: ReactNode;
  /** Called with the id of the chosen item (or toggled checkbox item). */
  onSelect?: (id: string) => void;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called when the menu opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Side of the trigger the menu appears on. */
  side?: "top" | "right" | "bottom" | "left";
  /** Alignment against the trigger. */
  align?: "start" | "center" | "end";
  /** Gap between trigger and menu in px. */
  sideOffset?: number;
  /** Disables the trigger. */
  disabled?: boolean;
  /** Class for the menu surface. */
  contentClassName?: string;
}

const surface =
  "z-50 min-w-[10.5rem] rounded-xl border border-line-strong bg-[#1f1f21] p-[0.21875rem] shadow-overlay " +
  "origin-[var(--radix-dropdown-menu-content-transform-origin)] data-[state=open]:animate-pop-in";

const itemClass =
  "relative flex h-[2.0625rem] cursor-default select-none items-center gap-[0.5625rem] rounded-lg pl-[0.625rem] pr-[0.6875rem] text-[0.8125rem] text-muted outline-none " +
  "transition-colors duration-100 data-[highlighted]:bg-hover data-[highlighted]:text-fg data-[state=open]:bg-hover " +
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.6]";

const dangerClass = "text-[#e8695f] data-[highlighted]:bg-[#3a2523] data-[highlighted]:text-[#f07f75]";

function Entries({ items, onSelect }: { items: DropdownMenuEntry[]; onSelect?: (id: string) => void }) {
  return (
    <>
      {items.map((entry, i) => {
        if (entry.type === "separator") {
          return <Radix.Separator key={entry.id ?? `sep-${i}`} className="mx-[0.40625rem] my-[0.28125rem] h-px bg-line-strong" />;
        }
        if (entry.type === "label") {
          return (
            <Radix.Label key={entry.id ?? `label-${i}`} className="px-[0.625rem] pb-1 pt-2 text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-subtle">
              {entry.label}
            </Radix.Label>
          );
        }
        const danger = entry.type !== "checkbox" && entry.danger;
        const inner = (
          <>
            {entry.icon !== undefined && (
              <span aria-hidden className={cn("grid size-4 place-items-center", !danger && "text-subtle")}>
                {entry.icon}
              </span>
            )}
            <span className="flex-1 truncate">{entry.label}</span>
          </>
        );
        if (entry.type === "checkbox") {
          return (
            <Radix.CheckboxItem
              key={entry.id}
              checked={entry.checked}
              disabled={entry.disabled}
              className={cn(itemClass, "data-[state=checked]:text-fg")}
              onCheckedChange={(c) => {
                entry.onCheckedChange?.(c);
                onSelect?.(entry.id);
              }}
            >
              {inner}
              <span aria-hidden className="grid size-4 place-items-center">
                <Radix.ItemIndicator>
                  <Check className="!size-[0.875rem] text-fg" />
                </Radix.ItemIndicator>
              </span>
            </Radix.CheckboxItem>
          );
        }
        if (entry.items?.length) {
          return (
            <Radix.Sub key={entry.id}>
              <Radix.SubTrigger disabled={entry.disabled} className={cn(itemClass, danger && dangerClass)}>
                {inner}
                <ChevronRight aria-hidden className="!size-[0.875rem] text-subtle" />
              </Radix.SubTrigger>
              <Radix.Portal>
                <Radix.SubContent sideOffset={6} alignOffset={-4} className={surface}>
                  <Entries items={entry.items} onSelect={onSelect} />
                </Radix.SubContent>
              </Radix.Portal>
            </Radix.Sub>
          );
        }
        return (
          <Radix.Item
            key={entry.id}
            disabled={entry.disabled}
            className={cn(itemClass, danger && dangerClass)}
            onSelect={() => {
              entry.onSelect?.();
              onSelect?.(entry.id);
            }}
          >
            {inner}
            {entry.shortcut && <span className="pl-4 text-[0.75rem] tracking-[0.04em] text-subtle">{entry.shortcut}</span>}
          </Radix.Item>
        );
      })}
    </>
  );
}

/** Button-triggered menu with icons, shortcuts, separators, checkbox items, submenus and a destructive style. */
export function DropdownMenu({
  items,
  children,
  onSelect,
  open,
  defaultOpen,
  onOpenChange,
  side = "bottom",
  align = "end",
  sideOffset = 5,
  disabled,
  contentClassName,
}: DropdownMenuProps) {
  return (
    <Radix.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <Radix.Trigger asChild disabled={disabled}>
        {children}
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          side={side}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={8}
          className={cn(surface, contentClassName)}
        >
          <Entries items={items} onSelect={onSelect} />
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
