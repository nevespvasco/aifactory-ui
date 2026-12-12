/**
 * Screen: settings / Models. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{segmented-control,text-field-like search,button,badge,switch}, radix Select (PickSelect), lucide-react.
 */
import type { ComponentProps, ReactNode } from "react";
import { Check, ChevronUp, Plus, Search } from "lucide-react";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { SegmentedControl, type SegmentedControlOption } from "@/components/segmented-control";
import { SettingsCard, SettingsRow, SettingsSection } from "../_layouts";
import { PickSelect, SettingsPage, type PickOption } from "../_shared/settings-bits";

export interface ModelRow {
  id: string;
  name: string;
  hint: string;
  /** Who may use it (a PickOption value). */
  access: string;
  on: boolean;
}
export interface ModelProvider {
  id: string;
  name: string;
  icon: ReactNode;
  rows: ModelRow[];
}
export interface ModelRegion {
  id: string;
  title: string;
  note: string;
  flag: ReactNode;
  providers: ModelProvider[];
}
export interface AutoCarouselItem {
  id: string;
  label: string;
  icon: ReactNode;
}

/** Fixed UI text of the page that is not data. */
export interface SettingsModelsLabels {
  /** Accessible name of the model type filter. */
  modelType: string;
}

const defaultLabels: SettingsModelsLabels = { modelType: "Model type" };

type PageFrame = Omit<
  ComponentProps<typeof SettingsPage>,
  "activeKey" | "userName" | "title" | "description" | "children" | "contentWidth" | "searchPlaceholder" | "searchShortcut" | "user"
>;

export interface SettingsModelsProps extends PageFrame {
  /** Override the page's fixed UI text. */
  labels?: Partial<SettingsModelsLabels>;
  /** Signed-in user's name in the sidebar footer (overridden by `shell.user`). */
  userName: string;
  title: string;
  description: string;
  defaultsTitle: string;
  chatModel: { label: string; hint: string; value: string; options: PickOption[] };
  auto: { title: string; description: string; points: string[]; carousel: AutoCarouselItem[]; activeId: string };
  imageModel: { label: string; hint: string; value: string; options: PickOption[] };
  filters: SegmentedControlOption[];
  searchPlaceholder: string;
  customModel: string;
  accessOptions: PickOption[];
  onLabel: string;
  regions: ModelRegion[];
  /** Selected chat model (controlled). `chatModel.value` is the initial value. */
  chatModelValue?: string;
  /** Called with the option value when the chat model changes. */
  onChatModelChange?: (value: string) => void;
  /** Selected image model (controlled). `imageModel.value` is the initial value. */
  imageModelValue?: string;
  /** Called with the option value when the image model changes. */
  onImageModelChange?: (value: string) => void;
  /** Selected model type filter (controlled); the first of `filters` by default. */
  filter?: string;
  /** Initial filter when uncontrolled. */
  defaultFilter?: string;
  /** Called with the filter value when it changes. */
  onFilterChange?: (filter: string) => void;
  /** Text in the search field (controlled). */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called with the text on every edit of the search field. */
  onQueryChange?: (query: string) => void;
  /** Whether each model is on, by model id (controlled); missing ids use the row's `on`. */
  enabled?: Record<string, boolean>;
  /** Initial `enabled` when uncontrolled. */
  defaultEnabled?: Record<string, boolean>;
  /** Called with the complete map (every model id) when a model is switched. */
  onEnabledChange?: (enabled: Record<string, boolean>) => void;
  /** Who may use each model, by model id (controlled); missing ids use the row's `access`. */
  access?: Record<string, string>;
  /** Initial `access` when uncontrolled. */
  defaultAccess?: Record<string, string>;
  /** Called with the complete map (every model id) when an access select changes. */
  onAccessChange?: (access: Record<string, string>) => void;
  /** Whether each provider card is expanded, by provider id (controlled); missing ids are expanded. */
  openProviders?: Record<string, boolean>;
  /** Initial `openProviders` when uncontrolled. */
  defaultOpenProviders?: Record<string, boolean>;
  /** Called with the complete map (every provider id) when a card is expanded or collapsed. */
  onOpenProvidersChange?: (open: Record<string, boolean>) => void;
  /** Called with the model id, the new state and the row when a model switch is pressed. */
  onModelToggle?: (id: string, on: boolean, row: ModelRow) => void;
  /** Called with the model id, the new access value and the row when an access select changes. */
  onModelAccessChange?: (id: string, access: string, row: ModelRow) => void;
  /** Called with the provider id, whether it is now open and the provider when its chevron is pressed. */
  onProviderToggle?: (id: string, open: boolean, provider: ModelProvider) => void;
  /** Called when the custom model button is pressed. */
  onCustomModel?: () => void;
}

function ProviderCard({
  p,
  accessOptions,
  onLabel,
  enabled,
  access,
  open,
  onEnabled,
  onAccess,
  onOpen,
}: {
  p: ModelProvider;
  accessOptions: PickOption[];
  onLabel: string;
  enabled: Record<string, boolean>;
  access: Record<string, string>;
  open: boolean;
  onEnabled: (row: ModelRow, on: boolean) => void;
  onAccess: (row: ModelRow, access: string) => void;
  onOpen: (open: boolean) => void;
}) {
  const count = p.rows.filter((r) => enabled[r.id]).length;
  return (
    <SettingsCard>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span className="inline-flex size-[2.25rem] items-center justify-center rounded-lg border border-line bg-raised text-[1.125rem]">{p.icon}</span>
        <span className="text-[0.9375rem] font-medium text-fg">{p.name}</span>
        <span className="ml-auto rounded-full bg-raised px-2.5 py-0.5 text-[0.8125rem] text-muted">{count}/{p.rows.length} {onLabel}</span>
        <button type="button" aria-expanded={open} aria-label={p.name} onClick={() => onOpen(!open)} className="rounded-md p-1 text-muted hover:bg-raised hover:text-fg">
          <ChevronUp className={"size-4 transition-transform " + (open ? "" : "rotate-180")} />
        </button>
      </div>
      {open &&
        p.rows.map((r) => (
          <SettingsRow key={r.id} label={r.name} hint={r.hint}>
            <div className="flex items-center gap-3">
              <PickSelect label={r.name} options={accessOptions} value={access[r.id]} onValueChange={(v) => onAccess(r, v)} className="w-[8.5rem]" />
              <Switch aria-label={r.name} checked={enabled[r.id]} onCheckedChange={(v) => onEnabled(r, v)} />
            </div>
          </SettingsRow>
        ))}
    </SettingsCard>
  );
}

/** Workspace model management page. */
export function SettingsModels({
  labels,
  userName,
  title,
  description,
  defaultsTitle,
  chatModel,
  auto,
  imageModel,
  filters,
  searchPlaceholder,
  customModel,
  accessOptions,
  onLabel,
  regions,
  chatModelValue,
  onChatModelChange,
  imageModelValue,
  onImageModelChange,
  filter,
  defaultFilter,
  onFilterChange,
  query,
  defaultQuery,
  onQueryChange,
  enabled,
  defaultEnabled,
  onEnabledChange,
  access,
  defaultAccess,
  onAccessChange,
  openProviders,
  defaultOpenProviders,
  onOpenProvidersChange,
  onModelToggle,
  onModelAccessChange,
  onProviderToggle,
  onCustomModel,
  ...frame
}: SettingsModelsProps) {
  const t = { ...defaultLabels, ...labels };
  const p = { userName, title, description, defaultsTitle, chatModel, auto, imageModel, filters, searchPlaceholder, customModel, accessOptions, onLabel, regions, onCustomModel };
  const [on, setOn] = useControllableState<Record<string, boolean>>({ value: enabled, defaultValue: defaultEnabled ?? {}, onChange: onEnabledChange });
  const [acc, setAcc] = useControllableState<Record<string, string>>({ value: access, defaultValue: defaultAccess ?? {}, onChange: onAccessChange });
  const [open, setOpen] = useControllableState<Record<string, boolean>>({ value: openProviders, defaultValue: defaultOpenProviders ?? {}, onChange: onOpenProvidersChange });
  const [flt, setFlt] = useControllableState<string | undefined>({ value: filter, defaultValue: defaultFilter ?? p.filters[0]?.value, onChange: (v) => v !== undefined && onFilterChange?.(v) });
  const [q, setQ] = useControllableState({ value: query, defaultValue: defaultQuery ?? "", onChange: onQueryChange });
  const rows = p.regions.flatMap((r) => r.providers.flatMap((pr) => pr.rows));
  const allOn = Object.fromEntries(rows.map((r) => [r.id, on[r.id] ?? r.on]));
  const allAccess = Object.fromEntries(rows.map((r) => [r.id, acc[r.id] ?? r.access]));
  const allOpen = Object.fromEntries(p.regions.flatMap((r) => r.providers.map((pr) => [pr.id, open[pr.id] ?? true])));
  const activeIdx = p.auto.carousel.findIndex((c) => c.id === p.auto.activeId);
  return (
    <SettingsPage {...frame} activeKey="models" userName={p.userName} title={p.title} description={p.description}>
      <SettingsSection title={p.defaultsTitle}>
        <SettingsCard>
          <SettingsRow label={p.chatModel.label} hint={p.chatModel.hint}>
            <PickSelect label={p.chatModel.label} options={p.chatModel.options} value={chatModelValue} defaultValue={p.chatModel.value} onValueChange={onChatModelChange} className="w-[13.125rem]" />
          </SettingsRow>
          <div className="p-3">
            <div className="flex items-center justify-between rounded-xl bg-raised/50 py-5 pl-6 pr-5">
              <div className="w-[18.75rem]">
                <div className="text-[0.9375rem] font-medium text-fg">{p.auto.title}</div>
                <p className="mt-1 text-[0.8125rem] leading-5 text-muted">{p.auto.description}</p>
                <ul className="mt-3 flex flex-col gap-1 text-[0.8125rem] text-fg-soft">
                  {p.auto.points.map((t) => (
                    <li key={t} className="flex items-center gap-2"><Check className="size-3.5 text-muted" />{t}</li>
                  ))}
                </ul>
              </div>
              <ul aria-hidden className="relative flex w-[13.125rem] flex-col items-center gap-3 py-0.5 [mask-image:linear-gradient(transparent,#000_22%,#000_78%,transparent)]">
                {p.auto.carousel.map((c, i) => {
                  const d = Math.abs(i - activeIdx);
                  return (
                    <li
                      key={c.id}
                      className={"flex h-9 items-center gap-2 rounded-lg px-4 text-[0.875rem] " + (d === 0 ? "bg-sunken shadow-card" : "") + " text-fg"}
                      style={{ opacity: d === 0 ? 1 : d === 1 ? 0.7 : 0.55 }}
                    >
                      <span className={"[&_svg]:size-4" + (d === 0 ? "" : " text-muted")}>{c.icon}</span>
                      {c.label}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          <SettingsRow label={p.imageModel.label} hint={p.imageModel.hint}>
            <PickSelect label={p.imageModel.label} options={p.imageModel.options} value={imageModelValue} defaultValue={p.imageModel.value} onValueChange={onImageModelChange} className="w-[13.125rem]" />
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <div className="-mt-1 flex items-center justify-between">
        <SegmentedControl aria-label={t.modelType} variant="track" options={p.filters} value={flt} onValueChange={setFlt} />
        <div className="flex items-center gap-2">
          <label className="flex h-9 w-[16.375rem] items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted focus-within:border-accent">
            <Search className="size-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={p.searchPlaceholder} aria-label={p.searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
          </label>
          <Button size="md" leadingIcon={<Plus />} onClick={p.onCustomModel}>{p.customModel}</Button>
        </div>
      </div>
      {p.regions.map((r) => (
        <section key={r.id} className="-mt-1 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[0.875rem]">
            <span className="inline-flex h-4 w-[1.375rem] items-center justify-center overflow-hidden rounded-[0.25rem] bg-[#1d3f9e] text-[0.625rem] text-[#f5c518]">{r.flag}</span>
            <span className="font-medium text-fg">{r.title}</span>
            <span className="text-muted">{r.note}</span>
          </div>
          {r.providers.map((pr) => (
            <ProviderCard
              key={pr.id}
              p={pr}
              accessOptions={p.accessOptions}
              onLabel={p.onLabel}
              enabled={allOn}
              access={allAccess}
              open={allOpen[pr.id] ?? true}
              onEnabled={(row, v) => {
                setOn({ ...allOn, [row.id]: v });
                onModelToggle?.(row.id, v, row);
              }}
              onAccess={(row, v) => {
                setAcc({ ...allAccess, [row.id]: v });
                onModelAccessChange?.(row.id, v, row);
              }}
              onOpen={(v) => {
                setOpen({ ...allOpen, [pr.id]: v });
                onProviderToggle?.(pr.id, v, pr);
              }}
            />
          ))}
        </section>
      ))}
    </SettingsPage>
  );
}

