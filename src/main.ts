import { ERR_INVALID_AUTH, getEntityStatesStore, isConnectionLost } from "home-assistant-js-websocket";
import type { Connection } from "home-assistant-js-websocket";
import { buildBoard } from "./board/buildBoard.ts";
import type { Room } from "./board/buildBoard.ts";
import { sceneCall } from "./board/deviceActions.ts";
import { buildDeviceRooms } from "./board/devices.ts";
import { iconGlyph } from "./board/icons.ts";
import { buildPeople } from "./board/people.ts";
import { roomAccents } from "./board/rooms.ts";
import { entityListChanged } from "./board/sceneChanges.ts";
import { readConfig, readIconCodepoints } from "./config.ts";
import { callAction, connect } from "./ha/connection.ts";
import type { EntityState } from "./ha/models.ts";
import { readBoardData } from "./ha/registry.ts";
import type { BoardData } from "./ha/registry.ts";
import { DevicesTab } from "./ui/devicesTab.ts";
import { byId } from "./ui/dom.ts";
import { closeWhenIdle } from "./ui/idleClose.ts";
import { Panel } from "./ui/panel.ts";
import { flashTile, renderBoard, renderPeople } from "./ui/render.ts";
import type { GlyphOf } from "./ui/render.ts";

// The panel closes itself after this long without a key press or pointer move.
const IDLE_SECONDS = 45;
// The entity types that the panel draws. A new or removed entity of one of them makes the panel read again.
const DRAWN_DOMAINS = ["scene", "light", "cover", "climate", "script", "input_boolean"];
const TOKEN_REFUSED = "Home Assistant refused the access token. Build the app again with a valid token.";

const config = readConfig();
const iconCodepoints = readIconCodepoints();
const glyphOf: GlyphOf = (icon, fallbackName) => iconGlyph(icon, fallbackName, iconCodepoints);
const scenesPage = byId("scenes-page");
const devicesPage = byId("devices-page");
const pages = byId("pages");
const banner = byId("banner");
let connection: Connection | null = null;
let shownScenes = "";
// Home Assistant's live states, once the first ones have arrived. Null while the connection is down.
let liveStates: ReadonlyMap<string, EntityState> | null = null;
const devicesTab: DevicesTab = new DevicesTab(devicesPage, {
  liveConnection: () => (connection && connection.connected ? connection : null),
  glyphOf,
  controlOpened: () => panel.controlOpened(),
  controlClosed: () => panel.controlClosed(),
});
const panel: Panel = new Panel(
  { scenes: scenesPage, devices: devicesPage },
  {
    press,
    openControl: (row) => devicesTab.hold(row),
    adjust: (key) => devicesTab.adjust(key),
    closeControl: () => devicesTab.closeControl(),
    closePanel: () => window.close(),
  },
);
let panelReads = 0;

startClock();
panel.listen(document);
closeWhenIdle(document, IDLE_SECONDS, () => window.close());
showBanner("Connecting to Home Assistant", "waiting");
start();

async function start(): Promise<void> {
  let opened: Connection;
  try {
    opened = await connect(config.hassUrl, config.token);
  } catch (error) {
    if (error !== ERR_INVALID_AUTH) {
      throw error;
    }
    showBanner(TOKEN_REFUSED, "stopped");
    return;
  }
  connection = opened;
  opened.addEventListener("ready", () => showPanel(opened));
  opened.addEventListener("disconnected", () => {
    liveStates = null;
    // A control cannot change its device while the connection is down, so it closes.
    devicesTab.closeControl();
    showBanner("Connection lost. Reconnecting to Home Assistant", "waiting");
  });
  // The library stops reconnecting when Home Assistant refuses the token, for example after the token is deleted.
  opened.addEventListener("reconnect-error", () => showBanner(TOKEN_REFUSED, "stopped"));
  followLiveStates(opened);
  await showPanel(opened);
}

/**
 * Reads the scenes and devices and draws both tabs.
 * It runs when the app opens, after each reconnect, and when Home Assistant adds or removes one of them.
 */
async function showPanel(opened: Connection): Promise<void> {
  panelReads += 1;
  const thisRead = panelReads;
  let data: BoardData;
  try {
    data = await readBoardData(opened);
  } catch (error) {
    reportFailedRead(error);
    return;
  }
  // A newer read has started since this one, so this answer is out of date.
  if (thisRead !== panelReads) {
    return;
  }
  drawPanel(data);
  hideBanner();
}

function reportFailedRead(error: unknown): void {
  // A dropped connection shows its own banner, and the panel is read again after the reconnect.
  if (isConnectionLost(error)) {
    return;
  }
  console.error("Home Assistant did not send its scenes and devices.", error);
  showBanner("Home Assistant did not send its scenes and devices. Close the app and open it again.", "stopped");
}

function drawPanel(data: BoardData): void {
  const sceneRooms = buildBoard(data.states, data.areas, data.entities, config.pinnedAreas);
  const deviceRooms = buildDeviceRooms(data, config.pinnedAreas);
  const roomNames = (rooms: { name: string }[]): string[] => rooms.map((room) => room.name);
  const accents = roomAccents(roomNames(sceneRooms), roomNames(deviceRooms), config.pinnedAreas);
  drawScenes(sceneRooms, accents);
  if (devicesTab.draw(deviceRooms, accents)) {
    panel.listRedrawn("devices");
  }
  // The live states are newer than the states of this read, which may be some milliseconds old by now.
  const readStates = new Map(data.states.map((state): [string, EntityState] => [state.entity_id, state]));
  devicesTab.showStates(liveStates ?? readStates, null);
}

function drawScenes(rooms: Room[], accents: Map<string, number>): void {
  const toShow = JSON.stringify([rooms, Array.from(accents)]);
  // An unchanged tab is left alone, so a reconnect keeps the highlight where it is.
  if (toShow === shownScenes) {
    return;
  }
  shownScenes = toShow;
  renderBoard(scenesPage, rooms, glyphOf, accents);
  panel.listRedrawn("scenes");
}

/**
 * Follows Home Assistant's live states. A change to a device redraws its row, and a change to a person
 * redraws the people in the header. A scene or device that is added or removed makes the panel read again.
 * This also fills the panel when the app connects while Home Assistant is still starting.
 */
function followLiveStates(opened: Connection): void {
  getEntityStatesStore(opened).subscribe((states, change) => {
    liveStates = states;
    const changedIds = Array.from(change.changed.keys());
    if (change.replace || changedIds.some((entityId) => entityId.startsWith("person."))) {
      renderPeople(byId("people"), buildPeople(Array.from(states.values()), config.people, config.hassUrl));
    }
    if (entityListChanged(states, change.changed, DRAWN_DOMAINS)) {
      showPanel(opened);
    }
    devicesTab.showStates(states, change.replace ? null : changedIds);
  });
}

/** OK, or a click, on a scene tile or a device row. */
function press(item: HTMLElement): void {
  if (item.classList.contains("tile")) {
    activateScene(item);
  } else {
    devicesTab.press(item);
  }
}

/** Activates a tile's scene and shows the result on the tile. It does nothing while the connection is down. */
async function activateScene(tile: HTMLElement): Promise<void> {
  const entityId = tile.dataset.entityId;
  if (!entityId || !connection || !connection.connected) {
    return;
  }
  try {
    await callAction(connection, sceneCall(entityId));
  } catch (error) {
    console.error(`Home Assistant did not activate ${entityId}.`, error);
    flashTile(tile, "failed");
    return;
  }
  flashTile(tile, "activated");
}

/** Shows a message over the panel. "waiting" means the app is still trying. "stopped" means it has given up. */
function showBanner(text: string, kind: "waiting" | "stopped"): void {
  banner.textContent = text;
  banner.classList.toggle("is-stopped", kind === "stopped");
  banner.hidden = false;
  pages.classList.add("is-offline");
}

function hideBanner(): void {
  banner.hidden = true;
  pages.classList.remove("is-offline");
}

function startClock(): void {
  const showTime = (): void => {
    const now = new Date();
    byId("clock-time").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };
  showTime();
  setInterval(showTime, 1000);
}
