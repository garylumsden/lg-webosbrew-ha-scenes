const INTERACTIONS = ["keydown", "mousemove", "click"];

/**
 * Calls `close` when `seconds` pass with no key press, pointer move or click on `page`.
 * So a panel that is left open does not stay over the programme.
 */
export function closeWhenIdle(page: EventTarget, seconds: number, close: () => void): void {
  let timer = setTimeout(close, seconds * 1000);
  const startAgain = (): void => {
    clearTimeout(timer);
    timer = setTimeout(close, seconds * 1000);
  };
  INTERACTIONS.forEach((eventType) => page.addEventListener(eventType, startAgain, true));
}
