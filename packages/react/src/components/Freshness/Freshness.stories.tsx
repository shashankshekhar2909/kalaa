import { KalaaProvider } from "../../i18n/KalaaProvider";
import { Freshness, type FreshnessProps } from "./Freshness";

// Fixed local-calendar timestamps keep Storybook screenshots deterministic across timezones.
const FIXED_NOW = new Date(2026, 11, 23, 14, 5, 0).getTime();
const FRESH_AS_OF = new Date(2026, 11, 23, 14, 2, 0);
const STALE_AS_OF = new Date(2026, 11, 23, 13, 30, 0);

const fixedClock = () => FIXED_NOW;

export default {
  title: "Components/Freshness",
  component: Freshness,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Displays when operational data was captured, an optional source label, and a warning indicator with icon and text once the data passes its staleness threshold.\n\n**Do:** supply `provenance` on metrics, charts and tables backed by cached or polled feeds, and pass a fixed `now` clock via `KalaaProvider` in tests. **Don\'t:** rely on colour alone to indicate staleness or omit timestamps when data age affects operator decisions.\n\n**Usage**\n\n```tsx\nimport { Freshness } from "@kalaa/react";\n\n<Freshness provenance={{ asOf: "2026-12-23T14:02:00Z", source: "Prometheus" }} />\n```\n\nLoad the `@kalaa/tokens` CSS and fonts once at your app root (see Introduction, Installation).',
      },
    },
  },
  args: {
    provenance: {
      asOf: FRESH_AS_OF,
      staleAfterMs: 15 * 60 * 1000,
    },
  },
  argTypes: {
    provenance: { control: "object" },
    className: { control: false },
  },
  render: (args: FreshnessProps) => (
    <KalaaProvider now={fixedClock}>
      <div style={{ padding: "var(--kalaa-space-4)" }}>
        <Freshness {...args} />
      </div>
    </KalaaProvider>
  ),
};

export const Fresh = {};

export const WithSource = {
  args: {
    provenance: {
      asOf: FRESH_AS_OF,
      source: "Prometheus",
      staleAfterMs: 15 * 60 * 1000,
    },
  },
};

export const Stale = {
  args: {
    provenance: {
      asOf: STALE_AS_OF,
      source: "Prometheus",
      staleAfterMs: 15 * 60 * 1000,
    },
  },
};

export const Unknown = {
  args: {
    provenance: undefined,
  },
};
