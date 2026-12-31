import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { flashNote, flashTile } from "../src/ui/render.ts";

/** The parts of a tile that `flashTile` uses. The suite has no page to make a real one. */
function makeTile(): { tile: HTMLElement; classes: Set<string>; note: { textContent: string } } {
  const classes = new Set<string>();
  const note = { textContent: "" };
  const classList = {
    add: (name: string) => classes.add(name),
    remove: (name: string) => classes.delete(name),
  };
  const querySelector = (selector: string): unknown => (selector === ".tile-note" ? note : null);
  return { tile: { classList, querySelector } as unknown as HTMLElement, classes, note };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("flashTile", () => {
  test("shows the result for 1.8 seconds", () => {
    const { tile, classes } = makeTile();

    flashTile(tile, "activated");
    vi.advanceTimersByTime(1799);
    const shownJustBefore = classes.has("is-activated");
    vi.advanceTimersByTime(1);

    expect(shownJustBefore).toBe(true);
    expect(classes.has("is-activated")).toBe(false);
  });

  test("a second press starts the 1.8 seconds again", () => {
    const { tile, classes } = makeTile();

    flashTile(tile, "activated");
    vi.advanceTimersByTime(1000);
    flashTile(tile, "activated");
    vi.advanceTimersByTime(1000);

    expect(classes.has("is-activated")).toBe(true);
  });

  test("a second press with another result replaces the first result", () => {
    const { tile, classes } = makeTile();

    flashTile(tile, "failed");
    vi.advanceTimersByTime(1000);
    flashTile(tile, "activated");

    expect([...classes]).toEqual(["is-activated"]);
  });

  test("a press that failed says so on the tile", () => {
    const { tile, note } = makeTile();

    flashTile(tile, "failed");

    expect(note.textContent).toBe("Could not set. Try again.");
  });

  test("each tile keeps its own wait", () => {
    const first = makeTile();
    const second = makeTile();

    flashTile(first.tile, "activated");
    vi.advanceTimersByTime(1000);
    flashTile(second.tile, "activated");
    vi.advanceTimersByTime(800);

    expect(first.classes.has("is-activated")).toBe(false);
    expect(second.classes.has("is-activated")).toBe(true);
  });
});

describe("flashNote", () => {
  test("shows its message for 1.8 seconds", () => {
    const { tile, classes, note } = makeTile();

    flashNote(tile, "Heating is off. Switch it on in Home Assistant.");
    vi.advanceTimersByTime(1799);
    const shownJustBefore = classes.has("is-noted");
    vi.advanceTimersByTime(1);

    expect(note.textContent).toBe("Heating is off. Switch it on in Home Assistant.");
    expect(shownJustBefore).toBe(true);
    expect(classes.has("is-noted")).toBe(false);
  });

  test("a failed press after a message shows the failure, not the old message", () => {
    const { tile, classes, note } = makeTile();

    flashNote(tile, "Heating is off. Switch it on in Home Assistant.");
    flashTile(tile, "failed");

    expect(note.textContent).toBe("Could not set. Try again.");
    expect([...classes]).toEqual(["is-failed"]);
  });
});
