# Saltbanner Causeway

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/l3300127770-creator/saltbanner-causeway/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/l3300127770-creator/saltbanner-causeway/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game set on a tidal marsh. Five bannerfolk hold two
narrow causeway bridges against Captain Vex's raiders, who come to strip the
salt banners from the crossing before the tide turns. Every position matters:
the bridges are chokepoints, the marsh slows heavy boots, and the channels
cut the battlefield into lanes that can be held — or lost — one tile at a time.

## The battle

- **12×9 grid** with terrain that shapes every move: reedwood and ruined
  walls give cover, hills grant height advantage, marsh costs extra movement,
  and open channel water is impassable to all but the tide itself.
- **Speed-ordered turn-order bar** — units act in initiative order, shown
  along the top of the screen, so you can plan two moves ahead.
- **Damage previews** before you commit: hover an attack to see hit chance,
  expected damage, cover and height modifiers, and whether the target falls.
- **Combo abilities** that reward positioning:
  - **Mark** — paint a raider so allies hit it harder.
  - **Shield Wall** — brace beside an ally to soak incoming blows.
  - **Charge** — build momentum over distance for a heavier strike.
  - **Pinning Volley** — arrows that slow a raider's next move.
  - **Tide Splash** — call the marsh water itself onto a clustered foe.
- **Enemy AI** that uses cover, focuses wounded bannerfolk, and presses the
  weaker bridge when you over-commit to the other.
- **A second map** unlocks after victory on the causeway, with a new crossing
  to defend and Vex returning with reinforcements.

## How to play

Open `game/index.html` via any static server (for example
`npx serve game` or `python3 -m http.server -d game`), then play in the
browser. No build step and no dependencies — the game runs fully offline.

- **Mouse** — click a bannerfolk to select, click a highlighted tile to move,
  click a raider to attack.
- **Tab** — cycle through your units.
- **Q / W** — trigger the selected unit's abilities.
- **Space** — end turn.
- **Esc** — cancel the current action.

Hold both bridges, keep the banners flying, and drive Captain Vex back into
the marsh.

## Bounty

Entered in the make.fun bounty:
[make.fun bounty page](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
