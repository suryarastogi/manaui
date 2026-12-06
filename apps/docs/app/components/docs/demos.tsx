/**
 * Live demos embedded in the docs pages. Each mirrors the usage snippet
 * shown next to it.
 */
import * as React from 'react';
import { type Card, type DeckChange, cardTypeLine, groupByKind } from '@manaui/core';

import { CardArtRow, CardArtRows } from '@/components/manaui/card-art-row';
import {
  KeywordChips,
  ProducedManaPips,
  RarityDot,
  StapleChip,
} from '@/components/manaui/card-badges';
import { CardHover, CardName } from '@/components/manaui/card-hover';
import { CardList } from '@/components/manaui/card-list';
import { CardTypes } from '@/components/manaui/card-types';
import { ColorPips } from '@/components/manaui/color-pips';
import { DeckTile } from '@/components/manaui/deck-tile';
import { DeckTimeline, DeckTimelineSkeleton } from '@/components/manaui/deck-timeline';
import { ManaCurve } from '@/components/manaui/mana-curve';
import { useCardPeek } from '@/components/manaui/card-peek';
import { ColorIdentity, ManaCost, ManaSymbol } from '@/components/manaui/mana-cost';
import {
  arcaneSignet,
  atraxa,
  bonecrusherGiant,
  breedingPool,
  commandTower,
  counterspell,
  cultivate,
  demoDeck,
  forest,
  kitchenFinks,
  playtestCard,
  rhysticStudy,
  smotheringTithe,
  solRing,
  stormCrow,
  swordsToPlowshares,
  teferi,
  valki,
} from '@/lib/fixtures/cards';

import { Preview, WidthPreview } from './preview';

function Labelled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-28 flex-col items-center gap-2">
      <span className="flex min-h-6 items-center gap-1">{children}</span>
      <code className="text-[11px] text-muted-foreground">{label}</code>
    </div>
  );
}

export function ManaCostDemo() {
  return (
    <Preview className="gap-x-8 gap-y-6">
      <Labelled label="{2}{W}{U}">
        <ManaCost cost="{2}{W}{U}" className="text-lg" />
      </Labelled>
      <Labelled label="{1}{G/W}{G/W}">
        <ManaCost cost="{1}{G/W}{G/W}" className="text-lg" />
      </Labelled>
      <Labelled label="{X}{B/P}{R}">
        <ManaCost cost="{X}{B/P}{R}" className="text-lg" />
      </Labelled>
      <Labelled label="{2}{R} // {1}{R}">
        <ManaCost cost="{2}{R} // {1}{R}" className="text-lg" />
      </Labelled>
    </Preview>
  );
}

export function ColorIdentityDemo() {
  return (
    <Preview className="gap-x-8 gap-y-6">
      <Labelled label="['G','W','U','B']">
        <ColorIdentity colors={['G', 'W', 'U', 'B']} className="text-lg" />
      </Labelled>
      <Labelled label="['R']">
        <ColorIdentity colors={['R']} className="text-lg" />
      </Labelled>
      <Labelled label="[]">
        <ColorIdentity colors={[]} className="text-lg" />
      </Labelled>
      <Labelled label='<ManaSymbol symbol="s" />'>
        <ManaSymbol symbol="s" className="text-lg" />
      </Labelled>
    </Preview>
  );
}

export function CardBadgesDemo() {
  return (
    <Preview className="gap-x-8 gap-y-6">
      <Labelled label="RarityDot">
        <RarityDot rarity="common" className="size-2.5" />
        <RarityDot rarity="uncommon" className="size-2.5" />
        <RarityDot rarity="rare" className="size-2.5" />
        <RarityDot rarity="mythic" className="size-2.5" />
      </Labelled>
      <Labelled label="StapleChip">
        <StapleChip edhrecRank={solRing.edhrec_rank} />
        <StapleChip edhrecRank={stormCrow.edhrec_rank} />
      </Labelled>
      <Labelled label="ProducedManaPips">
        <ProducedManaPips card={commandTower} className="text-sm" />
        <span className="mx-1 text-muted-foreground">·</span>
        <ProducedManaPips card={breedingPool} className="text-sm" />
      </Labelled>
      <Labelled label="KeywordChips">
        <KeywordChips keywords={atraxa.keywords} />
      </Labelled>
    </Preview>
  );
}

export function CardHoverDemo() {
  return (
    <Preview>
      <p className="max-w-md text-center text-base leading-loose">
        Ramp with <CardName card={solRing} showCost />, hold up{' '}
        <CardName card={counterspell} />, draw off <CardName card={rhysticStudy} /> and
        close with <CardName card={atraxa} />.
      </p>
    </Preview>
  );
}

export function CardHoverTriggerDemo() {
  return (
    <Preview>
      <CardHover card={teferi}>
        <span className="rounded-full border px-3 py-1.5 text-sm font-medium">
          Any element can be the trigger
        </span>
      </CardHover>
      <CardName card={playtestCard} />
    </Preview>
  );
}

export function CardPeekDemo() {
  const peek = useCardPeek();
  const cards = [solRing, bonecrusherGiant, valki, playtestCard];
  return (
    <Preview>
      {cards.map((card) => (
        <button
          key={card.name}
          type="button"
          onClick={() => peek.open(card)}
          className="rounded-lg border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
        >
          {card.name.split(' // ')[0]}
        </button>
      ))}
      {peek.dialog}
    </Preview>
  );
}

export function CardArtRowDemo() {
  const peek = useCardPeek();
  const cards = [atraxa, kitchenFinks, counterspell, solRing, commandTower];
  return (
    <WidthPreview>
      <CardArtRows>
        {cards.map((card, i) => (
          <CardArtRow
            key={card.name}
            card={card}
            quantity={i === 2 ? 2 : 1}
            onSelect={peek.open}
          />
        ))}
      </CardArtRows>
      {peek.dialog}
    </WidthPreview>
  );
}

const demoGroups = groupByKind(demoDeck, (entry) => cardTypeLine(entry.card)).map((group) => ({
  key: group.key,
  label: group.label,
  cards: group.items,
}));

export function CardListDemo({ initial = 'phone' }: { initial?: 'phone' | 'desktop' }) {
  return (
    <WidthPreview initial={initial}>
      <CardList groups={demoGroups} />
    </WidthPreview>
  );
}

export function ManaCurveDemo({ initial = 'desktop' }: { initial?: 'phone' | 'desktop' }) {
  return (
    <WidthPreview initial={initial}>
      <ManaCurve entries={demoDeck} />
    </WidthPreview>
  );
}

/** The demo deck is fifteen cards; the basics make it look more like a deck. */
const typesDeck = [...demoDeck, { card: forest, quantity: 36 }];

export function CardTypesDemo({ initial = 'desktop' }: { initial?: 'phone' | 'desktop' }) {
  return (
    <WidthPreview initial={initial}>
      <CardTypes entries={typesDeck} />
    </WidthPreview>
  );
}

export function ColorPipsDemo({ initial = 'phone' }: { initial?: 'phone' | 'desktop' }) {
  return (
    <WidthPreview initial={initial}>
      <ColorPips entries={demoDeck} />
    </WidthPreview>
  );
}

/** Tucked beside another chart: under 18rem of its own it is the thin bar. */
export function ColorPipsBesideDemo() {
  return (
    <Preview className="items-start justify-start">
      <div className="flex w-full flex-wrap gap-x-8 gap-y-4">
        <ColorPips entries={typesDeck} className="w-48" />
        <CardTypes entries={typesDeck} className="min-w-40 flex-1" />
      </div>
    </Preview>
  );
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** A deck's history ending a few hours before `now`, so the demo never ages. */
function demoHistory(now: number): DeckChange[] {
  const ago = (ms: number) => new Date(now - ms).toISOString();
  return [
    {
      seq: 0,
      at: ago(96 * DAY),
      kind: 'create',
      source: 'import',
      commanderTo: atraxa.name,
      deltas: [
        { name: forest.name, quantity: 36 },
        ...[kitchenFinks, bonecrusherGiant, cultivate, swordsToPlowshares, commandTower].map(
          (card) => ({ name: card.name, quantity: 1 }),
        ),
      ],
    },
    {
      seq: 1,
      at: ago(40 * DAY),
      kind: 'swap',
      source: 'manual',
      reasoning: 'Every deck wants it.',
      deltas: [
        { name: forest.name, quantity: -1 },
        { name: solRing.name, quantity: 1 },
      ],
    },
    // One sitting: three edits inside the hour, shown as their net effect.
    {
      seq: 2,
      at: ago(9 * DAY + 50 * 60 * 1000),
      kind: 'swap',
      source: 'manual',
      reasoning: 'For the bit.',
      deltas: [
        { name: forest.name, quantity: -1 },
        { name: stormCrow.name, quantity: 1 },
      ],
    },
    {
      seq: 3,
      at: ago(9 * DAY + 30 * 60 * 1000),
      kind: 'swap',
      source: 'suggestion',
      reasoning: 'A crow draws no cards.',
      deltas: [
        { name: stormCrow.name, quantity: -1 },
        { name: rhysticStudy.name, quantity: 1 },
      ],
    },
    {
      seq: 4,
      at: ago(9 * DAY + 5 * 60 * 1000),
      kind: 'swap',
      source: 'manual',
      deltas: [
        { name: forest.name, quantity: -2 },
        { name: counterspell.name, quantity: 2 },
      ],
    },
    {
      seq: 5,
      at: ago(2 * DAY),
      kind: 'swap',
      source: 'manual',
      reasoning: 'Fewer bodies, more inevitability.',
      deltas: [
        { name: bonecrusherGiant.name, quantity: -1 },
        { name: kitchenFinks.name, quantity: -1 },
        { name: smotheringTithe.name, quantity: 1 },
        { name: teferi.name, quantity: 1 },
      ],
    },
    {
      seq: 6,
      at: ago(3 * HOUR),
      kind: 'swap',
      source: 'suggestion',
      deltas: [
        { name: cultivate.name, quantity: -1 },
        { name: arcaneSignet.name, quantity: 1 },
      ],
    },
  ];
}

const byName = (cards: Card[]): Record<string, Card> =>
  Object.fromEntries(cards.map((card) => [card.name, card]));

/** What the deck holds now: in hand, so these cost no request. */
const timelineDeck = byName([
  atraxa,
  solRing,
  rhysticStudy,
  counterspell,
  smotheringTithe,
  teferi,
  arcaneSignet,
  swordsToPlowshares,
  commandTower,
  forest,
]);

/** The cards that left it: looked up on first hover, as an app would fetch them. */
const timelineArchive = byName([kitchenFinks, bonecrusherGiant, cultivate, stormCrow]);

function lookUpCard(name: string): Promise<Card | null> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(timelineArchive[name] ?? null), 600);
  });
}

const timelineSources = {
  suggestion: { label: 'suggested', className: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  import: { className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
};

export function DeckTimelineDemo({ initial = 'desktop' }: { initial?: 'phone' | 'desktop' }) {
  // Dated from the reader's clock, so only once the page is in their browser.
  const [events, setEvents] = React.useState<DeckChange[] | null>(null);
  React.useEffect(() => setEvents(demoHistory(Date.now())), []);
  return (
    <WidthPreview initial={initial}>
      {events ? (
        <DeckTimeline
          events={events}
          cards={timelineDeck}
          resolveCard={lookUpCard}
          sources={timelineSources}
        />
      ) : (
        <DeckTimelineSkeleton />
      )}
    </WidthPreview>
  );
}

const TILE_ACTION =
  'rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:bg-muted';

export function DeckTileDemo() {
  const [opened, setOpened] = React.useState<string | null>(null);
  const decks = [
    { name: 'Superfriends', commander: atraxa },
    { name: '', commander: valki },
    { name: 'Persist combo', commander: kitchenFinks },
  ];
  return (
    <Preview className="flex-col items-stretch">
      <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
        {decks.map((deck) => (
          <DeckTile
            key={deck.commander.name}
            name={deck.name}
            commander={deck.commander}
            onOpen={() => setOpened(deck.name || deck.commander.name)}
            actions={
              <button
                type="button"
                className={TILE_ACTION}
                onClick={() => setOpened(`the chat for ${deck.name || deck.commander.name}`)}
              >
                Chat
              </button>
            }
          />
        ))}
        {/* The commander has not arrived yet: the tile keeps its shape. */}
        <DeckTile
          name="Storm, eventually"
          commanderName="Kess, Dissident Mage"
          onOpen={() => setOpened('Storm, eventually')}
        />
      </div>
      <p className="text-center text-xs text-muted-foreground" aria-live="polite">
        {opened ? `Opened ${opened}.` : 'Press a tile, or its Chat button.'}
      </p>
    </Preview>
  );
}
