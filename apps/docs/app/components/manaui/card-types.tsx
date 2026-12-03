'use client';

/**
 * Card types as a fixed field of squares, one slot per card of the deck,
 * coloured by type and filled type by type in the legend's order. A
 * Commander deck is a hundred cards, so the grid is twenty by five by
 * default: a deck that is short shows its empty slots, and one that is over
 * spills onto another row.
 *
 * Phone job: see what the deck is made of at a glance, then put a finger on
 * a square to see which card it is. Each square is its card, exactly as a
 * mana curve row is (see card-mark.tsx). The grid takes the width it is
 * given, so in a narrow container the squares are thumb-sized.
 *
 *   <CardTypes entries={[{ card: solRing }, { card: forest, quantity: 30 }]} />
 */
import * as React from 'react';
import {
  type Card,
  type CardEntry,
  type CardKind,
  type TypeGroup,
  cardTypeLine,
  isBasicLand,
  typeBreakdown,
} from '@manaui/core';

import { CardMark, ChartHeading } from '@/components/manaui/card-mark';
import { useCardPeek } from '@/components/manaui/card-peek';
import { cn } from '@/lib/utils';

/** Basic lands are the deck's filler, so they get their own flat grey and
 *  come after the lands that do something. */
const BASIC_LAND = 'Basic Land';
type Swatch = CardKind | typeof BASIC_LAND;

/** One colour per kind, so a deck's squares mean the same thing on every
 *  page that draws them. */
const KIND_FILL: Record<Swatch, string> = {
  Creature: 'bg-emerald-500/70',
  Planeswalker: 'bg-violet-500/70',
  Instant: 'bg-sky-500/70',
  Sorcery: 'bg-rose-500/70',
  Artifact: 'bg-slate-400/80',
  Enchantment: 'bg-amber-500/70',
  Battle: 'bg-orange-500/70',
  Land: 'bg-teal-600/70',
  [BASIC_LAND]: 'bg-zinc-400/50 dark:bg-zinc-500/50',
  Other: 'bg-muted-foreground/40',
};

interface Swatched extends TypeGroup {
  swatch: Swatch;
}

/** The legend's groups: `typeBreakdown`'s, with the lands split into the
 *  ones that do something and the basics, in that order. */
function swatchGroups(entries: readonly CardEntry[]): Swatched[] {
  return typeBreakdown(entries).flatMap((group): Swatched[] => {
    if (group.key !== 'Land') return [{ ...group, swatch: group.key }];
    const basics = group.rows.filter((row) => isBasicLand(cardTypeLine(row.card)));
    const lands = group.rows.filter((row) => !isBasicLand(cardTypeLine(row.card)));
    const split: Swatched[] = [
      { ...group, rows: lands, count: lands.length, swatch: 'Land' },
      { ...group, label: 'Basic lands', rows: basics, count: basics.length, swatch: BASIC_LAND },
    ];
    return split.filter((g) => g.count > 0);
  });
}

export function CardTypes({
  entries,
  title = 'Card types',
  slots = 100,
  columns = 20,
  onSelect,
  className,
  ...props
}: {
  /** The cards to draw, lands included. */
  entries: readonly CardEntry[];
  /** Heading text; `null` hides the heading row and the caption with it. */
  title?: React.ReactNode | null;
  /** How many cards the deck should have: slots left empty are drawn as
   *  such. 0 draws no empty slots. */
  slots?: number;
  columns?: number;
  /** A touch on a square calls this with its card. Without it, the square
   *  opens the component's own card peek. */
  onSelect?: (card: Card) => void;
} & Omit<React.ComponentProps<'div'>, 'title' | 'onSelect'>) {
  const peek = useCardPeek();
  const [active, setActive] = React.useState<string | null>(null);
  const groups = React.useMemo(() => swatchGroups(entries), [entries]);
  const total = groups.reduce((n, group) => n + group.count, 0);
  const empty = Math.max(0, slots - total);

  return (
    <div className={cn('@container/types', className)} data-testid="card-types" {...props}>
      {title !== null ? (
        <ChartHeading
          title={title}
          active={active}
          mark={total > 0 ? 'square' : null}
          captionClassName="@max-md/types:text-xs"
          captionTestId="card-types-caption"
        />
      ) : null}
      <ol
        aria-label={`Cards by type: ${total}${slots > 0 ? ` of ${slots}` : ''}`}
        className="grid w-full max-w-sm gap-[3px] @max-md/types:max-w-none @max-md/types:gap-1"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        data-testid="card-types-grid"
      >
        {groups.flatMap((group) =>
          group.rows.map((row) => (
            <CardMark
              key={`${group.swatch}-${row.card.name}-${row.copy}`}
              card={row.card}
              onSelect={onSelect ?? peek.open}
              onActive={setActive}
              testId="card-types-card"
              data-kind={group.swatch}
              markClassName={cn('aspect-square', KIND_FILL[group.swatch])}
              // The gaps belong to the squares, so a thumb between two
              // still lands on one.
              tapClassName="-inset-0.5"
            />
          )),
        )}
        {Array.from({ length: empty }, (_, i) => (
          <li
            key={`empty-${i}`}
            aria-hidden
            className="aspect-square rounded-[2px] border border-dashed border-border bg-muted/30"
            data-testid="card-types-slot"
          />
        ))}
      </ol>
      {groups.length > 0 ? (
        <ul
          className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground @max-md/types:text-xs"
          data-testid="card-types-legend"
        >
          {groups.map((group) => (
            <li
              key={group.swatch}
              className="inline-flex items-center gap-1"
              data-kind={group.swatch}
            >
              <span aria-hidden className={cn('size-2 rounded-[2px]', KIND_FILL[group.swatch])} />
              {group.label}
              <span className="tabular-nums">{group.count}</span>
            </li>
          ))}
          {empty > 0 ? (
            <li className="inline-flex items-center gap-1" data-testid="card-types-empty">
              <span aria-hidden className="size-2 rounded-[2px] border border-dashed border-border" />
              Empty
              <span className="tabular-nums">{empty}</span>
            </li>
          ) : null}
        </ul>
      ) : null}
      {onSelect ? null : peek.dialog}
    </div>
  );
}
