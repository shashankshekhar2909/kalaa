import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";
import { Banner } from "../Banner/Banner";
import { Button } from "../Button/Button";
import { EmptyState } from "../EmptyState/EmptyState";
import { Freshness, type Provenance } from "../Freshness/Freshness";
import { Icon } from "../Icon/Icon";
import { Input } from "../Input/Input";
import { Popover } from "../Popover/Popover";
import { Select } from "../Select/Select";
import { Skeleton } from "../Skeleton/Skeleton";
import { Toolbar } from "../Toolbar/Toolbar";
import {
  filterRows,
  getColumnValue,
  paginate,
  sortRows,
  toggleSort,
  type DataGridColumn,
  type DataGridFilterFn,
  type DataGridSortEntry,
} from "./dataGridUtils";

export {
  filterRows,
  getColumnValue,
  normalizeSearchText,
  paginate,
  sortRows,
  toggleSort,
  type DataGridAlign,
  type DataGridColumn,
  type DataGridFilterFn,
  type DataGridPin,
  type DataGridSortDirection,
  type DataGridSortEntry,
  type PaginateResult,
} from "./dataGridUtils";

export type DataGridDensity = "comfortable" | "compact";
export type DataGridExpandMode = "multiple" | "single";

export type DataGridState = {
  search: string;
  sort: DataGridSortEntry[];
  page: number;
  pageSize: number;
  expandedIds: string[];
};

export type DataGridProps<Row = Record<string, unknown>> = Omit<ComponentPropsWithRef<"div">, "children"> & {
  /** Accessible table caption describing the dataset. */
  caption: ReactNode;
  /** Visually hide the caption while keeping it available to screen readers. */
  hideCaption?: boolean;
  /** Data rows to display (full dataset in client mode, or the current page in `manual` mode). */
  rows: readonly Row[];
  /** Column definitions controlling headers, cell rendering, search, sorting, alignment and pinning. */
  columns: readonly DataGridColumn<Row>[];
  /** Returns a stable unique ID for each row. Defaults to `row.id` when present, otherwise the row index. */
  getRowId?: (row: Row, index: number) => string;
  /** Plain-text label for each row used in expand/collapse button announcements. Defaults to `getRowId`. */
  getRowLabel?: (row: Row, index: number) => string;
  /** Show the global search input. */
  searchable?: boolean;
  /** Debounce delay in milliseconds before search input updates take effect. */
  searchDebounceMs?: number;
  /** Placeholder text for the global search input. */
  searchPlaceholder?: string;
  /** Accessible label for the global search input. */
  searchLabel?: string;
  /** Custom row filter predicate overriding the default case- and diacritic-insensitive search. */
  filterFn?: DataGridFilterFn<Row>;
  /** Controlled search query. */
  search?: string;
  /** Initial search query when uncontrolled. */
  defaultSearch?: string;
  /** Called when the active search query changes. */
  onSearchChange?: (search: string) => void;
  /** Allow multi-column sorting via Shift+click, Shift+Enter/Space on headers, or the toolbar Sort popover. */
  multiSort?: boolean;
  /** Controlled sort order entries. */
  sort?: readonly DataGridSortEntry[];
  /** Initial sort order entries when uncontrolled. */
  defaultSort?: readonly DataGridSortEntry[];
  /** Called when the sort order changes. */
  onSortChange?: (sort: DataGridSortEntry[]) => void;
  /** Enable pagination controls and client-side page slicing. */
  paginated?: boolean;
  /** Selectable rows-per-page options. */
  pageSizeOptions?: readonly number[];
  /** Controlled 1-based page number. */
  page?: number;
  /** Initial 1-based page number when uncontrolled. */
  defaultPage?: number;
  /** Called when the active page changes. */
  onPageChange?: (page: number) => void;
  /** Controlled rows per page. */
  pageSize?: number;
  /** Initial rows per page when uncontrolled. Defaults to the first entry in `pageSizeOptions`. */
  defaultPageSize?: number;
  /** Called when the page size changes. */
  onPageSizeChange?: (pageSize: number) => void;
  /** Renders expandable detail content below a row. Supplying this prop enables row expansion. */
  renderExpanded?: (row: Row) => ReactNode;
  /** Predicate controlling whether a specific row can be expanded. Defaults to all rows expandable. */
  canExpand?: (row: Row) => boolean;
  /** Allow multiple expanded rows at once (`"multiple"`) or only one (`"single"`). */
  expandMode?: DataGridExpandMode;
  /** Controlled list of expanded row IDs. */
  expandedIds?: readonly string[];
  /** Initial expanded row IDs when uncontrolled. */
  defaultExpandedIds?: readonly string[];
  /** Called when the set of expanded row IDs changes. */
  onExpandedIdsChange?: (expandedIds: string[]) => void;
  /** Called with the complete next state snapshot whenever search, sort, page, pageSize or expandedIds changes. */
  onStateChange?: (state: DataGridState) => void;
  /** Server-side mode: skips client-side filtering, sorting and pagination, rendering `rows` directly. */
  manual?: boolean;
  /** Total number of rows across all pages in `manual` mode. */
  rowCount?: number;
  /** Show skeleton placeholder rows and mark the grid busy. */
  loading?: boolean;
  /** Number of skeleton rows rendered while `loading` is true. */
  loadingRows?: number;
  /** Error message; when truthy, hides rows and displays an announced danger `Banner`. */
  error?: ReactNode;
  /** Heading for the error banner. Defaults to the localised error title. */
  errorTitle?: ReactNode;
  /** Optional retry callback; renders a Retry button inside the error banner when provided. */
  onRetry?: () => void;
  /** Title shown when the dataset is empty. */
  emptyTitle?: ReactNode;
  /** Description shown when the dataset is empty. */
  emptyDescription?: ReactNode;
  /** Action element shown in the empty state. */
  emptyAction?: ReactNode;
  /** Title shown when the active search matches no rows. */
  noResultsTitle?: ReactNode;
  /** Description shown when the active search matches no rows. */
  noResultsDescription?: ReactNode;
  /** Vertical spacing preset: `"comfortable"` (default) or `"compact"`. */
  density?: DataGridDensity;
  /** Apply subtle alternating backgrounds on data rows. */
  zebra?: boolean;
  /** Keep table column headers stuck at the top while scrolling vertically. */
  stickyHeader?: boolean;
  /** Maximum height of the scrollable table container (number in px or CSS length). */
  maxHeight?: number | string;
  /** Called when a data row is clicked (ignoring clicks on interactive elements inside cells). */
  onRowClick?: (
    row: Row,
    event: MouseEvent<HTMLTableRowElement> | KeyboardEvent<HTMLTableRowElement>,
  ) => void;
  /** Extra controls or actions rendered in the toolbar opposite the search box. */
  toolbar?: ReactNode;
  /** Accessible label for the keyboard-scrollable table region. */
  scrollLabel?: string;
  /** Optional data freshness and provenance metadata rendered in the grid footer next to pagination. */
  provenance?: Provenance;
};

const DEFAULT_PAGE_SIZE_OPTIONS: readonly number[] = [10, 25, 50, 100];
const EXPAND_COL_KEY = "__kl_expand__";
const EXPAND_COL_WIDTH = 44;

function defaultGetRowId<Row>(row: Row, index: number): string {
  if (row && typeof row === "object" && "id" in row) {
    const id = (row as { id?: unknown }).id;
    if (typeof id === "string" || typeof id === "number") {
      return String(id);
    }
  }
  return String(index);
}

function getColumnLabel<Row>(column: DataGridColumn<Row>): string {
  if (column.headerLabel) return column.headerLabel;
  if (typeof column.header === "string" && column.header.trim()) return column.header.trim();
  if (typeof column.header === "number") return String(column.header);
  return column.id;
}

function toCssLength(value?: number | string): string | undefined {
  if (value === undefined) return undefined;
  return typeof value === "number" ? `${value}px` : value;
}

function parsePixelFallback(width?: number | string): number {
  if (typeof width === "number" && Number.isFinite(width)) return width;
  if (typeof width === "string" && width.endsWith("px")) {
    const parsed = Number.parseFloat(width);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function isInteractiveTarget(target: EventTarget | null, boundary: HTMLElement): boolean {
  if (!(target instanceof Element)) return false;
  const interactive = target.closest(
    "button, a, input, select, textarea, summary, [role='button'], [role='link'], [role='checkbox'], [role='switch'], [contenteditable='true']",
  );
  return interactive !== null && interactive !== boundary;
}

function FirstPageGlyph() {
  return (
    <svg
      className="kl-icon kl-icon--sm kl-data-grid__dir-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 6v12M18 6l-6 6 6 6M12 6l-6 6 6 6" />
    </svg>
  );
}

function LastPageGlyph() {
  return (
    <svg
      className="kl-icon kl-icon--sm kl-data-grid__dir-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M18 6v12M6 6l6 6-6 6M12 6l6 6-6 6" />
    </svg>
  );
}

/**
 * Interactive data table supporting global search, single and Shift+click multi-column sorting,
 * pagination, expandable detail rows, sticky headers and logically pinned start/end columns.
 */
export function DataGrid<Row = Record<string, unknown>>({
  caption,
  hideCaption = false,
  rows,
  columns,
  getRowId = defaultGetRowId,
  getRowLabel,
  searchable = true,
  searchDebounceMs = 200,
  searchPlaceholder: explicitSearchPlaceholder,
  searchLabel: explicitSearchLabel,
  filterFn,
  search: controlledSearch,
  defaultSearch = "",
  onSearchChange,
  multiSort = true,
  sort: controlledSort,
  defaultSort = [],
  onSortChange,
  paginated = true,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  page: controlledPage,
  defaultPage = 1,
  onPageChange,
  pageSize: controlledPageSize,
  defaultPageSize,
  onPageSizeChange,
  renderExpanded,
  canExpand,
  expandMode = "multiple",
  expandedIds: controlledExpandedIds,
  defaultExpandedIds = [],
  onExpandedIdsChange,
  onStateChange,
  manual = false,
  rowCount,
  loading = false,
  loadingRows,
  error,
  errorTitle: explicitErrorTitle,
  onRetry,
  emptyTitle: explicitEmptyTitle,
  emptyDescription: explicitEmptyDescription,
  emptyAction,
  noResultsTitle: explicitNoResultsTitle,
  noResultsDescription: explicitNoResultsDescription,
  density = "comfortable",
  zebra = false,
  stickyHeader = true,
  maxHeight,
  onRowClick,
  toolbar,
  scrollLabel: explicitScrollLabel,
  provenance,
  className,
  ...props
}: DataGridProps<Row>) {
  const message = useMessages();
  const baseId = useId();

  // State: controlled or uncontrolled
  const [uncontrolledSearch, setUncontrolledSearch] = useState(defaultSearch);
  const activeSearch = controlledSearch !== undefined ? controlledSearch : uncontrolledSearch;

  const [inputValue, setInputValue] = useState(activeSearch);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [liveMessage, setLiveMessage] = useState("");
  const liveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback((text: string, immediate = false) => {
    if (liveTimerRef.current !== null) {
      clearTimeout(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    if (immediate) {
      setLiveMessage(text);
      return;
    }
    liveTimerRef.current = setTimeout(() => {
      liveTimerRef.current = null;
      setLiveMessage(text);
    }, 120);
  }, []);

  useEffect(() => {
    if (controlledSearch !== undefined) {
      if (debounceTimer.current !== null) {
        clearTimeout(debounceTimer.current);
        debounceTimer.current = null;
      }
      setInputValue(controlledSearch);
    }
  }, [controlledSearch]);

  useEffect(() => {
    return () => {
      if (debounceTimer.current !== null) {
        clearTimeout(debounceTimer.current);
      }
      if (liveTimerRef.current !== null) {
        clearTimeout(liveTimerRef.current);
      }
    };
  }, []);

  const [uncontrolledSort, setUncontrolledSort] = useState<DataGridSortEntry[]>(() => [...defaultSort]);
  const activeSort = useMemo(
    () => (controlledSort !== undefined ? [...controlledSort] : uncontrolledSort),
    [controlledSort, uncontrolledSort],
  );

  const initialPageSize = defaultPageSize ?? pageSizeOptions[0] ?? 10;
  const [uncontrolledPageSize, setUncontrolledPageSize] = useState(initialPageSize);
  const activePageSize = controlledPageSize !== undefined ? controlledPageSize : uncontrolledPageSize;

  const [uncontrolledPage, setUncontrolledPage] = useState(defaultPage);
  const activePage = controlledPage !== undefined ? controlledPage : uncontrolledPage;

  const [uncontrolledExpandedIds, setUncontrolledExpandedIds] = useState<string[]>(() => [
    ...defaultExpandedIds,
  ]);
  const activeExpandedIds = useMemo(
    () => (controlledExpandedIds !== undefined ? [...controlledExpandedIds] : uncontrolledExpandedIds),
    [controlledExpandedIds, uncontrolledExpandedIds],
  );
  const expandedSet = useMemo(() => new Set(activeExpandedIds), [activeExpandedIds]);

  // Ref for latest state so callbacks emit consistent snapshots
  const latestStateRef = useRef<DataGridState>({
    search: activeSearch,
    sort: activeSort,
    page: activePage,
    pageSize: activePageSize,
    expandedIds: activeExpandedIds,
  });
  latestStateRef.current = {
    search: activeSearch,
    sort: activeSort,
    page: activePage,
    pageSize: activePageSize,
    expandedIds: activeExpandedIds,
  };

  const emitState = useCallback(
    (patch: Partial<DataGridState>) => {
      if (!onStateChange) return;
      onStateChange({ ...latestStateRef.current, ...patch });
    },
    [onStateChange],
  );

  // Column ordering: start-pinned -> unpinned -> end-pinned
  const hasExpand = Boolean(renderExpanded);
  const { orderedColumns, hasStartPin, hasEndPin, lastStartPinKey, firstEndPinKey, pinExpandColumn } =
    useMemo(() => {
      const startCols = columns.filter((col) => col.pin === "start");
      const midCols = columns.filter((col) => !col.pin);
      const endCols = columns.filter((col) => col.pin === "end");
      const ordered = [...startCols, ...midCols, ...endCols];
      const pinExpand = hasExpand && startCols.length > 0;
      const lastStart = startCols.length > 0 ? startCols[startCols.length - 1].id : null;
      const firstEnd = endCols.length > 0 ? endCols[0].id : null;
      return {
        orderedColumns: ordered,
        hasStartPin: startCols.length > 0,
        hasEndPin: endCols.length > 0,
        lastStartPinKey: lastStart,
        firstEndPinKey: firstEnd,
        pinExpandColumn: pinExpand,
      };
    }, [columns, hasExpand]);

  // Memoised data pipeline (bypassed in manual mode)
  const filteredRows = useMemo(() => {
    if (manual) return rows as Row[];
    return filterRows(rows, columns, activeSearch, filterFn);
  }, [rows, columns, activeSearch, filterFn, manual]);

  const sortedRows = useMemo(() => {
    if (manual) return filteredRows;
    return sortRows(filteredRows, columns, activeSort);
  }, [filteredRows, columns, activeSort, manual]);

  const paginationInfo = useMemo(() => {
    if (manual) {
      const total = rowCount ?? rows.length;
      if (!paginated) {
        return {
          rows: rows as Row[],
          page: 1,
          pageCount: total > 0 ? 1 : 0,
          total,
          start: total > 0 ? 1 : 0,
          end: total,
        };
      }
      const safeSize = Math.max(1, Math.floor(activePageSize));
      const pageCount = total === 0 ? 0 : Math.ceil(total / safeSize);
      const currentPage = pageCount === 0 ? 1 : Math.max(1, Math.min(Math.floor(activePage), pageCount));
      const start = total === 0 ? 0 : (currentPage - 1) * safeSize + 1;
      const end = total === 0 ? 0 : Math.min(start + rows.length - 1, total);
      return {
        rows: rows as Row[],
        page: currentPage,
        pageCount,
        total,
        start,
        end: rows.length === 0 ? 0 : end,
      };
    }

    if (!paginated) {
      const total = sortedRows.length;
      return {
        rows: sortedRows,
        page: 1,
        pageCount: total > 0 ? 1 : 0,
        total,
        start: total > 0 ? 1 : 0,
        end: total,
      };
    }

    return paginate(sortedRows, activePage, activePageSize);
  }, [manual, rowCount, rows, paginated, activePageSize, activePage, sortedRows]);

  const visibleRows = paginationInfo.rows;

  // State mutation handlers
  const commitSearch = useCallback(
    (nextQuery: string) => {
      const prev = latestStateRef.current;
      if (controlledSearch === undefined) {
        setUncontrolledSearch(nextQuery);
      }
      const pageReset = prev.page !== 1;
      if (controlledPage === undefined && pageReset) {
        setUncontrolledPage(1);
      }
      onSearchChange?.(nextQuery);
      if (pageReset) {
        onPageChange?.(1);
      }
      emitState({ search: nextQuery, page: 1 });
    },
    [controlledSearch, controlledPage, onSearchChange, onPageChange, emitState],
  );

  const handleSearchInput = (nextValue: string) => {
    setInputValue(nextValue);
    if (debounceTimer.current !== null) {
      clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    if (searchDebounceMs <= 0) {
      commitSearch(nextValue);
    } else {
      debounceTimer.current = setTimeout(() => {
        debounceTimer.current = null;
        commitSearch(nextValue);
      }, searchDebounceMs);
    }
  };

  const handleClearSearch = () => {
    if (debounceTimer.current !== null) {
      clearTimeout(debounceTimer.current);
      debounceTimer.current = null;
    }
    setInputValue("");
    commitSearch("");
  };

  const sortableColumns = useMemo(
    () => orderedColumns.filter((col) => Boolean(col.sortable || col.sortFn)),
    [orderedColumns],
  );

  const columnLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const col of orderedColumns) {
      map.set(col.id, getColumnLabel(col));
    }
    return map;
  }, [orderedColumns]);

  const applySort = useCallback(
    (nextSort: DataGridSortEntry[]) => {
      if (controlledSort === undefined) {
        setUncontrolledSort(nextSort);
      }
      onSortChange?.(nextSort);
      emitState({ sort: nextSort });

      if (nextSort.length === 0) {
        announce(message("dataGrid.announcedSortCleared"));
      } else if (nextSort.length === 1) {
        const entry = nextSort[0];
        const colLabel = columnLabelMap.get(entry.id) ?? entry.id;
        const dirText = message(
          entry.direction === "asc" ? "dataGrid.sortAscending" : "dataGrid.sortDescending",
        );
        announce(message("dataGrid.announcedSort", { column: colLabel, direction: dirText }));
      } else {
        const summary = nextSort
          .map((entry) => {
            const colLabel = columnLabelMap.get(entry.id) ?? entry.id;
            const dirText = message(
              entry.direction === "asc" ? "dataGrid.sortAscending" : "dataGrid.sortDescending",
            );
            return `${colLabel} ${dirText}`;
          })
          .join(", ");
        announce(message("dataGrid.announcedSortMulti", { summary }));
      }
    },
    [controlledSort, onSortChange, emitState, announce, message, columnLabelMap],
  );

  const handleSort = (columnId: string, shiftKey: boolean) => {
    const nextSort = toggleSort(activeSort, columnId, multiSort && shiftKey);
    applySort(nextSort);
  };

  const handleAddSortColumn = (columnId: string) => {
    if (activeSort.some((entry) => entry.id === columnId)) return;
    applySort([...activeSort, { id: columnId, direction: "asc" }]);
  };

  const handleToggleSortDirection = (columnId: string) => {
    applySort(
      activeSort.map((entry) =>
        entry.id === columnId ? { ...entry, direction: entry.direction === "asc" ? "desc" : "asc" } : entry,
      ),
    );
  };

  const handleMoveSortEntry = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= activeSort.length) return;
    const next = [...activeSort];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    applySort(next);
  };

  const handleRemoveSortEntry = (columnId: string) => {
    applySort(activeSort.filter((entry) => entry.id !== columnId));
  };

  const handlePageChange = (nextPage: number) => {
    const clamped =
      paginationInfo.pageCount === 0 ? 1 : Math.max(1, Math.min(nextPage, paginationInfo.pageCount));
    if (clamped === paginationInfo.page) return;
    if (controlledPage === undefined) {
      setUncontrolledPage(clamped);
    }
    onPageChange?.(clamped);
    emitState({ page: clamped });
    if (paginationInfo.pageCount > 0) {
      announce(message("dataGrid.page", { page: clamped, pageCount: paginationInfo.pageCount }));
    }
  };

  const handlePageSizeChange = (nextValue: string | null) => {
    if (!nextValue) return;
    const parsed = Number.parseInt(nextValue, 10);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed === activePageSize) return;
    if (controlledPageSize === undefined) {
      setUncontrolledPageSize(parsed);
    }
    if (controlledPage === undefined) {
      setUncontrolledPage(1);
    }
    onPageSizeChange?.(parsed);
    if (activePage !== 1) {
      onPageChange?.(1);
    }
    emitState({ pageSize: parsed, page: 1 });
    const nextPageCount = paginationInfo.total === 0 ? 0 : Math.ceil(paginationInfo.total / parsed);
    if (nextPageCount > 0) {
      announce(message("dataGrid.page", { page: 1, pageCount: nextPageCount }));
    }
  };

  const setExpanded = (nextIds: string[]) => {
    if (controlledExpandedIds === undefined) {
      setUncontrolledExpandedIds(nextIds);
    }
    onExpandedIdsChange?.(nextIds);
    emitState({ expandedIds: nextIds });
  };

  const handleToggleRow = (rowId: string, rowLabel: string) => {
    const isOpen = expandedSet.has(rowId);
    if (expandMode === "single") {
      setExpanded(isOpen ? [] : [rowId]);
    } else {
      const nextIds = isOpen ? activeExpandedIds.filter((id) => id !== rowId) : [...activeExpandedIds, rowId];
      setExpanded(nextIds);
    }
    announce(
      message(isOpen ? "dataGrid.announcedRowCollapsed" : "dataGrid.announcedRowExpanded", {
        label: rowLabel,
      }),
    );
  };

  const expandableVisibleIds = useMemo(() => {
    if (!hasExpand) return [] as string[];
    const ids: string[] = [];
    for (let i = 0; i < visibleRows.length; i++) {
      const row = visibleRows[i];
      if (!canExpand || canExpand(row)) {
        ids.push(getRowId(row, i));
      }
    }
    return ids;
  }, [hasExpand, visibleRows, canExpand, getRowId]);

  const allVisibleExpanded =
    expandableVisibleIds.length > 0 && expandableVisibleIds.every((id) => expandedSet.has(id));

  const handleToggleAll = () => {
    if (expandMode !== "multiple" || expandableVisibleIds.length === 0) return;
    if (allVisibleExpanded) {
      const visibleSet = new Set(expandableVisibleIds);
      setExpanded(activeExpandedIds.filter((id) => !visibleSet.has(id)));
      announce(message("dataGrid.announcedAllCollapsed"));
    } else {
      const merged = new Set(activeExpandedIds);
      for (const id of expandableVisibleIds) merged.add(id);
      setExpanded([...merged]);
      announce(message("dataGrid.announcedAllExpanded"));
    }
  };

  // Sticky offset computation, scroll-padding metrics & horizontal scroll edge state
  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRowRef = useRef<HTMLTableRowElement>(null);
  const headerCellRefs = useRef<Map<string, HTMLTableCellElement>>(new Map());
  const [pinOffsets, setPinOffsets] = useState<Record<string, number>>({});
  const [scrollPadding, setScrollPadding] = useState({ start: 0, end: 0, top: 0 });
  const [scrollEdge, setScrollEdge] = useState({ start: false, end: false });
  const [viewportWidth, setViewportWidth] = useState<number>(0);

  const handleScrollContainerFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      const container = scrollRef.current;
      const target = event.target;
      if (!container || !(target instanceof HTMLElement) || target === container) return;

      const boxRect = container.getBoundingClientRect();
      const elRect = target.getBoundingClientRect();
      const isPinned = target.closest(".kl-data-grid__pinned") !== null;

      if (!isPinned && (scrollPadding.start > 0 || scrollPadding.end > 0)) {
        const isRtl =
          typeof window !== "undefined" &&
          typeof window.getComputedStyle === "function" &&
          window.getComputedStyle(container).direction === "rtl";
        const leftPad = isRtl ? scrollPadding.end : scrollPadding.start;
        const rightPad = isRtl ? scrollPadding.start : scrollPadding.end;
        const safeLeft = boxRect.left + leftPad;
        const safeRight = boxRect.right - rightPad;

        if (safeRight > safeLeft) {
          if (elRect.left < safeLeft) {
            container.scrollLeft -= safeLeft - elRect.left + 8;
          } else if (elRect.right > safeRight) {
            container.scrollLeft += elRect.right - safeRight + 8;
          }
        }
      }

      if (scrollPadding.top > 0 && target.closest("thead") === null) {
        const safeTop = boxRect.top + scrollPadding.top;
        if (elRect.top < safeTop) {
          container.scrollTop -= safeTop - elRect.top + 8;
        }
      }
    },
    [scrollPadding],
  );
  const setHeaderCellRef = useCallback(
    (key: string) => (node: HTMLTableCellElement | null) => {
      if (node) headerCellRefs.current.set(key, node);
      else headerCellRefs.current.delete(key);
    },
    [],
  );

  const measurePinOffsets = useCallback(() => {
    const next: Record<string, number> = {};
    let startAccum = 0;
    let endAccum = 0;

    if (hasStartPin || hasEndPin) {
      if (pinExpandColumn) {
        next[EXPAND_COL_KEY] = startAccum;
        const expandEl = headerCellRefs.current.get(EXPAND_COL_KEY);
        const measured = expandEl ? Math.round(expandEl.getBoundingClientRect().width) : 0;
        startAccum += measured > 0 ? measured : EXPAND_COL_WIDTH;
      }

      for (const col of orderedColumns) {
        if (col.pin !== "start") continue;
        next[col.id] = startAccum;
        const el = headerCellRefs.current.get(col.id);
        const measured = el ? Math.round(el.getBoundingClientRect().width) : 0;
        startAccum += measured > 0 ? measured : parsePixelFallback(col.width);
      }

      for (let i = orderedColumns.length - 1; i >= 0; i--) {
        const col = orderedColumns[i];
        if (col.pin !== "end") continue;
        next[col.id] = endAccum;
        const el = headerCellRefs.current.get(col.id);
        const measured = el ? Math.round(el.getBoundingClientRect().width) : 0;
        endAccum += measured > 0 ? measured : parsePixelFallback(col.width);
      }
    }

    const headerHeight =
      stickyHeader && headerRowRef.current
        ? Math.round(headerRowRef.current.getBoundingClientRect().height)
        : 0;

    setPinOffsets((prev) => {
      const prevKeys = Object.keys(prev);
      const nextKeys = Object.keys(next);
      if (prevKeys.length === nextKeys.length && nextKeys.every((key) => prev[key] === next[key])) {
        return prev;
      }
      return next;
    });

    setScrollPadding((prev) =>
      prev.start === startAccum && prev.end === endAccum && prev.top === headerHeight
        ? prev
        : { start: startAccum, end: endAccum, top: headerHeight },
    );
  }, [hasStartPin, hasEndPin, pinExpandColumn, orderedColumns, stickyHeader]);

  const updateScrollEdge = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const width = Math.round(el.clientWidth);
    if (width > 0) {
      setViewportWidth((prev) => (prev === width ? prev : width));
    }
    if (!hasStartPin && !hasEndPin) {
      setScrollEdge((prev) => (prev.start || prev.end ? { start: false, end: false } : prev));
      return;
    }
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 1) {
      setScrollEdge((prev) => (prev.start || prev.end ? { start: false, end: false } : prev));
      return;
    }
    const offset = Math.abs(el.scrollLeft);
    const start = offset > 1;
    const end = offset < maxScroll - 1;
    setScrollEdge((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, [hasStartPin, hasEndPin]);

  useLayoutEffect(() => {
    measurePinOffsets();
    updateScrollEdge();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      measurePinOffsets();
      updateScrollEdge();
    });
    if (scrollRef.current) observer.observe(scrollRef.current);
    if (headerRowRef.current) observer.observe(headerRowRef.current);
    return () => observer.disconnect();
  }, [measurePinOffsets, updateScrollEdge, visibleRows.length, density]);

  // Derived labels & status
  const searchLabel = message("dataGrid.searchLabel", undefined, explicitSearchLabel);
  const searchPlaceholder = message("dataGrid.searchPlaceholder", undefined, explicitSearchPlaceholder);
  const scrollLabel = message(
    "dataGrid.scrollLabel",
    undefined,
    explicitScrollLabel ?? (typeof caption === "string" ? caption : undefined),
  );
  const totalColumnCount = orderedColumns.length + (hasExpand ? 1 : 0);
  const trimmedSearch = activeSearch.trim();
  const hasSearchQuery = trimmedSearch.length > 0;
  const hasError = error !== undefined && error !== null && error !== false && error !== "";
  const isLoading = !hasError && loading;
  const isNoResults = !isLoading && !hasError && hasSearchQuery && paginationInfo.total === 0;
  const isEmpty = !isLoading && !hasError && !hasSearchQuery && paginationInfo.total === 0;
  const resolvedErrorTitle =
    explicitErrorTitle === undefined ? message("dataGrid.errorTitle") : explicitErrorTitle;
  const totalTableRows = hasError ? 1 : paginationInfo.total + 1;
  const baseDataRowIndex = (paginationInfo.start > 0 ? paginationInfo.start : 1) + 1;

  // Announce search results when activeSearch changes (search input is already debounced)
  const prevSearchRef = useRef(trimmedSearch);
  useEffect(() => {
    if (prevSearchRef.current === trimmedSearch) return;
    prevSearchRef.current = trimmedSearch;
    if (hasError || isLoading) return;
    if (trimmedSearch.length > 0) {
      announce(
        paginationInfo.total === 0
          ? message("dataGrid.noResultsTitle", { query: trimmedSearch })
          : message("dataGrid.resultCount", { count: paginationInfo.total }),
        true,
      );
    } else {
      announce(message("dataGrid.resultCount", { count: paginationInfo.total }), true);
    }
  }, [trimmedSearch, paginationInfo.total, hasError, isLoading, announce, message]);

  const liveAnnouncement = hasError ? "" : isLoading ? message("dataGrid.loading") : liveMessage;

  const normalizedPageSizeOptions = useMemo(() => {
    const set = new Set<number>(pageSizeOptions);
    set.add(activePageSize);
    return [...set].sort((a, b) => a - b).map((size) => ({ value: String(size), label: String(size) }));
  }, [pageSizeOptions, activePageSize]);

  const skeletonRowCount = loadingRows ?? Math.min(Math.max(activePageSize, 3), 5);
  const showSortMenu = multiSort && sortableColumns.length > 0;
  const availableSortColumns = useMemo(() => {
    const activeSet = new Set(activeSort.map((entry) => entry.id));
    return sortableColumns.filter((col) => !activeSet.has(col.id));
  }, [sortableColumns, activeSort]);
  const showToolbar = searchable || showSortMenu || toolbar != null;

  const getCellStyle = (col: DataGridColumn<Row>): CSSProperties => {
    const style: CSSProperties = {};
    if (col.width !== undefined) {
      const len = toCssLength(col.width);
      style.inlineSize = len;
      style.minInlineSize = toCssLength(col.minWidth) ?? len;
    } else if (col.minWidth !== undefined) {
      style.minInlineSize = toCssLength(col.minWidth);
    }
    if (col.pin === "start") {
      style.insetInlineStart = `${pinOffsets[col.id] ?? 0}px`;
    } else if (col.pin === "end") {
      style.insetInlineEnd = `${pinOffsets[col.id] ?? 0}px`;
    }
    return style;
  };

  const renderCellValue = (row: Row, col: DataGridColumn<Row>): ReactNode => {
    if (col.cell) return col.cell(row);
    const val = getColumnValue(row, col);
    if (val === null || val === undefined) return "";
    if (typeof val === "string" || typeof val === "number") return val;
    if (typeof val === "boolean") return String(val);
    return String(val);
  };

  return (
    <div
      {...props}
      className={cx("kl-data-grid", `kl-data-grid--${density}`, zebra && "kl-data-grid--zebra", className)}
    >
      {showToolbar && (
        <Toolbar
          className="kl-data-grid__toolbar"
          aria-label={message("dataGrid.toolbarLabel")}
          actions={toolbar}
        >
          {searchable && (
            <div className="kl-data-grid__search">
              <span className="kl-data-grid__search-icon" aria-hidden="true">
                <Icon name="search" size="sm" />
              </span>
              <Input
                type="search"
                size="sm"
                className="kl-data-grid__search-input"
                value={inputValue}
                placeholder={searchPlaceholder}
                aria-label={searchLabel}
                onChange={(event) => handleSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && inputValue.length > 0) {
                    event.preventDefault();
                    handleClearSearch();
                  }
                }}
              />
              {inputValue.length > 0 && (
                <button
                  type="button"
                  className="kl-data-grid__search-clear"
                  aria-label={message("dataGrid.clearSearch")}
                  onClick={handleClearSearch}
                >
                  <Icon name="close" size="sm" />
                </button>
              )}
            </div>
          )}
          {showSortMenu && (
            <Popover
              className="kl-data-grid__sort-popover"
              title={message("dataGrid.sortTitle")}
              trigger={
                <Button
                  size="sm"
                  className="kl-data-grid__sort-menu-trigger"
                  disabled={isLoading || hasError}
                >
                  {activeSort.length > 0
                    ? message("dataGrid.sortButtonCount", { count: activeSort.length })
                    : message("dataGrid.sortButton")}
                </Button>
              }
            >
              <div className="kl-data-grid__sort-panel">
                {activeSort.length === 0 ? (
                  <p className="kl-data-grid__sort-empty">{message("dataGrid.sortEmpty")}</p>
                ) : (
                  <ol className="kl-data-grid__sort-list">
                    {activeSort.map((entry, idx) => {
                      const colLabel = columnLabelMap.get(entry.id) ?? entry.id;
                      const dirLabel = message(
                        entry.direction === "asc" ? "dataGrid.sortAscShort" : "dataGrid.sortDescShort",
                      );
                      return (
                        <li key={entry.id} className="kl-data-grid__sort-item">
                          <span className="kl-data-grid__sort-order" aria-hidden="true">
                            {idx + 1}
                          </span>
                          <span className="kl-data-grid__sort-item-name">{colLabel}</span>
                          <div className="kl-data-grid__sort-item-actions">
                            <Button
                              size="sm"
                              className="kl-data-grid__sort-dir-btn"
                              aria-label={message("dataGrid.sortToggleDirection", {
                                column: colLabel,
                                direction: dirLabel,
                              })}
                              onClick={() => handleToggleSortDirection(entry.id)}
                            >
                              {dirLabel}
                            </Button>
                            <Button
                              size="sm"
                              className="kl-data-grid__sort-icon-btn"
                              aria-label={message("dataGrid.sortMoveUp", { column: colLabel })}
                              disabled={idx === 0}
                              onClick={() => handleMoveSortEntry(idx, -1)}
                            >
                              <Icon name="chevron-up" size="sm" />
                            </Button>
                            <Button
                              size="sm"
                              className="kl-data-grid__sort-icon-btn"
                              aria-label={message("dataGrid.sortMoveDown", { column: colLabel })}
                              disabled={idx === activeSort.length - 1}
                              onClick={() => handleMoveSortEntry(idx, 1)}
                            >
                              <Icon name="chevron-down" size="sm" />
                            </Button>
                            <Button
                              size="sm"
                              className="kl-data-grid__sort-icon-btn"
                              aria-label={message("dataGrid.sortRemove", { column: colLabel })}
                              onClick={() => handleRemoveSortEntry(entry.id)}
                            >
                              <Icon name="close" size="sm" />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {availableSortColumns.length > 0 && (
                  <div className="kl-data-grid__sort-add">
                    <span className="kl-data-grid__sort-add-label">{message("dataGrid.sortAddColumn")}</span>
                    <div
                      className="kl-data-grid__sort-add-list"
                      role="group"
                      aria-label={message("dataGrid.sortAddColumn")}
                    >
                      {availableSortColumns.map((col) => (
                        <Button key={col.id} size="sm" onClick={() => handleAddSortColumn(col.id)}>
                          <Icon name="plus" size="sm" />
                          {getColumnLabel(col)}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {activeSort.length > 0 && (
                  <div className="kl-data-grid__sort-footer">
                    <Button size="sm" onClick={() => applySort([])}>
                      {message("dataGrid.sortClear")}
                    </Button>
                  </div>
                )}
              </div>
            </Popover>
          )}
        </Toolbar>
      )}

      <div className="kl-data-grid__sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div
        ref={scrollRef}
        className={cx("kl-data-grid__scroll", stickyHeader && "kl-data-grid__scroll--sticky-header")}
        style={
          {
            ...(maxHeight !== undefined ? { maxBlockSize: toCssLength(maxHeight) } : undefined),
            ...(viewportWidth > 0 ? { "--kl-data-grid-viewport-width": `${viewportWidth}px` } : undefined),
            ...(scrollPadding.start > 0
              ? { "--kl-data-grid-scroll-pad-start": `${scrollPadding.start}px` }
              : undefined),
            ...(scrollPadding.end > 0
              ? { "--kl-data-grid-scroll-pad-end": `${scrollPadding.end}px` }
              : undefined),
            ...(scrollPadding.top > 0
              ? { "--kl-data-grid-scroll-pad-top": `${scrollPadding.top}px` }
              : undefined),
          } as CSSProperties
        }
        tabIndex={0}
        role="region"
        aria-label={scrollLabel}
        data-scrolled-start={scrollEdge.start ? "true" : undefined}
        data-scrolled-end={scrollEdge.end ? "true" : undefined}
        onScroll={updateScrollEdge}
        onFocus={handleScrollContainerFocus}
      >
        <table
          className="kl-data-grid__table"
          aria-busy={isLoading || undefined}
          aria-rowcount={totalTableRows}
        >
          <caption className={hideCaption ? "kl-data-grid__caption--hidden" : "kl-data-grid__caption"}>
            {caption}
          </caption>
          <thead>
            <tr ref={headerRowRef} aria-rowindex={1}>
              {hasExpand && (
                <th
                  ref={setHeaderCellRef(EXPAND_COL_KEY)}
                  scope="col"
                  className={cx(
                    "kl-data-grid__th",
                    "kl-data-grid__expand-cell",
                    pinExpandColumn && "kl-data-grid__pinned kl-data-grid__pinned--start",
                  )}
                  style={
                    pinExpandColumn ? { insetInlineStart: `${pinOffsets[EXPAND_COL_KEY] ?? 0}px` } : undefined
                  }
                >
                  {expandMode === "multiple" && expandableVisibleIds.length > 0 && !isLoading && !hasError ? (
                    <button
                      type="button"
                      className="kl-data-grid__expand-btn"
                      aria-expanded={allVisibleExpanded}
                      aria-label={
                        allVisibleExpanded ? message("dataGrid.collapseAll") : message("dataGrid.expandAll")
                      }
                      onClick={handleToggleAll}
                    >
                      <Icon
                        name={allVisibleExpanded ? "chevron-down" : "chevron-right"}
                        size="sm"
                        className={allVisibleExpanded ? undefined : "kl-data-grid__dir-icon"}
                      />
                    </button>
                  ) : (
                    <span className="kl-data-grid__sr-only">{message("dataGrid.expandColumn")}</span>
                  )}
                </th>
              )}

              {orderedColumns.map((col) => {
                const isSortable = Boolean(col.sortable || col.sortFn);
                const sortIndex = activeSort.findIndex((entry) => entry.id === col.id);
                const sortEntry = sortIndex === -1 ? undefined : activeSort[sortIndex];
                const ariaSort = isSortable
                  ? sortEntry?.direction === "asc"
                    ? "ascending"
                    : sortEntry?.direction === "desc"
                      ? "descending"
                      : "none"
                  : undefined;
                const align = col.align ?? "start";
                const pinEdge =
                  col.pin === "start" && col.id === lastStartPinKey
                    ? "start"
                    : col.pin === "end" && col.id === firstEndPinKey
                      ? "end"
                      : undefined;

                return (
                  <th
                    key={col.id}
                    ref={setHeaderCellRef(col.id)}
                    scope="col"
                    aria-sort={ariaSort}
                    data-pin-edge={pinEdge}
                    className={cx(
                      "kl-data-grid__th",
                      `kl-data-grid__align--${align}`,
                      col.pin && `kl-data-grid__pinned kl-data-grid__pinned--${col.pin}`,
                    )}
                    style={getCellStyle(col)}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        className={cx(
                          "kl-data-grid__sort-btn",
                          sortEntry && "kl-data-grid__sort-btn--active",
                        )}
                        onClick={(event) => handleSort(col.id, event.shiftKey)}
                        onKeyDown={(event) => {
                          if ((event.key === "Enter" || event.key === " ") && event.shiftKey) {
                            event.preventDefault();
                            handleSort(col.id, true);
                          }
                        }}
                      >
                        <span className="kl-data-grid__header-text">{col.header}</span>
                        <span className="kl-data-grid__sort-indicator" aria-hidden="true">
                          {sortEntry?.direction === "asc" ? "↑" : sortEntry?.direction === "desc" ? "↓" : "↕"}
                        </span>
                        {sortEntry && activeSort.length > 1 && (
                          <>
                            <span className="kl-data-grid__sort-order" aria-hidden="true">
                              {sortIndex + 1}
                            </span>
                            <span className="kl-data-grid__sr-only">
                              {`, ${message("dataGrid.sortPriority", { priority: sortIndex + 1 })}`}
                            </span>
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="kl-data-grid__header-text">{col.header}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {hasError && (
              <tr className="kl-data-grid__state-row">
                <td colSpan={totalColumnCount} className="kl-data-grid__state-cell kl-data-grid__error-cell">
                  <Banner
                    tone="danger"
                    title={resolvedErrorTitle}
                    actions={
                      onRetry ? (
                        <Button size="sm" onClick={onRetry}>
                          {message("dataGrid.retry")}
                        </Button>
                      ) : undefined
                    }
                  >
                    {error}
                  </Banner>
                </td>
              </tr>
            )}

            {isLoading &&
              Array.from({ length: skeletonRowCount }, (_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} className="kl-data-grid__row kl-data-grid__row--loading">
                  {hasExpand && (
                    <td
                      className={cx(
                        "kl-data-grid__td",
                        "kl-data-grid__expand-cell",
                        pinExpandColumn && "kl-data-grid__pinned kl-data-grid__pinned--start",
                      )}
                      style={
                        pinExpandColumn
                          ? { insetInlineStart: `${pinOffsets[EXPAND_COL_KEY] ?? 0}px` }
                          : undefined
                      }
                    >
                      <Skeleton variant="text" width={20} />
                    </td>
                  )}
                  {orderedColumns.map((col, colIdx) => {
                    const pinEdge =
                      col.pin === "start" && col.id === lastStartPinKey
                        ? "start"
                        : col.pin === "end" && col.id === firstEndPinKey
                          ? "end"
                          : undefined;
                    const widthPct = `${55 + ((rowIdx * 17 + colIdx * 23) % 35)}%`;
                    return (
                      <td
                        key={col.id}
                        data-pin-edge={pinEdge}
                        className={cx(
                          "kl-data-grid__td",
                          `kl-data-grid__align--${col.align ?? "start"}`,
                          col.pin && `kl-data-grid__pinned kl-data-grid__pinned--${col.pin}`,
                        )}
                        style={getCellStyle(col)}
                      >
                        <Skeleton variant="text" width={widthPct} />
                      </td>
                    );
                  })}
                </tr>
              ))}

            {isEmpty && (
              <tr className="kl-data-grid__state-row">
                <td colSpan={totalColumnCount} className="kl-data-grid__state-cell">
                  <EmptyState
                    title={explicitEmptyTitle ?? message("dataGrid.emptyTitle")}
                    description={explicitEmptyDescription ?? message("dataGrid.emptyDescription")}
                    action={emptyAction}
                  />
                </td>
              </tr>
            )}

            {isNoResults && (
              <tr className="kl-data-grid__state-row">
                <td colSpan={totalColumnCount} className="kl-data-grid__state-cell">
                  <EmptyState
                    title={
                      explicitNoResultsTitle ?? message("dataGrid.noResultsTitle", { query: trimmedSearch })
                    }
                    description={explicitNoResultsDescription ?? message("dataGrid.noResultsDescription")}
                    action={
                      <Button size="sm" onClick={handleClearSearch}>
                        {message("dataGrid.clearSearch")}
                      </Button>
                    }
                  />
                </td>
              </tr>
            )}

            {!isLoading &&
              !hasError &&
              visibleRows.map((row, rowIndex) => {
                const rowId = getRowId(row, rowIndex);
                const rowLabel = getRowLabel ? getRowLabel(row, rowIndex) : rowId;
                const rowExpandable = hasExpand && (!canExpand || canExpand(row));
                const isExpanded = rowExpandable && expandedSet.has(rowId);
                const panelId = `${baseId}-expanded-${rowIndex}`;

                return (
                  <Fragment key={rowId}>
                    <tr
                      aria-rowindex={baseDataRowIndex + rowIndex}
                      className={cx(
                        "kl-data-grid__row",
                        rowIndex % 2 === 1 && "kl-data-grid__row--alt",
                        onRowClick && "kl-data-grid__row--clickable",
                        isExpanded && "kl-data-grid__row--expanded",
                      )}
                      onClick={
                        onRowClick
                          ? (event) => {
                              if (isInteractiveTarget(event.target, event.currentTarget)) return;
                              onRowClick(row, event);
                            }
                          : undefined
                      }
                    >
                      {hasExpand && (
                        <td
                          className={cx(
                            "kl-data-grid__td",
                            "kl-data-grid__expand-cell",
                            pinExpandColumn && "kl-data-grid__pinned kl-data-grid__pinned--start",
                          )}
                          style={
                            pinExpandColumn
                              ? { insetInlineStart: `${pinOffsets[EXPAND_COL_KEY] ?? 0}px` }
                              : undefined
                          }
                        >
                          {rowExpandable && (
                            <button
                              type="button"
                              className="kl-data-grid__expand-btn"
                              aria-expanded={isExpanded}
                              aria-controls={isExpanded ? panelId : undefined}
                              aria-label={
                                isExpanded
                                  ? message("dataGrid.collapseRow", { label: rowLabel })
                                  : message("dataGrid.expandRow", { label: rowLabel })
                              }
                              onClick={() => handleToggleRow(rowId, rowLabel)}
                            >
                              <Icon
                                name={isExpanded ? "chevron-down" : "chevron-right"}
                                size="sm"
                                className={isExpanded ? undefined : "kl-data-grid__dir-icon"}
                              />
                            </button>
                          )}
                        </td>
                      )}

                      {orderedColumns.map((col) => {
                        const align = col.align ?? "start";
                        const pinEdge =
                          col.pin === "start" && col.id === lastStartPinKey
                            ? "start"
                            : col.pin === "end" && col.id === firstEndPinKey
                              ? "end"
                              : undefined;
                        return (
                          <td
                            key={col.id}
                            data-pin-edge={pinEdge}
                            className={cx(
                              "kl-data-grid__td",
                              `kl-data-grid__align--${align}`,
                              col.pin && `kl-data-grid__pinned kl-data-grid__pinned--${col.pin}`,
                            )}
                            style={getCellStyle(col)}
                          >
                            {renderCellValue(row, col)}
                          </td>
                        );
                      })}
                    </tr>

                    {isExpanded && renderExpanded && (
                      <tr className="kl-data-grid__expanded-row">
                        <td id={panelId} colSpan={totalColumnCount} className="kl-data-grid__expanded-cell">
                          <div className="kl-data-grid__expanded-content">{renderExpanded(row)}</div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
          </tbody>
        </table>
      </div>

      {(() => {
        const paginationNav = paginated ? (
          <nav className="kl-data-grid__footer" aria-label={message("dataGrid.paginationLabel")}>
            <div className="kl-data-grid__page-size">
              <span id={`${baseId}-page-size-label`} className="kl-data-grid__muted">
                {message("dataGrid.rowsPerPage")}
              </span>
              <Select
                size="sm"
                className="kl-data-grid__page-size-select"
                aria-labelledby={`${baseId}-page-size-label`}
                options={normalizedPageSizeOptions}
                value={String(activePageSize)}
                onValueChange={handlePageSizeChange}
                disabled={isLoading || hasError}
              />
            </div>

            <span className="kl-data-grid__range" dir="auto">
              {paginationInfo.total === 0
                ? message("dataGrid.rangeEmpty")
                : message("dataGrid.range", {
                    start: paginationInfo.start,
                    end: paginationInfo.end,
                    total: paginationInfo.total,
                  })}
            </span>

            <div className="kl-data-grid__pager">
              <Button
                size="sm"
                className="kl-data-grid__page-btn"
                aria-label={message("dataGrid.firstPage")}
                disabled={isLoading || hasError || paginationInfo.pageCount === 0 || paginationInfo.page <= 1}
                onClick={() => handlePageChange(1)}
              >
                <FirstPageGlyph />
              </Button>
              <Button
                size="sm"
                className="kl-data-grid__page-btn"
                aria-label={message("dataGrid.previousPage")}
                disabled={isLoading || hasError || paginationInfo.pageCount === 0 || paginationInfo.page <= 1}
                onClick={() => handlePageChange(paginationInfo.page - 1)}
              >
                <Icon name="chevron-left" size="sm" className="kl-data-grid__dir-icon" />
              </Button>

              <span className="kl-data-grid__page-status">
                {paginationInfo.pageCount === 0
                  ? message("pagination.empty")
                  : message("dataGrid.page", {
                      page: paginationInfo.page,
                      pageCount: paginationInfo.pageCount,
                    })}
              </span>

              <Button
                size="sm"
                className="kl-data-grid__page-btn"
                aria-label={message("dataGrid.nextPage")}
                disabled={
                  isLoading ||
                  hasError ||
                  paginationInfo.pageCount === 0 ||
                  paginationInfo.page >= paginationInfo.pageCount
                }
                onClick={() => handlePageChange(paginationInfo.page + 1)}
              >
                <Icon name="chevron-right" size="sm" className="kl-data-grid__dir-icon" />
              </Button>
              <Button
                size="sm"
                className="kl-data-grid__page-btn"
                aria-label={message("dataGrid.lastPage")}
                disabled={
                  isLoading ||
                  hasError ||
                  paginationInfo.pageCount === 0 ||
                  paginationInfo.page >= paginationInfo.pageCount
                }
                onClick={() => handlePageChange(paginationInfo.pageCount)}
              >
                <LastPageGlyph />
              </Button>
            </div>
          </nav>
        ) : null;

        if (!provenance) return paginationNav;
        return (
          <div className="kl-data-grid__footer-bar">
            <Freshness provenance={provenance} className="kl-data-grid__freshness" />
            {paginationNav}
          </div>
        );
      })()}
    </div>
  );
}
