/**
 * A deck's change history folded into sittings, for a timeline to draw.
 *
 * One evening of tuning is a dozen recorded changes a few minutes apart; as
 * a timeline that reads as noise. A session is a run of changes where each
 * one landed within `gapMs` of the one before it (an hour by default), shown
 * as ONE node carrying the run's NET effect: a card added and cut again in
 * the same sitting never shows, and a card cut twice shows once with its
 * total. The change with `seq` 0 is the deck's creation: always its own
 * session, the root of the tree, and its deltas are the starting list.
 *
 * Chaining is neighbour to neighbour, so a sitting can run longer than the
 * gap as long as no pause inside it does. A change whose time cannot be read
 * never merges: without a time there is no "close together".
 */

/** One card of one change: how many copies came in (positive) or went out. */
export interface DeckChangeDelta {
  name: string;
  /** Signed: `1` adds a copy, `-2` cuts two. */
  quantity: number;
}

/** One recorded change to a deck. */
export interface DeckChange {
  /** Position in the deck's history. 0 is the deck's creation. */
  seq: number;
  /** When it happened: an ISO string, epoch milliseconds or a `Date`. */
  at: string | number | Date;
  deltas: readonly DeckChangeDelta[];
  /** Who or what made the change (`manual`, `import`…); a timeline shows it
   *  as a chip. */
  source?: string | null;
  /** What sort of change it was (`swap`, `import`, `fork`…). */
  kind?: string | null;
  /** Why, in the words of whoever made it. */
  reasoning?: string | null;
  /** The commander before and after; equal or absent when it did not move. */
  commanderFrom?: string | null;
  commanderTo?: string | null;
}

/** A card with how many copies a session moved; the side carries the sign. */
export interface CardChange {
  name: string;
  /** Always positive. */
  quantity: number;
}

export interface ChangeSession<E extends DeckChange = DeckChange> {
  /** Stable across refetches: the first change's seq. */
  key: string;
  /** The changes folded in, oldest first. One for an unmerged session. */
  events: E[];
  firstSeq: number;
  lastSeq: number;
  /** Times of the first and last change in epoch milliseconds (equal for
   *  one change); `null` when the time could not be read. */
  startedAt: number | null;
  endedAt: number | null;
  /** True for the seq-0 root; its `added` is the starting list. */
  isGenesis: boolean;
  /** Distinct sources, in order of first appearance. */
  sources: string[];
  /** Net cards in and out over the session, alphabetical. */
  added: CardChange[];
  removed: CardChange[];
  /** Net commander move; equal when the session left it where it was. */
  commanderFrom: string | null;
  commanderTo: string | null;
  /** Distinct non-empty reasonings, oldest first. */
  reasonings: string[];
  /** Cards in the deck once the session's last change had landed. */
  cardCountAfter: number;
}

/** Changes closer together than this are one sitting. */
export const SESSION_GAP_MS: number = 60 * 60 * 1000;

/**
 * A change's time in epoch milliseconds, or `null` when it cannot be read.
 * Accepts Postgres' `"2026-07-05 18:00:00+00:00"` as well as ISO strings:
 * the space trips Safari's date parser.
 */
export function changeTime(at: string | number | Date | null | undefined): number | null {
  if (at == null) return null;
  const ms =
    at instanceof Date
      ? at.getTime()
      : typeof at === 'number'
        ? at
        : new Date(at.replace(' ', 'T')).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function sumQuantity(changes: readonly CardChange[]): number {
  return changes.reduce((n, c) => n + c.quantity, 0);
}

/** Does `ev` belong to the sitting whose latest change is `prev`? */
function sameSitting(prev: DeckChange, ev: DeckChange, gapMs: number): boolean {
  if (prev.seq === 0) return false;
  const a = changeTime(prev.at);
  const b = changeTime(ev.at);
  if (a == null || b == null) return false;
  // Absolute: a skewed clock can put a later seq slightly earlier.
  return Math.abs(b - a) <= gapMs;
}

function buildSession<E extends DeckChange>(events: E[], cardCountAfter: number): ChangeSession<E> {
  const first = events[0]!;
  const last = events[events.length - 1]!;

  const net = new Map<string, number>();
  const sources: string[] = [];
  const reasonings: string[] = [];
  let commanderFrom: string | null = null;
  let commanderTo: string | null = null;
  let commanderSeen = false;

  for (const ev of events) {
    for (const d of ev.deltas) net.set(d.name, (net.get(d.name) ?? 0) + d.quantity);
    if (ev.source && !sources.includes(ev.source)) sources.push(ev.source);
    const reasoning = ev.reasoning?.trim();
    if (reasoning && !reasonings.includes(reasoning)) reasonings.push(reasoning);
    const from = ev.commanderFrom ?? null;
    const to = ev.commanderTo ?? null;
    if (from !== to || (ev.seq === 0 && to)) {
      if (!commanderSeen) commanderFrom = from;
      commanderTo = to;
      commanderSeen = true;
    }
  }

  const added: CardChange[] = [];
  const removed: CardChange[] = [];
  for (const [name, quantity] of net) {
    if (quantity > 0) added.push({ name, quantity });
    else if (quantity < 0) removed.push({ name, quantity: -quantity });
  }
  const byName = (a: CardChange, b: CardChange) => a.name.localeCompare(b.name);

  return {
    key: String(first.seq),
    events,
    firstSeq: first.seq,
    lastSeq: last.seq,
    startedAt: changeTime(first.at),
    endedAt: changeTime(last.at),
    isGenesis: first.seq === 0,
    sources,
    added: added.sort(byName),
    removed: removed.sort(byName),
    commanderFrom,
    commanderTo,
    reasonings,
    cardCountAfter,
  };
}

/**
 * Changes grouped into sessions, oldest first. Pure: the same changes always
 * give the same sessions, whatever order they arrive in.
 *
 *   changeSessions([
 *     { seq: 0, at: '2026-07-01T12:00:00Z', deltas: [{ name: 'Island', quantity: 30 }] },
 *     { seq: 1, at: '2026-07-05T18:00:00Z', deltas: [{ name: 'Island', quantity: -1 }, { name: 'Ponder', quantity: 1 }] },
 *     { seq: 2, at: '2026-07-05T18:20:00Z', deltas: [{ name: 'Island', quantity: -1 }, { name: 'Opt', quantity: 1 }] },
 *   ]);
 *   // [{ key: '0', isGenesis: true, … },
 *   //  { key: '1', firstSeq: 1, lastSeq: 2, removed: [{ name: 'Island', quantity: 2 }], added: [Opt, Ponder], … }]
 */
export function changeSessions<E extends DeckChange>(
  events: readonly E[],
  gapMs: number = SESSION_GAP_MS,
): ChangeSession<E>[] {
  const sorted = [...events].sort((a, b) => a.seq - b.seq);
  const sessions: ChangeSession<E>[] = [];

  // Running deck size, so each session can say how big the deck was after it.
  const counts = new Map<string, number>();
  let total = 0;
  let run: E[] = [];

  const flush = () => {
    if (run.length > 0) sessions.push(buildSession(run, total));
    run = [];
  };

  for (const ev of sorted) {
    if (run.length > 0 && !sameSitting(run[run.length - 1]!, ev, gapMs)) flush();
    run.push(ev);
    for (const d of ev.deltas) {
      const before = counts.get(d.name) ?? 0;
      const after = Math.max(0, before + d.quantity);
      counts.set(d.name, after);
      total += after - before;
    }
  }
  flush();
  return sessions;
}

/** Milliseconds from a session's first change to its last; 0 if unreadable. */
export function sessionSpanMs(session: ChangeSession): number {
  if (session.startedAt == null || session.endedAt == null) return 0;
  return Math.abs(session.endedAt - session.startedAt);
}

/** Milliseconds between the end of `older` and the start of `newer`; 0 if
 *  either is unreadable. */
export function sessionGapMs(older: ChangeSession, newer: ChangeSession): number {
  if (older.endedAt == null || newer.startedAt == null) return 0;
  return Math.max(0, newer.startedAt - older.endedAt);
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** A length of time: "40 min", "3 hours", "5 days", "2 weeks", "4 months",
 *  "1 year". */
export function durationLabel(ms: number): string {
  if (ms < MINUTE) return 'under a minute';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min`;
  if (ms < DAY) return plural(Math.floor(ms / HOUR), 'hour');
  const days = Math.floor(ms / DAY);
  if (days < 14) return plural(days, 'day');
  if (days < 60) return plural(Math.floor(days / 7), 'week');
  if (days < 365) return plural(Math.floor(days / 30), 'month');
  return plural(Math.floor(days / 365), 'year');
}

function shortSpan(ms: number): string {
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)}m`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h`;
  const days = Math.floor(ms / DAY);
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}w`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${Math.floor(days / 365)}y`;
}

/**
 * How long ago a moment was, for scanning: "now", "5m ago", "2h ago",
 * "3d ago", "2w ago", "4mo ago", "1y ago"; "in 2h" for one still to come.
 * `now` is a parameter so the answer can be pinned in a test or a
 * server render.
 */
export function agoLabel(ms: number, now: number = Date.now()): string {
  const delta = now - ms;
  if (delta < -MINUTE) return `in ${shortSpan(-delta)}`;
  if (delta < MINUTE) return 'now';
  return `${shortSpan(delta)} ago`;
}

/**
 * What a session did, in a few words: the node's title. Counts are copies,
 * so cutting two Forests is "Cut 2 cards".
 */
export function sessionTitle(session: ChangeSession): string {
  if (session.isGenesis) {
    return session.events[0]?.kind === 'fork' ? 'Forked' : 'Deck created';
  }
  const inCount = sumQuantity(session.added);
  const outCount = sumQuantity(session.removed);
  if (inCount > 0 && outCount > 0) {
    return inCount === outCount
      ? `Swapped ${plural(inCount, 'card')}`
      : `${inCount} in, ${outCount} out`;
  }
  if (inCount > 0) return `Added ${plural(inCount, 'card')}`;
  if (outCount > 0) return `Cut ${plural(outCount, 'card')}`;
  return session.commanderFrom !== session.commanderTo ? 'New commander' : 'No net change';
}

/** More cards than this on one side of a node fold behind a "N more" leaf. */
export const SESSION_LEAF_CAP: number = 8;

/** Is a side of `count` cards long enough to fold? Folding two leaves away
 *  to add the "more" leaf saves nothing, hence the slack. */
export function sessionFolds(count: number): boolean {
  return count > SESSION_LEAF_CAP + 2;
}

/**
 * Rows a session takes on screen before anything is unfolded: its title and
 * its when-line, then a row per card (a folded side is its cap plus the
 * "more" leaf). A measure of height that needs no layout.
 */
export function sessionRows(session: ChangeSession): number {
  if (session.isGenesis) return 2;
  const side = (count: number) => (sessionFolds(count) ? SESSION_LEAF_CAP + 1 : count);
  return 2 + side(session.added.length) + side(session.removed.length);
}

/** About a screen of tree: what a history opens on. */
export const SESSION_ROW_BUDGET: number = 12;

/**
 * How many of the newest sessions a history opens on. Takes them newest
 * first while they fit `rowBudget`, so a few small sittings all show and one
 * big import does not push the page out. Always at least one, however big;
 * and when only one would be left over it is taken too, since hiding a
 * single node behind a button saves nothing.
 */
export function recentSessionCount(
  newestFirst: readonly ChangeSession[],
  rowBudget: number = SESSION_ROW_BUDGET,
): number {
  let rows = 0;
  let count = 0;
  for (const session of newestFirst) {
    rows += sessionRows(session);
    if (count > 0 && rows > rowBudget) break;
    count += 1;
  }
  return newestFirst.length - count === 1 ? newestFirst.length : count;
}
