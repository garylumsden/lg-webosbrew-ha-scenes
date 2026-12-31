/** The room for a scene or device that has no Home Assistant area. */
export const OTHER_ROOM = "Other";

/** Orders room names: the pinned rooms first, in the order of the list, then the others by name, then "Other". */
export function orderRoomNames(names: string[], pinnedAreas: string[]): string[] {
  return [...names].sort((a, b) => roomRank(a, pinnedAreas) - roomRank(b, pinnedAreas) || a.localeCompare(b));
}

/**
 * The colour number of each room: its place among the rooms of both tabs, in display order.
 * A room then has the same colour on the Scenes tab and on the Devices tab.
 */
export function roomAccents(sceneRooms: string[], deviceRooms: string[], pinnedAreas: string[]): Map<string, number> {
  const everyRoom = Array.from(new Set([...sceneRooms, ...deviceRooms]));
  const accents = new Map<string, number>();
  orderRoomNames(everyRoom, pinnedAreas).forEach((name, index) => accents.set(name, index));
  return accents;
}

/** Pinned rooms rank by their place in the list. Every other room shares the next rank. "Other" ranks last. */
function roomRank(roomName: string, pinnedAreas: string[]): number {
  if (roomName === OTHER_ROOM) {
    return pinnedAreas.length + 1;
  }
  const pinnedIndex = pinnedAreas.indexOf(roomName);
  return pinnedIndex === -1 ? pinnedAreas.length : pinnedIndex;
}
