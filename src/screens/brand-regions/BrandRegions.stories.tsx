import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Globe, LayoutGrid, MessageCircle, Target, Zap } from "lucide-react";
import { defaultFooter } from "../_shared/product-app";
import { BrandRegionsScreen } from "./BrandRegionsScreen";

const rows: [string, string, string][] = [
  ["Mexico", "64.1%", "+11.0%"], ["United States", "52.1%", "+14.5%"], ["Argentina", "35.5%", "+15.1%"], ["China", "19.5%", "+10.0%"],
  ["India", "18.3%", "+10.1%"], ["Spain", "17.2%", "+10.3%"], ["Germany", "15.5%", "+11.4%"], ["Sri Lanka", "12.1%", "+10.0%"],
  ["Thailand", "12.1%", "+12.0%"], ["Brazil", "11.8%", "+10.2%"], ["Switzerland", "11.7%", "+11.4%"], ["United Kingdom", "11.5%", "+10.9%"],
  ["France", "9.8%", "+6.1%"], ["Japan", "8.6%", "+4.4%"], ["Canada", "8.1%", "+3.9%"],
];

const bright = "#3d68b7";
const dim = "#283859";
const mid = "#2f4672";

const meta = {
  title: "Screens/Brand Regions",
  component: BrandRegionsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Northwind",
    active: "Answer Engine Insights",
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
    title: "Brand",
    tabs: ["Visibility", "Sentiment", "Topics", "Platforms", "Regions", "Shopping", "Citations"],
    activeTab: "Regions",
    answers: "5.6k answers",
    ranges: ["7d", "15d", "30d", "Custom"],
    range: "7d",
    filters: ["Tags", "Topics", "Platforms"],
    chartConfig: "Chart config",
    metrics: [
      { id: "visibility", label: "Visibility", column: "Visibility" },
      { id: "sov", label: "Share of Voice", column: "Share of Voice" },
      { id: "sentiment", label: "Sentiment", column: "Sentiment" },
    ],
    metric: "visibility",
    regionHeader: "Region",
    rows: rows.map(([name, v, d]) => ({ id: name, name, values: { visibility: [v, d] } })),
    legend: { low: "Low", high: "64.1%" },
    tints: [
      { id: "canada", color: dim, points: "262,150 345,150 352,178 330,190 300,192 270,175" },
      { id: "usmx", color: bright, points: "268,190 345,184 352,200 330,220 318,236 300,250 288,236 280,215 268,205" },
      { id: "brazil", color: dim, points: "330,250 375,255 392,280 372,312 340,300" },
      { id: "argentina", color: dim, points: "338,308 362,314 356,350 345,378 336,360" },
      { id: "europe", color: mid, points: "452,176 476,170 484,190 468,200 454,196" },
      { id: "china", color: mid, points: "534,196 586,192 594,214 568,230 544,222" },
      { id: "india", color: mid, points: "548,222 580,222 570,254 556,252" },
      { id: "sea", color: mid, points: "585,225 610,235 604,262 590,252" },
      { id: "australia", color: dim, points: "606,298 668,298 668,340 636,346 612,330" },
    ],
  },
  argTypes: { nav: { control: false }, rows: { control: false }, tints: { control: false }, footer: { control: false } },
} satisfies Meta<typeof BrandRegionsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/brand-regions-dark.mp4`); map regions are approximated polygons. */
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
      navLabels: { Overview: "Visão geral", "Answer Engine Insights": "Análises de motores de resposta", "My Website": "O meu site", Conversations: "Conversas", Actions: "Ações" },
    },
    labels: { more: "Mais", range: "Período", metric: "Métrica", map: "Mapa-múndi colorido por visibilidade" },
    answers: "5,6 mil respostas",
    onAnswers: fn(),
    onMore: fn(),
    onTabChange: fn(),
    onRangeChange: fn(),
    onMetricChange: fn(),
    onFilterClick: fn(),
    onChartConfig: fn(),
  },
};

/** Tab, range and metric owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [tab, setTab] = useState("Regions");
    const [range, setRange] = useState("30d");
    const [metric, setMetric] = useState("visibility");
    return <BrandRegionsScreen {...args} selectedTab={tab} onTabChange={setTab} selectedRange={range} onRangeChange={setRange} selectedMetric={metric} onMetricChange={setMetric} />;
  },
};
