import type { AreaEntry, EntityEntry, EntityState } from "../ha/models.ts";
import { displayName } from "./names.ts";
import { OTHER_ROOM, orderRoomNames } from "./rooms.ts";

/** One scene button on the board. */
export interface SceneTile {
  entityId: string;
  name: string;
  /** Home Assistant's icon for the scene, such as "mdi:sofa". */
  icon: string | undefined;
}

/** One room section on the board, with its tiles in display order. */
export interface Room {
  name: string;
  tiles: SceneTile[];
}

/** Turns Home Assistant's state, area and entity lists into the rooms and tiles that the board shows. */
export function buildBoard(
  states: EntityState[],
  areas: AreaEntry[],
  entities: EntityEntry[],
  pinnedAreas: string[],
): Room[] {
  const entryByScene = new Map(entities.map((entry) => [entry.entity_id, entry]));
  const areaNameById = new Map(areas.map((area) => [area.area_id, area.name]));
  const tilesByRoom = new Map<string, SceneTile[]>();

  for (const state of states) {
    const entry = entryByScene.get(state.entity_id);
    if (!state.entity_id.startsWith("scene.") || entry?.hidden_by) {
      continue;
    }
    const roomName = areaNameById.get(entry?.area_id ?? "") ?? OTHER_ROOM;
    const tiles = tilesByRoom.get(roomName) ?? [];
    tiles.push({ entityId: state.entity_id, name: tileName(state, roomName), icon: state.attributes.icon });
    tilesByRoom.set(roomName, tiles);
  }
  return orderRoomNames([...tilesByRoom.keys()], pinnedAreas).map((name) => ({
    name,
    tiles: (tilesByRoom.get(name) ?? []).sort((a, b) => a.name.localeCompare(b.name)),
  }));
}

/** A scene with no friendly name takes its name from its entity id: "scene.reading_time" becomes "reading time". */
function tileName(state: EntityState, roomName: string): string {
  const friendlyName = state.attributes.friendly_name ?? state.entity_id.replace("scene.", "").replace(/_/g, " ");
  return displayName(friendlyName, roomName);
}
