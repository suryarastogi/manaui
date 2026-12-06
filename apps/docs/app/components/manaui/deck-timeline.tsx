'use client';

/**
 * A deck's history as a tree: a trunk through time, a node per sitting, and
 * a branch per card that came in or went out.
 *
 * Phone job: "show me (or the person next to me) how this deck got here:
 * what came in, what went out, and roughly when; tap a card to see it."
 *
 *   Primary      the cards in and out, and what the sitting did (the title)
 *   Secondary    when, how big the deck was afterwards, who made the change,
 *                the reasoning
 *   Rare         the single edits a sitting was merged from (behind "N edits")
 *   Bookkeeping  version numbers (wide layout only)
 *
 * Changes that landed within an hour of each other are one node showing
 * their net effect (`changeSessions` in @manaui/core). Newest at the top,
 * the deck's creation at the root. It opens on about a screen of the newest
 * sittings; "Load full history" under them brings in the rest of the trunk.
 * The space between two nodes grows with the time between them, and a pause
 * of a day or more is dashed and labelled.
 *
 * One markup, two densities, switched on the width of the `timeline`
 * container this component owns:
 *   - wide: the trunk runs down the middle. Cuts branch left, adds branch
 *     right, so a swap reads across the trunk; the date sits left of the
 *     node and the title right of it. Rows are 20px for scanning.
 *   - narrow: the trunk runs down the left edge and both branches hang to
 *     its right, adds first. A card is a thumb-height tile, the whole tile
 *     opens the card, and its art shows once the card is in hand.
 *
 * The mirror is `direction: rtl` on the cut branch with logical properties
 * (`ps-*`, `border-s`, `start-*`) for every connector, so there is one set
 * of branch classes rather than a left and a right copy.
 *
 *   <DeckTimeline events={changes} cards={deckCardsByName} resolveCard={fetchCardByName} />
 */
import * as React from 'react';
import {
  type Card,
  type CardChange,
  type ChangeSession,
  type DeckChange,
  SESSION_LEAF_CAP,
  agoLabel,
  cardArt,
  changeSessions,
  changeTime,
  durationLabel,
  recentSessionCount,
  sessionFolds,
  sessionGapMs,
  sessionSpanMs,
  sessionTitle,
} from '@manaui/core';
import { ChevronDownIcon } from 'lucide-react';

import { CardHover } from '@/components/manaui/card-hover';
import { cn } from '@/lib/utils';

/** How a change's `source` reads on its chip. */
export interface TimelineSource {
  /** Chip text; defaults to the source with its underscores as spaces. */
  label?: string;
  /** Chip colours, e.g. `bg-sky-500/15 text-sky-700 dark:text-sky-300`. */
  className?: string;
}

// ------------------------------------------------------------- the cards ---

interface TimelineCardsValue {
  cards: Readonly<Record<string, Card>> | undefined;
  /** Resolves a name once per timeline; null without a `resolveCard`. */
  resolve: ((name: string) => Promise<Card | null>) | null;
  sources: Readonly<Record<string, TimelineSource>> | undefined;
}

const TimelineContext = React.createContext<TimelineCardsValue>({
  cards: undefined,
  resolve: null,
  sources: undefined,
});

/**
 * The card behind a name. One the caller already holds costs nothing; any
 * other is resolved on the first sign of intent (`arm`), so a long history
 * makes no requests until someone looks.
 */
function useTimelineCard(name: string): {
  card: Card | null;
  loading: boolean;
  /** Nothing to preview, now or later: draw the name as plain text. */
  plain: boolean;
  arm: () => void;
} {
  const { cards, resolve } = React.useContext(TimelineContext);
  const inHand = cards?.[name];
  const [armed, setArmed] = React.useState(false);
  // undefined: not asked or not back yet. null: asked, and there is no card.
  const [resolved, setResolved] = React.useState<Card | null | undefined>(undefined);
  const wanted = armed && !inHand && !!resolve;

  React.useEffect(() => {
    if (!wanted || !resolve) return;
    let live = true;
    resolve(name).then(
      (card) => {
        if (live) setResolved(card);
      },
      () => {
        if (live) setResolved(null);
      },
    );
    return () => {
      live = false;
    };
  }, [wanted, resolve, name]);

  const arm = React.useCallback(() => setArmed(true), []);
  return {
    card: inHand ?? resolved ?? null,
    // Live before it is asked for too, so the first hover opens the preview.
    loading: !inHand && !!resolve && resolved === undefined,
    plain: !inHand && (!resolve || resolved === null),
    arm,
  };
}

/** A card name in running text: dotted underline and a preview, resolved on
 *  intent. Plain text when there is no card to show. */
function TimelineCardName({ name, className }: { name: string; className?: string }) {
  const { card, loading, plain, arm } = useTimelineCard(name);
  if (plain) return <span className={className}>{name}</span>;
  return (
    <span className="inline-flex min-w-0" onPointerEnter={arm} onFocusCapture={arm}>
      <CardHover card={card} loading={loading}>
        <span
          className={cn(
            'min-w-0 truncate underline decoration-muted-foreground/50 decoration-dotted underline-offset-3',
            className,
          )}
        >
          {name}
        </span>
      </CardHover>
    </span>
  );
}

// ----------------------------------------------------------------- labels ---

/** What kind of change a single edit was. Anything else reads as its own
 *  name, capitalised. */
const KIND_LABEL: Record<string, string> = {
  create: 'Deck created',
  genesis: 'Deck created',
  add: 'Add',
  remove: 'Cut',
  cut: 'Cut',
  change_commander: 'Commander change',
  commander_change: 'Commander change',
  fork: 'Forked',
};

function kindLabel(kind: string | null | undefined): string {
  if (!kind) return 'Edit';
  const known = KIND_LABEL[kind];
  if (known) return known;
  const words = kind.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function SourceChip({ source }: { source: string }) {
  const { sources } = React.useContext(TimelineContext);
  const known = sources?.[source];
  return (
    <span
      className={cn(
        'rounded px-1 py-px text-[10px] @max-lg/timeline:px-1.5 @max-lg/timeline:py-0.5 @max-lg/timeline:text-xs',
        known?.className ?? 'bg-muted text-muted-foreground',
      )}
      data-testid="timeline-source"
    >
      {known?.label ?? source.replaceAll('_', ' ')}
    </span>
  );
}

/** "12 Nov", with the year once it is not this one. */
function dayLabel(ms: number): string {
  const date = new Date(ms);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

function absoluteTime(ms: number | null): string {
  return ms == null ? '' : new Date(ms).toLocaleString();
}

function cardsLabel(count: number): string {
  return count === 0 ? 'empty' : `${count} card${count === 1 ? '' : 's'}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Trunk length between two nodes for the time between them. Under a day is
 * plain breathing room; from a day up it grows with the log of the pause, so
 * a week and a year are both visibly longer without a year taking the page.
 */
function gapHeightPx(ms: number): number {
  if (ms < DAY_MS) return 12;
  return Math.round(Math.min(56, 22 + 5 * Math.log2(ms / DAY_MS)));
}

/** The trunk's column and the branches' beside it, in both densities. */
const NODE_GRID =
  'grid grid-cols-[1.25rem_minmax(0,1fr)] @lg/timeline:grid-cols-[minmax(0,1fr)_1.25rem_minmax(0,1fr)]';

// --------------------------------------------------------------- the tree ---

export function DeckTimeline({
  events,
  cards,
  resolveCard,
  sources,
  gapMs,
  empty = 'Nothing has changed yet. Edits to this deck will branch off here.',
  className,
  ...props
}: {
  /** The deck's recorded changes, in any order. `seq` 0 is its creation. */
  events: readonly DeckChange[];
  /** Cards already in hand, by name (the deck's own, usually): their art and
   *  previews cost no request. */
  cards?: Readonly<Record<string, Card>>;
  /** Fetches a card that is not in `cards`. Called at most once per name,
   *  and only when someone points at it. */
  resolveCard?: (name: string) => Promise<Card | null | undefined>;
  /** Labels and colours for the source chips, by `source`. */
  sources?: Readonly<Record<string, TimelineSource>>;
  /** Changes closer together than this are one node. Default: an hour. */
  gapMs?: number;
  /** What to say when there is no history. */
  empty?: React.ReactNode;
} & Omit<React.ComponentProps<'div'>, 'children'>) {
  const sessions = React.useMemo(
    () => changeSessions(events, gapMs).reverse(),
    [events, gapMs],
  );
  // Opens on about a screen of the newest sittings: what changed lately is
  // why most people open this. The rest of the trunk is one press away.
  const recent = React.useMemo(() => recentSessionCount(sessions), [sessions]);
  const [full, setFull] = React.useState(false);

  // One answer per name for the whole tree, whichever leaf asks first. The
  // resolver is read through a ref so an inline function does not re-arm
  // every leaf on each render.
  const resolver = React.useRef(resolveCard);
  React.useEffect(() => {
    resolver.current = resolveCard;
  });
  const asked = React.useRef(new Map<string, Promise<Card | null>>());
  const canResolve = !!resolveCard;
  const context = React.useMemo<TimelineCardsValue>(
    () => ({
      cards,
      sources,
      resolve: canResolve
        ? (name) => {
            const hit = asked.current.get(name);
            if (hit) return hit;
            const asking = Promise.resolve()
              .then(() => resolver.current?.(name))
              .then((card) => card ?? null);
            asked.current.set(name, asking);
            // A failure is not an answer: the next tree to ask may try again.
            asking.catch(() => asked.current.delete(name));
            return asking;
          }
        : null,
    }),
    [cards, sources, canResolve],
  );

  const truncatable = recent < sessions.length;
  const shown = truncatable && !full ? sessions.slice(0, recent) : sessions;
  const hidden = sessions.length - shown.length;

  return (
    <div className={cn('@container/timeline', className)} {...props}>
      <TimelineContext.Provider value={context}>
        {sessions.length === 0 ? (
          <p
            className="text-xs text-muted-foreground @max-lg/timeline:text-sm"
            data-testid="deck-timeline-empty"
          >
            {empty}
          </p>
        ) : (
          <div className="flex flex-col">
            <ol aria-label="Deck timeline" className="flex flex-col" data-testid="deck-timeline">
              {shown.map((session, i) => (
                <SessionNode
                  key={session.key}
                  session={session}
                  // The real neighbour even when it is not shown: the trunk
                  // then runs on below the last node, into the button.
                  older={sessions[i + 1]}
                  isNewest={i === 0}
                  index={i}
                />
              ))}
            </ol>
            {truncatable ? (
              <div className={NODE_GRID}>
                {full ? null : (
                  // The trunk carries on, unseen: a dashed stub into the button.
                  <span
                    aria-hidden
                    className="col-start-1 h-3 justify-self-center border-l-2 border-dashed border-border @lg/timeline:col-start-2"
                  />
                )}
                <div className={cn('col-span-full flex @lg/timeline:justify-center', full && 'pt-3')}>
                  <button
                    type="button"
                    onClick={() => setFull((v) => !v)}
                    aria-expanded={full}
                    className={cn(
                      'inline-flex h-8 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 @max-lg/timeline:min-h-11 @max-lg/timeline:w-full @max-lg/timeline:text-sm',
                      full ? 'border-transparent' : 'bg-background',
                    )}
                    data-testid="deck-timeline-toggle"
                  >
                    {full ? (
                      'Show recent only'
                    ) : (
                      <>
                        Load full history
                        <span className="font-normal text-muted-foreground">
                          {hidden} earlier {hidden === 1 ? 'change' : 'changes'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </TimelineContext.Provider>
    </div>
  );
}

/** The tree's shape while the history loads, so nothing jumps when it lands. */
export function DeckTimelineSkeleton({ className, ...props }: React.ComponentProps<'div'>) {
  const bone = 'animate-pulse rounded-md bg-muted';
  return (
    <div
      role="status"
      aria-label="Loading history"
      className={cn('@container/timeline', className)}
      data-testid="deck-timeline-loading"
      {...props}
    >
      <div className="flex flex-col gap-4">
        {['w-2/5', 'w-1/2', 'w-1/3'].map((width) => (
          <div key={width} className={cn(NODE_GRID, 'items-center gap-y-1.5')}>
            <span
              className={cn(
                bone,
                'col-start-1 size-2.5 justify-self-center rounded-full @lg/timeline:col-start-2',
              )}
            />
            <span
              className={cn(
                bone,
                'col-start-2 ms-[0.5rem] h-4 @lg/timeline:col-start-3 @max-lg/timeline:h-5',
                width,
              )}
            />
            <span
              className={cn(
                bone,
                'col-start-2 ms-[0.5rem] h-5 w-4/5 @lg/timeline:col-start-3 @max-lg/timeline:h-11 @max-lg/timeline:w-full',
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function SessionNode({
  session,
  older,
  isNewest,
  index,
}: {
  session: ChangeSession;
  /** The session before this one in time (the next node down), if any. */
  older: ChangeSession | undefined;
  isNewest: boolean;
  index: number;
}) {
  const merged = session.events.length > 1;
  const gapMs = older ? sessionGapMs(older, session) : 0;
  const gapPx = older ? gapHeightPx(gapMs) : 0;
  const longGap = gapMs >= DAY_MS;
  const commanderMoved = session.commanderFrom !== session.commanderTo;
  const showLimbs = !session.isGenesis;

  return (
    // Nodes arrive top-down each time the tree mounts; the tail of a long
    // history lands together (delay capped).
    <li
      className={cn(
        NODE_GRID,
        '[--node-y:10px] @max-lg/timeline:[--node-y:14px]',
        'fill-mode-backwards duration-300 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1',
      )}
      style={
        {
          '--gap-h': `${gapPx}px`,
          animationDelay: `${Math.min(index, 10) * 40}ms`,
        } as React.CSSProperties
      }
      data-testid={`timeline-session-${session.key}`}
      data-merged={merged ? session.events.length : undefined}
    >
      {/* The trunk: solid through the node, dashed across a long pause. */}
      <div
        aria-hidden
        className="relative col-start-1 row-span-6 row-start-1 @lg/timeline:col-start-2"
      >
        {isNewest ? null : (
          <span className="absolute top-0 left-1/2 h-(--node-y) w-0.5 -translate-x-1/2 bg-border" />
        )}
        {older ? (
          <>
            <span className="absolute top-(--node-y) bottom-(--gap-h) left-1/2 w-0.5 -translate-x-1/2 bg-border" />
            <span
              className={cn(
                'absolute bottom-0 left-1/2 h-(--gap-h) -translate-x-1/2',
                longGap ? 'border-l-2 border-dashed border-border' : 'w-0.5 bg-border',
              )}
            />
          </>
        ) : null}
        <span
          className={cn(
            'absolute top-(--node-y) left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full',
            session.isGenesis
              ? 'size-3 bg-foreground/70 ring-2 ring-background'
              : 'size-2.5 border-2 border-foreground/60 bg-background',
          )}
        />
      </div>

      {/* Title: what the sitting did, and who did it. */}
      <div className="col-start-2 row-start-1 min-w-0 ps-2 @lg/timeline:col-start-3">
        <div className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-0.5 @max-lg/timeline:min-h-7">
          <span className="text-xs font-medium text-foreground @max-lg/timeline:text-base">
            {sessionTitle(session)}
          </span>
          {session.sources.map((source) => (
            <SourceChip key={source} source={source} />
          ))}
        </div>
        {commanderMoved && (session.commanderFrom || session.commanderTo) ? (
          <p className="flex min-w-0 flex-wrap gap-x-1 text-xs text-muted-foreground @max-lg/timeline:text-sm">
            Commander:{' '}
            {session.isGenesis ? null : (
              <>
                {session.commanderFrom ? <TimelineCardName name={session.commanderFrom} /> : '—'}
                <span aria-hidden>→</span>
              </>
            )}
            {session.commanderTo ? <TimelineCardName name={session.commanderTo} /> : '—'}
          </p>
        ) : null}
      </div>

      {/* When, and where it left the deck. Left of the node when wide. */}
      <p className="col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-1.5 ps-2 text-xs text-muted-foreground @lg/timeline:col-start-1 @lg/timeline:row-start-1 @lg/timeline:min-h-5 @lg/timeline:content-start @lg/timeline:justify-end @lg/timeline:ps-0 @lg/timeline:pe-2 @max-lg/timeline:text-sm">
        {session.endedAt != null ? (
          <>
            {/* The reader's own locale and clock: a server render may differ. */}
            <span
              suppressHydrationWarning
              title={
                merged
                  ? `${absoluteTime(session.startedAt)} – ${absoluteTime(session.endedAt)}`
                  : absoluteTime(session.endedAt)
              }
            >
              {dayLabel(session.endedAt)}
            </span>
            <span aria-hidden>·</span>
            <span suppressHydrationWarning className="text-muted-foreground/70">
              {agoLabel(session.endedAt)}
            </span>
            <span aria-hidden>·</span>
          </>
        ) : null}
        <span>{cardsLabel(session.cardCountAfter)}</span>
        <span aria-hidden className="@max-lg/timeline:hidden">
          ·
        </span>
        <span className="@max-lg/timeline:hidden">
          {session.firstSeq === session.lastSeq
            ? `v${session.lastSeq}`
            : `v${session.firstSeq}–v${session.lastSeq}`}
        </span>
      </p>

      {showLimbs && session.added.length > 0 ? (
        <Limb
          side="in"
          changes={session.added}
          className="col-start-2 row-start-3 @lg/timeline:col-start-3 @lg/timeline:row-start-2"
        />
      ) : null}
      {showLimbs && session.removed.length > 0 ? (
        <Limb
          side="out"
          changes={session.removed}
          className="col-start-2 row-start-4 @lg/timeline:col-start-1 @lg/timeline:row-start-2 @lg/timeline:[direction:rtl]"
        />
      ) : null}

      <SessionNotes
        session={session}
        className="col-start-2 row-start-5 ps-2 @lg/timeline:col-start-3 @lg/timeline:row-start-3"
      />

      {older ? (
        <div
          className="col-start-2 row-start-6 flex h-(--gap-h) items-center ps-2 text-[11px] text-muted-foreground/70 @lg/timeline:col-start-3 @lg/timeline:row-start-4 @max-lg/timeline:text-xs"
          data-testid="timeline-gap"
        >
          {longGap ? durationLabel(gapMs) : null}
        </div>
      ) : null}
    </li>
  );
}

// ------------------------------------------------------------ the branches ---

// Every connector of a branch in one colour. Literal class names: Tailwind
// only ships classes it can read whole.
const LIMB_TONE = {
  in: {
    stem: 'before:border-emerald-500/60',
    leaf: 'before:border-emerald-500/60 after:border-emerald-500/60',
    sign: 'text-emerald-600 dark:text-emerald-300',
    name: 'decoration-emerald-600/50 @lg/timeline:text-emerald-700 @lg/timeline:dark:text-emerald-300',
    label: 'Added',
  },
  out: {
    stem: 'before:border-red-500/60',
    leaf: 'before:border-red-500/60 after:border-red-500/60',
    sign: 'text-red-600 dark:text-red-400',
    name: 'decoration-red-600/50 @lg/timeline:text-red-700 @lg/timeline:dark:text-red-400',
    label: 'Cut',
  },
} as const;

// A leaf hangs off its branch by a rounded elbow (`before`: the upper half
// of the row) and the branch carries on to the next leaf (`after`: the lower
// half, absent on the last). Halves, so the branch stops at its last leaf;
// the lower one starts a corner's radius early so the elbow leaves no gap.
const LEAF_CONNECTOR =
  'relative ps-3.5 before:absolute before:start-0 before:top-0 before:h-1/2 before:w-2.5 before:rounded-es-md before:border-s before:border-b ' +
  'after:absolute after:start-0 after:top-[calc(50%-6px)] after:bottom-0 after:border-s last:after:hidden ' +
  '@max-lg/timeline:py-[3px]';

function Limb({
  side,
  changes,
  className,
}: {
  side: 'in' | 'out';
  changes: CardChange[];
  className?: string;
}) {
  const tone = LIMB_TONE[side];
  const [showAll, setShowAll] = React.useState(false);
  const foldable = sessionFolds(changes.length);
  const shown = foldable && !showAll ? changes.slice(0, SESSION_LEAF_CAP) : changes;

  return (
    <ul
      aria-label={tone.label}
      className={cn(
        // The stem: out of the trunk's centre line, round the corner, down
        // into the first leaf. 18px back = this list's margin + half a trunk.
        'relative ms-[0.5rem] min-w-0 pt-2 text-xs before:absolute before:-start-[18px] before:top-0 before:h-2 before:w-[19px] before:rounded-se-lg before:border-t before:border-e',
        tone.stem,
        className,
      )}
      data-testid={`timeline-limb-${side}`}
    >
      {shown.map((change) => (
        <Leaf key={change.name} side={side} change={change} />
      ))}
      {foldable ? (
        <li className={cn(LEAF_CONNECTOR, tone.leaf)}>
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            className="flex min-h-5 items-center rounded-sm text-muted-foreground outline-none [direction:ltr] hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 @max-lg/timeline:min-h-11 @max-lg/timeline:w-full @max-lg/timeline:rounded-lg @max-lg/timeline:border @max-lg/timeline:border-dashed @max-lg/timeline:px-3 @max-lg/timeline:text-sm @max-lg/timeline:active:bg-muted"
            data-testid={`timeline-limb-${side}-more`}
          >
            {showAll ? 'Show fewer' : `${changes.length - SESSION_LEAF_CAP} more`}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

function Leaf({ side, change }: { side: 'in' | 'out'; change: CardChange }) {
  const tone = LIMB_TONE[side];
  const { card, loading, plain, arm } = useTimelineCard(change.name);
  const art = cardArt(card);
  const [artBroken, setArtBroken] = React.useState(false);

  return (
    <li
      className={cn(LEAF_CONNECTOR, tone.leaf)}
      onPointerEnter={arm}
      onFocusCapture={arm}
      data-testid="timeline-leaf"
    >
      <div className="relative flex min-h-5 min-w-0 items-center @max-lg/timeline:min-h-11 @max-lg/timeline:items-stretch @max-lg/timeline:overflow-hidden @max-lg/timeline:rounded-lg @max-lg/timeline:border @max-lg/timeline:bg-card @max-lg/timeline:px-3 @max-lg/timeline:transition-colors @max-lg/timeline:active:bg-muted">
        {art && !artBroken ? (
          // Decorative, narrow-only: `hidden` + lazy means the wide layout
          // never fetches it. The mask fades the art out toward the name.
          <img
            src={art}
            alt=""
            aria-hidden
            loading="lazy"
            decoding="async"
            onError={() => setArtBroken(true)}
            className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-3/5 [mask-image:linear-gradient(to_right,transparent,black_80%)] object-cover object-[50%_28%] opacity-55 @max-lg/timeline:block"
            data-testid="timeline-leaf-art"
          />
        ) : null}
        <CardHover
          card={card}
          loading={loading}
          className="@max-lg/timeline:flex @max-lg/timeline:w-full @max-lg/timeline:items-stretch @max-lg/timeline:pe-[22%]"
        >
          {/* Narrow: the name's `after` covers the tile, so the whole tile
              is the card's tap target. */}
          <span className="flex min-w-0 items-baseline gap-1 [direction:ltr] @max-lg/timeline:items-center @max-lg/timeline:gap-1.5 @max-lg/timeline:after:absolute @max-lg/timeline:after:inset-0">
            <span
              className={cn(
                'shrink-0 tabular-nums @max-lg/timeline:text-base @max-lg/timeline:font-medium',
                tone.sign,
              )}
            >
              {side === 'in' ? '+' : '−'}
              {change.quantity > 1 ? change.quantity : ''}
            </span>
            <span
              className={cn(
                'min-w-0 truncate @max-lg/timeline:text-base @max-lg/timeline:font-medium @max-lg/timeline:text-foreground @max-lg/timeline:no-underline',
                tone.name,
                !plain && 'underline decoration-dotted underline-offset-3',
              )}
            >
              {change.name}
            </span>
          </span>
        </CardHover>
      </div>
    </li>
  );
}

// ------------------------------------------------- reasoning and the edits ---

function SessionNotes({ session, className }: { session: ChangeSession; className?: string }) {
  const merged = session.events.length > 1;
  const [open, setOpen] = React.useState(false);
  // One reason for the whole sitting is worth a line on the node. Several
  // belong to their own edits, one tap away.
  const reasoning = session.reasonings.length === 1 ? session.reasonings[0] : null;
  if (!merged && !reasoning) return null;

  return (
    <div className={cn('min-w-0 pt-1 text-xs', className)}>
      {reasoning ? (
        <p className="text-muted-foreground/80 italic @max-lg/timeline:text-sm">“{reasoning}”</p>
      ) : null}
      {merged ? (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="group/edits -ms-[0.25rem] flex min-h-5 items-center gap-0.5 rounded-sm px-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 @max-lg/timeline:min-h-9 @max-lg/timeline:text-sm"
            data-testid="timeline-session-edits"
          >
            <ChevronDownIcon
              aria-hidden
              className="size-3 -rotate-90 transition-transform group-aria-expanded/edits:rotate-0"
            />
            {session.events.length} edits over {durationLabel(sessionSpanMs(session))}
          </button>
          {open ? (
            <ol className="mt-1.5 mb-1 ml-1 flex flex-col gap-2.5 border-l border-border/60 pl-3.5">
              {[...session.events].reverse().map((ev) => (
                <ChangeRow key={ev.seq} ev={ev} />
              ))}
            </ol>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/** One change as recorded: the unmerged view of a sitting. */
function ChangeRow({ ev }: { ev: DeckChange }) {
  const adds = ev.deltas.filter((d) => d.quantity > 0);
  const cuts = ev.deltas.filter((d) => d.quantity < 0);
  const at = changeTime(ev.at);
  const from = ev.commanderFrom ?? null;
  const to = ev.commanderTo ?? null;

  return (
    <li className="relative text-xs" data-testid={`timeline-change-${ev.seq}`}>
      <span
        aria-hidden
        className="absolute top-1 -left-[19.5px] size-2 rounded-full border border-border bg-background"
      />
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-medium text-foreground">{kindLabel(ev.kind)}</span>
        {ev.source ? <SourceChip source={ev.source} /> : null}
        <span className="text-muted-foreground">v{ev.seq}</span>
        {at != null ? (
          <span
            suppressHydrationWarning
            title={absoluteTime(at)}
            className="text-muted-foreground/70"
          >
            {agoLabel(at)}
          </span>
        ) : null}
      </div>

      {from !== to && (from || to) ? (
        <p className="mt-0.5 flex min-w-0 flex-wrap gap-x-1 text-muted-foreground">
          Commander:{' '}
          {from ? <TimelineCardName name={from} /> : '—'}
          <span aria-hidden>→</span>
          {to ? <TimelineCardName name={to} /> : '—'}
        </p>
      ) : null}
      {adds.length > 0 || cuts.length > 0 ? (
        <p className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
          {adds.map((d) => (
            <span
              key={`+${d.name}`}
              className="inline-flex max-w-full text-emerald-600 dark:text-emerald-300"
            >
              +{d.quantity > 1 ? `${d.quantity} ` : ''}
              <TimelineCardName name={d.name} className="decoration-emerald-600/50" />
            </span>
          ))}
          {cuts.map((d) => (
            <span
              key={`-${d.name}`}
              className="inline-flex max-w-full text-red-600 dark:text-red-400"
            >
              −{d.quantity < -1 ? `${-d.quantity} ` : ''}
              <TimelineCardName name={d.name} className="decoration-red-600/50" />
            </span>
          ))}
        </p>
      ) : null}

      {ev.reasoning ? (
        <p className="mt-0.5 text-muted-foreground/80 italic">“{ev.reasoning}”</p>
      ) : null}
    </li>
  );
}
