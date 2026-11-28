import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon, iconNames, iconPaths } from "./Icon";
import { vendorIconPaths } from "./iconPaths.vendor";

// Path data from Icon.tsx on master before the vendor import.
const PINNED_HAND_DRAWN_PATHS = {
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  search: "M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM20 20l-4.2-4.2",
  "chevron-down": "M6 9l6 6 6-6",
  "chevron-up": "M6 15l6-6 6 6",
  "chevron-left": "M15 6l-6 6 6 6",
  "chevron-right": "M9 6l6 6-6 6",
  "arrow-left": "M19 12H5M11 6l-6 6 6 6",
  "arrow-right": "M5 12h14M13 6l6 6-6 6",
  "external-link": "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  download: "M12 4v12M7 11l5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3",
  edit: "M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4",
  copy: "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM16 9V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3",
  filter: "M4 5h16l-6 8v6l-4-2v-4L4 5z",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01",
  warning: "M12 4l9 16H3L12 4zM12 10v4M12 17h.01",
  error: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9l6 6M15 9l-6 6",
  success: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l3 3 5-6",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  "log-out": "M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5M15 8l4 4-4 4M19 12H9",
  refresh: "M20 11a8 8 0 0 0-14-4M4 4v4h4M4 13a8 8 0 0 0 14 4M20 20v-4h-4",
} as const;

describe("Icon", () => {
  it("keeps the pinned hand-drawn paths unchanged, merges vendor icons without duplicates, and renders one non-empty <path> per IconName", () => {
    const vendorKeys = Object.keys(vendorIconPaths);
    const handDrawnKeys = iconNames.filter((name) => !(name in vendorIconPaths));

    expect(new Set(iconNames).size).toBe(iconNames.length);
    expect(handDrawnKeys).toEqual(Object.keys(PINNED_HAND_DRAWN_PATHS));
    expect(Object.fromEntries(handDrawnKeys.map((name) => [name, iconPaths[name]]))).toEqual(
      PINNED_HAND_DRAWN_PATHS,
    );
    expect(vendorKeys.filter((key) => Object.hasOwn(PINNED_HAND_DRAWN_PATHS, key))).toEqual([]);
    expect(vendorKeys).toHaveLength(34);
    expect(iconNames).toHaveLength(Object.keys(PINNED_HAND_DRAWN_PATHS).length + vendorKeys.length);

    for (const name of iconNames) {
      const { container, unmount } = render(<Icon name={name} />);
      const svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      const paths = svg!.querySelectorAll("path");
      expect(paths).toHaveLength(1);
      expect(svg!.children).toHaveLength(1);
      const d = paths[0].getAttribute("d");
      expect(typeof d).toBe("string");
      expect(d!.trim().length).toBeGreaterThan(0);
      expect(d).toBe(iconPaths[name]);
      unmount();
    }
  });

  it("never embeds hard-coded colours or disallowed fill/stroke attributes in vendor d-strings or rendered SVG markup", () => {
    const forbiddenColorLiteral = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl|oklch)a?\s*\(/i;
    const attrPattern = /\b(fill|stroke)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
    const allowedPaintValues = new Set(["none", "currentColor"]);

    for (const [name, d] of Object.entries(vendorIconPaths)) {
      expect(d, `${name} vendor path should not contain fill= or stroke=`).not.toMatch(
        /\b(?:fill|stroke)\s*=/i,
      );
      expect(d, `${name} vendor path should not contain colour literals`).not.toMatch(forbiddenColorLiteral);
    }

    for (const name of iconNames) {
      const { container, unmount } = render(<Icon name={name} />);
      const markup = container.innerHTML;
      expect(markup, `${name} markup should not contain colour literals`).not.toMatch(forbiddenColorLiteral);

      const matches = [...markup.matchAll(attrPattern)];
      expect(matches.length).toBeGreaterThanOrEqual(2);
      for (const [, attr, doubleVal, singleVal] of matches) {
        const value = doubleVal ?? singleVal ?? "";
        expect(allowedPaintValues.has(value), `${name} rendered SVG has disallowed ${attr}="${value}"`).toBe(
          true,
        );
      }
      unmount();
    }
  });

  it("treats icon-only usage without label as decorative (aria-hidden) and exposes role=img with aria-label when label is provided", () => {
    const { container, unmount } = render(<Icon name="search" size="sm" className="custom" />);
    const decorativeSvg = container.querySelector("svg");
    expect(decorativeSvg).toHaveAttribute("aria-hidden", "true");
    expect(decorativeSvg).not.toHaveAttribute("role");
    expect(decorativeSvg).not.toHaveAttribute("aria-label");
    expect(decorativeSvg).toHaveAttribute("focusable", "false");
    expect(decorativeSvg).toHaveClass("kl-icon", "kl-icon--sm", "custom");
    expect(screen.queryByRole("img")).toBeNull();
    unmount();

    const ref = createRef<SVGSVGElement>();
    render(<Icon ref={ref} name="alert" size="lg" label="Threshold alert" />);
    const img = screen.getByRole("img", { name: "Threshold alert" });
    expect(img).toHaveAttribute("aria-label", "Threshold alert");
    expect(img).not.toHaveAttribute("aria-hidden");
    expect(img).toHaveClass("kl-icon", "kl-icon--lg");
    expect(ref.current).toBe(img);
  });
});
