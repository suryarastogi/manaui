import { describe, expect, it } from 'vitest';

import { type Card, colorPips, costPips } from '../src';

function card(name: string, over: Partial<Card> = {}): Card {
  return { name, ...over };
}

describe('costPips', () => {
  it('counts a symbol once for each colour it names', () => {
    expect(costPips('{1}{G}{W/U}')).toEqual({ W: 1, U: 1, B: 0, R: 0, G: 1 });
    expect(costPips('{U}{U}')).toEqual({ W: 0, U: 2, B: 0, R: 0, G: 0 });
    expect(costPips('{G/P}{2/W}{G/U/P}')).toEqual({ W: 1, U: 1, B: 0, R: 0, G: 2 });
  });

  it('adds nothing for generic, colourless, snow and X', () => {
    expect(costPips('{X}{2}{C}{S}')).toEqual({ W: 0, U: 0, B: 0, R: 0, G: 0 });
    expect(costPips('')).toEqual({ W: 0, U: 0, B: 0, R: 0, G: 0 });
    expect(costPips(null)).toEqual({ W: 0, U: 0, B: 0, R: 0, G: 0 });
  });

  it('counts every face, and a half symbol as a half', () => {
    expect(costPips('{2}{R} // {1}{R}')).toEqual({ W: 0, U: 0, B: 0, R: 2, G: 0 });
    expect(costPips('{HW}')).toEqual({ W: 0.5, U: 0, B: 0, R: 0, G: 0 });
  });
});

describe('colorPips', () => {
  const counterspell = card('Counterspell', { mana_cost: '{U}{U}' });
  const solRing = card('Sol Ring', { mana_cost: '{1}' });
  const forest = card('Forest', { mana_cost: '', type_line: 'Basic Land — Forest' });

  it('sums the costs, once per copy', () => {
    expect(
      colorPips([
        { card: counterspell, quantity: 2 },
        { card: solRing },
        { card: forest, quantity: 30 },
        { card: card('Kitchen Finks', { mana_cost: '{1}{G/W}{G/W}' }) },
      ]),
    ).toEqual({ W: 2, U: 4, B: 0, R: 0, G: 2 });
  });

  it('reads a cost carried only by the faces', () => {
    const valki = card('Valki, God of Lies // Tibalt, Cosmic Impostor', {
      card_faces: [
        { name: 'Valki, God of Lies', mana_cost: '{1}{B}' },
        { name: 'Tibalt, Cosmic Impostor', mana_cost: '{5}{B}{R}' },
      ],
    });
    expect(colorPips([{ card: valki }])).toEqual({ W: 0, U: 0, B: 2, R: 1, G: 0 });
  });

  it('is all zeroes for nothing, a card with no cost, or no copies', () => {
    const zero = { W: 0, U: 0, B: 0, R: 0, G: 0 };
    expect(colorPips([])).toEqual(zero);
    expect(colorPips([{ card: card('Mystery') }])).toEqual(zero);
    expect(colorPips([{ card: counterspell, quantity: 0 }])).toEqual(zero);
  });
});
