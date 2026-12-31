import type { PendingValues } from "../board/deviceLook.ts";

/**
 * The values that the user asked for and Home Assistant has not reported yet, for each device.
 * The panel shows them at once, and the next press starts from them, so quick presses add up.
 */
export interface Pending {
  read(entityId: string): PendingValues;
  /**
   * Adds values for a device and keeps them until the hold time has passed since the last write.
   * A device that still changes then, such as a blind that moves, keeps them for another hold time.
   */
  write(entityId: string, values: PendingValues): void;
  clear(entityId: string): void;
}

/** `onExpire` is called with the device's entity id when its values are let go, so the panel can redraw it. */
/**
 * `onExpire` is called when a device's values are let go. `isStillChanging` says whether a device has not
 * reached what was asked for yet. Without it, values are let go after one hold time.
 */
export function createPending(
  holdMilliseconds: number,
  onExpire: (entityId: string) => void,
  isStillChanging: (entityId: string) => boolean = () => false,
): Pending {
  const held = new Map<string, { values: PendingValues; timer: ReturnType<typeof setTimeout> }>();

  function clear(entityId: string): void {
    const holding = held.get(entityId);
    if (holding) {
      clearTimeout(holding.timer);
      held.delete(entityId);
    }
  }

  function hold(entityId: string, values: PendingValues): void {
    clear(entityId);
    const timer = setTimeout(() => expire(entityId, values), holdMilliseconds);
    held.set(entityId, { values, timer });
  }

  function expire(entityId: string, values: PendingValues): void {
    if (isStillChanging(entityId)) {
      hold(entityId, values);
      return;
    }
    held.delete(entityId);
    onExpire(entityId);
  }

  function write(entityId: string, values: PendingValues): void {
    hold(entityId, { ...held.get(entityId)?.values, ...values });
  }

  return { read: (entityId) => held.get(entityId)?.values ?? {}, write, clear };
}
