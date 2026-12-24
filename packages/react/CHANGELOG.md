# @kalaa/react

## 0.6.0

### Minor Changes

- Add data freshness and provenance: `Freshness`, `useFreshness`, a `KalaaProvider` `now` clock, and an optional `provenance` prop on Stat, StatTrend, Sparkline, chart frames, the d3 charts, Table, DataTable and DataGrid. Add the `MoonPhase` component (16 kalā phases; indicator, progress and status variants) with en and hi messages.

## 0.5.0

### Minor Changes

- Add `DataGrid`: a table with search, single and multi-column sort, pagination, expandable rows, pinned start/end columns, a sticky header, loading/empty/error states and a server-side (`manual`) mode. Add `@kalaa/react/d3`, a separate entry with d3-based `D3Chart` (draw your own chart with Kalaa colours and axes), `AreaChart`, `ScatterChart`, `Treemap` and `ForceGraph`. Apps that never import `@kalaa/react/d3` do not load d3.
- ae0f19d: Localise Kalaa's built-in UI labels and announcements with `KalaaProvider`. Use the bundled Hindi catalog, override individual messages, or connect your translation library. The provider supports right-to-left layouts, and the bundled pseudo-locale helps test longer strings. Existing usages continue to work with English defaults.

## 0.4.0

### Minor Changes

- 34 new icons (60 total): dashboard, server, cpu, memory, container, storage, database, network, service, ai, model,
  backup, restore, power, reboot, terminal, report, briefing, agent, team, social, mail, alert, calendar, chart-line,
  chart-bar, link, globe, play, pause, stop, lock, unlock, eye. Imported from RuneIcons (Apache-2.0) and Lucide (ISC)
  outline sets as single paths, rendered at Kalaa's 1.75 stroke (ADR-001). Existing icon names and paths are unchanged.
  Licence notices ship in THIRD_PARTY_NOTICES.md and LICENSES/. New Storybook stories: Gallery, Grid check, Compare.

## 0.3.2

### Patch Changes

- c918e6f: AppearanceMenu: the trigger is a native button with Button's classes, so the popover anchors correctly in React 18 apps too.

## 0.3.1

### Patch Changes

- 6504379: Apps can set their own appearance defaults with `<html data-default-theme="dark" data-default-accent="mayur" data-default-shape="soft">`.
  theme.js, the pre-paint appearance script, `readAppearance()` and `AppearanceMenu` honour them; a choice the viewer saved still wins.

## 0.3.0

### Minor Changes

- e97cc3c: Add shared appearance options (theme, accent colour, corner shape) for plain-HTML and React apps:

  - `@kalaa/tokens`: export `@kalaa/tokens/theme.js` (`KalaaTheme` helper with `"kalaa.theme"` `localStorage` persistence and cross-tab `storage` sync), `@kalaa/tokens/theme-picker.js` (`<kalaa-theme-picker>` Shadow DOM custom element), `@kalaa/tokens/appearance-script` pre-paint inline script, and ESM helpers `KalaaTheme`, `readAppearance`, `applyAppearance`, `appearanceOptions`, and `accentSwatches` derived from real token palette values.
  - `@kalaa/react`: add `AppearanceMenu` component (`Popover` + `RadioGroup` with `Theme`, `Accent colour`, and `Corners` groups and palette swatch dots) and `useAppearance()` hook.

- f76e666: Initial release candidate 0.3.0 prepared for public npm publishing:

  - Relicensed under Apache-2.0 with copyright 2026 Shashank Shekhar.
  - Added public repository metadata, provenance configuration, issue tracker, and package keywords.
  - Cleaned declaration emits to exclude story and test definitions from distributed packages.
  - Configured source maps without embedded sourcesContent to reduce package payload size.
  - Constrained Toast generic type parameter `Data extends object` to ensure clean compilation under `skipLibCheck: false`.
  - Added GitHub Actions workflows for continuous integration and trusted npm publishing via OIDC.
  - Updated CI and release workflows to Node 24 and kept the React version label in sync with package metadata.
