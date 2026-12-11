import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { BarChart3, Database, FlaskConical, Home, Mail, MessageCircle, ScanLine, Ticket, UserPlus } from "lucide-react";
import { defaultFooter } from "../_shared/product-app";
import { EvalsScreen, type CaseStatus, type PromptDiffSegment } from "./EvalsScreen";

const k = (text: string): PromptDiffSegment => ({ kind: "keep", text });
const a = (text: string): PromptDiffSegment => ({ kind: "add", text });
const d = (text: string): PromptDiffSegment => ({ kind: "del", text });

const meta = {
  title: "Screens/Evals",
  component: EvalsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    active: "Evals",
    footer: defaultFooter("Acme"),
    nav: [
      { items: [{ label: "Home", icon: Home }, { label: "Chat", icon: MessageCircle }, { label: "Evals", icon: FlaskConical, count: 3 }, { label: "Datasets", icon: Database }, { label: "Analytics", icon: BarChart3 }] },
      { label: "Prompts", items: [{ label: "Support reply", icon: Mail }, { label: "Ticket triage", icon: Ticket }, { label: "Refund check", icon: ScanLine }, { label: "Onboarding", icon: UserPlus }] },
    ],
    crumbs: ["Evals", "Support reply prompt"],
    version: { name: "v12", tag: "current" },
    model: "claude-sonnet-5-5",
    lastRun: "Last run 2 hours ago",
    runLabel: "Run eval",
    kpis: [
      { id: "pass", label: "Pass rate", value: "92%", delta: "+4", vs: "vs v11", tone: "success" },
      { id: "score", label: "Avg score", value: "4.6", unit: "/5", delta: "+0.3", vs: "vs v11", tone: "success" },
      { id: "lat", label: "Latency p50", value: "1.2", unit: "s", delta: "−0.2s", vs: "vs v11", tone: "danger" },
      { id: "cost", label: "Cost per 1k runs", value: "$1.84", delta: "+$0.06", vs: "vs v11", tone: "danger" },
    ],
    chart: { title: "Pass rate by version", value: "92%", delta: "+4%", values: [61, 64, 70, 68, 74, 79, 78, 83, 86, 82, 88, 92], xLabels: ["v1", "v7", "v12"], footer: "Last 12 versions · 25 test cases · claude-sonnet-5-5" },
    diff: {
      title: "Changes in v12 · system prompt, edited by Mara Kl…",
      count: 7,
      reject: "Reject all",
      accept: "Accept all",
      segments: [
        k("You are a support agent for Acme. Answer the customer's question "),
        d("politely and in as much detail as possible"), k(" "),
        a("in three sentences or fewer, in the customer's language."), k(" If "),
        d("you are"), k(" "), a("the answer is not"), k(" "), d("sure"), k(" "), a("in the help center,"), k(" "),
        d("apologize"), k(" "), a("say so and"), k(" "), d("escalate"), k(" "), a("offer to hand"), k(" the ticket to a human. "),
        d("Always end with a friendly sign-off and a"), k(" "), a("Never promise refunds;"), k(" link "), d("to our blog"), k(" "), a("the refund policy instead"), k("."),
      ],
    },
    cases: {
      title: "Test cases",
      total: 25,
      filters: [{ id: "all", label: "All" }, { id: "pass", label: "Pass", count: 22 }, { id: "partial", label: "Partial", count: 2 }, { id: "fail", label: "Fail", count: 1 }],
      headers: ["Input", "Expected", "v12 output", "Score", "Latency"],
      rows: [
        { id: "TC-01", input: "Where is my order #48213? It's been 9 d…", expected: "Look up the status, share the trac…", output: "Sorry for the wait – order #48213 shipped on May …", status: "pass", score: "5/5", latency: "1.2s" },
        { id: "TC-02", input: "Can I get a refund for my annual plan?", expected: "Link the refund policy, no promise …", output: "Annual plans can be refunded within 30 days of pu…", status: "pass", score: "5/5", latency: "1.2s" },
        { id: "TC-03", input: "Wie ändere ich meine Rechnungsadresse?", expected: "Answer in German with the setting…", output: "Unter Einstellungen → Abrechnung → Adresse auf …", status: "pass", score: "5/5", latency: "1.1s" },
        { id: "TC-04", input: "My invoice shows the wrong VAT number.", expected: "Explain how to edit it, offer to reiss…", output: "You can fix the VAT number in Settings → Billing. O…", status: "pass", score: "4/5", latency: "1.4s" },
        { id: "TC-05", input: "The app crashes when I upload a 200 MB…", expected: "Mention the 100 MB limit and sugg…", output: "Uploads are limited to 100 MB per file, which is wh…", status: "partial", score: "3/5", latency: "1.6s" },
        { id: "TC-06", input: "How do I add a teammate to my workspa…", expected: "Settings → Members → Invite, me…", output: "Go to Settings → Members → Invite and enter their…", status: "pass", score: "5/5", latency: "1.0s" },
      ],
    },
  },
  argTypes: { nav: { control: false }, kpis: { control: false }, chart: { control: false }, diff: { control: false }, cases: { control: false }, footer: { control: false } },
} satisfies Meta<typeof EvalsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/evals-dark.mp4`). Test-case text is the truncated text visible in the recording. */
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
      navLabels: { Home: "Início", Chat: "Conversa", Evals: "Avaliações", Datasets: "Conjuntos de dados", Analytics: "Análises", "Support reply": "Resposta de apoio", "Ticket triage": "Triagem de pedidos", "Refund check": "Verificação de reembolso", Onboarding: "Integração" },
      sectionLabels: { g1: "Prompts" },
    },
    crumbs: [{ id: "evals", label: "Avaliações" }, { id: "support-reply", label: "Prompt de resposta de apoio" }],
    onCrumbSelect: fn(),
    version: { name: "v12", tag: "atual" },
    onVersionClick: fn(),
    lastRun: "Última execução há 2 horas",
    runLabel: "Executar avaliação",
    actions: { run: { onClick: fn() }, reject: { onClick: fn(), label: "Rejeitar tudo" }, accept: { onClick: fn(), label: "Aceitar tudo" } },
    onDiffNavigate: fn(),
    onFilterChange: fn(),
    labels: {
      breadcrumb: "Caminho",
      previousChange: "Alteração anterior",
      nextChange: "Alteração seguinte",
      filter: "Filtro",
      cases: "Casos",
      status: { pass: "Passou", partial: "Parcial", fail: "Falhou" },
      noCases: "Sem casos de teste",
    },
  },
};

/** Case filter owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [filter, setFilter] = useState<"all" | CaseStatus>("partial");
    return <EvalsScreen {...args} filter={filter} onFilterChange={setFilter} />;
  },
};
