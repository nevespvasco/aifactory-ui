import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { PromptLibrary, type PromptLibraryDemoStep, type PromptLibraryTemplate } from "./PromptLibrary";

const templates: PromptLibraryTemplate[] = [
  {
    id: "meeting",
    title: "Summarize a meeting",
    tag: "Notes",
    tone: "blue",
    body: "Summarize the meeting below for {audience} in under {length}. Lead with the decisions, then list open questions about {topic}.",
    fields: { length: { defaultValue: "150 words" } },
  },
  {
    id: "release",
    title: "Write release notes",
    tag: "Product",
    tone: "purple",
    body: "Write release notes for {product} {version} for {audience}. Keep the tone {tone} and group the changes into New, Improved and Fixed.",
    fields: { tone: { defaultValue: "friendly" } },
  },
  {
    id: "error",
    title: "Explain an error",
    tag: "Debug",
    tone: "yellow",
    body: "Explain this {language} error in plain words, then suggest a fix: {error}",
  },
  {
    id: "email",
    title: "Draft a cold email",
    tag: "Sales",
    tone: "green",
    body: "Draft a cold email to {role} at {company} about {offer}. Keep it under {length}.",
    fields: { length: { defaultValue: "90 words" } },
  },
];

const demo: PromptLibraryDemoStep[] = [
  { at: 800, type: "select", id: "release" },
  { at: 3050, type: "fill", field: "product", text: "Relay", interval: 110 },
  { at: 3950, type: "fill", field: "version", text: "2.4", interval: 180 },
  { at: 4750, type: "fill", field: "audience", text: "existing customers", interval: 75 },
];

const meta = {
  title: "AI/Prompt Library",
  component: PromptLibrary,
  tags: ["autodocs"],
  args: { title: "Prompts", templates, onCopy: fn(), onUse: fn(), onSelect: fn(), onSelectedIdChange: fn(), onQueryChange: fn(), onValuesChange: fn() },
  argTypes: { templates: { control: false }, demo: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex min-h-[382px] w-full max-w-[38.75rem] items-start">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PromptLibrary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/prompt-library-dark.mp4`): selects a template and types into its fields. */
export const Overview: Story = { args: { demo } };

export const Default: Story = {};

export const ReleaseNotes: Story = { args: { defaultSelectedId: "release" } };

export const Ready: Story = {
  args: {
    defaultSelectedId: "release",
    templates: templates.map((t) =>
      t.id === "release"
        ? {
            ...t,
            fields: {
              product: { defaultValue: "Relay" },
              version: { defaultValue: "2.4" },
              audience: { defaultValue: "existing customers" },
              tone: { defaultValue: "friendly" },
            },
          }
        : t,
    ),
  },
};

/** The app owns the selected template, the search text and the field values. */
export const Controlled: Story = {
  render: (args) => {
    const [selectedId, setSelectedId] = useState("error");
    const [query, setQuery] = useState("");
    const [values, setValues] = useState<Record<string, Record<string, string>>>({ error: { language: "Python" } });
    return (
      <PromptLibrary
        {...args}
        selectedId={selectedId}
        onSelectedIdChange={setSelectedId}
        query={query}
        onQueryChange={setQuery}
        values={values}
        onValuesChange={setValues}
      />
    );
  },
};

/** Every UI text replaced through the text props. */
export const Translated: Story = {
  args: {
    title: "Prompts",
    searchPlaceholder: "Pesquisar modelos",
    previewLabel: "Pré-visualização",
    emptyLabel: "Nenhum modelo encontrado",
    copyLabel: "Copiar",
    copiedLabel: "Copiado",
    useLabel: "Usar prompt",
    filledLabel: (filled, total) => `${filled} de ${total} preenchidos`,
    tokensLabel: (tokens) => `~${tokens} tokens`,
  },
};
