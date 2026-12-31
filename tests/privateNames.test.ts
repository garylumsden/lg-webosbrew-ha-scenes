import { describe, expect, test } from "vitest";
import { replacePrivateNames } from "../scripts/private-names.ts";

describe("replacePrivateNames", () => {
  test("replaces a whole-word first name in a name", () => {
    expect(replacePrivateNames("Dana-Bedside-Lamp", ["Alex", "Dana"], "name")).toBe("Person 2-Bedside-Lamp");
  });

  test("replaces a first name in an entity id", () => {
    const replaced = replacePrivateNames("light.dana_bedside_lamp", ["Alex", "Dana"], "id");

    expect(replaced).toBe("light.person_2_bedside_lamp");
  });

  test("leaves a word that only contains the name", () => {
    expect(replacePrivateNames("Alexandra Lamp", ["Alex"], "name")).toBe("Alexandra Lamp");
  });

  test("leaves an id part that only contains the name", () => {
    expect(replacePrivateNames("light.alexandra_lamp", ["Alex"], "id")).toBe("light.alexandra_lamp");
  });

  test("ignores letter case", () => {
    expect(replacePrivateNames("ALEX HEATING", ["Alex"], "name")).toBe("Person 1 HEATING");
  });

  test("replaces a name at the end of an entity id", () => {
    expect(replacePrivateNames("script.ask_alex", ["Alex"], "id")).toBe("script.ask_person_1");
  });
});
