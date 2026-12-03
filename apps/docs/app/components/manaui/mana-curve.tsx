'use client';

/**
 * The mana curve as stacks of cards: a column per mana value, one row per
 * copy, coloured by rarity with mythic on top and common at the bottom.
 *
 * Phone job: read the deck's shape at a glance, then put a finger on a row to
 * see which card it is. So every row IS its card (see card-mark.tsx): a
 * mouse hovers a row for the card preview, a touch opens the card peek, and
 * the line beside the heading names the row under the pointer. Rows are
 * taller in a narrow container so a thumb can pick one out.
 *
 *   <ManaCurve entries={[{ card: solRing }, { card: counterspell, quantity: 2 }]} />
 */
import * as React from 'react';
import {
  type Card,
  type CardEntry,
  CURVE_RARITIES,
  type CurveRarity,
  curveLabel,
  manaCurve,
} from '@manaui/core';

import { CardMark, ChartHeading } from '@/components/manaui/card-mark';
import { useCardPeek } from '@/components/manaui/card-peek';
import { cn } from '@/lib/utils';

/** Row fills: the palette of the rarity dot beside a card's name
 *  (card-badges.tsx), so a row here and a dot in a list read as the same
 *  thing. */
const RARITY_FILL: Record<CurveRarity, string> = {
  bonus: 'bg-sky-400',
  special: 'bg-fuchsia-400',
  mythic: 'bg-gradient-to-r from-orange-500 to-rose-500',
  rare: 'bg-amber-400',
  uncommon: 'bg-slate-300 dark:bg-slate-400',
  common: 'bg-neutral-400 dark:bg-neutral-500',
  unknown: 'bg-muted-foreground/25',
};

const RARITY_LABEL: Record<CurveRarity, string> = {
  bonus: 'Bonus',
  special: 'Special',
  mythic: 'Mythic',
  rare: 'Rare',
  uncommon: 'Uncommon',
  common: 'Common',
  unknown: 'No rarity',
};

export function ManaCurve({
  entries,
  title = 'Mana curve',
  onSelect,
  className,
  ...props
}: {
  /** The cards on the curve. Lands and cards with no mana value are left off. */
  entries: readonly CardEntry[];
  /** Heading text; `null` hides the heading row and the caption with it. */
  title?: React.ReactNode | null;
  /** A touch on a row calls this with its card. Without it, the row opens
   *  the component's own card peek. */
  onSelect?: (card: Card) => void;
} & Omit<React.ComponentProps<'div'>, 'title' | 'onSelect'>) {
  const peek = useCardPeek();
  const [active, setActive] = React.useState<string | null>(null);
  const columns = React.useMemo(() => manaCurve(entries), [entries]);
  const total = columns.reduce((n, rows) => n + rows.length, 0);
  const legend = CURVE_RARITIES.map((rarity) => ({
    rarity,
    count: columns.reduce((n, rows) => n + rows.filter((row) => row.rarity === rarity).length, 0),
  })).filter((entry) => entry.count > 0);

  return (
    <div className={cn('@container/curve', className)} data-testid="mana-curve" {...props}>
      {title !== null ? (
        <ChartHeading
          title={title}
          active={active}
          mark={total > 0 ? 'row' : null}
          captionClassName="@max-md/curve:text-xs"
          captionTestId="mana-curve-caption"
        />
      ) : null}
      <div className="flex items-end gap-1">
        {columns.map((rows, manaValue) => {
          const label = curveLabel(manaValue, columns.length - 1);
          return (
            <div
              key={manaValue}
              className="flex min-w-0 flex-1 flex-col gap-0.5"
              data-testid={`mana-curve-mv-${label}`}
            >
              <span className="h-3.5 text-center text-[10px] text-muted-foreground tabular-nums">
                {rows.length || ''}
              </span>
              <ol
                aria-label={`Mana value ${label}: ${rows.length} card${rows.length === 1 ? '' : 's'}`}
                className="flex flex-col"
              >
                {rows.map((row) => (
                  <CardMark
                    key={`${row.card.name}-${row.copy}`}
                    card={row.card}
                    onSelect={onSelect ?? peek.open}
                    onActive={setActive}
                    testId="mana-curve-card"
                    data-rarity={row.rarity}
                    markClassName={cn(
                      // The gap under a row is its own transparent border, so
                      // the pointer never falls between two rows and drops
                      // the preview.
                      'h-[7px] border-b border-transparent bg-clip-padding @max-md/curve:h-3 @max-md/curve:border-b-2',
                      RARITY_FILL[row.rarity],
                    )}
                  />
                ))}
              </ol>
              <span className="border-t pt-0.5 text-center text-[10px] text-muted-foreground @max-md/curve:text-xs">
                {label}
              </span>
            </div>
          );
        })}
      </div>
      {legend.length > 0 ? (
        <ul
          className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground @max-md/curve:text-xs"
          data-testid="mana-curve-legend"
        >
          {legend.map(({ rarity, count }) => (
            <li key={rarity} className="inline-flex items-center gap-1">
              <span aria-hidden className={cn('size-2 rounded-[2px]', RARITY_FILL[rarity])} />
              {RARITY_LABEL[rarity]}
              <span className="tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {onSelect ? null : peek.dialog}
    </div>
  );
}
