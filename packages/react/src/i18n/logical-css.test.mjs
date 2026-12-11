// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";

it("uses logical inline directions in component CSS", () => {
  const root = new URL("../components/", import.meta.url);
  const physicalDeclarations = [];

  for (const file of readdirSync(root, { recursive: true }).filter((name) => name.endsWith(".css"))) {
    const css = readFileSync(new URL(file, root), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, property, value] of css.matchAll(/(?:^|(?<=[{;]))\s*([\w-]+)\s*:\s*([^;{}]+)/g)) {
      if (
        (!property.startsWith("--") && /(?:^|-)(?:left|right)(?:-|$)/i.test(property)) ||
        (/^(?:text-align(?:-last)?|float|clear|caption-side)$/i.test(property) &&
          /^(?:left|right)\b/i.test(value))
      ) {
        physicalDeclarations.push(`${file}: ${property}: ${value.trim()}`);
      }
    }
  }

  // Keep the rotating spinner's arc at its original starting angle.
  expect(physicalDeclarations).toEqual(["Spinner/Spinner.css: border-right-color: transparent"]);
});
