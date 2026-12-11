import { useEffect, useId, useMemo, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowLeftRight, ArrowUp, Check, ChevronLeft, ChevronRight, CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface Integration {
  /** Unique id. */
  id: string;
  /** Product name. */
  name: string;
  /** Short category shown under the name. */
  category: string;
  /** Brand mark; rendered to fill a rounded tile (24px in the list, 44px in the preview). */
  icon: ReactNode;
  /** Domain shown under the title. */
  domain?: string;
  /** One-paragraph pitch. */
  description?: string;
  /** Feature bullets. */
  features?: string[];
  /** Whether the integration starts connected. */
  connected?: boolean;
}

/** Every piece of UI text built in, so the picker can be translated. Scope chip, placeholder and explore button have their own props. */
export interface IntegrationPickerLabels {
  /** Accessible name of the back chevron. */
  back: string;
  /** Empty state when the search matches nothing. */
  noResults: string;
  /** List heading for connected integrations. */
  connected: string;
  /** List heading for the others. */
  available: string;
  /** Status chip of a connected integration. */
  statusConnected: string;
  /** Status chip of an integration that is not connected. */
  statusNotConnected: string;
  /** Accessible name of the connect switch. */
  connect: (integration: string) => string;
  /** Title of the preview and its accessible name: "{app} + {integration}". */
  pairTitle: (app: string, integration: string) => string;
  /** Footer count. */
  connectedCount: (connected: number, total: number) => string;
  /** Footer hint after the arrow keys. */
  toMove: string;
  /** Footer hint after the Enter key. */
  toSwitch: string;
}

const defaultLabels: IntegrationPickerLabels = {
  back: "Back",
  noResults: "No integrations found",
  connected: "Connected",
  available: "Available",
  statusConnected: "Connected",
  statusNotConnected: "Not connected",
  connect: (name) => `Connect ${name}`,
  pairTitle: (app, name) => `${app} + ${name}`,
  connectedCount: (n, total) => `${n} of ${total} connected`,
  toMove: "to move",
  toSwitch: "to switch",
};

export interface IntegrationPickerProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect" | "placeholder"> {
  /** All integrations. */
  integrations: Integration[];
  /** Name of the host product, used in "{appName} + {integration}". */
  appName: string;
  /** Brand mark of the host product for the preview. */
  appIcon: ReactNode;
  /** Chip label before the search field. */
  scopeLabel?: string;
  /** Search placeholder. */
  placeholder?: string;
  /** Highlighted integration id (controlled). */
  selectedId?: string;
  /** Initially selected integration id. Defaults to the first. */
  defaultSelectedId?: string;
  /** Called when the highlighted integration changes. */
  onSelect?: (id: string) => void;
  /** Search text (controlled). */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called when the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Ids of the connected integrations (controlled). Without it they start from each integration's `connected`. */
  connectedIds?: string[];
  /** Initially connected ids when uncontrolled. Defaults to the integrations flagged `connected`. */
  defaultConnectedIds?: string[];
  /** Called with the next list of connected ids. */
  onConnectedIdsChange?: (ids: string[]) => void;
  /** Called when an integration is switched on or off. */
  onConnectedChange?: (id: string, connected: boolean) => void;
  /** Override any built-in UI text. */
  labels?: Partial<IntegrationPickerLabels>;
  /** Called by the "Explore integration" button. */
  onExplore?: (id: string) => void;
  /** Called by the back chevron. Hidden when omitted. */
  onBack?: () => void;
  /** Label of the explore button. */
  exploreLabel?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const Key = ({ children, wide }: { children: ReactNode; wide?: boolean }) => (
  <kbd
    className={cn(
      "grid h-[1.1875rem] place-items-center rounded-[0.3125rem] border border-line-strong font-sans text-[0.65625rem] text-muted [&_svg]:size-[0.6875rem] [&_svg]:stroke-[1.75]",
      wide ? "px-[0.3125rem]" : "w-[1.1875rem]",
    )}
  >
    {children}
  </kbd>
);

/** Two-pane integration browser: searchable grouped list on the left, connection preview on the right. */
export function IntegrationPicker({
  integrations,
  appName,
  appIcon,
  scopeLabel = "Integrations",
  placeholder = "Search integrations",
  selectedId,
  defaultSelectedId,
  onSelect,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  connectedIds,
  defaultConnectedIds,
  onConnectedIdsChange,
  onConnectedChange,
  labels: labelOverrides,
  onExplore,
  onBack,
  exploreLabel = "Explore integration",
  className,
  ...rest
}: IntegrationPickerProps) {
  const uid = useId();
  const t = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useControllableState({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
  const [selected, setSelected] = useControllableState({
    value: selectedId,
    defaultValue: defaultSelectedId ?? integrations[0]?.id ?? "",
    onChange: onSelect,
  });
  const [connectedList, setConnectedList] = useControllableState<string[]>({
    value: connectedIds,
    defaultValue: defaultConnectedIds ?? integrations.filter((i) => i.connected).map((i) => i.id),
    onChange: onConnectedIdsChange,
  });
  const connected = useMemo(() => Object.fromEntries(connectedList.map((id) => [id, true] as const)) as Record<string, boolean>, [connectedList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? integrations.filter((i) => `${i.name} ${i.category}`.toLowerCase().includes(q)) : integrations;
  }, [integrations, query]);
  const groups = [
    { key: "connected", label: t.connected, items: filtered.filter((i) => connected[i.id]) },
    { key: "available", label: t.available, items: filtered.filter((i) => !connected[i.id]) },
  ].filter((g) => g.items.length);
  const flat = groups.flatMap((g) => g.items);
  const current = integrations.find((i) => i.id === selected);
  const isOn = current ? Boolean(connected[current.id]) : false;
  const total = integrations.filter((i) => connected[i.id]).length;

  const select = (id: string) => setSelected(id);
  const toggle = (id: string, on?: boolean) => {
    const next = on ?? !connected[id];
    setConnectedList((list) => (next ? (list.includes(id) ? list : [...list, id]) : list.filter((x) => x !== id)));
    onConnectedChange?.(id, next);
  };

  useEffect(() => {
    if (flat.length && !flat.some((i) => i.id === selected)) select(flat[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(selected)}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [selected]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const i = flat.findIndex((f) => f.id === selected);
    if (e.key === "ArrowDown") select(flat[(i + 1) % flat.length]?.id ?? selected);
    else if (e.key === "ArrowUp") select(flat[(i - 1 + flat.length) % flat.length]?.id ?? selected);
    else if (e.key === "Home") select(flat[0]?.id ?? selected);
    else if (e.key === "End") select(flat[flat.length - 1]?.id ?? selected);
    else if (e.key === "Enter" && current) toggle(current.id);
    else return;
    e.preventDefault();
  };

  return (
    <section {...rest} className={cn("@container w-full max-w-[41.375rem] overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}>
      <header className="flex h-[3rem] items-center gap-[0.375rem] border-b border-line pr-3 pl-[0.625rem]">
        {onBack && (
          <button
            type="button"
            aria-label={t.back}
            onClick={onBack}
            className="grid size-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
          >
            <ChevronLeft className="size-4 stroke-[1.5]" />
          </button>
        )}
        <span className={cn("rounded-sm bg-raised px-[0.375rem] text-[0.75rem] leading-5 font-medium text-fg-soft", !onBack && "ml-1")}>{scopeLabel}</span>
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded
          aria-controls={`${uid}-list`}
          aria-activedescendant={current ? `${uid}-opt-${current.id}` : undefined}
          aria-autocomplete="list"
          aria-label={placeholder}
          value={query}
          placeholder={placeholder}
          spellCheck={false}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 ml-[0.1875rem] flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
        />
        <Key wide>⌘/</Key>
      </header>

      <div className="flex h-[22.25rem] @max-[34rem]:h-auto @max-[34rem]:flex-col">
        <div ref={listRef} id={`${uid}-list`} role="listbox" aria-label={scopeLabel} className="w-[17.5rem] shrink-0 overflow-y-auto border-r border-line pb-1 [scrollbar-width:none] @max-[34rem]:max-h-[15rem] @max-[34rem]:w-full @max-[34rem]:border-r-0 @max-[34rem]:border-b">
          {groups.length === 0 && <p className="px-3 py-6 text-center text-[0.8125rem] text-subtle">{t.noResults}</p>}
          {groups.map((g) => (
            <div key={g.key} role="group" aria-label={g.label}>
              <p aria-hidden className="px-3 pt-[0.6875rem] pb-[0.375rem] text-[0.625rem] leading-[0.875rem] font-medium tracking-[0.07em] text-muted uppercase">
                {g.label}
              </p>
              {g.items.map((i) => (
                <div
                  key={i.id}
                  id={`${uid}-opt-${i.id}`}
                  data-id={i.id}
                  role="option"
                  aria-selected={i.id === selected}
                  onClick={() => {
                    select(i.id);
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  className={cn(
                    "mx-1 flex h-[2.75rem] cursor-pointer items-center gap-[0.625rem] rounded-md px-2 transition-colors duration-150",
                    i.id === selected ? "bg-raised" : "hover:bg-white/[0.03]",
                  )}
                >
                  <span className="size-6 shrink-0 overflow-hidden rounded-sm [&>*]:size-full">{i.icon}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[0.8125rem] leading-[1.125rem] text-fg">{i.name}</span>
                    <span className="block truncate text-[0.75rem] leading-[1.125rem] text-subtle">{i.category}</span>
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 p-2">
          {current && (
            <>
              <div className="relative flex h-[6.5rem] items-center justify-center gap-[1.5rem] overflow-hidden rounded-[0.625rem] border border-line bg-white/[0.02]">
                {[45, 100, 150].map((r) => (
                  <span key={r} aria-hidden className="absolute rounded-full border border-white/[0.045]" style={{ width: r * 2, height: r * 2 }} />
                ))}
                {!reduce && isOn && (
                  <motion.span
                    aria-hidden
                    className="absolute size-[5.625rem] rounded-full border border-[#4aa3f5]"
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: [0.9, 1, 2.3], opacity: [0, 0.55, 0] }}
                    transition={{ duration: 0.9, times: [0, 0.25, 1], ease: "easeOut", repeat: Infinity, repeatDelay: 1.7 }}
                  />
                )}
                <span className="relative size-[2.75rem] overflow-hidden rounded-[0.625rem] shadow-[0_4px_12px_rgb(0_0_0/0.4)] [&>*]:size-full">{appIcon}</span>
                <ArrowLeftRight className={cn("relative size-[0.8125rem] stroke-[1.75] transition-colors duration-200", isOn ? "text-[#4aa3f5]" : "text-faint")} aria-hidden />
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={current.id}
                    initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="relative size-[2.75rem] overflow-hidden rounded-[0.625rem] shadow-[0_4px_12px_rgb(0_0_0/0.4)] [&>*]:size-full"
                  >
                    {current.icon}
                  </motion.span>
                </AnimatePresence>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current.id}
                  role="region"
                  aria-live="polite"
                  aria-label={t.pairTitle(appName, current.name)}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16, ease: EASE }}
                  className="px-2 pt-[0.875rem]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[0.9375rem] leading-[1.375rem] font-medium text-fg">
                      {t.pairTitle(appName, current.name)}
                    </h3>
                    <Switch.Root
                      checked={isOn}
                      aria-label={t.connect(current.name)}
                      onCheckedChange={(c) => toggle(current.id, c)}
                      className="relative h-[1.125rem] w-[2rem] shrink-0 rounded-full bg-hover transition-colors duration-200 ease-out-quint data-[state=checked]:bg-[#3d9df3]"
                    >
                      <Switch.Thumb className="block size-[0.8125rem] translate-x-[0.15625rem] rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.35)] transition-transform duration-200 ease-spring data-[state=checked]:translate-x-[1.03125rem]" />
                    </Switch.Root>
                  </div>
                  <p className="flex items-center gap-[0.4375rem] text-[0.78125rem] leading-[1.125rem] text-subtle">
                    {current.domain}
                    <span
                      className={cn(
                        "rounded-[0.25rem] px-[0.3125rem] text-[0.71875rem] leading-[0.9375rem] font-medium transition-colors duration-200",
                        isOn ? "bg-success-bg text-success" : "bg-raised text-muted",
                      )}
                    >
                      {isOn ? t.statusConnected : t.statusNotConnected}
                    </span>
                  </p>
                  {current.description && <p className="mt-[0.4375rem] text-[0.8125rem] leading-5 text-fg-soft">{current.description}</p>}
                  {current.features && (
                    <ul className="mt-[0.625rem]">
                      {current.features.map((f) => (
                        <li key={f} className="flex items-center gap-[0.6875rem] text-[0.8125rem] leading-[1.375rem] text-fg-soft">
                          <Check className="size-[0.8125rem] stroke-[1.5] text-muted" aria-hidden />
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => onExplore?.(current.id)}
                    className="group mt-[1.5rem] -ml-px flex h-[1.8125rem] items-center gap-[0.4375rem] rounded-md border border-line bg-surface pr-[0.5rem] pl-[0.625rem] text-[0.8125rem] font-medium text-fg shadow-button transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97]"
                  >
                    {exploreLabel}
                    <ChevronRight className="size-[0.875rem] stroke-[1.5] text-muted transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5" />
                  </button>
                </motion.div>
              </AnimatePresence>
            </>
          )}
        </div>
      </div>

      <footer className="flex h-[2.3125rem] items-center gap-[0.1875rem] border-t border-line pr-3 pl-3 text-[0.75rem] text-muted @max-[34rem]:h-auto @max-[34rem]:min-h-[2.3125rem] @max-[34rem]:flex-wrap @max-[34rem]:gap-y-1 @max-[34rem]:py-1.5 @max-[34rem]:whitespace-nowrap">
        <span className="mr-[0.5625rem] size-[0.3125rem] rounded-[1.5px] bg-success" aria-hidden />
        <span aria-live="polite">
          {t.connectedCount(total, integrations.length)}
        </span>
        <span className="ml-auto" />
        <Key><ArrowUp /></Key>
        <Key><ArrowDown /></Key>
        <span className="mr-[0.5625rem] ml-[0.3125rem] text-subtle">{t.toMove}</span>
        <Key><CornerDownLeft /></Key>
        <span className="ml-[0.3125rem] text-subtle">{t.toSwitch}</span>
      </footer>
    </section>
  );
}
