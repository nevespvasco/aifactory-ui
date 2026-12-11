import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FolderClosed, FolderOpen, LayoutGrid, Lock, SquarePen, Users } from "lucide-react";
import { defaultFooter } from "../_shared/product-app";
import { FilesScreen } from "./FilesScreen";

const shared = (n: string) => <><Users /> Shared · {n}</>;
const priv = (n: string) => <><Lock /> Private · {n}</>;
const file = (id: string, name: string, kind: "pdf" | "xls" | "doc", type: string, owner: string, shared: boolean) => ({
  id, name, kind,
  meta: <>{type} · {owner} · {shared ? <><Users /> Shared</> : <><Lock /> Private</>}</>,
});

const meta = {
  title: "Screens/Files",
  component: FilesScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    active: "Folders",
    footer: defaultFooter("Acme"),
    nav: [
      { items: [{ label: "New chat", icon: SquarePen }, { label: "Folders", icon: FolderClosed }, { label: "Integrations", icon: LayoutGrid }] },
      { label: "Projects", items: ["Q3 Campaign", "Brand assets", "Hiring", "Research"].map((label) => ({ label, icon: FolderOpen })) },
    ],
    title: "Files",
    description: <>See files you recently used in chats and manage files saved in folders. <a href="#learn">Learn more</a></>,
    folders: {
      label: "Folders", count: 4, filters: ["All", "Shared", "Private"], searchPlaceholder: "Search folders...", create: "Create folder",
      items: [
        { id: "brand", name: "Brand assets", meta: shared("3 files") },
        { id: "hiring", name: "Hiring", meta: priv("4 files") },
        { id: "q3", name: "Q3 Campaign", meta: shared("5 files") },
        { id: "research", name: "Research", meta: priv("2 files") },
      ],
    },
    templates: {
      label: "File templates", count: 4, filters: ["All", "Mine", "Shared with me"], type: "Type", searchPlaceholder: "Search templates...", add: "Add template",
      items: [
        file("bg", "Brand-Guidelines", "pdf", "PDF", "Jonas Weber", true),
        file("cb", "Campaign-Budget", "xls", "Spreadsheet", "Jonas Weber", true),
        file("db", "Design-Book", "doc", "Document", "Alex Morgan", false),
        file("wr", "Weekly-Report", "xls", "Spreadsheet", "Alex Morgan", false),
      ],
    },
  },
  argTypes: { nav: { control: false }, folders: { control: false }, templates: { control: false }, description: { control: false }, footer: { control: false } },
} satisfies Meta<typeof FilesScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/files-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar and every button wired to the app, with Portuguese text. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { "New chat": "Nova conversa", Folders: "Pastas", Integrations: "Integrações", "Q3 Campaign": "Campanha T3", "Brand assets": "Ativos da marca", Hiring: "Contratações", Research: "Pesquisa" },
      sectionLabels: { g1: "Projetos" },
    },
    labels: { sort: "Ordenar", gridView: "Vista em grelha", listView: "Vista em lista" },
    onFolderFilterChange: fn(),
    onTemplateFilterChange: fn(),
    onViewChange: fn(),
    onFolderQueryChange: fn(),
    onTemplateQueryChange: fn(),
    onSort: fn(),
    onOpenFolder: fn(),
    onOpenTemplate: fn(),
    actions: { createFolder: { onClick: fn() }, addTemplate: { onClick: fn() }, templateType: { onClick: fn() } },
  },
};

/** Filters, view mode and search owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [folderFilter, setFolderFilter] = useState("Shared");
    const [templateFilter, setTemplateFilter] = useState("Mine");
    const [view, setView] = useState<"grid" | "list">("list");
    const [folderQuery, setFolderQuery] = useState("");
    const [templateQuery, setTemplateQuery] = useState("");
    return (
      <FilesScreen
        {...args}
        folderFilter={folderFilter}
        onFolderFilterChange={setFolderFilter}
        templateFilter={templateFilter}
        onTemplateFilterChange={setTemplateFilter}
        view={view}
        onViewChange={setView}
        folderQuery={folderQuery}
        onFolderQueryChange={setFolderQuery}
        templateQuery={templateQuery}
        onTemplateQueryChange={setTemplateQuery}
      />
    );
  },
};
