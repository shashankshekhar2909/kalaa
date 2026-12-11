# How Kalaa is built (development workflow and interview talk-track)

Kalaa is a design system: `@kalaa/tokens` (design tokens as CSS variables) and `@kalaa/react` (72 accessible components),
documented in Storybook and a public site. This page explains how a change goes from idea to released package, and the
decisions behind it. The last section is a speaking script.

## 1. Repo layout

| Path              | What                                                                         |
| ----------------- | ---------------------------------------------------------------------------- |
| `packages/tokens` | Style Dictionary build: palette, roles, components, CSS and JSON outputs     |
| `packages/react`  | Components (Base UI primitives, `kl-` CSS classes), i18n, tsup build, Vitest |
| `apps/storybook`  | Storybook 10: stories, docs, toolbars (theme, accent, shape, locale, dir)    |
| `apps/site`       | Public documentation site                                                    |
| `tests/`          | Playwright: every story, light and dark, axe + screenshots                   |
| `.changeset/`     | Pending release notes                                                        |
| `docs/decisions/` | ADRs (why we chose X)                                                        |

pnpm 12 workspace, TypeScript, Node toolchain via `bin/env.sh`.

## 2. Tokens: three layers

`palette` (raw colours) to `roles` (surface, text, accent, border) to `components` (button background, and so on).
Components only read roles and component tokens, never raw palette values. That is what makes dark mode, three accents
(Neel, Geru, Mayur) and square/soft corners possible with no component code. The build also runs a contrast gate:
text/background pairs listed in `contrast-pairs.json` must meet the WCAG tier or the token build fails.

## 3. Writing a component

Each component is a folder: `Button.tsx`, `Button.css`, `Button.test.tsx`, `Button.stories.tsx`.

1. Start from a Base UI primitive when behaviour is non-trivial (focus trap, keyboard, ARIA): Dialog, Select, Switch, Menu.
2. Style with plain CSS using `kl-` classes and token variables only. Logical properties (`margin-inline-start`), never left/right.
3. Built-in text (aria-labels, "Close", chart summaries) goes through `useMessage`, never a hard-coded string.
4. Unit test with Testing Library: roles and names, keyboard, controlled/uncontrolled.
5. Story with `autodocs`, a usage snippet, and a Do / Don't line. The story is the documentation and the test fixture.
6. Props that matter to AI tools are picked up by `scripts/ai-manifest.mjs`, which generates `components.json` and `llms.txt`.

## 4. The quality gates (what runs, in order)

| Gate               | Command                | Catches                                      |
| ------------------ | ---------------------- | -------------------------------------------- |
| Build              | `pnpm build`           | Token contrast failures, type errors in tsup |
| Typecheck and lint | `pnpm check`           | TypeScript 7 errors, lint                    |
| Format             | `pnpm format:check`    | Prettier drift                               |
| Unit tests         | `pnpm test`            | Behaviour, i18n precedence, no physical CSS  |
| Storybook build    | `pnpm build-storybook` | Broken stories and imports                   |
| Playwright + axe   | `pnpm test:stories`    | WCAG 2.2 AA violations, visual regressions   |

Playwright visits every story in light and dark (plus a smoke subset across accents and shape), runs axe with the
WCAG 2.0/2.1/2.2 A and AA tags, and compares a screenshot. CI blocks on it.

## 5. Release

Changesets: each user-facing change adds a `.changeset/*.md` with a bump type (patch, minor, major). `pnpm version-packages`
bumps versions and the changelog. `scripts/release-pack.sh` builds and packs tarballs; apps vendor those tarballs
(Kalaa is not on npm). Storybook is deployed with `scripts/deploy-storybook.sh`. Nothing ships without a changeset.

## 6. Case study: adding i18n (December 2026)

Goal: make Kalaa's built-in text localisable and layouts work right-to-left, without breaking anyone.

- **Plan first** (`docs/i18n-plan.md`): four phases, each independently shippable and verified.
  1. `KalaaProvider` + `useMessage` + a 166-key English catalog. With no provider the output is byte-identical (checked on 22 server-rendered fixtures).
  2. Logical CSS, `useDirection`, Base UI direction for portals, and a guard test that fails if physical left/right CSS creeps back.
  3. A pseudo-locale (`en-XA`: accented, padded about 40%) plus Storybook locale and direction toolbars, and RTL/pseudo cases in Playwright.
  4. A Hindi bundle, docs and a minor changeset.
- **Design choice:** no i18n library dependency. Kalaa owns only its own strings. Apps plug in react-intl or i18next through one `t(key, values)` adapter. Precedence: component prop, then adapter, then provider messages, then English.
- **How it was run:** I wrote the plan and per-phase briefs; a coding agent implemented each phase; I verified each one independently (build, typecheck, tests, browser run) before committing.
- **What verification caught that the agent's own checks missed:**
  - Its pseudo-locale and Hindi tests used a file extension Vitest does not include, so they never ran (the green count was wrong).
  - In RTL, the Switch thumb slid off the track and was invisible. Axe passed and the screenshot test passed, because the diff was under the 0.2% tolerance. I found it by looking at the screenshot, fixed it with `margin-inline-start`, and deleted the baseline to regenerate it.
  - The dialog locale screenshots only captured the closed trigger, because the dialog is a portal; the first "fix" captured a 36px strip. Capturing the viewport fixed it.
  - The generated AI docs lost prop defaults when defaults moved into the catalog; the manifest generator now reads the catalog.
- **Lesson:** automated checks tell you what they check. Screenshots with a tolerance and axe do not prove a layout is right. Look at the RTL output yourself, and treat "tests pass" from an agent as a claim to verify.

## 7. Known weak spots (say these before they are asked)

- Screenshot tolerance (0.2%) can hide small defects; RTL baselines need a human look.
- Baselines are generated on one machine; CI runners may render fonts differently.
- Plural handling avoids plural forms rather than using `Intl.PluralRules`; fine for en/hi, not for Arabic or Russian.
- Hindi strings are not yet reviewed by a second native reader.
- Not published to npm; consumers vendor tarballs.

## 8. Talk-track

**Thirty seconds.** "Kalaa is a design system I built: a token package and 72 React components on Base UI, documented in Storybook. Every
component is tested for accessibility and visually in light and dark mode on every change, and CI blocks on it. I recently added
localisation and right-to-left support without breaking existing users."

**Two minutes.** Tokens in three layers so theming costs no component code. Component folder: code, CSS, test, story. Storybook is
both the docs and the test fixture: Playwright walks every story, runs axe for WCAG 2.2 AA and compares screenshots. Changesets for
versioning, tarballs for release. Then the i18n story from section 6: plan in phases, byte-identical default output, an adapter instead
of a library dependency, a pseudo-locale to find layout breakage early.

**If asked "what went wrong?"** The RTL switch. Everything was green and the control was broken. Explain the tolerance, how I found it
(looked at the screenshot), and what I changed (logical CSS, regenerate baseline, note in this doc).

**If asked "why Base UI / why no CSS-in-JS / why no library for i18n?"** Base UI: accessible behaviour without imposed styling.
Plain CSS and tokens: themeable by variables, no runtime cost. No i18n library: the system owns about 170 strings; an adapter lets
each app keep its own stack.

**If asked about AI tooling.** Briefs with explicit scope and no-go areas, independent verification of every phase, and I list what
the agent got wrong (section 6). The point is judgement and verification, not typing speed.
