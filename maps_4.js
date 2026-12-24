// Story maps, packet 4: the Chocolate Works, the Cloud Castle, the Masquerade, the Leviathan, the Dragon's Hoard, the Skeleton Wedding.
// All six stand on solid land (terrain.js). Pure data plus art(a). Art has no collision.
import { landOf } from './terrain.js';

const PI = Math.PI, TAU = PI * 2;

/* ---------- piece shorthands ---------- */
const D = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const O = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const S = (w, pts, o) => ({ k: 'stairs', w, pts, ...o });
const P = (w, pts, o) => ({ k: 'path', w, pts, ...o });
const RP = (a, b, w, o) => ({ k: 'ramp', a, b, w, ...o });
const BR = (a, b, w, o) => ({ k: 'bridge', a, b, w, sag: .3, ...o });
const HX = (x, z, r, w, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o });
const RM = (x, y, z, w, d, o) => ({ k: 'room', x, y, z, w, d, ...o });
const LD = (x, z, y0, y1, yaw, o) => ({ k: 'ladder', x, z, y0, y1, yaw, ...o });
const ZP = (a, b, o) => ({ k: 'zip', a, b, speed: 11, shortcut: true, ...o });
const LF = (x, y, z, w, d, to, o) => ({ k: 'lift', x, y, z, w, d, to, mode: 'call', ...o });
const BK = (x, y0, y1, z, w, d, o) => ({ k: 'block', x, y0, y1, z, w, d, ...o });
// a hidden block so that a prop on a floor is solid
const HB = (x, y, z, w, d, h = 1.4) => ({ k: 'block', x, y0: y, y1: y + h, z, w, d, hide: true });
const site = (x, y, z, w, d) => ({ x, y, z, w, d });
const gate = (id, x, y, z, w, yaw, needs, o) => ({ id, x, y, z, w, yaw, needs, ...o });
const cam = (x, y, z, r, o) => ({ x, y, z, r, yaw: null, pitch: .86, dist: 7.6, h: 3, ...o });
const spiral = (x, y, z, r, h = 7) => cam(x, y, z, r, { yaw: 'path', h });

/* ---------- land: shapes and ops (terrain.js), and the new ways up ---------- */
const R4 = (x0, z0, x1, z1, rough) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0], ...(rough ? { rough } : {}) });
const AT = (x, z, r, rough) => ({ at: [x, z], r, ...(rough ? { rough } : {}) });
const POLY = (pts, rough) => ({ poly: pts, ...(rough ? { rough } : {}) });
const LINE = (pts, w, rough) => ({ line: pts, w, ...(rough ? { rough } : {}) });
const level = (shape, y) => ({ op: 'level', shape, y });
const raise = (shape, y) => ({ op: 'raise', shape, y });
const dig = (shape, y) => ({ op: 'dig', shape, y });
const trail = (pts, w, o) => ({ op: 'trail', pts, w, ...o });
const paint = (shape, o) => ({ op: 'paint', shape, ...o });
const tunnel = (pts, w, h, o) => ({ op: 'cave', pts, w, h, rough: .3, ...o });
const chamber = (shape, y, h, o) => ({ op: 'cave', shape, y, h, rough: .3, ...o });
const climb = (a, b, y0, y1, yaw, style, o) => ({ k: 'climb', a, b, y0, y1, yaw, style, ...o });
const swing = (pivot, a, b, o) => ({ k: 'vineswing', pivot, a, b, dur: 1.6, style: 'rope', ...o });
const pad = (x, y, z, to, kind, o) => ({ k: 'pad', x, y, z, to, kind, ...o });
// the ground of a map under a point (for art), or `miss` where there is none
const groundAt = (map, x, z, under = Infinity, miss = 0) => { const y = landOf(map).topBelow(x, z, under); return y === -Infinity ? miss : y; };
// f(x, y, z, dx, dz, fall, n) for each walkable edge with a drop of at least `fall` (dx, dz points out over it)
function rim(map, fall, f) {
  const land = landOf(map);
  let n = 0;
  for (const q of land.solids) {
    if (!q.walk) continue;
    for (const [dx, dz, i, j] of [[1, 0, 1, 3], [-1, 0, 0, 2], [0, 1, 2, 3], [0, -1, 0, 1]]) {
      if (q.i + dx < 0 || q.j + dz < 0 || q.i + dx >= land.nx || q.j + dz >= land.nz) continue;
      const y = (q.t[i] + q.t[j]) / 2, list = land.grid[(q.i + dx) * land.nz + q.j + dz] ?? [];
      let below = -Infinity, wall = false;
      for (const o of list) { const m = Math.max(...o.t), b = Math.min(...o.b); if (m <= y + .5) below = Math.max(below, m); else if (b < y + 2) wall = true; }
      if (!wall && y - Math.max(below, land.base) >= fall) f(q.x + dx * q.sz / 2, y, q.z + dz * q.sz / 2, dx, dz, y - below, n++);
    }
  }
}
// f(x, y, z, dx, dz, height, n) at the foot of walls: walkable cells with rock beside them
function walls(map, high, f) {
  const land = landOf(map);
  let n = 0;
  for (const q of land.solids) {
    if (!q.walk) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (q.i + dx < 0 || q.j + dz < 0 || q.i + dx >= land.nx || q.j + dz >= land.nz) continue;
      const list = land.grid[(q.i + dx) * land.nz + q.j + dz] ?? [], y = q.y;
      const hit = list.find(o => Math.min(...o.t) > y + high && Math.min(...o.b) < y + .6);
      if (hit) f(q.x + dx * q.sz / 2, y, q.z + dz * q.sz / 2, dx, dz, Math.min(...hit.t) - y, n++);
    }
  }
}

// the fields every map derives from its sites
function finish(map) {
  const s = map.sites, p = q => [q.x, q.y, q.z];
  map.marks = { ...map.marks };
  for (const k of ['a', 'b', 'c', 'top', 'lm', 'hide', 'npc', 's0', 's1']) map.marks['q_' + k] = p(s[k]);
  map.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), x: s[k].x, y: s[k].y, z: s[k].z, w: s[k].w, d: s[k].d }));
  map.hazard = null;
  map.arrive ??= { style: 'walk', name: 'The arrival gate' };
  map.leave ??= { style: 'walk', name: 'The home gate', hint: 'Walk into the home gate' };
  return map;
}

/* ---------- drawing helpers ---------- */
// boxes in a turned local frame
function at(a, x, y, z, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), X = (lx, lz) => x + lx * c + lz * s, Z = (lx, lz) => z - lx * s + lz * c;
  return {
    box: (lx, ly, lz, w, h, d, col, kind, rx = 0, ry = 0, rz = 0) => a.box(X(lx, lz), y + ly, Z(lx, lz), w, h, d, col, kind, rx, yaw + ry, rz),
    far: (lx, ly, lz, w, h, d, col, kind, rx = 0, ry = 0, rz = 0) => a.far(X(lx, lz), y + ly, Z(lx, lz), w, h, d, col, kind, rx, yaw + ry, rz),
    glow: (lx, ly, lz, w, h, d, col, rx = 0, ry = 0, rz = 0) => a.glow(X(lx, lz), y + ly, Z(lx, lz), w, h, d, col, rx, yaw + ry, rz)
  };
}
// eight-sided post from y0 to y1 (f is a.box, a.far or a builder's box)
function octa(f, x, z, y0, y1, r, col, kind = 'plain') {
  const s = r * 1.84, y = (y0 + y1) / 2, h = y1 - y0;
  f(x, y, z, s, h, s * .72, col, kind); f(x, y, z, s * .72, h - .016, s, col, kind);
  f(x, y, z, s * .76, h - .032, s * .76, col, kind, 0, PI / 4, 0);
}
// a ring of n flat segments facing outwards
function hoop(f, x, y, z, r, n, h, t, col, kind = 'plain', skip) {
  const w = TAU * r / n + .04;
  for (let i = 0; i < n; i++) { if (skip?.(i)) continue; const a = i / n * TAU; f(x + Math.sin(a) * r, y + (i % 2) * .004, z + Math.cos(a) * r, w, h, t, typeof col === 'function' ? col(i) : col, kind, 0, a, 0); }
}
// a rounded blob of blocks
function orb(f, x, y, z, r, col, kind = 'plain') {
  f(x, y, z, r * 2, r * 1.14, r * 1.14, col, kind); f(x, y, z, r * 1.14, r * 2, r * 1.12, col, kind); f(x, y, z, r * 1.12, r * 1.12, r * 2, col, kind);
  f(x, y, z, r * 1.6, r * 1.6, r * 1.6, col, kind);
}
// a chain or rope from p to q with a sag
function strand(f, p, q, sag, n, col, t = .09, kind = 'metal', bead) {
  let a = p;
  for (let i = 1; i <= n; i++) {
    const u = i / n, b = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - sag * 4 * u * (1 - u), p[2] + (q[2] - p[2]) * u];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), len = Math.hypot(flat, dy);
    f((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t, t, len + .04, col, kind, -Math.atan2(dy, flat), Math.atan2(dx, dz), 0);
    if (i < n) bead?.(b[0], b[1], b[2], i);
    a = b;
  }
}
// walk a path piece's line: f(x, y, z, yaw, n) every `step`, at the height the floor really has there
function along(pts, w, step, f) {
  let n = 0, left = step / 2;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), fa = i > 0 ? .7 * w : 0, fb = i + 2 < pts.length ? .7 * w : 0, yaw = Math.atan2(dx, dz);
    for (; left < L; left += step) { const u = left / L, v = Math.max(0, Math.min(1, (left - fa) / Math.max(.01, L - fa - fb))); f(a[0] + dx * u, a[1] + (b[1] - a[1]) * v, a[2] + dz * u, yaw, n++); }
    left -= L;
  }
}
// a lamp on a post
function lamp(a, x, y, z, h, glow, post = '#4a3a3a') {
  a.box(x, y + h / 2, z, .22, h, .22, post, 'wood'); a.box(x, y + h + .02, z, .6, .1, .6, post, 'metal');
  a.glow(x, y + h + .34, z, .42, .5, .42, glow); a.box(x, y + h + .66, z, .66, .14, .66, post, 'metal', 0, PI / 4, 0);
}
// candles with a flickering cap
function candle(a, x, y, z, h, wax = '#f4ecd8') {
  a.box(x, y + h / 2, z, .16, h, .16, wax, 'bone'); a.glow(x, y + h + .13, z, .13, .22, .13, '#ffc14a', 0, PI / 4, 0);
}
// a flat inlaid ring on a floor, never high enough to trip on
function inlay(a, x, y, z, r, col, n = 36, t = .3) { hoop(a.box, x, y + .012, z, r, n, .016, t, col); }

let MAPS_CHOCO;
/* =====================================================================================================
   4. choco: a cocoa quarry. A chocolate river runs in a gorge between the wafer yards in the south and the
   wafer cliffs in the north; three crossings (gated), then up the cliffs to the gumball tower.
   ===================================================================================================== */
const choco = (() => {
  const FLOOD = -4;
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 41, skin: 'cocoa', rock: 'wafercliff',
    ops: [
      level(R4(-9, 31, 9, 44), 4), paint(R4(-9, 31, 9, 44), { skin: 'plank' }),                  // S: the loading dock
      raise(POLY([[-44, -16], [-30, -15], [-28, -2], [-31, 3], [-44, 4]]), 7),                   // the old wafer spoil heap (the cellar is in it)
      level(R4(14, 5, 34, 22.7), 6), level(R4(33, 8, 43, 20), 6), paint(R4(14, 5, 34, 23), { skin: 'foil' }),   // B: the wrapping terrace
      level(R4(-11, -27, 11, -10), 12), level(R4(-12, -44, 12, -27), 12),                        // C: the cream cliff and the tower's skirt
      paint(R4(-11, -27, 11, -10), { skin: 'cream' }),
      level(AT(0, -33, 4.4), 20), paint(AT(0, -33, 4.4), { skin: 'foil' }),                      // T: the gumball tower
      paint(R4(-32, 8, -16, 24), { skin: 'wafer' }),                                              // A: the wafer yard
      paint(AT(1, 8, 6.5, .8), { skin: 'steel' }), paint(AT(-12, 34, 5, .9), { skin: 'cream' }), paint(AT(24, 33, 8, .9), { skin: 'sugar' }),
      paint(AT(-28, -36, 8, .9), { skin: 'sugar' }), paint(AT(30, -37, 7, .9), { skin: 'cream' }), paint(AT(26, -6, 4, .9), { skin: 'sugar' }),
      paint(R4(-44, -13, -31, 4), { skin: 'wafer' }),
      level(R4(22, -30, 36, -15), 12), paint(R4(22, -30, 36, -15), { skin: 'foil' }),            // X: the wrapper dock
      level(R4(11, -19, 18, -7), 9),                                                             // the landing of the east crossing
      level(R4(-44, 16, -38, 30), 6),                                                              // a wafer stack west of the yard
      level(R4(38, -32, 44, -18), 3),
      level(R4(-13, 20, -8, 28), 4), level(R4(-13, 20, -8, 24), 5),                         // a stack of wafer slabs in the yard
      raise(R4(-36, 29, -20, 44), 6), dig(R4(-30, 24, -26, 39), 0),                              // the belt alley
      // ways up
      trail([[-7, 4, 36], [-12, 2, 35], [-19, 0, 33]], 3.6, { skin: 'wafer' }),
      trail([[0, 4, 32], [0, 0, 23]], 3.6, { skin: 'wafer' }),
      trail([[3, 0, 20], [10, 3, 21], [17, 6, 20]], 3.6, { skin: 'wafer' }),
      trail([[13, 9, -10], [17, 10.5, -14], [11, 12, -18]], 3.4, { skin: 'wafer' }),
      trail([[-15, 0, -10], [-18, 2, -18], [-19, 5, -26], [-15, 7.5, -32], [-10, 10, -33], [-9, 12, -27]], 3.6, { skin: 'wafer' }),
      trail([[8, 12, -24], [11, 12, -28], [11, 15, -36], [5, 16, -42], [-4, 17, -42.5], [-10, 18.4, -37], [-4, 20, -33.6]], 3.2, { skin: 'liquorice' }),
      // the river of chocolate, the cellar in the spoil heap, the syrup shaft and the hole in the tower
      { op: 'gorge', pts: [[-44, -23], [-31, -21], [-20, -6], [-10, 0], [0, 0], [20, 0], [44, -3]], w: 8.4, y: -6, rough: .35 },
      chamber(R4(-41, -13, -32, -5), -5, 5, { skin: 'pipe' }), chamber(R4(-41, -13, -36, -9), -5, 30, { skin: 'pipe' }),
      tunnel([[-36, 0, 7], [-36, -2.5, 1], [-36, -5, -6]], 3.6, 4.2, { skin: 'pipe', rough: 0 }),
      dig(R4(18, -29, 22, -25), -.4),
      tunnel([[0, 12, -26], [0, 12, -33]], 3.2, 3.6, { skin: 'cream' })
    ]
  };
  // a conveyor ring round each of the two southern yards, and the belts that run you over the middle crossing
  const ring = (x, y, z, dir, r = 10.2) => O(x, y + .02, z, r, { r0: r - 1.3, skin: 'belt', belt: { w: dir * .17, flip: 'rev' }, thick: .3, hold: 'none' });
  const pieces = [
    ring(-24, 0, 16, 1), ring(24, 6, 14, -1, 9.4),
    // the liquorice pipe walk (s0, s1): the narrow way from the dock to the wrapping terrace
    BR([5.6, 4, 33], [21, 6, 22.4], 2.6, { skin: 'liquorice', sag: .05 }),
    // the three crossings of the chocolate river
    BR([-15, 0, 4.5], [-15, 0, -9], 3.6, { skin: 'wafer', sag: .15 }),
    D(0, 0, 0, 3.4, 10.4, { skin: 'belt', belt: { v: [0, -1.6], flip: 'rev' }, thick: .5 }),
    BR([15.6, 6, 5.6], [14.2, 9, -7.6], 3.4, { skin: 'wafer', sag: .15 }),
    // the wrapper bridge to the home dock
    BR([10.4, 12, -22], [22.6, 12, -22], 3, { skin: 'liquorice', sag: .3 }),
    // a wrapper ramp that unrolls once someone turns the valve at the home end
    P(3.4, [[30, 12, -15], [35, 9, -8], [31, 6, 3], [28.4, 6, 6]], { skin: 'foil', shortcut: true, when: { flag: 'chute', on: true } }),
    // other ways up: the marshmallow mushroom, two wafer faces, the syrup shaft with its raft
    pad(9, 0, 12, [17, 6, 12], 'mushroom', { r: 1.3, h: 3 }),
    climb([14, 8], [14, 11.6], 0, 6, -PI / 2, 'rock'),
    climb([-38, 19], [-38, 23], 0, 6, PI / 2, 'rock'),
    climb([23.5, -15], [28.5, -15], 0, 12, 0, 'rock'),
    D(20.4, 0, -27, 3.2, 3.6, { skin: 'wafer', float: { water: 'syrup', off: .2 } }),
    // the fighting belt up the alley (beaten with the lever thrown)
    D(-28, .02, 30, 3.4, 9, { skin: 'belt', belt: { v: [0, -5.6], flip: 'rev' }, thick: .3 }),
    // the cellar's bucket piston and the catwalk that drops into place from it
    LF(-38.1, -5, -11, 3, 3, [0, 17, 0], { skin: 'foil', shortcut: true }),
    BR([-36.6, 12, -11.5], [-10.4, 12, -20], 2.8, { skin: 'liquorice', sag: .2, shortcut: true, when: { flag: 'piston', on: true } }),
    // the zips down from the crown
    ZP([3, 20, -30.6], [26, 12, -24], { shortcut: false }),
    ZP([-2.6, 20, -30.6], [19, 6, 9]),
    ZP([0, 20, -30], [-3.6, 4, 33.6]),
    // secret behind the foil door: somebody holds the plate
    RM(36.8, 6, 14, 7, 8, { h: 4, roof: 'flat', floor: false, skin: 'cream', doors: [{ side: 'w', at: 0, w: 3, id: 'foil', when: { flag: 'foil' } }] }),
    // goods waiting on the lids, clear of the calm middles
    HB(-31, 0, 19.4, 1.8, 1.8, 2.2), HB(-30.2, 0, 9.2, 1.6, 1.6, 1.6), HB(-16.8, 0, 10.6, 1.4, 1.4, 1.4),
    HB(22.5, 6, 6.6, 1.8, 1.8, 1.8), HB(31.4, 6, 7.4, 1.8, 1.8, 1.8),
    HB(-8.6, 12, -12.4, 1.6, 1.6, 1.8), HB(-9, 12, -24.6, 1.6, 1.6, 2.4), HB(8.6, 12, -12.4, 1.2, 1.2, 1.4),
    // the great copper vats, standing on the quarry floor
    HB(34, 0, 35, 6, 6, 3), HB(-8, 0, 15.5, 6, 6, 3.4), HB(32, 0, -38, 6, 6, 3), HB(-32, 0, -38, 5, 5, 3),
    HB(-4.8, 4, 41, 1.8, 1.6), HB(5.2, 4, 41, 1.1, 1), HB(-3.65, 0, 8, .3, .3, 3), HB(-1.55, 0, 8, .3, .3, 3)
  ];

  function art(a) {
    const choc = ['#5a2e1a', '#6a3a22', '#4a2414'], steel = '#c8ccd8', dark = '#7a7e90', copper = '#c8804a', gold = '#f4c040';
    const gy = (x, z) => groundAt(MAPS_CHOCO, x, z);
    // cream and chocolate spilling over every high lip
    rim(MAPS_CHOCO, 2.5, (x, y, z, dx, dz, fall, n) => {
      if (n % 3) return;
      const h = Math.min(fall - .3, .5 + (n * 7 % 11) * .22), col = y > 8 ? (n % 2 ? '#fff6ea' : '#ffd8e4') : choc[n % 3];
      a.box(x + dx * .08, y - h / 2 - .05, z + dz * .08, dx ? .16 : .7, h, dz ? .16 : .7, col, 'plain');
    });
    // wafer courses on the tall cliffs
    walls(MAPS_CHOCO, 3, (x, y, z, dx, dz, h, n) => { if (n % 2) return; for (let q = 1; q < Math.min(h, 12); q += 1.6) a.box(x - dx * .06, y + q, z - dz * .06, dx ? .14 : 1, .14, dz ? .14 : 1, q % 3.2 < 1.6 ? '#f4c878' : '#c8884a', 'wood'); });
    // copper vats brimming on the quarry floor
    for (const [x, z, r] of [[34, 35, 3], [-8, 15.5, 3.1], [32, -38, 3], [-32, -38, 2.5]]) {
      octa(a.box, x, z, 0, 2.6, r, copper, 'metal'); hoop(a.box, x, 2.6, z, r + .1, 18, .34, .3, steel, 'metal'); hoop(a.box, x, .5, z, r + .1, 18, .34, .3, steel, 'metal');
      octa(a.box, x, z, 2.5, 2.72, r - .3, choc[0]); a.drip(x + r, 2.4, z, ['#6a3a22']); a.smoke(x, 3, z, ['#c8a078', '#8a5a3a'], 1.4);
    }
    // THE GUMBALL MACHINE behind the tower, and its jammed tap pouring into the quarry
    const GX = 0, GZ = -51, GY = 33;
    octa(a.far, GX, GZ, -10, 24.5, 3, '#c83a4a', 'metal'); octa(a.far, GX, GZ, 24.5, 26.6, 4.6, '#e8506a', 'metal');
    hoop(a.far, GX, 26.8, GZ, 4.8, 20, .5, .5, gold, 'metal');
    const balls = ['#ff5a8a', '#5ad8ff', '#ffd23d', '#8aff8a', '#b88aff', '#ff8a3a'];
    for (let i = 0; i < 56; i++) {
      const u = a.R(), v = a.R(), th = u * TAU, ph = Math.acos(1 - 2 * v), r = 5.4 * Math.cbrt(.35 + .65 * a.R());
      orb(a.far, GX + Math.sin(ph) * Math.sin(th) * r, GY + Math.cos(ph) * r * .92, GZ + Math.sin(ph) * Math.cos(th) * r * .7, .72, balls[i % 6]);
    }
    for (let k = 0; k < 6; k++) { const t = k / 6 * TAU + .26; for (let j = 1; j < 9; j++) { const ph = j / 9 * PI; a.glow(GX + Math.sin(ph) * Math.sin(t) * 6.4, GY + Math.cos(ph) * 6.2, GZ + Math.sin(ph) * Math.cos(t) * 5.2, .14, 1.4, .14, '#dff4ff'); } }
    octa(a.far, GX, GZ, 38.6, 40, 3, gold, 'metal');
    for (let i = 0; i < 7; i++) { const t = i / 7 * TAU; a.far(GX + Math.sin(t) * 2.6, 41, GZ + Math.cos(t) * 2.6, .8, 2.4, .8, gold, 'metal', 0, t, 0); orb(a.far, GX + Math.sin(t) * 2.6, 42.6, GZ + Math.cos(t) * 2.6, .46, balls[i % 6]); }
    // stripes and lit windows round the tower itself
    for (let y = 13.2, i = 0; y < 19; y += 1.5, i++) for (let k = 0; k < 22; k++) { const t = k / 22 * TAU; if (Math.abs(Math.sin(t / 2 + 0)) < .2) continue; a.box(Math.sin(t) * 4.5, y, -33 + Math.cos(t) * 4.5, 1.2, .6, .2, i % 2 ? '#d8486a' : '#f8f0e8', 'cloth', 0, t, 0); }
    for (const t of [2.2, -2.2, 1.6, -1.6]) a.glow(Math.sin(t) * 4.62, 16, -33 + Math.cos(t) * 4.62, .9, 1.2, .14, '#ffd86a', 0, t, 0);
    { const px = 15.5, pz = -37, top = 18.4;
      for (let x = 3; x < px - .5; x += 1) a.box(x + .5, top, pz + (x < 7 ? 2 : 0), 1.02, 1.6, 1.6, (x | 0) % 3 ? steel : '#e8ecf4', 'metal');
      a.box(px, top - .4, pz, 2.2, 2.6, 2.2, steel, 'metal'); a.box(px, top - 2, pz, 1.6, .8, 1.6, gold, 'metal');
      a.box(px, top + 1.9, pz, .4, 1.8, .4, dark, 'metal'); hoop(a.box, px, top + 3, pz, 1.4, 14, .3, .3, '#e83a4a', 'cloth'); a.box(px, top + 3, pz, 2.8, .24, .28, '#e83a4a', 'metal'); a.box(px, top + 3, pz, .28, .24, 2.8, '#e83a4a', 'metal');
      const stream = a.group(px, 0, pz, b => { for (let i = 0; i < 17; i++) b.box(Math.sin(i * 1.9) * .12, 15.6 - i * .95, Math.cos(i * 1.3) * .1, 1.2 + (i % 3) * .12, 1.0, 1.2 + (i % 2) * .14, choc[i % 3], 'plain', 0, i * .5, 0); });
      a.anim((dt, t) => { stream.position.x = px + Math.sin(t * 9) * .05; stream.scale.set(1 + Math.sin(t * 7) * .08, 1, 1 - Math.sin(t * 7) * .06); });
      for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; orb(a.box, px + Math.sin(t) * 1.8, .1, pz + Math.cos(t) * 1.8, .45 + (i % 3) * .2, i % 2 ? '#8a5a3a' : '#c8a078'); }
      a.smoke(px, 1, pz, ['#c8a078', '#8a5a3a'], 2.4); }
    // turning cogs set into the cliff faces
    const cog = (x, y, z, r, col, sp, yaw = 0) => {
      const still = at(a, x, y, z, yaw), draw = b => { const n = Math.round(r * 5); for (let i = 0; i < n; i++) { const t = i / n * TAU; b.box(Math.sin(t) * r, Math.cos(t) * r, 0, .55, .7, .5, col, 'metal', 0, 0, -t); b.box(Math.sin(t) * r * .82, Math.cos(t) * r * .82, 0, TAU * r * .82 / n + .1, .5, .34, col, 'metal', 0, 0, -t); } for (let i = 0; i < 4; i++) b.box(0, 0, .02 * i, r * 1.7, .34, .24, col, 'metal', 0, 0, i * PI / 4); b.box(0, 0, 0, r * .5, r * .5, .6, gold, 'metal', 0, 0, PI / 4); };
      if (!sp) return draw(still);
      const g = a.group(x, y, z, draw); g.rotation.y = yaw; a.anim((dt, t) => g.rotation.z = t * sp);
    };
    cog(-6.5, 7, -9.7, 2.6, copper, .5); cog(-3.4, 9.6, -9.8, 1.6, steel, -.8); cog(6.4, 6, -9.7, 3, '#b0603a', 0);
    cog(33.6, 3, 5, 2.4, copper, 0); cog(-10.9 - .6, 8, -16, 2.2, steel, 0, -PI / 2); cog(11.6, 8, -18, 2, copper, 0, PI / 2); cog(21.6, 6, -18, 3, '#b0603a', 0, -PI / 2);
    // cocoa sacks in the corners
    const sack = (x, z, s, t) => { const y = gy(x, z); a.box(x, y + .45 * s, z, .9 * s, .9 * s, .7 * s, '#c8a070', 'cloth', 0, t, 0); a.box(x, y + 1 * s, z, .46 * s, .28 * s, .4 * s, '#b08858', 'cloth', 0, t, 0); a.box(x, y + .5 * s, z, .36 * s, .36 * s, .74 * s, '#6a3a22', 'plain', 0, t, .785); };
    for (const [x, z, s, t] of [[-34.3, 8, 1.3, .3], [-32.8, 6.4, 1, 1.2], [-34.9, 9.9, .9, .1], [-14.6, 25.4, 1.2, .8], [-5.2, 41.2, 1, .2], [-4.2, 41.4, .8, 1], [-5.4, 40.7, .7, 2], [5.2, 41, 1.1, -.4], [-33.6, -7, 1, .5], [-33.4, -12, 1.2, 2]]) sack(x, z, s, t);
    // cellar lamps and pipes
    for (const [x, z] of [[-40.4, -6], [-32.6, -12.4], [-37.6, 1]]) { const y = -5; a.box(x, y + 1.4, z, .2, 2.8, .2, dark, 'metal'); a.glow(x, y + 2.9, z, .45, .45, .45, '#ffc14a'); }
    for (let z = -12.4; z < -5; z += 1) a.box(-41.2, -2.2, z, .7, .7, 1.02, z % 2 ? '#8a8ea0' : copper, 'metal');
    // wafer crosshatch on the wafer yard
    for (let i = -5; i <= 5; i += 2) { a.box(-24 + i, .016, 16, .09, .012, 11.8, '#b8823a', 'plain'); a.box(-24, .02, 16 + i, 11.8, .012, .09, '#b8823a', 'plain'); }
    inlay(a, 0, 12, -18, 6.6, gold, 40, .26); inlay(a, 24, 6, 14, 5.6, '#ff8ab0', 36, .3); inlay(a, 0, 0, 9, 3.6, gold, 30, .2);
    // the wafer yard: a giant whisk turning overhead, pressed bars laid out, stacks of wafers
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!i && !j) continue; const x = -24 + i * 3.6, z = 16 + j * 3.6; a.box(x, .03, z, 2.6, .02, 1.7, '#6a3a22'); for (let u = -1; u <= 1; u++) for (let v = 0; v < 2; v++) a.box(x + u * .8, .046, z - .4 + v * .8, .66, .016, .66, '#8a5232'); }
    for (const [x, z, n] of [[-31, 19.4, 9], [-30.2, 9.2, 6], [-16.8, 10.6, 5]]) for (let i = 0; i < n; i++) { a.box(x, .12 + i * .25, z, 1.7, .2, 1.4, i % 2 ? '#e0a858' : '#f4c878', 'wood', 0, i * .09, 0); a.box(x, .24 + i * .25, z, 1.6, .05, 1.3, '#fff0c8', 'plain', 0, i * .09, 0); }
    { a.box(-36.4, 11, 3, 1.2, 8, 1.2, dark, 'metal'); a.box(-30.2, 14.6, 9.5, .8, .8, 18, steel, 'metal', 0, -.78, 0); a.box(-24, 13.4, 16, 2.4, 2.4, 2.4, '#e83a4a', 'metal');
      const whisk = a.group(-24, 12.4, 16, b => { b.box(0, -.3, 0, .5, 1.6, .5, steel, 'metal'); for (let k = 0; k < 4; k++) { const t = k * PI / 4; for (let q = 0; q <= 8; q++) { const u = q / 8 * PI, r = Math.cos(u) * 2.4, y = -.8 - Math.sin(u) * 2.4; b.box(Math.cos(t) * r, y, Math.sin(t) * r, .2, .85, .2, '#e8ecf4', 'metal', 0, -t, 0); } } });
      a.anim((dt, t) => whisk.rotation.y = t * 1.7); }
    // the wrapping terrace: a stamp on a gantry, crinkled foil, wrapped bonbons
    for (let i = 0; i < 20; i++) { const t = i * 2.4, r = 2.2 + (i % 5) * 1.1; a.box(24 + Math.sin(t) * r, 6.03 + (i % 4) * .002, 14 + Math.cos(t) * r, .9, .012, .9, i % 2 ? '#fff0a0' : '#e8a020', 'metal', 0, t, 0); }
    for (const [x, z, c] of [[22.5, 6.6, '#8a5ac8'], [31.4, 7.4, '#e83a5a']]) { a.box(x, 6.9, z, 1.7, 1.7, 1.7, c, 'metal', 0, PI / 4, 0); a.box(x, 6.9, z, 1.5, 1.9, 1.5, c, 'metal'); for (const e of [-1, 1]) { a.box(x + e * 1.2, 6.9, z, .5, .5, .5, c, 'metal', .785, 0, .785); a.box(x + e * 1.6, 6.9, z, .24, 1.2, 1.2, '#fff0a0', 'metal', .785, 0, 0); } }
    { for (const x of [13.4, 34.6]) { a.box(x, x < 20 ? 7.5 : 11.5, 6, .7, x < 20 ? 15 : 11, .7, dark, 'metal'); a.glow(x, 17.6, 6, .8, .8, .8, '#ff5a7a'); }
      a.box(24, 16.8, 6, 21.6, 1, 1, '#e83a4a', 'metal'); for (let x = 15; x < 34; x += 3) a.box(x, 16.8, 6.55, 1.2, .6, .12, '#f8f0e8', 'metal');
      const stamp = a.group(24, 14.6, 6, (b, l) => { b.box(0, 0, 0, .8, 3.4, .8, steel, 'metal'); b.box(0, -2, 0, 4.2, .9, 2.4, gold, 'metal'); b.box(0, -2.55, 0, 3.6, .24, 1.9, '#c8882a', 'metal'); l.box(0, -2, 1.24, 1.4, .34, .06, '#fff2a8'); });
      a.anim((dt, t) => stamp.position.y = 14.6 - Math.pow(Math.max(0, Math.sin(t * 2)), 6) * 1.6); }
    // the cream cliff: a great piping bag overhead, peaks of cream with cherries
    for (const [x, z, h] of [[-8.6, -12.4, 4], [-9, -24.6, 5], [8.6, -12.4, 3]]) { for (let i = 0; i < h; i++) { const r = .85 - i * .15; a.box(x, 12.2 + i * .42, z, r * 2, .44, r * 1.4, '#fff8f0', 'snow', 0, i * .5, 0); a.box(x, 12.2 + i * .42, z, r * 1.4, .43, r * 2, '#fff8f0', 'snow', 0, i * .5, 0); } orb(a.box, x, 12.3 + h * .42, z, .34, '#e8204a'); }
    for (let q = 0; q < 46; q++) { const t = q * .42, r = 1 + q * .11; a.box(Math.cos(t) * r, 12.018 + (q % 3) * .002, -18 + Math.sin(t) * r, .7, .012, .34, '#fff8f0', 'snow', 0, -t - PI / 2, 0); }
    { const y = 27; for (let i = 0; i < 6; i++) { const w = 4.4 - i * .66; a.box(0, y - i * .95, -18, w, 1, w * .8, i % 2 ? '#ff8ab0' : '#f8f0e8', 'cloth', 0, i * .2, 0); } a.box(0, 21.2, -18, 1, .9, 1, steel, 'metal'); a.drip(0, 20.6, -18, ['#fff8f0']); strand(a.box, [0, 28, -18], [-22, 36, -36], .6, 9, steel, .24); strand(a.box, [0, 28, -18], [22, 36, -36], .6, 9, steel, .24); }
    // the gumball cannon on the cream cliff's corner
    { const f = at(a, 8, 12, -25.6, PI / 4);
      f.box(0, .35, 0, 1.5, .5, 1.1, '#6a3a22', 'wood'); for (const s of [-1, 1]) f.box(s * .85, .45, 0, .24, .9, .9, gold, 'metal', .785, 0, 0);
      f.box(0, 1.05, .2, .9, .9, 2, '#e83a4a', 'metal', -.35, 0, 0); f.box(0, 1.42, 1.2, 1.1, 1.1, .34, gold, 'metal', -.35, 0, 0);
      for (let i = 0; i < 3; i++) orb(f.box, -.9 + i * .34, .28, -.9 + (i % 2) * .2, .24, ['#5ad8ff', '#ffd23d', '#8aff8a'][i]); }
    // the mystery mould press by the middle crossing
    { a.box(-2.6, .04, 7, 1.8, .06, 1.8, gold, 'metal'); for (const s of [-1, 1]) a.box(-2.6 + s * 1.05, 1.9, 8, .26, 3.8, .26, dark, 'metal'); a.box(-2.6, 3.9, 8, 2.4, .4, .7, dark, 'metal');
      const die = a.group(-2.6, 3.2, 7.6, (b, l) => { b.box(0, .3, 0, .3, .8, .3, steel, 'metal'); b.box(0, -.1, 0, 1.4, .34, 1.4, gold, 'metal'); l.box(0, -.3, 0, .5, .04, .5, '#fff2a8', 'plain', 0, .785, 0); });
      a.anim((dt, t) => die.position.y = 3.2 + Math.max(0, Math.sin(t * 1.4)) * .25); }
    // candy canes and giant lollipops
    const cane = (x, z, h) => { const y = gy(x, z); for (let i = 0; i < h * 2; i++) a.box(x, y + .25 + i * .5, z, .26, .5, .26, i % 2 ? '#f8f0e8' : '#e83a5a', 'plain'); a.box(x + .3, y + h + .05, z, .8, .26, .26, '#e83a5a'); a.glow(x + .62, y + h - .36, z, .34, .4, .34, '#ffe08a'); };
    for (const [x, z] of [[-6.4, 32.4], [6.4, 37.6], [-32, 24.4], [-15.4, 8.4], [32, 22.4], [15.4, 23.4], [-10, -11], [9.8, -26], [34.6, -16.4], [-22, -12], [22, 40], [-22, 27]]) cane(x, z, 2.6);
    const lolly = (x, y, z, c, h, f = a.far) => { f(x, y + h / 2, z, .5, h, .5, '#fff6f0'); for (let q = 0; q < 22; q++) { const t = q * .72, r = .3 + q * .13; f(x + Math.cos(t) * r, y + h + 2 + Math.sin(t) * r, z, 1.1, 1.1, .8 - q * .008, q % 2 ? c : '#fff6f0', 'cloth', 0, 0, t); } };
    for (const [x, z, c, h] of [[-50, 26, '#ff5a8a', 10], [-52, -30, '#5ad8ff', 15], [50, 30, '#ffd23d', 11], [50, -38, '#8aff8a', 17], [-26, -51, '#b88aff', 20], [24, -52, '#ff5a8a', 22]]) lolly(x, -6, z, c, h);
    lolly(-42, 6, 22, '#5ad8ff', 3, a.box); lolly(41, 3, -28, '#b88aff', 3, a.box); lolly(26, 0, 38, '#ffd23d', 4, a.box);
    // mushrooms of marshmallow dotted about
    for (const [x, z, s] of [[11.4, 15.6, 1], [6.6, 14.4, .7], [-37, 34, 1.4], [28, 31, 1.6], [-20, -41, 1.3], [24, -40, 1.1], [41, 26, .9], [-41, -41, 1.5]]) { const y = gy(x, z); a.box(x, y + .5 * s, z, .5 * s, s, .5 * s, '#fff0e8', 'cloth'); a.box(x, y + 1.15 * s, z, 1.6 * s, .45 * s, 1.6 * s, '#ffc8d8', 'cloth', 0, .5, 0); a.box(x, y + 1.45 * s, z, 1.1 * s, .25 * s, 1.1 * s, '#fff6f0', 'cloth', 0, .2, 0); }
    // marshmallows, wafers and slow swirls riding the river
    for (let i = 0; i < 60; i++) {
      const x = a.rr(-42, 42), z = x > -16 ? a.rr(-3, 3) : x > -30 ? -6 + (x + 20) * 1.4 + a.rr(-1.5, 1.5) : -22 + a.rr(-2.5, 2.5), k = i % 3;
      if (groundAt(MAPS_CHOCO, x, z, Infinity, 0) > -5) continue;
      if (k === 0) { a.box(x, FLOOD + .2, z, a.rr(.7, 1.3), .5, a.rr(.7, 1.3), i % 2 ? '#fff6f0' : '#ffc8d8', 'cloth', 0, a.rr(0, 3), 0); }
      else if (k === 1) { const t = a.rr(0, 3); a.box(x, FLOOD + .12, z, 1.8, .2, 1.1, '#e0a858', 'wood', 0, t, a.rr(-.12, .12)); }
      else for (let q = 0; q < 9; q++) { const t = q * .55 + i, r = .3 + q * .14; a.box(x + Math.cos(t) * r, FLOOD + .06 + q * .001, z + Math.sin(t) * r, .6, .06, .22, '#c8966a', 'plain', 0, -t - PI / 2, 0); }
    }
    // chocolate-block cliffs, chimneys and falls beyond the quarry
    const slab = (x, z, w, h, d, yaw = 0) => { const f = at(a, x, -14, z, yaw); for (let y = 0; y < h; y += 4) for (let u = -w / 2; u < w / 2; u += 5) { const k = a.rr(-.6, .6); f.far(u + 2.5, y + 2, k, 4.8, 3.8, d, choc[((u + y) | 0) & 1 ? 0 : 1], 'plain'); f.far(u + 2.5, y + 2, k + d / 2 + .08, 3.4, 2.6, .16, choc[2], 'plain'); } for (let u = -w / 2; u < w / 2; u += 2.6) f.far(u + 1.3, h - a.rr(0, 1.6), d / 2 + .3, 2.2, a.rr(1.4, 4), .5, '#f8ecdc', 'plain'); };
    slab(-30, -62, 40, 36, 5); slab(34, -58, 34, 30, 5, -.3); slab(-60, -6, 56, 26, 5, PI / 2); slab(60, 0, 52, 30, 5, -PI / 2);
    for (const [x, z, h] of [[-26, -56, 48], [-34, -54, 40], [30, -52, 44], [52, -34, 38]]) { octa(a.far, x, z, -14, h, 2.2, '#c86a5a', 'brick'); octa(a.far, x, z, h, h + 1.2, 2.7, '#f8ecdc'); a.smoke(x, h + 2, z, ['#ffd8c8', '#ff8ab0'], 4); }
  }

  const map = finish({
    id: 'choco', name: 'The Chocolate Works', line: 'The machines never stopped.', cast: 'choco',
    theme: { sky: ['#6a2a62', '#ffc8b8'], fog: [46, 135], sun: '#ffe8c8', light: [.98, .86, .82], air: ['#ffd8a8', '#ff8ab0'], abyss: { type: 'water', colors: ['#3a1c10', '#5a2e1a', '#c8966a'] } },
    floorY: -14, land, feel: 'wacky',
    palette: { top: '#c89868', side: '#8a5232', under: '#54301e', trim: '#fff0dc', pattern: 'stone' },
    skins: {
      wafer: { top: '#eab868', side: '#c08040', under: '#8a5228', trim: '#fff0c8', pattern: 'wood' },
      foil: { top: '#f0c454', side: '#c8882a', under: '#8a5a1a', trim: '#fff6c8', pattern: 'metal' },
      cream: { top: '#f8e4d0', side: '#d87890', under: '#8a4258', trim: '#ffffff', pattern: 'stone' },
      steel: { top: '#b8bccc', side: '#7a7e94', under: '#4a4c60', trim: '#f4c040', pattern: 'metal' },
      belt: { top: '#54485c', side: '#3a3044', under: '#2a2230', trim: '#c8ccd8', pattern: 'metal' },
      liquorice: { top: '#4a2c3a', side: '#2a1620', under: '#1a0c14', trim: '#ff5a7a', pattern: 'wood' },
      plank: { top: '#c88a58', side: '#96603a', under: '#6a4026', trim: '#ffe0b0', pattern: 'wood' },
      cocoa: { top: '#c48a5a', side: '#7a4a2e', under: '#4a2818', trim: '#f4d0a0', pattern: 'sand' },
      wafercliff: { top: '#a86a3a', side: '#c8904e', under: '#7a5030', trim: '#f4d098', pattern: 'wood' },
      sugar: { top: '#f0a8b8', side: '#8a4a3a', under: '#4a2818', trim: '#ffe8f0', pattern: 'snow' },
      pipe: { top: '#8a8ea2', side: '#6a5a68', under: '#3a2c38', trim: '#c8804a', pattern: 'metal' }
    },
    start: [0, 4, 37], exit: [28.5, 12, -23],
    sites: {
      a: site(-24, 0, 16, 16, 16), b: site(24, 6, 14, 16, 16), c: site(0, 12, -18, 18, 16), top: site(0, 20, -33, 6, 6), lm: site(0, 20, -34.5, 2, 2),
      hide: site(-36, -5, -10, 6, 6), npc: site(-3.4, 4, 36, 2, 2), s0: site(6.4, 4, 32.4, 1, 1), s1: site(21.4, 6, 22.4, 1, 1)
    },
    graph: 'a+b > c > top',
    gates: [
      gate('g1', -15, 0, -2.4, 3.8, 0, ['a', 'b']),
      gate('g2', 14.9, 7.35, -1, 3.6, .11, ['a', 'b']),
      gate('g3', 0, 0, -3.6, 3.6, 0, ['a', 'b']),
      gate('g4', -7.6, 19.1, -35.6, 3.6, 1.07, ['c'])
    ],
    marks: { gate_in: [0, 4, 41.4, PI], gate_out: [32.4, 12, -23, -PI / 2], centre: [0, 0, 9] },
    pieces,
    flags: ['rev', 'foil', 'chute', 'piston'],
    switches: [
      { flag: 'rev', k: 'lever', at: [2.8, 0, 8.6], mode: 'toggle' },
      { flag: 'foil', k: 'plate', at: [30.8, 6, 20.6], mode: 'hold' },
      { flag: 'chute', k: 'valve', at: [24.4, 12, -17.8], mode: 'once' },
      { flag: 'piston', k: 'crank', at: [-9.6, 12, -19.4], mode: 'once' }
    ],
    volumes: [
      { k: 'water', id: 'flood', x: 12, z: -.5, w: 66, d: 10, bed: -6, levels: [FLOOD], kind: 'choco', deep: 'reset' },
      { k: 'water', id: 'flood_bend', x: -23, z: -8, w: 14, d: 17, bed: -6, levels: [FLOOD], kind: 'choco', deep: 'reset' },
      { k: 'water', id: 'flood_west', x: -37, z: -21.5, w: 15, d: 11, bed: -6, levels: [FLOOD], kind: 'choco', deep: 'reset' },
      { k: 'water', id: 'syrup', x: 20, z: -27, w: 4, d: 4, bed: -1, levels: [-.2, 11.8], level: { period: 18, hold: 4 }, kind: 'choco', deep: 'swim' }
    ],
    zones: [cam(0, 4, 37.5, 4.5, { pitch: .5, dist: 9.4 }), cam(-36.5, -5, -9, 4, { pitch: .8, dist: 7 })],
    checkpoints: [[0, 4, 37], [-24, 0, 16], [24, 6, 14], [0, 12, -18], [0, 0, 9], [0, 20, -33], [28, 12, -22], [-36, -5, -10]],
    secrets: [[0, 12, -32.6], [-28, 0, 37], [38, 6, 14]],
    chests: [[-42, 6, 23.5], [30.6, 6, 12], [-33.6, -5, -6.4], [31, 12, -27]],
    find: { id: 'choco_mould', name: 'The Mystery Mould', at: [-2.6, 0, 7], r: 2, v: 'HOLD', p: { pads: [[-2.6, 0, 7]], latch: true } },
    props: ['cocoa sacks', 'cog stacks', 'gumball cannon', 'gold foil drapes', 'striped valve wheel trio', 'mould press'],
    mechanic: { id: 'conveyor', family: 'belt' },
    art
  });
  return MAPS_CHOCO = map;
})();

/* =====================================================================================================
   14. sky_castle: one solid crag of white stone adrift in the clouds. Baileys cut down into it, a roofed
   great hall and passages bored through it, a dungeon under the bailey, and the keep at the top.
   ===================================================================================================== */
let MAP_CASTLE;
const sky_castle = (() => {
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -11, y: null, seed: 14, skin: 'crag', rock: 'ashlar',
    ops: [
      raise(POLY([[-40, -24], [-40, 26], [38, 26], [43, 14], [43, -30], [18, -44], [-14, -44], [-30, -34]], .15), 13),   // the crag
      raise(R4(-40, -30, -18, 22), 17), raise(R4(-18, -30, 20, -6), 20.5),                        // its two great shoulders
      paint(R4(-44, -44, 44, 30), { walk: false }),                                              // wall tops are crags: nobody stands up there
      level(R4(-10, 34, 10, 44), 0), paint(R4(-10, 34, 10, 44), { skin: 'timber' }),             // S: the causeway head
      level(R4(-13, 3, 14, 25), 0), level(R4(-2.5, 23, 2.5, 26), 0), paint(R4(-13, 3, 14, 25), { skin: 'meadow' }),   // A: the outer bailey
      level(R4(-37, -12, -19, 8), 8), paint(R4(-37, -12, -19, 8), { skin: 'court' }),             // B: the west yard
      level(R4(22, -22, 37, 2), 8), paint(R4(22, -22, 37, 2), { skin: 'court' }),                 // E: the east yard
      level(R4(40, -12, 44, -4), 8), level(R4(-31, -22, -25, -17), 8),                            // two walled-off treasure nooks
      level(R4(-13.6, -41.4, 13, -29.4), 12), level(R4(-9, -40.4, 10.8, -33.6), 26),                        // the keep yard and the keep
      paint(R4(-9, -40.4, 10.8, -33.6), { skin: 'gilt' }),
      level(R4(21, -36, 27, -21), 8),                                                            // the lever hoist's shaft
      level(R4(-36.5, -17, -32, -12), 14),                                                       // a ledge for the ivy
      // the road up, cut into the rock
      trail([[-10, 0, 18], [-16, 2, 22.5], [-23, 3.5, 17], [-30, 6, 18.5], [-30, 7, 12], [-28, 8, 6]], 4.6, { skin: 'court' }),
      trail([[11, 0, 13], [19, 2.5, 11], [27, 5.5, 9], [30, 8, 3], [30, 8, 0]], 5, { skin: 'court' }),
      trail([[6, 0, 39], [14, -2, 38], [24, -5, 34], [29, -6, 28], [30, -6, 25]], 5, { skin: 'court' }),
      // the great hall and the passages
      chamber(R4(-7, -27, 15, -9), 12, 7, { skin: 'hall', rough: 0 }),
      tunnel([[-9, 0, 5], [-9, 0, 2], [-9.6, 3, -4], [-7, 5, -6.6], [-3, 7, -7], [0, 7, -7], [9, 12, -7.4], [9, 12, -11]], 4.8, 5, { skin: 'cellar', rough: 0 }),
      tunnel([[-21, 8, -8], [-16, 9.5, -12], [-10, 12, -14], [-5, 12, -15]], 4.8, 5, { skin: 'cellar', rough: 0 }),
      tunnel([[23, 8, -8], [18, 10, -11], [14, 12, -14], [12, 12, -15]], 4.6, 5, { skin: 'cellar', rough: 0 }),
      tunnel([[14, 12, -19.5], [23, 12, -19.5]], 4.4, 4.5, { skin: 'cellar', rough: 0 }),
      tunnel([[4, 12, -26], [4, 12, -31]], 4.4, 4.2, { skin: 'hall', rough: 0 }),
      tunnel([[-1.5, 7, -7], [-1.5, 7, 0], [4, 7, 1.4]], 3, 3.8, { skin: 'cellar' }),                // a pocket off the west passage
      // the dungeon
      chamber(R4(25.5, 11.5, 34.5, 20.5), -6, 5, { skin: 'cellar', rough: 0 }),
      chamber(R4(34.5, 12.5, 43, 19.5), -6, 4.6, { skin: 'cellar', rough: 0 }),
      chamber(R4(30, 8, 34, 12), -6, 30, { skin: 'cellar', rough: 0 }),                           // the hoist shaft
      tunnel([[32, 8, 6.8], [32, 8, 0]], 4.4, 4.5, { skin: 'cellar', rough: 0 }),
      tunnel([[30, -6, 26], [30, -6, 19]], 4.4, 4.5, { skin: 'cellar', rough: 0 }),
      tunnel([[8, 0, 9.5], [16, -4, 10.5], [22, -6, 15], [26, -6, 16]], 4, 3.6, { skin: 'cellar', rough: 0 }),
      // round the keep to the top
      trail([[4, 12, -31.2], [-11.4, 15.5, -31.8], [-11.4, 18.5, -39.8], [-7, 20, -42.4], [8, 23, -42.5], [13, 25, -38], [12.4, 26, -34], [8, 26, -35]], 4.6, { skin: 'gilt' }),
      // the gaps the counterweight bridges span
      { op: 'void', shape: R4(-31, -17, -25, -12) }, { op: 'void', shape: R4(37, -10, 40, -6) }
    ]
  };
  const pieces = [
    // the drawbridge (s0, s1): the narrow way over the sky
    BR([0, 0, 34.6], [0, 0, 25.4], 3.4, { skin: 'timber', sag: .1 }),
    // the sally port: a gilt gallery hung over the east yard, and the ladder up to it
    D(28, 12, -16, 10, 10, { skin: 'gilt', thick: .5, hold: 'none' }),
    LD(28, -10.8, 8, 12, 0, { skin: 'timber' }),
    // the bucket hoist out of the dungeon
    LF(32, -6, 10.4, 3, 3.2, [0, 14, 0], { skin: 'timber' }),
    // ivy up to the old parapet
    climb([-36, -12], [-33, -12], 8, 14, 0, 'vine'),
    // the castle's own cannon throws you home, and one lands you out west
    pad(-6, 26, -35, [0, 0, 37.8], 'cannon', { r: 1.1, h: 10, shortcut: true }),
    pad(-6.6, 26, -38.4, [-23, 8, -4], 'cannon', { r: 1.1, h: 9, shortcut: true }),
    // and the sally port has a cannon of its own that drops you in the bailey
    pad(24.6, 12, -12.6, [8, 0, 13], 'cannon', { r: 1.1, h: 8, shortcut: true }),
    // the lever up there winds up a second hoist: a quick way back up
    LF(24.6, 8, -32.5, 3, 3, [0, 18, 0], { skin: 'timber', shortcut: true, when: { flag: 'stair' } }),
    D(15.8, 26, -32.5, 14.6, 3, { skin: 'gilt', shortcut: true, when: { flag: 'stair', on: true } }),
    // THE COUNTERWEIGHTS: the plate in the west yard lowers one bridge and lifts the other
    D(-28, 8, -14.5, 3.2, 5.4, { skin: 'timber', when: { flag: 'weight', on: true } }),
    D(38.5, 8, -8, 3.6, 3.2, { skin: 'timber', when: { flag: 'weight', not: true, on: true } }),
    // behind the barred door
    RM(39.4, -6, 16, 7, 7, { h: 4, roof: 'flat', floor: false, skin: 'cellar', doors: [{ side: 'w', at: 0, w: 3, id: 'oubliette', when: { flag: 'oubliette' } }] }),
    // the bailey's curtain carried on from the west road's gate, so nobody rolls past the end of its doors
    { k: 'wall', a: [-11.75, -1, 22.4], b: [-11.2, -1, 25.4], h: 5.8, t: .7, skin: 'ashlar' },
    // things that stand in the way
    HB(27.9, -6, 12.6, 3.4, 1.4, 1), HB(33, -6, 19.5, 2.2, 1.4, 1.4), HB(-4.5, 0, 42, .7, .7, 3), HB(4.5, 0, 42, .7, .7, 3),
    HB(31.4, 12, -19.8, 1.8, 1.4, 2), HB(-35, 8, 4.8, .7, .7, 3), HB(35.6, 8, -2, .7, .7, 3),
    HB(-11.4, 0, 8.6, 2.4, 3, 1.6), HB(12.6, 0, 22.6, 1.2, 1.2, 2.4), HB(-33, 8, -8.8, 2.4, 1.4, 1.6), HB(33.6, 8, -18.6, 2, 1.6, 2),
    HB(-5.2, 12, -23.4, 1.4, 2.8, 1), HB(13.4, 12, -23.4, 1.4, 2.8, 1), HB(-5.2, 12, -12.8, 1.4, 2.8, 1), HB(.2, 12, -25.6, 2, 1, 1.4)
  ];

  function art(a) {
    const stone = ['#e8e4f4', '#d8d4ec', '#c4bee0'], white = '#f6f2ff', roof = ['#e7788e', '#d2637f'], gold = '#ffcc55', wood = '#a8784e', iron = '#5a5680', cyan = '#3fb6c9';
    const drum = (x, z, y0, y1, r, f = a.far) => {
      octa(f, x, z, y0, y1, r, stone[1], 'brick');
      for (let y = y0 + 3; y < y1 - 1; y += 5) { hoop(f, x, y, z, r + .08, 14, .4, .26, stone[2], 'brick'); for (let k = 0; k < 4; k++) { const t = k / 4 * TAU + y; a.glow(x + Math.sin(t) * (r + .02), y + 2, z + Math.cos(t) * (r + .02), .28, 1, .12, '#ffd27a', 0, t, 0); } }
    };
    const cone = (x, z, y, r, col = 0) => {
      for (let i = 0; i < 6; i++) octa(a.box, x, z, y + i * r * .34, y + (i + 1) * r * .34, r * (1.2 - i * .19), roof[(i + col) % 2], 'roof');
      const top = y + r * 2.04; a.box(x, top + 1.2, z, .16, 2.4, .16, gold, 'metal');
      const flag = a.group(x, top + 2, z, b => { for (let i = 0; i < 4; i++) b.box(.4 + i * .5, 0, 0, .52, .9 - i * .12, .08, i % 2 ? '#2a9ab0' : cyan, 'cloth'); });
      a.anim((dt, t) => { flag.rotation.y = Math.sin(t * 2.4 + x) * .35; flag.scale.x = 1 + Math.sin(t * 7 + z) * .08; });
    };
    // merlons along the top of every wall round a yard, torches at their feet
    walls(MAP_CASTLE, 2.4, (x, y, z, dx, dz, h, n) => {
      const top = y + h;
      if (n % 3 === 0 && h < 18) a.box(x + dx * .32, top + .34, z + dz * .32, dx ? .6 : .72, .68, dz ? .6 : .72, white, 'brick');
      if (n % 17 === 5 && h > 3.2) { a.box(x - dx * .12, y + 2.2, z - dz * .12, .16, .6, .16, wood, 'wood'); a.glow(x - dx * .16, y + 2.65, z - dz * .16, .24, .34, .24, '#ffc14a'); }
      if (n % 29 === 11 && h > 5) { const c = n % 2 ? '#d8344a' : cyan; a.box(x - dx * .1, y + 3.6, z - dz * .1, dx ? .1 : 1, 2.2, dz ? .1 : 1, c, 'cloth'); a.box(x - dx * .14, y + 3.8, z - dz * .14, dx ? .08 : .4, .4, dz ? .08 : .4, gold, 'cloth'); }
    });
    // towers with flags at the corners of the crag
    for (const [x, z, y, r, c] of [[-41, -25, 26, 3, 0], [-41, 27, 23, 2.8, 1], [40, 27, 20, 2.8, 0], [43.5, -31, 24, 3, 1], [-15, -45, 28, 2.6, 1], [19, -45, 31, 2.6, 0]]) { drum(x, z, -11, y, r); cone(x, z, y, r + .1, c); }
    drum(4, -48.5, -11, 38, 2.6); cone(4, -48.5, 38, 2.9);
    // slate-red roofs on the hall and the west range, chimneys, and grass tufts along the crag tops
    const gable = (x0, z0, x1, z1, y, rise) => { const n = 6, w = x1 - x0, d = z1 - z0; for (let i = 0; i < n; i++) { const k = i / n; a.box((x0 + x1) / 2, y + (i + .5) * rise / n, (z0 + z1) / 2, w * (1 - k * .12), rise / n + .02, d * (1 - k), roof[i % 2], 'roof'); } a.box((x0 + x1) / 2, y + rise + .2, (z0 + z1) / 2, w * .9, .4, .7, gold, 'metal'); };
    gable(-4, -25, 12, -11, 20.5, 6); gable(-37, -29, -23, -20, 17, 4); gable(-40, 9, -33.6, 20, 17, 3); gable(33, 12, 40, 22, 13, 3.4); gable(-12, -28, -4, -12, 20.5, 2.6);
    for (const [x, z, y] of [[-2, -13, 22.5], [10, -23, 22.5], [-33, -25, 19], [36, 17, 15]]) { a.box(x, y + 1.6, z, 1.2, 3.4, 1.2, stone[2], 'brick'); a.smoke(x, y + 3.6, z, ['#f4f0ff', '#c8c0e8'], 2.4); }
    for (let i = 0; i < 150; i++) {
      const x = a.rr(-40, 40), z = a.rr(-30, 26), l = landOf(MAP_CASTLE).col(x, z), q = l?.[l.length - 1];
      if (!q || q.walk || q.y < 12.5) continue;
      if (i % 3) { a.box(x, q.y + .1, z, a.rr(.5, 1.6), .2, a.rr(.5, 1.6), i % 2 ? '#8ab890' : '#a8cc98', 'leaf', 0, a.rr(0, 3), 0); }
      else { a.box(x, q.y + .35, z, .7, .7, .7, '#6aa878', 'leaf', 0, a.rr(0, 3), 0); a.box(x, q.y + .85, z, .4, .4, .4, '#8ac890', 'leaf', 0, a.rr(0, 3), 0); }
    }
    // the white keep's face, its banner and a golden rim
    a.box(4, 19, -31.86, 5, 9, .16, '#d8344a', 'cloth'); a.box(4, 19.6, -31.74, 1.8, 1.8, .1, gold, 'metal', 0, 0, PI / 4);
    for (const x of [0, 8]) { a.box(x, 19, -31.8, .5, 13, .3, stone[0], 'brick'); a.glow(x, 22, -31.66, .3, 1, .08, '#ffd27a'); }
    // gatehouse over the drawbridge, the crag's underside trailing into the cloud
    for (const s of [-1, 1]) { drum(s * 5, 26.2, -11, 16, 1.8); cone(s * 5, 26.2, 16, 1.9, s > 0 ? 1 : 0); strand(a.box, [s * 3.6, 5.2, 25.4], [s * 2, .5, 33.6], .2, 7, iron, .16); }
    a.box(0, 9, 25.6, 6.4, 7.6, 1, stone[0], 'brick'); a.box(0, 5.1, 26.2, 5, .5, .3, stone[2], 'brick');
    for (let i = -4; i <= 4; i++) { a.box(i * .5, 4.9, 26.25, .14, .9, .14, iron, 'metal'); a.box(i * .5, 4.4, 26.25, .22, .22, .22, iron, 'metal', 0, 0, PI / 4); }
    for (const [x, z, r] of [[-26, -8, 13], [-24, 14, 12], [-4, -20, 16], [8, 6, 14], [26, -12, 13], [24, 16, 10], [0, 40, 5]]) for (let i = 0; i < 4; i++) octa(a.far, x, z, -16 - i * 5, -11 - i * 5, r * (1 - i * .24), i % 2 ? '#8a84b8' : '#9a94c8', 'stone');
    // the bailey at work: a hay cart, straw knights, a practice ring
    { const x = -11.4, z = 8.6; a.box(x, .9, z, 2, .5, 2.8, wood, 'wood'); a.box(x, 1.6, z, 1.7, .9, 2.4, '#e8c860', 'sand'); a.box(x + .1, 2.2, z - .2, 1.2, .5, 1.6, '#f4d878', 'sand', 0, .4, 0); for (const s of [-1, 1]) { a.box(x + s * 1.1, .6, z + .5, .2, 1.2, 1.2, '#6a4224', 'wood'); a.box(x + s * 1.1, .6, z + .5, .18, 1.2, 1.2, '#6a4224', 'wood', .785, 0, 0); } }
    for (const [x, z] of [[12.6, 22.6]]) { a.box(x, 1, z, .26, 2, .26, wood, 'wood'); a.box(x, 1.4, z, .8, 1, .6, '#e8c860', 'sand'); a.box(x, 1.55, z, 1.6, .22, .22, wood, 'wood'); a.box(x, 2.2, z, .56, .56, .56, '#d8c8a0', 'cloth'); a.box(x, 2.56, z, .7, .2, .7, iron, 'metal'); }
    hoop(a.box, 0, .012, 16, 5.6, 40, .016, .34, '#9a88d8'); hoop(a.box, 0, .014, 16, 4.6, 36, .016, .14, gold);
    for (let i = 0; i < 8; i++) a.box(Math.sin(i * PI / 4) * 2.4, .012 + (i % 2) * .002, 16 + Math.cos(i * PI / 4) * 2.4, .34, .014, 4.6 - (i % 2) * 2, '#9a88d8', 'plain', 0, i * PI / 4, 0);
    // painted marks in the two yards
    for (const [r, c] of [[4.6, '#d8344a'], [3.5, '#f6f2ff'], [2.4, '#d8344a'], [1.3, '#f6f2ff'], [.5, gold]]) octa(a.box, -28, -2, 7.9, 8.006 + (5 - r) * .002, r, c, 'cloth');
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (!((i + j) & 1)) a.box(30 + i * 1.3, 8.008, -8 + j * 1.3, 1.28, .012, 1.28, Math.abs(i) + Math.abs(j) > 3 ? '#8a84b8' : '#2a9ab0', 'stone');
    { const f = at(a, -33, 8, -8.8, .5); f.box(0, .6, 0, .7, 1.2, .7, wood, 'wood'); f.box(0, 1.35, 0, .5, .36, 2.8, wood, 'wood'); for (const s of [-1, 1]) f.box(s * .9, 1.4, -.9, 1.8, .24, .26, '#8a5a34', 'wood', 0, s * .4, 0); f.box(0, 1.62, -.4, .14, .14, 2.8, '#c4c8e0', 'metal'); }
    { const f = at(a, 33.6, 8, -18.6, -.5); for (const s of [-1, 1]) f.box(s * .4, .9, 0, .16, 1.9, .16, wood, 'wood', 0, 0, s * .3); f.box(0, 2, 0, .6, .6, 2, gold, 'metal', .3, 0, 0); f.box(0, 2.34, -1.1, .84, .84, .5, gold, 'metal', .3, 0, 0); f.glow(0, 2.42, -1.38, .6, .6, .06, '#8ad8ff', .3); }
    // the great hall: feast tables, the landlord's empty chair, banners and a chandelier
    for (const [x, z, d] of [[-5.2, -23.4, 2.8], [13.4, -23.4, 2.8], [-5.2, -12.8, 2.8]]) { a.box(x, 13, z, 1.4, .16, d, '#f4ecd8', 'cloth'); a.box(x, 12.5, z, 1.1, .9, d - .4, '#8a5a34', 'wood'); for (let i = 0; i < d - .4; i++) { a.box(x, 13.18, z - d / 2 + .6 + i, .5, .2, .5, i % 2 ? '#e8a050' : '#c85a5a', 'plain', 0, .6, 0); candle(a, x + .4, 13.08, z - d / 2 + 1 + i, .34); } }
    { const x = .2, z = -25.8; a.box(x, 12.5, z, 2, 1, 1.4, gold, 'metal'); a.box(x, 14.4, z - .5, 2.2, 3.4, .4, gold, 'metal'); a.box(x, 14.2, z - .26, 1.4, 2.4, .1, '#d8344a', 'cloth'); for (const s of [-1, 1]) { a.box(x + s * .9, 13.3, z, .3, .6, 1.2, gold, 'metal'); orb(a.box, x + s * 1, 16.3, z - .5, .3, '#8ad8ff'); } }
    a.box(4, 12.012, -18, 3, .012, 16, '#c8506a', 'cloth'); for (const s of [-1, 1]) a.box(4 + s * 1.65, 12.016, -18, .24, .012, 16, gold, 'cloth');
    for (let i = -2; i <= 2; i++) a.box(4, 12.022, -18 + i * 3, 1, .012, 1, gold, 'cloth', 0, PI / 4, 0);
    for (const z of [-22, -14]) { hoop(a.box, 4, 17.6, z, 1.4, 14, .18, .18, gold, 'metal'); a.box(4, 18.4, z, .08, 1.4, .08, iron, 'metal'); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; candle(a, 4 + Math.sin(t) * 1.4, 17.7, z + Math.cos(t) * 1.4, .3); } }
    const armour = (x, y, z, yaw) => { const f = at(a, x, y, z, yaw); f.box(0, .1, 0, 1, .2, 1, wood, 'wood'); for (const s of [-1, 1]) f.box(s * .2, .6, 0, .24, .8, .28, '#a8acc8', 'metal'); f.box(0, 1.34, 0, .8, .7, .48, '#c4c8e0', 'metal'); for (const s of [-1, 1]) { f.box(s * .54, 1.5, 0, .3, .3, .5, '#8a8eb0', 'metal'); f.box(s * .56, 1.1, 0, .18, .6, .2, '#a8acc8', 'metal'); } f.box(0, 1.95, 0, .46, .46, .46, '#c4c8e0', 'metal'); f.box(0, 1.98, .24, .34, .08, .03, '#2a2040'); f.box(0, 2.34, -.05, .12, .34, .4, '#d8344a', 'cloth'); };
    armour(-5.4, 12, -17, PI / 2); armour(13.4, 12, -17, -PI / 2); armour(-34.6, 8, 1, PI / 2); armour(9.6, 0, 9.8, -.5);
    // the siege ladle in the east yard
    { a.box(36, 9.6, 1.2, .5, 3.4, .5, wood, 'wood'); a.box(34, 11.4, 1.2, 4.6, .4, .4, iron, 'metal', 0, 0, .18); for (let i = 0; i < 3; i++) octa(a.box, 31.6, 1.2, 10.2 + i * .4, 10.6 + i * .4, .8 + i * .2, iron, 'metal'); a.drip(31.6, 10, 1.2, ['#bfe8ff']); }
    // the bill-hound baskets down in the dungeon
    for (const [x, z] of [[27, 12.6], [28.8, 12.4]]) { octa(a.box, x, z, -6, -5.5, .7, '#b8864a', 'wood'); a.box(x, -5.38, z, 1, .24, .8, '#d8344a', 'cloth'); a.box(x + .1, -5.14, z, .6, .34, .4, '#7a5a4a', 'fur'); a.box(x + .46, -5.0, z, .26, .26, .3, '#7a5a4a', 'fur'); }
    for (const [x, y, z] of [[33.4, -6, 19.4], [32.6, -4.8, 19.6]]) { octa(a.box, x, z, y, y + 1.1, .6, wood, 'wood'); hoop(a.box, x, y + .3, z, .62, 10, .12, .1, iron, 'metal'); }
    lamp(a, 26.4, -6, 19.6, 1.8, '#ffd27a'); lamp(a, -35, 8, 4.8, 2.6, '#ffd27a'); lamp(a, 35.6, 8, -2, 2.6, '#ffd27a'); lamp(a, -4.5, 0, 42, 2.6, '#ffd27a'); lamp(a, 4.5, 0, 42, 2.6, '#ffd27a');
    { const x = 31.4, z = -19.8; a.box(x, 12.5, z, 1.4, 1, 1, stone[2], 'brick'); a.box(x, 13.3, z, .5, 1, .5, wood, 'wood'); a.box(x, 13.8, z, 1.6, .8, .8, wood, 'wood'); for (let i = 0; i < 8; i++) a.box(x, 13.8 + Math.sin(i * PI / 4) * .9, z + Math.cos(i * PI / 4) * .9, .24, .2, .5, gold, 'metal', -i * PI / 4, 0, 0); }
    hoop(a.box, 4, 26.012, -36, 2.6, 24, .016, .24, '#c8506a'); for (let i = 0; i < 12; i++) a.box(4 + Math.sin(i * PI / 6) * 1.5, 26.01, -36 + Math.cos(i * PI / 6) * 1.5, .18, .012, 1.2, '#c8506a', 'plain', 0, i * PI / 6, 0);
    // other keeps far off, and clouds about the foot of the crag
    for (const [x, y, z, s] of [[-16, -12, 50, 5], [48, -14, 30, 6], [-52, -13, 28, 6], [52, -10, -36, 5], [-52, -12, -36, 5], [26, -15, 52, 5]])
      for (let i = 0; i < 5; i++) { const px = x + (i - 2) * s * .5, r = s * (.5 - Math.abs(i - 2) * .1); a.far(px, y + r * .3, z + Math.sin(i * 2) * s * .3, r * 2, r * 1.1, r * 1.8, i % 2 ? '#f4ecff' : '#d8d0f4'); }
    for (const [x, y, z, s] of [[-58, 4, -78, 1.3], [54, 12, -70, 1]]) { a.far(x, y - 4, z, 24 * s, 4, 12 * s, '#d8cef4'); a.far(x, y - 8, z, 14 * s, 4, 8 * s, '#c4b6e8'); for (const [u, h, w] of [[-8, 12, 4], [-2, 20, 5], [5, 15, 4.5], [10, 9, 3.4]]) { a.far(x + u * s, y + h * s / 2 - 2, z, w * s, h * s, w * s, '#ece6fa'); for (let i = 0; i < 4; i++) a.far(x + u * s, y + h * s - 2 + i * 1.1 * s, z, (w + 1 - i * 1.4) * s, 1.2 * s, (w + 1 - i * 1.4) * s, roof[i % 2]); } }
    a.sparkle(4, 30, -36, 8, ['#fff2a8', '#ffffff'], 3, -.3);
  }

  return MAP_CASTLE = finish({
    id: 'sky_castle', name: 'The Cloud Castle', line: 'The landlord’s own front door. It is rude to knock.', cast: 'charge',
    theme: { sky: ['#3656c8', '#ffd2bc'], fog: [48, 140], sun: '#fff4dc', light: [.94, .88, .96], air: ['#ffffff', '#ffe0c8'], abyss: { type: 'cloud', colors: ['#8c92d8', '#c8bce8', '#fff0f0'] } },
    floorY: -18, land, feel: 'enclosed', bottomless: [R4(-45, -45, 45, 45)],
    palette: { top: '#dcd6ee', side: '#b6b0da', under: '#8a84b8', trim: '#ffffff', pattern: 'stone' },
    skins: {
      court: { top: '#d4cee8', side: '#b8b2dc', under: '#8a84b8', trim: '#ffffff', pattern: 'stone' },
      hall: { top: '#c8a4c0', side: '#a890c0', under: '#7a6898', trim: '#ffe8b0', pattern: 'brick' },
      meadow: { top: '#b4d8b4', side: '#a0a8d0', under: '#7a80ac', trim: '#f4fff0', pattern: 'leaf' },
      timber: { top: '#cc9668', side: '#96684a', under: '#684632', trim: '#f4d098', pattern: 'wood' },
      gilt: { top: '#f8d896', side: '#d0a070', under: '#9a7060', trim: '#fff6d0', pattern: 'stone' },
      crag: { top: '#a8a2c8', side: '#8a84ae', under: '#5a5484', trim: '#e8e4ff', pattern: 'stone' },
      ashlar: { top: '#b8b2d4', side: '#b4acd6', under: '#5a5484', trim: '#ffffff', pattern: 'brick' },
      cellar: { top: '#8a86a8', side: '#6a6490', under: '#484468', trim: '#c4bee0', pattern: 'brick' }
    },
    start: [0, 0, 37], exit: [28, 12, -16.5],
    sites: {
      a: site(0, 0, 16, 20, 14), b: site(-28, 8, -2, 14, 16), c: site(4, 12, -18, 20, 16), top: site(4, 26, -36, 7, 6), lm: site(4, 26, -38, 2, 1),
      hide: site(30, -6, 16, 6, 6), npc: site(-3, 0, 37.5, 2, 2), s0: site(0, 0, 32, 1, 1), s1: site(0, 0, 23, 1, 1)
    },
    graph: 'a > b|c > top',
    gates: [
      gate('g1', -9.05, .15, 1.7, 4.8, 0, ['a']),
      gate('g2', -12.6, 11.1, -13.3, 4.8, 1.89, ['a']),
      gate('g3', 18.6, 9.75, -10.7, 4.6, 1.03, ['a']),
      gate('g4', 17.6, 12, -19.5, 4.4, PI / 2, ['a']),
      gate('g5', 4, 12, -28, 4.4, 0, ['b', 'c'], { any: true }),
      gate('g6', -13.2, 1.05, 20.4, 4.8, -.93, ['a'])
    ],
    marks: { gate_in: [0, 0, 42, PI], gate_out: [28, 12, -20.2, 0], centre: [4, 12, -18], keep: [4, 26, -36] },
    pieces,
    flags: ['weight', 'stair', 'oubliette'],
    switches: [
      { flag: 'weight', k: 'plate', at: [-22.6, 8, -8.6], mode: 'hold' },
      { flag: 'stair', k: 'lever', at: [1.2, 26, -38.4], mode: 'once' },
      { flag: 'oubliette', k: 'plate', at: [27, -6, 19], mode: 'hold' }
    ],
    lights: [{ at: [-4, 15, -12], r: 9 }, { at: [12, 15, -24], r: 9 }, { at: [30, -3, 16], r: 8 }, { at: [-9, 5, -1], r: 7 }],
    volumes: [{ k: 'veil', x: 39.3, y: -6, z: 16, w: 8, h: 4.8, d: 7.4 }, { k: 'veil', x: 1.4, y: 7, z: .4, w: 7, h: 4, d: 3.4 }, { k: 'dark', x: 4, y: 12, z: -18, w: 22, h: 8, d: 18, ambient: .6 }, { k: 'dark', x: 30, y: -6, z: 16, w: 26, h: 5, d: 9, ambient: .5 }],
    zones: [cam(0, 0, 38, 4.5, { pitch: .5, dist: 9.4 }), cam(0, 0, 30, 4, { pitch: .6, dist: 9 })],
    checkpoints: [[0, 0, 37], [0, 0, 16], [-28, 8, -2], [4, 12, -18], [4, 26, -36], [30, 8, -10], [28, 12, -16], [30, -6, 16]],
    secrets: [[-28, 8, -19.5], [4, 7, 1.4], [41, -6, 16]],
    chests: [[-10.6, 0, 22], [-34.5, 14, -15], [41.5, 8, -8], [35.4, 8, -5]],
    find: { id: 'sky_castle_armour', name: 'The Shy Armour', at: [35, 8, -13], r: 2, v: 'SNEAK', p: { watchers: [[35, 8, -13]], cycle: [3, 3] } },
    props: ['empty armour stands', 'long banners', 'a siege ladle', 'the bill-hound baskets', 'a portcullis winch'],
    mechanic: { id: 'counterweight', family: 'counterweight' },
    art
  });
})();

/* =====================================================================================================
   24. shadow_gala: one closed ballroom. The waltz floor below, a horseshoe gallery round three sides, the
   chandelier loft at the north end, and passages and pantries inside the very thick walls.
   ===================================================================================================== */
let MAP_GALA;
const shadow_gala = (() => {
  const CZ = 8, ring = (dir, phase) => ({ period: 16, notches: 8, hold: 1.3, dir, phase, cx: 0, cz: CZ });
  const rail = (ang, r, len, spin) => BK(Math.sin(ang) * r, 0, .95, CZ + Math.cos(ang) * r, len, .34, { yaw: ang, skin: 'gilt', spin });
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -11, y: 0, seed: 24, skin: 'parquet', rock: 'damask',
    ops: [
      raise(R4(-44, -44, -38, 44), 22), raise(R4(38, -44, 44, 44), 22), raise(R4(-38, -44, 38, -40), 22), raise(R4(-38, 32, 38, 44), 22),   // the walls
      paint(R4(-38, -40, -20, 32), { skin: 'ballroom' }), paint(R4(20, -40, 38, 32), { skin: 'ballroom' }),
      level(R4(-8, 32, 8, 43), 4), paint(R4(-8, 32, 8, 43), { skin: 'porch' }),                    // S: the carriage porch
      trail([[-5, 4, 32.5], [-5, 0, 23]], 4.4, { skin: 'carpet' }), trail([[5, 4, 32.5], [5, 0, 23]], 4.4, { skin: 'carpet' }),
      // the horseshoe gallery: B in the west, C in the east, joined along the north
      level(R4(-38, -40, -20, 8), 10), level(R4(20, -40, 38, 10), 10), level(R4(-20, -40, 20, -22), 10),
      paint(R4(-38, -14, -20, 8), { skin: 'mezz' }), paint(R4(20, -14, 38, 10), { skin: 'mezz' }), paint(R4(-38, -40, 38, -26), { skin: 'loft' }),
      level(R4(-30, 8, -24.6, 25), 10), level(R4(23, 10, 28, 32), 10),                           // the two narrow galleries (s0, s1)
      paint(R4(-30, 8, -24.6, 25), { skin: 'carpet' }), paint(R4(23, 10, 28, 32), { skin: 'carpet' }),
      level(R4(-7, -38, 7, -27), 16), paint(R4(-7, -38, 7, -27), { skin: 'loft' }),                // T: the chandelier loft
      // arches under the narrow galleries into the corners behind them
      tunnel([[-18, 0, 17], [-33, 0, 17]], 4, 5, { rough: 0, skin: 'cloak' }), tunnel([[18, 0, 25], [32, 0, 25]], 4, 5, { rough: 0, skin: 'cloak' }),
      // inside the walls
      tunnel([[-7, 4, 37], [-14, 4, 38], [-25, 7, 38], [-33, 8.5, 34], [-31, 10, 28], [-28, 10, 23]], 3.8, 4.4, { skin: 'cloak', rough: 0 }),
      tunnel([[7, 4, 37], [13, 4, 38], [26, -2, 38], [30, -4, 36]], 3.8, 4.6, { skin: 'pantry', rough: 0 }),
      chamber(R4(26, 33, 36, 43), -4, 5, { skin: 'pantry', rough: 0 }),                            // K: the butler's pantry
      chamber(R4(36, 34.5, 43.5, 41.5), -4, 4.6, { skin: 'cloak', rough: 0 }),                     // the silver room
      chamber(R4(23, 32, 27, 36.4), -4, 30, { skin: 'pantry', rough: 0 }),                         // the dumb waiter's shaft
      tunnel([[-35, 10, -4], [-41, 10, -6], [-41, 4, -23], [-37, 4, -30], [-32, 4, -32]], 3.4, 4.2, { skin: 'cloak', rough: 0 }),
      chamber(R4(-33, -37, -23, -27), 4, 4, { skin: 'cloak', rough: 0 }),                          // H: the cloakroom
      tunnel([[-24, 4, -32], [-9, 4, -32]], 3.4, 4, { skin: 'cloak', rough: 0 }),
      chamber(R4(-11, -34, -7, -30), 4, 30, { skin: 'cloak', rough: 0 }),                          // and the shaft with the ropes
      tunnel([[0, 16, -37], [0, 16, -43]], 3, 4, { skin: 'loft', rough: 0 }),                      // behind the chandelier
      tunnel([[-36, 10, 3], [-43, 10, 3]], 3, 3.8, { skin: 'loft', rough: 0 }),                    // behind the portraits
      // the ceiling: over the galleries, with the middle left open to the dome
      { op: 'roof', shape: R4(-38, -40, -19, 32), y: 23, thick: 2 }, { op: 'roof', shape: R4(19, -40, 38, 32), y: 23, thick: 2 },
      { op: 'roof', shape: R4(-19, -40, 19, -24), y: 23, thick: 2 }
    ]
  };
  const pieces = [
    // the waltz floor: two rings that turn against each other round a still middle
    O(0, .02, CZ, 10.6, { r0: 8.2, skin: 'ringa', thick: .8, spin: ring(1, 0), hold: 'none' }),
    O(0, .02, CZ, 13, { r0: 10.6, skin: 'ringb', thick: .8, spin: ring(-1, 0), hold: 'none' }),
    ...[0, 1, 2].map(i => rail(i * TAU / 3 + .5, 10.35, 7.4, ring(1, 0))),
    // the two grand stairs
    S(3.8, [[-16.6, 0, 21], [-16.6, 10, 0], [-20.4, 10, 0]], { skin: 'carpet', under: 'solid' }),
    S(3.8, [[16.6, 0, 21], [16.6, 10, 0], [20.4, 10, 0]], { skin: 'carpet', under: 'solid' }),
    // the balconies that hang over the floor: the portrait's west, the way out east
    D(-16, 10, -10, 9, 8, { skin: 'porch', hold: 'none', thick: .5 }), D(16, 10, -10, 9, 10, { skin: 'porch', hold: 'none', thick: .5 }),
    // ropes, curtains and a chandelier chain up to the loft
    LD(-10.9, -32, 4, 10, PI / 2, { style: 'rope', skin: 'loft' }),
    climb([-3.4, -27], [3.4, -27], 10, 16, 0, 'cloth'),
    swing([0, 21, -10], [-12.4, 10, -10], [12.4, 10, -10], { style: 'chain', dur: 2.4 }),
    // the dumb waiter from the pantry up to the eastern gallery
    LF(25, -4, 33.8, 3, 4.2, [0, 14, 0], { skin: 'gilt', open: true }),
    // the curtain cord home, and the cushion that throws you off the loft into the waltz
    ZP([21, 10, 9], [6, 4, 34]),
    { k: 'pad', x: 0, y: 16, z: -28.4, to: [0, 4, 34.5], h: 3, shortcut: true },
    // secret in the silver room: somebody stands on the plate
    RM(40, -4, 38, 7, 7, { h: 4, roof: 'flat', floor: false, skin: 'cloak', doors: [{ side: 'w', at: 0, w: 3, id: 'silver', when: { flag: 'silver' } }] }),
    // things that stand in the way
    HB(0, 0, 21.4, 6, 3, 2.4), HB(-12, 0, -20.6, 2.2, 2.2, 1.4), HB(12, 0, -20.6, 2.2, 2.2, 1.4),
    HB(-23, 10, 4, 2.4, 2, 2.2), HB(-35.4, 10, -1, 1.4, 1.4, 1.4), HB(23.4, 10, -11.6, 4, 1.4, 1.2), HB(22.6, 10, 5.4, 1.6, 1.6, 3),
    HB(-35.4, 10, -12.4, 1.4, 1.4, 2), HB(36, 10, 4.8, 1.2, 1.2, 2), HB(-34, 10, 6.4, 1.2, 1.2, 2), HB(31.6, -4, 34.4, 2.4, 1.6, 1.2), HB(-24.6, 4, -35.6, 1.4, 1.4, 2),
    HB(-8.6, 4, 39.6, 1.4, 1.4, 5), HB(8.6, 4, 39.6, 1.4, 1.4, 5),
    // columns that carry the galleries, standing on the floor
    ...[[-19, -14], [-19, -22], [19, -18]].map(([x, z]) => ({ k: 'column', x, z, r: 1.1, y0: 0, y1: 10, hide: true }))
  ];

  function art(a) {
    const gold = '#e8c05a', gold2 = '#c8953a', velvet = '#8a2444', velvet2 = '#6a1a38', cream = '#f0e8dc', stone = '#d8ccc0', night = '#3a2250', crystal = '#d8c8ff';
    const column = (x, z, y0, y1, r) => { octa(a.box, x, z, y0, y1, r, stone, 'stone'); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.box(x + Math.sin(t) * r, (y0 + y1) / 2, z + Math.cos(t) * r, r * .22, y1 - y0 - 1.6, r * .22, cream, 'stone', 0, t, 0); } for (const [y, w, h] of [[y1 - .2, 2.6, .4], [y1 - .6, 2.2, .4]]) a.box(x, y, z, r * w, h, r * w, gold, 'metal'); };
    // THE CHANDELIER over the stairwell, with the winking mask above it
    const HX0 = 0, HZ0 = -16;
    const chand = a.group(HX0, 14, HZ0, (b, l) => {
      b.box(0, 2, 0, .6, 10, .6, gold, 'metal'); b.box(0, -3.6, 0, 1.2, 1.2, 1.2, gold, 'metal', .6, PI / 4, .6); l.box(0, -5, 0, .6, 1.4, .6, '#e0d0ff', 'plain', 0, PI / 4, 0);
      for (const [r, y, n] of [[6.4, -2, 16], [4.2, 1.2, 12], [2.2, 4, 8]]) for (let i = 0; i < n; i++) {
        const t = i / n * TAU, u = (i + .5) / n * TAU, x = Math.sin(t) * r, z = Math.cos(t) * r;
        b.box(Math.sin(u) * r * .99, y, Math.cos(u) * r * .99, r * TAU / n + .1, .22, .28, gold, 'metal', 0, u, 0);
        b.box(x, y + .42, z, .2, .66, .2, '#f4ecd8', 'bone'); b.box(x, y + .1, z, .5, .12, .5, gold2, 'metal'); l.box(x, y + .96, z, .26, .42, .26, i % 2 ? '#ffd27a' : '#fff0c0', 'plain', 0, PI / 4, 0);
        l.box(Math.sin(u) * r, y - .55, Math.cos(u) * r, .2, .5, .2, crystal, 'plain', 0, u, 0); l.box(Math.sin(u) * r, y - 1.1, Math.cos(u) * r, .28, .32, .28, '#ffffff', 'plain', 0, u + .7, 0);
        if (i % 4 === 0) b.box(x / 2, y + 1.3, z / 2, .14, .14, Math.hypot(r, 2.6), gold2, 'metal', Math.atan2(2.6, r), t, 0);
      }
    });
    a.anim((dt, t) => { chand.rotation.y = t * .07; chand.position.x = HX0 + Math.sin(t * .6) * .14; });
    for (let y = 21; y < 34; y += 1) a.box(HX0, y, HZ0, (y & 1) ? .22 : .6, 1.1, (y & 1) ? .6 : .22, gold2, 'metal');
    // the mask
    const MZ = -45, MY = 31;
    orb(a.box, 0, MY, MZ - 2, 4.6, '#f4ecec', 'bone');
    a.box(0, MY + 1, MZ + 2.8, 9.6, 3, .8, gold, 'metal'); for (const s of [-1, 1]) { a.box(s * 5.4, MY + 2.4, MZ + 2.4, 2.6, 1.4, .6, gold, 'metal', 0, 0, s * .6); for (let i = 0; i < 4; i++) a.box(s * (5.6 + i * .7), MY + 4 + i * 1.1, MZ + 2 - i * .2, .7, 2.6 + i * .4, .3, i % 2 ? '#d8b0ff' : '#8a5ac8', 'cloth', 0, 0, -s * (.4 + i * .14)); }
    a.glow(-2.2, MY + 1, MZ + 3.3, 2, 1.1, .1, '#2a1438'); a.glow(-2.2, MY + 1, MZ + 3.4, .6, .9, .1, '#d8b0ff');
    const wink = a.group(2.2, MY + 1, MZ + 3.34, (b, l) => { l.box(0, 0, 0, 2, 1.1, .1, '#2a1438'); l.box(0, 0, .08, .6, .9, .06, '#d8b0ff'); });
    a.anim((dt, t) => wink.scale.y = (t % 5) > 4.6 ? .08 : 1);
    a.box(0, MY - 3.2, MZ + 2.6, 3.4, .5, .3, '#c83a5a', 'cloth'); for (const s of [-1, 1]) a.box(s * 1.9, MY - 2.9, MZ + 2.6, .9, .4, .3, '#c83a5a', 'cloth', 0, 0, s * .5);
    // the ballroom floor: lit squares in the middle, a star at its heart, gilt borders on the turning rings
    for (let i = -5; i <= 4; i++) for (let j = -5; j <= 4; j++) { const x = i * 1.5 + .75, z = j * 1.5 + .75; if (Math.hypot(x, z) > 7 || (i + j) & 1) continue; a.box(x, .012, CZ + z, 1.42, .012, 1.42, (i & 1) ? '#e8d8c8' : '#d8c4e0', 'stone'); }
    hoop(a.box, 0, .012, CZ, 7.6, 48, .016, .28, gold, 'metal');
    for (let i = 0; i < 4; i++) a.box(0, .014 + i * .002, CZ, 5 - i * .2, .012, .4, gold, 'metal', 0, i * PI / 4, 0);
    const waltz = [[9.4, 1], [11.8, -1]].map(([r, dir]) => a.group(0, .02, CZ, (b, l) => { for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; l.box(Math.sin(t) * r, 0, Math.cos(t) * r, .5, .012, .5, i % 3 ? '#8a70d8' : '#fff0c0', 'plain', 0, t + PI / 4, 0); b.box(Math.sin(t + .26) * r, -.004, Math.cos(t + .26) * r, 1.1, .012, .16, gold, 'metal', 0, t + .26, 0); } }));
    a.anim((dt, t) => waltz.forEach((g, i) => { const q = (t + 0) / 16 * 8, k = Math.floor(q), r = (q - k) * 2, u = r <= 1.3 ? 0 : (r - 1.3) / .7; g.rotation.y = (i ? -1 : 1) * TAU * (k + u * u * (3 - 2 * u)) / 8; }));
    // rugs on the mezzanines and in the loft, flush with the floor
    const rug = (x, y, z, w, d, c) => { a.box(x, y + .006, z, w, .012, d, c, 'cloth'); for (const s of [-1, 1]) { a.box(x + s * (w / 2 - .3), y + .013, z, .22, .012, d - .4, gold, 'cloth'); a.box(x, y + .015, z + s * (d / 2 - .3), w - .4, .012, .22, gold, 'cloth'); } for (const [k, q] of [[3.6, '#e8c8a0'], [2.6, c], [1.4, gold]]) a.box(x, y + .018 + (3.6 - k) * .002, z, k, .012, k, q, 'cloth', 0, PI / 4, 0); };
    rug(0, 16, -32, 10, 7, '#8a2444');
    // THE ORCHESTRA FLOOR: a ring of music laid in the boards, a grand piano, a drum, and a harp two storeys tall
    octa(a.box, -28, -4, 9.9, 10.012, 5.8, '#4a2068', 'cloth');
    for (const r of [5, 4.55, 4.1, 3.65, 3.2]) hoop(a.box, -28, 10.012, -4, r, 36, .016, .12, gold);
    for (let i = 0; i < 16; i++) { const t = i * .39, r = 3 + (i * 3 % 5) * .6; a.box(-28 + Math.sin(t) * r, 10.02, -4 + Math.cos(t) * r, .56, .016, .4, cream, 'plain', 0, t + .5, 0); a.box(-28 + Math.sin(t) * r + .28, 10.022, -4 + Math.cos(t) * r - .42, .1, .016, .84, cream); }
    { const x = -22.6, z = 3.6; for (const [u, v] of [[-.9, -.6], [.9, -.6], [0, .7]]) a.box(x + u, 10.4, z + v, .18, .8, .18, '#1c1428', 'wood'); a.box(x, 11.1, z - .2, 2.3, .6, 1.3, '#1c1428', 'wood'); a.box(x + .5, 11.1, z + .7, 1.1, .6, .8, '#1c1428', 'wood'); a.box(x - .2, 12.05, z - .7, 2.3, .14, 1.4, '#2a2040', 'wood', -.7, 0, 0); a.box(x, 11.3, z - 1, 2, .12, .34, '#f4ecd8'); for (let i = 0; i < 7; i++) a.box(x - .8 + i * .26, 11.38, z - 1.04, .12, .08, .22, '#1c1428'); }
    { const x = -35.4, z = -1; octa(a.box, x, z, 10, 11.2, .66, velvet, 'cloth'); hoop(a.box, x, 11.2, z, .66, 12, .14, .12, gold, 'metal'); octa(a.box, x, z, 11.2, 11.26, .62, cream, 'bone'); }
    { const x = -37.2, z = -5; a.box(x, 12, z + 3.6, .7, 16, .7, gold, 'metal'); orb(a.box, x, 20.4, z + 3.6, .7, gold, 'metal'); for (let i = 0; i <= 8; i++) { const u = i / 8; a.box(x, 18.6 - Math.sin(u * PI) * 1.6 + u * .4, z + 3.6 - u * 7.6, .5, .6, 1.2, gold, 'metal', Math.cos(u * PI) * .5, 0, 0); } strand(a.box, [x, 19, z - 4], [x, 5, z + 3.6], 0, 6, gold2, .4); for (let i = 1; i < 9; i++) { const u = i / 9, zz = z + 3.6 - u * 7.6, lo = 5 + u * 14, hi = 18.4 - Math.sin(u * PI) * 1.6; if (hi - lo > .5) a.glow(x, (lo + hi) / 2, zz, .08, hi - lo, .08, '#fff0c0'); } }
    // THE MIDNIGHT SUPPER: a clock laid in the floor, a buffet, a tower of glasses and a great clock about to strike
    hoop(a.box, 28, 10.012, -2, 5.4, 44, .016, .34, gold); hoop(a.box, 28, 10.014, -2, 4, 36, .016, .12, gold);
    for (let i = 0; i < 12; i++) a.box(28 + Math.sin(i * PI / 6) * 4.7, 10.016, -2 + Math.cos(i * PI / 6) * 4.7, .22, .016, i % 3 ? .6 : 1, '#2a1438', 'plain', 0, i * PI / 6, 0);
    a.box(28, 10.022, -3.9, .24, .016, 4, '#2a1438'); a.box(28 - .9, 10.026, -3.2, .34, .016, 2.8, '#2a1438', 'plain', 0, .64, 0);
    { const x = 24, z = -9.6; a.box(x, 10.55, z, 4, 1, 1.3, cream, 'cloth'); a.box(x, 11.08, z, 4.1, .08, 1.4, velvet, 'cloth'); for (let i = 0; i < 5; i++) { octa(a.box, x - 1.6 + i * .8, z, 11.12, 11.2, .34, '#e8e8f4', 'metal'); a.box(x - 1.6 + i * .8, 11.4, z, .34, .4, .34, ['#e8a0b0', '#f4c870', '#b8e0a0'][i % 3], 'plain', 0, .7, 0); } }
    { const x = 22.6, z = 5.4; for (let lv = 0; lv < 4; lv++) for (let i = 0; i < 4 - lv; i++) for (let j = 0; j < 4 - lv; j++) { a.glow(x + (i - (3 - lv) / 2) * .34, 10.3 + lv * .6, z + (j - (3 - lv) / 2) * .34, .22, .26, .22, (i + j + lv) % 2 ? '#d8b0ff' : '#ffd27a'); a.box(x + (i - (3 - lv) / 2) * .34, 10.1 + lv * .6, z + (j - (3 - lv) / 2) * .34, .06, .16, .06, '#e8e8f4', 'metal'); } }
    { const x = 37.4, z = -14; a.box(x, 12.6, z, 2.2, 4.4, 3.4, '#5a3a1a', 'wood'); a.box(x, 17.6, z, 1.8, 5.6, 5.6, '#5a3a1a', 'wood'); a.box(x, 21, z, 2, 1, 6, gold, 'metal'); a.box(x, 22, z, 1.4, 1.2, 1.4, gold, 'metal', .785, 0, 0); a.box(x - 1, 17.6, z, .12, 4.6, 4.6, cream, 'bone'); a.box(x - 1, 17.6, z, .1, 4.6, 4.6, cream, 'bone', .785, 0, 0); for (let i = 0; i < 12; i++) a.box(x - 1.12, 17.6 + Math.cos(i * PI / 6) * 2, z + Math.sin(i * PI / 6) * 2, .06, .4, .16, '#2a1438', 'plain', i * PI / 6, 0, 0); a.box(x - 1.16, 18.5, z, .06, 1.8, .18, '#2a1438'); a.box(x - 1.18, 18.2, z - .25, .06, 1.3, .24, '#2a1438', 'plain', -.4, 0, 0);
      const bob = a.group(x - 1.2, 14.6, z, b => { b.box(0, -1.2, 0, .1, 2.4, .14, gold2, 'metal'); b.box(0, -2.5, 0, .14, .9, .9, gold, 'metal', .785, 0, 0); });
      a.anim((dt, t) => bob.rotation.x = Math.sin(t * 2.36) * .3); }
    // the lonely portrait that wants someone to dance with
    { const x = -37.6, z = -11; const PI2 = PI / 2; a.box(x, 12.6, z, .3, 4.4, 3.4, gold, 'metal'); a.box(x + .18, 12.6, z, .1, 3.8, 2.8, '#2a1c48', 'cloth'); a.box(x + .28, 11.7, z, .1, 1.7, 1.3, '#c84a5a', 'cloth'); a.box(x + .3, 13.1, z, .1, .9, .8, '#f4ecec', 'bone'); a.glow(x + .38, 13.2, z - .2, .04, .1, .14, '#d8b0ff'); a.glow(x + .38, 13.2, z + .2, .04, .1, .14, '#d8b0ff'); a.box(x + .3, 13.75, z, .14, .5, 1, '#2a1420', 'fur'); }

    // the walls: tall night windows and gilt mirrors all round, with velvet between
    const pane = (x, y, z, yaw, i) => {
      const f = at(a, x, y, z, yaw);
      if (i % 2) { f.glow(0, 5.6, .06, 3, 7.6, .08, '#6a7ad0'); f.glow(0, 9.8, .08, 2.2, 1.4, .08, '#8a9ae8'); for (const k of [-.75, 0, .75]) f.box(k, 6, .12, .14, 8.6, .08, '#2a1c48'); for (let q = 2.4; q < 10; q += 1.8) f.box(0, q, .12, 3, .14, .08, '#2a1c48'); }
      else { f.box(0, 6, .08, 3.2, 7.4, .12, gold, 'metal'); f.glow(0, 6, .16, 2.5, 6.6, .04, '#5a5a9a'); f.glow(-.4, 7, .2, .24, 4.4, .04, '#b8b8f0', 0, 0, -.5); }
      for (const e of [-1, 1]) { f.box(e * 2.4, 6.2, .2, 1, 10.6, .3, i % 4 < 2 ? velvet : velvet2, 'cloth'); f.box(e * 2.2, 4.2, .4, 1.4, .34, .24, gold, 'metal'); }
      f.box(0, 11.8, .2, 6.4, .5, .4, gold, 'metal');
    };
    for (let i = 0, x = -30; x <= 30; x += 10, i++) pane(x, 10, -39.96, 0, i);
    for (let i = 0, z = -32; z <= 26; z += 9, i++) { pane(-37.96, z < 8 ? 10 : 0, z, PI / 2, i + 1); pane(37.96, z < 9 ? 10 : 0, z, -PI / 2, i); }
    for (const x of [-16, 16]) pane(x, 0, 31.96, PI, 0);
    // gilt rails along every drop, a frieze under the ceiling
    rim(MAP_GALA, 3, (x, y, z, dx, dz, fall, n) => { if (y > 17 || y < 8) return; a.box(x - dx * .12, y + .72, z - dz * .12, dx ? .12 : 1.04, .12, dz ? .12 : 1.04, gold, 'metal'); if (n % 2 === 0) a.box(x - dx * .12, y + .36, z - dz * .12, .1, .72, .1, gold2, 'metal'); a.box(x + dx * .05, y - .5, z + dz * .05, dx ? .1 : 1, .5, dz ? .1 : 1, velvet, 'cloth'); });
    for (let x = -37; x < 38; x += 2) { a.box(x, 21.4, -39.8, 1.8, 1, .4, gold, 'metal'); a.box(x, 21.4, 31.8, 1.8, 1, .4, gold, 'metal'); }
    // the dome: gilt ribs across the open middle of the ceiling
    for (const z of [-24, -10, 4, 18, 32]) { for (let i = 0; i < 20; i++) { const u = (i + .5) / 20, x = -19 + 38 * u, y = 24.5 + Math.sin(u * PI) * 7; a.box(x, y, z, 2.3, .5, .6, gold2, 'metal', 0, 0, Math.atan(Math.cos(u * PI) * PI * 7 / 38)); } }
    a.box(0, 31.6, 4, .6, .6, 56, gold, 'metal');
    // TOPSY-TURVY: guests who have waltzed up the walls and onto the ceiling
    const couple = (x, y, z, c, ph, down) => { const g = a.group(x, y, z, (b, l) => { const s = down ? -1 : 1; b.box(-.45, s * .55, 0, 1.2, 1.1, 1.2, c, 'cloth'); b.box(-.45, s * 1.4, 0, .65, .7, .5, c, 'cloth'); b.box(-.45, s * 2.05, 0, .5, .5, .45, '#f4ecec', 'bone'); l.box(-.45, s * 2.1, .25, .5, .14, .04, '#ffd27a'); b.box(.5, s * .8, 0, .5, 1.6, .5, '#1c1428', 'cloth'); b.box(.5, s * 1.95, 0, .5, .5, .45, '#f4ecec', 'bone'); b.box(.05, s * 1.5, .3, 1, .18, .18, '#1c1428', 'cloth'); }); a.anim((dt, t) => { g.rotation.y = t * .9 + ph; g.position.x = x + Math.sin(t * .5 + ph) * .8; }); };
    const gowns = ['#d8a040', '#5a3a9a', '#c84a5a', '#8a2a5a', '#2a6a7a'];
    [[-28, -18], [-27, 14], [28, -20], [29, 16], [-11, -33], [12, -32]].forEach(([x, z], i) => couple(x, 22.8, z, gowns[i % 5], i, true));
    // and more waltzing sideways along the gallery fronts, with giant mirrors behind them
    const sideways = (x, z, face, c, ph) => {
      const g = a.group(x, 5, z, (b, l) => { b.box(0, .55, -.45, 1.2, 1.1, 1.2, c, 'cloth'); b.box(0, 1.4, -.45, .5, .7, .65, c, 'cloth'); b.box(0, 2.05, -.45, .45, .5, .5, '#f4ecec', 'bone'); l.box(.25, 2.1, -.45, .04, .14, .5, '#ffd27a'); b.box(0, .8, .5, .5, 1.6, .5, '#1c1428', 'cloth'); b.box(0, 1.95, .5, .45, .5, .5, '#f4ecec', 'bone'); b.box(.3, 1.5, .05, .18, .18, 1, '#1c1428', 'cloth'); });
      g.rotation.z = -face * PI / 2;
      a.anim((dt, t) => { g.position.z = z + Math.sin(t * .6 + ph) * 3; g.position.y = 5 + Math.sin(t * 1.3 + ph) * 1.2; g.rotation.x = Math.sin(t * 1.1 + ph) * .5; });
    };
    sideways(-19.9, -15, 1, '#d8a040', 0); sideways(19.9, -18, -1, '#2a8a9a', 2); sideways(-19.9, 2, 1, '#c84a5a', 4);
    for (const x of [-13, -4.5, 4.5, 13]) { a.box(x, 5, -21.9, 4.2, 7.6, .14, gold, 'metal'); a.glow(x, 5, -21.8, 3.4, 6.8, .04, '#5a5a9a'); a.glow(x - .6, 6, -21.76, .26, 4, .04, '#b8b8f0', 0, 0, -.5); }
    for (const z of [-20, -8, 4]) for (const [x, e] of [[-19.9, 1], [19.9, -1]]) { if (z === -8) continue; a.box(x + e * .1, 8.4, z, .1, 1.4, 3, velvet, 'cloth'); a.box(x + e * .16, 9.2, z, .1, .24, 3.4, gold, 'metal'); a.box(x + e * .2, 3, z + 4, .2, .7, .2, gold, 'metal'); a.glow(x + e * .25, 3.6, z + 4, .24, .4, .24, '#ffd27a'); }
    // supper tables round the dance floor, out of the way of the rings
    for (const [x, z] of [[-12, -20.6], [12, -20.6]]) { a.box(x, .6, z, .5, 1.2, .5, '#5a3a1a', 'wood'); octa(a.box, x, z, 1.2, 1.32, 1.3, cream, 'cloth'); candle(a, x, 1.32, z, .5); candle(a, x + .5, 1.32, z + .3, .3); a.box(x - .5, 1.5, z, .34, .34, .34, '#d8486a', 'plain', 0, .5, 0); }
    a.box(-37.9, 17, 20, .2, .3, 3, gold, 'metal');
    // the punch bowl, big enough to drown a duke
    { const x = 0, z = 21.4; octa(a.box, x, z, 0, .5, 1.4, gold2, 'metal'); octa(a.box, x, z, .5, 1.1, .8, gold, 'metal'); octa(a.box, x, z, 1.1, 2.3, 2.7, '#e8e8f4', 'metal'); octa(a.box, x, z, 2.2, 2.42, 2.45, '#d8486a'); hoop(a.box, x, 2.4, z, 2.75, 18, .2, .2, gold, 'metal'); a.sparkle(x, 3, z, 1.6, ['#d8486a', '#ff8ab0'], 8, -1); }
    // a giant's gloves and top hat left on the floor, and place cards as tall as doors
    { a.box(-30, 2.2, 27, 4.4, 4.4, 4.4, '#1c1428', 'cloth'); a.box(-30, .3, 27, 6.4, .6, 6.4, '#1c1428', 'cloth'); a.box(-30, 1.3, 27, 4.6, .9, 4.6, velvet, 'cloth'); }
    for (const [x, z, t] of [[30, 26, .4], [-33, -20, 1.2]]) { const y = z < 0 ? 10 : 0; a.box(x, y + 1.6, z, 2.6, 3.2, .16, cream, 'plain', -.16, t, 0); a.box(x, y + 1.9, z + .12, 1.6, .3, .1, gold2, 'plain', -.16, t, 0); }
    // velvet curtains on gilt rails at the door and beside the balconies
    const curtain = (x, y, z, yaw, w, h) => { const f = at(a, x, y, z, yaw); f.box(0, h + .1, 0, w + .4, .2, .2, gold, 'metal'); for (let i = 0; i < w / .5; i++) { const d = h * (.9 + (i % 3) * .04); f.box(-w / 2 + .25 + i * .5, h - d / 2, (i % 2) * .14, .48, d, .16, i % 2 ? velvet : velvet2, 'cloth'); } };
    curtain(-8.6, 4, 42.8, 0, 2.6, 6); curtain(8.6, 4, 42.8, 0, 2.6, 6); curtain(-37.6, 10, -20, PI / 2, 9, 8); curtain(37.6, 10, -2, -PI / 2, 9, 8); { const f = at(a, 0, 10, -26.9, 0); for (let i = 0; i < 13; i++) f.box(-3.1 + i * .52, 3, (i % 2) * .08, .46, 6, .1, i % 2 ? velvet : velvet2, 'cloth'); f.box(0, 6.1, .1, 7.2, .24, .24, gold, 'metal'); }
    // gilt rails lamps at the stair heads
    for (const [x, y, z] of [[-6.6, 4, 41.4], [6.6, 4, 41.4], [-36.4, 10, 6.4], [36.4, 10, 8.4], [-36.4, 10, -24.4], [36.4, 10, -24.4], [6, 16, -36.6], [-6, 16, -36.6], [20.8, 10, -14.4]]) lamp(a, x, y, z, 1.8, '#ffd27a', '#5a3a1a');
    // the string quartet of puppets on the balcony over the floor
    { 
      const players = [[-18.4, -12.6, '#d8a040'], [-18.6, -8.2, '#5a3a9a'], [-15, -13.4, '#c84a5a'], [-13, -13, '#2a8a7a']];
      const band = a.group(0, 10, 0, (b, l) => players.forEach(([x, z, c]) => { const px = x - (x < -12 ? .9 : 0), pz = z - (x < -12 ? 0 : 1); b.box(px, .5, pz, .6, 1, .5, c, 'cloth'); b.box(px, 1.35, pz, .46, .46, .42, '#f4ecec', 'bone'); l.box(px - .1, 1.4, pz + .23, .08, .1, .02, '#2a1438'); l.box(px + .1, 1.4, pz + .23, .08, .1, .02, '#2a1438'); b.box(px + .45, .8, pz + .25, .34, .9, .2, '#8a4a20', 'wood', 0, 0, -.4); b.box(px + .5, 1.5, pz + .25, .08, .7, .08, '#5a2a10', 'wood', 0, 0, -.4); b.box(px, 3, pz, .03, 2.8, .03, '#c8c0e0', 'cloth'); }));
      a.anim((dt, t) => band.position.y = 10 + Math.abs(Math.sin(t * 2.36)) * .12); }
    // punch fountain tiers on the pantry, silver on the shelves
    { const x = 31.6, z = 34.4; for (let i = 0; i < 4; i++) { octa(a.box, x, z, -4 + i * .9, -3.75 + i * .9, 1.15 - i * .24, '#e8e8f4', 'metal'); octa(a.box, x, z, -3.75 + i * .9, -3.68 + i * .9, 1 - i * .24, '#d8486a', 'plain'); if (i < 3) octa(a.box, x, z, -3.68 + i * .9, -3.1 + i * .9, .14, gold, 'metal'); } a.sparkle(x, 0, z, .5, ['#d8486a', '#ff8ab0'], 8, -2); }
    for (let i = 0; i < 6; i++) { a.box(35.4, -1.8, 35 + i * 1.3, .6, .1, .8, '#5a3a1a', 'wood'); octa(a.box, 35.4, 35 + i * 1.3, -1.75, -1.4, .2, i % 2 ? gold : '#e8e8f4', 'metal'); }
    // the mask stands, and the coats and jarred shadows in the cloakroom
    const stand = (x, y, z, yaw, c) => { const f = at(a, x, y, z, yaw); f.box(0, .1, 0, .8, .2, .8, gold, 'metal'); f.box(0, .9, 0, .14, 1.6, .14, gold2, 'metal'); f.box(0, 1.85, .08, .9, .6, .12, c, 'bone'); for (const s of [-1, 1]) f.box(s * .2, 1.92, .16, .18, .12, .02, '#2a1438'); f.box(.3, 2.35, 0, .12, .7, .08, '#d8b0ff', 'cloth', 0, 0, -.4); };
    stand(-35.4, 10, -12.4, .9, '#f4ecec'); stand(36, 10, 4.8, -.9, gold); stand(-34, 10, 6.4, 1.4, '#ffb0c8'); stand(-24.6, 4, -35.6, .4, '#c8f0ff');
    for (let i = 0; i < 6; i++) { const x = -31.4 + i * 1.35; a.box(x, 7.1, -36.7, .12, .12, .5, gold, 'metal'); a.box(x, 6.3, -36.65, .8, 1.3, .24, [velvet, '#2a6a7a', '#5a3a9a'][i % 3], 'cloth'); }
    for (let i = 0; i < 5; i++) { a.glow(-32.3, 6.6, -34.4 + i * 1.2, .4, .5, .4, '#4a2a6a'); a.box(-32.3, 6.94, -34.4 + i * 1.2, .3, .14, .3, gold2, 'metal'); }
    a.sparkle(0, 12, HZ0, 7, ['#ffffff', crystal, '#ffd27a'], 5, -.5); a.sparkle(0, 3, CZ, 10, ['#d8b0ff', '#ffd27a'], 2, .2);
  }

  return MAP_GALA = finish({
    id: 'shadow_gala', name: 'The Masquerade', line: 'The rich borrow jarred shadows to hide twice as well.', cast: 'wedding',
    theme: { sky: ['#12082a', '#5a2a6a'], fog: [50, 145], sun: '#ffe0c0', light: [.95, .82, .9], air: ['#d8b0ff', '#ffd27a'], abyss: { type: 'dark', colors: ['#180c2c', '#2a1448', '#8a5ac8'] } },
    floorY: -15, land, feel: 'wacky',
    palette: { top: '#b890b0', side: '#8a5a7a', under: '#4a2a50', trim: '#e8c05a', pattern: 'stone' },
    skins: {
      porch: { top: '#c8a8c0', side: '#8a5a7a', under: '#4a2a50', trim: '#e8c05a', pattern: 'stone' },
      ballroom: { top: '#c07a90', side: '#7a3a6a', under: '#341c44', trim: '#e8c05a', pattern: 'cloth' },
      ringa: { top: '#a83458', side: '#6a1a38', under: '#3a0c20', trim: '#e8c05a', pattern: 'wood' },
      ringb: { top: '#d8b878', side: '#a88a4a', under: '#6a5020', trim: '#fff0c0', pattern: 'wood' },
      mezz: { top: '#d8ccc0', side: '#a89890', under: '#6a5a6a', trim: '#e8c05a', pattern: 'stone' },
      loft: { top: '#a890d0', side: '#6a5898', under: '#342850', trim: '#e8c05a', pattern: 'wood' },
      carpet: { top: '#a82a50', side: '#d8ccc0', under: '#8a7a80', trim: '#e8c05a', pattern: 'cloth' },
      cloak: { top: '#6a5a78', side: '#4a3a5a', under: '#2a2040', trim: '#b8a0c8', pattern: 'brick' },
      parquet: { top: '#c89a80', side: '#7a5468', under: '#3a2448', trim: '#e8c05a', pattern: 'wood' },
      damask: { top: '#4a2a58', side: '#6a3a6a', under: '#2a1840', trim: '#e8c05a', pattern: 'wood' },
      pantry: { top: '#b88a60', side: '#7a5438', under: '#4a3020', trim: '#e8d0a0', pattern: 'wood' },
      chain: { top: '#c8a058', side: '#8a6a30', under: '#5a4420', trim: '#ffe8a0', pattern: 'metal' },
      gilt: { top: '#f0cc68', side: '#c8953a', under: '#7a5a20', trim: '#fff4c0', pattern: 'metal' }
    },
    start: [0, 4, 37], exit: [16, 10, -10],
    sites: {
      a: site(0, 0, CZ, 16, 14), b: site(-28, 10, -4, 14, 18), c: site(28, 10, -2, 14, 18), top: site(0, 16, -32, 9, 7), lm: site(0, 16, -35, 2, 1),
      hide: site(-28, 4, -32, 6, 6), npc: site(3.8, 4, 36, 2, 2), s0: site(-27, 10, 24, 1, 1), s1: site(-27, 10, 8, 1, 1)
    },
    graph: 'a > b|c > top',
    gates: [
      gate('g1', -16.6, .9, 19.2, 4.2, 0, ['a']),
      gate('g2', 16.6, .9, 19.2, 4.2, 0, ['a']),
      gate('g3', -10.4, 4, 37.4, 4.2, PI / 2 + .15, ['a']),
      gate('g4', 10.4, 4, 37.6, 4.2, PI / 2 - .15, ['a']),
      gate('g5', 25.5, 10, 14, 5, 0, ['a']),
      // the curtain up to the chandelier loft stays barred until a second area is done
      gate('g6', 0, 10, -26.3, 7.4, 0, ['b', 'c'], { any: true })
    ],
    marks: { gate_in: [0, 4, 41, PI], gate_out: [18.6, 10, -12, -PI / 4], centre: [0, 0, CZ] },
    pieces,
    flags: ['silver'],
    switches: [{ flag: 'silver', k: 'plate', at: [33.6, -4, 38], mode: 'hold' }],
    lights: [{ at: [-30, 13, -4], r: 9 }, { at: [30, 13, -2], r: 9 }, { at: [0, 4, 8], r: 11 }, { at: [30, -1, 38], r: 8 }, { at: [-28, 7, -32], r: 7 }],
    zones: [cam(0, 4, 38, 4.5, { pitch: .5, dist: 9 }), cam(0, 0, 0, 5, { pitch: .6, dist: 10.5 }), cam(0, 16, -31, 4, { pitch: .7, dist: 8.6 })],
    checkpoints: [[0, 4, 37], [0, 0, 8], [-28, 10, -4], [28, 10, -2], [0, 16, -32], [28, -4, 38], [16, 10, -10], [-28, 4, -32]],
    secrets: [[0, 16, -42.4], [-42.4, 10, 3], [42, -4, 38]],
    chests: [[34, -4, 41], [-35.4, 10, 1.4], [33, 10, -9.4], [-31, 4, -35]],
    find: { id: 'gala_portrait', name: 'The Lonely Portrait', at: [-30, 10, -11], r: 2, v: 'POSE', p: { seq: ['HELLO', 'HA-HA', 'DANCE'], mirror: true } },
    props: ['velvet curtains', 'gilt rails', 'a string quartet of puppets', 'punch fountain tiers', 'mask stands'],
    mechanic: { id: 'turntable', family: 'step between turns' },
    art
  });
})();

/* =====================================================================================================
   34. leviathan: a closed belly. In at the mouth, round the coils and chambers hollowed out of her own
   meat, under her ribs to the heart, and up to the blowhole.
   ===================================================================================================== */
let MAP_BELLY;
const leviathan = (() => {
  // the winding ways, shared by the rock that is carved for them and the art that dresses them
  const GULLET = [[2, 0, 17], [-8, 1, 8], [-8, 4.5, -4], [4.2, 8, -4], [4.2, 8, -13]];
  const GUT = [[-22, -6, 2], [-21, -6, -3], [-20, -1.5, -13], [-25, 3, -21], [-20, 8, -14], [-12, 8, -14]];
  const SPINE = [[-17, 8, -26], [-32, 14, -31], [-24, 20, -40], [-8, 25, -37], [0, 26, -18]];
  const LUNG = [[33, 4, 1], [41, 10, -13], [40, 16, -29], [30, 18, -28], [25, 18, -20]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -13, y: 36, seed: 34, skin: 'flesh', rock: 'meat',
    ops: [
      paint(R4(-44, -44, 44, 44), { walk: false }),
      chamber(R4(22, 27, 39, 43), 8, 10, { skin: 'tongue', rough: .2, under: 'flat' }),                            // the mouth
      chamber(R4(-5, 15, 17, 34), 0, 11, { skin: 'flesh', rough: .2, under: 'flat' }),                             // A: the gullet shore
      chamber(AT(-26, 8, 12.4), -6, 10, { skin: 'belly', dome: 4, rough: .2, under: 'flat' }),                     // B: the stomach
      chamber(R4(-17, -30, 6, -10), 8, 10, { skin: 'bone', rough: .2, under: 'flat' }),                             // C: the rib cage
      chamber(AT(22, -18, 9.6), 18, 9, { skin: 'heartrock', dome: 3, rough: .2, under: 'flat' }),                  // T: the heart
      chamber(R4(23, -1, 37, 13), 4, 10, { skin: 'deckwood', rough: .2, under: 'flat' }),                          // D: the wreck
      // the lip road, the throat, the wreck's way back and the two acid gulfs
      tunnel([[25, 8, 37], [18, 4, 37.5], [10, 0, 37.5], [8, 0, 36], [8, 0, 30]], 5.4, 5.5, { skin: 'soft', rough: 0, under: 'flat' }),
      chamber(R4(25, 13, 37, 27), -5, 20, { skin: 'acid', rough: .2, under: 'flat' }),
      tunnel([[24, 4, 11.6], [22, 2.6, 18.5], [15, 0, 20]], 5.2, 5.5, { skin: 'soft', rough: 0, under: 'flat' }),
      tunnel([[-3, 0, 22], [-12, -3, 28], [-22, -6, 21], [-22, -6, 14]], 5.6, 6, { skin: 'soft', rough: 0, under: 'flat' }),
      tunnel(GULLET, 5.6, 5.6, { skin: 'throat', rough: 0, under: 'flat' }),
      tunnel(GUT, 5.4, 5.6, { skin: 'gut', rough: 0, under: 'flat' }),
      tunnel([[6, 8, -19], [11, 11, -25], [16, 14, -29], [23, 18, -29], [23, 18, -22]], 5.2, 5.5, { skin: 'bone', rough: 0, under: 'flat' }),
      tunnel(LUNG, 5.2, 5.5, { skin: 'gristle', rough: 0, under: 'flat' }),
      tunnel([[15, 18, -18], [10, 22, -8], [2, 26, -6], [2, 26, -13]], 5.2, 5, { skin: 'bone', rough: 0, under: 'flat' }),     // up to the blowhole
      chamber(AT(3, -14, 6.6), 26, 7, { skin: 'bone', rough: .2, under: 'flat' }),                                  // X: the blowhole
      tunnel(SPINE, 5.2, 5, { skin: 'bone', rough: 0, under: 'flat' }),
      chamber(AT(-2, -12, 3), 8, 24, { skin: 'bone', rough: 0, under: 'flat' }),                                    // the spout's shaft
      chamber(R4(-39, -19, -25, -1), -12, 10, { skin: 'acid', rough: .2, under: 'flat' }),                          // the gulf under the gut
      chamber(R4(-40, -30, -28, -19), -8, 6, { skin: 'throat', rough: .2, under: 'flat' }),                        // H: the appendix
      tunnel([[-30, -8, -24], [-17, -8, -24]], 5, 4.2, { skin: 'throat', rough: 0, under: 'flat' }),
      chamber(R4(-19, -26.5, -17, -21.5), -8, 40, { skin: 'throat', rough: 0, under: 'flat' }),                    // the vine's shaft
      tunnel([[29, 18, -16], [37, 18, -16]], 3.2, 3.8, { skin: 'heartrock', rough: 0, under: 'flat' }),            // behind the heart
      chamber(R4(-43, 4, -37, 12), -2, 5, { skin: 'deckwood', rough: 0, under: 'flat' }),                          // the shelf in the stomach
      chamber(R4(36.5, 2, 44, 10), 4, 4.8, { skin: 'throat', rough: 0, under: 'flat' }),                           // behind the valve
      paint(AT(-31, 4, 4, .9), { skin: 'bile' }), paint(AT(-20, 13, 3.5, .9), { skin: 'bile' }), paint(AT(-24, 16, 2.4, .9), { skin: 'gut' }),
      paint(AT(1, 20, 4, .9), { skin: 'soft' }), paint(AT(13, 30, 4, .9), { skin: 'tongue' }), paint(AT(-12, -14, 3.6, .9), { skin: 'soft' }), paint(AT(2, -26, 3.6, .9), { skin: 'gristle' }),
      paint(AT(18, -13, 3, .9), { skin: 'gut' }), paint(AT(-4, 8, 4, .8), { skin: 'gut' }), paint(AT(-36, -22, 3, .9), { skin: 'bile' })
    ]
  };
  const soft = { amp: .4, period: 5 };
  const pieces = [
    // a rib wall beside the upper sphincter: the doors are the way through, not the floor next to them
    { k: 'wall', a: [26.2, 17.6, -25.7], b: [20.4, 17.6, -29.4], h: 4, t: .8, skin: 'gristle' },
    // the gristle strand (s0, s1): the narrow way, over the acid
    BR([30, 8, 28.4], [30, 4, 12], 2.8, { skin: 'gristle', sag: .4 }),
    // her tongue's two swings
    swing([34, 17, 19], [34, 8, 27.6], [34, 4, 12], { style: 'tongue', dur: 1.8 }),
    // the strand to the appendix, the vine out of it
    BR([-32, -6, -.4], [-33, -8, -19.4], 2.8, { skin: 'gristle', sag: .3 }),
    LD(-17.1, -24, -8, 8, -PI / 2, { style: 'vine', skin: 'gristle' }),
    // the spout: hiccups that throw you up to the blowhole, and the gulp that swallows you back to the mouth
    pad(-2, 8, -12, [3, 26, -13], 'geyser', { r: 1.3, h: 4, every: 3.2 }),
    { k: 'door', a: [8, 26, -14], ayaw: -PI / 2, b: [36, 8, 32], byaw: -PI / 2, oneWay: true, shortcut: true },
    // peristalsis: the floors of the stomach and the shore swell and sink
    O(-35.2, -6, 12.6, 2.2, { skin: 'soft', heave: soft }), O(-18, -6, 16, 2.2, { skin: 'soft', heave: { ...soft, phase: 2.5 } }), O(-2, 0, 30, 2, { skin: 'soft', heave: soft }),
    BK(0, 6.6, 10, -4, .8, 4.6, { skin: 'throat', cycle: { open: 3.6, shut: 2.2, phase: 2.2 } }),
    // the swell that lifts you to the shelf
    D(-36.2, -6, 8, 3, 3.6, { skin: 'soft', heave: { amp: 4, period: 8 }, open: true }),
    // behind the valve: one holds the plate (alone it stays open a few seconds)
    RM(40.4, 4, 6, 7, 7, { h: 4, roof: 'flat', floor: false, skin: 'throat', doors: [{ side: 'w', at: 0, w: 3, id: 'valve', when: { flag: 'valve' } }] }),
    // swallowed things that stand on the floors, clear of the calm middles
    HB(15.2, 0, 27, 1.4, 3, 1.4), HB(-3.4, 0, 32, 1.6, 2.4, 1.2), HB(-34.4, -6, 2, 1.4, 2.6, 1.4), HB(-15.6, 8, -16, 1.2, 2, 2.4), HB(4, 8, -28, 1.2, 1.2, 3),
    HB(35.5, 4, -.4, 2.2, 1.2, 1), HB(35.5, 4, 11.5, 1.5, 2.4, 2.4)
  ];

  function art(a) {
    const flesh = ['#8a2c48', '#a03a58', '#7a2440', '#b04a68'], bone = '#f0e0c8', bone2 = '#d8c4a8', gum = '#c85a78', wood = '#8a5a34', pink = ['#e8849c', '#d86c88', '#f098ac'];
    const roofAt = (x, y, z) => { const c = landOf(MAP_BELLY).ceiling(x, z, y + 1.5); return Number.isFinite(c) ? c : y + 8; };
    // folds of meat, veins and glowing pustules down every wall
    walls(MAP_BELLY, 2.6, (x, y, z, dx, dz, h, n) => {
      const q = (n * 7) % 23;
      if (q < 6) a.box(x - dx * .05, y + .5 + q % 3, z - dz * .05, dx ? .3 : 1.04, .5 + (q % 2) * .5, dz ? .3 : 1.04, flesh[n % 4], 'scale');
      else if (q === 7) { a.glow(x - dx * .1, y + 1.6 + (n % 3), z - dz * .1, dx ? .16 : .5, .5, dz ? .16 : .5, '#c8ff7a'); a.box(x - dx * .06, y + 1.6 + (n % 3), z - dz * .06, dx ? .1 : .76, .76, dz ? .1 : .76, '#5a8a3a', 'scale'); }
      else if (q === 11) for (let i = 0; i < 4; i++) a.box(x - dx * .06 + (dx ? 0 : (i % 2) * .2), y + .6 + i * .9, z - dz * .06 + (dz ? 0 : (i % 2) * .2), dx ? .1 : .18, 1, dz ? .1 : .18, '#c85a9a', 'plain');
      else if (q === 13 && h > 4) a.box(x - dx * .2, y + .1, z - dz * .2, .7, .34, .7, gum, 'scale', 0, n, 0);
    });
    // glow sacs hanging from the vaults and lamp-bright warts along the floor's edge
    const sacs = [[30, 39], [34, 31], [2, 20], [12, 28], [8, 18], [-30, 2], [-19, 3], [-33, 12], [-20, 14], [-13, -13], [2, -13], [-14, -27], [1, -28], [17, -23], [27, -23], [27, 2], [33, 11], [-37, -27], [-8, 6], [-21, -9], [-20, 8]];
    sacs.forEach(([x, z], i) => {
      const cells = landOf(MAP_BELLY).col(x, z), f = cells?.find(c => c.walk && c.y < 34);
      if (!f) return;
      const top = roofAt(x, f.y, z), y = Math.max(f.y + 3.6, top - 2.4), col = ['#c8ff7a', '#ffd86a', '#7affe0', '#ff9ad8'][i % 4];
      a.box(x, (top + y) / 2 + .3, z, .14, Math.max(.2, top - y - .4), .14, '#e8b0c0', 'cloth');
      a.glow(x, y, z, .7, .9, .7, col, 0, .78, 0); a.box(x, y + .55, z, .86, .24, .86, gum, 'scale'); a.sparkle(x, y - .4, z, 1, [col, '#ffffff'], 1.5, -.4);
    });
    walls(MAP_BELLY, 2.6, (x, y, z, dx, dz, h, n) => {
      if (n % 19 === 3) { a.glow(x - dx * .16, y + .32, z - dz * .16, .34, .34, .34, n % 2 ? '#7affe0' : '#ffd86a', 0, .78, 0); a.box(x - dx * .1, y + .1, z - dz * .1, .6, .2, .6, '#e8849c', 'scale'); }
      if (n % 7 === 2 && h > 3.5) a.box(x - dx * .06, y + 2.9, z - dz * .06, dx ? .16 : 1.05, .34, dz ? .16 : 1.05, '#ff9ab0', 'scale');
    });
    // bumps and slick patches underfoot
    for (let i = 0; i < 520; i++) {
      const x = a.rr(-43, 43), z = a.rr(-43, 43), cells = landOf(MAP_BELLY).col(x, z);
      for (const c of cells ?? []) if (c.walk && c.y < 34 && c.gx === 0 && c.gz === 0 && i % 2) a.box(x, c.y + .02, z, a.rr(.2, .8), .03 + (i % 3) * .01, a.rr(.2, .7), pink[i % 3], 'scale', 0, a.rr(0, 3), 0);
    }
    const vein = (x, y, z, ang, len, col, w) => { let px = x, pz = z, t = ang; for (let i = 0; i < len; i++) { a.box(px, y + .006 + (i % 3) * .001, pz, w, .012, 1.05, col, 'plain', 0, t, 0); px += Math.sin(t) * .95; pz += Math.cos(t) * .95; t += Math.sin(i * 2.3 + ang * 5) * .5; w *= .93; } };
    for (let k = 0; k < 7; k++) vein(6, 0, 24, k * .9 + .3, 8, '#d8607c', .46);
    for (const r of [2.2, 4.2, 6.2, 8]) hoop(a.box, -26, -5.98, 8, r, 30, .012, .4, '#a8506a', 'plain', i => (i + Math.round(r)) % 7 === 0);
    for (let z = -25; z <= -11; z += 2.2) { a.box(-6, 8.02, z, 2, .014, 1.3, '#c8b094', 'bone'); for (const e of [-1, 1]) { a.box(-6 + e * 2.6, 8.022, z + .3, 2.8, .012, .55, '#b89c80', 'bone', 0, -e * .25, 0); a.box(-6 + e * 5.2, 8.018, z + 1, 2.4, .012, .45, '#b89c80', 'bone', 0, -e * .6, 0); } }
    for (let k = -2; k <= 2; k++) vein(22 + k * 1.4, 18, -23.6, k * .42, 9, '#ffb04a', .34);
    // THE RIB VAULT over the cage and the blowhole: pale ribs that climb the walls and meet overhead
    const rib = (x0, x1, z, y, top) => { for (const s of [-1, 1]) { const from = s < 0 ? x0 : x1, mid = (x0 + x1) / 2; let px = from, py = y; for (let i = 1; i <= 8; i++) { const u = i / 8, x = from + (mid - from) * (1 - Math.cos(u * PI / 2)), yy = y + (top - y) * Math.sin(u * PI / 2); const ddx = x - px, ddy = yy - py; a.box((x + px) / 2, (yy + py) / 2, z, .9 - u * .3, Math.hypot(ddx, ddy) + .2, .8 - u * .2, i % 3 ? bone : bone2, 'bone', 0, 0, -Math.atan2(ddx, ddy)); px = x; py = yy; } } };
    for (const z of [-27.5, -22, -16, -10]) rib(-16.6, 5.6, z, 8, 18.2);
    for (const z of [-17, -11]) rib(-2.6, 8.6, z, 26, 32.4);
    a.box(-5.5, 18.1, -18.5, 1.4, 1, 21, bone2, 'bone');
    // rings of muscle arching over the throat, the gut, the climbing ways
    const rings = (pts, step, w, col, col2, glow, r = 2.5) => along(pts, w, step, (x, y, z, yaw, i) => {
      const f = at(a, x, y, z, yaw), top = Math.min(4.6, roofAt(x, y, z) - y - .3);
      for (const s of [-1, 1]) f.box(s * r, 1.4, 0, .5, 2.8, .66, i % 2 ? col : col2, 'scale');
      for (let q = 0; q <= 6; q++) { const t = q / 6 * PI; f.box(-Math.cos(t) * r, 2.6 + Math.sin(t) * (top - 2.6), 0, r * .56, .42, .6, q % 2 ? col2 : col, 'scale', 0, 0, (PI / 2 - t) * .55); }
      if (i % 2 === glow) f.glow(0, top - .1, 0, .5, .2, .5, '#c8ff7a');
    });
    rings(GULLET, 4.2, 4.8, '#b04a68', '#c85a78', 1);
    rings(GUT, 3.6, 4.6, '#e8849c', '#c85a78', 0, 2.4);
    rings(LUNG, 5, 4.4, '#e8c8b0', '#c89888', 1, 2.3);
    rings(SPINE, 4, 4.4, bone, bone2, 0, 2.3);
    // the backbone's knobs beside the long climb
    along(SPINE, 4.4, 3, (x, y, z, yaw, i) => { const f = at(a, x, y, z, yaw); for (const s of [-1, 1]) f.box(s * 2.05, .2, 0, .5, .4, .7, i % 2 ? bone : bone2, 'bone', 0, 0, s * .4); });
    // THE MOUTH: rows of teeth along the lips, the uvula, the tongue's groove
    for (let i = 0; i < 4; i++) {
      const x = 24.4 + i * 4.4;
      for (const up of [1, -1]) { const h = 2.6 - Math.abs(i - 1.5) * .4, y = up > 0 ? 8 : 18; for (let q = 0; q < 4; q++) a.box(x, y + up * (h * (q + .5) / 3.2), 42.6, 2.6 - q * .65, h / 3.1, 1.4 - q * .3, q % 2 ? '#f4e4cc' : '#fff6e4', 'bone'); a.box(x, y + up * .1, 42.8, 3.2, .9, 1.8, gum, 'scale'); }
    }
    for (let z = 29; z <= 40; z += 1.2) a.box(30, 8.02, z, .34, .014, 1, '#a8305a');
    for (let i = 0; i < 40; i++) a.box(a.rr(26.4, 33.6), 8.024 + (i % 3) * .002, a.rr(29, 41), .26, .016, .26, '#ffb0c4');
    const uvula = a.group(30, 18, 41, b => { b.box(0, -1.6, 0, .7, 3.2, .7, '#c84a70', 'scale'); orb(b.box.bind(b), 0, -3.6, 0, .9, '#d85a80', 'scale'); });
    a.anim((dt, t) => uvula.rotation.z = Math.sin(t * 1.3) * .14);
    // THE LUNGS: two breathing sacs on the walls of the heart's room
    const lung = (x, y, z, s, ph) => {
      const g = a.group(x, y, z, b => { for (const [dx, dy, dz, r] of [[0, 0, 0, 1.9], [0, 2.2, -.3, 1.4], [0, -1.9, .4, 1.5]]) orb(b.box.bind(b), dx * s, dy, dz, r, '#d87890', 'scale'); for (let i = 0; i < 5; i++) b.box(-s * 1.9, -2 + i * 1.1, Math.sin(i * 1.7), .2, 1, .26, '#7a58c8', 'plain', Math.sin(i) * .7, 0, 0); });
      a.anim((dt, t) => { const k = 1 + Math.sin(t * .9 + ph) * .08; g.scale.set(k, 1 + Math.sin(t * .9 + ph) * .05, k); });
    };
    lung(14.4, 23, -22, -1, 0); lung(30.6, 23, -21, 1, 1.6);
    // THE HEART, lit from inside, beating above the chamber
    const HXx = 22, HY = 25, HZ = -25;
    const heart = a.group(HXx, HY, HZ, (b0, l0) => {
      const o = orb, f = (x, y, z, w, h, d, c, k, rx = 0, ry = 0, rz = 0) => b0.box(x * .5, y * .5, z * .5, w * .5, h * .5, d * .5, c, k, rx, ry, rz), g = (x, y, z, w, h, d, c) => l0.box(x * .5, y * .5, z * .5, w * .5, h * .5, d * .5, c);
      o(f, -2.6, 1.8, 0, 3.6, '#e8486a', 'scale'); o(f, 2.6, 1.8, 0, 3.6, '#d83a60', 'scale'); o(f, 0, -1.6, 0, 3.9, '#e04468', 'scale'); o(f, 0, -5, 0, 2, '#c83058', 'scale');
      for (const [x, y, w, h] of [[-1.6, .6, .5, 4.6], [.9, -1.8, .5, 5], [2.8, 2.2, .45, 3.2], [-3.4, 2.6, .45, 2.6], [0, 1.6, 3.8, .45], [-1.4, -3.4, 2.6, .4]]) g(x, y, 4.55, w, h, .25, '#ffc86a');
      f(-2, 7, 0, 1.8, 5, 1.8, '#a8284a', 'scale', 0, 0, .3); f(2.4, 7.2, 0, 1.6, 6, 1.6, '#7a58c8', 'scale', 0, 0, -.35); f(.2, 6.6, -1, 1.7, 4, 1.7, '#4a7ac8', 'scale');
    });
    a.anim((dt, t) => { const q = (t * 1.15) % 1, k = q < .12 ? Math.sin(q / .12 * PI) * .13 : q > .2 && q < .32 ? Math.sin((q - .2) / .12 * PI) * .09 : 0; heart.scale.set(1 + k, 1 + k * .7, 1 + k); });
    for (const [x, y, z] of [[15, 29, -27], [29, 29, -27], [22, 29, -19]]) strand(a.box, [HXx, HY + 2, HZ], [x, y, z], .6, 8, '#a8284a', .4, 'scale');
    a.sparkle(HXx, HY, HZ + 3, 2.6, ['#ffd86a', '#ff8aa0'], 6, .5);
    // THE WRECK: a boat's ribs and mast round the planks, with a sail, ginger and a hammock
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = .6 + i * 2.6; a.box(30 + s * 6.6, 5.4, z, .4, 3, .5, i % 2 ? wood : '#6a4224', 'wood', 0, 0, -s * .3); a.box(30 + s * 7.2, 7.4, z, .4, 1.6, .5, wood, 'wood', 0, 0, -s * .05); }
    a.box(35.5, 8.6, 11.5, .4, 9.2, .4, wood, 'wood'); a.box(35.5, 11.6, 11.5, .24, .24, 4.6, wood, 'wood'); a.box(35.6, 9.6, 11.5, .1, 3.8, 4, '#e8dcc0', 'cloth'); a.box(35.68, 10, 12.4, .06, 1.2, 1.1, '#c84a4a', 'cloth');
    for (let i = 0; i < 4; i++) { a.box(34 + i * .4, 4.25, .5, .4, .5, .4, '#e0b870', 'bark', 0, i, .5); a.box(34.1 + i * .4, 4.6, .6, .6, .26, .3, '#d8a860', 'bark', .4, i * 2, 0); }
    // a lamp on a giant fork stuck in the shore
    { const x = -3.4, z = 32; a.box(x, 1.5, z, .5, 7, .5, '#c8ccd8', 'metal', 0, 0, .14); a.box(x - .52, 5.2, z, 2.2, .5, .5, '#c8ccd8', 'metal', 0, 0, .14); for (const s of [-1, 0, 1]) a.box(x - .66 + s * .8, 6.3 + s * .1, z, .3, 2, .3, '#dfe4f0', 'metal', 0, 0, .14);
      a.box(x - .3, 4, z - .7, .08, 1.1, .08, '#5a4a3a'); a.glow(x - .3, 3.1, z - .7, .46, .6, .46, '#ffd86a'); }
    // the gullet shore: a swallowed anchor, a heap of casks, the captain's half of a boat
    { const x = 15.2, z = 27; a.box(x, 1.7, z, .45, 3.4, .45, '#8a8ea0', 'metal', 0, 0, .12); a.box(x - .15, 2.9, z, 2.2, .4, .4, '#8a8ea0', 'metal', 0, 0, .12); a.box(x + .2, .3, z, .5, .5, 3, '#8a8ea0', 'metal'); for (const e of [-1, 1]) a.box(x + .2, .8, z + e * 1.5, .5, 1.2, .5, '#a8acbc', 'metal', -e * .4, 0, 0); hoop(a.box, x - .28, 3.8, z, .55, 10, .2, .2, '#c8a85a', 'metal'); }
    for (const [x, y, z] of [[13, 0, 32.4], [14.2, 0, 32.2], [13.6, 1, 32.3]]) { octa(a.box, x, z, y, y + 1, .52, wood, 'wood'); hoop(a.box, x, y + .25, z, .55, 10, .12, .1, '#4a4c60', 'metal'); hoop(a.box, x, y + .75, z, .55, 10, .12, .1, '#4a4c60', 'metal'); }
    // what the stomach is still working on: a boot, a ship's wheel and a church bell
    { a.box(-28, -4.6, 19, 2.4, 3, 2.2, '#6a4224', 'cloth', 0, .5, .25); a.box(-26.8, -5.6, 19.2, 3.8, 1, 2.3, '#54341c', 'cloth', 0, .5, .25);
      for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.box(-15.2 + Math.sin(t) * 1.8, -3.4 + Math.cos(t) * 1.8, 6, 1, .36, .36, wood, 'wood', 0, PI / 2, -t); }
      a.box(-30, -5, -2.4, 2.6, 2.2, 2.6, '#c8a85a', 'metal', .3, 0, .4); a.box(-29.4, -5.8, -2.2, 3.2, .6, 3.2, '#a88838', 'metal', .3, 0, .4); }
    for (const [x, z] of [[-35.6, 13], [-30, 17.4], [-18.4, 3]]) { orb(a.box, x, -5.5, z, .7, '#d8a0b0', 'scale'); a.glow(x, -4.7, z, .6, .2, .6, '#d8ff8a'); a.sparkle(x, -4.4, z, .8, ['#d8ff8a', '#ffffff'], 1.2, .9); }
    // old egg sacs stuck in the cage, arteries bowing by the heart
    for (const [x, z, n] of [[-15.6, -16, 4], [4, -28, 3]]) for (let i = 0; i < n; i++) { const q = x + (i % 2) * .3 - .15, w = z + (i - n / 2) * .7; orb(a.box, q, 8.5 + (i % 2) * .5, w, .5, '#e8d8a0', 'scale'); a.glow(q, 8.5 + (i % 2) * .5, w + .52, .24, .24, .04, '#d8ff8a'); }
    // the gristle nets slung over the two gulfs, and acid boiling at the bottom of them
    for (const [p, q] of [[[25.4, 12, 14], [36.6, 12, 26]], [[25.4, 10, 25], [36.6, 11, 15]]]) strand(a.box, p, q, 1.6, 12, '#e0b0b8', .14, 'cloth', (x, y, z, i) => { if (i % 2) a.box(x, y - .8, z, .08, 1.6, .08, '#e0b0b8', 'cloth'); });
    for (const [x0, z0, x1, z1, y] of [[25.5, 13.5, 36.5, 26.5, -3], [-38.5, -18, -28.5, -2, -10.6]]) for (let i = 0; i < 26; i++) { const x = a.rr(x0, x1), z = a.rr(z0, z1), s = a.rr(.3, .9); a.box(x, y + s * .3, z, s, s * .7, s, '#a8e838', 'plain', 0, a.rr(0, 3), 0); a.glow(x, y + s * .7, z, s * .4, .08, s * .4, '#f0ffc0'); if (i % 5 === 0) a.smoke(x, y + .4, z, ['#b8ff4a', '#e8ffb0'], 1.2); }
    // ceiling strings that drip
    for (const [x, y, z] of [[6, 10.6, 22], [-26, 6, 8], [-6, 17.6, -20], [30, 13.4, 6], [31, 14.6, 20]]) { a.box(x, y - .6, z, .14, 1.6, .14, '#e8b0c0', 'cloth'); a.glow(x, y - 1.5, z, .26, .34, .26, '#c8ff7a'); a.drip(x, y - 1.7, z, ['#c8ff7a']); }
  }

  return MAP_BELLY = finish({
    id: 'leviathan', name: 'Belly of the Leviathan', line: 'Something this big can still get a stomach ache.', cast: 'leviathan',
    theme: { sky: ['#1a0610', '#7a2440'], fog: [48, 140], sun: '#ffd0c0', light: [1, .9, .9], air: ['#ffb0c0', '#c8ff7a'], abyss: { type: 'lava', colors: ['#2a3a14', '#7ab828', '#d8ff6a'] } },
    floorY: -17, land, feel: 'enclosed',
    palette: { top: '#c86880', side: '#8a2c48', under: '#54142c', trim: '#ffb8c8', pattern: 'scale' },
    skins: {
      tongue: { top: '#e8708e', side: '#b0405e', under: '#7a2440', trim: '#ffc0d0', pattern: 'cloth' },
      flesh: { top: '#b85a74', side: '#8a2c48', under: '#54142c', trim: '#e898ac', pattern: 'stone' },
      belly: { top: '#c87890', side: '#8a3450', under: '#54142c', trim: '#f0a8bc', pattern: 'stone' },
      soft: { top: '#f09ab0', side: '#c0506e', under: '#7a2440', trim: '#ffd8e0', pattern: 'scale' },
      gut: { top: '#f4b0b8', side: '#d86c88', under: '#8a3450', trim: '#ffe0e4', pattern: 'cloth' },
      bone: { top: '#eaddc4', side: '#c0a88c', under: '#8a7058', trim: '#fff8e8', pattern: 'bone' },
      heartrock: { top: '#a84468', side: '#7a2450', under: '#4a1230', trim: '#ffc86a', pattern: 'scale' },
      deckwood: { top: '#b08050', side: '#7a5230', under: '#54361e', trim: '#e8c890', pattern: 'wood' },
      gristle: { top: '#e8c8b0', side: '#b08070', under: '#7a5050', trim: '#fff0e0', pattern: 'wood' },
      meat: { top: '#8a2c4c', side: '#c04868', under: '#7a1c3c', trim: '#ff9ab0', pattern: 'scale' },
      bile: { top: '#98b840', side: '#c04868', under: '#7a1c3c', trim: '#e8ff8a', pattern: 'scale' },
      acid: { top: '#5a7a2a', side: '#6a3a40', under: '#3a2018', trim: '#c8ff7a', pattern: 'stone' },
      throat: { top: '#8a2c50', side: '#6a1c3c', under: '#3a0c20', trim: '#e86888', pattern: 'scale' }
    },
    start: [30.5, 8, 35], exit: [3, 26, -15.5],
    sites: {
      a: site(6, 0, 24, 18, 14), b: site(-26, -6, 8, 16, 16), c: site(-6, 8, -18, 18, 16), top: site(22, 18, -18, 10, 10), lm: site(22, 18, -22, 3, 3),
      hide: site(-34, -8, -24, 6, 6), npc: site(27.4, 8, 36, 2, 2), s0: site(30, 8, 29, 1, 1), s1: site(30, 4, 11.6, 1, 1)
    },
    graph: 'a+b > c > top',
    gates: [
      gate('g1', 4.2, 8, -7.6, 5.8, 0, ['a', 'b']),
      gate('g2', -18, 8, -14.2, 4.8, PI / 2, ['a', 'b']),
      gate('g3', -21, -8, -24, 4.2, PI / 2, ['a', 'b']),
      gate('g4', 28, 18, -24.6, 4.6, -.56, ['c']),
      gate('g5', 9.6, 10.3, -23.3, 5.6, 2.45, ['c']),
      gate('g6', 11.2, 21, -10.4, 5.8, -.46, ['c'])
    ],
    marks: { gate_in: [31, 8, 40, PI], gate_out: [3, 26, -18.2, 0], centre: [-6, 8, -18] },
    pieces,
    flags: ['valve'],
    switches: [{ flag: 'valve', k: 'plate', at: [27, 4, 1.6], mode: 'hold' }],
    volumes: [
      { k: 'veil', x: -34, y: -8, z: -24, w: 12, h: 6.4, d: 11 }, { k: 'veil', x: 34, y: 18, z: -16, w: 6, h: 4, d: 4 },
      { k: 'water', id: 'acid', x: 31, z: 20, w: 12, d: 17.6, bed: -5, levels: [-3], kind: 'honey', deep: 'reset' },
      { k: 'water', id: 'bile', x: -32, z: -10, w: 14, d: 18, bed: -12, levels: [-10.6], kind: 'honey', deep: 'reset' }
    ],
    lights: [{ at: [6, 3, 24], r: 10 }, { at: [-26, -3, 8], r: 11 }, { at: [-6, 11, -18], r: 11 }, { at: [22, 21, -18], r: 10 }, { at: [30, 7, 6], r: 9 }, { at: [3, 29, -14], r: 8 }, { at: [30, 11, 35], r: 9 }],
    zones: [cam(30, 8, 36, 4.5, { pitch: .5, dist: 8 }), cam(22, 18, -20, 5, { pitch: .48, dist: 8.4 }), cam(31, 6, 20, 6, { pitch: .62, dist: 8 })],
    checkpoints: [[30.5, 8, 35], [6, 0, 24], [-26, -6, 8], [-6, 8, -18], [22, 18, -18], [30, 4, 6], [3, 26, -14], [-34, -8, -24]],
    secrets: [[36, 18, -16], [-41.6, -2, 8], [42, 4, 6]],
    chests: [[11.4, 0, 30], [-31, -6, 14.5], [25.8, 4, 10.4], [-37.4, -8, -27]],
    find: { id: 'leviathan_post', name: 'The Swallowed Post Sack', at: [11, 0, 27], r: 2, v: 'CARRY', p: { to: [32.6, 4, 9.4], thing: 'one letter' } },
    props: ['swallowed boat halves', 'a lamp on a fork', 'breathing lungs', 'a swallowed boot and ship wheel', 'gristle nets', 'sailor hammock'],
    mechanic: { id: 'peristalsis', family: 'heave' },
    art
  });
})();

/* =====================================================================================================
   44. hoard: a domed, dark dragon cavern. A mountain of coin in the middle of it with the nest on top,
   gold tunnels underneath, ledges and platters round the walls, and the crown peak behind.
   ===================================================================================================== */
let MAP_HOARD;
const hoard = (() => {
  const slide = (x, z, s = 1.8) => ({ skin: 'coins', belt: { v: [x * s, z * s] } });
  // the two ways to the crown: along the sleeping dragon's tail, or round the back of the peak
  const TAIL = [[-2, 18, -22], [-1, 18, -25.5], [3.8, 23, -39.6], [18.6, 28, -40.4], [19, 28, -33]];
  const LEDGE = [[30, 10, -9], [30, 10, -13], [40, 17, -27], [37, 23, -40], [25.5, 28, -33.6], [23, 28, -31]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -11, y: 0, seed: 44, skin: 'cave', rock: 'cavern',
    ops: [
      // the walls of the cavern, ragged, and the buttresses of rock that stand out from them
      raise(R4(-44, -44, -41, 44), 40), raise(R4(43, -44, 44, 44), 40), raise(R4(-41, -44, 43, -43), 40), raise(R4(-41, 42, 43, 44), 40),
      raise(POLY([[-41, -43], [-26, -43], [-33, -34], [-41, -26]], .5), 40), raise(POLY([[-41, 24], [-36, 28], [-35, 43], [-41, 43]], .5), 40),
      raise(POLY([[43, 8], [38, 12], [43, 24]], .5), 40), raise(POLY([[-24, 43], [-16, 37], [-6, 43]], .5), 40), raise(POLY([[14, 43], [21, 38], [28, 43]], .5), 40),
      raise(POLY([[30.5, -11], [43, -11], [43, -43], [32, -43], [37, -40], [39.6, -27], [31, -14]]), 40),
      raise(R4(21, -43, 34, -36), 40),
      // the coin mountain and the crown peak
      { op: 'mount', at: [-8, -14], r: 18, y: 17, r1: 11.4, crag: .45, rough: .3 }, { op: 'mount', at: [20, -30], r: 10, y: 22, r1: 6, crag: .4, rough: .3 },
      paint(AT(-8, -14, 16.8), { walk: false }), paint(AT(20, -30, 9.4), { walk: false }),
      level(AT(-8, -14, 11), 18), paint(AT(-8, -14, 11), { skin: 'coins' }),                       // C: the nest
      level(AT(-8, -25, 4.6), 18),                                                                 // where her body lies
      level(AT(20, -30, 5.8), 28), paint(AT(20, -30, 5.8), { skin: 'crown' }),                     // T: the crown peak
      level(R4(-37.9, 1, -15, 25), 10), paint(R4(-37.9, 1, -15, 25), { skin: 'marble' }),              // B: the great platter
      raise(R4(-30, -13.4, -14.5, 2.4), 10), level(R4(-30, 2, -21, 6), 10),
      level(R4(22, -11, 34, 4.4), 10), level(R4(33, -11, 43, -1), 10), paint(R4(22, -11, 43, 4.4), { skin: 'marble' }),   // K: the cart gallery
      level(R4(-36, -19, -28.4, -8), 14), paint(R4(-36, -19, -28.4, -8), { skin: 'planks' }),          // X: the carters' door
      level(R4(29, 25, 41, 39), 8),                                                                // S: the thief's hole
      level(R4(-34, 37.4, -28, 42), 4), paint(R4(-34, 37.4, -28, 42), { skin: 'planks' }),
      paint(AT(10, 24, 10.5, .7), { skin: 'coins' }), paint(AT(1, 5, 10, 1), { skin: 'coins' }),
      // the ways up
      trail([[29, 8, 32], [20, 4, 36], [11, 0, 33]], 4.6, { skin: 'planks' }),
      trail([[27, 10, 1], [25.6, 6, 11], [20, 2, 17], [17, 0, 20]], 4.4, { skin: 'marble' }),
      trail([[3, 0, 30], [-6, 3, 33], [-18, 7, 30], [-22, 10, 21]], 4.6, { skin: 'marble' }),
      trail([[-24, 10, 3.6], [-23, 13.5, -6], [-20, 16, -11], [-16, 18, -11]], 4.2, { skin: 'coins' }),
      trail([[-16, 18, -18], [-21, 16, -17], [-28, 14, -14]], 4, { skin: 'planks' }),
      trail([[-30, 14, -10], [-32, 12, -1], [-30, 10, 7]], 4.2, { skin: 'planks' }),
      trail([[-13, 18, -22], [-16.4, 18, -27], [-16.4, 18, -31]], 3.6, { skin: 'coins' }),
      trail(TAIL, 3.8, { skin: 'wyrm' }), trail(LEDGE, 3.8, { skin: 'coins' }),
      // the gold tunnel and the chamber under the mountain's foot
      chamber(R4(-9, 0, 1, 9.6), -6, 5, { skin: 'tunnel', rough: 0, under: 'flat' }),
      tunnel([[9, 0, 15], [9, -6, 3], [9, -6, 1.6], [1, -6, 2]], 4, 5, { skin: 'cave', rough: 0, under: 'flat' }),
      tunnel([[-9, -6, 4], [-13.5, -6, 4]], 3.6, 4.6, { skin: 'tunnel', rough: 0, under: 'flat' }),
      chamber(R4(-15, 2.5, -11.6, 6), -6, 8, { skin: 'tunnel', rough: 0, under: 'flat' }),
      { op: 'roof', shape: R4(-42, -43, 43, 42), y: 36, thick: 5, under: 'flat' }
    ]
  };
  const pieces = [
    // the chain walk from the thief's hole to the cart gallery (s0, s1)
    BR([34, 8, 25.4], [30, 10, 4], 2.8, { skin: 'chain', sag: .4 }),
    // the sliding coins up to the nest
    RP([22, 10, -8], [13, 14, -5], 3.6, slide(.95, -.31)), D(11.5, 14, -5, 3, 4, { skin: 'marble', open: true }), RP([10, 14, -5], [1.6, 18, -11.6], 3.6, { flatB: 1.6, ...slide(.79, .61) }),
    // other ways up: the chest lift, the chains up the platter, the thief's long rope
    LF(20.6, 0, -3.4, 3, 3, [0, 10, 0], { skin: 'coins', open: true }),
    climb([-15, 12], [-15, 16], 0, 10, PI / 2, 'rock'),
    LD(-14.6, 4.4, -6, 10, PI / 2, { style: 'rope', skin: 'planks' }),
    // the ways back down
    ZP([22, 28, -24.8], [33, 8, 27]),
    ZP([2.8, 18, -13.6], [13, 0, 17]),
    // the coin chute down to the ledge: surf down, walk hard to get back
    RP([-31, 10, 24.6], [-31, 4, 38], 3.2, slide(0, 1, 2)),
    // secret in the strongroom: somebody stands on the plate
    RM(39, 10, -6, 7, 7, { h: 4, roof: 'flat', floor: false, skin: 'tunnel', doors: [{ side: 'w', at: 0, w: 3, id: 'strong', when: { flag: 'strong' } }] }),
    // treasure that stands about, clear of the calm middles
    HB(20.5, 0, 28, 2, 3.6, 2), HB(-3.5, 0, 18, 1.6, 1.6, 1.4), HB(2.2, 0, 18.4, 3, 3, 1.8), HB(-39.4, 0, 14, .8, 4, 3), HB(-11, 18, -24, 6, 3.4, 3), HB(-15.4, 18, -7, 1.6, 1.4, 1.4),
    // the palisade beside the last gate runs out to the edge: no hopping round the end of the doors
    { k: 'wall', a: [-3.4, 17.6, -26.9], b: [-8.8, 17.6, -28.1], h: 4, t: .7, skin: 'planks' },
    // and its spur out over the drop, so nobody leaps the gap from the thief's back ledge to the strip behind it
    { k: 'wall', a: [-10.4, 15.4, -28.6], b: [-10.8, 15.4, -33], h: 6.2, t: .7, skin: 'planks' },
    // great stalagmites of gold-veined rock
    ...[[-33, -4], [36, 17], [10, -4], [-12, 26], [26, 18], [-38, 0], [34, -34], [4, -24]].map(([x, z]) => BK(x, 0, 14, z, 2.6, 2.6, { skin: 'cavern' }))
  ];

  function art(a) {
    const gold = ['#e8b020', '#d89a18', '#f4c838', '#c88a10'], bright = '#fff0a0', gems = ['#ff5a8a', '#5ad8ff', '#8aff8a', '#c88aff'];
    const red = '#b8323a', redD = '#8a1e2c', horn = '#f0e0c0';
    const heap = (x, z, y0, y1, r0, r1, n = 40, layers = 7, f = a.box) => {
      for (let i = 0; i < layers; i++) { const u0 = i / layers, u1 = (i + 1) / layers; octa(f, x, z, y0 + (y1 - y0) * u0, y0 + (y1 - y0) * u1, r0 + (r1 - r0) * u0, gold[i % 4], 'sand'); }
      for (let i = 0; i < n; i++) {
        const u = a.R(), t = a.R() * TAU, r = (r0 + (r1 - r0) * u) * .98, y = y0 + (y1 - y0) * u;
        if (i % 11 === 0) a.glow(x + Math.sin(t) * r, y + .2, z + Math.cos(t) * r, .34, .34, .34, gems[i % 4], .6, t, .6);
        else f(x + Math.sin(t) * r, y, z + Math.cos(t) * r, .7, .14, .7, i % 3 ? '#ffd84a' : bright, 'metal', Math.cos(t) * .5, t, -Math.sin(t) * .5);
      }
    };
    // THE MOUNTAIN IS MONEY: every slope of it sheathed in coin, and coin strewn over the floors
    const L_ = landOf(MAP_HOARD);
    let n = 0;
    for (const q of L_.solids) {
      if (q.y > 30 || q.layer) continue;
      n++;
      const near = Math.hypot(q.x + 8, q.z + 14) < 18.5 || Math.hypot(q.x - 20, q.z + 30) < 10.5, y = (q.t[0] + q.t[1] + q.t[2] + q.t[3]) / 4;
      if (near && !q.walk) {
        if (n % 2) continue;
        const tx = -Math.atan2(q.gz, 1), tz = Math.atan2(q.gx, 1);
        a.box(q.x, y + .02, q.z, Math.min(1.8, Math.hypot(1, q.gx)), .12, Math.min(1.8, Math.hypot(1, q.gz)), gold[n % 4], 'sand', tx, 0, tz);
        if (n % 6 === 0) a.box(q.x + .2, y + .14, q.z - .1, .56, .1, .56, bright, 'metal', tx, n, tz);
        if (n % 37 === 0) a.glow(q.x, y + .3, q.z, .36, .36, .36, gems[n % 4], .6, n, .6);
      } else if (q.walk && q.gx === 0 && q.gz === 0 && y > -5 && (near && n % 2 === 0 || n % 17 === 0 || Math.hypot(q.x - 10, q.z - 24) < 10 && n % 3 === 0)) {
        a.box(q.x + (n % 5) * .12 - .24, y + .018 + (n % 3) * .002, q.z + (n % 7) * .08 - .24, .42, .014, .42, n % 3 ? '#ffd84a' : bright, 'metal', 0, n, 0);
        if (n % 53 === 0) a.glow(q.x, y + .06, q.z, .2, .05, .2, gems[n % 4], 0, n, 0);
      }
    }
    a.sparkle(-8, 19, -6, 10, [bright, '#ffffff'], 9, .4); a.sparkle(10, 2, 26, 8, [bright], 4, .3); a.sparkle(-8, 22, -22, 7, [bright, '#ffffff'], 6, .5);
    // THE DRAGON, curled along the back of the summit, wings pitched like tents
    for (const [x, y, z, r] of [[-11, 18.6, -27, 2.4], [-9.4, 19.4, -28.6, 3.2], [-7, 19.4, -29, 3.4], [-5.4, 18.8, -28.4, 2.6]]) { a.box(x, y, z, r * 2, r * 1.5, r * 1.7, red, 'scale'); a.box(x, y + r * .72, z, r * 1.5, r * .5, r * 1.3, redD, 'scale'); a.box(x, y - r * .5, z + r * .7, r * 1.6, r * .7, r * .5, '#f0b050', 'scale'); }
    for (let i = 0; i < 9; i++) a.box(-12.4 + i * .9, 21.3 + Math.sin(i * .6) * 1.6, -28.4, .5, 1.3, .5, horn, 'bone', 0, 0, PI / 4);
    // her tail is the way up: fat coils under the floor and a ridge of spines down both sides
    along(TAIL, 3.4, 1.3, (x, y, z, yaw, i) => {
      const f = at(a, x, y, z, yaw), k = 1 - Math.min(.55, i * .018);
      f.box(0, .012 + (i % 2) * .004, 0, 2.6 * k, .016, 1.34, i % 2 ? red : '#a82c34', 'scale');
      for (const s of [-1, 1]) { f.box(s * 1.95, -.5, 0, .5, 1.1, 1.3, redD, 'scale'); f.box(s * 1.98, -1.5, 0, .4, 1, 1.3, i % 2 ? red : '#f0b050', 'scale'); if (i % 2) f.box(s * 1.98, .35, 0, .26, .85 * k + .2, .26, horn, 'bone', 0, 0, -s * .45); }
    });
    const head = a.group(-6.6, 18.2, -25.6, (b, l) => {
      b.box(0, .6, 0, 3.2, 2, 2.8, red, 'scale'); b.box(1.9, .3, .3, 2.2, 1.3, 2, red, 'scale'); b.box(2.8, .9, .9, .4, .3, .4, redD, 'scale'); b.box(2.8, .9, -.3, .4, .3, .4, redD, 'scale');
      for (let i = 0; i < 4; i++) b.box(1.2 + i * .55, -.42, 1.24, .2, .4, .12, horn, 'bone');
      for (const s of [-1, 1]) { b.box(-1, 2.2, s * .9, .5, 1.8, .5, horn, 'bone', s * .2, 0, .6); b.box(-1.9, 3.1, s * 1.1, .34, 1, .34, horn, 'bone', s * .3, 0, .9); }
      for (const s of [-1, 1]) { b.box(.5, 1.45, s * 1.42, 1, .2, .16, redD, 'scale', 0, 0, -.1); b.box(.5, 1.12, s * 1.42, .9, .12, .1, '#2a0a10'); }        // two shut eyes, one each side
    });
    const eye = a.group(-6.1, 19.32, -24.12, (b, l) => { for (const s of [1, -1]) { const z = s > 0 ? 0 : -2.96; l.box(0, 0, z, .8, .3, .06, '#ffe25a'); l.box(0, 0, z + s * .05, .16, .3, .04, '#3a0a10'); } });
    a.anim((dt, t) => { const k = 1 + Math.sin(t * 1.1) * .035; head.scale.set(1, k, 1); eye.visible = (t % 9) > 8.1; });
    for (const s of [-1, 1]) {                                                        // wings
      const bx = -9.6 + s * 2;
      for (let i = 0; i < 5; i++) {
        const tipx = bx + s * (2.2 + i * 1.3), tipy = 31 - i * i * .55, tipz = -31 - i * .5;
        strand(a.box, [bx, 21, -29], [tipx, tipy, tipz], -.8, 4, redD, .5 - i * .05, 'scale');
        for (let q = 1; q < 5; q++) { const u = q / 5; a.box(bx + (tipx - bx) * u + s * .7, 21 + (tipy - 21) * u - 1.6 * u, -29 + (tipz + 29) * u - .1, 1.9, (tipy - 19) * .2, .14, i % 2 ? '#d8564a' : '#c84440', 'cloth', 0, 0, -s * .3); }
      }
    }
    a.smoke(-3.2, 19, -24.8, ['#8a7a7a', '#c8b8b0'], 1.6);
    // goblets standing about like pillars, heaps and drifts of treasure
    const goblet = (x, z, y, r) => {
      octa(a.box, x, z, y, y + .4, r * .8, gold[1], 'metal'); octa(a.box, x, z, y + .4, y + r * 1.6, r * .24, gold[0], 'metal');
      octa(a.box, x, z, y + r * 1.6, y + r * 2.1, r * .6, gold[2], 'metal'); octa(a.box, x, z, y + r * 2.1, y + r * 2.7, r, gold[2], 'metal');
      hoop(a.box, x, y + r * 2.6, z, r + .1, 14, .2, .22, bright, 'metal'); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.glow(x + Math.sin(t) * (r + .02), y + r * 2.35, z + Math.cos(t) * (r + .02), .28, .36, .1, gems[i % 4], 0, t, PI / 4); }
    };
    for (const [x, z, r] of [[-38, 14, 2], [38, 30, 1.6], [-37, -16, 1.8], [-8, 39, 1.4], [6, -6, 1.1], [-40, 34, 1.2], [24, 34, 1], [-28, 33, .9]]) goblet(x, z, x === 24 || x === 38 ? (z > 25 && x > 29 ? 8 : 0) : 0, r);
    for (const [x, z, h, r] of [[20.5, 28, 3.4, 1.8], [-3.5, 18, 1.4, 1.2], [-38, 20, 4, 3], [-20, -36, 6, 5], [38, 24, 3, 2.6], [-36, -38, 8, 4], [12, -20, 3, 3], [30, -20, 2.4, 2.4], [-4, 40, 2, 2.4], [-26, -26, 5, 4], [8, 8, 1.2, 1.6]]) heap(x, z, groundAt(MAP_HOARD, x, z, 16) - (z === 28 ? 3.6 : .2), groundAt(MAP_HOARD, x, z, 16) + h - (z === 28 ? 3.6 : 0), r, r * .2, Math.round(10 + r * 6), 4);
    // the platter the thief's friends dine on: a silver rim and a painted blue ring
    hoop(a.box, -26, 10.014, 14, 7.2, 40, .016, .34, '#5a8ac8'); hoop(a.box, -26, 10.018, 14, 6, 36, .016, .16, '#c8a040', 'metal');
    // plate stacks
    const plates = (x, y, z, n, r) => { for (let i = 0; i < n; i++) { const w = r * (1 - (i % 3) * .04), ox = Math.sin(i * 2.1) * .07; octa(a.box, x + ox, z, y + i * .2, y + i * .2 + .12, w, '#f8f4ec', 'plain'); octa(a.box, x + ox, z, y + i * .2 + .12, y + i * .2 + .18, w * .8, i % 4 ? '#d8d0c4' : '#5a8ac8', 'plain'); } };
    for (const [x, z, n] of [[-33, 9.4, 9], [-32.4, 18.6, 12], [-19, 19, 6]]) plates(x, 10, z, n, .8);
    for (const [x, z, n] of [[-42, 12, 40], [-41, 17, 26], [40, 14, 34]]) plates(x, -12, z, n, 1.8);
    // a mirror-bright shield stood on the platter's rim
    { const x = -38.4, z = 14; for (const [w, h, c] of [[3.2, 3.6, '#c8a040'], [2.6, 3, '#d8dcea'], [1, 1.2, gems[0]]]) { a.box(x + (3.2 - w) * .1, 12.1, z, .3, h, w, c, 'metal'); a.box(x + (3.2 - w) * .1, 12.1, z, .28, h * .74, w * .74, c, 'metal', PI / 4, 0, 0); } }
    // a goblet fallen on the shore, pouring its coins out
    { const x = 17.6, z = 22; for (let i = 0; i < 6; i++) { const r = .5 + i * .2; a.box(x + 1.4 - i * .55, 1.3, z, .56, r * 2, r * 1.5, gold[2], 'metal'); a.box(x + 1.4 - i * .55, 1.3, z, .54, r * 1.5, r * 2, gold[2], 'metal'); } a.box(x + 2.2, 1.3, z, .4, 1.7, 1.7, gold[1], 'metal'); heap(x - 2.2, z, -.3, .34, 1.1, .5, 10, 2); }
    // the nest: a ring of her treasure behind, a standing crown and three great gems
    heap(-9, -22.8, 18, 20, 1.8, .4, 24, 4);
    for (const [x, y, z, c, s] of [[-10.2, 20.1, -22.4, gems[1], .42], [-8.8, 20.4, -22.7, gems[0], .6], [-7.8, 19.8, -22.2, gems[2], .34]]) { a.glow(x, y, z, s * .7, s, s * .7, c, 0, PI / 4, 0); a.glow(x, y, z, s, s * .6, s, c, 0, 0, 0); }
    // a goblet fallen on the shore, pouring its coins out
    { const x = 24, z = 36; for (let i = 0; i < 6; i++) { const r = .5 + i * .2; a.box(x + 1.4 - i * .55, 1.3, z, .56, r * 2, r * 1.5, gold[2], 'metal'); a.box(x + 1.4 - i * .55, 1.3, z, .54, r * 1.5, r * 2, gold[2], 'metal'); } a.box(x + 2.2, 1.3, z, .4, 1.7, 1.7, gold[1], 'metal'); }
    // scales as big as carts
    { const x = 2, z = 39; a.box(x, 2.6, z, .9, 5.2, .9, gold[1], 'metal'); a.box(x, 5.4, z, 7, .5, .6, gold[2], 'metal');
      for (const s of [-1, 1]) { for (const e of [-1, 1]) strand(a.box, [x + s * 3.3, 5.2, z], [x + s * 3.3, 1.2, z + e * 1.2], 0, 1, '#c8a040', .1); octa(a.box, x + s * 3.3, z, .9, 1.2, 1.7, gold[2], 'metal'); } }
    // the great crown gong, behind the peak
    { const x = 27, z = -41;
      for (const s of [-1, 1]) { a.box(x + s * 4.6, 29.5, z - 4, .8, 13, .8, '#7a2030', 'wood'); a.box(x + s * 4.6, 36.3, z - 4, 1.2, .8, 1.2, gold[2], 'metal'); }
      a.box(x, 35.6, z - 4, 10, .7, .7, '#7a2030', 'wood');
      for (let i = 0; i < 7; i++) a.box(x - 3.6 + i * 1.2, 36.6 + (i % 2 ? .2 : .9), z - 4, .8, i % 2 ? 1.2 : 2.6, .6, gold[2], 'metal');
      const gong = a.group(x, 35.2, z - 4, (b, l) => { for (const s of [-1, 1]) b.box(s * 1.4, -1, 0, .14, 2.2, .14, '#c8a040', 'metal'); for (let i = 0; i < 3; i++) b.box(0, -3.8, .06 * i, 4.6 - i * 1.3, 4.6 - i * 1.3, .3, gold[i], 'metal', 0, 0, PI / 4 * (i % 2)); b.box(0, -3.8, 0, 4.4, 4.4, .24, gold[0], 'metal', 0, 0, PI / 4); l.box(0, -3.8, .36, .9, .9, .1, bright, 'plain', 0, 0, PI / 4); });
      a.anim((dt, t) => gong.rotation.x = Math.sin(t * 1.2) * .05); }
    // the cart gallery: crockery carts
    const cart = (x, y, z, yaw) => { const f = at(a, x, y, z, yaw); f.box(0, .7, 0, 2.4, .9, 1.5, '#8a5a2a', 'wood'); f.box(0, 1.22, 0, 2.6, .14, 1.7, '#c8a040', 'metal'); for (const s of [-1, 1]) for (const e of [-.8, .8]) { f.box(e, .32, s * .82, .64, .64, .16, '#4a3020', 'wood'); f.box(e, .32, s * .82, .64, .64, .14, '#4a3020', 'wood', 0, 0, PI / 4); } for (let i = 0; i < 3; i++) f.box(-.7 + i * .7, 1.55, 0, .1, .7, .7, '#f8f4ec', 'plain', PI / 4, 0, 0); };
    cart(40, 10, -10, .3); cart(24, 10, 2.6, -.1);
    // the carters' door
    { for (const s of [-1, 1]) a.box(-34.8, 17.5, -13.5 + s * 3.6, 1.2, 7, 1.2, '#6a4224', 'wood'); a.box(-34.8, 21.6, -13.5, 1.4, 1.2, 9, '#6a4224', 'wood'); a.glow(-35, 17.4, -13.5, .2, 6, 5.6, '#ffd890'); for (let i = -2; i <= 2; i++) a.box(-34.7, 17.4, -13.5 + i * 1.2, .24, 6.6, .2, '#8a5a2a', 'wood'); }
    // the thief's hole: a ragged burrow mouth, his rope and his lantern
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) a.box(34.5 + s * (6.6 - i * .2), 8.4 + i * 1.3, 37.6 + i * .12, 2.2 - i * .35, 1.4, 2.2 - i * .3, i % 2 ? '#5a3a2a' : '#6a4632', 'stone', 0, i * .4, s * i * .05);
    a.box(34.5, 13.6, 38, 12, 1.4, 2.4, '#5a3a2a', 'stone');
    lamp(a, 39.4, 8, 26.4, 2.2, '#ffc14a'); lamp(a, 3.4, 0, 33.6, 2.2, '#ffc14a'); lamp(a, -33.4, 10, 7.4, 2.6, '#ffc14a'); lamp(a, 33.4, 10, 3, 2.6, '#ffc14a'); lamp(a, -33.4, 14, -17.4, 2.2, '#ffc14a'); lamp(a, -7.6, -6, 2.6, 2.4, '#ffc14a'); lamp(a, -.6, -6, 9.4, 2.4, '#ffc14a'); lamp(a, -20, 10, 3.8, 2.4, '#ffc14a');
    // gold veins glowing in the cavern walls, and clusters of gems
    walls(MAP_HOARD, 4, (x, y, z, dx, dz, h, n) => {
      if (n % 7 === 2) { a.glow(x - dx * .06, y + 1.4 + (n % 5) * 1.3, z - dz * .06, dx ? .1 : .9, .22, dz ? .1 : .9, '#ffb020'); a.glow(x - dx * .07, y + 2 + (n % 5) * 1.3, z - dz * .07, dx ? .1 : .24, 1.2, dz ? .1 : .24, '#ffc840'); }
      if (n % 23 === 9) for (let i = 0; i < 3; i++) a.glow(x - dx * .3 + (dz ? i * .34 - .34 : 0), y + .3 + i % 2 * .2, z - dz * .3 + (dx ? i * .34 - .34 : 0), .3, .9 - i * .15, .3, gems[(n + i) % 4], .3 * (i - 1), n, .3 * (i - 1));
    });
    // teeth of stone from the dome, and the one shaft of light on the summit
    for (let i = 0; i < 34; i++) { const t = i * 2.4, r = 12 + (i % 7) * 4.4, x = Math.sin(t) * r, z = Math.cos(t) * r * .9 - 4, h = 2 + (i % 5) * 1.4; a.box(x, 36 - h / 2, z, 2.2, h, 2.2, '#3a1c14', 'stone'); a.box(x, 36 - h - .8, z, 1, 1.6, 1, '#4a241a', 'stone'); if (i % 4 === 1) a.glow(x, 36 - h - 1.8, z, .3, .5, .3, '#ffd84a'); }
    for (let i = 0; i < 16; i++) a.glow(-19 + i * .5, 35.6 - i * 1.1, -34 + i * .66, .18, 1.2, .18, '#fff4c8', 0, 0, .42);
  }

  return MAP_HOARD = finish({
    id: 'hoard', name: 'The Dragon’s Hoard', line: 'She has counted every coin nine times.', cast: 'hoard',
    theme: { sky: ['#160600', '#7a3a14'], fog: [50, 145], sun: '#ffdca0', light: [1, .86, .62], air: ['#ffd23d', '#fff0a0'], abyss: { type: 'water', colors: ['#8a5a08', '#c8901a', '#fff0a0'] } },
    floorY: -15, land, feel: 'enclosed',
    palette: { top: '#c8a870', side: '#8a6438', under: '#5a3c22', trim: '#ffe080', pattern: 'stone' },
    skins: {
      coins: { top: '#f0c030', side: '#c88a10', under: '#8a5a08', trim: '#fff0a0', pattern: 'scale' },
      cavern: { top: '#4a2a1e', side: '#5a3424', under: '#2c160e', trim: '#8a5a34', pattern: 'stone' },
      wyrm: { top: '#c84440', side: '#8a1e2c', under: '#5a101c', trim: '#f0b050', pattern: 'scale' },
      marble: { top: '#e4dcd4', side: '#a89890', under: '#6a5a5a', trim: '#ffd84a', pattern: 'stone' },
      cave: { top: '#8a6448', side: '#5a3a28', under: '#3a2418', trim: '#d8a860', pattern: 'stone' },
      tunnel: { top: '#b8862a', side: '#8a5c18', under: '#4a2c08', trim: '#ffd84a', pattern: 'brick' },
      crown: { top: '#c83a48', side: '#c89018', under: '#8a5a08', trim: '#ffe880', pattern: 'cloth' },
      chain: { top: '#8a8ea0', side: '#5a5e70', under: '#3a3c4c', trim: '#d8dcea', pattern: 'metal' },
      planks: { top: '#b07a48', side: '#7a5030', under: '#54341c', trim: '#f0c878', pattern: 'wood' }
    },
    start: [34, 8, 31], exit: [-29.5, 14, -13],
    sites: {
      a: site(10, 0, 24, 18, 14), b: site(-26, 10, 14, 16, 14), c: site(-8, 18, -14, 18, 16), top: site(20, 28, -30, 8, 8), lm: site(-8, 18, -21.2, 3, 1),
      hide: site(-4, -6, 6, 6, 6), npc: site(37, 8, 28, 2, 2), s0: site(34, 8, 25, 1, 1), s1: site(30, 10, 3.6, 1, 1)
    },
    graph: 'a|b > c > top',
    gates: [
      gate('g1', 19, 11.35, -7, 3.8, -1.25, ['a', 'b'], { any: true }),
      gate('g2', -23.1, 13.1, -4.8, 4.4, .1, ['a', 'b'], { any: true }),
      gate('g3', -26, 14.6, -14.9, 4.2, -1.17, ['a', 'b'], { any: true }),
      gate('g4', -1.2, 18.4, -26.4, 4.2, -.22, ['c']),
      gate('g5', 31, 10.7, -14.4, 4.4, -.62, ['c'])
    ],
    marks: { gate_in: [34.5, 8, 34.6, PI], gate_out: [-33.4, 14, -13, PI / 2], centre: [-8, 18, -14] },
    pieces,
    flags: ['strong'],
    switches: [{ flag: 'strong', k: 'plate', at: [25, 10, -1.2], mode: 'hold' }],
    lights: [{ at: [-8, 22, -14], r: 14 }, { at: [10, 4, 24], r: 12 }, { at: [-26, 14, 14], r: 10 }, { at: [28, 14, -4], r: 10 }, { at: [20, 32, -30], r: 11 }, { at: [34, 11, 32], r: 8 }, { at: [-4, -3, 6], r: 9 }, { at: [-29, 17, -13], r: 8 }],
    volumes: [{ k: 'veil', x: -4, y: -6, z: 4.8, w: 10, h: 5, d: 9.6 }, { k: 'dark', x: 0, y: -6, z: 0, w: 88, h: 46, d: 88, ambient: .62 }],
    zones: [cam(34, 8, 31, 5, { pitch: .5, dist: 9 }), cam(20, 28, -28, 4, { pitch: .5, dist: 9.6 }), cam(-8, 18, -18, 4, { pitch: .46, dist: 9.6 }),
      cam(2, 21, -33, 6, { pitch: .66, dist: 9, h: 5 }), cam(38, 17, -28, 6, { pitch: .7, dist: 9, h: 4 })],
    checkpoints: [[34, 8, 31], [10, 0, 24], [-26, 10, 14], [-8, 18, -14], [20, 28, -30], [28, 10, -4], [-29, 14, -13], [-4, -6, 6]],
    secrets: [[-16.4, 18, -30], [-31, 4, 40.5], [40.5, 10, -6]],
    chests: [[15, 0, 27], [-31.4, 10, 19.4], [-14.4, 18, -10], [-7.4, -6, 8.4]],
    find: { id: 'hoard_coin', name: 'The Coin She Never Counted', at: [4.2, 0, 27], r: 2, v: 'CARRY', p: { to: [0, 18, -18], thing: 'one sticky coin' } },
    props: ['coin dunes', 'plate stacks', 'the great crown gong', 'goblets as pillars', 'a fallen goblet', 'scales as big as carts'],
    mechanic: { id: 'scree_slide', family: 'downhill' },
    art
  });
})();

/* =====================================================================================================
   54. wedding: a bone chapel dug into a graveyard hill. Catacomb ways bored between the banquet hall, the
   organ loft and the chapel, a crypt kitchen under it all, and the belfry open on the summit.
   ===================================================================================================== */
let MAP_WED;
const wedding = (() => {
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -11, y: 0, seed: 54, skin: 'turf', rock: 'earth',
    ops: [
      raise(R4(-44, -44, 44, 26), 28), paint(R4(-44, -44, 44, 26), { walk: false }),             // the graveyard hill
      level(R4(-41, 27, -28, 40), 4), paint(R4(-41, 27, -28, 40), { skin: 'garden' }),            // S: the lych mound
      level(R4(-19, 33, -14, 39), 4), paint(R4(-19, 33, -14, 39), { skin: 'chapel' }),            // a mausoleum roof
      raise(R4(-1, 26, 6, 36), 6), raise(R4(16, 36, 22, 44), 5),                                // two old mausoleums
      level(R4(5, -7, 15, 6), 10), paint(R4(5, -7, 15, 6), { skin: 'garden' }),                   // X: the carriage gate
      level(R4(-36, -40, -15, -23), 24), paint(R4(-36, -40, -15, -23), { skin: 'belfry' }),       // T: the bell stage
      // ways cut into the hillside
      trail([[12, 10, 4], [14, 9, 7.6], [14, 8, 10.6]], 3.8, { skin: 'garden' }),
      // the chambers
      chamber(R4(-27, 4, -5, 25), 0, 9, { skin: 'hall', rough: 0, under: 'ribs' }),                // A: the banquet hall
      chamber(R4(13, 10, 31, 26), 8, 10, { skin: 'loft', rough: 0, under: 'ribs' }),               // B: the organ loft
      chamber(R4(-5, -26, 17, -7), 14, 10, { skin: 'chapelfloor', rough: 0, under: 'ribs' }),      // C: the chapel
      chamber(R4(27, -15, 37, -5), -8, 6, { skin: 'crypt', rough: 0, under: 'flat' }),             // H: the crypt kitchen
      chamber(R4(-38, -13, -29, 1), 10, 8, { skin: 'loft', rough: 0, under: 'flat' }),             // V: the vestry
      chamber(R4(-44, -9, -38, -3), 10, 3.8, { skin: 'crypt', rough: 0, under: 'flat' }),
      // catacombs
      tunnel([[-16, 0, 29], [-16, 0, 23]], 4.8, 5, { skin: 'crypt', rough: 0, under: 'flat' }),
      tunnel([[-5, 0, 18], [0, 3, 20], [8, 6, 19.5], [14, 8, 18]], 4, 5, { skin: 'aisle', rough: 0, under: 'flat' }),
      tunnel([[-10, 0, 3.6], [-10, 4, -5], [-14.6, 9, -13], [-14.2, 9, -17], [-5, 14, -17], [-3, 14, -17]], 4.4, 5, { skin: 'bonewalk', rough: 0, under: 'flat' }),
      tunnel([[20, 8, 12], [19, 11, 3], [19, 14, -6], [16, 14, -11]], 4.2, 5, { skin: 'bonewalk', rough: 0, under: 'flat' }),
      tunnel([[-31, 10, -5], [-24, 11.6, -1], [-17, 13, -2], [-9, 14, -9], [-3, 14, -14]], 4.2, 5, { skin: 'rosewalk', rough: 0, under: 'flat' }),
      chamber(R4(34, 2, 38, 6), -8, 40, { skin: 'crypt', rough: 0 }),                              // the well
      tunnel([[30, 8, 12.5], [36, 8, 9.5], [36, 8, 7]], 4, 5, { skin: 'crypt', rough: 0, under: 'flat' }),
      tunnel([[36, -8, 1.5], [34, -8, -4], [32, -8, -8]], 4, 4.6, { skin: 'crypt', rough: 0, under: 'flat' }),
      chamber(R4(24, -12.2, 28.4, -7.8), -8, 40, { skin: 'crypt', rough: 0 }),                   // the coffin hoist's shaft
      tunnel([[23.2, 14, -10], [16, 14, -11]], 3.6, 4.6, { skin: 'chapel', rough: 0, under: 'flat' }),
      tunnel([[-32, 10, -11], [-32, 10, -19]], 3.8, 4.6, { skin: 'chapel', rough: 0, under: 'flat' }),
      chamber(R4(-35, -23, -29, -18), 10, 30, { skin: 'chapel', rough: 0 }),                       // the foot of the bell tower
      chamber(R4(-32, 9, -27, 15), 6, 3.8, { skin: 'crypt', rough: 0, under: 'flat' }),            // a niche over the hall
      chamber(R4(25, 2, 31, 10), 16, 4, { skin: 'crypt', rough: 0, under: 'flat' }),               // the singers' ledge
      trail([[-2, 14, -21.4], [-10, 17, -20], [-17, 20.5, -18], [-22, 23, -22], [-22, 24, -28]], 4.2, { skin: 'bonewalk' })
    ]
  };
  const pieces = [
    // lych mound down to the graves, and the bell rope across to the mausoleum
    LD(-27.6, 30.5, 0, 4, PI / 2, { skin: 'loft' }),
    swing([-23.3, 13, 36], [-28.6, 4, 36], [-18, 4, 36], { style: 'rope', dur: 1.8 }),
    // bone walls to climb: into the organ loft from the graves, and to the niche over the feast
    climb([19, 26], [24, 26], 0, 8, 0, 'bone'),
    climb([-27, 10], [-27, 14], 0, 6, PI / 2, 'bone'),
    // the well bucket down to the crypt kitchen, and the coffin hoist back up
    LF(36, 8, 3.5, 3.4, 3, [0, -16, 0], { skin: 'loft', open: true, mode: 'rider' }),
    LF(26.7, -8, -10, 3.4, 3.2, [0, 22, 0], { skin: 'loft', open: true }),
    // the ladder from the carriage gate up into the chapel
    LD(10, -6.45, 10, 14, 0, { style: 'rope', skin: 'loft' }),
    // the bone wall up the inside of the bell tower
    climb([-34.4, -23], [-29.6, -23], 10, 24, 0, 'bone'),
    // the way down from the top: climb into the coffin, and be delivered to the lych gate
    { k: 'door', a: [-17.6, 24, -30], ayaw: -PI / 2, b: [-34.6, 4, 33], byaw: PI / 2, oneWay: true, shortcut: true },
    // THE PIPE PISTONS: two organ pipes that rise in turn up to the singers' ledge
    D(28, 8, 14.2, 3, 3, { skin: 'brass', heave: { amp: 4, period: 8 }, open: true }),
    D(28, 12, 11.2, 3, 3, { skin: 'brass', heave: { amp: 4, period: 8, phase: 4 }, open: true }),
    // secret in the sacristy: somebody stands on the plate
    RM(-41.5, 10, -6, 5, 6, { h: 3.6, roof: 'flat', floor: false, skin: 'crypt', doors: [{ side: 'e', at: 0, w: 3, id: 'vestry', when: { flag: 'vestry' } }] }),
    // pews either side of the aisle
    ...[-22.6, -20.2, -13.2].map(z => HB(-2.4, 14, z, 2.4, .9, 1.2)), ...[-22.6, -20.2, -17.8, -15.4, -13].map(z => HB(14.4, 14, z, 2.4, .9, 1.2)),
    // furniture that stands in the way, and a family tomb in the churchyard
    HB(13.6, 14, -10.4, 2, 2, 1.3),
    HB(-10, 0, 32, 4, 5, 2.6), HB(-10, 0, 40.4, 3, 2.4, 2),
    HB(-22.5, 0, 24.2, 6, 1, 1), HB(-25.8, 0, 7.2, 2.4, 2.4, 2.2), HB(15, 8, 14.6, 1.6, 2, 1.6), HB(-39.4, 4, 28.4, 1.1, 1.1, 1.4), HB(29, -8, -13.6, 2.6, 1.2, 1),
    HB(-24.6, 24, -31.8, .7, .7, 4), HB(-15.4, 24, -31.8, .7, .7, 4)
  ];

  function art(a) {
    const bone = '#f0e4cc', bone2 = '#d8c8ac', rose = ['#ff8ac8', '#ffffff', '#ffb0d8'], leaf = '#3a6a4a', wood = '#4a2a34', brass = '#c8a85a', cloth = '#e8d8e8', iron = '#2a2030';
    const bloom = (x, y, z, i) => { a.box(x, y, z, .34, .34, .34, rose[i % 3], 'cloth', .5, i, .4); a.box(x + .18, y - .14, z + .1, .3, .2, .3, leaf, 'leaf', 0, i, .3); };
    const arch = (x, y, z, w, h, yaw) => { const f = at(a, x, y, z, yaw); for (const s of [-1, 1]) { f.box(s * w / 2, h / 2, 0, .3, h, .3, bone, 'bone'); for (let i = 1; i < 7; i++) { f.box(s * w / 2 + s * .14, i * h / 7, .14, .3, .3, .3, rose[i % 3], 'cloth', .5, i, .4); f.box(s * w / 2 - s * .1, i * h / 7 + .3, .1, .34, .2, .3, leaf, 'leaf', 0, i, .3); } } for (let i = 0; i <= 10; i++) { const t = i / 10 * PI; f.box(-Math.cos(t) * w / 2, h + Math.sin(t) * 1.2, 0, .5, .4, .4, i % 2 ? bone : bone2, 'bone', 0, 0, t); f.box(-Math.cos(t) * w / 2, h + Math.sin(t) * 1.2 + .34, .1, .32, .32, .32, rose[i % 3], 'cloth', .4, i, .5); } };
    // the aisle runner up the chapel, petals strewn on it, and pews of bone either side
    a.box(6, 14.006, -16, 2.6, .012, 15.4, '#b0305a', 'cloth'); for (const e of [-1, 1]) a.box(6 + e * 1.45, 14.01, -16, .22, .012, 15.4, '#f8e8b0', 'cloth');
    for (let i = 0; i < 60; i++) a.box(a.rr(4.2, 7.8), 14.016 + (i % 3) * .002, a.rr(-23.4, -8.8), .2, .012, .2, rose[i % 3], 'cloth', 0, i, 0);
    // the hall's dancing floor
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) & 1) a.box(-21 + i * 2, .014, 11 + j * 2, 1.9, .012, 1.9, '#e8d8cc', 'wood');
    hoop(a.box, -16, .014, 16, 7.4, 40, .016, .3, '#8a2a5a', 'cloth');
    // a wheel window laid into the belfry floor
    for (const r of [1.4, 3.2]) hoop(a.box, -20, 24.012, -28, r, 24, .016, .22, '#f0e4cc', 'bone'); for (let i = 0; i < 8; i++) a.box(-20 + Math.sin(i * PI / 4) * 2.3, 24.01, -28 + Math.cos(i * PI / 4) * 2.3, .18, .012, 1.7, '#f0e4cc', 'bone', 0, i * PI / 4, 0);
    // the keyboard, on the loft's edge
    for (let i = 0; i < 12; i++) a.box(30.7, 9.1, 13.6 + i * .6, 1.1, .16, .5, i % 3 === 1 ? '#1a1018' : '#f4ecd8');
    a.box(30.9, 8.5, 16.9, 1.2, 1, 7.6, wood, 'wood');
    // the icing cannon
    { const f = at(a, 15, 8, 14.6, 0); f.box(0, .4, 0, 1.4, .6, 1, wood, 'wood'); for (const s of [-1, 1]) f.box(s * .8, .45, 0, .2, .9, .9, brass, 'metal', .785); f.box(0, 1.1, .2, .9, .9, 1.9, cloth, 'cloth', -.4); f.box(0, 1.55, 1.1, .6, .6, .5, '#ff8ac8', 'cloth', -.4); f.box(0, 1.85, 1.5, .3, .3, .4, '#ffffff', 'cloth', -.4); }
    // the long candlelit table down the hall, chairs behind it
    a.box(-22.5, .86, 24.2, 6, .16, 1.2, cloth, 'cloth'); a.box(-22.5, .44, 24.2, 5.6, .7, .9, wood, 'wood'); a.box(-22.5, .96, 24.2, 6, .02, .4, '#8a2a5a', 'cloth');
    for (let i = 0; i < 7; i++) { const x = -25.2 + i * .9; if (i % 3 === 1) candle(a, x, .97, 24.2, .5); else { a.box(x, 1, 24.4, .46, .06, .46, '#f4f0ff'); a.box(x, 1.14, 23.9, .18, .3, .18, brass, 'metal'); } }
    for (let i = 0; i < 4; i++) { const x = -25 + i * 1.6; a.box(x, .5, 24.6, .7, .12, .5, wood, 'wood'); a.box(x, 1.1, 24.75, .7, 1.1, .12, wood, 'wood'); a.box(x, 1.72, 24.75, .3, .3, .3, bone, 'bone'); }
    // the cake that fell: tiers lying where they landed
    { a.box(-25.4, .55, 7.6, 2.4, 1.1, 2.4, '#fff2f8', 'snow', 0, .3, 0); a.box(-25.6, 1.45, 7.5, 1.7, .8, 1.7, '#ffd0e8', 'snow', .12, .9, .2); a.box(-24.9, 2.05, 7.9, 1, .6, 1, '#fff2f8', 'snow', .5, .2, .6);
      for (let i = 0; i < 12; i++) a.box(-25.4 + Math.sin(i * .52) * 1.3, 1.02 - (i % 2) * .2, 7.6 + Math.cos(i * .52) * 1.3, .26, .4, .26, rose[i % 3], 'cloth');
      for (const [x, z] of [[-23.6, 6.8], [-26, 9.6], [-23, 8.4]]) a.box(x, .05, z, .9, .08, .7, '#fff2f8', 'snow', 0, x, 0); }
    // rose arches over the walks
    arch(-28.6, 4, 32, 3.6, 3.6, PI / 2); arch(-16, 0, 29, 4.6, 3.6, 0); arch(-5.6, .5, 18.6, 4.6, 3.6, PI / 2 - .58); arch(12.4, 7.3, 19, 4.6, 3.6, PI / 2 + .54);
    // the lychgate, the jaw on its cushion
    { const x = -34, z = 37.4; for (const s of [-1, 1]) { a.box(x + s * 6.2, 6.4, z, .7, 5, .7, wood, 'wood'); a.box(x + s * 6.2, 3, z, 1.1, 2, 1.1, '#8a7a8a', 'stone'); }
      for (let i = -6; i <= 6; i++) { a.box(x + i, 9.2 + (6 - Math.abs(i)) * .35, z, 1.1, .5, 2.2, i % 2 ? '#5a3a5a' : '#4a2a4a', 'roof'); if (i % 2) a.box(x + i, 8.6 + (6 - Math.abs(i)) * .35, z - 1, .4, .4, .4, rose[(i + 6) % 3], 'cloth'); } }
    { const x = -38, z = 28.4; a.box(x, 4.4, z, .9, .7, .9, '#6a5a6a', 'stone'); a.box(x, 4.9, z, 1, .3, 1, '#a8243a', 'cloth', 0, .2, 0); a.box(x, 5.16, z + .1, .7, .2, .5, bone, 'bone'); for (let i = -2; i <= 2; i++) a.box(x + i * .13, 5.34, z + .26, .08, .16, .08, '#ffffff', 'bone'); }
    lamp(a, -29.6, 4, 36.4, 2.4, '#ffd27a', iron); lamp(a, -38.4, 4, 36.4, 2.4, '#ffd27a', iron);
    // the bell in its frame
    { const x = -20, z = -31.8; for (const s of [-1, 1]) a.box(x + s * 4.6, 27, z, .6, 6, .6, bone, 'bone'); a.box(x, 30.1, z, 10.4, .6, .8, wood, 'wood');
      const bell = a.group(x, 29.8, z, b => { b.box(0, -.4, 0, .4, .8, .4, iron, 'metal'); b.box(0, -1.3, 0, 1.5, 1.2, 1.5, brass, 'metal'); b.box(0, -2.2, 0, 2.1, .7, 2.1, brass, 'metal'); b.box(0, -2.7, 0, 2.5, .34, 2.5, '#a88838', 'metal'); b.box(0, -3, 0, .4, .5, .4, iron, 'metal'); });
      a.anim((dt, t) => bell.rotation.z = Math.sin(t * 1.7) * .22);
      for (let i = 0; i < 7; i++) orb(a.box, x - 3.6 + i * 1.2, 30.9 + (i % 2) * .2, z, .34, bone, 'bone'); }
    // the carriage gate and the hearse that waits there
    { a.box(10, 15.2, 7.4, 8, .5, .5, iron, 'metal'); for (const s of [-1, 1]) { a.box(10 + s * 4, 12, 7.4, .6, 5, .6, iron, 'metal'); orb(a.box, 10 + s * 4, 15, 7.4, .5, bone, 'bone'); }
      const f = at(a, 7, 10, -3.2, 0); f.box(0, 1, 0, 2.4, 1.4, 4, iron, 'wood'); f.box(0, 2, 0, 2.6, .3, 4.2, '#8a2a5a', 'cloth'); f.glow(-1.24, 1.2, 0, .06, .7, 2.6, '#ffb0d8'); for (const s of [-1, 1]) for (const e of [-1.4, 1.4]) { f.box(s * 1.4, .2, e, .2, 1.5, 1.5, bone2, 'bone'); f.box(s * 1.4, .2, e, .18, 1.5, 1.5, bone2, 'bone', .785); } for (let i = 0; i < 5; i++) f.box(0, 2.4, -1.6 + i * .8, .4, .4, .4, rose[i % 3], 'cloth', .5, i, .4);
      for (let i = 0; i < 6; i++) a.box(5.6 + (i % 2) * 1.2, 10.3, -2 + i * .6, .5, .5, .5, rose[i % 3], 'cloth', .5, i, .4); }
    // the crypt kitchen
    a.box(35.4, -7.4, -13.4, 1.8, 1.2, 1.4, iron, 'metal'); a.fire(35.4, -6.7, -13.4, ['#8aff8a', '#d8ff8a'], 1); a.box(29, -7.5, -13.6, 2.4, 1, 1, wood, 'wood'); for (let i = 0; i < 4; i++) a.box(28.2 + i * .6, -6.75, -13.6, .4, .5, .4, rose[i % 3], 'cloth');
    // the pews of bone, garlanded, and the chancel arch with its rose window at the head of the aisle
    for (const [x, zs] of [[-2.4, [-22.6, -20.2, -13.2]], [14.4, [-22.6, -20.2, -17.8, -15.4, -13]]]) for (const [i, z] of zs.entries()) { a.box(x, 14.45, z, 2.4, .2, .8, '#5a3a4a', 'wood'); a.box(x, 15, z + .34, 2.4, .9, .16, '#5a3a4a', 'wood'); for (const e of [-1, 1]) { a.box(x + e * 1.2, 14.7, z, .24, 1.4, .9, bone2, 'bone'); orb(a.box, x + e * 1.2, 15.6, z, .24, bone, 'bone'); } bloom(x, 15.6, z + .36, i); }
    arch(6, 14, -24.6, 8.4, 6, 0);
    // the rose window at the head of the chapel
    { const x = 6, y = 21, z = -25.7; for (const [r, n, c] of [[2.6, 22, bone2], [1.5, 14, bone]]) for (let i = 0; i < n; i++) { const t = i / n * TAU; a.box(x + Math.sin(t) * r, y + Math.cos(t) * r, z, TAU * r / n + .08, .34, .4, c, 'bone', 0, 0, -t); }
      const pane = ['#ff5aa8', '#8a5aff', '#5ad8ff', '#ffd23d']; for (let i = 0; i < 12; i++) { const t = i * PI / 6 + PI / 12; a.glow(x + Math.sin(t) * 2, y + Math.cos(t) * 2, z - .1, .8, .8, .1, pane[i % 4], 0, 0, -t); a.box(x + Math.sin(t - PI / 12) * 1.6, y + Math.cos(t - PI / 12) * 1.6, z, .14, 2.2, .2, bone, 'bone', 0, 0, -t + PI / 12); }
      a.glow(x, y, z, 1, 1, .2, '#fff0c0', 0, 0, .785); }
    // the graves: stones and crosses over the churchyard and all over the hill, and yews
    const L_ = landOf(MAP_WED);
    for (let i = 0; i < 320; i++) {
      const x = a.rr(-42, 42), z = a.rr(-42, 42), list = L_.col(x, z), q = list?.[list.length - 1];
      if (!q) continue;
      const y = q.y, hill = y > 26, yard = q.walk && y < .2 && z > 27;
      if (!hill && !yard) continue;
      if (yard && (Math.abs(x + 16) < 4 || Math.abs(z - 36) < 2.4 && x < -14)) continue;
      const t = a.rr(-.35, .35), k = i % 7;
      if (k === 0) { a.box(x, y + .9, z, .3, 1.8, .3, bone2, 'bone', 0, 0, t); a.box(x - Math.sin(t) * .5, y + 1.3, z, 1.2, .3, .3, bone2, 'bone', 0, 0, t); }
      else if (k === 1 && hill) { for (let s = 0; s < 4; s++) a.box(x, y + .8 + s * .9, z, 1.8 - s * .4, 1, 1.8 - s * .4, s % 2 ? '#2a4a3a' : '#1e3a30', 'leaf', 0, s * .7, 0); }
      else if (!yard || i % 2) { a.box(x, y + .55, z, .9, 1.1, .3, i % 3 ? '#8a7a94' : '#9a8aa4', 'stone', 0, t, t * .4); a.box(x, y + 1.2, z, .6, .3, .3, '#8a7a94', 'stone', 0, t, t * .4); if (i % 11 === 0) a.glow(x + .7, y + .3, z, .24, .4, .24, '#8aff8a'); }
    }
    // catacomb walls: skulls in their niches, candles, bone courses
    walls(MAP_WED, 2.4, (x, y, z, dx, dz, h, n) => {
      if (n % 5 === 0) { const q = y + .9 + (n % 3) * .9; a.box(x - dx * .04, q, z - dz * .04, dx ? .1 : .8, .7, dz ? .1 : .8, '#2a1a30'); a.box(x - dx * .12, q - .04, z - dz * .12, .34, .32, .34, bone, 'bone'); a.glow(x - dx * .3, q - .02, z - dz * .3 + (dz ? 0 : .08), .07, .07, .07, '#ff8ac8'); }
      if (n % 2 === 0 && h > 3) a.box(x - dx * .06, y + 3.6, z - dz * .06, dx ? .14 : 1.04, .24, dz ? .14 : 1.04, bone2, 'bone');
      if (n % 23 === 7 && h > 2.6) { a.box(x - dx * .22, y + 1.8, z - dz * .22, .5, .14, .5, brass, 'metal'); candle(a, x - dx * .22, y + 1.87, z - dz * .22, .45); }
    });
    // THE BONE ORGAN on the loft's north wall, parted where the pipes carry you up
    for (let i = 0; i < 22; i++) {
      const x = 13.6 + i * .8, door = x > 26 && x < 30.2;
      if (door) continue;
      const h = 17.4 - Math.abs(i - 9) * .5 + (i % 2) * .4;
      octa(a.box, x, 10.5, 8, h, .24, i % 2 ? bone : brass, i % 2 ? 'bone' : 'metal'); octa(a.box, x, 10.5, h, h + .3, .34, brass, 'metal');
      a.box(x, 10 + (i % 3) * .5, 10.8, .2, .8, .06, '#1a0a14');
    }
    // chandeliers of bone
    for (const [x, y, z, top] of [[-16, 6.6, 16, 9], [6, 21.4, -16, 24], [20, 15.4, 19, 18]]) {
      a.box(x, (y + top) / 2 + .4, z, .14, top - y - .8, .14, iron, 'metal');
      hoop(a.box, x, y, z, 2.2, 18, .16, .2, bone, 'bone'); hoop(a.box, x, y + .7, z, 1.1, 10, .14, .18, bone2, 'bone');
      for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; candle(a, x + Math.sin(t) * 2.2, y + .08, z + Math.cos(t) * 2.2, .34); }
    }
    // candelabra on the hall walls
    for (const [x, z] of [[-26.4, 16], [-5.6, 8], [-26.4, 22], [-5.6, 23]]) { a.box(x, 3.75, z, .7, .2, .7, brass, 'metal'); candle(a, x, 3.85, z, .5); }
    // stained glass let into the chapel and loft walls
    const glass = ['#ff5aa8', '#8a5aff', '#5ad8ff', '#ffd23d', '#ff8a5a'];
    const window_ = (x, y, z, yaw, k) => { const f = at(a, x, y, z, yaw); f.box(0, 0, 0, 2.4, 4.6, .14, '#2a1430', 'stone'); for (let i = -1; i <= 1; i++) for (let j = 0; j < 5; j++) f.glow(i * .7, -1.6 + j * .8, .1, .6, .7, .04, glass[Math.abs(i + j * 2 + k) % 5]); f.box(0, 2.6, .1, 2.8, .34, .34, bone, 'bone'); };
    for (const [z, k] of [[-22, 0], [-16, 1], [-10, 2]]) { window_(-4.86, 19.4, z, PI / 2, k); window_(16.86, 19.4, z, -PI / 2, k + 1); }
    for (const [z, k] of [[14, 3], [21, 4]]) { window_(13.16, 13, z, PI / 2, k); window_(30.86, 13, z, -PI / 2, k + 1); }
    // the hill's face over the churchyard: a great arched door of bone and lit windows
    arch(-16, 0, 26.3, 5.4, 4.6, 0); for (const [x, y] of [[-22, 5], [-10, 5], [2, 9], [8, 12], [28, 14], [34, 6], [-4, 18], [14, 20]]) window_(x, y + 1, 26.12, 0, x | 0);
    // the family tomb, and the old mausoleums' doors and finials
    a.box(-10, 1, 40.4, 3, 2, 2.4, '#8a7a94', 'brick'); a.box(-10, 2.2, 40.4, 3.4, .4, 2.8, bone2, 'bone');
    { a.box(-10, 1.1, 32, 4, 2.2, 5, '#8a7a94', 'brick'); a.box(-10, 2.4, 32, 4.6, .4, 5.6, bone2, 'bone'); orb(a.box, -10, 3.1, 32, .5, bone, 'bone'); a.box(-10, .9, 34.54, 1.3, 1.8, .1, '#1a0a14'); }
    for (const [x, z, y] of [[2.5, 32, 6], [19, 40, 5]]) { for (let i = 0; i < 4; i++) a.box(x, y + .25 + i * .5, z, 7 - i * 1.6, .5, 8 - i * 1.8, i % 2 ? '#6a5a7a' : '#7a6a8a', 'roof'); a.box(x, y + 2.8, z, .3, 1.6, .3, bone, 'bone'); a.box(x, y + 3.1, z, 1, .3, .3, bone, 'bone'); }
    // a skull font at the chapel's side
    { octa(a.box, 13.6, -10.4, 14, 14.7, .4, bone2, 'bone'); octa(a.box, 13.6, -10.4, 14.7, 15.2, 1, bone, 'bone'); octa(a.box, 13.6, -10.4, 15.18, 15.24, .8, '#5ad8ff'); }
    // the moon
    for (const [w, h] of [[14, 8], [11, 11], [8, 14]]) a.glow(-38, 46, -60 - w * .01, w, h, 1, '#fff4d8');
    a.sparkle(-16, 5, 16, 7, rose, 3, -.5); a.sparkle(6, 19, -16, 8, rose, 3, -.5);
    for (const [x, y, z] of [[-3.4, 14, -23.2], [15.4, 14, -23.2], [-3.4, 14, -8.8], [15.4, 14, -8.8], [14.6, 8, 24.4], [29.4, 8, 24.4], [-24.4, 24, -23.6], [-15.6, 24, -23.6], [-19, 4, 34], [-14.4, 4, 38]]) candle(a, x, y, z, 1.1);
  }

  return MAP_WED = finish({
    id: 'wedding', name: 'The Skeleton Wedding', line: 'Four hundred years in the planning.', cast: 'wedding',
    theme: { sky: ['#14041c', '#6a3a6a'], fog: [48, 140], sun: '#f4e0ff', light: [.92, .84, 1], air: ['#ffd0e8', '#ffffff'], abyss: { type: 'dark', colors: ['#1c0c28', '#2c1840', '#8a5aa8'] } },
    floorY: -15, land, feel: 'enclosed',
    palette: { top: '#b09ab8', side: '#6a5474', under: '#3a2c44', trim: '#e8d0f0', pattern: 'stone' },
    skins: {
      turf: { top: '#5a6a58', side: '#4a3a50', under: '#2a1c34', trim: '#c8b8d8', pattern: 'leaf' },
      earth: { top: '#5a4a68', side: '#6e5678', under: '#2a1c34', trim: '#a890b4', pattern: 'brick' },
      garden: { top: '#8a9a78', side: '#6a5a6a', under: '#3a2c44', trim: '#f0e4cc', pattern: 'stone' },
      hall: { top: '#c8a8a0', side: '#7a5a68', under: '#3a2c44', trim: '#f0e4cc', pattern: 'wood' },
      chapel: { top: '#a890b4', side: '#6a5474', under: '#3a2c44', trim: '#e8d0f0', pattern: 'stone' },
      chapelfloor: { top: '#d8c8d8', side: '#7a6488', under: '#3a2c44', trim: '#f8e8b0', pattern: 'stone' },
      loft: { top: '#8a5a68', side: '#5a3a4a', under: '#341e2c', trim: '#c8a85a', pattern: 'wood' },
      belfry: { top: '#7a78a8', side: '#4a4874', under: '#2a2848', trim: '#f0e4cc', pattern: 'stone' },
      bonewalk: { top: '#e4d8c0', side: '#b0a088', under: '#6a5a58', trim: '#fff8e8', pattern: 'bone' },
      rosewalk: { top: '#a86a8a', side: '#6a3a5a', under: '#3a1c34', trim: '#ffd0e8', pattern: 'wood' },
      aisle: { top: '#b0305a', side: '#e0d0c0', under: '#8a7a78', trim: '#f8e8b0', pattern: 'cloth' },
      crypt: { top: '#6a7a78', side: '#4a5458', under: '#2a3034', trim: '#a8b8a8', pattern: 'brick' },
      brass: { top: '#d8b860', side: '#a8863a', under: '#6a5020', trim: '#fff0b0', pattern: 'metal' }
    },
    start: [-33, 4, 33], exit: [8.5, 10, -1],
    sites: {
      a: site(-16, 0, 16, 18, 16), b: site(22, 8, 18, 16, 14), c: site(6, 14, -16, 20, 16), top: site(-20, 24, -28, 8, 8), lm: site(25, 8, 12.2, 2, 1),
      hide: site(32, -8, -10, 6, 6), npc: site(-36.5, 4, 31, 2, 2), s0: site(-7, 0, 18, 1, 1), s1: site(14, 8, 18, 1, 1)
    },
    graph: 'a|b > c > top',
    gates: [
      gate('g1', -10, 1.4, .2, 4.6, 0, ['a', 'b'], { any: true }),
      gate('g2', 19.6, 9.4, 8, 4.4, .11, ['a', 'b'], { any: true }),
      gate('g3', -19, 12.7, -1.8, 4.2, 1.57, ['a', 'b'], { any: true }),
      gate('g4', 22.5, 14, -10.1, 4, PI / 2 - .14, ['a', 'b'], { any: true }),
      gate('g5', 14, 8.9, 7.9, 4.2, .15, ['a', 'b'], { any: true }),
      gate('g6', -10, 17, -20, 4.4, -1.25, ['c']),
      gate('g7', -32, 10, -15.4, 4, 0, ['c'])
    ],
    marks: { gate_in: [-33, 4, 38, PI], gate_out: [6, 10, -.6, PI / 2], centre: [6, 14, -16] },
    pieces,
    flags: ['vestry'],
    switches: [{ flag: 'vestry', k: 'plate', at: [-35, 10, -1.6], mode: 'hold' }],
    volumes: [{ k: 'veil', x: 32, y: -8, z: -10, w: 10, h: 6, d: 10 }, { k: 'veil', x: -41.5, y: 10, z: -6, w: 5, h: 3.8, d: 6 }],
    lights: [{ at: [-16, 6, 16], r: 12 }, { at: [6, 20, -16], r: 13 }, { at: [22, 14, 18], r: 11 }, { at: [32, -4, -10], r: 9 }, { at: [-34, 14, -6], r: 8 }, { at: [3, 8, 20], r: 8 }, { at: [-12, 9, -4], r: 9 }, { at: [20, 14, -2], r: 8 }],
    zones: [cam(-33, 4, 33, 4.5, { pitch: .5, dist: 9.4 }), cam(-32, 17, -20, 4, { pitch: .9, dist: 8 }), cam(36, 0, 4, 3, { pitch: 1.1, dist: 7 })],
    checkpoints: [[-33, 4, 33], [-16, 0, 16], [22, 8, 18], [6, 14, -16], [-20, 24, -28], [-34, 10, -6], [10, 10, -1], [32, -8, -10]],
    secrets: [[28, 16, 4], [-20, 24, -38], [-42, 10, -6]],
    chests: [[-23.6, 0, 22], [15.8, 8, 23.6], [-29.6, 6, 12], [-16.5, 4, 37.4]],
    find: { id: 'wedding_bouquet', name: 'The Bouquet', at: [2, 14, -20], r: 2, v: 'POSE', p: { seq: ['HELLO', 'DANCE'] } },
    props: ['collapsed cake tiers', 'long candlelit table', 'rose arches', 'icing cannon', 'a jaw on a cushion', 'bone organ pipes'],
    mechanic: { id: 'pipe_pistons', family: 'timed by clock' },
    art
  });
})();

/* ---------- phones: the dark places get their stone and timber lifted a step (glows are left alone) ---------- */
function brighten(map, k, tint = [1, 1, 1]) {
  const up = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
    ? '#' + [1, 3, 5].map((i, n) => Math.round(Math.min(255, 255 * (1 - (1 - parseInt(c.slice(i, i + 2), 16) / 255) ** k) * tint[n])).toString(16).padStart(2, '0')).join('') : c;
  for (const s of [map.palette, ...Object.values(map.skins ?? {})]) for (const key of ['top', 'side', 'under']) if (s?.[key]) s[key] = up(s[key]);
  const art = map.art, paintWith = w => (x, y, z, sx, sy, sz, c, ...r) => w(x, y, z, sx, sy, sz, up(c), ...r);
  map.art = a => art({ ...a, box: paintWith(a.box), far: paintWith(a.far), group: (x, y, z, build) => a.group(x, y, z, (b, l) => build?.({ ...b, box: paintWith(b.box) }, l)) });
}
export const MAPS = { choco, sky_castle, shadow_gala, leviathan, hoard, wedding };
brighten(MAPS.hoard, 1.35);
brighten(MAPS.wedding, 1.2);
