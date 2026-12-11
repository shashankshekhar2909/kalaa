import type { ComponentPropsWithRef } from "react";
import { useMessages } from "../../i18n/useMessage";
import { Button } from "../Button/Button";
import { cx } from "../../util";

export type PaginationProps = Omit<ComponentPropsWithRef<"nav">, "children"> & {
  /** Current page, starting at 1. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  previousLabel?: string;
  nextLabel?: string;
  emptyLabel?: string;
  formatPage?: (page: number, pageCount: number) => string;
};

export function Pagination({
  page,
  pageCount,
  onPageChange,
  previousLabel: explicitPreviousLabel,
  nextLabel: explicitNextLabel,
  emptyLabel: explicitEmptyLabel,
  formatPage,
  className,
  "aria-label": explicitLabel,
  ...props
}: PaginationProps) {
  const message = useMessages();
  const previousLabel = message("pagination.previous", undefined, explicitPreviousLabel);
  const nextLabel = message("pagination.next", undefined, explicitNextLabel);
  const emptyLabel = message("pagination.empty", undefined, explicitEmptyLabel);
  const label = message("pagination.label", undefined, explicitLabel);
  const current = pageCount > 0 ? Math.max(1, Math.min(page, pageCount)) : 0;

  return (
    <nav {...props} aria-label={label} className={cx("kl-pagination", className)}>
      <Button size="sm" disabled={current <= 1} onClick={() => onPageChange(current - 1)}>
        {previousLabel}
      </Button>
      <span role="status">
        {current === 0
          ? emptyLabel
          : formatPage
            ? formatPage(current, pageCount)
            : message("pagination.page", { page: current, pageCount })}
      </span>
      <Button
        size="sm"
        disabled={current === 0 || current >= pageCount}
        onClick={() => onPageChange(current + 1)}
      >
        {nextLabel}
      </Button>
    </nav>
  );
}
