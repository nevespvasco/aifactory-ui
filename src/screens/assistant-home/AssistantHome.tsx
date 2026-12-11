/**
 * Screen: assistant home (greeting, composer, quick-action chips).
 * Reuses: _shared/chat-screens (AssistantShell, homeComposer, PanelToggle), @/components/chat-composer, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ChatComposer, type ChatComposerProps } from "@/components/chat-composer";
import { AssistantShell, PanelToggle, homeComposer, type AssistantShellProps, type HomeComposerText } from "../_shared/chat-screens";

export interface QuickAction {
  id: string;
  label: string;
  icon: ReactNode;
}
export interface AssistantHomeProps extends Omit<AssistantShellProps, "children" | "header" | "headerActions" | "aside"> {
  /** Greeting headline. */
  greeting: string;
  composer: HomeComposerText;
  /** Chips under the composer, wrapped in rows. */
  actions: QuickAction[];
  /** Called with an action id. */
  onAction?: (id: string) => void;
  /** Extra content under the chips (used by the overview variant). */
  children?: ReactNode;
  /** Replaces the greeting (the overview shows a logo). */
  title?: ReactNode;
  /** Props merged over the composer's defaults, so the app can drive it: `value` / `onValueChange`, `onSubmit`, `disabled`... */
  composerProps?: ChatComposerProps;
}

export interface AssistantHomeBodyProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  greeting: string;
  composer: HomeComposerText;
  composerProps?: ChatComposerProps;
  actions: QuickAction[];
  onAction?: (id: string) => void;
  children?: ReactNode;
  title?: ReactNode;
}

/** Quick-action chip row. */
export function ActionChips({ actions, onAction }: { actions: QuickAction[]; onAction?: (id: string) => void }) {
  return (
    <ul className="mx-auto mt-5 flex max-w-[47.5rem] flex-wrap justify-center gap-x-1 gap-y-2.5">
      {actions.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => onAction?.(a.id)}
            className="inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[0.875rem] text-muted transition-colors hover:bg-white/[0.05] hover:text-fg [&_svg]:size-4 [&_svg]:stroke-[1.5]"
          >
            {a.icon}
            {a.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Greeting, composer, chips and extra content, without the shell: the app drives the composer through `composerProps`. */
export function AssistantHomeBody({ greeting, composer, composerProps, actions, onAction, children, title, className, ...rest }: AssistantHomeBodyProps) {
  return (
    <div {...rest} className={cn("@container/main flex min-h-full flex-col items-center px-6 pt-[16.8125rem] @max-[48rem]/main:pt-16 @max-[48rem]/main:pb-6", className)}>
      {title ?? <h1 className="text-[1.8125rem] font-medium leading-9 tracking-[-0.01em] text-fg">{greeting}</h1>}
      <ChatComposer {...homeComposer(composer, "mt-[1.375rem] max-w-[44.4375rem]", composerProps)} />
      <ActionChips actions={actions} onAction={onAction} />
      {children}
    </div>
  );
}

/** Assistant home: centred greeting, composer and shortcuts. */
export function AssistantHome({ greeting, composer, composerProps, actions, onAction, children, title, ...shell }: AssistantHomeProps) {
  return (
    <AssistantShell {...shell} headerActions={<PanelToggle />} contentClassName="overflow-y-auto">
      <div className="flex min-h-full flex-col items-center px-6 pt-[16.8125rem] @max-[48rem]/main:pt-16 @max-[48rem]/main:pb-6">
        {title ?? <h1 className="text-[1.8125rem] font-medium leading-9 tracking-[-0.01em] text-fg">{greeting}</h1>}
        <ChatComposer {...homeComposer(composer, "mt-[1.375rem] max-w-[44.4375rem]", composerProps)} />
        <ActionChips actions={actions} onAction={onAction} />
        {children}
      </div>
    </AssistantShell>
  );
}
