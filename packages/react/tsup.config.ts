import { defineConfig } from "tsup";

// JS only. Component CSS is plain CSS with "kl-" prefixed classes, joined into dist/styles.css by
// scripts/css.mjs and exposed as "@kalaa/react/styles.css".
export default defineConfig({
  entry: ["src/index.ts", "src/d3.ts"],
  format: ["esm"],
  external: [
    "react",
    "react-dom",
    "@base-ui/react",
    "d3-array",
    "d3-axis",
    "d3-drag",
    "d3-force",
    "d3-hierarchy",
    "d3-scale",
    "d3-selection",
    "d3-shape",
    "d3-zoom",
  ],
  banner: { js: '"use client";' },
  sourcemap: true,
  clean: true,
  esbuildOptions(options) {
    options.sourcesContent = false;
  },
});
