import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: ["./Gallery.stories.tsx", "../src/**/*.stories.@(ts|tsx)"],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y"],
  async viteFinal(viteConfig) {
    viteConfig.optimizeDeps = {
      ...viteConfig.optimizeDeps,
      // Pre-bundle every runtime dep up front: a story that meets a new one mid-session makes Vite
      // re-optimize and reload, which leaves previews blank.
      include: [
        ...(viteConfig.optimizeDeps?.include ?? []),
        "react",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "lucide-react",
        "motion/react",
        "radix-ui",
        "clsx",
        "tailwind-merge",
        "storybook/test",
      ],
    };
    viteConfig.server = {
      ...viteConfig.server,
      // Transform sources at startup instead of on the first click.
      warmup: { clientFiles: ["./.storybook/*.tsx", "./src/**/*.tsx"] },
    };
    return viteConfig;
  },
};

export default config;
