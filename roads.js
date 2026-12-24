// The four roads of Act II, as data: which maps a campaign walks, what fights stand behind their gates, which
// bosses wait, and what everybody says. Pure data and block builders: no imports, no DOM, no THREE.
//
// A campaign takes ONE road. It visits three of that road's six maps and ends at the road's titan. The next time
// the same road is walked it takes the other three. saga.js keeps the count, crawl.js plays it.

// legs[trip & 1][stop]: stop by stop the two walks mirror each other, so a map that is missing has a stand-in
export const LEGS = {
  sky: [['sky_farm', 'sky_stalk', 'sky_spire'], ['sky_pastures', 'sky_works', 'sky_castle']],
  river: [['river_falls', 'river_market', 'river_sea'], ['river_gorge', 'river_wheels', 'river_caves']],
  shadow: [['shadow_roofs', 'shadow_gala', 'shadow_mint'], ['shadow_locks', 'shadow_archive', 'shadow_citadel']],
  parlour: [['game_ladders', 'game_marbles', 'game_table'], ['game_cards', 'game_dice', 'game_orrery']]
};
export const ROAD_OF = Object.fromEntries(Object.entries(LEGS).flatMap(([r, sets]) => sets.flat().map(id => [id, r])));
// who waits at the end of each road
export const ROAD_TITAN = { sky: 'baron', river: 'undertow', shadow: 'vell', parlour: 'tallyho' };
// maps that end in a fight of their own (bosses_a.js, bosses_b.js) instead of just a way out
export const MAP_BOSS = {
  sky_stalk: 'aphid_empress', sky_works: 'maestro_mantis', river_market: 'sir_bloat', river_caves: 'old_knot',
  shadow_gala: 'nosegay', shadow_citadel: 'madame_mimicry', game_marbles: 'lord_ricochet', game_dice: 'dame_domino'
};

/* ================= the fight rooms ================= */
// Two areas of the map hold monsters at most: one is usually a plain good fight, one has a single lively thing to do
// while fighting. A map that ends in a boss has one. twist and look are fightrooms.js kinds.
const F = site => ({ site });
const T = (site, twist, look, title, how) => ({ site, twist, look, title, how });
const plan = (...rooms) => rooms.map((r, i) => ({ area: i ? 1 : 0, ...r }));
export const ROOMS = {
  sky_farm: plan(F('a'), T('b', 'roller', 'marble', 'THE RUNAWAY MILLSTONE', 'It flattens anyone. Whack it at them')),
  sky_stalk: plan(T('b', 'sweep', 'hand', 'A LEAF AS BIG AS A BARN', 'It sweeps the ledge. Get out of its lane')),
  sky_pastures: plan(F('a'), T('c', 'float', 'moon', 'THIN AIR', 'Hit them and they fly. They land on their friends')),
  sky_works: plan(T('a', 'belt', 'oven', 'THE CLOUD LINE', 'Belts carry everyone. Shove monsters into the choppers')),
  sky_castle: plan(F('a'), T('b', 'gong', 'bell', 'THE DOORBELL', 'Ring it to flatten them. Roll over its chimes')),
  sky_spire: plan(T('a', 'spin', 'clock', 'THE WEATHERVANE TURNS', 'The floor turns. Roll over the pointer'), F('c')),

  river_falls: plan(F('b'), T('c', 'tilt', 'gut', 'THE ICE SHELF TIPS', 'Keep off the sharp side. Shove them into it')),
  river_gorge: plan(F('a'), T('b', 'roller', 'marble', 'LOOSE BOULDER', 'It flattens anyone. Whack it at them')),
  river_market: plan(T('b', 'gong', 'drum', 'THE SUPPER DRUM', 'Hit the drum to flatten them. Roll its booms')),
  river_wheels: plan(F('b'), T('c', 'spin', 'clock', 'THE MILL TURNS', 'The floor turns. Roll over the great spoke')),
  river_caves: plan(T('a', 'dark', 'eyes', 'THE SONG GOES OUT', 'Watch for eyes. Whack a lantern to blaze it')),
  river_sea: plan(F('a'), T('c', 'flood', 'choco', 'THE TIDE COMES BACK', 'Stand on the stones. Deep water is slow')),

  shadow_roofs: plan(T('a', 'dark', 'eyes', 'EVERY LAMP GOES OUT', 'Watch for eyes. Whack a lantern to blaze it'), F('c')),
  shadow_locks: plan(F('b'), T('c', 'flood', 'choco', 'THE LOCK FILLS', 'Stand on the stones. Deep water is slow')),
  shadow_gala: plan(T('a', 'spin', 'carousel', 'THE LAST WALTZ', 'The floor spins. Roll over the sweeping ribbon')),
  shadow_archive: plan(F('a'), T('c', 'belt', 'forge', 'THE FILING LINE', 'Belts carry everyone. Shove monsters under the stamps')),
  shadow_citadel: plan(T('c', 'sweep', 'blade', 'THE GARDEN SHEARS', 'A great blade sweeps. Get out of its lane')),
  shadow_mint: plan(T('a', 'bumpers', 'pinball', 'THE COIN PRESS', 'Bumpers fling anything. Knock monsters into them'), F('c')),

  game_ladders: plan(F('a'), T('c', 'perch', 'throne', 'THE HIGH SQUARE', 'Chop the tower down to reach him. It hops')),
  game_marbles: plan(T('c', 'roller', 'marble', 'LOOSE MARBLE', 'It flattens anyone. Whack it at them')),
  game_cards: plan(T('a', 'perch', 'chairs', 'THE CARD STACK', 'Chop the stack down to reach him. It hops'), F('c')),
  game_dice: plan(T('b', 'tilt', 'gut', 'THE DIE ROCKS', 'Keep off the sharp side. Shove them into it')),
  game_orrery: plan(F('a'), T('c', 'spin', 'clock', 'THE PLANETS TURN', 'The floor turns. Roll over the long hand')),
  game_table: plan(T('a', 'bumpers', 'pinball', 'THE TABLE FLICKS', 'Bumpers fling anything. Knock monsters into them'), F('c'))
};
// whose creatures wander each road map: the themed monsters of one of the 35 places (scenes.js)
export const LIKE = {
  sky_farm: 'kitchen', sky_stalk: 'seed', sky_pastures: 'sleeper', sky_works: 'clock', sky_castle: 'blades', sky_spire: 'kites',
  river_falls: 'mammoth', river_gorge: 'boneyard', river_market: 'rave', river_wheels: 'anvil', river_caves: 'jelly', river_sea: 'cathedral',
  shadow_roofs: 'eyes', shadow_locks: 'lighthouse', shadow_gala: 'wedding', shadow_archive: 'library', shadow_citadel: 'charge', shadow_mint: 'hoard',
  game_ladders: 'hive', game_marbles: 'toybox', game_cards: 'chess', game_dice: 'pinball', game_orrery: 'hourglass', game_table: 'carnival'
};

/* ================= what everybody says ================= */
export const ROAD_NAME = { sky: 'The Sky Is Overdue', river: 'The Egg Goes Downriver', shadow: 'Operation No Shadow', parlour: 'The Unfinished Game' };
// "The Sky Is Overdue · stop 2 of 3"
export function stopOf(id) {
  const r = ROAD_OF[id]; if (!r) return '';
  const set = LEGS[r].find(s => s.includes(id));
  return `${ROAD_NAME[r]}  ·  stop ${set.indexOf(id) + 1} of ${set.length}`;
}
// a: the host, where we are and why it matters. b: Nib. p1: the host, after. p2: Nib.
const W = (a, b, p1, p2) => ({ a, b, go: '', p1, p2 });
export const WORDS = {
  sky_farm: W('This is the last farm with a well. The landlord took back the rain, so Gran\'s pot stays dry.', 'No rain, no soup, no supper. We follow the well up!', 'Listen! Gurgling! I\'ll bring carrots and a chair.', 'Somebody hoards rain while Pudding goes hungry. Rude.'),
  sky_stalk: W('One bean, grown big: the only stair to the Baron. He sent aphids to eat it.', 'Then we climb before they finish their salad.', 'It stands tall again! I\'ll bring beans. So many beans.', 'Up we go. The rain is at the very top.'),
  sky_pastures: W('My cloud flock makes the rain. The Baron\'s bill came, and they\'ve stopped.', 'Step soft, and find where the drops are going.', 'They\'re drizzling! Me and Moolinda will come.', 'Every drop has his stamp on it. Every single one.'),
  sky_works: W('Weather is made here. The Baron nailed the lever to OFF.', 'Then we turn every wheel until it says ON.', 'She\'s whirring! I\'ll bring a rainbow for the table.', 'He switched off the rain to send a bill. Imagine.'),
  sky_castle: W('I guard the landlord\'s front door. He hasn\'t paid me in three hundred years.', 'Come to supper. Gran pays in seconds. Thirds, even.', 'Then I quit! I\'ll come, and bring my own chair.', 'Now the door\'s open. He\'s upstairs.'),
  sky_spire: W('Every overdue drop is filed up here. He lent Gran a winter once, and wants it back.', 'Gran owes him? Then we go and settle it.', 'The vault is open. I will attend, with receipts.', 'One door left. The landlord himself.'),

  river_falls: W('The river lays the oldest lullaby in an egg. Frozen falls, and it\'s getting cold.', 'A supper needs a song. Climb!', 'The falls are singing! I\'ll come, knees and all.', 'The song has a name in it. I nearly heard it.'),
  river_gorge: W('The log gate\'s shut and my crew\'s scattered. The egg\'s stuck on this side.', 'Up the red rocks. We\'ll open it from above.', 'Timber away! The whole crew is coming to eat.', 'Downstream! Keep that egg warm.'),
  river_market: W('My night market feeds the river folk. A great puffed pirate took every pie.', 'Nobody steals supper. Not this week.', 'Lanterns up! We\'ll cater your table.', 'The egg hummed when the pies came back.'),
  river_wheels: W('Half my wheels turn backwards since the bite. No flour, no bread for your guests.', 'Then we set them straight, top wheel first.', 'Grinding again! Loaves for everyone, I\'ll carry them.', 'Bread for a very big mouth. Good.'),
  river_caves: W('The river falls down this shaft, and something long is eating its songs.', 'If it eats the lullaby, nobody can sing him to sleep.', 'Hear the echo? We deep folk will come and sing.', 'The egg says "Pud". It really says it.'),
  river_sea: W('The sea is draining into a hole with tooth marks. Undertow is frantic about her egg.', 'He bit the sea? Climb, before it all goes.', 'The tide\'s held. Set me a chair by the water.', 'Undertow\'s waiting. She isn\'t pleased.'),

  shadow_roofs: W('Your guests are going see-through. Someone is jarring shadows off these roofs.', 'Then we follow the jar carts. Quietly!', 'I felt mine twitch. I\'ll come, once it\'s back.', 'A see-through goblin can\'t hold a spoon. Hurry.'),
  shadow_locks: W('The jar barge slips through my locks by night. It\'s bound for the Magistrate.', 'Up the gates, and after that barge.', 'Caught her wake! I\'ll come, and light the way.', 'So many jars. Who needs that many shadows?'),
  shadow_gala: W('The rich wear borrowed shadows here. Mine is dancing with a duke.', 'We\'ll gatecrash. Has anyone got a mask?', 'My own two feet again! Save me a dance.', 'They said the Magistrate has a very old jar.'),
  shadow_archive: W('Everything lost gets filed here. Drawer one is older than the Mint itself.', 'Old as Gran\'s empty bowl? Open it.', 'Filed, stamped, found. I will attend.', 'A jar, a door, a child waiting. I don\'t like this.'),
  shadow_citadel: W('Two families, one thorn wall, and the Mint\'s seal ring is on the bride\'s hand.', 'Make peace, borrow the ring. Easy!', 'Peace! Both families, one long bench.', 'With that ring we walk into the Mint.'),
  shadow_mint: W('Every shadow is counted and jarred here. Jar number one has a small shape in it.', 'Six years old, waiting at a door. Oh, Gran.', 'My coat\'s off the hook at last. I\'ll come.', 'She has Pudding\'s shadow. We ask her for it.'),

  game_ladders: W('Nib opened the box, so you\'re all pieces now. Get up the ladders or stay in.', 'I only PEEKED. Fine. Up we go.', 'Past square four! I\'ll come in my best helmet.', 'There was a small piece by the doorstep square.'),
  game_marbles: W('The marbles queue forever. Nobody\'s had a turn since the game stopped.', 'No turn? Somebody else never got his.', 'Rolling! Save me a seat that doesn\'t slope.', 'He never got his turn. Remember that.'),
  game_cards: W('Madam took my aces to hold up her game. One sneeze and it all comes down.', 'Then nobody sneeze. Climb!', 'Aces back! I\'ll come, and deal the napkins.', 'Her game holds up half the parlour. She\'s upstairs.'),
  game_dice: W('The great die won\'t settle, so nothing here is ever decided.', 'Supper IS decided. Watch.', 'It landed on YES. That\'s me coming.', 'Even the dice want this finished.'),
  game_orrery: W('It\'s been one minute to the end for years. The game can\'t finish without that minute.', 'Wind it up. Some endings are nice.', 'TOCK! At last. I\'ll arrive precisely on time.', 'Nearly the last square now.'),
  game_table: W('I walked off mid-game, long ago. Someone was left on the board, waiting.', 'Then we finish it, so he gets his turn.', 'My turn\'s done. I\'ll come and say sorry.', 'Madam Tallyho wants the last move. Let\'s play.')
};
// [hat, skin, coat, size, how they stand while telling you, how they celebrate] (story_scenes.js LOOK)
export const LOOK = {
  sky_farm: ['alpine', '#86e055', '#a85a2a', 1.04, 'sad', 'cheer'], sky_stalk: ['sprout', '#b0dc48', '#4a7a3a', 1.1, 'shiver', 'cheer'], sky_pastures: ['hood', '#e8d0e8', '#8a9ac8', 1.05, 'sad', 'cheer'],
  sky_works: ['gear', '#86c8a0', '#d87a3a', .95, 'angry', 'dance'], sky_castle: ['squire', '#c8c8b0', '#6a6a8a', 1.1, 'sad', 'bow'], sky_spire: ['scholar', '#d8c0a0', '#5a4a7a', 1, 'think', 'nod'],
  river_falls: ['turban', '#86e055', '#3a7aa8', .95, 'shiver', 'nod'], river_gorge: ['hard', '#c8965a', '#a83a2a', 1.1, 'angry', 'cheer'], river_market: ['chef', '#b0dc48', '#7a3a7a', 1, 'shock', 'cheer'],
  river_wheels: ['miner', '#d8c8a0', '#8a6a3a', 1.08, 'think', 'cheer'], river_caves: ['comet', '#8ad8ff', '#2a4a7a', .85, 'hush', 'dance'], river_sea: ['diver', '#5ad8a0', '#c8603a', 1, 'shock', 'cheer'],
  shadow_roofs: ['lantern', '#b0a0d8', '#3a3a5a', .95, 'hush', 'nod'], shadow_locks: ['keeper', '#86c8a0', '#5a6a3a', 1.08, 'think', 'cheer'], shadow_gala: ['veil', '#d8a8d8', '#8a2a6a', 1, 'sad', 'dance'],
  shadow_archive: ['visor', '#c8e08a', '#4a3a6a', .92, 'hush', 'bow'], shadow_citadel: ['miner', '#a8c8a0', '#3a5a3a', 1.1, 'angry', 'cheer'], shadow_mint: ['monk', '#c8a8ff', '#5a5a78', .8, 'shiver', 'cheer'],
  game_ladders: ['sergeant', '#86e055', '#c83a5a', 1, 'sad', 'bow'], game_marbles: ['bow', '#ffb0c8', '#3a8ac8', .9, 'angry', 'cheer'], game_cards: ['ringmaster', '#b0dc48', '#2a6a5a', .92, 'shiver', 'bow'],
  game_dice: ['party', '#d8b070', '#6a3a8a', .95, 'think', 'dance'], game_orrery: ['timer', '#a8d8ff', '#8a6a2a', 1.05, 'think', 'bow'], game_table: ['top', '#c8b890', '#3a2a4a', 1.02, 'sad', 'nod']
};
// the sparks each host's trouble gives off: [colours, trouble rate, mended rate, height]
export const AIR = {
  sky_farm: [['#8ad8ff', '#ffffff'], 0, 14, 1.8], sky_stalk: [['#8ae05a', '#d8ff8a'], 5, 12, 1.8], sky_pastures: [['#d8f0ff', '#ffffff'], 2, 16, 2.1], sky_works: [['#ffd23d', '#8ad8ff'], 3, 16, 2], sky_castle: [['#ffd23d', '#c8ccd8'], 0, 12, 1.6], sky_spire: [['#8ad8ff', '#fff27a'], 4, 14, 1.9],
  river_falls: [['#c8f0ff', '#ffffff'], 6, 12, 1.4], river_gorge: [['#c8b098', '#ffd23d'], 3, 10, 1], river_market: [['#ffd27a', '#ff8ab8'], 0, 16, 1.9], river_wheels: [['#fff6e0', '#e8c070'], 2, 14, 1.6], river_caves: [['#8affff', '#ff8ad8'], 3, 16, 1.7], river_sea: [['#6af0ff', '#c8f0ff'], 10, 10, 1],
  shadow_roofs: [['#b88aff', '#ffc878'], 4, 10, 1.6], shadow_locks: [['#b88aff', '#8ad8ff'], 4, 10, 1.4], shadow_gala: [['#ff8ad8', '#ffd23d'], 3, 18, 1.8], shadow_archive: [['#fff6e0', '#b88aff'], 3, 10, 1.9], shadow_citadel: [['#ff8ab8', '#8ae05a'], 2, 16, 1.6], shadow_mint: [['#c8a8ff', '#ffffff'], 6, 14, 1.5],
  game_ladders: [['#8aff6a', '#ffd23d'], 2, 14, 1.8], game_marbles: [['#5ad8ff', '#ff5a8a', '#ffd23d'], 0, 16, 1.2], game_cards: [['#ff5a5a', '#ffffff'], 3, 12, 1.6], game_dice: [['#ffffff', '#ffd23d'], 4, 14, 1.5], game_orrery: [['#ffe8a0', '#c8a8ff'], 2, 14, 1.9], game_table: [['#ffd23d', '#ff8ab8'], 0, 16, 1.4]
};

/* ================= the trouble itself ================= */
// A little prop beside each host: broken on arrival, mended at the payoff. v draws a lit block, g a glowing one:
// (x, y, z, w, h, d, colour, pattern, rx, ry, rz)
const TAU = Math.PI * 2;
const gem = (g, x, y, s, c) => g(x, y, 0, s, s, s * .3, c, 'plain', 0, 0, .785);
const drops = (g, list, c) => { for (const [x, y] of list) g(x, y, 0, .1, .2, .1, c); };
const jar = (v, g, x, y, full) => { v(x, y + .22, 0, .42, .44, .42, '#cfe8ff', 'metal'); v(x, y + .48, 0, .3, .08, .3, '#8a6a3a', 'wood'); if (full) g(x, y + .2, .22, .18, .24, .02, '#2a1440'); };
const figure = (v, x, c, see) => { const s = see ? .55 : 1; v(x, .5, 0, .34 * s, .6, .26 * s, c, 'cloth'); v(x, 1.0, 0, .4 * s, .36, .34 * s, '#86e055'); };
const lantern = (v, g, x, y, lit) => { v(x, y + .28, 0, .34, .08, .34, '#3a2a2a', 'metal'); v(x, y - .12, 0, .34, .08, .34, '#3a2a2a', 'metal'); (lit ? g : v)(x, y + .08, 0, .24, .32, .24, lit ? '#ffc84a' : '#2a2a3a'); };
const die = (v, x, y, s, rz) => { v(x, y, 0, s, s, s, '#f4f0e8', 'plain', 0, 0, rz); v(x, y, s / 2 + .01, s * .18, s * .18, .02, '#2a1a20', 'plain', 0, 0, rz); };
export const THING = {
  // a well, dry and then brimming
  sky_farm: (v, g, ok) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; v(Math.cos(a) * .55, .3, Math.sin(a) * .55, .42, .6, .2, '#a89078', 'brick', 0, -a); } for (const s of [-1, 1]) v(s * .62, 1.0, 0, .12, 1.4, .12, '#6a4228', 'wood'); v(0, 1.75, 0, 1.6, .14, .8, '#c0442e', 'roof'); v(0, 1.1, 0, .03, .9, .03, '#e8d8c0'); v(0, ok ? 1.05 : .72, 0, .3, .26, .3, '#8a5a3a', 'wood'); if (ok) { g(0, .62, 0, .8, .06, .8, '#5ac8ff'); drops(g, [[-.3, 1.2], [.34, .95]], '#8ad8ff'); } else v(0, .12, 0, .8, .1, .8, '#7a4632', 'crack'); },
  // a beanstalk, drooping and then tall
  sky_stalk: (v, g, ok) => { v(0, .16, 0, 1, .3, 1, '#7a4a2a', 'sand'); if (ok) { v(0, 1.35, 0, .22, 2.3, .22, '#4a9a3a', 'leaf'); for (let i = 0; i < 4; i++) v((i % 2 ? .34 : -.34), .7 + i * .48, 0, .5, .08, .34, '#8ae05a', 'leaf', 0, 0, i % 2 ? .3 : -.3); gem(g, 0, 2.68, .3, '#fff2a8'); } else { v(0, .8, 0, .2, 1.1, .2, '#7a8a3a', 'leaf'); v(.42, 1.3, 0, .9, .18, .18, '#7a8a3a', 'leaf', 0, 0, -.4); v(.9, .9, 0, .16, .6, .16, '#7a8a3a', 'leaf'); for (const [x, y] of [[.1, .9], [.55, 1.45], [.9, 1.15]]) g(x, y, .14, .16, .12, .1, '#c8ff5a'); } },
  // a cloud, stamped shut and then raining
  sky_pastures: (v, g, ok) => { const c = ok ? '#f4f8ff' : '#a8a8c0'; v(0, 1.6, 0, 1.3, .5, .6, c, 'fur'); v(-.35, 1.9, 0, .6, .46, .5, c, 'fur'); v(.3, 2.0, 0, .7, .54, .5, c, 'fur'); if (ok) drops(g, [[-.45, 1.05], [-.1, .7], [.25, 1.15], [.5, .5], [-.25, .3]], '#8ad8ff'); else { v(0, 1.6, .33, .7, .3, .04, '#c8405a', 'cloth', 0, 0, -.2); v(0, 1.6, .36, .5, .06, .02, '#fff6e0', 'plain', 0, 0, -.2); } v(0, .08, 0, 1.1, .14, .8, '#8ac060', 'leaf'); },
  // a great lever, nailed at OFF and then thrown to ON
  sky_works: (v, g, ok) => { v(0, .35, 0, 1.2, .7, .7, '#6a6a7a', 'metal'); const a = ok ? -.6 : .6; v(Math.sin(-a) * .5, 1.2, 0, .14, 1.3, .14, '#c8ccd8', 'metal', 0, 0, a); v(Math.sin(-a) * 1.05, 1.82, 0, .34, .34, .34, '#e84a3a', 'metal'); g(-.35, .45, .37, .22, .22, .03, ok ? '#3a2a3a' : '#ff4a4a'); g(.35, .45, .37, .22, .22, .03, ok ? '#8aff6a' : '#2a3a2a'); if (!ok) { v(.42, .86, .2, .5, .14, .12, '#8a5a3a', 'wood', 0, 0, .3); v(.6, .96, .28, .08, .08, .08, '#c8ccd8', 'metal'); } },
  // an empty wage sack and then a full one
  sky_castle: (v, g, ok) => { v(0, .3, 0, .8, .6, .6, '#c8a878', 'cloth'); v(0, .68, 0, .4, .2, .34, '#c8a878', 'cloth'); v(0, .62, 0, .46, .07, .4, '#8a3a2a', 'cloth'); v(-.75, .9, 0, .1, 1.8, .1, '#8a8a9a', 'metal'); v(-.75, 1.85, 0, .24, .34, .08, '#c8ccd8', 'metal'); if (ok) for (let i = 0; i < 9; i++) gem(g, .45 + Math.sin(i * 2.4) * .3, .1 + i * .09, .18, '#ffd23d'); else { v(.6, .08, .3, .3, .03, .22, '#fff6e0', 'plain', 0, .4); v(.2, .34, .32, .28, .06, .02, '#3a2a20'); } },
  // a locked vault of rain and then an open one
  sky_spire: (v, g, ok) => { v(0, .9, -.2, 1.5, 1.8, .5, '#4a4a6a', 'metal'); v(0, .9, .06, 1.1, 1.4, .06, '#1a1a30'); if (ok) { v(-.86, .9, .2, .14, 1.4, .8, '#7a7a9a', 'metal', 0, -.5); g(0, .62, .1, .9, .8, .04, '#5ac8ff'); drops(g, [[-.2, 1.3], [.25, 1.45], [.05, 1.6]], '#8ad8ff'); } else { v(0, .9, .14, 1.05, 1.35, .12, '#7a7a9a', 'metal'); for (const r of [0, .785, 1.571]) v(0, .9, .23, .7, .08, .04, '#e8b45a', 'metal', 0, 0, r); gem(g, 0, .9, .2, '#ff4a6a'); } },

  // the egg by frozen falls, then warm
  river_falls: (v, g, ok) => { for (let i = 0; i < 5; i++) v(-.6 + i * .3, 1.0 + (i % 2) * .1, -.5, .28, 2.0, .16, ok ? '#5ac8ff' : '#d8f0ff', ok ? 'plain' : 'snow'); v(0, .12, .1, .9, .2, .7, '#8a6a3a', 'sand'); v(0, .55, .1, .56, .7, .5, ok ? '#ffe8a0' : '#c8d8f8'); v(0, .92, .1, .36, .2, .34, ok ? '#ffe8a0' : '#c8d8f8'); if (ok) { gem(g, .4, 1.3, .18, '#ffd23d'); gem(g, -.45, 1.55, .14, '#ff8ab8'); } else v(.02, .7, .37, .5, .06, .02, '#8ab8e0'); },
  // a log gate shut and then lifted
  river_gorge: (v, g, ok) => { for (const s of [-1, 1]) v(s * .85, 1.1, 0, .22, 2.2, .26, '#6a4228', 'bark'); v(0, 2.2, 0, 2, .18, .3, '#8a5a3a', 'wood'); for (let i = 0; i < 4; i++) v(0, (ok ? 1.55 : .18) + i * (ok ? .16 : .34), 0, 1.5, ok ? .15 : .3, .2, '#a8743c', 'bark'); if (ok) g(0, .12, 0, 1.4, .1, .7, '#5ac8ff'); else v(0, .76, .14, .24, .24, .08, '#4a4048', 'metal'); },
  // a market stall, bare and then full of pies
  river_market: (v, g, ok) => { v(0, .6, 0, 1.6, .12, .8, '#8a5a3a', 'wood'); for (const s of [-1, 1]) { v(s * .72, .3, .28, .12, .6, .12, '#6a4228', 'wood'); v(s * .76, 1.2, -.3, .1, 2.0, .1, '#6a4228', 'wood'); } v(0, 2.2, -.1, 1.9, .12, .9, '#c83a8a', 'cloth', .2); if (ok) { for (const x of [-.48, 0, .48]) { v(x, .74, .1, .36, .14, .36, '#e8a850', 'sand'); v(x, .84, .1, .24, .08, .24, '#c86a3a', 'sand'); } for (const x of [-.6, .6]) lantern(v, g, x, 1.7, true); } else { v(.2, .68, .1, .34, .04, .34, '#c8ccd8', 'metal'); for (const x of [-.6, .6]) lantern(v, g, x, 1.7, false); } },
  // a mill wheel, stuck and broken and then whole
  river_wheels: (v, g, ok) => { for (const s of [-1, 1]) v(s * .35, .55, -.2, .14, 1.1, .14, '#6a4228', 'wood', 0, 0, s * .35); for (let i = 0; i < 10; i++) { if (!ok && (i === 1 || i === 2)) continue; const a = i / 10 * TAU; v(Math.cos(a) * .72, 1.25 + Math.sin(a) * .72, 0, .2, .5, .3, '#a8743c', 'wood', 0, 0, a); } for (const r of [0, 1.047, 2.094]) v(0, 1.25, 0, 1.4, .1, .1, '#8a5a2b', 'wood', 0, 0, r); v(0, 1.25, .12, .26, .26, .14, '#4a4048', 'metal'); v(.75, .2, .3, .5, .38, .44, ok ? '#f4ecd8' : '#8a8a80', 'cloth'); if (ok) gem(g, .75, .62, .18, '#fff2a8'); else v(.95, .1, -.1, .5, .18, .16, '#a8743c', 'wood', 0, .5); },
  // song stones, silent and then ringing
  river_caves: (v, g, ok) => { const c = ['#8affff', '#ff8ad8', '#ffe27a', '#8aff6a']; for (let i = 0; i < 4; i++) { const x = -.66 + i * .44, h = .5 + i * .24; v(x, h / 2, 0, .3, h, .3, ok ? '#3a5a8a' : '#4a4a58', 'stone'); (ok ? g : v)(x, h + .14, 0, .2, .24, .2, ok ? c[i] : '#2a2a3a'); if (ok) g(x, h + .5 + (i % 2) * .2, 0, .08, .2, .04, c[i]); } },
  // a tide pool draining and then plugged
  river_sea: (v, g, ok) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; v(Math.cos(a) * .75, .16, Math.sin(a) * .6, .4, .3, .36, '#c87a8a', 'stone', 0, -a); } if (ok) { g(0, .24, 0, 1.2, .06, .95, '#3ac8e8'); v(0, .3, 0, .46, .1, .46, '#8a5a3a', 'wood'); gem(g, .3, .75, .2, '#ff8ab8'); gem(g, -.34, .6, .14, '#ffd23d'); } else { v(0, .06, 0, 1.2, .08, .95, '#a89078', 'sand'); v(0, .11, 0, .42, .03, .42, '#06060c'); drops(g, [[0, .5]], '#3ac8e8'); } },

  // a see-through goblin, then a solid one with its shadow back
  shadow_roofs: (v, g, ok) => { figure(v, 0, '#5a6ac8', !ok); if (ok) v(.45, .03, .2, .9, .04, .5, '#1a1030'); else { jar(v, g, .8, 0, true); v(0, 1.3, 0, .1, .1, .1, '#c8a8ff'); } },
  // a lock lamp dark and then bright over a jar barge
  shadow_locks: (v, g, ok) => { v(0, .1, 0, 2, .12, .9, '#2a4a6a'); v(0, .34, 0, 1.3, .3, .6, '#6a4228', 'wood'); if (!ok) { jar(v, g, -.32, .48, true); jar(v, g, .28, .48, true); } v(.95, 1.0, -.2, .12, 2, .12, '#4a4048', 'metal'); lantern(v, g, .95, 2.0, ok); if (ok) { v(-.95, .7, 0, .16, 1.2, .16, '#8a5a3a', 'wood'); v(0, 1.1, 0, 1.9, .14, .14, '#8a5a3a', 'wood'); } },
  // a masquerade mask and a shadow that has left, then come home
  shadow_gala: (v, g, ok) => { v(0, 1.4, 0, .8, .4, .08, '#e8c060', 'metal'); for (const s of [-1, 1]) g(s * .2, 1.4, .05, .18, .12, .02, '#1a1030'); v(.46, 1.05, 0, .06, .7, .06, '#8a2a6a', 'cloth', 0, 0, -.25); figure(v, ok ? -.6 : -1.1, '#8a2a6a', !ok); if (ok) { v(-.3, .03, .25, .8, .04, .4, '#1a1030'); gem(g, .5, 2.0, .18, '#ff8ab8'); } else { v(.8, .55, 0, .3, .9, .06, '#1a1030'); v(.8, 1.15, 0, .34, .3, .06, '#1a1030'); } },
  // the stuck drawer and then the open one
  shadow_archive: (v, g, ok) => { v(0, 1.0, -.2, 1.4, 2, .6, '#6a4a3a', 'wood'); for (let r = 0; r < 4; r++) { const open = ok && r === 2, z = open ? .42 : .12; v(0, .28 + r * .48, z, 1.2, .4, .1, '#a8743c', 'wood'); v(0, .28 + r * .48, z + .08, .3, .08, .06, '#e8c060', 'metal'); if (open) { v(0, .28 + r * .48 - .14, .14, 1.1, .1, .6, '#8a5a3a', 'wood'); gem(g, 0, 1.58, .24, '#fff2a8'); } } if (!ok) v(.5, .06, .5, .4, .04, .3, '#fff6e0', 'plain', 0, .6); },
  // a ring on a cushion behind thorns and then free
  shadow_citadel: (v, g, ok) => { v(0, .35, 0, .5, .7, .5, '#c8c0d0', 'stone'); v(0, .76, 0, .62, .14, .62, '#c83a5a', 'cloth'); for (const r of [0, .785]) v(0, 1.0, 0, .3, .3, .08, '#ffd23d', 'metal', 0, 0, r); gem(g, 0, 1.22, .14, '#c8f0ff'); if (ok) for (const [x, y] of [[-.7, .3], [.7, .5], [-.5, 1.1], [.55, 1.3]]) gem(g, x, y, .18, '#ff8ab8'); else for (let i = 0; i < 7; i++) { const a = i * .9; v(Math.cos(a) * .55, .8 + Math.sin(a * 2) * .4, Math.sin(a) * .5, .08, .9, .08, '#3a5a2a', 'bark', .5 * Math.sin(a), a, .7 * Math.cos(a)); } },
  // jar number one, shut and then opened
  shadow_mint: (v, g, ok) => { v(0, .3, 0, .8, .6, .8, '#5a5a70', 'stone'); v(0, 1.05, 0, .72, .9, .72, '#cfe8ff', 'metal'); v(ok ? .75 : 0, ok ? .12 : 1.58, ok ? .35 : 0, .56, .16, .56, '#8a6a3a', 'wood'); if (ok) { gem(g, 0, 1.95, .26, '#fff2a8'); for (const s of [-1, 1]) gem(g, s * .4, 2.25, .14, '#c8a8ff'); } else { g(0, .92, .38, .24, .34, .02, '#2a1440'); g(0, 1.2, .38, .26, .22, .02, '#2a1440'); } },

  // a board with a ladder broken and then mended
  game_ladders: (v, g, ok) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) v(-.6 + i * .4, .04, -.2 + j * .4, .38, .08, .38, (i + j) % 2 ? '#e84a4a' : '#f4f0e8'); for (const s of [-1, 1]) v(s * .28, 1.0, -.1, .1, 1.9, .1, '#8a5a2b', 'wood', 0, 0, ok ? 0 : s * .18); for (let i = 0; i < 5; i++) { if (!ok && (i === 2 || i === 3)) continue; v(0, .35 + i * .38, -.1, .56, .08, .08, '#c8955a', 'wood'); } if (ok) gem(g, 0, 2.2, .26, '#ffd23d'); else v(.6, .2, .3, .9, .14, .14, '#6ac84a', 'scale', 0, .5); },
  // a marble run jammed and then rolling
  game_marbles: (v, g, ok) => { for (let i = 0; i < 3; i++) v(i % 2 ? .1 : -.1, 1.5 - i * .5, 0, 1.6, .1, .44, '#8a9aff', 'metal', 0, 0, i % 2 ? .24 : -.24); v(-.95, .9, -.3, .1, 1.8, .1, '#6a4228', 'wood'); v(.95, .9, -.3, .1, 1.8, .1, '#6a4228', 'wood'); const at = ok ? [[-.4, 1.68], [.3, 1.14], [-.2, .68]] : [[-.62, 1.82], [-.34, 1.75], [-.06, 1.68]]; ['#ff5a8a', '#ffd23d', '#5ad8ff'].forEach((c, i) => { g(at[i][0], at[i][1], .02, .26, .26, .26, c); }); if (!ok) v(.24, 1.66, 0, .16, .34, .5, '#c8a040', 'metal'); },
  // a house of cards fallen and then stood
  game_cards: (v, g, ok) => { const card = (x, y, rz) => { v(x, y, 0, .06, .62, .46, '#f4f4f4', 'plain', 0, 0, rz); gem(g, x, y, .1, '#ff4a5a'); }; if (ok) { for (const x of [-.6, 0, .6]) { card(x - .15, .32, -.42); card(x + .15, .32, .42); } v(0, .66, 0, 1.5, .05, .46, '#f4f4f4'); for (const x of [-.3, .3]) { card(x - .15, .98, -.42); card(x + .15, .98, .42); } card(-.14, 1.6, -.42); card(.14, 1.6, .42); v(0, 1.3, 0, .9, .05, .46, '#f4f4f4'); } else for (let i = 0; i < 6; i++) v(-.6 + i * .24, .05 + i * .012, (i % 3) * .14 - .14, .62, .03, .44, '#f4f4f4', 'plain', 0, i * .7); },
  // a die teetering and then settled
  game_dice: (v, g, ok) => { v(0, .1, 0, 1.4, .18, 1, '#3a7a5a', 'cloth'); if (ok) { die(v, 0, .64, .9, 0); gem(g, 0, 1.55, .3, '#ffd23d'); } else { die(v, 0, .82, .9, .62); for (const s of [-1, 1]) g(s * .75, 1.3, 0, .06, .34, .04, '#ffffff', 'plain', 0, 0, s * .4); } },
  // a clock of planets stopped and then striking
  game_orrery: (v, g, ok) => { v(0, .5, 0, .2, 1, .2, '#c8a060', 'metal'); v(0, .1, 0, .9, .18, .9, '#6a4228', 'wood'); g(0, 1.3, 0, .46, .46, .46, ok ? '#ffd23d' : '#8a7a50'); const at = ok ? [1.2, 3.4, 5.3] : [-.1, 0, .1]; ['#5ad8ff', '#ff8a5a', '#c8a8ff'].forEach((c, i) => { const a = at[i], r = .55 + i * .24; v(Math.sin(a) * r / 2, 1.3 + Math.cos(a) * r / 2, -.02 * i, .05, r, .05, '#c8a060', 'metal', 0, 0, -a); g(Math.sin(a) * r, 1.3 + Math.cos(a) * r, -.02 * i, .2 - i * .02, .2 - i * .02, .2, c); }); },
  // a game table with a piece waiting, then crowned
  game_table: (v, g, ok) => { v(0, .66, 0, 1.6, .1, 1, '#2a6a4a', 'cloth'); for (const x of [-.7, .7]) for (const z of [-.4, .4]) v(x, .32, z, .12, .62, .12, '#6a4228', 'wood'); for (let i = 0; i < 4; i++) v(-.54 + i * .36, .73, .2, .32, .04, .32, i % 2 ? '#f4f0e8' : '#c83a5a'); const x = ok ? .54 : -.54; v(x, .86, .2, .22, .2, .22, '#5a8ad8'); v(x, 1.05, .2, .16, .18, .16, '#5a8ad8'); v(.2, .78, -.25, .24, .14, .24, '#f4f4f4'); if (ok) gem(g, x, 1.42, .24, '#ffd23d'); else { v(-.7, 1.0, -.3, .06, .6, .06, '#c8ccd8', 'metal'); g(-.7, 1.36, -.3, .14, .18, .14, '#ffc84a'); } }
};
