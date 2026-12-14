/**
 * Shared frame + preview blocks for the onboarding-{website,brand,tone,ready} screens (batch scr4).
 * Full-bleed wizard (not the AppShell wizard): top bar (logo, Back, account), centred step column on the left, a
 * dimmed skeleton dashboard preview bleeding off the right edge, footer links.
 * Reuses: @/components/{button,badge}, screens/_layouts (screenRootClass/Style), lucide-react.
 */
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { ArrowLeft, ArrowRight, LogOut, Sparkles, LayoutGrid, PanelLeft, Plus, X } from "lucide-react";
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
  /** Accessible name of the logo. */
  logo: string;
  /** Spoken value of the progress bar: "Step 2 of 4". */
  stepOf: (step: number, total: number) => string;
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
  /** Lets `preview` fill the right side of the frame from the top edge (use with `OnboardingPreview`). */
  previewBleed?: boolean;
  onBack?: () => void;
  onLogOut?: () => void;
}

/** Wizard frame used by the onboarding-* screens. */
export function OnboardingFlow({
  labels, onFooterLink, backLabel, loggedInAs, email, logOutLabel, copyright, footerLinks, steps, stepIndex, title, subtitle, children, preview, glow, previewBleed, onBack, onLogOut,
  className, style, ...rest
}: OnboardingFlowProps) {
  const p = { backLabel, loggedInAs, email, logOutLabel, copyright, footerLinks, steps, stepIndex, title, subtitle, children, preview, glow, previewBleed, onBack, onLogOut };
  return (
    <div
      {...rest}
      className={cn(screenRootClass, "max-[879px]:!h-dvh max-[879px]:!w-full max-[879px]:overflow-y-auto max-[879px]:![zoom:1]", className)}
      style={{ ...screenRootStyle, ...style }}
    >
      <header className="absolute inset-x-0 top-0 z-20 flex h-[59px] items-center justify-between pl-[25.6px] pr-[24.2px]">
        <div className="flex items-center gap-[18.3px]">
          <span role="img" aria-label={labels?.logo ?? "Lumen"} className="grid size-[21.3px] place-items-center">
            <svg aria-hidden viewBox="0 0 24 24" className="size-full fill-white/92">
              <path d="M2 2h9v9H2zM14.5 2h6a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 13 9.5v-6A1.5 1.5 0 0 1 14.5 2zM3.5 13h6a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 9.5 22h-6A1.5 1.5 0 0 1 2 20.5v-6A1.5 1.5 0 0 1 3.5 13zM13 13h9v9h-9z" />
            </svg>
          </span>
          <button type="button" onClick={p.onBack} className={headerButton}>
            <ArrowLeft aria-hidden className="relative -left-[1.7px] -top-[1.7px] size-[14.5px] text-white/50" />
            <span className="relative top-[1.7px]">{p.backLabel}</span>
          </button>
        </div>
        <div className="flex min-w-0 items-center gap-[14px] text-[12.71px] text-muted">
          <span className="max-[879px]:min-w-0 max-[879px]:truncate">{p.loggedInAs} <span className="text-fg-soft">{p.email}</span></span>
          <button type="button" onClick={p.onLogOut} className={headerButton}>
            <LogOut aria-hidden className="size-[14.5px] text-white/50" />
            <span className="relative top-[1.7px]">{p.logOutLabel}</span>
          </button>
        </div>
      </header>

      <main className="absolute left-[148.5px] top-0 flex h-full w-[466px] flex-col items-center justify-center pt-[8.2px] max-[879px]:!left-0 max-[879px]:!w-full max-[879px]:px-6">
        <div
          role="progressbar"
          aria-label={labels?.setupProgress ?? "Setup progress"}
          aria-valuemin={0}
          aria-valuemax={p.steps}
          aria-valuenow={p.stepIndex + 1}
          aria-valuetext={(labels?.stepOf ?? defaultStepOf)(p.stepIndex + 1, p.steps)}
          className="mb-[22.2px] flex gap-[4.27px]"
        >
          {Array.from({ length: p.steps }, (_, i) => (
            <span key={i} className={cn("h-[3.41px] w-[17.06px] rounded-[1.7px]", i <= p.stepIndex ? "bg-white/92" : "bg-white/7")} />
          ))}
        </div>
        <h1 className="text-center text-[25.43px] font-medium leading-[30.7px] tracking-[-0.254px] text-white/92">{p.title}</h1>
        <p className="mt-[13.66px] text-center text-[13.77px] leading-[17px] text-fg-soft">{p.subtitle}</p>
        <div className="relative mt-[29.04px] w-full">
          {p.glow && (
            <FlowGlow />
          )}
          <div className="relative">{p.children}</div>
        </div>
      </main>

      {p.preview && (
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute max-[879px]:hidden overflow-hidden",
            p.previewBleed ? "inset-y-0 left-[771.3px] right-0" : "left-[48.125rem] top-[4.25rem] h-[55.25rem] w-[47.5rem]",
          )}
        >
          {p.preview}
        </div>
      )}

      <footer className="absolute inset-x-0 bottom-0 flex h-[52px] items-center gap-4 pb-0 pl-[25.6px] pr-6 pt-[3.4px] text-[12.71px] text-muted">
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

const ringRef = "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.3)]";

function FlowGlow() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -inset-x-[25.6px] -bottom-[13.7px] -top-[15.4px] rounded-[42.7px] opacity-60 blur-[10px] [background:radial-gradient(40%_70%_at_18%_60%,rgb(79_176_254/0.28),transparent),radial-gradient(40%_70%_at_82%_40%,rgb(255_80_110/0.2),transparent)]"
    />
  );
}

const defaultStepOf = (step: number, total: number) => `Step ${step} of ${total}`;

const headerButton =
  "inline-flex h-[27.3px] items-center gap-[6.8px] rounded-[6px] bg-[#18181a] pl-[7.4px] pr-[7.4px] text-[13.77px] font-medium text-white/92 " + ringRef + " transition-colors hover:bg-[#202023] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/50";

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
  continueLabel,
  onContinue,
  glow,
  hiddenChips,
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
  /** Accessible name of the add button. */
  addLabel: string;
  /** When set, the field ends in two buttons: a plus that adds the text and an arrow with this accessible name that calls `onContinue`. Without it the arrow adds. */
  continueLabel?: string;
  /** Called when the continue arrow is pressed. */
  onContinue?: () => void;
  /** Soft blue/red glow behind the field. */
  glow?: boolean;
  /** Chips that stay in the list (and in `onChange`) but are not drawn, e.g. items already shown elsewhere. */
  hiddenChips?: string[];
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
  const small = "grid size-[29.9px] place-items-center rounded-[8.5px] transition-colors [&_svg]:size-[14.5px]";
  return (
    <div>
      <div className="relative">
        {glow && <FlowGlow />}
      <div className={cn("flex h-[46.9px] items-center gap-[6px] rounded-[12.8px] bg-[#18181a] pl-[14.5px] pr-[8.5px] focus-within:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14),0_1px_2px_rgb(0_0_0/0.3)]", ringRef)}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder={placeholder}
          aria-label={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent text-[13.77px] text-fg outline-none placeholder:text-[#909096]"
        />
        {continueLabel ? (
          <>
            <button type="button" aria-label={addLabel} onClick={add} className={cn(small, "bg-[#18181a] text-white/92 hover:bg-[#202023]", ringRef)}>
              <Plus aria-hidden />
            </button>
            <button type="button" aria-label={continueLabel} onClick={onContinue} className={cn(small, "bg-white/92 text-[#111] hover:bg-white/82 light:bg-solid light:text-solid-fg light:hover:bg-solid-hover")}>
              <ArrowRight aria-hidden />
            </button>
          </>
        ) : (
          <>
            <Plus aria-hidden className="size-[14.5px] text-muted" />
            <button type="button" aria-label={addLabel} onClick={add} className={cn(small, "bg-solid text-solid-fg hover:bg-solid-hover")}>
              <ArrowRight aria-hidden />
            </button>
          </>
        )}
      </div>
      </div>
      <ul className="mt-[10.2px] flex min-h-[27.3px] flex-wrap justify-center gap-[6px]">
        {list.filter((c) => !hiddenChips?.includes(c)).map((c) => (
          <li key={c} className={cn("flex h-[27.3px] items-center gap-[4.3px] rounded-[7.7px] bg-[#18181a] pl-[9.4px] pr-[4.3px] text-[13.77px] font-medium text-white/92", ringRef)}>
            {renderChipIcon?.(c)}
            {c}
            <button
              type="button"
              aria-label={labels?.remove?.(c) ?? `Remove ${c}`}
              onClick={() => {
                setList(list.filter((x) => x !== c));
                onRemove?.(c);
              }}
              className="grid size-[18.8px] place-items-center text-muted hover:text-fg"
            >
              <X aria-hidden className="size-[12.8px]" />
            </button>
          </li>
        ))}
      </ul>
      {hint && <p className="mt-3 text-center text-[13px] text-muted">{hint}</p>}
    </div>
  );
}

const Z = 0.586;
/** Reference stage px to native px (the screens render at native size under CSS zoom 0.586). */
const u = (n: number) => `${+(n / Z).toFixed(2)}px`;

/** Texts of the section headings in `OnboardingPreview`. */
export interface OnboardingPreviewLabels {
  assistant: string;
  conversations: string;
  knowledge: string;
  testChat: string;
}

const defaultPreviewLabels: OnboardingPreviewLabels = { assistant: "Your assistant", conversations: "Conversations", knowledge: "Knowledge", testChat: "Test chat" };

export interface OnboardingPreviewProps {
  /** Distance of the panel's top edge from the top of the frame, in native px (negative scrolls the dashboard up). */
  top?: number;
  /** Headings of the four sections. */
  labels?: Partial<OnboardingPreviewLabels>;
  /** Workspace name drawn above the sidebar (shown only when given). */
  workspace?: string;
  /** Page title in the top row ("Overview"). Skeleton when omitted. */
  crumb?: string;
  /** Tab labels. Skeleton chips when omitted. */
  tabs?: string[];
  /** Stat tiles (label and value). Skeleton tiles when omitted. */
  stats?: { label: string; value: string }[];
  /** The assistant card. */
  assistant?: { name: string; status: string; live?: boolean; greeting: string; answersToLabel: string; answersTo: string };
  /** First real row of the knowledge table. */
  knowledge?: { source: string; status?: string; statusTone?: "neutral" | "info" };
  /** The test chat card. */
  testChat?: { question: string; assistantName: string; answer: string; note: string; noteLink?: string };
}

function At({ x, y, w, h, className, style, children }: { x: number; y: number; w?: number; h?: number; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <span
      className={cn("absolute block", className)}
      style={{ left: u(x), top: u(y), width: w === undefined ? undefined : u(w), height: h === undefined ? undefined : u(h), ...style }}
    >
      {children}
    </span>
  );
}

const ringHair = "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.07)]";
const sk = "bg-white/6";

function Sk({ x, y, w, h = 5, r = 2.5 }: { x: number; y: number; w: number; h?: number; r?: number }) {
  return <At x={x} y={y} w={w} h={h} className={sk} style={{ borderRadius: u(r) }} />;
}

function PixelGrid({ x, y, tone }: { x: number; y: number; tone: "white" | "blue" }) {
  const cells = tone === "white"
    ? Array.from({ length: 9 }, (_, i) => [x + (i % 3) * 2.75, y + Math.floor(i / 3) * 3] as const)
    : ([[0, 0], [1, 0], [2, 0], [1, 1], [2, 1], [2, 2]] as const).map(([i, j]) => [x + i * 2.75, y + j * 2.75] as const);
  return (
    <>
      {cells.map(([cx, cy], i) => (
        <At key={i} x={cx} y={cy} w={2} h={2} className={tone === "white" ? "bg-white/92" : "bg-[#4d8dff]/85"} style={{ borderRadius: u(0.5) }} />
      ))}
    </>
  );
}

function Pill({ children, tone = "neutral", dot }: { children: ReactNode; tone?: "neutral" | "info" | "success"; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap text-[11.66px] font-medium leading-[14.5px]",
        tone === "neutral" && "bg-white/7 text-white/60",
        tone === "info" && "bg-[#4fb0fe]/10 text-[#4fb0fe]",
        tone === "success" && "bg-[#5fc88a]/14 text-[#7dcf9f]",
      )}
      style={{ height: u(12), paddingInline: u(4), borderRadius: u(3), gap: u(3) }}
    >
      {dot && <i className="rounded-full bg-current" style={{ width: u(3), height: u(3) }} />}
      {children}
    </span>
  );
}

function PCard({ x, y, w, h, className, children }: { x: number; y: number; w: number; h: number; className?: string; children?: ReactNode }) {
  return (
    <At x={x} y={y} w={w} h={h} className={cn(ringHair, className)} style={{ borderRadius: u(6) }}>
      {children}
    </At>
  );
}

function PHeading({ y, children }: { y: number; children: ReactNode }) {
  return (
    <>
      <At x={10} y={y} className="whitespace-nowrap text-[14.83px] font-medium text-white/92" style={{ lineHeight: u(10.5) }}>{children}</At>
      <Sk x={10} y={y + 14} w={154} />
    </>
  );
}

const hairBottom = "[box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.07)]";
const hairRight = "[box-shadow:inset_-0.5px_0_0_0_rgb(255_255_255/0.07)]";

const SIDEBAR = [[47, 42], [37.5, 47], [49.5, 44.5], [35, 39.5], [52, 43.5, 37.5], [44.5, 39.5], [49.5, 35, 42]];
const CHART_X = [0, 16.5, 33.5, 50, 67, 83.5, 100.5, 117, 133.5, 150.5, 167, 184, 200.5, 217.5, 234, 250.5, 267.5, 284, 301, 317.5, 334.5];
const CHART_H = [36, 44.5, 40, 53.5, 49, 62.5, 56, 47, 67, 74, 65, 78, 71.5, 58, 67, 80.5, 87, 78, 69.5, 82.5, 91.5];

function PTable({ y, h, header, rows, first }: { y: number; h: number; header?: boolean; rows: number; first?: { source: string; status?: string; statusTone?: "neutral" | "info" } }) {
  const top = header ? 22.5 : 0;
  return (
    <PCard x={10} y={y} w={506.5} h={h}>
      {header && (
        <At x={0} y={0} w={506.5} h={22.5} className={cn("bg-white/2", hairBottom)}>
          <At x={0} y={0} w={27.5} h={22.5} className={hairRight}><Sk x={10} y={8.5} w={7.5} /></At>
          <At x={27.5} y={0} w={124} h={22.5} className={hairRight}><Sk x={7} y={8.5} w={35} /></At>
          <At x={151.5} y={0} w={74.5} h={22.5} className={hairRight}><Sk x={7.5} y={8.5} w={25} /></At>
          <Sk x={233.5} y={8.5} w={44.5} />
        </At>
      )}
      {Array.from({ length: rows }, (_, r) => {
        const ry = top + r * 21;
        const real = r === 0 && first;
        return (
          <At key={r} x={0} y={ry} w={506.5} h={21} className={r === rows - 1 && !header ? undefined : hairBottom}>
            <At x={0} y={0} w={27.5} h={21} className={hairRight}><Sk x={10} y={8} w={7.5} /></At>
            <At x={27.5} y={0} w={124} h={21} className={hairRight}>
              {real ? (
                <>
                  <At x={7} y={6.5} w={8} h={8} className="grid place-items-center bg-white/92 text-[9.2px] font-medium text-[#111]" style={{ borderRadius: u(2.5), lineHeight: u(8) }}>{first.source[0]?.toUpperCase()}</At>
                  <At x={21} y={5.5} className="whitespace-nowrap text-[13.77px] font-medium text-white/92" style={{ lineHeight: u(10) }}>{first.source}</At>
                </>
              ) : (
                <>
                  <Sk x={7} y={7.5} w={6} h={6} r={2} />
                  <Sk x={18.5} y={8} w={64.5} />
                </>
              )}
            </At>
            <At x={151.5} y={0} w={74.5} h={21} className={hairRight}>
              {real ? (
                first.status ? <At x={7} y={4.5}><Pill tone={first.statusTone ?? "info"} dot={(first.statusTone ?? "info") === "info"}>{first.status}</Pill></At> : null
              ) : (
                <>
                  <Sk x={7.5} y={7.5} w={6} h={6} r={2} />
                  <Sk x={18.5} y={8} w={32.5} />
                </>
              )}
            </At>
            <Sk x={233.5} y={7.5} w={6} h={6} r={2} />
            <Sk x={244.5} y={8} w={64.5} />
          </At>
        );
      })}
    </PCard>
  );
}

function PChart({ y }: { y: number }) {
  return (
    <PCard x={10} y={y} w={506.5} h={152.5}>
      <At x={0} y={0} w={506.5} h={22.5} className={hairBottom}>
        <Sk x={8.5} y={8} w={6} h={6} r={2} />
        <Sk x={25} y={9} w={54.5} />
      </At>
      {[0, 1, 2, 3, 4].map((i) => <Sk key={i} x={8.5} y={31 + i * 26.75} w={16} />)}
      <At
        x={33.5}
        y={31}
        w={464.5}
        h={114}
        style={{ backgroundImage: `repeating-linear-gradient(rgb(255 255 255/0.07) 0px, rgb(255 255 255/0.07) ${u(0.5)}, transparent ${u(0.5)}, transparent ${u(28.5)})` }}
      >
        {CHART_X.map((cx, i) => (
          <At key={i} x={cx} y={112 - CHART_H[i]} w={13} h={CHART_H[i]} className={sk} style={{ borderRadius: u(2) }} />
        ))}
      </At>
    </PCard>
  );
}

/**
 * Skeleton dashboard drawn behind the onboarding steps: a sidebar of grey bars and one long page (stats, assistant, conversations
 * chart, knowledge table, test chat). Every step shows the same panel scrolled to its own section with `top`, and fills in the
 * pieces it knows. Decorative: hidden from assistive technology by the frame. Pass it to `OnboardingFlow` with `previewBleed`.
 */
export function OnboardingPreview({ top = 0, labels, workspace, crumb, tabs, stats, assistant, knowledge, testChat }: OnboardingPreviewProps) {
  const t = { ...defaultPreviewLabels, ...labels };
  let gy = 39.75;
  const sidebar = SIDEBAR.map((widths, g) => {
    const y0 = gy;
    gy += 11.5 + widths.length * 6 + (widths.length - 1) * 7.5 + 14;
    return (
      <span key={g}>
        <Sk x={10} y={y0} w={18.5} h={3.5} />
        {widths.map((w, i) => (
          <span key={i}>
            <Sk x={10} y={y0 + 11.5 + i * 13.5} w={6} h={6} r={2} />
            <Sk x={22.5} y={y0 + 12 + i * 13.5} w={w} />
          </span>
        ))}
      </span>
    );
  });
  const chipWidths = [84.5, 69.5, 94.5, 79.5];
  const skeletonTabs = [59.5, 44.5, 69.5, 54.5];
  let tx = 10;
  const tabChips = (tabs ?? skeletonTabs).map((tab, i) => {
    const x = tx;
    const real = typeof tab === "string";
    const w = real ? undefined : chipWidths[i];
    const chip = (
      <span
        key={i}
        className={cn("absolute flex items-center", ringHair, real && i === 0 && "bg-white/2")}
        style={{ left: u(x), top: u(6), height: u(17.5), width: w === undefined ? undefined : u(w), paddingLeft: u(6), paddingRight: u(7), gap: u(5.5), borderRadius: u(4.5) }}
      >
        <i className={cn(sk, "shrink-0")} style={{ width: u(6), height: u(6), borderRadius: u(2) }} />
        {real ? (
          <span className={cn("whitespace-nowrap text-[12.71px] font-medium", i === 0 ? "text-white/92" : "text-white/60")}>{tab}</span>
        ) : (
          <i className={sk} style={{ width: u(tab), height: u(5), borderRadius: u(2.5) }} />
        )}
      </span>
    );
    tx += (real ? tab.length * 6.3 + 24.5 : (w as number)) + 5;
    return chip;
  });
  const statTiles = [0, 1, 2].map((i) => {
    const s = stats?.[i];
    return (
      <PCard key={i} x={10 + i * 171.5} y={72} w={164} h={51}>
        {s ? (
          <>
            <At x={10} y={7.5} className="whitespace-nowrap text-[12.71px] text-white/60" style={{ lineHeight: u(9.5) }}>{s.label}</At>
            <At x={10} y={22} className="whitespace-nowrap text-[19.06px] font-medium tabular-nums text-white/92" style={{ lineHeight: u(13) }}>{s.value}</At>
          </>
        ) : (
          <>
            <Sk x={10} y={10} w={39.5} />
            <Sk x={10} y={23.5} w={27.5} h={10} r={3} />
          </>
        )}
      </PCard>
    );
  });
  return (
    <div
      className={cn("absolute bg-[#0e0e10]", ringRef)}
      style={{ left: 0, top, width: u(670.5), height: u(1193), borderRadius: u(7.5) }}
    >
      {workspace && (
        <>
          <At x={10} y={11.5} w={10} h={10} className="grid place-items-center bg-white/92 text-[10.51px] font-medium text-[#111]" style={{ borderRadius: u(2.5), lineHeight: u(10) }}>{workspace[0]}</At>
          <At x={25} y={11.5} className="whitespace-nowrap text-[13.77px] font-medium text-white/92" style={{ lineHeight: u(10) }}>{workspace}</At>
          <At x={70} y={15} w={2.5} h={2.5} className="rounded-full bg-white/42" />
        </>
      )}
      {sidebar}
      <At x={144} y={5} w={526.5} h={1183.5} className={cn("bg-[#18181a]", ringRef)} style={{ borderRadius: u(6) }}>
        <At x={0} y={0} w={526.5} h={30} className={hairBottom}>
          <PanelLeft aria-hidden className="absolute text-white/50 light:text-black/60" style={{ left: u(10), top: u(10.5), width: u(8.5), height: u(8.5) }} />
          {crumb ? (
            <At x={26} y={10} className="whitespace-nowrap text-[13.77px] font-medium text-white/60" style={{ lineHeight: u(10) }}>{crumb}</At>
          ) : (
            <Sk x={26} y={12.5} w={36.5} />
          )}
        </At>
        <At x={0} y={30} w={526.5} h={30} className={hairBottom}>{tabChips}</At>
        {statTiles}

        <PHeading y={138.5}>{t.assistant}</PHeading>
        <PCard x={10} y={166.5} w={506.5} h={104.5}>
          {assistant && (
            <>
              <PixelGrid x={11} y={14.5} tone="blue" />
              <At x={26} y={13.5} className="flex items-center whitespace-nowrap" style={{ gap: u(7), height: u(10) }}>
                <span className="text-[13.77px] font-medium text-white/92" style={{ lineHeight: u(10) }}>{assistant.name}</span>
                <Pill tone={assistant.live ? "success" : "neutral"} dot={assistant.live}>{assistant.status}</Pill>
              </At>
              <At x={10} y={36} w={261} h={37.5} className={cn("bg-white/2", ringHair)} style={{ borderRadius: u(2.5) }}>
                <At x={8.5} y={7.5} w={244} className="text-[13.77px] text-white/92" style={{ lineHeight: u(11.25) }}>{assistant.greeting}</At>
              </At>
              <At x={10} y={83} className="flex items-center whitespace-nowrap" style={{ gap: u(4.5), height: u(9.5) }}>
                <span className="text-[12.71px] text-white/50 light:text-black/60" style={{ lineHeight: u(9.5) }}>{assistant.answersToLabel}</span>
                <Pill tone="info">{assistant.answersTo}</Pill>
              </At>
            </>
          )}
        </PCard>

        <PHeading y={286.5}>{t.conversations}</PHeading>
        <PChart y={314.5} />

        <PHeading y={482.5}>{t.knowledge}</PHeading>
        <PTable y={510.5} h={149} header rows={6} first={knowledge} />

        <PHeading y={675}>{t.testChat}</PHeading>
        <PCard x={10} y={703} w={506.5} h={156.5}>
          {testChat && (
            <>
              <PixelGrid x={11} y={17} tone="white" />
              <At x={28.5} y={13.5} className="whitespace-nowrap">
                <span
                  className={cn("flex items-center bg-[#18181a] text-[13.77px] text-white/92", ringRef)}
                  style={{ height: u(17), paddingInline: u(6), borderRadius: u(2.5), lineHeight: u(10) }}
                >
                  {testChat.question}
                </span>
              </At>
              <At x={27.5} y={42} className="whitespace-nowrap text-[12.71px] font-medium text-white/60" style={{ lineHeight: u(9.5) }}>{testChat.assistantName}</At>
              <PixelGrid x={11} y={62} tone="blue" />
              <At x={26} y={54.5} w={232} h={37.5} className={cn("bg-white/2", ringHair)} style={{ borderRadius: u(2.5) }}>
                <At x={8.5} y={7.5} w={178.5} className="text-[13.77px] text-white/92" style={{ lineHeight: u(11.25) }}>{testChat.answer}</At>
              </At>
              <At x={26} y={100.5} className="flex items-center whitespace-nowrap" style={{ gap: u(6), height: u(9.5) }}>
                <span className="text-[12.71px] text-white/92" style={{ lineHeight: u(9.5) }}>{testChat.note}</span>
                {testChat.noteLink && <Pill tone="info">{testChat.noteLink}</Pill>}
              </At>
            </>
          )}
        </PCard>

        <PCard x={10} y={876.5} w={249.5} h={112}>
          <Sk x={10} y={10} w={54.5} />
          <Sk x={10} y={23.5} w={99.5} />
        </PCard>
        <PCard x={267} y={876.5} w={249.5} h={112}>
          <Sk x={10} y={10} w={54.5} />
          <Sk x={10} y={23.5} w={99.5} />
        </PCard>
        <PTable y={1032} h={126.5} rows={6} />
      </At>
    </div>
  );
}
