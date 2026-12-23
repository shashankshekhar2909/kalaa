import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KalaaProvider, messagesHi } from "../../index";
import { MoonPhase, clampMoonValue, computeMoonLitPath, quantiseMoonPhase } from "./MoonPhase";

function mockMatchMedia(reducedMotion: boolean) {
  const original = window.matchMedia;
  window.matchMedia = vi.fn((query: string) => ({
    matches: query.includes("prefers-reduced-motion") ? reducedMotion : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

describe("MoonPhase helpers", () => {
  it("clamps out-of-range and non-finite values to 0..1", () => {
    expect(clampMoonValue(-0.5)).toBe(0);
    expect(clampMoonValue(0)).toBe(0);
    expect(clampMoonValue(0.62)).toBe(0.62);
    expect(clampMoonValue(1)).toBe(1);
    expect(clampMoonValue(2.4)).toBe(1);
    expect(clampMoonValue(Number.NaN)).toBe(0);
    expect(clampMoonValue(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampMoonValue(Number.NEGATIVE_INFINITY)).toBe(0);
  });

  it("quantises phases across 16, 8, and 4 step modes and wraps cycle end to new moon", () => {
    expect(quantiseMoonPhase(0, 16)).toEqual({
      clamped: 0,
      step: 0,
      kalaIndex: 0,
      quantisedValue: 0,
    });
    expect(quantiseMoonPhase(0.5, 16)).toEqual({
      clamped: 0.5,
      step: 8,
      kalaIndex: 8,
      quantisedValue: 0.5,
    });
    expect(quantiseMoonPhase(1, 16)).toEqual({
      clamped: 1,
      step: 0,
      kalaIndex: 0,
      quantisedValue: 1,
    });
    // 0.62 * 16 = 9.92 -> step 10
    expect(quantiseMoonPhase(0.62, 16).kalaIndex).toBe(10);

    // 8-phase mode maps onto even kala indices
    expect(quantiseMoonPhase(0.12, 8).kalaIndex).toBe(2);
    expect(quantiseMoonPhase(0.25, 8).kalaIndex).toBe(4);
    expect(quantiseMoonPhase(0.75, 8).kalaIndex).toBe(12);

    // 4-phase mode maps onto 0, 4, 8, 12
    expect(quantiseMoonPhase(0.24, 4).kalaIndex).toBe(4);
    expect(quantiseMoonPhase(0.52, 4).kalaIndex).toBe(8);
    expect(quantiseMoonPhase(0.74, 4).kalaIndex).toBe(12);
    expect(quantiseMoonPhase(0.95, 4).kalaIndex).toBe(0);
  });

  it("computes terminator SVG paths for new, quarter, full, waxing and waning phases", () => {
    expect(computeMoonLitPath(0)).toBe("");
    expect(computeMoonLitPath(1)).toBe("");
    // First quarter: right semicircle + vertical terminator line
    expect(computeMoonLitPath(0.25)).toBe("M 12 2 A 10 10 0 0 1 12 22 L 12 2 Z");
    // Full moon: full circle
    expect(computeMoonLitPath(0.5)).toBe("M 12 2 A 10 10 0 0 1 12 22 A 10 10 0 0 1 12 2 Z");
    // Last quarter: left semicircle + vertical terminator line
    expect(computeMoonLitPath(0.75)).toBe("M 12 2 A 10 10 0 0 0 12 22 L 12 2 Z");
    // Waxing crescent (0.125): right outer arc (sweep 1), right terminator arc (sweep 0)
    expect(computeMoonLitPath(0.125)).toContain("A 10 10 0 0 1 12 22 A 7.071 10 0 0 0 12 2 Z");
    // Waning crescent (0.875): left outer arc (sweep 0), left terminator arc (sweep 1)
    expect(computeMoonLitPath(0.875)).toContain("A 10 10 0 0 0 12 22 A 7.071 10 0 0 1 12 2 Z");
  });
});

describe("MoonPhase component", () => {
  it("renders indicator with role=img and meaningful accessible name stating value and phase", () => {
    const { container } = render(<MoonPhase value={0.5} />);
    const img = screen.getByRole("img", { name: "Full moon, 50%" });
    expect(img).toHaveAttribute("data-phase", "8");
    expect(img).toHaveAttribute("data-phases", "16");
    expect(container.querySelectorAll("circle")).toHaveLength(1);
    expect(container.querySelectorAll("path")).toHaveLength(1);
  });

  it("clamps out-of-range props in rendered ARIA and phase output", () => {
    const { rerender, container } = render(<MoonPhase value={-0.3} />);
    expect(screen.getByRole("img", { name: "New moon, 0%" })).toHaveAttribute("data-phase", "0");
    expect(container.querySelectorAll("path")).toHaveLength(0);

    rerender(<MoonPhase value={1.8} />);
    expect(screen.getByRole("img", { name: "New moon, 100%" })).toHaveAttribute("data-phase", "0");
    expect(container.querySelectorAll("path")).toHaveLength(0);
  });

  it("renders progress variant with role=progressbar and ARIA value attributes", () => {
    render(
      <MoonPhase
        value={0.62}
        variant="progress"
        label="Release cycle"
        valueText="62% complete"
        tone="success"
      />,
    );
    const bar = screen.getByRole("progressbar", { name: "Release cycle" });
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(bar).toHaveAttribute("aria-valuenow", "62");
    expect(bar).toHaveAttribute("aria-valuetext", "62% complete");
    expect(screen.getByText("Release cycle")).toBeVisible();
  });

  it("derives default aria-valuetext and accessible name for unlabelled progress variant", () => {
    render(<MoonPhase value={0.25} variant="progress" />);
    const bar = screen.getByRole("progressbar", { name: "First quarter" });
    expect(bar).toHaveAttribute("aria-valuenow", "25");
    expect(bar).toHaveAttribute("aria-valuetext", "25%");
  });

  it("renders status variant with visible text next to the disc and tone class", () => {
    const { rerender } = render(<MoonPhase value={0.75} variant="status" tone="warning" />);
    const el = screen.getByRole("img", { name: "Last quarter, 75%" });
    expect(el).toHaveClass("kl-moon-phase--status", "kl-moon-phase--warning");
    expect(screen.getByText("Last quarter")).toBeVisible();

    rerender(
      <MoonPhase
        value={0.5}
        variant="status"
        tone="success"
        label={<span>Cluster healthy</span>}
        valueText="100% synced"
      />,
    );
    expect(screen.getByRole("img", { name: "Cluster healthy, 100% synced (Full moon)" })).toBeInTheDocument();
    expect(screen.getByText("Cluster healthy")).toBeVisible();
  });

  it("uses localised Hindi phase names from KalaaProvider", () => {
    render(
      <KalaaProvider locale="hi" messages={messagesHi}>
        <MoonPhase value={0.5} variant="status" />
      </KalaaProvider>,
    );
    expect(screen.getByRole("img", { name: "पूर्णिमा, 50%" })).toBeInTheDocument();
    expect(screen.getByText("पूर्णिमा")).toBeVisible();
  });

  it("animates value transitions with rAF when animate=true and skips under prefers-reduced-motion", () => {
    const restoreNoReduce = mockMatchMedia(false);
    const pending: Array<{ id: number; cb: FrameRequestCallback }> = [];
    let nextId = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextId++;
      pending.push({ id, cb });
      return id;
    });
    const cafSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    try {
      const { rerender, unmount } = render(<MoonPhase value={0.25} animate />);
      // No animation scheduled on initial mount
      expect(rafSpy).not.toHaveBeenCalled();

      rerender(<MoonPhase value={0.5} animate />);
      expect(rafSpy).toHaveBeenCalledTimes(1);

      act(() => {
        pending[0]?.cb(performance.now() + 250);
      });
      unmount();
    } finally {
      rafSpy.mockRestore();
      cafSpy.mockRestore();
      restoreNoReduce();
    }

    const restoreReduce = mockMatchMedia(true);
    const reducedRafSpy = vi.spyOn(window, "requestAnimationFrame");
    try {
      const { rerender, container } = render(<MoonPhase value={0.25} animate />);
      rerender(<MoonPhase value={0.5} animate />);
      expect(reducedRafSpy).not.toHaveBeenCalled();
      expect(container.querySelector("path")?.getAttribute("d")).toBe(computeMoonLitPath(0.5));
    } finally {
      reducedRafSpy.mockRestore();
      restoreReduce();
    }
  });
});
