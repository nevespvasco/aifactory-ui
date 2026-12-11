import type { HTMLAttributes, ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type KbdSize = "sm" | "md";

/** Text of a single key cap, so it can be translated. */
export interface KbdLabels {
  /** Accessible name of every key after the first in a multi-key cap. */
  then: (key: string) => string;
}

export interface KbdProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Keys of one shortcut, rendered inside a single cap (e.g. `["Ctrl", "K"]`). */
  keys?: string[];
  /** Alternative to `keys` for a single key. */
  children?: ReactNode;
  /** Cap height: sm 18px, md 20px. */
  size?: KbdSize;
  /** Override any UI text. */
  labels?: Partial<KbdLabels>;
}

const defaultKbdLabels: KbdLabels = { then: (k) => `then ${k}` };

/** Keyboard key cap. */
export function Kbd({ keys, children, size = "md", labels, className, ...props }: KbdProps) {
  const t = { ...defaultKbdLabels, ...labels };
  return (
    <kbd
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-[0.1875rem] rounded-[0.3125rem] bg-raised font-sans font-medium whitespace-nowrap text-fg-soft",
        "shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_1px_0_rgb(0_0_0/0.35)]",
        size === "md" ? "h-5 min-w-5 px-[0.3125rem] text-[0.75rem]" : "h-[1.125rem] min-w-[1.125rem] px-1 text-[0.6875rem]",
        className,
      )}
      {...props}
    >
      {keys
        ? keys.map((k, i) => (
            <span key={i} aria-label={i > 0 ? t.then(k) : undefined}>
              {k}
            </span>
          ))
        : children}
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

const defaultListLabels: ShortcutListLabels = { ...defaultKbdLabels, keyboardShortcuts: "Keyboard shortcuts", platform: "Platform" };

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
  const reduce = useReducedMotion();
  const [platform, setPlatform] = useControllableState({
    value: platformProp,
    defaultValue: defaultPlatform ?? platforms[0]?.id ?? "",
    onChange: onPlatformChange,
  });

  return (
    <section {...rest} className={cn("w-[25.125rem] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card", className)}>
      <header className="flex h-12 items-center justify-between border-b border-line pr-[0.6875rem] pl-4">
        <h3 className="text-[0.625rem] font-medium tracking-[0.06em] text-muted uppercase">{title ?? t.keyboardShortcuts}</h3>
        <ToggleGroup.Root
          type="single"
          value={platform}
          aria-label={t.platform}
          onValueChange={(v) => {
            if (v) setPlatform(v);
          }}
          className="flex rounded-md bg-surface p-px shadow-[0_0_0_1px_rgb(255_255_255/0.05)]"
        >
          {platforms.map((p) => (
            <ToggleGroup.Item
              key={p.id}
              value={p.id}
              className="relative h-[1.5625rem] rounded-[0.4375rem] px-2 text-[0.75rem] text-muted transition-colors duration-150 hover:text-fg data-[state=on]:text-fg"
            >
              {platform === p.id && (
                <motion.span
                  layoutId={reduce ? undefined : "kbd-platform-pill"}
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                  className="absolute inset-0 rounded-[0.4375rem] bg-raised shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_1px_2px_rgb(0_0_0/0.3)]"
                />
              )}
              <span className="relative">{p.label}</span>
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </header>
      <dl className="py-[0.375rem]">
        {shortcuts.map((s) => (
          <div key={s.label} className="flex h-10 items-center justify-between pr-4 pl-4">
            <dt className="text-[0.8125rem] text-fg">{s.label}</dt>
            <dd className="m-0">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={platform}
                  className="block"
                  initial={reduce ? false : { opacity: 0, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12 }}
                >
                  {s.keys[platform] && <Kbd keys={s.keys[platform]} labels={{ then: t.then }} />}
                </motion.span>
              </AnimatePresence>
            </dd>
          </div>
        ))}
      </dl>
      {footer && (
        <footer className="flex h-[2.6875rem] items-center gap-1.5 border-t border-line px-4 text-[0.75rem] text-subtle">{footer}</footer>
      )}
    </section>
  );
}
