// Story maps, packet 3: the Sleeping Giant, the Weather Works, the Lantern Locks, the Parlour Table,
// the Frozen Charge and the Mirror Lake. Each is its own ground plan, built from layers.js pieces.
// Art is scenery only: helpers below keep it out of the space a goblin walks through; ground() lays broad land.
import { surfacesAt } from './layers.js';

const PI = Math.PI, TAU = PI * 2;
const { sin, cos, max, min, abs, round, hypot } = Math;
const noise = (a, b = 0, c = 0) => { const v = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

/* ================================ pieces ================================ */
const D = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const disc = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const ramp = (a, b, w, o) => ({ k: 'ramp', a, b, w, ...o });
const path = (pts, w, o) => ({ k: 'path', pts, w, ...o });
const stairs = (pts, w, o) => ({ k: 'stairs', pts, w, ...o });
const bridge = (a, b, o) => ({ k: 'bridge', a, b, w: 3, ...o });
const helix = (x, z, r, w, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o });
const ladder = (x, z, y0, y1, yaw, o) => ({ k: 'ladder', x, z, y0, y1, yaw, ...o });
const zip = (a, b, o) => ({ k: 'zip', a, b, ...o });
const door = (a, ayaw, b, byaw, o) => ({ k: 'door', a, ayaw, b, byaw, ...o });
const lift = (x, y, z, w, d, to, o) => ({ k: 'lift', x, y, z, w, d, to, ...o });
const room = (x, y, z, w, d, o) => ({ k: 'room', x, y, z, w, d, ...o });
const wall = (a, b, o) => ({ k: 'wall', a, b, ...o });
const block = (x, z, y0, y1, w, d, o) => ({ k: 'block', x, z, y0, y1, w, d, ...o });
const column = (x, z, r, y0, y1, o) => ({ k: 'column', x, z, r, y0, y1, ...o });
// a floor with its corners cut off: two crossed decks (c = how much each corner loses)
const oct = (x, y, z, w, d, c, o) => [D(x, y, z, w, d - 2 * c, o), D(x, y, z, w - 2 * c, d, o)];
// unseen solid under a prop, so goblins walk round what they can see
const cover = (x, y, z, w, d, h = 1.6) => block(x, z, y, y + h, w, d, { hide: true });

// a floor plate that opens a hidden room for good: two goblins stand on it together (a lone goblin counts as two)
const pair = (flag, x, y, z) => ({ flag, k: 'plate', at: [x, y, z], mode: 'once', need: 2 });

/* ================================= land ================================= */
// covers the cells that pass `test` with as few rectangles as runs allow
function tiles(x0, z0, x1, z1, cell, test) {
  let last = new Map();
  const slabs = [];
  for (let z = z0; z < z1 - .01; z += cell) {
    const row = new Map();
    for (let x = x0, from = null; x <= x1 + .01; x += cell) {
      const free = x < x1 - .01 && test(x + cell / 2, z + cell / 2);
      if (free && from === null) from = x;
      if (!free && from !== null) {
        const key = from.toFixed(2) + ':' + x.toFixed(2), above = last.get(key);
        if (above) { above.z1 = z + cell; row.set(key, above); } else { const q = { x0: from, x1: x, z0: z, z1: z + cell }; slabs.push(q); row.set(key, q); }
        from = null;
      }
    }
    last = row;
  }
  return slabs;
}
// Broad ground to roam, laid wherever `inside` says and nothing else needs the space: it keeps out from
// under stairs and ramps (.45 to 3.5 above) and from over lower rooms, so those stay open and in sight.
function ground(map, { y, skin, inside, cell = 2 }) {
  const rest = { ...map, pieces: map.pieces.slice() };
  const open = (cx, cz) => {
    if (!inside(cx, cz)) return false;
    let covered = 0;
    for (const u of [-.65, 0, .65]) for (const v of [-.65, 0, .65]) {
      const at = surfacesAt(rest, cx + u * cell, cz + v * cell);
      if (at.some(f => (f.y > y + .46 && f.y < y + 3.5) || (f.y < y - .46 && f.y > y - 12.5))) return false;
      if (at.some(f => abs(f.y - y) < .03)) covered++;
    }
    return covered < 9;                                       // a deck at this very height already does the job
  };
  const slabs = tiles(-44, -44, 44, 44, cell, open);
  for (const q of slabs) map.pieces.push(D((q.x0 + q.x1) / 2, y, (q.z0 + q.z1) / 2, q.x1 - q.x0, q.z1 - q.z0, { skin, hold: 'none', thick: .5, land: true }));
  return map;
}
// the same map without its land, for scenery that stands on the void below and rises past the ground
const bared = new WeakMap();
const bare = map => { let m = bared.get(map); if (!m) bared.set(map, m = { ...map, pieces: map.pieces.filter(p => !p.land) }); return m; };

/* ============================ sites and marks ============================ */
const site = (x, y, z, w, d) => ({ x, y, z, w, d });
// marks (story ids), terraces (old campaign steps) and the gate spots, all derived from the sites
function finish(map, gateIn, gateOut) {
  const S = map.sites, marks = {};
  for (const k of ['a', 'b', 'c', 'top', 'lm', 'hide', 'npc', 's0', 's1']) marks['q_' + k] = [S[k].x, S[k].y, S[k].z];
  marks.gate_in = gateIn.at; marks.gate_out = gateOut.at;
  map.marks = marks;
  map.gateYaw = { in: gateIn.yaw, out: gateOut.yaw };
  map.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), ...S[k] }));
  map.hazard = null;
  map.arrive = { style: 'walk', name: map.arriveName ?? 'The gate' };
  map.leave = { style: 'walk', name: 'The way home', hint: 'Step through the home gate' };
  delete map.arriveName;
  return map;
}

/* ============================= art helpers ============================== */
// floor heights at rest, remembered per map: art asks about the same spots many times over
const seen = new WeakMap();
function floorsAt(map, x, z) {
  let memo = seen.get(map);
  if (!memo) seen.set(map, memo = new Map());
  const i = round(x * 5), j = round(z * 5), key = i * 1000 + j;
  let list = memo.get(key);
  if (!list) memo.set(key, list = surfacesAt(map, i / 5, j / 5));
  return list;
}
// lowest floor at or above `base` under a square footprint (Infinity when the air is free)
function floorOver(map, x, z, hw, base) {
  let low = Infinity;
  const n = max(1, Math.ceil(hw * 2 / 1.1));
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    for (const s of floorsAt(map, x - hw + i * hw * 2 / n, z - hw + j * hw * 2 / n)) if (s.y >= base && s.y < low) low = s.y;
  }
  return low;
}
// a support from `foot` up to the underside of a floor, left out where something walks underneath
function support(a, map, x, z, w, top, color, kind = 'stone', trim) {
  const foot = map.floorY - 2, under = floorOver(map, x, z, w / 2 + .5, foot + .5);
  if (under < top - 1.2) return false;
  const h = top - .62 - foot;
  if (h < .6) return false;
  a.box(x, foot + h / 2, z, w, h, w, color, kind);
  if (trim) { a.box(x, top - .95, z, w * 1.5, .5, w * 1.5, trim, kind); a.box(x, foot + 2.3, z, w * 1.35, .5, w * 1.35, trim, kind); }
  return true;
}
// a lump of scenery that stops below anything walkable above its base
function mass(a, map, x, z, w, base, top, color, kind = 'plain', gap = .9) {
  const low = floorOver(map, x, z, w / 2 + .35, base - 3.4);
  if (low < base + 1.4) return 0;
  const t = min(top, low - gap);
  if (t - base < .3) return 0;
  a.box(x, (base + t) / 2, z, w, t - base, w, color, kind);
  return t;
}
// is the goblin's air free of floors here? (used before standing a prop beside a way)
const clearAt = (map, x, y, z, r) => { for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) for (const s of floorsAt(map, x + dx, z + dz)) if (s.y > y - 3 && s.y < y + 3) return false; return true; };
// a local frame: boxes placed relative to (x, y, z), turned by yaw
function frame(a, x, y, z, yaw = 0, far = false) {
  const c = cos(yaw), s = sin(yaw), put = far ? a.far : a.box;
  return {
    box(lx, ly, lz, w, h, d, color, kind, rx = 0, ry = 0, rz = 0) { put(x + lx * c + lz * s, y + ly, z - lx * s + lz * c, w, h, d, color, kind, rx, ry + yaw, rz); },
    glow(lx, ly, lz, w, h, d, color, rx = 0, ry = 0, rz = 0) { a.glow(x + lx * c + lz * s, y + ly, z - lx * s + lz * c, w, h, d, color, rx, ry + yaw, rz); }
  };
}
// a straight run of boxes from p to q (rope, pipe, chain, beam)
function beam(put, p, q, t, color, kind = 'plain') {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = hypot(dx, dy, dz);
  if (l < .01) return;
  put((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, t, t, l, color, kind, -Math.asin(dy / l), Math.atan2(dx, dz), 0);
}
// a stack of slices [height, radius, colour, kind] turned on a lathe
function turned(a, x, z, base, slices, far = false) {
  let y = base;
  const put = far ? a.far : a.box;
  for (const [h, r, c, k = 'plain'] of slices) {
    const side = 2 * r * Math.tan(PI / 8);
    for (let i = 0; i < 4; i++) put(x, y + h / 2 - i * .004, z, side, h, r * 2, c, k, 0, i * PI / 4, 0);
    y += h;
  }
  return y;
}
const ring = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); };
// flat paint on a floor: never higher than a few hundredths, so nothing trips or hides
const paint = (a, x, y, z, w, d, color, ry = 0, lift = 0, kind = 'plain') => a.box(x, y + .008 + lift, z, w, .012, d, color, kind, 0, ry, 0);
const paintRing = (a, x, y, z, r, color, n = 28, w = .18, lift = 0) => ring(n, (t, i) => paint(a, x + sin(t) * r, y, z + cos(t) * r, TAU * r / n * .9, w, color, t, lift + (i % 2) * .002));

/* ============================ 3. the sleeper ============================ */
// [from x, z, to x, z, radius, height at start, height at end, what covers it]
const BODY = [
  [10, 25, 0, 6, 5.6, 4, 9, 'q'], [2, 6, 19, 3, 4.8, 9, 8, 'q'], [19, 3, 32, -7, 4, 8, 6, 'q'],
  [0, 5, -7, -13, 9.5, 9, 15, 'q'], [-17, -19, 7, -22, 6, 12, 12, 'q'], [5, -23, 15, -33, 5, 13, 16, 'n'],
  [-17, -18, -26, -3, 4.6, 12, 10, 's'], [-26, -3, -23, 10, 3.8, 10, 9, 's'], [-23, 10, -22, 17, 5.6, 9, 9, 'n'],
  [7, -20, 22, -13, 4.2, 12, 9, 's'], [22, -13, 33, -5, 3.6, 9, 7, 's']
];
const CELL = 2.5;
function bodyAt(x, z) {
  let h = 0, wear = null, part = 0;
  BODY.forEach(([x0, z0, x1, z1, r, h0, h1, w], n) => {
    const dx = x1 - x0, dz = z1 - z0, u = max(0, min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz))), q = hypot(x - x0 - dx * u, z - z0 - dz * u) / r;
    if (q >= 1) return;
    const v = (h0 + (h1 - h0) * u) * (.45 + .55 * Math.sqrt(1 - q * q));
    if (v > h) { h = v; wear = w; part = n; }
  });
  return [h, wear, part];
}
// the columns of him that are really there: the ways under the bed and the air over every floor stay open
function bodyCells(m) {
  const out = [], G = CELL;
  for (let i = -15; i <= 15; i++) for (let j = -14; j <= 11; j++) {
    const gx = i * G, gz = j * G, [h, wear, part] = bodyAt(gx, gz);
    if (!wear || floorOver(m, gx, gz, 1.2, -6) < 3.2) continue;
    const t = min(h, floorOver(m, gx, gz, 1.3, -1) - 1);
    if (t >= .4) out.push([gx, gz, t, wear, part, i, j]);
  }
  return out;
}
function sleeperArt(a) {
  const m = bare(sleeper), skin = '#eaa98a', skinD = '#d08e74', linen = '#ece8f8', wood = '#8a5636', woodD = '#6a3e28';
  // the sleeper himself: rounded limbs under one bright quilt, on pale sheets, so he reads as a person
  const WEAR = { q: ['#d8485a', '#f08a4a', '#f0b848'], s: ['#f4ead0', '#5a78c8', '#f4ead0'], n: ['#eaa98a', '#dc987c', '#eaa98a'] };
  for (const [gx, gz, t, wear, part, i, j] of bodyCells(m)) {
    const c = wear === 's' ? WEAR.s[(i + j + 80) % 2] : WEAR[wear][(((i >> 1) + (j >> 1) * 2 + part) % 3 + 3) % 3];
    if (floorOver(m, gx, gz, 1.2, -1) > 8 && t > 4) { a.box(gx, t / 2 - .3, gz, CELL, t - .5, CELL, wear === 'n' ? '#b8745c' : wear === 's' ? '#8a90c0' : '#8a3450', 'cloth'); a.box(gx, t - .24, gz, CELL - .04, .46, CELL - .04, c, wear === 'n' ? 'plain' : 'cloth'); }
    else a.box(gx, t / 2 - .02, gz, CELL - .02, t, CELL - .02, c, wear === 'n' ? 'plain' : 'cloth');
    if (wear === 'q' && (i + j) % 8 === 0) { a.box(gx, t + .01, gz, 1.4, .04, .12, '#fff0d8', 'plain', 0, PI / 4); a.box(gx, t + .014, gz, .12, .04, 1.4, '#fff0d8', 'plain', 0, PI / 4); }
  }
  // the quilt's turned-down hem across his chest
  for (let x = -17; x <= 5; x += 1.3) { const t = min(bodyAt(x, -18)[0] + .25, floorOver(m, x, -18, .9, -1) - .5); if (t > 2) a.box(x, t, -18, 1.3, .5, 1.6, '#fff6f0', 'snow'); }
  // the bed frame round the mattress, with a dark hollow underneath
  for (let gx = -40; gx <= 40; gx += 5) for (let gz = -36; gz <= 26; gz += 5) {
    if ((gx > -34 && gx < 35 && gz > -8 && gz < 26) || floorOver(m, gx, gz, 2.6, -8) < 3.2) continue;
    a.box(gx, -.55, gz, 5, .9, 5, (round(gx / 5) + round(gz / 5)) % 2 ? linen : '#dcd4ee', 'cloth');
  }
  for (let gx = -40; gx <= 40; gx += 4) { if (floorOver(m, gx, 27.5, 2, -8) > 3.2) a.box(gx, -1.4, 28.6, 4, 2.4, 1.2, gx % 8 ? wood : woodD, 'wood'); a.box(gx, -1.4, -38.6, 4, 2.4, 1.2, wood, 'wood'); }
  for (const x of [-42, 42]) for (let gz = -38; gz <= 28; gz += 4) a.box(x, -1.4, gz, 1.2, 2.4, 4, gz % 8 ? wood : woodD, 'wood');
  for (const [x, z, h] of [[-42, -38, 30], [42, -38, 30], [-42, 30, 17], [42, 30, 17]]) {
    a.box(x, (h - 12) / 2, z, 3.4, h + 12, 3.4, wood, 'wood');
    a.box(x, h + .5, z, 4.4, 1, 4.4, woodD, 'wood'); turned(a, x, z, h + 1, [[1.2, 1.4, '#e8c060'], [2, 2.3, '#e8c060'], [1.2, 1.4, '#c89a40']]);
  }
  // under the bed: dust bunnies, lost things and springs
  for (let i = 0; i < 46; i++) {
    const x = -34 + noise(i, 1) * 66, z = -30 + noise(i, 2) * 56, r = .7 + noise(i, 3) * 1.6;
    if (floorOver(m, x, z, r + .6, -9) < 0) continue;
    a.box(x, -8.4 + r * .5, z, r * 1.6, r, r * 1.6, i % 3 ? '#8a80a8' : '#a89cc0', 'fur', 0, i, 0);
  }
  for (const [x, z] of [[-26, -6], [-8, 14], [12, -14], [4, 8], [-12, -20], [20, 12]]) {
    if (floorOver(m, x, z, 2, -9) < 3) continue;
    for (let y = -8.8, i = 0; y < -1.2; y += .7, i++) a.box(x + sin(i * 1.6) * .55, y, z + cos(i * 1.6) * .55, 1.1, .28, 1.1, '#9aa0b8', 'metal', 0, i * .8, .14);
  }
  // the sleeping face, beyond the nose: the thing that stops you
  const F = -43, fx = 16;
  const slab = (x, y, z, w, h, d, c, k = 'plain', rz = 0) => a.far(x, y, z, w, h, d, c, k, 0, 0, rz);
  slab(fx, 18, F - 1, 30, 30, 4, skin); slab(fx, 34.5, F - 1.4, 26, 5, 3.6, skin); slab(fx, 4, F - 1.4, 24, 4, 3.6, skin);
  for (const e of [-1, 1]) {
    slab(fx + e * 15.8, 17, F - 2, 3.4, 22, 3.4, skin); slab(fx + e * 18, 17, F - 2.4, 2.4, 9, 3, skinD);     // ears
    slab(fx + e * 8.4, 28.6, F + 1.5, 8.4, 4.4, 1.2, '#f4bc9c'); slab(fx + e * 8.4, 30.9, F + 1.7, 7, 1, 1, skin);          // the closed lids, round and soft
    for (let i = -3; i <= 3; i++) { const y = 26.3 + i * i * .17; slab(fx + e * 8.4 + i * 1.22, y, F + 2.3, 1.35, .62, .4, '#5a2e3a', 'plain', i * .26); slab(fx + e * 8.4 + i * 1.34, y - .75, F + 2.3, .26, .9, .3, '#5a2e3a', 'plain', i * .2); }
    slab(fx + e * 8.6, 32.4, F + 1.4, 9.4, 1.4, 1.2, '#c8c0e0', 'fur', -e * .1);                                 // brows
    slab(fx + e * 10.5, 18.5, F + 1.25, 5.4, 4.2, .6, '#f0909a');                                               // rosy cheeks
  }
  // the nose runs out from the face and its bridge is the ledge you stand on
  for (const [z, w, top, bot] of [[-40.5, 4.6, 22.6, 16], [-37.6, 4, 22.2, 17], [-33, 3.4, 21.6, 17.6], [-28.6, 6.4, 23.1, 17], [-25.6, 4.4, 21.8, 18]]) {
    const low = z > -30 ? 23.2 : top;
    a.box(20, (min(top, low) + bot) / 2, z, w, min(top, low) - bot, 3.2, skin);
  }
  for (const e of [-1, 1]) { a.box(20 + e * 3.2, 19, -28, 2.2, 3.6, 4, skinD); a.box(20 + e * 1.6, 16.95, -27.4, 1.3, .2, 1.7, '#5a2e3a'); }
  for (let i = -9; i <= 9; i++) { slab(fx + i * 1.55, 14.6 - abs(i) * .28 + (i % 2) * .2, F + 1.7, 1.7, 2.4, 1.2, i % 2 ? '#e8e4f4' : '#d4cce8', 'fur', i * .05); }   // moustache
  for (let i = -8; i <= 8; i++) for (let j = 0; j < 4; j++) { const w = 8 - j * 1.6; if (abs(i) <= w) slab(fx + i * 1.7, 4.4 - j * 2 + noise(i, j) * .8, F + .9 - j * .2, 1.9, 2.3, 2, (i + j) % 2 ? '#e8e4f4' : '#d0c8e4', 'fur', noise(j, i) * .4 - .2); }
  const mouth = a.group(fx, 10.6, F + 1.6, (b, l) => { b.box(0, 0, 0, 7.4, 2.6, .6, '#8a3048'); b.box(0, 1.6, .1, 8.2, .8, .8, '#d87080'); b.box(0, -1.6, .1, 8.2, .9, .8, '#d87080'); l.box(0, -.7, .34, 3.4, .5, .1, '#ff8aa0'); });
  // the nightcap, flopping east, with a bell of fluff
  for (let i = 0; i < 9; i++) { const t = i / 8, w = 30 - i * 2.8; slab(fx + t * t * 17, 38 + i * 2.3 - t * t * 7, F - 2, w, 2.7, 5 - t * 2, i % 2 ? '#c8405a' : '#e8657a', 'cloth', -t * t * .55); }
  slab(fx, 36.6, F - .8, 31, 2.2, 6, '#fff6f0', 'snow');
  for (const ry of [0, .785]) a.far(fx + 20, 49, F - 2, 5.4, 5.4, 5.4, '#ffffff', 'fur', 0, ry, 0);
  // the pillow: white mountains under the head and behind the pillow walk
  for (const [x, y, z, w, h, dd] of [[-28, 3, -35, 24, 12, 8], [-36, 2, -22, 8, 11, 20], [-2, 1, -42, 30, 9, 8], [34, 2, -41, 18, 11, 8], [-30, 6, -38, 20, 14, 5]]) a.far(x, y, z, w, h, dd, linen, 'cloth');
  for (const [x, z, w] of [[-34, -26, 7], [-40, -30, 9], [-25, -36, 10]]) for (const ry of [0, .7]) a.far(x, 6, z - 2, w, 5, w * .7, '#f8f4ff', 'cloth', 0, ry, 0);
  // the quilt sewn onto the ways: a big square with cross-stitch on every place you linger
  for (const [x, y, z, w, d, c, e] of [[-32, 12, -24, 8, 8, '#c8c0e8', '#eae4ff'], [34, 8, -4, 6, 6, '#5a7ab8', '#8aa8e0']]) {
    paint(a, x, y, z, w, d, c, 0, 0, 'cloth'); paint(a, x, y, z, w * .55, d * .55, e, 0, .004, 'cloth');
    for (let i = -w / 2; i <= w / 2; i += 2) for (const q of [-1, 1]) paint(a, x + i, y, z + q * (d / 2 + .3), .5, .09, '#fff0d8', q * .5, .006);
    for (let i = -d / 2; i <= d / 2; i += 2) for (const q of [-1, 1]) paint(a, x + q * (w / 2 + .3), y, z + i, .09, .5, '#fff0d8', q * .5, .006);
  }
  { const P = ['#d8485a', '#f0b848', '#5a78c8', '#78b898', '#f4ead0', '#a888d8'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = 6.4 + i * 3.73, z = 14.9 + j * 3.4; paint(a, x, 4, z, 3.55, 3.2, P[(i * 2 + j * 5 + 1) % 6], 0, .002, 'cloth'); if ((i + j) % 2) { paint(a, x, 4, z, 2, .16, '#fff0d8', PI / 4, .008); paint(a, x, 4, z, .16, 2, '#fff0d8', PI / 4, .01); } else paintRing(a, x, 4, z, .8, P[(i + j + 3) % 6], 8, .24, .008); } }
  // the lines of the open palm, and the sewing line across the chest
  for (let i = 0; i < 18; i++) { const t = i / 17; paint(a, -28.5 + t * 12, 10, 19 - sin(t * PI) * 4, .9, .16, '#c8786a', cos(t * PI) * .9); if (t > .15) paint(a, -28 + t * 10, 10, 21.4 - sin(t * PI) * 2.4, .8, .14, '#c8786a', cos(t * PI) * .6, .002); }
  for (let x = -13.5; x <= 2; x += 1.9) paint(a, x, 16, -12, .5, 13, '#8aa0e0', 0, .002);
  paint(a, -6, 16, -12, 1.7, 14, '#fdf8ea', 0, .006); for (const e of [-1, 1]) paint(a, -6 + e * .9, 16, -12, .14, 14, '#5a78c8', 0, .01);
  const button = (x, y, z, r) => { paintRing(a, x, y, z, r * .8, '#ffd27a', 16, r * .3, .012); for (const u of [-1, 1]) for (const v of [-1, 1]) paint(a, x + u * r * .22, y, z + v * r * .22, r * .2, r * .2, '#5a2e3a', 0, .016); };
  for (const z of [-16.4, -12, -7.6]) button(-6, 16, z, 1.1);
  button(-13.6, 16.45, -8, 1.45); button(1.4, 16.45, -13, 1.25);
  // the sewing line that closes his pocket
  for (let i = 0; i < 16; i++) paint(a, -13 + i * .95, 16, -10 + sin(i * .7) * 1.4, .55, .14, '#e8485a', cos(i * .7) * -.8, .014);
  // nails and creases on the toes and fingers you can walk, a curled thumb, and a teddy the size of a house
  const nail = (x, y, z, w) => { paint(a, x, y, z, w, w * 1.15, '#ffd8d0', 0, .004); paint(a, x, y, z + w * .42, w * .8, w * .22, '#fff6f0', 0, .008); };
  for (const [x, y, z, r] of TOES) { nail(x, y, z + r * .25, r * .95); support(a, m, x, z, r * 1.1, y, '#d08e74', 'plain'); }
  for (const [x, end] of FINGERS) {
    nail(x, 10.45, end + 1.1, 1.3);
    for (let k = 24.2; k < end - .6; k += 2.3) for (const d of [0, .3]) paint(a, x, 10, k + d, 2.2 - d * 2, .1, '#c8786a', 0, .004);
  }
  a.box(-32.6, 8.6, 21.2, 2.6, 4.4, 3, skin, 'plain', 0, 0, .25); a.box(-33.6, 11.8, 21.2, 2.2, 2.4, 2.6, skin, 'plain', 0, 0, .55); a.box(-34.3, 13.1, 21.2, 1.4, .4, 1.9, '#ffd8d0', 'plain', 0, 0, .55);
  const bear = '#b87a48', bearL = '#e8bc84', tx = -41.2, tz = 14;
  a.box(tx, 2, tz, 6, 15, 11, bear, 'fur'); a.box(tx + 3.05, 2.5, tz, .3, 9, 7, bearL, 'fur');
  a.box(tx, 15.8, tz, 7, 8, 9, bear, 'fur'); a.box(tx + 3.8, 14.2, tz, 1.4, 3.6, 4.4, bearL, 'fur'); a.box(tx + 4.6, 15.4, tz, .5, 1.3, 1.8, '#3a1e14');
  for (const e of [-1, 1]) { a.box(tx + 3.55, 17.4, tz + e * 2.4, .4, 1.3, 1.3, '#2a140e'); a.box(tx, 21, tz + e * 4.6, 2.4, 4, 4, bear, 'fur'); a.box(tx + 1.25, 21, tz + e * 4.6, .3, 2.2, 2.2, bearL); a.box(tx + 1.4, -4, tz + e * 5.6, 8, 4.6, 4.4, bear, 'fur'); a.box(tx + 5.5, -4, tz + e * 5.6, .3, 3, 3, bearL, 'fur'); }
  a.box(tx + 3.3, 9.6, tz, .5, 1.2, 9, '#c8283a', 'cloth'); for (const e of [-1, 1]) a.box(tx + 3.5, 9.6, tz + e * 1.4, .6, 2.2, 2, '#e8485a', 'cloth', e * .4);
  // the bedside candle tower
  turned(a, 44, 10, -12, [[1.2, 6, woodD, 'wood'], [10, 4.4, wood, 'wood'], [1, 5.6, woodD, 'wood'], [1, 3, '#e8c060'], [1.4, 4.4, '#e8c060'], [20, 2, '#f8ecd8'], [.6, 2.3, '#f8ecd8']]);
  for (const [dx, l] of [[2, 5], [-1.8, 8], [.6, 3]]) a.box(44 + dx, 22.4 - l / 2, 10 + (dx === .6 ? 2 : 0), .8, l, .8, '#fff6e8');
  a.box(44, 23.4, 10, .3, 1.6, .3, '#3a2a1a'); a.glow(44, 25, 10, 1.4, 2.6, 1.4, '#ffb347', 0, PI / 4); a.glow(44, 24.6, 11, .6, 1.2, .2, '#fff6c8'); a.fire(44, 24.2, 10, ['#ffb347', '#ff7a3d'], 2.4);
  // the slipper the home gate stands in
  for (let i = -5; i <= 5; i++) { a.box(35 + i * .95, 7.1, -10.2, 1, 2.4 + (i > 0 ? i * .2 : 0), 1, '#5a8ac8', 'fur'); if (i > -3) a.box(35 + i * .95, 7.1, 1.6, 1, 2 + (i > 0 ? i * .2 : 0), 1, '#5a8ac8', 'fur'); }
  for (let i = -4; i <= 4; i++) a.box(40.4, 8, -4.3 + i * 1.3, 1.4, 4.2 - abs(i) * .35, 1.3, '#4a78b8', 'fur');
  a.box(35, 8.7, -10.2, 11.4, .7, 1.3, '#fff6f0', 'snow'); a.box(36.8, 8.7, 1.6, 7.6, .7, 1.3, '#fff6f0', 'snow');
  support(a, m, 36.5, -8, 2, 8, '#8a5a8a', 'cloth'); support(a, m, 36.5, 0, 2, 8, '#8a5a8a', 'cloth');
  // the bedpost the game starts beside, and the headboard of the gate
  turned(a, 37.6, 37.6, -12, [[14, 1.8, wood, 'wood'], [1, 2.4, woodD, 'wood'], [10, 1.3, wood, 'wood'], [1.4, 2.2, '#e8c060'], [2.2, 2.6, '#e8c060']]);
  // the floorboards: a lantern, a button, a thimble and a lost marble
  for (const [x, z, c] of [[24.4, 36, '#e8485a'], [15, 36.4, '#5ac8ff']]) { turned(a, x, z, -.6, [[.5, 1.1, c], [.2, .9, '#ffffff']]); for (const e of [-1, 1]) a.box(x + e * .3, .2, z, .22, .08, .22, '#3a2a4a'); }
  for (let x = -40; x <= 40; x += 6) a.far(x, -11.6, 0, 5.9, .5, 90, round(x / 6) % 2 ? '#5a3424' : '#6a3e2a', 'wood');
  // the sheet slide from the pillow down to the hand
  for (let i = 0; i <= 14; i++) { const t = i / 14, x = -30 + 3 * t, z = -19 + 29 * t, y = 12 - 2 * t; if (floorOver(m, x, z, 1.2, y - 3) < y + .5) continue; a.box(x, y - .9, z, 2.6, .25, 2.2, i % 2 ? '#f4f0ff' : '#dcd0f4', 'cloth'); }
  // dreams: Z's from the mouth, a drifting feather, and a little dream lamb in the clouds
  const zs = [0, 1, 2, 3].map(i => a.group(fx - 6, 14, F + 4, (b, l) => { const q = .7 + i * .4; l.box(0, q, 0, q * 2, q * .42, .3, '#ffffff'); l.box(0, 0, 0, q * .42, q * 2.5, .3, '#ffffff', 'plain', 0, 0, -.7); l.box(0, -q, 0, q * 2, q * .42, .3, '#ffffff'); }));
  const feather = a.group(-4, 27, -10, (b, l) => { b.box(0, 0, 0, .16, .12, 3.6, '#c8b0e8', 'fur'); for (let i = -6; i <= 6; i++) { const w = 1.3 - abs(i) * .15; for (const e of [-1, 1]) l.box(e * w / 2, 0, i * .26, w, .06, .24, i % 2 ? '#ffffff' : '#e8e0ff', 'plain', 0, -e * .5, 0); } });
  a.anim((dt, t) => {
    const out = .5 - .5 * cos(TAU * t / 6);                   // 0 full of air (ways level), 1 breathed out
    mouth.scale.y = .25 + out * 1.1;
    zs.forEach((g, i) => { const u = (t / 6 + i / 4) % 1; g.position.set(fx - 5 - u * 9, 13 + u * 24, F + 4 + sin(u * TAU) * 2); g.scale.setScalar(.35 + u * .9); });
    feather.position.set(-4 + sin(t * .21) * 14, 27 + sin(t * .7) * 1.6, -10 + cos(t * .17) * 12); feather.rotation.set(sin(t) * .2, t * .3, sin(t * 1.3) * .35);
  });
  // the glow of the bedside lamps along the ways
  for (const [x, y, z] of [[26, 0, 27.6], [4.6, 4, 26], [-29, 10, 9.8], [-14.6, 16, -6], [-37, 12, -29.2], [16.8, 24, -24.6]]) {
    a.box(x, y + .55, z, .18, 1.1, .18, woodD, 'wood'); a.glow(x, y + 1.35, z, .46, .5, .46, '#ffd27a', 0, PI / 4); a.box(x, y + 1.7, z, .7, .18, .7, '#c8405a', 'cloth');
  }
  a.sparkle(-6, 22, -12, 14, ['#ffffff', '#ffd0e8'], 2.5, .3); a.sparkle(18, 20, -36, 10, ['#d8c8ff'], 2, .8);
}

const FINGERS = [[-28.2, 28], [-24, 30], [-19.8, 29.4], [-15.6, 26.8]];
const TOES = [[14.2, 4.45, 28.2, 1.15], [11.9, 4.9, 28.4, 1.25], [9.4, 5.35, 28.6, 1.4], [6.2, 5.8, 28.9, 1.8]];
const sleeper = finish({
  id: 'sleeper', name: 'The Sleeping Giant', line: 'Do not wake him. He breathes, the hills move.', arriveName: 'The headboard arch',
  theme: { sky: ['#241a50', '#e89ab0'], fog: [52, 150], sun: '#ffd6c8', light: [.86, .76, .9], air: ['#ffffff', '#ffd0e8'], abyss: { type: 'cloud', colors: ['#3a2a6a', '#6a4e8a', '#c890b0'] } },
  floorY: -12, cast: 'sleeper',
  palette: { top: '#c87aa8', side: '#8a5288', under: '#4e2c62', trim: '#ffe8d0', pattern: 'cloth' },
  skins: {
    quiltB: { top: '#6a8ac8', side: '#4e5e9a', under: '#303864', trim: '#ffe8d0', pattern: 'cloth' },
    quiltG: { top: '#70b094', side: '#467a6c', under: '#2a4a48', trim: '#fff0c8', pattern: 'cloth' },
    quiltY: { top: '#d8ac54', side: '#a0743a', under: '#5a3e28', trim: '#fff4d0', pattern: 'cloth' },
    shirt: { top: '#f4ead0', side: '#a8b0d8', under: '#5a5c90', trim: '#5a78c8', pattern: 'cloth' },
    collar: { top: '#ffffff', side: '#b8c0e4', under: '#6a6ca0', trim: '#e8485a', pattern: 'cloth' },
    sheet: { top: '#d8d0ee', side: '#a89cc8', under: '#6a5c94', trim: '#ffffff', pattern: 'cloth' },
    skin: { top: '#e8a888', side: '#c8846c', under: '#8a5450', trim: '#ffd8c8', pattern: 'plain' },
    wood: { top: '#a46c44', side: '#7a4a2e', under: '#4a2a20', trim: '#e8bc78', pattern: 'wood' },
    linen: { top: '#e4def6', side: '#b4a8d4', under: '#7a6ca0', trim: '#ffffff', pattern: 'cloth' }
  },
  flags: ['pocket'],
  pieces: [
    // the floorboards by the bedpost, and the sock that snores
    D(30, 0, 32, 10, 10, { skin: 'wood' }),
    D(20, 0, 30.5, 12, 7, { skin: 'wood' }),
    room(10, 0, 31, 8, 5, { h: 3.6, roof: 'cave', skin: 'quiltG', doors: [{ side: 'e', w: 3 }] }),
    ladder(18, 27.4, 0, 4, 0),
    // A: the quilt over the foot
    D(12, 4, 20, 16, 14, { skin: 'quiltY', thick: .8 }),
    // five toes past the foot of the quilt, each a step higher up to the big one
    ...TOES.map(([x, y, z, r]) => disc(x, y, z, r, { skin: 'skin', thick: .5, hold: 'none' })),
    // the thumb bridge to the open hand
    bridge([4.4, 4, 15.9], [-14.4, 10, 20.1], { w: 2.6, sag: .4 }),
    // B: an open hand, palm and four fingers you can walk out along, each ending in a raised tip
    ...oct(-22, 10, 16, 16, 14, 2.2, { skin: 'skin', thick: .8 }),
    ...FINGERS.flatMap(([x, end]) => [D(x, 10, (22 + end) / 2, 3, end - 22, { skin: 'skin', thick: .8, hold: 'none' }), disc(x, 10.45, end + .7, 1.6, { skin: 'skin', hold: 'none' })]),
    // the knee switchback up to the chest
    stairs([[10, 4, 13.2], [10, 8.5, 3.6], [-3, 12, 3.6], [-3, 16, -5.2]], 3.4, { skin: 'quiltB', under: 'open' }),
    // C: the nightshirt, two collar lapels and two great buttons to step up on
    ...oct(-6, 16, -12, 18, 14, 2, { skin: 'shirt', thick: .8 }),
    D(-10.2, 16.45, -20.6, 6, 2.2, { yaw: .45, skin: 'collar', hold: 'none' }),
    D(-1.8, 16.45, -20.6, 6, 2.2, { yaw: -.45, skin: 'collar', hold: 'none' }),
    disc(-13.6, 16.45, -8, 1.5, { skin: 'wood', hold: 'none' }),
    disc(1.4, 16.45, -13, 1.3, { skin: 'wood', hold: 'none' }),
    // the belly: patches that rise and fall with each breath
    D(-7.3, 12.2, 2.8, 4.6, 4, { skin: 'quiltG', heave: { amp: -2, period: 6 } }),
    D(-11.9, 12.5, 2, 4.6, 4, { skin: 'quiltY', heave: { amp: -2, period: 6 } }),
    D(-16.4, 12.8, 0, 4.6, 4.4, { skin: 'quiltB', heave: { amp: -2, period: 6 } }),
    // the forearm from the hand up to the chest
    path([[-21, 10, 9.2], [-21, 13, -1], [-16.8, 16, -11.8], [-16, 16, -14.4]], 3.6, { skin: 'skin' }),
    D(-16, 16, -17.5, 5, 10, { skin: 'linen' }),
    // shoulder down to the pillow, then the tassel bridges to the nose
    ramp([-18.1, 16, -20], [-26.3, 12, -20], 4, { skin: 'linen' }),
    D(-32, 12, -24, 12, 12, { skin: 'linen', thick: .8 }),
    bridge([-26.1, 12, -28], [-14.4, 16, -28], { sag: .3 }),
    D(-12, 16, -28.5, 5, 8, { skin: 'quiltY' }),
    bridge([-10.2, 16, -30.8], [2.6, 20, -36], { sag: .2 }),
    D(4.5, 20, -33.5, 5, 11, { skin: 'quiltG' }),
    bridge([6.9, 20, -30.4], [16.1, 24, -30.4], { sag: .15 }),
    D(20, 24, -28, 8, 8, { skin: 'skin' }),
    { k: 'pad', x: .6, y: 16, z: -17, to: [18, 24, -27], h: 4 },
    // the arm out to the slipper, and the stair back to the chest
    bridge([19.8, 4, 15], [26.2, 6, 15], { sag: .2 }),
    D(28, 6, 14.5, 4.4, 4.4, { skin: 'quiltG' }),
    bridge([28.2, 6, 12.6], [31, 8, .6], { sag: .3 }),
    D(34, 8, -4, 10, 10, { skin: 'quiltB' }),
    stairs([[29.2, 8, -6], [18, 12, -7.6], [2.8, 16, -10.1]], 3, { skin: 'quiltY', under: 'open' }),
    // under the bed
    stairs([[28, 0, 27.4], [28, -2, 15], [22, -4, -4], [8.6, -4, -4]], 3.2, { skin: 'wood' }),
    room(4, -4, -6, 10, 10, { h: 3.6, roof: 'flat', skin: 'wood', doors: [{ side: 'e', at: 2, w: 3.2 }, { side: 'w', w: 3.2 }] }),
    D(-12, -4, -6, 22.4, 4, { skin: 'wood' }),
    D(-21, -4, 1.5, 4, 19, { skin: 'wood' }),
    ladder(-22.9, 7, -4, 3, PI / 2, { style: 'vine' }),
    D(-26.2, 3, 7, 6.4, 4, { skin: 'linen' }),
    ladder(-27, 8.6, 3, 10, PI, { style: 'vine' }),
    // the sheet slide from the pillow back to the hand
    zip([-30, 12, -19.4], [-27, 10, 10.4], { speed: 11, shortcut: true }),
    // a loose thread from the nose all the way to the bedpost
    zip([23, 24, -26], [27, 0, 34.5], { speed: 16, shortcut: true }),
    // up off the mattress: a feather-bed bounce to the hand and a sheet rope to the foot
    { k: 'pad', x: -32, y: 0, z: 22, to: [-27, 10, 19], h: 3 },
    ladder(3.4, 18, 0, 4, -PI / 2, { style: 'rope' }),
    // behind the face; the button box the belly lifts you to; the teddy's pocket
    D(22, 23.6, -35.2, 4, 6.6, { skin: 'skin' }),
    disc(12.9, 8.5, 4, 2, { skin: 'linen', heave: { amp: 2.6, period: 6 } }),
    D(16.2, 11.1, 4, 3, 4, { skin: 'quiltG', hold: 'none' }),
    room(-33.6, 10, 14, 7.4, 7, { h: 4, roof: 'dome', skin: 'quiltY', doors: [{ side: 'e', w: 3, when: { flag: 'pocket' } }] })
  ],
  switches: [pair('pocket', -28.4, 10, 19.4)],
  gates: [{ id: 'g2', x: -12, y: 16, z: -28.6, w: 5, yaw: PI / 2, needs: ['c'] }],
  start: [30, 0, 29.4], exit: [35.4, 8, -4],
  sites: {
    a: site(12, 4, 20, 16, 14), b: site(-22, 10, 16, 16, 14), c: site(-6, 16, -12, 18, 14), top: site(20, 24, -28, 8, 8),
    lm: site(-32, 12, -24, 12, 12), hide: site(4, -4, -6, 10, 10), npc: site(26.5, 0, 28.6, 3, 3), s0: site(4.4, 4, 15.9, 2, 2), s1: site(-14.4, 10, 20.1, 2, 2)
  },
  graph: 'b|a > c > top',
  checkpoints: [[30, 0, 29.4], [12, 4, 20], [-22, 10, 16], [-6, 16, -12], [-32, 12, -24], [34, 8, -4], [20, 24, -28], [4, -4, -6]],
  secrets: [[22, 23.6, -36.5], [16.2, 11.1, 4], [-33.6, 10, 14]],
  chests: [[-26.6, 10, 11.4], [-12, 16, -25.5], [37, 8, -7.5], [1.5, -4, -8.5]],
  zones: [
    { x: 30, y: 0, z: 29.4, r: 4, yaw: .2, pitch: .72, dist: 6.8 },
    { x: 1, y: 12, z: 3.6, r: 9, h: 5, pitch: .86, dist: 8 },
    { x: -12, y: 16, z: -28, r: 7, yaw: 0, pitch: .7, dist: 8.4 },
    { x: 20, y: 24, z: -28, r: 6, yaw: -.6, pitch: .72, dist: 9 }
  ],
  walkFlags: ['pocket'],
  find: { id: 'sock', name: 'The Snoring Sock', at: [8.5, 0, 31], r: 2, v: 'HIT', p: { targets: [{ x: 7.6, y: 0, z: 31 }] } },
  props: ['patchwork quilt hills', 'house-sized teddy', 'bedside candle tower', 'snoring sock tunnel', 'drifting feather', 'giant nightcap'],
  mechanic: { id: 'breathing', family: 'heave' },
  art: sleeperArt
}, { at: [30, 0, 35.6], yaw: PI }, { at: [35.6, 8, -4], yaw: -PI / 2 });
// the mattress is ground to roam; the sleeper on it is solid, so you go round him or climb him
ground(sleeper, { y: 0, skin: 'sheet', inside: (x, z) => x > -32 && x < 34 && z > -6 && z < 26 });
{
  const solid = new Set(bodyCells(bare(sleeper)).filter(c => c[2] > .8).map(c => c[5] + ':' + c[6]));
  sleeper.pieces.push(...tiles(-38.75, -36.25, 38.75, 28.75, CELL, (x, z) => solid.has(round(x / CELL) + ':' + round(z / CELL)))
    .map(q => ({ ...cover((q.x0 + q.x1) / 2, 0, (q.z0 + q.z1) / 2, q.x1 - q.x0, q.z1 - q.z0, 3), land: true })));
}

/* ============================ 13. the weather works ============================ */
function worksArt(a) {
  const m = sky_works, cu = '#c8743a', cuD = '#9a5430', brass = '#e0b050', iron = '#4a4a5e', steel = '#8a9aa8', teal = '#3a9a96', white = '#f8fbff', F = m.floorY;
  const pipe = (p, q, t = .9, c = cu) => { beam(a.box, p, q, t, c, 'metal'); };
  const collar = (x, y, z, t, axis = 'y') => a.box(x, y, z, axis === 'x' ? .4 : t, axis === 'y' ? .4 : t, axis === 'z' ? .4 : t, brass, 'metal');
  const run = (pts, t, c) => { for (let i = 0; i + 1 < pts.length; i++) pipe(pts[i], pts[i + 1], t, c); for (const q of pts) a.box(q[0], q[1], q[2], t * 1.45, t * 1.45, t * 1.45, brass, 'metal'); };
  // the great copper tank in the middle of everything: you walk round it
  const tx = 8, tz = 2;
  turned(a, tx, tz, F - 4, [[2, 6, iron, 'metal'], [8, 3.6, cuD, 'metal'], [1.2, 4.6, brass, 'metal'], [9, 3.5, cuD, 'metal']]);
  turned(a, tx, tz, F + 16.2, [[1, 3.4, brass, 'metal'], [6, 3.1, cu, 'metal']]);
  turned(a, tx, tz, 12.02, [[.5, 3.45, brass, 'metal']]);
  turned(a, tx, tz, 12.5, [[7, 3.2, cu, 'metal'], [.8, 3.45, brass, 'metal'], [9, 3.2, cu, 'metal'], [.8, 3.45, brass, 'metal'], [8, 3.2, cu, 'metal'], [1, 3.7, brass, 'metal'], [1.6, 3, cuD, 'metal'], [1.6, 2.2, cu, 'metal'], [1.4, 1.3, cuD, 'metal'], [3, .4, brass, 'metal']]);
  ring(12, t => { for (const y of [13, 20.4, 29.6]) a.box(tx + sin(t) * 3.5, y, tz + cos(t) * 3.5, .24, .24, .24, '#ffe8b0', 'metal', 0, t, 0); });
  // portholes full of cloud, and a gauge facing the start
  for (const [y, t] of [[16, 0], [24, 1.6], [34, -1.2], [8, 2.6]]) { const x = tx + sin(t) * 3.35, z = tz + cos(t) * 3.35; a.box(x, y, z, 1.8, 1.8, .3, brass, 'metal', 0, t, 0); a.glow(x + sin(t) * .2, y, z + cos(t) * .2, 1.2, 1.2, .1, '#d8f4ff', 0, t, 0); }
  const vane = a.group(tx, 39.5, tz, (b, l) => { b.box(0, 1.2, 0, .25, 2.6, .25, iron, 'metal'); b.box(0, 2.4, 0, 6, .22, .22, brass, 'metal'); b.box(3.4, 2.4, 0, 1.6, 1.6, .14, '#e8485a', 'cloth', 0, 0, .785); b.box(-3.2, 2.4, 0, .9, .9, .14, brass, 'metal', 0, 0, .785); for (let i = 0; i < 4; i++) { const t = i * PI / 2; b.box(sin(t) * 1.4, .5, cos(t) * 1.4, .7, .5, .7, white); b.box(sin(t) * .7, .5, cos(t) * .7, .12, .1, 1.4, iron, 'metal', 0, t, 0); } });
  const needle = a.group(tx - 3.6, 15.6, tz + .4, (b, l) => { b.box(0, 0, 0, .3, 2.8, 2.8, brass, 'metal'); b.box(-.18, 0, 0, .1, 2.3, 2.3, white); b.box(-.26, .5, .55, .06, .5, .5, '#e8485a'); l.box(-.34, 0, 0, .06, .3, .3, iron); });
  const hand = a.group(tx - 3.96, 15.6, tz + .4, (b, l) => b.box(0, .5, 0, .08, 1.2, .14, '#2a1a1a'));
  // pipes feeding every floor from the tank
  run([[5, 1, 2], [-1, 1, 2], [-1, 1, 22], [2, 1.5, 25], [6, 1.6, 25]], 1.3, cu);
  run([[11, 5, 0], [19, 5, -2], [24, 5, 2], [26, 5, 9]], .8, teal);
  run([[8, 10, 5.4], [8, 9, 9], [8, 2.2, 9]], .7, teal);
  run([[5, 26, 2], [-8, 26, 2], [-13, 23, -4]], .9, cu);
  run([[8, 30, -1.2], [8, 33, -8], [-6, 33, -14], [-32, 33, -14], [-35, 26, -14]], 1.1, cuD);
  run([[11, 22, 2], [20, 22, 7], [28, 22, 7], [28, -6, 7]], 1, cu);
  for (const [x, y, z, ax] of [[-1, 1, 9, 'z'], [-1, 1, 17, 'z'], [24, 22, 7, 'x'], [-14, 33, -14, 'x'], [-24, 33, -14, 'x'], [28, 6, 7, 'y']]) collar(x, y, z, 2, ax);
  // the boiler house underneath: brick drums, a fire box, and the legs of the gantries
  for (const [x, z, r] of [[-20, 20, 6], [-20, -14, 6], [14, 18, 5], [13, -14, 3.4]]) {
    const top = floorOver(m, x, z, r + .5, F + 1);
    for (let y = F - 3, i = 0; y < min(top - 2.6, 9); y += 2, i++) turned(a, x, z, y, [[1.96, r - (i % 2) * .15, i % 2 ? '#a85a48' : '#96503f', 'brick']]);
    turned(a, x, z, min(top - 2.6, 9) - .1, [[.7, r + .5, brass, 'metal']]);
    for (const e of [-1, 1]) for (const f of [-1, 1]) support(a, m, x + e * (r - 1.4), z + f * (r - 1.4), .8, top, iron, 'metal', brass);
  }
  for (const [x, z, y] of [[31, 33, 0], [37, 27, 0], [3, -25, 30], [13, -19, 30], [9, -10, 20], [-27, -21, 20], [-27, 27, 12], [-13, 13, 12], [7, 12, 4], [21, 24, 4], [32, -1, -4]]) support(a, m, x, z, .9, y, iron, 'metal', brass);
  for (const [x, z] of [[-20, 24], [14, 22]]) { a.glow(x, F + 2.6, z + 6.2, 3, 2.6, .3, '#ff8a2a'); a.glow(x, F + 2.2, z + 6.4, 1.6, 1.4, .2, '#ffd23a'); a.box(x, F + 4.4, z + 6.3, 4, .6, .8, iron, 'metal'); a.fire(x, F + 1.6, z + 6.8, ['#ff8a2a', '#ffd23a'], 2); }
  // gauges on posts, hose reels and the coiled spare hose
  for (const [x, y, z] of [[19, 4, 11.6], [-20, 12, 28.4], [-11, 20, -21.6], [3.4, 30, -26.6], [2, 12, 7.8], [18.6, 20, -18.6]]) {
    a.box(x, y + .7, z, .16, 1.4, .16, iron, 'metal'); a.box(x, y + 1.75, z, .95, .95, .22, brass, 'metal'); a.box(x, y + 1.75, z + .13, .7, .7, .05, white); a.box(x + .12, y + 1.86, z + .17, .07, .38, .03, '#c8283a', 'plain', 0, 0, -.8);
    a.smoke(x, y + 2.3, z, ['#ffffff', '#e0f0ff'], .5);
  }
  for (const [x, y, z, ry] of [[-28.2, 12, 16.6, PI / 2], [22.6, 4, 17, -PI / 2]]) {
    const f = frame(a, x, y, z, ry);
    for (const e of [-1, 1]) { f.box(e * .75, .7, 0, .18, 1.4, .9, iron, 'metal'); f.box(e * .55, .95, 0, .14, 1.5, 1.5, '#e8485a', 'wood'); }
    for (let i = 0; i < 4; i++) f.box(-.33 + i * .22, .95, 0, .2, 1.1 - i % 2 * .1, 1.1 - i % 2 * .1, '#2a5a58', 'cloth');
  }
  // the cloud press, the bales it spat out, and rivet crates
  for (const [x, y, z, s] of [[-8.4, 4, 13, .9], [-7.2, 4, 15.6, .7], [21, 4, 22.3, .8], [-27.6, 12, 21.6, .9]]) { a.box(x, y + s * .7, z, s * 1.7, s * 1.3, s * 1.7, white, 'snow'); for (const e of [-1, 1]) a.box(x + e * s * .5, y + s * .7, z, .14, s * 1.34, s * 1.74, teal, 'cloth'); }
  { const x = -10.6, z = 14; for (const e of [-1, 1]) a.box(x, 6.4, z + e * 1.8, .4, 4.8, .4, iron, 'metal'); a.box(x, 8.9, z, .7, .5, 4.2, brass, 'metal'); support(a, m, x, z, 1.4, 4, iron, 'metal'); }
  const press = a.group(-10.6, 7.4, 14, (b, l) => { b.box(0, 0, 0, 1.2, .5, 3, cu, 'metal'); b.box(0, 1, 0, .4, 1.6, .4, brass, 'metal'); });
  // the barrel cannon that fires clouds, out on its own wing
  const cx = -36, cz = -14;
  for (const e of [-1, 1]) { a.box(cx, 20.9, cz + e * 1.5, 2.6, 1.8, .5, '#8a5a32', 'wood'); a.box(cx, 20.6, cz + e * 1.9, 1.6, 1.6, .3, iron, 'metal', 0, 0, .785); }
  for (let i = 0; i < 6; i++) { const x = cx - i * .95, y = 22 + i * .6, r = 2.7 - i * .1 + (i === 5 ? .7 : 0); a.box(x, y, cz, 1.2, r, r, i % 2 ? cu : cuD, 'metal', 0, 0, -.56); }
  a.glow(cx - 5.6, 25.55, cz, .2, 1.8, 1.8, '#e8f8ff', 0, 0, -.56); a.smoke(cx - 6.4, 26, cz, ['#ffffff', '#d8ecff'], 2);
  for (let i = 0; i < 3; i++) a.box(cx + 1.3, 20.5 + i * .12, cz - 2.6 + i * .5, 1, 1, 1, white, 'snow', 0, i, 0);
  // the lever nailed to OFF
  { const x = 11.4, y = 30, z = -25.6; a.box(x, y + .35, z, 1.4, .7, 1, iron, 'metal'); a.box(x + .6, y + 1.3, z, .22, 2, .22, steel, 'metal', 0, 0, -.6); a.box(x + 1.2, y + 2.15, z, .6, .6, .6, '#e8485a', 'cloth'); a.box(x, y + .72, z + .52, .9, .3, .05, '#ffe25a'); a.box(x - .2, y + .75, z + .56, .16, .16, .08, '#c8ccd8', 'metal'); }
  // the far-off sky: weather still waiting to happen
  for (let i = 0; i < 16; i++) {
    const t = i / 16 * TAU + .2, r = 62 + noise(i, 2) * 16, x = sin(t) * r, z = cos(t) * r, y = -6 + noise(i, 5) * 34, c = 3 + noise(i, 7) * 4;
    for (const [dx, dy, k] of [[0, 0, 1], [-1, -.2, .7], [1.1, -.25, .6], [.4, .4, .6]]) a.far(x + dx * c, y + dy * c, z, c * k * 1.6, c * k, c * k * 1.3, k < .65 ? '#e8ecf8' : '#ffffff', 'snow');
  }
  // the roof vane platform's little masts
  for (const [x, z] of [[18.4, -9.6], [18.4, -18.4]]) { a.box(x, 22, z, .18, 4, .18, iron, 'metal'); a.box(x, 24.2, z, 1.4, .18, .18, brass, 'metal'); a.glow(x, 24.6, z, .34, .34, .34, '#8affff', 0, .785, .785); }
  // A: a glass-topped pipe run zigzags the floor, blue with weather, between iron grates
  const run2 = (y, pts, w, c, l = 0) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = hypot(x1 - x0, z1 - z0); paint(a, (x0 + x1) / 2, y, (z0 + z1) / 2, w, n + w * .7, c, Math.atan2(x1 - x0, z1 - z0), l + i * .0007); } };
  const grate = (x, y, z, w, d = w) => { paint(a, x, y, z, w, d, '#3a3038', 0, .004); for (let i = -w / 2 + .3; i < w / 2; i += .45) paint(a, x + i, y, z, .14, d - .3, '#d8a860', 0, .008); };
  for (const [dz, c] of [[0, 0], [3.4, 1]]) {
    const pts = [[7.4, 13.4 + dz], [12, 13.4 + dz], [12, 19.6 + dz], [17.4, 19.6 + dz], [17.4, 15 + dz], [21.4, 15 + dz]];
    run2(4, pts, 1.25, '#6a3a24', .002); run2(4, pts, .8, c ? '#5ac8c0' : '#8ad8ff', .006);
    for (const [x, z] of pts.slice(1, -1)) { paint(a, x, 4, z, 1.5, 1.5, '#e0b050', 0, .014); paint(a, x, 4, z, .6, .6, '#4a4a5e', PI / 4, .017); }
  }
  for (const [x, z] of [[8.6, 21.6], [20, 22.4], [9.6, 17]]) grate(x, 4, z, 2.4);
  // B: the whole boiler lid is one great pressure dial, needle in the red
  paintRing(a, -20, 12, 20, 8.4, '#e0b050', 48, .42, .006); paintRing(a, -20, 12, 20, 6.2, '#f4ecd8', 40, .16, .008);
  for (let i = -15; i <= 15; i++) { const t = PI + i * .15, long = i % 5 === 0; paint(a, -20 + sin(t) * (long ? 6.9 : 7.3), 12, 20 + cos(t) * (long ? 6.9 : 7.3), long ? .34 : .18, long ? 1.6 : .8, i > 7 ? '#ff5a4a' : '#f4ecd8', t, .012); }
  run2(12, [[-20, 20], [-15.2, 15.4]], .5, '#ff5a4a', .016); paint(a, -20, 12, 20, 1.6, 1.6, '#e0b050', PI / 4, .022);
  ring(16, t => a.box(-20 + sin(t) * 8.95, 12.08, 20 + cos(t) * 8.95, .36, .16, .36, '#ffd890', 'metal', 0, t + .785, 0));
  // C: the gun rails, the turntable the cannon once rode, and hazard chevrons at the muzzle end
  for (const e of [-1.2, 1.2]) { paint(a, -21, 20, -14 + e, 13.4, .26, '#e0e4ee', 0, .008); }
  for (let x = -27; x < -14.5; x += 1.15) paint(a, x, 20, -14, .5, 3.6, '#7a4e30', 0, .004);
  paintRing(a, -17.2, 20, -14, 3.6, '#e0e4ee', 30, .26, .012); paintRing(a, -17.2, 20, -14, 2.9, '#4a4a5e', 26, .3, .01);
  for (let i = 0; i < 5; i++) for (const e of [-1, 1]) paint(a, -26.6 - i * .02, 20, -14 + e * (1.9 + i * .9), 1.6, .46, i % 2 ? '#3a3038' : '#ffd23a', e * .6, .014 + i * .001);
  for (const [x, z] of [[-24.6, -18.8], [-15.4, -9.2], [-24.6, -9.2]]) grate(x, 20, z, 2.2);
  // tall valve stacks and pipe elbows rising at the edges of each deck
  const stack = (x, y, z, h, c) => { turned(a, x, z, y, [[.3, .75, brass, 'metal'], [h, .42, c, 'metal'], [.24, .66, brass, 'metal'], [.5, .3, iron, 'metal']]); ring(8, t => a.box(x + sin(t) * .68, y + h + 1.1, z + cos(t) * .68, .42, .14, .16, '#e8485a', 'metal', 0, t, 0)); a.smoke(x, y + h + 1.4, z, ['#ffffff', '#e8f4ff'], .5); };
  stack(25.6, 4.9, 13, 2.4, cu); stack(25.6, 4.9, 15.8, 3.6, teal); stack(-29.6, 12.45, 23, 2.6, cu); stack(-28, 12.45, 14.6, 3.4, cuD); stack(-20, 12.45, 30, 1.6, teal);
  { const elbow = (x, y, z, dx, h) => { beam(a.box, [x, y - .4, z], [x, y + h, z], .9, cu, 'metal'); beam(a.box, [x, y + h, z], [x + dx, y + h, z], .9, cu, 'metal'); for (const q of [[x, y + h, z], [x + dx, y + h, z], [x, y + .2, z]]) a.box(q[0], q[1], q[2], 1.25, .5, 1.25, brass, 'metal'); };
    elbow(5.4, 4, 24.4, 2.4, 3.2); elbow(22.6, 4, 24, -2.4, 2.4); elbow(-28.6, 20, -16.4, 1.6, 3); elbow(-11.4, 20, -10.4, -1.6, 2.6); }
  for (const [x, z] of [[-25, -7.2], [-15.6, -21.3], [-25, -21.3]]) { for (const [u, h, v] of [[0, 0, 0], [.55, 0, .1], [.25, 0, .55], [.3, .46, .2]]) a.box(x + u, 20.26 + h, z + v, .5, .48, .5, '#3a3a4a', 'metal', 0, .785, 0); }
  // beyond the gallery: the great cloud funnel and the weather wheel, both switched off
  for (let i = 0; i < 9; i++) { const r = 5.5 + i * i * .12; for (const ry of [0, .785]) a.far(-30, 8 + i * 3.4 - ry * .02, -56, r * 1.8, 3.3, r * 1.8, i % 3 === 1 ? brass : i % 2 ? cu : cuD, 'metal', 0, ry, 0); }
  for (let i = 0; i < 6; i++) a.far(-30, -14 + i * 4, -56, 6, 4.1, 6, iron, 'metal');
  for (const [dx, dy, k] of [[0, 0, 7], [-7, 2, 5], [6, 3, 6], [1, 5, 4.5]]) a.far(-30 + dx, 42 + dy, -56 + dy, k * 1.5, k, k * 1.4, '#c8ccdc', 'snow');
  const wheel = a.group(30, 24, -54, (b, l) => { for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.box(cos(t) * 11, sin(t) * 11, 0, 4.6, 1.2, 1.2, brass, 'metal', 0, 0, t + PI / 2); b.box(cos(t) * 12.6, sin(t) * 12.6, 0, 1.6, 1.6, .8, cu, 'metal', 0, 0, t); } for (let i = 0; i < 4; i++) b.box(0, 0, 0, 22, .8, .8, cuD, 'metal', 0, 0, i * PI / 4); l.box(0, 0, .7, 3, 3, .3, '#8affff', 'plain', 0, 0, .785); });
  for (const e of [-1, 1]) beam(a.far, [30 + e * 9, -16, -54.8], [30, 24, -54.8], 1.6, iron, 'metal');
  a.anim((dt, t) => { wheel.rotation.z = sin(t * .2) * .25; });
  paintRing(a, 8, 12, 2, 5.4, '#ffd23a', 34, .2, .004); paint(a, 8, 30, -22, 5, 5, teal, .785); paintRing(a, 13, 20, -14, 3.6, teal, 24, .3, .006);
  a.anim((dt, t) => { vane.rotation.y = t * .5 + sin(t * .7) * .4; hand.rotation.x = sin(t * 1.3) * 1.1; press.position.y = 7.4 - max(0, sin(t * 1.9)) * 1.4; });
  for (const [x, y, z] of [[13, 3.4, 28], [24, 6, 2], [-13, 24, -4], [8, 41, 2]]) a.smoke(x, y, z, ['#ffffff', '#e8f4ff'], 2);
  a.sparkle(0, 24, 0, 26, ['#ffffff', '#d8f0ff'], 3, -.6);
}

const valve = (flag, x, y, z) => ({ flag, k: 'valve', at: [x, y, z], mode: 'toggle' });
// a catwalk on a pivot: the wheel turns it a quarter, joining east to west instead of north to south
const turntable = (x, y, z, flag) => D(x, y, z, 3, 8, { skin: 'brass', when: { flag, yaw: PI / 2, secs: 1.4 }, hold: 'none', thick: .5 });

const sky_works = finish({
  id: 'sky_works', name: 'The Weather Works', line: 'Turn a wheel and the whole map changes its mind.', arriveName: 'The riveted hatch',
  theme: { sky: ['#2c6ab8', '#f8d4a8'], fog: [56, 160], sun: '#fff0d0', light: [.96, .86, .76], air: ['#ffffff', '#ffe0b0'], abyss: { type: 'cloud', colors: ['#a8bce0', '#dce4f4', '#ffffff'] } },
  floorY: -16, cast: 'clock',
  palette: { top: '#8494a4', side: '#b4643a', under: '#5e3626', trim: '#ffc878', pattern: 'metal' },
  skins: {
    copper: { top: '#b8784a', side: '#8a4e30', under: '#54301e', trim: '#ffd890', pattern: 'metal' },
    brick: { top: '#b87060', side: '#98503e', under: '#5a2e28', trim: '#f0d0a0', pattern: 'brick' },
    brass: { top: '#d8a848', side: '#a87828', under: '#6a4a1a', trim: '#fff0b0', pattern: 'metal' },
    teal: { top: '#4a9c98', side: '#2e6a6e', under: '#1c4248', trim: '#ffd890', pattern: 'metal' },
    wood: { top: '#a8744a', side: '#7a4e30', under: '#4a2c1c', trim: '#f0c880', pattern: 'wood' }
  },
  flags: ['v1', 'v2', 'v3', 'locker'],
  pieces: [
    // the service hatch, the sump below it and the pipe floor
    D(34, 0, 30, 10, 10, { skin: 'wood', hold: 'none' }),
    stairs([[31, 0, 25.6], [31, 2, 19.5], [21.6, 4, 19.5]], 3, { skin: 'teal' }),
    // A: the pipe floor, with two stepped pump plinths on its flank
    ...oct(14, 4, 18, 16, 14, 2, { skin: 'copper', thick: .8 }),
    D(23.4, 4.45, 14.4, 3, 6, { skin: 'brick', hold: 'none' }), D(25.6, 4.9, 14.4, 1.8, 4, { skin: 'brass', hold: 'none' }),
    stairs([[35, 0, 25.4], [35, -2, 14], [34, -4, -.4]], 3, { skin: 'brick' }),
    room(34, -4, -4, 8, 8, { h: 3.6, roof: 'cave', skin: 'brick', doors: [{ side: 's', w: 3 }, { side: 'w', w: 3 }, { side: 'n', w: 2.8, when: { flag: 'locker' } }] }),
    room(34, -4, -10.8, 5.6, 6, { h: 3.6, roof: 'flat', skin: 'brick', walls: 'new' }),
    path([[30.2, -4, -4], [24, -4, 1], [24, -4, 15.6]], 3, { skin: 'brick' }),
    ladder(22.4, 14, -4, 4, PI / 2, { style: 'chain' }),
    // the cloud cannon's little brother: stand on it and be fired up to the vane roof
    { k: 'pad', x: 20, y: 4, z: 13.8, to: [17, 20, -10], h: 4 },
    // the pressure deck, the first long catwalk
    bridge([10, 4, 24.7], [10, 7, 32.5], { w: 3, sag: .15 }),
    D(10, 7, 34, 5, 4, { skin: 'teal' }),
    bridge([8.6, 7, 34.3], [-13.8, 12, 26], { w: 3, sag: .4 }),
    // B: the round lid of the pressure boiler, with three safety valves to clamber on
    disc(-20, 12, 20, 9.2, { skin: 'teal', thick: .8 }),
    disc(-29.6, 12.45, 23, 1.7, { skin: 'brass', hold: 'none' }), disc(-20, 12.45, 30, 1.5, { skin: 'brass', hold: 'none' }), disc(-28, 12.45, 14.6, 1.4, { skin: 'brass', hold: 'none' }),
    // the ring round the great tank, and the gantry ladder up to it
    disc(8, 12, 2, 7, { r0: 3.6, skin: 'teal', thick: .5 }),
    D(9, 12, 9.6, 3, 4, { skin: 'teal', thick: .5 }),
    ladder(9, 11.4, 4, 12, 0, { style: 'ladder' }),
    // wheel one: the hub by the tank
    turntable(-3, 12, 2, 'v1'),
    path([[-6.8, 12, 2], [-16, 12, 2], [-16, 12, 12.4]], 3, { skin: 'teal' }),
    path([[-3, 12, 5.8], [-3, 12, 12], [-13.2, 12, 16.35]], 3, { skin: 'teal' }),
    D(-3, 12, -2.9, 3.4, 2, { skin: 'brass' }),
    stairs([[-3, 12, -3.7], [-3, 16, -12], [-12.4, 20, -12]], 3, { skin: 'brass' }),
    // stairs from the pressure deck up to the cannon gallery
    stairs([[-25, 12, 12.4], [-25, 16, 3.6], [-17, 16, 3.6], [-17, 20, -6.4]], 3, { skin: 'teal' }),
    // C: the eight-sided gun deck
    ...oct(-20, 20, -14, 16, 16, 2.2, { thick: .8 }),
    D(-14.8, 20, -21.4, 4.4, 3.4, {}),
    D(-31, 20, -14, 6.4, 9, { skin: 'wood', thick: .5 }),
    // wheel two: the gallery to the vane roof, or out to the drain gauge
    D(-9.6, 20, -16, 5.4, 3, { skin: 'teal' }),
    turntable(-3, 20, -16, 'v2'),
    D(4.2, 20, -16, 6.4, 3, { skin: 'teal' }),
    D(13, 20, -14, 12, 10, { skin: 'brick', thick: .8 }),
    D(-3, 20, -21.4, 5, 4, { skin: 'brass' }),
    D(-10.8, 20, -19.4, 13.2, 2.4, { skin: 'teal' }),
    D(-3, 20, -10.2, 4, 3.8, { skin: 'brass' }),
    // wheel three: the pipe floor to the cloud press, or up to the tally ledge
    turntable(2, 4, 14, 'v3'),
    D(-5.4, 4, 14, 7, 5, { skin: 'wood' }),
    D(2, 4, 8.2, 4, 3.8, { skin: 'brass' }),
    D(4.6, 4, 16.7, 5, 2.4, { skin: 'teal' }),
    // the vane roof up and round to the lever turret
    stairs([[14.4, 12, 3], [23.4, 16, 3], [23.4, 20, -12], [18.6, 20, -12]], 3, { skin: 'brick' }),
    helix(-14, -28, 5.5, 3, 20, 30, 0, PI / 2 + TAU, { skin: 'teal' }),
    bridge([-8.8, 30, -28], [3.4, 30, -24], { w: 3, sag: 0 }),
    D(8, 30, -22, 10, 10, { skin: 'brick', thick: .8 }),
    ladder(11.2, -16.6, 20, 30, 0, { style: 'chain' }),
    zip([3.8, 30, -18], [9.6, 12, -2.6], { speed: 12, shortcut: true }),
    zip([11.2, 30, -22.4], [33.6, 0, 27.8], { speed: 17, shortcut: true }),
    // the cloud bales and the nailed lever are solid
    cover(-8.4, 4, 13, 1.6, 1.6), cover(-7.2, 4, 15.6, 1.3, 1.3), cover(21, 4, 22.3, 1.5, 1.4), cover(-27.6, 12, 21.6, 1.6, 1.6), cover(11.6, 30, -25.6, 1.8, 1.2), cover(-24.8, 20, -6.9, 1.2, 1.2, 1.2), cover(-15.4, 20, -21.1, 1.2, 1.2, 1.2),
    // behind the tank, a hatch in the air
    D(8, 12, -6.8, 3.4, 4, { skin: 'brass' })
  ],
  switches: [
    valve('v1', 2.6, 12, 5.2), valve('v1', -9.6, 12, 3.2),
    valve('v2', -13.6, 20, -16.4), valve('v2', 9.4, 20, -12),
    valve('v3', 7.4, 4, 16.6), valve('v3', -8, 4, 11.8),
    pair('locker', 31.4, -4, -1.6)
  ],
  start: [33, 0, 30], exit: [13, 20, -16.4],
  sites: {
    a: site(14, 4, 18, 16, 14), b: site(-20, 12, 20, 16, 16), c: site(-20, 20, -14, 16, 16), top: site(8, 30, -22, 10, 10),
    lm: site(8, 30, -22, 10, 10), hide: site(34, -4, -4, 8, 8), npc: site(31, 0, 32.4, 3, 3), s0: site(8.6, 7, 34.3, 2, 2), s1: site(-13.8, 12, 26, 2, 2)
  },
  graph: 'a+b > c > top',
  checkpoints: [[33, 0, 30], [14, 4, 18], [-20, 12, 20], [-20, 20, -14], [3, 12, 6], [10, 20, -14], [8, 30, -22], [34, -4, -4]],
  secrets: [[8, 12, -8], [-3, 20, -9.6], [34, -4, -11.6]],
  chests: [[-33.4, 20, -10.4], [-4.6, 4, 12.4], [36.2, -4, -6.2], [-14.6, 12, 25]],
  zones: [
    { x: 33, y: 0, z: 30, r: 5, yaw: -.25, pitch: .62, dist: 8.6 },
    { x: 8, y: 12, z: 2, r: 8, pitch: .95, dist: 7.6 },
    { x: -14, y: 25, z: -28, r: 8, h: 6, yaw: 'path', pitch: .9, dist: 7.8 },
    { x: 8, y: 30, z: -22, r: 6, yaw: -.5, pitch: .7, dist: 9.4 }
  ],
  walkFlags: ['locker'],
  find: { id: 'post', name: 'The Lost Mail Tube', at: [-5.4, 4, 14], r: 2, v: 'PICK', p: { at: { x: -5.4, y: 4, z: 14 }, rounds: 2, options: [{ icon: 'heart', right: true }, { icon: 'fork' }, { icon: 'bell' }] } },
  props: ['great copper tank', 'weather vane', 'coiled hose reels', 'cloud bale press', 'barrel cloud cannon', 'brass pressure gauges'],
  mechanic: { id: 'valve_route', family: 'reroute switch' },
  feel: 'wacky', style: 'walkways',                  // a gantry map on purpose (terrain contract: keep)
  art: worksArt
}, { at: [37.2, 0, 30], yaw: -PI / 2 }, { at: [13, 20, -17.8], yaw: 0 });

/* ============================ 23. the lantern locks ============================ */
function locksArt(a) {
  const m = shadow_locks, F = m.floorY, brick = ['#8a4c44', '#74403e', '#9a5a48'], stone = '#c8a878', iron = '#3a4a46', timber = '#5c4030', timberD = '#44301f', jade = '#8affc8', amber = '#ffc25a';
  // a brick pier with courses and a stone coping, only where nothing walks below
  const pier = (x, z, w, top) => {
    const t = mass(a, m, x, z, w, F - 2, top - .7, brick[round(noise(x, z) * 2)], 'brick', .7);
    if (!t) return;
    for (let y = F + 2.6; y < t - .4; y += 6) if (floorOver(m, x, z, w / 2 + .5, y - 3.4) > y + .5) a.box(x, y, z, w + .24, .28, w + .24, stone, 'stone');
  };
  // the chambers: brick walls under every walk, turned into one canal staircase
  for (const [cx, cz, w, d, y] of [[22, 8, 14, 18, 0], [-4, 24, 18, 14, 6], [-24, -2, 16, 18, 12], [26, -24, 14, 12, 6], [34, 32, 10, 10, 12], [-9, 6, 10, 10, 12], [-8, -28, 10, 10, 22]]) {
    for (let x = cx - w / 2 + 1.35; x < cx + w / 2 - .6; x += 2.62) for (let z = cz - d / 2 + 1.35; z < cz + d / 2 - .6; z += 2.62) {
      const rim = x < cx - w / 2 + 2.7 || x > cx + w / 2 - 3.2 || z < cz - d / 2 + 2.7 || z > cz + d / 2 - 3.2;
      if (rim) pier(x, z, 2.66, y);
    }
    // vaulted niches with lamplight in the long faces
    for (const e of [-1, 1]) for (let u = -w / 2 + 3; u <= w / 2 - 3; u += 4.6) {
      const x = cx + u, z = cz + e * (d / 2 + .02);
      if (floorOver(m, x, z + e * .4, 1.3, y - 7) < y || y - F < 8) continue;
      a.box(x, y - 4.2, z, 2.2, 3, .2, '#1c2a2c'); a.box(x, y - 2.5, z, 1.5, .5, .24, '#1c2a2c'); a.box(x, y - 2.1, z + e * .06, 2.8, .35, .3, stone, 'stone');
      a.glow(x, y - 4.6, z + e * .12, .5, .8, .1, amber); a.box(x, y - 5.9, z + e * .1, 2.6, .3, .4, stone, 'stone');
    }
  }
  // lock gates standing in the water, leaves ajar
  const lockGate = (x, z, yaw, top) => {
    const f = frame(a, x, 0, z, yaw), h = top - F;
    for (const e of [-1, 1]) {
      f.box(e * 3.6, top - h / 2, 0, 1.6, h, 2, brick[2], 'brick'); f.box(e * 3.6, top + .3, 0, 2, .6, 2.4, stone, 'stone'); f.glow(e * 3.6, top + 1.2, 0, .55, .8, .55, amber); f.box(e * 3.6, top + 1.75, 0, .8, .2, .8, iron, 'metal');
      for (let i = 0; i < 4; i++) f.box(e * (.4 + i * .76), top - 1.4 - h / 2 + .7, e * 0 + (1.6 - i) * .28, .8, h - 1.4, .5, i % 2 ? timber : timberD, 'wood', 0, e * .34, 0);
      f.box(e * 1.6, top - .9, .25, 3.3, .35, .7, iron, 'metal', 0, e * .34, 0); f.box(e * 2.6, top + .2, 1.4, .3, .3, 3.6, timber, 'wood', 0, -e * .7, 0);
    }
  };
  lockGate(10, 8, PI / 2, -.5); lockGate(12, 40, 0, 4); lockGate(-36, 22, PI / 2, 5); lockGate(-38, -20, PI / 2, 8); lockGate(14, -40, 0, 2);
  // jar barges: the guests' shadows, going out by water
  const fleet = a.group(0, F + .2, 0, (bd, l) => {
    for (const [x, z, yaw] of [[8, 26, .5], [-24, 30, -1.2], [36, -4, .15], [-26, -34, 1.4]]) {
      const c = cos(yaw), n = sin(yaw), put = w => (lx, y, lz, sx, sy, sz, col, kind, rx = 0, ry = 0, rz = 0) => w.box(x + lx * c + lz * n, y, z - lx * n + lz * c, sx, sy, sz, col, kind, rx, ry + yaw, rz), b = put(bd), g = put(l);
      b(0, .3, 0, 3, .7, 8, timberD, 'wood'); b(0, .75, 0, 3.4, .25, 7.4, timber, 'wood'); for (const e of [-1, 1]) b(0, .6, e * 4.3, 2, .7, 1.2, timberD, 'wood', -e * .35);
      for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { const q = -2.6 + i * 1.25; g(e * .7, 1.35, q, .62, .9, .62, i % 3 ? '#4ab8a0' : '#6a5ab8'); b(e * .7, 1.9, q, .72, .2, .72, stone, 'metal'); g(e * .7, 1.3, q + .32, .2, .36, .04, '#10181c'); }
      b(0, 3.4, -3.2, .22, 5, .22, timber, 'wood'); b(0, 5.2, -3.2, 2.2, .14, .14, timber, 'wood'); g(.9, 4.6, -3.2, .5, .7, .5, amber); b(0, 4, -3, 1.9, 2.1, .08, '#6a3a5a', 'cloth');
    }
  });
  a.anim((dt, t) => { fleet.position.y = F + .2 + sin(t * .9) * .14; });
  // the drowned lock: paddle windlasses, mooring posts, a brass periscope or two
  const windlass = (x, y, z, c) => { for (const e of [-1, 1]) a.box(x + e * .55, y + .6, z, .2, 1.2, .5, iron, 'metal'); a.box(x, y + 1, z, 1.3, .16, .16, stone, 'metal'); ring(8, t => a.box(x + .72, y + 1 + sin(t) * .42, z + cos(t) * .42, .12, .16, .16, c, 'metal', t, 0, 0)); };
  for (const [x, y, z, c] of [[16.4, 0, -.4, '#e8485a'], [28.4, 0, -.2, '#ffd23a'], [20.4, 6, -19.2, '#ffd23a'], [-12.2, 6, 30.2, '#8affc8'], [-31.2, 12, 5.6, '#e8485a'], [39.1, 12, 36, '#e8485a']]) windlass(x, y, z, c);
  const post = (x, y, z) => { a.box(x, y + .5, z, .42, 1, .42, timber, 'wood'); a.box(x, y + 1.08, z, .56, .18, .56, stone, 'metal'); a.box(x, y + .72, z, .52, .14, .52, '#d8c8a0', 'cloth'); };
  const lamp = (x, y, z, h = 3) => { a.box(x, y + h / 2, z, .2, h, .2, iron, 'metal'); a.glow(x, y + h + .35, z, .5, .7, .5, jade, 0, PI / 4); a.box(x, y + h + .8, z, .75, .2, .75, iron, 'metal'); a.sparkle(x, y + h, z, .8, ['#f4f0c0'], .5, .1); };
  for (const [x, y, z] of [[28.4, 0, 16.4], [15.6, 0, 16.4], [-12.4, 6, 17.6], [4.4, 6, 30], [-31.4, 12, -10.4], [32.4, 6, -29.4], [38.4, 12, 27.6], [-4.6, 12, 10.4]]) lamp(x, y, z);
  for (const [x, y, z] of [[20, 0, 17.3], [24, 0, 17.3], [-8, 6, 31.3], [0, 6, 31.3], [-32.3, 12, 0], [33.3, 6, -22]]) post(x, y, z);
  for (const [x, y, z] of [[28.6, 0, 4], [-31.6, 12, -4]]) { a.box(x, y + 1.2, z, .26, 2.4, .26, stone, 'metal'); a.box(x - .25, y + 2.5, z, .8, .34, .34, stone, 'metal'); a.glow(x - .68, y + 2.5, z, .06, .22, .22, '#bfe8ff'); a.box(x, y + .15, z, .7, .3, .7, iron, 'metal'); }
  // the lock house: the tower that looks over every chamber, with its green lamp
  const hx = -8, hz = -28;
  for (const e of [-1, 1]) for (const f of [-1, 1]) a.box(hx + e * 4.7, 33.6, hz + f * 4.7, .9, 13, .9, brick[0], 'brick');
  turned(a, hx, hz, 28.6, [[1, 4.6, stone, 'stone'], [8, 3.4, brick[1], 'brick'], [.8, 4.2, stone, 'stone'], [.6, 2.6, iron, 'metal']]);
  for (let i = 0; i < 4; i++) { const t = i * PI / 2; for (const y of [31.5, 35]) { a.glow(hx + sin(t) * 3.45, y, hz + cos(t) * 3.45, .8, 1.3, .14, amber, 0, t); a.box(hx + sin(t) * 3.5, y + .85, hz + cos(t) * 3.5, 1.1, .24, .2, stone, 'stone', 0, t); } }
  turned(a, hx, hz, 39, [[.5, 2.8, stone, 'metal']]);
  ring(8, t => a.box(hx + sin(t) * 2.4, 41, hz + cos(t) * 2.4, .2, 3, .2, iron, 'metal'));
  a.glow(hx, 41, hz, 2.2, 2.6, 2.2, jade, 0, PI / 4); turned(a, hx, hz, 42.6, [[.6, 3.4, '#2a5a58', 'roof'], [.8, 2.5, '#346a66', 'roof'], [.8, 1.6, '#2a5a58', 'roof'], [2.4, .3, stone, 'metal']]);
  const beamG = a.group(hx, 41, hz, (b, l) => { for (const e of [-1, 1]) { l.box(e * 5, 0, 0, 7, .3, .3, '#d8ffe8'); l.box(e * 9.4, 0, 0, 1.6, .7, .7, '#8affc8'); } });
  a.anim((dt, t) => { beamG.rotation.y = t * .45; });
  // inside the lock house: ledgers and a chart table by the walls
  for (const z of [-31.6, -24.4]) { a.box(hx + 3, 22.8, z, 1.8, 1.6, .7, timber, 'wood'); for (let i = 0; i < 4; i++) a.box(hx + 2.4 + i * .42, 23.9, z, .32, .6, .5, ['#8a2a3a', '#2a6a5a', '#c8a85a', '#4a3a7a'][i], 'cloth'); }
  // the drowned bell tower in the middle of the basin
  const bx = -30, bz = -34;
  for (const e of [-1, 1]) for (const f of [-1, 1]) a.box(bx + e * 2.6, 3, bz + f * 2.6, 1.4, 30, 1.4, brick[0], 'brick');
  for (const y of [-4, 6, 17]) a.box(bx, y, bz, 7, .7, 7, stone, 'stone');
  for (let i = 0; i < 5; i++) a.box(bx, 18.6 + i * 1.5, bz, 7.4 - i * 1.4, 1.55, 7.4 - i * 1.4, i % 2 ? '#2a5a58' : '#346a66', 'roof');
  const bell = a.group(bx, 16.6, bz, (b, l) => { [[1.8, 1, -1], [2.4, 1.2, -2], [3, 1, -3], [3.8, .6, -3.7]].forEach(([w, h, y], i) => { b.box(0, y, 0, w, h, w, i % 2 ? '#c89048' : '#b07c3c', 'metal'); b.box(0, y - .01, 0, w * .9, h, w * .9, '#a87434', 'metal', 0, PI / 4, 0); }); l.box(0, -3, 1.55, 1.2, .2, .08, '#ffe08a'); });
  a.anim((dt, t) => { bell.rotation.z = sin(t * 1.1) * .2; });
  // the town beyond the water: dark roofs with one lit window each
  for (let i = 0; i < 34; i++) {
    const t = i / 34 * TAU, r = 60 + noise(i, 3) * 9, x = sin(t) * r, z = cos(t) * r, h = 8 + noise(i, 5) * 20;
    a.far(x, F - 2 + h / 2, z, 7, h, 7, noise(i, 7) > .5 ? '#22363c' : '#2a2c3a', 'brick', 0, t, 0);
    for (let k = 0; k < 2; k++) a.far(x, F - 2 + h + k * 1.6, z, 7.6 - k * 3.8, 1.7, 7.6 - k * 3.8, '#1a2830', 'roof', 0, t, 0);
    if (i % 2) a.glow(x - sin(t) * 3.7, F + h * .6, z - cos(t) * 3.7, 1.1, 1.6, .2, i % 4 === 1 ? amber : jade, 0, t);
  }
  // green lamps afloat, and moths
  for (const [x, z] of [[10, 20], [-20, 36], [36, 16], [-36, 8], [20, -42], [-4, 42], [40, -36], [-14, -40]]) { a.box(x, F + .2, z, 1.6, .4, 1.6, timberD, 'wood'); a.glow(x, F + .9, z, .55, .9, .55, jade); a.box(x, F + 1.45, z, .8, .14, .8, iron, 'metal'); }
  for (const [x, z] of [[20, 24], [-22, -24], [34, 4]]) a.smoke(x, F + .6, z, ['#c8fff0', '#7ac0b0'], 1);
  a.sparkle(0, 6, 0, 24, ['#c8fff0', '#ffe08a'], 3, .25);
  // the floors tell their trade: a chalk map of the canal, a painted giant key, a lock wheel
  const line = (y, pts, col, w = .24) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = hypot(x1 - x0, z1 - z0); paint(a, (x0 + x1) / 2, y, (z0 + z1) / 2, w, l + w * .6, col, Math.atan2(x1 - x0, z1 - z0), i * .0015); } };
  line(0, [[18, 1], [19, 6], [24, 7], [25, 11], [21, 13], [20, 15.5]], '#4ac8c0', .9);
  for (const [x, z] of [[19, 6], [24, 7], [21, 13]]) { paint(a, x, 0, z, 1.7, .4, '#e8d8a8', .5, .012); paint(a, x, 0, z, .4, 1.7, '#e8d8a8', .5, .014); }
  for (let i = 0; i < 7; i++) line(0, [[26.4, 9 + i * .5], [27.6, 9.2 + i * .5]], '#e8e0c8', .1);
  paintRing(a, -4, 6, 24, 3.4, '#e8b850', 30, .5, .006); for (let i = 0; i < 8; i++) paint(a, -4 + sin(i * PI / 4) * 2, 6, 24 + cos(i * PI / 4) * 2, .26, 3, '#e8b850', i * PI / 4, .012 + i * .001); paint(a, -4, 6, 24, 1.4, 1.4, '#3a4a44', PI / 4, .022);
  for (const [x, z] of [[-9, 20], [1, 28]]) paintRing(a, x, 6, z, .9, '#d8c8a0', 16, .24, .004);
  paintRing(a, -27, 12, -6, 2.3, '#d8b070', 22, .7, .006); line(12, [[-25.4, -4.4], [-19.4, 2]], '#d8b070', 1); line(12, [[-21, .3], [-19.6, -1]], '#d8b070', .7); line(12, [[-19.8, 1.6], [-18.4, .3]], '#d8b070', .7);
  for (let i = 0; i < 3; i++) paintRing(a, -30 + noise(i, 3) * 11, 12, -9 + noise(5, i) * 13, .35 + noise(i, i) * .3, '#4a2a30', 9, .08, .002);
  // the brick piers the two stair shafts wind round, with lamp slits
  for (const [x, z, top] of [[-6, -11.8, 14], [15.2, -10.9, 8]]) {
    const t = mass(a, m, x, z, 3.4, F - 2, top, brick[1], 'brick', .7);
    for (let y = -5; t && y < t - 1; y += 3.4) { a.box(x, y + 1.4, z, 3.7, .3, 3.7, stone, 'stone'); a.glow(x, y, z + 1.74, .5, .9, .1, amber); a.glow(x + 1.74, y + 1.7, z, .1, .9, .5, jade); }
  }
  // iron gratings with lock water glinting underneath, stone sluice kerbs across the floors
  const grate = (x, y, z, w, d) => { paint(a, x, y, z, w, d, '#0c2c30', 0, .004); for (let i = -d / 2 + .4; i < d / 2; i += 1.6) paint(a, x + (noise(i, x) - .5) * (w - 1), y, z + i, .9, .1, '#8affc8', 0, .007); for (let i = -w / 2 + .25; i < w / 2; i += .8) paint(a, x + i, y, z, .13, d, '#8a9890', 0, .01); for (const e of [-1, 1]) paint(a, x, y, z + e * d / 2, w + .4, .3, stone, 0, .013); };
  grate(17.4, 0, 9, 2.2, 6); grate(27, 0, 3.4, 2, 5.4); grate(-10.6, 6, 22, 2.4, 5); grate(2.6, 6, 26.6, 2.4, 4.4); grate(-18.6, 12, -8, 2.6, 5); grate(-30, 12, -9, 2.6, 4);
  // boat crane on the low quay, casks on the basin quay, iron capstans on the top one
  { const x = 11.4, z = 7; a.box(x, 3, z, .5, 4.4, .5, timber, 'wood'); beam(a.box, [x, 5, z], [x - 3, 5.6, z], .34, timber, 'wood'); beam(a.box, [x, 3.6, z], [x - 1.8, 5.3, z], .22, iron, 'metal'); beam(a.box, [x - 2.9, 5.5, z], [x - 2.9, 2.6, z], .1, '#d8c8a0', 'cloth'); a.box(x - 2.9, 2, z, 1.3, 1.1, 1.3, timberD, 'wood', 0, .4); a.box(x - 2.9, 2, z, 1.36, .2, 1.36, iron, 'metal', 0, .4); a.glow(x, 5.6, z, .3, .4, .3, jade); }
  for (const x of [-9, -3]) { turned(a, x, 14.2, 6.9, [[.25, .42, iron, 'metal'], [.6, .52, timber, 'wood'], [.25, .42, iron, 'metal']]); a.glow(x, 8.15, 14.2, .24, .24, .24, amber, 0, .785); }
  for (const z of [-6, 0]) { turned(a, -34.8, z, 12.9, [[.3, .55, iron, 'metal'], [.6, .3, timber, 'wood'], [.22, .5, stone, 'metal']]); for (const t of [0, PI / 2]) a.box(-34.8, 13.9, z, 1.6, .14, .14, timberD, 'wood', 0, t + z); }
  for (const [x, y, z] of [[10.9, .9, 4], [10.9, .9, 10], [-10, 6.9, 13.6], [-2, 6.9, 13.6], [-35.3, 12.9, -3]]) post(x, y, z);
  // coiled ropes and crates of empty jars at the edges
  for (const [x, y, z] of [[16.4, 0, 12], [-11.4, 6, 29.6], [-30.6, 12, -9]]) for (let i = 0; i < 3; i++) paintRing(a, x, y, z, .75 - i * .2, '#d8b878', 14, .16, .006 + i * .006);
}

// flights round a brick pier: the height follows the distance walked along the corner points
const climbing = (pts, y0, y1, o) => {
  const run = pts.slice(1).map((q, i) => hypot(q[0] - pts[i][0], q[1] - pts[i][1])), all = run.reduce((n, v) => n + v, 0);
  let gone = 0;
  return stairs(pts.map((q, i) => [q[0], round((y0 + (y1 - y0) * (i ? (gone += run[i - 1]) : 0) / all) * 100) / 100, q[1]]), 3, o);
};
const lever = (flag, x, y, z) => ({ flag, k: 'lever', at: [x, y, z], mode: 'toggle' });

const shadow_locks = finish({
  id: 'shadow_locks', name: 'The Lantern Locks', line: 'The water goes up. Sometimes it takes the floor with it.', arriveName: 'The lock gates',
  theme: { sky: ['#06131c', '#2c5c5a'], fog: [50, 140], sun: '#d8ffe8', light: [.6, .68, .66], air: ['#8affc8', '#ffd27a'], abyss: { type: 'water', colors: ['#04201e', '#0e3e38', '#7ae0b8'] } },
  floorY: -12, cast: 'cathedral',
  palette: { top: '#ae6a50', side: '#733c34', under: '#3a2228', trim: '#d8b070', pattern: 'brick' },
  skins: {
    moss: { top: '#66806e', side: '#4a3438', under: '#2a1e24', trim: '#c8b880', pattern: 'stone' },
    amber: { top: '#bc8a58', side: '#733c34', under: '#3a2228', trim: '#ffd890', pattern: 'brick' },
    slate: { top: '#566a72', side: '#38464e', under: '#202a30', trim: '#b8c8a8', pattern: 'stone' },
    barge: { top: '#8a6444', side: '#553c2a', under: '#2e2016', trim: '#e8c070', pattern: 'wood' }
  },
  flags: ['pa', 'pb', 'pc', 'foot', 'chain'],
  pieces: [
    // the towpath, the long stair down, and the water lift back up
    D(34, 12, 32, 10, 10, { skin: 'moss' }),
    stairs([[37, 12, 27.2], [37, 4, 12], [28.8, 0, 12]], 3, { skin: 'slate', under: 'open' }),
    D(30, 0, 18, 6, 5, { skin: 'slate' }),
    lift(31, 0, 22.4, 4, 4, [0, 12, 0], { speed: 3, shortcut: true, skin: 'barge' }),
    D(31, 12, 26, 4, 3.4, { skin: 'slate' }),
    // the low chamber
    ...oct(22, 0, 8, 14, 18, 2, { skin: 'moss', thick: .8 }),
    D(14.2, .45, 7, 2.8, 12, { skin: 'slate', hold: 'none' }), D(11.9, .9, 7, 2, 8, { skin: 'amber', hold: 'none' }),
    room(31.8, 0, 7, 5.8, 5.4, { h: 3.6, roof: 'flat', skin: 'slate', doors: [{ side: 'w', w: 2.8, when: { flag: 'chain' } }] }),
    // along the top of the lock gate: the narrow way to the middle basin
    stairs([[18, 0, 16.7], [18, 3, 24], [4.4, 6, 19.4]], 2.4, { skin: 'barge', under: 'open' }),
    path([[29.7, 12, 30.9], [17, 9, 34.5], [4.5, 6, 29.6]], 3.2, { skin: 'slate' }),
    ...oct(-4, 6, 24, 18, 14, 2, { thick: .8 }),
    D(-6, 6.45, 16.6, 10, 2.8, { skin: 'slate', hold: 'none' }), D(-6, 6.9, 14.4, 8, 2, { skin: 'amber', hold: 'none' }),
    stairs([[-12.8, 6, 28], [-27, 10, 28], [-27, 11, 17], [-20.3, 12, 5.5]], 3, { skin: 'slate', under: 'open' }),
    ...oct(-24, 12, -3, 16, 20, 2.5, { skin: 'amber', thick: .8 }),
    D(-32.6, 12.45, -3, 2.6, 13, { skin: 'slate', hold: 'none' }), D(-34.6, 12.9, -3, 1.8, 9, { skin: 'moss', hold: 'none' }),
    // the boat gallery, over a gap only a full lock can bridge
    stairs([[24, 0, -.8], [24, 3, -7.2]], 3, { skin: 'slate' }),
    D(24, 3, -9.5, 3.6, 4.9, { skin: 'barge', float: { water: 'gap' }, thick: .5 }),
    stairs([[24, 3, -11.8], [24, 6, -18.2]], 3, { skin: 'slate' }),
    D(26, 6, -24, 14, 12, { skin: 'amber', thick: .8 }),
    // up the outside to the lock house
    stairs([[26, 6, -29.8], [26, 10, -38], [10, 16, -38], [-8, 22, -38], [-8, 22, -32.8]], 3, { skin: 'slate', under: 'open' }),
    stairs([[-20, 12, -12.8], [-20, 15.2, -20.4], [-30, 19, -20.4], [-30, 22, -28.6], [-12.8, 22, -28]], 3, { skin: 'moss', under: 'open' }),
    room(-8, 22, -28, 10, 10, { h: 4, roof: 'gable', skin: 'amber', doors: [{ side: 'n', w: 3.2 }, { side: 'w', w: 3.2 }, { side: 's', w: 3.2 }, { side: 'e', at: 1.4, w: 3 }] }),
    D(0, 22, -27, 6.4, 5, { skin: 'slate' }),
    D(.6, 22, -31.2, 3.4, 3.8, { skin: 'slate' }),
    zip([1.4, 22, -26], [-6, 6, 19], { speed: 12, shortcut: true }),
    zip([2.2, 22, -29], [31.2, 12, 29.2], { speed: 16, shortcut: true }),
    bridge([-7.6, 22, -23.4], [-1.6, 16, -11], { w: 3, sag: .3 }),
    D(-1.6, 16, -9.6, 4, 4, { skin: 'barge' }),
    bridge([-3.4, 16, -8.4], [-9.3, 12, 1.8], { w: 3, sag: .2 }),
    D(-9, 12, 6, 10, 10, { skin: 'moss', thick: .8 }),
    D(-15, 12, 4, 3.4, 3.4, { skin: 'moss' }),
    // under the low chamber: the sluice tunnel and its two spiral stairs
    D(12.6, -6, -2.4, 5.4, 9.6, { skin: 'slate' }),
    D(13, -6, -6, 6, 3.2, { skin: 'slate' }),
    ladder(14.6, 1.2, -6, 0, -PI / 2, { style: 'chain' }),
    room(6, -6, -4, 9, 9, { h: 4, roof: 'cave', skin: 'slate', doors: [{ side: 'w', at: -2.6, w: 3 }, { side: 'e', at: -2, w: 3 }] }),
    D(-1.6, -6, -6.8, 10, 3, { skin: 'slate' }),
    climbing([[-6, -8], [-9.6, -8], [-9.6, -15.6], [-2.4, -15.6], [-2.4, -8], [-9.6, -8], [-9.6, -15.6], [-2.4, -15.6], [-2.4, -8], [-9.6, -8], [-9.6, -12]], -6, 12, { skin: 'slate', under: 'open' }),
    D(-12.6, 12, -13, 11.2, 3.4, { skin: 'amber' }), D(-17.8, 12, -11.4, 2.4, 3, { skin: 'amber' }),
    climbing([[15, -7.2], [19, -7.2], [19, -14.6], [11.4, -14.6], [11.4, -7.2], [19, -7.2], [19, -11]], -6, 6, { skin: 'slate', under: 'open' }),
    D(19, 6, -15.6, 3.4, 9.4, { skin: 'slate' }),
    // the third paddle floats a barge across to the keeper's cache
    D(-14.9, 6, 23, 4, 4, { skin: 'barge', float: { water: 'side' }, thick: .5 }),
    D(-19, 6, 23, 4.4, 4.4, { skin: 'barge' }),
    cover(-5, 22, -31.6, 1.8, .8), cover(-5, 22, -24.4, 1.8, .8),
    cover(11.4, .9, 7, .9, .9, 3), cover(-9, 6.9, 14.2, 1, 1), cover(-3, 6.9, 14.2, 1, 1), cover(-34.8, 12.9, -6, 1, 1), cover(-34.8, 12.9, 0, 1, 1),
    // the lowered footbridge back to the towpath
    path([[-30, 12, 6.6], [-30, 12, 38], [22, 12, 38], [29.6, 12, 34.8]], 3, { skin: 'barge', when: { flag: 'foot', on: true }, shortcut: true })
  ],
  volumes: [
    { k: 'water', id: 'sump', x: 6.4, z: -5, w: 18.8, d: 16, bed: -9, levels: [-4, -7.6], level: { flag: 'pa', secs: 3 } },
    { k: 'water', id: 'gap', x: 24, z: -9.5, w: 7, d: 4.8, bed: -4, levels: [-3, 3], level: { flag: 'pb', secs: 3 } },
    { k: 'water', id: 'side', x: -15.6, z: 23, w: 4.8, d: 5.4, bed: 1, levels: [2, 6], level: { flag: 'pc', secs: 3 } }
  ],
  switches: [
    lever('pa', 17.6, 0, .6), lever('pb', 27.6, 0, .8),
    lever('pc', -11.4, 6, 20.6), lever('pc', -20.2, 6, 24.4),
    lever('foot', -29, 12, 4.2),
    pair('chain', 27.6, 0, 14.8)
  ],
  start: [33, 12, 32], exit: [-11.6, 12, 4.6],
  sites: {
    a: site(22, 0, 8, 14, 18), b: site(-4, 6, 24, 18, 14), c: site(-24, 12, -2, 16, 18), top: site(-8, 22, -28, 10, 10),
    lm: site(-8, 22, -28, 10, 10), hide: site(6, -6, -4, 9, 9), npc: site(31.5, 12, 29.4, 3, 3), s0: site(18, 0, 16.7, 2, 2), s1: site(4.4, 6, 19.4, 2, 2)
  },
  graph: 'a|b > c > top',
  checkpoints: [[33, 12, 32], [22, 0, 8], [-4, 6, 24], [-24, 12, -2], [26, 6, -24], [-8, 22, -28], [-9, 12, 6]],
  secrets: [[.6, 22, -32], [-20.2, 6, 21.8], [32.4, 0, 7]],
  chests: [[31.4, 6, -28], [-5.6, 12, 2.6], [8.4, -6, -5.4], [-10.4, 6, 18.4]],
  zones: [
    { x: 33, y: 12, z: 32, r: 5, yaw: -.35, pitch: .66, dist: 8.6 },
    { x: -8, y: 22, z: -28, r: 6, pitch: 1, dist: 5.6 },
    { x: -8, y: 17, z: -12, r: 9, h: 7, yaw: 'path', pitch: .82, dist: 8 },
    { x: -9, y: 12, z: 6, r: 6, yaw: .5, pitch: .6, dist: 9.6 }
  ],
  find: { id: 'cellar', name: 'The Drowned Cellar Door', at: [8.4, -6, -1.8], r: 1.8, v: 'HIT', p: { targets: [{ x: 9.4, y: -6, z: -1.2 }] } },
  props: ['paddle windlasses', 'jar barges', 'lock gates', 'green lamp lock house', 'brass periscopes', 'drowned bell tower'],
  mechanic: { id: 'lock_chambers', family: 'water level' },
  walkFlags: ['pa', 'pb', 'pc', 'foot', 'chain'],
  art: locksArt
}, { at: [37.2, 12, 32], yaw: -PI / 2 }, { at: [-12, 12, 3.9], yaw: .6 });

/* ============================ 33. the parlour table ============================ */
function tableArt(a) {
  const m = bare(game_table), F = m.floorY, china = '#eef0f8', blue = '#3a62c8', gold = '#e8bc60', silver = '#c8ccdc', sugar = '#fdfbf4', wax = '#f8eed8', cream = '#f0e4cc', red = '#b8485a';
  // the mahogany table, a lace runner and the dark parlour beyond
  for (let i = -5; i <= 5; i++) a.far(i * 8.4, -.85, 0, 8.3, .6, 94, i % 2 ? '#5a2618' : '#68301e', 'wood');
  for (const e of [-1, 1]) { a.far(e * 46.6, -.5, 0, 2.2, 1, 96, '#7a3a22', 'wood'); a.far(0, -.5, e * 47.6, 95, 1, 2.2, '#7a3a22', 'wood'); }
  for (let i = 0; i < 46; i++) { const t = i / 46 * TAU; a.far(sin(t) * 31, .012 + (i % 2) * .004, cos(t) * 30, 2.4, .08, 2.4, cream, 'cloth', 0, t + .785, 0); a.far(sin(t) * 28.5, .02, cos(t) * 27.5, 1.2, .07, 1.2, cream, 'cloth', 0, t, 0); }
  // a turned body that stops short of anything walkable above
  const body = (x, z, slices, base = F) => {
    let y = base;
    for (const [h, r, c, k] of slices) {
      const low = floorOver(m, x, z, r * .92, y - .5), t = min(y + h, low - .9);
      if (t - y > .15) turned(a, x, z, y, [[t - y, r, c, k]]);
      y += h;
    }
  };
  // the teapot: the gallery you cross is its lid
  const px = 11, pz = -14.6;
  body(px, pz, [[1, 4, gold, 'metal'], [1.4, 5.4, china], [2, 6.4, china], [1, 6.7, blue], [4, 7, china], [1.2, 7.1, gold, 'metal'], [4, 6.8, china], [2.4, 6.2, china], [1.2, 5.4, blue], [2.6, 4.6, china], [1, 5.4, gold, 'metal'], [3.6, 6.4, china]]);
  ring(12, (t, i) => { const x = px + sin(t) * 7.05, z = pz + cos(t) * 7.05; if (floorOver(m, x, z, 1, F) < 5) return; a.box(x, .6, z, 1.5, 1.5, .24, blue, 'plain', 0, t, .785); a.box(x, .6, z, .66, .66, .34, china, 'plain', 0, t, .785); });
  for (const [p, q, w] of [[[13, 0, -20], [15, 5, -25.5], 3], [[15, 5, -25.5], [17, 10, -27.5], 2.3], [[17, 10, -27.5], [19.5, 14.6, -28.6], 1.7]]) beam(a.box, p, q, w, china);
  a.box(19.9, 15.4, -28.8, 2.1, .6, 2.1, gold, 'metal', .3, .5); a.smoke(20.3, 16.4, -29, ['#ffffff', '#f0e0e8'], 3);
  for (const [p, q] of [[[5, 12, -13], [1.6, 11, -11]], [[1.6, 11, -11], [1.2, 4, -10.4]], [[1.2, 4, -10.4], [4.6, 1, -12]]]) beam(a.box, p, q, 1.6, china);
  for (const [x, z] of [[21.6, -20.6], [6.4, -7.4]]) { a.box(x, 20.3, z, 1.1, .6, 1.1, gold, 'metal', 0, .785); a.box(x, 20.9, z, .8, .7, .8, china); }
  // stacks of saucers hold up the far corner
  for (let y = F, i = 0; y < 13; y += 1.5, i++) body(16, 23, [[.55, 5.2 + (i % 2) * .5, china], [.35, 6.9 - (i % 3) * .4, i % 2 ? blue : '#d8486a'], [.6, 3.8, china]], y);
  // the napkin, folded into a mountain under the start
  for (let y = F, i = 0; y < 6.8; y += 1.9, i++) body(-34, 30, [[1.9, 6.6 - i * .4, i % 2 ? red : '#e8dcc8', 'cloth']], y);
  // the board's own block of books, the lamp under the shade and the sugar bowl
  for (const [x, z, w, d, top, c] of [[-18, 6, 14, 13, 7.1, '#3a5a8a'], [24.5, -8, 7, 7, 13.1, '#6a3a5a']]) {
    for (let y = F, i = 0; y < top - .2; y += 2.2, i++) {
      if (floorOver(m, x, z, w / 2, y - .5) < y + 3) break;
      const h = min(2.2, top - y);
      a.box(x + (i % 2) * .5 - .25, y + h / 2, z, w - (i % 3), h - .12, d - (i % 2), [c, '#8a2a3a', '#3c6a3c', '#8a6a2a'][i % 4], 'cloth');
      a.box(x + (i % 2) * .5 - .25, y + h / 2, z, w - (i % 3) - .5, h - .6, d - (i % 2) + .12, cream, 'plain');
    }
  }
  body(-12, -30, [[1.2, 6.6, '#c89a44', 'metal'], [2, 4, '#8a6424', 'metal'], [6, 1.6, '#c89a44', 'metal'], [2, 2.6, '#ffe8a0', 'metal'], [10, 1.3, '#c89a44', 'metal'], [2, 2.4, '#d8aa50', 'metal'], [7, 1.1, '#c89a44', 'metal']]);
  ring(14, (t, i) => { for (const [r, y, c] of [[6.9, 23.2, '#d8603a'], [6.3, 24.4, '#f0904a']]) { const x = -12 + sin(t) * r, z = -30 + cos(t) * r; if (floorOver(m, x, z, 1.3, y - 1) < y + 1.6) continue; a.box(x, y, z, 2.8, 1.4, .3, i % 2 ? c : '#c84a2a', 'cloth', -.5, t); } });
  a.glow(-12, 22.4, -30, 4, 1, 4, '#ffd27a', 0, PI / 4);
  body(-32, -24, [[1, 4, china], [2, 5.4, china], [1, 6, blue], [4, 7.4, china], [4, 8.4, china], [1, 8.8, gold, 'metal'], [6, 8.2, china]]);
  for (let i = 0; i < 22; i++) { const t = i / 22 * TAU, r = 7 + noise(i, 2) * 1.5, x = -32 + sin(t) * r, z = -24 + cos(t) * r, s = 1.2 + noise(i, 4); if (floorOver(m, x, z, s * .8, 11) < 16.6) continue; a.box(x, 13.3 + noise(i, 7) * .4, z, s, s, s, sugar, 'snow', noise(i, 1) * .4, noise(i, 3) * 3, noise(i, 5) * .4); }
  // the far candlesticks, tall as towers
  const candle = (x, z, top) => {
    turned(a, x, z, F, [[.8, 3.4, '#c89a44', 'metal'], [.7, 2.3, '#8a6424', 'metal'], [4, .9, '#d8aa50', 'metal'], [.8, 2, '#c89a44', 'metal']], true);
    turned(a, x, z, F + 6.3, [[top - F - 6.3, 1.15, wax], [.5, 1.3, wax]], true);
    for (const [dx, l] of [[1.1, 2.2], [-1.05, 4], [.35, 1.3]]) a.far(x + dx, top - l / 2, z + (dx === .35 ? 1.1 : 0), .5, l, .5, wax);
    a.far(x, top + .9, z, .2, .9, .2, '#3a2a1a'); a.glow(x, top + 2, z, .9, 1.7, .9, '#ffb347', 0, PI / 4); a.glow(x, top + 1.8, z + .5, .4, .8, .1, '#fff6c8'); a.fire(x, top + 1.4, z, ['#ffb347', '#ff7a3d'], 1.8);
  };
  candle(-43, 4, 27); candle(38, -36, 36); candle(-2, -42, 33); candle(36, 36, 21); candle(-22, 40, 13);
  // the unfinished board: squares and abandoned pieces
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) paint(a, -23.4 + i * 1.8, 8, .6 + j * 1.8, 1.7, 1.7, '#2a5a3a', 0, .002);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (!((i + j) % 2)) paint(a, -23.4 + i * 1.8, 8, .6 + j * 1.8, 1.7, 1.7, '#e8dcb0', 0, .001);
  const meeple = (x, y, z, c, s = 1) => { a.box(x, y + .4 * s, z, 1.5 * s, .8 * s, 1.1 * s, c, 'wood'); a.box(x, y + 1.2 * s, z, .9 * s, .9 * s, .9 * s, c, 'wood'); a.box(x, y + 1.3 * s, z, 2.1 * s, .5 * s, .7 * s, c, 'wood'); a.box(x, y + 2.1 * s, z, 1 * s, .9 * s, .9 * s, c, 'wood', 0, .785); };
  for (const [x, y, z, c, q] of [[-25, 8, -.8, '#d8486a', 1], [-11, 8, -.8, '#e8c040', .9], [-24.8, 8, 12.6, '#4a9ae8', .8], [23.2, 14, 25.2, '#3aa85a', 1], [9, 14, 17.4, '#d8486a', .8], [7, 20, -20.4, '#4a9ae8', 1]]) meeple(x, y, z, c, q);
  // tumbled dice the height of a goblin, and the sand timer that stopped
  for (const [x, y, z, ry] of [[-38, 0, 12, .4], [30, 0, 10, 1.1], [-4, 0, 24, .2], [30, 0, -28, .7]]) { a.box(x, y + 2.2, z, 4.4, 4.4, 4.4, china, 'bone', 0, ry); for (const [u, v] of [[-1, -1], [0, 0], [1, 1], [-1, 1], [1, -1]]) a.box(x + u * cos(ry) + v * sin(ry), y + 4.43, z - u * sin(ry) + v * cos(ry), .7, .1, .7, red, 'plain', 0, ry); }
  { const x = -40, z = -8; for (const y of [F + .4, F + 12]) a.box(x, y, z, 6, .8, 6, '#8a5a2a', 'wood'); for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) a.box(x + dx, F + 6.2, z + dz, .6, 11, .6, '#c8a85a', 'metal'); for (let i = 0; i < 5; i++) { const w = 4 - i * .7; a.box(x, F + 5.6 - i * 1.0, z, w, 1, w, '#e8c070', 'sand'); a.box(x, F + 6.8 + i, z, w, .12, w, '#bfe8ff'); } }
  // teaspoons under the spoon bridges, cake forks along the edges, spilled sugar
  for (const [x, y, z, ry] of [[-20, 6.4, 33, PI / 2 - .1], [0, 9.6, 32.4, PI / 2], [-18, 12.4, -22, PI / 2]]) { const f = frame(a, x, y, z, ry); f.box(0, 0, 0, .7, .3, 12, silver, 'metal'); f.box(0, .02, 7.4, 2.8, .5, 3.4, silver, 'metal'); f.box(0, .3, 7.4, 2, .14, 2.4, '#8a90a8', 'metal'); }
  for (const [x, y, z, ry, n] of [[-26.6, 8, 2, 0, 6], [24.8, 14, 17, 0, 6], [4.4, 20, -15, 0, 4]]) for (let i = 0; i < n; i++) {
    const f = frame(a, x, y, z + i * 2.2, ry); f.box(0, .5, 0, .18, 1.4, .3, silver, 'metal'); f.box(0, 1.3, 0, .18, .3, .9, silver, 'metal'); for (const q of [-.34, 0, .34]) f.box(0, 1.75, q, .16, .65, .16, silver, 'metal');
  }
  for (let i = 0; i < 60; i++) { const x = -36 + noise(i, 8) * 72, z = -34 + noise(8, i) * 70; a.box(x, .2, z, .4, .4, .4, sugar, 'snow', 0, i); }
  // wax drips on the landing rests, crumbs on the cloth and a flower fallen from a vase
  for (const [x, y, z] of [[-10, 11, 34], [10, 23, -32], [-7.5, 17, -21]]) for (let i = 0; i < 5; i++) paint(a, x + (noise(i, x) - .5) * 3.4, y, z + (noise(z, i) - .5) * 3, .5 + noise(i, i) * .6, .4 + noise(i, 2) * .5, wax, i, .004 + i * .001);
  for (let i = 0; i < 14; i++) paint(a, -8 + noise(i, 1) * 10, 8, -4 + noise(1, i) * 12, .2, .16, '#e8c080', i * 1.3, .01);
  // embroidery along the cloth
  for (const [x, y, z, w, d] of [[-26, 8, 19, 9.6, 11.8], [-3, 8, 2, 11.6, 13.6]]) { for (let i = -w / 2 + .5; i < w / 2; i += 1) for (const e of [-1, 1]) paint(a, x + i, y, z + e * (d / 2 - .6), .5, .5, red, .785, .016); for (let i = -d / 2 + 1.5; i < d / 2 - 1; i += 1) for (const e of [-1, 1]) paint(a, x + e * (w / 2 - .6), y, z + i, .5, .5, red, .785, .018); }
  // the lid: a blue willow wheel; the saucer: a painted flower with a brown tea ring
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU, x = 14 + sin(t) * 6.4, z = -14 + cos(t) * 6.4; paint(a, x, 20, z, 1.1, 3.4, blue, t, .004 + (i % 2) * .002); paint(a, x, 20, z, .5, 2.2, china, t, .008); paint(a, 14 + sin(t + .26) * 8.6, 20, -14 + cos(t + .26) * 8.6, .9, .9, blue, t + PI / 4, .01); }
  paintRing(a, 14, 20, -14, 9.6, blue, 44, .5, .006); paintRing(a, 14, 20, -14, 3.6, gold, 26, .34, .012); paint(a, 14, 20, -14, 2.2, 2.2, blue, PI / 4, .014);
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; for (const [r, w, d, c, l] of [[3.4, 2.4, 3.2, '#d8486a', .004], [3.6, 1.2, 1.8, '#f4a0b0', .008]]) paint(a, 16 + sin(t) * r, 14, 22 + cos(t) * r, w, d, c, t, l + (i % 2) * .002); paint(a, 16 + sin(t + .39) * 5.6, 14, 22 + cos(t + .39) * 5.6, .8, 2, '#3aa85a', t + .39, .012); }
  paint(a, 16, 14, 22, 2.6, 2.6, gold, 0, .016); paint(a, 16, 14, 22, 2.6, 2.6, gold, PI / 4, .018);
  paintRing(a, 16, 14, 22, 7.4, '#a86a3a', 40, .22, .006); paintRing(a, 16, 14, 22, 8.5, blue, 44, .46, .006);
  // the knob on the lid, a teacup you could bathe in, and the sugar tongs
  turned(a, 4.6, -8.4, 20.45, [[.4, .8, gold, 'metal'], [.6, .45, gold, 'metal'], [.9, 1.05, china], [.4, .8, blue], [.3, .35, gold, 'metal']]);
  turned(a, 27.6, 25.4, F + 20.4, [[.3, 1.9, china], [.4, 1, china], [1.6, 2.2, china], [.3, 2.35, blue], [.7, 2.3, china], [.12, 2, '#a86a3a']]);
  turned(a, 27.6, 25.4, F, [[20.2, .7, wax], [.4, 2.9, gold, 'metal']]);
  for (const e of [-1, 1]) beam(a.box, [27.6, 14.9 + .1, 19.4], [27.6 + e * .9, 17.6, 20.2], .18, silver, 'metal');
  for (const [x, y, z] of [[25, 14.45, 21.4], [28, 14.9, 18.8], [-29.6, 8.9, 1]]) a.box(x, y + .4, z, .8, .8, .8, sugar, 'snow', 0, x);
  paint(a, -12, 26, -30, 4.4, 4.4, gold, 0, .004); paint(a, -12, 26, -30, 3.4, 3.4, '#8a2a3a', 0, .006); paint(a, -12, 26, -30, 1.2, 1.2, gold, .785, .008);
  for (let i = 0; i < 3; i++) paintRing(a, 16, 14, 22, 5.4 - i * 1.8, i % 2 ? china : blue, 34 - i * 8, .35, .006);
  a.sparkle(0, 14, 0, 30, ['#ffe8c0', '#ffd27a'], 3, .2);
}

const tucked = (x, z, w, d, o) => D(x, 8, z, w, d, { skin: 'linen', hold: 'none', thick: .6, ...o });

const game_table = finish({
  id: 'game_table', name: 'The Parlour Table', line: 'The cloth keeps being tugged. Mind your feet.', arriveName: 'The box lid',
  theme: { sky: ['#2a0c1c', '#c8704c'], fog: [58, 160], sun: '#ffdca0', light: [.96, .82, .68], air: ['#ffe8c0', '#ffd27a'], abyss: { type: 'dark', colors: ['#1c0a08', '#3c1810', '#ffc86a'] } },
  floorY: -7, cast: 'toybox',
  palette: { top: '#4a7a52', side: '#6a3424', under: '#3e1c14', trim: '#e8bc60', pattern: 'cloth' },
  skins: {
    sugar: { top: '#fdfbf4', side: '#e8dcc8', under: '#b4a488', trim: '#ffffff', pattern: 'snow' },
    book: { top: '#8a3a4a', side: '#e8dcc0', under: '#3a2a4a', trim: '#e8bc60', pattern: 'cloth' },
    lace: { top: '#b8485a', side: '#8a3040', under: '#54202c', trim: '#f0e4cc', pattern: 'cloth' },
    felt: { top: '#3c7c52', side: '#7a3c28', under: '#46201a', trim: '#f0c868', pattern: 'cloth' },
    china: { top: '#e4e8f4', side: '#b0bcdc', under: '#6a7ab0', trim: '#3a62c8', pattern: 'plain' },
    silver: { top: '#c0c4d4', side: '#8a90a8', under: '#565c74', trim: '#ffffff', pattern: 'metal' },
    gold: { top: '#c89a44', side: '#8a6424', under: '#503a12', trim: '#ffe8a0', pattern: 'metal' },
    linen: { top: '#e8dcc4', side: '#c8b898', under: '#8a7a68', trim: '#b8485a', pattern: 'cloth' },
    wood: { top: '#a8703c', side: '#74461e', under: '#48280e', trim: '#f0c868', pattern: 'wood' },
    rose: { top: '#c8687c', side: '#8a3a4c', under: '#54202c', trim: '#ffe0d0', pattern: 'cloth' }
  },
  flags: ['lid'],
  pieces: [
    D(-34, 8, 30, 10, 10, { skin: 'rose', thick: .8 }),
    // the tablecloth: it slides one way, rests, and slides back
    tucked(-26, 19, 10, 12.4, { belt: { v: [1.5, 0], period: 10 } }),
    D(-18, 8, 6, 16, 16, { skin: 'felt', thick: .8 }),
    // the board's own box lids, left stacked beside it
    D(-27, 8.45, 3.6, 2.8, 10, { skin: 'rose', hold: 'none' }), D(-29.4, 8.9, 2.6, 2.4, 6, { skin: 'wood', hold: 'none' }),
    tucked(-3, 2, 12, 14, { belt: { v: [0, 1.5], period: 10, phase: 5 } }),
    tucked(-9.5, -1, 1.2, 8), tucked(-9.5, 8, 1.2, 2),
    // spoon bridges along the near edge, from the napkin to the saucers
    bridge([-29.2, 8, 32], [-12.4, 11, 34], { w: 2.6, sag: .3, skin: 'silver' }),
    D(-10, 11, 34, 5.2, 4.6, { skin: 'china' }),
    bridge([-7.6, 11, 32.8], [8.2, 14, 32.8], { w: 2.6, sag: .3, skin: 'silver' }),
    D(10.6, 14, 31.6, 5, 5.6, { skin: 'china' }),
    // sugar steps up to the saucer stack
    stairs([[-10.2, 8, 11.6], [-3, 11, 11.6], [-3, 11, 22], [7, 14, 22]], 3, { skin: 'linen', under: 'open' }),
    // B: the great saucer, round, with two sugar cubes stacked over its rim
    disc(16, 14, 22, 9.2, { skin: 'china', thick: .8 }),
    D(25.4, 14.45, 20.6, 3, 3.2, { skin: 'sugar', hold: 'none' }), D(27.6, 14.9, 19.4, 2.4, 2.6, { skin: 'sugar', hold: 'none' }),
    // the long ramp of the cake knife up to the teapot lid
    path([[20, 14, 15.4], [20, 14, 12.8], [20, 20, -5.4], [17, 20, -10]], 4, { skin: 'silver' }),
    // C: the teapot's lid, round, with its gold knob to clamber on
    disc(14, 20, -14, 10.3, { skin: 'china', thick: .8 }),
    disc(5.4, 20.45, -9, 2.2, { skin: 'gold', hold: 'none' }),
    // the table's edge, a ladder below the lid
    D(24, 14, -8, 10, 10, { skin: 'wood', thick: .8 }),
    ladder(23.4, -9, 14, 20, PI / 2, { style: 'ladder' }),
    bridge([24.2, 14, -3.2], [24, 14, 16.6], { w: 2.4, sag: .25, skin: 'wood' }),
    D(23.4, 14, 17.6, 2.6, 3, { skin: 'wood', hold: 'none' }),
    // under the cloth
    ladder(-9.6, 4, 0, 8, PI / 2, { style: 'rope' }),
    D(-8.4, 0, 4, 3.4, 4, { skin: 'wood' }),
    room(-2, 0, 2, 10, 9, { h: 3.6, roof: 'flat', skin: 'wood', doors: [{ side: 'w', at: 2, w: 3 }, { side: 'e', at: 2.4, w: 2.8 }] }),
    D(4.6, 0, 5, 4, 3.4, { skin: 'wood' }),
    // books stacked into a stair up to the saucer
    stairs([[6, 0, 6], [6, 1.4, 10], [14.4, 4.6, 10], [14.4, 7.8, 1.6], [6, 11, 1.6], [6, 14, 10], [10.4, 14, 11.8]], 3, { skin: 'book', under: 'open' }),
    D(11, 14, 13.4, 4.4, 5.6, { skin: 'china' }),
    // to the sugar bowl, and the candle bridges to the lid
    path([[-22, 8, -1.8], [-22, 11, -10.8], [-33, 14, -14], [-33, 14, -18.2]], 3.6, { skin: 'linen' }),
    D(-32, 14, -24, 12, 12, { skin: 'china', thick: .8 }),
    bridge([-26.2, 14, -22], [-10, 17, -22], { w: 2.6, sag: .4, skin: 'gold' }),
    D(-7.5, 17, -21, 5.2, 5, { skin: 'gold' }),
    bridge([-5.2, 17, -19], [5.2, 20, -18], { w: 2.6, sag: .3, skin: 'gold' }),
    // up to the lamp shade, by the back stairs or the fork bridges
    stairs([[-32, 14, -29.8], [-32, 20.4, -42], [-20, 25.6, -42], [-20, 26, -30], [-16.8, 26, -30]], 3, { skin: 'wood', under: 'open' }),
    bridge([10, 20, -23.4], [10, 23, -30], { w: 3, sag: .15, skin: 'silver' }),
    D(10, 23, -32, 5, 4.6, { skin: 'china' }),
    bridge([7.7, 23, -31], [-7.2, 26, -31], { w: 2.6, sag: .3, skin: 'silver' }),
    D(-12, 26, -30, 10, 10, { skin: 'rose', thick: .8 }),
    zip([-15, 26, -27], [-33.6, 8, 27], { speed: 18, shortcut: true }),
    // the abandoned game pieces and lid knobs are solid
    cover(-25, 8, -.8, 1.6, 1.2), cover(-11, 8, -.8, 1.4, 1.1), cover(-24.8, 8, 12.6, 1.3, 1), cover(23.2, 14, 25.2, 1.6, 1.3), cover(9, 14, 17.4, 1.3, 1), cover(7, 20, -20.4, 1.6, 1.2), cover(6.4, 20, -7.4, 1.1, 1.1), cover(21.6, 20, -20.6, 1.1, 1.1),
    // ways up off the cloth: a sprung spoon to the saucer and a knotted napkin up to the board
    { k: 'pad', x: 2, y: 0, z: 26, to: [12, 14, 23], h: 3 },
    ladder(-26.6, 6, 0, 8, -PI / 2, { style: 'rope' }),
    // behind the lid knob; a lidded cup by the sugar
    D(19, 20, -23.4, 4, 4, { skin: 'china' }),
    room(-35.4, 14, -23.2, 5.2, 5.6, { h: 3.6, roof: 'dome', skin: 'china', doors: [{ side: 's', at: 0, w: 2.6, when: { flag: 'lid' } }] })
  ],
  switches: [pair('lid', -28, 14, -19.6)],
  gates: [
    { id: 'g1', x: -7.5, y: 17, z: -20.6, w: 4.6, yaw: PI / 2, needs: ['a', 'b'] },
    { id: 'g2', x: 20, y: 20, z: -6, w: 4.4, yaw: 0, needs: ['a', 'b'] }
  ],
  start: [-33, 8, 30], exit: [25.8, 14, -8],
  sites: {
    a: site(-18, 8, 6, 16, 16), b: site(16, 14, 22, 16, 14), c: site(14, 20, -14, 18, 16), top: site(-12, 26, -30, 10, 10),
    lm: site(14, 20, -14, 18, 16), hide: site(-2, 0, 2, 10, 9), npc: site(-31, 8, 27.6, 3, 3), s0: site(-26.2, 14, -22, 2, 2), s1: site(-10, 17, -22, 2, 2)
  },
  graph: 'a+b > c > top',
  checkpoints: [[-33, 8, 30], [-18, 8, 6], [16, 14, 22], [14, 20, -14], [-30, 14, -22], [-12, 26, -30], [-2, 0, 2], [26, 14, -8]],
  secrets: [[19, 20, -24.4], [1.6, 0, -1], [-35.4, 14, -23.2]],
  chests: [[-28, 14, -28], [1.4, 0, 4.6], [20.4, 14, 28.6], [27.6, 14, -11.6]],
  zones: [
    { x: -33, y: 8, z: 30, r: 5, yaw: .35, pitch: .62, dist: 8.6 },
    { x: 20, y: 17, z: 5, r: 9, h: 4, pitch: .72, dist: 8.6 },
    { x: -26, y: 22, z: -40, r: 9, h: 6, yaw: 'path', pitch: .9, dist: 7.8 },
    { x: -12, y: 26, z: -30, r: 6, yaw: -.7, pitch: .68, dist: 9.6 }
  ],
  walkFlags: ['lid'],
  find: { id: 'cup', name: 'The Guest’s Teacup, 1724', at: [-5, 0, -.6], r: 1.8, v: 'HIT', p: { targets: [{ x: -5.6, y: 0, z: -1.2 }] } },
  props: ['china teacups', 'sugar lumps', 'cake fork railings', 'candlestick towers', 'abandoned game pieces', 'stopped sand timer'],
  mechanic: { id: 'cloth_drag', family: 'belt' },
  art: tableArt
}, { at: [-37.2, 8, 30], yaw: PI / 2 }, { at: [27, 14, -8], yaw: -PI / 2 });
// the tabletop is ground to roam between the crockery, which stands on it as solid as hills
// not a bare floor: round lace placemats, overlapping, with the dark table showing between them
const MATS = [[-27, 21, 9], [-26, 7, 5], [-9, 4, 8], [11, 25, 9], [2, -12, 7]];
ground(game_table, { y: 0, skin: 'lace', inside: (x, z) => MATS.some(([u, v, r]) => hypot(x - u, z - v) < r) });
game_table.pieces.push(...[[11, -14.6, 12], [16, 23, 12.4], [-34, 30, 11], [-12, -30, 11], [-32, -24, 15.6], [-43, 4, 6], [38, -36, 6], [-2, -42, 6], [36, 36, 6], [-22, 40, 6]]
  .map(([x, z, w]) => ({ ...cover(x, 0, z, w, w, 3), land: true })),
  ...[[-18, 6, 14, 13], [24.5, -8, 7.5, 7.5], [-38, 12, 4.6, 4.6], [30, 10, 4.6, 4.6], [-4, 24, 4.6, 4.6], [30, -28, 4.6, 4.6], [-40, -8, 6, 6]].map(([x, z, w, d]) => ({ ...cover(x, 0, z, w, d, 3), land: true })));

/* ============================ 43. the frozen charge ============================ */
function chargeArt(a) {
  const m = bare(frozen_charge), F = m.floorY, ice = '#86bce8', iceD = '#5a8cc8', iceL = '#d8f0ff', snow = '#f4f8ff', wood = '#7a5438', iron = '#4a5468', blue = '#2a4ab8', red = '#c8283a';
  const rot = (x, y, z, w, h, d, c, k, rx, ry, rz) => { if (floorOver(m, x, z, max(w, d) / 2, y - h / 2 - 3.3) > y + h / 2 + .25) a.box(x, y, z, w, h, d, c, k, rx, ry, rz); };
  // a great limb of ice from p to q, thinned where someone walks above
  const limb = (p, q, t, c, k = 'snow') => {
    const n = max(1, Math.ceil(hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / (t * .55)));
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, z = p[2] + (q[2] - p[2]) * u;
      const low = floorOver(m, x, z, t / 2, y - t / 2 - 3.2), top = min(y + t / 2, low - .8), bot = y - t / 2;
      if (top - bot > .5) a.box(x, (top + bot) / 2 - (i % 2) * .02, z, t - (i % 2) * .08, top - bot, t - (i % 3) * .06, c, k, 0, u * .2, 0);
    }
  };
  // the snow field and its drifts
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) a.far(x * 9, F - .8, z * 9, 9, 1.4, 9, (x + z) % 2 ? '#c8dcf4' : '#dceaff', 'snow');
  // the rocky hills the camps stand on
  const hill = (cx, cz, rx, rz, top) => {
    for (let x = cx - rx + 1.5; x < cx + rx; x += 3) for (let z = cz - rz + 1.5; z < cz + rz; z += 3) {
      const low = floorOver(m, x, z, 1.7, F + 1), t = min(top, low) - .7 - noise(x, z) * (low > top + 3 ? 1.6 : 0);
      if (t - F < .5) continue;
      a.box(x, (F + t) / 2, z, 3.02, t - F, 3.02, noise(z, x) > .5 ? '#7a88a8' : '#6a7898', 'stone');
      a.box(x, t + .12, z, 3.08, .28, 3.08, snow, 'snow');
    }
  };
  hill(-28, 10, 9, 9, 4); hill(28, 10, 9, 9, 4); hill(-30, -28, 7.5, 7.5, 10); hill(32, -30, 6, 6, 8); hill(0, 36, 7.5, 5, 4);
  // the rearing horse of ice: you stand on its saddle and its brow
  for (const e of [-1, 1]) {
    limb([e * 6.6, F, -13], [e * 7.2, 2, -10.4], 3.2, iceD); limb([e * 7.2, 2, -10.4], [e * 6, 12.4, -14.6], 4, ice);                 // hind legs
    a.box(e * 6.6, F + .9, -13, 4.2, 2, 4.2, iron, 'metal');
  }
  for (let i = 0; i < 9; i++) { const t = i / 8, y = 9 + t * 4.4, z = -12.5 - t * 12; for (const [dx, w] of [[-3.6, 6], [3.6, 6], [0, 6]]) rot(dx, y - (dx ? .5 : 0), z, w + .4, 6.6 - (dx ? 1.4 : 0), 3, i % 2 ? ice : '#7cb0e0', 'snow', .34, 0, 0); }
  limb([-5, 11, -23], [-13.6, 13.4, -20], 3, ice); limb([-13.6, 13.4, -20], [-14.6, 5, -18], 2.5, iceD); a.box(-14.6, 4, -18, 3.2, 1.6, 3.2, iron, 'metal', .3);   // one foreleg kicks
  limb([5, 11, -23], [13.6, 15.4, -17], 3, ice); limb([13.6, 15.4, -17], [15, 8, -13], 2.5, iceD); a.box(15, 7, -12.8, 3.2, 1.6, 3.2, iron, 'metal', -.3);
  limb([-1.6, 11, -24], [-5.2, 20, -31], 4.6, ice); limb([-5.2, 18, -31], [-4.4, 22.4, -37], 4.4, ice);                              // the neck
  for (let i = 0; i < 9; i++) { const t = i / 8, x = -3.8 - t * 4.2 + t * t * 2.4, y = 14.6 + t * 9, z = -25 - t * 11; rot(x - 2.2, y, z, 1.1, 3.6 - (i % 2), 2, iceL, 'fur', 0, 0, .5 + (i % 3) * .1); }
  // the head, turned in profile behind the brow you stand on: it looks west, huge against the sky
  const hz = -45, slab = (x, y, z, w, h, d, c, k = 'snow', rz = 0) => a.far(x, y, z, w, h, d, c, k, 0, 0, rz);
  for (let i = 0; i < 8; i++) { const t = i / 7; slab(-3 + t * 3.4, 18 + t * 17, -39.5 - t * 5.5, 8.6 - t * 2, 3.4, 4.4, i % 2 ? ice : '#7cb0e0'); }         // neck up to the skull
  slab(-1.5, 36, hz, 9, 9.6, 5.4, ice); slab(-1.5, 36, hz + .4, 7.4, 11, 4.4, ice);                                   // skull
  for (const [x, y, w, h] of [[-6.8, 34, 5, 8], [-10.4, 32, 4.6, 6.6], [-13.6, 30.4, 3.8, 6], [-16, 29.6, 2.4, 5]]) slab(x, y, hz, w, h, 4.8, '#7cb0e0', 'snow', .34);
  slab(-11.6, 26.6, hz, 8.6, 1.8, 3.8, iceD, 'snow', .42);                                                              // jaw
  slab(-12, 28.4, hz + 2.3, 8, .5, .4, '#2a4a7a', 'plain', .4); slab(-15.2, 31.2, hz + 2.5, 1.3, 1.7, .4, '#1c3054', 'plain', .4);      // mouth and nostril
  slab(-3.6, 38, hz + 2.8, 3.6, 2.6, .4, '#24406c', 'plain', .2); a.glow(-3.8, 37.9, hz + 3.15, 1.9, 1.3, .1, '#8affff', 0, 0, .2); a.glow(-4.3, 38.2, hz + 3.24, .5, .5, .05, '#ffffff');
  slab(-3.4, 39.9, hz + 2.8, 4.6, 1, .8, iceL, 'fur', .25);
  for (const [x, z, r] of [[.4, hz + 1.6, -.15], [2.8, hz - 1.4, -.5]]) { slab(x, 43, z, 2, 4.6, 1.4, ice, 'snow', r); slab(x - sin(r) * 2.6, 45.9, z, 1.1, 2, 1, ice, 'snow', r); slab(x - sin(r) * .4, 42.8, z + .75, .8, 3, .2, iceD, 'plain', r); }
  for (let i = 0; i < 11; i++) slab(3.8 + sin(i * .5) * 1.2 - i * .12, 41 - i * 1.9, hz + 1 - i * .02, 2.6 + (i % 3) * .9, 2.4, 2.2, i % 2 ? snow : iceL, 'fur', -.5 - (i % 3) * .2);    // mane
  for (let i = 0; i < 4; i++) slab(-2.6 - i * 1.2, 41.6 - i * .7, hz + 2, 1.4, 3 - i * .4, 1.4, snow, 'fur', .7 + i * .2);       // forelock
  beam(a.far, [-10.6, 36, hz + 2.6], [-9.4, 27.6, hz + 2.6], .6, red, 'cloth'); beam(a.far, [-10.4, 35.6, hz + 2.7], [1.6, 39.4, hz + 3], .5, red, 'cloth'); beam(a.far, [-9.6, 28, hz + 2.7], [2, 24, -40], .34, red, 'cloth');
  slab(-10.1, 31.8, hz + 2.9, 1, 1, .3, '#ffd23a', 'metal', .785);
  a.smoke(-17.4, 29, hz + 2, ['#ffffff', '#c8e8ff'], 2);
  for (let i = 0; i < 8; i++) rot(1 + i * .5, 12.6 - i * i * .24, -9 + i * 1.15, 2.6 - i * .2, 3.4 - i * .1, 1.5, i % 2 ? iceL : snow, 'fur', -.6 - i * .08, 0, 0);       // tail
  for (const e of [-1, 1]) { a.box(e * 9.15, 13.6, -18, .24, 3.6, 8.4, red, 'cloth'); a.box(e * 9.3, 11.6, -18, .2, .5, 8.6, '#ffd23a', 'metal'); for (let k = 0; k < 6; k++) a.box(e * 9.3, 11, -21.5 + k * 1.4, .18, .8, .5, '#ffd23a', 'cloth'); a.box(e * 9.3, 13.8, -18, .2, 1.6, 1.6, '#ffd23a', 'metal', .785); }
  // soldiers caught mid-swing, round the edges of the camps
  const soldier = (x, y, z, yaw, coat) => {
    const f = frame(a, x, y, z, yaw);
    for (const e of [-1, 1]) { f.box(e * .24, .35, e * .2, .34, .7, .4, iceD, 'snow'); f.box(e * .58, 1.3, .1, .24, .8, .3, ice, 'snow', -.6 - e * .5, 0, e * .25); }
    f.box(0, 1.2, 0, .9, 1, .6, coat, 'cloth'); f.box(0, 1.2, .31, .8, .14, .02, '#ffd23a'); f.box(0, 2, 0, .68, .6, .6, ice, 'snow'); f.box(0, 2.45, 0, .8, .34, .72, iceD, 'metal'); f.box(0, 2.78, 0, .2, .34, .5, coat, 'fur');
    f.box(.82, 2.3, .55, .12, 2.1, .2, iceL, 'metal', .8, 0, -.2); f.box(-.7, 1.2, .5, .8, 1, .16, '#c8d8e8', 'metal');
    for (const e of [-1, 1]) f.glow(e * .16, 2.04, .31, .12, .09, .02, '#2a3a6a');
  };
  for (const [x, z, yaw] of [[-35, 3.4, 1.2], [-35, 9, 1.8], [-34.6, 16.6, 2.4], [-21, 3.2, 1.1], [-23, 17.2, 1.9]]) soldier(x, 4, z, yaw, blue);
  for (const [x, z, yaw] of [[35, 3.6, -1.2], [35, 12, -1.9], [34.6, 16.8, -2.3], [21, 3.2, -1], [21, 16.6, -2]]) soldier(x, 4, z, yaw, red);
  soldier(-27, 10, -33.2, .6, blue); soldier(-35, 10, -33, 2, blue);
  for (let i = 0; i < 14; i++) { const x = -18 + noise(i, 9) * 36, z = -4 + noise(9, i) * 22; if (floorOver(m, x, z, 1, F - 1) < F + 5) continue; soldier(x, F - noise(i, i) * .8, z, i * 2.3, i % 2 ? red : blue); }
  // crossed war banners, flagpoles and cook wagons
  const banner = (x, y, z, c, lean = 0, h = 5) => { a.box(x, y + h / 2, z, .18, h, .18, wood, 'wood', 0, 0, lean); const tx = x - sin(lean) * h / 2; a.box(tx + .9, y + h - .9, z, 1.6, 1.4, .08, c, 'cloth', 0, 0, lean); a.box(tx + 1.9, y + h - 1.3, z, .5, .5, .07, c, 'cloth', 0, 0, lean + .6); a.glow(tx, y + h + .25, z, .2, .4, .2, '#ffe8a0'); };
  for (const [x, z, c] of [[-35.2, 2.6, blue], [-20.6, 2.6, blue], [35.2, 2.6, red], [20.6, 2.6, red]]) banner(x, 4, z, c);
  banner(-33, 10, -22.6, blue, .3, 6); banner(-30.4, 10, -22.6, red, -.3, 6); banner(3.4, -6, 14.4, red, .2); banner(-3.4, -6, 14.4, blue, -.2);
  const wagon = (x, y, z, c, ry) => { const f = frame(a, x, y, z, ry); f.box(0, .85, 0, 2.4, .7, 1.5, wood, 'wood'); for (const e of [-1, 1]) for (const g of [-.8, .8]) { f.box(g, .5, e * .86, .9, .9, .16, iron, 'metal', 0, 0, .785); f.box(g, .5, e * .86, .9, .9, .18, iron, 'metal'); } f.box(0, 1.9, 0, 2.2, .3, 1.6, c, 'cloth'); for (const e of [-1, 1]) f.box(e * 1.05, 1.5, 0, .12, .7, 1.4, wood, 'wood'); f.box(-.3, 1.45, 0, .9, .5, .9, iron, 'metal'); f.box(.9, 2.4, 0, .26, 1, .26, iron, 'metal'); };
  wagon(-35.1, 4, 13, blue, PI / 2); wagon(35.1, 4, 7.4, red, -PI / 2);
  // fires: the only warm things left
  for (const [x, y, z] of m.fires) {
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.box(x + sin(t) * .62, y + .14, z + cos(t) * .62, .34, .28, .34, '#5a6478', 'stone', 0, t); }
    a.box(x, y + .18, z, 1, .14, .2, wood, 'wood', 0, .5); a.box(x, y + .26, z, 1, .14, .2, wood, 'wood', 0, 2.2);
    a.glow(x, y + .2, z, .7, .1, .7, '#ff8a2a', 0, .4); a.fire(x, y + .35, z, ['#ff8a2a', '#ffd23a'], 1.4); a.smoke(x, y + 1.4, z, ['#d8dce8', '#a8b0c0'], .6);
    paintRing(a, x, y, z, 2.4, '#ffb347', 20, .12, .004);
  }
  // the flanks are mountain all the way down; boulders, stakes and a broken ram litter the field
  for (let i = 0; i <= 8; i++) { const u = i / 8, z = 2.6 - u * 25.2; for (const e of [-1, 1]) { const t = mass(a, m, -30 + e * 2.2, z, 2.6, F - 1, 4 + u * 6 - .9, i % 2 ? '#7a88a8' : '#6a7898', 'stone', .4); if (t) a.box(-30 + e * 2.2, t + .1, z, 2.7, .24, 2.7, snow, 'snow'); } }
  for (const [x, z] of FIELD.rocks) { for (const [dx, dy, dz, w, h] of [[0, 1, 0, 2.2, 2], [.8, .55, .7, 1.4, 1.1], [-.7, .45, -.6, 1.1, .9]]) a.box(x + dx, 4 + dy, z + dz, w, h, w * .85, '#6a7898', 'stone', 0, x + dx); a.box(x, 6.1, z, 1.8, .26, 1.6, snow, 'snow', 0, x); }
  for (const [x, z] of FIELD.stakes) for (let i = -1; i <= 1; i++) { a.box(x + i * .9, 4.9, z, .22, 2, .22, wood, 'wood', 0, 0, i * .3 + .25); a.box(x + i * .9, 4.9, z, .22, 2, .22, wood, 'wood', 0, 0, i * .3 - .25); }
  for (const [x, z, yaw] of [[-14, 26, 0]]) {
    const f = frame(a, x, 4, z, yaw);
    f.box(0, .9, 0, 8.4, 1.8, 2.8, '#5c4430', 'wood', 0, 0, .06); f.box(-1.4, 2.3, 0, 4, 1.2, 2.4, wood, 'wood', 0, 0, -.14); f.box(2.6, 2.1, .2, 1.8, 2.6, 1.8, '#5c4430', 'wood', 0, .5, .3);
    f.box(-1.4, 3, 0, 4.2, .3, 2.6, snow, 'snow', 0, 0, -.14); for (const e of [-1, 1]) { f.box(e * 3, .8, 1.6, 1.6, 1.6, .3, iron, 'metal', 0, 0, .785); f.box(e * 3, .8, -1.6, 1.6, 1.6, .3, iron, 'metal'); }
  }
  { const x = 21.5, z = 3.6; a.box(x, 4.05, z, 2.6, .1, 2.6, wood, 'wood'); for (const e of [-1, 1]) { a.box(x + e * 1.7, 4.9, z, .4, 1.8, 2.8, wood, 'wood'); a.box(x + e * 1.95, 4.5, z, .2, 1, 1, iron, 'metal', .785); } beam(a.box, [x + 1.2, 4.6, z + 2.2], [x - 1, 6.4, z - 2], .34, wood, 'wood'); a.box(x - 1.2, 6.6, z - 2.3, 1.2, .3, 1.2, iron, 'metal'); }
  for (let i = 0; i < 60; i++) { const x = -34 + noise(i, 21) * 68, z = -6 + noise(21, i) * 42; if (floorOver(m, x, z, 1, -12) < 30) continue; paint(a, x, 4, z, .34, .8, '#a8c4e8', noise(i, i) * 3, .003 + i * .00005); }
  // breath under the brow lift, harness chains on the saddle lift, and lance racks up the broad pass
  a.smoke(3.2, 14, -27, ['#ffffff', '#c8e8ff'], 2); for (const e of [-1, 1]) beam(a.box, [11.4 + e * 2.2, 19, -12.9], [11.4 + e * 2.2, 2, -12.9], .14, iron, 'metal'); a.box(11.4, 19.2, -12.9, 5, .5, .5, wood, 'wood');
  for (let i = 0; i < 5; i++) for (const e of [-1, 1]) { const z = -6 - i * 4.6, y = 4 + max(0, -5 - z) * 4 / 21, x = 32 + e * 2.9; a.box(x, y - .5, z, .7, 2, .7, '#6a7898', 'stone'); a.box(x, y + 1.3, z, .12, 2.2, .12, wood, 'wood', 0, 0, -e * .12); a.box(x + e * .4, y + 2.1, z, .9, .5, .07, e > 0 ? red : blue, 'cloth'); a.box(x - e * .13, y + 2.5, z, .2, .4, .2, iceL, 'metal'); }
  // trench walls and duck boards, icicles under the bridges
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const x = e * 7.2, z = 4 + i * 2.2; if (floorOver(m, x, z, .6, -6) < 1) continue; a.box(x, -4.8, z, .7, 3.4, 2, wood, 'wood'); a.box(x, -2.9, z, 1.1, .5, 2.1, snow, 'snow'); }
  for (let i = 0; i < 9; i++) paint(a, 0, -6, 6 + i, 3.4, .5, wood, 0, .004, 'wood');
  for (const [p, q, n] of [[[-24.2, 10, -26], [-9, 16, -20], 10], [[27.2, 8, -28], [9, 16, -22], 10], [[-20, 4, 8], [-2.8, 4, 23], 9], [[2.8, 4, 23], [20, 4, 15], 9]]) for (let i = 1; i < n; i++) {
    const u = i / n, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u - 1.1, z = p[2] + (q[2] - p[2]) * u, l = .7 + noise(i, x) * 1.6;
    if (floorOver(m, x, z, .4, y - 8) > y) a.box(x, y - l / 2, z, .28, l, .28, iceL, 'snow', 0, i);
  }
  // the pale sun and far peaks
  for (let i = 0; i < 26; i++) { const t = i / 26 * TAU, r = 66 + noise(i, 2) * 10, h = 14 + noise(2, i) * 26, x = sin(t) * r, z = cos(t) * r; for (let k = 0; k < 5; k++) a.far(x, F + h * (k + .5) / 5, z, 17 - k * 3.4, h / 5 + .1, 12 - k * 2.2, k > 2 ? snow : k % 2 ? '#8aa4cc' : '#7a94c0', k > 2 ? 'snow' : 'stone', 0, t, 0); }
  a.glow(34, 40, -60, 9, 9, .4, '#fff4d8'); a.glow(34, 40, -60, 9, 9, .38, '#fff4d8', 0, 0, .785);
  // tramped tracks and the field both sides want
  for (const [x, y, z, w, d] of [[-28, 4, 10, 13, 13], [28, 4, 10, 13, 13]]) for (let i = 0; i < 26; i++) paint(a, x + (noise(i, x) - .5) * w, y, z + (noise(x, i) - .5) * d, .34, .7, '#a8c4e8', noise(i, i) * 3, .003 + i * .0001);
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 5; j++) { const x = i * 2.2, z = -22 + j * 2; paint(a, x, 16, z, .16, 1.4, '#d8b048', (i + j) % 2 ? .3 : -.3, .004); paint(a, x, 16, z - .5, .5, .3, '#d8b048', .785, .008); }
  paintRing(a, 0, 16, -18, 5.4, red, 36, .34, .012); paintRing(a, -28, 4, 10, 4.6, blue, 30, .3, .006); paintRing(a, 28, 4, 10, 4.6, red, 30, .3, .006);
  a.sparkle(0, 24, -10, 36, ['#ffffff', '#d8f0ff'], 8, -1.4); a.sparkle(0, 6, 14, 30, ['#ffffff'], 5, -1);
}

// boulders and stake lines on the snowfield: [x, z]
const FIELD = { rocks: [[-20, 21], [-24, 27], [-13, 30], [-13.5, 10], [13, 5], [-20, -5], [-33, 24], [11, -5]], stakes: [[-17, 0]] };
const hearth = [[-34.2, 4, 15.6], [-21.6, 4, 4.4], [34.2, 4, 15.6], [21.6, 4, 4.4], [4, -6, 12.6], [-27, 10, -31], [30, 8, -32.4], [0, 4, 23], [6.6, 16, -11.8], [-3, 4, 34]];

const frozen_charge = finish({
  id: 'charge', name: 'The Frozen Charge', line: 'Stay near a fire, or stay near a friend.', arriveName: 'The crossed banners',
  theme: { sky: ['#1c2c5a', '#c8e0f4'], fog: [58, 160], sun: '#e8f4ff', light: [.84, .9, 1], air: ['#ffffff', '#d8f0ff'], abyss: { type: 'cloud', colors: ['#9ab4e0', '#c4d8f4', '#ffffff'] } },
  floorY: -10, cast: 'charge', fires: hearth,
  palette: { top: '#c8d8f0', side: '#7488b0', under: '#465478', trim: '#ffffff', pattern: 'snow' },
  skins: {
    ice: { top: '#9accf0', side: '#5a8cc8', under: '#36588c', trim: '#e8f8ff', pattern: 'snow' },
    wood: { top: '#9a704c', side: '#6a4a32', under: '#3e2a1c', trim: '#e8ecf8', pattern: 'wood' },
    blue: { top: '#aabce8', side: '#4a62a8', under: '#2a3868', trim: '#f0f4ff', pattern: 'snow' },
    snow: { top: '#dce8fa', side: '#8a9cc8', under: '#54648c', trim: '#ffffff', pattern: 'snow' },
    drift: { top: '#eef6ff', side: '#7a90c0', under: '#46587c', trim: '#ffffff', pattern: 'snow' },
    red: { top: '#e0c0c8', side: '#9a4a5a', under: '#5a2834', trim: '#fff0f0', pattern: 'snow' },
    saddle: { top: '#a83848', side: '#7a2434', under: '#4a141e', trim: '#ffd23a', pattern: 'cloth' }
  },
  flags: ['winch', 'dugout'],
  pieces: [
    D(0, 4, 36, 12, 8, { skin: 'wood', thick: .8 }),
    // the two camps, a supply road to each, and the long bent bridge between them
    ...oct(-28, 4, 10, 16, 16, 1.2, { skin: 'blue', thick: .8 }),
    disc(28, 4, 10, 9.8, { skin: 'red', thick: .8 }),
    // the long bridge to the blue camp is broken in two on a splintered gun platform
    bridge([-20.6, 4, 6.4], [-9, 4, 8.8], { w: 3, sag: .3 }),
    D(-8, 4, 10, 5.2, 5.2, { skin: 'wood' }),
    bridge([-7.4, 4, 10.6], [-1.4, 4, 23.8], { w: 3, sag: .3 }),
    D(0, 4, 26.2, 6, 11.6, { skin: 'wood' }),
    bridge([1.6, 4, 23.4], [21.4, 4, 14.6], { w: 3, sag: .3 }),
    // the trench between the lines, dug under no-man's-land
    D(0, -6, 11.6, 12, 13, { skin: 'wood', thick: .8 }),
    D(6.6, -6, 19, 6, 3.4, { skin: 'wood' }),
    stairs([[-20.2, 4, 16.3], [-9, -1.5, 16.3], [-9, -6, 4], [-4.3, -6, 6.35]], 3, { skin: 'wood', under: 'open' }),
    stairs([[20.2, 4, 7], [18.3, 4, 7], [7.6, -.5, 7], [7.6, -6, 18.2]], 3, { skin: 'wood', under: 'open' }),
    D(.7, -6, -1.4, 5.4, 13.4, { skin: 'wood' }),
    D(3, 16, -10, 2.4, 2.6, { skin: 'ice' }),
    D(3, -6, -9.4, 2.4, 3, { skin: 'wood' }),
    lift(0, -6, -9.8, 4, 4, [0, 22, 0], { speed: 4, mode: 'call', when: { flag: 'winch' }, skin: 'saddle' }),
    room(-5.6, -6, -2, 7.4, 7, { h: 3.6, roof: 'flat', skin: 'wood', doors: [{ side: 'e', w: 3, when: { flag: 'dugout' } }] }),
    // up to the banner hill, and the two ways onto the horse
    // the banner hill has a whole flank to walk up, the pass to the thaw gate another
    ramp([-30, 4, 2.6], [-30, 10, -22.6], 6, { skin: 'drift', thick: 1.2 }),
    ...oct(-30, 10, -28.5, 14, 13, 3, { thick: .8 }),
    bridge([-24.3, 10, -23.6], [-8.7, 16, -23.6], { w: 3, sag: .4 }),
    D(0, 16, -18, 18, 14, { skin: 'saddle', thick: 1 }),
    // the saddle blanket hangs wide as two ice shelves
    D(-11.4, 16, -15.5, 5, 9, { skin: 'ice' }), D(11.4, 16, -16.5, 5, 7, { skin: 'ice' }),
    D(16.4, 4, 2.6, 7.6, 3.4, { skin: 'red' }),
    // an ice-block lift, hauled by the horse's own harness, up to the saddle
    D(16, 4, -5.5, 5.2, 13, { skin: 'drift' }), D(15.6, 16, -14, 4.4, 8.4, { skin: 'ice' }),
    lift(11.4, 4, -10.9, 4, 4, [0, 12, 0], { speed: 3.5, mode: 'call', shortcut: true, skin: 'ice' }),
    // the pass to the thaw gate and back over to the saddle
    path([[32, 4, 2.6], [32, 4, -5], [36.4, 6, -15.5], [32, 8, -26]], 4.6, { skin: 'drift', thick: 1.2 }),
    D(32, 8, -30, 10, 10, { thick: .8 }),
    bridge([27.4, 8, -26.6], [8.7, 16, -21.8], { w: 3, sag: .4 }),
    // up the neck to the horse's brow, and the hill's own spiral
    // and the horse's frozen breath carries a slab from the saddle up to its brow
    D(6.7, 16, -26.8, 3, 3.6, { skin: 'ice' }), D(6.7, 26, -33.4, 3, 3.2, { skin: 'ice' }),
    lift(3.2, 16, -27, 4, 4, [0, 10, -5.8], { speed: 3.5, mode: 'call', skin: 'ice' }),
    D(2.5, 26, -36.4, 7, 3.2, { skin: 'ice' }),
    D(-3.9, 26, -36, 10.2, 8, { skin: 'saddle', thick: .8 }),
    D(-20.6, 10, -30.6, 8.2, 3, { skin: 'ice' }),
    helix(-17, -36, 5, 3, 10, 26, 0, 2.5 * PI, { skin: 'ice' }),
    D(-10.6, 26, -36, 4.4, 3.2, { skin: 'ice' }),
    zip([-4, 26, -38.8], [-2.6, 4, 33], { speed: 17, shortcut: true }),
    // an old siege catapult, still wound: it throws a goblin up into the saddle
    { k: 'pad', x: 21.5, y: 4, z: 3.6, to: [6, 16, -14], h: 4 },
    // a heap of wrecked siege towers cuts the open field so no road is straight
    cover(-14, 26, 9, 4, 3),
    ...FIELD.rocks.map(([x, z]) => cover(x, 4, z, 2.4, 2.2, 2)), ...FIELD.stakes.map(([x, z]) => cover(x, 4, z, 2.6, .5, 1.8)),
    // frozen soldiers and cook wagons are cover
    ...[[-35, 3.4], [-35, 9], [-34.6, 16.6], [-21, 3.2], [-23, 17.2], [35, 3.6], [35, 12], [34.6, 16.8], [21, 3.2], [21, 16.6]].map(([x, z]) => cover(x, 4, z, .9, .9, 2.2)),
    cover(-27, 10, -33.2, .9, .9, 2.2), cover(-35, 10, -33, .9, .9, 2.2), cover(-35.1, 4, 13, 1.6, 2.4), cover(35.1, 4, 7.4, 1.6, 2.4),
    // tucked behind the horse's tail
    D(-6, 16, -9.8, 3.2, 3, { skin: 'ice' })
  ],
  // cold lies over the ways between the sites, never over a site: a finished site must not thaw the whole field
  volumes: [[0, 0, 32, 80, 8, 24], [0, -7, 6, 38, 16, 27], [-30, 8, -30, 20, 10, 20], [28, 2, -16.5, 22, 12, 33], [-17, 18, -36, 10, 12, 12], [5, 18, -30, 8, 8, 10], [16, 6, -6.5, 14, 9, 13]]
    .map(([x, y, z, w, h, d]) => ({ k: 'cold', x, y, z, w, h, d, warm: hearth.filter(q => abs(q[0] - x) < w / 2 + 5 && abs(q[2] - z) < d / 2 + 5).map(([hx, hy, hz]) => [hx, hy, hz, 4.6]) })),
  switches: [{ flag: 'winch', k: 'crank', at: [-4, -6, 7], mode: 'once' }, pair('dugout', 4.6, -6, 8.6)],
  gates: [],
  start: [0, 4, 33.4], exit: [33, 8, -31.2],
  sites: {
    a: site(-28, 4, 10, 16, 16), b: site(28, 4, 10, 16, 16), c: site(0, 16, -18, 18, 14), top: site(-4, 26, -36, 10, 8),
    lm: site(0, 16, -18, 18, 14), hide: site(0, -6, 10, 12, 10), npc: site(3, 4, 33.6, 3, 3), s0: site(-24.3, 10, -23.6, 2, 2), s1: site(-8.7, 16, -23.6, 2, 2)
  },
  graph: 'a+b > c > top',
  checkpoints: [[0, 4, 33.4], [-28, 4, 10], [28, 4, 10], [0, 16, -18], [-30, 10, -28], [32, 8, -30], [-4, 26, -36], [0, -6, 10]],
  secrets: [[-6, 16, -9], [-33.4, 10, -23.6], [-6.6, -6, -.4]],
  chests: [[-33.4, 10, -26], [35.6, 8, -27], [2.4, -6, -4], [-2.6, 16, -12.6]],
  zones: [
    { x: 0, y: 4, z: 33.4, r: 4, yaw: 0, pitch: .72, dist: 7 },
    { x: -6, y: 18, z: -10, r: 8, h: 8, pitch: .85, dist: 8 },
    { x: -17, y: 18, z: -36, r: 8, h: 10, yaw: 'path', pitch: .9, dist: 7.6 },
    { x: 2.5, y: 21, z: -30, r: 6, h: 8, yaw: .35, pitch: .75, dist: 8.4 },
    { x: -4, y: 26, z: -36, r: 6, yaw: .5, pitch: .72, dist: 9.6 }
  ],
  find: { id: 'letter', name: 'The Unsent Letter', at: [-21.6, 4, 16.4], r: 2, v: 'CARRY', p: { at: { x: -21.6, y: 4, z: 15.6 }, to: { x: 21.6, y: 4, z: 15.6 } } },
  props: ['rearing ice horse', 'frozen soldiers', 'crossed war banners', 'cook wagons', 'trench duck boards', 'field campfires'],
  mechanic: { id: 'warmth', family: 'warmth' },
  walkFlags: ['winch', 'dugout'],
  art: chargeArt
}, { at: [0, 4, 39.4], yaw: PI }, { at: [33, 8, -32], yaw: 0 });
// one snowfield for the whole battle, cut through by the trench
// a broad western flank of snow by the blue camp only: the red side is reached over the trench, so nothing matches
ground(frozen_charge, { y: 4, skin: 'snow', inside: (x, z) => hypot(x + 27, z - 14) < 8.5 || hypot(x + 15, z - 30) < 5.5 || hypot((x + 1) / 3, z - 34) < 4 });
// snow drifted thick over the dugout, so nothing drops into it from above
frozen_charge.pieces.push(D(-6.6, 4, -2.6, 9, 11, { skin: 'snow', hold: 'none', land: true }));
frozen_charge.pieces.push(...[[-7, -11.6, 5], [7, -11.6, 5], [-14.6, -18, 4.4], [15, -13, 4.4]].map(([x, z, w]) => ({ ...cover(x, 4, z, w, w, 3), land: true })));

/* ============================ 53. the mirror lake ============================ */
function mirrorArt(a) {
  const m = mirror, silver = '#d8dcf8', silverD = '#8a90c8', gold = '#e8c870', night = '#2a2860', crystal = '#a8c8ff', deep = '#3ad0c0', violet = '#7a58c8', stone = '#5a5a9a';
  const LAKE = -4.4;
  // the surface between the worlds: thin lines of light, nothing solid
  for (let i = 0; i < 260; i++) {
    const x = -46 + noise(i, 1) * 92, z = -46 + noise(1, i) * 92, w = .8 + noise(i, 3) * 2.6;
    if (floorOver(m, x, z, w / 2, LAKE - 3.5) < LAKE + 3) continue;
    a.glow(x, LAKE + noise(i, 5) * .06, z, w, .03, .1, i % 3 ? '#8a9ae8' : '#c8d8ff');
  }
  // a star in every still pool
  for (let i = 0; i < 40; i++) { const x = -44 + noise(i, 7) * 88, z = -44 + noise(7, i) * 88; if (floorOver(m, x, z, .6, LAKE - 4) < LAKE + 4) continue; a.glow(x, LAKE + .02, z, .34, .02, .34, '#ffffff', 0, .785); }
  // the great silver frame standing on the water, and what it keeps under it
  const fx = 6, fz = -52;
  const hoop2 = (cy, rx, ry, up, thick, c, d) => ring(46, (t, i) => {
    const x = fx + cos(t) * rx, y = cy + sin(t) * ry * up;
    a.far(x, y, fz + d, thick * 1.15 + (i % 2) * .2, thick, 2.2 + (i % 2) * .3, c, 'metal', 0, 0, Math.atan2(ry * cos(t) * up, -rx * sin(t)));
  });
  hoop2(21, 17, 25, 1, 2.6, silver, 0); hoop2(21, 19.4, 27.6, 1, 1, gold, .4); hoop2(21, 14.8, 22.6, 1, .8, silverD, .8);
  for (const t of [0, PI / 2, PI, -PI / 2]) { const x = fx + cos(t) * 20.6, y = 21 + sin(t) * 28.8; for (const rz of [0, .785]) a.far(x, y, fz + .6, 3, 3, 1.6, gold, 'metal', 0, 0, rz); a.glow(x, y, fz + 1.6, 1.1, 1.1, .2, t > 1 && t < 2 ? '#ff5a8a' : '#8affff', 0, 0, .785); }
  for (let i = -6; i <= 6; i++) { const h = 40 * Math.sqrt(max(0, 1 - (i / 7) ** 2)); a.far(fx + i * 2.2, 21, fz - 1.4, 2.22, h, .3, i % 2 ? '#1a1844' : '#201e50'); }
  for (let i = 0; i < 70; i++) { const u = noise(i, 9) * 2 - 1, v = noise(9, i) * 2 - 1; if (u * u + v * v > .92) continue; const s2 = .2 + noise(i, i) * .45; a.glow(fx + u * 14, 21 + v * 21, fz - 1, s2, s2, .1, i % 5 ? '#ffffff' : '#ffd8a0', 0, 0, .785); }
  for (const [dx, dy, h] of [[-9, 30, 12], [7, 12, 10], [10, 33, 7]]) a.glow(fx + dx, dy, fz - .9, .5, h, .1, '#c8d0ff', 0, 0, -.55);
  for (let i = -8; i <= 8; i++) a.far(fx + i * 2.2, -4.6, fz, 2.2, 1.2, 4, silverD, 'stone');
  hoop2(-31, 17, 25, 1, 2, '#3a6a9a', 0);
  for (let i = 0; i < 26; i++) a.glow(fx + (noise(i, 2) - .5) * 26, -10 - noise(2, i) * 30, fz - 1, .3, .3, .1, '#6ac8d8', 0, 0, .785);
  // the moon above and the moon below
  for (const [y, c, d] of [[38, '#f4f0ff', '#c8c0e8'], [-34, '#6ab8c8', '#4a8aa8']]) { for (const [w, h] of [[10, 6], [6, 10], [8.6, 8.6]]) a.far(-40, y, -46, w, h, 2 + w * .01, c, 'plain'); a.far(-42, y + 1.6 * Math.sign(y), -44.8, 2.4, 2.4, .3, d); a.far(-38.6, y - 2, -44.8, 1.6, 1.6, .3, d); }
  // crystal reeds, pale above, dim and hanging below
  const reeds = (x, y, z, k, down = 0) => { for (let i = 0; i < 6; i++) { const dx = (noise(x, i) - .5) * 2.6, dz = (noise(i, z) - .5) * 2.6, h = 1.6 + noise(i, k) * 3.6, lean = (noise(k, i) - .5) * .3; a.box(x + dx, down ? y - h / 2 : y + h / 2, z + dz, .28, h, .28, down ? '#3a6a8a' : crystal, 'metal', 0, i, lean); a.glow(x + dx - lean * h / 2 * (down ? -1 : 1), down ? y - h - .2 : y + h + .2, z + dz, .36, .5, .36, down ? deep : '#ffffff', 0, .785); } };
  for (const [x, z] of [[-38, 26], [-42, 4], [-34, -10], [-8, 22], [8, 24], [-12, 44], [14, 40], [38, 40], [-40, -34], [30, -26], [22, -16], [-30, 34], [42, 12]]) {
    if (clearAt(m, x, 0, z, 1.8)) reeds(x, LAKE, z, 1);
    if (clearAt(m, x, -10, z, 1.8) && floorOver(m, x, z, 1.8, -20) > 1) reeds(x, LAKE - .3, z, 2, 1);
  }
  // trees of glass on the shore, their twins hanging in the deep
  const tree = (x, y, z, h, down) => {
    const s2 = down ? -1 : 1, leaf = down ? ['#2a7a8a', '#3a5a9a', '#4a3a7a'] : ['#c8d8ff', '#e8c8ff', '#a8e8ff'];
    for (let i = 0; i < 6; i++) a.box(x + sin(i) * .2, y + s2 * (i + .5) * h / 6, z, .9 - i * .08, h / 6 + .05, .9 - i * .08, down ? '#2a3a6a' : '#8a90c8', 'bark', 0, i * .4);
    for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 1.3 + (i % 3) * .5; a.box(x + sin(t) * r, y + s2 * (h - .4 + (i % 4) * .6), z + cos(t) * r, 1.4, 1.1, 1.4, leaf[i % 3], 'metal', .4, t, .4); }
  };
  for (const [x, z, h] of [[-36, 36, 9], [-41, 18, 7], [-6, 14, 6], [18, 32, 8], [-38, -40, 10], [44, -20, 7], [-14, 36, 5]]) {
    if (clearAt(m, x, LAKE + h - 2, z, 3) && floorOver(m, x, z, 3, LAKE - 2) > LAKE + h + 4) tree(x, LAKE, z, h, false);
    if (floorOver(m, x, z, 3, LAKE - h - 3) > LAKE + 3) tree(x, LAKE - .4, z, h, true);
  }
  // piers of the upper world and keels of the lower one
  for (const [x, z, y, w] of [[-27, 17, 0, 1.6], [-27, 7, 0, 1.6], [-17, 7, 0, 1.6], [-4, 39, 4, 1.2], [4, 39, 4, 1.2], [0, -14, 12, 1.8], [12, -23, 12, 1.8], [-24, -24, 22, 1.8], [35, -33, 6, 1.6], [35, -40, 6, 1.6]]) support(a, m, x, z, w, y, stone, 'stone', silver);
  for (const [x, y, z, w, d, c] of [[22, -10, 12, 16, 16, '#2a5a7a'], [31, -16, -12, 9, 9, '#3a2a6a'], [-6, -12, -2.7, 10, 11.4, '#2a3a6a']]) for (let i = 1; i < 5; i++) if (floorOver(m, x, z, w / 2 - i, y - 6 - i * 2) >= y - .1) a.box(x, y - .6 - i * 1.5, z, w - i * 2.4, 1.5, d - i * 2.4, i % 2 ? c : '#22305a', 'stone', 0, i * .12);
  // pearl lilies, paired lanterns, frame fragments and a two-faced boulder
  for (let i = 0; i < 34; i++) { const x = -42 + noise(i, 11) * 84, z = -40 + noise(11, i) * 82; if (floorOver(m, x, z, 1, LAKE - 5) < LAKE + 5) continue; a.box(x, LAKE + .1, z, 1.5, .14, 1.5, '#4a8a9a', 'leaf', 0, i); a.glow(x, LAKE + .4, z, .46, .4, .46, i % 3 ? '#f4e8ff' : '#ffc8e8', 0, .785 + i); }
  const lamp = (x, y, z) => { a.box(x, y + .7, z, .16, 1.4, .16, silverD, 'metal'); a.glow(x, y + 1.62, z, .46, .5, .46, '#c8e8ff', 0, .785); a.box(x, y + 1.95, z, .66, .14, .66, gold, 'metal'); };
  for (const [x, y, z] of [[-30.2, 0, 20.2], [-14.6, 0, 3.8], [-2.6, 12, -11.6], [14.4, 12, -24.4], [-26.4, 22, -21.6], [26.8, 6, -30.8], [-6.2, 4, 40.2]]) lamp(x, y, z);
  for (const [x, y, z] of [[13.8, -10, 20.2], [30.2, -10, 3.8], [-10, -12, 2.6], [34.6, -16, -8.4]]) { a.box(x, y + .7, z, .16, 1.4, .16, '#3a5a7a', 'metal'); a.glow(x, y + 1.62, z, .46, .5, .46, deep, 0, .785); }
  for (const [x, z, h, rz] of [[24, 30, 12, .5], [-16, -44, 16, -.35], [42, 0, 9, .25]]) { a.box(x, LAKE + h / 2 - 1, z, 1, h, 1.6, silverD, 'metal', 0, .4, rz); a.glow(x - sin(rz) * h / 2, LAKE + h - 1, z, 1.4, .5, 1.8, silver, 0, .4, rz); }
  for (const [dx, c] of [[-.9, '#c8c0f0'], [.9, '#4a7a9a']]) a.box(34 + dx, LAKE + 1.4, 26, 1.8, 2.8, 2.6, c, 'stone', 0, .3);
  for (const e of [-1, 1]) a.glow(34 + e * 1.85, LAKE + 1.8, 26.4, .1, .4, .9, e < 0 ? '#ffffff' : deep, 0, .3);
  // each shore platform has its reflection under the water, the wrong way up
  for (const [x, y, z, w, d] of [[-22, 0, 12, 16, 16], [6, 12, -18, 18, 14], [32, 6, -36, 10, 10], [0, 4, 36, 12, 8], [-22, 22, -26, 10, 10]]) {
    const ry = 2 * LAKE - y;
    if (ry < -23 || floorOver(m, x, z, max(w, d) / 2, ry - 6) < ry + 3) continue;
    for (const e of [-1, 1]) { a.box(x, ry, z + e * (d / 2 - .25), w, .5, .5, '#6a86c8', 'stone'); a.box(x + e * (w / 2 - .25), ry, z, .5, .5, d - 1, '#6a86c8', 'stone'); }
    for (let i = -w / 2 + 1.5; i < w / 2; i += 2.6) for (let j = -d / 2 + 1.5; j < d / 2; j += 2.6) if ((round(i) + round(j)) % 2) a.box(x + i, ry + .1, z + j, 2.3, .2, 2.3, '#28386a', 'stone');
    for (const e of [-1, 1]) for (const f of [-1, 1]) { a.box(x + e * (w / 2 - .4), ry - 1.1, z + f * (d / 2 - .4), .3, 2.2, .3, '#3a4a84', 'metal'); a.glow(x + e * (w / 2 - .4), ry - 2.4, z + f * (d / 2 - .4), .4, .5, .4, deep, 0, .785); }
  }
  // the floors: moon phases on the shore, their ripples below, a star map on the pier, one star at the top
  for (let i = 0; i < 8; i++) {
    const t = i / 8 * TAU, x = -22 + sin(t) * 4.4, z = 12 - cos(t) * 4.4;
    paint(a, x, 0, z, 1.5, 1.5, silver, .785, .006); paint(a, x, 0, z, 1.5, 1.5, silver, 0, .007);
    const k = (i - 4) * .38; if (i !== 4) paint(a, x + k, 0, z, 1.5 - abs(k) * .2, 1.5, night, .785, .012);
  }
  paintRing(a, -22, 0, 12, 2.2, gold, 24, .14, .006);
  for (const [dx, dz, r, c] of [[0, 0, 5, deep], [-.7, .5, 3.6, violet], [-1.3, .9, 2.4, deep], [-1.8, 1.3, 1.2, violet], [3.6, -3.4, 1.6, deep], [3.9, -3.7, .8, violet]]) paintRing(a, 22 + dx, -10, 12 + dz, r, c, round(r * 8), .2, .004 + r * .001);
  const stars = [[-5, -3], [-2, -4.4], [0, -1.6], [3, -3], [5, -.4], [2.4, 2], [-1.4, 3.4], [-4.4, 1.6], [0, -1.6]];
  for (let i = 0; i + 1 < stars.length; i++) { const [x0, z0] = stars[i], [x1, z1] = stars[i + 1], l = hypot(x1 - x0, z1 - z0); paint(a, 6 + (x0 + x1) / 2, 12, -18 + (z0 + z1) / 2, .14, l - .7, gold, Math.atan2(x1 - x0, z1 - z0), .004 + i * .0006); }
  for (const [dx, dz] of stars.slice(0, -1)) { paint(a, 6 + dx, 12, -18 + dz, .8, .8, '#ffffff', 0, .012); paint(a, 6 + dx, 12, -18 + dz, .8, .8, '#ffffff', .785, .014); }
  for (let i = 0; i < 5; i++) { const t = i / 5 * TAU; paint(a, -22 + sin(t) * 1.7, 22, -26 + cos(t) * 1.7, .9, 3.4, '#ff8ab8', t, .006 + i * .001); }
  paint(a, -22, 22, -26, 1.8, 1.8, silver, .785, .016);
  for (let i = 0; i < 16; i++) { paint(a, -28.6 + noise(i, 4) * 13, 0, 5 + noise(4, i) * 14, .18, .18, '#ffffff', .785, .012); paint(a, 15.4 + noise(i, 4) * 13, -10, 5 + noise(4, i) * 14, .18, .18, '#8affe8', .785, .012); }
  a.sparkle(0, 8, 0, 34, ['#ffffff', '#c8d8ff'], 4, .25); a.sparkle(16, -8, 6, 22, ['#8affe8', '#b89aff'], 4, .5); a.sparkle(6, 16, -44, 10, ['#ffffff'], 4, 0);
  const twin = a.group(-4, 14, -44, (b, l) => { b.box(0, 0, 0, 3, 4, 1, '#4a58a8', 'cloth'); b.box(0, 3.4, 0, 3.6, 3, 1.4, '#a8bcff'); for (const e of [-1, 1]) { l.box(e * .9, 3.8, .75, .8, .5, .1, '#ff3a5a', 'plain', 0, 0, e * .3); b.box(e * 2.4, 3.6, 0, 1.8, .9, .5, '#a8bcff', 'plain', 0, 0, e * .35); b.box(e * 2.1, .2, 0, .8, 3, .7, '#4a58a8', 'cloth', 0, 0, e * .6); } l.box(0, 2.6, .75, 2, .4, .1, '#ffffff'); });
  a.anim((dt, t) => { twin.position.set(fx + sin(t * .23) * 6, 13 + sin(t * 1.3) * .6, fz + .4); twin.rotation.z = sin(t * .9) * .08; });
}

const mirror = finish({
  id: 'mirror', name: 'The Mirror Lake', line: 'Step through a still pool: the same lake, the other way up.', arriveName: 'The silver frame',
  theme: { sky: ['#100c30', '#5c68bc'], fog: [56, 160], sun: '#e0e4ff', light: [.72, .74, .96], air: ['#ffffff', '#b8c8ff'], abyss: { type: 'stars', colors: ['#06081c', '#102448', '#8ad8ff'] } },
  floorY: -24, cast: 'mirror',
  palette: { top: '#8c9cd8', side: '#585a9c', under: '#2c2a5c', trim: '#e8e8ff', pattern: 'stone' },
  skins: {
    moon: { top: '#b4b8ec', side: '#6a68ac', under: '#34306a', trim: '#fff0c8', pattern: 'stone' },
    glass: { top: '#7ac0d8', side: '#4a78a8', under: '#2a4470', trim: '#e8ffff', pattern: 'metal' },
    deep: { top: '#3a8a94', side: '#285a72', under: '#162e48', trim: '#a8ffe8', pattern: 'stone' },
    abyssal: { top: '#6a58a0', side: '#443674', under: '#241c48', trim: '#c8b0ff', pattern: 'brick' }
  },
  flags: ['twin', 'far', 'pearl'],
  pieces: [
    D(0, 4, 36, 12, 8, { skin: 'moon', thick: .8 }),
    stairs([[-5.6, 4, 36], [-20, 0, 36], [-20, 0, 19.6]], 3, { skin: 'moon', under: 'open' }),
    D(-22, 0, 12, 16, 16, { thick: .8 }),
    room(-33.3, 0, 9, 6.8, 5.4, { h: 3.6, roof: 'dome', skin: 'moon', doors: [{ side: 'e', w: 2.8, when: { flag: 'pearl' } }] }),
    // the still pools: shore to deep, garden to hall
    door([4.8, 4, 36], -PI / 2, [28.4, -10, 16], -PI / 2, { color: '#8affe8' }),
    door([-14.9, 0, 16], -PI / 2, [-9.4, -12, .6], PI / 2, { color: '#d8b0ff' }),
    // up to the moon pier
    stairs([[-20, 0, 4.2], [-20, 5.6, -7], [-10, 9, -7], [-10, 12, -18], [-2.8, 12, -18]], 3, { skin: 'glass', under: 'open' }),
    D(6, 12, -18, 18, 14, { skin: 'moon', thick: .8 }),
    D(-1, 12, -26.8, 3.4, 4, { skin: 'glass' }),
    // the under garden and its hall
    D(22, -10, 12, 16, 16, { skin: 'deep', thick: .8 }),
    D(31.8, -10, 6, 4, 4, { skin: 'deep' }),
    room(-6, -12, -2.7, 10, 11.4, { h: 4, walls: 'new', roof: 'glass', skin: 'abyssal', doors: [{ side: 'e', at: 2.7, w: 3 }, { side: 'e', at: -1.3, w: 3 }, { side: 'n', at: 3, w: 3.2 }] }),
    stairs([[-1.2, -12, 0], [6, -11.4, 0], [6, -10.6, 8], [14.2, -10, 8]], 3, { skin: 'glass', under: 'open' }),
    // the spiral that climbs out of the deep
    D(18.6, -10, 2.6, 3.2, 4.4, { skin: 'deep' }),
    // a disc of moonlight lifts you out of the deep
    lift(17, -10, -1.6, 4, 4, [0, 22, 0], { speed: 4.5, mode: 'call', skin: 'moon' }),
    D(16.6, 12, -5.4, 10, 3.4, { skin: 'glass' }), D(20.6, 12, -2.4, 3.2, 3.8, { skin: 'glass' }),
    D(20.4, -10, -.6, 2.6, 4, { skin: 'deep' }),
    D(12, 12, -7.6, 3.4, 8, { skin: 'glass' }),
    lift(-3, -12, -9.8, 3.6, 4, [0, 24, 0], { speed: 4, when: { flag: 'twin' }, skin: 'moon' }),
    // the drowned room
    stairs([[28.6, -10, 4.2], [28.6, -16, -7.8]], 3, { skin: 'deep', under: 'open' }),
    room(31, -16, -12, 9, 9, { h: 4, roof: 'cave', skin: 'abyssal', doors: [{ side: 's', at: -2.4, w: 3 }, { side: 'w', w: 3 }] }),
    stairs([[26.7, -16, -12], [8, -14, -12], [8, -12, -4], [-1.2, -12, -4]], 3, { skin: 'abyssal', under: 'open' }),
    // the star arch: the gate on its stair is moved from the deep
    stairs([[-2.8, 12, -22.4], [-9, 14.8, -22.4], [-9, 18.4, -33], [-22, 22, -33], [-22, 22, -30.8]], 3, { skin: 'moon', under: 'open' }),
    wall([-5, 12, -24.6], [-5, 12, -20.2], { h: 4.8, t: .5, skin: 'glass', doors: [{ at: 2.2, w: 3.2, h: 4.5, when: { flag: 'twin' } }] }),
    wall([3, -12, -5.9], [3, -12, -2.1], { h: 4.8, t: .5, skin: 'abyssal', doors: [{ at: 1.9, w: 3.2, h: 4.5, when: { flag: 'twin', not: true } }] }),
    D(-22, 22, -26, 10, 10, { skin: 'glass', thick: .8 }),
    path([[-26.4, 22, -24.4], [-32.4, 22, -24.4], [-32.4, 22, -40], [-18, 22, -41], [-7, 22, -36.6], [4, 22, -36.6], [14.4, 22, -41]], 3, { skin: 'glass' }),
    // and a thread of light drops you from the star path to the far shore
    zip([13.6, 22, -41], [18, 6, -40.2], { speed: 14 }),
    D(21, 6, -40.2, 13, 3.2, { skin: 'glass' }),
    D(32, 6, -36, 10, 10, { skin: 'moon', thick: .8 }),
    stairs([[14.8, 12, -14], [23, 10.4, -14], [23, 9.2, -24], [32, 7.8, -24], [32, 6, -31.2]], 3, { skin: 'glass', under: 'open' }),
    // the two ways home
    zip([-19.2, 22, -22.6], [-24, 0, 8], { speed: 13, shortcut: true }),
    path([[36.4, 6, -36], [41, 6, -34], [41, 5, -4], [40.5, 4, 30], [5.6, 4, 38]], 3, { skin: 'moon', when: { flag: 'far', on: true }, shortcut: true })
  ],
  switches: [
    { flag: 'twin', k: 'lever', at: [-3.6, -12, 1.6], mode: 'toggle' },
    { flag: 'twin', k: 'lever', at: [1.4, 12, -13], mode: 'toggle' },
    { flag: 'far', k: 'bell', at: [35, 6, -33], mode: 'once' },
    pair('pearl', -28, 0, 18.4)
  ],
  volumes: [],
  start: [0, 4, 33.6], exit: [33, 6, -37.4],
  sites: {
    a: site(-22, 0, 12, 16, 16), b: site(22, -10, 12, 16, 16), c: site(6, 12, -18, 18, 14), top: site(-22, 22, -26, 10, 10),
    lm: site(6, 12, -18, 18, 14), hide: site(31, -16, -12, 9, 9), npc: site(-3, 4, 34, 3, 3), s0: site(-1.2, -12, 0, 2, 2), s1: site(14.2, -10, 8, 2, 2)
  },
  graph: 'a+b > c > top',
  checkpoints: [[0, 4, 33.6], [-22, 0, 12], [22, -10, 12], [6, 12, -18], [-22, 22, -26], [32, 6, -36], [31, -16, -12], [-6, -12, -2]],
  secrets: [[-1, 12, -28], [33.6, -16, -14], [-33.6, 0, 9]],
  chests: [[-28.4, 0, 18.2], [28.6, -10, 18.6], [-9.4, -12, -6.4], [-25, 22, -29]],
  zones: [
    { x: 0, y: 4, z: 33.6, r: 4, yaw: 0, pitch: .72, dist: 7 },
    { x: 17, y: 0, z: -4, r: 8, h: 13, yaw: 'path', pitch: .95, dist: 7.6 },
    { x: 14, y: 14, z: -35, r: 9, h: 10, yaw: 'path', pitch: .95, dist: 7.6 },
    { x: -22, y: 22, z: -26, r: 6, yaw: .7, pitch: .66, dist: 9.6 }
  ],
  find: { id: 'key', name: 'The Reflection’s Key', at: [-27.6, 0, 6.6], r: 2, v: 'POSE', p: { at: { x: -27.6, y: 0, z: 6.6 }, seq: ['HELLO', 'DANCE'], mirror: true } },
  props: ['silver oval frame', 'crystal reeds', 'glass trees and their twins', 'paired lanterns', 'two-faced boulder', 'pearl lilies'],
  mechanic: { id: 'mirror_swap', family: 'world flip' },
  walkFlags: ['twin', 'far', 'pearl'],
  art: mirrorArt
}, { at: [0, 4, 39.4], yaw: PI }, { at: [33, 6, -38], yaw: 0 });

export const MAPS = { sleeper, sky_works, shadow_locks, game_table, charge: frozen_charge, mirror };
