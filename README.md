# Cgames

## Loot Goblins

Blocky 3D pixel dungeon brawler for 2-4 players, built as one HTML page (`index.html`) and run as a private Claude artifact.

Built so far: brawl mode (5 maps, up to 4 players, bots) and a co-op dungeon crawl with a lobby (procedural floors in 6 terrains, 6 monster types, relics, 2 floor bosses and 3 random final bosses). 30 weapons with rarity, skins, back gear, pets, music. Still to do: spike traps, barrels, the pit lever.

`index.html` is the engine and brawl mode; `crawl.js` is the dungeon crawl; `life.js` builds the living scenery; `fx.js` draws the effects. Wi-Fi mode needs all of them next to `server.js`.

## Play over home Wi-Fi (much less lag)

1. Install [Node.js](https://nodejs.org) on a computer.
2. Download this folder, open a terminal in it and run `npm install` once.
3. Run `npm start`. Allow network access if the computer asks.
4. On each iPad or phone on the same Wi-Fi, open the address it prints in Safari.
