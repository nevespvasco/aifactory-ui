/**
 * Reuses: Avatar (people), SegmentedControl (tabs), Button (switch client, add context), Kbd (shortcut hint), lucide icons.
 * Laid out at natural size and shrunk with CSS `zoom` (the recording shows the block at about 0.7).
 * The recording uses photos for people; this block shows initials avatars (no photos available).
 */
import { useId, type AnchorHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { ChevronsUpDown, ListFilter, Paperclip, RefreshCw, Search } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { Kbd } from "@/components/kbd";
import { SegmentedControl, type SegmentedControlOption } from "@/components/segmented-control";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ClientMetric {
  /** Unique id. */
  id: string;
  /** Metric name. */
  label: string;
  /** Formatted value. */
  value: string;
  /** Sparkline values, oldest first. */
  trend: number[];
}

export interface ContextEntry {
  /** Unique id. */
  id: string;
  /** Glyph in the left rail. Omit to use `avatar` there instead (system rows). */
  icon?: ReactNode;
  /** Person the entry is attributed to; rendered as an avatar before the text. */
  person?: string;
  /** Sentence content; use `<ContextTarget>` / `<ContextChip>` for highlighted parts. */
  text: ReactNode;
  /** Relative time, e.g. "today". */
  time: string;
  /** Second line (a note body). */
  body?: ReactNode;
  /** Replaces the rail icon with a custom tile (e.g. an integration mark). */
  tile?: ReactNode;
}

/** UI text of the block that has no dedicated prop. */
export interface ClientContextLabels {
  /** Accessible name of the section tabs. */
  sections: string;
  /** Accessible name of the attach button. */
  attach: string;
  /** Text of the Enter key hint. */
  enter: string;
}

const defaultLabels: ClientContextLabels = { sections: "Client sections", attach: "Attach a file", enter: "Enter" };

export interface ClientContextProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Client name. */
  name: string;
  /** One-letter mark in the coloured tile. */
  initial?: string;
  /** Line under the name. */
  details: string;
  /** Sync status text. */
  syncLabel: string;
  /** Label of the client switcher. */
  switchLabel: string;
  /** Metric tiles. */
  metrics: ClientMetric[];
  /** Tab options. */
  tabs: SegmentedControlOption[];
  /** Selected tab value (controlled). */
  tab?: string;
  /** Initially selected tab; defaults to the first tab. */
  defaultTab?: string;
  /** Called with the value of the tab that was picked. */
  onTabChange?: (tab: string) => void;
  /** Composer placeholder. */
  placeholder: string;
  /** Composer submit label. */
  submitLabel: string;
  /** Name of the signed-in author (initials avatar). */
  author: string;
  /** Search placeholder. */
  searchPlaceholder?: string;
  /** Search text (controlled). */
  search?: string;
  /** Initial search text when uncontrolled. */
  defaultSearch?: string;
  /** Called with the next search text. */
  onSearchChange?: (search: string) => void;
  /** Composer text (controlled). */
  draft?: string;
  /** Initial composer text when uncontrolled. */
  defaultDraft?: string;
  /** Called with the next composer text. */
  onDraftChange?: (draft: string) => void;
  /** Filter label ("All"). */
  filterLabel?: string;
  /** Timeline. */
  entries: ContextEntry[];
  /** Called with the composed text. */
  onAdd?: (text: string) => void;
  /** Called when the switcher is pressed. */
  onSwitchClient?: () => void;
  /** Called by the filter button. */
  onFilter?: () => void;
  /** Called by the attach button. */
  onAttach?: () => void;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<ClientContextLabels>;
  /** Zoom applied to the whole block (the recording shows it at about 0.7). */
  scale?: number;
}

/** Highlighted, underlined reference inside an entry ("Monthly P&L"). */
export function ContextTarget({ children, icon, href = "#", onClick, className, ...rest }: { children: ReactNode; icon?: ReactNode } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...rest}
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (href === "#") e.preventDefault();
      }}
      className={cn(
        "inline-flex items-center gap-1.5 align-bottom font-medium text-fg underline decoration-line-strong decoration-1 underline-offset-4 hover:decoration-fg-soft [&_svg]:size-4",
        className,
      )}
    >
      {icon}
      {children}
    </a>
  );
}

/** Filled blue chip mentioning a report. */
export function ContextChip({ children, icon, className, ...rest }: { children: ReactNode; icon?: ReactNode } & HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      {...rest}
      className={cn("mx-0.5 inline-flex h-6 items-center gap-1.5 rounded-md bg-info-bg px-2 align-middle text-[0.875rem] font-medium text-[#5aa9f2] [&_svg]:size-3.5", className)}
    >
      {icon}
      {children}
    </span>
  );
}

function Sparkline({ data }: { data: number[] }) {
  const w = 64, h = 24, pad = 3;
  const min = Math.min(...data), max = Math.max(...data);
  const pts = data.map((v, i) => [pad + (i / Math.max(1, data.length - 1)) * (w - pad * 2), h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2)] as const);
  const last = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="shrink-0">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#4aa3ff" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      {last && <circle cx={last[0]} cy={last[1]} r="2.2" fill="#1b1b1d" stroke="#4aa3ff" strokeWidth="1.3" />}
    </svg>
  );
}

/** Client workspace header with KPI tiles, tabs, a context composer and an activity timeline. */
export function ClientContext({
  name,
  initial = name.charAt(0),
  details,
  syncLabel,
  switchLabel,
  metrics,
  tabs,
  tab: tabProp,
  defaultTab,
  onTabChange,
  placeholder,
  submitLabel,
  author,
  searchPlaceholder = "Search",
  search: searchProp,
  defaultSearch = "",
  onSearchChange,
  draft: draftProp,
  defaultDraft = "",
  onDraftChange,
  filterLabel = "All",
  entries,
  onAdd,
  onSwitchClient,
  onFilter,
  onAttach,
  labels,
  scale = 0.7,
  className,
  style,
  ...rest
}: ClientContextProps) {
  const text = { ...defaultLabels, ...labels };
  const [draft, setDraft] = useControllableState<string>({ value: draftProp, defaultValue: defaultDraft, onChange: onDraftChange });
  const [search, setSearch] = useControllableState<string>({ value: searchProp, defaultValue: defaultSearch, onChange: onSearchChange });
  const [tab, setTab] = useControllableState<string | undefined>({
    value: tabProp,
    defaultValue: defaultTab ?? tabs[0]?.value,
    onChange: onTabChange ? (v) => v !== undefined && onTabChange(v) : undefined,
  });
  const id = useId();
  const submit = () => {
    const t = draft.trim();
    if (!t) return;
    onAdd?.(t);
    setDraft("");
  };
  return (
    <section {...rest} className={cn("@container w-full max-w-[65.75rem]", className)} style={{ ...style, zoom: scale }}>
      <header className="flex items-start gap-3 @max-[44rem]:flex-wrap">
        <span className="flex size-[2.625rem] shrink-0 items-center justify-center rounded-[0.625rem] bg-[#0a95ff] text-[1.25rem] font-medium text-white">
          {initial}
        </span>
        <div className="min-w-0 flex-1 @max-[44rem]:basis-[14rem]">
          <h2 className="text-[1.75rem] font-medium leading-8 text-fg">{name}</h2>
          <p className="text-[0.875rem] leading-5 text-muted">{details}</p>
        </div>
        <div className="mt-1 flex items-center gap-3">
          <span className="inline-flex h-8 items-center gap-2 rounded-lg bg-[#252527] px-3 text-[0.875rem] text-muted">
            <span className="size-1.5 rounded-full bg-subtle" />
            {syncLabel}
            <RefreshCw className="size-3.5 stroke-[1.5]" />
          </span>
          <Button variant="ghost" size="md" onClick={onSwitchClient} trailingIcon={<ChevronsUpDown />} className="text-[0.875rem] text-fg">
            {switchLabel}
          </Button>
        </div>
      </header>
      <ul className="mt-6 grid grid-cols-4 gap-4 @max-[44rem]:grid-cols-2">
        {metrics.map((m) => (
          <li key={m.id} className="h-[6.25rem] rounded-xl border border-line bg-[#1b1b1d] p-4">
            <p className="text-[0.875rem] leading-5 text-muted">{m.label}</p>
            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-[1.5rem] font-medium leading-8 text-fg">{m.value}</span>
              <Sparkline data={m.trend} />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-xl border border-line bg-[#1b1b1d] p-5 pt-4">
        <div className="flex items-center justify-between @max-[44rem]:flex-wrap @max-[44rem]:gap-3">
          <SegmentedControl variant="track" size="lg" options={tabs} value={tab} onValueChange={setTab} aria-label={text.sections} />
          <div className="flex items-center gap-3 @max-[44rem]:w-full">
            <label className="flex h-8 w-[14.375rem] @max-[44rem]:flex-1 items-center gap-2 rounded-lg bg-[#252527] px-3 text-muted focus-within:ring-1 focus-within:ring-white/25">
              <Search className="size-4 stroke-[1.5]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label={searchPlaceholder} placeholder={searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-muted" />
            </label>
            <Button variant="ghost" size="md" leadingIcon={<ListFilter />} trailingIcon={<ChevronsUpDown className="!size-3" />} onClick={onFilter} className="bg-[#252527] text-[0.875rem] font-medium text-fg">
              {filterLabel}
            </Button>
          </div>
        </div>
        <div className="mt-5 flex gap-3">
          <Avatar name={author} size="md" tone="navy" className="mt-1.5" />
          <div className="min-w-0 flex-1 rounded-xl border border-line bg-[#1f1f21] p-3.5 focus-within:border-line-strong">
            <label htmlFor={id} className="sr-only">
              {placeholder}
            </label>
            <textarea
              id={id}
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
              }}
              placeholder={placeholder}
              className="block w-full resize-none bg-transparent text-[0.9375rem] leading-6 text-fg outline-none placeholder:text-[#909096]"
            />
            <div className="mt-1.5 flex items-center justify-between">
              <button type="button" aria-label={text.attach} onClick={onAttach} className="rounded-md p-1 text-[#909096] light:text-[#68686e] transition-colors hover:text-fg">
                <Paperclip className="size-[1.125rem] stroke-[1.5]" />
              </button>
              <div className="flex items-center gap-2">
                <Kbd keys={["⌘"]} />
                <Kbd>{text.enter}</Kbd>
                <Button variant="secondary" size="md" disabled={!draft.trim()} onClick={submit} className="bg-[#2a2a2c] text-[0.875rem]">
                  {submitLabel}
                </Button>
              </div>
            </div>
          </div>
        </div>
        <ol className="mt-[1.5625rem]">
          {entries.map((e) => (
            <li key={e.id} className="flex gap-4 py-[0.875rem]">
              {e.tile ?? (
                <span className="flex size-[2.0625rem] shrink-0 items-center justify-center rounded-[0.625rem] border border-line text-[#909096] [&_svg]:size-4 [&_svg]:stroke-[1.5]">
                  {e.icon}
                </span>
              )}
              <div className="min-w-0 flex-1 text-[0.9375rem] leading-6 text-muted">
                <p className="flex flex-wrap items-center gap-x-2">
                  {e.person && <Avatar name={e.person} size="sm" />}
                  {e.person && <span className="font-medium text-fg">{e.person}</span>}
                  <span>{e.text}</span>
                  <span className="text-[#909096] light:text-[#68686e]">{e.time}</span>
                </p>
                {e.body && <p className="mt-3 text-fg-soft">{e.body}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
