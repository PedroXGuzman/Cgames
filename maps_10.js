// Story maps, packet 10: the Dry Well Farm, the Singing Shaft, the Card Citadel, the Quiet Moon and the Kite
// Monastery. Pure data and functions for layers.js: no imports.
// The first four stand on solid land (map.land, terrain.js); the monastery is rock needles and ropes.
// Collision is the land and `pieces`; art() only draws. Anything solid that art shows on a floor has a hidden block.
// Every gate stands in the only way between two parts of its map. A new way up, drop or door must start and end on
// the same side of each gate (slides and doors that skip a gate only lead back the way a goblin has already been).
// Under low gravity (the moon) a goblin bounds 2.5 u and drifts 7 u, so walls by a gate there are 5 u and more.
const PI = Math.PI, TAU = PI * 2;

/* ================= pieces ================= */
const deck = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const stairs = (pts, o) => ({ k: 'stairs', pts, w: 3, rail: 'both', ...o });
const path = (pts, o) => ({ k: 'path', pts, w: 3, ...o });
const bridge = (a, b, o) => ({ k: 'bridge', a, b, w: 2.6, sag: .3, ...o });
const helix = (x, z, r, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w: 3, y0, y1, a0, sweep, ...o });
const ladder = (x, z, y0, y1, yaw, o) => ({ k: 'ladder', x, z, y0, y1, yaw, ...o });
const zip = (a, b, o) => ({ k: 'zip', a, b, speed: 12, ...o });
const lift = (x, y, z, w, d, to, o) => ({ k: 'lift', x, y, z, w, d, to, speed: 5, mode: 'call', ...o });
const room = (x, y, z, w, d, o) => ({ k: 'room', x, y, z, w, d, h: 4, ...o });
const pad = (x, y, z, to, o) => ({ k: 'pad', x, y, z, to, h: 3, ...o });
const door = (side, at = 0, w = 3.2) => ({ side, at, w, h: 3 });
const hid = (x, y, z, w, h, d) => ({ k: 'block', hide: true, x, z, w, d, y0: y, y1: y + h });   // what a prop blocks
// a small landing where a stair, bridge or spiral meets a floor at an angle: without it there is a sliver to snag on
function docked(pieces) {
  const out = [];
  for (const p of pieces) {
    out.push(p);
    if (p.dock === false || !['stairs', 'bridge', 'helix', 'path'].includes(p.k)) continue;
    let ends;
    if (p.k === 'helix') {
      const at = f => { const t = p.a0 + f * Math.sign(p.sweep); return [p.x + Math.sin(t) * p.r, 0, p.z + Math.cos(t) * p.r]; };
      const n = Math.abs(p.sweep), a = at(0), b = at(n);
      a[1] = p.y0; b[1] = p.y1;
      ends = [[a, at(.2)], [b, at(n - .2)]];
    } else {
      const P = p.k === 'bridge' ? [p.a, p.b] : p.pts, n = P.length - 1;
      ends = [[P[0], P[1]], [P[n], P[n - 1]]];
    }
    ends.forEach(([q, next], i) => {
      if (p.skipDock === i || p.skipDock === 'both') return;
      const L = Math.hypot(q[0] - next[0], q[2] - next[2]) || 1, dx = (q[0] - next[0]) / L, dz = (q[2] - next[2]) / L, d = p.dockDepth ?? 1.4;
      out.push({ k: 'deck', x: +(q[0] + dx * d / 2).toFixed(3), y: q[1], z: +(q[2] + dz * d / 2).toFixed(3), w: p.w ?? 3, d, yaw: +Math.atan2(dx, dz).toFixed(4), thick: .35, skin: p.skin, hold: 'none' });
    });
  }
  return out;
}
const gate = (id, x, y, z, yaw, needs, o) => ({ id, x, y, z, w: 3.2, yaw, needs, ...o });
const site = (x, y, z, w = 3, d = 3) => ({ x, y, z, w, d });
const sw = (flag, k, x, y, z, mode, o) => ({ flag, k, at: [x, y, z], mode, ...o });
const spot = (x, y, z) => ({ x, y, z });

// the parts every map shares: marks, terraces, both portals
function finish(m) {
  const S = m.sites;
  m.marks = {};
  for (const k of ['a', 'b', 'c', 'top', 'lm', 'hide', 'npc', 's0', 's1']) m.marks['q_' + k] = [S[k].x, S[k].y, S[k].z];
  m.marks.gate_in = [m.portals.in.x, m.portals.in.y, m.portals.in.z];
  m.marks.gate_out = [m.portals.out.x, m.portals.out.y, m.portals.out.z];
  m.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), ...S[k] }));
  m.hazard = null;
  m.castles = [];
  m.arrive = { style: 'walk', name: m.name };
  m.leave = { style: 'walk', name: 'The way home' };
  return m;
}

/* ================= drawing helpers ================= */
// an eight sided post or drum
function octa(a, x, y0, y1, z, r, c, kind = 'plain', turn = 0) {
  const s = r * 1.82;
  a.box(x, (y0 + y1) / 2, z, s, y1 - y0, s * .72, c, kind, 0, turn, 0);
  a.box(x, (y0 + y1) / 2 - .004, z, s, y1 - y0, s * .72, c, kind, 0, turn + PI / 2, 0);
  a.box(x, (y0 + y1) / 2 - .008, z, s * .84, y1 - y0, s * .84, c, kind, 0, turn + PI / 4, 0);
}
// a lumpy round thing
function blob(a, x, y, z, r, c, kind = 'plain', ry = 0) {
  a.box(x, y, z, r * 1.6, r * 1.6, r * 1.6, c, kind, 0, ry, 0);
  a.box(x, y, z, r * 2, r, r, c, kind, 0, ry, 0);
  a.box(x, y, z, r, r * 2, r, c, kind, 0, ry, 0);
  a.box(x, y, z, r, r, r * 2, c, kind, 0, ry, 0);
}
// a straight beam from p to q
function beam(a, p, q, t, c, kind = 'plain', glow = false) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], h = Math.hypot(dx, dz), len = Math.hypot(h, dy);
  const rx = -Math.atan2(dy, h), ry = Math.atan2(dx, dz);
  if (glow) a.glow((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, t, t, len, c, rx, ry, 0);
  else a.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, t, t, len, c, kind, rx, ry, 0);
}
// flat paint on a floor
const paint = (a, x, y, z, w, d, c, ry = 0, kind = 'plain') => a.box(x, y + .012, z, w, .02, d, c, kind, 0, ry, 0);
function cloud(a, x, y, z, s, c1, c2) {
  for (let k = 0; k < 5; k++) {
    const r = s * (k ? a.rr(.45, .75) : 1), dx = k ? (k < 3 ? -1 : 1) * a.rr(.6, 1.2) * s : 0, dz = k ? (k % 2 ? -1 : 1) * a.rr(.2, .6) * s : 0;
    a.glow(x + dx, y - k * .05, z + dz, r * 1.7, r * .55, r * 1.5, c1);
    a.glow(x + dx, y + r * .33, z + dz, r * 1.15, r * .3, r, c2, 0, .39, 0);
  }
}
// all of a map's far scenery as one mesh: `build(b)` gets the art context's calls, unlit (glow) or lit
function farOff(a, unlit, build) {
  a.group(0, 0, 0, (lit, glow) => {
    const w = unlit ? glow : lit;
    build({ box: (...q) => w.box(...q), glow: (x, y, z, sx, sy, sz, c, rx = 0, ry = 0, rz = 0) => w.box(x, y, z, sx, sy, sz, c, 'plain', rx, ry, rz), rr: a.rr, pick: a.pick, R: a.R });
  });
}
// a tall tapered rock needle from y0 up to y1, banded
function needle(a, x, z, y0, y1, r, cols, kind = 'stone', lean = 0) {
  const n = Math.max(3, Math.round((y1 - y0) / 3.4));
  for (let i = 0; i < n; i++) {
    const u = (i + 1) / n, h = (y1 - y0) / n, rr = r * (.42 + .58 * u) * a.rr(.88, 1.1);
    const ox = (1 - u) * lean + a.rr(-.25, .25), oz = a.rr(-.25, .25);
    a.box(x + ox, y0 + h * (i + .5), z + oz, rr * 1.75, h + .06, rr * 1.75, cols[i % cols.length], kind, 0, a.rr(0, 1.5), 0);
    if (i % 2 === 0) a.box(x + ox, y0 + h * (i + 1) - .12, z + oz, rr * 1.95, .24, rr * 1.95, cols[(i + 1) % cols.length], kind, 0, a.rr(0, 1.5), 0);
  }
}
/* ================================================================================================
   10. THE DRY WELL FARM: one round mesa of fields with cliffs into the cloud. The dry well is a sinkhole
   in the middle of it: a ledge road cut round its wall, a gallery dug behind it, a root cellar under the
   north fields, a bucket hoist, hanging roots to climb, and a windmill whose sails carry you to the loft
   ================================================================================================ */
const sky_farm = (() => {
  const SAIL = { cx: 14, cy: 21, z: -23, r: 5, period: 12 };
  const sail = i => deck(SAIL.cx, 16, SAIL.z, 3.2, 3.2, { id: 'sail' + i, skin: 'canvas', thick: .3, orbit: { cx: SAIL.cx, cy: SAIL.cy, r: SAIL.r, period: SAIL.period, phase: i * SAIL.period / 3, plane: 'x' } });
  const WELL = 12.6;

  const land = {
    cell: 1, box: [-45, -45, 45, 45], base: -18, y: null, seed: 11, skin: 'turf', rock: 'ochre',
    ops: [
      // THE MESA, ragged round its edge, with soft swells in the fields
      { op: 'level', shape: { at: [0, 0], r: 42, rough: .14 }, y: 8 },
      { op: 'bumps', shape: { at: [0, 0], r: 41 }, amp: .15, freq: .17 },
      { op: 'raise', shape: { at: [-32, -5], r: 1.6 }, y: 11.4, edge: 'slope', run: 6 },   // the scarecrow's knoll
      { op: 'raise', shape: { at: [-7, 34], r: 1 }, y: 9.6, edge: 'slope', run: 4 },
      { op: 'raise', shape: { at: [28, 31], r: 1.5 }, y: 11.2, edge: 'slope', run: 6 },     // the orchard rise
      { op: 'raise', shape: { at: [24, -26], r: 1.2 }, y: 10.8, edge: 'slope', run: 6 },
      { op: 'raise', shape: { at: [-9, -31], r: 1.4 }, y: 10.5, edge: 'slope', run: 6 },
      // the melon hollow: farm terraces stepping down in the south west
      { op: 'steps', shape: { poly: [[-34, 19], [-23, 21], [-17, 29], [-20, 38], [-30, 34]] }, y0: 7.6, y1: 4.4, n: 9 },
      // the creek that ran dry: a gully the lane bridge crosses
      { op: 'dig', shape: { rect: [13.5, 30, 6, 16] }, y: 2 },
      { op: 'dig', shape: { at: [15, 39], r: 5, rough: .3 }, y: 2 },
      { op: 'dig', shape: { at: [15, 21.5], r: 4, rough: .3 }, y: 2 },
      // THE DRY WELL
      { op: 'dig', shape: { at: [0, 0], r: WELL, rough: .08 }, y: -4 },
      // the ledge road, banked against the well wall from the bottom to the north west rim
      { op: 'trail', w: 4.2, skin: 'ledge', pts: [[0, -4, 10.6], [-6.2, -1.4, 8.8], [-10.4, 1.8, 3.4], [-10.6, 4.9, -3], [-8.2, 8, -9.2], [-11, 8, -13]] },
      { op: 'level', shape: { rect: [11, -7.5, 4.6, 7] }, y: 2, },                   // a rock shelf the roots hang to
      // the west edge is straightened where the low ledge hides under it
      { op: 'level', shape: { rect: [-37, 11, 8, 14] }, y: 8 },
      { op: 'level', shape: { rect: [-43, 12, 4, 14] }, y: 2 },
      // the north fields step up to the mill hill (C) and its west tongue over the well
      { op: 'level', shape: { poly: [[13.5, -19.5], [22, -20.5], [32.5, -17], [33, -2], [23, .5], [13.5, -3]] }, y: 16 },
      { op: 'level', site: 'c', margin: .5 },
      { op: 'level', shape: { rect: [9, -16, 10, 6] }, y: 16 },
      // T the windmill's own pinnacle
      { op: 'level', shape: { rect: [14, -34.5, 10, 11] }, y: 26 },
      // X the vane rock
      { op: 'level', shape: { rect: [-23, -20, 16, 13] }, y: 12 },
      // lanes: the terrace road, the vane road, the north road over the tongue, the orchard road round the cliff
      { op: 'trail', w: 4.5, skin: 'lane', pts: [[-5, 8, 34], [-9, 8, 34], [-22, 4.4, 33], [-25, 4.4, 30.5], [-25, 8, 17]] },
      { op: 'trail', w: 4.2, skin: 'lane', pts: [[-27, 8, 1], [-28, 8, -2], [-27, 12, -14.5]] },
      { op: 'trail', w: 4.2, skin: 'lane', pts: [[-22, 12, -24], [-15, 12, -27], [-5.5, 16, -19], [4, 16, -15.5], [10, 16, -14]] },
      { op: 'level', shape: { rect: [-22, -23, 5, 5] }, y: 12 },
      { op: 'trail', w: 3.6, skin: 'lane', pts: [[-18, 8, -35], [-25.5, 8, -32], [-25, 12, -23]] },   // the sheep path back up
      { op: 'trail', w: 5, skin: 'lane', pts: [[24, 8, 12.5], [28, 8, 12], [35.5, 11.6, 6], [36, 12, 2], [36, 12, 0], [36, 16, -8], [31, 16, -9]] },
      { op: 'raise', shape: { rect: [42, -3, 7, 22] }, y: 17 },                       // the pass wall beyond the gate
      { op: 'raise', shape: { at: [-1.6, -23], r: 2.8, rough: .4 }, y: 18.4 },         // and the one on the north road
      { op: 'raise', shape: { rect: [31.6, -.4, 2.8, 6.2] }, y: 18 },                  // and a shoulder of rock on the near side
      { op: 'level', site: 'a', margin: .5 },
      // the gallery: in from the south rim, down behind the well wall, out on to the east shelf
      { op: 'cave', w: 4.6, h: 4.6, rough: .3, skin: 'ledge', pts: [[6, 8, 19], [13.6, 5.6, 14], [15.6, 2, 7], [15.6, 2, -3], [12, 2, -5.5]] },
      { op: 'cave', shape: { rect: [13, 2, 3.4, 3.4] }, y: 2, h: 3.4 },              // a window on to the well
      { op: 'cave', shape: { rect: [19, 2.5, 6, 6] }, y: 2, h: 3.6, skin: 'cellar' },// the seed hoard off the gallery
      // H the root cellar under the north fields, and the shaft that goes up to the vane rock
      { op: 'cave', w: 4.6, h: 4.2, skin: 'cellar', pts: [[-4.6, -4, -7.6], [-8, -5, -12], [-10, -6, -16]] },
      { op: 'cave', shape: { rect: [-11, -19, 9.4, 9.4] }, y: -6, h: 4.6, skin: 'cellar' },
      { op: 'cave', w: 3.4, h: 3.8, skin: 'cellar', pts: [[-14, -6, -19], [-18.4, -6, -19]] },
      { op: 'cave', shape: { rect: [-18.4, -19, 2.8, 3] }, y: -6, h: 40 },
      // what lies on the ground: cracked mud in the well and the creek, straw on the mill hill, boards in the loft
      { op: 'paint', shape: { at: [0, 0], r: 11 }, y: -4, skin: 'mud' },
      { op: 'paint', shape: { rect: [14, 30, 8, 22] }, y: 2, skin: 'mud' },
      { op: 'paint', shape: { rect: [23, -10, 18, 15] }, y: 16, skin: 'straw' },
      { op: 'paint', shape: { rect: [14, -34.5, 10, 11] }, y: 26, skin: 'loft' },
      { op: 'paint', shape: { rect: [-24, 8, 17, 16] }, y: 8, skin: 'field' },
      { op: 'paint', shape: { rect: [-23, -20, 16, 13] }, y: 12, skin: 'wood' },
      // one-cell slots a goblin could drop into and never leave
      { op: 'raise', shape: { rect: [-4.5, -21.5, 1, 1] }, y: 18.4 },
      { op: 'raise', shape: { rect: [-4.5, 11.5, 1, 1] }, y: -3 }
    ]
  };

  const pieces = [
    bridge([8.6, 8, 29.6], [20.2, 8, 24.4], { skin: 'wood', sag: .3, w: 3 }),          // S-O over the creek
    { k: 'climb', a: [10.6, 34.2], b: [10.6, 37.2], y0: 2, y1: 8, yaw: PI / 2, style: 'vine' },     // out of the creek
    { k: 'climb', a: [-41, 12], b: [-41, 16], y0: 2, y1: 8, yaw: -PI / 2, style: 'rock' },           // down to the hidden ledge
    { k: 'climb', a: [8.7, -5.6], b: [8.7, -9.4], y0: -4, y1: 2, yaw: -PI / 2, style: 'vine' },      // the roots
    { k: 'lift', x: -18.5, y: -6, z: -19, w: 3, d: 3, to: [0, 18, 0], speed: 6, mode: 'call', skin: 'iron', shortcut: true },  // H-X
    deck(14, 16, -20, 4, 4, { skin: 'wood', thick: .4 }),                               // boarding step
    { k: 'wall', a: [-1.55, 13.4, -14.3], b: [-2.5, 13.4, -11], h: 5.6, t: .8, skin: 'ledge' },   // a rock rib carried on from g2's near post: no hop round its end over the drop
    sail(0), sail(1), sail(2),
    deck(14, 26, -27.2, 4.4, 5.3, { skin: 'wood', thick: .4 }),                          // loft porch
    deck(5.9, 21, -23, 3.1, 3.2, { skin: 'loft', thick: .4, open: true }),               // the sail nest
    { k: 'pad', kind: 'geyser', x: 18, y: 16, z: -5, to: [13.5, 26, -32], h: 3, r: 1.2 },   // the old pump's gust, C-T
    deck(10.4, 16, -5.8, 6.8, 3, { skin: 'wood', thick: .4 }),                              // the hoist landing
    { k: 'lift', x: 5.8, y: -3.96, z: -5.8, w: 2.4, d: 2.6, pts: [[5.8, 16, -5.8]], look: 'basket', color: '#b4813f', speed: 6, mode: 'call', shortcut: true, when: { flag: 'hoist' } },
    { k: 'door', a: [7.6, -4, 6.4], ayaw: -PI / 2, b: [-3, 8, 29], byaw: PI / 2, color: '#6ac8ff', shortcut: true, when: { flag: 'hoist' } },   // the old drain
    zip([10.6, 26, -29.6], [-21, 12, -20], { shortcut: true }),                          // T-X
    zip([9.4, 26, -37.6], [-24, 8, 9], { shortcut: true }),                             // T-A
    // props you can bump into
    hid(-32, 11.2, -5, .8, 2.6, .8),                                                     // scarecrow
    hid(-32.6, 8, 15.4, 1.8, 1.4, 1.6), hid(-4.8, 8, 29.6, 1.6, 1.4, 1.6), hid(30, 8, 19.4, 1.8, 2, 1.8),   // hay
    hid(4.9, 8, 30.2, 1.2, 1.3, 1.2), hid(30.4, 16, -16.6, 1.4, 1.4, 1.4), hid(28.6, 8, 21, 1.3, 1.3, 1.3),
    hid(36, 8, 19, 5, 4, 6),                                                             // the barn
    hid(-13, 8, 27, .7, 3, .7), hid(-37, 8, 27, .6, 3, .6), hid(-33, 8, -30, .7, 3, .7), hid(39, 8, -22, .6, 3, .6),   // tree trunks
    hid(1.4, -4, -10.6, 2.2, 1.6, 1.6),                                                  // the old spout under the north wall
    hid(-13.8, -6, -22, 1, 1.6, 1),
    ...[[35, 8, -24], [25, 8, -31], [2, 8, -37], [-10, 8, -36]].map(([x, y, z]) => hid(x, y, z, 2.6, 4, 2.6))   // haystacks
  ];

  function art(a) {
    const OCH = ['#b4683c', '#c8804a', '#9a5434', '#d29458', '#8a4a32'];
    const gy = (x, z, under) => a.ground(x, z, under);
    const flatAt = (x, z, y, r = .8) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([i, j]) => Math.abs(gy(x + i, z + j, y + 1) - y) < .2);
    // the well wall: roots, moss and little lamps set into the cliffs round the shaft
    for (let i = 0; i < 40; i++) {
      const t = i / 40 * TAU + .04, c = Math.sin(t), s = Math.cos(t), r = WELL - .35;
      if (gy(c * (WELL + 1.2), s * (WELL + 1.2)) < 7 || gy(c * (WELL - 2), s * (WELL - 2)) > -3) continue;
      const x = c * r, z = s * r;
      if (i % 2) { a.box(x, 6 - (i % 5), z, .24, a.rr(1.4, 3.4), .24, '#5a3a22', 'bark', a.rr(-.2, .2), t, a.rr(-.3, .3)); a.box(x, 7.7, z, 1.3, .5, .34, '#7a9a3a', 'leaf', 0, t, 0); }
      else if (i % 4 === 0) { a.box(x, 3.2, z, .5, .12, .5, '#3a2a20', 'metal', 0, t, 0); a.glow(x, 2.86, z, .34, .46, .34, '#ffc84a', 0, t, 0); }
    }
    // strata of the well, a band of pale stone and one of dark at two depths
    for (let i = 0; i < 56; i++) {
      const t = i / 56 * TAU, x = Math.sin(t) * (WELL + .02), z = Math.cos(t) * (WELL + .02);
      if (gy(Math.sin(t) * (WELL + 1.4), Math.cos(t) * (WELL + 1.4)) < 7 || gy(Math.sin(t) * (WELL - 2.6), Math.cos(t) * (WELL - 2.6)) > -3) continue;
      a.box(x, -.6, z, 1.5, .4, .3, '#e8b070', 'stone', 0, t, 0); a.box(x, -2.9, z, 1.5, .5, .24, '#6a3424', 'stone', 0, t, 0);
    }
    // the dry bed: cracked mud, a last puddle and the bucket ring
    for (let i = 0; i < 40; i++) paint(a, a.rr(-5.6, 5.6), -4, a.rr(-5.6, 5.6), a.rr(.6, 1.6), .08, '#7a4632', a.rr(0, PI));
    for (let i = 0; i < 6; i++) paint(a, -2 + a.rr(-.9, .9), -3.996, 2.4 + a.rr(-.7, .7), a.rr(.6, 1.4), a.rr(.5, 1.1), '#5ab0d8', a.rr(0, 2));
    a.drip(-2, 7, 2.4, '#8ad8ff');
    for (let k = 0; k < 36; k++) { const t = k / 36 * TAU; paint(a, Math.sin(t) * 4.4, -4, Math.cos(t) * 4.4, .8, .12, '#c89068', t); if (k % 2) paint(a, Math.sin(t) * 2.2, -3.998, Math.cos(t) * 2.2, .42, .1, '#c89068', t); }
    // the old drain: stone frames that wake with the hoist
    for (const [x, y, z, s_] of [[8.4, -4, 6.4, 1], [-3.8, 8, 29, -1]]) {
      for (const s of [-1, 1]) a.box(x, y + 1.3, z + s * .95, .5, 2.6, .4, '#8a6a52', 'stone');
      a.box(x, y + 2.85, z, .6, .5, 2.5, '#e8c890', 'stone'); a.box(x + s_ * .2, y + 1.25, z, .12, 2.5, 1.5, '#1a2c3a');
      for (let k = 0; k < 4; k++) a.glow(x + s_ * .1, y + .5 + k * .5, z + Math.sin(k * 2.3) * .4, .05, .14, .5, '#6ac8ff');
    }
    // rock buttresses shoulder the mesa up out of the cloud, so its sides are not one wall
    for (const [x, z, y, r] of [[-44, 30, -2, 3.6], [-47, -2, 3, 3.2], [-44, -20, -7, 3.8], [-30, 44, -5, 3.4], [-6, 47, 1, 2.8], [24, 45, -3, 3.6], [42, 32, 3, 3], [47, 8, -6, 4], [44, -24, 4, 3.2], [-22, -44, 2, 3], [34, -40, -1, 3.4]]) {
      needle(a, x, z, -23, y, r, OCH, 'sand', x < 0 ? 1.4 : -1.4);
      a.box(x, y + .2, z, r * 1.6, .4, r * 1.6, '#9ab048', 'leaf', 0, a.rr(0, 1), 0); blob(a, x, y + 1.1, z, .8, '#7aa03a', 'leaf', a.rr(0, 2));
    }
    // great haystacks and rows of bound sheaves at the back of the fields
    for (const [x, y, z] of [[35, 8, -24], [25, 8, -31], [2, 8, -37], [-10, 8, -36]]) {
      const b = Math.max(y, gy(x, z));
      for (let k = 0; k < 4; k++) octa(a, x, b + k * .7, b + k * .7 + .75, z, 1.55 - k * .34, k % 2 ? '#e0bc58' : '#ecc860', 'sand', k * .5);
      a.box(x, b + 3.2, z, .12, 1, .12, '#6a4426', 'wood');
    }
    for (const [x0, z0, dx, dz, n] of [[37, -14, -1, -2.6, 5], [14, -37, 2.8, -.2, 4], [-22, -32, 2.4, -.4, 3], [-2, 40, 2.4, 0, 3], [21, 36, 2.4, -1.2, 5]]) for (let k = 0; k < n; k++) {
      const x = x0 + dx * k, z = z0 + dz * k, y = gy(x, z);
      if (!(y > 6)) continue;
      for (const s of [-1, 0, 1]) a.box(x + s * .18, y + .55, z, .2, 1.1, .2, '#d8b060', 'sand', 0, k, s * .22);
      a.box(x, y + .55, z, .56, .12, .3, '#a86a2a', 'cloth', 0, k, 0); a.box(x, y + 1.14, z, .66, .2, .4, '#f0d068', 'sand', 0, k, 0);
    }
    // far table-lands standing out of the cloud
    for (const [x, z, y, r] of [[-56, 14, 3, 3.4], [58, -4, 9, 3.6], [-50, 46, -2, 3], [52, 44, 6, 3], [-52, -40, 10, 3.6], [54, -36, 16, 3.2]]) {
      needle(a, x, z, -23, y, r, OCH, 'sand');
      a.box(x, y + .25, z, r * 2, .5, r * 2, '#9ab048', 'leaf', 0, a.rr(0, 1), 0);
      for (let k = 0; k < 3; k++) { const dx = a.rr(-r * .6, r * .6), dz = a.rr(-r * .6, r * .6); a.box(x + dx, y + 1, z + dz, .3, 1.2, .3, '#6a4426', 'bark'); blob(a, x + dx, y + 2, z + dz, a.rr(.7, 1.1), k % 2 ? '#7aa03a' : '#96b84a', 'leaf', a.rr(0, 2)); }
    }
    // dry tufts and flowers over the fields
    for (let i = 0; i < 230; i++) {
      const x = a.rr(-40, 40), z = a.rr(-38, 40), y = gy(x, z);
      if (!(y > 4 && y < 11.6) || Math.hypot(x, z) < WELL + 1 || !flatAt(x, z, y, .5)) continue;
      for (let k = 0; k < 3; k++) a.box(x + (k - 1) * .16, y + .13 + (k % 2) * .05, z + (k % 2) * .14, .08, .28, .08, a.pick(['#d8b060', '#a8a048', '#8a9a3a']), 'leaf', a.rr(-.3, .3), a.R() * 3, a.rr(-.3, .3));
    }
    // ploughed strips in the south and north fields, cart ruts along the lanes
    for (let k = 0; k < 6; k++) for (let i = 0; i < 12; i++) { const x = -18 + i * 1.6, z = 19 + k * 1.7, y = gy(x, z); if (y > 7.5 && flatAt(x, z, y)) paint(a, x, y, z, 1.6, .55, k % 2 ? '#a87040' : '#b88048', 0, 'sand'); }
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) { const x = 16 + i * 1.6, z = -28.5 + k * 1.7 - 8, y = gy(x, z); if (y > 7.5 && flatAt(x, z, y)) paint(a, x, y, z, 1.6, .55, k % 2 ? '#a87040' : '#c8a058', 0, 'sand'); }
    for (const way of [[[0, 33], [-2, 24], [-14, 17], [-18, 12]], [[4, 33], [8, 24], [12, 17], [22, 13]], [[-19, -1], [-19, -9], [-22, -14]], [[21, 22], [28, 15]], [[-16, -30], [-4, -32], [10, -36], [22, -34], [34, -28]], [[-33, 6], [-36, 1], [-35, -1]]])
      for (let k = 0; k + 1 < way.length; k++) {
        const [x0, z0] = way[k], [x1, z1] = way[k + 1], len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
        for (let d = .4, i = 0; d < len; d += 1.5, i++) for (const side of [-.7, .7]) {
          const x = x0 + ux * d + uz * side, z = z0 + uz * d - ux * side, y = gy(x, z);
          if (y > 3 && flatAt(x, z, y, .5)) a.box(x, y + .02, z, .3, .02, i % 3 ? 1.15 : .7, '#8a6438', 'sand', 0, Math.atan2(ux, uz), 0);
        }
      }
    // split rail fence along the creek
    for (let k = 0; k <= 8; k++) { const z = 39 - k * 2.2, x = 18; if (Math.abs(z - 25) > 2.6 && gy(x, z) > 7.4) { const y = gy(x, z); a.box(x, y + .45, z, .2, .9, .2, '#6a4426', 'wood'); a.box(x, y + .72, z - .9, .1, .12, 1.8, '#8a5a2e', 'wood'); } }
    // the creek bed: pale stones and a last green pool
    for (let i = 0; i < 40; i++) { const x = a.rr(11, 16.5), z = a.rr(20, 41); if (Math.abs(gy(x, z, 4) - 2) < .2) a.box(x, 2.08, z, a.rr(.2, .6), .14, a.rr(.2, .5), a.pick(['#e8d0a8', '#c8a878', '#a88860']), 'stone', 0, a.R() * 3, 0); }
    paint(a, 14.5, 2, 37, 2.6, 1.8, '#5ab0a8', .4);

    // carrot field: furrows, leafy tops along the edges, placards on stakes
    for (let i = 0; i < 9; i++) {
      paint(a, -24, 8, 1.4 + i * 1.65, 13.6, .62, '#8a5430', 0, 'sand');
      for (let k = 0; k < 13; k++) {
        const x = -30.3 + k * 1.05 + (i % 2) * .4, edge = x < -29.5 || x > -18.6 || i === 0 || i === 8;
        if (!edge && (k + i) % 3) continue;
        a.box(x, 8.07, 1.4 + i * 1.65, .26, .14, .26, '#e8802a', 'plain', 0, k, 0); a.box(x, 8.2, 1.4 + i * 1.65, .14, .22, .34, '#5aa03a', 'leaf', .3, k, 0);
      }
    }
    for (const [x, z, face] of [[-33.2, 4, '#ffd23a'], [-33.2, 8, '#ff6a5a'], [-33.2, 12, '#6ac8ff'], [-15.2, 13, '#8ae85a']]) {
      const y = gy(x, z);
      a.box(x, y + .7, z, .14, 1.4, .14, '#6a4426', 'wood'); a.box(x, y + 1.5, z, .1, .8, 1.1, '#f4e4b8', 'wood'); a.box(x + (x < -24 ? .07 : -.07), y + 1.55, z, .04, .4, .4, face, 'plain', PI / 4, 0, 0);
    }
    // the scarecrow on his knoll
    const Y = gy(-32, -5);
    a.box(-32, Y + 1.2, -5, .2, 2.4, .2, '#6a4426', 'bark'); a.box(-32, Y + 1.6, -5, 1.9, .16, .16, '#6a4426', 'bark');
    a.box(-32, Y + 1.3, -5, .8, .9, .46, '#c84a3a', 'cloth'); a.box(-32, Y + 2.15, -5, .62, .6, .58, '#e8c070', 'sand'); a.box(-32, Y + 2.55, -5, 1.1, .12, 1.1, '#8a6030', 'sand', 0, .4, 0); a.box(-32, Y + 2.8, -5, .56, .42, .56, '#8a6030', 'sand', 0, .4, 0);
    for (const s of [-1, 1]) { a.box(-32 + s * .14, Y + 2.2, -4.69, .1, .1, .04, '#2a1a10'); a.box(-32 + s * 1.05, Y + 1.55, -5, .34, .34, .34, '#f0d068', 'sand', s, .4, 0); }
    // hay bales
    for (const [x, z, n] of [[-32.6, 15.4, 1], [-4.8, 29.6, 1], [30, 19.4, 2]]) for (let k = 0; k < n; k++) {
      const y = gy(x, z);
      a.box(x, y + .7 + k * .9 - k * .002, z, 1.7 - k * .3, 1.2 - k * .3, 1.5 - k * .2, '#ecc860', 'sand', 0, k * .5, 0);
      a.box(x, y + .7 + k * .9, z, .14, 1.23 - k * .3, 1.53 - k * .2, '#a86a2a', 'cloth', 0, k * .5, 0);
    }
    // seed barrels, and more in the seed hoard off the gallery
    for (const [x, z, under] of [[4.9, 30.2], [30.4, -16.6], [-13.8, -22, -4], [20.6, 3.4, 4], [20.6, 5, 4]]) {
      const y = gy(x, z, under);
      octa(a, x, y, y + 1.2, z, .55, '#a8703a', 'wood'); for (const h of [.25, .95]) octa(a, x, y + h, y + h + .1, z, .6, '#4a4048', 'metal'); a.box(x, y + 1.24, z, .7, .08, .7, '#f0d880', 'sand', 0, .5, 0);
    }
    for (let i = 0; i < 5; i++) a.box(17.2 + i * 1.2, 2.35, 5.2, .9, .7, .7, '#e8d8b0', 'cloth', 0, i, 0);
    a.glow(19, 4.6, 2.6, .3, .4, .3, '#ffd27a', 0, .7, 0); a.glow(16.9, 4.4, -1.4, .3, .4, .3, '#ffd27a'); a.glow(16.9, 6, 9, .3, .4, .3, '#ffd27a');
    // pumpkin patch beside the start lane, vines and all
    for (let i = 0; i < 11; i++) {
      const x = -6 - (i % 6) * 2.3 - (i > 5 ? .9 : 0), z = i > 5 ? 40 : 38.2 - (i % 3) * .5, y = gy(x, z), r = .45 + (i % 3) * .2;
      if (!(y > 3)) continue;
      octa(a, x, y, y + r * 1.3, z, r, i % 3 ? '#f08a28' : '#e0701c', 'plain', i); a.box(x, y + r * 1.45, z, .14, .3, .14, '#5a7a2a', 'bark', .2, i, 0);
      a.box(x + .7, y + .08, z + .1, 1.2, .08, .16, '#5a7a2a', 'leaf', 0, i, 0); a.box(x + 1, y + .12, z + .3, .5, .05, .4, '#7aa03a', 'leaf', 0, i, 0);
    }
    // melons in the hollow
    for (let i = 0; i < 16; i++) { const x = -31 + (i % 5) * 2.6 + (i % 2), z = 23 + Math.floor(i / 5) * 3.6, y = gy(x, z); if (y > 3 && y < 7.6) { blob(a, x, y + .35, z, .36, i % 2 ? '#7ab048' : '#5a8a3a', 'leaf', i); a.box(x, y + .75, z, .1, .2, .1, '#4a6a2a'); } }
    // the last sunflowers, hanging their heads beside the lane
    for (let i = 0; i < 40; i++) {
      const x = 3.6 + (i % 5) * 1.35 + (i % 2) * .3, z = 15.5 + Math.floor(i / 5) * 1.45, y = gy(x, z);
      if (!(y > 7) || !flatAt(x, z, y, .4)) continue;
      const h = 1.1 + (i * 7 % 5) * .14;
      a.box(x, y + h / 2, z, .09, h, .09, '#6a8a2a', 'leaf'); a.box(x + .16, y + h * .5, z, .34, .06, .2, '#7aa03a', 'leaf', 0, i, .3);
      a.box(x, y + h + .08, z + .06, .46, .46, .1, '#ffcc30', 'plain', .35, 0, .785); a.box(x, y + h + .08, z + .14, .2, .2, .08, '#6a4018', 'plain', .35, 0, 0);
    }
    // apple trees on the orchard rise and along the far edges
    for (const [x, z, s] of [[28, 30, 1.1], [34, 26, 1], [31, 23.2, .8], [27, 35, .9], [36, 32, 1], [-12, 39, .8], [39, 10, .9], [-13, 27, 1.2], [-37, 27, 1], [-33, -30, 1.1], [39, -22, 1]]) {
      const y = gy(x, z);
      if (!(y > 3)) continue;
      a.box(x, y + 1.3 * s, z, .42 * s, 2.6 * s, .42 * s, '#6a4426', 'bark');
      blob(a, x, y + 3.2 * s, z, 1.3 * s, '#6a9a3a', 'leaf', x); blob(a, x + .8 * s, y + 2.8 * s, z + .5, .8 * s, '#86b04a', 'leaf', z);
      for (let k = 0; k < 5; k++) a.box(x + Math.sin(k * 1.3) * 1.3 * s, y + (2.8 + (k % 3) * .4) * s, z + Math.cos(k * 1.3) * 1.3 * s, .28, .28, .28, '#e8482a', 'plain', 0, k, 0);
    }
    paint(a, 24, 8, 18, 3.2, 8, '#8a9a3a', .1, 'leaf');
    for (let i = 0; i < 24; i++) { const x = a.rr(20, 28), z = a.rr(14, 22); if (flatAt(x, z, 8, .3)) paint(a, x, 8.004, z, a.rr(.2, .5), a.rr(.2, .5), a.pick(['#fff2a8', '#ffffff', '#c8e86a']), a.R()); }
    // the red barn at the orchard's edge
    a.box(36, 10.2, 19, 5, 4.4, 6, '#c0442e', 'wood'); for (const s of [-1, 1]) a.box(36 + s * 1.45, 13.2, 19, 3.5, .5, 6.8, '#5a3a3a', 'roof', 0, 0, s * -.6);
    a.box(33.45, 9.6, 19, .12, 2.6, 2.4, '#f4e4c8', 'wood'); for (const s of [-1, 1]) beam(a, [33.36, 8.5, 19 - s * 1], [33.36, 10.7, 19 + s * 1], .16, '#c0442e', 'wood'); a.glow(33.4, 12.4, 19, .1, .8, .8, '#ffd27a');
    // the lane: ruts, stones, a signpost
    for (const x of [-1.2, 1.2]) paint(a, x, 8, 35, .5, 7, '#a87a48', 0, 'sand');
    a.box(5.4, 9, 36, .18, 2, .18, '#6a4426', 'wood'); a.box(4.9, 9.8, 36, 1.3, .4, .12, '#e8c478', 'wood', 0, 0, .1); a.box(5.8, 9.3, 36, 1.1, .36, .12, '#e8c478', 'wood', 0, 0, -.12);
    // the vane rock: rail posts, a weather vane and the windsock
    for (const z of [-25.6, -14.4]) for (const x of [-30.4, -27.8]) a.box(x, 12.8, z, .3, 1.6, .3, '#6a4426', 'wood');
    a.box(-30, 14.5, -25, .2, 5, .2, '#4a4048', 'metal'); a.box(-30, 17.2, -25, 2.2, .14, .14, '#e8b83a', 'metal'); a.box(-28.8, 17.2, -25, .5, .6, .1, '#e8b83a', 'metal', 0, 0, .785); a.box(-31.1, 17.2, -25, .4, .9, .1, '#c0442e', 'metal');
    const sock = a.group(-30, 16.4, -25, b => { for (let i = 0; i < 5; i++) b.box(.4 + i * .45, -i * .04, 0, .46, .7 - i * .11, .7 - i * .11, i % 2 ? '#f4f0e0' : '#e8582a', 'cloth'); });
    a.anim((dt, t) => { sock.rotation.y = .6 + Math.sin(t * .7) * .5; sock.rotation.z = -.15 + Math.sin(t * 2.3) * .08; });
    // green pipes that wait to gurgle
    beam(a, [6, 9, 12.6], [6.6, -3.4, 10.8], .34, '#4a8a6a', 'metal'); beam(a, [6.6, -3.4, 10.8], [4.6, -3.8, 8], .34, '#4a8a6a', 'metal');
    a.box(17.5, 16.5, -4.2, .9, 1.4, .9, '#4a8a6a', 'metal'); beam(a, [17.5, 17.1, -4.2], [18.3, 16.6, -5.4], .24, '#4a8a6a', 'metal');

    // the hoist: a great wheel on a beam over the bucket
    for (const x of [4.1, 7.5]) { a.box(x, 7, -8, .4, 26, .4, '#6a4426', 'wood'); for (let y = -4; y < 18; y += 4) a.box(x, y, -8, .5, .16, .5, '#4a4048', 'metal'); }
    a.box(5.8, 20, -8, 3.8, .4, .4, '#6a4426', 'wood'); a.box(5.8, 20, -6.9, .3, .3, 2, '#4a4048', 'metal');
    const wheel = a.group(5.8, 20, -5.8, b => { for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(0, Math.cos(t) * 1.5, Math.sin(t) * 1.5, .3, .22, .84, '#8a5a2e', 'wood', t, 0, 0); if (i % 2 === 0) b.box(0, Math.cos(t) * .75, Math.sin(t) * .75, .14, 1.5, .14, '#b4813f', 'wood', t, 0, 0); } });
    a.anim((dt, t) => { wheel.rotation.x = t * .35; });

    // the working wheel: three canvas sails whose tips you stand on, turning with the floors
    const hubZ = SAIL.z - 1.95;
    const wheelArt = a.group(SAIL.cx, SAIL.cy, hubZ, b => {
      for (let i = 0; i < 3; i++) {
        const t = i * TAU / 3, s = Math.sin(t), c = Math.cos(t), at = d => [s * d, -c * d];
        const p = at(2.5); b.box(p[0], p[1], 0, .3, 5, .24, '#6a4426', 'wood', 0, 0, t);
        for (let k = 0; k < 4; k++) { const q = at(1.3 + k * .8); b.box(q[0] + c * .55, q[1] + s * .55, -.04, 1.2, .72, .08, k % 2 ? '#e8582a' : '#f8ecd0', 'cloth', 0, 0, t); }
        const e = at(5); b.box(e[0], e[1] - .26, .5, .2, .2, 1.3, '#6a4426', 'wood');
      }
      b.box(0, 0, 0, 1.1, 1.1, .8, '#8a5a2e', 'wood', 0, 0, .4); b.box(0, 0, .45, .5, .5, .2, '#e8b83a', 'metal', 0, 0, .8);
    });
    a.anim((dt, t) => { wheelArt.rotation.z = TAU * t / SAIL.period; });
    a.box(SAIL.cx, SAIL.cy, hubZ - 1.2, .9, .9, 2.4, '#6a4426', 'wood');

    // THE OLD WINDMILL: a tower from the clouds, taller than everything, with four slow sails
    const TX = 14, TZ = -43.6;
    for (let i = 0; i < 14; i++) {
      const y = -23 + i * 4, r = 5.6 - i * .2;
      octa(a, TX, y, y + 4.02, TZ, r * .66, i % 2 ? '#fff6de' : '#ffe8c4', 'plain', i * .06);
      if (i % 2 === 0) octa(a, TX, y + 3.7, y + 4.1, TZ, r * .72, '#c8603a', 'wood', i * .06);
    }
    for (const [y, dx] of [[24.5, 1.2], [29, 0]]) { a.box(TX + dx, y + 3, TZ + 3 - y * .02, 1.1, 1.7, .2, '#4a2a22', 'wood'); a.glow(TX + dx, y + 3, TZ + 3.12 - y * .02, .72, 1.3, .1, '#ffd27a'); }
    for (let k = 0; k < 5; k++) octa(a, TX, 33 + k * 1.3, 34.35 + k * 1.3, TZ, 3.5 - k * .72, k % 2 ? '#a8302a' : '#c83a2a', 'roof', k * .3);
    a.box(TX, 40.6, TZ, .2, 2.4, .2, '#e8b83a', 'metal'); a.box(TX + .7, 41.3, TZ, 1.4, .7, .1, '#e8582a', 'cloth');
    const big = a.group(TX, 33, TZ + 3.9, b => {
      for (let i = 0; i < 4; i++) {
        const t = i * PI / 2 + .3, s = Math.sin(t), c = Math.cos(t), at = d => [s * d, -c * d];
        const p = at(5.8); b.box(p[0], p[1], i * .012, .42, 11.6, .3, '#5a3a22', 'wood', 0, 0, t);
        for (let k = 0; k < 8; k++) { const q = at(2.8 + k * 1.15); b.box(q[0] + c * 1.25, q[1] + s * 1.25, -.06 + i * .012, 2.3, .2, .12, '#8a5a2e', 'wood', 0, 0, t); }
        for (let k = 0; k < 4; k++) { const q = at(3.3 + k * 2.3); b.box(q[0] + c * 1.25, q[1] + s * 1.25, -.16 + i * .012, 2.2, 2.2, .06, k % 2 ? '#e8d8b8' : '#fff4dc', 'cloth', 0, 0, t); }
      }
      b.box(0, 0, .2, 1.6, 1.6, 1.2, '#a8603a', 'wood', 0, 0, .785);
    });
    a.anim((dt, t) => { big.rotation.z = -t * .22; });
    // loft rails and sacks of flour
    for (const x of [9.4, 18.6]) for (let z = -39; z <= -30; z += 2.3) a.box(x, 26.6, z, .26, 1.2, .26, '#8a5a2e', 'wood');
    for (const [x, z] of [[18, -30], [18.1, -33.6], [10, -32]]) blob(a, x, 26.6, z, .62, '#fff2cc', 'plain', a.rr(0, 2));
    // the root cellar: shelves of roots, dangling onions, a candle
    for (let k = 0; k < 3; k++) { a.box(-7, -5.2 + k * 1, -20.6, .5, .12, 3, '#8a5a2e', 'wood'); for (let i = 0; i < 5; i++) a.box(-7.05, -4.96 + k * 1, -21.8 + i * .6, .34, .36, .34, a.pick(['#e8802a', '#c85a8a', '#e8d070', '#a8d060']), 'plain', 0, i, 0); }
    for (let i = 0; i < 6; i++) a.box(-13 + i * .9, -2.3, -22.8, .4, .5, .4, i % 2 ? '#d8a050' : '#f0e0c0', 'cloth', 0, i, 0);
    a.box(-9, -5.75, -22.4, .3, .5, .3, '#f4ecd8'); a.fire(-9, -5.4, -22.4, ['#ffb347', '#ff7a2a'], .5);
    a.glow(-13.6, -2.4, -16, .26, .34, .26, '#ffc84a'); a.glow(-8.2, -1.4, -12, .26, .34, .26, '#ffc84a');
    // roots come through every dug ceiling
    for (const [x, y, z] of [[-11, -1.6, -17], [-9, -1.6, -20.5], [-13, -1.6, -21], [-6, .2, -10], [15.8, 6.4, 0], [16.4, 6.4, 6], [22, 5.4, 6]]) a.box(x, y - .4, z, .14, a.rr(.5, 1.1), .14, '#8a5a32', 'bark', a.rr(-.3, .3), 0, a.rr(-.3, .3));
    // the sleeping stone in the orchard and its one bucket
    blob(a, 28.6, 8.1, 21, .62, '#9a9ab0', 'stone', .5); for (const s of [-1, 1]) a.box(28.6 + s * .22, 8.45, 21.62, .24, .05, .05, '#3a3a48');
    // the mill floor: a great millstone ring, spilled grain and chalk tallies
    for (let k = 0; k < 28; k++) { const t = k / 28 * TAU; paint(a, 23 + Math.sin(t) * 4.6, 16, -10 + Math.cos(t) * 4.6, 1.06, .5, k % 2 ? '#d8d0c0' : '#c0b4a0', t, 'stone'); }
    for (let k = 0; k < 8; k++) { const t = k / 8 * TAU; paint(a, 23 + Math.sin(t) * 2.3, 16 + k * .001, -10 + Math.cos(t) * 2.3, .2, 4, '#b47840', t, 'wood'); }
    for (let i = 0; i < 70; i++) { const t = a.rr(0, TAU), r = a.rr(0, 1) * 2.4, c = i % 2 ? [27.6, -5.2] : [18.6, -15]; paint(a, c[0] + Math.sin(t) * r, 16.004, c[1] + Math.cos(t) * r, a.rr(.12, .34), a.rr(.08, .2), a.pick(['#fff0a0', '#ffe070', '#fff8d0']), a.R() * 3); }
    for (let i = 0; i < 6; i++) paint(a, 28.4, 16, -15 + i * .34, i === 5 ? .1 : .9, .1, '#fff6e8', i === 5 ? .9 : 0);
    // a broken stone spout juts from the north wall of the well: the last drip it has
    a.box(1.4, -3.3, -10.8, 2.2, 1.4, 1.6, '#b07858', 'crack'); a.box(1.4, -2.45, -10.4, 1.4, .34, 2.2, '#e8c890', 'stone'); a.box(1.4, -2.24, -10.4, .8, .1, 2.1, '#5ab0d8'); a.drip(1.4, -2.5, -9.2, '#8ad8ff');
    // washing strung across the mouth of the well
    for (const [p, q] of [[[-13.5, 10, 5], [13.5, 10, 3]]]) { beam(a, p, q, .07, '#d8c090', 'cloth'); for (const e of [p, q]) a.box(e[0], 9, e[2], .2, 2.2, .2, '#6a4426', 'wood'); for (let k = 2; k < 15; k++) { const u = k / 16; a.box(p[0] + (q[0] - p[0]) * u, p[1] - .5, p[2] + (q[2] - p[2]) * u, .8, a.rr(.6, 1.1), .1, a.pick(['#e8582a', '#f4f0e0', '#6ac8ff', '#ffd23a']), 'cloth'); } }
    // the hidden ledge under the west rim: a cairn and a picnic nobody finished
    for (let k = 0; k < 4; k++) a.box(-44 + (k % 2) * .08, 2.18 + k * .3, 8.4, .9 - k * .16, .3, .8 - k * .14, k % 2 ? '#c8a078' : '#e0bc90', 'stone', 0, k);
    paint(a, -42.6, 2, 17.6, 1.8, 1.8, '#e8582a', .3, 'cloth'); a.box(-42.6, 2.2, 17.6, .5, .4, .5, '#e8c478', 'wood', 0, .6, 0);
    // the far farm: soft clouds far below and lonely table-lands
    farOff(a, true, f => { for (let i = 0; i < 26; i++) { const t = a.rr(0, TAU), r = a.rr(30, 52), x = Math.sin(t) * r, z = Math.cos(t) * r; cloud(f, x, a.rr(-21, -19.5), z, a.rr(2, 4), '#f0c498', '#ffecd0'); } });
    for (const [x, y, z] of [[-60, 8, -40], [58, 18, -54], [-52, 24, -66]]) { a.far(x, y, z, 20, 6, 14, '#c8804a', 'sand'); a.far(x, y + 3.4, z, 21, .8, 15, '#9ab048', 'leaf'); a.far(x, y - 6, z, 12, 7, 9, '#a8603a', 'sand'); a.far(x + 4, y + 8, z, 1, 9, 1, '#f0e4cc'); for (let k = 0; k < 4; k++) a.far(x + 4, y + 12.5, z + .6, .4, 8, .2, '#fff4dc', 'cloth', 0, 0, k * PI / 4); }
    a.sparkle(14, 23, -23, 6, ['#fff2a8', '#ffffff'], 2, .3);
    a.sparkle(0, -1, 0, 7, ['#ffd890', '#fff0c8'], 1.4, .5);
  }

  return finish({
    id: 'sky_farm', name: 'The Dry Well Farm', line: 'No rain since the landlord took it back. Follow the well down.', cast: 'seed', feel: 'open',
    theme: { sky: ['#2f6cc0', '#ffd49c'], fog: [52, 150], sun: '#fff0c0', light: [1, .9, .74], air: ['#ffe0a8', '#fff4d8'], abyss: { type: 'cloud', colors: ['#cf8e6c', '#f0c498', '#ffecd0'] } },
    floorY: -22, land, bottomless: [{ rect: [0, 0, 90, 90] }],
    palette: { top: '#d09a5a', side: '#b06a40', under: '#77402f', trim: '#f4dea8', pattern: 'sand' },
    skins: {
      turf: { top: '#c0ac4e', side: '#a8623a', under: '#70402c', trim: '#d8d460', pattern: 'leaf' },
      mud: { top: '#b88058', side: '#70402e', under: '#46261e', trim: '#e8b080', pattern: 'stone' },
      straw: { top: '#e8c46a', side: '#b47840', under: '#7a4a30', trim: '#fbe8a8', pattern: 'sand' },
      field: { top: '#b8804a', side: '#a86238', under: '#70402c', trim: '#f4dea8', pattern: 'sand' },
      ochre: { top: '#c4824a', side: '#aa6038', under: '#5a3024', trim: '#e8b070', pattern: 'stone' },
      lane: { top: '#e0c094', side: '#a4724e', under: '#6e4634', trim: '#f6e2bc', pattern: 'sand' },
      ledge: { top: '#d89a68', side: '#8a4a34', under: '#5a3028', trim: '#f0c890', pattern: 'stone' },
      cellar: { top: '#8a5e40', side: '#8a5a40', under: '#3a241a', trim: '#c89060', pattern: 'sand' },
      wood: { top: '#c48c48', side: '#8a5a2e', under: '#5c3a20', trim: '#f0cc80', pattern: 'wood' },
      iron: { top: '#8a7a70', side: '#54443c', under: '#342a26', trim: '#e8b83a', pattern: 'metal' },
      loft: { top: '#d86a48', side: '#a04230', under: '#6a2a22', trim: '#fff0d0', pattern: 'wood' },
      canvas: { top: '#fff0d0', side: '#e8582a', under: '#a8422a', trim: '#e8582a', pattern: 'cloth' }
    },
    pieces: docked(pieces),
    flags: ['hoist'],
    switches: [sw('hoist', 'lever', 12, 16, -6.6, 'once')],
    volumes: [],
    lights: [],
    graph: 'a+b > c > top',
    gates: [gate('g1', 36, 12, 1, PI, ['a', 'b'], { w: 5.8 }), gate('g2', -.75, 16, -17.2, 1.3, ['a', 'b'], { w: 5 })],
    start: [0, 8, 36], exit: [-24, 12, -20],
    portals: { in: { x: 0, y: 8, z: 38.2, yaw: PI }, out: { x: -24.2, y: 12, z: -23.5, yaw: PI / 2 } },
    sites: {
      a: site(-24, 8, 8, 16, 16), b: site(0, -4, 0, 14, 14), c: site(23, 16, -10, 16, 14), top: site(14, 26, -33, 9, 9),
      lm: site(14, 16, -19.6, 4, 4), hide: site(-11, -6, -19, 8, 8), npc: site(-3, 8, 32), s0: site(0, -4, -8.5), s1: site(-13.5, 8, -.6)
    },
    zones: [
      { x: 0, y: 8, z: 36, r: 5, yaw: -.16, pitch: .17, dist: 9 },
      { x: 0, y: -4, z: 0, r: 8, h: 1.4, pitch: .7, dist: 8.8 },
      { x: 23, y: 16, z: -11, r: 8, pitch: .46, dist: 8.8 }
    ],
    checkpoints: [[0, 8, 36], [-24, 8, 8], [0, -4, 2], [23, 16, -10], [-23, 12, -20], [24, 8, 18], [-11, -6, -19], [14, 26, -32]],
    secrets: [[14, 26, -38.4], [5.6, 21, -23], [-14.8, -6, -16], [-43, 2, 17]],
    nooks: [[-43, 2, 17], [-43.4, 2, 9.4], [22, 2, 5.5], [13.5, 2, 38], [5.6, 21, -23], [14, 26, -38.4], [-14.8, -6, -16]],
    chests: [[20.6, 2, 1], [-42.6, 2, 7], [-9, -6, -16.5], [13, 2, 22]],
    find: { id: 'farm_stone', name: 'The Sleeping Stone', at: [28.6, 8, 19.6], r: 2, v: 'CARRY', p: { at: spot(19.5, 8, 14), to: spot(28.6, 8, 19.6) } },
    mechanic: { id: 'sail_wheel', family: 'orbit sweep' },
    props: ['scarecrow', 'hay bales', 'seed barrels', 'pumpkin patch', 'carrot placards', 'bucket hoist', 'canvas windmill', 'red barn'],
    art
  });
})();

/* ================================================================================================
   20. THE SINGING SHAFT: one mass of rock with a shaft sunk through it to deep blue water, its roof
   closing to a single hole of sky. Grottoes and winding tunnels are dug into its walls all the way down
   to the song pool, where an echo ride goes back up
   ================================================================================================ */
const river_caves = (() => {
  // the echo bells (each with its cluster of crystals)
  const BELLS = [[-3, 16, 33.2], [33.4, 8, 7.8], [-13.6, -4, -17], [20.4, 2, -23]];
  // the ways cut through the rock, [x, floor, z]; the rock art follows them too
  const WAYS = {
    lip: [[-24, 24, 30], [-22, 24, 33], [-18, 23, 36], [-10, 19, 37], [-6, 16, 31]],          // S down to A
    horn: [[10, 16, 24.5], [15, 12.5, 20], [18, 11, 18], [24, 11, 16], [28, 8, 10], [28, 8, 7]],   // A to B (g1)
    deep: [[28, 8, -8], [28, 8, -12], [27, 5, -18], [25, 2, -23]],                            // B to D
    song: [[22, 2, -33.5], [17, .6, -39], [11, -2, -39.6], [6, -4, -35.5]],                           // D down to C
    high: [[19, 2, -29.5], [15.6, 2, -29.5]],                                      // D out on to the arch
    eel: [[-27, 6, -13], [-28, 5.2, -18], [-28, 3, -23], [-26, 1.2, -27], [-22.5, 0, -29], [-19.5, 0, -28.6], [-17, -1.4, -24.4], [-12, -4, -22]],   // T to C (g2)
    newt: [[-19, -8, 5], [-18, -8, -5], [-17.5, -6, -11], [-14, -4, -16]],                      // H to C (g3)
    crack: [[9, 16, 31], [14, 18, 36], [22, 21, 38], [29, 24, 34]],                           // A up to X
    mouth: [[-3, 16, 20], [-3, 16, 11]],                                                    // A out on to the shaft
    west: [[-16, 11, -7.8], [-18.6, 10, -10.6], [-22.6, 7.6, -13], [-25.6, 6, -13.4]],                 // the arch's far end to T
    stair: [[-41.5, 24, -9], [-36.6, 24, -2], [-36.6, 24, 1], [-42, 24, 9], [-42, 24, 13], [-35.5, 24, 21], [-33, 24, 27]],                   // the chimney head to the lip
    veil: [[-20.4, 23.4, 35.6], [-19, 22, 40], [-14.6, 22, 41.6]]
  };
  const way = (name, w = 5.2, h = 6, more) => ({ op: 'cave', pts: WAYS[name], w, h, rough: .35, ...more });
  const rc = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
  const hole = (x0, z0, x1, z1, y, h, more) => ({ op: 'cave', shape: rc(x0, z0, x1, z1), y, h, rough: .5, ...more });
  const ring = (cx, cz, r, n = 24) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.sin(i / n * TAU) * r, cz + Math.cos(i / n * TAU) * r]);

  const land = {
    cell: 1, box: [-45, -45, 45, 45], base: -12, y: 30, seed: 20, skin: 'rock', rock: 'shale', lantern: [3.6, 7.5],
    bands: [{ above: -16, skin: 'deepbed' }, { above: 3, skin: 'midbed' }, { above: 15, skin: 'highbed' }],
    ops: [
      { op: 'paint', shape: rc(-45, -45, 45, 45), walk: false },                      // the mountain above is never floor
      // THE SHAFT, open to the sky, with deep water in it
      { op: 'cave', shape: { at: [-2, -2], r: 12.4, rough: .08 }, y: -10, h: 60, rough: 0 },
      { op: 'roof', shape: { line: ring(-2, -2, 11.5), w: 11 }, y: 31, thick: 3, under: 'stalactite' },
      // the chambers
      hole(-7, 18, 11, 34, 16, 9, { dome: 3, skin: 'violet' }),                                       // A upper grotto
      hole(20, -10, 36, 10, 8, 10, { skin: 'rose' }),                                                   // B horn gallery
      hole(27, 8, 33, 25, 8, 22, { skin: 'rose' }),                                                     // and the tall end of it under X
      hole(-17, -37, 13, -11, -4, 16, { skin: 'blue', rough: .3 }),                               // C song pool
      hole(16, -35, 32, -21, 2, 8, { skin: 'crystal' }),                              // D crystal room
      hole(32, -30, 42, -26, 2, 5, { skin: 'crystal' }),                              // its unlit ledge
      hole(-34, -18, -22, -3, 6, 8, { skin: 'teal' }),                                 // T eel shelf
      hole(-34, -4, -21, 2, 6, 8, { skin: 'teal' }),                                   // and its ledge over the hollow
      hole(-25, 2, -15, 13, -8, 6, { skin: 'newt' }),                                 // H newt hollow
      hole(-28, 6, -24, 10, -8, 4, { skin: 'newt' }),                                 // the newts' back room
      hole(-32, 11, -17, 24.4, -8, 40, { skin: 'newt' }),                             // the chute that drops into it
      hole(-37, 24, -23, 36, 24, 30, { skin: 'lip', rough: 0 }),                      // S the lip
      hole(28, 25, 40, 36, 24, 30, { skin: 'lip', rough: 0 }),                        // X the high crack
      { op: 'dig', shape: { line: [[-7, -9], [-11, 2], [-22.6, 15], [-24.8, 21]], w: 5 }, y: 17 },   // the slot the echo lift rides
      // the tunnels
      way('lip'), way('horn'), way('deep'), way('song'), way('high', 4.4, 5), way('eel'), way('newt', 5, 5.6),
      way('crack'), way('mouth', 3.4, 4.6), way('west', 4.6, 5.6), way('veil', 3.6, 4),
      hole(-19, 39, -10, 43.6, 22, 5, { skin: 'crystal' }),                           // a room nobody has lit
      // the chimney up from the eel shelf: two crystal faces and the way home over the top
      hole(-39, -15, -34, -7, 15, 30),
      hole(-44, -15, -39, -5, 24, 8),
      way('stair', 4.4, 5.4),
      // room over the foot of each crystal face, so a climber does not meet the roof
      hole(-24.6, 2, -20.4, 4.6, -8, 20, { skin: 'newt', rough: 0 }),
      hole(-34, -14.6, -31.6, -7.4, 6, 20, { skin: 'teal', rough: 0 }),
      hole(12.6, -31.6, 16.4, -27.4, 2, 5, { skin: 'crystal', rough: 0 }),            // the arch's landing
      // a rock lookout in the song pool's wall, the chasm past the horns and the moss ledge beyond it
      { op: 'level', shape: rc(-17, -32, -13, -26), y: 2 },
      hole(35, -8, 38, 8, -9, 40),
      hole(38, -5, 43, 6, 8, 9, { skin: 'moss' }),
      { op: 'paint', shape: rc(-17, -37, 13, -11), y: -4, skin: 'blue' },
      // a fin of rock along the ledge past the arch (over the newt tunnel): without it a roll off
      // the ledge lands behind the newt gate with no room cleared
      { op: 'roof', shape: { line: [[-14.6, -10.6], [-16, -12.4], [-18, -12.7], [-19.8, -14.6], [-21.6, -15.2]], w: 1.8 }, y: 1, thick: 13.5, under: 'stalactite' },
      { op: 'paint', shape: { line: [[-14.6, -10.6], [-16, -12.4], [-18, -12.7], [-19.8, -14.6], [-21.6, -15.2]], w: 1.8 }, y: 14.5, walk: false }
    ]
  };

  const pieces = [
    // the natural rock arch over the water, from A to the west wall
    bridge([-3, 16, 11.2], [-15.8, 11, -7.6], { skin: 'arch', sag: .15, w: 3.4, skipDock: 1 }),
    // the arch over the song pool, from the crystal room to the lookout
    bridge([13.1, 2, -29.5], [-13.4, 2, -29.5], { skin: 'arch', sag: .15, w: 2.8 }),
    // crystal faces: up out of the newt hollow, and up the chimney
    { k: 'climb', a: [-24, 2], b: [-21, 2], y0: -8, y1: 6, yaw: 0, style: 'ice' },
    { k: 'climb', a: [-34, -13], b: [-34, -9], y0: 6, y1: 15, yaw: PI / 2, style: 'ice' },
    { k: 'climb', a: [-39, -13], b: [-39, -9], y0: 15, y1: 24, yaw: PI / 2, style: 'ice' },
    zip([-31, 24, 24.8], [-19, -8, 9], { speed: 11 }),                                          // S-H slide
    zip([30.4, 24, 25], [30, 8, 8.6], { shortcut: true, when: { flag: 'line' } }),              // X-B
    // a stone slab stands along the high crack's drop until the home line is let down from below
    { k: 'block', x: 30.5, z: 25.2, w: 8, d: .7, y0: 24, y1: 26.4, skin: 'rock', when: { flag: 'line', to: [0, -2.45, 0], secs: 1.2 } },
    { k: 'lift', x: -6, y: -3.96, z: -13.2, w: 2.6, d: 2.4, pts: [[-6, 25, -11], [-11, 25.4, 2], [-22.6, 25.4, 15.4], [-24.6, 24, 22.8]], speed: 10, mode: 'call', skin: 'echo', shortcut: true, when: { flag: 'echo_lift' } },   // C-S
    // the two moss bridges over the chasm: only one holds at a time (quest switch)
    deck(36.5, 8, 3.2, 3.4, 3, { id: 'q_swapA', skin: 'moss', thick: .35 }),
    deck(36.5, 8, -2, 3.4, 3, { id: 'q_swapB', skin: 'moss', thick: .35, on: false }),
    // props you can bump into
    ...BELLS.flatMap(([x, y, z]) => [hid(x - 1.25, y, z - .3, .4, 1.6, .4), hid(x + 1.25, y, z - .3, .4, 1.3, .4), hid(x, y, z - .8, .4, 2.2, .4)]),
    hid(17.6, 2, -22.6, 1.3, 2.2, 1.3), hid(30.4, 2, -22.4, 1.3, 2.2, 1.3), hid(20.4, 2, -24, 1.3, 2.2, 1.3), hid(30.4, 2, -33.6, 1.3, 2.2, 1.3),
    hid(34.5, 8, -7.8, 1.4, 2.6, 1.6), hid(34.6, 8, -3.6, .7, 1.6, 1.2),       // stone horns
    hid(9.2, 16, 32.4, 1.4, 2.2, 1.4),                                          // the ear trumpet shrine
    hid(-35.4, 24, 34.4, 1.2, 2.4, 1.2), hid(38, 24, 34, 1.4, 2.4, 1.4),
    hid(22.8, 8, -8, 1.4, 2.4, 1.2),
    hid(-13.2, -4, -14.4, 2.6, 4, 2.6)                                          // the leaning crystal in the song pool
  ];

  // the standing lamps (also in `lights`)
  const LAMPS = [[-35.4, 26.2, 34.4], [-25.6, 26.2, 34.4], [-5.4, 18.2, 32.4], [9.4, 18.2, 19.6], [21.6, 10.2, 7.4], [21.6, 10.2, -5], [-13.4, -1.8, -31], [5.4, -1.8, -13.6], [-32.4, 8.2, -16.4], [38.4, 26.2, 34.4], [-16.2, -5.8, 12], [-35.4, 17.2, -14], [-13.4, 4.2, -30.6], [29, 4.2, -33.4], [-42.4, 26.2, -13]];

  function art(a) {
    const gy = (x, z, under) => a.ground(x, z, under);
    const GLOW = ['#48d8f0', '#c878f0', '#48e0b0', '#ff8ad0', '#ffd27a'];
    // a cluster of standing crystals
    const crystals = (x, y, z, s, col, lit, n = 5, to = a) => {
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU + x, r = i ? s * .75 : 0, h = s * (i ? a.rr(1.3, 2.6) : 3.6), w = s * (i ? .42 : .68), lx = Math.cos(t) * (i ? .26 : .04), lz = Math.sin(t) * (i ? .26 : .04);
        const cx = x + Math.sin(t) * r, cz = z + Math.cos(t) * r;
        to.glow(cx, y + h / 2, cz, w, h, w, col, lx, t, lz);
        to.glow(cx - lz * h * .52, y + h, cz + lx * h * .52, w * .62, w * .9, w * .62, lit, lx, t + .785, lz);
        to.box(cx, y + .12, cz, w * 1.5, .34, w * 1.5, '#243454', 'stone', 0, t + .5, 0);
      }
    };
    const mushroom = (x, y, z, h, col) => { a.box(x, y + h / 2, z, .14, h, .14, '#c8d8e8'); a.glow(x, y + h + .06, z, h * .95, .18, h * .95, col); a.glow(x, y + h + .2, z, h * .55, .14, h * .55, col); };
    // glow along the foot of every tunnel wall: crystals, fungus and now and then a pair of eyes
    let k = 0;
    for (const [name, pts] of Object.entries(WAYS)) {
      if (name === 'mouth') continue;
      const half = name === 'veil' ? 1.8 : name === 'high' || name === 'stair' ? 2.2 : 2.6;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, y0, z0] = pts[i], [x1, y1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
        for (let d = 1.2; d < len; d += 3.4) {
          const side = k % 2 ? 1 : -1, y = y0 + (y1 - y0) * d / len;
          let off = half - .7;                                                 // find the foot of the wall
          while (off < half + 1.6 && Number.isFinite(gy(x0 + ux * d + uz * side * (off + .4), z0 + uz * d - ux * side * (off + .4), y + 3))) off += .3;   // rock has no top down here
          const x = x0 + ux * d + uz * side * off, z = z0 + uz * d - ux * side * off, f = gy(x, z, y + 2);
          k++;
          if (off >= half + 1.6 || Math.abs(f - y) > 1.2) continue;
          if (k % 3 === 0) crystals(x, f - .1, z, .24 + (k % 4) * .06, GLOW[(k / 3 | 0) % 4], '#f0fcff', 3);
          else if (k % 3 === 1) for (let q = 0; q < 3; q++) mushroom(x + Math.sin(q * 2.2) * .35, f, z + Math.cos(q * 2.2) * .35, .2 + q * .14, GLOW[(k + q) % 4]);
          else { a.box(x, f + .3, z, .7, .6, .6, '#35506a', 'stone', 0, k, 0); if (k % 4 === 2) for (const e of [-.13, .13]) a.glow(x + uz * -side * .36, f + .42, z - ux * -side * .36 + e, .09, .12, .09, '#fff27a'); }
        }
      }
    }
    // the chambers: fungus, crystals and fallen rock round the foot of their walls, glowing seams across floors
    const ROOMS = [[-7, 18, 11, 34, 16], [20, -10, 34.6, 10, 8], [-16, -35, 12, -11, -4], [16, -35, 32, -21, 2], [-34, -18, -22, 2, 6], [-25, 2, -15, 13, -8], [-37, 24, -23, 36, 24], [28, 25, 40, 36, 24]];
    for (const [x0, z0, x1, z1, y] of ROOMS) {
      const flat = (x, z) => Math.abs(gy(x, z, y + 2) - y) < .1;
      const wall = (x, z) => !Number.isFinite(gy(x, z, y + 3));      // solid rock has no top down here
      for (let x = x0 + .5; x < x1; x += 1) for (let z = z0 + .5; z < z1; z += 1) {
        if (!flat(x, z)) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([i, j]) => wall(x + i, z + j));
        if (!near) continue;
        const h = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1, px = x + near[0] * .26, pz = z + near[1] * .26;
        if (h < .1) crystals(px, y - .1, pz, .2 + h * 2, GLOW[(h * 997 | 0) % 4], '#f0fcff', 3);
        else if (h < .22) for (let q = 0; q < 3; q++) mushroom(px + Math.sin(q * 2.2) * .3, y, pz + Math.cos(q * 2.2) * .3, .2 + q * .16, GLOW[((h * 997 | 0) + q) % 4]);
        else if (h < .34) a.box(px, y + .2, pz, .4 + h, .42, .5 + h * .6, '#4a6488', 'stone', 0, h * 20, 0);
        else if (h < .5) a.glow(x, y + .02, z, .5, .02, .09, GLOW[(h * 997 | 0) % 3], 0, h * 40, 0);
      }
    }
    // glowing veins run down the walls of the shaft
    for (let i = 0; i < 22; i++) {
      const col = GLOW[i % 4];
      let t = i / 22 * TAU + .1, y = -3 + (i % 5) * 4;
      for (let q = 0; q < 7; q++) { const x = -2 + Math.sin(t) * 12.55, z = -2 + Math.cos(t) * 12.55; if (gy(-2 + Math.sin(t) * 13.6, -2 + Math.cos(t) * 13.6, 40) > y + 2) a.glow(x, y, z, .2, 2.2, .2, col, a.rr(-.2, .2), t, a.rr(-.5, .5)); y += 2.1; t += a.rr(-.05, .05); }
    }
    // crystal outcrops jutting from the shaft wall and two great ones standing in the water
    for (const [t, y, s] of [[.5, 4, .8], [1.4, 20, 1], [2.3, 9, .7], [3.6, -3, 1.1], [4.4, 22, .7], [5.3, 1, .9], [.1, 24, .8], [2.9, 27, .9]]) { const x = -2 + Math.sin(t) * 12, z = -2 + Math.cos(t) * 12; a.box(x, y - .2, z, 2.2, .7, 2.2, '#2c4058', 'stone', 0, t, 0); crystals(x, y, z, s * .5, GLOW[(t * 3 | 0) % 4], '#ffffff', 4); }
    crystals(3.6, -7.6, -4.4, 1.7, '#8a7af0', '#e8f0ff', 6); crystals(-7, -7.8, 2.8, 1.2, '#38b8e8', '#e8f8ff', 5);
    // one pale shaft of sky falling through the hole, and drips round its rim
    for (let i = 0; i < 9; i++) a.glow(-2 + Math.sin(i * 2.4) * 1.8, 8 + i * 2.7, -2 + Math.cos(i * 2.4) * 1.8, .08, 2.6, .08, '#d8f0ff');
    for (let i = 0; i < 14; i++) { const t = i / 14 * TAU, x = -2 + Math.sin(t) * 6.6, z = -2 + Math.cos(t) * 6.6; a.box(x, 30.1 - (i % 3) * .4, z, .7, 1.6 + (i % 3) * .8, .7, '#2c4058', 'stone', 0, t, 0); if (i % 3 === 0) a.drip(x, 29, z, '#8ad8ff'); }
    // rings on the dark water
    for (const [r, n] of [[4, 18], [7.5, 30], [10.6, 40]]) for (let q = 0; q < n; q++) { const t = q / n * TAU; a.glow(-2 + Math.sin(t) * r, -5.17, -2 + Math.cos(t) * r, TAU * r / n * .5, .02, .12, q % 3 ? '#5aa8d8' : '#8ae8ff', 0, t, 0); }
    // the eel itself asleep in a loop just under the water
    const eel = a.group(-2, -5.2, -2, (b, l) => { for (let i = 0; i < 26; i++) { const t = i / 26 * PI * 1.6; b.box(Math.sin(t) * 7.4, Math.sin(i * .8) * .25, -Math.cos(t) * 7.4, 1.5 - i * .04, .8 - i * .02, 1.5 - i * .04, i % 3 ? '#4a7a6a' : '#6aa888', 'scale', 0, t, 0); if (i % 4 === 1) l.box(Math.sin(t) * 7.4, .5, -Math.cos(t) * 7.4, .3, .1, .3, '#b8ffd8'); } l.box(.35, .35, -7.9, .3, .3, .3, '#fff27a'); l.box(-.35, .35, -7.9, .3, .3, .3, '#fff27a'); });
    a.anim((dt, t) => { eel.position.y = -5.45 + Math.sin(t * .9) * .25; eel.rotation.y = t * .12; });
    // THE SONG CHOIR: crystals taller than houses round the back of the pool, each with a mouth that opens
    const choir = [[-13.5, -33.6, 1.9, '#38b8e8'], [-7.5, -34, 2.6, '#8a7af0'], [-2, -34.2, 3, '#c878f0'], [3.5, -34, 2.3, '#48e0d0'], [6.6, -33, 1.6, '#ff8ad0']];
    choir.forEach(([x, z, s, col]) => crystals(x, -4.4, z, s * .62, col, '#f0fcff', 5));
    const mouths = a.group(0, 0, 0, b => {
      for (const [x, z, s] of choir) { const y = -4.4 + s * 1.3, f = z + s * .24 + .08; b.box(x - .34, y + .46, f, .24, .13, .08, '#12203c'); b.box(x + .34, y + .46, f, .24, .13, .08, '#12203c'); b.box(x, y - .16, f, .46, .46, .08, '#12203c'); }
    });
    a.anim((dt, t) => { mouths.position.y = Math.max(0, Math.sin(t * 2.2)) * .14; });
    crystals(-13.2, -4.2, -14.4, .9, '#8af0ff', '#ffffff', 5);
    // the river falls in behind the singers
    for (let i = 0; i < 6; i++) a.glow(-11.6 + i * .55, 4.6 + (i % 3) * .5, -34.7 - (i % 2) * .15, .46, 17, .16, i % 2 ? '#5ac8f0' : '#a8e8ff');
    const fall = a.group(-10.2, 0, -34.4, (b, l) => { for (let i = 0; i < 26; i++) l.box((i * 7 % 11) * .3 - 1.6, i * .8 - 6, .08 * (i % 3), .14, .8, .08, '#e8fcff'); });
    a.anim((dt, t) => { fall.position.y = 3 - (t * 7) % 4.8; });
    for (let i = 0; i < 10; i++) a.glow(-10.4 + a.rr(-1.8, 1.8), -3.95, -33.8 + a.rr(-.6, .8), a.rr(.4, 1), .12, a.rr(.3, .8), '#e8fcff', 0, i, 0);
    a.smoke(-10.4, -3.6, -33.6, ['#bfeaff', '#e8fcff'], 2);
    for (let q = 0; q < 28; q++) { const t = q / 28 * TAU; paint(a, -4 + Math.sin(t) * 5.4, -4, -20 + Math.cos(t) * 5.4, .8, .14, '#8ae8ff', t); }
    for (let q = 0; q < 16; q++) { const t = q / 16 * TAU; paint(a, -4 + Math.sin(t) * 2.8, -4, -20 + Math.cos(t) * 2.8, .7, .12, '#5aa8d8', t); }
    // echo rings cut into the floors, like a sound still spreading
    for (const [x, y, z, col] of [[2, 16, 26, '#d8b0ff'], [28, 8, 0, '#ffc0d0'], [-30, 24, 30, '#ffd8a8'], [-28, 6, -12, '#a8ffe0'], [24, 2, -28, '#e8c8ff']]) {
      for (const [r, n] of [[1.2, 10], [2.7, 18], [4.3, 26]]) { if (r > 3 && x !== 2 && x !== 28) continue; for (let q = 0; q < n; q++) { const t = q / n * TAU; paint(a, x + Math.sin(t) * r, y, z + Math.cos(t) * r, TAU * r / n * .66, .12, col, t); } }
    }
    for (const [x, y, z] of LAMPS) { a.box(x, y - 1.6, z, .2, 1.3, .2, '#3a4a6a', 'metal'); a.box(x, y - .95, z, .5, .12, .5, '#8ac8e8', 'stone', 0, .785, 0); a.glow(x, y - .66, z, .34, .44, .34, '#c8f0ff', 0, .785, 0); }
    for (const [x, y, z] of BELLS) for (const [dx, dz, h, col] of [[-1.25, -.3, 1.7, '#ffd27a'], [1.25, -.3, 1.3, '#ff9ae0'], [0, -.8, 2.3, '#8affd8']]) { a.glow(x + dx, y + h / 2, z + dz, .26, h, .26, col, 0, dx, dx * -.14); a.box(x + dx, y + .1, z + dz, .5, .2, .5, '#243454', 'stone', 0, .6, 0); }
    // stalactites in the tall chambers
    for (const [x, z, y, h] of [[-3, 22, 27.4, 3], [7, 29, 27.6, 4], [-4, 31, 27, 2.4], [24, -6, 18.4, 3.4], [33, 4, 18, 2.6], [31, 17, 29.6, 4], [-11, -28, 11.8, 3.6], [3, -15, 12, 4], [-2, -31, 13, 5], [-13, -17, 11, 2.6], [20, -31, 10, 2], [-30, -3, 14, 2.6], [-24, -14, 14, 3], [-22, 9, -2, 1.6]]) {
      for (let q = 0; q < 3; q++) a.box(x, y - q * h / 3, z, 1.3 - q * .4, h / 3 + .1, 1.3 - q * .4, ['#35506a', '#2c4058', '#3f5a74'][q], 'stone', 0, q * .7, 0);
      a.glow(x, y - h + h / 6 - .16, z, .2, .4, .2, GLOW[(Math.abs(x) | 0) % 4], 0, .7, 0);
    }
    // glow worms in the dark overhead
    for (const [x0, z0, x1, z1, y] of [[-7, 18, 11, 34, 26], [20, -10, 36, 10, 17], [-15, -34, 8, -11, 13], [16, -35, 32, -21, 9.6], [-34, -18, -19, 2, 13.6]]) for (let i = 0; i < 34; i++) a.glow(a.rr(x0 + 1, x1 - 1), y - a.rr(0, 1.2), a.rr(z0 + 1, z1 - 1), .1, a.rr(.1, .3), .1, a.pick(['#a8fff0', '#a8d0ff', '#ffc8f0']));
    // upper grotto: moss cushions and the shrine of ear trumpets
    for (const [cx, cz] of [[-4.6, 20.6], [-4.8, 31.6], [8.4, 26], [4, 32], [-2, 24]]) for (let i = 0; i < 9; i++) { const t = i * 2.4; paint(a, cx + Math.sin(t) * i * .14, 16 + i * .001, cz + Math.cos(t) * i * .14, .46 - i * .02, .46 - i * .02, a.pick(['#5ab89a', '#6ac87a', '#4a9aa8']), t, 'leaf'); if (i % 4 === 1) a.glow(cx + Math.sin(t) * i * .17, 16.07, cz + Math.cos(t) * i * .17, .1, .1, .1, '#c8ffe8'); }
    a.box(9.2, 16.5, 32.4, 1.3, 1, 1.3, '#5a4a6a', 'stone'); a.box(9.2, 17.4, 32.4, .36, .9, .36, '#d8a848', 'metal', 0, 0, .3);
    for (let q = 0; q < 4; q++) { const t = q * 1.6; a.box(9.2 + Math.sin(t) * .42, 17.7 + q * .22, 32.4 + Math.cos(t) * .42, .3 + q * .1, .3 + q * .1, .3 + q * .1, '#e8c060', 'metal', .4, t, .4); }
    for (const [x, z] of [[7.6, 33.4], [10, 29], [-6, 33]]) { a.box(x, 16.1, z, .5, .2, .5, '#c89a4a', 'metal', 0, x, 0); a.box(x, 16.35, z, .26, .4, .26, '#c89a4a', 'metal', .5, x, 0); }
    for (let i = 0; i < 4; i++) crystals(-5.6 + i * 2.6, 16, 33.6, .3 + (i % 2) * .2, i % 2 ? '#c878f0' : '#48d8f0', '#ffffff', 3);
    // horn gallery: stone horns and the stalactite organ along the east wall
    for (const [x, z, s] of [[34.5, -7.8, 1], [34.6, -3.6, .7]]) {
      a.box(x, 8 + .6 * s, z, .7 * s, 1.2 * s, .9 * s, '#6a5a78', 'stone');
      for (let q = 0; q < 5; q++) a.box(x + q * .24 * s, 8 + 1.3 * s + q * .3 * s, z, (.36 + q * .2) * s, (.36 + q * .2) * s, (.36 + q * .2) * s, q === 4 ? '#f0d8b0' : '#b8a098', 'bone', 0, 0, -.75);
    }
    for (let i = 0; i < 7; i++) { const z = -9.6 + i * .5 + (i > 2 ? 15.2 : 0), h = 3 + Math.sin(i * .9) * 2 + 2; a.box(34.6, 7 + h / 2, z, .46, h, .46, i % 2 ? '#8a6a8a' : '#a88aa0', 'bone', 0, .785, 0); a.glow(34.3, 8.6, z, .1, .8, .2, i % 3 ? '#ffd27a' : '#ff9ae0'); }
    for (let i = 0; i < 18; i++) paint(a, a.rr(21.6, 34), 8, a.rr(-8.4, 8.4), a.rr(.5, 1.3), a.rr(.4, 1), a.pick(['#a87080', '#8a5a78', '#b88a80']), a.rr(0, 3), 'stone');
    a.box(22.8, 9.2, -8, .9, 2.4, .7, '#8a5a62', 'stone'); a.box(22.8, 10.6, -8, 1.3, .5, .9, '#9a6a64', 'stone');
    // the chasm: a thread of water far down, moss hanging off its lips
    for (let z = -7; z <= 7; z += 1.4) { a.glow(36.5 + Math.sin(z) * .5, -4.95, z, .7, .02, 1, '#5ac8f0'); a.box(35.2, 6.6 - (Math.abs(z * 3) % 2), z, .3, 1.6 + (Math.abs(z * 3) % 2), .4, '#4aa878', 'leaf'); }
    // eel shelf: pale weed streamers
    for (let i = 0; i < 6; i++) a.box(-33.4, 7.1, -6 + i * 1.3, .2, 2.2 + i % 2, .2, '#5ad8a8', 'leaf', 0, 0, .2);
    // newt hollow: eggs, tiny stools, a warm glow
    for (let i = 0; i < 9; i++) a.glow(-23.4 + a.rr(-.5, .9), -7.85, 11 + a.rr(-.6, .7), .24, .3, .24, '#a8ffe0', 0, i, 0);
    for (let q = 0; q < 22; q++) { const t = q / 22 * TAU; paint(a, -20 + Math.sin(t) * 2.6, -8, 8 + Math.cos(t) * 2.6, .5, .14, '#c8ffb0', t); }
    for (const [x, z] of [[-24, 3.4], [-24, 12], [-16.2, 3.4], [-16.2, 12]]) mushroom(x, -8, z, .55, '#8affc0');
    for (const [x, z] of [[-17, 11.2], [-18.6, 11.6], [-26.8, 9]]) { a.box(x, -7.88, z, .32, .24, .32, '#8a5a4a', 'wood', 0, x, 0); a.box(x, -7.72, z, .48, .08, .48, '#e8a878', 'cloth', 0, x, 0); }
    // crystal room: clusters in the corners, a chandelier of quartz
    for (const [x, z, c] of [[17.6, -22.6, '#c878f0'], [30.4, -22.4, '#48d8f0'], [20.4, -24, '#48d8f0'], [30.4, -33.6, '#ff8ad0']]) crystals(x, 2, z, .55, c, '#ffffff', 4);
    for (let i = 0; i < 7; i++) a.glow(24 + Math.sin(i * .9) * 1.3, 9 - (i % 2) * .4, -28 + Math.cos(i * .9) * 1.3, .22, .9, .22, i % 2 ? '#e8c8ff' : '#c8f8ff', 0, i, 0);
    crystals(41.4, 2, -28.8, .36, '#ffd27a', '#ffffff', 3);
    // the room nobody has lit: a ring of the biggest mushrooms
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; mushroom(-14.6 + Math.sin(t) * 2.8, 22, 41.4 + Math.cos(t) * 1.6, .3 + (i % 3) * .2, GLOW[i % 5]); }
    // the lip and the high crack: warm last daylight
    for (const [x, z] of [[-36.4, 25], [-36.4, 29], [-36.4, 33.6], [-32, 35.4], [-27, 35.4], [39.4, 27], [39.4, 31], [39.4, 35], [34, 35.4]]) { a.box(x, 24.5, z, 1.2, 1 + (Math.abs(x + z) % 2), 1.2, '#9a6a64', 'stone', 0, x, 0); a.box(x + .2, 25.4, z, .5, .2, .5, '#c8a06a', 'leaf', 0, z, 0); }
    a.box(-35.4, 25.2, 34.4, .9, 2.4, .9, '#5a4a6a', 'stone'); a.glow(-35.4, 26.8, 34.4, .5, .7, .5, '#ffd27a', 0, .7, 0);
    a.box(38, 25.2, 34, .9, 2.4, .9, '#5a4a6a', 'stone'); a.glow(38, 26.8, 34, .5, .7, .5, '#ffd27a', 0, .7, 0);
    for (let i = 0; i < 90; i++) a.glow(a.rr(-30, 26), a.rr(46, 60), a.rr(-30, 26), .22, a.rr(.2, .5), .22, a.pick(['#ffffff', '#a8d0ff', '#ffe8c8']));
    a.sparkle(-4, -2, -22, 10, ['#8ae8ff', '#ff9ae0', '#ffffff'], 3.5, .25);
    a.sparkle(2, 19, 26, 8, ['#a8fff0', '#ffc8f0'], 1.2, .2);
    a.sparkle(-2, 12, -2, 8, ['#d8f0ff', '#ffffff'], 2, .4);
  }

  const lit = (at, r, o) => ({ at, r, ...o });
  const lights = [
    ...LAMPS.map(q => lit(q, 8)),
    lit([-37, 14, -11], 8), lit([-40, 21, -10], 8), lit([-38, 26, -3], 8), lit([-37, 26, 2], 8), lit([-41, 26, 11], 8), lit([-39, 26, 17], 8), lit([-34, 26, 24], 8),
    lit([-12, 22, 37], 8), lit([17, 13, 18], 8), lit([27, 11, -15], 7), lit([12, 3, -31], 7), lit([-4, -1, -20], 11), lit([-27, 4, -25], 7), lit([-20, -6, -10], 7), lit([30, 27, 30], 9), lit([-3, 18, 13], 7), lit([-18, 11, -10], 7), lit([-41, 26, 6], 8),
    // the shaft's own glow
    lit([-2, -2, -2], 14), lit([-2, 14, -2], 10),
    // what a struck bell shows, for a few seconds
    lit([2, 20, 26], 17, { flag: 'echo_a' }), lit([-3, 16, 2], 16, { flag: 'echo_a' }), lit([-16, 12, -8], 14, { flag: 'echo_a' }),
    lit([28, 12, 0], 17, { flag: 'echo_b' }), lit([20, 14, 18], 14, { flag: 'echo_b' }), lit([28, 8, -16], 13, { flag: 'echo_b' }),
    lit([-4, 1, -20], 20, { flag: 'echo_c' }), lit([-23, 2, -28], 15, { flag: 'echo_c' }), lit([-20, -4, -6], 14, { flag: 'echo_c' }),
    lit([24, 6, -28], 16, { flag: 'echo_d' }), lit([37, 5, -28], 9, { flag: 'echo_d' }), lit([10, 3, -31], 13, { flag: 'echo_d' }),
    // newt lamps: the first goblin to touch one carries it
    lit([-22, -6.4, 9], 9, { carry: true }), lit([4, 17.6, 30], 9, { carry: true }), lit([31, 9.6, 3], 9, { carry: true })
  ];

  return finish({
    id: 'river_caves', name: 'The Singing Shaft', line: 'The river goes down. So do you.', cast: 'jelly', feel: 'enclosed',
    theme: { sky: ['#0a1430', '#1c4a70'], fog: [44, 130], sun: '#c0e8ff', light: [.9, .92, 1], air: ['#8affff', '#ff8ad8'], abyss: { type: 'water', colors: ['#04182a', '#0a3450', '#6af0ff'] } },
    floorY: -16, land,
    palette: { top: '#6a8aa4', side: '#34465e', under: '#1e2a40', trim: '#9ad8f8', pattern: 'stone' },
    skins: {
      lip: { top: '#c49a88', side: '#7a5258', under: '#3a2834', trim: '#ffd8a8', pattern: 'stone' },
      blue: { top: '#5a8ac8', side: '#2a4a80', under: '#182a50', trim: '#8af0ff', pattern: 'stone' },
      teal: { top: '#5a9a94', side: '#2e5a62', under: '#1a3440', trim: '#a8ffe0', pattern: 'stone' },
      newt: { top: '#7a9a6a', side: '#44604c', under: '#22342c', trim: '#c8ffb0', pattern: 'stone' },
      crystal: { top: '#a488c8', side: '#5a4a88', under: '#2a2450', trim: '#f0d0ff', pattern: 'stone' },
      rock: { top: '#86a0bc', side: '#4a6488', under: '#222e46', trim: '#b8e8f8', pattern: 'stone' },
      shale: { top: '#2c3a56', side: '#4a6488', under: '#26344c', trim: '#6a8ab0', pattern: 'stone' },
      deepbed: { top: '#46728a', side: '#4a8aa2', under: '#1e3044', trim: '#6ab0c0', pattern: 'stone' },
      midbed: { top: '#5a6aa0', side: '#666cae', under: '#282c50', trim: '#8a90d0', pattern: 'stone' },
      highbed: { top: '#6c6490', side: '#8a6c98', under: '#32243e', trim: '#b890b8', pattern: 'stone' },
      violet: { top: '#9a86c8', side: '#5c4c84', under: '#262244', trim: '#e0b8ff', pattern: 'stone' },
      rose: { top: '#c48ca4', side: '#7a4a70', under: '#32203a', trim: '#ffc8d8', pattern: 'stone' },
      arch: { top: '#8aa0b8', side: '#4a6488', under: '#2a3a58', trim: '#d8f8ff', pattern: 'crack' },
      echo: { top: '#8af0e0', side: '#3a7a90', under: '#1e4058', trim: '#ffffff', pattern: 'rune' },
      moss: { top: '#4a8a6a', side: '#2a5448', under: '#16302c', trim: '#a8ffb0', pattern: 'leaf' }
    },
    pieces: docked(pieces),
    flags: ['echo_a', 'echo_b', 'echo_c', 'echo_d', 'line', 'echo_lift'],
    switches: [
      ...BELLS.map((q, i) => sw('echo_' + 'abcd'[i], 'bell', q[0], q[1], q[2], 'timed', { secs: 9 })),
      sw('line', 'lever', 33.6, 8, -6, 'once'),                                  // lets the home line down from the high crack
      sw('echo_lift', 'crank', -2.4, -4, -13.6, 'once')                          // wakes the echo lift from the bottom
    ],
    lights,
    volumes: [
      { k: 'water', id: 'pool', x: -2, z: -2, w: 25, d: 25, bed: -16, levels: [-5.2] },          // the shaft's deep water
      { k: 'water', id: 'chasm', x: 36.5, z: 0, w: 3, d: 16, bed: -16, levels: [-5] },
      { k: 'dark', x: 0, y: -16, z: 0, w: 100, h: 62, d: 100, ambient: .86 },
      { k: 'veil', x: -14.5, y: 22, z: 41.4, w: 9.4, d: 5, h: 5.4 }
    ],
    graph: 'a > b|c > top',
    gates: [
      gate('g1', 21, 11, 17, 1.89, ['a'], { w: 5.8 }),
      gate('g2', -21.5, 0, -28.75, 1.7, ['a'], { w: 5.8 }),
      gate('g3', -18.4, -8, -1.5, PI - .1, ['a'], { w: 5.8 })
    ],
    start: [-31, 24, 31], exit: [35.6, 24, 30],
    portals: { in: { x: -35, y: 24, z: 29, yaw: PI / 2 }, out: { x: 37.8, y: 24, z: 29, yaw: -PI / 2 } },
    sites: {
      a: site(2, 16, 26, 16, 14), b: site(28, 8, 0, 14, 18), c: site(-4, -4, -20, 20, 16), top: site(-30, 24, 30, 12, 10),
      lm: site(-4, -4, -27, 4, 2), hide: site(-20, -8, 8, 9, 9), npc: site(-28, 24, 27), s0: site(-24.6, 24, 30.4), s1: site(-5.4, 16, 27)
    },
    zones: [
      { x: -30, y: 24, z: 30, r: 6.5, yaw: -.55, pitch: .54, dist: 8.8 },
      { x: -4, y: -4, z: -18, r: 9, pitch: .5, dist: 8.8 }
    ],
    checkpoints: [[-30, 24, 31], [2, 16, 26], [28, 8, 0], [-4, -4, -18], [-28, 6, -12], [-20, -8, 8], [24, 2, -28], [34, 24, 30]],
    secrets: [[-15.6, 2, -30.6], [41, 2, -27], [-26.6, -8, 8], [41, 8, .6]],
    nooks: [[-15.6, 2, -30.6], [41, 2, -27], [-26.6, -8, 8], [41, 8, .6], [-14.5, 22, 41.4], [-36, 15, -11], [-4, -4, -33]],
    chests: [[-14.4, 22, 41.4], [-4.6, 16, 20], [30, 8, 14], [20, 2, -33]],
    find: { id: 'cave_drawer', name: 'The Drawer That Hears Whispers', at: [-31, 6, -15], r: 2, v: 'HOLD', p: { at: spot(-31, 6, -15), pads: [spot(-31, 6, -15)], latch: true } },
    mechanic: { id: 'echo_light', family: 'darkness' },
    props: ['glow jelly jars', 'stone horns', 'stalactite organ', 'moss cushions', 'brass ear trumpets', 'crystal choir', 'sleeping eel'],
    art
  });
})();

/* ================================================================================================
   30. THE CARD CITADEL: a great green card table rolling into felt downs, with mesas of stacked betting
   chips standing on it, card houses to go inside, ramps of dealt cards, chip stacks to climb, a room
   torn open under the felt and a tunnel under the Jacks' floor
   ================================================================================================ */
const game_cards = (() => {
  const fold = o => ({ crumble: { after: 1.5, warn: .7, back: 4 }, ...o });
  const rc = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
  const TABLE = [[-43, -30], [-30, -41], [30, -41], [43, -28], [43, 30], [30, 43], [-30, 43], [-43, 30]];
  // the chip mesas [x, z, radius, height, colour]: what land() raises and art() dresses
  const MESAS = [[-22, 14, 10, 4, '#3a6ac8'], [22.6, 13, 9.6, 12, '#2c2450'], [24, -16, 10, 8, '#3a9a5a'], [-20, -16, 11, 20, '#d8303a'], [4, -27, 6.6, 28, '#d8a020']];
  // tents of two cards, and tall stakes of chips, standing about the felt
  const TENTS = [[-36, -2, .4, 1], [-4, -23, 1.2, 0], [15, 26, -.5, 3], [33, -33, .3, 1]], STAKES = [[9, -30, '#3a6ac8', 5], [-12, 29, '#d8303a', 4], [37, -17, '#3a9a5a', 3], [-27, 38, '#2c2450', 3]];
  const HOUSES = [{ x: -20, z: -34, door: 's' }, { x: -31, z: 30, door: 'e' }];
  // the knocked-down flight: three card steps that rise by the north east side of the blue mesa
  const STEPS = Array.from({ length: 3 }, (_, i) => { const t = 2.36 - i * .125; return { x: -22 + Math.sin(t) * 11.3, z: 14 + Math.cos(t) * 11.3, h: i + 1, t }; });

  const land = {
    cell: 1, box: [-45, -45, 45, 45], base: -11, y: null, seed: 30, skin: 'felt', rock: 'deck',
    ops: [
      { op: 'level', shape: { poly: TABLE }, y: 0 },
      // the felt downs
      { op: 'hill', at: [-8, 31], r: 7, y: 2.4 }, { op: 'hill', at: [20, 31], r: 8, y: 2.8 }, { op: 'hill', at: [-6, -1], r: 9, y: 3 },
      { op: 'hill', at: [-32, -7], r: 7, y: 2.4 }, { op: 'hill', at: [30, -33], r: 7, y: 3 },
      // the chip mesas
      ...MESAS.map(([x, z, r, y]) => ({ op: 'level', shape: { at: [x, z], r }, y })),
      // the discard chute in the far corner, and the shoulder of the crown mesa beside it
      { op: 'level', shape: rc(-43.5, -36, -31, -26), y: 16 },
      { op: 'level', shape: rc(-32, -29, -23, -19), y: 20 },
      // the stacks that climb to the four aces: a landing, a taller stack, the foot of the peak
      { op: 'level', shape: rc(7, -10, 13, -4), y: 12 },
      { op: 'level', shape: rc(6, -18, 12, -10), y: 20 },
      { op: 'level', shape: rc(3, -24, 11, -18), y: 28 },
      { op: 'level', shape: rc(-3, -30, 4, -23), y: 28 },
      { op: 'level', shape: rc(-7.6, -29.6, -3, -23.6), y: 20 },
      // blocks of dealt cards fill the slivers no one could climb back out of
      { op: 'raise', shape: rc(-43.5, -24, -40.6, -7), y: 19.6 }, { op: 'raise', shape: rc(-43.5, -26.6, -40.8, -23), y: 20 }, { op: 'raise', shape: rc(-41, -26.4, -31.6, -23.4), y: 21 }, { op: 'raise', shape: rc(-41.2, -23.6, -39.8, -21), y: 20 },
      // the posts of the back road's gate: two squared stacks of cards, one each side
      { op: 'raise', shape: rc(8.5, -42.6, 11.5, -40), y: 16.6 }, { op: 'raise', shape: rc(8.5, -35.8, 11.5, -33), y: 16.6 },
      { op: 'raise', shape: rc(-10, -36, 8.5, -32.6), y: 17.4 }, { op: 'raise', shape: rc(-10, -33, -.4, -29.6), y: 18.4 },
      // and the posts of the causeway gate
      { op: 'raise', shape: rc(18.4, -1.6, 20.8, .9), y: 16.6 }, { op: 'raise', shape: rc(12, 1.2, 14.4, 3.6), y: 16.6 },
      // ramps of dealt cards
      { op: 'trail', w: 5, skin: 'lean', pts: [[-19, 0, 35], [-21.5, 4, 25], [-22, 4, 21]] },                         // S-A
      { op: 'trail', w: 4.5, skin: 'lean2', pts: [[8, 0, 37], [30, 0, 35], [37, 2.4, 24], [39, 6, 8], [37, 8, -5], [32, 8, -11]] },   // S-J round the east
      { op: 'trail', w: 4.7, skin: 'lean2', pts: [[29, 8, -9], [31, 9, -4], [28.5, 12, 3], [27, 12, 7]] },             // J-B
      { op: 'trail', w: 4.2, skin: 'lean', pts: [[-29, 4, 9], [-38, 8.6, 2], [-38, 8.6, -3], [-41, 14.6, -15], [-38, 17.4, -21.5], [-28, 20, -21]] },   // A-C (g1)
      { op: 'trail', w: 4.2, skin: 'lean2', pts: [[24, 8, -24], [21, 9.4, -31], [14, 12, -37.4], [6, 12, -37.8], [-5, 16, -36.6], [-11.5, 20, -28.5], [-15, 20, -23]] },   // J-C (g3)
      { op: 'trail', w: 4.2, skin: 'lean', pts: [[19, 12, 7], [16.4, 12, 1], [11.5, 12, -6]] },                          // B to the stacks (g4)
      // UNDER THE FELT: the tear, the room, its back way out, and the hideout under the Jacks' floor
      { op: 'cave', w: 3.6, h: 4, skin: 'under', pts: [[-14, 0, -11], [0, -5, -11.5], [1.5, -5, 1]] },
      { op: 'cave', shape: rc(-5, 1, 5, 11), y: -5, h: 4, skin: 'under' },
      { op: 'cave', w: 3.4, h: 3.9, skin: 'under', pts: [[4, -5, 9], [8, -4, 9.5], [18, 0, 9.5]] },
      { op: 'cave', w: 3.4, h: 3.8, skin: 'under', pts: [[20, 0, -.5], [8, 0, -.5]] },      // under the chip causeway
      { op: 'cave', w: 3.6, h: 4, skin: 'under', pts: [[-16, 0, -31], [-16, 0, -18], [-21, 0, -10], [-21, 0, -3]] },   // clean through the crown stack
      { op: 'cave', shape: rc(-15, -23, -9.6, -17), y: 0, h: 4, skin: 'under' },             // the chip counter's den off it
      { op: 'dig', shape: rc(21, -19, 27, -13), y: 0 },
      { op: 'cave', w: 3.6, h: 4.2, skin: 'under', pts: [[24, 0, -14], [24, 0, -3]] },
      { op: 'paint', shape: rc(21, -19, 27, -13), y: 0, skin: 'under' },
      // every mesa top is the face of its chips
      ...MESAS.map(([x, z, r, y], i) => ({ op: 'paint', shape: { at: [x, z], r: r + .2 }, y, skin: 'chip' + i }))
    ]
  };

  const pieces = [
    // the joker bridge from the blue mesa to the black one, with a card in the middle that folds
    bridge([-13.4, 4, 13.6], [-1.6, 8, 19.2], { skin: 'joker', sag: .3 }),
    deck(0, 8, 19.6, 3.4, 3.4, fold({ skin: 'joker', thick: .25 })),
    bridge([1.6, 8, 19.2], [14, 12, 14.6], { skin: 'joker', sag: .3 }),
    // B-C: two bridges by way of a chip pillar
    bridge([14.6, 12, 9.4], [2, 16, -3], { skin: 'back', sag: .3, w: 3 }),
    deck(.6, 16, -4.4, 3.8, 3.8, { skin: 'back', thick: .4 }),
    bridge([-.8, 16, -5.6], [-10.4, 20, -11.6], { skin: 'back', sag: .15, w: 3 }),
    // the causeway gate's side stacks, standing up out of the felt: no hop off the causeway and round its posts
    ...[[-34.2, -.5, 3.6, 2], [-42, -2.75, 2, 6.5], [-40.5, -1.25, 1, 3.5]].map(([x, z, w, d]) => ({ k: 'block', x, z, w, d, y0: -.5, y1: 12.6, top: true, open: true, skin: 'deck' })),
    // C-X: the face of the shoulder; C-T: a plank and the face of the peak
    { k: 'climb', a: [-32, -28.4], b: [-32, -26.4], y0: 16, y1: 20, yaw: -PI / 2, style: 'cloth' },
    bridge([-10.2, 20, -21.4], [-6, 20, -26], { skin: 'face', sag: .1, w: 3 }),
    { k: 'wall', a: [-5.2, 18.6, -23.2], b: [-5.2, 18.6, -19.8], h: 4.8, t: .8, skin: 'house' },   // the crown door's wall runs on over the drop: no hop round its near end
    { k: 'climb', a: [-3, -28.4], b: [-3, -25], y0: 20, y1: 28, yaw: -PI / 2, style: 'bone' },
    // B-T: climb the chip stacks
    { k: 'climb', a: [8, -10], b: [11.6, -10], y0: 12, y1: 20, yaw: 0, style: 'bone' },
    { k: 'climb', a: [6.6, -18], b: [10.2, -18], y0: 20, y1: 28, yaw: 0, style: 'bone' },
    // J jack gallery: four cards over the drop that will not stay standing
    deck(24, 8, -17.5, 6, 3, fold({ skin: 'back', thick: .25 })), deck(24, 8, -14.5, 6, 3, fold({ skin: 'noir', thick: .25 })),
    // the tunnel under the Jacks climbs back out to their floor
    { k: 'climb', a: [21, -17.6], b: [21, -14.4], y0: 0, y1: 8, yaw: PI / 2, style: 'cloth' },
    // red suits or black: only one of these two cards is solid at a time (quest switch)
    deck(33, 12, 11, 3.8, 3, { id: 'q_swapA', skin: 'red', thick: .25 }),
    deck(33, 12, 17, 3.8, 3, { id: 'q_swapB', skin: 'noir', thick: .25, on: false }),
    deck(36.4, 12, 14, 3.6, 10, { skin: 'ace', thick: .5 }),
    // three loose cards out to the hat
    deck(-26.6, 20, -5.4, 4.4, 4.6, { skin: 'back', thick: .4 }),
    deck(-30.3, 20, -5.4, 3, 3, fold({ skin: 'back', thick: .25 })),
    deck(-33.3, 20, -5.4, 3, 3, fold({ skin: 'noir', thick: .25 })),
    // the card steps: flat in the table until the leaning stack is knocked down
    ...STEPS.map((q, i) => ({ k: 'block', x: +q.x.toFixed(2), z: +q.z.toFixed(2), w: 1.4, d: 2.6, yaw: +q.t.toFixed(3), y0: -4 - q.h, y1: -4, top: true, open: true, skin: i % 2 ? 'face' : 'red', when: { flag: 'flight', to: [0, q.h + 4, 0], secs: .5 + i * .12 } })),
    // a fourth card stands up behind the top step: without it a goblin could wedge itself against the mesa
    { k: 'block', x: -13.55, z: 8.8, w: 1.1, d: .9, y0: -7, y1: -4, top: true, open: true, skin: 'red', when: { flag: 'flight', to: [0, 7, 0], secs: .74 } },
    // card houses you can go inside
    ...HOUSES.map(h => room(h.x, 0, h.z, 7, 7, { skin: 'house', walls: 'nesw', roof: 'flat', h: 4.2, doors: [door(h.door, 0, 3.2)] })),
    // two slides of string and the flying ways down
    { k: 'door', a: [-39.4, 16, -30], ayaw: PI / 2, b: [-40, 0, 12], byaw: PI / 2, color: '#ff8ab0', shortcut: true, oneWay: true },   // the discard chute, X down to the felt
    zip([11, 28, -22], [30, 8, -11.6], { shortcut: true }),                 // T-J
    zip([17, 12, 19.6], [3, 0, 33], { shortcut: true }),                       // a string straight off the black mesa
    zip([-17.6, 20, -6.4], [-1, 0, 37.6], { shortcut: true, speed: 14 }),         // the crown's kite string home
    // props you can bump into
    ...TENTS.map(([x, z]) => hid(x, 0, z, 3, 4.6, 3)), ...STAKES.map(([x, z, , n]) => hid(x, 0, z, 2.2, n * .9, 2.2)),
    hid(-6, 0, 40.8, 1.4, 1.6, 1.4), hid(4.8, 0, 39.6, 1.4, 1.6, 1.4),
    hid(-28.8, 4, 19, 1.4, 2.4, 1.4), hid(29.4, 12, 18.9, 1.4, 2.4, 1.4), hid(29.4, 12, 7.4, 1.4, 1.6, 1.4),
    hid(-27, 20, -12, 1.4, 2.4, 1.4)
  ];

  function art(a) {
    const RED = '#d8303a', INK = '#2c2450', CREAM = '#fdf6e8';
    const gy = (x, z, under) => a.ground(x, z, under);
    // a suit pip standing in the x-y plane (turn = its heading), size s
    const pip = (x, y, z, s, suit, turn = 0, c) => {
      const col = c ?? (suit < 2 ? RED : INK), cs = Math.cos(turn), sn = Math.sin(turn);
      const put = (dx, dy, w, h, rz = 0, dz = 0) => a.box(x + dx * s * cs + dz * sn, y + dy * s, z - dx * s * sn + dz * cs, w * s, h * s, .12, col, 'plain', 0, turn, rz);
      if (suit === 0) { put(-.27, .2, .56, .56, .785); put(.27, .2, .56, .56, .785, .004); put(0, -.1, .7, .7, .785, .008); }
      else if (suit === 1) put(0, 0, .82, .82, .785);
      else if (suit === 2) { put(0, .38, .5, .5); put(-.34, -.06, .5, .5, 0, .004); put(.34, -.06, .5, .5, 0, .008); put(0, -.44, .2, .5, 0, .012); }
      else { put(-.26, -.1, .54, .54, .785); put(.26, -.1, .54, .54, .785, .004); put(0, .2, .66, .66, .785, .008); put(0, -.55, .2, .5, 0, .012); }
    };
    // a giant playing card standing on edge; lean tips its top away (positive) or forward
    const card = (x, y, z, w, h, suit, turn = 0, lean = 0, face = true, th = .5) => {
      const cs = Math.cos(turn), sn = Math.sin(turn), at = (dx, dy, dz) => {
        const yy = dy * Math.cos(lean) - dz * Math.sin(lean), zz = dy * Math.sin(lean) + dz * Math.cos(lean);
        return [x + dx * cs - zz * sn * -1, y + yy, z - dx * sn - zz * cs * -1];
      };
      const flat = (dx, dy, dz, bw, bh, col, bd = .08) => { const p = at(dx, dy, dz); a.box(p[0], p[1], p[2], bw, bh, bd, col, 'plain', lean, turn, 0); };
      flat(0, h / 2, 0, w, h, face ? CREAM : '#b8303c', th);
      const f = th / 2 + .05;
      for (const s of [-1, 1]) { flat(s * (w / 2 - .22), h / 2, f, .2, h - .6, face ? (suit < 2 ? RED : INK) : '#ffe8b0'); flat(0, h / 2 + s * (h / 2 - .22), f + .004, w - .24, .2, face ? (suit < 2 ? RED : INK) : '#ffe8b0'); }
      if (face) {
        const mid = at(0, h / 2, f + .06); pip(mid[0], mid[1], mid[2], w * .36, suit, turn);
        for (const s of [-1, 1]) { const c = at(s * (w / 2 - w * .2), h / 2 + s * -(h / 2 - w * .24), f + .07); pip(c[0], c[1], c[2], w * .13, suit, turn); }
      } else for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) flat((i - 1) * w * .26, h * (.16 + j * .17), f + .03, .42, .42, (i + j) % 2 ? '#ffd86a' : '#ffe8b0', .06);
    };
    // a free standing stack of striped betting chips
    const chips = (x, z, y0, y1, r, c) => {
      const n = Math.max(1, Math.round((y1 - y0) / 1.5)), h = (y1 - y0) / n;
      for (let i = 0; i < n; i++) {
        const ox = a.rr(-.14, .14), oz = a.rr(-.14, .14), col = i % 3 === 2 ? CREAM : c;
        a.box(x + ox, y0 + h * (i + .42), z + oz, r * 1.66, h * .84, r * 1.66, col, 'plain', 0, i * .2, 0);
        a.box(x + ox, y0 + h * (i + .42) - .006, z + oz, r * 1.66, h * .84, r * 1.66, col, 'plain', 0, i * .2 + .785, 0);
        a.box(x + ox, y0 + h * (i + .42), z + oz, r * 1.95, h * .3, r * .44, CREAM, 'plain', 0, i * .2, 0);
        a.box(x + ox, y0 + h * (i + .42), z + oz, r * .44, h * .3, r * 1.95, CREAM, 'plain', 0, i * .2, 0);
      }
    };

    // THE CHIP MESAS: every side is a stack of striped chips
    const clear = (x, z, y) => pieces.every(p => p.k !== 'climb' || Math.hypot(x - (p.a[0] + p.b[0]) / 2, z - (p.a[1] + p.b[1]) / 2) > 3 || y < p.y0 - .5 || y > p.y1 + .5);
    for (const [cx, cz, r, top, col] of MESAS) {
      const n = Math.round(r * 2.7);
      for (let k = 0, y = top - .5; y > 0; k++, y -= 1.5) for (let i = 0; i < n; i++) {
        const t = (i + (k % 2) * .5) / n * TAU, sx = Math.sin(t), sz = Math.cos(t);
        const out_ = gy(cx + sx * (r + .9), cz + sz * (r + .9), y + .4), inn = gy(cx + sx * (r - .8), cz + sz * (r - .8), top + .5);
        if (!(out_ < y - .3) || Math.abs(inn - top) > .3 || !clear(cx + sx * r, cz + sz * r, y)) continue;   // only where the face really shows
        const stripe = i % 3 === 0;
        a.box(cx + sx * (r + .1), y, cz + sz * (r + .1), TAU * r / n * 1.04, 1.05, stripe ? .62 : .5, stripe ? CREAM : col, 'plain', 0, t, 0);
      }
      // the chip's inlaid face on top: a ring and a suit
      for (let i = 0; i < n; i++) { const t = i / n * TAU, x = cx + Math.sin(t) * (r - 1.3), z = cz + Math.cos(t) * (r - 1.3); if (Math.abs(gy(x, z, top + .5) - top) < .1) paint(a, x, top, z, TAU * (r - 1.3) / n * (i % 2 ? .9 : .5), .36, i % 2 ? col : '#d8a020', t); }
    }
    // a great suit inlaid in the middle of the floors you fight and play on
    for (const [x, y, z, s, suit] of [[-22, 4, 14, 4.6, 0], [22.6, 12, 13, 4.4, 3], [-20, 20, -16, 5, 1], [4, 28, -28, 2.8, 2]]) {
      const col = suit < 2 ? RED : INK, put = (dx, dz, w, d, ry = 0, o = 0) => a.box(x + dx * s, y + .012 + o, z + dz * s, w * s, .02, d * s, col, 'plain', 0, ry, 0);
      if (suit === 0) { put(-.27, -.2, .56, .56, .785); put(.27, -.2, .56, .56, .785, .002); put(0, .1, .7, .7, .785, .004); }
      else if (suit === 1) put(0, 0, .84, .84, .785);
      else if (suit === 2) { put(0, -.38, .5, .5); put(-.34, .06, .5, .5, 0, .002); put(.34, .06, .5, .5, 0, .004); put(0, .44, .2, .5, 0, .006); }
      else { put(-.26, .1, .54, .54, .785); put(.26, .1, .54, .54, .785, .002); put(0, -.2, .66, .66, .785, .004); put(0, .55, .2, .5, 0, .006); }
    }
    // the square stacks
    for (const [x0, z0, x1, z1, y, col] of [[7, -10, 13, -4, 12, '#3a6ac8'], [6, -18, 12, -10, 20, '#3a9a5a'], [3, -24, 11, -18, 28, '#d8a020'], [-41, -36, -31, -26, 16, '#2c2450']]) {
      for (let k = 0, h = y - .5; h > 0; k++, h -= 1.5) for (const [mx, mz, len, t] of [[(x0 + x1) / 2, z1, x1 - x0, 0], [(x0 + x1) / 2, z0, x1 - x0, PI], [x0, (z0 + z1) / 2, z1 - z0, -PI / 2], [x1, (z0 + z1) / 2, z1 - z0, PI / 2]]) {
        const nx = Math.sin(t), nz = Math.cos(t);
        for (let u = -len / 2 + .6; u < len / 2; u += 1.2) {
          const x = mx + nz * u, z = mz - nx * u;
          if (!(gy(x + nx * .8, z + nz * .8, h + .4) < h - .3) || !clear(x, z, h)) continue;
          a.box(x + nx * .1, h, z + nz * .1, 1.22, 1.05, .4, Math.abs(Math.round(u / 1.2) + k) % 3 === 0 ? CREAM : col, 'plain', 0, t, 0);
        }
      }
    }
    // chip pillars under the bridges
    chips(.6, -4.4, -10, 15.4, 1.5, '#d8a020'); chips(0, 19.6, -10, 7.4, 1.3, '#3a6ac8'); chips(-6, -26.5, 0, 19.4, 1.5, '#3a9a5a');
    // the table: a wooden rim, turned legs, and a rug far below
    for (let i = 0; i < TABLE.length; i++) {
      const [x0, z0] = TABLE[i], [x1, z1] = TABLE[(i + 1) % TABLE.length], len = Math.hypot(x1 - x0, z1 - z0), t = Math.atan2(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      a.box(mx * 1.022, -.45, mz * 1.022, 1.8, 1.4, len + 1, '#8a4a2a', 'wood', 0, t, 0); a.box(mx * 1.022, .34, mz * 1.022, 1.1, .2, len + .6, '#b06a38', 'wood', 0, t, 0);
      a.box(x0 * 1.03, -6.6, z0 * 1.03, 2.2, 13, 2.2, '#6a3a22', 'wood');
    }
    a.box(0, -15.4, 0, 120, .6, 120, '#7a3a52', 'cloth');
    // chalk rings and cards lying where they were dealt
    for (let k = 0; k < 40; k++) { const t = k / 40 * TAU, x = Math.sin(t) * 13, z = 22 + Math.cos(t) * 13; if (Math.abs(gy(x, z, 1)) < .1) paint(a, x, 0, z, 1.9, .34, '#e8dca0', t); }
    const flat = (x, z, turn, suit) => { const y = gy(x, z, 3.5); if (!(y > -.5 && Math.abs(gy(x + 1.6, z, 3.5) - y) < .35 && Math.abs(gy(x, z + 1.6, 3.5) - y) < .35)) return; a.box(x, y + .07, z, 3, .1, 4.4, CREAM, 'plain', 0, turn, 0); a.box(x, y + .14, z, 1.1, .05, 1.1, suit < 2 ? RED : INK, 'plain', 0, turn + .785, 0); };
    [[-10, 22, .3, 0], [-2, 13, -.4, 2], [8, 17, .9, 1], [-30, -1, .2, 3], [-16, -4, 1.3, 1], [16, -30, -.6, 2], [22, 38, .5, 0], [-36, 24, -.8, 1], [19, -34, .15, 3], [-21, -36, -1.1, 0], [35, -25, .7, 2], [-37, 18, 1.9, 1], [14, 2, .1, 3], [-22, 38, .6, 2]].forEach(q => flat(...q));
    // loose chips scattered on the downs, and dice
    for (let i = 0; i < 90; i++) { const x = a.rr(-40, 40), z = a.rr(-37, 40), y = gy(x, z, 3.5); if (!(y > -.5) || Math.abs(gy(x + .7, z, 3.5) - y) > .2) continue; const c = a.pick([RED, '#3a6ac8', '#3a9a5a', CREAM, '#d8a020']); a.box(x, y + .07, z, .6, .12, .6, c, 'plain', 0, i, 0); a.box(x, y + .075, z, .6, .12, .6, c, 'plain', 0, i + .785, 0); }
    for (const [x, z, t] of [[13, 36, .4], [-36, 8, 1.1], [33, -26, .8]]) { const y = gy(x, z, 3.5); a.box(x, y + .55, z, 1.1, 1.1, 1.1, CREAM, 'plain', 0, t, 0); for (const [u, v] of [[0, 0], [-.3, -.3], [.3, .3]]) a.box(x + u, y + 1.12, z + v, .18, .04, .18, INK, 'plain', 0, t, 0); }
    // standing card tents and tall stakes: things to walk round
    for (const [x, z, turn, suit] of TENTS) { const y = Math.max(0, gy(x, z, 3.5)); card(x, y, z - 1.1, 3.4, 5.4, suit, turn, .34, true, .24); card(x, y, z + 1.1, 3.4, 5.4, (suit + 2) % 4, turn + PI, .34, true, .24); }
    for (const [x, z, c, n] of STAKES) { const y = Math.max(0, gy(x, z, 3.5)); chips(x, z, y, y + n * .9, 1.3, c); }
    // THE CARD HOUSES: walls of standing cards, two leaning on each other for a roof
    HOUSES.forEach((h, k) => {
      for (const [side, t] of [['s', 0], ['n', PI], ['e', PI / 2], ['w', -PI / 2]]) {
        const nx = Math.sin(t), nz = Math.cos(t), at = u => [h.x + nx * 3.62 + nz * u, h.z + nz * 3.62 - nx * u];
        for (const u of side === h.door ? [-2.65, 2.65] : [-2.3, 0, 2.3]) { const [x, z] = at(u); card(x, 0, z, side === h.door ? 1.6 : 2.2, 4.3, (k + (u > 0 ? 1 : 0) + (t > 0 ? 2 : 0)) % 4, t, 0, side === h.door || (u !== 0), .12); }
      }
      for (const [dx, dz, t, su] of [[0, -2.86, 0, 0], [-2.86, 0, PI / 2, 2], [2.86, 0, -PI / 2, 1]]) if (!(h.door === 'e' && dx > 0)) pip(h.x + dx, 2.3, h.z + dz, 1.1, (su + k) % 4, t);
      // the roof of the tent above, and a chimney of chips
      for (const s of [-1, 1]) a.box(h.x + s * 1.6, 6, h.z, 4.6, .16, 7.6, s > 0 ? CREAM : '#b8303c', 'plain', 0, 0, s * -.78);
      pip(h.x, 5.4, h.z + 3.86, 1.2, k ? 1 : 0, 0);
      chips(h.x + 2.4, h.z - 2.4, 4.4, 8.6, .55, k ? '#3a6ac8' : '#3a9a5a');
      // a table with cards on it, and a lamp
      a.box(h.x - 1.9, .7, h.z - 1.9, 1.5, .16, 1.5, '#8a4a2a', 'wood'); a.box(h.x - 1.9, .35, h.z - 1.9, .24, .7, .24, '#6a3a22', 'wood');
      for (let i = 0; i < 4; i++) a.box(h.x - 2.3 + i * .25, .8 + i * .004, h.z - 1.9, .4, .02, .6, CREAM, 'plain', 0, i * .3 - .4, 0);
      a.glow(h.x + 2.7, 2.4, h.z - 2.9, .34, .5, .34, '#ffd27a', 0, .7, 0);
    });
    // the leaning stack that holds the steps up its sleeve
    for (let i = 0; i < 4; i++) card(-9.4 + i * .06, gy(-9.4, 2.4, 3), 2.4 + i * .34, 2.2, 4.4, i % 4, -.7, .22 - i * .05, i % 2 === 0, .14);
    a.glow(-9.8, 5.4, 3.2, .34, .34, .34, '#ffd27a', .7, .7, 0);
    // the two leaning wings: tents of cards rising outside the table
    for (let i = 0; i < 3; i++) {
      const z = 24 - i * 17;
      card(-48, -14, z, 9, 15, i % 4, PI / 2, .26); card(-48, -.6, z - 3, 8, 13, (i + 1) % 4, PI / 2, -.26); card(-48, 12, z - 6, 7, 12, (i + 2) % 4, PI / 2, .24);
      a.box(-48, -.9, z - 2, 8, .3, 9, CREAM);
      card(48, -14, z - 6, 9, 15, (i + 1) % 4, -PI / 2, .26); card(48, -.6, z - 9, 8, 13, (i + 3) % 4, -PI / 2, -.26); card(48, 12, z - 12, 7, 12, i % 4, -PI / 2, .24);
      a.box(48, -.9, z - 8, 8, .3, 9, CREAM);
    }
    for (let i = 0; i < 4; i++) card(-22 + i * 9.5, -14, -48, 8.6, 14 + (i % 2) * 2, (i + 2) % 4, 0, i % 2 ? .2 : -.2);
    for (let i = 0; i < 3; i++) card(-19 + i * 9.5, 0, -49.6, 8, 13, i, 0, i % 2 ? -.2 : .2);
    // THE FOUR ACE PEAK: a tall pyramid of aces round the top, with a paper crown above it
    card(4, 11, -43, 11, 24, 3, 0, .2);
    card(-12, 11, -43, 9, 22, 1, .6, .26);
    card(19, 11, -40, 9, 22, 0, -.6, .26);
    card(4, 23, -47, 9, 20, 2, 0, .12);
    const CY = 42;
    for (let k = 0; k < 10; k++) {
      const t = k / 10 * TAU, x = 4 + Math.sin(t) * 4.6, z = -46 + Math.cos(t) * 4.6;
      a.box(x, CY, z, 3, 3.4, .3, '#ffd23a', 'cloth', 0, t, 0);
      a.box(x, CY + 2.8, z, 2, 2, .3, '#ffd23a', 'cloth', 0, t, .785);
      a.glow(x, CY + 4.5, z, .6, .6, .6, k % 2 ? '#ff6a7a' : '#8ae8ff', .7, t, .7);
      a.box(x, CY - .9, z + .001 * k, 3.05, .5, .42, RED, 'cloth', 0, t, 0);
    }
    for (const [x, c] of [[-.6, '#ff5a6a'], [8.8, '#5ac8ff']]) { a.box(x, 29.8, -32.6, .3, 3.4, .3, '#d8a020', 'metal'); a.glow(x, 31.8, -32.6, .7, .7, .7, c, .7, .4, .7); }
    // little card fans along the edges (on blocks)
    for (const [x, y, z, turn] of [[-28.8, 4, 19, .5], [29.4, 12, 18.9, -.5], [-27, 20, -12, .5]]) {
      a.box(x, y + .35, z, 1.2, .7, 1.2, '#d8a020', 'metal', 0, turn, 0);
      for (let k = -2; k <= 2; k++) { const rz = k * -.3; a.box(x + Math.sin(-rz) * 1, y + .65 + Math.cos(rz), z - k * .03, .9, 1.7, .08, CREAM, 'plain', 0, turn, rz); pip(x + Math.sin(-rz) * 1.25, y + .65 + Math.cos(rz) * 1.3, z + .08 - k * .03, .34, (k + 2) % 4, turn); }
    }
    for (const [x, y, z] of [[-6, 0, 40.8], [4.8, 0, 39.6], [29.4, 12, 7.4]]) chips(x, z, y, y + 1.4, .65, x < 0 ? '#3a9a5a' : RED);
    // the shuffler wheel on the east side, forever riffling
    const wheel = a.group(45, 25, 1, b => {
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.box(0, Math.cos(t) * 5, Math.sin(t) * 5, .2, 3.2, 1.8, i % 2 ? '#fdf6e8' : '#b8303c', 'plain', t, 0, 0); b.box(.2, Math.cos(t) * 2.2, Math.sin(t) * 2.2, .3, 4.2, .24, '#d8a020', 'metal', t, 0, 0); }
      b.box(.3, 0, 0, .8, 1.6, 1.6, '#ffd86a', 'metal', .785, 0, 0);
    });
    a.anim((dt, t) => { wheel.rotation.x = t * .4; });
    a.box(46.4, 5, 1, 1.2, 40, 1.2, '#8a4a2a', 'wood');
    // the thrown top hat, stuck mid air past the loose cards
    const hat = a.group(-40, 22.4, -5, b => { b.box(0, 0, 0, 3.6, .3, 3.6, '#1c1638', 'cloth'); b.box(0, 1.3, 0, 2.2, 2.6, 2.2, '#1c1638', 'cloth'); b.box(0, .55, 0, 2.34, .5, 2.34, '#d8303a', 'cloth'); b.box(0, 2.64, 0, 2.1, .1, 2.1, '#3a2c68', 'cloth'); });
    a.anim((dt, t) => { hat.position.y = 22.4 + Math.sin(t * 1.3) * .5; hat.rotation.z = .35 + Math.sin(t * .8) * .2; hat.rotation.y = t * .6; });
    // loose cards drifting in the air
    const flutter = [[-7, 16, 1], [8, 22, 14]].map(([x, y, z], i) => [a.group(x, y, z, b => { b.box(0, 0, 0, 1.4, 2, .07, CREAM); b.box(0, 0, .06, .55, .55, .04, i % 2 ? '#2c2450' : '#d8303a', 'plain', 0, 0, .785); b.box(0, 0, -.06, 1.2, 1.8, .04, '#b8303c', 'cloth'); }), x, y, z]);
    a.anim((dt, t) => flutter.forEach(([g, x, y, z], i) => { g.position.set(x + Math.sin(t * .5 + i * 2) * 2, y + Math.sin(t * .9 + i) * 1.2, z + Math.cos(t * .4 + i) * 1.4); g.rotation.set(Math.sin(t + i) * .6, t * (.5 + i * .12), Math.cos(t * .7 + i) * .5); }));
    // under the felt: stray coins, a lost button, fluff and lamps
    for (let i = 0; i < 14; i++) paint(a, a.rr(-4, 4), -5, a.rr(2, 10), a.rr(.4, .9), a.rr(.4, .9), a.pick(['#e8b83a', '#e8b83a', '#8a8aa8', '#d8d0c0']), a.rr(0, 3));
    for (const [x, y, z] of [[-4.4, -5, 10.4], [4.4, -5, 2], [-3, -4, -10.6], [25, 0, -7.6], [23, 0, -17.6]]) a.glow(x, y + 2.6, z, .34, .5, .34, '#ffd27a', 0, .7, 0);
    for (let i = 0; i < 6; i++) a.box(26.6, .3 + i * .32, -18.4, 1, .28, 1, i % 2 ? CREAM : RED, 'plain', 0, i * .5, 0);
    // bunting of paper suits strung high across the table
    for (const [p, q] of [[[-30, 22, 22], [-1, 22, 28]], [[1, 22, 28], [30, 24, 22]], [[-28, 33, -8], [-1, 41, -33]], [[9, 41, -33], [31, 22, -9]]]) {
      beam(a, p, q, .08, '#d8c090', 'cloth');
      for (let k = 1; k < 12; k++) { const u = k / 12; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - .5, p[2] + (q[2] - p[2]) * u, .6, .8, .08, [RED, CREAM, INK, '#ffd23a'][k % 4], 'cloth', 0, k, .785); }
    }
    a.sparkle(4, 31, -28, 6, ['#fff2a8', '#ffffff', '#ff9ab0'], 2.4, .2);
  }

  return finish({
    id: 'game_cards', name: 'The Card Citadel', line: 'Do not sneeze. Seriously.', cast: 'toybox', feel: 'open',
    theme: { sky: ['#34388c', '#ffc4a4'], fog: [58, 170], sun: '#fff4e0', light: [.93, .88, .84], air: ['#ffb0a0', '#ffffff'], abyss: { type: 'cloud', colors: ['#c0708a', '#eca0a0', '#ffe2cc'] } },
    floorY: -16, land, bottomless: [{ rect: [0, 0, 90, 90] }],
    palette: { top: '#f4ead8', side: '#c8b8a8', under: '#8a3a4a', trim: '#d8303a', pattern: 'plain' },
    skins: {
      felt: { top: '#3fa670', side: '#6a3a2a', under: '#4a2418', trim: '#62c890', pattern: 'cloth' },
      deck: { top: '#c8b8b0', side: '#d8c8bc', under: '#8a3a4a', trim: '#d8303a', pattern: 'plain' },
      face: { top: '#f8e8cc', side: '#d8c8b4', under: '#b8303c', trim: '#d8303a', pattern: 'plain' },
      noir: { top: '#d0c8f4', side: '#b8b0cc', under: '#2c2450', trim: '#3a2c6a', pattern: 'plain' },
      ace: { top: '#ffffff', side: '#ffd86a', under: '#c89020', trim: '#ffc830', pattern: 'plain' },
      under: { top: '#9a7488', side: '#6a4a5c', under: '#38243a', trim: '#e8c478', pattern: 'wood' },
      back: { top: '#c84a52', side: '#f0e4d0', under: '#f0e4d0', trim: '#ffe8b0', pattern: 'cloth' },
      joker: { top: '#8a5ac8', side: '#f0e4d0', under: '#3a2a6a', trim: '#ffd86a', pattern: 'cloth' },
      red: { top: '#e8505a', side: '#f8e8e0', under: '#8a2030', trim: '#ffffff', pattern: 'cloth' },
      lean: { top: '#f8e8d0', side: '#b8303c', under: '#8a2030', trim: '#c8303a', pattern: 'plain' },
      lean2: { top: '#e0e4f4', side: '#332a5c', under: '#221a44', trim: '#332a5c', pattern: 'plain' },
      chip0: { top: '#7aa8e8', side: '#3a6ac8', under: '#223c78', trim: '#fdf6e8', pattern: 'plain' },
      chip1: { top: '#8a80b8', side: '#2c2450', under: '#181430', trim: '#fdf6e8', pattern: 'plain' },
      chip2: { top: '#6ac88a', side: '#3a9a5a', under: '#1c5830', trim: '#fdf6e8', pattern: 'plain' },
      chip3: { top: '#ee7a70', side: '#d8303a', under: '#8a1420', trim: '#fdf6e8', pattern: 'plain' },
      chip4: { top: '#f4cc60', side: '#d8a020', under: '#8a6010', trim: '#fff2a0', pattern: 'plain' },
      house: { top: '#c89458', side: '#8a5a32', under: '#4a301e', trim: '#ffd86a', wall: '#f0e4d0', roof: '#b8303c', pattern: 'wood' }
    },
    pieces: docked(pieces),
    flags: ['flight'], switches: [sw('flight', 'boulder', -10.4, 0, 3.6, 'once')], volumes: [], lights: [],
    graph: 'b+a > c > top',
    gates: [
      gate('g1', -38, 8.6, -.6, 0, ['a', 'b'], { w: 4.6 }),
      gate('g2', .6, 16, -4.4, -2.3, ['a', 'b'], { w: 3.9 }),
      gate('g3', 10, 12, -37.6, PI / 2, ['a', 'b'], { w: 4.6 }),
      gate('g4', 16.4, 12, 1, .42, ['c'], { w: 4.4 }),
      // the crown's own door, at the foot of the peak: without it you could reach the top, and get behind g4, by way of c
      gate('g5', -5.2, 20, -27.4, PI / 2, ['c'], { w: 7.6 })
    ],
    start: [-1, 0, 37.6], exit: [-35, 16, -29],
    portals: { in: { x: 0, y: 0, z: 40.2, yaw: PI }, out: { x: -37.4, y: 16, z: -33, yaw: PI / 2 } },
    sites: {
      a: site(-22, 4, 14, 16, 14), b: site(22.6, 12, 13, 14, 14), c: site(-20, 20, -16, 16, 16), top: site(4, 28, -28, 10, 10),
      lm: site(4, 28, -31.6, 4, 2), hide: site(0, -5, 6, 10, 10), npc: site(2.8, 0, 34), s0: site(-14, 4, 13.4), s1: site(15, 12, 13)
    },
    zones: [
      { x: 0, y: 0, z: 37, r: 5.5, yaw: -.08, pitch: .16, dist: 9.4 },
      { x: 4, y: 28, z: -28, r: 8, pitch: .5, dist: 9 }
    ],
    checkpoints: [[0, 0, 37], [-22, 4, 14], [22, 12, 14], [-20, 20, -16], [4, 28, -28], [31, 8, -16], [-35, 16, -30], [0, -5, 6], [24, 0, -8]],
    secrets: [[4, 28, -32.9], [37.4, 12, 14], [-33.3, 20, -5.4], [-3.6, -5, 9.4]],
    nooks: [[4, 28, -32.9], [37.4, 12, 14], [-33.3, 20, -5.4], [-3.6, -5, 9.4], [-31, 0, 30], [-20, 0, -36], [23, 0, -17]],
    chests: [[-28.6, 4, 12], [23, 0, -17], [-11.4, 0, -20], [-38.4, 16, -34.4]],
    find: { id: 'card_flip', name: 'The Face Down Card', at: [-2, -5, 8], r: 2, v: 'POSE', p: { seq: [2] } },
    mechanic: { id: 'collapse_rebuild', family: 'sinking footing' },
    props: ['betting chip mesas', 'riffle wheel', 'card fans', 'thrown top hat', 'card houses', 'paper crown', 'folding cards'],
    art
  });
})();

/* ================================================================================================
   40. THE QUIET MOON: a ragged grey moon of crater bowls, every one a different depth, with raised rims,
   a crater highland, a central peak in a ring trench, and a lava tube running under it all. Outdoors
   the gravity is low: a goblin can bound up a wall twice its own height
   ================================================================================================ */
const moon = (() => {
  const rock = (x, y, z, w, d, o) => deck(x, y, z, w, d, { skin: 'float', thick: .5, open: true, ...o });
  const rc = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
  const arc = (cx, cz, r, a0, a1) => Array.from({ length: 9 }, (_, i) => { const t = a0 + (a1 - a0) * i / 8; return [cx + Math.sin(t) * r, cz + Math.cos(t) * r]; });
  // a raised rim round a bowl: an arc of broken rock (angles from +z, toward +x)
  const rim = (cx, cz, r, a0, a1, y, w = 2.4) => ({ op: 'raise', shape: { line: arc(cx, cz, r, a0, a1), w }, y });
  // the bowls you can bound in and out of: [x, z, radius, floor] in steps one hop (or one great bound) apart
  const BOWLS = [[28, 27, 10, -4], [-12, -35, 9.4, -4], [31, -32, 8, -3], [-34, 9, 8.6, -4]];

  const land = {
    cell: 1, lantern: [3.4, 7], box: [-45, -45, 45, 45], base: -20, y: null, seed: 40, skin: 'dust', rock: 'crest',
    // each height its own dust: blue in the bowls, warm on the highland, brass on the peak
    bands: [{ above: -20, skin: 'deep' }, { above: -1.4, skin: 'dust' }, { above: 4, skin: 'mouse' }, { above: 7, skin: 'pad' }, { above: 10.4, skin: 'ridge' }, { above: 17, skin: 'glass' }],
    ops: [
      { op: 'level', shape: { at: [0, 0], r: 43, rough: .12 }, y: 0 },
      { op: 'bumps', shape: { at: [0, 0], r: 42 }, amp: .12, freq: .2 },
      ...BOWLS.map(([x, z, r, y]) => ({ op: 'steps', shape: { at: [x, z], r, rough: .12 }, y0: -1, y1: y, n: -y, tread: 2 })),
      rim(28, 27, 10, -1.2, 2.6, 1.8), rim(31, -32, 9, 1, 4.4, 1.8),
      { op: 'level', shape: { at: [2, 25], r: 7.5 }, y: 0 },
      // C THE DEEP CRATER: two great steps down, and a broken wall round the north and west
      { op: 'steps', shape: { at: [-22, -6], r: 15 }, y0: -1, y1: -4, n: 4, tread: 1.6 },
      rim(-22, -6, 16.2, -2.5, -1.9, 2.6), rim(-22, -6, 16.2, -1.1, -.2, 2.6),
      // S the landing mound, M the mouse village's crater, X the home butte
      { op: 'level', shape: { at: [-30, 32], r: 8.4 }, y: 6 },
      { op: 'level', shape: rc(-41, -40, -25.6, -24), y: 6 },
      { op: 'level', shape: rc(11, -5, 21, 5), y: 8 },
      // B THE HIGHLAND, a crater rim twelve high
      { op: 'level', shape: { poly: [[20, -21], [37, -23], [43, -14], [43, 6], [36, 12], [21, 10]] }, y: 12 },
      // T THE PEAK in its ring trench
      { op: 'dig', shape: { at: [2, -30], r: 15.5, rough: .1 }, y: -3 },
      { op: 'level', shape: { at: [2, -30], r: 10.2 }, y: 20 },
      // a knot of broken rock in the middle of the plain
      { op: 'raise', shape: { at: [0, 8], r: 3.8, rough: .5 }, y: 5 },
      // a slumped side to every bowl: the walking way out
      { op: 'trail', w: 5, skin: 'deep', pts: [[26, -4, 27], [17.5, 0, 27]] }, { op: 'trail', w: 5, skin: 'deep', pts: [[-13, -4, -34], [-16, 0, -26]] },
      { op: 'trail', w: 5, skin: 'deep', pts: [[30, -3, -32], [21.5, 0, -34]] }, { op: 'trail', w: 5, skin: 'deep', pts: [[-34, -4, 9], [-34, 0, 18]] },
      { op: 'trail', w: 5, skin: 'deep', pts: [[-14, -4, -4], [-4.5, 0, -4]] },
      // the ways over the ground
      { op: 'trail', w: 5.8, skin: 'crest', pts: [[-34, 6, 30], [-37.4, 3.4, 23.4], [-29, 0, 19], [-24, 0, 19]] },              // S-A, round behind the mound
      { op: 'trail', w: 5.6, skin: 'crest', pts: [[-30, -4, -14], [-34.5, -2, -15.6], [-40.4, 1, -18.2], [-40, 6, -29], [-37, 6, -30]] },   // C-M
      // THE HOME RIDGE: the peak's one walking way down, through a gatehouse of rock
      { op: 'trail', w: 5.6, skin: 'crest', pts: [[2, 20, -23], [-2, 17.2, -18.5], [-2, 14.4, -12.8], [-2, 14.4, -8.5], [1.4, 11, -2.3], [8, 8, -.6], [12, 8, -.6]] },
      { op: 'raise', shape: rc(-9.5, -12.6, 5.5, -9.4), y: 21 },
      // a standing rock in the crevasse east of the ridge: no long low-gravity bound from the upper shelf on to it, past the gatehouse
      { op: 'raise', shape: { poly: [[5, -20.5], [7, -20.5], [7, -12.6], [1, -12.6], [1, -17.4], [2, -17.4], [2, -18], [3, -18], [3, -19.2], [5, -19.2]] }, y: 25 },
      { op: 'dig', shape: rc(-4.4, -12.6, .4, -9.4), y: 14.4 },
      // the walled launch yards: the only way in to each throwing pad is through its gate
      { op: 'raise', shape: rc(12, 13.6, 21, 23.4), y: 5.6 }, { op: 'level', shape: rc(12, 16, 18.6, 21), y: 0 },       // A to B
      { op: 'raise', shape: rc(-27, -39.4, -17.4, -28.2), y: 11.6 }, { op: 'level', shape: rc(-27, -36, -19.6, -30.4), y: 6 },   // M to T
      { op: 'raise', shape: rc(28, -22.4, 38, -12.8), y: 17.4 }, { op: 'level', shape: rc(30.4, -20, 35.6, -12.8), y: 12 },      // B to T
      // UNDERGROUND: the lava tube from the deep crater, the cavern, and the two shafts out of it
      { op: 'cave', w: 5.8, h: 4.8, skin: 'tube', pts: [[-13, -4, -10], [-9, -6, -16], [0, -11, -20], [3.4, -14, -13], [2, -16, -6]] },
      { op: 'cave', shape: rc(-3, -7, 7, 3), y: -16, h: 5.4, skin: 'tube' },
      { op: 'cave', w: 5, h: 4.6, skin: 'tube', pts: [[2, -16, 2], [2, -16, 15]] },
      { op: 'cave', shape: rc(-.2, 13, 4.2, 17), y: -16, h: 40, skin: 'tube' },
      { op: 'raise', shape: { line: arc(16, -15, 5.6, 0, TAU), w: 2.6 }, y: 14.2 },              // the geyser's chimney: nobody drops in from outside
      { op: 'cave', w: 5, h: 4.8, skin: 'tube', pts: [[5, -16, -2], [9, -16, -7.6], [13, -16, -13], [16, -16, -15]] },
      { op: 'cave', shape: { at: [16, -15], r: 4.4 }, y: -16, h: 44, rough: 0, skin: 'tube' }
    ]
  };

  const pieces = [
    { k: 'pad', x: 16.4, y: 0, z: 18.5, to: [25, 12, 4], h: 3, r: 1.2 },                               // A-B
    { k: 'pad', x: 33, y: 12, z: -17, to: [6.4, 20, -28], h: 8, r: 1.2 },                              // B-T
    { k: 'pad', x: -22.6, y: 6, z: -33.2, to: [-3, 20, -31], h: 6, r: 1.2 },                           // M-T
    { k: 'pad', kind: 'geyser', x: 16.4, y: -16, z: -15, to: [24, 12, -9], h: 7, every: 4, r: 1.4 },   // H-B: the tube's great geyser
    { k: 'pad', kind: 'geyser', x: -28, y: -4, z: -2, to: [-30, 6, 28], h: 4, every: 5, phase: 2, r: 1.2 },  // C-S
    { k: 'climb', a: [21, -1.8], b: [21, 1.2], y0: 8, y1: 12, yaw: -PI / 2, style: 'bone' },           // B-X
    { k: 'climb', a: [-34.4, -24], b: [-31.4, -24], y0: 0, y1: 6, yaw: 0, style: 'rock' },             // up to the mouse village
    zip([12, 8, 3.8], [6, 0, 14], { speed: 9, shortcut: true }),                                       // X-A
    zip([-7, 20, -26.4], [-28, 6, 29], { shortcut: true, speed: 14 }),                                 // T-S
    { k: 'door', a: [-22, -4, 1.3], ayaw: PI, b: [-26.6, 6, 33.6], byaw: -PI / 2, color: '#8ae8ff', shortcut: true, when: { flag: 'hatch' } },     // the steam hatch
    { k: 'door', a: [15.4, 8, 2], ayaw: PI / 2, b: [-27.6, 6, 33], byaw: -PI / 2, color: '#ffd23d', shortcut: true, oneWay: true },   // the home pad's recall beam
    { k: 'ladder', x: 2, z: 16.9, y0: -16, y1: 0, yaw: PI, style: 'chain' },                           // A-H
    // floating rocks: long low-gravity hops
    rock(-39.5, 7, -43, 3, 3), rock(-44, 8.6, -39, 2, 2.6),
    rock(-23.5, 6.4, 22.6, 3, 3), rock(-20, 7.6, 18.6, 3, 3), rock(-17.6, 9, 13.8, 3, 3),
    rock(29.6, 12, 14.6, 3, 3), rock(29, 9.4, 19, 3, 3), rock(26, 7.4, 22.6, 3, 3), rock(21.6, 5.6, 25, 3, 3),   // the long fall home: down only
    deck(2, 20, -40.4, 3.4, 4.8, { skin: 'glass', thick: .4 }),                                       // behind the long glass
    // props you can bump into
    hid(-35.4, 6, 28.4, 1.4, 3, 1.4), hid(-25, 6, 36, 1.2, 1, 1.2),               // lander legs
    hid(37, 12, 3, 1.4, 1.4, 1.4), hid(22, 12, -15.3, 1.6, 1.8, 1.4),             // the camp
    hid(-32, 6, -37.6, 2, 2.2, 2), hid(-28, 6, -37.6, 2, 2, 2), hid(-38, 6, -27.6, 1.6, 1.8, 1.6),   // mouse houses
    hid(9.6, 0, 31.8, 1.4, 1.4, 1.4),
    hid(-15, 0, 24, 1.8, 1.8, 2.2), hid(-6, 0, 16, 1.6, 1.8, 4),                  // boulders the ways bend round
    ...[[-17, 19], [13, 30], [-18, 36]].map(([x, z]) => hid(x, 0, z, 2.4, 3, 2.4))    // standing stones
  ];

  function art(a) {
    const GREY = ['#8a889a', '#7a788a', '#6a687a', '#9a98aa', '#5a586c'];
    const gy = (x, z, under) => a.ground(x, z, under);
    const on = (x, z, y, r = .8) => [[r, 0], [-r, 0], [0, r], [0, -r], [0, 0]].every(([i, j]) => Math.abs(gy(x + i, z + j, y + 1) - y) < .25);
    // the far moonscape: grey hills and great ring craters at the edge of the world
    for (let i = 0; i < 44; i++) { const t = i / 44 * TAU, r = a.rr(56, 70), s = a.rr(7, 14); a.far(Math.sin(t) * r, -24 + a.rr(-2, 6), Math.cos(t) * r, s, s * a.rr(.5, 1.1), s, GREY[i % 5], 'stone', .2, t, .15); }
    for (const [x, y, z, r] of [[-62, -18, -30, 14], [58, -20, 36, 17], [30, -24, -68, 12]]) for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; a.far(x + Math.sin(t) * r, y + 3, z + Math.cos(t) * r, 5.4, 6 + (i % 3) * 2, 3.4, GREY[(i + 1) % 5], 'stone', 0, t, 0); }
    // broken boulders round the lips of every bowl: low, so the drop still reads
    for (const [cx, cz, r, y, n] of [[-22, -6, 16.6, 0, 46], [28, 27, 10, 0, 26], [-12, -35, 9, 0, 24], [31, -32, 9.4, 0, 22], [-34, 9, 8, 0, 20], [2, -30, 16.6, 0, 40], [2, 25, 14, 0, 24]]) for (let i = 0; i < n; i++) {
      const t = i / n * TAU, x = cx + Math.sin(t) * r, z = cz + Math.cos(t) * r, h = gy(x, z, 3);
      if (!(h > -.5 && h < 3) || !on(x, z, h, .7)) continue;
      const s = a.rr(.45, 1.1); a.box(x, h + s * .35, z, s, s * .7, s, GREY[i % 5], 'stone', a.rr(-.2, .2), t, a.rr(-.2, .2)); if (i % 3 === 0) a.box(x + .2, h + s * .85, z, s * .5, s * .4, s * .5, '#c8c6d8', 'stone', 0, t, 0);
    }
    // old rover tracks from the landing mound to every place worth going
    for (const way of [[[-9, 29], [-4, 25]], [[4, 20], [10, 18.5]], [[-3, 20], [-12, 12], [-10, 2], [-7, -2]], [[8, 26], [14, 34], [20, 33]], [[-9, 29], [-24, 18], [-30, 17]]])
      for (let k = 0; k + 1 < way.length; k++) {
        const [x0, z0] = way[k], [x1, z1] = way[k + 1], len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
        for (let d = .4, i = 0; d < len; d += 1.5, i++) for (const side of [-.8, .8]) {
          const x = x0 + ux * d + uz * side, z = z0 + uz * d - ux * side, h = gy(x, z, 3);
          if (h > -2.5 && on(x, z, h, .5)) a.box(x, h + .02, z, .3, .02, i % 3 ? 1.15 : .7, '#8c889e', 'sand', 0, Math.atan2(ux, uz), 0);
        }
      }
    // old standing stones ringed by their own pale dust, and the two great boulders
    for (const [x, z] of [[-17, 19], [13, 30], [-18, 36]]) {
      const b = gy(x, z, 3);
      for (const [dx, dz, h, w] of [[0, 0, 5.4, 1.2], [1, .5, 2.8, .8], [-.8, .7, 1.7, .7], [.4, -1, 3.6, .7]]) { a.box(x + dx, b + h / 2, z + dz, w, h, w, GREY[(h * 2 | 0) % 5], 'stone', dz * .07, dx + dz, -dx * .07); a.box(x + dx, b + h + .1, z + dz, w * .55, .34, w * .55, '#c8c6d8', 'stone', 0, dx, 0); }
      a.glow(x, b + 5.8, z, .3, .3, .3, '#8ae8ff', .7, .4, .7);
      for (let k = 0; k < 16; k++) { const t = k / 16 * TAU; if (on(x + Math.sin(t) * 2.4, z + Math.cos(t) * 2.4, b, .4)) paint(a, x + Math.sin(t) * 2.4, b, z + Math.cos(t) * 2.4, .8, .2, '#dcd8ea', t, 'sand'); }
    }
    for (const [x, z, w, d] of [[-15, 24, 1.8, 2.2], [-6, 16, 1.6, 4]]) { const y = gy(x, z, 3); a.box(x, y + .7, z, w, 1.6, d, GREY[0], 'stone', 0, .12, .05); a.box(x, y + 1.7, z - .2, w * .6, .7, d * .6, GREY[3], 'stone', 0, .5, -.1); a.box(x + .2, y + 2.1, z, w * .3, .3, d * .3, '#c8c6d8', 'stone', 0, .9, 0); }
    // teeth of rock on the highland's far side and along the edge of the plain
    for (const [x, z, h] of [[41.6, -13, 7], [42, -4, 5], [41.6, 5, 4], [23, -20, 4], [36.8, -21.6, 3]]) {
      const y = Math.max(12, gy(x, z, 30));
      for (let k = 0; k < 4; k++) a.box(x, y + h * (k + .5) / 4, z, 2.4 - k * .5, h / 4 + .06, 2.4 - k * .5, GREY[(k + Math.abs(x | 0)) % 5], 'stone', 0, k * .5, 0);
    }
    for (let i = 0; i < 70; i++) { const t = i / 70 * TAU, x = Math.sin(t) * 40.6, z = Math.cos(t) * 40.6, y = gy(x, z, 3); if (!(y > -.5 && y < .5) || (z > 18 && x < -8)) continue; const h = a.rr(1, 4.5); a.box(x, y + h / 2, z, a.rr(1.2, 2.6), h, a.rr(1.2, 2.6), GREY[i % 5], 'stone', a.rr(-.2, .2), t, a.rr(-.2, .2)); }
    // lamps on the tops of the walled yards and the gatehouse, so they are found from afar
    for (const [x, y, z] of [[12.8, 5.6, 14.4], [12.8, 5.6, 22.6], [-26.2, 11.6, -29], [-26.2, 11.6, -38.6], [28.8, 17.4, -13.6], [37.2, 17.4, -13.6], [-8.6, 21, -11], [4.6, 21, -11]]) { a.box(x, y + .6, z, .2, 1.2, .2, '#c8ccd8', 'metal'); a.glow(x, y + 1.4, z, .5, .5, .5, '#ffd27a', .7, .4, .7); }
    // THE BLUE WORLD with a bite out of it, hanging over the long glass
    const EX = -20, EY = 36, EZ = -104, R = 19, S = 2.6;
    const bite = (dx, dy) => Math.hypot(dx - 17, dy - 9) < 10 || Math.hypot(dx - 13.4, dy - 18) < 4.4 || Math.hypot(dx - 20.4, dy + 1) < 4.4;
    farOff(a, true, f => {
      for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
        const dx = i * S, dy = j * S, d = Math.hypot(dx, dy);
        if (d > R + .4 || bite(dx, dy)) continue;
        const land_ = Math.sin(dx * .23 + dy * .11) + Math.sin(dy * .31 - dx * .08 + 2) > .7, cap = dy > 13.5 || dy < -15, cl = Math.sin(dx * .5 + 1) * Math.sin(dy * .9) > .75;
        const dep = Math.sqrt(Math.max(0, R * R - d * d)) * .34, shade = dx + dy * .4 < -12;
        f.glow(EX + dx, EY + dy, EZ + dep, S + .02, S + .02, 2, cap || cl ? '#eaf8ff' : land_ ? (shade ? '#3a9a5a' : '#5ac86a') : (shade ? '#1e5ab0' : d > R - 2.4 ? '#7ad0ff' : '#2e78d8'));
      }
      for (let k = 0; k < 9; k++) {
        if (k === 4) continue;
        const t = -2.7 - (k - 4) * .24, px = 17 + Math.cos(t) * 10.6, py = 9 + Math.sin(t) * 10.6;
        if (Math.hypot(px, py) < R) f.glow(EX + px, EY + py, EZ + 7, 1.5, 1.5, .6, '#ffd8a0', 0, 0, t + .785);
      }
      for (let i = 0; i < 24; i++) f.glow(EX + 15 + a.rr(-2, 9), EY + 8 + a.rr(-8, 9), EZ + a.rr(-1, 5), .7, .7, .7, i % 2 ? '#5ac86a' : '#7ad0ff', a.R(), a.R(), 0);
      for (let i = 0; i < 150; i++) { const t = a.rr(0, TAU), r = a.rr(70, 105), s = a.rr(.18, .55); f.glow(Math.sin(t) * r, a.rr(-6, 78), Math.cos(t) * r, s, s, s, a.pick(['#ffffff', '#ffffff', '#ffe8b0', '#b8d8ff']), .7, t, .7); }
    });
    // THE LONG GLASS: a great dish on a mast, aimed at the world
    for (const s of [-1, 1]) { beam(a, [2 + s * 6.4, 8, -43], [2 + s * 1.2, 27, -44.5], .7, '#8a8a96', 'metal'); a.box(2 + s * 6.4, 7.6, -43, 1.8, .6, 1.8, '#5a586c', 'metal'); }
    a.box(2, 16, -44.6, 1.6, 24, 1.6, '#a8a8b8', 'metal'); for (let y = 8; y < 28; y += 3.4) a.box(2, y, -44.6, 2.2, .3, 2.2, '#c8a85a', 'metal');
    const dish = a.group(2, 28.6, -44, (b, l) => {
      b.box(0, 0, -.6, 3.2, 3.2, .7, '#8a8a96', 'metal', 0, 0, .785);
      for (let ring = 1; ring <= 3; ring++) { const r = ring * 2.25, n = 6 + ring * 6; for (let i = 0; i < n; i++) { const t = i / n * TAU; b.box(Math.sin(t) * r, Math.cos(t) * r, ring * ring * .2 - .4, TAU * r / n + .1, 2.3, .26, (i + ring) % 2 ? '#e8ecf4' : '#c8ccdc', 'metal', -Math.cos(t) * ring * .17, Math.sin(t) * ring * .17, -t); } }
      for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; l.box(Math.sin(t) * 7.9, Math.cos(t) * 7.9, 1.6, .45, .45, .3, i % 2 ? '#8ae8ff' : '#fff2b0'); }
      for (let i = 0; i < 3; i++) { const t = i / 3 * TAU + .5; for (let k = 1; k < 6; k++) b.box(Math.sin(t) * 6.6 * (1 - k / 6), Math.cos(t) * 6.6 * (1 - k / 6), 1 + k * .75, .2, .2, .9, '#c8a85a', 'metal'); }
      l.box(0, 0, 5.6, .9, .9, .9, '#8ae8ff', .6, .6, 0);
    });
    a.anim((dt, t) => { dish.rotation.set(-.5 + Math.sin(t * .17) * .03, -.14 + Math.sin(t * .11) * .06, 0); });
    for (let k = 0; k < 20; k++) { const t = k / 20 * TAU; paint(a, 2 + Math.sin(t) * 3.6, 20, -30 + Math.cos(t) * 3.6, 1, .14, '#e8c060', t, 'metal'); }
    for (const x of [-3.4, 7.4]) { a.box(x, 20.6, -36, .9, 1.2, .9, '#8a6a3a', 'metal'); a.glow(x, 21.4, -36, .3, .3, .3, '#8ae8ff'); }
    // THE LANDER on the mound, with gold foil and crooked legs
    const LX = -38.2, LZ = 36.4;
    for (const s of [-1, 1]) for (const d of [-1, 1]) { beam(a, [LX + s * 1.4, 7.6, LZ + d * 1.1], [LX + s * 2.8, 6.1, LZ + d * 2.2], .3, '#c8ccd8', 'metal'); a.box(LX + s * 2.8, 6.1, LZ + d * 2.2, 1, .2, 1, '#8a8a96', 'metal'); }
    a.box(LX, 7.8, LZ, 2.6, 1.5, 2.4, '#e8b83a', 'metal'); for (let i = 0; i < 5; i++) a.box(LX - 1 + i * .5, 7.8 + (i % 2) * .24, LZ - 1.25, .46, .8, .1, i % 2 ? '#c89a2a' : '#ffd860', 'metal', 0, 0, a.rr(-.2, .2));
    a.box(LX, 9.3, LZ, 1.9, 1.5, 1.8, '#e8ecf4', 'metal'); a.box(LX, 10.2, LZ, 1.3, .4, 1.3, '#c8ccd8', 'metal', 0, .785, 0);
    a.box(LX + 1, 9.4, LZ - .3, .12, .7, .7, '#2a3a68'); a.glow(LX + 1.06, 9.4, LZ - .3, .06, .5, .5, '#8ae8ff', .785, 0, 0);
    a.box(LX + .3, 11, LZ, .1, 1.4, .1, '#c8ccd8', 'metal'); a.glow(LX + .3, 11.8, LZ, .3, .3, .3, '#ff5a4a');
    for (const [x, z] of [[-35.4, 28.4], [-25, 36]]) { a.box(x, 6.4, z, 1.1, .8, 1.1, '#8a8a96', 'metal', 0, .6, 0); beam(a, [x, 6.6, z], [x - .5, 8.4, z + .4], .28, '#c8ccd8', 'metal'); }
    // the steam hatches: riveted rings that hiss (turn = which way the ring faces)
    for (const [x, y, z, turn] of [[-22, -4, 1.95, PI], [-25.95, 6, 33.6, -PI / 2]]) {
      const cs = Math.cos(turn), sn = Math.sin(turn), at = (u, v) => [x + cs * u + sn * v, z - sn * u + cs * v];
      for (let k = 0; k < 10; k++) { const t = k / 10 * TAU, q = at(Math.sin(t) * 1.15, 0); a.box(q[0], y + 1.25 + Math.cos(t) * 1.15, q[1], .75, .45, .5, '#8a8a96', 'metal', 0, turn, -t); }
      const d = at(0, -.14), g = at(0, -.05), f = at(0, .1);
      a.box(d[0], y + 1.25, d[1], 1.9, 1.9, .14, '#141c34', 'plain', 0, turn, 0); a.glow(g[0], y + 1.25, g[1], .5, .5, .05, '#8ae8ff', 0, turn, .785);
      a.box(x, y + .12, z, 2.6, .24, .7, '#5a586c', 'stone', 0, turn, 0); a.smoke(f[0], y + 2.4, f[1], ['#d8e8ff', '#ffffff'], .8);
    }
    // flags of odd socks
    for (const [x, z, c, under] of [[-26, 27, '#ff6a7a'], [-6, 32, '#ffd23d'], [38, -7, '#5ad8ff'], [-30, -12, '#8aff8a', 3], [19.6, -4, '#c88aff'], [-10, 2, '#ff9a5a'], [24, 36, '#8ae8ff'], [-30, -33, '#ff9ac0']]) {
      const y = gy(x, z, under);
      a.box(x, y + 1.5, z, .1, 3, .1, '#c8ccd8', 'metal');
      a.box(x + .45, y + 2.6, z, .9, .46, .1, c, 'cloth'); a.box(x + .7, y + 2.2, z, .42, .5, .11, c, 'cloth'); a.box(x + .98, y + 2.02, z, .5, .26, .12, '#f4ecd8', 'cloth'); a.box(x + .12, y + 2.6, z, .2, .48, .12, '#f4ecd8', 'cloth');
    }
    // cheese wedges, here and there
    const wedge = (x, y, z, s, ry) => { for (let k = 0; k < 4; k++) a.box(x + Math.cos(ry) * k * .28 * s, y + (.42 - k * .09) * s, z - Math.sin(ry) * k * .28 * s, .3 * s, (.84 - k * .18) * s, (.9 - k * .15) * s, '#ffd23d', 'sand', 0, ry, 0); a.box(x, y + .5 * s, z + .47 * s, .18 * s, .18 * s, .04, '#c8901a', 'plain', 0, ry, 0); };
    wedge(-35, 6, -26, 1.2, .5); wedge(9.6, gy(9.6, 31.8), 31.8, 1.3, 2.4); wedge(-28.6, -4, -10, .7, 4); wedge(29.6, -4, 28, 1.6, 1);
    // the mouse village: round houses with lit windows
    const house = (x, y, z, r, c) => {
      octa(a, x, y, y + r * 1.2, z, r, c, 'stone'); octa(a, x, y + r * 1.2, y + r * 1.6, z, r * .8, '#c8a878', 'sand'); octa(a, x, y + r * 1.6, y + r * 1.95, z, r * .5, '#a8885a', 'sand');
      a.glow(x, y + r * .7, z + r * .93, r * .34, r * .4, .1, '#ffd27a'); a.box(x + r * .45, y + r * .3, z + r * .9, r * .28, r * .6, .14, '#4a2a1a', 'wood', 0, .3, 0);
      for (const s of [-1, 1]) a.box(x + s * r * .55, y + r * 2, z, r * .4, r * .4, .14, '#e8b8c8', 'cloth', 0, 0, .785);
    };
    house(-32, 6, -37.6, 1.1, '#e8d8a0'); house(-28, 6, -37.6, 1, '#d8c090'); house(-38, 6, -27.6, .85, '#f0e0b0');
    for (const [x, z, y] of [[-39.6, -36, 6], [-39.6, -38.6, 6], [-35.6, -38.6, 6]]) house(x, y, z, .7, '#e0cc98');
    for (const [x, y, z] of [[-27, 6, -26.4], [-30, -4, 1], [-17, -4, -13]]) { a.box(x, y + .7, z, .1, 1.4, .1, '#8a6a4a', 'wood'); a.box(x, y + 1.45, z, .7, .12, .7, '#8a8a96', 'metal', 0, .4, 0); a.box(x, y + 1.66, z, .42, .34, .42, '#a8a8b8', 'metal', 0, .4, 0); a.box(x, y + 1.95, z, .1, .26, .1, '#ff6a5a', 'metal'); }
    // ridge camp: a tent, a stove with a kettle of stars
    for (const s of [-1, 1]) a.box(37 + s * .4, 12.62, 3, 1.1, .16, 1.4, s > 0 ? '#e8582a' : '#c84a22', 'cloth', 0, 0, s * -.85);
    a.box(22, 12.5, -15.3, 1.4, 1, 1.3, '#5a586c', 'metal'); a.box(22, 13.4, -15.3, .8, .8, .8, '#8a8a96', 'metal', 0, .785, 0); a.fire(22, 13.05, -14.75, ['#8ae8ff', '#c88aff'], .5); a.smoke(22, 14, -15.3, ['#d8e0ff', '#c8c6d8'], 1);
    // the rover, parked on the home butte's shoulder
    for (const s of [-1, 1]) for (const d of [-1, 0, 1]) a.box(17.4 + d * 1, 8.4, 3.6 + s * .7, .8, .8, .4, '#3a3848', 'metal', 0, 0, .785);
    a.box(17.4, 9, 3.6, 2.6, .5, 1.4, '#c8ccd8', 'metal'); a.box(16.6, 9.9, 3.6, .12, 1.4, .12, '#8a8a96', 'metal'); a.box(16.6, 10.7, 3.6, .7, .46, .5, '#e8ecf4', 'metal'); a.glow(16.6, 10.7, 3.88, .26, .26, .06, '#8ae8ff');
    for (let k = 0; k < 24; k++) { const t = k / 24 * TAU; paint(a, 16 + Math.sin(t) * 3.9, 8, Math.cos(t) * 3.9, .9, .2, k % 2 ? '#ffd23d' : '#f4f4fa', t); }
    // launch arrows before each pad, and painted rings round them
    for (const [x, y, z, ry] of [[13.8, 0, 18.5, PI / 2], [33, 12, -14.6, PI], [-24.8, 6, -33.2, PI / 2]]) for (let k = 0; k < 2; k++) for (const s of [-1, 1]) paint(a, x + Math.cos(ry) * s * .34 + Math.sin(ry) * k * .6, y + k * .001, z - Math.sin(ry) * s * .34 + Math.cos(ry) * k * .6, .22, .8, '#8ae8ff', ry - s * .8);
    // footprints nobody made, to the buried music box
    for (let i = 0; i < 9; i++) paint(a, -29 - i * .7 + (i % 2) * .34, 6, -30.6 + i * .28, .24, .4, '#4a4a68', -1.1);
    // small craters painted and ringed on the floors
    for (const [x, z, r, under] of [[-2, 20.4, 1.2], [7, 30, .8], [31, -4, 1], [39, -10, .7], [-25, -10, 2, 0], [-17, -2, 1.1, 0], [-34, -33, .7], [-30, 35, .8], [20, 38, 1.4], [-10, 8, 1.6], [8, 8, 1], [-24, 14, 1.2], [14, -36, 1.3], [38, 16, 1.5]]) {
      const y = gy(x, z, under);
      if (!on(x, z, y, r)) continue;
      for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; a.box(x + Math.sin(t) * r, y + .05, z + Math.cos(t) * r, r * .55, .1, .22, '#c8c6d8', 'stone', 0, t, 0); }
      paint(a, x, y, z, r * 1.2, r * 1.2, '#5a586c', .785, 'sand');
    }
    // glowing moonstone, thick in the bowls and in knots on the plain
    const gem = (x, z, c, k, under) => { const y = gy(x, z, under); if (!on(x, z, y, .5)) return; for (let i = 0; i < 4; i++) { const t = i * 1.7 + k, r = i ? .45 : 0, h = i ? .5 + (i % 3) * .28 : 1.5; a.glow(x + Math.sin(t) * r, y + h / 2, z + Math.cos(t) * r, .24, h, .24, c, Math.sin(t) * (i ? .3 : .05), t, Math.cos(t) * (i ? .3 : .05)); } a.box(x, y + .08, z, 1.1, .18, 1.1, '#5a586c', 'stone', 0, k, 0); };
    [[30.6, 25.4], [25.6, 29], [-10, -36.6], [33, -30.6], [29.6, -34.4], [-35.8, 7], [-28, -12], [-16.4, 0], [-28.6, 1.4], [-14, -11], [-12, 12], [10, 36], [-4, 39], [33, 17], [24, -36], [-20, 27], [9, 4.4]].forEach(([x, z], i) => gem(x, z, ['#8ae8ff', '#c88aff', '#8affd8'][i % 3], i, 3));
    // ripples in the sea of dust
    for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) { const x = -5.6 + k * 1.9 + (i % 2) * .6, z = 18.4 + i * 1.45 + Math.sin(k * .9 + i) * .34, y = gy(x, z, 3); if (y > -.5 && on(x, z, y, .7)) paint(a, x, y, z, 1.5, .14, (i + k) % 3 ? '#dcd8ea' : '#aaa6bc', Math.sin(k * .7 + i * 1.3) * .22, 'sand'); }
    // the deep crater floor: rings of an old blow, with rays running out
    for (const [r, n, c] of [[2.6, 20, '#aab4dc'], [5.4, 34, '#98a2cc'], [9, 54, '#8a94c0']]) for (let k = 0; k < n; k++) { const t = k / n * TAU; paint(a, -22 + Math.sin(t) * r, -4, -6 + Math.cos(t) * r, TAU * r / n * .7, .24, c, t, 'stone'); }
    for (let k = 0; k < 11; k++) { const t = k / 11 * TAU + .3; paint(a, -22 + Math.sin(t) * 4.1, -3.998, -6 + Math.cos(t) * 4.1, .16, 2.2 + (k % 3) * .5, '#c8d0f0', t); }
    a.glow(-22, -3.975, -6, .9, .02, .9, '#8ae8ff', 0, .785, 0);
    // grit everywhere
    for (let i = 0; i < 260; i++) { const x = a.rr(-41, 41), z = a.rr(-41, 41), y = gy(x, z, 14); if (!(y > -7) || !on(x, z, y, .3)) continue; a.box(x, y + .04, z, a.rr(.12, .46), a.rr(.06, .2), a.rr(.12, .4), a.pick(['#9a98aa', '#6a687a', '#d8d6e4']), 'stone', 0, a.rr(0, 3), 0); }
    // glow stones that light the lava tube, and crystals in its walls
    for (const [x, y, z] of [[-10, -5.6, -14.4], [-3.4, -8.6, -19.6], [2.6, -13, -17], [-1.8, -16, -5.8], [5.8, -16, -5.8], [-1.8, -16, 1.8], [5.8, -16, 1.8], [.4, -16, 6.4], [3.6, -16, 10.6], [.4, -16, 14.2], [7.4, -16, -8.6], [11.6, -16, -13.6], [19, -16, -16.6]]) { a.glow(x, y + .4, z, .34, .6, .34, '#ff9a5a', .2, x, .2); a.box(x, y + .1, z, .7, .2, .7, '#4a3448', 'stone', 0, z, 0); }
    for (const [x, z, c] of [[-2, -6, '#8ae8ff'], [6, 2, '#c88aff'], [6, -6, '#8ae8ff'], [-2, 2, '#ff9a5a']]) for (let i = 0; i < 3; i++) a.glow(x + (i - 1) * .3, -15.4 + i * .1, z, .18, 1 - i * .2, .18, c, (i - 1) * .3, i, .1);
    for (let i = 0; i < 30; i++) paint(a, a.rr(-2, 6), -16, a.rr(-6, 2), a.rr(.4, 1.3), .1, a.pick(['#ff7a3a', '#c85a3a', '#ffb060']), a.rr(0, 3));
    for (let i = 0; i < 6; i++) a.glow(16 + Math.sin(i * 2) * 3.8, -13 + i * 3.6, -15 + Math.cos(i * 2) * 3.8, .3, .5, .3, i % 2 ? '#ff9a5a' : '#8ae8ff', .7, i, .7);
    a.smoke(16.4, -15.6, -15, ['#d8d0e8', '#ffffff'], 1.6);
    // pebbles that have not come down yet
    const float = [0, 1].map(odd => a.group(0, 0, 0, b => {
      [[-36, 14, 20], [-18, 11, 42], [14, 16, 36], [42, 24, -20], [-44, 18, -8], [-10, 28, -46], [26, 29, -38], [-42, 26, -44], [8, 9, -16], [42, 4, 24]].forEach(([x, y, z], i) => {
        if (i % 2 !== odd) return;
        const s = .9 + (i % 3) * .5; b.box(x, y, z, s, s * .7, s, GREY[i % 5], 'stone', .5, i, .3); b.box(x + s * .5, y + s * .3, z, s * .5, s * .5, s * .5, GREY[(i + 2) % 5], 'stone', .2, i, .8); b.box(x - s, y - s * .4, z + s * .4, s * .3, s * .3, s * .3, GREY[(i + 3) % 5], 'stone');
      });
    }));
    a.anim((dt, t) => float.forEach((g, i) => { g.position.y = Math.sin(t * .4 + i * 2.6) * .9; }));
    a.sparkle(2, 27, -36, 9, ['#8ae8ff', '#ffffff', '#fff2b0'], 2, .1);
  }

  return finish({
    id: 'moon', name: 'The Quiet Moon', line: 'Everything falls slowly, except the rocks.', cast: 'moon', feel: 'open',
    theme: { sky: ['#000004', '#1c1c44'], fog: [70, 200], sun: '#e8ecff', light: [.86, .86, .96], air: ['#c8c6d8'], abyss: { type: 'stars', colors: ['#04040c', '#141430', '#8a88c0'] } },
    floorY: -24, land, bottomless: [{ rect: [0, 0, 90, 90] }],
    palette: { top: '#b0aec0', side: '#6a687a', under: '#3a3a4c', trim: '#e0def0', pattern: 'stone' },
    skins: {
      dust: { top: '#c8c4d0', side: '#8a8698', under: '#4a4858', trim: '#f0eefc', pattern: 'sand' },
      glass: { top: '#8a8ab0', side: '#5a5880', under: '#2c2c48', trim: '#ffd87a', pattern: 'metal' },
      crest: { top: '#a8a6ba', side: '#6c6a82', under: '#34344a', trim: '#dcdaf0', pattern: 'stone' },
      ridge: { top: '#c8a494', side: '#8a706c', under: '#46383c', trim: '#ffd8b8', pattern: 'sand' },
      deep: { top: '#7c8cc4', side: '#4a547c', under: '#262c48', trim: '#b8d0ff', pattern: 'sand' },
      mouse: { top: '#d4c49c', side: '#8a785c', under: '#463c34', trim: '#fff0b8', pattern: 'sand' },
      lander: { top: '#d8d4e4', side: '#7a788a', under: '#3a3a4c', trim: '#ffd23d', pattern: 'stone' },
      pad: { top: '#8c90b0', side: '#54566c', under: '#2c2e40', trim: '#ffd23d', pattern: 'metal' },
      float: { top: '#d8d4ec', side: '#7a749a', under: '#40406a', trim: '#8ae8ff', pattern: 'stone' },
      tube: { top: '#d49aa0', side: '#9a6478', under: '#5a3a54', trim: '#ffb070', pattern: 'stone' }
    },
    pieces: docked(pieces),
    flags: ['hatch'], switches: [sw('hatch', 'valve', -29.4, -4, -5, 'once')],
    lights: [[-10, -4.4, -14.4], [-3.4, -7.4, -19.6], [2, -14.6, -5.8], [2, -14.6, 1.8], [2, -14.6, 9], [2, -14.6, 15], [9, -14.6, -10], [16, -14.6, -15]].map(at => ({ at, r: 8 })),
    // pts: [] keeps L.calm(site) from switching the whole moon's gravity back on while a mission runs
    volumes: [{ k: 'grav', x: 0, y: -8.3, z: 0, w: 92, h: 66, d: 92, g: 7, pts: [] }, { k: 'dark', x: 4, y: -20, z: -4, w: 34, h: 12, d: 44, ambient: .84 }],
    graph: 'a|c > b > top',
    gates: [
      gate('g1', 12.2, 0, 18.5, PI / 2, ['a', 'c'], { w: 5.2, any: true }),
      gate('g2', 10.4, -16, -9.4, 2.53, ['a', 'c'], { w: 5.6, any: true }),
      gate('g3', -26.2, 6, -33.2, PI / 2, ['b'], { w: 5.8 }),
      gate('g4', 33, 12, -13.4, PI, ['b'], { w: 5.4 }),
      gate('g5', -2, 14.4, -11, 0, ['b'], { w: 5 })
    ],
    start: [-30, 6, 33], exit: [17, 8, .6],
    portals: { in: { x: -30, y: 6, z: 36, yaw: PI }, out: { x: 18, y: 8, z: -2.6, yaw: 0 } },
    sites: {
      a: site(2, 0, 25, 14, 14), b: site(29, 12, -4, 14, 16), c: site(-22, -4, -6, 18, 16), top: site(2, 20, -30, 10, 10),
      lm: site(2, 20, -35.8, 4, 2), hide: site(2, -16, -2, 9, 9), npc: site(-27.4, 6, 29.6), s0: site(11.6, 8, -1), s1: site(2, 20, -25.6)
    },
    zones: [
      { x: -30, y: 6, z: 33, r: 5.5, yaw: -.18, pitch: .14, dist: 9.4 },
      { x: 2, y: 0, z: 25, r: 8, pitch: .6, dist: 8.4 },
      { x: 2, y: 20, z: -30, r: 6, yaw: .1, pitch: .12, dist: 9.4 }
    ],
    checkpoints: [[-30, 6, 32], [2, 0, 24], [28, 12, -4], [-22, -4, -6], [2, 20, -30], [2, -16, -2], [-32, 6, -32], [16, 8, 0]],
    secrets: [[2, 20, -41.4], [-44, 8.6, -39], [-17.6, 9, 13.8], [2, -16, 9]],
    nooks: [[2, 20, -41.4], [-44, 8.6, -39], [-17.6, 9, 13.8], [2, -16, 9], [28, -4, 27], [-12, -4, -35]],
    chests: [[-12, -4, -35], [38.6, 12, -1.8], [28, -4, 27], [-36, 6, -31]],
    find: { id: 'moon_box', name: 'The Buried Music Box', at: [-35.6, 6, -28.4], r: 2, v: 'TRACK', p: { trail: [spot(-29, 6, -30.6), spot(-32, 6, -29.4), spot(-35.6, 6, -28.4)] } },
    mechanic: { id: 'low_gravity', family: 'low gravity' },
    props: ['crooked lander legs', 'cheese wedges', 'odd sock flags', 'mouse sentry hats', 'long glass dish', 'six wheel rover', 'mouse houses', 'floating pebbles'],
    art
  });
})();

/* ================================================================================================
   50. THE KITE MONASTERY: three rock needles joined by long ropes, a red pagoda and a sky of kites
   ================================================================================================ */
const kites = (() => {
  const pieces = [
    deck(0, 0, 36, 10, 8, { skin: 'stair' }),                                   // S pilgrim stair
    deck(-26, 8, 14, 16, 16, { skin: 'drum' }),                                 // A drum needle
    deck(26, 16, 10, 16, 16, { skin: 'chime' }),                                // B chime needle
    deck(0, 22, -22, 18, 14, { skin: 'roof' }),                                 // C roof needle
    deck(0, 32, -40, 9, 8, { skin: 'shrine' }),                                 // T wind shrine
    room(2, -6, 6, 10, 10, { skin: 'scroll', roof: 'cave', h: 4.4, doors: [door('s', 0, 3.4), door('n', 0, 3.2)] }),      // H scroll cave
    deck(2, -6, .2, 4.4, 2.6, { skin: 'scroll', thick: .5 }),
    deck(2, 6, -8, 8, 14, { skin: 'court' }),                                   // M bell court
    deck(-32, 16, -28, 10, 10, { skin: 'launch' }),                             // X kite launch
    stairs([[-4.8, 0, 37], [-23.2, 4, 37.6], [-23.8, 8, 21.8]], { skin: 'step' }),     // S-A
    // S-B: the pilgrim corkscrew
    path([[4.8, 0, 36], [10, 0, 34], [13, 0, 30]], { skin: 'step' }),
    helix(18, 30, 5, 0, 16, -PI / 2, PI * 5.5, { skin: 'step', look: 'stone', skipDock: 'both' }),
    path([[18, 16, 25], [22, 16, 17.6]], { skin: 'step' }),
    // A-B: the long ropes with a perch between
    bridge([-18.2, 8, 12], [-1.4, 12, 16], { skin: 'rope', sag: .5, w: 2.4, look: 'rope', sway: { amp: .25, period: 7 } }),
    deck(0, 12, 16, 3.8, 3.8, { skin: 'rope', thick: .5 }),
    bridge([1.4, 12, 16], [18.2, 16, 12], { skin: 'rope', sag: .5, w: 2.4, look: 'rope', sway: { amp: .25, period: 7, phase: 3 } }),
    bridge([18.2, 16, 4], [7, 22, -14.8], { skin: 'rope', sag: .35, w: 2.4, look: 'rope' }),                 // B-C
    stairs([[-8.8, 22, -20], [-20, 18, -14], [-16, 14, -4], [-28, 8, 6.2]], { skin: 'eaves' }),              // C-A
    stairs([[-18.2, 8, 7], [-10, 7, -2], [-1.8, 6, -5]], { skin: 'step' }),      // A-M
    // M-B: the bell spiral
    path([[5.6, 6, -7.6], [10, 6, -10], [14, 6, -10]], { skin: 'step' }),
    helix(19, -10, 5, 6, 16, -PI / 2, PI * 2.5, { skin: 'step', look: 'stone', skipDock: 'both' }),
    path([[19, 16, -5], [22, 16, 2.6]], { skin: 'step' }),
    // C-T: the shrine spiral
    path([[-7, 22, -27], [-9, 22, -29.5]], { skin: 'shrine' }),
    helix(-9, -34, 4.5, 22, 32, 0, PI * 2.5, { skin: 'shrine', look: 'stone', skipDock: 'both' }),
    path([[-4.5, 32, -34], [-3, 32, -37.4]], { skin: 'shrine' }),
    // M-C: the bell weight lift and its balcony
    lift(-3.4, 6, -13.4, 2.6, 2.8, [0, 16, 0], { skin: 'bronze', when: { flag: 'bell_lift' }, shortcut: true }),
    deck(-.6, 22, -13.6, 3.2, 3.2, { skin: 'roof', thick: .5 }),
    // A-H and the hidden ladder
    stairs([[-18.2, 8, 19], [-5, 3, 25], [5, -1.5, 21], [2, -6, 10.6]], { skin: 'eaves' }),
    ladder(2, -.9, -6, 6, 0, { style: 'rope' }),
    stairs([[-8.8, 22, -24], [-17, 19.5, -23], [-27.2, 16, -30]], { skin: 'step' }),     // C-X
    // X-A: the home ropes
    bridge([-32, 16, -23.2], [-37, 12, -9.8], { skin: 'rope', sag: .4, w: 2.4, look: 'rope' }),
    deck(-37, 12, -8.4, 3.6, 3.6, { skin: 'rope', thick: .5 }),
    bridge([-36.6, 12, -6.8], [-31, 8, 6.2], { skin: 'rope', sag: .4, w: 2.4, look: 'rope' }),
    zip([3.6, 32, -37.2], [2.4, 0, 33.6], { shortcut: true, speed: 15 }),        // T-S
    zip([-3.6, 32, -43.2], [-30, 16, -25], { shortcut: true, speed: 14 }),        // T-X
    zip([11, 31, -30.6], [5.4, 22, -18], { speed: 8 }),                          // down from the pagoda eave
    // high ledges the updrafts reach
    deck(-25, 19.4, 3.8, 4.4, 3.4, { skin: 'drum', thick: .4, open: true }),
    deck(9.6, 31, -30.6, 4, 3.4, { skin: 'shrine', thick: .4 }),
    deck(6, 32, -42, 3.4, 3.4, { skin: 'shrine', thick: .4 }),                    // behind the banners
    // props you can bump into
    hid(-33, 8, 7.4, 1.6, 2.4, 1.6), hid(-33, 8, 12, 1.6, 2.4, 1.6), hid(-33, 8, 20.6, 1.6, 2.4, 1.6),   // prayer drums
    hid(34.3, 16, 3.4, .6, 3, .6), hid(34.3, 16, 16.6, .6, 3, .6),
    hid(33, 16, 8, 1.4, 1.4, 2.4), hid(-36, 16, -31.6, 1.4, 1.4, 2),
    hid(8, 22, -27.6, 1, 2.6, 1), hid(4.4, 0, 39, 1, 1.4, 1),
    hid(-2.15, -6, 7.4, .5, 3.6, 5.6), hid(6.15, -6, 7.4, .5, 3.6, 5.6)
  ];

  function art(a) {
    const RED = '#c84a3a', DARK = '#2a2c3c', GOLD = '#e8c060', WHITE = '#f4f0e8';
    const KITE = ['#ff5a5a', '#ffd23d', '#5ad8ff', '#b88aff', '#8aff8a', '#ff9ac0', '#ffffff', '#ff9a3a'];
    // a curled temple roof, w by d, its eaves at y
    const roof = (x, y, z, w, d, c = DARK) => {
      a.box(x, y + .25, z, w, .5, d, c, 'roof'); a.box(x, y + .72, z, w * .74, .46, d * .74, c, 'roof'); a.box(x, y + 1.14, z, w * .48, .4, d * .48, c, 'roof');
      a.box(x, y + .02, z, w * 1.04, .12, d * 1.04, GOLD, 'metal');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { a.box(x + sx * w * .53, y + .48, z + sz * d * .53, w * .09 + .2, .24, d * .09 + .2, c, 'roof', sz * -.45, 0, sx * .45); a.box(x + sx * w * .57, y + .72, z + sz * d * .57, .22, .22, .22, GOLD, 'metal'); }
    };
    // a diamond kite with a tail, standing in the air
    const kite = (x, y, z, s, c, c2, tail = 5) => {
      a.box(x, y, z, s, s, .1, c, 'cloth', 0, 0, .785); a.box(x, y, z + .08, s * .5, s * .5, .06, c2, 'cloth', 0, 0, .785);
      a.box(x, y, z + .13, .09, s * 1.38, .05, '#4a3a2a', 'wood');
      for (let q = 1; q <= tail; q++) a.box(x + Math.sin(q * 1.3 + x) * s * .2, y - s * .7 - q * s * .3, z, s * .2, s * .1, .08, q % 2 ? WHITE : c, 'cloth', 0, 0, q);
    };
    // hundreds of kites over the cloud sea
    farOff(a, true, f => { for (let i = 0; i < 100; i++) {
      const t = a.rr(0, TAU), r = a.rr(52, 92), y = a.rr(14, 64), s = a.rr(1, 2.4), x = Math.sin(t) * r, z = Math.cos(t) * r;
      f.box(x, y, z, s, s, .14, KITE[i % 8], 'cloth', 0, t, .785); f.box(x, y - s * 1.1, z, .14, s * .8, .14, KITE[(i + 3) % 8], 'cloth', 0, t, .3);
      if (i % 3 === 0) f.box(x, y - s * 2.2, z, .1, s * 1.6, .1, WHITE, 'cloth', 0, 0, -.2);
    } });
    for (const [x, y, z, s] of [[-14, 34, 2, 2.2], [13, 39, -6, 2.6], [-24, 44, -22, 3], [24, 36, -30, 2.4], [-40, 30, 24, 2.6], [39, 32, 26, 2.2], [-6, 51, -34, 3.4], [33, 48, -12, 2.8], [-33, 52, -40, 2.4]]) kite(x, y, z, s, a.pick(KITE), a.pick(KITE), 7);
    const flyers = [0, 1].map(odd => a.group(0, 0, 0, (b) => {
      [[-18, 30, 30], [18, 30, 2], [-10, 40, -10], [30, 34, -38], [-42, 38, -16], [42, 26, 8]].forEach(([x, y, z], i) => {
        if (i % 2 !== odd) return;
        const c = KITE[i % 8]; b.box(x, y, z, 2.6, 2.6, .12, c, 'cloth', 0, 0, .785); b.box(x, y, z + .1, 1.3, 1.3, .06, KITE[(i + 2) % 8], 'cloth', 0, 0, .785); b.box(x, y, z + .16, .12, 3.6, .06, '#4a3a2a', 'wood');
        for (let q = 1; q < 8; q++) b.box(x + Math.sin(q) * .5, y - 1.8 - q * .7, z, .6, .28, .1, q % 2 ? WHITE : c, 'cloth', 0, 0, q);
        for (let q = 0; q < 8; q++) b.box(x + q * .35, y - 2 - q * 1.5, z - q * .1, .04, 1.6, .04, '#c8c0b0', 'cloth', 0, 0, .23);
      });
    }));
    a.anim((dt, t) => flyers.forEach((g, i) => { g.position.set(Math.sin(t * .6 + i * 3) * 2.2, Math.sin(t * 1.1 + i * 2) * 1.4, Math.cos(t * .5 + i) * 1.2); }));

    // THE RED PAGODA above the cloud sea, on its own needle behind the shrine
    const PX = 0, PZ = -53;
    needle(a, PX, PZ, -34, 24, 9, ['#8a7a6a', '#a8927a', '#76665c'], 'stone');
    a.box(PX, 24.6, PZ, 17, 1.4, 14, '#a8a090', 'stone');
    let y = 25.3;
    for (let i = 0; i < 6; i++) {
      const w = 13 - i * 1.7, h = 5.6 - i * .2;
      a.box(PX, y + h / 2, PZ, w, h, w * .6, RED, 'wood');
      for (let dx = -w / 2 + .9; dx <= w / 2 - .8; dx += 1.9) { a.box(PX + dx, y + h / 2 - .3, PZ + w * .3 + .06, .9, h * .52, .1, '#5a1e1a', 'wood'); a.glow(PX + dx, y + h / 2 - .3, PZ + w * .3 + .13, .56, h * .4, .06, '#ffd27a'); }
      for (const s of [-1, 1]) a.box(PX + s * (w / 2 + .1), y + h / 2, PZ + w * .3, .34, h, .34, GOLD, 'metal');
      roof(PX, y + h, PZ, w * 1.55, w * .95);
      y += h + 1.3;
    }
    a.box(PX, y + 2.2, PZ, .7, 4.6, .7, GOLD, 'metal'); for (let k = 0; k < 4; k++) a.box(PX, y + .8 + k * 1, PZ, 2.4 - k * .45, .34, 2.4 - k * .45, GOLD, 'metal', 0, .785, 0); a.glow(PX, y + 5, PZ, .9, .9, .9, '#fff2a8', .7, .7, 0);

    // the three needles under the temples, and the other rocks
    const STONE = ['#f4e4c4', '#d8c4a0', '#e8d4b4', '#c4ac8c'];
    for (const [x, z, top, r] of [[-26, 14, 7, 7], [26, 10, 15, 7], [0, -22, 21, 7.6], [0, -40, 31, 3.6], [-32, -28, 15, 4.6], [0, 36, -1, 4.4], [2, -8, 5, 3.6], [2, 6, -7, 5], [18, 30, 15, 2.4], [19, -10, 14, 2.4], [-9, -34, 31, 2]]) needle(a, x, z, -34, top - .8, r, STONE, 'stone', x < 0 ? -1.4 : 1.4);
    for (const [x, z, t, r] of [[-42, 34, 4, 3], [42, -26, 20, 3.4], [-44, -44, 26, 3], [40, 40, -2, 3], [-12, 8, -18, 2.4], [14, 10, -20, 2]]) {
      needle(a, x, z, -34, t, r, STONE, 'stone');
      a.box(x, t + .3, z, r * 1.7, .6, r * 1.7, '#7a9a5a', 'leaf', 0, .4, 0); for (const s of [-1, 1]) a.box(x + s * r * .3, t + 1.6, z, r * .14, 2, r * .14, RED, 'wood'); roof(x, t + 2.6, z, r * 1.4, r);
    }
    // moss shelves and little pines clinging to the needles
    for (const [x, z, top, r] of [[-26, 14, 7, 7], [26, 10, 15, 7], [0, -22, 21, 7.6], [-32, -28, 15, 4.6], [0, -53, 24, 9]]) for (let k = 0; k < 9; k++) {
      const t = k * 2.4 + x, y = top - 3.5 - k * 3.6, rr = r * (.86 - k * .045), px = x + Math.sin(t) * rr, pz = z + Math.cos(t) * rr;
      a.box(px, y, pz, 2.2, .5, 1.8, k % 2 ? '#8ab85a' : '#6a9a4a', 'leaf', 0, t, 0);
      if (k % 2 === 0) { a.box(px, y + .9, pz, .24, 1.4, .24, '#7a5a3a', 'bark', 0, 0, .15); for (let j = 0; j < 3; j++) a.box(px - .15, y + 1.3 + j * .5, pz, 1.6 - j * .45, .36, 1.6 - j * .45, '#4a8a5a', 'leaf', 0, t + j, 0); }
    }
    // clouds lapping the needles
    farOff(a, true, f => { for (let i = 0; i < 22; i++) cloud(f, a.rr(-52, 52), a.rr(-22, -13), a.rr(-52, 46), a.rr(2.4, 5), '#d8f0ff', '#ffffff'); });

    // pilgrim gate at the start (the portal stands behind), paving and ankle stakes
    for (let i = 0; i < 5; i++) paint(a, 0, 0, 33 + i * 1.4, 2.8, 1.1, i % 2 ? '#c8bca8' : '#b8ac98', 0, 'stone');
    const stake = (x, yy, z, c) => { a.box(x, yy + .35, z, .2, .7, .2, '#6a4a2a', 'wood'); a.box(x, yy + .75, z, .34, .12, .34, c, 'cloth', 0, .6, 0); beam(a, [x, yy + .7, z], [x + 1.6, yy + 4.6, z - .8], .03, '#e8e0d0', 'cloth'); kite(x + 1.6, yy + 5, z - .8, .9, c, WHITE, 3); };
    stake(4.4, 0, 39, '#ff5a5a'); stake(-33.4, 8, 16.4, '#ffd23d'); stake(33.6, 16, 13, '#5ad8ff'); stake(-36.8, 16, -23.6, '#8aff8a');

    // drum needle: prayer drums that spin, and a pavilion over the edge
    const drums = [[-33, 7.4], [-33, 12], [-33, 20.6]].map(([x, z], i) => a.group(x, 8, z, (b, l) => {
      b.box(0, 1.15, 0, 1.3, 1.6, 1.3, RED, 'wood'); b.box(0, 1.15, 0, 1.3, 1.6, 1.3, RED, 'wood', 0, .785, 0);
      for (const h of [.42, 1.9]) { b.box(0, h, 0, 1.55, .2, 1.55, GOLD, 'metal'); b.box(0, h - .005, 0, 1.55, .2, 1.55, GOLD, 'metal', 0, .785, 0); }
      for (let k = 0; k < 8; k++) { const t = k / 8 * TAU; l.box(Math.sin(t) * .93, 1.15, Math.cos(t) * .93, .2, .5, .06, k % 2 ? '#ffe8a0' : '#fff6d8', 0, t, 0); }
      b.box(0, .15, 0, .5, .3, .5, DARK, 'stone'); b.box(0, 2.25, 0, .24, .5, .24, DARK, 'metal');
    }));
    a.anim((dt, t) => drums.forEach((g, i) => { g.rotation.y = t * (.6 + i * .25) * (i % 2 ? -1 : 1); }));
    for (const z of [8.4, 19.6]) a.box(-35.4, 10, z, .5, 4.4, .5, RED, 'wood'); roof(-36.2, 12.4, 14, 2.8, 13);
    for (let k = 0; k < 16; k++) { const t = k / 16 * TAU; paint(a, -26 + Math.sin(t) * 5, 8, 14 + Math.cos(t) * 5, 1.4, .2, k % 2 ? '#c84a3a' : GOLD, t); }
    // chime needle: frames of bronze chimes
    for (const z of [3.4, 16.6]) a.box(34.4, 17.6, z, .4, 3.4, .4, RED, 'wood');
    a.box(34.4, 19.5, 10, .4, .34, 14.2, RED, 'wood'); roof(34.8, 19.8, 10, 2, 14.8);
    const chimes = a.group(34.4, 19.3, 10, (b) => { for (let i = 0; i < 11; i++) { const z = -5.6 + i * 1.12, len = 1 + (i % 4) * .3; b.box(0, -.2, z, .04, .4, .04, WHITE, 'cloth'); b.box(0, -.4 - len / 2, z, .26, len, .26, i % 2 ? GOLD : '#c8884a', 'metal', 0, .785, 0); b.box(0, -.5 - len, z, .1, .3, .34, KITE[i % 8], 'cloth'); } });
    a.anim((dt, t) => { chimes.rotation.z = Math.sin(t * 1.7) * .07; chimes.rotation.x = Math.sin(t * 2.3) * .015; });
    for (let k = 0; k < 16; k++) { const t = k / 16 * TAU; paint(a, 26 + Math.sin(t) * 5, 16, 10 + Math.cos(t) * 5, 1.4, .2, k % 2 ? '#3a8ac8' : GOLD, t); }
    // silk bolts and kite frames
    for (const [x, yy, z] of [[33, 16, 8], [-36, 16, -31.6]]) for (let k = 0; k < 3; k++) a.box(x, yy + .25 + k * .42, z + (k % 2) * .2, 1.2, .44, 1.8 - k * .2, KITE[(k * 3 + Math.abs(x | 0)) % 8], 'cloth', 0, k * .12, 0);
    for (const [x, yy, z, turn] of [[-37.4, 16, -33.4, .3], [-32, 16, -33.8, 1.6], [-27.6, 16, -33.6, 1.2]]) {
      a.box(x, yy + 1.4, z, .12, 2.8, .12, '#8a5a2a', 'wood', 0, turn, .1); a.box(x, yy + 1.9, z, 1.9, .1, .1, '#8a5a2a', 'wood', 0, turn, .1);
      for (const s of [-1, 1]) { beam(a, [x + s * .9 * Math.cos(turn), yy + 1.9, z - s * .9 * Math.sin(turn)], [x, yy + 2.8, z], .06, '#c89a5a', 'wood'); beam(a, [x + s * .9 * Math.cos(turn), yy + 1.9, z - s * .9 * Math.sin(turn)], [x, yy + .2, z], .06, '#c89a5a', 'wood'); }
    }
    // roof needle: the temple porch at the pagoda's foot, lanterns and the great bell frame
    for (const x of [-10.2, 10.2]) for (const z of [-28, -16]) { a.box(x, 23.8, z, .5, 5, .5, RED, 'wood'); a.glow(x, 26.8, z, .6, .8, .6, '#ffb347'); roof(x, 27.3, z, 1.5, 1.5); }
    a.box(8, 23.3, -27.6, .8, 2.6, .8, '#a8a090', 'stone'); a.glow(8, 24.9, -27.6, .7, .6, .7, '#ffd27a'); roof(8, 25.3, -27.6, 1.4, 1.4);
    for (let k = 0; k < 24; k++) { const t = k / 24 * TAU; paint(a, Math.sin(t) * 5.6, 22, -22 + Math.cos(t) * 5.6, 1.2, .22, k % 3 ? '#c84a3a' : GOLD, t); }
    for (let k = 0; k < 8; k++) { const t = k / 8 * TAU; paint(a, Math.sin(t) * 2, 22 + k * .001, -22 + Math.cos(t) * 2, .24, 3.2, GOLD, t); }
    // bell court: the low court with its great hanging bell, out past the edge
    for (const z of [-12.6, -3.4]) a.box(7.2, 8.4, z, .5, 7, .5, RED, 'wood');
    a.box(7.2, 11.7, -8, .5, .5, 9.6, RED, 'wood'); roof(7.2, 12, -8, 2.2, 10.4);
    a.box(7.2, 9.6, -8, 1.8, 1.9, 1.8, '#c8a048', 'metal'); a.box(7.2, 8.6, -8, 2.3, .4, 2.3, '#a88030', 'metal'); a.box(7.2, 10.8, -8, 1.2, .6, 1.2, '#c8a048', 'metal', 0, .785, 0);
    // scroll cave: racks of scrolls and candles
    for (const x of [-2.1, 6.1]) for (let k = 0; k < 4; k++) { a.box(x, -5.6 + k * .8, 7.4, .5, .1, 5.6, '#6a3e24', 'wood'); for (let i = 0; i < 9; i++) a.box(x, -5.35 + k * .8, 4.9 + i * .62, .44, .36, .36, a.pick([WHITE, '#e8d8a8', '#c84a3a', '#d8c090']), 'cloth', 0, a.rr(-.2, .2), .785); }
    for (const [x, z] of [[-1.8, 10.2], [5.8, 10.2]]) { a.box(x, -5.6, z, .3, .8, .3, WHITE); a.fire(x, -5.1, z, ['#ffb347', '#ff7a2a'], .5); }
    // prayer flags strung between the needles, high over every way
    for (const [p, q] of [[[-34, 17, 6], [-9, 30, -16]], [[9, 30, -16], [34, 25, 2]], [[-30, 17, 22], [-2, 21, 30]], [[2, 21, 30], [34, 25, 18]], [[-10, 28, -28], [-37, 25, -23]], [[-34, 17, 22], [-41, 24, -28]]]) {
      const n = 18;
      for (let k = 0; k < n; k++) {
        const u = k / n, v = (k + 1) / n, sag = w => w * (1 - w) * 7;
        const at = w => [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w - sag(w), p[2] + (q[2] - p[2]) * w];
        beam(a, at(u), at(v), .06, '#8a7a6a', 'cloth');
        const m = at((u + v) / 2);
        a.box(m[0], m[1] - .45, m[2], .66, .72, .08, ['#ff5a5a', '#ffd23d', '#5ad8ff', '#8aff8a', '#ffffff'][k % 5], 'cloth', 0, Math.atan2(q[0] - p[0], q[2] - p[2]) + PI / 2, 0);
      }
    }
    // the updraft drums: a round rune stone under each rising column
    for (const [x, yy, z] of [[-25, 8, 7], [7, 22, -26]]) {
      for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; paint(a, x + Math.sin(t) * 1.6, yy, z + Math.cos(t) * 1.6, .7, .22, '#5ad8ff', t); }
      const mill = a.group(x, yy + .07, z, (b, l) => { for (let k = 0; k < 4; k++) l.box(Math.sin(k * PI / 2) * .6, k * .002, Math.cos(k * PI / 2) * .6, .3, .02, 1.1, '#e8fcff', 0, k * PI / 2 + .5, 0); });
      a.anim((dt, t) => { mill.rotation.y = t * 3.2; });
      a.sparkle(x, yy + 3, z, 1.4, ['#ffffff', '#bfe8ff'], 5, 2.6);
    }
    // the stuck kite on the needle face, above the drum ledge
    kite(-27.2, 22, 1.8, 1.5, '#ff9a3a', '#ffd23d', 4);
    a.sparkle(0, 34, -40, 6, ['#fff2a8', '#ffb0c8'], 1.8, .3);
  }

  return finish({
    id: 'kites', name: 'The Kite Monastery', line: 'Sit still while the wind tries to move you.', cast: 'kites', feel: 'open', style: 'walkways',
    theme: { sky: ['#1c6ac8', '#d8f4ff'], fog: [70, 190], sun: '#fff4d8', light: [.94, .9, .86], air: ['#ffffff', '#ffb0c8'], abyss: { type: 'cloud', colors: ['#8ab8e0', '#c8e4f8', '#ffffff'] } },
    floorY: -34,
    palette: { top: '#c8b498', side: '#94806c', under: '#5a4a40', trim: '#f0e4c8', pattern: 'stone' },
    skins: {
      stair: { top: '#d0c4ac', side: '#9a8874', under: '#5a4a40', trim: '#e8584a', pattern: 'stone' },
      drum: { top: '#d8a878', side: '#a86a4a', under: '#5a3a30', trim: '#c83a32', pattern: 'brick' },
      chime: { top: '#a8c0c8', side: '#6a8a98', under: '#384c58', trim: '#e8c060', pattern: 'stone' },
      roof: { top: '#e0c498', side: '#a83a32', under: '#5a201c', trim: '#e8c060', pattern: 'stone' },
      shrine: { top: '#f0d8a0', side: '#c84a3a', under: '#6a2420', trim: '#ffe08a', pattern: 'wood' },
      scroll: { top: '#b8926c', side: '#8a6448', under: '#4a3428', trim: '#f0d8a8', wall: '#8a6650', pattern: 'brick' },
      court: { top: '#b8b0a0', side: '#847868', under: '#4a423a', trim: '#e8c060', pattern: 'stone' },
      launch: { top: '#c89458', side: '#8a5a32', under: '#4a301e', trim: '#ff6a5a', pattern: 'wood' },
      step: { top: '#d4c8b0', side: '#8a7a68', under: '#4c4038', trim: '#f4ead0', pattern: 'stone' },
      eaves: { top: '#c85a48', side: '#3a3c50', under: '#22242e', trim: '#e8c060', pattern: 'wood' },
      rope: { top: '#c8a068', side: '#8a6438', under: '#5a3e24', trim: '#e8d0a0', pattern: 'wood' },
      bronze: { top: '#e0b858', side: '#a88030', under: '#6a5020', trim: '#fff0b0', pattern: 'metal' }
    },
    pieces: docked(pieces),
    flags: ['bell_lift'],
    switches: [sw('bell_lift', 'crank', 4.6, 6, -12.4, 'once')],
    lights: [],
    volumes: [
      { k: 'wind', x: -25, y: 8, z: 7, w: 2.6, h: 11.4, d: 2.2, v: [0, 8, 0] },                              // up to the drum ledge
      { k: 'wind', x: -2.4, y: 17.6, z: 3.8, w: 41, h: 4.4, d: 3.4, v: [6.5, .5, 0], cycle: { period: 9, turns: 2 } },   // the switching glide
      { k: 'wind', x: 7, y: 22, z: -28, w: 3, h: 9, d: 3.2, v: [0, 8, 0] }                                  // up to the pagoda eave
    ],
    graph: 'a+b+c > top',
    // g1 stands half way round the shrine spiral, where no hop from the temple roof can get past it
    gates: [gate('g1', -9, 25.93, -38.5, PI / 2, ['a', 'b', 'c'], { w: 3.6 })],
    start: [0, 0, 37.4], exit: [-34, 16, -29],
    portals: { in: { x: 0, y: 0, z: 39.4, yaw: PI }, out: { x: -36, y: 16, z: -28.4, yaw: PI / 2 } },
    sites: {
      a: site(-26, 8, 14, 16, 16), b: site(26, 16, 10, 16, 16), c: site(0, 22, -22, 18, 14), top: site(0, 32, -40, 9, 8),
      lm: site(0, 32, -42.6, 3, 2), hide: site(2, -6, 6, 10, 10), npc: site(-2.8, 0, 34), s0: site(-8.6, 22, -20), s1: site(-28, 8, 6.6)
    },
    zones: [
      { x: 0, y: 0, z: 36, r: 5.5, yaw: 0, pitch: 0, dist: 9.6 },
      { x: 18, y: 8, z: 30, r: 7.5, h: 9, yaw: 'path', pitch: .9, dist: 6.8 },
      { x: 19, y: 11, z: -10, r: 7.5, h: 6, yaw: 'path', pitch: .9, dist: 6.8 },
      { x: 0, y: 22, z: -20, r: 9, pitch: .5, dist: 9 }
    ],
    checkpoints: [[0, 0, 36], [-26, 8, 14], [26, 16, 10], [0, 22, -20], [0, 32, -39], [2, -6, 6], [2, 6, -8], [-32, 16, -28], [0, 12, 16]],
    secrets: [[6.6, 32, -43], [9.6, 31, -30.6], [2, -6, 9.6], [-37, 12, -8.4]],
    chests: [[-31.4, 8, 20.4], [30, 16, 16.4], [-1.6, 6, -2.4], [-35.4, 16, -25]],
    find: { id: 'stuck_kite', name: 'The Stuck Kite', at: [-25.8, 19.4, 3], r: 2, v: 'HOLD', p: { pads: [spot(-25.8, 19.4, 3)], latch: true } },
    mechanic: { id: 'updraft', family: 'wind' },
    props: ['prayer drums', 'bronze chimes', 'kite frames', 'silk bolts', 'ankle string stakes', 'red pagoda', 'prayer flags', 'great bell'],
    art
  });
})();

export const MAPS = { sky_farm, river_caves, game_cards, moon, kites };
