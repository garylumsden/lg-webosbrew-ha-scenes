import type { EntityState } from "../ha/models.ts";
import { deviceKind } from "./devices.ts";
import type { DeviceKind } from "./devices.ts";
import { FALLBACK_ICON } from "./icons.ts";

/** The colour of a row's fill: a warm or cool lamp, daylight through a blind, or heat. */
export type Tint = "warm" | "cool" | "sky" | "heat" | "none";

/**
 * A value that the user asked for and Home Assistant has not reported yet.
 * `level` is brightness in percent, tilt, position or target temperature, by kind. `warmth` is in kelvin.
 */
export interface PendingValues {
  level?: number;
  warmth?: number;
}

/** What a device row shows. */
export interface DeviceLook {
  stateText: string;
  /** An "on" row fills from the left, as far as `level` (0 to 100). */
  isOn: boolean;
  level: number;
  tint: Tint;
  isAvailable: boolean;
  /** Home Assistant's icon for the device, such as "mdi:lamp". */
  icon: string | undefined;
  fallbackIcon: string;
}

/** What the control of a device shows: its value, its bar, and the warmth bar of a light that has one. */
export interface ControlView {
  valueText: string;
  /** `markPercent` is where a tilt blind is fully open. */
  bar: { percent: number; markPercent: number | null };
  warmthPercent: number | null;
}

type ShownState = Pick<DeviceLook, "stateText" | "isOn" | "level" | "tint">;

const NOT_ON = { isOn: false, level: 0, tint: "none" as const };
// Bit flags of a blind's `supported_features`: open, close and set position. A tilt-only blind has none of them.
const BLIND_MOVES_UP_AND_DOWN = 1 | 2 | 4;

const SHOWN_BY_KIND: Record<DeviceKind, (state: EntityState, pending: PendingValues) => ShownState> = {
  light: lightShown,
  blind: blindShown,
  thermostat: thermostatShown,
  script: () => ({ stateText: "Run", ...NOT_ON }),
  toggle: toggleShown,
};

export function deviceLook(state: EntityState, pending: PendingValues): DeviceLook {
  const kind = deviceKind(state.entity_id) ?? "toggle";
  if (state.state === "unavailable") {
    const fallbackIcon = fallbackIconOf(kind, false);
    return { stateText: "Unavailable", ...NOT_ON, isAvailable: false, icon: state.attributes.icon, fallbackIcon };
  }
  const shown = SHOWN_BY_KIND[kind](state, pending);
  const fallbackIcon = fallbackIconOf(kind, shown.isOn);
  return { ...shown, isAvailable: true, icon: state.attributes.icon, fallbackIcon };
}

export function controlView(state: EntityState, pending: PendingValues): ControlView | null {
  const kind = deviceKind(state.entity_id);
  if (state.state === "unavailable") {
    return null;
  }
  if (kind === "light" && canDim(state)) {
    return lightControl(state, pending);
  }
  if (kind === "blind") {
    return blindControl(state, pending);
  }
  if (kind === "thermostat" && state.state !== "off") {
    return thermostatControl(state, pending);
  }
  return null;
}

/** True for a blind that only tilts its slats and does not move up and down. */
export function isTiltOnly(state: EntityState): boolean {
  return ((state.attributes.supported_features ?? 0) & BLIND_MOVES_UP_AND_DOWN) === 0;
}

/**
 * How open a tilting blind is, from 0 to 100.
 * It is 100 at the open tilt and falls in a straight line to 0 at the nearest closed tilt on each side.
 * Some blinds are open at 50 and closed at both 0 and 100.
 */
export function tiltOpenness(tilt: number, openTilt: number, closedTilts: number[]): number {
  const closedOnThisSide = closedTilts.filter((closed) => (tilt <= openTilt ? closed < openTilt : closed > openTilt));
  if (closedOnThisSide.length === 0) {
    return 100;
  }
  const nearestClosed = tilt <= openTilt ? Math.max(...closedOnThisSide) : Math.min(...closedOnThisSide);
  const openness = ((tilt - nearestClosed) / (openTilt - nearestClosed)) * 100;
  return Math.round(Math.max(0, Math.min(100, openness)));
}

/** True for a light with a brightness, which is every light except one that only switches. */
export function canDim(state: EntityState): boolean {
  return (state.attributes.supported_color_modes ?? []).some((mode) => mode !== "onoff");
}

/** The warm-to-cool range of a light in kelvin, or null for a light with no warmth setting. */
export function warmthRange(state: EntityState): { min: number; max: number } | null {
  const { supported_color_modes: modes, min_color_temp_kelvin: min, max_color_temp_kelvin: max } = state.attributes;
  // A light whose warmest and coolest settings are the same has no warmth to change.
  if (!modes?.includes("color_temp") || min === undefined || max === undefined || max <= min) {
    return null;
  }
  return { min, max };
}

/** A light's brightness from 1 to 100, or null when the light reports none (it is off, or it only switches). */
export function brightnessPercent(state: EntityState): number | null {
  const brightness = state.attributes.brightness;
  return typeof brightness === "number" ? Math.max(1, Math.round((brightness / 255) * 100)) : null;
}

/** A blind's tilt (for a tilt-only blind) or position, from 0 to 100, with a pending value first. */
export function blindAmount(state: EntityState, pending: PendingValues): number | undefined {
  const reported = isTiltOnly(state) ? state.attributes.current_tilt_position : state.attributes.current_position;
  return pending.level ?? reported;
}

function fallbackIconOf(kind: DeviceKind, isOn: boolean): string {
  if (kind === "blind") {
    return isOn ? FALLBACK_ICON.blindOpen : FALLBACK_ICON.blindClosed;
  }
  return FALLBACK_ICON[kind];
}

function lightShown(state: EntityState, pending: PendingValues): ShownState {
  const isLit = state.state === "on" || pending.level !== undefined;
  if (!isLit) {
    return { stateText: "Off", ...NOT_ON };
  }
  const level = pending.level ?? brightnessPercent(state);
  const range = warmthRange(state);
  const kelvin = pending.warmth ?? state.attributes.color_temp_kelvin;
  const isCool = range !== null && typeof kelvin === "number" && kelvin > (range.min + range.max) / 2;
  const tint = isCool ? "cool" : "warm";
  // A light that only switches reports no brightness.
  if (level === null) {
    return { stateText: "On", isOn: true, level: 100, tint };
  }
  return { stateText: `${level}%`, isOn: true, level, tint };
}

/** How open a blind is, from 0 to 100, or undefined when it reports neither tilt nor position. */
function blindOpenness(state: EntityState, pending: PendingValues): number | undefined {
  const amount = blindAmount(state, pending);
  if (amount === undefined || !isTiltOnly(state)) {
    return amount;
  }
  const { open_tilt_position: openTilt = 100, closed_tilt_positions: closedTilts = [0] } = state.attributes;
  return tiltOpenness(amount, openTilt, closedTilts);
}

/** Whether Home Assistant reports that a blind moves right now. */
export function isBlindMoving(state: EntityState | undefined): boolean {
  return state?.state === "opening" || state?.state === "closing";
}

/** A temperature as the panel prints it: one decimal, so that "23.0°" lines up with "22.5°". */
function degrees(temperature: number): string {
  return `${temperature.toFixed(1)}°`;
}

/**
 * The word for a blind that moves. A blind that only tilts gets no direction: while it tilts one way, Home
 * Assistant reports it as "opening" and "closing" in turn, several times a second.
 */
function movingText(state: EntityState): string {
  if (isTiltOnly(state)) {
    return "Moving";
  }
  return state.state === "opening" ? "Opening" : "Closing";
}

function blindShown(state: EntityState, pending: PendingValues): ShownState {
  const openness = blindOpenness(state, pending);
  if (isBlindMoving(state)) {
    return { stateText: movingText(state), isOn: true, level: openness ?? 0, tint: "sky" };
  }
  // A value that was just asked for decides the text, until Home Assistant reports the new state.
  const isClosed = pending.level === undefined ? state.state === "closed" : openness === 0;
  if (isClosed) {
    return { stateText: "Closed", ...NOT_ON };
  }
  const stateText = openness === undefined ? "Open" : `Open ${openness}%`;
  return { stateText, isOn: true, level: openness ?? 100, tint: "sky" };
}

function thermostatShown(state: EntityState, pending: PendingValues): ShownState {
  const room = state.attributes.current_temperature;
  const roomText = typeof room === "number" ? degrees(room) : "";
  if (state.state === "off") {
    return { stateText: `Off ${roomText}`.trim(), ...NOT_ON };
  }
  const target = pending.level ?? state.attributes.temperature;
  const isAboveRoom = typeof target === "number" && typeof room === "number" && target > room;
  const stateText = isAboveRoom ? `${roomText} to ${degrees(target)}` : roomText;
  const isHeating = state.attributes.hvac_action === "heating";
  return isHeating ? { stateText, isOn: true, level: 100, tint: "heat" } : { stateText, ...NOT_ON };
}

function toggleShown(state: EntityState): ShownState {
  if (state.state === "on") {
    return { stateText: "On", isOn: true, level: 100, tint: "warm" };
  }
  return { stateText: "Off", ...NOT_ON };
}

function lightControl(state: EntityState, pending: PendingValues): ControlView {
  const shown = lightShown(state, pending);
  const bar = { percent: shown.isOn ? shown.level : 0, markPercent: null };
  return { valueText: shown.stateText, bar, warmthPercent: warmthPercent(state, pending) };
}

function warmthPercent(state: EntityState, pending: PendingValues): number | null {
  const range = warmthRange(state);
  if (range === null) {
    return null;
  }
  // A light that is off reports no warmth. Its knob then sits in the middle.
  const kelvin = pending.warmth ?? state.attributes.color_temp_kelvin ?? (range.min + range.max) / 2;
  return Math.round(((kelvin - range.min) / (range.max - range.min)) * 100);
}

function blindControl(state: EntityState, pending: PendingValues): ControlView {
  const markPercent = isTiltOnly(state) ? (state.attributes.open_tilt_position ?? null) : null;
  const percent = blindAmount(state, pending) ?? 0;
  return { valueText: blindShown(state, pending).stateText, bar: { percent, markPercent }, warmthPercent: null };
}

function thermostatControl(state: EntityState, pending: PendingValues): ControlView {
  const { min_temp: min, max_temp: max, temperature, current_temperature: room } = state.attributes;
  const target = pending.level ?? temperature ?? room ?? null;
  const hasLimits = target !== null && min !== undefined && max !== undefined;
  const percent = hasLimits ? Math.round(((target - min) / (max - min)) * 100) : 0;
  const valueText = target === null ? "" : degrees(target);
  return { valueText, bar: { percent, markPercent: null }, warmthPercent: null };
}
