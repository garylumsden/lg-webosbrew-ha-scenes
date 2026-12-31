import { describe, expect, test } from "vitest";
import { actsOnRepeat, panelKeyOf, panelMove } from "../src/ui/panelKeys.ts";
import type { PanelKey, Tab, Zone } from "../src/ui/panelKeys.ts";

/** The highlight has a tile or row above it and to its right. */
const E = { top: false, right: false };
const AT_TOP = { top: true, right: false };
const AT_RIGHT = { top: false, right: true };
const TABS: Tab[] = ["scenes", "devices"];
const ARROWS: PanelKey[] = ["left", "right", "up", "down"];

describe("panelMove: Back", () => {
  test("closes the control when one is open", () => {
    expect(TABS.map((tab) => panelMove(tab, "control", "back", E))).toEqual([
      { kind: "closeControl" },
      { kind: "closeControl" },
    ]);
  });

  test.each<[Tab, Zone]>([
    ["scenes", "list"],
    ["devices", "list"],
    ["scenes", "tabs"],
    ["devices", "tabs"],
  ])("closes the panel from the %s tab's %s", (tab, zone) => {
    expect(panelMove(tab, zone, "back", E)).toEqual({ kind: "closePanel" });
  });
});

describe("panelMove: in a control", () => {
  test("each arrow adjusts the device", () => {
    expect(ARROWS.map((key) => panelMove("devices", "control", key, E))).toEqual([
      { kind: "adjust", key: "left" },
      { kind: "adjust", key: "right" },
      { kind: "adjust", key: "up" },
      { kind: "adjust", key: "down" },
    ]);
  });

  test("the arrows do not leave the control at the edge of the list", () => {
    expect(panelMove("devices", "control", "up", AT_TOP)).toEqual({ kind: "adjust", key: "up" });
  });

  test("OK presses the device", () => {
    expect(panelMove("devices", "control", "ok", E)).toEqual({ kind: "press" });
  });

  test("a held OK presses the device once", () => {
    expect(panelMove("devices", "control", "hold", E)).toEqual({ kind: "press" });
  });
});

describe("panelMove: on the Scenes tiles", () => {
  test("Up from the top row goes to the tab row", () => {
    expect(panelMove("scenes", "list", "up", AT_TOP)).toEqual({ kind: "toTabRow" });
  });

  test("Up elsewhere moves the highlight up", () => {
    expect(panelMove("scenes", "list", "up", E)).toEqual({ kind: "move", direction: "up" });
  });

  test("Down moves the highlight down", () => {
    expect(panelMove("scenes", "list", "down", E)).toEqual({ kind: "move", direction: "down" });
  });

  test("Right from the right column opens the Devices tab", () => {
    expect(panelMove("scenes", "list", "right", AT_RIGHT)).toEqual({ kind: "openTab", tab: "devices" });
  });

  test("Right elsewhere moves the highlight right", () => {
    expect(panelMove("scenes", "list", "right", E)).toEqual({ kind: "move", direction: "right" });
  });

  test("Left moves the highlight left", () => {
    expect(panelMove("scenes", "list", "left", E)).toEqual({ kind: "move", direction: "left" });
  });

  test("OK presses the tile", () => {
    expect(panelMove("scenes", "list", "ok", E)).toEqual({ kind: "press" });
  });

  test("a held OK presses the tile, because a scene has no control", () => {
    expect(panelMove("scenes", "list", "hold", E)).toEqual({ kind: "press" });
  });
});

describe("panelMove: on the Devices rows", () => {
  test("Left opens the Scenes tab", () => {
    expect(panelMove("devices", "list", "left", E)).toEqual({ kind: "openTab", tab: "scenes" });
  });

  test("Right does nothing, because holding OK opens the control", () => {
    expect(panelMove("devices", "list", "right", AT_RIGHT)).toEqual({ kind: "none" });
  });

  test("Up from the top row goes to the tab row", () => {
    expect(panelMove("devices", "list", "up", AT_TOP)).toEqual({ kind: "toTabRow" });
  });

  test("Up and Down elsewhere move the highlight", () => {
    expect([panelMove("devices", "list", "up", E), panelMove("devices", "list", "down", E)]).toEqual([
      { kind: "move", direction: "up" },
      { kind: "move", direction: "down" },
    ]);
  });

  test("OK presses the row", () => {
    expect(panelMove("devices", "list", "ok", E)).toEqual({ kind: "press" });
  });

  test("a held OK opens the row's control", () => {
    expect(panelMove("devices", "list", "hold", E)).toEqual({ kind: "openControl" });
  });
});

describe("panelMove: on the tab row", () => {
  test("Right on Scenes opens the Devices tab", () => {
    expect(panelMove("scenes", "tabs", "right", E)).toEqual({ kind: "openTab", tab: "devices" });
  });

  test("Left on Devices opens the Scenes tab", () => {
    expect(panelMove("devices", "tabs", "left", E)).toEqual({ kind: "openTab", tab: "scenes" });
  });

  test("Left on Scenes and Right on Devices do nothing: there is no tab that way", () => {
    expect([panelMove("scenes", "tabs", "left", E), panelMove("devices", "tabs", "right", E)]).toEqual([
      { kind: "none" },
      { kind: "none" },
    ]);
  });

  test.each<[Tab, PanelKey]>([
    ["scenes", "down"],
    ["devices", "down"],
    ["scenes", "ok"],
    ["devices", "ok"],
    ["scenes", "hold"],
  ])("on %s, %s returns to the list", (tab, key) => {
    expect(panelMove(tab, "tabs", key, E)).toEqual({ kind: "toList" });
  });

  test("Up does nothing", () => {
    expect(TABS.map((tab) => panelMove(tab, "tabs", "up", E))).toEqual([{ kind: "none" }, { kind: "none" }]);
  });
});

describe("actsOnRepeat", () => {
  // The remote repeats a held button about 20 times a second.
  test.each<[Zone, PanelKey]>([
    ["list", "up"],
    ["list", "down"],
    ["list", "left"],
    ["list", "right"],
    ["tabs", "right"],
  ])("lets a held arrow keep moving the highlight in the %s zone (%s)", (zone, key) => {
    expect(actsOnRepeat(zone, key)).toBe(true);
  });

  test.each<PanelKey>(["left", "right", "up", "down"])(
    "changes a device once for a held %s arrow in a control",
    (key) => {
      expect(actsOnRepeat("control", key)).toBe(false);
    },
  );

  test.each<Zone>(["control", "list", "tabs"])("closes one thing for a held Back in the %s zone", (zone) => {
    expect(actsOnRepeat(zone, "back")).toBe(false);
  });
});

describe("panelKeyOf", () => {
  test("names the remote's arrow buttons and its Back button", () => {
    expect([37, 38, 39, 40, 461].map(panelKeyOf)).toEqual(["left", "up", "right", "down", "back"]);
  });

  test("gives no key for OK, which is watched for a press or a hold, or for any other button", () => {
    expect([13, 49, 0].map(panelKeyOf)).toEqual([null, null, null]);
  });
});
