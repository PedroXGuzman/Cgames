// Story maps, packet 3: the Sleeping Giant, the Weather Works, the Lantern Locks, the Parlour Table,
// the Frozen Charge and the Mirror Lake. Five stand on solid land (terrain.js); the Weather Works is a gantry
// map on purpose. Art is scenery only: helpers below keep it out of the space a goblin walks through.
import { landOf } from './terrain.js';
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
const climb = (a, b, y0, y1, yaw, style, o) => ({ k: 'climb', a, b, y0, y1, yaw, style, ...o });
const spring = (x, y, z, to, o) => ({ k: 'pad', x, y, z, to, ...o });
// a floor with its corners cut off: two crossed decks (c = how much each corner loses)
const oct = (x, y, z, w, d, c, o) => [D(x, y, z, w, d - 2 * c, o), D(x, y, z, w - 2 * c, d, o)];
// unseen solid under a prop, so goblins walk round what they can see
const cover = (x, y, z, w, d, h = 1.6) => block(x, z, y, y + h, w, d, { hide: true });

// a floor plate that opens a hidden room for good: two goblins stand on it together (a lone goblin counts as two)
const pair = (flag, x, y, z) => ({ flag, k: 'plate', at: [x, y, z], mode: 'once', need: 2 });

/* ================================= land ================================= */
// shapes by their edges (x0, z0, x1, z1), by a centre, or with the corners cut off
const R = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
const O = (x, z, r, rough = 0) => ({ at: [x, z], r, rough });
const poly = (pts, rough = 0) => ({ poly: pts, rough });
const cut = (x0, z0, x1, z1, c) => poly([[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]]);
const lv = (shape, y) => ({ op: 'level', shape, y });
const up = (shape, y, o) => ({ op: 'raise', shape, y, ...o });
const down = (shape, y, o) => ({ op: 'dig', shape, y, ...o });
const way = (pts, w = 4.5, o) => ({ op: 'trail', pts, w, ...o });
const tunnel = (pts, w = 6, h = 5, o) => ({ op: 'cave', pts, w, h, ...o });
const hall = (shape, y, h, o) => ({ op: 'cave', shape, y, h, ...o });
const tint = (shape, skin, o) => ({ op: 'paint', shape, skin, ...o });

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
/* ============================== gate dressing ============================== */
// Each area flies its own colour. A gate hangs the colours of the places that open it, so it says how to
// open it: go to the flags that match.
const KEY = { a: '#ffd23a', b: '#4ad8ff', c: '#ff5a8a' };
function standard(a, x, y, z, color, h = 6.4) {
  a.box(x, y + .25, z, 1.1, .5, 1.1, '#5a5468', 'stone'); a.box(x, y + h / 2, z, .22, h, .22, '#4a3a30', 'wood');
  a.box(x + .95, y + h - .85, z, 1.7, 1.3, .1, color, 'cloth'); a.box(x + 1.95, y + h - 1.15, z, .45, .5, .09, color, 'cloth', 0, 0, .7);
  a.glow(x, y + h + .3, z, .42, .5, .42, color, 0, PI / 4);
}
// `flags` = { a: [x, y, z], ... } where each area's colour stands
function gateDress(a, map, flags, beam_ = '#4a3a30') {
  for (const g of map.gates) {
    const yaw = g.yaw ?? 0, c = cos(yaw), s = sin(yaw), half = g.w / 2 + .34;
    a.box(g.x, g.y + 4.62, g.z, half * 2 + .7, .3, .46, beam_, 'wood', 0, yaw);
    // one great seal per area needed, just over the doors, on both faces
    g.needs.forEach((n, i) => {
      const u = (i - (g.needs.length - 1) / 2) * 1.75, x = g.x + c * u, z = g.z - s * u;
      a.box(x, g.y + 3.95, z, 1.2, 1.1, .5, KEY[n], 'cloth', 0, yaw); a.box(x, g.y + 3.95, z, .86, .86, .56, KEY[n], 'plain', 0, yaw, PI / 4);
      for (const f of [-1, 1]) a.glow(x + s * f * .3, g.y + 3.95, z + c * f * .3, .34, .34, .08, '#ffffff', 0, yaw, PI / 4);
    });
    for (const e of [-1, 1]) a.glow(g.x + c * e * half, g.y + 6.05, g.z - s * e * half, .4, .55, .4, '#ffb347', 0, yaw + PI / 4);
    // the same colours at eye height on both faces of both posts, and painted across the ground before the gate
    for (const e of [-1, 1]) for (const f of [-1, 1]) g.needs.forEach((n, i) => {
      const x = g.x + c * e * half + s * f * .47, z = g.z - s * e * half + c * f * .47, y = g.y + 2.5 - i * 1;
      a.box(x, y, z, .66, .66, .1, KEY[n], 'plain', 0, yaw, PI / 4); a.glow(x + s * f * .07, y, z + c * f * .07, .2, .2, .06, '#ffffff', 0, yaw, PI / 4);
    });
    for (const f of [-1, 1]) g.needs.forEach((n, i) => {
      // (a gantry map has no land under it for the art to ask: there the floor comes from the pieces)
      const d = 1.15 + i * .55, x = g.x + s * f * d, z = g.z + c * f * d, y = a.ground ? gy(a, x, z, g.y + 1, -99) : floorsAt(map, x, z).find(q => abs(q.y - g.y) < .5)?.y ?? -99;
      if (abs(y - g.y) < .5) for (let u = -g.w / 2 + .8; u <= g.w / 2 - .7; u += .95) a.box(x + c * u, y + .03, z - s * u, .55, .03, .3, KEY[n], 'plain', 0, yaw);
    });
  }
  for (const [n, p] of Object.entries(flags)) standard(a, p[0], p[1], p[2], KEY[n]);
}
// the height of the land under a point (art only), or `fallback` where there is none
const gy = (a, x, z, under = 99, fallback = 0) => { const y = a.ground(x, z, under); return Number.isFinite(y) ? y : fallback; };
// call f(x, y, z, i) at `n` scattered spots of a box whose ground is at height y (within .3)
function scatter(a, x0, z0, x1, z1, y, n, seed, f) {
  for (let i = 0, got = 0; i < n * 6 && got < n; i++) {
    const x = x0 + noise(i, seed) * (x1 - x0), z = z0 + noise(seed, i) * (z1 - z0);
    if (abs(gy(a, x, z, y + .5, -99) - y) > .3) continue;
    f(x, y, z, got++);
  }
}

// cloth, carved stone or china hung down the cliffs of the land inside a box; color(x, z, i, j) picks each strip.
// `skip` = [[x, z, r], ...] leaves climbing faces bare.
function hang(a, [x0, z0, x1, z1], color, kind = 'plain', o = {}) {
  const c = 1.5, drop = o.min ?? 2.2;
  for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) {
    const x = -45 + (i + .5) * c, z = -45 + (j + .5) * c;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const h = gy(a, x, z, o.under ?? 99, -99);
    if (h < (o.above ?? -90)) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const top = gy(a, x + dx * c, z + dz * c, 99, -99);
      if (top > h - drop || top < -50) continue;
      const px = x + dx * (c / 2 + .06), pz = z + dz * (c / 2 + .06), low = max(top, h - (o.max ?? 40));
      if ((o.skip ?? []).some(([u, v, r]) => hypot(px - u, pz - v) < r)) continue;
      a.box(px, (h + low) / 2 - .06, pz, dx ? .1 : c - .05, h - low - .14, dz ? .1 : c - .05, color(px, pz, i, j), kind);
    }
  }
}

// the inside walls of a burrow or tunnel whose floor is at y: color(x, z, i, j) picks each strip
function lining(a, [x0, z0, x1, z1], y, h, color, kind = 'plain') {
  const c = 1.5;
  for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) {
    const x = -45 + (i + .5) * c, z = -45 + (j + .5) * c;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    if (abs(gy(a, x, z, y + 1, -99) - y) > .4 || gy(a, x, z, 99, -99) < y + h) continue;       // a roofed floor cell
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const floor = gy(a, x + dx * c, z + dz * c, y + 1.4, -99), top = gy(a, x + dx * c, z + dz * c, 99, -99);
      if (floor > -50 || top < y + h) continue;
      a.box(x + dx * (c / 2 - .06), y + h / 2, z + dz * (c / 2 - .06), dx ? .1 : c - .05, h, dz ? .1 : c - .05, color(x, z, i, j), kind);
    }
  }
}

/* ============================ 3. the sleeper ============================ */
// A man under a patchwork quilt, the size of a mountain range: foot, open hand, belly, chest, chin and nose.
const SLEEP_CLIMBS = [[3, 21, 4], [-5.5, 9, 4]];
function sleeperArt(a) {
  const m = sleeper, skin = '#eaa98a', skinD = '#d08e74', linen = '#ece8f8', wood = '#8a5636', woodD = '#6a3e28';
  const Q = ['#d8485a', '#f0b848', '#5a78c8', '#70b094', '#f4ead0', '#a888d8'];
  const patch = (x, z) => Q[(((round((x + 45) / 3) * 5 + round((z + 45) / 3) * 3) % 6) + 6) % 6];
  // every cliff of him is quilt: square patches hang down the sides, his skin where he pokes out
  hang(a, [2, 11, 24, 33], patch, 'cloth', { skip: SLEEP_CLIMBS, above: 3 });
  hang(a, [-13, -5, 11, 11], (x, z) => noise(round(x / 3), round(z / 3)) > .5 ? '#70b094' : '#5aa080', 'cloth', { skip: SLEEP_CLIMBS, above: 7 });
  hang(a, [-19, -22, 7, -3], (x, z) => (round(x / 1.5) + 90) % 2 ? '#f4ead0' : '#8a9ad0', 'cloth', { above: 12 });
  hang(a, [-36, -3, -8, 34], (x, z) => noise(round(x), round(z)) > .5 ? '#d89478' : '#e4a284', 'plain', { above: 7 });
  hang(a, [26, -12, 42, 3], (x, z) => (round(z / 1.5) + 90) % 3 ? '#5a8ac8' : '#4a78b8', 'fur', { above: 6 });
  hang(a, [-40, -33, -24, -17], () => linen, 'cloth', { above: 8 });
  hang(a, [12, -37, 29, -20], (x, z) => noise(round(x * 2), round(z * 2)) > .6 ? '#d89078' : '#e8a488', 'plain', { above: 20, max: 14 });
  // patchwork and cross-stitch lying flat on the quilt
  const square = (x, y, z, w, c, e, turn = 0) => { paint(a, x, y, z, w, w, c, turn, .002, 'cloth'); paint(a, x, y, z, w * .5, w * .5, e, turn, .006, 'cloth'); for (let i = -w / 2 + .4; i < w / 2; i += .9) for (const q of [-1, 1]) { paint(a, x + i, y, z + q * (w / 2 + .16), .45, .09, '#fff0d8', q * .5, .008); paint(a, x + q * (w / 2 + .16), y, z + i, .09, .45, '#fff0d8', q * .5, .008); } };
  for (const [x, z, c, e] of [[6.6, 16, '#d8485a', '#f4ead0'], [17, 15.5, '#5a78c8', '#f0b848'], [17.4, 24, '#70b094', '#d8485a'], [6.4, 24.4, '#a888d8', '#f4ead0']]) square(x, 5, z, 3, c, e);
  for (const [x, z, c, e] of [[-8, -1, '#f0b848', '#5a78c8'], [5.6, 6.4, '#d8485a', '#f4ead0'], [-9.4, 6.6, '#5a78c8', '#f4ead0']]) square(x, 9, z, 2.4, c, e, .2);
  // toes: a nail each, and the big one painted
  for (const [x, z, y] of TOES) { paint(a, x, y, z + .2, 1.5, 1.6, '#ffd8d0', 0, .004); paint(a, x, y, z + .9, 1.2, .35, '#fff6f0', 0, .008); }
  // the open palm: its lines, the four fingers and their nails
  for (let i = 0; i < 20; i++) { const t = i / 19; paint(a, -30 + t * 14, 9, 20 - sin(t * PI) * 5, 1, .18, '#c8786a', cos(t * PI) * .9); if (t > .15) paint(a, -29 + t * 12, 9, 23.2 - sin(t * PI) * 2.6, .85, .15, '#c8786a', cos(t * PI) * .6, .002); }
  for (const x of [-28.5, -24, -19.5, -15]) { a.box(x, 9.08, 31.8, 2, .16, 2, '#ffd8d0'); a.box(x, 9.1, 32.75, 1.7, .18, .34, '#fff6f0'); for (const z of [26, 28.6]) paint(a, x, 9, z, 2.6, .14, '#c8786a', 0, .004); }
  // the nightshirt: stripes, three great buttons, a stitched pocket
  for (let x = -15.5; x <= 4; x += 1.9) paint(a, x, 14, -12, .5, 15, '#8aa0e0', 0, .002);
  paint(a, -6, 14, -12, 1.8, 17, '#fdf8ea', 0, .006); for (const e of [-1, 1]) paint(a, -6 + e * .95, 14, -12, .14, 17, '#5a78c8', 0, .01);
  const button = (x, y, z, r) => { paintRing(a, x, y, z, r * .8, '#ffd27a', 16, r * .3, .012); for (const u of [-1, 1]) for (const v of [-1, 1]) paint(a, x + u * r * .22, y, z + v * r * .22, r * .2, r * .2, '#5a2e3a', 0, .016); };
  for (const z of [-17, -12, -7]) button(-6, 14, z, 1.2);
  for (let i = 0; i < 24; i++) paint(a, -15 + (i % 6) * 1.1, 14, i < 6 ? -16.5 : i < 12 ? -13 : -30, .55, .13, '#e8485a', 0, .014);
  // lapels stand either side of the collar pass, red-piped
  for (const [x, w] of [[-6.75, 4.5], [3.75, 4.5]]) {
    a.box(x, 18.35, -.75, w, .7, 4.6, '#ffffff', 'cloth'); a.box(x, 18.75, -.75, w - .6, .14, .3, '#e8485a', 'cloth'); a.box(x, 18.75, .9, w - .6, .14, .3, '#e8485a', 'cloth');
    for (const e of [-1, 1]) a.box(x, 17.2, -.75 + e * 2.32, w - .1, 1.8, .14, '#f4ead0', 'cloth');
  }
  // the lapels turned down over the walls that face you, each with a button
  for (const x of [-6.75, 3.75]) { for (let i = 0; i < 5; i++) a.box(x, 17.4 - i * .8, 1.56, 4.3 - i * .85, .82, .14, i % 2 ? '#e8e4f4' : '#ffffff', 'cloth'); a.box(x, 17.3, 1.68, .8, .8, .16, '#ffd27a', 'metal', 0, 0, PI / 4); }
  // the chin and its stubble, then the moustache along the ridge to the nose
  for (let i = 0; i < 46; i++) { const x = 1 + noise(i, 61) * 14, z = -42 + noise(61, i) * 16, y = gy(a, x, z, 26, -99); if (y < 15) continue; a.box(x, y + .09, z, .12, .2, .12, '#8a5a50', 'fur'); }
  for (const [x, y, z, t] of [[8, 18, -36, .5], [10.4, 18, -42, -.7], [14.5, 22, -41, -.2], [19.5, 24, -37, .4]]) for (let i = 0; i < 6; i++) a.box(x + cos(t) * i * .7, gy(a, x + cos(t) * i * .7, z - sin(t) * i * .7, 30, y) + .1, z - sin(t) * i * .7 + .4, 1, .34, .5, i % 2 ? '#e8e4f4' : '#d4cce8', 'fur', 0, t + i * .2);
  // on top: the tip of the nose, both nostrils and a freckle or two
  a.box(17.4, 24.7, -34, 3.6, 1.5, 2.6, skin); a.box(17.4, 25.8, -34.2, 2.4, .8, 1.8, '#f0b494');
  for (const x of [22.6, 25.4]) { paint(a, x, 24, -33.6, 1.7, 2, '#8a4a50', 0, .004); paintRing(a, x, 24, -33.6, 1.15, skinD, 14, .3, .008); }
  for (let i = 0; i < 9; i++) paint(a, 14.5 + noise(i, 3) * 11, 24, -28 + noise(3, i) * 6, .3, .3, '#c8786a', 0, .002 + i * .0004);
  // the spectacles he fell asleep in, lying across the bridge of his nose
  for (const x of [16.4, 23.6]) { ring(20, t => a.box(x + sin(t) * 2.7, 24.14, -24.4 + cos(t) * 2.7, .95, .26, .3, '#e8c060', 'metal', 0, t)); paint(a, x, 24, -24.4, 3.9, 3.9, '#a8d8f8', PI / 4, .002); paint(a, x - .6, 24, -25, 1.6, .3, '#e8f8ff', PI / 4, .012); }
  a.box(20, 24.2, -24.4, 2, .24, .3, '#e8c060', 'metal'); for (const e of [-1, 1]) beam(a.box, [20 + e * 6.3, 24.15, -24.4], [20 + e * 7.4, 24.1, -30], .24, '#e8c060', 'metal');
  // knuckles, a freckle and creases on the open hand
  for (const x of [-28.5, -24, -19.5, -15]) { for (const [z, w] of [[25, 2.6], [29, 2.1]]) { a.box(x, 9.07, z, w, .14, .7, '#d89478'); a.box(x, 9.11, z, w * .6, .12, .35, '#f0b89c'); } }
  // the sleeping face beyond the nose: closed eyes the size of rooms, brows, cheeks, mouth
  const F = -52, fx = -1;
  const slab = (x, y, z, w, h, d, c, k = 'plain', rz = 0) => a.far(x, y, z, w, h, d, c, k, 0, 0, rz);
  slab(fx, 14, F - 2, 40, 34, 4, skin); slab(fx, 32.5, F - 2.4, 34, 5, 3.6, skin); slab(fx, -4, F - 2.4, 30, 4, 3.6, skin);
  for (const e of [-1, 1]) {
    slab(fx + e * 21.4, 13, F - 3, 3.4, 22, 3.4, skin); slab(fx + e * 23.6, 13, F - 3.4, 2.4, 9, 3, skinD);
    slab(fx + e * 10, 25.6, F + .5, 10, 4.6, 1.2, '#f4bc9c'); slab(fx + e * 10, 28.1, F + .7, 8.4, 1, 1, skin);
    for (let i = -3; i <= 3; i++) { const y = 23 + i * i * .18; slab(fx + e * 10 + i * 1.45, y, F + 1.3, 1.6, .7, .4, '#5a2e3a', 'plain', i * .26); slab(fx + e * 10 + i * 1.6, y - .85, F + 1.3, .3, 1.1, .3, '#5a2e3a', 'plain', i * .2); }
    slab(fx + e * 10.2, 30, F + .4, 11, 1.6, 1.2, '#c8c0e0', 'fur', -e * .1);
    slab(fx + e * 13, 14, F + .25, 6, 4.6, .6, '#f0909a');
  }
  slab(fx, 18, F + 1, 5, 11, 3, skin);
  for (let i = -10; i <= 10; i++) slab(fx + i * 1.6, 9.4 - abs(i) * .3 + (i % 2) * .2, F + 1.7, 1.8, 2.6, 1.2, i % 2 ? '#e8e4f4' : '#d4cce8', 'fur', i * .05);
  const mouth = a.group(fx, 5.4, F + 1.6, (b, l) => { b.box(0, 0, 0, 8, 2.8, .6, '#8a3048'); b.box(0, 1.7, .1, 8.8, .8, .8, '#d87080'); b.box(0, -1.7, .1, 8.8, .9, .8, '#d87080'); l.box(0, -.7, .34, 3.6, .5, .1, '#ff8aa0'); });
  // the nightcap flopping east, with a bell of fluff
  for (let i = 0; i < 9; i++) { const t = i / 8, w = 38 - i * 3.6; slab(fx + t * t * 24, 36 + i * 2.5 - t * t * 8, F - 3, w, 2.9, 5 - t * 2, i % 2 ? '#c8405a' : '#e8657a', 'cloth', -t * t * .55); }
  slab(fx, 35, F - 1.8, 40, 2.4, 6, '#fff6f0', 'snow');
  for (const ry of [0, .785]) a.far(fx + 27, 46, F - 3, 6, 6, 6, '#ffffff', 'fur', 0, ry, 0);
  // pillow mountains behind everything, the headboard and the four posts
  for (const [x, y, z, w, h, d] of [[-34, -2, -50, 26, 18, 9], [32, -3, -50, 24, 16, 9], [-50, -4, -30, 8, 14, 24], [-36, 6, -52, 16, 14, 6]]) a.far(x, y, z, w, h, d, linen, 'cloth');
  for (let x = -46; x <= 46; x += 4) { a.far(x, -4, -57, 3.9, 30, 2.4, x % 8 ? wood : woodD, 'wood'); a.box(x, -4.8, 48, 4, 9, 1.6, x % 8 ? wood : woodD, 'wood'); }
  for (const x of [-48, 48]) for (let z = -46; z <= 46; z += 4) a.box(x, -5.6, z, 1.6, 8, 4, z % 8 ? wood : woodD, 'wood');
  for (const [x, z, h] of [[-48, -54, 34], [48, -54, 34], [-48, 50, 14], [48, 50, 14]]) { a.box(x, (h - 12) / 2, z, 3.6, h + 12, 3.6, wood, 'wood'); a.box(x, h + .5, z, 4.6, 1, 4.6, woodD, 'wood'); turned(a, x, z, h + 1, [[1.2, 1.4, '#e8c060'], [2, 2.3, '#e8c060'], [1.2, 1.4, '#c89a40']]); }
  // a teddy the size of a house leans on the west side of the bed
  const bear = '#b87a48', bearL = '#e8bc84', tx = -52, tz = 18;
  a.box(tx, 0, tz, 7, 19, 13, bear, 'fur'); a.box(tx + 3.55, 1, tz, .3, 11, 8, bearL, 'fur');
  a.box(tx, 16, tz, 8, 9, 11, bear, 'fur'); a.box(tx + 4.3, 14.2, tz, 1.6, 4, 5, bearL, 'fur'); a.box(tx + 5.2, 15.6, tz, .5, 1.5, 2, '#3a1e14');
  for (const e of [-1, 1]) { a.box(tx + 4.05, 18, tz + e * 2.8, .4, 1.5, 1.5, '#2a140e'); a.box(tx, 22, tz + e * 5.6, 2.8, 4.4, 4.4, bear, 'fur'); a.box(tx + 1.45, 22, tz + e * 5.6, .3, 2.4, 2.4, bearL); a.box(tx + 2.4, 6, tz + e * 7.6, 7, 3.6, 3.6, bear, 'fur'); }
  a.box(tx + 3.8, 10.4, tz, .5, 1.4, 11, '#c8283a', 'cloth'); for (const e of [-1, 1]) a.box(tx + 4, 10.4, tz + e * 1.6, .6, 2.4, 2.2, '#e8485a', 'cloth', e * .4);
  // the bedside candle tower
  turned(a, 54, 14, -12, [[1.2, 6, woodD, 'wood'], [10, 4.4, wood, 'wood'], [1, 5.6, woodD, 'wood'], [1, 3, '#e8c060'], [1.4, 4.4, '#e8c060'], [20, 2, '#f8ecd8'], [.6, 2.3, '#f8ecd8']]);
  for (const [dx, l] of [[2, 5], [-1.8, 8], [.6, 3]]) a.box(54 + dx, 22.4 - l / 2, 14 + (dx === .6 ? 2 : 0), .8, l, .8, '#fff6e8');
  a.box(54, 23.4, 14, .3, 1.6, .3, '#3a2a1a'); a.glow(54, 25, 14, 1.4, 2.6, 1.4, '#ffb347', 0, PI / 4); a.fire(54, 24.2, 14, ['#ffb347', '#ff7a3d'], 2.4);
  // the slipper's fluffy rim round the home gate, open on the side you arrive by
  for (let i = 0; i < 7; i++) { a.box(27.9 + i * 2, 9, -10, 1.9, 2 + i * .25, .9, '#5a8ac8', 'fur'); a.box(40, 9.2, -9.2 + i * 1.6, .9, 2.6 - abs(i - 3) * .2, 1.5, '#4a78b8', 'fur'); }
  a.box(34, 8.02, -4, 9, .03, 6, '#c8e0f8', 'fur');
  // under the bed: dust bunnies, lost things, springs, and the glow of dropped buttons
  for (let i = 0; i < 70; i++) {
    const x = -20 + noise(i, 1) * 36, z = -16 + noise(i, 2) * 17, y = gy(a, x, z, -3, -99);
    if (y < -7 || y > -5) continue;
    const r = .25 + noise(i, 3) * .7;
    if (noise(i, 4) > .3) a.box(x, y + r * .35, z, r * 1.2, r * .7, r * 1.2, i % 3 ? '#8a80a8' : '#a89cc0', 'fur', 0, i, 0);
    else a.glow(x, y + .08, z, .42, .14, .42, ['#8affe8', '#ffd27a', '#ff8ac8'][i % 3], 0, i);
  }
  for (const [x, z] of [[-13, -9.8], [-1, -12], [9.8, -1.2], [-9, -2.6]]) for (let i = 0; i < 7; i++) a.box(x + sin(i * 1.6) * .42, -5.9 + i * .52, z + cos(i * 1.6) * .42, .8, .2, .8, '#9aa0b8', 'metal', 0, i * .8, .14);
  for (const [x, z] of [[-10, -6], [0, -6], [8, -8], [6, -16]]) a.glow(x, -2.1, z, .5, .24, .5, '#ffd27a', 0, PI / 4);
  // the floorboards round the start, the sock that snores, and lanterns along the ways
  a.box(5, 3.75, 31, 6.4, .14, 3.4, '#70b094', 'cloth'); for (let i = 0; i < 4; i++) a.box(2.6 + i * 1.6, 3.86, 31, .5, .1, 3.44, '#f4ead0', 'cloth');
  for (const [x, z] of [[33.4, 27.2], [23.5, 33.5], [31.4, 16.2], [-37.6, 36], [-10, 21], [30, -13], [-30.5, -10], [15, 2]]) { const y = gy(a, x, z); a.box(x, y + .55, z, .18, 1.1, .18, woodD, 'wood'); a.glow(x, y + 1.35, z, .46, .5, .46, '#ffd27a', 0, PI / 4); a.box(x, y + 1.7, z, .7, .18, .7, '#c8405a', 'cloth'); }
  // bare sheet: creases, lost buttons and a thimble
  for (let i = 0; i < 150; i++) { const x = -43 + noise(i, 21) * 86, z = -43 + noise(21, i) * 86; if (abs(gy(a, x, z, 99, -99)) > .2) continue; a.box(x, .015 + (i % 3) * .003, z, 2 + noise(i, i) * 3, .02, .14, i % 2 ? '#c8c0e4' : '#e8e4f8', 'cloth', 0, noise(i, 5) * 3); }
  for (const [x, z, c] of [[-20, 36, '#e8485a'], [39, 22, '#5ac8ff'], [21, -16, '#f0b848']]) { turned(a, x, z, gy(a, x, z), [[.3, 1, c], [.14, .82, '#ffffff']]); for (const e of [-1, 1]) a.box(x + e * .28, .46, z, .2, .08, .2, '#3a2a4a'); }
  // dreams: Z's from his mouth, a drifting feather
  const zs = [0, 1, 2, 3].map(i => a.group(fx - 6, 10, F + 4, (b, l) => { const q = .7 + i * .4; l.box(0, q, 0, q * 2, q * .42, .3, '#ffffff'); l.box(0, 0, 0, q * .42, q * 2.5, .3, '#ffffff', 'plain', 0, 0, -.7); l.box(0, -q, 0, q * 2, q * .42, .3, '#ffffff'); }));
  const feather = a.group(-4, 30, -10, (b, l) => { b.box(0, 0, 0, .16, .12, 3.6, '#c8b0e8', 'fur'); for (let i = -6; i <= 6; i++) { const w = 1.3 - abs(i) * .15; for (const e of [-1, 1]) l.box(e * w / 2, 0, i * .26, w, .06, .24, i % 2 ? '#ffffff' : '#e8e0ff', 'plain', 0, -e * .5, 0); } });
  a.anim((dt, t) => {
    const out = .5 - .5 * cos(TAU * t / 6);
    mouth.scale.y = .25 + out * 1.1;
    zs.forEach((g, i) => { const u = (t / 6 + i / 4) % 1; g.position.set(fx - 7 - u * 10, 9 + u * 24, F + 4 + sin(u * TAU) * 2); g.scale.setScalar(.35 + u * .9); });
    feather.position.set(-4 + sin(t * .21) * 14, 30 + sin(t * .7) * 1.6, -6 + cos(t * .17) * 12); feather.rotation.set(sin(t) * .2, t * .3, sin(t * 1.3) * .35);
  });
  gateDress(a, m, { a: [4.6, 5, 13.6], b: [-30.6, 9, 9.4], c: [3.6, 14, -19.4] });
  a.sparkle(-6, 20, -12, 14, ['#ffffff', '#ffd0e8'], 2.5, .3); a.sparkle(20, 28, -30, 8, ['#d8c8ff'], 2, .8); a.sparkle(-4, -3, -6, 7, ['#8affe8', '#ffd27a'], 2, .2);
}

const TOES = [[22.5, 28.5, 5.45], [19.5, 29.9, 5.9], [16.5, 29.9, 6.35], [13.5, 29.9, 6.8]];
const sleeper = finish({
  id: 'sleeper', name: 'The Sleeping Giant', line: 'Do not wake him. He breathes, the hills move.', arriveName: 'The headboard arch',
  theme: { sky: ['#241a50', '#e89ab0'], fog: [58, 165], sun: '#ffd6c8', light: [.86, .76, .9], air: ['#ffffff', '#ffd0e8'], abyss: { type: 'cloud', colors: ['#3a2a6a', '#6a4e8a', '#c890b0'] } },
  floorY: -14, cast: 'sleeper', feel: 'wacky',
  palette: { top: '#c87aa8', side: '#8a5288', under: '#4e2c62', trim: '#ffe8d0', pattern: 'cloth' },
  skins: {
    sheet: { top: '#b4aad4', side: '#8478ac', under: '#544878', trim: '#e8e0ff', pattern: 'cloth' },
    seam: { top: '#a05a94', side: '#74406e', under: '#46264a', trim: '#ffd8a0', pattern: 'cloth' },
    quiltB: { top: '#6a8ac8', side: '#4e5e9a', under: '#303864', trim: '#ffe8d0', pattern: 'cloth' },
    quiltG: { top: '#70b094', side: '#467a6c', under: '#2a4a48', trim: '#fff0c8', pattern: 'cloth' },
    quiltY: { top: '#d8ac54', side: '#a0743a', under: '#5a3e28', trim: '#fff4d0', pattern: 'cloth' },
    quiltR: { top: '#c85a68', side: '#8a3a4c', under: '#52202e', trim: '#ffe8d0', pattern: 'cloth' },
    shirt: { top: '#eee4c8', side: '#a8b0d8', under: '#5a5c90', trim: '#5a78c8', pattern: 'cloth' },
    skin: { top: '#e0a084', side: '#c8846c', under: '#8a5450', trim: '#ffd8c8', pattern: 'plain' },
    linen: { top: '#f0ecfc', side: '#b4a8d4', under: '#7a6ca0', trim: '#ffffff', pattern: 'cloth' },
    boards: { top: '#8a5c3c', side: '#5a3a28', under: '#2a1a14', trim: '#d8a868', pattern: 'wood' },
    button: { top: '#ffd27a', side: '#c89a40', under: '#6a4a1a', trim: '#fff6c8', pattern: 'metal' },
    wood: { top: '#a46c44', side: '#7a4a2e', under: '#4a2a20', trim: '#e8bc78', pattern: 'wood' }
  },
  land: {
    cell: 1.5, box: [-45, -45, 45, 45], base: -11, y: 0, seed: 3, skin: 'sheet', rock: 'seam',
    ops: [
      // the sheet is rumpled: ripples everywhere, and folds of it heaped into little hills
      { op: 'bumps', shape: R(-45, -45, 45, 45), amp: .2, freq: .28 },
      { op: 'hill', at: [-7, 34], r: 6.5, y: 3, r1: .5 }, { op: 'hill', at: [38, 19], r: 5.5, y: 2.6 },
      { op: 'hill', at: [-38, -10], r: 6.5, y: 3 }, { op: 'hill', at: [19, -6], r: 6, y: 2.6 },
      // the foot under the quilt, and four toes past the end of it
      lv(R(3, 12, 21, 27), 5),
      ...[[22.5, 28.5, 5.45], [19.5, 29.9, 5.9], [16.5, 29.9, 6.35], [13.5, 29.9, 6.8]].map(([x, z, y]) => up(O(x, z, 1.6), y)),
      // the open hand, its forearm, and four fingers with raised tips
      lv(cut(-33, 7.5, -13.5, 25.5, 2), 9),
      lv(R(-28.5, 0, -10.5, 9), 9),
      lv(R(-30, 25.5, -27, 33), 9), lv(R(-25.5, 25.5, -22.5, 33), 9), lv(R(-21, 25.5, -18, 33), 9), lv(R(-16.5, 25.5, -13.5, 33), 9),
      // the belly shelf, the chest above it, the chin, the nose, the pillow and a slipper
      lv(cut(-12, -3, 9, 9, 1.5), 9),
      lv(cut(-18, -21, 6, -3, 3), 14),
      lv(cut(13.5, -36, 27, -21, 1.5), 24),
      lv(cut(-39, -31.5, -25.5, -18, 1.5), 10),
      lv(cut(27, -10.5, 40.5, 1.5, 1.5), 8),
      tint(cut(3, 12, 21, 27, 0), 'quiltY', { y: 5 }), tint(R(3, 19.5, 12, 27), 'quiltR', { y: 5 }),
      tint(R(-33, -1.5, -10.5, 33), 'skin', { y: 9 }), tint(R(-12, -3, 9, 9), 'quiltG', { y: 9 }),
      tint(R(-18, -21, 6, -3), 'shirt', { y: 14 }), tint(R(13.5, -36, 27, -21), 'skin', { y: 24 }),
      tint(R(-39, -31.5, -25.5, -18), 'linen', { y: 10 }), tint(R(27, -10.5, 40.5, 1.5), 'quiltB', { y: 8 }),
      // the knee: a fold that winds from the foot to the belly
      way([[12, 5, 13.5], [12, 7, 9], [8, 9, 5]], 4.5, { skin: 'quiltB' }),
      // the collar pass, the only way up to the chest, between two lapels
      way([[-2.25, 9, 7], [-2.25, 11.5, 1.5], [-2.25, 11.5, -.5], [-2.25, 14, -6]], 4.5, { skin: 'shirt' }),
      up(R(-9, -3, -4.5, 1.5), 18), up(R(0, -3, 6, 1.5), 18),
      // the chin ridge, the only way up to the nose, pinched between two nostril rocks at its gate
      way([[1.5, 14, -18], [6, 16, -25], [5.25, 18, -31], [5.25, 18, -36], [11, 21, -40.5], [17, 23.5, -38], [18, 24, -33]], 4.5, { skin: 'skin' }),
      up(R(0, -36, 3, -33), 22), up(R(7.5, -36, 10.5, -33), 22),
      // shoulder to pillow, foot to slipper, floorboards to foot, sheet to hand
      way([[-16, 14, -18], [-22, 12, -22], [-27, 10, -24]], 4.5, { skin: 'linen' }),
      way([[19, 5, 14], [28, 6.5, 13], [32.5, 8, 3], [31, 8, -1]], 4.5, { skin: 'quiltR' }),
      way([[36, 0, 25], [31, 2, 19], [24, 4.6, 17], [20, 5, 18]], 4.5, { skin: 'quiltB' }),
      way([[-40.5, 0, 36], [-40.5, 4.2, 24], [-35, 8, 16], [-30, 9, 14]], 4.5, { skin: 'quiltB' }),
      // the knob by his wrist that the pocket stands on
      lv(R(-36, -1.5, -27, 7.5), 9),
      // under the bed: two ramps down and the long dark between them
      way([[27, 0, -16], [21, -3, -12], [15, -6, -6], [12, -6, -6]], 4.5, { skin: 'boards' }),
      way([[-30, 0, -10], [-24, -3, -6], [-17, -6, -6], [-14, -6, -6]], 4.5, { skin: 'boards' }),
      tunnel([[12, -6, -6], [6, -6, -6], [-6, -6, -6], [-14, -6, -6]], 6, 4.5, { skin: 'boards', under: 'ribs' }),
      hall(R(-1.5, -12, 9, 0), -6, 4.5, { skin: 'boards' }),
      tunnel([[3, -6, -10.5], [6, -6, -17]], 4.5, 4, { skin: 'boards' })
    ]
  },
  flags: ['pocket'],
  pieces: [
    // the sock that snores
    room(5, 0, 31, 8, 5, { h: 3.6, roof: 'cave', roofWalk: true, open: true, skin: 'quiltG', doors: [{ side: 'w', w: 3 }] }),
    // the thumb bridge from foot to hand
    bridge([3.6, 5, 15.9], [-13.8, 9, 20.1], { w: 2.6, sag: .4 }),
    // ways up: his nightshirt's hem and the quilt's edge to climb, a button that rises as he breathes
    climb([3, 18.6], [3, 24], 0, 5, -PI / 2, 'cloth'),
    climb([-9, 9], [-3, 9], 0, 9, 0, 'cloth'),
    disc(7.5, 5, 10.5, 1.8, { heave: { amp: 4, period: 6 }, skin: 'button', thick: .7 }),
    lift(10.5, 0, 1.5, 3, 3, [0, 9, 0], { speed: 3.5, skin: 'quiltY' }),
    // a feather bed throws you onto the hand
    spring(-6, 0, 24, [-16, 9, 18], { h: 4, kind: 'spring' }),
    // down: the sheet from the pillow, a loose thread from the nose to the floorboards, another to the slipper
    zip([-31, 10, -19.5], [-20, 9, 12], { speed: 11, shortcut: true }),
    zip([25.5, 24, -22], [34, 0, 33], { speed: 16, shortcut: true }),
    zip([26.5, 24, -23], [33, 8, -7], { speed: 12 }),
    // the slipper's lace, run down to the floorboards
    zip([35.4, 8, 0.75], [31, 0, 29], { speed: 11, shortcut: true }),
    // the teddy's pocket, on the wrist
    room(-31.5, 9, 3, 7.4, 6.6, { h: 4, roof: 'dome', skin: 'quiltY', doors: [{ side: 'e', w: 3, when: { flag: 'pocket' } }] })
  ],
  switches: [pair('pocket', -28.4, 9, 19.4)],
  gates: [
    { id: 'g1', x: -2.25, y: 11.5, z: .4, w: 5, yaw: 0, needs: ['a', 'b'], any: true },
    { id: 'g2', x: 5.25, y: 18, z: -34.5, w: 6, yaw: 0, needs: ['c'] }
  ],
  start: [30, 0, 31], exit: [35, 8, -4],
  sites: {
    a: site(12, 5, 20, 16, 14), b: site(-22, 9, 16, 16, 14), c: site(-6, 14, -12, 18, 14), top: site(20, 24, -28, 8, 8),
    lm: site(-32, 10, -24, 12, 12), hide: site(4, -6, -6, 10, 10), npc: site(27, 0, 32, 3, 3), s0: site(4.6, 5, 15.9, 2, 2), s1: site(-14.4, 9, 20.1, 2, 2)
  },
  graph: 'b|a > c > top',
  checkpoints: [[30, 0, 31], [12, 5, 20], [-22, 9, 16], [0, 9, 5], [-6, 14, -12], [-32, 10, -24], [34, 8, -4], [20, 24, -28], [4, -6, -6]],
  secrets: [[24, 24, -34], [-32, 9, 3], [6, -6, -16.5]],
  chests: [[-28.5, 9, 30], [37.5, 8, -8], [-36, 10, -28], [6, -6, -14]],
  nooks: [[13.5, 6.8, 29.9], [-15, 9, 32.3], [-32, 9, 3], [6, -6, -16.5], [-36, 10, -28], [2.4, 0, 31], [38, 8, -8]],
  zones: [
    { x: 30, y: 0, z: 31, r: 5, yaw: .8, pitch: .5, dist: 9 },
    { x: -2, y: 11, z: 2, r: 7, h: 5, pitch: .8, dist: 8.4 },
    { x: 5, y: 18, z: -34, r: 8, h: 5, pitch: .75, dist: 8.6 },
    { x: 20, y: 24, z: -28, r: 8, yaw: -.6, pitch: .7, dist: 9 },
    { x: -2, y: -6, z: -6, w: 36, d: 12, h: 4, pitch: .5, dist: 5.4, fog: { near: 9, far: 34, color: '#1c1230' } }
  ],
  volumes: [{ k: 'dark', x: -2, y: -7, z: -6, w: 36, h: 5.2, d: 22, ambient: .46 }],
  lights: [{ at: [-10, -2.1, -6], r: 9 }, { at: [0, -2.1, -6], r: 9 }, { at: [8, -2.1, -8], r: 8 }, { at: [6, -2.1, -16], r: 7 }],
  walkFlags: ['pocket'],
  find: { id: 'sock', name: 'The Snoring Sock', at: [8.5, 0, 31], r: 2, v: 'HIT', p: { targets: [{ x: 7.6, y: 0, z: 31 }] } },
  props: ['patchwork quilt hills', 'house-sized teddy', 'bedside candle tower', 'snoring sock tunnel', 'drifting feather', 'giant nightcap'],
  mechanic: { id: 'breathing', family: 'heave' },
  art: sleeperArt
}, { at: [30, 0, 36], yaw: PI }, { at: [35, 8, -8], yaw: 0 });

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
  gateDress(a, m, { a: [7, 4, 22.6] }, iron);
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
  // the two ways up off the pipe floor (its cannon sleeps until the floor is won): the pressure walk and the ladder
  gates: [
    { id: 'g1', x: 10, y: 4.3, z: 25.8, w: 3.2, yaw: 0, needs: ['a'] },
    { id: 'g2', x: 9, y: 12, z: 10, w: 3, yaw: 0, needs: ['a'] }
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
// A deep brick cutting: three lock chambers sunk in the town bank round a drowned basin, canal tunnels under
// the hill between them, a sluice chamber in the pier and the lock house standing over it all.
const LOCK_CLIMBS = [[14, 1, 4], [0, 15, 5], [20.7, -7.5, 2]];
function locksArt(a) {
  const m = shadow_locks, F = m.floorY, brick = ['#8a4c44', '#74403e', '#9a5a48'], stone = '#c8a878', iron = '#3a4a46', timber = '#5c4030', timberD = '#44301f', jade = '#8affc8', amber = '#ffc25a';
  // brick courses on every wall of the cutting, with a stone band where an old waterline was
  hang(a, [-45, -45, 45, 45], (x, z, i, j) => brick[(i + j * 2) % 3], 'brick', { min: 3, max: 2.4, skip: LOCK_CLIMBS });
  // lamplit niches bricked into the chamber walls
  const niche = (x, y, z, yaw) => { const s = sin(yaw), c = cos(yaw); a.box(x + s * .08, y + 1.5, z + c * .08, 1.6, 2, .16, '#14201e', 'plain', 0, yaw); a.box(x + s * .14, y + 2.6, z + c * .14, 2, .34, .22, stone, 'stone', 0, yaw); a.glow(x + s * .2, y + 1.3, z + c * .2, .44, .7, .12, amber, 0, yaw); a.box(x + s * .18, y + .42, z + c * .18, 1.9, .24, .34, stone, 'stone', 0, yaw); };
  for (const x of [17.5, 24]) niche(x, 0, -2, 0);
  for (const x of [-10, -4, 2]) niche(x, 6, 33, PI);
  for (const z of [-7, -1, 5]) niche(-33, 12, z, PI / 2);
  for (const x of [22, 30]) niche(x, 6, -31, 0);
  for (const z of [2, 9, 16]) niche(30, 0, z, -PI / 2);
  // lock gates standing in the drowned basin, leaves ajar, each with its pair of lamps
  const lockGate = (x, z, yaw, top) => {
    const f = frame(a, x, 0, z, yaw), h = top - F;
    for (const e of [-1, 1]) {
      f.box(e * 3.4, top - h / 2, 0, 1.4, h, 1.8, brick[2], 'brick'); f.box(e * 3.4, top + .3, 0, 1.8, .6, 2.2, stone, 'stone'); f.glow(e * 3.4, top + 1.2, 0, .55, .8, .55, amber); f.box(e * 3.4, top + 1.75, 0, .8, .2, .8, iron, 'metal');
      for (let i = 0; i < 4; i++) f.box(e * (.4 + i * .7), top - 1.4 - h / 2 + .7, (1.6 - i) * .26, .74, h - 1.4, .5, i % 2 ? timber : timberD, 'wood', 0, e * .34, 0);
      f.box(e * 1.5, top - .9, .25, 3, .35, .7, iron, 'metal', 0, e * .34, 0);
    }
  };
  lockGate(-6, -10, 0, -1); lockGate(-6, 4, 0, -3);
  // jar barges adrift in the basin: the guests' shadows, going out by water
  const fleet = a.group(0, -6 + .1, 0, (bd, l) => {
    for (const [x, z, yaw] of [[-8, -3, .5], [-8.5, 9, -1.2], [8, -15.6, 1.5]]) {
      const c = cos(yaw), n = sin(yaw), put = w => (lx, y, lz, sx, sy, sz, col, kind, rx = 0, ry = 0, rz = 0) => w.box(x + lx * c + lz * n, y, z - lx * n + lz * c, sx, sy, sz, col, kind, rx, ry + yaw, rz), b = put(bd), g = put(l);
      b(0, .25, 0, 2.2, .6, 5.6, timberD, 'wood'); b(0, .6, 0, 2.5, .2, 5.2, timber, 'wood'); for (const e of [-1, 1]) b(0, .5, e * 3, 1.5, .6, 1, timberD, 'wood', -e * .35);
      for (let i = 0; i < 3; i++) for (const e of [-1, 1]) { const q = -1.4 + i * 1.3; g(e * .55, 1.15, q, .56, .82, .56, i % 3 ? '#4ab8a0' : '#6a5ab8'); b(e * .55, 1.66, q, .66, .2, .66, stone, 'metal'); }
      b(0, 2.6, -2.2, .2, 3.8, .2, timber, 'wood'); g(.6, 3.7, -2.2, .46, .66, .46, amber);
    }
  });
  a.anim((dt, t) => { fleet.position.y = -5.9 + sin(t * .9) * .14; });
  // windlasses with their paddles, mooring posts and lamps
  const windlass = (x, y, z, c) => { for (const e of [-1, 1]) a.box(x + e * .55, y + .6, z, .2, 1.2, .5, iron, 'metal'); a.box(x, y + 1, z, 1.3, .16, .16, stone, 'metal'); ring(8, t => a.box(x + .72, y + 1 + sin(t) * .42, z + cos(t) * .42, .12, .16, .16, c, 'metal', t, 0, 0)); };
  for (const [x, y, z, c] of [[19.4, 0, -.9, '#e8485a'], [29, 0, -.6, '#ffd23a'], [-13, 6, 17.6, '#8affc8'], [-13, 6, 27, '#8affc8'], [-32.4, 12, 8, '#e8485a']]) windlass(x, y, z, c);
  const lamp = (x, y, z, h = 3, c = jade) => { a.box(x, y + h / 2, z, .2, h, .2, iron, 'metal'); a.glow(x, y + h + .35, z, .5, .7, .5, c, 0, PI / 4); a.box(x, y + h + .8, z, .75, .2, .75, iron, 'metal'); a.sparkle(x, y + h, z, .8, ['#f4f0c0'], .5, .1); };
  for (const [x, y, z] of [[41, 12, 38], [29, 12, 25.5], [15.2, 0, 17], [6, 6, 16.6], [-12.8, 6, 16.4], [-32.6, 12, -11.4], [-15.4, 12, 8], [-13.6, 22, -21.6], [-2.4, 22, -21.6], [20.4, 6, -29.8], [33, 6, -29.8], [13, 4, -10.6]]) lamp(x, y, z);
  for (const [x, y, z] of [[14.6, 0, 8], [14.6, 0, 12], [-13.4, 6, 20], [-14.6, 12, -5], [-14.6, 12, 0], [33.4, 12, 25]]) { a.box(x, y + .5, z, .42, 1, .42, timber, 'wood'); a.box(x, y + 1.08, z, .56, .18, .56, stone, 'metal'); a.box(x, y + .72, z, .52, .14, .52, '#d8c8a0', 'cloth'); }
  // boat crane on the low quay, casks and ropes about the chambers
  { const x = 16, z = 9; a.box(x, 3, z, .5, 6, .5, timber, 'wood'); beam(a.box, [x, 6, z], [x - 4, 6.8, z], .34, timber, 'wood'); beam(a.box, [x, 4, z], [x - 2.4, 6.3, z], .22, iron, 'metal'); beam(a.box, [x - 3.8, 6.6, z], [x - 3.8, 3.2, z], .1, '#d8c8a0', 'cloth'); a.box(x - 3.8, 2.6, z, 1.3, 1.1, 1.3, timberD, 'wood', 0, .4); a.box(x - 3.8, 2.6, z, 1.36, .2, 1.36, iron, 'metal', 0, .4); a.glow(x, 6.4, z, .3, .4, .3, jade); }
  for (const [x, y, z] of [[28.4, 0, 16.6], [-11.6, 6, 30.8], [-32.4, 12, 3], [32.4, 6, -19]]) { turned(a, x, z, y, [[.25, .5, iron, 'metal'], [.7, .6, timber, 'wood'], [.25, .5, iron, 'metal']]); for (let i = 0; i < 3; i++) paintRing(a, x + 1.5, y, z, .7 - i * .2, '#d8b878', 14, .16, .006 + i * .006); }
  // the green lamp over the lock house, sweeping its beams across the cutting
  const hx = -8, hz = -28.5;
  ring(8, t => a.box(hx + sin(t) * 2, 28.6, hz + cos(t) * 2, .24, 2.6, .24, iron, 'metal'));
  turned(a, hx, hz, 26.6, [[.6, 2.6, stone, 'stone']]);
  a.glow(hx, 28.6, hz, 2, 2.4, 2, jade, 0, PI / 4); turned(a, hx, hz, 29.9, [[.6, 3, '#2a5a58', 'roof'], [.8, 2.2, '#346a66', 'roof'], [.8, 1.4, '#2a5a58', 'roof'], [2.2, .3, stone, 'metal']]);
  const beamG = a.group(hx, 28.6, hz, (b, l) => { for (const e of [-1, 1]) { l.box(e * 5, 0, 0, 7, .3, .3, '#d8ffe8'); l.box(e * 9.4, 0, 0, 1.6, .7, .7, '#8affc8'); } });
  a.anim((dt, t) => { beamG.rotation.y = t * .45; });
  // the drowned bell tower standing out of the black water
  const bx = -9.5, bz = -5;
  for (const e of [-1, 1]) for (const f of [-1, 1]) a.box(bx + e * 1.7, -2, bz + f * 1.7, .9, 22, .9, brick[0], 'brick');
  for (const y of [-4, 3]) a.box(bx, y, bz, 4.6, .5, 4.6, stone, 'stone');
  for (let i = 0; i < 4; i++) a.box(bx, 9.3 + i * 1, bz, 4.8 - i * 1.15, 1.05, 4.8 - i * 1.15, i % 2 ? '#2a5a58' : '#346a66', 'roof');
  const bell = a.group(bx, 8.4, bz, (b, l) => { [[1.2, .7, -.6], [1.6, .8, -1.3], [2, .7, -2], [2.5, .4, -2.5]].forEach(([w, h, y], i) => { b.box(0, y, 0, w, h, w, i % 2 ? '#c89048' : '#b07c3c', 'metal'); b.box(0, y - .01, 0, w * .9, h, w * .9, '#a87434', 'metal', 0, PI / 4, 0); }); });
  a.anim((dt, t) => { bell.rotation.z = sin(t * 1.1) * .2; });
  // ivy and moss spilling over the lips of the cutting, green motes on the water
  for (let i = 0; i < 90; i++) {
    const x = -44 + noise(i, 31) * 88, z = -44 + noise(31, i) * 88, y = gy(a, x, z, 99, -99);
    if (abs(y - 25) > .3) continue;
    const s2 = 1 + noise(i, i) * 1.8;
    a.box(x, y + .16, z, s2, .32, s2 * .8, i % 2 ? '#3a6a4a' : '#4a7a52', 'leaf', 0, i);
    if (i % 4 === 0) { a.box(x, y + 1.2, z, .3, 2.4, .3, timberD, 'bark'); a.box(x, y + 2.8, z, 2.2, 1.6, 2.2, '#2e5a44', 'leaf', 0, i); a.box(x, y + 3.8, z, 1.3, .9, 1.3, '#3a6a4a', 'leaf', 0, i + .8); }
  }
  // the roofs of the sleeping town round the lip, one lit window each
  for (let i = 0; i < 40; i++) {
    const t = i / 40 * TAU, r = 58 + noise(i, 3) * 9, x = sin(t) * r, z = cos(t) * r, h = 34 + noise(i, 5) * 12;
    a.far(x, F - 2 + h / 2, z, 7, h, 7, noise(i, 7) > .5 ? '#22363c' : '#2a2c3a', 'brick', 0, t, 0);
    for (let k = 0; k < 2; k++) a.far(x, F - 2 + h + k * 1.6, z, 7.6 - k * 3.8, 1.7, 7.6 - k * 3.8, '#1a2830', 'roof', 0, t, 0);
    if (i % 2) a.glow(x - sin(t) * 3.7, F + h - 4, z - cos(t) * 3.7, 1.1, 1.6, .2, i % 4 === 1 ? amber : jade, 0, t);
  }
  // lamps left in the tunnels, and glow-moss on their roofs
  for (const [x, y, z] of [[10.4, 2.8, 18.6], [-16, 6, 29.6], [-24.4, 9.2, 29.6], [-28.2, 12, 20], [2, -6, 3], [4, -6, 9], [3, -6, -5]]) { a.box(x, y + 3.4, z, .1, .7, .1, iron, 'metal'); a.glow(x, y + 2.9, z, .36, .46, .36, amber, 0, PI / 4); }
  for (let i = 0; i < 60; i++) { const x = -32 + noise(i, 41) * 46, z = -8 + noise(41, i) * 42, y = gy(a, x, z, 13.5, -99); const lid = gy(a, x, z, 99, -99); if (y < -7 || lid < y + 5) continue; a.glow(x, y + .03, z, .18, .03, .18, i % 3 ? '#4ac8a0' : '#6ac8ff', 0, i); }
  // chalked on the floors: the canal, a great key and a lock wheel
  const line = (y, pts, col, w = .24) => { for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], l = hypot(x1 - x0, z1 - z0); paint(a, (x0 + x1) / 2, y, (z0 + z1) / 2, w, l + w * .6, col, Math.atan2(x1 - x0, z1 - z0), i * .0015); } };
  line(0, [[18, 1], [19, 6], [24, 7], [25, 11], [21, 13], [20, 17]], '#4ac8c0', .9);
  for (const [x, z] of [[19, 6], [24, 7], [21, 13]]) { paint(a, x, 0, z, 1.7, .4, '#e8d8a8', .5, .012); paint(a, x, 0, z, .4, 1.7, '#e8d8a8', .5, .014); }
  paintRing(a, -4, 6, 24, 3.4, '#e8b850', 30, .5, .006); for (let i = 0; i < 8; i++) paint(a, -4 + sin(i * PI / 4) * 2, 6, 24 + cos(i * PI / 4) * 2, .26, 3, '#e8b850', i * PI / 4, .012 + i * .001); paint(a, -4, 6, 24, 1.4, 1.4, '#3a4a44', PI / 4, .022);
  paintRing(a, -27, 12, -6, 2.3, '#d8b070', 22, .7, .006); line(12, [[-25.4, -4.4], [-19.4, 2]], '#d8b070', 1); line(12, [[-21, .3], [-19.6, -1]], '#d8b070', .7); line(12, [[-19.8, 1.6], [-18.4, .3]], '#d8b070', .7);
  // loose setts, puddles and weeds underfoot so no floor reads as a slab
  for (const [x0, z0, x1, z1, y] of [[20, 24, 43, 43, 12], [14, -2, 30, 22, 0], [-13, 14, 7, 34, 6], [-33, -9, -16, 9, 12], [20, -31, 34, -17, 6], [-14, -36, -2, -22, 22]]) {
    scatter(a, x0, z0, x1, z1, y, 26, x0 + 50, (x, yy, z, i) => { if (i % 7 === 0) paint(a, x, yy, z, 1.6, 1.1, '#2a5a64', i, .004); else if (i % 7 === 1) a.box(x, yy + .08, z, .18, .16, .18, '#4a7a52', 'leaf', 0, i); else paint(a, x, yy, z, .7 + noise(i, x) * .7, .55, i % 2 ? '#8a6a60' : '#c0a090', (i % 3) * .5, .003 + (i % 5) * .0006); });
  }
  { const x = 37, z = 36; a.box(x, 12.9, z, 2.4, .8, 1.4, timber, 'wood'); for (const e of [-1, 1]) for (const g of [-.8, .8]) a.box(x + g, 12.45, z + e * .82, .9, .9, .16, iron, 'metal', 0, 0, PI / 4); for (let i = 0; i < 3; i++) a.glow(x - .7 + i * .7, 13.55, z, .5, .6, .5, i % 2 ? '#4ab8a0' : '#6a5ab8'); beam(a.box, [x + 1.2, 12.9, z], [x + 2.8, 12.5, z], .18, timber, 'wood'); }
  for (const [x, z] of [[21.5, 41], [23, 41.6], [22.4, 39.6]]) turned(a, x, z, 12, [[.25, .62, iron, 'metal'], [.9, .72, timber, 'wood'], [.25, .62, iron, 'metal']]);
  { const x = 31.5, z = 41.5; a.box(x, 13.2, z, .22, 2.4, .22, timber, 'wood'); a.box(x, 14.3, z, 2.6, .9, .18, timberD, 'wood'); a.glow(x - .3, 14.3, z + .1, 1.6, .16, .04, amber); a.glow(x - 1.05, 14.3, z + .1, .5, .5, .04, amber, 0, 0, PI / 4); }
  // the drowned cellar: its door in the far wall, and shelves of jars that still glow
  a.box(6, -4.6, -8.9, 2.4, 2.8, .2, timberD, 'wood'); for (const y of [-5.4, -3.8]) a.box(6, y, -8.76, 2.6, .18, .12, iron, 'metal'); a.glow(6.7, -4.6, -8.72, .22, .22, .08, amber); a.box(6, -3, -8.85, 3, .36, .34, stone, 'stone');
  for (const x of [2, 10]) for (let k = 0; k < 3; k++) { a.box(x, -5.4 + k * 1.1, -6, .5, .14, 4.4, timber, 'wood'); for (let i = 0; i < 4; i++) a.glow(x, -5.05 + k * 1.1, -7.6 + i * 1.1, .34, .48, .34, (i + k) % 3 ? '#4ab8a0' : '#8a7ad8'); }
  // the keeper's ledgers in the lock house
  for (const z of [-32, -25]) { a.box(-4, 22.8, z, 1.8, 1.6, .7, timber, 'wood'); for (let i = 0; i < 4; i++) a.box(-4.6 + i * .42, 23.9, z, .32, .6, .5, ['#8a2a3a', '#2a6a5a', '#c8a85a', '#4a3a7a'][i], 'cloth'); }
  gateDress(a, m, { a: [28, 0, -.6], b: [-12.6, 6, 31.4], c: [-32.4, 12, -10] }, iron);
  a.sparkle(0, -4, -2, 14, ['#c8fff0', '#ffe08a'], 3, .25);
}

const lever = (flag, x, y, z) => ({ flag, k: 'lever', at: [x, y, z], mode: 'toggle' });

const shadow_locks = finish({
  id: 'shadow_locks', name: 'The Lantern Locks', line: 'The water goes up. Sometimes it takes the floor with it.', arriveName: 'The lock gates',
  theme: { sky: ['#06131c', '#2c5c5a'], fog: [52, 145], sun: '#d8ffe8', light: [.66, .72, .7], air: ['#8affc8', '#ffd27a'], abyss: { type: 'water', colors: ['#04201e', '#0e3e38', '#7ae0b8'] } },
  floorY: -14, cast: 'cathedral', feel: 'enclosed',
  palette: { top: '#da8464', side: '#904b41', under: '#3a2228', trim: '#d8b070', pattern: 'brick' },
  skins: {
    town: { top: '#628470', side: '#804648', under: '#2a1e24', trim: '#c8b880', pattern: 'stone' },
    brickwall: { top: '#ac665c', side: '#874848', under: '#2e1c22', trim: '#c8a878', pattern: 'brick' },
    quay: { top: '#e1a570', side: '#904b41', under: '#3a2228', trim: '#ffd890', pattern: 'brick' },
    moss: { top: '#87ac91', side: '#5c4146', under: '#2a1e24', trim: '#c8b880', pattern: 'stone' },
    slate: { top: '#829eaa', side: '#465862', under: '#202a30', trim: '#b8c8a8', pattern: 'stone' },
    barge: { top: '#8a6444', side: '#553c2a', under: '#2e2016', trim: '#e8c070', pattern: 'wood' },
    setts: { top: '#c09b87', side: '#704846', under: '#2a1c20', trim: '#e8c890', pattern: 'brick' }
  },
  land: {
    cell: 1.5, box: [-45, -45, 45, 45], base: -11, y: 25, seed: 23, skin: 'town', rock: 'brickwall',
    ops: [
      // the drowned basin in the middle, and the pier that stands in it
      down(cut(-13.5, -21, 13.5, 13.5, 3), -10),
      lv(R(-1.5, -12, 13.5, 15), 4),
      tint(R(-1.5, -12, 13.5, 15), 'slate', { y: 4 }),
      // towpath, the three lock chambers, the weir walk, the lock house rock and the boat gallery
      lv(R(19.5, 22.5, 43.5, 43.5), 12),
      lv(R(13.5, -3, 30, 22.5), 0),
      lv(R(-13.5, 13.5, 7.5, 34.5), 6),
      lv(R(-33, -9, -15, 9), 12), lv(R(-15, -7.5, -6, 9), 12),
      lv(cut(-15, -36, -1.5, -21, 1.5), 22),
      lv(cut(19.5, -31.5, 34.5, -16.5, 1.5), 6),
      tint(R(19.5, 22.5, 43.5, 43.5), 'setts', { y: 12 }), tint(R(13.5, -3, 30, 22.5), 'moss', { y: 0 }), tint(R(-33, -9, -6, 9), 'quay', { y: 12 }),
      tint(R(-13.5, 13.5, 7.5, 34.5), 'quay', { y: 6 }),
      // a brick rib between the top chamber and the weir walk: the way round is by its north end
      up(R(-16.5, -3, -15, 9), 16),
      // the lift well, and the long descent cut into the east wall
      lv(R(27, 16.5, 33, 22.5), 0),
      way([[39, 12, 28], [41, 8, 20], [39, 4, 12]], 7, { skin: 'setts' }), way([[39, 4, 12], [39, 4, 10], [28.5, 0, 12]], 4.5, { skin: 'setts' }),
      // the towpath ledge down to the middle basin
      way([[28.5, 12, 34], [19, 9, 37.5], [6, 6, 31]], 4.5, { skin: 'setts' }),
      // the lock-gate tunnel between low and middle, and the long canal tunnel up to the top lock
      tunnel([[18, 0, 16], [12, 2.5, 18.5], [5, 6, 19.4]], 3.4, 4, { skin: 'barge' }),
      tunnel([[-12, 6, 29], [-22.5, 9, 30], [-28.5, 12, 21], [-28.5, 12, 7]], 6, 5, { skin: 'setts' }),
      // the winding cut from the top lock to the lock house, the only way there
      way([[-27, 12, -8], [-32, 15, -18], [-30, 18, -30], [-20, 21, -34], [-13, 22, -30]], 7, { skin: 'setts' }),
      // boat gallery: up the lock's gap, or round by the ledge
      way([[24, 0, -1], [24, 3, -7.5]], 4.5, { skin: 'barge' }),
      down(R(19.5, -12, 28.5, -7.5), -4),
      lv(R(21, -15, 27, -12), 3), lv(R(19.5, -7.5, 22.5, -4.5), 3),
      way([[24, 3, -14], [24, 6, -20]], 4.5, { skin: 'barge' }),
      // the chain room's alcove
      lv(R(30, 0, 36, 7.5), 0),
      way([[28.5, 0, 0], [36, 3, -9], [32, 6, -18]], 4.5, { skin: 'setts' }),
      // the sluice: a ramp down under the pier, the dark chamber, and the shaft below the middle basin
      way([[21, 0, 0], [15, -3, -6], [9, -6, -5.5]], 4.5, { skin: 'setts' }),
      hall(R(1.5, -9, 10.5, 0), -6, 4.8, { skin: 'setts' }),
      tunnel([[3, -6, -2], [2, -6, 8], [0, -6, 12]], 5, 4.5, { skin: 'setts' }),
      down(R(-3, 10.5, 3, 15), -6),
      // the keeper's cache behind the middle basin
      down(R(-19.5, 19.5, -13.5, 25.5), 1),
      lv(R(-24, 19.5, -19.5, 25.5), 6)
    ]
  },
  flags: ['pa', 'pb', 'pc', 'foot', 'chain'],
  pieces: [
    // the water lift in its well
    lift(30, 0, 20.4, 4.4, 4.4, [0, 12, 0], { speed: 3, shortcut: true, skin: 'barge' }),
    // iron rungs: out of the sluice shaft, up the pier, and out of the gap
    climb([-2.8, 15], [2.8, 15], -6, 6, PI, 'bone'),
    climb([13.5, -.5], [13.5, 3.5], 0, 4, PI / 2, 'vine'),
    climb([19.8, -7.5], [21.6, -7.5], -4, 3, PI, 'bone'),
    // the float that bridges the gap when the second paddle floods it
    D(24, 3, -9.75, 4, 4.6, { skin: 'barge', float: { water: 'gap' }, thick: .5 }),
    // the third paddle floats a barge across to the keeper's cache
    D(-16.5, 6, 22.5, 6.3, 4, { skin: 'barge', float: { water: 'side' }, thick: .5 }),
    // the chain room: two goblins on the plate draw its door
    room(33, 0, 4, 6, 5.4, { h: 3.6, roof: 'flat', skin: 'slate', doors: [{ side: 'w', w: 2.8, when: { flag: 'chain' } }] }),
    // the lock house
    room(-8, 22, -28.5, 10, 9, { h: 4, roof: 'flat', skin: 'quay', doors: [{ side: 'n', w: 3.2 }, { side: 'w', w: 3.2 }, { side: 's', w: 3.2 }, { side: 'e', at: 1.4, w: 3 }] }),
    // ways down from the lock house
    zip([-6, 22, -21.6], [-9, 12, 4], { speed: 12, shortcut: true }),
    zip([-4, 22, -21.4], [10, 4, -8], { speed: 12 }),
    zip([-2, 22, -21.4], [20, 0, 6], { speed: 16, shortcut: true }),
    // the lowered footbridge home, over the pier and the low chamber
    path([[-9, 12, 7.5], [6, 12, 11], [16, 12, 14], [22.5, 12, 22.5], [24, 12, 26]], 3.2, { skin: 'barge', when: { flag: 'foot', on: true }, shortcut: true })
  ],
  volumes: [
    { k: 'water', id: 'basin', x: 0, z: -3.75, w: 27, d: 34.5, bed: -10, levels: [-7] },
    { k: 'water', id: 'sump', x: 6, z: -4.5, w: 9, d: 9, bed: -6, levels: [-4, -7.6], level: { flag: 'pa', secs: 3 } },
    { k: 'water', id: 'gap', x: 24, z: -9.75, w: 9, d: 4.5, bed: -4, levels: [-3, 3], level: { flag: 'pb', secs: 3 }, deep: 'swim' },
    { k: 'water', id: 'side', x: -16.5, z: 22.5, w: 6, d: 6, bed: 1, levels: [2, 6], level: { flag: 'pc', secs: 3 } },
    { k: 'dark', x: 0, y: -10, z: 0, w: 90, h: 40, d: 90, ambient: .66 }
  ],
  lights: [
    [29, 15.35, 25.5, 11], [41, 15.35, 38, 10], [15.2, 3.35, 17, 11], [28.6, 3, 10, 9], [6, 9.35, 16.6, 10], [-12.8, 9.35, 16.4, 10], [-32.6, 15.35, -11.4, 11], [-15.4, 15.35, 8, 11],
    [-13.6, 25.35, -21.6, 10], [-2.4, 25.35, -21.6, 10], [20.4, 9.35, -29.8, 10], [33, 9.35, -29.8, 10], [13, 7.35, -10.6, 9], [10.4, 5.7, 18.6, 6], [-16, 8.9, 29.6, 8], [-24.4, 12.1, 29.6, 8], [-28.2, 14.9, 20, 8],
    [2, -3.1, 3, 8], [4, -3.1, 9, 7], [3, -3.1, -5, 9]
  ].map(([x, y, z, r]) => ({ at: [x, y, z], r })),
  switches: [
    lever('pa', 17.5, 0, 6), lever('pb', 27.5, 0, -1),
    lever('pc', -11.4, 6, 20.6), lever('pc', -21.5, 6, 24),
    lever('foot', -29, 12, 4.2),
    pair('chain', 27.6, 0, 5)
  ],
  gates: [
    { id: 'g1', x: -28.5, y: 12, z: 12.75, w: 6.4, yaw: 0, needs: ['a', 'b'], any: true },
    { id: 'g2', x: -31.6, y: 14.7, z: -17.3, w: 7, yaw: .46, needs: ['c'] }
  ],
  start: [33, 12, 32], exit: [-10, 12, 4.6],
  sites: {
    a: site(22, 0, 8, 14, 18), b: site(-4, 6, 24, 18, 14), c: site(-24, 12, -1, 16, 16), top: site(-8, 22, -28, 10, 10),
    lm: site(-8, 22, -28, 10, 10), hide: site(6, -6, -4, 9, 9), npc: site(34.5, 12, 30, 3, 3), s0: site(18, 0, 16, 2, 2), s1: site(5, 6, 19.4, 2, 2)
  },
  graph: 'a|b > c > top',
  checkpoints: [[33, 12, 32], [22, 0, 8], [-4, 6, 24], [-24, 12, -1], [27, 6, -24], [-8, 22, -28], [-10, 12, 5]],
  secrets: [[-22, 6, 22.5], [34, 0, 4], [11, 4, 8]],
  chests: [[31.5, 6, -28], [-22.5, 6, 21], [8.4, -6, -5.4], [-13.5, 22, -34]],
  nooks: [[-22, 6, 22.5], [34, 0, 4], [11, 4, 8], [31.5, 6, -28], [8.4, -6, -5.4], [-13.5, 22, -34]],
  zones: [
    { x: 33, y: 12, z: 32, r: 5, yaw: -.35, pitch: .66, dist: 8.6 },
    { x: -8, y: 22, z: -28, r: 6, pitch: 1, dist: 5.6 },
    { x: 4, y: -6, z: -1, w: 14, d: 22, h: 4, pitch: .52, dist: 5.4, fog: { near: 8, far: 30, color: '#04161a' } },
    { x: -9, y: 12, z: 5, r: 6, yaw: .5, pitch: .6, dist: 9.6 }
  ],
  find: { id: 'cellar', name: 'The Drowned Cellar Door', at: [6, -6, -7], r: 1.8, v: 'HIT', p: { targets: [{ x: 7, y: -6, z: -7.6 }] } },
  props: ['paddle windlasses', 'jar barges', 'lock gates', 'green lamp lock house', 'brass periscopes', 'drowned bell tower'],
  mechanic: { id: 'lock_chambers', family: 'water level' },
  walkFlags: ['pa', 'pb', 'pc', 'foot', 'chain'],
  art: locksArt
}, { at: [39, 12, 32], yaw: -PI / 2 }, { at: [-12, 12, 4.6], yaw: PI / 2 });

/* ============================ 33. the parlour table ============================ */
// A tea table after the guests froze: you are thumb-high among a napkin, a chess board on a heaped cloth,
// a jelly the size of a hill, a saucer, the teapot and the lamp.
const TABLE_CLIMBS = [[-28.5, 10.5, 4], [6, 21.5, 5]];
function tableArt(a) {
  const m = game_table, F = m.floorY, china = '#eef0f8', blue = '#3a62c8', gold = '#e8bc60', silver = '#c8ccdc', sugar = '#fdfbf4', wax = '#f8eed8', cream = '#f0e4cc', red = '#b8485a';
  // the cloth hangs in checks under the board and the napkin, china is banded, sugar is crumbly, brass is brass
  hang(a, [-30, -6, 9, 18], (x, z) => (round((x + 45) / 1.5) + round((z + 45) / 1.5)) % 2 ? red : cream, 'cloth', { skip: TABLE_CLIMBS, above: 6 });
  hang(a, [-42, 15, -23, 39], (x, z) => (round((x + 45) / 1.5) + round((z + 45) / 1.5)) % 2 ? '#e8dcc8' : red, 'cloth', { skip: TABLE_CLIMBS, above: 6 });
  hang(a, [4, 11, 28, 33], (x, z, i, j) => (i + j) % 4 === 0 ? blue : china, 'plain', { skip: TABLE_CLIMBS, above: 10 });
  hang(a, [3, -26, 26, -2], (x, z, i, j) => (i + j) % 3 === 0 ? blue : china, 'plain', { above: 17 });
  hang(a, [-42, -32, -23, -10], (x, z) => noise(round(x * 2), round(z * 2)) > .5 ? sugar : '#e8dcc8', 'snow', { above: 12 });
  hang(a, [-20, -38, -4, -22], (x, z, i) => i % 2 ? '#c89a44' : '#a87a30', 'metal', { above: 22 });
  // bands of gold and blue round the teapot's belly, with a flower on each face
  for (const y of [9, 15.5]) hang(a, [3, -26, 26, -2], () => y > 10 ? gold : blue, 'metal', { above: 17, max: 18 - y + .5, min: 17.8 });
  // the spout, the handle and the steam
  for (const [p, q, w] of [[[22, 6, -20], [28, 10, -27], 3.6], [[28, 10, -27], [30.6, 17, -30], 2.8], [[30.6, 17, -30], [33, 21.6, -32.4], 2]]) beam(a.box, p, q, w, china);
  a.box(33.4, 22.3, -32.8, 2.4, .6, 2.4, gold, 'metal', .3, .5); a.smoke(33.8, 23.4, -33.2, ['#ffffff', '#f0e0e8'], 3);
  for (const [p, q] of [[[4.6, 16, -19], [-.6, 15, -15]], [[-.6, 15, -15], [-.6, 9.4, -13]], [[-.6, 9.4, -13], [4.6, 6, -12]]]) beam(a.box, p, q, 1.8, china);
  // the lid's knob, a blue willow wheel painted round it
  turned(a, 6.6, -20.6, 18, [[.4, 1, gold, 'metal'], [.6, .5, gold, 'metal'], [1, 1.2, china], [.4, .9, blue], [.3, .4, gold, 'metal']]);
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU, x = 14 + sin(t) * 5.8, z = -14 + cos(t) * 5.8; paint(a, x, 18, z, 1.1, 2.8, blue, t, .004 + (i % 2) * .002); paint(a, x, 18, z, .5, 1.8, china, t, .008); paint(a, 14 + sin(t + .26) * 7.9, 18, -14 + cos(t + .26) * 7.9, .8, .8, blue, t + PI / 4, .01); }
  paintRing(a, 14, 18, -14, 9, blue, 44, .46, .006); paintRing(a, 14, 18, -14, 3, gold, 24, .34, .012); paint(a, 14, 18, -14, 1.8, 1.8, blue, PI / 4, .014);
  // the saucer: a painted flower and a brown tea ring
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; for (const [r, w, d, c, l] of [[3.2, 2.3, 3, '#d8486a', .004], [3.4, 1.1, 1.7, '#f4a0b0', .008]]) paint(a, 16 + sin(t) * r, 12, 22 + cos(t) * r, w, d, c, t, l + (i % 2) * .002); paint(a, 16 + sin(t + .39) * 5.3, 12, 22 + cos(t + .39) * 5.3, .8, 1.9, '#3aa85a', t + .39, .012); }
  paint(a, 16, 12, 22, 2.5, 2.5, gold, 0, .016); paint(a, 16, 12, 22, 2.5, 2.5, gold, PI / 4, .018);
  paintRing(a, 16, 12, 22, 7, '#a86a3a', 40, .22, .006); paintRing(a, 16, 12, 22, 8.1, blue, 44, .46, .006);
  // the unfinished game on the board, and the pieces left standing round it
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) paint(a, -24.9 + i * 1.8, 8, -.3 + j * 1.8, 1.72, 1.72, (i + j) % 2 ? '#2a5a3a' : '#e8dcb0', 0, (i + j) % 2 ? .002 : .001);
  const meeple = (x, y, z, c, s = 1) => { a.box(x, y + .4 * s, z, 1.5 * s, .8 * s, 1.1 * s, c, 'wood'); a.box(x, y + 1.2 * s, z, .9 * s, .9 * s, .9 * s, c, 'wood'); a.box(x, y + 1.3 * s, z, 2.1 * s, .5 * s, .7 * s, c, 'wood'); a.box(x, y + 2.1 * s, z, 1 * s, .9 * s, .9 * s, c, 'wood', 0, .785); };
  for (const [x, y, z, c, q] of [[-26.8, 8, 1, '#d8486a', 1], [-9, 8, 1, '#e8c040', .9], [-26.8, 8, 14.6, '#4a9ae8', .8], [23.6, 12, 27.6, '#3aa85a', 1], [10, 12, 15.4, '#d8486a', .8], [21, 18, -20.4, '#4a9ae8', 1]]) meeple(x, y, z, c, q);
  // the mahogany: a lace runner, spilled sugar, tumbled dice, the stopped sand timer and the table's rim
  for (let i = 0; i < 70; i++) { const t = i / 70 * TAU, x = sin(t) * 37, z = cos(t) * 37; if (abs(gy(a, x, z)) > .2) continue; paint(a, x, 0, z, 3.2, 2.4, cream, t, .002 + (i % 2) * .002, 'cloth'); paint(a, x * 1.07, 0, z * 1.07, 1, 1, cream, t + PI / 4, .006, 'cloth'); }
  scatter(a, -43, -43, 43, 43, 0, 90, 71, (x, y, z, i) => { if (i % 9 === 0) { a.box(x, .36, z, .72, .72, .72, sugar, 'snow', 0, i); } else a.box(x, .06, z, .24, .12, .24, i % 2 ? sugar : '#e8c080', 'snow', 0, i); });
  for (const [x, z, ry] of [[38, 4, 1.1], [-38, -40, .4], [30, -36, .7]]) { a.box(x, 2.2, z, 4.4, 4.4, 4.4, china, 'bone', 0, ry); for (const [u, v] of [[-1, -1], [0, 0], [1, 1], [-1, 1], [1, -1]]) a.box(x + u * cos(ry) + v * sin(ry), 4.43, z - u * sin(ry) + v * cos(ry), .7, .1, .7, red, 'plain', 0, ry); }
  { const x = 36, z = 38; for (const y of [.4, 12]) a.box(x, y, z, 6, .8, 6, '#8a5a2a', 'wood'); for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) a.box(x + dx, 6.2, z + dz, .6, 11, .6, '#c8a85a', 'metal'); for (let i = 0; i < 5; i++) { const w = 4 - i * .7; a.box(x, 5.6 - i * 1, z, w, 1, w, '#e8c070', 'sand'); a.box(x, 6.8 + i, z, w, .12, w, '#bfe8ff'); } }
  for (const e of [-1, 1]) { a.far(e * 46.2, -.4, 0, 2.2, 1.4, 94, '#7a3a22', 'wood'); a.far(0, -.4, e * 46.2, 90, 1.4, 2.2, '#7a3a22', 'wood'); }
  // a teacup deep enough to bathe in, a heap of sugar tongs, a fallen rose
  turned(a, 34, 22, 0, [[.6, 4.4, china], [1, 2.4, china], [4, 5, china], [.6, 5.3, blue], [1.6, 5.2, china], [.15, 4.6, '#a86a3a']]);
  for (let i = 0; i < 6; i++) a.box(34 + 6 + sin(i * .5) * 1, 2 + i * .7, 22, .5, .8, 1.4, china, 'plain', 0, 0, -.3 + i * .12);
  a.smoke(34, 9, 22, ['#ffffff'], 1.5);
  for (let i = 0; i < 9; i++) { const t = i * 2.4; a.box(-20 + sin(t) * (1 + i * .12), .4 + i * .08, 36 + cos(t) * (1 + i * .12), 1.6, .2, 1.1, i % 2 ? '#c8283a' : '#e8485a', 'cloth', .3, t, .3); }
  beam(a.box, [-21, .2, 37], [-27, .2, 42], .3, '#2f7a3f', 'leaf');
  // spoons and forks laid beside the places
  for (const [x, z, ry] of [[-41, 6, .1], [-15, 41, PI / 2], [30, 34, -.5]]) { const f = frame(a, x, 0, z, ry); f.box(0, .16, 0, .7, .3, 9, silver, 'metal'); f.box(0, .24, 5.8, 2.6, .46, 3.2, silver, 'metal'); f.box(0, .5, 5.8, 1.8, .14, 2.2, '#8a90a8', 'metal'); }
  for (const [x, z, ry] of [[-41, -8, 0], [42, -20, .2]]) { const f = frame(a, x, 0, z, ry); f.box(0, .16, 0, .7, .3, 8, silver, 'metal'); f.box(0, .2, 4.4, 2.4, .3, 1.2, silver, 'metal'); for (const q of [-.9, -.3, .3, .9]) f.box(q, .2, 6.2, .3, .24, 2.6, silver, 'metal'); }
  // candlesticks tall as towers, holding up the dark
  const candle = (x, z, top) => {
    turned(a, x, z, 0, [[.8, 3, '#c89a44', 'metal'], [.7, 2, '#8a6424', 'metal'], [4, .8, '#d8aa50', 'metal'], [.8, 1.8, '#c89a44', 'metal']]);
    turned(a, x, z, 6.3, [[top - 6.3, 1.05, wax], [.5, 1.2, wax]]);
    for (const [dx, l] of [[1, 2.2], [-.95, 4], [.3, 1.3]]) a.box(x + dx, top - l / 2, z + (dx === .3 ? 1 : 0), .46, l, .46, wax);
    a.box(x, top + .9, z, .2, .9, .2, '#3a2a1a'); a.glow(x, top + 2, z, .9, 1.7, .9, '#ffb347', 0, PI / 4); a.glow(x, top + 1.8, z + .5, .4, .8, .1, '#fff6c8'); a.fire(x, top + 1.4, z, ['#ffb347', '#ff7a3d'], 1.8);
  };
  candle(-42, -41, 30); candle(42, -42, 36); candle(-42, 43, 15); candle(2, -40, 24);
  // the lamp: its brass column rises from the top land and its shade glows over the whole table
  turned(a, -12, -38, 0, [[1.2, 5, '#c89a44', 'metal'], [20, 1.4, '#c89a44', 'metal'], [2, 2.4, '#ffe8a0', 'metal'], [13, 1.1, '#c89a44', 'metal']]);
  ring(16, (t, i) => { for (const [r, y, c] of [[6.4, 35, '#d8603a'], [5.4, 36.4, '#f0904a'], [4.4, 37.8, '#f8a85a']]) a.box(-12 + sin(t) * r, y, -38 + cos(t) * r, 2.6, 1.5, .34, i % 2 ? c : '#c84a2a', 'cloth', -.55, t); });
  a.glow(-12, 34.6, -38, 7, .8, 7, '#ffd27a', 0, PI / 4); for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; a.box(-12 + sin(t) * 6.6, 33.6, -38 + cos(t) * 6.6, .24, 1.6, .24, gold, 'metal'); }
  // the two china pillars that carry the last gate, out over the drop
  for (const e of [-1, 1]) { turned(a, 10 + e * 2.84, -27, 0, [[.6, 1.3, china], [17.4, .5, china], [.5, .9, gold, 'metal'], [.6, .8, blue]]); }
  a.box(10, 18.5, -27, 6, .4, .7, china);
  // candles under the candle bridges, and a china cup under the last landing
  for (const [x, z, h] of [[-18, -22, 13.6], [0, -18.6, 15.2]]) { turned(a, x, z, 0, [[.5, 2, '#c89a44', 'metal'], [h - 2.6, .7, wax], [.4, 1, wax]]); for (const e of [-1, 1]) a.box(x + e * .7, h - 3.4, z, .34, 2.4, .34, wax); }
  turned(a, 10, -33.5, 0, [[.6, 3, china], [16, .7, china], [1, 1.2, gold, 'metal'], [2.6, 2.4, china], [.4, 2.6, blue]]);
  // the burrow's walls are the folds of the cloth itself
  lining(a, [-33, -8, 11, 12], 0, 4.3, (x, z, i, j) => (i + j) % 2 ? '#8a2a3c' : (i + j) % 4 ? '#c8b898' : '#a84a58', 'cloth');
  // glints under the cloth: the lost things of three hundred years
  for (let i = 0; i < 46; i++) { const x = -30 + noise(i, 81) * 40, z = -4 + noise(81, i) * 12, y = gy(a, x, z, 3, -99); if (abs(y) > .3 || gy(a, x, z) < 5) continue; if (i % 3 === 0) a.glow(x, .08, z, .34, .1, .34, ['#ffd27a', '#8affe8', '#ff8ac8'][i % 9 / 3 | 0], 0, i); else a.box(x, .06, z, .4 + noise(i, i) * .4, .12, .3, i % 2 ? '#e8c080' : '#8a90a8', 'metal', 0, i); }
  a.box(-5.6, 1, -2.4, 1.4, 1.5, 1.4, china); a.box(-4.7, 1.1, -2.4, .5, .9, .3, china); a.box(-5.6, 1.8, -2.4, 1.5, .2, 1.5, blue);
  // embroidery round the cloth you walk on
  for (const [x, y, z, w, d] of [[-18, 8, 6, 19.6, 19.6], [-33.6, 8, 30, 11, 12]]) { for (let i = -w / 2 + .5; i < w / 2; i += 1) for (const e of [-1, 1]) paint(a, x + i, y, z + e * (d / 2 - .2), .46, .46, red, .785, .016); for (let i = -d / 2 + 1.5; i < d / 2 - 1; i += 1) for (const e of [-1, 1]) paint(a, x + e * (w / 2 - .2), y, z + i, .46, .46, red, .785, .018); }
  // jelly: wobbling lights on the hill, and a cherry at the summit
  for (let i = 0; i < 26; i++) { const t = i * 2.4, r = 2 + (i % 9), x = -9 + sin(t) * r, z = 29 + cos(t) * r, y = gy(a, x, z, 12, -99); if (y > 1) a.glow(x, y + .06, z, .5, .08, .26, i % 2 ? '#ff9ab0' : '#ffd0d8', 0, t); }
  a.box(-9, 7.3, 29, 1.8, 1.6, 1.8, '#c8283a', 'plain', 0, .6); a.box(-9, 8.4, 29, .2, 1, .2, '#2f7a3f', 'leaf', 0, 0, .3); a.glow(-9.4, 7.8, 29.9, .4, .4, .1, '#ffb0c0');
  gateDress(a, m, { a: [-27, 8, -3], b: [23, 12, 16.4], c: [21.6, 18, -7.6] }, '#c89a44');
  a.sparkle(0, 16, 0, 30, ['#ffe8c0', '#ffd27a'], 3, .2); a.sparkle(-2, 2, 2, 8, ['#ffd27a', '#8affe8'], 2, .2);
}

const tucked = (x, y, z, w, d, o) => D(x, y, z, w, d, { skin: 'linen', hold: 'none', thick: .6, ...o });

const game_table = finish({
  id: 'game_table', name: 'The Parlour Table', line: 'The cloth keeps being tugged. Mind your feet.', arriveName: 'The box lid',
  theme: { sky: ['#2a0c1c', '#c8704c'], fog: [60, 170], sun: '#ffdca0', light: [.96, .82, .68], air: ['#ffe8c0', '#ffd27a'], abyss: { type: 'dark', colors: ['#1c0a08', '#3c1810', '#ffc86a'] } },
  floorY: -9, cast: 'toybox', feel: 'wacky',
  palette: { top: '#4a7a52', side: '#6a3424', under: '#3e1c14', trim: '#e8bc60', pattern: 'cloth' },
  skins: {
    mahogany: { top: '#6a2c1c', side: '#4a1c12', under: '#2e100a', trim: '#c86a3a', pattern: 'wood' },
    sugar: { top: '#fdfbf4', side: '#e8dcc8', under: '#b4a488', trim: '#ffffff', pattern: 'snow' },
    lace: { top: '#b8485a', side: '#8a3040', under: '#54202c', trim: '#f0e4cc', pattern: 'cloth' },
    felt: { top: '#3c7c52', side: '#7a3c28', under: '#46201a', trim: '#f0c868', pattern: 'cloth' },
    china: { top: '#e4e8f4', side: '#b0bcdc', under: '#6a7ab0', trim: '#3a62c8', pattern: 'plain' },
    jelly: { top: '#e0506a', side: '#a82848', under: '#5a1028', trim: '#ffb0c0', pattern: 'plain' },
    silver: { top: '#c0c4d4', side: '#8a90a8', under: '#565c74', trim: '#ffffff', pattern: 'metal' },
    gold: { top: '#c89a44', side: '#8a6424', under: '#503a12', trim: '#ffe8a0', pattern: 'metal' },
    linen: { top: '#e8dcc4', side: '#c8b898', under: '#8a7a68', trim: '#b8485a', pattern: 'cloth' },
    wood: { top: '#a8703c', side: '#74461e', under: '#48280e', trim: '#f0c868', pattern: 'wood' },
    rose: { top: '#c8687c', side: '#8a3a4c', under: '#54202c', trim: '#ffe0d0', pattern: 'cloth' }
  },
  land: {
    cell: 1.5, box: [-45, -45, 45, 45], base: -6, y: 0, seed: 33, skin: 'mahogany', rock: 'china',
    ops: [
      // a jelly the size of a hill, and the way from its shoulder up to the saucer
      { op: 'hill', at: [-9, 29], r: 13.5, y: 6.6, r1: 1.5 },
      tint(O(-9, 29, 13.5), 'jelly'),
      // the napkin, the strip of cloth, the board on its heap of cloth and the sugar bowl
      lv(cut(-40.5, 22.5, -27, 37.5, 3), 8),
      lv(R(-33, 15, -24, 24), 8),
      lv(cut(-28.5, -4.5, -7.5, 16.5, 1.5), 8), lv(R(-9, -4.5, 7.5, 10.5), 8),
      lv(cut(-39, -30, -25.5, -12, 1.5), 14),
      tint(R(-40.5, 22.5, -27, 37.5), 'rose', { y: 8 }), tint(R(-33, 15, -24, 22.5), 'lace', { y: 8 }),
      tint(R(-28.5, -4.5, 7.5, 16.5), 'felt', { y: 8 }), tint(R(-39, -30, -25.5, -12), 'sugar', { y: 14 }),
      // the great saucer, the teapot's lid, the table edge of the box and the lamp's foot
      lv(cut(6, 13.5, 27, 31.5, 4.5), 12),
      lv(cut(4.5, -24, 24, -4.5, 4.5), 18),
      lv(R(24, -15, 33, -3), 14),
      lv(cut(-18, -36, -6, -24, 1.5), 26),
      tint(R(6, 13.5, 27, 31.5), 'china', { y: 12 }), tint(R(4.5, -24, 24, -4.5), 'china', { y: 18 }),
      tint(R(24, -15, 33, -3), 'wood', { y: 14 }), tint(R(-18, -36, -6, -24), 'gold', { y: 26 }),
      // folds of cloth up to the sugar bowl, a crumpled edge down from the napkin, the jelly's shoulder
      way([[-22, 8, -3], [-24, 11, -10], [-33, 14, -14]], 4.5, { skin: 'linen' }),
      way([[-39, 8, 25], [-42, 4, 15], [-38, 0, 5]], 4.5, { skin: 'rose' }),
      way([[-8, 6.6, 31], [0, 8.4, 37], [9, 10.8, 37], [13, 12, 30]], 4.5, { skin: 'sugar' }),
      // the cake knife: the only walk up to the teapot's lid, between two cruets
      way([[13, 12, 16], [13, 14.2, 9.5], [19.5, 16.5, 3], [19.5, 17.5, 0], [19.5, 17.5, -3], [19.5, 18, -7]], 4.5, { skin: 'silver' }),
      up(R(13.5, -3, 16.5, 0), 23), up(R(22.5, -4.5, 25.5, 0), 23),
      // under the cloth: a low room, and a long burrow out both sides
      hall(R(-7.5, -3, 4.5, 7.5), 0, 4.6, { skin: 'mahogany' }),
      tunnel([[-31, 0, 2], [-18, 0, 4], [-6, 0, 2]], 4.5, 4.2),
      tunnel([[3, 0, 3], [10, 0, 5]], 4.5, 4.2),
      { op: 'raise', shape: { rect: [23.25, -6, 1.5, 3] }, y: 14 },       // a slot in the rock a goblin could drop into and never leave: filled
    ]
  },
  flags: ['lid'],
  pieces: [
    // the tablecloth: it slides one way, rests, and slides back
    tucked(-28.5, 8, 19.5, 7, 9, { belt: { v: [1.5, 0], period: 10 } }),
    tucked(-2.5, 8, 2.5, 8, 12, { belt: { v: [0, 1.5], period: 10, phase: 5 } }),
    // spoon bridges along the near edge, from the napkin to the saucer
    bridge([-27.4, 8, 31], [-14, 11, 35.5], { w: 2.8, sag: .3, skin: 'silver' }),
    D(-11.6, 11, 36, 5.2, 4.6, { skin: 'china' }),
    bridge([-9.2, 11, 35], [7.6, 12, 27], { w: 2.8, sag: .3, skin: 'silver' }),
    // sugar cubes stacked over the saucer's rim
    D(24, 12.45, 21, 3, 3.2, { skin: 'sugar', hold: 'none' }),
    // ways up off the mahogany: climb the hanging cloth or the saucer's glaze, or ride the steam
    climb([-28.5, 8.5], [-28.5, 13], 0, 8, -PI / 2, 'cloth'),
    climb([6, 18.5], [6, 25], 0, 12, -PI / 2, 'ice'),
    spring(1.5, 0, 13.5, [10, 12, 18], { h: 4, kind: 'geyser', every: 4.5, r: 1.2 }),
    // the knob on the lid to clamber on
    disc(5.8, 18.45, -7.6, 1.6, { skin: 'gold', hold: 'none' }),
    // candle bridges from the sugar bowl to the lid
    bridge([-26.2, 14, -22], [-9.8, 17, -22], { w: 3, sag: .4, skin: 'gold' }),
    D(-7.5, 17, -21, 5, 5, { skin: 'gold' }),
    bridge([-5.2, 17, -19], [5.4, 18, -16.5], { w: 2.8, sag: .3, skin: 'gold' }),
    // fork bridge to the box edge
    bridge([23.5, 12, 14.6], [28, 14, -3.2], { w: 2.6, sag: .25, skin: 'wood' }),
    // the last climb, to the lamp
    bridge([10, 18, -23.4], [10, 21.5, -31], { w: 3, sag: .15, skin: 'silver' }),
    D(10, 21.5, -33.4, 5, 5, { skin: 'china' }),
    bridge([7.8, 21.5, -33], [-6.4, 26, -30], { w: 2.8, sag: .3, skin: 'silver' }),
    // the long fall home
    zip([-16.5, 26, -25.2], [-32, 8, 27], { speed: 18, shortcut: true }),
    // the abandoned game pieces are solid
    cover(-26.8, 8, 1, 1.6, 1.2), cover(-9, 8, 1, 1.4, 1.1), cover(-26.8, 8, 14.6, 1.3, 1), cover(23.6, 12, 27.6, 1.6, 1.3), cover(10, 12, 15.4, 1.3, 1), cover(21, 18, -20.4, 1.6, 1.2), cover(6.6, 18, -20.6, 2, 2),
    // a lidded cup by the sugar, and a ledge behind the lid's knob
    D(20, 18, -26, 4, 4.4, { skin: 'china' }),
    room(-35.4, 14, -23.2, 5.6, 6, { h: 3.6, roof: 'dome', skin: 'china', doors: [{ side: 's', at: 0, w: 2.6, when: { flag: 'lid' } }] })
  ],
  switches: [pair('lid', -28.4, 14, -17)],
  gates: [
    { id: 'g1', x: -7.5, y: 17, z: -20.8, w: 5.4, yaw: PI / 2, needs: ['a', 'b'] },
    { id: 'g2', x: 19.5, y: 17.5, z: -1.5, w: 6.6, yaw: 0, needs: ['a', 'b'] },
    { id: 'g3', x: 10, y: 19.5, z: -27, w: 5, yaw: 0, needs: ['c'] }
  ],
  start: [-34, 8, 31], exit: [28.5, 14, -9],
  sites: {
    a: site(-18, 8, 6, 16, 16), b: site(16, 12, 22, 16, 14), c: site(14, 18, -14, 18, 16), top: site(-12, 26, -30, 10, 10),
    lm: site(14, 18, -14, 18, 16), hide: site(-2, 0, 2, 10, 9), npc: site(-31, 8, 27.6, 3, 3), s0: site(-26.2, 14, -22, 2, 2), s1: site(-9.8, 17, -22, 2, 2)
  },
  graph: 'a+b > c > top',
  checkpoints: [[-34, 8, 31], [-18, 8, 6], [16, 12, 22], [14, 18, -14], [-30, 14, -20], [-12, 26, -30], [-2, 0, 2], [28.5, 14, -9]],
  secrets: [[20, 18, -27], [-2, 0, -1], [-35.4, 14, -23.2]],
  chests: [[-37, 14, -14.4], [1.4, 0, 6], [23, 12, 25], [30, 14, -13]],
  nooks: [[20, 18, -27], [1.4, 0, 6], [-35.4, 14, -23.2], [-11.6, 11, 36], [30, 14, -13], [-9, 6.6, 29], [-37, 14, -14.4]],
  zones: [
    { x: -34, y: 8, z: 31, r: 5, yaw: -.85, pitch: .52, dist: 9 },
    { x: 19.5, y: 16, z: 3, r: 8, h: 4, pitch: .72, dist: 8.6 },
    { x: -12, y: 0, z: 2, w: 40, d: 12, h: 4, pitch: .52, dist: 5.4, fog: { near: 9, far: 34, color: '#2a0c10' } },
    { x: -12, y: 26, z: -30, r: 6, yaw: -.7, pitch: .68, dist: 9.6 }
  ],
  volumes: [{ k: 'dark', x: -12, y: -1, z: 2, w: 40, h: 5.4, d: 16, ambient: .5 }],
  lights: [[-26, 2, 2.6, 8], [-14, 2.4, 4, 9], [-3, 2.6, 2, 9], [6, 2, 4, 7]].map(([x, y, z, r]) => ({ at: [x, y, z], r })),
  walkFlags: ['lid'],
  find: { id: 'cup', name: 'The Guest’s Teacup, 1724', at: [-5, 0, -.6], r: 1.8, v: 'HIT', p: { targets: [{ x: -5.6, y: 0, z: -1.6 }] } },
  props: ['china teacups', 'sugar lumps', 'cake fork railings', 'candlestick towers', 'abandoned game pieces', 'stopped sand timer'],
  mechanic: { id: 'cloth_drag', family: 'belt' },
  art: tableArt
}, { at: [-38, 8, 31], yaw: PI / 2 }, { at: [31, 14, -9], yaw: -PI / 2 });

/* ============================ 43. the frozen charge ============================ */
// A battle stopped mid-charge on a snowfield: two snow hills, a trench valley between them, and a horse of
// ice reared into a crag you can stand on, from its haunch to its brow.
const CHARGE_CLIMBS = [[-9, -5.5, 3.4], [19.5, 9, 4], [0, 21, 4]];
// boulders and stake lines on the snowfield: [x, z]
const FIELD = { rocks: [[-17, 29], [-27, 34], [-13, 9], [12, 14], [-16, -3], [15, 24], [-40, 26]], stakes: [[-11, 2], [10, 30]] };
const hearth = [[-33, 8, 15], [-23, 8, 5], [33, 10, 14], [23, 10, 4], [4, -4, 13], [-34, 10, -31], [31, 8, -34], [-7, 4, 25], [6.4, 16, -12.6], [-3.6, 4, 35.6]];
const SOLDIERS = [[-35, 8, 5, 1.2, 0], [-35, 8, 10.6, 1.8, 0], [-34.6, 8, 16.6, 2.4, 0], [-21, 8, 3.2, 1.1, 0], [-23.4, 8, 17.2, 1.9, 0], [35, 10, 3.6, -1.2, 1], [35.6, 10, 9, -1.9, 1], [33, 10, 16.6, -2.3, 1], [21.4, 10, 3.2, -1, 1], [21, 10, 15, -2, 1], [-36, 10, -22.6, .6, 0], [-27, 10, -33.6, 2, 0]];
function chargeArt(a) {
  const m = frozen_charge, F = m.floorY, ice = '#86bce8', iceD = '#5a8cc8', iceL = '#d8f0ff', snow = '#f4f8ff', wood = '#7a5438', iron = '#4a5468', blue = '#2a4ab8', red = '#c8283a';
  // the horse is ice down every side of the crag; the hills and the trench are rock under snow
  hang(a, [-10, -28, 16, -1], (x, z, i, j) => ['#86bce8', '#7cb0e0', '#9ccaf0', '#6aa0d8'][(i * 3 + j) % 4], 'snow', { skip: CHARGE_CLIMBS, above: 9 });
  hang(a, [-10, -43, 9, -29], (x, z, i, j) => ['#9ccaf0', '#b8dcf8', '#86bce8'][(i + j) % 3], 'snow', { above: 17 });
  lining(a, [-16, -8, 9, 22], -4, 3.4, () => wood, 'wood');
  // trench walls: planks and posts
  hang(a, [-17, -8, 9, 22], (x, z, i, j) => (i + j) % 3 ? '#6a4a32' : '#7a5438', 'wood', { under: 5, above: 3, skip: CHARGE_CLIMBS, max: 5 });
  // duck boards down the trench
  for (let i = 0; i < 20; i++) paint(a, 0, -4, -0.2 + i * 1.05, 3.4, .5, wood, 0, .004, 'wood');
  // the horse's hind legs under the saddle, one foreleg kicking out over the field, and a great tail
  const limb = (p, q, t, c, k = 'snow') => { const n = max(1, Math.ceil(hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / (t * .55))); for (let i = 0; i <= n; i++) { const u = i / n; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - (i % 2) * .02, p[2] + (q[2] - p[2]) * u, t - (i % 2) * .08, t, t - (i % 3) * .06, c, k, 0, u * .2, 0); } };
  for (const e of [-1, 1]) { limb([e * 12.4 + 2, 4.6, -30], [e * 10 + 1, 12, -21], 3, iceD); a.box(e * 12.4 + 2, 4.6, -30, 4, 1.6, 4, iron, 'metal'); }
  limb([-10, 15, -16], [-19, 20, -13], 2.8, ice); limb([-19, 20, -13], [-20.5, 14, -10], 2.2, iceD); a.box(-20.6, 12.8, -9.8, 2.8, 1.4, 2.8, iron, 'metal', .3);
  for (let i = 0; i < 11; i++) a.box(16 + i * .9, 17 - i * i * .09, -20 + i * .7, 2.8 - i * .15, 3.2 - i * .12, 1.6, i % 2 ? iceL : snow, 'fur', 0, -.6, -.3 - i * .1);
  // saddle cloth, chevrons on it, harness and stirrups
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 6; j++) { const x = i * 2.2, z = -23 + j * 2; paint(a, x, 16, z, .5, .5, (i + j) % 2 ? '#d8b048' : '#e8d8a0', PI / 4, .004); paint(a, x + 1.1, 16, z + 1, .22, .22, '#c89038', PI / 4, .006); }
  paintRing(a, 0, 16, -18, 5.6, red, 36, .34, .012); paintRing(a, 0, 16, -18, 6.4, '#ffd23a', 40, .16, .012);
  for (const e of [-1, 1]) { a.box(e * 9.25, 14.4, -16, .2, 3, 7, red, 'cloth'); a.box(e * 9.4, 12.7, -16, .18, .5, 7.2, '#ffd23a', 'metal'); for (let k = 0; k < 5; k++) a.box(e * 9.4, 12.1, -19 + k * 1.5, .16, .8, .5, '#ffd23a', 'cloth'); a.box(e * 9.45, 14.6, -16, .18, 1.5, 1.5, '#ffd23a', 'metal', .785); }
  // the mane streaming down the side of the neck
  for (let i = 0; i < 14; i++) { const t = i / 13, x = 8.6 + sin(t * 3) * 1.4, z = -28 - t * 15; a.box(x + .9, 17 + t * 7.4, z, 1.2, 3.4 - (i % 2), 1.5, i % 2 ? iceL : snow, 'fur', .2, 0, .5 + (i % 3) * .14); }
  // the head, turned in profile beyond the brow you stand on: it looks west, huge against the sky
  const hz = -52, slab = (x, y, z, w, h, d, c, k = 'snow', rz = 0) => a.far(x, y, z, w, h, d, c, k, 0, 0, rz);
  for (let i = 0; i < 8; i++) { const t = i / 7; slab(5 - t * 8, 8 + t * 24, hz + 2 - t * 2, 9 - t * 2.4, 4.4, 5, i % 2 ? ice : '#7cb0e0'); }
  slab(-4, 33, hz, 10, 10, 6, ice); slab(-4, 33, hz + .4, 8.2, 11.6, 4.6, ice);
  for (const [x, y, w, h] of [[-9.8, 31, 5.4, 8.4], [-13.8, 29, 5, 7], [-17.4, 27.4, 4, 6.4], [-20, 26.6, 2.6, 5.4]]) slab(x, y, hz, w, h, 5, '#7cb0e0', 'snow', .34);
  slab(-15, 23.2, hz, 9, 2, 4, iceD, 'snow', .42); slab(-15.4, 25.2, hz + 2.4, 8.4, .5, .4, '#2a4a7a', 'plain', .4); slab(-18.8, 28.2, hz + 2.6, 1.3, 1.8, .4, '#1c3054', 'plain', .4);
  slab(-6.2, 35.2, hz + 3, 3.8, 2.8, .4, '#24406c', 'plain', .2); a.glow(-6.4, 35.1, hz + 3.35, 2, 1.4, .1, '#8affff', 0, 0, .2); a.glow(-6.9, 35.4, hz + 3.44, .5, .5, .05, '#ffffff'); slab(-6, 37.2, hz + 3, 4.8, 1, .8, iceL, 'fur', .25);
  for (const [x, z, r] of [[-1.8, hz + 1.6, -.15], [1.2, hz - 1.4, -.5]]) { slab(x, 40.4, z, 2.2, 4.8, 1.4, ice, 'snow', r); slab(x - sin(r) * 2.7, 43.4, z, 1.2, 2.2, 1, ice, 'snow', r); }
  for (let i = 0; i < 12; i++) slab(1.6 + sin(i * .5) * 1.2 - i * .1, 39 - i * 2.2, hz + 1.2 - i * .02, 2.8 + (i % 3) * .9, 2.6, 2.4, i % 2 ? snow : iceL, 'fur', -.5 - (i % 3) * .2);
  beam(a.far, [-13.2, 33, hz + 2.8], [-12, 25, hz + 2.8], .6, red, 'cloth'); beam(a.far, [-13, 32.6, hz + 2.9], [-1, 36.4, hz + 3.2], .5, red, 'cloth'); slab(-12.7, 28.8, hz + 3.1, 1, 1, .3, '#ffd23a', 'metal', .785);
  a.smoke(-21.6, 26, hz + 2, ['#ffffff', '#c8e8ff'], 2);
  // soldiers caught mid-swing
  const soldier = (x, y, z, yaw, coat) => {
    const f = frame(a, x, y, z, yaw);
    for (const e of [-1, 1]) { f.box(e * .24, .35, e * .2, .34, .7, .4, iceD, 'snow'); f.box(e * .58, 1.3, .1, .24, .8, .3, ice, 'snow', -.6 - e * .5, 0, e * .25); }
    f.box(0, 1.2, 0, .9, 1, .6, coat, 'cloth'); f.box(0, 1.2, .31, .8, .14, .02, '#ffd23a'); f.box(0, 2, 0, .68, .6, .6, ice, 'snow'); f.box(0, 2.45, 0, .8, .34, .72, iceD, 'metal'); f.box(0, 2.78, 0, .2, .34, .5, coat, 'fur');
    f.box(.82, 2.3, .55, .12, 2.1, .2, iceL, 'metal', .8, 0, -.2); f.box(-.7, 1.2, .5, .8, 1, .16, '#c8d8e8', 'metal');
    for (const e of [-1, 1]) f.glow(e * .16, 2.04, .31, .12, .09, .02, '#2a3a6a');
  };
  for (const [x, y, z, yaw, s2] of SOLDIERS) soldier(x, y, z, yaw, s2 ? red : blue);
  // the charge itself, frozen knee deep across the open field
  for (let i = 0, n = 0; i < 90 && n < 16; i++) { const x = -42 + noise(i, 9) * 84, z = 24 + noise(9, i) * 18, y = gy(a, x, z, 99, -99); if (abs(y - 4) > .5 || abs(x) < 5) continue; n++; soldier(x, y - .5 - noise(i, i) * .5, z, i * 2.3, i % 2 ? red : blue); }
  // banners, crossed poles and cook wagons
  const banner = (x, y, z, c, lean = 0, h = 5) => { a.box(x, y + h / 2, z, .18, h, .18, wood, 'wood', 0, 0, lean); const tx = x - sin(lean) * h / 2; a.box(tx + .9, y + h - .9, z, 1.6, 1.4, .08, c, 'cloth', 0, 0, lean); a.box(tx + 1.9, y + h - 1.3, z, .5, .5, .07, c, 'cloth', 0, 0, lean + .6); a.glow(tx, y + h + .25, z, .2, .4, .2, '#ffe8a0'); };
  for (const [x, z] of [[-35.4, 2.8], [-20.8, 2.8], [-35.4, 17.2]]) banner(x, 8, z, blue);
  for (const [x, z] of [[36, 1.6], [20.8, 1.6], [35, 17]]) banner(x, 10, z, red);
  banner(-37.4, 10, -28, blue, .3, 6); banner(-35, 10, -28, red, -.3, 6); banner(3.4, 4, 24.4, red, .2); banner(-3.4, 4, 24.4, blue, -.2);
  const wagon = (x, y, z, c, ry) => { const f = frame(a, x, y, z, ry); f.box(0, .85, 0, 2.4, .7, 1.5, wood, 'wood'); for (const e of [-1, 1]) for (const g of [-.8, .8]) { f.box(g, .5, e * .86, .9, .9, .16, iron, 'metal', 0, 0, .785); f.box(g, .5, e * .86, .9, .9, .18, iron, 'metal'); } f.box(0, 1.9, 0, 2.2, .3, 1.6, c, 'cloth'); for (const e of [-1, 1]) f.box(e * 1.05, 1.5, 0, .12, .7, 1.4, wood, 'wood'); f.box(-.3, 1.45, 0, .9, .5, .9, iron, 'metal'); f.box(.9, 2.4, 0, .26, 1, .26, iron, 'metal'); };
  wagon(-20.6, 8, 11, blue, PI / 2); wagon(35, 10, 13, red, -PI / 2);
  // fires: the only warm things left
  for (const [x, y, z] of hearth) {
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.box(x + sin(t) * .62, y + .14, z + cos(t) * .62, .34, .28, .34, '#5a6478', 'stone', 0, t); }
    a.box(x, y + .18, z, 1, .14, .2, wood, 'wood', 0, .5); a.box(x, y + .26, z, 1, .14, .2, wood, 'wood', 0, 2.2);
    a.glow(x, y + .2, z, .7, .1, .7, '#ff8a2a', 0, .4); a.fire(x, y + .35, z, ['#ff8a2a', '#ffd23a'], 1.4); a.smoke(x, y + 1.4, z, ['#d8dce8', '#a8b0c0'], .6);
    paintRing(a, x, y, z, 2.4, '#ffb347', 20, .12, .004);
  }
  // the dugout: bunks, a map table, a lamp still burning and the letters nobody sent
  for (const z of [7, 10.8]) for (const y of [-3.5, -2.3]) { a.box(-13.9, y, z, 1.6, .2, 2, wood, 'wood'); a.box(-13.9, y + .2, z, 1.4, .24, 1.8, z > 8 ? red : blue, 'cloth'); a.box(-14.3, y + .42, z - .6, .7, .24, .5, snow, 'cloth'); }
  a.box(-10.5, -3.25, 7, 1.8, .16, 1.2, wood, 'wood'); for (const e of [-1, 1]) a.box(-10.5 + e * .7, -3.66, 7, .16, .68, .9, wood, 'wood'); for (let i = 0; i < 4; i++) a.box(-10.9 + i * .28, -3.13 + i * .01, 7 + (i % 2) * .3, .5, .04, .7, '#f4ead0', 'plain', 0, i * .4);
  a.glow(-9.9, -2.9, 6.8, .26, .4, .26, '#ffc25a'); for (const [x, z] of [[-7.4, 11.2], [-8.4, 11.3], [-7.8, 6.8]]) { a.box(x, -3.55, z, .8, .9, .8, '#5c4430', 'wood', 0, x); a.box(x, -3.05, z, .84, .12, .84, iron, 'metal', 0, x); }
  for (const x of [-12, -8.4]) a.box(x, -.3, 9, .34, .34, 6, '#4a3424', 'wood');
  // a stirrup as tall as a goblin and harness bells on the haunch, icicles off the saddle's lip
  for (const x of [-7, 8]) { beam(a.box, [x, 15.6, -10.2], [x, 12.4, -9.9], .24, red, 'cloth'); for (const e of [-.6, .6]) a.box(x + e, 11.9, -9.9, .2, 1.1, .2, '#ffd23a', 'metal'); a.box(x, 11.3, -9.9, 1.4, .2, .24, '#ffd23a', 'metal'); }
  for (let i = 0; i < 22; i++) { const x = -8.6 + i * .8, l = .5 + noise(i, 5) * 1.4; a.box(x, 15.7 - l / 2, -10.3, .22, l, .22, iceL, 'snow', 0, i); }
  for (let i = 0; i < 6; i++) { const x = -5 + i * 2; a.box(x, 14, -10.25, .6, .6, .3, '#ffd23a', 'metal', 0, 0, .785); a.glow(x, 13.9, -10.05, .18, .18, .06, '#fff6c8'); }
  // the siege tower that never arrived, lying across the east field
  { const y = gy(a, 12.6, 9.6, 99, 4) - .2; for (let i = 0; i < 5; i++) { const z = 6.2 + i * 1.7; a.box(12.6, y + 1.1 + (i % 2) * .12, z, 2.8 - i * .14, 2.2, 1.5, i % 2 ? '#5c4430' : wood, 'wood', 0, 0, (i % 3 - 1) * .08); a.box(12.6, y + 2.36, z, 2.6, .26, 1.2, snow, 'snow', 0, i * .1); } for (const e of [-1, 1]) { a.box(12.6 + e * 1.7, y + .9, 13.4, .3, 1.8, 1.8, iron, 'metal', PI / 4); a.box(12.6 + e * 1.55, y + 2.2, 9.6, .16, .16, 8.6, wood, 'wood', .06 * e); }
    for (let i = 0; i < 9; i++) { const x = -13 + (noise(i, 4) - .5) * 2.8, z = 9.8 + (noise(4, i) - .5) * 3.8; a.box(x, gy(a, x, z, 99, 4) + .3 + i * .12, z, 1, .16, 1.2, i % 2 ? blue : red, 'metal', .4 * (i % 3 - 1), i, .3); } }
  // boulders, stakes, a broken ram and a catapult
  for (const [x, z] of FIELD.rocks) { const y = gy(a, x, z, 99, 4); for (const [dx, dy, dz, w, h] of [[0, .9, 0, 2.2, 2], [.8, .5, .7, 1.4, 1.1], [-.7, .4, -.6, 1.1, .9]]) a.box(x + dx, y + dy, z + dz, w, h, w * .85, '#6a7898', 'stone', 0, x + dx); a.box(x, y + 2, z, 1.8, .26, 1.6, snow, 'snow', 0, x); }
  for (const [x, z] of FIELD.stakes) for (let i = -1; i <= 1; i++) { const y = gy(a, x + i * .9, z, 99, 4); a.box(x + i * .9, y + .8, z, .22, 2, .22, wood, 'wood', 0, 0, i * .3 + .25); a.box(x + i * .9, y + .8, z, .22, 2, .22, wood, 'wood', 0, 0, i * .3 - .25); }
  { const f = frame(a, -15, gy(a, -15, 36, 99, 4) - .2, 36, .2); f.box(0, .9, 0, 8.4, 1.8, 2.8, '#5c4430', 'wood', 0, 0, .06); f.box(-1.4, 2.3, 0, 4, 1.2, 2.4, wood, 'wood', 0, 0, -.14); f.box(2.6, 2.1, .2, 1.8, 2.6, 1.8, '#5c4430', 'wood', 0, .5, .3); f.box(-1.4, 3, 0, 4.2, .3, 2.6, snow, 'snow', 0, 0, -.14); for (const e of [-1, 1]) { f.box(e * 3, .8, 1.6, 1.6, 1.6, .3, iron, 'metal', 0, 0, .785); f.box(e * 3, .8, -1.6, 1.6, 1.6, .3, iron, 'metal'); } }
  { const x = 19.4, z = -5; for (const e of [-1, 1]) { a.box(x, 4.6, z + e * 1.7, 2.8, 1.2, .4, wood, 'wood'); a.box(x + 1, 4.5, z + e * 1.95, 1, 1, .2, iron, 'metal', 0, 0, .785); } beam(a.box, [x + 2.6, 4.6, z], [x - .4, 6.6, z], .34, wood, 'wood'); a.box(x - .8, 6.8, z, 1.2, .3, 1.2, iron, 'metal'); }
  // footprints, drifts and dead grass on the field; duckboards where the camps trampled
  scatter(a, -43, -43, 43, 43, 4, 110, 21, (x, y, z, i) => { if (i % 4) paint(a, x, y, z, .34, .8, '#a8c4e8', noise(i, i) * 3, .02 + i * .00005); else a.box(x, y + .12, z, .9 + noise(i, x), .26, .5 + noise(i, z) * .5, snow, 'snow', 0, i); });
  for (const [x, z, y] of [[-28, 10, 8], [28, 9, 10]]) for (let i = 0; i < 30; i++) paint(a, x + (noise(i, x) - .5) * 14, y, z + (noise(x, i) - .5) * 14, .34, .7, '#a8c4e8', noise(i, i) * 3, .003 + i * .0001);
  paintRing(a, -28, 8, 10, 4.6, blue, 30, .3, .006); paintRing(a, 28, 10, 10, 4.6, red, 30, .3, .006);
  // pines heavy with snow, and icicles under the bridges
  for (const [x, z, s2] of [[-41, 40, 1.3], [-33, 42, 1], [-42, 30, .9], [42, 40, 1.4], [35, 42, 1], [42, -4, 1.1], [42, -16, .8], [-42, -12, 1.2], [-41, -40, 1.5], [-28, -42, 1], [22, -42, 1.3], [14, -36, .9], [-19, -40, 1.1], [-22, 40, .8]]) {
    const y = gy(a, x, z, 99, 4); a.box(x, y + 1 * s2, z, .5 * s2, 2 * s2, .5 * s2, wood, 'bark');
    for (let k = 0; k < 3; k++) { const w = (3 - k * .8) * s2; a.box(x, y + (2 + k * 1.4) * s2, z, w, 1 * s2, w, '#2e5a58', 'leaf', 0, k * .5); a.box(x, y + (2.56 + k * 1.4) * s2, z, w * .82, .2 * s2, w * .82, snow, 'snow', 0, k * .5); }
  }
  for (const z of [19.5]) for (let i = 1; i < 9; i++) { const u = i / 9, l = .5 + noise(i, z) * 1.2; a.box(-7.5 + 15 * u, 4 - 1.2 * u * (1 - u) * 4 * .25 - .4 - l / 2, z, .24, l, .24, iceL, 'snow', 0, i); }
  // the pale sun and far peaks
  for (let i = 0; i < 26; i++) { const t = i / 26 * TAU, r = 66 + noise(i, 2) * 10, h = 14 + noise(2, i) * 24, x = sin(t) * r, z = cos(t) * r; for (let k = 0; k < 5; k++) a.far(x, F + h * (k + .5) / 5, z, 17 - k * 3.4, h / 5 + .1, 12 - k * 2.2, k > 2 ? snow : k % 2 ? '#8aa4cc' : '#7a94c0', k > 2 ? 'snow' : 'stone', 0, t, 0); }
  a.glow(34, 40, -60, 9, 9, .4, '#fff4d8'); a.glow(34, 40, -60, 9, 9, .38, '#fff4d8', 0, 0, .785);
  gateDress(a, m, { a: [-35, 8, 2.8], b: [20.6, 10, 16.6], c: [-7.6, 16, -25] }, wood);
  a.sparkle(0, 24, -10, 36, ['#ffffff', '#d8f0ff'], 8, -1.4); a.sparkle(0, 6, 14, 30, ['#ffffff'], 5, -1);
}

const frozen_charge = finish({
  id: 'charge', name: 'The Frozen Charge', line: 'Stay near a fire, or stay near a friend.', arriveName: 'The crossed banners',
  theme: { sky: ['#1c2c5a', '#c8e0f4'], fog: [60, 170], sun: '#e8f4ff', light: [.84, .9, 1], air: ['#ffffff', '#d8f0ff'], abyss: { type: 'cloud', colors: ['#9ab4e0', '#c4d8f4', '#ffffff'] } },
  floorY: -12, cast: 'charge', feel: 'open', fires: hearth,
  palette: { top: '#c8d8f0', side: '#7488b0', under: '#465478', trim: '#ffffff', pattern: 'snow' },
  skins: {
    field: { top: '#c4d4f0', side: '#7488b0', under: '#465478', trim: '#ffffff', pattern: 'snow' },
    crag: { top: '#8494b8', side: '#66769a', under: '#3a4466', trim: '#ffffff', pattern: 'stone' },
    drift: { top: '#eef6ff', side: '#7a90c0', under: '#46587c', trim: '#ffffff', pattern: 'snow' },
    ice: { top: '#9accf0', side: '#5a8cc8', under: '#36588c', trim: '#e8f8ff', pattern: 'snow' },
    mud: { top: '#8a8490', side: '#5a4a48', under: '#32282a', trim: '#d8dcf0', pattern: 'sand' },
    wood: { top: '#9a704c', side: '#6a4a32', under: '#3e2a1c', trim: '#e8ecf8', pattern: 'wood' },
    saddle: { top: '#a83848', side: '#7a2434', under: '#4a141e', trim: '#ffd23a', pattern: 'cloth' },
    blue: { top: '#aabce8', side: '#4a62a8', under: '#2a3868', trim: '#f0f4ff', pattern: 'snow' },
    red: { top: '#e0c0c8', side: '#9a4a5a', under: '#5a2834', trim: '#fff0f0', pattern: 'snow' }
  },
  land: {
    cell: 1.5, box: [-45, -45, 45, 45], base: -8, y: 4, seed: 43, skin: 'field', rock: 'crag',
    ops: [
      // a lumpy snowfield with deep drifts piled across it
      { op: 'bumps', shape: R(-45, -45, 45, 45), amp: .22, freq: .24 },
      { op: 'hill', at: [-12, 32], r: 8, y: 6.6 }, { op: 'hill', at: [19, 33], r: 10, y: 7.6, r1: 1 }, { op: 'hill', at: [-34, -5], r: 6, y: 6.6 }, { op: 'hill', at: [25, -15], r: 8, y: 7 },
      // the blue camp's round snow hill, and the red camp's mesa
      up(R(-36, 1.5, -19.5, 18), 8, { edge: 'slope', run: 9 }),
      lv(cut(19.5, 0, 37.5, 18, 3), 10),
      way([[36, 4, 34], [40.5, 7, 26], [34, 10, 19], [33, 10, 17.5]], 4.5, { skin: 'red' }),
      tint(R(-36, 1.5, -19.5, 18), 'blue', { y: 8 }), tint(R(19.5, 0, 37.5, 18), 'red', { y: 10 }),
      // the trench valley, a dugout off its side, and the two ramps down into it
      lv(R(-9, -1.5, -6, 22.5), 4), lv(R(6, -1.5, 9, 22.5), 4),
      down(R(-6, -1.5, 6, 21), -4), hall(R(-15, 6, -6, 12), -4, 4, { skin: 'wood' }),
      way([[-16.5, 4, 18], [-8.5, 0, 18], [-.5, -4, 18]], 4.5, { skin: 'mud' }),
      way([[18, 4, 3], [10, 0, 3], [2, -4, 3]], 4.5, { skin: 'mud' }),
      tint(R(-15, -1.5, 6, 21), 'mud', { y: -4 }),
      // the horse: its saddle, the girth ledge under its haunch, its brow
      lv(cut(-9, -27, 9, -10.5, 1.5), 16), lv(R(-9, -10.5, 15, -1.5), 10), lv(cut(-9, -42, 1.5, -31.5, 1.5), 26),
      tint(R(-9, -27, 9, -10.5), 'saddle', { y: 16 }), tint(R(-9, -10.5, 15, -1.5), 'ice', { y: 10 }), tint(R(-9, -42, 1.5, -31.5), 'ice', { y: 26 }),
      // the banner hill, and the walk up to it from the blue camp
      lv(cut(-40.5, -36, -24, -19.5, 3), 10),
      way([[-30, 8, 3], [-37.5, 9, -8], [-33, 10, -21]], 5, { skin: 'drift' }),
      // the mane ridge from the banner hill to the saddle, gated between two ice stacks
      way([[-25, 10, -23.6], [-23.5, 10, -23.6], [-17, 13, -23.6], [-13, 13, -23.6], [-7, 16, -23.6]], 3.4, { skin: 'ice' }),
      up(R(-16.5, -28.5, -13.5, -25.5), 19), up(R(-16.5, -21, -13.5, -18), 19),
      // the haunch ramp from the girth ledge to the saddle, gated too
      way([[12, 10, -4], [13.5, 12, -9], [13.5, 14, -13], [8, 16, -18]], 4.5, { skin: 'ice' }),
      up(R(7.5, -12, 10.5, -10.5), 19), up(R(16.5, -12, 19.5, -10.5), 19),
      // up the neck to the brow
      way([[5, 16, -24], [5, 16, -31], [7, 19, -37.5], [1, 22, -42.5], [-7, 26, -39]], 4.5, { skin: 'drift' }),
      up(R(0, -30, 3, -27), 21), up(R(7.5, -30, 10.5, -27), 21),
      // the thaw gate's shelf and the pass to it from the red camp
      lv(cut(27, -39, 42, -25.5, 1.5), 8),
      way([[33, 10, 2], [39, 9, -8], [38, 8, -20], [34, 8, -28]], 4.8, { skin: 'drift' }),
      { op: 'raise', shape: { rect: [9.75, -12.75, 1.5, 1.5] }, y: 15 },      // a slot in the rock a goblin could drop into and never leave: filled
      { op: 'level', shape: { rect: [-4, -37.5, 2.6, 2] }, y: 26 }             // the brow is flat to its corner
    ]
  },
  flags: ['winch', 'dugout'],
  pieces: [
    // two bridges across the trench
    // the north one is broken in two round a gun platform
    bridge([-7, 4, 7], [-2.4, 4, 12], { w: 3.2, sag: .2 }), D(0, 4, 12.4, 5.4, 4, { skin: 'wood' }), bridge([2.4, 4, 12], [7, 4, 7], { w: 3.2, sag: .2 }),
    bridge([-7, 4, 19.5], [7, 4, 19.5], { w: 3.2, sag: .3 }),
    // ways up: rungs out of the trench, ice on the mesa, the mane on the haunch
    climb([-2, 21], [2, 21], -4, 4, PI, 'bone'),
    climb([19.5, 6], [19.5, 12], 4, 10, -PI / 2, 'ice'),
    climb([-9, -8], [-9, -3.5], 4, 10, -PI / 2, 'ice'),
    // the winch hauls a harness lift out of the trench
    lift(0, -4, .5, 4, 4, [0, 14, 0], { speed: 4, mode: 'call', when: { flag: 'winch' }, skin: 'saddle' }),
    // an old siege catapult, still wound: it throws a goblin onto the haunch
    spring(19.4, 4, -5, [11.5, 10, -5], { h: 4, kind: 'catapult' }),
    wall([-6.3, -4, 6], [-6.3, -4, 12], { h: 4, t: .6, skin: 'wood', doors: [{ at: 3, w: 3, h: 3.2, when: { flag: 'dugout' } }] }),
    // down: from the saddle to the thaw gate, and from the brow all the way home
    zip([8, 16, -20.5], [30, 8, -29], { speed: 13 }),
    zip([-4, 26, -32], [-3, 4, 31], { speed: 17, shortcut: true }),
    // frozen soldiers, wagons, boulders and stakes are cover
    ...SOLDIERS.map(([x, y, z]) => cover(x, y, z, .9, .9, 2.2)), cover(-20.6, 8, 11, 1.6, 2.4), cover(35, 10, 13, 1.6, 2.4),
    ...FIELD.rocks.map(([x, z]) => ({ ...cover(x, 3.6, z, 2.4, 2.2, 2.4), ...(x === -13 ? { top: false } : {}) })),   // (no top over the dugout) ...FIELD.stakes.map(([x, z]) => cover(x, 3.6, z, 2.6, .5, 2.2)), cover(-15, 3.6, 36, 8.4, 2.8, 3),
    // a siege tower down across the east field, and a heap of broken shields on the west
    cover(12.6, 3.6, 9.6, 3, 8.4, 3), { ...cover(-13, 3.6, 9.8, 3.4, 4.4, 2.4), top: false }
  ],
  // cold lies over the open field and the ways between the sites, never over a site
  volumes: [[0, 3, 32, 80, 9, 22], [0, -5, 9, 22, 14, 24], [-31, 9, -28, 18, 9, 18], [28, 7, -17, 22, 9, 16], [-16, 11, -23.6, 14, 9, 8], [3, 18, -37, 12, 12, 14], [3, 9, -5, 24, 8, 8], [-20, 3, -6, 16, 9, 14]]
    .map(([x, y, z, w, h, d]) => ({ k: 'cold', x, y, z, w, h, d, warm: hearth.filter(q => abs(q[0] - x) < w / 2 + 5 && abs(q[2] - z) < d / 2 + 5).map(([hx, hy, hz]) => [hx, hy, hz, 4.6]) })),
  switches: [{ flag: 'winch', k: 'crank', at: [-3.4, -4, 3], mode: 'once' }, pair('dugout', 3, -4, 12)],
  gates: [
    { id: 'g1', x: -15, y: 13, z: -23.6, w: 5.6, yaw: PI / 2, needs: ['a', 'b'] },
    { id: 'g2', x: 13.5, y: 13, z: -11, w: 6.6, yaw: 0, needs: ['a', 'b'] },
    { id: 'g3', x: 5, y: 16, z: -28.5, w: 6, yaw: 0, needs: ['c'] }
  ],
  start: [0, 4, 34], exit: [34, 8, -33],
  sites: {
    a: site(-28, 8, 10, 16, 16), b: site(28, 10, 10, 16, 16), c: site(0, 16, -18, 18, 14), top: site(-4, 26, -36, 10, 8),
    lm: site(0, 16, -18, 18, 14), hide: site(0, -4, 10, 12, 10), npc: site(3, 4, 33.6, 3, 3), s0: site(-24.3, 10, -23.6, 2, 2), s1: site(-8.7, 15.2, -23.6, 2, 2)
  },
  graph: 'a+b > c > top',
  checkpoints: [[0, 4, 34], [-28, 8, 10], [28, 10, 10], [0, 16, -18], [-30, 10, -28], [34, 8, -31], [-4, 26, -36], [0, -4, 10], [3, 10, -5]],
  secrets: [[-12, -4, 9], [-38, 10, -33], [13.5, 10, -3]],
  chests: [[-37.5, 10, -34], [40, 8, -37], [-12, -4, 7.6], [-7.5, 16, -12.6]],
  nooks: [[-12, -4, 9], [-38, 10, -33], [13.5, 10, -3], [40, 8, -37], [19, 7.6, 33], [-34, 6.6, -5]],
  zones: [
    { x: 0, y: 4, z: 34, r: 5, yaw: 0, pitch: .48, dist: 9 },
    { x: 0, y: 16, z: -18, r: 10, pitch: .82, dist: 8.4 },
    { x: 5, y: 19, z: -36, r: 7, h: 7, pitch: .85, dist: 8.6 },
    { x: -4, y: 26, z: -36, r: 6, yaw: .5, pitch: .7, dist: 9.6 }
  ],
  find: { id: 'letter', name: 'The Unsent Letter', at: [-23, 8, 14], r: 2, v: 'CARRY', p: { at: { x: -23, y: 8, z: 14.4 }, to: { x: 23, y: 10, z: 13 } } },
  props: ['rearing ice horse', 'frozen soldiers', 'crossed war banners', 'cook wagons', 'trench duck boards', 'field campfires'],
  mechanic: { id: 'warmth', family: 'warmth' },
  walkFlags: ['winch', 'dugout'],
  art: chargeArt
}, { at: [0, 4, 40], yaw: PI }, { at: [34, 8, -37], yaw: 0 });

/* ============================ 53. the mirror lake ============================ */
// A moonlit lake in a silver bowl, and under its far shore the same country the wrong way up: the under garden,
// the under hall and the drowned room, with their sky full of upside-down things.
const MIRROR_CLIMBS = [[-27, -1.5, 3], [-10.5, 25.5, 2.6]];
function mirrorArt(a) {
  const m = mirror, silver = '#d8dcf8', silverD = '#8a90c8', gold = '#e8c870', night = '#2a2860', crystal = '#a8c8ff', deep = '#3ad0c0', violet = '#7a58c8', stone = '#5a5a9a';
  // moonstone down the cliffs of the upper shore, black glass down the walls of the under garden
  hang(a, [-45, -45, 45, 45], (x, z, i, j) => ['#6a68ac', '#7a78bc', '#5e5c9c'][(i + j * 2) % 3], 'stone', { min: 2.6, above: 5, max: 7, skip: MIRROR_CLIMBS });
  hang(a, [6, -10, 44, 31], (x, z, i, j) => ['#285a72', '#2a4a6e', '#36406e'][(i * 2 + j) % 3], 'metal', { under: -9, above: -11, max: 1 });
  for (const [x0, z0, x1, z1, y] of [[-14, -10, 1, 5, -12], [1, -17, 28, -3, -14], [24, -20, 39, -5, -16], [-3, -2, 15, 11, -12]]) lining(a, [x0, z0, x1, z1], y, 4.2, (x, z, i, j) => ['#443674', '#3a2e66', '#4e4088'][(i + j) % 3], 'brick');
  // the great silver frame standing on the horizon, a star sky inside it
  const fx = 6, fz = -54;
  const hoop2 = (cy, rx, ry, thick, c, d) => ring(46, (t, i) => a.far(fx + cos(t) * rx, cy + sin(t) * ry, fz + d, thick * 1.15 + (i % 2) * .2, thick, 2.2 + (i % 2) * .3, c, 'metal', 0, 0, Math.atan2(ry * cos(t), -rx * sin(t))));
  hoop2(21, 17, 25, 2.6, silver, 0); hoop2(21, 19.4, 27.6, 1, gold, .4); hoop2(21, 14.8, 22.6, .8, silverD, .8);
  for (const t of [0, PI / 2, PI, -PI / 2]) { const x = fx + cos(t) * 20.6, y = 21 + sin(t) * 28.8; for (const rz of [0, .785]) a.far(x, y, fz + .6, 3, 3, 1.6, gold, 'metal', 0, 0, rz); a.glow(x, y, fz + 1.6, 1.1, 1.1, .2, t > 1 && t < 2 ? '#ff5a8a' : '#8affff', 0, 0, .785); }
  for (let i = -6; i <= 6; i++) { const h = 40 * Math.sqrt(max(0, 1 - (i / 7) ** 2)); a.far(fx + i * 2.2, 21, fz - 1.4, 2.22, h, .3, i % 2 ? '#1a1844' : '#201e50'); }
  for (let i = 0; i < 70; i++) { const u = noise(i, 9) * 2 - 1, v = noise(9, i) * 2 - 1; if (u * u + v * v > .92) continue; const s2 = .2 + noise(i, i) * .45; a.glow(fx + u * 14, 21 + v * 21, fz - 1, s2, s2, .1, i % 5 ? '#ffffff' : '#ffd8a0', 0, 0, .785); }
  // the moon above and the moon below
  for (const [y, c, d] of [[38, '#f4f0ff', '#c8c0e8'], [-22, '#6ab8c8', '#4a8aa8']]) { for (const [w, h] of [[10, 6], [6, 10], [8.6, 8.6]]) a.far(-48, y, -50, w, h, 2 + w * .01, c, 'plain'); a.far(-50, y + 1.6 * Math.sign(y), -48.8, 2.4, 2.4, .3, d); a.far(-46.6, y - 2, -48.8, 1.6, 1.6, .3, d); }
  // glass trees on the shore; over the under garden their twins hang from floating sods, the wrong way up
  const tree = (x, y, z, h, down) => {
    const s2 = down ? -1 : 1, leaf = down ? ['#3a9aaa', '#4a6aba', '#6a5aaa'] : ['#c8d8ff', '#e8c8ff', '#a8e8ff'];
    for (let i = 0; i < 6; i++) a.box(x + sin(i) * .2, y + s2 * (i + .5) * h / 6, z, .8 - i * .07, h / 6 + .05, .8 - i * .07, down ? '#4a5a9a' : '#8a90c8', 'bark', 0, i * .4);
    for (let i = 0; i < 9; i++) { const t = i * 2.4, r = 1.2 + (i % 3) * .45; a.box(x + sin(t) * r, y + s2 * (h - .4 + (i % 4) * .6), z + cos(t) * r, 1.3, 1, 1.3, leaf[i % 3], 'metal', .4, t, .4); }
  };
  for (const [x, z, h] of [[-41, 30, 8], [-42, 6, 7], [-38, -18, 6], [-24, 37, 7], [16, 38, 8], [-13, 42, 5], [34, 36, 6], [-40, 43, 6], [42, -42, 7], [20, -34, 5], [-36, -40, 8]]) { const y = gy(a, x, z, 99, -99); if (y > 3) tree(x, y, z, h, false); }
  for (const [x, z, y, h] of [[18, 3, 14, 6], [34, 6, 17, 8], [22, 22, 13, 5], [36, 21, 15, 6], [27, -3, 18, 5]]) { a.box(x, y + .6, z, 4.2, 1.2, 4.2, '#585a9c', 'stone', 0, x); a.box(x, y + 1.4, z, 3.2, .5, 3.2, '#3a3a70', 'stone', 0, x); tree(x, y, z, h, true); a.glow(x, y - h - 1.6, z, .5, .6, .5, deep, 0, .785); }
  // the pier's twin hangs over the under garden: rails, posts and lamps, upside down
  for (const e of [-1, 1]) { a.box(26, 21, 11 + e * 8, 18, .5, .5, '#6a86c8', 'stone'); a.box(26 + e * 9, 21, 11, .5, .5, 15.4, '#6a86c8', 'stone'); }
  for (const e of [-1, 1]) for (const f of [-1, 1]) { a.box(26 + e * 9, 19.4, 11 + f * 8, .34, 3, .34, '#3a4a84', 'metal'); a.glow(26 + e * 9, 17.6, 11 + f * 8, .5, .6, .5, deep, 0, .785); }
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if ((i + j) % 2 === 0) a.box(26 + i * 2.4, 21.3, 11 + j * 2.1, 2.1, .14, 1.8, '#2a3a70', 'stone');
  // the under hall's furniture stands on its ceiling
  for (const [x, z] of [[-10, -5], [-8, .5]]) { a.box(x, -7.25, z, 1.8, .16, 1.2, '#8a90c8', 'wood'); for (const e of [-1, 1]) for (const f of [-1, 1]) a.box(x + e * .7, -7.62, z + f * .45, .14, .6, .14, '#8a90c8', 'wood'); a.glow(x, -7.56, z, .24, .34, .24, '#ffd8a0'); }
  // paired lanterns: warm above, their twins sea-green below
  const lamp = (x, y, z, c, post) => { a.box(x, y + .7, z, .16, 1.4, .16, post, 'metal'); a.glow(x, y + 1.62, z, .46, .5, .46, c, 0, .785); a.box(x, y + 1.95, z, .66, .14, .66, gold, 'metal'); };
  for (const [x, y, z] of [[-30, 0, 20], [-14.4, 0, 4], [-1.6, 12, -10.6], [13.6, 12, -25.4], [-27, 22, -21], [26.8, 6, -31], [-6.2, 4, 40.2], [1, 8, -2.4]]) lamp(x, y, z, '#c8e8ff', silverD);
  for (const [x, y, z] of [[13.4, -10, 20.2], [37, -10, 2], [13.4, -10, 1], [-10.6, -12, 2.6]]) lamp(x, y, z, deep, '#3a5a7a');
  // the two-faced boulder, pearl lilies on the lake and crystal reeds along its edge
  for (const [dx, c] of [[-.9, '#c8c0f0'], [.9, '#4a7a9a']]) a.box(-37 + dx, gy(a, -37, 24) + 1.2, 24, 1.8, 2.6, 2.6, c, 'stone', 0, .3);
  for (const e of [-1, 1]) a.glow(-37 + e * 1.85, gy(a, -37, 24) + 1.7, 24.4, .1, .4, .9, e < 0 ? '#ffffff' : deep, 0, .3);
  for (let i = 0; i < 22; i++) { const x = -9 + noise(i, 11) * 12, z = 9.4 + noise(11, i) * 11; a.box(x, -.74, z, 1.1, .1, 1.1, '#4a8a9a', 'leaf', 0, i); if (i % 2) a.glow(x, -.55, z, .4, .34, .4, i % 3 ? '#f4e8ff' : '#ffc8e8', 0, .785 + i); }
  const reeds = (x, z, k, c, tip) => { const y = gy(a, x, z); for (let i = 0; i < 6; i++) { const dx = (noise(x, i) - .5) * 1.8, dz = (noise(i, z) - .5) * 1.8, h = 1.2 + noise(i, k) * 2.6, lean = (noise(k, i) - .5) * .3; a.box(x + dx, y + h / 2, z + dz, .22, h, .22, c, 'metal', 0, i, lean); a.glow(x + dx - lean * h / 2, y + h + .2, z + dz, .28, .42, .28, tip, 0, .785); } };
  for (const [x, z] of [[-11.6, 7], [5.6, 23.4], [-11.6, 23.4], [-33, 17], [-34, -6], [38, 30]]) reeds(x, z, 1, crystal, '#ffffff');
  for (const [x, z] of [[38.4, 25], [13.6, 24], [38.4, 0]]) reeds(x, z, 2, '#3a6a8a', deep);
  // still pools lying in the shore, each holding a sky the wrong way round
  for (const [x, z, r] of [[-24, 34, 3.4], [-40, 12, 2.6], [-38, -6, 3], [12, 34, 2.8], [30, 36, 3.6], [-22, -16, 3.2], [-6, -6, 2.4], [20, -38, 3], [-38, -36, 2.6]]) {
    const y = gy(a, x, z, 99, -99);
    if (abs(y - 4) > .5) continue;
    paint(a, x, y + .24, z, r * 1.7, r, night, 0, 0); paint(a, x, y + .244, z, r, r * 1.7, night, 0, 0); paintRing(a, x, y + .22, z, r * .98, silver, 20, .22, .03);
    for (let i = 0; i < 6; i++) a.glow(x + (noise(i, x) - .5) * r, y + .27, z + (noise(z, i) - .5) * r, .16, .03, .16, i % 2 ? '#ffffff' : '#ffd8a0', 0, .785);
    a.glow(x + r * .3, y + .268, z - r * .25, r * .34, .03, r * .34, '#c8d8ff', 0, .785);
  }
  // a boathouse hanging upside down over the under garden, its boat still moored to its chimney
  { const x = 33, y = 19, z = 0; a.box(x, y, z, 6, 4, 5, '#6a5aa0', 'wood'); for (let i = 0; i < 3; i++) a.box(x, y - 2.4 - i * .7, z, 7 - i * 1.9, .72, 5.6, i % 2 ? '#3a2a6a' : '#4a3a7a', 'roof'); a.box(x + 1.6, y - 5, z + 1, 1, 1.8, 1, stone, 'brick'); a.box(x, y + 2.15, z, 7, .3, 6, silverD, 'stone');
    for (const e of [-1.6, 1.6]) a.glow(x + e, y - .2, z + 2.55, 1, 1.1, .1, '#ffd8a0'); a.box(x - .4, y + .6, z + 2.55, 1.2, 2.4, .1, '#2a1a4a', 'wood');
    beam(a.box, [x + 1.6, y - 5.8, z + 1], [x - 3, y - 7.6, z + 3], .08, silver, 'cloth'); a.box(x - 4, y - 8, z + 3.4, 3.4, .6, 1.6, '#8a5a7a', 'wood', PI, .4); a.box(x - 4, y - 7.6, z + 3.4, 2.8, .3, 1.2, '#4a2a4a', 'wood', PI, .4); }
  // the under hall: a chandelier standing up off the floor's shadow, and tall mirrors full of the wrong room
  const mirrorPane = (x, y, z, yaw, w = 2, h = 3) => { a.box(x, y + h / 2 + .2, z, w + .4, h + .4, .14, gold, 'metal', 0, yaw); const c = cos(yaw), s = sin(yaw); a.box(x + s * .08, y + h / 2 + .2, z + c * .08, w, h, .06, '#1a2a5a', 'plain', 0, yaw); a.glow(x + s * .13 - c * w * .2, y + h * .62, z + c * .13 + s * w * .2, .12, h * .5, .03, '#a8c8ff', 0, yaw, -.5); a.glow(x + s * .13 + c * w * .15, y + h * .4, z + c * .13 - s * w * .15, .08, h * .3, .03, '#8affe8', 0, yaw, -.5); };
  mirrorPane(-9, -12, -8.7, 0); mirrorPane(-4.6, -12, -8.7, 0); mirrorPane(-11.7, -12, -2, PI / 2);
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, x = -7 + sin(t) * 1.5, z = -2.5 + cos(t) * 1.5; a.box(x, -7.9, z, .14, .5, .14, gold, 'metal'); a.glow(x, -8.3, z, .18, .28, .18, '#c8e8ff', 0, t); } a.box(-7, -7.4, -2.5, .16, 1, .16, gold, 'metal');
  // the drowned room: furniture left on the bottom, and mirrors that were never taken down
  for (const [x, z, yaw] of [[27, -17.7, 0], [31, -17.7, 0], [35, -17.7, 0], [37.2, -12, -PI / 2]]) mirrorPane(x, -16, z, yaw, 1.8, 3);
  for (const [x, z, c] of [[27.4, -8, '#8a5a7a'], [35.6, -8.4, '#5a7a9a']]) { a.box(x, -15.5, z, 1.4, .3, 1.4, c, 'wood', .1, x, .15); a.box(x, -14.8, z - .6, 1.4, 1.3, .2, c, 'wood', .1, x, .15); for (const e of [-.5, .5]) for (const f of [-.5, .5]) a.box(x + e, -15.85, z + f, .14, .5, .14, c, 'wood'); }
  for (let i = 0; i < 40; i++) { const x = 26.5 + noise(i, 71) * 10, z = -17 + noise(71, i) * 10; if (i % 3) a.box(x, -15.96, z, .2 + noise(i, i) * .5, .06, .14, '#a8c8ff', 'metal', 0, i); else a.glow(x, -15.95, z, .26, .06, .12, '#8affe8', 0, i); }
  // the floors: moon phases on the shore garden, their ripples below, a star map on the pier, a star at the peak
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, x = -22 + sin(t) * 4.4, z = 12 - cos(t) * 4.4; paint(a, x, 0, z, 1.5, 1.5, silver, .785, .006); paint(a, x, 0, z, 1.5, 1.5, silver, 0, .007); const k = (i - 4) * .38; if (i !== 4) paint(a, x + k, 0, z, 1.5 - abs(k) * .2, 1.5, night, .785, .012); }
  paintRing(a, -22, 0, 12, 2.2, gold, 24, .14, .006);
  for (const [dx, dz, r, c] of [[0, 0, 5.4, deep], [-.7, .5, 3.8, violet], [-1.3, .9, 2.5, deep], [-1.8, 1.3, 1.2, violet], [3.8, -3.6, 1.7, deep], [4.1, -3.9, .8, violet]]) paintRing(a, 22 + dx, -10, 12 + dz, r, c, round(r * 8), .2, .004 + r * .001);
  const stars = [[-5, -3], [-2, -4.4], [0, -1.6], [3, -3], [5, -.4], [2.4, 2], [-1.4, 3.4], [-4.4, 1.6], [0, -1.6]];
  for (let i = 0; i + 1 < stars.length; i++) { const [x0, z0] = stars[i], [x1, z1] = stars[i + 1], l = hypot(x1 - x0, z1 - z0); paint(a, 6 + (x0 + x1) / 2, 12, -18 + (z0 + z1) / 2, .14, l - .7, gold, Math.atan2(x1 - x0, z1 - z0), .004 + i * .0006); }
  for (const [dx, dz] of stars.slice(0, -1)) { paint(a, 6 + dx, 12, -18 + dz, .8, .8, '#ffffff', 0, .012); paint(a, 6 + dx, 12, -18 + dz, .8, .8, '#ffffff', .785, .014); }
  for (let i = 0; i < 5; i++) { const t = i / 5 * TAU; paint(a, -22 + sin(t) * 1.7, 22, -26 + cos(t) * 1.7, .9, 3.4, '#ff8ab8', t, .006 + i * .001); }
  paint(a, -22, 22, -26, 1.8, 1.8, silver, .785, .016);
  scatter(a, -44, -44, 44, 44, 4, 120, 61, (x, y, z, i) => { if (i % 3) a.box(x, y + .05, z, .12 + noise(i, x) * .2, .1, .12, i % 2 ? '#c8ccf0' : '#7a80c0', 'stone', 0, i); else a.glow(x, y + .03, z, .2, .04, .2, i % 6 ? '#8a9ae8' : '#ffffff', 0, .785); });
  // lights lying on the black glass of the under garden, like stars seen from the other side
  scatter(a, 12, -2, 40, 28, -10, 44, 63, (x, y, z, i) => { a.glow(x, y + .03, z, .18, .04, .18, i % 3 ? '#8affe8' : '#b89aff', 0, .785); });
  gateDress(a, m, { a: [-29.4, 0, 4.4], b: [13.4, -10, 26], c: [-1.6, 12, -26] }, silverD);
  a.sparkle(0, 8, 0, 34, ['#ffffff', '#c8d8ff'], 4, .25); a.sparkle(24, -5, 10, 16, ['#8affe8', '#b89aff'], 4, .5); a.sparkle(6, 16, -46, 10, ['#ffffff'], 4, 0);
  // your reflection, waving from inside the frame
  const twin = a.group(-4, 14, -46, (b, l) => { b.box(0, 0, 0, 3, 4, 1, '#4a58a8', 'cloth'); b.box(0, 3.4, 0, 3.6, 3, 1.4, '#a8bcff'); for (const e of [-1, 1]) { l.box(e * .9, 3.8, .75, .8, .5, .1, '#ff3a5a', 'plain', 0, 0, e * .3); b.box(e * 2.4, 3.6, 0, 1.8, .9, .5, '#a8bcff', 'plain', 0, 0, e * .35); b.box(e * 2.1, .2, 0, .8, 3, .7, '#4a58a8', 'cloth', 0, 0, e * .6); } l.box(0, 2.6, .75, 2, .4, .1, '#ffffff'); });
  a.anim((dt, t) => { twin.position.set(fx + sin(t * .23) * 6, 13 + sin(t * 1.3) * .6, fz + .4); twin.rotation.z = sin(t * .9) * .08; });
}

const mirror = finish({
  id: 'mirror', name: 'The Mirror Lake', line: 'Step through a still pool: the same lake, the other way up.', arriveName: 'The silver frame',
  theme: { sky: ['#100c30', '#5c68bc'], fog: [58, 165], sun: '#e0e4ff', light: [.74, .76, .96], air: ['#ffffff', '#b8c8ff'], abyss: { type: 'stars', colors: ['#06081c', '#102448', '#8ad8ff'] } },
  floorY: -24, cast: 'mirror', feel: 'wacky',
  palette: { top: '#8c9cd8', side: '#585a9c', under: '#2c2a5c', trim: '#e8e8ff', pattern: 'stone' },
  skins: {
    moon: { top: '#b4b8ec', side: '#6a68ac', under: '#34306a', trim: '#fff0c8', pattern: 'stone' },
    shore: { top: '#8088c0', side: '#4e4c8c', under: '#2a2858', trim: '#e8e8ff', pattern: 'sand' },
    rock: { top: '#6a68a8', side: '#4a488c', under: '#28265a', trim: '#c8c8ff', pattern: 'stone' },
    glass: { top: '#7ac0d8', side: '#4a78a8', under: '#2a4470', trim: '#e8ffff', pattern: 'metal' },
    deep: { top: '#3a8a94', side: '#285a72', under: '#162e48', trim: '#a8ffe8', pattern: 'stone' },
    abyssal: { top: '#6a58a0', side: '#443674', under: '#241c48', trim: '#c8b0ff', pattern: 'brick' }
  },
  land: {
    cell: 1.5, box: [-45, -45, 45, 45], base: -20, y: 4, seed: 53, skin: 'shore', rock: 'rock',
    ops: [
      { op: 'bumps', shape: R(-45, -45, 45, 45), amp: .18, freq: .2 },
      // the silver bowl of the lake, sloping down from the shores, and the deep water in its middle
      down(cut(-31, 0, 9, 23, 6), 0, { edge: 'slope', run: 9 }),
      lv(cut(-31.5, -1.5, -12, 22.5, 3), 0),
      lv(R(-36, 6, -30, 12), 0),
      down(R(-6, 12, 0, 18), -4, { edge: 'slope', run: 7 }),
      tint(R(-31.5, -1.5, -12, 22.5), 'moon', { y: 0 }),
      // a moonstone outcrop on the south shore, with something on top for whoever hops up
      up(R(-13.5, 25.5, -7.5, 30), 6),
      // silver dunes round the far edges of the shore
      { op: 'hill', at: [-36, 36], r: 7, y: 7.4 }, { op: 'hill', at: [-37, -20], r: 8, y: 7.6, r1: 1 }, { op: 'hill', at: [20, 37], r: 7, y: 7.2 }, { op: 'hill', at: [-6, -36], r: 7, y: 7.4 },
      // a silver crag over the shore garden
      up(R(-30, -7.5, -24, -1.5), 7),
      // the under garden, sunk in black glass, and the shaft the moon rides
      down(cut(12, -1.5, 40.5, 28.5, 4.5), -10), down(R(15, -6, 19.5, -1.5), -10),
      tint(R(12, -6, 40.5, 28.5), 'deep', { y: -10 }),
      // the moon ledge, the moon pier above it and the only way between them
      lv(R(0, -9, 15, -1.5), 8), lv(cut(-3, -27, 15, -10.5, 1.5), 12),
      tint(R(0, -9, 15, -1.5), 'moon', { y: 8 }), tint(R(-3, -27, 15, -10.5), 'moon', { y: 12 }),
      way([[7.5, 8, -3], [7.5, 12, -11]], 4.5, { skin: 'glass' }),
      up(R(1.5, -9, 4.5, -6), 17), up(R(10.5, -9, 13.5, -6), 17),
      // up from the shore garden to the ledge
      way([[-20, 0, 3], [-12, 3, 0], [-4, 6, 0], [1.5, 8, -2.5]], 4.5, { skin: 'glass' }),
      // the star arch's peak, and the silver climb round to it, pinched at its gate
      lv(cut(-28.5, -33, -16.5, -19.5, 1.5), 22),
      way([[-1, 12, -22.5], [-5.5, 12, -22.5], [-9.5, 14, -22.5], [-11, 14, -23], [-11, 14, -24], [-11, 16, -28], [-11, 16, -30.5], [-11, 18.5, -35.5], [-12.5, 18.5, -35.5], [-21, 22, -35.5], [-22, 22, -30]], 4, { skin: 'glass' }),
      up(R(-16.5, -33, -13.5, -27.5), 22), up(R(-9, -30.5, -6, -27.5), 22),
      // the far shore, and the way over to it from the pier
      lv(cut(25.5, -42, 40.5, -30, 1.5), 6), tint(R(25.5, -42, 40.5, -30), 'moon', { y: 6 }),
      way([[13, 12, -15], [22, 10.4, -15], [23, 9, -24], [31, 7.8, -24], [32, 6, -32]], 4.2, { skin: 'glass' }),
      // under the lake: the hall, the reflections' passage to the under garden, the drowned room and its dark stairs
      hall(R(-12, -9, 0, 3), -12, 5, { skin: 'abyssal' }),
      tunnel([[-2, -12, 0], [5, -11.4, 0], [6.5, -10.6, 7.5], [13.5, -10, 8]], 3.6, 4.2, { skin: 'glass' }),
      hall(R(25.5, -18, 37.5, -6), -16, 4.8, { skin: 'abyssal' }),
      tunnel([[28.5, -10, 1], [30.5, -16, -12]], 4.5, 4.6, { skin: 'deep' }),
      tunnel([[26.5, -16, -12], [13, -14, -13], [2, -12, -6], [-3, -12, -4]], 4.5, 4.4, { skin: 'abyssal' }),
      // the twin lift's shaft up out of the hall
      down(R(-4.5, -7.5, 0, -3), -12)
    ]
  },
  flags: ['twin', 'far', 'pearl'],
  pieces: [
    // the still pools: shore to deep, garden to hall
    door([4.8, 4, 36], -PI / 2, [30, -10, 18], -PI / 2, { color: '#8affe8' }),
    door([-14.9, 0, 16], -PI / 2, [-9.4, -12, .6], PI / 2, { color: '#d8b0ff' }),
    // ways up: silver holds on the crag, a disc of moonlight from the under garden, the twin lift from the hall
    climb([-29, -1.5], [-25.5, -1.5], 0, 7, 0, 'ice'),
    climb([-12, 25.5], [-9, 25.5], 1.1, 6, PI, 'ice'),
    lift(17, -10, -3.5, 4, 4, [0, 18, 0], { speed: 4.5, mode: 'call', skin: 'moon' }),
    lift(-2.25, -12, -5.25, 4.4, 4.4, [0, 20, 0], { speed: 4, when: { flag: 'twin' }, skin: 'moon' }),
    // what a lever moves in one world moves in the other
    wall([-4.5, 12, -24.8], [-4.5, 12, -20.2], { h: 4.8, t: .5, skin: 'glass', doors: [{ at: 2.3, w: 3.2, h: 4.5, when: { flag: 'twin' } }] }),
    wall([3, -12, -10], [3, -12, -4], { h: 4.6, t: .5, skin: 'abyssal', doors: [{ at: 3, w: 3.2, h: 4.2, when: { flag: 'twin', not: true } }] }),
    room(-33, 0, 9, 6, 6, { h: 4, roof: 'dome', roofWalk: true, open: true, skin: 'moon', doors: [{ side: 'e', w: 2.8, when: { flag: 'pearl' } }] }),
    // the ways home: a thread of light from the peak, another to the far shore, and the one the far bell raises
    zip([-18, 22, -20.4], [-23, 0, 9], { speed: 13, shortcut: true }),
    zip([-17, 22, -23], [28, 6, -39], { speed: 15 }),
    zip([38, 6, -31], [6, 4, 36], { speed: 16, when: { flag: 'far' }, shortcut: true })
  ],
  switches: [
    { flag: 'twin', k: 'lever', at: [-10, -12, -6.6], mode: 'toggle' },
    { flag: 'twin', k: 'lever', at: [1.4, 12, -13], mode: 'toggle' },
    { flag: 'far', k: 'bell', at: [35, 6, -35], mode: 'once' },
    pair('pearl', -28, 0, 18.4)
  ],
  volumes: [
    { k: 'water', id: 'lake', x: -3, z: 15, w: 15, d: 15, bed: -4, levels: [-.8], deep: 'swim' },
    { k: 'dark', x: 6, y: -17, z: -8, w: 70, h: 10.6, d: 30, ambient: .55 }
  ],
  lights: [[-10, -8.4, -5, 8], [-2, -8.4, 1, 8], [-8, -8.4, .5, 7], [8, -9.8, -13, 8], [18, -10.8, -13, 8], [28, -12.6, -9, 9], [34, -12.6, -15, 8], [29.6, -9, -3, 7], [6.4, -6.8, 4, 7]].map(([x, y, z, r]) => ({ at: [x, y, z], r })),
  gates: [
    { id: 'g1', x: 7.5, y: 10, z: -7, w: 5.6, yaw: 0, needs: ['a', 'b'] },
    { id: 'g2', x: -11, y: 16, z: -29, w: 5.4, yaw: 0, needs: ['c'] }
  ],
  start: [0, 4, 33.6], exit: [33, 6, -37.4],
  sites: {
    a: site(-22, 0, 12, 16, 16), b: site(23, -10, 12, 16, 16), c: site(6, 12, -18, 18, 14), top: site(-22, 22, -26, 10, 10),
    lm: site(6, 12, -18, 18, 14), hide: site(31.5, -16, -12, 9, 9), npc: site(-3, 4, 34, 3, 3), s0: site(-1.6, -12, 0, 2, 2), s1: site(13.5, -10, 8, 2, 2)
  },
  graph: 'a+b > c > top',
  checkpoints: [[0, 4, 33.6], [-22, 0, 12], [23, -10, 12], [6, 12, -18], [-22, 22, -26], [32, 6, -36], [31.5, -16, -12], [-6, -12, -2], [12.5, 8, -3]],
  secrets: [[-27, 7, -5], [35, -16, -16], [-33, 0, 9]],
  chests: [[-26, 7, -3.4], [37, -10, 25], [-10.4, -12, -7.6], [-11.5, 6, 28]],
  nooks: [[-27, 7, -5], [35, -16, -16], [-33, 0, 9], [-11.5, 6, 28], [-10.4, -12, -7.6], [37, -10, 25], [38, 4, 38], [-38, 4, -34]],
  zones: [
    { x: 0, y: 4, z: 33.6, r: 5, yaw: .15, pitch: .48, dist: 9 },
    { x: 23, y: -10, z: 12, r: 14, pitch: .72, dist: 8 },
    { x: 8, y: -12, z: -8, w: 52, d: 26, h: 4.5, pitch: .52, dist: 5.4, fog: { near: 9, far: 34, color: '#0a0a28' } },
    { x: -22, y: 22, z: -26, r: 6, yaw: .7, pitch: .66, dist: 9.6 }
  ],
  find: { id: 'key', name: 'The Reflection’s Key', at: [-27.6, 0, 6.6], r: 2, v: 'POSE', p: { at: { x: -27.6, y: 0, z: 6.6 }, seq: ['HELLO', 'DANCE'], mirror: true } },
  props: ['silver oval frame', 'crystal reeds', 'glass trees and their twins', 'paired lanterns', 'two-faced boulder', 'pearl lilies'],
  mechanic: { id: 'mirror_swap', family: 'world flip' },
  walkFlags: ['twin', 'far', 'pearl'],
  art: mirrorArt
}, { at: [0, 4, 39.4], yaw: PI }, { at: [33, 6, -40], yaw: 0 });

// Nothing a goblin can drop on is hollow from above: a prop blocker with higher ground beside it has a walkable,
// open top, so a jump from up there ends standing on it, not inside it. `top: false` leaves one as it was.
function solidTops(maps) {
  for (const m of Object.values(maps)) {
    if (!m.land) continue;
    const land = landOf(m);
    const overlooked = p => {
      const hw = (p.w ?? p.r * 2) / 2, hd = (p.d ?? p.r * 2) / 2;
      for (let x = p.x - hw - 5; x <= p.x + hw + 5; x += .5) for (let z = p.z - hd - 5; z <= p.z + hd + 5; z += .5) {
        const d = Math.hypot(Math.max(0, Math.abs(x - p.x) - hw), Math.max(0, Math.abs(z - p.z) - hd));
        if (d > .2 && d <= 4.8 && land.topBelow(x, z, 60) > p.y1 - .9) return true;
      }
      return false;
    };
    m.pieces = m.pieces.map(p => (p.k === 'block' || p.k === 'column') && p.hide && p.top === undefined && overlooked(p) ? { ...p, top: true, open: true } : p);
  }
  return maps;
}
export const MAPS = solidTops({ sleeper, sky_works, shadow_locks, game_table, charge:frozen_charge, mirror });
