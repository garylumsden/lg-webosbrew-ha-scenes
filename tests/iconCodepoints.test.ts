import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { iconCodepoints } from "../scripts/icon-codepoints.ts";
import type { IconMeta } from "../scripts/icon-codepoints.ts";
import { FALLBACK_ICON } from "../src/board/icons.ts";

// The icon set's own list, from the pinned package.
const meta: IconMeta[] = JSON.parse(readFileSync("node_modules/@mdi/svg/meta.json", "utf8"));

describe("iconCodepoints", () => {
  test("maps each icon name to its codepoint", () => {
    expect(iconCodepoints(meta).sofa).toBe("F04B9");
  });

  test("holds every icon of the set", () => {
    expect(Object.keys(iconCodepoints(meta))).toHaveLength(7447);
  });

  test("holds each fallback icon", () => {
    const codepoints = iconCodepoints(meta);

    const missing = Object.values(FALLBACK_ICON).filter((name) => codepoints[name] === undefined);

    expect(missing).toEqual([]);
  });
});
