'use client';

/**
 * One card drawn as a mark in a chart: a row on the mana curve, a square in
 * the card types. The mark IS the card. A mouse hovers it for the same
 * preview a card name gives, and a touch, which has no hover, opens whatever
 * `onSelect` does (the card peek, usually) from a target over the whole mark.
 *
 * `ChartHeading` is the line such a chart puts beside its title: the card
 * under the pointer, named at once before its preview has loaded, or how to
 * look at one.
 *
 *   <ol>
 *     <CardMark card={card} markClassName="h-2 bg-amber-400" onSelect={peek.open} onActive={setActive} />
 *   </ol>
 */
import * as React from 'react';
import { type Card, cardImage, cardOracleText, cardTypeLine } from '@manaui/core';

import { CardHover } from '@/components/manaui/card-hover';
import { cn } from '@/lib/utils';

export function CardMark({
  card,
  onSelect,
  onActive,
  markClassName,
  tapClassName,
  testId = 'card-mark',
  className,
  ...props
}: {
  card: Card;
  /** Called with the card when the mark is touched. */
  onSelect?: (card: Card) => void;
  /** The mark under the mouse or the keyboard focus (null when it leaves). */
  onActive?: (name: string | null) => void;
  /** Size and fill of the mark itself; it is already `block w-full`. */
  markClassName?: string;
  /** Extra classes for the touch target, to let it spill into the gaps. */
  tapClassName?: string;
  /** `data-testid` of the mark; its touch target gets `-tap` appended. */
  testId?: string;
} & Omit<React.ComponentProps<'li'>, 'children' | 'onSelect'>) {
  // A card with nothing to show gets no preview and no target, only its mark.
  const previewable = !!cardImage(card) || !!cardTypeLine(card) || !!cardOracleText(card);
  return (
    <li
      className={cn('relative flex', className)}
      data-testid={testId}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') onActive?.(card.name);
      }}
      onPointerLeave={() => onActive?.(null)}
      onFocus={() => onActive?.(card.name)}
      onBlur={() => onActive?.(null)}
      {...props}
    >
      <CardHover
        card={card}
        // The preview's trigger is inline; here it has to fill its slot.
        className="flex w-full [&>button]:w-full [&>button]:rounded-[2px] [&>button]:outline-none [&>button]:focus-visible:ring-2 [&>button]:focus-visible:ring-ring"
      >
        <span
          className={cn(
            'block w-full rounded-[2px] transition-opacity hover:opacity-60',
            markClassName,
          )}
        >
          <span className="sr-only">{card.name}</span>
        </span>
      </CardHover>
      {onSelect && previewable ? (
        <button
          type="button"
          aria-label={`Show ${card.name}`}
          onClick={() => onSelect(card)}
          className={cn(
            'absolute inset-0 hidden rounded-[2px] outline-none active:bg-foreground/40 pointer-coarse:block',
            tapClassName,
          )}
          data-testid={`${testId}-tap`}
        />
      ) : null}
    </li>
  );
}

export function ChartHeading({
  title,
  active,
  mark,
  captionTestId,
  captionClassName,
  className,
  ...props
}: {
  title: React.ReactNode;
  /** The card under the pointer, or null. */
  active: string | null;
  /** What one card is drawn as here; null when the chart has no cards. */
  mark: 'row' | 'square' | null;
  captionTestId?: string;
  captionClassName?: string;
} & Omit<React.ComponentProps<'div'>, 'title' | 'children'>) {
  return (
    <div className={cn('mb-1 flex items-baseline justify-between gap-3', className)} {...props}>
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      {/* One line whatever it says, so the chart never moves under it. */}
      <p
        className={cn('min-w-0 truncate text-[11px] text-muted-foreground', captionClassName)}
        data-testid={captionTestId}
      >
        {active ? (
          <span className="font-medium text-foreground">{active}</span>
        ) : mark ? (
          <>
            <span className="pointer-coarse:hidden">Hover a {mark} for its card</span>
            <span className="hidden pointer-coarse:inline">Tap a {mark} for its card</span>
          </>
        ) : null}
      </p>
    </div>
  );
}
