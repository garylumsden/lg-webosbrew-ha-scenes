import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { closeWhenIdle } from "../src/ui/idleClose.ts";

describe("closeWhenIdle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("closes after the given seconds with no interaction", () => {
    const close = vi.fn();
    closeWhenIdle(new EventTarget(), 45, close);

    vi.advanceTimersByTime(45_000);

    expect(close).toHaveBeenCalledTimes(1);
  });

  test("stays open until the given seconds have passed", () => {
    const close = vi.fn();
    closeWhenIdle(new EventTarget(), 45, close);

    vi.advanceTimersByTime(44_000);

    expect(close).not.toHaveBeenCalled();
  });

  test.each(["keydown", "mousemove", "click"])("starts the wait again after a %s", (eventType) => {
    const close = vi.fn();
    const page = new EventTarget();
    closeWhenIdle(page, 45, close);

    vi.advanceTimersByTime(30_000);
    page.dispatchEvent(new Event(eventType));
    vi.advanceTimersByTime(44_000);
    expect(close).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1_000);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
