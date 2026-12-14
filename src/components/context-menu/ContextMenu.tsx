import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ContextMenu as Radix } from "radix-ui";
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

export interface ContextMenuCheckboxItem {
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

export interface ContextMenuRadioItem {
  type: "radio";
  id: string;
  label: string;
  icon?: ReactNode;
  /** Whether this is the current choice of its group (controlled by the parent). */
  checked: boolean;
  disabled?: boolean;
  /** Called when this choice is picked. */
  onSelect?: () => void;
}

export type ContextMenuEntry = ContextMenuItem | ContextMenuCheckboxItem | ContextMenuRadioItem | ContextMenuSeparator | ContextMenuLabel;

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
  /** Translatable text. */
  labels?: { menu?: string };
}

function Keyframes() {
  return (
    <>
      <style href="ui-ctxc-in" precedence="default">
        {"@keyframes ui-ctxc-in{from{opacity:0;transform:scale(0.96) translateY(-4px)}to{opacity:1;transform:none}}"}
      </style>
      <style href="ui-ctxc-in-side" precedence="default">
        {"@keyframes ui-ctxc-in-side{from{opacity:0;transform:scale(0.98)}to{opacity:1;transform:none}}"}
      </style>
      <style href="ui-ctxc-draw" precedence="default">
        {"@keyframes ui-ctxc-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}"}
      </style>
    </>
  );
}

const surface =
  "min-w-[10.5rem] rounded-xl bg-surface p-1 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_12px_32px_-8px_rgb(0_0_0/0.6)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.1),0_12px_32px_-8px_rgb(0_0_0/0.16)] outline-none";

const contentAnim =
  surface + " z-50 outline-none origin-[var(--radix-context-menu-content-transform-origin)] data-[state=open]:animate-[ui-ctxc-in_0.22s_cubic-bezier(0.22,1,0.36,1)_both]";
const subAnim =
  surface + " z-50 outline-none origin-[var(--radix-context-menu-content-transform-origin)] data-[state=open]:animate-[ui-ctxc-in-side_0.16s_cubic-bezier(0.22,1,0.36,1)_both]";

const itemClass =
  "group relative flex h-8 shrink-0 cursor-default select-none items-center gap-[9px] rounded-[8px] px-2.5 text-[13px] text-fg-soft outline-none " +
  "transition-colors duration-120 data-[highlighted]:text-fg data-[state=open]:text-fg data-[state=checked]:font-medium data-[state=checked]:text-fg " +
  "data-[disabled]:pointer-events-none data-[disabled]:opacity-40";

const iconClass =
  "grid size-4 shrink-0 place-items-center text-subtle transition-colors duration-120 group-data-[highlighted]:text-fg group-data-[state=open]:text-fg group-data-[state=checked]:text-fg [&_svg]:size-[15px] [&_svg]:shrink-0 [&_svg]:stroke-[1.6]";

const dangerClass = "text-[#ff6b5f] data-[highlighted]:text-[#ff6b5f] light:text-[#f04438] light:data-[highlighted]:text-[#f04438]";

/** Hands the theme of the place the menu opens from to its portalled surfaces, so a themed subtree keeps its look. */
const InheritTheme = createContext<(el: HTMLElement | null) => void>(() => {});

function useInheritTheme() {
  const triggerRef = useRef<HTMLElement | null>(null);
  const inherit = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    for (const attr of ["data-theme", "data-style"]) {
      const value = triggerRef.current?.closest(`[${attr}]`)?.getAttribute(attr);
      if (value) el.setAttribute(attr, value);
      else el.removeAttribute(attr);
    }
  }, []);
  const setTrigger = useCallback((el: HTMLElement | null) => {
    triggerRef.current = el;
  }, []);
  return { setTrigger, inherit };
}

function MenuList({ label, children }: { label?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mark, setMark] = useState<{ top: number; height: number } | null>(null);
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const update = () => {
      const el = list.querySelector<HTMLElement>("[data-highlighted]") ?? list.querySelector<HTMLElement>("[aria-haspopup][data-state=open]");
      setMark((m) => (el ? (m?.top === el.offsetTop && m.height === el.offsetHeight ? m : { top: el.offsetTop, height: el.offsetHeight }) : null));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-highlighted", "data-state"] });
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} role="menu" aria-label={label} className="relative flex flex-col gap-px">
      {mark && <span aria-hidden className="pointer-events-none absolute inset-x-0 rounded-[8px] bg-white/6" style={{ top: mark.top, height: mark.height }} />}
      {children}
    </div>
  );
}

function CheckMark() {
  return (
    <span aria-hidden className="grid size-3.5 shrink-0 place-items-center">
      <Radix.ItemIndicator>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 text-fg">
          <path d="M20 6 9 17l-5-5" pathLength={1} className="[stroke-dasharray:1] animate-[ui-ctxc-draw_0.28s_cubic-bezier(0.22,1,0.36,1)_0.04s_both]" />
        </svg>
      </Radix.ItemIndicator>
    </span>
  );
}

function Entries({ items, onSelect }: { items: ContextMenuEntry[]; onSelect?: (id: string) => void }) {
  const inherit = useContext(InheritTheme);
  return (
    <>
      {items.map((entry, i) => {
        if (entry.type === "separator") {
          return <Radix.Separator key={entry.id ?? `sep-${i}`} className="mx-1.5 my-1 h-px shrink-0 bg-fill" />;
        }
        if (entry.type === "label") {
          return (
            <Radix.Label key={entry.id ?? `label-${i}`} className="px-2.5 pb-[5px] pt-1.5 text-xs font-medium leading-[15px] text-white/50 light:text-black/60">
              {entry.label}
            </Radix.Label>
          );
        }
        const plain = entry.type === "checkbox" || entry.type === "radio";
        const danger = !plain && entry.danger;
        const description = plain ? undefined : entry.description;
        const inner = (
          <>
            {entry.icon !== undefined && (
              <span aria-hidden className={cn(iconClass, danger && "text-[#ff6b5f] group-data-[highlighted]:text-[#ff6b5f] light:text-[#f04438] light:group-data-[highlighted]:text-[#f04438]")}>
                {entry.icon}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{entry.label}</span>
              {description && <span className="truncate text-xs text-subtle">{description}</span>}
            </span>
          </>
        );
        if (entry.type === "checkbox") {
          return (
            <Radix.CheckboxItem
              key={entry.id}
              checked={entry.checked}
              disabled={entry.disabled}
              className={itemClass}
              onCheckedChange={(c) => {
                entry.onCheckedChange?.(c);
                onSelect?.(entry.id);
              }}
            >
              {inner}
              <CheckMark />
            </Radix.CheckboxItem>
          );
        }
        if (entry.type === "radio") {
          return (
            <Radix.RadioGroup key={entry.id} value={entry.checked ? entry.id : ""} className="contents">
              <Radix.RadioItem
                value={entry.id}
                disabled={entry.disabled}
                className={itemClass}
                onSelect={() => {
                  entry.onSelect?.();
                  onSelect?.(entry.id);
                }}
              >
                {inner}
                <CheckMark />
              </Radix.RadioItem>
            </Radix.RadioGroup>
          );
        }
        if (entry.items?.length) {
          return (
            <Radix.Sub key={entry.id}>
              <Radix.SubTrigger disabled={entry.disabled} className={cn(itemClass, danger && dangerClass)}>
                {inner}
                <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0 text-white/28">
                  <path
                    d="m9 18 6-6-6-6"
                    pathLength={1}
                    className="[stroke-dasharray:1]"
                  />
                </svg>
              </Radix.SubTrigger>
              <Radix.Portal>
                <Radix.SubContent ref={inherit} role="presentation" sideOffset={8} alignOffset={-4} className={subAnim}>
                  <Keyframes />
                  <MenuList label={entry.label}>
                    <Entries items={entry.items} onSelect={onSelect} />
                  </MenuList>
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
            {entry.shortcut && <kbd className="ml-auto pl-4 font-sans text-xs tracking-[0.48px] text-white/50 light:text-black/60">{entry.shortcut}</kbd>}
          </Radix.Item>
        );
      })}
    </>
  );
}

/** Right-click menu with icons, shortcuts, separators, submenus and a destructive style. */
export function ContextMenu({ items, children, onSelect, onOpenChange, modal = true, disabled, contentClassName, labels }: ContextMenuProps) {
  const { setTrigger, inherit } = useInheritTheme();
  return (
    <Radix.Root onOpenChange={onOpenChange} modal={modal}>
      <Radix.Trigger ref={setTrigger} asChild disabled={disabled}>
        {children}
      </Radix.Trigger>
      <InheritTheme.Provider value={inherit}>
        <Radix.Portal>
          <Radix.Content ref={inherit} role="presentation" className={cn(contentAnim, contentClassName)} collisionPadding={8}>
            <Keyframes />
            <MenuList label={labels?.menu ?? "File actions"}>
              <Entries items={items} onSelect={onSelect} />
            </MenuList>
          </Radix.Content>
        </Radix.Portal>
      </InheritTheme.Provider>
    </Radix.Root>
  );
}
