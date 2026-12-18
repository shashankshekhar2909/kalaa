import { act, fireEvent, render, screen } from "@testing-library/react";
import { scaleLinear } from "d3-scale";
import { describe, expect, it, vi } from "vitest";
import {
  AreaChart,
  D3Chart,
  ForceGraph,
  ScatterChart,
  Treemap,
  kalaaPalette,
  useKalaaChartTheme,
  type D3ChartRenderContext,
} from "../../d3";

function mockMatchMedia(reducedMotion: boolean) {
  const listeners = new Map<string, Set<() => void>>();
  const original = window.matchMedia;
  window.matchMedia = vi.fn((query: string) => {
    const isReduced = query.includes("prefers-reduced-motion");
    const isDark = query.includes("prefers-color-scheme: dark");
    return {
      matches: isReduced ? reducedMotion : isDark ? false : false,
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
  it("returns cycling CSS token palette of requested length", () => {
    expect(kalaaPalette(3)).toEqual(["var(--kalaa-chart-1)", "var(--kalaa-chart-2)", "var(--kalaa-chart-3)"]);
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

describe("D3Chart", () => {
  it("renders into svg/g, provides axis helper, re-renders on ResizeObserver and runs cleanup", () => {
    const cleanups: number[] = [];
    const renderSpy = vi.fn((ctx: D3ChartRenderContext) => {
      const y = scaleLinear<number, number>().domain([0, 100]).range([ctx.innerHeight, 0]);
      ctx.axis(ctx.plot.append("g"), { orient: "left", scale: y, grid: true, ticks: 4 });
      ctx.plot
        .append("rect")
        .attr("data-testid", "bar")
        .attr("width", ctx.innerWidth)
        .attr("height", 20)
        .attr("fill", ctx.palette.series[0]);
      return () => {
        cleanups.push(ctx.width);
      };
    });

    let resizeCallback: ResizeObserverCallback | null = null;
    const disconnectSpy = vi.fn();
    const originalRO = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {
        disconnectSpy();
      }
    };

    try {
      const { unmount } = render(
        <D3Chart
          title="Custom D3 plot"
          summary="Custom bar summary"
          dataTable={{ caption: "Custom data", headers: ["Metric", "Value"], rows: [["A", "42"]] }}
          render={renderSpy}
        />,
      );

      expect(screen.getByRole("heading", { name: "Custom D3 plot" })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Custom bar summary" })).toBeInTheDocument();
      expect(screen.getByTestId("bar")).toBeInTheDocument();
      expect(renderSpy).toHaveBeenCalled();

      act(() => {
        resizeCallback?.(
          [{ contentRect: { width: 700, height: 280 } } as ResizeObserverEntry],
          {} as ResizeObserver,
        );
      });

      const lastCtx = renderSpy.mock.calls.at(-1)?.[0];
      expect(lastCtx?.width).toBe(700);
      expect(cleanups.length).toBeGreaterThanOrEqual(1);

      // Show data table toggle
      fireEvent.click(screen.getByRole("button", { name: "Show data" }));
      expect(screen.getByRole("table", { name: "Custom data" })).toBeInTheDocument();

      unmount();
      expect(disconnectSpy).toHaveBeenCalled();
    } finally {
      globalThis.ResizeObserver = originalRO;
    }
  });

  it("renders ChartFrame empty state when empty=true", () => {
    const renderSpy = vi.fn();
    render(<D3Chart title="Empty custom chart" empty render={renderSpy} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
    expect(renderSpy).not.toHaveBeenCalled();
  });
});

describe("AreaChart", () => {
  const series = [
    {
      id: "web",
      label: "Web",
      data: [
        { ts: new Date("2026-10-01T00:00:00Z"), count: 100 },
        { ts: new Date("2026-10-08T00:00:00Z"), count: 140 },
        { ts: new Date("2026-10-15T00:00:00Z"), count: 180 },
      ],
    },
    {
      id: "api",
      label: "API",
      data: [
        { ts: new Date("2026-10-01T00:00:00Z"), count: 60 },
        { ts: new Date("2026-10-08T00:00:00Z"), count: 80 },
        { ts: new Date("2026-10-15T00:00:00Z"), count: 95 },
      ],
    },
  ];

  it("renders stacked time-series areas, keyboard/hover tooltips, and Show data table", () => {
    render(<AreaChart title="Weekly requests" series={series} x="ts" y="count" stacked curve="monotone" />);

    expect(screen.getByRole("heading", { name: "Weekly requests" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Weekly requests \(stacked area chart/i })).toBeInTheDocument();

    const firstPoint = screen.getByRole("button", { name: /Oct 1, Web: 100/i });
    expect(firstPoint).toHaveAttribute("tabindex", "0");

    fireEvent.focus(firstPoint);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Web");
    expect(tooltip).toHaveTextContent("100");
    expect(tooltip).toHaveTextContent("Total");
    expect(tooltip).toHaveTextContent("160");

    // Keyboard arrow navigation & Escape
    fireEvent.keyDown(firstPoint, { key: "ArrowRight" });
    fireEvent.keyDown(firstPoint, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    // Show data table
    fireEvent.click(screen.getByRole("button", { name: "Show data" }));
    expect(screen.getByRole("table", { name: "Weekly requests data" })).toBeInTheDocument();
  });

  it("supports single-series numeric x with linear/step curves and empty state", () => {
    const { rerender } = render(
      <AreaChart
        title="Throughput"
        data={[
          { x: 1, y: 10 },
          { x: 2, y: 25 },
        ]}
        curve="step"
      />,
    );
    expect(screen.getByRole("img", { name: /Throughput \(overlapping area chart/i })).toBeInTheDocument();

    rerender(<AreaChart title="Throughput" data={[]} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
  });
});

describe("ScatterChart", () => {
  const points = [
    { id: "svc-a", label: "Auth", latency: 18, errors: 0.1, rps: 1200, group: "Edge" },
    { id: "svc-b", label: "Catalog", latency: 45, errors: 0.3, rps: 850, group: "Core" },
    { id: "svc-c", label: "Import", latency: 120, errors: 0.9, rps: 210, group: "Batch" },
  ];

  it("renders bubbles, legend, tooltips, keyboard zoom, reset button, and onPointClick", () => {
    const onPointClick = vi.fn();
    render(
      <ScatterChart
        title="Service latency"
        data={points}
        x="latency"
        y="errors"
        size="rps"
        series="group"
        pointLabel="label"
        xLabel="Latency"
        yLabel="Errors"
        sizeLabel="RPS"
        onPointClick={onPointClick}
      />,
    );

    expect(
      screen.getByRole("img", { name: /Service latency \(scatter chart, 3 points/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Chart legend" })).toHaveTextContent("Edge");

    const resetBtn = screen.getByRole("button", { name: "Reset zoom" });
    expect(resetBtn).toBeDisabled();

    // Keyboard focus reveals tooltip and supports + / 0 zoom
    const authBtn = screen.getByRole("button", { name: /Auth: Latency 18, Errors 0.1, RPS 1,200/i });
    fireEvent.focus(authBtn);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Auth");

    fireEvent.keyDown(authBtn, { key: "Enter" });
    expect(onPointClick).toHaveBeenCalledWith(points[0], 0);

    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(resetBtn).not.toBeDisabled();
    fireEvent.click(resetBtn);
    expect(resetBtn).toBeDisabled();

    // Keyboard zoom shortcut
    fireEvent.keyDown(authBtn, { key: "+" });
    expect(resetBtn).not.toBeDisabled();
    fireEvent.keyDown(authBtn, { key: "0" });
    expect(resetBtn).toBeDisabled();

    // Data table
    fireEvent.click(screen.getByRole("button", { name: "Show data" }));
    expect(screen.getByRole("table", { name: "Service latency data" })).toBeInTheDocument();
  });

  it("renders empty state when data is empty", () => {
    render(<ScatterChart title="Empty scatter" data={[]} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
  });
});

describe("Treemap", () => {
  const tree = {
    id: "root",
    name: "Spend",
    children: [
      {
        id: "compute",
        name: "Compute",
        children: [
          { id: "app", name: "App clusters", value: 400 },
          { id: "jobs", name: "Jobs", value: 200 },
        ],
      },
      {
        id: "storage",
        name: "Storage",
        children: [
          { id: "db", name: "Database", value: 300 },
          { id: "tiny", name: "Tiny", value: 1 },
        ],
      },
    ],
  };

  it("renders squarified tiles, zooms into branch on click, navigates back via breadcrumbs, and shows tooltip", () => {
    const onNodeClick = vi.fn();
    render(<Treemap title="Cloud spend" data={tree} onNodeClick={onNodeClick} />);

    expect(screen.getByRole("img", { name: /Cloud spend \(treemap showing Spend/i })).toBeInTheDocument();

    const appTile = screen.getByRole("button", { name: /Compute — App clusters: 400/i });
    fireEvent.focus(appTile);
    expect(screen.getByRole("tooltip")).toHaveTextContent("App clusters");

    // Clicking zooms into the Compute branch
    fireEvent.click(appTile);
    expect(onNodeClick).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Spend" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Up one level" })).toBeInTheDocument();

    // Only Compute leaves remain visible
    expect(screen.queryByRole("button", { name: /Database/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /App clusters: 400/i })).toBeInTheDocument();

    // Breadcrumb returns to root
    fireEvent.click(screen.getByRole("button", { name: "Spend" }));
    expect(screen.getByRole("button", { name: /Storage — Database: 300/i })).toBeInTheDocument();

    // Data table toggle
    fireEvent.click(screen.getByRole("button", { name: "Show data" }));
    expect(screen.getByRole("table", { name: "Cloud spend data" })).toBeInTheDocument();
  });

  it("renders empty state when data is null or empty", () => {
    render(<Treemap title="Empty treemap" data={null} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
  });
});

describe("ForceGraph", () => {
  const nodes = [
    { id: "gw", label: "Gateway", group: "Edge", value: 100 },
    { id: "api", label: "Catalog API", group: "Core", value: 90 },
    { id: "db", label: "Postgres", group: "Data", value: 110 },
  ];
  const links = [
    { source: "gw", target: "api" },
    { source: "api", target: "db" },
  ];

  it("renders directed arrows, highlights neighbours on focus/hover, supports Tab + Enter onNodeClick, and settles under reduced motion", () => {
    const restoreMedia = mockMatchMedia(true);
    const onNodeClick = vi.fn();
    try {
      const { container } = render(
        <ForceGraph title="Service graph" nodes={nodes} links={links} directed onNodeClick={onNodeClick} />,
      );

      expect(screen.getByRole("heading", { name: "Service graph" })).toBeInTheDocument();
      expect(container.querySelector("marker")).not.toBeNull();

      // All nodes are directly tabbable (tabIndex=0)
      const gwNode = screen.getByRole("button", { name: /Gateway \(Edge\), 1 connections/i });
      const apiNode = screen.getByRole("button", { name: /Catalog API \(Core\), 2 connections/i });
      const dbNode = screen.getByRole("button", { name: /Postgres \(Data\), 1 connections/i });
      expect(gwNode).toHaveAttribute("tabindex", "0");
      expect(apiNode).toHaveAttribute("tabindex", "0");
      expect(dbNode).toHaveAttribute("tabindex", "0");

      // Focus highlights neighbours and dims unrelated nodes (db is not adjacent to gw)
      fireEvent.focus(gwNode);
      expect(screen.getByRole("tooltip")).toHaveTextContent("Gateway");
      expect(dbNode).toHaveClass("kl-d3-force__node--dimmed");
      expect(apiNode).not.toHaveClass("kl-d3-force__node--dimmed");

      // Enter triggers onNodeClick
      fireEvent.keyDown(gwNode, { key: "Enter" });
      expect(onNodeClick).toHaveBeenCalledWith(nodes[0]);

      // Escape clears active/pinned highlight
      fireEvent.keyDown(gwNode, { key: "Escape" });
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
      expect(dbNode).not.toHaveClass("kl-d3-force__node--dimmed");

      // Data table toggle
      fireEvent.click(screen.getByRole("button", { name: "Show data" }));
      expect(screen.getByRole("table", { name: "Service graph data" })).toBeInTheDocument();
    } finally {
      restoreMedia();
    }
  });

  it("renders empty state when nodes array is empty", () => {
    render(<ForceGraph title="Empty graph" nodes={[]} links={[]} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
  });
});
