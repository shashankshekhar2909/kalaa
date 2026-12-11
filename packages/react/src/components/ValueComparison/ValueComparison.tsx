import type { ComponentPropsWithRef, ReactNode } from "react";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";

export type ValueComparisonProps = Omit<ComponentPropsWithRef<"dl">, "children"> & {
  original: ReactNode;
  proposed: ReactNode;
  originalLabel?: string;
  proposedLabel?: string;
  emptyLabel?: string;
};

export function ValueComparison({
  original,
  proposed,
  originalLabel: explicitOriginalLabel,
  proposedLabel: explicitProposedLabel,
  emptyLabel: explicitEmptyLabel,
  className,
  ...props
}: ValueComparisonProps) {
  const message = useMessages();
  const originalLabel = message("valueComparison.original", undefined, explicitOriginalLabel);
  const proposedLabel = message("valueComparison.proposed", undefined, explicitProposedLabel);
  const emptyLabel = message("valueComparison.empty", undefined, explicitEmptyLabel);
  return (
    <dl {...props} className={cx("kl-value-comparison", className)}>
      <div className="kl-value-comparison__item">
        <dt className="kl-value-comparison__label">{originalLabel}</dt>
        <dd className="kl-value-comparison__value">
          {original == null || original === "" ? emptyLabel : original}
        </dd>
      </div>
      <div className="kl-value-comparison__item kl-value-comparison__item--proposed">
        <dt className="kl-value-comparison__label">{proposedLabel}</dt>
        <dd className="kl-value-comparison__value">
          {proposed == null || proposed === "" ? emptyLabel : proposed}
        </dd>
      </div>
    </dl>
  );
}
