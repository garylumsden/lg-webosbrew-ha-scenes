import type { DeviceLook } from "../board/deviceLook.ts";
import type { DeviceRoom, DeviceRow } from "../board/devices.ts";
import { element } from "./dom.ts";
import { emptyMessage, roomSection } from "./render.ts";

const NO_DEVICES_TITLE = "Home Assistant has no devices to show.";
const NO_DEVICES_HINT = "Add a light, a blind or a thermostat in Home Assistant and it appears here.";
const TINT_CLASSES = ["tint-warm", "tint-cool", "tint-sky", "tint-heat"];

/**
 * Draws one section for each room, with one row for each device. With no rooms, it says so.
 * Returns each row by its entity id. A row shows only its name until `updateDeviceRow` gives it a look.
 */
export function renderDeviceRooms(
  page: HTMLElement,
  rooms: DeviceRoom[],
  accents: Map<string, number>,
): Map<string, HTMLElement> {
  const rowsById = new Map<string, HTMLElement>();
  page.textContent = "";
  if (rooms.length === 0) {
    page.appendChild(emptyMessage(NO_DEVICES_TITLE, NO_DEVICES_HINT));
  }
  for (const room of rooms) {
    const rows = element("div", "rows");
    for (const device of room.rows) {
      const row = deviceRow(device);
      rowsById.set(device.entityId, row);
      rows.appendChild(row);
    }
    page.appendChild(roomSection(room.name, accents, rows));
  }
  return rowsById;
}

/** Shows a device's state on its row: the icon, the state text, and the fill from the left edge. */
export function updateDeviceRow(row: HTMLElement, look: DeviceLook, glyph: string): void {
  // The icon glows once when a device goes from off to on. A row that is drawn for the first time does not glow.
  const wasOff = row.dataset.shown === "yes" && !row.classList.contains("is-on");
  row.classList.toggle("just-on", look.isOn && (wasOff || row.classList.contains("just-on")));
  row.dataset.shown = "yes";
  row.classList.toggle("is-on", look.isOn);
  row.classList.toggle("is-unavailable", !look.isAvailable);
  TINT_CLASSES.forEach((tintClass) => row.classList.toggle(tintClass, tintClass === `tint-${look.tint}`));
  part(row, ".icon").textContent = glyph;
  part(row, ".device-state").textContent = look.stateText;
  part(row, ".level-fill").style.transform = `scaleX(${look.isOn ? look.level / 100 : 0})`;
}

function deviceRow(device: DeviceRow): HTMLElement {
  const row = element("button", "device");
  row.setAttribute("type", "button");
  row.dataset.entityId = device.entityId;
  // The fill is clipped to the row's rounded shape by the layer around it.
  const level = element("span", "level");
  level.appendChild(element("span", "level-fill"));
  row.appendChild(level);
  row.appendChild(element("span", "icon"));
  row.appendChild(element("span", "device-name", device.name));
  row.appendChild(element("span", "device-state"));
  // The stylesheet shows this in place of the name and state: after a press that failed, or for a short message.
  row.appendChild(element("span", "tile-note"));
  return row;
}

/** A part of a row that `deviceRow` always creates. */
function part(row: HTMLElement, selector: string): HTMLElement {
  return row.querySelector(selector) as HTMLElement;
}
