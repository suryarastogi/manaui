/**
 * The colour-pip bar: a segment per colour the list's costs ask for, sized
 * by its share, with the count beside its symbol.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Card } from '@manaui/core';

import { atraxa, solRing } from '../../../../test/cards';
import { ColorPips } from '../color-pips';

const counterspell: Card = { name: 'Counterspell', mana_cost: '{U}{U}' };

describe('ColorPips', () => {
  it('draws a segment per colour in WUBRG order, sized by its share', () => {
    // Atraxa {G}{W}{U}{B} plus two Counterspells: W1 U5 B1 G1 of 8.
    render(<ColorPips entries={[{ card: atraxa }, { card: counterspell, quantity: 2 }]} />);
    const segments = [...screen.getByTestId('color-pips-bar').children] as HTMLElement[];
    expect(segments.map((s) => [s.dataset.color, s.style.width])).toEqual([
      ['W', '12.5%'],
      ['U', '62.5%'],
      ['B', '12.5%'],
      ['G', '12.5%'],
    ]);
    expect(screen.getByTestId('color-pips-U')).toHaveTextContent('Blue5');
    expect(screen.queryByTestId('color-pips-R')).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Colour pips: White 1, Blue 5, Black 1, Green 1' })).toBe(
      screen.getByTestId('color-pips-bar'),
    );
    expect(screen.getByRole('heading', { name: 'Colour pips' })).toBeInTheDocument();
  });

  it('takes another heading, or none', () => {
    const { rerender } = render(<ColorPips entries={[{ card: atraxa }]} title="Pips" />);
    expect(screen.getByRole('heading', { name: 'Pips' })).toBeInTheDocument();
    rerender(<ColorPips entries={[{ card: atraxa }]} title={null} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('renders nothing for a list with no coloured symbols', () => {
    const { container } = render(<ColorPips entries={[{ card: solRing }]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
