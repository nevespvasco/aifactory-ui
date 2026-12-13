import { useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Accordion } from "radix-ui";
import { Check, ChevronDown, Minimize2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface SetupGuideItem {
  /** Stable id passed to `onItemToggle`. */
  id: string;
  /** Step label. */
  label: ReactNode;
  /** Whether the step is complete. */
  done?: boolean;
}

export interface SetupGuideSection {
  /** Stable id (accordion value). */
  id: string;
  /** Section heading. Struck through once every item is done. */
  title: ReactNode;
  /** Steps in the section. The first incomplete one is highlighted as the current step. */
  items: SetupGuideItem[];
}

/** Every piece of UI text the card owns, so it can be translated. */
export interface SetupGuideLabels {
  /** Text of the header action (overridden by `editLabel`). */
  edit: string;
  /** Accessible name of the minimise button. */
  minimize: string;
  /** Accessible name of the same button while the card is minimised. */
  expand: string;
  /** Accessible name of the close button. */
  close: string;
  /** Accessible name of the progress bar. */
  setupProgress: string;
}

export interface SetupGuideProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Card heading. */
  title: ReactNode;
  /** Sections and their steps. */
  sections: SetupGuideSection[];
  /** Ids of the sections that are expanded (controlled). */
  openSections?: string[];
  /** Ids of the sections expanded on first render. Defaults to the first section with work left. */
  defaultOpenSections?: string[];
  /** Called when sections are expanded or collapsed. */
  onOpenSectionsChange?: (ids: string[]) => void;
  /** Called when a step's checkbox is toggled. If omitted the guide tracks completion itself. */
  onItemToggle?: (sectionId: string, itemId: string, done: boolean) => void;
  /** Label of the text action in the header (wins over `labels.edit`); hidden when `onEdit` is not provided. */
  editLabel?: ReactNode;
  /** Called when the Edit action is pressed. */
  onEdit?: () => void;
  /** Called when the minimise button is pressed. Hidden when omitted. */
  onMinimize?: () => void;
  /** Whether the card is collapsed to its header (controlled). */
  minimized?: boolean;
  /** Whether the card starts collapsed to its header. */
  defaultMinimized?: boolean;
  /** Called when the card is collapsed or expanded by the minimise button. */
  onMinimizedChange?: (minimized: boolean) => void;
  /** Called when the close button is pressed. Hidden when omitted. */
  onClose?: () => void;
  /** Override any UI text. */
  labels?: Partial<SetupGuideLabels>;
  className?: string;
}

const defaultLabels: SetupGuideLabels = {
  edit: "Edit",
  minimize: "Minimize setup guide",
  expand: "Expand setup guide",
  close: "Close setup guide",
  setupProgress: "Setup guide progress",
};

const iconBtn =
  "inline-flex size-7 items-center justify-center rounded-md text-white/50 transition-colors duration-100 hover:bg-white/4 hover:text-white/90";

/** Onboarding checklist: overall progress, collapsible sections and checkable steps. */
export function SetupGuide({
  title,
  sections,
  openSections,
  defaultOpenSections,
  onOpenSectionsChange,
  onItemToggle,
  editLabel,
  onEdit,
  onMinimize,
  minimized: minimizedProp,
  defaultMinimized = false,
  onMinimizedChange,
  onClose,
  labels,
  className,
  ...rest
}: SetupGuideProps) {
  const t = { ...defaultLabels, ...labels };
  const [minimized, setMinimized] = useControllableState({ value: minimizedProp, defaultValue: defaultMinimized, onChange: onMinimizedChange });
  const bodyId = useId();
  const [staged, setStaged] = useState(false);
  const [local, setLocal] = useState<Record<string, boolean>>({});
  const isDone = (s: SetupGuideSection, it: SetupGuideItem) => local[`${s.id}/${it.id}`] ?? !!it.done;

  const all = sections.flatMap((s) => s.items.map((it) => isDone(s, it)));
  const total = all.length;
  const done = all.filter(Boolean).length;
  const firstOpen = sections.find((s) => s.items.some((it) => !it.done))?.id;

  const toggle = (s: SetupGuideSection, it: SetupGuideItem) => {
    const next = !isDone(s, it);
    if (onItemToggle) onItemToggle(s.id, it.id, next);
    else setLocal((m) => ({ ...m, [`${s.id}/${it.id}`]: next }));
  };

  return (
    <section aria-label={typeof title === "string" ? title : undefined} {...rest} className={cn("w-[20rem] rounded-[10px] bg-surface text-[0.8125rem] ring-card", className)}>
      <header className="px-4 pb-[13px] pt-3">
        <div className="-mr-1.5 flex h-7 items-center">
          <h3 className="m-0 text-[0.9375rem] font-medium leading-5 text-white">{title}</h3>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="ml-auto mr-0.5 h-7 rounded-md px-2 text-[0.8125rem] font-medium text-white/62 transition-colors duration-100 hover:bg-white/4 hover:text-white/90"
            >
              {editLabel ?? t.edit}
            </button>
          )}
          {onMinimize && (
            <button
              type="button"
              aria-label={minimized ? t.expand : t.minimize}
              aria-expanded={!minimized}
              aria-controls={bodyId}
              onClick={() => {
                setMinimized(!minimized);
                onMinimize();
              }}
              className={cn(iconBtn, "mr-0.5")}
            >
              <Minimize2 className="size-4" strokeWidth={1.5} />
            </button>
          )}
          {onClose && (
            <button type="button" aria-label={t.close} onClick={onClose} className={iconBtn}>
              <X className="size-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <div
            role="progressbar"
            aria-label={t.setupProgress}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            className="h-1 flex-1 overflow-hidden rounded-[2px] bg-white/8"
          >
            <div
              className="h-full rounded-[0.5px] bg-[#4fb0fe] transition-[width] duration-[550ms] ease-out-quint"
              style={{ width: `${total ? (done / total) * 100 : 0}%` }}
            />
          </div>
          <span className="text-[0.75rem] leading-[15px] tabular-nums text-muted">
            {done}/{total}
          </span>
        </div>
      </header>
      <div
        id={bodyId}
        inert={minimized}
        className={cn("grid transition-[grid-template-rows] duration-[400ms] ease-out-quint", minimized ? "grid-rows-[0fr]" : "grid-rows-[1fr]")}
      >
        <div className="min-h-0 overflow-hidden rounded-b-[10px]">
      <Accordion.Root
        type="multiple"
        value={openSections}
        defaultValue={defaultOpenSections ?? (firstOpen ? [firstOpen] : [])}
        onValueChange={(ids) => {
          setStaged(true);
          onOpenSectionsChange?.(ids);
        }}
        className="flex flex-col gap-0.5 border-t border-white/8 p-1"
      >
        {sections.map((s) => {
          const complete = s.items.length > 0 && s.items.every((it) => isDone(s, it));
          const currentId = s.items.find((it) => !isDone(s, it))?.id;
          return (
            <Accordion.Item
              key={s.id}
              value={s.id}
              className="rounded-[8px] transition-colors duration-200 data-[state=open]:bg-white/3"
            >
              <Accordion.Header className="m-0">
                <Accordion.Trigger className="group flex h-9 w-full items-center justify-between rounded-lg pl-3 pr-2 transition-colors duration-200 data-[state=closed]:hover:bg-white/4 text-left -outline-offset-2">
                  <span
                    className={cn(
                      "font-medium transition-colors duration-200",
                      complete ? "text-white/46 line-through" : "text-white",
                    )}
                  >
                    {s.title}
                  </span>
                  <ChevronDown
                    className="size-4 text-white/50 transition-transform duration-[320ms] ease-out-quint group-data-[state=open]:rotate-180"
                    strokeWidth={1.5}
                  />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="overflow-hidden data-[state=closed]:animate-[sg-up_200ms_var(--ease-out-quint)] data-[state=open]:animate-[sg-down_220ms_var(--ease-out-quint)]">
                <ul className="m-0 list-none px-1 pb-1.5">
                  {s.items.map((it, n) => {
                    const checked = isDone(s, it);
                    const current = it.id === currentId;
                    return (
                      <li
                        key={it.id}
                        className={staged ? "animate-[ui-in_0.32s_var(--ease-out-quint)_both] [--in-y:4px]" : undefined}
                        style={staged ? { animationDelay: `${n * 40}ms` } : undefined}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => toggle(s, it)}
                          className="group/item flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left transition-colors duration-100 hover:bg-white/4 -outline-offset-2"
                        >
                          {checked ? (
                            <span className="flex size-4 shrink-0 animate-[ui-pop_0.42s_var(--ease-out-quint)_both] items-center justify-center rounded-full bg-[#4fb0fe] text-[#101012] [--pop-from:0.5]">
                              <Check className="size-2.5" strokeWidth={3} />
                            </span>
                          ) : current ? (
                            <span className="size-4 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.26)] transition-shadow duration-[160ms] group-hover/item:shadow-[inset_0_0_0_1px_#4fb0fe]" />
                          ) : (
                            <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0 text-white/30">
                              <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2.2 2.2" />
                            </svg>
                          )}
                          <span
                            className={cn(
                              "truncate transition-colors duration-[250ms]",
                              checked || !current ? "text-white/46" : "text-white/90",
                            )}
                          >
                            {it.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </Accordion.Content>
            </Accordion.Item>
          );
        })}
      </Accordion.Root>
        </div>
      </div>
      <style>{`
        @keyframes sg-down { from { height: 0; opacity: 0 } to { height: var(--radix-accordion-content-height); opacity: 1 } }
        @keyframes sg-up { from { height: var(--radix-accordion-content-height); opacity: 1 } to { height: 0; opacity: 0 } }
      `}</style>
    </section>
  );
}
