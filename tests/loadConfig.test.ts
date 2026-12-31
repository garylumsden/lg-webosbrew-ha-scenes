import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { loadConfig, loadPrivateNames } from "../scripts/load-config.ts";

const MADE_UP_TOKEN = "MADE_UP_TOKEN_abc123";

let folder: string;
let configPath: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "load-config-"));
  configPath = join(folder, "config.local.json");
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

describe("loadConfig", () => {
  test("reads a valid file", () => {
    const valid = { hassUrl: "https://ha.example", token: MADE_UP_TOKEN, pinnedAreas: ["Kitchen"], people: [] };
    writeFileSync(configPath, JSON.stringify(valid));

    expect(loadConfig(configPath)).toEqual(valid);
  });

  test("names the file when it is not valid JSON", () => {
    // The comma after the token is missing, so the fault sits right beside the token.
    writeFileSync(configPath, `{"hassUrl": "https://ha.example", "token": "${MADE_UP_TOKEN}" "pinnedAreas": []}`);

    expect(() => loadConfig(configPath)).toThrow(`${configPath} is not valid JSON.`);
  });

  test("keeps the token out of the message when the file is not valid JSON", () => {
    writeFileSync(configPath, `{"hassUrl": "https://ha.example", "token": "${MADE_UP_TOKEN}" "pinnedAreas": []}`);

    let message = "";
    try {
      loadConfig(configPath);
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).not.toBe("");
    expect(message).not.toContain("MADE_UP");
    expect(message).not.toContain("abc123");
  });
});

describe("loadPrivateNames", () => {
  const base = { hassUrl: "https://ha.example", token: MADE_UP_TOKEN, pinnedAreas: [], people: [] };

  test("gives no names when the file has no list", () => {
    writeFileSync(configPath, JSON.stringify(base));

    expect(loadPrivateNames(configPath)).toEqual([]);
  });

  test("gives the names in the list", () => {
    writeFileSync(configPath, JSON.stringify({ ...base, privateNames: ["Alex"] }));

    expect(loadPrivateNames(configPath)).toEqual(["Alex"]);
  });

  test("names the setting when it is not a list of names", () => {
    writeFileSync(configPath, JSON.stringify({ ...base, privateNames: "Alex" }));

    expect(() => loadPrivateNames(configPath)).toThrow('"privateNames" must be a list of names. Actual: "Alex"');
  });

  test("keeps the private names out of the app's settings", () => {
    writeFileSync(configPath, JSON.stringify({ ...base, privateNames: ["Alex"] }));

    expect(loadConfig(configPath)).toEqual(base);
  });
});
