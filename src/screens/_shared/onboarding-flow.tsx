/**
 * Shared frame + preview blocks for the onboarding-{website,brand,tone,ready} screens (batch scr4).
 * Full-bleed wizard (not the AppShell wizard): top bar (logo, Back, account), centred step column on the left, a
 * dimmed skeleton dashboard preview bleeding off the right edge, footer links.
 * Reuses: @/components/{button,badge}, screens/_layouts (screenRootClass/Style), lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ArrowLeft, ArrowRight, LogOut, Sparkles, LayoutGrid, Plus, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { Badge } from "@/components/badge";
import { screenRootClass, screenRootStyle } from "../_layouts";

/** A footer link. Plain strings use the string as id and label and link to `#<label lower-cased>`. */
export interface FlowLink {
  /** Stable id passed to `onFooterLink`. */
  id: string;
  /** Visible text. */
  label: string;
  /** Link target; defaults to `#<label lower-cased>`. */
  href?: string;
}

/** UI text of the wizard frame that is not a prop of its own. */
export interface OnboardingFlowLabels {
  /** Accessible name of the progress bar. */
  setupProgress: string;
}

export interface OnboardingFlowProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Override the frame's UI text. */
  labels?: Partial<OnboardingFlowLabels>;
  /** Called with the link id and the link when a footer link is pressed (the link still navigates to its `href`). */
  onFooterLink?: (id: string, link: FlowLink) => void;
  /** "Back" label. */
  backLabel: string;
  /** "Logged in as" prefix. */
  loggedInAs: string;
  /** Account email. */
  email: string;
  logOutLabel: string;
  /** Footer copy ("© 2026 Lumen") and links. */
  copyright: string;
  footerLinks: (string | FlowLink)[];
  /** Number of progress dashes and how many are lit. */
  steps: number;
  stepIndex: number;
  /** Step heading + subtitle. */
  title: string;
  subtitle: string;
  /** Step body. */
  children?: ReactNode;
  /** Preview shown to the right (compose with the Preview* blocks). */
  preview?: ReactNode;
  /** Soft blue/red glow behind the body (input steps). */
  glow?: boolean;
  onBack?: () => void;
  onLogOut?: () => void;
}

/** Wizard frame used by the onboarding-* screens. */
export function OnboardingFlow({
  labels, onFooterLink, backLabel, loggedInAs, email, logOutLabel, copyright, footerLinks, steps, stepIndex, title, subtitle, children, preview, glow, onBack, onLogOut,
  className, style, ...rest
}: OnboardingFlowProps) {
  const p = { backLabel, loggedInAs, email, logOutLabel, copyright, footerLinks, steps, stepIndex, title, subtitle, children, preview, glow, onBack, onLogOut };
  return (
    <div
      {...rest}
      className={cn(screenRootClass, "max-[879px]:!h-dvh max-[879px]:!w-full max-[879px]:overflow-y-auto max-[879px]:![zoom:1]", className)}
      style={{ ...screenRootStyle, ...style }}
    >
      <header className="absolute inset-x-0 top-0 z-20 flex h-[4.25rem] items-center justify-between px-6">
        <div className="flex items-center gap-4">
          <span aria-hidden className="grid size-[1.375rem] grid-cols-2 grid-rows-2 gap-px">
            <i className="col-span-1 row-span-1 bg-fg" />
            <i className="rounded-sm bg-fg" />
            <i className="rounded-sm bg-fg" />
            <i className="bg-fg" />
          </span>
          <Button size="sm" variant="secondary" leadingIcon={<ArrowLeft />} onClick={p.onBack}>{p.backLabel}</Button>
        </div>
        <div className="flex min-w-0 items-center gap-3 text-[0.875rem] text-muted">
          <span className="max-[879px]:min-w-0 max-[879px]:truncate">{p.loggedInAs} <span className="text-fg-soft">{p.email}</span></span>
          <Button size="sm" variant="secondary" leadingIcon={<LogOut />} onClick={p.onLogOut}>{p.logOutLabel}</Button>
        </div>
      </header>

      <main className="absolute left-[9.25rem] top-0 flex h-full w-[29.125rem] flex-col items-center justify-center pb-[2.5rem] max-[879px]:!left-0 max-[879px]:!w-full max-[879px]:px-6">
        <div role="progressbar" aria-label={labels?.setupProgress ?? "Setup progress"} aria-valuemin={0} aria-valuemax={p.steps} aria-valuenow={p.stepIndex + 1} className="mb-5 flex gap-1">
          {Array.from({ length: p.steps }, (_, i) => (
            <span key={i} className={cn("h-[0.1875rem] w-[1.375rem] rounded-full", i <= p.stepIndex ? "bg-fg" : "bg-raised")} />
          ))}
        </div>
        <h1 className="text-center text-[1.75rem] font-medium leading-9 text-fg">{p.title}</h1>
        <p className="mt-1.5 text-center text-[0.9375rem] text-muted">{p.subtitle}</p>
        <div className="relative mt-6 w-full">
          {p.glow && (
            <div aria-hidden className="pointer-events-none absolute -inset-x-16 -inset-y-6 -z-0 bg-[radial-gradient(circle_at_0%_100%,rgba(60,110,255,0.10),transparent_45%),radial-gradient(circle_at_100%_60%,rgba(255,80,110,0.10),transparent_45%)]" />
          )}
          <div className="relative">{p.children}</div>
        </div>
      </main>

      {p.preview && (
        <div aria-hidden className="pointer-events-none absolute max-[879px]:hidden left-[48.125rem] top-[4.25rem] h-[55.25rem] w-[47.5rem] overflow-hidden">
          {p.preview}
        </div>
      )}

      <footer className="absolute inset-x-0 bottom-0 flex h-[3.125rem] items-center gap-4 px-6 text-[0.875rem] text-muted">
        <span>{p.copyright}</span>
        {p.footerLinks.map((l) => {
          const link = typeof l === "string" ? { id: l, label: l } : l;
          return (
            <a key={link.id} href={link.href ?? `#${link.label.toLowerCase()}`} onClick={() => onFooterLink?.(link.id, link)} className="hover:text-fg">{link.label}</a>
          );
        })}
      </footer>
    </div>
  );
}

/** Full-width light button used as the step's primary action. */
export function FlowPrimary({ children, onClick, disabled }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <Button variant="primary" size="lg" disabled={disabled} onClick={onClick} trailingIcon={<ArrowRight />} className="h-[2.4375rem] w-full text-[0.875rem]">
      {children}
    </Button>
  );
}

const bar = "rounded-full bg-raised";

/**
 * Tone of text inside the 55% faded preview. Text tokens (`fg-soft`, `muted`) are lifted on the shell itself and the
 * tinted badges below, so the text still reaches 4.5:1 after the fade; bars, borders and panels keep the dim.
 */
const FADED_INFO = "text-[#e2eefc]";
const FADED_SUCCESS = "text-[#e5f5eb]";

/** Skeleton dashboard: sidebar of grey bars + a panel; `offset` scrolls the panel content upward (native px). */
export function PreviewShell({
  workspace,
  header,
  offset = 0,
  children,
}: {
  /** Workspace chip text (shown only when given). */
  workspace?: string;
  /** Panel title row ("Overview"). Shown only when given. */
  header?: string;
  offset?: number;
  children?: ReactNode;
}) {
  const groups = [2, 2, 3, 2, 3, 2, 3, 2, 3];
  return (
    <div className="relative h-full w-full opacity-[0.55] [--color-fg-soft:#e7e7e8] [--color-muted:#dadadb]">
      <div className="absolute left-0 top-0 h-full w-[15.3125rem] border-l border-line/40 px-4">
        {workspace && (
          <div className="flex h-[3rem] items-center gap-2 text-[0.875rem] font-medium text-fg-soft">
            <span className="grid size-4 place-items-center rounded-[0.25rem] bg-fg text-[0.5625rem] text-solid-fg">{workspace[0]}</span>
            {workspace}
          </div>
        )}
        <div className="flex flex-col gap-[1.125rem]" style={{ transform: `translateY(${workspace ? 0 : -offset}px)`, marginTop: workspace ? 16 : 18 }}>
          {groups.map((n, g) => (
            <div key={g} className="flex flex-col gap-[0.5625rem]">
              <span className={cn(bar, "h-[0.1875rem] w-[1.125rem]")} />
              {Array.from({ length: n }, (_, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="size-2.5 rounded-[0.1875rem] bg-raised" />
                  <span className={cn(bar, "h-[0.3125rem]")} style={{ width: 52 + ((g * 7 + i * 13) % 5) * 9 }} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="absolute left-[15.3125rem] top-0 h-full w-[32.1875rem] overflow-hidden rounded-tl-2xl border-l border-t border-line/50 bg-surface/60">
        {header && (
          <div className="flex h-[3rem] items-center gap-3 border-b border-line/60 px-5 text-[0.875rem] text-fg-soft">
            <span className="size-3.5 rounded-[0.25rem] border border-line-strong" />
            {header}
          </div>
        )}
        <div className="px-5" style={{ transform: `translateY(${-offset}px)` }}>{children}</div>
      </div>
    </div>
  );
}

/** Section heading with a skeleton bar underneath. */
export function PreviewSection({ title, children, className }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <section className={cn("mt-6", className)}>
      <h3 className="text-[0.9375rem] font-medium text-fg">{title}</h3>
      <div className={cn(bar, "mb-3 mt-2 h-[0.375rem] w-[16.4375rem]")} />
      {children}
    </section>
  );
}

/** Two stat tiles (Knowledge / Conversations). */
export function PreviewStats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="mt-5 flex gap-3">
      {items.map((s) => (
        <div key={s.label} className="h-[5.5rem] w-[18.125rem] shrink-0 rounded-xl border border-line px-4 py-3.5">
          <div className="text-[0.8125rem] text-muted">{s.label}</div>
          <div className="mt-1 text-[1.375rem] font-medium leading-7 text-fg">{s.value}</div>
        </div>
      ))}
    </div>
  );
}

/** Row of skeleton tabs with real labels. */
export function PreviewTabs({ tabs }: { tabs: string[] }) {
  return (
    <div className="mt-3 flex gap-2 border-b border-line/60 pb-3">
      {tabs.map((t, i) => (
        <span key={t} className={cn("flex h-[1.8125rem] items-center gap-2 rounded-lg border border-line px-3 text-[0.875rem]", i === 0 ? "text-fg" : "text-muted")}>
          <span className="size-2.5 rounded-full bg-raised" />
          {t}
        </span>
      ))}
    </div>
  );
}

/** The assistant card: name, status badge, greeting and "also answers to" chip. */
export function PreviewAssistant({
  name,
  status,
  live,
  greeting,
  answersTo,
  answersToLabel,
}: {
  name: string;
  status: string;
  live?: boolean;
  greeting: string;
  answersTo: string;
  answersToLabel: string;
}) {
  return (
    <div className="w-[35rem] rounded-xl border border-line px-4 py-4">
      <div className="flex items-center gap-2 text-[0.875rem] font-medium text-fg">
        <LayoutGrid className="size-3.5 text-info" />
        {name}
        <Badge size="sm" variant={live ? "success" : "neutral"} dot={live} className={live ? FADED_SUCCESS : undefined}>{status}</Badge>
      </div>
      <p className="mt-3 rounded-lg border border-line/60 bg-sunken/60 px-[1.125rem] py-3 text-[0.875rem] leading-5 text-fg-soft">{greeting}</p>
      <div className="mt-3 flex items-center gap-2 text-[0.8125rem] text-muted">
        {answersToLabel}
        <Badge size="sm" variant="info" className={FADED_INFO}>{answersTo}</Badge>
      </div>
    </div>
  );
}

/** Skeleton bar chart. */
export function PreviewChart() {
  const h = [30, 42, 38, 58, 52, 70, 62, 48, 78, 84, 74, 92, 82, 66, 86, 70];
  return (
    <div className="h-[14.375rem] w-[35rem] rounded-xl border border-line px-4 pt-3">
      <div className={cn(bar, "h-[0.375rem] w-[6.25rem]")} />
      <div className="mt-[8.125rem] flex h-[5rem] items-end gap-[0.4375rem] pl-12">
        {h.map((v, i) => (
          <span key={i} className="w-[1.375rem] rounded-t-[0.1875rem] bg-raised" style={{ height: v }} />
        ))}
      </div>
    </div>
  );
}

/** Knowledge table skeleton with one real source row. */
export function PreviewKnowledge({ source, status }: { source?: string; status?: string }) {
  return (
    <div className="w-[35rem] overflow-hidden rounded-xl border border-line">
      <div className="h-[2.125rem] border-b border-line" />
      {source && (
        <div className="flex h-[2.5625rem] items-center gap-3 border-b border-line px-6 text-[0.875rem] text-fg-soft">
          <span className="grid size-4 place-items-center rounded-[0.25rem] bg-raised text-[0.5625rem]">{source[0]?.toUpperCase()}</span>
          {source}
          {status && <Badge size="sm" variant="info" className={cn("ml-auto mr-24", FADED_INFO)}>{status}</Badge>}
        </div>
      )}
      {[0, 1, 2, 3, 4].map((r) => (
        <div key={r} className="flex h-[2.5625rem] items-center gap-6 border-b border-line/60 px-6 last:border-0">
          <span className={cn(bar, "h-[0.3125rem] w-[6.25rem]")} />
          <span className={cn(bar, "ml-auto h-[0.3125rem] w-[3.75rem]")} />
        </div>
      ))}
    </div>
  );
}

/** Test chat: user question, assistant answer and a footnote line. */
export function PreviewTestChat({
  question,
  assistantName,
  answer,
  note,
  noteLink,
}: {
  question: string;
  assistantName: string;
  answer: string;
  note: string;
  noteLink?: string;
}) {
  return (
    <div className="w-[35rem] rounded-xl border border-line px-4 py-4">
      <div className="flex items-center gap-3 text-[0.875rem] text-fg">
        <LayoutGrid className="size-3.5 text-muted" />
        {question}
      </div>
      <div className="mt-3 pl-7 text-[0.8125rem] text-muted">{assistantName}</div>
      <div className="mt-1.5 flex items-start gap-3">
        <Sparkles className="mt-3 size-3.5 text-info" />
        <p className="flex-1 rounded-lg border border-line/60 bg-sunken/60 px-4 py-3 text-[0.875rem] leading-5 text-fg-soft">{answer}</p>
      </div>
      <div className="mt-3 flex items-center gap-2 pl-7 text-[0.8125rem] text-muted">
        {note}
        {noteLink && <Badge size="sm" variant="info" className={FADED_INFO}>{noteLink}</Badge>}
      </div>
    </div>
  );
}

/** Props shared by every onboarding-* screen for the surrounding chrome. */
export type FlowChrome = Pick<OnboardingFlowProps, "backLabel" | "loggedInAs" | "email" | "logOutLabel" | "copyright" | "footerLinks" | "steps">;

/** Single-line "add an item" input with a submit arrow, and removable chips beneath it. */
export function FlowChipInput({
  placeholder,
  chips,
  value,
  hint,
  addLabel,
  onChange,
  onAdd,
  onRemove,
  inputValue,
  defaultInputValue = "",
  onInputValueChange,
  labels,
  renderChipIcon,
}: {
  placeholder: string;
  /** Initial chips (uncontrolled). */
  chips: string[];
  /** Chips (controlled); wins over `chips` and is updated through `onChange`. */
  value?: string[];
  hint?: string;
  /** Accessible name of the submit arrow. */
  addLabel: string;
  /** Called with the whole list whenever a chip is added or removed. */
  onChange?: (chips: string[]) => void;
  /** Called with the new chip after it is added. */
  onAdd?: (chip: string) => void;
  /** Called with the chip after it is removed. */
  onRemove?: (chip: string) => void;
  /** Text in the field (controlled). */
  inputValue?: string;
  /** Initial text in the field when uncontrolled. */
  defaultInputValue?: string;
  /** Called with the text on every edit. */
  onInputValueChange?: (text: string) => void;
  /** Accessible name of each chip's remove button; "Remove <chip>" by default. */
  labels?: { remove?: (chip: string) => string };
  renderChipIcon?: (chip: string) => ReactNode;
}) {
  const [list, setList] = useControllableState<string[]>({ value, defaultValue: chips, onChange });
  const [text, setText] = useControllableState<string>({ value: inputValue, defaultValue: defaultInputValue, onChange: onInputValueChange });
  const add = () => {
    const v = text.trim();
    if (!v || list.includes(v)) return;
    setList([...list, v]);
    onAdd?.(v);
    setText("");
  };
  return (
    <div>
      <div className="flex h-[3.375rem] items-center gap-2 rounded-xl border border-line bg-surface/80 pl-[1.125rem] pr-3 focus-within:border-line-strong">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent text-[0.9375rem] text-fg outline-none placeholder:text-[#909096]"
        />
        <Plus aria-hidden className="size-4 text-muted" />
        <button type="button" aria-label={addLabel} onClick={add} className="grid size-8 place-items-center rounded-lg bg-solid text-solid-fg transition-colors hover:bg-solid-hover">
          <ArrowRight className="size-4" />
        </button>
      </div>
      <ul className="mt-3 flex flex-wrap justify-center gap-2">
        {list.map((c) => (
          <li key={c} className="flex h-8 items-center gap-2 rounded-lg bg-raised/70 pl-3 pr-2 text-[0.875rem] text-fg">
            {renderChipIcon?.(c)}
            {c}
            <button
              type="button"
              aria-label={labels?.remove?.(c) ?? `Remove ${c}`}
              onClick={() => {
                setList(list.filter((x) => x !== c));
                onRemove?.(c);
              }}
              className="text-muted hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      {hint && <p className="mt-3 text-center text-[0.8125rem] text-muted">{hint}</p>}
    </div>
  );
}
