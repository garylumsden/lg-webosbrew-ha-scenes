import { byId } from "./dom.ts";
import type { Tab } from "./panelKeys.ts";

/** Shows one tab's page. The stylesheet moves the tab row's marker and the two pages by the `data-tab` value. */
export function showTab(tab: Tab): void {
  byId("tabs").dataset.tab = tab;
  byId("pages").dataset.tab = tab;
}

/** The button of a tab in the tab row. */
export function tabButton(tab: Tab): HTMLElement {
  return byId(`tab-${tab}`);
}
