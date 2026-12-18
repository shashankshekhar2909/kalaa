import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import type { StorybookConfig } from "@storybook/react-vite";
const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: [
    "../stories/Introduction.mdx",
    "../stories/ForAI.mdx",
    "../../../packages/react/src/**/*.stories.tsx",
    "../stories/**/*.stories.tsx",
  ],
  // Colocated stories import source components, so all stories must share the same provider context.
  viteFinal: (config) =>
    mergeConfig(config, {
      resolve: {
        alias: [
          {
            find: /^@kalaa\/react$/,
            replacement: fileURLToPath(new URL("../../../packages/react/src/index.ts", import.meta.url)),
          },
          {
            find: /^@kalaa\/react\/d3$/,
            replacement: fileURLToPath(new URL("../../../packages/react/src/d3.ts", import.meta.url)),
          },
        ],
      },
    }),
  addons: ["@storybook/addon-a11y", "@storybook/addon-docs"],
  // Logo files and self-hosted fonts are served relative to the Storybook root, so the build works at any base path
  // (/, /storybook/ ...). manager-head.html links the favicon and fonts for the manager UI.
  staticDirs: [
    { from: "../../../brand/assets", to: "/brand" },
    { from: "../../../packages/tokens/dist", to: "/kalaa-tokens" },
  ],
};
export default config;
