import type { Meta, StoryObj } from "@storybook/react-vite";
import { ModelOrbit } from "./ModelOrbit";
import { ClaudeIcon, DeepSeekIcon, GeminiIcon, MetaIcon, MistralIcon, OpenAIIcon, PerplexityIcon, QwenIcon } from "../_parts";

const models = [
  { label: "ChatGPT", icon: <OpenAIIcon style={{ color: "#fff" }} /> },
  { label: "Claude", icon: <ClaudeIcon /> },
  { label: "Gemini", icon: <GeminiIcon /> },
  { label: "Mistral", icon: <MistralIcon /> },
  { label: "Llama", icon: <MetaIcon /> },
  { label: "DeepSeek", icon: <DeepSeekIcon /> },
  { label: "Qwen", icon: <QwenIcon /> },
  { label: "Perplexity", icon: <PerplexityIcon /> },
];

const meta = {
  title: "Illustrations/Model Orbit",
  component: ModelOrbit,
  tags: ["autodocs"],
  args: { models, accent: "#4a78ff", still: false },
  argTypes: { accent: { control: "color" }, still: { control: "boolean" } },
} satisfies Meta<typeof ModelOrbit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Still: Story = { args: { still: true } };
export const FewerModels: Story = { args: { models: models.slice(0, 5) } };
