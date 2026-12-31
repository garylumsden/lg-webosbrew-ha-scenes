import { getStates } from "home-assistant-js-websocket";
import type { Connection } from "home-assistant-js-websocket";
import type { AreaEntry, DeviceEntry, EntityEntry, EntityState } from "./models.ts";

/** The four Home Assistant lists that the panel is built from. */
export interface BoardData {
  states: EntityState[];
  areas: AreaEntry[];
  entities: EntityEntry[];
  devices: DeviceEntry[];
}

export async function readBoardData(connection: Connection): Promise<BoardData> {
  const [states, areas, entities, devices] = await Promise.all([
    getStates(connection),
    connection.sendMessagePromise<AreaEntry[]>({ type: "config/area_registry/list" }),
    connection.sendMessagePromise<EntityEntry[]>({ type: "config/entity_registry/list" }),
    connection.sendMessagePromise<DeviceEntry[]>({ type: "config/device_registry/list" }),
  ]);
  return { states, areas, entities, devices };
}
