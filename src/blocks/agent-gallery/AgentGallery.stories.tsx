import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentGallery, AgentWorkspaceMock, type AgentWorkspaceMockProps, type GalleryAgent } from "./AgentGallery";

const churn: AgentWorkspaceMockProps = {
  name: "Churn watch",
  iconColors: ["#f59a4a", "#fdc48f"],
  subtitle: "Triggered by “Usage drops 30%” · Owner Lena Hart",
  updated: "3m ago",
  metrics: [
    { label: "Runs", value: "183", trend: [3, 5, 4, 6, 5, 7] },
    { label: "Success", value: "97%", trend: [6, 5, 5, 4, 5, 6] },
    { label: "Time saved", value: "3.3h", trend: [7, 6, 5, 6, 4, 5] },
    { label: "Escalated", value: "7", trend: [4, 5, 4, 5, 6, 6] },
  ],
  tabs: [
    { value: "runs", label: "Runs" },
    { value: "tools", label: "Tools" },
    { value: "context", label: "Context" },
    { value: "settings", label: "Settings" },
  ],
  defaultTab: "context",
  sectionTitle: "Agent context",
  sectionDescription: "Goals, files and rules the agent uses on every run.",
  searchPlaceholder: "Search context...",
  filterLabel: "All",
  composerPlaceholder: "Add context, e.g. “Cannot offer discounts”",
  submitLabel: "Add context",
  newLabel: "New agent",
  user: "Lena Hart",
};

// placeholder: unreadable in recording - captions of the non-active cards are never shown (only the active Churn watch caption is real)
const agents: GalleryAgent[] = [
  { id: "lead", label: "Lead enrichment", caption: <><b className="font-medium text-fg">Lead enrichment.</b> Agent description.</>, tint: { from: "#4a4a4f", to: "#8d8f93" } },
  { id: "meeting", label: "Meeting recap", caption: <><b className="font-medium text-fg">Meeting recap.</b> Agent description.</>, tint: { from: "#6a4659", to: "#c3a9b4" } },
  {
    id: "churn",
    label: "Churn watch",
    caption: <><b className="font-medium text-fg">Churn watch.</b> Spots accounts that go quiet and suggests a save play.</>,
    tint: { from: "#b0661f", to: "#e2b78c" },
    view: <AgentWorkspaceMock {...churn} />,
  },
  { id: "onboarding", label: "Onboarding coach", caption: <><b className="font-medium text-fg">Onboarding coach.</b> Agent description.</>, tint: { from: "#46605c", to: "#a9b9b6" } },
  { id: "review", label: "Contract review", caption: <><b className="font-medium text-fg">Contract review.</b> Agent description.</>, tint: { from: "#4d5256", to: "#a4a8ac" } },
];

const meta = {
  title: "Blocks/Agent Gallery",
  component: AgentGallery,
  tags: ["autodocs"],
  args: {
    title: "Agents that run your playbook",
    description: "Give each agent its steps, tools and limits – then let it work inside the tools your team already uses.",
    agents,
    defaultIndex: 2,
    onIndexChange: fn(),
  },
  argTypes: { agents: { control: false } },
} satisfies Meta<typeof AgentGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/agent-gallery-dark.mp4`). Only the labels of the non-active cards are readable; their captions are generic placeholders. */
export const Overview: Story = {};

/** Only tiles are readable for the other agents; selecting one expands an empty card. */
export const FirstSelected: Story = { args: { defaultIndex: 0 } };

/** The app owns the active card; the workspace mock is driven from outside too (tab, search and its buttons). */
export const Controlled: Story = {
  render: (args) => {
    const [index, setIndex] = useState(2);
    const [tab, setTab] = useState("runs");
    const [search, setSearch] = useState("");
    const driven = agents.map((a) =>
      a.id === "churn"
        ? { ...a, view: <AgentWorkspaceMock {...churn} tab={tab} onTabChange={setTab} search={search} onSearchChange={setSearch} onNew={fn()} onFilter={fn()} onAddContext={fn()} /> }
        : a,
    );
    return <AgentGallery {...args} agents={driven} index={index} onIndexChange={setIndex} />;
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    title: "Agentes que seguem o teu guião",
    description: "Dá a cada agente os seus passos, ferramentas e limites – e deixa-o trabalhar nas ferramentas que a tua equipa já usa.",
    labels: { previous: "Agente anterior", next: "Agente seguinte", show: (label) => `Mostrar ${label}` },
    agents: agents.map((a) =>
      a.id === "churn"
        ? {
            ...a,
            view: (
              <AgentWorkspaceMock
                {...churn}
                tabs={[
                  { value: "runs", label: "Execuções" },
                  { value: "tools", label: "Ferramentas" },
                  { value: "context", label: "Contexto" },
                  { value: "settings", label: "Definições" },
                ]}
                labels={{ sections: "Secções do agente" }}
                sectionTitle="Contexto do agente"
                sectionDescription="Objetivos, ficheiros e regras que o agente usa em cada execução."
                searchPlaceholder="Pesquisar contexto..."
                filterLabel="Todos"
                composerPlaceholder="Adiciona contexto, ex.: “Não podemos oferecer descontos”"
                submitLabel="Adicionar contexto"
                newLabel="Novo agente"
                updated="há 3 min"
              />
            ),
          }
        : a,
    ),
  },
};
