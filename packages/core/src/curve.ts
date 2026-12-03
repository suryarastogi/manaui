/**
 * The mana curve as a stack of cards: a column per mana value, one entry per
 * copy, so a chart can draw every card as its own row and let a reader pick
 * one out. Lands are left off, as deck builders expect; so is a card whose
 * mana value cannot be told (see `cardManaValue`).
 */

import { type Card, type CardEntry, cardManaValue, cardTypeLine } from './card';
import { primaryKind } from './kind';

/** Columns `0..CURVE_CAP - 1` are exact mana values; the last is "CAP+". */
export const CURVE_CAP = 7;
export const CURVE_BUCKETS: number = CURVE_CAP + 1;

/**
 * Rarities as the curve stacks them, top row first: mythic on top, common at
 * the bottom. `bonus` and `special` are Scryfall's scarcer-than-mythic
 * oddities, so they sit above mythic; a card with no known rarity goes under
 * everything.
 */
export const CURVE_RARITIES: readonly [
  'bonus',
  'special',
  'mythic',
  'rare',
  'uncommon',
  'common',
  'unknown',
] = ['bonus', 'special', 'mythic', 'rare', 'uncommon', 'common', 'unknown'];

export type CurveRarity = (typeof CURVE_RARITIES)[number];

/** A card's rarity as a curve row knows it: lower-cased, `unknown` otherwise. */
export function curveRarity(rarity: string | null | undefined): CurveRarity {
  const key = (rarity ?? '').toLowerCase();
  return (CURVE_RARITIES as readonly string[]).includes(key) ? (key as CurveRarity) : 'unknown';
}

/** One copy of one card: a row in its mana value's column. */
export interface CurveRow {
  card: Card;
  rarity: CurveRarity;
  /** Which copy this is, from 0: copies of one card are otherwise alike. */
  copy: number;
}

/** The label under a column: `"3"`, or `"7+"` for the last. */
export function curveLabel(manaValue: number, cap: number = CURVE_CAP): string {
  return manaValue >= cap ? `${cap}+` : String(manaValue);
}

/**
 * Bucket cards by mana value. Returns `cap + 1` columns: index `i` holds the
 * rows at mana value `i`, the last holds everything at `cap` or more. Each
 * column is in stacking order: `CURVE_RARITIES` (mythic before common), then
 * by name, then by copy.
 *
 *   manaCurve([{ card: solRing }, { card: counterspell, quantity: 2 }]);
 *   // [[], [{ card: solRing, … }], [{ card: counterspell, copy: 0 }, { …, copy: 1 }], [], …]
 */
export function manaCurve(entries: readonly CardEntry[], cap: number = CURVE_CAP): CurveRow[][] {
  const columns: CurveRow[][] = Array.from({ length: cap + 1 }, () => []);
  for (const { card, quantity } of entries) {
    if (primaryKind(cardTypeLine(card)) === 'Land') continue;
    const manaValue = cardManaValue(card);
    if (manaValue == null) continue;
    const column = Math.min(Math.max(Math.floor(manaValue), 0), cap);
    const rarity = curveRarity(card.rarity);
    const copies = Math.max(0, Math.floor(quantity ?? 1));
    for (let copy = 0; copy < copies; copy++) {
      columns[column]!.push({ card, rarity, copy });
    }
  }
  for (const column of columns) {
    column.sort(
      (a, b) =>
        CURVE_RARITIES.indexOf(a.rarity) - CURVE_RARITIES.indexOf(b.rarity) ||
        a.card.name.localeCompare(b.card.name) ||
        a.copy - b.copy,
    );
  }
  return columns;
}
