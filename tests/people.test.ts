import { describe, expect, test } from "vitest";
import { buildPeople } from "../src/board/people.ts";
import type { EntityState } from "../src/ha/models.ts";
import recorded from "./fixtures/states.json";

const HASS_URL = "https://ha.example";

/** The recorded states, with each person's state set as given. A new recording then cannot change a test. */
function statesWith(personStates: Record<string, string>): EntityState[] {
  return recorded.map((state) => ({ ...state, state: personStates[state.entity_id] ?? state.state }));
}

const states = statesWith({
  "person.person_1": "home",
  "person.person_2": "unknown",
  "person.person_3": "not_home",
});

describe("buildPeople", () => {
  test("shows a person at home as Home", () => {
    const people = buildPeople(states, [], HASS_URL);

    expect(people[0]).toMatchObject({ name: "Person 1", status: "Home", isHome: true });
  });

  test("shows a person who is not home as Away", () => {
    const people = buildPeople(states, [], HASS_URL);

    expect(people[1]).toMatchObject({ name: "Person 3", status: "Away", isHome: false });
  });

  test("shows the zone name for a person in a named zone", () => {
    const people = buildPeople(statesWith({ "person.person_3": "Work" }), [], HASS_URL);

    expect(people).toContainEqual(expect.objectContaining({ name: "Person 3", status: "Work", isHome: false }));
  });

  test("leaves out a person whose presence is unknown", () => {
    const people = buildPeople(states, [], HASS_URL);

    expect(people.map((person) => person.name)).toEqual(["Person 1", "Person 3"]);
  });

  test("gives the full address of a person's picture", () => {
    const people = buildPeople(states, [], HASS_URL);

    expect(people[0].pictureUrl).toBe("https://ha.example/api/image/serve/example/512x512");
  });

  test("gives no picture address for a person without a picture", () => {
    const noPicture = states.map((state) => ({
      ...state,
      attributes: { friendly_name: state.attributes.friendly_name },
    }));

    const people = buildPeople(noPicture, [], HASS_URL);

    expect(people[0].pictureUrl).toBeNull();
  });

  test("shows only the people in the config list, in that order", () => {
    const people = buildPeople(states, ["Person 3", "Person 1"], HASS_URL);

    expect(people.map((person) => person.name)).toEqual(["Person 3", "Person 1"]);
  });

  test("ignores scenes", () => {
    const people = buildPeople(states, [], HASS_URL);

    expect(people).toHaveLength(2);
  });

  test("shows nobody when the config list matches no person", () => {
    const people = buildPeople(states, ["Nobody Here"], HASS_URL);

    expect(people).toEqual([]);
  });
});
