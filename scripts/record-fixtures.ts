// Records real Home Assistant responses into tests/fixtures for the unit tests.
// It keeps only the fields that the app reads, and it replaces first names, so the
// fixtures hold no token, no position, no user id and no person's name.

import { mkdirSync, writeFileSync } from "node:fs";
import { createConnection, createLongLivedTokenAuth, getStates } from "home-assistant-js-websocket";
import type { Connection } from "home-assistant-js-websocket";
import type { AreaEntry, DeviceEntry, EntityAttributes, EntityEntry, EntityState } from "../src/ha/models.ts";
import { connectFailure } from "./connect-failure.ts";
import { loadConfig, loadPrivateNames } from "./load-config.ts";
import { replacePrivateNames } from "./private-names.ts";

const FIXTURE_DIR = "tests/fixtures";
const EXAMPLE_PICTURE = "/api/image/serve/example/512x512";
// A scene's state is the time of its last activation. The app does not read it, and the real times would
// record when the household uses each scene. So every scene in the fixtures gets this one time.
const FIXED_SCENE_STATE = "2026-01-01T00:00:00+00:00";
const RECORDED_TYPES = ["scene", "person", "light", "cover", "climate", "script", "input_boolean"];
const RECORDED_ATTRIBUTES: (keyof EntityAttributes)[] = [
  "friendly_name", "entity_picture", "icon", "supported_features", "supported_color_modes",
  "brightness", "color_temp_kelvin", "min_color_temp_kelvin", "max_color_temp_kelvin", "current_position",
  "current_tilt_position", "open_tilt_position", "closed_tilt_positions", "current_temperature", "temperature",
  "hvac_action", "min_temp", "max_temp",
];

const config = loadConfig();
const connection = await connectToRecord();
const allStates: EntityState[] = await getStates(connection);
const allAreas = await list<AreaEntry>(connection, "config/area_registry/list");
const allEntities = await list<EntityEntry>(connection, "config/entity_registry/list");
const allDevices = await list<DeviceEntry>(connection, "config/device_registry/list");
connection.close();

const recordedStates = allStates.filter((state) => RECORDED_TYPES.includes(typeOf(state.entity_id)));
// A person's first name, then each name in the optional `privateNames` setting. Their order gives the numbers.
const privateNames = [...firstNamesOfPeople(recordedStates), ...loadPrivateNames()];
const people = recordedStates.filter((state) => typeOf(state.entity_id) === "person");
const states = recordedStates.map(recordState);
const entities = allEntities
  .filter((entry) => RECORDED_TYPES.includes(typeOf(entry.entity_id)) && typeOf(entry.entity_id) !== "person")
  .map(recordEntity);
const devices = allDevices
  .filter((device) => entities.some((entry) => entry.device_id === device.id))
  .map((device) => ({ id: device.id, area_id: device.area_id }));
const areas = allAreas.map((area) => ({ area_id: area.area_id, name: area.name }));

mkdirSync(FIXTURE_DIR, { recursive: true });
save("states.json", states);
save("area-registry.json", areas);
save("entity-registry.json", entities);
save("device-registry.json", devices);
printSummary();

async function connectToRecord(): Promise<Connection> {
  try {
    return await createConnection({ auth: createLongLivedTokenAuth(config.hassUrl, config.token) });
  } catch (error) {
    throw new Error(connectFailure(config.hassUrl, error), { cause: error });
  }
}

function list<Entry>(conn: Connection, type: string): Promise<Entry[]> {
  return conn.sendMessagePromise<Entry[]>({ type });
}

function typeOf(entityId: string): string {
  return entityId.split(".")[0];
}

function firstNamesOfPeople(recorded: EntityState[]): string[] {
  return recorded
    .filter((state) => typeOf(state.entity_id) === "person")
    .map((person) => (person.attributes.friendly_name ?? "").split(" ")[0])
    .filter((firstName) => firstName !== "");
}

function recordState(state: EntityState): EntityState {
  if (typeOf(state.entity_id) === "person") {
    return recordPerson(state, people.indexOf(state) + 1);
  }
  const attributes: EntityAttributes = {};
  for (const name of RECORDED_ATTRIBUTES) {
    if (state.attributes[name] !== undefined) {
      Object.assign(attributes, { [name]: state.attributes[name] });
    }
  }
  if (attributes.friendly_name) {
    attributes.friendly_name = replacePrivateNames(attributes.friendly_name, privateNames, "name");
  }
  if (attributes.entity_picture) {
    attributes.entity_picture = EXAMPLE_PICTURE;
  }
  return {
    entity_id: replacePrivateNames(state.entity_id, privateNames, "id"),
    state: typeOf(state.entity_id) === "scene" ? FIXED_SCENE_STATE : state.state,
    attributes,
  };
}

/** A person keeps only a number: the whole name and the whole entity id are replaced. */
function recordPerson(person: EntityState, personNumber: number): EntityState {
  return {
    entity_id: `person.person_${personNumber}`,
    state: person.state,
    attributes: {
      friendly_name: `Person ${personNumber}`,
      entity_picture: person.attributes.entity_picture ? EXAMPLE_PICTURE : undefined,
    },
  };
}

function recordEntity(entry: EntityEntry): EntityEntry {
  return {
    entity_id: replacePrivateNames(entry.entity_id, privateNames, "id"),
    area_id: entry.area_id,
    device_id: entry.device_id,
    hidden_by: entry.hidden_by,
    disabled_by: entry.disabled_by,
    entity_category: entry.entity_category,
  };
}

function save(fileName: string, content: unknown): void {
  writeFileSync(`${FIXTURE_DIR}/${fileName}`, `${JSON.stringify(content, null, 2)}\n`);
}

function printSummary(): void {
  for (const type of RECORDED_TYPES) {
    console.log(`${type}: ${states.filter((state) => typeOf(state.entity_id) === type).length}`);
  }
  console.log(`Entity entries: ${entities.length}. Devices: ${devices.length}. Areas: ${areas.length}.`);
  console.log("Recorded names. Read them before a commit, and add any first name to privateNames:");
  for (const state of states) {
    console.log(`  ${state.attributes.friendly_name ?? state.entity_id}`);
  }
}
