import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowLeftRight, ArrowUp, Check, ChevronLeft, ChevronRight, CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/cn";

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

export interface IntegrationPickerProps {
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
  /** Initially selected integration id. Defaults to the first. */
  defaultSelectedId?: string;
  /** Called when the highlighted integration changes. */
  onSelect?: (id: string) => void;
  /** Called when an integration is switched on or off. */
  onConnectedChange?: (id: string, connected: boolean) => void;
  /** Called by the "Explore integration" button. */
  onExplore?: (id: string) => void;
  /** Called by the back chevron. Hidden when omitted. */
  onBack?: () => void;
  /** Label of the explore button. */
  exploreLabel?: string;
  className?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const Key = ({ children, wide }: { children: ReactNode; wide?: boolean }) => (
  <kbd
    className={cn(
      "grid h-[19px] place-items-center rounded-[5px] border border-line-strong font-sans text-[10.5px] text-muted [&_svg]:size-[11px] [&_svg]:stroke-[1.75]",
      wide ? "px-[5px]" : "w-[19px]",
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
  defaultSelectedId,
  onSelect,
  onConnectedChange,
  onExplore,
  onBack,
  exploreLabel = "Explore integration",
  className,
}: IntegrationPickerProps) {
  const uid = useId();
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(defaultSelectedId ?? integrations[0]?.id ?? "");
  const [connected, setConnected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(integrations.map((i) => [i.id, Boolean(i.connected)])),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? integrations.filter((i) => `${i.name} ${i.category}`.toLowerCase().includes(q)) : integrations;
  }, [integrations, query]);
  const groups = [
    { label: "Connected", items: filtered.filter((i) => connected[i.id]) },
    { label: "Available", items: filtered.filter((i) => !connected[i.id]) },
  ].filter((g) => g.items.length);
  const flat = groups.flatMap((g) => g.items);
  const current = integrations.find((i) => i.id === selected);
  const isOn = current ? Boolean(connected[current.id]) : false;
  const total = Object.values(connected).filter(Boolean).length;

  const select = (id: string) => {
    setSelected(id);
    onSelect?.(id);
  };
  const toggle = (id: string, on?: boolean) => {
    const next = on ?? !connected[id];
    setConnected((p) => ({ ...p, [id]: next }));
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
    <section className={cn("w-[662px] overflow-hidden rounded-xl border border-line bg-surface shadow-card", className)}>
      <header className="flex h-[48px] items-center gap-[6px] border-b border-line pr-3 pl-[10px]">
        {onBack && (
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="grid size-7 place-items-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
          >
            <ChevronLeft className="size-4 stroke-[1.5]" />
          </button>
        )}
        <span className={cn("rounded-sm bg-raised px-[6px] text-[12px] leading-5 font-medium text-fg-soft", !onBack && "ml-1")}>{scopeLabel}</span>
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
          className="h-full min-w-0 ml-[3px] flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle"
        />
        <Key wide>⌘/</Key>
      </header>

      <div className="flex h-[356px]">
        <div ref={listRef} id={`${uid}-list`} role="listbox" aria-label={scopeLabel} className="w-[280px] shrink-0 overflow-y-auto border-r border-line pb-1 [scrollbar-width:none]">
          {groups.length === 0 && <p className="px-3 py-6 text-center text-[13px] text-subtle">No integrations found</p>}
          {groups.map((g) => (
            <div key={g.label} role="group" aria-label={g.label}>
              <p aria-hidden className="px-3 pt-[11px] pb-[6px] text-[10px] leading-[14px] font-medium tracking-[0.07em] text-muted uppercase">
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
                    "mx-1 flex h-[44px] cursor-pointer items-center gap-[10px] rounded-md px-2 transition-colors duration-150",
                    i.id === selected ? "bg-raised" : "hover:bg-white/[0.03]",
                  )}
                >
                  <span className="size-6 shrink-0 overflow-hidden rounded-sm [&>*]:size-full">{i.icon}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] leading-[18px] text-fg">{i.name}</span>
                    <span className="block truncate text-[12px] leading-[18px] text-subtle">{i.category}</span>
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 p-2">
          {current && (
            <>
              <div className="relative flex h-[104px] items-center justify-center gap-[24px] overflow-hidden rounded-[10px] border border-line bg-white/[0.02]">
                {[45, 100, 150].map((r) => (
                  <span key={r} aria-hidden className="absolute rounded-full border border-white/[0.045]" style={{ width: r * 2, height: r * 2 }} />
                ))}
                {!reduce && isOn && (
                  <motion.span
                    aria-hidden
                    className="absolute size-[90px] rounded-full border border-[#4aa3f5]"
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: [0.9, 1, 2.3], opacity: [0, 0.55, 0] }}
                    transition={{ duration: 0.9, times: [0, 0.25, 1], ease: "easeOut", repeat: Infinity, repeatDelay: 1.7 }}
                  />
                )}
                <span className="relative size-[44px] overflow-hidden rounded-[10px] shadow-[0_4px_12px_rgb(0_0_0/0.4)] [&>*]:size-full">{appIcon}</span>
                <ArrowLeftRight className={cn("relative size-[13px] stroke-[1.75] transition-colors duration-200", isOn ? "text-[#4aa3f5]" : "text-faint")} aria-hidden />
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={current.id}
                    initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="relative size-[44px] overflow-hidden rounded-[10px] shadow-[0_4px_12px_rgb(0_0_0/0.4)] [&>*]:size-full"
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
                  aria-label={`${appName} + ${current.name}`}
                  initial={reduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16, ease: EASE }}
                  className="px-2 pt-[14px]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] leading-[22px] font-medium text-fg">
                      {appName} + {current.name}
                    </h3>
                    <Switch.Root
                      checked={isOn}
                      aria-label={`Connect ${current.name}`}
                      onCheckedChange={(c) => toggle(current.id, c)}
                      className="relative h-[18px] w-[32px] shrink-0 rounded-full bg-hover transition-colors duration-200 ease-out-quint data-[state=checked]:bg-[#3d9df3]"
                    >
                      <Switch.Thumb className="block size-[13px] translate-x-[2.5px] rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.35)] transition-transform duration-200 ease-spring data-[state=checked]:translate-x-[16.5px]" />
                    </Switch.Root>
                  </div>
                  <p className="flex items-center gap-[7px] text-[12.5px] leading-[18px] text-subtle">
                    {current.domain}
                    <span
                      className={cn(
                        "rounded-[4px] px-[5px] text-[11.5px] leading-[15px] font-medium transition-colors duration-200",
                        isOn ? "bg-success-bg text-success" : "bg-raised text-muted",
                      )}
                    >
                      {isOn ? "Connected" : "Not connected"}
                    </span>
                  </p>
                  {current.description && <p className="mt-[7px] text-[13px] leading-5 text-fg-soft">{current.description}</p>}
                  {current.features && (
                    <ul className="mt-[10px]">
                      {current.features.map((f) => (
                        <li key={f} className="flex items-center gap-[11px] text-[13px] leading-[22px] text-fg-soft">
                          <Check className="size-[13px] stroke-[1.5] text-muted" aria-hidden />
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => onExplore?.(current.id)}
                    className="group mt-[24px] -ml-px flex h-[29px] items-center gap-[7px] rounded-md border border-line bg-surface pr-[8px] pl-[10px] text-[13px] font-medium text-fg shadow-button transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97]"
                  >
                    {exploreLabel}
                    <ChevronRight className="size-[14px] stroke-[1.5] text-muted transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5" />
                  </button>
                </motion.div>
              </AnimatePresence>
            </>
          )}
        </div>
      </div>

      <footer className="flex h-[37px] items-center gap-[3px] border-t border-line pr-3 pl-3 text-[12px] text-muted">
        <span className="mr-[9px] size-[5px] rounded-[1.5px] bg-success" aria-hidden />
        <span aria-live="polite">
          {total} of {integrations.length} connected
        </span>
        <span className="ml-auto" />
        <Key><ArrowUp /></Key>
        <Key><ArrowDown /></Key>
        <span className="mr-[9px] ml-[5px] text-subtle">to move</span>
        <Key><CornerDownLeft /></Key>
        <span className="ml-[5px] text-subtle">to switch</span>
      </footer>
    </section>
  );
}
