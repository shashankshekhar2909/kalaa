import { useEffect, useState, type RefObject } from "react";
import { chartColor } from "../charts/scales";

export type KalaaChartPalette = {
  /** Eight categorical series colours resolved from `--kalaa-chart-1..8`. */
  series: ReadonlyArray<string>;
  /** Five sequential ramp colours resolved from `--kalaa-chart-seq-1..5`. */
  sequential: ReadonlyArray<string>;
  /** Five diverging ramp colours resolved from `--kalaa-chart-div-1..5`. */
  diverging: ReadonlyArray<string>;
  /** Gridline stroke resolved from `--kalaa-chart-gridline`. */
  gridline: string;
  /** Axis tick label fill resolved from `--kalaa-chart-axis-text`. */
  axisText: string;
  /** Primary text fill resolved from `--kalaa-text`. */
  text: string;
  /** Muted text fill resolved from `--kalaa-text-muted`. */
  textMuted: string;
  /** Card / plot surface resolved from `--kalaa-surface`. */
  surface: string;
  /** Subtle secondary surface resolved from `--kalaa-surface-alt`. */
  surfaceAlt: string;
  /** Page background resolved from `--kalaa-bg`. */
  bg: string;
  /** Default hairline border resolved from `--kalaa-border`. */
  border: string;
  /** Strong axis baseline / control border resolved from `--kalaa-border-strong`. */
  borderStrong: string;
  /** Active accent colour resolved from `--kalaa-accent`. */
  accent: string;
  /** High-contrast foreground on accent / filled chart bars resolved from `--kalaa-on-accent`. */
  onAccent: string;
  /** Tooltip background resolved from `--kalaa-chart-tooltip-surface`. */
  tooltipSurface: string;
  /** Tooltip foreground resolved from `--kalaa-chart-tooltip-text`. */
  tooltipText: string;
  /** Tooltip border resolved from `--kalaa-chart-tooltip-border`. */
  tooltipBorder: string;
  /** Sans font stack resolved from `--kalaa-font-sans`. */
  fontFamily: string;
};

export type KalaaChartTheme = {
  /** Resolved Kalaa chart palette and chrome colour values. */
  palette: KalaaChartPalette;
  /** Active colour mode (`"light"` or `"dark"`). */
  mode: "light" | "dark";
  /** Active pigment accent (`"neel"`, `"geru"`, or `"mayur"`). */
  accent: "neel" | "geru" | "mayur";
  /** True when the user prefers reduced motion (`prefers-reduced-motion: reduce`). */
  reducedMotion: boolean;
  /** Monotonic revision counter that increments whenever theme, accent or motion preference changes. */
  revision: number;
};

/**
 * Returns `n` Kalaa categorical chart colour tokens (`var(--kalaa-chart-1)` .. `var(--kalaa-chart-8)`).
 * Kalaa provides 8 colour-blind-safe categorical tokens; when displaying more than 8 series,
 * `AreaChart` and `ScatterChart` automatically group excess series beyond 7 into an `"Other"`
 * bucket on `--kalaa-chart-8` so colours never repeat. For custom callers, `kalaaPalette(n)`
 * cycles cleanly when `n > 8`. Safe for SSR and reactive to live theme/accent switches.
 */
export function kalaaPalette(n = 8): string[] {
  const count = Math.max(0, Math.floor(n));
  return Array.from({ length: count }, (_, idx) => chartColor(idx));
}

function defaultPalette(): KalaaChartPalette {
  return {
    series: kalaaPalette(8),
    sequential: [
      "var(--kalaa-chart-seq-1)",
      "var(--kalaa-chart-seq-2)",
      "var(--kalaa-chart-seq-3)",
      "var(--kalaa-chart-seq-4)",
      "var(--kalaa-chart-seq-5)",
    ],
    diverging: [
      "var(--kalaa-chart-div-1)",
      "var(--kalaa-chart-div-2)",
      "var(--kalaa-chart-div-3)",
      "var(--kalaa-chart-div-4)",
      "var(--kalaa-chart-div-5)",
    ],
    gridline: "var(--kalaa-chart-gridline)",
    axisText: "var(--kalaa-chart-axis-text)",
    text: "var(--kalaa-text)",
    textMuted: "var(--kalaa-text-muted)",
    surface: "var(--kalaa-surface)",
    surfaceAlt: "var(--kalaa-surface-alt)",
    bg: "var(--kalaa-bg)",
    border: "var(--kalaa-border)",
    borderStrong: "var(--kalaa-border-strong)",
    accent: "var(--kalaa-accent)",
    onAccent: "var(--kalaa-on-accent)",
    tooltipSurface: "var(--kalaa-chart-tooltip-surface)",
    tooltipText: "var(--kalaa-chart-tooltip-text)",
    tooltipBorder: "var(--kalaa-chart-tooltip-border)",
    fontFamily: "var(--kalaa-font-sans)",
  };
}

function readToken(style: CSSStyleDeclaration | null, token: string): string {
  const value = style?.getPropertyValue(token).trim();
  return value ? value : `var(${token})`;
}

function detectMode(target: Element | null): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  const themedEl = target?.closest?.("[data-theme]") ?? document.documentElement;
  const attr = themedEl?.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

function detectAccent(target: Element | null): "neel" | "geru" | "mayur" {
  if (typeof document === "undefined") return "neel";
  const accentEl = target?.closest?.("[data-accent]") ?? document.documentElement;
  const attr = accentEl?.getAttribute("data-accent");
  if (attr === "geru" || attr === "mayur" || attr === "neel") return attr;
  return "neel";
}

function detectReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readThemeSnapshot(target: Element | null, revision: number): KalaaChartTheme {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return {
      palette: defaultPalette(),
      mode: "light",
      accent: "neel",
      reducedMotion: false,
      revision,
    };
  }
  const el = target ?? document.documentElement;
  const style = typeof window.getComputedStyle === "function" ? window.getComputedStyle(el) : null;
  const palette: KalaaChartPalette = {
    series: Array.from({ length: 8 }, (_, idx) => readToken(style, `--kalaa-chart-${idx + 1}`)),
    sequential: Array.from({ length: 5 }, (_, idx) => readToken(style, `--kalaa-chart-seq-${idx + 1}`)),
    diverging: Array.from({ length: 5 }, (_, idx) => readToken(style, `--kalaa-chart-div-${idx + 1}`)),
    gridline: readToken(style, "--kalaa-chart-gridline"),
    axisText: readToken(style, "--kalaa-chart-axis-text"),
    text: readToken(style, "--kalaa-text"),
    textMuted: readToken(style, "--kalaa-text-muted"),
    surface: readToken(style, "--kalaa-surface"),
    surfaceAlt: readToken(style, "--kalaa-surface-alt"),
    bg: readToken(style, "--kalaa-bg"),
    border: readToken(style, "--kalaa-border"),
    borderStrong: readToken(style, "--kalaa-border-strong"),
    accent: readToken(style, "--kalaa-accent"),
    onAccent: readToken(style, "--kalaa-on-accent"),
    tooltipSurface: readToken(style, "--kalaa-chart-tooltip-surface"),
    tooltipText: readToken(style, "--kalaa-chart-tooltip-text"),
    tooltipBorder: readToken(style, "--kalaa-chart-tooltip-border"),
    fontFamily: readToken(style, "--kalaa-font-sans"),
  };

  return {
    palette,
    mode: detectMode(el),
    accent: detectAccent(el),
    reducedMotion: detectReducedMotion(),
    revision,
  };
}

/**
 * Reads live Kalaa chart palette tokens, colour mode, accent and `prefers-reduced-motion` state,
 * re-reading automatically whenever `data-theme`, `data-accent`, `data-shape` or OS preferences change.
 */
export function useKalaaChartTheme(ref?: RefObject<Element | null>): KalaaChartTheme {
  const [snapshot, setSnapshot] = useState<KalaaChartTheme>(() => readThemeSnapshot(null, 0));

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const target = ref?.current ?? document.documentElement;

    const refresh = () => {
      setSnapshot((prev) => readThemeSnapshot(ref?.current ?? document.documentElement, prev.revision + 1));
    };

    refresh();

    const observed = new Set<Element>([document.documentElement]);
    if (target) {
      observed.add(target);
      const scoped = target.closest?.("[data-theme], [data-accent], [data-shape]");
      if (scoped) observed.add(scoped);
    }

    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined") {
      observer = new MutationObserver(refresh);
      for (const el of observed) {
        observer.observe(el, {
          attributes: true,
          attributeFilter: ["data-theme", "data-accent", "data-shape", "class", "style"],
        });
      }
    }

    const darkQuery =
      typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const motionQuery =
      typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

    darkQuery?.addEventListener?.("change", refresh);
    motionQuery?.addEventListener?.("change", refresh);

    return () => {
      observer?.disconnect();
      darkQuery?.removeEventListener?.("change", refresh);
      motionQuery?.removeEventListener?.("change", refresh);
    };
  }, [ref]);

  return snapshot;
}
