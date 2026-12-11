import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Briefcase, Building2, CalendarDays, CircleDollarSign, Contact, Home, Link2, Hash, LayoutDashboard, Handshake, Repeat, Rocket, Tag, User } from "lucide-react";
import { HubSpotIcon, NotionIcon, FigmaIcon, LinearIcon, StripeIcon, VercelIcon } from "@/components/autonomy-dial/brandIcons";
import { AirtableIcon, ClickUpIcon, ShopifyIcon, WebflowIcon } from "@/illustrations/_parts";
import { defaultFooter } from "../_shared/product-app";
import { CrmScreen, type CrmRow } from "./CrmScreen";

const row = (id: string, company: string, logo: CrmRow["logo"], logoBg: string | undefined, category: string, owner: string, value: string, stage: string, last: string): CrmRow => ({
  id, company, logo, logoBg, category, domain: `${id}.${id === "notion" ? "so" : id === "linear" ? "app" : "com"}`, owner, value, stage, last,
});

const meta = {
  title: "Screens/CRM",
  component: CrmScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    active: "Companies",
    footer: defaultFooter("Acme"),
    nav: [
      { items: [{ label: "Home", icon: Home }, { label: "Companies", icon: Building2, count: 284 }, { label: "Contacts", icon: Contact }, { label: "Deals", icon: CircleDollarSign }, { label: "Reports", icon: LayoutDashboard }] },
      { label: "Pipelines", items: [{ label: "New business", icon: Rocket }, { label: "Renewals", icon: Repeat }, { label: "Partnerships", icon: Handshake }] },
    ],
    crumbs: { parent: "Sales", title: "Head of Sales" },
    activeView: "crm",
    views: [
      { id: "crm", label: "Company CRM", bg: "#f2542d", icon: <HubSpotIcon /> },
      { id: "deals", label: "Deals", bg: "#6c5ce7", icon: <Briefcase className="size-3" /> },
      { id: "contacts", label: "Contacts", bg: "#1fa5ea", icon: <User className="size-3" /> },
      { id: "renewals", label: "Renewals", bg: "#fff", icon: <NotionIcon /> },
    ],
    columns: [
      { id: "company", label: "Company", icon: <Building2 />, width: 247 },
      { id: "category", label: "Category", icon: <Tag />, width: 167 },
      { id: "domain", label: "Domain", icon: <Link2 />, width: 168 },
      { id: "owner", label: "Owner", icon: <User />, width: 145 },
      { id: "value", label: "Value", icon: <CircleDollarSign />, width: 144 },
      { id: "stage", label: "Stage", icon: <Hash />, width: 144 },
      { id: "last", label: "Last contact", icon: <CalendarDays /> },
    ],
    tones: {
      Productivity: "neutral", Planning: "blue", Design: "pink", Payments: "purple", "E-commerce": "orange", "Developer Tools": "neutral", CRM: "blue",
      Negotiation: "yellow", Proposal: "purple", Won: "green", Qualified: "blue", New: "neutral", Lost: "red",
    },
    rows: [
      row("notion", "Notion", <NotionIcon />, undefined, "Productivity", "Mara Klein", "48,000", "Negotiation", "Today"),
      row("linear", "Linear", <LinearIcon />, "#5e6ad2", "Planning", "Jonas Weber", "12,500", "Proposal", "Yesterday"),
      row("figma", "Figma", <FigmaIcon />, "#f24e1e", "Design", "Mara Klein", "86,000", "Won", "Mar 6"),
      row("stripe", "Stripe", <StripeIcon />, "#635bff", "Payments", "Lea Braun", "124,000", "Qualified", "Mar 5"),
      row("shopify", "Shopify", <ShopifyIcon />, "#fff", "E-commerce", "Jonas Weber", "9,800", "New", "Mar 4"),
      row("vercel", "Vercel", <VercelIcon />, "#fff", "Developer Tools", "Lea Braun", "62,000", "Proposal", "Mar 3"),
      row("airtable", "Airtable", <AirtableIcon />, "#fff", "Productivity", "Mara Klein", "37,500", "Qualified", "Mar 1"),
      row("hubspot", "HubSpot", <HubSpotIcon />, "#fff", "CRM", "Tom Fischer", "21,000", "New", "Feb 27"),
      row("clickup", "ClickUp", <ClickUpIcon />, "#7b68ee", "Planning", "Tom Fischer", "6,400", "Lost", "Feb 25"),
      row("webflow", "Webflow", <WebflowIcon />, "#fff", "Design", "Lea Braun", "18,900", "Negotiation", "Feb 24"),
    ],
    labels: { addRow: "Add row", hint: "Double-click a cell to edit" },
  },
  argTypes: { nav: { control: false }, views: { control: false }, columns: { control: false }, rows: { control: false }, tones: { control: false }, footer: { control: false } },
} satisfies Meta<typeof CrmScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/crm-dark.mp4`). */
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
      navLabels: { Home: "Início", Companies: "Empresas", Contacts: "Contactos", Deals: "Negócios", Reports: "Relatórios", "New business": "Novos negócios", Renewals: "Renovações", Partnerships: "Parcerias" },
      sectionLabels: { g1: "Pipelines" },
    },
    labels: {
      addRow: "Adicionar linha",
      hint: "Duplo clique numa célula para editar",
      favourite: "Favorito",
      refresh: "Atualizar",
      layout: "Disposição",
      views: "Vistas",
      table: "Empresas",
      selectAll: "Selecionar tudo",
      selectRow: (company) => `Selecionar ${company}`,
    },
    onViewChange: fn(),
    onSelectedIdsChange: fn(),
    onTitleClick: fn(),
    onFavourite: fn(),
    onRefresh: fn(),
    onLayout: fn(),
    onDomainClick: fn(),
    addRowAction: { onClick: fn() },
  },
};

/** Selection and saved view owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [ids, setIds] = useState<string[]>(["notion", "figma"]);
    const [view, setView] = useState("deals");
    return <CrmScreen {...args} selectedIds={ids} onSelectedIdsChange={setIds} selectedView={view} onViewChange={(id) => setView(id)} />;
  },
};
