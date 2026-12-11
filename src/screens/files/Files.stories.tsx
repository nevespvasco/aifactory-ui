import type { Meta, StoryObj } from "@storybook/react-vite";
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
