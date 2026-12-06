/**
 * Colour-pip demand as one bar: the share of coloured mana symbols each
 * colour has across a list's costs, with the count under it. "What colours
 * does this deck actually ask for", the number to weigh a mana base against.
 *
 * Phone job: read the deck's colour balance at arm's length. The component
 * owns the `pips` container and switches on its own width: tucked beside
 * another chart it is a thin bar with small counts, and given a row of its
 * own (a phone, a narrow pane) the bar thickens and the counts grow.
 *
 *   <ColorPips entries={[{ card: counterspell, quantity: 2 }, { card: atraxa }]} />
 *
 * Needs mana-font's stylesheet, which the mana-cost item brings with it.
 */
import * as React from 'react';
import { COLOR_NAMES, type CardEntry, WUBRG, colorPips } from '@manaui/core';

import { ManaSymbol } from '@/components/manaui/mana-cost';
import { cn } from '@/lib/utils';

/** Rough colour-pie fills. Fixed, not theme tokens: white has to stay pale
 *  and black grey in both themes, and the bar's border keeps white visible. */
const PIP_FILL: Record<(typeof WUBRG)[number], string> = {
  W: '#f0ead6',
  U: '#abc7e8',
  B: '#a49e97',
  R: '#e2937a',
  G: '#93b48c',
};

/** Half pips exist ({HW}); everything else is whole. */
function count(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function ColorPips({
  entries,
  title = 'Colour pips',
  className,
  ...props
}: {
  /** The cards to count. Lands and other costless cards add nothing. */
  entries: readonly CardEntry[];
  /** Heading text; `null` hides the heading. */
  title?: React.ReactNode | null;
} & Omit<React.ComponentProps<'div'>, 'title' | 'children'>) {
  const pips = React.useMemo(() => colorPips(entries), [entries]);
  const present = WUBRG.filter((color) => pips[color] > 0);
  // A colourless or empty list has no balance to show.
  if (present.length === 0) return null;
  const total = present.reduce((n, color) => n + pips[color], 0);

  return (
    <div className={cn('@container/pips', className)} data-testid="color-pips" {...props}>
      {title !== null ? (
        <h3 className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {title}
        </h3>
      ) : null}
      <div
        role="img"
        aria-label={`Colour pips: ${present
          .map((color) => `${COLOR_NAMES[color]} ${count(pips[color])}`)
          .join(', ')}`}
        className="flex h-2 overflow-hidden rounded-sm border border-border/60 @2xs/pips:h-3"
        data-testid="color-pips-bar"
      >
        {present.map((color) => (
          <span
            key={color}
            className="h-full transition-[width] duration-300"
            style={{ width: `${(pips[color] / total) * 100}%`, backgroundColor: PIP_FILL[color] }}
            data-color={color}
          />
        ))}
      </div>
      <ul className="mt-1 flex flex-wrap gap-2 @2xs/pips:gap-3">
        {present.map((color) => (
          <li
            key={color}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground @2xs/pips:text-sm"
            data-testid={`color-pips-${color}`}
          >
            <ManaSymbol symbol={color} className="text-[11px]" />
            <span className="sr-only">{COLOR_NAMES[color]}</span>
            <span className="tabular-nums">{count(pips[color])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
