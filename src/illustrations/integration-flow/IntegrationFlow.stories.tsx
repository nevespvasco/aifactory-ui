import { useState } from "react";
import { fn } from "storybook/test";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { IntegrationFlow } from "./IntegrationFlow";
import { ClickUpIcon, OktaIcon, PinwheelIcon, SlackIcon, SnowflakeIcon } from "../_parts";

const meta = {
  title: "Illustrations/Integration Flow",
  component: IntegrationFlow,
  tags: ["autodocs"],
  args: {
    items: [
      { name: "Okta", icon: <OktaIcon /> },
      { name: "Snowflake", icon: <SnowflakeIcon /> },
      { name: "Slack", icon: <SlackIcon /> },
      { name: "ClickUp", icon: <ClickUpIcon /> },
    ],
    itemTitle: "API Integration",
    sourceTitle: "Data Analysis",
    sourceSubtitle: "Centralized Data Processing",
    sourceIcon: <PinwheelIcon />,
    initialIndex: 2,
    autoPlay: true,
    interval: 4000,
  },
  argTypes: { interval: { control: { type: "range", min: 1000, max: 8000, step: 250 } } },
} satisfies Meta<typeof IntegrationFlow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Paused: Story = { args: { autoPlay: false, initialIndex: 1 } };
export const Controlled: Story = { args: { active: 3 } };

/** State owned by the app: `active` + `onActiveChange` (autoPlay is ignored while controlled). */
export const ControlledByApp: Story = {
  render: (args) => {
    const [index, setIndex] = useState(1);
    return (
      <div className="flex flex-col items-center gap-4">
        <IntegrationFlow {...args} active={index} onActiveChange={setIndex} />
        <div className="flex gap-2">
          {args.items.map((it, i) => (
            <button key={it.name} type="button" onClick={() => setIndex(i)} className="rounded-md border border-line px-2 py-1 text-[0.75rem] text-fg">
              {it.name}
            </button>
          ))}
        </div>
      </div>
    );
  },
};

/** Reports the highlighted integration as `autoPlay` advances. */
export const Reporting: Story = { args: { defaultActive: 0, onActiveChange: fn() } };

/** The only text is in the props; the opt-in `label` names the illustration. */
export const Translated: Story = {
  args: { autoPlay: false, itemTitle: "Integração de API", sourceTitle: "Análise de dados", sourceSubtitle: "Processamento centralizado de dados", label: "Fluxo de integrações" },
};
