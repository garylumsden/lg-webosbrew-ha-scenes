import type { Connection } from "home-assistant-js-websocket";
import { adjustAction, holdAction, okAction } from "../board/deviceActions.ts";
import type { AdjustKey, OkResult, ServiceCall } from "../board/deviceActions.ts";
import { controlView, deviceLook, isBlindMoving } from "../board/deviceLook.ts";
import { deviceKind } from "../board/devices.ts";
import type { DeviceRoom } from "../board/devices.ts";
import { callAction } from "../ha/connection.ts";
import type { EntityState } from "../ha/models.ts";
import { closeControl as removeControl, openControl as drawControl, updateControl } from "./control.ts";
import { createPending } from "./pending.ts";
import { flashNote, flashTile } from "./render.ts";
import type { GlyphOf } from "./render.ts";
import { renderDeviceRooms, updateDeviceRow } from "./renderDevices.ts";

// A value that the user asked for is shown this long while Home Assistant has not reported it.
const PENDING_MILLISECONDS = 2000;

/** What the Devices tab needs from the app. */
export interface DevicesTabHost {
  /** The connection to Home Assistant, or null while it is down. */
  liveConnection(): Connection | null;
  glyphOf: GlyphOf;
  controlOpened(): void;
  controlClosed(): void;
}

/** The Devices tab: its rows, each device's live state, presses on a row, and the control of one device. */
export class DevicesTab {
  private readonly page: HTMLElement;
  private readonly host: DevicesTabHost;
  // A blind takes about ten seconds to reach a new tilt. Its asked value is kept until it has stopped, so that
  // a later press adds to what was asked and not to where the blind happens to be.
  private readonly pending = createPending(
    PENDING_MILLISECONDS,
    (entityId) => this.showState(entityId),
    (entityId) => isBlindMoving(this.states.get(entityId)),
  );
  private rowsById = new Map<string, HTMLElement>();
  private states: ReadonlyMap<string, EntityState> = new Map();
  private shownRooms = "";
  // The device whose control is open, or null when no control is open.
  private controlledId: string | null = null;

  constructor(page: HTMLElement, host: DevicesTabHost) {
    this.page = page;
    this.host = host;
  }

  /** Draws the rooms and rows. Unchanged rooms are left alone. Returns true when the rows were drawn again. */
  draw(rooms: DeviceRoom[], accents: Map<string, number>): boolean {
    const toShow = JSON.stringify([rooms, Array.from(accents)]);
    if (toShow === this.shownRooms) {
      return false;
    }
    this.shownRooms = toShow;
    // The control sits on a row that is about to be replaced.
    this.closeControl();
    this.rowsById = renderDeviceRooms(this.page, rooms, accents);
    return true;
  }

  /** Takes Home Assistant's latest states and shows them for the given entities, or for every row with null. */
  showStates(states: ReadonlyMap<string, EntityState>, entityIds: string[] | null): void {
    this.states = states;
    (entityIds ?? Array.from(this.rowsById.keys())).forEach((entityId) => this.showState(entityId));
  }

  /** OK, or a click, on a row. */
  press(row: HTMLElement): void {
    this.perform(row, okAction);
  }

  /** A held OK on a row. It opens the control of a device that has one, and acts as OK on any other device. */
  hold(row: HTMLElement): void {
    this.perform(row, (state) => holdAction(state, this.pending.read(state.entity_id)));
  }

  private perform(row: HTMLElement, actionOf: (state: EntityState) => OkResult): void {
    const entityId = row.dataset.entityId ?? "";
    const state = this.states.get(entityId);
    const connection = this.host.liveConnection();
    if (!state || !connection) {
      return;
    }
    const result = actionOf(state);
    if (result.kind === "call") {
      // A value asked for in the control must not hide what this press does, such as switching the lamp off.
      this.pending.clear(entityId);
      // A script's row does not change when the script runs, so it shows a tick.
      this.send(connection, entityId, result.call, deviceKind(entityId) === "script");
    } else if (result.kind === "note") {
      flashNote(row, result.text);
    } else if (result.kind === "openControl" && this.controlledId === entityId) {
      // OK on a thermostat opens its control, and OK in that control closes it.
      this.closeControl();
    } else if (result.kind === "openControl") {
      this.openControl(row, state);
    }
  }

  private openControl(row: HTMLElement, state: EntityState): void {
    const entityId = state.entity_id;
    const values = this.pending.read(entityId);
    const view = controlView(state, values);
    if (view === null) {
      return;
    }
    const look = deviceLook(state, values);
    this.controlledId = entityId;
    drawControl(row, { view, tint: look.tint, glyph: this.host.glyphOf(look.icon, look.fallbackIcon) });
    this.host.controlOpened();
  }

  /** An arrow key while a control is open. The new value shows at once, before Home Assistant reports it. */
  adjust(key: AdjustKey): void {
    const entityId = this.controlledId ?? "";
    const state = this.states.get(entityId);
    const connection = this.host.liveConnection();
    const adjustment = state && connection ? adjustAction(state, key, this.pending.read(entityId)) : null;
    if (!connection || !adjustment) {
      return;
    }
    this.pending.write(entityId, adjustment.pending);
    this.showState(entityId);
    this.send(connection, entityId, adjustment.call, false);
  }

  closeControl(): void {
    if (this.controlledId !== null) {
      this.controlledId = null;
      removeControl();
      this.host.controlClosed();
    }
  }

  /** Shows a device's latest state on its row, and on its control when that is open. */
  private showState(entityId: string): void {
    const row = this.rowsById.get(entityId);
    const state = this.states.get(entityId);
    // An entity with no row, such as a sensor, is left alone.
    if (!row || !state) {
      return;
    }
    const values = this.pending.read(entityId);
    const look = deviceLook(state, values);
    const glyph = this.host.glyphOf(look.icon, look.fallbackIcon);
    updateDeviceRow(row, look, glyph);
    if (entityId !== this.controlledId) {
      return;
    }
    const view = controlView(state, values);
    // A device that became unavailable, or a thermostat that was switched off, has no control any more.
    if (view === null) {
      this.closeControl();
    } else {
      updateControl({ view, tint: look.tint, glyph });
    }
  }

  /**
   * Sends one action to Home Assistant. When Home Assistant refuses it, the row returns to the reported state
   * and says so. An open control closes then, because it covers the row.
   */
  private async send(connection: Connection, entityId: string, call: ServiceCall, showsTick: boolean): Promise<void> {
    const row = this.rowsById.get(entityId);
    try {
      await callAction(connection, call);
    } catch (error) {
      console.error(`Home Assistant did not run ${call.domain}.${call.service} for ${entityId}.`, error);
      this.pending.clear(entityId);
      if (entityId === this.controlledId) {
        this.closeControl();
      }
      this.showState(entityId);
      if (row) {
        flashTile(row, "failed");
      }
      return;
    }
    if (row && showsTick) {
      flashTile(row, "activated");
    }
  }
}
