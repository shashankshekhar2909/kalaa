import type { ReactNode } from "react";
import type { ChartFrameProps } from "../charts/ChartFrame";
import { formatChartNumber } from "../charts/scales";

/** Maximum distinct categorical series colours before excess series are grouped into "Other". */
export const MAX_CATEGORICAL_SERIES = 8;

/**
 * Filter for `d3-zoom` that requires Ctrl/Cmd for wheel zooming so plain wheel events
 * scroll the page naturally, while keeping mouse dragging and touch gestures working.
 */
export function d3ZoomFilter(event: Event): boolean {
  if (event.type === "wheel") {
    const wheelEvent = event as WheelEvent;
    return Boolean(wheelEvent.ctrlKey || wheelEvent.metaKey);
  }
  const mouseEvent = event as MouseEvent;
  return !mouseEvent.ctrlKey && !mouseEvent.button;
}

/** Key on datum `T` or extractor function returning `R`. */
export type Accessor<T, R> = keyof T | ((datum: T, index: number) => R);

/** Resolves an optional key-or-function accessor with a default property key fallback. */
export function resolveAccessor<T, R>(
  accessor: Accessor<T, R> | undefined,
  fallbackKey: string,
): (datum: T, index: number) => R {
  if (typeof accessor === "function") {
    return accessor;
  }
  const key = (accessor ?? fallbackKey) as keyof T;
  return (datum: T) => datum[key] as unknown as R;
}

/** Shared `ChartFrame`-compatible wrapper props supported by every `@kalaa/react/d3` chart. */
export type D3ChartFrameProps = Pick<
  ChartFrameProps,
  | "description"
  | "titleLevel"
  | "actions"
  | "state"
  | "loading"
  | "empty"
  | "error"
  | "loadingLabel"
  | "emptyTitle"
  | "emptyDescription"
  | "emptyAction"
  | "errorTitle"
  | "showData"
  | "defaultShowData"
  | "onShowDataChange"
  | "provenance"
> & {
  /** Chart frame heading. */
  title?: ReactNode;
  /** Accessible subject used in the `role="img"` summary and data table caption. */
  label?: string;
  /** Optional extra class name applied to the outer `ChartFrame`. */
  className?: string;
};

/** Extracts plain text from a ReactNode title when falling back for accessible labels. */
export function titleToLabel(title: ReactNode, fallback: string): string {
  if (typeof title === "string" && title.trim()) return title.trim();
  if (typeof title === "number") return String(title);
  return fallback;
}

/** Formats a Date or numeric x-axis value cleanly with tabular-friendly output. */
export function formatAxisValue(value: Date | number, locale?: string): string {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "—";
    try {
      return new Intl.DateTimeFormat(locale || "en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(value);
    } catch {
      return value.toISOString().slice(0, 10);
    }
  }
  return formatChartNumber(value);
}

/** Truncates text cleanly to fit within a maximum character budget. */
export function truncateLabel(text: string, maxChars: number): string {
  if (maxChars <= 1) return "";
  if (text.length <= maxChars) return text;
  return `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}
