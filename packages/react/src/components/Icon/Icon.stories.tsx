import { useEffect, useState } from "react";
import { AppShell } from "../AppShell/AppShell";
import { Button } from "../Button/Button";
import { Icon, iconNames, type IconName, type IconSize } from "./Icon";
import { vendorIconPaths } from "./iconPaths.vendor";

const importedIconSet = new Set<string>(Object.keys(vendorIconPaths));

type IconFilter = "All" | "Hand-drawn" | "Imported";
const filterOptions: IconFilter[] = ["All", "Hand-drawn", "Imported"];
const sizeOptions: IconSize[] = ["sm", "md", "lg"];

function getFilteredIcons(filter: IconFilter): IconName[] {
  if (filter === "Hand-drawn") {
    return iconNames.filter((name) => !importedIconSet.has(name));
  }
  if (filter === "Imported") {
    return iconNames.filter((name) => importedIconSet.has(name));
  }
  return iconNames;
}

type GalleryArgs = {
  size?: IconSize;
  filter?: IconFilter;
};

function IconGalleryView({ size = "md", filter = "All" }: GalleryArgs) {
  const [activeSize, setActiveSize] = useState<IconSize>(size);
  const [activeFilter, setActiveFilter] = useState<IconFilter>(filter);

  useEffect(() => {
    setActiveSize(size);
  }, [size]);

  useEffect(() => {
    setActiveFilter(filter);
  }, [filter]);

  const visibleIcons = getFilteredIcons(activeFilter);

  return (
    <div
      style={{
        display: "grid",
        gap: "var(--kalaa-space-4)",
        padding: "var(--kalaa-space-4)",
        fontFamily: "var(--kalaa-font-sans)",
        color: "var(--kalaa-text)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--kalaa-space-3)",
        }}
      >
        <div
          role="group"
          aria-label="Filter icons by source"
          style={{ display: "inline-flex", flexWrap: "wrap", gap: "var(--kalaa-space-1)" }}
        >
          {filterOptions.map((option) => {
            const selected = activeFilter === option;
            const count = getFilteredIcons(option).length;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveFilter(option)}
                style={{
                  padding: "var(--kalaa-space-1) var(--kalaa-space-3)",
                  border: "1px solid",
                  borderColor: selected ? "var(--kalaa-accent)" : "var(--kalaa-border)",
                  borderRadius: "var(--kalaa-radius-md)",
                  background: selected ? "var(--kalaa-accent)" : "var(--kalaa-surface)",
                  color: selected ? "var(--kalaa-on-accent)" : "var(--kalaa-text)",
                  fontFamily: "var(--kalaa-font-sans)",
                  fontSize: "var(--kalaa-font-size-xs)",
                  fontWeight: "var(--kalaa-font-weight-medium)",
                  cursor: "pointer",
                }}
              >
                {option} ({count})
              </button>
            );
          })}
        </div>
        <div
          role="group"
          aria-label="Icon size"
          style={{ display: "inline-flex", gap: "var(--kalaa-space-1)" }}
        >
          {sizeOptions.map((option) => {
            const selected = activeSize === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                onClick={() => setActiveSize(option)}
                style={{
                  padding: "var(--kalaa-space-1) var(--kalaa-space-2)",
                  border: "1px solid",
                  borderColor: selected ? "var(--kalaa-accent)" : "var(--kalaa-border)",
                  borderRadius: "var(--kalaa-radius-md)",
                  background: selected ? "var(--kalaa-accent)" : "var(--kalaa-surface)",
                  color: selected ? "var(--kalaa-on-accent)" : "var(--kalaa-text)",
                  fontFamily: "var(--kalaa-font-mono)",
                  fontSize: "var(--kalaa-font-size-xs)",
                  cursor: "pointer",
                }}
              >
                {option}
              </button>
            );
          })}
        </div>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(116px, 1fr))",
          gap: "var(--kalaa-space-3)",
        }}
      >
        {visibleIcons.map((name) => (
          <div
            key={name}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "var(--kalaa-space-2)",
              padding: "var(--kalaa-space-3) var(--kalaa-space-2)",
              border: "1px solid var(--kalaa-border)",
              borderRadius: "var(--kalaa-radius-md)",
              background: "var(--kalaa-surface)",
              color: "var(--kalaa-text)",
              textAlign: "center",
            }}
          >
            <Icon name={name} size={activeSize} />
            <span
              style={{
                fontFamily: "var(--kalaa-font-mono)",
                fontSize: "var(--kalaa-font-size-xs)",
                color: "var(--kalaa-text)",
              }}
            >
              {name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

type GridCheckArgs = {
  size?: IconSize;
  filter?: IconFilter;
};

function IconGridCheckView({ size = "lg", filter = "All" }: GridCheckArgs) {
  const visibleIcons = getFilteredIcons(filter);
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(116px, 1fr))",
        gap: "var(--kalaa-space-3)",
        padding: "var(--kalaa-space-4)",
        fontFamily: "var(--kalaa-font-sans)",
        color: "var(--kalaa-text)",
      }}
    >
      {visibleIcons.map((name) => (
        <div
          key={name}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "var(--kalaa-space-2)",
            padding: "var(--kalaa-space-3) var(--kalaa-space-2)",
            border: "1px solid var(--kalaa-border)",
            borderRadius: "var(--kalaa-radius-md)",
            background: "var(--kalaa-surface)",
          }}
        >
          <div
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "var(--kalaa-space-6)",
              height: "var(--kalaa-space-6)",
              boxSizing: "border-box",
              backgroundColor: "var(--kalaa-surface)",
              backgroundImage:
                "linear-gradient(to right, var(--kalaa-border) 1px, transparent 1px), linear-gradient(to bottom, var(--kalaa-border) 1px, transparent 1px)",
              backgroundSize: "var(--kalaa-space-1) var(--kalaa-space-1)",
              outline: "1px solid var(--kalaa-border)",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: "calc(var(--kalaa-space-1) / 2)",
                border: "1px dashed var(--kalaa-border-strong)",
                boxSizing: "border-box",
                pointerEvents: "none",
              }}
            />
            <Icon name={name} size={size} style={{ position: "relative" }} />
          </div>
          <span
            style={{
              fontFamily: "var(--kalaa-font-mono)",
              fontSize: "var(--kalaa-font-size-xs)",
              color: "var(--kalaa-text)",
            }}
          >
            {name}
          </span>
        </div>
      ))}
    </div>
  );
}

type ComparePair = {
  group: string;
  handDrawn: { name: IconName; text: string; action: string; nav: string };
  imported: { name: IconName; text: string; action: string; nav: string };
};

const comparePairs: ComparePair[] = [
  {
    group: "Rotation & recovery",
    handDrawn: { name: "refresh", text: "Refresh feed", action: "Refresh", nav: "Sync queue" },
    imported: { name: "reboot", text: "Reboot worker", action: "Reboot", nav: "Worker nodes" },
  },
  {
    group: "Status & notifications",
    handDrawn: { name: "info", text: "Catalog notice", action: "Details", nav: "Audit notes" },
    imported: { name: "alert", text: "Threshold alert", action: "Alerts", nav: "Alert rules" },
  },
  {
    group: "Ingest & archiving",
    handDrawn: { name: "upload", text: "Upload batch", action: "Upload CSV", nav: "CSV imports" },
    imported: { name: "backup", text: "Backup snapshot", action: "Backup", nav: "Archives" },
  },
  {
    group: "Inspection & lookup",
    handDrawn: { name: "search", text: "Search catalog", action: "Search", nav: "Lookup" },
    imported: { name: "eye", text: "Preview record", action: "Inspect", nav: "Review preview" },
  },
];

const sizeSpec: Array<{ size: IconSize; fontSize: string; label: string }> = [
  { size: "sm", fontSize: "var(--kalaa-font-size-sm)", label: "sm (16px)" },
  { size: "md", fontSize: "var(--kalaa-font-size-base)", label: "md (20px)" },
  { size: "lg", fontSize: "var(--kalaa-font-size-md)", label: "lg (24px)" },
];

function IconCompareView() {
  return (
    <div
      style={{
        display: "grid",
        gap: "var(--kalaa-space-4)",
        padding: "var(--kalaa-space-4)",
        fontFamily: "var(--kalaa-font-sans)",
        color: "var(--kalaa-text)",
      }}
    >
      {comparePairs.map((pair) => (
        <section
          key={pair.group}
          aria-label={pair.group}
          style={{
            display: "grid",
            gap: "var(--kalaa-space-3)",
            padding: "var(--kalaa-space-4)",
            border: "1px solid var(--kalaa-border)",
            borderRadius: "var(--kalaa-radius-md)",
            background: "var(--kalaa-surface)",
          }}
        >
          <div
            style={{
              fontSize: "var(--kalaa-font-size-xs)",
              fontWeight: "var(--kalaa-font-weight-semibold)",
              color: "var(--kalaa-text-muted)",
            }}
          >
            {pair.group}: {pair.handDrawn.name} (hand-drawn) vs {pair.imported.name} (imported)
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
              gap: "var(--kalaa-space-3)",
            }}
          >
            {[
              { tag: "Hand-drawn", entry: pair.handDrawn },
              { tag: "Imported", entry: pair.imported },
            ].map(({ tag, entry }) => (
              <div
                key={entry.name}
                style={{
                  display: "grid",
                  gap: "var(--kalaa-space-3)",
                  padding: "var(--kalaa-space-3)",
                  border: "1px solid var(--kalaa-border)",
                  borderRadius: "var(--kalaa-radius-sm)",
                  background: "var(--kalaa-bg)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "var(--kalaa-space-2)",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "var(--kalaa-font-mono)",
                      fontSize: "var(--kalaa-font-size-xs)",
                      fontWeight: "var(--kalaa-font-weight-semibold)",
                    }}
                  >
                    {entry.name}
                  </span>
                  <span
                    style={{
                      fontSize: "var(--kalaa-font-size-xs)",
                      color: "var(--kalaa-text-muted)",
                    }}
                  >
                    {tag}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "var(--kalaa-space-4)",
                  }}
                >
                  {sizeSpec.map(({ size, fontSize, label }) => (
                    <span
                      key={size}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "var(--kalaa-space-2)",
                        fontSize,
                      }}
                    >
                      <Icon name={entry.name} size={size} />
                      <span>
                        {entry.text} ({label})
                      </span>
                    </span>
                  ))}
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "var(--kalaa-space-3)",
                  }}
                >
                  <Button variant="secondary" size="sm" iconStart={<Icon name={entry.name} size="sm" />}>
                    {entry.action}
                  </Button>
                  <div className="kl-menu" style={{ minWidth: 0, boxShadow: "none" }}>
                    <div className="kl-menu__item">
                      <span className="kl-menu__icon" aria-hidden="true">
                        <Icon name={entry.name} size="sm" />
                      </span>
                      <span>{entry.action}</span>
                    </div>
                  </div>
                  <nav
                    aria-label={`${entry.name} navigation example`}
                    style={{
                      background: "var(--kalaa-surface)",
                      border: "1px solid var(--kalaa-border)",
                      borderRadius: "var(--kalaa-radius-md)",
                      padding: "var(--kalaa-space-1)",
                    }}
                  >
                    <AppShell.NavItem href={`#${entry.name}`} icon={<Icon name={entry.name} size="sm" />}>
                      {entry.nav}
                    </AppShell.NavItem>
                  </nav>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export default {
  title: "Components/Icon",
  component: Icon,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          'Hand-drawn and imported outline icons for operational interfaces: inline 24×24 SVG strokes using `currentColor`. Decorative by default (`aria-hidden="true"`); pass `label` when the icon stands alone without text.\n\n**How to add an icon:** add a single entry to `handDrawnIconPaths` in `packages/react/src/components/Icon/Icon.tsx` (path data on a `0 0 24 24` grid, 1.75 stroke, round caps and joins, no colour literals) or vendor an outline icon via `docs/decisions/ADR-001-icons-vendor.md` into `iconPaths.vendor.ts`. Its key becomes part of `IconName` and `iconNames` automatically.\n\n**Do:** keep icons decorative beside text labels, and set `label` on icon-only controls. **Don\'t:** hard-code hex colours on icons; let them inherit `currentColor` from their parent.\n\n**Usage**\n\n```tsx\nimport { Icon, Button } from "@kalaa/react";\n\n<Button iconStart={<Icon name="upload" size="sm" />}>Import CSV</Button>\n```\n\nLoad the `@kalaa/tokens` CSS and fonts once at your app root (see Introduction, Installation).',
      },
    },
  },
  args: { name: "search", size: "md" },
  argTypes: {
    name: { control: "select", options: iconNames },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    label: { control: "text" },
    className: { control: false },
    ref: { control: false },
  },
};

export const Default = {};

export const Gallery = {
  args: { size: "md" as IconSize, filter: "All" as IconFilter },
  argTypes: {
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    filter: { control: "inline-radio", options: ["All", "Hand-drawn", "Imported"] },
    name: { control: false },
    label: { control: false },
  },
  parameters: {
    docs: {
      description: {
        story:
          'Full icon catalog with each `IconName` rendered above its token key. Filter between **All**, **Hand-drawn** and **Imported** (derived from `Object.keys(vendorIconPaths)`), or switch sizes (`sm` 16px, `md` 20px, `lg` 24px).\n\n**Usage**\n\n```tsx\nimport { Icon, iconNames } from "@kalaa/react";\n\n{iconNames.map((name) => (\n  <Icon key={name} name={name} size="md" />\n))}\n```',
      },
    },
  },
  render: (args: GalleryArgs) => <IconGalleryView {...args} />,
};

export const GridCheck = {
  name: "Grid check",
  args: { size: "lg" as IconSize, filter: "All" as IconFilter },
  argTypes: {
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    filter: { control: "inline-radio", options: ["All", "Hand-drawn", "Imported"] },
    name: { control: false },
    label: { control: false },
  },
  parameters: {
    docs: {
      description: {
        story:
          'Optical grid inspection at `lg` (24×24px) over a token-only CSS 24×24 grid overlay with the 2px live-area inset (`20×20` dashed boundary) visible.\n\n**Usage**\n\n```tsx\n<Icon name="server" size="lg" />\n```',
      },
    },
  },
  render: IconGridCheckView,
};

export const Compare = {
  argTypes: {
    name: { control: false },
    size: { control: false },
    label: { control: false },
  },
  parameters: {
    docs: {
      description: {
        story:
          'Side-by-side optical weight and alignment check pairing hand-drawn icons with imported icons of similar geometry (`refresh` vs `reboot`, `info` vs `alert`, `upload` vs `backup`, `search` vs `eye`) across `sm`/`md`/`lg` with matching IBM Plex Sans text, inside a `Button`, a static menu row, and an `AppShell.NavItem` row.\n\n**Usage**\n\n```tsx\n<Button size="sm" iconStart={<Icon name="reboot" size="sm" />}>Reboot</Button>\n<AppShell.NavItem href="#nodes" icon={<Icon name="reboot" size="sm" />}>Worker nodes</AppShell.NavItem>\n```',
      },
    },
  },
  render: IconCompareView,
};
