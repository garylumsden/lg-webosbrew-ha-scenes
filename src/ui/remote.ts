import { nextFocus } from "./focus.ts";
import type { Direction, TileBox } from "./focus.ts";

/** Puts the highlight on a tile or row and scrolls its page so that it sits in the middle. */
export function highlight(item: HTMLElement, page: HTMLElement): void {
  item.focus({ preventScroll: true });
  page.scrollTo({ top: item.offsetTop - (page.clientHeight - item.offsetHeight) / 2, behavior: "smooth" });
}

/** The tile or row that an arrow press moves the highlight to. Returns `from` when none lies in that direction. */
export function neighbour(items: HTMLElement[], from: HTMLElement, direction: Direction): HTMLElement {
  return items[nextFocus(items.map(layoutBox), items.indexOf(from), direction)];
}

/**
 * The item's place in the layout of its page.
 * `getBoundingClientRect` must not be used here: it includes the enlargement of the highlighted item,
 * which then seems to sit above the other items of its row.
 */
function layoutBox(item: HTMLElement): TileBox {
  return {
    left: item.offsetLeft,
    top: item.offsetTop,
    right: item.offsetLeft + item.offsetWidth,
    bottom: item.offsetTop + item.offsetHeight,
  };
}
