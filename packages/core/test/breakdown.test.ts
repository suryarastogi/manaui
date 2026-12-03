import { describe, expect, it } from 'vitest';

import { type Card, typeBreakdown } from '../src';

function card(name: string, over: Partial<Card> = {}): Card {
  return { name, ...over };
}

describe('typeBreakdown', () => {
  it('groups copies by kind in kind order, cheap cards first, Other last', () => {
    const forest = card('Forest', { type_line: 'Basic Land — Forest', cmc: 0 });
    const groups = typeBreakdown([
      { card: forest, quantity: 2 },
      { card: card('Sol Ring', { type_line: 'Artifact', cmc: 1 }) },
      { card: card('Expropriate', { type_line: 'Sorcery', cmc: 9 }) },
      { card: card('Llanowar Elves', { type_line: 'Creature — Elf Druid', cmc: 1 }) },
      { card: card("Atraxa, Praetors' Voice", { type_line: 'Legendary Creature — Angel', cmc: 4 }) },
      { card: card('Mana Crypt', { type_line: 'Artifact', mana_cost: '' }) },
      { card: card('Mystery Card') },
      { card: card('Nothing', { type_line: 'Instant' }), quantity: 0 },
    ]);
    expect(
      groups.map((g) => [g.key, g.label, g.count, g.rows.map((r) => `${r.card.name}#${r.copy}`)]),
    ).toEqual([
      ['Creature', 'Creatures', 2, ['Llanowar Elves#0', "Atraxa, Praetors' Voice#0"]],
      ['Sorcery', 'Sorceries', 1, ['Expropriate#0']],
      ['Artifact', 'Artifacts', 2, ['Mana Crypt#0', 'Sol Ring#0']],
      ['Land', 'Lands', 2, ['Forest#0', 'Forest#1']],
      ['Other', 'Other', 1, ['Mystery Card#0']],
    ]);
    expect(groups[3]!.rows[1]!.card).toBe(forest);
    for (const group of groups) expect(group.rows).toHaveLength(group.count);
  });

  it('returns nothing for an empty list', () => {
    expect(typeBreakdown([])).toEqual([]);
  });
});
