import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { FilterMenu, type FilterGroup, type FilterValue } from "./FilterMenu";

const groups: FilterGroup[] = [
  {
    id: "stage",
    label: "Stage",
    options: [
      { id: "new", label: "New lead" },
      { id: "qualified", label: "Qualified" },
      { id: "proposal", label: "Proposal sent" },
      { id: "negotiation", label: "Negotiation" },
    ],
  },
  {
    id: "deal",
    label: "Deal size",
    options: [
      { id: "lt5", label: "Under $5k", chipLabel: "Deal: <$5k" },
      { id: "5-20", label: "$5k–20k", chipLabel: "Deal: $5k–20k" },
      { id: "20-50", label: "$20k–50k", chipLabel: "Deal: $20k–50k" },
      { id: "gt50", label: "Over $50k", chipLabel: "Deal: $50k+" },
    ],
  },
  {
    id: "region",
    label: "Region",
    options: [
      { id: "dach", label: "DACH" },
      { id: "nordics", label: "Nordics" },
      { id: "uk", label: "UK & Ireland" },
      { id: "na", label: "North America" },
      { id: "apac", label: "APAC" },
    ],
  },
];

const meta = {
  title: "Forms/Filter Menu",
  component: FilterMenu,
  tags: ["autodocs"],
  args: {
    title: "Filters",
    groups,
    defaultValue: { stage: ["qualified"], deal: ["5-20"], region: ["dach"] },
    defaultOpen: ["stage"],
    onValueChange: fn(),
    onClearAll: fn(),
    onOpenChange: fn(),
  },
} satisfies Meta<typeof FilterMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/filter-menu-dark.mp4`). */
export const Overview: Story = {};

export const Empty: Story = { args: { defaultValue: {}, defaultOpen: [] } };
export const AllExpanded: Story = { args: { defaultOpen: ["stage", "deal", "region"] } };

/** The app owns the selection and which groups are expanded. */
export const Controlled: Story = {
  args: { defaultValue: undefined, defaultOpen: undefined },
  render: (args) => {
    const [value, setValue] = useState<FilterValue>({ stage: ["qualified"] });
    const [open, setOpen] = useState<string[]>(["stage", "region"]);
    return <FilterMenu {...args} value={value} onValueChange={setValue} open={open} onOpenChange={setOpen} />;
  },
};

/** Every UI text through `labels`. */
export const Translated: Story = {
  args: {
    title: undefined,
    groups: groups.map((g) => ({ ...g, label: { stage: "Fase", deal: "Valor do negócio", region: "Região" }[g.id] ?? g.label })),
    labels: {
      title: "Filtros",
      clearAll: "Limpar tudo",
      activeFilters: "Filtros ativos",
      removeFilter: (label) => `Remover ${label}`,
      filterCount: (n) => `${n} ${n === 1 ? "filtro" : "filtros"}`,
      moreFilters: (n, names) => `Mais ${n}: ${names.join(", ")}`,
      toNavigate: "para navegar",
      toSelect: "para selecionar",
    },
  },
};
