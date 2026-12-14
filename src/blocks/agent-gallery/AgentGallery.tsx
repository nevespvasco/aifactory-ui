/**
 * Reuses: Avatar (profile chip), SegmentedControl (workspace tabs), Button (New agent, Add context, carousel arrows), lucide icons.
 * Laid out at natural size and shrunk with CSS `zoom` (the recording shows the block at about 0.7).
 * `AgentWorkspaceMock` is the product window shown inside the active card; any ReactNode can be used instead.
 */
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, ChevronsUpDown, ListFilter, Paperclip, Plus, RefreshCw, Search } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/button";
import { SegmentedControl, type SegmentedControlOption } from "@/components/segmented-control";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export interface GalleryAgent {
  /** Unique id. */
  id: string;
  /** Vertical label shown on the collapsed tile. */
  label: string;
  /** Caption under the carousel while this agent is active. */
  caption: ReactNode;
  /** Glow colours of the card: `from` top-left, `to` bottom-right. */
  tint: { from: string; to: string };
  /** Content of the expanded card (rendered inside the inset window area). */
  view?: ReactNode;
}

/** Every UI text of the gallery, so it can be translated. */
export interface AgentGalleryLabels {
  /** Accessible name of the previous arrow. */
  previous: string;
  /** Accessible name of the next arrow. */
  next: string;
  /** Accessible name of a collapsed tile; `label` is the agent's label. */
  show: (label: string) => string;
}

const defaultLabels: AgentGalleryLabels = { previous: "Previous agent", next: "Next agent", show: (label) => `Show ${label}` };

export interface AgentGalleryProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading. */
  title: ReactNode;
  /** Sub-heading (wraps at about 340px). */
  description?: ReactNode;
  /** Cards, in carousel order. */
  agents: GalleryAgent[];
  /** Controlled active index. */
  index?: number;
  /** Initial active index when uncontrolled. */
  defaultIndex?: number;
  /** Called with the new active index. */
  onIndexChange?: (index: number) => void;
  /** Zoom applied to the whole block (the recording shows it at about 0.7). */
  scale?: number;
  /** Override any UI text. */
  labels?: Partial<AgentGalleryLabels>;
}

const W = 1277;
const ACTIVE_W = 896;
const TILE_W = 111;
const GAP = 12;
const CARD_H = 584;

const cardBg = (t: GalleryAgent["tint"]): CSSProperties => ({
  background: `radial-gradient(120% 80% at 0% 0%, ${t.from}, transparent 58%), radial-gradient(80% 55% at 100% 100%, ${t.to}, transparent 62%), #1b1b1d`,
});

/** Horizontal gallery: one expanded card flanked by collapsed, vertically labelled tiles. */
export function AgentGallery({
  title,
  description,
  agents,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
  scale = 0.7,
  labels,
  className,
  style,
  ...rest
}: AgentGalleryProps) {
  const text = { ...defaultLabels, ...labels };
  const [index, setIndex] = useControllableState<number>({ value: indexProp, defaultValue: defaultIndex, onChange: onIndexChange });
  const reduced = useReducedMotion();
  const go = (i: number) => setIndex(Math.max(0, Math.min(agents.length - 1, i)));
  const x = W / 2 - ACTIVE_W / 2 - index * (TILE_W + GAP);
  const active = agents[index];
  // The block is drawn at W px under `zoom: scale`. In a parent narrower than that (the recording bleeds ~6% into the stage
  // padding, hence the 0.94) the zoom drops so the whole block fits the parent exactly.
  const fitWidth = W * scale * 0.94;
  const fit = useFitScale<HTMLElement>(fitWidth);
  const zoom = fit.style ? (fit.scale * fitWidth) / W : scale;
  return (
    <section {...rest} ref={fit.ref} className={cn("w-[79.8125rem] overflow-hidden", className)} style={{ ...style, zoom }}>
      <header className="mx-auto flex flex-col items-center text-center">
        <h2 className="text-[1.625rem] font-medium leading-8 text-fg">{title}</h2>
        {description && <p className="mt-2 max-w-[21.25rem] text-[0.875rem] leading-5 text-muted">{description}</p>}
      </header>
      <div className="relative mt-10" style={{ height: CARD_H }}>
        <motion.ul
          className="absolute left-0 top-0 flex h-full"
          style={{ gap: GAP }}
          initial={false}
          animate={{ x }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 30 }}
        >
          {agents.map((a, i) => {
            const on = i === index;
            return (
              <motion.li
                key={a.id}
                initial={false}
                animate={{ width: on ? ACTIVE_W : TILE_W }}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 30 }}
                className="relative h-full shrink-0 overflow-hidden rounded-2xl border border-line"
                style={cardBg(a.tint)}
              >
                {on ? (
                  <div className="absolute inset-x-[3.125rem] top-[2.9375rem] h-full">{a.view}</div>
                ) : (
                  <button
                    type="button"
                    onClick={() => go(i)}
                    aria-label={text.show(a.label)}
                    className="absolute inset-0 flex items-end justify-center pb-8 transition-colors hover:bg-white/[0.04]"
                  >
                    <span className="text-[0.9375rem] text-fg-soft [text-orientation:mixed] [writing-mode:vertical-rl] rotate-180">{a.label}</span>
                  </button>
                )}
              </motion.li>
            );
          })}
        </motion.ul>
      </div>
      <div className="mt-8 flex items-center justify-between" style={{ marginInline: (W - ACTIVE_W) / 2, marginBottom: 8 }}>
        <p className="text-[0.875rem] text-muted" aria-live="polite">
          {active?.caption}
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" iconOnly size="sm" aria-label={text.previous} disabled={index === 0} onClick={() => go(index - 1)} className="border border-line">
            <ChevronLeft />
          </Button>
          <Button variant="ghost" iconOnly size="sm" aria-label={text.next} disabled={index === agents.length - 1} onClick={() => go(index + 1)} className="border border-line">
            <ChevronRight />
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------ */

export interface WorkspaceMetric {
  /** Label (uppercase, truncated when too long). */
  label: string;
  /** Value. */
  value: string;
  /** Sparkline values. */
  trend: number[];
}

/** UI text of the workspace mock that has no dedicated prop. */
export interface AgentWorkspaceMockLabels {
  /** Accessible name of the section tabs. */
  sections: string;
}

const defaultMockLabels: AgentWorkspaceMockLabels = { sections: "Agent sections" };

export interface AgentWorkspaceMockProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Agent name (also shown in the switcher). */
  name: string;
  /** Gradient of the agent tile: [from, to]. */
  iconColors: [string, string];
  /** Line under the name. */
  subtitle: string;
  /** Relative time top-right. */
  updated: string;
  /** Headline numbers. */
  metrics: WorkspaceMetric[];
  /** Tabs. */
  tabs: SegmentedControlOption[];
  /** Selected tab (controlled). */
  tab?: string;
  /** Initial tab when uncontrolled; defaults to the first tab. */
  defaultTab?: string;
  /** Called with the value of the tab that was picked. */
  onTabChange?: (tab: string) => void;
  /** Search text (controlled). */
  search?: string;
  /** Initial search text when uncontrolled. */
  defaultSearch?: string;
  /** Called with the next search text. */
  onSearchChange?: (search: string) => void;
  /** Called by the top-bar button. */
  onNew?: () => void;
  /** Called by the filter button. */
  onFilter?: () => void;
  /** Called by the composer submit button. The button is only enabled when this is passed (the composer text is a static mock). */
  onAddContext?: () => void;
  /** Override any UI text that has no dedicated prop. */
  labels?: Partial<AgentWorkspaceMockLabels>;
  /** Section title. */
  sectionTitle: string;
  /** Section description. */
  sectionDescription: string;
  /** Search placeholder. */
  searchPlaceholder: string;
  /** Filter label. */
  filterLabel: string;
  /** Composer placeholder. */
  composerPlaceholder: string;
  /** Composer submit label. */
  submitLabel: string;
  /** Label of the top-bar button. */
  newLabel: string;
  /** Initials-avatar name. */
  user: string;
}

function Spark({ data }: { data: number[] }) {
  const w = 54, h = 16;
  const min = Math.min(...data), max = Math.max(...data);
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * (w - 4) + 1, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)] as const);
  const l = pts[pts.length - 1];
  return (
    <svg width={w} height={h} aria-hidden className="shrink-0">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#8a8a90" strokeWidth="1" strokeLinejoin="round" />
      {l && <circle cx={l[0]} cy={l[1]} r="1.6" fill="#c4c4c8" />}
    </svg>
  );
}

/** Mock of an agent detail screen: top bar, headline numbers, tabs and a context composer. */
export function AgentWorkspaceMock({
  name,
  iconColors,
  subtitle,
  updated,
  metrics,
  tabs,
  sectionTitle,
  sectionDescription,
  searchPlaceholder,
  filterLabel,
  composerPlaceholder,
  submitLabel,
  newLabel,
  user,
  tab: tabProp,
  defaultTab,
  onTabChange,
  search: searchProp,
  defaultSearch = "",
  onSearchChange,
  onNew,
  onFilter,
  onAddContext,
  labels,
  className,
  ...rest
}: AgentWorkspaceMockProps) {
  const text = { ...defaultMockLabels, ...labels };
  const [tab, setTab] = useControllableState<string | undefined>({
    value: tabProp,
    defaultValue: defaultTab ?? tabs[0]?.value,
    onChange: onTabChange ? (v) => v !== undefined && onTabChange(v) : undefined,
  });
  const [search, setSearch] = useControllableState<string>({ value: searchProp, defaultValue: defaultSearch, onChange: onSearchChange });
  return (
    <div {...rest} className={cn("h-full w-[49.75rem] overflow-hidden rounded-t-2xl border border-line bg-[#1b1b1d] text-[0.875rem]", className)}>
      <div className="flex h-14 items-center gap-3 border-b border-line px-4">
        <span className="size-5 rounded-md bg-[#e9e9eb]" />
        <span className="flex h-9 items-center gap-2.5 rounded-lg bg-[#212123] pl-3 pr-3 font-medium text-fg">
          <span className="size-[1.125rem] rounded-[0.3125rem]" style={{ background: `linear-gradient(135deg, ${iconColors[0]}, ${iconColors[1]})` }} />
          {name}
          <ChevronsUpDown className="size-3 text-[#909096]" />
        </span>
        <span className="ml-auto" />
        <Button variant="primary" size="md" leadingIcon={<Plus />} onClick={onNew} className="text-[0.875rem]">
          {newLabel}
        </Button>
        <Avatar name={user} size="md" tone="neutral" />
      </div>
      <div className="mx-auto mt-[1.625rem] w-[37rem]">
        <div className="flex items-start justify-between">
          <span className="size-9 rounded-[0.625rem]" style={{ background: `linear-gradient(135deg, ${iconColors[0]}, ${iconColors[1]})` }} />
          <span className="mt-2 flex items-center gap-2 text-[0.8125rem] text-muted">
            {updated}
            <RefreshCw className="size-3.5 stroke-[1.5]" />
          </span>
        </div>
        <h3 className="mt-3 text-[1.75rem] font-medium leading-8 text-fg">{name}</h3>
        <p className="text-[0.875rem] leading-5 text-[#909096] light:text-[#68686e]">{subtitle}</p>
        <ul className="mt-[1.625rem] grid grid-cols-4 gap-x-4">
          {metrics.map((m) => (
            <li key={m.label} className="min-w-0">
              <p className="truncate text-[0.6875rem] font-medium uppercase leading-4 tracking-[0.06em] text-[#909096] light:text-[#68686e]">{m.label}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-[0.9375rem] font-medium leading-5 text-fg">{m.value}</span>
                <Spark data={m.trend} />
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-6" style={{ zoom: 1.2 }}>
          <SegmentedControl variant="track" options={tabs} value={tab} onValueChange={setTab} aria-label={text.sections} />
        </div>
        <h4 className="mt-7 text-[0.875rem] font-medium leading-5 text-fg">{sectionTitle}</h4>
        <p className="text-[0.8125rem] leading-5 text-[#909096] light:text-[#68686e]">{sectionDescription}</p>
        <div className="mt-4 flex items-center gap-3">
          <label className="flex h-9 flex-1 items-center gap-2 rounded-lg bg-[#252527] px-3 text-[#909096] light:text-[#68686e]">
            <Search className="size-4 stroke-[1.5]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label={searchPlaceholder} placeholder={searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
          </label>
          <Button variant="ghost" size="md" leadingIcon={<ListFilter />} onClick={onFilter} className="text-[0.875rem] text-fg">
            {filterLabel}
          </Button>
        </div>
        <div className="mt-4 flex gap-3">
          <Avatar name={user} size="md" tone="neutral" className="mt-1" />
          <div className="flex-1 rounded-xl border border-line bg-[#1f1f21] px-4 py-3">
            <p className="text-[0.875rem] leading-6 text-[#909096] light:text-[#68686e]">{composerPlaceholder}</p>
            <div className="mt-3 flex items-center justify-between">
              <Paperclip className="size-[1.125rem] stroke-[1.5] text-[#909096]" />
              <Button variant="ghost" size="md" disabled={!onAddContext} onClick={onAddContext} className="text-[0.875rem] text-fg">
                {submitLabel}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
