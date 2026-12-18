import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KalaaProvider, messagesHi } from "../../index";
import { AreaChart } from "../../d3";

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

    fireEvent.keyDown(firstPoint, { key: "ArrowRight" });
    fireEvent.keyDown(firstPoint, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show data" }));
    expect(screen.getByRole("table", { name: "Weekly requests data" })).toBeInTheDocument();
  });

  it("supports single-series numeric x with step curve and empty state", () => {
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

  it("groups more than 8 categorical series into Other with distinct chart-1..8 colours and i18n", () => {
    const tenSeries = Array.from({ length: 10 }, (_, idx) => ({
      id: `s-${idx + 1}`,
      label: `Region ${idx + 1}`,
      data: [
        { x: 1, y: (idx + 1) * 10 },
        { x: 2, y: (idx + 1) * 12 },
      ],
    }));

    const { container, rerender } = render(<AreaChart title="Regional traffic" series={tenSeries} stacked />);

    const legend = screen.getByRole("list", { name: "Chart legend" });
    const legendItems = within(legend).getAllByRole("listitem");
    expect(legendItems).toHaveLength(8);
    expect(legend).toHaveTextContent("Region 7");
    expect(legend).toHaveTextContent("Other");
    expect(legend).not.toHaveTextContent("Region 8");

    // 8 distinct line strokes (--kalaa-chart-1..8)
    const strokes = Array.from(container.querySelectorAll(".kl-d3-area__line")).map((el) =>
      el.getAttribute("stroke"),
    );
    expect(strokes).toHaveLength(8);
    expect(new Set(strokes).size).toBe(8);
    expect(strokes[7]).toBe("var(--kalaa-chart-8)");

    // Localises "Other" in Hindi
    rerender(
      <KalaaProvider locale="hi" dir="ltr" messages={messagesHi}>
        <AreaChart title="क्षेत्रीय ट्रैफ़िक" series={tenSeries} stacked />
      </KalaaProvider>,
    );
    expect(screen.getByRole("list", { name: "चार्ट की संकेतिका" })).toHaveTextContent("अन्य");
  });
});
