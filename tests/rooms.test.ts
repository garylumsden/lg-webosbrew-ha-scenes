import { describe, expect, test } from "vitest";
import { orderRoomNames, roomAccents } from "../src/board/rooms.ts";

const PINNED = ["Living Room", "Kitchen"];

describe("orderRoomNames", () => {
  test("puts pinned rooms first, then the others by name, then Other", () => {
    const ordered = orderRoomNames(["Office", "Other", "Kitchen", "Bedroom", "Living Room"], PINNED);

    expect(ordered).toEqual(["Living Room", "Kitchen", "Bedroom", "Office", "Other"]);
  });
});

describe("roomAccents", () => {
  test("numbers each room by its place among the rooms of both tabs", () => {
    const accents = roomAccents(["Living Room", "Office"], ["Kitchen", "Office"], PINNED);

    expect([...accents]).toEqual([["Living Room", 0], ["Kitchen", 1], ["Office", 2]]);
  });
});
