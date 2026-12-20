// Build-time placement of the category cards into columns for the wide desktop layout.

export const TILE_COLUMNS = 4;
const ROW_HEIGHT = 136;   // tile row plus gap, in px (estimate, only the ratios matter)
const CARD_CHROME = 70;   // padding and heading of one card

/** Estimated card height from its item count. */
export function cardCost(items: number): number {
  return CARD_CHROME + Math.ceil(items / TILE_COLUMNS) * ROW_HEIGHT;
}

/**
 * Greedy placement: take the cards from the tallest to the shortest and put each into the
 * shortest column so far. Inside a column the cards keep their original order.
 * Returns, per column, the indexes into `counts`.
 */
export function balanceColumns(counts: number[], columns = 3): number[][] {
  const cols: number[][] = Array.from({ length: columns }, () => []);
  const load = new Array<number>(columns).fill(0);
  const order = counts.map((n, i) => ({ i, cost: cardCost(n) })).sort((a, b) => b.cost - a.cost || a.i - b.i);
  for (const { i, cost } of order) {
    let best = 0;
    for (let c = 1; c < columns; c++) if (load[c] < load[best]) best = c;
    cols[best].push(i);
    load[best] += cost;
  }
  return cols.map((c) => c.sort((a, b) => a - b));
}
