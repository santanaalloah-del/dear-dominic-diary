import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

function luminance(hex: string): number {
  const rgb = [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = rgb.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground: string, background: string): number {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

describe("Photo Engine readability", () => {
  test("normal text and disabled-control text meet readable contrast", () => {
    expect(contrast("#51212b", "#f8ede5")).toBeGreaterThanOrEqual(7);
    expect(contrast("#6d5058", "#eadfda")).toBeGreaterThanOrEqual(4.5);
  });

  test("overrides opacity on the disabled control itself", () => {
    const css = read("../src/components/photo-engine.css");
    const globalCss = read("../src/styles.css");
    expect(globalCss).toContain(".phone-shell button:disabled");
    expect(css).toContain(".photo-engine-screen button:disabled");
    expect(css).toContain(".photo-engine-screen input:disabled");
    expect(css).toContain("opacity: 1 !important");
    expect(css).toContain("var(--photo-engine-disabled-surface) !important");
  });

  test("uses a stable paper surface instead of the changing time-of-day paper token", () => {
    const css = read("../src/components/photo-engine.css");
    expect(css).toContain("--photo-engine-surface: #f8ede5");
    expect(css).toContain("background: var(--photo-engine-surface) !important");
    expect(css).toContain("background: var(--photo-engine-surface-raised) !important");
  });

  test("the readable surface remains scoped to Photo Engine", () => {
    const screen = read("../src/components/photo-engine-screen.tsx");
    const css = read("../src/components/photo-engine.css");
    expect(screen).toContain('className="photo-engine-screen');
    expect(css).toContain(".photo-engine-screen");
  });
});
