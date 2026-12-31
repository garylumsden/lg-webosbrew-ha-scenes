/** The page element with the given id. The page is part of the app, so a missing element is a fault in the app. */
export function byId(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) {
    throw new Error(`The page has no element with id "${id}".`);
  }
  return found;
}

export function element(tagName: string, className: string, text = ""): HTMLElement {
  const created = document.createElement(tagName);
  created.className = className;
  created.textContent = text;
  return created;
}
