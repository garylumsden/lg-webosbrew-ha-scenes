/**
 * Says whether a batch of state changes added or removed an entity that the panel draws.
 * `changed` maps each changed entity to its earlier state, or to `undefined` when the entity is new.
 * `domains` lists the entity types that the panel draws, such as "scene" and "light".
 * A change to an entity that stays, such as a scene that is activated or a light that dims, is not a change
 * to the list.
 */
export function entityListChanged(
  states: ReadonlyMap<string, unknown>,
  changed: ReadonlyMap<string, unknown>,
  domains: string[],
): boolean {
  return Array.from(changed.keys()).some((entityId) => {
    const isDrawn = domains.includes(entityId.split(".")[0]);
    return isDrawn && (changed.get(entityId) === undefined || !states.has(entityId));
  });
}
