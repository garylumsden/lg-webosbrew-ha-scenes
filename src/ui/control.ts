import type { ControlView, Tint } from "../board/deviceLook.ts";
import { element } from "./dom.ts";

/** What the control shows: its value and bars, the colour of its device's state, and the device's icon. */
export interface ControlShown {
  view: ControlView;
  tint: Tint;
  glyph: string;
}

// Arrows of the Material Design Icons font: chevron-left, chevron-right, chevron-down and chevron-up.
const CHEVRON = {
  left: String.fromCodePoint(0xf0141),
  right: String.fromCodePoint(0xf0142),
  down: String.fromCodePoint(0xf0140),
  up: String.fromCodePoint(0xf0143),
};
// The highlighted row is drawn a little larger than its layout box. The control covers all of it.
const SPREAD_SIDEWAYS = 10;
const SPREAD_UPWARDS = 4;
// How long the control takes to shrink back into its row. The stylesheet's "control-out" movement lasts as long.
const CLOSE_MILLISECONDS = 160;
// Kept free between the control and the top or bottom edge of the page.
const MARGIN = 28;

// The open control, or null when none is open. The panel has one control at most.
let control: HTMLElement | null = null;

/**
 * Opens the control of a device over its row and the rows beneath. Those rows do not move.
 * When the control would pass the top or bottom of the page, the page scrolls so that it fits.
 */
export function openControl(row: HTMLElement, shown: ControlShown): void {
  closeControl();
  const opened = element("div", "control");
  opened.id = "control";
  opened.appendChild(head(row));
  opened.appendChild(bar(CHEVRON.left, mainTrack(shown.view), CHEVRON.right));
  if (shown.view.bar.markPercent !== null) {
    opened.appendChild(tiltLabels(shown.view.bar.markPercent));
  }
  if (shown.view.warmthPercent !== null) {
    opened.appendChild(labels("Warmer", "Cooler"));
    opened.appendChild(bar(CHEVRON.down, knobTrack("track has-knob is-warmth", "warmth-knob"), CHEVRON.up));
  }
  opened.style.top = `${row.offsetTop - SPREAD_UPWARDS}px`;
  opened.style.left = `${row.offsetLeft - SPREAD_SIDEWAYS}px`;
  opened.style.width = `${row.offsetWidth + 2 * SPREAD_SIDEWAYS}px`;
  // Inside the room's section, the control takes the room's colour.
  (row.closest(".room") as HTMLElement).appendChild(opened);
  control = opened;
  updateControl(shown);
  keepInView(opened, row.closest(".page") as HTMLElement);
}

/** Shows new values on the open control. With no control open, it does nothing. */
export function updateControl(shown: ControlShown): void {
  if (control === null) {
    return;
  }
  const { view } = shown;
  control.className = `control tint-${shown.tint}`;
  setText(control, ".control-icon", shown.glyph);
  setText(control, ".control-value", view.valueText);
  // The fill is as wide as its track and slides in from the left, so its rounded end keeps its shape.
  setTransform(control, ".track-fill", `translateX(${view.bar.percent - 100}%)`);
  setTransform(control, ".main-knob", `translateX(${view.bar.percent}%)`);
  setTransform(control, ".warmth-knob", `translateX(${view.warmthPercent ?? 0}%)`);
}

/** Closes the open control. With the control's movement switched on, it shrinks into its row first. */
export function closeControl(): void {
  if (control === null) {
    return;
  }
  const closing = control;
  control = null;
  // A new control may open while this one shrinks, and the page has one element with the id "control".
  closing.removeAttribute("id");
  if (!document.body.classList.contains("moves-control")) {
    closing.remove();
    return;
  }
  closing.classList.add("is-closing");
  setTimeout(() => closing.remove(), CLOSE_MILLISECONDS);
}

/** The device's icon and name, as on its row, and its value in large figures. */
function head(row: HTMLElement): HTMLElement {
  const name = element("span", "control-name");
  name.appendChild(element("span", "icon control-icon"));
  name.appendChild(document.createTextNode(row.querySelector(".device-name")?.textContent ?? ""));
  const top = element("div", "control-head");
  top.appendChild(name);
  top.appendChild(element("span", "control-value"));
  return top;
}

function bar(lowerArrow: string, track: HTMLElement, higherArrow: string): HTMLElement {
  const row = element("div", "bar");
  row.appendChild(element("span", "icon", lowerArrow));
  row.appendChild(track);
  row.appendChild(element("span", "icon", higherArrow));
  return row;
}

/**
 * The bar that left and right change. Brightness, position and temperature fill it from the left.
 * A tilt blind is open in the middle of its range, so its bar carries a knob and a mark at the open tilt.
 */
function mainTrack(view: ControlView): HTMLElement {
  if (view.bar.markPercent === null) {
    const track = element("div", "track");
    track.appendChild(element("span", "track-fill"));
    return track;
  }
  const track = knobTrack("track has-knob", "main-knob");
  const mark = element("span", "track-mark");
  mark.style.left = `${view.bar.markPercent}%`;
  track.insertBefore(mark, track.firstChild);
  return track;
}

/** A thin bar with a knob. The knob sits on a rail as wide as the bar, and the rail slides to place it. */
function knobTrack(trackClass: string, railClass: string): HTMLElement {
  const track = element("div", trackClass);
  const rail = element("span", `knob-rail ${railClass}`);
  rail.appendChild(element("span", "knob"));
  track.appendChild(rail);
  return track;
}

function labels(lower: string, higher: string): HTMLElement {
  const row = element("div", "bar-label");
  row.appendChild(element("span", "", lower));
  row.appendChild(element("span", "", higher));
  return row;
}

/** Under a tilt blind's bar: "Closed" at both ends, and "Open" under the mark. */
function tiltLabels(markPercent: number): HTMLElement {
  const row = labels("Closed", "Closed");
  row.classList.add("is-under-track");
  const open = element("span", "bar-label-mark", "Open");
  open.style.left = `${markPercent}%`;
  row.appendChild(open);
  return row;
}

/** Scrolls the page when the control passes its bottom edge, or when its row sits partly above its top edge. */
function keepInView(opened: HTMLElement, page: HTMLElement): void {
  const top = opened.offsetTop - MARGIN;
  const bottom = opened.offsetTop + opened.offsetHeight + MARGIN;
  if (top < page.scrollTop) {
    page.scrollTo({ top, behavior: "smooth" });
  } else if (bottom > page.scrollTop + page.clientHeight) {
    page.scrollTo({ top: bottom - page.clientHeight, behavior: "smooth" });
  }
}

function setText(opened: HTMLElement, selector: string, text: string): void {
  const part = opened.querySelector(selector);
  if (part !== null) {
    part.textContent = text;
  }
}

/** Sets the transform of a part. A control has only the parts of its device: a fill or a knob, for example. */
function setTransform(opened: HTMLElement, selector: string, transform: string): void {
  const part = opened.querySelector<HTMLElement>(selector);
  if (part !== null) {
    part.style.transform = transform;
  }
}
