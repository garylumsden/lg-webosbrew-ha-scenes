import { ERR_CANNOT_CONNECT, ERR_INVALID_AUTH } from "home-assistant-js-websocket";
import { describe, expect, test } from "vitest";
import { connectFailure } from "../scripts/connect-failure.ts";

const HASS_URL = "https://ha.example";

describe("connectFailure", () => {
  test("says that Home Assistant did not answer", () => {
    expect(connectFailure(HASS_URL, ERR_CANNOT_CONNECT)).toBe(
      "Could not connect to Home Assistant at https://ha.example. " +
        'Nothing answered at that address. Check "hassUrl" in config.local.json and that Home Assistant is running. ' +
        "(home-assistant-js-websocket error 1)",
    );
  });

  test("says that Home Assistant refused the token", () => {
    expect(connectFailure(HASS_URL, ERR_INVALID_AUTH)).toBe(
      "Could not connect to Home Assistant at https://ha.example. " +
        'Home Assistant refused the access token. Put a valid long-lived access token in "token" in ' +
        "config.local.json. (home-assistant-js-websocket error 2)",
    );
  });

  test("gives the library's error for any other failure", () => {
    expect(connectFailure(HASS_URL, 5)).toBe(
      "Could not connect to Home Assistant at https://ha.example. (home-assistant-js-websocket error 5)",
    );
  });
});
