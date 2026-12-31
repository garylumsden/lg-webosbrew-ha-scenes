import { describe, expect, test } from "vitest";
import { iconGlyph } from "../src/board/icons.ts";

const CODES = { sofa: "F04B9", palette: "F03D8" };

describe("iconGlyph", () => {
  test("gives the glyph of an mdi icon", () => {
    expect(iconGlyph("mdi:sofa", "palette", CODES)).toBe("\u{F04B9}");
  });

  test("treats the hass prefix as mdi", () => {
    expect(iconGlyph("hass:sofa", "palette", CODES)).toBe("\u{F04B9}");
  });

  test("falls back for a missing icon", () => {
    expect(iconGlyph(undefined, "palette", CODES)).toBe("\u{F03D8}");
  });

  // Every JavaScript object has members with these names, which are not icons of the font.
  test.each(["mdi:constructor", "mdi:toString", "hass:__proto__"])("falls back for the name %s", (icon) => {
    expect(iconGlyph(icon, "palette", CODES)).toBe("\u{F03D8}");
  });

  test("falls back for another icon set", () => {
    expect(iconGlyph("phu:sofa", "palette", CODES)).toBe("\u{F03D8}");
  });

  test("falls back for an unknown name", () => {
    expect(iconGlyph("mdi:no-such", "palette", CODES)).toBe("\u{F03D8}");
  });
});
