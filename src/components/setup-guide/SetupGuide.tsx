import { useId, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { ChevronDown, Maximize2, Minimize2, X } from "lucide-react";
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
  /** Let several sections stay open at once. By default opening a section closes the one that was open. */
  multiple?: boolean;
  /** Steps are done in order: within a section only the current step and the completed ones can be toggled. */
  sequential?: boolean;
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

const QUINT = "cubic-bezier(0.22,1,0.36,1)";

function CheckMark() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden
      className="absolute inset-0 size-4 animate-[ui-pop_0.42s_cubic-bezier(0.22,1,0.36,1)] [--pop-from:0.5]"
    >
      <circle cx="8" cy="8" r="7" fill="#4fb0fe" />
      <path d="M5.2 8.2 7.1 10.1 10.6 6.2" fill="none" stroke="#101012" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Onboarding checklist: overall progress, collapsible sections and checkable steps. */
export function SetupGuide({
  title,
  sections,
  openSections,
  defaultOpenSections,
  onOpenSectionsChange,
  multiple = false,
  sequential = false,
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
  const baseId = useId();
  const [local, setLocal] = useState<Record<string, boolean>>({});
  const isDone = (s: SetupGuideSection, it: SetupGuideItem) => local[`${s.id}/${it.id}`] ?? !!it.done;
  const firstOpen = sections.find((s) => s.items.some((it) => !it.done))?.id;
  const [open, setOpen] = useControllableState<string[]>({
    value: openSections,
    defaultValue: defaultOpenSections ?? (firstOpen ? [firstOpen] : []),
    onChange: onOpenSectionsChange,
  });

  const all = sections.flatMap((s) => s.items.map((it) => isDone(s, it)));
  const total = all.length;
  const done = all.filter(Boolean).length;

  const toggle = (s: SetupGuideSection, it: SetupGuideItem) => {
    const next = !isDone(s, it);
    if (onItemToggle) onItemToggle(s.id, it.id, next);
    else setLocal((m) => ({ ...m, [`${s.id}/${it.id}`]: next }));
  };
  const toggleSection = (id: string) => {
    const isOpen = open.includes(id);
    setOpen(isOpen ? open.filter((x) => x !== id) : multiple ? [...open, id] : [id]);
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
              {minimized ? (
                <Maximize2 key="expand" className="size-4" strokeWidth={1.5} />
              ) : (
                <Minimize2 key="minimize" className="size-4" strokeWidth={1.5} />
              )}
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
              className="h-full origin-left rounded-[0.5px] bg-[#4fb0fe] [transition:transform_0.7s_cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `scaleX(${total ? done / total : 0})` }}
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
        className={cn("grid border-t border-white/8", minimized ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100")}
        style={{ transition: `grid-template-rows 0.42s ${QUINT}, opacity 0.26s ease` }}
      >
        <div className="min-h-0 overflow-hidden rounded-b-[10px]">
          <div className="flex flex-col gap-0.5 p-1">
            {sections.map((s) => {
              const isOpen = open.includes(s.id);
              const complete = s.items.length > 0 && s.items.every((it) => isDone(s, it));
              const currentId = s.items.find((it) => !isDone(s, it))?.id;
              return (
                <div key={s.id} className="relative isolate rounded-[8px]">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`${baseId}${s.id}`}
                    onClick={() => toggleSection(s.id)}
                    className={cn(
                      "flex h-9 w-full items-center justify-between rounded-lg pl-3 pr-2 text-left transition-colors duration-100 -outline-offset-2",
                      !isOpen && "hover:bg-white/4",
                    )}
                  >
                    <span
                      className={cn("font-medium leading-5 [transition:color_0.3s_ease]", complete ? "text-white/50 light:text-black/60 line-through" : "text-white")}
                    >
                      {s.title}
                    </span>
                    <ChevronDown
                      className={cn("size-4 text-white/50 [transition:transform_0.32s_cubic-bezier(0.22,1,0.36,1)]", isOpen && "[transform:rotate(180deg)]")}
                      strokeWidth={1.5}
                    />
                  </button>
                  <div
                    id={`${baseId}${s.id}`}
                    inert={!isOpen}
                    className={cn("grid", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
                    style={{ transition: `grid-template-rows 0.38s ${QUINT}` }}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="px-1 pb-1.5">
                        {s.items.map((it) => {
                          const checked = isDone(s, it);
                          const current = it.id === currentId;
                          const delay = isOpen ? " 0.08s" : "";
                          return (
                            <button
                              key={it.id}
                              type="button"
                              aria-pressed={checked}
                              disabled={sequential && !checked && !current}
                              onClick={() => toggle(s, it)}
                              className={cn(
                                "group/item flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left -outline-offset-2 enabled:hover:bg-white/4",
                                checked || !current ? "text-white/50 light:text-black/60" : "text-white/90",
                                isOpen ? "opacity-100" : "opacity-0 [transform:translateY(-4px)]",
                              )}
                              style={
                                {
                                  transition: `transform 0.32s ${QUINT}${delay}, opacity 0.26s ease${delay}, background-color 0.1s ease, color 0.26s ease`,
                                } as CSSProperties
                              }
                            >
                              <span
                                className={cn(
                                  "relative size-4 shrink-0 rounded-full [transition:box-shadow_0.16s_ease]",
                                  current && !checked
                                    ? "shadow-[inset_0_0_0_1px_rgb(255_255_255/0.26)] group-hover/item:shadow-[inset_0_0_0_1px_#4fb0fe]"
                                    : "text-white/50 light:text-black/60",
                                )}
                              >
                                {checked ? (
                                  <CheckMark />
                                ) : (
                                  !current && (
                                    <svg viewBox="0 0 16 16" aria-hidden className="size-4">
                                      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2.2 2.2" />
                                    </svg>
                                  )
                                )}
                              </span>
                              <span className={cn("truncate leading-5 [transition:color_0.26s_ease,text-decoration-color_0.26s_ease]", checked && "line-through")}>
                                {it.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div
                    aria-hidden
                    className={cn("absolute inset-0 -z-10 rounded-[8px] transition-colors duration-200 ease-[ease]", isOpen && "bg-white/3")}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
