# Kalaa i18n plan (2026-12-11)

Goal: Kalaa's built-in UI text (aria-labels, button labels, announcements) can be localised, and layout works in RTL.
Kalaa ships English + one proof locale (hi). Apps own their content. No translation library dependency.

## Design

- `messages/en.ts`: flat key -> ICU-style string with `{name}` placeholders. English is the default and the type source.
- `<KalaaProvider locale dir messages t?>`: `messages` overrides keys; optional `t(key, values)` lets react-intl / i18next / next-intl plug in.
- `useMessage(key, values)`: precedence = component prop > provider `t` > provider `messages` > English default.
- Numbers, dates, lists, plurals: `Intl` only (NumberFormat, DateTimeFormat, ListFormat, PluralRules).
- `dir` comes from the provider and is set on the root element; CSS uses logical properties.
- No breaking change: with no provider, output is identical to today.

## Phases

1. Provider, message keys, `useMessage`, wire the ~45 hard-coded strings, unit tests. No visual change. (branch i18n-phase1)
2. Logical CSS (inline-start/end), RTL check, per-script font loading rules.
3. Storybook `locale` + `dir` toolbar, `en-XA` pseudo-locale, Playwright matrix subset (hi, ar RTL, en-XA), axe + screenshots.
4. `hi` bundle, docs page, changeset for 0.5.0, release tarballs.

## Risks

- Longer text (hi, de) breaks fixed widths: found with en-XA in phase 3.
- Plural-aware strings (DataTable selection count, chart summaries) need `Intl.PluralRules`, not `s` suffixes.
- Playwright CI job is continue-on-error: fix before relying on the RTL matrix.

## Out of scope

Translating app content, a translation framework, locale detection, automatic string extraction.
