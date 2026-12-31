import { describe, expect, test } from "vitest";
import { entityListChanged } from "../src/board/sceneChanges.ts";

const MOVIE_MODE = { entity_id: "scene.movie_mode", state: "2026-12-29T20:31:11+00:00" };
const LAMP = { entity_id: "light.lamp", state: "on" };

// The entity types that the panel draws in this test.
const SHOWN = ["scene", "light"];
const SENSOR = { entity_id: "sensor.power", state: "12" };

describe("entityListChanged", () => {
  test("is true when a scene is new", () => {
    const states = new Map([["scene.movie_mode", MOVIE_MODE]]);
    const changed = new Map([["scene.movie_mode", undefined]]);

    expect(entityListChanged(states, changed, SHOWN)).toBe(true);
  });

  test("is true when a scene is gone", () => {
    const states = new Map<string, unknown>();
    const changed = new Map([["scene.movie_mode", MOVIE_MODE]]);

    expect(entityListChanged(states, changed, SHOWN)).toBe(true);
  });

  test("is false when a scene is only activated", () => {
    const states = new Map([["scene.movie_mode", { ...MOVIE_MODE, state: "2026-12-31T13:00:00+00:00" }]]);
    const changed = new Map([["scene.movie_mode", MOVIE_MODE]]);

    expect(entityListChanged(states, changed, SHOWN)).toBe(false);
  });

  test("is true when a light is new", () => {
    const states = new Map([["light.lamp", LAMP]]);
    const changed = new Map([["light.lamp", undefined]]);

    expect(entityListChanged(states, changed, SHOWN)).toBe(true);
  });

  test("is false when a light only changes its brightness", () => {
    const states = new Map([["light.lamp", { ...LAMP, attributes: { brightness: 200 } }]]);
    const changed = new Map([["light.lamp", { ...LAMP, attributes: { brightness: 90 } }]]);

    expect(entityListChanged(states, changed, SHOWN)).toBe(false);
  });

  test("is false when an entity of a type that is not shown is new", () => {
    const states = new Map([["sensor.power", SENSOR]]);
    const changed = new Map([["sensor.power", undefined]]);

    expect(entityListChanged(states, changed, SHOWN)).toBe(false);
  });

  test("does not mistake a type for one whose name starts the same", () => {
    const states = new Map([["light_group.all", LAMP]]);
    const changed = new Map([["light_group.all", undefined]]);

    expect(entityListChanged(states, changed, SHOWN)).toBe(false);
  });
});
