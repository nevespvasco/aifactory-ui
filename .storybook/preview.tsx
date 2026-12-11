import type { Preview } from "@storybook/react-vite";
import "../src/styles/globals.css";
import { ScreenLayoutProvider } from "../src/screens/_layouts";

const preview: Preview = {
  globalTypes: {
    fluid: {
      description: "Render screens at real size filling the window (ScreenLayoutProvider fluid)",
      toolbar: { title: "Fluid screens", items: [{ value: false, title: "Stage (zoomed)" }, { value: true, title: "Fluid" }] },
    },
  },
  initialGlobals: { fluid: false },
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
      ctx.parameters.stage === "screen" && ctx.globals.fluid ? (
        <ScreenLayoutProvider fluid>
          <div style={{ height: "100vh" }}>
            <Story />
          </div>
        </ScreenLayoutProvider>
      ) : ctx.parameters.stage === false ? (
        <Story />
      ) : (
        <div className={ctx.parameters.stage === "screen" ? "ui-stage ui-stage--screen" : "ui-stage"}>
          <Story />
        </div>
      ),
  ],
};

export default preview;
