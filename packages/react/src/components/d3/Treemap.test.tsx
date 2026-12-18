import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Treemap, type TreemapNode } from "../../d3";

const tree: TreemapNode = {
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

describe("Treemap", () => {
  it("renders squarified tiles, drills down on click, navigates back via breadcrumbs, and shows data table", () => {
    const onNodeClick = vi.fn();
    render(<Treemap title="Cloud spend" data={tree} onNodeClick={onNodeClick} />);

    expect(screen.getByRole("img", { name: /Cloud spend \(treemap showing Spend/i })).toBeInTheDocument();

    const appTile = screen.getByRole("button", { name: /Compute — App clusters: 400/i });
    fireEvent.focus(appTile);
    expect(screen.getByRole("tooltip")).toHaveTextContent("App clusters");

    fireEvent.click(appTile);
    expect(onNodeClick).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Spend" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Up one level" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Database/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Spend" }));
    expect(screen.getByRole("button", { name: /Storage — Database: 300/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show data" }));
    expect(screen.getByRole("table", { name: "Cloud spend data" })).toBeInTheDocument();
  });

  it("supports Backspace to step up a level when zoomed and Escape to dismiss tooltip", () => {
    render(<Treemap title="Cloud spend" data={tree} />);

    // Focus tile -> Escape dismisses tooltip
    const appTile = screen.getByRole("button", { name: /Compute — App clusters: 400/i });
    fireEvent.focus(appTile);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();

    fireEvent.keyDown(appTile, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    // Enter zooms into Compute branch
    fireEvent.keyDown(appTile, { key: "Enter" });
    expect(screen.getByRole("button", { name: "Up one level" })).toBeInTheDocument();
    const zoomedTile = screen.getByRole("button", { name: /App clusters: 400/i });

    // Backspace steps back up to root
    fireEvent.keyDown(zoomedTile, { key: "Backspace" });
    expect(screen.queryByRole("button", { name: "Up one level" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Storage — Database: 300/i })).toBeInTheDocument();
  });

  it("renders empty state when data is null", () => {
    render(<Treemap title="Empty treemap" data={null} />);
    expect(screen.getByText("No data available")).toBeInTheDocument();
  });
});
