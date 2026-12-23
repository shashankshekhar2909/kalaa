import {
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";
import type { MessageKey } from "../../i18n/messages.en";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";

export type MoonPhaseCount = 16 | 8 | 4;
export type MoonPhaseVariant = "indicator" | "progress" | "status";
export type MoonPhaseSize = "sm" | "md" | "lg";
export type MoonPhaseTone = "neutral" | "accent" | "success" | "warning" | "danger";

export type MoonPhaseProps = Omit<ComponentPropsWithRef<"span">, "children"> & {
  /** Phase value from 0 to 1 (clamped): 0 is new moon, 0.5 is full moon, 1 returns to new moon at cycle end. */
  value: number;
  /** Quantise the cycle into this many discrete lunar steps (default 16, the sixteen kalas). */
  phases?: MoonPhaseCount;
  /** Presentation and semantics: "indicator" (default), "progress" (`role="progressbar"`), or "status" (disc with tone-styled text label). */
  variant?: MoonPhaseVariant;
  /** Visible text label; also serves as the accessible name source. */
  label?: ReactNode;
  /** Human-readable value text (for example "62% complete"); defaults to "{percent}%". */
  valueText?: string;
  /** Disc diameter preset: sm (16px), md (24px, default), or lg (32px). */
  size?: MoonPhaseSize;
  /** Colour role for the lit portion (and status chip); default "accent". */
  tone?: MoonPhaseTone;
  /** Smoothly animate wax/wane transitions when `value` changes (default false); ignored under `prefers-reduced-motion`. */
  animate?: boolean;
};

const VIEWBOX_CENTER = 12;
const DISC_RADIUS = 10;
const TRANSITION_MS = 200;

export function clampMoonValue(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function quantiseMoonPhase(
  value: number,
  phases: MoonPhaseCount = 16,
): { clamped: number; step: number; kalaIndex: number; quantisedValue: number } {
  const clamped = clampMoonValue(value);
  const rawStep = Math.round(clamped * phases);
  const step = rawStep % phases;
  const kalaIndex = step * (16 / phases);
  return { clamped, step, kalaIndex, quantisedValue: rawStep / phases };
}

/**
 * Computes the SVG path for the lit portion of a lunar disc using the terminator ellipse.
 * `phase` runs from 0 (new moon) through 0.5 (full moon) to 1 (back to new moon).
 */
export function computeMoonLitPath(
  phase: number,
  cx = VIEWBOX_CENTER,
  cy = VIEWBOX_CENTER,
  r = DISC_RADIUS,
): string {
  const p = ((phase % 1) + 1) % 1;
  if (p <= 1e-4 || p >= 1 - 1e-4) return "";

  const topY = cy - r;
  const bottomY = cy + r;

  if (Math.abs(p - 0.5) <= 1e-4) {
    return `M ${cx} ${topY} A ${r} ${r} 0 0 1 ${cx} ${bottomY} A ${r} ${r} 0 0 1 ${cx} ${topY} Z`;
  }

  const waxing = p < 0.5;
  const outerSweep = waxing ? 1 : 0;
  const cosVal = Math.cos(2 * Math.PI * p);
  const rx = Number((r * Math.abs(cosVal)).toFixed(3));

  if (rx < 0.001) {
    return `M ${cx} ${topY} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${bottomY} L ${cx} ${topY} Z`;
  }

  const terminatorSweep = (waxing ? cosVal < 0 : cosVal > 0) ? 1 : 0;
  return `M ${cx} ${topY} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${bottomY} A ${rx} ${r} 0 0 ${terminatorSweep} ${cx} ${topY} Z`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function extractNodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return extractNodeText(node.props.children);
  return "";
}

/**
 * Sixteen-phase lunar indicator (`kalā`) rendered as a pure SVG disc with a computed terminator ellipse.
 */
export function MoonPhase({
  value,
  phases = 16,
  variant = "indicator",
  label,
  valueText,
  size = "md",
  tone = "accent",
  animate = false,
  className,
  "aria-label": explicitAriaLabel,
  "aria-labelledby": explicitAriaLabelledBy,
  ...props
}: MoonPhaseProps) {
  const message = useMessages();
  const labelId = useId();
  const { clamped, kalaIndex, quantisedValue } = quantiseMoonPhase(value, phases);
  const percent = Math.round(clamped * 100);
  const phaseKey = `moonphase.name.${kalaIndex}` as MessageKey;
  const phaseName = message(phaseKey);
  const resolvedValueText = valueText ?? message("moonphase.percent", { percent });

  const [renderedPhase, setRenderedPhase] = useState(quantisedValue);
  const currentPhaseRef = useRef(quantisedValue);

  useEffect(() => {
    const startPhase = currentPhaseRef.current;
    if (Math.abs(startPhase - quantisedValue) < 1e-6) {
      return;
    }

    if (!animate || prefersReducedMotion() || typeof window === "undefined") {
      currentPhaseRef.current = quantisedValue;
      setRenderedPhase(quantisedValue);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / TRANSITION_MS);
      const eased = 1 - (1 - progress) ** 3;
      const next = startPhase + (quantisedValue - startPhase) * eased;
      currentPhaseRef.current = next;
      setRenderedPhase(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentPhaseRef.current = quantisedValue;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [animate, quantisedValue]);

  const activePhase = animate && !prefersReducedMotion() ? renderedPhase : quantisedValue;
  const litPath = computeMoonLitPath(activePhase);

  const hasLabel = label !== undefined && label !== null && label !== false;
  const labelText = hasLabel ? extractNodeText(label).trim() : "";
  const hasNamedLabel = hasLabel && labelText.length > 0;

  const visibleLabel = variant === "status" ? (hasNamedLabel ? label : phaseName) : hasLabel ? label : null;

  const isProgress = variant === "progress";

  const accessibleName = explicitAriaLabel
    ? explicitAriaLabel
    : explicitAriaLabelledBy
      ? undefined
      : isProgress
        ? !hasNamedLabel
          ? phaseName
          : undefined
        : labelText
          ? message("moonphase.labelWithValue", {
              label: labelText,
              value: resolvedValueText,
              phase: phaseName,
            })
          : message("moonphase.phaseWithValue", {
              phase: phaseName,
              value: resolvedValueText,
            });

  const ariaLabelledBy =
    explicitAriaLabelledBy ?? (isProgress && hasNamedLabel && !explicitAriaLabel ? labelId : undefined);

  return (
    <span
      {...props}
      role={isProgress ? "progressbar" : "img"}
      aria-label={accessibleName}
      aria-labelledby={ariaLabelledBy}
      aria-valuemin={isProgress ? 0 : undefined}
      aria-valuemax={isProgress ? 100 : undefined}
      aria-valuenow={isProgress ? percent : undefined}
      aria-valuetext={isProgress ? resolvedValueText : undefined}
      data-phase={kalaIndex}
      data-phases={phases}
      className={cx(
        "kl-moon-phase",
        `kl-moon-phase--${variant}`,
        `kl-moon-phase--${size}`,
        `kl-moon-phase--${tone}`,
        animate && "kl-moon-phase--animate",
        className,
      )}
    >
      <svg className="kl-moon-phase__svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle className="kl-moon-phase__disc" cx={VIEWBOX_CENTER} cy={VIEWBOX_CENTER} r={DISC_RADIUS} />
        {litPath && <path className="kl-moon-phase__lit" d={litPath} />}
      </svg>
      {visibleLabel !== null && (
        <span id={isProgress ? labelId : undefined} className="kl-moon-phase__label">
          {visibleLabel}
        </span>
      )}
      {isProgress && hasLabel && (
        <span className="kl-moon-phase__value" aria-hidden="true">
          {resolvedValueText}
        </span>
      )}
    </span>
  );
}
