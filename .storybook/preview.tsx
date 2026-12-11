import type { Preview } from "@storybook/react-vite";
import "../src/styles/globals.css";

const preview: Preview = {
  parameters: {
    layout: "fullscreen",
    backgrounds: { disable: true },
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    options: {
      storySort: { order: ["Gallery", "Foundations", "Primitives", "Forms", "Overlays", "Navigation", "Data", "Charts", "AI", "Agents", "Motion", "Illustrations", "Blocks", "Screens"] },
    },
  },
  decorators: [
    (Story, ctx) =>
      ctx.parameters.stage === false ? (
        <Story />
      ) : (
        <div className={ctx.parameters.stage === "screen" ? "ui-stage ui-stage--screen" : "ui-stage"}>
          <Story />
        </div>
      ),
  ],
};

export default preview;
