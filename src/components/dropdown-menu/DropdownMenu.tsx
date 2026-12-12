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
  /** Keyboard hint at the right edge, e.g. "⌘R" (text, or your own key caps). */
  shortcut?: ReactNode;
  /** A second, quieter line under the label for choices that are not self-explanatory. */
  description?: ReactNode;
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
  /** While open, hides the rest of the page from assistive tech, blocks pointer events outside and locks scroll (default `true`). `false` leaves the page usable. */
  modal?: boolean;
  /** Side of the trigger the menu appears on. */
  side?: "top" | "right" | "bottom" | "left";
  /** Alignment against the trigger. */
  align?: "start" | "center" | "end";
  /** Gap between trigger and menu in px. */
  sideOffset?: number;
  /** Disables the trigger. */
  disabled?: boolean;
  /** Content above the entries (a title, a search box). */
  header?: ReactNode;
  /** Class for the menu surface. */
  contentClassName?: string;
}

const surface =
  "z-50 min-w-[10.5rem] rounded-xl border border-line-strong bg-overlay p-[0.21875rem] shadow-overlay " +
  "origin-[var(--radix-dropdown-menu-content-transform-origin)] data-[state=open]:animate-pop-in";

const itemClass =
  "relative flex h-[2.0625rem] cursor-default select-none items-center gap-[0.5625rem] rounded-lg pl-[0.625rem] pr-[0.6875rem] text-[0.8125rem] text-muted outline-none " +
  "transition-colors duration-100 data-[highlighted]:bg-hover data-[highlighted]:text-fg data-[state=open]:bg-hover " +
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.6]";

const dangerClass = "text-danger data-[highlighted]:bg-danger-bg data-[highlighted]:text-danger-strong";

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
        const description = entry.type === "checkbox" ? undefined : entry.description;
        const inner = (
          <>
            {entry.icon !== undefined && (
              <span aria-hidden className={cn("grid size-4 place-items-center", !danger && "text-subtle")}>
                {entry.icon}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{entry.label}</span>
              {description && <span className="truncate text-[0.75rem] text-subtle">{description}</span>}
            </span>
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
            className={cn(itemClass, description && "h-auto py-1.5", danger && dangerClass)}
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
  modal = true,
  side = "bottom",
  align = "end",
  sideOffset = 5,
  disabled,
  header,
  contentClassName,
}: DropdownMenuProps) {
  return (
    <Radix.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} modal={modal}>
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
          {header}
          <Entries items={items} onSelect={onSelect} />
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
