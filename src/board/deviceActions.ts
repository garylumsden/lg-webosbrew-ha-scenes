import type { EntityState } from "../ha/models.ts";
import {
  blindAmount,
  brightnessPercent,
  canDim,
  controlView,
  isBlindMoving,
  isTiltOnly,
  warmthRange,
} from "./deviceLook.ts";
import type { PendingValues } from "./deviceLook.ts";
import { deviceKind } from "./devices.ts";

/** One Home Assistant action, such as `light.turn_on`. `data` holds the entity id and the action's values. */
export interface ServiceCall {
  domain: string;
  service: string;
  data: Record<string, unknown>;
}

/** What OK does on a device row. */
export type OkResult =
  | { kind: "call"; call: ServiceCall }
  | { kind: "openControl" }
  | { kind: "note"; text: string }
  | { kind: "none" };

export type AdjustKey = "left" | "right" | "up" | "down";

/** A change to a device: the action to call, and the values to show until Home Assistant reports them. */
export interface Adjustment {
  call: ServiceCall;
  pending: PendingValues;
}

export const HEATING_OFF_NOTE = "Heating is off. Switch it on in Home Assistant.";

const BRIGHTNESS_STEP = 10;
const LOWEST_BRIGHTNESS = 10;
const BLIND_STEP = 10;
const TEMPERATURE_STEP = 0.5;
// Up and down cross a light's warm-to-cool range in this many presses.
const WARMTH_STEPS = 8;

export function sceneCall(entityId: string): ServiceCall {
  return call("scene", "turn_on", entityId);
}

/** What a held OK does: it opens the control of a device that has one, and acts as OK on any other device. */
export function holdAction(state: EntityState, pending: PendingValues): OkResult {
  return controlView(state, pending) === null ? okAction(state) : { kind: "openControl" };
}

export function okAction(state: EntityState): OkResult {
  const kind = deviceKind(state.entity_id);
  if (kind === null || state.state === "unavailable") {
    return { kind: "none" };
  }
  if (kind === "thermostat") {
    // The panel changes a thermostat's target only, so OK opens the control. It cannot switch the heating on.
    return state.state === "off" ? { kind: "note", text: HEATING_OFF_NOTE } : { kind: "openControl" };
  }
  if (kind === "blind") {
    return { kind: "call", call: blindOkCall(state) };
  }
  const calls = { light: ["light", "toggle"], script: ["script", "turn_on"], toggle: ["input_boolean", "toggle"] };
  const [domain, service] = calls[kind];
  return { kind: "call", call: call(domain, service, state.entity_id) };
}

/**
 * What an arrow key does in a device's control. Left and right change the main value. Up and down change a
 * light's warmth. `pending` holds values asked for a moment ago, so that quick presses add up.
 */
export function adjustAction(state: EntityState, key: AdjustKey, pending: PendingValues): Adjustment | null {
  if (state.state === "unavailable") {
    return null;
  }
  const kind = deviceKind(state.entity_id);
  const direction = key === "right" || key === "up" ? 1 : -1;
  const isSideways = key === "left" || key === "right";
  if (kind === "light") {
    return isSideways ? brightnessChange(state, direction, pending) : warmthChange(state, direction, pending);
  }
  if (kind === "blind" && isSideways) {
    return blindChange(state, direction, pending);
  }
  if (kind === "thermostat" && isSideways) {
    return temperatureChange(state, direction, pending);
  }
  return null;
}

function call(domain: string, service: string, entityId: string, values: Record<string, unknown> = {}): ServiceCall {
  return { domain, service, data: { entity_id: entityId, ...values } };
}

/** OK opens or closes a blind. While the blind moves, OK stops it. */
function blindOkCall(state: EntityState): ServiceCall {
  const isMoving = isBlindMoving(state);
  if (isTiltOnly(state)) {
    return call("cover", isMoving ? "stop_cover_tilt" : "toggle_cover_tilt", state.entity_id);
  }
  return call("cover", isMoving ? "stop_cover" : "toggle", state.entity_id);
}

function brightnessChange(state: EntityState, direction: number, pending: PendingValues): Adjustment | null {
  if (!canDim(state)) {
    return null;
  }
  const current = pending.level ?? brightnessPercent(state);
  // A light with no brightness is off, or is on and has not reported one yet. Only Right on a light that is
  // off acts: it switches the light on at the lowest step.
  if (current === null && (direction < 0 || state.state === "on")) {
    return null;
  }
  const stepped = current === null ? LOWEST_BRIGHTNESS : nextBrightness(current, direction);
  const level = within(stepped, LOWEST_BRIGHTNESS, 100);
  // A press at the end of the range changes nothing. Left on a light below the lowest step must not brighten it.
  const isChange = current === null || (direction > 0 ? level > current : level < current);
  if (!isChange) {
    return null;
  }
  return { call: call("light", "turn_on", state.entity_id, { brightness_pct: level }), pending: { ...pending, level } };
}

/** The next multiple of the brightness step above or below a brightness: 45 gives 50 or 40, and 50 gives 60 or 40. */
function nextBrightness(current: number, direction: number): number {
  return direction > 0
    ? Math.floor(current / BRIGHTNESS_STEP) * BRIGHTNESS_STEP + BRIGHTNESS_STEP
    : Math.ceil(current / BRIGHTNESS_STEP) * BRIGHTNESS_STEP - BRIGHTNESS_STEP;
}

/** Up makes the light cooler (a higher kelvin). Down makes it warmer. */
function warmthChange(state: EntityState, direction: number, pending: PendingValues): Adjustment | null {
  const range = warmthRange(state);
  if (range === null) {
    return null;
  }
  const known = pending.warmth ?? state.attributes.color_temp_kelvin;
  const current = known ?? (range.min + range.max) / 2;
  const step = (range.max - range.min) / WARMTH_STEPS;
  const warmth = Math.round(within(current + direction * step, range.min, range.max));
  if (warmth === known) {
    return null;
  }
  const turnOn = call("light", "turn_on", state.entity_id, { color_temp_kelvin: warmth });
  return { call: turnOn, pending: { ...pending, warmth } };
}

function blindChange(state: EntityState, direction: number, pending: PendingValues): Adjustment | null {
  const amount = blindAmount(state, pending);
  const level = within((amount ?? 0) + direction * BLIND_STEP, 0, 100);
  if (level === amount) {
    return null;
  }
  const setAmount = isTiltOnly(state)
    ? call("cover", "set_cover_tilt_position", state.entity_id, { tilt_position: level })
    : call("cover", "set_cover_position", state.entity_id, { position: level });
  return { call: setAmount, pending: { ...pending, level } };
}

function temperatureChange(state: EntityState, direction: number, pending: PendingValues): Adjustment | null {
  const { temperature, current_temperature: room, min_temp: min, max_temp: max } = state.attributes;
  // A thermostat with no target starts from the room temperature.
  const target = pending.level ?? temperature;
  const current = target ?? (typeof room === "number" ? roundTo(room, TEMPERATURE_STEP) : null);
  if (state.state === "off" || current === null) {
    return null;
  }
  const level = within(current + direction * TEMPERATURE_STEP, min ?? -Infinity, max ?? Infinity);
  if (level === target) {
    return null;
  }
  const setTarget = call("climate", "set_temperature", state.entity_id, { temperature: level });
  return { call: setTarget, pending: { ...pending, level } };
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function within(value: number, lowest: number, highest: number): number {
  return Math.max(lowest, Math.min(highest, value));
}
