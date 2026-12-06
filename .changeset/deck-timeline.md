---
'@manaui/core': minor
---

Deck history and colour pips. `changeSessions` folds a deck's recorded changes (`DeckChange`) into
sittings with their net cards in and out, with `sessionTitle`, `sessionSpanMs`, `sessionGapMs`,
`sessionRows`, `sessionFolds`, `recentSessionCount`, `durationLabel`, `agoLabel` and `changeTime`
for drawing them as a timeline. `colorPips` and `costPips` count the coloured mana symbols a list's
costs ask for (`PipCounts`, `ManaColor`).
