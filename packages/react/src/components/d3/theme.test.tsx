import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { kalaaPalette, useKalaaChartTheme } from "../../d3";

function mockMatchMedia(reducedMotion: boolean) {
  const listeners = new Map<string, Set<() => void>>();
  const original = window.matchMedia;
  window.matchMedia = vi.fn((query: string) => {
    const isReduced = query.includes("prefers-reduced-motion");
    return {
      matches: isReduced ? reducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: (_: string, cb: () => void) => {
        if (!listeners.has(query)) listeners.set(query, new Set());
        listeners.get(query)!.add(cb);
      },
      removeEventListener: (_: string, cb: () => void) => {
        listeners.get(query)?.delete(cb);
      },
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    } as unknown as MediaQueryList;
  });
  return () => {
    window.matchMedia = original;
  };
}

describe("kalaaPalette and useKalaaChartTheme", () => {
  it("returns CSS token palette of requested length and cycles cleanly when n > 8", () => {
    expect(kalaaPalette(3)).toEqual(["var(--kalaa-chart-1)", "var(--kalaa-chart-2)", "var(--kalaa-chart-3)"]);
    expect(kalaaPalette(8)).toHaveLength(8);
    expect(kalaaPalette(10)[8]).toBe("var(--kalaa-chart-1)");
    expect(kalaaPalette(0)).toEqual([]);
  });

  it("tracks live theme/accent mutations and reduced motion preference", async () => {
    const restoreMedia = mockMatchMedia(true);
    try {
      function Probe() {
        const theme = useKalaaChartTheme();
        return (
          <div data-testid="probe">
            {`${theme.mode}|${theme.accent}|${theme.reducedMotion}|${theme.palette.series.length}`}
          </div>
        );
      }

      document.documentElement.setAttribute("data-theme", "dark");
      document.documentElement.setAttribute("data-accent", "geru");

      render(<Probe />);
      expect(screen.getByTestId("probe")).toHaveTextContent("dark|geru|true|8");

      await act(async () => {
        document.documentElement.setAttribute("data-accent", "mayur");
        document.documentElement.setAttribute("data-theme", "light");
        await Promise.resolve();
      });

      expect(screen.getByTestId("probe")).toHaveTextContent("light|mayur|true|8");
    } finally {
      document.documentElement.removeAttribute("data-theme");
      document.documentElement.removeAttribute("data-accent");
      restoreMedia();
    }
  });
});
