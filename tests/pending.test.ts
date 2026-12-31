import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createPending } from "../src/ui/pending.ts";

const LAMP = "light.corner_lamp";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createPending", () => {
  test("holds nothing for a device that was not changed", () => {
    expect(createPending(2000, vi.fn()).read(LAMP)).toEqual({});
  });

  test("holds the values that were asked for", () => {
    const pending = createPending(2000, vi.fn());

    pending.write(LAMP, { level: 50 });

    expect(pending.read(LAMP)).toEqual({ level: 50 });
  });

  test("adds a second value to the first", () => {
    const pending = createPending(2000, vi.fn());

    pending.write(LAMP, { level: 50 });
    pending.write(LAMP, { warmth: 3000 });

    expect(pending.read(LAMP)).toEqual({ level: 50, warmth: 3000 });
  });

  test("lets the values go 2 seconds after the last change, and says so once", () => {
    const onExpire = vi.fn();
    const pending = createPending(2000, onExpire);

    pending.write(LAMP, { level: 50 });
    vi.advanceTimersByTime(2000);

    expect(pending.read(LAMP)).toEqual({});
    expect(onExpire.mock.calls).toEqual([[LAMP]]);
  });

  test("keeps the values while the device still moves, then lets them go once it has stopped", () => {
    const onExpire = vi.fn();
    let isMoving = true;
    const pending = createPending(2000, onExpire, () => isMoving);

    pending.write("cover.kitchen_north_window_blind", { level: 30 });
    vi.advanceTimersByTime(7000);
    const heldWhileMoving = pending.read("cover.kitchen_north_window_blind");
    const expiredWhileMoving = onExpire.mock.calls.length;
    isMoving = false;
    vi.advanceTimersByTime(2000);

    expect(heldWhileMoving).toEqual({ level: 30 });
    expect(expiredWhileMoving).toBe(0);
    expect(pending.read("cover.kitchen_north_window_blind")).toEqual({});
    expect(onExpire.mock.calls).toEqual([["cover.kitchen_north_window_blind"]]);
  });

  test("starts the 2 seconds again with each change", () => {
    const pending = createPending(2000, vi.fn());

    pending.write(LAMP, { level: 50 });
    vi.advanceTimersByTime(1500);
    pending.write(LAMP, { level: 60 });
    vi.advanceTimersByTime(1999);
    const heldJustBefore = pending.read(LAMP);
    vi.advanceTimersByTime(1);

    expect(heldJustBefore).toEqual({ level: 60 });
    expect(pending.read(LAMP)).toEqual({});
  });

  test("clears at once, without saying that the values expired", () => {
    const onExpire = vi.fn();
    const pending = createPending(2000, onExpire);

    pending.write(LAMP, { level: 50 });
    pending.clear(LAMP);
    vi.advanceTimersByTime(2000);

    expect(pending.read(LAMP)).toEqual({});
    expect(onExpire).not.toHaveBeenCalled();
  });
});
