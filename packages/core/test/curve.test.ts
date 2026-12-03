import { describe, expect, it } from 'vitest';

import { type Card, CURVE_BUCKETS, cardManaValue, curveLabel, curveRarity, manaCurve } from '../src';

function card(name: string, over: Partial<Card> = {}): Card {
  return { name, ...over };
}

describe('cardManaValue', () => {
  it('prefers cmc and otherwise sums the mana cost', () => {
    expect(cardManaValue(card('Sol Ring', { cmc: 1, mana_cost: '{9}' }))).toBe(1);
    expect(cardManaValue(card('Counterspell', { mana_cost: '{U}{U}' }))).toBe(2);
    expect(cardManaValue(card('Hybrid', { mana_cost: '{2}{G/W}{G/W}' }))).toBe(4);
    expect(cardManaValue(card('Monstrous', { mana_cost: '{2/W}{2/U}' }))).toBe(4);
    expect(cardManaValue(card('Phyrexian', { mana_cost: '{B/P}{R}' }))).toBe(2);
    expect(cardManaValue(card('Everything', { mana_cost: '{X}{X}{R}' }))).toBe(1);
    expect(cardManaValue(card('Little Girl', { mana_cost: '{HW}' }))).toBe(0.5);
    expect(cardManaValue(card('Snow', { mana_cost: '{S}{C}' }))).toBe(2);
  });

  it('counts the front face only and knows a costless card from an unknown one', () => {
    expect(cardManaValue(card('Giant', { mana_cost: '{2}{R} // {1}{R}' }))).toBe(3);
    expect(
      cardManaValue(
        card('Valki', {
          card_faces: [
            { name: 'Valki', mana_cost: '{1}{B}' },
            { name: 'Tibalt', mana_cost: '{5}{B}{R}' },
          ],
        }),
      ),
    ).toBe(2);
    expect(cardManaValue(card('Forest', { mana_cost: '' }))).toBe(0);
    expect(cardManaValue(card('Mystery'))).toBeNull();
    expect(cardManaValue(null)).toBeNull();
  });
});

describe('curveRarity / curveLabel', () => {
  it('normalises rarities and labels the top column', () => {
    expect(curveRarity('Rare')).toBe('rare');
    expect(curveRarity('timeshifted')).toBe('unknown');
    expect(curveRarity(null)).toBe('unknown');
    expect(curveLabel(3)).toBe('3');
    expect(curveLabel(7)).toBe('7+');
    expect(curveLabel(12)).toBe('7+');
    expect(curveLabel(5, 5)).toBe('5+');
  });
});

describe('manaCurve', () => {
  const common = card('Common', { type_line: 'Instant', cmc: 2, rarity: 'common' });
  const entries = [
    { card: common, quantity: 2 },
    { card: card('Unrated', { type_line: 'Sorcery', cmc: 2 }) },
    { card: card('Rare B', { type_line: 'Instant', cmc: 2, rarity: 'rare' }) },
    { card: card('Uncommon', { type_line: 'Instant', cmc: 2, rarity: 'uncommon' }) },
    { card: card('Mythic', { type_line: 'Sorcery', cmc: 2, rarity: 'mythic' }) },
    { card: card('Rare A', { type_line: 'Instant', cmc: 2, rarity: 'Rare' }) },
    { card: card('Timeshifted', { type_line: 'Sorcery', cmc: 2, rarity: 'special' }) },
    { card: card('Elsewhere', { type_line: 'Artifact', cmc: 5, rarity: 'rare' }) },
    { card: card('Expropriate', { type_line: 'Sorcery', cmc: 9, rarity: 'mythic' }) },
    { card: card('Forest', { type_line: 'Basic Land — Forest', cmc: 0, rarity: 'mythic' }) },
    { card: card('Mystery', { type_line: 'Artifact' }) },
  ];

  it('stacks each column mythic first, common last, then by name and copy', () => {
    const curve = manaCurve(entries);
    expect(curve).toHaveLength(CURVE_BUCKETS);
    expect(curve[2]!.map((row) => [row.card.name, row.rarity, row.copy])).toEqual([
      ['Timeshifted', 'special', 0],
      ['Mythic', 'mythic', 0],
      ['Rare A', 'rare', 0],
      ['Rare B', 'rare', 0],
      ['Uncommon', 'uncommon', 0],
      ['Common', 'common', 0],
      ['Common', 'common', 1],
      ['Unrated', 'unknown', 0],
    ]);
    expect(curve[2]![5]!.card).toBe(common);
    expect(curve[5]!.map((row) => row.card.name)).toEqual(['Elsewhere']);
  });

  it('caps the last column, leaves lands off and skips cards with no mana value', () => {
    const curve = manaCurve(entries);
    expect(curve[7]!.map((row) => row.card.name)).toEqual(['Expropriate']);
    expect(curve[0]).toEqual([]);
    expect(curve.flat().map((row) => row.card.name)).not.toContain('Forest');
    expect(curve.flat().map((row) => row.card.name)).not.toContain('Mystery');
    expect(curve.flat()).toHaveLength(10);
  });

  it('takes a different cap and treats a missing or zero quantity sensibly', () => {
    const curve = manaCurve(
      [
        { card: card('Nine', { cmc: 9 }), quantity: null },
        { card: card('None', { cmc: 1 }), quantity: 0 },
      ],
      4,
    );
    expect(curve).toHaveLength(5);
    expect(curve[4]!.map((row) => row.card.name)).toEqual(['Nine']);
    expect(curve[1]).toEqual([]);
  });
});
