/**
 * The card types: a square per card copy, coloured by type, in kind order.
 * A square previews its card like a curve row does.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Card } from '@manaui/core';

import { atraxa, solRing } from '../../../../test/cards';
import { CardTypes } from '../card-types';

function card(name: string, over: Partial<Card>): Card {
  return { name, ...over };
}

const llanowarElves = card('Llanowar Elves', {
  type_line: 'Creature — Elf Druid',
  cmc: 1,
  mana_cost: '{G}',
  rarity: 'common',
  oracle_text: '{T}: Add {G}.',
});
const manaCrypt = card('Mana Crypt', { type_line: 'Artifact', cmc: 0, rarity: 'mythic' });
const expropriate = card('Expropriate', { type_line: 'Sorcery', cmc: 9, rarity: 'mythic' });
const forest = card('Forest', { type_line: 'Basic Land — Forest', cmc: 0, rarity: 'common' });

describe('CardTypes', () => {
  it('draws a square per copy, grouped by type in the legend order', () => {
    render(
      <CardTypes
        entries={[
          { card: forest, quantity: 2 },
          { card: solRing },
          { card: llanowarElves },
          { card: expropriate },
          { card: manaCrypt },
          { card: atraxa },
        ]}
      />,
    );
    const squares = screen.getAllByTestId('card-types-card');
    expect(squares.map((sq) => [sq.dataset.kind, sq.textContent])).toEqual([
      ['Creature', 'Llanowar Elves'],
      ['Creature', "Atraxa, Praetors' Voice"],
      ['Sorcery', 'Expropriate'],
      ['Artifact', 'Mana Crypt'],
      ['Artifact', 'Sol Ring'],
      ['Land', 'Forest'],
      ['Land', 'Forest'],
    ]);
    const legend = within(screen.getByTestId('card-types-legend'))
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(legend).toEqual(['Creatures2', 'Sorceries1', 'Artifacts2', 'Lands2']);
  });

  it('previews the card from its square, and names it beside the heading', () => {
    render(<CardTypes entries={[{ card: solRing }, { card: llanowarElves }]} />);
    const caption = screen.getByTestId('card-types-caption');
    expect(caption.textContent).toContain('Hover a square for its card');
    const square = screen.getByRole('button', { name: 'Sol Ring' });
    fireEvent.focus(square);
    expect(caption.textContent).toBe('Sol Ring');
    fireEvent.click(square);
    expect(screen.getByTestId('card-hover-panel').textContent).toContain('{T}: Add {C}{C}.');
  });

  it('opens the card peek, named, from the touch target', () => {
    render(<CardTypes entries={[{ card: solRing }, { card: llanowarElves }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show Sol Ring' }));
    expect(within(screen.getByTestId('card-peek')).getByText('Sol Ring')).toBeInTheDocument();
  });

  it('still draws a card it knows nothing about, without a preview', () => {
    render(<CardTypes entries={[{ card: solRing }, { card: { name: 'Mystery Card' } }]} />);
    const squares = screen.getAllByTestId('card-types-card');
    expect(squares.map((sq) => sq.dataset.kind)).toEqual(['Artifact', 'Other']);
    expect(screen.queryByRole('button', { name: 'Mystery Card' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show Mystery Card' })).toBeNull();
  });

  it('hands the touched card to onSelect instead, and can drop the heading', () => {
    const onSelect = vi.fn();
    render(<CardTypes entries={[{ card: solRing }]} title={null} onSelect={onSelect} />);
    expect(screen.queryByTestId('card-types-caption')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show Sol Ring' }));
    expect(onSelect).toHaveBeenCalledWith(solRing);
    expect(screen.queryByTestId('card-peek')).toBeNull();
  });
});
