import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Switch } from "radix-ui";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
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
  /** Tile colour. When set, the picker paints the rounded tile itself and `icon` is only the glyph (13px in the list, 20px in the preview). */
  tile?: string;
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
  /** Accessible name of the switch while the integration is connected. */
  disconnect: (integration: string) => string;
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
  disconnect: (name) => `Disconnect ${name}`,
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
  /** Tile colour of the host product. When set, `appIcon` is only the glyph (18px). */
  appTile?: string;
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

const isDark = (hex: string) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1]!, 16);
  return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) < 300;
};

/** A brand tile: painted by the picker when `tile` is given, else the icon is the tile. */
function Tile({ tile, icon, size, glyph, lift, app }: { tile?: string; icon: ReactNode; size: string; glyph: string; lift?: boolean; app?: boolean }) {
  if (!tile) return <span className={cn("shrink-0 overflow-hidden rounded-[6px] [&>*]:size-full", size)}>{icon}</span>;
  const ring = app ? "inset 0 0 0 0.5px rgb(255 255 255/0.14)" : isDark(tile) ? "0 0 0 0.5px rgb(255 255 255/0.12)" : "0 0 0 0.5px rgb(0 0 0/0.06)";
  const rest = lift ? "0 1px 2px 0 rgb(0 0 0/0.4), 0 10px 16px -8px rgb(0 0 0/0.6)" : "0 1px 1px -1px rgb(0 0 0/0.1)";
  return (
    <span
      style={{ backgroundColor: tile, boxShadow: `${ring}, ${rest}` }}
      className={cn("grid shrink-0 place-items-center text-white", lift ? "rounded-[10px]" : "rounded-[6px]", size, glyph)}
    >
      {icon}
    </span>
  );
}

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded-[5px] px-1 font-sans text-[11px] leading-[14px] font-medium text-muted [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.12)]">{children}</kbd>
);

const ArrowsIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M3 5.5h10M10.5 3 13 5.5 10.5 8M13 10.5H3M5.5 8 3 10.5 5.5 13" />
  </svg>
);

/** Two-pane integration browser: searchable grouped list on the left, connection preview on the right. */
export function IntegrationPicker({
  integrations,
  appName,
  appIcon,
  appTile,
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
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [animId, setAnimId] = useState<string | null>(null);
  const firstSelect = useRef(true);
  const [hl, setHl] = useState<number | null>(null);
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
    if (firstSelect.current) firstSelect.current = false;
    else setAnimId(selected);
  }, [selected]);

  useEffect(() => {
    if (flat.length && !flat.some((i) => i.id === selected)) select(flat[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  useLayoutEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-id="${CSS.escape(selected)}"]`);
    setHl(list && el ? Math.round(el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop) : null);
  });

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

  const swap = animId === current?.id ? "animate-[ui-ipc-swap_0.42s_cubic-bezier(0.22,1,0.36,1)]" : "";

  return (
    <section {...rest} className={cn("@container w-full max-w-[41.25rem] overflow-hidden rounded-[10px] bg-surface ring-card", className)}>
      <style href="ui-ipc-motion" precedence="default">
        {"@keyframes ui-ipc-in{from{opacity:0;transform:translateY(4px)}}@keyframes ui-ipc-swap{from{opacity:0;filter:blur(4px)}}"}
      </style>
      <header className="flex h-12 items-center pr-[13px] pl-2.5">
        {onBack && (
          <button
            type="button"
            aria-label={t.back}
            onClick={onBack}
            className="grid size-7 shrink-0 place-items-center rounded-[6px] border border-transparent text-white/50 transition-colors hover:bg-white/4 hover:text-white/90"
          >
            <ChevronLeft className="size-4 stroke-[1.5]" />
          </button>
        )}
        <span className={cn("relative -top-px rounded-[5px] bg-white/8 px-1.5 text-[12px] leading-[15px] font-medium text-fg-soft", onBack ? "ml-1.5" : "ml-1")}>{scopeLabel}</span>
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
          className="ml-2 h-5 min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
        />
        <span className="ml-[9px] flex"><Kbd>⌘/</Kbd></span>
      </header>

      <div className="flex h-[22.25rem] @max-[34rem]:h-auto @max-[34rem]:flex-col">
        <div ref={listRef} id={`${uid}-list`} role="listbox" aria-label={scopeLabel} className="relative w-[280.5px] shrink-0 overflow-y-auto pr-[4.5px] pl-1 [scrollbar-width:none] @max-[34rem]:max-h-[15rem] @max-[34rem]:w-full">
          {groups.length === 0 && <p className="px-3 py-6 text-center text-[0.8125rem] text-subtle">{t.noResults}</p>}
          {hl !== null && (
            <span
              aria-hidden
              style={{ transform: `translateY(${hl}px)` }}
              className="pointer-events-none absolute top-0 right-[4.5px] left-1 h-11 rounded-[6px] bg-white/8 transition-transform duration-[90ms] ease-[ease-out]"
            />
          )}
          {groups.map((g) => (
            <div key={g.key} role="group" aria-label={g.label} className="relative">
              <p aria-hidden className="px-2 pt-3 pb-1.5 text-[10px] leading-3 font-medium tracking-[0.5px] text-muted uppercase">
                {g.label}
              </p>
              {g.items.map((i) => (
                <button
                  type="button"
                  key={i.id}
                  id={`${uid}-opt-${i.id}`}
                  data-id={i.id}
                  role="option"
                  tabIndex={-1}
                  aria-selected={i.id === selected}
                  onClick={() => {
                    select(i.id);
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  className="relative flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-[6px] px-2 text-left transition-colors aria-[selected=false]:hover:bg-white/4"
                >
                  <Tile tile={i.tile} icon={i.icon} size="size-6" glyph="[&_svg]:size-[13px]" />
                  <span className="min-w-0">
                    <b className="block truncate text-[13px] leading-4 font-normal text-fg">{i.name}</b>
                    <small className="mt-0.5 block truncate text-[12px] leading-[15px] text-muted">{i.category}</small>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          {current && (
            <>
              <div className="relative m-2 mb-0 flex h-[6.5rem] shrink-0 items-center justify-center gap-4 overflow-hidden rounded-[8px] bg-white/2 ring-inset-soft">
                {[90, 146, 202].map((d) => (
                  <i key={d} aria-hidden className="absolute rounded-full shadow-[inset_0_0_0_0.5px_rgb(255_255_255/0.07)]" style={{ width: d, height: d }} />
                ))}
                {isOn && (
                  <>
                    <style href="ui-ipc-spread" precedence="default">{"@keyframes ui-ipc-spread{from{opacity:.5;transform:scale(.9)}to{opacity:0;transform:scale(2.6)}}"}</style>
                    <i
                      aria-hidden
                      className="absolute size-[90px] animate-[ui-ipc-spread_2.8s_cubic-bezier(0.22,1,0.36,1)_infinite] rounded-full shadow-[inset_0_0_0_0.5px_#4fb0fe] motion-reduce:hidden"
                    />
                  </>
                )}
                <Tile tile={appTile} icon={appIcon} size="relative size-11" glyph="[&_svg]:size-[18px]" lift app />
                <span className={cn("relative grid size-7 place-items-center transition-colors duration-300 ease-[ease]", isOn ? "text-[#4fb0fe]" : "text-white/30")}>
                  <ArrowsIcon className="size-4" />
                </span>
                <span key={current.id} className={cn("relative", swap)}>
                  <Tile tile={current.tile} icon={current.icon} size="size-11" glyph="[&_svg]:size-5" lift />
                </span>
              </div>

              <div
                key={current.id}
                aria-live="polite"
                className={cn("flex-1 px-4 pt-3.5", animId === current.id && "animate-[ui-ipc-in_0.36s_cubic-bezier(0.22,1,0.36,1)]")}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-[15px] leading-[19px] font-medium text-white">{t.pairTitle(appName, current.name)}</h3>
                  <Switch.Root
                    checked={isOn}
                    aria-label={isOn ? t.disconnect(current.name) : t.connect(current.name)}
                    onCheckedChange={(c) => toggle(current.id, c)}
                    className="relative h-[1.125rem] w-[2rem] shrink-0 rounded-[6px] bg-white/15 transition-colors duration-200 ease-out-quint after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-[4px] after:bg-white after:shadow-[0_1px_2px_rgb(0_0_0/0.35)] after:transition-transform after:duration-200 after:ease-spring data-[state=checked]:bg-[#4fb0fe] data-[state=checked]:after:translate-x-3.5"
                  />
                </div>
                <p className="mt-[3px] flex items-center text-[12px] leading-[15px] text-muted">
                  {current.domain}
                  {isOn && (
                    <span
                      key={current.id}
                      className="ml-1.5 animate-[ui-ipc-in_0.26s_cubic-bezier(0.22,1,0.36,1)] rounded-[5px] bg-[#7dcf9f]/14 px-[5px] py-px text-[11px] leading-[14px] font-medium text-[#5fc88a]"
                    >
                      {t.statusConnected}
                    </span>
                  )}
                </p>
                {current.description && <p className="mt-2 text-[13px] leading-5 text-fg-soft">{current.description}</p>}
                {current.features && (
                  <ul className="mt-[9px]">
                    {current.features.map((f) => (
                      <li key={f} className="flex h-[22px] items-center gap-2 text-[13px] leading-4 text-fg-soft">
                        <Check className="size-4 stroke-[1.5] text-fg-soft" aria-hidden />
                        {f}
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => onExplore?.(current.id)}
                  className="mt-[25px] flex h-7 items-center gap-1 rounded-[6px] bg-surface pr-1.5 pl-2.5 text-[13px] font-medium text-white ring-card"
                >
                  {exploreLabel}
                  <ChevronRight className="size-4 stroke-[1.5]" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <footer className="flex h-10 items-center border-t border-white/8 px-3 text-[12px] leading-[15px] text-muted @max-[34rem]:h-auto @max-[34rem]:min-h-10 @max-[34rem]:flex-wrap @max-[34rem]:gap-y-1 @max-[34rem]:py-1.5 @max-[34rem]:whitespace-nowrap">
        <i className="mr-2 size-1.5 rounded-[2px] bg-[#5fc88a]" aria-hidden />
        <span aria-live="polite" className="tabular-nums">
          {t.connectedCount(total, integrations.length)}
        </span>
        <span className="ml-auto" />
        <Kbd>↑</Kbd>
        <span className="ml-[4.5px]"><Kbd>↓</Kbd></span>
        <span className="mr-0 ml-[7.5px]">{t.toMove}</span>
        <span className="ml-[10.5px]"><Kbd>↵</Kbd></span>
        <span className="ml-[7.5px]">{t.toSwitch}</span>
      </footer>
    </section>
  );
}
