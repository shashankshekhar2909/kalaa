import { KalaaProvider, messagesHi, pseudoMessages } from "@kalaa/react";
import type { Preview } from "@storybook/react-vite";
import "@kalaa/tokens/fonts.css";
import "@kalaa/tokens/tokens.css";
import "../stories/foundations.css";
import { kalaaTheme } from "./kalaa-theme";
// Component CSS straight from source (the published package ships the same files joined as styles.css).
import.meta.glob("../../../packages/react/src/components/*/*.css", {
  eager: true,
});
const preview: Preview = {
  globalTypes: {
    locale: {
      description: "Built-in message locale",
      toolbar: {
        title: "Locale",
        icon: "globe",
        items: [
          { value: "en", title: "English" },
          { value: "en-XA", title: "English (pseudo)" },
          { value: "hi", title: "हिन्दी" },
          { value: "ar-RTL-demo", title: "Arabic RTL demo (pseudo)" },
        ],
        dynamicTitle: true,
      },
    },
    dir: {
      description: "Layout direction",
      toolbar: {
        title: "Direction",
        items: [
          { value: "ltr", title: "LTR" },
          { value: "rtl", title: "RTL" },
        ],
        dynamicTitle: true,
      },
    },
    theme: {
      description: "Colour scheme",
      toolbar: {
        title: "Theme",
        icon: "contrast",
        items: [
          { value: "system", title: "System" },
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" },
        ],
        dynamicTitle: true,
      },
    },
    accent: {
      description: "Accent colour",
      toolbar: {
        title: "Accent",
        icon: "paintbrush",
        items: [
          { value: "neel", title: "Neel (indigo)" },
          { value: "geru", title: "Geru (red ochre)" },
          { value: "mayur", title: "Mayur (peacock teal)" },
        ],
        dynamicTitle: true,
      },
    },
    shape: {
      description: "Corner shape",
      toolbar: {
        title: "Shape",
        icon: "box",
        items: [
          { value: "square", title: "Square (default)" },
          { value: "soft", title: "Soft" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "system", accent: "neel", shape: "square", locale: "en", dir: "ltr" },
  decorators: [
    (Story, context) => {
      const root = document.documentElement;
      if (context.globals.theme === "system") root.removeAttribute("data-theme");
      else root.dataset.theme = context.globals.theme;
      if (context.globals.accent === "neel") root.removeAttribute("data-accent");
      else root.dataset.accent = context.globals.accent;
      if (context.globals.shape === "soft") root.dataset.shape = "soft";
      else root.removeAttribute("data-shape");
      const { locale } = context.globals;
      const rtlDemo = locale === "ar-RTL-demo";
      const dir = rtlDemo || context.globals.dir === "rtl" ? "rtl" : "ltr";
      const messages =
        locale === "hi" ? messagesHi : rtlDemo || locale === "en-XA" ? pseudoMessages : undefined;
      const lang = rtlDemo ? "en-XA" : locale;
      root.dir = dir;
      root.lang = lang;
      return (
        <KalaaProvider locale={lang} dir={dir} messages={messages}>
          <Story />
        </KalaaProvider>
      );
    },
  ],
  parameters: {
    a11y: { test: "error" },
    backgrounds: { disable: true },
    layout: "fullscreen",
    docs: { theme: kalaaTheme(), toc: true },
    options: {
      storySort: {
        order: [
          "Introduction",
          "Foundations",
          ["Logo", "Colour", "Typography", "Shape", "Appearance", "Space", "Palette", "Localisation"],
          "Components",
          [
            // Layout
            "AppShell",
            "PageHeader",
            "Card",
            "Divider",
            "KeyValue",
            "Stat",
            "ValueComparison",
            "DataGrid",
            "DataTable",
            "SuggestionReview",
            "EmptyState",
            // Actions
            "Button",
            "ButtonLink",
            "Link",
            "Menu",
            // Forms
            "Field",
            "Input",
            "Textarea",
            "Select",
            "Combobox",
            "MultiSelect",
            "Checkbox",
            "RadioGroup",
            "Switch",
            "Slider",
            "DropZone",
            // Navigation
            "Tabs",
            "Breadcrumbs",
            // Feedback
            "Banner",
            "Badge",
            "StatusBadge",
            "ProgressBar",
            "Meter",
            "MoonPhase",
            "Spinner",
            "Skeleton",
            "Toast",
            // Overlays
            "Dialog",
            "Popover",
            "AppearanceMenu",
            "Tooltip",
            // Content
            "Logo",
            "Icon",
            "Avatar",
            "CodeBlock",
          ],
          "Charts",
          "Blocks",
          "Templates",
          "Examples",
        ],
      },
    },
  },
};
export default preview;
