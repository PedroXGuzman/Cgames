# Cgames

## Loot Goblins

Blocky 3D pixel dungeon brawler for 1-4 players. Plain ES modules with Three.js, no build step. It runs as a private hosted page (`index.html` plus all the `.js` files next to it) or from a computer on your home Wi-Fi.

There are two modes:

- **Brawl**: five arena maps, up to 4 players, practice bots.
- **Dungeon crawl**: a co-op journey of nine floors. Floors 1, 4, 7 and 8 are strange places (35 of them), each with a quest of three jobs, its own creatures and danger, and its own way off the floor. Floors 2 and 5 go underground, floors 3, 6 and 9 are bosses, and floor 9 is Old Bottomless. The leader can pick the first place in the lobby, and can switch on forever weapons (rare finds that never break). Now and then a floor is the Hollow Temple.

## The files

| File | What it does |
| --- | --- |
| `index.html` | Engine, brawl mode, menus, networking |
| `crawl.js` | Dungeon mode: floors, monsters, bosses, the exit ride, co-op sync |
| `kit.js`, `fx.js`, `anim.js` | Block models, effects, weapon animation |
| `scenes.js`, `world.js` | The 35 places and how they are built |
| `layers.js`, `terrain.js`, `mechanics.js`, `maps_1.js` to `maps_8.js` | The 3D maps and the engine under them |
| `places3d.js` | Which floors stand on a 3D map (list a floor there to switch it over) and where their monster rooms go |
| `bestiary.js`, `critters_a.js` to `critters_f.js`, `base_a.js` to `base_c.js` | Monsters |
| `quest.js`, `story.js`, `missions_action.js`, `missions_puzzle.js`, `hazards.js` | Quest director, dialogue, jobs and floor dangers |
| `exits_a.js`, `exits_b.js` | The way off each floor |
| `finale.js` | The last boss |
| `music.js`, `music/` | The soundtrack, and the table of which track plays where |
| `server.js`, `lan.js` | Home Wi-Fi mode |

## Music

Ten tracks in `music/` (MP3). The table at the top of `music.js` says what plays in the lobby, the camp, each arena, each dungeon place and each boss fight; a new map or boss adds one line there. A track is fetched only when first wanted, and the old chiptune plays if one cannot load. Music volume, "Music: on/off" and "Sound: on/off" are in the pause sheet.

## Play over home Wi-Fi (much less lag)

1. Install [Node.js](https://nodejs.org) on a computer.
2. Download this folder, open a terminal in it and run `npm install` once.
3. Run `npm start`. Allow network access if the computer asks.
4. On each iPad or phone on the same Wi-Fi, open the address it prints in Safari.

## For testers

In the browser console, on the device that is running the dungeon (the leader):

```js
__lootGoblins.enterCrawl()                      // start a run, if one is not already going
__lootGoblins.crawl().goto('volcano', 4)        // any place key from scenes.js, on any floor number
__lootGoblins.crawl().goto('boss', 9)           // the boss of that floor: 3, 6 or 9
__lootGoblins.crawl().goto('boss:wyrm', 6)      // a named boss: slimeking colossus wyrm titan voidking finale
__lootGoblins.crawl().goto('temple', 2)         // also: crypt, magma, shroom
```

The other players follow the jump. `crawl().run` is the run's state, `crawl().quest.state()` the quest step, and `crawl().run.job` the job in play.
