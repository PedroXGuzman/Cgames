// Packet 1 of the map catalog (CONTRACT3_MAPS 12, ground from CONTRACT3_TERRAIN): birthday, sky_stalk, river_sea,
// game_dice, blades, anvil. All six stand on solid land (terrain.js). Pure data plus art(a). Art has no
// collision; anything that would stand in a goblin's way is dropped by `safe`.
import { landOf } from './terrain.js';

const PI = Math.PI, TAU = PI * 2;

/* ================= pieces ================= */
const deck = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const disc = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const ramp = (a, b, w, o) => ({ k: 'ramp', a, b, w, ...o });
const path = (pts, w, o) => ({ k: 'path', pts, w, ...o });
const helix = (x, z, r, w, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o });
const stairs = (pts, w, o) => ({ k: 'stairs', pts, w, ...o });
const bridge = (a, b, w, o) => ({ k: 'bridge', a, b, w, ...o });
const room = (x, y, z, w, d, o) => ({ k: 'room', x, y, z, w, d, ...o });
const ladder = (x, z, y0, y1, yaw, o) => ({ k: 'ladder', x, z, y0, y1, yaw, ...o });
const zip = (a, b, o) => ({ k: 'zip', a, b, speed: 14, ...o });
const lift = (x, y, z, w, d, to, o) => ({ k: 'lift', x, y, z, w, d, to, speed: 4, mode: 'rider', ...o });
const column = (x, z, y0, y1, r, o) => ({ k: 'column', x, z, y0, y1, r, ...o });
const pad = (x, y, z, to, o) => ({ k: 'pad', x, y, z, to, ...o });
const gate = (id, x, y, z, w, yaw, needs, any) => ({ id, x, y, z, w, yaw, needs, ...(any ? { any: true } : {}) });

/* ================= land: shapes and ops ================= */
const R4 = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
const AT = (x, z, r, rough) => ({ at: [x, z], r, ...(rough ? { rough } : {}) });
const POLY = (pts, rough) => ({ poly: pts, ...(rough ? { rough } : {}) });
const LINE = (pts, w, rough) => ({ line: pts, w, ...(rough ? { rough } : {}) });
const level = (shape, y) => ({ op: 'level', shape, y });
const raise = (shape, y, run) => ({ op: 'raise', shape, y, ...(run ? { edge: 'slope', run } : {}) });
const dig = (shape, y, run) => ({ op: 'dig', shape, y, ...(run ? { edge: 'slope', run } : {}) });
const trail = (pts, w, o) => ({ op: 'trail', pts, w, ...o });
const paint = (shape, o) => ({ op: 'paint', shape, ...o });
const tunnel = (pts, w, h, o) => ({ op: 'cave', pts, w, h, ...o });
const chamber = (shape, y, h, o) => ({ op: 'cave', shape, y, h, ...o });
const block = (x, z, w, d, y0, y1, o) => ({ k: 'block', x, z, w, d, y0, y1, hide: true, ...o });
const climb = (a, b, y0, y1, yaw, style, o) => ({ k: 'climb', a, b, y0, y1, yaw, style, ...o });

/* ================= sites, marks and compatibility terraces ================= */
// S: { name: [x, y, z, w, d] }
function places(S, gates) {
  const sites = {}, marks = {};
  for (const [id, [x, y, z, w, d]] of Object.entries(S)) { sites[id] = { x, y, z, w, d }; marks['q_' + id] = [x, y, z]; }
  marks.gate_in = gates.in; marks.gate_out = gates.out;
  marks.centre = gates.centre ?? marks.q_lm;
  const terraces = ['a', 'b', 'c'].map((id, i) => ({ id: 't' + (i + 1), ...sites[id] }));
  return { sites, marks, terraces };
}

/* ================= where goblins can be, so art keeps out ================= */
function walkIndex(pieces) {
  const grid = new Map(), put = (x, y, z) => { const k = Math.floor(x / 3) + ':' + Math.floor(z / 3); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push([x, y, z]); };
  const rect = (x, y, z, w, d, yaw = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw), nx = Math.ceil(w / .9), nz = Math.ceil(d / .9); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const lx = -w / 2 + w * i / nx, lz = -d / 2 + d * j / nz; put(x + lx * c + lz * s, y, z - lx * s + lz * c); } };
  const line = (a, b, w) => { const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, b[1] - a[1], dz), H = Math.hypot(dx, dz) || 1, n = Math.ceil(L / .8), m = Math.ceil(w / .9); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, e = -w / 2 + w * j / m; put(a[0] + dx * u + dz / H * e, a[1] + (b[1] - a[1]) * u, a[2] + dz * u - dx / H * e); } };
  for (const p of pieces) {
    if (p.swing) { const w = p.swing, L = w.pivot[1] - p.y; for (let i = -10; i <= 10; i++) { const q = w.amp * i / 10, u = Math.sin(q) * L; rect(w.plane === 'z' ? p.x : w.pivot[0] + u, w.pivot[1] - Math.cos(q) * L, w.plane === 'z' ? w.pivot[2] + u : p.z, p.w, p.d); } }
    else if (p.k === 'deck' || p.k === 'room') { rect(p.x, p.y, p.z, p.w, p.d, p.yaw); }
    else if (p.k === 'disc') { for (let x = -p.r; x <= p.r; x += .9) for (let z = -p.r; z <= p.r; z += .9) if (x * x + z * z <= p.r * p.r) put(p.x + x, p.y, p.z + z); }
    else if (p.k === 'ramp') line(p.a, p.b, p.w);
    else if (p.k === 'bridge') line(p.a, p.b, p.w);
    else if (p.k === 'path' || p.k === 'stairs') { for (let i = 0; i + 1 < p.pts.length; i++) line(p.pts[i], p.pts[i + 1], p.w ?? 3); }
    else if (p.k === 'helix') { const n = Math.ceil(Math.abs(p.sweep) * p.r / .8); for (let i = 0; i <= n; i++) { const a = p.a0 + p.sweep * i / n, y = p.y0 + (p.y1 - p.y0) * i / n; for (const e of [-.5, 0, .5]) put(p.x + Math.sin(a) * (p.r + e * p.w), y, p.z + Math.cos(a) * (p.r + e * p.w)); } }
    else if (p.k === 'lift' && p.pts) { const P = [[p.x, p.y, p.z], ...p.pts]; for (let i = 0; i + 1 < P.length; i++) line(P[i], P[i + 1], p.w); }
    else if (p.k === 'lift') { const n = Math.ceil(Math.hypot(...p.to) / .8); for (let i = 0; i <= n; i++) rect(p.x + p.to[0] * i / n, p.y + p.to[1] * i / n, p.z + p.to[2] * i / n, p.w, p.d); }
    else if (p.k === 'zip') line(p.a, p.b, 1.2);
    else if (p.k === 'ladder') { for (let y = p.y0; y <= p.y1; y += .8) rect(p.x + Math.sin(p.yaw) * .4, y, p.z + Math.cos(p.yaw) * .4, 1.4, .6, p.yaw); }
  }
  return grid;
}
// the same index with every walkable cell of the land in it
function landIndex(pieces, map) {
  const grid = walkIndex(pieces), land = landOf(map);
  for (const q of land.solids) if (q.walk) { const k = Math.floor(q.x / 3) + ':' + Math.floor(q.z / 3); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push([q.x, (q.t[0] + q.t[1] + q.t[2] + q.t[3]) / 4, q.z]); }
  return grid;
}
// what an art function needs on land: safe boxes, the ground under a point, and every drop worth dressing
function landArt(a, pieces, map) {
  const s = kitFor(a, landIndex(pieces, map)), land = landOf(map);
  s.land = land;
  s.at = (x, z, under) => { const y = land.topBelow(x, z, under); return y === -Infinity ? 0 : y; };
  // f(x, y, z, dx, dz, fall, n) for each walkable edge (dx, dz points out over the drop)
  s.rim = (fall, f) => {
    let n = 0;
    for (const q of land.solids) {
      if (!q.walk) continue;
      for (const [dx, dz, i, j] of [[1, 0, 1, 3], [-1, 0, 0, 2], [0, 1, 2, 3], [0, -1, 0, 1]]) {
        const y = (q.t[i] + q.t[j]) / 2, list = land.grid[(q.i + dx) * land.nz + q.j + dz];
        if (q.i + dx < 0 || q.j + dz < 0 || q.i + dx >= land.nx || q.j + dz >= land.nz || !list) continue;
        let below = -Infinity, wall = false;
        for (const o of list) { const m = Math.max(...o.t), b = Math.min(...o.b); if (m <= y + .5) below = Math.max(below, m); else if (b < y + 2) wall = true; }
        if (!wall && below > -Infinity && y - below >= fall) f(q.x + dx * q.sz / 2, y, q.z + dz * q.sz / 2, dx, dz, y - below, n++);
      }
    }
  };
  return s;
}
// a.box, but silently dropped where it would stand in a goblin's way
function safe(a, grid) {
  const blocked = (x, y, z, w, h, d, rx, ry, rz) => {
    let ex = w / 2, ez = d / 2, ey = h / 2;
    if (rx || rz) { ex = ez = ey = Math.max(w, h, d) / 2; ry = 0; }
    const c = Math.cos(ry), s = Math.sin(ry), R = Math.hypot(ex, ez) + .4;
    for (let i = Math.floor((x - R) / 3); i <= Math.floor((x + R) / 3); i++) for (let j = Math.floor((z - R) / 3); j <= Math.floor((z + R) / 3); j++) {
      const l = grid.get(i + ':' + j);
      if (!l) continue;
      for (const [px, py, pz] of l) {
        if (py + 2.3 <= y - ey || py + .2 >= y + ey) continue;
        const dx = px - x, dz = pz - z;
        if (Math.abs(dx * c - dz * s) < ex + .32 && Math.abs(dx * s + dz * c) < ez + .32) return true;
      }
    }
    return false;
  };
  return {
    box(x, y, z, w, h, d, c, k = 'plain', rx = 0, ry = 0, rz = 0) { if (blocked(x, y, z, w, h, d, rx, ry, rz)) return false; a.box(x, y, z, w, h, d, c, k, rx, ry, rz); return true; },
    glow(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) { if (blocked(x, y, z, w, h, d, rx, ry, rz)) return false; a.glow(x, y, z, w, h, d, c, rx, ry, rz); return true; },
    free: (x, y, z, w, h, d) => !blocked(x, y, z, w, h, d, 0, 0, 0)
  };
}

/* ================= shared shapes ================= */
// a twelve-sided drum (tops staggered a hair so they never flicker)
function drum(s, x, z, y0, y1, r, c, kind = 'stone', turn = 0) {
  const side = 2 * r * Math.tan(PI / 12);
  for (let k = 0; k < 6; k++) s.box(x, (y0 + y1) / 2 - k * .004, z, side, y1 - y0, r * 2, c, kind, 0, turn + k * PI / 6, 0);
}
// flush paving on a floor: rings and spokes that are part of the ground
function ring(a, x, y, z, r, c, n = 28, w = .22) { for (let i = 0; i < n; i++) { const t = i / n * TAU; a.box(x + Math.sin(t) * r, y + .006 + (i % 2) * .002, z + Math.cos(t) * r, TAU * r / n * .92, .012, w, c, 'plain', 0, t, 0); } }
function spokes(a, x, y, z, r0, r1, c, n = 8, w = .16, turn = 0) { for (let i = 0; i < n; i++) { const t = i / n * TAU + turn; a.box(x + Math.sin(t) * (r0 + r1) / 2, y + .005 + (i % 3) * .0015, z + Math.cos(t) * (r0 + r1) / 2, w, .01, r1 - r0, c, 'plain', 0, t, 0); } }
function stripe(a, x0, z0, x1, z1, y, w, c, kind = 'plain') { const L = Math.hypot(x1 - x0, z1 - z0); a.box((x0 + x1) / 2, y + .008, (z0 + z1) / 2, w, .012, L, c, kind, 0, Math.atan2(x1 - x0, z1 - z0), 0); }
// a chain or rope of blocks from p to q, sagging by `sag`
function cord(a, p, q, c, t = .14, sag = 0, step = 1.1, kind = 'cloth') {
  const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
  const at = u => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * sag, p[2] + (q[2] - p[2]) * u];
  for (let i = 0; i < n; i++) {
    const m = at(i / n), k = at((i + 1) / n), dx = k[0] - m[0], dy = k[1] - m[1], dz = k[2] - m[2], l = Math.hypot(dx, dy, dz);
    a.box((m[0] + k[0]) / 2, (m[1] + k[1]) / 2, (m[2] + k[2]) / 2, t, t, l + t * .5, c, kind, -Math.asin(dy / l), Math.atan2(dx, dz), 0);
  }
}
// a support under a floor: stacked bands running down into the abyss, so nothing floats
function stack(s, x, z, r, top, bottom, tones, kind = 'stone', taper = .12) {
  let y = top, i = 0;
  while (y > bottom && i < 14) {
    const h = i ? s.rr(3.4, 5.4) : 1.2, q = Math.max(r * .42, r - i * taper * r * .5);
    drum(s, x, z, y - h - .05, y, q * s.rr(.94, 1.04), tones[i % tones.length], kind, i * .27);
    y -= h; i++;
  }
}
// the art helpers one map uses: safe boxes plus the seeded random
const kitFor = (a, grid) => { const s = safe(a, grid); s.rr = a.rr; s.pick = a.pick; s.R = a.R; return s; };

/* =====================================================================================================
   1. birthday: a cake the size of a hill on a tablecloth plain. Climb round it, up its cut face, and
      into the sponge. A larder hides under the tablecloth.
   ===================================================================================================== */
const birthday = (() => {
  const TIER2 = [[-17, -8], [-14, -20], [-5, -27], [8, -28], [17, -22], [21, -12], [21, 1], [32, 1], [32, 17], [12, 17], [3, 12], [-9, 9], [-16, 2]];
  const TIER3 = [[-18, -23], [-4, -23], [-1, -20], [-1, -8], [-4, -5], [-18, -5], [-21, -8], [-21, -20]];
  // the frosting climbs
  const EAST = [[31, 2, -12], [31, 5, -6], [29.5, 8, 0], [29, 8, 4]];
  const WEST = [[-33, 2, 9], [-33, 8, -6], [-28, 11, -14], [-21, 14, -15], [-18, 14, -15]];
  const INNER = [[15, 8, -5], [1, 14, -10], [-3, 14, -10]];
  const CROWN = [[-9, 14, -21], [-12, 17, -30], [-6, 20, -37], [2, 22, -35.5], [3, 22, -31]];
  const DRIP = [[6, 0, 32], [12, 2, 31], [20, 6, 26], [22, 8, 16]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 11, skin: 'cloth', rock: 'sponge',
    bands: [{ above: .6, skin: 'berry' }, { above: 6.4, skin: 'vanilla' }, { above: 12.4, skin: 'lilac' }],
    ops: [
      raise(AT(-4, -6, 34), 2, 4),                                            // the great porcelain plate
      paint(AT(-4, -6, 38), { skin: 'plate' }),
      level(POLY(TIER2), 8), paint(POLY(TIER2), { skin: 'mint' }),
      level(POLY(TIER3), 14), paint(POLY(TIER3), { skin: 'cream' }),
      level(AT(3, -28, 6.8), 22), paint(AT(3, -28, 6.8), { skin: 'icing' }),
      level(R4(-5, -4, 7, 20), 2), paint(R4(-5, -4, 7, 20), { skin: 'plate' }),   // the missing slice
      level(R4(10, -33, 17, -26), 5), paint(R4(10, -33, 17, -26), { skin: 'icing' }),   // a slumped dollop on the north face
      level(AT(-30, -31, 7), 4), paint(AT(-30, -31, 7), { skin: 'doily' }),       // the doily jetty
      trail([[-23, 2, -21], [-26, 4, -27]], 5, { skin: 'wafer' }),
      trail(DRIP, 3, { skin: 'icing' }),
      trail(EAST, 4.5, { skin: 'frost' }), trail(WEST, 4, { skin: 'wafer' }), trail(INNER, 4, { skin: 'icing' }), trail(CROWN, 4, { skin: 'icing' }),
      chamber(R4(-14, -13, -5, 1), 2, 5, { skin: 'crumb', rough: 0 }),                    // the sponge cave
      tunnel([[-12, 2, -4], [-22, 2, -4]], 4.5, 4.5, { skin: 'crumb' }),
      tunnel([[-5, 2, -29], [-18, 2, -29]], 4.5, 4.5, { skin: 'crumb' }),          // under the candle stair
      tunnel([[38, 0, 12], [37, -3.4, 21], [33, -7, 30], [29, -7, 33]], 4.5, 5.5, { skin: 'larder', rough: 0 }),   // down into the larder
      chamber(R4(18, 28, 31, 40), -7, 5.6, { skin: 'larder', rough: 0 }),
      level({ rect: [-23, 14, 15, 13] }, 2), level({ rect: [22, 9, 17, 15] }, 8), level({ rect: [-10, -14, 15, 13] }, 14)
    ]
  };
  // big sweets that stand in the way: [x, z, y, width, height, kind]
  const SWEETS = [
    [-36, 18, 1.4, 3, 2.8, 'berry'], [-38, -6, 1.4, 2.4, 2.2, 'gum'], [-36, 1, 1.6, 2.6, 2.4, 'gum'], [-24, -13, 2, 3.2, 3, 'berry'],
    [12, 24, 2, 4, 3, 'present'], [-9, 41, 0, 3, 2.6, 'present'], [37, -16, 0, 4, 3.4, 'present'], [26, -28, 1.6, 2.6, 2.8, 'gum'],
    [14, -34, 2, 3, 2.8, 'berry'], [-30, -3, 2, 2.2, 2, 'berry'], [1, 25, 2, 2.6, 2.4, 'gum'], [-40, 36, 0, 5, 4.2, 'present'],
    [20, -34, 1.4, 4.4, 4, 'present'], [-28, -20, 2, 2, 2, 'gum'],
    [-13, 23.5, 1.4, 5, 4, 'present'], [-7.5, 22, 2, 2.6, 2.4, 'gum']
  ];
  // deep frosting [x0, z0, x1, z1]: soft to wade; the wafer half of each way is quick
  const FROST = [[-17.5, 7, -11, 16], [-11, 13, -3, 19], [19, -22, 25, -17], [-33, -18, -27, -9]];
  const SOFT = [[31.8, 5, -6], [30.7, 7.4, -1]];                                    // the outer half of the east climb
  const sticky = { surf: 'sticky', hide: true, open: true };
  const pieces = [
    ...FROST.map(([x0, z0, x1, z1]) => deck((x0 + x1) / 2, 2.012, (z0 + z1) / 2, x1 - x0, z1 - z0, sticky)),
    ramp([SOFT[0][0], SOFT[0][1] + .012, SOFT[0][2]], [SOFT[1][0], SOFT[1][1] + .012, SOFT[1][2]], 3, sticky),
    ...SWEETS.map(([x, z, y, w, h]) => block(x, z, w, w, y - .6, y + h)),
    column(1, -28, 22, 30, .9, { hide: true }),                                  // the hundredth candle
    // ways up that are not stairs
    climb([7, 2], [7, 7], 2, 8, -PI / 2, 'cloth'),                               // the cut face of the sponge
    { k: 'pad', kind: 'cannon', x: 37, y: 0, z: 9, to: [29, 8, 10], r: 1.2 },    // a party popper
    climb([-1, -20], [-1, -16], 8, 14, PI / 2, 'vine', { when: { flag: 'sugar' } }),
    ladder(28, 17.45, 0, 8, 0, { when: { flag: 'larder' }, shortcut: true, style: 'rope' }),
    zip([3, 22, -22.4], [1, 0, 34], { shortcut: true }),                     // the ribbon off the crown
    zip([-35, 4, -29], [-38, 0, 22], { shortcut: true, when: { flag: 'ribbon' } })
  ];
  const { sites, marks, terraces } = places({
    a: [-23, 2, 14, 14, 12], b: [22, 8, 9, 16, 14], c: [-10, 14, -14, 14, 12], top: [3, 22, -28, 6, 6],
    lm: [-1.5, 22, -28, 3, 3], hide: [24, -7, 34, 8, 8], npc: [-5, 0, 34, 3, 3], s0: [6, 0, 32, 3, 3], s1: [22, 8, 16, 3, 3]
  }, { in: [0, 0, 41], out: [-30, 4, -34] });

  function art(a) {
    const s = landArt(a, pieces, map);
    const WHITE = '#fff6f2', PINK = '#ff7aa8', BLUE = '#7ad8e8', JAM = '#d8334a', SPONGE = '#f2c070', GOLD = '#ffd66a';
    const candle = (x, y, z, h, c, r = .2) => {
      a.box(x, y + h / 2, z, r * 2, h, r * 2, c, 'cloth');
      for (let k = 0; k * .42 < h - .2; k++) a.box(x, y + .25 + k * .42, z, r * 2 + .05, .09, r * 2 + .05, WHITE, 'plain', 0, 0, .14);
      a.box(x, y + h + .1, z, .06, .22, .06, '#3a2a1a');
      a.glow(x, y + h + .34, z, .2, .34, .2, '#ffb02e', 0, .8, 0); a.glow(x, y + h + .42, z, .1, .24, .1, '#fff2b0');
    };
    // every drop off the cake: an icing lip, drips of every length, jam seams and cream rosettes
    const icingOf = y => y > 20 ? '#e8d0ff' : y > 13 ? BLUE : y > 7 ? PINK : WHITE;
    s.rim(2.4, (x, y, z, dx, dz, fall, n) => {
      if (y < 4.5) return;                                                       // the plate has its own rim
      const along = dz ? [1, .18] : [.18, 1], k = (n * 7) % 5, col = icingOf(y);
      a.box(x + dx * .05, y - .16, z + dz * .05, along[0] * 1.04, .34, along[1] * 1.04, col, 'snow');
      if (k < 3) { const h = .45 + k * .55 + ((n * 3) % 4) * .2; a.box(x + dx * .12, y - .3 - h / 2, z + dz * .12, dz ? .5 : .16, h, dz ? .16 : .5, col, 'snow'); a.box(x + dx * .14, y - .34 - h, z + dz * .14, dz ? .34 : .18, .18, dz ? .18 : .34, col, 'snow'); }
      const mid = y - Math.min(3, fall * .5);
      a.box(x + dx * .03, mid, z + dz * .03, along[0], .42, along[1] * .5 + .02, JAM, 'plain');
      a.box(x + dx * .04, mid - 1.5, z + dz * .04, along[0], .2, along[1] * .5 + .02, fall > 4 ? GOLD : SPONGE, 'sand');
      if (n % 3 === 0) { const q = .5 + (n % 2) * .12; a.box(x - dx * .22, y + .1, z - dz * .22, q, .2, q, WHITE, 'snow', 0, n, 0); a.box(x - dx * .22, y + .27, z - dz * .22, q * .55, .16, q * .55, col, 'snow', 0, n + 1, 0); }
      if (n % 11 === 5) candle(x - dx * .2, y, z - dz * .2, .7, [PINK, BLUE, GOLD, '#9aff8a'][n % 4], .1);
    });
    // the plate: a gold-lined porcelain rim
    for (let i = 0; i < 120; i++) {
      const t = i / 120 * TAU, x = -4 + Math.sin(t) * 34.6, z = -6 + Math.cos(t) * 34.6, y = s.at(x, z, 3.5);
      s.box(x, y + .06, z, TAU * 34.6 / 120 * 1.02, .14, .9, i % 2 ? '#eef2ff' : '#dfe4f8', 'metal', 0, t, 0);
      if (i % 2 === 0) { const q = [-4 + Math.sin(t) * 33.4, -6 + Math.cos(t) * 33.4]; a.box(q[0], s.at(q[0], q[1], 3.5) + .02, q[1], 1.1, .04, .22, GOLD, 'metal', 0, t, 0); }
    }
    // the checked tablecloth and its crumbs
    for (let i = -22; i < 22; i++) for (let j = -22; j < 22; j++) {
      const x = i * 2 + 1, z = j * 2 + 1, y = s.at(x, z, 1);
      if ((i + j) & 1 && Math.hypot(x + 4, z + 6) > 38.5 && y > -.2 && y < .2 && s.land.col(x, z)?.length === 1) a.box(x, y + .006, z, 2, .012, 2, '#e8586a', 'cloth');
    }
    for (let i = 0; i < 240; i++) { const x = a.rr(-42, 42), z = a.rr(-42, 42), y = s.at(x, z); a.box(x, y + .05, z, a.rr(.08, .3), .1, a.rr(.08, .26), a.pick([SPONGE, '#dc9c50', PINK, BLUE, GOLD]), 'sand', 0, a.rr(0, PI), 0); }
    // sprinkles on the cake tops
    for (const [x0, z0, x1, z1, y] of [[13, 2, 31, 16, 8], [-20, -22, -2, -6, 14], [-2, -34, 8, -22, 22], [-15, 4, -6, 8, 8]]) for (let i = 0; i < 60; i++) { const x = a.rr(x0, x1), z = a.rr(z0, z1); if (Math.abs(s.at(x, z) - y) < .05) a.box(x, y + .014, z, .42, .018, .11, a.pick([BLUE, GOLD, '#7ad87a', '#c87aff', PINK]), 'plain', 0, a.rr(0, PI), 0); }
    // deep frosting: soft swirls you wade through
    const dollop = (x, y, z, q) => { a.box(x, y + q * .18, z, q, q * .36, q, '#ffd0e2', 'snow', 0, q * 9, 0); a.box(x, y + q * .42, z, q * .6, q * .26, q * .6, WHITE, 'snow', 0, q * 5, 0); a.box(x, y + q * .6, z, q * .28, q * .18, q * .28, '#ffd0e2', 'snow', 0, q * 3, 0); };
    for (const [x0, z0, x1, z1] of FROST) {
      for (let x = x0 + .5; x < x1; x++) for (let z = z0 + .5; z < z1; z++) {
        const edge = x < x0 + 1 || x > x1 - 1 || z < z0 + 1 || z > z1 - 1, h = (x * 7 + z * 13) | 0;
        if (edge && (h & 3) === 0) continue;                                       // a ragged spread
        a.box(x, 2.016 + (h & 1) * .002, z, 1.02, .02, 1.02, (h & 1) ? '#ff8ab8' : '#ff9cc4', 'snow');
        if (h % 4 === 1) dollop(x, 2.02, z, .34 + (h % 3) * .14);
      }
    }
    for (let i = 0; i <= 8; i++) { const u = i / 8, x = SOFT[0][0] + (SOFT[1][0] - SOFT[0][0]) * u, y = SOFT[0][1] + (SOFT[1][1] - SOFT[0][1]) * u, z = SOFT[0][2] + (SOFT[1][2] - SOFT[0][2]) * u; a.box(x, y + .03, z, 3, .03, .8, '#ff8ab8', 'snow', -.45, 0, 0); dollop(x + (i % 2) * .4 - .2, y + .03, z, .4); }
    // gold rings on the china, and a piped rosette and lace doilies on the tiers
    for (const [r, w, c] of [[31.5, .34, GOLD], [30.6, .12, '#9aa8d8'], [27.5, .12, '#9aa8d8']]) for (let i = 0; i < 150; i++) { const t = i / 150 * TAU, x = -4 + Math.sin(t) * r, z = -6 + Math.cos(t) * r, y = s.at(x, z, 3.5); if (Math.abs(y - 2) < .05) a.box(x, 2.008, z, TAU * r / 150 * .96, .012, w, c, 'plain', 0, t, 0); }
    for (let i = 0; i < 80; i++) { const t = i * .24, r = .5 + i * .07; a.box(-11 + Math.sin(t) * r, 14.008 + (i % 3) * .001, -14 + Math.cos(t) * r, .7, .014, .4, i % 9 < 5 ? '#ff9cc0' : '#ffc4da', 'snow', 0, t + PI / 2, 0); }
    ring(a, -11, 14, -14, 6.6, GOLD, 40, .14);
    ring(a, 22, 8, 9, 5.4, WHITE, 40, .8); ring(a, 22, 8.002, 9, 4.4, PINK, 40, .16); ring(a, 22, 8.004, 9, 1.8, WHITE, 18, .5); spokes(a, 22, 8, 9, 2.2, 4.2, WHITE, 12, .3);
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.box(22 + Math.sin(t) * 6.3, 8.01, 9 + Math.cos(t) * 6.3, .8, .012, .8, WHITE, 'cloth', 0, t + PI / 4, 0); }
    ring(a, -23, 2, 14, 6.5, PINK, 36, .3); ring(a, -23, 2.002, 14, 5.6, GOLD, 36, .12);
    // party hats, crackers and curls of ribbon round the door you came by
    const hat = (x, z, c, c2) => { const y = s.at(x, z); for (let k = 0; k < 5; k++) a.box(x, y + .17 + k * .32, z, .95 - k * .18, .34, .95 - k * .18, k % 2 ? c2 : c, 'cloth', 0, x + k * .1, 0); a.box(x, y + 1.78, z, .26, .26, .26, WHITE, 'snow', 0, z, 0); };
    hat(-5.5, 39.5, BLUE, GOLD); hat(5.5, 40.5, PINK, WHITE); hat(9.5, 36, '#9aff8a', PINK);
    for (const [x, z, t, c] of [[-3, 31, .5, JAM], [10.5, 40, -.8, BLUE], [-24, 35, 1.1, '#7a5ad8'], [17, 37.5, .2, GOLD]]) { const y = s.at(x, z); a.box(x, y + .22, z, 1.5, .44, .44, c, 'cloth', 0, t, 0); for (const e of [-1, 1]) a.box(x + Math.cos(t) * e * 1, y + .22, z - Math.sin(t) * e * 1, .5, .32, .32, GOLD, 'cloth', 0, t, 0); }
    // the sweets
    const berry = (x, y, z, q, h) => { a.box(x, y + h * .5, z, q, h * .7, q, '#e8334a', 'scale', 0, x, 0); a.box(x, y + h * .12, z, q * .66, h * .3, q * .66, '#c8203c', 'scale', 0, x, 0); a.box(x, y + h * .9, z, q * .86, h * .12, q * .86, '#4ab04a', 'leaf', 0, z, 0); a.box(x, y + h * 1.02, z, q * .18, h * .22, q * .18, '#3a8a3a', 'leaf'); for (let i = 0; i < 8; i++) { const t = i * PI / 4; a.box(x + Math.sin(t + x) * q * .51, y + h * (.35 + (i % 3) * .16), z + Math.cos(t + x) * q * .51, .14, .18, .14, GOLD, 'plain', 0, t + x, 0); } };
    const gum = (x, y, z, q, h, c) => { a.box(x, y + h * .34, z, q, h * .68, q, c, 'snow', 0, q, 0); a.box(x, y + h * .76, z, q * .76, h * .3, q * .76, c, 'snow', 0, q + .5, 0); a.box(x, y + h * .96, z, q * .42, h * .2, q * .42, c, 'snow', 0, q, 0); for (let i = 0; i < 10; i++) a.box(x + a.rr(-q, q) * .45, y + h * a.rr(.2, .7), z + (i % 2 ? 1 : -1) * q * .52, .12, .12, .12, WHITE); };
    const present = (x, y, z, q, h, c, rib) => { a.box(x, y + h / 2, z, q, h, q, c, 'cloth'); a.box(x, y + h / 2, z, q * .2, h + .06, q + .06, rib, 'plain'); a.box(x, y + h / 2, z, q + .05, h + .05, q * .2, rib, 'plain'); for (const e of [-1, 1]) a.box(x + e * .2 * q, y + h + .16 * q, z, q * .34, .2 * q, q * .2, rib, 'cloth', 0, .4, -e * .5); };
    SWEETS.forEach(([x, z, y, w, h, kind], i) => {
      if (kind === 'berry') berry(x, y, z, w, h); else if (kind === 'gum') gum(x, y, z, w, h, ['#ff5a8a', '#5ad8ff', '#9aff8a', '#c87aff', '#ffd23d'][i % 5]);
      else present(x, y - .3, z, w, h + .3, ['#7a5ad8', '#ff7aa8', '#3fb6c9', '#e8485a'][i % 4], i % 2 ? GOLD : WHITE);
    });
    // candles round the crown and the hundredth one, the tallest thing on the table
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU + .2, x = 3 + Math.sin(t) * 7.3, z = -28 + Math.cos(t) * 7.3; if (s.free(x, 22.6, z, .5, 1.6, .5)) candle(x, 21.4, z, 1.5 + (i % 3) * .5, [GOLD, PINK, BLUE][i % 3], .16); }
    for (let k = 0; k < 9; k++) a.box(1, 22.65 + k * 1.3, -28, 1.5, 1.3, 1.5, k % 2 ? WHITE : '#e8334a', 'cloth', 0, k * .12, 0);
    a.box(1, 34.3, -28, .14, .8, .14, '#3a2a1a');
    a.glow(1, 35.6, -28, 1.3, 2, 1.3, '#ff8a2a', 0, .6, 0); a.glow(1, 36.3, -28, .8, 1.8, .8, '#ffd23a', 0, 1.4, 0); a.glow(1, 35.3, -28, .5, .9, .5, '#fff8d0');
    a.fire(1, 36.5, -28, ['#ff8a2a', '#ffd23a'], 2.4); a.smoke(1, 38.3, -28, ['#d8c8e8', '#fff0f8'], .7);
    // the sponge cave: crumbs, a table with the missing slice, lanterns
    for (let i = 0; i < 40; i++) { const x = a.rr(-14, -6), z = a.rr(-12.5, 0); a.box(x, 2.03, z, a.rr(.2, .6), .06, a.rr(.2, .5), a.pick([SPONGE, '#dc9c50', '#c8844a']), 'sand', 0, a.rr(0, PI), 0); }
    for (const [x, z] of [[-13.4, -12], [-5.8, -12.2], [-13.4, .2]]) { a.glow(x, 4.6, z, .5, .6, .5, '#ffd27a'); a.box(x, 4.95, z, .7, .12, .7, '#8a5a32', 'wood'); a.box(x, 3.2, z, .1, 2.4, .1, '#8a5a32', 'wood'); }
    s.box(-13.6, 2.5, -8, 1, 1, 2.4, '#8a5a32', 'wood'); a.box(-13.6, 3.15, -8, .9, .3, 1.4, SPONGE, 'sand'); a.box(-13.6, 3.35, -8, .9, .14, 1.4, JAM); a.box(-13.6, 3.52, -8, .9, .22, 1.4, PINK, 'snow');
    // the larder: shelves of jars, a cheese wheel, sugar sacks
    for (let i = 0; i < 8; i++) { const x = 19.5 + i * 1.35; a.box(x, -5.4, 39.6, .9, 1.1, .6, ['#e8a0b8', '#a8d8e8', '#f4d080'][i % 3], 'metal'); a.box(x, -4.7, 39.6, .6, .2, .5, '#8a5a32', 'wood'); }
    a.box(24, -6.05, 39.6, 11, .14, .8, '#8a5a32', 'wood');
    for (const [x, z, q] of [[19, 29, 1.2], [20.2, 29.4, .8], [30.2, 38.8, 1.1]]) { a.box(x, -7 + q / 2, z, q, q, q, '#e8dcc8', 'cloth', 0, q, 0); a.box(x, -7 + q + .15, z, q * .5, .3, q * .5, '#c8b898', 'cloth', 0, q, .2); }
    for (const [x, z] of [[18.4, 34], [30.6, 33], [34.6, 24]]) { a.glow(x, -4.2, z, .34, .5, .34, '#ffd27a'); a.box(x, -3.85, z, .5, .1, .5, '#5a4030', 'wood'); }
    // the doily jetty: lace dots
    for (let i = 0; i < 30; i++) { const t = i / 30 * TAU; s.box(-30 + Math.sin(t) * 6.4, 4.03, -31 + Math.cos(t) * 6.4, .6, .05, .6, WHITE, 'cloth', 0, t + PI / 4, 0); }
    // the cake knife stuck in the cloth by the start, a fork, and a folded napkin mountain far off
    for (let k = 0; k < 9; k++) a.box(-13 - k * .12, .2 + k * .75, 38.6, .9 - k * .04, .76, .16, '#dfe4f4', 'metal', 0, .3, .16);
    a.box(-14.2, 7.5, 38.6, .7, 2.2, .5, '#e8334a', 'cloth', 0, .3, .16);
    for (let k = 0; k < 6; k++) a.box(41, 1 + k * 1.2, 36 - k * .2, 3.6 - k * .55, 1.3, 3.6 - k * .55, k % 2 ? '#fbe6ea' : '#e8586a', 'cloth', 0, k * .4, 0);
    // balloons on strings and bunting from the great candle
    [[-40, 17, -8, PINK], [-35, 22, -40, BLUE], [30, 26, -38, GOLD], [42, 18, 2, '#9aff8a'], [-41, 24, 30, '#ff5a5a'], [36, 14, 40, BLUE]].forEach(([x, y, z, c], i) => {
      const g = a.group(x, y, z, b => { b.box(0, 0, 0, 2.6, 3.2, 2.6, c, 'cloth'); b.box(0, 0, 0, 3.1, 2.4, 2, c, 'cloth'); b.box(0, 0, 0, 2, 2.4, 3.1, c, 'cloth'); b.box(0, -1.8, 0, .5, .4, .5, c, 'cloth'); for (let k = 0; k < 8; k++) b.box(Math.sin(k) * .2, -2.4 - k * .8, 0, .08, .85, .08, WHITE); b.box(-.7, .8, 1.56, .5, .8, .04, WHITE); });
      a.anim((dt, t) => { g.position.y = y + Math.sin(t * .7 + i) * .8; g.rotation.z = Math.sin(t * .5 + i * 2) * .08; });
    });
    for (const [px, py, pz] of [[-30, 17, 3], [33, 19, -12], [27, 17, 28]]) {
      cord(a, [1, 31, -28], [px, py, pz], '#f4ecd8', .08, 2, 1.4);
      for (let i = 1; i < 22; i++) { const u = i / 22; a.box(1 + (px - 1) * u, 31 + (py - 31) * u - Math.sin(u * PI) * 2 - .42, -28 + (pz + 28) * u, .55, .65, .08, [PINK, BLUE, GOLD, '#9aff8a'][i % 4], 'cloth', 0, Math.atan2(px - 1, pz + 28) + PI / 2, 0); }
      for (let y = s.at(px, pz); y < py; y += 2) a.box(px, y + 1, pz, .36, 2, .36, (y & 2) ? WHITE : '#e8334a', 'cloth');
    }
    a.sparkle(-10, 18, -14, 9, [PINK, GOLD, BLUE], 3, -.5); a.sparkle(-23, 6, 14, 8, [WHITE, PINK], 2, -.4); a.sparkle(1, 26, -28, 6, [GOLD, WHITE], 3, .3);
  }

  const map = {
    id: 'birthday', name: 'The Birthday Siege', line: 'She is a hundred today. Somebody bit her cake.', feel: 'wacky',
    theme: { sky: ['#4a2a8a', '#ffc0d4'], fog: [52, 140], sun: '#fff0d8', light: [.96, .84, .9], air: ['#ff5a8a', '#ffd23d', '#5ad8ff', '#7aff9a'], abyss: { type: 'cloud', colors: ['#b878b8', '#e8a8c8', '#ffe4ec'] } },
    floorY: -16, land,
    palette: { top: '#f6dcae', side: '#e8a860', under: '#a86a3a', trim: '#fff6f2', pattern: 'sand' },
    skins: {
      cloth: { top: '#fbe6ea', side: '#e8a0b0', under: '#a85a70', trim: '#ffffff', pattern: 'cloth' },
      sponge: { top: '#f2c070', side: '#dc9c50', under: '#8a5428', trim: '#fff6f2', pattern: 'sand' },
      berry: { top: '#ffa8c8', side: '#e8789c', under: '#a84a6a', trim: '#ffe0ec', pattern: 'sand' },
      vanilla: { top: '#fff0c8', side: '#eab45c', under: '#8a5428', trim: '#ffffff', pattern: 'sand' },
      lilac: { top: '#e8d8ff', side: '#a888d8', under: '#6a4a9a', trim: '#ffffff', pattern: 'sand' },
      plate: { top: '#f0f0fa', side: '#c8cce4', under: '#8a90b8', trim: '#ffd66a', pattern: 'plain' },
      mint: { top: '#bce8d4', side: '#f0c078', under: '#8a5428', trim: '#ff8ab8', pattern: 'snow' },
      cream: { top: '#fff0dc', side: '#e8a860', under: '#8a5428', trim: '#ff8ab8', pattern: 'snow' },
      icing: { top: '#fdf0f4', side: '#ff98b8', under: '#c8607e', trim: '#ffffff', pattern: 'snow' },
      frost: { top: '#ffa8c8', side: '#e87098', under: '#a84a6a', trim: '#ffe0ec', pattern: 'snow' },
      deep: { top: '#ff86b4', side: '#e87098', under: '#a84a6a', trim: '#ffe0ec', pattern: 'snow' },
      wafer: { top: '#e8b868', side: '#b87a38', under: '#7a4a20', trim: '#fff0c8', pattern: 'wood' },
      doily: { top: '#f4e4f0', side: '#c8b0d0', under: '#8a6a98', trim: '#ffd66a', pattern: 'cloth' },
      crumb: { top: '#eeb870', side: '#c8844a', under: '#7a4a28', trim: '#ffd8e4', pattern: 'sand' },
      larder: { top: '#b88a5a', side: '#8a5a38', under: '#4a2a18', trim: '#e8c898', pattern: 'wood' }
    },
    pieces,
    flags: ['sugar', 'larder', 'ribbon'],
    switches: [
      { flag: 'sugar', k: 'lever', at: [-17, 14, -9], mode: 'once' },
      { flag: 'larder', k: 'lever', at: [28.5, -7, 36], mode: 'once' },
      { flag: 'ribbon', k: 'bell', at: [-33.5, 4, -32], mode: 'once' }
    ],
    volumes: [
      { k: 'dark', x: 24.5, y: -8, z: 34, w: 13, h: 7, d: 13, ambient: .6 },
      { k: 'dark', x: -9.5, y: 1, z: -6, w: 9, h: 5.6, d: 15, ambient: .6 }
    ],
    lights: [{ at: [-9.5, 4.5, -6], r: 8 }, { at: [24, -4, 34], r: 10 }, { at: [35, -2, 24], r: 5 }],
    start: [0, 0, 36], exit: [-30, 4, -30],
    checkpoints: [[0, 0, 36], [-23, 2, 14], [22, 8, 9], [-10, 14, -14], [3, 22, -28], [-30, 4, -30]],
    sites, marks, terraces, graph: 'a+b > c > top',
    gates: [
      gate('g1', -24.1, 12.7, -14.6, 4.6, 1.71, ['a', 'b']),                     // the wafer climb
      gate('g2', 1.9, 13.6, -9.4, 7, -1.87, ['a', 'b']),                           // the icing ramp from the second tier
      gate('g3', -10.3, 15.4, -25, 4.6, -2.82, ['c'])                            // the way up to the candles
    ],
    zones: [{ x: 3, y: 22, z: -28, r: 8, h: 5, pitch: .72, dist: 8.2 }],
    secrets: [[13, 5, -30], [-3, 22, -28], [29, -7, 38]],
    chests: [[-35, 2, -3], [30, 8, 4], [-12, 2, -11], [20, -7, 38]],
    nooks: [[13, 5, -30], [-3, 22, -28], [29, -7, 38], [-12, 2, -11], [-33, 4, -33]],
    find: { id: 'birthday_present', name: 'The Present That Hops', at: [28, 8, 4], r: 2, v: 'POSE', p: { seq: [1] } },
    mechanic: { id: 'deep_frosting', family: 'sticky' },
    props: ['gumdrop boulders', 'sugar piping rails', 'paper crowns', 'fallen presents', 'party popper pads', 'hundred candles', 'cake knife', 'candy canes'],
    cast: 'birthday', hazard: null,
    arrive: { style: 'walk', name: 'The candle door', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the candle door', prop() {} },
    art
  };
  return map;
})();

/* =====================================================================================================
   2. sky_stalk: a green root valley with warrens under it, and one beanstalk as thick as a tower rising
      out of the middle. Up by root trails, vines, tendril swings and leaves, to a bud in the cloud.
   ===================================================================================================== */
const sky_stalk = (() => {
  const EAST = [[36, 0, 27], [39, 7, 13], [37, 12, 3], [31, 14, -2]];          // the root trail up to the knot
  const VINE = [[13, 14, 6], [2, 16.5, 8.5], [-10, 20, 5], [-19, 22.8, -1], [-19, 24, -11]];   // the great vine, knot to sag leaf
  const BUD = [[-7, 24, -22], [1, 24, -23], [-2.4, 24, -34]];
  const land = {
    cell: 1, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 21, skin: 'meadow', rock: 'root',
    bands: [{ above: 9, skin: 'vinewall' }, { above: 27, skin: 'budwall' }],
    ops: [
      { op: 'bumps', shape: R4(-12, 26, 30, 45), amp: .14, freq: .2 },
      raise(LINE([[-45, -45], [45, -45]], 7, .5), 9, 0),                           // the mossy banks of the valley
      raise(LINE([[-45, -44], [-45, -26]], 7, .8), 7, 5),
      raise(LINE([[45, 44], [45, 30]], 9, .8), 6, 5),
      level(AT(-18, 12, 11, .1), 4), paint(AT(-18, 12, 11, .1), { skin: 'leafturf' }),         // A: the first leaf mound
      level(POLY([[12, -12], [28, -12], [32, -7], [32, 6], [28, 9], [12, 9]]), 14),              // B: the knot
      paint(R4(10, -13, 33, 10), { skin: 'bark' }),
      level(POLY([[-26, -28], [-9, -28], [-6, -25], [-6, -13], [-10, -10], [-23, -10], [-26, -13]]), 24),     // C: the sag leaf
      paint(R4(-27, -29, -5, -9), { skin: 'leafturf' }),
      level(AT(-33, 0, 6.2), 12), paint(AT(-33, 0, 6.2), { skin: 'leafturf' }),       // a root shelf
      level(R4(-27, -4, -21, 3), 22.6),                                                 // the ledge over it
      level(AT(2, -8, 5.6, .12), 45),                                                 // the stalk itself
      level(AT(40, -13, 3.6), 14), paint(AT(40, -13, 3.6), { skin: 'leafturf' }),       // a root pillar out on the tendril
      level(AT(6, -34, 5.6), 36), paint(AT(6, -34, 5.6), { skin: 'bud' }),            // the cloud bud
      level(AT(-41, 17, 5.2, .05), 6),                                                // the mound over the hollow
      level(AT(-37, 35, 6), 8), paint(AT(-37, 35, 6), { skin: 'leafturf' }),          // the tendril curl (way out)
      trail([[-11, 0, 31], [-17, 4, 21]], 5, { skin: 'soil' }),
      trail([[1, 0, 15], [-9, 4, 12]], 4.5, { skin: 'soil' }),
      trail([[-18, 0, 41], [-27, 4, 40], [-34, 8, 36]], 4.5, { skin: 'soil' }),
      trail(EAST, 4.5, { skin: 'soil' }), trail(VINE, 4.6, { skin: 'vine' }), trail(BUD, 4.2, { skin: 'vine' }),
      // root buttresses snaking over the floor
      { op: 'ridge', pts: [[6, 5, -3], [13, 3, 16], [22, 2.5, 19], [28, 2.5, 30]], w: 2.6 },
      { op: 'ridge', pts: [[-3, 4, -12], [-12, 3, -20], [-19, 2.5, -30]], w: 2.6 },
      // inside the stalk, and arches under the great vine
      chamber(AT(2, -8, 3.8), 0, 7, { skin: 'pith', rough: 0, dome: 2 }),
      tunnel([[2, 0, 4], [2, 0, -6]], 3.8, 4.8, { skin: 'pith', rough: 0 }),
      tunnel([[2, 0, -10], [2, 0, -17]], 3.8, 4.8, { skin: 'pith', rough: 0 }),
      tunnel([[5, 0, 0], [5, 0, 16]], 5.5, 6.5, { skin: 'soil' }),                 // through the root of the great vine
      // the warren under the valley
      tunnel([[29, 0, 14], [22, -3, 14], [15, -6, 16], [11, -6, 19]], 4.2, 4.6, { skin: 'warren', rough: 0 }),
      chamber(R4(3, 17, 15, 27), -6, 4.6, { skin: 'warren', rough: 0 }),
      tunnel([[6, -6, 24], [0, -3, 25], [-7, 0, 24]], 4.2, 4.6, { skin: 'warren', rough: 0 }),
      // the hollow under the west mound
      chamber(AT(-39.8, 16, 3.4), 0, 4.2, { skin: 'warren', rough: 0 }),
      tunnel([[-39, 0, 15], [-33, 0, 12.5]], 3.6, 4.2, { skin: 'warren', rough: 0 }),
      level({ rect: [-18, 12, 13, 13] }, 4), level({ rect: [20, -2, 13, 13] }, 14), level({ rect: [-16, -20, 13, 13] }, 24),
      { op: 'raise', shape: { rect: [0.5, -32.5, 1, 1] }, y: 24 }       // a slot in the rock a goblin could drop into and never leave: filled
    ]
  };
  const pieces = [
    helix(6, -34, 8.4, 3.2, 24, 36, -PI / 2, -PI * 1.5, { skin: 'vine', look: 'branch' }),
    deck(6, 36, -26.8, 3.2, 3.6, { skin: 'young' }),
    // the sagging leaf: walk out to the tip and it lowers you to the hollow
    deck(-30.5, 4, 12, 8, 6, { skin: 'young', open: true, tilt: { max: .45, by: 'weight', pivot: 'e' } }),
    climb([17, 9], [21, 9], 0, 14, 0, 'vine'),                                    // straight up the knot
    climb([-27, -2], [-27, 2], 12, 22.6, -PI / 2, 'vine'),                          // shelf to ledge
    { k: 'pad', kind: 'leaf', x: -26.5, y: 4, z: 7, to: [-32, 12, 1], h: 3 },
    { k: 'pad', kind: 'leaf', x: 27, y: 0, z: -18, to: [25, 14, -8], h: 4 },
    { k: 'vineswing', id: 'tendril', pivot: [35, 35, -8], a: [31.6, 14, -4.6], b: [39.4, 14, -11.6], dur: 1.8, style: 'vine' },
    lift(10.4, .06, -8, 3, 3, [0, 13.94, 0], { skin: 'young', mode: 'call', when: { flag: 'sap' } }),
    lift(14, .06, 10.6, 3, 3, [0, 13.94, 0], { skin: 'young', mode: 'call', when: { flag: 'vine' }, shortcut: true }),
    zip([2, 36, -30], [-36, 8, 34], { shortcut: true })                           // the long tendril home
  ];
  const { sites, marks, terraces } = places({
    a: [-18, 4, 12, 14, 14], b: [20, 14, -2, 14, 14], c: [-16, 24, -20, 14, 14], top: [6, 36, -34, 6, 6],
    lm: [2, 0, -8, 4, 4], hide: [-39.5, 0, 15, 4, 4], npc: [-3.5, 0, 32, 3, 3], s0: [13, 14, 6, 3, 3], s1: [-18, 24, -13, 3, 3]
  }, { in: [0, 0, 39], out: [-38, 8, 38] });

  function art(a) {
    const s = landArt(a, pieces, map);
    const G = ['#1f5a36', '#2a7038', '#3a8a3a', '#4aa03c', '#62b640', '#7ecb46'], VEIN = '#d8f890', DEW = '#e8fbff';
    const tint = y => G[Math.max(0, Math.min(5, Math.floor((y + 16) / 12)))];
    const CX = 2, CZ = -8;
    // the stalk: thick vines twisting round the core, far up into the cloud
    for (let k = 0; k < 6; k++) for (let i = 0, y = 7; y < 60; y += 1.15, i++) {
      const t = k * TAU / 6 + y * .13, thin = Math.max(.45, 1 - Math.max(0, y - 40) * .025), R = 6 * thin;
      const w = (k % 2 ? 1 : 1.6) * thin;
      s.box(CX + Math.sin(t) * R, y, CZ + Math.cos(t) * R, w, 1.5, w, tint(y + (k % 3) * 6), 'bark', 0, t, (k % 2 ? 1 : -1) * .14);
      if (i % 9 === 3 && k % 2 === 0) { s.box(CX + Math.sin(t) * (R + 1.1), y, CZ + Math.cos(t) * (R + 1.1), .3, .3, 1.8, '#a8d860', 'bark', .2, t, 0); s.box(CX + Math.sin(t) * (R + 2.1), y + .3, CZ + Math.cos(t) * (R + 2.1), .3, .9, .3, '#c8ec78', 'leaf', 0, t, .4); }
    }
    for (let y = 45; y < 62; y += 4) drum(a, CX, CZ, y, y + 4.05, Math.max(1.6, 4.4 - (y - 45) * .16), tint(y), 'bark', y * .11);
    // a great leaf: blade and midrib, on a stem back to the stalk
    const leaf = (x, y, z, len, yaw, c1, c2) => {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, w = Math.sin(u * PI * .92 + .12) * len * .52; s.box(x + fx * (u - .5) * len, y - Math.abs(u - .5) * len * .09 - (i % 2) * .012, z + fz * (u - .5) * len, w, .22, len / 9 + .06, i % 2 ? c1 : c2, 'leaf', 0, yaw, 0); }
      s.box(x, y + .13, z, .22, .06, len * .9, VEIN, 'plain', 0, yaw, 0);
    };
    for (let i = 0; i < 15; i++) {
      const t = i * 2.4, y = 13 + i * 3.1, len = 6 + (i % 3) * 2, R = 7 + len * .5;
      leaf(CX + Math.sin(t) * R, y, CZ + Math.cos(t) * R, len, t, G[3 + (i % 2)], G[2 + (i % 2)]);
      cord(a, [CX + Math.sin(t) * 5.6, y - 2.4, CZ + Math.cos(t) * 5.6], [CX + Math.sin(t) * (R - len * .45), y - .4, CZ + Math.cos(t) * (R - len * .45)], '#4a8a34', .5, -.8, 1.6, 'bark');
    }
    // roots spilling over the floor from the foot of the stalk
    for (let i = 0; i < 11; i++) { const t = i / 11 * TAU + .2; cord(s, [CX + Math.sin(t) * 5.5, 5, CZ + Math.cos(t) * 5.5], [CX + Math.sin(t) * 10.5, s.at(CX + Math.sin(t) * 10.5, CZ + Math.cos(t) * 10.5, 3) - .3, CZ + Math.cos(t) * 10.5], '#6a8a34', 1, -.6, 1.2, 'bark'); }
    // curled edges and dew round the leaf rooms
    for (const [x, y, z, r, c1, c2] of [[-18, 4, 12, 11.4, G[4], G[5]], [-16, 24, -19, 10.6, '#3f9a54', '#66c070'], [-37, 8, 35, 6.2, '#a6d456', '#c8ec78']]) {
      const n = Math.round(r * 4.4);
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU, h = .7 + Math.abs(Math.sin(i * .9)) * 1.4 + (i % 2) * .4, R = r + .42;
        if (!s.box(x + Math.sin(t) * R, y + h / 2 - .7, z + Math.cos(t) * R, TAU * R / n * 1.05, h, .34, i % 2 ? c1 : c2, 'leaf', .34, t, 0)) continue;
        if (i % 4 === 1) a.glow(x + Math.sin(t) * (R + .3), y + h - .3, z + Math.cos(t) * (R + .3), .34, .34, .34, DEW, .5, t, .5);
      }
    }
    // leaf veins on the floors and growth rings on the knot
    for (const [x, y, z, r, base] of [[-18, 4, 12, 9.5, 2.55], [-16, 24, -20, 9, -1], [-37, 8, 35, 5, .9]]) {
      stripe(a, x - Math.sin(base) * r, z - Math.cos(base) * r, x + Math.sin(base) * r, z + Math.cos(base) * r, y, .46, VEIN);
      for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) { const px = x + Math.sin(base) * i * r * .22, pz = z + Math.cos(base) * i * r * .22, L = r * (.62 - Math.abs(i) * .08), t = base + e * 1.05; stripe(a, px, pz, px + Math.sin(t) * L, pz + Math.cos(t) * L, y + .002 * e, .15, VEIN); }
    }
    for (let i = 0; i < 6; i++) ring(a, 21, 14 + i * .0006, -2, 1.2 + i * 1.35, i % 2 ? '#c89a5a' : '#8a5a30', 14 + i * 6, .2);
    // grass, clover and daisies all over the floor
    for (let i = 0; i < 1100; i++) {
      const x = a.rr(-44, 44), z = a.rr(-44, 44), y = s.at(x, z, 26);
      if (!s.land.floor(x, z, y - .1, y + .1)) continue;
      if (i % 9 === 0) { a.box(x, y + .2, z, .06, .4, .06, G[3], 'leaf'); a.box(x, y + .42, z, .24, .08, .24, i % 2 ? '#fff6e0' : '#ffd84a', 'plain', 0, i, 0); }
      else for (let k = 0; k < 3; k++) a.box(x + (k - 1) * .14, y + .11, z + (k % 2) * .1, .07, a.rr(.16, .3), .07, G[2 + (i + k) % 4], 'leaf', 0, i, (k - 1) * .3);
    }
    // ferns in clumps, big fallen leaves lying flat, and bell flowers taller than a goblin's knee
    for (const [x, z] of [[-9, 27], [9, 29], [-6, 41], [20, 36], [24, 41], [-30, 24], [33, -28], [14, -30], [-34, -20], [-18, -34], [-40, 2], [26, 26], [-2, 20], [40, -2], [10, -18]]) for (let i = 0; i < 16; i++) {
      const t = i * 2.4, r = .3 + (i % 4) * .5, px = x + Math.sin(t) * r, pz = z + Math.cos(t) * r, y = s.at(px, pz, 6), h = .35 + (i % 3) * .28;
      a.box(px, y + h / 2, pz, .12, h, .12, G[2 + i % 3], 'leaf', Math.cos(t) * .5, 0, -Math.sin(t) * .5);
      if (i % 5 === 0) { a.box(px, y + h + .1, pz, .34, .22, .34, i % 2 ? '#8ab8ff' : '#ffb8e8', 'cloth', 0, t, 0); a.glow(px, y + h - .04, pz, .14, .1, .14, '#fff6c0'); }
    }
    for (const [x, z, t, q] of [[5, 38, .7, 4.4], [-14, 36, 2.2, 3.6], [30, 36, -.6, 5], [-6, -30, 1.4, 4], [34, -20, 2.8, 3.4], [16, 24, .2, 3], [-36, -34, 1, 4.6]]) {
      const y = s.at(x, z, 6), fx = Math.sin(t), fz = Math.cos(t);
      for (let i = 0; i < 7; i++) { const u = (i + .5) / 7, w = Math.sin(u * PI * .9 + .15) * q * .55; a.box(x + fx * (u - .5) * q, y + .02 + (i % 2) * .004, z + fz * (u - .5) * q, w, .03, q / 7 + .04, i % 2 ? '#9ac84a' : '#b8d860', 'leaf', 0, t, 0); }
      a.box(x, y + .05, z, .14, .02, q * 1.2, '#e8f8a8', 'plain', 0, t, 0);
    }
    // toadstools, pebbles and fallen leaves where the paths bend
    const cap = (x, z, q, c) => { const y = s.at(x, z, 12); s.box(x, y + q * .4, z, q * .36, q * .8, q * .36, '#f0e8d0', 'bone'); s.box(x, y + q * .9, z, q * 1.3, q * .32, q * 1.3, c, 'cloth', 0, x, 0); s.box(x, y + q * 1.14, z, q * .8, q * .22, q * .8, c, 'cloth', 0, x, 0); a.box(x + q * .3, y + q * 1.07, z, q * .24, .05, q * .24, '#ffffff'); };
    for (const [x, z, q, c] of [[13, 38, 1.6, '#e8485a'], [-30, 26, 1.2, '#e8883a'], [38, -12, 2, '#e8485a'], [-24, -12, 1.4, '#c86ae8'], [18, -38, 1.7, '#e8883a'], [-41, 44, 2, '#e8485a'], [41, 38, 1.3, '#e8b03a'], [8, 34, .8, '#e8485a']]) cap(x, z, q, c);
    // bean pods hang fat and lumpy
    const pod = (x, y, z, turn) => { cord(a, [x, y + 3, z], [x, y, z], '#4a8a34', .2, 0, 1, 'bark'); for (let k = 0; k < 6; k++) a.box(x + Math.sin(turn) * k * k * .06, y - k * .72, z + Math.cos(turn) * k * k * .06, 1.1 - Math.abs(k - 2.5) * .18, .9, 1.1 - Math.abs(k - 2.5) * .18, k % 2 ? '#8ac83a' : '#a0d848', 'leaf', 0, turn, 0); };
    pod(-28, 17, 26, .4); pod(33, 18, 12, 2); pod(-29, 22, -26, 4); pod(9, 33, -18, 3.4); pod(-8, 30, -36, 1); pod(17, 34, -37, 5.2); pod(-35, 17, 41, 2.4);
    // aphid barricades and ladybird shells
    const aphid = (x, z) => { const y = s.at(x, z, 26); if (!s.free(x, y + .5, z, 1.2, 1, 1.2)) return; a.box(x, y + .45, z, .9, .7, 1.1, '#b8e060', 'scale', 0, x, 0); a.box(x, y + .9, z, .5, .34, .6, '#c8f070', 'scale', 0, x, 0); a.glow(x - .2, y + .7, z + .55, .14, .14, .06, '#2a1a10'); a.glow(x + .2, y + .7, z + .55, .14, .14, .06, '#2a1a10'); };
    for (const [x, z] of [[30.6, -10], [-24, -27], [-8, -27], [31, 7.6]]) aphid(x, z);
    const ladybird = (x, z, q) => { const y = s.at(x, z, 26); a.box(x, y + q * .35, z, q * 1.6, q * .7, q * 1.6, '#e8403a', 'cloth', 0, .5, 0); a.box(x, y + q * .8, z, q * 1.1, q * .34, q * 1.1, '#e8403a', 'cloth', 0, .5, 0); for (const [dx, dz] of [[-.4, .3], [.45, -.2], [0, -.5]]) a.box(x + dx * q, y + q * .98, z + dz * q, q * .34, q * .1, q * .34, '#1a1020', 'plain', 0, .5, 0); a.box(x + q * .5, y + q * .3, z + q * .8, q * .7, q * .5, q * .6, '#1a1020', 'plain', 0, .5, 0); };
    for (const [x, z, q] of [[40, -30, 1.8], [-40, -26, 1.3], [-10, 43, 1.5]]) ladybird(x, z, q);
    // curled tendrils where you leave
    { const curl = i => { const t = i * .36, r = 3 - i * .085; return [-42.6 + Math.cos(t) * r * .4, 10 + i * .28 + Math.sin(t) * r, 40 + Math.cos(t) * r * .5]; }; cord(a, [-41.5, 6, 39], curl(0), '#5a9a38', .8, 0, 1, 'bark'); for (let i = 0; i < 30; i++) cord(a, curl(i), curl(i + 1), i % 2 ? '#8ad050' : '#a8e060', .55 - i * .009, 0, 1, 'bark'); }
    // sap tap inside the stalk, and pith glow
    a.box(.2, 1.1, -11.2, .5, .5, .4, '#c87a1a', 'metal'); a.glow(.2, .8, -11.3, .14, .4, .14, '#ffb84a'); a.drip(.2, .7, -11.3, '#ffb84a');
    for (const [x, y, z] of [[-.8, 4.6, -10.6], [4.8, 5, -6], [2, 6.6, -9]]) { a.glow(x, y, z, .34, .34, .34, '#d8ff8a', .6, x, .6); }
    for (const [x, z] of [[11.6, 24.4], [4.4, 19], [27, 12.6], [-41.4, 17]]) { const y = s.at(x, z, -.5); a.glow(x, y + 1.2, z, .34, .3, .34, '#9affd8'); a.box(x, y + .6, z, .1, 1.2, .1, '#f0e8d0', 'bone'); }
    // cloud rings round the top of the world
    const cloud = (x, y, z, q) => { for (let k = 0; k < 5; k++) { const r = q * (k ? .55 : 1), dx = k ? (k < 3 ? -1 : 1) * q * .9 : 0, dz = k ? (k % 2 ? -1 : 1) * q * .4 : 0; a.glow(x + dx, y - k * .05, z + dz, r * 1.7, r * .5, r * 1.5, '#e4f4ea', 0, k * .5, 0); a.glow(x + dx, y + r * .34 - k * .02, z + dz, r * 1.2, r * .3, r * 1.1, '#ffffff', 0, k * .9, 0); } };
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + .4; cloud(CX + Math.sin(t) * (15 + (i % 3) * 5), 50 + (i % 4) * 2, CZ + Math.cos(t) * (15 + (i % 3) * 5), 3 + (i % 3)); }
    for (const [x, y, z, q] of [[52, 8, 24, 3], [50, 22, -22, 4], [-54, 16, -30, 4], [28, 30, 50, 3.4]]) cloud(x, y, z, q);
    a.sparkle(2, 34, -8, 9, ['#d8ff8a', '#ffffff'], 5, .8); a.sparkle(6, 39, -34, 6, ['#ffffff', '#e4f4ea'], 3, .2); a.sparkle(9, -3, 21, 4, ['#9affd8'], 2, .2); a.sparkle(2, 3, -8, 3, ['#d8ff8a'], 2, .5);
  }

  const map = {
    id: 'sky_stalk', name: 'The Colossal Beanstalk', line: 'The stalk is tired of holding everyone up.', feel: 'open',
    theme: { sky: ['#1c7ec4', '#d4f4c4'], fog: [55, 150], sun: '#fff6c0', light: [.82, .94, .74], air: ['#d8ff8a', '#ffffff'], abyss: { type: 'cloud', colors: ['#8fc4ae', '#cbead0', '#f6fff0'] } },
    floorY: -18, land,
    palette: { top: '#6db446', side: '#3f7c34', under: '#27552a', trim: '#cdf28c', pattern: 'leaf' },
    skins: {
      meadow: { top: '#66a83e', side: '#76583a', under: '#452f1a', trim: '#a8e060', pattern: 'leaf' },
      root: { top: '#8a6a44', side: '#76583a', under: '#452f1a', trim: '#c8a878', pattern: 'bark' },
      vinewall: { top: '#5e9838', side: '#4a8434', under: '#2a5424', trim: '#cdf28c', pattern: 'bark' },
      budwall: { top: '#d8f0a0', side: '#8ab850', under: '#5a8030', trim: '#ffffff', pattern: 'leaf' },
      leafturf: { top: '#70b848', side: '#41803a', under: '#27552a', trim: '#d4f490', pattern: 'leaf' },
      young: { top: '#a6d456', side: '#5e9838', under: '#3a6a2a', trim: '#f4ffb0', pattern: 'leaf' },
      vine: { top: '#c4a862', side: '#6e7a30', under: '#3e5424', trim: '#e4f49c', pattern: 'wood' },
      bark: { top: '#b0824a', side: '#6a4a28', under: '#452f1a', trim: '#e8c888', pattern: 'wood' },
      soil: { top: '#b08a54', side: '#7a5030', under: '#523418', trim: '#c8f08a', pattern: 'sand' },
      pith: { top: '#c8d888', side: '#8aa050', under: '#5a7030', trim: '#f4ffb0', pattern: 'bark' },
      warren: { top: '#8a6a48', side: '#5a3e28', under: '#38261a', trim: '#c8a878', pattern: 'sand' },
      bud: { top: '#e4f8b0', side: '#8ab850', under: '#5a8030', trim: '#ffffff', pattern: 'leaf' }
    },
    pieces,
    flags: ['sap', 'vine'],
    switches: [{ flag: 'sap', k: 'valve', at: [.2, 0, -10.2], mode: 'once' }, { flag: 'vine', k: 'lever', at: [5, -6, 25], mode: 'once' }],
    volumes: [
      { k: 'dark', x: 9, y: -7, z: 22, w: 14, h: 6, d: 12, ambient: .6 },
      { k: 'dark', x: -40, y: -1, z: 16, w: 8, h: 5.5, d: 8, ambient: .6 }
    ],
    lights: [{ at: [11.6, -4.5, 24.4], r: 8 }, { at: [4.4, -4.5, 19], r: 7 }, { at: [-41.4, 1.8, 17], r: 7 }],
    start: [0, 0, 34], exit: [-37, 8, 35],
    checkpoints: [[0, 0, 34], [-18, 4, 12], [20, 14, -2], [-16, 24, -20], [6, 36, -34], [-37, 8, 35]],
    sites, marks, terraces, graph: 'a|b > c > top',
    gates: [
      gate('g1', -19, 23.6, -7, 4.8, 0, ['a', 'b'], true),                        // across the great vine
      gate('g2', -1.6, 24.56, -37.65, 4.6, 2.69, ['c'])                             // the stair round the bud
    ],
    zones: [
      { x: 6, y: 30, z: -34, r: 10.5, h: 7, yaw: 'path', pitch: .82, dist: 7.6 }
    ],
    secrets: [[2, 0, -16], [-40.8, 0, 16], [29, 14, -9]],
    chests: [[41, 14, -14], [13, -6, 26], [28.5, 14, -9.5], [-25, 24, -26], [2.5, 0, -15.5]],
    nooks: [[41, 14, -14], [2, 0, -16], [-40.8, 0, 16], [13, -6, 26], [29, 14, -9], [-33, 12, -4]],
    find: { id: 'stalk_pod', name: 'The Rattling Bean Pod', at: [28, 14, 4.5], r: 2, v: 'BEAT', p: { bpm: 90, hits: 4, act: 'stand' } },
    mechanic: { id: 'weight_dip', family: 'weight tilt' },
    props: ['curled leaf hammocks', 'ladybird shells', 'aphid barricades', 'bean pods', 'dew globes', 'glow caps', 'sap tap'],
    cast: 'seed', hazard: null,
    arrive: { style: 'walk', name: 'The shoot arch', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the bean arch', prop() {} },
    art
  };
  return map;
})();

/* =====================================================================================================
   3. river_sea: the sea bed laid bare under a standing wall of water. Reef hills and coral chimneys,
      caves through the rock, a turtle that walks up the slope, and a tide that floats you to high places.
   ===================================================================================================== */
const river_sea = (() => {
  const SHORE = [[32, 4, 31], [21, 0, 31]];                                       // the beach down to the low reef
  const BEACH = [[38, 4, 13], [40, -1, 1], [34.5, -6, -10]];                      // and down to the sea bed
  const ROUND = [[-4, -6, 41], [-16, -1, 37], [-28, 3, 36], [-37, 6, 28], [-35, 8, 20], [-30, 8, 20]];   // round behind the clam
  const KELP = [[-27, 8, 12], [-32, 11, 1], [-32, 13, -9], [-27, 14, -17], [-22, 14, -18]];              // the kelp stair
  const PEARL = [[19, 8, -10], [9, 11, -15], [-2, 14, -18], [-10, 14, -18]];                              // the pearl road
  const DUNE = [[33, 4, 11], [27, 8, 2], [25, 8, -2]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: -6, seed: 33, skin: 'seabed', rock: 'reefrock',
    bands: [{ above: -3, skin: 'coralwall' }, { above: 3, skin: 'pearlwall' }, { above: 9.5, skin: 'kelpwall' }, { above: 18, skin: 'shellwall' }],
    ops: [
      { op: 'bumps', shape: R4(-44, -44, 44, 44), amp: .18, freq: .13 },
      // the rim of the sea floor
      raise(LINE([[-44, 44], [-44, -30]], 6, .35), 2), raise(LINE([[44, 44], [44, -44]], 5, .35), 4),     // sheer: a slope here wedged goblins against the edge
      level(POLY([[27, 10], [45, 10], [45, 36], [30, 36], [27, 30]]), 4), paint(R4(26, 9, 45, 37), { skin: 'beach' }),     // S shell beach
      level(POLY([[7, 18], [20, 18], [23, 22], [23, 33], [18, 35], [8, 34], [5, 30], [5, 22]], .2), 0), paint(R4(4, 17, 24, 36), { skin: 'reef' }),   // A low reef
      level(POLY([[-29, 10], [-15, 10], [-12, 14], [-12, 28], [-30, 28], [-31, 23], [-31, 13]]), 8), paint(R4(-32, 9, -11, 29), { skin: 'pearlfloor' }),   // B clam hill
      level(POLY([[-24, -25], [-7, -25], [-7, -21], [-8, -13], [-11, -11], [-24, -11]]), 14), paint(R4(-25, -26, -7, -10), { skin: 'kelp' }),   // C kelp terrace
      level(POLY([[18, -15], [31, -15], [32, -5], [28, -1], [18, -1]]), 8), paint(R4(16, -16, 33, 0), { skin: 'pearlfloor' }),        // D pearl dishes
      level(AT(8, -31, 8, .1), 24), paint(AT(8, -31, 8.6), { skin: 'nursery' }),                                      // T the high shell
      level(R4(-23, -11, -13, -3), 8), paint(R4(-23, -11, -13, -3), { skin: 'beach' }),                              // X the tide gate ledge
      trail(SHORE, 4.5, { skin: 'shellpath' }), trail(BEACH, 5, { skin: 'shellpath' }), trail(ROUND, 4.5, { skin: 'shellpath' }),
      trail(KELP, 4.6, { skin: 'kelp' }), trail(PEARL, 4.6, { skin: 'pearlfloor' }), trail(DUNE, 4.5, { skin: 'beach' }),
      trail([[-19, 8, 12], [-18, 8, -5]], 4.2, { skin: 'coralpath' }),             // the coral causeway to the tide gate
      trail([[14, 0, 20], [12, -6, 8]], 5, { skin: 'shellpath' }),                 // off the north side of the reef
      // coral chimneys standing on the floor
      level(AT(-2, 16, 3.4, .35), -1), level(AT(3, -10, 2.8, .3), 3), level(AT(30, 12, 2.2, .3), -2),
      level(AT(-40, -4, 3, .3), 1), level(AT(-33, -26, 3.6, .3), 5), level(AT(17, 8, 2.4, .3), -2), level(AT(-6, -40, 3, .3), 7), level(AT(36, -30, 4, .3), 3),
      level(R4(-21, 31, -14, 35), -1.4),                                            // a ledge only a high tide floats you to
      level(AT(-7, 28, 4, .25), 5), level(AT(-2, 33, 3.4, .25), 6), level(AT(-3, 24, 2, .2), -2),
      // sea caves through the causeways
      tunnel([[22, -6, 5], [34, -6, 5]], 4.6, 5.4, { skin: 'cavesand', rough: .3 }),
      tunnel([[-25, -6, 1], [-11, -6, 1]], 5, 5.6, { skin: 'cavesand', rough: .3 }),
      tunnel([[6, -6, -23], [6, -6, -6]], 5, 5.6, { skin: 'cavesand', rough: .3 }),
      tunnel([[11, -6, 29], [20, -6, 25]], 4.6, 5, { skin: 'cavesand', rough: 0 }),                      // a grotto under the reef (roof clear of the high tide)
      tunnel([[25, -6, 24], [19, -6, 26]], 4.4, 5, { skin: 'cavesand', rough: 0 }),
      level({ rect: [14, 26, 13, 13] }, 0), level({ rect: [-22, 18, 13, 13] }, 8), level({ rect: [-16, -18, 13, 13] }, 14),
      // no cracks between the trails and the sea wall
      raise(R4(40, -33, 42, -27), 3), raise(R4(40, -6, 42, -4), -3), raise(R4(41, 7, 42, 11), 2)
    ]
  };
  const pieces = [
    // the coral arch from the low reef to the clam hill, the narrow way
    bridge([5.6, 0, 23.6], [-.8, 4, 18.2], 3, { skin: 'coral', sag: .12 }), disc(-2.8, 4, 17, 2.4, { skin: 'coral' }), bridge([-4.6, 4, 17], [-12.2, 8, 18.6], 3, { skin: 'coral', sag: .08 }),
    // the sunken bell on the sea bed, dry only when the tide is out
    room(0, -6, 2, 10, 10, { h: 4.8, walls: 'nes', roof: 'dome', skin: 'bell', doors: [{ side: 's', at: 1.5, w: 3.6 }, { side: 'e', at: -1, w: 3.6 }] }),
    // the two ways to the high shell
    deck(-9, 14, -26.9, 3.4, 5, { skin: 'kelp' }),
    helix(-9, -34.6, 5.5, 3, 14, 24, 0, -4.5, { skin: 'shell', look: 'stairs' }),
    path([[-3.6, 24, -35.8], [4, 24, -31]], 3, { skin: 'shell' }),
    deck(27, 8, -16.8, 3, 4.6, { skin: 'pearlfloor' }),
    helix(27, -26, 7.6, 3, 8, 24, 0, PI * 1.5, { skin: 'coral', look: 'stairs' }),
    path([[19.4, 24, -26], [12.5, 24, -28.5]], 3, { skin: 'coral' }),
    // the turtle that walks from the sea floor up to the clam
    lift(-5, -5.9, 9, 3.4, 3.4, undefined, { pts: [[-7.5, 8.6, 12], [-14, 8.06, 15]], look: 'creature', mode: 'call', color: '#4a9a6a', speed: 4.5, draw: turtle }),
    // the sea wall stands all round: swimming never carries a goblin off the edge of the world
    ...[[0, -44.75, 90.6, 1.2], [0, 44.75, 90.6, 1.2], [-44.75, 0, 1.2, 88.4], [44.75, 0, 1.2, 88.4]].map(([x, z, w, d]) => block(x, z, w, d, -10, -1.3, { top: false })),
    climb([-15, 28], [-21, 28], -6, 8, 0, 'vine'),                                // kelp rope up the back of the clam hill
    climb([18, -1], [18, -6], -6, 8, -PI / 2, 'vine'),                           // and up to the pearl dishes
    { k: 'pad', kind: 'geyser', x: 35, y: -6, z: -19, to: [27, 8, -12], h: 4, every: 5 },
    zip([-12, 14, -12], [-15.6, 8, -5], { shortcut: true }),                      // off the kelp to the tide gate
    zip([10, 24, -24.4], [33.5, 4, 19], { shortcut: true })                       // the kelp line home to the beach
  ];
  const { sites, marks, terraces } = places({
    a: [14, 0, 26, 14, 12], b: [-22, 8, 18, 14, 12], c: [-16, 14, -18, 14, 12], top: [8, 24, -30, 6, 6],
    lm: [8, 24, -34, 3, 3], hide: [-2, -6, 28, 4, 4], npc: [31.5, 4, 23, 3, 3], s0: [6.5, 0, 24, 3, 3], s1: [-14.5, 8, 18.6, 3, 3]
  }, { in: [36, 4, 25], out: [-18, 8, -8] });

  // a great sea turtle: the saddle blanket is what you stand on
  function turtle(lit, glow) {
    const G = '#3f8a5a', D = '#2a6a48', S = '#8a6a3a';
    lit.box(0, -.75, 0, 4.4, .9, 4.6, G, 'scale'); lit.box(0, -.35, 0, 3.9, .3, 4.1, S, 'scale');
    lit.box(0, -.1, 0, 3.4, .16, 3.4, '#d8a848', 'cloth');
    for (const e of [-1, 1]) for (const f of [-1, 1]) lit.box(e * 2.4, -1.2, f * 1.5, 1.2, .35, 1, D, 'scale', 0, e * f * .5, 0);
    lit.box(0, -.55, 2.9, 1.2, .9, 1.3, D, 'scale'); for (const e of [-1, 1]) glow.box(e * .42, -.28, 3.56, .24, .24, .06, '#ffffff');
  }

  function art(a) {
    const s = landArt(a, pieces, map);
    const CORAL = ['#e8607a', '#f08a4a', '#c85ac0', '#e8b04a', '#8a6ae0'], PEARL_ = '#fdf4ff', WEED = ['#1f8a5a', '#36aa62', '#5ac86a'];
    const branch = (x, y, z, c, dx, dz, k = 1) => {
      s.box(x + dx * .5 * k, y + .3 * k, z + dz * .5 * k, .6 * k, .6 * k, .6 * k, c, 'scale', 0, dx, 0);
      s.box(x + dx * 1 * k, y + 1 * k, z + dz * 1 * k, .45 * k, 1.2 * k, .45 * k, c, 'scale', dz * .3, 0, -dx * .3);
      s.box(x + dx * 1.3 * k + dz * .35, y + 1.8 * k, z + dz * 1.3 * k - dx * .35, .3 * k, .8 * k, .3 * k, c, 'scale', 0, 1, .2);
      s.box(x + dx * .9 * k - dz * .35, y + 1.7 * k, z + dz * .9 * k + dx * .35, .26 * k, .6 * k, .26 * k, '#ffd0d8', 'scale');
    };
    // coral grows off every drop, and hangs in fans down the faces
    s.rim(3, (x, y, z, dx, dz, fall, n) => {
      const c = CORAL[(n * 3) % 5];
      a.box(x + dx * .06, y - .2, z + dz * .06, dz ? 1.02 : .2, .36, dz ? .2 : 1.02, n % 2 ? '#ffd8c8' : '#f4b8c8', 'scale');
      if (n % 5 === 1) { const h = .6 + (n % 3) * .5; a.box(x + dx * .2, y - .5 - h / 2, z + dz * .2, dz ? .7 : .3, h, dz ? .3 : .7, c, 'scale'); a.box(x + dx * .34, y - .8 - h, z + dz * .34, dz ? .36 : .24, .7, dz ? .24 : .36, c, 'scale'); }
      if (n % 9 === 4) { a.box(x + dx * .35, y - 2.4, z + dz * .35, .9, .3, .9, c, 'scale', 0, n, 0); a.box(x + dx * .4, y - 2.15, z + dz * .4, .5, .26, .5, '#ffe8f0', 'scale', 0, n + 1, 0); }
      if (n % 7 === 2) branch(x - dx * .2, y - .1, z - dz * .2, c, dx, dz, .55 + (n % 3) * .2);
    });
    // chimney tops bristle with antlers
    for (const [x, y, z, r, hue] of [[-2, -1, 16, 2.4, 0], [3, 3, -10, 1.8, 2], [30, -2, 12, 1.4, 3], [-40, 1, -4, 2, 4], [-33, 5, -26, 2.6, 1], [17, -2, 8, 1.6, 2], [-6, 7, -40, 2, 3], [36, 3, -30, 3, 0]])
      for (let i = 0; i < 6; i++) { const t = i * TAU / 6 + hue, bx = x + Math.sin(t) * r * .5, bz = z + Math.cos(t) * r * .5; branch(bx, y, bz, CORAL[(hue + i) % 5], Math.sin(t), Math.cos(t), .9 + (i % 3) * .4); }
    // the standing wall of held-back sea, with light moving through it
    const DEEP = [['#0b3050', '#0e3a5e'], ['#11496e', '#14567c'], ['#1a688c', '#1f789a'], ['#2a8cac', '#349cb8']];
    for (let i = -12; i <= 12; i++) {
      const x = i * 4, h = 46 + Math.sin(i * .9) * 3 + (i % 2) * 1.5, z = -45.6 - Math.cos(i * .7) * .8, H = [.34, .27, .22, .17];
      for (let k = 0, y = -12; k < 4; y += h * H[k], k++) a.glow(x, y + h * H[k] / 2, z, 4.04, h * H[k] + .02, 1.2, DEEP[k][(i + 12) % 2]);
      a.glow(x, -11.6 + h, z + .2, 4.1, .9, 1.8, '#bff4ff'); a.glow(x + 1, -10.8 + h, z + .5, 1.8, .8, 1.4, '#ffffff');
      for (let k = 0; k < 6; k++) { const y = -4 + k * 6.2 + Math.cos(i + k * 2) * 2; a.glow(x + Math.sin(i * 3.7 + k) * 1.4, y, z + .62, 1.6 + (k % 3), .16 + (k % 2) * .1, .04, k % 3 ? '#4ab0c8' : '#9ae8f0', 0, 0, Math.sin(i + k) * .16); }
    }
    const fish = (x, y, z, q, c, phase, run) => {
      const g = a.group(x, y, z, (b, l) => { b.box(0, 0, 0, q * 2, q * .9, q * .3, c, 'scale'); b.box(q * 1.2, 0, 0, q * .5, q * .6, q * .26, c, 'scale'); b.box(-q * 1.35, 0, 0, q * .6, q * 1.3, q * .12, '#ffd66a', 'scale'); b.box(0, q * .55, 0, q * .9, q * .3, q * .1, '#ffd66a', 'scale'); l.box(q * 1.1, q * .18, q * .17, q * .18, q * .18, .06, '#ffffff'); });
      a.anim((dt, t) => { const u = t * .13 + phase; g.position.x = x + Math.sin(u) * run; g.position.y = y + Math.sin(u * 3) * .5; g.rotation.y = Math.cos(u) > 0 ? 0 : PI; });
    };
    [[-20, 14, 1.6, '#e8804a'], [8, 30, 2.2, '#8ae0c8'], [24, 18, 1.2, '#e8607a']].forEach(([x, y, q, c], i) => fish(x, y, -44.2, q, c, i * 1.7, 9 + (i % 3) * 3));
    { const g = a.group(0, 20, -46.4, (b, l) => { b.box(0, 0, .4, 13, 6, .8, '#08304c', 'scale'); b.box(-8, 1, .4, 4, 2.4, .7, '#08304c', 'scale'); b.box(-10.6, 2.8, .4, 1.6, 4, .6, '#08304c', 'scale'); l.box(4.6, 1.2, .86, 1.8, 1.1, .05, '#e8f8a8'); l.box(4.9, 1.2, .9, .4, 1.1, .05, '#0a1a2a'); });
      a.anim((dt, t) => { g.position.x = Math.sin(t * .045) * 24; g.scale.x = Math.cos(t * .045) > 0 ? 1 : -1; }); }
    // sand ripples, shells, starfish and tide pools on the sea floor
    for (let i = 0; i < 520; i++) {
      const x = a.rr(-42, 42), z = a.rr(-42, 42), y = s.at(x, z, -4.5);
      if (y > -5.2 || y < -7) continue;
      if (i % 4) { for (let k = -1; k <= 1; k++) a.box(x + k * .8, y + .06, z + k * k * .2, .8, .03, .14, '#e8c890', 'sand', 0, k * .3, 0); }
      else { const c = CORAL[i % 5]; for (let k = 0; k < 5; k++) { const t = k * TAU / 5 + i; a.box(x + Math.sin(t) * .34, y + .08 + k * .002, z + Math.cos(t) * .34, .2, .05, .6, c, 'sand', 0, t, 0); } a.box(x, y + .11, z, .3, .06, .3, '#ffd8a0', 'sand', 0, i, 0); }
    }
    for (const [x, z, r] of [[22, 3, 2.6], [-10, 22, 2.2], [1, 40, 2], [-24, -36, 3], [20, -36, 2.4], [32, 26 - 46, 1.6]]) { const y = s.at(x, z, -4.5) + .1; if (y > -5) continue; ring(a, x, y, z, r, '#bfe8ff', 24, .3); for (let i = 0; i < 14; i++) a.glow(x + Math.sin(i * 2.4) * r * (i % 7) / 9, y + .01, z + Math.cos(i * 2.4) * r * (i % 7) / 9, .7, .03, .7, i % 2 ? '#4ab8e8' : '#3aa0d8', 0, i, 0); }
    // kelp rooted on the floor, fronds swaying
    const kelp = (x, z, h, i) => {
      const y0 = s.at(x, z, 6);
      for (let y = y0; y < y0 + h - 4; y += 2.4) s.box(x + Math.sin(y * .5 + i) * .35, y + 1.2, z, .34, 2.5, .34, WEED[0], 'leaf', 0, i, 0);
      const frond = (put, ox, oy, oz) => { for (let q = 0; q < 4; q++) { put(ox, oy + q * 1.1 + .55, oz, .3, 1.15, .3, WEED[1], 'leaf'); for (const e of [-1, 1]) put(ox + e * .5, oy + q * 1.1 + .4 + e * .2, oz, .8, .2, .46, WEED[q % 2 + 1], 'leaf', 0, q, e * .5); } };
      if (i % 3) { frond((...v) => a.box(...v), x, y0 + h - 4, z); return; }        // only a few sway: each swaying one is a draw of its own
      const g = a.group(x, y0 + h - 4, z, bl => frond((...v) => bl.box(...v), 0, 0, 0));
      a.anim((dt, t) => { g.rotation.z = Math.sin(t * .9 + i) * .13; });
    };
    [[-38, -14, 17], [-37, -36, 14], [-27.5, -1, 12], [-40, 40, 9], [-2, 42, 8], [41, -8, 10], [24, -42, 16], [-14, -38, 12], [12, 2, 7], [40, -40, 13], [-41, 14, 10], [2, -20, 9]].forEach(([x, z, h], i) => kelp(x, z, h, i));
    // the giant clam at the back of its hill, mouth open, one pearl
    { const cx = -29.6, cz = 16, y = 8;
      for (let i = 0; i < 7; i++) { const t = (i - 3) * .3; s.box(cx - Math.cos(t) * .8, y - .1, cz + Math.sin(t) * 3.4, 2.4, .5, 1.1, i % 2 ? '#e8a0c8' : '#f4c0dc', 'bone', 0, t, -.12); s.box(cx - 1.4 - Math.cos(t) * .4, y + 2, cz + Math.sin(t) * 3.4, .6, 4.4 - Math.abs(i - 3) * .5, 1.1, i % 2 ? '#e8a0c8' : '#f4c0dc', 'bone', 0, t, .42); }
      a.glow(cx - .2, y + 1, cz, 1.1, 1.1, 1.1, PEARL_, .6, .7, .2); a.glow(cx - .2, y + 1, cz, 1.4, .5, .5, '#ffd8f4'); }
    // floors: a scallop rose on the clam hill, mother-of-pearl dishes, kelp blades, the high shell
    ring(a, -22, 8, 18, 5.6, '#e8a0c8', 36, .5); spokes(a, -22, 8, 18, 1, 5.2, '#f4c8e0', 14, .5); ring(a, -22, 8.002, 18, 2.4, PEARL_, 20, .5);
    for (const [x, z, r] of [[21, -5, 1.8], [28, -11.4, 1.7], [21, -11.8, 1.3], [28.4, -4, 1.1]]) { ring(a, x, 8, z, r, '#bfe8ff', 18, .34); ring(a, x, 8.002, z, r * .55, '#f4c8f0', 12, .4); a.box(x, 8.016, z, .5, .02, .5, PEARL_, 'snow', 0, x, 0); }
    for (let i = 0; i < 30; i++) { const t = i * 2.399, q = 1.4 + i * .18; a.box(-16 + Math.sin(t) * q, 14.01 + (i % 3) * .001, -18 + Math.cos(t) * q * .9, .24, .014, 1.3, i % 2 ? '#2a7a4a' : '#56b070', 'leaf', 0, t * 1.3, 0); }
    for (let i = 0; i < 6; i++) for (let k = -6; k <= 6; k++) a.box(14 + k * 1.1, .008 + (k % 2) * .001, 21.6 + i * 1.8 + Math.sin(k + i) * .3, 1.1, .01, .16, '#e8c890', 'sand', 0, Math.cos(k + i) * .35, 0);
    ring(a, 8, 24, -30, 4.4, '#ffd66a', 26, .22); ring(a, 8, 24.002, -30, 2.2, PEARL_, 16, .4);
    for (let i = 0; i < 11; i++) { const t = (i - 5) * .24; a.box(8 + Math.sin(t) * 9, 24 + Math.cos(t) * 5.2, -40, 1.6, 9 - Math.abs(i - 5) * .7, .6, i % 2 ? '#ffc0d8' : '#fff0f6', 'bone', 0, 0, -t); }
    for (const [x, z] of [[2.6, -34.6], [13.4, -34.2], [13, -26]]) { drum(a, x, z, 23.9, 24.6, .7, '#e8a0c8', 'bone'); a.glow(x, 25, z, .7, .95, .7, '#e0fff4', 0, .5, 0); }
    // the anchor on the beach, the bell's chain, shells by the start
    for (let k = 0, y = -1; k < 26; k++, y += .85) s.box(0, y, 2, k % 2 ? .66 : .2, 1, k % 2 ? .2 : .66, '#8a9aa8', 'metal');
    a.box(40, 5.4, 15.6, .5, 3, .5, '#5a6a78', 'metal', 0, 0, .2); a.box(39.7, 6.7, 15.6, 2, .4, .4, '#5a6a78', 'metal', 0, 0, .2); for (const e of [-1, 1]) a.box(40.3 + e, 4.4, 15.6, 1.4, .5, .5, '#5a6a78', 'metal', 0, 0, e * .5);
    for (const [x, z, q] of [[41, 29, 1.3], [41.5, 21, .8], [29.5, 34, 1], [8, 35.5, .9], [22, 20, .7]]) { const y = s.at(x, z, 6); for (let k = 0; k < 4; k++) a.box(x, y + .2 + k * q * .34, z, q * (1.3 - k * .3), q * .36, q * (1.3 - k * .3), k % 2 ? '#fff0e0' : '#f4a878', 'bone', 0, k * .5 + x, 0); }
    // glow weed lighting the caves
    for (const [x, y, z] of [[-18, -3.4, 3.4], [-13, -3.6, -1.4], [3.8, -3.4, -12], [8.2, -3.6, -19], [16, -3.2, 25], [21, -3.4, 27.4]]) { a.glow(x, y, z, .3, .5, .3, '#8affd0', 0, x, 0); a.glow(x + .2, y - .5, z + .2, .18, .3, .18, '#d8fff0'); }
    a.sparkle(8, 26, -38, 9, ['#e0f8ff', '#ffffff'], 6, 1.2); a.sparkle(0, -3, 2, 4, ['#bfe8ff'], 3, 1); a.sparkle(-22, 9, 18, 9, ['#bfe8ff', '#ffffff'], 3, 1.1); a.sparkle(14, 2, 26, 9, ['#bfe8ff'], 3, 1.2);
    // the arch of the tide gate
    for (let i = 0; i < 9; i++) { const t = (i - 4) * .36; a.box(-18 + Math.sin(t) * 4.6, 8 + Math.cos(t) * 3.4, -10.8, 1.8, 1, .8, CORAL[i % 5], 'scale', 0, 0, -t); }
  }

  const map = {
    id: 'river_sea', name: 'The Coral Sea Stair', line: 'The sea is running out of a hole with tooth marks.', feel: 'open',
    theme: { sky: ['#0a3f68', '#86d8d4'], fog: [52, 140], sun: '#e8fff0', light: [.86, .96, 1], air: ['#bfe8ff', '#ffffff'], abyss: { type: 'water', colors: ['#0e4a6a', '#157a92', '#bff4ff'] } },
    floorY: -13, land,
    palette: { top: '#f0d8a8', side: '#c89a6a', under: '#8a6248', trim: '#fff4dc', pattern: 'sand' },
    skins: {
      seabed: { top: '#d8c090', side: '#a8845a', under: '#6a5038', trim: '#f0e0b0', pattern: 'sand' },
      reefrock: { top: '#b87a70', side: '#8a5a68', under: '#5a3a50', trim: '#f0b8b0', pattern: 'stone' },
      beach: { top: '#f4dcac', side: '#d0a472', under: '#946a4a', trim: '#fff4dc', pattern: 'sand' },
      reef: { top: '#eab8a0', side: '#e8607a', under: '#9a3a5a', trim: '#ffd0c0', pattern: 'sand' },
      coralwall: { top: '#e89a8a', side: '#d0587a', under: '#8a3050', trim: '#ffd8c8', pattern: 'sand' },
      pearlwall: { top: '#c8b8e0', side: '#8a6ab8', under: '#5a4a90', trim: '#f8f0ff', pattern: 'sand' },
      kelpwall: { top: '#6ab890', side: '#2f7a68', under: '#1c4a50', trim: '#bff0c8', pattern: 'stone' },
      shellwall: { top: '#fdeaf2', side: '#e890b8', under: '#a85a88', trim: '#fff8ff', pattern: 'sand' },
      pearlfloor: { top: '#d8cce8', side: '#9a7ac8', under: '#5a4a90', trim: '#f8f0ff', pattern: 'sand' },
      kelp: { top: '#6ab890', side: '#2f7a68', under: '#1c4a50', trim: '#bff0c8', pattern: 'stone' },
      nursery: { top: '#fdeaf2', side: '#f0a0c0', under: '#a85a88', trim: '#fff8ff', pattern: 'sand' },
      shell: { top: '#f8e4d8', side: '#d8a0b0', under: '#9a6a88', trim: '#ffffff', pattern: 'bone' },
      coral: { top: '#f09a84', side: '#d8546e', under: '#8a3050', trim: '#ffd8c8', pattern: 'scale' },
      shellpath: { top: '#f8e8d0', side: '#c89a7a', under: '#8a6248', trim: '#ffffff', pattern: 'sand' },
      coralpath: { top: '#f4a47a', side: '#c85a68', under: '#7a3048', trim: '#ffe0c8', pattern: 'sand' },
      cavesand: { top: '#a88a78', side: '#6a4a58', under: '#3a2a40', trim: '#d8b8a8', pattern: 'sand' },
      bell: { top: '#b89a68', side: '#8a6a3a', under: '#4a3820', trim: '#e8c878', pattern: 'metal', wall: '#b08a48', roof: '#c89a4a' }
    },
    pieces,
    flags: [], switches: [],
    volumes: [{ k: 'water', id: 'tide', x: 0, z: 0, w: 88, d: 88, bed: -9, levels: [-7.2, -2.3], level: { period: 40, hold: 8 }, deep: 'swim' }],
    lights: [{ at: [-16, -3, 1], r: 6 }, { at: [6, -3, -15], r: 6 }],
    start: [34, 4, 20], exit: [-18, 8, -7],
    checkpoints: [[34, 4, 20], [14, 0, 26], [-22, 8, 18], [-16, 14, -18], [8, 24, -30], [-18, 8, -7], [24, 8, -8]],
    sites, marks, terraces, graph: 'b|a > c > top',
    gates: [
      gate('g1', -32, 12.75, -7.6, 5.4, 0, ['a', 'b'], true),                       // half way up the kelp stair
      gate('g2', -4.6, 14, -18, 5, -PI / 2, ['a', 'b'], true),                     // where the pearl road meets the terrace
      gate('g3', -12.95, 15.78, -30.8, 4.4, -2.37, ['c']),
      gate('g4', 33.4, 10.85, -21.9, 4.4, 2.57, ['c'])
    ],
    zones: [
      { x: -9, y: 19, z: -34.6, r: 7.5, h: 5.5, yaw: 'path', pitch: .9, dist: 7.4 },
      { x: 27, y: 16, z: -26, r: 8.5, h: 8, yaw: 'path', pitch: .86, dist: 7.6 }
    ],
    secrets: [[-17.5, -1.4, 33], [8, 24, -37], [19, -6, 26]],
    chests: [[-19, -1.4, 33], [28, -6, 5], [29, 8, -13], [-3, -6, 4]],
    nooks: [[-17.5, -1.4, 33], [8, 24, -37], [19, -6, 26], [-3, -6, 4], [28, -6, 5], [6, -6, -14]],
    find: { id: 'sea_bottle', name: 'The Bottle Post', at: [0, -6, -1], r: 2, v: 'HOLD', p: { latch: true } },
    mechanic: { id: 'tide', family: 'water level' },
    props: ['giant clam', 'shell spiral stairs', 'sea snail herd', 'mother of pearl dishes', 'anchor and chain', 'kelp ropes', 'sunken bell'],
    cast: 'jelly', hazard: null,
    arrive: { style: 'walk', name: 'The wall of water', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the tide gate', prop() {} },
    art
  };
  return map;
})();

/* =====================================================================================================
   4. game_dice: you are inside a die. Ivory walls close all round with pips for windows, cubes are
      stacked into ledges and tunnels, and in the middle a little die-room turns and moves its doors.
   ===================================================================================================== */
const game_dice = (() => {
  const turn = { period: 48, notches: 4, hold: 10, cx: 0, cz: -2 };
  const spun = p => ({ ...p, spin: turn, freeze: 'peg' });                       // the die-room and all that rides it
  const pip = (x, z, w, d, y0) => spun({ k: 'block', x, z, y0, y1: y0 + 1.5, w, d, skin: 'pip' });
  const PEG = [[2, 4, 24], [-7, 8, 35], [-17, 11, 31], [-20, 14, 20]];                        // the peg walk, a to b
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 41, skin: 'felt', rock: 'ivorywall', lantern: [3.4, 7],
    ops: [
      // (the outer faces of the die are art: the edge of the land is a wall already)
      { op: 'bumps', shape: R4(20, -30, 40, 0), amp: .1, freq: .2 },
      level(R4(2, 17, 18, 31), 4), paint(R4(2, 17, 18, 31), { skin: 'felt2' }),                    // A pip hall
      level(R4(-34, 7, -18, 21), 14), paint(R4(-34, 7, -18, 21), { skin: 'velvet' }),              // B baffle loft
      level(R4(-28, -30, -12, -14), 20), paint(R4(-28, -30, -12, -14), { skin: 'tray' }),          // C tray deck
      level(AT(12, -26, 5.6), 30), paint(AT(12, -26, 5.6), { skin: 'house' }),                     // T house face
      level(R4(25, -42, 37, -34), 20), paint(R4(25, -42, 37, -34), { skin: 'velvet' }),            // X the spout
      // the four still ledges round the turning room
      level(R4(-3, 8, 3, 14), 12), paint(R4(-3, 8, 3, 14), { skin: 'ebony' }),
      level(R4(-3, -17, 3, -12), 12), paint(R4(-3, -17, 3, -12), { skin: 'ebony' }),
      level(R4(-15, -5, -10, 1), 12), paint(R4(-15, -5, -10, 1), { skin: 'ebony' }),
      level(R4(10, -5, 15, 1), 12), paint(R4(10, -5, 15, 1), { skin: 'ebony' }),
      // stacked cubes: ledges with something on them
      level(R4(-41, 30, -33, 40), 8), paint(R4(-41, 30, -33, 40), { skin: 'ebony' }),
      level(R4(-33, 34, -28, 40), 4), paint(R4(-33, 34, -28, 40), { skin: 'velvet' }),
      level(R4(-41, -10, -36, -2), 10), paint(R4(-41, -10, -36, -2), { skin: 'tray' }),
      level(R4(30, 8, 37, 15), 6), paint(R4(30, 8, 37, 15), { skin: 'felt2' }),
      level(R4(-10, -38, -5, -33), 26), paint(R4(-10, -38, -5, -33), { skin: 'velvet' }),
      // the narrow walks between the cubes
      trail([[30, 0, 6], [21, 4, 19], [16, 4, 22]], 4.4, { skin: 'ivory' }),
      trail(PEG, 3.2, { skin: 'peg' }),
      trail([[-18, 14, 9], [-12, 12, 0]], 4, { skin: 'ivory' }),                                     // the loft to the west ledge
      trail([[12, 12, -4], [11, 12, -10], [2, 12, -13.6]], 3.6, { skin: 'ivory' }),                    // round behind the die-room
      trail([[-12, 12, -4], [-11, 12, -10], [-2, 12, -13.6]], 3.6, { skin: 'ivory' }),
      trail([[0, 12, -15], [-1, 16, -27], [-13, 20, -27]], 5.4, { skin: 'brass' }),                    // the brass way up to the tray
      trail([[-13, 20, -28], [-2.5, 20, -33.5], [3.8, 20, -26.5]], 4, { skin: 'brass' }),             // and on to the house
      trail([[-28, 14, 8], [-31, 17, -3], [-29, 20, -14], [-25, 20, -18]], 4.2, { skin: 'ivory' }),     // the loft stair to the tray
      raise(R4(-42, -32, -33, -18), 4, 8),                                         // a low dais of stacked tiles
      // tunnels through the big cubes
      tunnel([[-36, 0, 14], [-16, 0, 14]], 4.6, 5.2, { skin: 'leather', rough: 0 }),
      tunnel([[-20, 0, -33], [-20, 0, -11]], 4.6, 5.2, { skin: 'leather', rough: 0 }),
      // the felt pit under it all
      tunnel([[14, 0, 37], [21, -3.4, 37], [28, -6, 32]], 4.4, 4.6, { skin: 'leather', rough: 0 }),
      chamber(R4(24, 24, 36, 34), -6, 4.6, { skin: 'leather', rough: 0 }),
      tunnel([[27, -6, 26], [19, -6, 6], [17, -6, -1]], 4.4, 4.6, { skin: 'leather', rough: 0 }),
      chamber(R4(15, -4, 19, 0), -6, 40, { skin: 'leather', rough: 0 }),                              // the lift shaft
      { op: 'raise', shape: { rect: [-3, -30.5, 2, 1] }, y: 16.8 }       // a slot in the rock a goblin could drop into and never leave: filled
    ]
  };
  const pieces = [
    pad(30.5, 0, -3, [13, 12, -2], { h: 4 }),                                    // the cup spring to the die
    spun(room(0, 12, -2, 14, 14, { h: 5, roof: 'flat', skin: 'die', doors: [{ side: 's', at: 0, w: 3.4 }, { side: 'w', at: 0, w: 3.4 }] })),
    spun(deck(0, 12, 6.7, 3.4, 3.4, { skin: 'brass' })),
    spun(deck(-8.7, 12, -2, 3.4, 3.4, { skin: 'brass' })),
    pip(7.14, -4.6, .3, 1.9, 14.6), pip(7.14, .6, .3, 1.9, 12.9),
    disc(-16.5, 12, -3, 1.8, { skin: 'brass', open: true }),                     // the little brass corner behind the west ledge
    // peg-board climbs up the cube faces
    climb([-2, 14], [2, 14], 0, 12, 0, 'bone'),                                  // to the south ledge
    climb([-28, 35], [-28, 39], 0, 4, PI / 2, 'bone'),
    climb([-33, 35], [-33, 39], 4, 8, PI / 2, 'bone'),
    climb([-36, -8], [-36, -4], 0, 10, PI / 2, 'bone'),
    climb([31, 15], [36, 15], 0, 6, 0, 'bone'),
    climb([-18, 16], [-18, 20], 0, 14, PI / 2, 'bone'),                          // and straight up the baffle loft
    climb([-9.4, -33], [-7, -33], 20, 26, 0, 'bone'),                              // the high cube beside the brass way
    // the house tower
    helix(12, -26, 8.2, 3.2, 20, 30, -PI / 2, -4.4, { skin: 'ivory', look: 'stairs' }),
    deck(13.4, 30, -20.4, 5, 4, { skin: 'brass' }),
    zip([17, 30, -28], [28, 20, -36], { shortcut: true }),                       // house to spout
    zip([34.5, 20, -34.6], [37, 0, -7], { shortcut: true, when: { flag: 'spout' } }),   // the spout pours you back to the cup
    lift(16.7, -5.94, -2, 3.6, 3.6, [0, 17.94, 0], { skin: 'brass', speed: 5 })
  ];
  const { sites, marks, terraces } = places({
    a: [10, 4, 24, 14, 12], b: [-26, 14, 14, 14, 12], c: [-20, 20, -22, 14, 14], top: [12, 30, -26, 6, 6],
    lm: [0, 12, -2, 6, 6], hide: [30, -6, 30, 6, 6], npc: [32, 0, -3, 3, 3], s0: [2.5, 4, 24, 3, 3], s1: [-19.5, 14, 19, 3, 3]
  }, { in: [37.6, 0, 0], out: [31.6, 20, -40] });

  function art(a) {
    const s = landArt(a, [...pieces, disc(0, 12, -2, 10.2)], map);                // the die-room sweeps this circle
    const IVORY = '#f4ecd8', INK = '#1a1428', BRASS = '#e0b048', RED = '#d8334a', CHIP = ['#d8334a', '#2a6ad8', '#e8b02a', '#8a3ab8', '#f0f0f0'];
    // a die: body and pips, turned about its middle
    const die = (x, y, z, q, c, pipC, yaw = 0) => {
      if (!s.box(x, y, z, q, q, q, c, 'bone', 0, yaw, 0)) return;
      const C = Math.cos(yaw), S = Math.sin(yaw), put = (lx, ly, lz, w, h, d) => a.box(x + lx * C + lz * S, y + ly, z - lx * S + lz * C, w, h, d, pipC, 'plain', 0, yaw, 0), e = q * .5 + .02, o = q * .26, p = q * .17;
      for (const [u, v] of [[-o, o], [o, -o], [0, 0]]) put(u, v, e, p, p, .06);
      for (const [u, v] of [[-o, -o], [o, o]]) put(e, v, u, .06, p, p);
      for (const [u, v] of [[-o, -o], [-o, o], [o, -o], [o, o]]) put(u, e, v, p, .06, p);
      put(-e, 0, 0, .06, p * 1.4, p * 1.4);
    };
    // the four walls of the die: ivory faces with rounded-off brass, a cube's inside
    for (const [dx, dz, H] of [[0, -1, 34], [0, 1, 7], [-1, 0, 26], [1, 0, 20]]) for (let i = -44; i < 44; i += 8) {
      const x = dx ? dx * 44.6 : i + 4, z = dz ? dz * 44.6 : i + 4, w = dx ? 1 : 8.04, d = dx ? 8.04 : 1;
      a.box(x, (H - 10) / 2, z, w, H + 10, d, (i / 8 & 1) ? '#e8ddc4' : '#d8ccb0', 'bone');
      a.box(x - dx * .2, H + .4, z - dz * .2, dx ? 1.6 : 8.04, .9, dx ? 8.04 : 1.6, RED, 'bone');
    }
    // the pips in the walls: great round windows, lit from outside, one face each
    const win = (x, y, z, alongX, c) => {
      for (const [w, h, t, col] of [[4.6, 2.4, .1, BRASS], [2.4, 4.6, .11, BRASS], [3.6, 3.6, .12, BRASS]]) a.box(x, y, z, alongX ? w : t, h, alongX ? t : w, col, 'metal');
      for (const [w, h] of [[3.6, 2], [2, 3.6], [2.9, 2.9]]) a.glow(x + (alongX ? 0 : Math.sign(-x) * .08), y, z + (alongX ? Math.sign(-z) * .08 : 0), alongX ? w : .1, h, alongX ? .1 : w, c);
    };
    const FACE = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [-1, 1], [1, -1], [1, 1]], [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
    for (const [u, v] of FACE[4]) win(u * 22, 23 + v * 6, -44, true, '#ff6a7a');
    for (const [u, v] of FACE[3]) win(-44, 17 + v * 5, u * 18, false, '#ffd66a');
    for (const [u, v] of FACE[1]) win(44, 11 + v * 5, u * 16, false, '#6ae8ff');
    for (const [u, v] of FACE[2]) win(u * 20, 3.6 + v * 1.4, 44, true, '#b48aff');
    // brass edges of the die, and red scoring round the walls
    for (const [x, z, H] of [[-44, -44, 46], [44, -44, 46], [-44, 44, 8], [44, 44, 8]]) for (let y = -10; y < H; y += 2) a.box(x, y + 1, z, 1.2, 2.02, 1.2, (y & 2) ? BRASS : '#b8862a', 'metal');
    for (const y of [3.2, 9]) for (let i = -40; i <= 40; i += 4) { a.box(i, y, -44.05, 3.4, .24, .1, RED); a.box(-44.05, y, i, .1, .24, 3.4, RED); a.box(44.05, y, i, .1, .24, 3.4, RED); }
    // the ceiling: brass ribs and the sixth face in pips that glow down
    for (const z of [-28, 0, 28]) a.box(0, 45, z, 86, .9, 1.1, '#8a6a2a', 'metal');
    for (const x of [-28, 0, 28]) a.box(x, 45.6, 0, 1.1, .9, 86, '#8a6a2a', 'metal');
    for (const [u, v] of FACE[5]) { a.box(u * 17, 44.2, v * 24, 7, .3, 7, BRASS, 'metal', 0, PI / 4, 0); a.glow(u * 17, 43.9, v * 24, 4.6, .3, 4.6, '#fff0b0', 0, PI / 4, 0); }
    // the big cubes are dice themselves: a throw of pips on each face [axis, plane, along, y, pips, size]
    for (const [axis, at, u, y, n, q] of [['z', 21, -26, 7, 4, 1.7], ['z', -14, -20, 10, 5, 2], ['x', -34, 14, 7, 2, 1.8], ['z', 40, -37, 4, 3, .9], ['z', -34, 31, 10, 6, 1.6], ['x', 25, -38, 10, 4, 1.6], ['z', -2, -37.5, 5, 2, 1.2], ['x', 30, 11.5, 3, 1, 1.3], ['z', 31, 10, 2, 3, .8], ['x', 18, 24, 2, 2, .8], ['z', -37, -7, 13, 5, 1.6]]) {
      for (const [du, dv] of FACE[n - 1]) {
        const off = du * q * 1.5, h = y + dv * q * 1.5, sgn = at === -34 || at === 30 || at === 25 ? -1 : 1;
        const x = axis === 'z' ? u + off : at + sgn * .07, z = axis === 'z' ? at + .07 : u + off;
        a.box(x, h, z, axis === 'z' ? q : .1, q, axis === 'z' ? .1 : q, INK);
        a.box(x + (axis === 'x' ? sgn * .06 : 0), h, z + (axis === 'z' ? .06 : 0), axis === 'z' ? q * .5 : .1, q * .5, axis === 'z' ? .1 : q * .5, n % 2 ? RED : '#3a2c54');
      }
    }
    // pip studs along the face of every cube and a brass lip on its edges
    s.rim(3, (x, y, z, dx, dz, fall, n) => {
      a.box(x + dx * .06, y - .14, z + dz * .06, dz ? 1.02 : .16, .26, dz ? .16 : 1.02, n % 6 === 0 ? RED : BRASS, 'metal');
      if (n % 7 === 3 && fall > 3.5) { const py = y - 2; a.box(x + dx * .06, py, z + dz * .06, dz ? .8 : .12, .8, dz ? .12 : .8, INK); a.glow(x + dx * .13, py, z + dz * .13, dz ? .34 : .06, .34, dz ? .06 : .34, ['#ffd66a', '#ff6a7a', '#6ae8ff'][n % 3]); }
    });
    // the cradle of the die-room: brass rings and posts, outside the circle it sweeps
    for (let i = 0; i < 44; i++) { const t = i / 44 * TAU; s.box(Math.sin(t) * 11.2, 19.2, -2 + Math.cos(t) * 11.2, TAU * 11.2 / 44 * 1.04, .5, .5, i % 4 ? BRASS : '#fff0b0', 'metal', 0, t, 0); }
    drum(s, 0, -2, 8.4, 9.6, 2.4, '#b8862a', 'metal'); for (let y = 0; y < 8.4; y += 2.8) drum(s, 0, -2, y, y + 2.82, 1.5, (y & 1) ? BRASS : '#c89a38', 'metal', y * .2);
    for (const [u, v] of [[-3, -3], [3, -3], [0, 0], [-3, 3], [3, 3]]) { a.box(u, 17.9, -2 + v, 1.6, .2, 1.6, BRASS, 'metal', 0, PI / 4, 0); a.glow(u, 18.05, -2 + v, 1, .16, 1, '#ff5a6a', 0, PI / 4, 0); }
    ring(a, 0, 12, -2, 5, BRASS, 40, .4); ring(a, 0, 12.002, -2, 3.6, RED, 32, .3); ring(a, 0, 12.004, -2, 1.4, IVORY, 16, .9); spokes(a, 0, 12, -2, 2, 3.3, IVORY, 12, .3);
    a.glow(0, 16.4, -2, 1.1, .5, 1.1, '#ffd66a', 0, PI / 4, 0); a.box(0, 16.8, -2, 1.5, .3, 1.5, BRASS, 'metal', 0, PI / 4, 0);
    // painted tables: betting lines on the floor felt, the hall, the loft, the tray, the house
    for (const [x0, z0, x1, z1] of [[-30, 26, -14, 26], [-30, -1, -20, -1], [22, -14, 22, 2], [-8, 22, -8, 40], [24, 18, 40, 18], [-38, -24, -38, -14]]) stripe(a, x0, z0, x1, z1 + .001, 0, .2, '#f8f0c8');
    for (const [x, z, r] of [[-22, 30, 3.4], [26, -12, 3], [-32, -20, 3.6], [6, -34, 2.6], [30, 1, 4]]) { ring(a, x, 0, z, r, '#f8f0c8', 30, .2); ring(a, x, .002, z, r * .45, RED, 16, .34); }
    for (const [x, z] of [[7.3, 21.7], [12.7, 26.3], [10, 24], [7.3, 26.3], [12.7, 21.7]]) { a.box(x, 4.012, z, 1.3, .014, 1.3, IVORY, 'plain', 0, PI / 4, 0); a.box(x, 4.022, z, .6, .012, .6, RED, 'plain', 0, PI / 4, 0); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) a.box(-31 + i * 2, 14.01, 10 + j * 2, 1.4, .012, 1.4, '#a8509a', 'cloth', 0, PI / 4, 0); else a.box(-31 + i * 2, 14.012, 10 + j * 2, .4, .014, .4, '#ffd66a', 'plain', 0, PI / 4, 0);
    ring(a, -20, 20, -22, 5.8, '#f8f0c8', 40, .28); ring(a, -20, 20.002, -22, 3, RED, 28, .5); spokes(a, -20, 20, -22, 3.3, 5.5, '#f8f0c8', 6, .2);
    ring(a, 12, 30, -26, 4.6, BRASS, 30, .3);
    for (const [u, v, w, d] of [[0, .9, 3.2, .4], [-1.4, 2.2, .4, 2.6], [1.4, 2.2, .4, 2.6], [0, 3.4, 3.2, .4], [-.8, -.2, .4, 2.6], [.8, -.2, .4, 2.6], [0, 2.7, .8, 1.2]]) a.box(12 + u * .9, 30.014, -28 + v, w * .9, .016, d, '#c8442a', 'wood');
    // loose dice lying about, chip stacks, and dice hung on cords in the dim air
    for (const [x, z, q, c] of [[25, 38, 2.6, IVORY], [-26, 33, 2.2, RED], [-36, -34, 3.2, IVORY], [38, 30, 2.4, RED], [-30, -2, 1.6, IVORY], [6, -36, 1.8, RED], [39, -2, 2.8, IVORY], [-14, 39, 1.7, IVORY]]) die(x, s.at(x, z, 2) + q / 2, z, q, c, c === RED ? IVORY : INK, x * .3);
    const chips = (x, y, z, n, c) => { if (!s.free(x, y + n * .2, z, 1.3, n * .4, 1.3)) return; for (let k = 0; k < n; k++) { const col = k % 3 === 2 ? IVORY : c; a.box(x, y + .17 + k * .36, z, 1.15, .32, 1.15, col, 'cloth', 0, k * .3, 0); a.box(x, y + .165 + k * .36, z, 1.14, .31, 1.14, col, 'cloth', 0, k * .3 + PI / 4, 0); } };
    for (let i = 0; i < 6; i++) { chips(3, 4, 18 + i * 2.2, 2 + (i * 3) % 5, CHIP[i % 5]); chips(17, 4, 19 + i * 2.2, 1 + (i * 2) % 4, CHIP[(i + 2) % 5]); chips(-33.2, 14, 8 + i * 2.2, 2 + (i * 5) % 4, CHIP[(i + 1) % 5]); chips(-39 + i * 1.6, 0, 25, 2 + i % 4, CHIP[i % 5]); }
    [[-28, 30, -34, 0], [20, 34, 24, 1.7], [-10, 33, 30, 3.1]].forEach(([x, y, z, ph]) => {
      a.box(x, y + 8, z, .1, 14, .1, BRASS, 'metal');
      const g = a.group(x, y, z, b => { b.box(0, 0, 0, 3, 3, 3, IVORY, 'bone'); for (const [u, v] of [[-.8, .8], [.8, -.8], [0, 0]]) { b.box(u, v, 1.52, .55, .55, .06, INK); b.box(1.52, v, u, .06, .55, .55, RED); b.box(u, 1.52, v, .55, .06, .55, INK); } });
      a.anim((dt, t) => { g.rotation.set(t * .4 + ph, t * .3, t * .2); });
    });
    // lamps on the walls of the tunnels and pit, and the pit's chips
    for (const [x, y, z] of [[-30, 3.6, 12], [-22, 3.6, 16.2], [-22, 3.6, -28], [-18, 3.6, -16], [25, -2.6, 25], [35, -2.6, 33], [22, -2.6, 13], [8, 2.4, 26]]) { a.glow(x, y, z, .34, .5, .34, '#ffd27a'); a.box(x, y + .34, z, .5, .12, .5, BRASS, 'metal'); }
    for (let i = 0; i < 9; i++) a.box(26.2 + (i * 1.9) % 7, -5.98 + i * .002, 26.4 + (i * 2.7) % 6.6, .9, .014, .9, CHIP[i % 5], 'cloth', 0, i, 0);
    for (const [x, y, z] of [[2.2, 12, 11.6], [33, 20, -38]]) ring(a, x, y, z, .75, '#fff0b0', 10, .16);
    a.sparkle(0, 20, -2, 11, ['#ffd66a', '#ffffff'], 4, -.3); a.sparkle(12, 33, -26, 5, ['#ffd66a'], 2, .4); a.sparkle(-20, 24, -22, 12, ['#b48aff', '#ffd66a'], 2, .2);
  }

  const map = {
    id: 'game_dice', name: 'The Dice Tower', line: 'It has been rolling since Tuesday.', feel: 'enclosed',
    theme: { sky: ['#101a40', '#6a3a68'], fog: [48, 135], sun: '#ffe8c0', light: [.92, .86, .96], air: ['#ffd66a', '#ff7aa8'], abyss: { type: 'dark', colors: ['#10241e', '#175040', '#e8c060'] } },
    floorY: -16, land,
    palette: { top: '#f4ecd8', side: '#c8a878', under: '#7a5a40', trim: '#ffd66a', pattern: 'bone' },
    skins: {
      felt: { top: '#1c6a4c', side: '#5a2a1c', under: '#2a1410', trim: '#e8b860', pattern: 'cloth' },
      felt2: { top: '#2a9a68', side: '#6a3a22', under: '#3a2012', trim: '#e8b860', pattern: 'cloth' },
      ivorywall: { top: '#efe2c0', side: '#f0d8a8', under: '#a89070', trim: '#d8334a', pattern: 'sand' },
      leather: { top: '#a85a3a', side: '#7a3a28', under: '#4a2018', trim: '#e8b860', pattern: 'cloth' },
      ivory: { top: '#f4ecd8', side: '#c8b090', under: '#8a7058', trim: '#d8334a', pattern: 'bone' },
      die: { top: '#3a2c50', side: '#e8dcc0', under: '#8a7a68', trim: '#d8334a', pattern: 'wood', wall: '#f4ecd8', roof: '#f4ecd8' },
      brass: { top: '#e8bc58', side: '#a87a28', under: '#6a4a18', trim: '#fff0b0', pattern: 'metal' },
      ebony: { top: '#5a4a78', side: '#3a2c54', under: '#201834', trim: '#ffd66a', pattern: 'wood' },
      velvet: { top: '#8a3a80', side: '#5a2456', under: '#341232', trim: '#ffd66a', pattern: 'cloth' },
      peg: { top: '#d8a868', side: '#8a5a32', under: '#5a3820', trim: '#e8c060', pattern: 'wood' },
      tray: { top: '#1f8a68', side: '#8a4632', under: '#4a2018', trim: '#f8e0a0', pattern: 'cloth' },
      house: { top: '#f8f0dc', side: '#d8334a', under: '#8a1a2a', trim: '#ffd66a', pattern: 'bone' },
      pip: { top: '#2a1c3a', side: '#2a1c3a', under: '#1a1028', trim: '#d8334a', wall: '#2a1c3a', pattern: 'plain' }
    },
    pieces,
    flags: ['peg', 'spout'],
    switches: [{ flag: 'peg', k: 'lever', at: [2.2, 12, 11.6], mode: 'toggle' }, { flag: 'spout', k: 'crank', at: [33, 20, -38], mode: 'once' }],
    volumes: [{ k: 'dark', x: 0, y: -8, z: 0, w: 88, d: 88, h: 60, ambient: .62 }],
    lights: [
      { at: [34, 3, 0], r: 9 }, { at: [10, 8, 24], r: 11 }, { at: [-26, 18, 14], r: 11 }, { at: [-20, 24, -22], r: 11 }, { at: [12, 34, -26], r: 9 }, { at: [31, 24, -38], r: 8 },
      { at: [0, 16, -2], r: 10 }, { at: [0, 15, 11], r: 6 }, { at: [0, 15, -14], r: 6 }, { at: [-12, 15, -2], r: 6 }, { at: [12, 15, -2], r: 6 },
      { at: [-30, 3, 12], r: 6 }, { at: [-22, 3, -20], r: 7 }, { at: [30, -3, 29], r: 8 }, { at: [22, -3, 13], r: 6 }, { at: [-20, 3, 30], r: 9 }, { at: [30, 3, -10], r: 8 }, { at: [-32, 3, -20], r: 9 }
    ],
    start: [34, 0, 0], exit: [31.6, 20, -40],
    checkpoints: [[34, 0, 0], [10, 4, 24], [-26, 14, 14], [-20, 20, -22], [12, 30, -26], [31.6, 20, -40], [0, 12, 11]],
    sites, marks, terraces, graph: 'b|a > c > top',
    gates: [gate('g1', -.3, 13.1, -18.3, 6.6, .08, ['a', 'b'], true), gate('g3', -29.7, 18.6, -9, 5.4, 2.96, ['a', 'b'], true), gate('g2', 4.7, 21.25, -30.8, 6.8, 2.59, ['c'])],
    zones: [
      { x: 12, y: 25, z: -26, r: 10.5, h: 6, yaw: 'path', pitch: .82, dist: 7.6 },
      { x: 33, y: 10, z: -20, r: 7, h: 11, yaw: 'path', pitch: .9, dist: 7.4 }
    ],
    secrets: [[-16.8, 12, -3], [-37, 8, 37], [33, -6, 33]],
    chests: [[-39, 10, -6], [34, 6, 12], [-7.5, 26, -36], [33, 20, -40]],
    nooks: [[-16.8, 12, -3], [-37, 8, 37], [33, -6, 33], [-39, 10, -6], [34, 6, 12], [-20, 0, -30]],
    find: { id: 'dice_loaded', name: 'The Loaded Die', at: [30, -6, 30], r: 2, v: 'BEAT', p: { bpm: 80, hits: 4, act: 'attack' } },
    mechanic: { id: 'tumble_room', family: 'rotate to rewire' },
    props: ['dice cups', 'pip bollards', 'felt drapes', 'glass dice chutes', 'weathercock die', 'chip stacks', 'brass gimbal'],
    cast: 'clock', hazard: null,
    arrive: { style: 'walk', name: 'The unfolding die', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the die door', prop() {} },
    art
  };
  return map;
})();

/* =====================================================================================================
   5. blades: an old battlefield of barrows, split by one black ravine, with the giants' swords stuck in
      the hills. Walk up the fallen blades, ride the one that still swings, climb the old hilt wraps.
   ===================================================================================================== */
const blades = (() => {
  const RIFT = [[-44, 6], [-24, 7], [-6, 7], [10, 7], [28, 7], [44, 6]];
  const P1 = deck(8, 4.8, 4, 5, 4, { skin: 'flat', swing: { pivot: [8, 22.8, 4], amp: .7, period: 9, plane: 'x' } });
  const CAMP = [[24, 9, -10], [12, 14, -7.5], [10, 18, -19]];                    // the camp's causeway to the shield
  const POMMEL = [[6, 18, -31], [2, 22, -41], [-12, 27, -41.5], [-16.5, 30, -34]];
  // barrow mounds: walkable domes with a standing stone on top [x, z, radius, height]
  const MOUNDS = [[20, 33, 6, 2.3], [39, 20, 5, 1.9], [-10, 36, 6, 2.4], [-38, 18, 5, 1.9], [10, 40, 4.4, 1.5]];
  const STONES = [[20, 33, 2.3], [39, 20, 1.9], [-10, 36, 2.4], [-38, 18, 1.9], [15.5, 24, 0], [-5.5, 28.5, 0], [24, 38, 0], [-19, 34, 0], [-6, 18, 0], [34, 37, 0]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 57, skin: 'moor', rock: 'barrow',
    bands: [{ above: 6.5, skin: 'redrock' }, { above: 16, skin: 'shieldrock' }],
    ops: [
      { op: 'bumps', shape: R4(-44, 26, 44, 44), amp: .16, freq: .16 },
      ...MOUNDS.map(([x, z, r, y]) => ({ op: 'hill', at: [x, z], r, y, r1: 1.4 })),
      { op: 'gorge', pts: RIFT, w: 8, y: -6, rough: 0 },                                               // the rift
      level(AT(-2.6, 13.6, 3.2, .3), 4), level(AT(15, 38, 2.6, .3), 3),                                  // broken outcrops
      level(POLY([[-37, -17], [-18, -17], [-16, -14], [-16, -3], [-19, -1], [-35, -1], [-37, -4]]), 12),   // B crossguard barrow
      paint(R4(-38, -18, -15, 0), { skin: 'guard' }),
      level(POLY([[-4, -30], [-1, -33], [12, -33], [15, -30], [15, -21], [12, -18], [-1, -18], [-4, -21]]), 18),   // C shield barrow
      paint(R4(-5, -34, 16, -17), { skin: 'shield' }),
      level(R4(22, -15, 36, 2), 9), paint(R4(22, -15, 36, 2), { skin: 'camp' }),                           // D squire camp
      level(R4(24, -40, 37, -27), 14), paint(R4(24, -40, 37, -27), { skin: 'road' }),                      // X the red gap
      level(AT(-18, -30, 6), 30), paint(AT(-18, -30, 6), { skin: 'pommel' }),                              // T the pommel
      trail([[-21, 0, 23], [-28, 3.4, 22], [-28, 6, 16]], 5, { skin: 'trod' }),                            // up to the first fallen blade
      trail(CAMP, 4.4, { skin: 'trod' }),
      trail([[32, 0, 23], [32, 4.5, 11.8]], 4.4, { skin: 'flat' }),
      trail([[15, 18, -26], [25.5, 14, -32]], 4.4, { skin: 'road' }),                                      // shield to the red gap
      trail(POMMEL, 4, { skin: 'iron' }),
      trail([[15, -6, 7], [22, -3, 13], [30, 0, 16]], 4.4, { skin: 'trod' }),                            // out of the rift
      // the buried helm: a room under the moor, one way in from above and one from the rift
      tunnel([[-12, 0, 21], [-19, -3, 27], [-27, -6, 30]], 4.4, 4.8, { skin: 'helm', rough: 0 }),
      chamber(R4(-36, 25, -26, 35), -6, 4.6, { skin: 'helm', rough: 0 }),
      tunnel([[-31, -6, 26], [-31, -6, 9]], 4.4, 4.6, { skin: 'helm', rough: 0 }),
      raise(R4(-44, -44, -30, -30), 4, 8), raise(R4(-4, 42, 14, 44), 4, 7),       // the moor heaves up in the north
      // passages through the barrows
      tunnel([[-30, 0, 2], [-30, 0, -19]], 4.4, 5, { skin: 'helm', rough: 0 }),
      tunnel([[20, 0, -8], [38, 0, -8]], 4.4, 4.8, { skin: 'helm', rough: 0 }),
      level({ rect: [4, 22, 13, 13] }, 0), level({ rect: [-26, -10, 13, 13] }, 12), level({ rect: [6, -25, 13, 13] }, 18)
    ]
  };
  const pieces = [
    ...STONES.map(([x, z, y], i) => block(x, z, 1.5, 1.5, y - .5, y + 2.6 + (i % 3) * .6)),
    // the fallen blades
    ramp([-28, 6, 16], [-28, 12, -1], 4.4, { skin: 'flat', flatA: 2.6 }),                    // west, over the rift to the crossguard
    ramp([32, 4.5, 11.6], [32, 9, 2], 4.4, { skin: 'flat' }),                        // east, over the rift to the camp
    path([[32, 9, -15], [37.4, 11.5, -21], [32, 14, -27]], 3.4, { skin: 'flat' }),
    // the sword standing in the rift: a spiral up it to the shield
    deck(-8, 0, 13, 4, 4.6, { skin: 'forge' }),
    helix(-10, 6.4, 5.5, 3, 0, 18, 0, -PI * 3, { skin: 'iron', look: 'stairs', flat: .55 }),
    bridge([-10, 18, .7], [-1.4, 18, -18.3], 3, { skin: 'leather', sag: .3 }),
    bridge([-17, 12, -13], [-4, 18, -23.2], 3, { skin: 'leather', sag: .3 }),   // the crossguard strap, the narrow way
    // the pommel road from the crossguard: a second sword, a second spiral
    deck(-36, 12, -19, 4, 5.4, { skin: 'guard' }),
    helix(-36, -28, 6, 3, 12, 30, 0, -PI * 3, { skin: 'iron', look: 'stairs' }),
    path([[-36, 30, -34], [-30, 30, -33], [-23, 30, -31]], 3, { skin: 'iron', look: 'plank' }),
    // the sword that never stopped swinging: board it from the spiral, ride it to the camp
    P1,
    deck(20.4, 9, 2.6, 4.4, 6, { skin: 'guard', open: true }),
    // hilt wraps to climb
    climb([-24, -1], [-20, -1], 0, 12, 0, 'cloth'),                              // up the crossguard
    climb([3, 11], [8, 11], -6, 0, PI, 'cloth'),                             // out of the rift, south
    climb([-18, 3], [-14, 3], -6, 0, 0, 'cloth'),                            // and north
    climb([36, -3], [36, -7], 0, 9, PI / 2, 'cloth', { when: { flag: 'wrap' } }),
    climb([22, -4], [22, -1], 0, 9, -PI / 2, 'rock'),                            // the camp's torn side
    zip([-14.8, 30, -25.6], [28.6, 0, 32.6], { shortcut: true })                    // the long pennant line home
  ];
  const { sites, marks, terraces } = places({
    a: [4, 0, 22, 14, 12], b: [-26, 12, -10, 14, 12], c: [6, 18, -25, 14, 12], top: [-18, 30, -30, 6, 6],
    lm: [-18, 30, -33, 3, 3], hide: [-31, -6, 30, 4, 4], npc: [31, 0, 29, 3, 3], s0: [-17, 12, -13, 3, 3], s1: [-4, 18, -23.2, 3, 3]
  }, { in: [30, 0, 39.6], out: [30, 14, -38.4] });

  function art(a) {
    const s = landArt(a, pieces, map);
    const STEEL = '#b8b8cc', DARK = '#5a5670', EDGE = '#e8e8f8', GOLD = '#c8a85a', WRAP = '#6a2434', RUNE = '#8ac8ff', RUST = '#8a4a32', RED = '#c83a5a';
    // a great sword from its parts: point at y0, guard at y1, grip and pommel above; lean tips it sideways
    const sword = (x, z, y0, y1, w, lean, yaw, col = STEEL, glow) => {
      const C = Math.cos(yaw), S = Math.sin(yaw), H = y1 - y0, at = (h, u = 0) => [x + C * (lean * h + u), y0 + h, z - S * (lean * h + u)];
      const n = Math.max(3, Math.round(H / 3.4)), th = w * .2;
      for (let i = 0; i < n; i++) {
        const h = (i + .5) * H / n, k = Math.min(1, .25 + (i + .5) / n * 2.2), [px, py, pz] = at(h);
        s.box(px, py, pz, w * k, H / n + .12, th, i % 2 ? col : '#a8a6bc', 'metal', 0, yaw, -lean);
        for (const e of [-1, 1]) { const q = at(h, e * w * k * .52); s.box(q[0], q[1], q[2], w * .08, H / n + .1, th * .55, EDGE, 'metal', 0, yaw, -lean); }
        const q = at(h); s.box(q[0], q[1], q[2], w * .2, H / n + .1, th + .06, DARK, 'metal', 0, yaw, -lean);
        if (glow && i % 2 === 0) a.glow(q[0] + S * (th * .5 + .1), q[1], q[2] + C * (th * .5 + .1), w * .1, H / n * .55, .06, RUNE, 0, yaw, -lean);
      }
      const g = at(H + w * .12); s.box(g[0], g[1], g[2], w * 2.6, w * .28, w * .4, GOLD, 'metal', 0, yaw, -lean);
      for (const e of [-1, 1]) { const q = at(H + w * .02, e * w * 1.35); s.box(q[0], q[1], q[2], w * .26, w * .55, w * .34, GOLD, 'metal', 0, yaw, -e * .4); }
      for (let k = 0; k < 4; k++) { const q = at(H + w * (.4 + k * .3)); s.box(q[0], q[1], q[2], w * .34, w * .31, w * .34, k % 2 ? WRAP : '#4a1a2a', 'cloth', 0, yaw, -lean); }
      const t = at(H + w * 1.75); s.box(t[0], t[1], t[2], w * .6, w * .6, w * .6, GOLD, 'metal', 0, yaw + PI / 4, PI / 4);
    };
    // giants' swords stuck in the hills and leaning from the rim of the field
    [[-42, 40, -1, 15, 2.6, .14, .5], [-43, -10, -1, 22, 3, .08, 1.2], [42, -38, -1, 30, 3.2, -.12, 1.4], [43, 34, -1, 12, 2.4, .2, 1.8], [-24, 42, -1, 12, 2.4, -.14, .4], [1, 43, -1, 8, 1.8, .22, -.2], [-8, -8, -1, 8, 2.2, .3, .7], [15, -38, -1, 24, 2.6, -.2, 2.4], [-41, -40, -1, 26, 3, .16, 2.8], [20, 33, 2, 11, 1.4, .18, .9], [-38, 18, 2, 10, 1.3, -.2, 2]].forEach(([x, z, y0, y1, w, lean, yaw]) => sword(x, z, y0, y1, w, lean, yaw, STEEL, w > 2.5));
    // swords stuck in the bed of the rift, the great one the spiral winds round
    sword(-10, 6.2, -6.5, 21, 3.4, 0, 0, '#c8c8dc', true);
    for (let i = 0; i < 46; i++) { const x = a.rr(-43, 43), z = a.rr(4.6, 9.4), h = a.rr(1, 2.6), t = a.rr(-.45, .45), yw = a.rr(0, PI); if (!s.box(x, -6 + h / 2, z, .24, h, .08, i % 3 ? '#8a86a0' : RUST, 'metal', 0, yw, t)) continue; a.box(x - Math.sin(t) * h * .46 * Math.cos(yw), -6 + h * .92, z + Math.sin(t) * h * .46 * Math.sin(yw), .8, .18, .2, GOLD, 'metal', 0, yw, t); }
    for (let i = 0; i < 70; i++) { const x = a.rr(-43, 43), z = a.rr(4, 10.6); a.box(x, -5.9, z, a.rr(.4, 1.3), .16, a.rr(.16, .4), '#b8a8a0', 'bone', 0, a.rr(0, PI), 0); }
    // the hero's sword rises through the pommel: the top of the world
    { const x = -18, z = -33.6;
      for (let i = 0; i < 6; i++) a.box(x, 30.5 + i * .9, z, 1.6, .92, 1.6, i % 2 ? WRAP : '#4a1a2a', 'cloth', 0, i % 2 * .25, 0);
      a.box(x, 36.2, z, 8, 1, 1.4, GOLD, 'metal'); for (const e of [-1, 1]) { a.box(x + e * 4.2, 35.8, z, .9, 1.8, 1.2, GOLD, 'metal', 0, 0, e * .35); a.glow(x + e * 4.3, 35.7, z + .7, .5, .5, .1, '#ff3a6a', 0, 0, PI / 4); }
      a.box(x, 37.4, z, 2.4, 1.6, 2.4, GOLD, 'metal', 0, PI / 4, 0); a.glow(x, 38.6, z, 1, 1, 1, RUNE, .7, .7, 0);
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; if (s.free(x + Math.sin(t) * 5, 30.6, -30 + Math.cos(t) * 5, .9, 1.2, .9)) { a.box(x + Math.sin(t) * 5.6, 30.6, -30 + Math.cos(t) * 5.6, .7, 1.2, .7, GOLD, 'metal', 0, t, 0); if (i % 3 === 0) a.glow(x + Math.sin(t) * 5.6, 31.4, -30 + Math.cos(t) * 5.6, .34, .34, .34, RUNE, .6, t, .6); } }
      a.sparkle(x, 36, z + 2, 6, [RUNE, '#ffffff'], 10, .7); }
    // the swinging sword: chains from the sky, the flat of the blade underfoot
    { const p = P1, w = p.swing, len = w.pivot[1] - p.y;
      const flat = a.group(w.pivot[0], p.y, w.pivot[2], b => {
        b.box(0, -.62, 0, 5.2, .5, 2.2, DARK, 'metal'); b.box(0, -.9, 0, 6, .2, .9, STEEL, 'metal');
        for (const e of [-1, 1]) { b.box(e * 3, -.62, 0, .9, .3, 1.5, STEEL, 'metal'); b.box(e * 3.7, -.62, 0, .6, .26, .8, EDGE, 'metal'); }
        b.box(0, -1.15, 0, 1.2, .4, 5, GOLD, 'metal');
      });
      const chains = a.group(...w.pivot, (b, l) => {
        for (const e of [-1, 1]) { for (let y = .6; y < len - .2; y += 1.1) b.box(0, -y, e * 2.25, (y * 2 | 0) % 2 ? .34 : .12, 1.06, .12, DARK, 'metal'); l.box(0, -len + .6, e * 2.25, .34, .34, .34, RUNE); }
        b.box(0, 0, 0, 1, .8, 5.4, GOLD, 'metal'); b.box(0, 9, 0, .5, 18, .5, DARK, 'metal');
      });
      a.anim((dt, t) => { const q = w.amp * Math.sin(TAU * t / w.period), u = Math.sin(q) * len; flat.position.set(w.pivot[0] + u, w.pivot[1] - Math.cos(q) * len, w.pivot[2]); chains.rotation.set(0, 0, q); });
    }
    // bright runes and edges along the fallen blades, so they read as swords underfoot
    const fuller = (p, q, w) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], H = Math.hypot(dx, dz), L = Math.hypot(H, dy), n = Math.ceil(L / 2); for (let i = 0; i < n; i++) { const u = (i + .5) / n; a.box(p[0] + dx * u, p[1] + dy * u + .014, p[2] + dz * u, .34, .012, L / n * .9, RUNE, 'metal', -Math.atan2(dy, H), Math.atan2(dx, dz), 0); for (const e of [-1, 1]) a.box(p[0] + dx * u + dz / H * e * (w / 2 + .2), p[1] + dy * u - .3, p[2] + dz * u - dx / H * e * (w / 2 + .2), .5, .3, L / n + .1, EDGE, 'metal', -Math.atan2(dy, H), Math.atan2(dx, dz), e * .4); } };
    fuller([-28, 6, 13.4], [-28, 12, -1], 4.4); fuller([32, 4.5, 11.6], [32, 9, 2], 4.4);
    for (let k = 0; k < 4; k++) a.box(32, -.2 - k * .1, 24.4 + k * 1.1, 1.6, 1.1, 1.2, k % 2 ? WRAP : '#4a1a2a', 'cloth');
    a.box(32, .2, 28.6, 2.2, 2, 2.2, GOLD, 'metal', 0, PI / 4, 0);
    // the standing stones on their barrows
    STONES.forEach(([x, z, y], i) => { const h = 2.6 + (i % 3) * .6; a.box(x, y + h * .42, z, 1.5, h * .84, 1.5, i % 2 ? '#8a7a88' : '#7a6a7a', 'stone', 0, 0, 0); a.box(x, y + h * .92, z, 1.05, h * .18, 1.05, '#9a8a96', 'stone', 0, .5, 0); a.box(x, y + .1, z, 1.74, .3, 1.74, '#54503a', 'leaf'); if (i % 2 === 0) a.glow(x, y + h * .5, z + .78, .18, .7, .03, RUNE); });
    // bones, broken arrows and shields trodden into the field, dry grass, and rust flowers
    const flower = (x, z, i) => { const y = s.at(x, z, 31); a.box(x, y + .3, z, .1, .6, .1, '#5a4a30', 'bark'); for (let k = 0; k < 5; k++) a.box(x + Math.sin(k * 1.257) * .2, y + .62, z + Math.cos(k * 1.257) * .2, .2, .08, .26, i % 2 ? RUST : '#d87a3a', 'metal', 0, k * 1.257, 0); a.glow(x, y + .68, z, .14, .12, .14, '#ffd27a'); };
    for (let i = 0; i < 900; i++) {
      const x = a.rr(-43, 43), z = a.rr(-43, 43), y = s.at(x, z, 31);
      if (!s.land.floor(x, z, y - .1, y + .1)) continue;
      if (i % 30 === 0) flower(x, z, i);
      else if (i % 9 === 0) a.box(x, y + .02, z, .08, .03, 1.1, '#c8b890', 'wood', 0, i, 0);
      else if (i % 23 === 0) { a.box(x, y + .06, z, 1.4, .1, 1.4, '#7a2a3a', 'metal', 0, i, 0); a.box(x, y + .12, z, .44, .14, .44, GOLD, 'metal', 0, i, 0); }
      else for (let k = 0; k < 3; k++) a.box(x + (k - 1) * .13, y + .1, z + (k % 2) * .1, .06, a.rr(.14, .3), .1, ['#9a9a5a', '#b0a060', '#7a7a48'][k], 'leaf', 0, i, (k - 1) * .3);
    }
    // A, the forge ring: coal fires and the trodden floor
    for (const [x, z] of [[-5, 15.4], [13.2, 23], [-4.6, 28]]) { drum(a, x, z, -.1, .7, .8, '#3a3040', 'stone'); a.fire(x, .7, z, ['#ff5a1f', '#ffb02e'], 1.3); }
    ring(a, 4, 0, 22, 5.6, '#ff8a3a', 40, .16); ring(a, 4, .002, 22, 5.1, '#3a2c38', 40, .5); ring(a, 4, .004, 22, 2.2, '#3a2c38', 20, .4); spokes(a, 4, 0, 22, 2.4, 4.8, '#6a5060', 9, .3);
    // B: the crossguard's gold ends and ruby; C: the great shield laid in the barrow
    for (const x of [-37.4, -15.6]) { a.box(x, 10.6, -9, 1.2, 1.8, 7, GOLD, 'metal'); a.glow(x + (x < -26 ? -.66 : .66), 10.6, -9, .1, .9, .9, '#ff3a6a', PI / 4); }
    ring(a, -26, 12, -10, 4.8, '#c8a85a', 34, .4); ring(a, -26, 12.002, -10, 1.6, '#c8405a', 16, .8);
    ring(a, 6, 18, -25, 6.4, GOLD, 48, .5); ring(a, 6, 18.002, -25, 4.2, '#8a2a3a', 36, 1.2); ring(a, 6, 18.004, -25, 1.5, GOLD, 16, .6); spokes(a, 6, 18, -25, 1.9, 6.1, GOLD, 4, .5, PI / 4);
    // D, the squire's camp: a gauntlet for a tent, a fire and a torn banner
    for (let k = 0; k < 4; k++) s.box(35.6 - .1 * k, 10.3 + k * .15, -6 + k * 1.3, 1.5 - k * .12, 2.2 + k * .4, 1.2, k % 2 ? DARK : '#6a6684', 'metal', -.2, 0, 0);
    drum(a, 24.6, -13, 9, 9.35, .9, '#4a3a40', 'stone'); a.fire(24.6, 9.4, -13, ['#ff5a1f', '#ffd23a'], 1);
    a.box(35.4, 12.4, -13.4, .26, 6.8, .26, '#5a3a28', 'wood'); for (let k = 0; k < 5; k++) a.box(34.5 + (k === 4 ? .45 : k * .06), 15 - k * .72, -13.4 + (k % 2) * .08, 1.8 - (k === 4 ? .9 : k * .12), .7, .1, k % 2 ? RED : '#a82a4a', 'cloth');
    for (let i = 0; i < 5; i++) a.box(24 + i * 1.5, 9.012, -10 + (i % 2) * .3, 1.3, .014, 2, i % 2 ? '#8a6a52' : '#6a4a40', 'cloth', 0, i * .12, 0);
    // the buried helm: brow, eye slits and a red plume on the moor above, lamps in the room below
    for (let i = 0; i < 9; i++) a.box(-31, 1 + Math.sin(i / 8 * PI) * 2.4, 26.2 + i * .95, .7, 1.8, 1, i % 2 ? RED : '#a82a4a', 'cloth');
    a.box(-31, .6, 30, 7, .9, 9, '#6a6480', 'metal'); a.box(-31, 1.3, 30, 5, .7, 7, '#7a7494', 'metal'); a.box(-31, .7, 35, 7.4, 1, 1, GOLD, 'metal');
    for (const x of [-35.6, -26.4]) for (const z of [26.4, 33.6]) { a.glow(x, -3, z, .34, .5, .34, '#ffd27a'); a.box(x, -2.66, z, .5, .12, .5, GOLD, 'metal'); }
    for (const [x, y, z] of [[-31.6, -3.2, 17], [-30.4, 2.6, -8], [29, 2.4, -8]]) { a.glow(x + 1.8, y, z, .24, .4, .24, '#8ac8ff'); }
    // the red gap: two colossal hilts crossed over the way out
    for (const e of [-1, 1]) sword(30 + e * 7.6, -42.6, 10, 26, 1.8, -e * .42, 0, STEEL, true);
    ring(a, 30, 0, 34, 3.4, GOLD, 26, .2); ring(a, 30, 14, -36, 3.4, GOLD, 26, .2);
    a.sparkle(4, 4, 22, 8, ['#ffd27a', '#ff8a3a'], 4, .8); a.sparkle(30, 18, -38, 5, ['#ff5a7a', '#c8a0ff'], 3, .5); a.sparkle(6, 22, -25, 9, ['#c8a0ff'], 2, .4); a.sparkle(-6, -3, 7, 30, ['#c8a0ff', '#ff8a5a'], 3, .6);
  }

  const map = {
    id: 'blades', name: 'Graveyard of Giant Blades', line: 'Whoever carried these lost.', feel: 'open',
    theme: { sky: ['#180828', '#b4485e'], fog: [52, 142], sun: '#ffc8a0', light: [.95, .8, .88], air: ['#c8a0ff', '#ffd27a'], abyss: { type: 'dark', colors: ['#2a1022', '#5a2038', '#ffb070'] } },
    floorY: -16, land,
    palette: { top: '#8a7486', side: '#5a4458', under: '#3a2838', trim: '#c8a85a', pattern: 'stone' },
    skins: {
      moor: { top: '#7c7656', side: '#5e4048', under: '#3a2430', trim: '#b0a878', pattern: 'leaf' },
      barrow: { top: '#6e5a5e', side: '#5e4048', under: '#3a2430', trim: '#b0a878', pattern: 'stone' },
      redrock: { top: '#94666a', side: '#7a3e4c', under: '#421a24', trim: '#d8a878', pattern: 'stone' },
      shieldrock: { top: '#a8747a', side: '#6a3a5a', under: '#3a1a30', trim: '#e0c070', pattern: 'stone' },
      trod: { top: '#a8886c', side: '#5e4048', under: '#3a2a2a', trim: '#d8b890', pattern: 'sand' },
      forge: { top: '#8a6a64', side: '#543c4a', under: '#362430', trim: '#ff9a4a', pattern: 'brick' },
      camp: { top: '#a08468', side: '#5e4048', under: '#3a2a2a', trim: '#d8a878', pattern: 'sand' },
      guard: { top: '#778468', side: '#5a4450', under: '#382838', trim: '#e0c070', pattern: 'stone' },
      shield: { top: '#a84a58', side: '#5e3444', under: '#421824', trim: '#e0c070', pattern: 'metal' },
      road: { top: '#94808c', side: '#5e4450', under: '#3a2c38', trim: '#d8b8a0', pattern: 'stone' },
      flat: { top: '#d4d0e8', side: '#8a86a4', under: '#5a5670', trim: '#8ac8ff', pattern: 'metal' },
      leather: { top: '#b06a48', side: '#6a2a34', under: '#421a24', trim: '#e8b860', pattern: 'wood' },
      iron: { top: '#9a90b4', side: '#5a5274', under: '#2e2840', trim: '#e0d8f8', pattern: 'metal' },
      pommel: { top: '#e0c478', side: '#a8843a', under: '#6a5020', trim: '#fff0b8', pattern: 'metal' },
      helm: { top: '#6a6480', side: '#484258', under: '#2c2838', trim: '#c8a85a', pattern: 'metal' }
    },
    pieces,
    flags: ['wrap'],
    switches: [{ flag: 'wrap', k: 'lever', at: [34, 9, -5], mode: 'once' }],
    volumes: [{ k: 'dark', x: -31, y: -7, z: 30, w: 12, h: 6, d: 12, ambient: .6 }],
    lights: [{ at: [-31, -3, 30], r: 9 }, { at: [-31, -3, 14], r: 6 }],
    start: [30, 0, 34], exit: [30, 14, -36],
    checkpoints: [[30, 0, 34], [4, 0, 22], [-26, 12, -10], [6, 18, -25], [-18, 30, -30], [30, 14, -36], [28, 9, -5]],
    sites, marks, terraces, graph: 'a+b > c > top',
    gates: [
      gate('g1', -5.4, 17.3, -22.3, 3.4, 2.14, ['a', 'b']),                      // the end of the crossguard strap
      gate('g2', -2, 17.9, -17.4, 3.4, 2.66, ['a', 'b']),                        // the end of the sword bridge
      gate('g3', 11, 17, -16.6, 7, -2.94,   ['a', 'b']),                       // the top of the camp causeway
      gate('g4', 17.2, 17.2, -27.3, 4.8, 2.11, ['a', 'b']),                      // the road to the red gap
      gate('g5', 4.2, 19.8, -35.6, 4.4, -2.76, ['c']),                             // the pommel road off the shield
      gate('g6', -36, 12, -21.2, 6.8, PI, ['c'])                                 // the second spiral
    ],
    zones: [
      { x: -10, y: 9, z: 6, r: 7.8, h: 10, yaw: 'path', pitch: .92, dist: 7.4 },
      { x: -36, y: 21, z: -28, r: 8, h: 10, yaw: 'path', pitch: .92, dist: 7.4 }
    ],
    secrets: [[-18, 30, -35], [-34, -6, 33], [-30, 0, -15]],
    chests: [[41, 0, 37], [-33, -6, 27], [13, 18, -31], [34, 9, -12]],
    nooks: [[-18, 30, -35], [-34, -6, 33], [-30, 0, -15], [41, 0, 37], [29, 0, -8]],
    find: { id: 'blade_helm', name: 'The Helm With A Voice', at: [-31, -6, 30], r: 2, v: 'PICK', p: { rounds: 3 } },
    mechanic: { id: 'pendulum', family: 'pendulum' },
    props: ['snapped hilts', 'dented shields', 'rust flowers', 'gauntlet tent', 'torn banner', 'hanging swords', 'buried helm'],
    cast: 'blades', hazard: null,
    arrive: { style: 'walk', name: 'The crossed hilts', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the crossed hilts', prop() {} },
    art
  };
  return map;
})();

/* =====================================================================================================
   6. anvil: a foundry hollowed out of a mountain. A rock dome closes overhead, lava fills the bottom,
      galleries are hewn at four heights, and in the middle stands the anvil you fight on.
   ===================================================================================================== */
const anvil = (() => {
  const TOSTART = [[-4, 8, 33], [-18, 6, 34], [-26, 4, 21]];
  const TOBELLOWS = [[5, 8, 33], [18, 9, 32], [26, 12, 15]];
  const EAST = [[22, 12, -2], [20, 12, -2], [19, 16, -14], [8, 20, -11.5]];       // bellows to the anvil
  const UP = [[5, 20, -14.5], [16, 24, -18], [13, 30, -32], [6, 30, -31]];          // the anvil to the hammer pivot
  const LADLE = [[28, 12, -2], [34, 14, -11], [31, 16, -20]];
  const SLAG = [[-30.5, 4, 6], [-31, 0, -6], [-33, -4, -18]];
  const land = {
    cell: 1.5, box: [-45, -45, 45, 45], base: -10, y: 38, seed: 63, skin: 'mountain', rock: 'mountain',
    bands: [{ above: 13, skin: 'upperrock' }, { above: 24, skin: 'highrock' }],
    ops: [
      paint(R4(-45, -45, 45, 45), { walk: false }),                              // the mountain above is crags, not floor
      chamber(R4(-42, -43.5, 42, 34.5), -6, 40, { rough: 0, skin: 'slag' }),          // the great hall, down to the lava
      chamber(R4(-9, 34, 9, 43), 8, 7, { rough: 0, skin: 'soot' }),               // the gate you come in by
      level(R4(-9, 29, 9, 34), 8),
      level(R4(-37.5, 4.5, -16.5, 25.5), 4), paint(R4(-37.5, 4.5, -16.5, 25.5), { skin: 'ingot' }),        // A ingot yard
      level(R4(18, -4.5, 39, 16.5), 12), paint(R4(18, -4.5, 39, 16.5), { skin: 'bellows' }),       // B bellows gallery
      level(R4(-9, -15, 9, 3), 20), paint(R4(-9, -15, 9, 3), { skin: 'face' }),            // C the anvil face
      level(AT(2, -32, 6), 30), paint(AT(2, -32, 6), { skin: 'pivot' }),                   // T hammer pivot
      level(R4(-20, -35, -8, -24), 12), paint(R4(-20, -35, -8, -24), { skin: 'trough' }),  // W quench trough
      level(R4(24, -30, 37, -19), 16),      // X ladle gate
      level(R4(-39, -28, -29, -17), -4), level(R4(-29, -28, -20, -23), -4),                // H slag cellar
      level(R4(31, 17, 39, 24), 18),        // a loft only the hot air reaches
      trail(TOSTART, 6, { skin: 'brick' }), trail(TOBELLOWS, 6, { skin: 'brick' }),
      trail(EAST, 6, { skin: 'brick' }), trail(UP, 5, { skin: 'plate' }), trail(LADLE, 6, { skin: 'brick' }), trail(SLAG, 4.4, { skin: 'slag' }),
      // passages hewn into the walls of the hall
      tunnel([[37, 12, 12], [43, 12, 10], [43, 12, -3], [37, 12, -2]], 3.6, 4.6, { skin: 'slag', rough: 0 }),
      tunnel([[-36, 4, 19], [-43, 4, 20], [-43, 4, 30], [-34, 4, 31], [-27, 4, 24]], 3.6, 4.6, { skin: 'slag', rough: 0 }),
      { op: 'roof', shape: R4(-39, -28, -29, -17), y: 2, thick: 3, under: 'stalactite', skin: 'slag' },
      // the galleries are hewn: overhangs of rock hang over their backs
      { op: 'roof', shape: R4(-39, 3, -25.5, 27), y: 12, thick: 3, under: 'flat', skin: 'upperrock' },
      { op: 'roof', shape: R4(27, -6, 40.5, 12), y: 20, thick: 3, under: 'stalactite', skin: 'upperrock' },   // (stops short of the updraft)
      { op: 'roof', shape: R4(-21, -37.5, -6, -27), y: 19.5, thick: 3, under: 'flat', skin: 'upperrock' },
      // and pillars of the mountain still hold the dome up
      level(AT(-13, 26, 3.4), 38), level(AT(15, 23, 3), 38), level(AT(-39, -15, 3.4), 38), level(AT(16, -6, 2.6), 38), level(AT(-28, 36, 3), 38), level(AT(12, -40, 3), 38), level(AT(9, -26, 2.6), 38), level(AT(34, -38, 3.6), 38), level(AT(-12.5, 10, 2.4), 38), level(AT(-24, 31, 2.4), 38), level(AT(-28, -40, 3.5), 38), level(AT(24, -16, 3.6), 38), level(AT(-13, -18, 2.6), 38), level(AT(38, 28, 4.5), 38), level(AT(-38, 36, 6), 38), level(AT(19, -38, 4), 38)
    ]
  };
  const chain = (a, b) => bridge(a, b, 2.8, { skin: 'chain', sag: .4 });
  const links = (x, y, z) => disc(x, y, z, 2.6, { skin: 'plate' });
  const pieces = [
    // the chains across the moat, in front of the anvil
    chain([-18, 4, 17.5], [-.5, 8, 16.9]), links(2, 8, 16.6), chain([4.5, 8, 16], [17.9, 12, 10.6]),
    // the long chain walk round to the quench trough (the narrow way)
    chain([-35.6, 4, 4.5], [-39, 8, -6]), links(-39.2, 8, -8.4), chain([-38.8, 8, -10.6], [-34.6, 10, -22]), links(-34, 10, -24), chain([-31.6, 10, -24.6], [-19.3, 12, -27]),
    // up to the face: the chimney spiral
    deck(-18, 4, 5, 3.5, 3, { skin: 'ingot' }),
    helix(-18, -4, 8, 3, 4, 20, 0, -PI * 3, { skin: 'plate', look: 'stairs' }),
    path([[-18, 20, -12], [-8.6, 20, -11]], 3, { skin: 'plate' }),
    // the long way to the pivot, up the quench tower
    path([[-19, 12, -32], [-21.8, 12, -33.6]], 3, { skin: 'plate' }),
    helix(-28, -35.5, 6.5, 3, 12, 30, 1.27, -6.3, { skin: 'plate', look: 'stairs' }),
    path([[-21.8, 30, -33.5], [-3, 30, -34]], 3, { skin: 'plate' }),
    // chain climb out of the slag cellar, rungs up to the loft
    climb([-20, -24.5], [-20, -27.5], -4, 12, -PI / 2, 'bone'),
    // the ingot cart that rides its rail over the lava
    lift(-16.4, 4, 20, 3, 3, undefined, { pts: [[-6, 6, 24], [10, 10, 23], [18.4, 12, 13]], look: 'cart', mode: 'call', speed: 6, draw: ingots }),
    zip([7.2, 30, -30], [18, 9, 32], { shortcut: true }),
    zip([6, 20, 2.4], [4, 8, 31], { shortcut: true })
  ];
  const { sites, marks, terraces } = places({
    a: [-26, 4, 14, 14, 12], b: [28, 12, 6, 14, 14], c: [0, 20, -6, 14, 14], top: [2, 30, -32, 6, 6],
    lm: [0, 20, -12, 3, 3], hide: [-34, -4, -22, 4, 4], npc: [3.5, 8, 35.5, 3, 3], s0: [-34.5, 4, 9, 3, 3], s1: [-19.3, 12, -27, 3, 3]
  }, { in: [0, 8, 41], out: [31, 16, -27] });

  function ingots(lit) { for (let k = 0; k < 2; k++) for (let i = 0; i < 2 - k; i++) lit.box(-1 + i * .5 + k * .25, .2 + k * .3, -.9, .44, .28, 1, '#ffc04a', 'metal'); }

  function art(a) {
    const s = landArt(a, pieces, map);
    const IRON = '#4a4456', IRON2 = '#5c5468', DARK = '#2e2836', HOT = '#ff7a1f', GOLD = '#ffc04a', BRICK = '#7a4438';
    // the colossal anvil: the middle pillar is its waist; shoulders, horn and heel stand out from it
    const slab = (x, y0, y1, z, w, d, c) => s.box(x, (y0 + y1) / 2, z, w, y1 - y0, d, c, 'metal');
    for (const [y0, y1, g, c] of [[-6, -3, 2.4, IRON], [-3, -1.4, 1.2, IRON2], [13, 15, .7, IRON2], [15, 17, 1.4, IRON], [17, 19.2, 2, IRON2]]) {
      slab(0, y0, y1, -14 - g / 2 - .05, 18 + g * 2, g, c); slab(0, y0, y1, 2 + g / 2 + .05, 18 + g * 2, g, c);
      slab(-9 - g / 2 - .05, y0, y1, -6, g, 16, c); slab(9 + g / 2 + .05, y0, y1, -6, g, 16, c);
    }
    for (let i = 0; i < 6; i++) slab(11.6 + i * 1.3, 16.4 + i * .3, 19.2 - i * .1, -6, 1.34, 6.4 - i * 1, i % 2 ? IRON2 : '#66607a');
    for (const y of [-1.4, 13, 19.2]) { const g = y > 18 ? 2 : y > 0 ? .7 : 1.2; for (const e of [-1, 1]) { s.box(0, y, -6 + e * (8.1 + g), 18 + g * 2, .16, .1, HOT); s.box(e * (9.1 + g), y, -6, .1, .16, 16, HOT); a.glow(0, y, -6 + e * (8.12 + g), 17 + g * 2, .14, .06, HOT); a.glow(e * (9.12 + g), y, -6, .06, .14, 15, HOT); } }
    for (const [u, v] of [[0, 3], [-.8, 2.2], [.8, 2.2], [0, 1], [0, -.2]]) a.glow(u, 5 + v * 1.6, 2.08, 1, 1.3, .06, GOLD, 0, 0, PI / 4);
    // the lava is the only floor far below: veins of it climb the walls
    for (let i = -40; i <= 40; i += 5) for (const [x, z, dx] of [[i, -42.94, 1], [i, 33.94, 1], [-41.94, i, 0], [41.94, i, 0]]) {
      if (z > 33 && Math.abs(x) < 11) continue;
      const h = 4 + ((i * 7 + x) % 5 + 5) % 5 * 2.2;
      let px = x, pz = z;
      for (let k = 0; k < 4; k++) { const y = -4 + k * h / 4; a.glow(px, y + h / 8, pz, dx ? .28 : .08, h / 4 + .1, dx ? .08 : .28, k < 2 ? HOT : '#c8481a'); px += dx ? (k % 2 ? .5 : -.4) : 0; pz += dx ? 0 : (k % 2 ? .5 : -.4); }
    }
    // the rock dome: ribs of iron and glowing seams across the ceiling
    for (const z of [-26, -8, 10, 26]) { a.box(0, 35.6, z, 84, .7, 1.4, IRON, 'metal'); for (let x = -38; x <= 38; x += 9.5) { a.box(x, 34.9, z, 1, .9, 1.8, IRON2, 'metal'); a.glow(x, 34.4, z, .5, .14, .5, GOLD); } }
    // the great hammer on its pivot under the dome, never quite still
    { const g = a.group(-13, 34, -34, (b, l) => {
        const L = 30.5, dy = -6, pitch = Math.atan2(-dy, L);
        for (let i = 0; i < 10; i++) { const u = (i + .5) / 10; b.box(0, dy * u, L * u, 1.2 - u * .3, 1.2 - u * .3, L / 10 + .1, i % 3 ? '#6a4628' : '#8a5a32', 'wood', pitch, 0, 0); if (i % 3 === 0) b.box(0, dy * u, L * u, 1.6, 1.6, .5, IRON, 'metal', pitch, 0, 0); }
        b.box(0, dy - .4, L, 4.8, 3.6, 4.4, IRON2, 'metal'); b.box(0, dy - .4, L, 5.4, 1, 5, IRON, 'metal'); b.box(0, dy - 2.4, L, 4.2, .5, 3.8, DARK, 'metal');
        l.box(0, dy - 2.7, L, 3.4, .14, 3, HOT); for (const e of [-1, 1]) l.box(e * 2.43, dy - .2, L, .06, 1.4, 1.4, GOLD, 'plain', PI / 4, 0, 0);
        b.box(0, 0, 0, 2.6, 2.6, 2.6, IRON, 'metal', PI / 4, 0, 0);
      });
      g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(13, 28);
      a.anim((dt, t) => { const p = (t % 5) / 5; g.rotation.x = -.07 + Math.sin(p * PI * 2) * .035 + (p > .9 ? (p - .9) * .4 : 0); }); }
    for (const e of [-1, 1]) { a.box(-13 + e * 2, 34, -34 - e, 1.4, 1.4, 1.4, IRON, 'metal'); a.box(-13 + e * 2, 36, -34 - e, .7, 3, .7, IRON2, 'metal'); }
    // the rest of the mountain, behind the last of the hewn rock
    for (let i = -40; i <= 40; i += 16) for (const [x, z, dx] of [[i, -45.6, 1], [i, 45.6, 1], [-45.6, i, 0], [45.6, i, 0]]) if (!(dx && z > 0 && Math.abs(x) < 9)) a.box(x, 14, z, dx ? 18 : 1, 50, dx ? 1 : 18, (i & 16) ? '#3a262c' : '#33222a', 'stone');
    // hanging chains from the dome
    for (const [x, z, y] of [[-12, 8, 26], [13, 5, 27], [-24, -16, 26], [18, -34, 28], [-34, 14, 20], [34, -14, 26], [12, 24, 24], [-8, -20, 30]]) for (let h = y; h < 36; h += 1.5) a.box(x, h, z, (h * 2 | 0) % 2 ? .6 : .2, 1.52, (h * 2 | 0) % 2 ? .2 : .6, '#6a6478', 'metal');
    // A, the ingot yard: rails, stacked bars
    for (const z of [9.6, 11]) stripe(a, -35, z, -19, z + .001, 4, .2, '#8a8498', 'metal');
    for (let x = -34.6; x <= -19.4; x += 1.1) a.box(x, 4.005, 10.3, .3, .008, 2, '#6a4628', 'wood');
    const stack = (x, y, z, turn, n) => { for (let k = 0; k < n; k++) for (let i = 0; i < n - k; i++) s.box(x + Math.cos(turn) * (i + k * .5 - n / 2) * .86, y + .2 + k * .4, z - Math.sin(turn) * (i + k * .5 - n / 2) * .86, .8, .38, 1.5, (i + k) % 3 ? GOLD : '#ffd878', 'metal', 0, turn, 0); };
    for (const [x, y, z, t, n] of [[-37, 4, 10, PI / 2, 3], [-37, 4, 17, PI / 2, 3]]) stack(x, y, z, t, n);
    ring(a, -26, 4, 14, 4.6, '#c89a4a', 36, .22); ring(a, -26, 4.002, 14, 2.2, '#3e2a24', 22, .6); for (let i = 0; i < 4; i++) a.box(-26 + Math.sin(i * PI / 2 + PI / 4) * 3.4, 4.014, 14 + Math.cos(i * PI / 2 + PI / 4) * 3.4, 1.6, .016, .8, '#ffc04a', 'metal', 0, i * PI / 2 + PI / 4, 0);
    // B, the bellows gallery: two pairs that pump, a great gear laid in the floor
    for (const [x, z, turn, ph] of [[37.4, 6, -PI / 2, 0], [37.4, 11.4, -PI / 2, 2.4]]) {
      a.box(x, 11.3, z, 3.4, .5, 4, '#6a4628', 'wood', 0, turn, 0);
      const g = a.group(x, 11.6, z, b => { for (let k = 0; k < 5; k++) b.box(0, .2 + k * .3, 0, 3 - (k % 2) * .5, .3, 3.4 - (k % 2) * .5, k % 2 ? '#7a2a20' : '#9a3a28', 'cloth'); b.box(0, 1.8, 0, 3.4, .34, 3.8, '#6a4628', 'wood'); b.box(0, 2.1, 0, .4, .4, 1.6, IRON, 'metal'); });
      g.rotation.y = turn; a.anim((dt, t) => { g.scale.y = .75 + Math.sin(t * 2.2 + ph) * .25; });
    }
    ring(a, 28, 12, 6, 4.6, '#c89a4a', 36, .5); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.box(28 + Math.sin(t) * 5.2, 12.008, 6 + Math.cos(t) * 5.2, .7, .012, .8, '#c89a4a', 'metal', 0, t, 0); } spokes(a, 28, 12, 6, 1, 4.4, '#a87a30', 6, .4); ring(a, 28, 12.002, 6, 1.2, '#c89a4a', 14, .5);
    // C, the face: the mark where the hammer lands
    ring(a, 0, 20, -6, 4.2, '#c8c0d8', 40, .24); ring(a, 0, 20.002, -6, 3.1, HOT, 36, .14); spokes(a, 0, 20, -6, 4.6, 6.4, '#2e2836', 16, .12);
    for (let i = 0; i < 14; i++) { const t = i * 2.4, q = 1 + (i % 5) * .5; a.box(Math.sin(t) * q, 20.006 + i * .0004, -6 + Math.cos(t) * q, .12, .008, 1.3, '#2e2836', 'plain', 0, t * 2.3, 0); }
    // tongs for arches, over the way in and the ladle gate
    for (const [x, y, z, w] of [[0, 8, 34.4, 8.4], [31, 16, -19.4, 6.4]]) for (const e of [-1, 1]) { for (let k = 0; k < 7; k++) { const u = k / 6; s.box(x + e * (w - Math.sin(u * PI / 2) * (w - .6)), y + .4 + k * .85, z, .7, 1, .6, IRON2, 'metal', 0, 0, e * (.1 + u * .6)); } a.box(x + e * .5, y + 6.4, z, 1.4, .5, .5, GOLD, 'metal', 0, 0, e * .5); }
    // W, the quench trough: cold water and steam
    a.box(-14, 12.4, -34.4, 10, .8, 1.2, '#6a4628', 'wood'); a.glow(-14, 12.85, -34.4, 9.4, .08, .9, '#4ab8e8'); a.smoke(-14, 13.2, -34.4, ['#e8f8ff', '#bfe0f0'], 1.4);
    a.drip(-19.2, 13.2, -34.4, '#8ae0ff'); ring(a, -14, 12, -29.5, 3.6, '#4ab8e8', 30, .5); ring(a, -14, 12.002, -29.5, 2.4, '#bfeaff', 24, .14);
    // gear pins round the pivot
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.box(2 + Math.sin(t) * 6.4, 29, -32 + Math.cos(t) * 6.4, 1, 1.2, 1.4, '#c89a4a', 'metal', 0, t, 0); }
    ring(a, 2, 30, -32, 4.2, '#8a6a30', 28, .4); ring(a, 2, 30.002, -32, 1.6, HOT, 14, .2);
    // the slag cellar: a wall of lucky horseshoes, slag pots, coal
    for (const [x, y] of [[-37, -2.4], [-35.6, -1.2], [-34, -2.6], [-32.6, -1.4], [-31, -2.2]]) { a.box(x - .3, y, -27.8, .16, .8, .08, '#d8d0e8', 'metal'); a.box(x + .3, y, -27.8, .16, .8, .08, '#d8d0e8', 'metal'); a.box(x, y + .42, -27.8, .76, .16, .08, '#d8d0e8', 'metal'); }
    for (const z of [-19.4, -25.6]) { a.box(-38.4, -3.6, z, .9, .9, .9, IRON, 'metal'); a.glow(-38.4, -3.1, z, .7, .12, .7, HOT); }
    for (const [x, z] of [[-30, -19], [-37, -18], [-23, -24], [34, -20], [-6, 31]]) { const y = s.at(x, z, x < -20 && z < -16 ? 0 : 20); for (let i = 0; i < 6; i++) a.box(x + Math.sin(i * 2) * .5, y + .18 + (i % 2) * .2, z + Math.cos(i * 2) * .5, .5, .36, .5, '#241c22', 'crack', 0, i, 0); }
    // lamps: braziers along the galleries, and crystals of cold blue in the hewn passages
    for (const [x, y, z] of [[-7.6, 8, 30], [7.6, 8, 30], [-35, 4, 7.4], [-19.4, 4, 7.4], [21, 12, 15], [35, 12, -3], [-8.6, 20, 1], [8.6, 20, 1], [25, 16, -29], [-18.8, 12, -25], [32, 18, 23]]) { a.box(x, y + .4, z, .3, .8, .3, IRON, 'metal'); a.box(x, y + .9, z, .8, .24, .8, IRON2, 'metal'); a.fire(x, y + 1, z, ['#ff5a1f', '#ffb02e'], 1); }
    for (const [x, y, z] of [[43.6, 14, -4], [43.6, 14.6, -8], [-43.6, 6, 24], [-43.6, 6.4, 29], [-30, 6, 32.6]]) for (let i = 0; i < 3; i++) a.glow(x, y + i * .3 - .3, z + i * .4, .24, .9 - i * .2, .24, '#8ac8ff', .3 * i, i, .2);
    // the vent that throws you to the loft
    ring(a, 33.6, 12, 15.2, 1.2, HOT, 14, .24); ring(a, 33.6, 12.002, 15.2, .65, GOLD, 10, .2); a.sparkle(33.6, 15, 15.2, 1.2, ['#ff7a1f', '#ffd23a'], 8, 2.4);
    a.sparkle(0, -2, -6, 26, ['#ff7a1f', '#ffd23a'], 6, 1.6); a.sparkle(2, 33, -32, 6, ['#ffd23a'], 2, .8);
  }

  const map = {
    id: 'anvil', name: 'The Anvil of the World', line: 'The hammer keeps its own time.', feel: 'enclosed',
    theme: { sky: ['#1c0a14', '#d0581e'], fog: [46, 132], sun: '#ffd0a0', light: [.98, .78, .72], air: ['#ff5a1f', '#ffb02e'], abyss: { type: 'lava', colors: ['#2e1018', '#ff5a1f', '#ffd23a'] } },
    floorY: -15, land,
    palette: { top: '#7a7084', side: '#4a4456', under: '#2e2836', trim: '#ffb04a', pattern: 'metal' },
    skins: {
      mountain: { top: '#4a3638', side: '#5a3e40', under: '#3a262c', trim: '#a8644a', pattern: 'stone' },
      upperrock: { top: '#4a3440', side: '#4e3848', under: '#3a262c', trim: '#a8645a', pattern: 'stone' },
      highrock: { top: '#3e3048', side: '#43344e', under: '#2e2438', trim: '#8a6a8a', pattern: 'stone' },
      soot: { top: '#7e6a68', side: '#544448', under: '#362a30', trim: '#e89a5a', pattern: 'brick' },
      brick: { top: '#a86a54', side: '#7a4438', under: '#4a2824', trim: '#ffc078', pattern: 'brick' },
      plate: { top: '#8a8298', side: '#565066', under: '#36303e', trim: '#ffb04a', pattern: 'metal' },
      chain: { top: '#8a8498', side: '#4a4456', under: '#2e2836', trim: '#c8c0d8', pattern: 'metal' },
      ingot: { top: '#8c7868', side: '#6a4a3a', under: '#3e2a24', trim: '#ffc04a', pattern: 'stone' },
      bellows: { top: '#8a5a4a', side: '#6a3428', under: '#3e1e1a', trim: '#e8a84a', pattern: 'wood' },
      face: { top: '#a8a2ba', side: '#6a647c', under: '#46405a', trim: '#e8e0f8', pattern: 'metal' },
      trough: { top: '#6a8494', side: '#44586a', under: '#2a3644', trim: '#8ae0ff', pattern: 'stone' },
      pivot: { top: '#c8a060', side: '#8a6a30', under: '#5a4420', trim: '#fff0b0', pattern: 'metal' },
      slag: { top: '#6a5458', side: '#46363c', under: '#2c2026', trim: '#ff8a3a', pattern: 'crack' }
    },
    pieces,
    flags: [], switches: [],
    volumes: [
      { k: 'water', id: 'lava', x: 0, z: -4.5, w: 84, d: 77, bed: -7, levels: [-4.8], kind: 'lava', deep: 'reset' },
      { k: 'wind', x: 33.6, y: 12, z: 15.2, w: 2.6, h: 7, d: 2.6, v: [0, 7, 0] },
      // the one falling strike this map is allowed: a fixed square on the face, only while someone is on it
      { k: 'strike', site: 'c', squares: [[0, 20, -6, 3]], cycle: { period: 5, warn: 1.8 }, look: 'hammer' }
    ],
    lights: [
      { at: [0, 11, 33], r: 10 }, { at: [-27, 8, 14], r: 13 }, { at: [28, 16, 6], r: 13 }, { at: [0, 25, -6], r: 14 }, { at: [2, 34, -32], r: 10 }, { at: [-14, 16, -29], r: 10 }, { at: [31, 20, -24], r: 10 },
      { at: [-34, -1, -22], r: 9 }, { at: [42, 15, -4], r: 7 }, { at: [-42, 7, 25], r: 7 }, { at: [0, -2, 14], r: 16 }, { at: [0, -2, -26], r: 16 }, { at: [-22, -2, -4], r: 14 }, { at: [20, -2, -24], r: 14 }, { at: [34, 22, 20], r: 7 }
    ],
    start: [0, 8, 37.5], exit: [30, 16, -24],
    checkpoints: [[0, 8, 37.5], [-26, 4, 14], [28, 12, 6], [0, 20, -6], [2, 30, -32], [30, 16, -24], [-14, 12, -30]],
    sites, marks, terraces, graph: 'a+b > c > top',
    gates: [
      gate('g1', -10.6, 20, -11.2, 3.2, 1.475, ['a', 'b']),                      // off the chimney spiral
      gate('g3', 11.4, 19, -12.2, 7, -1.37, ['a', 'b']),                       // the top of the bellows road
      gate('g2', 9.6, 21.7, -16, 6.6, 1.87, ['c']),                            // the stair to the pivot
      gate('g4', -9, 30, -34, 3.4, PI / 2, ['c'])                                // and the quench tower's catwalk
    ],
    zones: [
      { x: -18, y: 12, z: -4, r: 10, h: 9, yaw: 'path', pitch: .9, dist: 7.6 },
      { x: -28, y: 21, z: -35.5, r: 8.5, h: 10, yaw: 'path', pitch: .9, dist: 7.6 }
    ],
    secrets: [[35, 18, 21], [-36.4, -4, -25], [-43, 4, 27]],
    chests: [[37, 18, 22], [43, 12, 3], [-17, 12, -33], [33, 16, -27]],
    nooks: [[35, 18, 21], [-36.4, -4, -25], [-43, 4, 27], [43, 12, 3]],
    find: { id: 'anvil_shoes', name: 'The Lucky Horseshoe Wall', at: [-34, -4, -25], r: 2, v: 'PICK', p: { rounds: 3 } },
    mechanic: { id: 'hammer_beat', family: 'falling strike fixed' },
    props: ['ingot carts', 'chimney bellows', 'tong arches', 'water chutes', 'gear pins', 'chimney stacks', 'horseshoe wall'],
    cast: 'anvil', hazard: null,
    arrive: { style: 'walk', name: 'The white-hot horseshoe', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the horseshoe', prop() {} },
    art
  };
  return map;
})();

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
export const MAPS = solidTops({ birthday, sky_stalk, river_sea, game_dice, blades, anvil });
