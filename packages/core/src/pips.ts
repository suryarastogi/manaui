/**
 * Coloured-pip demand: how many mana symbols of each colour a list's costs
 * ask for. The "what colours does this deck actually want" number behind a
 * pip bar, and the thing to weigh a mana base against.
 */

import { type CardEntry, cardManaCost } from './card';
import { WUBRG } from './mana';

/** One of the five colours of mana. */
export type ManaColor = (typeof WUBRG)[number];

/** A count per colour, keyed `W`, `U`, `B`, `R`, `G`. */
export type PipCounts = Record<ManaColor, number>;

/**
 * The coloured symbols of one mana cost. A symbol counts once for each
 * colour it names, so hybrid `{W/U}` is one White and one Blue and
 * Phyrexian `{G/P}` is one Green; generic, colourless `{C}`, snow and `{X}`
 * add nothing. Every face of a `"{2}{R} // {1}{R}"` cost counts.
 *
 *   costPips('{1}{G}{W/U}'); // { W: 1, U: 1, B: 0, R: 0, G: 1 }
 */
export function costPips(cost: string | null | undefined): PipCounts {
  const pips: PipCounts = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  if (!cost) return pips;
  const re = /\{([^}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cost)) !== null) {
    // Halves of a symbol are split by a slash: {W/U}, {2/W}, {G/P}, {G/U/P}.
    for (const part of m[1]!.toUpperCase().split('/')) {
      // {HW} is half a White mana.
      const half = /^H([WUBRG])$/.exec(part);
      const color = (half ? half[1] : part) as ManaColor;
      if (WUBRG.includes(color)) pips[color] += half ? 0.5 : 1;
    }
  }
  return pips;
}

/**
 * Pip demand summed over a list, each card's cost counted once per copy.
 *
 *   colorPips([{ card: counterspell, quantity: 2 }, { card: solRing }]);
 *   // { W: 0, U: 4, B: 0, R: 0, G: 0 }
 */
export function colorPips(entries: readonly CardEntry[]): PipCounts {
  const total: PipCounts = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const { card, quantity } of entries) {
    const copies = Math.max(0, Math.floor(quantity ?? 1));
    if (copies === 0) continue;
    const pips = costPips(cardManaCost(card));
    for (const color of WUBRG) total[color] += pips[color] * copies;
  }
  return total;
}
