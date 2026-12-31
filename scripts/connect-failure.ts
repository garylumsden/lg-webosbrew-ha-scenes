import { ERR_CANNOT_CONNECT, ERR_INVALID_AUTH } from "home-assistant-js-websocket";

const EXPLANATIONS = new Map<unknown, string>([
  [
    ERR_CANNOT_CONNECT,
    'Nothing answered at that address. Check "hassUrl" in config.local.json and that Home Assistant is running. ',
  ],
  [
    ERR_INVALID_AUTH,
    "Home Assistant refused the access token. " +
      'Put a valid long-lived access token in "token" in config.local.json. ',
  ],
]);

/**
 * The message for a connection to Home Assistant that failed.
 * `error` is what the library rejected with, which is one of its numbered error codes.
 */
export function connectFailure(hassUrl: string, error: unknown): string {
  const explanation = EXPLANATIONS.get(error) ?? "";
  const libraryError = `(home-assistant-js-websocket error ${error})`;
  return `Could not connect to Home Assistant at ${hassUrl}. ${explanation}${libraryError}`;
}
