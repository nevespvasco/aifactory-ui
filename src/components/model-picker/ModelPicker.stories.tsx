import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Globe, Lightbulb, Sparkle } from "lucide-react";
import { ModelPicker } from "./ModelPicker";

const meta = {
  title: "AI/Model Picker",
  component: ModelPicker,
  tags: ["autodocs"],
  args: {
    placeholder: "Ask anything…",
    metrics: [
      { id: "speed", label: "Speed" },
      { id: "quality", label: "Quality" },
      { id: "cost", label: "Cost" },
    ],
    models: [
      { id: "opus", name: "Opus 5.5", description: "Hardest problems", badge: "O", scores: { speed: 2, quality: 5, cost: 5 }, latency: 2.1, price: 25, optionLatency: { thinking: 5.3 } },
      { id: "sonnet", name: "Sonnet 5.5", description: "Everyday work", badge: "S", scores: { speed: 4, quality: 4, cost: 3 }, latency: 0.9, price: 15, optionLatency: { thinking: 2.3 } },
      { id: "haiku", name: "Haiku 5.5", description: "Quick and light", badge: "H", scores: { speed: 5, quality: 3, cost: 1 }, latency: 0.4, price: 4 },
      { id: "auto", name: "Auto", description: "Picks per message", badge: <Sparkle /> },
    ],
    defaultValue: "sonnet",
    options: [
      {
        id: "thinking",
        label: "Extended thinking",
        icon: <Lightbulb />,
        choicesLabel: "Effort",
        choices: [
          { id: "low", label: "Low" },
          { id: "medium", label: "Medium" },
          { id: "high", label: "High" },
        ],
        defaultChoice: "medium",
      },
      { id: "web", label: "Web search", icon: <Globe /> },
    ],
    onValueChange: fn(),
    onOptionChange: fn(),
    onSubmit: fn(),
    onOpenChange: fn(),
    onPromptChange: fn(),
    onCheckedChange: fn(),
  },
  argTypes: { models: { control: false }, options: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex min-h-[424px] flex-col self-center pt-[17px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ModelPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: the composer with the model menu open. */
export const Overview: Story = { args: { demo: true } };

/** The menu open from the first frame. */
export const Open: Story = { args: { defaultOpen: true } };

export const Closed: Story = {};

export const Disabled: Story = { args: { disabled: true } };

/** The app owns the selected model, the open state, the prompt and the toggles. */
export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState("haiku");
    const [open, setOpen] = useState(true);
    const [prompt, setPrompt] = useState("Summarize this thread");
    const [checked, setChecked] = useState<Record<string, boolean>>({ thinking: true, web: false });
    return (
      <ModelPicker
        {...args}
        value={value}
        onValueChange={setValue}
        open={open}
        onOpenChange={setOpen}
        prompt={prompt}
        onPromptChange={setPrompt}
        checked={checked}
        onCheckedChange={setChecked}
      />
    );
  },
};

/** Every UI text and number format replaced. */
export const Translated: Story = {
  args: {
    defaultOpen: true,
    placeholder: "Pergunte qualquer coisa…",
    modelLabel: "Modelo",
    variesLabel: "Varia",
    locale: "pt-PT",
    formatPrice: (n, locale) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n),
    formatLatency: (n, locale) => `${n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`,
    metrics: [
      { id: "speed", label: "Rapidez" },
      { id: "quality", label: "Qualidade" },
      { id: "cost", label: "Custo" },
    ],
    labels: {
      send: "Enviar",
      firstToken: "até ao primeiro token",
      perMillionTokens: "/ M tokens",
      meter: (metric, score) => `${metric} ${score} de 5`,
      dialog: "Definições do modelo",
      trigger: (model, opts) => [`Modelo: ${model}`, ...opts.map((o) => o.toLowerCase())].join(", "),
      option: (model, description, scores) =>
        scores.length ? `${model}, ${description}. ${scores.map((s) => `${s.metric} ${s.score}`).join(", ")} de 5` : `${model}, ${description}`,
      summary: (model, latency, price) => `${model}: cerca de ${latency} até ao primeiro token, ${price} por milhão de tokens`,
    },
  },
};
