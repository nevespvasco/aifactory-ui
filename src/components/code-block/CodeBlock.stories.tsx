import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CodeBlock } from "./CodeBlock";

const agent = `import { defineAgent } from "@acme/agents";

export const reviewer = defineAgent({
  name: "Code reviewer",
  model: "claude-opus",
  tools: ["github", "linear"],
  // Ask before anything leaves the repo
  approval: { required: true, timeout: "2h" },
  maxSteps: 24,
});`;

const bash = `npm install @acme/agents
npx acme run reviewer --watch`;

const meta = {
  title: "Data/Code Block",
  component: CodeBlock,
  tags: ["autodocs"],
  args: { code: agent, language: "ts", title: "agents/reviewer.ts", showLineNumbers: true, highlightLines: [8, 9], copyable: true, onCopy: fn() },
  argTypes: { language: { control: "inline-radio", options: ["ts", "js", "json", "bash", "text"] } },
} satisfies Meta<typeof CodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/code-block-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="flex max-w-full flex-col gap-3">
      <CodeBlock {...args} />
      <CodeBlock code={bash} language="bash" title="Bash" onCopy={args.onCopy} />
    </div>
  ),
};

export const Plain: Story = { args: { showLineNumbers: false, highlightLines: [] } };
export const Bash: Story = { args: { code: bash, language: "bash", title: "Bash", showLineNumbers: false, highlightLines: [] } };
export const Scrollable: Story = { args: { maxHeight: 120 } };
export const NoHeader: Story = { args: { title: undefined, copyable: false } };
