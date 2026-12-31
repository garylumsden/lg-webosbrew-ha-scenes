import { describe, expect, test } from "vitest";
import { nextFocus, type TileBox } from "../src/ui/focus.ts";

const TILE_WIDTH = 300;
const TILE_HEIGHT = 120;

function tileAt(left: number, top: number): TileBox {
  return { left, top, right: left + TILE_WIDTH, bottom: top + TILE_HEIGHT };
}

// The board as it is drawn: a room is a heading with rows of tiles under it.
//
//   Living Room   [0] [1] [2] [3]
//                 [4] [5]
//   Kitchen       [6] [7] [8]
const board: TileBox[] = [
  tileAt(100, 200), tileAt(420, 200), tileAt(740, 200), tileAt(1060, 200),
  tileAt(100, 340), tileAt(420, 340),
  tileAt(100, 560), tileAt(420, 560), tileAt(740, 560),
];

describe("nextFocus", () => {
  test("right moves to the next tile in the row", () => {
    expect(nextFocus(board, 0, "right")).toBe(1);
  });

  test("left moves to the previous tile in the row", () => {
    expect(nextFocus(board, 2, "left")).toBe(1);
  });

  test("right stays on the last tile of a row", () => {
    expect(nextFocus(board, 3, "right")).toBe(3);
  });

  test("left stays on the first tile of a row", () => {
    expect(nextFocus(board, 4, "left")).toBe(4);
  });

  test("down moves to the tile directly below", () => {
    expect(nextFocus(board, 1, "down")).toBe(5);
  });

  test("down onto a shorter row moves to its nearest tile", () => {
    expect(nextFocus(board, 3, "down")).toBe(5);
  });

  test("down from the last row of a room moves into the next room", () => {
    expect(nextFocus(board, 4, "down")).toBe(6);
  });

  test("up from the first row of a room moves into the room above", () => {
    expect(nextFocus(board, 8, "up")).toBe(5);
  });

  test("down stays on a tile in the last row of the board", () => {
    expect(nextFocus(board, 7, "down")).toBe(7);
  });

  test("up stays on a tile in the first row of the board", () => {
    expect(nextFocus(board, 2, "up")).toBe(2);
  });
});
