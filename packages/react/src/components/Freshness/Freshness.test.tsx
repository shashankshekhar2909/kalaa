import { act, render, renderHook, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KalaaProvider } from "../../i18n/KalaaProvider";
import { messagesHi } from "../../i18n/messages.hi";
import { ChartFrame } from "../charts/ChartFrame";
import { Sparkline } from "../charts/Sparkline";
import { StatTrend } from "../charts/StatTrend";
import { AreaChart } from "../d3/AreaChart";
import { D3Chart } from "../d3/D3Chart";
import { DataGrid } from "../DataGrid/DataGrid";
import { DataTable } from "../DataTable/DataTable";
import { Stat } from "../Stat/Stat";
import { Table } from "../Table/Table";
import { Freshness, useFreshness, type Provenance } from "./Freshness";

afterEach(() => {
  vi.useRealTimers();
});

describe("useFreshness", () => {
  it("evaluates fresh, transitions to stale on a single scheduled timer, and uses 15 min default", () => {
    vi.useFakeTimers();
    const baseTime = new Date(2026, 11, 23, 14, 0, 0).getTime();
    vi.setSystemTime(baseTime);

    const wrapper = ({ children }: PropsWithChildren) => (
      <KalaaProvider now={() => Date.now()}>{children}</KalaaProvider>
    );

    const { result } = renderHook(() => useFreshness({ asOf: baseTime }), { wrapper });
    expect(result.current).toEqual({ state: "fresh", ageMs: 0 });
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(14 * 60 * 1000);
    });
    // Still fresh; no per-second interval should have fired early.
    expect(result.current.state).toBe("fresh");
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(result.current.state).toBe("stale");
    expect(result.current.ageMs).toBe(15 * 60 * 1000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("handles Date, ISO string, epoch number, custom staleAfterMs and invalid/missing values", () => {
    const nowMs = new Date("2026-12-23T14:10:00.000Z").getTime();
    const wrapper = ({ children }: PropsWithChildren) => (
      <KalaaProvider now={() => nowMs}>{children}</KalaaProvider>
    );

    const fromDate = renderHook(
      () => useFreshness({ asOf: new Date("2026-12-23T14:05:00.000Z"), staleAfterMs: 10 * 60 * 1000 }),
      { wrapper },
    );
    expect(fromDate.result.current).toEqual({ state: "fresh", ageMs: 5 * 60 * 1000 });

    const fromString = renderHook(
      () => useFreshness({ asOf: "2026-12-23T14:00:00.000Z", staleAfterMs: 5 * 60 * 1000 }),
      { wrapper },
    );
    expect(fromString.result.current).toEqual({ state: "stale", ageMs: 10 * 60 * 1000 });

    const missing = renderHook(() => useFreshness(undefined), { wrapper });
    expect(missing.result.current).toEqual({ state: "unknown", ageMs: null });

    const invalidStr = renderHook(() => useFreshness({ asOf: "not-a-date" }), { wrapper });
    expect(invalidStr.result.current).toEqual({ state: "unknown", ageMs: null });

    const invalidDate = renderHook(() => useFreshness({ asOf: new Date("invalid") }), { wrapper });
    expect(invalidDate.result.current).toEqual({ state: "unknown", ageMs: null });

    const nanNumber = renderHook(() => useFreshness({ asOf: Number.NaN }), { wrapper });
    expect(nanNumber.result.current).toEqual({ state: "unknown", ageMs: null });
  });
});

describe("Freshness", () => {
  it("renders formatted <time dateTime> with source in English and transitions to stale with one polite announcement", () => {
    vi.useFakeTimers();
    const asOf = new Date(2026, 11, 23, 14, 2, 0);
    vi.setSystemTime(new Date(2026, 11, 23, 14, 5, 0));

    const expectedTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(
      asOf,
    );

    const { container, rerender } = render(
      <KalaaProvider locale="en-GB" now={() => Date.now()}>
        <Freshness provenance={{ asOf, source: "Prometheus", staleAfterMs: 5 * 60 * 1000 }} />
      </KalaaProvider>,
    );

    const timeEl = container.querySelector("time");
    expect(timeEl).toHaveAttribute("dateTime", asOf.toISOString());
    expect(timeEl).toHaveTextContent(expectedTime);
    expect(container.textContent).toContain(`As of ${expectedTime} · Prometheus`);
    expect(screen.queryByText("Stale")).not.toBeInTheDocument();

    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toHaveTextContent("");

    // Advance past staleAfterMs (2 minutes remaining)
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000);
    });

    expect(screen.getByText("Stale")).toBeInTheDocument();
    expect(container.querySelector(".kl-freshness__badge svg")).toBeInTheDocument();
    expect(liveRegion).toHaveTextContent(`Stale: As of ${expectedTime} · Prometheus`);

    // Re-rendering while still stale does not trigger extra live-region changes
    rerender(
      <KalaaProvider locale="en-GB" now={() => Date.now()}>
        <Freshness
          provenance={{ asOf, source: "Prometheus", staleAfterMs: 5 * 60 * 1000 }}
          className="extra"
        />
      </KalaaProvider>,
    );
    expect(container.querySelector(".kl-freshness")).toHaveClass("extra", "kl-freshness--stale");
    expect(liveRegion).toHaveTextContent(`Stale: As of ${expectedTime} · Prometheus`);
  });

  it("does not announce in the live region on initial mount when already stale", () => {
    const asOf = new Date(2026, 11, 23, 13, 0, 0);
    const now = new Date(2026, 11, 23, 14, 0, 0).getTime();

    const { container } = render(
      <KalaaProvider locale="en-GB" now={() => now}>
        <Freshness provenance={{ asOf, source: "Prometheus" }} />
      </KalaaProvider>,
    );

    expect(screen.getByText("Stale")).toBeInTheDocument();
    const liveRegion = container.querySelector('[aria-live="polite"]');
    expect(liveRegion).toHaveTextContent("");
  });

  it("renders unknown state for missing or invalid timestamps", () => {
    const { container, rerender } = render(<Freshness />);
    expect(screen.getByText("No timestamp")).toBeInTheDocument();
    expect(container.querySelector("time")).toBeNull();

    rerender(<Freshness provenance={{ asOf: "invalid-date", source: "Prometheus" }} />);
    expect(screen.getByText("No timestamp")).toBeInTheDocument();
    expect(container.textContent).toContain("· Prometheus");
    expect(container.querySelector("time")).toBeNull();
  });

  it("formats timestamps and labels for Hindi locale and RTL direction", () => {
    const asOf = new Date(2026, 11, 23, 13, 30, 0);
    const now = new Date(2026, 11, 23, 14, 5, 0).getTime();
    const expectedHiTime = new Intl.DateTimeFormat("hi", { hour: "2-digit", minute: "2-digit" }).format(asOf);

    const { container } = render(
      <KalaaProvider locale="hi" dir="rtl" asRoot messages={messagesHi} now={() => now}>
        <Freshness provenance={{ asOf, source: "Prometheus" }} />
      </KalaaProvider>,
    );

    expect(container.firstChild).toHaveAttribute("dir", "rtl");
    expect(container.firstChild).toHaveAttribute("lang", "hi");
    expect(container.querySelector("time")).toHaveTextContent(expectedHiTime);
    expect(container.textContent).toContain(`${expectedHiTime} तक · Prometheus`);
    expect(screen.getByText("पुराना")).toBeInTheDocument();
  });
});

describe("Component provenance integration", () => {
  const now = new Date(2026, 11, 23, 14, 5, 0).getTime();
  const provenance: Provenance = {
    asOf: new Date(2026, 11, 23, 14, 2, 0),
    source: "Prometheus",
  };

  function wrap(ui: ReactElement) {
    return render(
      <KalaaProvider locale="en-GB" now={() => now}>
        {ui}
      </KalaaProvider>,
    );
  }

  it("renders provenance below help on Stat and leaves DOM untouched when omitted", () => {
    const { container, rerender } = wrap(
      <Stat label="Throughput" value="1,280/s" help="5-minute average" provenance={provenance} />,
    );
    const help = container.querySelector(".kl-stat__help");
    const freshness = container.querySelector(".kl-stat__freshness");
    expect(help).toBeInTheDocument();
    expect(freshness).toBeInTheDocument();
    expect(help!.compareDocumentPosition(freshness!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    rerender(
      <KalaaProvider locale="en-GB" now={() => now}>
        <Stat label="Throughput" value="1,280/s" help="5-minute average" />
      </KalaaProvider>,
    );
    expect(container.querySelector(".kl-freshness")).toBeNull();
  });

  it("renders provenance on StatTrend, Sparkline, ChartFrame, D3Chart and AreaChart", () => {
    const { container } = wrap(
      <div>
        <StatTrend label="Imports" value="420" delta="+5%" trend="up" provenance={provenance} />
        <Sparkline label="Latency" data={[12, 14, 13, 16]} provenance={provenance} />
        <ChartFrame title="Orders" provenance={provenance}>
          <div>Chart body</div>
        </ChartFrame>
        <D3Chart title="Custom D3" render={() => {}} summary="Summary" provenance={provenance} />
        <AreaChart
          title="Ingestion"
          data={[
            { x: 1, y: 10 },
            { x: 2, y: 20 },
          ]}
          provenance={provenance}
        />
      </div>,
    );

    expect(container.querySelectorAll(".kl-freshness")).toHaveLength(5);
  });

  it("keeps Sparkline as a bare svg when provenance is omitted", () => {
    const { container } = wrap(<Sparkline label="Latency" data={[1, 2, 3]} />);
    expect(container.firstChild?.nodeName.toLowerCase()).toBe("svg");
  });

  it("renders provenance in Table, DataTable and DataGrid footers", () => {
    type Item = { id: string; name: string };
    const rows: Item[] = [{ id: "1", name: "Alpha" }];

    const { container } = wrap(
      <div>
        <Table caption="Simple table" provenance={provenance}>
          <tbody>
            <tr>
              <td>Alpha</td>
            </tr>
          </tbody>
        </Table>
        <DataTable
          caption="Editable records"
          rows={rows}
          columns={[{ id: "name", label: "Name", render: (r) => r.name }]}
          getRowId={(r) => r.id}
          newRow={() => ({ id: "2", name: "" })}
          onCreate={() => {}}
          onUpdate={() => {}}
          onDelete={() => {}}
          provenance={provenance}
        />
        <DataGrid
          caption="Grid records"
          rows={rows}
          columns={[{ id: "name", header: "Name", accessor: "name" }]}
          paginated
          provenance={provenance}
        />
      </div>,
    );

    expect(container.querySelectorAll(".kl-freshness")).toHaveLength(3);
    expect(container.querySelector(".kl-data-grid__footer-bar .kl-freshness")).toBeInTheDocument();
    expect(container.querySelector(".kl-data-grid__footer-bar nav")).toBeInTheDocument();
  });
});
