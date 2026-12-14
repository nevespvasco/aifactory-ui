import type { Preview } from "@storybook/react-vite";
import "../src/styles/globals.css";
import { ScreenLayoutProvider } from "../src/screens/_layouts";

const preview: Preview = {
  globalTypes: {
    theme: {
      description: "Colour theme (data-theme on the stage)",
      toolbar: { title: "Theme", icon: "contrast", items: [{ value: "dark", title: "Dark" }, { value: "light", title: "Light" }], dynamicTitle: true },
    },
    style: {
      description: "Component style (data-style on the stage)",
      toolbar: { title: "Style", icon: "paintbrush", items: [{ value: "clean", title: "Clean" }, { value: "classic", title: "Classic" }], dynamicTitle: true },
    },
    fluid: {
      description: "Render screens at real size filling the window (ScreenLayoutProvider fluid)",
      toolbar: { title: "Fluid screens", items: [{ value: false, title: "Stage (zoomed)" }, { value: true, title: "Fluid" }] },
    },
  },
  // a11y: run axe only from the panel's Run button (auto-running it after every render stalls big screens).
  initialGlobals: { theme: "dark", style: "clean", fluid: false, a11y: { manual: true } },
  parameters: {
    layout: "fullscreen",
    backgrounds: { disable: true },
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    options: {
      storySort: { order: ["Gallery", "Foundations", "Primitives", "Forms", "Overlays", "Navigation", "Data", "Charts", "AI", "Agents", "Motion", "Illustrations", "Blocks", "Screens"] },
    },
  },
  decorators: [
    // Apps set data-theme / data-style on <html>; mirror the globals there too, so overlays portalled out of the stage
    // (menus, popovers, dialogs) take the same theme and style.
    (Story, ctx) => {
      if (typeof document !== "undefined") {
        const html = document.documentElement;
        html.dataset.theme = ctx.globals.theme ?? "dark";
        if (ctx.globals.style) html.dataset.style = ctx.globals.style; else delete html.dataset.style;
      }
      return <Story />;
    },
    (Story, ctx) =>
      ctx.parameters.stage === "screen" && ctx.globals.fluid ? (
        <ScreenLayoutProvider fluid resizable>
          <div style={{ height: "100vh" }} data-theme={ctx.globals.theme} data-style={ctx.globals.style}>
            <Story />
          </div>
        </ScreenLayoutProvider>
      ) : ctx.parameters.stage === false ? (
        <div data-theme={ctx.globals.theme} data-style={ctx.globals.style} style={{ display: "contents" }}>
          <Story />
        </div>
      ) : (
        <div className={ctx.parameters.stage === "screen" ? "ui-stage ui-stage--screen" : "ui-stage"} data-theme={ctx.globals.theme} data-style={ctx.globals.style}>
          {ctx.parameters.stage === "screen" ? (
            <ScreenLayoutProvider resizable>
              <Story />
            </ScreenLayoutProvider>
          ) : (
            <Story />
          )}
        </div>
      ),
  ],
};

export default preview;
