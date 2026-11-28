// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { importIcons, svgToPath } from "../../../../../scripts/import-vendor-icons.mjs";

const componentDir = "packages/react/src/components/Icon";
const svg = (contents) => `<svg viewBox="0 0 24 24" fill="none">${contents}</svg>`;
let root;

function fixture(row) {
  root = mkdtempSync(join(tmpdir(), "kalaa-icons-"));
  const files = {
    "docs/decisions/ADR-001-icons-vendor.md": [
      "| Lucide | release `1.83.0` | ISC |",
      "| Kalaa name | Source | Upstream icon |",
      "|---|---|---|",
      row,
    ].join("\n"),
    [`${componentDir}/Icon.tsx`]: 'const handDrawnIconPaths = {\n  search: "M0 0",\n} as const;\n',
    "vendor/icons-src/lucide/test.svg": svg('<path d="M2 2v2"/>'),
  };

  for (const [path, contents] of Object.entries(files)) {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, contents);
  }
  return join(root, componentDir, "iconPaths.vendor.ts");
}

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

describe("vendor icon importer", () => {
  it("converts drawing elements into subpaths and strips styling", () => {
    const input = svg(`
      <line x1="1.23456" y1="2" x2="3" y2="4" stroke="red"/>
      <rect x="2" y="3" width="8" height="6" rx="2"/>
      <circle cx="12" cy="12" r="3"/>
      <polyline points="1,2 3,4 5,6"/>
    `);
    expect(svgToPath(input, "lucide")).toBe(
      [
        "M 1.235 2 L 3 4",
        "M 4 3 H 8 A 2 2 0 0 1 10 5 V 7 A 2 2 0 0 1 8 9 H 4 A 2 2 0 0 1 2 7 V 5 A 2 2 0 0 1 4 3 Z",
        "M 15 12 A 3 3 0 0 1 9 12 A 3 3 0 0 1 15 12 Z",
        "M 1 2 L 3 4 L 5 6",
      ].join(" "),
    );
  });

  it("preserves packed arc flags while rounding their coordinates", () => {
    expect(svgToPath(svg('<path d="M1 1a4 4 0 012.5261 5.770"/>'), "lucide")).toBe(
      "M1 1a4 4 0 0 1 2.526 5.77",
    );
  });

  it("rejects brand paths before reading their SVGs", () => {
    fixture("| sample | rune | identity/brand-mark |");
    expect(() => importIcons({ root })).toThrow(/Denied brand or logo path/);
  });

  it("rejects collisions with hand-drawn names", () => {
    fixture("| search | lucide | test |");
    expect(() => importIcons({ root })).toThrow(/Hand-drawn icon already exists: search/);
  });

  it("validates all SVGs and preserves the previous output when any are rejected", () => {
    const output = fixture(
      [
        "| bad-first | lucide | invalid |",
        "| sample | lucide | test |",
        "| bad-last | lucide | invalid |",
      ].join("\n"),
    );
    writeFileSync(output, "previous output\n");
    writeFileSync(join(root, "vendor/icons-src/lucide/invalid.svg"), svg('<path d="M2"/>'));
    const warnings = [];

    expect(() => importIcons({ root, warn: (message) => warnings.push(message) })).toThrow(
      /rejected 2 invalid SVG files/,
    );
    expect(warnings.map((message) => message.split(" (")[0])).toEqual([
      "Rejected bad-first",
      "Rejected bad-last",
    ]);
    expect(readFileSync(output, "utf8")).toBe("previous output\n");
  });

  it("writes identical bytes on successive imports", () => {
    const output = fixture("| sample | lucide | test |");
    importIcons({ root });
    const first = readFileSync(output);
    importIcons({ root });
    expect(readFileSync(output)).toEqual(first);
  });
});
