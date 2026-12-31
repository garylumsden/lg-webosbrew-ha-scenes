import { describe, expect, test } from "vitest";
import { buildDeviceRooms, deviceKind } from "../src/board/devices.ts";
import type { DeviceRoom } from "../src/board/devices.ts";
import type { EntityEntry, EntityState } from "../src/ha/models.ts";
import areas from "./fixtures/area-registry.json";
import devices from "./fixtures/device-registry.json";
import entities from "./fixtures/entity-registry.json";
import states from "./fixtures/states.json";

const PINNED = ["Living Room", "Kitchen"];
const recorded = { states, areas, entities, devices };

/** The recorded home, plus extra entities. Each extra entity gets a plain entry unless `entry` gives one. */
function roomsWith(extra: EntityState[], entry: Partial<EntityEntry> = {}): DeviceRoom[] {
  const entries = extra.map((state) => ({
    entity_id: state.entity_id,
    area_id: null,
    device_id: null,
    hidden_by: null,
    disabled_by: null,
    entity_category: null,
    ...entry,
  }));
  return buildDeviceRooms({ ...recorded, states: [...states, ...extra], entities: [...entities, ...entries] }, PINNED);
}

function rowNames(rooms: DeviceRoom[], roomName: string): string[] {
  const room = rooms.find((candidate) => candidate.name === roomName);
  return room ? room.rows.map((row) => row.name) : [];
}

function allNames(rooms: DeviceRoom[]): string[] {
  return rooms.map((room) => room.rows.map((row) => row.name)).reduce((all, names) => all.concat(names), []);
}

function at(entityId: string, friendlyName: string): EntityState {
  return { entity_id: entityId, state: "off", attributes: { friendly_name: friendlyName } };
}

describe("deviceKind", () => {
  test("names the kind of each device type", () => {
    const kinds = ["light.a", "cover.a", "climate.a", "script.a", "input_boolean.a"].map(deviceKind);

    expect(kinds).toEqual(["light", "blind", "thermostat", "script", "toggle"]);
  });

  test("gives no kind for other types", () => {
    expect(["switch.a", "media_player.a", "scene.a"].map(deviceKind)).toEqual([null, null, null]);
  });
});

describe("buildDeviceRooms", () => {
  const rooms = buildDeviceRooms(recorded, PINNED);

  test("orders the rooms like the scenes: pinned first, then by name", () => {
    expect(rooms.map((room) => room.name)).toEqual(["Living Room", "Kitchen", "Bedroom", "Hall", "Office"]);
  });

  test("orders a room's rows by kind, then by name", () => {
    expect(rowNames(rooms, "Living Room")).toEqual([
      "Corner Lamp", "Sideboard Lamp", "Turret Lamp", "Window HiFi Lamp",
      "North Window Blind", "NW Window Blind", "West Window Blind",
      "Dining Room", "Lounge",
      "Blinds Closed", "Blinds Nap Mode", "Blinds Open",
    ]);
  });

  test("shows every visible light, blind, thermostat, roomed script and roomed toggle", () => {
    const kinds = rooms.map((room) => room.rows.map((row) => row.kind)).reduce((all, k) => all.concat(k), []);
    const count = (kind: string): number => kinds.filter((candidate) => candidate === kind).length;

    expect(["light", "blind", "thermostat", "script", "toggle"].map(count)).toEqual([13, 6, 5, 5, 2]);
  });

  test("takes a light's room from its device when the light has no area of its own", () => {
    const cornerLamp = entities.find((entry) => entry.entity_id === "light.corner_lamp");

    expect(cornerLamp?.area_id).toBeNull();
    expect(rowNames(rooms, "Living Room")).toContain("Corner Lamp");
  });

  test("leaves out a light that is hidden in Home Assistant", () => {
    expect(allNames(rooms)).not.toContain("Light 1");
  });

  test("leaves out a script with no room", () => {
    expect(allNames(rooms)).not.toContain("Activate Kitchen Lights");
  });

  test("leaves out a helper toggle with no room", () => {
    expect(allNames(roomsWith([at("input_boolean.guest_mode", "Guest Mode")]))).not.toContain("Guest Mode");
  });

  test("puts a light with no room under Other", () => {
    expect(rowNames(roomsWith([at("light.attic", "Attic Light")]), "Other")).toEqual(["Attic Light"]);
  });

  test("puts a thermostat with no room under Other", () => {
    expect(rowNames(roomsWith([at("climate.shed", "SHED")]), "Other")).toEqual(["Shed"]);
  });

  test("leaves out a disabled device", () => {
    const withDisabled = roomsWith([at("light.attic", "Attic Light")], { disabled_by: "user" });

    expect(allNames(withDisabled)).not.toContain("Attic Light");
  });

  test("leaves out a setting of a device", () => {
    const withSetting = roomsWith([at("light.attic", "Attic Light")], { entity_category: "config" });

    expect(allNames(withSetting)).not.toContain("Attic Light");
  });

  test("gives no row to a switch, a media player or a scene", () => {
    const extras = [at("switch.plug", "Plug"), at("media_player.tv", "TV"), at("scene.extra", "Extra")];

    expect(allNames(roomsWith(extras))).toEqual(allNames(rooms));
  });

  test("shows a thermostat's name without capitals", () => {
    expect(rowNames(rooms, "Bedroom")).toContain("Bedroom");
  });

  test("names a device with no friendly name after its entity id", () => {
    const unnamed = { entity_id: "light.attic_lamp", state: "off", attributes: {} };

    expect(rowNames(roomsWith([unnamed]), "Other")).toEqual(["attic lamp"]);
  });
});
