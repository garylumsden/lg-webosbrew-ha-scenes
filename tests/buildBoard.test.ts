import { describe, expect, test } from "vitest";
import { buildBoard } from "../src/board/buildBoard.ts";
import areas from "./fixtures/area-registry.json";
import entities from "./fixtures/entity-registry.json";
import states from "./fixtures/states.json";

const PINNED = ["Living Room", "Kitchen"];

function tileNames(roomName: string, board = buildBoard(states, areas, entities, PINNED)): string[] {
  const room = board.find((candidate) => candidate.name === roomName);
  return room ? room.tiles.map((tile) => tile.name) : [];
}

describe("buildBoard", () => {
  test("puts pinned rooms first, then the rest alphabetically, then Other", () => {
    const board = buildBoard(states, areas, entities, PINNED);

    expect(board.map((room) => room.name)).toEqual(["Living Room", "Kitchen", "Bedroom", "Hall", "Office", "Other"]);
  });

  test("follows the order of the pinned list", () => {
    const board = buildBoard(states, areas, entities, ["Kitchen", "Living Room"]);

    expect(board.slice(0, 2).map((room) => room.name)).toEqual(["Kitchen", "Living Room"]);
  });

  test("lists the tiles of a room alphabetically", () => {
    expect(tileNames("Bedroom")).toEqual(["Bedside Lamps Off", "Bedside Lamps On", "Blinds Closed", "Blinds Open"]);
  });

  test("shows hyphens in a scene name as spaces", () => {
    expect(tileNames("Living Room")).toContain("Movie Mode");
  });

  test("drops the room name from the start of a scene name", () => {
    expect(tileNames("Kitchen")).toEqual(["Ceiling Lights Off", "Ceiling Lights On", "Lights Off", "Lights On"]);
  });

  test("keeps the entity id on each tile", () => {
    const board = buildBoard(states, areas, entities, PINNED);

    expect(board[0].tiles).toContainEqual({
      entityId: "scene.movie_mode",
      name: "Movie Mode",
      icon: "mdi:movie",
    });
  });

  test("puts a scene with no area in Other", () => {
    expect(tileNames("Other")).toEqual(["Morning Lamps"]);
  });

  test("puts a scene that the entity list does not hold in Other", () => {
    const withoutMovieMode = entities.filter((entry) => entry.entity_id !== "scene.movie_mode");

    const board = buildBoard(states, areas, withoutMovieMode, PINNED);

    expect(tileNames("Other", board)).toEqual(["Morning Lamps", "Movie Mode"]);
  });

  test("gives a hidden scene no tile", () => {
    const withHiddenMovieMode = entities.map((entry) =>
      entry.entity_id === "scene.movie_mode" ? { ...entry, hidden_by: "user" } : entry,
    );

    const board = buildBoard(states, areas, withHiddenMovieMode, PINNED);

    expect(tileNames("Living Room", board)).not.toContain("Movie Mode");
    expect(tileNames("Other", board)).toEqual(["Morning Lamps"]);
  });

  test("names a scene that has no friendly name after its entity id", () => {
    const unnamed = { entity_id: "scene.reading_time", state: "2026-01-01T00:00:00+00:00", attributes: {} };

    const board = buildBoard([...states, unnamed], areas, entities, PINNED);

    expect(tileNames("Other", board)).toContain("reading time");
  });

  test("puts a scene in Other when the area list does not hold its area", () => {
    const scene = {
      entity_id: "scene.attic_fan",
      state: "2026-01-01T00:00:00+00:00",
      attributes: { friendly_name: "Attic Fan" },
    };
    const entry = {
      entity_id: "scene.attic_fan",
      area_id: "attic",
      device_id: null,
      hidden_by: null,
      disabled_by: null,
      entity_category: null,
    };

    const board = buildBoard([...states, scene], areas, [...entities, entry], PINNED);

    expect(tileNames("Other", board)).toContain("Attic Fan");
  });

  test("keeps both tiles when two scenes in a room get the same name", () => {
    const state = "2026-01-01T00:00:00+00:00";
    const scenes = [
      { entity_id: "scene.kitchen_dinner", state, attributes: { friendly_name: "Kitchen-Dinner" } },
      { entity_id: "scene.dinner", state, attributes: { friendly_name: "Dinner" } },
    ];
    const entries = scenes.map((scene) => ({
      entity_id: scene.entity_id,
      area_id: "kitchen",
      device_id: null,
      hidden_by: null,
      disabled_by: null,
      entity_category: null,
    }));

    const board = buildBoard(scenes, areas, entries, PINNED);

    expect(board).toEqual([
      {
        name: "Kitchen",
        tiles: [
          { entityId: "scene.kitchen_dinner", name: "Dinner" },
          { entityId: "scene.dinner", name: "Dinner" },
        ],
      },
    ]);
  });

  test("gives a tile the scene's Home Assistant icon", () => {
    const board = buildBoard(states, areas, entities, PINNED);

    const movieMode = board[0].tiles.find((tile) => tile.name === "Movie Mode");

    expect(movieMode?.icon).toBe("mdi:movie");
  });

  test("gives a tile no icon when the scene has none", () => {
    const scene = { entity_id: "scene.plain", state: "2026-01-01T00:00:00+00:00", attributes: {} };

    const board = buildBoard([scene], areas, [], PINNED);

    expect(board[0].tiles[0].icon).toBeUndefined();
  });
});
