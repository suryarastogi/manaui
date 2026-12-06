/**
 * The history tree: edits made in one sitting are one node showing their
 * net effect, the single edits stay one press away, and a long branch folds.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Card, DeckChange } from '@manaui/core';

import { DeckTimeline, DeckTimelineSkeleton } from '../deck-timeline';

function ev(
  seq: number,
  at: string,
  deltas: [name: string, quantity: number][],
  over: Partial<DeckChange> = {},
): DeckChange {
  return {
    seq,
    at,
    source: 'manual',
    kind: seq === 0 ? 'create' : 'swap',
    deltas: deltas.map(([name, quantity]) => ({ name, quantity })),
    ...over,
  };
}

const GENESIS = ev(
  0,
  '2026-07-01T12:00:00Z',
  [
    ['Sol Ring', 1],
    ['Island', 30],
  ],
  { commanderTo: 'Kess, Dissident Mage' },
);

const EVENTS = [
  GENESIS,
  // One sitting: three edits inside an hour.
  ev(1, '2026-07-05T18:00:00Z', [['Island', -1], ['Ponder', 1]], {
    source: 'wizard',
    reasoning: 'Cheap card selection.',
  }),
  ev(2, '2026-07-05T18:20:00Z', [['Island', -1], ['Brainstorm', 1]], {
    source: 'wizard',
    reasoning: 'Digs three deep.',
  }),
  ev(3, '2026-07-05T18:45:00Z', [['Brainstorm', -1], ['Opt', 1]]),
  // Days later, on its own.
  ev(4, '2026-07-09T09:00:00Z', [['Sol Ring', -1]], { reasoning: 'Lent to a friend.' }),
];

function renderTimeline(
  events: DeckChange[],
  props: Partial<React.ComponentProps<typeof DeckTimeline>> = {},
) {
  return render(<DeckTimeline events={events} {...props} />);
}

describe('DeckTimeline', () => {
  it('shows edits made within the hour as one node, newest first', () => {
    renderTimeline(EVENTS);
    // Direct children only: leaves are list items too.
    const nodes = [
      ...screen.getByTestId('deck-timeline').querySelectorAll<HTMLElement>(':scope > li'),
    ];
    expect(nodes.map((n) => n.dataset.testid)).toEqual([
      'timeline-session-4',
      'timeline-session-1',
      'timeline-session-0',
    ]);
    expect(screen.getByTestId('timeline-session-1')).toHaveAttribute('data-merged', '3');
    expect(screen.getByTestId('timeline-session-4')).not.toHaveAttribute('data-merged');
  });

  it('branches the net cards in and out of a merged sitting', () => {
    renderTimeline(EVENTS);
    const sitting = screen.getByTestId('timeline-session-1');
    // Brainstorm came in and went out again inside the sitting: no leaf.
    const added = within(sitting).getByRole('list', { name: 'Added' });
    expect(within(added).getAllByTestId('timeline-leaf').map((l) => l.textContent)).toEqual([
      '+Opt',
      '+Ponder',
    ]);
    const cut = within(sitting).getByRole('list', { name: 'Cut' });
    expect(within(cut).getAllByTestId('timeline-leaf').map((l) => l.textContent)).toEqual([
      '−2Island',
    ]);
    expect(sitting).toHaveTextContent('Swapped 2 cards');
    // Two Islands out, two cards in: the deck is the size it started at.
    expect(sitting).toHaveTextContent('31 cards');
    expect(sitting).toHaveTextContent('v1–v3');
    expect(sitting).toHaveTextContent('wizard');
    expect(sitting).toHaveTextContent('manual');
  });

  it('keeps the single edits of a sitting one press away', async () => {
    renderTimeline(EVENTS);
    const sitting = screen.getByTestId('timeline-session-1');
    // Two different reasons: neither speaks for the whole sitting.
    expect(sitting).not.toHaveTextContent('Cheap card selection.');
    expect(within(sitting).queryByTestId('timeline-change-2')).not.toBeInTheDocument();

    await userEvent.click(within(sitting).getByRole('button', { name: /3 edits over 45 min/ }));
    expect(within(sitting).getByTestId('timeline-change-1')).toHaveTextContent('Cheap card selection.');
    expect(within(sitting).getByTestId('timeline-change-2')).toHaveTextContent('Digs three deep.');
    expect(within(sitting).getByTestId('timeline-change-3')).toHaveTextContent('Brainstorm');
  });

  it('leaves a lone edit unmerged, with its reason on the node', () => {
    renderTimeline(EVENTS);
    const alone = screen.getByTestId('timeline-session-4');
    expect(alone).toHaveTextContent('Cut 1 card');
    expect(alone).toHaveTextContent('Lent to a friend.');
    expect(within(alone).queryByTestId('timeline-session-edits')).not.toBeInTheDocument();
    expect(alone).toHaveTextContent('v4');
  });

  it('roots the tree at the creation, without listing the starting cards', () => {
    renderTimeline(EVENTS);
    const root = screen.getByTestId('timeline-session-0');
    expect(root).toHaveTextContent('Deck created');
    expect(root).toHaveTextContent('Commander: Kess, Dissident Mage');
    expect(root).toHaveTextContent('31 cards');
    expect(within(root).queryByTestId('timeline-leaf')).not.toBeInTheDocument();
    // Nothing older than the root, so no pause below it.
    expect(within(root).queryByTestId('timeline-gap')).not.toBeInTheDocument();
  });

  it('labels a pause of a day or more, and not a shorter one', () => {
    renderTimeline([
      ...EVENTS,
      ev(5, '2026-07-09T14:00:00Z', [['Opt', -1]]), // five hours after seq 4
    ]);
    expect(within(screen.getByTestId('timeline-session-5')).getByTestId('timeline-gap')).toBeEmptyDOMElement();
    expect(within(screen.getByTestId('timeline-session-4')).getByTestId('timeline-gap')).toHaveTextContent(
      '3 days',
    );
  });

  it('folds a long branch behind a count and unfolds it on press', async () => {
    const names = Array.from({ length: 14 }, (_, i) => `Card ${String(i + 1).padStart(2, '0')}`);
    renderTimeline([
      GENESIS,
      ev(1, '2026-07-05T18:00:00Z', names.map((n) => [n, 1] as [string, number]), { kind: 'import' }),
    ]);
    const added = screen.getByRole('list', { name: 'Added' });
    expect(within(added).getAllByTestId('timeline-leaf')).toHaveLength(8);

    await userEvent.click(within(added).getByRole('button', { name: '6 more' }));
    expect(within(added).getAllByTestId('timeline-leaf')).toHaveLength(14);
    expect(within(added).getByRole('button', { name: 'Show fewer' })).toBeInTheDocument();
  });

  it('resolves a card only on intent, once, and never one already in hand', async () => {
    const ponder: Card = {
      name: 'Ponder',
      type_line: 'Sorcery',
      oracle_text: 'Look at the top three cards of your library.',
      image_uris: { normal: 'https://cards.scryfall.io/normal/front/a/b/ponder.jpg' },
    };
    const opt: Card = { name: 'Opt', type_line: 'Instant', oracle_text: 'Scry 1. Draw a card.' };
    const resolveCard = vi.fn(async (name: string) => (name === 'Opt' ? opt : null));
    renderTimeline(EVENTS, { cards: { Ponder: ponder }, resolveCard });
    expect(resolveCard).not.toHaveBeenCalled();

    // A card in hand gives the leaf its art and a live preview.
    const sitting = screen.getByTestId('timeline-session-1');
    const [optLeaf, ponderLeaf] = within(sitting).getAllByTestId('timeline-leaf');
    expect(within(ponderLeaf).getByTestId('timeline-leaf-art')).toBeInTheDocument();
    expect(within(optLeaf).queryByTestId('timeline-leaf-art')).not.toBeInTheDocument();

    await userEvent.hover(ponderLeaf);
    expect(resolveCard).not.toHaveBeenCalled();
    await userEvent.hover(within(optLeaf).getByText('Opt'));
    expect(resolveCard).toHaveBeenCalledExactlyOnceWith('Opt');
    // The preview that opened on "peeking" fills in once the card is back.
    await waitFor(() =>
      expect(screen.getByTestId('card-hover-panel')).toHaveTextContent('Scry 1. Draw a card.'),
    );

    // The same name elsewhere in the tree asks nobody again.
    await userEvent.click(within(sitting).getByRole('button', { name: /3 edits/ }));
    await userEvent.hover(within(within(sitting).getByTestId('timeline-change-3')).getByText('Opt'));
    expect(resolveCard).toHaveBeenCalledTimes(1);
  });

  it('draws a name with nothing behind it as plain text', async () => {
    const resolveCard = vi.fn(async () => null);
    renderTimeline(EVENTS, { resolveCard });
    const [optLeaf] = within(screen.getByTestId('timeline-session-1')).getAllByTestId('timeline-leaf');
    expect(within(optLeaf).getByText('Opt')).toHaveClass('underline');
    await userEvent.hover(optLeaf);
    await waitFor(() => expect(within(optLeaf).getByText('Opt')).not.toHaveClass('underline'));

    // Without a resolver nothing promises a preview at all.
    renderTimeline([GENESIS, ev(1, '2026-07-05T18:00:00Z', [['Shock', 1]])]);
    expect(screen.getByText('Shock')).not.toHaveClass('underline');
  });

  it('labels and tints source chips as told, and spaces out the rest', () => {
    renderTimeline(
      [GENESIS, ev(1, '2026-07-05T18:00:00Z', [['Opt', 1]], { source: 'deck_sync' }), ev(2, '2026-07-05T18:10:00Z', [['Ponder', 1]], { source: 'mcp' })],
      { sources: { mcp: { label: 'via Claude', className: 'bg-cyan-500/15' } } },
    );
    const chips = within(screen.getByTestId('timeline-session-1')).getAllByTestId('timeline-source');
    expect(chips.map((chip) => chip.textContent)).toEqual(['deck sync', 'via Claude']);
    expect(chips[1]).toHaveClass('bg-cyan-500/15');
  });

  describe('a long history', () => {
    // Eight single swaps a day apart: more than a screen of tree.
    const LONG = [
      GENESIS,
      ...Array.from({ length: 8 }, (_, i) =>
        ev(i + 1, `2026-08-${String(i + 1).padStart(2, '0')}T12:00:00Z`, [
          ['Island', -1],
          [`Card ${i + 1}`, 1],
        ]),
      ),
    ];
    const shownNodes = () =>
      [...screen.getByTestId('deck-timeline').querySelectorAll<HTMLElement>(':scope > li')].map(
        (li) => li.dataset.testid,
      );

    it('opens on the newest sittings and loads the full trunk on press', async () => {
      renderTimeline(LONG);
      expect(shownNodes()).toEqual([
        'timeline-session-8',
        'timeline-session-7',
        'timeline-session-6',
      ]);
      // The trunk runs on below the last node shown, into the button.
      expect(
        within(screen.getByTestId('timeline-session-6')).getByTestId('timeline-gap'),
      ).toHaveTextContent('1 day');

      const load = screen.getByRole('button', { name: /Load full history/ });
      expect(load).toHaveTextContent('6 earlier changes');
      expect(load).toHaveAttribute('aria-expanded', 'false');
      await userEvent.click(load);

      expect(shownNodes()).toHaveLength(9);
      expect(screen.getByTestId('timeline-session-0')).toHaveTextContent('Deck created');
    });

    it('goes back to the recent ones on a second press', async () => {
      renderTimeline(LONG);
      await userEvent.click(screen.getByRole('button', { name: /Load full history/ }));
      await userEvent.click(screen.getByRole('button', { name: 'Show recent only' }));
      expect(shownNodes()).toHaveLength(3);
    });

    it('offers nothing to load when the whole history already fits', () => {
      renderTimeline(EVENTS);
      expect(screen.queryByTestId('deck-timeline-toggle')).not.toBeInTheDocument();
      expect(screen.getByTestId('timeline-session-0')).toBeInTheDocument();
    });
  });

  it('says so when there is no history at all', () => {
    renderTimeline([]);
    expect(screen.getByTestId('deck-timeline-empty')).toHaveTextContent('Nothing has changed yet');
  });

  it('has a loading shape', () => {
    render(<DeckTimelineSkeleton />);
    expect(screen.getByRole('status', { name: 'Loading history' })).toBeInTheDocument();
  });
});
