import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ChartColumn, FileText, Folder, MessageSquareText } from "lucide-react";
import { ExcelIcon, PdfIcon, StripeIcon } from "@/components/autonomy-dial/brandIcons";
import { ClientContext, ContextChip, ContextTarget, type ClientMetric, type ContextEntry } from "./ClientContext";

const metrics: ClientMetric[] = [
  { id: "mrr", label: "MRR", value: "€48.2k", trend: [3, 4, 3.4, 5, 5.6, 5.2, 6.4, 7, 7.8, 9] },
  { id: "cash", label: "Cash", value: "€612k", trend: [9, 8.8, 8, 7, 7.4, 6.2, 5.6, 4.4, 4.2, 3] },
  { id: "margin", label: "Gross margin", value: "64.1%", trend: [3, 5, 4, 6, 5.4, 7, 6.6, 8.4, 8, 9] },
  { id: "burn", label: "Net burn", value: "€36.0k", trend: [9, 8.6, 8, 7.4, 6.8, 6.9, 5.4, 4.8, 4.4, 3] },
];

const entries: ContextEntry[] = [
  {
    id: "1", icon: <MessageSquareText />, person: "Lena Hart", text: "added context", time: "today",
    body: (
      <>
        CFO wants every figure in the <ContextChip icon={<FileText />}>Monthly P&L</ContextChip> in EUR, also for the Danish entity – no converted totals.
      </>
    ),
  },
  {
    id: "2", icon: <ChartColumn />, person: "Jonas Weber", time: "1d ago",
    text: (<>generated <ContextTarget>Monthly P&L</ContextTarget></>),
  },
  {
    id: "3", icon: <Folder />, person: "Jonas Weber", time: "2d ago",
    text: (
      <>
        added <ContextTarget icon={<PdfIcon />}>budget-2027.pdf</ContextTarget> and{" "}
        <ContextTarget icon={<ExcelIcon />}>fleet-costs-Q3.xlsx</ContextTarget>
      </>
    ),
  },
  {
    id: "4", icon: <MessageSquareText />, person: "Lena Hart", text: "added context", time: "4d ago",
    body: (
      <>
        Renewal talks start in November. They’ll ask for a lower rate if the Nordics pilot slips – keep the{" "}
        <ContextChip icon={<FileText />}>Cash runway</ContextChip> current.
      </>
    ),
  },
  {
    id: "5", time: "1w ago",
    tile: <span className="flex size-[33px] shrink-0 items-center justify-center text-[33px] [&>svg]:size-full"><StripeIcon /></span>,
    text: (<>Connected <span className="font-medium text-fg">Stripe</span></>),
  },
];

const meta = {
  title: "Blocks/Client Context",
  component: ClientContext,
  tags: ["autodocs"],
  args: {
    name: "Northwind Logistics",
    details: "Northwind Logistics GmbH · EUR · Fiscal year ends Dec 31",
    syncLabel: "Synced 3m ago",
    switchLabel: "Switch client",
    metrics,
    tabs: [
      { value: "context", label: "Context" },
      { value: "reports", label: "Reports" },
      { value: "financials", label: "Financials" },
      { value: "settings", label: "Settings" },
    ],
    placeholder: "Add a goal, request or decision – type @ to mention a report",
    submitLabel: "Add context",
    author: "Lena Hart",
    entries,
    onAdd: fn(),
    onSwitchClient: fn(),
    onTabChange: fn(),
    onSearchChange: fn(),
    onDraftChange: fn(),
    onFilter: fn(),
    onAttach: fn(),
  },
  argTypes: { metrics: { control: false }, entries: { control: false }, tabs: { control: false } },
} satisfies Meta<typeof ClientContext>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/client-context-dark.mp4`). People are initials avatars (no photos). */
export const Overview: Story = {};

/** Only the stripe-connected system entry remains. */
export const Quiet: Story = { args: { entries: entries.slice(-1) } };

/** The app owns the tab, the search text and the composer text. */
export const Controlled: Story = {
  render: (args) => {
    const [tab, setTab] = useState("reports");
    const [search, setSearch] = useState("");
    const [draft, setDraft] = useState("Keep the Cash runway current");
    return (
      <ClientContext
        {...args}
        tab={tab}
        onTabChange={setTab}
        search={search}
        onSearchChange={setSearch}
        draft={draft}
        onDraftChange={setDraft}
        onAdd={(text) => {
          args.onAdd?.(text);
          setDraft("");
        }}
      />
    );
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    details: "Northwind Logistics GmbH · EUR · Ano fiscal termina a 31 dez",
    syncLabel: "Sincronizado há 3 min",
    switchLabel: "Trocar de cliente",
    tabs: [
      { value: "context", label: "Contexto" },
      { value: "reports", label: "Relatórios" },
      { value: "financials", label: "Finanças" },
      { value: "settings", label: "Definições" },
    ],
    placeholder: "Adiciona um objetivo, pedido ou decisão – escreve @ para mencionar um relatório",
    submitLabel: "Adicionar contexto",
    searchPlaceholder: "Pesquisar",
    filterLabel: "Todos",
    labels: { sections: "Secções do cliente", attach: "Anexar um ficheiro", enter: "Intro" },
  },
};
