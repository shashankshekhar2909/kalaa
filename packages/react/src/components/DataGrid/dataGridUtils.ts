import type { ReactNode } from "react";

export type DataGridAlign = "start" | "end" | "center";
export type DataGridPin = "start" | "end";
export type DataGridSortDirection = "asc" | "desc";

export type DataGridSortEntry = {
  /** Column `id` being sorted. */
  id: string;
  /** Sort direction: `"asc"` or `"desc"`. */
  direction: DataGridSortDirection;
};

export type DataGridColumn<Row> = {
  /** Unique column identifier. */
  id: string;
  /** Column header content. */
  header: ReactNode;
  /** Plain-text label used in accessible sort/status announcements when `header` is not a string. */
  headerLabel?: string;
  /** Property key or function that extracts the cell's raw value for display, searching and sorting. */
  accessor?: keyof Row | ((row: Row) => unknown);
  /** Custom cell renderer. Defaults to rendering the accessed value. */
  cell?: (row: Row) => ReactNode;
  /** Enable sorting on this column. Also enabled automatically when `sortFn` is provided. */
  sortable?: boolean;
  /** Custom comparator for sorting rows by this column. */
  sortFn?: (left: Row, right: Row) => number;
  /** Include this column in default global search. Defaults to `true` when `accessor` produces a string or number. */
  searchable?: boolean;
  /** Explicit column width (number in px or CSS length). */
  width?: number | string;
  /** Minimum column width (number in px or CSS length). */
  minWidth?: number | string;
  /** Logical horizontal alignment of header and cell content. */
  align?: DataGridAlign;
  /** Pin this column to the inline-start or inline-end edge while scrolling horizontally. */
  pin?: DataGridPin;
};

export type DataGridFilterFn<Row> = (
  row: Row,
  query: string,
  columns: readonly DataGridColumn<Row>[],
) => boolean;

export type PaginateResult<Row> = {
  /** Rows for the active page. */
  rows: Row[];
  /** Clamped 1-based current page. */
  page: number;
  /** Total number of pages (0 when there are no rows). */
  pageCount: number;
  /** Total number of rows across all pages. */
  total: number;
  /** 1-based index of the first item on the current page (0 when empty). */
  start: number;
  /** 1-based index of the last item on the current page (0 when empty). */
  end: number;
};

const nonAsciiPattern = /[^\u0000-\u007f]/;
const diacriticMarksPattern = /[\u0300-\u036f]/g;
const defaultCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** Normalises text for case- and diacritic-insensitive matching. */
export function normalizeSearchText(value: string): string {
  if (!nonAsciiPattern.test(value)) {
    return value.toLowerCase();
  }
  return value.normalize("NFD").replace(diacriticMarksPattern, "").toLowerCase();
}

/** Extracts a column's raw value from a row via its `accessor`. */
export function getColumnValue<Row>(row: Row, column: DataGridColumn<Row>): unknown {
  if (column.accessor === undefined) return undefined;
  if (typeof column.accessor === "function") {
    return column.accessor(row);
  }
  return row[column.accessor];
}

/** Filters rows using case- and diacritic-insensitive matching across searchable columns, or a custom `filterFn`. */
export function filterRows<Row>(
  rows: readonly Row[],
  columns: readonly DataGridColumn<Row>[],
  query: string,
  filterFn?: DataGridFilterFn<Row>,
): Row[] {
  const trimmed = query.trim();
  if (!trimmed) return [...rows];

  if (filterFn) {
    return rows.filter((row) => filterFn(row, trimmed, columns));
  }

  const normalizedQuery = normalizeSearchText(trimmed);
  const searchableColumns = columns.filter(
    (column) => column.searchable !== false && column.accessor !== undefined,
  );

  if (searchableColumns.length === 0) return [];

  return rows.filter((row) => {
    for (let i = 0; i < searchableColumns.length; i++) {
      const value = getColumnValue(row, searchableColumns[i]);
      if (typeof value === "string") {
        if (normalizeSearchText(value).includes(normalizedQuery)) return true;
      } else if (typeof value === "number" && !Number.isNaN(value)) {
        if (String(value).toLowerCase().includes(normalizedQuery)) return true;
      }
    }
    return false;
  });
}

function compareValues(left: unknown, right: unknown): number {
  const leftEmpty = left === null || left === undefined || left === "";
  const rightEmpty = right === null || right === undefined || right === "";
  if (leftEmpty && rightEmpty) return 0;
  if (leftEmpty) return 1;
  if (rightEmpty) return -1;

  if (typeof left === "number" && typeof right === "number") {
    const leftNaN = Number.isNaN(left);
    const rightNaN = Number.isNaN(right);
    if (leftNaN && rightNaN) return 0;
    if (leftNaN) return 1;
    if (rightNaN) return -1;
    return left - right;
  }

  if (left instanceof Date && right instanceof Date) {
    return left.getTime() - right.getTime();
  }

  if (typeof left === "boolean" && typeof right === "boolean") {
    return Number(left) - Number(right);
  }

  return defaultCollator.compare(String(left), String(right));
}

/** Performs a stable single- or multi-column sort without mutating the input array. */
export function sortRows<Row>(
  rows: readonly Row[],
  columns: readonly DataGridColumn<Row>[],
  sort: readonly DataGridSortEntry[],
): Row[] {
  if (sort.length === 0 || rows.length <= 1) return [...rows];

  const columnMap = new Map<string, DataGridColumn<Row>>();
  for (const column of columns) {
    columnMap.set(column.id, column);
  }

  const activeEntries = sort
    .map((entry) => {
      const column = columnMap.get(entry.id);
      if (!column) return null;
      return { entry, column };
    })
    .filter((item): item is { entry: DataGridSortEntry; column: DataGridColumn<Row> } => item !== null);

  if (activeEntries.length === 0) return [...rows];

  return [...rows].sort((left, right) => {
    for (let i = 0; i < activeEntries.length; i++) {
      const { entry, column } = activeEntries[i];
      let diff = 0;
      if (column.sortFn) {
        diff = column.sortFn(left, right);
      } else if (column.accessor !== undefined) {
        diff = compareValues(getColumnValue(left, column), getColumnValue(right, column));
      }
      if (diff !== 0) {
        return entry.direction === "desc" ? -diff : diff;
      }
    }
    return 0;
  });
}

/** Slices a row list into a 1-based page with clamped bounds and display range metadata. */
export function paginate<Row>(rows: readonly Row[], page: number, pageSize: number): PaginateResult<Row> {
  const total = rows.length;
  const safePageSize = Math.max(1, Math.floor(Number.isFinite(pageSize) ? pageSize : 1));
  const pageCount = total === 0 ? 0 : Math.ceil(total / safePageSize);
  const requestedPage = Math.floor(Number.isFinite(page) ? page : 1);
  const currentPage = pageCount === 0 ? 1 : Math.max(1, Math.min(requestedPage, pageCount));
  const startIndex = pageCount === 0 ? 0 : (currentPage - 1) * safePageSize;
  const endIndex = pageCount === 0 ? 0 : Math.min(startIndex + safePageSize, total);

  return {
    rows: rows.slice(startIndex, endIndex),
    page: currentPage,
    pageCount,
    total,
    start: total === 0 ? 0 : startIndex + 1,
    end: endIndex,
  };
}

/** Cycles a sort list on header activation (`asc -> desc -> none`), supporting multi-sort when `multi` is true. */
export function toggleSort(
  current: readonly DataGridSortEntry[],
  columnId: string,
  multi: boolean,
): DataGridSortEntry[] {
  const existingIndex = current.findIndex((entry) => entry.id === columnId);

  if (!multi) {
    if (existingIndex === -1) return [{ id: columnId, direction: "asc" }];
    const existing = current[existingIndex];
    if (existing.direction === "asc") return [{ id: columnId, direction: "desc" }];
    return [];
  }

  if (existingIndex === -1) {
    return [...current, { id: columnId, direction: "asc" }];
  }

  const existing = current[existingIndex];
  if (existing.direction === "asc") {
    return current.map((entry, idx) => (idx === existingIndex ? { ...entry, direction: "desc" } : entry));
  }

  return current.filter((_, idx) => idx !== existingIndex);
}
