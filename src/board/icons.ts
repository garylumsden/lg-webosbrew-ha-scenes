// Home Assistant names an icon as "mdi:sofa": the Material Design Icons set, then the icon's name.
// "hass:" is an older prefix for the same set.
const ICON_SET_PREFIX = /^(mdi|hass):/;

/** The icon that each kind of tile or row shows when Home Assistant gives none, or one that the font lacks. */
export const FALLBACK_ICON = {
  scene: "palette",
  light: "lightbulb",
  blindOpen: "blinds-horizontal",
  blindClosed: "blinds-horizontal-closed",
  thermostat: "thermostat",
  script: "script-text-play",
  toggle: "toggle-switch",
};

/**
 * The character that draws an icon in the icon font.
 * `icon` is Home Assistant's icon attribute. `codepoints` maps each icon name of the font to its codepoint.
 * An icon from another set, or a name that the font does not hold, gives the fallback icon.
 */
export function iconGlyph(icon: string | undefined, fallbackName: string, codepoints: Record<string, string>): string {
  const name = icon && ICON_SET_PREFIX.test(icon) ? icon.replace(ICON_SET_PREFIX, "") : fallbackName;
  // Every object answers to names such as "constructor", which are not icons, so only the list's own names count.
  const isInFont = Object.prototype.hasOwnProperty.call(codepoints, name);
  const codepoint = codepoints[isInFont ? name : fallbackName];
  return String.fromCodePoint(parseInt(codepoint, 16));
}
