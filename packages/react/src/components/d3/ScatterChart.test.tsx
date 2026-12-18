import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { KalaaProvider, messagesHi } from "../../index";
import { ScatterChart } from "../../d3";

const points = [
  { id: "svc-a", label: "Auth", latency: 18, errors: 0.1, rps: 1200, group: "Edge" },
  { id: "svc-b", label: "Catalog", latency: 45, errors: 0.3, rps: 850, group: "Core" },
  { id: "svc-c", label: "Import", latency: 120, errors: 0.9, rps: 210, group: "Batch" },
];

describe("ScatterChart", () => {
  it("renders bubbles, legend, tooltips, onPointClick, and data table", () => {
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

    const authBtn = screen.getByRole("button", { name: /Auth: Latency 18, Errors 0.1, RPS 1,200/i });
    fireEvent.focus(authBtn);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Auth");

    fireEvent.keyDown(authBtn, { key: "Enter" });
    expect(onPointClick).toHaveBeenCalledWith(points[0], 0);

    fireEvent.click(screen.getByRole("button", { name: "Show data" }));
    expect(screen.getByRole("table", { name: "Service latency data" })).toBeInTheDocument();
  });

  it("supports toolbar zoom buttons and keyboard zoom shortcuts (+, -, 0)", () => {
    render(
      <ScatterChart
        title="Zoomable scatter"
        data={points}
        x="latency"
        y="errors"
        series="group"
        pointLabel="label"
      />,
    );

    const resetBtn = screen.getByRole("button", { name: "Reset zoom" });
    expect(resetBtn).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(resetBtn).not.toBeDisabled();
    fireEvent.click(resetBtn);
    expect(resetBtn).toBeDisabled();

    const authBtn = screen.getByRole("button", { name: /Auth/i });
    fireEvent.keyDown(authBtn, { key: "+" });
    expect(resetBtn).not.toBeDisabled();
    fireEvent.keyDown(authBtn, { key: "0" });
    expect(resetBtn).toBeDisabled();
  });

  it("ignores plain wheel events so the page scrolls, and zooms on Ctrl/Meta+wheel", () => {
    render(
      <ScatterChart
        title="Wheel filter scatter"
        data={points}
        x="latency"
        y="errors"
        series="group"
        pointLabel="label"
      />,
    );

    const svg = screen.getByRole("img", { name: /Wheel filter scatter/i });
    const resetBtn = screen.getByRole("button", { name: "Reset zoom" });
    expect(resetBtn).toBeDisabled();

    // Plain wheel event is NOT prevented and does NOT zoom
    const plainWheel = new WheelEvent("wheel", { deltaY: -120, bubbles: true, cancelable: true });
    act(() => {
      svg.dispatchEvent(plainWheel);
    });
    expect(plainWheel.defaultPrevented).toBe(false);
    expect(resetBtn).toBeDisabled();

    // Ctrl+wheel zooms and prevents default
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

    // Reset and verify Meta+wheel also zooms
    fireEvent.click(resetBtn);
    expect(resetBtn).toBeDisabled();
    const metaWheel = new WheelEvent("wheel", {
      deltaY: -120,
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      svg.dispatchEvent(metaWheel);
    });
    expect(metaWheel.defaultPrevented).toBe(true);
    expect(resetBtn).not.toBeDisabled();
  });

  it("groups more than 8 categorical series into Other in legend and colours with i18n", () => {
    const tenSeriesData = Array.from({ length: 10 }, (_, idx) => ({
      id: `p-${idx + 1}`,
      label: `Node ${idx + 1}`,
      x: (idx + 1) * 10,
      y: (idx + 1) * 5,
      series: `Group ${idx + 1}`,
    }));

    const { rerender } = render(
      <ScatterChart title="Many groups" data={tenSeriesData} x="x" y="y" series="series" />,
    );

    const legend = screen.getByRole("list", { name: "Chart legend" });
    const items = within(legend).getAllByRole("listitem");
    expect(items).toHaveLength(8);
    expect(legend).toHaveTextContent("Group 7");
    expect(legend).toHaveTextContent("Other");
    expect(legend).not.toHaveTextContent("Group 8");

    rerender(
      <KalaaProvider locale="hi" dir="ltr" messages={messagesHi}>
        <ScatterChart title="कई समूह" data={tenSeriesData} x="x" y="y" series="series" />
      </KalaaProvider>,
    );
    expect(screen.getByRole("list", { name: "चार्ट की संकेतिका" })).toHaveTextContent("अन्य");
  });

  it("renders empty state when data is empty", () => {
    render(<ScatterChart title="Empty scatter" data={[]} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
  });
});
