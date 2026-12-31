import type { EntityState } from "../ha/models.ts";

/** One person in the header, with where Home Assistant says they are. */
export interface PersonPresence {
  name: string;
  status: string;
  isHome: boolean;
  pictureUrl: string | null;
}

// A person in a named zone has that zone's name as their state, so any other state is shown as it is.
const STATUS_TEXT: Record<string, string> = { home: "Home", not_home: "Away" };
const STATES_WITHOUT_PRESENCE = ["unknown", "unavailable"];

/**
 * Turns Home Assistant's person entities into the list that the header shows.
 * An empty `allowList` shows everyone by name. A filled one shows only those people, in its order.
 */
export function buildPeople(states: EntityState[], allowList: string[], hassUrl: string): PersonPresence[] {
  const people = states
    .filter((state) => state.entity_id.startsWith("person.") && !STATES_WITHOUT_PRESENCE.includes(state.state))
    .map((state) => toPresence(state, hassUrl));

  if (allowList.length === 0) {
    return people.sort((a, b) => a.name.localeCompare(b.name));
  }
  return people
    .filter((person) => allowList.includes(person.name))
    .sort((a, b) => allowList.indexOf(a.name) - allowList.indexOf(b.name));
}

function toPresence(state: EntityState, hassUrl: string): PersonPresence {
  const picture = state.attributes.entity_picture;
  return {
    name: state.attributes.friendly_name ?? state.entity_id,
    status: STATUS_TEXT[state.state] ?? state.state,
    isHome: state.state === "home",
    pictureUrl: picture ? new URL(picture, hassUrl).href : null,
  };
}
