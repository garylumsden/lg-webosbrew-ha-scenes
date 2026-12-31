export type Direction = "left" | "right" | "up" | "down";

/** Position of a tile on the page. A `DOMRect` fits this shape. */
export interface TileBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Returns the index of the tile that an arrow press moves the highlight to.
 * Returns `current` when no tile lies in that direction.
 */
export function nextFocus(tiles: TileBox[], current: number, direction: Direction): number {
  if (direction === "left" || direction === "right") {
    return nextInRow(tiles, current, direction);
  }
  return nearestInNextRow(tiles, current, direction);
}

function nextInRow(tiles: TileBox[], current: number, direction: "left" | "right"): number {
  const from = tiles[current];
  const sameRowAhead = indexesWhere(tiles, (tile) => {
    const isAhead = direction === "right" ? tile.left > from.left : tile.left < from.left;
    return tile.top === from.top && isAhead;
  });
  return closest(sameRowAhead, current, (index) => Math.abs(tiles[index].left - from.left));
}

function nearestInNextRow(tiles: TileBox[], current: number, direction: "up" | "down"): number {
  const from = tiles[current];
  const rowsAhead = indexesWhere(tiles, (tile) => (direction === "down" ? tile.top > from.top : tile.top < from.top));
  const nextRow = closest(rowsAhead, current, (index) => Math.abs(tiles[index].top - from.top));
  const inNextRow = rowsAhead.filter((index) => tiles[index].top === tiles[nextRow].top);
  return closest(inNextRow, current, (index) => Math.abs(tiles[index].left - from.left));
}

function indexesWhere(tiles: TileBox[], matches: (tile: TileBox) => boolean): number[] {
  const indexes: number[] = [];
  tiles.forEach((tile, index) => {
    if (matches(tile)) {
      indexes.push(index);
    }
  });
  return indexes;
}

/** Returns the candidate with the smallest distance, or `fallback` when there is no candidate. */
function closest(candidates: number[], fallback: number, distance: (index: number) => number): number {
  let best = fallback;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    if (distance(candidate) < bestDistance) {
      best = candidate;
      bestDistance = distance(candidate);
    }
  }
  return best;
}
