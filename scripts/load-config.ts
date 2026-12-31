import { existsSync, readFileSync } from "node:fs";
import type { AppConfig } from "../src/config.ts";

const CONFIG_PATH = "config.local.json";
const TOKEN_PLACEHOLDER = "PASTE_LONG_LIVED_ACCESS_TOKEN_HERE";

/** The settings file: the app's settings, and the names that only the fixture recorder reads. */
interface ConfigFile extends AppConfig {
  privateNames?: string[];
}

/**
 * Reads the app's settings from `config.local.json` and stops with a clear message when a setting is wrong.
 * The build writes the result into the app, so it holds only what the app reads.
 */
export function loadConfig(configPath = CONFIG_PATH): AppConfig {
  const { hassUrl, token, pinnedAreas, people } = parseConfig(configPath);
  checkHassUrl(hassUrl);
  checkToken(token);
  checkNameList("pinnedAreas", pinnedAreas);
  checkNameList("people", people);
  return { hassUrl, token, pinnedAreas, people };
}

/**
 * Reads the first names that the fixture recorder must replace, on top of the names of Home Assistant's people.
 * The setting is optional.
 */
export function loadPrivateNames(configPath = CONFIG_PATH): string[] {
  const privateNames = parseConfig(configPath).privateNames ?? [];
  checkNameList("privateNames", privateNames);
  return privateNames;
}

function parseConfig(configPath: string): ConfigFile {
  if (!existsSync(configPath)) {
    throw new Error(`${configPath} was not found. Copy config.example.json to ${configPath} and fill it in.`);
  }
  try {
    return JSON.parse(readFileSync(configPath, "utf8")) as ConfigFile;
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    // The new error leaves out the parser's own error on purpose. Node quotes the text beside the fault in
    // its message, and that text can be part of the token.
    throw new Error(
      `${configPath} is not valid JSON. Compare its commas, quotes and brackets with config.example.json.`,
    );
  }
}

function checkHassUrl(hassUrl: unknown): void {
  if (typeof hassUrl !== "string" || !hassUrl.startsWith("https://")) {
    throw new Error(`${CONFIG_PATH}: "hassUrl" must be an address that starts with https://. Actual: ${hassUrl}`);
  }
}

function checkToken(token: unknown): void {
  if (typeof token !== "string" || token === "" || token === TOKEN_PLACEHOLDER) {
    throw new Error(
      `${CONFIG_PATH}: "token" must be a long-lived access token from the Home Assistant profile page. ` +
        "Actual: empty or still the placeholder.",
    );
  }
}

function checkNameList(field: string, value: unknown): void {
  const isNameList = Array.isArray(value) && value.every((name) => typeof name === "string");
  if (!isNameList) {
    throw new Error(`${CONFIG_PATH}: "${field}" must be a list of names. Actual: ${JSON.stringify(value)}`);
  }
}
