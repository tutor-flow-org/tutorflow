/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const theme = readFileSync(new URL("./cabinet-theme.module.css", import.meta.url), "utf8");

const color = (name: string) => {
  const value = theme.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1];
  if (!value) throw new Error(`Не найден цвет ${name}`);
  return value;
};
function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = hex
    .slice(1)
    .match(/../g)!
    .map((part) => {
      const channel = parseInt(part, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
function contrast(first: string, second: string) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0]! + 0.05) / (values[1]! + 0.05);
}

describe("Issue #192: контраст обычного текста не ниже WCAG AA", () => {
  it("сохраняет читаемость основного и вторичного текста на бумажной подложке", () => {
    expect(contrast(color("color-ink"), color("cab-bg"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color("color-muted"), color("cab-bg"))).toBeGreaterThanOrEqual(4.5);
  });
  it("сохраняет читаемость основной кнопки и ошибки", () => {
    expect(contrast(color("color-blue"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color("color-error"), "#fff0f2")).toBeGreaterThanOrEqual(4.5);
  });
});
