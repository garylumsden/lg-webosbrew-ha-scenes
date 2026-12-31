import type { EntityEntry, EntityState } from "../ha/models.ts";
import type { BoardData } from "../ha/registry.ts";
import { displayName, withoutCapitals } from "./names.ts";
import { OTHER_ROOM, orderRoomNames } from "./rooms.ts";

export type DeviceKind = "light" | "blind" | "thermostat" | "script" | "toggle";

/** One row on the Devices tab. What the row shows comes from the device's live state (see deviceLook.ts). */
export interface DeviceRow {
  entityId: string;
  kind: DeviceKind;
  name: string;
}

/** One room section on the Devices tab, with its rows in display order. */
export interface DeviceRoom {
  name: string;
  rows: DeviceRow[];
}

const KIND_BY_TYPE: Record<string, DeviceKind> = {
  light: "light",
  cover: "blind",
  climate: "thermostat",
  script: "script",
  input_boolean: "toggle",
};
const KIND_ORDER: DeviceKind[] = ["light", "blind", "thermostat", "script", "toggle"];
// A script or helper toggle with no room is housekeeping, not something in a room, so it gets no row.
const KINDS_THAT_NEED_A_ROOM: DeviceKind[] = ["script", "toggle"];

/** The kind of row for an entity, or null for an entity type that the Devices tab does not show. */
export function deviceKind(entityId: string): DeviceKind | null {
  return KIND_BY_TYPE[entityId.split(".")[0]] ?? null;
}

/** Turns Home Assistant's lists into the rooms and rows of the Devices tab. */
export function buildDeviceRooms(data: BoardData, pinnedAreas: string[]): DeviceRoom[] {
  const entryById = new Map(data.entities.map((entry) => [entry.entity_id, entry]));
  const areaIdByDevice = new Map(data.devices.map((device) => [device.id, device.area_id]));
  const areaNameById = new Map(data.areas.map((area) => [area.area_id, area.name]));
  const rowsByRoom = new Map<string, DeviceRow[]>();

  for (const state of data.states) {
    const kind = deviceKind(state.entity_id);
    const entry = entryById.get(state.entity_id);
    if (kind === null || isLeftOut(entry)) {
      continue;
    }
    // An entity with no area of its own takes the area of its device.
    const areaId = entry?.area_id ?? areaIdByDevice.get(entry?.device_id ?? "") ?? "";
    const areaName = areaNameById.get(areaId);
    if (areaName === undefined && KINDS_THAT_NEED_A_ROOM.includes(kind)) {
      continue;
    }
    const roomName = areaName ?? OTHER_ROOM;
    const rows = rowsByRoom.get(roomName) ?? [];
    rows.push({ entityId: state.entity_id, kind, name: rowName(state, kind, roomName) });
    rowsByRoom.set(roomName, rows);
  }
  return orderRoomNames([...rowsByRoom.keys()], pinnedAreas).map((name) => ({
    name,
    rows: (rowsByRoom.get(name) ?? []).sort(byKindThenName),
  }));
}

/** Hidden and disabled entities, and settings or readings of a device, get no row. */
function isLeftOut(entry: EntityEntry | undefined): boolean {
  return Boolean(entry?.hidden_by || entry?.disabled_by || entry?.entity_category);
}

function rowName(state: EntityState, kind: DeviceKind, roomName: string): string {
  const objectId = state.entity_id.slice(state.entity_id.indexOf(".") + 1);
  const friendlyName = state.attributes.friendly_name ?? objectId.replace(/_/g, " ");
  // Thermostats often carry a zone name in capitals, such as "DINING ROOM".
  return displayName(kind === "thermostat" ? withoutCapitals(friendlyName) : friendlyName, roomName);
}

function byKindThenName(a: DeviceRow, b: DeviceRow): number {
  return KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name);
}
