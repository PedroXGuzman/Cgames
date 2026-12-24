// Which floors stand on a 3D map, and where the story's monster rooms go on one.
//
// Switching a floor over is one thing: list its id under the file that holds its map. A floor that is not listed
// (or whose file did not load) keeps its flat world.js floor, so a half-delivered set of maps breaks nothing.
// Every hosted build must carry each file named here.
import { planOrder } from './layers.js';

export const FLOORS_3D = {
  'maps_1.js': ['birthday', 'blades', 'anvil', 'sky_stalk', 'river_sea', 'game_dice'],
  'maps_2.js': ['kitchen', 'titanwalk', 'origami', 'sky_pastures', 'shadow_roofs', 'game_orrery'],
  'maps_3.js': ['sleeper', 'charge', 'mirror', 'sky_works', 'shadow_locks', 'game_table'],
  'maps_4.js': ['choco', 'leviathan', 'hoard', 'wedding', 'sky_castle', 'shadow_gala'],
  'maps_5.js': ['toybox', 'cathedral', 'hourglass', 'pinball', 'sky_spire', 'shadow_archive'],
  'maps_6.js': ['shrine', 'clock', 'eyes', 'mammoth', 'river_falls', 'shadow_citadel'],
  'maps_7.js': ['rave', 'chess', 'boneyard', 'stairs', 'river_gorge', 'shadow_mint'],
  'maps_8.js': ['hive', 'library', 'jelly', 'seed', 'river_market', 'game_ladders'],
  // maps_9.js and maps_10.js: only their road maps yet (carnival, lighthouse, railway, volcano, moon and kites are
  // still being rebuilt)
  'maps_9.js': ['river_wheels', 'game_marbles'],
  'maps_10.js': ['sky_farm', 'river_caves', 'game_cards']
};

const MAPS = {}, FILES = {};
await Promise.all(Object.keys(FLOORS_3D).map(async file => {
  try { FILES[file] = (await import('./' + file)).MAPS ?? {}; } catch (e) { console.warn('3D maps missing', file, e); }
}));
// a listed map is taken from its own file, or from whichever other file has it now (maps move between rebuilds)
for (const [file, ids] of Object.entries(FLOORS_3D)) for (const id of ids) {
  const map = FILES[file]?.[id] ?? Object.values(FILES).find(f => f[id])?.[id];
  if (map) MAPS[id] = map;
}

/* ---------- pieces added to the maps, so nothing gets round a shut gate ---------- */
// The spots are measured on the maps as they stand: a map that is rebuilt needs its lines here checked again.
// Walls carried on from a gate's posts, where a walkway or a roll could pass the end of its doors. Each entry is
// how far past the post they run: [towards the gate's local +x, towards -x].
const WINGS = {
  anvil: { g3: [3, 0] },
  birthday: { g3: [3, 0] },
  blades: { g3: [3, 3.3], g4: [3, 3], g5: [3, 3], g6: [3, 3] },
  boneyard: { g1: [3, 3], g2: [3, 3], g3: [3, 3] },
  chess: { g1: [3, 3], g3: [3, 3] },
  choco: { g3: [3, 3], g4: [3, 3] },
  hoard: { g4: [3, 0] },
  hourglass: { g2: [3, 3] },
  sky_spire: { g1: [7.2, 4], g2: [3, 3] },     // rolls swung round the posts in mid-air, and a big lunge jumped up to the roof beside g1
  titanwalk: { g1: [3, 3], g2: [3, 0] },
  river_sea: { g1: [3, 3], g2: [3, 3] },
  sky_stalk: { g1: [3, 3] },
  game_dice: { g3: [3, 0] },
  sky_pastures: { g2: [3, 3] },
  rave: { g2: [0, 3] },
  jelly: { g2: [0, 4] }
};
// a second shut gate on another way round: it asks for the same rooms as the gate it backs up, so they open together
const GATES = {
  // the foot of the chute, and the cellar's bucket piston below its catwalk: both lead round the three river gates
  // once their switches are thrown
  choco: [{ id: 'g5', x: 28.9, y: 6, z: 5.4, w: 4.6, yaw: 0, needs: ['a', 'b'] },
    { id: 'g6', x: -36.35, y: -5, z: -11, w: 3, yaw: Math.PI / 2, needs: ['a', 'b'] }]
};
// walls elsewhere on a floor: [from x, z, to x, z, floor height, look]
const WALLS = {
  eyes: [[-6.3, -29.3, -6.3, -37.6, 18, { skin: 'branch' }]],
  hoard: [[-8.8, -28.1, -12.6, -29, 17.6, { skin: 'planks' }]],   // the plank wall beside g4, carried on west
  chess: [[-3.9, -29.4, -7.2, -29.4, 14]],
  choco: [[-17.15, -2.4, -17.15, -10.2, 0, { foot: -6 }],    // the rail that stops a roll over the river on to g1's far side, footed in its bed
    [-41, -9.1, -36.3, -9.1, -5],                          // the other open side of the piston's cage
    // the wrapping terrace's river edge, either side of the chute's gate: a roll cleared the river from here. The rail
    // stands right on the lip, so there is no ledge behind it to get stranded on
    [26.3, 5.4, 25.7, 4.9, 6], [25.7, 4.9, 17.3, 4.9, 6], [31.5, 5.4, 32.1, 4.9, 6], [32.1, 4.9, 34.3, 4.9, 6]]
};
// scenery the art draws over open floor, where a goblin walked inside it and was lost to the camera:
// [x, z, w, d, floor height, height]
const SOLIDS = {
  blades: [[-31, 30.5, 7.2, 10, 0, 1.6]],                                        // the buried helm
  hoard: [[-6.6, -25.6, 3.2, 2.8, 18, 2], [-4.7, -25.3, 2.2, 2, 18, 1.4]]        // the sleeping dragon's head and snout
};
// a wall stands 3 above its floor (no jump clears that) and reaches down past a ledge's lip
const wall = (x0, z0, x1, z1, y, { foot = y - 2, top = y + 3, ...look } = {}) => ({ k: 'wall', a: [x0, foot, z0], b: [x1, foot, z1], h: top - foot, t: .7, ...look });
for (const [id, map] of Object.entries(MAPS)) {
  const add = [], gates = [...(map.gates ?? []), ...(GATES[id] ?? [])];
  for (const [gid, [plus, minus]] of Object.entries(WINGS[id] ?? {})) {
    const g = gates.find(q => q.id === gid);
    if (!g) continue;
    const c = Math.cos(g.yaw ?? 0), s = -Math.sin(g.yaw ?? 0), post = g.w / 2 + .6;
    for (const [e, len] of [[1, plus], [-1, minus]]) if (len) {
      const run = (share, look) => wall(g.x + c * e * post, g.z + s * e * post, g.x + c * e * (post + len * share), g.z + s * e * (post + len * share), g.y, look);
      // two steps of stone under it, so that a wall out over a drop is carried by the gate and does not hang in the air
      add.push(run(1), run(.62, { foot: g.y - 3.4, top: g.y - 2 }), run(.3, { foot: g.y - 4.8, top: g.y - 3.4 }));
    }
  }
  for (const w of WALLS[id] ?? []) add.push(wall(...w));
  for (const [x, z, w, d, y, h] of SOLIDS[id] ?? []) add.push({ k: 'block', x, z, w, d, y0: y, y1: y + h, hide: true });
  if (add.length || GATES[id]) MAPS[id] = { ...map, pieces: [...map.pieces, ...add], gates };
}
export const map3d = id => MAPS[id] ?? null;
export const listed3d = () => Object.keys(MAPS);

/* ---------- the monster rooms ---------- */
// The map's gates, grouped by what they ask for, in the order the walk meets them.
function stages(map) {
  const order = planOrder(map), rank = id => { const k = order.indexOf(id); return k < 0 ? order.length : k; };
  const out = new Map();
  for (const g of map.gates ?? []) {
    const ids = g.needs ?? []; if (!ids.length) continue;
    const key = [...ids].sort().join();
    if (!out.has(key)) out.set(key, { ids, rank: g.any ? Math.min(...ids.map(rank)) : Math.max(...ids.map(rank)) });
  }
  return [...out.values()].sort((a, b) => a.rank - b.rank);
}

// specs: the floor's room plan (fightrooms.js PLAN): area 0 = an early room, area 1 = the later, livelier one.
// Each room takes one of the map's own areas, one that a gate is waiting for. Areas without a room ask nothing.
export function plan3d(map, specs) {
  const st = stages(map), taken = new Set(), rooms = [];
  const gated = new Set(st.flatMap(s => s.ids));
  const take = (spec, stage, prefer) => {
    let id = prefer.find(q => stage?.ids.includes(q) && !taken.has(q) && map.sites[q]);
    // a second room on a map with one barrier is an open-air fight at another area
    id ??= ['a', 'b', 'c'].find(q => !taken.has(q) && !gated.has(q) && map.sites[q]) ?? ['a', 'b', 'c'].find(q => !taken.has(q) && map.sites[q]);
    if (!id) return;
    taken.add(id);
    const s = map.sites[id];
    rooms.push({ spec, site: id, x: s.x, y: s.y, z: s.z, w: s.w, d: s.d, R: Math.max(5.8, Math.min(8.6, Math.min(s.w, s.d) / 2 + .4)) });
  };
  const late = ['c', 'b', 'a'], early = ['a', 'b', 'c'];
  // a road map's plan names the area of each room itself
  if (specs.every(q => q.site)) for (const spec of specs) take(spec, { ids: [spec.site] }, [spec.site]);
  else if (specs.length === 1) take(specs[0], specs[0].area === 0 ? st[0] : st[st.length - 1], specs[0].area === 0 ? early : late);
  else if (specs.length) {
    // the later room claims its barrier first, so a map with one barrier keeps it for the livelier fight
    const [first, ...rest] = [...specs].sort((a, b) => a.area - b.area);
    for (const spec of rest) take(spec, st[st.length - 1], late);
    take(first, st.length > 1 ? st[0] : null, early);
  }
  return rooms.sort((a, b) => a.spec.area - b.spec.area);
}

// is this barrier down, given which areas hold a room and which of those are won
export function gateOpen(gate, rooms, cleared) {
  const asks = (gate.needs ?? []).filter(id => rooms.some(r => r.site === id));
  if (!asks.length) return true;
  return gate.any ? asks.some(id => cleared.has(id)) : asks.every(id => cleared.has(id));
}
// the areas a shut barrier is still waiting for
export const waiting = (gate, rooms, cleared) => (gate.needs ?? []).filter(id => !cleared.has(id) && rooms.some(r => r.site === id));

/* ---------- places to stand ---------- */
// L is the loaded layers.js. A spot between rMin and rMax from (x, y, z) on the same level, with level footing all the
// way there, trying the direction `toward` (radians) first. Returns [x, y, z], or the point itself if nothing fits.
export function spotNear(L, x, y, z, rMin, rMax, toward = 0) {
  for (let r = rMax; r >= rMin - .01; r -= 1) for (let k = 0; k < 16; k++) {
    const a = toward + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI / 8;
    let h = y, ok = true;
    for (let d = .7; d < r + .35 && ok; d += .7) {
      const u = Math.min(d, r), g = L.footing(x + Math.sin(a) * u, z + Math.cos(a) * u, h);
      if (g === null) ok = false; else h = g;
    }
    if (ok && Math.abs(h - y) < 1.2) return [x + Math.sin(a) * r, h, z + Math.cos(a) * r];
  }
  return [x, y, z];
}
