'use client';

/**
 * Card types as a field of squares, one per card, coloured by its type and
 * laid out like a contribution graph: seven to a column, columns running
 * left to right, types in the legend's order.
 *
 * Phone job: see what the deck is made of at a glance, then put a finger on
 * a square to see which card it is. Each square is its card, exactly as a
 * mana curve row is (see card-mark.tsx). In a narrow container the squares
 * grow to fill the width and wrap by row, since seven-high columns of
 * thumb-sized squares would run off the side.
 *
 *   <CardTypes entries={[{ card: solRing }, { card: forest, quantity: 30 }]} />
 */
import * as React from 'react';
import { type Card, type CardEntry, type CardKind, typeBreakdown } from '@manaui/core';

import { CardMark, ChartHeading } from '@/components/manaui/card-mark';
import { useCardPeek } from '@/components/manaui/card-peek';
import { cn } from '@/lib/utils';

/** One colour per kind, so a deck's squares mean the same thing on every
 *  page that draws them. */
const KIND_FILL: Record<CardKind, string> = {
  Creature: 'bg-emerald-500/70',
  Planeswalker: 'bg-violet-500/70',
  Instant: 'bg-sky-500/70',
  Sorcery: 'bg-rose-500/70',
  Artifact: 'bg-slate-400/80',
  Enchantment: 'bg-amber-500/70',
  Battle: 'bg-orange-500/70',
  Land: 'bg-stone-500/70',
  Other: 'bg-muted-foreground/40',
};

export function CardTypes({
  entries,
  title = 'Card types',
  onSelect,
  className,
  ...props
}: {
  /** The cards to draw, lands included. */
  entries: readonly CardEntry[];
  /** Heading text; `null` hides the heading row and the caption with it. */
  title?: React.ReactNode | null;
  /** A touch on a square calls this with its card. Without it, the square
   *  opens the component's own card peek. */
  onSelect?: (card: Card) => void;
} & Omit<React.ComponentProps<'div'>, 'title' | 'onSelect'>) {
  const peek = useCardPeek();
  const [active, setActive] = React.useState<string | null>(null);
  const groups = React.useMemo(() => typeBreakdown(entries), [entries]);
  const total = groups.reduce((n, group) => n + group.count, 0);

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
        aria-label="Cards by type"
        className="grid w-fit grid-flow-col grid-rows-7 auto-cols-[0.75rem] gap-[3px] @max-md/types:w-full @max-md/types:auto-cols-auto @max-md/types:grid-flow-row @max-md/types:grid-cols-[repeat(auto-fill,minmax(1.125rem,1fr))] @max-md/types:grid-rows-none @max-md/types:gap-1"
        data-testid="card-types-grid"
      >
        {groups.flatMap((group) =>
          group.rows.map((row) => (
            <CardMark
              key={`${group.key}-${row.card.name}-${row.copy}`}
              card={row.card}
              onSelect={onSelect ?? peek.open}
              onActive={setActive}
              testId="card-types-card"
              data-kind={group.key}
              markClassName={cn('aspect-square', KIND_FILL[group.key])}
              // The gaps belong to the squares, so a thumb between two
              // still lands on one.
              tapClassName="-inset-0.5"
            />
          )),
        )}
      </ol>
      {groups.length > 0 ? (
        <ul
          className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground @max-md/types:text-xs"
          data-testid="card-types-legend"
        >
          {groups.map((group) => (
            <li key={group.key} className="inline-flex items-center gap-1" data-kind={group.key}>
              <span aria-hidden className={cn('size-2 rounded-[2px]', KIND_FILL[group.key])} />
              {group.label}
              <span className="tabular-nums">{group.count}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {onSelect ? null : peek.dialog}
    </div>
  );
}
