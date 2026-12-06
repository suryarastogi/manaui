/**
 * The deck tile: the art and the title are one target over the whole tile,
 * and the actions stay their own.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { atraxa, textOnly } from '../../../../test/cards';
import { DeckTile } from '../deck-tile';

describe('DeckTile', () => {
  it('shows the deck name over the commander, with its art and identity', () => {
    render(<DeckTile name="Superfriends" commander={atraxa} href="/decks/42" />);
    const open = screen.getByRole('link', { name: /Superfriends/ });
    expect(open).toHaveAttribute('href', '/decks/42');
    expect(open).toHaveTextContent("Atraxa, Praetors' Voice");
    // The art crop is derived from the card image.
    expect(screen.getByTestId('deck-tile-art')).toHaveAttribute(
      'src',
      'https://cards.scryfall.io/art_crop/front/a/t/atraxa.jpg?1',
    );
    expect(screen.getByTestId('color-identity')).toHaveAccessibleName(
      'Color identity: White, Blue, Black, Green',
    );
  });

  it('falls back on the commander for a nameless deck, and says it once', () => {
    render(<DeckTile name="  " commander={atraxa} href="/decks/42" />);
    expect(screen.getAllByText("Atraxa, Praetors' Voice")).toHaveLength(1);
  });

  it('holds its shape before the commander arrives', () => {
    const { rerender } = render(<DeckTile name="Brew" commanderName="Kess, Dissident Mage" href="#" />);
    expect(screen.getByText('Kess, Dissident Mage')).toBeInTheDocument();
    expect(screen.queryByTestId('deck-tile-art')).not.toBeInTheDocument();
    expect(screen.queryByTestId('color-identity')).not.toBeInTheDocument();

    rerender(<DeckTile commanderName={null} href="#" />);
    expect(screen.getByRole('link')).toHaveTextContent('Untitled deck');
  });

  it('drops the strip when the art fails, or the card has none', () => {
    const { rerender } = render(<DeckTile name="Brew" commander={atraxa} href="#" />);
    fireEvent.error(screen.getByTestId('deck-tile-art'));
    expect(screen.queryByTestId('deck-tile-art')).not.toBeInTheDocument();
    rerender(<DeckTile name="Brew" commander={textOnly} href="#" />);
    expect(screen.queryByTestId('deck-tile-art')).not.toBeInTheDocument();
  });

  it('takes a router link in place of the anchor, keeping its classes', () => {
    render(
      <DeckTile
        name="Brew"
        commander={atraxa}
        link={<a href="/routed" className="mine" data-router="yes" />}
      />,
    );
    const open = screen.getByRole('link', { name: /Brew/ });
    expect(open).toHaveAttribute('data-router', 'yes');
    expect(open).toHaveClass('mine', 'after:absolute');
  });

  it('is a button with onOpen, and its actions do not open it', async () => {
    const onOpen = vi.fn();
    const onHand = vi.fn();
    render(
      <DeckTile
        name="Brew"
        colors={['R', 'U']}
        onOpen={onOpen}
        actions={
          <button type="button" onClick={onHand}>
            Hand
          </button>
        }
      />,
    );
    expect(screen.getByTestId('color-identity')).toHaveAccessibleName('Color identity: Blue, Red');
    await userEvent.click(screen.getByRole('button', { name: 'Hand' }));
    expect(onHand).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Brew' }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('is plain when it opens nothing', () => {
    render(<DeckTile name="Brew" />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
