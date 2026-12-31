/** Settings that the build reads from `config.local.json` and writes into the app. */
export interface AppConfig {
  /** Address of Home Assistant. It must start with `https://`. */
  hassUrl: string;
  /** Long-lived access token from the Home Assistant profile page. */
  token: string;
  /** Area names that appear first on the board, in this order. */
  pinnedAreas: string[];
  /** Person names to show. An empty list shows every person. */
  people: string[];
}

// The build replaces this name with the contents of `config.local.json`.
declare const __APP_CONFIG__: AppConfig;

export function readConfig(): AppConfig {
  return __APP_CONFIG__;
}

// The build replaces this name with a JSON text: each icon name of the icon font with its codepoint.
declare const __ICON_CODEPOINTS_JSON__: string;

/** The icon font's name list. Call it once: it parses about 7,400 names. */
export function readIconCodepoints(): Record<string, string> {
  return JSON.parse(__ICON_CODEPOINTS_JSON__);
}
