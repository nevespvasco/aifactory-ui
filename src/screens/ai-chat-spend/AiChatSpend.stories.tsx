import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ClaudeIcon, GeminiIcon, OpenAIIcon } from "@/components/autonomy-dial/brandIcons";
import { railNav, railShell } from "../_shared/chat-screens";
import { AiChatSpend } from "./AiChatSpend";

export const chatComposer = (placeholder: string) => ({
  placeholder,
  approvalLabel: "Request approval",
  modes: [
    { value: "auto", label: "Auto" },
    { value: "fast", label: "Fast" },
  ],
  defaultMode: "auto",
  onAttach: fn(),
  onVoice: fn(),
});

const meta = {
  title: "Screens/AI Chat Spend",
  component: AiChatSpend,
  tags: ["autodocs"],
  excludeStories: ["chatComposer"],
  parameters: { stage: "screen" },
  args: {
    shell: railShell("A", railNav({ newChat: "New chat", folders: "Folders", integrations: "Integrations", projects: ["Q3 Campaign", "Brand assets", "Hiring", "Research"] })),
    composer: chatComposer("Ask about spend, models or teams..."),
    userQuestion: "Where does our AI spend go?",
    answer: "You spent $48.2K on AI this month – 22% more than in October. Opus 5.5 is more than half of it, mostly long agent runs; GPT-6 and Gemini are small and steady.",
    tiles: [
      { label: "Spend this month", value: "$48.2K", delta: "+22.0% vs. October", tone: "bad" },
      { label: "Per active user", value: "$3.10", delta: "+4.2% vs. October", tone: "bad" },
      { label: "Runs", value: "18.4K", delta: "+31.5% vs. October" },
    ],
    chart: {
      period: "November",
      total: "$48,200",
      growth: "+22% since October",
      yTicks: [40, 20, 0],
      hint: "Click a bar to ask about it",
      // estimated from recording: segment heights (only the totals are printed).
      bars: [
        { label: "Anthropic", icon: <ClaudeIcon />, total: "$37k", amount: 37.3, segments: [25.6, 9.7, 1.3], colors: ["#d97757", "#7a493b", "#4d342d"] },
        { label: "OpenAI", icon: <OpenAIIcon />, total: "$7k", amount: 7, segments: [5.6, 1], colors: ["#13b3a0", "#18675f"] },
        { label: "Google", icon: <GeminiIcon />, total: "$3.9k", amount: 3.9, segments: [2.7, 0.8], colors: ["#0190fe", "#0e568e"] },
      ],
    },
    from: "From",
    sources: ["Usage API", "Billing"],
    followUps: ["Where can we save?", "Show the trend", "Which team spends most?"],
    followUpQuestion: "Where can we save?",
    reading: "Reading your usage…",
    planAnswer: {
      lead: "Three changes would cut about a quarter of it without slowing anything down.",
      rest: "Move the levers to see what each one saves – the forecast follows.",
    },
    planTiles: {
      now: { label: "Now", value: "$48.2K", delta: "a month" },
      plan: { label: "With the plan", value: "$35.1K", delta: "a month" },
      save: { label: "You save", value: "$13.1K", delta: "−27% a month" },
    },
    levers: [
      { id: "haiku", title: "Route routine work to Haiku", hint: "Summaries, tagging and checks don't need Opus", saving: 6.1, value: 40 },
      { id: "cache", title: "Cache shared prompts", hint: "System prompts and tool docs go out with every run", saving: 3.2, value: 30 },
      { id: "batch", title: "Run overnight evals as a batch", hint: "Half the price when results can wait until morning", saving: 3.7, toggle: true },
    ],
    forecast: {
      title: "Monthly AI spend · today's path against the plan",
      series: ["Today's path", "With the plan"],
      xLabels: ["Dec", "Mar", "May"],
      yTicks: [80, 40, 0],
      // estimated from recording: monthly points read off the chart; they add up to the printed $357K / $260K.
      today: [52, 55, 58, 60, 64, 68],
      plan: [35.1, 38, 41, 44, 48, 53.9],
      summary: <>Over 6 months: <b className="font-medium text-fg">$260K</b> instead of $357K</>,
      cta: "Turn into rules",
    },
    planSources: ["Usage API"],
    planFollowUps: ["Show the trend", "Which team spends most?"],
    autoPlay: true,
    onAsk: fn(),
    onTurnIntoRules: fn(),
    onLeverChange: fn(),
    onMessageAction: fn(),
  },
  argTypes: { shell: { control: false }, chart: { control: false }, levers: { control: false }, forecast: { control: false } },
} satisfies Meta<typeof AiChatSpend>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/ai-chat-spend-dark.mp4`): spend answer, then the savings plan. */
export const Overview: Story = {};
/** Whole thread, no timeline. */
export const SavingsPlan: Story = { args: { autoPlay: false, time: 8 } };
/** First answer only. */
export const FirstAnswer: Story = { args: { autoPlay: false, time: 1 } };

/** The rail wired to the app, the composer sending a message, message actions, and Portuguese text with euro amounts. */
export const WiredShell: Story = {
  args: {
    autoPlay: false,
    time: 8,
    shell: railShell("A", railNav({ newChat: "Nova conversa", folders: "Pastas", integrations: "Integrações", projects: ["Q3 Campaign", "Brand assets", "Hiring", "Research"] }), {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar",
    }),
    composer: { ...chatComposer("Pergunte sobre gastos, modelos ou equipas..."), onSubmit: fn(), onValueChange: fn(), onModeChange: fn(), labels: { sendMessage: "Enviar mensagem" } },
    locale: "pt-PT",
    currency: "EUR",
    planAmounts: { now: 48.2, save: 13.1 },
    onSourceSelect: fn(),
    labels: { sourcesBar: { copy: "Copiar", download: "Transferir", goodAnswer: "Boa resposta", regenerate: "Gerar de novo" } },
  },
};
/** Lever sliders and the switch owned by the app. */
export const Controlled: Story = {
  args: { autoPlay: false, time: 8 },
  render: function ControlledRender(args) {
    const [leverValues, setLeverValues] = useState<Record<string, number>>({ haiku: 70, cache: 30 });
    const [leverToggles, setLeverToggles] = useState<Record<string, boolean>>({ batch: false });
    return (
      <AiChatSpend
        {...args}
        leverValues={leverValues}
        onLeverValuesChange={setLeverValues}
        leverToggles={leverToggles}
        onLeverTogglesChange={setLeverToggles}
      />
    );
  },
};
