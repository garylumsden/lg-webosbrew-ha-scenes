import { callService, createConnection, createLongLivedTokenAuth } from "home-assistant-js-websocket";
import type { Connection } from "home-assistant-js-websocket";
import type { ServiceCall } from "../board/deviceActions.ts";

/**
 * Opens the WebSocket connection to Home Assistant.
 * The library keeps trying while Home Assistant is out of reach, and it reconnects after a drop.
 * The promise rejects with the library's `ERR_INVALID_AUTH` code when Home Assistant refuses the token.
 */
export function connect(hassUrl: string, token: string): Promise<Connection> {
  return createConnection({ auth: createLongLivedTokenAuth(hassUrl, token), setupRetry: -1 });
}

/** Calls one Home Assistant action. The promise rejects when Home Assistant refuses it. */
export async function callAction(connection: Connection, call: ServiceCall): Promise<void> {
  await callService(connection, call.domain, call.service, call.data);
}
