# @kalaa/tokens

Design tokens, color roles, switchable themes, and self-hosted IBM Plex typography for the Kalaa design system.

- **Version**: 0.2.1
- **License**: Apache-2.0 (Copyright 2026 Shashank Shekhar)
- **Format**: ESM-only (`"type": "module"`). Node.js >= 20.
- **Documentation**: [kalaa.buildwithshashank.com](https://kalaa.buildwithshashank.com)

## Installation

> **Not on npm yet.** `npm install @kalaa/react @kalaa/tokens` currently fails with `npm ERR! 404 Not Found`, because the packages have not been published to the npm registry. Install the tarballs from the [v0.3.2 GitHub Release](https://github.com/shashankshekhar2909/kalaa/releases/tag/v0.3.2) instead. Once Kalaa is on npm, a plain `npm install` will work and this note will go away.

### Install from the GitHub Release

```bash
dl=https://github.com/shashankshekhar2909/kalaa/releases/download/v0.3.2
mkdir -p vendor
for f in kalaa-tokens-0.3.1.tgz SHA256SUMS; do curl -fL --output-dir vendor -O "$dl/$f"; done
(cd vendor && sha256sum -c --ignore-missing SHA256SUMS)
npm install ./vendor/kalaa-tokens-0.3.1.tgz   # or: pnpm add ./vendor/kalaa-tokens-0.3.1.tgz
```

Maintainers build the tarballs with `scripts/release-pack.sh` (output in `release/`).

## CSS Order

Always load tokens before font declarations or component styles:

```tsx
import "@kalaa/tokens/tokens.css"; // 1. DTCG design token custom properties
import "@kalaa/tokens/fonts.css"; // 2. Self-hosted IBM Plex fonts
```

## Fonts by script

Import `@kalaa/tokens/fonts.css` as shown above to enable the bundled IBM Plex Sans Devanagari. The `--kalaa-font-sans` stack already includes it, and the stylesheet's `unicode-range` declarations let the browser fetch Devanagari WOFF2 files only when rendered text needs them. Set `lang="hi"` on the document or relevant content for Hindi. Serve the accompanying `fonts/` directory alongside the stylesheet when loading it directly.

To add Arabic or CJK support, host your own WOFF2 subsets and load their declarations after `fonts.css`. Add the families to the font stack before the system fallback. For example, these declarations show one Arabic subset and one Simplified Chinese subset. Use the ranges and weights supplied by your font vendor for each file.

```css
@font-face {
  font-family: "App Arabic";
  src: url("/fonts/arabic.woff2") format("woff2");
  font-weight: 400;
  font-display: swap;
  unicode-range: U+0600-06FF;
}

@font-face {
  font-family: "App Chinese";
  src: url("/fonts/chinese-han-1.woff2") format("woff2");
  font-weight: 400;
  font-display: swap;
  unicode-range: U+4E00-4EFF;
}

:root:lang(ar) {
  --kalaa-font-sans: "IBM Plex Sans", "IBM Plex Sans Devanagari", "App Arabic", system-ui, sans-serif;
}

:root:lang(zh-Hans) {
  --kalaa-font-sans: "IBM Plex Sans", "IBM Plex Sans Devanagari", "App Chinese", system-ui, sans-serif;
}
```

Set the document's `lang` to match the content and use `dir="rtl"` for Arabic. For multilingual subtrees, apply the same font-stack override on their locale wrapper. Use language-specific CJK fonts for the appropriate glyph forms, with a separate declaration per subset and weight. Keep the WOFF2 subsets out of preload so the browser can fetch only the files needed for the rendered glyphs.

## Accents, Themes & Shapes

Tokens are applied via plain HTML data attributes:

- **Accents**: `neel` (default indigo), `geru` (red ochre), `mayur` (peacock teal).
- **Themes**: `light`, `dark` (omit attribute to follow operating system preference).
- **Shapes**: `square` (default, radius 0), `soft` (`data-shape="soft"`).

```html
<html data-accent="geru" data-theme="dark" data-shape="soft"></html>
```

The same attributes work on any wrapper element to re-theme subtrees:

```html
<div data-accent="geru" data-theme="dark">...</div>
```

## SSR & First-Paint Theme Guidance

Render `data-theme`, `data-accent`, and `data-shape` directly on the `<html>` element on the server, or place a synchronous script in `<head>` to read preferences before the initial render.

## Appearance options

`@kalaa/tokens` ships a framework-free helper (`@kalaa/tokens/theme.js`), a Shadow DOM custom element (`@kalaa/tokens/theme-picker.js`), a pre-paint inline script (`@kalaa/tokens/appearance-script`), and ESM helpers so every Kalaa app shares the same `"kalaa.theme"` `localStorage` key and `<html>` attributes (`data-theme`, `data-accent`, `data-shape`).

- **Theme**: `"auto"` (removes `data-theme` to follow the OS) | `"light"` | `"dark"`
- **Accent colour**: `"neel"` | `"geru"` | `"mayur"`
- **Corners**: `"square"` | `"soft"`

### Plain HTML

Load `theme.js` synchronously in `<head>` so the first paint has the saved colours, and use `<kalaa-theme-picker>` anywhere in your header or toolbar:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta name="color-scheme" content="dark light" />
    <link rel="stylesheet" href="/vendor/kalaa/tokens.css" />
    <link rel="stylesheet" href="/vendor/kalaa/fonts.css" />
    <script src="/vendor/kalaa/theme.js"></script>
    <script src="/vendor/kalaa/theme-picker.js" defer></script>
  </head>
  <body>
    <kalaa-theme-picker label="Appearance"></kalaa-theme-picker>
    <script>
      // Programmatic access:
      console.log(KalaaTheme.get()); // { theme: "auto", accent: "neel", shape: "square" }
      KalaaTheme.set({ theme: "dark", accent: "geru", shape: "soft" });
      KalaaTheme.onChange(function (next) {
        console.log("Appearance changed:", next);
      });
    </script>
  </body>
</html>
```

### React & Bundlers

For bundled apps and server components, import `appearanceScript` for zero-flicker first paint and use `KalaaTheme`, `readAppearance`, `applyAppearance` from `@kalaa/tokens` or `<AppearanceMenu />` and `useAppearance()` from `@kalaa/react`:

```tsx
import { appearanceScript } from "@kalaa/tokens/appearance-script";
import { KalaaTheme, applyAppearance, readAppearance } from "@kalaa/tokens";
import { AppearanceMenu } from "@kalaa/react";

export function RootHeader() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
      <AppearanceMenu />
    </>
  );
}
```

### App defaults

Set the app's own defaults on `<html>`; a viewer's saved choice still wins:

```html
<html data-default-theme="dark" data-default-accent="mayur" data-default-shape="soft"></html>
```

## Font Licensing

Bundled IBM Plex fonts (IBM Plex Sans, IBM Plex Serif, IBM Plex Mono, IBM Plex Sans Devanagari) are distributed under the SIL Open Font License 1.1. License texts are shipped in `./dist/fonts/`.

## License

Apache-2.0 (Copyright 2026 Shashank Shekhar).
