import { describe, expect, it } from 'vitest';

import {
  type DeckChange,
  agoLabel,
  changeSessions,
  changeTime,
  durationLabel,
  recentSessionCount,
  sessionFolds,
  sessionGapMs,
  sessionRows,
  sessionSpanMs,
  sessionTitle,
} from '../src';

function ev(
  seq: number,
  at: DeckChange['at'],
  deltas: { name: string; quantity: number }[],
  over: Partial<DeckChange> = {},
): DeckChange {
  return { seq, at, deltas, source: 'manual', kind: seq === 0 ? 'create' : 'swap', ...over };
}

const GENESIS = ev(
  0,
  '2026-07-01T12:00:00Z',
  [
    { name: 'Sol Ring', quantity: 1 },
    { name: 'Forest', quantity: 10 },
  ],
  { commanderTo: 'Atraxa' },
);

const swap = (seq: number, at: string, cut: string, add: string, over = {}) =>
  ev(
    seq,
    at,
    [
      { name: cut, quantity: -1 },
      { name: add, quantity: 1 },
    ],
    over,
  );

describe('changeSessions', () => {
  it('merges swaps that landed within an hour of each other', () => {
    const sessions = changeSessions([
      GENESIS,
      swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island'),
      swap(2, '2026-07-05T18:20:00Z', 'Forest', 'Swamp'),
      swap(3, '2026-07-05T19:10:00Z', 'Forest', 'Plains'),
    ]);
    expect(sessions).toHaveLength(2);
    const [, sitting] = sessions;
    expect(sitting.events.map((e) => e.seq)).toEqual([1, 2, 3]);
    expect(sitting.firstSeq).toBe(1);
    expect(sitting.lastSeq).toBe(3);
    expect(sitting.added).toEqual([
      { name: 'Island', quantity: 1 },
      { name: 'Plains', quantity: 1 },
      { name: 'Swamp', quantity: 1 },
    ]);
    // Three single cuts of the same card are one leaf with the total.
    expect(sitting.removed).toEqual([{ name: 'Forest', quantity: 3 }]);
  });

  it('chains neighbour to neighbour, so a sitting can outlast the gap', () => {
    // 50 minutes apart each: first to last is 100 minutes, still one sitting.
    const sessions = changeSessions([
      GENESIS,
      swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island'),
      swap(2, '2026-07-05T18:50:00Z', 'Forest', 'Swamp'),
      swap(3, '2026-07-05T19:40:00Z', 'Forest', 'Plains'),
    ]);
    expect(sessions.map((s) => s.events.length)).toEqual([1, 3]);
  });

  it('starts a new session after a pause longer than the gap', () => {
    const sessions = changeSessions([
      GENESIS,
      swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island'),
      swap(2, '2026-07-05T19:00:00Z', 'Forest', 'Swamp'), // exactly an hour: same
      swap(3, '2026-07-05T20:00:01Z', 'Forest', 'Plains'), // an hour and a second: new
    ]);
    expect(sessions.map((s) => s.events.map((e) => e.seq))).toEqual([[0], [1, 2], [3]]);
  });

  it('keeps the genesis on its own even when edits follow at once', () => {
    const sessions = changeSessions([
      GENESIS,
      swap(1, '2026-07-01T12:01:00Z', 'Forest', 'Island'),
    ]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0].isGenesis).toBe(true);
    expect(sessions[0].added).toEqual([
      { name: 'Forest', quantity: 10 },
      { name: 'Sol Ring', quantity: 1 },
    ]);
    expect(sessions[0].commanderTo).toBe('Atraxa');
    expect(sessions[1].isGenesis).toBe(false);
  });

  it('nets out a card added and cut again in the same sitting', () => {
    const [, sitting] = changeSessions([
      GENESIS,
      swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island'),
      swap(2, '2026-07-05T18:05:00Z', 'Island', 'Forest'),
    ]);
    expect(sitting.added).toEqual([]);
    expect(sitting.removed).toEqual([]);
    expect(sessionTitle(sitting)).toBe('No net change');
    expect(sitting.cardCountAfter).toBe(11);
  });

  it('reports the net commander move across a sitting', () => {
    const [, sitting] = changeSessions([
      GENESIS,
      ev(1, '2026-07-05T18:00:00Z', [], {
        kind: 'change_commander',
        commanderFrom: 'Atraxa',
        commanderTo: 'Muldrotha',
      }),
      ev(2, '2026-07-05T18:10:00Z', [], {
        kind: 'change_commander',
        commanderFrom: 'Muldrotha',
        commanderTo: 'Kess',
      }),
    ]);
    expect(sitting.commanderFrom).toBe('Atraxa');
    expect(sitting.commanderTo).toBe('Kess');
    expect(sessionTitle(sitting)).toBe('New commander');
  });

  it('collects distinct sources and reasonings in order', () => {
    const [, sitting] = changeSessions([
      GENESIS,
      swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island', {
        source: 'wizard',
        reasoning: 'More blue sources.',
      }),
      swap(2, '2026-07-05T18:05:00Z', 'Forest', 'Swamp', { source: 'manual' }),
      swap(3, '2026-07-05T18:06:00Z', 'Forest', 'Plains', {
        source: 'wizard',
        reasoning: 'More blue sources.',
      }),
    ]);
    expect(sitting.sources).toEqual(['wizard', 'manual']);
    expect(sitting.reasonings).toEqual(['More blue sources.']);
  });

  it('tracks the deck size after each session', () => {
    const sessions = changeSessions([
      GENESIS,
      ev(1, '2026-07-05T18:00:00Z', [{ name: 'Island', quantity: 4 }]),
      ev(2, '2026-07-09T18:00:00Z', [{ name: 'Forest', quantity: -2 }]),
    ]);
    expect(sessions.map((s) => s.cardCountAfter)).toEqual([11, 15, 13]);
  });

  it('sorts by seq whatever order the wire used, without mutating input', () => {
    const events = [
      swap(2, '2026-07-05T18:20:00Z', 'Forest', 'Swamp'),
      GENESIS,
      swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island'),
    ];
    const sessions = changeSessions(events);
    expect(sessions.map((s) => s.events.map((e) => e.seq))).toEqual([[0], [1, 2]]);
    expect(events[0].seq).toBe(2);
  });

  it('reads Postgres-style timestamps and never merges unreadable ones', () => {
    const merged = changeSessions([
      GENESIS,
      swap(1, '2026-07-05 18:00:00+00:00', 'Forest', 'Island'),
      swap(2, '2026-07-05 18:30:00+00:00', 'Forest', 'Swamp'),
    ]);
    expect(merged).toHaveLength(2);

    const unreadable = changeSessions([
      GENESIS,
      swap(1, 'not a date', 'Forest', 'Island'),
      swap(2, 'not a date', 'Forest', 'Swamp'),
    ]);
    expect(unreadable).toHaveLength(3);
  });

  it('honours a custom gap', () => {
    const events = [
      GENESIS,
      swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island'),
      swap(2, '2026-07-05T18:20:00Z', 'Forest', 'Swamp'),
    ];
    expect(changeSessions(events, 10 * 60 * 1000)).toHaveLength(3);
  });

  it('is empty for no events', () => {
    expect(changeSessions([])).toEqual([]);
  });
});

describe('session spans and gaps', () => {
  const sessions = changeSessions([
    GENESIS,
    swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island'),
    swap(2, '2026-07-05T18:40:00Z', 'Forest', 'Swamp'),
    swap(3, '2026-07-08T18:40:00Z', 'Forest', 'Plains'),
  ]);

  it('measures a session from its first event to its last', () => {
    expect(sessionSpanMs(sessions[0])).toBe(0);
    expect(sessionSpanMs(sessions[1])).toBe(40 * 60 * 1000);
  });

  it('measures the pause between two sessions', () => {
    expect(sessionGapMs(sessions[1], sessions[2])).toBe(3 * 24 * 60 * 60 * 1000);
  });
});

describe('durationLabel', () => {
  const MIN = 60 * 1000;
  const DAY = 24 * 60 * MIN;
  it.each([
    [20 * 1000, 'under a minute'],
    [40 * MIN, '40 min'],
    [60 * MIN, '1 hour'],
    [5 * 60 * MIN, '5 hours'],
    [DAY, '1 day'],
    [13 * DAY, '13 days'],
    [21 * DAY, '3 weeks'],
    [90 * DAY, '3 months'],
    [800 * DAY, '2 years'],
  ])('%d ms reads as %s', (ms, label) => {
    expect(durationLabel(ms)).toBe(label);
  });
});

describe('sessionTitle', () => {
  const titleOf = (events: DeckChange[]) => sessionTitle(changeSessions(events).at(-1)!);

  it('names the genesis, and a fork as a fork', () => {
    expect(titleOf([GENESIS])).toBe('Deck created');
    expect(titleOf([{ ...GENESIS, kind: 'fork' }])).toBe('Forked');
  });

  it('counts copies, and says swap only when in equals out', () => {
    expect(titleOf([GENESIS, swap(1, '2026-07-05T18:00:00Z', 'Forest', 'Island')])).toBe(
      'Swapped 1 card',
    );
    expect(titleOf([GENESIS, ev(1, '2026-07-05T18:00:00Z', [{ name: 'Island', quantity: 3 }])])).toBe(
      'Added 3 cards',
    );
    expect(titleOf([GENESIS, ev(1, '2026-07-05T18:00:00Z', [{ name: 'Forest', quantity: -2 }])])).toBe(
      'Cut 2 cards',
    );
    expect(
      titleOf([
        GENESIS,
        ev(1, '2026-07-05T18:00:00Z', [
          { name: 'Forest', quantity: -2 },
          { name: 'Island', quantity: 3 },
        ]),
      ]),
    ).toBe('3 in, 2 out');
  });
});

describe('recentSessionCount', () => {
  // A day apart each, so every edit is its own session. Newest first, as the
  // tree lists them.
  const day = (n: number) => `2026-08-${String(n).padStart(2, '0')}T12:00:00Z`;
  const newestFirst = (events: DeckChange[]) => changeSessions(events).reverse();
  const adds = (seq: number, count: number) =>
    ev(
      seq,
      day(seq),
      Array.from({ length: count }, (_, i) => ({ name: `Card ${seq}-${i}`, quantity: 1 })),
    );

  it('counts a session as its two header rows plus a row per card', () => {
    const [big, small, root] = newestFirst([GENESIS, adds(1, 3), adds(2, 14)]);
    expect(sessionRows(root)).toBe(2); // the starting list is never listed
    expect(sessionRows(small)).toBe(5);
    expect(sessionRows(big)).toBe(11); // folded: eight cards and the "more" leaf
  });

  it('takes the newest sessions that fit the budget', () => {
    // Six swaps of one card: 4 rows each. Three fit in 12, the fourth does not.
    const sessions = newestFirst([
      GENESIS,
      ...[1, 2, 3, 4, 5, 6].map((n) => swap(n, day(n), 'Forest', `Card ${n}`)),
    ]);
    expect(recentSessionCount(sessions)).toBe(3);
    expect(recentSessionCount(sessions, 100)).toBe(sessions.length);
  });

  it('always shows the newest session, however big', () => {
    const sessions = newestFirst([GENESIS, adds(1, 3), adds(2, 3), adds(3, 40)]);
    expect(recentSessionCount(sessions, 5)).toBe(1);
  });

  it('does not hide the root alone behind a button', () => {
    // 4 + 4 + 4 rows fill the budget and only the root is left over.
    const sessions = newestFirst([
      GENESIS,
      ...[1, 2, 3].map((n) => swap(n, day(n), 'Forest', `Card ${n}`)),
    ]);
    expect(recentSessionCount(sessions)).toBe(4);
  });

  it('is zero for no sessions', () => {
    expect(recentSessionCount([])).toBe(0);
  });
});

describe('changeTime', () => {
  it('reads ISO and Postgres strings, numbers and dates, and nothing else', () => {
    const ms = Date.UTC(2026, 6, 5, 18, 0, 0);
    expect(changeTime('2026-07-05T18:00:00Z')).toBe(ms);
    expect(changeTime('2026-07-05 18:00:00+00:00')).toBe(ms);
    expect(changeTime(ms)).toBe(ms);
    expect(changeTime(new Date(ms))).toBe(ms);
    expect(changeTime('not a date')).toBeNull();
    expect(changeTime(Number.NaN)).toBeNull();
    expect(changeTime(null)).toBeNull();
  });

  it('gives sessions their times in milliseconds, or null', () => {
    const [root, lost] = changeSessions([GENESIS, ev(1, 'not a date', [])]);
    expect(root.startedAt).toBe(Date.UTC(2026, 6, 1, 12, 0, 0));
    expect(root.endedAt).toBe(root.startedAt);
    expect(lost.startedAt).toBeNull();
    expect(sessionSpanMs(lost)).toBe(0);
    expect(sessionGapMs(root, lost)).toBe(0);
  });
});

describe('agoLabel', () => {
  const MIN = 60 * 1000;
  const DAY = 24 * 60 * MIN;
  const now = Date.UTC(2026, 6, 10, 12, 0, 0);
  it.each([
    [20 * 1000, 'now'],
    [5 * MIN, '5m ago'],
    [3 * 60 * MIN, '3h ago'],
    [3 * DAY, '3d ago'],
    [15 * DAY, '2w ago'],
    [100 * DAY, '3mo ago'],
    [800 * DAY, '2y ago'],
    [-2 * 60 * MIN, 'in 2h'],
  ])('%d ms back reads as %s', (back, label) => {
    expect(agoLabel(now - back, now)).toBe(label);
  });
});

describe('sessionFolds', () => {
  it('folds only once it saves more than the leaf it adds', () => {
    expect(sessionFolds(8)).toBe(false);
    expect(sessionFolds(10)).toBe(false);
    expect(sessionFolds(11)).toBe(true);
  });
});

describe('sources', () => {
  it('leaves a change with no source out of the list', () => {
    const [, sitting] = changeSessions([
      GENESIS,
      ev(1, '2026-07-05T18:00:00Z', [{ name: 'Island', quantity: 1 }], { source: null }),
    ]);
    expect(sitting.sources).toEqual([]);
  });
});
