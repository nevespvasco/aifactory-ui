import type { Meta, StoryObj } from "@storybook/react-vite";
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
