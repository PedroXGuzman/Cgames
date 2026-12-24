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
