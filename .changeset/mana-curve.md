---
"@manaui/core": minor
---

Add the helpers behind the new `mana-curve` and `card-types` registry components. `manaCurve(entries)`
buckets a card list by mana value into `CURVE_CAP + 1` columns of rows, one per copy, stacked by
rarity (`CURVE_RARITIES`, mythic on top), with `curveLabel`, `curveRarity`, `CURVE_BUCKETS` and the
`CurveRow` and `CurveRarity` types. `typeBreakdown(entries)` groups a card list by primary type, one
row per copy, cheapest first, with the `TypeGroup` and `TypeRow` types. Both take `CardEntry`
(`{ card, quantity? }`). `isBasicLand(typeLine)` tells a basic land from the rest. `Card` gains Scryfall's `cmc`, and `cardManaValue(card)` reads it, summing
the mana cost when a card has none.
