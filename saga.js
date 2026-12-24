// The Empty Chair (CONTRACT3_STORY 4.6): acts and unlocks, memories, cinematics, Gran's tablecloth map, the home
// camp, recap, saved progress and co-op sync. The data and save functions need no THREE and no DOM.
import { folk, babble } from './questkit.js';
import { createCampFolk } from './campfolk.js';
import { LEGS, ROAD_OF, ROAD_TITAN, MAP_BOSS as ROAD_BOSS } from './roads.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/* ================= the fifty-nine ================= */
// id, name, who lives there, their voice, their trouble, quest A, quest B. Order is the sync id: never reorder.
const ROWS = [
  ['birthday', 'The Birthday Siege', 'Sprinkles Mugg', [700, 12, 'square'], 'It is her 100th birthday and something ate her wish.', 'Relight the Hundred', 'The Uninvited'],
  ['kitchen', 'The Giant\'s Kitchen', 'Chef Crumb', [820, 14, 'square'], 'The giant is on holiday and the stove has sulked itself cold.', 'Wake the Big Stove', 'The Recipe on the High Shelf'],
  ['sleeper', 'The Sleeping Giant', 'Dozy Dilly', [330, 6, 'sine'], 'The giant will roll over unless his dream goes well.', 'Tuck Him In', 'Inside the Good Dream'],
  ['choco', 'The Chocolate Works', 'Foreman Fudge', [180, 7, 'square'], 'The big tap is jammed open and the floor is rising in brown.', 'Stop the Big Tap', 'The Last Perfect Truffle'],
  ['toybox', 'The Toybox', 'Buttons', [760, 10, 'triangle'], 'Somebody never came back to put them away, or to play.', 'Wind Them All Up', 'A Home for Lost Buttons'],
  ['shrine', 'The Lantern Moon Shrine', 'Grandpa Lum', [210, 5, 'sine'], 'The moon has drifted off and will not be coaxed back.', 'Coax the Moon Down', 'The Old Invitation'],
  ['rave', 'The Mushroom Rave', 'MC Toadstool', [480, 14, 'square'], 'A bite took the bass and nobody remembers how to dance.', 'Find the Lost Bass', 'The Shy Spore'],
  ['hive', 'The Honey Throne', 'Buzz Bellamy', [560, 13, 'sawtooth'], 'A bite opened the nursery comb to the cold.', 'Plug the Draught', 'The Royal Pillow'],
  ['carnival', 'The Carnival After Midnight', 'Barker Bixby', [300, 11, 'sawtooth'], 'The rides run, the riders are stuck, the off switch was eaten.', 'Last Ride Home', 'Win the Big Prize'],
  ['sky_farm', 'The Dry Well Farm', 'Farmer Posy', [380, 8, 'triangle'], 'Dry well, unionised carrots, one bean.', 'Turn the Windmill', 'The Carrot Strike'],
  ['sky_stalk', 'The Colossal Beanstalk', 'Old Tendril', [200, 5, 'sine'], 'The stalk is drooping and tired of holding everyone up.', 'Splint the Droop', 'The Ladybird Express'],
  ['sky_pastures', 'The Cloud Pastures', 'Mother Woolly', [430, 7, 'sine'], 'Her cow will not wake, her flock is loose.', 'Milk the Sleeping Cow', 'Build the Rainbow'],
  ['sky_works', 'The Weather Works', 'Gasket Gail', [520, 13, 'square'], 'The lever is nailed to OFF from the landlord\'s end.', 'Route the Rain', 'Test the Cloud Cannon'],
  ['sky_castle', 'The Cloud Castle', 'Sir Dusty', [140, 6, 'square'], '300 years at the gate without pay or a sit down.', 'Relieve the Guard', 'The Baron\'s Pantry'],
  ['sky_spire', 'The Spire Above the Storm', 'Miss Prudence', [350, 9, 'triangle'], 'Nine years unpaid; knows where everything is filed.', 'Open the Rain Vault', 'The First Page'],
  ['river_falls', 'The Great Falls', 'Nana Reed', [260, 6, 'triangle'], 'Her knees; the egg needs carrying.', 'Wake the Frozen Falls', 'A Coat for the Egg'],
  ['river_gorge', 'The Red Gorge', 'Rigger Moss', [240, 10, 'square'], 'Log gate shut, crew caged.', 'Raise the Log Gate', 'Share With the Raiders'],
  ['river_market', 'The Treetop Night Market', 'Auntie Plum', [190, 7, 'sine'], 'Lanterns out, stalls raided.', 'Open the Night Stalls', 'The Warm Brick Relay'],
  ['river_wheels', 'The Thousand Wheels', 'Old Barley', [160, 7, 'triangle'], 'Millstones off, flour gone to damp.', 'Gear the Great Wheel', 'The Loaf That Rose'],
  ['river_caves', 'The Singing Shaft', 'Pim Echo', [900, 10, 'sine'], 'An eel is swallowing the songs.', 'Gather the Echo', 'Light for the Deep Folk'],
  ['river_sea', 'The Coral Sea Stair', 'Lantern Oona', [320, 8, 'square'], 'Tide pools draining into the bite.', 'Plug the Drain', 'The Nursery Reef'],
  ['shadow_roofs', 'The Lamplit Roofs', 'Old Wick', [280, 8, 'triangle'], 'He has no shadow left to hide in.', 'Tail the Jar Cart', 'Lend Them a Shadow'],
  ['shadow_locks', 'The Lantern Locks', 'Lock-Keeper Lotte', [400, 10, 'square'], 'The barge slips through while her lamps lie.', 'Trap the Jar Barge', 'The Drowned Note'],
  ['shadow_gala', 'The Masquerade', 'Velvet Nix', [450, 11, 'sine'], 'Her own shadow is dancing with a duke.', 'Dance It Back', 'The Chandelier Job'],
  ['shadow_archive', 'The Drawer Tower', 'Archivist Quill', [220, 9, 'triangle'], 'Files loose, drawer nine stuck.', 'Open Drawer Nine', 'The Complaint Department'],
  ['shadow_citadel', 'The Thorn Citadel', 'Gravely Gus', [130, 9, 'square'], 'The Mint\'s seal ring is on the Bride\'s finger.', 'Seat the Families', 'Cut the Thorns'],
  ['shadow_mint', 'The Moth Mint', 'Smudge', [150, 6, 'sine'], '300 years holding a coat.', 'Jar Number One', 'Break the Counting Engine'],
  ['game_ladders', 'Mount Ladders', 'Sir Pipwick', [340, 10, 'square'], 'On square four since before Gran.', 'Past Square Four', 'Calm the Serpents'],
  ['game_marbles', 'The Marble Run', 'Marbella Roll', [640, 13, 'triangle'], 'The gates are jammed, marbles queue forever.', 'Build the Gutter', 'The Slowest Race'],
  ['game_cards', 'The Card Citadel', 'Knave Flimsy', [580, 12, 'sine'], 'Madam took his aces to hold up her game.', 'Rebuild the East Wing', 'Steal the Aces'],
  ['game_dice', 'The Dice Tower', 'Dotty Sixes', [500, 12, 'square'], 'The great die will not settle, so nothing is decided.', 'Settle the Great Die', 'The Lucky Forecast'],
  ['game_orrery', 'The Brass Orrery', 'Astra Tock', [270, 11, 'triangle'], 'Time is stuck at one minute to the end.', 'Strike the Hour', 'Catch the Comet Cook'],
  ['game_table', 'The Parlour Table', 'Barnaby Halfturn', [170, 5, 'sine'], 'Walked off mid-game and feels awful.', 'Finish Barnaby\'s Turn', 'The Piece Under the Board'],
  ['leviathan', 'Belly of the Leviathan', 'Captain Gulp', [120, 7, 'square'], 'The stomach ache will digest them all.', 'Find the Stowaway', 'Cure the Tummy Ache'],
  ['cathedral', 'The Drowned Cathedral', 'Sister Bubbles', [420, 7, 'sine'], 'The supper bell cannot be heard.', 'Ring the Supper Bell', 'The Choir of One'],
  ['clock', 'The Clockwork Heart', 'Tocky Sprocket', [680, 12, 'square'], 'A gear tooth is bitten; yesterday keeps repeating.', 'Mend the Bitten Tooth', 'The Minute That Got Away'],
  ['chess', 'The Mad King\'s Board', 'Sir Pawnsworth', [360, 10, 'square'], 'The king trades pawns to the Clearers to save himself.', 'The Pawns Go Home', 'Checkmate Over Lunch'],
  ['library', 'The Library That Bites', 'Professor Inkwell', [190, 9, 'sine'], 'The cookery shelf ran away.', 'Tame the Cookery Book', 'Quiet, Please'],
  ['lighthouse', 'The Last Lighthouse', 'Keeper Barnacle', [170, 6, 'triangle'], 'The edge is now thirty steps from the door.', 'Guide the Lost Boats', 'Over the Edge'],
  ['moon', 'The Quiet Moon', 'Comet Carla', [300, 8, 'sine'], 'Her long-glass is broken and the moon has a nibble.', 'Look Down', 'The Moon Cheese Mice'],
  ['blades', 'Graveyard of Giant Blades', 'Squire Nettle', [700, 10, 'triangle'], 'Last squire of a hero who did not come back.', 'What the Hero Wrote', 'Beat Swords Into Benches'],
  ['titanwalk', 'The Walking Mountain', 'Yodel Yanni', [440, 12, 'sawtooth'], 'The mountain is walking the wrong way, toward the edge.', 'Turn the Mountain', 'Rescue the Climbers'],
  ['charge', 'The Frozen Charge', 'Sergeant Shiver', [250, 13, 'square'], 'Thaw them and they fight; do not and they freeze.', 'One Fire Between Them', 'Unsaddle the Horse'],
  ['hoard', 'The Dragon\'s Hoard', 'Nervous Nigel', [540, 14, 'triangle'], 'The dragon counts coins to feel safe and will not stop.', 'Teach a Dragon to Share', 'Plates for a Thousand'],
  ['hourglass', 'The Hourglass Desert', 'Madame Sundial', [230, 6, 'sine'], 'When the sand is gone the desert stops.', 'Flip the Glass', 'The Caravan of Water'],
  ['eyes', 'The Forest of Watching Eyes', 'Old Owlbert', [110, 5, 'triangle'], 'Nothing here has slept since the bite.', 'Sing the Forest to Sleep', 'Follow the Thing That Blinked'],
  ['boneyard', 'The Boneyard of Gods', 'Digger Mags', [330, 9, 'square'], 'Somebody is taking god-bones to make a bigger chair for himself.', 'Put the Hand Back', 'The God\'s Last Recipe'],
  ['jelly', 'The Jellyfish Deep', 'Diver Blub', [800, 9, 'sine'], 'The mother bell is going out.', 'Rekindle the Mother Bell', 'Untangle the Little Ones'],
  ['railway', 'The Ghost Railway', 'Porter Hollis', [200, 8, 'sine'], 'The line is bitten through; passengers cannot arrive anywhere.', 'Lay the Last Track', 'Tickets to Anywhere'],
  ['kites', 'The Kite Monastery', 'Brother Noodle', [360, 7, 'triangle'], 'The wind stopped at the bite.', 'Call the Wind Back', 'Ride the Great Kite'],
  ['anvil', 'The Anvil of the World', 'Smitty Soot', [100, 7, 'square'], 'The hammer keeps its own time and will not work to order.', 'Forge the Great Ladle', 'Cool the Hammer\'s Temper'],
  ['origami', 'The Paper Valley', 'Auntie Crease', [480, 10, 'triangle'], 'Her paper folk have been torn by bites.', 'Fold a Bridge', 'Wake the Great Crane'],
  ['mirror', 'The Mirror Lake', 'Glimmer', [600, 8, 'sine'], 'Reflections are hoarding what their owners give away.', 'Make Friends With Yourself', 'The Door in the Water'],
  ['wedding', 'The Skeleton Wedding', 'Best Man Boney', [160, 12, 'square'], 'The feast is off; the cake collapsed.', 'Rebuild the Cake', 'The Missing Jaw, the Missing Ring'],
  ['pinball', 'The Pinball Cathedral', 'Flip Malone', [660, 15, 'sawtooth'], 'The sign is dark.', 'Spell the Sign', 'The Silver Passenger'],
  ['mammoth', 'The Great Thaw', 'Frosty Bertha', [130, 5, 'sine'], 'Her friend Muffin the mammoth is still in the ice.', 'Wake Muffin Gently', 'Haul the Long Table'],
  ['stairs', 'Stairs to Nowhere', 'Yesterday Yorick', [400, 9, 'triangle'], 'The memory is stuck on a doorstep.', 'Climb Back to That Night', 'Deliver the Unsent Note'],
  ['seed', 'The Seed of the World', 'Little Sprout', [880, 9, 'sine'], 'The seed will not sprout while everyone is frightened.', 'Grow the Feeding Tree', 'Replant a Bite'],
  ['volcano', 'The Throne on the Volcano', 'Ash Gertie', [240, 11, 'square'], 'The king is using her fire as his throne.', 'Take Back the Chairs', 'Light the Supper Fire'],
];

export const MAP_IDS = ROWS.map(r => r[0]);
const PALETTE = ['#ff8ab8', '#ffd23d', '#8ab8ff', '#c07a40', '#ff6a5a', '#ffb060', '#d07aff', '#ffc020', '#ff5a8a', '#e8c060', '#6ac86a', '#cfe8ff', '#5ad8d0', '#a8b8c8', '#b8a0ff', '#8ad8ff',
  '#e06a4a', '#a0d060', '#60b0a0', '#80c8ff', '#4ab8e8', '#8a9aff', '#d09a5a', '#ff9ad0', '#c8a878', '#b0b0c8', '#9a7ae0', '#f0e0a0', '#ff7a9a', '#70d0a0', '#d0a0e0', '#c8904a'];
export const PEOPLE = Object.fromEntries(ROWS.map((r, i) => [r[0], { id: r[0], name: r[1], npc: r[2], vo: r[3], line: r[4], quests: [r[5], r[6]], color: PALETTE[i % PALETTE.length] }]));

/* ================= acts, roads, bosses, memories ================= */
const ACT1 = MAP_IDS.slice(0, 9), ACT3 = MAP_IDS.slice(33, 49), ACT4 = MAP_IDS.slice(49, 59);
export const ROADS = {
  sky: { name: 'The Sky Is Overdue', color: '#8ad8ff', maps: MAP_IDS.slice(9, 15), ally: 'Baron Brumble', why: 'No rain, no soup. Somebody up there has all of it.' },
  river: { name: 'The Egg Goes Downriver', color: '#5ae8a0', maps: MAP_IDS.slice(15, 21), ally: 'Undertow', why: 'A supper needs a song. The river lays the oldest one.' },
  shadow: { name: 'Operation No Shadow', color: '#b88aff', maps: MAP_IDS.slice(21, 27), ally: 'Magistrate Vell', why: 'Our guests are going see-through. Find who has their shadows.' },
  parlour: { name: 'The Unfinished Game', color: '#ff8a8a', maps: MAP_IDS.slice(27, 33), ally: 'Madam Tallyho', why: 'Nib. What is in that box. Nib. NIB.' }
};
export const ACTS = [
  { n: 0, name: 'The Spill', maps: [], line: 'The bowl is empty, and something woke up.' },
  { n: 1, name: 'The Smell Stops', maps: ACT1, line: 'A bite is missing from the world. Gran says: go and ask round.' },
  { n: 2, name: 'One Road', maps: MAP_IDS.slice(9, 33), line: 'Four roads leave the valley. This supper needs one of them.' },
  { n: 3, name: 'The Bitten Country', maps: ACT3, line: 'He has a name. Not all of us can hear it yet.' },
  { n: 4, name: 'Setting the Table', maps: ACT4, line: 'Set the table. Win back the chairs.' },
  { n: 5, name: 'The Last Bowl', maps: [], line: 'Supper is ready. He is at the door.' }
];
export const BOSS_IDS = ['slimeking', 'wyrm', 'colossus', 'grumbletooth', 'the_referee', 'titan', 'voidking', 'finale',
  'aphid_empress', 'maestro_mantis', 'baron', 'sir_bloat', 'old_knot', 'undertow', 'nosegay', 'madame_mimicry', 'vell', 'lord_ricochet', 'dame_domino', 'tallyho'];
// the map bosses are fought inside their map, so helping the map counts them; the road's titan is its own gate
const ROAD_IDS = Object.keys(ROADS);
export const BOSS_GATES = {
  slimeking: { name: 'King Gloop', when: 'the end of Act I', who: 'Gran', line: 'That is my STEW. Get my ladle out of it.' },
  wyrm: { name: 'The Cold Wyrm', when: 'after three Act III maps', who: 'Nib', line: 'It is cold like an empty kitchen.' },
  colossus: { name: 'The Colossus', when: 'after five Act III maps', who: 'Digger Mags', line: 'Somebody woke a god without breakfast.' },
  grumbletooth: { name: 'Grumbletooth', when: 'optional', map: 'titanwalk', optional: true, who: 'Yanni', line: 'He has a toothache!' },
  the_referee: { name: 'The Referee', when: 'optional', map: 'pinball', optional: true, who: 'Flip', line: 'BING! He says suppers are against the rules!' },
  titan: { name: 'The Titan', when: 'before the volcano', who: 'Soot', line: 'He thinks the fire is his. Ask him nicely. Then hard.' },
  voidking: { name: 'Mordax the Void King', when: 'the end of the volcano', map: 'volcano', who: 'Mordax', line: 'Someone always goes without. Shall it be you?' },
  road_sky: { name: 'Baron Brumble', when: 'the end of the sky road', who: 'Gran', line: 'He lent me that winter. Go and settle it.' },
  road_river: { name: 'Undertow', when: 'the end of the river road', who: 'Nib', line: 'She has the egg, and she is not sharing.' },
  road_shadow: { name: 'Magistrate Vell', when: 'the end of the shadow road', who: 'Gran', line: 'Jar number one. Bring it home.' },
  road_parlour: { name: 'Madam Tallyho', when: 'the end of the parlour road', who: 'Nib', line: 'Beat her and we all get out of the box.' },
  finale: { name: 'Old Bottomless', when: 'Act V', who: 'Gran', line: 'Nobody swings in anger. He is hungry, not wicked. Feed him a beating.' }
};
export const MEMORIES = [
  ['m1', 'It bites like one of us.'], ['m2', 'Small portion. For the little one at the door.'], ['m3', 'Lent: one winter of rain to G. Gristle, to stretch a soup.'], ['m4', 'Hush now, Pud.'],
  ['m5', 'PUDDING. Age six. Still waiting. Would not stop crying.'], ['m6', 'He never got his turn.'], ['m7', 'I stopped putting the bowl out.'], ['m8', 'Wait there, love. I will call you when there is enough.'],
  ['m9', 'I waited really well.'], ['m10', 'There was enough. I counted. I wanted seconds.']
].map(([id, line]) => ({ id, line }));
const UNTAKEN = { m3: 'The Baron lent me a winter of rain once. To stretch a soup.', m4: 'The river egg knows my lullaby. There is a name in it. Pud.', m5: 'Vell has him in jar one. Six years old, waiting at a door.', m6: 'A little game piece, on the doorstep square. He never got his turn.' };
const CHAIR_MARKS = [[3, 'lanterns'], [8, 'fire'], [12, 'band'], [24, 'bunting'], [40, 'tents'], [59, 'ladle']];

/* ================= the save ================= */
// road: the road being walked (r), which walk of it this is (t) and how many stops are done (at); trips: walks finished
export function newSave() { return { v: 1, q: new Array(59).fill(0), boss: 0, seen: [], cur: null, last: '', brisket: 0, road: null, trips: {} }; }
// whatever was stored, hand back a whole save
function sound(o) {
  const s = newSave();
  if (!o || o.v !== 1 || !Array.isArray(o.q)) return s;
  s.q = s.q.map((_, i) => (o.q[i] | 0) & 3);
  s.boss = (o.boss | 0) & ((1 << BOSS_IDS.length) - 1);
  s.seen = Array.isArray(o.seen) ? o.seen.filter(x => typeof x === 'string') : [];
  s.cur = o.cur && MAP_IDS.includes(o.cur.m) ? { m: o.cur.m, q: o.cur.q & 1, step: clamp(o.cur.step | 0, 0, 5) } : null;
  s.last = MAP_IDS.includes(o.last) ? o.last : '';
  s.brisket = o.brisket ? 1 : 0;
  s.road = o.road && ROAD_IDS.includes(o.road.r) ? { r: o.road.r, t: o.road.t & 255, at: clamp(o.road.at | 0, 0, 3) } : null;
  for (const r of ROAD_IDS) if (o.trips?.[r] > 0) s.trips[r] = o.trips[r] & 255;
  return s;
}
const beaten = (s, id) => !!(s.boss >> BOSS_IDS.indexOf(id) & 1);
const helped = (s, id) => s.q[MAP_IDS.indexOf(id)] > 0;
const count = (s, list) => list.filter(id => helped(s, id)).length;
const chairsOf = s => s.q.filter(v => v).length;
// a road is walked once its titan is beaten (or, for an old save, once all six of its places were helped)
const roadsDone = s => ROAD_IDS.filter(r => beaten(s, ROAD_TITAN[r]) || count(s, ROADS[r].maps) === 6);

// which places are actually in the game. Unshipped ones are never offered, and Act II (the climb maps) passes by
// itself until two of its roads are complete sets.
let SHIPPED = () => true, TITLES = {};
export function setShipped(has, titles = {}) { SHIPPED = has; TITLES = titles; }
const roadsReady = has => Object.values(ROADS).some(r => r.maps.every(has));
// the three places of one walk down a road; a place that is not in this build is stood in for by its twin
export const legsOf = (r, t, has = SHIPPED) => LEGS[r][t & 1].map((id, i) => has(id) ? id : LEGS[r][~t & 1][i]).filter(has);
// the next stop of the road being walked, or each road's first stop while none is chosen
export function nextStops(save, has = SHIPPED) {
  if (save.road) return [legsOf(save.road.r, save.road.t, has)[save.road.at]].filter(Boolean);
  const turn = ROAD_IDS.reduce((n, r) => n + (save.trips?.[r] | 0), 0);     // the camp shows the roads in a new order each campaign
  return ROAD_IDS.map((_, i) => ROAD_IDS[(i + turn) % 4]).map(r => legsOf(r, save.trips?.[r] | 0, has)[0]).filter(Boolean);
}
// Act II was passed automatically before the roads could be walked: a save that is already beyond it stays there
const beyond = s => count(s, ACT3) > 0 || count(s, ACT4) > 0 || ['wyrm', 'colossus', 'titan', 'voidking', 'finale'].some(b => beaten(s, b)) || s.seen.includes('a3_in') || s.seen.includes('a3_in_alt');

export function progress(save, has = SHIPPED) {
  const chairs = chairsOf(save), others1 = count(save, ACT1.slice(1));
  const a1 = (helped(save, 'birthday') ? 1 : 0) + Math.min(2, others1);
  const roads = roadsDone(save).length;
  const lev = helped(save, 'leviathan'), n3 = count(save, ACT3), a3 = (lev ? 1 : 0) + Math.min(4, n3 - (lev ? 1 : 0));
  const stairs = helped(save, 'stairs'), n4 = count(save, ACT4.filter(m => m !== 'stairs' && m !== 'volcano')), a4 = (stairs ? 1 : 0) + Math.min(2, n4);
  const spilled = save.seen.includes('spill') || chairs > 0;
  const p1 = a1 === 3 && beaten(save, 'slimeking');
  const p2 = p1 && (roads >= 1 || !roadsReady(has) || beyond(save));
  const p3 = p2 && a3 === 5 && beaten(save, 'wyrm') && beaten(save, 'colossus');
  const p4 = p3 && helped(save, 'volcano') && beaten(save, 'voidking');
  const act = !spilled ? 0 : !p1 ? 1 : !p2 ? 2 : !p3 ? 3 : !p4 ? 4 : 5;
  const open = helped(save, 'birthday') ? [...ACT1] : ['birthday'];
  if (act >= 2) for (const id of nextStops(save, has)) if (!open.includes(id)) open.push(id);
  if (act >= 3) open.push(...(lev ? ACT3 : ['leviathan']));
  if (act >= 4) open.push(...ACT4.filter(m => m !== 'volcano' || (a4 === 3 && beaten(save, 'titan'))));
  // anywhere already helped can always be revisited
  MAP_IDS.forEach((id, i) => { if (save.q[i] && !open.includes(id)) open.push(id); });
  for (let i = open.length - 1; i >= 0; i--) if (!has(open[i])) open.splice(i, 1);
  const need = act <= 0 ? { have: 0, of: 1 } : act === 1 ? { have: a1, of: 3 } : act === 2 ? { have: save.road?.at ?? 0, of: (save.road ? legsOf(save.road.r, save.road.t, has).length : 3) + 1 } : act === 3 ? { have: a3, of: 5 } : act === 4 ? { have: a4 + (helped(save, 'volcano') ? 1 : 0), of: 4 } : { have: beaten(save, 'finale') ? 1 : 0, of: 1 };
  const walked = save.road && save.road.at >= legsOf(save.road.r, save.road.t, has).length;     // the titan waits
  const gate = walked && act >= 2 ? 'road_' + save.road.r : act === 1 && a1 === 3 ? 'slimeking'
    : act === 3 && n3 >= 3 && !beaten(save, 'wyrm') ? 'wyrm' : act === 3 && n3 >= 5 && !beaten(save, 'colossus') ? 'colossus'
    : act === 4 && helped(save, 'volcano') && !beaten(save, 'voidking') ? 'voidking' : act === 4 && a4 === 3 && !beaten(save, 'titan') ? 'titan'
    : act === 5 && !beaten(save, 'finale') ? 'finale' : null;
  return { act, open, need, gate, chairs };
}

function unlocked(s) {
  const r = roadsDone(s), m = [];
  if (helped(s, 'birthday')) m.push('m1');
  if (helped(s, 'kitchen')) m.push('m2');
  if (r.includes('sky')) m.push('m3');
  if (r.includes('river')) m.push('m4');
  if (r.includes('shadow')) m.push('m5');
  if (r.includes('parlour')) m.push('m6');
  if (r.length >= 1) m.push('m7');
  if (count(s, ACT3) >= 3) m.push('m8');
  if (helped(s, 'stairs')) m.push('m9');
  if (helped(s, 'volcano')) m.push('m10');
  return m;
}
export const journal = save => unlocked(save).map(id => MEMORIES.find(m => m.id === id));

// a quest finished (mapId, 0|1) or a boss beaten (bossId); returns the new save and what it set off
export function complete(save, mapId, qIndex = 0) {
  const s = sound(save), events = [], before = progress(s), mem = unlocked(s), roads = roadsDone(s), chairs = before.chairs;
  if (mapId?.startsWith?.('road_')) mapId = ROAD_TITAN[mapId.slice(5)];
  const i = MAP_IDS.indexOf(mapId), had = i >= 0 && s.q[i] > 0, hadBoss = s.boss;
  if (i >= 0) {
    s.q[i] |= 1 << (qIndex & 1); s.last = mapId; s.cur = null;
    if (ROAD_BOSS[mapId]) s.boss |= 1 << BOSS_IDS.indexOf(ROAD_BOSS[mapId]);
    // the campaign's road: the first stop chooses it, each stop in turn walks it
    const r = ROAD_OF[mapId];
    if (r) {
      if (!s.road && legsOf(r, s.trips[r] | 0)[0] === mapId) s.road = { r, t: s.trips[r] | 0, at: 0 };
      if (s.road?.r === r) { const legs = legsOf(r, s.road.t); if (legs[s.road.at] === mapId && ++s.road.at === legs.length) events.push({ k: 'cine', id: `road_${r}_peak` }); }
    }
    if (!s.seen.includes('spill')) s.seen.push('spill');
  } else if (BOSS_IDS.includes(mapId)) s.boss |= 1 << BOSS_IDS.indexOf(mapId);
  else return { save: s, events };
  if (s.road && ROAD_TITAN[s.road.r] === mapId) { s.trips[s.road.r] = (s.trips[s.road.r] | 0) + 1; s.road = null; }
  const after = progress(s), now = roadsDone(s), add = (k, id) => events.push({ k, id });
  const fresh = id => !(hadBoss >> BOSS_IDS.indexOf(id) & 1) && beaten(s, id);
  if (mapId === 'leviathan' && !had) { s.brisket = 1; add('cine', 'a3_brisket'); }
  for (const r of now) if (!roads.includes(r)) add('cine', `road_${r}_out`);
  for (const id of unlocked(s)) if (!mem.includes(id)) add('memory', id);
  if (fresh('slimeking')) add('cine', 'a1_end');
  if (!roads.length && now.length) add('cine', 'confession');
  if (after.act > before.act) {
    add('act', ['0', 'I', 'II', 'III', 'IV', 'V'][after.act]);
    if (before.act === 3) add('cine', 'a3_end');
    if (before.act === 4) add('cine', 'a4_end');
    if (after.act === 2 && before.act < 2 && roadsReady(SHIPPED)) add('cine', 'roads_open');
    // a build without the roads hears the confession on the way past them
    if (after.act === 3 && before.act < 2) { add('cine', 'confession'); add('cine', 'a3_in_alt'); }
    else if (after.act === 3) add('cine', 'a3_in');
    if (after.act === 4) add('cine', 'a4_in');
    if (after.act === 5) add('cine', 'last_supper');
  }
  if (fresh('finale')) add('cine', 'epilogue');
  if (after.gate && after.gate !== before.gate) add('boss', after.gate);
  for (const [n, id] of CHAIR_MARKS) if (chairs < n && after.chairs >= n) add('camp', id);
  if (!roads.length && now.length) add('camp', 'road');
  return { save: s, events };
}

export function recap(save, packs) {
  const p = progress(save), name = id => packs?.[id]?.npc?.name ?? PEOPLE[id]?.npc;
  const guest = save.last ? `${name(save.last)} took a chair.` : 'No chairs filled yet. The first door is a birthday.';
  let thread;
  if (p.gate) thread = `${BOSS_GATES[p.gate].name} is waiting.`;
  else {
    const want = p.act <= 1 ? (helped(save, 'birthday') ? ACT1 : ['birthday']) : p.act === 2 ? nextStops(save)
      : p.act === 3 ? (helped(save, 'leviathan') ? ACT3 : ['leviathan']) : p.act === 4 ? (helped(save, 'stairs') ? ACT4 : ['stairs']) : [];
    const next = p.act === 2 ? want[0] : want.find(id => !helped(save, id));
    const j = journal(save);
    thread = next ? `Next: ${PEOPLE[next].name}.` : j.length ? j[j.length - 1].line : 'Every door has been knocked on.';
  }
  return [ACTS[p.act].line, guest, thread];
}

export function allies(save) {
  const r = roadsDone(save);
  return { rain: r.includes('sky'), decoy: r.includes('shadow'), tongue: r.includes('river'), reroll: r.includes('parlour'), light: r.includes('river'), fork: helped(save, 'leviathan'), bowls: Math.floor(chairsOf(save) / 8) };
}

/* ---------- sync: 118 quest bits and 20 boss bits in 24 characters ---------- */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function pack(save, run = {}) {
  const bits = [];
  for (const v of save.q) bits.push(v & 1, v >> 1 & 1);
  for (let i = 0; i < 20; i++) bits.push(save.boss >> i & 1);
  let f = '';
  for (let i = 0; i < 144; i += 6) { let n = 0; for (let k = 0; k < 6; k++) n |= (bits[i + k] ?? 0) << k; f += B64[n]; }
  const road = save.road ? [ROAD_IDS.indexOf(save.road.r), save.road.t, save.road.at] : 0;
  return { g: [run.m ? MAP_IDS.indexOf(run.m) : -1, run.q ?? -1, run.step ?? -1, run.cine ? CINE_IDS.indexOf(run.cine) : -1, run.shot ?? 0, run.cursor ?? -1, road], f };
}
export function unpack(obj) {
  const q = new Array(59).fill(0);
  let boss = 0;
  const f = typeof obj?.f === 'string' && obj.f.length === 24 ? obj.f : 'AAAAAAAAAAAAAAAAAAAAAAAA';
  for (let i = 0; i < 138; i++) {
    const bit = B64.indexOf(f[i / 6 | 0]) >> (i % 6) & 1;
    if (!bit) continue;
    if (i < 118) q[i >> 1] |= 1 << (i & 1); else boss |= 1 << (i - 118);
  }
  const g = Array.isArray(obj?.g) ? obj.g : [];
  const road = Array.isArray(g[6]) && ROAD_IDS[g[6][0]] ? { r: ROAD_IDS[g[6][0]], t: g[6][1] & 255, at: clamp(g[6][2] | 0, 0, 3) } : null;
  return { q, boss, road, run: { m: MAP_IDS[g[0]] ?? null, q: g[1] ?? -1, step: g[2] ?? -1, cine: CINE_IDS[g[3]] ?? null, shot: g[4] ?? 0, cursor: g[5] ?? -1 } };
}

/* ================= cinematics ================= */
// shot: [set, camera from, camera to, look at, seconds, who, line, action, sound]
const S = (set, a, b, look, dur, who = '', line = '', act = '', sfx = '') => ({ set, cam: [a, b], look, dur, who, line, do: act, sfx });
const DOOR = [0, 1, -6];
const CINE = {
  spill: [
    S('camp', [-9, 7, 9], [-3.5, 3.2, 1.5], DOOR, 5, 'Gran', 'Bowl by the door, noodle-heads. Same as every night.', 'setBowl', 'chime'),
    S('camp', [6, 2.6, 2], [3, 2.2, 0], [0, 1, -4], 4.4, 'Nib', 'Got it, got it, got i-', 'nibRun'),
    S('camp', [2.6, 3.4, 1.4], [1.2, 2.2, -.6], [0, .5, -4.6], 5.4, '', '', 'stewOver', 'spill'),
    S('camp', [-5, 4.5, 6], [-3, 3.4, 3], [0, 1, -4], 5, 'Nib', 'It is fine! It is only soup! It is only ALL the soup.', 'nightCamp', 'wind'),
    S('camp', [3, 3, -3], [2, 8.5, 6], [12, 7, -23], 7, '', '', 'dawnBite', 'bite'),
    S('camp', [-4.5, 2.4, .5], [-2.8, 1.9, -1.4], [-1.4, 1.1, -5], 4.6, 'Gran', 'Oh. Oh, he is up.', 'granSits', 'sad'),
    S('camp', [3.5, 2.6, 1], [2.6, 2.2, -.2], [-.2, 1, -4.8], 4.6, 'Nib', 'Who is up? Gran? Who has teeth that big?', 'ask'),
    S('camp', [0, 3, 2.4], [0, 2.4, .2], [0, 1, -4.8], 5.6, 'Gran', 'Something too hungry for one kitchen. Get your boots.', 'ladle', 'fanfare')
  ],
  a1_end: [
    S('camp', [-3, 3.2, 2.4], [-1, 2.5, 1], [1, 1.1, -3.8], 5, 'Gran', 'My ladle! And my own stew wearing it as a hat.', 'gloop', 'boom'),
    S('table', [-7, 4.5, 16], [0, 5, 15], [0, 1.2, 5], 6, 'Gran', 'One pot will never fill that belly. So we ask round.', 'askRound', 'chime'),
    S('camp', [4, 2.4, 2], [6, 2.4, 2], [3, 1.2, -3], 5, 'Brisket', 'Ask round? I shall simply STAB it. Toodle-oo!', 'brisketRuns', 'clang')
  ],
  confession: [
    S('camp', [-5, 3, 3], [-3, 2.4, .5], [-.4, 1, -4.8], 4.6, 'Nib', 'It is my fault. If I had not tripped, none of it.', 'nibSad'),
    S('camp', [3, 2.4, 0], [2, 2, -1], [-1, 1, -5], 4.4, 'Gran', 'Sit. It was never your pot, sprout.', 'sitTogether'),
    S('camp', [-2, 1.8, -1], [-1.4, 1.5, -2.6], [0, .5, -5.4], 5.4, 'Gran', 'I did not fill the door bowl that night. I was tired.', 'emptyBowl', 'sad'),
    S('camp', [0, 3, 3], [0, 9, 16], [0, 2, -10], 6.4, 'Gran', 'Nine hundred years. I thought: nobody is coming.', 'emptyBowl', 'wind'),
    S('camp', [2.5, 2, -1.5], [2, 1.8, -2], [.4, 1, -5], 3.4, 'Nib', 'Somebody was.', 'sitTogether'),
    S('camp', [-2.6, 2, -1.5], [-2, 1.8, -2], [-1, 1, -5], 4, 'Gran', 'Somebody was.', 'sitTogether', 'chime')
  ],
  a3_in: [
    S('map', [0, 30, 26], [0, 24, 20], [0, 0, 0], 4.4, '', '', 'mapAll', 'drum'),
    S('camp', [-4, 3, 2], [-2, 2.6, 0], [-1, 1.2, -5], 5.4, 'Gran', 'All that way, and still he grows. Those are not mountains.', 'granPoints'),
    S('camp', [0, 5, 4], [0, 9, 12], [6, 6, -34], 6, 'Gran', 'Those are bite marks.', 'bitesAll', 'bite')
  ],
  roads_open: [
    S('map', [0, 30, 26], [0, 22, 19], [0, 0, 0], 4, '', '', 'mapAll', 'drum'),
    S('camp', [-4, 3, 2], [-2, 2.6, 0], [-1, 1.2, -5], 5.4, 'Gran', 'Four roads out of this valley. One will do for this supper.', 'granPoints'),
    S('camp', [1, 4, 6], [0, 6, 10], [0, 1, -5], 4.2, 'Nib', 'Then we pick a door and go. Right to the end of it.', 'ask', 'chime')
  ],
  a3_brisket: [
    S('camp', [4, 2.4, 1], [3, 2, -.5], [1.6, 1, -4.4], 5, 'Brisket', 'Do not look at me. I was winning. From inside.', 'brisketSoggy', 'clang'),
    S('camp', [0, 1.8, -1], [.6, 1.6, -1.8], [1.6, 1, -4.4], 4.6, 'Brisket', '...Nobody ever asked ME to supper.', 'brisketSoggy', 'sad'),
    S('camp', [-2, 2.6, 1], [-1, 2.2, 0], [.8, 1, -4.4], 4.4, 'Nib', 'I am asking. Bring the fork.', 'nibOffers', 'chime')
  ],
  a3_end: [
    S('table', [9, 4.5, 15], [4, 3.6, 13], [0, 1.4, 6], 4, '', '', 'mordaxComes', 'drum'),
    S('table', [-3, 2.8, 13], [-1.6, 2.5, 11.4], [0, 1.8, 6.2], 6, 'Mordax', 'Such a long table. How many chairs can you spare?', 'mordaxSpeaks', 'sad'),
    S('table', [0, 6, 17], [6, 7.5, 19], [3.5, 1, 6], 5.4, '', '', 'clearersTake', 'clang')
  ],
  a4_in: [
    S('camp', [-3, 2.4, .5], [-2, 2, -1], [-1.2, 1.1, -5], 5.4, 'Gran', 'His name is Pudding. I said it.', 'emptyBowl', 'chime'),
    S('table', [-11, 4, 15], [0, 6, 16], [0, 1, 5], 6, 'Gran', 'Now lay me a table fit for him.', 'askRound', 'fanfare'),
    S('table', [0, 9, 18], [0, 14, 27], [0, 1, 3], 4.4, '', '', 'askRound')
  ],
  a4_end: [
    S('table', [-3, 2.8, 13], [-1.6, 2.4, 11], [0, 1.6, 6.2], 6, 'Mordax', 'Someone always goes without. I only choose who.', 'mordaxSpeaks', 'drum'),
    S('table', [3, 2.6, 12], [2, 2.3, 11], [.5, 1.1, 6.4], 5, 'Nib', 'Then budge up. You can have mine.', 'nibChair', 'chime'),
    S('table', [0, 4.5, 15], [0, 7, 19], [0, 1, 5], 4.4, '', '', 'nibChair', 'fanfare')
  ],
  last_supper: [
    S('table', [-10, 4, 15], [-3, 5, 15], [0, 1, 5], 5.4, 'Gran', 'Everyone here? Sit. Door open. Bowl on the step.', 'askRound', 'chime'),
    S('camp', [0, 2.2, -.5], [0, 1.6, -2.4], [0, .5, -5.4], 3.4, '', '', 'setBowl'),
    S('camp', [-1, 2.6, 2], [-2, 3.4, 5], [7, 6, -23], 4.4, 'Nib', 'Gran. The hill is moving.', 'hillMoves', 'drum'),
    S('camp', [-3, 2.4, 6], [-2, 3.4, 15], [6, 14, -34], 5.6, '', '', 'puddingRises', 'boom')
  ],
  epilogue: [
    S('camp', [-14, 7, 18], [6, 9, 20], [4, 3, -14], 6, '', '', 'hillsBack', 'fanfare'),
    S('table', [-4, 3, 12.6], [-1, 2.5, 11], [.3, 1, 6], 5.4, '', '', 'puddingSleeps'),
    S('table', [6, 3.4, 13], [3, 3, 12], [2, 1, 6.2], 5.4, '', '', 'washingUp'),
    S('table', [0, 5, 16], [0, 8, 21], [0, 1, 5], 6, 'Gran', 'Same time tomorrow. ALL of you.', 'allCheer', 'chime')
  ]
};
for (const [r, def] of Object.entries(ROADS)) {
  CINE[`road_${r}_in`] = [
    S('map', [0, 26, 24], [0, 18, 16], [0, 0, 0], 3.6, '', '', 'road:' + r, 'chime'),
    S('camp', [-3.5, 2.6, 1], [-2.4, 2.2, -.6], [-1.2, 1.1, -5], 5.6, 'Gran', def.why, 'granPoints'),
    S('camp', [1, 4, 6], [0, 6, 10], [0, 1, -5], 3.4, '', '', 'setOff:' + r, 'fanfare')
  ];
}
const PEAK = { sky: 'Top of the sky, noodle-heads. The Baron is home.', river: 'There is the sea. Mind her. She is only worried.', shadow: 'The Magistrate has it. Ask nicely, then firmly.', parlour: 'Last square. She will not let you off the board for free.' };
for (const [r, line] of Object.entries(PEAK)) {
  CINE[`road_${r}_peak`] = [
    S('camp', [-4, 3, 2], [-2, 2.6, 0], [-1, 1.2, -5], 5.4, 'Gran', line, 'granPoints', 'drum'),
    S('camp', [1, 4, 6], [0, 6, 10], [0, 1, -5], 3.4, '', '', 'setOff:' + r, 'fanfare')
  ];
}
const OUT = { sky: ['I shall bring rain. Itemised.', 'baron'], river: ['I bring the baby. And my own pan.', 'undertow'], shadow: ['I will attend. I will sit in the dark bit.', 'vell'], parlour: ['I will come. Nobody ends anything without telling me.', 'tallyho'] };
for (const [r, [line, who]] of Object.entries(OUT)) {
  CINE[`road_${r}_out`] = [
    S('table', [8, 4, 15], [4, 3.2, 13], [1.6, 1.4, 6.6], 3.6, '', '', 'arrive:' + who, 'fanfare'),
    S('table', [-.6, 2.8, 12.6], [.6, 2.4, 11.4], [1.9, 1.6, 6.6], 5.6, ROADS[r].ally, line, 'speak:' + who),
    S('table', [0, 5, 16], [-4, 6.4, 17], [1.4, 1, 5.6], 3.4, '', '', 'seat:' + who, 'chime')
  ];
}
// each memory: what the eye sees in three slow looks, then the journal line
const LOOKS = [[[-4.5, 3.4, 6], [-2.5, 2.8, 5], [0, 1, 0]], [[3.4, 2, 3.6], [2.2, 1.7, 2.8], [0, .9, 0]], [[0, 3, 6.5], [0, 4.6, 9], [0, 1, 0]]];
const WHOSE = { m1: 'birthday', m2: 'kitchen', m3: 'ledger', m4: 'egg', m5: 'jar', m6: 'board', m7: 'door', m8: 'winter', m9: 'step', m10: 'table' };
for (const m of MEMORIES) CINE[m.id] = LOOKS.map(([a, b, look], i) => S('memory', a, b, look, i === 2 ? 6 : 3.6, i === 2 ? 'A memory' : '', i === 2 ? m.line : '', m.id + ':' + i, i === 0 ? 'music' : ''));
export const CINES = Object.fromEntries(Object.entries(CINE).map(([id, shots]) => [id, { id, shots }]));
const CINE_IDS = ['spill', 'a1_end', 'road_sky_in', 'road_sky_out', 'road_river_in', 'road_river_out', 'road_shadow_in', 'road_shadow_out', 'road_parlour_in', 'road_parlour_out',
  'confession', 'a3_in', 'a3_brisket', 'a3_end', 'a4_in', 'a4_end', 'last_supper', 'epilogue', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'a3_in_alt', 'camp_plan',
  'roads_open', 'road_sky_peak', 'road_river_peak', 'road_shadow_peak', 'road_parlour_peak'];
export const shotSeconds = shot => Math.max(shot.dur, shot.line.length / 26 + 2.2);

/* ================= little builders for the sets ================= */
// a builder whose boxes land moved and turned: for props and for figures placed in bulk
function shift(b, x, y, z, yaw = 0, s = 1) {
  const c = Math.cos(yaw), n = Math.sin(yaw);
  return { box(px, py, pz, w, h, d, col, kind, rx = 0, ry = 0, rz = 0) { b.box(x + (px * c + pz * n) * s, y + py * s, z + (-px * n + pz * c) * s, w * s, h * s, d * s, col, kind, rx, ry + yaw, rz); return this; }, mesh() {}, get size() { return b.size; } };
}
function parts(THREE, kit, parent, fn, at = [0, 0, 0], mats) {
  const g = new THREE.Group(); g.position.set(...at); parent.add(g);
  const b = kit.builder(1.6), l = kit.builder(1.6);
  fn(b, l);
  b.mesh(g, mats?.[0] ?? kit.MATS.body); l.mesh(g, mats?.[1] ?? kit.MATS.glow);
  return g;
}
const drop = g => { g.parent?.remove(g); g.traverse(o => o.geometry?.dispose()); };
// flatten a posed figure into one geometry per material, so fifty guests cost two draws
function bake(THREE, root, into) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  root.traverse(o => {
    if (!o.isMesh || !o.visible || !o.geometry.attributes.tile) return;
    let set = into.get(o.material);
    if (!set) into.set(o.material, set = { position: [], normal: [], color: [], uv: [], tile: [] });
    nm.getNormalMatrix(o.matrixWorld);
    const a = o.geometry.attributes;
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld); set.position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); set.normal.push(v.x, v.y, v.z);
      set.color.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); set.uv.push(a.uv.getX(i), a.uv.getY(i)); set.tile.push(a.tile.getX(i), a.tile.getY(i));
    }
  });
}
function baked(THREE, map, parent) {
  const g = new THREE.Group(); parent.add(g);
  for (const [mat, set] of map) {
    const geo = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['tile', 2]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(set[name], size));
    geo.computeBoundingSphere();
    g.add(new THREE.Mesh(geo, mat));
  }
  return g;
}
// one instanced mesh of little cubes: stew, steam, confetti, motes
function sparks(THREE, scene, max = 420) {
  const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const mesh = new THREE.InstancedMesh(geo, mat, max), d = new THREE.Object3D(), col = new THREE.Color();
  mesh.frustumCulled = false; scene.add(mesh);
  const list = [];
  for (let i = 0; i < max; i++) { d.scale.setScalar(0); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, col.set('#ffffff')); }
  return {
    add(x, y, z, color, { n = 1, spread = .1, v = [0, 0, 0], jit = .5, g = 0, life = 1.4, size = .12 } = {}) {
      for (let k = 0; k < n && list.length < max; k++) {
        const r = () => (Math.random() - .5) * 2;
        list.push({ x: x + r() * spread, y: y + r() * spread, z: z + r() * spread, vx: v[0] + r() * jit, vy: v[1] + r() * jit, vz: v[2] + r() * jit, g, t: 0, life: life * (.7 + Math.random() * .6), size, c: Array.isArray(color) ? color[Math.random() * color.length | 0] : color });
      }
    },
    step(dt) {
      let i = 0;
      for (let k = list.length - 1; k >= 0; k--) { const p = list[k]; p.t += dt; if (p.t > p.life) { list.splice(k, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      for (const p of list) { d.position.set(p.x, p.y, p.z); d.scale.setScalar(p.size * (1 - (p.t / p.life) ** 3)); d.rotation.set(p.t * 3, p.t * 2, 0); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, col.set(p.c)); i++; }
      mesh.count = i; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
    clear() { list.length = 0; },
    dispose() { geo.dispose(); mat.dispose(); scene.remove(mesh); }
  };
}
function skydome(THREE, scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#141236') }, horizon: { value: new THREE.Color('#4a3478') } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 vDir; void main(){ float h=normalize(vDir).y; float k=floor(smoothstep(-0.02,0.5,h)*24.0)/24.0; gl_FragColor=vec4(mix(horizon,top,k),1.0); \n#include <colorspace_fragment>\n }'
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 20, 12), mat); mesh.renderOrder = -10; mesh.frustumCulled = false; scene.add(mesh);
  return { set(top, horizon) { mat.uniforms.top.value.set(top); mat.uniforms.horizon.value.set(horizon); }, mix(a, b, k) { mat.uniforms.top.value.set(a[0]).lerp(new THREE.Color(b[0]), k); mat.uniforms.horizon.value.set(a[1]).lerp(new THREE.Color(b[1]), k); }, dispose() { mesh.geometry.dispose(); mat.dispose(); } };
}

/* ---------- the people of the story ---------- */
// lit boxes for body, head and each arm; four or five draws a head
function actor(THREE, kit, parent, spec) {
  const root = new THREE.Group(); parent.add(root);
  const body = parts(THREE, kit, root, spec.body, [0, 0, 0]);
  const head = spec.head ? parts(THREE, kit, body, spec.head, [0, spec.neck ?? 1.12, 0]) : null;
  const arms = [spec.armL, spec.armR].map((fn, i) => fn ? parts(THREE, kit, body, fn, [(i ? 1 : -1) * (spec.shoulder ?? .36), spec.arm ?? .8, 0]) : null);
  const legs = spec.legs ? [-1, 1].map(s => parts(THREE, kit, body, spec.legs, [s * .15, .4, 0])) : [];
  const lids = head && spec.lids ? parts(THREE, kit, head, spec.lids, [0, 0, 0]) : null;      // shut over the eyes to blink or sleep
  const mouth = head && spec.mouth ? parts(THREE, kit, head, spec.mouth.fn, spec.mouth.at) : null;
  const tool = spec.tool && arms[1] ? parts(THREE, kit, arms[1], spec.tool, [0, 0, 0]) : null;
  if (lids) lids.visible = false;
  if (tool) tool.visible = false;
  let cur = null;
  return {
    root, body, head, arms, legs,
    // mood: idle talk walk sit cheer point sad sleep, and the camp's habits. o: { gait, look, talk, dt } (dt eases into it)
    pose(t, mood = 'idle', o = {}) {
      const b = Math.sin(t * 9), P = { y: Math.sin(t * 2.3) * .015, al: 0, ar: 0, zl: -.08, zr: .08, lean: 0, nod: 0, tilt: Math.sin(t * .8) * .03, look: o.look ?? 0, ll: 0, rl: 0 };
      if (mood === 'talk') { P.al = -.6 + Math.sin(t * 7) * .35; P.zl = -.35; P.nod = b * .1; }
      else if (mood === 'walk') { const s = Math.sin(o.gait ?? t * 11); P.al = s * .9; P.ar = -P.al; P.ll = -s * .8; P.rl = s * .8; P.y = Math.abs(s) * .1; P.lean = .14; }
      else if (mood === 'sit') { P.y = -.26; P.al = P.ar = -.5; P.ll = P.rl = -1.4; }
      else if (mood === 'sad') { P.y = -.24; P.lean = .1; P.nod = .34; P.al = P.ar = -.25; }
      else if (mood === 'cheer') { P.al = P.ar = -2.8; P.zl = -.4 - b * .3; P.zr = .4 + b * .3; P.y = Math.abs(Math.sin(t * 8)) * .3; }
      else if (mood === 'point') { P.ar = -1.9; P.zr = .15; P.nod = -.15; }
      else if (mood === 'sleep') { P.y = -.3; P.lean = .1; P.nod = .45 + Math.sin(t * 1.6) * .05; }
      else if (mood === 'stir_awake') { P.y = -.2; P.nod = -.1; }
      else if (mood === 'wave') { P.zr = 2.5 + Math.sin(t * 11) * .45; P.ar = -.2; P.y = Math.abs(Math.sin(t * 5.5)) * .08; }
      else if (mood === 'stir') { P.ar = -2.08 + Math.sin(t * 4) * .14; P.zr = .05 + Math.cos(t * 4) * .24; P.al = -.5; P.zl = -.3; P.lean = .1 + Math.sin(t * 4) * .05; P.nod = .08; }
      else if (mood === 'taste') { P.ar = -2.85; P.zr = .2; P.al = .15; P.zl = -.7; P.nod = -.3 + Math.sin(t * 6) * .08; }
      else if (mood === 'peer') { P.lean = .34; P.nod = .2; P.al = P.ar = .35; P.tilt = Math.sin(t * 1.4) * .14; }
      else if (mood === 'hips') { P.al = P.ar = .2; P.zl = -.75; P.zr = .75; P.look += Math.sin(t * 1.1) * .8; P.ll = 0; P.y += Math.max(0, Math.sin(t * 2.2)) * .03; }
      else if (mood === 'look') { P.look += Math.sin(t * 2.4) * .95; P.tilt = Math.sin(t * 1.2) * .12; }
      else if (mood === 'peek') { P.look = 2.1 + Math.sin(t * 7) * .12; P.al = .9; P.zl = -.55; P.ar = -.4; P.lean = .08; P.tilt = .14; }
      else if (mood === 'trip') { P.lean = .55; P.al = -2.2 - b * .7; P.ar = -2.2 + b * .7; P.zl = -.7; P.zr = .7; P.rl = .9; P.y = Math.abs(b) * .08; P.nod = -.3; }
      else if (mood === 'think') { P.ar = -2.5 + Math.sin(t * 13) * .12; P.zr = -.35; P.al = -.2; P.tilt = .2; P.nod = .08; }
      else if (mood === 'lunge') { const k = Math.max(0, Math.sin(t * 3.4)); P.ar = -.1 - k * .3; P.al = -1 + k * .3; P.lean = k * .34; P.ll = -k * .7; P.rl = k * .45; P.y = -k * .05; }
      else if (mood === 'polish') { P.al = -1.25; P.zl = .35; P.ar = -1 + Math.sin(t * 10) * .24; P.zr = -.45; P.nod = .26; }
      else if (mood === 'guard') { P.look += Math.sin(t * 1.3) * .9; P.ar = -.15; }
      else if (mood === 'salute') { P.ar = -1.55; P.nod = -.1; P.y = Math.abs(Math.sin(t * 6)) * .05; }
      else if (mood === 'scrub') { P.al = -1.3 + Math.sin(t * 9) * .25; P.ar = -1.3 - Math.sin(t * 9) * .25; P.zl = .2; P.zr = -.2; P.lean = .24; P.nod = .26; }
      else if (mood === 'admire') { P.ar = -2.2; P.al = -.6; P.nod = -.16; P.tilt = Math.sin(t * 2) * .14; }
      const talking = o.talk || mood === 'talk';
      if (o.talk && ['idle', 'look', 'hips', 'guard', 'sad', 'peer'].includes(mood)) { const g = Math.sin(t * 6.5); P.al = -.55 - Math.max(0, g) * .65; P.ar = -.55 - Math.max(0, -g) * .65; P.zl = -.38; P.zr = .38; P.nod += Math.sin(t * 11) * .08; }
      if (o.dt) { const k = 1 - Math.exp(-(mood === 'walk' ? 24 : 12) * o.dt); cur ??= { ...P }; for (const key in P) cur[key] += (P[key] - cur[key]) * k; } else cur = null;
      const v = cur ?? P;
      body.position.y = v.y; body.rotation.x = v.lean;
      body.scale.y = mood === 'sleep' ? 1 + Math.sin(t * 1.6) * .045 : 1;
      if (head) head.rotation.set(v.nod, v.look, v.tilt);
      arms[0]?.rotation.set(v.al, 0, v.zl); arms[1]?.rotation.set(v.ar, 0, v.zr);
      if (legs.length) { legs[0].rotation.x = v.ll; legs[1].rotation.x = v.rl; }
      if (lids) lids.visible = mood === 'sleep' || (t % 3.7) < .13;
      if (mouth) mouth.scale.y = talking ? 1 + Math.abs(Math.sin(t * 17)) * 3 : mood === 'cheer' ? 3 : 1;
      if (tool) tool.visible = mood === 'stir' || mood === 'taste' || mood === 'scrub' || mood === 'admire';
    }
  };
}
const eyes = (l, y, z, x = .14, c = '#1a0f0f') => { for (const s of [-1, 1]) { l.box(s * x, y, z, .15, .14, .03, '#fff6c8'); l.box(s * (x - .02), y - .01, z + .02, .07, .09, .02, c); } };
const goblin = (skin, robe, trim) => ({
  legs: b => { b.box(0, -.18, 0, .2, .36, .23, '#4a3525', 'cloth'); b.box(0, -.35, .05, .24, .1, .34, '#2e2018'); },
  lids: b => { for (const s of [-1, 1]) b.box(s * .14, .12, .312, .17, .16, .02, skin); },
  mouth: { at: [0, -.11, .272], fn: b => b.box(0, 0, 0, .2, .035, .02, '#3a1a1a') },
  body: b => { b.box(0, .66, 0, .56, .5, .38, robe, 'cloth'); b.box(0, .45, 0, .6, .09, .4, '#3a2a1c'); b.box(0, .9, 0, .48, .07, .42, trim, 'cloth'); },
  head: (b, l) => { b.box(0, .06, 0, .62, .5, .52, skin); for (const s of [-1, 1]) { b.box(s * .43, .1, 0, .28, .13, .09, skin); b.box(s * .57, .16, 0, .1, .09, .07, skin); } b.box(0, 0, .29, .14, .12, .12, skin); b.box(0, -.11, .265, .24, .035, .02, '#3a1a1a'); eyes(b, .12, .27); },
  armL: b => { b.box(0, -.12, 0, .18, .28, .2, robe, 'cloth'); b.box(0, -.34, 0, .15, .18, .17, skin); },
  armR: b => { b.box(0, -.12, 0, .18, .28, .2, robe, 'cloth'); b.box(0, -.34, 0, .15, .18, .17, skin); }
});
function cast(kind) {
  if (kind === 'gran') {
    const g = goblin('#7ac86a', '#b0508a', '#ffd0e8');
    const ladle = (b, l) => { b.box(0, -.92, 0, .07, 1.04, .07, '#a8743c', 'wood'); b.box(0, -1.48, 0, .24, .14, .24, '#c8c8d8', 'metal'); l.box(0, -1.57, 0, .16, .05, .16, '#8aff5a'); };
    return { ...g, tool: ladle, body: (b, l) => { g.body(b, l); b.box(0, .44, 0, .78, .62, .6, '#8a3a70', 'cloth'); b.box(0, .48, .31, .44, .52, .04, '#f4ecd8', 'cloth'); b.box(0, .86, 0, .72, .18, .52, '#ff9ad0', 'cloth'); }, head: (b, l) => { g.head(b, l); b.box(0, .34, 0, .68, .14, .56, '#e8e4f0', 'fur'); b.box(0, .5, -.06, .34, .24, .32, '#e8e4f0', 'fur'); b.box(0, .56, -.06, .5, .05, .05, '#c08a4c', 'wood', 0, 0, .5); for (const s of [-1, 1]) b.box(s * .14, .12, .305, .2, .03, .02, '#ffd23d'); } };
  }
  if (kind === 'nib') {
    const g = goblin('#c4f04a', '#7a4a9a', '#ff8c32');
    return { ...g, body: (b, l) => { g.body(b, l); b.box(0, .7, -.42, .56, .46, .44, '#3a3644', 'metal'); b.box(0, .7, -.42, .62, .26, .5, '#4a4658', 'metal'); b.box(0, .96, -.42, .72, .07, .54, '#a8a4b8', 'metal'); for (const s of [-1, 1]) b.box(s * .2, .76, -.19, .08, .42, .05, '#6b4a2a'); }, head: (b, l) => { g.head(b, l); b.box(0, .36, 0, .66, .16, .56, '#e0454f', 'cloth'); b.box(0, .48, 0, .4, .12, .36, '#e0454f', 'cloth'); b.box(0, .58, 0, .12, .1, .12, '#fff0d0'); } };
  }
  if (kind === 'brisket') {
    const g = goblin('#a0d850', '#c85a2a', '#ffd23d');
    return { ...g, head: (b, l) => { g.head(b, l); b.box(0, .36, 0, .66, .14, .56, '#a8b0c8', 'metal'); b.box(0, .48, 0, .12, .22, .5, '#ff3a3a', 'cloth'); }, armL: (b, l) => { g.armL(b, l); b.box(-.1, -.36, .18, .66, .66, .08, '#b8c0d8', 'metal'); b.box(-.1, -.36, .24, .16, .16, .08, '#6a7088', 'metal'); }, armR: (b, l) => { g.armR(b, l); b.box(0, -.4, .5, .08, .08, 1, '#8a5a2b', 'wood'); for (const s of [-1, 1]) b.box(s * .09, -.4, 1.18, .05, .05, .42, '#e8e8f8', 'metal'); b.box(0, -.4, .98, .24, .06, .06, '#e8e8f8', 'metal'); } };
  }
  if (kind === 'mordax') return {
    neck: 2.1, arm: 1.75, shoulder: .55,
    tool: (b, l) => { b.box(0, -.86, .22, .46, .06, .46, '#f4f0ff', 'plain', .5); l.box(0, -.82, .24, .24, .02, .24, '#9ad8ff', 'plain', .5); },
    body: (b, l) => { b.box(0, .7, 0, 1.3, 1.4, .8, '#2a1448', 'cloth'); b.box(0, 1.6, 0, .9, .6, .6, '#3a1c60', 'cloth'); b.box(0, 1.95, -.25, 1.5, .24, .3, '#4a2478', 'cloth'); for (const s of [-1, 1]) b.box(s * .8, 2.1, -.25, .2, .5, .2, '#4a2478', 'cloth', 0, 0, -s * .3); l.box(0, 1.55, .32, .16, .24, .03, '#c890ff'); l.box(0, 1.1, .41, .9, .05, .02, '#8a5ad0'); },
    head: (b, l) => { b.box(0, .05, 0, .6, .6, .54, '#8a78b0'); b.box(0, .4, 0, .7, .12, .62, '#1a0c30', 'metal'); for (const x of [-.27, -.09, .09, .27]) l.box(x, .6 + (Math.abs(x) < .2 ? .07 : 0), 0, .09, .3 + (Math.abs(x) < .2 ? .14 : 0), .09, '#c890ff'); for (const s of [-1, 1]) l.box(s * .15, .09, .28, .16, .08, .03, '#ff5ad8'); b.box(0, -.15, .28, .3, .04, .02, '#2a1030'); b.box(0, -.34, .2, .2, .24, .12, '#d8d0e8', 'fur'); },
    armL: b => { b.box(0, -.3, 0, .24, .7, .28, '#2a1448', 'cloth'); b.box(0, -.74, 0, .16, .22, .18, '#8a78b0'); },
    armR: b => { b.box(0, -.3, 0, .24, .7, .28, '#2a1448', 'cloth'); b.box(0, -.74, 0, .16, .22, .18, '#8a78b0'); }
  };
  if (kind === 'clearer') return {
    neck: 2.0, arm: 1.7, shoulder: .3,
    body: (b, l) => { for (const s of [-1, 1]) b.box(s * .11, .5, 0, .13, 1, .14, '#14101c'); b.box(0, 1.4, 0, .46, .8, .3, '#2a2438', 'cloth'); b.box(0, 1.1, .17, .4, .9, .04, '#08060c', 'cloth'); l.box(0, 1.74, .17, .18, .09, .03, '#f4f0ff'); },
    head: b => { b.box(0, .06, 0, .4, .46, .38, '#c8c0d8'); b.box(0, .34, 0, .44, .1, .42, '#14101c'); },
    armL: b => { b.box(0, -.4, 0, .11, .8, .12, '#2a2438'); b.box(0, -.86, 0, .12, .14, .12, '#f4f0ff'); },
    armR: b => { b.box(0, -.4, 0, .11, .8, .12, '#2a2438'); b.box(.1, -.86, .2, .8, .06, .6, '#c8ccd8', 'metal'); }
  };
  if (kind === 'pudding') return {
    neck: .82, arm: .66, shoulder: .42,
    lids: b => { for (const s of [-1, 1]) { b.box(s * .19, .22, .39, .25, .25, .02, '#b8a0d8', 'fur'); b.box(s * .19, .17, .402, .24, .04, .01, '#4a3060'); } },
    body: b => { for (const s of [-1, 1]) b.box(s * .16, .08, .06, .22, .18, .32, '#8a70a8'); b.box(0, .5, 0, .78, .66, .66, '#b8a0d8', 'fur'); b.box(0, .42, .34, .46, .34, .04, '#f4ecd8', 'cloth'); },
    head: (b, l) => { b.box(0, .14, 0, .8, .62, .66, '#b8a0d8', 'fur'); for (const s of [-1, 1]) { b.box(s * .42, .46, 0, .2, .26, .12, '#8a70a8', 'fur'); l.box(s * .19, .22, .34, .22, .22, .03, '#fff6c8'); l.box(s * .17, .2, .36, .11, .13, .02, '#2a1440'); l.box(s * .13, .26, .375, .04, .04, .01, '#ffffff'); } b.box(0, -.04, .34, .42, .12, .02, '#2a1440'); for (const x of [-.14, .07, .15]) l.box(x, .0, .36, .07, .07, .02, '#fff6e0'); },
    armL: b => b.box(0, -.16, 0, .2, .4, .22, '#b8a0d8', 'fur'),
    armR: b => { b.box(0, -.16, 0, .2, .4, .22, '#b8a0d8', 'fur'); b.box(0, -.34, .22, .07, .07, .4, '#c8ccd8', 'metal'); b.box(0, -.34, .46, .2, .08, .18, '#c8ccd8', 'metal'); }
  };
  if (kind === 'gloop') return { body: (b, l) => { b.box(0, .45, 0, 1.6, .9, 1.4, '#a0622a', 'sand'); b.box(0, 1.05, 0, 1.15, .5, 1.05, '#b8742e', 'sand'); for (const s of [-1, 1]) { l.box(s * .28, .95, .72, .28, .22, .03, '#fff6c8'); l.box(s * .26, .93, .75, .11, .12, .02, '#2a1000'); } b.box(0, .52, .72, .6, .14, .03, '#3a1800'); b.box(.1, 1.62, 0, .12, .8, .12, '#c08a4c', 'wood', 0, 0, -.5); b.box(.32, 1.98, 0, .46, .22, .42, '#c08a4c', 'wood'); for (const x of [-.6, .3, .7]) l.box(x, 1.32, .3, .14, .14, .14, '#8aff5a'); } };
  if (kind === 'baron') return { body: (b, l) => { for (const [x, y, z, s] of [[0, .9, 0, 1.3], [-.7, .75, 0, .8], [.75, .8, 0, .85], [0, 1.6, 0, .85]]) b.box(x, y, z, s, s * .8, s * .8, '#d8e0f4', 'fur'); b.box(0, .72, .53, .7, .7, .06, '#5a3a8a', 'cloth'); for (const s of [-1, 1]) { l.box(s * .2, 1.62, .37, .16, .1, .03, '#2a2a4a'); } b.box(0, 1.43, .38, .5, .09, .05, '#8a90a8', 'fur'); b.box(0, 2.1, 0, .7, .08, .7, '#1a1428'); b.box(0, 2.4, 0, .46, .55, .46, '#1a1428'); l.box(0, 2.22, .24, .46, .1, .02, '#ffd23d'); } };
  if (kind === 'undertow') return { body: (b, l) => { b.box(0, .8, 0, 1.5, 1.1, 1.2, '#4a7a90', 'scale'); b.box(0, .58, .55, 1.25, .42, .34, '#c8e0d8'); b.box(0, 1.7, -.2, .2, .7, .7, '#2a5a70', 'scale'); for (const s of [-1, 1]) { l.box(s * .46, 1.12, .62, .24, .24, .04, '#fff6c8'); l.box(s * .44, 1.1, .65, .11, .11, .02, '#102028'); b.box(s * 1.15, .66, .55, .9, .07, .07, '#2a5a70', 'plain', 0, 0, -s * .3); b.box(s * .95, .9, -.1, .5, .14, .6, '#2a5a70', 'scale', 0, 0, s * .4); } b.box(0, .2, .7, .9, .12, .5, '#8a8a9a', 'metal'); } };
  if (kind === 'vell') return { body: (b, l) => { b.box(0, .9, 0, .55, 1.5, .4, '#5a4a70', 'fur'); b.box(0, 1.9, 0, .66, .55, .5, '#a898c0', 'fur'); for (const s of [-1, 1]) { b.box(s * .85, 1.35, -.2, 1.1, 1.5, .08, '#8a70b0', 'fur', 0, 0, s * .25); l.box(s * .95, 1.55, -.14, .34, .34, .03, '#ffd27a'); l.box(s * .17, 1.95, .27, .2, .2, .03, '#ffe27a'); l.box(s * .17, 1.95, .29, .08, .08, .02, '#1a1030'); b.box(s * .2, 2.4, 0, .06, .5, .06, '#d8d0e8', 'plain', 0, 0, -s * .5); } b.box(0, 1.35, .22, .4, .5, .04, '#e8e0f0', 'cloth'); } };
  if (kind === 'tallyho') return { body: (b, l) => { b.box(0, .6, 0, 1, 1.2, .8, '#d83a5a', 'cloth'); b.box(0, 1.45, 0, .55, .6, .4, '#f4f4f8'); b.box(0, 2.05, 0, .55, .55, .48, '#fff4ec'); b.box(0, 2.45, 0, .7, .22, .6, '#2a1a4a'); b.box(0, 2.7, 0, .4, .3, .36, '#d83a5a'); for (const s of [-1, 1]) { l.box(s * .13, 2.1, .25, .1, .1, .02, '#1a1030'); l.box(s * .22, 1.95, .25, .12, .08, .02, '#ff7a9a'); for (const y of [1.55, 1.25, .95]) { b.box(s * (.55 + (1.55 - y) * .3), y, 0, .5, .11, .12, '#f4f4f8', 'plain', 0, 0, s * .35); l.box(s * (.85 + (1.55 - y) * .3), y + .12, 0, .17, .17, .14, '#ffffff'); } } } };
  return goblin('#86e055', '#8a6ac0', '#fff0d8');
}

/* ================= the home camp (also the stage for most cinematics) ================= */
const NIGHT = ['#10102e', '#4a327c'], DAWN = ['#5a78d0', '#ffb48a'], DUSK = ['#2c1850', '#d8604a'];
function hill(b, l, bite, glowTeeth) {
  // columns of a round hill; a bite takes a half disc out of one shoulder, with a scalloped tooth edge
  const cols = ['#5a9a52', '#68aa5c', '#4e8a4a'];
  for (let i = -9; i <= 9; i++) {
    const x = i * 1.1, top = Math.max(0, 9.5 * Math.cos(i / 10.6 * Math.PI / 2) - Math.abs(Math.sin(i * 1.7)) * .5);
    let h = top;
    if (bite) { const dx = x - 2.2, r = 5.8; if (Math.abs(dx) < r) { const cut = 9.4 - Math.sqrt(r * r - dx * dx) + Math.abs(Math.sin(dx * 1.75)) * 1.5; if (cut < h) h = Math.max(.4, cut); } }
    b.box(x, h / 2, 0, 1.12, h, 3.4 - Math.abs(i) * .12, cols[(i + 9) % 3], 'leaf');
    if (h < top - .1) { const deep = 3.5 - Math.abs(i) * .12; l.box(x, h + .1, .1, 1.12, .26, deep, '#e8c080'); l.box(x, h - .25, .14, 1.12, .5, deep, '#b86a44'); b.box(x, h - .9, .12, 1.12, .9, deep - .02, '#8a5a3a', 'crack'); }
    else b.box(x, h + .08, 0, 1.12, .18, 3.5 - Math.abs(i) * .12, '#6aa85a', 'leaf');
  }
}
function house(b, l) {
  b.box(0, 2, -1.6, 6.4, 4, 3.6, '#c89a70', 'brick'); b.box(0, .2, -1.6, 6.8, .4, 4, '#7a6a70', 'stone');
  for (let i = 0; i < 5; i++) b.box(0, 4.15 + i * .5, -1.6, 7.6 - i * 1.4, .52, 4.6 - i * .5, i % 2 ? '#a84a58' : '#c05a62', 'roof');
  b.box(2, 5.6, -2.2, .8, 2.2, .8, '#8a7a80', 'brick'); b.box(2, 6.8, -2.2, 1, .25, 1, '#6a5a60', 'stone');
  // the round door
  for (const [w, h, y] of [[1.5, 1.9, .95], [1.2, .3, 2.05], [.7, .22, 2.3]]) b.box(0, y, .22, w, h, .12, '#5a3420', 'wood');
  for (const s of [-1, 1]) { b.box(s * .92, 1.15, .24, .22, 2.3, .16, '#e8c060', 'metal'); b.box(s * 2.15, 1.9, .2, 1.3, 1.3, .12, '#6a4a2a', 'wood'); l.box(s * 2.15, 1.9, .28, 1, 1, .02, '#ffcf6a'); b.box(s * 2.15, 1.9, .3, .1, 1.05, .04, '#6a4a2a'); b.box(s * 2.15, 1.9, .3, 1.05, .1, .04, '#6a4a2a'); }
  b.box(0, 2.62, .28, 1.9, .24, .24, '#e8c060', 'metal'); l.box(.45, 1.05, .31, .14, .14, .06, '#ffd23d');
  b.box(0, .12, .9, 2.6, .24, 1.2, '#9a8a90', 'stone'); b.box(0, .06, 1.7, 3.2, .12, .5, '#8a7a80', 'stone');
}
const BOWL = full => (b, l) => { b.box(0, .06, 0, .5, .12, .5, '#d8884a', 'sand'); for (const s of [-1, 1]) { b.box(s * .3, .2, 0, .12, .2, .72, '#e89a5a'); b.box(0, .2, s * .3, .5, .2, .12, '#e89a5a'); } if (full) { l.box(0, .26, 0, .5, .05, .5, '#8aff5a'); l.box(.1, .32, .05, .14, .08, .14, '#ffd23d'); l.box(-.13, .31, -.08, .1, .07, .1, '#ff7a5a'); } };

function buildCamp(THREE, kit) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(44, 1, .2, 200);
  const hemi = new THREE.HemisphereLight('#a8a0f0', '#3a2a40', 1.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#c8d0ff', 1.2); sun.position.set(-8, 14, 10); scene.add(sun);
  const sky = skydome(THREE, scene);
  const P = (fn, at, mats) => parts(THREE, kit, scene, fn, at, mats);
  // everything that never moves goes into one pair of meshes
  const sb = kit.builder(1.6), sl = kit.builder(1.6), F = (fn, at = [0, 0, 0]) => fn(shift(sb, ...at), shift(sl, ...at));
  F((b, l) => {
    b.box(0, -.5, -4, 140, 1, 140, '#3f6a48', 'leaf');       // wide enough that a tall screen never sees its edge
    for (let i = 0; i < 90; i++) { const h = hash('g' + i), x = (h % 480) / 10 - 24, z = ((h >>> 9) % 400) / 10 - 22; if (Math.abs(x) < 3 && z < 6) continue; if (i % 3) b.box(x, .08, z, .5 + (h % 3) * .2, .16, .5, i % 2 ? '#4f8a50' : '#35583e', 'leaf'); else { b.box(x, .2, z, .06, .4, .06, '#4f8a50'); l.box(x, .44, z, .18, .12, .18, ['#ff9ad0', '#ffd23d', '#9ad8ff'][i % 9 / 3 | 0]); } }
    for (let i = 0; i < 9; i++) b.box(Math.sin(i * 1.3) * .35, .03, -4.4 + i * 1.05, 1.5, .06, .9, i % 2 ? '#a89078' : '#98826c', 'stone');
  });
  F((b, l) => house(b, l), [0, 0, -7]);
  // the cauldron over its fire
  F((b, l) => { for (let i = 0; i < 4; i++) b.box(Math.sin(i * 1.57 + .8) * .8, .15, Math.cos(i * 1.57 + .8) * .8, .3, .3, 1.2, '#6a4228', 'bark', 0, i * 1.57 + .8, 0); b.box(0, .9, 0, 1.8, 1.1, 1.8, '#2e2a38', 'metal'); b.box(0, 1.5, 0, 2.1, .2, 2.1, '#5a5468', 'metal'); l.box(0, 1.6, 0, 1.6, .06, 1.6, '#8aff5a'); l.box(0, .35, 0, .7, .5, .7, '#ff8a2a'); l.box(.2, .55, .2, .3, .5, .3, '#ffd23d'); }, [-8.6, 0, -3.4]);
  F(b => { for (const [x, z, w, h, c] of [[-22, -42, 16, 8, '#3c3c6a'], [-8, -50, 20, 9, '#343460'], [6, -58, 16, 6, '#303058'], [32, -50, 18, 8, '#343460'], [-34, -30, 14, 7, '#3c3c6a'], [36, -28, 12, 8, '#3c3c6a']]) for (let i = 0; i < 4; i++) b.box(x, i * h / 4 + h / 8, z, w * (1 - i * .22), h / 4, 4, c, 'leaf'); });
  const hills = [[11, -23, 1.45], [-17, -28, 1], [27, -32, .85]].map(([x, z, s]) => {
    const whole = P((b, l) => hill(b, l, false), [x, 0, z]), bitten = P((b, l) => hill(b, l, true), [x, 0, z]);
    whole.scale.setScalar(s); bitten.scale.setScalar(s); bitten.visible = false;
    return { whole, bitten, x, z };
  });
  const stars = P((b, l) => { for (let i = 0; i < 90; i++) { const h = hash('s' + i), a = (h % 628) / 100, y = 14 + (h >>> 8) % 36, r = 62; l.box(Math.sin(a) * r, y, Math.cos(a) * r - 10, .22, .22, .22, i % 7 ? '#fff6e0' : '#ffd2f0'); } l.box(-22, 30, -55, 5, 5, .3, '#fff2c8'); l.box(-20.6, 31, -54.7, 4, 4, .3, '#2a2060'); });
  const lanterns = [[-4.4, -4.6], [4.4, -4.6], [-6.4, .4], [6.4, .4]].map(([x, z]) => {
    F(b => { b.box(0, 1.1, 0, .18, 2.2, .18, '#5a3a2a', 'wood'); b.box(0, 2.62, 0, .56, .08, .56, '#3a2a3a'); b.box(0, 2.2, 0, .5, .08, .5, '#3a2a3a'); }, [x, 0, z]);
    return P((b, l) => { l.box(0, 0, 0, .38, .34, .38, '#ffc860'); l.box(0, 0, 0, .52, .1, .1, '#ffe9a0'); }, [x, 2.42, z]);
  });
  const still = new THREE.Group(); scene.add(still); sb.mesh(still, kit.MATS.body); sl.mesh(still, kit.MATS.glow);
  const step = [0, .24, -5.4];
  const bowlFull = P(BOWL(true), step), bowlEmpty = P(BOWL(false), step);
  const potProp = P((b, l) => { b.box(0, .25, 0, .6, .5, .6, '#3a3644', 'metal'); b.box(0, .54, 0, .74, .08, .74, '#a8a4b8', 'metal'); l.box(0, .6, 0, .48, .05, .48, '#8aff5a'); });
  const actors = {
    gran: actor(THREE, kit, scene, cast('gran')), nib: actor(THREE, kit, scene, cast('nib')), brisket: actor(THREE, kit, scene, cast('brisket')), mordax: actor(THREE, kit, scene, cast('mordax')),
    pudding: actor(THREE, kit, scene, cast('pudding')), gloop: actor(THREE, kit, scene, cast('gloop')), baron: actor(THREE, kit, scene, cast('baron')), undertow: actor(THREE, kit, scene, cast('undertow')),
    vell: actor(THREE, kit, scene, cast('vell')), tallyho: actor(THREE, kit, scene, cast('tallyho')),
    c0: actor(THREE, kit, scene, cast('clearer')), c1: actor(THREE, kit, scene, cast('clearer')), c2: actor(THREE, kit, scene, cast('clearer'))
  };
  actors.nib.root.scale.setScalar(.82); actors.pudding.root.scale.setScalar(1.05);
  const chairProps = [0, 1, 2].map(() => P(b => { b.box(0, .5, 0, .7, .1, .7, '#a8743c', 'wood'); b.box(0, 1, -.32, .7, 1, .1, '#a8743c', 'wood'); for (const x of [-.28, .28]) for (const z of [-.28, .28]) b.box(x, .25, z, .1, .5, .1, '#6a4a2a', 'wood'); }));
  const tub = P((b, l) => { b.box(0, .45, 0, 1.6, .9, 1, '#8a6a4a', 'wood'); b.box(0, .93, 0, 1.75, .1, 1.15, '#a8a4b8', 'metal'); for (let i = 0; i < 6; i++) l.box(-.55 + i * .22, 1.02, (i % 2) * .2 - .1, .2, .14, .2, '#eaffff'); });
  // the thing itself, far behind the hills: a shape, two eyes and a grin
  const huge = P((b, l) => {
    for (const [y, w, h] of [[3, 17, 6], [8, 15, 5], [12, 12, 4], [15, 8, 3]]) b.box(0, y, 0, w, h, 6, '#2a1c4a', 'fur');
    for (const s of [-1, 1]) { b.box(s * 6, 17.5, 0, 2.4, 3.4, 2, '#2a1c4a', 'fur', 0, 0, -s * .25); l.box(s * 3.4, 11.4, 3.2, 3, 3, .1, '#fff2a8'); l.box(s * 3, 11, 3.3, 1.4, 1.8, .1, '#1a0830'); l.box(s * 2.5, 11.8, 3.4, .5, .5, .1, '#ffffff'); l.box(s * 10, 4, 1, 3, 2.4, 2, '#4a3470'); }
    l.box(0, 6, 3.15, 10, 2.2, .1, '#12041c'); for (let i = -4; i <= 4; i++) if (i !== 1) { l.box(i * 1.1, 6.75, 3.25, .8, .8, .1, '#fff0d8'); if (i % 2) l.box(i * 1.1, 5.2, 3.25, .7, .6, .1, '#fff0d8'); }
  }, [6, -20, -44]);
  const fx = sparks(THREE, scene);
  return { scene, camera, hemi, sun, sky, stars, hills, lanterns, bowlFull, bowlEmpty, potProp, actors, chairProps, tub, huge, fx, table: new THREE.Group(), live: [], sig: '' };
}

/* ---------- the Long Table and everyone who said yes ---------- */
function seatsFor(n) {
  const main = clamp(n, 6, 12), half = main * .8, out = [];
  // the far side of the top table first (they face you), then round the arms of the U
  for (let i = 0; i < 12; i++) { const k = i % 2 ? -(i + 1) / 2 : i / 2; out.push({ x: k * 1.6 + .8 * (i < main ? 1 : 0) - .8, z: 2.7, yaw: 0 }); }
  const arm = (side, off, yaw, count) => { for (let k = 0; k < count; k++) out.push({ x: side * (half + off), z: 5.3 + k * 1.45, yaw: yaw * side }); };
  arm(-1, 1.15, -Math.PI / 2, 12); arm(1, 1.15, -Math.PI / 2, 12); arm(-1, -1.15, Math.PI / 2, 12); arm(1, -1.15, Math.PI / 2, 11);
  return { seats: out, half, main };
}
function dressTable(THREE, kit, C, save, packs, focus) {
  const ids = MAP_IDS.filter((id, i) => save.q[i]), n = ids.length, p = progress(save);
  const gone = p.act === 4 && !beaten(save, 'voidking') ? 3 : 0;          // chairs the Clearers took
  const { seats, half } = seatsFor(n + gone);
  const at = seats.map((s, i) => [i, Math.hypot(s.x - focus.x, s.z - focus.z)]).filter(([i]) => i < n).sort((a, b) => a[1] - b[1]).slice(0, 6).map(a => a[0]);
  const sig = [ids.join(), gone, at.join(), p.act].join('|');
  if (sig === C.sig) return;
  C.sig = sig;
  drop(C.table); C.table = new THREE.Group(); C.scene.add(C.table); C.live = [];
  const arms = n + gone > 12, len = arms ? Math.ceil(Math.min(12, (n + gone - 12) / 2)) * 1.45 + .4 : 0;
  parts(THREE, kit, C.table, (b, l) => {
    const slab = (x, z, w, d, stripe) => { b.box(x, .92, z, w, .12, d, '#8a5a3a', 'wood'); b.box(x, .995, z, w - .1, .04, d - .1, '#f4ecd8', 'cloth'); if (stripe) b.box(x, 1.018, z, w - .2, .012, d * .34, '#d84a5a', 'cloth'); else b.box(x, 1.018, z, w * .34, .012, d - .2, '#d84a5a', 'cloth'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * (w / 2 - .2), .45, z + sz * (d / 2 - .2), .18, .9, .18, '#6a4228', 'wood'); };
    const w = half * 2 + (arms ? 1.3 : .4);
    slab(0, 3.9, w, 1.5, true);
    if (arms) for (const s of [-1, 1]) slab(s * half, 4.65 + len / 2, 1.3, len, false);
    for (let i = 0; i < Math.max(4, Math.floor(w / 1.6)); i++) { const x = -w / 2 + .9 + i * 1.6; b.box(x, 1.08, 3.7, .42, .1, .42, '#e89a5a'); l.box(x, 1.15, 3.7, .28, .04, .28, i % 3 ? '#8aff5a' : '#ffb347'); if (i % 3 === 1) { b.box(x + .7, 1.2, 4.2, .1, .34, .1, '#f4ecd8'); l.box(x + .7, 1.45, 4.2, .1, .16, .1, '#ffd23d'); } }
    // chairs, including an empty one that is always waiting
    for (let i = 0; i < Math.max(n + gone + 1, 6); i++) {
      const s = seats[i]; if (!s || (i >= n && i < n + gone)) continue;
      const c = shift(b, s.x, 0, s.z, s.yaw);
      c.box(0, .52, 0, .72, .1, .66, '#a8743c', 'wood'); c.box(0, 1.02, -.34, .72, 1.1, .1, '#a8743c', 'wood'); c.box(0, 1.6, -.34, .84, .12, .14, '#e8c060', 'metal');
      for (const x of [-.29, .29]) for (const z of [-.26, .26]) c.box(x, .26, z, .1, .52, .1, '#6a4a2a', 'wood');
    }
  });
  const still = new Map(), tmp = new THREE.Group();
  ids.forEach((id, i) => {
    const s = seats[i], pack = packs?.[id];
    let fig;
    try { fig = pack?.npc?.rig?.(THREE, kit); } catch {}
    fig ??= folk(THREE, kit, { color: pack?.npc?.color ?? PEOPLE[id].color, hat: hash(id) % 4, skin: ['#86e055', '#5ad878', '#b0dc48', '#a8d8ff', '#e0c090'][hash(id) % 5] });
    fig.pose(i, 'sit');
    const holder = new THREE.Group(); holder.add(fig.root);
    if (at.includes(i)) {
      const solo = new Map(); holder.traverse(o => { if (o.isMesh) o.material = kit.MATS.body; }); bake(THREE, holder, solo);
      const g = baked(THREE, solo, C.table); g.position.set(s.x, .12, s.z); g.rotation.y = s.yaw;
      C.live.push({ g, id, x: s.x, z: s.z, yaw: s.yaw, k: i, hello: 0 });
    } else { holder.position.set(s.x, .12, s.z); holder.rotation.y = s.yaw; tmp.add(holder); }
    holder.traverse(o => o.geometry && !at.includes(i) ? 0 : o.geometry?.dispose());
    // their little thing, on the table in front of them
    if (pack?.camp) parts(THREE, kit, C.table, (b, l) => { try { pack.camp(shift(b, s.x + Math.sin(s.yaw) * 1.05, 1.02, s.z + Math.cos(s.yaw) * 1.05, s.yaw, .7), shift(l, s.x + Math.sin(s.yaw) * 1.05, 1.02, s.z + Math.cos(s.yaw) * 1.05, s.yaw, .7)); } catch (e) { console.warn('camp prop', id, e); } });
  });
  bake(THREE, tmp, still); baked(THREE, still, C.table); tmp.traverse(o => o.geometry?.dispose());
  milestones(THREE, kit, C, save, n, half);
}
function milestones(THREE, kit, C, save, n, half) {
  const M = fn => parts(THREE, kit, C.table, fn), roads = roadsDone(save);
  M((b, l) => {
    const C4 = ['#ff5a7a', '#ffd23d', '#6ae8ff', '#8aff6a', '#d890ff'];
    if (n >= 3) { for (const s of [-1, 1]) b.box(s * (half + 2.6), 1.7, 3.4, .16, 3.4, .16, '#5a3a2a', 'wood'); for (let i = 0; i <= 12; i++) { const u = i / 12, x = (u - .5) * (half * 2 + 5.2), y = 3.35 - Math.sin(u * Math.PI) * .6; b.box(x, y, 3.4, (half * 2 + 5.2) / 12, .04, .04, '#3a2a3a'); l.box(x, y - .22, 3.4, .24, .3, .24, C4[i % 5]); } }
    if (n >= 8) { const x = 8.4, z = -1.4; for (let i = 0; i < 3; i++) b.box(x, .12, z, 1.3, .24, .28, '#6a4228', 'bark', 0, i * 1.05, 0); l.box(x, .55, z, .55, .7, .55, '#ff8a2a'); l.box(x, 1, z, .3, .45, .3, '#ffd23d'); for (const s of [-1, 1]) b.box(x + s * 1.7, 1.5, z - 1, .16, 3, .16, '#5a3a2a', 'wood'); for (let i = 0; i < 6; i++) b.box(x - 1.5 + i * .6, 3.05 - Math.abs(i - 2.5) * .04, z - .55, .62, .12, 1.7, i % 2 ? '#f4ecd8' : '#d84a5a', 'cloth', .24, 0, 0); }
    // what each road brought home
    if (roads.includes('river')) { const x = -10, z = -.5; b.box(x, .3, z, 3, .5, 1.2, '#a8743c', 'wood'); b.box(x, .66, z, 2.4, .22, .9, '#c8955a', 'wood'); b.box(x, 1.7, z, .12, 2, .12, '#6a4a2a', 'wood'); l.box(x + .55, 2, z, 1, 1.1, .05, '#5ae8a0'); }
    if (roads.includes('sky')) { const x = -9, y = 5.4, z = -3; for (let i = -3; i <= 3; i++) l.box(x + i * .22, y, z, .24, 1.6 - Math.abs(i) * .44, .06, i % 2 ? '#ffd23d' : '#8ad8ff'); for (let i = 1; i < 8; i++) b.box(x + i * .14, y - .8 - i * .55, z + i * .12, .07, .5, .07, '#e8e0f0', 'plain', 0, 0, .25); }
    if (roads.includes('shadow')) { const x = 10.4, z = 2; b.box(x, 1, z, .14, 2, .14, '#2a2a3a', 'metal'); l.box(x, 2.3, z, .5, .6, .5, '#c8a0ff'); for (const s of [-1, 1]) b.box(x + s * .62, 2.45, z, .7, .9, .06, '#8a70b0', 'fur', 0, 0, s * .3); }
    if (roads.includes('parlour')) { const x = -11.5, z = 4; b.box(x, .8, z, 1.6, 1.6, 1.6, '#f4f0e8', 'plain', 0, .5, 0); for (const [dx, dy] of [[-.4, .4], [0, 0], [.4, -.4]]) l.box(x + Math.sin(.5) * .82 + dx * .87, .8 + dy, z + Math.cos(.5) * .82 - dx * .48, .2, .2, .06, '#d83a5a', 'plain', 0, .5, 0); }
    if (n >= 24) for (let k = 0; k < 3; k++) for (let i = 0; i <= 26; i++) { const u = i / 26, x = (u - .5) * 34, y = 8.6 + k * 1.3 - Math.sin(u * Math.PI) * 1.8, z = -9 - k * 3; l.box(x, y, z, .7, .42, .06, C4[(i + k) % 5], 'plain', 0, 0, .785); b.box(x, y + .28, z, 1.35, .05, .05, '#3a2a3a'); }
    if (n >= 40) for (let i = 0; i < 14; i++) { const x = -26 + i * 4 + (i % 3), z = -24 - (i % 2) * 4, c = C4[i % 5]; b.box(x, 1.2, z + 2, 2.6, 1.2, 2.2, c, 'cloth'); b.box(x, 2.1, z + 2, 1.8, .7, 1.6, c, 'cloth'); b.box(x, 2.7, z + 2, .9, .55, .9, c, 'cloth'); l.box(x, .9, z + 3.15, .6, .9, .05, '#ffcf6a'); }
    if (n >= 59) { b.box(half + 3.6, 1, 3.4, .5, 2, .5, '#8a7a90', 'stone'); l.box(half + 3.6, 2.9, 3.4, .16, 1.8, .16, '#ffd23d', 'plain', 0, 0, -.4); l.box(half + 3.2, 2.15, 3.4, .7, .4, .6, '#ffe27a'); l.box(half + 3.2, 2.4, 3.4, .5, .08, .4, '#fff6c8'); }
  });
  C.band = n >= 12 ? [parts(THREE, kit, C.table, (B, L_) => [0, 1, 2].forEach(i => { const b = shift(B, -half - 4 - i * .9, 0, 6 + i * .5, .9), l = shift(L_, -half - 4 - i * .9, 0, 6 + i * .5, .9); const c = ['#ff7a9a', '#6ae8ff', '#ffd23d'][i]; b.box(0, .5, 0, .5, .6, .36, c, 'cloth'); b.box(0, 1.05, 0, .46, .4, .4, '#86e055'); for (const s of [-1, 1]) l.box(s * .1, 1.1, .21, .09, .09, .02, '#fff6c8'); if (i === 0) { b.box(0, .5, .34, .7, .5, .34, '#c83a3a'); b.box(0, .78, .34, .72, .05, .36, '#f4ecd8'); } else if (i === 1) { b.box(.05, .7, .3, .24, .5, .14, '#c8953a', 'wood'); b.box(.2, 1, .3, .07, .5, .07, '#8a5a2b', 'wood', 0, 0, -.6); } else { b.box(0, .85, .42, .12, .12, .5, '#ffd23d', 'metal'); b.box(0, .85, .72, .3, .3, .16, '#ffd23d', 'metal'); } }))] : [];
}

/* ================= GRAN'S TABLECLOTH ================= */
// where each patch is stitched: camp in the middle, four roads to the corners, the bitten country above, the rally below
function spots() {
  const at = {};
  MAP_IDS.slice(0, 9).forEach((id, i) => { const a = i / 9 * TAU; at[id] = [Math.sin(a) * 6.6, 2 + Math.cos(a) * 5.4]; });
  const road = (r, sx, sz, ex, ez) => ROADS[r].maps.forEach((id, i) => { const u = i / 5, w = Math.sin(u * Math.PI * 2) * 1.6; at[id] = [lerp(sx, ex, u) + w * .5, lerp(sz, ez, u) - w * .6 * Math.sign(ex)]; });
  road('parlour', -10.5, -3, -27, -18); road('sky', 10.5, -3, 27, -18); road('shadow', -11, 7, -27, 19); road('river', 11, 7, 27, 19);
  const a3 = [[20, -4], [-7, -9], [0, -8.5], [7, -9], [-14, -13], [-4, -14], [4, -14], [14, -13], [-10, -19], [0, -19], [10, -19], [-18, -6], [-25, -7], [26, -7], [-22, 2], [23, 3]];
  MAP_IDS.slice(33, 49).forEach((id, i) => { at[id] = a3[i]; });
  const a4 = [[-15, 12], [-8, 11.5], [8, 11.5], [15, 12], [-19, 6], [19, 8], [-12, 18], [-4, 14], [4, 19], [-2, 20]];
  MAP_IDS.slice(49).forEach((id, i) => { at[id] = a4[i]; });
  at.volcano = [6, 14.5]; at.stairs = [-4, 14];
  // nudge apart until no two patches touch
  const ids = Object.keys(at);
  for (let k = 0; k < 120; k++) for (const a of ids) for (const b of ids) {
    if (a >= b) continue;
    const dx = at[b][0] - at[a][0], dz = at[b][1] - at[a][1], d = Math.hypot(dx, dz) || .1;
    if (d < 4.1) { const p = (4.1 - d) * .25; at[a][0] -= dx / d * p; at[a][1] -= dz / d * p; at[b][0] += dx / d * p; at[b][1] += dz / d * p; }
  }
  for (const id of ids) { at[id][0] = clamp(at[id][0], -28, 28); at[id][1] = clamp(at[id][1], -20.5, 20.5); if (Math.hypot(at[id][0], at[id][1] - 2) < 4) at[id][1] += 4; }
  return at;
}
export const PATCHES = spots();
// states of a patch: unknown | open | helped | bitten | darned
export function patchStates(save) {
  const p = progress(save), out = {};
  // the bites creep in one step per act, never by the clock
  const order = [...MAP_IDS.slice(33)].sort((a, b) => hash('bite' + a) - hash('bite' + b));
  const bitten = new Set(order.slice(0, [0, 0, 3, 8, 12, 12][p.act]));
  MAP_IDS.forEach((id, i) => {
    out[id] = save.q[i] ? (order.slice(0, 12).includes(id) ? 'darned' : 'helped') : bitten.has(id) ? 'bitten' : p.open.includes(id) ? 'open' : 'unknown';
  });
  return out;
}

// a tiny model of each place, about 2 across and 2 high
const MARK = {
  birthday: (B, G) => { B(0, .3, 0, 1.6, .6, 1.6, '#ff8ab8'); B(0, .8, 0, 1.1, .4, 1.1, '#fff0d8'); for (const x of [-.3, .3]) { B(x, 1.3, 0, .14, .6, .14, '#8ad8ff'); G(x, 1.72, 0, .16, .24, .16, '#ffd23d'); } },
  kitchen: (B, G) => { B(0, .5, 0, 1.6, 1, 1.2, '#4a4658'); G(0, .35, .62, .8, .4, .06, '#ff8a2a'); B(.1, 1.3, 0, .9, .6, .9, '#8d8a99'); B(.1, 1.65, 0, 1.05, .1, 1.05, '#c8c8d8'); },
  sleeper: (B, G) => { B(0, .3, .3, 1.8, .6, 1.2, '#6a8ac8'); B(0, .7, -.5, 1.1, .9, .9, '#f0c8a0'); B(0, 1.3, -.5, 1.2, .35, 1, '#c84a6a'); B(.7, 1.6, -.5, .3, .3, .3, '#fff'); G(.9, 2, 0, .3, .08, .08, '#cfe8ff'); G(1.1, 2.3, 0, .2, .06, .06, '#cfe8ff'); },
  choco: (B, G) => { B(-.4, .8, 0, .7, 1.6, .7, '#8a4a2a'); B(.5, .5, .2, .8, 1, .8, '#a86030'); B(-.4, 1.75, 0, .9, .3, .9, '#c07a40'); G(.1, .9, .3, .2, 1.2, .2, '#6a2a10'); G(.5, 1.25, .2, .4, .4, .4, '#ff5a8a'); },
  toybox: (B, G) => { B(0, .45, 0, 1.7, .9, 1.2, '#d84a4a'); B(0, 1.15, -.6, 1.75, .14, 1, '#e86a5a'); B(-.2, 1.2, 0, .5, .7, .4, '#5aa8ff'); B(-.2, 1.75, 0, .5, .45, .45, '#ffd8b0'); B(.45, 1.1, .1, .45, .45, .45, '#8aff6a'); },
  shrine: (B, G) => { for (const x of [-.6, .6]) B(x, .7, .3, .2, 1.4, .2, '#d83a3a'); B(0, 1.45, .3, 1.8, .18, .3, '#e84a3a'); B(0, 1.15, .3, 1.4, .12, .2, '#d83a3a'); G(.2, 2.1, -.6, .9, .9, .2, '#fff2c8'); },
  rave: (B, G) => { B(0, .6, 0, .35, 1.2, .35, '#f4ecd8'); G(0, 1.35, 0, 1.5, .35, 1.5, '#d07aff'); G(0, 1.65, 0, .9, .3, .9, '#ff5ad8'); for (const [x, c] of [[-.8, '#5affd8'], [.8, '#ffd23d']]) { B(x, .25, .5, .14, .5, .14, '#f4ecd8'); G(x, .55, .5, .55, .2, .55, c); } },
  hive: (B, G) => { for (const [y, w] of [[.25, 1], [.65, 1.5], [1.05, 1.6], [1.45, 1.3], [1.8, .7]]) B(0, y, 0, w, .38, w, '#e8a820'); G(0, .65, .78, .4, .4, .05, '#3a2000'); G(.95, 1.5, .4, .22, .2, .22, '#fff2a8'); },
  carnival: (B, G) => { for (let i = 0; i < 8; i++) { const a = i * .785; G(Math.sin(a) * .85, 1.2 + Math.cos(a) * .85, 0, .32, .32, .2, ['#ff5a8a', '#ffd23d', '#6ae8ff', '#8aff6a'][i % 4]); B(Math.sin(a) * .42, 1.2 + Math.cos(a) * .42, 0, .08, .86, .08, '#c8c8d8', 0, 0, -a); } for (const s of [-1, 1]) B(s * .35, .6, 0, .12, 1.3, .12, '#8a8a9a', 0, 0, s * .4); },
  sky_farm: (B, G) => { B(0, .7, 0, .7, 1.4, .7, '#c8a878'); B(0, 1.55, 0, .9, .3, .9, '#c05a40'); for (let i = 0; i < 4; i++) B(Math.sin(i * 1.57 + .4) * .55, 1.3 + Math.cos(i * 1.57 + .4) * .55, .42, .2, 1, .06, '#f4ecd8', 0, 0, -i * 1.57 - .4); B(.8, .15, .5, .5, .3, .5, '#ff9a3a'); },
  sky_stalk: (B, G) => { for (let i = 0; i < 8; i++) B(Math.sin(i) * .18, .15 + i * .3, Math.cos(i) * .18, .34, .34, .34, '#4aba4a'); for (const [y, s] of [[.8, 1], [1.6, -1]]) B(s * .55, y, 0, .8, .14, .5, '#7ae86a'); G(0, 2.6, 0, 1.2, .35, .9, '#ffffff'); },
  sky_pastures: (B, G) => { G(0, .5, 0, 1.8, .4, 1.3, '#e8f0ff'); B(0, 1.15, 0, 1.1, .7, .7, '#ffffff'); B(.65, 1.35, 0, .45, .45, .45, '#ffffff'); B(-.2, 1.25, .36, .35, .3, .03, '#3a3a4a'); for (const x of [-.35, .3]) B(x, .75, .1, .18, .4, .18, '#f0b0b0'); },
  sky_works: (B, G) => { B(0, .6, 0, 1.5, 1.2, 1.1, '#c8884a'); B(-.35, 1.6, 0, .35, .9, .35, '#a86a3a'); G(-.35, 2.2, 0, .7, .3, .5, '#f4f8ff'); G(.35, .75, .57, .5, .5, .04, '#fff6c8'); B(.35, .82, .6, .06, .3, .02, '#d83a3a', 0, 0, .7); },
  sky_castle: (B, G) => { G(0, .2, 0, 2, .35, 1.5, '#e8f0ff'); B(0, .85, 0, 1, 1, .8, '#e8e4f4'); for (const s of [-1, 1]) { B(s * .7, 1.1, 0, .4, 1.6, .4, '#d8d4ec'); B(s * .7, 2.05, 0, .55, .3, .55, '#6a8ad8'); } B(0, 1.55, 0, .6, .4, .6, '#6a8ad8'); },
  sky_spire: (B, G) => { for (let i = 0; i < 5; i++) B(0, .3 + i * .45, 0, 1 - i * .18, .46, 1 - i * .18, '#8a82b8'); B(0, 2.7, 0, .08, .5, .08, '#ffd23d'); for (const [x, y] of [[.7, 2.1], [.5, 1.75]]) G(x, y, 0, .12, .45, .08, '#fff2a8', 0, 0, x > .6 ? .5 : -.5); B(0, .2, 0, 1.8, .2, 1.4, '#4a4468'); },
  river_falls: (B, G) => { B(-.2, .8, -.4, 1.4, 1.6, .8, '#6a7a8a'); B(-.2, 1.75, -.4, 1.5, .22, .9, '#f4f8ff'); G(0, .85, .05, .6, 1.6, .1, '#5ad8e8'); G(0, .1, .5, 1.6, .14, .9, '#3ab8a8'); },
  river_gorge: (B, G) => { for (const s of [-1, 1]) { B(s * .8, .7, 0, .7, 1.4, 1.2, '#c85a3a'); B(s * .8, 1.55, 0, .8, .3, 1.3, '#e88a5a'); } B(0, 1.45, 0, 1, .08, .4, '#a8743c'); G(0, .1, 0, .7, .12, 1.6, '#3ab8c8'); },
  river_market: (B, G) => { B(0, .7, 0, .45, 1.4, .45, '#7a4a2a'); B(0, 1.75, 0, 1.8, .7, 1.6, '#4a9a5a'); for (const [x, y, c] of [[-.7, 1.2, '#ffb347'], [.7, 1.15, '#ff5a7a'], [.1, 1.25, '#ffd23d']]) G(x, y, .75, .22, .3, .22, c); B(0, .85, .45, .9, .1, .5, '#a8743c'); },
  river_wheels: (B, G) => { for (let i = 0; i < 8; i++) { const a = i * .785; B(Math.sin(a) * .8, 1 + Math.cos(a) * .8, 0, .5, .2, .5, '#a8743c', 0, 0, -a); B(Math.sin(a) * .4, 1 + Math.cos(a) * .4, 0, .08, .8, .1, '#6a4a2a', 0, 0, -a); } G(0, .08, 0, 1.8, .14, 1, '#4ab8e8'); },
  river_caves: (B, G) => { for (const [x, h] of [[-.7, 1.9], [.7, 1.6]]) B(x, h / 2, -.3, .7, h, .8, '#4a4a6a'); B(0, 1.95, -.3, 1.8, .4, .9, '#3a3a58'); G(0, .9, -.4, .35, 1.7, .1, '#5ae8ff'); for (const [x, y] of [[-.35, .6], [.4, 1]]) G(x, y, .2, .25, .35, .25, '#ff9ae8'); },
  river_sea: (B, G) => { G(0, .15, 0, 2, .25, 1.6, '#2a8ac8'); for (let i = 0; i < 6; i++) B(Math.sin(i * 1.1) * .15, .4 + i * .28, 0, 1.1 - i * .17, .28, .9 - i * .14, i % 2 ? '#ffb8c8' : '#ffe0d0'); G(.75, .7, .4, .2, .9, .2, '#ff6a7a'); },
  shadow_roofs: (B, G) => { for (const [x, h] of [[-.6, .8], [.4, 1.2]]) { B(x, h / 2, 0, .9, h, .9, '#4a3a6a'); B(x, h + .2, 0, 1, .4, 1, '#8a4a6a'); G(x, h / 2, .47, .25, .25, .03, '#ffcf6a'); } G(.7, 2.3, -.5, .7, .7, .15, '#fff2c8'); },
  shadow_locks: (B, G) => { for (const s of [-1, 1]) B(s * .8, .7, 0, .5, 1.4, 1.2, '#8a5a4a'); B(0, .55, 0, 1.1, .9, .14, '#6a4a2a'); G(0, .9, .45, 1.1, .1, .7, '#3a8ac8'); G(.8, 1.65, 0, .3, .4, .3, '#ffcf6a'); },
  shadow_gala: (B, G) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) B(i * .42 - .63, .06, k * .42 - .63, .42, .12, .42, (i + k) % 2 ? '#2a1a3a' : '#f4ecd8'); for (let i = 0; i < 6; i++) G(Math.sin(i) * .55, 1.6, Math.cos(i) * .55, .16, .3, .16, '#ffd23d'); B(0, 2, 0, .08, .7, .08, '#c8a85a'); B(0, 1.5, 0, 1.2, .08, .1, '#c8a85a'); B(0, .6, 0, .4, .9, .3, '#d07aff'); },
  shadow_archive: (B, G) => { for (let i = 0; i < 5; i++) { B(0, .24 + i * .44, 0, 1, .42, .9, i % 2 ? '#a8743c' : '#8a5a2b'); G(0, .24 + i * .44, .47, .24, .08, .04, '#ffd23d'); } B(.6, 1.12, .2, .5, .1, .6, '#c8955a'); },
  shadow_citadel: (B, G) => { B(0, .6, 0, 1.4, 1.2, 1, '#4a4a5a'); for (const x of [-.55, 0, .55]) B(x, 1.35, 0, .3, .3, 1, '#4a4a5a'); for (let i = 0; i < 5; i++) B(-.8 + i * .4, .4 + (i % 2) * .5, .55, .1, .8, .1, '#3a6a3a', 0, 0, i - 2); G(-.4, 1.1, .6, .2, .2, .2, '#ff5a7a'); G(0, .35, .52, .4, .7, .03, '#ffcf6a'); },
  shadow_mint: (B, G) => { for (const [x, c] of [[-.55, '#b88aff'], [.55, '#8ad8ff'], [0, '#ff9ae8']]) { const z = x ? 0 : -.5; B(x, .12, z, .7, .24, .7, '#8a8a9a'); G(x, .65, z, .55, .8, .55, c); B(x, 1.15, z, .6, .2, .6, '#c8a85a'); } },
  game_ladders: (B, G) => { for (const s of [-1, 1]) B(s * .35, 1.1, 0, .12, 2.2, .12, '#c8955a', 0, 0, .3); for (let i = 0; i < 6; i++) B(.3 - i * .1, .25 + i * .35, 0, .7, .08, .1, '#e8b870', 0, 0, .3); for (let i = 0; i < 6; i++) G(.6 + Math.sin(i) * .25, 1.6 - i * .26, .3, .26, .26, .26, '#5ada5a'); },
  game_marbles: (B, G) => { for (let i = 0; i < 9; i++) B(Math.sin(i * .8) * .8, 1.7 - i * .18, Math.cos(i * .8) * .8, .55, .1, .55, '#a8b0c8'); G(Math.sin(2.4) * .8, 1.35, Math.cos(2.4) * .8, .42, .42, .42, '#ff5a8a'); B(0, .8, 0, .2, 1.6, .2, '#6a7088'); },
  game_cards: (B, G) => { for (const s of [-1, 1]) { B(s * .42, .75, 0, .08, 1.6, .9, '#f4f0e8', 0, 0, s * .45); G(s * .46, .8, .47, .05, .3, .02, '#d83a5a', 0, 0, s * .45); } B(0, 1.55, 0, 1.2, .08, .9, '#f4f0e8'); G(0, 1.64, 0, .3, .1, .3, '#d83a5a'); },
  game_dice: (B, G) => { for (const [x, y, ry] of [[0, .45, 0], [.1, 1.2, .5], [-.1, 1.9, -.3]]) { B(x, y, 0, .8 - y * .08, .8 - y * .08, .8 - y * .08, '#f4f0e8', 0, ry); G(x, y, .42 - y * .02, .14, .14, .04, '#2a1a3a'); } },
  game_orrery: (B, G) => { B(0, .8, 0, .14, 1.6, .14, '#c8a85a'); G(0, 1.75, 0, .6, .6, .6, '#ffd23d'); for (const [a, r, y, c] of [[.5, .9, 1.2, '#6ae8ff'], [2.6, .7, .8, '#ff8a6a'], [4.6, 1, .5, '#8aff6a']]) { B(Math.sin(a) * r / 2, y, Math.cos(a) * r / 2, .08, .08, r, '#c8a85a', 0, a); G(Math.sin(a) * r, y, Math.cos(a) * r, .3, .3, .3, c); } },
  game_table: (B, G) => { B(0, .9, 0, 1.8, .14, 1.4, '#3a8a5a'); for (const x of [-.7, .7]) B(x, .45, 0, .14, .9, .14, '#6a4228'); B(-.4, 1.2, .2, .4, .4, .4, '#f4f0e8', 0, .6); G(.4, 1.25, -.2, .3, .55, .3, '#ff5a7a'); G(.1, 1.02, .3, .4, .05, .5, '#fff6e0'); },
  leviathan: (B, G) => { B(0, .7, 0, 1.6, 1, .9, '#3a6a8a'); B(.95, .7, 0, .4, .8, .8, '#4a7a9a'); B(-1, 1, 0, .4, .9, .2, '#3a6a8a', 0, 0, .5); G(.8, .95, .46, .16, .16, .03, '#fff6c8'); G(.3, 1.6, 0, .08, .7, .08, '#cfe8ff'); G(.3, 2, 0, .5, .12, .3, '#cfe8ff'); G(0, .1, 0, 2, .14, 1.4, '#2a6aa8'); },
  cathedral: (B, G) => { B(0, .7, 0, 1.1, 1.4, 1, '#7a8a9a'); for (const s of [-1, 1]) { B(s * .7, .9, 0, .35, 1.8, .35, '#6a7a8a'); B(s * .7, 2, 0, .22, .5, .22, '#8a9aaa'); } G(0, 1, .52, .45, .45, .03, '#5ae8d8'); G(0, .15, .3, 1.9, .16, 1.4, '#2a8a9a'); },
  clock: (B, G) => { B(0, 1.1, 0, 1.3, 1.3, .4, '#c8a85a'); G(0, 1.1, .22, 1, 1, .03, '#fff6e0'); B(0, 1.3, .25, .08, .45, .03, '#2a1a3a'); B(.15, 1.1, .25, .35, .08, .03, '#2a1a3a'); for (let i = 0; i < 8; i++) B(Math.sin(i * .785) * .75, 1.1 + Math.cos(i * .785) * .75, 0, .2, .2, .3, '#a88a4a', 0, 0, -i * .785); B(0, .2, 0, 1, .4, .8, '#8a6a3a'); },
  chess: (B, G) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) B(i * .42 - .63, .06, k * .42 - .63, .42, .12, .42, (i + k) % 2 ? '#3a2a5a' : '#e8e0f0'); B(-.3, .55, 0, .45, .85, .45, '#f4f0e8'); B(-.3, 1.15, 0, .14, .4, .14, '#ffd23d'); B(-.3, 1.2, 0, .36, .12, .12, '#ffd23d'); B(.45, .5, .2, .4, .75, .4, '#4a2a6a'); B(.45, 1, .2, .5, .25, .3, '#4a2a6a'); },
  library: (B, G) => { for (const [y, c, ry] of [[.18, '#c84a4a', 0], [.52, '#4a8ac8', .3], [.86, '#8ac84a', -.2]]) { B(0, y, 0, 1.3, .32, 1, c, 0, ry); B(0, y, .02, 1.22, .22, 1.02, '#f4ecd8', 0, ry); } B(0, 1.5, -.1, 1.2, .2, .9, '#d8a040', -.45); for (let i = -2; i <= 2; i++) G(i * .22, 1.14, .46, .12, .18, .06, '#fff6e0'); },
  lighthouse: (B, G) => { for (let i = 0; i < 4; i++) B(0, .3 + i * .45, 0, .8 - i * .1, .45, .8 - i * .1, i % 2 ? '#d83a3a' : '#f4f0e8'); G(0, 2.2, 0, .5, .45, .5, '#fff2a8'); G(.9, 2.2, 0, 1.3, .14, .14, '#fff8d0'); B(0, 2.55, 0, .7, .2, .7, '#3a2a3a'); },
  moon: (B, G) => { B(0, .2, 0, 1.8, .4, 1.4, '#8a8aa8'); for (const [x, z] of [[-.4, .2], [.5, -.3]]) B(x, .42, z, .45, .08, .45, '#6a6a88'); G(.25, 1.5, -.2, .8, .8, .5, '#cfe0ff'); G(-.55, .75, .3, .08, .7, .08, '#ffffff'); G(-.38, 1.02, .3, .35, .22, .04, '#ff5a7a'); },
  blades: (B, G) => { for (const [x, z, a, h] of [[-.5, 0, .25, 2], [.3, -.3, -.15, 2.4], [.6, .4, -.5, 1.4]]) { B(x, h / 2, z, .24, h, .08, '#b8c0d8', 0, 0, a); B(x - Math.sin(a) * h * .48, h * .9, z, .7, .12, .14, '#c8a85a', 0, 0, a); } B(0, .12, 0, 1.8, .24, 1.3, '#7a6a5a'); },
  titanwalk: (B, G) => { B(0, 1.3, 0, 1.2, 1, .9, '#7a8a7a'); B(0, 2.05, .1, .6, .55, .6, '#8a9a8a'); for (const s of [-1, 1]) { B(s * .35, .45, s * .2, .4, .9, .45, '#6a7a6a'); B(s * .8, 1.2, 0, .3, 1.2, .35, '#6a7a6a'); G(s * .14, 2.1, .42, .1, .08, .03, '#ffd23d'); } B(-.3, 1.9, -.2, .4, .4, .4, '#4a9a5a'); },
  charge: (B, G) => { for (const [x, z] of [[-.55, .3], [.1, -.2], [.65, .25]]) { B(x, .5, z, .5, .45, .8, '#c8e0f0'); B(x, .95, z, .3, .6, .25, '#a8c8e8'); G(x + .2, 1.35, z, .05, 1.1, .05, '#e8f8ff', 0, 0, -.3); } G(0, .1, 0, 2, .16, 1.5, '#cfeaff'); },
  hoard: (B, G) => { for (const [w, y] of [[1.8, .15], [1.3, .42], [.8, .68]]) G(0, y, 0, w, .3, w * .8, '#ffc828'); B(.1, 1.15, 0, .7, .5, .6, '#c83a3a'); B(.45, 1.55, .2, .45, .4, .45, '#d84a3a'); for (const s of [-1, 1]) B(.1 + s * .6, 1.45, -.2, .7, .5, .08, '#a82a3a', 0, 0, s * .5); G(.5, 1.6, .45, .12, .1, .03, '#fff2a8'); },
  hourglass: (B, G) => { for (const y of [.12, 1.95]) B(0, y, 0, 1.3, .22, 1.3, '#8a5a2b'); for (const [y, w] of [[.42, 1], [.72, .6], [1.02, .22], [1.32, .6], [1.62, 1]]) G(0, y, 0, w, .3, w, y < 1 ? '#ffd87a' : '#cfe8ff'); for (const x of [-.6, .6]) B(x, 1.05, 0, .1, 1.7, .1, '#c8a85a'); },
  eyes: (B, G) => { for (const [x, z, h] of [[-.6, 0, 1.7], [.2, -.4, 2.1], [.65, .35, 1.4]]) { B(x, h / 2, z, .28, h, .28, '#3a2a4a'); B(x, h, z, .75, .6, .7, '#2a4a4a'); for (const s of [-1, 1]) G(x + s * .14, h, z + .37, .14, .1, .03, '#fff2a8'); } },
  boneyard: (B, G) => { B(-.2, .6, 0, 1, .9, .8, '#e8e0d0'); for (const s of [-1, 1]) { G(-.2 + s * .22, .7, .42, .26, .26, .03, '#2a1a3a'); B(-.2 + s * .65, 1.3, 0, .18, .8, .18, '#d8d0c0', 0, 0, -s * .5); } for (let i = 0; i < 4; i++) B(.55, .4 + i * .08, -.5 + i * .34, .12, .9 - i * .15, .1, '#d8d0c0', 0, 0, -.3); },
  jelly: (B, G) => { for (const [x, y, s, c] of [[-.45, 1.5, 1, '#ff9ae8'], [.55, 1, .75, '#8ad8ff'], [.1, 2.1, .55, '#c8a0ff']]) { G(x, y, 0, s * .8, s * .45, s * .8, c); for (let i = -1; i <= 1; i++) G(x + i * s * .24, y - s * .55, 0, .07, s * .65, .07, c, 0, 0, i * .25); } },
  railway: (B, G) => { for (let i = 0; i < 6; i++) B(-.9 + i * .36, .1, 0, .14, .12, 1, '#6a4a2a'); for (const z of [-.3, .3]) B(0, .22, z, 2, .08, .08, '#a8b0c8'); G(.2, .75, 0, 1.1, .7, .7, '#a8ffe8'); G(.85, .65, 0, .3, .45, .55, '#8ae8d0'); B(.55, 1.3, 0, .2, .5, .2, '#2a5a5a'); G(.45, 1.85, 0, .45, .3, .4, '#e8fff8'); },
  kites: (B, G) => { B(-.4, .7, 0, .8, 1.4, .8, '#c85a3a'); B(-.4, 1.55, 0, 1.2, .2, 1.2, '#8a3a2a'); B(.5, 2, 0, .55, .55, .06, '#ffd23d', 0, 0, .785); G(.5, 2, .05, .25, .25, .02, '#ff5a7a', 0, 0, .785); for (let i = 1; i < 4; i++) B(.5 - i * .12, 1.7 - i * .3, 0, .05, .3, .05, '#f4ecd8', 0, 0, -.4); },
  anvil: (B, G) => { B(0, .2, 0, 1, .4, .7, '#4a4658'); B(0, .65, 0, .55, .5, .5, '#5a5668'); B(.1, 1.1, 0, 1.6, .4, .75, '#6a6678'); B(-.95, 1.14, 0, .5, .22, .4, '#6a6678'); G(.3, 1.34, 0, .5, .08, .4, '#ff8a2a'); G(.5, 1.75, .2, .12, .12, .12, '#ffd23d'); },
  origami: (B, G) => { B(0, .9, 0, .5, .5, 1.2, '#f4f0e8', 0, 0, .785); for (const s of [-1, 1]) B(s * .6, 1.15, 0, 1.1, .06, .7, s > 0 ? '#ff9ab8' : '#9ac8ff', 0, 0, s * .5); B(0, 1.35, .72, .25, .5, .08, '#f4f0e8', .5); B(0, .15, 0, 1.6, .25, 1.4, '#8ac86a', 0, .4); },
  mirror: (B, G) => { G(0, .12, 0, 2, .18, 1.5, '#b8e0ff'); for (const [x, h] of [[-.5, 1], [.45, 1.4]]) { B(x, .2 + h / 2, -.3, .7, h, .5, '#6a7aa8'); G(x, .22, .25, .6, .05, h * .6, '#8a9ac8'); } G(.1, 1.95, -.4, .4, .4, .1, '#ffffff'); },
  wedding: (B, G) => { for (const s of [-1, 1]) { B(s * .7, .8, 0, .14, 1.6, .14, '#f4f0e8'); G(s * .7, 1.65, 0, .3, .3, .3, '#ff9ab8'); } B(0, 1.75, 0, 1.5, .14, .2, '#8ac86a'); B(-.22, .55, .1, .3, .8, .2, '#2a2438'); B(.22, .5, .1, .4, .7, .3, '#ffffff'); for (const x of [-.22, .22]) B(x, 1.08, .1, .3, .3, .26, '#f4ecd8'); },
  pinball: (B, G) => { B(0, .3, 0, 1.4, .3, 1.8, '#4a2a7a', .18); for (const [x, z, c] of [[-.35, -.3, '#ff5a8a'], [.35, -.4, '#6ae8ff'], [0, .1, '#ffd23d']]) G(x, .66 - z * .18, z, .35, .3, .35, c); G(.1, .72, .55, .24, .24, .24, '#e8e8f8'); B(0, 1.3, -.9, 1.5, 1, .14, '#6a3a9a'); G(0, 1.4, -.8, 1, .35, .04, '#ffe27a'); },
  mammoth: (B, G) => { B(0, .95, -.1, 1.2, 1, 1, '#8a5a3a'); B(.55, 1.15, .3, .7, .7, .6, '#9a6a44'); B(.75, .6, .65, .2, .9, .2, '#9a6a44'); for (const s of [-1, 1]) B(.6 + s * .3, .75, .75, .1, .1, .55, '#fff6e0'); for (const [x, z] of [[-.4, -.4], [.3, .25]]) B(x, .25, z, .3, .5, .3, '#6a4028'); G(-.3, 1.55, -.1, .9, .18, .8, '#e8f4ff'); },
  stairs: (B, G) => { for (let i = 0; i < 9; i++) B(Math.sin(i * .72) * .62, .12 + i * .27, Math.cos(i * .72) * .62, .6, .14, .42, '#c8b8f0', 0, i * .72); G(Math.sin(6.5) * .62, 2.75, Math.cos(6.5) * .62, .35, .55, .1, '#fff2a8'); },
  seed: (B, G) => { B(0, .25, 0, 1.7, .5, 1.4, '#6a4228'); B(0, .8, 0, .25, .9, .25, '#8a5a2b'); for (const s of [-1, 1]) B(s * .45, 1.4, 0, .8, .2, .5, '#6ae86a', 0, 0, s * .45); G(0, 1.75, 0, .4, .45, .4, '#fff2a8'); },
  volcano: (B, G) => { for (const [w, y, c] of [[2.4, .25, '#4a3038'], [1.8, .72, '#5a3438'], [1.25, 1.18, '#6a3a38'], [.8, 1.6, '#7a3a34']]) B(0, y, 0, w, .5, w, c); G(0, 1.9, 0, .5, .14, .5, '#ff6a1a'); G(.34, 1.2, .66, .14, 1.1, .08, '#ff8a2a', .5); B(0, 2.3, 0, .35, .5, .3, '#2a1448'); G(0, 2.65, 0, .4, .14, .3, '#c890ff'); }
};
export function landmark(id, b, l, x, y, z, s = 1) {
  const B = (px, py, pz, w, h, d, c, rx = 0, ry = 0, rz = 0) => b.box(x + px * s, y + py * s, z + pz * s, w * s, h * s, d * s, c, 'plain', rx, ry, rz);
  const G = (px, py, pz, w, h, d, c, rx = 0, ry = 0, rz = 0) => l.box(x + px * s, y + py * s, z + pz * s, w * s, h * s, d * s, c, 'plain', rx, ry, rz);
  (MARK[id] ?? MARK.shrine)(B, G);
}

const CW = 1024, CH = 768, HW = 31, HD = 23.25;
// the cloth itself: weave, gingham, roads, patches and bites, all drawn flat
function paintCloth(g, save, states) {
  const px = x => (x + HW) / (HW * 2) * CW, py = z => (z + HD) / (HD * 2) * CH, u = CW / (HW * 2);
  g.fillStyle = '#e6d4b4'; g.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 9000; i++) { const h = hash('w' + i); g.fillStyle = h % 2 ? 'rgba(255,250,235,.35)' : 'rgba(120,90,60,.13)'; g.fillRect(h % CW, (h >>> 11) % CH, h % 3 ? 10 : 2, h % 3 ? 2 : 10); }
  // washes of colour under each country
  const wash = (x, z, r, c) => { const gr = g.createRadialGradient(px(x), py(z), 0, px(x), py(z), r * u); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(230,212,180,0)'); g.fillStyle = gr; g.fillRect(px(x - r), py(z - r), r * 2 * u, r * 2 * u); };
  wash(0, 2, 11, 'rgba(255,190,80,.45)'); wash(21, -13, 13, 'rgba(110,190,255,.5)'); wash(21, 14, 13, 'rgba(70,210,160,.45)'); wash(-21, 14, 13, 'rgba(150,100,230,.45)'); wash(-21, -13, 13, 'rgba(255,110,110,.38)'); wash(0, -15, 14, 'rgba(90,70,120,.35)'); wash(0, 16, 12, 'rgba(255,130,70,.3)');
  // gingham border and its stitching
  for (let x = 0; x < CW; x += 32) for (const y of [0, CH - 32]) { g.fillStyle = (x / 32 + (y ? 1 : 0)) % 2 ? '#c83a4a' : '#f4e8d8'; g.fillRect(x, y, 32, 32); }
  for (let y = 0; y < CH; y += 32) for (const x of [0, CW - 32]) { g.fillStyle = (y / 32 + (x ? 1 : 0)) % 2 ? '#c83a4a' : '#f4e8d8'; g.fillRect(x, y, 32, 32); }
  g.strokeStyle = '#8a2a3a'; g.lineWidth = 4; g.setLineDash([14, 9]); g.strokeRect(42, 42, CW - 84, CH - 84);
  // the roads
  for (const r of Object.values(ROADS)) {
    const pts = [[0, 2], ...r.maps.map(id => PATCHES[id])];
    for (const [w, c] of [[15, 'rgba(90,60,40,.35)'], [9, r.color]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.setLineDash([17, 12]); g.beginPath(); g.moveTo(px(pts[0][0]), py(pts[0][1])); for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i]; g.quadraticCurveTo(px((ax + bx) / 2 + (bz - az) * .18), py((az + bz) / 2 - (bx - ax) * .18), px(bx), py(bz)); } g.stroke(); }
  }
  g.setLineDash([]);
  // the camp: a round stitched home
  g.fillStyle = '#ffd98a'; g.beginPath(); g.arc(px(0), py(2), 2.3 * u, 0, TAU); g.fill();
  g.strokeStyle = '#8a4a2a'; g.lineWidth = 5; g.setLineDash([10, 7]); g.stroke(); g.setLineDash([]);
  const stitch = (x, y, s, c, w, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.strokeRect(x - s / 2, y - s / 2, s, s); g.setLineDash([]); };
  MAP_IDS.forEach(id => {
    const [x, z] = PATCHES[id], X = px(x), Y = py(z), s = 3.1 * u, st = states[id], c = PEOPLE[id].color;
    if (st === 'unknown') { g.fillStyle = 'rgba(255,255,255,.32)'; g.fillRect(X - s / 2, Y - s / 2, s, s); stitch(X, Y, s, 'rgba(130,100,80,.75)', 3.5, [8, 7]); stitch(X + 1, Y - 2, s, 'rgba(255,255,255,.95)', 2.5, [5, 8]); g.fillStyle = 'rgba(120,90,70,.7)'; g.font = '700 22px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', X, Y); return; }
    if (st === 'bitten') {
      // a real hole: dark beneath, a ragged rim of threads and a row of tooth marks
      g.fillStyle = '#120818'; g.beginPath();
      for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU, r = s * (.56 + (i % 2) * .09 + (hash(id + i) % 7) / 90); g[i ? 'lineTo' : 'moveTo'](X + Math.cos(a) * r, Y + Math.sin(a) * r); }
      g.fill();
      g.fillStyle = '#120818'; for (let i = 0; i < 7; i++) { const a = -2.4 + i * .28; g.beginPath(); g.arc(X + Math.cos(a) * s * .67, Y + Math.sin(a) * s * .67, s * .1, 0, TAU); g.fill(); }
      g.strokeStyle = '#c8a878'; g.lineWidth = 2; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + .1; g.beginPath(); g.moveTo(X + Math.cos(a) * s * .6, Y + Math.sin(a) * s * .6); g.lineTo(X + Math.cos(a + .14) * s * .45, Y + Math.sin(a + .14) * s * .45); g.stroke(); }
      return;
    }
    const done = st !== 'open';
    g.fillStyle = 'rgba(60,30,20,.3)'; g.fillRect(X - s / 2 + 5, Y - s / 2 + 6, s, s);
    g.fillStyle = done ? c : '#fff4d8'; g.fillRect(X - s / 2, Y - s / 2, s, s);
    g.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 6; i++) g.fillRect(X - s / 2 + 3, Y - s / 2 + 4 + i * s / 6, s - 6, 2);
    stitch(X, Y, s - 8, done ? '#fff8e8' : '#d8602a', 4, [9, 6]); stitch(X, Y, s + 4, done ? '#5a3a2a' : c, 3, [6, 5]);
    if (st === 'darned') { g.strokeStyle = '#fff8e8'; g.lineWidth = 3; for (let i = -2; i <= 2; i++) for (const k of [-1, 1]) { g.beginPath(); g.moveTo(X + i * s * .16 - 6, Y + k * s * .36 - 6); g.lineTo(X + i * s * .16 + 6, Y + k * s * .36 + 6); g.moveTo(X + i * s * .16 + 6, Y + k * s * .36 - 6); g.lineTo(X + i * s * .16 - 6, Y + k * s * .36 + 6); g.stroke(); } }
  });
  // the edge of the world, bitten further back each act
  const act = progress(save).act;
  for (const [x, z, r, from] of [[31, -23, 7, 1], [-31, -23, 5, 3], [31, 4, 3.5, 4]]) {
    if (act < from) continue;
    const R = r * u * (.55 + .15 * Math.min(3, act - from + 1));
    g.fillStyle = '#120818'; g.beginPath(); g.arc(px(x), py(z), R, 0, TAU); g.fill();
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; g.beginPath(); g.arc(px(x) + Math.cos(a) * R, py(z) + Math.sin(a) * R, R * .13, 0, TAU); g.fill(); }
  }
}

function buildMap(THREE, kit) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, .5, 300);
  scene.background = new THREE.Color('#0e0a1c');
  scene.add(new THREE.HemisphereLight('#b8a8ff', '#4a3028', 1.15));
  const sun = new THREE.DirectionalLight('#ffd8a0', 1.05); sun.position.set(-14, 26, 12); scene.add(sun);
  const P = (fn, at) => parts(THREE, kit, scene, fn, at);
  P((b, l) => {
    b.box(0, -1.1, 0, 70, 1.6, 54, '#6a4228', 'wood');
    for (let i = -6; i <= 6; i++) b.box(0, -.28, i * 4.1, 70, .06, .12, '#4a2a18');
    for (const x of [-32, 32]) for (const z of [-24, 24]) b.box(x, -9, z, 3, 15, 3, '#4a2a18', 'wood');
    // things left lying about: cups, a ladle, candles, crumbs
    const cup = (x, z, c) => { b.box(x, .05, z, 3.2, .14, 3.2, '#f4ecd8'); for (const [dx, dz, w, d] of [[-.95, 0, .28, 2.1], [.95, 0, .28, 2.1], [0, -.95, 1.62, .28], [0, .95, 1.62, .28]]) b.box(x + dx, 1.05, z + dz, w, 1.9, d, c); l.box(x, 1.7, z, 1.62, .08, 1.62, '#8a4a20'); b.box(x + 1.45, 1.2, z, .9, .3, .35, c); b.box(x + 1.75, .8, z, .3, 1, .35, c); };
    cup(-32.5, 9, '#8ab8e8'); cup(32.5, -10, '#ff9ab8');
    b.box(32.6, .15, 9, .6, .3, 12, '#c8955a', 'wood', 0, .2, 0); b.box(31.3, .3, 15.6, 3, .6, 3, '#c8955a', 'wood', 0, .2, 0); l.box(31.3, .64, 15.6, 2.1, .06, 2.1, '#8aff5a');
    for (let i = 0; i < 40; i++) { const h = hash('c' + i); b.box((h % 620) / 10 - 31, .06, (h % 2 ? 1 : -1) * (23.8 + (h % 9) / 6), .3, .2, .3, '#d8a860', 'sand', 0, h % 7, 0); }
  });
  const candles = [[-32.5, -20], [32.5, -21], [-32.5, 21], [32.5, 22], [-6, -25], [9, -25]].map(([x, z]) => { P(b => { b.box(x, .25, z, 1.8, .5, 1.8, '#c8a85a', 'metal'); b.box(x, 2, z, .8, 3.2, .8, '#f4ecd8'); b.box(x + .3, 3.2, z + .3, .25, .9, .25, '#fff8ea'); b.box(x, 3.72, z, .08, .24, .08, '#2a1a1a'); }); const flame = P((b, l) => { l.box(0, 0, 0, .4, .7, .4, '#ff9a2a'); l.box(0, -.08, 0, .24, .4, .46, '#fff2a8'); }, [x, 4.15, z]); const glow = new THREE.PointLight('#ffb060', 14, 17, 1.8); glow.position.set(x, 4.6, z); scene.add(glow); return { flame, glow }; });
  // the house and pot in the middle of the cloth
  P((b, l) => { b.box(-.6, .7, .6, 1.8, 1.4, 1.5, '#c89a70', 'brick'); for (let i = 0; i < 3; i++) b.box(-.6, 1.55 + i * .35, .6, 2.2 - i * .6, .36, 1.8 - i * .2, '#c05a62', 'roof'); l.box(-.6, .5, 1.37, .5, .9, .04, '#ffcf6a'); b.box(1.2, .45, 2.2, 1.1, .8, 1.1, '#2e2a38', 'metal'); b.box(1.2, .9, 2.2, 1.3, .14, 1.3, '#5a5468', 'metal'); l.box(1.2, .97, 2.2, .95, .05, .95, '#8aff5a'); for (let i = 0; i < 4; i++) { b.box(-2.4 + i * .5, .3, 3.3, .36, .6, .36, ['#b0508a', '#7a4a9a', '#c85a2a', '#8a6ac0'][i]); b.box(-2.4 + i * .5, .76, 3.3, .34, .32, .32, '#86e055'); } }, [0, 0, 1]);
  const cloth = new THREE.PlaneGeometry(HW * 2, HD * 2); cloth.rotateX(-Math.PI / 2);
  let canvas = null, tex = null;
  if (typeof document !== 'undefined') { canvas = document.createElement('canvas'); canvas.width = CW; canvas.height = CH; tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; }
  const clothMat = new THREE.MeshBasicMaterial({ map: tex, color: '#e6ded6' });
  const sheet = new THREE.Mesh(cloth, clothMat); sheet.position.y = .02; scene.add(sheet);
  // the hanging hem
  P(b => { for (let x = -HW; x < HW; x += 2) for (const z of [-HD, HD]) b.box(x + 1, -.9 - ((x / 2 & 1) ? .3 : 0), z, 2, 1.8 + ((x / 2 & 1) ? .6 : 0), .14, (x / 2 & 1) ? '#c83a4a' : '#f4e8d8', 'cloth'); for (let z = -HD; z < HD - 1; z += 2) for (const x of [-HW, HW]) b.box(x, -.9 - ((z / 2 & 1) ? .3 : 0), z + 1, .14, 1.8 + ((z / 2 & 1) ? .6 : 0), 2, ((z + HD) / 2 & 1) ? '#c83a4a' : '#f4e8d8', 'cloth'); });
  // something under the table, looking up
  const lurk = P((b, l) => { for (const s of [-1, 1]) { l.box(s * 2.4, 0, 0, 2.6, .1, 1.8, '#fff2a8'); l.box(s * 2.2, .1, .2, 1, .1, 1.2, '#1a0830'); } b.box(0, -.8, 1, 14, 1, 9, '#2a1c4a'); }, [-22, -5, -30]);
  const ring = P((b, l) => { for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; l.box(Math.sin(a) * 2.35, 0, Math.cos(a) * 2.35, .5, .16, .18, i % 2 ? '#ffffff' : '#ffd23d', 'plain', 0, a, 0); } for (const s of [-1, 1]) l.box(s * .35, 4.3, 0, .95, .26, .26, '#ffd23d', 'plain', 0, 0, s * .75); l.box(0, 4.9, 0, .26, .8, .26, '#ffd23d'); });
  const fx = sparks(THREE, scene, 500);
  return { scene, camera, candles, canvas, tex, sheet, clothMat, lurk, ring, fx, models: null, flames: [], threads: [], sig: '' };
}
function dressMap(THREE, kit, T, save) {
  const states = patchStates(save), sig = MAP_IDS.map(id => states[id][0] + states[id][1]).join('') + progress(save).act;
  if (sig === T.sig) return states;
  T.sig = sig;
  if (T.canvas) { paintCloth(T.canvas.getContext('2d'), save, states); T.tex.needsUpdate = true; }
  if (T.models) drop(T.models);
  T.threads = []; T.flames = [];
  T.models = parts(THREE, kit, T.scene, (b, l) => {
    for (const id of MAP_IDS) {
      const [x, z] = PATCHES[id], st = states[id];
      if (st === 'unknown') { b.box(x, .14, z, .5, .24, .5, '#c8bca8', 'stone', 0, .7, 0); continue; }
      if (st === 'bitten') continue;
      landmark(id, b, l, x, .05, z, st === 'open' ? 1.05 : .95);
      if (st !== 'open') {
        // a lit candle and their colour
        b.box(x + 1.2, .45, z + 1.1, .26, .8, .26, '#fff4e0'); b.box(x + 1.2, .08, z + 1.1, .55, .1, .55, PEOPLE[id].color);
        l.box(x + 1.2, 1, z + 1.1, .2, .34, .2, '#ffb030'); l.box(x + 1.2, .95, z + 1.1, .12, .18, .24, '#fff8d0');
        T.flames.push([x + 1.2, 1.2, z + 1.1]);
      } else T.threads.push([x, z]);
    }
  });
  return states;
}

/* ================= memories: small tableaux, shown in sepia ================= */
function buildMemory(THREE, kit, id) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, .2, 80);
  scene.background = new THREE.Color('#2a1c12');
  scene.add(new THREE.HemisphereLight('#fff0d8', '#4a3420', 1.9));
  const sun = new THREE.DirectionalLight('#ffe8c0', 1.3); sun.position.set(4, 9, 7); scene.add(sun);
  const P = (fn, at) => parts(THREE, kit, scene, fn, at);
  P(b => { b.box(0, -.3, 0, 13, .6, 9, '#8a6a4a', 'wood'); b.box(0, -.75, 0, 14, .4, 10, '#5a4030', 'stone'); });
  const who = (kind, x, z, s = 1, ry = 0) => { const a = actor(THREE, kit, scene, cast(kind)); a.root.position.set(x, 0, z); a.root.scale.setScalar(s); a.root.rotation.y = ry; return a; };
  const movers = [];
  const anim = f => movers.push(f);
  const sets = {
    m1() {
      P((b, l) => { for (const [w, y, c] of [[3.6, .5, '#f4ecd8'], [2.6, 1.4, '#ff9ab8'], [1.7, 2.2, '#f4ecd8']]) b.box(0, y, -.6, w, .9, 2, c, 'cloth'); for (const x of [-.6, -.2, .6]) { b.box(x, 2.95, -.6, .12, .6, .12, '#8ad8ff'); l.box(x, 3.4, -.6, .14, .24, .14, '#ffd23d'); }
        // the bite: a goblin head with ears and one tooth missing
        b.box(.95, 1.55, .42, 1.25, 1.05, .08, '#3a1a10'); for (const s of [-1, 1]) b.box(.95 + s * .85, 1.75, .42, .6, .24, .08, '#3a1a10', 'plain', 0, 0, s * .3); for (const x of [.6, .83, 1.3]) l.box(x, 1.1, .48, .14, .2, .04, '#f4ecd8'); });
      const g = who('gran', -2.6, 1, 1, .7), ladle = P(b => { b.box(0, 0, 0, .1, 1.1, .1, '#a8743c'); b.box(0, -.6, 0, .4, .25, .4, '#c8c8d8', 'metal'); });
      anim((t, i) => { g.pose(t, i ? 'sad' : 'point'); const u = i === 0 ? 0 : clamp((t % 30) * .9, 0, 1); ladle.position.set(-2 - u * .2, 1.4 - u * u * 1.25, 1.3); ladle.rotation.z = u * 1.8; });
    },
    m2() {
      P((b, l) => { b.box(0, 1.9, -1.2, 3.6, 2.8, .16, '#f4e4c0', 'cloth'); for (let k = 0; k < 6; k++) b.box(-.45, 2.9 - k * .34, -1.09, 2.2 - (k % 3) * .4, .09, .02, '#7a5a3a'); b.box(.95, 1.05, -1.09, .5, .62, .04, '#b8864a', 'plain', 0, 0, -.6); b.box(1.33, 1.56, -1.09, .15, .8, .04, '#b8864a', 'plain', 0, 0, -.6); l.box(-1.4, .78, -1.08, .24, .24, .02, '#d84a4a', 'plain', 0, 0, .785); for (const x of [-1.6, 1.6]) b.box(x, .3, -1.2, .2, .6, .5, '#6a4228'); b.box(1.9, .3, .6, .9, .6, .9, '#a8743c', 'wood'); });
      const k = who('gran', -2.5, .7, .95, .9); anim(t => k.pose(t, 'idle'));
    },
    m3() {
      P((b, l) => { b.box(0, .8, 0, 4.6, .2, 2.6, '#6a4228', 'wood'); for (const x of [-2, 2]) b.box(x, .4, 0, .3, .8, 2, '#4a2a18'); for (const s of [-1, 1]) { b.box(s * .93, .98, 0, 1.8, .14, 2, '#f4ecd8', 'cloth', 0, 0, s * .06); for (let k = 0; k < 6; k++) b.box(s * .93, 1.08 + s * .0, -.7 + k * .28, 1.3 - (k % 2) * .3, .02, .07, '#4a3a5a'); } b.box(0, 1.02, 0, .08, .08, 2.05, '#8a2a3a'); b.box(2.1, 1.3, -.8, .1, 1, .2, '#f4f4f8', 'plain', 0, 0, -.5); l.box(.9, 1.1, .5, .7, .02, .2, '#3a6ad8'); });
      const rain = sparks(THREE, scene, 80); movers.push((t, i, dt) => { if (Math.random() < .7) rain.add(Math.random() * 7 - 3.5, 4, Math.random() * 3 - 2, '#8ac8ff', { v: [0, -5, 0], jit: 0, life: .7, size: .07 }); rain.step(dt); });
      const bn = who('baron', -3.2, -1, .9, .8); anim(t => { bn.root.position.y = .3 + Math.sin(t * 1.5) * .15; });
    },
    m4() {
      const egg = P((b, l) => { for (const [w, y] of [[1.5, .35], [1.7, .85], [1.4, 1.35]]) b.box(0, y, 0, w, .52, w, '#fff0d0'); l.box(0, 1.6, 0, 1, .1, 1, '#aaf8ff'); for (const x of [-.5, .1, .55]) b.box(x, 1.72, .5 - Math.abs(x), .3, .3, .2, '#fff0d0', 'plain', .4, 0, x); });
      const spirit = P((b, l) => { l.box(0, 0, 0, .55, .55, .55, '#aaf8ff'); for (const s of [-1, 1]) l.box(s * .13, .05, .3, .1, .12, .02, '#1a3a5a'); }), notes = [0, 1, 2, 3].map(i => P((b, l) => { l.box(0, 0, 0, .2, .16, .08, '#fff2a8'); l.box(.09, .24, 0, .05, .46, .05, '#fff2a8'); l.box(.18, .44, 0, .2, .07, .05, '#fff2a8'); }));
      anim((t, i) => { egg.rotation.z = i ? 0 : Math.sin(t * 9) * .06; spirit.position.set(Math.sin(t) * .3 * i, 1.9 + (i ? .7 : 0) + Math.sin(t * 3) * .1, .2); notes.forEach((n, k) => { const u = (t * .35 + k / 4) % 1; n.visible = i > 0; n.position.set(Math.sin(k * 2 + t) * (.6 + u), 2 + u * 2.6, 0); }); });
    },
    m5() {
      P((b, l) => { b.box(0, .2, 0, 3, .4, 3, '#8a7a90', 'stone'); for (const s of [-1, 1]) { b.box(s * 1.35, 1.8, 0, .07, 2.8, .07, '#cfe8ff'); b.box(0, 1.8, s * 1.35, .07, 2.8, .07, '#cfe8ff'); for (const z of [-1, 1]) b.box(s * 1.35, 1.8, z * 1.35, .09, 2.8, .09, '#cfe8ff'); } b.box(0, 3.3, 0, 3.1, .2, 3.1, '#c8a85a', 'metal'); b.box(0, 3.6, 0, 1.8, .4, 1.8, '#a8743c', 'wood'); b.box(.55, 1.2, -.7, .9, 1.6, .15, '#5a3420', 'wood'); l.box(.25, 1.2, -.6, .09, .09, .03, '#ffd23d'); b.box(0, .2, 1.52, 1.4, .34, .04, '#f4ecd8'); });
      const kid = who('pudding', -.35, .3, .95, .25), shade = new THREE.MeshBasicMaterial({ color: '#140c1c' });
      kid.root.position.y = .4; kid.root.traverse(o => { if (o.isMesh) o.material = shade; });
      const stare = P((b, l) => { for (const x of [-.17, .17]) l.box(x, 0, 0, .13, .13, .02, '#fff6c8'); }, [-.25, 1.55, .72]);
      anim(t => { kid.pose(t, 'sit'); stare.scale.y = Math.sin(t * 1.3) > .96 ? .15 : 1; });
    },
    m6() {
      P((b, l) => { b.box(0, .25, 0, 6, .5, 4.4, '#3a8a5a', 'cloth'); for (let i = 0; i < 7; i++) for (let k = 0; k < 4; k++) if (i === 0 || i === 6 || k === 0 || k === 3) b.box(-2.4 + i * .8, .52, -1.35 + k * .9, .7, .05, .8, (i + k) % 2 ? '#f4ecd8' : '#e8c060'); b.box(0, .55, 1.35, .9, .08, .9, '#c05a62'); l.box(0, .62, 1.0, .5, .02, .12, '#fff6c8'); b.box(1.6, .85, -.3, .6, .6, .6, '#f4f0e8', 'plain', 0, .6, 0); for (const [x, c] of [[-2.4, '#d83a5a'], [-.8, '#5aa8ff'], [2.4, '#ffd23d']]) b.box(x, .85, -1.35, .36, .6, .36, c); });
      const piece = P((b, l) => { b.box(0, .2, 0, .34, .4, .34, '#b8a0d8'); b.box(0, .52, 0, .3, .28, .3, '#c8b0e8'); for (const s of [-1, 1]) l.box(s * .07, .55, .16, .07, .07, .02, '#1a0830'); }, [0, .55, 1.35]);
      anim(t => piece.scale.setScalar(1 + Math.sin(t * 2) * .02));
    },
    m7() {
      P((b, l) => house(shift(b, 0, 0, -1.6, 0, .8), shift(l, 0, 0, -1.6, 0, .8)));
      const bowl = P(BOWL(false), [1, .2, -.5]); const g = who('gran', -.9, .1, 1, -.5);
      const lamp = P((b, l) => { b.box(0, .6, 0, .12, 1.2, .12, '#5a3a2a'); l.box(0, 1.35, 0, .34, .34, .34, '#ffc860'); }, [2.4, 0, .4]);
      anim((t, i) => { g.pose(t, i ? 'sleep' : 'sad'); lamp.scale.y = 1; lamp.children[1] && (lamp.children[1].visible = i < 2 || Math.sin(t * 20) > .3 && t % 30 < 1.6); bowl.rotation.y = 0; });
    },
    m8() {
      P((b, l) => { b.box(0, .8, -1.4, 2, 1.3, 2, '#2e2a38', 'metal'); b.box(0, 1.5, -1.4, 2.3, .2, 2.3, '#5a5468', 'metal'); l.box(0, 1.62, -1.4, 1.8, .06, 1.8, '#8aff5a'); l.box(0, .12, -1.4, 1.6, .24, 1.6, '#ff8a2a');
        for (let i = 0; i < 29; i++) { const a = i * 2.4, r = 2 + (i % 5) * .5, x = Math.sin(a) * r * 1.3, z = -1.4 + Math.abs(Math.cos(a)) * r, c = ['#b0508a', '#7a4a9a', '#c85a2a', '#4a7a9a'][i % 4]; if (x > 3.6) continue; b.box(x, .3, z, .34, .5, .3, c, 'cloth'); b.box(x, .72, z, .34, .32, .3, '#86e055'); b.box(x, 1.02, z, .12, .14, .26, '#f4ecd8', 'plain', 0, 0, .0); }
        b.box(5, 1.2, -.4, .2, 2.4, 1.6, '#5a3420', 'wood'); for (const z of [-1.3, .5]) b.box(5, 1.35, z, .3, 2.7, .2, '#e8c060'); });
      const g = who('gran', 1.8, -.9, 1, -.6), out = who('pudding', 5.7, .6, .7, -1.2); anim((t, i) => { g.pose(t, i ? 'point' : 'talk'); out.pose(t, 'sit'); });
    },
    m9() {
      P((b, l) => { b.box(0, 1.8, -2, 7, 3.6, .5, '#5a4a6a', 'brick'); b.box(0, 1.1, -1.7, 1.5, 2.2, .12, '#3a2414', 'wood'); b.box(0, .1, -1, 2.6, .2, 1.4, '#9a8a90', 'stone'); for (const s of [-1, 1]) { b.box(s * 2.4, 2.1, -1.72, 1.2, 1.2, .1, '#6a4a2a'); l.box(s * 2.4, 2.1, -1.65, .95, .95, .02, '#ffcf6a'); } l.box(0, .06, -1.63, 1.4, .12, .04, '#ffcf6a'); });
      const k = who('pudding', 0, -.4, 1, 0); anim((t, i) => { k.root.scale.setScalar(.75 + i * .65 + (i === 2 ? Math.min(1.2, (t % 30) * .2) : 0)); k.pose(t, 'sit'); k.root.position.y = .2; });
    },
    m10() {
      P((b, l) => { b.box(0, 1, 0, 6, .16, 1.7, '#8a5a3a', 'wood'); b.box(0, 1.1, 0, 5.8, .04, 1.55, '#f4ecd8', 'cloth'); for (const x of [-2.7, 2.7]) b.box(x, .5, 0, .24, 1, 1.4, '#6a4228'); for (let i = 0; i < 5; i++) { const x = -2.2 + i * 1.1; b.box(x, 1.18, 0, .44, .1, .44, '#e89a5a'); l.box(x, 1.25, 0, .3, .04, .3, i === 4 ? '#3a2a20' : '#ffb347'); } });
      const m = who('mordax', 2.6, 1.6, .8, -2.2), chair = P(b => { b.box(0, .3, 0, .5, .08, .5, '#a8743c'); b.box(0, .62, -.22, .5, .6, .08, '#a8743c'); for (const x of [-.2, .2]) for (const z of [-.2, .2]) b.box(x, .15, z, .08, .3, .08, '#6a4a2a'); });
      anim((t, i) => { m.pose(t, 'talk'); m.root.position.x = 2.2 + i * .5; chair.position.set(1.3 + i * .55, i ? 1 + Math.sin(t * 2) * .05 : 0, 1.6 - i * .2); chair.rotation.z = i * .25; });
    }
  };
  sets[id]?.();
  return { scene, camera, id, update(t, i, dt) { for (const f of movers) f(t, i, dt); }, dispose() { scene.traverse(o => o.geometry?.dispose()); } };
}

/* ================= acting out the cinematics on the camp stage ================= */
function resetStage(C, save) {
  for (const a of Object.values(C.actors)) { a.root.visible = false; a.root.rotation.set(0, 0, 0); }
  C.moods = {};
  const spilled = save.seen.includes('spill') || save.q.some(v => v), act = progress(save).act;
  C.bowlFull.visible = !spilled; C.bowlEmpty.visible = spilled; C.bowlFull.position.set(0, .24, -5.4); C.bowlEmpty.position.set(0, .24, -5.4);
  C.bowlFull.rotation.set(0, 0, 0); C.bowlEmpty.rotation.set(0, 0, 0); C.bowlFull.scale.setScalar(1);
  C.potProp.visible = false; C.potProp.scale.setScalar(1); C.tub.visible = false; C.chairProps.forEach(c => { c.visible = false; c.rotation.set(0, 0, 0); });
  C.huge.visible = false; C.huge.scale.setScalar(1.6);
  C.hills.forEach((h, i) => { const bit = spilled && i < (act >= 3 ? 3 : 1); h.whole.visible = !bit; h.bitten.visible = bit; h.whole.position.y = h.bitten.position.y = 0; h.whole.scale.y = h.whole.scale.x; });
  C.sky.set(...NIGHT); C.stars.visible = true; C.hemi.intensity = 2.2; C.sun.color.set('#c8d0ff'); C.sun.intensity = 1.2;
  C.lanterns.forEach(l => { l.visible = true; l.scale.setScalar(1); });
}
const dawnLight = (C, k, to = DAWN) => { C.sky.mix(NIGHT, to, k); C.stars.visible = k < .5; C.hemi.intensity = 2.2 + k * .4; C.sun.color.set(k > .4 ? '#ffd8a8' : '#c8d0ff'); C.sun.intensity = 1.2 + k * .8; };
function put(C, name, x, z, ry = 0, mood = 'idle', y = 0) {
  const a = C.actors[name];
  a.root.visible = true; a.root.position.set(x, y, z); a.root.rotation.y = ry; C.moods[name] = mood;
  return a;
}
function act(C, name, u, t, fx) {
  const [what, arg] = name.split(':'), k = ease(clamp(u, 0, 1));
  const home = () => { put(C, 'gran', -1.5, -4.9, .4); put(C, 'nib', 1.2, -4.5, -.4); };
  const sp = (x, y, z, c, o) => fx && C.fx.add(x, y, z, c, o);
  if (what !== 'road' && what !== 'mapAll') home();
  switch (what) {
    case 'setBowl': put(C, 'gran', -.95, -5, .8, u < .6 ? 'sad' : 'talk'); C.bowlFull.visible = true; C.bowlEmpty.visible = false; C.bowlFull.scale.setScalar(clamp(u * 3, .01, 1)); if (Math.random() < .15) sp(0, .6, -5.4, ['#d8ffc8', '#ffffff'], { v: [0, .7, 0], jit: .2, life: 1.6, size: .09 }); break;
    case 'nibRun': {
      C.bowlFull.visible = true; C.bowlEmpty.visible = false;
      const x = lerp(6.5, 1.1, Math.min(1, u * 1.15)), z = lerp(-.5, -4.3, Math.min(1, u * 1.15));
      const a = put(C, 'nib', x, z, -2.1, u < .86 ? 'walk' : 'cheer');
      const trip = clamp((u - .86) / .14, 0, 1); a.root.rotation.set(trip * .9, -2.1, 0, 'YXZ');
      C.potProp.visible = true; C.potProp.position.set(x - .5, 1.75 + Math.abs(Math.sin(t * 11)) * .18 + trip * .5, z - .3); C.potProp.rotation.set(0, 0, trip * .9);
      if (u < .86 && Math.random() < .3) sp(x, .1, z, ['#a89078', '#c8b098'], { jit: .5, g: 3, life: .5, size: .1 });
      break;
    }
    case 'stewOver': {
      const a = put(C, 'nib', 1.15, -4.2, -2.3, 'idle'); a.root.rotation.set(1.35, -2.3, 0, 'YXZ'); a.root.position.y = .3;
      put(C, 'gran', -1.5, -4.9, .9, 'point');
      C.potProp.visible = true; C.potProp.position.set(.5 - k * .3, Math.max(.7, 2.2 - u * 3.2), -4.8 - k * .2); C.potProp.rotation.set(0, 0, clamp(u * 4, 0, 2.3));
      if (u < .55) sp(.3, Math.max(.8, 2.1 - u * 3), -5, ['#8aff5a', '#6ae84a', '#ffd23d', '#ff7a5a'], { n: 5, v: [-.6, -.8, .9], jit: .9, g: 7, life: 1.1, size: .16 });
      if (u > .25) sp((Math.random() - .5) * Math.min(3, u * 4), .2 + Math.random() * .05, -5 + Math.random() * u * 2.6, '#6ae84a', { jit: 0, life: 2.5, size: .22 });
      // the bowl rolls away and ends upside down
      const roll = clamp((u - .18) / .55, 0, 1);
      C.bowlFull.visible = false; C.bowlEmpty.visible = true;
      C.bowlEmpty.position.set(roll * 2.6, .24 + Math.abs(Math.sin(roll * 9)) * .3 * (1 - roll) + (roll >= 1 ? .24 : 0), -5.4 + roll * 2.2);
      C.bowlEmpty.rotation.set(0, 0, roll < 1 ? -roll * 12 : Math.PI);
      C.lanterns.forEach((l, i) => l.scale.setScalar(u > .55 + i * .08 ? Math.max(.12, Math.sin(t * 30 + i) > .2 ? .6 : .15) : 1));
      break;
    }
    case 'nightCamp':
      put(C, 'nib', .8, -3.6, -.2, 'talk'); put(C, 'gran', -1.6, -4.6, .5, 'sad');
      C.bowlFull.visible = false; C.bowlEmpty.visible = true; C.bowlEmpty.position.set(2.6, .48, -3.2); C.bowlEmpty.rotation.z = Math.PI;
      C.potProp.visible = true; C.potProp.position.set(1.8, .05, -3); C.potProp.rotation.set(0, 0, 1.9);
      C.lanterns.forEach((l, i) => l.scale.setScalar(.25 + Math.max(0, Math.sin(t * 7 + i * 2)) * .25));
      for (let i = 0; i < 2; i++) sp(-12 + Math.random() * 4, .5 + Math.random() * 5, -8 + Math.random() * 14, '#b8c8ff', { v: [13, 0, 0], jit: .2, life: 1.4, size: .08 });
      break;
    case 'dawnBite': {
      dawnLight(C, clamp(u * 1.5, 0, 1));
      put(C, 'nib', 1.4, -3, 2.6, 'idle'); put(C, 'gran', -.6, -3.2, 2.6, 'idle');
      C.bowlFull.visible = false; C.bowlEmpty.visible = true; C.bowlEmpty.position.set(2.6, .48, -3.2); C.bowlEmpty.rotation.z = Math.PI;
      const h = C.hills[0], gone = u > .42;
      h.whole.visible = !gone; h.bitten.visible = gone;
      if (u > .34 && u < .42) { const j = Math.sin(t * 60) * .3; h.whole.position.y = j; }
      if (u > .42 && u < .5) for (let i = 0; i < 6; i++) sp(h.x + 3.8, 9, h.z + 3, ['#8a5a3a', '#6aa85a', '#e8c890'], { n: 3, spread: 3.5, v: [0, 3, 2], jit: 4, g: 9, life: 1.6, size: .5 });
      break;
    }
    case 'granSits': dawnLight(C, 1); put(C, 'gran', -1.4, -5, .9, 'sit', u > .2 ? 0 : .3 * (1 - u * 5)); put(C, 'nib', 1.1, -4.4, -.8, 'idle'); break;
    case 'ask': dawnLight(C, 1); put(C, 'gran', -1.4, -5, .9, 'sit'); put(C, 'nib', .2, -4.3, -1.2, 'talk'); break;
    case 'ladle': {
      dawnLight(C, 1); put(C, 'gran', -1, -4.8, 1.3, u < .7 ? 'point' : 'talk'); put(C, 'nib', .5, -4.6, -1.5, u > .65 ? 'cheer' : 'idle');
      C.potProp.visible = true; C.potProp.position.set(.5, u > .65 ? 1.8 : .1, -4.1); C.potProp.rotation.set(0, 0, 0); C.potProp.scale.setScalar(.8);
      const p = clamp((u - .2) / .5, 0, 1); if (u > .2 && u < .75) sp(lerp(-.6, .5, p), 1.3 + Math.sin(p * Math.PI), lerp(-4.7, -4.2, p), ['#8aff5a', '#fff2a8', '#ff9ad0'], { n: 3, jit: .3, life: .7, size: .13 });
      break;
    }
    case 'gloop': {
      const b = Math.abs(Math.sin(t * 5)) * .5;
      put(C, 'gloop', 2.6, -3.4, -.7, 'idle', b * (1 - k)).root.scale.setScalar(1.5 - clamp(u * 2 - 1, 0, 1) * .9);
      put(C, 'gran', -1.2, -4, 1.2, u > .5 ? 'cheer' : 'point'); put(C, 'nib', .4, -3, 1.3, 'point'); put(C, 'brisket', 4.6, -2, -1.6, 'point');
      if (u > .45 && u < .6) sp(2.6, 1.4, -3.4, ['#a0622a', '#ffd23d', '#c08a4c'], { n: 8, v: [0, 3, 0], jit: 3.5, g: 9, life: 1.2, size: .2 });
      break;
    }
    case 'askRound': put(C, 'gran', -1.4, 6.4, 0, 'talk'); put(C, 'nib', 1.3, 6.6, -.2, u > .5 ? 'cheer' : 'idle'); if (Math.random() < .3) sp((Math.random() - .5) * 16, 4.5, 2 + Math.random() * 6, ['#ff5a7a', '#ffd23d', '#6ae8ff', '#8aff6a'], { v: [0, -1, 0], jit: .5, life: 2.4, size: .13 }); break;
    case 'brisketRuns': dawnLight(C, .8); put(C, 'brisket', 1.5 + Math.max(0, u - .35) * 20, -2.6, u > .35 ? Math.PI / 2 : .1, u > .35 ? 'walk' : 'point'); if (u > .35) sp(1.5 + (u - .35) * 20, .1, -2.6, '#c8b098', { n: 2, jit: 1, g: 2, life: .7, size: .18 }); put(C, 'gran', -1.5, -4.9, 1.3); break;
    case 'nibSad': put(C, 'nib', .1, -4.3, .2, 'sad'); put(C, 'gran', -1.7, -4.6, 1.1); break;
    case 'sitTogether': put(C, 'gran', -.7, -5, .5, 'sit', .1); put(C, 'nib', .5, -5, -.5, 'sit', .1); C.bowlEmpty.position.set(1.6, .24, -5.1); if (Math.random() < .12) sp((Math.random() - .5) * 3, 1 + Math.random(), -4.6, '#fff2a8', { v: [0, .4, 0], jit: .1, life: 2, size: .06 }); break;
    case 'emptyBowl': put(C, 'gran', -.9, -5.1, .9, 'sad'); put(C, 'nib', 6, 6, 0); C.actors.nib.root.visible = false; C.bowlFull.visible = false; C.bowlEmpty.visible = true; C.bowlEmpty.position.set(0, .24, -5.2); C.lanterns.forEach(l => l.scale.setScalar(.5)); break;
    case 'granPoints': dawnLight(C, .6, DUSK); put(C, 'gran', -1.2, -4.4, 2.4, 'point'); put(C, 'nib', .6, -3.8, 2.6); break;
    case 'bitesAll': dawnLight(C, .9, DUSK); put(C, 'gran', -1.2, -3.4, 2.7, 'idle'); put(C, 'nib', .9, -3, 2.7); C.hills.forEach((h, i) => { const b = u > .12 + i * .22; h.whole.visible = !b; h.bitten.visible = b; if (u > .12 + i * .22 && u < .19 + i * .22) sp(h.x + 2, 5, h.z + 2, ['#8a5a3a', '#6aa85a'], { n: 10, spread: 2, v: [0, 3, 2], jit: 4, g: 9, life: 1.4, size: .5 }); }); break;
    case 'brisketSoggy': put(C, 'brisket', 1.6, -4.4, -.5, 'sad'); put(C, 'nib', -.2, -4, 1.4); if (Math.random() < .5) sp(1.6 + (Math.random() - .5) * .6, 1.3, -4.3, '#8ac8ff', { v: [0, -1, 0], jit: .1, g: 6, life: .6, size: .08 }); break;
    case 'nibOffers': put(C, 'brisket', 1.6, -4.4, -.9, u > .6 ? 'cheer' : 'idle'); put(C, 'nib', .1, -4.2, 1.3, 'point'); break;
    case 'mordaxComes': case 'mordaxSpeaks': {
      const rise = what === 'mordaxComes' ? k : 1;
      dawnLight(C, .5, DUSK);
      put(C, 'mordax', 0, 6.3, 0, what === 'mordaxSpeaks' ? 'talk' : 'idle', -3.6 * (1 - rise));
      put(C, 'c0', -3.2, 6.1, .5, 'idle', -3 * (1 - rise)); put(C, 'c1', 3.2, 6.1, -.5, 'idle', -3 * (1 - rise));
      put(C, 'gran', -5, 6.8, .9, 'idle'); put(C, 'nib', 5, 7, -.9, 'sad');
      for (let i = 0; i < 2; i++) sp((Math.random() - .5) * 3, .2, 6.3, ['#c890ff', '#4a2478'], { v: [0, 2.2, 0], jit: .4, life: 1.2, size: .14 });
      break;
    }
    case 'clearersTake': ['c0', 'c1', 'c2'].forEach((c, i) => { const x = -3 + i * 3 + k * (10 + i), z = 6.3 + k * i * .5; put(C, c, x, z, Math.PI / 2, 'walk'); const ch = C.chairProps[i]; ch.visible = true; ch.position.set(x + .1, 1.55 + Math.abs(Math.sin(t * 8 + i)) * .14, z + .55); ch.rotation.z = .2; }); put(C, 'mordax', -5, 6.3, .7); dawnLight(C, .5, DUSK); break;
    case 'nibChair': { put(C, 'mordax', -.9, 6.3, .9, u > .6 ? 'sad' : 'idle'); put(C, 'nib', 1.7 - k * .5, 6.4, -1.2, 'point'); const ch = C.chairProps[0]; ch.visible = true; ch.position.set(1 - k * .9, 0, 6.6); ch.rotation.y = -1.2; if (u > .6) sp(ch.position.x, 1, 6.6, ['#fff2a8', '#ff9ad0'], { v: [0, 1, 0], jit: .5, life: 1, size: .1 }); break; }
    case 'hillMoves': { put(C, 'gran', -1, -4, 2.4, 'idle'); put(C, 'nib', .8, -3.4, 2.4, 'point'); const h = C.hills[0]; h.whole.position.y = h.bitten.position.y = Math.sin(t * 34) * .16 * u; C.huge.visible = true; C.huge.position.set(12, -24 + k * 8, -46); if (Math.random() < .4) sp(h.x + (Math.random() - .5) * 14, .5, h.z + 3, '#a89078', { v: [0, 2.5, 0], jit: 1, g: 5, life: 1.1, size: .35 }); break; }
    case 'puddingRises': dawnLight(C, .7, DUSK); put(C, 'gran', -1.6, -2.4, 2.6, 'idle'); put(C, 'nib', 1, -2, 2.6, 'sad'); C.huge.visible = true; C.huge.position.set(12, -18 + k * 24 + Math.sin(t * 2) * .3, -46); C.huge.rotation.z = Math.sin(t * 1.3) * .03; for (let i = 0; i < 3; i++) sp(6 + (Math.random() - .5) * 22, 1, -40, ['#4a3470', '#a89078'], { v: [0, 3, 1], jit: 2, g: 3, life: 1.6, size: .6 }); break;
    case 'hillsBack': dawnLight(C, clamp(.3 + u, 0, 1)); C.hills.forEach((h, i) => { const s = clamp((u - .1 - i * .24) / .16, 0, 1); h.bitten.visible = s <= 0; h.whole.visible = s > 0; h.whole.scale.y = h.whole.scale.x * (s < 1 ? .6 + .4 * s + Math.sin(s * Math.PI) * .25 : 1); if (s > 0 && s < .5) sp(h.x, 6, h.z + 3, ['#8aff6a', '#fff2a8', '#ff9ad0'], { n: 5, spread: 5, v: [0, 2, 0], jit: 2, life: 1.6, size: .45 }); }); put(C, 'gran', -1.2, -3, 2.6); put(C, 'nib', .8, -2.6, 2.6, 'cheer'); break;
    case 'puddingSleeps': dawnLight(C, 1); put(C, 'pudding', .5, 6.2, 0, 'sleep', .5); C.chairProps[0].visible = true; C.chairProps[0].position.set(.5, 0, 6.1); put(C, 'gran', -2.3, 6.4, .7); put(C, 'nib', 2.6, 6.4, -.7); C.potProp.visible = true; C.potProp.position.set(.5, .55, 6.75); C.potProp.scale.setScalar(.7); C.potProp.rotation.set(0, 0, 0); if (Math.random() < .06) sp(1.1, 2.4, 6.3, '#cfe8ff', { v: [.3, .7, 0], jit: .1, life: 1.8, size: .2 }); break;
    case 'washingUp': dawnLight(C, 1); C.tub.visible = true; C.tub.position.set(3.4, 0, 6.7); put(C, 'mordax', 3.4, 5.7, 0, 'talk'); put(C, 'brisket', 1, 6.6, .5, 'idle'); if (Math.random() < .4) sp(3.4 + (Math.random() - .5), 1.2, 6.7, ['#eaffff', '#cfe8ff'], { v: [0, .9, 0], jit: .4, life: 1.6, size: .15 }); break;
    case 'allCheer': dawnLight(C, 1); put(C, 'gran', -2.4, 6.4, 0, 'talk'); put(C, 'nib', -.8, 6.8, 0, 'cheer'); put(C, 'brisket', 3, 6.6, 0, 'cheer'); put(C, 'pudding', .9, 6.3, 0, 'cheer'); { const ch = C.chairProps[0]; ch.visible = true; ch.position.set(lerp(9, 4.4, k), 0, 6.4); } for (let i = 0; i < 2; i++) sp((Math.random() - .5) * 18, 6, Math.random() * 9, ['#ff5a7a', '#ffd23d', '#6ae8ff', '#8aff6a', '#d890ff'], { v: [0, -1.4, 0], jit: .7, life: 2.6, size: .15 }); break;
    case 'setOff': { dawnLight(C, 1); const side = arg === 'sky' || arg === 'river' ? 1 : -1; put(C, 'gran', -1.6, -4.6, side * .9, 'talk'); put(C, 'nib', side * (.8 + k * 5), -4 + k * 5, side * .9, 'walk'); if (Math.random() < .4) sp(side * (.8 + k * 5), .1, -4 + k * 5, ['#c8b098', ROADS[arg].color], { jit: .8, g: 2, life: .8, size: .14 }); break; }
    case 'arrive': case 'speak': case 'seat': {
      dawnLight(C, 1);
      const y = what === 'arrive' ? (arg === 'baron' || arg === 'vell' ? (1 - k) * 6 : 0) : 0;
      const x = what === 'arrive' ? lerp(8, 2.6, k) : what === 'seat' ? lerp(2.6, 4.5, k) : 2.6, z = what === 'seat' ? lerp(6.6, 6.2, k) : 6.6;
      put(C, arg, x, z, what === 'speak' ? -.15 : -1.2, what === 'arrive' ? 'walk' : what === 'speak' ? 'talk' : 'cheer', y);
      put(C, 'gran', -1.4, 6.4, .8, what === 'seat' ? 'cheer' : 'idle'); put(C, 'nib', .1, 7, 1, 'idle');
      if (arg === 'baron' && Math.random() < .8) sp(x + (Math.random() - .5) * 2.4, 5, z + (Math.random() - .5), '#8ac8ff', { v: [0, -6, 0], jit: 0, life: .7, size: .09 });
      if (what === 'seat' && Math.random() < .4) sp(x, 2.6, z, ['#fff2a8', '#ff9ad0'], { v: [0, 1, 0], jit: .8, life: 1, size: .11 });
      break;
    }
  }
}

/* ================= the DOM over the 3D ================= */
const CSS = `
.lgs{position:fixed;inset:0;z-index:7;pointer-events:none;overflow:hidden;color:#fff6e0;font:700 14px var(--ui,"Nunito",ui-rounded,system-ui,sans-serif);
  --st:env(safe-area-inset-top,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--sl:env(safe-area-inset-left,0px);--fd:var(--display,"Lilita One",ui-rounded,system-ui,sans-serif)}
.lgs[hidden],.lgs [hidden]{display:none!important}
.lgs *{box-sizing:border-box;margin:0;padding:0}
.lgs button{font:inherit;color:inherit;cursor:pointer;pointer-events:auto;touch-action:manipulation;border:3px solid #0a0712;border-radius:12px;background:linear-gradient(#6c55a8,#40306c);box-shadow:0 3px 0 #120b24;min-height:40px;padding:5px 12px}
.lgs button:active{transform:translateY(2px);box-shadow:0 1px 0 #120b24}
.lgs-tap{position:absolute;inset:0;pointer-events:auto;touch-action:none}
.lgs-bar{position:absolute;left:0;right:0;background:#07040e}
.lgs-top{top:0}
.lgs-low{bottom:0;display:flex;flex-direction:column;justify-content:flex-start;align-items:center;text-align:center;padding:7px calc(var(--sr) + 92px) calc(var(--sb) + 6px) calc(var(--sl) + 92px);border-top:3px solid var(--c,#6a5896)}
.lgs-low b{font:400 16px/1.2 var(--fd);color:var(--c,#ffd23d)}
.lgs-low p{font-size:clamp(14px,3.6vmin,20px);line-height:1.3;max-width:640px}
.lgs-low p i{font-style:normal;visibility:hidden}
.lgs-skip{position:absolute;right:calc(var(--sr) + 8px);bottom:calc(var(--sb) + 8px);font-size:12px!important}
.lgs-head{position:absolute;top:calc(var(--st) + 6px);left:calc(var(--sl) + 8px);right:calc(var(--sr) + 8px);display:flex;gap:8px;align-items:flex-start;justify-content:space-between}
.lgs-title{text-align:center;text-shadow:0 2px 0 #0a0712,0 0 8px #0a0712}
.lgs-title b{display:block;font:400 19px/1.1 var(--fd);color:#ffd98a}
.lgs-title span{font-size:12px}
.lgs-card{position:absolute;pointer-events:auto;background:rgba(24,14,38,.95);border:3px solid #0a0712;border-radius:16px;box-shadow:0 0 0 2px var(--c,#6a5896) inset,0 6px 18px rgba(0,0,0,.6);padding:9px 11px;display:grid;grid-template-columns:auto 1fr;gap:5px 10px;align-items:start;
  left:calc(var(--sl) + 8px);right:calc(var(--sr) + 8px);bottom:calc(var(--sb) + 8px);max-width:460px;margin:0 auto}
.lgs-card canvas{width:46px;height:46px;image-rendering:pixelated;border-radius:9px;background:#0a0712}
.lgs-card.seen{grid-template-columns:auto 1fr auto}
.lgs-card canvas.lgs-view{width:60px;height:72px;border:2px solid var(--c)}
.lgs-card:not(.seen) .lgs-view{display:none}
.lgs-card h3{font:400 18px/1.1 var(--fd);color:var(--c)}
.lgs-card p{font-size:12px;line-height:1.3;color:#d8ccea}
.lgs-card ul{grid-column:1/-1;list-style:none;font-size:13px;line-height:1.45}
.lgs-card li.done{color:#8aff8a}
.lgs-card .lgs-go{grid-column:1/-1;background:linear-gradient(#fff08a,#ffa412);color:#2a1600;font:400 21px/1 var(--fd);min-height:44px}
.lgs-card .lgs-go[disabled]{filter:grayscale(.8) brightness(.7);cursor:default}
.lgs-book{position:absolute;pointer-events:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94vw,460px);max-height:84vh;overflow:auto;background:#f4e4c0;color:#3a2414;border:4px solid #6a4228;border-radius:14px;padding:12px 16px}
.lgs-book button{color:#fff6e0}
.lgs-book h3{font:400 20px/1.2 var(--fd);margin-bottom:6px}
.lgs-book li{list-style:none;margin:7px 0;font-style:italic;cursor:pointer}
.lgs-vig{position:absolute;inset:0;box-shadow:inset 0 0 18vmin 6vmin rgba(30,14,0,.8)}
@media (orientation:landscape) and (max-height:520px){
  .lgs-card{left:auto;width:min(290px,44vw);margin:0;top:calc(var(--st) + 50px);bottom:auto;max-height:calc(100% - var(--st) - var(--sb) - 56px);overflow:auto;align-content:start}
  .lgs-card ul{font-size:12px}
}
`;
function face(canvas, color, seed) {
  const g = canvas.getContext('2d'), px = (c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  g.clearRect(0, 0, 16, 16);
  const skin = ['#86e055', '#5ad878', '#b0dc48', '#a8d8ff', '#e0c090'][seed % 5];
  px(skin, 3, 5, 10, 9); px(skin, 0, 7, 3, 3); px(skin, 13, 7, 3, 3); px('#fff6c8', 4, 7, 3, 3); px('#fff6c8', 9, 7, 3, 3); px('#1a0f0f', 5, 8, 2, 2); px('#1a0f0f', 9, 8, 2, 2); px('#3a1a1a', 5, 12, 6, 1); px(color, 3, 14, 10, 2);
  if (seed % 3 === 0) { px(color, 4, 1, 8, 3); px(color, 5, 3, 6, 2); } else if (seed % 3 === 1) { px(color, 3, 4, 10, 1); px(color, 5, 2, 6, 2); px(color, 7, 0, 2, 2); } else { px(color, 3, 3, 10, 2); px('#fff3d0', 1, 1, 2, 3); px('#fff3d0', 13, 1, 2, 3); }
}

/* ================= the saga ================= */
export function createSaga({ THREE, kit, parent, storage, tone, say, portals, packs } = {}) {
  if (storage === undefined) try { storage = globalThis.localStorage; } catch {}
  parent ??= typeof document !== 'undefined' ? document.body : null;
  let save = newSave();
  try { save = sound(JSON.parse(storage?.getItem('lg-saga') ?? 'null')); } catch {}
  const persist = () => { try { storage?.setItem('lg-saga', JSON.stringify(save)); } catch {} };
  const S = {}, run = { m: null, q: -1, step: -1 };
  Object.defineProperty(S, 'save', { get: () => save });
  S.reset = () => { const trips = save.trips; save = newSave(); save.trips = trips; persist(); queue.length = 0; if (C) C.sig = ''; if (T) T.sig = ''; };

  /* ---------- DOM ---------- */
  const el = (tag, cls, at, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; at?.appendChild(e); return e; };
  let ui = null;
  function dom() {
    if (ui || !parent || typeof document === 'undefined') return ui;
    const style = el('style', '', document.head, CSS);
    const root = el('div', 'lgs', parent); root.hidden = true;
    const map = el('div', '', root), tap = el('div', 'lgs-tap', map), head = el('div', 'lgs-head', map);
    const back = el('button', '', head, 'Back'), title = el('div', 'lgs-title', head), h = el('b', '', title), sub = el('span', '', title), book = el('button', '', head, 'Journal');
    const card = el('div', 'lgs-card', map), portrait = el('canvas', '', card); portrait.width = portrait.height = 16;
    const who = el('div', '', card), name = el('h3', '', who), line = el('p', '', who), view = el('canvas', 'lgs-view', card), quests = el('ul', '', card), go = el('button', 'lgs-go', card, 'PLAY');
    const journalBox = el('div', 'lgs-book', map); journalBox.hidden = true;
    const cineBox = el('div', '', root), vig = el('div', 'lgs-vig', cineBox), cineTap = el('div', 'lgs-tap', cineBox), top = el('div', 'lgs-bar lgs-top', cineBox), low = el('div', 'lgs-bar lgs-low', cineBox);
    const speaker = el('b', '', low), words = el('p', '', low), skip = el('button', 'lgs-skip', cineBox, 'Skip');
    ui = { style, root, map, tap, back, book, h, sub, card, portrait, name, line, view, quests, go, journalBox, cineBox, vig, cineTap, top, low, speaker, words, skip };
    cineTap.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); S.cine.next(); });
    skip.addEventListener('click', () => S.cine.skip());
    back.addEventListener('click', () => { const f = M.onClose; S.map.hide(); f?.(); });
    book.addEventListener('click', () => toggleBook());
    go.addEventListener('click', () => pickCurrent());
    mapPointers(tap);
    return ui;
  }
  const sync = () => { if (!ui) return; ui.root.hidden = !(cine || M.on); ui.cineBox.hidden = !cine; ui.map.hidden = !M.on || !!cine; };

  /* ---------- stages, built when first needed ---------- */
  let C = null, T = null, lastRenderer = null;
  const camp = () => C ??= buildCamp(THREE, kit);
  const table = () => T ??= buildMap(THREE, kit);
  function frame(camera, renderer, top = 0, low = 0) {
    const size = renderer.getSize(new THREE.Vector2()), h = Math.max(1, Math.round(size.y * (1 - top - low)));
    camera.aspect = size.x / h; camera.updateProjectionMatrix();
    return { x: size.x, y: size.y, h, bottom: Math.round(size.y * low) };
  }
  // draw above the dialogue bar, never under it
  function draw(renderer, scene, camera, box) {
    const was = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(null);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, box.x, box.y); renderer.setClearColor('#07040e', 1); renderer.clear();
    renderer.setViewport(0, box.bottom, box.x, box.h); renderer.setScissor(0, box.bottom, box.x, box.h); renderer.setScissorTest(true);
    renderer.render(scene, camera);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, box.x, box.y); renderer.setClearColor(was, alpha);
  }
  const back = (pos, look, aspect, pow = .72) => { const k = aspect < 1.3 ? Math.pow(1.3 / aspect, pow) : 1; return pos.map((v, i) => look[i] + (v - look[i]) * k); };

  /* ---------- cinematics ---------- */
  let cine = null, mem = null, sepia = null;
  const queue = [];
  function startShot() {
    const shot = cine.def.shots[cine.i];
    cine.t = 0; cine.typed = -1;
    cine.stop?.();
    const v = shot.who === 'Gran' ? [240, 8, 'triangle'] : shot.who === 'Nib' ? [900, 11, 'square'] : shot.who === 'Brisket' ? [620, 13, 'sawtooth'] : shot.who === 'Mordax' ? [90, 5, 'sawtooth'] : shot.who === 'A memory' ? null : [330, 8, 'square'];
    cine.stop = shot.line && v ? babble(tone, v, shot.line) : null;
    sound_(shot.sfx);
    if (shot.set === 'memory' && THREE && kit) { const id = shot.do.split(':')[0]; if (mem?.id !== id) { mem?.dispose(); mem = buildMemory(THREE, kit, id); } }
    if (dom()) {
      const color = shot.who === 'Gran' ? '#ff9ad0' : shot.who === 'Nib' ? '#c4f04a' : shot.who === 'Brisket' ? '#ff7a4a' : shot.who === 'Mordax' ? '#a870ff' : '#ffd98a';
      ui.cineBox.style.setProperty('--c', color); ui.speaker.textContent = shot.who; ui.words.textContent = '';
      ui.vig.hidden = shot.set !== 'memory';
    }
  }
  function sound_(kind) {
    const t = (f0, f1, d, w = 'square', v = .08, at = 0) => tone?.(f0, f1, d, w, v, at);
    if (kind === 'chime') [523, 784, 1046].forEach((f, i) => t(f, f, .5, 'triangle', .07, i * .14));
    else if (kind === 'fanfare') [392, 523, 659, 784].forEach((f, i) => t(f, f, .28, 'square', .07, i * .13));
    else if (kind === 'wind') { t(220, 420, 1.6, 'sine', .05); t(330, 180, 2, 'sine', .04, .6); }
    else if (kind === 'spill') { t(700, 90, .7, 'sawtooth', .1, .2); for (let i = 0; i < 6; i++) t(260 - i * 22, 90, .12, 'triangle', .11, .7 + i * .2); }
    else if (kind === 'bite') { t(80, 30, .9, 'sawtooth', .2, 2.9); t(900, 90, .3, 'square', .12, 2.9); }
    else if (kind === 'sad') [392, 330, 262].forEach((f, i) => t(f, f * .98, .6, 'triangle', .07, i * .4));
    else if (kind === 'boom') { t(120, 30, .6, 'sawtooth', .18); t(70, 30, .7, 'square', .1); }
    else if (kind === 'clang') { t(900, 300, .25, 'square', .09); t(1350, 500, .2, 'square', .05, .06); }
    else if (kind === 'drum') for (let i = 0; i < 4; i++) t(110, 50, .2, 'triangle', .14, i * .3);
    else if (kind === 'music') [330, 392, 494, 440].forEach((f, i) => t(f, f, .9, 'sine', .06, i * .8));
  }
  function endCine(skipped) {
    const done = cine;
    if (!done) return;
    done.stop?.();
    if (!save.seen.includes(done.id)) { save.seen.push(done.id); persist(); }
    cine = null; mem?.dispose(); mem = null; C?.fx.clear();
    if (C) C.sig = '';
    if (sepia) { sepia.style.filter = ''; sepia = null; }
    sync();
    done.onEnd?.();
    if (!cine && queue.length) play(queue.shift());
    else if (!cine && C && CP.on) resetStage(C, save);
  }
  function play(id, onEnd) {
    const def = CINES[id];
    if (!def) return onEnd?.(), false;
    if (cine) { queue.push(id); if (onEnd) { const last = cine.onEnd; cine.onEnd = () => { last?.(); onEnd(); }; } return true; }
    dom();
    // the journal shows the roads not taken before the last supper
    const extra = id === 'last_supper' ? Object.entries(UNTAKEN).filter(([m]) => !unlocked(save).includes(m)).map(([, line]) => S_('table', [-2, 3, 11], [1, 3, 11], [0, 1.2, 4], 5, 'Gran', line, 'askRound')) : [];
    cine = { id, def: { id, shots: [...extra, ...def.shots] }, i: 0, t: 0, onEnd };
    startShot(); sync();
    return true;
  }
  const S_ = (set, a, b, look, dur, who, line, act_) => ({ set, cam: [a, b], look, dur, who, line, do: act_, sfx: '' });
  S.cine = {
    play,
    get active() { return !!cine; },
    get id() { return cine?.id ?? null; },
    get shot() { return cine?.i ?? 0; },
    next() { if (!cine) return; if (++cine.i >= cine.def.shots.length) { cine.i--; endCine(); } else startShot(); },
    skip() { queue.length = 0; endCine(true); },
    update(dt, t = 0) {
      if (!cine) return;
      const shot = cine.def.shots[cine.i], dur = shotSeconds(shot);
      cine.t += dt;
      const u = clamp(cine.t / dur, 0, 1);
      if (ui) {
        const n = Math.min(shot.line.length, Math.floor(cine.t * 34));
        if (n !== cine.typed) { cine.typed = n; const rest = document.createElement('i'); rest.textContent = shot.line.slice(n); ui.words.replaceChildren(shot.line.slice(0, n), rest); }
      }
      if (THREE && kit) {
        if (shot.set === 'camp' || shot.set === 'table') {
          const c = camp();
          dressTable(THREE, kit, c, save, packs, { x: 0, z: 4 });
          resetStage(c, save);
          if (shot.do) act(c, shot.do, u, cine.t, true);
          for (const [name, a] of Object.entries(c.actors)) if (a.root.visible) a.pose(cine.t + hash(name) % 7, c.moods[name], { talk: name === shot.who.toLowerCase() && cine.t < shot.line.length / 20 });
          c.fx.step(dt);
          c.huge.updateMatrixWorld();
        } else if (shot.set === 'map') {
          const m = table(), states = dressMap(THREE, kit, m, save);
          mapAmbient(m, dt, t, states, shot.do.startsWith('road:') ? shot.do.slice(5) : null);
        } else mem?.update(cine.t + (cine.i % 3) * 30, cine.i % 3, dt);
      }
      if (cine.t >= dur) this.next();
    },
    render(renderer) {
      if (!cine || !THREE) return;
      const shot = cine.def.shots[cine.i], u = ease(clamp(cine.t / shotSeconds(shot), 0, 1));
      const h = parent?.clientHeight || 400, portrait = (parent?.clientHeight ?? 0) > (parent?.clientWidth ?? 1);
      const low = clamp((portrait ? 150 : 82) / h, .14, .3), top = portrait ? .09 : .06;
      if (ui) { ui.top.style.height = top * 100 + '%'; ui.low.style.height = low * 100 + '%'; }
      const set = shot.set === 'map' ? table() : shot.set === 'memory' ? mem : camp();
      if (!set) return;
      const box = frame(set.camera, renderer, top, low);
      const look = shot.look, from = shot.cam[0], to = shot.cam[1];
      const p = back(from.map((v, i) => lerp(v, to[i], u)), look, box.x / box.h, shot.set === 'memory' ? 1.12 : .72);
      if (C) C.table.visible = !(shot.set === 'camp' && (box.x / box.h < 1.1 || /hillMoves|puddingRises|bitesAll|dawnBite/.test(shot.do)));     // nothing across the far view
      p[1] = Math.max(1.6, p[1]);                        // stepping back must never go underground
      set.camera.position.set(...p); set.camera.lookAt(...look);
      const want = shot.set === 'memory' ? renderer.domElement : null;
      if (sepia && sepia !== want) sepia.style.filter = '';
      if (want?.style) want.style.filter = 'sepia(.82) contrast(1.06)';
      sepia = want;
      draw(renderer, set.scene, set.camera, box);
    }
  };

  /* ---------- the tablecloth ---------- */
  const M = { on: false, isHost: true, onPick: null, onClose: null, cursor: 0, tx: 0, tz: 2, zoom: 1, intro: 0, book: false, portrait: false, cardFor: '' };
  function select(id, pan = true) {
    const i = MAP_IDS.indexOf(id);
    if (i < 0) return;
    M.cursor = i; M.cardFor = '';
    if (pan) { M.tx = PATCHES[id][0]; M.tz = PATCHES[id][1]; }
    tone?.(520, 700, .08, 'triangle', .07);
  }
  function pickCurrent() {
    const id = MAP_IDS[M.cursor], p = progress(save);
    if (!M.isHost || !p.open.includes(id)) return;
    const picked = () => { const f = M.onPick; S.map.hide(); if (CP.on) S.camp.choose(id); f?.(id); };
    if (!S.roadFilm(id, picked)) picked();
  }
  function toggleBook() {
    M.book = !M.book;
    if (!ui) return;
    ui.journalBox.hidden = !M.book;
    if (!M.book) return;
    ui.journalBox.replaceChildren();
    el('h3', '', ui.journalBox, 'The Journal');
    for (const line of recap(save, packs)) el('p', '', ui.journalBox, line);
    const list = journal(save);
    for (const m of list) { const li = el('li', '', ui.journalBox, `"${m.line}"`); li.addEventListener('click', () => { toggleBook(); play(m.id); }); }
    for (let i = list.length; i < MEMORIES.length; i++) el('li', '', ui.journalBox, '. . . . .');
    el('button', '', ui.journalBox, 'Close').addEventListener('click', toggleBook);
  }
  function refreshCard() {
    if (!ui) return;
    const p = progress(save), id = MAP_IDS[M.cursor], info = PEOPLE[id], pack = packs?.[id];
    const key = id + save.q[M.cursor] + p.open.includes(id) + M.isHost + p.act + p.need.have;
    if (key === M.cardFor) return;
    M.cardFor = key;
    const open = p.open.includes(id), road = Object.values(ROADS).find(r => r.maps.includes(id));
    ui.h.textContent = "Gran's Tablecloth";
    ui.sub.textContent = `${p.act ? 'Act ' + ['', 'I', 'II', 'III', 'IV', 'V'][p.act] + ': ' : ''}${ACTS[p.act].name} · ${p.need.have} of ${p.need.of} · ${p.chairs} chairs`;
    const color = pack?.npc?.color ?? info.color;
    ui.card.style.setProperty('--c', color);
    face(ui.portrait, color, hash(id));
    ui.name.textContent = open || save.q[M.cursor] ? info.name : road ? road.name : 'Not yet';
    ui.line.textContent = open || save.q[M.cursor] ? `${pack?.npc?.name ?? info.npc}: ${info.line}` : 'Faint chalk. Help more neighbours to stitch this one in.';
    const spec = pack?.portal ?? { colors: [info.color, '#ffd23d', '#3a2a6a'] };
    ui.card.classList.toggle('seen', !!(open && lastRenderer && portals?.snapshot?.(id, spec, ui.view)));
    ui.quests.replaceChildren();
    if (open) { const done = !!save.q[M.cursor]; const li = el('li', done ? 'done' : '', ui.quests, `${done ? '●' : '○'} ${TITLES[id] ?? info.name}`); li.setAttribute('aria-label', done ? 'done' : 'not done'); }
    ui.go.hidden = !open;
    ui.go.disabled = !M.isHost;
    ui.go.textContent = !M.isHost ? 'The host picks' : save.q[M.cursor] ? 'VISIT AGAIN' : 'PLAY';
  }
  function mapAmbient(m, dt, t, states, road) {
    m.candles.forEach((c, i) => { const f = 1 + Math.sin(t * 11 + i * 3) * .12 + Math.sin(t * 27 + i) * .07; c.flame.scale.set(1, f, 1); c.glow.intensity = 14 * f; });
    // steaming threads from camp to every open door
    for (const [x, z] of m.threads) {
      if (Math.random() > dt * 7) continue;
      const u = (t * .22 + hash(x + ':' + z) % 100 / 100) % 1;
      m.fx.add(x * u, .25 + Math.sin(u * Math.PI) * .7, 2 + (z - 2) * u, ['#ffffff', '#ffe9a8'], { v: [0, .5, 0], jit: .15, life: 1.3, size: .17 });
    }
    for (const [x, y, z] of m.flames) if (Math.random() < dt * 1.2) m.fx.add(x, y + .2, z, '#ffd27a', { v: [0, .8, 0], jit: .2, life: .8, size: .09 });
    if (Math.random() < dt * 6) m.fx.add(1.2 + Math.random() * .4, 1.2, 3.1 + Math.random() * .4, ['#d8ffc8', '#ffffff'], { v: [0, 1.1, 0], jit: .2, life: 1.8, size: .2 });
    if (road) for (const id of ROADS[road].maps) if (Math.random() < dt * 8) m.fx.add(PATCHES[id][0], .4, PATCHES[id][1], [ROADS[road].color, '#ffffff'], { v: [0, 2.2, 0], jit: .9, life: 1, size: .2 });
    const act_ = progress(save).act;
    m.lurk.visible = act_ >= 3; m.lurk.position.y = -5 + Math.sin(t * .8) * .25; m.lurk.scale.set(1, Math.sin(t * .37) > .97 ? .05 : 1, 1);
    m.fx.step(dt);
  }
  function mapPointers(tap) {
    const touches = new Map();
    let moved = 0, pinch = 0;
    const nearest = e => {
      const r = tap.getBoundingClientRect(), v = new THREE.Vector3();
      let best = null, bd = 48;
      for (const id of MAP_IDS) {
        v.set(PATCHES[id][0], .6, PATCHES[id][1]).project(T.camera);
        const d = Math.hypot((v.x + 1) / 2 * r.width + r.left - e.clientX, (1 - v.y) / 2 * r.height + r.top - e.clientY);
        if (d < bd) { bd = d; best = id; }
      }
      return best;
    };
    tap.addEventListener('pointerdown', e => { e.preventDefault(); tap.setPointerCapture?.(e.pointerId); touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; pinch = 0; });
    tap.addEventListener('pointermove', e => {
      const p = touches.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (touches.size > 1) { const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) M.zoom = clamp(M.zoom * pinch / d, .55, 2.6); pinch = d; return; }
      const k = 36 * M.zoom / Math.max(320, tap.clientHeight);
      M.tx = clamp(M.tx - dx * k, -28, 28); M.tz = clamp(M.tz - dy * k * 1.3, -20, 20);
    });
    const up = e => { const had = touches.delete(e.pointerId); if (had && moved < 12 && !touches.size && e.type === 'pointerup' && T) { const id = nearest(e); if (id && M.isHost) select(id, false); } };
    tap.addEventListener('pointerup', up); tap.addEventListener('pointercancel', up);
    tap.addEventListener('wheel', e => { e.preventDefault(); M.zoom = clamp(M.zoom * (e.deltaY > 0 ? 1.1 : .9), .55, 2.6); }, { passive: false });
  }
  const onKey = e => {
    if (cine) { if (e.key === 'Escape') S.cine.skip(); else if (e.key === 'Enter' || e.key === ' ') S.cine.next(); return; }
    if (!M.on || !M.isHost) return;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (dir) {
      const [x, z] = PATCHES[MAP_IDS[M.cursor]];
      let best = null, score = Infinity;
      for (const id of MAP_IDS) { const dx = PATCHES[id][0] - x, dz = PATCHES[id][1] - z, along = dx * dir[0] + dz * dir[1], off = Math.abs(dx * dir[1] - dz * dir[0]); if (along > .5 && along + off * 2 < score) { score = along + off * 2; best = id; } }
      if (best) select(best);
    } else if (e.key === 'Enter') pickCurrent(); else if (e.key === 'Escape') { const f = M.onClose; S.map.hide(); f?.(); }
  };
  if (typeof addEventListener === 'function') addEventListener('keydown', onKey);
  S.map = {
    show({ isHost = true, onPick, onClose } = {}) {
      M.on = true; M.isHost = isHost; M.onPick = onPick; M.onClose = onClose; M.intro = 0; M.zoom = 1; M.book = false; M.cardFor = '';
      dom(); if (ui) ui.journalBox.hidden = true;
      // open on the next place that needs a visit
      const p = progress(save), fresh = p.open.filter(id => !save.q[MAP_IDS.indexOf(id)]);
      const road = fresh.find(id => Object.values(ROADS).some(r => r.maps.includes(id)));
      select((p.act === 2 && road) || (p.act === 3 && fresh.find(id => ACT3.includes(id))) || (p.act === 4 && fresh.find(id => ACT4.includes(id))) || fresh[0] || save.last || 'birthday');
      sync();
    },
    hide() { M.on = false; sync(); },
    get visible() { return M.on; },
    get cursor() { return MAP_IDS[M.cursor]; },
    select, pick: pickCurrent,
    update(dt, t = 0) {
      if (!M.on || !THREE) return;
      const m = table(), states = dressMap(THREE, kit, m, save);
      M.intro = Math.min(1, M.intro + dt / 1.6);
      const [x, z] = PATCHES[MAP_IDS[M.cursor]];
      m.ring.position.set(x, .2 + Math.sin(t * 4) * .06, z); m.ring.rotation.y = t * 1.2;
      mapAmbient(m, dt, t, states, null);
      refreshCard();
    },
    render(renderer) {
      if (!M.on || !THREE) return;
      if (lastRenderer !== renderer) { lastRenderer = renderer; M.cardFor = ''; }
      const m = table(), box = frame(m.camera, renderer), a = box.x / box.h, k = ease(M.intro);
      const portrait = a < .9, dist = (portrait ? 33 : 26) * M.zoom;
      // the chosen patch sits clear of the card
      const tx = M.tx + (portrait ? 0 : dist * .17 * Math.min(1, a / 1.7)), tz = M.tz + (portrait ? dist * .22 : dist * .02);
      m.camera.position.set(lerp(0, tx, k), lerp(46, dist * .86, k), lerp(44, tz + dist * .6, k));
      m.camera.lookAt(lerp(0, tx, k), 0, lerp(0, tz, k));
      draw(renderer, m.scene, m.camera, box);
    }
  };

  /* ---------- the camp ---------- */
  const GATES = [[-12.5, -2.5, .6], [-7.6, -10.5, .22], [8.4, -10.5, -.22], [13, -2.5, -.6]];
  const CP = { on: false, me: null, gates: [], sig: '', first: null, onEnter: null, t: 0, offer: null, shut: false };
  const campLife = createCampFolk();
  function layGates() {
    if (!portals) return;
    const p = progress(save), stops = p.act >= 2 ? nextStops(save) : [];
    // the road's gates are told apart from the rest: in Act II they are the only ones, later they head the row mid-walk
    let ids = p.open.filter(id => !save.q[MAP_IDS.indexOf(id)] && !ROAD_OF[id]);
    if (p.act >= 3) ids.sort((a, b) => MAP_IDS.indexOf(b) - MAP_IDS.indexOf(a));
    if (p.act === 2 && stops.length) ids = stops;
    else if (save.road) ids = [...stops, ...ids];
    else if (!ids.length) ids = [...stops, ...p.open.filter(id => !stops.includes(id))];
    if (CP.first && p.open.includes(CP.first)) ids = [CP.first, ...ids.filter(id => id !== CP.first)];
    ids = ids.slice(0, 4);
    if (p.gate) ids = ['boss_' + p.gate];
    if (CP.offer) ids = CP.offer.slice(0, 4);
    if (ids.join() === CP.sig) return;
    CP.sig = ids.join();
    for (const g of CP.gates) g.gate.dispose();
    const c = camp();
    CP.gates = ids.map((id, i) => {
      // a lone boss gate stands in the middle of the path
      const boss = id.startsWith('boss_') && BOSS_GATES[id.slice(5)];
      const [x, z, yaw] = boss ? [7.6, -3.4, -.45] : GATES[i];
      const road = ROADS[ROAD_OF[id]];
      const spec = boss ? { name: boss.name, line: boss.line.slice(0, 60), colors: ['#ff3b4f', '#ffd23d', '#2a0a14'] }
        : packs?.[id]?.portal ?? { name: PEOPLE[id].name, line: (TITLES[id] ?? PEOPLE[id].line).slice(0, 60), colors: [road?.color ?? PEOPLE[id].color, '#ffd23d', '#3a2a6a'] };
      const gate = portals.build(id, spec, { x, y: 0, z, yaw });
      c.scene.add(gate.group); gate.open(1);
      return { id, gate };
    });
  }
  S.camp = {
    show({ onEnter, intro = true } = {}) {
      CP.on = true; CP.onEnter = onEnter; CP.me = null; CP.sig = '';
      const c = camp(); c.sig = ''; resetStage(c, save);
      if (intro && !save.seen.includes('spill') && !save.q.some(v => v)) play('spill');
      sync();
    },
    hide() { CP.on = false; portals?.end?.(); for (const g of CP.gates) g.gate.dispose(); CP.gates = []; CP.sig = ''; },
    // a guest shows the host's gates, not its own save's
    offer(ids) { CP.offer = ids && ids.length ? [...ids] : null; },
    ids: () => CP.gates.map(g => g.id),
    get visible() { return CP.on; },
    get scene() { return camp().scene; },
    get camera() { return camp().camera; },
    gates: () => CP.gates,
    choose(id) { CP.first = id; CP.sig = ''; },
    // the guest nearest you says thank you
    hello(me = CP.me) {
      const c = camp(), at = me ?? { x: 0, z: 4 };
      const g = c.live.reduce((b, g) => !b || Math.hypot(g.x - at.x, g.z - at.z) < Math.hypot(b.x - at.x, b.z - at.z) ? g : b, null);
      if (!g) return null;
      g.hello = 2;
      campLife.speak('nib', 1);
      const npc = packs?.[g.id]?.npc, name = npc?.name ?? PEOPLE[g.id].npc, line = npc?.thanks ?? 'Thank you for knocking. I have brought a chair.';
      say?.(name, line, npc?.color ?? PEOPLE[g.id].color);
      babble(tone, npc?.vo ?? PEOPLE[g.id].vo, line);
      return { name, line };
    },
    // while the lesson runs Gran waits for you; whoever is speaking moves their mouth and hands
    hold(v) { campLife.hold(v); },
    speak(name, seconds) { campLife.speak(name, seconds); },
    update(dt, t = 0, me = null, team = null) {
      if (!CP.on || !THREE || cine) return;
      CP.me = me; CP.t += dt;
      const c = camp();
      c.table.visible = true;
      dressTable(THREE, kit, c, save, packs, me ?? { x: 0, z: 4 });
      resetStage(c, save);
      const act_ = progress(save).act;
      if (act_ >= 2) dawnLight(c, .18, DUSK);
      const after = save.seen.includes('epilogue'), now = Date.now() / 1000;
      const crew = (team?.length ? team : me ? [me] : []).map(q => ({ x: q.x, z: q.z, peer: q.peer ?? '' }));
      if (after) { c.tub.visible = true; c.tub.position.set(-9, 0, 2); }
      for (const f of campLife.update(dt, now, crew, { brisket: !!save.brisket, washing: after, asleep: after })) {
        const a = put(c, f.name, f.x, f.z, f.yaw, f.mood, f.name === 'pudding' ? .1 : 0);
        a.pose(now % 3600 + hash(f.name) % 7, f.mood, { look: f.look, gait: f.gait, talk: f.talk, dt: Math.min(dt, .1) });
        if (f.mood === 'stir' && Math.random() < dt * 6) c.fx.add(-8.2, 1.75, -3, '#8aff5a', { spread: .4, v: [0, 1.6, 0], jit: .5, g: 5, life: .5, size: .12 });
        if (f.mood === 'scrub' && Math.random() < dt * 8) c.fx.add(-9, .9, 1.8, ['#ffffff', '#bfe8ff'], { spread: .5, v: [0, .7, 0], jit: .4, life: 1.1, size: .13 });
        if (f.mood === 'sleep' && Math.random() < dt * .9) c.fx.add(f.x + .3, 1.6, f.z, '#cfd6ff', { v: [.35, .5, 0], jit: .05, life: 2, size: .16 });
      }
      for (const g of c.live) {
        // the guests nearest you turn in their chairs to see you
        const who = crew.reduce((b, q) => !b || Math.hypot(q.x - g.x, q.z - g.z) < Math.hypot(b.x - g.x, b.z - g.z) ? q : b, null);
        const off = who && Math.hypot(who.x - g.x, who.z - g.z) < 6 ? Math.atan2(Math.sin(Math.atan2(who.x - g.x, who.z - g.z) - g.yaw), Math.cos(Math.atan2(who.x - g.x, who.z - g.z) - g.yaw)) : 0;
        g.face = (g.face ?? 0) + (clamp(off, -1.25, 1.25) - (g.face ?? 0)) * (1 - Math.exp(-4 * dt));
        g.hello = Math.max(0, g.hello - dt);
        const lively = g.hello > 0;
        g.g.position.y = .12 + (lively ? Math.abs(Math.sin(t * 9)) * .3 : Math.sin(t * 2.2 + g.k) * .025);
        g.g.rotation.y = g.yaw + g.face + Math.sin(t * (lively ? 12 : .8) + g.k * 2) * (lively ? .22 : .1);
        g.g.rotation.z = Math.sin(t * 1.4 + g.k) * .03;
      }
      c.band?.forEach(b => { b.position.y = Math.abs(Math.sin(t * 5)) * .16; });
      // the pot steams and the fires breathe
      if (Math.random() < dt * 9) c.fx.add(-8.6, 1.8, -3.4, ['#d8ffc8', '#ffffff', '#8aff5a'], { spread: .5, v: [0, .9, 0], jit: .2, life: 1.8, size: .2 });
      if (Math.random() < dt * 4) c.fx.add(2, 7, -9.2, ['#8a86a8', '#b8b4d0'], { v: [.3, .8, 0], jit: .15, life: 2.6, size: .42 });
      if (Math.random() < dt * 5) c.fx.add((Math.random() - .5) * 26, .5 + Math.random() * 4, (Math.random() - .5) * 20, ['#fff2a8', '#c8ff8a'], { jit: .35, life: 2.4, size: .06 });
      if (PEOPLE && act_ >= 1 && save.q.some(v => v) && Math.random() < dt * .8) c.fx.add((Math.random() - .5) * 14, 1.5, 3.8, '#ffd23d', { v: [0, .7, 0], jit: .2, life: 1.2, size: .09 });
      c.fx.step(dt);
      layGates();
      for (const g of CP.gates) g.gate.update(dt, CP.t, c.camera, me);      // crawl.js asks the party aboard
    },
    render(renderer) {
      if (!CP.on || !THREE || cine) return;
      const c = camp(), box = frame(c.camera, renderer), aspect = box.x / box.h, me = CP.me;
      let look, pos;
      if (me) { look = [me.x, (me.y ?? 0) + 2.3, me.z - 3.4]; pos = [me.x, (me.y ?? 0) + 9.2, me.z + 12.4]; }      // far enough back to read the signs over the doors
      else {
        const sway = Math.sin(CP.t * .12) * 2.4, k = aspect < 1 ? 1.42 : 1;
        // a tall screen is too narrow for all four gates at once, so it drifts along them
        const pan = aspect < 1 ? Math.sin(CP.t * .22) * 8 : 0;
        look = [pan, 1.6, -1]; pos = [pan * .6 + sway * k, 10 * k, 18 * k];
      }
      [pos, look] = portals?.shot?.(pos, look) ?? [pos, look];      // a departure takes the camera
      c.camera.position.set(...pos); c.camera.lookAt(...look);
      draw(renderer, c.scene, c.camera, box);
    }
  };

  /* ---------- progress and co-op ---------- */
  // a road's opening film, the first time its first stop is chosen
  S.roadFilm = (id, then) => {
    const r = ROAD_OF[id];
    if (!r || save.road || save.seen.includes(`road_${r}_in`) || legsOf(r, save.trips?.[r] | 0)[0] !== id) return false;
    return play(`road_${r}_in`, then), true;
  };
  S.progressStep = (mapId, q, step) => { run.m = mapId; run.q = q; run.step = step; save.cur = { m: mapId, q, step }; persist(); };
  S.finish = (mapId, qIndex = 0) => {
    const res = complete(save, mapId, qIndex);
    save = res.save; persist();
    run.m = null; run.q = run.step = -1;
    const order = id => id === 'confession' ? 0 : id === 'm7' ? 1 : null;
    const ids = res.events.filter(e => e.k === 'cine' || e.k === 'memory').map(e => e.id);
    if (ids.includes('m7') && ids.includes('confession')) { ids.splice(ids.indexOf('confession'), 1); ids.splice(ids.indexOf('m7'), 0, 'confession'); }
    for (const id of ids) if (!save.seen.includes(id)) play(id);
    return res.events;
  };
  let seen = null, followed = null, owed = [];   // owed: a guest's films still to come, in case the host leaves
  // the host left while its films were running: play the ones this device has not seen
  S.takeOver = () => { for (const id of owed) if (!save.seen.includes(id) && cine?.id !== id && !queue.includes(id)) play(id); owed = []; followed = null; };
  S.state = () => pack(save, { ...run, cine: cine?.id ?? null, shot: cine?.i ?? 0, cursor: M.on ? M.cursor : -1 });
  S.apply = obj => {
    if (!obj) return null;
    const r = unpack(obj);
    // keep only what was finished while we watched: never the host's whole history
    if (seen) {
      const took = res => { save = res.save; owed.push(...res.events.filter(e => e.k === 'cine' || e.k === 'memory').map(e => e.id)); };
      for (let i = 0; i < 59; i++) for (let k = 0; k < 2; k++) if (r.q[i] >> k & 1 && !(seen.q[i] >> k & 1)) took(complete(save, MAP_IDS[i], k));
      for (let i = 0; i < 20; i++) if (r.boss >> i & 1 && !(seen.boss >> i & 1)) took(complete(save, BOSS_IDS[i]));
      const was = JSON.stringify(seen.road), now = JSON.stringify(r.road);
      if (was !== now && (!save.road || save.road.r === (r.road ?? seen.road).r)) {
        if (!r.road && seen.road?.at >= 3) save.trips[seen.road.r] = Math.max(save.trips[seen.road.r] | 0, seen.road.t + 1);
        save.road = r.road && { ...r.road };
      }
      persist();
    } else if (r.road && !save.road) save.road = { ...r.road };
    seen = { q: r.q, boss: r.boss, road: r.road };
    if (r.run.cine) {
      if (followed !== r.run.cine) { followed = r.run.cine; if (cine?.id !== followed) { queue.length = 0; if (cine) endCine(); play(followed); } }
      if (cine?.id === r.run.cine) while (cine && cine.i < r.run.shot && cine.i < cine.def.shots.length - 1) S.cine.next();
    } else if (followed) { if (cine?.id === followed) S.cine.skip(); followed = null; owed = []; }
    if (r.run.cursor >= 0 && r.run.cursor < 59) { if (!M.on && !cine) S.map.show({ isHost: false }); if (M.on && M.cursor !== r.run.cursor) select(MAP_IDS[r.run.cursor]); }
    else if (M.on && !M.isHost) S.map.hide();
    return r.run;
  };
  S.update = (dt, t = 0) => { if (cine) S.cine.update(dt, t); else if (M.on) S.map.update(dt, t); else if (CP.on) S.camp.update(dt, t, CP.me); };
  S.render = renderer => { if (cine) S.cine.render(renderer); else if (M.on) S.map.render(renderer); else if (CP.on) S.camp.render(renderer); };
  S.dispose = () => {
    queue.length = 0; if (cine) { cine.stop?.(); cine = null; }
    S.camp.hide(); mem?.dispose(); if (sepia) sepia.style.filter = '';
    for (const set of [C, T]) if (set) { set.fx.dispose(); set.scene.traverse(o => o.geometry?.dispose()); }
    T?.tex?.dispose(); T?.clothMat.dispose();
    C = T = null;
    ui?.root.remove(); ui?.style.remove(); ui = null;
    if (typeof removeEventListener === 'function') removeEventListener('keydown', onKey);
  };
  return S;
}
