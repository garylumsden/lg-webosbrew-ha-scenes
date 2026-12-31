// Key code of the OK button on the LG remote.
const OK_KEY_CODE = 13;

/** A timer that can be stopped, and that starts from zero each time it is started. */
function restartableTimer(milliseconds: number, onTime: () => void) {
  let running: ReturnType<typeof setTimeout> | null = null;

  function stop(): void {
    if (running !== null) {
      clearTimeout(running);
      running = null;
    }
  }

  function start(): void {
    stop();
    running = setTimeout(() => {
      running = null;
      onTime();
    }, milliseconds);
  }

  return { start, stop, isRunning: (): boolean => running !== null };
}

/**
 * Tells a short OK from a held OK.
 * `onPress` is called when OK is let go before the hold time. `onHold` is called once, at the hold time.
 *
 * The TV sends one key-down, then repeats key-down (with `repeat` set) from about half a second, then one key-up.
 * Each OK key-down is cancelled, so that the browser does not also click the highlighted button.
 */
export function watchOk(page: EventTarget, holdMilliseconds: number, onPress: () => void, onHold: () => void): void {
  // Runs from the first key-down until the key-up or the hold time, whichever comes first.
  const holdTimer = restartableTimer(holdMilliseconds, onHold);
  const isOk = (event: Event): boolean => (event as KeyboardEvent).keyCode === OK_KEY_CODE;

  page.addEventListener("keydown", (event) => {
    if (isOk(event)) {
      event.preventDefault();
      if (!(event as KeyboardEvent).repeat) {
        holdTimer.start();
      }
    }
  });

  page.addEventListener("keyup", (event) => {
    if (isOk(event) && holdTimer.isRunning()) {
      holdTimer.stop();
      onPress();
    }
  });
}
