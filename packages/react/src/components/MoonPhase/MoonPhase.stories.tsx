import { useState } from "react";
import { KalaaProvider } from "../../i18n/KalaaProvider";
import { Button } from "../Button/Button";
import { MoonPhase } from "./MoonPhase";

export default {
  title: "Components/MoonPhase",
  component: MoonPhase,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          'Sixteen-phase lunar indicator (`kalā`) rendered as a pure SVG disc with a computed terminator ellipse and semantic Kalaa tokens.\n\n**Do:** pair with a clear `label` or `valueText` so screen-reader and sighted users get exact meaning alongside the phase disc. **Don\'t:** use colour alone or omit text when communicating operational status; use `variant="status"` or `variant="progress"` with a label.\n\n**Usage**\n\n```tsx\nimport { MoonPhase } from "@kalaa/react";\n\n<MoonPhase value={0.5} variant="status" label="Full sync" tone="success" />\n```\n\nLoad the `@kalaa/tokens` CSS and fonts once at your app root (see Introduction, Installation).',
      },
    },
  },
  args: {
    value: 0.375,
    phases: 16,
    variant: "indicator",
    size: "md",
    tone: "accent",
    animate: false,
  },
  argTypes: {
    value: { control: { type: "range", min: 0, max: 1, step: 0.0625 } },
    phases: { control: "inline-radio", options: [16, 8, 4] },
    variant: { control: "inline-radio", options: ["indicator", "progress", "status"] },
    label: { control: "text" },
    valueText: { control: "text" },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    tone: { control: "select", options: ["neutral", "accent", "success", "warning", "danger"] },
    animate: { control: "boolean" },
    className: { control: false },
    ref: { control: false },
  },
};

export const Default = {
  args: {
    value: 0.375,
    label: "Waxing gibbous",
  },
};

export const AllSixteenPhases = {
  render: () => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, minmax(140px, 1fr))",
        gap: "var(--kalaa-space-4)",
        padding: "var(--kalaa-space-4)",
      }}
    >
      {Array.from({ length: 16 }, (_, idx) => {
        const value = idx / 16;
        return (
          <div
            key={idx}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--kalaa-space-3)",
              padding: "var(--kalaa-space-3)",
              background: "var(--kalaa-surface)",
              border: "1px solid var(--kalaa-border)",
              borderRadius: "var(--kalaa-radius-md)",
            }}
          >
            <MoonPhase value={value} size="lg" />
            <div style={{ display: "grid", gap: "2px", fontFamily: "var(--kalaa-font-sans)" }}>
              <span
                style={{
                  fontSize: "var(--kalaa-font-size-xs)",
                  fontWeight: "var(--kalaa-font-weight-semibold)",
                  color: "var(--kalaa-text)",
                }}
              >
                Kalā {idx}
              </span>
              <span
                style={{
                  fontSize: "var(--kalaa-font-size-xs)",
                  color: "var(--kalaa-text-muted)",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {idx}/16 ({Math.round(value * 100)}%)
              </span>
            </div>
          </div>
        );
      })}
    </div>
  ),
};

export const Variants = {
  render: () => (
    <div
      style={{
        display: "grid",
        gap: "var(--kalaa-space-4)",
        padding: "var(--kalaa-space-4)",
        justifyItems: "start",
      }}
    >
      <MoonPhase value={0.25} variant="indicator" label="First quarter indicator" />
      <MoonPhase
        value={0.62}
        variant="progress"
        label="Catalog reindex"
        valueText="62% complete"
        tone="accent"
      />
      <MoonPhase value={0.5} variant="status" label="Cluster healthy" tone="success" />
    </div>
  ),
};

export const Tones = {
  render: () => (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "var(--kalaa-space-3)",
        padding: "var(--kalaa-space-4)",
      }}
    >
      <MoonPhase value={0.25} variant="status" tone="neutral" label="Draft" />
      <MoonPhase value={0.375} variant="status" tone="accent" label="In progress" />
      <MoonPhase value={0.5} variant="status" tone="success" label="Healthy" />
      <MoonPhase value={0.75} variant="status" tone="warning" label="Degraded" />
      <MoonPhase value={0.875} variant="status" tone="danger" label="Attention needed" />
    </div>
  ),
};

export const Sizes = {
  render: () => (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "var(--kalaa-space-6)",
        padding: "var(--kalaa-space-4)",
      }}
    >
      <MoonPhase value={0.375} size="sm" label="Small (16px)" />
      <MoonPhase value={0.375} size="md" label="Medium (24px)" />
      <MoonPhase value={0.375} size="lg" label="Large (32px)" />
    </div>
  ),
};

function ReducedMotionDemo() {
  const [step, setStep] = useState(4);
  const value = step / 16;
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "var(--kalaa-space-4)",
        padding: "var(--kalaa-space-4)",
      }}
    >
      <MoonPhase
        value={value}
        variant="progress"
        label="Animated cycle"
        valueText={`${Math.round(value * 100)}% (step ${step} of 16)`}
        animate
        size="lg"
      />
      <Button variant="secondary" size="sm" onClick={() => setStep((s) => (s + 2) % 16)}>
        Advance phase
      </Button>
    </div>
  );
}

export const ReducedMotion = {
  render: () => <ReducedMotionDemo />,
};

export const RightToLeft = {
  render: () => (
    <KalaaProvider asRoot dir="rtl">
      <div
        style={{
          display: "grid",
          gap: "var(--kalaa-space-3)",
          padding: "var(--kalaa-space-4)",
          justifyItems: "start",
        }}
      >
        <MoonPhase value={0.25} variant="indicator" label="الربع الأول" />
        <MoonPhase value={0.62} variant="progress" label="تقدم المزامنة" valueText="62%" />
        <MoonPhase value={0.5} variant="status" tone="success" label="مكتمل" />
      </div>
    </KalaaProvider>
  ),
};
