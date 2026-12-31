import { describe, expect, test } from "vitest";
import { controlView, deviceLook, isBlindMoving, isTiltOnly, tiltOpenness } from "../src/board/deviceLook.ts";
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

const WARMTH_RANGE = { min_color_temp_kelvin: 2202, max_color_temp_kelvin: 4000 };
const litLamp = (attributes: EntityAttributes = {}): EntityState =>
  recorded("light.corner_lamp", "on", { brightness: 158, color_temp_kelvin: 2700, ...WARMTH_RANGE, ...attributes });
const tiltBlind = (state: string, attributes: EntityAttributes = {}): EntityState =>
  recorded("cover.kitchen_north_window_blind", state, attributes);
const positionBlind = (state: string, attributes: EntityAttributes = {}): EntityState =>
  recorded("cover.bedroom_window_blind", state, attributes);
const thermostat = (state: string, attributes: EntityAttributes = {}): EntityState =>
  recorded("climate.lounge", state, attributes);

describe("deviceLook", () => {
  test("shows a light that is off", () => {
    const look = deviceLook(recorded("light.corner_lamp", "off"), {});

    expect(look).toMatchObject({ stateText: "Off", isOn: false, level: 0, fallbackIcon: "lightbulb" });
  });

  test("shows a lit light's brightness as a percentage and a fill", () => {
    expect(deviceLook(litLamp(), {})).toMatchObject({ stateText: "62%", isOn: true, level: 62, tint: "warm" });
  });

  test("tints a light cool when its warmth is above the middle of its range", () => {
    expect(deviceLook(litLamp({ color_temp_kelvin: 3800 }), {}).tint).toBe("cool");
  });

  test("shows On with a full fill for a lit light that reports no brightness", () => {
    const onOffLight = recorded("light.kitchen_lamp", "on", { supported_color_modes: ["onoff"], brightness: null });

    expect(deviceLook(onOffLight, {})).toMatchObject({ stateText: "On", isOn: true, level: 100 });
  });

  test("shows the brightness that was asked for until Home Assistant reports", () => {
    expect(deviceLook(litLamp(), { level: 80 })).toMatchObject({ stateText: "80%", level: 80 });
  });

  test("shows a light as lit as soon as a brightness is asked for", () => {
    const look = deviceLook(recorded("light.corner_lamp", "off"), { level: 10 });

    expect(look).toMatchObject({ stateText: "10%", isOn: true, level: 10 });
  });

  test("shows how open a tilt blind is", () => {
    const look = deviceLook(tiltBlind("open", { current_tilt_position: 47 }), {});

    expect(look).toMatchObject({ stateText: "Open 94%", isOn: true, level: 94, tint: "sky" });
    expect(look.fallbackIcon).toBe("blinds-horizontal");
  });

  test("shows a closed blind", () => {
    const look = deviceLook(tiltBlind("closed", { current_tilt_position: 84 }), {});

    expect(look).toMatchObject({ stateText: "Closed", isOn: false, fallbackIcon: "blinds-horizontal-closed" });
  });

  // Home Assistant reports a tilting blind as "opening" and "closing" in turn, several times a second.
  test.each(["opening", "closing"])("shows a tilt blind that is %s as moving", (reported) => {
    expect(deviceLook(tiltBlind(reported), {})).toMatchObject({ stateText: "Moving", isOn: true });
  });

  test("shows a blind that moves up and down as opening", () => {
    expect(deviceLook(positionBlind("opening", { current_position: 40 }), {})).toMatchObject({
      stateText: "Opening",
      isOn: true,
    });
  });

  test("shows a blind that is closing", () => {
    expect(deviceLook(positionBlind("closing", { current_position: 40 }), {})).toMatchObject({
      stateText: "Closing",
      isOn: true,
    });
  });

  test("takes the tilt as the openness when the blind names no open tilt", () => {
    const plainTilt = tiltBlind("open", {
      current_tilt_position: 40,
      open_tilt_position: undefined,
      closed_tilt_positions: undefined,
    });

    expect(deviceLook(plainTilt, {}).stateText).toBe("Open 40%");
  });

  test("shows the position of a blind that moves up and down", () => {
    const look = deviceLook(positionBlind("open", { current_position: 60 }), {});

    expect(look).toMatchObject({ stateText: "Open 60%", level: 60 });
  });

  test("shows a whole target temperature with one decimal, as it shows the room temperature", () => {
    const heating = thermostat("heat", { current_temperature: 22.3, temperature: 23, hvac_action: "heating" });

    expect(deviceLook(heating, {}).stateText).toBe("22.3° to 23.0°");
  });

  test("shows room and target temperature while the thermostat calls for heat", () => {
    const heating = thermostat("heat", { current_temperature: 22.3, temperature: 22.5, hvac_action: "heating" });

    expect(deviceLook(heating, {})).toMatchObject({ stateText: "22.3° to 22.5°", isOn: true, tint: "heat" });
  });

  test("shows only the room temperature when the target is below it", () => {
    const idle = thermostat("auto", { current_temperature: 16.1, temperature: 7, hvac_action: "idle" });

    expect(deviceLook(idle, {})).toMatchObject({ stateText: "16.1°", isOn: false });
  });

  test("shows a thermostat that is off", () => {
    const off = thermostat("off", { current_temperature: 16.1 });

    expect(deviceLook(off, {})).toMatchObject({ stateText: "Off 16.1°", isOn: false });
  });

  test("shows Run for a script", () => {
    const look = deviceLook(recorded("script.blinds_ope", "off"), {});

    expect(look).toMatchObject({ stateText: "Run", isOn: false, fallbackIcon: "script-text-play" });
  });

  test("shows a helper toggle that is on", () => {
    const look = deviceLook(recorded("input_boolean.office_lights_manual_toggle", "on"), {});

    expect(look).toMatchObject({ stateText: "On", isOn: true, level: 100, tint: "warm" });
  });

  test("shows a device that Home Assistant cannot reach", () => {
    expect(deviceLook(litLamp(), {}).isAvailable).toBe(true);
    expect(deviceLook(recorded("light.corner_lamp", "unavailable"), {})).toMatchObject({
      stateText: "Unavailable",
      isAvailable: false,
      isOn: false,
    });
  });

  test("passes on the icon that Home Assistant gives", () => {
    expect(deviceLook(recorded("script.blinds_ope", "off"), {}).icon).toBe("mdi:blinds-horizontal");
  });
});

describe("tiltOpenness", () => {
  test.each([
    [50, 50, [0, 100], 100],
    [0, 50, [0, 100], 0],
    [100, 50, [0, 100], 0],
    [75, 50, [0, 100], 50],
    [47, 50, [0, 100], 94],
    [40, 100, [0], 40],
  ])("tilt %i with open at %i and closed at %j is %i%% open", (tilt, openTilt, closedTilts, expected) => {
    expect(tiltOpenness(tilt, openTilt, closedTilts)).toBe(expected);
  });
});

describe("isTiltOnly", () => {
  test("is true for a blind that only tilts", () => {
    expect(isTiltOnly(tiltBlind("open"))).toBe(true);
  });

  test("is false for a blind that moves up and down", () => {
    expect(isTiltOnly(positionBlind("closed"))).toBe(false);
  });
});

describe("controlView", () => {
  test("shows brightness and warmth for a light with both", () => {
    const view = controlView(litLamp({ color_temp_kelvin: 2651 }), {});

    expect(view).toEqual({ valueText: "62%", bar: { percent: 62, markPercent: null }, warmthPercent: 25 });
  });

  test("shows no warmth for a light that only dims", () => {
    const view = controlView(recorded("light.kitchen_lamp", "on", { brightness: 128 }), {});

    expect(view?.warmthPercent).toBeNull();
  });

  test("shows the values that were asked for", () => {
    const view = controlView(litLamp(), { level: 80, warmth: 4000 });

    expect(view).toEqual({ valueText: "80%", bar: { percent: 80, markPercent: null }, warmthPercent: 100 });
  });

  test("shows a tilt blind's whole range with a mark at open", () => {
    const view = controlView(tiltBlind("open", { current_tilt_position: 47 }), {});

    expect(view).toEqual({ valueText: "Open 94%", bar: { percent: 47, markPercent: 50 }, warmthPercent: null });
  });

  test("shows the position of a blind that moves up and down", () => {
    const view = controlView(positionBlind("open", { current_position: 60 }), {});

    expect(view).toEqual({ valueText: "Open 60%", bar: { percent: 60, markPercent: null }, warmthPercent: null });
  });

  test("shows a whole target temperature with one decimal", () => {
    expect(controlView(thermostat("heat", { temperature: 22.5 }), { level: 23 })?.valueText).toBe("23.0°");
  });

  test("shows no warmth bar for a light whose warmest and coolest settings are the same", () => {
    const oneWarmth = { min_color_temp_kelvin: 2700, max_color_temp_kelvin: 2700 };

    expect(controlView(litLamp(oneWarmth), {})?.warmthPercent).toBeNull();
  });

  test("shows a thermostat's target within its limits", () => {
    const view = controlView(thermostat("heat", { temperature: 22.5 }), {});

    expect(view).toEqual({ valueText: "22.5°", bar: { percent: 65, markPercent: null }, warmthPercent: null });
  });

  test("gives no control for a thermostat that is off", () => {
    expect(controlView(thermostat("off"), {})).toBeNull();
  });

  test("gives no control for a script, a toggle or an unavailable device", () => {
    const views = [
      controlView(recorded("script.blinds_ope", "off"), {}),
      controlView(recorded("input_boolean.office_lights_manual_toggle", "on"), {}),
      controlView(recorded("light.corner_lamp", "unavailable"), {}),
    ];

    expect(views).toEqual([null, null, null]);
  });
});

describe("isBlindMoving", () => {
  test.each(["opening", "closing"])("is true for a blind that is %s", (reported) => {
    expect(isBlindMoving(tiltBlind(reported))).toBe(true);
  });

  test.each(["open", "closed", "unavailable"])("is false for a blind that is %s", (reported) => {
    expect(isBlindMoving(tiltBlind(reported))).toBe(false);
  });

  test("is false for a device that is no blind and for a device with no state", () => {
    expect(isBlindMoving(litLamp())).toBe(false);
    expect(isBlindMoving(undefined)).toBe(false);
  });
});
