# ADR-001: Grow the icon set by vendoring RuneIcons and Lucide outline paths

Status: accepted (2026-11-28, Shashank). Reviewed by product-designer and tech-lead.

## Decision

Kalaa copies selected outline icons into its own `iconPaths` (as single `d` strings) instead of depending on an
icon package at runtime. Sources, pinned:

| Source                                                                     | Version                                                        | Licence                                                                                  | Used for                      |
| -------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------- |
| [RuneIcons](https://github.com/Runeicons/runeicons) outline ("normal") set | commit `fdc4861de160032d9ff0bcc58b4c62e849e5596b` (2026-11-21) | Apache-2.0 (icons only; brand logos and site code are excluded and must never be copied) | first choice                  |
| [Lucide](https://github.com/lucide-icons/lucide)                           | release `1.83.0` (2026-11-28)                                  | ISC                                                                                      | icons RuneIcons does not have |

RuneIcons' outline set appears to be derived from Lucide (same names and geometry), so the two sources match visually.
`THIRD_PARTY_NOTICES.md` carries both licences.

## Rules

- Kalaa renders every icon at **stroke 1.75**, round caps and joins, no fill, `currentColor` only (unchanged).
- Imported icons live in a generated file (`iconPaths.vendor.ts`) with a provenance comment per entry; hand-drawn
  icons in `Icon.tsx` are never overwritten (the import script rejects any collision with a hand-drawn name).
- One source per icon family where possible. No duotone, fill, pixelated or glass styles. No brand logos.
- Adding icons later: add a row to the list below, re-run the import script at the pinned versions, review the
  Storybook compare grid.

## First batch (34 icons; external-link and chevrons already exist)

| Kalaa name | Source | Upstream icon       |
| ---------- | ------ | ------------------- |
| dashboard  | lucide | layout-grid         |
| server     | rune   | code/server         |
| cpu        | lucide | cpu                 |
| memory     | lucide | memory-stick        |
| container  | rune   | documents/box       |
| storage    | lucide | hard-drive          |
| database   | lucide | database            |
| network    | lucide | network             |
| service    | lucide | plug                |
| ai         | lucide | sparkles            |
| model      | lucide | brain               |
| backup     | rune   | documents/archive   |
| restore    | rune   | schedule/history    |
| power      | rune   | other/zap           |
| reboot     | rune   | arrows/rotate-cw    |
| terminal   | rune   | code/terminal       |
| report     | rune   | documents/file-text |
| briefing   | lucide | newspaper           |
| agent      | lucide | bot                 |
| team       | rune   | identity/users      |
| social     | rune   | tools/share-2       |
| mail       | rune   | messaging/mail      |
| alert      | lucide | bell                |
| calendar   | rune   | schedule/calendar   |
| chart-line | rune   | metrics/chart-line  |
| chart-bar  | rune   | metrics/chart-bar   |
| link       | rune   | code/link           |
| globe      | rune   | other/globe         |
| play       | rune   | playback/play       |
| pause      | lucide | pause               |
| stop       | lucide | square              |
| lock       | rune   | identity/lock       |
| unlock     | rune   | identity/lock-open  |
| eye        | lucide | eye                 |

## Notes

- 2026-11-28: dashboard, pause, stop, eye (multi-path in RuneIcons) and ai (RuneIcons file has a filled clip
  rectangle) were rejected by the import validation and taken from Lucide instead (same geometry family).

## Consequences

- Zero new runtime dependencies; Kalaa's Icon API unchanged. `IconName` only grows, so the release is a minor bump
  (0.4.0). Rollback for an app = repoint to the 0.3.2 tarball.
- Lucide icons are multi-element SVGs (rect, circle, line, polyline); the import script converts them to one path.
- Re-importing is a deliberate act (bump the pinned versions in this ADR, re-run, review the visual diff).
