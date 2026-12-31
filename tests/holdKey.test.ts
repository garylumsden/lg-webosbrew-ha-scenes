import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { watchOk } from "../src/ui/holdKey.ts";

const OK = 13;
const DOWN_ARROW = 40;

/** A key event as the TV sends it. While a button is held, the TV repeats key-down with `repeat` set. */
function key(type: "keydown" | "keyup", keyCode: number, repeat = false): Event {
  return Object.assign(new Event(type), { keyCode, repeat, preventDefault: vi.fn() });
}

function watched(): { page: EventTarget; onPress: () => void; onHold: () => void } {
  const page = new EventTarget();
  const onPress = vi.fn();
  const onHold = vi.fn();
  watchOk(page, 500, onPress, onHold);
  return { page, onPress, onHold };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("watchOk", () => {
  test("a short OK is a press", () => {
    const { page, onPress, onHold } = watched();

    page.dispatchEvent(key("keydown", OK));
    vi.advanceTimersByTime(200);
    page.dispatchEvent(key("keyup", OK));
    vi.advanceTimersByTime(1000);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onHold).not.toHaveBeenCalled();
  });

  test("OK held for half a second is a hold, and letting go adds nothing", () => {
    const { page, onPress, onHold } = watched();

    page.dispatchEvent(key("keydown", OK));
    vi.advanceTimersByTime(500);
    const holdsAtHalfASecond = vi.mocked(onHold).mock.calls.length;
    vi.advanceTimersByTime(2500);
    page.dispatchEvent(key("keyup", OK));

    expect(holdsAtHalfASecond).toBe(1);
    expect(onHold).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  test("the TV's repeated key-downs during a hold start no second hold", () => {
    const { page, onHold } = watched();

    page.dispatchEvent(key("keydown", OK));
    vi.advanceTimersByTime(300);
    page.dispatchEvent(key("keydown", OK, true));
    vi.advanceTimersByTime(200);
    const holdsAtHalfASecond = vi.mocked(onHold).mock.calls.length;
    page.dispatchEvent(key("keydown", OK, true));
    vi.advanceTimersByTime(1000);

    expect(holdsAtHalfASecond).toBe(1);
    expect(onHold).toHaveBeenCalledTimes(1);
  });

  test("a second press after a hold is a press again", () => {
    const { page, onPress } = watched();

    page.dispatchEvent(key("keydown", OK));
    vi.advanceTimersByTime(700);
    page.dispatchEvent(key("keyup", OK));
    page.dispatchEvent(key("keydown", OK));
    vi.advanceTimersByTime(100);
    page.dispatchEvent(key("keyup", OK));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test("keeps OK from also clicking the highlighted button", () => {
    const { page } = watched();
    const first = key("keydown", OK);
    const repeat = key("keydown", OK, true);

    page.dispatchEvent(first);
    page.dispatchEvent(repeat);

    expect(first.preventDefault).toHaveBeenCalledTimes(1);
    expect(repeat.preventDefault).toHaveBeenCalledTimes(1);
  });

  test("leaves every other key alone", () => {
    const { page, onPress, onHold } = watched();
    const down = key("keydown", DOWN_ARROW);

    page.dispatchEvent(down);
    vi.advanceTimersByTime(600);
    page.dispatchEvent(key("keyup", DOWN_ARROW));

    expect(down.preventDefault).not.toHaveBeenCalled();
    expect(onPress).not.toHaveBeenCalled();
    expect(onHold).not.toHaveBeenCalled();
  });

  test("a key-up with no key-down before it is not a press", () => {
    const { page, onPress } = watched();

    page.dispatchEvent(key("keyup", OK));

    expect(onPress).not.toHaveBeenCalled();
  });
});
