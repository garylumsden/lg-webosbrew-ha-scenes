/**
 * The name that a tile or row shows.
 * "Kitchen-Lights-On" in the Kitchen becomes "Lights On": the room heading already names the room.
 */
export function displayName(friendlyName: string, roomName: string): string {
  const name = friendlyName.replace(/-/g, " ");
  const roomPrefix = `${roomName} `;
  return name.startsWith(roomPrefix) ? name.slice(roomPrefix.length) : name;
}

/** "DINING ROOM" becomes "Dining Room". A name that is not all capitals stays as it is. */
export function withoutCapitals(name: string): string {
  if (name !== name.toUpperCase() || name === name.toLowerCase()) {
    return name;
  }
  return name.toLowerCase().replace(/(^|\s)\S/g, (firstLetter) => firstLetter.toUpperCase());
}
