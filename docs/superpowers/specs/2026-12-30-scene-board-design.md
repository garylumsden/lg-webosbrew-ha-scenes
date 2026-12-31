# Plan: Home Assistant scene board for the LG TV

## Context

Gary removed the LG bloat from his rooted OLED55BX6LB (webOS 5.6.2). He now wants the TV to do something
useful: show his Home Assistant scenes as a board of buttons, so he can set the lights from the sofa with the
remote. The board must be beautiful. It also shows who is home. If the TV allows it, the board should also
open over what he is watching, so that viewing continues while he changes the lights.

The repository `D:\repos\lg-webosbrew-ha-scenes` holds a README, a `.gitignore` and the `root-mode` notes. It has
no app code yet. The TV is off for part of today, so every step that needs the TV comes last.

## Decisions

| Subject | Decision | Source |
|---|---|---|
| How it runs | A normal app in the TV launcher. No auto-launch. No home-screen replacement. | Gary |
| Scenes | Discover every scene from Home Assistant. One tile for each. | Gary |
| Grouping | By Home Assistant area. Living Room first, Kitchen second. | Gary |
| Action | Activate only. | Gary |
| People | Show who is home and who is away. Two people today. | Gary |
| Idle screen | Build none. Rely on the LG screensaver for now. | Gary |
| Token | Built into the app from a file that git ignores. | Gary |
| Layout | Room headings with a grid of tiles under each. | Gary |
| Scene count | 15 to 40, so medium tiles. | Gary |
| Look | It must be beautiful. Gary reviews the look before the TV install. | Gary |
| Overlay | In scope if the TV allows it. Otherwise another way to keep watching while changing lights. | Gary |

Calls I made. Gary can change any of them:

- **People list:** the app shows every person that Home Assistant returns. An optional `people` list in the
  config file limits it to named people. A person shows their Home Assistant picture when one is uploaded, and
  their initial when not.
- **Hidden scenes:** a scene that is marked hidden in Home Assistant gets no tile. Home Assistant's own
  dashboards follow the same rule, so no separate exclude list is needed.
- **Order:** rooms after Living Room and Kitchen are alphabetical. Scenes with no area go in "Other", last.
  Tiles inside a room are alphabetical.
- **New scenes:** the app reads the scene list when it opens and when it reconnects. A scene added in Home
  Assistant appears the next time the app opens.
- **Away text:** a person shows "Home", "Away", or the zone name that Home Assistant reports, such as "Work".
- **Back button:** the app leaves it to webOS, which closes the app from its only page. No code needed.
- **App name:** "Scenes" in the launcher, with the app id `cloud.gate5.scenes`.

## What Gary sees

```
  14:32                              (A) Alex  Home    (S) Sam  Away

  LIVING ROOM
  +-----------+ +-----------+ +-----------+ +-----------+
  |   Movie   | |   Relax   | |  Bright   | |   Read    |
  +-----------+ +-----------+ +-----------+ +-----------+

  KITCHEN
  +-----------+ +-----------+ +-----------+
  |  Cooking  | |  Dinner   | |    Dim    |
  +-----------+ +-----------+ +-----------+

  BEDROOM                                   (page scrolls down)
```

- The arrow buttons move a clear highlight between tiles. The page scrolls to keep the highlight in view.
- OK activates the highlighted scene. The tile confirms it for a moment. The pointer also works.
- If the connection drops, a banner says so and the tiles stop responding until it returns.
- Look: black background (best for an OLED panel), large type, one soft accent colour for each room.

## Approach

**Platform conflict:** `~/.claude/CLAUDE.md` makes .NET and xUnit the default. A webOS TV app must be a web app
(HTML, CSS, JavaScript), so this project uses TypeScript. The other engineering rules still apply.

**Stack, pinned to exact versions in `package.json`:**

| Package | Version | Job |
|---|---|---|
| `typescript` | 7.1.2 | Type checking. |
| `esbuild` | 0.28.2 | Bundle into one classic script for `chrome68`. LG's forum shows that module scripts fail in packaged apps on webOS 5. |
| `home-assistant-js-websocket` | 9.11.0 | Official Home Assistant client. It signs in with the token and reconnects by itself, so the app adds no retry code. |
| `vitest` | 5.1.2 | Unit tests. |
| `@webos-tools/cli` | 3.2.6 | `ares-package` builds the `.ipk` file. |
| `eslint` with `eslint-plugin-compat` | current | Fails the build when code uses a browser feature that Chromium 68 lacks. The desktop browser cannot catch that. |

No UI framework. One screen does not need one.

**Home Assistant calls** (confirmed against the library README and the Home Assistant source):

- Connect: `createLongLivedTokenAuth(hassUrl, token)`, then `createConnection({ auth, setupRetry: -1 })`.
- Live states: `getEntityStatesStore(conn).subscribe(...)`. `subscribeEntities` is deprecated.
- Rooms: `conn.sendMessagePromise` with `config/area_registry/list`, `config/entity_registry/list` and
  `config/device_registry/list`. A non-admin user can call all three.
- Activate: `callService(conn, "scene", "turn_on", undefined, { entity_id })`.
- Connection state: the `ready` and `disconnected` events drive the banner.

**Area rule:** a scene belongs to its own area. If it has none, it takes the area of its device. If it has
neither, it goes in "Other". Home Assistant resolves areas the same way. The device step is built only if the
recorded data shows scenes that need it.

**CSS limits of Chromium 68:** no `gap` on flex layouts (grid `gap` works), no `aspect-ratio`, no `clamp()`,
no `:focus-visible`, no `backdrop-filter`.

**Files to create:**

| Path | Job |
|---|---|
| `app/index.html`, `app/styles.css` | The page and its styles. |
| `app/appinfo.json`, `app/assets/` | webOS manifest, 80 px and 130 px icons, 1920 x 1080 splash, bundled font. |
| `src/main.ts` | Start-up: load config, connect, show the board. |
| `src/config.ts` | Typed config. The build fails with a clear message if `hassUrl` or `token` is missing. |
| `src/ha/connection.ts` | Connect with the token. Report connected and disconnected. |
| `src/ha/registry.ts` | Read the area, entity and device lists into typed models. |
| `src/board/buildBoard.ts` | Pure function: Home Assistant data and config in, ordered rooms and tiles out. |
| `src/board/people.ts` | Pure function: person entities in, presence list out. |
| `src/ui/render.ts` | Draw the board, the people and the banner. |
| `src/ui/focus.ts` | Pure function: pick the next tile for an arrow press, from tile positions. |
| `scripts/record-fixtures.ts` | Record real Home Assistant responses for tests. Remove GPS data, user ids and real names. |
| `scripts/build.mjs` | Bundle, copy `app/`, and write the config into the package. |
| `scripts/install-tv.ps1` | Copy the `.ipk` to the TV and install it. |
| `tests/` and `tests/fixtures/` | Unit tests and the recorded responses. |
| `config.example.json` | Committed template: `hassUrl`, `token`, `pinnedAreas`, `people`. |
| `config.local.json` | Gary's real values. Added to `.gitignore`. |
| `docs/superpowers/specs/2026-12-30-scene-board-design.md` | This design, kept in the repository as the brief. |

## Steps

All work happens on branch `feature/scene-board`, pushed to `origin` as it grows.

### Part 1: the full-screen app (TV not needed)

1. **Gary:** create a long-lived access token on the Home Assistant profile page. Paste it into
   `config.local.json`. I create that file with the address already filled in.
2. Save this design into the repository. Save the project memory in the new memory folder.
3. Set up the tooling from the stack table.
4. Record real responses from Home Assistant into `tests/fixtures/`. Check that no token, GPS position, user id
   or real name is in them.
5. Write `buildBoard`, `people` and `focus` test-first against the fixtures.
6. Write the connection and registry modules. Open the built page from disk in the desktop browser against the
   real Home Assistant. The TV loads the page from disk in the same way.
7. Build the look with the `frontend-design` skill, inside the Chromium 68 limits.
8. **Gary reviews the look** at 1920 x 1080. I send screenshots and change it until he approves it.
9. Package the app as an `.ipk` file with `ares-package --no-minify`.

### Part 2: on the TV (when it is on)

10. Install: copy the `.ipk` to `/tmp` on the TV, then run the install call from the Homebrew Channel README:
    `luna-send-pub -i 'luna://com.webos.appInstallService/dev/install' '{"id":"cloud.gate5.scenes","ipkUrl":"/tmp/<file>.ipk","subscribe":true}'`.
11. Run the TV checks in the Verification section.

### Part 3: overlay (needs the TV)

An overlay app is drawn on top of the app in front, which keeps running. The research says this works on
webOS 5.6.2 with no special rights:

- The webosbrew manifest guide says an app with `"defaultWindowType": "overlay"` "will be rendered above
  existing application". The page background must be transparent.
- A Home Assistant overlay app runs on an LG CX with the same webOS version and firmware as Gary's BX. It showed
  over Netflix and over HDMI with no break in picture or sound. That TV was not rooted.
- Gary's TV agrees: LG's own Settings panel is a web app with `"transparent": true` and
  `"defaultWindowType": "overlay"`, and the TV's manifest schema accepts `overlay`.

Three points have no evidence yet and need a test on this TV:

- The CX overlay did not take the remote. Whether a streaming app keeps playing while the overlay holds the
  remote is unknown.
- The quickest way to open the overlay during a programme. The candidates, in the order I test them: the Home
  bar, then a remote button through a root input hook (reported working on one 5.6.2 TV and failing on
  another), then a Home Assistant action (`webostv.command` with `system.launcher/launch`, reported working on
  the CX).
- The CX report saw the overlay close by itself after one to two minutes. The cause is unknown.

My call: one codebase builds two apps. "Scenes" is the full-screen board. "Scenes overlay" is a side panel with
the same rooms, tiles and people, over a transparent page. Back closes the panel.

12. Test build: the board with the overlay manifest keys and a transparent page. Start a streaming app, then an
    HDMI input. Open the test build from the Home bar. Record whether playback continues while the remote
    drives the panel, and whether the panel closes by itself.
13. Test the ways to open it during a programme, in the order above. A root input hook must be reversible in
    the same way as the debloat hooks.
14. Report the results to Gary. If the overlay works, design the side panel, and Gary reviews that look before
    I build it.
15. If the overlay cannot hold the remote without stopping playback, propose the fallback: chosen remote
    buttons that activate chosen scenes with no screen at all, through the same input hook.

### Part 4: finish

16. Update the README with the real commands, and run each one. Merge into `main` and push.

## Verification

- `npm test` passes. The tests cover ordering, the "Other" room, hidden scenes, people states and arrow movement.
- `npm run lint` passes, including the Chromium 68 feature check.
- `npm run build` produces the bundle. It fails with a clear message when the token is missing.
- In the desktop browser: the board shows the real scenes in the right rooms, a tile press changes the real
  lights, and the people row follows a real change.
- Disconnect test: block the connection, see the banner, restore it, see the board recover.
- On the TV: the app opens from the launcher, the remote moves the highlight, OK activates a scene, Back leaves
  the app.
- On the TV: leave the app idle and confirm that the LG screensaver appears.
- `git status` shows that `config.local.json` is not tracked. No fixture holds a token or personal data.

## Facts already checked

- The TV's app engine is Chromium 68.0.3440.106.
- The TV resolves the Home Assistant address and gets HTTP 200 over HTTPS with a Let's Encrypt
  certificate. LG documents Let's Encrypt as trusted from webOS 5.0.
- This PC reaches Home Assistant (HTTP 200). Node 26.15.1 and npm 11.21.3 are installed. The webOS CLI is not.
- The TV has 1 GB free for apps. The LG screensaver app is present and not blocked.
- LG's documentation says the screensaver starts over an idle app after a few minutes on OLED. Only full-screen
  video holds it off. My earlier statement that an open app suppresses it was wrong.

## Not yet verified

- A page loaded from disk sends `Origin: null`. Home Assistant's source has no origin check on the WebSocket,
  but the first real proof is step 6 on the PC and step 11 on the TV.
- The certificate check passed with the TV's `curl`. The app engine's own check first runs in step 11.
- Everything in Part 3.
