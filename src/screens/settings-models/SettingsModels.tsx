/**
 * Screen: settings / Models. Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{segmented-control,text-field-like search,button,badge,switch}, radix Select (PickSelect), lucide-react.
 */
import { useState, type ReactNode } from "react";
import { Check, ChevronUp, Plus, Search } from "lucide-react";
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

export interface SettingsModelsProps {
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
  onCustomModel?: () => void;
}

function ProviderCard({ p, accessOptions, onLabel }: { p: ModelProvider; accessOptions: PickOption[]; onLabel: string }) {
  const [state, setState] = useState<Record<string, boolean>>(() => Object.fromEntries(p.rows.map((r) => [r.id, r.on])));
  const [open, setOpen] = useState(true);
  const count = Object.values(state).filter(Boolean).length;
  return (
    <SettingsCard>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span className="inline-flex size-[2.25rem] items-center justify-center rounded-lg border border-line bg-raised text-[1.125rem]">{p.icon}</span>
        <span className="text-[0.9375rem] font-medium text-fg">{p.name}</span>
        <span className="ml-auto rounded-full bg-raised px-2.5 py-0.5 text-[0.8125rem] text-muted">{count}/{p.rows.length} {onLabel}</span>
        <button type="button" aria-expanded={open} aria-label={p.name} onClick={() => setOpen((o) => !o)} className="rounded-md p-1 text-muted hover:bg-raised hover:text-fg">
          <ChevronUp className={"size-4 transition-transform " + (open ? "" : "rotate-180")} />
        </button>
      </div>
      {open &&
        p.rows.map((r) => (
          <SettingsRow key={r.id} label={r.name} hint={r.hint}>
            <div className="flex items-center gap-3">
              <PickSelect label={r.name} options={accessOptions} defaultValue={r.access} className="w-[8.5rem]" />
              <Switch aria-label={r.name} checked={state[r.id]} onCheckedChange={(v) => setState((s) => ({ ...s, [r.id]: v }))} />
            </div>
          </SettingsRow>
        ))}
    </SettingsCard>
  );
}

/** Workspace model management page. */
export function SettingsModels(p: SettingsModelsProps) {
  const activeIdx = p.auto.carousel.findIndex((c) => c.id === p.auto.activeId);
  return (
    <SettingsPage activeKey="models" userName={p.userName} title={p.title} description={p.description}>
      <SettingsSection title={p.defaultsTitle}>
        <SettingsCard>
          <SettingsRow label={p.chatModel.label} hint={p.chatModel.hint}>
            <PickSelect label={p.chatModel.label} options={p.chatModel.options} defaultValue={p.chatModel.value} className="w-[13.125rem]" />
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
                      className={"flex h-9 items-center gap-2 rounded-lg px-4 text-[0.875rem] " + (d === 0 ? "bg-sunken text-fg shadow-card" : "text-muted")}
                      style={{ opacity: d === 0 ? 1 : d === 1 ? 0.75 : 0.35 }}
                    >
                      <span className="[&_svg]:size-4">{c.icon}</span>
                      {c.label}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          <SettingsRow label={p.imageModel.label} hint={p.imageModel.hint}>
            <PickSelect label={p.imageModel.label} options={p.imageModel.options} defaultValue={p.imageModel.value} className="w-[13.125rem]" />
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
      <div className="-mt-1 flex items-center justify-between">
        <SegmentedControl aria-label="Model type" variant="track" options={p.filters} defaultValue={p.filters[0]?.value} />
        <div className="flex items-center gap-2">
          <label className="flex h-9 w-[16.375rem] items-center gap-2 rounded-lg border border-line bg-surface px-3 text-muted focus-within:border-accent">
            <Search className="size-4" />
            <input placeholder={p.searchPlaceholder} aria-label={p.searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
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
            <ProviderCard key={pr.id} p={pr} accessOptions={p.accessOptions} onLabel={p.onLabel} />
          ))}
        </section>
      ))}
    </SettingsPage>
  );
}

