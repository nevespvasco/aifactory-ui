/**
 * Reuses: Button (Connect / Filter / View all), lucide icons. Brand marks are supplied by the caller.
 * Laid out at natural size and shrunk with CSS `zoom` (the recording shows the block at about 0.7).
 */
import { useMemo, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUpRight, BadgeCheck, ChevronRight, Link2, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface AppEntry {
  /** Unique id. */
  id: string;
  /** App name. */
  name: string;
  /** Publisher line, e.g. "By Slack". */
  by: string;
  /** Short description (clamped to two lines). */
  description: string;
  /** Brand mark inside the tile. */
  icon: ReactNode;
  /** Tile background class; defaults to a dark neutral tile. */
  tileClassName?: string;
  /** Shows the verified tick. */
  verified?: boolean;
  /** Initial connected state. */
  connected?: boolean;
  /** Category ids this app belongs to. */
  categories: string[];
}

export interface AppCategory {
  /** Unique id; `all` lists every app. */
  id: string;
  /** Label. */
  label: string;
  /** Icon before the label. */
  icon: ReactNode;
  /** Count shown on the right. */
  count: number;
}

export interface AppDiscover {
  /** Title of the closing tile. */
  title: string;
  /** Caption under the title. */
  caption: string;
  /** Overlapping brand marks. */
  icons: ReactNode[];
  /** Link label. */
  action: string;
}

/** UI text of the directory that has no dedicated prop. */
export interface AppDirectoryLabels {
  /** Accessible name of the category sidebar. */
  categories: string;
  /** Accessible name of the verified tick. */
  verified: string;
  /** Label of the filter button. */
  filter: string;
  /** Shown when the search matches no app; `query` is the search text. */
  noResults: (query: string) => string;
}

const defaultLabels: AppDirectoryLabels = {
  categories: "Categories",
  verified: "Verified",
  filter: "Filter",
  noResults: (query) => `No apps match “${query}”.`,
};

export interface AppDirectoryProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Page title. */
  title: ReactNode;
  /** Sub-heading text before the link. */
  description: ReactNode;
  /** Link after the description. */
  learnMore?: { label: string; href: string };
  /** Text top-right, e.g. "1 connected". */
  status?: ReactNode;
  /** Sidebar categories. */
  categories: AppCategory[];
  /** Selected category id (controlled). */
  category?: string;
  /** Initially selected category. */
  defaultCategory?: string;
  /** Called with the id of the category that was picked. */
  onCategoryChange?: (id: string) => void;
  /** Search text (controlled). */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called with the next search text. */
  onQueryChange?: (query: string) => void;
  /** Ids of the connected apps (controlled). Uncontrolled, they start from each app's `connected`. */
  connectedIds?: string[];
  /** Called with the next list of connected app ids. */
  onConnectedIdsChange?: (ids: string[]) => void;
  /** Apps to list. */
  apps: AppEntry[];
  /** Closing "discover more" tile, shown on the first category. */
  discover?: AppDiscover;
  /** Placeholder of the search field. */
  searchPlaceholder?: string;
  /** Labels of the connect button. */
  connectLabels?: { connect: string; connected: string };
  /** Called when an app is connected or disconnected. */
  onConnectedChange?: (app: AppEntry, connected: boolean) => void;
  /** Called by the filter button. */
  onFilter?: () => void;
  /** Called by the action of the closing "discover more" tile. */
  onDiscover?: () => void;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<AppDirectoryLabels>;
  /** Zoom applied to the whole block (the recording shows it at about 0.7). */
  scale?: number;
}

/** Searchable app directory: category sidebar plus a grid of connectable integration cards. */
export function AppDirectory({
  title,
  description,
  learnMore,
  status,
  categories,
  category,
  defaultCategory,
  onCategoryChange,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  connectedIds,
  onConnectedIdsChange,
  apps,
  discover,
  searchPlaceholder = "Search apps",
  connectLabels = { connect: "Connect", connected: "Connected" },
  onConnectedChange,
  onFilter,
  onDiscover,
  labels,
  scale = 0.7,
  className,
  style,
  ...rest
}: AppDirectoryProps) {
  const text = { ...defaultLabels, ...labels };
  const [cat, setCat] = useControllableState<string | undefined>({
    value: category,
    defaultValue: defaultCategory ?? categories[0]?.id,
    onChange: onCategoryChange ? (id) => id !== undefined && onCategoryChange(id) : undefined,
  });
  const [query, setQuery] = useControllableState<string>({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
  const [connectedList, setConnectedList] = useControllableState<string[]>({
    value: connectedIds,
    defaultValue: apps.filter((a) => a.connected).map((a) => a.id),
    onChange: onConnectedIdsChange,
  });
  const connected = useMemo(() => Object.fromEntries(connectedList.map((id) => [id, true] as const)) as Record<string, boolean | undefined>, [connectedList]);
  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      apps.filter(
        (a) =>
          (cat === "all" || a.categories.includes(cat ?? "")) &&
          (!q || a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q)),
      ),
    [apps, cat, q],
  );
  const current = categories.find((c) => c.id === cat);
  const toggle = (a: AppEntry) => {
    const next = !connected[a.id];
    setConnectedList((ids) => (next ? [...ids, a.id] : ids.filter((id) => id !== a.id)));
    onConnectedChange?.(a, next);
  };
  return (
    <section {...rest} className={cn("@container w-full max-w-[67.0625rem]", className)} style={{ ...style, zoom: scale }}>
      <header className="flex items-start justify-between @max-[40rem]:flex-col @max-[40rem]:gap-1">
        <div>
          <h2 className="text-[1.625rem] font-medium leading-8 text-fg">{title}</h2>
          <p className="mt-1.5 text-[0.875rem] leading-5 text-muted">
            {description}
            {learnMore && (
              <>
                {" "}
                <a href={learnMore.href} className="inline-flex items-center gap-0.5 text-[#4aa3ff] hover:underline">
                  {learnMore.label}
                  <ArrowUpRight className="size-3" />
                </a>
              </>
            )}
          </p>
        </div>
        {status && <span className="mt-2 text-[0.8125rem] text-[#909096] light:text-[#68686e]">{status}</span>}
      </header>
      <div className="mt-7 flex items-center gap-4">
        <label className="flex h-8 flex-1 items-center gap-2.5 rounded-lg bg-[#262628] px-3 text-muted focus-within:ring-1 focus-within:ring-white/25">
          <Search className="size-4 shrink-0 stroke-[1.5]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-muted"
          />
        </label>
        <Button variant="ghost" leadingIcon={<SlidersHorizontal />} onClick={onFilter} className="text-[0.875rem]">
          {text.filter}
        </Button>
      </div>
      <div className="mt-6 flex gap-8 @max-[56rem]:flex-col @max-[56rem]:gap-4">
        <nav aria-label={text.categories} className="flex w-[11.875rem] shrink-0 flex-col gap-px @max-[56rem]:grid @max-[56rem]:w-full @max-[56rem]:grid-cols-2 @max-[32rem]:grid-cols-1">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-current={c.id === cat ? "true" : undefined}
              onClick={() => setCat(c.id)}
              className={cn(
                "flex h-[1.875rem] items-center gap-2.5 rounded-lg px-2.5 text-[0.875rem] transition-colors",
                c.id === cat ? "bg-[#2a2a2c] font-medium text-fg" : "text-muted hover:bg-white/[0.04] hover:text-fg",
              )}
            >
              <span className="text-[#909096] [&_svg]:size-4 [&_svg]:stroke-[1.5]">{c.icon}</span>
              {c.label}
              <span className="ml-auto text-[0.8125rem] font-normal text-[#909096] light:text-[#68686e]">{c.count}</span>
            </button>
          ))}
        </nav>
        <div className="min-w-0 flex-1">
          <h3 className="mb-3 flex h-6 items-center gap-1.5 text-[0.875rem] font-medium text-fg">
            {current?.label}
            <span className="font-normal text-[#909096] light:text-[#68686e]">{current?.count}</span>
          </h3>
          <ul className="grid grid-cols-3 gap-3 @max-[45rem]:grid-cols-2 @max-[32rem]:grid-cols-1">
            {list.map((a) => (
              <li key={a.id} className="flex h-[10.6875rem] flex-col rounded-xl border border-line bg-[#1b1b1d] p-4">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-[2.125rem] shrink-0 items-center justify-center overflow-hidden rounded-[0.625rem] bg-[#2a2a2c] text-[1.25rem] [&>svg]:size-5",
                      a.tileClassName,
                    )}
                  >
                    {a.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[0.875rem] font-medium leading-5 text-fg">
                      {a.name}
                      {a.verified && <BadgeCheck aria-label={text.verified} className="size-4 fill-[#4aa3ff] text-[#1b1b1d]" />}
                    </p>
                    <p className="text-[0.8125rem] leading-5 text-[#909096] light:text-[#68686e]">{a.by}</p>
                  </div>
                </div>
                <p className="mt-4 line-clamp-2 text-[0.8125rem] leading-5 text-muted">{a.description}</p>
                <Button
                  size="md"
                  aria-pressed={!!connected[a.id]}
                  onClick={() => toggle(a)}
                  leadingIcon={connected[a.id] ? <Link2 /> : undefined}
                  className={cn(
                    "mt-auto h-[1.875rem] self-start text-[0.8125rem]",
                    connected[a.id] ? "bg-success-bg text-success hover:bg-success-bg [&_svg]:text-success" : "bg-sunken",
                  )}
                >
                  {connected[a.id] ? connectLabels.connected : connectLabels.connect}
                </Button>
              </li>
            ))}
            {discover && cat === categories[0]?.id && !q && (
              <li className="flex h-[10.6875rem] flex-col rounded-xl border border-line bg-[#1b1b1d] p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[0.875rem] font-medium leading-5 text-fg">{discover.title}</p>
                    <p className="text-[0.8125rem] leading-5 text-[#909096] light:text-[#68686e]">{discover.caption}</p>
                  </div>
                  <span className="flex -space-x-1.5">
                    {discover.icons.map((ic, i) => (
                      <span
                        key={i}
                        className="flex size-6 items-center justify-center overflow-hidden rounded-full ring-2 ring-[#1b1b1d] [&>svg]:size-full"
                      >
                        {ic}
                      </span>
                    ))}
                  </span>
                </div>
                <Button variant="ghost" size="md" onClick={onDiscover} className="mt-auto h-[1.875rem] self-start text-[0.8125rem]" trailingIcon={<ChevronRight />}>
                  {discover.action}
                </Button>
              </li>
            )}
          </ul>
          {list.length === 0 && <p className="py-10 text-center text-[0.875rem] text-muted">{text.noResults(query)}</p>}
        </div>
      </div>
    </section>
  );
}
