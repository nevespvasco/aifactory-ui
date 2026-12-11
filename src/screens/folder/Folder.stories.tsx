import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FolderClosed, FolderOpen, LayoutGrid, SquarePen } from "lucide-react";
import { defaultFooter } from "../_shared/product-app";
import { FolderScreen } from "./FolderScreen";

const meta = {
  title: "Screens/Folder",
  component: FolderScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    active: "Q3 Campaign",
    footer: defaultFooter("Acme"),
    nav: [
      { items: [{ label: "New chat", icon: SquarePen }, { label: "Folders", icon: FolderClosed }, { label: "Integrations", icon: LayoutGrid }] },
      { label: "Projects", items: ["Q3 Campaign", "Brand assets", "Hiring", "Research"].map((label) => ({ label, icon: FolderOpen })) },
    ],
    parent: "Files",
    title: "Q3 Campaign",
    share: "Share",
    upload: "Upload files",
    files: [
      { id: "1", name: "Campaign-Brief", kind: "doc", meta: "Document · 2 hours ago" },
      { id: "2", name: "Launch-Plan", kind: "pdf", meta: "PDF · Yesterday" },
      { id: "3", name: "Media-Budget", kind: "xls", meta: "Spreadsheet · Yesterday" },
      { id: "4", name: "Ad-Copy", kind: "doc", meta: "Document · 3 days ago" },
      { id: "5", name: "Results-Q2", kind: "xls", meta: "Spreadsheet · Last week" },
    ],
  },
  argTypes: { nav: { control: false }, files: { control: false }, footer: { control: false } },
} satisfies Meta<typeof FolderScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/folder-dark.mp4`). */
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
    labels: { breadcrumb: "Caminho", more: "Mais", empty: "Esta pasta está vazia" },
    parent: "Ficheiros",
    crumbs: [{ id: "files", label: "Ficheiros" }, { id: "q3", label: "Campanha T3" }],
    onCrumbSelect: fn(),
    title: "Campanha T3",
    share: "Partilhar",
    upload: "Carregar ficheiros",
    onBack: fn(),
    onMore: fn(),
    onOpenFile: fn(),
    actions: { share: { onClick: fn() }, upload: { onClick: fn() } },
  },
};

/** A folder with no files shows its empty state. */
export const Empty: Story = { args: { files: [] } };
