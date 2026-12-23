import { useContext, useEffect, useRef, useState, type JSX } from "react";
import { KalaaContext } from "../../i18n/KalaaProvider";
import { useMessages } from "../../i18n/useMessage";
import { cx } from "../../util";
import { Icon } from "../Icon/Icon";

const DEFAULT_STALE_AFTER_MS = 15 * 60 * 1000;
const MAX_TIMEOUT_MS = 2_147_483_647;
const TIME_SENTINEL = "\u0000TIME\u0000";

export type Provenance = {
  /** Timestamp when the data was captured. Missing or unparseable values resolve to `"unknown"`. */
  asOf: Date | string | number;
  /** Optional origin label (for example `"Prometheus"` or `"Warehouse sync"`). */
  source?: string;
  /** Milliseconds after `asOf` when data is considered stale (default 15 minutes). */
  staleAfterMs?: number;
};

export type FreshnessState = "fresh" | "stale" | "unknown";

export type FreshnessProps = {
  /** Timestamp, optional source name and staleness threshold describing when data was captured. */
  provenance?: Provenance;
  /** Optional extra CSS class name. */
  className?: string;
};

function parseAsOf(asOf: Date | string | number | undefined): number | null {
  if (asOf instanceof Date) {
    const ms = asOf.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof asOf === "number") {
    return Number.isFinite(asOf) ? asOf : null;
  }
  if (typeof asOf === "string") {
    if (!asOf.trim()) return null;
    const ms = Date.parse(asOf);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function formatTime(ms: number, locale?: string): string {
  const date = new Date(ms);
  try {
    return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}

function formatRelativeAge(ageMs: number, locale?: string): string {
  const seconds = Math.round(ageMs / 1000);
  let value: number;
  let unit: Intl.RelativeTimeFormatUnit;
  if (seconds < 60) {
    value = -seconds;
    unit = "second";
  } else if (seconds < 3600) {
    value = -Math.round(seconds / 60);
    unit = "minute";
  } else if (seconds < 86400) {
    value = -Math.round(seconds / 3600);
    unit = "hour";
  } else {
    value = -Math.round(seconds / 86400);
    unit = "day";
  }
  try {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }).format(value, unit);
  } catch {
    return `${Math.abs(value)} ${unit}`;
  }
}

/**
 * Evaluates whether `provenance` is `"fresh"`, `"stale"`, or `"unknown"` against the
 * `KalaaProvider` clock (`now`, defaulting to `Date.now`) and schedules a single timer
 * for the moment `asOf + staleAfterMs` passes.
 */
export function useFreshness(p?: Provenance): { state: FreshnessState; ageMs: number | null } {
  const { now = Date.now } = useContext(KalaaContext);
  const asOfMs = parseAsOf(p?.asOf);
  const threshold =
    p?.staleAfterMs !== undefined && Number.isFinite(p.staleAfterMs)
      ? p.staleAfterMs
      : DEFAULT_STALE_AFTER_MS;
  const [tick, setTick] = useState(0);

  const currentMs = now();
  const ageMs = asOfMs === null ? null : Math.max(0, currentMs - asOfMs);
  const state: FreshnessState =
    asOfMs === null ? "unknown" : currentMs - asOfMs >= threshold ? "stale" : "fresh";

  useEffect(() => {
    if (asOfMs === null) return;
    const remainingMs = asOfMs + threshold - now();
    if (remainingMs <= 0) return;
    // Cap delay to the 32-bit timer ceiling so long thresholds re-check instead of firing immediately.
    const delay = Math.min(remainingMs, MAX_TIMEOUT_MS);
    const timerId = setTimeout(() => {
      setTick((count) => count + 1);
    }, delay);
    return () => clearTimeout(timerId);
  }, [asOfMs, threshold, now, tick]);

  return { state, ageMs };
}

/**
 * Compact timestamp and source indicator showing when displayed data was captured.
 * Highlights stale data with a warning icon and label, and announces fresh-to-stale
 * transitions once via a polite live region.
 */
export function Freshness({ provenance, className }: FreshnessProps): JSX.Element | null {
  const { locale } = useContext(KalaaContext);
  const message = useMessages();
  const { state, ageMs } = useFreshness(provenance);
  const asOfMs = parseAsOf(provenance?.asOf);
  const sourceText = provenance?.source?.trim() || undefined;

  const prevStateRef = useRef<FreshnessState>(state);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (prevStateRef.current !== "stale" && state === "stale") {
      const base =
        asOfMs !== null
          ? message("freshness.asOf", { time: formatTime(asOfMs, locale) })
          : message("freshness.unknown");
      const withSource = sourceText ? `${base} ${message("freshness.source", { source: sourceText })}` : base;
      setAnnouncement(`${message("freshness.stale")}: ${withSource}`);
    } else if (state !== "stale" && announcement !== "") {
      setAnnouncement("");
    }
    prevStateRef.current = state;
  }, [state, asOfMs, locale, sourceText, announcement, message]);

  const formattedTime = asOfMs !== null ? formatTime(asOfMs, locale) : "";
  const isoString = asOfMs !== null ? new Date(asOfMs).toISOString() : undefined;
  const ageTitle =
    ageMs !== null ? message("freshness.age", { age: formatRelativeAge(ageMs, locale) }) : undefined;
  const asOfTemplate = asOfMs !== null ? message("freshness.asOf", { time: TIME_SENTINEL }) : "";
  const asOfParts = asOfTemplate.split(TIME_SENTINEL);
  const hasSentinel = asOfParts.length === 2;

  return (
    <span className={cx("kl-freshness", `kl-freshness--${state}`, className)} data-state={state}>
      <span className="kl-freshness__text">
        {state === "unknown" || asOfMs === null ? (
          <span>{message("freshness.unknown")}</span>
        ) : hasSentinel ? (
          <>
            {asOfParts[0]}
            <time className="kl-freshness__time" dateTime={isoString} title={ageTitle}>
              {formattedTime}
            </time>
            {asOfParts[1]}
          </>
        ) : (
          <time className="kl-freshness__time" dateTime={isoString} title={ageTitle}>
            {message("freshness.asOf", { time: formattedTime })}
          </time>
        )}
        {sourceText && (
          <span className="kl-freshness__source">{` ${message("freshness.source", { source: sourceText })}`}</span>
        )}
      </span>
      {state === "stale" && (
        <span className="kl-freshness__badge">
          <Icon name="warning" size="sm" className="kl-freshness__icon" />
          <span>{message("freshness.stale")}</span>
        </span>
      )}
      <span className="kl-freshness__sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>
    </span>
  );
}
