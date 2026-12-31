import type { Room, SceneTile } from "../board/buildBoard.ts";
import { FALLBACK_ICON } from "../board/icons.ts";
import type { PersonPresence } from "../board/people.ts";
import { element } from "./dom.ts";

// The stylesheet defines this many room accent colours. Later rooms reuse them in turn.
const ACCENT_COUNT = 6;

/** "activated" shows a tick. "failed" shows that Home Assistant refused the press. */
export type TileResult = "activated" | "failed";

/** Gives the character that draws a Home Assistant icon, or the fallback icon when it cannot be drawn. */
export type GlyphOf = (icon: string | undefined, fallbackName: string) => string;

const NO_SCENES_TITLE = "Home Assistant has no scenes to show.";
const NO_SCENES_HINT = "Add a scene in Home Assistant and it appears here.";
const FAILED_NOTE = "Could not set. Try again.";
const FLASH_MILLISECONDS = 1800;
// What each tile or row is showing now, so that a new press can replace it.
const flashes = new WeakMap<HTMLElement, { className: string; timer: ReturnType<typeof setTimeout> }>();

/**
 * Draws one section for each room, with one button for each scene. With no rooms, it says so.
 * `accents` gives each room's colour number.
 */
export function renderBoard(page: HTMLElement, rooms: Room[], glyphOf: GlyphOf, accents: Map<string, number>): void {
  page.textContent = "";
  if (rooms.length === 0) {
    page.appendChild(emptyMessage(NO_SCENES_TITLE, NO_SCENES_HINT));
  }
  for (const room of rooms) {
    const tiles = element("div", "tiles");
    room.tiles.forEach((tile) => tiles.appendChild(tileButton(tile, glyphOf)));
    page.appendChild(roomSection(room.name, accents, tiles));
  }
}

export function renderPeople(list: HTMLElement, people: PersonPresence[]): void {
  list.textContent = "";
  people.forEach((person) => list.appendChild(personChip(person)));
}

/**
 * Shows the result of a press on a scene tile or a device row for a moment.
 * A new press on the same item replaces what is showing and starts the wait again.
 */
export function flashTile(item: HTMLElement, result: TileResult): void {
  if (result === "failed") {
    setNote(item, FAILED_NOTE);
  }
  flash(item, `is-${result}`);
}

/** Shows a short message on a device row for a moment, in place of its name and state. */
export function flashNote(row: HTMLElement, text: string): void {
  setNote(row, text);
  flash(row, "is-noted");
}

/** A room's heading with its tiles or rows under it, in the room's colour. */
export function roomSection(roomName: string, accents: Map<string, number>, list: HTMLElement): HTMLElement {
  const section = element("section", `room accent-${(accents.get(roomName) ?? 0) % ACCENT_COUNT}`);
  section.appendChild(element("h2", "room-name", roomName));
  section.appendChild(list);
  return section;
}

/** What a tab shows when it has nothing to list. */
export function emptyMessage(title: string, hint: string): DocumentFragment {
  const message = document.createDocumentFragment();
  message.appendChild(element("p", "board-empty-title", title));
  message.appendChild(element("p", "board-empty-hint", hint));
  return message;
}

function setNote(item: HTMLElement, text: string): void {
  const note = item.querySelector(".tile-note");
  if (note) {
    note.textContent = text;
  }
}

function flash(item: HTMLElement, className: string): void {
  const showing = flashes.get(item);
  if (showing) {
    clearTimeout(showing.timer);
    item.classList.remove(showing.className);
    // Reading the layout between the two changes makes the engine start the item's movement again.
    void item.offsetWidth;
  }
  item.classList.add(className);
  const timer = setTimeout(() => {
    item.classList.remove(className);
    flashes.delete(item);
  }, FLASH_MILLISECONDS);
  flashes.set(item, { className, timer });
}

function tileButton(tile: SceneTile, glyphOf: GlyphOf): HTMLElement {
  const button = element("button", "tile");
  button.setAttribute("type", "button");
  button.dataset.entityId = tile.entityId;
  button.appendChild(element("span", "icon", glyphOf(tile.icon, FALLBACK_ICON.scene)));
  button.appendChild(element("span", "tile-name", tile.name));
  // The stylesheet shows this in place of the name after a press that failed.
  button.appendChild(element("span", "tile-note"));
  // After a press that Home Assistant accepted, the stylesheet moves a band of light across this layer.
  const shine = element("span", "tile-shine");
  shine.appendChild(element("span", "tile-band"));
  button.appendChild(shine);
  return button;
}

function personChip(person: PersonPresence): HTMLElement {
  const chip = element("li", person.isHome ? "person is-home" : "person");
  chip.appendChild(personFace(person));
  chip.appendChild(element("span", "person-name", person.name));
  chip.appendChild(element("span", "person-status", person.status));
  return chip;
}

/** The person's Home Assistant picture, or their initial when they have none. */
function personFace(person: PersonPresence): HTMLElement {
  if (person.pictureUrl === null) {
    return element("span", "person-face", person.name.charAt(0));
  }
  const picture = document.createElement("img");
  picture.className = "person-face";
  picture.src = person.pictureUrl;
  picture.alt = "";
  return picture;
}
