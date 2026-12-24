// Story maps, packet 2: the Giant's Kitchen, the Cloud Pastures, the Lamplit Roofs, the Brass Orrery,
// the Walking Mountain and the Paper Valley. Pure data and functions for layers.js (terrain.js only, for blocker tops).
// Collision is all in `pieces`; art() only draws. Anything solid that art shows on a floor has a hidden block.
import { landOf } from './terrain.js';
const PI = Math.PI, TAU = PI * 2;

/* ================= pieces ================= */
const deck = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const disc = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const ramp = (a, b, w = 3, o) => ({ k: 'ramp', a, b, w, ...o });
const stairs = (pts, o) => ({ k: 'stairs', pts, w: 3, rail: 'both', ...o });
const bridge = (a, b, o) => ({ k: 'bridge', a, b, w: 3, sag: .3, ...o });
const ladder = (x, z, y0, y1, yaw, o) => ({ k: 'ladder', x, z, y0, y1, yaw, ...o });
const zip = (a, b, o) => ({ k: 'zip', a, b, speed: 11, ...o });
const lift = (x, y, z, w, d, to, o) => ({ k: 'lift', x, y, z, w, d, to, speed: 5, ...o });
const room = (x, y, z, w, d, doors, o) => ({ k: 'room', x, y, z, w, d, h: 4, doors: doors.split('').map(side => ({ side, w: 3, h: 3 })), ...o });
const helix = (x, z, r, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w: 3, y0, y1, a0, sweep, ...o });
const hid = (x, y, z, w, h, d) => ({ k: 'block', hide: true, x, z, w, d, y0: y, y1: y + h });   // what a prop blocks
// a square landing where a stair, ramp, bridge or spiral meets a floor at an angle: without it there is a sliver to snag on
function docked(pieces) {
  const out = [];
  for (const p of pieces) {
    out.push(p);
    if (p.dock === false || !['stairs', 'ramp', 'bridge', 'helix'].includes(p.k)) continue;
    let ends;
    if (p.k === 'helix') {
      const at = f => { const t = p.a0 + f * Math.sign(p.sweep); return [p.x + Math.sin(t) * p.r, 0, p.z + Math.cos(t) * p.r]; };
      const n = Math.abs(p.sweep), a = at(0), b = at(n);
      a[1] = p.y0; b[1] = p.y1;
      ends = [[a, at(.2)], [b, at(n - .2)]];
    } else {
      const P = p.k === 'stairs' ? p.pts : [p.a, p.b], n = P.length - 1;
      ends = [[P[0], P[1]], [P[n], P[n - 1]]];
    }
    ends.forEach(([q, next], i) => {
      if (p.skipDock === i) return;
      const L = Math.hypot(q[0] - next[0], q[2] - next[2]) || 1, dx = (q[0] - next[0]) / L, dz = (q[2] - next[2]) / L, d = p.dockDepth ?? 1.8;
      out.push({ k: 'deck', x: +(q[0] + dx * d / 2).toFixed(3), y: q[1], z: +(q[2] + dz * d / 2).toFixed(3), w: p.w ?? 3, d, yaw: +Math.atan2(dx, dz).toFixed(4), thick: .35, skin: p.skin, when: p.when });
    });
  }
  return out;
}
// a rectangle with round corners, as overlapping pieces of one height
const rounded = (x, y, z, w, d, r, o) => [deck(x, y, z, w, d - 2 * r, o), deck(x, y, z, w - 2 * r, d, o), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => disc(x + i * (w / 2 - r), y, z + j * (d / 2 - r), r, o))];
const gate = (id, x, y, z, yaw, needs, o) => ({ id, x, y, z, w: 3.2, yaw, needs, ...o });
const site = (x, y, z, w = 3, d = 3) => ({ x, y, z, w, d });
const sw = (flag, k, x, y, z, mode, o) => ({ flag, k, at: [x, y, z], mode, ...o });

// the parts every map shares: marks, terraces, both portals and the camp of checkpoints
function finish(m) {
  const S = m.sites;
  m.marks = {};
  for (const k of ['a', 'b', 'c', 'top', 'lm', 'hide', 'npc', 's0', 's1']) m.marks['q_' + k] = [S[k].x, S[k].y, S[k].z];
  m.marks.gate_in = [m.portals.in.x, m.portals.in.y, m.portals.in.z];
  m.marks.gate_out = [m.portals.out.x, m.portals.out.y, m.portals.out.z];
  m.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), ...S[k] }));
  m.hazard = null;
  m.arrive = { style: 'walk', name: m.name };
  m.leave = { style: 'walk', name: 'The way home' };
  return m;
}

/* ================= drawing helpers ================= */
// a twelve sided drum, standing
function drum(a, x, y0, y1, z, r, c, kind = 'plain', turn = 0) {
  const side = 2 * r * Math.tan(PI / 12);
  for (let k = 0; k < 6; k++) a.box(x, (y0 + y1) / 2 - k * .003, z, side, y1 - y0, r * 2, c, kind, 0, turn + k * PI / 6, 0);
}
// a lumpy round thing
function blob(a, x, y, z, r, c, kind = 'plain', ry = 0) {
  a.box(x, y, z, r * 1.5, r * 1.5, r * 1.5, c, kind, 0, ry, 0);
  a.box(x, y, z, r * 2, r * .95, r * .95, c, kind, 0, ry, 0);
  a.box(x, y, z, r * .95, r * 2, r * .95, c, kind, 0, ry, 0);
  a.box(x, y, z, r * .95, r * .95, r * 2, c, kind, 0, ry, 0);
}
// a straight round-ish beam from p to q, drawn as one box
function beam(a, p, q, t, c, kind = 'plain') {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], h = Math.hypot(dx, dz), len = Math.hypot(h, dy);
  // the box's length is turned to point from p to q
  a.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, t, t, len, c, kind, -Math.atan2(dy, h), Math.atan2(dx, dz), 0);
}
// a lamp on a short post: always stands off the walking space
function lamp(a, x, y, z, c = '#ffd27a', post = '#3a3448', h = 1.6) {
  a.box(x, y + h / 2, z, .18, h, .18, post, 'metal');
  a.glow(x, y + h + .16, z, .36, .38, .36, c, 0, .785, 0);
  a.box(x, y + h + .42, z, .52, .12, .52, post, 'metal', 0, .785, 0);
}
// flat paint on a floor (never more than a finger high)
const paint = (a, x, y, z, w, d, c, ry = 0, kind = 'plain') => a.box(x, y + .012, z, w, .02, d, c, kind, 0, ry, 0);
function checks(a, x, y, z, w, d, s, c, gap = 0) {
  for (let i = 0; i * s < w - .01; i++) for (let j = 0; j * s < d - .01; j++) if ((i + j) % 2 === 0) paint(a, x - w / 2 + s * (i + .5), y, z - d / 2 + s * (j + .5), s - gap, s - gap, c);
}
// a puffy cloud under or beside a place: heaps of turned lumps, shaded low to high, never one flat slab
function cloud(a, x, y, z, s, c1, c2) {
  for (let k = 0; k < 7; k++) {
    const q = k * 2.4, d = k ? s * (.45 + .85 * a.R()) : 0, r = s * (k ? a.rr(.28, .52) : .62), px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d * .7;
    a.glow(px, y - .3 * r - k * .013, pz, r * 1.7, r * .7, r * 1.7, c1, 0, q, 0);
    a.glow(px, y + .25 * r - k * .011, pz, r * 1.25, r * .7, r * 1.25, c2, 0, q + .6, 0);
    if (k % 2 === 0) a.glow(px, y + .72 * r, pz, r * .7, r * .5, r * .7, c2, 0, q + 1.1, 0);
  }
}
// voxel columns filling a rounded body: col(x, z) -> [bottom, top] or null; paint(x, y, z) -> colour
function voxels(a, x0, x1, z0, z1, step, col, paintAt, kind) {
  const H = (x, z) => { const c = col(x, z); if (!c) return null; const lo = Math.round(c[0] * 2) / 2, hi = Math.round(c[1] * 2) / 2; return hi > lo ? [lo, hi] : null; };
  for (let x = x0; x <= x1; x += step) for (let z = z0; z <= z1; z += step) {
    const c = H(x, z); if (!c) continue;
    const n = [H(x - step, z), H(x + step, z), H(x, z - step), H(x, z + step)];
    const under = n.some(q => !q) ? c[0] : Math.min(c[1], Math.max(c[0] + .5, ...n.map(q => q[0])));
    const over = n.some(q => !q) ? c[0] : Math.max(c[0], Math.min(c[1] - .5, ...n.map(q => q[1])));
    const runs = under >= over ? [[c[0], c[1]]] : [[c[0], under], [over, c[1]]];
    for (const [lo, hi] of runs) {
      let from = lo, cur = null;
      for (let y = lo; y < hi - .01; y += 1) {
        const col2 = paintAt(x, Math.min(hi, y + 1) - .5, z);
        if (cur && col2 !== cur) { a.box(x, (from + y) / 2, z, step, y - from, step, cur, kind); from = y; }
        cur = col2;
      }
      if (cur) a.box(x, (from + hi) / 2, z, step, hi - from, step, cur, kind);
    }
  }
}

/* ================================================================================================
   2. THE GIANT'S KITCHEN: one closed kitchen. A lino plain with flour drifts, the table and the counter as
   broad masses you go under and into, a larder tower, and everything in it throws you somewhere
   ================================================================================================ */
const kitchen = (() => {
  const rect = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
  const raise = (x0, z0, x1, z1, y) => ({ op: 'raise', shape: rect(x0, z0, x1, z1), y });
  const dig = (x0, z0, x1, z1, y) => ({ op: 'dig', shape: rect(x0, z0, x1, z1), y });
  const paintOp = (x0, z0, x1, z1, o) => ({ op: 'paint', shape: rect(x0, z0, x1, z1), ...o });
  const geyser = (x, y, z, to, phase) => ({ k: 'pad', id: 'lid' + phase, x, y, z, to, kind: 'geyser', r: 1.2, every: 4, phase });

  const land = {
    cell: 1, box: [-43, -43, 43, 43], base: -9, y: 0, seed: 23, skin: 'lino', rock: 'cupboard',
    ops: [
      // the run of cereal boxes across the floor: it shuts the stove corner off from the rest of the kitchen
      raise(-43, 13, -33, 15, 7), raise(-26, 13, 14, 15, 7), raise(12, 15, 14, 20, 7), raise(12, 27, 14, 43, 7),
      paintOp(-43, 13, -33, 15, { walk: false }), paintOp(-26, 13, 14, 15, { walk: false }), paintOp(12, 15, 14, 20, { walk: false }), paintOp(12, 27, 14, 43, { walk: false }),
      // the counter: one great cupboard block, its larder end standing a storey higher
      raise(-40, -31, 12, -13, 16),
      raise(-40, -31, -22, -15, 24),
      dig(-28, -25, -22, -20, 16),                                             // the slot up into the larder
      raise(-17, -27, -13, -17, 19.5),                                          // the giant's loaf, left on the counter
      paintOp(-17, -27, -13, -17, { skin: 'bread', walk: false }),
      raise(6, -20, 10, -13, 18.5), paintOp(6, -20, 10, -13, { skin: 'butter', walk: false }),   // and his butter
      // splashboard at the back of the counter, with a gap to slip behind
      raise(-12, -29, -5, -28, 18.5), raise(1, -29, 9, -28, 18.5),
      // the tall cupboard the dumbwaiter serves
      raise(20, -24, 34, -11, 16),
      // the leaning boards: the one narrow way up from the gate to the table
      { op: 'trail', pts: [[16, 0, 24], [22.5, 3, 24.5], [25, 5.4, 19], [24, 8, 11.4]], w: 3, skin: 'drawer' },
      // the cupboard you go inside: two doors and a dim room behind them
      { op: 'cave', shape: rect(-10, -24, 7, -16), y: 0, h: 6.5, dome: .5, rough: .2, skin: 'cellar' },
      { op: 'cave', pts: [[-7, 0, -12.5], [-7, 0, -18]], w: 4.4, h: 5.5, rough: .2, skin: 'cellar' },
      { op: 'cave', pts: [[4, 0, -12.5], [4, 0, -18]], w: 4.4, h: 5.5, rough: .2, skin: 'cellar' },
      // the pan rack shelf, and the burst flour sack that makes a slope up to it
      raise(-37, -7, -20, 8, 8),
      { op: 'trail', pts: [[-4, 0, -2], [-9, 2, 8], [-17, 5, 8], [-21, 8, 2]], w: 5, skin: 'flour' },
      { op: 'hill', at: [-13, -5], r: 6, y: 3, r1: .5 }, { op: 'paint', shape: { at: [-13, -5], r: 6 }, skin: 'flour' },
      // flour drifts round the stove corner and under the table
      { op: 'hill', at: [-37, 38], r: 8, y: 3.4, r1: 1 }, { op: 'paint', shape: { at: [-37, 38], r: 8 }, skin: 'flour' },
      { op: 'hill', at: [-17, 38], r: 5, y: 2.2 }, { op: 'paint', shape: { at: [-17, 38], r: 5 }, skin: 'flour' },
      { op: 'hill', at: [37, 2], r: 7, y: 3 }, { op: 'paint', shape: { at: [37, 2], r: 7 }, skin: 'flour' },
      // the table: four legs, a top you walk on and under
      raise(18, -8, 20, -6, 7.2), raise(32, -8, 34, -6, 7.2), raise(18, 10, 20, 12, 7.2), raise(32, 10, 34, 12, 7.2),
      { op: 'roof', shape: rect(18, -8, 34, 12), y: 7, thick: 1, skin: 'table' },
      // the mouse cellar under the boards, its ramp, and the shaft the lift stands in
      { op: 'cave', pts: [[15, 0, 29], [20, -3, 34], [26, -6, 34.5]], w: 4.4, h: 4.4, rough: .2, skin: 'cellar' },
      { op: 'cave', shape: rect(25, 30, 36, 39), y: -6, h: 4.4, rough: .2, skin: 'cellar' },
      dig(28, 26, 33, 31, -6),
      paintOp(-40, -31, 12, -13, { skin: 'marble', y: 16 }),
      paintOp(-40, -31, -22, -15, { skin: 'shelf', y: 24 }),
      paintOp(-37, -7, -20, 8, { skin: 'iron' }),
      paintOp(20, -24, 34, -11, { skin: 'shelf', y: 16 }),
      paintOp(-37, 24, -25, 37, { skin: 'mat', y: 0 }),
      { op: 'paint', shape: { at: [2, 37], r: 4.5, rough: .5 }, skin: 'soup', surf: 'sticky', y: 0 }
    ]
  };

  const pieces = [
    room(-11, 0, 22, 6, 6, 's', { skin: 'glass', roof: 'glass', h: 3.6 }),      // the jam jar
    // the hanging tablecloth and the tea towel
    { k: 'climb', a: [18, 0], b: [18, 6], y0: 0, y1: 8, yaw: -PI / 2, style: 'cloth' },
    { k: 'climb', a: [-3.6, -13], b: [.6, -13], y0: 0, y1: 16, yaw: 0, style: 'cloth' },
    // kettle vents, and the toaster that pops you up onto the counter
    geyser(36.5, 0, 9, [31, 8, 8], 0),
    geyser(20.5, 8, -5.6, [11, 16, -21.5], 2),
    { k: 'pad', id: 'lid1', x: -24, y: 8, z: -4.6, to: [-18, 16, -16.5], kind: 'catapult', r: 1.2, every: 3, phase: 1 },
    // the breadstick across to the tall cupboard, and the dumbwaiter up to it
    bridge([11, 16, -21], [20.8, 16, -18], { sag: .35, skin: 'bread' }),
    lift(29, 8, -9.4, 4, 3, [0, 8, 0], { skin: 'iron' }),
    lift(30.5, -6, 29, 4, 4, undefined, { pts: [[30.5, 9, 29], [30.5, 8, 14]], skin: 'iron', shortcut: true }),
    // up the spaghetti inside the slot, to the larder
    { k: 'climb', a: [-28, -20], b: [-28, -25], y0: 16, y1: 24, yaw: PI / 2, style: 'vine' },
    zip([-32, 24, -15.2], [-27, 8, 3], { shortcut: true }),
    // the jelly that throws you to the jam shelf
    deck(-35.6, .3, 26, 3, 3, { skin: 'jelly', thick: .6, bounce: { vy: 14.8 } }),
    deck(-40, 5, 26, 5, 5, { skin: 'shelf', open: true, thick: .5 }),
    // the crumb shelf, a hop off the pan rack
    deck(-35, 8, 9.8, 4, 3.6, { skin: 'shelf', open: true }),
    // the locked pantry on the pan rack
    { k: 'room', x: -33.4, y: 8, z: 1.4, w: 5, d: 5, h: 3.6, roof: 'flat', walls: 'nesw', skin: 'cellar', doors: [{ side: 'e', w: 2.4, h: 2.8, when: { flag: 'pantry' } }] },

    // props you can bump into
    hid(-8.2, 0, 29, 3, 4, 7),                                                  // the mug
    hid(-19, 0, 30.1, 1.7, 4, 1.9), hid(-19, 0, 32.3, 1.7, 4, 2.4),         // salt and pepper
    hid(-24, 0, 40.4, 7, 1.7, 1.5),                                            // rolling pin
    hid(33, 8, 9.6, 2.2, 2.4, 2.2),                                            // plate stack on the table
    hid(-36, 8, 6.6, 1.4, 2.6, 1.4), hid(32.6, 8, -5.6, 2.2, 3.4, 2.4)         // pot, teapot
  ];

  function art(a) {
    const WALL = 43.6, WOOD = '#8a5630', DARK = '#5a3826', GOLD = '#e8c060';
    // four tiled walls close the kitchen in, with two windows full of evening and the door the cook left by
    for (const [ax, s] of [['z', -1], ['z', 1], ['x', -1], ['x', 1]]) for (let i = 0; i < 11; i++) for (let j = 0; j < 6; j++) {
      const u = -40 + i * 8, y = -9 + j * 7 + 3.5, c = (i + j) % 2 ? '#d8b490' : '#c8a080';
      const win = ax === 'z' && s < 0 && y > 14 && y < 33 && ((u > -20 && u < 0) || (u > 14 && u < 34));
      if (win) continue;
      if (ax === 'z') a.box(u, y, s * (WALL + .5), 7.9, 6.9, 1, c, 'stone'); else a.box(s * (WALL + .5), y, u, 1, 6.9, 7.9, c, 'stone');
    }
    for (const s of [-1, 1]) { a.box(0, 3.4, s * (WALL - .1), 88, .8, .3, '#a8743c', 'wood'); a.box(s * (WALL - .1), 3.4, 0, .3, .8, 88, '#a8743c', 'wood'); a.box(0, 33.4, s * (WALL - .2), 88, 1.2, .5, WOOD, 'wood'); a.box(s * (WALL - .2), 33.4, 0, .5, 1.2, 88, WOOD, 'wood'); }
    for (const wx of [-10, 24]) {
      a.glow(wx, 23.5, -WALL - .8, 19, 19, .4, '#ffc486'); a.glow(wx, 18, -WALL - .55, 19, 6, .3, '#ff9a6a'); a.glow(wx + 3, 28, -WALL - .5, 4, 4, .2, '#fff6d8', 0, 0, .785);
      for (const dx of [-9.6, 0, 9.6]) a.box(wx + dx, 23.5, -WALL - .1, .8, 20, .8, WOOD, 'wood');
      for (const dy of [-9.6, 0, 9.6]) a.box(wx, 23.5 + dy, -WALL, 20, .8, .9, WOOD, 'wood');
    }
    a.box(30, 6, WALL - .1, 11, 18, .4, WOOD, 'wood'); for (const y of [1, 8]) a.box(30, y, WALL - .35, 8.6, 5.4, .2, '#6a3e24', 'wood'); a.box(26, 6, WALL - .5, .7, .7, .5, GOLD, 'metal'); a.glow(36.2, 6, WALL - .1, 1.2, 18, .2, '#ffd9a0');
    // the lino: big red and cream squares, on the flat floor only
    for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) if ((i + j) % 2 === 0) {
      const x = -40 + i * 5, z = -40 + j * 5;
      const busy = (z > 8 && z < 20 && x < 16) || (x > 8 && x < 18 && z > 13) || z < -10 || (x > -41 && x < -18 && z > -10 && z < 12) || (x > -22 && x < 2 && z > -13 && z < 11) || (x > 29 && z > -7 && z < 11) || (x > 12 && z > 23) || (x < -28 && z > 22) || (x > -23 && x < -11 && z > 32);
      if (!busy) paint(a, x, 0, z, 4.6, 4.6, '#c8603a');
    }
    // the cereal boxes: bright fronts, a giant spoon on each, lids askew
    for (const [x, c, c2] of [[-38, '#d8483a', '#ffd23a'], [-22, '#e8a030', '#c83a2a'], [-15, '#4a9a5a', '#ffe8a0'], [-7, '#8a5ac8', '#ffd23a'], [1, '#d8483a', '#8ad8ff'], [8.5, '#3a7ac8', '#ffd23a']]) {
      for (const s of [-1, 1]) {
        a.box(x, 3.6, 14 + s * 1.06, 7.2, 6.6, .12, c, 'cloth'); a.box(x, 5, 14 + s * 1.14, 5.4, 1.6, .1, c2); a.box(x - 1, 2.4, 14 + s * 1.14, 2.6, 2, .1, '#f4ecd8'); a.box(x + 1.4, 2.6, 14 + s * 1.14, .5, 3, .1, '#c8ccd8', 'metal', 0, 0, .5);
      }
      a.box(x, 7.35, 14, 7.3, .5, 2.1, c, 'cloth'); a.box(x + 2, 7.9, 14 + .4, 3, .14, 1.4, c2, 'cloth', .35, .2, 0);
    }
    for (const [z, c, c2] of [[31, '#d8483a', '#ffd23a'], [38.5, '#4a9a5a', '#ffe8a0'], [17.4, '#e8a030', '#fff2a8']]) for (const s of [-1, 1]) {
      const d = z < 20 ? 4.4 : 7; a.box(13 + s * 1.06, 3.6, z, .12, 6.6, d, c, 'cloth'); a.box(13 + s * 1.14, 5, z, .1, 1.6, d - 1.6, c2); a.box(13 + s * 1.14, 2.4, z, .1, 2, 2.2, '#f4ecd8');
    }
    // THE STOVE with a face in its pot and no fire in its belly, behind the counter, looking at you
    a.box(-2, 3, -39.4, 22, 24, 7.6, '#3c3c4a', 'metal');
    for (const s of [-1, 1]) a.box(-2 + s * 11.3, 3, -39.4, 1.2, 25, 8.2, '#2c2c38', 'metal');
    a.box(-2, 15.6, -39, 24, 1.4, 9, '#585868', 'metal');
    a.box(-2, 7, -35.4, 13, 10, .6, '#50505e', 'metal'); a.box(-2, 6.6, -35.1, 10, 7, .2, '#14101a');
    for (let k = 0; k < 6; k++) a.box(-7 + k * 2, 6.6, -35, .5, 7, .2, '#6a6a7c', 'metal');
    for (let k = 0; k < 5; k++) a.glow(-6 + k * 2, 3.6, -34.9, 1.1, .5, .3, k % 2 ? '#5a2a20' : '#6a3420');
    drum(a, -2, 16.3, 24.6, -38.6, 5.2, '#8a8a9c', 'metal'); drum(a, -2, 24.6, 25.8, -38.6, 5.9, '#b0b0c2', 'metal'); drum(a, -2, 25.6, 26.2, -38.6, 5, '#5a4a3a');
    for (const s of [-1, 1]) { a.box(-2 + s * 6.4, 22.4, -38.6, 1.8, 1, 1.6, '#8a8a9c', 'metal'); a.box(-2 + s * 7.3, 21.3, -38.6, .7, 3, 1.4, '#8a8a9c', 'metal'); }
    for (const s of [-1, 1]) { a.box(-2 + s * 2.2, 22.6, -33.3, 2.2, .5, .4, '#1a1420'); a.box(-2 + s * 2.2, 22, -33.35, 1.4, .4, .3, '#2a2230'); a.box(-2 + s * 2.3, 24, -33.3, 2.4, .5, .4, '#3a3444', 'metal', 0, 0, s * -.24); a.box(-2 + s * 3.6, 20.4, -33.4, 1.3, .9, .2, '#d89090'); }
    a.box(-2, 19, -33.3, 3.6, .6, .4, '#1a1420'); for (const s of [-1, 1]) a.box(-2 + s * 2, 18.4, -33.3, .7, .9, .4, '#1a1420', 'plain', 0, 0, s * .5);
    a.box(6.6, 28, -39, 1.3, 14, 1.3, '#a8743c', 'wood', 0, 0, -.5); blob(a, 10.4, 34.6, -39, 2.1, '#c08a4c', 'wood');
    a.box(-12.6, 22, -42, 2.6, 30, 2.6, '#3c3c4a', 'metal'); for (const y of [20, 27, 34]) a.box(-12.6, y, -42, 3.2, .6, 3.2, '#585868', 'metal');
    const snore = a.group(2.6, 28, -33, (b, l) => { for (let k = 0; k < 3; k++) l.box(k * 1.2, k * 1.6, 0, .9 + k * .4, .9 + k * .4, .3, '#c8d8e8', 'plain', 0, 0, .785); });
    a.anim((dt, t) => { snore.position.y = 27 + (t * .5) % 2.5; snore.visible = (t * .5) % 2.5 < 2; });
    a.smoke(-2, 27, -38.6, ['#c8c8d8', '#a8a8c0'], 1.4);

    // cupboard doors and brass knobs all along the counter's front, round the two that stand open
    for (const [x, y, w, h] of [[-36, 4, 6, 6.6], [-29.5, 4, 6, 6.6], [-23, 4, 6, 6.6], [-16.5, 4, 6, 6.6], [9.2, 4, 4.4, 6.6], [-36, 11.8, 6, 6.6], [-29.5, 11.8, 6, 6.6], [-23, 11.8, 6, 6.6], [-16.5, 11.8, 6, 6.6], [-8.4, 11.8, 6.6, 6.6], [6.4, 11.8, 8, 6.6]]) {
      a.box(x, y, -12.94, w - .5, h, .1, '#9a6440', 'wood'); a.box(x, y, -12.86, w - 2, h - 1.6, .08, '#8a5636', 'wood'); a.box(x + w / 2 - .9, y, -12.76, .5, .5, .3, GOLD, 'metal');
    }
    // the two open doors, swung wide
    for (const [x, s] of [[-9.6, -1], [6.6, 1]]) { a.box(x + s * .9, 2.7, -11.2, .24, 5.4, 3, '#9a6440', 'wood', 0, s * .5, 0); a.box(x + s * .7, 2.8, -10.4, .3, .5, .3, GOLD, 'metal'); }
    // inside the cupboard: a candle, jars, a sleeping mouse on its cheese
    for (let k = 0; k < 4; k++) { const x = -8 + k * 4.4, c = ['#e85a5a', '#e8b82a', '#6ab85a', '#8a6ac8'][k]; drum(a, x, 0, 2, -23.2, .75, c); a.box(x, 2.15, -23.2, 1, .3, 1, '#c8ccd8', 'metal', 0, .6, 0); }
    a.box(2, .4, -20.6, 1.7, .8, 1.2, '#ffd23d', 'sand', 0, .5, 0); a.box(2.1, 1.05, -20.5, .9, .5, .55, '#b8a8a8', 'fur', 0, .4, 0); for (const s of [-.25, .25]) a.box(2.5, 1.4, -20.6 + s, .3, .3, .12, '#e8a8a8', 'fur');
    a.box(-9.2, .7, -17, .3, 1.4, .3, '#f4ecd8'); a.fire(-9.2, 1.7, -17, ['#ffb347', '#ff7a2a'], .45);
    // on the counter: flour, the chopping board, peas, the coffee ring, the way the cook left
    for (let i = 0; i < 44; i++) paint(a, 3 + a.rr(-3, 3) * a.R(), 16, -18 + a.rr(-3, 3) * a.R(), a.rr(.2, .9), a.rr(.2, .7), '#fffaf0', a.R() * 3);
    paint(a, -5.4, 16.002, -20, 5.4, 7, '#c89058', .2); for (let k = 0; k < 5; k++) paint(a, -5.4, 16.006, -22.4 + k * 1.3, 3.6, .07, '#8a5a30', .2 + k * .05);
    for (let i = 0; i < 18; i++) paint(a, -5.4 + a.rr(-1.8, 1.8), 16.012, -19.6 + a.rr(-2.6, 2.6), .28, .28, a.pick(['#6ab04a', '#6ab04a', '#e8802a']), a.R());
    for (let k = 0; k < 20; k++) { const q = k / 20 * TAU; paint(a, 6 + Math.sin(q) * 1.7, 16.004, -24 + Math.cos(q) * 1.7, .56, .16, '#8a5a40', q); }
    for (const [x, w] of [[-8.5, 7], [5, 8]]) { a.box(x, 17.2, -27.94, w, 2.2, .1, '#c8603a', 'stone'); a.box(x, 18.62, -28.5, w + .2, .24, 1.1, '#e8dcc8', 'stone'); for (const k of [-1.6, 1.6]) { a.box(x + k, 16.55, -27.86, 1, 1.05, .08, '#140c10'); a.box(x + k, 17.1, -27.86, .7, .3, .08, '#140c10'); } }
    // things at the counter's edge, out of the way: a blue jug, a crock of spoons
    drum(a, -14.6, 16, 19.6, -28.4, 1.5, '#4a8ac8'); drum(a, -14.6, 19.4, 19.8, -28.4, 1.15, '#5a3a28'); a.box(-16.6, 18, -28.4, .8, 2.4, .8, '#4a8ac8');
    drum(a, 10.4, 16, 18.6, -27.6, 1.1, '#d8c0a0', 'stone'); for (let k = 0; k < 3; k++) { a.box(10 + k * .4, 20.4, -27.6, .3, 4, .3, '#a8743c', 'wood', 0, 0, (k - 1) * .18); blob(a, 10.4 + (k - 1) * 1, 22.6, -27.6, .45, k % 2 ? '#c8ccd8' : '#c08a4c'); }

    // THE TABLE: turned legs, a red checked cloth with a fringe, a place laid for someone very large
    for (const [x, z] of [[19, -7], [33, -7], [19, 11], [33, 11]]) for (const [y, w] of [[.4, 2.6], [1.4, 2.3], [3.4, 2.5], [6.4, 2.4]]) a.box(x, y, z, w, .7, w, '#a8703c', 'wood', 0, .785, 0);
    checks(a, 26, 8, 2, 15, 19, 2.4, '#d8584a', .08);
    for (let i = 0; i < 16; i++) { const z = -7.4 + i * 1.25; if (z < 2 || z > 8) a.box(17.93, 7.2 - (i % 2) * .25, z, .12, 1.2 + (i % 2) * .5, 1.05, i % 2 ? '#d8584a' : '#f4e4d0', 'cloth'); a.box(34.07, 7.2 - (i % 2) * .25, z, .12, 1.2 + (i % 2) * .5, 1.05, i % 2 ? '#d8584a' : '#f4e4d0', 'cloth'); }
    for (const [r, c] of [[4.4, '#f4f4fa'], [3.2, '#c8d8f0'], [2.8, '#f4f4fa']]) for (let k = 0; k < 4; k++) paint(a, 26, 8 + (6 - r) * .006 + k * .0005, 2, r * 2 * .414, r * 2, c, k * PI / 4);
    for (let k = 0; k < 6; k++) drum(a, 33, 8 + k * .4, 8.3 + k * .4, 9.6, 1.3 - (k % 2) * .08, k % 2 ? '#e8ecf4' : '#c8d8f0', 'plain', k * .2);
    for (const [y0, y1, r] of [[8, 8.5, .9], [8.5, 9.3, 1.3], [9.3, 10.6, 1.45], [10.6, 11.3, 1.2], [11.3, 11.7, .75]]) drum(a, 32.6, y0, y1, -5.6, r, y0 === 9.3 ? '#5a8ad0' : '#e8ecf4', 'plain', y0);
    a.box(32.6, 11.95, -5.6, .5, .5, .5, GOLD, 'metal', 0, .785, 0); beam(a, [32.6, 9.4, -4.4], [32.6, 11.6, -3.2], .55, '#e8ecf4'); a.smoke(32.6, 12, -3, ['#ffffff', '#d8d8e8'], 1);
    a.box(21.2, 8.06, 2, .7, .1, 9, '#c8ccd8', 'metal'); for (let k = -1; k < 2; k++) a.box(31.2 + k * .5, 8.06, 3.6, .24, .1, 3.4, '#c8ccd8', 'metal'); a.box(31.2, 8.06, -.4, 1.5, .1, 4, '#c8ccd8', 'metal');
    // his chair, tucked against the far wall, and his slipper on the floor
    a.box(40.6, 4.4, 24, 5.4, .9, 12, WOOD, 'wood'); for (const z of [19, 29]) { a.box(38.6, 2.2, z, 1, 4.4, 1, DARK, 'wood'); a.box(42.4, 9, z, .9, 18, .9, WOOD, 'wood'); } a.box(42.4, 16.6, 24, 1, 1.8, 11.4, '#a8703c', 'wood');

    // the tall cupboard: doors, and the dumbwaiter's ropes and wheel over its hatch
    for (const x of [23.5, 30.5]) { a.box(x, 4, -10.94, 6.4, 6.8, .1, '#9a6440', 'wood'); a.box(x, 11.8, -10.94, 6.4, 6.8, .1, '#9a6440', 'wood'); for (const y of [4, 11.8]) a.box(x + (x < 27 ? 2.4 : -2.4), y, -10.8, .5, .5, .3, GOLD, 'metal'); }
    for (const x of [26.6, 31.4]) { a.box(x, 21, -10.8, .5, 10, .5, '#6a3e24', 'wood'); a.box(x, 17, -10.2, .12, 9, .12, '#d8c0a0', 'cloth'); }
    a.box(29, 26.2, -11.4, 6, .7, 1, '#6a3e24', 'wood'); a.box(29, 26.2, -10.7, 1.8, 1.8, .4, '#c89a4a', 'metal', 0, 0, .785);
    for (let i = 0; i < 14; i++) a.box(12 + a.R() * 8, .15, -19.4 + a.rr(-1.6, 1.6), .4, .3, .4, '#d8a860', 'sand', 0, a.R(), 0);        // crumbs off the breadstick

    // the larder: jars on the high shelf, a card with the recipe, brackets
    for (const [x, c] of [[-37.6, '#e85a5a'], [-34.6, '#e8b82a'], [-31.6, '#6ab85a'], [-25.4, '#8a6ac8']]) { drum(a, x, 24, 26.6, -29.4, 1.05, c); drum(a, x, 26.6, 27.1, -29.4, .75, '#c8ccd8', 'metal'); }
    paint(a, -33, 24, -21, 3.4, 2.4, '#f4ecd0', .3); paint(a, -33, 24.01, -21.4, 2.4, .2, '#8a6a4a', .3); paint(a, -33, 24.01, -20.7, 2.2, .2, '#8a6a4a', .3);
    for (const z of [-24.7, -20.3]) a.box(-21.9, 21.6, z, .12, 4.2, .12, '#f4e4c8', 'cloth');   // the strings of the slot

    // the pan rack: hooks and hanging pans above the far side of the shelf
    for (const z of [-6.6, 7.6]) a.box(-39.4, 8, z, .5, 17, .5, '#4a4658', 'metal');
    a.box(-39.4, 16.4, .5, .4, .4, 14.6, '#8a88a0', 'metal');
    for (let i = 0; i < 4; i++) { const z = -4.6 + i * 3.5, r = 1.1 + (i % 2) * .4; a.box(-39.4, 15, z, .16, 2.6, .16, '#8a88a0', 'metal'); a.box(-39.4, 13.6 - r, z, .5, r * 2, r * 2, i % 2 ? '#d8844a' : '#6a6a78', 'metal', .785, 0, 0); a.box(-39.1, 13.6 - r, z, .2, r * 1.3, r * 1.3, '#3a3444', 'metal', .785, 0, 0); }
    drum(a, -36, 8, 10.6, 6.6, .65, '#d8844a', 'metal');
    // the toaster round the catapult
    for (const s of [-1, 1]) { a.box(-24 + s * 1.9, 8.8, -4.6, .5, 1.6, 3.2, '#c8ccd8', 'metal'); a.box(-24 + s * 2.2, 9.2, -3.6, .3, .7, .5, '#2a2a34', 'metal'); }
    // kettles steaming beside their vents
    for (const [x, y, z, phase] of [[36.5, 0, 9, 0], [20.5, 8, -5.6, 2]]) {
      for (let k = 0; k < 10; k++) { const q = k / 10 * TAU; paint(a, x + Math.sin(q) * 1.6, y + .002, z + Math.cos(q) * 1.6, .6, .26, '#c86a38', q); }
      const steam = a.group(x, y, z, (b, l) => { for (let k = 0; k < 7; k++) l.box(Math.sin(k * 2.4) * .9, .6 + k * .55, Math.cos(k * 2.4) * .9, .3, .3, .3, k % 2 ? '#ffffff' : '#d8f0ff', 'plain', k, k, 0); });
      a.anim((dt, t) => { const q = (((t + phase) % 4) + 4) % 4, u = q < .5 ? 1 : q > 2.9 ? (q - 2.9) / 1.1 * .55 : 0; steam.visible = u > 0; steam.scale.set(1, q < .5 ? 1.2 + q * 2.4 : u, 1); });
    }

    // the giant's mug, half full of cold cocoa, and his loaf with its crust scored
    for (const z of [27, 29, 31]) { drum(a, -8, 0, 4.2, z, 1.5, '#e8ecf4'); drum(a, -8, 4, 4.3 + (z - 27) * .002, z, 1.25, '#6a4028'); drum(a, -8, .9, 2.2, z, 1.55, '#4a8ac8'); } for (const y of [1.2, 3.2]) a.box(-6.2, y, 30, .9, .5, .7, '#e8ecf4'); a.box(-5.9, 2.2, 30, .5, 2.4, .7, '#e8ecf4'); a.smoke(-8, 4.6, 30, ['#ffffff', '#e8d8c8'], .7);
    for (let k = 0; k < 4; k++) a.box(-15, 19.55, -25 + k * 2.1, 3.2, .12, .5, '#f4d8a0', 'sand', 0, .5, 0);
    a.box(8, 18.9, -16.5, 2.2, .6, 4.4, '#c8d8f0', 'metal'); a.box(8, 19.5, -16.5, 1.2, .5, 1.2, '#e8ecf4', 'metal', 0, .785, 0);
    // the stove corner: doormat, spills, the giant's bootprint, salt and pepper, the rolling pin, the flour sack
    for (let i = 0; i < 11; i++) paint(a, -36 + i, 0, 25, .34, 1.4, '#8a6a3a');
    for (const [dx, dz, w, d] of [[-5.4, 0, .4, 11], [5.4, 0, .4, 11], [0, -5.4, 11, .4], [0, 5.4, 11, .4]]) paint(a, -31 + dx, .004, 30.5 + dz, w, d, '#e8c868');
    for (let i = 0; i < 24; i++) paint(a, 2 + a.rr(-3, 3) * a.R(), .004, 37 + a.rr(-2.6, 2.6) * a.R(), a.rr(.4, 1.3), a.rr(.4, 1), a.pick(['#e8a030', '#d88a20', '#f0b840']), a.R() * 3);
    for (const [dz, w, d] of [[0, 2.4, 2.6], [-2.2, 2, 1.2]]) paint(a, 6.4, .008, 27.4 + dz, w, d, '#7a4a34', -.3);
    for (const [x, z, c, s] of [[-19, 30, '#f4f4fa', -1], [-19, 32.5, '#4a3a34', 1]]) { drum(a, x, 0, 2.9, z, .85, c); drum(a, x, 2.9, 3.6, z, .7, '#c8ccd8', 'metal'); a.box(x, 3.75, z, .6, .3, .6, '#c8ccd8', 'metal', 0, .785, 0); a.box(x, 1.5, z + s * .9, .7, .9, .1, c === '#f4f4fa' ? '#4a8ac8' : '#f4e4c8'); }
    a.box(-24, .85, 40.4, 5.4, 1.5, 1.5, '#d8a868', 'wood'); a.box(-24, .85, 40.4, 5.4, 1.5, 1.5, '#c89858', 'wood', .785, 0, 0);
    for (const s of [-1, 1]) { a.box(-24 + s * 3.2, .85, 40.4, 1, .7, .7, WOOD, 'wood'); a.box(-24 + s * 2.6, .85, 40.4, .3, 1.7, 1.7, WOOD, 'wood'); }
    blob(a, -41, 4.6, 40.4, 1.7, '#e8dcc0', 'cloth', .4); a.box(-40.6, 7, 40.4, 1.6, .9, 1.6, '#d8c8a8', 'cloth', .3, .2, .3);
    for (let k = 0; k < 9; k++) paint(a, -32 + k * 1.1 + (k % 2) * .5, 0, 34.6 - k * .35, .34, .46, '#fff6e8', 1.2);
    drum(a, -16.9, 0, .8, 17.6, .55, '#c85a5a', 'metal'); a.box(-16.9, .92, 17.6, .9, .2, .9, GOLD, 'metal', 0, .4, 0);
    // a fork and a teacup far too big to use
    a.box(-22, .12, 24, .9, .24, 9, '#c8ccd8', 'metal', 0, .5, 0); for (const k of [-1, 0, 1]) a.box(-19.2 + k * 1.1, .12, 28.8 - k * .6, .45, .2, 3.4, '#c8ccd8', 'metal', 0, .5, 0);
    drum(a, 9, 0, 3.6, 41, 2, '#e8ecf4'); drum(a, 9, 3.5, 3.8, 41, 1.6, '#6a4028'); a.box(11.6, 1.8, 41, .7, 2, 1, '#e8ecf4');
    // the jam jar: lid band and label, and the jam shelf over the jelly
    for (let k = 0; k < 8; k++) a.box(-13.4 + k * .7, 4.2, 25.15, .5, .5, .1, k % 2 ? '#e8e0d0' : '#c83a4a', 'cloth');
    for (const [x, z] of [[-12.6, 20.4], [-9.6, 21], [-10.8, 19.8]]) blob(a, x, .35, z, .35, '#c82a4a');
    a.box(-14.7, 3.2, 22, .3, 1.6, 4, '#f4e4c8', 'cloth');
    for (const [x, z, c] of [[-41.6, 24.4, '#c82a4a'], [-41.6, 26.6, '#e8a030'], [-41, 28, '#8a5ac8']]) { drum(a, x, 5, 6.3, z, .5, c); a.box(x, 6.45, z, .7, .3, .7, '#f4ecd8', 'cloth', 0, .4, 0); }
    a.box(-42.6, 2.4, 26, .5, 5, .5, DARK, 'wood');
    // the mouse cellar: candle stub, cheese; its mouth framed like a mouse hole
    a.box(33.6, -5.45, 37.2, 1.6, 1.1, 1.3, '#ffd23d', 'sand', 0, .5, 0); a.box(27.2, -5.5, 37.6, .4, 1, .4, '#f4ecd8'); a.fire(27.2, -4.8, 37.6, ['#ffb347', '#ff7a2a'], .5);
    for (let i = 0; i < 9; i++) paint(a, 17 + i * 1.1, 0, 25.6 + Math.sin(i) * .5, .3, .2, '#5a4a4a', .4);
    // a pea and a sugar cube or two that rolled off
    for (const [x, z] of [[20, -5], [-2, 4], [6, -8], [39, 30], [24, -9]]) blob(a, x, .5, z, .5, '#7ab84a');
    for (const [x, z, r] of [[22, 20, .3], [8, 8, .8], [-6, -9, .2]]) a.box(x, .5, z, 1, 1, 1, '#fffaf0', 'snow', 0, r, 0);
    // nothing in this kitchen behaves: toast pops on the toaster's beat, the salt hops, a whisk whirls itself
    // over the soup, and three sugar lumps play follow-my-leader round the butter
    for (const s of [-1, 1]) { const toast = a.group(-24 + s * .9, 10, -3, b => { b.box(0, 0, 0, .3, 1.5, 1.6, '#e8b45a', 'sand'); b.box(0, 0, 0, .34, 1.1, 1.2, '#f8e0a8', 'sand'); }); a.anim((dt, t) => { const q = ((t + 1 + s * .08) % 3) / 3, u = q < .4 ? Math.sin(q / .4 * PI) : 0; toast.position.y = 9.4 + u * 4; toast.rotation.x = u * s * 1.4; }); }
    const whisk = a.group(2, 1.8, 37, b => { for (let k = 0; k < 6; k++) { const q = k / 6 * TAU; for (let j = 0; j < 5; j++) { const r = Math.sin((j + .5) / 5 * PI) * .9; b.box(Math.sin(q) * r, j * .46 - .9, Math.cos(q) * r, .12, .5, .12, '#c8ccd8', 'metal'); } } b.box(0, 2.2, 0, .36, 1.8, .36, '#c83a4a', 'wood'); });
    a.anim((dt, t) => { whisk.rotation.y = t * 5; whisk.rotation.z = Math.sin(t * 1.7) * .2; whisk.position.y = 1.9 + Math.sin(t * 3.4) * .3; });
    for (let k = 0; k < 3; k++) { const lump = a.group(8, 20, -16.5, b => { b.box(0, 0, 0, .8, .8, .8, '#fffaf0', 'snow'); b.box(.15, .12, .42, .12, .12, .04, '#2a1a20'); b.box(-.15, .12, .42, .12, .12, .04, '#2a1a20'); }); a.anim((dt, t) => { const q = t * 1.1 + k * .9; lump.position.set(8 + Math.sin(q) * 3.1, 19.6 + Math.abs(Math.sin(t * 4 + k)) * .8, -16.5 + Math.cos(q) * 4.4); lump.rotation.y = q + PI / 2; }); }
    const salt = a.group(-4, 16, -29, b => { b.box(0, .8, 0, 1, 1.6, 1, '#f4f4fa'); b.box(0, 1.8, 0, .8, .4, .8, '#c8ccd8', 'metal'); b.box(.2, 1.1, .52, .16, .2, .06, '#2a1a20'); b.box(-.2, 1.1, .52, .16, .2, .06, '#2a1a20'); });
    a.anim((dt, t) => { const q = (t * .7) % 6; salt.position.set(-4 + Math.abs(q - 3) * 1.6, 16 + Math.abs(Math.sin(t * 5)) * .5, -29.4); });
    // soap bubbles drifting up past the windows
    for (let k = 0; k < 9; k++) { const bub = a.group(0, 0, 0, (b, l) => { l.box(0, 0, 0, .5, .34, .34, '#bfe8ff'); l.box(0, 0, 0, .34, .5, .34, '#bfe8ff'); l.box(0, 0, 0, .34, .34, .5, '#e8f8ff'); }); a.anim((dt, t) => { const u = ((t * .05 + k / 9) % 1); bub.position.set(-34 + k * 8.4 + Math.sin(t * .8 + k) * 1.4, 2 + u * 30, -36 + (k % 3) * 2); bub.scale.setScalar(.6 + (k % 4) * .3); }); }
    // the tablecloth's long drop either side of the place you climb, and glow worms down in the mouse's cellar
    for (let i = 0; i < 9; i++) { const z = -7.2 + i * .82; if (z < -.2) for (let j = 0; j < 4; j++) a.box(17.9, 6.6 - j * 1.1, z, .1, 1.05, .8, (i + j) % 2 ? '#d8584a' : '#f4e4d0', 'cloth'); }
    for (let i = 0; i < 24; i++) { const x = 26 + a.R() * 9, z = 30.4 + (i % 3 ? 8.3 : 0) + a.R() * .2; a.glow(i % 3 ? x : 35.7, -5 + a.R() * 2.6, i % 3 ? z : 31 + a.R() * 8, .16, .16, .16, a.pick(['#bfff7a', '#7affc8', '#ffe87a'])); }
    for (const [x, z, c] of [[25.8, 31, '#ff8a5a'], [35, 38.2, '#7ad8ff'], [20, 31.4, '#c890ff']]) { a.box(x, -5.6, z, .25, .8, .25, '#f4ecd8'); a.glow(x, -5.1, z, .9, .34, .9, c, 0, .6, 0); a.sparkle(x, -4.6, z, .8, [c, '#ffffff'], .6, .2); }
    a.box(31.8, -5.65, 33, 2.6, .7, 2, '#ffd23d', 'sand', 0, -.4, 0); for (const [dx, dz] of [[-.6, .3], [.5, -.4], [.2, .5]]) a.box(31.8 + dx, -5.28, 33 + dz, .4, .06, .4, '#c8901a');
    // soft light on the storeys
    for (const [x, y, z] of [[-41, 0, 26], [-41, 0, 34], [10.6, 0, 18], [15.4, 0, 30], [-11.4, 16, -13.6], [8, 16, -13.6], [-35.6, 8, 7.4], [-21, 16, -14]]) lamp(a, x, y, z);
    for (let i = 0; i < 6; i++) a.sparkle(-30 + i * 12, 12 + (i % 3) * 5, -10 + (i % 2) * 16, 6, ['#ffe8b0', '#fff6d8'], .7, .1);
  }

  return finish({
    id: 'kitchen', name: 'The Giant’s Kitchen', line: 'You are not on the menu. Yet.', cast: 'kitchen', feel: 'wacky',
    theme: { sky: ['#3a2418', '#f0c890'], fog: [56, 160], sun: '#ffd9a0', light: [.95, .84, .72], air: ['#fff0d0', '#ffd8a0'], abyss: { type: 'dark', colors: ['#24140e', '#3a2216', '#a86a30'] } },
    floorY: -12,
    palette: { top: '#c89460', side: '#8a5a3a', under: '#4a2e22', trim: '#f4e4c8', pattern: 'wood' },
    skins: {
      lino: { top: '#e8d4b0', side: '#a85a42', under: '#5a3428', trim: '#f8f0dc', pattern: 'stone' },
      cupboard: { top: '#a8704a', side: '#a06a44', under: '#5a3624', trim: '#f4d8a0', pattern: 'wood' },
      flour: { top: '#f6efe0', side: '#c8b8a0', under: '#8a7a68', trim: '#ffffff', pattern: 'snow' },
      soup: { top: '#e8a030', side: '#a86a20', under: '#6a400e', trim: '#ffd080', pattern: 'stone' },
      jelly: { top: '#ff5a7a', side: '#d83a6a', under: '#8a2040', trim: '#ffc0d0', pattern: 'plain' },
      mat: { top: '#b8904a', side: '#6a4a26', under: '#3a2a18', trim: '#e8c868', pattern: 'sand' },
      table: { top: '#f4e4d0', side: '#c8483c', under: '#5a3620', trim: '#d8584a', pattern: 'cloth' },
      marble: { top: '#e4e0e8', side: '#a8a0b4', under: '#5a5468', trim: '#fff8f0', pattern: 'stone' },
      shelf: { top: '#b87c48', side: '#7a4a2a', under: '#4a2c1a', trim: '#f0c878', pattern: 'wood' },
      iron: { top: '#72727e', side: '#44444f', under: '#2a2a34', trim: '#c8a860', pattern: 'metal' },
      drawer: { top: '#c88c54', side: '#8a5430', under: '#4a2a18', trim: '#ffd27a', pattern: 'wood' },
      butter: { top: '#ffe070', side: '#e8b830', under: '#a87c10', trim: '#fff6b0', pattern: 'plain' },
      bread: { top: '#e8b864', side: '#a86a28', under: '#6a4016', trim: '#ffe0a0', pattern: 'sand' },
      glass: { top: '#d86a7a', side: '#8ab8c8', under: '#4a6a78', trim: '#e8f8ff', wall: '#9accd8', pattern: 'stone' },
      cellar: { top: '#8a6a52', side: '#5a4034', under: '#33221c', trim: '#c89a70', wall: '#76553f', pattern: 'brick' }
    },
    land,
    pieces: docked(pieces),
    flags: ['pantry'],
    switches: [sw('pantry', 'plate', -23.4, 8, -.4, 'hold', { need: 1 })],
    volumes: [],
    lights: [{ at: [-2, 3, -19], r: 7 }, { at: [31, -3, 35], r: 9 }, { at: [20, -1, 31], r: 6 }],
    start: [-31, 0, 31.8], exit: [27, 16, -17],
    portals: { in: { x: -31, y: 0, z: 35, yaw: PI }, out: { x: 27, y: 16, z: -19.6, yaw: 0 } },
    sites: {
      a: site(0, 0, 26, 18, 14), b: site(26, 8, 2, 16, 20), c: site(-2, 16, -20, 20, 14), top: site(-32, 24, -22, 10, 10),
      lm: site(-2, 16, -25.4, 6, 2), hide: site(30, -6, 34, 8, 8), npc: site(-27.4, 0, 28.6), s0: site(8.6, 0, 24), s1: site(24, 8, 11)
    },
    graph: 'a > b|c > top',
    gates: [gate('g1', 13, 0, 23.5, PI / 2, ['a'], { w: 7 }), gate('g1b', -29.5, 0, 14, 0, ['a'], { w: 7 }), gate('g2', -22.6, 16, -22.5, PI / 2, ['b', 'c'], { any: true, w: 5 })],
    zones: [{ x: -2, y: 16, z: -24.5, r: 4.5, pitch: .34, dist: 8.5 }],          // look up at the pot's face
    checkpoints: [[-31, 0, 31], [0, 0, 26], [18, 0, 21], [26, 8, 2], [-2, 16, -18], [-26, 8, 4], [27, 16, -16], [30, -6, 34], [-32, 24, -20]],
    secrets: [[-2, 16, -30.2], [-33.4, 8, 1.4], [-35, 8, 9.8]],
    chests: [[-11, 0, 20.6], [31.5, -6, 36.4], [-7.6, 0, -21], [-27.4, 8, -1.6]],
    nooks: [[-2, 16, -30.2], [-7.6, 0, -21], [31.5, -6, 36.4], [-40, 5, 26], [-35, 8, 9.8], [-33.4, 8, 1.4], [-11, 0, 20.6]],
    find: { id: 'flour_tin', name: 'The Flour Tin', at: [-17.6, 0, 17.4], r: 2, v: 'POSE', p: { at: { x: -17.6, y: 0, z: 17.4 }, seq: [2, 1], label: 'Match the painted faces' } },
    props: ['stacked plates', 'rolling pin log', 'salt and pepper towers', 'hanging ladle pans', 'walk-in jam jar'],
    mechanic: { id: 'kettle_vents', family: 'timed launch' },
    art
  });
})();

/* ================================================================================================
   12. THE CLOUD PASTURES: an island of cloud meadows round one enormous sleeping sky-cow
   ================================================================================================ */
const sky_pastures = (() => {
  const rect = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
  const raise = (x0, z0, x1, z1, y) => ({ op: 'raise', shape: rect(x0, z0, x1, z1), y });
  const paintOp = (x0, z0, x1, z1, o) => ({ op: 'paint', shape: rect(x0, z0, x1, z1), ...o });
  const spot = (x, z, r, skin, y) => ({ op: 'paint', shape: { at: [x, z], r, rough: .7 }, skin, y });
  const puffy = (x, y, z, r = 1.35) => disc(x, y, z, r, { id: `puff${x}_${z}`, skin: 'puff', look: 'cloud', open: true, sink: { rate: .7, max: 1.6, back: 1.1 } });
  // the corners of sky that are not island
  // open sky round a ragged island: the box, keyholed round the island's shore
  const SHORE = [[-33, -40], [-27, -44], [-18, -44], [-12, -39], [-4, -37], [3, -40], [12, -38], [20, -36], [24, -44], [31, -44], [37, -38], [39, -34], [41, -24], [40, -16], [44, -12], [44, 4], [40, 8], [39, 16], [42, 22], [40, 30], [34, 38], [24, 41], [20, 44], [10, 44], [6, 40], [-2, 38], [-10, 41], [-16, 40], [-22, 44], [-33, 44], [-36, 41], [-42, 40], [-44, 34], [-44, 24], [-42, 20], [-42, 14], [-44, 10], [-44, -10], [-42.6, -15], [-44, -16], [-44, -28], [-37, -37], [-33, -40]];
  const SKY = [{ poly: [[-45, -45], [45, -45], [45, 45], [-45, 45], [-45, -45], ...SHORE] }];

  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 41, skin: 'meadow', rock: 'cloudcliff',
    ops: [
      // the cloud banks that keep the parched meadow to itself: west of her head, and down her flank
      raise(-44, -10, -29, -8, 8), raise(-23, -10, -13, -8, 8),
      raise(-9, -8, -7, 13, 8),
      paintOp(-44, -10, -29, -8, { walk: false }), paintOp(-23, -10, -13, -8, { walk: false }), paintOp(-9, -8, -7, 13, { walk: false }),
      // her head, resting on the meadow's edge
      { op: 'raise', shape: { at: [-11.5, -12], r: 4.6 }, y: 7.5 }, { op: 'paint', shape: { at: [-11.5, -12], r: 4.6 }, walk: false },
      // THE COW: rump, shoulders and the long walk up her back
      raise(-2, 10, 16, 27, 8), raise(-2, -23, 16, -7, 16),
      { op: 'trail', pts: [[7, 8, 11], [7, 16, -7]], w: 18 },
      // between her legs: two ways crossing under her belly
      { op: 'cave', pts: [[-5, 0, 4], [19, 0, 4]], w: 6, h: 5.6, rough: .25, skin: 'under' },
      { op: 'cave', pts: [[7, 0, -15], [7, 0, 30]], w: 6, h: 5.4, rough: .25, skin: 'under' },
      // the flank trail up to her rump
      { op: 'trail', pts: [[24, 0, 36], [21, 4, 25], [18, 8, 15], [14, 8, 15]], w: 4.6, skin: 'path' },
      // the weathervane stack beside her, where the way home is
      raise(20, 3, 27, 13, 16),
      // the rainbow's head: a tall stack, and the one bright trail up to it from her shoulders
      raise(25, -34, 37, -22, 24),
      { op: 'trail', pts: [[14, 16, -17], [23, 20, -11], [31, 24, -19], [31, 24, -24]], w: 4.4, skin: 'gold' },
      // the lamb ledge and the sheep track up to it
      raise(-31, -32, -17, -20, 10),
      { op: 'trail', pts: [[-35, 0, -12], [-40.5, 4.5, -22], [-37, 9, -31.5], [-30.5, 10, -23]], w: 4.4, skin: 'straw' },
      // the gully her tail has worn, and the rain pocket with its sulking roof
      { op: 'gorge', pts: [[18, -3], [23, -6.4], [30, -5.6]], w: 6, y: -6, rough: .35 },
      { op: 'trail', pts: [[28, -6, -6], [40, 0, -5.4]], w: 4, skin: 'path' },
      { op: 'dig', shape: rect(23, 10, 35, 23), y: -4 },
      { op: 'trail', pts: [[36, 0, 34], [33, -4, 24], [31, -4, 20]], w: 4.4, skin: 'path' },
      { op: 'roof', shape: { at: [29, 19], r: 5.4, rough: .4 }, y: 2.2, thick: 2, skin: 'storm' },
      { op: 'paint', shape: { at: [29, 19], r: 5.4, rough: .4 }, walk: false, y: 4.2 },
      // the start's grassy knoll
      raise(-41, 25, -29, 38, 6), { op: 'trail', pts: [[-30, 6, 29], [-16, 0, 30]], w: 5, skin: 'path' },
      // a hollow cloud on the meadow, with a lost ewe in it
      raise(-44, -6, -33, 9, 7), { op: 'cave', shape: rect(-41, -2, -33, 5), y: 0, h: 5, dome: .6, skin: 'under' },
      paintOp(-44, -6, -33, 9, { walk: false, y: 7 }),
      // grass, drought and straw
      paintOp(-28, -1, -9, 14, { skin: 'parched', y: 0 }), paintOp(-41, 25, -29, 38, { skin: 'grass', y: 6 }),
      paintOp(-31, -32, -17, -20, { skin: 'grass', y: 10 }), paintOp(25, -34, 37, -22, { skin: 'sunny', y: 24 }), paintOp(20, 3, 27, 13, { skin: 'sunny', y: 16 }),
      paintOp(-2, -23, 16, 27, { skin: 'hide' }),
      // the meadows roll
      ...[[-22, -37, 4.5, 2], [-20, 37, 5.5, 2.4], [-37, -36, 5, 2.4], [34, -16, 6, 2.6], [-27, -36, 6.5, 2.6], [8, -31, 7, 3]].map(([x, z, r, y]) => ({ op: 'hill', at: [x, z], r, y, r1: .5 })),
      spot(2, -18, 3.6, 'patch', 16), spot(13, -10, 3, 'patch', 16), spot(12, 22, 3.8, 'patch', 8),
      { op: 'void', shape: SKY[0] },
      // the flank bank south of the gate, laid after the void so it runs out past the shore and nobody strolls round its end
      { op: 'raise', shape: { poly: [[-9, 19], [-7, 19], [-7, 44], [-10, 44], [-10, 37], [-9, 37]] }, y: 8 },
      { op: 'paint', shape: { poly: [[-9, 19], [-7, 19], [-7, 44], [-10, 44], [-10, 37], [-9, 37]] }, walk: false }
    ]
  };
  // the height of her back, for the black patches on her flanks
  const back = z => z < -7 ? 16 : z > 11 ? 8 : 16 - 8 * (z + 7) / 18;

  const pieces = [
    // the sheep that throws you up onto her rump, and the rain cloud that lifts you to her shoulders
    deck(-4.6, .3, 21, 3.2, 3.2, { skin: 'puff', look: 'cloud', hold: 'none', thick: .6, bounce: { vy: 18 } }),
    // the rainbow from the lamb ledge: the one narrow way
    bridge([-17.4, 10, -24], [-1.6, 16, -19], { sag: .2, skin: 'rainbow', w: 3 }),
    bridge([22, 16, 4], [15.2, 16, -11], { sag: 0, skin: 'wool', dock: false }),                              // her back to the weathervane
    lift(29, -4, 12.2, 4, 4, undefined, { pts: [[29, 16.4, 12.2], [28.4, 16, 9]], skin: 'puff', mode: 'call' }),   // rain pocket up to the weathervane
    lift(25, 0, .6, 4, 4, [0, 16, 2], { skin: 'gold', look: 'cloud', when: 'sun' }),                  // a sunbeam, while the sun rings
    zip([26, 24, -23], [23, 16, 4], { shortcut: true }),                                          // rainbow head down to the vane
    zip([25.4, 24, -28], [-30.5, 6, 34], { shortcut: true, speed: 15 }),                        // and one great rainbow all the way home
    zip([-1.6, 16, -12], [-17, 0, 3], { shortcut: true }),                                        // shoulders down to the parched meadow
    zip([20.8, 16, 7.6], [-32, 6, 33], { shortcut: true }),                                          // and the long slide home
    // stepping clouds that sink: over the gully, and out to the haystack
    puffy(26.6, 0, -9, 1.8), puffy(26.2, 0, -5.9, 1.8), puffy(26.6, 0, -2.8, 1.8),
    puffy(5.4, 8, 28.2, 1.7), puffy(2.4, 8, 30.6, 1.7),
    deck(-1.8, 8, 32.2, 4.6, 4.6, { skin: 'straw', look: 'cloud', hold: 'none', open: true }),
    // the west cloud bank runs on out into the sky: the land stops at the box, and a roll swung round its end
    { k: 'wall', a: [-43.6, -6, -9], b: [-47.5, -6, -9], h: 14, t: 2, skin: 'cloudcliff' },
    // the lambs' den, held shut until someone stands on the bell
    { k: 'room', x: -28, y: 10, z: -28.5, w: 5.4, d: 5.4, h: 3.6, roof: 'dome', skin: 'rain', doors: [{ side: 's', w: 2.4, h: 2.8, when: { flag: 'baa' } }] },

    hid(7, 10, 1.5, 4.4, 4.4, 2.8),                                            // the old ewe asleep on her back
    hid(-3.2, 0, -18, 2.4, 8, 2.4), hid(-3.2, 0, 23, 2.4, 8, 2.4), hid(17.2, 0, -3, 2.4, 8, 2.4), { ...hid(3, 0, 28.2, 2.4, 7, 2.4), top: false }, { ...hid(11, 0, 28.2, 2.4, 7, 2.4), top: false },   // her legs
    hid(-38.4, 6, 26, 1.2, 1.4, 1.2), hid(-31, 0, -.2, 1.6, 2, 1.6), hid(-31, 0, 12.2, 1.6, 2, 1.6), hid(-29.8, 10, -21.4, 1.8, 2.2, 1.8), hid(34.6, 24, -31.6, 1.4, 3, 1.4), hid(-31.2, 0, 6, 1.2, 4, 1.2)
  ];

  function art(a) {
    const W = '#f8f4ee', K = '#443a54', P = '#f2a0b4', HORN = '#e8cc90';
    // black patches down both her flanks, as big as rooms
    const spots = [[-2, 12, -18, 5.4], [16, 9, -16, 5], [-2, 4, -3, 3.4], [-2, 5, 14, 4.2], [16, 4, 21, 3.6], [16, 8, -2, 4], [-2, 8, 26, 3], [16, 13, -22, 4]];
    const patch = (x, y, z) => spots.some(([px, py, pz, r]) => px === x && Math.hypot((y - py) * 1.15, z - pz) < r + Math.sin(z * 1.7 + y) * .7 + Math.sin(y * 2.1 - z * 1.3) * .5);
    for (const x of [-2, 16]) for (let z = -23; z < 27; z++) for (let y = 0; y < back(z + .5) - .6; y++) {
      if (y < 6 && z >= 1 && z < 7) continue;
      if (x === 16 && z >= 3 && z < 17) continue;
      if (patch(x, y + .5, z + .5)) a.box(x + (x < 0 ? -.05 : .05), y + .5, z + .5, .1, 1.02, 1.02, K, 'fur');
    }
    // the banks and stacks are cloud, not stone: soft heaps bulge from every face you walk beside
    const fluff = (x0, z0, x1, z1, nx, nz, y0, y1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(nx, nz), n = Math.max(1, Math.round(L / 2.1));
      for (let i = 0; i < n; i++) for (let y = y0 + .5; y < y1; y += 1.9) {
        const u = (i + .5 + (a.R() - .5) * .7) / n, yy = y + (a.R() - .5) * .9, w = a.rr(1.3, 2.3), h = a.rr(.8, 1.5);
        if (a.R() < .25) continue;
        const px = x0 + (x1 - x0) * u + nx * (i % 3) * .02, pz = z0 + (z1 - z0) * u + nz * (i % 3) * .02, py = Math.min(y1 - h * .7, yy), t = a.rr(.45, .8), lo = a.pick(['#c4aede', '#ccb4e2', '#d8b8e0']);
        a.glow(px, py - h * .2, pz, w, h * .6, t, lo, 0, ry, 0); a.glow(px + nx * .04, py + h * .2, pz + nz * .04, w * .78, h * .6, t, '#e6d6f4', 0, ry, 0); a.glow(px + nx * .08, py + h * .52, pz + nz * .08, w * .44, h * .42, t, '#f6ecfc', 0, ry, 0);
      }
    };
    fluff(-9, -8, -9, 13, -1, 0, 0, 8); fluff(-9, 19, -9, 44, -1, 0, 0, 8); fluff(-7, -7, -7, 13, 1, 0, 0, 8); fluff(-7, 19, -7, 44, 1, 0, 0, 8);
    fluff(-44, -8, -29, -8, 0, 1, 0, 8); fluff(-23, -8, -13, -8, 0, 1, 0, 8); fluff(-44, -10, -29, -10, 0, -1, 0, 8); fluff(-23, -10, -13, -10, 0, -1, 0, 8);
    fluff(-33, -6, -33, -3, 1, 0, 0, 7); fluff(-33, 7, -33, 9, 1, 0, 0, 7); fluff(-44, 9, -33, 9, 0, 1, 0, 7);
    fluff(-29, 25, -29, 26.5, 1, 0, 0, 5.4); fluff(-41, 25, -33, 25, 0, -1, 0, 5.4);
    fluff(-31, -20, -17, -20, 0, 1, 0, 9.4); fluff(-17, -32, -17, -20, 1, 0, 0, 9.4);
    fluff(25, -22, 37, -22, 0, 1, 0, 23.4); fluff(37, -34, 37, -22, 1, 0, 0, 23.4); fluff(25, -34, 25, -26, -1, 0, 0, 23.4);
    fluff(27, 3, 27, 13, 1, 0, 0, 15.4); fluff(20, 13, 27, 13, 0, 1, 0, 15.4);
    // under her: white walls with her patches, pink where the legs meet the belly
    const lining = (x0, z0, x1, z1, nx, nz) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L);
      for (let i = 0; i < n; i++) for (let y = 0; y < 5; y++) {
        const u = (i + .5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, dark = Math.sin(x * .9 + y * 1.3) + Math.sin(z * .7 - y * .9 + x * .4) > 1.05;
        a.box(x + nx * .05, y + .5, z + nz * .05, nx ? .1 : 1.02, 1.02, nz ? .1 : 1.02, dark ? K : y > 3 ? '#f4c8d4' : (i + y) % 2 ? W : '#ece4f0', dark ? 'fur' : 'snow');
      }
    };
    for (const [x, nx] of [[4, 1], [10, -1]]) { lining(x, -14, x, 1, nx, 0); lining(x, 7, x, 27, nx, 0); }
    for (const [z, nz] of [[1, 1], [7, -1]]) { lining(-2, z, 4, z, 0, nz); lining(10, z, 16, z, 0, nz); }
    lamp(a, 4.5, 0, -13.6, '#ffe8a8', '#8a7ab0', 2.4); lamp(a, 9.5, 0, 12, '#ffe8a8', '#8a7ab0', 2.4);
    // the round of her sides, swelling out above your head
    for (const [x, s] of [[-2, -1], [16, 1]]) for (let z = -22; z < 27; z += 2) {
      const top = back(z + 1) - .5, lo = z >= 0 && z < 8 ? 6.2 : 3.4;
      for (let y = lo; y < top - .4; y += 1.6) {
        const h = Math.min(1.6, top - y), u = (y + h / 2 - lo) / Math.max(1.6, top - lo), out = .25 + Math.sin(Math.min(1, u * 1.15) * PI) * (z < -20 || z > 23 ? .7 : 1.5);
        if (x === 16 && z >= 2 && z < 18 && y + h > 13) continue;
        a.box(x + s * out / 2, y + h / 2, z + 1, out, h, 2, patch(x, y + h / 2, z + 1) ? K : y < 5.2 ? '#e4d8e4' : W, patch(x, y + h / 2, z + 1) ? 'fur' : 'snow');
      }
    }
    // four great legs planted in the meadow, dark hoofed
    for (const [x, z] of [[-3.2, -18], [-3.2, 23], [17.2, -3], [3, 28.2], [11, 28.2]]) { drum(a, x, 1.2, 9, z, 1.25, W, 'snow'); drum(a, x, 0, 1.3, z, 1.45, '#2e2638', 'stone'); a.box(x, .5, z + 1.46, .2, 1, .1, '#6a5a78', 'stone'); }
    // her udder hanging in the middle of the crossing, well over your head, and four dark hooves
    a.box(7, 5.6, 18, 4.4, 1.2, 4.4, P, 'cloth'); for (const [x, z] of [[5.6, 16.6], [8.4, 16.6], [5.6, 19.4], [8.4, 19.4]]) a.box(x, 4.7, z, .6, .9, .6, '#d87c94', 'cloth');
    // the tail: up off her rump, over in a curl, a great black tuft
    for (const [p, q] of [[[8, 7, 27], [6, 9, 31.6]], [[6, 9, 31.6], [1, 13, 33]], [[1, 13, 33], [-1.6, 17, 31.6]]]) beam(a, p, q, .9, W, 'snow');
    blob(a, -2.2, 18.2, 31, 1.7, K, 'fur', .5); blob(a, -2.8, 19.8, 30.4, 1, K, 'fur', 1);
    // a scruff of mane along her shoulders, behind the floor
    for (let i = 0; i < 11; i++) { const x = -1 + i * 1.6, h = 1 + (i % 3) * .45, c = i % 4 ? '#5a4c66' : K; a.box(x, 16 + h / 2, -22.6, 1.7, h, .8, c, 'fur', 0, i * .5, (i % 3 - 1) * .2); }
    // HER HEAD, asleep at the meadow's far edge and turned to face you: skull, huge pink muzzle, ears, horns,
    // lashes and a bell you could live in
    const HX = -11.5, HY = 3.4, HZ = -12;
    for (const [p, q, t] of [[[0, 11, -15], [-6, 8, -14], 6], [[-6, 7, -14], [-9, 5, -13], 5.6]]) beam(a, p, q, t, W, 'snow');
    const skull = (x, z) => { const u = Math.abs(x - HX) / 6.2, v = Math.abs(z - HZ) / 5.6, r = u * u * u + v * v * v; if (r >= 1) return null; const f = Math.pow(1 - r, .25); return [HY - 5.4 * f, HY + 5.8 * f]; };
    voxels(a, HX - 5.9, HX + 6, HZ - 5, HZ + 5.2, 1.4, skull, (x, y, z) => Math.hypot(x - HX - 5, y - HY - 5, z - HZ - 1) < 3.8 || Math.hypot(x - HX + 4.4, y - HY - 4, z - HZ + 3) < 3.2 ? K : W, 'snow');
    const F = HZ + 5.6;
    for (const [w, h, d] of [[8.6, 4.2, 3.4], [7.2, 5.4, 3.2], [9.6, 2.8, 3]]) a.box(HX, HY - 1, F, w, h, d, P, 'cloth');
    for (const s of [-1, 1]) {
      a.box(HX + s * 3, HY + .3, F + 1.75, .6, 1.1, .3, '#b85a78', 'plain', 0, 0, s * .7);
      const ex = HX + s * 2.8;
      for (const [dx, dy, r] of [[-1.15, .55, -.65], [-.42, .08, -.18], [.42, .08, .18], [1.15, .55, .65]]) a.box(ex + dx, HY + 3.6 + dy, F + .4, .95, .4, .6, '#2e2440', 'plain', 0, 0, r);
      for (const dx of [-.75, 0, .75]) a.box(ex + dx * 1.2, HY + 3 + Math.abs(dx) * .35, F + .45, .2, .6, .4, '#2e2440', 'plain', 0, 0, dx * .5);
      a.box(HX + s * 4.7, HY + 1.7, F - .2, 1.7, 1, .4, '#f4a8b8');
      a.box(HX + s * 7.2, HY + 3.8, HZ, 3.8, 2.6, 1.8, s > 0 ? K : W, 'snow', 0, 0, s * -.3); a.box(HX + s * 8.9, HY + 3.1, HZ, 1.8, 1.6, 1.5, s > 0 ? K : W, 'snow', 0, 0, s * -.45); a.box(HX + s * 7.3, HY + 3.6, HZ + 1, 2.9, 1.4, .3, P, 'cloth', 0, 0, s * -.3);
      a.box(HX + s * 4, HY + 6.6, HZ - .4, 2.6, 1.3, 1.3, HORN, 'bone', 0, 0, s * .5); a.box(HX + s * 5.4, HY + 8, HZ - .4, 1.1, 2, 1.1, HORN, 'bone', 0, 0, s * -.2); a.box(HX + s * 5.2, HY + 9.3, HZ - .4, .66, 1, .66, '#fff2cc', 'bone');
    }
    for (let i = 0; i < 5; i++) a.box(HX - 1.7 + i * .85, HY + 6.2 + (i % 2) * .5, HZ + 2, .75, 1.4, .75, K, 'fur', .3, i, (i - 2) * .2);
    for (const [dx, dy, r] of [[-1.9, .3, -.5], [0, 0, 0], [1.9, .3, .5]]) a.box(HX + dx, HY - 2.5 + dy, F + 1.72, 2, .3, .2, '#a84a68', 'plain', 0, 0, r);
    a.box(HX, HY - 3.4, HZ + 3.6, 8.4, 1, 3.4, '#c8404e', 'cloth'); a.box(HX, 1.6, F + 1, 2.6, 2.4, 2, '#f0c040', 'metal'); a.box(HX, .35, F + 1, 3.4, .7, 2.6, '#d8a828', 'metal');
    const bubble = a.group(HX + 3.8, HY + .4, F + 3, (b, l) => { l.box(0, 0, 0, 1, .7, .7, '#cfeeff'); l.box(0, 0, 0, .7, 1, .7, '#cfeeff'); l.box(0, 0, 0, .7, .7, 1, '#e8f8ff'); l.box(-.22, .26, .5, .2, .2, .06, '#ffffff'); });
    a.anim((dt, t) => { const q = (t * .28) % 1; bubble.scale.setScalar(.35 + Math.sin(q * PI) * 1.8); bubble.position.x = HX + 3.6 + q * .9; });
    const zs = a.group(HX - 7, HY + 8, HZ, (b, l) => { for (let k = 0; k < 3; k++) { const q = .7 + k * .35, x = -k * 1.3, y = k * 1.4; l.box(x, y + q / 2, 0, q, .18, .12, '#ffffff'); l.box(x, y - q / 2, 0, q, .18, .12, '#ffffff'); l.box(x, y, 0, .18, q * 1.25, .12, '#ffffff', 'plain', 0, 0, -.72); } });
    a.anim((dt, t) => { const q = (t * .25) % 1; zs.position.set(HX - 3 - q * 2, HY + 8 + q * 4, HZ + 3); zs.scale.setScalar(.6 + q * .6); });
    // the whorls every cow has in the middle of her back and rump
    for (const [cx, y, cz, c] of [[7, 16, -15, '#e0b8c8'], [8, 8, 19, '#c8b4d8']]) for (let k = 0; k < 46; k++) { const q = k * .42, r = .35 + k * .062; paint(a, cx + Math.sin(q) * r, y + .02 + (k % 3) * .002, cz + Math.cos(q) * r, .55, .18, c, q); }
    // an old ewe who has made her bed in the middle of the long back, snoring
    for (const dx of [-1.3, 0, 1.3]) blob(a, 7 + dx, 13.3 - Math.abs(dx) * .15, 1.5, 1.05 - Math.abs(dx) * .12, W, 'snow', dx);
    a.box(9.6, 13.4, 1.5, .9, .8, .8, K, 'fur'); for (const s of [-.5, .5]) a.box(9.6, 13.75, 1.5 + s, .3, .25, .45, K, 'fur', s, 0, 0);
    // her brand, a little rain cloud, painted on the rump
    for (const [dx, dz, w, d] of [[0, 0, 2.6, .9], [-.4, -.6, 1.2, .9], [.7, -.5, .9, .8]]) paint(a, 3 + dx, 8.012, 23 + dz, w, d, '#7ab8f0'); for (const dx of [-.8, 0, .8]) paint(a, 3 + dx, 8.012, 24, .2, .7, '#7ab8f0', .4);

    // the cloud banks are piled with cloud along their tops
    for (let z = -4; z <= 42; z += 4.6) if (z < 11 || z > 21) cloud(a, -8, 8.4, z, 1.5, '#c8a8e0', '#f4e0f4');
    for (let x = -42; x <= -14; x += 4.6) if (x < -31 || x > -21) cloud(a, x, 8.4, -9, 1.5, '#c8a8e0', '#f4e0f4');
    for (const [x, z] of [[-42, -3], [-37, 8], [-42, 6], [-35, -5]]) cloud(a, x, 7.4, z, 2.2, '#c8a8e0', '#f4e0f4');
    for (const [x, y, z, s] of [[-9.6, 3, -2, 1.3], [-9.6, 2, 26, 1.6], [-9.6, 3.4, 38, 1.4], [-38, 3, -10.6, 1.6], [-18, 2.4, -10.6, 1.2], [38, 12, -30, 2], [36, 6, -35, 2.4], [28, 18, -35.4, 1.8], [-33, 1, -6.8, 1.6], [-43, 3, 3, 2], [-42, 3, 34, 1.8], [-32, 3, 39.4, 1.6], [-16, 4, -33, 1.6]]) cloud(a, x, y, z, s, '#d0b8ec', '#fff0fa');
    // the storm cloud over the rain pocket, its puddle and drips
    for (const [x, z, s] of [[29, 19, 2.8], [33, 17, 2], [26, 22, 1.8], [32.6, 22, 1.6], [25, 17, 1.4]]) cloud(a, x, 4.6, z, s, '#6a70ac', '#9aa4d8');
    paint(a, 27, -4, 18.6, 2.8, 2.2, '#6ac8ff', .3); for (const [x, z] of [[25.4, 20], [31, 19.6], [27, 16.8], [32, 16.6]]) a.drip(x, 1.8, z, ['#8ad8ff', '#ffffff']);
    // the gully: a far bottom full of cloud
    for (const [x, z] of [[19, -3.6], [23, -6.6], [27, -5.8]]) cloud(a, x, -6.6, z, 1.3, '#b898d8', '#e8d0f0');
    // the lost ewe in the hollow cloud, and her lantern
    const sheep = (x, y, z, ry) => { blob(a, x, y + .7, z, .62, W, 'snow', ry); a.box(x + Math.sin(ry) * .9, y + 1.05, z + Math.cos(ry) * .9, .5, .5, .5, K, 'fur', 0, ry, 0); for (const d of [-.3, .3]) a.box(x + d, y + .15, z, .16, .34, .16, K, 'fur'); };
    sheep(-39, 0, 2.6, 1.4); lamp(a, -40, 0, -.6);
    // the sun bell's frame
    for (const x of [10.2, 13]) a.box(x, 17.8, -21.4, .34, 3.6, .34, '#8a5a32', 'wood'); a.box(11.6, 19.6, -21.4, 3.2, .34, .44, '#8a5a32', 'wood'); a.glow(11.6, 21.2, -21.4, 2.2, 2.2, .3, '#ffd23a', 0, 0, .785); a.glow(11.6, 21.2, -21.38, 2.2, 2.2, .28, '#ffb02a'); a.box(11.6, 18.6, -21.3, .12, 1.6, .12, '#c8a878', 'cloth'); a.box(11.6, 17.6, -21.3, 1.5, 1.5, .2, '#e8b82a', 'metal', 0, 0, .785);
    // a rainbow arched over the trail to the rainbow's head
    const hues = ['#ff6a7a', '#ffb04a', '#ffe85a', '#7ae07a', '#6ac8ff', '#b08aff'];
    hues.forEach((c, i) => { for (let k = 0; k <= 22; k++) { const q = k / 22 * PI, r = 11 - i * .5; a.glow(27 - Math.cos(q) * r * .72, 17 + Math.sin(q) * r, -13.4 + Math.cos(q) * r * .72, .55, .55, .55, c, 0, .785, 0); } });
    // the sheep-puff that bounces you: a face on a fluffy back
    a.box(-4.6, .5, 22.9, 1, .9, .7, K, 'fur'); for (const s of [-.25, .25]) a.glow(-4.6 + s, .65, 23.3, .14, .14, .08, '#ffffff'); for (const s of [-.7, .7]) a.box(-4.6 + s, .9, 22.9, .45, .2, .3, K, 'fur', 0, 0, s);
    for (const [x, z] of [[-6, 19.6], [-3.2, 19.6], [-6.2, 22], [-3, 22]]) blob(a, x, .1, z, .5, W, 'snow', x);
    // the rain cloud under her shoulder that lifts you
    cloud(a, -4.6, -.5, -15, 1.7, '#8aa0d8', '#c8d8ff'); for (let k = 0; k < 4; k++) { const puff = a.group(-4.5, 0, -15, b => { b.box(0, 0, 0, .5, .24, .5, '#e8f4ff'); b.box(1.2, .4, .6, .34, .2, .34, '#bfe0ff'); b.box(-1, .8, -.8, .3, .18, .3, '#ffffff'); }); a.anim((dt, t) => { const u = (t * .45 + k / 4) % 1; puff.position.y = u * 16; puff.rotation.y = u * 5 + k; puff.scale.setScalar(1 - u * .4); }); }
    // the stile
    for (let i = 0; i < 5; i++) a.box(-40.4, 6.6, 27 + i * 2, .26, 1.3, .26, '#8a5a32', 'wood');
    for (const y of [6.6, 7.1]) a.box(-40.4, y, 31, .14, .16, 8.4, '#a8743c', 'wood');
    a.box(-38.4, 6.7, 26, 1.1, 1.4, 1.1, '#c89a5a', 'wood');
    // the parched meadow: cracks, dead tufts, a dry trough, the dead tree, churns
    for (let i = 0; i < 26; i++) { const x = -27 + a.R() * 17, z = a.R() < .5 ? -1 + a.R() * .6 : 13 + a.R() * .6; a.box(x, .3, z, .14, .6 + a.R() * .5, .14, '#b89a52', 'leaf', a.rr(-.4, .4), a.R(), a.rr(-.4, .4)); }
    drum(a, -31.2, 0, 3.4, 6, .5, '#8a6a52', 'bark');
    for (const [p, q, t] of [[[-31.2, 3, 6], [-33.2, 5.6, 5], .42], [[-31.2, 3.2, 6], [-29.8, 6.4, 7], .36], [[-32.6, 5, 5.3], [-32.8, 7.2, 3.8], .22], [[-30.2, 5.6, 6.7], [-28.4, 6.6, 7.8], .2], [[-31.2, 3.4, 6], [-31.6, 6.8, 6.6], .26]]) beam(a, p, q, t, '#7a5c48', 'bark');
    for (let k = 0; k < 22; k++) { const q = k / 22 * TAU; paint(a, -15.4 + Math.sin(q) * 2.6, .004, 3.6 + Math.cos(q) * 1.9, .9, .3, '#e8d4b0', q); }
    paint(a, -15.4, .002, 3.6, 3.6, 2.6, '#a87c4a', .2);
    for (const z of [-.2, 12.2]) { drum(a, -31, 0, 1.6, z, .7, '#c8ccd8', 'metal'); drum(a, -31, 1.6, 2, z, .42, '#a8a8b8', 'metal'); a.box(-31, 2.1, z, .8, .14, .8, '#c8ccd8', 'metal'); }
    // bell-wether crook and hay on the lamb ledge, sheep about the pastures
    drum(a, -29.8, 10, 11.8, -21.4, .9, '#e8c058', 'sand'); drum(a, -29.8, 11.8, 12.3, -21.4, .6, '#d8ac40', 'sand');
    a.box(-31.2, 12, -22, .18, 4, .18, '#8a5a32', 'wood'); a.box(-30.8, 14, -22, .9, .18, .18, '#8a5a32', 'wood'); a.box(-30.4, 13.5, -22, .5, .5, .5, '#e8b83a', 'metal');
    for (const [x, y, z, r] of [[-19, 10, -30.8, .4], [-22.6, 10, -30.6, -.8], [-14, 0, 32, 2.4], [-36, 0, 17, .7], [-33, 0, -30, 1.9], [34, 0, -7, -1]]) sheep(x, y, z, r);
    a.box(-4.4, 8.7, 33.8, 2, 1.4, 1.4, '#e8c058', 'sand', 0, .4, 0); a.box(-4.2, 9.6, 33.8, 1.4, .7, 1, '#d8ac40', 'sand', 0, .7, 0);
    // dew prisms
    for (const [x, y, z] of [[-29, 1.4, 6], [-11.2, 1.4, 12], [-21, 11.6, -20.6], [30, 1.4, 27]]) { a.glow(x, y, z, .34, 1.1, .34, '#bff4ff', 0, .785, 0); a.glow(x, y, z, .5, .5, .5, '#ffffff', .785, 0, .785); a.box(x, y - 1, z, .14, .9, .14, '#8a7ab0', 'metal'); a.sparkle(x, y, z, .7, ['#bff4ff', '#ffffff'], .8, .3); }
    // the weathervane and the windmill on the rainbow's head
    drum(a, 25.6, 16, 20, 11.6, .18, '#8a5a32', 'wood');
    a.box(25.6, 20.4, 11.6, 2.6, .16, .16, '#3a3448', 'metal', 0, .4, 0); a.box(26.8, 20.4, 11.1, .5, .6, .2, '#3a3448', 'metal', 0, .4, .785); a.box(24.6, 21, 12, 1.2, .9, .2, '#e8483a', 'metal', 0, .4, 0);
    drum(a, 34.6, 24, 27, -31.6, .7, '#f4ecd8', 'wood'); a.box(34.6, 27.4, -31.6, 1.6, .8, 1.6, '#c8603a', 'roof', 0, .785, 0);
    const sails = a.group(34.6, 26.6, -30.8, b => { for (let k = 0; k < 4; k++) b.box(Math.sin(k * PI / 2) * 1.6, Math.cos(k * PI / 2) * 1.6, 0, .6, 2.8, .1, k % 2 ? '#ff8ab0' : '#ffd23a', 'cloth', 0, 0, -k * PI / 2); });
    a.anim((dt, t) => { sails.rotation.z = t * 1.1; });
    // flowers on the green places
    for (const [cx, y, cz, rx, rz, n] of [[-35, 6, 31, 5, 5, 18], [-24, 10, -26, 6, 5, 14], [31, 24, -28, 5, 5, 16], [22, 16, 8, 4.2, 4.2, 10], [-30, 0, 30, 9, 9, 24], [-24, 0, -20, 12, 7, 20], [30, 0, 0, 10, 8, 22], [-18, 0, -4, 8, 3, 8]]) for (let i = 0; i < n; i++) { const x = cx + a.rr(-rx, rx), z = cz + a.rr(-rz, rz); if (cx === -30 && x < -28.6 && z > 24.6) continue; paint(a, x, y, z, .26, .26, a.pick(['#ffd23a', '#ff8ab0', '#ffffff', '#b08aff']), .785); }
    // the sky round the island: cloud tumbling off its edges, banks far off at every height
    for (const [x, z] of [[-38, -38], [18, -43], [36, 36], [-42, 43], [40, -38], [44, 26]]) cloud(a, x, -5, z, 4, '#c8a8e0', '#f4e0f4');
    for (let i = 0; i < 40; i++) { const q = i / 40 * TAU; cloud(a, Math.sin(q) * 48, -7 - (i % 3), Math.cos(q) * 48, a.rr(3.4, 5), '#c8a8e0', '#f4e0f4'); }
    for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; cloud(a, Math.sin(q) * a.rr(58, 66), a.rr(2, 30), Math.cos(q) * a.rr(58, 66), a.rr(2, 4.5), '#d8b0e0', '#ffe8f0'); }
  }

  return finish({
    id: 'sky_pastures', name: 'The Cloud Pastures', line: 'Step soft. She is full of rain.', cast: 'sleeper', feel: 'open',
    theme: { sky: ['#4a55c4', '#ffc4cc'], fog: [58, 160], sun: '#fff0d8', light: [.94, .86, .98], air: ['#ffffff', '#ffd0e8'], abyss: { type: 'cloud', colors: ['#8a78c4', '#d8a4d0', '#ffdce8'] } },
    floorY: -14,
    palette: { top: '#e4def4', side: '#b4a4dc', under: '#8a78bc', trim: '#ffffff', pattern: 'snow' },
    skins: {
      meadow: { top: '#9ee08c', side: '#b4a4dc', under: '#8a78bc', trim: '#ffffff', pattern: 'leaf' },
      cloudcliff: { top: '#e8e0fa', side: '#e4d8fc', under: '#8a78bc', trim: '#ffffff', pattern: 'snow' },
      grass: { top: '#8acc72', side: '#b4a4dc', under: '#8a78bc', trim: '#ffffff', pattern: 'leaf' },
      sunny: { top: '#b4dc7a', side: '#c4b0e4', under: '#9484c4', trim: '#fff6d8', pattern: 'leaf' },
      parched: { top: '#c89c62', side: '#a890c4', under: '#7a66a4', trim: '#f0dcc0', pattern: 'crack' },
      hide: { top: '#fffaf4', side: '#e8e0ea', under: '#b8a8c8', trim: '#f0e6ee', pattern: 'snow' },
      patch: { top: '#544866', side: '#443a54', under: '#2e2640', trim: '#8a7a9a', pattern: 'fur' },
      under: { top: '#d8c8e4', side: '#c0b0d8', under: '#9a88b8', trim: '#ffffff', pattern: 'snow' },
      straw: { top: '#e4bc50', side: '#b4a4dc', under: '#8a78bc', trim: '#ffe8a0', pattern: 'sand' },
      storm: { top: '#8a90c4', side: '#6a70ac', under: '#4a4e84', trim: '#c8d0f4', pattern: 'snow' },
      path: { top: '#e8e0fa', side: '#a896d4', under: '#7a68ac', trim: '#fff0c8', pattern: 'snow' },
      puff: { top: '#f8f4ff', side: '#d8ccf0', under: '#b0a0d8', trim: '#ffffff', pattern: 'snow' },
      wool: { top: '#f4e4cc', side: '#c8a880', under: '#8a6a4a', trim: '#ffffff', pattern: 'cloth' },
      rainbow: { top: '#ff8aa0', side: '#8a78e0', under: '#5ac8c8', trim: '#ffe85a', pattern: 'cloth' },
      gold: { top: '#ffd870', side: '#ff8aa0', under: '#8a78e0', trim: '#ffffff', pattern: 'cloth' },
      rain: { top: '#8aa0d8', side: '#8890c8', under: '#5a5e98', trim: '#d8ecff', wall: '#9098d0', pattern: 'snow' }
    },
    land, bottomless: SKY,
    pieces: docked(pieces),
    flags: ['sun', 'baa'],
    switches: [sw('sun', 'bell', 11.6, 16, -19.6, 'once'), sw('baa', 'plate', -19.4, 10, -22.4, 'hold', { need: 1 })],
    volumes: [{ k: 'wind', x: -4.6, y: 0, z: -15, w: 4.6, h: 14.6, d: 5.4, v: [0, 15, 0] }],
    start: [-35.6, 6, 31], exit: [21.2, 16, 6.8],
    portals: { in: { x: -35.6, y: 6, z: 33.8, yaw: PI }, out: { x: 21.2, y: 16, z: 4.8, yaw: 0 } },
    sites: {
      a: site(-18, 0, 6, 16, 14), b: site(8, 8, 18, 14, 16), c: site(6, 16, -14, 18, 14), top: site(31, 24, -28, 10, 10),
      lm: site(13, 16, -9.5, 3, 3), hide: site(28, -4, 16, 9, 9), npc: site(-31.4, 6, 27.6), s0: site(-17.4, 10, -24.2), s1: site(-2, 16, -18.8)
    },
    graph: 'a > b+c > top',
    gates: [gate('g1', -8, 0, 16, PI / 2, ['a'], { w: 6 }), gate('g1b', -26, 0, -9, 0, ['a'], { w: 6 }), gate('g2', 28.2, 22.6, -16.2, 2.36, ['b', 'c'], { w: 5 })],
    zones: [],
    checkpoints: [[-35, 6, 30], [-18, 0, 6], [8, 8, 18], [6, 16, -14], [-24, 10, -24], [31, 24, -28], [22, 16, 9], [28, -4, 16], [-4.5, 0, 10]],
    secrets: [[21, 0, -33], [-2, 8, 32.2], [-28, 10, -28.5]],
    chests: [[7, 0, -13], [30.6, -4, 13.6], [34, 24, -25], [-28, 10, -23]],
    nooks: [[-39.4, 0, 1], [-2, 8, 32.2], [-28, 10, -28.5], [30.6, -4, 13.6], [7, 0, -13], [22, -6, -6]],
    find: { id: 'cloud_door', name: 'The Door-shaped Cloud', at: [-23.4, 0, 11], r: 2, v: 'PUSH', p: { at: { x: -23.4, y: 0, z: 11 }, path: [{ x: -23.4, y: 0, z: 11 }, { x: -23.4, y: 0, z: 1.6 }], label: 'Push the cloud door' } },
    props: ['sheep puff hops', 'milk churns', 'bell-wether crook', 'cloud haystacks', 'dew prisms'],
    mechanic: { id: 'sink_cloud', family: 'sinking footing' },
    art
  });
})();

/* ================================================================================================
   22. THE LAMPLIT ROOFS: eight roofs over black canals, and one violet window
   ================================================================================================ */
const shadow_roofs = (() => {
  const roof = (x, y, z, w, d, skin, o) => deck(x, y, z, w, d, { skin, ...o });
  const pieces = [
    roof(-34, 6, 34, 10, 10, 'attic'),                                          // S attic window
    roof(-14, 6, 22, 16, 14, 'tar'),                                            // A flat roofs
    roof(22, 10, 24, 16, 12, 'tan'),                                            // B tannery
    roof(14, 16, -14, 18, 16, 'square'),                                        // C clock square
    roof(-16, 26, -24, 10, 10, 'slate'),                                        // T bell gable
    roof(-30, 12, 0, 14, 14, 'attic'),                                          // D pigeon loft
    roof(18, 12, -3, 10, 10, 'violet'),                                         // X violet window
    room(0, -4, 2, 10, 10, 'nwe', { skin: 'culvert', roof: 'cave' }),           // H canal culvert
    roof(8, -4, 4, 6, 6, 'culvert'),
    bridge([-29, 6, 32], [-22, 6, 25], { skin: 'plank' }),                      // S-A
    bridge([-34, 6, 29], [-32, 12, 7], { skin: 'plank', sag: .35 }),            // S-D
    bridge([-6, 6, 22], [4.2, 8, 9.4], { skin: 'plank', sag: .3 }), roof(6, 8, 7.6, 4.4, 4.4, 'slate'), bridge([8.4, 8, 8.4], [18, 10, 18], { skin: 'plank', sag: .3 }),   // A-B, washing lines
    stairs([[-20, 6, 15], [-19, 9, 8], [-23, 12, 2]], { skin: 'tar' }),         // A-D
    stairs([[-30, 12, -7], [-34, 17, -18], [-29, 22, -29], [-21, 26, -24]], { skin: 'slate' }),   // D-T
    stairs([[28, 10, 18], [33, 13, 4], [23, 16, -10]], { skin: 'square' }),     // B-C
    bridge([-23, 12, -6], [-12, 14, -22], { skin: 'plank' }), roof(-10, 14, -23, 4.4, 4.4, 'slate'), bridge([-8, 14, -23], [5, 16, -20], { skin: 'plank' }),   // D-C
    bridge([15, 16, -22], [15, 16, -29], { sag: .1, skin: 'plank' }), roof(14.8, 16, -31, 4.4, 4.4, 'slate'), bridge([12.6, 16, -31], [4, 16, -31], { sag: .1, skin: 'plank' }),
    helix(-1, -31, 5, 16, 26, PI / 2, 3 * PI, { skin: 'slate' }),             // C-T, round the belfry
    bridge([-6, 26, -31], [-11, 26, -28], { sag: 0, skin: 'plank' }),
    ladder(15.6, -6, 12, 16, 0),                                                  // C-X
    stairs([[-10, 6, 15], [-17, 1, 6], [-5, -4, 2]], { skin: 'culvert' }),      // A-H
    deck(0, -4, -4, 3, 2.6, { skin: 'culvert' }),
    helix(0, -10, 4, -4, 16, 0, -3.5 * PI, { skin: 'chimney' }),                // H-C, up the great chimney
    zip([15, 10, 28.6], [9.4, -4, 4.4], { need: 2 }),                             // B-H
    zip([-13, 26, -21], [15, 12, -5], { shortcut: true }),                      // T-X
    zip([-19, 26, -26], [-35, 6, 32], { shortcut: true }),                      // T-S
    zip([14.4, 12, 1], [-34, 6, 35.6], { shortcut: true }),                    // X-S, home from the violet window
    bridge([21.4, 12, 2], [24.4, 10, 18], { skin: 'plank' }),                       // X-B
    // behind the bell
    bridge([-16, 26, -29], [-16, 26, -33], { sag: 0, skin: 'plank', w: 2.6 }), roof(-16, 26, -35.4, 5, 5, 'violet'),
    // a lone roof you can only zip to
    zip([-36, 12, -5], [-41, 4, 14]), roof(-41, 4, 16, 6, 7, 'tar'), stairs([[-41.6, 4, 19], [-42, 6, 30], [-39, 6, 33]], { skin: 'plank', w: 2.8 }),
    // the pigeons' locked coop
    { k: 'room', x: -34, y: 12, z: -4, w: 5, d: 5, h: 3.6, roof: 'gable', skin: 'attic', doors: [{ side: 'e', w: 2.4, h: 2.8, when: { flag: 'coo' } }] },

    hid(-21, 6, 27.6, 1.6, 3.4, 1.6), hid(-7.2, 6, 16.4, 1.6, 2.8, 1.6), hid(14.9, 10, 29.2, 1.5, 2, 1.5), hid(29, 10, 29, 1.7, 3, 1.7),
    hid(21.8, 16, -20.8, 1.6, 4, 1.6), hid(-20.2, 26, -20, 1.4, 3, 1.4), hid(-24.6, 12, -5.6, 1.6, 3.4, 1.6)
  ];

  function art(a) {
    const lit = ['#ffd27a', '#ffb45a', '#ffe8a8'], walls = ['#3a2c4e', '#2c3454', '#46304a', '#2a3048'];
    // the houses under the roofs, lit windows all the way to the water
    const house = (x, z, w, d, top, i) => {
      const bottom = -12, c = walls[i % walls.length];
      a.box(x, (top + bottom) / 2, z, w, top - bottom, d, c, 'brick');
      a.box(x, top - .2, z, w + .5, .35, d + .5, '#8a6a8a', 'stone');
      for (let y = top - 3; y > bottom + 1.5; y -= 3.6) {
        for (let u = -w / 2 + 1.7; u < w / 2 - 1; u += 3.2) if (a.R() < .65) { a.glow(x + u, y, z + d / 2 + .06, 1, 1.5, .1, a.pick(lit)); a.box(x + u, y - .95, z + d / 2 + .14, 1.4, .2, .3, '#8a6a8a', 'stone'); a.box(x + u, y, z + d / 2 + .13, .1, 1.5, .06, c); } else a.box(x + u, y, z + d / 2 + .06, 1, 1.5, .1, '#161428');
        for (let u = -d / 2 + 2; u < d / 2 - 1; u += 4) if (a.R() < .4) for (const s of [-1, 1]) a.glow(x + s * (w / 2 + .06), y, z + u, .1, 1.4, .9, a.pick(lit));
      }
    };
    house(-34, 34, 9, 9, 5.4, 0); house(-14, 22, 15, 13, 5.4, 1); house(22, 24, 15, 11, 9.4, 2); house(15, -16, 16, 11, 15.4, 3);
    house(-30, 0, 13, 13, 11.4, 1); house(-16, -24, 9, 9, 25.4, 0); house(-41, 16, 5, 6, 3.4, 3);
    // rows of roof tiles
    for (const [x, y, z, w, d, c] of [[-34, 6, 34, 9, 9, '#8a5a6e'], [-30, 12, 0, 13, 13, '#8a5a6e'], [-16, 26, -24, 9, 9, '#56648a']]) for (let i = 0; i * 1.1 < d - .4; i++) paint(a, x, y, z - d / 2 + .7 + i * 1.1, w, .18, c);
    for (let i = 0; i < 16; i++) paint(a, -20 + i * .82, 6, 22, .1, 13.4, '#33324a');
    checks(a, 14, 16, -14, 16, 14, 2, '#8a86a8', .12);
    // chimneys on the roofs, each with its own pots
    const stack = (x, y, z, w, h) => { a.box(x, y + h / 2, z, w, h, w, '#7a4652', 'brick'); a.box(x, y + h + .12, z, w + .3, .24, w + .3, '#a8707a', 'stone'); for (const s of [-1, 1]) { a.box(x + s * w * .22, y + h + .55, z, w * .26, .7, w * .26, '#c87a50', 'stone'); } a.smoke(x, y + h + 1, z, ['#6a5a8a', '#4a4068'], .7); };
    stack(-21, 6, 27.6, 1.5, 3); stack(-7.2, 6, 16.4, 1.5, 2.4); stack(29, 10, 29, 1.6, 2.6); stack(-24.6, 12, -5.6, 1.5, 3); stack(-20.2, 26, -20, 1.3, 2.4);
    // wash tubs and the tanner's racks
    drum(a, 14.9, 10, 11.6, 29.2, .72, '#8a5a32', 'wood'); drum(a, 14.9, 11.6, 11.75, 29.2, .6, '#5a8ab8');
    // the big shadow wall beside the tannery, waiting for a shape
    a.box(31.2, 14.6, 24, .9, 10, 12.6, '#b8a0a8', 'brick'); a.box(31.2, 19.8, 24, 1.4, .5, 13, '#8a6a8a', 'stone');
    for (const z of [19, 29]) lamp(a, 30.3, 10, z, '#ffe8a8', '#3a3448', 2.6);
    // washing lines: clothes hang beneath the planks and between posts above the water
    const cloth = ['#e8e0f0', '#d8485a', '#4a8ac8', '#e8b83a', '#6ab87a'];
    for (const [p, q] of [[[-6, 6, 22], [4.2, 8, 9.4]], [[8.4, 8, 8.4], [18, 10, 18]]]) for (let i = 0; i < 5; i++) { const u = (i + .5) / 5, dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz); a.box(p[0] + dx * u + dz / L * 1.55, p[1] + (q[1] - p[1]) * u - 1.5 - (i % 3) * .18, p[2] + dz * u - dx / L * 1.55, 1.1, 1.3 + (i % 3) * .3, .08, cloth[i % 5], 'cloth', 0, -Math.atan2(dz, dx), 0); }
    for (const [p, q] of [[[-22, 9.5, 13.4], [-10, 9, 3]], [[5, 14, 17], [13, 15.5, 6]], [[-37, 16, -10], [-24, 17, -13]]]) {
      beam(a, p, q, .07, '#c8b090', 'cloth');
      for (let k = 1; k < 7; k++) { const u = k / 7; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - .7, p[2] + (q[2] - p[2]) * u, .8, 1.2 + (k % 2) * .4, .1, cloth[k % 5], 'cloth', 0, -Math.atan2(q[2] - p[2], q[0] - p[0]), 0); }
    }
    // the great chimney the lower spiral climbs, and the belfry
    drum(a, 0, -12, 15.4, -10, 2.2, '#6a3e50', 'brick'); for (let y = -8; y < 14; y += 4.5) drum(a, 0, y, y + .4, -10, 2.4, '#a8707a', 'stone'); a.box(0, 15.8, -10, 3.4, .5, 3.4, '#a8707a', 'stone');
    a.smoke(0, 17, -10, ['#7a6a9a', '#5a4a7a'], 1.2);
    drum(a, -1, -12, 24, -31, 3.1, '#3c3458', 'brick'); drum(a, -1, 24, 25, -31, 3.4, '#8a6a8a', 'stone');
    for (let k = 0; k < 4; k++) a.box(-1 + Math.sin(k * PI / 2) * 1.6, 27.4, -31 + Math.cos(k * PI / 2) * 1.6, .4, 5, .4, '#6a5a78', 'stone');
    for (let i = 0; i < 4; i++) a.box(-1, 30.2 + i * .9, -31, 4.4 - i * 1.1, .9, 4.4 - i * 1.1, '#4a5a8a', 'roof', 0, .785, 0);
    const bell = a.group(-1, 29.6, -31, (b, l) => { b.box(0, -1, 0, 1.7, 1.5, 1.7, '#c89a4a', 'metal'); b.box(0, -1.9, 0, 2.3, .5, 2.3, '#b8883a', 'metal'); l.box(0, -2.3, 0, .4, .4, .4, '#ffd27a'); });
    a.anim((dt, t) => { bell.rotation.z = Math.sin(t * 1.3) * .22; });
    // the clock tower that watches the square
    a.box(24, 14, -31, 7, 52, 5, '#40365c', 'brick'); a.box(24, 40.4, -31, 8, .8, 6, '#8a6a8a', 'stone');
    for (let i = 0; i < 5; i++) a.box(24, 41.2 + i * 1.2, -31, 7 - i * 1.5, 1.2, 5.4 - i * 1.1, '#4a5a8a', 'roof');
    a.glow(24, 24, -28.4, 4.4, 4.4, .2, '#fff0c0', 0, 0, .785); a.glow(24, 24, -28.42, 4.4, 4.4, .2, '#fff0c0');
    a.box(24, 24.9, -28.2, .3, 2, .1, '#2a1c30'); a.box(24.7, 24, -28.18, 1.5, .26, .1, '#2a1c30');
    drum(a, 21.8, 16, 18.6, -20.8, .25, '#3a3448', 'metal'); a.glow(21.8, 19, -20.8, .9, .9, .9, '#ffd27a', 0, .785, 0); a.box(21.8, 19.7, -20.8, 1.3, .3, 1.3, '#3a3448', 'metal', 0, .785, 0);
    // THE VIOLET WINDOW: a crooked tower with one great arched window, the only violet light in the city
    for (let i = 0; i < 8; i++) { const w = 9.4 - i * .28; a.box(-38 + Math.sin(i * .9) * .35, -9 + i * 6, -34, w, 6.1, w - 1, i % 2 ? '#2e2446' : '#382c56', 'brick', 0, i * .04, 0); a.box(-38 + Math.sin(i * .9) * .35, -6 + i * 6, -34, w + .6, .4, w - .4, '#7a5a9a', 'stone', 0, i * .04, 0); }
    const VY = 33, VZ = -29.6;
    a.box(-38, VY + 2, VZ - .2, 6.6, 8.6, .7, '#8a70a8', 'stone'); a.box(-38, VY + 6.2, VZ - .2, 4.7, 4.7, .68, '#8a70a8', 'stone', 0, 0, .785);
    a.glow(-38, VY + 2, VZ + .2, 5, 7.4, .2, '#c87aff'); a.glow(-38, VY + 5.7, VZ + .19, 3.55, 3.55, .2, '#c87aff', 0, 0, .785);
    a.glow(-38, VY + 1.2, VZ + .28, 2.6, 4.6, .2, '#eac0ff'); a.glow(-38, VY + 3.5, VZ + .27, 1.85, 1.85, .2, '#eac0ff', 0, 0, .785);
    for (const [w, h, x, y] of [[.3, 9.6, 0, 2.6], [5.2, .3, 0, 2.6], [5.2, .3, 0, 5.6], [.2, 7.4, -1.3, 2], [.2, 7.4, 1.3, 2]]) a.box(-38 + x, VY + y, VZ + .5, w, h, .2, '#2a2040', 'metal');
    a.box(-38, VY - 2.6, VZ + .6, 8, .7, 2.2, '#8a70a8', 'stone'); for (let k = -3; k <= 3; k++) a.box(-38 + k * 1.1, VY - 1.8, VZ + 1.5, .18, 1, .18, '#c8a8e8', 'metal'); a.box(-38, VY - 1.2, VZ + 1.5, 7.2, .18, .22, '#c8a8e8', 'metal');
    a.sparkle(-38, VY + 3, VZ + 1.4, 3.4, ['#c87aff', '#f0c8ff'], 6, .4);
    for (let i = 0; i < 7; i++) a.box(-38, 39.6 + i * 1.7, -34, 8.6 - i * 1.2, 1.8, 7.6 - i * 1.05, i % 2 ? '#24203c' : '#2e2a4c', 'roof', 0, .25, 0);
    a.box(-38, 52.6, -34, .24, 3, .24, '#c89a4a', 'metal'); a.glow(-38, 54.4, -34, .8, .8, .8, '#eac0ff', .785, .785, 0);
    // dormer houses crowding the far edge of the clock square
    const dormer = (x, z, y, c, i) => {
      a.box(x, (y - 12 + 1.6) / 2, z, 4.4, y + 12 + 1.6, 3.4, walls[i], 'brick');
      for (let k = 0; k < 4; k++) a.box(x, y + 2 + k * .62, z, 5 - k * 1.35, .64, 3.9, c, 'roof');
      a.glow(x, y + 1, z + 1.76, 1.4, 1.4, .1, '#ffd27a', 0, 0, .785); a.box(x, y + 1, z + 1.84, .12, 2, .08, walls[i]); a.box(x, y + 1, z + 1.84, 2, .12, .08, walls[i]);
      a.box(x + 1.3, y + 3.6, z - .6, .7, 2, .7, '#7a4652', 'brick'); a.smoke(x + 1.3, y + 4.8, z - .6, ['#6a5a8a', '#4a4068'], .5);
    };
    dormer(8, -24.6, 16, '#8a4a6a', 0); dormer(20.4, -24.6, 16, '#4a6a9a', 2);
    // a water tower on its stilts beside the flat roofs
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) a.box(-2.6 + dx, 0, 31.6 + dz, .34, 24, .34, '#5a4a60', 'metal');
    for (const y of [1, 7]) a.box(-2.6, y, 31.6, 3.2, .24, 3.2, '#5a4a60', 'metal');
    drum(a, -2.6, 11.4, 15.4, 31.6, 2.3, '#8a5a3a', 'wood'); for (const y of [11.8, 13.4, 15]) drum(a, -2.6, y, y + .3, 31.6, 2.42, '#4a4458', 'metal');
    for (let i = 0; i < 3; i++) a.box(-2.6, 15.8 + i * .7, 31.6, 4.4 - i * 1.4, .7, 4.4 - i * 1.4, '#4a5a8a', 'roof', 0, .4, 0);
    // the tanner's drying frame: hides pegged out in the night air
    for (const x of [15.4, 21.4, 27.4]) a.box(x, 1.4, 31.6, .3, 26, .3, '#6a4c34', 'wood');
    a.box(21.4, 14.2, 31.6, 12.6, .24, .24, '#6a4c34', 'wood');
    for (const [x, c] of [[18.4, '#b07a4a'], [24.4, '#8a5a6a']]) { a.box(x, 12.3, 31.6, 4, 3, .14, c, 'fur'); a.box(x, 12.3, 31.62, 3, 3.8, .12, c, 'fur'); for (const e of [-1.6, 1.6]) a.box(x + e, 14, 31.6, .1, .5, .1, '#e8dcc0', 'cloth'); }
    // the pigeons' cote poles beyond the loft roof
    for (const [x, z, h] of [[-37.8, 3, 17], [-37.8, -2.6, 19]]) { a.box(x, (h - 12) / 2, z, .24, h + 12, .24, '#5a4a60', 'wood'); a.box(x, h + .7, z, 1.8, 1.4, 1.8, '#a06a7c', 'wood'); a.box(x, h + 1.8, z, 2.3, .7, 2.3, '#56648a', 'roof', 0, .785, 0); for (const e of [-.5, .5]) a.box(x + e, h + .7, z + .92, .4, .5, .08, '#161428'); }
    for (let k = 0; k < 5; k++) { const bird = a.group(-36, 18, 0, b => { b.box(0, 0, 0, .34, .22, .5, '#c8c0d8'); b.box(-.34, .02, 0, .4, .08, .3, '#e8e0f0'); b.box(.34, .02, 0, .4, .08, .3, '#e8e0f0'); }); a.anim((dt, t) => { const q = t * .5 + k * 1.3; bird.position.set(-37 + Math.sin(q) * 4, 19 + Math.sin(q * 2 + k) * 1.2, Math.cos(q) * 6); bird.rotation.y = q + PI / 2; }); }
    // painted on the roofs: skylights, the square's moon and star mosaic, pegged hides
    for (const [x, z] of [[-20, 27.4], [-8.2, 17]]) { paint(a, x, 6, z, 2.8, 2.2, '#b0a8d0'); paint(a, x, 6.008, z, 2.3, 1.7, '#ffc86a'); paint(a, x, 6.016, z, .14, 1.7, '#6a5a80'); paint(a, x, 6.02, z, 2.3, .14, '#6a5a80'); }
    for (let k = 0; k < 36; k++) { const q = k / 36 * TAU; paint(a, 14 + Math.sin(q) * 5.4, 16.02, -14 + Math.cos(q) * 5.4, .96, .3, '#ffd27a', q); }
    for (let k = 0; k < 8; k++) { const q = k / 8 * TAU; paint(a, 14 + Math.sin(q) * 3.2, 16.026 + k * .001, -14 + Math.cos(q) * 3.2, .5, k % 2 ? 2 : 3.4, k % 2 ? '#c87aff' : '#ffd27a', q); }
    paint(a, 14, 16.04, -14, 2, 2, '#fff0c0', .785);
    for (const [x, z, r, c] of [[18.2, 27, 1.7, '#d8485a'], [25.8, 21.2, 2, '#4a8ac8'], [18, 21, 1.2, '#e8b83a']]) {
      for (let k = 0; k < 4; k++) { paint(a, x, 10.006 + k * .001, z, r * 2.3, r * .95, '#c8b0a0', k * PI / 4); paint(a, x, 10.014 + k * .001, z, r * 1.9, r * .79, c, k * PI / 4); }
      paint(a, x - r * .3, 10.024, z - r * .3, r * .5, r * .2, '#ffffff', .7);
    }
    for (const [x, z, r] of [[25.6, 27, -.3]]) { paint(a, x, 10.006, z, 3.2, 2.2, '#ecd4a8', r, 'fur'); paint(a, x, 10.012, z, 2.2, 3, '#ecd4a8', r, 'fur'); for (const e of [-1, 1]) for (const f of [-1, 1]) paint(a, x + e * 1.6, 10.018, z + f * 1.4, .3, .3, '#4a3428', r); }
    // weathervanes, roof cats
    for (const [x, y, z] of [[-38.6, 6, 38.6], [-36.4, 12, 6.4], [29.4, 10, 18.6], [-20.4, 26, -28.4]]) { a.box(x, y + 1.2, z, .14, 2.4, .14, '#3a3448', 'metal'); a.box(x, y + 2.5, z, 1.5, .12, .12, '#8a88a8', 'metal', 0, a.R() * 3, 0); a.box(x + .2, y + 2.85, z, .5, .5, .1, '#c89a4a', 'metal', 0, 0, .785); }
    const cat = (x, y, z, c, ry) => { a.box(x, y + .35, z, .9, .6, .55, c, 'fur', 0, ry, 0); a.box(x + Math.cos(ry) * .5, y + .8, z - Math.sin(ry) * .5, .5, .46, .5, c, 'fur', 0, ry, 0); for (const s of [-1, 1]) { a.box(x + Math.cos(ry) * .5 + Math.sin(ry) * s * .16, y + 1.12, z - Math.sin(ry) * .5 + Math.cos(ry) * s * .16, .14, .2, .14, c, 'fur'); a.glow(x + Math.cos(ry) * .77 + Math.sin(ry) * s * .12, y + .84, z - Math.sin(ry) * .77 + Math.cos(ry) * s * .12, .08, .08, .08, '#aaff6a'); } };
    cat(31.2, 20.05, 21, '#1c1826', -PI / 2); cat(-22.4, 6, 28.8, '#3a2c3c', -.6); cat(22.4, 16, -21.6, '#1c1826', -2); cat(-43, 4, 13, '#4a3a44', .4);
    // the wax-drip cart and its trail of violet drips
    a.box(-18.6, 6.9, 17, 2, .9, 1.3, '#5a3a2a', 'wood'); for (const [x, z] of [[-19.4, 16.3], [-17.8, 16.3], [-19.4, 17.7], [-17.8, 17.7]]) a.box(x, 6.45, z, .5, .5, .14, '#2a2030', 'metal', 0, 0, .785);
    for (const [x, z] of [[-19.1, 16.8], [-18.4, 17.3], [-18, 16.7]]) { a.box(x, 7.65, z, .5, .7, .5, '#6a8ab8'); a.glow(x, 8.1, z, .24, .2, .24, '#c87aff'); }
    for (let k = 0; k < 8; k++) paint(a, -17 + k * 1.3, 6, 18.4 + Math.sin(k) * 1.2, .26, .26, '#c87aff', .7);
    // the moth party's skylight on the flat roof
    paint(a, -9.4, 6, 26.4, 2.6, 2.2, '#8a6a8a'); paint(a, -9.4, 6.012, 26.4, 2.1, 1.7, '#ffd27a'); paint(a, -9.4, 6.02, 26.4, .14, 1.7, '#8a6a8a');
    for (let k = 0; k < 4; k++) { const m = a.group(-9.4, 9.6, 26.4, (b, l) => { l.box(-.12, 0, 0, .2, .04, .24, '#fff2d0'); l.box(.12, 0, 0, .2, .04, .24, '#fff2d0'); }); a.anim((dt, t) => { const q = t * (1.1 + k * .2) + k * 1.9; m.position.set(-9.4 + Math.sin(q) * 1.4, 9.6 + Math.sin(q * 1.7) * .5, 26.4 + Math.cos(q) * 1.1); m.rotation.z = Math.sin(t * 14 + k) * .5; }); }
    // street lamps at the roof corners
    for (const [x, y, z] of [[-29.6, 6, 38.4], [-21.4, 6, 15.6], [-6.6, 6, 28.4], [14.6, 10, 18.6], [22.4, 16, -6.6], [5.6, 16, -6.6], [-36.4, 12, -6.4], [-23.6, 12, 6.4], [-11.6, 26, -28.4], [13.6, 12, 1.4], [-3.6, -4, 5.6], [10.4, -4, 1.6], [-18.6, 26, -37.4]]) lamp(a, x, y, z, '#ffd27a', '#3a3448', 2);
    // the moon, the far roofs of the city, and boats on the canal
    a.glow(30, 44, -44, 9, 9, .6, '#f0ecff', 0, 0, .785); a.glow(30, 44, -44.02, 9, 9, .5, '#f0ecff');
    for (let i = 0; i < 34; i++) {
      const q = i / 34 * TAU, r = a.rr(52, 66), x = Math.sin(q) * r, z = Math.cos(q) * r, h = a.rr(8, z > 20 ? 14 : 30), w = a.rr(4, 8);
      a.far(x, -12 + h / 2, z, w, h, w, a.pick(walls), 'brick'); a.far(x, -12 + h + 1, z, w * .8, 2, w * .8, '#24203c', 'roof', 0, .785, 0);
      for (let k = 0; k < 3; k++) a.glow(x - Math.sin(q) * (w / 2 + .1), -12 + h * a.rr(.2, .9), z - Math.cos(q) * (w / 2 + .1), .8, 1.1, .8, a.pick(lit));
    }
    for (const [x, z, ry] of [[-22, -14, .5], [6, 17, 1.6], [28, 6, .1]]) { a.box(x, -11.4, z, 3.4, .8, 1.4, '#5a3a2a', 'wood', 0, ry, 0); a.glow(x, -10.3, z, .4, .4, .4, '#ffb45a'); }
    a.box(2.4, -3.2, 5, 1.8, 1.5, .2, '#c87aff', 'cloth', 0, .5, 0);
  }

  return finish({
    id: 'shadow_roofs', name: 'The Lamplit Roofs', line: 'Every shadow here is filed somewhere.', cast: 'railway', style: 'walkways', feel: 'open',
    theme: { sky: ['#0c0c2a', '#43306a'], fog: [48, 140], sun: '#b8c0ff', light: [.74, .72, .96], air: ['#c8b8ff', '#ffd8a0'], abyss: { type: 'water', colors: ['#0a1030', '#161c4a', '#ffc878'] } },
    floorY: -12,
    palette: { top: '#7a5068', side: '#4c3656', under: '#2c2038', trim: '#c8a0b0', pattern: 'roof' },
    skins: {
      attic: { top: '#a06a7c', side: '#5c3c58', under: '#321e34', trim: '#e0b0b0', pattern: 'roof' },
      tar: { top: '#5e5c7c', side: '#403c5c', under: '#252238', trim: '#b0a8d0', pattern: 'stone' },
      tan: { top: '#9a7458', side: '#5c4238', under: '#322420', trim: '#e0c090', pattern: 'wood' },
      square: { top: '#70709a', side: '#48466c', under: '#2a2844', trim: '#c8c0e8', pattern: 'brick' },
      slate: { top: '#6c80a8', side: '#404a6c', under: '#242a44', trim: '#b8c8f0', pattern: 'roof' },
      violet: { top: '#7a5ca4', side: '#48366a', under: '#2a1e40', trim: '#d0a8ff', pattern: 'stone' },
      culvert: { top: '#5a7a72', side: '#38524e', under: '#1e302e', trim: '#a0d0b8', wall: '#476058', pattern: 'brick' },
      plank: { top: '#b08a62', side: '#6a4c34', under: '#3a2a1c', trim: '#e8c890', pattern: 'wood' },
      chimney: { top: '#a8707a', side: '#6a3e50', under: '#3a2230', trim: '#e8b0a0', pattern: 'brick' }
    },
    pieces: docked(pieces),
    flags: ['coo'],
    switches: [sw('coo', 'plate', -25.4, 12, 4.6, 'hold', { need: 1 })],
    volumes: [{ k: 'dark', x: 1.5, y: -4, z: 2, w: 19, h: 5, d: 12, ambient: .5 }],
    lights: [{ at: [-2, -2, 3], r: 6 }, { at: [8, -2, 3], r: 6 }],
    start: [-34.6, 6, 35], exit: [19.6, 12, -3],
    portals: { in: { x: -34.6, y: 6, z: 37.4, yaw: PI }, out: { x: 21.9, y: 12, z: -3, yaw: -PI / 2 } },
    sites: {
      a: site(-14, 6, 22, 16, 14), b: site(22, 10, 24, 16, 12), c: site(14, 16, -14, 18, 16), top: site(-16, 26, -24, 10, 10),
      lm: site(-16, 26, -27.2, 3, 2), hide: site(0, -4, 2, 10, 10), npc: site(-31.2, 6, 31.6), s0: site(-6.3, 6, 21.8), s1: site(4.4, 8, 9.2)
    },
    graph: 'a+b > c > top',
    // every way up to the clock square has its own door (they all open together), and both ways on to the gable
    gates: [gate('g1', 28.1, 10.2, 16.8, PI, ['a', 'b']), gate('g1b', -1.2, 14.7, -21.6, 1.35, ['a', 'b']), gate('g1c', 0, -4, -4.6, 0, ['a', 'b']),
      gate('g1d', 22.6, 11.1, 9.4, .19, ['a', 'b']), gate('g2', 15, 16, -23.2, PI, ['c']), gate('g3', -30.8, 13, -9.2, -2.8, ['c'])],
    zones: [{ x: 0, y: 6, z: -10, r: 6, h: 11, yaw: 'path', dist: 6.6, pitch: .95 }, { x: -1, y: 21, z: -31, r: 7, h: 6, yaw: 'path', pitch: .95 }],
    checkpoints: [[-34, 6, 34], [-14, 6, 22], [22, 10, 24], [14, 16, -14], [-30, 12, 0], [-16, 26, -23], [18, 12, -3], [0, -4, 2], [-41, 4, 16], [6, 8, 7.6]],
    secrets: [[-16, 26, -35.4], [-41, 4, 14.6], [-34, 12, -4]],
    chests: [[3.4, -4, 5.4], [-25.4, 12, -6], [27.6, 10, 19.8], [-16, 26, -36.8]],
    find: { id: 'moth_party', name: 'The Moths’ Skylight', at: [-9.4, 6, 26.4], r: 2, v: 'POSE', p: { at: { x: -9.4, y: 6, z: 26.4 }, seq: [1], label: 'Take the seat quietly' } },
    props: ['weathervanes', 'wash tubs', 'wax-drip jar cart', 'roof cats', 'stovepipe chimneys'],
    mechanic: { id: 'zipline', family: 'zip' },
    art
  });
})();

/* ================================================================================================
   32. THE BRASS ORRERY: balconies round a little sun, and planets you can ride between them
   ================================================================================================ */
const game_orrery = (() => {
  const planet = (id, pts, period, phase, skin, r = 2.6) => ({ k: 'disc', id, x: pts[0][0], y: pts[0][1], z: pts[0][2], r, skin, thick: .5, route: { pts, period, phase, stops: 3.2, loop: false } });
  const gear = (x, y, z, w, d, o) => deck(x, y, z, w, d, { skin: 'brass', ...o });
  const dial = (x, y, z, r, skin) => disc(x, y, z, r, { skin });
  const pieces = [
    dial(0, 0, 36, 5.4, 'brass'),                                               // S brass step
    dial(-26, 4, 16, 8.7, 'moon'),                                              // A moon balcony
    dial(26, 10, 16, 8.7, 'gearwork'),                                          // B gear balcony
    dial(0, 18, -28, 9, 'dial'),                                                // C dial terrace
    dial(0, 26, -4, 6.2, 'sunny'),                                              // T sun cap
    dial(0, 8, 6, 6, 'sunny'),                                                  // O sun core
    dial(-32, 14, -28, 5.8, 'night'),                                           // X telescope
    room(32, -4, -28, 9, 9, 'sw', { skin: 'shed', roof: 'flat' }),              // H comet shed
    ramp([-4.6, 0, 36], [-23.8, 4, 23.8], 3.4),                                       // S-A
    stairs([[4.6, 0, 36], [18, 4, 36], [28, 7, 32], [24.6, 10, 25.4]]),               // S-B
    planet('venus', [[-15.1, 4, 13.8], [-12, 6, 12], [-8.3, 8, 8.2]], 15, 0, 'venus'),        // A-O
    planet('mars', [[8.3, 8, 8.2], [12, 9, 12], [15, 10, 14.8]], 15, 4, 'mars'),          // O-B
    planet('earth', [[-8, 8, 2.8], [-10, 11, -4], [-7, 15, -8], [-3.4, 18, -11]], 24, 0, 'earth'),   // O-C
    gear(-1.5, 18, -15, 15, 4.4),                                                // the porch every way up to the dial meets on
    gear(0, 18, -18.4, 4.4, 3, { skin: 'arm' }),                                 // and the one door from it
    { k: 'disc', id: 'jove', x: 0, y: 10, z: 26, r: 2.5, skin: 'jove', thick: .5, orbit: { cx: 0, cz: 6, r: 20, period: 52, phase: 8 } },
    bridge([-23.8, 4, 8.1], [-22, 4, -11], { sag: 0, skin: 'arm', w: 2.6 }),        // A-C: an arm, then the spiral
    helix(-22, -16, 5, 4, 18, 0, -3.5 * PI, { skin: 'brass', look: 'stairs' }),
    bridge([-17, 18, -16], [-8.4, 18, -15], { sag: 0, skin: 'arm', w: 2.6 }),
    stairs([[26, 10, 7.8], [28, 13, -6], [21, 16, -15], [5.6, 18, -15]]),             // B-C
    stairs([[7.6, 18, -23.4], [15.4, 22, -19], [13, 26, -6.4], [4.2, 26, -7.4]]),                          // C-T
    lift(7.6, 8, 4, 4, 4, [0, 18, -7], { skin: 'arm' }),                          // O-T
    // the lift sets down in a pen of its own behind g3: from the stair head beside it a goblin walked round that gate, and
    // down the stairs to the far side of g2
    { k: 'wall', a: [4.9, 24, -5.4], b: [15.4, 24, -5.4], h: 5, t: .6, skin: 'brass' },
    bridge([-8.6, 18, -30], [-27, 14, -28], { sag: .2, skin: 'arm' }),            // C-X
    zip([-33.5, 14, -23.4], [-29.5, 4, 11], { shortcut: true }),                 // X-A, a wire down
    stairs([[31, 10, 9], [37, 3, -8], [33, -4, -23.5]]),                        // B-H
    lift(25, -4, -28, 5, 5, [-17.6, 22, 12.4], { skin: 'arm', mode: 'call' }),     // H-porch
    zip([0, 26, .5], [3.4, 0, 34], { shortcut: true }),                         // T-S
    // the eclipse lever draws two dark arms across the void
    stairs([[-20.6, 4, 22], [-15, 4, 22], [-4.6, 8, 9.6]], { skin: 'dark', when: { flag: 'eclipse', on: true } }),
    bridge([4.6, 8, 9.6], [18.9, 10, 20.2], { sag: 0, skin: 'dark', when: { flag: 'eclipse', on: true } }),
    // behind the sun, under the cap
    bridge([0, 8, 1], [0, 8, -5], { sag: 0, skin: 'arm', w: 2.6 }), gear(0, 8, -7.4, 5, 5, { skin: 'night' }),
    // the moon ledge only the great planet reaches
    gear(-24.6, 10, 6, 4.4, 5, { skin: 'moon' }),
    // a star locker that opens for a friend
    { k: 'room', x: 36, y: 10, z: 19, w: 6, d: 6, h: 3.6, roof: 'dome', skin: 'night', doors: [{ side: 'w', w: 2.4, h: 2.8, when: { flag: 'locker' } }] },

    hid(-33.8, 4, 14, 1, 2.6, 1), hid(33.8, 10, 14, 1, 2.6, 1), hid(-7.8, 18, -30, 1.4, 3.4, 1.4), hid(-35.6, 14, -31.6, 2, 2.4, 2)
  ];

  function art(a) {
    const BR = '#c89a4a', BR2 = '#8a6a2a', GOLD = '#ffd66a', ST = '#98a0c0';
    // the little sun, and the rings that turn about it
    const sun = a.group(0, 17, -3, (b, l) => {
      l.box(0, 0, 0, 6.4, 6.4, 6.4, '#ffb830'); l.box(0, 0, 0, 8.2, 4.2, 4.2, '#ffc838'); l.box(0, 0, 0, 4.2, 8.2, 4.2, '#ffc838'); l.box(0, 0, 0, 4.2, 4.2, 8.2, '#ffc838');
      l.box(0, 0, 0, 5.6, 5.6, 5.6, '#ffe878', 'plain', .785, .785, 0);
      for (let k = 0; k < 14; k++) { const q = k / 14 * TAU; l.box(Math.sin(q) * 4.9, Math.cos(q) * 4.9, 0, .5, 1.4, .5, k % 2 ? '#ff8a2a' : '#ffd23a', 'plain', 0, 0, -q); }
    });
    a.anim((dt, t) => { sun.rotation.y = t * .18; const k = 1 + Math.sin(t * 2.1) * .025; sun.scale.setScalar(k); });
    [[6.8, .5, .3, .25], [7.9, -.7, .9, -.18], [9, 1.25, -.4, .12]].forEach(([r, tx, tz, sp], n) => {
      const ring = a.group(0, 17, -3, (b, l) => { for (let i = 0; i < 40; i++) { const q = i / 40 * TAU; b.box(Math.sin(q) * r, 0, Math.cos(q) * r, r * TAU / 40 + .05, .26, .26, n % 2 ? ST : BR, 'metal', 0, q, 0); if (i % 10 === 0) l.box(Math.sin(q) * r, 0, Math.cos(q) * r, .55, .55, .55, ['#ff8a6a', '#8ad8ff', '#c8a8ff'][n], 'plain', q, q, 0); } });
      ring.rotation.order = 'ZXY';
      a.anim((dt, t) => { ring.rotation.set(tx, t * sp, tz); });
    });
    a.sparkle(0, 17, -3, 6, ['#ffd23a', '#ff8a2a', '#fff6c8'], 14, .4);
    // the great axle and the brass arms that carry each balcony, all kept under the floors
    drum(a, 0, -12, 4.4, 6, 1.6, BR2, 'metal'); drum(a, 0, 4.4, 6.6, 6, 2.8, BR, 'metal'); for (const y of [-6, -1, 3]) drum(a, 0, y, y + .6, 6, 2.2, BR, 'metal');
    drum(a, 0, -12, 23.4, -12.8, 1.1, BR2, 'metal'); drum(a, 0, 23.4, 24.8, -12.8, 2, BR, 'metal'); beam(a, [0, 24.6, -12.8], [0, 24.8, -6], 1, BR, 'metal');
    for (const [x, y, z] of [[-26, 4, 16], [26, 10, 16], [0, 18, -28], [-32, 14, -28], [32, -4, -28], [0, 0, 36]]) {
      beam(a, [0, -5, 6], [x, y - 2.6, z], 1, BR2, 'metal'); drum(a, x, y - 3.6, y - .6, z, 1.5, BR, 'metal'); drum(a, x, y - 4.8, y - 3.6, z, .7, BR2, 'metal');
    }
    // gears that really turn, under the gear balcony and the dial
    const cog = (x, y, z, r, c, sp) => { const g = a.group(x, y, z, b => { for (let k = 0; k < 6; k++) b.box(0, k * .004, 0, r * .52, .7, r * 2, c, 'metal', 0, k * PI / 6, 0); for (let k = 0; k < 14; k++) { const q = k / 14 * TAU; b.box(Math.sin(q) * r * 1.06, 0, Math.cos(q) * r * 1.06, r * .22, .6, r * .24, c, 'metal', 0, q, 0); } b.box(0, .5, 0, r * .5, .4, r * .5, GOLD, 'metal', 0, .785, 0); }); a.anim((dt, t) => { g.rotation.y = t * sp; }); };
    cog(32, 6.4, 22, 4.6, BR, .3); cog(24, 5, 10, 3, ST, -.46); cog(-7, 13.6, -33, 4.4, BR2, .22); cog(6, 12, -30, 3, BR, -.34);
    // moon balcony: craters and a crescent; dial terrace: the clock face on the floor
    for (const [x, z, r] of [[-30, 20, 1.3], [-22, 12, .9], [-31, 12.6, .7], [-21, 21, .6]]) for (let k = 0; k < 10; k++) { const q = k / 10 * TAU; paint(a, x + Math.sin(q) * r, 4, z + Math.cos(q) * r, r * .66, .16, '#6c6a80', q); }
    for (let i = 0; i < 40; i++) { const q = i / 40 * TAU; paint(a, Math.sin(q) * 6.2, 18, -28 + Math.cos(q) * 6.2, 1, .2, GOLD, q); }
    for (let i = 0; i < 72; i++) { const q = i / 72 * TAU; paint(a, Math.sin(q) * 8.3, 18.006, -28 + Math.cos(q) * 8.3, .5, .16, '#c8a850', q); }
    const stars = [[-4.6, -1.6], [-2.4, -3.8], [.2, -2.2], [2.8, -4.2], [4.4, -1.2], [2.2, 1.4], [-.8, .6], [-3.4, 3], [1, 4.2], [4, 3.4]];
    stars.forEach(([x, z], i) => { if (i) { const [px, pz] = stars[i - 1]; paint(a, (x + px) / 2, 18.008, -28 + (z + pz) / 2, .08, Math.hypot(x - px, z - pz), '#8a9ae0', Math.atan2(x - px, z - pz)); } paint(a, x, 18.012, -28 + z, .55, .55, '#fff6d8', .785); paint(a, x, 18.016, -28 + z, .8, .14, GOLD); paint(a, x, 18.02, -28 + z, .14, .8, GOLD); });
    // the orbits engraved on the two great balconies
    for (const [cx, y, c] of [[-26, 4, '#6c6a84'], [26, 10, '#c8a850']]) for (const r of [7.4, 4.6]) for (let i = 0; i < 48; i++) { const q = i / 48 * TAU; paint(a, cx + Math.sin(q) * r, y + .002, 16 + Math.cos(q) * r, r * TAU / 48 * .8, .14, c, q); }
    // THE WINDING KEY, run down one turn short: two great brass loops on a shaft, creeping round behind the terrace
    drum(a, 0, -12, 26, -42, 1.5, BR2, 'metal'); for (const y of [2, 12, 22]) drum(a, 0, y, y + .8, -42, 2.1, BR, 'metal'); drum(a, 0, 25, 27.4, -42, 2.4, BR, 'metal');
    const key = a.group(0, 27, -42, (b, l) => {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 18; k++) { const q = k / 18 * TAU; b.box(s * 6 + Math.sin(q) * 5.2, 6 + Math.cos(q) * 5.2, 0, 2.1, 1.7, 1.7, k % 2 ? BR : GOLD, 'metal', 0, 0, -q); }
        b.box(s * 2.4, 3, 0, 4.4, 1.8, 1.4, BR, 'metal', 0, 0, s * .62);
      }
      b.box(0, 1.6, 0, 3, 4, 2, BR, 'metal'); l.box(0, 2.6, 1.1, 1.4, 1.4, .3, '#8ad8ff', 'plain', 0, 0, .785);
    });
    a.anim((dt, t) => { const q = (t % 4) / 4; key.rotation.y = Math.sin(Math.floor(t / 4) * .5 + Math.min(1, q * 5) * .5) * .6; });
    // under each dial the thing that names it: cog teeth on the gear balcony, rays round the sun cap, scallops on the moon
    for (let k = 0; k < 22; k++) { const q = k / 22 * TAU; a.box(26 + Math.sin(q) * 9.3, 9.3, 16 + Math.cos(q) * 9.3, 1.4, .8, 1.5, k % 2 ? ST : '#b0b0c4', 'metal', 0, q, 0); }
    for (let k = 0; k < 16; k++) { const q = k / 16 * TAU, L = k % 2 ? 1.6 : 2.8; a.box(Math.sin(q) * (6.3 + L / 2), 25.3, -4 + Math.cos(q) * (6.3 + L / 2), .6, .3, L, k % 2 ? '#ff8a2a' : GOLD, 'metal', 0, q, 0); }
    // a crescent moon as tall as a house, hung beside the moon balcony, with a sleepy eye and a nightcap star
    for (let gx = -7; gx <= 7; gx++) for (let gy = -8; gy <= 8; gy++) {
      const x = gx * .8, y = gy * .8;
      if (Math.hypot(x, y) > 6.2 || Math.hypot(x - 3, y - 1) < 5.2) continue;
      a.glow(-38.6 + x, 9 + y, 8 + ((gx + gy) & 1) * .04, .82, .82, 1, (gx * 3 + gy * 5) % 7 === 0 ? '#e8d890' : '#fff0b0');
    }
    a.box(-42.4, 10.6, 8.6, 1.1, .26, .1, '#5a4a2a'); a.box(-42.7, 10.2, 8.6, .2, .5, .1, '#5a4a2a');
    a.box(-38.4, 24, 8, .14, 18, .14, BR2, 'metal');
    // the telescope on its own balcony
    drum(a, -35.6, 14, 15.4, -31.6, .9, BR2, 'metal');
    beam(a, [-34, 15.4, -30], [-40, 21, -36], 1.5, BR, 'metal'); beam(a, [-40, 21, -36], [-42.6, 23.4, -38.6], 2, ST, 'metal'); a.glow(-42.9, 23.7, -38.9, 1.4, 1.4, .3, '#8ad8ff', -.5, .785, 0);
    // planet globes standing on the balconies, and more drifting far out
    for (const [x, y, z, c] of [[-33.8, 4, 14, '#d8884a'], [33.8, 10, 14, '#6a8ad8'], [-7.8, 18, -30, '#c85a8a']]) { drum(a, x, y, y + .9, z, .5, BR2, 'metal'); blob(a, x, y + 1.9, z, .8, c, 'stone', .5); for (let k = 0; k < 16; k++) { const q = k / 16 * TAU; a.box(x + Math.sin(q) * 1.25, y + 1.9 + Math.sin(q) * .3, z + Math.cos(q) * 1.25, .5, .1, .1, GOLD, 'metal', 0, q, 0); } }
    for (const [x, y, z, r, c, ringed] of [[-40, 26, 22, 3, '#c8704a', 1], [40, 30, -12, 4, '#8a6ac8', 1], [36, -2, 34, 2.4, '#4a9ab8', 0], [-26, 34, -40, 2, '#e8c070', 0], [20, 38, -44, 1.4, '#e8e0ff', 0]]) {
      blob(a, x, y, z, r, c, 'stone', .6); a.box(x, y + r * .3, z, r * 2.05, r * .25, r * .98, '#f0d8c0', 'stone', 0, .6, 0);
      if (ringed) for (let k = 0; k < 30; k++) { const q = k / 30 * TAU; a.box(x + Math.sin(q) * r * 1.8, y + Math.sin(q) * r * .5, z + Math.cos(q) * r * 1.8, r * .4, .14, .3, GOLD, 'metal', 0, q, 0); }
      beam(a, [x, y - r, z], [x, -12, z], .24, BR2, 'metal');
    }
    // faces for the riding planets are their colours; marks show where each one docks
    for (const [x, y, z, c, ry] of [[-19.6, 4, 14, '#ffc868', 0], [-5, 8, 8, '#ffc868', .5], [5, 8, 8, '#ff8a6a', -.5], [19.6, 10, 15, '#ff8a6a', 0], [-4.4, 8, 3, '#8ad8ff', 0], [-6, 18, -21.6, '#8ad8ff', PI / 2], [19.6, 10, 12, '#a8e0ff', 0]]) for (const s of [-1, 1]) paint(a, x, y, z + s * .7, .9, .2, c, ry + s * .5);
    // star tiles for the shooting star, and rugs with charts
    for (const [x, z] of [[-31, 14], [-24, 11], [-27, 21]]) { paint(a, x, 4, z, 1.5, 1.5, '#3a3470'); paint(a, x, 4.008, z, .9, .2, GOLD); paint(a, x, 4.012, z, .2, .9, GOLD); paint(a, x, 4.016, z, .6, .14, GOLD, .785); paint(a, x, 4.02, z, .6, .14, GOLD, -.785); }
    for (const [x, y, z, w, d] of [[0, 0, 36, 6, 5], [26, 10, 16, 6, 5], [32, -4, -28, 5, 5]]) { paint(a, x, y, z, w, d, '#2a2860'); paint(a, x, y + .004, z, w - .6, d - .6, '#3a3478'); for (let i = 0; i < 9; i++) paint(a, x + a.rr(-w / 2 + .6, w / 2 - .6), y + .008, z + a.rr(-d / 2 + .6, d / 2 - .6), .2, .2, i % 3 ? '#fff6d8' : GOLD, .785); }
    // crank handles and the comet shed's kettle
    for (const [x, y, z] of [[4.2, 26, -.4], [-4.2, 26, -.4], [-4.2, 26, -7.6]]) { drum(a, x, y, y + .7, z, .2, BR2, 'metal'); a.box(x, y + .85, z, .9, .18, .18, GOLD, 'metal', 0, .6, 0); }
    a.box(34.6, -3.2, -30.6, 1.8, 1.4, 1.8, '#4a4458', 'metal'); a.box(34.6, -2.4, -30.6, 2, .2, 2, '#6a6478', 'metal'); a.smoke(34.6, -1.8, -30.6, ['#ffd0a0', '#c8a0ff'], 1.6);
    // lamps
    for (const [x, y, z, c] of [[-3.8, 0, 39.6, GOLD], [3.8, 0, 39.6, GOLD], [-32, 4, 21.8, '#c8d8ff'], [32, 10, 21.8, GOLD], [-6.2, 18, -21.8, GOLD], [6.2, 18, -34.2, GOLD], [-35.8, 14, -24.2, '#8ad8ff'], [-3.9, 8, 10, '#ff8a2a'], [3.9, 8, 2, '#ff8a2a'], [-31, 4, 9, '#c8d8ff'], [36, -4, -24, GOLD]]) lamp(a, x, y, z, c, '#5a4a2a', 1.4);
    // a slow comet, and the stars close enough to touch
    const comet = a.group(0, 34, 0, (b, l) => { l.box(0, 0, 0, 1.6, 1.6, 1.6, '#fff6d8', 'plain', .785, .785, 0); for (let k = 1; k < 9; k++) l.box(-k * 1.1, k * .14, 0, 1.3 - k * .13, 1.1 - k * .11, 1.1 - k * .11, k % 2 ? '#ffc868' : '#ff8a6a', 'plain', k, k, 0); });
    a.anim((dt, t) => { const q = t * .16; comet.position.set(Math.sin(q) * 34, 34 + Math.sin(q * 2) * 4, Math.cos(q) * 30 - 6); comet.rotation.y = q; });
    for (let i = 0; i < 70; i++) { const q = a.R() * TAU, r = a.rr(46, 62); a.glow(Math.sin(q) * r, a.rr(-8, 44), Math.cos(q) * r, .34, .34, .34, i % 4 ? '#ffffff' : '#ffd66a', q, q, .785); }
  }

  return finish({
    id: 'game_orrery', name: 'The Brass Orrery', line: 'It has been one minute to for years.', cast: 'moon', style: 'walkways', feel: 'open',
    theme: { sky: ['#06061c', '#2c2a68'], fog: [56, 170], sun: '#ffe8b0', light: [.86, .82, .94], air: ['#c8c6d8', '#ffe8a0'], abyss: { type: 'stars', colors: ['#05051a', '#1c1454', '#ffe8a0'] } },
    floorY: -12,
    palette: { top: '#b8904a', side: '#7a5a28', under: '#463214', trim: '#ffe08a', pattern: 'metal' },
    skins: {
      brass: { top: '#b88e44', side: '#765624', under: '#443012', trim: '#ffe08a', pattern: 'metal' },
      moon: { top: '#b4b0c8', side: '#6c6a84', under: '#3e3c54', trim: '#f0eeff', pattern: 'stone' },
      gearwork: { top: '#8a8a9c', side: '#54526a', under: '#302e42', trim: '#e8c060', pattern: 'metal' },
      dial: { top: '#5a548c', side: '#383462', under: '#201e40', trim: '#ffd66a', pattern: 'stone' },
      sunny: { top: '#e0a840', side: '#a86a20', under: '#6a400e', trim: '#fff2a8', pattern: 'metal' },
      night: { top: '#4a5a94', side: '#2e3866', under: '#1a2044', trim: '#a8c8ff', pattern: 'stone' },
      shed: { top: '#8a5a4a', side: '#5a3a34', under: '#321f1c', trim: '#f0b080', wall: '#6e4a44', pattern: 'wood' },
      arm: { top: '#d0a854', side: '#8a6a2a', under: '#52400e', trim: '#fff0b0', pattern: 'metal' },
      venus: { top: '#e8b060', side: '#a86a30', under: '#6a401a', trim: '#ffe8a8', pattern: 'sand' },
      mars: { top: '#c0604a', side: '#7a3628', under: '#46201a', trim: '#ffb884', pattern: 'sand' },
      earth: { top: '#5aa86a', side: '#2e6a9a', under: '#1a3a60', trim: '#d8f4ff', pattern: 'leaf' },
      jove: { top: '#c89a7a', side: '#8a5a4a', under: '#52322a', trim: '#ffe0c0', pattern: 'sand' },
      dark: { top: '#4a2a78', side: '#2a1650', under: '#180a34', trim: '#c890ff', pattern: 'cloth' }
    },
    pieces: docked(pieces),
    flags: ['eclipse', 'locker'],
    switches: [sw('eclipse', 'lever', 31.4, 10, 20.6, 'toggle'), sw('locker', 'plate', 20.6, 10, 10.8, 'hold', { need: 1 })],
    volumes: [],
    start: [0, 0, 35.4], exit: [-32, 14, -29],
    portals: { in: { x: 0, y: 0, z: 38.2, yaw: PI }, out: { x: -32, y: 14, z: -31.6, yaw: 0 } },
    sites: {
      a: site(-26, 4, 16, 14, 14), b: site(26, 10, 16, 14, 14), c: site(0, 18, -28, 18, 14), top: site(0, 26, -4, 10, 10),
      lm: site(0, 8, 3, 3, 3), hide: site(32, -4, -28, 9, 9), npc: site(3, 0, 33.8), s0: site(4.4, 8, 8), s1: site(19.6, 10, 15)
    },
    graph: 'a+b > c > top',
    gates: [gate('g1', 0, 18, -18.2, 0, ['a', 'b'], { w: 4.4 }), gate('g2', 9.9, 19.1, -22.1, 1.06, ['c']), gate('g3', 4.9, 26, -3, PI / 2, ['c'], { w: 4.6 })],
    zones: [{ x: -22, y: 11, z: -16, r: 7, h: 9, yaw: 'path', pitch: .95 }, { x: 0, y: 8, z: -5, r: 4.5, pitch: .45, dist: 5 }],
    checkpoints: [[0, 0, 36], [-26, 4, 16], [26, 10, 16], [0, 18, -28], [0, 26, -4], [0, 8, 6], [-32, 14, -26], [32, -4, -28]],
    secrets: [[0, 8, -7.4], [-24.6, 10, 6], [36.4, 10, 19]],
    chests: [[-1.4, 8, -8.4], [-25.6, 10, 4.6], [34.6, -4, -25.6], [38, 10, 19]],
    find: { id: 'shooting_star', name: 'The Shooting Star', at: [-27, 4, 16], r: 2, v: 'HOLD', p: { at: { x: -27, y: 4, z: 16 }, pads: [{ x: -31, y: 4, z: 14 }, { x: -24, y: 4, z: 11 }, { x: -27, y: 4, z: 21 }], label: 'Light the star tiles' } },
    props: ['planet globes', 'ring rails', 'sun lens dial', 'crank handles', 'star-chart rugs'],
    mechanic: { id: 'orbit', family: 'orbit sweep' },
    art
  });
})();

/* ================================================================================================
   42. THE WALKING MOUNTAIN: one great stone walker, knee meadows to horn, and everything is his body
   ================================================================================================ */
const titanwalk = (() => {
  const rect = (x0, z0, x1, z1, rough = 0) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0], rough });
  const raise = (x0, z0, x1, z1, y) => ({ op: 'raise', shape: rect(x0, z0, x1, z1), y });
  const trail = (pts, w, skin = 'path') => ({ op: 'trail', pts, w, skin });
  const paintOp = (x0, z0, x1, z1, o) => ({ op: 'paint', shape: rect(x0, z0, x1, z1), ...o });
  const tilt = (x, y, z, w, d, phase) => deck(x, y, z, w, d, { skin: 'saddle', tilt: { by: 'time', period: 7, max: .15, axis: 'x', phase } });
  // open air round him: the box, keyholed round the shore of his knees
  const SHORE = [[-40, -40], [-30, -44], [-18, -40], [-6, -43], [6, -41], [16, -45], [32, -45], [42, -40], [45, -28], [43, -16], [45, -2], [42, 8], [44, 22], [40, 36], [30, 43], [18, 41], [8, 44], [-6, 40], [-14, 44], [-28, 45], [-44, 44], [-45, 30], [-38, 24], [-45, 14], [-45, 0], [-40, -10], [-44, -24], [-40, -40]];
  const sway = { amp: .55, period: 7 };
  const SKY = [{ poly: [[-46, -46], [46, -46], [46, 46], [-46, 46], [-46, -46], ...SHORE] }];

  const land = {
    cell: 1, box: [-45, -45, 45, 45], base: -12, y: 0, seed: 17, skin: 'moss', rock: 'rock',
    bands: [{ above: 21, skin: 'frost' }, { above: 31, skin: 'crown' }],
    ops: [
      // his hip, his shoulders, the ridge the goats keep, and his head
      raise(-34, -4, -14, 16, 6),
      raise(4, 4, 28, 23, 14),
      raise(-8, -28, 14, -7, 22),
      raise(27, -13, 40, 2, 18),
      raise(16, -38, 30, -26, 32), raise(20, -44, 27, -38, 32),
      raise(-39, -39, -22, -22, 22),                                            // the curl of his ear
      raise(-42, 31, -32, 41, 4),                                               // the root of his tail
      // his spine: rough stone shouldering up between hip and frost, not for walking on
      { op: 'mount', at: [-20, -12], r: 6, y: 17, r1: 2, rough: .4 },
      { op: 'mount', at: [-2, -36], r: 7, y: 31, r1: 1.5, rough: .4 },
      // goat paths worn into his flanks
      trail([[-27, 0, 29], [-32, 3, 21], [-26, 6, 14]], 4.6),
      trail([[-25, 0, 40], [-34, 4, 37]], 4.6),
      trail([[22, 0, 36], [34, 5, 31], [34, 10, 19], [26, 14, 15]], 4.6),
      trail([[-28, 6, -2], [-34, 10, -13], [-30, 14, -25]], 4.6),
      trail([[-25, 14, -30], [-17, 18, -27], [-7, 22, -23]], 4.4),
      trail([[23.6, 14, 4.8], [33, 18, 1]], 4.4),
      // the two ways onto his head
      trail([[12, 22, -12], [21, 25.5, -12.5], [26, 29, -19], [22.5, 32, -27]], 4.4),
      trail([[35, 18, -11], [40, 23, -22], [37, 28, -33], [29, 32, -33]], 4.4),
      // the rope-walk notch between hip and shoulder: two knife edges and a saddle that rocks
      trail([[-15, 6, 8], [-7.4, 10, 4.4]], 3, 'rock'),
      trail([[-1.6, 10, 4.8], [5, 14, 12]], 3, 'rock'),
      // the low door under the goat path
      { op: 'cave', pts: [[-13, 0, -19], [-13, 0, -34]], w: 4.4, h: 5.2, rough: .2, skin: 'ear' },
      // inside his ear
      { op: 'cave', shape: rect(-36, -36, -25, -25), y: 14, h: 5.6, dome: 1.2, rough: .3, skin: 'ear' },
      paintOp(-34, -4, -14, 16, { skin: 'moss', y: 6 }), paintOp(4, 4, 28, 23, { skin: 'village', y: 14 }),
      { op: 'paint', shape: { at: [-24, 8], r: 5, rough: .8 }, skin: 'trodden', y: 6 },
      { op: 'void', shape: SKY[0] }
    ]
  };

  const pieces = [
    tilt(-4.5, 10, 4.6, 5, 5, 0),                                                 // the saddle that rocks as he walks
    tilt(33.6, 18, -5, 3.6, 5, 3.5),                                              // and one up on the goat ridge
    // the rope walk over the drop, shoulder to shoulder
    bridge([18.4, 14, 6.6], [11, 22, -7], { sag: .1, skin: 'rope', sway }),
    // his beard: moss ropes down the face of the shoulder, and a shorter one on the hip
    { k: 'climb', a: [9, 23], b: [13.4, 23], y0: 0, y1: 14, yaw: 0, style: 'vine', shortcut: true },
    { k: 'climb', a: [-21, 16], b: [-17.6, 16], y0: 0, y1: 6, yaw: 0, style: 'vine' },
    // the pack mule, who knows the steep way up to the village and will not be hurried
    { k: 'lift', x: -9, y: 0, z: 31, w: 3.4, d: 3.4, pts: [[-6, 3, 29], [-1, 9, 27], [3, 14.2, 22], [6, 14, 20]], look: 'creature', color: '#a8784a', saddle: '#c8483a', speed: 4.5, shortcut: true },
    // steam blowing from the pores of the hip
    { k: 'pad', x: -19, y: 6, z: -1, to: [-4, 22, -10], kind: 'geyser', r: 1.3, every: 5, phase: 0, h: 6 },
    zip([29.4, 32, -26.6], [24.6, 14, 10.5], { shortcut: true }),                            // head to the village
    zip([16.8, 32, -31], [-3, 22, -22], { shortcut: true }),                        // head to the frost
    zip([-3.5, 22, -7.4], [-25.5, 0, 31.5], { shortcut: true, speed: 14 }),               // the long slide home
    zip([4.6, 14, 15.6], [-27, 0, 32], { shortcut: true }),                          // village to the knee
    // behind the crown
    // the pocket in his beard, over a swinging rope
    bridge([-33.4, 6, 8], [-40, 6, 8], { sag: .3, skin: 'rope', sway: { amp: .6, period: 7 } }), deck(-42, 6, 8, 5, 6, { skin: 'saddle' }),
    // the goatherd's store, open to whoever has a friend on the bell. Both huts stand a pace in from the cliff: flush with
    // the lip, a roll could wedge a goblin between the back wall and the drop
    { k: 'room', x: 36.5, y: 18, z: -2.2, w: 4.4, d: 5.4, h: 3.6, roof: 'gable', skin: 'hut', doors: [{ side: 'w', w: 2.4, h: 2.8, when: { flag: 'goat' } }] },
    // a stilt hut you can walk into, on the village's back porch
    room(24.9, 14, 10.8, 4, 5.6, 'w', { skin: 'hut', roof: 'gable', h: 3.6 }),

    hid(22, 14, 20, 1.4, 2.6, 1.4), hid(7, 14, 19, 1.6, 2.6, 1.6), hid(-30.8, 6, 12.8, 1.8, 3, 1.8), hid(-5, 22, -25, 1.6, 3.4, 1.6),
    hid(28.6, 32, -36.6, 1.4, 4, 1.4), hid(-17.5, 0, 21, 6, 3.4, 3), hid(-2.5, 0, -.2, 11, 3.4, 3.6)       // and fallen chips of him
  ];

  function art(a) {
    const R1 = '#8a8478', R2 = '#7a7468', R3 = '#9a9488', MOSS = '#5a9a48', LEAF = '#4a9444';
    const rock = (x, y, z, w, h, d, ry = 0) => a.box(x, y, z, w, h, d, a.pick([R1, R2, R3]), 'stone', 0, ry, 0);
    const tree = (x, y, z, s) => { a.box(x, y + s * .7, z, s * .28, s * 1.4, s * .28, '#6a4828', 'bark'); a.box(x, y + s * 1.7, z, s * 1.2, s * .8, s * 1.2, LEAF, 'leaf', 0, a.R(), 0); a.box(x, y + s * 2.4, z, s * .7, s * .7, s * .7, '#5aa84a', 'leaf', 0, a.R(), 0); };
    // moss hanging in beards from the lips of his cliffs, and boulders lodged in their faces
    const fringe = (x0, z0, x1, z1, y, nx, nz) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 1.3), ry = Math.atan2(nx, nz);
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n, x = x0 + (x1 - x0) * u + nx * .08, z = z0 + (z1 - z0) * u + nz * .08, len = a.rr(.6, 3.4) * (i % 3 ? 1 : .5);
        a.box(x, y - .2 - len / 2, z, a.rr(.4, 1), len, .14, a.pick([MOSS, LEAF, '#6aa850', '#8a8a4a']), 'leaf', 0, ry, 0);
        if (i % 4 === 1) rock(x, y - a.rr(2.5, Math.max(3, y - 1)), z, a.rr(1, 2), a.rr(.8, 1.6), .7, ry);
      }
    };
    fringe(-34, 16, -23, 16, 6, 0, 1); fringe(-34, -4, -34, 4, 6, -1, 0); fringe(-34, 12, -34, 16, 6, -1, 0);
    fringe(4, 23, 8.6, 23, 14, 0, 1); fringe(14, 23, 28, 23, 14, 0, 1); fringe(4, 4, 4, 23, 14, -1, 0); fringe(28, 17, 28, 23, 14, 1, 0);
    fringe(-8, -28, -8, -23, 22, -1, 0); fringe(-8, -18, -8, -7, 22, -1, 0); fringe(14, -7, 14, -7.2, 22, 1, 0);
    fringe(27, 2, 30, 2, 18, 0, 1); fringe(40, -13, 40, 2, 18, 1, 0); fringe(16, -38, 16, -26, 32, -1, 0); fringe(-39, -22, -36, -22, 22, 0, 1); fringe(-22, -39, -22, -33, 22, 1, 0);
    // THE FACE, filling the whole cliff of his breast above the notch, so that the rope walk from hip to
    // shoulder is taken under his eye: heavy mossed brows, sleepy lit eyes, a nose like a buttress, and a beard
    // that pours down to the grass
    const FX = 2.4, FZ = -7;
    for (let y = 8.6; y < 21.6; y += 1.3) for (let x = -6.6; x < 11.6; x += 1.9) if (Math.hypot((x - FX) / 9.4, (y - 15.4) / 7.2) < 1) a.box(x + ((y * 7) % 1) * .4, y, FZ + .02 + ((x * 3 + y) % 1) * .06, 1.86, 1.26, .12, a.pick(['#c4bcac', '#b8b0a0', '#ccc4b4']), 'stone');
    a.box(FX, 20, FZ + .6, 14.6, 1.6, 1.4, R2, 'stone'); a.box(FX, 21.05, FZ + .6, 15, .6, 1.6, MOSS, 'leaf');
    for (const s of [-1, 1]) {
      a.box(FX + s * 3.8, 17.8, FZ + .14, 4.6, 2.8, .3, '#2a2418');
      const eye = a.group(FX + s * 3.8, 17.6, FZ + .36, (b, l) => { l.box(0, 0, 0, 3.2, 1.8, .12, '#ffd86a'); l.box(0, 0, .08, .9, 1.6, .06, '#c8701a'); });
      a.anim((dt, t) => { eye.scale.y = (t % 9) < .35 ? .1 : .7 + Math.sin(t * .4) * .2; });
      a.box(FX + s * 3.8, 19.1, FZ + .4, 5, .6, .7, R3, 'stone', 0, 0, s * -.12);
      a.box(FX + s * 8.6, 15, FZ + .3, 2, 6, .8, R2, 'stone', 0, 0, s * .15);
    }
    a.box(FX, 14.8, FZ + .8, 3.4, 5.2, 1.8, R2, 'stone'); a.box(FX, 12.8, FZ + 1.2, 5, 1.8, 1.6, R1, 'stone');
    a.box(FX, 10.6, FZ + .25, 9.4, 1.4, .4, '#2a2418');
    for (let i = 0; i < 30; i++) { const x = FX - 7 + (i % 15) * 1.0, len = 5 + ((i * 7) % 6) * .9; a.box(x + a.rr(-.2, .2), 9.8 - len / 2, FZ + (i > 14 ? .25 : .65), .9, len, .4, i % 3 ? '#6a8a4a' : '#8a7a52', i % 3 ? 'leaf' : 'bark', 0, 0, a.rr(-.08, .08)); }
    // the wood on top and the great horn
    for (const [x, y, z, s] of [[17, 32, -37, 2.2], [29, 32, -30, 1.3], [17.4, 32, -33.6, 1.5], [21, 32, -43, 1.7], [26, 32, -43, 1.3]]) tree(x, y, z, s);
    let hx = 31, hy = 31, hz = -37.4;
    for (let i = 0; i < 9; i++) { const r = 3.2 - i * .3; a.box(hx, hy, hz, r, 2.6, r, i % 2 ? '#e8dcc0' : '#d0c0a0', 'bone', 0, i * .2, -.55 + i * .07); hx += 1.25 - i * .09; hy += 1.7 + i * .06; }
    drum(a, 28.6, 32, 36, -36.6, .55, '#c8a868', 'bone'); a.box(28.6, 36.4, -36.6, 1.7, 1, 1.7, '#e8c060', 'metal');
    const horn = a.group(28.6, 37.6, -36.6, (b, l) => { for (let k = 0; k < 2; k++) l.box(0, 0, 0, 1.6 + k, .12, 1.6 + k, '#fff2a8', 'plain', 0, k * .785, 0); });
    a.anim((dt, t) => { const q = t % 7; horn.visible = q > 5.8; const k = 1 + Math.max(0, q - 5.8) * 1.5; horn.scale.set(k, 1, k); });
    // horns of rock crowning his spine, and the little horn behind the frost
    for (let i = 0; i < 5; i++) drum(a, -2 + i * .3, 29.6 + i * 1.8, 32 + i * 1.8, -36, 1.9 - i * .35, i % 2 ? '#e8dcc0' : '#d0c0a0', 'bone');
    for (let i = 0; i < 4; i++) drum(a, -20 + i * .2, 15.6 + i * 1.5, 17.4 + i * 1.5, -12, 1.9 - i * .42, R3, 'stone', i);
    // the ear: a great curl of stone round the cave, and drops inside it
    for (let i = 0; i < 14; i++) { const q = -.3 + i / 13 * 3.75; a.box(-31 + Math.cos(q) * 8, 21 + Math.sin(q) * 6.4, -22.4, 2.8, 2.8, 1.6, i % 2 ? '#c8a898' : '#b09084', 'stone', 0, 0, q); }
    for (const [x, z, c] of [[-35, -35, '#8ae8ff'], [-26.4, -34.6, '#c8ff8a'], [-34.6, -26.6, '#ffb8e0']]) { a.glow(x, 14.6, z, .5, 1.2, .5, c, 0, .785, 0); a.glow(x + .5, 14.3, z + .3, .3, .6, .3, c, 0, .4, 0); a.sparkle(x, 15.4, z, .9, [c, '#ffffff'], .5, .2); }
    lamp(a, -24, 14, -34, '#ffb47a', '#6a4828', 1.4);
    // HIS LEGS, stepping every seven seconds far below in the cloud, and the arms swinging at his sides
    for (const [x, z, ph] of [[-46, 40, 0], [46, 38, 3.5], [46, -44, 0], [-46, -36, 3.5]]) {
      const leg = a.group(x, -12, z, b => { b.box(0, 2, 0, 9, 12, 9, R2, 'stone'); b.box(0, -6, 1.4, 11, 5, 12, R1, 'crack'); b.box(0, 7, 4.6, 5, 4, 1, MOSS, 'leaf'); });
      a.anim((dt, t) => { const q = (((t + ph) % 7) + 7) % 7, u = q < 1.2 ? Math.sin(q / 1.2 * PI) : 0; leg.position.y = -12 + u * 3; leg.position.z = z + (q < 1.2 ? Math.cos(q / 1.2 * PI) * .9 : -.9); });
    }
    for (const [x, z, s] of [[-49, -12, -1], [49, 18, 1]]) {
      const arm = a.group(x, 6, z, b => { b.box(0, -6, 0, 5, 14, 6, R2, 'stone', 0, 0, s * .2); b.box(s * 2, -16, 0, 7, 8, 8, R1, 'crack'); b.box(0, 1.6, 0, 6, 2, 7, MOSS, 'leaf'); });
      a.anim((dt, t) => { arm.rotation.x = Math.sin(t * PI * 2 / 14 + (s > 0 ? PI : 0)) * .16; });
    }
    // the village: stilt huts, goat pens, haystacks, the well-worn square
    const hutBox = (x, y, z, w, c) => { a.box(x, y + 1.4, z, w, 2.8, w, c, 'wood'); a.box(x, y + 3.1, z, w + .7, .7, w + .7, '#c85a3a', 'roof'); a.box(x, y + 3.75, z, w * .6, .7, w + .3, '#d86a44', 'roof'); a.glow(x, y + 1.2, z + w / 2 + .05, .8, 1, .1, '#ffd27a'); };
    hutBox(-12, 0, 40, 3.2, '#c8a878'); hutBox(33, 0, 12, 3, '#a8886a'); hutBox(-36, 0, -44 + 8, 3, '#c8a878');
    for (const [x, y, z] of [[22, 14, 20], [7, 14, 19], [-30.8, 6, 12.8]]) { drum(a, x, y, y + 2, z, .75, '#c8a060', 'sand'); a.box(x, y + 2.3, z, 1.9, .6, 1.9, '#a8743c', 'roof', 0, .785, 0); }
    for (let i = 0; i < 6; i++) a.box(29 + i * 1.3, 18.5, 1.6, .2, 1.1, .2, '#8a5a32', 'wood'); a.box(32.2, 18.8, 1.6, 6.6, .14, .14, '#a8743c', 'wood');
    const goat = (x, y, z, ry) => { a.box(x, y + .6, z, 1.1, .7, .6, '#f4f0e8', 'fur', 0, ry, 0); a.box(x + Math.cos(ry) * .65, y + 1.1, z - Math.sin(ry) * .65, .5, .5, .45, '#f4f0e8', 'fur', 0, ry, 0); a.box(x + Math.cos(ry) * .65, y + 1.5, z - Math.sin(ry) * .65, .2, .4, .5, '#c8a868', 'bone', 0, ry, 0); for (const d of [-.35, .35]) a.box(x + Math.cos(ry) * d, y + .15, z - Math.sin(ry) * d, .16, .4, .4, '#6a5a4a', 'fur', 0, ry, 0); };
    goat(29.4, 18, -1, 2.6); goat(38.6, 18, -9.6, .4); goat(12, 0, 34, 1.1); goat(-40, 0, -18, -.7); goat(36, 0, -30, 2);
    for (const [x, z, w, d, c1, c2] of [[14, 13, 6, 6, '#b8483a', '#e8c068'], [8.4, 9, 3.4, 2.6, '#3a6a9a', '#e8dcc0'], [19.6, 18.6, 3, 3.4, '#5a8a4a', '#f0d890']]) {
      paint(a, x, 14, z, w, d, c2); paint(a, x, 14.006, z, w - .5, d - .5, c1);
      paint(a, x, 14.012, z, w * .5, d * .5, c2, .785); paint(a, x, 14.018, z, w * .26, d * .26, c1, .785);
    }
    for (const [x, z, ry, c] of [[17, 22, 0, '#4a9ad8'], [6.6, 5, 0, '#e85a4a'], [27, 17.4, PI / 2, '#ffd23a']]) {
      for (const e of [-1, 1]) a.box(x + Math.cos(ry) * e * 1.6, 15.4, z - Math.sin(ry) * e * 1.6, .22, 2.8, .22, '#6a4828', 'wood');
      for (let k = 0; k < 5; k++) a.box(x + Math.cos(ry) * (k - 2) * .75, 16.9 - (k % 2) * .06, z - Math.sin(ry) * (k - 2) * .75, .75, .2, 1.3, k % 2 ? '#f4ecd8' : c, 'cloth', 0, ry, 0);
      for (let k = 0; k < 3; k++) a.glow(x + Math.cos(ry) * (k - 1) * 1.1, 16.3, z - Math.sin(ry) * (k - 1) * 1.1, .34, .46, .34, k % 2 ? '#ffb45a' : '#ffe8a8', 0, .785, 0);
    }
    // prayer flags strung over the drops
    for (const [p, q] of [[[4.6, 18.6, 16], [-14.6, 10.5, 14]], [[27, 19, 6], [30, 22, -12]], [[-32, 9, -4], [-23, 20, -22]], [[13, 26, -27], [17, 34, -27]]]) {
      beam(a, p, q, .07, '#e8d8b0', 'cloth');
      for (let k = 1; k < 10; k++) { const u = k / 10; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - .35, p[2] + (q[2] - p[2]) * u, .5, .6, .08, ['#e85a4a', '#ffd23a', '#4a9ad8', '#6ac86a', '#ffffff'][k % 5], 'cloth', 0, -Math.atan2(q[2] - p[2], q[0] - p[0]), 0); }
    }
    // geyser mouth, flowers, posts to hold on to
    for (let k = 0; k < 10; k++) { const q = k / 10 * TAU; a.box(-19 + Math.sin(q) * 1.5, 6.15, -1 + Math.cos(q) * 1.5, .8, .34, .5, '#c8c0b0', 'stone', 0, q, 0); }
    a.smoke(-19, 6.3, -1, ['#ffffff', '#d8f0ff'], 1.3);
    for (const [cx, y, cz, rx, rz, n] of [[-24, 6, 6, 8, 8, 30], [-18, 0, 28, 10, 8, 24], [20, 0, -20, 6, 14, 20], [-20, 0, -38, 10, 4, 14], [2, 0, 34, 12, 6, 20], [-40, 0, -4, 4, 14, 14], [36, 0, 20, 5, 10, 14]]) for (let i = 0; i < n; i++) paint(a, cx + a.rr(-rx, rx), y, cz + a.rr(-rz, rz), .24, .24, a.pick(['#ffd23a', '#ffffff', '#ff8ab0', '#8ab8ff']), .785);
    for (const [x, y, z, s] of [[-32.6, 6, -2.6, 1.5], [-15.6, 6, -2.4, 1.2], [-38, 0, 16, 2.6], [16, 0, 30, 2.4], [-6, 0, -34, 2], [40, 0, -8, 1.8], [20, 0, -30, 2.2], [-12, 0, 24, 1.6], [34, 0, -40, 2]]) tree(x, y, z, s);
    for (const [x, y, z] of [[-31.6, 0, 27.6], [-22.6, 0, 37], [6, 14, 6], [22, 14, 5.6], [-6, 22, -9], [12, 22, -26], [-14, 6, 6], [3.4, 14, 10]]) lamp(a, x, y, z, '#ffd27a', '#6a4828', 1.5);
    // standing stones on the frost, older than the village
    for (const [x, z, h] of [[12.6, -18, 4.4], [12.6, -22.4, 3.4], [-6.6, -12, 3], [-6.6, -17, 4.8], [0, -26.8, 3.2]]) {
      a.box(x, 22 + h / 2, z, 1.3, h, 1.1, '#8e98a8', 'stone', 0, x, .05 * (x % 3)); a.box(x, 22 + h + .2, z, 1.5, .4, 1.3, '#f4f8ff', 'snow', 0, x, 0);
      a.glow(x, 22 + h * .62, z + .65, .5, .5, .1, '#8ae8ff', 0, 0, .785);
    }
    for (let k = 0; k < 40; k++) { const q = k / 40 * TAU; paint(a, 3 + Math.sin(q) * 6, 22.004, -18 + Math.cos(q) * 5.6, 1, .24, '#6ac0e8', q); }
    // the nest in the eyebrow
    a.box(19.4, 32.2, -36, 1.4, .4, 1.4, '#8a6a3a', 'bark', 0, .5, 0); for (const s of [-.3, .3]) a.box(19.4 + s, 32.55, -36, .34, .34, .34, '#f4f0e8');
    blob(a, 2, 22.3, -11, .3, '#ffd23a', 'fur');
    // a chip that fell off his hip long ago, gone green
    a.box(-17.5, 1.5, 21, 5.8, 3, 2.8, R1, 'crack', 0, .04, 0); a.box(-18.4, 3.2, 21, 3, 1, 2.2, R3, 'stone', 0, .3, 0); a.box(-16.6, 3.1, 21.2, 2.2, .4, 2.6, MOSS, 'leaf', 0, -.2, 0);
    a.box(-2.5, 1.6, -.2, 10.8, 3.2, 3.4, R2, 'crack', 0, -.02, 0); a.box(-4.4, 3.4, 0, 3.6, 1, 2.4, R1, 'stone', 0, .25, 0); a.box(-1, 3.3, -.2, 3, .5, 3, MOSS, 'leaf', 0, .15, 0);
    // the tail rope hanging away into the cloud
    beam(a, [-42.4, 4, 36], [-46, -10, 30], 1, '#b89a68', 'cloth');
    // cloud round his knees, birds, far peaks going the other way
    for (let i = 0; i < 40; i++) { const q = i / 40 * TAU; cloud(a, Math.sin(q) * a.rr(46, 54), a.rr(-13, -7), Math.cos(q) * a.rr(46, 54), a.rr(3, 5), '#d8e8f8', '#ffffff'); }
    for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + .2, x = Math.sin(q) * 66, z = Math.cos(q) * 66, h = a.rr(14, z > 20 ? 18 : 36); for (let k = 0; k < 6; k++) { const w = 17 * (1 - k * .15); a.far(x, -16 + h * (k + .5) / 6, z, w, h / 6 + .1, w, k > 3 ? '#f4f8ff' : k % 2 ? '#8292ba' : '#7484ac', k > 3 ? 'snow' : 'stone', 0, .785 + k * .12, 0); } }
    for (let k = 0; k < 5; k++) { const bird = a.group(0, 30, 0, b => { b.box(-.6, 0, 0, 1.1, .1, .34, '#f4f4fa'); b.box(.6, 0, 0, 1.1, .1, .34, '#f4f4fa'); }); a.anim((dt, t) => { const q = t * .2 + k * .4; bird.position.set(Math.sin(q) * 30 + k * 1.3, 38 + k * .8 + Math.sin(t * 3 + k), Math.cos(q) * 24 - 8); bird.rotation.set(0, q + PI / 2, Math.sin(t * 6 + k) * .35); }); }
  }

  return finish({
    id: 'titanwalk', name: 'The Walking Mountain', line: 'He has not noticed you. Keep it that way.', cast: 'titanwalk', feel: 'open',
    theme: { sky: ['#3a6ab8', '#cfe8f8'], fog: [62, 175], sun: '#fff0d0', light: [.96, .94, .92], air: ['#ffffff', '#c8e8a8'], abyss: { type: 'cloud', colors: ['#8aa8d0', '#d0e0f4', '#ffffff'] } },
    floorY: -16,
    palette: { top: '#9a9488', side: '#6e685e', under: '#47423c', trim: '#c8c2b0', pattern: 'stone' },
    skins: {
      moss: { top: '#78ae4e', side: '#6e685e', under: '#47423c', trim: '#a8d870', pattern: 'leaf' },
      rock: { top: '#a8a294', side: '#8a8276', under: '#4a453e', trim: '#d8d2bc', pattern: 'stone' },
      path: { top: '#b8a070', side: '#8a8276', under: '#47423c', trim: '#d8c090', pattern: 'sand' },
      trodden: { top: '#a89064', side: '#8a8276', under: '#47423c', trim: '#d8c090', pattern: 'sand' },
      village: { top: '#b89468', side: '#76583a', under: '#48341f', trim: '#ecd0a0', pattern: 'wood' },
      frost: { top: '#dce8f4', side: '#8a94a8', under: '#444c5e', trim: '#ffffff', pattern: 'snow' },
      crown: { top: '#8ab458', side: '#7a7468', under: '#4a453e', trim: '#ffe08a', pattern: 'leaf' },
      saddle: { top: '#c86a4a', side: '#86402c', under: '#522416', trim: '#ffd27a', pattern: 'cloth' },
      rope: { top: '#c8a472', side: '#86683e', under: '#523e22', trim: '#f0dcac', pattern: 'wood' },
      ear: { top: '#b09084', side: '#84685e', under: '#543f3a', trim: '#e0c0b0', wall: '#96786c', pattern: 'stone' },
      hut: { top: '#b88a5a', side: '#8a5e38', under: '#523620', trim: '#f0c888', wall: '#c09868', pattern: 'wood' }
    },
    land, bottomless: SKY,
    pieces: docked(pieces),
    flags: ['goat'],
    switches: [sw('goat', 'plate', 30, 18, -6, 'hold', { need: 1 })],
    volumes: [],
    lights: [{ at: [-30, 17, -30], r: 8 }],
    start: [-27, 0, 32.4], exit: [-37.6, 4, 36],
    portals: { in: { x: -27, y: 0, z: 35, yaw: PI }, out: { x: -40.4, y: 4, z: 36, yaw: PI / 2 } },
    sites: {
      a: site(-24, 6, 6, 16, 16), b: site(14, 14, 14, 18, 14), c: site(3, 22, -18, 18, 16), top: site(23, 32, -32, 10, 10),
      lm: site(23, 32, -35, 3, 2), hide: site(-30, 14, -30, 9, 9), npc: site(-23.6, 0, 29.6), s0: site(-15.4, 6, 8), s1: site(5.4, 14, 12)
    },
    graph: 'a|b > c > top',
    gates: [gate('g1', 18.6, 24.6, -12.3, 1.63, ['c'], { w: 4.8 }), gate('g2', 37.8, 20.8, -17.2, 2.72, ['c'], { w: 4.8 })],
    zones: [],
    checkpoints: [[-27, 0, 32], [-24, 6, 6], [14, 14, 14], [3, 22, -18], [23, 32, -32], [34, 18, -8], [-37, 4, 36], [-30, 14, -30], [-42, 6, 8], [30, 0, 30]],
    secrets: [[23.5, 32, -42.4], [-42, 6, 8], [37, 18, -2.2]],
    chests: [[-33.6, 14, -33.6], [25.6, 14, 10.8], [29.4, 18, -11.4], [-42.8, 6, 5.8]],
    find: { id: 'lost_chick', name: 'The Eyebrow Nest', at: [2, 22, -11], r: 2, v: 'LEAD', p: { at: { x: 2, y: 22, z: -11 }, to: { x: 8, y: 22, z: -24 }, actorColor: '#ffd23a', label: 'Lead the chick home' } },
    props: ['stilt huts', 'goat pens', 'ear stones', 'root ladders', 'geyser mouths'],
    mechanic: { id: 'step_tilt', family: 'ground tilt' },
    art
  });
})();

/* ================================================================================================
   52. THE PAPER VALLEY: one enormous pop-up book, open. Folded hills stand up off its pages, a gutter
   runs down the spine, and the creases are hinges you can work
   ================================================================================================ */
const origami = (() => {
  const rect = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
  const raise = (x0, z0, x1, z1, y) => ({ op: 'raise', shape: rect(x0, z0, x1, z1), y });
  const trail = (pts, w, skin) => ({ op: 'trail', pts, w, skin });
  const paintOp = (x0, z0, x1, z1, o) => ({ op: 'paint', shape: rect(x0, z0, x1, z1), ...o });
  // a fold in the page: a ridge both of whose faces you can walk
  const fold_ = (pts, run) => ({ op: 'ridge', pts, w: 1.6, side: 'slope', run });
  const RIDGES = [[[[16, 3.4, 39], [27, 3.4, 39]], 6.4], [[[-27, 3.2, 37], [-19, 3.2, 40]], 6], [[[26, 3, 16], [41, 3, 11]], 5.6]];
  // a flat sheet that folds up into a ramp when its crease is pressed
  const sheet = (id, x, z, w, d, flag, pivot, max) => deck(x, 0, z, w, d, { id, skin: 'sheet', thick: .3, tilt: { by: 'flag', flag, pivot, max, axis: 'x', secs: 2.4 } });

  // pop-up trees standing on the open pages: [x, z, width, height, colour]
  const WOODS = [[-31, -15, 5, 7, 0], [-23, -19, 4, 5.6, 1], [-29, -26, 6, 9, 2], [-20, -30.6, 3.4, 4.6, 0], [-32, -34, 4.6, 6.4, 1], [27, -19, 4.4, 6.6, 2], [32, -18, 3.2, 4.4, 0], [6, -37, 5, 7, 1], [-22, -7.6, 3, 4, 2], [37, 24, 4, 5.4, 1]];
  // the paper crane that ferries you up to the plateau
  const craneLift = {
    k: 'lift', x: 12, y: 0, z: 6, w: 3.4, d: 3.4, pts: [[12, 8, 3], [12, 15.6, -2], [12, 14, -6.4]], look: 'basket', speed: 6, mode: 'call', shortcut: true,
    draw(b) {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(s * (2.1 + i * .85), -.2 + i * .34, .1 - i * .16, .95, .14, 2.8 - i * .62, i % 2 ? '#e85a4a' : '#fff6e4', 'cloth', 0, 0, s * .42);
      for (let i = 0; i < 4; i++) b.box(0, .2 + i * .42, -1.9 - i * .34, .5 - i * .05, .6, .4, '#fff6e4', 'cloth', -.55, 0, 0);
      b.box(0, 1.9, -3.3, .46, .46, .9, '#e85a4a', 'cloth'); b.box(0, 1.8, -3.9, .2, .2, .5, '#e8b82a', 'cloth');
      for (let i = 0; i < 3; i++) b.box(0, .15 + i * .3, 1.9 + i * .34, .46 - i * .1, .46, .4, i ? '#fff6e4' : '#f4e4c8', 'cloth', .65, 0, 0);
    }
  };

  const land = {
    cell: 1, box: [-44, -42, 44, 42], base: -12, y: 0, seed: 29, skin: 'white', rock: 'edge',
    ops: [
      ...RIDGES.map(([pts, run]) => fold_(pts, run)),
      // the gutter down the spine
      { op: 'gorge', pts: [[-10, -44], [-10, 44]], w: 8, y: -6, rough: .2 },
      // the fan terrace and the crane's plateau and head, the pagoda fold, the ribbon's end
      raise(-35, 4, -18, 22, 8),
      raise(2, -30, 22, -6.4, 14),
      raise(-25, -36, -13, -22, 24),
      raise(28, -13, 41, 2, 8),
      raise(28, -37, 41, -25, 16),
      // ways out of the gutter at either end of the book
      trail([[-10, -6, 39.6], [3, 0, 39.8]], 4.4, 'torn'), trail([[-11, -6, -34], [-24, 0, -39.4]], 4.4, 'torn'),
      // a tongue of paper folded back and forth up to the plateau: the narrow way
      trail([[6, 0, 12.4], [-4, 5, 5], [1, 10, -4.6], [9, 14, -3], [9, 14, -7]], 3, 'gold'),
      // the fan's edge: a folded path up to the terrace
      trail([[-30, 0, 40], [-37, 4, 33], [-33, 8, 21]], 4.6, 'blue'),
      // the two climbs to the crane's head
      trail([[3, 14, -16], [-7, 19, -17], [-14, 24, -26]], 4.4, 'red'),
      trail([[-30, 8, 6], [-39, 12, -4], [-37, 18, -18], [-30, 22, -31], [-24, 24, -31]], 4.4, 'red'),
      // from the pagoda up to the ribbon, and along to the plateau
      trail([[34, 8, -12], [40, 12, -18], [37, 16, -27]], 4.4, 'blue'),
      trail([[29, 16, -28], [21, 14, -21]], 4.4, 'red'),
      // the arch under the crane's climb, so the gutter runs on
      { op: 'cave', pts: [[-10, -6, -10], [-10, -6, -28]], w: 5, h: 5.4, rough: .2, skin: 'torn' },
      // the torn place under the left page
      { op: 'cave', pts: [[-12, -6, -4], [-27, -6, -4]], w: 4.6, h: 4.4, rough: .2, skin: 'torn' },
      { op: 'cave', shape: rect(-35, -10, -25, 2), y: -6, h: 4.5, rough: .2, skin: 'torn' },
      paintOp(-1, 12, 17, 28, { skin: 'village', y: 0 }),
      paintOp(-35, 4, -18, 22, { skin: 'blue', y: 8 }), paintOp(2, -30, 22, -6, { skin: 'gold', y: 14 }), paintOp(-25, -36, -13, -22, { skin: 'red', y: 24 }),
      paintOp(28, -13, 41, 2, { skin: 'red', y: 8 }), paintOp(28, -37, 41, -25, { skin: 'blue', y: 16 }),
      paintOp(16, 33, 27, 39, { skin: 'village' }), paintOp(-28, 31, -19, 37.5, { skin: 'blue' }), paintOp(26, 7, 41, 13.5, { skin: 'red' }),
      { op: 'raise', shape: { rect: [5.5, -5.5, 3, 1] }, y: 11 },       // a slot in the rock a goblin could drop into and never leave: filled
    ]
  };

  const pieces = [
    // the two great creases: one folds up out of the gutter to the fan terrace, one up to the pagoda
    sheet('sheet', -9.6, 17.5, 16.8, 5, 'fold_b', 'e', -.5),
    sheet('leaf', 20.25, -3.6, 15.9, 4.4, 'fold_c', 'w', -.5),
    // a pencil somebody left across the gutter
    deck(-10, 0, 31, 9.6, 2.6, { skin: 'pencil', thick: .5 }),
    // up to the fan terrace: cloth face, and the draught off a great paper fan
    { k: 'climb', a: [-31, 22], b: [-27, 22], y0: 0, y1: 8, yaw: 0, style: 'cloth' },
    craneLift,
    zip([-14, 24, -23], [28, 0, 29], { shortcut: true }),                          // T-S
    zip([-19, 8, 20], [31, 0, 28], { shortcut: true }),                          // B-S, a ribbon home
    zip([15.6, 14, -6.8], [33.8, 0, 32.4], { shortcut: true }),                           // C-A
    // behind the crane: nothing but a shelf of page and what is on it
    // a sealed envelope on the pagoda fold
    { k: 'room', x: 37.4, y: 8, z: -8.4, w: 5.4, d: 5.4, h: 3.6, roof: 'gable', skin: 'torn', doors: [{ side: 'w', w: 2.4, h: 2.8, when: { flag: 'seal' } }] },

    ...WOODS.map(([x, z]) => hid(x, 0, z, .9, 4, .9)),
    hid(.4, 0, 30, 1.8, 3, 1.8), hid(.6, 0, 23.8, 2, 3, 6.4), hid(19.4, 0, 20.4, 3, 3.4, 17.6), hid(15.6, 0, 29.4, 1.8, 3, 1.8), hid(-33, 8, 19.4, 1.6, 2.4, 1.6), hid(4.6, 14, -26.6, 1.6, 2, 1.6), { ...hid(39, 16, -26.4, 1.6, 3, 1.6), top: false }
  ];

  function art(a) {
    const RED = '#e85a4a', WHITE = '#fff6e4', CREAM = '#f4e4c8', BLUE = '#6aa0d0', GOLD = '#e8b82a', INK = '#2a2438';
    const COL = [RED, BLUE, GOLD, '#7ab868', '#c880c8'];
    // a pop-up peak: two cut-out triangles slotted through each other, pale at the tip
    const peak = (x, y, z, w, h, c1, c2, ry = 0) => {
      const n = 9;
      for (let k = 0; k < n; k++) {
        const u = k / n, q = w * (1 - u * .94), yy = y + h * (k + .5) / n, tip = k >= n - 2;
        a.box(x, yy, z, q, h / n + .04, .34, tip ? WHITE : k % 2 ? c1 : c2, 'cloth', 0, ry, 0);
        a.box(x, yy + .002, z, .34, h / n + .03, q * .8, tip ? '#f4ecd8' : k % 2 ? c2 : c1, 'cloth', 0, ry, 0);
      }
    };
    // THE BOOK: its red boards showing round the pages, the page edges, and a desk far below
    for (const s of [-1, 1]) { a.box(s * 45.4, -7, 0, 2.6, 2, 89, '#a83a34', 'cloth'); for (let k = 0; k < 7; k++) a.box(s * (44.1 + k * .1), -5.6 + k * .8, 0, .2, .24, 84, k % 2 ? CREAM : WHITE, 'cloth'); }
    for (const s of [-1, 1]) { a.box(0, -7, s * 43.4, 93, 2, 2.6, '#a83a34', 'cloth'); for (let k = 0; k < 7; k++) a.box(0, -5.6 + k * .8, s * (42.1 + k * .1), 88, .24, .2, k % 2 ? CREAM : WHITE, 'cloth'); }
    a.box(-10, -9, 0, 3, 1, 88, GOLD, 'metal');
    // every fold that stands up is a stack of pages, and shows its edges: fine cream leaves with a coloured
    // board at the lip
    const stack = (x0, z0, x1, z1, y0, y1, nx, nz, c) => {
      const L = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2 + nx * .05, mz = (z0 + z1) / 2 + nz * .05, w = nz ? L : .08, d = nx ? L : .08;
      for (let y = y0 + .55, k = 0; y < y1 - .6; y += .72, k++) a.box(mx, y, mz, w, .11, d, k % 2 ? '#c8ae88' : '#fffaf0', 'cloth');
      a.box(mx + nx * .03, y1 - .42, mz + nz * .03, w + (nz ? 0 : .04), .42, d + (nx ? 0 : .04), c, 'cloth');
    };
    stack(-35, 22, -18, 22, 0, 8, 0, 1, BLUE); stack(-18, 4, -18, 22, 0, 8, 1, 0, BLUE);
    stack(2, -6.4, 7.4, -6.4, 0, 14, 0, 1, GOLD); stack(10.6, -6.4, 22, -6.4, 0, 14, 0, 1, GOLD); stack(22, -20, 22, -6.4, 0, 14, 1, 0, GOLD); stack(2, -14, 2, -6.4, 0, 14, -1, 0, GOLD);
    stack(-25, -22, -13, -22, 0, 24, 0, 1, RED); stack(-13, -36, -13, -28, 0, 24, 1, 0, RED);
    stack(28, 1, 41, 1, 0, 8, 0, 1, RED); stack(28, -13, 28, -6, 0, 8, -1, 0, RED);
    stack(28, -37, 28, -31, 0, 16, -1, 0, BLUE); stack(34, -25, 41, -25, 0, 16, 0, 1, BLUE);
    // the words on the pages: rows of little ink marks, never where a stair or trail runs
    for (const [x0, x1, z0, z1] of [[20, 40, 17, 24], [20, 40, -2, 6], [-41, -19, -41, -39], [-1, 17, -41, -34], [-41, -31, 26, 30], [-2, 18, 33, 40], [30, 41, 36, 40], [-33, -19, -12, 0]]) for (let z = z0; z < z1; z += 1.5) for (let x = x0; x < x1;) { const w = a.rr(.5, 2.2); if (x + w < x1) paint(a, x + w / 2, 0, z, w, .26, '#8a7c90'); x += w + .5; }
    // the pictures: a river and fields round the village, a gold star on the plateau, leaves on the fan terrace
    for (let i = 0; i < 19; i++) paint(a, i - 1, .006, 27 + Math.sin(i * .55) * 1.3, 1.25, .9, i % 2 ? '#7ab8e0' : '#8ac8ea', -Math.cos(i * .55) * .65);
    for (const [x, z, w, d, c] of [[2.4, 16, 3.6, 2.8, '#e8c870'], [13.6, 16.4, 4, 3, '#a8c878'], [13, 23, 2.6, 2, '#e8a878']]) { paint(a, x, .008, z, w, d, c, .12); for (let k = 0; k < 4; k++) paint(a, x, .012, z - d / 2 + .4 + k * d / 4.4, w * .86, .1, '#8a7a50', .12); }
    for (const q of [0, PI / 4, PI / 2, -PI / 4]) paint(a, 12, 14.008 + q * .001, -16, 8.4, .5, '#e86a5a', q); paint(a, 12, 14.014, -16, 2.4, 2.4, WHITE, PI / 4);
    for (const [x, z] of [[-30, 8], [-22, 19], [-20.6, 7], [-31, 16.6]]) for (let k = 0; k < 6; k++) paint(a, x + Math.sin(k) * .5, 8.006 + k * .001, z + Math.cos(k) * .5, .7, .24, RED, k * PI / 3);
    // the creases, their arrows and the plates' rings
    for (const [x, z] of [[-2, 17.5], [11.6, -4]]) for (let k = 0; k < 6; k++) paint(a, x, .02, z - 2.1 + k * .85, .26, .5, RED);
    for (const [x, z] of [[2.6, 13.4], [14.5, 13.2], [-23.4, 26]]) for (let k = 0; k < 12; k++) { const q = k / 12 * TAU; paint(a, x + Math.sin(q) * 1.3, .014, z + Math.cos(q) * 1.3, .5, .16, INK, q); }
    // the flat drawing of a chest, waiting to be folded
    for (const [dx, dz, w, d] of [[0, -1.1, 2.6, .14], [0, 1.1, 2.6, .14], [-1.3, 0, .14, 2.2], [1.3, 0, .14, 2.2], [0, -.2, 2.6, .12], [0, .25, .5, .5]]) paint(a, -28 + dx, 8.014, 16 + dz, w, d, INK);
    // the pencil: hexagon sides, a pink rubber and a sharp end
    a.box(-4.4, -.45, 31, 1.8, .9, 2.3, '#e8a0a8', 'cloth'); a.box(-5.4, -.45, 31, .5, 1, 2.4, '#c8ccd8', 'metal'); for (let k = 0; k < 4; k++) a.box(-15.4 - k * .55, -.4, 31, .6, .8 - k * .2, 2.2 - k * .56, k < 3 ? '#d8b078' : INK, 'wood');
    // the great paper fan by the terrace
    for (let i = 0; i < 11; i++) { const q = -1.3 + i * .26; a.box(-36.6, 8 + Math.cos(q) * 4, 12 + Math.sin(q) * 6, .16, 7.6, 1.9, i % 2 ? RED : CREAM, 'cloth', q * .9, 0, 0); }
    a.box(-36.6, 8.6, 12, .6, 1.1, 1.1, GOLD, 'metal');
    // THE GREAT CRANE: her body hangs behind the book and her neck bends all the way down to the top page
    a.box(6, 21, -46, 8, 8, 6, WHITE, 'cloth', 0, 0, .785); a.box(6, 19.6, -43.4, 5, 5, 2, RED, 'cloth', 0, 0, .785); a.box(6, 21, -43, 2.2, 2.2, 1.8, GOLD, 'cloth', 0, 0, .785);
    for (const [p, q, t, c] of [[[3, 22, -46], [-4, 29, -45], 3.4, WHITE], [[-4, 29, -45], [-11, 36, -44], 2.8, CREAM], [[-11, 36, -44], [-18.4, 30, -41], 2.3, WHITE]]) { beam(a, p, q, t, c, 'cloth'); beam(a, [p[0], p[1] + t / 2, p[2]], [q[0], q[1] + t / 2, q[2]], t * .28, RED, 'cloth'); }
    const HX = -19, HY = 28, HZ = -39.4;
    a.box(HX, HY, HZ, 4.6, 4.6, 3.4, WHITE, 'cloth', 0, 0, .785); a.box(HX, HY, HZ - .3, 5, 5, 2.6, CREAM, 'cloth');
    a.box(HX, HY + 3.4, HZ, 2, 2, 2.2, RED, 'cloth', 0, 0, .785); a.box(HX, HY + 4.8, HZ, .9, 1.4, 1, GOLD, 'cloth', 0, 0, .785);
    for (const e of [-1, 1]) {
      a.box(HX + e * 1.6, HY + .7, HZ + 1.9, 1.5, 1.5, .3, GOLD, 'cloth'); a.box(HX + e * 1.6, HY + .7, HZ + 2.1, .9, .9, .2, INK); a.glow(HX + e * 1.6 - .22, HY + .95, HZ + 2.24, .3, .3, .06, '#ffffff');
      a.box(HX + e * 3.6, HY - .6, HZ, .4, 4.4, 2.6, RED, 'cloth', 0, 0, e * .5);
    }
    for (let i = 0; i < 5; i++) { const u = i / 6; a.box(HX, HY - 1 - i * .72, HZ + 2 + i * .42, 2.2 - u * 1.8, 1 - u * .5, .8, i % 2 ? '#d89a20' : GOLD, 'cloth', .5, 0, 0); }
    const wings = [-1, 1].map(s => a.group(6 + s * 2, 23, -47, b => { for (let i = 0; i < 11; i++) { const u = i / 10; b.box(s * (1.4 + i * 2.3), i * .92, -i * .12, 2.8, 8 - u * 6.8, 1, i % 2 ? WHITE : RED, 'cloth', 0, 0, s * .38); b.box(s * (1.4 + i * 2.3), i * .92 + 4.1 - u * 3.4, -i * .12, 2.9, .5, 1.3, GOLD, 'cloth', 0, 0, s * .38); } }));
    a.anim((dt, t) => { const f = Math.sin(t * 1.1); wings[0].rotation.z = -f * .2; wings[1].rotation.z = f * .2; wings.forEach(w => { w.position.y = 23 - f * .9; }); });
    // pop-up mountains standing up round the edges of the pages
    for (const [x, z, w, h, i] of [[-40, -38, 9, 20, 0], [-3, -40, 12, 17, 1], [41, -40, 8, 24, 2], [43, 6, 6, 18, 3], [-43, 4, 6, 14, 4], [41, 40, 7, 8, 1], [-42, 40, 7, 9, 0], [12, -38, 9, 12, 3], [-33, -40, 8, 11, 2]]) peak(x, -1, z, w, h, COL[i], i % 2 ? CREAM : WHITE, x * .13);
    // the woods folded up out of the pages, each on its little brown stalk
    for (const [x, z, w, h, c] of WOODS) { a.box(x, .9, z, .6, 1.8, .6, '#c8a878', 'wood'); peak(x, 1.7, z, w, h, ['#7ab868', '#58a878', '#98c058'][c], ['#a8d890', '#88c8a0', '#c0d880'][c], x * .21); paint(a, x, .02, z, w * .8, .3, '#c8b89a', x * .21); }
    // and all round, further off
    for (let i = 0; i < 20; i++) { const q = i / 20 * TAU, r = a.rr(58, 68), x = Math.sin(q) * r, z = Math.cos(q) * r; peak(x, -18, z, a.rr(10, 18), a.rr(10, z > 20 ? 18 : 38), ['#f4ecd8', '#e87a6a', '#8ab8d8', '#e8c070'][i % 4], ['#d8c8a8', '#c85a50', '#6a98c0', '#c89a48'][i % 4], q); }
    a.glow(-34, 40, -50, 11, 11, .5, '#ffe0a0', 0, 0, .785); a.glow(-34, 40, -50.02, 11, 11, .4, '#ffc880'); a.glow(-34, 40, -50.04, 8, 14, .4, '#ffc880');
    // a page that keeps trying to turn, out past the far edge
    const turning = a.group(-10, -5, -47, b => { for (let k = 0; k < 12; k++) { b.box(1.6 + k * 3, Math.sin(k / 11 * PI) * 1.4, 0, 3.02, .14, 5, k % 2 ? WHITE : CREAM, 'cloth'); if (k % 2) b.box(1.6 + k * 3, Math.sin(k / 11 * PI) * 1.4 + .09, 0, 2.2, .02, .3, '#8a7c90'); } });
    a.anim((dt, t) => { const u = (t * .09) % 1; turning.rotation.z = u * PI; });
    // paper houses that stand up and lie down with the breeze
    const house = (x, y, z, c, s = 1) => { a.box(x, y + .8 * s, z, 1.6 * s, 1.6 * s, 1.6 * s, WHITE, 'cloth'); for (const e of [-1, 1]) a.box(x + e * .48 * s, y + 2 * s, z, 1.35 * s, .18, 1.9 * s, c, 'cloth', 0, 0, -e * .7); a.box(x, y + .45 * s, z + .82 * s, .5 * s, .9 * s, .1, INK); };
    house(.4, 0, 30, RED); house(15.6, 0, 29.4, BLUE); house(40, 0, 32, RED, .8); house(-33, 8, 19.4, GOLD, .9); house(4.6, 14, -26.6, BLUE, .9);
    for (const [x, y, z, c] of [[-41, 0, 22, RED], [41, 0, 22, BLUE], [-40, 0, -34, GOLD], [24, 0, -36, RED], [8, 0, 40, BLUE], [-6.6, 0, -38, GOLD]]) { a.box(x, y + 1.2, z, .3, 2.4, .3, '#c8a878', 'wood'); for (let q = 0; q < 4; q++) a.box(x, y + 2.4 + q * 1.2, z, 3.4 - q * .8, 1.3, 3.4 - q * .8, q % 2 ? CREAM : c, 'cloth', 0, .785 + q * .2, 0); }
    // a fortune folder as tall as a house, popped up at the village's edge
    for (const [dx, dz, c] of [[-.5, -1.5, RED], [.5, -1.5, BLUE], [-.5, 1.5, GOLD], [.5, 1.5, '#7ab868']]) { a.box(.6 + dx, 1.2, 23.8 + dz, 1, 2.4, 2.9, c, 'cloth', 0, 0, dx * .25); a.box(.6 + dx * 1.3, 2.7, 23.8 + dz, .5, .8, 1.6, WHITE, 'cloth', 0, 0, dx * .7); }
    // the village street: three pop-up houses shoulder to shoulder
    for (const [z, c, s] of [[14.4, BLUE, 1], [18.4, RED, 1.25], [22.4, GOLD, 1], [26.4, BLUE, 1.15]]) { a.box(19.4, 1.3 * s, z, 2.4, 2.6 * s, 3.6, WHITE, 'cloth'); for (const e of [-1, 1]) a.box(19.4 + e * .75, 3.1 * s, z, 2, .18, 4, c, 'cloth', 0, 0, -e * .7); for (const e of [-1, 1]) { a.glow(19.4 + e * 1.24, 1.5 * s, z - .8, .1, .8, .7, '#ffd27a'); a.box(19.4 + e * 1.24, .7, z + .8, .1, 1.4, .8, INK); } }
    // pagoda beside the fold, and the ribbon's end
    for (let i = 0; i < 4; i++) { a.box(43, 9 + i * 3.4, -2, 3.4 - i * .6, 2.6, 3.4 - i * .6, WHITE, 'cloth'); a.box(43, 10.6 + i * 3.4, -2, 4.8 - i * .8, .6, 4.8 - i * .8, i % 2 ? BLUE : RED, 'cloth'); a.glow(43, 9 + i * 3.4, -.2 - i * .3, .7, 1, .1, '#ffd27a'); }
    a.box(43, 3, -2, 2, 10, 2, CREAM, 'wood'); a.box(43, 23.4, -2, .4, 2.4, .4, GOLD, 'metal');
    for (let k = 0; k < 16; k++) a.box(40.4 + Math.sin(k * .8) * .5, 30 - k * .9, -38.6 + k * .1, 1.6, 1, .1, RED, 'cloth', 0, k * .4, Math.sin(k) * .4);
    drum(a, 39, 16, 18.2, -26.4, .3, CREAM, 'wood'); a.box(39, 19, -26.4, 1.5, 1.5, 1.5, RED, 'cloth', 0, .785, 0); a.glow(39, 19, -26.4, 1, 1, 1.6, '#ffd27a', 0, .785, 0);
    // inkstones and brushes
    for (const [x, y, z] of [[29.6, 0, 38.4], [-20.4, 8, 6.4], [19.6, 14, -27.4]]) { a.box(x, y + .25, z, 1.1, .5, 1, INK, 'stone'); a.box(x, y + .52, z, .7, .06, .6, '#4a4468'); a.box(x + .2, y + .8, z, .14, 1.5, .14, '#c8a878', 'wood', .5, 0, .6); }
    // under the page, in the torn place: a candle in a fortune folder and glowing scraps
    for (const [x, z, c] of [[-33.6, -8.6, '#ffd98a'], [-26.4, .4, '#8ae8ff'], [-33.6, .6, '#ffb0d0'], [-10, -20, '#ffd98a'], [-10, -13, '#8ae8ff']]) { a.glow(x, -5.4, z, .7, .8, .7, c, 0, .785, 0); a.box(x, -4.9, z, .9, .14, .9, RED, 'cloth', 0, .785, 0); a.sparkle(x, -4.4, z, 1, [c, '#ffffff'], .6, .2); }
    // ink in the gutter's bottom
    for (let z = -38; z < 40; z += 3.6) paint(a, -10 + Math.sin(z * .4) * 1.6, -5.99, z, 1.6, 3.8, '#3a3458', Math.cos(z * .4) * .5);
    // paper boats on the ink and afloat in the air
    const boat = (b, c) => { b.box(0, 0, 0, 2.4, .5, 1, c, 'cloth'); b.box(-1.4, .25, 0, 1, .36, .7, c, 'cloth', 0, 0, -.6); b.box(1.4, .25, 0, 1, .36, .7, c, 'cloth', 0, 0, .6); b.box(0, .75, 0, 1.1, 1.1, .14, WHITE, 'cloth', 0, 0, .785); };
    [[-10, -5.2, 24, WHITE], [-10, -5.2, -36, RED], [-42, 16, 26, BLUE], [30, 24, -6, GOLD]].forEach(([x, y, z, c], i) => { const g = a.group(x, y, z, b => boat(b, c)); a.anim((dt, t) => { g.position.y = y + Math.sin(t * .8 + i * 2) * .3; g.rotation.y = PI / 2 + Math.sin(t * .2 + i) * .5; g.rotation.z = Math.sin(t * 1.1 + i) * .08; }); });
    // paper lantern foxes and fortune folders
    for (const [x, y, z] of [[29.4, 0, 27.4], [-19.6, 8, 20.6], [29.6, 8, -12], [-14.4, 24, -23.4], [3.6, 14, -9.6], [16.4, 0, 11.6], [-1.4, 0, 29], [-21, 0, 37]]) {
      a.box(x, y + .7, z, .14, 1.4, .14, '#8a6a4a', 'wood'); a.glow(x, y + 1.7, z, .8, .7, .7, '#ffd9a0'); a.box(x, y + 2.15, z, .9, .16, .8, RED, 'cloth'); for (const s of [-1, 1]) a.box(x + s * .3, y + 2.4, z, .24, .34, .2, RED, 'cloth', 0, 0, s * .3); a.box(x, y + 1.75, z + .37, .1, .1, .06, INK);
    }
    for (const [x, y, z] of [[24.4, 0, 30.4], [-33.4, 8, 6.4]]) for (let k = 0; k < 4; k++) { const q = k * PI / 2; a.box(x + Math.sin(q) * .35, y + .5, z + Math.cos(q) * .35, .6, .8, .6, k % 2 ? RED : BLUE, 'cloth', .5, q, 0); }
    // the fan's draught
    for (let k = 0; k < 5; k++) { const scrap = a.group(-22, 0, 25, b => { b.box(0, 0, 0, .5, .05, .34, WHITE, 'cloth'); b.box(1, .5, .7, .34, .05, .24, '#ffb0a0', 'cloth'); }); a.anim((dt, t) => { const u = (t * .5 + k / 5) % 1; scrap.position.y = u * 10; scrap.rotation.y = u * 7 + k; }); }
    paint(a, -22, .014, 25, 3.6, 3.6, '#b8d8f0', .785); paint(a, -22, .018, 25, 2.2, 2.2, WHITE, .785);
    // drifting scraps and the place cards the crane will carry
    for (let i = 0; i < 9; i++) a.sparkle(-30 + i * 8, 6 + (i % 4) * 7, -18 + (i % 3) * 16, 5, ['#ffffff', '#ffb0a0', '#ffe8a0'], 1.1, -.2);
    for (let k = 0; k < 7; k++) { const c = a.group(8, 30, -34, b => { b.box(0, 0, 0, .9, .6, .06, WHITE, 'cloth'); b.box(0, 0, .05, .5, .1, .02, INK); }); a.anim((dt, t) => { const q = t * .25 + k * TAU / 7; c.position.set(8 + Math.sin(q) * 17, 29 + Math.sin(q * 2 + k) * 2.5, -28 + Math.cos(q) * 9); c.rotation.set(Math.sin(t + k) * .3, q, Math.sin(t * 1.3 + k) * .3); }); }
  }

  return finish({
    id: 'origami', name: 'The Paper Valley', line: 'Fold or be folded.', cast: 'origami', feel: 'wacky',
    theme: { sky: ['#c8708a', '#fff0d8'], fog: [62, 170], sun: '#ffe0b0', light: [.98, .9, .86], air: ['#ffb0a0', '#ffffff'], abyss: { type: 'cloud', colors: ['#d8a8a0', '#f4d8c0', '#fff6e4'] } },
    floorY: -16,
    palette: { top: '#f4ecd8', side: '#d8c4a4', under: '#a89478', trim: '#e85a4a', pattern: 'cloth' },
    skins: {
      white: { top: '#fff2d4', side: '#ddc9a8', under: '#a89478', trim: '#e85a4a', pattern: 'cloth' },
      edge: { top: '#f4e8cc', side: '#f8ecd0', under: '#a89478', trim: '#e85a4a', pattern: 'stone' },
      village: { top: '#d4dca4', side: '#b0b878', under: '#808858', trim: '#fff6e4', pattern: 'cloth' },
      red: { top: '#e88272', side: '#c05a50', under: '#88382e', trim: '#fff6e4', pattern: 'cloth' },
      blue: { top: '#94c0dc', side: '#6492b8', under: '#42688a', trim: '#fff6e4', pattern: 'cloth' },
      gold: { top: '#ecc878', side: '#c49844', under: '#8a6a28', trim: '#fff6e4', pattern: 'cloth' },
      sheet: { top: '#fffaf0', side: '#e85a4a', under: '#e85a4a', trim: '#e85a4a', pattern: 'cloth' },
      pencil: { top: '#ffd23a', side: '#e8a818', under: '#a87408', trim: '#fff2a8', pattern: 'wood' },
      ribbon: { top: '#e8687a', side: '#b03c58', under: '#782440', trim: '#ffe8a0', pattern: 'cloth' },
      torn: { top: '#c8b494', side: '#9a8468', under: '#6a5844', trim: '#fff6e4', wall: '#b09a7c', pattern: 'cloth' }
    },
    land,
    pieces: docked(pieces),
    flags: ['fold_b', 'fold_c', 'seal'],
    switches: [sw('fold_b', 'plate', 2.6, 0, 13.4, 'toggle'), sw('fold_b', 'plate', -23.4, 0, 26, 'toggle'), sw('fold_c', 'plate', 14.5, 0, 13.2, 'toggle'), sw('seal', 'plate', 31, 8, -7, 'hold', { need: 1 })],
    volumes: [{ k: 'wind', x: -22, y: 0, z: 25, w: 4, h: 7.6, d: 4.4, v: [0, 14, 0] }],
    lights: [{ at: [-30, -4, -4], r: 8 }, { at: [-10, -3, -18], r: 7 }],
    start: [34, 0, 32.6], exit: [34, 16, -31],
    portals: { in: { x: 34, y: 0, z: 35.4, yaw: PI }, out: { x: 34, y: 16, z: -33.6, yaw: 0 } },
    sites: {
      a: site(8, 0, 20, 18, 16), b: site(-26, 8, 13, 16, 14), c: site(12, 14, -13.4, 18, 14), top: site(-19, 24, -29, 10, 10),
      lm: site(9, 14, -22, 3, 3), hide: site(-30, -6, -4, 9, 9), npc: site(30.8, 0, 30), s0: site(6, 0, 12.4), s1: site(10, 14, -8)
    },
    graph: 'a|b > c > top',
    gates: [gate('g1', -5, 18.1, -16.8, -1.47, ['c'], { w: 4.8 }), gate('g2', -38, 14.9, -10.8, 3.0, ['c'], { w: 4.8 })],
    zones: [{ x: -19, y: 24, z: -29, r: 5, pitch: .42, dist: 9 }],               // look the crane in the eye
    checkpoints: [[34, 0, 32], [8, 0, 20], [-26, 8, 13], [12, 14, -16], [-18, 24, -29], [34, 8, -4], [34, 16, -30], [-30, -6, -4], [-10, -6, 22], [-30, 0, 30]],
    secrets: [[10, 14, -28.4], [-41, 0, 36], [37.4, 8, -8.4]],
    chests: [[-33, -6, -7], [-20, 0, -40], [12.6, 14, -28], [-10, -6, -37]],
    nooks: [[10, 14, -28.4], [-41, 0, 36], [37.4, 8, -8.4], [-33, -6, -7], [-10, -6, -37], [-38, 4, -20], [22, 0, 39]],
    find: { id: 'flat_chest', name: 'The Drawn Chest', at: [-28, 8, 16], r: 2, v: 'TRACE', p: { at: { x: -28, y: 8, z: 16 }, shape: [[-1.3, -1.1], [1.3, -1.1], [1.3, 1.1], [-1.3, 1.1], [-1.3, -1.1]], label: 'Walk the creases' } },
    props: ['paper boats', 'fortune folders', 'fan arches', 'inkstone blocks', 'paper lantern foxes'],
    mechanic: { id: 'hinge_fold', family: 'ground tilt' },
    art
  });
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
export const MAPS = solidTops({ kitchen, sky_pastures, shadow_roofs, game_orrery, titanwalk, origami });
