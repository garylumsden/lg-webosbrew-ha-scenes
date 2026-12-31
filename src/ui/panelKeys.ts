import type { AdjustKey } from "../board/deviceActions.ts";
import type { Direction } from "./focus.ts";

export type Tab = "scenes" | "devices";

/** Where the remote acts: the tab row, the tiles or rows of the open tab, or an open control. */
export type Zone = "tabs" | "list" | "control";

/** "hold" is OK held for half a second. */
export type PanelKey = "left" | "right" | "up" | "down" | "ok" | "hold" | "back";

/** True where no tile or row lies in that direction from the highlight. */
export interface Edges {
  top: boolean;
  right: boolean;
}

/** What the panel does for one key. */
export type PanelMove =
  | { kind: "move"; direction: Direction }
  | { kind: "openTab"; tab: Tab }
  | { kind: "toTabRow" }
  | { kind: "toList" }
  | { kind: "press" }
  | { kind: "openControl" }
  | { kind: "adjust"; key: AdjustKey }
  | { kind: "closeControl" }
  | { kind: "closePanel" }
  | { kind: "none" };

const NONE: PanelMove = { kind: "none" };

// Key codes of the LG remote. A keyboard's arrow keys send the same codes as the remote's arrow buttons.
const KEY_BY_CODE: Record<number, PanelKey> = { 37: "left", 38: "up", 39: "right", 40: "down", 461: "back" };

/**
 * The panel key for a key code, or null for a button that the panel does not use.
 * OK (13) has no entry: `watchOk` turns it into "ok" or "hold".
 */
/**
 * Whether a held button acts again each time the remote repeats it, about 20 times a second.
 * A held arrow keeps moving the highlight. In a control each repeat would send another change to the device.
 * A repeated Back would close the panel straight after the control.
 */
export function actsOnRepeat(zone: Zone, key: PanelKey): boolean {
  return zone !== "control" && key !== "back";
}

export function panelKeyOf(keyCode: number): PanelKey | null {
  return KEY_BY_CODE[keyCode] ?? null;
}

const MOVE_BY_ZONE: Record<Zone, (tab: Tab, key: PanelKey, edges: Edges) => PanelMove> = {
  tabs: tabRowMove,
  list: listMove,
  control: controlMove,
};

/** The rule for every remote key: what it does on the given tab, in the given zone. */
export function panelMove(tab: Tab, zone: Zone, key: PanelKey, edges: Edges): PanelMove {
  return MOVE_BY_ZONE[zone](tab, key, edges);
}

/** Scenes is the left tab and Devices is the right tab. Down and OK return to the tiles or rows. */
function tabRowMove(tab: Tab, key: PanelKey): PanelMove {
  if (key === "back") {
    return { kind: "closePanel" };
  }
  if (key === "right" && tab === "scenes") {
    return { kind: "openTab", tab: "devices" };
  }
  if (key === "left" && tab === "devices") {
    return { kind: "openTab", tab: "scenes" };
  }
  const returnsToList = key === "down" || key === "ok" || key === "hold";
  return returnsToList ? { kind: "toList" } : NONE;
}

function listMove(tab: Tab, key: PanelKey, edges: Edges): PanelMove {
  if (key === "back") {
    return { kind: "closePanel" };
  }
  if (key === "ok") {
    return { kind: "press" };
  }
  if (key === "hold") {
    // A scene has no control, so a held OK presses its tile.
    return tab === "devices" ? { kind: "openControl" } : { kind: "press" };
  }
  if (key === "up" && edges.top) {
    return { kind: "toTabRow" };
  }
  return tab === "scenes" ? sceneSidewaysMove(key, edges) : deviceSidewaysMove(key);
}

/** The Devices tab lies to the right of the scene tiles. */
function sceneSidewaysMove(key: Direction, edges: Edges): PanelMove {
  if (key === "right" && edges.right) {
    return { kind: "openTab", tab: "devices" };
  }
  return { kind: "move", direction: key };
}

/** Device rows are one column: Left returns to the Scenes tab, and nothing lies to the right. */
function deviceSidewaysMove(key: Direction): PanelMove {
  if (key === "left") {
    return { kind: "openTab", tab: "scenes" };
  }
  return key === "right" ? NONE : { kind: "move", direction: key };
}

/** While a control is open, the arrows change the device and do not move the highlight. */
function controlMove(_tab: Tab, key: PanelKey): PanelMove {
  if (key === "back") {
    return { kind: "closeControl" };
  }
  if (key === "ok" || key === "hold") {
    return { kind: "press" };
  }
  return { kind: "adjust", key };
}
