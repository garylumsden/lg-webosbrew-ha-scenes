# Design: side panel with scene icons and a Devices tab

Date: 2026-12-31. Status: approved by Gary on 2026-12-31.

## Intent

Gary opens the side panel over a programme by holding 1 on the remote. Today it lists scenes as text tiles. He
wants two things:

1. A panel that looks and moves better, and shows each scene's Home Assistant icon.
2. A second view for single devices, so that he can switch or adjust one lamp, blind or thermostat without a
   scene.

The reason is the same as for the first version: control the home from the sofa without stopping the programme.

## Decisions

Gary's decisions on 2026-12-31:

| Subject | Decision |
|---|---|
| Apps | Side panel only. The full-screen app is deleted from the code and the README. It is already off the TV. |
| Layout | Two tabs: Scenes and Devices. Scenes opens first. |
| Look | Look A for scenes (compact two-column tiles with an icon). Look B for devices (full-width rows). |
| Lights | OK switches the light. Holding OK opens a control for brightness and warmth. No colour picker. |
| Other device types | Heating, scripts that have a room, helper toggles that have a room. |
| Token | The admin token stays. |

Calls I made. Gary can change any of them:

- **Icon set.** The app carries the Material Design Icons font, version 7.4.47. Home Assistant 2026.12.4 uses
  the same set and version. An icon that Gary changes in Home Assistant shows the next time the panel opens.
- **Icon fallback.** An icon from another set (a prefix other than `mdi:` or `hass:`), or a name that the font
  does not hold, shows the default icon for its type.
- **Thermostat names.** A name that is all capitals, such as "DINING ROOM", shows as "Dining Room".
- **Switches.** Left out. The only real one, a smart plug, is offline. The others are settings of a gadget.
- **Quick tab change.** Right from the right-hand scene column opens Devices. Left on a device row opens
  Scenes. The tab row at the top does the same job with left and right.
- **Fallback for holding OK.** If the TV does not report a held OK button, Right on a device row opens the
  control. This is tested on the TV before any control is built.
- **App id and name.** The app keeps the id `cloud.gate5.scenes.overlay`, so button 1 keeps working. Its name
  in the TV's app list stays "Scenes overlay".
- **Step sizes.** Brightness moves by 10 points. Blind tilt and position move by 10 points. A thermostat
  target moves by 0.5 degrees. Warmth moves in 8 equal steps across the light's own range.
- **Tilt blinds.** The five tilt blinds report a tilt from 0 to 100, where 50 is fully open and both 0 and 100
  are closed. The panel shows how open a blind is: tilt 47 shows as "Open 94%". The control shows the whole
  tilt range with the open point in the middle.
- **The control covers rows.** The control is drawn over the rows under its own row. Those rows do not move.
  The approved picture shows them pushed down. Moving rows is slow on the TV's engine.
- **Thermostat that is off.** The row shows "Off" and the room temperature. OK shows the note "Heating is off.
  Switch it on in Home Assistant." The panel does not change thermostat modes.
- **First names in fixtures.** The recorder replaces the first name of each Home Assistant person, and each
  name in an optional `privateNames` list in `config.local.json`, with "Person 1", "Person 2" and so on. It
  does this in recorded names and entity ids. It then prints every recorded name, to be read before a commit.

## What Gary sees

Screenshots of the approved looks are in the session of 2026-12-31 (`looks-scenes.png`, `looks-devices.png`,
`looks-control.png`). In text:

```
  20:47                       (G) Home  (D) Away
  [  Scenes  ][  Devices  ]            <- the white marker slides to the open tab

  Living Room                           Living Room
  [# Blinds Closed] [# Blinds Nap ]     [ (i) Turret Lamp                     Off ]
  [# Blinds Open  ] [# Blinds TV  ]     [ (i) Sideboard Lamp ####             35% ]
  [# Lights Off   ] [# Lights Std ]     [ (i) Corner Lamp    ##########       62% ]
  [# Movie Mode   ]                     [ (i) West Window Blind            Closed ]
                                        [ (i) Dining Room         22.3° to 22.5° ]
  Kitchen                               [ (i) Blinds Nap Mode                 Run ]
  ...                                   ...
        Scenes tab                              Devices tab
```

The control for a light, opened from its row:

```
  +------------------------------------------------+
  |  (i) Corner Lamp                          62%  |
  |   <  ##############################------   >  |    left and right: brightness
  |   Warmer                               Cooler  |
  |   v  -----------O----------------------     ^  |    up and down: warmth
  +------------------------------------------------+
```

### Scenes tab

- Same rooms, order and names as today. Each tile gains its Home Assistant icon to the left of the name.
- The highlight, the tick after a press and the "Could not set. Try again." note stay as they are.

### Devices tab

- Rooms in the same order as the Scenes tab. A room with no device is not shown. A light, blind or thermostat with
  no room goes under "Other".
- Inside a room the order is: lights, blinds, heating, scripts, helper toggles. Each group is ordered by name.
- Names follow the scene rule: hyphens show as spaces, and a leading room name is dropped.
- A row shows the icon, the name and the state. A row that is "on" fills from the left:
  - a light fills as far as its brightness, in amber for a warm light and pale blue for a cool one;
  - an open blind fills as far as it is open, in sky blue;
  - a thermostat that is calling for heat fills fully, in coral;
  - a helper toggle that is on fills fully, in amber.
- The highlight on a row is a ring in the room colour, so the fill stays readable.
- Rows follow Home Assistant live. A lamp that someone switches at the wall changes on the panel.
- A device that Home Assistant reports as unavailable is dimmed, shows "Unavailable", and ignores presses.
- Hidden and disabled entities, and configuration or diagnostic entities, are not shown.

### What each device type does

| Type | State text | OK | The control (hold OK) |
|---|---|---|---|
| Light | "Off" or brightness, "62%" | Switch on or off | Left, right: brightness. Up, down: warmth, if the light has it. |
| Blind, tilt only (5 of 6) | "Closed" or how open it is, "Open 94%" | Open or close | Left, right: tilt, across the whole range. Open is in the middle. |
| Blind with position (1) | "Closed" or "Open 60%" | Open or close | Left, right: position. |
| Thermostat | "22.3°", plus "to 22.5°" while the target is above the room | Opens the control | Left, right: target temperature, within the thermostat's own limits. |
| Script | "Run" | Runs it, then shows the tick | None |
| Helper toggle | "On" or "Off" | Switch on or off | None |

- A blind that Home Assistant reports as opening or closing shows "Opening" or "Closing", and OK stops it.
  A blind that only tilts shows "Moving" instead. Gary's TV review on 2026-12-31 found that Home Assistant
  reports such a blind as opening and closing in turn while it tilts one way.
  The app does not guess movement. If the blinds never report it, OK only opens and closes.
- How open a tilt blind is: 100 at the open tilt, falling in a straight line to 0 at either closed tilt.
- In the control, OK does what OK does on the row. On a thermostat, OK closes the control. Back closes the control. A second Back closes the panel.
- A change shows on the panel at once. The panel then follows what Home Assistant reports. If Home Assistant
  refuses, the row shows "Could not set. Try again." and returns to the reported state.
- Two quick presses add up. Right, right on a light at 40% asks for 60%, not 50% twice.
- Brightness stops at 10% and 100%. A light that is off switches on at the brightness that the first press asks
  for.

### Remote

| Where | Button | Result |
|---|---|---|
| Any tile or row | Up, down | Move the highlight. The list scrolls to keep it in view. |
| Scenes | Left, right | Move between the two columns. Right from the right column opens Devices. |
| Devices | Left | Opens Scenes. |
| Top row of a tab | Up | Moves to the tab row. |
| Tab row | Left, right | Change tab. Down returns to the list. |
| Any | Back | Closes the control if one is open. Otherwise closes the panel. |

- Each tab keeps its own highlight and scroll position while the panel is open.
- The panel still closes after 45 seconds with no key press or pointer move.
- The pointer still works: moving over a tile or row highlights it, and a click acts as OK.

### Movement

Each movement answers something Gary did. Nothing moves by itself.

- Tab change: the white marker slides to the other tab, and the lists slide sideways, in about a quarter of a
  second.
- Scene press: a band of light crosses the tile once, then the tick shows.
- Level change: the fill of a row and the bar in the control glide to the new value.
- Control: it grows out of its row, over the rows beneath, and shrinks back into it. If the row is near the
  bottom of the screen, the list scrolls first so that the control fits.
- Switch on: the icon of the row brightens with a short glow.
- Movements use only position and opacity changes, because the TV's engine is slow at anything else.

## Constraints

- The TV's engine is Chromium 68. The CSS and JavaScript limits in `app/styles.css` and the bundle check stay.
- The panel must open as fast as today. The icon font and its name list must not add a visible delay. This is
  measured on the TV before the look is built (see "Checks on the TV first").
- Fixtures hold no token, position or person's name. Some device names hold a first name, so the recorder
  must replace those (see the call on first names).
- The panel keeps its place and size: the right 760 pixels of the screen, over the programme.

## Approaches

### Drawing Home Assistant's icons

| Approach | Trade-off | Verdict |
|---|---|---|
| Icon font (`@mdi/font`, 403 KB) plus a name list built from `@mdi/svg/meta.json` | Every icon works with no rebuild. The name list (7,447 names) lets the app fall back when a name is unknown, and lets a unit test cover the lookup. | Chosen |
| Icon font with its own 347 KB stylesheet of 7,447 class rules | Simplest code. The TV parses the large stylesheet each time the panel opens, and an unknown name shows an empty space. | Not chosen |
| Only the icons in use, collected when the app is built | Smallest app. A new icon in Home Assistant needs a rebuild and reinstall, which breaks "discover everything". | Not chosen |
| Fetch icons from Home Assistant's web files | No icon data in the app. Home Assistant gives no stable address for them. | Not possible |

### Adjusting a device with a four-way remote

| Approach | Trade-off | Verdict |
|---|---|---|
| Hold OK to open a control; arrows adjust inside it | Arrows keep one meaning on the list. Needs the TV to report a held button, which is untested. | Chosen by Gary |
| Right on a row opens the control | Works on any remote. Uses up Right on the Devices tab. | Fallback if holding OK fails on the TV |
| Left and right adjust the highlighted row directly | Fastest for brightness. A stray press changes a light, warmth still needs a second step, and Left can no longer open Scenes. | Not chosen |

### One app or two

Gary chose the side panel only. The code for the full-screen app, its manifest, its launch picture and the
build flag that tells the two apps apart are deleted.

## Code

Left to the builder inside these lines:

- `src/board/` gains pure functions, written test first against recorded fixtures: build the device rooms and
  rows, turn a button press on a row into a Home Assistant action, and look up an icon.
- `src/ha/` reads the device list (`config/device_registry/list`) as well, because a light takes its room from
  its device. It gains one function that calls an action.
- `src/ui/` gains the tabs, the device rows and the control. Rows update in place when a state changes, so the
  highlight does not jump.
- `scripts/build.ts` builds one app. It copies the icon font and writes the icon name list from
  `@mdi/svg/meta.json`.
- `scripts/record-fixtures.ts` also records lights, blinds, thermostats, scripts, helper toggles and the device
  list, with only the fields that the app reads.
- `app-overlay/` merges into `app/`. `npm run package:overlay` and the `--overlay` flag go away.
- The README is updated in the same change, and each command in it is run.

Home Assistant actions that the app calls. Each was read from Gary's Home Assistant on 2026-12-31:

| Type | Actions |
|---|---|
| Light | `light.toggle`, `light.turn_on` with `brightness_pct` or `color_temp_kelvin` |
| Blind | `cover.toggle`, `cover.stop_cover`, `cover.set_cover_position`, `cover.toggle_cover_tilt`, `cover.stop_cover_tilt`, `cover.set_cover_tilt_position` |
| Thermostat | `climate.set_temperature` with `temperature` |
| Script | `script.turn_on` |
| Helper toggle | `input_boolean.toggle` |

Facts read on 2026-12-31: 13 lights (all dim, 12 have warmth with a range such as 2202 K to 4000 K), 6 blinds
(5 report features 240, tilt only, with `open_tilt_position` 50 and `closed_tilt_positions` 0 and 100; 1
reports 15, position), 5 thermostats (limits 5 to 32 degrees, no step
given, `hvac_action` present), 5 scripts with a room, 2 helper toggles with a room, all 26 scenes with an
`icon` attribute.

## Checks on the TV first

These decide parts of the design, so they come before the build of those parts:

1. **Held OK.** Does the TV send repeated key-down events, and a key-up, when OK is held? If not, Right opens
   the control. A hold is 0.5 seconds.
2. **Opening time.** Measure the time from launch to the first drawn tile through the TV's inspector, five
   times with today's build and five times with the icon font and name list. Pass: the middle value grows by
   150 milliseconds or less. If it fails, the app loads the name list after the first draw, and the icons
   appear a moment after the tiles.
3. **Movement.** Gary watches each movement on the TV: tab slide, level glide, control opening, scene band.
   A movement that stutters is replaced by an instant change. The rest stay.

## Not in this work

- A colour picker.
- Switches, fans, locks, media players and other types.
- Thermostat modes and presets (auto, heat, boost). Only the target temperature changes.
- Opening the panel from Home Assistant or the Home bar.
- Scenes and scripts with the same name are not merged. "Blinds Open" shows on both tabs.

## Verification

- `npm test`, `npm run typecheck` and `npm run lint` pass. New tests cover the device rows, the press-to-action
  rules, the step limits, quick presses that add up, and the icon lookup with its fallback.
- In desktop Edge against the real Home Assistant: both tabs show the right rooms and devices, and a change made
  in Home Assistant shows on the panel.
- On the TV, by Gary: the icons show, the tabs change, a lamp switches and dims, warmth changes, a blind tilts
  and stops, a thermostat target changes in "heat" mode and in "auto" mode (what "auto" does with a new target is
  not known yet), a script runs, Back closes the control and then the panel.
- I do not switch a real device myself. Gary presses, or names a device I may use.
