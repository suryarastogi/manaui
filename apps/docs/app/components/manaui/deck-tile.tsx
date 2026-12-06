/**
 * A deck as a tile for a grid of decks: the commander's art across the top,
 * the deck's name, its colour identity, and a row of small actions.
 *
 * Phone job: find a deck and open it. People tap the art or the name
 * expecting to land on the deck, so the art strip and the title are ONE
 * link, stretched over the whole tile with an `after` overlay. The action
 * row sits above that overlay, so its buttons stay their own targets.
 *
 *   <DeckTile name="Superfriends" commander={atraxa} href="/decks/42" />
 *
 *   <DeckTile
 *     name="Superfriends"
 *     commander={atraxa}
 *     link={<Link to="/decks/42" />}          // your router's link
 *     actions={<button onClick={drawHand}>Hand</button>}
 *   />
 */
import * as React from 'react';
import { type Card, cardArt } from '@manaui/core';

import { ColorIdentity } from '@/components/manaui/mana-cost';
import { cn } from '@/lib/utils';

/** The tile's one big target: art and title, with an overlay over the rest. */
const OPEN_TARGET =
  "flex flex-col gap-2 text-left outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-3 focus-visible:after:ring-ring/50";

export function DeckTile({
  name,
  commander,
  commanderName,
  colors,
  href,
  link,
  onOpen,
  actions,
  className,
  ...props
}: {
  /** The deck's name. Falls back to the commander's, then "Untitled deck". */
  name?: string | null;
  /** The card that fronts the deck (its commander, usually): its art is the
   *  strip and its colour identity the pips. The tile holds its shape while
   *  this is still loading. */
  commander?: Card | null;
  /** The commander's name, to show before (or without) the card itself. */
  commanderName?: string | null;
  /** Colour identity letters, when the deck's differs from the commander's
   *  or there is no commander. */
  colors?: readonly string[] | null;
  /** Where the tile goes. Renders an `<a>`. */
  href?: string;
  /** Your router's link element in place of the `<a>`, e.g.
   *  `<Link to="/decks/42" />`. It is given the tile's content and classes. */
  link?: React.ReactElement<{ className?: string; children?: React.ReactNode }>;
  /** Called when the tile is pressed, for a tile that opens something in
   *  place. Renders a `<button>`. Ignored when `href` or `link` is set. */
  onOpen?: () => void;
  /** Small controls for the bottom-right corner. They stay their own
   *  targets, above the tile's. */
  actions?: React.ReactNode;
} & Omit<React.ComponentProps<'div'>, 'children'>) {
  const frontName = commanderName ?? commander?.name ?? null;
  const label = (name ?? '').trim() || frontName || 'Untitled deck';
  const identity = colors ?? commander?.color_identity;
  const art = cardArt(commander);
  const [artBroken, setArtBroken] = React.useState(false);

  const body = (
    <>
      {/* The art strip. Absent art just collapses it. */}
      {art && !artBroken ? (
        <span className="relative -mx-3 -mt-3 mb-1 block h-16 overflow-hidden rounded-t-xl">
          <img
            src={art}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setArtBroken(true)}
            className="absolute inset-0 size-full object-cover object-[50%_28%] duration-300 animate-in fade-in-0"
            data-testid="deck-tile-art"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-background/70 to-transparent" />
        </span>
      ) : null}
      <span className="block min-w-0">
        <span className="block truncate font-medium">{label}</span>
        {frontName && frontName !== label ? (
          <span className="block truncate text-xs text-muted-foreground">{frontName}</span>
        ) : null}
      </span>
    </>
  );

  const open = link ? (
    React.cloneElement(link, { className: cn(OPEN_TARGET, link.props.className) }, body)
  ) : href ? (
    <a href={href} className={OPEN_TARGET} data-testid="deck-tile-open">
      {body}
    </a>
  ) : onOpen ? (
    <button type="button" onClick={onOpen} className={OPEN_TARGET} data-testid="deck-tile-open">
      {body}
    </button>
  ) : (
    <div className="flex flex-col gap-2">{body}</div>
  );
  const pressable = !!(link || href || onOpen);

  return (
    <div
      className={cn(
        'relative flex flex-col gap-2 rounded-xl border bg-card p-3 text-sm text-card-foreground',
        pressable && 'transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md',
        className,
      )}
      data-testid="deck-tile"
      {...props}
    >
      {open}
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        {identity ? (
          <ColorIdentity colors={identity} className="duration-300 animate-in fade-in-0" />
        ) : (
          // Holds the row's height until the commander arrives (or if it
          // never does), so a grid of tiles does not jump.
          <span aria-hidden className="invisible text-[13px] leading-none">
            <i className="ms ms-c ms-cost ms-fw" />
          </span>
        )}
        {actions ? <div className="flex gap-1.5">{actions}</div> : null}
      </div>
    </div>
  );
}
