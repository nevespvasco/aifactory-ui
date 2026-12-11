import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { BarChart3, Home, Receipt, Users, Wallet, Store, ShoppingBag, Boxes, Repeat } from "lucide-react";
import { defaultFooter } from "../_shared/product-app";
import { AnalyticsScreen } from "./AnalyticsScreen";

const blue = "#4aa8ff";
const green = "#34b27b";
const red = "#ef5b4c";

const meta = {
  title: "Screens/Analytics",
  component: AnalyticsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    active: "Revenue",
    footer: defaultFooter("Acme"),
    crumbs: ["Analytics", "Revenue"],
    labels: { range: "Last 7 days", export: "Export", save: "Save as report" },
    nav: [
      { items: [{ label: "Home", icon: Home }, { label: "Revenue", icon: BarChart3 }, { label: "Invoices", icon: Receipt, count: 12 }, { label: "Payouts", icon: Wallet }, { label: "Customers", icon: Users }] },
      { label: "Channels", items: [{ label: "Online store", icon: Store }, { label: "Marketplace", icon: ShoppingBag }, { label: "Wholesale", icon: Boxes }, { label: "Subscriptions", icon: Repeat }] },
    ],
    kpis: [
      { id: "gross", label: "Gross revenue", value: "$96,412", delta: "12.5%", bars: [0.45, 0.5, 0.45, 0.65, 0.6, 0.85, 1] },
      { id: "cust", label: "Active customers", value: "2,847", delta: "8.2%", bars: [0.5, 0.55, 0.6, 0.75, 0.6, 0.8, 1] },
      { id: "conv", label: "Conversion", value: "3.24%", delta: "0.4%", bars: [0.5, 0.55, 0.5, 0.7, 0.9, 0.7, 0.95] },
      { id: "ref", label: "Refund rate", value: "1.8%", delta: "0.3%", down: true, bars: [1, 0.95, 0.9, 0.8, 0.75, 0.45, 0.4] },
    ],
    channels: {
      title: "Revenue by channel",
      value: "$96.4k",
      delta: "$7.9k",
      yMax: 6,
      yTicks: [{ value: 6, label: "$6k" }, { value: 3, label: "$3k" }, { value: 0, label: "$0" }],
      xLabels: ["Mar 3", "Mar 6", "Mar 9"],
      footer: "Top 4 channels",
      series: [
        { id: "a", color: blue, values: [4.2, 4.7, 3.9, 4.6, 5.4, 5.1, 5.9] },
        { id: "b", color: "#ec4899", values: [3.6, 3.3, 4.4, 4.8, 4.0, 4.5, 4.2] },
        { id: "c", color: "#a855f7", values: [1.8, 2.3, 2.0, 1.5, 2.4, 2.2, 2.7] },
        { id: "d", color: "#14b8a6", values: [1.2, 1.1, 1.7, 2.1, 1.6, 1.3, 1.5] },
      ],
    },
    breakdown: {
      title: "Revenue breakdown",
      rows: [
        { id: "gross", label: "Gross sales", value: "$104,210", spark: { values: [2, 3, 2.5, 4, 3.5, 5], color: green } },
        { id: "disc", label: "Discounts", value: "−$4,180", shaded: true, spark: { values: [3, 5, 2, 5, 3, 5, 2], color: red } },
        { id: "ref", label: "Refunds", value: "−$1,734", spark: { values: [5, 4, 5, 3, 4, 2, 3], color: red } },
        { id: "ship", label: "Shipping", value: "$2,940", shaded: true, spark: { values: [2, 3, 2.5, 3.5, 3, 4.5], color: green } },
        { id: "tax", label: "Taxes", value: "$8,316" },
        { id: "net", label: "Net revenue", value: "$96,412", shaded: true, spark: { values: [2, 2.5, 2, 3.5, 3, 4.5], color: green } },
      ],
    },
    products: {
      title: "Top products",
      rows: [
        { id: "a", label: "Annual plan", value: "$38,400", share: 1 },
        { id: "b", label: "Team seats", value: "$24,150", share: 0.63 },
        { id: "c", label: "Monthly plan", value: "$18,920", share: 0.49 },
        { id: "d", label: "Add-ons", value: "$9,640", share: 0.25 },
      ],
    },
    sessions: {
      title: "Sessions over time",
      value: "16.4k",
      delta: "2.3k",
      yMax: 3,
      yTicks: [{ value: 3, label: "3k" }, { value: 1.5, label: "1.5k" }, { value: 0, label: "0" }],
      xLabels: ["Mar 3", "Mar 6", "Mar 9"],
      footer: "This week vs. last week",
      series: [
        { id: "prev", color: "#d8dde6", values: [1.65, 1.73, 1.89, 1.79, 2.0, 1.94, 2.1] },
        { id: "cur", color: blue, values: [1.82, 2.14, 1.95, 2.47, 2.71, 2.38, 2.95] },
      ],
    },
    aov: {
      title: "Average order value",
      value: "$141",
      delta: "$17",
      yMax: 160,
      yTicks: [{ value: 160, label: "$160" }, { value: 80, label: "$80" }, { value: 0, label: "$0" }],
      xLabels: ["Mar 3", "Mar 6", "Mar 9"],
      footer: "This week vs. last week",
      series: [
        { id: "prev", color: "#d8dde6", values: [112, 114, 118, 117, 120, 119, 124] },
        { id: "cur", color: blue, values: [118, 124, 121, 132, 129, 137, 141] },
      ],
    },
  },
  argTypes: { nav: { control: false }, kpis: { control: false }, channels: { control: false }, breakdown: { control: false }, products: { control: false }, sessions: { control: false }, aov: { control: false }, footer: { control: false } },
} satisfies Meta<typeof AnalyticsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/analytics-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar and header wired to the app: navigation, search, user, crumbs, header buttons and Portuguese text. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Home: "Início", Revenue: "Receita", Invoices: "Faturas", Payouts: "Pagamentos", Customers: "Clientes", "Online store": "Loja online", Marketplace: "Mercado", Wholesale: "Grossista", Subscriptions: "Subscrições" },
      sectionLabels: { g1: "Canais" },
    },
    crumbs: [{ id: "analytics", label: "Análise" }, { id: "revenue", label: "Receita" }],
    onCrumbSelect: fn(),
    labels: { range: "Últimos 7 dias", export: "Exportar", save: "Guardar como relatório", breadcrumb: "Caminho" },
    actions: { range: { onClick: fn() }, export: { onClick: fn() }, save: { onClick: fn(), disabled: true } },
  },
};
