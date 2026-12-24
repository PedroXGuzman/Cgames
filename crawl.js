// The adventure: camp, arrive, a calm walk, monster rooms, one set piece, the payoff, and camp again; the act bosses;
// co-op. saga.js keeps the story, story_scenes.js plays the floor scenes, eventhost.js runs the set pieces,
// fightrooms.js the gated rooms. This file decides what happens next (the host) and builds it (every device).
import { SCENES } from './scenes.js';
import { createFinale } from './finale2.js';
import { createCrittersC } from './critters_c.js';
import { createCrittersD } from './critters_d.js';
import { createCrittersE } from './critters_e.js';
import { createCrittersF } from './critters_f.js';
import { createBaseA } from './base_a.js';
import { createBaseB } from './base_b.js';
import { createBaseC } from './base_c.js';
import { createExitsA } from './exits_a.js';
import { createExitsB } from './exits_b.js';
import { createFightRooms, createFightTypes, PLAN as ROOM_PLAN } from './fightrooms.js';
import { map3d, plan3d, gateOpen, spotNear } from './places3d.js';
import { createEventHost, SET_PIECES } from './eventhost.js';
import { createEventsA } from './events_a.js';
import { createEventsB } from './events_b.js';
import { createEventsC } from './events_c.js';
import { createEventsD } from './events_d.js';
import { createSetpiecesA } from './setpieces_a.js';
import { createSetpiecesB } from './setpieces_b.js';
import { createSaga, setShipped, progress, allies, BOSS_GATES, MAP_IDS, PEOPLE } from './saga.js';
import { createStoryScenes } from './story_scenes.js';
import { createTale, chooseTale, TALES } from './tales.js';
import { createPortals } from './portals.js';
import { SAGA } from './loot.js';
import { ROAD_OF, ROAD_TITAN, MAP_BOSS, ROOMS as ROAD_ROOMS, LIKE, stopOf } from './roads.js';
import { STATUSES } from './statuses.js';

// the road maps' own boss fights; a missing file only means those maps end at their way out
const fightMods = await Promise.all(['a', 'b'].map(k => import(`./bosses_${k}.js`).catch(e => { console.warn('bosses', k, e); return null; })));
// the small bosses (and the rebuilt Wyrm and Titan); a missing file only means those places end as they did
const smallMods = await Promise.all(['c', 'd'].map(k => import(`./bosses_${k}.js`).catch(e => { console.warn('bosses', k, e); return null; })));
// the colossal fights; a missing file only means the plain boss stands at that gate
const TITAN_IDS = ['gloop', 'headwaiter', 'mordax', 'tallyho', 'baron', 'undertow', 'vell'];
const titanMods = await Promise.all(TITAN_IDS.map(id => import(`./titan_${id}.js`).catch(e => { console.warn('titan', id, e); return null; })));
import { createAbilities, TUNE } from './abilities.js';
import { ABILITIES_A, BOSS_KITS } from './abilities_a.js';
import { ABILITIES_B } from './abilities_b.js';
import { ABILITIES_C } from './abilities_c.js';
import { ABILITIES_D } from './abilities_d.js';

export function createCrawl(api) {
  const { THREE, scene, me, blocks, emit, ring, boom, floatText, toast, flash, tone, hurt, shake, hitStop, $ } = api;
  const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), outBack = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
  const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  let N = 41;                               // open realms use a bigger grid (61)
  const fx = api.fx, world = api.world, kit = api.kit, gear = api.gear;
  const seeded = seed => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const shuffled = (list, R) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- biomes ---------- */
  const BIOMES = [                               // stone for the boss arenas
    { key: 'crypt', name: 'Forgotten Crypt', gen: 'rooms', dress: 0, theme: { sky: '#0b0810', brick: [138, 126, 148], floor: [120, 108, 118], flame: ['#ff8a1e', '#fff0a0'], light: [1, .66, .3], base: [.36, .33, .48], air: ['#ff8a1e', '#ffd24a'] } },
    { key: 'magma', name: 'Magma Caverns', gen: 'cave', dress: 1, lava: true, theme: { sky: '#1c0703', brick: [112, 70, 62], floor: [96, 74, 70], flame: ['#ff3d0a', '#ffd23d'], light: [1, .5, .18], base: [.5, .3, .28], air: ['#ff5a1f', '#ffb02e'] } },
    { key: 'shroom', name: 'Glowshroom Hollow', gen: 'cave', dress: 'shroom', theme: { sky: '#0c0620', brick: [74, 58, 112], floor: [66, 78, 110], flame: ['#3dffd0', '#d0fff0'], light: [.3, .9, .8], base: [.42, .36, .66], air: ['#3dffd0', '#ff6adf'] } }
  ];
  const REALMS = world.REALMS;                     // the 35 strange places (scenes.js), one quest floor each
  const TEMPLE = { name: 'The Hollow Temple', gen: 'temple', temple: true, dress: 0, theme: { wallH: 6.5, sky: '#05040c', brick: [96, 92, 108], floor: [88, 82, 98], flame: ['#3a8aff', '#bfe0ff'], light: [.55, .45, 1], base: [.42, .38, .56], air: ['#6a5cff', '#2a1c66'] } };

  /* ---------- procedural floor layouts ---------- */
  function generate(kind, biome, R) {
    if (kind === 'realm') return world.plan(biome, R, N);
    const pick = a => a[R() * a.length | 0];
    const g = Array.from({ length: N }, () => Array(N).fill(1));   // 1 wall, 0 floor
    const carve = (i0, j0, i1, j1) => { for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (i > 0 && j > 0 && i < N - 1 && j < N - 1) g[i][j] = 0; };
    if (kind === 'temple') {
      carve(10, 7, 30, 39);
    } else if (kind === 'arena') {
      carve(8, 8, 32, 32);
      for (const [a, b] of [[12, 12], [28, 12], [12, 28], [28, 28]]) g[a][b] = g[a + 1][b] = g[a][b + 1] = g[a + 1][b + 1] = 1;
    } else if (kind === 'rooms') {
      const rooms = [];
      for (let k = 0; k < 60 && rooms.length < 10; k++) {
        const w = 5 + (R() * 5 | 0), h = 5 + (R() * 5 | 0), i = 1 + (R() * (N - w - 2) | 0), j = 1 + (R() * (N - h - 2) | 0);
        if (rooms.some(r => i < r.i + r.w + 1 && r.i < i + w + 1 && j < r.j + r.h + 1 && r.j < j + h + 1)) continue;
        rooms.push({ i, j, w, h, ci: i + (w >> 1), cj: j + (h >> 1) }); carve(i, j, i + w - 1, j + h - 1);
      }
      const join = (a, b) => { carve(Math.min(a.ci, b.ci), a.cj, Math.max(a.ci, b.ci), a.cj + 1); carve(b.ci, Math.min(a.cj, b.cj), b.ci + 1, Math.max(a.cj, b.cj)); };
      for (let k = 1; k < rooms.length; k++) join(rooms[k - 1], rooms[k]);
      for (let k = 0; k < 3; k++) join(pick(rooms), pick(rooms));
    } else if (kind === 'cave') {
      let c = g.map((col, i) => col.map((_, j) => (i < 2 || j < 2 || i > N - 3 || j > N - 3 || R() < 0.43) ? 1 : 0));
      for (let step = 0; step < 4; step++) c = c.map((col, i) => col.map((v, j) => {
        let n = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += c[i + a]?.[j + b] ?? 1;
        return n >= 5 ? 1 : 0;
      }));
      c.forEach((col, i) => col.forEach((v, j) => g[i][j] = v));
    }
    // keep only the largest connected area so everything can be reached
    const seen = new Set(); let best = [];
    for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
      if (g[i][j] || seen.has(i * N + j)) continue;
      const area = [[i, j]]; seen.add(i * N + j);
      for (let q = 0; q < area.length; q++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = area[q][0] + a, y = area[q][1] + b;
        if (!g[x][y] && !seen.has(x * N + y)) { seen.add(x * N + y); area.push([x, y]); }
      }
      if (area.length > best.length) best = area;
    }
    if (best.length < 350) return generate(kind, biome, R);
    const open = new Set(best.map(([i, j]) => i * N + j));
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!open.has(i * N + j)) g[i][j] = 1;
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const start = kind === 'temple' ? [20, 31] : kind === 'arena' ? [20, 25] : best.reduce((a, b) => b[0] + b[1] < a[0] + a[1] ? b : a);
    const exit = kind === 'temple' ? [20, 10] : kind === 'arena' ? [20, 12] : best.reduce((a, b) => dist(b, start) > dist(a, start) ? b : a);
    const hazards = [];
    if ((biome.lava || biome.ice) && kind !== 'arena') for (let k = 0; k < (biome.ice ? 10 : 7); k++) {
      const [ci, cj] = pick(best), r = biome.ice ? 3 : 2;
      if (dist([ci, cj], start) < 8 || dist([ci, cj], exit) < 5) continue;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r && g[ci + a]?.[cj + b] === 0) hazards.push([ci + a, cj + b, biome.ice ? 2 : 1]);
    }
    const bad = new Set(hazards.filter(h => h[2] === 1).map(h => h[0] * N + h[1]));
    const spots = shuffled(best.filter(c => !bad.has(c[0] * N + c[1]) && dist(c, start) > 9), R);
    const layout = { g, start, exit, hazards, spots, land: { pits: new Set(), bridges: new Set(), props: new Map() }, terrain: null };
    if (kind === 'temple') {                                       // steps rise to the god's dais
      const foot = api.toWorld(17), top = api.toWorld(12);
      layout.terrain = (x, z) => 2.2 * clamp((foot - z) / (foot - top), 0, 1);
    }
    return layout;
  }
  // the first arena's chest: out at one side, clear of the way in and of anything a job puts down
  function sideChest(layout) {
    const a = layout.areas[0], gap = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]));
    const free = a.cells.filter(c => gap(c, layout.start) >= 8 && [...a.points, ...a.slots, a.middle].every(q => gap(c, q) >= 3));
    return free.sort((p, q) => Math.abs(q[0] - a.middle[0]) - Math.abs(p[0] - a.middle[0]))[0] ?? a.cells[2];
  }
  // floor 1 has a chest a few steps up the road from where the goblins arrive, so nobody starts the run unarmed for long
  function starterChest(layout) {
    const [si, sj] = layout.start, L = layout.land;
    const spot = [[3, -5], [-3, -5], [2, -4], [-2, -4], [4, -4], [1, -6], [-1, -6]].map(([a, b]) => [si + a, sj + b]).find(([i, j]) => { const k = i * N + j; return layout.g[i]?.[j] === 0 && !L.pits.has(k) && !L.props.has(k) && !L.bridges.has(k) && !layout.hazards.some(h => h[0] === i && h[1] === j); });
    return spot ?? sideChest(layout);
  }
  function floorDef(layout, biome, chest) {
    const chests = [chest ?? layout.start];
    while (chests.length < 6) chests.push(layout.start);
    return {
      custom: true, dress: biome.dress, theme: biome.theme, spawns: [layout.start], chests, terrain: layout.terrain,
      build(m) {
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!layout.g[i][j]) m.floor(i, j, i, j);
        const L = layout.land, cell = k => [Math.floor(k / N), k % N];
        for (const k of L.pits) m.pit(...cell(k));
        for (const [k, h] of L.props) m.prop(...cell(k), h);
        for (const k of L.bridges) m.bridge(...cell(k));
        for (const [i, j, t] of layout.hazards) (t === 1 ? m.lava : m.ice)(i, j, i, j);
      }
    };
  }
  // the camp is drawn by saga.js; underneath lies an empty flat floor for the goblins to walk on
  const CAMP_LEVEL = { custom: true, dress: null, theme: BIOMES[0].theme, spawns: [[20, 23]], chests: Array(6).fill([20, 20]), build(m) { m.floor(1, 1, 39, 39); } };

  /* ---------- monster bodies ---------- */
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const part = (parent, list, x = 0, y = 0, z = 0) => { const g = blocks(list); g.position.set(x, y, z); parent.add(g); return g; };
  const eyes = (p, y, z, gap, c = '#ff2a3d', s = 0.1) => part(p, [[c, s, s, .04, -gap, y, z, 1], [c, s, s, .04, gap, y, z, 1]]);
  const RIGS = { ...api.rigs };            // type key -> (color) => rig
  const TYPES = {
    brute: { hp: 420, speed: 2.1, reach: 3.2, wind: .95, rest: 1.2, dmg: 24, r: .8, colors: ['#8a3a3a', '#3a5a8a', '#5a3a7a'], xp: 90, slam: true },
    nest: { hp: 130, speed: 0, reach: 0, wind: 1, rest: 1, dmg: 0, r: .8, colors: ['#7a3a8a', '#3a7a4a'], xp: 30, still: true, hatch: true },
    cage: { hp: 70, speed: 0, reach: 0, wind: 1, rest: 1, dmg: 0, r: .8, colors: ['#8a8496'], xp: 14, still: true },
    knight: { hp: 110, speed: 2, reach: 1.9, wind: .7, rest: 1.4, dmg: 20, r: .42, colors: ['#b3263f', '#2f6fd6', '#2e7d4f'], xp: 22, guard: true },
    spider: { hp: 34, speed: 3.4, reach: 5, wind: .45, rest: 1.6, dmg: 13, r: .4, colors: ['#3a2456', '#1f3a2a'], xp: 11, leaper: true, weave: true },
    wisp: { hp: 22, speed: 3, reach: 2.2, wind: .95, rest: 1, dmg: 26, r: .25, colors: ['#4ad8ff', '#ff5ef0', '#ffb02e'], xp: 10, bomb: true },
    necro: { hp: 80, speed: 1.9, reach: 9, wind: 1.3, rest: 5, dmg: 0, r: .3, colors: ['#2e7d4f', '#7b2ff7'], xp: 28, summons: true, ranged: '#5cff9a' },
    slime: { hp: 30, speed: 2.1, reach: 1.1, wind: .45, rest: 1.1, dmg: 8, r: .35, colors: ['#5cd65c', '#4ab6ff', '#d86adf'], xp: 6 },
    skeleton: { hp: 46, speed: 2.7, reach: 1.7, wind: .5, rest: 1, dmg: 12, r: .25, colors: ['#7b2ff7', '#b3263f', '#2f6fd6'], xp: 10 },
    bat: { hp: 20, speed: 4, reach: 1.1, wind: .3, rest: .9, dmg: 6, r: .2, colors: ['#5a3a7a', '#3a2a2a'], xp: 7 },
    archer: { hp: 30, speed: 2.3, reach: 9, wind: .7, rest: 1.7, dmg: 10, r: .25, colors: ['#2e7d4f', '#8a5a2b'], xp: 12, ranged: '#e8e2cc' },
    boar: { hp: 70, speed: 2.4, reach: 7, wind: .8, rest: 2, dmg: 18, r: .45, colors: ['#8a5a3a', '#5a4a5a'], xp: 16, charge: true },
    mage: { hp: 42, speed: 1.8, reach: 10, wind: .9, rest: 2.3, dmg: 15, r: .3, colors: ['#3b2468', '#7a1f4a'], xp: 18, ranged: '#ff5ef0', blink: true }
  };
  const ROSTER = [['slime', 'bat', 'spider'], ['slime', 'skeleton', 'spider', 'wisp', 'bat'], ['skeleton', 'archer', 'knight', 'bat', 'spider'], ['knight', 'boar', 'archer', 'wisp', 'spider', 'mage'], ['knight', 'mage', 'necro', 'boar', 'archer', 'skeleton', 'wisp']];

  /* ---------- the creature registry: every type key and rig, in the same order on every device ---------- */
  function molehill(color) {                 // the mole the whack-a-mole job hunts
    const R = kit.rig(), mound = R.joint(R.root), body = R.joint(R.root, 0, .24, 0), paws = [-1, 1].map(s => R.joint(body, s * .34, .16, .16));
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; mound.add([[Math.sin(a) * .52, .09, Math.cos(a) * .52, .34, .2 + k % 3 * .04, .3, k % 2 ? '#6a4428' : '#7a5232', 'bark', 0, a]]); }
    body.add([[0, .22, 0, .66, .56, .56, color, 'fur'], [0, .56, 0, .5, .2, .44, color, 'fur'], [0, .26, .3, .34, .26, .14, '#e8c0a0', 'fur'], [0, .34, .4, .17, .14, .1, '#ff7a98'], [-.15, .47, .29, .1, .09, .03, '#140a10'], [.15, .47, .29, .1, .09, .03, '#140a10'], [-.06, .13, .37, .08, .11, .03, '#fff6dc', 'bone'], [.06, .13, .37, .08, .11, .03, '#fff6dc', 'bone']]);
    for (const p of paws) p.add([[0, 0, 0, .2, .14, .18, '#e8a890'], [-.06, -.03, .12, .05, .05, .12, '#fff6dc', 'bone'], [.06, -.03, .12, .05, .05, .12, '#fff6dc', 'bone']]);
    R.done();
    return { ...R, pose(m, t) { body.position.y = .24 + Math.sin(t * 4 + m.id) * .07; body.rotation.y = Math.sin(t * 1.7 + m.id) * .45; paws.forEach((p, k) => p.rotation.x = Math.sin(t * 9 + k * 3) * .4); } };
  }
  TYPES.mole = { hp: 28, speed: 0, reach: 0, wind: 1, rest: 1, dmg: 0, r: .5, colors: ['#5a4a6a', '#6a4a3a'], xp: 5, still: true };
  RIGS.mole = molehill;
  const HOOKS = {}, THEMED = {}, FITS = {};
  const register = (key, e) => { TYPES[key] = { ...e.stats, name: e.name }; RIGS[key] = e.rig; if (e.hooks) HOOKS[key] = e.hooks; return key; };
  const attempt = (what, make, fallback) => { try { return make() ?? fallback; } catch (e) { console.warn(what, e); return fallback; } };
  const extraPacks = [createCrittersC, createCrittersD, createCrittersE, createCrittersF].map(make => attempt('critters', () => make(THREE, kit), {}));
  for (const s of SCENES) {                                        // signature creature first, then the rest of that place
    const sig = api.critters?.[s.key];
    THEMED[s.key] = sig ? [register(s.key + ':sig', sig)] : [];
    for (const pack of extraPacks) for (const e of pack[s.key] ?? []) THEMED[s.key].push(register(s.key + ':' + e.id, e));
  }
  for (const make of [createBaseA, createBaseB, createBaseC]) for (const [key, e] of Object.entries(attempt('base mobs', () => make(THREE, kit), {}))) if (!TYPES[key]) { register(key, e); FITS[key] = e.fits ?? []; }
  for (const [key, e] of Object.entries(createFightTypes(THREE, kit))) register(key, e);      // the fight rooms' props
  const TYPE_KEYS = Object.keys(TYPES);                            // sent over the network by index
  const FLYERS = new Set(['bat', 'harpy', 'wraith', 'banshee', 'imp', 'djinn', 'gazer', 'moth', 'lantern']);
  const SCENE = Object.fromEntries(SCENES.map(s => [s.key, s]));

  // which monsters live on a floor, weighted: the place's own creatures, a few base mobs that fit, the old foes
  function cast(sk, floor, R) {
    const times = (list, n) => list.flatMap(k => Array(n).fill(k));
    const key = LIKE[sk] ?? sk;                 // a road map borrows the creatures of a place like it
    if (THEMED[key]) {
      const themed = THEMED[key], base = shuffled(Object.keys(FITS).filter(k => FITS[k].includes(key)), R).slice(0, 3), foes = SCENE[key].foes.filter(k => TYPES[k]);
      return { themed, base, foes, list: [...times(themed, 3), ...times(base, 2), ...foes] };
    }
    const base = shuffled(Object.keys(FITS).filter(k => FITS[k].includes('dungeon')), R).slice(0, 5), foes = ROSTER[Math.min(ROSTER.length - 1, floor - 1)];
    return { themed: [], base, foes, list: [...base, ...times(foes, 2)] };
  }


  /* ---------- run state ---------- */
  // beat: camp | arrive | calm | board | piece | payoff | boss | spoils | home | temple. Only the host moves it on.
  const run = { deep: null, fy: 0, beat: 'camp', beatT: 0, count: 0, finishing: null, from: null, den: null, rune: null, at: null, npc: null, bossDone: false, campOn: false, frame: 0, struckAt: -9, struck: 0, beats: new Map(), actor: null, allies: [], events: [], trash: [], layout: null, sk: 'camp', gen: 0, roster: [], themed: [], base: [], foes: [], tint: null, scene: null, ftime: 0, out: null, ride: null, stats: { might: 0, vit: 0, swift: 0, arc: 0 }, points: 0, host: true, age: 0, hits: [], hseq: 0, asks: [], done: new Map(), seen: new Set(), blasts: [], shotsSent: [], killed: [], eseq: 0, tag: 'x', seed: 1, picked: 0, on: false, floor: 1, lives: 3, level: 1, xp: 0, kills: 0, coins: 0, relics: [], mobs: [], tele: [], bolts: [], boss: null, exit: [0, 0], biome: null, cine: 0, choosing: false, time: 0, combo: 0, comboT: 0, seq: 0 };
  const RELICS = [
    ['vamp', 'Vampire Spoon', 'Heal 4 HP for every monster you beat'], ['boom', 'Volatile Remains', 'Monsters explode and hurt their friends'],
    ['chain', 'Static Socks', 'Hits sometimes arc lightning to a second foe'], ['armor', 'Pot Lid Armor', 'Take 18% less damage'],
    ['power', 'Spicy Pepper', 'Deal 22% more damage'], ['ammo', 'Bottomless Sack', '30 more Pep to fight with'],
    ['swift', 'Greased Boots', 'Move faster and roll more often'], ['life', 'Spare Goblin', 'One extra life'],
    ['regen', 'Cocoa Flask', 'Slowly regain health'], ['crit', 'Lucky Tooth', '18% chance to hit for triple']
  ];
  const has = id => run.relics.filter(r => r === id).length;
  // run.floor is the chairs so far plus one. How hard things hit stops climbing at nine.
  const hard = () => Math.min(9, run.floor);
  const tier = () => Math.floor((hard() - 1) / 2);      // loot gets this many "+" stars

  const stat = k => run.stats?.[k] ?? 0;
  function power(plus) { return (1 + (run.level - 1) * TUNE.levelDamage) * (1 + has('power') * 0.22) * (1 + plus * 0.18) * (1 + stat('might') * 0.09); }

  const hashId = n => Math.imul(n + 7, 2654435761) >>> 9;             // colours follow the id, so every device agrees
  function spawnMob(type, i, j, elite, id, small) {
    const d = TYPES[type];
    id ??= ++run.seq;
    const scale = small ? .65 : elite ? 1.45 : 1;
    const palette = run.tint && run.foes.includes(type) ? run.tint : d.colors;
    const color = palette[hashId(id) % palette.length], rig = RIGS[type](color);
    const x = api.toWorld(i), z = api.toWorld(j), y = api.heightAt(x, z);
    rig.root.scale.setScalar(scale); rig.root.position.set(x, y, z); scene.add(rig.root);
    // the big ones thin out where they would hide your goblin (flash puts userData.base back)
    if (elite) for (const m of rig.meshes) if (m.material === kit.MATS.body || m.material === kit.MATS.glow) m.material = m.userData.base = m.material === kit.MATS.glow ? kit.MATS.propGlow : kit.MATS.prop;
    // every shadow caster is drawn twice, and a full arena is the heaviest scene: the three biggest pieces give the shape
    rig.meshes.filter(m => m.castShadow).sort((a, b) => b.geometry.boundingSphere.radius - a.geometry.boundingSphere.radius).slice(3).forEach(m => { m.castShadow = false; m.userData.noShadow = true; });
    const bar = document.createElement('div'); bar.className = 'hud tag mobbar';
    const fill = document.createElement('i'), track = document.createElement('div'); track.className = 'bar'; track.append(fill);
    const label = document.createElement('div'); label.textContent = type === 'brute' ? 'Champion' : type === 'nest' ? 'Nest' : type === 'cage' ? 'Cage' : elite ? 'Elite ' + (d.name ?? type) : ''; bar.append(label, track); bar.hidden = true; $('tags').append(bar);
    const hp = Math.round(d.hp * (elite ? TUNE.elite.hp : 1) * TUNE.mobHp(hard(), type === 'mole' ? 1 : party().length));
    const mob = { id, type, d, rig, x, y, z, face: 0, hp, max: hp, elite, small: !!small, scale, k: scale, color, data: {}, gait: 0, moving: 0, wind: 0, strike: 0, rest: rand(.5, 1.5), stun: 0, leap: 0, kx: 0, kz: 0, path: [], think: 0, born: 0, dead: 0, charging: 0, bar, fill, awake: false };
    if (run.deep) { mob.radius = Math.min(.45, d.r * scale); const g = api.layers.footing(x, z, y); if (g !== null) { mob.y = g; mob.safe = [x, g, z]; } }
    mob.target = { mob, bot: true, peer: 'm' + mob.id, x, y, z, r: d.r * scale, visible: true, flashT: 0, hurtX: 0, hurtZ: 0, color: 0, state: { flags: 0 }, height: type === 'mole' ? 1.2 : 1.6 * scale };
    run.mobs.push(mob);
    return mob;
  }
  // geometry is freed a little later: the shattered pieces still borrow it
  function removeMob(m) { dropLook(m); scene.remove(m.rig.root); m.bar.remove(); run.trash.push({ root: m.rig.root, t: 2.5 }); }
  function stepTrash(dt, all) {
    for (let k = run.trash.length - 1; k >= 0; k--) if ((run.trash[k].t -= dt) <= 0 || all) kit.dispose(run.trash.splice(k, 1)[0].root);
  }
  const liveMobs = () => run.mobs.filter(m => !m.dead);

  /* ---------- loot: every weapon the dungeon hands out is rolled here, by whoever runs the floor (loot.js) ---------- */
  const heldKeys = () => [...me.slots.map(s => s?.w), ...api.mates().map(q => q.w)].map(gear.keyOf).filter(Boolean);
  const lootOpts = creature => ({ creature, scene: run.sk, held: heldKeys() });
  function weapon(source, creature) { const key = gear.loot.roll(source, run.floor, lootOpts(creature)); return key ? gear.idOf(key) ?? null : null; }   // null: none this time
  const crate = rank => gear.idOf(gear.loot.draw(rank, lootOpts()));       // bought or forged: rare or epic at most
  const dropLoot = (x, z, list, y) => { api.drop(x, z, list.filter(v => v != null), y); keepGot(); };
  // on a 3D floor several levels share a spot: every height, sight and footing question is asked from one level
  const level = y => { if (run.deep) { run.fy = y; api.layers.focus(y); } };
  function chestLoot(crew) {                                             // a second roll for a party; nothing means coins
    const found = [weapon('chest'), crew > 1 ? weapon('chest') : null].filter(v => v != null);
    return found.length ? found : [43, 43];
  }
  // the whole saga counts as one run: the odds are per place visited, by act, and the legendaries and mythics
  // already handed out are remembered on this device, so their caps hold from one sitting to the next
  const GOT = 'lg-saga-got';
  let gotSaved = '';
  function lootFloor() {
    if (run.lootSeed !== run.seed) {
      gear.loot.startRun(run.seed); run.lootSeed = run.seed;
      try { if (chairs() > 0) gear.loot.setGot(JSON.parse(localStorage.getItem(gotKey())) ?? {}); else localStorage.removeItem(gotKey()); } catch {}
    }
    gear.loot.startFloor(run.floor, SAGA[clamp(standing().act, 1, 5)]);
  }
  function keepGot() {
    const now = JSON.stringify(gear.loot.got());
    if (now === gotSaved) return;
    gotSaved = now; try { localStorage.setItem(gotKey(), now); } catch {}
  }
  // the one starter rule, on any floor: a goblin holding only the spoon is laid a common (never better) a couple of steps
  // up the road, or just ahead of the host when the sitting goes straight to a boss. One gift a sitting: one left lying
  // goes with its floor and is laid again on the next, and a goblin who has picked it up (armed) gets no other
  function stepStarter(crew) {
    const road = (run.beat === 'arrive' || run.beat === 'calm') && !!run.start && !!run.layout;
    if (!run.host || run.ftime < .4 || !road && run.beat !== 'boss') return;
    for (const q of crew) if (q.w && run.laid.has(q.peer)) run.armed.add(q.peer);
    const need = crew.filter(q => !q.w && !run.armed.has(q.peer) && run.laid.get(q.peer) !== run.gen);
    if (!need.length) return;
    const keys = gear.loot.starter(need.length, heldKeys()), x0 = road ? api.toWorld(run.start[0]) : me.x, z0 = road ? api.toWorld(run.start[1]) : me.z;
    let dx = api.toWorld(run.exit[0]) - x0, dz = api.toWorld(run.exit[1]) - z0; const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    need.forEach((q, k) => {
      const side = [0, 1.7, -1.7, 3.4][crew.indexOf(q) % 4];
      let x = x0 + dx * 2.5 - dz * side, z = z0 + dz * 2.5 + dx * side;
      if (run.deep) { const at = run.deep.map.start, spot = spotNear(api.layers, at[0], at[1], at[2], 1.5, 3, Math.PI + (side ? Math.sign(side) * .8 : 0)); api.lay(spot[0], spot[2], gear.idOf(keys[k]), spot[1]); run.armed.add(q.peer); return; }
      if (api.solid(api.toCell(x), api.toCell(z))) { x = x0 + dx * 1.6; z = z0 + dz * 1.6; }
      api.lay(x, z, gear.idOf(keys[k])); run.laid.set(q.peer, run.gen);
    });
  }

  /* ---------- what catalog weapons leave on monsters: the host keeps the clocks, guests get a bit per status ---------- */
  const AIL = { 4: 2, 5: 1.2, 6: .9, 7: 1.5, 8: 3, 9: 1.5, 10: 3, 11: 4, 12: 4, 13: 4, 14: .6, 15: 4, 16: 4, 17: 1.5 };     // seconds by code
  const DOT = { 1: [.5, 3, 1], 2: [.8, 5, 3], 3: [.4, 2, 1] };            // burn, venom, bleed: [extra share of the hit, seconds, stacks]
  const HELPLESS = [5, 6, 8, 14, 16, 17];
  const TINT = { 1: '#ff8c32', 2: '#7dff5a', 3: '#ff3d3d', 4: '#9fdcff', 5: '#e8fbff', 6: '#fff36b', 7: '#5a9a3a', 8: '#b9a0ff', 9: '#ff5ef0', 10: '#ff7ad1', 12: '#ff2a3d', 13: '#9a9eae', 15: '#ffd23d', 16: '#bfa86a', 17: '#ffd23d' };
  const bit = (m, code) => (m.sb ?? 0) >> code & 1;
  const bitsOf = m => Object.keys(m.ws ?? {}).reduce((v, code) => v | 1 << code, 0);
  function ail(m, codes, dmg, by, boss) {
    for (const code of codes) {
      const dot = DOT[code];
      if (!dot && !AIL[code] || boss && !dot && code !== 12 && code !== 13) continue;
      const ws = m.ws ??= {};
      if (dot) {
        if (!(dmg > 0)) continue;
        const d = (m.dot ??= {})[code] ??= { dps: 0, stacks: 0 };
        d.dps = Math.max(d.dps, dmg * dot[0] / dot[1]); d.stacks = Math.min(dot[2], d.stacks + 1); m.dotBy = by;
        ws[code] = dot[1];
        continue;
      }
      const secs = AIL[code] * (boss ? .5 : m.type === 'brute' && (code === 5 || code === 6 || code === 8 || code === 14) ? .35 : 1);
      ws[code] = Math.max(ws[code] ?? 0, secs);
      if (code === 17) { m.holder = by; m.spin = undefined; }
      if (code === 15) m.tauntBy = by;
      if (code === 14) m.hop = .28;
      if (HELPLESS.includes(code)) { m.wind = 0; m.charging = 0; m.leap = 0; }
    }
    m.sb = bitsOf(m);
  }
  // run the clocks; returns the damage that burning, poison and bleeding did just now
  function tickAil(m, dt) {
    if (!m.ws) return 0;
    let left = false, hurtBy = 0;
    for (const code in m.ws) {
      if ((m.ws[code] -= dt) <= 0) { delete m.ws[code]; if (m.dot) delete m.dot[code]; continue; }
      left = true;
    }
    m.sb = bitsOf(m);
    if (m.dot && (m.dotT = (m.dotT ?? 0) + dt) >= .5) {
      m.dotT = 0;
      for (const d of Object.values(m.dot)) hurtBy += d.dps * d.stacks * .5;
      hurtBy += m.dotCarry ?? 0; m.dotCarry = hurtBy % 1; hurtBy = Math.floor(hurtBy);
    }
    if (!left) { m.ws = m.dot = null; m.sb = 0; }
    return hurtBy;
  }
  const weakness = m => (m.ws?.[11] ? .5 : 1) * (m.ws?.[13] ? .7 : 1);    // shrunk and weakened monsters hit softer
  const softer = dmg => run.weak < 1 && dmg > 0 ? Math.max(1, Math.round(dmg * run.weak)) : dmg;
  function statusSparks(m, height, dt) {
    if (!m.sb || Math.random() > dt * 14) return;
    const on = Object.keys(TINT).filter(c => m.sb >> c & 1);
    if (on.length) emit(m.x + rand(-.35, .35), m.y + rand(.3, 1) * height, m.z + rand(-.35, .35), TINT[on[Math.random() * on.length | 0]], { n: 1, speed: .3, up: .9, g: -.6, life: .6, size: .13 });
  }
  function decoy(x, z, secs) { run.decoy = { x, z, until: run.time + Math.min(8, secs) }; }
  function foes() {                                             // monsters as the weapon engine sees them
    return targets().map(t => { const m = t.boss ? run.boss : t.mob; return { ref: t, id: t.boss ? 0 : m.id, x: t.x, y: t.y, z: t.z, r: t.r, hp: m.hp, max: m.max, boss: !!t.boss, elite: !!m.elite, type: t.boss ? m.key : m.type, color: m.color, face: m.face, stunned: m.stun > 0, st: m.sb ?? 0 }; });
  }

  /* ---------- danger warnings on the floor, and monster shots ---------- */
  const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const discGeo = new THREE.CircleGeometry(1, 32), edgeGeo = new THREE.RingGeometry(.9, 1, 32), lineGeo = new THREE.PlaneGeometry(1, 1);
  const flat = m => { m.rotation.x = -Math.PI / 2; return m; };
  const VIS = new Map();                   // the big fights dress some markers up
  const warningFx = (name, factory) => VIS.set(name, factory);
  function warn(o) {                       // a danger marked on the floor that goes off after o.time seconds
    if (run.weak < 1 && o.dmg) o = { ...o, dmg: softer(o.dmg) };
    if (run.deep && o.y === undefined) o = { ...o, y: api.heightAt(o.x, o.z) };
    const g = new THREE.Group(), color = o.color ?? '#ff3b4f', y = (o.y ?? api.heightAt(o.x, o.z)) + .09, own = [];
    let fill = null;
    if (o.fx === 'safe') {                 // two safe circles: everything outside them gets it
      for (const [x, z] of [[o.x, o.z], [o.dir, o.len]]) {
        const rim = flat(new THREE.Mesh(edgeGeo, glow('#5cff9a', .95))), pad = flat(new THREE.Mesh(discGeo, glow('#5cff9a', .28)));
        rim.scale.setScalar(o.r); pad.scale.setScalar(o.r); rim.position.set(x, api.heightAt(x, z) + .1, z); pad.position.copy(rim.position); g.add(rim, pad);
      }
    } else if (o.fx === 'wave' && o.r) {   // a ring: the middle is safe
      const geo = new THREE.RingGeometry(clamp((o.width ?? 0) / o.r, 0, .96), 1, 44); own.push(geo);
      const back = flat(new THREE.Mesh(geo, glow(color, .3))); fill = flat(new THREE.Mesh(geo, glow(color, .3)));
      back.scale.setScalar(o.r); fill.scale.setScalar(o.r); g.position.set(o.x, y, o.z); g.add(back, fill);
    } else {
      const back = flat(new THREE.Mesh(o.r ? edgeGeo : lineGeo, glow(color, o.r ? .9 : .2))); fill = flat(new THREE.Mesh(o.r ? discGeo : lineGeo, glow(color, .38)));
      g.position.set(o.x, y, o.z);
      if (o.r) back.scale.setScalar(o.r);
      else { g.rotation.y = o.dir; back.scale.set(o.width, o.len, 1); back.position.z = o.len / 2; }
      g.add(back, fill);
    }
    scene.add(g);
    const w = { ...o, id: o.id ?? nextEvent(), g, fill, own, t: o.t ?? 0, vis: null };
    if (o.fx) {
      const at = o.fx.indexOf(':'), make = VIS.get(at < 0 ? o.fx : o.fx.slice(0, at));
      if (make) w.vis = attempt('warning fx', () => make(w, at < 0 ? '' : o.fx.slice(at + 1)), null);
    }
    run.tele.push(w);
    return w;
  }
  function struck(w) {
    if (w.fx === 'safe') return Math.hypot(me.x - w.x, me.z - w.z) > w.r && Math.hypot(me.x - w.dir, me.z - w.len) > w.r && Math.hypot(me.x - w.x, me.z - w.z) < 40;
    if (w.fx === 'wave') { const d = Math.hypot(me.x - w.x, me.z - w.z); return d < w.r + .3 && d > (w.width ?? 0); }
    return w.r ? inCircle(w) : inLane(w);
  }
  const offLevel = y => run.deep && y !== undefined && Math.abs(me.y - y) > 2.4;
  function goOff(w) {                       // every device judges its own goblin
    const gy = w.y ?? api.heightAt(w.x, w.z);
    if (w.fx === 'boom') { boom(w.x, gy, w.z); emit(w.x, gy + .5, w.z, [w.color ?? '#ff3b4f', '#fff'], { n: 30, speed: 8, up: 6, size: .28 }); }
    if (w.fx === 'ring') { ring(w.x, gy, w.z, w.color, w.r + 1, .4); shake(.35); }
    if (w.fx === 'wave') { ring(w.x, gy, w.z, w.color, w.r + .5, .35); }
    if (w.fx === 'leap') { boom(w.x, gy, w.z); ring(w.x, gy, w.z, w.color, 6, .5); emit(w.x, .4, w.z, [w.color, '#fff'], { n: 70, speed: 9, up: 5, size: .3 }); shake(.6); if (run.boss) run.boss.squash = .55; }
    if (w.dmg > 0 && !offLevel(w.y) && struck(w)) {
      strikePlayer(w.dmg, ...away(w.x, w.z), w.knock);
      const after = run.boss?.key === 'finale' && me.dodgeT <= 0 && BOTTOMLESS[w.fx]; if (after) ST.apply(after, {});        // Old Bottomless's cooking sticks
    }
  }
  function stepWarnings(dt) {
    for (let k = run.tele.length - 1; k >= 0; k--) {
      const w = run.tele[k]; if (!w) continue; w.t += dt;
      const f = Math.min(1, w.t / w.time);
      if (w.fill) {
        if (w.fx !== 'wave') { if (w.r) w.fill.scale.setScalar(Math.max(.01, w.r * f)); else { w.fill.scale.set(w.width, Math.max(.01, w.len * f), 1); w.fill.position.z = w.len * f / 2; } }
        w.fill.material.opacity = (w.fx === 'wave' ? .08 : .25) + f * .35 + (f > .75 ? Math.sin(w.t * 40) * .15 : 0);
      }
      if (w.vis) attempt('warning fx', () => w.vis.step(f, dt));
      if (w.t >= w.time) { run.tele.splice(k, 1); dropWarning(w, true); goOff(w); }
    }
  }
  function dropWarning(w, hit) {
    scene.remove(w.g); w.g.children.forEach(c => c.material.dispose()); w.own.forEach(g => g.dispose());
    if (w.vis) { const v = w.vis; w.vis = null; attempt('warning fx', () => v.end?.(!!hit)); }
  }

  // an instant hit around a point: circle, ring (inner > 0) or cone (arc > 0)
  function blast(o, remote) {
    const e = { inner: 0, arc: 0, dir: 0, knock: 8, ...o, id: o.id ?? nextEvent(), born: run.time };
    if (run.deep && e.y === undefined) e.y = api.heightAt(e.x, e.z);
    if (!remote) { e.dmg = softer(e.dmg); run.blasts.push(e); }
    if (run.seen.has(e.id) || offLevel(e.y)) return;
    const d = Math.hypot(me.x - e.x, me.z - e.z);
    if (d >= e.r + .3 || d < e.inner) return;
    if (e.arc && Math.abs(Math.atan2(Math.sin(Math.atan2(me.x - e.x, me.z - e.z) - e.dir), Math.cos(Math.atan2(me.x - e.x, me.z - e.z) - e.dir))) > e.arc) return;
    run.seen.add(e.id); strikePlayer(e.dmg, ...away(e.x, e.z), e.knock);
  }
  const nextEvent = () => run.tag + (++run.eseq);
  const inCircle = (w, pad = .3) => Math.hypot(me.x - w.x, me.z - w.z) < w.r + pad;
  const inLane = w => { const dx = me.x - w.x, dz = me.z - w.z, u = dx * Math.sin(w.dir) + dz * Math.cos(w.dir), v = dx * Math.cos(w.dir) - dz * Math.sin(w.dir); return u > -.3 && u < w.len && Math.abs(v) < w.width / 2 + .35; };
  function strikePlayer(dmg, dx, dz, knock = 7) {
    if (frozen()) return;                    // nothing hurts while a scene is on
    const asBuilt = run.beat === 'piece' || run.boss?.custom;      // the set pieces and big fights are tuned as they are
    let scaled = Math.max(1, Math.round(dmg * (asBuilt ? 1 : TUNE.damage(hard(), party().length)) * Math.pow(.82, has('armor')) * Math.pow(.92, stat('vit'))));
    if (!(scaled = ST.damageIn(scaled))) return;              // turned to stone
    // lanes that cross, or a ring of bolts from one body, land together: only the hardest of them counts
    const again = run.time - run.struckAt < MERCY, damage = again ? scaled - run.struck : scaled;
    if (damage <= 0 || !hurt('mob', 'm' + (++run.seq), { damage, knock: again ? 0 : knock }, 0, dx, dz)) return;
    if (!again) run.struckAt = run.time;
    run.struck = scaled;
  }
  const MERCY = .28;                        // shorter than the quickest repeating attack (the frost breath, .3 s)
  const away = (x, z) => { const d = Math.hypot(me.x - x, me.z - z); return d > .01 ? [(me.x - x) / d, (me.z - z) / d] : [0, 1]; };      // dead centre: out toward the camera
  function bolt(x, y, z, dir, speed, color, dmg, size = .26, life = 2.6, id = null, age = 0, vy = run.aim ?? 0) {
    if (!id) dmg = softer(dmg);
    const e = { id: id ?? nextEvent(), x, y, z, dir, speed, color, dmg, size, life, born: run.time, vy };
    if (!id) run.shotsSent.push(e);
    x += Math.sin(dir) * speed * age; z += Math.cos(dir) * speed * age; y += vy * age; life -= age;
    const mesh = blocks([[color, size, size, size * 1.6, 0, 0, 0, 1], ['#ffffff', size * .5, size * .5, size * 2, 0, 0, 0, 1]]);
    mesh.position.set(x, y, z); mesh.rotation.y = dir; scene.add(mesh);
    run.bolts.push({ mesh, x, y, z, dx: Math.sin(dir), dz: Math.cos(dir), speed, color, dmg, size, life, vy });
  }
  function stepBolts(dt) {
    for (let k = run.bolts.length - 1; k >= 0; k--) {
      const b = run.bolts[k]; if (!b) continue; b.life -= dt; const was = run.deep ? 0 : api.heightAt(b.x, b.z); b.x += b.dx * b.speed * dt; b.z += b.dz * b.speed * dt; b.y += run.deep ? b.vy * dt : api.heightAt(b.x, b.z) - was;
      b.mesh.position.set(b.x, b.y, b.z); b.mesh.rotation.z += dt * 9;
      if (Math.random() < dt * 30) emit(b.x, b.y, b.z, b.color, { n: 1, speed: .4, up: .3, g: 0, life: .3, size: b.size * .4 });
      let gone = b.life <= 0 || (run.deep ? api.layers.blocksShot(b.x, b.y, b.z) : api.solid(api.toCell(b.x), api.toCell(b.z)));      // land and walls stop a shot
      if (!gone && gear.parry(b.x, b.y, b.z)) gone = true;            // a shield, a wall or a raised weapon ate it
      if (!gone && Math.hypot(b.x - me.x, b.z - me.z) < .45 + b.size / 2 && Math.abs(b.y - me.y - .7) < 1.1 && me.dodgeT <= 0) { strikePlayer(b.dmg, b.dx, b.dz, 5); gone = true; }
      if (gone && run.bolts[k] === b) { emit(b.x, b.y, b.z, b.color, { n: 8, speed: 3 }); scene.remove(b.mesh); run.bolts.splice(k, 1); }
    }
  }

  /* ---------- monsters: thinking and moving ---------- */
  function walk(m, tx, tz, speed, dt, fly) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
    if (d < .05) return false;
    if (run.deep) {                                                 // slopes, steps, kerbs and lifts are layers.js's business
      const moved = api.layers.walk(m, tx, tz, speed, dt); m.walked = true;
      m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 10);
      return moved;
    }
    const step = Math.min(d, speed * dt), nx = m.x + dx / d * step, nz = m.z + dz / d * step;
    const ok = (x, z) => !api.solid(api.toCell(x), api.toCell(z)) && (fly || api.hazardAt(x, z) !== 1);
    let moved = false;
    if (ok(nx + Math.sign(dx) * .3, m.z)) { m.x = nx; moved = true; }
    if (ok(m.x, nz + Math.sign(dz) * .3)) { m.z = nz; moved = true; }
    m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 10);
    return moved;
  }

  // does a step from one spot to another go through a shut gate? (gate axes: z through it, x along its doors)
  function barred(x0, z0, x1, z1, y, spare = 0) {     // spare: count the gate's line this far past its doors too
    return !!run.deep?.signs.some(q => {
      const d = q.d, s = Math.sin(d.yaw ?? 0), c = Math.cos(d.yaw ?? 0);
      if (q.open || y < d.y - 1.5 || y > d.y + 3) return false;
      const a = (x0 - d.x) * s + (z0 - d.z) * c, b = (x1 - d.x) * s + (z1 - d.z) * c;
      if (a * b > 0 || a === b) return false;
      const k = a / (a - b);
      return Math.abs((x0 + (x1 - x0) * k - d.x) * c - (z0 + (z1 - z0) * k - d.z) * s) <= (d.w ?? 4) / 2 + .3 + spare;
    });
  }
  // whatever moved it (a rush, a shove, a trick), a monster on a 3D floor ends each frame on ground that holds it
  function ground3(m, dt) {
    const L = api.layers;
    if (!m.walked) L.ride(m, dt);
    m.walked = false;
    if (m.safe && barred(m.safe[0], m.safe[2], m.x, m.z, m.y)) { m.x = m.safe[0]; m.z = m.safe[2]; m.charging = m.leap = m.kx = m.kz = 0; }      // no leaping a shut gate
    let y = L.footing(m.x, m.z, m.y);
    if (y === null && m.safe && L.footing(m.safe[0], m.safe[2], m.safe[1]) !== null) { [m.x, y, m.z] = m.safe; m.charging = m.leap = 0; }
    for (let r = .6; y === null && r < 6; r += .6) for (let k = 0; y === null && k < 8; k++) {
      const x = m.x + Math.sin(k * .785) * r, z = m.z + Math.cos(k * .785) * r, g = L.footing(x, z, m.y);
      if (g !== null) { m.x = x; m.z = z; y = g; }
    }
    if (y === null) return;
    m.y = y; m.safe = [m.x, y, m.z];
  }
  const sees = (m, q) => run.deep ? api.layers.canSee(m, { x: q.x, y: q.y ?? m.y, z: q.z }) : api.inSight(m.x, m.z, q.x, q.z);
  const waypoint = c => run.deep ? [c.x, c.z] : [api.toWorld(c[0]), api.toWorld(c[1])];
  // one fresh route a frame on a 3D floor: the walking graph of a big map is not free
  function wayTo(m, q) {
    if (!run.deep) return api.route(m, q).slice(0, 8);
    if (run.routed === run.frame) { m.think = 0; return m.path; }
    run.routed = run.frame;
    return api.layers.route(m, { x: q.x, y: q.y ?? m.y, z: q.z }, 8).slice(1);
  }

  /* ---------- nobody stands inside a goblin: they would hide it completely ---------- */
  const footing = (x, z) => !api.solid(api.toCell(x), api.toCell(z)) && api.hazardAt(x, z) !== 1;
  // where a pounce or an eruption comes up: just short of its mark. Big bodies keep off the camera's (south) side
  function landing(from, mark, gap, big) {
    let a = Math.hypot(from.x - mark.x, from.z - mark.z) > .05 ? Math.atan2(from.x - mark.x, from.z - mark.z) : Math.PI;
    if (big && Math.cos(a) > .25) a = (Math.sin(a) < 0 ? -.55 : .55) * Math.PI;
    for (const turn of [0, 1.2, -1.2, 2.4, -2.4, Math.PI]) { const x = mark.x + Math.sin(a + turn) * gap, z = mark.z + Math.cos(a + turn) * gap; if (footing(x, z)) return [x, z]; }
    return [mark.x, mark.z];
  }
  // too close: step back out without turning away
  function giveRoom(m, p, room, dt, lost) {
    const ex = m.x - p.x, ez = m.z - p.z, d = Math.hypot(ex, ez);
    if (d >= room) return;
    const a = d > .01 ? Math.atan2(ex, ez) : lost, step = Math.min(room - d, (2 + (room - d) * 6) * dt);
    for (const turn of [0, 1.4, -1.4, 2.6, -2.6]) { const x = m.x + Math.sin(a + turn) * step, z = m.z + Math.cos(a + turn) * step; if (footing(x, z)) { m.x = x; m.z = z; return; } }
  }

  const lavaBetween = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .4);
    for (let k = 1; k < n; k++) if (api.hazardAt(a.x + (b.x - a.x) * k / n, a.z + (b.z - a.z) * k / n) === 1) return true;
    return false;
  };
  const wallBetween = (a, x, z) => {                 // pits count: a blink must land where its creature can still be reached
    const n = Math.ceil(Math.hypot(x - a.x, z - a.z) / .3);
    for (let k = 1; k < n; k++) if (api.solid(api.toCell(a.x + (x - a.x) * k / n), api.toCell(a.z + (z - a.z) * k / n))) return true;
    return false;
  };
  const rushR = d => d.alt ? 1.2 : .75;      // half the width of a charge: champions are the ones with an alt
  function stepMob(m, dt, t) {
    m.born = Math.min(1, m.born + dt * 2.4);
    const tg = m.target; tg.flashT -= dt;
    if (m.dead) {                                                   // fall apart
      m.dead += dt;
      m.rig.root.rotation.z = Math.min(1.5, m.dead * 6); m.rig.root.position.y = m.y + Math.sin(Math.min(1, m.dead * 3) * Math.PI) * .8;
      m.rig.root.position.x = m.x + tg.hurtX * m.dead * 2; m.rig.root.position.z = m.z + tg.hurtZ * m.dead * 2;
      m.rig.root.scale.setScalar(m.scale * Math.max(.01, 1 - Math.max(0, m.dead - .25) * 3));
      return m.dead < .6;
    }
    if (m.ws) {
      const worn = tickAil(m, dt);
      if (worn) { m.hp -= worn; tg.flashT = .08; damageNumber(m.x, m.y + tg.height, m.z, worn); if (m.hp <= 0) { killMob(m, m.dotBy); return true; } }
    }
    let prey = nearestPlayer(m.x, m.z);
    // a taunt or a painted double pulls its eye
    if (bit(m, 15)) prey = party().find(q => q.peer === m.tauntBy && q.alive) ?? prey;
    if (run.decoy && run.time < run.decoy.until && !m.d.still && Math.hypot(run.decoy.x - m.x, run.decoy.z - m.z) < 9) prey = { x: run.decoy.x, z: run.decoy.z, y: m.y, alive: true, peer: 'decoy' };
    const dx = prey.x - m.x, dz = prey.z - m.z, d = Math.hypot(dx, dz);
    if (HELPLESS.some(c => bit(m, c))) m.stun = Math.max(m.stun, .12);
    if (bit(m, 17) && !m.d.still) {                                 // whirled round the goblin who has it hooked
      const q = party().find(q => q.peer === m.holder);
      if (q) { m.spin = (m.spin ?? Math.atan2(m.x - q.x, m.z - q.z)) + dt * 7; const x = q.x + Math.sin(m.spin) * 1.8, z = q.z + Math.cos(m.spin) * 1.8; if (!api.solid(api.toCell(x), api.toCell(z))) { m.x = x; m.z = z; } }
    }
    if (bit(m, 7)) m.charging = m.leap = 0;
    const seen = prey.alive && (!run.deep || Math.abs((prey.y ?? m.y) - m.y) < 4.5);      // another storey is out of mind
    if (m.detour > 0) m.detour -= dt;
    if (m.tag === 'den' && run.den && denRests(m, d, dt, t)) return true;
    if (m.d.still) {                                                // nests and cages just sit there
      m.kx = m.kz = m.wind = 0; m.y = api.heightAt(m.x, m.z);
      if (abil.kitOf(m) && seen && d < 12) { m.awake = true; abil.step(m, dt, prey); }
      if (m.d.hatch && seen && d < 15 && (m.rest -= dt) <= 0) {
        m.rest = 5.5; m.brood = (m.brood ?? []).filter(o => !o.dead);
        const a = rand(0, 6.28), i = api.toCell(m.x + Math.sin(a) * 2), j = api.toCell(m.z + Math.cos(a) * 2);
        if (m.brood.length < 2 && liveMobs().length < 24 && !api.solid(i, j)) { const small = run.roster.filter(k => TYPES[k].hp <= 50 && !TYPES[k].bomb && !TYPES[k].summons); const o = spawnMob(pick(small.length ? small : ['slime', 'bat']), i, j, false); o.area = m.area; o.awake = true; o.born = 0; m.brood.push(o); m.pulse = 1; emit(m.x, m.y + 1.2, m.z, [m.color, '#fff'], { n: 24, speed: 4 }); tone(200, 90, .4, 'sawtooth', .1); }
      }
      m.pulse = Math.max(0, (m.pulse ?? 0) - dt * 2); if (!abil.kitOf(m)) m.wind = 0;
      animateMob(m, dt, t); return true;
    }
    if (!m.awake && d < 13 && seen && m.tag !== 'den') { m.awake = true; for (const o of run.mobs) if (!o.awake && Math.hypot(o.x - m.x, o.z - m.z) < 7) o.awake = true; emit(m.x, m.y + m.target.height, m.z, '#ffd23d', { n: 5, speed: 1, up: 2 }); }
    m.stun -= dt; m.strike = Math.max(0, m.strike - dt * 3.6); let moving = false;
    m.dodgeCd = (m.dodgeCd ?? 0) - dt; m.back = (m.back ?? 0) - dt; m.slot ??= (m.id * 2.39996) % 6.283;
    // nimble monsters hop aside when you start a swing at them
    if (m.awake && m.stun <= 0 && m.wind <= 0 && m.dodgeCd <= 0 && prey.peer === api.myPeer() && me.attackT >= 0 && me.attackT < .1 && d < 3.4 && ['skeleton', 'bat', 'spider', 'knight'].includes(m.type) && Math.random() < (m.elite ? .6 : .3)) {
      const side = Math.random() < .5 ? 1 : -1; m.kx += -dz / (d || 1) * 13 * side; m.kz += dx / (d || 1) * 13 * side; m.dodgeCd = 2.4; m.hop = .28; fx.sparks(m.x, m.y + .4, m.z, '#ffffff', 8, 5, 1, .25);
    }
    const D = m.d, speed = D.speed * (m.elite ? 1.1 : 1) * (1 + (hard() - 1) * .02) * (bit(m, 7) ? 0 : bit(m, 4) ? .5 : 1), fly = FLYERS.has(m.type);
    const afraid = bit(m, 9), turned = bit(m, 10);
    const kit_ = abil.kitOf(m);                                     // signature abilities (abilities_*.js)
    let busy = false;
    if (kit_ && m.awake && !(run.ftime - m.seatedAt < .25)) {       // a rider or a ringleader is the room's to move
      if (afraid || turned) abil.interrupt(m);
      else busy = abil.step(m, dt, { ...prey, alive: seen && (fly || d < 2.5 || sees(m, prey)) }) === 'busy';
    }
    const glued = busy && (m._ab?.riding || (abil.bits(m) & 16) || m.leap > 0);      // held fast to a goblin, or in the air
    const hook = hookOf(m);                                         // the creature's own trick, thought up by the host
    if (hook?.act && m.awake && m.stun <= 0 && seen && !afraid && !turned && (m.hookT = (m.hookT ?? hook.every) - dt) <= 0) { m.hookT = hook.every * (m.d.alt ? 1.25 : 1); run.actor = m; attempt(m.type, () => hook.act(m, hookCtx, { x: prey.x, z: prey.z })); run.actor = null; }
    if ((afraid || turned) && !m.d.still && m.stun <= 0) {
      m.wind = m.charging = m.leap = 0;
      if (afraid) { moving = walk(m, m.x - dx, m.z - dz, speed, dt, false); m.face = turnTo(m.face, Math.atan2(-dx, -dz), dt * 10); }
      else {                                                        // charmed: it goes for its own side
        let other = null, far = 12;
        for (const o of run.mobs) { const q = Math.hypot(o.x - m.x, o.z - m.z); if (o !== m && !o.dead && q < far) { far = q; other = o; } }
        if (other) {
          m.face = turnTo(m.face, Math.atan2(other.x - m.x, other.z - m.z), dt * 10);
          if (far > m.target.r + other.target.r + .4) moving = walk(m, other.x, other.z, speed, dt, fly);
          else if ((m.bite = (m.bite ?? 0) - dt) <= 0) { m.bite = .9; m.strike = 1; applyHit(other.id, Math.round((D.dmg ?? 8) * (1 + (hard() - 1) * .09)), 0, 0, 0, 0, m.tauntBy); }
        }
      }
    } else if (!busy && m.awake && m.stun <= 0 && seen) {
      if (m.leap > 0 && m.lx === undefined) m.leap = 0;             // a signature leap that was cut short
      if (m.leap > 0) {                                             // spider pounce
        const step = Math.min(dt, m.leap), nx = m.x + m.lx * step, nz = m.z + m.lz * step; m.leap -= dt;
        if (!api.solid(api.toCell(nx), api.toCell(nz))) { m.x = nx; m.z = nz; }
        if (m.leap <= 0) { const A = m.use ?? D; blast({ x: m.x, z: m.z, r: A.big ? 2.2 : 1, dmg: A.dmg, knock: 9 }); fx.shock(m.x, m.y + .3, m.z, m.color, A.big ? 3.2 : 1.6, .25); m.back = .5; }
      } else if (m.charging > 0) {                                  // boar rush
        m.charging -= dt;
        const rush = bit(m, 4) ? 5.5 : 11, nx = m.x + Math.sin(m.face) * rush * dt, nz = m.z + Math.cos(m.face) * rush * dt;
        if (api.solid(api.toCell(nx + Math.sin(m.face) * .5), api.toCell(nz + Math.cos(m.face) * .5))) { m.charging = 0; m.stun = 1.4; shake(.2); emit(nx, m.y + .5, nz, '#c8b8a0', { n: 16, speed: 4 }); }
        else { m.x = nx; m.z = nz; emit(m.x, m.y + .1, m.z, '#c8b8a0', { n: 1, speed: 1 }); }
        blast({ id: m.chargeId, x: m.x, z: m.z, r: rushR(D), dmg: D.dmg, knock: 16 });
      } else if (m.wind > 0) {
        const A = m.use ?? D;                                       // the move it wound up
        m.wind += dt / A.wind;
        if (!A.charge && !A.slam) m.face = turnTo(m.face, A.leaper ? Math.atan2(m.bx - m.x, m.bz - m.z) : Math.atan2(dx, dz), dt * 5);
        if (m.wind >= 1) {
          m.wind = 0; m.strike = 1; m.rest = A.rest * rand(.8, 1.2); if (D.alt) m.plain = !m.plain;
          if (A.charge) { m.charging = .75; m.chargeId = nextEvent(); tone(130, 60, .4, 'sawtooth', .12); }
          else if (A.burrow) {                                      // up through the floor where you were standing
            if (m.bx !== undefined && !api.solid(api.toCell(m.bx), api.toCell(m.bz))) { m.x = m.bx; m.z = m.bz; m.y = api.heightAt(m.x, m.z); }
            blast({ x: m.x, z: m.z, r: A.big ? 2.8 : 1.3 * m.k + .2, dmg: A.dmg, knock: 13 }); fx.shock(m.x, m.y + .3, m.z, m.color, 1.8, .3); emit(m.x, m.y + .2, m.z, ['#8a6a48', m.color], { n: 26, speed: 5, up: 6, size: .24 }); shake(.2); tone(90, 40, .3, 'sawtooth', .14);
          }
          else if (A.spin) {
            const r = A.reach * m.k + .2; blast({ x: m.bx, z: m.bz, r, dmg: A.dmg, knock: 11 }); fx.slash(m.x, m.y + .7, m.z, m.face, m.color, r, { arc: 6.2 }); tone(240, 700, .2, 'square', .07);
          }
          else if (A.leaper) { const ex = m.bx - m.x, ez = m.bz - m.z, far = Math.hypot(ex, ez), k = Math.min(1, (A.big ? 8 : 5.5) / (far || 1)) / .45; m.leap = .45; m.lx = ex * k; m.lz = ez * k; m.face = Math.atan2(ex, ez); tone(500, 900, .15, 'square', .06); }
          else if (A.bomb) { m.hp = 0; killMob(m, ''); }
          else if (A.summons) {
            if (liveMobs().length < 24) for (const side of [-1, 1]) { const x = m.x + side * 1.6, z = m.z + .8; if (api.solid(api.toCell(x), api.toCell(z))) continue; const o = spawnMob('skeleton', api.toCell(x), api.toCell(z), false); o.awake = true; o.born = 0; fx.pillar(o.x, o.y, o.z, '#5cff9a', .7, 5, .6); }
            tone(90, 500, .8, 'sawtooth', .12);
          }
          else if (A.slam) {
            const sx = m.bx, sz = m.bz;
            blast({ x: sx, z: sz, r: 2.6, dmg: A.dmg, knock: 16 }); boom(sx, api.heightAt(sx, sz), sz); ring(sx, m.y, sz, '#ffd23d', 5, .5); shake(.45); tone(80, 30, .4, 'sawtooth', .2);
            if (m.hp < m.max * .5) for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; bolt(sx + Math.sin(a) * .8, m.y + .5, sz + Math.cos(a) * .8, a, 5.5, m.color, 10, .3); }
          }
          else if (A.ranged) {
            const dir = Math.atan2(dx, dz), out = A.big ? 1.4 : .5;
            if (run.deep) run.aim = clamp(((prey.y ?? m.y) - m.y) * (A.blink ? 6.5 : 9.5) / Math.max(1, d), -5, 5);      // up or down the slope
            for (const off of A.big ? [-.44, -.22, 0, .22, .44] : m.elite ? [-.22, 0, .22] : [0]) bolt(m.x + Math.sin(dir) * out, m.y + .9, m.z + Math.cos(dir) * out, dir + off, A.blink ? 6.5 : 9.5, A.ranged, A.dmg, A.big ? .42 : A.blink ? .36 : .18);
            run.aim = 0; tone(700, 300, .15, 'triangle', .07);
          } else {
            blast({ x: m.x, z: m.z, r: A.reach * m.k + .1, dir: Math.atan2(dx, dz), arc: 1.3, dmg: A.dmg, knock: m.elite ? 10 : 6 });
            fx.slash(m.x, m.y + .8, m.z, m.face, m.elite ? '#ffb02e' : '#ff8a96', A.reach * m.k + .25, { arc: 2.6, flip: m.id % 2 ? 1 : -1 });
            m.lunge = .14; m.back = m.type === 'bat' || Math.random() < .4 ? .55 : 0;
            emit(m.x + Math.sin(m.face) * A.reach * .7, m.y + .7, m.z + Math.cos(m.face) * A.reach * .7, '#ffffff', { n: 6, speed: 2, life: .25 });
          }
        }
      } else {
        m.rest -= dt; m.think -= dt;
        const clear = d < 11 && sees(m, prey), path = clear && !(m.detour > 0) && (fly || !lavaBetween(m, prey));      // lava: seen across, not walked across
        let W = D.alt && (D.alt.burrow || !m.plain && !(D.alt.charge && d < 4)) ? D.alt : D;        // no room to rush: slam instead
        if (W.charge && !D.alt && d <= 2) W = { ...D, charge: false, spin: false, leaper: false, burrow: false, ranged: null, blink: false, bomb: false, summons: false, slam: false, reach: 2 / m.k, wind: .55 };      // too close to rush: a short swipe
        const turns = run.mobs.filter(o => o !== m && !o.dead && (o.wind > 0 || o.charging > 0 || o.leap > 0)).length < TUNE.tokens(hard(), party().length);
        // a creature whose ability IS its attack keeps the distance that ability needs
        const own = kit_?.basic === false ? (kit_.moves.find(v => v.on === 'basic') ?? kit_.moves[0])?.range ?? [0, 3] : null;
        const keep = own ? Math.max(1.2, own[0] + .4, Math.min(3.5, own[1] * .65)) : 0;
        const near_ = kit_ ? abil.reach(m) - .4 : Infinity;            // a trick is ready but its mark is too far off
        if (m.lunge > 0) { m.lunge -= dt; if (d > m.target.r + .6) walk(m, m.x + Math.sin(m.face), m.z + Math.cos(m.face), 9, dt, true); }
        else if (m.back > 0 && !D.ranged) moving = walk(m, m.x - dx, m.z - dz, speed * .9, dt, fly);
        else if (d > near_ && near_ > .8 && path) moving = walk(m, prey.x, prey.z, speed, dt, fly);
        else if (keep) {
          m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 8);
          if (d > keep + .5 || !clear) {
            if (m.think <= 0) { m.think = .5 + Math.random() * .3; m.path = path ? [] : wayTo(m, prey); }
            const c = m.path[0];
            if (c) { const [px, pz] = waypoint(c); moving = walk(m, px, pz, speed, dt, fly); if (Math.hypot(px - m.x, pz - m.z) < .4) m.path.shift(); }
            else { moving = walk(m, prey.x, prey.z, speed, dt, fly); if (run.deep && !moving) m.detour = 2.5; }
          } else if (d < keep - 1.2) moving = walk(m, m.x - dx, m.z - dz, speed * .7, dt, fly);
          else moving = walk(m, m.x - dz / (d || 1) * (m.id % 2 ? 1 : -1), m.z + dx / (d || 1) * (m.id % 2 ? 1 : -1), speed * .35, dt, false);
        }
        else if (turns && m.rest <= 0 && !(W.bomb && kit_ && m.born >= 1 && (m._ab?.last ?? -1) < 0 && (m.fuse = (m.fuse ?? 6) - dt) > 0) && d < W.reach * (W.charge || W.ranged || W.leaper || W.bomb || W.burrow ? 1 : m.k) + .01 && clear && (!W.charge || d > 2)) {
          m.wind = .001; m.face = Math.atan2(dx, dz); m.use = W;
          // the spot it warns is the spot it goes for, and its blast still reaches whoever stood still
          if (W.leaper || W.burrow) [m.bx, m.bz] = landing(m, prey, Math.min(W.big ? 1.8 : 1.15, m.target.r + (W.big ? .8 : .5)), m.scale > 1.2);
          if (W.slam) [m.bx, m.bz] = [m.x + Math.sin(m.face) * 1.8, m.z + Math.cos(m.face) * 1.8];
          if (W.spin) [m.bx, m.bz] = [m.x, m.z];
          if (W.charge) warn({ x: m.x, z: m.z, dir: m.face, len: 11 * .75 + rushR(D), width: rushR(D) * 2, time: W.wind });      // as wide and long as the rush hits
          if (W.slam) warn({ x: m.bx, z: m.bz, r: 2.7, time: W.wind });
          if (W.leaper) warn({ x: m.bx, z: m.bz, r: W.big ? 2.2 : 1, time: W.wind + .45 });
          if (W.bomb) warn({ x: m.x, z: m.z, r: 2.4, time: W.wind, color: '#ffb02e', fx: 'boom', dmg: W.dmg, knock: 14 });
          if (W.burrow) warn({ x: m.bx, z: m.bz, r: W.big ? 2.8 : 1.3 * m.k + .2, time: W.wind, color: '#ffb02e' });
          if (W.spin) warn({ x: m.bx, z: m.bz, r: W.reach * m.k + .2, time: W.wind });
          if (W.blink && d < 4) { emit(m.x, m.y + .8, m.z, '#ff5ef0', { n: 20, speed: 3 }); for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, x = prey.x + Math.sin(a) * 7, z = prey.z + Math.cos(a) * 7; if (!api.solid(api.toCell(x), api.toCell(z)) && api.hazardAt(x, z) !== 1 && !wallBetween(prey, x, z)) { m.x = x; m.z = z; break; } } emit(m.x, m.y + .8, m.z, '#ff5ef0', { n: 20, speed: 3 }); }
        } else if (!(D.ranged && d < 6 && clear)) {
          if (D.ranged && d < 3) moving = walk(m, m.x - dx, m.z - dz, speed, dt, false);
          else if (!D.ranged && !D.charge && !D.leaper && !D.bomb && d < 6 && d > 1 && path) {   // surround rather than queue up
            const wait = !turns || m.rest > .25, ring2 = wait ? D.reach + 1.3 : D.reach * .55, a = m.slot + (wait ? t * .7 * (m.id % 2 ? 1 : -1) : 0);
            let gx = prey.x + Math.sin(a) * ring2, gz = prey.z + Math.cos(a) * ring2;
            if (api.solid(api.toCell(gx), api.toCell(gz)) || !fly && (api.hazardAt(gx, gz) === 1 || lavaBetween(m, { x: gx, z: gz }))) { gx = prey.x; gz = prey.z; }      // no standing room there
            moving = walk(m, gx, gz, speed * (wait ? .7 : 1.1), dt, fly); m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 8);
            if (run.deep && !moving && Math.hypot(gx - m.x, gz - m.z) > .5) m.detour = 2.5;      // a ledge between: go round
          } else if (D.weave && path && d > 2 && d < 8) {
            const zig = Math.sin(t * 5 + m.id) * .9; moving = walk(m, m.x + dx / d - dz / d * zig, m.z + dz / d + dx / d * zig, speed, dt, false);
          } else if (d > (D.charge ? 2 : D.reach * .75)) {
            if (m.think <= 0) { m.think = .5 + Math.random() * .3; m.path = path ? [] : wayTo(m, prey); }
            const c = m.path[0];
            if (c) {
              const [px, pz] = waypoint(c); moving = walk(m, px, pz, speed, dt, fly); if (Math.hypot(px - m.x, pz - m.z) < .4 || run.deep && !moving) m.path.shift();
              if (!moving && !run.deep) walk(m, api.toWorld(api.toCell(m.x)), api.toWorld(api.toCell(m.z)), speed, dt, fly);      // snagged on a lava lip: square up first
            } else { moving = walk(m, prey.x, prey.z, speed, dt, fly); if (run.deep && !moving) m.detour = 2.5; }
          }
        } else { moving = walk(m, m.x - dz / (d || 1) * (m.id % 2 ? 1 : -1), m.z + dx / (d || 1) * (m.id % 2 ? 1 : -1), speed * .55, dt, false); m.face = turnTo(m.face, Math.atan2(dx, dz), dt * 12); }   // archers strafe
      }
    }
    const rushing = m.charging > 0 || m.wind > 0 && !!m.use?.charge;      // nothing may nudge or turn it off its painted lane
    if (prey.alive && !(m.leap > 0) && !rushing && !glued) giveRoom(m, prey, m.target.r + .4, dt, m.face + Math.PI);
    if (rushing) { const s = Math.sin(m.face), c = Math.cos(m.face), along = m.kx * s + m.kz * c; m.kx = s * along; m.kz = c * along; }
    else if (!glued) for (const o of run.mobs) if (o !== m && !o.dead) { const ex = m.x - o.x, ez = m.z - o.z, q = Math.hypot(ex, ez), min = m.target.r + o.target.r + .3; if (q > .001 && q < min) walk(m, m.x + ex, m.z + ez, (min - q) * 4, dt, false); }
    if (Math.hypot(m.kx, m.kz) > .05) { const nx = m.x + m.kx * dt, nz = m.z + m.kz * dt; if (!api.solid(api.toCell(nx), api.toCell(m.z))) m.x = nx; if (!api.solid(api.toCell(m.x), api.toCell(nz))) m.z = nz; const f = Math.exp(-9 * dt); m.kx *= f; m.kz *= f; }
    if (run.deep) ground3(m, dt); else m.y = api.heightAt(m.x, m.z);
    m.moving += ((moving ? 1 : 0) - m.moving) * Math.min(1, dt * 10); m.gait += dt * speed * 1.6 * m.moving + (m.charging > 0 ? dt * 6 : 0);
    animateMob(m, dt, t);
    return true;
  }
  function animateMob(m, dt, t) {
    const tg = m.target;
    Object.assign(tg, { x: m.x, y: m.y, z: m.z });
    m.rig.root.position.set(m.x, m.y - (1 - m.born) * 1.2, m.z); m.rig.root.rotation.order = 'YXZ'; m.rig.root.rotation.y = m.face;
    const flinch = Math.max(0, tg.flashT) * 2.2, wind = ease(clamp(m.wind, 0, 1)), k = m.strike;
    m.hop = Math.max(0, (m.hop ?? 0) - dt);
    const breathe = Math.sin(t * 3.4 + m.id) * .025, pop = m.born < 1 ? outBack(m.born) : 1;
    const squash = wind * .16 - (k > .6 ? (k - .6) * .5 : 0) + flinch, size = m.scale * (bit(m, 11) ? .65 : 1);
    m.rig.root.scale.set(size * pop * (1 + squash * .8), size * pop * (1 - squash + breathe) * (m.stun > 0 ? .92 : 1), size * pop * (1 + squash * .8));
    m.rig.root.rotation.x = (m.d.spin || m.d.burrow ? 0 : -wind * .28 + (k > 0 ? Math.sin(k * Math.PI) * .42 : 0)) + m.moving * .09 - flinch * .9;
    m.rig.root.rotation.z = flinch * 1.4 * (m.id % 2 ? 1 : -1) + (m.stun > .3 ? Math.sin(t * 18) * .08 : 0);
    m.rig.root.position.y += Math.sin(m.hop / .28 * Math.PI) * .8 + (k > 0 ? Math.sin(k * Math.PI) * .22 : 0);
    m.rig.flash(tg.flashT > .05);
    if (m.d.still) { m.rig.root.rotation.set(flinch * .4, m.face, flinch * .6 * (m.id % 2 ? 1 : -1)); }
    if (m.charging > 0 && Math.random() < dt * 30) fx.sparks(m.x, m.y + .2, m.z, '#c8b8a0', 2, 3, 2, .3);
    if (!bit(m, 5) && !bit(m, 16)) m.rig.pose(m, t);              // frozen solid holds its pose
    statusSparks(m, tg.height, dt);
    if (m.stun > 0 && Math.random() < dt * 12) emit(m.x, m.y + tg.height, m.z, ['#cdefff', '#fff'], { n: 1, speed: .8, up: .6 });
    if (m.elite && Math.random() < dt * 9) emit(m.x + rand(-.5, .5), m.y + .2, m.z + rand(-.5, .5), ['#ffd23d', '#ff8c32'], { n: 1, speed: .2, up: 1.6, g: -1.5, life: .7 });
    abil.show(m, bitsFor(m), dt);
  }

  /* ---------- what a creature's own hooks may do (host only; all of it reaches guests) ---------- */
  function spawnKin(m, x, z) {
    const all = liveMobs();
    if (!run.host || all.length >= 30 || all.filter(o => o.small).length >= 8) return null;
    let i = api.toCell(x), j = api.toCell(z);
    if (api.solid(i, j)) { x = m.x; z = m.z; i = api.toCell(x); j = api.toCell(z); }
    const o = spawnMob(m.d.sig ?? m.type, i, j, false, undefined, true);       // a champion's young are ordinary small ones
    Object.assign(o, { x, z, awake: true, born: 0, area: m.area, kin: true, tag: m.tag }); o.data.kin = true; o.max = o.hp = Math.max(1, Math.round(o.max * .4));
    return o;
  }
  function heal(m, amount) {
    if (!m || m.dead) return;
    m.hp = Math.min(m.max, m.hp + amount); emit(m.x, m.y + 1.2, m.z, ['#7dff8a', '#fff'], { n: 8, speed: 1, up: 2.4, g: -1 });
  }
  const hookOf = m => abil.kitOf(m) ? undefined : HOOKS[m.type] ?? (m.d.sig ? HOOKS[m.d.sig] : undefined);
  // a ring of bolts born in the middle of a body would all hit whoever stands against it
  const hookBolt = (x, y, z, dir, ...rest) => {
    const m = run.actor, out = m && Math.hypot(x - m.x, z - m.z) < .8 ? .8 : 0;
    bolt(x + Math.sin(dir) * out, y, z + Math.cos(dir) * out, dir, ...rest);
  };
  const hookCtx = { warn: o => warn(o), blast: o => blast(o), bolt: hookBolt, spawnKin, heal, solid: api.solid, toCell: api.toCell, emit, tone };

  /* ---------- taking damage from the player ---------- */
  function damageNumber(x, y, z, n, crit) { floatText(x, y, z, (crit ? '★' : '') + n, crit ? '#ff8c32' : '#ffd23d'); }
  const stunFor = w => w?.freeze ?? (w?.bubble ? 2.5 : w?.flat ? 1.2 : 0);
  function hitMob(o, wid, damage, knock, dx, dz, w, st) {
    const boss = o.boss, m = boss ? run.boss : o.mob;
    if (!m || m.dead || (boss && (m.intro > 0 || m.invuln > 0))) return;
    // catalog weapons come priced; the classics have their own dungeon numbers. Bosses take less from the top shelves.
    const made = gear.uses(w), beast = me.formT > 0;
    if (!made && !beast) damage *= gear.classic(wid);
    damage *= ST.damageOut();                                     // tiny goblins and chickens hit soft
    if (boss) damage *= made ? w.bossMul ?? 1 : beast ? 1 : gear.bossMul(wid);
    if (!(damage > 0)) return deal(boss ? 0 : m.id, 0, dx, dz, knock, 0, st);          // a shove or a status alone
    if (wid && !beast) gear.pep.landed();
    const crit = Math.random() < .18 * has('crit') + .04 * stat('arc');
    const plus = me.slots[me.cur]?.plus ?? 0;
    const dmg = Math.max(1, Math.round(damage * power(plus) * (crit ? 3 : 1)));
    o.flashT = .12; o.hurtX = dx; o.hurtZ = dz;
    damageNumber(o.x + rand(-.3, .3), o.y + (o.height ?? 1.6), o.z, dmg, crit);
    emit(o.x, o.y + (boss ? 1.6 : .7), o.z, ['#fff', '#ffd23d', m.color], { n: boss ? 14 : 9, speed: 4, life: .35 });
    deal(boss ? 0 : m.id, dmg, dx, dz, knock, stunFor(w), st);
    if (has('chain') && Math.random() < .25 * has('chain')) {
      const other = targets().find(q => q !== o && Math.hypot(q.x - o.x, q.z - o.z) < 4.5);
      if (other) { for (let k = 0; k <= 6; k++) emit(o.x + (other.x - o.x) * k / 6 + rand(-.2, .2), o.y + .9 + rand(-.2, .2), o.z + (other.z - o.z) * k / 6, ['#7ef9ff', '#fff36b'], { n: 2, speed: .3, up: 0, g: 0, life: .2 }); const share = Math.round(dmg * .4); damageNumber(other.x, other.y + 1.4, other.z, share); deal(other.boss ? 0 : other.mob.id, share, 0, 0, 0, 0); tone(1500, 100, .15, 'sawtooth', .08); }
    }
  }
  function deal(id, dmg, dx, dz, knock, stun, st) {      // id 0 is the boss
    const codes = st?.length ? st.slice(0, 2) : null;
    if (run.host) return applyHit(id, dmg, dx, dz, knock, stun, api.myPeer(), codes);
    run.hits.push({ n: ++run.hseq, id, dmg, dx: Math.round(dx * 100) / 100, dz: Math.round(dz * 100) / 100, knock, stun, st: codes ? codes[0] + 32 * (codes[1] ?? 0) : 0, born: run.time });
    if (run.hits.length > 24) run.hits.shift();
  }
  function applyHit(id, dmg, dx, dz, knock, stun, by, st) {
    if (!id) {
      const b = run.boss;
      if (!b || b.dead || b.intro > 0 || b.invuln > 0 || !b.target.visible) return;
      if (b.custom?.damageIn) dmg = b.custom.damageIn(b, dmg);      // the big fights decide what a blow is worth
      if (b.ws?.[12]) dmg = Math.round(dmg * 1.25);
      if (st && !b.custom) ail(b, st, dmg, by, true);
      if (dmg > 0) { b.hp -= dmg; b.target.flashT = .12; }
      if (b.hp <= 0) killBoss();
      return;
    }
    const m = run.mobs.find(m => m.id === id);
    if (!m || m.dead) return;
    if (m.ws?.[12]) dmg = Math.round(dmg * 1.25);
    if (abil.kitOf(m)) dmg = abil.hurt(m, dmg, dx, dz, by);        // shields, mirrors, tricks that answer a blow
    if (m.d.guard && m.stun <= 0 && m.wind <= 0 && dmg > 0 && dx * Math.sin(m.face) + dz * Math.cos(m.face) < -.35) {   // shield up
      dmg = Math.max(1, Math.round(dmg * .3)); knock *= .2; fx.sparks(m.x + Math.sin(m.face) * .5, m.y + 1, m.z + Math.cos(m.face) * .5, ['#fff', '#ffd23d'], 18, 10, 3); floatText(m.x, m.y + 2, m.z, 'BLOCK', '#c8ccd8'); tone(1800, 900, .08, 'square', .1);
    }
    if (dmg > 0) { m.hp -= dmg; m.target.flashT = .12; if (m.ws?.[8]) delete m.ws[8]; }       // a blow wakes a sleeper
    m.target.hurtX = dx; m.target.hurtZ = dz; m.awake = true;
    if (m.tag === 'den') wakeDen();
    const push = Math.sign(knock) * Math.abs(knock) * (m.d.still || m.type === 'brute' ? .08 : m.elite ? .35 : .7);
    m.kx += dx * push; m.kz += dz * push;
    if (m.d.still) { if (dmg > 0) fx.sparks(m.x, m.y + 1, m.z, [m.color, '#fff'], 10, 6, 3); }
    else if (stun) m.stun = m.type === 'brute' ? stun * .35 : stun; else if (dmg > 0 && !m.elite && m.type !== 'brute' && m.wind < (m.d.burrow ? .22 : .6)) { m.wind = 0; m.stun = .16; }
    if (st) ail(m, st, dmg, by, false);
    if (m.hp <= 0) killMob(m, by);
  }
  function gainXp(n) {
    run.xp += n;
    while (run.xp >= run.level * 40) {
      run.xp -= run.level * 40; run.level++; me.hp = Math.min(100, me.hp + (run.floor <= 2 ? 60 : TUNE.levelHeal)); run.points++; showPoints();
      ring(me.x, me.y, me.z, '#ffd23d', 4, .7); emit(me.x, me.y + .5, me.z, ['#ffd23d', '#fff'], { n: 50, up: 7, g: 2 }); api.callout('LEVEL ' + run.level); [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .12, 'square', .08, i * .08));
    }
  }
  function killMob(m, by, quiet) {          // host only; quiet: swept away, so no loot and no last tricks
    run.killed.push({ id: m.id, by, born: run.time });
    killFx(m, by);
    if (quiet) return;
    const back = run.fy; level(m.y); try { spoils(m, by); } finally { level(back); }
  }
  function spoils(m, by) {
    if (abil.kitOf(m)) abil.death(m, by);
    if (m.tag === 'decoy' || m.summoned) return;                  // called up by an ability: no hoard in them
    if (hookOf(m)?.death) { run.actor = m; attempt(m.type, () => hookOf(m).death(m, hookCtx)); run.actor = null; }
    if (m.type === 'slime' && m.scale >= 1 && Math.random() < (m.elite ? 1 : .45)) for (const side of [-1, 1]) {
      const x = m.x + side * .7; if (api.solid(api.toCell(x), api.toCell(m.z))) continue;
      const o = spawnMob('slime', api.toCell(x), api.toCell(m.z), false); o.x = x; o.z = m.z; o.scale = .65; o.max = o.hp = Math.round(o.max * .45); o.awake = true; o.tag = m.tag; o.kx = side * 9; o.rest = .9; o.target.r = o.d.r * .65;
    }
    if (m.type === 'brute') dropLoot(m.x, m.z, [weapon('champion', m.d.sig), 40, 44, 43, 43, 43, 43], m.y);
    const booms = api.boomsOf(by);
    if (booms) { ring(m.x, m.y, m.z, '#ff8c32', 2.6); emit(m.x, m.y + .5, m.z, ['#ff8c32', '#ffd23d'], { n: 24, speed: 7 }); for (const q of run.mobs) if (!q.dead && Math.hypot(q.x - m.x, q.z - m.z) < 2.6) applyHit(q.id, Math.round(14 * booms * (1 + hard() * .1)), 0, 0, 0, 0, by); }
    const drop = Math.random();
    if (m.elite && !m.plainLoot) return dropLoot(m.x, m.z, [weapon('elite', m.type), 40, 43, 43], m.y);
    const found = m.type === 'brute' || m.kin || m.small ? null : weapon('trash', m.type);      // hatchlings carry nothing
    if (found != null) api.drop(m.x, m.z, [found], m.y);
    else if (drop < TUNE.soupChance) api.drop(m.x, m.z, [40], m.y);
    else if (drop < .46) api.drop(m.x, m.z, [43], m.y);
  }
  function killFx(m, by) {                  // what everyone sees, and shared experience
    m.dead = .001; m.bar.remove(); run.kills++;
    fx.shatter(m.rig.root, m.target.hurtX, m.target.hurtZ, m.elite ? 1.4 : 1); m.rig.root.visible = false; fx.shock(m.x, m.y + .8, m.z, m.color, m.elite ? 2.6 : 1.5, .28); fx.sparks(m.x, m.y + .8, m.z, [m.color, '#fff'], 24, 12, 6); fx.scorch(m.x, m.y, m.z, .8 * m.scale, m.color, 1.6);
    graves.set(m.id, { m, at: run.time }); dropLook(m);
    if (by === api.myPeer() && ST.current().mod?.key === 'mark') me.coins++;
    if (by === api.myPeer() && !m.d.still && m.type !== 'brute' && m.tag !== 'decoy') raiseShadow(m);
    emit(m.x, m.y + .7, m.z, [m.color, '#fff', '#ffc83d'], { n: 26, speed: 5, up: 4, life: .8 }); ring(m.x, m.y, m.z, m.color, 1.8, .3); tone(320, 60, .22, 'square', .1);
    if (m.tag !== 'decoy') gainXp(m.d.xp * (m.elite ? 3 : 1));
    if (by !== api.myPeer()) return;
    hitStop(m.elite ? .12 : .035);
    run.combo = run.comboT > 0 ? run.combo + 1 : 1; run.comboT = 3;
    if (has('vamp')) { me.hp = Math.min(100, me.hp + 4 * has('vamp')); emit(me.x, me.y + 1, me.z, '#ff5d5d', { n: 6, up: 3, g: -1 }); }
    if (run.combo === 3 || run.combo === 5 || run.combo === 8) api.callout(run.combo === 3 ? 'TRIPLE!' : run.combo === 5 ? 'MASSACRE!' : 'GOBLIN GOD!');
  }

  /* ---------- bosses ---------- */
  // things built from plain colour blocks get see-through copies of those shared colours, so a goblin behind them shows
  const thinned = new Map();
  function thin(root) {
    root.traverse(o => {
      const m = o.material;
      if (!o.isMesh || !m || o.userData.own || Object.values(kit.MATS).includes(m)) return;
      if (!thinned.has(m)) thinned.set(m, kit.seeThrough(m.clone(), 1.02, .6));
      o.material = thinned.get(m);
    });
  }
  const big = (parent, list, x, y, z) => part(parent, list, x, y, z);
  const BOSSES = {
    slimeking: {
      name: 'King Gloop', title: 'Ruler of the Ooze', color: '#4ade6a', hp: 620, radius: 1.3, speed: 1.6, height: 3.6, moves: ['leap', 'ringshot', 'summon', 'leap'],
      make() {
        const root = new THREE.Group(), body = group(root), crown = group(body, 0, 2.5), lids = group(body, 0, 1.55, 1.3), bits = [];
        big(body, [['#3fbf5c', 2.8, 1.5, 2.8, 0, .75, 0], ['#4ade6a', 2.4, .6, 2.4, 0, 1.8, 0], ['#6cf28a', 1.7, .4, 1.7, 0, 2.25, 0], ['#e8fff0', .5, .25, .06, -.6, 2.0, 1.22, 1]]);
        big(lids, [['#fff', .55, .55, .12, -.55, 0, .06, 1], ['#fff', .55, .55, .12, .55, 0, .06, 1], ['#111', .24, .3, .08, -.5, -.05, .14], ['#111', .24, .3, .08, .5, -.05, .14]]);
        big(body, [['#14522a', 1.3, .2, .08, 0, .85, 1.42], ['#fff', .2, .22, .1, -.4, .93, 1.44], ['#fff', .2, .22, .1, .4, .93, 1.44]]);
        big(crown, [['#ffd23d', 1.2, .3, 1.2, 0, 0, 0, 1], ['#ffd23d', .24, .55, .24, -.48, .38, .48, 1], ['#ffd23d', .24, .55, .24, .48, .38, .48, 1], ['#ffd23d', .24, .55, .24, -.48, .38, -.48, 1], ['#ffd23d', .24, .55, .24, .48, .38, -.48, 1], ['#ff2a6d', .26, .26, .08, 0, .02, .62, 1]]);
        for (let k = 0; k < 6; k++) bits.push(big(root, [['#6cf28a', .34, .34, .34, 0, 0, 0, 1]]));
        return { root, pose(b, t) {
          const breath = Math.sin(t * 3.2) * .05, sq = b.squash + breath;
          body.scale.set(1 + sq * .8, 1 - sq, 1 + sq * .8); body.rotation.z = Math.sin(t * 2.1) * .04;
          crown.position.y = 2.6 + Math.sin(t * 4) * .1 + Math.max(0, -b.squash) * 1.2; crown.rotation.y = t * .8; crown.rotation.z = Math.sin(t * 3) * .12 + b.squash * .5;
          lids.scale.y = Math.sin(t * 1.3) > .96 ? .1 : b.rage ? .6 : 1;
          bits.forEach((q, k) => { const a = t * 1.4 + k * 1.05; q.position.set(Math.sin(a) * (2 + breath * 6), .4 + Math.abs(Math.sin(t * 3 + k)) * 1.1, Math.cos(a) * 2); q.rotation.set(t * 3, t * 2 + k, 0); q.scale.setScalar(b.rage ? 1.4 : 1); });
        } };
      }
    },
    colossus: {
      name: 'The Bone Colossus', title: 'Warden of the Deep', color: '#d8d0b8', hp: 900, radius: 1.1, speed: 2, height: 4.4, moves: ['slam', 'sweep', 'ringshot', 'charge', 'slam'],
      make() {
        const bone = '#ded6bd', dark = '#8d8570';
        const root = new THREE.Group(), hips = group(root, 0, 1.5), chest = group(hips, 0, .3), head = group(chest, 0, 1.9), jaw = group(head, 0, -.2), legs = [-.55, .55].map(x => group(hips, x)), arms = [-1.15, 1.15].map(x => group(chest, x, 1.35)), elbows = arms.map(a => group(a, 0, -.85));
        const heart = big(chest, [['#ff3b4f', .42, .42, .42, 0, 0, 0, 1]], 0, .8, .1);
        for (const l of legs) big(l, [[bone, .34, .8, .34, 0, -.4, 0], [dark, .42, .26, .42, 0, -.8, 0], [bone, .28, .7, .28, 0, -1.1, 0], [bone, .5, .22, .72, 0, -1.4, .12]]);
        big(hips, [[dark, 1.3, .36, .7, 0, 0, 0], ['#7a1f2e', 1.1, .6, .5, 0, -.3, 0]]);
        big(chest, [[dark, .26, 1.5, .26, 0, .75, -.3], [bone, 1.7, .18, .8, 0, 1.35, 0], [bone, 1.55, .16, .76, 0, 1.0, 0], [bone, 1.3, .16, .7, 0, .66, 0], [bone, 1.0, .16, .6, 0, .32, 0], [bone, .7, .55, .7, -1.05, 1.55, 0], [bone, .7, .55, .7, 1.05, 1.55, 0], ['#8d8a99', .16, .5, .16, -1.25, 2.0, 0], ['#8d8a99', .16, .5, .16, 1.25, 2.0, 0]]);
        big(head, [[bone, 1.05, .85, .95, 0, .25, 0], ['#15101f', .28, .26, .05, -.26, .28, .49], ['#15101f', .28, .26, .05, .26, .28, .49], [dark, .2, .5, .2, -.6, .75, 0], [dark, .2, .5, .2, .6, .75, 0], [bone, .2, .3, .2, -.7, 1.05, 0], [bone, .2, .3, .2, .7, 1.05, 0]]);
        eyes(head, .28, .52, .26, '#ff3b4f', .14); big(jaw, [[bone, .8, .24, .7, 0, -.1, .1], ['#fff', .1, .14, .08, -.25, .06, .42], ['#fff', .1, .14, .08, 0, .06, .42], ['#fff', .1, .14, .08, .25, .06, .42]]);
        arms.forEach((a, k) => { big(a, [[bone, .34, .85, .34, 0, -.42, 0], [dark, .42, .3, .42, 0, -.85, 0]]); big(elbows[k], [[bone, .3, .8, .3, 0, -.4, 0], [bone, .48, .4, .48, 0, -.95, 0]]); });
        const club = group(elbows[1], 0, -.95);
        big(club, [['#5a3a1c', .24, .24, 1.6, 0, 0, .7], ['#8d8a99', .85, .85, .9, 0, 0, 1.7], ['#c8c4d0', .22, 1.25, .22, 0, 0, 1.7], ['#c8c4d0', 1.25, .22, .22, 0, 0, 1.7]]);
        return { root, pose(b, t) {
          const s = Math.sin(b.gait * 1.5) * .55 * b.moving, w = ease(b.wind), k = b.strike;
          legs[0].rotation.x = s; legs[1].rotation.x = -s; hips.position.y = 1.5 + Math.abs(Math.cos(b.gait * 1.5)) * .18 * b.moving + Math.sin(t * 2) * .05;
          let a0 = -s * .7 - .1, a1 = s * .7 - .3, e0 = -.35, e1 = -.6, bend = .12, twist = Math.sin(b.gait * 1.5) * .12 * b.moving;
          if (b.move === 'slam') { a0 = a1 = -2.9 * w; e0 = e1 = -.3 - w * .5; bend = -.4 * w; if (k > 0) { const p = outBack(Math.min(1, (1 - k) * 3)); a0 = a1 = -2.9 + p * 2.4; bend = -.4 + p * 1.15; hips.position.y -= p * .35; } }
          else if (b.move === 'sweep') { a1 = -1.5 * w; e1 = -.1; twist = -1.5 * w; if (k > 0) { const p = ease(Math.min(1, (1 - k) * 2.4)); a1 = -1.5; twist = -1.5 + p * 3.1; bend = .3; } }
          else if (b.move === 'charge') { bend = .7 * Math.max(w, b.charging > 0 ? 1 : 0); a0 = a1 = .6 * w; }
          else if (b.move === 'ringshot' || b.move === 'summon') { a0 = a1 = -1.2 * w; e0 = e1 = -1.4 * w; bend = -.35 * w + k * .6; }
          arms[0].rotation.set(a0, 0, -.18 - (b.move === 'ringshot' ? w * .9 : 0)); arms[1].rotation.set(a1, 0, .18 + (b.move === 'ringshot' ? w * .9 : 0)); elbows[0].rotation.x = e0; elbows[1].rotation.x = e1;
          chest.rotation.set(bend, twist, 0); head.rotation.set(-bend * .6 + Math.sin(t * 1.7) * .08, -twist * .7 + Math.sin(t * .9) * .15, 0);
          jaw.rotation.x = .12 + (b.wind > 0 || b.invuln > 0 ? .55 + Math.sin(t * 30) * .08 : Math.abs(Math.sin(t * 2)) * .08);
          heart.scale.setScalar(1 + Math.abs(Math.sin(t * (b.rage ? 11 : 4))) * .5); heart.rotation.y = t * 3;
        } };
      }
    },
    wyrm: {
      name: 'Skaldrith the Frost Wyrm', title: 'The Endless Winter', color: '#7ad8ff', hp: 1500, radius: 1.1, speed: 3.6, height: 3.6, final: true, moves: ['breath', 'charge', 'ringshot', 'breath', 'spiral'],
      make() {
        const root = new THREE.Group(), head = group(root, 0, 2), jaw = group(head, 0, -.3, .2), wings = [-1, 1].map(side => { const w = group(root), tip = group(w, side * 2, 0, 0); big(w, [['#2f6fb6', 2, .12, .25, side, 0, .3], ['#8fe4ff', 1.9, .05, 1.3, side, -.02, -.4, 1]]); big(tip, [['#2f6fb6', 1.8, .1, .18, side * .9, 0, .3], ['#bff2ff', 1.6, .04, .95, side * .8, -.02, -.2, 1], ['#ffffff', .2, .2, .2, side * 1.8, 0, .3]]); return { w, tip, side }; });
        big(head, [['#3f8fd6', 1.2, .85, 1.3, 0, 0, 0], ['#6cc4f0', .85, .45, .8, 0, -.1, .95], ['#e8fbff', .18, .7, .18, -.45, .65, -.35], ['#e8fbff', .18, .7, .18, .45, .65, -.35], ['#e8fbff', .16, .35, .3, -.55, 1.0, -.65, 1], ['#e8fbff', .16, .35, .3, .55, 1.0, -.65, 1], ['#fff', .1, .22, .1, -.3, -.42, 1.25], ['#fff', .1, .22, .1, .3, -.42, 1.25], ['#bff2ff', .3, .3, .2, 0, .5, .2, 1]]);
        eyes(head, .2, .68, .42, '#ffffff', .2); big(jaw, [['#2f6fb6', .8, .22, 1.3, 0, -.15, .55], ['#fff', .1, .18, .1, -.28, .02, 1.1], ['#fff', .1, .18, .1, .28, .02, 1.1]]);
        const segs = Array.from({ length: 14 }, (_, k) => { const s = 1 - k / 19; return big(root, [[k % 2 ? '#3f8fd6' : '#4aa6e6', .95 * s, .8 * s, .9 * s, 0, 0, 0], ['#d8f6ff', .6 * s, .2 * s, .7 * s, 0, -.42 * s, 0], ['#e8fbff', .14, .45 * s, .3 * s, 0, .55 * s, 0, 1]]); });
        const trail = [];
        return { root, world: true, pose(b, t) {
          const lift = b.move === 'breath' ? b.wind * .9 : b.move === 'charge' && b.charging > 0 ? -1.1 : 0;
          const hy = b.y + 2.1 + Math.sin(t * 2) * .35 + lift, sway = Math.sin(t * 2.6) * .45;
          const hx = b.x + Math.cos(b.face) * sway, hz = b.z - Math.sin(b.face) * sway;
          head.position.set(hx, hy, hz); head.rotation.set(b.move === 'breath' ? -b.wind * .45 + b.strike * .6 : Math.sin(t * 2) * .1, b.face, Math.sin(t * 2.6) * .12);
          jaw.rotation.x = b.breathing > 0 || b.invuln > 0 ? .75 + Math.sin(t * 40) * .06 : b.wind * .6 + .08;
          if (!trail.length || Math.hypot(trail[0].x - hx, trail[0].z - hz) > .08) { trail.unshift({ x: hx, y: hy, z: hz }); if (trail.length > 260) trail.pop(); }
          let at = 0, run_ = 0, prev = trail[0];
          segs.forEach((s, k) => {                                  // body follows the path the head took, with a travelling wave
            const want = .85 + k * .55;
            while (at < trail.length - 1 && run_ < want) { at++; run_ += Math.hypot(trail[at].x - trail[at - 1].x, trail[at].z - trail[at - 1].z); }
            const p = trail[at], short = Math.max(0, want - run_), px = p.x - Math.sin(b.face) * short, pz = p.z - Math.cos(b.face) * short;
            s.position.set(px, Math.max(b.y + .45, p.y - k * .09 + Math.sin(t * 4 - k * .65) * .32), pz);
            s.rotation.set(Math.cos(t * 4 - k * .65) * .25, Math.atan2(prev.x - px, prev.z - pz), Math.sin(t * 3 - k * .5) * .2); prev = { x: px, z: pz };
          });
          const flap = Math.sin(t * (b.rage ? 7 : 4.2));
          wings.forEach(({ w, tip, side }) => { w.position.copy(segs[2].position); w.rotation.set(0, segs[2].rotation.y, side * (flap * .65 - b.wind * .5)); tip.rotation.z = side * Math.sin(t * (b.rage ? 7 : 4.2) - 1) * .6; });
        } };
      }
    },
    titan: {
      name: 'Pyroklast', title: 'The Molten Titan', color: '#ff6a1f', hp: 1700, radius: 1.3, speed: 1.7, height: 5, final: true, moves: ['fists', 'slam', 'fists', 'ringshot', 'sweep'],
      make() {
        const rock = '#3a2a30', hot = '#ff6a1f';
        const root = new THREE.Group(), torso = group(root, 0, 1.6), head = group(torso, 0, 2.4), core = group(torso, 0, 1.2, .5), legs = [-.7, .7].map(x => group(root, x, 1.5)), shards = group(torso, 0, 2);
        for (const l of legs) big(l, [[rock, .8, 1.1, .8, 0, -.55, 0], [hot, .84, .12, .84, 0, -.7, 0, 1], [rock, 1, .45, 1.2, 0, -1.28, .12]]);
        big(torso, [[rock, 1.4, .8, 1, 0, .4, 0], [rock, 2.5, 1.4, 1.5, 0, 1.4, 0], [hot, 2.52, .1, 1.52, 0, 1.0, 0, 1], [hot, .14, 1.0, .1, -.6, 1.5, .76, 1], [hot, .14, .8, .1, .7, 1.3, .76, 1], [rock, .9, .7, 1, -1.5, 2.0, 0], [rock, .9, .7, 1, 1.5, 2.0, 0], ['#ffd23d', .3, .7, .3, -1.6, 2.6, 0, 1], ['#ffd23d', .3, .7, .3, 1.6, 2.6, 0, 1]]);
        big(head, [[rock, 1, .8, .9, 0, .2, 0], [hot, .75, .18, .1, 0, -.05, .46, 1], [rock, .25, .7, .25, -.45, .8, 0], [rock, .25, .7, .25, .45, .8, 0], ['#ffd23d', .18, .3, .18, -.45, 1.25, 0, 1], ['#ffd23d', .18, .3, .18, .45, 1.25, 0, 1]]); eyes(head, .28, .47, .24, '#fff36b', .18);
        big(core, [['#ffd23d', .7, .7, .5, 0, 0, 0, 1], ['#ffffff', .34, .34, .62, 0, 0, 0, 1]]);
        for (let k = 0; k < 8; k++) big(shards, [[k % 2 ? rock : hot, .34, .5, .34, Math.sin(k * .785) * 2.3, 0, Math.cos(k * .785) * 2.3, k % 2 ? 0 : 1]]);
        const fists = [-1, 1].map(side => { const f = group(root); big(f, [[rock, 1.1, 1, 1.1, 0, 0, 0], [hot, 1.14, .14, 1.14, 0, .1, 0, 1], ['#ffd23d', .2, .2, .2, 0, .55, .4, 1], [rock, .3, .6, .9, side * .62, 0, .1]]); return { f, side }; });
        return { root, fists, pose(b, t) {
          const s = Math.sin(b.gait * 1.3) * .5 * b.moving, w = ease(b.wind);
          legs[0].rotation.x = s; legs[1].rotation.x = -s; torso.position.y = 1.6 + Math.abs(Math.cos(b.gait * 1.3)) * .15 * b.moving + Math.sin(t * 1.8) * .08;
          torso.rotation.set(b.move === 'slam' ? -w * .45 + b.strike * .7 : b.invuln > 0 ? -.3 : .08, b.move === 'sweep' ? -w * 1.3 + (b.strike > 0 ? (1 - b.strike) * 3.6 : 0) : Math.sin(t * .8) * .08, 0);
          head.rotation.set(Math.sin(t * 1.4) * .1 - b.wind * .3, Math.sin(t * .7) * .2, 0);
          core.rotation.z = t * 2.5; core.scale.setScalar(1 + Math.abs(Math.sin(t * (b.rage ? 10 : 3))) * .25 + w * .4);
          shards.rotation.y = t * (b.rage ? 2.4 : .9); shards.position.y = 2 + Math.sin(t * 2.2) * .3; shards.scale.setScalar(b.invuln > 0 ? 1.6 : 1);
          fists.forEach(({ f, side }, k) => {
            let x = side * (2.3 + Math.sin(t * 1.7 + k * 3) * .15), y = 2 + Math.sin(t * 2.3 + k * 3.1) * .25, z = .4 + s * side;
            if (b.move === 'slam') { y += w * 3 - (b.strike > 0 ? 4.2 * Math.min(1, (1 - b.strike) * 4) : 0); x *= 1 - w * .45; z += w * .3 + (b.strike > 0 ? 1.4 : 0); }
            if (b.move === 'sweep') { x = side * 3; y = 1.2; z = 1; }
            if (b.move === 'fists' && b.fist?.side === side) { const q = b.fist; x = q.x; y = q.y; z = q.z; f.rotation.set(q.spin, 0, 0); } else f.rotation.set(-w * .8, Math.sin(t + k) * .2, side * .1);
            f.position.set(x, y, z);
          });
        } };
      }
    },
    voidking: {
      name: 'Mordax the Void King', title: 'Devourer of Loot', color: '#b06bff', hp: 1350, radius: 1, speed: 2.8, height: 4.6, final: true, moves: ['blink', 'spiral', 'blades', 'ringshot', 'summon', 'blink'],
      make() {
        const robe = '#1d1033', trim = '#b06bff';
        const root = new THREE.Group(), body = group(root, 0, 1.2), head = group(body, 0, 2.1), crown = group(head, 0, .9), halo = group(body, 0, 1.6, -.7), orbit = group(body, 0, 1.2), hands = [-1, 1].map(side => ({ h: group(body), side })), tails = [];
        big(body, [[robe, 1.3, 1.1, .9, 0, 1.1, 0], [robe, .95, .7, .7, 0, .35, 0], [trim, 1.34, .12, .94, 0, 1.55, 0, 1], [trim, .12, 1.4, .06, 0, .9, .47, 1], [robe, .6, .6, 1, -.95, 1.6, 0], [robe, .6, .6, 1, .95, 1.6, 0], ['#ff3bd4', .24, .24, .24, 0, 1.2, .52, 1]]);
        for (let k = 0; k < 7; k++) { const g = group(body, (k - 3) * .2, -.05, -.05 * (k % 2)); big(g, [[k % 2 ? robe : '#2c1850', .2, 1.2, .14, 0, -.6, 0]]); tails.push(g); }
        big(head, [['#6fe06a', .8, .65, .65, 0, .15, 0], ['#6fe06a', .5, .16, .12, -.6, .2, 0], ['#6fe06a', .5, .16, .12, .6, .2, 0], ['#15101f', .5, .12, .05, 0, -.1, .34], ['#fff', .1, .16, .06, -.16, -.06, .36], ['#fff', .1, .16, .06, .16, -.06, .36]]); eyes(head, .22, .36, .2, '#ff3bd4', .17);
        big(crown, [['#ffd23d', .9, .2, .8, 0, 0, 0, 1], ['#ffd23d', .14, .55, .14, -.36, .32, .3, 1], ['#ffd23d', .14, .75, .14, 0, .42, .3, 1], ['#ffd23d', .14, .55, .14, .36, .32, .3, 1], ['#ffd23d', .14, .55, .14, -.36, .32, -.3, 1], ['#ffd23d', .14, .55, .14, .36, .32, -.3, 1], ['#ff3bd4', .2, .2, .1, 0, .02, .42, 1]]);
        for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; big(halo, [[k % 2 ? trim : '#ff3bd4', .16, .55, .1, 0, 0, 0, 1]], Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0).rotation.z = -a; }
        const blades = Array.from({ length: 6 }, (_, k) => big(orbit, [['#e8d8ff', .14, .07, 1.5, 0, 0, .55, 1], ['#b06bff', .2, .1, 1.3, 0, 0, .55, 1], ['#ffd23d', .5, .12, .12, 0, 0, -.22, 1], ['#3b2468', .14, .14, .45, 0, 0, -.45]]));
        for (const { h, side } of hands) big(h, [['#6fe06a', .42, .42, .42, 0, 0, 0], ['#6fe06a', .12, .12, .36, -.14 * side, -.08, .3], ['#6fe06a', .12, .12, .36, .1 * side, -.08, .3], ['#ff3bd4', .2, .2, .2, 0, .36, 0, 1]]);
        return { root, pose(b, t) {
          const w = ease(b.wind);
          body.position.y = 1.3 + Math.sin(t * 2.2) * .22 + (b.move === 'blink' ? -w * .5 : w * .5); body.rotation.x = .1 * b.moving + b.strike * .35; body.rotation.y = b.move === 'spiral' && (b.strike > 0 || b.casting > 0) ? t * 14 : 0;
          head.rotation.set(Math.sin(t * 1.3) * .1 - w * .3, Math.sin(t * .8) * .25, Math.sin(t * 1.1) * .08); crown.position.y = .92 + Math.sin(t * 3) * .1; crown.rotation.y = t * 1.6;
          halo.rotation.z = t * (b.rage ? 3 : 1.2); halo.scale.setScalar(1 + w * .5 + (b.invuln > 0 ? .8 : 0));
          tails.forEach((g, k) => { g.rotation.x = Math.sin(t * 3.4 - k * .7) * .25 + .2 * b.moving; g.rotation.z = Math.sin(t * 2.6 + k) * .14; });
          const reach = b.move === 'blades' ? 2 + w * 1 + (b.casting > 0 ? 1.6 + Math.sin(t * 6) * .6 : 0) : 1.9;
          blades.forEach((bl, k) => { const a = t * (b.move === 'blades' && b.casting > 0 ? 7 : b.rage ? 2.6 : 1.3) + k * 1.047; bl.position.set(Math.sin(a) * reach, Math.sin(t * 3 + k * 2) * .35 * (b.casting > 0 ? .1 : 1) - (b.casting > 0 ? .9 : 0), Math.cos(a) * reach); bl.rotation.set(b.casting > 0 ? 0 : -.9, a, 0); });
          for (const { h, side } of hands) h.position.set(side * (1.35 - (b.move === 'ringshot' ? w * .9 : 0)), 1 + Math.sin(t * 2.8 + side) * .15 + w * 1.1, .7 + b.strike * .8);
        } };
      }
    }
  };

  const BOSS_KEYS = ['slimeking', 'colossus', 'wyrm', 'titan', 'voidking', 'finale', ...TITAN_IDS.map(id => 'tn_' + id)];


  /* ---------- signature abilities and the statuses they leave (abilities*.js, statuses.js) ----------
     The host picks what a monster does; every device gets the same event and judges only its own goblin. */
  const ST = api.statuses;
  const BOTTOMLESS = { 'fin-soup': 'butter', 'fin-salt': 'sneeze', 'fin-clap': 'flat', 'fin-ball': 'dizzy' };
  const graves = new Map();                     // the just beaten, so their last trick can still read them
  const bossSelf = {                            // the floor's boss as monster 0
    id: 0, type: 'boss', awake: true,
    get x() { return run.boss?.x ?? 0; }, set x(v) { if (run.boss) run.boss.x = v; },
    get y() { return run.boss?.y ?? 0; }, set y(v) {},
    get z() { return run.boss?.z ?? 0; }, set z(v) { if (run.boss) run.boss.z = v; },
    get face() { return run.boss?.face ?? 0; }, set face(v) { if (run.boss) run.boss.face = v; },
    get hp() { return run.boss?.hp ?? 0; }, set hp(v) { if (run.boss) run.boss.hp = v; },
    get max() { return run.boss?.max ?? 1; }, get dead() { return !run.boss || run.boss.dead ? 1 : 0; }, get stun() { return 0; }, set stun(v) {},
    get rig() { return run.boss?.rig; }, get d() { return run.boss?.def ?? {}; }, get target() { return run.boss?.target; }, get color() { return run.boss?.color; }
  };
  function bossAsMob() {
    const b = run.boss;
    if (!b || b.custom) return null;
    if (bossSelf.ref !== b) { bossSelf.ref = b; bossSelf.key = b.key; delete bossSelf._ab; }
    return bossSelf;
  }
  function mobById(id) {
    if (id === 0) return bossAsMob();
    const m = run.mobs.find(m => m.id === id);
    if (m) return m;
    const g = graves.get(id);
    return g && run.time - g.at < 1.2 ? g.m : null;
  }
  const abilityParty = () => [{ peer: api.myPeer(), x: me.x, y: me.y, z: me.z, face: me.face, alive: me.dead <= 0 && me.ghost <= 0, busy: me.attackT >= 0 || me.castT >= 0 && me.castT < .4, emote: me.emoteT > 0 && me.dead <= 0 ? me.emote : 0, zs: ST.pack() ?? '', roll: me.dodgeT > 0 }, ...api.mates()];
  const statusOf = peer => ST.read(peer === api.myPeer() ? ST.pack() : api.mates().find(q => q.peer === peer)?.zs);
  function abilitySpawn(type, x, z, { small, tag } = {}) {
    if (!run.host || !TYPES[type] || liveMobs().length >= TUNE.mobCap) return null;
    const i = api.toCell(x), j = api.toCell(z);
    if (api.solid(i, j)) return null;
    const o = spawnMob(type, i, j, false, undefined, !!small);
    Object.assign(o, { x, z, awake: true, born: 0, tag: tag ?? (rooms.busy() ? 'fr' : undefined), summoned: true });
    if (small) o.max = o.hp = Math.max(1, Math.round(o.max * .4));
    return o;
  }
  const bitsFor = m => run.host ? abil.bits(m) : m.bits ?? 0;
  const dropLook = m => { m.air = 0; abil.show(m, 0, 0); };
  const abil = createAbilities({
    THREE, scene, kit, fx, me, S: ST, emit, ring, tone, floatText,
    warn: o => warn(o), unwarn: w => { const k = run.tele.indexOf(w); if (k >= 0) { run.tele.splice(k, 1); dropWarning(w, false); } },
    strike: (dmg, dx, dz, knock) => strikePlayer(dmg, dx, dz, knock),
    myPeer: () => api.myPeer(), party: abilityParty, isHost: () => run.host,
    solid: api.solid, footing: (x, z) => footing(x, z), heightAt: api.heightAt, toCell: api.toCell, toWorld: api.toWorld, move: api.move,
    mobs: () => run.mobs, mob: mobById, spawn: abilitySpawn, heal: (m, n) => heal(m, n), time: () => run.ftime, floor: () => hard(),
    kill: (m, by) => { if (run.host && m && !m.dead && m.id) { m.hp = 0; killMob(m, by ?? '', true); } }
  });
  const KITS = { ...ABILITIES_A, ...ABILITIES_B, ...ABILITIES_C, ...ABILITIES_D, ...BOSS_KITS };
  abil.register(TYPE_KEYS, KITS, BOSS_KEYS);
  ST.bind({
    mob: mobById, party: abilityParty, move: api.move, footing: (x, z) => footing(x, z), heightAt: api.heightAt,
    // nothing sticks during a scene, a ride, a set piece, a boss's entrance or a relic choice: only where there is fighting
    safe: () => !run.on || run.cine > 0 || !!run.ride || frozen() || !FIGHTING.has(run.beat) || !!run.choosing || !!run.boss && run.boss.intro > .5
  });
  // a clean slate between places and beats: nothing a monster or an ultimate left behind follows anyone
  const FIGHTING = new Set(['calm', 'boss', 'temple']);       // the beats in which statuses can stick
  function cleanSlate() { ST.reset(); abil.clear(); gear.clear(); run.decoy = null; api.calm(); }
  function startBoss(key) {
    const def = BOSSES[key];
    if (def.custom) return startBig(key);
    const rig = def.make();
    run.cine = 3.4;
    const mid = def.final ? .75 : 1;
    const scale = hard() >= 9 ? 1.1 : 1, hp = Math.round(def.hp * mid * (1 + Math.max(0, hard() - 3) * .16) * TUNE.bossHp * TUNE.bossHpMult(party().length));
    const x = api.toWorld(20), z = api.toWorld(17);
    scene.add(rig.root); thin(rig.root);
    const b = run.boss = { key, def, rig, x, y: 0, z, face: 0, hp, max: hp, scale, color: def.color, intro: 3.4, invuln: 0, rage: false, move: null, wind: 0, strike: 0, cool: 1.5, gait: 0, moving: 0, squash: 0, charging: 0, casting: 0, breathing: 0, queue: [...def.moves], dead: 0, air: 0, fist: null };
    b.target = { boss: true, bot: true, peer: 'boss', x, y: 0, z, r: def.radius, visible: true, flashT: 0, hurtX: 0, hurtZ: 0, color: 0, state: { flags: 0 }, height: def.height };
    announce(def);
  }
  const bossWords = document.createElement('div'); bossWords.id = 'bossWords'; $('bossBar').append(bossWords);
  function announce(def) {
    bossWords.textContent = '';
    $('bossName').textContent = tw(def.name); $('bossBar').hidden = false; $('bossFill').style.width = '100%';
    api.banner(tw(def.name), tw(def.title), def.color); api.music('boss');
    tone(55, 40, 2.6, 'sawtooth', .22); tone(82, 60, 2.6, 'square', .1, .3);
  }
  function startBig(key) {                                        // a colossal fight builds its own arena and runs its own moves
    const def = BOSSES[key], rig = def.make();
    const hp = Math.round(def.hp * (key === 'finale' ? TUNE.bottomlessHp : 1) * TUNE.bossHpMult(party().length));
    scene.add(rig.root);
    run.cine = 3.4;
    const b = run.boss = { key, def, custom: def.custom, rig, x: 0, y: 0, z: 0, face: 0, hp, max: hp, scale: 1, color: def.color, intro: 3.4, invuln: 0, rage: false, dead: 0, squash: 0, aspect: run.seed % 3 };
    b.target = { boss: true, bot: true, peer: 'boss', x: 0, y: 0, z: 0, r: def.radius, visible: false, flashT: 0, hurtX: 0, hurtZ: 0, color: 0, state: { flags: 0 }, height: def.height };
    def.custom.start(b);
    announce(def);
    api.hush?.();                                                 // yesterday's chatter must not talk over an entrance
  }
  function dropBoss() {                                           // take the boss out of the world, whatever state it is in
    const b = run.boss; if (!b) return;
    if (b.custom) attempt('big fight', () => b.custom.dispose(b));
    scene.remove(b.rig.root); run.boss = null; $('bossBar').hidden = true;
  }
  function stepFinale(b, dt) {
    const def = b.def, tg = b.target;
    tg.flashT -= dt;
    if (b.dead) {
      b.dead += dt;
      b.custom.update(b, dt, run.host);
      if (!b.gone && b.dead >= (def.deathTime ?? 4.6)) {          // the spectacle is over; what is left of him stays on the plate
        b.gone = true; $('bossBar').hidden = true;
        bossBeaten(b.x, b.z);
      }
      return;
    }
    if (b.intro > 0) b.intro -= dt;
    const n = b.net;
    if (!run.host && n) { b.hp = n.hp; b.max = n.max; b.invuln = n.invuln; if (Math.abs(b.intro - n.intro) > .6) b.intro = n.intro; }
    b.custom.update(b, dt, run.host);
    if (run.host && b.custom.map && b.hp <= 0 && b.intro <= 0) return killBoss();
    const words = b.custom.hud?.(b); b.words = typeof words === 'string' ? words : '';
    if (bossWords.textContent !== b.words) bossWords.textContent = b.words;
    $('bossFill').style.width = Math.max(0, b.hp / b.max * 100) + '%';
  }

  const MOVE_TIME = { slam: 1, sweep: .85, charge: .8, ringshot: .9, meteors: .7, breath: 1, spiral: .8, summon: 1, leap: .7, fists: .5, blink: .6, blades: .9 };
  function release(b) {                                         // the attack actually happens (host)
    const prey = nearestPlayer(b.x, b.z), rage = b.rage ? 1.35 : 1, dir = Math.atan2(prey.x - b.x, prey.z - b.z), R = b.def.radius;
    switch (b.move) {
      case 'slam': {
        const [fx, fz] = b.mark;
        blast({ x: fx, z: fz, r: 2.8, dmg: 24, knock: 15 });
        boom(fx, 0, fz); ring(fx, 0, fz, '#ffd23d', 6, .6); shake(.55);
        for (const [k, rr] of [[1, 5.2], ...(b.rage ? [[2, 8]] : [])]) warn({ x: fx, z: fz, r: rr - .3, width: rr - 1.7, time: k * .6, color: b.def.color, fx: 'wave', dmg: 14, knock: 9 });      // the shockwave is marked too
        break;
      }
      case 'sweep': {
        blast({ x: b.mark[0], z: b.mark[1], r: R + 3.3, dmg: 22, knock: 18 });
        for (let k = 0; k < 24; k++) emit(b.x + Math.sin(k / 24 * 6.28) * (R + 2.8), .9, b.z + Math.cos(k / 24 * 6.28) * (R + 2.8), ['#fff', b.def.color], { n: 3, speed: 2, life: .35, size: .22 });
        ring(b.x, 0, b.z, '#ffffff', R + 3.6, .3); shake(.3); tone(200, 50, .35, 'sawtooth', .18); break;
      }
      case 'charge': b.charging = .9; b.chargeId = nextEvent(); tone(90, 200, .5, 'sawtooth', .2); break;
      case 'ringshot': {
        const n = b.rage ? 22 : 15;
        for (const [wave, off] of [[0, 0], ...(b.rage ? [[1, .5]] : [])]) setTimeoutGame(wave * .45, () => { for (let k = 0; k < n; k++) bolt(b.x, 1, b.z, (k + off) / n * 6.283, 6, b.def.color, 12, .34); tone(500, 120, .3, 'square', .12); });
        break;
      }
      case 'meteors': {
        const n = Math.round(6 * rage);
        for (let k = 0; k < n; k++) setTimeoutGame(k * .2, () => {
          const t = pick(party().filter(q => q.alive)) ?? prey, x = t.x + (k > 1 ? rand(-4.5, 4.5) : 0), z = t.z + (k > 1 ? rand(-4.5, 4.5) : 0);
          warn({ x, z, r: 1.9, time: 1, color: b.def.color, fx: 'boom', dmg: 20, knock: 12 });
        });
        break;
      }
      case 'breath': b.breathing = 1.7; b.sweepFrom = dir - .9; b.sweepDir = 1; tone(200, 900, 1.6, 'sawtooth', .14); break;
      case 'spiral': b.casting = 2.2; b.spin = dir; b.shotT = 0; break;
      case 'summon': {
        for (let k = 0; k < (b.rage ? 4 : 2); k++) { const a = k * 1.7 + 1, i = api.toCell(b.x + Math.sin(a) * 4), j = api.toCell(b.z + Math.cos(a) * 4); if (!api.solid(i, j)) { const m = spawnMob(b.key === 'slimeking' ? 'slime' : 'bat', i, j, false); m.awake = true; emit(m.x, .6, m.z, b.def.color, { n: 24, speed: 4 }); } }
        tone(300, 900, .5, 'square', .12); break;
      }
      case 'leap': b.air = 1.15; b.from = [b.x, b.z]; b.to = landing(b, prey, b.def.radius + .8, true); warn({ x: b.to[0], z: b.to[1], r: 3, time: 1.15, color: b.def.color, fx: 'leap', dmg: 26, knock: 16 }); if (b.rage) setTimeoutGame(1.15, () => { for (let k = 0; k < 10; k++) bolt(b.to[0], .8, b.to[1], k / 10 * 6.283, 5, b.def.color, 10, .3); }); tone(150, 700, .5, 'square', .14); break;
      case 'fists': {
        const launch = side => {
          if (!run.boss || run.boss.dead) return;
          const t = pick(party().filter(q => q.alive)) ?? prey, tx = t.x, tz = t.z;
          warn({ x: tx, z: tz, r: 2, time: .85, color: '#ff6a1f', fx: 'boom', dmg: 22, knock: 14 });
          b.fist = { side, t: 0, tx, tz, x: 0, y: 2, z: 0, spin: 0 };
        };
        launch(-1); setTimeoutGame(1.05, () => { b.move = 'fists'; launch(1); }); if (b.rage) setTimeoutGame(2.1, () => { b.move = 'fists'; launch(-1); }); break;
      }
      case 'blink': {
        emit(b.x, 2, b.z, ['#b06bff', '#ff3bd4'], { n: 60, speed: 6 }); ring(b.x, 0, b.z, '#b06bff', 3);
        const a = Math.random() * 6.283; let x = prey.x + Math.sin(a) * 2.6, z = prey.z + Math.cos(a) * 2.6;
        if (api.solid(api.toCell(x), api.toCell(z))) { x = prey.x; z = prey.z; }
        b.x = x; b.z = z; b.face = Math.atan2(prey.x - x, prey.z - z);
        emit(x, 2, z, ['#b06bff', '#fff'], { n: 60, speed: 6 }); tone(1200, 80, .3, 'sine', .2);
        warn({ x, z, r: 3.2, time: .65, color: '#ff3bd4', fx: 'ring', dmg: 22, knock: 14 });
        break;
      }
      case 'blades': b.casting = 2.6; b.shotT = 0; break;
    }
  }
  const timers = [];
  const setTimeoutGame = (s, f) => timers.push({ t: s, f });        // game-time delays that stop with the run

  function stepBoss(dt, t) {
    const b = run.boss;
    if (!b) return;
    if (run.host && !b.dead && b.ws) {
      const worn = tickAil(b, dt);
      if (worn && b.intro <= 0 && !(b.invuln > 0) && b.target.visible) { b.hp -= worn; damageNumber(b.target.x, b.target.y + b.target.height, b.target.z, worn); if (b.hp <= 0) killBoss(); }
      statusSparks({ x: b.target.x, y: b.target.y, z: b.target.z, sb: b.sb }, b.target.height, dt);
    }
    if (b.custom) return stepFinale(b, dt);
    const tg = b.target; tg.flashT -= dt;
    if (b.dead) {                                                   // a long, loud goodbye
      b.dead += dt;
      if (b.dead < 2.4) {
        b.rig.root.rotation.z = Math.sin(b.dead * 45) * .06 * b.dead; b.rig.pose(b, t); hitStop(0);
        if (Math.random() < dt * 22) { const x = b.x + rand(-1.5, 1.5), z = b.z + rand(-1.5, 1.5), y = rand(.3, b.def.height); emit(x, y, z, [b.def.color, '#fff', '#ffd23d'], { n: 22, speed: 6 }); ring(x, y, z, '#ffffff', 1.6, .2); tone(rand(80, 240), 30, .25, 'sawtooth', .14); shake(.22); }
      } else {
        flash('#ffffff'); boom(b.x, 0, b.z); shake(.8);
        for (let k = 0; k < 5; k++) ring(b.x, k * .5, b.z, k % 2 ? '#ffd23d' : b.def.color, 4 + k * 2, .5 + k * .15);
        emit(b.x, 1.5, b.z, [b.def.color, '#fff', '#ffd23d', '#ff3bd4'], { n: 260, speed: 12, up: 11, life: 1.8, size: .3 });
        dropBoss();
        bossBeaten(b.x, b.z);
      }
      return;
    }
    const near = nearestPlayer(b.x, b.z), dx = near.x - b.x, dz = near.z - b.z, d = Math.hypot(dx, dz);
    b.squash *= Math.exp(-6 * dt); b.strike = Math.max(0, b.strike - dt * 1.7);
    if (!run.host) return mirrorBoss(b, dt, t);
    const prey = nearestPlayer(b.x, b.z);
    if (b.intro > 0) {
      b.intro -= dt; b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 3);
      if (Math.random() < dt * 30) emit(b.x + rand(-2, 2), 0, b.z + rand(-2, 2), [b.def.color, '#fff'], { n: 2, speed: .5, up: 6, g: -1, life: 1 });
      if (b.intro <= 1 && !b.roared) { b.roared = true; shake(.8); ring(b.x, 0, b.z, b.def.color, 9, .7); flash(b.def.color); b.invuln = 1; b.squash = -.3; }
    } else if (near.alive) {
      const tricking = abil.boss(b, dt) === 'busy';               // the boss's signature moves, between its own
      if (tricking) { b.cool = Math.max(b.cool, .5); }
      if (!b.rage && b.hp < b.max * .5) {                           // second phase
        b.rage = true; b.invuln = 1.6; b.move = null; b.wind = 0; api.callout('ENRAGED!'); shake(.7); flash('#ff2a3d');
        for (let k = 0; k < 4; k++) ring(b.x, 0, b.z, '#ff2a3d', 3 + k * 2.4, .4 + k * .18);
        emit(b.x, 2, b.z, ['#ff2a3d', b.def.color], { n: 120, speed: 9, up: 8, size: .26 }); tone(60, 300, 1.2, 'sawtooth', .25);
        
      }
      b.invuln -= dt;
      const speed = b.def.speed * (b.rage ? 1.3 : 1);
      if (b.charging > 0) {
        b.charging -= dt;
        const nx = b.x + Math.sin(b.face) * 12 * dt, nz = b.z + Math.cos(b.face) * 12 * dt;
        if (api.solid(api.toCell(nx + Math.sin(b.face) * 1.2), api.toCell(nz + Math.cos(b.face) * 1.2))) { b.charging = 0; shake(.5); boom(nx, 0, nz); b.cool = 1.6; }
        else { b.x = nx; b.z = nz; emit(b.x, .2, b.z, ['#c8b8a0', b.def.color], { n: 3, speed: 3 }); }
        blast({ id: b.chargeId, x: b.x, z: b.z, r: b.def.radius + .4, dmg: 24, knock: 20 });
      } else if (b.air > 0) {
        b.air -= dt;
        const f = 1 - Math.max(0, b.air) / 1.15; b.x = b.from[0] + (b.to[0] - b.from[0]) * f; b.z = b.from[1] + (b.to[1] - b.from[1]) * f; b.y = Math.sin(f * Math.PI) * 5; b.squash = -.3 * Math.sin(f * Math.PI);
      } else if (b.breathing > 0) {
        b.breathing -= dt;
        const a = b.sweepFrom + (1 - b.breathing / 1.7) * 1.8; b.face = a;
        for (let k = 0; k < 5; k++) { const u = rand(1, 9); emit(b.x + Math.sin(a) * u + rand(-.3, .3), rand(.3, 1.4), b.z + Math.cos(a) * u + rand(-.3, .3), ['#bff2ff', '#7ad8ff', '#fff'], { n: 2, speed: 1.5, up: .5, g: 0, life: .35, size: .24 }); }
        b.tick = (b.tick ?? 0) - dt;
        if (b.tick <= 0) { b.tick = .3; blast({ x: b.x, z: b.z, r: 9.2, dir: a, arc: .26, dmg: 11, knock: 8 }); }
      } else if (b.casting > 0) {
        b.casting -= dt; b.shotT -= dt;
        if (b.move === 'spiral' && b.shotT <= 0) { b.shotT = .07; b.spin += .42; for (const off of b.rage ? [0, 2.09, 4.19] : [0, Math.PI]) bolt(b.x, 1, b.z, b.spin + off, 5.5, b.def.color, 9, .28); tone(700, 500, .05, 'square', .04); }
        if (b.move === 'blades') { b.x += dx / (d || 1) * speed * 1.5 * dt; b.z += dz / (d || 1) * speed * 1.5 * dt; if (b.shotT <= 0) { b.shotT = .55; blast({ x: b.x, z: b.z, r: 3.7, dmg: 13, knock: 9 }); } if (Math.random() < dt * 30) emit(b.x + rand(-3, 3), 1.2, b.z + rand(-3, 3), ['#e8d8ff', '#b06bff'], { n: 1, speed: 1, life: .25 }); }
      } else if (b.wind > 0) {
        b.wind += dt / (MOVE_TIME[b.move] / (b.rage ? 1.3 : 1));
        if (b.move !== 'charge' && b.move !== 'slam') b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 2.5);
        if (Math.random() < dt * 20) emit(b.x + rand(-1.5, 1.5), rand(0, 2), b.z + rand(-1.5, 1.5), b.def.color, { n: 1, speed: .2, up: 2, g: -2, life: .5 });
        if (b.wind >= 1) { b.wind = 0; b.strike = 1; release(b); b.cool = (b.rage ? .9 : 1.5) + (b.move === 'meteors' ? .6 : 0) + (b.move === 'fists' ? 2 : 0); }
      } else if (tricking) {
        b.moving *= Math.exp(-6 * dt);
      } else {
        b.cool -= dt; b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 3.5);
        const close = b.def.radius + 2;
        let moved = false;
        if (d > close) { const nx = b.x + dx / d * speed * dt, nz = b.z + dz / d * speed * dt; if (!api.solid(api.toCell(nx), api.toCell(b.z))) b.x = nx; if (!api.solid(api.toCell(b.x), api.toCell(nz))) b.z = nz; moved = true; }
        b.moving += ((moved ? 1 : 0) - b.moving) * Math.min(1, dt * 6); b.gait += dt * speed * 1.7 * b.moving;
        if (moved && b.key === 'slimeking') { const h = Math.sin(b.gait * 1.2); b.y = Math.abs(h) * .5; if (Math.abs(h) < .12) b.squash = Math.max(b.squash, .14); }
        if (b.cool <= 0 && !b.fist) {
          if (!b.queue.length) b.queue = [...b.def.moves].sort(() => Math.random() - .5);
          b.move = b.queue.shift();
          // the mark is made once: the blow lands on it however the boss is shoved while it winds up
          if (b.move === 'slam') { b.mark = [b.x + Math.sin(b.face) * 2.2, b.z + Math.cos(b.face) * 2.2]; warn({ x: b.mark[0], z: b.mark[1], r: 3.1, time: MOVE_TIME.slam / (b.rage ? 1.3 : 1) }); }
          if (b.move === 'sweep') b.mark = [b.x, b.z];
          if (b.move === 'sweep') warn({ x: b.x, z: b.z, r: b.def.radius + 3.6, time: MOVE_TIME.sweep / (b.rage ? 1.3 : 1) });
          if (b.move === 'charge') { b.face = Math.atan2(dx, dz); warn({ x: b.x, z: b.z, dir: b.face, len: 12 * .9 + b.def.radius + .4, width: (b.def.radius + .4) * 2, time: MOVE_TIME.charge / (b.rage ? 1.3 : 1) }); }
          if (b.move === 'breath') warn({ x: b.x, z: b.z, dir: Math.atan2(dx, dz) - .9, len: 9, width: 1.2, time: MOVE_TIME.breath, color: '#7ad8ff' });
          b.wind = .001; tone(140, 280, .3, 'sawtooth', .08);
        }
      }
      }
    if (b.fist) {                                                   // a thrown fist flies out and back
      const q = b.fist; q.t += dt;
      const out = q.t < .85 ? ease(q.t / .85) : Math.max(0, 1 - (q.t - .85) / .35), s = Math.sin(b.face), c = Math.cos(b.face);
      const lx = (q.tx - b.x) * c - (q.tz - b.z) * s, lz = (q.tx - b.x) * s + (q.tz - b.z) * c;
      q.x = q.side * 2.3 * (1 - out) + lx * out; q.z = .4 * (1 - out) + lz * out; q.y = 2 * (1 - out) + .5 * out + Math.sin(out * Math.PI) * 3.5; q.spin += dt * 14;
      if (q.t > 1.2) b.fist = null;
    }
    if (b.air <= 0 && !(b.moving > .2 && b.key === 'slimeking')) b.y = 0;
    // pinned in a corner the goblin cannot be shoved out from under him, so he shifts instead
    if (near.alive && b.intro <= 0 && !(b.air > 0) && !(b.charging > 0) && !(b.wind > 0 && b.move === 'charge')) giveRoom(b, near, b.def.radius + .6, dt, Math.atan2(api.toWorld(20) - near.x, api.toWorld(20) - near.z));
    drawBoss(b, dt, t);
  }
  function drawBoss(b, dt, t) {
    const tg = b.target;
    if (b.intro <= 0 && b.air <= 0 && me.dead <= 0 && Math.hypot(me.x - b.x, me.z - b.z) < b.def.radius + .45) { const [ax, az] = away(b.x, b.z); me.kx += ax * 110 * dt; me.kz += az * 110 * dt; }
    Object.assign(tg, { x: b.x, y: b.y, z: b.z });
    if (!b.rig.world) { b.rig.root.position.set(b.x, b.y, b.z); b.rig.root.rotation.y = b.face; }
    const grow = b.intro > 2 ? Math.max(.02, outBack(Math.min(1, (3.4 - b.intro) / 1.3))) : 1, flinch = Math.max(0, tg.flashT) * .5;
    b.rig.root.scale.setScalar(b.rig.world ? 1 : b.scale * grow * (1 + flinch * .25));
    b.rig.pose(b, t);
    if (b.rage && Math.random() < dt * 14) emit(b.x + rand(-1.2, 1.2), rand(.2, 3), b.z + rand(-1.2, 1.2), ['#ff2a3d', '#ff8c32'], { n: 1, speed: .2, up: 2, g: -2, life: .6 });
    $('bossFill').style.width = Math.max(0, b.hp / b.max * 100) + '%';
  }
  function mirrorBoss(b, dt, t) {           // follow what the host reports, smoothly
    const n = b.net;
    if (b.intro > 0) b.intro -= dt;
    if (n) {
      const k = Math.min(1, dt * 14);
      b.x += (n.x - b.x) * k; b.z += (n.z - b.z) * k; b.y += (n.y - b.y) * k; b.face = turnTo(b.face, n.face, k);
      Object.assign(b, { hp: n.hp, max: n.max, move: n.move, wind: n.wind, casting: n.casting, breathing: n.breathing, charging: n.charging, air: n.air, invuln: n.invuln, moving: n.moving });
      if (n.strike > b.strike + .25) b.strike = n.strike;
      if (n.squash > b.squash + .15) b.squash = n.squash;
      if (n.fist) b.fist = b.fist?.side === n.fist.side ? Object.assign(b.fist, n.fist) : { ...n.fist, spin: 0 }; else b.fist = null;
      if (b.fist) b.fist.spin += dt * 14;
      if (n.rage && !b.rage) { b.rage = true; api.callout('ENRAGED!'); shake(.7); flash('#ff2a3d'); for (let k = 0; k < 4; k++) ring(b.x, 0, b.z, '#ff2a3d', 3 + k * 2.4, .4 + k * .18); tone(60, 300, 1.2, 'sawtooth', .25); }
    }
    b.gait += dt * b.def.speed * 1.7 * b.moving;
    drawBoss(b, dt, t);
  }
  function killBoss() {
    const b = run.boss;
    b.dead = .001; b.hp = 0; b.wind = 0; b.casting = b.breathing = b.charging = 0; b.target.visible = false; $('bossFill').style.width = '0%';
    clearDangers(); api.callout('BOSS DOWN!'); hitStop(.5); flash('#ffffff'); run.kills++; gainXp(120 + hard() * 20);
    if (run.host) for (const m of run.mobs) if (!m.dead) { m.hp = 0; killMob(m, api.myPeer(), true); }
  }
  function clearDangers() {
    for (const w of run.tele) dropWarning(w, false);
    for (const b of run.bolts) scene.remove(b.mesh);
    run.tele.length = run.bolts.length = 0; timers.length = 0;
    abil.clear();
  }


  function openWay(k, instant) {                                   // runs on every device
    const gate = run.layout?.gates?.[k];
    if (!gate || !world.openGate(k, instant)) return;
    for (const [i, j] of gate.cells) api.setSolid(i, j, false);
    api.setSpawn([gate.i, gate.j - 2]);
    if (!instant) { shake(.5); api.callout('THE WAY OPENS'); [262, 330, 392, 523].forEach((f, i) => tone(f, f, .5, 'triangle', .1, i * .14)); tone(70, 40, 1.6, 'sawtooth', .14); }
  }

  /* ---------- the way out: a different one in every place ---------- */
  const exitKit = { emit, fx, tone, shake };
  const EXITS = { ...attempt('exits', () => createExitsA(THREE, kit, exitKit), {}), ...attempt('exits', () => createExitsB(THREE, kit, exitKit), {}) };
  function buildExit() {
    const def = (run.layout && EXITS[run.sk]) || portals.exitFor(run.sk);      // no floor has a bare portal
    const at = run.deep?.map.exit, x = at ? at[0] : api.toWorld(run.exit[0]), z = at ? at[2] : api.toWorld(run.exit[1]), y = at ? at[1] : api.heightAt(x, z), ex = def.build(x, y, z);
    scene.add(ex.group);
    if (at) { const own = api.layers.exit(); if (own) own.ex.group.visible = false; }      // one way out, not two on one spot
    run.out = { def, ex, x, y, z, open: false, t: 0, solid: [] };
    seeBehind(run.out);
  }
  // it thins out, beacon and all, wherever it would hide a goblin standing behind or inside it (not during the ride)
  const WORLD = new Map([[kit.MATS.body, kit.MATS.exit], [kit.MATS.glow, kit.MATS.exitGlow], [kit.MATS.world, kit.MATS.exit], [kit.MATS.worldGlow, kit.MATS.exitGlow]]), patched = new WeakSet(), shut = { value: 1 };
  function seeBehind(o) {
    o.ex.group.traverse(mesh => {
      const m = mesh.material;
      if (!mesh.isMesh || !m || Array.isArray(m)) return;
      if (WORLD.has(m)) { o.solid.push([mesh, m]); mesh.material = WORLD.get(m); }
      else if (!patched.has(m) && !Object.values(kit.MATS).includes(m)) { patched.add(m); kit.seeThrough(m, 1.02, .05, shut); m.needsUpdate = true; }
    });
  }
  function openExit() {                                             // the way on stands open: nothing is locked behind a task
    const o = run.out;
    if (!o || o.open) return;
    o.open = true; o.ex.group.visible = true; attempt('exit', () => o.ex.open()); seeBehind(o);
    if (run.deep) api.layers.still(o.x, o.y, o.z, o.def.radius + 1);      // no zip or pad takes a goblin out of the door
    if (run.layout && !run.deep) world.lightExit(true);
  }
  const WALK_IN = 1;                                                // everyone gathers on the spot, then the ride
  const rideTime = () => WALK_IN + (run.out?.def.seconds ?? 2.5);
  function stepExit(dt) {
    const o = run.out;
    if (!o) return;
    if (o.open) o.t += dt;
    if (!run.ride && (run.beat === 'board' || run.beat === 'home' && run.count > 0 && o.def.ask)) { run.ride = { t: 0, x: me.x, z: me.z, pose: null }; openExit(); toast(o.def.name); for (const [mesh, m] of o.solid) mesh.material = m; }
    const r = run.ride;
    shut.value = r ? 0 : 1;                                        // whole again while the goblins ride it
    if (r) {
      r.t += dt; run.cine = Math.max(run.cine, .2);
      const k = ease(Math.min(1, r.t / WALK_IN));
      me.x = r.x + (o.x - r.x) * k; me.z = r.z + (o.z - r.z) * k; me.y = run.deep ? (r.y ??= me.y) + (o.y - r.y) * k : api.heightAt(me.x, me.z); me.face = Math.PI; me.kx = me.kz = 0; me.shieldT = Math.max(me.shieldT, .5);
      r.pose = r.t < WALK_IN ? null : o.ex.ride(clamp((r.t - WALK_IN) / o.def.seconds, 0, 1));
    }
    o.ex.update(dt);
  }
  // how the engine should draw each goblin during the ride (null: as usual), side by side so all of them show
  function ridePose(peer) {
    if (run.beat === 'camp' && portals.ride) {
      const crew = party().map(q => q.peer).sort(), who = peer ?? api.myPeer();
      return portals.pose(Math.max(0, crew.indexOf(who)), crew.length, party().find(q => q.peer === who));
    }
    const p = run.ride?.pose, o = run.out;
    if (!p || !o) return null;
    const crew = party().map(q => q.peer).sort(), aside = (Math.max(0, crew.indexOf(peer ?? api.myPeer())) - (crew.length - 1) / 2) * .65 * p.scale;
    return { x: o.x + p.dx + aside, y: o.y + .12 + p.dy, z: o.z + p.dz, spin: p.spin, flip: p.flip, scale: p.scale, hide: p.hide };
  }

  /* ---------- the story: the save, the camp, floor scenes, set pieces and fight rooms ---------- */
  // a floor is in the game with its set piece; a road map with its 3D map (no set piece: the climb is the thing)
  const shipped = id => ROAD_OF[id] ? !!map3d(id) : !!SCENE[id] && !!SET_PIECES[id];
  setShipped(shipped, Object.fromEntries([...Object.entries(SET_PIECES).map(([k, r]) => [k, r.title]), ...Object.keys(ROAD_OF).map(k => [k, stopOf(k)])]));
  const portals = createPortals(THREE, kit, { tone, renderer: api.renderer });
  const chairsSaga = createSaga({ THREE, kit, tone, say: (who, text, color) => api.say(who, text, color), portals });
  let saga = chairsSaga;                        // or the campaign being played (tales.js): run.tale is its id
  const stories = createStoryScenes({ THREE, kit, tone, stage: want => stageFor(want) });
  const frozen = () => run.on && (stories.active || saga.cine.active || saga.map.visible);
  const standing = () => run.tale ? saga.progress() : progress(saga.save);
  const chairs = () => standing().chairs;                        // in a campaign: chapters finished
  const floorNow = () => run.tale ? saga.floor() : chairs() + 1;
  const gotKey = () => run.tale ? GOT + '-' + run.tale : GOT;
  const tw = s => run.tale ? saga.words(s) : s;                  // a campaign's names for what the game already says
  const taleCtx = { THREE, kit, tone, say: (who, text, color) => api.say(who, text, color), portals, stories, pieces: SET_PIECES, gates: BOSS_GATES, shipped: id => shipped(id),
    get bosses() { return BOSSES; },
    api: { camera: api.camera, sceneParty: () => api.sceneParty(), sceneHide: () => api.sceneHide(), isHost: () => run.host, voters: () => voters(),
      floorStage: () => run.beat === 'boss' ? arenaStage() : run.layout && run.at ? floorStage() : null } };
  function use(id) {                                             // switch stories; true if it changed
    id = id && TALES[id] ? id : null;
    if (id === (run.tale ?? null)) return false;
    stories.finish(true);
    leaveCamp();
    if (run.tale) saga.dispose();
    run.tale = id;
    saga = id ? createTale(TALES[id], taleCtx) : chairsSaga;
    return true;
  }
  const partyChairs = () => run.host ? chairs() : run.hostChairs ?? chairs();      // a guest shows the host's table, not its own

  // everything the set pieces, fight rooms and colossal fights are allowed to touch
  const sturdier = m => m;                      // party size is priced in by spawnMob (TUNE.mobHp) for every monster
  const shared = {
    THREE, kit, fx, me, stage: scene, scene, emit, ring, boom, floatText, toast, flash, tone, shake, warningFx,
    floatText: (x, y, z, t, c) => floatText(x, y, z, tw(t), c), toast: t => toast(tw(t)),
    callout: t => api.callout(tw(t)), banner: (title, sub, color) => api.banner(tw(title), tw(sub), color), say: (who, text, color) => api.say(tw(who), tw(text), color),
    toWorld: api.toWorld, toCell: api.toCell, solid: api.solid, heightAt: api.heightAt, layers: api.layers,
    isHost: () => run.host, floor: () => hard(), time: () => run.ftime, party: () => api.party(), elites: () => TUNE.elites(hard()),
    spawn(type, i, j, { elite, tag } = {}) {
      if (!run.host || !TYPES[type] || liveMobs().length >= 30) return null;
      const m = sturdier(spawnMob(type, i, j, !!elite)); Object.assign(m, { tag, awake: true, born: 0 });
      return m;
    },
    mobs: tag => run.mobs.filter(m => !m.dead && (!tag || m.tag === tag)),
    warn: o => warn(o), blast: o => blast(o), bolt: (...a) => bolt(...a), strike: strikePlayer,
    drop: (x, z, kinds, y) => api.drop(x, z, kinds, y), openWay: (k, instant) => openWay(k, instant),
    ground: (x, z, y) => api.layers.footing(x, z, y), won: (site, instant) => roomWon(site, instant),
    swings: () => api.swings(), push: api.push, pin: api.pin, place: api.place, hold: api.hold, hideMe: api.hideMe,
    has: () => false, allies: () => run.tale ? { bowls: 0 } : allies(saga.save),
    // a big fight's cooking sticks like any monster's would; in a set piece it stays a short stumble, so the ride is never taken over
    status: (kind, { dur = 1 } = {}) => { if (run.beat === 'boss' && STATUSES.some(s => s.key === kind)) ST.apply(kind, { dur }); else if (kind === 'flat') me.flat = Math.max(me.flat, dur); else api.hold(Math.min(dur, .8)); }
  };
  const rooms = createFightRooms({ ...shared,
    hit: (id, dmg, dx, dz, knock, stun) => { if (run.host) applyHit(id, dmg, dx, dz, knock, stun, ''); },
    remove: m => { const k = run.mobs.indexOf(m); if (k >= 0) { removeMob(m); run.mobs.splice(k, 1); } },
    setSpawn: c => api.setSpawn(c) });
  const H = createEventHost(shared, [createEventsA, createEventsB, createEventsC, createEventsD, createSetpiecesA, createSetpiecesB]);

  // the big fights: Old Bottomless, and the colossal ones at the act gates
  BOSSES.finale = createFinale(shared);
  TITAN_IDS.forEach((id, k) => { const def = titanMods[k] && attempt('titan ' + id, () => titanMods[k].createTitan(shared), null); if (def) BOSSES['tn_' + id] = def; });
  // the road maps' bosses (mb_<map>) and the titan at the end of each road (rd_<road>; its older small fight if the
  // titan's file is missing)
  const roadFights = Object.assign({}, ...fightMods.map((m, i) => m && attempt('bosses', () => (i ? m.createBossesB : m.createBossesA)(shared), {})));
  for (const [map, id] of Object.entries(MAP_BOSS)) if (roadFights[id]) BOSSES['mb_' + map] = roadFights[id];
  for (const [r, id] of Object.entries(ROAD_TITAN)) { const def = BOSSES['tn_' + id] ?? roadFights[id]; if (def) BOSSES['rd_' + r] = def; }
  // the small bosses wait on their own maps and floors (the same 'mb_' key); the Wyrm and the Titan are games now
  const PLACE_BOSS = smallMods[0]?.PLACE_BOSS ?? {};
  const smallFights = Object.assign({}, ...smallMods.map((m, i) => m && attempt('bosses', () => (i ? m.createBossesD : m.createBossesC)(shared), {})));
  for (const [map, id] of Object.entries(PLACE_BOSS)) if (smallFights[id]) BOSSES['mb_' + map] = smallFights[id];
  for (const k of ['wyrm', 'titan']) if (smallFights[k]) BOSSES[k] = smallFights[k];
  const cueOf = key => key.startsWith('tn_') ? 'boss:titan:' + key.slice(3) : key.startsWith('rd_') ? 'boss:titan:' + ROAD_TITAN[key.slice(3)] : key.startsWith('mb_') ? 'boss:' + (MAP_BOSS[key.slice(3)] ?? PLACE_BOSS[key.slice(3)]) : 'boss:' + key;
  for (const [key, def] of Object.entries(BOSSES)) if (def.custom?.song) api.addSong?.(cueOf(key), def.custom.song);
  const GATE_BOSS = { slimeking: 'tn_gloop', wyrm: 'wyrm', colossus: 'tn_headwaiter', titan: 'titan', voidking: 'tn_mordax', finale: 'finale', road_sky: 'rd_sky', road_river: 'rd_river', road_shadow: 'rd_shadow', road_parlour: 'rd_parlour' };
  const PLAIN = { slimeking: 'slimeking', colossus: 'colossus', voidking: 'voidking', finale: 'finale' };
  // the last supper has two possible guests of honour: Old Bottomless, or the game mistress
  function bossKey(gate) {
    const key = gate === 'finale' && BOSSES.tn_tallyho && !allies(saga.save).reroll && seeded(run.seed + 77)() < .5 ? 'tn_tallyho' : GATE_BOSS[gate];      // not twice: her own road ends with her
    return BOSSES[key] ? key : PLAIN[gate];
  }
  // which fights get a story scene first (Gloop and Mordax say those lines themselves as they arrive)
  const STORY_SCENE = { tn_headwaiter: 'boss_colossus', colossus: 'boss_colossus', wyrm: 'boss_wyrm', titan: 'boss_titan', finale: 'boss_finale', slimeking: 'boss_slimeking', voidking: 'boss_voidking' };
  const GATE_OF = key => Object.keys(GATE_BOSS).find(g => GATE_BOSS[g] === key || PLAIN[g] === key) ?? (key === 'tn_tallyho' ? 'finale' : null);

  /* ---------- where a scene is played ---------- */
  const at3 = (x, z) => ({ x, y: api.heightAt(x, z), z });
  const voters = () => api.mates().map(q => q.peer);
  const castStage = anchors => ({ scene, camera: api.camera, anchors, heightAt: api.heightAt, chairs: run.tale ? 0 : partyChairs(), party: api.sceneParty(), hide: [...api.sceneHide(), ...run.mobs.map(m => m.rig.root), ...(run.boss ? [run.boss.rig.root] : [])], host: () => run.host, voters });
  // on a 3D floor the walls a camera must not look through can be further off
  const floorStage = () => Object.assign(castStage(run.at), run.deep ? { reach: 28 } : {}, run.tale && run.out ? { hide: [...castStage(run.at).hide, run.out.ex.group] } : {}, { sub: stopOf(run.sk), again: !run.tale && saga.save.q[MAP_IDS.indexOf(run.sk)] > 0 });      // again: that chair is already at the table
  const campStage = () => ({ saga, scene: saga.camp.scene, camera: saga.camp.camera, host: () => run.host, voters });
  const arenaStage = () => castStage({ start: at3(me.x, me.z), door: at3(api.toWorld(run.exit[0]), api.toWorld(run.exit[1])) });
  // a guest is told which scene the host is in, and asks where to play it
  function stageFor(want) {
    if (want.kind === 'tale') return run.tale ? saga.filmStage(want.id) : null;
    if (want.kind !== 'play') return run.layout && run.at && run.sk === want.id ? floorStage() : null;
    if (want.id?.startsWith('boss_')) return run.beat === 'boss' ? arenaStage() : null;
    return run.beat === 'camp' && saga.camp.visible ? campStage() : null;
  }

  /* ---------- building what each beat needs (every device) ---------- */
  function clearFloor() {
    clearDangers();
    stories.finish?.(true);
    attempt('set piece', () => H.dispose());
    attempt('rooms', () => rooms.dispose());
    dropDeep();
    dropBoss();
    if (run.out) { scene.remove(run.out.ex.group); attempt('exit', () => run.out.ex.dispose()); run.out = null; }
    run.ride = null; run.count = 0; run.den = null; run.at = null; run.cine = 0;
    if (run.rune) { scene.remove(run.rune.g); kit.dispose(run.rune.g); run.rune = null; }
    dropNpc();
    for (const a of run.allies) { scene.remove(a.root); run.trash.push({ root: a.root, t: 0 }); }
    for (const e of run.events) scene.remove(e.root);
    run.events.length = run.allies.length = 0;
    for (const m of run.mobs) removeMob(m);
    run.mobs.length = 0;
    run.layout = null;
    graves.clear(); cleanSlate();
    fx.clear(); stepTrash(0, true);
    $('bossBar').hidden = true;
    if (run.choosing) { run.choosing = false; api.closeOffer(); }
  }
  function dropNpc() { if (run.npc) { attempt('resident', () => run.npc.dispose()); run.npc = null; } }
  function addNpc(solved) {
    dropNpc();
    if (run.at) {
      // what the one waiting there needs to notice the team, walk about and call out
      const more = { scene, face: run.at.start, solved, team: () => party().filter(q => q.alive), ground: (x, z) => run.deep ? api.layers.footing(x, z, run.at.npc.y) : api.heightAt(x, z), say: (who, line, color) => api.say(tw(who), tw(line), color) };
      run.npc = attempt('resident', () => run.tale ? saga.npc(run.sk, run.at.npc, more) : stories.npc(run.sk, run.at.npc, more), null);
    }
  }
  function leaveCamp() { if (saga.camp.visible) saga.camp.hide(); saga.camp.offer?.(null); if (saga.map.visible) saga.map.hide(); stories.lessonEnd(); }

  // whichever guest of honour this party will meet, the gate says so
  function nameTheGate() {
    if (run.tale) return;
    const tally = bossKey('finale') === 'tn_tallyho';
    Object.assign(BOSS_GATES.finale, tally ? { name: 'Tallyho', line: 'One last game. Winner sets the table.' } : { name: 'Old Bottomless', line: 'Nobody swings in anger. He is hungry, not wicked. Feed him a beating.' });
  }
  function loadCamp() {
    nameTheGate();
    clearFloor(); clearScenery(); world.clear(); fx.clear();
    N = 41; api.setSize(N); Object.assign(run, { open: false, temple: false, biome: null, exit: [20, 20], bossDone: false, scene: null, ftime: 0 });
    api.loadLevel(CAMP_LEVEL, N); api.setChests(0, 1); api.place([20, 23], [20, 20]); api.horizon(false);
    const crew = party().map(q => q.peer).sort(), k = Math.max(0, crew.indexOf(api.myPeer()));
    me.x = (k - (crew.length - 1) / 2) * 1.3; me.z = -.6; me.y = 0;      // north of the table, so nothing hides you run.lastSwing = me.castN;
    saga.camp.show({ intro: false });
    api.music('camp');
  }

  function loadFloor(id, cleared) {
    if (api.layers && map3d(id)) try { return loadDeep(id, cleared, map3d(id)); } catch (e) { console.warn('3D floor', id, e); clearFloor(); }
    clearFloor(); clearScenery(); world.clear(); leaveCamp();
    N = 61; api.setSize(N);
    const index = MAP_IDS.indexOf(id), biome = REALMS.find(r => r.key === (LIKE[id] ?? id)), place = SCENE[LIKE[id] ?? id];
    const layout = world.plan(biome, seeded(run.seed + index * 7919), N), crew = cast(id, hard(), seeded(run.seed * 13 + index * 101));
    Object.assign(run, { biome, open: true, temple: false, layout, exit: layout.exit, ftime: 0, scene: place, roster: crew.list, themed: crew.themed, base: crew.base, foes: crew.foes, tint: place?.tint ?? null, bossDone: false, lastPlace: id });
    run.seen.clear();
    run.start = cleared ? null : layout.start; run.decoy = null; lootFloor();
    // one hidden chest: at the end of a side path, but on the very first floor just up the road so nobody starts unarmed for long
    const nook = layout.nooks[2], chest = cleared ? null : run.floor === 1 ? starterChest(layout) : [nook.i + nook.side * 2, nook.j - 1];
    api.loadLevel(floorDef(layout, biome, chest), N);
    api.setChests(cleared ? 0 : 1, run.floor);
    if (cleared) { const crewIds = party().map(q => q.peer).sort(), k = Math.max(0, crewIds.indexOf(api.myPeer())); api.place([layout.exit[0] + k * 2 - crewIds.length + 1, layout.exit[1] + 6], layout.exit); }
    else api.place(layout.start, layout.exit);
    api.horizon(true);
    world.build(layout, biome, seeded(run.seed + index * 7919 + 1));
    for (const k of [0, 1, 2]) world.claim(k);
    for (const gate of layout.gates) for (const [i, j] of gate.cells) api.setSolid(i, j, true);
    rooms.start(id, layout, { seed: run.seed + index * 7919, roster: run.roster, cleared });
    buildExit(); openExit();
    const sx = api.toWorld(layout.start[0]), sz = api.toWorld(layout.start[1]), ex = run.out.x, ez = run.out.z;
    const free = (x, z, fx_, fz_) => api.solid(api.toCell(x), api.toCell(z)) ? at3(fx_, fz_) : at3(x, z);
    run.at = cleared
      ? { start: at3(ex, ez + 9), npc: free(ex - 3.4, ez + 4.4, ex, ez + 4.5), door: at3(ex, ez) }
      : { start: at3(sx, sz), npc: free(sx + 2.2, sz - 4.2, sx + 1.2, sz - 4.2), door: at3(ex, ez) };      // short of the first room's doorstep
    if (!cleared) sideThings(id, layout);
    api.music('floor:' + id);
  }
  /* ---------- a floor on a 3D map (places3d.js): the same story, on land you can climb ---------- */
  // the grid floor that lies underneath, put away while layers.js has the map up
  const underneath = biome => ({ custom: true, dress: null, theme: biome.theme, spawns: [[30, 30]], chests: Array(6).fill([30, 30]), build(m) { m.floor(29, 29, 31, 31); } });
  const spotOf = ([x, y, z]) => ({ x, y, z });
  function loadDeep(id, cleared, map) {
    clearFloor(); clearScenery(); world.clear(); leaveCamp();
    N = 61; api.setSize(N);
    const L = api.layers, index = MAP_IDS.indexOf(id), biome = REALMS.find(r => r.key === (LIKE[id] ?? id)), place = SCENE[LIKE[id] ?? id], crew = cast(id, hard(), seeded(run.seed * 13 + index * 101));
    const exit = [api.toCell(map.exit[0]), api.toCell(map.exit[2])];
    Object.assign(run, { biome, open: true, temple: false, layout: null, exit, ftime: 0, scene: place, roster: crew.list, themed: crew.themed, base: crew.base, foes: crew.foes, tint: place?.tint ?? null, bossDone: false, lastPlace: id });
    run.seen.clear(); run.decoy = null; lootFloor();
    api.loadLevel(underneath(biome), N);
    L.load(map, seeded(run.seed + index * 7919));
    L.host(run.host);
    const rooms3 = cleared ? [] : plan3d(map, ROAD_ROOMS[id] ?? ROOM_PLAN[id] ?? [{ area: 1 }]);
    // on a road map the way out waits for every arena, so no climb ends by walking past them all
    const D = run.deep = { map, id, rooms: rooms3, cleared: new Set(), signs: [], told: 0, gating: new Set(rooms3.filter(r => ROAD_OF[id] || (map.gates ?? []).some(g => g.needs?.includes(r.site))).map(r => r.site)) };
    run.layout = { deep: true, map, rooms: rooms3, nooks: [] };
    for (const r of rooms3) L.doze(r.site, true);
    for (const g of map.gates ?? []) if (gateOpen(g, rooms3, D.cleared)) L.openGate(g.id, true); else D.signs.push(gateSign(g));

    // one chest, in one of the map's own nooks: on the very first floor the one nearest the start
    const R = seeded(run.seed + index * 131), far = p => Math.hypot(p[0] - map.start[0], p[1] - map.start[1], p[2] - map.start[2]);
    const chests = map.chests ?? [], chest = cleared ? null : run.floor === 1 ? [...chests].sort((a, b) => far(a) - far(b))[0] : chests[R() * chests.length | 0];
    api.setChests(chest ? 1 : 0, run.floor);
    if (chest) api.chestsAt([chest]);

    const npc = map.sites.npc;
    let start = map.start, keeper = [npc.x, npc.y, npc.z];
    if (cleared) {                                        // the payoff is played at the way out: nobody walks the map twice
      const [x, y, z] = map.exit, back = Math.atan2(map.start[0] - x, map.start[2] - z);
      start = spotNear(L, x, y, z, 3, 8, back);
      keeper = spotNear(L, x, y, z, 2.5, 4, back + 1);
    }
    const mates = party().map(q => q.peer).sort(), k = Math.max(0, mates.indexOf(api.myPeer())), side = (k - (mates.length - 1) / 2) * .9;
    const sx = L.footing(start[0] + side, start[2], start[1]) === null ? start[0] : start[0] + side;
    run.start = cleared ? null : [api.toCell(map.start[0]), api.toCell(map.start[2])];
    api.place(sx, start[1], start[2], Math.atan2(keeper[0] - sx, keeper[2] - start[2]));
    level(start[1]);

    rooms.start(id, run.layout, { seed: run.seed + index * 7919, roster: run.roster, cleared });
    buildExit();
    if (cleared) api.layers.still(map.exit[0], map.exit[1], map.exit[2], 10);      // the payoff: a short walk to the door, on foot
    if (!D.gating.size) openExit();                       // otherwise it stands shut until the arenas that bar the way are won
    else if (ROAD_OF[id]) run.out.ex.group.visible = true;      // a road's goal can be seen from the start, dark until then
    run.at = { start: spotOf(start), npc: spotOf(keeper), door: spotOf(map.exit) };
    L.route(run.at.start, run.at.npc, 2);                 // the walking graph is drawn now, not in the middle of the first fight
    if (!cleared) sideNooks(map, chest, R);
    api.music('floor:' + id);
  }
  // an arena is won: its area rests for good, the barriers that waited for it fall, and the way out lights up
  function roomWon(site, instant) {
    const D = run.deep; if (!D) return;
    D.cleared.add(site);
    api.layers.done(site, instant);
    api.layers.doze(site, false);
    for (const g of D.map.gates ?? []) if (gateOpen(g, D.rooms, D.cleared)) api.layers.openGate(g.id, instant);
    if ([...D.gating].every(id => D.cleared.has(id)) && !run.out?.open) { openExit(); if (!instant) api.callout('THE WAY OUT IS OPEN'); }
  }
  // over every barrier that is shut: what it wants, a lamp for each arena it waits for
  function gateSign(d) {
    const root = new THREE.Group(), L = api.layers, asks = d.needs.filter(id => run.deep.rooms.some(r => r.site === id));
    root.position.set(d.x, d.y, d.z); root.rotation.y = d.yaw ?? 0; scene.add(root);
    const plate = portals.plate(), write = (text, color) => plate.write(text, color);
    const gem = new THREE.OctahedronGeometry(.3), lamps = [];
    for (const side of [.52, -.52]) asks.forEach((id, i) => { const m = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ color: '#ff3b5c' })); m.position.set((i - (asks.length - 1) / 2) * .9, .55, side); root.add(m); lamps.push({ m, id }); });
    write(asks.length > 1 && !d.any ? 'WIN BOTH ARENAS TO OPEN' : 'WIN THE ARENA TO OPEN', '#ffd23d');
    return { d, root, plate, lamps, write, open: false, t: 0, dispose() { scene.remove(root); plate.remove(); gem.dispose(); for (const l of lamps) l.m.material.dispose(); } };
  }
  // the boards hang over the doors for whoever is standing near enough to care
  function placeSigns(camera, W, H_) {
    for (const q of run.deep?.signs ?? []) {
      const d = q.d, near = !frozen() && !run.ride && !(q.open && q.t > 4) && Math.hypot(me.x - d.x, me.z - d.z) < 13 && Math.abs((me.y ?? d.y) - d.y) < 4.5;
      q.plate.put(near ? { x: d.x, y: d.y + 2.1 + (q.open ? Math.min(.8, q.t) : 0), z: d.z } : null, camera, W, H_);
    }
  }
  function stepDeep(dt) {
    const D = run.deep, L = api.layers;
    // a monster's grab, throw or swallow moves you without asking the walls: none of it takes you past a shut gate
    const was = D.was;
    if (was && me.dead <= 0 && Math.hypot(me.x - was[0], me.z - was[1]) < 6 && barred(was[0], was[1], me.x, me.z, me.y)) { me.x = was[0]; me.z = was[1]; me.kx = me.kz = me.vx = me.vz = 0; }
    D.was = [me.x, me.z];
    for (const q of D.signs) {
      for (const l of q.lamps) { l.m.rotation.y = run.time * 2; l.m.material.color.set(D.cleared.has(l.id) ? '#6aff8a' : '#ff3b5c'); }
      if (!q.open && gateOpen(q.d, D.rooms, D.cleared)) { q.open = true; q.write('THE WAY IS OPEN', '#7dff9a'); for (const l of q.lamps) l.m.visible = false; }
      if (q.open) q.t += dt;
      if (q.open && q.t > 4) q.root.visible = false;                              // the lamps go with the board
    }
    for (const e of L.events()) {                          // what the map itself does: hammers, falling pieces, tides
      if (e.type === 'warn') warn({ x: e.x, y: e.y, z: e.z, r: e.r, time: Math.max(.3, e.in), color: '#ffb02e', local: true });
      else if (e.type === 'strike' && me.dead <= 0 && me.dodgeT <= 0 && Math.hypot(me.x - e.x, me.z - e.z) < e.r + .2 && Math.abs(me.y - e.y) < 2) strikePlayer(12, ...away(e.x, e.z), 10);
      else if (e.type === 'tide' && D.told++ < 3) toast('The water is rising. Float up with it');
    }
  }
  function dropDeep() {
    if (!run.deep) return;
    for (const q of run.deep.signs) q.dispose();
    run.deep = null; run.layout = null;
    api.layers.clear();
  }
  // the sleeping den and the rare temple rune, in nooks of the map that have room for them
  function sideNooks(map, chest, R) {
    const L = api.layers, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const roomy = p => Array.from({ length: 8 }, (_, k) => L.footing(p[0] + Math.sin(k * .785) * 1.8, p[2] + Math.cos(k * .785) * 1.8, p[1])).filter(v => v !== null).length >= 6;
    const nooks = [...(map.secrets ?? []), ...(map.chests ?? [])].filter(p => p !== chest && far(p, map.start) > 12 && far(p, map.exit) > 12 && roomy(p));
    if (run.host) for (const p of map.secrets ?? []) api.drop(p[0], p[2], [43], p[1]);      // a coin where exploring pays
    if (nooks[0] && run.deep.id !== 'birthday') {
      const [x, y, z] = nooks[R() * nooks.length | 0];
      run.den = { x, y, z, asleep: true, paid: false, had: 0, zzz: 0 };
      if (run.host) spawnDen();
      level(me.y);
    }
    const spare = nooks.find(p => !run.den || far(p, [run.den.x, run.den.y, run.den.z]) > 8);
    if (spare && run.floor > 1 && (run.forceTemple || seeded(run.seed * 31 + run.gen)() < .015)) {
      const [x, y, z] = spare, hatch = portals.hatch(x, y, z); scene.add(hatch.group);
      run.rune = { x, y, z, g: hatch.group, hatch };
    }
  }

  // off the road: a sleeping den, and very rarely a rune that leads to the Hollow Temple
  function sideThings(id, layout) {
    const spot = n => [api.toWorld(n.i), api.toWorld(n.j)];
    if (id !== 'birthday') {
      const [x, z] = spot(layout.nooks[1]);
      if (Math.hypot(x - run.at.start.x, z - run.at.start.z) > 12 && Math.hypot(x - run.at.door.x, z - run.at.door.z) > 12) {
        run.den = { x, z, y: api.heightAt(x, z), asleep: true, paid: false, had: 0, zzz: 0 };
        if (run.host) spawnDen();
      }
    }
    if (run.floor > 1 && (run.forceTemple || seeded(run.seed * 31 + run.gen)() < .015)) {
      const [x, z] = spot(layout.nooks[0]), y = api.heightAt(x, z), hatch = portals.hatch(x, y, z); scene.add(hatch.group);
      run.rune = { x, y, z, g: hatch.group, hatch };
    }
  }
  function spawnDen() {
    level(run.den.y);
    const d = run.den, count = 2 + party().length, kinds = run.roster.filter(k => !TYPES[k].bomb && !TYPES[k].summons && !TYPES[k].still);
    for (let k = 0; k < count; k++) {
      const a = k / count * 6.283, i = api.toCell(d.x + Math.sin(a) * 2.2), j = api.toCell(d.z + Math.cos(a) * 2.2);
      if (api.solid(i, j)) continue;
      const m = sturdier(spawnMob(pick(kinds.length ? kinds : ['slime']), i, j, false));
      Object.assign(m, { tag: 'den', awake: false, born: 1 }); d.had++;
    }
  }
  const wakeDen = () => { for (const o of run.mobs) if (o.tag === 'den' && !o.awake) { o.awake = true; o.rest = .9; } };
  // a den monster sleeps until someone comes close or hits it, never strays, and lies down again when left alone
  function denRests(m, d, dt, t) {
    const den = run.den, home = Math.hypot(m.x - den.x, m.z - den.z);
    const lie = moving => { m.y = api.heightAt(m.x, m.z); m.wind = m.charging = m.leap = 0; m.moving = moving; animateMob(m, dt, t); if (!moving) { m.rig.root.rotation.x = .35; m.rig.root.scale.y *= .75; } return true; };
    if (!m.awake) {
      if (d < 4 && nearestPlayer(m.x, m.z).alive) { wakeDen(); return false; }
      if (home > 2.8) { walk(m, den.x, den.z, m.d.speed, dt); return lie(1); }
      return lie(0);
    }
    if (party().every(q => !q.alive || Math.hypot(q.x - den.x, q.z - den.z) > 10)) { m.awake = false; return true; }
    if (home > 10) { walk(m, den.x, den.z, m.d.speed, dt); return lie(1); }
    return false;
  }
  function stepDen(dt) {
    const d = run.den; if (!d) return;
    const mine = run.mobs.filter(m => !m.dead && Math.hypot(m.x - d.x, m.z - d.z) < 11);
    if (run.host) {
      d.asleep = mine.every(m => m.tag !== 'den' || !m.awake);
      if (d.had && !d.paid && !run.mobs.some(m => m.tag === 'den' && !m.dead)) { d.paid = true; dropLoot(d.x, d.z, [weapon('elite'), 40, 43, 43], d.y); api.callout('DEN CLEARED'); }
    }
    if (d.asleep && mine.length && (d.zzz -= dt) <= 0) { d.zzz = 1.2; const m = pick(mine); floatText(m.x, m.y + 1.8, m.z, 'z z z', '#bff2ff'); }
  }

  function loadPiece(id) {
    clearFloor(); clearScenery(); world.clear(); leaveCamp();
    Object.assign(run, { open: false, temple: false, ftime: 0 });
    run.skipPiece = !(api.layers && attempt('set piece', () => H.start(id, run.seed + run.gen * 101), false));
    api.music('floor:' + id);
  }

  function loadArena(key) {
    clearFloor(); clearScenery(); world.clear(); leaveCamp();
    N = 41; api.setSize(N);
    const def = BOSSES[key];
    if (def.custom?.map) return loadBossMap(key, def);
    let layout, biome = BIOMES[0];
    if (def.custom) {
      const plate = def.custom.layout(N);
      const g = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => plate.open(i, j) ? 0 : 1));
      layout = { g, start: plate.start, exit: plate.boss, hazards: [], spots: [], land: { pits: new Set(), bridges: new Set(), props: new Map() }, terrain: null };
      biome = { dress: null, theme: def.custom.theme };
    } else layout = generate('arena', biome, seeded(run.seed + 9));
    const crew = cast('crypt', 4, seeded(run.seed + 3));
    Object.assign(run, { biome, open: false, temple: false, exit: layout.exit, ftime: 0, bossDone: false, roster: crew.list, themed: [], base: crew.base, foes: crew.foes, tint: null, scene: null });
    run.seen.clear(); run.start = null; lootFloor();
    api.loadLevel(floorDef(layout, biome), N); api.setChests(0, run.floor); api.place(layout.start, layout.exit); api.horizon(false);
    api.music(cueOf(key));
  }

  // a road map's boss brings a layered arena of its own (bosses_a.js, bosses_b.js)
  function loadBossMap(key, def) {
    const L = api.layers, map = def.custom.map({}), biome = REALMS.find(r => r.key === (LIKE[key.slice(3)] ?? key.slice(3))) ?? BIOMES[0], crew = cast('crypt', 4, seeded(run.seed + 3));
    N = 61; api.setSize(N);
    Object.assign(run, { biome, open: true, temple: false, layout: null, exit: [30, 30], ftime: 0, bossDone: false, roster: crew.list, themed: [], base: crew.base, foes: crew.foes, tint: null, scene: null });
    run.seen.clear(); run.start = null; lootFloor();
    api.loadLevel(underneath(biome), N);
    L.load(map, seeded(run.seed + 9));
    L.host(run.host);
    run.deep = { map, id: key, rooms: [], cleared: new Set(), signs: [], told: 0, gating: new Set() };
    run.layout = { deep: true, map, rooms: [], nooks: [] };
    api.setChests(0, run.floor);
    const mates = party().map(q => q.peer).sort(), k = Math.max(0, mates.indexOf(api.myPeer())), side = (k - (mates.length - 1) / 2) * 1.1;
    const [x, y, z] = map.start, sx = L.footing(x + side, z, y) === null ? x : x + side;
    api.place(sx, y, z, Math.PI);
    level(y);
    const own = L.exit(); if (own) own.ex.group.visible = false;
    rooms.start(key, run.layout, { seed: run.seed, roster: run.roster, cleared: true });
    api.music(cueOf(key));
  }

  /* ---------- the temple: the old secret ---------- */
  function loadTemple() {
    clearFloor(); clearScenery(); world.clear(); leaveCamp();
    N = 41; api.setSize(N);
    const layout = generate('temple', TEMPLE, seeded(run.seed + 5)), crew = cast('temple', 3, seeded(run.seed + 3));
    Object.assign(run, { biome: TEMPLE, open: false, temple: true, exit: layout.exit, ftime: 0, tt: 0, stageAt: 0, stage: 1, st: 0, prove: 0, praised: false, waveT: 3, gaze: false, tleft: 0, roster: crew.list, themed: [], base: crew.base, foes: crew.foes, tint: null, scene: null });
    api.loadLevel(floorDef(layout, TEMPLE), N); api.setChests(0, run.floor); api.place(layout.start, layout.exit); api.horizon(true);
    buildTemple(layout);
    api.banner(TEMPLE.name, 'Three commandments', '#8ac8ff'); api.music('boss'); run.cine = 3;
  }

  /* ---------- beats ---------- */
  const bossOf = sk => sk.startsWith('boss:') ? sk.slice(5) : null;
  // a beat that needs the world built again: the host counts it, and everyone follows the count
  function goTo(beat, sk) {
    run.gen++;
    run.floor = floorNow();
    enterBeat(beat, sk);
    api.send?.();
  }
  function enterBeat(beat, sk) {
    const was = run.beat;
    run.beat = beat; run.sk = sk; run.beatT = 0; run.count = 0; run.skipPiece = false; run.wait = 0; run.picked = 0;
    if (run.tale) saga.enter(bossOf(sk) ? saga.after(bossOf(sk)) : sk);
    me.dead = 0; me.hp = Math.max(me.hp, 60);
    if (beat === 'piece') run.lives = Math.max(run.lives, 1);      // a set piece costs nothing, so nobody sits one out
    if (beat === 'camp' || beat === 'arrive' || beat === 'boss' || beat === 'temple') { run.lives = Math.max(3, 3 + has('life')); me.hp = 100; }
    if (beat === 'camp') {
      loadCamp();
      if (run.host && run.finishing) { saga.finish(run.finishing, 0); run.finishing = null; }
    } else if (beat === 'arrive' || beat === 'calm' || beat === 'board') {
      loadFloor(sk, false);
      if (beat === 'arrive') run.tale ? saga.arrive(sk) : stories.arrive(sk, floorStage(), null);
      else addNpc(false);
      if (beat === 'board') run.beat = 'calm';
    } else if (beat === 'piece') loadPiece(sk);
    else if (beat === 'payoff' || beat === 'home' && !bossOf(sk)) {
      run.finishing = sk;
      loadFloor(sk, true);
      if (beat === 'payoff') run.tale ? saga.payoff(sk) : stories.payoff(sk, floorStage(), null);
      else addNpc(true);
    } else if (beat === 'boss' || beat === 'spoils' || beat === 'home') {
      const key = bossOf(sk);
      run.finishing = run.tale ? (key === saga.finaleKey() ? 'tale:finale' : null) : GATE_OF(key);
      loadArena(key);
      if (beat !== 'boss') run.bossDone = true;
      else if (run.tale) saga.playBoss(key);
      else if (STORY_SCENE[key]) stories.play(STORY_SCENE[key], arenaStage(), null);
    } else if (beat === 'temple') loadTemple();
    showPoints();
    if (was === 'camp' && beat !== 'camp') $('points').hidden = true;
  }
  // a step inside the same place: nothing is rebuilt
  function step(beat) {
    run.beat = beat; run.beatT = 0; run.count = 0;
    if (beat === 'calm') addNpc(false);
    else if (beat === 'home') {
      if (run.layout && run.at) {
        addNpc(true);
        const npc = run.at.npc, gift = run.deep ? spotNear(api.layers, npc.x, npc.y, npc.z, 1, 2, 0) : [npc.x, undefined, npc.z + 1.4];
        if (run.host) dropLoot(gift[0], gift[2], [...party().map(() => weapon('event')), 40, 43, 43, 43], gift[1]);
        toast(run.out?.def.ask ? 'Take your gift, then ride home' : 'Take your gift, then head for the way out');
      }
    } else if (beat === 'spoils') { run.wait = 30; }
    if (run.host) api.send?.();
  }
  function bossBeaten(x, z) {
    if (run.bossDone) return;
    run.bossDone = true;
    api.music('camp');
    const last = run.finishing === 'finale';
    api.callout((run.tale ? saga.cheer(bossOf(run.sk)) : last && 'SUPPER IS SERVED!') || 'VICTORY!');
    if (run.host) dropLoot(x, z, [weapon('boss'), weapon('elite'), 40, 44, 43, 43, 43, 43]);
    if (run.host) step('spoils');
  }
  function chooseRelic() {
    run.choosing = true;
    const gen = run.gen, options = [...RELICS].sort(() => Math.random() - .5).slice(0, 3);
    api.offer(run.tale ? 'A prize for the road' : 'A prize for the table', options, id => {
      run.choosing = false;
      if (run.gen !== gen) return;
      run.relics.push(id);
      if (id === 'life') run.lives++;
      if (id === 'swift') me.swift = has('swift');
      run.picked = gen;
      if (party().length > 1) toast('Waiting for your party to choose');
    });
  }
  function enterGate(id) {
    if (id === 'boss_tale') return goTo('boss', 'boss:' + saga.finaleKey());
    if (id.startsWith('boss_')) return goTo('boss', 'boss:' + bossKey(id.slice(5)));
    if (shipped(id) && !saga.roadFilm(id, () => goTo('arrive', id))) goTo('arrive', id);      // a new road has its own film first
  }
  // the top of a road map: its own boss if it has one, else straight to the payoff
  const roadEnd = id => {
    const key = run.tale ? saga.bossOf(id) : BOSSES['mb_' + id] && api.layers ? 'mb_' + id : null;
    return key ? goTo('boss', 'boss:' + key) : goTo('payoff', id);
  };

  /* ---------- getting from place to place (portals.js): a button, a ride, everyone together ---------- */
  function travel(what) {                       // the host does it; a guest asks
    if (run.host) return board(what);
    run.trip = { n: ++run.hseq, what, born: run.time };
  }
  function board(what) {                        // a place id, '>' for the floor's way on, or 'skip'
    if (what === 'skip') { if (portals.ride) portals.skip(); else if (run.ride) { run.ride.t = rideTime() + .25; if (run.beat === 'home') run.count = .05; } }
    else if (what === 'down') { if (run.rune && run.beat === 'calm') run.rune.taken = true; }
    else if (what === '>') { if (exitAsk()) run.count = run.beat === 'home' ? rideTime() + .3 : .05; }
    else if (run.beat === 'camp' && run.beatT > 1.2 && !frozen()) portals.depart(what);
  }
  // the floor's way on, when it is one of ours and waiting to be boarded
  function exitAsk() {
    const o = run.out;
    if (!o?.def.ask || !o.open || run.count || run.ride || !run.layout) return null;
    return run.beat === 'calm' && !rooms.busy() || run.beat === 'home' && run.beatT > 1 ? o.def.ask : null;
  }
  const byExit = () => !!run.out && Math.hypot(me.x - run.out.x, me.z - run.out.z) < run.out.def.radius + .6 && Math.abs((me.y ?? run.out.y) - run.out.y) < 2;
  const byHatch = () => !!run.rune && run.beat === 'calm' && run.beatT > 2 && Math.hypot(me.x - run.rune.x, me.z - run.rune.z) < 2 && Math.abs(me.y - run.rune.y) < 2;
  function stepTravel(dt) {
    let button = [];
    if (run.beat === 'camp') {
      if (frozen()) portals.end();
      if (portals.ride) {                       // the goblins are cargo until they arrive
        run.boardedAt ??= [me.x, me.z]; [me.x, me.z] = run.boardedAt; me.kx = me.kz = 0;
        if (portals.step(dt) && run.host) { const id = portals.ride.id; portals.end(); enterGate(id); }
      } else {
        run.boardedAt = null;
        for (const g of saga.camp.gates()) g.gate.block(me);
        const g = run.ready && run.beatT > 1.2 && !frozen() && !saga.map.visible && portals.nearest(me);
        if (g) button = [g.go, 'to ' + g.name, () => travel(g.id)];
      }
    } else {
      run.boardedAt = null;
      const a = !frozen() && me.dead <= 0 && byExit() && exitAsk();
      if (a) button = [a.big, run.beat === 'home' ? 'and head home' : a.small, () => travel('>')];
      else if (!frozen() && me.dead <= 0 && byHatch()) button = ['Climb down the hatch', 'to the Hollow Temple', () => travel('down')];
    }
    const riding = !!portals.ride || !!run.ride && (run.beat === 'board' || run.beat === 'home');
    portals.ask(...button);
    portals.offerSkip(riding ? () => travel('skip') : null);
    if (run.ride && run.out?.def.ask && riding) portals.fade(clamp((run.ride.t - rideTime() + .3) / .35, 0, 1));
    else portals.settle(dt);
  }

  // the camp: lessons for the newcomer, a hello for the guests, and the contraptions out of it
  function stepCamp(dt) {
    me.x = clamp(me.x, -14, 14); me.z = clamp(me.z, -12, 8); me.y = 0;
    const film = run.tale && run.host && !stories.active && run.beatT > .2 ? saga.due() : null;     // a campaign's opening, turns and ending
    if (film) { saga.roll(film); return; }
    if (run.opening && run.host && !stories.active) { run.opening = false; stories.play('prologue', campStage(), null); return; }
    if (frozen()) { run.campMark = null; return; }
    let taught = true;
    if (!run.noLesson) {
      const r = stories.lesson(dt, { me, swung: me.castN !== run.lastSwing, rolled: me.dodgeT > 0, stage: campStage(), words: tw });
      if (r.push) api.push(r.push.x, r.push.z);
      if (r.say && run.told !== r.say[1]) { run.told = r.say[1]; api.say(tw(r.say[0]), tw(r.say[1]), r.say[0] === 'Gran' ? '#ffb0d0' : '#7dff8a'); saga.camp.speak?.(tw(r.say[0]), 3.5); }
      run.lesson = r.prompt; taught = r.step === 'done'; run.campMark = r.at;
    } else run.lesson = '';
    saga.camp.hold?.(!taught);
    if (taught) { const g = saga.camp.gates()[0]?.gate.group.position; run.campMark = g ? { x: g.x, y: .5, z: g.z } : null; }
    run.lastSwing = me.castN;
    if (me.emoteT > 2 && me.emote === 2 && !(run.helloed > run.time)) { run.helloed = run.time + 2.5; saga.camp.hello(me); }
    saga.camp.offer?.(run.host ? null : run.hostGates);
    run.ready = taught;                        // nobody sets off in the middle of a lesson
  }

  const inDoor = () => { const o = run.out; return !!o && party().some(q => q.alive && Math.hypot(q.x - o.x, q.z - o.z) < o.def.radius + .2 && Math.abs((q.y ?? o.y) - o.y) < 2); };
  // the host moves the story on
  function direct(dt) {
    const b = run.beat;
    if (b === 'arrive') { if (!stories.active) step('calm'); }
    else if (b === 'calm') {
      if (run.rune?.taken) { run.from = run.sk; run.forceTemple = false; return goTo('temple', 'temple'); }
      if (!run.count) { if (run.beatT > 1 && !rooms.busy() && run.out?.open && !run.out.def.ask && inDoor()) { run.count = 3; tone(440, 880, .3, 'triangle', .1); } }
      else if ((run.count -= dt) <= 0) { run.count = 0; run.beat = 'board'; run.beatT = 0; api.send?.(); }
    } else if (b === 'board') { if (run.ride && run.ride.t >= rideTime() + .25) ROAD_OF[run.sk] ? roadEnd(run.sk) : goTo('piece', run.sk); }
    else if (b === 'piece') { if (run.skipPiece || H.done()) roadEnd(run.sk); }
    else if (b === 'payoff') { if (!stories.active && run.beatT > .5) step('home'); }
    else if (b === 'home') {
      if (run.layout && run.out) {
        if (!run.count) { if (run.beatT > 4 && !run.out.def.ask && inDoor()) run.count = 3; }
        else if ((run.count -= dt) <= 0) return goTo('camp', 'camp');
        if (run.beatT > 60) goTo('camp', 'camp');
      } else if (run.beatT > 25) goTo('camp', 'camp');
    } else if (b === 'spoils') {
      const all = party();
      if (run.beatT > 5 && (all.every(q => q.picked === run.gen) || run.beatT > run.wait)) {
        const k = bossOf(run.sk), back = run.tale ? saga.after(k) : k?.startsWith('mb_') ? k.slice(3) : null;
        if (back) goTo('payoff', back); else step('home');                               // a map's boss leads back to its host
      }
    } else if (b === 'temple') {
      if (run.shrine?.done) {
        if (!run.tleft) { run.tleft = 30; toast('The god will let you go soon'); }
        if (run.events.some(e => e.used)) run.tleft = Math.min(run.tleft, 5);
        if ((run.tleft -= dt) <= 0) goTo(shipped(run.from) ? 'calm' : 'camp', shipped(run.from) ? run.from : 'camp');
      }
    }
  }

  /* ---------- the temple's own scenery ---------- */
  let scenery = null; const bobbing = [];
  function clearScenery() {
    bobbing.length = 0;
    if (!scenery) return;
    scene.remove(scenery); scenery.traverse(o => { o.geometry?.dispose(); if (o.userData.own) o.material.dispose(); }); scenery = null;
  }
  const unlit = (color, o = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...o });
  function own(geo, mat, x, y, z, parent = scenery) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.own = true; parent.add(m); return m; }

  /* ---------- the Hollow Temple: a seated stone god and its statues ---------- */
  function buildTemple(layout) {
    scenery ??= new THREE.Group(); scene.add(scenery);
    const stone = '#8f8a9c', dark = '#5a556c', deep = '#3a3650', gold = '#c8a85a', W = i => api.toWorld(i);
    const B = kit.builder(1), G = kit.builder(1);
    // two colonnades and the far wall, rising into the dark
    for (const side of [-1, 1]) for (let j = 8; j <= 35; j += 4.5) {
      const x = W(20) + side * 17.2, z = W(j);
      B.box(x, 1, z, 3.4, 2, 3.4, dark); B.box(x, 11, z, 2.2, 20, 2.2, stone); for (let t = 0; t < 4; t++) B.box(x, 4 + t * 4.6, z, 2.6, .35, 2.6, deep); B.box(x, 21.4, z, 3.8, 1.2, 3.8, dark);
      G.box(x - side * 1.15, 5, z, .12, 3.4, .5, '#2a5ad0');
    }
    for (const side of [-1, 1]) B.box(W(20) + side * 20, 11, W(21), 1.5, 23, 46, deep);
    B.box(W(20), 14, W(3), 44, 30, 2, deep);
    for (let k = -4; k <= 4; k++) { B.box(W(20) + k * 4.4, 15, W(3) + 1.2, 1.4, 26, .8, dark); G.box(W(20) + k * 4.4 + 2.2, 17, W(3) + 1.05, .3, 9, .2, '#1f3f9a'); }
    B.mesh(scenery, kit.MATS.world); G.mesh(scenery, kit.MATS.worldGlow);
    // the god: seated, enormous, smiling
    const god = new THREE.Group(); god.position.set(W(20), 2.2, W(8)); god.scale.setScalar(.72); scenery.add(god);
    part(god, [[deep, 14, 1.8, 7, 0, .9, -1], [dark, 13, 12, 1.6, 0, 8, -4], [gold, 13.4, .7, 1.8, 0, 14.2, -4], [dark, 2, 15, 2.4, -6.8, 9, -3.4], [dark, 2, 15, 2.4, 6.8, 9, -3.4],
      [stone, 3.2, 4.6, 2.8, -2.8, 4, 1.6], [stone, 3.2, 4.6, 2.8, 2.8, 4, 1.6], [stone, 3.6, 2, 5.4, -2.8, 7, .2], [stone, 3.6, 2, 5.4, 2.8, 7, .2], [stone, 3.4, .9, 2, -2.8, 2.2, 3.4], [stone, 3.4, .9, 2, 2.8, 2.2, 3.4],
      [stone, 7.4, 7, 3.6, 0, 11, -1.6], [stone, 9.4, 2.2, 3.8, 0, 14.4, -1.6], [gold, 7.6, .6, 3.8, 0, 8, -1.6], [dark, 2.4, 6.4, .3, 0, 9, 1.9], [gold, .5, 6.4, .2, 0, 9, 2.15], [gold, 3.4, .5, .25, 0, 13.2, .3],
      [stone, 2, 5.6, 2.2, -5, 11.6, -1], [stone, 2, 5.6, 2.2, 5, 11.6, -1], [stone, 2.2, 1.4, 6, -5, 8.6, .8], [stone, 2.2, 1.4, 6, 5, 8.6, .8], [dark, 2.4, 1.2, 1.8, -5, 8.6, 4.2], [dark, 2.4, 1.2, 1.8, 5, 8.6, 4.2]]);
    const head = group(god, 0, 19, -1.2);
    part(head, [[stone, 5.6, 5.4, 4, 0, 0, 0], [dark, 6.4, 1.2, 4.4, 0, 3, -.2], [gold, 6.6, .4, 4.5, 0, 2.35, -.2], [dark, 1.2, 2.4, 1.2, -2.6, 4.2, -.4], [dark, 1.2, 2.4, 1.2, 2.6, 4.2, -.4], [dark, 1.4, 3.4, 1.4, 0, 4.8, -.4], [gold, .6, .6, .6, 0, 6.8, -.4],
      [stone, 1.1, 2.2, 1.2, -3.2, -.4, 0], [stone, 1.1, 2.2, 1.2, 3.2, -.4, 0], [deep, 1.7, 1.1, .2, -1.35, .75, 2.02], [deep, 1.7, 1.1, .2, 1.35, .75, 2.02], [dark, 2, .5, .5, -1.35, 1.6, 2.1], [dark, 2, .5, .5, 1.35, 1.6, 2.1], [stone, 1, 1.7, .8, 0, -.1, 2.3],
      ['#0c0610', 4.2, 1.35, .14, 0, -1.7, 2.02], [dark, .8, .9, .2, -2.3, -1.25, 2], [dark, .8, .9, .2, 2.3, -1.25, 2]]);
    for (let k = -6; k <= 6; k++) part(head, [['#f6f2e2', .28, .5, .14, k * .31, -1.27 + Math.abs(k) * .038, 2.14, 1], ['#f6f2e2', .28, .46, .14, k * .31, -2.13 + Math.abs(k) * .038, 2.14, 1]]);   // the grin
    const irises = [-1, 1].map(side => part(head, [['#ff1f2f', .9, .6, .12, side * 1.35, .75, 2.14, 1], ['#ffd0d0', .28, .28, .12, side * 1.35, .75, 2.24, 1]]));
    // eight giant statues: four bear weapons, four carry instruments
    const holds = ['sword', 'lyre', 'axe', 'drum', 'spear', 'horn', 'hammer', 'flute'];
    const statues = [];
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
      const g = new THREE.Group(), x = W(20) + side * 13, z = W(15 + k * 5.2); g.position.set(x, layout.terrain(x, z), z); g.rotation.y = -side * Math.PI / 2; scenery.add(g);
      part(g, [[deep, 3.2, 1.4, 3.2, 0, .7, 0], [dark, 2.8, .4, 2.8, 0, 1.6, 0], [stone, .9, 3, .9, -.62, 3.3, 0], [stone, .9, 3, .9, .62, 3.3, 0], [dark, 2.4, 1.2, 1.6, 0, 5, 0], [stone, 2.6, 3.2, 1.5, 0, 6.8, 0], [gold, 2.7, .35, 1.6, 0, 5.6, 0], [dark, .5, 2.8, .12, 0, 4.4, .82],
        [stone, 1.6, 1.7, 1.4, 0, 9.3, 0], [dark, 1.9, .5, 1.7, 0, 10.3, 0], [dark, .4, 1, .4, -.6, 10.8, 0], [dark, .4, 1, .4, .6, 10.8, 0], [stone, .75, 2.4, .75, -1.7, 7, 0]]);
      const arm = group(g, 1.7, 8, 0), what = holds[(side < 0 ? 0 : 4) + k];
      part(arm, [[stone, .75, 2.6, .75, 0, -1.1, 0], [stone, .6, .6, 1.6, 0, -2.2, .6]]);
      const items = {
        sword: [[dark, .5, 7.6, .16, .1, .9, 1.3], [gold, 1.8, .35, .4, .1, -2.7, 1.3], [deep, .3, 1, .3, .1, -3.3, 1.3]], axe: [[deep, .34, 8, .34, .1, 0, 1.3], [dark, 2.6, 1.9, .3, .1, 3, 1.3], [gold, .5, 2.1, .34, .1, 3, 1.3]],
        spear: [[deep, .28, 11, .28, .1, .6, 1.3], [gold, .7, 1.6, .2, .1, 6.6, 1.3]], hammer: [[deep, .36, 7, .36, .1, -.4, 1.3], [dark, 2.4, 1.5, 1.5, .1, 3.2, 1.3]],
        lyre: [[gold, .3, 3, .3, -.9, -1.1, 1.4], [gold, .3, 3, .3, .9, -1.1, 1.4], [gold, 2.1, .3, .3, 0, -2.6, 1.4], [gold, 2.4, .3, .3, 0, .3, 1.4], ['#f6f2e2', .06, 2.8, .06, -.45, -1.1, 1.4], ['#f6f2e2', .06, 2.8, .06, 0, -1.1, 1.4], ['#f6f2e2', .06, 2.8, .06, .45, -1.1, 1.4]],
        drum: [['#7a3a2a', 2.4, 1.8, 2, 0, -2.1, 1.6], [gold, 2.5, .2, 2.1, 0, -1.2, 1.6], [gold, 2.5, .2, 2.1, 0, -3, 1.6], [deep, .22, 2, .22, .9, -.4, 1.4]], horn: [[gold, .5, .5, 2.4, 0, -1.8, 2], [gold, 1, 1, .6, 0, -1.8, 3.4], [gold, 1.7, 1.7, .4, 0, -1.8, 3.9]],
        flute: [[gold, .4, .4, 4.6, -.6, -2, 1.7], [deep, .14, .14, .14, -.6, -1.75, 1], [deep, .14, .14, .14, -.6, -1.75, 2.2], [deep, .14, .14, .14, -.6, -1.75, 3]]
      };
      part(arm, items[what]);
      // the plinth is solid: nobody walks inside a statue
      for (let i = api.toCell(x) - 2; i <= api.toCell(x) + 2; i++) for (let j = api.toCell(z) - 2; j <= api.toCell(z) + 2; j++) if (Math.abs(W(i) - x) < 1.7 && Math.abs(W(j) - z) < 1.7) api.setSolid(i, j, true);
      const eye = part(g, [['#ff1f2f', .34, .2, .08, -.38, 9.45, .74, 1], ['#ff1f2f', .34, .2, .08, .38, 9.45, .74, 1]]);
      statues.push({ g, arm, eye, k, side });
    }
    // the altar, its ring of unlit flames, and the tablet of commandments
    const altar = { x: W(20), z: W(24) };
    const ay = layout.terrain(altar.x, altar.z);
    part(scenery, [[deep, 3.6, .5, 3.6, 0, .25, 0], [dark, 2.4, .5, 2.4, 0, .7, 0], [stone, 1.5, .5, 1.5, 0, 1.1, 0], ['#3a8aff', .9, .12, .9, 0, 1.42, 0, 1]], altar.x, ay, altar.z);
    for (let k = 0; k < 36; k++) { const a = k / 36 * 6.283; part(scenery, [['#2a5ad0', .5, .06, .22, 0, 0, 0, 1]], altar.x + Math.sin(a) * 4.5, ay + .06, altar.z + Math.cos(a) * 4.5).rotation.y = a; }
    const flames = Array.from({ length: 10 }, (_, k) => {
      const a = k / 10 * 6.283, x = altar.x + Math.sin(a) * 4.5, z = altar.z + Math.cos(a) * 4.5;
      part(scenery, [[deep, .5, 1.1, .5, 0, .55, 0], [gold, .7, .16, .7, 0, 1.18, 0]], x, ay, z);
      return { x, z, y: ay + 1.3, f: part(scenery, [['#3a8aff', .34, .6, .34, 0, .3, 0, 1], ['#cfe6ff', .18, .4, .18, 0, .22, 0, 1]], x, ay + 1.25, z) };
    });
    const braziers = [];
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) { const x = W(20) + side * 9.5, z = W(17.5 + k * 5); const y = layout.terrain(x, z); part(scenery, [[deep, .7, 1.6, .7, 0, .8, 0], [dark, 1.5, .5, 1.5, 0, 1.8, 0], ['#3a8aff', .9, .3, .9, 0, 2.15, 0, 1]], x, y, z); braziers.push({ x, z, y: y + 2.3 }); }
    part(scenery, [[dark, 3, 4, .5, 0, 2, 0], [deep, 3.4, .5, .8, 0, .25, 0], ['#8ac8ff', 2.2, .22, .08, 0, 3.1, .28, 1], ['#8ac8ff', 1.8, .22, .08, 0, 2.3, .28, 1], ['#8ac8ff', 2, .22, .08, 0, 1.5, .28, 1]], W(14), 0, W(31)).rotation.y = .5;
    const beams = [-1, 1].map(() => { const m = own(new THREE.CylinderGeometry(.18, .18, 1, 8, 1, true), unlit('#ff1f2f', { transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 0, 0); m.visible = false; return m; });
    thin(scenery);
    run.shrine = { god, head, irises, statues, beams, flames, braziers, altar, lit: 0, t: 0 };
    run.stage = 1; run.st = 0; run.prove = 0; run.praised = false;
  }
  const CALM = 6, WARN = 1.3, GAZE = 3.2;
  const eyeAt = new THREE.Vector3(), meAt = new THREE.Vector3(), mid = new THREE.Vector3();
  const COMMANDS = ['', 'WORSHIP THE GOD', 'PRAISE THE GOD', 'PROVE YOUR FAITH'];
  const HINTS = ['', 'When the eyes burn, do not move', 'When told to praise, use an emote', 'Hold the altar until every flame is lit'];
  function summon(kinds) { kinds.forEach((type, k) => { const i = 13 + (k * 5) % 14, j = 17 + ((k * 3) % 5) * 3, m = spawnMob(type, i, j, false); m.awake = true; m.born = 0; fx.pillar(m.x, m.y, m.z, '#3a8aff', .8, 9, .7); }); }
  function stepTemple(dt) {
    const S = run.shrine; if (!S || run.cine > 0) return;
    for (const b of S.braziers) if (Math.random() < dt * 9) emit(b.x + rand(-.3, .3), b.y, b.z + rand(-.3, .3), ['#3a8aff', '#8ac8ff', '#cfe6ff'], { n: 1, speed: .15, up: 2.2, g: -1.6, life: .8, size: .22 });
    const stage = run.stage ?? 1, left = run.mobs.filter(m => !m.dead).length;
    run.tt += dt; run.st = run.tt - (run.stageAt ?? 0);
    if (stage !== S.shown && stage <= 3) { S.shown = stage; api.banner(COMMANDS[stage], HINTS[stage], '#8ac8ff'); tone(80, 160, 1.4, 'sawtooth', .16); if (run.host) run.stageAt = run.tt; }
    S.t = Math.max(0, run.tt - (run.stageAt ?? 0));       // from the shared clock, so late joiners blink in step
    // worship: the eyes open and anything that moves is punished
    const c = S.t % (CALM + WARN + GAZE), warning = stage === 1 && c > CALM && c <= CALM + WARN, gaze = stage === 1 && c > CALM + WARN;
    if (warning && !S.warned) { tone(55, 110, WARN, 'sawtooth', .22); api.callout('THEIR EYES...'); shake(.3); }
    if (gaze && !run.gaze) { flash('#ff1f2f'); tone(300, 40, .6, 'square', .2); clearDangers(); }
    S.warned = warning; run.gaze = gaze;
    // praise: emote before the hymn ends
    const p = S.t % 8, praising = stage === 2 && p > 4;
    if (praising && !S.praising) { S.praised = false; api.callout('PRAISE HIM!'); [392, 494, 587, 784].forEach((f, i) => tone(f, f, 1.6, 'triangle', .07, i * .25)); }
    if (praising && me.emoteT > 0) S.praised = true;
    if (!praising && S.praising && stage === 2) { if (S.praised) { fx.pillar(me.x, me.y, me.z, '#ffd23d', 1, 10, .8); toast('Your praise is heard'); } else if (me.dead <= 0) { strikePlayer(30, 0, 0, 0); fx.pillar(me.x, me.y, me.z, '#ff1f2f', 1.4, 18, .6); toast('You stayed silent'); shake(.5); } }
    S.praising = praising;
    const glowing = gaze || praising;
    S.lit += ((glowing ? 1 : warning ? .6 : .12) - S.lit) * Math.min(1, dt * 6);
    S.irises.forEach(e => e.scale.set(1, Math.max(.12, S.lit), 1));
    S.statues.forEach(q => { q.eye.visible = S.lit > .3; q.arm.rotation.x = gaze ? -.8 : praising ? -.35 + Math.sin(run.time * 6 + q.k) * .22 : warning ? -.4 * ((c - CALM) / WARN) : Math.sin(run.time * .5 + q.k) * .04; });
    S.head.rotation.x += ((gaze ? .26 : praising ? -.08 : 0) - S.head.rotation.x) * Math.min(1, dt * 3); S.head.rotation.y = gaze ? Math.sin(run.time * 1.3) * .1 : Math.sin(run.time * .25) * .04;
    if (praising && Math.random() < dt * 14) emit(me.x + rand(-9, 9), rand(2, 7), me.z + rand(-9, 9), ['#ffd23d', '#fff6c8'], { n: 1, speed: .2, up: -.3, g: .5, life: 2, size: .14 });
    // prove: stand in the altar's ring while the statues' servants come
    const inRing = q => q.alive !== false && Math.hypot(q.x - S.altar.x, q.z - S.altar.z) < 4.6;
    if (run.host && stage === 3) {
      if (party().some(inRing)) run.prove += dt;
      run.waveT = (run.waveT ?? 3) - dt;
      if (run.waveT <= 0 && left < 4 + party().length) { run.waveT = 6; summon(['knight', 'skeleton']); }
    }
    const litCount = stage > 3 ? 10 : stage === 3 ? Math.min(10, Math.floor(run.prove)) : 0;
    S.flames.forEach((f, k) => { const on = k < litCount; f.f.visible = on; if (on) { f.f.scale.setScalar(1 + Math.sin(run.time * 12 + k) * .16); if (Math.random() < dt * 8) emit(f.x, f.y + .5, f.z, ['#3a8aff', '#cfe6ff'], { n: 1, speed: .2, up: 2.4, g: -1.5, life: .6, size: .16 }); } });
    const caught = gaze && me.dead <= 0 && c > CALM + WARN + .35 && (me.moving || me.dodgeT > 0 || me.attackT >= 0);
    S.caught = caught ? .25 : (S.caught ?? 0) - dt;
    S.beams.forEach((beam, k) => {
      beam.visible = S.caught > 0;
      if (!beam.visible) return;
      eyeAt.set(k ? 1.35 : -1.35, .75, 2.3); S.head.localToWorld(eyeAt); meAt.set(me.x, me.y + .9, me.z); mid.copy(eyeAt).add(meAt).multiplyScalar(.5);
      beam.position.copy(mid); beam.scale.set(1, eyeAt.distanceTo(meAt), 1); beam.lookAt(meAt); beam.rotateX(Math.PI / 2);
    });
    if (caught) { run.burn = (run.burn ?? 0) - dt; if (run.burn <= 0) { run.burn = .45; strikePlayer(14, 0, 0, 0); fx.sparks(me.x, me.y + .9, me.z, ['#ff1f2f', '#fff'], 30, 10, 5); shake(.4); } }
    if (run.host && !run.gaze) {
      if (stage === 1) { if (!S.sent && S.t > 3) { S.sent = true; summon(['knight', 'knight', 'skeleton']); } if (S.sent && left === 0 && S.t > 2 * (CALM + WARN + GAZE)) { run.stage = 2; run.stageAt = run.tt; S.sent = false; } }
      else if (stage === 2) { if (!S.sent && S.t > 3) { S.sent = true; summon(['mage', 'skeleton', 'skeleton']); } if (S.sent && left === 0 && S.t > 17) { run.stage = 3; run.stageAt = run.tt; S.sent = false; } }
      else if (stage === 3 && run.prove >= 10) { run.stage = 4; for (const m of run.mobs) if (!m.dead) { m.hp = 0; killMob(m, ''); } }
    }
    if ((run.stage ?? 1) >= 4 && !S.done) {                            // the reward waits on the dais
      S.done = true; api.callout('FAITH PROVEN'); flash('#3a8aff'); shake(.5);
      run.events.push(makeEvent('throne', api.toWorld(20), api.toWorld(14)));
    }
  }

  /* ---------- the throne left after the temple's trial ---------- */
  function makeEvent(kind, x, z) {
    const root = new THREE.Group(), y = api.heightAt(x, z); root.position.set(x, y, z); scene.add(root);
    const marker = part(root, [['#ffd23d', .2, .34, .2, 0, 0, 0, 1], ['#ffd23d', .2, .16, .2, 0, -.36, 0, 1]], 0, 3.1, 0);
    let extra = () => {};
      const blade = group(root, 0, 2.2, 0);
      for (const side of [-1, 1]) { const fang = part(blade, [['#2a0c14', .14, .5, .14, 0, .9, 0], ['#e0a828', .46, .12, .14, 0, .6, 0, 1], ['#a80c18', .3, .6, .1, 0, .25, 0, 1], ['#d81424', .24, .55, .09, side * .08, -.3, 0, 1], ['#ff2a3a', .16, .45, .08, side * .2, -.76, 0, 1], ['#ff7a80', .09, .3, .07, side * .34, -1.08, 0, 1], ['#ffd23d', .04, 1.1, .11, 0, 0, 0, 1]], side * .34, 0, 0); fang.rotation.z = side * .32; }
      part(root, [['#2a2440', 2, .4, 2, 0, .2, 0], ['#3a3260', 1.3, .4, 1.3, 0, .6, 0]]);
      extra = (t, dt) => { blade.position.y = 2.2 + Math.sin(t * 1.4) * .2; blade.rotation.y = t; if (Math.random() < dt * 30) emit(x + rand(-1, 1), y + .4, z + rand(-1, 1), ['#2a1466', '#7a5cff', '#0a0614'], { n: 1, speed: .2, up: 2.4, g: -1.6, life: 1.1, size: .2 }); };
    thin(root);                                                       // see through it when a goblin is behind
    const e = { kind, x, z, y, root, used: false, anim(t, dt) { marker.visible = !this.used; marker.position.y = 3.1 + Math.sin(t * 3) * .18; marker.rotation.y = t * 2; extra(t, dt); } };
    return e;
  }
  const near = () => run.events.find(e => !e.used && Math.abs(e.y - me.y) < 1 && Math.hypot(e.x - me.x, e.z - me.z) < 2.6);
  const nearLabel = () => near() ? 'Arise' : null;
  function interact() {
    if (run.beat === 'camp') { const g = !portals.ride && run.ready && portals.nearest(me); if (g) travel(g.id); return !!g; }
    if (byExit() && exitAsk()) { travel('>'); return true; }
    if (byHatch()) { travel('down'); return true; }
    const e = near();
    if (!e || run.choosing || me.dead > 0) return false;
    run.choosing = true;
    api.offer('The god is silent', [['arise', 'Take the fangs', 'Dragonfang Daggers, full health, 3 points'], ['leave', 'Walk away', 'Maybe later']], id => {
      run.choosing = false;
      if (id !== 'arise') return;
      e.used = true; api.give(30); gear.loot.setGot({ 5: 1 }); run.fangs = true; keepGot(); me.hp = 100; run.points += 3; showPoints(); api.awaken(); fx.pillar(me.x, me.y, me.z, '#7a5cff', 2.4, 16, 1.4); fx.shock(me.x, me.y + 1, me.z, '#4ad8ff', 6, .7); api.callout('YOU HAVE AWAKENED');
      [523, 659, 880].forEach((f, i) => tone(f, f, .14, 'triangle', .1, i * .07));
    }, 'Two crimson fangs float above the dais');
    return true;
  }
  // the floor belongs to the host: a guest's purchase or prize is asked for, and laid down there
  function share(x, z, kinds) {
    kinds = kinds.filter(v => v != null);
    if (run.host) return api.drop(x, z, kinds);
    run.asks.push({ n: ++run.hseq, x: r2(x), z: r2(z), kinds, born: run.time });
  }
  const lootKind = k => Number.isInteger(k) && (k >= 40 && k <= 46 || k > 0 && !!api.weapons[k]);      // 46: a prize the host has yet to roll
  function showPoints() {                   // level-ups are spent in camp, never over a scene or a fight
    $('points').hidden = !(run.on && run.points > 0 && run.beat === 'camp' && !frozen());
    $('pointsLeft').textContent = `${run.points} to spend`;
  }
  function spend(k) { if (run.points <= 0) return; run.points--; run.stats[k]++; if (k === 'swift') me.swift = 1; showPoints(); tone(660, 990, .1, 'square', .08); }

  /* ---------- allies: the shadow army ---------- */
  const shadowSkin = new THREE.MeshBasicMaterial({ color: '#171030' }), shadowEdge = new THREE.MeshBasicMaterial({ color: '#35208a' });
  function raiseShadow(m) {
    if (me.slots[me.cur]?.w !== 30 || run.allies.filter(a => a.shadow).length >= 7) return;
    const rig = RIGS[m.type](m.color); let n = 0;
    for (const o of rig.meshes) o.material = o.userData.base = o.userData.glow ? eyeGlow : (n++ % 3 ? shadowSkin : shadowEdge);
    const root = rig.root; root.position.set(m.x, api.heightAt(m.x, m.z), m.z); scene.add(root);
    run.allies.push({ shadow: true, rig, root, type: m.type, x: m.x, z: m.z, face: 0, born: 0, life: 40, wind: 0, strike: 0, moving: 0, gait: 0, id: ++run.seq, rest: 1, scale: m.scale * 1.08, stun: 0, charging: 0, leap: 0 });
    fx.pillar(m.x, root.position.y, m.z, '#5a3cd0', 1, 7, .9); fx.sparks(m.x, .3, m.z, ['#7a5cff', '#4ad8ff'], 26, 6, 8, .8); tone(60, 320, .9, 'sawtooth', .16);
    api.callout('RISE');
  }
  const eyeGlow = new THREE.MeshBasicMaterial({ color: '#7ad8ff' });
  function stepAllies(dt) {
    for (let k = run.allies.length - 1; k >= 0; k--) {
      const a = run.allies[k]; a.life -= dt; a.rest -= dt; a.born = Math.min(1, a.born + dt * 1.2);
      if (a.life <= 0) { fx.shatter(a.root, 0, 0, .3); scene.remove(a.root); if (a.shadow) run.trash.push({ root: a.root, t: 2.5 }); run.allies.splice(k, 1); continue; }
      let foe = null, fd = 11;
      for (const q of targets()) { const d = Math.hypot(q.x - a.x, q.z - a.z); if (d < fd) { fd = d; foe = q; } }
      const id = foe && (foe.boss ? 0 : foe.mob.id), bonus = power(0);
      if (!a.shadow) {                                        // the sprite floats at your shoulder and zaps
        a.x += (me.x + Math.sin(run.time * 2) * 1.1 - a.x) * Math.min(1, dt * 5); a.z += (me.z + Math.cos(run.time * 2) * 1.1 - a.z) * Math.min(1, dt * 5);
        a.root.position.set(a.x, me.y + 1.9 + Math.sin(run.time * 4) * .15, a.z); a.root.rotation.y += dt * 5;
        if (foe && a.rest <= 0 && fd < 8) { a.rest = 1.1; for (let i = 0; i <= 8; i++) emit(a.x + (foe.x - a.x) * i / 8, me.y + 1.9 - i * .14, a.z + (foe.z - a.z) * i / 8, ['#bff2ff', '#fff'], { n: 1, speed: .3, up: 0, g: 0, life: .2, size: .12 }); deal(id, Math.round(9 * bonus), 0, 0, 0, 0); foe.flashT = .1; tone(1400, 500, .1, 'triangle', .07); }
        continue;
      }
      const tx = foe ? foe.x : me.x + Math.sin(a.id * 2.4) * 2.4, tz = foe ? foe.z : me.z + Math.cos(a.id * 2.4) * 2.4, d = Math.hypot(tx - a.x, tz - a.z);
      let moving = false;
      a.strike = Math.max(0, a.strike - dt * 3.6);
      if (a.born >= 1) {
        if (a.wind > 0) { a.wind += dt / .28; if (a.wind >= 1) { a.wind = 0; a.strike = 1; a.rest = .5; if (foe && d < 2.2) { deal(id, Math.round(14 * bonus), (foe.x - a.x) / (d || 1), (foe.z - a.z) / (d || 1), 5, 0); foe.flashT = .1; fx.slash(a.x, a.root.position.y + .8, a.z, a.face, '#7a5cff', 1.8, { arc: 2.4 }); fx.sparks(foe.x, .9, foe.z, ['#7a5cff', '#4ad8ff'], 12, 8, 3); } } }
        else if (foe && d < 1.7 && a.rest <= 0) a.wind = .01;
        else if (d > (foe ? 1.3 : .6)) moving = walk(a, tx, tz, d > 9 ? 9 : 5.2, dt, true);
        if (d > 16 && !foe) { a.x = me.x; a.z = me.z; }
      }
      a.face = turnTo(a.face, Math.atan2(tx - a.x, tz - a.z), dt * 9); a.moving += ((moving ? 1 : 0) - a.moving) * Math.min(1, dt * 10); a.gait += dt * 8 * a.moving;
      a.root.position.set(a.x, api.heightAt(a.x, a.z) - (1 - ease(a.born)) * 1.8, a.z); a.root.rotation.set(a.strike > 0 ? Math.sin(a.strike * Math.PI) * .4 : 0, a.face, 0); a.root.scale.setScalar(a.scale);
      a.rig.pose(a, run.time);
      if (Math.random() < dt * 14) emit(a.x + rand(-.3, .3), a.root.position.y + rand(.1, 1.2), a.z + rand(-.3, .3), ['#2a1466', '#5a3cd0', '#0a0614'], { n: 1, speed: .2, up: 1.6, g: -1.4, life: .8, size: .17 });
    }
  }

  /* ---------- the party: who is here, who runs the monsters ---------- */
  /* ---------- the party: who is here, who runs the monsters ---------- */
  function party() {                        // me first
    return [{ peer: api.myPeer(), w: me.slots.find(s => s?.w)?.w ?? 0, age: run.age, x: me.x, y: me.y, z: me.z, alive: me.dead <= 0 && me.ghost <= 0, lives: run.lives, picked: run.picked, c: null }, ...api.mates()];
  }
  function nearestPlayer(x, z) {
    let best = null, d = Infinity;
    for (const q of party()) if (q.alive) { const on = statusOf(q.peer); let e = Math.hypot(q.x - x, q.z - z, run.deep ? (q.y - run.fy) * 2 : 0); if (on.some(s => s.key === 'swallow' || s.key === 'stone')) e += 1000; else if (on.some(s => s.key === 'mark')) e *= .45; if (e < d) { d = e; best = q; } }
    return best ?? { x: me.x, z: me.z, alive: false };
  }
  // another run in the same room: a finished one, or one we have finished with
  const elsewhere = c => !!c && c.seed !== run.seed && !!c.ov;
  // a mate whose clock has stopped (tab hidden, iPad asleep) still sends packets, but cannot run anything
  function awake(q) {
    const now = performance.now(); let beat = run.beats.get(q.peer);
    if (!beat || beat.age !== q.age) run.beats.set(q.peer, beat = { age: q.age, at: now });
    return now - beat.at < 3500;
  }
  function tick() {                         // seniority grows with real time, however slow the frames are
    const now = performance.now(), gap = now - (run.clockAt ?? now); run.clockAt = now;
    run.age += Math.min(gap, 500);
    // back from a long pause: somebody else has been running things, so follow them rather than overwrite them
    if (gap > 4000) { const others = api.mates(); if (others.length) run.age = Math.min(run.age, ...others.map(q => q.age - 1000)); }
  }
  const older = (a, b) => (b.age > a.age + 400 || (Math.abs(b.age - a.age) <= 400 && b.peer < a.peer)) ? b : a;

  /* ---------- what goes over the network (the room carries at most 4 KiB, so rows are packed as short base-36 text) ---------- */
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const n36 = (v, k = 1) => v === undefined || v === null ? '' : Math.round(v * k).toString(36);
  const packRows = list => list.map(r => r.join('|')).join(';');
  const unpack = (s, n, max) => typeof s === 'string' && s ? s.split(';', max).map(r => r.split('|')).filter(r => r.length === n) : [];
  const num = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7;
  const rows = (list, n, max) => Array.isArray(list) ? list.slice(0, max).filter(r => Array.isArray(r) && r.length === n) : [];
  const nums = (r, ...skip) => r.every((v, i) => skip.includes(i) || num(v));
  const HEX = /^#[0-9a-f]{6}$/i;
  const F = { charge: 1, stun: 2, elite: 4, leap: 8, small: 16, job: 32, den: 64, decoy: 128 };
  const mobRow = m => [n36(m.id), n36(TYPE_KEYS.indexOf(m.type)), n36(m.x, 20), n36(m.z, 20), n36(m.face, 20), n36(Math.max(0, m.hp)), n36(m.max), n36(m.wind, 50), n36(m.strike, 10),
    n36((m.charging > 0 ? F.charge : 0) | (m.stun > 0 ? F.stun : 0) | (m.elite ? F.elite : 0) | (m.leap > 0 ? F.leap : 0) | (m.small ? F.small : 0) | (m.tag ? F.job : 0) | (m.tag === 'den' ? F.den : 0) | (m.tag === 'decoy' ? F.decoy : 0)), n36(m.moving, 10), n36(m.sb ?? 0), n36(abil.bits(m)), run.deep ? n36(m.y, 10) : ''];
  const warnRow = w => [w.id, n36(w.x, 10), n36(w.z, 10), n36(w.r, 10), n36(w.dir, 100), n36(w.len, 10), n36(w.width, 10), n36(w.time, 100), n36(w.t, 100), w.color ? w.color.slice(1) : '', w.fx ?? '', n36(w.dmg), n36(w.knock), run.deep ? n36(w.y, 10) : ''];
  const boltRow = e => [e.id, n36(e.x, 10), n36(e.y, 10), n36(e.z, 10), n36(e.dir, 100), n36(e.speed, 10), e.color.slice(1), n36(e.dmg), n36(e.size, 100), n36(run.time - e.born, 100), e.vy ? n36(e.vy, 10) : ''];
  const blastRow = e => [e.id, n36(e.x, 10), n36(e.z, 10), n36(e.r, 10), n36(e.inner, 10), n36(e.dir, 100), n36(e.arc, 100), n36(e.dmg), n36(e.knock), run.deep ? n36(e.y, 10) : ''];
  function bossRow(b) {
    if (b.custom) return ['f', Math.max(0, Math.round(b.hp)), Math.round(b.max), r1(b.intro), r1(b.invuln), b.dead ? 1 : 0, b.custom.state(b)];
    return [BOSS_KEYS.indexOf(b.key), r1(b.x), r1(b.y), r1(b.z), r2(b.face), Math.max(0, Math.round(b.hp)), b.max, b.rage ? 1 : 0, b.def.moves.indexOf(b.move), r2(b.wind), r1(b.strike), r1(b.casting), r1(b.breathing), r1(b.charging), r1(b.air), r1(b.invuln), r2(b.squash), r1(b.moving), b.dead ? 1 : 0, b.fist ? [b.fist.side, r1(b.fist.x), r1(b.fist.y), r1(b.fist.z)] : 0];
  }
  function pack(budget = 2600) {
    const c = { st: 'run', a: Math.round(run.age), seed: run.seed, floor: clamp(run.floor, 1, 99), sk: run.sk, gn: run.gen, bt: run.beat, ov: 0, lv: run.lives, pk: run.picked, boom: has('boom'), fv: run.forever ? 1 : 0 };
    if (run.tale) c.tl = run.tale;
    if (!run.host) {
      c.tg = run.tag;                           // hit numbers start again with every join: the host counts them per visit
      c.hit = run.hits.filter(h => run.time - h.born < 1.5).map(h => [h.n, h.id, h.dmg, h.dx, h.dz, r1(h.knock), h.stun, h.st]);
      if (run.fangs) c.fg = 1;
      if (run.decoy && run.decoy.until > run.time) c.dc = [r1(run.decoy.x), r1(run.decoy.z), r1(run.decoy.until - run.time)];
      if (stories.active && stories.myVote) c.sv = 1;
      c.dr = run.asks.filter(a => run.time - a.born < 2.5).slice(-3).map(a => [a.n, a.x, a.z, a.kinds]);
      if (run.trip && run.time - run.trip.born < 2.5) c.tr = [run.trip.n, run.trip.what];
      return c;
    }
    const paid = gear.loot.got(); c.lg = paid[4] | paid[5] << 2;       // legendaries and mythics already handed out
    const mobs = liveMobs();
    c.m = packRows(mobs.map(mobRow));
    c.b = run.boss ? bossRow(run.boss) : 0;
    c.ft = r1(run.ftime);
    c.ct = r1(run.count);
    c.ch = chairs();
    c.sc = stories.state();
    c.sg = saga.state();
    if (run.beat === 'camp') { c.cg = saga.camp.ids?.() ?? []; if (portals.ride) c.dp = portals.state(); }
    if (run.layout) c.fr = rooms.state();
    if (run.deep) c.ly = api.layers.state();
    if (run.den) c.dz = run.den.asleep ? 1 : 0;
    if (run.beat === 'piece' && H.active) c.ev = H.state();
    if (run.temple) { c.tt = r2(run.tt ?? 0); c.sa = r2(run.stageAt ?? 0); c.wv = run.stage ?? 1; c.pv = r1(run.prove ?? 0); c.from = run.from ?? ''; }
    c.k = run.killed.filter(k => run.time - k.born < 1.5).slice(-14).map(k => [k.id, k.by]);
    const told = run.tele.filter(w => !w.local);
    c.w = packRows(told.slice(-32).map(warnRow)); c.wn = told.length;
    c.ab = abil.pack();
    c.bl = packRows(run.blasts.filter(e => run.time - e.born < .7).slice(-6).map(blastRow));
    let bolts = run.shotsSent.filter(e => run.time - e.born < .6).slice(-28);
    c.bo = packRows(bolts.map(boltRow));
    // over budget: give up the least vital first. What is cut is only old news or the far edge of the floor.
    const trim = [
      () => c.bo = packRows(bolts.slice(-18).map(boltRow)),
      () => c.bo = packRows(bolts.slice(-10).map(boltRow)),
      () => c.w = packRows(told.slice(-24).map(warnRow)),
      () => c.bo = packRows(bolts.slice(-5).map(boltRow)),
      () => c.ab = c.ab.split(';').slice(-10).join(';'),
      () => { const crew = party(), far = m => Math.min(...crew.map(q => Math.hypot(q.x - m.x, q.z - m.z))); c.m = packRows([...mobs].sort((a, b) => far(a) - far(b)).slice(0, 22).map(mobRow)); c.mp = 1; },
      () => c.w = packRows(told.slice(-16).map(warnRow))
    ];
    run.trimmed = 0;
    while (run.trimmed < trim.length && JSON.stringify(c).length > budget) trim[run.trimmed++]();
    return c;
  }
  const BEATS = ['camp', 'arrive', 'calm', 'board', 'piece', 'payoff', 'boss', 'spoils', 'home', 'temple'];
  const validPlace = (beat, sk) => beat === 'camp' ? sk === 'camp' : beat === 'temple' ? sk === 'temple' : typeof sk === 'string' && (shipped(sk) || !!BOSSES[bossOf(sk)] && ['boss', 'spoils', 'home'].includes(beat));
  // a guest follows the host from beat to beat
  function follow(c) {
    if (!BEATS.includes(c.bt) || !validPlace(c.bt, c.sk)) return;
    if ((c.gn | 0) !== run.gen || run.fresh) {
      run.fresh = false; run.gen = c.gn | 0; run.floor = clamp(c.floor | 0, 1, 99);
      enterBeat(c.bt, c.sk);
      if (c.bt === 'board') { run.beat = 'board'; }
    } else if (c.bt !== run.beat) {
      if (c.bt === 'board') { run.beat = 'board'; run.beatT = 0; }
      else step(c.bt);
    }
  }
  function mirror(host) {                   // guests copy the host's world
    const c = host.c;
    if (!c || c === run.lastPacket) return;
    run.lastPacket = c;
    // the story first: a scene already started here must not be started twice by the saga's own sync
    if (Array.isArray(c.sc)) attempt('scene sync', () => stories.apply(c.sc));
    if (c.sg) attempt('saga sync', () => saga.apply(c.sg));
    run.hostGates = Array.isArray(c.cg) ? c.cg.filter(id => typeof id === 'string' && (shipped(id) || id.startsWith('boss_') && BOSS_GATES[id.slice(5)])).slice(0, 5) : null;
    if (num(c.ct)) run.count = c.ct;
    if (run.beat === 'camp') portals.apply(c.dp);
    if (num(c.ch)) run.hostChairs = c.ch;
    if (run.den && num(c.dz)) run.den.asleep = !!c.dz;
    if (run.temple && typeof c.from === 'string') run.from = c.from;
    if (run.layout && Array.isArray(c.fr)) attempt('rooms sync', () => rooms.apply(c.fr));
    if (run.deep && Array.isArray(c.ly)) attempt('floor sync', () => api.layers.apply(c.ly));
    if (run.beat === 'piece' && H.active && Array.isArray(c.ev)) attempt('set piece sync', () => H.apply(c.ev));
    if (run.beat === 'boss' && !run.boss && !run.bossDone && c.b && !stories.active) startBoss(bossOf(run.sk));
    const keep = new Set();
    if (Number.isInteger(c.lg)) gear.loot.setGot({ 4: c.lg & 3, 5: c.lg >> 2 & 3 });
    for (const row of unpack(c.m, 14, 48)) {
      const [id, type, x20, z20, f20, hp, max, w50, s10, flags, mv10, sb, ab, y10] = row.map(v => parseInt(v, 36));
      if (![id, type, x20, z20, f20, hp, max, w50, s10, flags, mv10, sb, ab].every(Number.isFinite) || !TYPE_KEYS[type]) continue;
      keep.add(id);
      const x = x20 / 20, z = z20 / 20;
      let m = run.mobs.find(m => m.id === id);
      const y = run.deep && Number.isFinite(y10) ? y10 / 10 : undefined;
      if (!m) {
        level(y ?? me.y);
        m = spawnMob(TYPE_KEYS[type], api.toCell(x), api.toCell(z), !!(flags & F.elite), id, !!(flags & F.small));
        run.seq = Math.max(run.seq, id); m.x = x; m.z = z; if (y !== undefined) m.y = y;
        level(me.y);
      }
      if (flags & F.leap) { if (!(m.leap > 0) && !m.wasLeap) m.leap = .45; m.wasLeap = true; } else m.wasLeap = false;
      if (flags & F.charge) { if (!m.wasCharge) m.charging = .75; m.wasCharge = true; } else { m.wasCharge = false; m.charging = 0; }
      if (flags & F.decoy) m.tag = 'decoy'; else if (flags & F.job) m.tag ??= flags & F.den ? 'den' : m.d.still ? 'frp' : 'fr';
      m.bits = ab;
      m.net = { x, y, z, face: f20 / 20, moving: mv10 / 10 }; m.hp = hp; m.max = max; m.wind = w50 / 50; m.strike = Math.max(m.strike, s10 / 10); m.stun = flags & F.stun ? .2 : 0; m.awake = true; m.sb = sb;
    }
    for (const r of rows(c.k, 2, 16)) { const m = run.mobs.find(m => m.id === r[0]); if (m && !m.dead) { m.hp = 0; killFx(m, String(r[1])); } }
    if (!c.mp) for (let i = run.mobs.length - 1; i >= 0; i--) if (!run.mobs[i].dead && !keep.has(run.mobs[i].id)) { removeMob(run.mobs[i]); run.mobs.splice(i, 1); }
    const b = run.boss;
    if (b?.custom) {
      const r = c.b;
      if (Array.isArray(r) && r[0] === 'f' && r.length === 7 && nums(r, 0, 6)) {
        b.net = { hp: r[1], max: r[2], intro: r[3], invuln: r[4] };
        if (Array.isArray(r[6])) b.custom.apply(b, r[6]);
        if (r[5] && !b.dead) { b.hp = 0; killBoss(); }
      }
    } else if (b && Array.isArray(c.b) && c.b.length === 20 && nums(c.b, 19)) {
      const [, x, y, z, face, hp, max, rage, move, wind, strike, casting, breathing, charging, air, invuln, squash, moving, dead, fist] = c.b;
      b.net = { x, y, z, face, hp, max, rage, move: b.def.moves[move] ?? null, wind, strike, casting, breathing, charging, air, invuln, squash, moving, fist: Array.isArray(fist) && fist.length === 4 && nums(fist) ? { side: fist[0], x: fist[1], y: fist[2], z: fist[3] } : null };
      if (dead && !b.dead) { b.hp = 0; killBoss(); }
    } else if (b && c.b === 0 && !b.dead && b.intro <= 0) { b.hp = 0; killBoss(); }      // only when the host says it is gone
    if (num(c.ft) && Math.abs(c.ft - run.ftime) > .25) run.ftime = c.ft;
    if (num(c.tt)) run.tt = c.tt;
    if (num(c.sa)) run.stageAt = c.sa;
    if (num(c.wv)) run.stage = c.wv;
    if (num(c.pv)) run.prove = c.pv;
    const listed = new Set();
    for (const r of unpack(c.w, 14, 32)) {
      const [id, x, z, rad, dir, len, width, time, t, color, fx, dmg, knock, y] = r;
      const v = (s, k = 1) => s === '' ? undefined : parseInt(s, 36) / k;
      const o = { id, x: v(x, 10), z: v(z, 10), r: v(rad, 10) || undefined, dir: v(dir, 100), len: v(len, 10), width: v(width, 10), time: v(time, 100), t: v(t, 100), color: HEX.test('#' + color) ? '#' + color : undefined, fx: fx || undefined, dmg: v(dmg), knock: v(knock), y: v(y, 10) };
      listed.add(id);
      if (!num(o.x) || !num(o.z) || !num(o.time) || !num(o.t) || run.seen.has('w' + id) || o.t >= o.time) continue;
      run.seen.add('w' + id);
      warn(o);
    }
    // a marker the host has called off goes away here too (only when the list is complete)
    if (c.wn === listed.size) for (let k = run.tele.length - 1; k >= 0; k--) { const w = run.tele[k]; if (!w.local && !listed.has(w.id) && w.time - w.t > .3) { run.tele.splice(k, 1); dropWarning(w, false); } }
    for (const r of unpack(c.bl, 10, 6)) {
      const [x, z, rad, inner, dir, arc, dmg, knock, y] = r.slice(1).map(v => parseInt(v, 36));
      if ([x, z, rad, inner, dir, arc, dmg, knock].every(Number.isFinite)) blast({ id: r[0], x: x / 10, z: z / 10, r: rad / 10, inner: inner / 10, dir: dir / 100, arc: arc / 100, dmg, knock, y: Number.isFinite(y) ? y / 10 : undefined }, true);
    }
    for (const r of unpack(c.bo, 11, 28)) {
      const [id, x, y, z, dir, speed, color, dmg, size, age, vy] = r;
      const v = [x, y, z, dir, speed, dmg, size, age].map(s => parseInt(s, 36));
      if (!v.every(Number.isFinite) || !HEX.test('#' + color) || run.seen.has('b' + id)) continue;
      run.seen.add('b' + id); bolt(v[0] / 10, v[1] / 10, v[2] / 10, v[3] / 100, v[4] / 10, '#' + color, v[5], v[6] / 100, 2.6, id, v[7] / 100, parseInt(vy || '0', 36) / 10);
    }
    abil.apply(c.ab);                                             // after the monsters, so every event finds its caster
  }
  // once the joiner can see where the host is, set them down beside them
  function joinBeside(host, dt) {
    if ((run.joinAt -= dt) > 1 || !num(host.x) || !num(host.z)) return;
    run.joinAt = 0;
    if (Math.hypot(host.x - me.x, host.z - me.z) < 9) return;
    if (run.deep) { if (num(host.y)) api.place(host.x, host.y, host.z, me.face); return; }
    const i = api.toCell(host.x), j = api.toCell(host.z);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]]) {
      if (api.solid(i + a, j + b) || api.hazardAt(api.toWorld(i + a), api.toWorld(j + b)) === 1) continue;
      api.place([i + a, j + b], run.exit); return;
    }
  }
  function mirrorMob(m, dt, t) {
    m.born = Math.min(1, m.born + dt * 2.4); m.target.flashT -= dt;
    if (m.dead) return stepMob(m, dt, t);
    const n = m.net;
    if (n) { const k = Math.hypot(n.x - m.x, n.z - m.z) > 3.5 ? 1 : Math.min(1, dt * 14); m.x += (n.x - m.x) * k; m.z += (n.z - m.z) * k; m.face = turnTo(m.face, n.face, k); m.moving += (n.moving - m.moving) * Math.min(1, dt * 10); }
    m.strike = Math.max(0, m.strike - dt * 4.5); m.leap = Math.max(0, m.leap - dt); if (m.charging > 0) m.charging = Math.max(.001, m.charging - dt);
    if (run.deep && n?.y !== undefined) m.y += (n.y - m.y) * Math.min(1, dt * 14); else m.y = api.heightAt(m.x, m.z);
    m.gait += dt * m.d.speed * 1.6 * m.moving + (m.charging > 0 ? dt * 6 : 0);
    animateMob(m, dt, t);
    return true;
  }

  /* ---------- public ---------- */
  function targets() {
    const list = [];
    for (const m of run.mobs) if (!m.dead && !(bitsFor(m) & 1)) list.push(m.target);      // burrowed or vanished: nothing to hit
    if (run.boss && !run.boss.dead && run.boss.intro <= 0 && run.boss.target.visible) list.push(run.boss.target);
    return list;
  }
  // the extra buttons the story needs, and only while they mean something
  const bar = document.createElement('div'); bar.id = 'advBar';
  const button = (label, press) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.hidden = true; b.onclick = () => { b.blur(); press(); }; bar.append(b); return b; };
  const mapButton = button('Map', () => saga.map.show({ isHost: true }));
  // a last resort, and always a choice: one tap asks, a second within a few seconds skips the part
  let asked = 0;
  const helpButton = button('Ask Gran to skip this', () => {
    if (performance.now() - asked < 4000) { asked = 0; helpButton.textContent = 'Ask Gran to skip this'; H.finishNow(); return; }
    asked = performance.now(); helpButton.textContent = 'Skip it? Tap again';
    setTimeout(() => { if (asked) helpButton.textContent = 'Ask Gran to skip this'; asked = 0; }, 4000);
  });
  const homeButton = button('Back to camp', () => { if (run.host && run.beat === 'home') goTo('camp', 'camp'); });
  document.body.append(bar);
  function drawBar() {
    const open = run.on && run.host && !frozen();
    mapButton.hidden = !(open && !run.tale && run.beat === 'camp' && !run.lesson && !progress(saga.save).gate);
    helpButton.hidden = !(open && run.beat === 'piece' && H.stuck);
    helpButton.textContent = tw(asked ? 'Skip it? Tap again' : 'Ask Gran to skip this');
    homeButton.hidden = !(open && run.beat === 'home' && run.beatT > 3);
  }

  function start(join, forever, tale) {    // join: the host's packet, if the party is already out; tale: a campaign's id
    use(join ? join.tl : tale);
    run.stats = { might: 0, vit: 0, swift: 0, arc: 0 }; run.points = 0;
    Object.assign(run, { on: true, floor: floorNow(), lives: 3, level: 1, xp: 0, kills: 0, relics: [], choosing: false, combo: 0, comboT: 0, picked: 0, age: join ? -2000 : 0, host: !join, lastPacket: null, hits: [], hseq: 0, done: new Map(), beats: new Map(), clockAt: null, joinAt: null, hostPeer: null, eseq: 0, tag: Math.random().toString(36).slice(2, 5), time: 0, wait: 0, armed: new Set(), laid: new Map(), asks: [], lootSeed: null, decoy: null, fangs: false, weak: 1, start: null, finishing: null, from: null, lesson: '', told: false, hostGates: null, hostChairs: null, hauled: 0, held: null, gen: 0, trip: null, ready: false, boardedAt: null, fresh: false, beat: 'camp', sk: 'camp' });
    run.forever = join ? !!join.fv : !!forever;
    ST.reset(true);
    run.seed = join ? join.seed : 1 + (Math.random() * 1e6 | 0);
    me.swift = 0;
    run.noLesson = !!join || chairs() > 0;            // anyone with a chair at the table knows the buttons
    run.opening = !join && !run.tale && !saga.save.seen.includes('spill') && !saga.save.q.some(Boolean);
    if (join) { run.fresh = true; run.joinAt = 1.5; follow(join); if (run.fresh) enterBeat('camp', 'camp'); run.fresh = !join.bt; }
    else goTo('camp', 'camp');
  }
  function stop() {
    clearFloor(); clearScenery(); world.clear(); fx.clear(); api.horizon(false); leaveCamp();
    for (let guard = 60; saga.cine.active && guard--;) saga.cine.skip();
    portals.hideUI();
    use(null);
    run.on = false; $('points').hidden = true; drawBar(); api.holdMusic?.(null);
  }

  function onDeath() {
    if (run.beat === 'piece') { me.dead = 2.5; return; }      // a set piece goes back to its checkpoint and costs nothing
    run.lives--;
    if (run.lives <= 0) { me.dead = 9999; if (party().length > 1) toast('Out of lives. Your party carries on'); }
    else { me.dead = 2.5; toast(`${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left`); if (party().length === 1) { for (const m of run.mobs) { m.wind = 0; m.charging = 0; } clearDangers(); } }
  }

  function update(dt) {
    if (!run.on) return;
    run.time += dt; run.ftime += dt; tick(); run.comboT -= dt; run.cine -= dt; run.beatT += dt;
    const all = party(), up = all.filter((q, k) => awake(q) || !k);
    let host = up.reduce(older);
    // ages arrive late, so two goblins can each pick themselves: the one with the higher id gives way to a mate already running it
    if (host === all[0]) host = up.find(q => q.c?.m !== undefined && q.c.seed === run.seed && q.peer < host.peer && Math.abs(q.age - host.age) < 1500) ?? host;
    run.hostPeer = host.peer;
    const wasHost = run.host; run.host = host === all[0];
    if (!run.host && host.c.m === undefined) {
      // the one picked to run things has not noticed yet (its packet is still a guest's): keep what we have
    } else if (!run.host) {
      run.forever = !!host.c.fv;
      if (host.c.seed !== run.seed) { run.seed = host.c.seed; run.fresh = true; }
      if (use(host.c.tl)) run.fresh = true;                        // the host's campaign is everybody's
      follow(host.c);
      mirror(host);
      if (run.joinAt > 0 && run.beat !== 'piece') joinBeside(host, dt);
    } else {
      if (!wasHost) {                                             // take over cleanly: drop half-finished attacks
        toast('You are running the adventure now');
        attempt('films', () => saga.takeOver());                    // films the old host still had to show
        for (const q of party()) run.laid.set(q.peer, run.gen);     // the old host's starter gifts may still be lying here: none twice
        for (const m of run.mobs) { m.path = []; m.think = 0; m.rest = 1; m.kx = m.kz = m.wind = m.charging = m.leap = m.air = 0; }   // and nothing left hanging mid-pounce
        const b = run.boss;
        if (b && !b.custom) { Object.assign(b, { cool: 1.5, move: null, wind: 0, casting: 0, breathing: 0, charging: 0, air: 0, fist: null, net: null }); b.y = 0; b.queue ??= []; }
        else if (b) b.net = null;
      }
      for (const q of all.slice(1)) {                               // apply the hits guests report, and count their skips
        if (q.c.sv && stories.active) stories.vote(q.peer);
        const visit = q.peer + '/' + q.c.tg;
        let done = run.done.get(visit) ?? 0;
        for (const r of rows(q.c.hit, 8, 24).sort((a, b) => a[0] - b[0])) {
          const [n, id, dmg, dx, dz, knock, stun, st] = r;
          if (!nums(r) || n <= done || dmg < 0 || dmg > 2000) continue;
          const codes = [st % 32, st / 32 | 0].filter(v => v > 0 && v <= 17);
          done = n; applyHit(id, dmg, dx, dz, knock, stun, q.peer, codes.length ? codes : null);
        }
        if (q.c.fg) gear.loot.setGot({ 5: 1 });
        if (Array.isArray(q.c.dc) && q.c.dc.length === 3 && q.c.dc.every(num)) decoy(q.c.dc[0], q.c.dc[1], q.c.dc[2]);
        run.done.set(visit, done);
        let given = run.done.get(visit + '/drop') ?? 0;
        for (const [n, x, z, kinds] of rows(q.c.dr, 4, 3)) {
          if (!num(n) || n <= given || !num(x) || !num(z) || !Array.isArray(kinds) || kinds.length > 8 || !kinds.every(lootKind)) continue;
          given = n; dropLoot(x, z, kinds.map(k => k === 46 ? weapon('event') : k));
        }
        run.done.set(visit + '/drop', given);
        const t = q.c.tr;
        if (Array.isArray(t) && num(t[0]) && typeof t[1] === 'string' && t[0] > (run.done.get(visit + '/trip') ?? 0)) { run.done.set(visit + '/trip', t[0]); board(t[1]); }
      }
    }
    for (let k = timers.length - 1; k >= 0; k--) if ((timers[k].t -= dt) <= 0) timers.splice(k, 1)[0].f();
    if (has('regen') && me.dead <= 0) me.hp = Math.min(100, me.hp + dt * 1.6 * has('regen'));
    const quiet = frozen(), busy = !!run.layout && rooms.busy();
    if (run.beat !== run.slate) { run.slate = run.beat; if (!FIGHTING.has(run.beat)) cleanSlate(); }
    if (quiet && !run.wasQuiet) cleanSlate();
    if (run.wasBusy && !busy) { clearDangers(); ST.reset(); }
    run.wasQuiet = quiet; run.wasBusy = busy;
    run.frame++;
    for (let k = run.mobs.length - 1; k >= 0; k--) {
      const m = run.mobs[k];
      if ((quiet || run.cine > 0 || (run.temple && run.gaze)) && !m.dead) { m.rig.pose(m, run.time); continue; }
      run.weak = run.host ? weakness(m) : 1;
      level(m.y);
      if (!(run.host ? stepMob : mirrorMob)(m, dt, run.time)) { removeMob(m); run.mobs.splice(k, 1); }
      run.weak = 1;
    }
    level(me.y);
    if (quiet) clearDangers();
    if (run.boss && run.host) run.weak = weakness(run.boss);
    stepBoss(dt, run.time); run.weak = 1; abil.update(dt); stepWarnings(dt); stepBolts(dt);
    stepStarter(all);
    stepAllies(dt); if (run.temple) stepTemple(dt);
    for (const e of run.events) e.anim(run.time, dt);
    if (run.layout) {
      if (!run.deep) world.update(dt, me, (x, z) => api.solid(api.toCell(x), api.toCell(z)));
      else { api.layers.host(run.host); level(rooms.level() ?? me.y); }
      attempt('rooms', () => rooms.update(dt));
      level(me.y);
      stepDen(dt);
      if (run.deep) stepDeep(dt);
    }
    if (run.npc) run.npc.pose(run.time);
    if (run.rune) { run.rune.hatch.update(dt); if (Math.random() < dt * 6) emit(run.rune.x + rand(-1, 1), run.rune.y + .2, run.rune.z + rand(-1, 1), ['#3a8aff', '#8ac8ff'], { n: 1, speed: .1, up: 1.4, g: -1, life: 1.2, size: .1 }); }
    if (run.beat === 'piece' && H.active) attempt('set piece', () => H.update(dt));
    attempt('scene', () => stories.update(dt));
    if (saga.cine.active || saga.map.visible) saga.update(dt, run.time);
    else if (run.beat === 'camp') saga.camp.update(dt, run.time, me, party());
    if (run.beat === 'camp') stepCamp(dt);
    stepTravel(dt);
    if (run.host) {
      if (run.beat !== 'camp') direct(dt);
      if (run.beat === 'boss' && !run.boss && !run.bossDone && !frozen() && run.beatT > .3) startBoss(bossOf(run.sk));
      if (run.beat !== 'camp' && run.beat !== 'piece' && party().every(q => q.lives <= 0)) {
        if (!run.hauled) { run.hauled = 3; toast(tw('Gran hauls you home. Have some stew and try again')); }
        else if ((run.hauled -= dt) <= 0) { run.hauled = 0; run.finishing = null; goTo('camp', 'camp'); }
      } else run.hauled = 0;
    }
    if (run.beat === 'spoils' && !run.choosing && run.picked !== run.gen && run.beatT > 3) chooseRelic();
    stepExit(dt); stepTrash(dt);
    const hold = stories.active || saga.cine.active ? cue() : null;
    if (hold !== run.held) { run.held = hold; api.holdMusic?.(hold); }
    for (const list of [run.blasts, run.shotsSent, run.killed]) while (list.length && run.time - list[0].born > 2) list.shift();
    if (run.lives <= 0 && me.dead > 0) { const friend = all.find(q => q.alive); if (friend) { me.x = friend.x; me.z = friend.z; me.y = friend.y ?? 0; } }
    hud(); drawBar();
    if (!$('points').hidden !== (run.points > 0 && run.beat === 'camp' && !frozen())) showPoints();
  }

  function goalLine() {
    const b = run.beat, out = run.out?.def;
    if (b === 'camp') { const gate = standing().gate; if (run.lesson) return '';      // the lesson has its own big prompt
      return (gate ? `${BOSS_GATES[gate].name} is waiting` : portals.ride ? 'All aboard!' : run.tale ? saga.goal() : 'Walk up to a ride and climb aboard'); }
    if (run.deep && b === 'calm') return run.count > 0 ? `${ROAD_OF[run.sk] ? 'Up and on' : 'Boarding'} in ${Math.ceil(run.count)}` : rooms.hud() || (run.den && !run.den.asleep ? 'The den is awake!' : run.out?.open ? `Find your way to ${out?.name ?? 'the way out'}` : 'Find the ringed arena and win to open the way');
    const next = rooms.rooms().find(r => !r.done), close = next && me.z < next.z + next.R + 12;      // a shut gate is only news once you are near it
    if (b === 'calm') return run.count > 0 ? `Boarding in ${Math.ceil(run.count)}` : (rooms.busy() || close) && rooms.hud() || (run.den && !run.den.asleep ? 'The den is awake!' : `Follow the road to ${out?.name ?? 'the way out'}`);
    if (b === 'board') return out?.name ?? '';
    if (b === 'piece') return tw(H.hud());
    if (b === 'boss') return run.boss ? run.boss.words || 'Defeat the boss' : '';
    if (b === 'spoils') return 'Choose your prize';
    if (b === 'home') return !run.layout ? 'Gather the spoils' : run.count > 0 ? `Home in ${Math.ceil(run.count)}` : `Take your gift, then ${out?.ask ? 'ride home from' : 'head for'} ${out?.name ?? 'the way out'}`;
    if (b === 'temple') return run.stage >= 4 ? 'Claim your reward' : run.gaze ? 'DO NOT MOVE' : run.stage === 3 ? `Hold the altar · ${Math.min(10, Math.floor(run.prove))} of 10` : run.stage === 2 ? 'Praise him when called' : 'Worship: be still when watched';
    return '';
  }
  function hud() {
    const boss = bossOf(run.sk), fresh = !run.tale && !boss && run.host && run.finishing === run.sk && (run.beat === 'home') && !saga.save.q[MAP_IDS.indexOf(run.sk)], n = partyChairs() + (fresh ? 1 : 0);
    const place = run.beat === 'camp' ? (run.tale ? TALES[run.tale].campName ?? 'Camp' : 'Camp') : run.temple ? TEMPLE.name : boss ? tw(BOSSES[boss]?.name ?? 'The act boss') : (run.tale && saga.label(run.sk)) || PEOPLE[run.sk]?.name || '';
    const risk = run.boss || run.temple || run.layout && rooms.busy();
    const stats = (run.tale ? `${n} of ${saga.chapters.length} ${TALES[run.tale].count ?? 'chapters'}` : `${n} ${n === 1 ? 'chair' : 'chairs'}`) + (risk ? '   ' + '♥'.repeat(Math.max(0, run.lives)) : '');
    const text = [place, stats, tw(goalLine())].join('|');
    if (text !== run.hudText) { run.hudText = text; const [a, b, c] = text.split('|'); $('crawlFloor').textContent = a; $('crawlStats').textContent = b; $('crawlGoal').textContent = c; }
    $('xpFill').style.width = run.xp / (run.level * 40) * 100 + '%';
  }

  const v = new THREE.Vector3();
  function placeBars(camera, W, H_) {                // health bars over hurt monsters, one arrow to where to go
    for (const m of run.mobs) {
      if (m.dead) continue;
      v.set(m.x, m.y + m.target.height, m.z).project(camera);
      const show = !frozen() && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && (m.hp < m.max || m.elite) && camera.position.distanceTo(m.rig.root.position) < 22;
      m.bar.hidden = !show;
      if (show) { m.bar.style.left = (v.x + 1) / 2 * W + 'px'; m.bar.style.top = (1 - v.y) / 2 * H_ + 'px'; m.fill.style.width = m.hp / m.max * 100 + '%'; }
    }
    let goal = null;
    if (!run.ride && !portals.ride && !frozen()) {
      if (run.beat === 'calm' && run.deep) goal = rooms.busy() ? rooms.target() : run.out?.open ? run.out : rooms.rooms().find(r => !r.done && run.deep.gating.has(r.site)) ?? run.out;
      else if (run.beat === 'calm' && run.layout) goal = rooms.target() ?? (rooms.busy() ? null : run.out);
      else if (run.beat === 'home' && run.layout) goal = run.out;
      else if (run.beat === 'piece') goal = H.target();
    }
    const arrow = $('arrow');
    if (run.beat === 'camp') {                   // the camp is drawn by the saga, with its own camera
      goal = frozen() || portals.ride ? null : run.campMark;
      camera = saga.camp.camera; camera.updateMatrixWorld();
    }
    portals.place(run.beat === 'camp' && run.ready && saga.camp.visible && !frozen() && !portals.ride, camera, W, H_);
    placeSigns(camera, W, H_);
    if (!goal) { arrow.hidden = true; return; }
    const gy = (goal.y ?? api.heightAt(goal.x, goal.z)) + 1; v.set(goal.x, gy, goal.z).applyMatrix4(camera.matrixWorldInverse);
    const behind = v.z > 0; v.set(goal.x, gy, goal.z).project(camera);
    const off = behind || Math.abs(v.x) > .85 || Math.abs(v.y) > .8;
    arrow.hidden = !off;
    if (off) { const a = Math.atan2(behind ? -v.x : v.x, behind ? -Math.abs(v.y) - .2 : v.y); arrow.style.left = (50 + Math.sin(a) * 36) + '%'; arrow.style.top = (50 - Math.cos(a) * 30) + '%'; arrow.style.rotate = a + 'rad'; arrow.style.color = run.beat === 'piece' ? '#8affd0' : '#ffc83d'; }
  }

  // the ride off the floor, boss entrances and deaths get their own camera
  function cameraShot(camera) {
    const r = run.ride, o = run.out;
    if (r && o) {                             // held on the exit, easing a little after the rider
      const p = r.pose ?? { dx: 0, dy: 0, dz: 0 }, cx = clamp(p.dx * .35, -3, 3), cy = clamp(p.dy * .5, -.6, 4), cz = clamp(p.dz * .35, -3, 3), a = ease(Math.min(1, r.t / WALK_IN));
      camera.position.set(o.x + cx * .4, o.y + 4.6 + a * 1.4 + cy * .5, o.z + 9 + a * 1.2 + cz * .3);
      camera.lookAt(o.x + cx, o.y + 1.4 + cy, o.z + cz);
      return true;
    }
    const b = run.boss;
    if (b?.custom) return (b.intro > .5 || b.dead > 0) && !b.gone && b.custom.shot ? b.custom.shot(b, camera) : false;
    if (!b || !(b.intro > .5 || b.dead)) return false;
    const h = b.def.height, k = b.dead ? Math.min(1, b.dead / 2.4) : Math.min(1, (3.4 - b.intro) / 2.9);
    const a = (b.dead ? .9 - k * 1.2 : -1 + k * 1.3), d = h * 1.25 + 3.2 - ease(k) * 1.2;
    const y = b.rig.world ? 2 : h * .55;
    camera.position.set(b.x + Math.sin(a) * d, y + .6 + ease(k) * 2.2, b.z + Math.cos(a) * d);
    camera.lookAt(b.x, y, b.z);
    return true;
  }
  const lock = () => run.boss && !run.boss.dead && run.boss.intro <= .5 ? run.boss : null;
  // the last boss is framed by his own rig: distance, pitch and height, facing north
  const bossCam = () => { const b = lock(); return b?.custom ? b.custom.camera(b) : null; };
  // what the soundtrack should be on just now (music.js turns this into a track)
  const cue = () => {
    if (run.beat === 'camp' || run.beat === 'spoils' || run.bossDone) return 'camp';
    const boss = bossOf(run.sk);
    if (boss) return cueOf(boss);
    return 'floor:' + (run.temple ? 'temple' : run.sk);
  };
  // testers: crawl().goto('volcano'), goto('volcano', 'piece'), goto('boss:tn_gloop'), goto('camp'), goto('temple')
  function goto(id, beat = 'arrive') {
    if (!run.on) return 'start first: __lootGoblins.enterCrawl()';
    if (!run.host) return 'only the host can jump';
    stories.finish(true);
    for (let guard = 60; saga.cine.active && guard--;) saga.cine.skip();
    run.opening = false; run.noLesson = true; run.lesson = ''; run.finishing = null; api.closeOffer(); api.hush?.();
    if (id === 'camp') goTo('camp', 'camp');
    else if (id === 'temple') { run.from = run.lastPlace ?? 'birthday'; goTo('temple', 'temple'); }
    else if (id?.startsWith('boss:') && BOSSES[bossOf(id)]) goTo('boss', id);
    else if (shipped(id)) goTo(beat, id);
    else return 'unknown place: ' + id;
    return { beat: run.beat, key: run.sk };
  }

  // the wide places look out to the horizon; screens on their side look a little further up
  const wide = aspect => clamp(((aspect ?? 1) - 1.15) / .18, 0, 1);
  const stageCam = () => run.on && run.beat === 'piece' && H.active ? H.camera() : null;
  const goblinScene = () => run.on && run.beat === 'camp' && saga.camp.visible && !saga.cine.active && !saga.map.visible ? saga.camp.scene : null;
  function render(renderer) {                 // the camp, its films and the tablecloth are drawn by the saga
    if (run.on && run.tale) return saga.render(renderer);         // its camp, and films on sets of its own
    if (!run.on || !(saga.cine.active || saga.map.visible || run.beat === 'camp' && saga.camp.visible)) return false;
    saga.render(renderer);
    return true;
  }
  return { abilities: abil, kits: KITS, typeKeys: TYPE_KEYS, mobById, foes, chestLoot, decoy, share, tilt: aspect => run.temple ? -.6 : run.open ? -.36 - .12 * wide(aspect) : 0, lift: aspect => run.temple && !run.boss ? 4.4 : run.open ? .7 + .25 * wide(aspect) : 0, pull: () => run.temple ? 1.6 : 1, forceTemple: () => run.forceTemple = true, interact, nearLabel, spend, stat, isOpen: () => run.open || run.temple, elsewhere, hostPeer: () => run.hostPeer, cameraShot, bossCam, ridePose, cue, lock, pack, run, start, stop, isHost: () => run.host, update, targets, hit: hitMob, onDeath, placeBars, tier, has, spawnMob, startBoss, goto, warn, frozen, sealed: () => run.on && !!run.deep?.signs.some(q => !q.open), barred, render, goblinScene, stageCam, sceneCamera: camera => run.on && stories.camera(camera), sceneActive: () => stories.active, sway: () => run.layout && !frozen() ? rooms.sway() : 0, camp: () => run.on && run.beat === 'camp', get saga() { return saga; }, story: () => run.tale ?? null,
    // the start card's list of adventures; done(null) is the chairs story
    choose: (done, back) => chooseTale({ chairs: progress(chairsSaga.save).chairs, onPick: done, onBack: back }), stories, host: H, rooms, types: TYPES, themed: THEMED, BOSSES: [...Object.keys(BOSSES), 'titan:tallyho'] };
}
