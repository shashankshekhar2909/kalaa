import { act, fireEvent, render, screen } from "@testing-library/react";
import { scaleLinear } from "d3-scale";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { D3Chart, type D3ChartRenderContext } from "../../d3";

declare const process: { env: Record<string, string | undefined> };

describe("D3Chart", () => {
  it("renders into svg/g, provides axis helper, re-renders on ResizeObserver, and runs cleanup", () => {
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

  it("catches errors thrown by render and shows ChartFrame error state, recovering when render changes", () => {
    const failingRender = () => {
      throw new Error("Scale domain is invalid");
    };
    const healthyRender = (ctx: D3ChartRenderContext) => {
      ctx.plot.append("circle").attr("data-testid", "recovered-dot").attr("r", 6);
    };

    const { rerender } = render(
      <D3Chart
        title="Faulty plot"
        summary="Faulty plot summary"
        dataTable={{ caption: "Faulty data", headers: ["A"], rows: [["1"]] }}
        render={failingRender}
      />,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Could not load chart data");
    expect(alert).toHaveTextContent("Scale domain is invalid");

    // Replacing render with a healthy callback recovers from the caught error
    rerender(
      <D3Chart
        title="Faulty plot"
        summary="Faulty plot summary"
        dataTable={{ caption: "Faulty data", headers: ["A"], rows: [["1"]] }}
        render={healthyRender}
      />,
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByTestId("recovered-dot")).toBeInTheDocument();
  });

  it("emits dev-only console.warn when summary or dataTable is missing and stays silent in production", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "development";
      const { unmount } = render(<D3Chart title="Undocumented chart" render={() => {}} />);

      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("summary"));
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("dataTable"));
      unmount();

      warnSpy.mockClear();
      process.env.NODE_ENV = "production";
      render(<D3Chart title="Prod chart" render={() => {}} />);
      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = prevEnv;
      warnSpy.mockRestore();
    }
  });

  it("renders safely with react-dom/server renderToString (SSR)", () => {
    const html = renderToString(
      <D3Chart
        title="SSR chart"
        summary="Server rendered summary"
        dataTable={{ caption: "SSR data", headers: ["Metric", "Value"], rows: [["Latency", "42ms"]] }}
        render={() => {}}
      />,
    );

    expect(html).toContain("SSR chart");
    expect(html).toContain("Server rendered summary");
    expect(html).toContain("<svg");
  });
});
