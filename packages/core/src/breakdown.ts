/**
 * The deck by card type: every copy of every card under its primary kind, so
 * a chart can draw a square per card. Kinds come in `KIND_ORDER` with
 * `Other` last and lands included; within a kind, cards sort by mana value
 * then name, so the cheap cards lead and copies sit together.
 */

import { type Card, type CardEntry, cardManaValue, cardTypeLine } from './card';
import { type CardKind, groupByKind } from './kind';

/** One copy of one card: a square in its type's group. */
export interface TypeRow {
  card: Card;
  /** Which copy this is, from 0: copies of one card are otherwise alike. */
  copy: number;
}

export interface TypeGroup {
  key: CardKind;
  /** Plural label, e.g. `Creatures`. */
  label: string;
  count: number;
  rows: TypeRow[];
}

/**
 * Group cards by primary type, one row per copy, in `KIND_ORDER` (lands
 * last, then `Other`); empty kinds are omitted. A card with no type line
 * lands in `Other`, so the squares still add up to the deck.
 *
 *   typeBreakdown([{ card: solRing }, { card: forest, quantity: 2 }]);
 *   // [{ key: 'Artifact', label: 'Artifacts', count: 1, rows: [...] },
 *   //  { key: 'Land', label: 'Lands', count: 2, rows: [{ card: forest, copy: 0 }, { …, copy: 1 }] }]
 */
export function typeBreakdown(entries: readonly CardEntry[]): TypeGroup[] {
  const copies: { card: Card; copy: number; manaValue: number }[] = [];
  for (const { card, quantity } of entries) {
    const n = Math.max(0, Math.floor(quantity ?? 1));
    const manaValue = cardManaValue(card) ?? 0;
    for (let copy = 0; copy < n; copy++) copies.push({ card, copy, manaValue });
  }
  return groupByKind(copies, (row) => cardTypeLine(row.card)).map((group) => ({
    key: group.key,
    label: group.label,
    count: group.items.length,
    rows: [...group.items]
      .sort(
        (a, b) =>
          a.manaValue - b.manaValue || a.card.name.localeCompare(b.card.name) || a.copy - b.copy,
      )
      .map(({ card, copy }) => ({ card, copy })),
  }));
}
