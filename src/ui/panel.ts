import type { Direction } from "./focus.ts";
import type { AdjustKey } from "../board/deviceActions.ts";
import { watchOk } from "./holdKey.ts";
import { actsOnRepeat, panelKeyOf, panelMove } from "./panelKeys.ts";
import type { Edges, PanelKey, Tab, Zone } from "./panelKeys.ts";
import { highlight, neighbour } from "./remote.ts";
import { showTab, tabButton } from "./tabs.ts";

// OK held this long opens a device's control. A shorter OK is a press.
const HOLD_MILLISECONDS = 500;
// A scene tile or a device row.
const ITEM_SELECTOR = ".tile, .device";

/** What the panel asks the app to do. */
export interface PanelActions {
  /** OK, or a click, on a scene tile or a device row. */
  press(item: HTMLElement): void;
  /**
   * OK held on a device row: open the device's control, or act as OK when it has none.
   * The app answers with `controlOpened` when a control opened.
   */
  openControl(row: HTMLElement): void;
  /** An arrow key while a control is open. */
  adjust(key: AdjustKey): void;
  closeControl(): void;
  closePanel(): void;
}

/**
 * Carries out the remote's keys on the panel: it keeps the open tab, where the remote acts,
 * and the tile or row that each tab had its highlight on last.
 */
export class Panel {
  private readonly pages: Record<Tab, HTMLElement>;
  private readonly actions: PanelActions;
  private tab: Tab = "scenes";
  private zone: Zone = "list";
  private readonly lastEntityId: Record<Tab, string | undefined> = { scenes: undefined, devices: undefined };
  // True while the highlight sits on the tab row only because the open tab had nothing to highlight.
  private waitsForItems = false;

  constructor(pages: Record<Tab, HTMLElement>, actions: PanelActions) {
    this.pages = pages;
    this.actions = actions;
  }

  /** Starts to follow the remote's buttons and its pointer. */
  listen(page: Document): void {
    page.addEventListener("keydown", (event) => {
      const key = panelKeyOf(event.keyCode);
      if (key === null) {
        return;
      }
      event.preventDefault();
      if (!event.repeat || actsOnRepeat(this.zone, key)) {
        this.act(key);
      }
    });
    watchOk(page, HOLD_MILLISECONDS, () => this.act("ok"), () => this.act("hold"));
    page.addEventListener("mousemove", (event) => this.pointAt(event.target as Element));
    // A pointer press moves the highlight to what it hits. While a control is open, the highlight stays.
    page.addEventListener("mousedown", (event) => {
      if (this.zone === "control") {
        event.preventDefault();
      }
    });
    page.addEventListener("click", (event) => this.click(event.target as Element));
  }

  /**
   * Call this after a tab's tiles or rows were drawn again. On the open tab, the highlight returns to the
   * scene or device that had it, or to the first one when that one is gone.
   */
  listRedrawn(tab: Tab): void {
    if (tab === this.tab && (this.zone === "list" || this.waitsForItems)) {
      this.toList();
    }
  }

  /** Call this when a device's control opened. The arrows then change the device until the control closes. */
  controlOpened(): void {
    this.zone = "control";
  }

  /** Call this when the control closed, for any reason. The highlight is still on the control's row. */
  controlClosed(): void {
    if (this.zone === "control") {
      this.zone = "list";
    }
  }

  private act(key: PanelKey): void {
    // From here on the highlight is where the user put it.
    this.waitsForItems = false;
    const move = panelMove(this.tab, this.zone, key, this.edges());
    if (move.kind === "move") {
      this.move(move.direction);
    } else if (move.kind === "openTab") {
      this.openTab(move.tab);
    } else if (move.kind === "toTabRow") {
      this.toTabRow();
    } else if (move.kind === "toList") {
      this.toList();
    } else if (move.kind === "press") {
      this.withHighlighted(this.actions.press);
    } else if (move.kind === "openControl") {
      this.withHighlighted(this.actions.openControl);
    } else if (move.kind === "adjust") {
      this.actions.adjust(move.key);
    } else if (move.kind === "closeControl") {
      this.actions.closeControl();
    } else if (move.kind === "closePanel") {
      this.actions.closePanel();
    }
  }

  private items(): HTMLElement[] {
    return Array.from(this.pages[this.tab].querySelectorAll<HTMLElement>(ITEM_SELECTOR));
  }

  /** The tile or row of the open tab that has the highlight, or null when none has it. */
  private highlighted(): HTMLElement | null {
    const active = document.activeElement as HTMLElement | null;
    const isItem = active !== null && active.matches(ITEM_SELECTOR) && this.pages[this.tab].contains(active);
    return isItem ? active : null;
  }

  private edges(): Edges {
    const from = this.highlighted();
    if (from === null) {
      return { top: true, right: true };
    }
    const items = this.items();
    return { top: neighbour(items, from, "up") === from, right: neighbour(items, from, "right") === from };
  }

  private move(direction: Direction): void {
    const from = this.highlighted();
    if (from === null) {
      this.toList();
    } else {
      this.highlight(neighbour(this.items(), from, direction));
    }
  }

  private highlight(item: HTMLElement): void {
    this.lastEntityId[this.tab] = item.dataset.entityId;
    highlight(item, this.pages[this.tab]);
  }

  private openTab(tab: Tab): void {
    this.tab = tab;
    showTab(tab);
    if (this.zone === "tabs") {
      this.toTabRow();
    } else {
      this.toList();
    }
  }

  private toTabRow(): void {
    this.zone = "tabs";
    tabButton(this.tab).focus({ preventScroll: true });
  }

  /** Puts the highlight on the open tab's remembered tile or row, or on its first one. */
  private toList(): void {
    const items = this.items();
    const item = items.find((candidate) => candidate.dataset.entityId === this.lastEntityId[this.tab]) ?? items[0];
    // An empty tab has nothing to highlight, so the highlight goes to the tab row.
    if (item === undefined) {
      this.toTabRow();
      this.waitsForItems = true;
      return;
    }
    this.waitsForItems = false;
    this.zone = "list";
    this.highlight(item);
  }

  private withHighlighted(action: (item: HTMLElement) => void): void {
    const item = this.highlighted();
    if (item !== null) {
      action(item);
    }
  }

  /**
   * The pointer over a tile or row highlights it, without scrolling the page under the pointer.
   * While a control is open the pointer does nothing: the control covers rows, and Back closes it.
   */
  private pointAt(target: Element): void {
    const item = target.closest<HTMLElement>(ITEM_SELECTOR);
    if (this.zone !== "control" && item !== null && item !== document.activeElement) {
      this.zone = "list";
      this.lastEntityId[this.tab] = item.dataset.entityId;
      item.focus({ preventScroll: true });
    }
  }

  private click(target: Element): void {
    const tab = target.closest<HTMLElement>(".tab");
    const item = target.closest<HTMLElement>(ITEM_SELECTOR);
    if (this.zone === "control") {
      return;
    }
    if (tab !== null) {
      this.zone = "list";
      this.openTab(tab.dataset.tab as Tab);
    } else if (item !== null) {
      this.actions.press(item);
    }
  }
}
