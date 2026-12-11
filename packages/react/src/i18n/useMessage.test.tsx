import { render, renderHook, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { expect, it, vi } from "vitest";
import { BarChart, Dialog, KalaaProvider, Pagination, Spinner, useDirection, useMessage } from "../index";

it("prefers an explicit component label over the adapter and the catalog", () => {
  const t = vi.fn(() => "From adapter");
  render(
    <KalaaProvider t={t} messages={{ "spinner.loading": "From catalog" }}>
      <Spinner label="From component" />
    </KalaaProvider>,
  );

  expect(screen.getByRole("status")).toHaveTextContent("From component");
  expect(t).not.toHaveBeenCalled();
});

it("uses the adapter ahead of provider messages and passes through values", () => {
  const values = { page: 2, pageCount: 5 };
  const t = vi.fn(() => "2 sur 5");
  const wrapper = ({ children }: PropsWithChildren) => (
    <KalaaProvider t={t} messages={{ "pagination.page": "Page {page} sur {pageCount}" }}>
      {children}
    </KalaaProvider>
  );

  const { result } = renderHook(() => useMessage("pagination.page", values), { wrapper });

  expect(result.current).toBe("2 sur 5");
  expect(t).toHaveBeenCalledWith("pagination.page", values);
});

it("interpolates English defaults", () => {
  const { result } = renderHook(() => useMessage("pagination.page", { page: 2, pageCount: 5 }));

  expect(result.current).toBe("Page 2 of 5");
});

it("interpolates a single provider override and keeps English for the other keys", () => {
  const { container } = render(
    <KalaaProvider locale="fr" dir="rtl" messages={{ "pagination.page": "{page} sur {pageCount}" }}>
      <Pagination page={2} pageCount={5} onPageChange={() => {}} />
    </KalaaProvider>,
  );

  const pagination = screen.getByRole("navigation", { name: "Pagination" });
  expect(container.firstChild).toBe(pagination);
  expect(pagination).not.toHaveAttribute("dir");
  expect(pagination).not.toHaveAttribute("lang");
  expect(screen.getByRole("status")).toHaveTextContent("2 sur 5");
  expect(screen.getByRole("button", { name: "Previous" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
});

it("interpolates chart values into localized data-point labels", () => {
  render(
    <KalaaProvider messages={{ "chart.point": "{series} : {value} en {category}" }}>
      <BarChart categories={["mai"]} series={[{ label: "Ventes", data: [12] }]} />
    </KalaaProvider>,
  );

  expect(screen.getByRole("button", { name: "Ventes : 12 en mai" })).toBeInTheDocument();
});

it("defaults to LTR and exposes direction without adding a DOM wrapper", () => {
  const { result } = renderHook(() => useDirection());
  expect(result.current).toBe("ltr");

  function Direction() {
    return <output>{useDirection()}</output>;
  }

  const { container } = render(
    <KalaaProvider dir="rtl">
      <Direction />
    </KalaaProvider>,
  );
  expect(container.firstChild).toHaveTextContent("rtl");
  expect(container.firstChild).toBe(screen.getByText("rtl"));
});

it("sets direction and language on the opt-in root and passes direction to portals", () => {
  const { container } = render(
    <KalaaProvider asRoot dir="rtl" locale="ar">
      <Dialog defaultOpen title="Settings" />
    </KalaaProvider>,
  );

  expect(container.firstChild).toHaveAttribute("dir", "rtl");
  expect(container.firstChild).toHaveAttribute("lang", "ar");
  const dialog = screen.getByRole("dialog");
  expect(container).not.toContainElement(dialog);
  expect(dialog.closest("[dir]")).toHaveAttribute("dir", "rtl");
});

it("sets only the supplied root attributes", () => {
  const { container } = render(
    <KalaaProvider asRoot locale="hi">
      {null}
    </KalaaProvider>,
  );
  expect(container.firstChild).toHaveAttribute("lang", "hi");
  expect(container.firstChild).not.toHaveAttribute("dir");
});
