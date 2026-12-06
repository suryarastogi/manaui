# @manaui/core

## 0.3.0

### Minor Changes

- 179e1c9: Deck history and colour pips. `changeSessions` folds a deck's recorded changes (`DeckChange`) into
  sittings with their net cards in and out, with `sessionTitle`, `sessionSpanMs`, `sessionGapMs`,
  `sessionRows`, `sessionFolds`, `recentSessionCount`, `durationLabel`, `agoLabel` and `changeTime`
  for drawing them as a timeline. `colorPips` and `costPips` count the coloured mana symbols a list's
  costs ask for (`PipCounts`, `ManaColor`).

## 0.2.0

### Minor Changes

- 0d95b4e: Add the helpers behind the new `mana-curve` and `card-types` registry components. `manaCurve(entries)`
  buckets a card list by mana value into `CURVE_CAP + 1` columns of rows, one per copy, stacked by
  rarity (`CURVE_RARITIES`, mythic on top), with `curveLabel`, `curveRarity`, `CURVE_BUCKETS` and the
  `CurveRow` and `CurveRarity` types. `typeBreakdown(entries)` groups a card list by primary type, one
  row per copy, cheapest first, with the `TypeGroup` and `TypeRow` types. Both take `CardEntry`
  (`{ card, quantity? }`). `isBasicLand(typeLine)` tells a basic land from the rest. `Card` gains Scryfall's `cmc`, and `cardManaValue(card)` reads it, summing
  the mana cost when a card has none.

## 0.1.2

### Patch Changes

- c8d0df3: Link the changelog from the package README.

## 0.1.1

### Patch Changes

- First release published from CI through npm trusted publishing, with a provenance attestation. No code changes.
