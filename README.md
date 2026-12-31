# lg-webosbrew-ha-scenes

A homebrew app for a rooted LG webOS TV. It shows your Home Assistant scenes and devices, grouped by room, in
a panel on the right of the screen. The app draws the panel over the programme, and the programme keeps
playing while you use it. With the remote you activate a scene, switch a light, dim it, tilt a blind, or set a
thermostat.

The TV lists the app as "Scenes overlay". It talks to Home Assistant directly over your local network.

This project is not affiliated with LG Electronics or with Home Assistant. You root your TV and install the
app at your own risk.

## What the app does

The panel has two tabs: Scenes and Devices.

On the Scenes tab:

- Read every scene from Home Assistant and give each scene a tile.
- Group the tiles by the scene's Home Assistant area. The areas in `pinnedAreas` come first. The other areas
  follow by name. A scene with no area goes under "Other". A scene that is hidden in Home Assistant gets no tile.
- Shorten tile names. A hyphen shows as a space, and the app drops a room name from the start.
  "Kitchen-Lights-On" in the Kitchen shows as "Lights On". A scene with no name shows its entity id without
  `scene.`, with each underscore as a space.
- Show each scene's Home Assistant icon on its tile. The app carries the Material Design Icons font, the set
  that Home Assistant uses, so an icon that you change in Home Assistant shows the next time the panel opens.
  A scene with no icon, or with an icon from another set, shows a palette.
- Activate a scene when you press OK on its tile. A tick on the tile confirms it. If Home Assistant refuses,
  the tile says "Could not set. Try again."
- Show a message in place of the tiles when Home Assistant has no scenes to show.

On the Devices tab:

- Give a row to each light, blind and thermostat, and to each script and helper toggle that has an area.
  A script or helper toggle with no area gets no row. Switches and media players get no row. An entity that is
  hidden or disabled in Home Assistant, or that is a setting of a device, gets no row.
- Group the rows by area, in the same order as the scenes. A light, blind or thermostat takes the area of its
  device when it has none of its own. With neither, it goes under "Other". In each area the lights come first,
  then blinds, thermostats, scripts and helper toggles, each by name.
- Show each device's Home Assistant icon. A device with no icon of its own shows the icon of its type: a
  light bulb, a blind, a thermostat, a script or a switch.
- Show each device's state on its row, and follow it live. A row fills from the left: as far as a light's
  brightness, or as far as a blind is open. A thermostat's row fills while it calls for heat. A device that
  Home Assistant cannot reach shows "Unavailable".
- Show "Opening" or "Closing" while a blind moves up or down. A blind that only tilts shows "Moving",
  because Home Assistant reports it as opening and closing in turn while it tilts one way.
- Act when you press OK on a row. OK switches a light or a helper toggle, opens or closes a blind (or stops it
  while it moves), and runs a script. A thermostat that is off answers "Heating is off. Switch it on in Home
  Assistant."
- Open a control when you hold OK for half a second on a light that dims, a blind or a thermostat. OK on a
  thermostat also opens it. A held OK on any other row acts as OK. The control sits over the device's row
  and the rows beneath. In the control:
  - Left and Right move a light's brightness to the next multiple of 10, from 10% to 100%. A light at 45%
    goes to 50% or to 40%. Right switches on a light that is off.
  - Up and Down change a light's warmth, in 8 steps across the light's own range. A light with no warmth
    setting shows no warmth bar.
  - Left and Right change a blind's tilt or position by 10 points. A blind that only tilts is open in the
    middle of its range and closed at both ends, and its bar marks the open point.
  - Left and Right change a thermostat's target by 0.5 degrees, within the thermostat's own limits.
  - OK does what it does on the row. On a thermostat, OK closes the control.
  - One press makes one change. A held arrow does not repeat in a control, and a press at the end of a
    range sends nothing.
- Show a change at once, then follow what Home Assistant reports. A value that you asked of a blind stays
  until the blind stops, so quick presses add up while it moves. If Home Assistant refuses a change, the
  control closes and the row says "Could not set. Try again."
- Close the control when its device becomes unavailable and when the connection drops.
- Ignore the pointer while a control is open. Back closes the control.

On both tabs:

- Show who is home, from Home Assistant's person entities. The app leaves out a person whose
  location Home Assistant does not know.
- Show a banner and ignore presses while the connection to Home Assistant is down. The app reconnects by
  itself.
- Follow the lists. A scene or device that you add or remove in Home Assistant shows in the panel while it
  is open. One that you rename, or move to another area, shows the next time the app opens.

### Remote buttons

| Button | Result |
|---|---|
| Arrows | Move the highlight. |
| Right, from the right column of scenes | Open the Devices tab. |
| Left, on a device row | Open the Scenes tab. |
| Up, from the top row | Go to the tab row. There, Left and Right change tab, and Down returns. |
| OK | Activate the scene, or act on the device. |
| OK, held for half a second on a device row | Open its control, or act as OK on a row with none. |
| Arrows, in a control | Change the device. |
| Back | Close the control. With no control open, close the panel. |

Each tab keeps its highlight and its place when you change tab. The panel closes by itself when 45 seconds
pass without a key press or a pointer move.

### Movement

The panel has five movements. Each one answers a button press or a change in the home:

| Class | Movement |
|---|---|
| `moves-tabs` | On a tab change, the marker slides to the open tab, and the pages slide and fade. |
| `moves-band` | A band of light crosses a scene tile after an accepted press. Then the tick shows. |
| `moves-levels` | A row's fill and the bars of the control glide to a new value. |
| `moves-control` | The control grows out of its row and shrinks back into it. |
| `moves-glow` | The icon of a device glows once when the device switches on. |

Each movement changes only position, size by scaling, and opacity, because the TV's engine draws those
smoothly. To switch one movement off, remove its class from the `<body>` tag in `app/index.html` and build
again. That change then happens at once.

## Requirements

- An LG webOS TV that is rooted, with SSH access as `root`. The app runs on an OLED55BX6LB with webOS 5.6.2,
  whose app engine is Chromium 68. That is the only TV it has run on.
- Home Assistant, reachable from the TV at an `https://` address with a certificate that the TV trusts.
- On the PC: Node.js 26 or later, PowerShell 7 and the OpenSSH client (`ssh` and `scp`). The build scripts are
  TypeScript files that Node runs directly. `npm ci` stops with an error on an older Node.js.

## Set up

1. Install the packages:

   ```powershell
   npm ci
   ```

2. Copy `config.example.json` to `config.local.json`, then fill in `config.local.json`:

   | Setting | Meaning |
   |---|---|
   | `hassUrl` | The address of Home Assistant. It must start with `https://`. |
   | `token` | A long-lived access token. Create one in Home Assistant on your profile page, under **Security**. |
   | `pinnedAreas` | Area names that come first in the panel, in this order. |
   | `people` | Person names to show, in this order. An empty list shows everyone by name. |
   | `privateNames` | Optional. First names that the fixture recorder replaces. The app does not read it. |

Git ignores `config.local.json`. The build writes the token into the app package, so anyone who can read the
package file or the TV's files can read the token. Use a token from a Home Assistant user that is not an
administrator.

## Check the code

```powershell
npm test
```

```powershell
npm run typecheck
```

```powershell
npm run lint
```

`npm run lint` builds the app and then fails if the built script uses a browser feature that Chromium 68 lacks.

## Build and install

Build the package. The command writes one `.ipk` file to `out\`:

```powershell
npm run package
```

Tell the install script where the TV is. It reads two environment variables:

| Variable | Meaning |
|---|---|
| `LG_TV_HOST` | The TV's address on your network, such as `192.168.1.50`. |
| `LG_TV_KEY` | The path of the SSH private key that the TV accepts for `root`. |

Set each variable once, with your own values, then open a new terminal:

```powershell
[Environment]::SetEnvironmentVariable("LG_TV_HOST", "192.168.1.50", "User")
```

```powershell
[Environment]::SetEnvironmentVariable("LG_TV_KEY", "C:\keys\tv_ed25519", "User")
```

Install the package on the TV. The TV must be on. An install closes the app if it is open, and does not open
it:

```powershell
.\scripts\install-tv.ps1 -Package out\cloud.gate5.scenes.overlay_0.2.0_all.ipk
```

`-TvHost` and `-KeyPath` on the command line take the place of the variables. With neither, the script stops
and names the missing value. The first run adds the TV's host key to your `known_hosts` file.

## Open the panel with a remote button

LG's Quick Access opens an app when you hold a number button. Holding a number registers the app that fills
the screen, so you register the panel with a command. This command registers it on button 1. It uses the two
environment variables from the install step:

```powershell
ssh -i $env:LG_TV_KEY "root@$env:LG_TV_HOST" 'luna-send -n 1 luna://com.webos.settingsservice/setSystemSettings ''{"category":"option","settings":{"magicNum1":{"override":false,"id":"cloud.gate5.scenes.overlay","params":{}}}}'''
```

After that, hold **1** during a programme to open the panel. To remove the shortcut, hold **0** on the remote
and clear button 1.

## How the code is laid out

| Path | Job |
|---|---|
| `app/` | The page, its styles, the launcher icon and the webOS manifest. |
| `src/board/` | Turns Home Assistant's lists into rooms, tiles, device rows, actions and people. No screen code. |
| `src/ha/` | The connection to Home Assistant and the calls that the app makes. |
| `src/ui/` | Drawing, the rules for the remote's buttons, and closing when idle. |
| `scripts/` | The build, the fixture recorder and the TV install. |
| `tests/` | Unit tests. `tests/fixtures/` holds recorded Home Assistant responses. |
| `design/` | The drawing that the icon is rendered from. |
| `docs/superpowers/` | The approved designs and build plans. |
| `root-mode/` | Notes from removing the LG bloat on the same TV. |

To record the fixtures again from your own Home Assistant:

```powershell
npm run record-fixtures
```

The recorder saves scenes, people, lights, blinds, thermostats, scripts and helper toggles. It keeps only the
fields that the app reads, and it replaces each scene's last-used time with one fixed time.

No fixture holds a person's first name. The recorder renames people to "Person 1", "Person 2" and so on. It
also replaces each person's first name inside other names and entity ids: "Dana-Bedside-Lamp" becomes
"Person 2-Bedside-Lamp". To replace a first name that is not a Home Assistant person, add it to the optional
`privateNames` list in `config.local.json`. The recorder prints each name that it saved. Read that list before
you commit the fixtures.

The tests expect the names in the committed fixtures, so they fail against a different home until you update
the names in the tests.

## Fonts

The build copies three fonts into the app, each with its licence text: Fraunces and Figtree (SIL Open Font
License 1.1) and Material Design Icons (Apache License 2.0). They come from the pinned packages
`@fontsource-variable/fraunces`, `@fontsource-variable/figtree` and `@mdi/font`. The build also reads the list
of icon names from `@mdi/svg`.

## Known limits

- The app has run on one TV model and one webOS version only.
- A scene that belongs to a device and has no area of its own goes under "Other". The app does not read the
  device's area.
- A scene or device that you rename, or move to another area, keeps its old tile or row until the app opens
  again.
- The panel has run over YouTube only. An HDMI input under the panel is untested.
- The app package on the TV holds the token.
- Two other ways to open the panel remain untested: from the TV's Home bar, and from Home Assistant with
  the `webostv.command` action.
- `npm audit` reports findings in the dependencies of `@webos-tools/cli`. That tool only builds the package
  on the PC. It is not part of the app.

## Licence

The code is under the MIT licence. See `LICENSE`. The fonts that the build copies into the app keep their own
licences, which the build copies with them.
