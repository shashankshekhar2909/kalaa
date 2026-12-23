import type { ComponentPropsWithRef, ReactNode } from "react";
import { cx } from "../../util";
import { Freshness, type Provenance } from "../Freshness/Freshness";

export type TableProps = ComponentPropsWithRef<"table"> & {
  caption: ReactNode;
  hideCaption?: boolean;
  scrollLabel?: string;
  /** Optional data freshness and provenance metadata rendered in the table footer. */
  provenance?: Provenance;
};

export function Table({
  caption,
  hideCaption,
  scrollLabel,
  provenance,
  children,
  className,
  ...props
}: TableProps) {
  const scroll = (
    <div
      className="kl-table__scroll"
      tabIndex={scrollLabel ? 0 : undefined}
      role={scrollLabel ? "region" : undefined}
      aria-label={scrollLabel}
    >
      <table {...props} className={cx("kl-table", className)}>
        <caption className={hideCaption ? "kl-table__caption--hidden" : "kl-table__caption"}>
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );

  if (!provenance) return scroll;

  return (
    <div className="kl-table__wrap">
      {scroll}
      <div className="kl-table__footer">
        <Freshness provenance={provenance} />
      </div>
    </div>
  );
}

export type TableSortHeaderProps = Omit<ComponentPropsWithRef<"th">, "scope" | "aria-sort"> & {
  direction?: "ascending" | "descending";
  onSort: () => void;
};

export function TableSortHeader({ direction, onSort, children, ...props }: TableSortHeaderProps) {
  return (
    <th {...props} scope="col" aria-sort={direction}>
      <button className="kl-table__sort" type="button" onClick={onSort}>
        {children}
        <span aria-hidden="true">
          {direction === "ascending" ? "↑" : direction === "descending" ? "↓" : "↕"}
        </span>
      </button>
    </th>
  );
}
