import type { HTMLAttributes, ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type KbdSize = "xs" | "sm" | "md";

/** Text of a single key cap, so it can be translated. */
export interface KbdLabels {
  /** @deprecated Keys are now announced as one phrase through `keyName`; this is no longer read. */
  then: (key: string) => string;
  /** Spoken name of one key, e.g. `⌘` → "Command". The cap is announced as its keys' names joined by spaces. */
  keyName: (key: string) => string;
}

export interface KbdProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Keys of one shortcut, rendered inside a single cap (e.g. `["Ctrl", "K"]`). */
  keys?: string[];
  /** Alternative to `keys` for a single key. */
  children?: ReactNode;
  /** Cap height: xs 16px, sm 18px, md 20px. */
  size?: KbdSize;
  /** Override any UI text. */
  labels?: Partial<KbdLabels>;
}

const KEY_NAMES: Record<string, string> = {
  "⌘": "Command",
  "⌥": "Option",
  "⌃": "Control",
  "⇧": "Shift",
  "↵": "Return",
  "⏎": "Return",
  "⌫": "Backspace",
  "⇥": "Tab",
  "↑": "Up arrow",
  "↓": "Down arrow",
  "←": "Left arrow",
  "→": "Right arrow",
  Ctrl: "Control",
  Esc: "Escape",
  ".": "Period",
  ",": "Comma",
  "?": "Question mark",
  "/": "Slash",
  "+": "Plus",
  "-": "Minus",
};

const defaultKbdLabels: KbdLabels = { then: (k) => `then ${k}`, keyName: (k) => KEY_NAMES[k] ?? k };
const SYMBOL = /^[^\u0000-\u007f]$/u;

/** Keyboard key cap. */
export function Kbd({ keys, children, size = "md", labels, className, ...props }: KbdProps) {
  const t = { ...defaultKbdLabels, ...labels };
  return (
    <kbd
      className={cn(
        "inline-flex shrink-0 items-center justify-center [line-height:1] font-sans font-medium tracking-[0.02em] whitespace-nowrap tabular-nums text-fg-soft",
        "[box-shadow:inset_0_0_0_0.5px_color-mix(in_oklab,var(--color-white)_5%,transparent)]",
        size !== "xs" && "bg-white/6 light:bg-black/3",
        size === "md" && "h-5 min-w-5 rounded-[5px] px-[5px] text-[0.75rem]",
        size === "sm" && "h-[1.125rem] min-w-[1.125rem] rounded-[5px] px-1 text-[0.6875rem]",
        size === "xs" && "bg-white/5 light:bg-black/2 h-4 min-w-4 rounded-[4px] px-1 text-[10.5px]",
        className,
      )}
      {...props}
    >
      {keys ? (
        <>
          {keys.map((k, i) => (
            <span
              key={i}
              aria-hidden
              className={cn(i > 0 && (size === "md" && (SYMBOL.test(k) || SYMBOL.test(keys[i - 1])) ? "ml-px" : "ml-[3px]"), size === "md" && SYMBOL.test(k) && "text-[1.1em]")}
            >
              {k}
            </span>
          ))}
          <span className="sr-only">{keys.map((k) => t.keyName(k)).join(" ")}</span>
        </>
      ) : (
        children
      )}
    </kbd>
  );
}

export interface ShortcutPlatform {
  /** Platform id used as key in `Shortcut.keys`. */
  id: string;
  /** Toggle label. */
  label: string;
}

export interface Shortcut {
  /** What the shortcut does. */
  label: string;
  /** Keys per platform id. */
  keys: Record<string, string[]>;
}

/** Every piece of UI text the shortcut card owns, so it can be translated. */
export interface ShortcutListLabels extends KbdLabels {
  /** Heading (overridden by `title`). */
  keyboardShortcuts: string;
  /** Accessible name of the platform toggle. */
  platform: string;
}

export interface ShortcutListProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Uppercase heading; wins over `labels.keyboardShortcuts`. */
  title?: string;
  /** Platforms offered in the segmented toggle. */
  platforms: ShortcutPlatform[];
  /** Shortcut rows. */
  shortcuts: Shortcut[];
  /** Controlled platform id. */
  platform?: string;
  /** Initial platform id when uncontrolled. */
  defaultPlatform?: string;
  /** Called when the platform changes. */
  onPlatformChange?: (platform: string) => void;
  /** Footer content, e.g. a hint containing a `Kbd`. */
  footer?: ReactNode;
  /** Override any UI text. */
  labels?: Partial<ShortcutListLabels>;
  className?: string;
}

const defaultListLabels: ShortcutListLabels = { ...defaultKbdLabels, keyboardShortcuts: "Keyboard shortcuts", platform: "Keyboard" };

/** Card listing keyboard shortcuts with a per-platform toggle. */
export function ShortcutList({
  title,
  platforms,
  shortcuts,
  platform: platformProp,
  defaultPlatform,
  onPlatformChange,
  footer,
  labels,
  className,
  ...rest
}: ShortcutListProps) {
  const t = { ...defaultListLabels, ...labels };
  const [platform, setPlatform] = useControllableState({
    value: platformProp,
    defaultValue: defaultPlatform ?? platforms[0]?.id ?? "",
    onChange: onPlatformChange,
  });

  return (
    <section {...rest} className={cn("w-[25rem] max-w-full overflow-hidden rounded-[10px] bg-sunken ring-card", className)}>
      <header className="flex h-12 items-center justify-between pr-2.5 pl-4 [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_-0.5px_0_0_rgb(0_0_0/0.1)]">
        <h3 className="text-[0.625rem] font-medium tracking-[0.5px] text-fg-soft uppercase">{title ?? t.keyboardShortcuts}</h3>
        <ToggleGroup.Root
          type="single"
          value={platform}
          aria-label={t.platform}
          onValueChange={(v) => {
            if (v) setPlatform(v);
          }}
          className="flex gap-0.5 rounded-[7px] bg-white/6 p-0.5 light:bg-black/3"
        >
          {platforms.map((p) => (
            <ToggleGroup.Item
              key={p.id}
              value={p.id}
              className="h-6 rounded-[5px] px-2 text-[0.75rem] text-fg-soft transition-[color,background-color,border-color,box-shadow] data-[state=on]:bg-[#2a2a2e] data-[state=on]:text-fg data-[state=on]:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1)] light:data-[state=on]:bg-surface light:data-[state=on]:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.06)]"
            >
              {p.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </header>
      <dl className="py-[0.375rem]">
        {shortcuts.map((s) => (
          <div key={s.label} className="flex h-10 items-center justify-between pr-4 pl-4">
            <dt className="text-[0.8125rem] text-fg">{s.label}</dt>
            <dd className="m-0">{s.keys[platform] && <Kbd keys={s.keys[platform]} labels={{ then: t.then, keyName: t.keyName }} />}</dd>
          </div>
        ))}
      </dl>
      {footer && (
        <footer className="flex h-11 items-center gap-[5px] px-4 text-[0.75rem] text-subtle [box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_0.5px_0_0_rgb(0_0_0/0.1)]">{footer}</footer>
      )}
    </section>
  );
}
