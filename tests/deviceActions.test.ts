import { describe, expect, test } from "vitest";
import { HEATING_OFF_NOTE, adjustAction, holdAction, okAction, sceneCall } from "../src/board/deviceActions.ts";
import type { EntityAttributes, EntityState } from "../src/ha/models.ts";
import states from "./fixtures/states.json";

/** A recorded entity, in the given state, with the given attributes on top of the recorded ones. */
function recorded(entityId: string, state: string, attributes: EntityAttributes = {}): EntityState {
  const found = (states as EntityState[]).find((candidate) => candidate.entity_id === entityId);
  if (!found) {
    throw new Error(`The fixtures hold no ${entityId}.`);
  }
  return { entity_id: entityId, state, attributes: { ...found.attributes, ...attributes } };
}

const LAMP = "light.corner_lamp";
const TILT_BLIND = "cover.kitchen_north_window_blind";
const POSITION_BLIND = "cover.bedroom_window_blind";
const THERMOSTAT = "climate.lounge";
const SCRIPT = "script.blinds_ope";
const TOGGLE = "input_boolean.office_lights_manual_toggle";
const WARMTH_RANGE = { min_color_temp_kelvin: 2202, max_color_temp_kelvin: 4000 };

const lamp = (state: string, attributes: EntityAttributes = {}): EntityState =>
  recorded(LAMP, state, { ...WARMTH_RANGE, ...attributes });
/** Brightness on Home Assistant's 0 to 255 scale for a percentage. */
const outOf255 = (percent: number): number => Math.round((percent / 100) * 255);

describe("sceneCall", () => {
  test("activates the scene", () => {
    expect(sceneCall("scene.movie_mode")).toEqual({
      domain: "scene",
      service: "turn_on",
      data: { entity_id: "scene.movie_mode" },
    });
  });
});

describe("okAction", () => {
  test.each([
    ["a light", recorded(LAMP, "off"), "light", "toggle"],
    ["an open tilt blind", recorded(TILT_BLIND, "open"), "cover", "toggle_cover_tilt"],
    ["a closed tilt blind", recorded(TILT_BLIND, "closed"), "cover", "toggle_cover_tilt"],
    ["a tilt blind that is opening", recorded(TILT_BLIND, "opening"), "cover", "stop_cover_tilt"],
    ["a tilt blind that is closing", recorded(TILT_BLIND, "closing"), "cover", "stop_cover_tilt"],
    ["a closed blind that moves up and down", recorded(POSITION_BLIND, "closed"), "cover", "toggle"],
    ["a closing blind that moves up and down", recorded(POSITION_BLIND, "closing"), "cover", "stop_cover"],
    ["a script", recorded(SCRIPT, "off"), "script", "turn_on"],
    ["a helper toggle", recorded(TOGGLE, "off"), "input_boolean", "toggle"],
  ])("on %s calls the right action", (_name, state, domain, service) => {
    expect(okAction(state)).toEqual({ kind: "call", call: { domain, service, data: { entity_id: state.entity_id } } });
  });

  test("opens the control of a thermostat that is on", () => {
    expect(okAction(recorded(THERMOSTAT, "heat"))).toEqual({ kind: "openControl" });
  });

  test("says that the heating is off for a thermostat that is off", () => {
    expect(okAction(recorded(THERMOSTAT, "off"))).toEqual({ kind: "note", text: HEATING_OFF_NOTE });
  });

  test("does nothing for a device that Home Assistant cannot reach", () => {
    expect(okAction(recorded(LAMP, "unavailable"))).toEqual({ kind: "none" });
  });
});

describe("adjustAction on a light", () => {
  test("raises the brightness by 10 points", () => {
    const result = adjustAction(lamp("on", { brightness: outOf255(40) }), "right", {});

    expect(result).toEqual({
      call: { domain: "light", service: "turn_on", data: { entity_id: LAMP, brightness_pct: 50 } },
      pending: { level: 50 },
    });
  });

  test.each([
    [45, "right", 50],
    [45, "left", 40],
    [62, "right", 70],
    [62, "left", 60],
    [50, "right", 60],
    [50, "left", 40],
  ] as const)("moves a light at %i percent to the next multiple of 10: %s gives %i", (from, key, expected) => {
    expect(adjustAction(lamp("on", { brightness: outOf255(from) }), key, {})?.call.data.brightness_pct).toBe(expected);
  });

  test("does not brighten a light below 10% on Left", () => {
    expect(adjustAction(lamp("on", { brightness: outOf255(3) }), "left", {})).toBeNull();
  });

  test("adds a second quick press to the first", () => {
    const result = adjustAction(lamp("on", { brightness: outOf255(40) }), "right", { level: 50 });

    expect(result?.call.data.brightness_pct).toBe(60);
    expect(result?.pending).toEqual({ level: 60 });
  });

  test("stops at 100%", () => {
    expect(adjustAction(lamp("on", { brightness: outOf255(95) }), "right", {})?.call.data.brightness_pct).toBe(100);
  });

  test("stops at 10%", () => {
    expect(adjustAction(lamp("on", { brightness: outOf255(15) }), "left", {})?.call.data.brightness_pct).toBe(10);
  });

  test("sends nothing for a light that is already at 100% or at 10%", () => {
    expect(adjustAction(lamp("on", { brightness: 255 }), "right", {})).toBeNull();
    expect(adjustAction(lamp("on", { brightness: outOf255(10) }), "left", {})).toBeNull();
  });

  test("sends nothing for another press after a press that reached 100%", () => {
    expect(adjustAction(lamp("on", { brightness: outOf255(80) }), "right", { level: 100 })).toBeNull();
  });

  test("leaves a light alone that is on and reports no brightness", () => {
    const noBrightness = lamp("on", { brightness: null });

    expect(adjustAction(noBrightness, "right", {})).toBeNull();
    expect(adjustAction(noBrightness, "left", {})).toBeNull();
  });

  test("switches a light that is off on at 10%", () => {
    expect(adjustAction(lamp("off", { brightness: null }), "right", {})?.call.data.brightness_pct).toBe(10);
  });

  test("does not dim a light that is off", () => {
    expect(adjustAction(lamp("off", { brightness: null }), "left", {})).toBeNull();
  });

  test("does nothing for a light that only switches", () => {
    const onOffLight = recorded("light.kitchen_lamp", "on", { supported_color_modes: ["onoff"], brightness: null });

    expect(adjustAction(onOffLight, "right", {})).toBeNull();
  });

  test("makes the light cooler by one eighth of its range", () => {
    const result = adjustAction(lamp("on", { brightness: 128, color_temp_kelvin: 2202 }), "up", {});

    expect(result).toEqual({
      call: { domain: "light", service: "turn_on", data: { entity_id: LAMP, color_temp_kelvin: 2427 } },
      pending: { warmth: 2427 },
    });
  });

  test("keeps a pending brightness when the warmth changes", () => {
    const result = adjustAction(lamp("on", { brightness: 128, color_temp_kelvin: 2202 }), "up", { level: 70 });

    expect(result?.pending).toEqual({ level: 70, warmth: 2427 });
  });

  test("stops at the coolest setting", () => {
    const nearlyCoolest = lamp("on", { brightness: 128, color_temp_kelvin: 3990 });

    expect(adjustAction(nearlyCoolest, "up", {})?.call.data.color_temp_kelvin).toBe(4000);
  });

  test("stops at the warmest setting", () => {
    const nearlyWarmest = lamp("on", { brightness: 128, color_temp_kelvin: 2210 });

    expect(adjustAction(nearlyWarmest, "down", {})?.call.data.color_temp_kelvin).toBe(2202);
  });

  test("sends nothing for a light that is already at its coolest or its warmest", () => {
    expect(adjustAction(lamp("on", { brightness: 128, color_temp_kelvin: 4000 }), "up", {})).toBeNull();
    expect(adjustAction(lamp("on", { brightness: 128, color_temp_kelvin: 2202 }), "down", {})).toBeNull();
  });

  test("does not change the warmth of a light that only dims", () => {
    expect(adjustAction(recorded("light.kitchen_lamp", "on", { brightness: 128 }), "up", {})).toBeNull();
  });
});

describe("adjustAction on a blind", () => {
  test("tilts a tilt blind by 10 points", () => {
    const result = adjustAction(recorded(TILT_BLIND, "open", { current_tilt_position: 47 }), "right", {});

    expect(result).toEqual({
      call: { domain: "cover", service: "set_cover_tilt_position", data: { entity_id: TILT_BLIND, tilt_position: 57 } },
      pending: { level: 57 },
    });
  });

  test("stops a tilt at 100", () => {
    const result = adjustAction(recorded(TILT_BLIND, "open", { current_tilt_position: 95 }), "right", {});

    expect(result?.call.data.tilt_position).toBe(100);
  });

  test("sends nothing for a blind that is already at the end of its range", () => {
    expect(adjustAction(recorded(TILT_BLIND, "closed", { current_tilt_position: 100 }), "right", {})).toBeNull();
    expect(adjustAction(recorded(POSITION_BLIND, "closed", { current_position: 0 }), "left", {})).toBeNull();
  });

  test("moves a blind that goes up and down by 10 points", () => {
    const result = adjustAction(recorded(POSITION_BLIND, "closed", { current_position: 0 }), "right", {});

    expect(result?.call).toEqual({
      domain: "cover",
      service: "set_cover_position",
      data: { entity_id: POSITION_BLIND, position: 10 },
    });
  });

  test("ignores up and down", () => {
    expect(adjustAction(recorded(TILT_BLIND, "open"), "up", {})).toBeNull();
  });
});

describe("adjustAction on a thermostat", () => {
  const limits = { min_temp: 5, max_temp: 32 };

  test("raises the target by half a degree", () => {
    const result = adjustAction(recorded(THERMOSTAT, "heat", { ...limits, temperature: 22.5 }), "right", {});

    expect(result).toEqual({
      call: { domain: "climate", service: "set_temperature", data: { entity_id: THERMOSTAT, temperature: 23 } },
      pending: { level: 23 },
    });
  });

  test("stops at the thermostat's highest temperature", () => {
    const nearLimit = recorded(THERMOSTAT, "heat", { ...limits, temperature: 31.8 });

    expect(adjustAction(nearLimit, "right", {})?.call.data.temperature).toBe(32);
  });

  test("sends nothing for a thermostat that is already at its highest or its lowest temperature", () => {
    expect(adjustAction(recorded(THERMOSTAT, "heat", { ...limits, temperature: 32 }), "right", {})).toBeNull();
    expect(adjustAction(recorded(THERMOSTAT, "heat", { ...limits, temperature: 5 }), "left", {})).toBeNull();
  });

  test("starts from the room temperature when there is no target", () => {
    const noTarget = recorded(THERMOSTAT, "heat", { ...limits, temperature: null, current_temperature: 16.1 });

    expect(adjustAction(noTarget, "right", {})?.call.data.temperature).toBe(16.5);
  });

  test("does nothing while the thermostat is off", () => {
    expect(adjustAction(recorded(THERMOSTAT, "off", limits), "right", {})).toBeNull();
  });

  test("ignores up and down", () => {
    expect(adjustAction(recorded(THERMOSTAT, "heat", limits), "up", {})).toBeNull();
  });
});

describe("adjustAction on other devices", () => {
  test("does nothing for a script or a helper toggle", () => {
    const results = [
      adjustAction(recorded(SCRIPT, "off"), "right", {}),
      adjustAction(recorded(TOGGLE, "on"), "left", {}),
    ];

    expect(results).toEqual([null, null]);
  });

  test("does nothing for a device that Home Assistant cannot reach", () => {
    const results = [LAMP, TILT_BLIND, THERMOSTAT].map((id) => adjustAction(recorded(id, "unavailable"), "right", {}));

    expect(results).toEqual([null, null, null]);
  });
});

describe("holdAction", () => {
  test.each([
    ["a light that dims and is on", lamp("on", { brightness: 128 })],
    ["a light that dims and is off", lamp("off", { brightness: null })],
    ["a blind", recorded(TILT_BLIND, "open")],
    ["a thermostat that heats", recorded(THERMOSTAT, "heat", { temperature: 21 })],
  ])("opens the control of %s", (_name, state) => {
    expect(holdAction(state, {})).toEqual({ kind: "openControl" });
  });

  // These devices have no control, so a held OK must not be lost.
  test.each([
    ["a light that only switches", recorded("light.kitchen_lamp", "on", { supported_color_modes: ["onoff"] })],
    ["a script", recorded(SCRIPT, "off")],
    ["a helper toggle", recorded(TOGGLE, "off")],
    ["a thermostat that is off", recorded(THERMOSTAT, "off")],
    ["a device that Home Assistant cannot reach", lamp("unavailable")],
  ])("acts as OK on %s", (_name, state) => {
    expect(holdAction(state, {})).toEqual(okAction(state));
  });
});
