import { describe, expect, test } from "vitest";
import { displayName, withoutCapitals } from "../src/board/names.ts";

describe("displayName", () => {
  test("shows a hyphen as a space", () => {
    expect(displayName("Turret-Lamp", "Living Room")).toBe("Turret Lamp");
  });

  test("drops the room name from the start", () => {
    expect(displayName("Living Room West Window Blind", "Living Room")).toBe("West Window Blind");
  });

  test("keeps a name that is only the room name", () => {
    expect(displayName("Bedroom", "Bedroom")).toBe("Bedroom");
  });
});

describe("withoutCapitals", () => {
  test("gives a name in capitals normal case", () => {
    expect(withoutCapitals("DINING ROOM")).toBe("Dining Room");
  });

  test("leaves a name that is not all capitals", () => {
    expect(withoutCapitals("Blinds TV Friendly")).toBe("Blinds TV Friendly");
  });
});
