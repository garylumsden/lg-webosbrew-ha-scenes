# Side panel: scene icons and a Devices tab. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for
> tracking.

**Goal:** The side panel shows each scene's Home Assistant icon and gains a Devices tab that switches and adjusts
lights, blinds, thermostats, scripts and helper toggles.

**Architecture:** One app (the side panel). Pure functions in `src/board/` turn Home Assistant data into rows,
looks and actions, and are written test first. `src/ui/` draws them and maps remote keys through one pure
key-rule function. Icons are glyphs of the Material Design Icons font, looked up in a name list that the build
writes into the bundle.

**Tech Stack:** TypeScript 7.1.2 run by Node 26, esbuild 0.28.2 (one classic script, target `chrome68`),
Vitest 5.1.2, `home-assistant-js-websocket` 9.11.0, `@mdi/font` 7.4.47, `@mdi/svg` 7.4.47.

**Spec:** `docs/superpowers/specs/2026-12-31-panel-devices-design.md`

## Global Constraints

- The TV's engine is Chromium 68. No flex `gap`, `aspect-ratio`, `clamp()`, `min()`, `max()`, `:focus-visible`,
  `inset`, `backdrop-filter`, `Array.flatMap`. `npm run lint` checks the built bundle.
- Movements change only `transform` and `opacity`.
- Pin every new dependency to an exact version.
- Methods of 30 lines or fewer. Lines of 120 characters or fewer. British English. No em dashes.
- Logic in `src/board/`, `scripts/` helpers and key rules is written test first, against `tests/fixtures/`.
- Never print, commit or copy the token. Never read `dist/` or `out/` into the conversation.
- Never switch a real device, run a script or open the panel on the TV unless Gary's request covers it. Edge
  checks answer `call_service` messages locally (see Task 9), so no real device changes.
- Fixtures hold no token, position or person's first name.
- Branch `feature/panel-devices`. Commit email `4849023+gjlumsden@users.noreply.github.com`. Push after each
  task. Commit messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- The app id stays `cloud.gate5.scenes.overlay`. The app's name stays "Scenes overlay".
- Page checks use headless Edge at 1920 x 1080 through the scratchpad driver `drive-edge.mjs`. Start each run
  with a `goto` step, because another session may share the browser port.

## Review Focus

Each line names an input that the spec does not spell out. Its test sits in the task named at the end.

1. A light that is on and reports no brightness: the row shows "On" with a full fill, and left and right do
   nothing. (Tasks 6 and 7)
2. A blind that tilts and reports no `open_tilt_position`: how open it is equals its tilt. (Task 6)
3. A thermostat with no target temperature: the first press starts from the room temperature, rounded to 0.5.
   (Task 7)
4. A device that becomes unavailable, or a dropped connection, while its control is open: the control closes
   and presses do nothing. (Task 7 for the rule, Task 10 for the page check)
5. The device list changes while the highlight is on a row: the list is drawn again and the highlight lands on
   a row that exists. (Task 9)

---

### Task 1: One app

**Files:**
- Modify: `app/appinfo.json`, `app/styles.css`, `scripts/build.ts`, `src/config.ts`, `src/main.ts`,
  `package.json`, `README.md`
- Delete: `app-overlay/`, `app/assets/splash.png`, `design/splash.svg`

**Interfaces:**
- Produces: `npm run build` writes the side panel to `dist/`. `npm run package` writes
  `out/cloud.gate5.scenes.overlay_0.1.0_all.ipk`. `isOverlayApp` and `__IS_OVERLAY__` no longer exist.

- [ ] **Step 1:** Replace `app/appinfo.json` with the content of `app-overlay/appinfo.json`.
- [ ] **Step 2:** Fold `app-overlay/overlay.css` into `app/styles.css`: where both set a value, keep the
  overlay's. Remove rules that only the full-screen layout used. Keep the comment on why `html` has a
  see-through gradient.
- [ ] **Step 3:** In `scripts/build.ts` remove the `--overlay` branch and the `__IS_OVERLAY__` define. In
  `src/config.ts` remove `isOverlayApp`. In `src/main.ts` call `closeWhenIdle` and `closeOnBack` always.
- [ ] **Step 4:** In `package.json` remove `package:overlay` and change the description to the side panel.
- [ ] **Step 5:** Update `README.md`: one app, its commands, the layout table, the known limits.
- [ ] **Step 6:** Run `npm test`, `npm run typecheck`, `npm run lint`, `npm run package`.
  Expected: all exit 0, 52 tests pass, `out/cloud.gate5.scenes.overlay_0.1.0_all.ipk` is new.
- [ ] **Step 7:** Page check in Edge on `dist/index.html`: the panel looks as before (26 tiles, people, see-through
  left part). Compare with a screenshot of `main`'s `dist-overlay` build taken before Step 1.
- [ ] **Step 8:** Commit "Build the side panel as the only app" and push.

### Task 2: Record the devices

**Files:**
- Create: `scripts/private-names.ts`, `tests/privateNames.test.ts`, `tests/fixtures/device-registry.json`
- Modify: `src/ha/models.ts`, `src/ha/registry.ts`, `scripts/record-fixtures.ts`, `scripts/load-config.ts`,
  `scripts/build.ts`, `config.example.json`, `tests/loadConfig.test.ts`, `tests/fixtures/states.json`,
  `tests/fixtures/entity-registry.json`, `README.md`

**Interfaces:**
- Produces, in `src/ha/models.ts`:

```ts
export interface EntityAttributes {
  friendly_name?: string; entity_picture?: string; icon?: string; device_class?: string;
  supported_features?: number; supported_color_modes?: string[];
  brightness?: number | null; color_temp_kelvin?: number | null;
  min_color_temp_kelvin?: number; max_color_temp_kelvin?: number;
  current_position?: number; current_tilt_position?: number;
  open_tilt_position?: number; closed_tilt_positions?: number[];
  current_temperature?: number | null; temperature?: number | null;
  hvac_action?: string; min_temp?: number; max_temp?: number;
}
export interface EntityState { entity_id: string; state: string; attributes: EntityAttributes }
export interface EntityEntry {
  entity_id: string; area_id: string | null; device_id: string | null;
  hidden_by: string | null; disabled_by: string | null; entity_category: string | null;
}
export interface DeviceEntry { id: string; area_id: string | null }
```

- Produces: `BoardData` gains `devices: DeviceEntry[]`, read with `config/device_registry/list`.
- Produces: `replacePrivateNames(text: string, names: string[], form: "name" | "id"): string` and
  `loadPrivateNames(configPath?: string): string[]`. `loadConfig` returns only `hassUrl`, `token`,
  `pinnedAreas` and `people`, so `privateNames` never reaches the app bundle.

- [ ] **Step 1: Write the failing tests** in `tests/privateNames.test.ts`:

```ts
test("replaces a whole-word first name in a name", () =>
  expect(replacePrivateNames("Dana-Bedside-Lamp", ["Alex", "Dana"], "name")).toBe("Person 2-Bedside-Lamp"));
test("replaces a first name in an entity id", () =>
  expect(replacePrivateNames("light.dana_bedside_lamp", ["Alex", "Dana"], "id")).toBe("light.person_2_bedside_lamp"));
test("leaves a word that only contains the name", () =>
  expect(replacePrivateNames("Alexandra Lamp", ["Alex"], "name")).toBe("Alexandra Lamp"));
test("ignores letter case", () =>
  expect(replacePrivateNames("ALEX HEATING", ["Alex"], "name")).toBe("Person 1 HEATING"));
```

  In `tests/loadConfig.test.ts` add: `loadPrivateNames` returns `[]` when the file has no `privateNames`; it
  returns the list when present; it throws `config.local.json: "privateNames" must be a list of names. Actual:
  ...` for a non-list; `loadConfig` on a file with `privateNames` returns an object without that key.
- [ ] **Step 2:** Run `npx vitest run tests/privateNames.test.ts tests/loadConfig.test.ts`. Expected: FAIL, the
  functions do not exist.
- [ ] **Step 3:** Implement both functions. Word boundaries in ids are `.`, `_` and the ends of the text.
- [ ] **Step 4:** Run the two test files. Expected: PASS.
- [ ] **Step 5:** Extend the models and `readBoardData` as in Interfaces. Extend `scripts/record-fixtures.ts`:
  - record states of `scene`, `person`, `light`, `cover`, `climate`, `script` and `input_boolean`, with only the
    attributes in `EntityAttributes`;
  - record the entity list for those types (not `person`) with the six `EntityEntry` fields;
  - record `device-registry.json` with `id` and `area_id` of the devices that those entities name;
  - private names are the first word of each person's friendly name, in the order of the person entities, then
    `loadPrivateNames()`; apply `replacePrivateNames` to each friendly name ("name") and entity id ("id");
  - after saving, print each recorded friendly name on its own line.
- [ ] **Step 6:** Add `"privateNames": []` to `config.example.json`. Add the first name that appears in a
  thermostat's name to `privateNames` in `config.local.json`, with a script that does not print the file.
- [ ] **Step 7:** Run `npm run record-fixtures`. Read the printed names. Expected: no person's first name. Run
  `git diff --stat tests/fixtures` and search the fixtures for the token's first characters, `latitude`,
  `user_id`: no match.
- [ ] **Step 8:** Run `npm test` and `npm run typecheck`. Expected: PASS. The scene and people tests still pass
  against the larger fixtures.
- [ ] **Step 9:** Update the README's recorder paragraph. Commit "Record lights, blinds, heating, scripts and
  toggles for the tests" and push.

### Task 3: Scene icons

**Files:**
- Create: `scripts/icon-codepoints.ts`, `src/board/icons.ts`, `tests/iconCodepoints.test.ts`, `tests/icons.test.ts`
- Modify: `package.json`, `scripts/build.ts`, `src/config.ts`, `src/board/buildBoard.ts`,
  `tests/buildBoard.test.ts`, `src/ui/render.ts`, `src/main.ts`, `app/styles.css`, `README.md`

**Interfaces:**
- Consumes: `EntityAttributes.icon` from Task 2.
- Produces:

```ts
// scripts/icon-codepoints.ts
export interface IconMeta { name: string; codepoint: string }
export function iconCodepoints(meta: IconMeta[]): Record<string, string>;   // { sofa: "F04B9", ... }
// src/board/icons.ts
export const FALLBACK_ICON = { scene: "palette", light: "lightbulb", blindOpen: "blinds-horizontal",
  blindClosed: "blinds-horizontal-closed", thermostat: "thermostat", script: "script-text-play",
  toggle: "toggle-switch" };
export function iconGlyph(icon: string | undefined, fallbackName: string, codepoints: Record<string, string>): string;
// src/config.ts
export function readIconCodepoints(): Record<string, string>;   // parses the build's __ICON_CODEPOINTS_JSON__ once
// src/board/buildBoard.ts
export interface SceneTile { entityId: string; name: string; icon: string | undefined }
// src/ui/render.ts
export type GlyphOf = (icon: string | undefined, fallbackName: string) => string;
export function renderBoard(page: HTMLElement, rooms: Room[], glyphOf: GlyphOf): void;
```

- [ ] **Step 1:** `npm install --save-dev --save-exact @mdi/font@7.4.47 @mdi/svg@7.4.47`. Check that
  `package-lock.json` changed only for these two packages.
- [ ] **Step 2: Write the failing tests.** `tests/iconCodepoints.test.ts` reads the real
  `node_modules/@mdi/svg/meta.json`:

```ts
test("maps each icon name to its codepoint", () => expect(iconCodepoints(meta).sofa).toBe("F04B9"));
test("holds every icon of the set", () => expect(Object.keys(iconCodepoints(meta))).toHaveLength(7447));
test("holds each fallback icon", () =>
  Object.values(FALLBACK_ICON).forEach((name) => expect(iconCodepoints(meta)[name]).toBeDefined()));
```

  `tests/icons.test.ts`, with `const CODES = { sofa: "F04B9", palette: "F03D8" }`:

```ts
test("gives the glyph of an mdi icon", () => expect(iconGlyph("mdi:sofa", "palette", CODES)).toBe("\u{F04B9}"));
test("treats the hass prefix as mdi", () => expect(iconGlyph("hass:sofa", "palette", CODES)).toBe("\u{F04B9}"));
test("falls back for a missing icon", () => expect(iconGlyph(undefined, "palette", CODES)).toBe("\u{F03D8}"));
test("falls back for another icon set", () => expect(iconGlyph("phu:sofa", "palette", CODES)).toBe("\u{F03D8}"));
test("falls back for an unknown name", () => expect(iconGlyph("mdi:no-such", "palette", CODES)).toBe("\u{F03D8}"));
```

  In `tests/buildBoard.test.ts` add: a scene tile carries the scene's `icon` attribute; a scene without one
  has `icon` undefined.
- [ ] **Step 3:** Run the three test files. Expected: FAIL, functions and field missing. If a fallback name is
  not in the set, pick the nearest existing name and record a ruling.
- [ ] **Step 4:** Implement `iconCodepoints`, `iconGlyph` (`String.fromCodePoint`) and the `icon` field.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** In `scripts/build.ts`: copy `@mdi/font/fonts/materialdesignicons-webfont.woff2` to
  `assets/fonts/materialdesignicons.woff2` and `@mdi/font/LICENSE` to `assets/fonts/materialdesignicons-LICENSE.txt`;
  read `@mdi/svg/meta.json` into `IconMeta[]`; add the define
  `__ICON_CODEPOINTS_JSON__: JSON.stringify(JSON.stringify(iconCodepoints(meta)))`.
- [ ] **Step 7:** Draw the icon. `tileButton` puts `<span class="icon">` with the glyph before the name. In
  `app/styles.css` add the `@font-face` for "Material Design Icons" and Look A for a scene tile: height 92px,
  icon 34px in the room colour and 14px before the name, name 23px. On the highlighted tile the icon is black.
- [ ] **Step 8:** Run `npm run lint` and `npm run package`. Expected: exit 0. Page check in Edge: every one of
  the 26 tiles shows a glyph (no empty box), and a screenshot matches the left half of `looks-scenes.png`.
- [ ] **Step 9:** Update the README (icons, the two packages, the Apache-2.0 licence file). Commit "Show each
  scene's Home Assistant icon" and push.

### Task 4: First checks on the TV (needs Gary and the TV)

**Files:** none in the repository. Scratchpad scripts only. Results go to the ledger as rulings.

**Interfaces:**
- Produces: ruling `CONTROL_OPENS_WITH = "hold" | "right"`, read by Tasks 8, 9 and 10. Ruling on whether the icon
  name list loads before or after the first draw.

- [ ] **Step 1:** Ask Gary for a time when the TV is on with a programme playing, and for his go-ahead to open
  and close the panel about ten times and to install the Task 3 build.
- [ ] **Step 2: Opening time.** With the build that is on the TV now: close the panel
  (`luna://com.webos.applicationManager/closeByAppId`), launch it, read
  `performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart` and the
  `first-contentful-paint` entry through the inspector (`http://192.168.1.237:9998/json`). Five runs. Install
  the Task 3 package and repeat. Pass: each middle value grows by 150 ms or less. If it fails: move the name
  list to its own script file that loads after the first draw, draw icons when it arrives, measure again.
- [ ] **Step 3: Held OK.** Launch the panel. Through the inspector add a capture-phase listener for `keydown`
  and `keyup` that records `keyCode`, `repeat` and the time, and calls `preventDefault` for key code 13. Ask
  Gary to hold OK for two seconds, then press Down. Read the record. Pass ("hold"): the first key-down and the
  key-up of code 13 are 1,500 ms or more apart. Otherwise "right".
- [ ] **Step 4: Icons.** Gary looks at the Scenes tab on the TV and says whether the icons look right.
- [ ] **Step 5:** Write the results and both rulings to the ledger.

### Task 5: Device rooms and rows

**Files:**
- Create: `src/board/rooms.ts`, `src/board/names.ts`, `src/board/devices.ts`, `tests/rooms.test.ts`,
  `tests/names.test.ts`, `tests/devices.test.ts`
- Modify: `src/board/buildBoard.ts`

**Interfaces:**
- Consumes: `BoardData`, `DeviceEntry`, `EntityEntry` from Task 2.
- Produces:

```ts
// src/board/rooms.ts
export const OTHER_ROOM = "Other";
export function orderRoomNames(names: string[], pinnedAreas: string[]): string[];
/** The colour number of each room: its place in the ordered list of every room on either tab. */
export function roomAccents(sceneRooms: string[], deviceRooms: string[], pinnedAreas: string[]): Map<string, number>;
// src/board/names.ts
export function displayName(friendlyName: string, roomName: string): string;   // hyphens, leading room name
export function withoutCapitals(name: string): string;                          // "DINING ROOM" -> "Dining Room"
// src/board/devices.ts
export type DeviceKind = "light" | "blind" | "thermostat" | "script" | "toggle";
export interface DeviceRow { entityId: string; kind: DeviceKind; name: string }
export interface DeviceRoom { name: string; rows: DeviceRow[] }
export function deviceKind(entityId: string): DeviceKind | null;   // light, cover, climate, script, input_boolean
export function buildDeviceRooms(data: BoardData, pinnedAreas: string[]): DeviceRoom[];
```

- [ ] **Step 1: Write the failing tests.** Fixture names are the recorded ones; where a recorded name holds
  "Person N", use it as recorded.
  - `rooms.test.ts`: `orderRoomNames(["Office", "Other", "Kitchen", "Bedroom", "Living Room"], ["Living Room",
    "Kitchen"])` is `["Living Room", "Kitchen", "Bedroom", "Office", "Other"]`. `roomAccents(["Living Room",
    "Office"], ["Kitchen", "Office"], ["Living Room", "Kitchen"])` maps Living Room to 0, Kitchen to 1, Office
    to 2.
  - `names.test.ts`: `displayName("Turret-Lamp", "Living Room")` is "Turret Lamp"; `displayName("Living Room
    West Window Blind", "Living Room")` is "West Window Blind"; `withoutCapitals("DINING ROOM")` is "Dining
    Room"; `withoutCapitals("Blinds TV Friendly")` is unchanged.
  - `devices.test.ts`, on the fixtures with pinned `["Living Room", "Kitchen"]`:
    - room names are `["Living Room", "Kitchen", "Bedroom", "Hall", "Office"]`;
    - the Living Room's row names are, in order: "Corner Lamp", "Sideboard Lamp", "Turret Lamp", "Window HiFi
      Lamp", "North Window Blind", "NW Window Blind", "West Window Blind", "Dining Room", "Lounge", "Blinds
      Closed", "Blinds Nap Mode", "Blinds Open";
    - the whole list holds 13 lights, 6 blinds, 5 thermostats, 5 scripts and 2 toggles;
    - a script with no room is left out; a light with no room (entry and device area both null) goes to "Other";
    - a light takes its room from its device when its own `area_id` is null;
    - an entity with `hidden_by`, `disabled_by` or `entity_category` set is left out;
    - a switch, a media player and a scene give no row.
- [ ] **Step 2:** Run the three files. Expected: FAIL, modules missing.
- [ ] **Step 3:** Implement. Kind order inside a room: light, blind, thermostat, script, toggle; then by name.
  A thermostat's name passes through `withoutCapitals` before `displayName`. Change `buildBoard` to use
  `orderRoomNames`, `OTHER_ROOM` and `displayName`; its behaviour does not change.
- [ ] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit "Build the device rows by room" and push.

### Task 6: What a row and a control show

**Files:**
- Create: `src/board/deviceLook.ts`, `tests/deviceLook.test.ts`

**Interfaces:**
- Consumes: `EntityState`, `deviceKind`, `FALLBACK_ICON`.
- Produces:

```ts
export type Tint = "warm" | "cool" | "sky" | "heat" | "none";
/** A value that the user asked for and Home Assistant has not reported yet. `level` is brightness in percent,
 *  tilt, position or target temperature, by kind. `warmth` is kelvin. */
export interface PendingValues { level?: number; warmth?: number }
export interface DeviceLook {
  stateText: string; isOn: boolean; level: number; tint: Tint; isAvailable: boolean;
  icon: string | undefined; fallbackIcon: string;
}
export function deviceLook(state: EntityState, pending: PendingValues): DeviceLook;
export function isTiltOnly(state: EntityState): boolean;   // supported_features has no open, close or position bit
export function tiltOpenness(tilt: number, openTilt: number, closedTilts: number[]): number;
export interface ControlView {
  valueText: string;
  bar: { percent: number; markPercent: number | null };
  warmthPercent: number | null;
}
export function controlView(state: EntityState, pending: PendingValues): ControlView | null;
```

- [ ] **Step 1: Write the failing tests.** `at(entityId, state, attributes)` builds an `EntityState`.

| Input | Expected |
|---|---|
| light `off` | stateText "Off", isOn false, fallbackIcon "lightbulb" |
| light `on`, brightness 158, kelvin 2700, range 2202 to 4000 | "62%", isOn, level 62, tint "warm" |
| same light, kelvin 3800 | tint "cool" |
| light `on`, no brightness | "On", level 100 |
| light `on` brightness 158, pending level 80 | "80%", level 80 |
| tilt blind `open`, tilt 47, open 50, closed [0, 100] | "Open 94%", level 94, tint "sky", fallbackIcon "blinds-horizontal" |
| tilt blind `closed`, tilt 84 | "Closed", isOn false, fallbackIcon "blinds-horizontal-closed" |
| tilt blind `opening` | "Opening", isOn true |
| position blind `closing` | "Closing", isOn true |
| tilt blind `open`, tilt 40, no `open_tilt_position` | "Open 40%" |
| position blind `open`, position 60 | "Open 60%", level 60 |
| thermostat `heat`, room 22.3, target 22.5, action `heating` | "22.3° to 22.5°", isOn true, tint "heat" |
| thermostat `auto`, room 16.1, target 7, action `idle` | "16.1°", isOn false |
| thermostat `off`, room 16.1 | "Off 16.1°", isOn false |
| script `off` | "Run", isOn false |
| toggle `on` | "On", isOn true, level 100, tint "warm" |
| any kind, `unavailable` | "Unavailable", isAvailable false, isOn false |
| any state with `icon: "mdi:stove"` | icon "mdi:stove" |

  `tiltOpenness(50, 50, [0, 100])` is 100; `(0, 50, [0, 100])` is 0; `(100, 50, [0, 100])` is 0; `(75, 50, [0,
  100])` is 50; `(40, 100, [0])` is 40.
  `controlView`: light on at 62% with kelvin 2651 in 2202 to 4000 gives valueText "62%", bar percent 62, mark
  null, warmthPercent 25. A brightness-only light gives warmthPercent null. A tilt blind at 47 gives bar
  percent 47, mark 50, valueText "Open 94%". A thermostat with target 22.5 in 5 to 32 gives valueText "22.5°",
  bar percent 65. A script gives null. Pending values replace reported ones.
- [ ] **Step 2:** Run `npx vitest run tests/deviceLook.test.ts`. Expected: FAIL, module missing.
- [ ] **Step 3:** Implement. Brightness percent is `Math.max(1, Math.round(brightness / 255 * 100))`. A light is
  "cool" when its kelvin is above the middle of its own range. One small function for each kind.
- [ ] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit "Work out what each device row shows" and push.

### Task 7: What a press does

**Files:**
- Create: `src/board/deviceActions.ts`, `src/ui/pending.ts`, `tests/deviceActions.test.ts`, `tests/pending.test.ts`
- Modify: `src/ha/connection.ts`, `src/main.ts`

**Interfaces:**
- Consumes: `PendingValues`, `isTiltOnly` from Task 6.
- Produces:

```ts
// src/board/deviceActions.ts
export interface ServiceCall { domain: string; service: string; data: Record<string, unknown> }
export type OkResult =
  | { kind: "call"; call: ServiceCall } | { kind: "openControl" } | { kind: "note"; text: string } | { kind: "none" };
export type AdjustKey = "left" | "right" | "up" | "down";
export const HEATING_OFF_NOTE = "Heating is off. Switch it on in Home Assistant.";
export function sceneCall(entityId: string): ServiceCall;
export function okAction(state: EntityState): OkResult;
export function adjustAction(
  state: EntityState, key: AdjustKey, pending: PendingValues,
): { call: ServiceCall; pending: PendingValues } | null;
// src/ui/pending.ts
export interface Pending {
  read(entityId: string): PendingValues;
  write(entityId: string, values: PendingValues): void;   // keeps them until 2 seconds after the last write
  clear(entityId: string): void;
}
export function createPending(holdMilliseconds: number, onExpire: (entityId: string) => void): Pending;
// src/ha/connection.ts
export function callAction(connection: Connection, call: ServiceCall): Promise<void>;   // replaces activateScene
```

- [ ] **Step 1: Write the failing tests.** Every call's `data` holds `entity_id`.

| `okAction` input | Expected |
|---|---|
| light | call `light.toggle` |
| tilt blind `open` or `closed` | call `cover.toggle_cover_tilt` |
| tilt blind `opening` or `closing` | call `cover.stop_cover_tilt` |
| position blind `closed` | call `cover.toggle` |
| position blind `closing` | call `cover.stop_cover` |
| thermostat `heat` | openControl |
| thermostat `off` | note `HEATING_OFF_NOTE` |
| script | call `script.turn_on` |
| toggle | call `input_boolean.toggle` |
| any kind, `unavailable` | none |

| `adjustAction` input | Expected |
|---|---|
| light on at 40% (brightness 102), right | `light.turn_on` `brightness_pct: 50`, pending level 50 |
| same light, right, pending level 50 | `brightness_pct: 60`, pending level 60 |
| light at 100%, right | `brightness_pct: 100` |
| light at 10%, left | `brightness_pct: 10` |
| light `off`, right | `brightness_pct: 10` |
| light `off`, left | null |
| light on, no brightness attribute, right | null |
| light, range 2202 to 4000, kelvin 2202, up | `color_temp_kelvin: 2427`, pending warmth 2427 |
| same light, kelvin 4000, up | `color_temp_kelvin: 4000` |
| same light, kelvin 2202, down | `color_temp_kelvin: 2202` |
| brightness-only light, up | null |
| tilt blind at 47, right | `cover.set_cover_tilt_position` `tilt_position: 57`, pending level 57 |
| tilt blind at 95, right | `tilt_position: 100` |
| position blind at 0, right | `cover.set_cover_position` `position: 10` |
| thermostat target 22.5, limits 5 to 32, right | `climate.set_temperature` `temperature: 23` |
| thermostat target 32, right | `temperature: 32` |
| thermostat no target, room 16.1, right | `temperature: 16.5` |
| thermostat `off`, right | null |
| blind, thermostat, script or toggle, up | null |
| script or toggle, right | null |
| any kind, `unavailable`, any key | null |

  `pending.test.ts`, with fake timers and `createPending(2000, onExpire)`: `read` of an unknown id is `{}`;
  `write` then `read` returns the values; a second `write` merges (`{ level: 50 }` then `{ warmth: 3000 }` reads
  both); after 2,000 ms `read` is `{}` and `onExpire` was called once with the id; a `write` at 1,500 ms keeps
  the values until 3,500 ms; `clear` empties at once and stops the timer.
- [ ] **Step 2:** Run the two test files. Expected: FAIL, modules missing.
- [ ] **Step 3:** Implement. Brightness: round the base to the nearest 10, add or subtract 10, keep within 10 to
  100. Warmth: step `(max - min) / 8`, rounded to a whole kelvin, kept within the range; up is cooler. Thermostat:
  0.5 steps within `min_temp` to `max_temp`. Replace `activateScene` with `callAction(connection,
  sceneCall(entityId))` in `src/main.ts`.
- [ ] **Step 4:** Run `npm test`, `npm run typecheck`, `npm run lint`. Expected: PASS, exit 0.
- [ ] **Step 5:** Commit "Turn a press on a device into a Home Assistant action" and push.

### Task 8: Remote rules

**Files:**
- Create: `src/ui/panelKeys.ts`, `tests/panelKeys.test.ts`
- Create, only when Task 4 ruled "hold": `src/ui/holdKey.ts`, `tests/holdKey.test.ts`

**Interfaces:**
- Consumes: `Direction` from `src/ui/focus.ts`, `AdjustKey` from Task 7, the Task 4 ruling.
- Produces:

```ts
// src/ui/panelKeys.ts
export type Tab = "scenes" | "devices";
export type Zone = "tabs" | "list" | "control";
export type PanelKey = "left" | "right" | "up" | "down" | "ok" | "hold" | "back";
/** True where no tile or row lies in that direction from the highlight. */
export interface Edges { top: boolean; right: boolean }
export type PanelMove =
  | { kind: "move"; direction: Direction } | { kind: "openTab"; tab: Tab } | { kind: "toTabRow" }
  | { kind: "toList" } | { kind: "press" } | { kind: "openControl" } | { kind: "adjust"; key: AdjustKey }
  | { kind: "closeControl" } | { kind: "closePanel" } | { kind: "none" };
export function panelMove(tab: Tab, zone: Zone, key: PanelKey, edges: Edges): PanelMove;
// src/ui/holdKey.ts
export function watchOk(page: EventTarget, holdMilliseconds: number, onPress: () => void, onHold: () => void): void;
```

- [ ] **Step 1: Write the failing tests** for `panelMove`. `E` is `{ top: false, right: false }`.

| tab, zone, key, edges | Expected |
|---|---|
| any, control, back | closeControl |
| any, list or tabs, back | closePanel |
| devices, control, left / right / up / down | adjust with that key |
| devices, control, ok | press |
| scenes, list, up, top true | toTabRow |
| scenes, list, up, E | move up |
| scenes, list, down | move down |
| scenes, list, right, right true | openTab devices |
| scenes, list, right, E | move right |
| scenes, list, left | move left |
| devices, list, left | openTab scenes |
| devices, list, right | none when the ruling is "hold"; openControl when it is "right" |
| either, list, ok | press |
| devices, list, hold | openControl |
| scenes, list, hold | press |
| scenes, tabs, right | openTab devices |
| devices, tabs, left | openTab scenes |
| scenes, tabs, left | none |
| either, tabs, down or ok | toList |
| either, tabs, up | none |

  `holdKey.test.ts` (fake timers, `watchOk(page, 500, onPress, onHold)`, events made as in
  `tests/backKey.test.ts` with a `preventDefault` spy): key-down then key-up at 200 ms calls `onPress` once and
  not `onHold`; key-down held 500 ms calls `onHold` once, and the later key-up calls nothing; repeated
  key-downs during a hold start no second timer; key-down of code 13 has `preventDefault` called; another key
  code calls nothing.
- [ ] **Step 2:** Run the test files. Expected: FAIL, modules missing.
- [ ] **Step 3:** Implement. `panelMove` is a lookup by zone with one small function for each zone.
- [ ] **Step 4:** Run `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit "Add the remote rules for tabs, rows and the control" and push.

### Task 9: The Devices tab on the page

**Files:**
- Create: `src/ui/renderDevices.ts`, `src/ui/tabs.ts`, `src/ui/panel.ts`
- Modify: `app/index.html`, `app/styles.css`, `src/ui/render.ts`, `src/ui/remote.ts`, `src/main.ts`,
  `src/board/sceneChanges.ts`, `tests/sceneChanges.test.ts`

**Interfaces:**
- Consumes: everything from Tasks 3 and 5 to 8.
- Produces, on the page:

```html
<nav id="tabs" class="tabs">
  <span class="tabs-marker"></span>
  <button class="tab" type="button" data-tab="scenes">Scenes</button>
  <button class="tab" type="button" data-tab="devices">Devices</button>
</nav>
<main id="pages" class="pages" data-tab="scenes">
  <section id="scenes-page" class="page"></section>
  <section id="devices-page" class="page"></section>
</main>
```

  A device row is `<button class="device" data-entity-id="...">` holding `.level`, `.icon`, `.device-name`,
  `.device-state` and `.tile-note`. Classes `is-on`, `is-unavailable` and `tint-warm`, `tint-cool`, `tint-sky`,
  `tint-heat` come from `DeviceLook`. Each room section carries `accent-N` from `roomAccents`.
- Produces: `entityListChanged(states, changed, domains: string[]): boolean` replaces `sceneListChanged`.
- Produces: `renderBoard(page, rooms, glyphOf, accents)` (one more parameter than in Task 3),
  `renderDeviceRooms(page, rooms, accents)`, `updateDeviceRow(row, look, glyph)`, `showTab(tab)`,
  and `src/ui/panel.ts`, which listens for keys, asks `panelMove`, and carries out the move.

- [ ] **Step 1: Write the failing tests** in `tests/sceneChanges.test.ts`: `entityListChanged` with domains
  `["scene", "light"]` is true for a new light and a removed scene, false for a light that only changes
  brightness, false for a new sensor. Run. Expected: FAIL. Implement and rename. Run. Expected: PASS.
- [ ] **Step 2:** Page structure and scrolling. Each `.page` is as wide as the panel and scrolls by itself, so
  each tab keeps its place. `#pages` shows one page; `data-tab` moves the pair with `transform`. The clip box
  reaches the panel's outer edges, so a tile's glow is not cut. The header and the tab row stay fixed above.
- [ ] **Step 3:** Rows and Look B in `app/styles.css`: row 84px high, 12px apart, icon 34px in a 56px disc, name
  and state 26px, state right-aligned. `.level` is a full-width layer scaled with `transform: scaleX(level /
  100)` from the left edge. Tints: warm 255,182,92; cool 196,220,255; sky 124,200,245; heat 255,157,138. The
  highlight is a 3px ring in the room colour with a glow, and the row grows to 1.03.
- [ ] **Step 4:** `src/main.ts` builds both room lists from one `readBoardData`, draws both pages, and on each
  state change updates the rows whose entity changed with `deviceLook(state, pending.read(id))`. It reads the
  lists again when `entityListChanged` is true for `scene`, `light`, `cover`, `climate`, `script` or
  `input_boolean`. After a redraw the highlight returns to the same entity when it still exists, otherwise to
  the first tile or row of the open tab.
- [ ] **Step 5:** `src/ui/panel.ts`: zone and tab state, `Edges` from `nextFocus`, each tab's last highlight,
  and the moves `move`, `openTab`, `toTabRow`, `toList`, `press`, `closePanel`. A press runs `okAction`; a
  `call` goes to `callAction` and shows the tick for a script or the failure note on rejection; a `note` shows
  in the row for 1.8 seconds. With the "hold" ruling, OK goes through `watchOk(document, 500, ...)`; a pointer
  click acts as a press, and moving the pointer over a tile or row highlights it. Presses do nothing while the connection is down.
- [ ] **Step 6:** Run `npm test`, `npm run typecheck`, `npm run lint`. Expected: PASS, exit 0.
- [ ] **Step 7: Page check in Edge** against the real Home Assistant. An init script wraps `WebSocket`: it
  records each `call_service` message in `window.__calls` and answers it with a success result, without
  sending it. Check and screenshot:
  - Scenes tab: 26 tiles; Right from the right column shows the Devices tab; Left returns, and the highlight is
    where it was.
  - Devices tab: rooms `Living Room, Kitchen, Bedroom, Hall, Office`; 31 rows; the screenshot matches the right
    half of `looks-devices.png` in layout.
  - Up from the first row highlights the tab row; left and right change tab; Down returns to the list.
  - OK on a light records one `light.toggle` call with its entity id. OK on a script records `script.turn_on`
    and shows the tick.
  - Push a changed state for a light through the wrapped socket: its row shows the new text and fill, and the
    highlight does not move.
  - Push a state list without one device: the page is drawn again and the highlight is on an existing row
    (Review Focus 5).
  - Drop the socket: the banner shows and OK records no call.
- [ ] **Step 8:** Commit "Add the Devices tab" and push.

### Task 10: The control

**Files:**
- Create: `src/ui/control.ts`
- Modify: `src/ui/panel.ts`, `app/index.html`, `app/styles.css`

**Interfaces:**
- Consumes: `controlView`, `adjustAction`, `createPending`, `panelMove`'s `openControl`, `adjust`,
  `closeControl`.
- Produces: `openControl(row: HTMLElement, name: string, view: ControlView, glyph: string): void`,
  `updateControl(view: ControlView): void`, `closeControl(): void`. One element, `<div id="control"
  class="control" hidden>`, inside `#devices-page`.

- [ ] **Step 1:** Draw the control as in `looks-control.png`, right half: name with icon, value in Fraunces
  54px, the bar with `chevron-left` and `chevron-right`, and for a light with warmth the labels "Warmer" and
  "Cooler" over a second bar with `chevron-down` and `chevron-up`. A tilt blind's bar has a mark at
  `markPercent` labelled "Open", and "Closed" at both ends. The control sits over the rows beneath its row;
  they do not move. If it would pass the bottom of the page, scroll the page first.
- [ ] **Step 2:** Wire it in `src/ui/panel.ts`. `openControl` sets the zone to "control" when `controlView` is
  not null. `adjust` runs `adjustAction(state, key, pending.read(id))`; a result writes the pending values,
  updates the control and the row at once, and sends the call. A rejected call clears the pending values and
  shows the failure note on the row. When pending values expire, the row and control show the reported state.
  A press in the control runs `okAction`; when its result is `openControl` (a thermostat), the control closes.
  The control closes on Back, when its device becomes unavailable, when the connection drops, and when the
  lists are drawn again.
- [ ] **Step 3:** Run `npm test`, `npm run typecheck`, `npm run lint`. Expected: PASS, exit 0.
- [ ] **Step 4: Page check in Edge** with the wrapped socket from Task 9:
  - hold OK (or Right, by the ruling) on a light opens the control; Right twice records `brightness_pct` values
    10 apart, and the value text follows at once;
  - Up records a `color_temp_kelvin` call; on a brightness-only light the second bar is absent and Up records
    nothing;
  - on a tilt blind the bar shows the "Open" mark at the middle; Right records `set_cover_tilt_position`;
  - OK on a thermostat opens the control; Right records `set_temperature` 0.5 higher; OK closes the control;
  - Back closes the control and the panel stays; Back again calls `window.close`;
  - push `unavailable` for the open device: the control closes (Review Focus 4);
  - a screenshot matches the right half of `looks-control.png`, except that rows beneath are covered.
- [ ] **Step 5:** Commit "Add the control for brightness, warmth, tilt and temperature" and push.

### Task 11: Movement

**Files:**
- Modify: `app/styles.css`, `src/ui/render.ts`, `src/ui/tabs.ts`, `src/ui/control.ts`

- [ ] **Step 1:** Add the five movements from the spec, each with `transform` and `opacity` only, each behind
  its own class so that one can be switched off: tab marker and page slide (0.24s), scene band (one pass, then
  the tick), level glide (0.2s), control growing from its row (0.2s), icon glow on switch-on (one pulse).
- [ ] **Step 2:** Run `npm run lint`. Expected: exit 0. In Edge, screenshot the middle of the tab slide and
  of the control opening, and check that nothing lies outside the panel.
- [ ] **Step 3:** Commit "Add movement to tabs, tiles, levels and the control" and push.

### Task 12: README, version, and the TV review (needs Gary and the TV)

**Files:**
- Modify: `README.md`, `app/appinfo.json`, `package.json`, `package-lock.json`

- [ ] **Step 1:** Set the version to `0.2.0` in `app/appinfo.json` and `package.json` (`npm version 0.2.0
  --no-git-tag-version`). Rewrite the README for the two tabs, the device types, the remote table, the icon
  font and the known limits. Review it with `stop-slop`.
- [ ] **Step 2:** Run every command in the README. List any command not run.
- [ ] **Step 3:** With Gary's go-ahead, install `out\cloud.gate5.scenes.overlay_0.2.0_all.ipk` on the TV.
- [ ] **Step 4: Gary's review on the TV.** He checks, and names what fails: icons; tab change both ways; a lamp
  switches and dims; warmth changes; a blind tilts, and whether the row shows "Opening" or "Closing"; a
  thermostat target changes in "heat" and in "auto"; a script runs; Back closes the control, then the panel;
  each of the five movements is smooth.
- [ ] **Step 5:** Replace each movement that Gary reports as stuttering with an instant change. Fix what else
  fails, test first where it is logic. Install again and have Gary confirm.
- [ ] **Step 6:** Commit and push. Then the final whole-branch review and
  `superpowers:finishing-a-development-branch`.

## Order and waits

Tasks 1 to 3 need nothing from Gary. Task 4 needs Gary at the TV. Tasks 5, 6 and 7 do not depend on Task 4 and
can be done while waiting for it. Tasks 8 to 10 need Task 4's ruling. Task 12 needs Gary at the TV again.

The spec puts the movement check before the look is built. This plan moves it to Task 12, because a movement
can only be judged on the finished panel. Each movement sits behind its own class, so removing one is a
one-line change.
