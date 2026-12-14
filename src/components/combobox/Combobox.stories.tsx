import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { useEffect, useState, type ReactNode } from "react";
import { Combobox, type ComboboxOption } from "./Combobox";

const reviewers: ComboboxOption[] = [
  { value: "maya", label: "Maya Chen", description: "Product Designer", group: "Design" },
  { value: "jonas", label: "Jonas Weber", description: "Design Lead", group: "Design" },
  { value: "priya", label: "Priya Raman", description: "Brand Designer", group: "Design" },
  { value: "sara", label: "Sara Okafor", description: "Staff Engineer", group: "Engineering" },
  { value: "leo", label: "Leo Martins", description: "Frontend", group: "Engineering" },
  { value: "nina", label: "Nina Petrova", description: "Backend", group: "Engineering" },
  { value: "tom", label: "Tom Becker", description: "iOS", group: "Engineering" },
  { value: "elif", label: "Elif Yilmaz", description: "Head of Product", group: "Product" },
  { value: "ana", label: "Ana Silva", description: "Product Manager", group: "Product" },
  { value: "kai", label: "Kai Nakamura", description: "Product Analyst", group: "Product" },
];

const meta = {
  title: "Forms/Combobox",
  component: Combobox,
  tags: ["autodocs"],
  args: {
    options: reviewers,
    label: "Reviewers",
    placeholder: "Add reviewers…",
    multiple: true,
    onValueChange: fn(),
    onOpenChange: fn(),
    onQueryChange: fn(),
  },
  argTypes: {
    multiple: { control: "boolean" },
    disabled: { control: "boolean" },
    options: { control: false },
  },
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/combobox-dark.mp4`). */
export const Overview: Story = {
  render: (args) => {
    const [open, setOpen] = useState(false);
    useEffect(() => setOpen(true), []);
    return (
      <Combobox
        {...args}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          args.onOpenChange?.(next);
        }}
      />
    );
  },
  decorators: [(Story: () => ReactNode) => <div className="fixed inset-x-0 top-[56px] flex justify-center"><Story /></div>],
};
export const Closed: Story = {};
export const Preselected: Story = { args: { defaultValue: ["maya", "sara"] } };
export const Single: Story = { args: { multiple: false, label: "Reviewer", placeholder: "Pick a reviewer..." } };
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the selection, the search text and the open state. */
export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState<string[]>(["maya"]);
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    return (
      <div className="min-h-[360px]">
        <Combobox {...args} value={value} onValueChange={setValue} query={query} onQueryChange={setQuery} open={open} onOpenChange={setOpen} />
        <button type="button" className="mt-2 text-xs text-muted" onClick={() => setValue([])}>Clear from outside</button>
      </div>
    );
  },
};

/** Every UI text through `labels`. */
export const Translated: Story = {
  args: {
    label: "Revisores",
    defaultOpen: true,
    defaultValue: ["maya"],
    labels: {
      placeholder: "Adicionar revisores...",
      emptyText: "Sem resultados",
      selected: "selecionados",
      remove: (label) => `Remover ${label}`,
      closeOptions: "Fechar lista",
      openOptions: "Abrir lista",
      toMove: "para mover",
      toToggle: "para alternar",
    },
    placeholder: undefined,
  },
  decorators: [(Story: () => ReactNode) => <div className="min-h-[420px]"><Story /></div>],
};
