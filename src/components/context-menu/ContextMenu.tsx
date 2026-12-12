import type { ReactNode } from "react";
import { ContextMenu as Radix } from "radix-ui";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ContextMenuItem {
  type?: "item";
  /** Stable id, passed to `onSelect`. */
  id: string;
  /** Item text. */
  label: string;
  /** Leading icon (16px). */
  icon?: ReactNode;
  /** Keyboard hint at the right edge, e.g. "⌘O" (text, or your own key caps). */
  shortcut?: ReactNode;
  /** A second, quieter line under the label for choices that are not self-explanatory. */
  description?: ReactNode;
  /** Destructive styling. */
  danger?: boolean;
  /** Non-interactive, dimmed. */
  disabled?: boolean;
  /** Nested entries; turns the item into a submenu trigger. */
  items?: ContextMenuEntry[];
  /** Called when this item is chosen. */
  onSelect?: () => void;
}

export interface ContextMenuSeparator {
  type: "separator";
  id?: string;
}

export interface ContextMenuLabel {
  type: "label";
  id?: string;
  label: string;
}

export type ContextMenuEntry = ContextMenuItem | ContextMenuSeparator | ContextMenuLabel;

export interface ContextMenuProps {
  /** Menu entries, top to bottom. */
  items: ContextMenuEntry[];
  /** The area that opens the menu on right-click / long-press / Shift+F10. Must be a single element. */
  children: ReactNode;
  /** Called with the id of the chosen item. */
  onSelect?: (id: string) => void;
  /** Called when the menu opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** While open, hides the rest of the page from assistive tech, blocks pointer events outside and locks scroll (default `true`). `false` leaves the page usable. */
  modal?: boolean;
  /** Disables the menu; the native context menu is shown instead. */
  disabled?: boolean;
  /** Class for the menu surface. */
  contentClassName?: string;
}

const surface =
  "z-50 min-w-[10.5rem] rounded-xl border border-line-strong bg-overlay p-[0.21875rem] shadow-overlay " +
  "origin-[var(--radix-context-menu-content-transform-origin)] data-[state=open]:animate-pop-in";

const itemClass =
  "relative flex h-[2.0625rem] cursor-default select-none items-center gap-[0.5625rem] rounded-lg pl-[0.625rem] pr-[0.6875rem] text-[0.8125rem] text-fg-soft outline-none " +
  "transition-colors duration-100 data-[highlighted]:bg-hover data-[highlighted]:text-fg data-[state=open]:bg-hover " +
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.6]";

const dangerClass = "text-danger data-[highlighted]:bg-danger-bg data-[highlighted]:text-danger-strong";

function Entries({ items, onSelect }: { items: ContextMenuEntry[]; onSelect?: (id: string) => void }) {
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
        const description = entry.description;
        const inner = (
          <>
            {entry.icon !== undefined && (
              <span aria-hidden className={cn("grid size-4 place-items-center", !entry.danger && "text-muted")}>
                {entry.icon}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{entry.label}</span>
              {description && <span className="truncate text-[0.75rem] text-subtle">{description}</span>}
            </span>
          </>
        );
        if (entry.items?.length) {
          return (
            <Radix.Sub key={entry.id}>
              <Radix.SubTrigger disabled={entry.disabled} className={cn(itemClass, entry.danger && dangerClass)}>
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
            className={cn(itemClass, entry.description && "h-auto py-1.5", entry.danger && dangerClass)}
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

/** Right-click menu with icons, shortcuts, separators, submenus and a destructive style. */
export function ContextMenu({ items, children, onSelect, onOpenChange, modal = true, disabled, contentClassName }: ContextMenuProps) {
  return (
    <Radix.Root onOpenChange={onOpenChange} modal={modal}>
      <Radix.Trigger asChild disabled={disabled}>
        {children}
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content className={cn(surface, contentClassName)} collisionPadding={8}>
          <Entries items={items} onSelect={onSelect} />
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
