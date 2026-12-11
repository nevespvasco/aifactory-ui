import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Globe, LayoutGrid, MessageCircle, Target, Zap } from "lucide-react";
import { defaultFooter } from "../_shared/product-app";
import { PromptExplorerScreen, type KeywordRow } from "./PromptExplorerScreen";

const up = (id: string, keyword: string, change: string, volume: string, trend?: number[]): KeywordRow => ({ id, keyword, change, direction: "up", volume, trend });
const down = (id: string, keyword: string, change: string, volume: string): KeywordRow => ({ id, keyword, change, direction: "down", volume });

const meta = {
  title: "Screens/Prompt Explorer",
  component: PromptExplorerScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Northwind",
    active: "Conversations",
    footer: defaultFooter("Northwind"),
    nav: [
      {
        items: [
          { label: "Overview", icon: LayoutGrid },
          { label: "Answer Engine Insights", icon: Zap },
          { label: "My Website", icon: Globe },
          { label: "Conversations", icon: MessageCircle },
          { label: "Actions", icon: Target },
        ],
      },
    ],
    title: "Explore what people are prompting ChatGPT",
    placeholder: "Type a prompt or keyword...",
    bulkLabel: "Bulk analysis",
    analyse: "Analyse",
    popular: {
      title: "Popular Keywords",
      rows: [
        up("p1", "Northwind ai", "2.1k", "205k"),
        up("p2", "northwind vs semrush", "2.1k", "195k"),
        up("p3", "northwind ai visibility", "2.1k", "147k"),
        down("p4", "geo", "2.1k", "133k"),
        up("p5", "aeo", "2.1k", "131k"),
        down("p6", "seo vs aeo", "2.1k", "108k"),
        up("p7", "boost ai visibility", "2.1k", "114k"),
      ],
    },
    trending: {
      title: "Trending Keywords",
      rows: [
        up("t1", "generative ai tools", "2.1k", "135k", [3, 4, 2, 4.5, 3.5, 5, 4]),
        up("t2", "aeo", "1.4k", "120k", [3.5, 2.5, 4, 3, 4.2, 3, 4.4]),
        up("t3", "generative ai", "1.8k", "97k", [3, 4, 3, 4.6, 3.8, 5, 4.5]),
        up("t4", "boost ai visibility", "3.4k", "72k", [2, 2.4, 2.2, 3.2, 3, 4, 4.4]),
        up("t5", "google ai overviews", "2.9k", "70k", [2, 2.6, 2.4, 3, 3.4, 3.8, 4.6]),
        up("t6", "ai content optimization", "6.4k", "64k", [1.5, 2.2, 2.4, 3, 3.2, 4, 4.4]),
        up("t7", "seo", "7.1k", "42k", [1.4, 1.8, 2.4, 2.8, 3.4, 4, 4.6]),
      ],
    },
    onPromptChange: fn(),
    onBulkChange: fn(),
    onViewChange: fn(),
    onWebSearch: fn(),
    onAttachLink: fn(),
  },
  argTypes: { nav: { control: false }, popular: { control: false }, trending: { control: false }, footer: { control: false }, onAnalyse: { action: "analyse" } },
} satisfies Meta<typeof PromptExplorerScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/prompt-explorer-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Resumo", "Answer Engine Insights": "Análise de respostas", "My Website": "O meu site", Conversations: "Conversas", Actions: "Ações" },
    },
    labels: { search: "Pesquisar", attachLink: "Anexar ligação", view: "Vista", chartView: "Vista de gráfico", tableView: "Vista de tabela", up: "Subiu", down: "Desceu" },
  },
};

/** The app owns the prompt text, the bulk switch and the trending view. */
export const Controlled: Story = {
  render: (args) => {
    const [prompt, setPrompt] = useState("best ai visibility tools");
    const [bulk, setBulk] = useState(true);
    const [view, setView] = useState<"chart" | "table">("table");
    return <PromptExplorerScreen {...args} prompt={prompt} onPromptChange={setPrompt} bulk={bulk} onBulkChange={setBulk} view={view} onViewChange={setView} />;
  },
};
