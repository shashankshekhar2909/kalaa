import { act, fireEvent, render, screen } from "@testing-library/react";
import { Profiler } from "react";
import { describe, expect, it, vi } from "vitest";
import { ForceGraph } from "../../d3";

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

const nodes = [
  { id: "gw", label: "Gateway", group: "Edge", value: 100 },
  { id: "api", label: "Catalog API", group: "Core", value: 90 },
  { id: "db", label: "Postgres", group: "Data", value: 110 },
];

const links = [
  { source: "gw", target: "api" },
  { source: "api", target: "db" },
];

describe("ForceGraph", () => {
  it("uses roving tabindex (one tab stop), navigates neighbours/nodes with arrow keys, activates with Enter, and highlights neighbours", () => {
    const restoreMedia = mockMatchMedia(false);
    const onNodeClick = vi.fn();
    try {
      const { container } = render(
        <ForceGraph title="Service graph" nodes={nodes} links={links} directed onNodeClick={onNodeClick} />,
      );

      expect(container.querySelector("marker")).not.toBeNull();

      const gwNode = screen.getByRole("button", { name: /Gateway \(Edge\), 1 connections/i });
      const apiNode = screen.getByRole("button", { name: /Catalog API \(Core\), 2 connections/i });
      const dbNode = screen.getByRole("button", { name: /Postgres \(Data\), 1 connections/i });

      // Roving tabindex: exactly one node has tabindex="0"
      const tabbableNodes = [gwNode, apiNode, dbNode].filter((n) => n.getAttribute("tabindex") === "0");
      expect(tabbableNodes).toHaveLength(1);
      expect(gwNode).toHaveAttribute("tabindex", "0");
      expect(apiNode).toHaveAttribute("tabindex", "-1");
      expect(dbNode).toHaveAttribute("tabindex", "-1");

      // Focus highlights neighbours and dims unrelated nodes
      fireEvent.focus(gwNode);
      expect(screen.getByRole("tooltip")).toHaveTextContent("Gateway");
      expect(dbNode).toHaveClass("kl-d3-force__node--dimmed");
      expect(apiNode).not.toHaveClass("kl-d3-force__node--dimmed");

      // ArrowRight moves roving tabindex to neighbour (Catalog API) and calls focus()
      const apiFocusSpy = vi.spyOn(apiNode, "focus");
      fireEvent.keyDown(gwNode, { key: "ArrowRight" });
      expect(apiFocusSpy).toHaveBeenCalled();
      expect(apiNode).toHaveAttribute("tabindex", "0");
      expect(gwNode).toHaveAttribute("tabindex", "-1");

      // ArrowRight again moves to neighbour Postgres
      const dbFocusSpy = vi.spyOn(dbNode, "focus");
      fireEvent.keyDown(apiNode, { key: "ArrowRight" });
      expect(dbFocusSpy).toHaveBeenCalled();
      expect(dbNode).toHaveAttribute("tabindex", "0");
      expect(apiNode).toHaveAttribute("tabindex", "-1");

      // Enter triggers onNodeClick
      fireEvent.keyDown(dbNode, { key: "Enter" });
      expect(onNodeClick).toHaveBeenCalledWith(nodes[2]);

      // Escape clears active/pinned tooltip and highlight
      fireEvent.keyDown(dbNode, { key: "Escape" });
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

      // Data table toggle
      fireEvent.click(screen.getByRole("button", { name: "Show data" }));
      expect(screen.getByRole("table", { name: "Service graph data" })).toBeInTheDocument();
    } finally {
      restoreMedia();
    }
  });

  it("shows Pause/Resume simulation button with aria-pressed when motion is allowed, and hides it under reduced motion", () => {
    const restoreMotion = mockMatchMedia(false);
    try {
      const { unmount } = render(<ForceGraph title="Animated graph" nodes={nodes} links={links} />);

      const pauseBtn = screen.getByRole("button", { name: "Pause simulation" });
      expect(pauseBtn).toHaveAttribute("aria-pressed", "false");

      fireEvent.click(pauseBtn);
      const resumeBtn = screen.getByRole("button", { name: "Resume simulation" });
      expect(resumeBtn).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(resumeBtn);
      expect(screen.getByRole("button", { name: "Pause simulation" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
      unmount();
    } finally {
      restoreMotion();
    }

    const restoreReduced = mockMatchMedia(true);
    try {
      render(<ForceGraph title="Reduced motion graph" nodes={nodes} links={links} />);
      expect(
        screen.queryByRole("button", { name: /Pause simulation|Resume simulation/i }),
      ).not.toBeInTheDocument();
    } finally {
      restoreReduced();
    }
  });

  it("ignores plain wheel events and zooms only on Ctrl/Meta+wheel", () => {
    const restoreMedia = mockMatchMedia(false);
    try {
      render(<ForceGraph title="Wheel graph" nodes={nodes} links={links} />);

      const svg = screen.getByRole("group", { name: /Wheel graph/i });
      const resetBtn = screen.getByRole("button", { name: "Reset zoom" });
      expect(resetBtn).toBeDisabled();

      const plainWheel = new WheelEvent("wheel", { deltaY: -120, bubbles: true, cancelable: true });
      act(() => {
        svg.dispatchEvent(plainWheel);
      });
      expect(plainWheel.defaultPrevented).toBe(false);
      expect(resetBtn).toBeDisabled();

      const ctrlWheel = new WheelEvent("wheel", {
        deltaY: -120,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        svg.dispatchEvent(ctrlWheel);
      });
      expect(ctrlWheel.defaultPrevented).toBe(true);
      expect(resetBtn).not.toBeDisabled();
    } finally {
      restoreMedia();
    }
  });

  it("produces deterministic node positions for identical input", () => {
    const first = render(<ForceGraph title="Graph A" nodes={nodes} links={links} />);
    const firstTransforms = Array.from(first.container.querySelectorAll(".kl-d3-force__node")).map((el) =>
      el.getAttribute("transform"),
    );
    first.unmount();

    const second = render(<ForceGraph title="Graph B" nodes={nodes} links={links} />);
    const secondTransforms = Array.from(second.container.querySelectorAll(".kl-d3-force__node")).map((el) =>
      el.getAttribute("transform"),
    );
    second.unmount();

    expect(firstTransforms).toHaveLength(3);
    expect(firstTransforms).toEqual(secondTransforms);
  });

  it("schedules zero requestAnimationFrame calls under prefers-reduced-motion", () => {
    const restoreMedia = mockMatchMedia(true);
    const rafSpy = vi.spyOn(window, "requestAnimationFrame");
    try {
      render(<ForceGraph title="Static graph" nodes={nodes} links={links} />);
      expect(rafSpy).not.toHaveBeenCalled();
    } finally {
      rafSpy.mockRestore();
      restoreMedia();
    }
  });

  it("stops simulation and cancels any pending animation frame on unmount", () => {
    const restoreMedia = mockMatchMedia(false);
    const pendingFrames: Array<{ id: number; cb: FrameRequestCallback }> = [];
    let nextId = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      const id = nextId++;
      pendingFrames.push({ id, cb });
      return id;
    });
    const cafSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      const idx = pendingFrames.findIndex((f) => f.id === id);
      if (idx !== -1) pendingFrames.splice(idx, 1);
    });

    try {
      const { unmount } = render(<ForceGraph title="Cleanup graph" nodes={nodes} links={links} />);
      // Pause then Resume reheats simulation so it starts ticking
      fireEvent.click(screen.getByRole("button", { name: "Pause simulation" }));
      fireEvent.click(screen.getByRole("button", { name: "Resume simulation" }));

      unmount();

      // Any scheduled rAF must be cancelled on unmount (or none left pending)
      expect(pendingFrames).toHaveLength(0);
      if (rafSpy.mock.calls.length > 0) {
        expect(cafSpy).toHaveBeenCalled();
      }
    } finally {
      rafSpy.mockRestore();
      cafSpy.mockRestore();
      restoreMedia();
    }
  });

  it("updates node positions on tick via refs and requestAnimationFrame without React re-renders", () => {
    const restoreMedia = mockMatchMedia(false);
    const onRender = vi.fn();
    const rafCallbacks: FrameRequestCallback[] = [];
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    const cafSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    try {
      render(
        <Profiler id="force" onRender={onRender}>
          <ForceGraph title="Tick perf graph" nodes={nodes} links={links} />
        </Profiler>,
      );

      fireEvent.click(screen.getByRole("button", { name: "Pause simulation" }));
      fireEvent.click(screen.getByRole("button", { name: "Resume simulation" }));
      const rendersAfterResume = onRender.mock.calls.length;

      // Flush any scheduled animation frames and ensure zero additional React renders occur
      while (rafCallbacks.length > 0) {
        const cb = rafCallbacks.shift()!;
        act(() => {
          cb(performance.now());
        });
      }
      expect(onRender.mock.calls.length).toBe(rendersAfterResume);
    } finally {
      rafSpy.mockRestore();
      cafSpy.mockRestore();
      restoreMedia();
    }
  });

  it("renders empty state when nodes array is empty", () => {
    render(<ForceGraph title="Empty graph" nodes={[]} links={[]} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
  });
});
