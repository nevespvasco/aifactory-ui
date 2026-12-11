import { useState, type HTMLAttributes, type ReactNode } from "react";
import { Accordion } from "radix-ui";
import { Check, ChevronDown, Minimize2, X } from "lucide-react";
import { cn } from "@/lib/cn";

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
  /** Called when the close button is pressed. Hidden when omitted. */
  onClose?: () => void;
  /** Override any UI text. */
  labels?: Partial<SetupGuideLabels>;
  className?: string;
}

const defaultLabels: SetupGuideLabels = {
  edit: "Edit",
  minimize: "Minimize",
  close: "Close",
  setupProgress: "Setup progress",
};

const iconBtn =
  "inline-flex size-6 items-center justify-center rounded-sm text-muted transition-colors duration-150 hover:bg-raised hover:text-fg";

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
  onClose,
  labels,
  className,
  ...rest
}: SetupGuideProps) {
  const t = { ...defaultLabels, ...labels };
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
    <section {...rest} className={cn("w-[20rem] overflow-hidden rounded-xl border border-line bg-surface text-[0.8125rem] shadow-card", className)}>
      <header className="px-4 pb-[0.875rem] pt-[0.875rem]">
        <div className="flex items-center gap-1">
          <h3 className="m-0 flex-1 text-[0.9375rem] font-medium leading-6 text-fg">{title}</h3>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="mr-1.5 rounded-sm px-1 text-[0.8125rem] font-medium text-fg-soft transition-colors duration-150 hover:text-fg"
            >
              {editLabel ?? t.edit}
            </button>
          )}
          {onMinimize && (
            <button type="button" aria-label={t.minimize} onClick={onMinimize} className={iconBtn}>
              <Minimize2 className="size-[0.9375rem]" strokeWidth={1.5} />
            </button>
          )}
          {onClose && (
            <button type="button" aria-label={t.close} onClick={onClose} className={cn(iconBtn, "-mr-1")}>
              <X className="size-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <div
            role="progressbar"
            aria-label={t.setupProgress}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            className="h-1 flex-1 overflow-hidden rounded-full bg-[#2c2c2f]"
          >
            <div
              className="h-full rounded-full bg-[#4da2f4] transition-[width] duration-500 ease-out-quint"
              style={{ width: `${total ? (done / total) * 100 : 0}%` }}
            />
          </div>
          <span className="text-[0.75rem] leading-none tabular-nums text-subtle">
            {done}/{total}
          </span>
        </div>
      </header>
      <Accordion.Root
        type="multiple"
        value={openSections}
        defaultValue={defaultOpenSections ?? (firstOpen ? [firstOpen] : [])}
        onValueChange={onOpenSectionsChange}
        className="flex flex-col gap-[1.5px] border-t border-line p-1"
      >
        {sections.map((s) => {
          const complete = s.items.length > 0 && s.items.every((it) => isDone(s, it));
          const currentId = s.items.find((it) => !isDone(s, it))?.id;
          return (
            <Accordion.Item
              key={s.id}
              value={s.id}
              className="rounded-lg transition-colors duration-200 data-[state=open]:bg-[#232325]"
            >
              <Accordion.Header className="m-0">
                <Accordion.Trigger className="group flex h-[2.3125rem] w-full items-center justify-between rounded-lg pl-3 pr-2.5 text-left -outline-offset-2">
                  <span
                    className={cn(
                      "font-medium transition-colors duration-200",
                      complete ? "text-subtle line-through" : "text-fg",
                    )}
                  >
                    {s.title}
                  </span>
                  <ChevronDown
                    className="size-4 text-fg-soft transition-transform duration-200 ease-out-quint group-hover:text-fg group-data-[state=open]:rotate-180"
                    strokeWidth={1.5}
                  />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="overflow-hidden data-[state=closed]:animate-[sg-up_200ms_var(--ease-out-quint)] data-[state=open]:animate-[sg-down_220ms_var(--ease-out-quint)]">
                <ul className="m-0 list-none p-0 pb-[0.3125rem]">
                  {s.items.map((it) => {
                    const checked = isDone(s, it);
                    const current = it.id === currentId;
                    return (
                      <li key={it.id}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          onClick={() => toggle(s, it)}
                          className="group/item flex h-8 w-full items-center gap-[0.625rem] rounded-md px-3 text-left -outline-offset-2"
                        >
                          <span
                            className={cn(
                              "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-150",
                              checked
                                ? "border-[#4da2f4] bg-[#4da2f4] text-[#101012]"
                                : current
                                  ? "border-muted group-hover/item:border-fg"
                                  : "border-dashed border-subtle group-hover/item:border-muted",
                            )}
                          >
                            {checked && <Check className="size-2.5" strokeWidth={3} />}
                          </span>
                          <span
                            className={cn(
                              "truncate transition-colors duration-150",
                              checked
                                ? "text-subtle line-through"
                                : current
                                  ? "text-fg"
                                  : "text-muted group-hover/item:text-fg-soft",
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
      <style>{`
        @keyframes sg-down { from { height: 0; opacity: 0 } to { height: var(--radix-accordion-content-height); opacity: 1 } }
        @keyframes sg-up { from { height: var(--radix-accordion-content-height); opacity: 1 } to { height: 0; opacity: 0 } }
      `}</style>
    </section>
  );
}
