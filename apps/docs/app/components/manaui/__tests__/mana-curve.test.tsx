/**
 * The mana curve: a column per mana value, a row per card copy, coloured by
 * rarity (mythic on top), and each row previews its card.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Card } from '@manaui/core';

import { atraxa, solRing } from '../../../../test/cards';
import { ManaCurve } from '../mana-curve';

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
const esperSentinel = card('Esper Sentinel', {
  type_line: 'Artifact Creature — Human Soldier',
  cmc: 1,
  mana_cost: '{W}',
  rarity: 'rare',
});
const expropriate = card('Expropriate', { type_line: 'Sorcery', cmc: 9, rarity: 'mythic' });
const forest = card('Forest', { type_line: 'Basic Land — Forest', cmc: 0, rarity: 'common' });

describe('ManaCurve', () => {
  it('stacks a row per copy in its mana value, mythic on top and common at the bottom', () => {
    render(
      <ManaCurve
        entries={[
          { card: llanowarElves },
          { card: solRing },
          { card: esperSentinel },
          { card: manaCrypt },
          { card: expropriate },
          { card: forest, quantity: 30 },
          { card: atraxa, quantity: 2 },
        ]}
      />,
    );

    const one = screen.getByTestId('mana-curve-mv-1');
    const rows = within(one).getAllByTestId('mana-curve-card');
    expect(rows.map((row) => row.dataset.rarity)).toEqual(['rare', 'uncommon', 'common']);
    expect(rows.map((row) => row.textContent)).toEqual([
      'Esper Sentinel',
      'Sol Ring',
      'Llanowar Elves',
    ]);
    expect(within(one).getByText('3')).toBeInTheDocument();

    expect(within(screen.getByTestId('mana-curve-mv-0')).getAllByTestId('mana-curve-card')).toHaveLength(1);
    expect(within(screen.getByTestId('mana-curve-mv-4')).getAllByTestId('mana-curve-card')).toHaveLength(2);
    expect(within(screen.getByTestId('mana-curve-mv-7+')).getAllByTestId('mana-curve-card')).toHaveLength(1);
    // The lands are not on the curve.
    expect(screen.getAllByTestId('mana-curve-card')).toHaveLength(7);
  });

  it('counts each rarity in the legend, mythic first', () => {
    render(
      <ManaCurve
        entries={[
          { card: llanowarElves },
          { card: solRing },
          { card: esperSentinel },
          { card: manaCrypt },
          { card: expropriate },
        ]}
      />,
    );
    const legend = within(screen.getByTestId('mana-curve-legend'))
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(legend).toEqual(['Mythic2', 'Rare1', 'Uncommon1', 'Common1']);
  });

  it('previews the card from its row', () => {
    render(<ManaCurve entries={[{ card: solRing }, { card: llanowarElves }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sol Ring' }));
    expect(screen.getByTestId('card-hover-panel').textContent).toContain('{T}: Add {C}{C}.');
  });

  it('names the row in focus beside the heading, and says how to look when none is', () => {
    render(<ManaCurve entries={[{ card: solRing }, { card: llanowarElves }]} />);
    const caption = screen.getByTestId('mana-curve-caption');
    expect(caption.textContent).toContain('Hover a row for its card');
    const row = screen.getByRole('button', { name: 'Sol Ring' });
    fireEvent.focus(row);
    expect(caption.textContent).toBe('Sol Ring');
    fireEvent.blur(row);
    expect(caption.textContent).toContain('Hover a row for its card');
  });

  it('opens the card peek, named, from the touch target', () => {
    render(<ManaCurve entries={[{ card: solRing }, { card: llanowarElves }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show Llanowar Elves' }));
    const peek = screen.getByTestId('card-peek');
    expect(within(peek).getByText('Llanowar Elves')).toBeInTheDocument();
    expect(within(peek).getByText('{T}: Add {G}.')).toBeInTheDocument();
  });

  it('hands the touched card to onSelect instead, and can drop the heading', () => {
    const onSelect = vi.fn();
    render(<ManaCurve entries={[{ card: solRing }]} title={null} onSelect={onSelect} />);
    expect(screen.queryByTestId('mana-curve-caption')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show Sol Ring' }));
    expect(onSelect).toHaveBeenCalledWith(solRing);
    expect(screen.queryByTestId('card-peek')).toBeNull();
  });
});
