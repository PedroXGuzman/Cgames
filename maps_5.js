// Story maps, packet 5: toybox, sky_spire, shadow_archive, cathedral, hourglass, pinball (CONTRACT3_MAPS 12).
// Pure data plus art(a). No imports. All but pinball stand on solid land (terrain.js; CONTRACT3_TERRAIN). Ids are the scene key or climb id. +x east, +z south, camera yaw 0 looks north.
const PI = Math.PI, TAU = PI * 2;

/* ================= piece shorthands ================= */
const D = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const O = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
// every walkway overlaps the floor at each end a little: a flight that meets a deck at a slant would otherwise
// leave a sliver of nothing under one side of the goblin, which the movement code reads as an edge
const LAP = .35;
const out = (p, q) => { const d = Math.hypot(p[0] - q[0], p[2] - q[2]) || 1; return [p[0] + (p[0] - q[0]) / d * LAP, p[1], p[2] + (p[2] - q[2]) / d * LAP]; };
const lapped = P => [out(P[0], P[1]), ...P.slice(1, -1), out(P[P.length - 1], P[P.length - 2])];
const St = (pts, w = 3, o) => ({ k: 'stairs', pts: lapped(pts), w, ...o });
const Pa = (pts, w = 3, o) => ({ k: 'path', pts: lapped(pts), w, ...o });
const Br = (a, b, w = 3, o) => { const [p, q] = lapped([a, b]); return { k: 'bridge', a: p, b: q, w, sag: 0, ...o }; };
const Ra = (a, b, w = 3, o) => { const [p, q] = lapped([a, b]); return { k: 'ramp', a: p, b: q, w, ...o }; };
// a spiral and the two round landings at its ends (spread into pieces)
const Hx = (x, z, r, w, y0, y1, a0, sweep, o) => {
  const end = (a, y) => O(x + Math.sin(a) * r, y, z + Math.cos(a) * r, w / 2 + .1, { skin: o?.skin });
  return [{ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o }, end(a0, y0), end(a0 + sweep, y1)];
};
const Rm = (x, y, z, w, d, o) => ({ k: 'room', x, y, z, w, d, ...o });
const Lad = (x, z, y0, y1, yaw, o) => ({ k: 'ladder', x, z, y0, y1, yaw, ...o });
const Zip = (a, b, o) => ({ k: 'zip', a, b, speed: 11, ...o });
const Solid = (x, z, w, d, y0, y1, o) => ({ k: 'block', x, z, w, d, y0, y1, hide: true, ...o });   // what an art prop blocks
const S = (x, y, z, w = 2, d = 2) => ({ x, y, z, w, d });
// hidden blocks under a list of standing props: [x, floor y, z] each, `s` wide and `h` tall
const blocks = (s, h, list) => list.map(([x, y, z]) => Solid(x, z, s, s, y, y + h));

// a sloping flight that reaches a deck at an angle leaves one side of it half a step low, which snags. Such a flight
// gets a short flat landing that comes in square to the deck's edge.
function squared(pieces) {
  const decks = pieces.filter(p => p.k === 'deck' && !p.yaw && !p.route);
  return pieces.map(p => {
    if (p.k !== 'stairs') return p;
    let pts = p.pts;
    for (const tail of [true, false]) {
      const i = tail ? pts.length - 1 : 0, e = pts[i], q = pts[tail ? i - 1 : 1];
      if (Math.abs(e[1] - q[1]) < .5) continue;
      const d = decks.find(k => Math.abs(k.y - e[1]) < .01 && Math.abs(e[0] - k.x) < k.w / 2 + .6 && Math.abs(e[2] - k.z) < k.d / 2 + .6);
      if (!d) continue;
      // the edge the flight comes over, and the way square into the deck from it
      const edges = [[Math.abs(e[0] - (d.x - d.w / 2)), 1, 0], [Math.abs(e[0] - (d.x + d.w / 2)), -1, 0], [Math.abs(e[2] - (d.z - d.d / 2)), 0, 1], [Math.abs(e[2] - (d.z + d.d / 2)), 0, -1]];
      const [, nx, nz] = edges.reduce((a, b) => a[0] < b[0] ? a : b);
      const len = Math.hypot(e[0] - q[0], e[2] - q[2]);
      if (((e[0] - q[0]) * nx + (e[2] - q[2]) * nz) / len > .985) continue;      // already square
      const x = nx ? d.x - nx * d.w / 2 : e[0], z = nz ? d.z - nz * d.d / 2 : e[2];
      const land = [x - nx * 1.3, e[1], z - nz * 1.3], end = [x + nx * .35, e[1], z + nz * .35];
      pts = tail ? [...pts.slice(0, i), land, end] : [end, land, ...pts.slice(1)];
    }
    return pts === p.pts ? p : { ...p, pts };
  });
}
// where a walkway meets a floor at a slant, a short threshold closes the sliver under one side. `ends` are [x, z]
// picked out by hand; each takes the nearest walkway end and lays a slab just past it, in that walkway's skin.
function withJoints(pieces, ends) {
  const all = [];
  for (const p of pieces) if (p.k === 'stairs' || p.k === 'path' || p.k === 'ramp' || p.k === 'bridge') {
    const P = p.pts ?? [p.a, p.b];
    all.push([P[0], P[1], p], [P[P.length - 1], P[P.length - 2], p]);
  }
  return [...pieces, ...ends.map(([x, z]) => {
    const [e, q, p] = all.reduce((best, it) => Math.hypot(it[0][0] - x, it[0][2] - z) < Math.hypot(best[0][0] - x, best[0][2] - z) ? it : best);
    const d = Math.hypot(e[0] - q[0], e[2] - q[2]), fx = (e[0] - q[0]) / d, fz = (e[2] - q[2]) / d;
    return D(e[0] + fx * .5, e[1] - .006, e[2] + fz * .5, p.w - .2, 1.3, { yaw: Math.atan2(fx, fz), thick: .4, skin: p.skin, when: p.when });
  })];
}
// quest marks are the site centres; the two portal gates carry a yaw (the way their face looks)
function marksFrom(sites, gateIn, gateOut) {
  const m = {};
  for (const [k, q] of Object.entries(sites)) m['q_' + k] = [q.x, q.y, q.z];
  m.gate_in = gateIn; m.gate_out = gateOut;
  return m;
}
const terracesOf = sites => ['a', 'b', 'c'].map((id, i) => ({ id: 't' + (i + 1), ...sites[id] }));
// a camera zone that follows a winding way
const wind = (x, y, z, r, h = 9) => ({ x, y, z, r, h, yaw: 'path', pitch: .86, dist: 7.4 });
const noProp = () => {};
// just past the arrival gate the camera drops its eyes for a moment, so the place you are heading for is in view
const vista = (x, y, z) => ({ x, y, z, r: 2.6, h: 2, pitch: .34, dist: 8.4 });

/* ================= solid land shorthands (terrain.js) ================= */
const R = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
const Cir = (x, z, r, rough = 0) => ({ at: [x, z], r, rough });
const lv = (x0, z0, x1, z1, y) => ({ op: 'level', shape: R(x0, z0, x1, z1), y });
const up = (x0, z0, x1, z1, y) => ({ op: 'raise', shape: R(x0, z0, x1, z1), y });
const way = (pts, w = 4.5, o) => ({ op: 'trail', pts, w, ...o });
const tunnel = (pts, w = 4.5, h = 4, o) => ({ op: 'cave', pts, w, h, ...o });
const hall = (shape, y, h, o) => ({ op: 'cave', shape, y, h, ...o });
const tint = (shape, skin, o) => ({ op: 'paint', shape, skin, ...o });
const bare = (x0, z0, x1, z1) => ({ op: 'paint', shape: R(x0, z0, x1, z1), walk: false });
const Climb = (a, b, y0, y1, yaw, style, o) => ({ k: 'climb', a, b, y0, y1, yaw, style, ...o });

/* ================= drawing helpers ================= */
// a twelve-sided drum (tops staggered a hair so they never flicker)
function drum(f, x, z, y0, y1, r, c, kind = 'stone', turn = 0) {
  const side = 2 * r * Math.tan(PI / 12);
  for (let k = 0; k < 6; k++) f(x, (y0 + y1) / 2 - k * .004, z, side, y1 - y0, r * 2, c, kind, 0, turn + k * PI / 6, 0);
}
// boxes strung from p to q
function beam(f, p, q, t, c, kind = 'wood', sag = 0, n = 1) {
  const at = u => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * sag, p[2] + (q[2] - p[2]) * u];
  for (let i = 0; i < n; i++) {
    const a = at(i / n), b = at((i + 1) / n), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), l = Math.hypot(flat, dy);
    f((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t, t, l + t * .5, c, kind, -Math.atan2(dy, flat), Math.atan2(dx, dz), 0);
  }
}
// chunky pixel letters on a wall facing +z (yaw turns the whole word)
const FONT = {
  R: '110101110101101', A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', G: '011100101101011',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', N: '101111111111101', O: '010101101101010',
  P: '110101110100100', S: '011100010001110', T: '111010010010010', U: '101101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '!': '010010010000010', '?': '110001010000010', '*': '101010111010101',
  V: '101101101101010', W: '101101101111101', '0': '111101101101111', '5': '111100111001111', '9': '111101111001111'
};
function word(f, text, x, y, z, s, c, yaw = 0, depth = .06) {
  const wide = text.length * 4 - 1, cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let i = 0; i < text.length; i++) {
    const g = FONT[text[i]];
    if (!g) continue;
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r * 3 + k] === '1') { const u = (i * 4 + k - wide / 2 + .5) * s; f(x + u * cy, y + (2 - r) * s, z - u * sy, s * 1.02, s * 1.02, depth, c, 0, yaw, 0); }
  }
}
const lit = a => (x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) => a.glow(x, y, z, w, h, d, c, rx, ry, rz);
const solidBox = a => (x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) => a.box(x, y, z, w, h, d, c, 'plain', rx, ry, rz);
// a block letter glyph painted on one face of a toy block
const onFace = (a, letter, x, y, z, s, c, yaw) => word(solidBox(a), letter, x, y, z, s, c, yaw, .05);
// a sphere made of a few crossed boxes
function ball(f, x, y, z, r, c, kind = 'plain') {
  f(x, y, z, r * 2, r * 1.18, r * 1.18, c, kind); f(x, y, z, r * 1.18, r * 2, r * 1.18, c, kind); f(x, y, z, r * 1.18, r * 1.18, r * 2, c, kind); f(x, y, z, r * 1.62, r * 1.62, r * 1.62, c, kind);
}
// a paper lantern / lamp head
function lamp(a, x, y, z, c, s = 1, post = 2, pc = '#3a2a30') {
  if (post) a.box(x, y - post / 2 - .2 * s, z, .14, post, .14, pc, 'metal');
  a.glow(x, y, z, .55 * s, .6 * s, .55 * s, c); a.glow(x, y, z, .42 * s, .7 * s, .42 * s, c, 0, PI / 4, 0);
  a.box(x, y + .38 * s, z, .7 * s, .12 * s, .7 * s, pc, 'metal'); a.box(x, y - .36 * s, z, .5 * s, .1 * s, .5 * s, pc, 'metal');
}
// a clear flat mosaic/inlay ring flush with a floor
function ring(a, x, y, z, r, c, n = 28, w = .24, i0 = 0) {
  for (let i = i0; i < n + i0; i++) { const t = i / n * TAU; a.box(x + Math.sin(t) * r, y + .006 + (i % 2) * .002, z + Math.cos(t) * r, TAU * r / n * .93, .016, w, c, 'plain', 0, t, 0); }
}

/* floor inlays: what makes each big floor its own place. All of it is paint-thin, so the calm 12 x 12 cores stay clear.
 * `k` is the paint layer: a higher one lies over a lower one without flickering. */
function flat(a, x, y, z, w, d, c, yaw = 0, k = 0, kind = 'plain') { a.box(x, y + .006 + k * .003, z, w, .014, d, c, kind, 0, yaw, 0); }
function lightUp(a, x, y, z, w, d, c, yaw = 0, k = 0) { a.glow(x, y + .007 + k * .003, z, w, .014, d, c, 0, yaw, 0); }
function stroke(a, x0, z0, x1, z1, y, w, c, k = 0, glow = false) {
  const dx = x1 - x0, dz = z1 - z0;
  (glow ? lightUp : flat)(a, (x0 + x1) / 2, y, (z0 + z1) / 2, w, Math.hypot(dx, dz) + w * .5, c, Math.atan2(dx, dz), k);
}
// a roughly round patch
function blot(a, x, y, z, r, c, k = 0, glow = false) {
  const f = glow ? lightUp : flat;
  f(a, x, y, z, r * 2, r * 1.1, c, 0, k); f(a, x, y, z, r * 1.1, r * 2, c, 0, k + .2); f(a, x, y, z, r * 1.55, r * 1.55, c, PI / 4, k + .4);
}
// a rectangle with a border `b` wide
function panel(a, x, y, z, w, d, c, edge, b = .25, yaw = 0, k = 0) { flat(a, x, y, z, w + b * 2, d + b * 2, edge, yaw, k); flat(a, x, y, z, w, d, c, yaw, k + 1); }
// block letters lying on a floor, readable looking north
function floorWord(a, text, x, y, z, s, c, yaw = 0, k = 4, glow = false) {
  const wide = text.length * 4 - 1, cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let i = 0; i < text.length; i++) {
    const g = FONT[text[i]];
    if (!g) continue;
    for (let r = 0; r < 5; r++) for (let j = 0; j < 3; j++) if (g[r * 3 + j] === '1') {
      const u = (i * 4 + j - wide / 2 + .5) * s, v = (r - 2) * s;
      (glow ? lightUp : flat)(a, x + u * cy + v * sy, y, z - u * sy + v * cy, s * 1.04, s * 1.04, c, yaw, k);
    }
  }
}

/* ===================================================================================================================
 * 5. THE TOYBOX: inside a giant toy chest. A rug corner, a block city, a bookshelf, the lid deck, the jack-in-the-box,
 * a sock drawer, a music box and the keyhole out. A wind-up train and a drawbridge that only work while wound.
 * =================================================================================================================== */
const TOY = ['#e04a3a', '#3a7ae0', '#f0b82a', '#3aaa5a', '#a85ad8', '#ff8a3a'];
function toyBlock(a, x, y, z, s, c, letter, yaw = 0) {
  a.box(x, y + s / 2, z, s, s, s, c, 'wood', 0, yaw, 0);
  a.box(x, y + s - .02, z, s * 1.02, .08, s * 1.02, '#f4e4c0', 'wood', 0, yaw, 0); a.box(x, y + .04, z, s * 1.02, .1, s * 1.02, '#f4e4c0', 'wood', 0, yaw, 0);
  if (letter) for (const t of [0, -PI / 2, PI / 2]) {
    const q = yaw + t, ox = Math.sin(q), oz = Math.cos(q);
    a.box(x + ox * (s / 2 + .02), y + s / 2, z + oz * (s / 2 + .02), s * .74, s * .74, .05, '#f8ecd0', 'plain', 0, q, 0);
    onFace(a, letter, x + ox * (s / 2 + .06), y + s / 2, z + oz * (s / 2 + .06), s * .11, c, q);
  }
}
function toySoldier(a, x, y, z, yaw, s = 1) {
  const c = '#4a9a4a', d = '#36783a';
  a.box(x, y + .25 * s, z, .7 * s, .5 * s, .5 * s, d, 'plain', 0, yaw, 0); a.box(x, y + .85 * s, z, .62 * s, .75 * s, .42 * s, c, 'plain', 0, yaw, 0);
  a.box(x, y + 1.45 * s, z, .46 * s, .42 * s, .42 * s, '#6ac06a', 'plain', 0, yaw, 0); a.box(x, y + 1.72 * s, z, .66 * s, .18 * s, .6 * s, d, 'metal', 0, yaw, 0);
  a.box(x + Math.cos(yaw) * .46 * s, y + 1 * s, z - Math.sin(yaw) * .46 * s, .12 * s, 1.5 * s, .12 * s, '#2a5a2a', 'metal', 0, yaw, .12);
}
// the block city's skyline: x, z, size, letter, colour, turn
const CITY = [[-26.9, -1.9, 2, 'A', 0, 0], [-20, -2.2, 1.7, 'B', 1, .2], [-26.9, -1.9, 1.5, 'C', 2, 0], [-27, 3, 1.6, '1', 3, -.1], [-26.8, 9.5, 2, '2', 4, .1], [-24.4, 14.2, 1.5, '3', 5, 0], [-21, 13.9, 1.5, 'O', 0, .2], [-14, 14, 1.7, 'P', 1, -.2], [-11.4, 13.6, 2, 'E', 2, 0]];
// the four big floors of the chest: a play-mat town, an open storybook, a snakes-and-ladders board and a circus ring
function toyFloors(a) {
  /* the block city's play mat: a ring road with a cross street, roofs seen from above and a pond */
  const road = (x0, z0, x1, z1, k) => {
    stroke(a, x0, z0, x1, z1, 0, 1.8, '#6a6676', k);
    const L = Math.hypot(x1 - x0, z1 - z0);
    for (let d = .9; d < L - .5; d += 1.5) { const u = d / L, v = Math.min(1, (d + .6) / L); stroke(a, x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, x0 + (x1 - x0) * v, z0 + (z1 - z0) * v, 0, .16, '#ffe27a', 3); }
  };
  road(-25, .6, -13, .6, 0); road(-25, 11.4, -13, 11.4, .2); road(-25, .6, -25, 11.4, .4); road(-13, .6, -13, 11.4, .6); road(-27.6, 6, -10.6, 6, .8);
  for (const x of [-25, -13]) for (let i = -2; i <= 2; i++) flat(a, x + i * .36, 0, 7.7, .2, 1.2, '#f8f4e8', 0, 5);
  for (const [x, z, c] of [[-22.2, 3.3, '#e04a3a'], [-16, 3.2, '#3a7ae0'], [-22, 8.8, '#f0b82a']]) {
    panel(a, x, 0, z, 2.6, 2.2, '#f4e4c0', '#8a5430', .18);
    flat(a, x, 0, z - .5, 2.6, 1, c, 0, 3); flat(a, x, 0, z + .5, 2.6, 1, shadeOf(c), 0, 3.2); flat(a, x + .7, 0, z - .45, .5, .5, '#4a3a3a', 0, 5);
  }
  blot(a, -16.3, 0, 8.9, 1.5, '#e8d8a0', 1); blot(a, -16.3, 0, 8.9, 1.2, '#3a9ae0', 2.4); flat(a, -16.6, 0, 8.6, .9, .16, '#c8f0ff', .3, 5);
  floorWord(a, 'P', -19.2, 0, 3.3, .34, '#ffffff');
  for (const [x, z] of [[-27, 1], [-26.6, -1], [-11.4, 9], [-19, 13.6]]) { blot(a, x, 0, z, .5, '#3a8a4a', 1); blot(a, x + .2, 0, z - .2, .28, '#6ac06a', 3); }
  /* the bookshelf landing: a storybook left open on its back */
  panel(a, 18, 6, 24, 13.2, 10, '#a8362a', '#ffd860', .22);
  for (const e of [-1, 1]) { flat(a, 18 + e * 3.25, 6, 24, 6, 9.2, '#f4ecd0', 0, 2); flat(a, 18 + e * .5, 6, 24, .8, 9.2, '#d8cca8', 0, 3); }
  flat(a, 18, 6, 24, .2, 9.6, '#8a7a5a', 0, 4);
  flat(a, 13.1, 6, 20.6, 1.7, 1.9, '#d8483a', 0, 4); floorWord(a, 'A', 13.1, 6, 20.6, .3, '#ffe8a0', 0, 6);
  for (let i = 0; i < 9; i++) { const short = i < 2, x0 = short ? 14.4 : 12.4, z = 20 + i * .95; for (let x = x0; x < 17; x += 1.3) flat(a, x + .5, 6, z + (i > 1 ? .1 : 0), .95 - ((i + x) % 3 > 1 ? .35 : 0), .2, '#8a7a6a', 0, 4); }
  // the picture page: a castle, a sun and a dragon who has noticed you
  flat(a, 21.3, 6, 22.4, 5.4, 4.8, '#8ac8f0', 0, 3); flat(a, 21.3, 6, 26.6, 5.4, 3.6, '#6ab85a', 0, 3.2);
  blot(a, 23.2, 6, 20.9, .7, '#ffd23d', 4);
  for (const x of [19.6, 21.3, 23]) { flat(a, x, 6, 23.9, 1.1, x === 21.3 ? 2.6 : 2, '#b8b0c8', 0, 4); flat(a, x, 6, x === 21.3 ? 22.3 : 22.8, .95, .95, '#d8483a', PI / 4, 5); flat(a, x, 6, 24, .36, .6, '#4a3a5a', 0, 6); }
  flat(a, 21.3, 6, 24.6, 3.4, 1, '#c8c0d8', 0, 4.6);
  for (const [x, z, r] of [[20, 27.3, .8], [21, 27.1, .9], [22.1, 26.7, .75], [23, 26, .5]]) blot(a, x, 6, z, r, '#3a8a3a', 5);
  for (const x of [20, 21, 22]) flat(a, x, 6, 26.2, .5, .5, '#ffb03a', PI / 4, 7); flat(a, 23.1, 6, 25.8, .18, .18, '#20182a', 0, 8);
  flat(a, 18, 6, 30.2, .7, 2.6, '#e04a3a', 0, 5);
  /* a pile of bigger books at the landing's quiet corner */
  for (const [dy, w, d, c, t] of [[.3, 1.9, 1.5, '#3a7ae0', 0], [.85, 1.7, 1.35, '#3aaa5a', .25], [1.35, 1.5, 1.2, '#a85ad8', -.15]]) { a.box(25.6, 6 + dy, 17.6, w, .5, d, c, 'cloth', 0, t, 0); a.box(25.6, 6 + dy, 17.6, w + .06, .34, d - .2, '#f4ecd0', 'plain', 0, t, 0); }
  /* the lid deck: snakes and ladders, big enough to get lost on */
  panel(a, 20, 12, -10.9, 14.2, 14.2, '#f4e4c0', '#e04a3a', .35);
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) flat(a, 14 + c * 2, 12, -4.9 - r * 2, 1.86, 1.86, ['#f0b82a', '#f4e4c0', '#3a9ad8', '#f4e4c0', '#3aaa5a', '#f4e4c0'][(r * 7 + c) % 6], 0, 2);
  floorWord(a, 'GO', 15, 12, -4.9, .24, '#8a2a20'); floorWord(a, '100', 25.4, 12, -16.9, .24, '#8a2a20');
  for (const [x0, z0, x1, z1] of [[16, -6.5, 18.5, -13], [24.5, -8, 22.5, -15.5]]) {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), nx = -dz / L * .55, nz = dx / L * .55;
    for (const e of [-1, 1]) stroke(a, x0 + nx * e, z0 + nz * e, x1 + nx * e, z1 + nz * e, 12, .2, '#7a4a24', 4);
    for (let i = 1; i < 8; i++) { const u = i / 8; stroke(a, x0 + dx * u + nx, z0 + dz * u + nz, x0 + dx * u - nx, z0 + dz * u - nz, 12, .16, '#c8904a', 5); }
  }
  for (const [pts, c] of [[[[25.6, -5], [23.4, -6.4], [23.8, -8.8], [21.2, -9.6], [20.4, -12]], '#8a4ab8'], [[[14.4, -16.4], [16.8, -15], [19, -16.8], [21.6, -15.6]], '#d8483a']]) {
    pts.slice(1).forEach((q, i) => stroke(a, pts[i][0], pts[i][1], q[0], q[1], 12, .7 - i * .09, c, 6 + i * .1));
    blot(a, pts[0][0], 12, pts[0][1], .55, c, 7); flat(a, pts[0][0] + .15, 12, pts[0][1] - .1, .16, .16, '#ffffff', 0, 9);
  }
  // two giant dice that rolled into the corners
  for (const [x, z, n, t] of [[27.2, -19.2, 5, .3], [27.3, -2.9, 3, -.4]]) {
    a.box(x, 12.75, z, 1.5, 1.5, 1.5, '#f8f4e8', 'plain', 0, t, 0);
    const pip = (u, v) => a.box(x + u * Math.cos(t) + v * Math.sin(t), 13.52, z - u * Math.sin(t) + v * Math.cos(t), .26, .05, .26, '#2a2038', 'plain', 0, t, 0);
    for (const [u, v] of [[0, 0], [-.42, -.42], [.42, .42], [-.42, .42], [.42, -.42]].slice(0, n)) pip(u, v);
  }
  /* the jack's deck: a circus ring */
  blot(a, 2, 20, -31, 5.3, '#f4e4c0', 0);
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; stroke(a, 2 + Math.sin(t) * 1.2, -31 + Math.cos(t) * 1.2, 2 + Math.sin(t) * 4.8, -31 + Math.cos(t) * 4.8, 20, 1.1, i % 2 ? '#e04a3a' : '#3a7ae0', 2 + i * .1); }
  blot(a, 2, 20, -31, 1.6, '#ffd860', 4); for (let k = 0; k < 2; k++) flat(a, 2, 20, -31, 1.5, 1.5, '#e04a3a', k * PI / 4, 6 + k * .2);
  /* the keyhole landing: a great painted key pointing the way out */
  blot(a, 36, 16, 3.6, 2, '#ffd860', 1); blot(a, 36, 16, 3.6, 1.1, '#8a5430', 3);
  flat(a, 36, 16, 6, .9, 3.4, '#ffd860', 0, 2); for (const [z, w] of [[6.6, 1.6], [7.7, 2]]) flat(a, 36 + w / 2, 16, z, w, .6, '#ffd860', 0, 2.4);
  /* lost buttons in the sock drawer */
  for (const [x, z, c] of [[-32, -23.4, '#ff8ab8'], [-36.6, -28, '#8ad8ff'], [-31.4, -28.4, '#ffd23d'], [-35.6, -25.6, '#c8a0ff']]) { blot(a, x, 6, z, .5, c, 2); for (const e of [-.14, .14]) flat(a, x + e, 6, z, .12, .12, '#3a2a30', 0, 5); }
}
const shadeOf = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .72).toString(16).padStart(2, '0')).join('');
// the wind-up train's banked track, from the rug corner to the top of the picture books
const TRAIN = { pts: [[-24, 0, 43.5], [-6, 0, 43.5], [10, 3, 43.5], [19.5, 6, 39], [21, 6, 31]], period: 24, stops: 2.2, loop: false };
const shifted = (dx, dy, dz) => ({ ...TRAIN, pts: TRAIN.pts.map(p => [p[0] + dx, p[1] + dy, p[2] + dz]) });

/* the sides of a mountain of giant alphabet blocks: every face that shows gets a cream frame and a letter.
 * `faces` are [x0, z0, x1, z1, top] footprints of the land; `size` is one block. */
function blockFaces(a, faces, size = 6) {
  const LETTERS = 'ABCDEGIJKLNOPSTU123';
  let n = 0;
  for (const [x0, z0, x1, z1, top] of faces) {
    for (const [ax, az, bx, bz, nx, nz] of [[x0, z1, x1, z1, 0, 1], [x0, z0, x1, z0, 0, -1], [x1, z0, x1, z1, 1, 0], [x0, z0, x0, z1, -1, 0]]) {
      const len = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(len / size)), w = len / k, tx = (bx - ax) / len, tz = (bz - az) / len, yaw = Math.atan2(nx, nz);
      for (let i = 0; i < k; i++) {
        const u = (i + .5) * w, x = ax + tx * u, z = az + tz * u, ground = Math.max(-5, a.ground(x + nx * .8, z + nz * .8, top - .5));
        for (let y1 = top; y1 > ground + 2.5; y1 -= size) {
          const y0 = Math.max(ground, y1 - size), h = y1 - y0, cx = x + nx * .07, cz = z + nz * .07, cy = (y0 + y1) / 2;
          if (h < 2.5) continue;
          n++;
          for (const e of [-1, 1]) {
            a.box(cx + tx * e * (w / 2 - .25), cy, cz + tz * e * (w / 2 - .25), .34, h - .1, .1, '#f4e4c0', 'wood', 0, yaw, 0);
            a.box(cx, cy + e * (h / 2 - .22), cz, w - .1, .34, .1, '#f4e4c0', 'wood', 0, yaw, 0);
          }
          if (h > 4.2) {
            const s = Math.min(w, h) * .56;
            a.box(x + nx * .05, cy, z + nz * .05, s, s, .06, '#f8ecd0', 'plain', 0, yaw, 0);
            onFace(a, LETTERS[n % LETTERS.length], x + nx * .12, cy, z + nz * .12, s / 6.4, TOY[n % 6], yaw);
          }
        }
      }
    }
  }
}
// the footprints of the block mountain, kept beside the land that makes them
const BLOCKS = {
  book: [9, 15, 36, 33, 6], mid: [-12, -13.5, 9, 3, 6], keep: [9, -21, 30, 0, 12], yard: [-4.5, -25.5, 9, -13.5, 12],
  top: [-4.5, -37.5, 10.5, -25.5, 20], jack: [-4.5, -45, 10.5, -37.5, 20], drawer: [-42, -33, -25.5, -18, 12], keyhole: [31.5, -3, 40.5, 9, 16]
};
function toyboxArt(a) {
  const F = -18;
  toyFloors(a);
  blockFaces(a, [BLOCKS.mid, BLOCKS.keep, BLOCKS.yard, BLOCKS.top, BLOCKS.jack, BLOCKS.drawer, BLOCKS.keyhole]);
  // the floor of the chest runs on under the walls
  for (const [x, z, w, d] of [[-46.6, 0, 3.4, 96], [46.6, 0, 3.4, 96], [0, -46.6, 96, 3.4], [0, 46.6, 96, 3.4]]) a.far(x, -.5, z, w, .9, d, '#8a4a2c', 'wood');
  // the four walls of the toy chest, painted planks with brass corners and stars
  for (const [cx, cz, yaw] of [[0, -48, 0], [-48, 0, PI / 2], [48, 0, -PI / 2], [0, 47.4, PI]]) {
    const high = yaw === PI ? 3 : yaw === 0 ? 30 : 24, sx = Math.cos(yaw), sz = -Math.sin(yaw), side = yaw === PI / 2 || yaw === -PI / 2;
    for (let y = -1, i = 0; y < high; y += 3.4, i++) a.far(cx, y + 1.7, cz, side ? 1.6 : 97, 3.3, side ? 96 : 1.6, ['#a8623a', '#b87044', '#9c5832'][i % 3], 'wood');
    a.far(cx, high + .9, cz, side ? 3 : 98, 1, side ? 98 : 3, '#ffd23d', 'metal');
    if (yaw !== PI) for (let i = -4; i <= 4; i++) {
      const px = cx + sx * i * 10.5 + Math.sin(yaw) * .9, pz = cz + sz * i * 10.5 + Math.cos(yaw) * .9, py = 8 + ((i + 4) % 3) * 5;
      for (let k = 0; k < 2; k++) a.glow(px, py, pz, 1.7, .55, .12, ['#ffe27a', '#8ad8ff', '#ff8ac8'][(i + 6) % 3], 0, yaw, k * PI / 2 + PI / 8);
      a.glow(px + Math.sin(yaw) * .02, py, pz + Math.cos(yaw) * .02, .8, .8, .1, '#fff8d8', 0, yaw, PI / 4);
    }
  }
  for (const x of [-46.6, 46.6]) for (const z of [-46.6, 46]) { a.box(x, z > 0 ? 1 : 14, z, 2.2, z > 0 ? 5 : 30, 2.2, '#c89a3a', 'metal'); for (let y = 0; y < (z > 0 ? 4 : 30); y += 4) a.box(x, y, z, 2.6, .5, 2.6, '#ffd860', 'metal'); }
  // the chest lid, propped open above the north wall, with a window full of moonlight
  for (let i = 0; i < 6; i++) a.far(0, 32 + i * 3.4, -49.5 - i * 1.3, 96 - i * 2, 3.5, 1.4, i % 2 ? '#8a4a2c' : '#96522f', 'wood', -.34, 0, 0);
  for (const x of [-30, 30]) a.far(x, 40, -51, 2.4, 22, 1.2, '#c89a3a', 'metal', -.34, 0, 0);
  ball((x, y, z, w, h, d, c) => a.glow(x, y, z, w, h, d, c), -27, 42, -48, 3.4, '#fff4c8');
  for (const [x, y] of [[-36, 46], [-14, 50], [14, 45], [32, 51], [8, 53]]) { a.glow(x, y, -49, .9, .28, .1, '#ffffff'); a.glow(x, y, -48.99, .28, .9, .1, '#ffffff'); }
  /* rug corner */
  for (let i = 0; i < 5; i++) ring(a, -34, 0, 34, 4.4 - i * .8, ['#e04a3a', '#f0b82a', '#3a7ae0', '#f4e4c0', '#3aaa5a'][i], 30, .5);
  toyBlock(a, -41.6, 0, 29.6, 2.6, TOY[1], 'A', .3); toyBlock(a, -41.6, 0, 36.4, 2.2, TOY[0], 'B', -.2); toyBlock(a, -41.5, 2.6, 29.7, 1.8, TOY[3], 'C', -.3);
  /* block city: a skyline of alphabet blocks and soldiers round the play mat */
  CITY.forEach(([x, z, s, l, c, yaw], i) => toyBlock(a, x, i === 2 ? 2 : 0, z, s, TOY[c], l, yaw));
  toySoldier(a, -27.4, 0, 6.2, PI / 2); toySoldier(a, -18, 0, 14.4, PI);
  // the spinning top
  const top = a.group(-30, 1.1, -5, (b, l) => { for (const [y, r, c] of [[-.8, .18, '#c8c8d8'], [-.45, .55, '#e04a3a'], [0, 1, '#f0b82a'], [.42, .7, '#3a7ae0']]) drum((...p) => b.box(...p), 0, 0, y, y + .42, r, c, 'metal'); b.box(0, 1.05, 0, .2, .5, .2, '#f4f0ff', 'metal'); l.box(.9, .25, 0, .22, .22, .22, '#ffffff'); });
  a.anim((dt, t) => { top.rotation.y = t * 7; top.rotation.z = Math.sin(t * 2.3) * .09; });
  // the claw machine (the map's own find): glass case at the city's west edge, claw on a rail
  const cx = -30, cz = 6.2;
  a.box(cx, .2, cz, 3.4, .4, 3.4, '#a85ad8', 'metal'); a.box(cx, .45, cz, 3, .1, 3, '#6a3a9a', 'metal');
  for (const e of [-1, 1]) for (const g of [-1, 1]) a.box(cx + e * 1.5, 2.2, cz + g * 1.5, .22, 4.4, .22, '#c8e8ff', 'metal');
  a.box(cx, 4.55, cz, 3.5, .35, 3.5, '#ff5a9a', 'metal'); word(lit(a), 'JOY', cx + 1.84, 4.6, cz, .09, '#fff2a8', PI / 2);
  for (let i = 0; i < 14; i++) ball((...p) => a.box(...p), cx - 1 + (i % 4) * .66, .8 + (i > 11 ? .5 : 0), cz - 1 + ((i * 7) % 4) * .66, .32, TOY[i % 6]);
  const claw = a.group(cx, 3, cz, b => { b.box(0, .7, 0, .08, 1.5, .08, '#c8c8d8', 'metal'); b.box(0, 0, 0, .5, .25, .5, '#8a88a0', 'metal'); for (let i = 0; i < 3; i++) { const q = i * TAU / 3; b.box(Math.sin(q) * .32, -.35, Math.cos(q) * .32, .1, .6, .1, '#e8e8f4', 'metal', -Math.cos(q) * .4, 0, Math.sin(q) * .4); } });
  a.anim((dt, t) => { claw.position.x = cx + Math.sin(t * .7) * .8; claw.position.z = cz + Math.sin(t * .43) * .8; claw.position.y = 2.6 + Math.max(0, Math.sin(t * .9)) * .7; });
  /* toy soldiers stand in the marble river and hold the bridge up on their heads */
  for (const [p, q, n] of [[[-10.2, 0, 7], [-6.2, 3, 19.6], 4], [[-2.6, 3, 22.2], [8.8, 6, 22.4], 3]]) for (let i = 1; i <= n; i++) {
    const u = i / (n + 1), x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, z = p[2] + (q[2] - p[2]) * u, yaw = Math.atan2(q[0] - p[0], q[2] - p[2]);
    if (x < -8) continue;
    a.box(x, y - .95, z, 1.3, .7, 1.3, '#4a9a4a', 'plain', 0, yaw, 0); a.box(x, y - 1.55, z, .8, .6, .8, '#6ac06a', 'plain', 0, yaw, 0); a.box(x, y - 1.25, z, 1.1, .16, 1.1, '#36783a', 'metal', 0, yaw, 0);
    a.box(x, (y - 1.9 - 5) / 2, z, .8, Math.max(.2, y + 3.1), .6, '#36783a', 'plain', 0, yaw, 0);
  }
  for (let y = -5, i = 0; y < 1.9; y += 3.5, i++) drum((...p) => a.box(...p), -5.2, 22, y, Math.min(y + 3.4, 1.9), 2.2, i % 2 ? '#f0b82a' : '#3a7ae0', 'wood', i * .26);
  drum((...p) => a.box(...p), -5.2, 22, 1.9, 2.36, 3.5, '#e04a3a', 'metal'); ring(a, -5.2, 3, 22, 2.5, '#f4e4c0', 20, .3);
  /* the marble river: loose marbles lining the bottom, some of them shining */
  for (let i = 0; i < 90; i++) {
    const x = -9.2 + a.R() * 17, z = 8.6 + a.R() * 26, r = .18 + a.R() * .3, c = TOY[i % 6];
    if (Math.hypot(x - 3, z - 14) < 2.2 || Math.hypot(x + 6, z - 31) < 3) continue;
    if (i % 6 === 0) a.glow(x, -5 + r, z, r * 1.5, r * 1.5, r * 1.5, c, .6, i, .4); else ball((...p) => a.box(...p), x, -5 + r * .8, z, r, c, 'metal');
  }
  for (const [x, z] of [[-9.6, 12], [8, 33], [-9.6, 26]]) lamp(a, x, -1.8, z, '#8ae8ff', .9, 3);
  /* the bookshelf: spines on the south face of the picture books */
  const shelf = '#8a5430';
  for (const y of [-.2, 5.5]) a.box(22.5, y, 33.5, 27.2, .5, 1.1, shelf, 'wood');
  for (const e of [-1, 1]) a.box(22.5 + e * 13.8, 2.8, 33.5, .8, 6.4, 1.2, shelf, 'wood');
  { let x = 9.2, i = 0; while (x < 34.6) { const w = .55 + ((i * 7) % 5) * .2, h = 4.9 - ((i * 3) % 4) * .45; a.box(x + w / 2, .05 + h / 2, 33.35, w - .08, h, .6, TOY[(i * 5) % 6], 'cloth', 0, 0, i % 13 === 7 ? -.1 : 0); if (i % 2) a.box(x + w / 2, h * .72, 33.67, w * .7, .2, .05, '#f8ecd0'); x += w + .06; i++; } }
  for (const x of [10, 35]) lamp(a, x, 8.6, 31.8, '#ffd27a', 1.2, 2);
  // the other faces of the books: page edges between coloured covers
  for (const [x, z, w, d] of [[8.93, 24, .12, 18], [36.07, 24, .12, 18], [22.5, 14.93, 27, .12]]) for (let k = 0; k < 4; k++) { a.box(x, .3 + k * 1.5, z, w, .42, d, ['#3a7ae0', '#e04a3a', '#3aaa5a', '#a85ad8'][k], 'cloth'); a.box(x, 1 + k * 1.5, z, w * .6 + .02, .9, d - .2, '#f4ecd0', 'plain'); }
  // the tea party room: a little roof over a table set for one extra
  a.box(31, 6.5, 22.5, 2.2, .12, 2.2, '#f4e4c0', 'cloth'); a.box(31, 6.25, 22.5, .3, .5, .3, shelf, 'wood');
  for (const [dx, dz, c] of [[-.6, -.5, '#ff8ab8'], [.5, .3, '#8ad8ff'], [-.2, .6, '#fff2a8']]) { a.box(31 + dx, 6.68, 22.5 + dz, .34, .24, .34, c); a.box(31 + dx + .22, 6.7, 22.5 + dz, .12, .1, .1, c); }
  for (const [x, z, w, d] of [[30.5, 19.9, 8.2, .5], [34.6, 24, .5, 8.2], [30.5, 28.1, 8.2, .5]]) a.box(x, 10.2, z, w, .4, d, '#e04a3a', 'roof');
  /* the music box: brass corners and the lid flung back, a dancer turning on it */
  for (const e of [-1, 1]) for (const g of [-1, 1]) a.box(-8 + e * 5, 8.4, -8 + g * 5, .7, 4.8, .7, '#ffd860', 'metal');
  for (let i = 0; i < 5; i++) a.box(-8, 11 + i * 1.05, -13.6 - i * .24, 10 - i * .2, 1.1, .5, i % 2 ? '#c84a8a' : '#d8589a', 'wood', -.22, 0, 0);
  a.glow(-8, 13, -13.7, 5.6, 3, .1, '#c8f0ff', -.22, 0, 0);
  const dancer = a.group(-8, 11.4, -13.1, (b, l) => { b.box(0, 0, 0, 1.3, .2, 1.3, '#ffd860', 'metal', 0, .78, 0); b.box(0, .6, 0, .18, 1.1, .18, '#ffd8c0'); b.box(0, 1.15, 0, 1.4, .24, 1.4, '#ffd0e8', 'cloth', 0, .39, 0); b.box(0, 1.6, 0, .4, .75, .32, '#ff8ab8', 'cloth'); b.box(0, 2.2, 0, .46, .46, .46, '#ffd8c0'); b.box(0, 2.5, 0, .52, .2, .52, '#6a3a20'); b.box(.55, 1.95, 0, .12, .9, .12, '#ffd8c0', 'plain', 0, 0, -.9); b.box(-.55, 1.95, 0, .12, .9, .12, '#ffd8c0', 'plain', 0, 0, .9); l.box(0, 2.78, 0, .2, .2, .2, '#fff2a8', 'plain', .7, .7, 0); });
  a.anim((dt, t) => { dancer.rotation.y = t * 1.6; });
  a.sparkle(-8, 11, -11, 2.4, ['#ff8ab8', '#fff2a8'], 2, .5);
  ring(a, -8, 6, -8, 3, '#ffd860', 26, .3); ring(a, -8, 6, -8, 2.2, '#8a2a60', 20, .2);
  // the pull-along horse, on the floor east of the block keep
  const hx = 36, hz = -16;
  a.box(hx, .9, hz, 2.4, .4, 4.6, '#e04a3a', 'wood'); for (const e of [-1, 1]) for (const g of [-1.6, 1.6]) drum((x, y, z, w, h, d, c, k, rx, ry) => a.box(x, y, z, w, h, d, c, k, rx, ry), hx + e * 1.45, hz + g, 0, .8, .65, '#3a7ae0');
  for (const e of [-1, 1]) for (const g of [-1.2, 1.2]) a.box(hx + e * .6, 2, hz + g, .36, 1.8, .36, '#e8c090', 'wood');
  a.box(hx, 3.4, hz, 1.6, 1.3, 3.6, '#e8c090', 'wood'); a.box(hx, 4.7, hz - 1.7, 1.1, 2, 1, '#e8c090', 'wood', .35, 0, 0); a.box(hx, 5.8, hz - 2.4, 1.1, 1, 1.9, '#e8c090', 'wood', .2, 0, 0);
  for (let i = 0; i < 6; i++) a.box(hx, 6 - i * .42, hz - 1.45 + i * .26, .3, .5, .4, '#6a3a20', 'fur'); a.box(hx, 3.5, hz + 2.1, .4, 1.6, .5, '#6a3a20', 'fur', -.5, 0, 0);
  a.box(hx, 4.15, hz, 1.7, .25, 1.5, '#e04a3a', 'cloth'); for (const e of [-1, 1]) a.glow(hx + e * .57, 6, hz - 2.8, .06, .22, .22, '#2a2a3a');
  /* the jack-in-the-box: the landmark, on the highest block of all */
  const jx = 2, jz = -43.4;
  a.box(jx, 23.9, jz, 8.4, 7.8, 6.8, '#3a7ae0', 'wood');
  for (const e of [-1, 1]) for (const g of [-1, 1]) a.box(jx + e * 4.2, 23.9, jz + g * 3.4, .9, 8.2, .9, '#ffd860', 'metal');
  for (const y of [20.2, 27.8]) a.box(jx, y, jz, 9, .6, 7.4, '#ffd860', 'metal');
  for (let k = 0; k < 2; k++) a.box(jx, 23.9, jz + 3.45 + k * .03, 3.6, 3.6, .1, k ? '#f8ecd0' : '#e04a3a', 'plain', 0, 0, PI / 4 + k * PI / 4);
  word(lit(a), 'J', jx, 23.9, jz + 3.6, .42, '#3a7ae0');
  a.box(jx, 29.6, jz - 4.2, 8.6, 6.6, .7, '#e04a3a', 'wood', -.45, 0, 0);
  const crank = a.group(jx + 4.6, 23.9, jz, (b) => { b.box(.3, 0, 0, .7, .5, .5, '#c8c8d8', 'metal'); b.box(.7, .9, 0, .3, 2.1, .3, '#c8c8d8', 'metal'); b.box(1.1, 1.8, 0, .9, .45, .45, '#e04a3a', 'wood'); });
  const jack = a.group(jx, 27.8, jz, (b, l) => {
    for (let i = 0; i < 9; i++) b.box(Math.sin(i * PI / 2) * .5, i * .62, Math.cos(i * PI / 2) * .5, 2.6, .24, 2.6, i % 2 ? '#c8c8d8' : '#9a98b0', 'metal', .13 * Math.cos(i * PI / 2), i * .5, -.13 * Math.sin(i * PI / 2));
    const y = 8;
    for (let i = 0; i < 8; i++) { const q = i / 8 * TAU; b.box(Math.sin(q) * 2.5, y - 1.7, Math.cos(q) * 2.5, 1.5, .5, 1.1, i % 2 ? '#ffd860' : '#a85ad8', 'cloth', .35 * Math.cos(q), q, -.35 * Math.sin(q)); }
    ball((...p) => b.box(...p), 0, y + .9, 0, 2.5, '#ffe8d0');
    for (const e of [-1, 1]) { ball((...p) => b.box(...p), e * 2.6, y + 1.2, -.2, 1, '#ff8a3a', 'fur'); l.box(e * .95, y + 1.7, 2.45, .65, .8, .12, '#ffffff'); l.box(e * .95, y + 1.6, 2.53, .3, .38, .06, '#20183a'); b.box(e * 1.55, y + .35, 2.3, .7, .45, .2, '#ff7aa0'); }
    ball((...p) => b.box(...p), 0, y + .8, 2.6, .62, '#e83a3a');
    for (let i = -3; i <= 3; i++) b.box(i * .36, y - .15 + i * i * .07, 2.45 - Math.abs(i) * .06, .4, .28, .14, '#b81a2a');
    for (let i = 0; i < 4; i++) b.box(i * .3, y + 3.5 + i * .85, 0, 3.6 - i * .95, .9, 3.6 - i * .95, i % 2 ? '#ffd860' : '#3aaa5a', 'cloth', 0, i * .5, -i * .08);
    ball((...p) => l.box(...p), 1.3, y + 7, 0, .55, '#fff2a8');
  });
  jack.scale.setScalar(1.3);
  a.anim((dt, t) => { const q = Math.sin(t * 1.7); jack.position.y = 27.8 + Math.max(-.5, q) * 2.2; jack.scale.y = 1.3 * (1 + q * .08); jack.rotation.z = Math.sin(t * 1.1) * .06; crank.rotation.x = t * 2.2; });
  /* a striped toy tower in the north-east corner */
  for (let y = 0, i = 0; y < 16; y += 2.2, i++) drum((...p) => a.box(...p), 30, -36, y, y + 2.22, 3.4, i % 2 ? '#e04a3a' : '#f8ecd0', 'wood', i * .13);
  for (let i = 0; i < 4; i++) drum((...p) => a.box(...p), 30, -36, 16.3 + i * 1.1, 17.4 + i * 1.1, 4.4 - i * 1.1, i % 2 ? '#ffd860' : '#3a7ae0', 'roof', i * .2);
  a.box(30, 22, -36, .2, 2.4, .2, '#c8c8d8', 'metal'); a.box(30.8, 22.7, -36, 1.5, .8, .08, '#e04a3a', 'cloth');
  /* toys strewn on the north and east floor */
  toyBlock(a, -12, 0, -36, 3.4, TOY[2], 'K', .4); toyBlock(a, -11.6, 3.4, -36.2, 2.4, TOY[4], 'I', -.2); toyBlock(a, -24, 0, -36, 3, TOY[0], 'T', -.5); toyBlock(a, 20, 0, -34, 3.6, TOY[3], 'E', .2); toyBlock(a, 40, 0, 24, 3, TOY[5], 'N', .6); toyBlock(a, 39.5, 0, 36, 2.6, TOY[1], 'S', -.3);
  for (const [x, z, c] of [[-14, -20, '#e04a3a'], [-30, -40, '#3a7ae0'], [18, -42, '#f0b82a'], [42, -32, '#3aaa5a'], [-41, -4, '#a85ad8'], [24, 40, '#ff8a3a'], [-40, 18, '#3aaa5a']]) ball((...p) => a.box(...p), x, 1.5, z, 1.5, c);
  // a toy drum for the passage's eastern mouth, and a garage that shelters a nook
  for (let i = 0; i < 4; i++) a.box(42 - i * .04, .4 + i * .8, -6.5, 3.6, .8, .5, i % 2 ? '#f4e4c0' : '#3a7ae0', 'wood');
  /* a sock drawer: socks hung round the inside of the hide, lost buttons on its floor */
  const sock = (x, y, z, c, yaw) => { a.box(x, y, z, .5, 1.6, .24, c, 'cloth', 0, yaw, 0); a.box(x + Math.cos(yaw) * .4, y - .95, z - Math.sin(yaw) * .4, 1.2, .46, .28, c, 'cloth', 0, yaw, .15); a.box(x, y + .7, z, .54, .26, .28, '#f8ecd0', 'cloth', 0, yaw, 0); };
  sock(-38.8, 8.6, -28, '#e04a3a', PI / 2); sock(-38.8, 8.8, -23.6, '#3aaa5a', PI / 2); sock(-35, 8.8, -29.8, '#3a7ae0', 0); sock(-31.6, 9, -29.8, '#a85ad8', 0);
  a.glow(-34.5, 10.2, -25.5, .9, .3, .9, '#fff2a8');
  // the kite whose string runs home from the top of the blocks
  a.box(-3.4, 23.2, -34.4, .16, 3.4, .16, '#c8c8d8', 'metal'); for (let k = 0; k < 2; k++) a.glow(-3.4, 25.4, -34.4 - k * .02, 2.2 - k, 2.2 - k, .1, k ? '#fff2a8' : '#e04a3a', 0, 0, PI / 4);
  /* paper boats on the marble river */
  a.box(-4.5, -4.6, 31, 7, .5, 6, '#8a98b8', 'metal'); a.box(-4.5, -4.32, 31, 6.4, .06, 5.4, '#3a8ad8', 'plain');
  const boats = [0, 1, 2].map(i => a.group(-6.5 + i * 2, -4, 30 + (i % 2) * 2, b => { b.box(0, 0, 0, 1.4, .3, .7, '#f8f4e8', 'cloth'); b.box(0, .4, 0, .7, .6, .1, '#f8f4e8', 'cloth', 0, 0, PI / 4); }));
  a.anim((dt, t) => boats.forEach((g, i) => { g.position.x = -6.5 + i * 2 + Math.sin(t * .5 + i * 2); g.rotation.z = Math.sin(t * 1.4 + i) * .1; g.rotation.y = Math.sin(t * .3 + i) * .6; }));
  /* the train track: rails and sleepers along the route, the station */
  const R_ = TRAIN.pts;
  for (let i = 0; i + 1 < R_.length; i++) {
    const p = R_[i], q = R_[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), nx = dz / L, nz = -dx / L;
    for (const e of [-1.2, 1.2]) beam((...v) => a.box(...v), [p[0] + nx * e, p[1] + .09, p[2] + nz * e], [q[0] + nx * e, q[1] + .09, q[2] + nz * e], .14, '#c8c8d8', 'metal');
    for (let s = .6; s < L; s += 1.3) { const u = s / L; a.box(p[0] + dx * u, p[1] + (q[1] - p[1]) * u + .02, p[2] + dz * u, 3.2, .1, .5, '#a86a3a', 'wood', -Math.atan2(q[1] - p[1], L), yaw, 0); }
  }
  lamp(a, -28, 3, 44.4, '#ff5a5a', 1, 3); lamp(a, 24, 8.6, 31.6, '#ff5a5a', 1, 2.4);
  /* the keyhole out: a great brass escutcheon set in a door of planks on the keyhole block */
  a.box(36, 20.4, -2.6, 9, 8.8, .5, '#8a5430', 'wood'); drum((x, y, z, w, h, d, c, k, rx, ry) => a.box(36 + (x - 36), 21.6 + z, -2.25, w, d, h, c, 'metal', 0, 0, -ry), 36, 0, 0, .3, 3.2, '#ffd860');
  a.glow(36, 22.4, -2.05, 1.9, 1.9, .1, '#201434', 0, 0, PI / 4); a.glow(36, 22.4, -2.04, 2.2, 1.4, .1, '#201434'); a.glow(36, 20.6, -2.03, 1.1, 3, .1, '#201434');
  /* little lights strung across the chest */
  for (const [p, q] of [[[-45, 20, -30], [-10, 34, -45]], [[14, 34, -45], [46, 20, -20]], [[-46, 16, 20], [-46, 16, -26]]]) {
    beam((...v) => a.box(...v), p, q, .1, '#3a2a30', 'cloth', 4, 12);
    for (let i = 1; i < 12; i++) { const u = i / 12; a.glow(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * 4 - .4, p[2] + (q[2] - p[2]) * u, .45, .65, .45, TOY[i % 6]); }
  }
}

const toybox = (() => {
  const sites = {
    a: S(-19, 0, 6, 14, 12), b: S(18, 6, 24, 14, 12), c: S(20, 12, -11, 14, 12), top: S(2, 20, -31, 7, 7), lm: S(2, 20, -36, 4, 3),
    hide: S(-34, 6, -26, 5, 5), npc: S(-31, 0, 32), s0: S(-10.3, 0, 7), s1: S(9.9, 6, 22.4)
  };
  const wall = (x0, z0, x1, z1) => up(x0, z0, x1, z1, 15);
  const land = {
    cell: 1.5, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 5, skin: 'boards', rock: 'cube',
    bands: [{ above: 3.9, skin: 'band1' }, { above: 9.9, skin: 'band2' }, { above: 15.9, skin: 'band3' }],
    ops: [
      tint(R(-43.5, 27, -27, 45), 'rug'), tint(R(-30, -3, -10.5, 15), 'mat'),
      // the marble river, and the crawl under the picture books
      lv(-10.5, 7.5, 9, 36, -5),
      // the picture books, the middle step, the keep, its yard, the two highest blocks, the sock drawer and the keyhole block
      lv(9, 15, 36, 33, 6), lv(-12, -13.5, 9, 3, 6), lv(9, -21, 30, 0, 12), lv(-4.5, -25.5, 9, -13.5, 12),
      lv(-4.5, -37.5, 10.5, -25.5, 20), lv(-4.5, -45, 10.5, -37.5, 20), lv(-42, -33, -25.5, -18, 12), lv(-25.5, -30, -19.5, -21, 6), lv(31.5, -3, 40.5, 9, 16),
      // the gatehouse shelf under the keep, and the walls that leave only its two doors
      lv(10.5, 0, 30, 9, 9),
      wall(9, -1.5, 15, 0), wall(21, -1.5, 30, 0), wall(9, -25.5, 10.5, -21), wall(9, -15, 10.5, -1.5),
      bare(9, -1.5, 15, 0), bare(21, -1.5, 30, 0), bare(9, -25.5, 10.5, -21), bare(9, -15, 10.5, -1.5),
      tint(R(9, 15, 36, 33), 'shelf', { y: 6 }), tint(R(-12, -13.5, 9, 3), 'mat', { y: 6 }), tint(R(10.5, -21, 30, -1.5), 'leather', { y: 12 }),
      tint(R(-4.5, -25.5, 9, -13.5), 'leather', { y: 12 }), tint(R(-4.5, -45, 10.5, -25.5), 'jack', { y: 20 }), tint(R(31.5, -3, 40.5, 9), 'jack', { y: 16 }),
      tint(R(10.5, 0, 30, 9), 'tin', { y: 9 }), tint(R(-25.5, -30, -19.5, -21), 'drawer', { y: 6 }), tint(R(-42, -33, -25.5, -18), 'drawer', { y: 12 }),
      // ramps: up from the book shelf and from the middle step to the gatehouse, and on up into the keep
      way([[27, 6, 16.5], [27, 9, 7.5]], 4.5, { skin: 'tin' }),
      way([[4.5, 6, 1.5], [12.75, 9, 3]], 4.5, { skin: 'tin' }),
      way([[18, 9, 6], [18, 12, -.75], [18, 12, -3]], 6, { skin: 'tin' }),
      // the helter-skelter: a slope that winds out of the yard and up to the top
      way([[-3, 12, -19.5], [-10.5, 14.5, -21], [-13.5, 17, -30], [-10.5, 20, -36], [-3, 20, -34.5]], 4.5, { skin: 'slide' }),
      // the long way round the river to the books, the banked train track, and the way out of the river
      way(TRAIN.pts, 4.5, { skin: 'plank' }),
      // the sock drawer's room, a crawl under the whole mountain with the marble hall in it, and a nook under the books
      hall(R(-39, -30, -30, -21), 6, 4.5, { skin: 'drawer' }),
      tunnel([[-33, 6, -25.5], [-24, 6, -25.5]], 4.5, 3.6, { skin: 'drawer' }),
      tunnel([[-15, 0, -9], [-6, 0, -9], [6, 0, -10.5], [33, 0, -10.5]], 4.5, 3.6, { skin: 'tin' }),
      hall(R(12, -18, 27, -4.5), 0, 6, { skin: 'leather' }),
      tunnel([[7.5, -5, 21], [18, -5, 21]], 4.5, 3.6, { skin: 'plank' }),
      // a hole under the helter-skelter into the pocket behind the yard
      tunnel([[-7.5, 0, -27], [-18, 0, -27]], 4.5, 3.6, { skin: 'slide' })
    ]
  };
  const pieces = [
    // the soldier bridge over the marble river (s0 to s1)
    Br([-10.2, 0, 7], [-6.2, 3, 19.6], 3, { skin: 'soldier' }), O(-5.2, 3, 22, 3.2, { skin: 'drum' }), Br([-2.6, 3, 22.2], [8.8, 6, 22.4], 3, { skin: 'soldier' }),
    // the clockwork drawbridge, down in the river until a crank is wound
    Ra([-10.8, 0, 33], [8.8, 6, 27.1], 3, { skin: 'tin', when: { flag: 'wound', not: true, to: [0, -16, 0], secs: 3 } }),
    // up without stairs: block faces, ladders, a jack spring and a pop-up in the river
    Climb([-4.5, 3], [1.5, 3], 0, 6, 0, 'cloth'), Climb([-10.5, 27], [-10.5, 23], -5, 0, PI / 2, 'cloth'),
    Lad(-9, 3, 0, 6, 0, { style: 'ladder' }),
    { k: 'pad', kind: 'spring', x: -22, y: 0, z: -9, to: [-10, 6, -.5], h: 4 },
    { k: 'pad', kind: 'mushroom', x: 3, y: -5, z: 14, to: [13, 6, 18], h: 4 },
    Climb([-1.5, -25.5], [6, -25.5], 12, 20, 0, 'cloth'),
    Climb([-19.5, -23.25], [-19.5, -27.75], 0, 6, PI / 2, 'cloth'),
    Lad(-23.25, -21, 0, 6, 0, { style: 'ladder' }),
    Climb([-25.5, -27.9], [-25.5, -29.9], 6, 12, PI / 2, 'cloth'),
    // the flap the sock drawer lets down to the middle step
    Pa([[-20.4, 6, -22.5], [-15.5, 6, -13], [-14.5, 6, -8], [-12.4, 6, -8]], 3, { skin: 'slide', when: { flag: 'flap', on: true }, shortcut: true }),
    // lines: the top to the keyhole, the keyhole home, and the top to the sock drawer
    Zip([9, 20, -27], [33.5, 16, 1.5], { speed: 12 }),
    Zip([32, 16, 6], [-30, 0, 37], { shortcut: true, speed: 14 }),
    Zip([-3, 12, -14.6], [-21, 6, -23], { shortcut: true }),
    // the music box room on the middle step, and the tea party behind a door two goblins (or a patient one) open
    Rm(-8, 6, -8, 10, 10, { skin: 'musicbox', h: 4, doors: [{ side: 's', at: -3, w: 3 }, { side: 's', at: 3, w: 3 }, { side: 'e', w: 3 }, { side: 'w', w: 3 }] }),
    Rm(30.5, 6, 24, 8, 8, { skin: 'drawer', h: 3.6, walls: 'nesw', doors: [{ side: 'w', w: 3, h: 2.6, when: { flag: 'tea' } }] }),
    // the wind-up train (it runs only while wound) and its chimney
    D(TRAIN.pts[0][0], .3, TRAIN.pts[0][2], 4, 3, { id: 'train', skin: 'engine', thick: .3, route: shifted(0, .3, 0), run: 'wound' }),
    { k: 'block', x: TRAIN.pts[0][0] + 1.3, z: TRAIN.pts[0][2] - 1.2, w: .6, d: .6, y0: .3, y1: 1.6, skin: 'funnel', route: shifted(1.3, 1.6, -1.2), run: 'wound' },
    { k: 'block', x: TRAIN.pts[0][0] - 1.4, z: TRAIN.pts[0][2] - 1.2, w: .9, d: .5, y0: .3, y1: 1.1, skin: 'engine', route: shifted(-1.4, 1.1, -1.2), run: 'wound' },
    // things that block
    Solid(-30, 6.2, 3.4, 3.4, 0, 4.4),
    ...CITY.filter((q, i) => i !== 2).map(([x, z, s]) => Solid(x, z, s + .1, s + .1, 0, s)),
    ...blocks(1, 1.8, [[-27.4, 0, 6.2], [-18, 0, 14.4]]), Solid(31, 22.5, 2.3, 2.3, 6, 7), Solid(2, -43.4, 8.4, 6.8, 20, 28),
    Solid(30, -36, 6, 6, 0, 16), Solid(36, -16, 3, 5, 0, 5), Solid(-35, -27, 3, 2.4, 12, 17), Solid(-39, -20.6, 2.4, 2.4, 12, 14.4),
    ...[[-41.6, 29.6, 2.6], [-41.6, 36.4, 2.2], [-12, -36, 3.4], [-24, -36, 3], [20, -34, 3.6], [40, 24, 3], [39.5, 36, 2.6]].map(([x, z, s]) => Solid(x, z, s, s, 0, s)),
    ...[[-14, -20], [-30, -40], [18, -42], [42, -32], [-41, -4], [24, 40], [-40, 18]].map(([x, z]) => Solid(x, z, 2.4, 2.4, 0, 2.6))
  ];
  return {
    name: 'The Toybox', line: 'Somebody never put these away.', feel: 'wacky',
    theme: { sky: ['#2a3a7a', '#ffd8a8'], fog: [58, 150], sun: '#ffe0b0', light: [.74, .66, .62], air: ['#ffffff', '#ffd23d'], abyss: { type: 'dark', colors: ['#1a1024', '#2a1830', '#6a4a6a'] } },
    floorY: -18, palette: { top: '#d09a60', side: '#8a5430', under: '#4a2a1a', trim: '#ffd23d', pattern: 'wood' },
    skins: {
      boards: { top: '#b88450', side: '#8a5430', under: '#4a2a1a', trim: '#e0b070', pattern: 'wood' },
      cube: { top: '#c8503a', side: '#c8503a', under: '#6a2a1a', trim: '#f4e4c0', pattern: 'wood' }, band1: { top: '#3a78c8', side: '#3a78c8', under: '#1a3a6a', trim: '#f4e4c0', pattern: 'wood' },
      band2: { top: '#e0a82a', side: '#e0a82a', under: '#7a5a10', trim: '#f4e4c0', pattern: 'wood' }, band3: { top: '#3aa060', side: '#3aa060', under: '#1a5a30', trim: '#f4e4c0', pattern: 'wood' },
      rug: { top: '#d8705a', side: '#8a3a30', under: '#4a1a1a', trim: '#f4e4c0', pattern: 'cloth' }, mat: { top: '#6aa86a', side: '#8a5430', under: '#4a2a1a', trim: '#f4e4c0', pattern: 'cloth' },
      shelf: { top: '#b87844', side: '#7a4a28', under: '#3a2214', trim: '#f0c860', pattern: 'wood' }, leather: { top: '#4a78c8', side: '#2a4a8a', under: '#1a2a5a', trim: '#ffd860', pattern: 'cloth' },
      jack: { top: '#e8b82a', side: '#a87818', under: '#5a3a10', trim: '#e04a3a', pattern: 'wood' }, drawer: { top: '#c89060', side: '#a86a3a', under: '#5a3418', trim: '#ffd860', pattern: 'wood', roof: '#e04a3a' },
      musicbox: { top: '#e8a0c8', side: '#c84a8a', under: '#6a2048', trim: '#ffd860', pattern: 'wood' }, plank: { top: '#e0b070', side: '#9a6434', under: '#5a3418', trim: '#3a7ae0', pattern: 'wood' },
      soldier: { top: '#6ab85a', side: '#3a7a3a', under: '#1a4a20', trim: '#a8e08a', pattern: 'stone' }, tin: { top: '#8ab8e8', side: '#4a78b8', under: '#2a4a7a', trim: '#e8e8f4', pattern: 'metal' },
      drum: { top: '#f4e4c0', side: '#e04a3a', under: '#8a2a20', trim: '#ffd860', pattern: 'cloth' },
      slide: { top: '#f8e070', side: '#e04a3a', under: '#8a2a20', trim: '#ffffff', pattern: 'metal' },
      engine: { top: '#e04a3a', side: '#2a2a3a', under: '#1a1a24', trim: '#ffd860', pattern: 'metal' }, funnel: { top: '#1a1a24', side: '#2a2a3a', under: '#1a1a24', trim: '#ffd860', pattern: 'metal' }
    },
    land, pieces,
    start: [-34, 0, 34.4], exit: [36, 16, 1.5], hazard: null, cast: 'toybox',
    flags: ['wound', 'flap', 'tea'],
    switches: [
      { flag: 'wound', k: 'crank', at: [-37.4, 0, 31], mode: 'timed', secs: 26 }, { flag: 'wound', k: 'crank', at: [-11.2, 6, -11], mode: 'timed', secs: 20 },
      { flag: 'wound', k: 'crank', at: [11, 6, 28.6], mode: 'timed', secs: 26 }, { flag: 'wound', k: 'crank', at: [13, 12, -5], mode: 'timed', secs: 20 },
      { flag: 'flap', k: 'lever', at: [-37.4, 6, -22.6], mode: 'once' }, { flag: 'tea', k: 'plate', at: [24.4, 6, 24], mode: 'once', need: 2 }
    ],
    sites, graph: 'a|b > c > top', terraces: terracesOf(sites),
    marks: marksFrom(sites, [-34, 0, 38.2, PI], [36, 16, -.6, 0]),
    gates: [{ id: 'g1', x: 18, y: 12, z: -.75, w: 6, yaw: 0, needs: ['a', 'b'], any: true }, { id: 'g2', x: 9.75, y: 12, z: -18, w: 6, yaw: PI / 2, needs: ['c'] }],
    mechanic: { id: 'windup', family: 'timed by player' },
    props: ['alphabet blocks', 'spinning top', 'toy soldiers', 'pull-along horse', 'paper-boat tub'],
    checkpoints: [[-34, 0, 34], [-19, 0, 6], [18, 6, 24], [20, 12, -11], [-8, 6, -8], [2, 20, -29], [-34, 6, -26], [36, 16, 3], [-6, -5, 28]],
    secrets: [[-36.6, 6, -28.4], [16.5, -5, 21], [32.4, 6, 25.6]],
    chests: [[-40, 12, -30.6], [24, 0, -15], [3, -5, 31], [-7.6, 0, -31]],
    nooks: [[-36.6, 6, -28.4], [16.5, -5, 21], [24, 0, -15], [3, -5, 31], [32.4, 6, 25.6], [-7.6, 0, -31], [-40, 12, -30.6]],
    find: { id: 'claw', name: 'The Claw Machine', at: [-26.4, 0, 6.2], r: 2, v: 'HOLD', p: { pads: [{ x: -26.4, y: 0, z: 4.6 }, { x: -26.4, y: 0, z: 8 }], label: 'Work both claw buttons' } },
    zones: [
      { x: 18, y: 9, z: 4, r: 7, h: 5, pitch: .8, dist: 8.6 }, { x: 2, y: 12, z: -20, r: 7, h: 5, pitch: .8, dist: 8.4 },
      { x: 0, y: -5, z: 22, r: 9, h: 3, pitch: .86, dist: 8 }, vista(-34.6, 0, 29.6),
      { x: 8, y: 0, z: -10.5, w: 44, d: 6, h: 3, pitch: .5, dist: 5 }, { x: 19.5, y: 0, z: -11, w: 16, d: 15, h: 5, pitch: .55, dist: 6, fog: { near: 10, far: 40, color: '#2a1c4a' } }
    ],
    volumes: [{ k: 'dark', x: 8, y: -.5, z: -11, w: 44, d: 15, h: 6.6, ambient: .42 }],
    lights: [{ at: [-10, 2.4, -9], r: 6 }, { at: [-1, 2.4, -10], r: 6 }, { at: [8, 2.4, -10.5], r: 6 }, { at: [16, 3.4, -13], r: 8 }, { at: [23, 3.4, -9], r: 8 }, { at: [29, 2.4, -10.5], r: 6 }],
    lantern: [3.4, 7.5],
    arrive: { style: 'walk', name: 'The toy chest lid', prop: noProp },
    leave: { style: 'walk', name: 'The Keyhole', hint: 'Walk to the keyhole', prop: noProp },
    art: a => {
      toyboxArt(a);
      // the marble hall under the keep: glowing marbles, heaped
      for (let i = 0; i < 70; i++) { const x = 12.5 + a.R() * 14, z = -17.6 + a.R() * 12.6, edge = Math.abs(z + 10.5) > 3 && (x < 14.5 || x > 24.5 || z < -15.5 || z > -6.5); if (!edge) continue; const r = .16 + a.R() * .34, c = TOY[i % 6]; if (i % 2) a.glow(x, r, z, r * 1.6, r * 1.6, r * 1.6, c, .5, i, .5); else ball((...p) => a.box(...p), x, r * .8, z, r, c, 'metal'); }
      for (const [x, z] of [[14, -16.6], [25, -16.6], [25, -5.8], [14, -5.8]]) { drum((...p) => a.box(...p), x, z, 0, 1.6, .5, '#8a98b8', 'metal'); a.glow(x, 2.1, z, .9, .9, .9, TOY[(x + z + 40) % 6 | 0], .6, .78, .3); }
      a.sparkle(19.5, 3, -11, 5, TOY, 3, .2);
      // a wind-up robot keeps watch on top of the sock drawer
      a.box(-35, 13.1, -27, 1, 2.2, 1.2, '#8a98b8', 'metal'); a.box(-33.4, 13.1, -27, 1, 2.2, 1.2, '#8a98b8', 'metal'); a.box(-34.2, 15.2, -27, 3, 2.2, 2.2, '#e04a3a', 'metal'); a.box(-34.2, 17.2, -27, 2, 1.7, 1.8, '#c8d0e8', 'metal');
      for (const e of [-.45, .45]) a.glow(-34.2 + e, 17.3, -26.05, .42, .42, .1, '#8ae8ff'); a.box(-34.2, 18.4, -27, .14, .8, .14, '#c8c8d8', 'metal'); a.glow(-34.2, 19, -27, .4, .4, .4, '#ff5a5a');
      for (const e of [-1.9, 1.9]) a.box(-34.2 + e, 15, -27, .5, 2, .6, '#8a98b8', 'metal', 0, 0, e * .14);
      toyBlock(a, -39, 12, -20.6, 2.4, TOY[3], 'V', .3); toyBlock(a, -30, 12, -31.4, 1.6, TOY[2], 'W', -.4);
      for (let i = 0; i < 14; i++) a.box(-40.4 + (i % 7) * 2.2, 12.02 + i * .002, -24.6 + (i % 3) * 1.8, 1.3, .1, .5, TOY[i % 6], 'wood', 0, i * 1.3, 0);
      // night lights and marbles along the crawl under the mountain
      for (let i = 0; i < 10; i++) { const x = -10 + i * 4, z = -10 + (x < 2 ? 1 : -.5), side = i % 2 ? 1 : -1; for (let k = 0; k < 2; k++) a.glow(x, 2.3, z + side * 2.2, .7, .22, .08, TOY[i % 6 === 5 ? 2 : i % 6], 0, 0, k * PI / 2 + PI / 4); ball((...p) => a.box(...p), x + 1.4, .28, z - side * 1.7, .28, TOY[(i + 2) % 6], 'metal'); }
      // frames round the two mouths of the crawl
      for (const [x, nx] of [[-12, -1], [30, 1]]) { for (const e of [-1, 1]) a.box(x + nx * .25, 1.9, -9 + (x > 0 ? -1.5 : 0) + e * 2.55, .5, 3.8, .7, '#f4e4c0', 'wood'); a.box(x + nx * .25, 4, x > 0 ? -10.5 : -9, .5, .6, 5.8, '#ffd23d', 'wood'); }
    }
  };
})();

/* ===================================================================================================================
 * 15. THE SPIRE ABOVE THE STORM: a needle tower with roofs hung at different heights around it, joined round the
 * outside and through the core. The storm wind turns a quarter every eight seconds.
 * =================================================================================================================== */
const RED = ['#8a2c3a', '#a03844', '#74243a'], BLUE = ['#4a4480', '#564c8a', '#413c72'], GOLD = '#f4c458';
// little glowing things hung along the walls of every tunnel of a land map, so the way shows in the dark
function tunnelLights(a, land, cols, every = 4.6, size = .3) {
  let n = 0;
  for (const op of land.ops) {
    if (op.op !== 'cave' || !op.pts) continue;
    for (let i = 0; i + 1 < op.pts.length; i++) {
      const p = op.pts[i], q = op.pts[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz), nx = dz / L, nz = -dx / L, yaw = Math.atan2(dx, dz);
      for (let d = every * .5; d < L; d += every, n++) {
        const u = d / L, x = p[0] + dx * u, y = p[1] + (q[1] - p[1]) * u, z = p[2] + dz * u, side = n % 2 ? 1 : -1;
        for (let off = (op.w ?? 5) / 2 - .9; off < (op.w ?? 5) / 2 + 1.4; off += .25) {
          const g = a.ground(x + nx * side * off, z + nz * side * off, y + .8);
          if (Math.abs(g - y) < 1.3) continue;            // still in the passage
          const lx = x + nx * side * (off - .28), lz = z + nz * side * (off - .28), c = cols[n % cols.length];
          a.glow(lx, y + 2.2, lz, size, size * 1.3, size, c, 0, yaw + PI / 4, 0); a.box(lx, y + 2.2 + size * .8, lz, size * 1.4, .08, size * 1.4, '#6a5030', 'metal', 0, yaw + PI / 4, 0);
          break;
        }
      }
    }
  }
}
// a leaning chimney with pots
function chimney(a, x, y, z, lean, h = 3.4) {
  for (let i = 0; i < 4; i++) a.box(x + lean * i * .16, y + h / 8 + i * h / 4, z, 1.3 - i * .04, h / 4 + .04, 1.3 - i * .04, i % 2 ? '#8a3a40' : '#9a444a', 'brick', 0, 0, -lean * .12);
  a.box(x + lean * .66, y + h + .15, z, 1.6, .3, 1.6, '#564c8a', 'stone', 0, 0, -lean * .12);
  for (const e of [-.34, .34]) a.box(x + lean * .72 + e, y + h + .65, z, .42, .75, .42, '#c86a4a', 'clay', 0, .5, -lean * .1);
  a.smoke(x + lean * .72, y + h + 1.2, z, ['#8a80a8', '#a898b8'], 1.2);
}
function rainBarrel(a, x, y, z) {
  drum((...p) => a.box(...p), x, z, y, y + 1.3, .55, '#8a5a3a', 'wood'); for (const h of [.25, 1]) drum((...p) => a.box(...p), x, z, y + h, y + h + .14, .6, '#4a4658', 'metal', .26);
  a.glow(x, y + 1.32, z, .7, .03, .7, '#6ab8ff');
}
function ledger(a, x, y, z, yaw) {
  a.box(x, y + .35, z, 1.4, .7, 1.9, '#7a2a3a', 'cloth', 0, yaw, 0); a.box(x, y + .35, z, 1.28, .56, 1.98, '#f4e8c8', 'plain', 0, yaw, 0);
  a.box(x, y + .76, z, 1.46, .12, 1.96, '#7a2a3a', 'cloth', 0, yaw, 0); a.box(x, y + .84, z, .5, .04, .7, GOLD, 'metal', 0, yaw, 0);
  for (let i = 0; i < 5; i++) a.box(x + Math.cos(yaw) * (.8 + i * .24), y + .12, z - Math.sin(yaw) * (.8 + i * .24), .24, .14, .14, '#9a98a8', 'metal', 0, yaw + (i % 2) * .7, 0);
}
// the night-flower beds of the roof garden: x, z, w, d
const BEDS = [[-25.6, 9, 1.4, 4], [-25.6, 19.4, 1.4, 3.6], [-20, 20.8, 6, 1.2], [-13, 20.8, 4, 1.2]];
// each roof of the spire is a different roof: a night garden, a lightning yard, a ledger page, a vault dial, a compass
function spireFloors(a) {
  /* roof garden: moss, a lily pond and a wandering line of stepping stones */
  for (const [x, z, r] of [[-22.6, 10.2, 2], [-21, 11.6, 1.5], [-13, 9.6, 1.7], [-22, 18.4, 1.6], [-12, 12, 1.2], [-17.6, 19, 1.3]]) { blot(a, x, 6, z, r, '#4a7a6a', x < -17 ? .4 : .9); blot(a, x + .3, 6, z - .2, r * .55, '#6aa07a', 2); }
  blot(a, -14.6, 6, 16.6, 2.3, '#c8b8d8', 1); blot(a, -14.6, 6, 16.6, 1.95, '#2a6a9a', 2.6);
  for (const [x, z, r] of [[-15.4, 17.2, .45], [-13.8, 15.9, .38], [-14.2, 17.5, .3]]) { blot(a, x, 6, z, r, '#5ac88a', 4.4); lightUp(a, x, 6, z, .18, .18, '#ffb8e8', .7, 7); }
  lightUp(a, -14.2, 6, 16, 1, .1, '#c8f0ff', .4, 6);
  [[-24.6, 15.8], [-23, 14.7], [-21.3, 14.2], [-19.7, 13.4], [-18.6, 12], [-18.2, 10.4], [-18, 8.6], [-17.6, 15], [-17.2, 16.8], [-19, 17.4]].forEach(([x, z], i) => { blot(a, x, 6, z, .72, '#d8cce4', 3); flat(a, x - .15, 6, z - .1, .6, .14, '#9a8cb0', i, 5); });
  for (let i = 0; i < 46; i++) flat(a, -25 + a.R() * 14, 6, 8 + a.R() * 12.6, .18, .12, ['#c8a0ff', '#8ae8ff', '#ffd27a', '#ff9ac8'][i % 4], a.R() * 3, 6);
  /* rod terrace: scorch trees burnt into the slates, and the copper earth plate in the middle */
  const bolt = (x0, z0, x1, z1, n, w, k) => {
    let px = x0, pz = z0;
    for (let i = 1; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u + (i < n ? (a.R() - .5) * 1.7 : 0), z = z0 + (z1 - z0) * u + (i < n ? (a.R() - .5) * 1.7 : 0);
      stroke(a, px, pz, x, z, 14, w * (1 - u * .45), '#3a2440', k + i * .1); stroke(a, px, pz, x, z, 14, w * .28 * (1 - u * .5), '#a8e8ff', k + 3 + i * .1, true);
      if (i === 2) { const bx = x + (a.R() - .5) * 4.4, bz = z + (a.R() - .5) * 4.4; stroke(a, x, z, bx, bz, 14, w * .4, '#3a2440', k + .8); }
      px = x; pz = z;
    }
  };
  bolt(13, 9.6, 19, 15.2, 5, .8, 0); bolt(27, 9.6, 21.2, 15, 5, .8, .5); bolt(27, 22.4, 21, 17, 5, .8, 1); bolt(13.4, 21.8, 18.8, 17.2, 4, .6, 1.5);
  for (const [yaw, c, k] of [[0, '#c8804a', 8], [PI / 4, '#e0a060', 8.6]]) flat(a, 20, 14, 16, 3, 3, c, yaw, k, 'metal');
  blot(a, 20, 14, 16, .9, '#3a2440', 10); lightUp(a, 20, 14, 16, .6, .6, '#c8f0ff', PI / 4, 12);
  for (const [x, z] of [[18, 14], [22, 14], [18, 18], [22, 18]]) flat(a, x, 14, z, .4, .4, '#ffd860', PI / 4, 9, 'metal');
  /* bell loft: the page of the account book, with the stamp everyone dreads */
  panel(a, 16, 22, -18, 13, 12.6, '#f4e8c8', '#7a2a3a', .4);
  for (let z = -23.2; z <= -12; z += 1.25) flat(a, 16, 22, z, 12.6, .09, '#7a9ac8', 0, 2);
  for (const x of [11.6, 11.95, 20, 20.35]) flat(a, x, 22, -18, .1, 12.6, '#c84a5a', 0, 3);
  for (let i = 0; i < 8; i++) { const z = -22.6 + i * 1.25; for (let j = 0; j < 1 + (i * 5) % 4; j++) flat(a, 12.8 + j * .75, 22, z, .55, .28, '#3a3468', j % 2 ? .12 : -.1, 4); for (let j = 0; j < (i % 3) + 1; j++) flat(a, 20.9 + j * .45, 22, z, .16, .6, '#3a3468', .2, 4); }
  { const q = .28, c = Math.cos(q), n = Math.sin(q), at = (u, v) => [16 + u * c + v * n, -17.6 - u * n + v * c];
    for (const [u, v, w, d] of [[0, -1.5, 9.4, .28], [0, 1.5, 9.4, .28], [-4.6, 0, .28, 3.2], [4.6, 0, .28, 3.2]]) { const [x, z] = at(u, v); flat(a, x, 22, z, w, d, '#c8283a', q, 5); }
    floorWord(a, 'OVERDUE', 16, 22, -17.6, .31, '#c8283a', q, 6); }
  blot(a, 21, 22, -13, 1, '#2a2460', 5); for (const [dx, dz, r] of [[1.4, .5, .3], [.6, 1.3, .22], [-1.3, .7, .2]]) blot(a, 21 + dx, 22, -13 + dz, r, '#2a2460', 6);
  /* vault cap: the dial of the biggest lock in the sky */
  blot(a, -8, 34, -16, 5.4, '#8a6420', 0); blot(a, -8, 34, -16, 4.7, '#f4d488', 2);
  for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, r0 = i % 5 ? 4.9 : 4.2; stroke(a, -8 + Math.sin(t) * r0, -16 + Math.cos(t) * r0, -8 + Math.sin(t) * 5.7, -16 + Math.cos(t) * 5.7, 34, i % 5 ? .14 : .32, i % 5 ? '#4a3410' : '#2a2448', 4); }
  for (let k = 0; k < 3; k++) { const t = k * TAU / 3 + .5; stroke(a, -8, -16, -8 + Math.sin(t) * 3.7, -16 + Math.cos(t) * 3.7, 34, .6, '#a87820', 5 + k * .2); blot(a, -8 + Math.sin(t) * 3.7, 34, -16 + Math.cos(t) * 3.7, .55, '#2a6ae8', 7); }
  blot(a, -8, 34, -16.5, 1, '#1c1830', 8); flat(a, -8, 34, -15.2, .8, 1.5, '#1c1830', 0, 9); lightUp(a, -8, 34, -16.5, .45, .45, '#8ad8ff', PI / 4, 12);
  /* weathercock roof: a compass rose */
  blot(a, -26, 24, -4, 3.6, '#46608a', 0);
  for (let k = 0; k < 8; k++) { const t = k * PI / 4, r = k % 2 ? 2.3 : 3.4; for (let i = 0; i < 4; i++) { const u = (i + .5) / 4; flat(a, -26 + Math.sin(t) * r * u, 24, -4 + Math.cos(t) * r * u, (1 - u) * (k % 2 ? .5 : .9) + .14, r / 4 + .06, k % 2 ? '#8ad8ff' : '#f4c458', t, 3 + k * .1); } }
  blot(a, -26, 24, -4, .5, '#f4f0ff', 6);
  for (const [ch, x, z] of [['N', -26, -8.2], ['S', -26, .2], ['W', -30.2, -4], ['E', -21.8, -4]]) floorWord(a, ch, x, 24, z, .24, '#f4c458');
}
function spireArt(a) {
  const F = -16, sx = -8, sz = -16;
  spireFloors(a);
  // slit windows burning in the black rock of the needle
  for (let i = 0; i < 46; i++) {
    const t = i * 2.39996, y = 8 + (i * 7 % 24), d = { x: Math.sin(t), z: Math.cos(t) };
    for (let q = 15; q > 3; q -= .4) {
      const x = sx + d.x * q, z = sz + d.z * q;
      if (a.ground(x, z) < y + .9) continue;
      a.box(x + d.x * .42, y, z + d.z * .42, 1, 1.9, .2, '#0c0a18', 'stone', 0, t, 0);
      a.glow(x + d.x * .55, y - .1, z + d.z * .55, .34, 1.3, .06, i % 3 ? '#8ac8ff' : '#ffc86a', 0, t, 0);
      break;
    }
  }
  // lightning, frozen mid-strike, forking round the tower
  const fork = (ang, y0, r0) => {
    let x = sx + Math.sin(ang) * r0, z = sz + Math.cos(ang) * r0, y = y0;
    for (let i = 0; i < 5; i++) {
      const nx = x + Math.sin(ang) * (.4 + a.R()) + (a.R() - .5) * 3, nz = z + Math.cos(ang) * (.4 + a.R()) + (a.R() - .5) * 3, ny = y - 2.2 - a.R() * 2;
      const dx = nx - x, dy = ny - y, dz = nz - z, flat = Math.hypot(dx, dz), l = Math.hypot(flat, dy);
      a.glow((x + nx) / 2, (y + ny) / 2, (z + nz) / 2, .34 - i * .045, .34 - i * .045, l + .1, i % 2 ? '#c8e8ff' : '#f4fbff', -Math.atan2(dy, flat), Math.atan2(dx, dz), 0);
      if (i === 2) a.glow(nx + Math.sin(ang + 1) * 1.1, ny - .7, nz + Math.cos(ang + 1) * 1.1, .14, 2.2, .14, '#8ac8ff', .5, 0, .6);
      x = nx; y = ny; z = nz;
    }
  };
  fork(-2.3, 57, 3); fork(2.2, 54, 3); fork(.9, 52, 2.6); fork(-.9, 60, 2.4);
  // the blue vault door at the spire's tip, on its own needle behind the cap
  const vx = -1.6, vz = -22.6;
  for (let y = 30.4, i = 9; y < 44; y += 3.6, i++) a.box(vx, y + 1.8, vz, 2.2 - (i > 12 ? (i - 12) * .12 : 0), 3.65, 2.2 - (i > 12 ? (i - 12) * .12 : 0), i % 2 ? '#1c1830' : '#242040', 'brick', 0, (i % 2) * .1, 0);
  beam((...v) => a.box(...v), [sx, 27, sz], [-1.6, 30.6, -22.6], .9, '#4a4480', 'stone');
  // the door itself stands cornerwise on the cap, facing back over the way you came
  const dx = -3.7, dz = -20.9, q = -PI / 4, co = Math.cos(q), si = Math.sin(q), at = (u, v, o) => [dx + u * co + o * si, v, dz - u * si + o * co];
  a.box(...at(0, 38.6, -.3), 5.6, 9.4, .7, '#141028', 'stone', 0, q, 0); for (const e of [-1, 1]) { a.box(...at(e * 2.9, 38.6, -.1), .8, 9.4, 1.2, '#564c8a', 'brick', 0, q, 0); a.box(...at(e * 2.9, 43.6, -.1), 1.2, .7, 1.6, GOLD, 'metal', 0, q, 0); }
  a.box(...at(0, 44, -.3), 7.2, 1, 1.5, GOLD, 'metal', 0, q, 0); for (let i = 0; i < 4; i++) a.box(...at(0, 45 + i * 1.2, -.3), 5.6 - i * 1.45, 1.25, 1.3 - i * .18, i % 2 ? RED[1] : RED[0], 'roof', 0, q, 0);
  a.glow(...at(0, 38.2, .1), 4.4, 7.6, .1, '#2a6ae8', 0, q, 0); a.glow(...at(0, 42.2, .11), 3.1, 1.3, .1, '#2a6ae8', 0, q, 0); for (const e of [-1, 1]) a.glow(...at(e * 1.1, 38.2, .17), .2, 7.4, .06, '#8ad8ff', 0, q, 0);
  const wheel = a.group(...at(0, 38.4, .35), (b, l) => { for (let k = 0; k < 3; k++) { b.box(0, 0, k * .012, .3, 3, .22, GOLD, 'metal', 0, 0, k * PI / 3); for (const e of [-1, 1]) b.box(-Math.sin(k * PI / 3) * 1.5 * e, Math.cos(k * PI / 3) * 1.5 * e, .12, .5, .5, .34, '#ffd860', 'metal', 0, 0, k * PI / 3); } l.box(0, 0, .24, .6, .6, .08, '#c8f0ff', 'plain', 0, 0, PI / 4); });
  wheel.rotation.order = 'YXZ'; wheel.rotation.y = q; a.anim((dt, t) => { wheel.rotation.z = Math.sin(t * .4) * 1.4; });
  a.sparkle(...at(0, 40, .8), 2.4, ['#8ac8ff', '#c8f0ff'], 3, -.3);
  // glowing storm-crystals in the dark under the shoulders
  for (const [x, z, c, k] of [[11.4, 10, '#8ae8ff', 1.3], [20, 10, '#c8a0ff', 1], [20, 18.5, '#8ae8ff', 1.5], [11.5, 18.6, '#ff9ad8', 1], [15.5, 9.8, '#c8a0ff', .7], [-31, -11, '#8ae8ff', .9], [-23, -11.6, '#c8a0ff', .8], [-31, 0, '#ffd27a', .7], [-12, -6.4, '#8ae8ff', .8], [6.5, 4, '#c8a0ff', .7]]) {
    const y = a.ground(x, z, .5);
    if (y < -3 || y > 0) continue;
    for (let i = 0; i < 4; i++) { const t = i * 1.7 + x, rr = .1 + i * .15 * k, h = (1.5 - i * .26) * k; a.glow(x + Math.sin(t) * rr, y + h / 2, z + Math.cos(t) * rr, .22 * k, h, .22 * k, c, Math.sin(t) * .3, t, Math.cos(t) * .3); }
    a.box(x, y + .08, z, k, .16, k, '#3a3468', 'stone', 0, .4);
  }
  // a gold crown round the lip of the top
  for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, x = sx + Math.sin(t) * 6.3, z = sz + Math.cos(t) * 6.3; if (a.ground(x, z) < 33.9) continue; a.box(x, 33.4, z, 1.5, .5, .5, i % 2 ? '#48407a' : GOLD, i % 2 ? 'roof' : 'metal', 0, t, 0); }
  // fangs of rock standing round the edges of the four shoulders
  for (const [x, y, z, h] of [[-27, 6, 4, 2.6], [-9, 6, 4.5, 1.8], [-27.5, 6, 23, 1.6], [8.5, 14, 27.4, 2.4], [33.5, 14, 6.8, 3], [33.5, 14, 27.4, 1.8], [7.5, 22, -27, 2.8], [26, 22, -27.5, 2.2], [26, 22, -9, 3.2], [-32, 24, -9.5, 2.4], [-32, 24, 2, 1.6], [-41, 0, 28, 1.8]]) {
    for (let k = 0; k < 3; k++) a.box(x + k * .1, y + h * (.16 + k * .3), z, 1.3 - k * .4, h * .36, 1.2 - k * .34, k % 2 ? '#4a4480' : '#3a3468', 'stone', 0, x + k * .5, k * .09);
  }
  // lamps along the winding ways, so the climb reads from below
  for (const [x, z] of [[-30, 23], [-22, -2.6], [-1.5, 21], [13, 3.5], [9, -26.5], [-3, -34], [-14, -27], [-21, -24.5]]) { const y = a.ground(x, z); if (y > -10) lamp(a, x, y + 2.2, z, '#ffd27a', .7, 2.2); }
  /* storm jetty: a plank jetty with a bell rope and lamps */
  for (let i = 0; i < 6; i++) a.box(-39.6, .2 + i * .02, 30.5 + i * 1.5, .3, 1.2, .3, '#6a4424', 'wood');
  lamp(a, -38.2, 2.8, 38.4, '#ffd27a', 1.1, 2.8); lamp(a, -29.8, 2.8, 38.4, '#ffd27a', 1.1, 2.8);
  // the cold umbrella stand
  drum((...p) => a.box(...p), -39.9, 29.8, -.4, 1.1, .5, '#3a3448', 'metal'); for (let i = 0; i < 4; i++) { const t = i * 1.6; a.box(-39.9 + Math.sin(t) * .3, 2, 29.8 + Math.cos(t) * .3, .1, 2.4, .1, '#2a2438', 'metal', Math.cos(t) * .28, 0, -Math.sin(t) * .28); a.box(-39.9 + Math.sin(t) * .62, 2.6, 29.8 + Math.cos(t) * .62, .34, 1.3, .34, RED[i % 3], 'cloth', Math.cos(t) * .28, 0, -Math.sin(t) * .28); }
  /* roof garden: beds of night flowers round the edge, a leaning chimney */
  for (const [x, z, w, d] of BEDS) {
    a.box(x, 6.28, z, w, .56, d, '#6a4424', 'wood'); a.box(x, 6.6, z, w * .86, .12, d * .9, '#2a2030', 'crack');
    for (let i = 0; i < Math.round((w + d) * 1.6); i++) { const px = x + (a.R() - .5) * w * .7, pz = z + (a.R() - .5) * d * .8; a.box(px, 7, pz, .1, .7, .1, '#4a8a5a', 'leaf'); a.glow(px, 7.42, pz, .26, .18, .26, ['#c8a0ff', '#8ae8ff', '#ffd27a'][i % 3], 0, i, 0); }
  }
  chimney(a, -24.8, 6, 20, 1); chimney(a, -28.6, 6, 3.4, -1, 2.8); rainBarrel(a, -7.2, 6, 3.4);
  /* rod terrace: the three lightning rods */
  for (const [x, z, h] of [[9.6, 9.2, 8], [32.8, 9.2, 9.5], [32.8, 26, 11]]) {
    a.box(x, 14.3, z, .9, .6, .9, '#564c8a', 'stone'); a.box(x, 14 + h / 2, z, .22, h, .22, '#c8c8e0', 'metal');
    for (let i = 1; i < 4; i++) a.box(x, 14 + h * i / 4, z, .7 - i * .1, .12, .7 - i * .1, GOLD, 'metal', 0, .78, 0);
    a.glow(x, 14.2 + h, z, .5, .5, .5, '#e8f8ff', .6, .78, 0); a.sparkle(x, 14.4 + h, z, .7, ['#c8e8ff', '#ffffff'], 1.5, .3);
  }
  rainBarrel(a, 9, 14, 24); chimney(a, 33, 14, 17, -1, 2.6);
  // the perch in the middle of the lightning beam
  a.box(1, -3, 33, .7, 25, .7, '#5a5880', 'metal'); for (let y = -10; y < 9; y += 3.4) a.box(1, y, 33, 1.3, .3, 1.3, GOLD, 'metal', 0, .78, 0);
  a.glow(1, 9.1, 33, 2.8, .12, 2.8, '#8ad8ff', 0, .78, 0); a.box(1, 12.4, 35.4, .14, 4.8, .14, '#c8c8e0', 'metal'); a.glow(1, 15, 35.4, .42, .42, .42, '#e8f8ff', .6, .78, 0);
  /* bell loft: the ledger office and the storm bell on a timber frame at the back */
  for (const x of [13, 23]) { a.box(x, 26.6, -25.2, .7, 9.2, .7, '#6a4424', 'wood'); a.box(x, 22.3, -25.2, 1.4, .6, 1.4, '#564c8a', 'stone'); }
  a.box(18, 31.4, -25.2, 11.4, .8, .9, '#6a4424', 'wood'); for (let i = 0; i < 3; i++) a.box(18, 32.2 + i * .8, -25.2, 12 - i * 3.4, .85, 2.6 - i * .5, i % 2 ? RED[1] : RED[0], 'roof');
  const bell = a.group(18, 31, -25.2, (b, l) => { b.box(0, -.4, 0, .5, .8, .5, '#8a6a30', 'metal'); b.box(0, -1.3, 0, 1.8, 1.1, 1.8, '#d8a83a', 'metal'); b.box(0, -2.3, 0, 2.5, 1, 2.5, '#e0b048', 'metal'); b.box(0, -2.95, 0, 3.2, .4, 3.2, '#c89830', 'metal'); l.box(0, -3.45, 0, .5, .6, .5, '#fff2a8'); });
  a.anim((dt, t) => { bell.rotation.z = Math.sin(t * 1.2) * .1; });
  for (let i = 0; i < 4; i++) { ledger(a, 23.2, 22 + (i % 2) * .85, -22 + Math.floor(i / 2) * 2.4, .2 - i * .15); }
  ledger(a, 8, 22, -13, 1.3);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { a.box(23.9, 22.5 + y, -15.6 + x * 1.25, .9, .94, 1.2, y % 2 ? '#8a5a3a' : '#7a4a30', 'wood'); a.box(23.4, 22.55 + y, -15.6 + x * 1.25, .08, .14, .5, GOLD, 'metal'); }
  a.box(23.8, 25.7, -14.35, 1.4, .3, 4.2, '#48407a', 'roof');
  /* the weathercock roof */
  a.box(-30.4, 27.5, -8.4, .22, 7, .22, '#3a3448', 'metal'); for (let k = 0; k < 4; k++) { const t = k * PI / 2; a.box(-30.4 + Math.sin(t) * .8, 29, -8.4 + Math.cos(t) * .8, .1, .1, 1.6, GOLD, 'metal', 0, t, 0); }
  const cock = a.group(-30.4, 31.4, -8.4, (b, l) => { b.box(0, 0, 0, .12, .5, 2.6, GOLD, 'metal'); b.box(0, .5, .1, .14, .8, 1.3, GOLD, 'metal'); b.box(0, 1.1, -.5, .14, .7, .5, GOLD, 'metal'); b.box(0, 1.55, -.5, .14, .24, .4, '#e8483a'); b.box(0, 1.05, -.95, .12, .14, .4, '#ffb347'); b.box(0, .9, .95, .12, 1.1, .4, GOLD, 'metal', .5, 0, 0); l.box(0, 1.2, -.72, .18, .12, .12, '#8ae8ff'); });
  a.anim((dt, t) => { cock.rotation.y = Math.floor(t / 8) * PI / 2 + Math.min(1, (t % 8) / 1.2) * PI / 2 + Math.sin(t * 3) * .05; });
  rainBarrel(a, -22, 24, -8);
  /* gutter den: drainpipes and a nest of lost things */
  for (const [x, z] of [[-31, 1], [-23, -10]]) { a.box(x, 0, z, .6, 6, .6, '#6a8a98', 'metal'); for (let y = -2; y < 3; y += 2) a.box(x, y, z, .85, .2, .85, '#4a6a78', 'metal'); a.drip(x, .4, z + .5, '#8ac8ff'); }
  a.box(-30.4, -1.75, -9.4, 1.8, .5, 1.4, '#8a6a40', 'bark', 0, .4, 0); a.glow(-30.7, -1.35, -9.5, .3, .3, .3, '#ffe27a', .6, .6, 0);
  /* spire core: a little domed room with filing drawers on its gable */
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { a.box(-1.4 + x * 1.4, 18.9 + y * .9, 12.35, 1.3, .84, .5, y % 2 ? '#8a5a3a' : '#9a6a44', 'wood'); a.box(-1.4 + x * 1.4, 18.95 + y * .9, 12.65, .5, .12, .08, GOLD, 'metal'); }
  a.box(0, 21.9, 12.2, 5, .4, 1.2, RED[1], 'roof'); lamp(a, 3.2, 20.4, 12.6, '#ffd27a', .9, 0);
  /* wind-bent prayer flags, great kites and the storm below */
  const flags = (p, q, sag) => {
    beam((...v) => a.box(...v), p, q, .08, '#c8b8a0', 'cloth', sag, 12);
    for (let i = 1; i < 12; i++) { const u = i / 12; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * sag - .55, p[2] + (q[2] - p[2]) * u, .8, .95, .07, ['#ff6a5a', '#ffd23d', '#6ae0a0', '#6ab4ff', '#f4f0ff'][i % 5], 'cloth', 0, Math.atan2(q[0] - p[0], q[2] - p[2]) + PI / 2, 0); }
  };
  flags([-3, 50, -22], [40, 30, -34], 3); flags([-12, 52, -18], [-44, 32, -30], 3); flags([-2.4, 46, -22], [26, 24, 30], 5);
  const kites = [[-40, 36, 14, '#ff6a5a'], [34, 40, 2, '#ffd23d'], [6, 44, 28, '#6ae0c0']].map(([x, y, z, c]) => a.group(x, y, z, b => {
    for (let k = 0; k < 4; k++) { const w = [1, 2.4, 1.6, .7][k]; b.box(0, 1.5 - k, 0, w, 1.02, .12, k % 2 ? c : '#fff0d8', 'cloth'); }
    b.box(0, 0, .09, .14, 4, .06, '#6a4424', 'wood'); for (let k = 1; k < 9; k++) b.box(Math.sin(k) * .5, -1.9 - k * .55, 0, k % 2 ? .5 : .12, .3, .1, k % 2 ? c : '#e8dcb0', 'cloth', 0, 0, k);
  }));
  a.anim((dt, t) => kites.forEach((k, i) => { const o = [[-40, 36, 14], [34, 40, 2], [6, 44, 28]][i]; k.position.set(o[0] + Math.sin(t * .5 + i * 2) * 2.2, o[1] + Math.sin(t * .8 + i) * 1.4, o[2] + Math.cos(t * .4 + i) * 1.2); k.rotation.z = Math.sin(t * .9 + i * 3) * .3; }));
  const cloud = (x, y, z, s, c1, c2) => { for (let k = 0; k < 5; k++) { const r = s * (k ? a.rr(.45, .72) : 1), dx = k ? (k < 3 ? -1 : 1) * a.rr(.6, 1.2) * s : 0, dz = k ? (k % 2 ? -1 : 1) * a.rr(.2, .6) * s : 0, t = a.rr(-.3, .3); a.glow(x + dx, y - k * .04, z + dz, r * 1.7, r * .5, r * 1.5, c1, 0, t, 0); a.glow(x + dx, y + r * .34 - k * .02, z + dz, r * 1.3, r * .3, r * 1.15, c2, 0, t + .7, 0); } };
  for (const [x, y, z, s] of [[-30, -11, 8, 5.4], [32, -10, 32, 5], [-12, -12, -40, 5], [40, -11, -6, 4.6], [8, -12, 2, 4], [-40, -10, -36, 4.6]]) cloud(x, y, z, s, '#2e2a54', '#5c4c80');
  for (const [x, y, z, s] of [[-66, 12, -60, 7], [60, 22, -68, 8], [68, 4, 10, 6], [-66, 0, 24, 6]]) cloud(x, y, z, s, '#4a3c70', '#7a5c8c');
  const bolts = [[-22, -7, 0], [28, -6, 26], [6, -8, -34], [36, -7, -14]].map(([x, y, z]) => a.group(x, y, z, (b, l) => { [[0, 0, .5], [.6, -1.6, -.6], [-.1, -3, .5]].forEach(([u, v, r]) => l.box(u, v, 0, .34, 2, .34, '#e8f4ff', 'plain', 0, 0, r)); }));
  a.anim((dt, t) => bolts.forEach((g, i) => { g.visible = Math.sin(t * 1.3 + i * 1.9) > .94 || Math.sin(t * 2.3 + i * 4) > .975; }));
  // the heron's lost glasses, glinting on the wind ledge
  for (const e of [-.42, .42]) { a.box(29 + e, 14.18, -2, .66, .08, .66, GOLD, 'metal'); a.glow(29 + e, 14.23, -2, .46, .03, .46, '#bfeaff'); } a.box(29, 14.2, -2, .28, .08, .1, GOLD, 'metal');
}
const sky_spire = (() => {
  const sites = {
    a: S(-18, 6, 14, 14, 12), b: S(20, 14, 16, 14, 13), c: S(16, 22, -18, 14, 13), top: S(-8, 34, -16, 6, 6), lm: S(-8, 34, -19, 4, 3),
    hide: S(-28.5, -2, -8.5, 5, 5), npc: S(-31, 0, 32), s0: S(-28, 24, -8.6), s1: S(-12.4, 34, -20.4)
  };
  const gust = o => ({ k: 'wind', cycle: { period: 8, turns: 4 }, ...o });
  // one bare needle of black rock and its four shoulders; everything else is cloud
  const land = {
    cell: 1.5, box: [-45, -45, 45, 45], base: -10, y: null, seed: 15, skin: 'ledge', rock: 'needle',
    bands: [{ above: 9.9, skin: 'needle2' }, { above: 19.9, skin: 'needle' }, { above: 29, skin: 'needle2' }],
    ops: [
      // the needle: sheer tiers of crag from the cloud to the tip
      ...[[13, -4], [11.5, 8], [10, 18], [8.8, 25], [7.8, 30]].map(([rr, y], i) => ({ op: 'raise', shape: Cir(-8 + (i % 2 ? .8 : -.6), -16 + (i % 3 - 1) * .8, rr, .55), y })),
      { op: 'paint', shape: Cir(-8, -16, 16), walk: false },
      // ragged ledges of black rock skirting every shoulder, so none of them reads as a box
      ...[[-42, 27, -27, 42, 0], [-30, 1.5, -6, 25.5, 6], [7.5, 6, 34.5, 28.5, 14], [6, -28.5, 27, -7.5, 22], [-33, -10.5, -19.5, 3, 24]].flatMap(([x0, z0, x1, z1, y]) => [[2.2, 4.5]].map(([out_, drop]) => ({ op: 'raise', shape: { rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + out_ * 2, z1 - z0 + out_ * 2], rough: 1 }, y: y - drop }))),
      { op: 'paint', shape: R(-45, -45, 45, 45), walk: false },
      // the four shoulders, the jetty, the saddle at the needle's foot and the rock over the den
      lv(-42, 27, -27, 42, 0), lv(-30, 1.5, -6, 25.5, 6), lv(-19.5, -6, -12, 1.5, -2), lv(7.5, 6, 34.5, 28.5, 14), lv(-4.5, 1.5, 9, 16.5, 14), lv(6, -28.5, 27, -7.5, 22),
      lv(-39, -12, -31.5, 0, 8), lv(-33, -10.5, -19.5, 3, 24),
      { op: 'level', shape: Cir(-8, -16, 6.6), y: 34 },
      // the winding ways: up from the jetty, round the low side to the den, up the saddle, up to the bell loft
      way([[-34, 0, 28], [-34, 3, 19.5], [-27, 6, 16.5]], 4.5),
      way([[-40, 0, 28.5], [-41, -2, 18], [-41, -2, -7], [-39, -2, -8]], 4.5),
      way([[-19.5, -2, -6], [-14, -2, -4], [-6, -2, -2], [1.5, -2, -2]], 4.5), lv(-6, -3, 0, 1.5, -2),
      way([[-9, 6, 21], [-1.5, 9.5, 23], [5, 12.5, 21], [5, 14, 15]], 4.5),
      // two ways up that meet on a landing below the bell loft's gate
      way([[21, 14, 10], [21, 17, 4], [18, 20, -2]], 4.5, { skin: 'path' }), way([[6, 14, 7], [9, 16.5, 1.5], [15, 20, -2.5]], 4.5, { skin: 'path' }),
      lv(12, -6, 22.5, -1.5, 20),
      way([[16.5, 20, -5], [16.5, 22, -9], [16.5, 22, -12]], 4.5, { skin: 'path' }), tint(R(12, -6, 22.5, -1.5), 'path', { y: 20 }),
      // a low ledge tucked under the lightning perch
      way([[-28, 0, 40], [-14, 1, 40.5], [-3, 2, 35]], 4.5), lv(-3, 30, 4.5, 37.5, 2),
      // round the back of the needle from the bell loft to the tip
      way([[9, 22, -25.5], [5, 24.5, -29.5], [-3, 28.5, -33], [-11, 32, -30.5], [-10, 34, -20]], 4.5, { skin: 'path' }),
      // the blade of rock from the tip down to the weathercock: the one thin way
      way([[-10, 34, -19], [-14, 34, -21.5], [-20.5, 31, -22.5], [-26, 28.5, -20], [-28.5, 26, -15], [-28.5, 24, -10]], 3.8, { skin: 'blade' }),
      tint(R(-42, 27, -27, 42), 'slate', { y: 0 }), tint(R(-30, 1.5, -6, 25.5), 'tiles', { y: 6 }), tint(R(7.5, 6, 34.5, 28.5), 'tiles', { y: 14 }),
      tint(R(-4.5, 1.5, 9, 16.5), 'slate', { y: 14 }), tint(R(6, -28.5, 27, -7.5), 'ledger', { y: 22 }), tint(R(-33, -10.5, -19.5, 3), 'slate', { y: 24 }),
      tint(Cir(-8, -16, 6.6), 'gilt', { y: 34 }),
      // the gutter den inside the west rock, its two doors, and the long dark under the saddle with a nest at its end
      hall(R(-31.5, -10.5, -22.5, 1.5), -2, 4.5, { skin: 'den' }),
      tunnel([[-40.5, -2, -7.5], [-30, -2, -6]], 4.5, 3.8, { skin: 'den' }),
      tunnel([[-24, -2, -6], [-18, -2, -6]], 4.5, 3.8, { skin: 'den' }),
      tunnel([[1.5, -2, -1.5], [4.5, -2, 7.5], [12, -2, 13.5]], 5.5, 5, { skin: 'den' }),
      hall(R(7.5, 9, 22.5, 22.5), -2, 6, { skin: 'den' })
    ]
  };
  const pieces = [
    // updrafts: storm gusts that throw you up a shoulder on the beat
    { k: 'pad', kind: 'gust', x: -10.5, y: 6, z: 9, to: [-1.5, 14, 11], h: 4, every: 4 },
    { k: 'pad', kind: 'gust', x: -34, y: 0, z: 38, to: [-22, 6, 20], h: 4, every: 5 },
    // rock climbs: up the saddle out of the dark, and the short way up the jetty's side
    Climb([-1.5, 1.5], [-4.5, 1.5], -2, 14, PI, 'cloth'),
    Climb([-13.5, 1.5], [-18, 1.5], -2, 6, PI, 'rock'),
    // the lightning-rod beams between the garden and the rod terrace
    Br([-6.3, 6, 24.4], [-.9, 10.5, 32.2], 2.4, { skin: 'rod' }), O(1, 10.5, 33, 2.4, { skin: 'rod' }), Br([3.1, 10.5, 32.4], [7.4, 14, 27.4], 2.4, { skin: 'rod' }),
    // ropes: home from the rod terrace, home from the weathercock, and down the west face to the garden
    Zip([7.7, 14, 20], [-33, 0, 40], { shortcut: true }),
    Zip([-20.5, 24, 2], [-18, 6, 21], { shortcut: true }),
    // the dumb-waiter from the rod terrace up to the bell ledge
    { k: 'lift', x: 29.5, y: 14, z: 24, w: 3.4, d: 3.4, to: [7.5, 8, 7], speed: 3.4, mode: 'call', skin: 'gilt', shortcut: true },
    D(37, 22, 33, 5, 5, { skin: 'rod' }),
    // the wind ledge: only a tail wind carries a hop this far
    D(29, 14, 4.9, 3, 2.4, { skin: 'rod', open: true }), D(29, 14, -1.2, 4, 3.6, { skin: 'ledger', open: true }),
    // the spire core's little domed room and the den's attic behind a door two goblins open
    Rm(0, 14, 9, 7.6, 7.6, { skin: 'ledger', h: 4, roof: 'dome', doors: [{ side: 'n', w: 3 }, { side: 'e', w: 3 }, { side: 's', w: 3 }] }),
    { k: 'wall', a: [-31.8, -2, -2], b: [-22.2, -2, -2], h: 3.6, skin: 'den', doors: [{ at: 4.8, w: 2.6, h: 2.6, when: { flag: 'attic' } }] },
    // things that block
    ...BEDS.map(([x, z, w, d]) => Solid(x, z, w, d, 6, 6.8)),
    ...blocks(1.1, .8, [[9.6, 14, 9.2], [32.8, 14, 9.2], [32.8, 14, 26]]), Solid(8, -13, 1.9, 2.2, 22, 23), ...blocks(1.4, 9, [[13, 22, -25.2], [23, 22, -25.2]]),
    Solid(-30.4, -9.4, 1.8, 1.4, -2, -1.4), Solid(-3.7, -20.9, .8, 6, 34, 43, { yaw: PI / 4 }),
    Solid(-24.9, 20.3, 1.5, 1.5, 6, 10.4), Solid(-28.6, 3.4, 1.5, 1.5, 6, 9.6), Solid(33, 17, 1.5, 1.5, 14, 17.4),
    Solid(-7.2, 3.4, 1.2, 1.2, 6, 7.4), Solid(9, 24, 1.2, 1.2, 14, 15.4), Solid(-22, -8, 1.2, 1.2, 24, 25.4),
    Solid(23.6, -14.35, 1.4, 3.8, 22, 25.6), Solid(23.2, -20.8, 1.8, 4.6, 22, 23.6), Solid(-30.4, -8.4, .6, .6, 24, 31)
  ];
  return {
    name: 'The Spire Above the Storm', line: 'Every overdue drop is locked in the vault. Knock politely.', feel: 'open',
    theme: { sky: ['#12163e', '#c8707a'], fog: [58, 160], sun: '#ffd0a0', light: [.66, .58, .82], air: ['#c8d8ff', '#ffd27a'], abyss: { type: 'cloud', colors: ['#1c1a3c', '#3c3262', '#7e648e'] } },
    floorY: -16, palette: { top: '#7a7ab4', side: '#4a4478', under: '#242046', trim: '#ffd060', pattern: 'stone' },
    skins: {
      ledge: { top: '#6c68a0', side: '#4a4478', under: '#242046', trim: '#a8a0d8', pattern: 'stone' },
      needle: { top: '#3c3668', side: '#332e5a', under: '#181430', trim: '#7a70b0', pattern: 'stone' }, needle2: { top: '#4a4278', side: '#453c70', under: '#201a3c', trim: '#8a7ac0', pattern: 'stone' },
      slate: { top: '#8484bc', side: '#545090', under: '#322e60', trim: '#f4c458', pattern: 'stone' }, tiles: { top: '#a896c0', side: '#8a3440', under: '#4c2038', trim: '#ffd060', pattern: 'brick' },
      ledger: { top: '#d0b0a0', side: '#8a3440', under: '#4c2038', trim: '#ffd060', pattern: 'wood', roof: '#48407a' }, gilt: { top: '#e8c070', side: '#9a6a34', under: '#5c3a24', trim: '#fff0b0', pattern: 'stone' },
      den: { top: '#6a8a98', side: '#46606e', under: '#283844', trim: '#9ac8d8', pattern: 'metal', roof: '#48407a' }, rod: { top: '#b8b8d8', side: '#5a5880', under: '#343258', trim: '#8ad8ff', pattern: 'metal' },
      path: { top: '#9a86b8', side: '#4a4478', under: '#242046', trim: '#ffd060', pattern: 'brick' }, blade: { top: '#8ab0d8', side: '#453c70', under: '#201a3c', trim: '#c8f0ff', pattern: 'metal' }
    },
    bottomless: [R(-60, -60, 60, 60)],
    land, pieces,
    start: [-34, 0, 35], exit: [-24, 24, -1.5], hazard: null, cast: 'kites',
    flags: ['attic'],
    switches: [{ flag: 'attic', k: 'plate', at: [-25.5, -2, -4.2], mode: 'once', need: 2 }],
    volumes: [
      gust({ x: 0, y: 5, z: 30, w: 24, h: 12, d: 9, v: [0, 0, 2.2] }),
      gust({ x: -21, y: 24, z: -21, w: 22, h: 14, d: 13, v: [2, 0, 0] }),
      gust({ x: 29, y: 13, z: 2.5, w: 7, h: 6, d: 10, v: [0, 0, -3.2] }),
      { k: 'dark', x: -13, y: -2.5, z: -2, w: 46, d: 38, h: 6.5, ambient: .45 }
    ],
    lights: [{ at: [-28, .6, -7], r: 8 }, { at: [-19, .6, -6], r: 6 }, { at: [-10, .6, -3], r: 6 }, { at: [3, .6, 4], r: 7 }, { at: [12, 1, 12], r: 8 }, { at: [18, 1, 17], r: 8 }],
    lantern: [3.4, 7.5],
    sites, graph: 'a+b > c > top', terraces: terracesOf(sites),
    marks: marksFrom(sites, [-34, 0, 38.2, PI], [-23, 24, 1.4, PI]),
    gates: [
      { id: 'g1', x: 16.5, y: 21, z: -7, w: 5.6, yaw: 0, needs: ['a', 'b'] },
      { id: 'g2', x: 7, y: 23.25, z: -27.5, w: 5.6, yaw: .785, needs: ['c'] }
    ],
    mechanic: { id: 'gust_cycle', family: 'wind' },
    props: ['leaning chimneys', 'chained ledgers', 'cold umbrella stand', 'rain barrels', 'gable filing drawers'],
    checkpoints: [[-34, 0, 34], [-18, 6, 14], [20, 14, 16], [16.5, 22, -18], [-8, 34, -13], [-26, 24, -4], [-28.5, -2, -7], [0, 14, 9], [3, -2, 9]],
    secrets: [[37, 22, 33], [29, 14, -1.2], [-29, -2, 0]],
    chests: [[-24.5, -2, 0], [19, -2, 17.5], [-29.4, 24, -6], [3, 2, 34.5]],
    nooks: [[37, 22, 33], [29, 14, -1.2], [-29, -2, 0], [19, -2, 17.5], [3, 2, 34]],
    find: { id: 'glasses', name: 'The Heron’s Glasses', at: [29, 14, -1.2], r: 2, v: 'HOLD', p: { pads: [{ x: 29, y: 14, z: -1.2 }], n: 1, label: 'Ride the tail wind to the glint' } },
    zones: [
      { x: 14, y: 20, z: -5, r: 7, h: 8, pitch: .78, dist: 9 }, { x: -3, y: 29, z: -31, r: 9, h: 8, pitch: .86, dist: 8.4 },
      { x: -22, y: 30, z: -20, r: 8, h: 8, pitch: .9, dist: 8.6 }, vista(-34, 0, 30.4),
      { x: -3, y: -2, z: 2, w: 52, d: 36, h: 2.5, pitch: .62, dist: 5.8 }
    ],
    arrive: { style: 'walk', name: 'The black storm ring', prop: noProp },
    leave: { style: 'walk', name: 'The weathercock', hint: 'Walk under the weathercock', prop: noProp },
    art: spireArt
  };
})();

/* ===================================================================================================================
 * 25. THE DRAWER TOWER: a square well of card drawers. Four landings on four faces, a yellow paper bridge across the
 * middle, and drawers that slide out into steps while somebody holds the pull.
 * =================================================================================================================== */
const DRAWERS = ['#9a6238', '#865430', '#a86e40', '#74462a'], BRASS = '#e8c05a', PAPER = '#f4ecd8';
// one card drawer on a face looking along +z of the local frame (f places boxes)
function cardDrawer(f, g, x, y, z, w, h, c, out = 0) {
  f(x, y, z + out, w - .18, h - .16, .5 + out * 0, c, 'wood');
  f(x, y - h * .2, z + out + .3, w * .26, .16, .18, BRASS, 'metal'); f(x, y + h * .16, z + out + .27, w * .42, h * .26, .06, PAPER, 'cloth'); f(x - w * .07, y + h * .18, z + out + .31, w * .18, .08, .02, '#2a2448', 'plain');
  if (out > .2) { f(x, y - h * .36, z + out / 2, w - .5, .14, out + .2, '#5a3420', 'wood'); g?.(x, y + h * .46, z + out * .55, w - .9, .08, .5, PAPER); }
}
function turned(a, ox, oz, yaw, far) {
  const c = Math.cos(yaw), s = Math.sin(yaw), put = far ? a.far : a.box;
  return (x, y, z, w, h, d, col, kind, rx = 0, ry = 0, rz = 0) => put(ox + x * c + z * s, y, oz - x * s + z * c, w, h, d, col, kind, rx, yaw + ry, rz);
}
/* drawer fronts on every wall of a room cut into the cabinets: rows of them from the floor up, some pulled out */
function drawerWalls(a, rooms, rows = 4) {
  let n = 0;
  for (const [x0, z0, x1, z1, floor] of rooms) {
    for (const [ax, az, bx, bz, nx, nz] of [[x0, z0, x1, z0, 0, 1], [x0, z1, x1, z1, 0, -1], [x0, z0, x0, z1, 1, 0], [x1, z0, x1, z1, -1, 0]]) {
      const len = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(len / 4.4)), w = len / k, tx = (bx - ax) / len, tz = (bz - az) / len, yaw = Math.atan2(nx, nz), f = turned(a, 0, 0, 0, false);
      for (let i = 0; i < k; i++) {
        const u = (i + .5) * w, x = ax + tx * u, z = az + tz * u, wall = a.ground(x - nx * .7, z - nz * .7), here = a.ground(x + nx * .7, z + nz * .7, floor + 1);
        if (wall < floor + 3 || Math.abs(here - floor) > 1) continue;                // a doorway, or open
        for (let row = 0; row < rows && floor + .5 + (row + 1) * 2.6 <= wall; row++) {
          const y = floor + 1.75 + row * 2.6, out_ = (++n * 7) % 23 === 0 ? .5 : 0, q = (d, v) => [x + nx * (d + out_), y + v, z + nz * (d + out_)];
          f(...q(.12, 0), w - .24, 2.36, .22, DRAWERS[(n + row) % 4], 'wood', 0, yaw, 0);
          f(...q(.28, -.45), w * .26, .2, .14, BRASS, 'metal', 0, yaw, 0);
          if (row < 2) f(...q(.26, .4), w * .4, .62, .06, PAPER, 'cloth', 0, yaw, 0);
          if (out_) f(...q(-.2, -1.1), w - .5, .16, .7, '#3a2016', 'wood', 0, yaw, 0);
          if (n % 17 === 0) a.glow(...q(.24, 1), w * .7, .12, .08, '#ffd27a', 0, yaw, 0);
        }
      }
    }
  }
}
function inkPot(a, x, y, z, c = '#2a2a6a') {
  drum((...p) => a.box(...p), x, z, y, y + 1.1, .55, c, 'metal'); drum((...p) => a.box(...p), x, z, y + 1.1, y + 1.4, .34, BRASS, 'metal', .26);
  a.box(x + .2, y + 2.1, z, .08, 1.6, .08, '#c8c0b0', 'bone', 0, 0, -.45); a.box(x + .66, y + 2.8, z, .5, 1.1, .06, PAPER, 'cloth', 0, 0, -.45);
}
function greenLamp(a, x, y, z, yaw = 0) {
  a.box(x, y + .08, z, .7, .16, .7, BRASS, 'metal', 0, yaw, 0); a.box(x, y + .8, z, .1, 1.4, .1, BRASS, 'metal');
  a.box(x, y + 1.55, z, 1.5, .4, .7, '#2a7a52', 'metal', 0, yaw, 0); a.glow(x, y + 1.3, z, 1.3, .1, .56, '#fff4b8', 0, yaw, 0);
}
function cards(a, x, y, z, n, r) {
  for (let i = 0; i < Math.ceil(n * .6); i++) { const px = x + (a.R() - .5) * r * 2, pz = z + (a.R() - .5) * r * 2, yaw = a.R() * 3; a.box(px, y + .012 + i * .003, pz, .8, .016, .55, i % 3 ? PAPER : '#e8dcb0', 'cloth', 0, yaw, 0); a.box(px, y + .022 + i * .003, pz, .55, .008, .07, '#8a6ad8', 'plain', 0, yaw, 0); }
}
function rollLadder(a, x, z, y0, y1, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), H = y1 - y0;
  for (const e of [-.6, .6]) { a.box(x + c * e, y0 + H / 2, z - s * e, .16, H, .16, '#c89a5a', 'wood'); a.box(x + c * e, y0 + .2, z - s * e, .3, .5, .5, '#3a2a30', 'metal', 0, yaw, 0); }
  for (let y = y0 + .7; y < y1; y += .85) a.box(x, y, z, 1.2, .1, .1, '#e0b878', 'wood', 0, yaw, 0);
  a.box(x, y1, z, 2.2, .2, .26, BRASS, 'metal', 0, yaw, 0);
}
// the floors of the well: an alphabet carpet, a ledger left open, a floor of shut drawers, spilled light and spilled ink
function archiveFloors(a) {
  /* reading pit: the alphabet carpet round a brass sunburst */
  panel(a, 8, 2, 14, 14, 12.4, '#2a3a6a', '#e8c05a', .3); panel(a, 8, 2, 14, 12.4, 10.8, '#7a2a3a', '#e8c05a', .18, 0, 2);
  'ABCDEGIJKLNO'.split('').forEach((ch, i) => { const t = i / 12 * TAU, x = 8 + Math.sin(t) * 4.6, z = 14 - Math.cos(t) * 4.3; blot(a, x, 2, z, .82, '#f4ecd8', 5); floorWord(a, ch, x, 2, z, .2, '#2a2448', 0, 8); });
  for (let k = 0; k < 16; k++) { const t = k / 16 * TAU, r = k % 2 ? 2 : 3.1; stroke(a, 8 + Math.sin(t) * .5, 14 + Math.cos(t) * .5, 8 + Math.sin(t) * r, 14 + Math.cos(t) * r, 2, k % 2 ? .2 : .36, '#e8c05a', 4 + k * .05); }
  blot(a, 8, 2, 14, .9, '#e8c05a', 6); blot(a, 8, 2, 14, .5, '#2a3a6a', 8);
  /* east stacks: an account book as big as a room */
  panel(a, 29.6, 12, -8, 11.6, 14.6, '#5a2a24', '#e8c05a', .2);
  for (const e of [-1, 1]) flat(a, 29.6 + e * 2.85, 12, -8, 5.4, 13.8, '#f0e4c0', 0, 2);
  flat(a, 29.6, 12, -8, .24, 14, '#8a6a4a', 0, 3);
  for (let z = -14; z <= -1.6; z += 1.1) for (const e of [-1, 1]) { flat(a, 29.6 + e * 2.85, 12, z, 5, .07, '#8a9ac0', 0, 3); const n = Math.abs(Math.round(z * 3 + e)) % 4; for (let j = 0; j < n; j++) flat(a, 29.6 + e * (.8 + j * .42), 12, z - .42, .13, .55, '#3a2c50', .16, 4); if (n > 2) flat(a, 29.6 + e * 4.2, 12, z - .42, 1.2, .24, '#3a2c50', 0, 4); }
  for (const x of [25.6, 33.6]) flat(a, x, 12, -8, .12, 13.8, '#c84a5a', 0, 5);
  flat(a, 31.4, 12, -1.6, .8, 3.6, '#8a2a3a', .5, 6); flat(a, 32.6, 12, -1.6, .8, 3.6, '#8a2a3a', -.4, 6.2); blot(a, 32, 12, -3, 1.35, '#a8303a', 7); blot(a, 32, 12, -3, .8, '#c84450', 9); floorWord(a, 'A', 32, 12, -3, .18, '#5a1420', 0, 11);
  /* the north landing: you are walking on shut drawers, one of them not quite shut */
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const x = -10.9 + i * 4.9, z = -34.6 + j * 4.5, c = DRAWERS[(i + j * 2) % 4];
    panel(a, x, 22, z, 4.3, 3.9, c, '#2a1810', .16);
    flat(a, x, 22, z - .65, 1.7, .8, BRASS, 0, 4); flat(a, x, 22, z - .65, 1.4, .56, PAPER, 0, 5); flat(a, x - .2, 22, z - .65, .7, .12, '#2a2448', 0, 6);
    flat(a, x, 22, z + .7, 1.2, .34, BRASS, 0, 4, 'metal'); for (const e of [-.6, .6]) flat(a, x + e, 22, z + .55, .2, .4, BRASS, 0, 5, 'metal');
    if (i === 2 && j === 1) { lightUp(a, x, 22, z + 1.7, 3.8, .36, '#ffd060', 0, 7); a.sparkle(x, 22.4, z + 1.7, 1.4, ['#ffd27a', '#fff0b0'], 2, .5); }
  }
  /* the drawer-nine landing: its light fans out over the boards */
  for (let k = -3; k <= 3; k++) { const x = -26, z = -8 + k * 1.55; stroke(a, -34.8, -8 + k * .34, x, z, 32, k % 2 ? .22 : .5, k % 2 ? '#fff4c0' : '#ffd060', 1 + (k + 3) * .1, true); }
  for (let i = 0; i < 14; i++) flat(a, -33.5 + a.R() * 7.4, 32, -12 + a.R() * 8, .7, .46, '#ffe9a0', a.R() * 3, 6);
  /* the riddle desk: somebody knocked the ink over and walked in it */
  for (const [x, z, r, k] of [[-25.6, 15.4, 2.4, 0], [-27.2, 17, 1.8, .7], [-23.8, 17.4, 1.3, 1], [-28, 13.8, 1, 1.3]]) blot(a, x, 14, z, r, '#201a4a', k);
  for (const [x, z, r] of [[-22.6, 15, .4], [-24.4, 19.8, .5], [-29.8, 16.6, .36], [-25.4, 11.6, .46], [-23, 19, .24]]) blot(a, x, 14, z, r, '#201a4a', 2);
  blot(a, -26.2, 14, 15, .8, '#46568a', 3);
  for (let i = 0; i < 13; i++) { const u = i / 13, x = -28 - u * 2.6 - Math.sin(u * 5) * 1.4, z = 17.6 + Math.sin(u * PI) * 5.4 - u * 6, e = i % 2 ? .3 : -.3; blot(a, x + e, 14, z, .24, '#201a4a', 2.4); for (const t of [-.14, .14]) flat(a, x + e + t - .15, 14, z - .26, .1, .14, '#201a4a', 0, 2.4); }
  /* the lobby runner and the arrows to the tubes */
  panel(a, -10, 0, 33, 3, 8.4, '#7a2a3a', '#e8c05a', .2); for (let z = 30; z <= 36; z += 1.5) flat(a, -10, 0, z, .9, .9, '#e8c05a', PI / 4, 3);
  panel(a, -33, 26, -27, 7, 7, '#2a1810', '#e8c05a', .2);
  for (let k = 0; k < 3; k++) for (const e of [-1, 1]) flat(a, -33 + e * .9, 26, -24.8 - k * 2, .5, 2.4, k % 2 ? '#d8a848' : '#ffd060', e * .9, 4);
}
// the rooms cut into the block of cabinets: x0, z0, x1, z1, floor
const ROOMS = [[-19.5, 25.5, -1.5, 43.5, 0], [-18, -12, 18, 25.5, 2], [19.5, -18, 39, 3, 12], [-13.5, -39, 7.5, -21, 22], [-39, -15, -24, 0, 32], [-39, 9, -19.5, 30, 14], [-39, -33, -27, -21, 26]];
const TOWERS = [[-10.5, -4.5, -4.5, 4.5, 30], [6, -7.5, 12, -1.5, 34], [-12, 15, -6, 21, 26], [-1.5, -12, 3, -6, 22]];
function archiveArt(a) {
  archiveFloors(a);
  drawerWalls(a, ROOMS, 4);
  // the cabinet towers standing in the well, clad on their outer faces
  for (const [x0, z0, x1, z1, top] of TOWERS) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let y = 3.6, row = 0; y < top - 1.4; y += 2.8, row++) for (const [dx, dz, w, yaw] of [[0, (z1 - z0) / 2, x1 - x0, 0], [0, -(z1 - z0) / 2, x1 - x0, PI], [(x1 - x0) / 2, 0, z1 - z0, PI / 2], [-(x1 - x0) / 2, 0, z1 - z0, -PI / 2]]) {
      a.box(cx + dx + Math.sin(yaw) * .12, y, cz + dz + Math.cos(yaw) * .12, w - .5, 2.5, .22, DRAWERS[(row + (w | 0)) % 4], 'wood', 0, yaw, 0);
      a.box(cx + dx + Math.sin(yaw) * .3, y - .5, cz + dz + Math.cos(yaw) * .3, 1.4, .2, .14, BRASS, 'metal', 0, yaw, 0);
      if (row % 3 === 1) a.glow(cx + dx + Math.sin(yaw) * .28, y + .5, cz + dz + Math.cos(yaw) * .28, w * .4, .5, .06, '#ffd27a', 0, yaw, 0);
    }
    a.box(cx, top + .2, cz, x1 - x0 + .5, .4, z1 - z0 + .5, BRASS, 'wood');
  }
  /* drawer nine: one huge glowing drawer pulled from the west wall behind the top landing */
  a.box(-42.5, 36, -8, 11, 6.4, 13, '#b87c48', 'wood');
  a.box(-36.8, 36, -8, .5, 7, 13.6, '#c89460', 'wood');
  for (const e of [-1, 1]) { a.box(-36.5, 36 + e * 3.3, -8, .3, .4, 13.2, BRASS, 'metal'); a.box(-36.5, 36, -8 + e * 6.5, .3, 6.8, .4, BRASS, 'metal'); }
  a.glow(-36.48, 36, -8, .1, 5.8, 12.2, '#ffd060'); a.glow(-36.44, 36.3, -8, .1, 4.8, 7.4, '#fff4c0');
  for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if ('111101111001111'[r * 3 + k] === '1') a.box(-36.34, 38.1 - r * .9, -7.1 - k * .9, .08, .92, .92, '#5a3414', 'metal');
  for (const e of [-1, 1]) { a.box(-36.2, 34.2, -8 + e * 4.6, .4, .5, 1.6, '#7a4a20', 'metal'); for (let i = 0; i < 4; i++) a.glow(-36.2, 40.6 + i * 1.7, -8 + e * (2 + i * 1.5), .12, 1.4 - i * .25, .3, '#ffe890', e * (.3 + i * .12), 0, 0); }
  a.glow(-42.5, 39.35, -8, 9, .14, 11, '#fff4c0');
  for (let i = 0; i < 8; i++) a.box(-46 + (i % 8), 39.6 + (i % 3) * .3, -13 + (i * 5 % 11), .14, 1.6, 2.2, i % 2 ? PAPER : '#e8dcb0', 'cloth', 0, (i % 4) * .2, (i % 5) * .1 - .2);
  a.sparkle(-35.6, 36, -8, 3.4, ['#fff0b0', '#ffd27a'], 4, .2);
  /* lobby: the index desk and the card-cabinet */
  greenLamp(a, -15.2, 0, 30.2, PI / 2); greenLamp(a, -4.8, 0, 30.2, -PI / 2); inkPot(a, -15, 0, 37.6);
  a.box(-5.6, .55, 37.4, 2.4, 1.1, 1.4, '#6a4028', 'wood'); a.box(-5.6, 1.18, 37.4, 2.6, .16, 1.6, '#8a5a34', 'wood'); cards(a, -5.6, 1.26, 37.4, 6, .7);
  cards(a, -10, 0, 34, 5, 3);
  for (let x = -15; x <= -5; x += 2) { a.box(x, 0.006, 29.4, 1, .012, .3, BRASS, 'metal'); }
  /* reading pit: green lamps round the rim, ledger tables, a rolling ladder */
  for (const [x, z, yaw] of [[-3, 23, 0], [17.3, 19.6, 0], [-9, 9, PI / 2]]) greenLamp(a, x, 2, z, yaw);
  inkPot(a, 17.2, 2, -10); inkPot(a, 17.2, 2, -8.6, '#6a2a3a');
  cards(a, 8, 2, 14, 7, 6);
  greenLamp(a, 27.2, 12, -15.6, PI / 4); inkPot(a, 23.6, 12, -.8);
  /* north landing: stamp pads and the giant rubber stamp's home */
  for (const [x, z, c] of [[-11.8, -36.6, '#8a2a3a'], [5.2, -33.4, '#2a3a8a']]) { a.box(x, 22.25, z, 2.6, .5, 1.8, '#3a3a48', 'metal'); a.box(x, 22.55, z, 2.2, .12, 1.4, c, 'cloth'); }
  a.box(3.6, 22.6, -35.8, 2, 1.2, 1.6, '#8a5a34', 'wood'); a.box(3.6, 23.7, -35.8, .7, 1.2, .7, '#8a5a34', 'wood'); ball((...p) => a.box(...p), 3.6, 24.6, -35.8, .6, '#a86e40', 'wood');
  greenLamp(a, -12.8, 22, -23.4, PI / 4); greenLamp(a, 5.6, 22, -23.4, -PI / 4);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 5; x++) cardDrawer((...p) => a.box(...p), null, -10 + x * 3.2, 23 + y * 1.9, -38.2, 3.2, 1.9, DRAWERS[(x + y) % 4]);
  /* west desk: the riddle desk and ink pots as barrels */
  a.box(-33.6, 14.75, 22.6, 2, 1.5, 3.4, '#6a4028', 'wood'); a.box(-33.6, 15.6, 22.6, 2.3, .2, 3.8, '#8a5a34', 'wood'); greenLamp(a, -33.6, 15.7, 23.6, PI / 2); cards(a, -33.6, 15.72, 22, 4, .6);
  inkPot(a, -22.4, 14, 23.6); inkPot(a, -22.4, 14, 12.2, '#2a6a52');
  rollLadder(a, -36.2, 22, 8, 22, PI / 2);
  // the pneumatic tubes that send a goblin home from the tube bay
  for (const [x, z] of [[-38, -31.5], [-28.5, -31.5]]) { for (let y = 26; y < 40; y += 1.6) a.box(x, y, z, 1.1, 1.5, 1.1, y % 3.2 < 1.6 ? '#d8a848' : '#c09038', 'metal', 0, PI / 4, 0); a.box(x, 26.2, z, 1.9, .5, 1.9, BRASS, 'metal', 0, PI / 4, 0); a.glow(x, 27.6, z, .5, .5, .5, '#fff2a8', .6, PI / 4, .6); }
  greenLamp(a, -29, 26, -23, -PI / 4);
  /* crypt of lost files: heaps of yellowed card */
  for (let i = 0; i < 24; i++) { const x = 19.5 + a.R() * 3, z = 30 + a.R() * 9; a.box(x, -5.97 + i * .006, z, .9, .02, .6, i % 2 ? '#e0d0a0' : '#c8b888', 'cloth', 0, a.R() * 3, 0); }
  a.glow(21, -4.6, 40, .5, .7, .5, '#8affc8', 0, PI / 4, 0); a.box(21, -5.4, 40, .8, 1, .8, '#3a3448', 'metal');
  /* loose pages wheel round the well, and hanging reading lamps */
  const pages = [0, 1].map(j => a.group(0, 0, -2, (b, l) => { for (let i = 0; i < 10; i++) { const t = i / 10 * TAU + j * .3, r = 13 + (i % 3) * 1.6 + j * 12, y = 40 + (i * 5 % 9) * .8 + j * 3; b.box(Math.sin(t) * r, y, Math.cos(t) * r, 1.2, .1, 1.6, i % 3 ? PAPER : '#e8dcb8', 'cloth', (i % 5) * .3 - .6, t, (i % 3) * .4); l.box(Math.sin(t) * r, y + .09, Math.cos(t) * r, .8, .04, .12, '#8a6ad8', 'plain', (i % 5) * .3 - .6, t, (i % 3) * .4); } }));
  a.anim((dt, t) => pages.forEach((g, j) => { g.rotation.y = t * (j ? -.06 : .12); g.position.y = Math.sin(t * .7 + j * 2) * 1.2; }));
  for (const [x, z, y] of [[0, 4, 16], [12, 6, 20], [-14, 0, 22], [2, -2, 28], [30, -8, 24], [-4, -30, 33], [-10, 34, 14], [-29, 20, 26]]) { a.box(x, y + 16, z, .1, 30, .1, BRASS, 'metal'); a.box(x, y + .8, z, 2.2, .6, 2.2, '#2a7a52', 'metal'); a.box(x, y + 1.3, z, 1.2, .4, 1.2, '#2a7a52', 'metal'); a.glow(x, y + .4, z, 1.5, .24, 1.5, '#fff0b0'); }
  // the paper rails the narrow way hangs from
  for (const e of [-1.45, 1.45]) beam((...v) => a.box(...v), [-5.2, 15, 8.3 + e * .9], [-19.4, 15, 19.3 + e * .9], .08, '#d8c8a0', 'cloth', .9, 8);
}
const pull = { flag: 'pull', on: true };
const shadow_archive = (() => {
  const sites = {
    a: S(8, 2, 14, 14, 12), b: S(30, 12, -8, 12, 14), c: S(-3.5, 22, -30, 14, 12), top: S(-30, 32, -8, 6, 6), lm: S(-33.4, 32, -8, 2, 5),
    hide: S(30, -6, 30, 5, 5), npc: S(-7.4, 0, 32.6), s0: S(-2.4, 14, 7.6), s1: S(-21.1, 14, 20)
  };
  const room = ([x0, z0, x1, z1, y]) => lv(x0, z0, x1, z1, y);
  const drawer = { skin: 'passage' };
  // the whole block is solid cabinets; every room is cut into it and every way behind the drawers is a tunnel
  const land = {
    cell: 1.5, box: [-45, -45, 45, 45], base: -10, y: 34, seed: 25, skin: 'capping', rock: 'cabinet',
    bands: [{ above: 3, skin: 'cabinet2' }, { above: 9, skin: 'cabinet' }, { above: 15, skin: 'cabinet3' }, { above: 21, skin: 'cabinet2' }, { above: 27, skin: 'cabinet' }],
    ops: [
      { op: 'paint', shape: R(-45, -45, 45, 45), walk: false },
      ...ROOMS.map(room), ...TOWERS.map(([x0, z0, x1, z1, y]) => up(x0, z0, x1, z1, y)), ...TOWERS.map(([x0, z0, x1, z1]) => bare(x0, z0, x1, z1)),
      // the pillar the paper rail lands on, the chest cabinet the drawer steps climb, and the shaft of the lost-file rope
      lv(-6, 3, -1.5, 9, 14), tint(R(-6, 3, -1.5, 9), 'parch', { y: 14 }),
      up(9, 0, 13.5, 6, 14), tint(R(9, 0, 13.5, 6), 'parch', { y: 14 }), lv(6, 25.5, 12, 31.5, -6),
      // the lobby's step into the reading well
      way([[-12, 0, 31.5], [-12, 2, 24]], 6, { skin: 'carpet' }),
      // up behind the drawers from the lobby to the west desk
      tunnel([[-17, 0, 36], [-26, 4.8, 40], [-36, 9.5, 40], [-36, 14, 30]], 4.5, 5, drawer),
      // the slot the paper rail leaves the well by
      hall(R(-19.5, 16.5, -18, 22.5), 2, 17),
      // the drawer tunnel from the well up to the stacks, the bale lift's doorway, and a lost-property nook off the tunnel
      tunnel([[15, 2, -9], [19, 4, -14], [22, 7, -21], [29, 10, -21], [31, 12, -15]], 4.5, 5, drawer),
      tunnel([[22, 7, -23.5], [22, 7, -30]], 4.5, 4, drawer), hall(R(18, -36, 30, -28.5), 7, 5, drawer),
      hall(R(18, -7.5, 19.5, -1.5), 12, 5, drawer),
      // down from the stacks to the lost-file crypt, and on to the rope shaft
      tunnel([[28, 12, 1], [25, 7, 13], [31, 2, 21], [37, -2, 28], [35, -6, 36], [30, -6, 36]], 4.5, 5, drawer),
      hall(R(18, 27, 33, 42), -6, 6, { skin: 'crypt' }),
      tunnel([[19, -6, 34], [12, -6, 29], [9, -6, 29]], 4.5, 4.5, drawer),
      // the stamp room, the two ways into it, and the one way on to the north landing
      hall(R(9, -30, 21, -18), 18, 6, { skin: 'stamp' }),
      tunnel([[35, 12, -16.5], [32, 15, -24.5], [22, 18, -20.5], [18, 18, -20.5]], 4.5, 5, drawer),
      tunnel([[-24, 14, 10.5], [-23, 16, 2], [-22.5, 17, -9], [-15, 18, -17], [-4, 18, -18], [6, 18, -18], [12, 18, -22]], 4.5, 4.5, drawer),
      tunnel([[14, 18, -25.5], [5.5, 22, -25.5]], 4.5, 5, drawer),
      // on from the north landing to drawer nine, and down from there to the tube bay
      tunnel([[-11, 22, -31.5], [-18, 25, -31.5], [-22, 28, -22.5], [-23, 30.5, -15], [-26, 32, -9]], 4.5, 5, drawer),
      tunnel([[-33, 32, -13.5], [-33, 26, -26]], 4.5, 5, drawer),
      tint(R(-19.5, 25.5, -1.5, 43.5), 'ink', { y: 0 }), tint(R(-18, -12, 18, 25.5), 'oxblood', { y: 2 }), tint(R(19.5, -18, 39, 3), 'parch', { y: 12 }),
      tint(R(-13.5, -39, 7.5, -21), 'ink', { y: 22 }), tint(R(-39, -15, -24, 0), 'nine', { y: 32 }), tint(R(-39, 9, -19.5, 30), 'parch', { y: 14 }),
      tint(R(-39, -33, -27, -21), 'oxblood', { y: 26 })
    ]
  };
  const pieces = [
    // climb the card faces from the lobby to the west desk
    Climb([-19.5, 29.6], [-19.5, 26], 0, 14, PI / 2, 'cloth'),
    // the paper rail: the one thin way, from the desk down across the well
    Br([-19.4, 14, 19.3], [-5.2, 14, 8.3], 2.6, { skin: 'paper', sag: .2 }),
    Climb([-5.5, 9], [-2, 9], 2, 14, 0, 'cloth'),
    // the paper-bale lift up to the stacks
    { k: 'lift', x: 15.5, y: 2, z: -5, w: 3.4, d: 3.4, pts: [[15.5, 12, -5], [21, 12, -5]], speed: 3.6, mode: 'call', skin: 'parch' },
    // up the rope from the crypt into the reading well
    Climb([7, 25.5], [11, 25.5], -6, 2, 0, 'cloth'),
    // drawers that slide out into steps while somebody holds the pull
    ...[-.25, 2.35, 4.95, 7.6].map(x => D(x, 14, 4.5, 2.7, 2.4, { skin: 'slide', when: pull })),
    // the pneumatic tubes home
    { k: 'door', a: [-37.5, 26, -28], ayaw: PI / 2, b: [-16.5, 0, 41], byaw: PI / 2, oneWay: true, shortcut: true, color: '#ffd060' },
    { k: 'door', a: [-37, 32, -2.5], ayaw: PI / 2, b: [-3.5, 0, 41], byaw: -PI / 2, oneWay: true, shortcut: true, color: '#8affc8' },
    // things that block
    Solid(-11.8, -36.6, 2.6, 1.8, 22, 22.7), Solid(5.2, -33.4, 2.6, 1.8, 22, 22.7),
    ...blocks(1.1, 1.4, [[-15, 0, 37.6], [17.2, 2, -10], [17.2, 2, -8.6], [23.6, 12, -.8], [-22.4, 14, 23.6], [-22.4, 14, 12.2]]),
    ...blocks(.8, 1.8, [[-15.2, 0, 30.2], [-4.8, 0, 30.2], [-3, 2, 23], [17.3, 2, 19.6], [-9, 2, 9], [27.2, 12, -15.6], [-12.8, 22, -23.4], [5.6, 22, -23.4], [-29, 26, -23]]),
    Solid(21, 40, .8, .8, -6, -4.6), Solid(-5.6, 37.4, 2.4, 1.4, 0, 1.3), Solid(-33.6, 22.6, 2.2, 3.6, 14, 15.8), Solid(-3.6, -38.2, 16, .6, 22, 25.8), Solid(3.6, -35.8, 2.2, 1.8, 22, 25),
    Solid(-38, -31.5, 1.6, 1.6, 26, 34), Solid(-28.5, -31.5, 1.6, 1.6, 26, 34)
  ];
  return {
    name: 'The Drawer Tower', line: 'Everything ever lost is filed here. Somewhere.', feel: 'enclosed',
    theme: { sky: ['#0c0a22', '#5a3c56'], fog: [46, 120], sun: '#ffd8a0', light: [.8, .7, .6], air: ['#f4ecd8', '#ffd27a'], abyss: { type: 'dark', colors: ['#100a14', '#2a1a20', '#e8b860'] } },
    floorY: -14, palette: { top: '#b88452', side: '#5e3822', under: '#321c14', trim: '#e8c05a', pattern: 'wood' },
    skins: {
      capping: { top: '#4a2c1e', side: '#5a3420', under: '#2a1810', trim: '#c89a50', pattern: 'wood' }, cabinet: { top: '#5a3420', side: '#6a4026', under: '#2a1810', trim: '#c89a50', pattern: 'wood' },
      cabinet2: { top: '#5a3420', side: '#7a4a2c', under: '#2a1810', trim: '#c89a50', pattern: 'wood' }, cabinet3: { top: '#5a3420', side: '#5a3422', under: '#2a1810', trim: '#c89a50', pattern: 'wood' },
      passage: { top: '#b08058', side: '#6a4028', under: '#3a2216', trim: '#e8c05a', pattern: 'wood' }, carpet: { top: '#7a2a3a', side: '#4a2c20', under: '#2a1812', trim: '#e8c05a', pattern: 'cloth' },
      stamp: { top: '#7a6a8a', side: '#4a3040', under: '#2a1a24', trim: '#e8c05a', pattern: 'stone' },
      ink: { top: '#4e62a0', side: '#4a2c20', under: '#2a1812', trim: '#e8c05a', pattern: 'cloth' }, oxblood: { top: '#98404e', side: '#4a2c20', under: '#2a1812', trim: '#e8c05a', pattern: 'cloth' },
      parch: { top: '#d8c088', side: '#6a4028', under: '#3a2216', trim: '#fff0b0', pattern: 'cloth' },
      paper: { top: '#ffe25a', side: '#d8b830', under: '#8a7018', trim: '#fff4a0', pattern: 'cloth' },
      nine: { top: '#e8c870', side: '#b87c48', under: '#6a4028', trim: '#fff4b0', pattern: 'wood' }, slide: { top: '#f0d8a0', side: '#b87c48', under: '#6a4028', trim: '#8affc8', pattern: 'wood' },
      crypt: { top: '#8a806a', side: '#4a3c30', under: '#2a2018', trim: '#a8c8a0', pattern: 'wood' }
    },
    land, pieces,
    start: [-10, 0, 35.4], exit: [-33, 26, -28], hazard: null, cast: 'library',
    flags: ['pull'],
    switches: [
      { flag: 'pull', k: 'plate', at: [-34.2, 14, 13], mode: 'hold' }, { flag: 'pull', k: 'plate', at: [-3.4, 14, 4.2], mode: 'hold' },
      { flag: 'pull', k: 'lever', at: [-37, 14, 11], mode: 'timed', secs: 12 }
    ],
    volumes: [{ k: 'dark', x: 0, y: -8, z: 0, w: 90, d: 90, h: 46, ambient: .62 }],
    lights: [
      { at: [-10, 2.6, 34], r: 9 }, { at: [2, 4, 14], r: 10 }, { at: [13, 4, 8], r: 8 }, { at: [-8, 4, -8], r: 8 }, { at: [30, 14, -8], r: 11 }, { at: [-3, 24.5, -30], r: 11 },
      { at: [-30, 34, -8], r: 10 }, { at: [-29, 16.5, 20], r: 10 }, { at: [-33, 28, -27], r: 8 }, { at: [26, -3.5, 34], r: 9 }, { at: [15, 20.5, -24], r: 8 }, { at: [24, 9.5, -32], r: 7 },
      { at: [-31, 10, 37], r: 7 }, { at: [30, 5, 18], r: 7 }, { at: [-22, 19, -4], r: 7 }, { at: [-10, 20.5, -18], r: 7 }, { at: [22, 10, -20], r: 7 }, { at: [-22, 29, -24], r: 7 }
    ],
    lantern: [3.6, 8],
    sites, graph: 'a+b > c > top', terraces: terracesOf(sites),
    marks: marksFrom(sites, [-10, 0, 38.2, PI], [-33, 26, -31, 0]),
    gates: [
      { id: 'g1', x: 8.25, y: 20.7, z: -25.5, w: 5.6, yaw: PI / 2, needs: ['a', 'b'] },
      { id: 'g2', x: -14.25, y: 23.4, z: -31.5, w: 5.6, yaw: PI / 2, needs: ['c'] }
    ],
    mechanic: { id: 'drawer_steps', family: 'timed by player' },
    props: ['rolling ladders', 'ink pots', 'stamp pads', 'green lamps', 'spilled index cards'],
    checkpoints: [[-10, 0, 34], [8, 2, 14], [30, 12, -8], [-3.5, 22, -30], [-30, 32, -8], [-29, 14, 18], [-33, 26, -27], [27, -6, 33], [15, 18, -24]],
    secrets: [[-37, 32, -13.5], [11.5, 14, 2], [20, 7, -34.5]],
    chests: [[11.5, 14, 2], [20, -6, 40], [-37, 14, 28], [28, 7, -34.5]],
    nooks: [[11.5, 14, 2], [20, -6, 40], [28, 7, -34.5], [-37, 14, 28], [-37, 32, -13.5]],
    find: { id: 'ownfile', name: 'Your Own File', at: [30, -6, 30], r: 2, v: 'HOLD', p: { pads: [{ x: 32, y: -6, z: 29 }], n: 1, label: 'Find your initial and pull it' } },
    zones: [
      { x: -27, y: 7, z: 33, r: 9, h: 10, pitch: .9, dist: 6 }, vista(-8, 0, 30.6),
      { x: 0, y: 2, z: 6, w: 36, d: 36, h: 9, pitch: .82, dist: 7.6 }
    ],
    arrive: { style: 'walk', name: 'The card-index cabinet', prop: noProp },
    leave: { style: 'walk', name: 'The tube bay', hint: 'Walk to the tubes', prop: noProp },
    art: a => {
      archiveArt(a);
      tunnelLights(a, land, ['#ffd27a', '#ffb45a', '#ffd27a', '#8affc8']);
      // the crypt: heaps of lost things that glow faintly, and card drawers stacked like tombs
      for (let i = 0; i < 16; i++) {
        const x = 19 + (i % 5) * 3.1 + (i % 2) * .6, z = 28.4 + Math.floor(i / 5) * 4.1 + (i % 3) * .5;
        if (Math.hypot(x - 30, z - 30) < 3.6 || Math.abs(z - 36) < 1.6 && x > 28) continue;
        const y = a.ground(x, z, -4);
        if (!(y > -7)) continue;
        for (let k = 0; k < 3; k++) a.box(x + k * .12, y + .16 + k * .3, z - k * .1, 1.5 - k * .3, .3, 1 - k * .15, DRAWERS[(i + k) % 4], 'wood', 0, i + k * .4, 0);
        a.glow(x, y + 1.15, z, .26, .3, .26, ['#8affc8', '#a8c8ff', '#ffd27a'][i % 3], 0, i, .5);
      }
      a.sparkle(26, -4, 34, 6, ['#8affc8', '#c8fff0'], 3, .3);
      // green-shaded lamps standing in the corners of the stamp room
      for (const [x, z] of [[10.4, -19.4], [19.8, -28.8], [10.4, -28.8]]) greenLamp(a, x, 18, z, x + z);
      // ledgers and card heaps in the lost-property nook and the stamp room, rubber stamps as tall as a goblin
      for (let i = 0; i < 9; i++) ledger(a, 19 + (i % 4) * 3.2, 7 + (i > 3 ? .0 : 0), -35.2 + (i > 3 ? 5 : 0) + (i % 2) * .6, i * .7);
      for (const [x, z, c] of [[11, -28.5, '#8a2a3a'], [19, -20, '#2a3a8a'], [19, -28.5, '#8a2a3a']]) { a.box(x, 18.25, z, 2, .5, 1.6, '#3a3a48', 'metal'); a.box(x, 19, z, .9, 1, .9, '#8a5a34', 'wood'); ball((...p) => a.box(...p), x, 20, z, .6, c, 'wood'); a.glow(x, 18.53, z, 1.4, .02, 1, c); }
      // little lamps marking the way behind the drawers
      for (const [x, z, under] of [[-24, 38, 12], [-36, 29, 16], [20, -15, 11], [30, -21, 13], [27, 9, 14], [33, 24, 6], [13, 30, -2], [23, -22, 19], [-22, -3, 21], [-19, -14, 22], [-20, -28, 30], [-33, -20, 33], [22, -27, 10]]) {
        const y = a.ground(x, z, under);
        if (Number.isFinite(y)) { a.box(x + 1.6, y + .5, z + 1.2, .12, 1, .12, BRASS, 'metal'); a.glow(x + 1.6, y + 1.2, z + 1.2, .36, .4, .36, '#ffd27a', 0, PI / 4, 0); }
      }
    }
  };
})();

/* ===================================================================================================================
 * 35. THE DROWNED CATHEDRAL: nave, organ loft, crossing gallery, belfry, crypt and south transept, all under the sea.
 * Bubble columns throw you up, and capping the vent moves the column.
 * =================================================================================================================== */
const STONE = ['#5a8288', '#4c7078', '#68949a'], MARBLE = '#c8e8d8', GLASS = ['#ff5a8a', '#ffd23d', '#5ad8ff', '#8aff8a', '#b88aff', '#ff8a3a'];
// a gothic pier of clustered shafts from y0 to y1
function pier(a, x, z, y0, y1, r, cap = true) {
  a.box(x, (y0 + y1) / 2, z, r * 1.5, y1 - y0, r * 1.5, STONE[1], 'brick');
  for (const [dx, dz] of [[r * .8, 0], [-r * .8, 0], [0, r * .8], [0, -r * .8]]) a.box(x + dx, (y0 + y1) / 2 - .01, z + dz, r * .55, y1 - y0, r * .55, STONE[2], 'stone', 0, PI / 4, 0);
  if (cap) { a.box(x, y1 + .2, z, r * 2.6, .5, r * 2.6, MARBLE, 'stone'); a.box(x, y1 - .4, z, r * 2.2, .5, r * 2.2, STONE[2], 'stone'); }
}
// a pointed arch between two springing points, built of little voussoirs
function arc(a, p, q, rise, t = .6, c = STONE[2]) {
  const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + rise, (p[2] + q[2]) / 2];
  for (const [from, sign] of [[p, 1], [q, -1]]) {
    let last = from;
    for (let i = 1; i <= 5; i++) {
      const u = i / 5, next = [from[0] + (mid[0] - from[0]) * (1 - Math.cos(u * PI / 2)), from[1] + (mid[1] - from[1]) * Math.sin(u * PI / 2), from[2] + (mid[2] - from[2]) * (1 - Math.cos(u * PI / 2))];
      beam((...v) => a.box(...v), last, next, t, i % 2 ? c : STONE[0], 'stone');
      last = next;
    }
  }
  a.box(mid[0], mid[1], mid[2], t * 1.5, t * 1.5, t * 1.5, MARBLE, 'stone', 0, 0, PI / 4);
}
function stainedLancet(a, x, y, z, w, h, k, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v, o) => [x + u * c + o * s, y + v, z - u * s + o * c];
  a.box(...at(0, h / 2, -.14), w + .6, h + .5, .24, STONE[1], 'stone', 0, yaw, 0);
  for (let i = 0; i < Math.round(h / 1.1); i++) for (const e of [-1, 1]) a.glow(...at(e * w * .23, .55 + i * 1.1, 0), w * .4, .95, .1, GLASS[(k + i + (e > 0 ? 2 : 0)) % 6], 0, yaw, 0);
  a.glow(...at(0, h + .25, 0), w * .62, w * .62, .1, GLASS[(k + 3) % 6], 0, yaw, PI / 4);
}
// where the candle stands are (each has a hidden block under it)
// stumps of the columns that once held the whole roof: x, z, height
const STUMPS = [[36, 22, 4.2], [36, 31, 2.4], [36, 39.5, 5.6], [-37, 17, 3], [-37, 26, 5.2], [-16, 38, 2.2], [-36, -12, 4.4], [-36, -26, 2.6], [-22, -35, 5], [34, -12, 3.4]];
const CANDLES = [[-5.2, 0, 33], [-7.6, 0, 20], [7.6, 0, 20], [-35.4, 10, 11], [-21, 10, -2.4], [-4.4, 16, -30.4], [12.4, 16, -30.4], [35.5, 8, 3.6], [23, 8, 5.6], [-30.6, 20, -28], [24.6, 28, -34.4], [-7.6, -8, 1.8]];
// a mosaic fish: tiles kept inside a fish shape
function fishMosaic(a, x, y, z) {
  const s = .62;
  for (let i = -10; i <= 10; i++) for (let j = -7; j <= 7; j++) {
    const u = i * s, v = j * s, body = ((u - .7) / 4.6) ** 2 + (v / 2.9) ** 2 <= 1, tail = u < -3.4 && u > -6.3 && Math.abs(v) < (-3 - u) * .95, fin = u > -.6 && u < 2.2 && Math.abs(v) >= 2.6 && Math.abs(v) < 3.9 - (u + .6) * .35;
    if (!body && !tail && !fin) continue;
    const c = tail || fin ? '#e8604a' : u > 2.9 ? '#ffd23d' : (i + j * 2 + 40) % 4 < 2 ? '#ff9a4a' : u < -1 ? '#3ab0b8' : '#ffb85a';
    flat(a, x + u, y, z + v, s * .9, s * .9, c, 0, 1);
  }
  blot(a, x + 3.9, y, z - .8, .55, '#f4f8ff', 3); blot(a, x + 4.05, y, z - .8, .25, '#10202a', 5); stroke(a, x + 5.2, z + .5, x + 3.9, z + .9, y, .2, '#10202a', 4);
  for (const [dx, dz, r] of [[6, -2.6, .34], [6.3, -4, .5], [5.4, -5.4, .26]]) blot(a, x + dx, y, z + dz, r, '#c8f8ff', 2);
}
// every floor of the drowned church keeps a different devotion
function cathedralFloors(a) {
  /* nave: a red aisle, and the windows' light lying across the flags */
  panel(a, 0, 0, 12, 3, 17.4, '#8a2a48', '#d8b858', .22);
  for (let z = 4.6; z <= 20; z += 2.2) { flat(a, 0, 0, z, 1.2, 1.2, '#d8b858', PI / 4, 3); flat(a, 0, 0, z, .6, .6, '#2a5a6a', PI / 4, 4); }
  for (const e of [-1, 1]) for (let k = 0; k < 3; k++) {
    const z = 6 + k * 5.4, x = e * 4.4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) flat(a, x + e * (i - 1.5) * .9 + j * .2, 0, z + j * 1.25 + (i - 1.5) * .42, .82, 1.1, GLASS[(i + j * 3 + k * 2 + (e > 0 ? 1 : 0)) % 6], -e * .42, 1 + j * .2);
    flat(a, x + e * 2.4, 0, z + 2, .9, .9, GLASS[(k + 4) % 6], PI / 4, 1);
  }
  /* organ loft: a hymn painted on the boards, and a keyboard you can walk */
  for (let i = 0; i < 5; i++) flat(a, -27.6, 10, .2 + i * 1.15, 13.6, .14, '#f4ecd8', 0, 1);
  [[-32, 4.8], [-30.2, 3.65], [-28.4, 2.5], [-26.2, 3.08], [-24, 1.35], [-22.2, 2.5]].forEach(([x, z], i) => {
    blot(a, x, 10, z, .6, '#1c1420', 3); stroke(a, x + .55, z, x + .55, z - 2.6, 10, .16, '#1c1420', 4);
    if (i % 2) stroke(a, x + .55, z - 2.6, x + 1.3, z - 1.8, 10, .24, '#1c1420', 4.4);
  });
  for (const [x0, z0, x1, z1] of [[-34, 5.6, -34, .2], [-34, .2, -33.1, 1], [-33.1, 1, -35, 3.6], [-35, 3.6, -33.4, 4.6], [-33.4, 4.6, -33.2, 3]]) stroke(a, x0, z0, x1, z1, 10, .24, '#d8b858', 5);
  for (let i = 0; i < 12; i++) { const x = -33.6 + i * 1.05; flat(a, x, 10, 9.4, .94, 2.6, '#f8f4e8', 0, 1); if (i % 7 !== 2 && i % 7 !== 6 && i < 11) flat(a, x + .52, 10, 8.75, .55, 1.4, '#1c1420', 0, 3); }
  /* crossing gallery: the labyrinth */
  panel(a, 4, 16, -25, 12.6, 12.6, '#2a4858', '#d8b858', .3);
  [5.7, 4.4, 3.1, 1.8].forEach((h, n) => {
    for (let side = 0; side < 4; side++) {
      const q = side * PI / 2, c = Math.cos(q), t = Math.sin(q), open = side === [2, 0, 1, 3][n];
      for (const [u0, u1] of open ? [[-h, -.75], [.75, h]] : [[-h, h]]) stroke(a, 4 + u0 * c + h * t, -25 - u0 * t + h * c, 4 + u1 * c + h * t, -25 - u1 * t + h * c, 16, .34, '#c8f0e0', 3 + side * .1 + n * .4);
    }
    const q = [1, 3, 0][n]; if (q !== undefined) { const c = Math.cos(q * PI / 2), t = Math.sin(q * PI / 2); stroke(a, 4 + h * t + 0 * c, -25 + h * c, 4 + (h - 1.3) * t, -25 + (h - 1.3) * c, 16, .34, '#c8f0e0', 5); }
  });
  blot(a, 4, 16, -25, .9, '#d8b858', 6); blot(a, 4, 16, -25, .45, '#ff5a8a', 8);
  /* belfry: the brass grate over the bell shaft, and coiled ropes */
  panel(a, 33, 28, -31, 6.6, 6.6, '#3a4a48', '#d8b858', .45);
  for (let i = -3; i <= 3; i++) { flat(a, 33 + i * 1.02, 28, -31, .22, 6.6, '#b89848', 0, 3, 'metal'); flat(a, 33, 28, -31 + i * 1.02, 6.6, .22, '#d8b858', 0, 4, 'metal'); }
  for (const [x, z] of [[25, -34], [26, -30]]) for (let k = 0; k < 3; k++) blot(a, x, 28, z, .9 - k * .26, k % 2 ? '#6a4a2a' : '#c8a878', 2 + k * 2);
  /* south transept: the great fish */
  panel(a, 27.8, 8, 7.4, 12, 11, '#1e5a70', '#d8b858', .3);
  fishMosaic(a, 27.8, 8.01, 8.4);
  /* the window ledge: coloured light spilling from the glass */
  for (let k = 0; k < 6; k++) { const x = -30.5 + k; stroke(a, x, -31.5, x + (k - 2.5) * .7, -23.4, 20, .7, GLASS[k], 1 + k * .1); }
}
// a little galleon that sank through the roof and lies under the bell walk
function galleon(a, x, y, z) {
  const hull = ['#6a4630', '#5a3a28', '#7a5438'];
  for (let i = -8; i <= 8; i++) {
    const w = 6.4 * Math.sqrt(Math.max(.06, 1 - (i / 8.8) ** 2)), lift = (i / 8) ** 2 * 1.6 + i * .12;
    for (let k = 0; k < 3; k++) a.box(x + i, y + lift + k * .7, z, 1.04, .72, w * (.55 + k * .24), hull[(i + k + 16) % 3], 'wood');
    a.box(x + i, y + lift + 1.82, z, 1.04, .14, w * .9, '#a87c50', 'wood');
    for (const e of [-1, 1]) a.box(x + i, y + lift + 2.25, z + e * w * .5, 1.04, .34, .24, '#d8b858', 'wood');
  }
  a.box(x + 6, y + 4.6, z, 4.2, 2.4, 3.4, '#7a5438', 'wood'); a.box(x + 6, y + 6, z, 4.8, .4, 4, '#8a2a48', 'roof');
  for (const d of [-.9, .9]) { a.glow(x + 3.86, y + 4.7, z + d, .08, .9, .7, '#ffd27a'); a.glow(x + 6 + d, y + 4.7, z + 1.73, .7, .9, .08, '#ffd27a'); }
  // the mast, snapped and leaning, with what is left of the sail
  for (let i = 0; i < 9; i++) a.box(x - 1.5 - i * .34, y + 2.6 + i * 1.02, z - i * .16, .6, 1.1, .6, '#5a3a28', 'bark', 0, 0, .32);
  a.box(x - 3.6, y + 9.6, z - 1.1, 7, .34, .34, '#5a3a24', 'wood', 0, .18, .1);
  for (let i = 0; i < 6; i++) a.box(x - 6.4 + i * 1.12, y + 7.9 - (i % 3) * .45 + i * .1, z - 1.3 + i * .1, 1.08, 3 - (i % 3) * .8, .12, i % 2 ? '#c8d8c8' : '#b0c4b8', 'cloth', 0, .18, .08);
  for (let i = 0; i < 9; i++) a.box(x - 11 + i * .2 - (i % 2) * .4, y - .6 + (i % 3) * .5, z + 3.4 - i * .8, 1, 1, 1, i % 2 ? '#8a6a40' : '#6a5030', 'wood', 0, i, i % 4 * .2);
  a.glow(x + 8.9, y + 4.2, z, .5, .7, .5, '#8affc8', 0, PI / 4, 0);
  a.sparkle(x, y + 4, z, 5, ['#c8fff0', '#ffffff'], 4, 1.2);
}
function cathedralArt(a) {
  const F = -16;
  cathedralFloors(a);
  // the galleon that came down through the roof, run aground on the west sand
  galleon(a, -29, .4, 36);
  // broken columns, each with its drums tumbled beside it
  STUMPS.forEach(([x, z, h], i) => {
    for (let y = 0, k = 0; y < h; y += 1.1, k++) drum((...p) => a.box(...p), x, z, y, Math.min(h, y + 1.02), .9 - (k % 2) * .06, STONE[(k + i) % 3], 'stone', k * .2);
    a.box(x, .25, z, 2.3, .5, 2.3, MARBLE, 'stone');
    a.box(x + (x > 0 ? -2.2 : 2.2), .6, z + (i % 2 ? 1.4 : -1.2), 1.3, 1.2, 1.9, STONE[i % 3], 'stone', .15, i, .1);
    a.glow(x + .2, h + .2, z, .34, .34, .34, ['#8affc8', '#ff8ac8', '#ffd27a'][i % 3], .6, i, .4);
  });
  // fallen stones, sand drifts and kelp about the floor of the church
  for (let i = 0; i < 150; i++) {
    const x = -39 + a.R() * 77, z = -36 + a.R() * 76, y = a.ground(x, z);
    if (y !== 0 || (Math.abs(x) < 13 && z > 2) || (Math.abs(x) < 7 && z > 20)) continue;
    if (i % 3) a.box(x, .1, z, .5 + a.R() * 1.4, .2 + a.R() * .5, .4 + a.R() * 1.2, ['#2a5058', '#35606a', '#3a5a50'][i % 3], i % 3 === 2 ? 'sand' : 'stone', 0, a.R() * 3, 0);
    else for (let k = 0; k < 3 + (i % 4); k++) a.box(x + Math.sin(k * .9 + i) * .25, k * .8 + .4, z, .3, .9, .12, k % 2 ? '#2a8a6a' : '#3fae7c', 'leaf', 0, i, Math.sin(k + i) * .25);
  }
  /* the great rose window on the north wall, the landmark, over the drowned tower */
  const rx = 6, ry = 34, rz = -46.4;
  a.far(rx, (F + ry) / 2 - 4, rz - 1.4, 30, ry - F - 8, 1.6, STONE[1], 'brick'); a.far(rx, ry, rz - 1.4, 26, 22, 1.2, STONE[1], 'brick'); a.far(rx, ry, rz - 1.38, 22, 26, 1.2, STONE[1], 'brick');
  for (let i = 0; i < 5; i++) a.far(rx, ry + 12.6 + i * 2.2, rz - 1.4, 26 - i * 6, 2.3, 1.6, STONE[0], 'brick');
  for (const e of [-1, 1]) { a.far(rx + e * 16, (F + ry) / 2 + 8, rz, 5, ry - F + 16, 5, STONE[0], 'brick'); for (let i = 0; i < 5; i++) a.far(rx + e * 16, ry + 17 + i * 2.2, rz, 5.4 - i * 1.1, 2.3, 5.4 - i * 1.1, i % 2 ? '#2a5a6a' : '#346a78', 'roof'); a.glow(rx + e * 16, ry + 28, rz, .8, 1.4, .8, '#fff2a8', 0, PI / 4, 0); }
  for (let i = 0; i < 36; i++) { const t = i / 36 * TAU; a.box(rx + Math.cos(t) * 10.4, ry + Math.sin(t) * 10.4, rz, 1.9, 1, .9, MARBLE, 'stone', 0, 0, t + PI / 2); }
  for (let i = 0; i < 12; i++) {
    const t = i / 12 * TAU, t2 = t + PI / 12;
    a.glow(rx + Math.cos(t2) * 7.7, ry + Math.sin(t2) * 7.7, rz - .2, 3, 3.4, .1, GLASS[i % 6], 0, 0, t2 - PI / 2);
    a.glow(rx + Math.cos(t) * 4.3, ry + Math.sin(t) * 4.3, rz - .16, 1.8, 2.8, .1, GLASS[(i + 3) % 6], 0, 0, t - PI / 2);
    a.box(rx + Math.cos(t) * 6, ry + Math.sin(t) * 6, rz + .1, 8.4, .34, .5, MARBLE, 'stone', 0, 0, t);
    a.box(rx + Math.cos(t2) * 5.7, ry + Math.sin(t2) * 5.7, rz + .12, .8, .8, .55, MARBLE, 'stone', 0, 0, t2);
  }
  for (let k = 0; k < 3; k++) a.glow(rx, ry, rz - .1 + k * .02, 3.2 - k * .9, 3.2 - k * .9, .1, ['#ffd23d', '#ffffff', '#ff5a8a'][k], 0, 0, k * PI / 8);
  a.sparkle(rx, ry, rz + 2.4, 8, ['#c8f8ff', '#ffd23d', '#ff8ab8'], 5, .3);
  // tall lancets glowing in the walls on every side
  for (const [x, y, k] of [[-30, 9, 0], [-18, 11, 2], [-6, 19, 4], [14, 19, 1], [36, 6, 3]]) stainedLancet(a, x, y, -37.4, 3.2, 13, k);
  for (const [z, k] of [[-30, 1], [-16, 3], [0, 0], [18, 5], [30, 2]]) { stainedLancet(a, -40.4, 12, z, 3, 11, k, PI / 2); stainedLancet(a, 38.9, 10, z, 3, 11, k + 1, -PI / 2); }
  /* the nave: clustered piers carry ribbed arches up into the vault */
  for (const z of [7, 16, 26]) for (const x of [-12.6, 12.6]) pier(a, x, z, 0, 11.6, .7);
  for (const x of [-12.6, 12.6]) { arc(a, [x, 9, 7], [x, 9, 16], 3, .5); arc(a, [x, 9, 16], [x, 9, 26], 3, .5); }
  for (const z of [7, 16, 26]) arc(a, [-12.6, 9, z], [12.6, 9, z], 3.6, .5);
  // pew rows, floor mosaic and the font of pearls
  for (let z = 8.5; z <= 16; z += 2.3) for (const x of [-7.5, 7.5]) { a.box(x, .45, z, 1.6, .22, .9, '#7a5438', 'wood'); a.box(x, .95, z + .42, 1.6, .9, .16, '#8a6444', 'wood'); for (const e of [-.7, .7]) a.box(x + e, .2, z, .16, .4, .8, '#5a3a24', 'wood'); }
  drum((...p) => a.box(...p), .4, 26.5, 0, .9, 1.1, MARBLE, 'stone'); drum((...p) => a.box(...p), .4, 26.5, .9, 1.4, 2, MARBLE, 'stone'); a.box(.4, 2.2, 26.5, .5, 1.7, .5, MARBLE, 'stone'); drum((...p) => a.box(...p), .4, 26.5, 2.9, 3.2, .9, MARBLE, 'stone');
  for (let i = 0; i < 16; i++) a.glow(.4 + Math.sin(i * 2.4) * (i % 3 ? 1.3 : .5), (i % 3 ? 1.55 : 3.34) + (i % 2) * .1, 26.5 + Math.cos(i * 2.4) * (i % 3 ? 1.3 : .5), .32, .32, .32, '#f4f8ff', .7, .7, 0);
  ring(a, 0, 0, 26.5, 3.4, '#d8b858', 26, .22);
  /* organ loft: the pipes */
  for (let i = 0; i < 13; i++) { const z = -2.2 + i * 1.06, h = 5 + Math.sin(i / 12 * PI) * 7 + (i % 2); a.box(-39.6, 10 + h / 2, z, .82, h, .82, i % 2 ? '#d8b858' : '#c8a040', 'metal'); a.box(-39.6, 10 + h + .15, z, 1, .3, 1, '#a8782a', 'metal'); a.box(-39.16, 11.6, z, .1, .5, .4, '#2a1c10'); }
  a.box(-39.4, 10.4, 4, 1.8, .8, 14.4, '#5a3a24', 'wood');
  for (let i = 0; i < 4; i++) a.box(-37.6, 10.5 + i * .02, 1 + i * 2, .8, 1 - (i % 2) * .2, 1.4, '#7a5438', 'wood');
  /* the crossing gallery's candle arch */
  for (const x of [-5.6, 14.6]) pier(a, x, -32, 16, 23, .8);
  arc(a, [-5.6, 23, -32], [14.6, 23, -32], 5, .8);
  /* belfry: the frame and its great bell above the drowned tower */
  for (const e of [-1, 1]) { a.box(31 + e * 4.8, 34.5, -35.5, .9, 12.6, .9, STONE[2], 'stone'); a.box(31 + e * 4.8, 41.4, -35.5, 1.4, .7, 1.4, MARBLE, 'stone'); }
  a.box(31, 40.4, -35.5, 10, .8, 1, '#5a3a24', 'wood');
  const bell = a.group(31, 40, -35.5, (b, l) => { b.box(0, -.5, 0, .6, .8, .6, '#8a6a30', 'metal'); b.box(0, -1.4, 0, 2, 1.2, 2, '#c8a040', 'metal'); b.box(0, -2.5, 0, 2.8, 1.1, 2.8, '#d8b858', 'metal'); b.box(0, -3.25, 0, 3.6, .45, 3.6, '#a8782a', 'metal'); l.box(0, -3.8, 0, .5, .6, .5, '#fff2a8'); });
  a.anim((dt, t) => { bell.rotation.z = Math.sin(t * .9) * .12; });
  // slit windows up the tower, so it reads as a tower from the nave
  for (let y = 5; y < 27; y += 5.4) for (const z of [-33, -26]) a.glow(22.42, y, z, .08, 2, 1.1, '#8ae8d8');
  for (let y = 5; y < 27; y += 5.4) for (const x of [27, 34]) a.glow(x, y, -20.92, 1.1, 2, .08, '#8ae8d8');
  /* crypt: stone tombs and green light */
  for (const z of [-1.6, 5.4]) { a.box(-7.4, -7.65, z, 1.8, .7, 1, '#7a8a80', 'stone'); a.box(-7.4, -7.2, z, 2, .22, 1.2, '#9aaa9c', 'stone'); }
  a.glow(.2, -6.4, -2.2, .4, .7, .4, '#8affc8', 0, PI / 4, 0); a.box(.2, -7.4, -2.2, .5, 1.2, .5, '#3a5a54', 'metal');
  for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.glow(-3 + Math.sin(t) * 2.4, -7.99, 2 + Math.cos(t) * 2.4, .7, .014, .16, i % 2 ? '#8affc8' : '#3a9a7a', 0, t, 0); }
  for (const q of [0, PI / 2, PI / 4, -PI / 4]) a.box(-3, -7.992 + q * .001, 2, .18, .012, 3.6, '#8aaa9a', 'stone', 0, q, 0);
  /* transept: the fallen tower's stones, and the confession box's shy crab */
  for (let i = 0; i < 26; i++) { const x = 20 + a.R() * 18, z = -1 + a.R() * 20, y = a.ground(x, z); if (y === 8 && x > 25 && x < 31 && z < 13) continue; if (!(y >= 0)) continue; const w = .7 + a.R() * 1.6; a.box(x, y + w * .2, z, w, w * .5, w * .7, STONE[i % 3], 'brick', a.R() * .4 - .2, a.R() * 3, a.R() * .4 - .2); }
  a.box(33.4, 8.4, 14.2, .7, .5, .6, '#e8604a', 'scale'); a.box(33.4, 8.75, 14.3, .9, .3, .7, '#f07058', 'scale'); for (const e of [-1, 1]) { a.box(33.4 + e * .7, 8.55, 13.9, .34, .34, .3, '#e8604a', 'scale'); a.glow(33.4 + e * .17, 9.05, 13.95, .12, .22, .12, '#20303a'); }
  /* the window ledge the way out is on */
  for (const e of [-1, 1]) pier(a, -28 + e * 4.4, -29, 20, 27, .45);
  arc(a, [-32.4, 27, -29], [-23.6, 27, -29], 2.8, .45);
  /* air bells on the floors: glass domes of kept breath */
  for (const [x, y, z] of [[-6.8, 0, 19.4], [-35.2, 10, -2.2], [12.6, 16, -12], [32, 8, 2.6]]) {
    a.box(x, y + .15, z, 1.5, .3, 1.5, '#d8b858', 'metal', 0, .78, 0);
    for (let i = 0; i < 4; i++) { const t = i * PI / 2 + PI / 4; a.box(x + Math.sin(t) * .62, y + .95, z + Math.cos(t) * .62, .08, 1.3, .08, '#c8f8ff', 'metal'); }
    a.box(x, y + 1.65, z, 1.3, .1, 1.3, '#c8f8ff', 'metal', 0, .78, 0); a.box(x, y + 1.82, z, .8, .24, .8, '#c8f8ff', 'metal', 0, .78, 0); a.glow(x, y + .9, z, .42, .42, .42, '#bff8ff', .6, .78, .3);
  }
  // the bubble vents
  for (const [x, y, z] of [[-7, 0, 4.5], [33, 8, 5]]) { drum((...p) => a.box(...p), x, z, y - .02, y + .07, 1.25, '#3a6a68', 'metal'); a.glow(x, y + .09, z, 1.2, .03, 1.2, '#c8fff0', 0, .78, 0); a.sparkle(x, y + 2.6, z, .9, ['#ffffff', '#bff2ff'], 7, 3); }
  /* floating things: candle jellies and fish */
  const jellies = [[-18, 17, 20], [18, 21, 4], [-10, 27, -30], [20, 33, -40], [-34, 24, -18], [16, 6, 34], [-16, 4, -6]].map(([x, y, z], i) => [x, y, z, a.group(x, y, z, (b, l) => { const c = ['#ff9ad8', '#9affea', '#ffd27a'][i % 3]; l.box(0, .2, 0, 1.3, .5, 1.3, c); l.box(0, .6, 0, .9, .4, .9, c, 'plain', 0, .78, 0); l.box(0, -.25, 0, .4, .5, .4, '#fff6d8'); for (let k = 0; k < 4; k++) b.box(Math.sin(k * PI / 2) * .42, -.7 - (k % 2) * .25, Math.cos(k * PI / 2) * .42, .1, 1.2, .1, c, 'cloth'); })]);
  a.anim((dt, t) => jellies.forEach(([x, y, z, g], i) => { g.position.set(x + Math.sin(t * .23 + i) * 1.4, y + Math.sin(t * .7 + i * 2) * .9, z); g.scale.y = 1 + Math.sin(t * 2.4 + i) * .12; }));
  const schools = [[-12, 24, -4, '#ffb03a', 9], [14, 12, 24, '#8ae0ff', 7], [2, 36, -30, '#ff7ab0', 11]].map(([x, y, z, c, r]) => [r, a.group(x, y, z, (b, l) => { for (let i = 0; i < 7; i++) { const q = i * .42, rr = r + (i % 3); b.box(Math.sin(q) * rr, (i % 4) * .45, Math.cos(q) * rr, .9, .34, .2, c, 'scale', 0, q, 0); b.box(Math.sin(q - .08) * rr, (i % 4) * .45, Math.cos(q - .08) * rr, .2, .5, .08, c, 'scale', 0, q, 0); l.box(Math.sin(q + .05) * (rr + .12), (i % 4) * .45 + .07, Math.cos(q + .05) * (rr + .12), .08, .08, .08, '#ffffff'); } })]);
  a.anim((dt, t) => schools.forEach(([r, g], i) => { g.rotation.y = t * (.22 - i * .04); }));
}
const cathedral = (() => {
  const sites = {
    a: S(0, 0, 12, 14, 12), b: S(-28, 10, 4, 14, 12), c: S(4, 16, -25, 14, 12), top: S(30, 28, -28, 6, 6), lm: S(30, 28, -31.4, 4, 2),
    hide: S(-4, -8, 2, 5, 5), npc: S(3.4, 0, 34), s0: S(-24, 10, -3.6), s1: S(-5.1, 16, -15.6)
  };
  const wall = (x0, z0, x1, z1, y) => [up(x0, z0, x1, z1, y), bare(x0, z0, x1, z1)];
  // the silted floor of a great church, its walls still standing round it
  const land = {
    cell: 1.5, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 35, skin: 'silt', rock: 'masonry',
    bands: [{ above: 5, skin: 'masonry2' }, { above: 13, skin: 'masonry' }, { above: 21, skin: 'masonry2' }],
    ops: [
      { op: 'bumps', shape: R(-40, 30, -10, 42), amp: .2, freq: .2 },
      // the walls of the church, low on the side you look in from
      ...wall(-45, -45, -40.5, 45, 25), ...wall(39, -45, 45, 45, 25), ...wall(-40.5, -45, 39, -37.5, 25), ...wall(-40.5, 42, 39, 45, 4),
      // the organ loft, the south transept, the crossing gallery and its porch, the window ledge and the bell tower
      lv(-40.5, -4.5, -19.5, 13.5, 10), lv(21, 0, 37.5, 15, 8), lv(-7.5, -33, 16.5, -18, 16), lv(-7.5, -18, 16.5, -7.5, 16),
      lv(-33, -33, -22.5, -22.5, 20), lv(22.5, -37.5, 39, -21, 28),
      // the gallery's screen: one door in it
      ...wall(-7.5, -18, 1.5, -16.5, 20), ...wall(7.5, -18, 16.5, -16.5, 20),
      // the passage into the tower, between walls, and the flooded shaft that climbs it
      lv(16.5, -27, 24, -22.5, 16), ...wall(16.5, -28.5, 22.5, -27, 23), ...wall(16.5, -22.5, 22.5, -21, 23), lv(22.5, -27, 28.5, -22.5, 16),
      // ways up: from the porch to the loft, from the nave to the transept, from the transept to the porch, and the fallen tower
      way([[-9, 0, 33], [-20, 4, 26], [-30, 8, 18], [-30, 10, 12]], 4.5, { skin: 'flags' }),
      way([[9, 0, 20], [19, 3, 20], [27, 6, 19], [29, 8, 13.5]], 4.5, { skin: 'flags' }),
      way([[22.5, 8, 4.5], [23, 11, -3], [19, 14, -9], [15, 16, -12]], 4.5, { skin: 'flags' }),
      // the crypt under the nave, its own shaft, and the long way out under the floor to the east
      hall(R(-9, -4.5, 3, 7.5), -8, 4.5, { skin: 'crypt' }),
      lv(-10.5, 1.5, -7.5, 6, -8),
      tunnel([[1.5, -8, 3], [12, -8, 8], [22, -4, 16], [28, 0, 22.5]], 4.5, 4, { skin: 'crypt' }),
      // the vault still standing over the nave
      { op: 'roof', shape: R(-13.5, 6, 13.5, 28.5), y: 13, thick: 2, under: 'ribs', skin: 'masonry' },
      { op: 'paint', shape: R(-13.5, 6, 13.5, 28.5), walk: false, y: 15 },
      tint(R(-12, 3, 12, 42), 'nave', { y: 0 }), tint(R(-40.5, -4.5, -19.5, 13.5), 'loft', { y: 10 }), tint(R(21, 0, 37.5, 15), 'flags', { y: 8 }),
      tint(R(-7.5, -33, 16.5, -18), 'nave', { y: 16 }), tint(R(-7.5, -18, 16.5, -7.5), 'flags', { y: 16 }), tint(R(-33, -33, -22.5, -22.5), 'loft', { y: 20 }),
      tint(R(22.5, -37.5, 39, -21), 'belfry', { y: 28 })
    ]
  };
  const pieces = [
    // the flying buttress from the loft to the gallery porch: the one thin way
    Br([-24, 10, -4.3], [-17, 13, -11.8], 2.4, { skin: 'buttress' }), O(-16, 13, -12.6, 2.2, { skin: 'buttress' }), Br([-14.4, 13, -12.8], [-7.3, 16, -13.2], 2.4, { skin: 'buttress' }),
    // the bubble column, thrown one way or the other by the valve
    { k: 'pad', id: 'bubbleC', x: -7, y: 0, z: 4.5, to: [-2.5, 16, -11], h: 4, kind: 'gust', when: { flag: 'cap', on: true } },
    { k: 'pad', id: 'bubbleB', x: -7, y: 0, z: 4.5, to: [-24, 10, 6], h: 4, kind: 'gust', when: { flag: 'cap', on: false } },
    // the crypt chain, the climb to the loft, and the lines home
    Climb([-10.5, 2.25], [-10.5, 5.25], -8, 0, PI / 2, 'cloth'),
    Climb([-19.5, -2], [-19.5, 4], 0, 10, PI / 2, 'cloth'),
    Zip([24.6, 28, -32], [-26, 20, -25], { speed: 13 }),
    Zip([-22.7, 20, -22.7], [-4.4, 0, 38.4], { shortcut: true, speed: 14 }),
    Zip([7, 16, -7.7], [5, 0, 36], { shortcut: true }),
    // the belfry, and the crab's confession box in the transept, with a high ledge only the slow water reaches
    Rm(33, 28, -31, 9, 9, { skin: 'belfry', h: 4, walls: 'nesw', doors: [{ side: 'w', w: 4 }, { side: 's', at: -1.5, w: 4 }] }),
    Rm(32.6, 8, 11.6, 4.4, 4.4, { skin: 'box', h: 3.6, roof: 'gable', doors: [{ side: 'w', w: 2.4, h: 2.6 }] }),
    D(33, 16, 9.4, 4, 2.6, { skin: 'gold', open: true }),
    // things that block
    ...blocks(.9, 1.4, CANDLES),
    ...[8.5, 10.8, 13.1, 15.4].flatMap(z => [Solid(-7.5, z, 1.6, 1, 0, 1.2), Solid(7.5, z, 1.6, 1, 0, 1.2)]),
    ...[7, 16, 26].flatMap(z => [Solid(-12.6, z, 1.4, 1.4, 0, 12), Solid(12.6, z, 1.4, 1.4, 0, 12)]),
    Solid(-39.4, 4, 1.8, 14.4, 10, 22), Solid(.4, 26.5, 3.4, 3.4, 0, 1.4), ...blocks(1.9, 1.8, [[-6.8, 0, 19.4], [-35.2, 10, -2.2], [12.6, 16, -12], [32, 8, 2.6]]),
    Solid(-7.4, -1.6, 2, 1.2, -8, -7), Solid(-7.4, 5.4, 2, 1.2, -8, -7),
    ...STUMPS.map(([x, z, h]) => Solid(x, z, 1.8, 1.8, 0, h))
  ];
  return {
    name: 'The Drowned Cathedral', line: 'Ring the bells and the sea remembers.', feel: 'enclosed',
    theme: { sky: ['#041428', '#1e6a7e'], fog: [44, 120], sun: '#c8fff0', light: [.56, .76, .84], air: ['#bff2ff', '#7ad8d0'], abyss: { type: 'dark', colors: ['#020c16', '#08303a', '#3ab0a0'] } },
    floorY: -16, palette: { top: '#6a9a9c', side: '#46686e', under: '#2a4048', trim: '#c8e8d8', pattern: 'stone' },
    skins: {
      silt: { top: '#4a7a7a', side: '#35585c', under: '#1c2a2e', trim: '#7ab8a8', pattern: 'sand' },
      masonry: { top: '#4a6a70', side: '#46686e', under: '#2a4048', trim: '#8ab8b0', pattern: 'brick' }, masonry2: { top: '#4a6a70', side: '#54787c', under: '#2a4048', trim: '#8ab8b0', pattern: 'brick' },
      flags: { top: '#7aa4a4', side: '#4a6a74', under: '#2a4048', trim: '#c8e8d8', pattern: 'stone' }, nave: { top: '#9ac0b8', side: '#4a6a74', under: '#2a4048', trim: '#d8b858', pattern: 'brick' },
      loft: { top: '#a88a6a', side: '#5a4638', under: '#32261e', trim: '#d8b858', pattern: 'wood' },
      buttress: { top: '#c0d8c8', side: '#68949a', under: '#35505a', trim: '#e8fff0', pattern: 'stone' }, belfry: { top: '#b8d0c0', side: '#5a8288', under: '#2a4048', trim: '#d8b858', pattern: 'brick' },
      crypt: { top: '#586a68', side: '#34484a', under: '#1c2a2e', trim: '#8affc8', pattern: 'brick' }, box: { top: '#8a6444', side: '#5a3a24', under: '#32261e', trim: '#d8b858', pattern: 'wood', roof: '#7a2a4a' },
      gold: { top: '#e0c070', side: '#9a7a34', under: '#5c4a24', trim: '#fff0b0', pattern: 'metal' }
    },
    land, pieces,
    start: [0, 0, 37], exit: [-30, 20, -25], hazard: null, cast: 'cathedral',
    flags: ['cap'],
    switches: [{ flag: 'cap', k: 'valve', at: [-7.4, 0, 8], mode: 'toggle' }, { flag: 'cap', k: 'valve', at: [-33.6, 10, 9.6], mode: 'toggle' }],
    volumes: [
      { k: 'grav', x: -7, y: 0, z: 4.5, w: 3, h: 17, d: 3, g: 8 },
      { k: 'wind', x: 33, y: 8, z: 5, w: 3, h: 7, d: 3, v: [0, 6.5, 0] },
      { k: 'grav', x: 33, y: 8, z: 6.4, w: 3.4, h: 12, d: 9, g: 8 },
      { k: 'grav', x: -30, y: 10, z: 4.5, w: 21, h: 10, d: 18, g: 11 },
      // the tower's shaft fills and empties: float up with it
      { k: 'water', id: 'tower', x: 26.25, z: -24.75, w: 4.5, d: 4.5, bed: 10, levels: [16.75, 28.5], level: { period: 16 }, deep: 'swim' },
      { k: 'dark', x: 0, y: -9, z: 0, w: 90, d: 90, h: 44, ambient: .6 }
    ],
    lights: [
      { at: [-5, 2.5, 33], r: 8 }, { at: [-7.6, 2.5, 20], r: 8 }, { at: [7.6, 2.5, 20], r: 8 }, { at: [0, 3, 8], r: 9 }, { at: [-30, 12.5, 4], r: 11 },
      { at: [-4.4, 18.5, -28], r: 9 }, { at: [12.4, 18.5, -28], r: 9 }, { at: [4, 18, -12], r: 9 }, { at: [30, 30.5, -30], r: 11 }, { at: [28, 11, 7], r: 10 },
      { at: [-4, -5.5, 2], r: 9 }, { at: [14, -5.5, 9], r: 6 }, { at: [-28, 22.5, -28], r: 9 }, { at: [26, 22, -24.5], r: 7 }, { at: [-28, 3, 36], r: 10 }, { at: [28, 3, 30], r: 9 }
    ],
    lantern: [3.6, 8.5],
    sites, graph: 'a|b > c > top', terraces: terracesOf(sites),
    marks: marksFrom(sites, [0, 0, 39.4, PI], [-30, 20, -28, 0]),
    gates: [
      { id: 'g1', x: 4.5, y: 16, z: -17.25, w: 6, yaw: 0, needs: ['a', 'b'], any: true },
      { id: 'g2', x: 19.5, y: 16, z: -24.75, w: 5, yaw: PI / 2, needs: ['c'] }
    ],
    mechanic: { id: 'bubbles', family: 'low gravity' },
    props: ['pew rows', 'air bells', 'organ pipes', 'font of pearls', 'candle jellies'],
    checkpoints: [[0, 0, 36], [0, 0, 12], [-28, 10, 4], [4, 16, -25], [28, 8, 8], [31, 28, -29], [-4, -8, 2], [-28, 20, -26], [4, 16, -11]],
    secrets: [[36.5, 28, -34.5], [33, 16, 9.4], [32.6, 8, 12]],
    chests: [[-7.2, -8, 6], [-38, 10, 11.6], [34, 16, 9], [-31, 20, -31]],
    nooks: [[-7.2, -8, 6], [-38, 10, 11.6], [34, 16, 9], [36.5, 28, -34.5], [32.6, 8, 12]],
    find: { id: 'crab', name: 'The Shy Crab', at: [32.6, 8, 11.6], r: 2, v: 'HOLD', p: { pads: [{ x: 31.8, y: 8, z: 11.6 }], n: 1, secs: 4, label: 'Hush, stand still and whisper' } },
    zones: [
      { x: 0, y: 0, z: 17, w: 26, d: 22, h: 9, pitch: .5, dist: 7.6 }, vista(0, 0, 31),
      { x: 26, y: 16, z: -24.75, r: 6, h: 14, pitch: .9, dist: 7.4 }
    ],
    arrive: { style: 'walk', name: 'The glass arch', prop: noProp },
    leave: { style: 'walk', name: 'The window ledge', hint: 'Step to the window', prop: noProp },
    art: a => {
      cathedralArt(a);
      tunnelLights(a, land, ['#8affc8', '#5ad8ff', '#c8fff0'], 4.2);
      // glowing anemones in the dark corners and round the crypt
      for (const [x, z, under, c] of [[-38, 40, 2, '#ff8ac8'], [36.5, 40, 2, '#8affc8'], [-38, 24, 2, '#8ae8ff'], [36.5, -34, 2, '#ffb05a'], [-38, -35, 2, '#c8a0ff'], [-10, -35.5, 2, '#8affc8'], [19, 4, 2, '#ff8ac8'], [-17, 12, 2, '#ffd27a'], [-8.4, -3.6, -5, '#8affc8'], [2, 6.6, -5, '#5ad8ff'], [36, 27, 2, '#c8a0ff'], [-16, -30, 2, '#5ad8ff']]) {
        const y = a.ground(x, z, under);
        if (!(y > -9.5)) continue;
        for (let i = 0; i < 6; i++) { const t = i * 1.05, rr = .16 + (i % 3) * .22, h = .5 + (i % 3) * .35; a.box(x + Math.sin(t) * rr, y + h / 2, z + Math.cos(t) * rr, .12, h, .12, '#2a6a6a', 'leaf', Math.cos(t) * .25, t, -Math.sin(t) * .25); a.glow(x + Math.sin(t) * (rr + h * .22), y + h + .06, z + Math.cos(t) * (rr + h * .22), .2, .2, .2, c, .6, t, .4); }
      }
    }
  };
})();

/* ===================================================================================================================
 * 45. THE HOURGLASS DESERT: a town round a giant hourglass. Flip it and the sand drains from one half to bury the
 * other: the buried shop opens and sand ramps rise to the roofs.
 * =================================================================================================================== */
const SANDSTONE = ['#c8905a', '#b87a4c', '#d8a46a'], CREAM = '#f4dcae', TEAL = '#2a9aa8', WOOD = '#8a5a2a';
// a sandstone house front with a doorway and windows, facing +z when yaw is 0
function house(a, x, y, z, w, h, yaw, k, awning) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v, o) => [x + u * c + o * s, y + v, z - u * s + o * c];
  a.box(...at(0, h / 2, 0), w, h, 1.6, SANDSTONE[k % 3], 'brick', 0, yaw, 0); a.box(...at(0, h + .2, 0), w + .4, .4, 2, CREAM, 'stone', 0, yaw, 0);
  for (let i = 0; i < Math.floor(w / 1.1); i++) if (i % 2 === 0) a.box(...at(-w / 2 + .55 + i * 1.1, h + .65, 0), .7, .5, 1.8, CREAM, 'stone', 0, yaw, 0);
  a.box(...at(0, 1.1, .82), 1.3, 2.2, .1, '#5a3418', 'wood', 0, yaw, 0);
  for (const e of [-1, 1]) { a.glow(...at(e * w * .3, h * .66, .83), .8, 1, .06, '#ffd27a', 0, yaw, 0); a.box(...at(e * w * .3, h * .66 + .65, .9), 1.2, .18, .3, TEAL, 'wood', 0, yaw, 0); }
  if (awning) for (let i = 0; i < 5; i++) a.box(...at(-1.6 + i * .8, 2.75, 1.5), .82, .14, 1.6, i % 2 ? '#f4ecd8' : awning, 'cloth', .28, yaw, 0);
}
function jar(a, x, y, z, s = 1, c = '#b85a3a') {
  drum((...p) => a.box(...p), x, z, y, y + .25 * s, .3 * s, c, 'stone'); drum((...p) => a.box(...p), x, z, y + .25 * s, y + 1 * s, .5 * s, c, 'stone', .26);
  drum((...p) => a.box(...p), x, z, y + 1 * s, y + 1.2 * s, .26 * s, c, 'stone'); drum((...p) => a.box(...p), x, z, y + 1.2 * s, y + 1.32 * s, .34 * s, TEAL, 'stone', .26);
}
function stall(a, x, y, z, c, yaw = 0) {
  const co = Math.cos(yaw), s = Math.sin(yaw), at = (u, v, o) => [x + u * co + o * s, y + v, z - u * s + o * co];
  a.box(...at(0, .5, 0), 2.6, 1, 1, WOOD, 'wood', 0, yaw, 0);
  for (const e of [-1, 1]) a.box(...at(e * 1.25, 1.5, -.4), .14, 3, .14, WOOD, 'wood', 0, yaw, 0);
  for (let i = 0; i < 6; i++) a.box(...at(-1.4 + i * .56, 3.05, 0), .58, .12, 1.7, i % 2 ? '#f4ecd8' : c, 'cloth', .22, yaw, 0);
  for (let i = 0; i < 6; i++) a.box(...at(-1 + i * .4, 1.15, .1), .34, .3, .34, ['#e8a020', '#c83a2a', '#6aa83a'][i % 3], 'plain', 0, i, 0);
}
function scorpionRock(a, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v, o) => [x + u * c + o * s, y + v, z - u * s + o * c];
  a.box(...at(0, .3, 0), 1.3, .6, 1.7, '#8a4a3a', 'scale', 0, yaw, 0); a.box(...at(0, .66, .2), .9, .3, 1, '#9a5a44', 'scale', 0, yaw, 0);
  for (let i = 0; i < 4; i++) a.box(...at(0, .6 + i * .3, -.8 - Math.sin(i * .9) * .35), .34, .34, .34, '#7a3a30', 'scale', 0, yaw, 0);
  a.box(...at(0, 1.6, -.65), .16, .4, .16, '#e8d0a0', 'bone', .7, yaw, 0);
  for (const e of [-1, 1]) { a.box(...at(e * .7, .25, 1.05), .4, .3, .7, '#9a5a44', 'scale', 0, yaw + e * .4, 0); for (let i = 0; i < 3; i++) a.box(...at(e * .85, .16, -.4 + i * .45), .5, .14, .12, '#7a3a30', 'scale', 0, yaw, e * -.3); }
}
function mirror(a, x, y, z, yaw) {
  a.box(x, y + .9, z, .18, 1.8, .18, WOOD, 'wood');
  a.box(x, y + 2.3, z, 1.3, 1.3, .2, '#d8b040', 'metal', 0, yaw, PI / 4); a.glow(x + Math.sin(yaw) * .13, y + 2.3, z + Math.cos(yaw) * .13, .85, .85, .05, '#d8f8ff', 0, yaw, PI / 4);
}
function palm(a, x, y, z, h, lean, F) {
  let px = x, py = y;
  for (let i = 0; i < h; i++) { a.box(px, py + .5, z, .6 - i * .03, 1.05, .6 - i * .03, i % 2 ? '#8a6a3a' : '#9a7a44', 'bark', 0, i, -lean); px += lean * .9; py += .95; }
  for (let k = 0; k < 6; k++) { const t = k / 6 * TAU; a.box(px + Math.sin(t) * 1.5, py + .25, z + Math.cos(t) * 1.5, .9, .16, 3, k % 2 ? '#4aa85a' : '#3a9048', 'leaf', .32, t, 0); a.box(px + Math.sin(t) * 3, py - .35, z + Math.cos(t) * 3, .6, .14, 1.4, '#3a9048', 'leaf', .75, t, 0); }
  for (const e of [-.3, .3]) a.box(px + e, py - .15, z + .2, .42, .46, .42, '#7a4a20', 'bark');
}
// the four posts of the crown over the top cap
const CROWN = [0, 1, 2, 3].map(k => [2 + Math.sin(k * PI / 2 + PI / 4) * 5.6, -34 + Math.cos(k * PI / 2 + PI / 4) * 5.6]);
// the town's floors: a sun court, a watered garden, a great sundial, the upper bulb itself and roofs spread with carpets
function hourglassFloors(a) {
  /* drowned street: broken flagstones round a tiled sun */
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const x = -25.2 + i * 1.8 + (j % 2) * .5, z = 2.8 + j * 1.8;
    if (Math.hypot(x + 18, z - 10) < 4.6 || (i * 7 + j * 11) % 9 === 0) continue;
    flat(a, x, 0, z, 1.55 - ((i + j) % 3) * .14, 1.55 - ((i * 2 + j) % 3) * .14, ['#d8a878', '#c89468', '#e0b888'][(i * 5 + j * 3) % 3], ((i + j * 2) % 5 - 2) * .05, 0, 'stone');
  }
  blot(a, -18, 0, 10, 4.3, '#f4dcae', 1); blot(a, -18, 0, 10, 3.7, TEAL, 3);
  for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; for (let i = 0; i < 3; i++) flat(a, -18 + Math.sin(t) * (2 + i * .55), 0, 10 + Math.cos(t) * (2 + i * .55), .8 - i * .26, .6, '#ffc040', t, 5 + k * .05); }
  blot(a, -18, 0, 10, 1.7, '#ffd860', 6); blot(a, -18, 0, 10, 1.1, '#e88830', 8);
  for (const e of [-.45, .45]) flat(a, -18 + e, 0, 9.7, .26, .26, '#5a2a10', 0, 10); flat(a, -18, 0, 10.5, .9, .18, '#5a2a10', 0, 10);
  /* oasis: channels of water between flower beds */
  const ditch = (x0, z0, x1, z1, k) => { stroke(a, x0, z0, x1, z1, 6, 1, '#d8c098', k); stroke(a, x0, z0, x1, z1, 6, .55, '#2ab8d0', k + 3); };
  ditch(30.6, 20.6, 17.4, 20.6, 0); ditch(27.2, 20.6, 27.2, 11, .2); ditch(20.6, 20.6, 20.6, 11, .4); ditch(27.2, 11.6, 20.6, 11.6, .6);
  for (const [x, z, w, d] of [[18, 14.6, 3.6, 8], [23.9, 16.1, 4.6, 6.6], [29.8, 13.4, 3.4, 8.4], [23.9, 9.8, 5, 1.6]]) {
    panel(a, x, 6, z, w, d, '#5a7a3a', '#8a5a34', .22);
    for (let u = -w / 2 + .5; u < w / 2; u += .9) for (let v = -d / 2 + .5; v < d / 2; v += .9) { flat(a, x + u, 6, z + v, .42, .42, '#7ab04a', PI / 4, 2); flat(a, x + u, 6, z + v, .16, .16, ['#ff6a8a', '#ffd23d', '#f4f0ff'][Math.abs(Math.round(u * 3 + v * 5)) % 3], 0, 3); }
  }
  /* glass waist: the sundial the whole town tells the time by */
  blot(a, 4, 14, -12, 6.4, '#8a5a2a', 0); blot(a, 4, 14, -12, 5.8, '#f4dcae', 2);
  for (let k = 0; k <= 12; k++) {
    const t = PI / 2 + k / 12 * PI, x = Math.sin(t), z = Math.cos(t);
    stroke(a, 4 + x * 1.4, -10 + z * 1.4, 4 + x * 5.6, -10 + z * 5.6, 14, k % 3 ? .12 : .24, '#8a5a2a', 4 + k * .05);
    for (let j = 0; j < 1 + k % 4; j++) flat(a, 4 + x * 6.1 + z * (j - (k % 4) / 2) * .3, 14, -10 + z * 6.1 - x * (j - (k % 4) / 2) * .3, .16, .62, '#2a3a6a', t, 6);
  }
  for (let i = 0; i < 6; i++) { const u = i / 6; flat(a, 4 + 3.7 * (u + .08), 14, -10 - 3.5 * (u + .08), 1.3 - u * 1.05, 1, '#5a3a4a', PI * .26, 5); }
  blot(a, 4, 14, -10, 1, TEAL, 7); blot(a, 4, 14, -10, .55, '#d8b040', 9);
  floorWord(a, 'N', 4, 14, -18.6, .22, '#8a2a20');
  for (let i = 0; i < 5; i++) flat(a, 4, 14, -7.6 + i * .8, .5, .5, i % 2 ? '#d8b040' : TEAL, PI / 4, 6);
  /* the top of the glass: you stand on the upper bulb and see the sand still up there */
  blot(a, 2, 26, -34, 5.2, '#a8d8e8', 0);
  for (const [dx, dz, r, c, k] of [[.5, .3, 4, '#e8b450', 2], [-.3, -.2, 3, '#f0c060', 4], [.1, .1, 1.9, '#d89c40', 6], [0, 0, .9, '#8a5a2a', 8], [0, 0, .4, '#3a2410', 10]]) blot(a, 2 + dx, 26, -34 + dz, r, c, k);
  for (let k = 0; k < 8; k++) { const t = k / 8 * TAU + .2; stroke(a, 2 + Math.sin(t) * 1.1, -34 + Math.cos(t) * 1.1, 2 + Math.sin(t) * 5.5, -34 + Math.cos(t) * 5.5, 26, .14, '#ffffff', 11 + k * .05); }
  /* roof row: carpets spread out to air */
  for (const [x, z, w, d, yaw, c, e] of [[25.6, -15.4, 5.4, 3.4, .25, '#a8304a', '#f4dcae'], [30.6, -20.6, 4.2, 5.6, -.18, '#2a5a9a', '#ffd860'], [24, -21.6, 3.6, 3.6, .7, '#3a8a5a', '#f4dcae'], [31, -13.4, 3, 2.6, -.5, '#8a4ab8', '#ffd860']]) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    panel(a, x, 10, z, w, d, c, e, .2, yaw);
    panel(a, x, 10, z, w - 1.1, d - 1.1, c, e, .12, yaw, 2);
    flat(a, x, 10, z, Math.min(w, d) * .4, Math.min(w, d) * .4, e, yaw + PI / 4, 4);
    for (let u = -w / 2 + .2; u < w / 2; u += .5) for (const g of [-1, 1]) { const [px, pz] = at(u, g * (d / 2 + .42)); flat(a, px, 10, pz, .14, .36, e, yaw, 1); }
  }
  /* the caravan's carpet at the start and hoof prints out to the camels */
  panel(a, -34, 4, 32.6, 4.4, 6, '#a8304a', '#ffd860', .24); for (let z = 30.6; z < 35; z += 1.4) { flat(a, -34, 4, z, 1.3, 1.3, TEAL, PI / 4, 3); flat(a, -34, 4, z, .55, .55, '#ffd860', PI / 4, 4); }
  for (let i = 0; i < 11; i++) { const u = i / 11, x = -34.6 - u * 3.6 + (i % 2) * .7, z = -22.4 - u * 7.4; blot(a, x, 12, z, .26, '#8a5a3a', 1); }
  blot(a, -41, 12, -27, 1.2, TEAL, 1); for (let k = 0; k < 4; k++) flat(a, -41, 12, -27, .3, 2.8, '#ffd860', k * PI / 4, 3 + k * .2);
}
// things the sand has not quite swallowed in the buried shop (they stand on the floor when it drains away)
function buried(a) {
  const F = -6;
  for (const [x, z, s] of [[-31.4, -23.6, 1], [-28.8, -16.8, .75]]) { drum((...p) => a.box(...p), x, z, F, F + .75 * s, .75 * s, '#8a5a2a', 'wood'); a.box(x, F + .78 * s, z, 1.1 * s, .05, 1.1 * s, '#f4ecd8', 'plain', 0, .4, 0); a.box(x, F + .82 * s, z - .2 * s, .09, .03, .5 * s, '#2a2038'); a.box(x + .18 * s, F + .82 * s, z, .4 * s, .03, .09, '#2a2038'); }
  for (const [x, z, t] of [[-35.7, -15.9, .5], [-33.2, -24, -.3]]) { a.box(x, F + .35, z, .16, 1.7, .16, WOOD, 'wood', t, 0, .4); a.box(x + .7, F + .25, z, .16, 1.4, .16, WOOD, 'wood', -t, 0, -.5); }
  // drifts and ripples, so the sand lying in the room reads as sand and not as a missing floor
  for (const [x, z, w, d] of [[-35, -16.6, 2.4, 1.6], [-28.6, -23.2, 1.8, 2.2], [-34.6, -23.6, 2.2, 1.2]]) { a.box(x, F + .24, z, w, .48, d, '#e8c47c', 'sand', 0, .3, 0); a.box(x + .1, F + .5, z, w * .55, .14, d * .55, '#f4d498', 'sand', 0, -.2, 0); }
  for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) a.box(-34.2 + k * 2.3 + (i % 2) * .6, F + .2 + i * .001, -22.6 + i * 1.15, 1.6, .42 + (k % 2) * .004, .16, '#b8925a', 'sand', 0, (i % 3) * .12 - .12, 0);
  for (const [x, z] of [[-30, -24], [-28.2, -23.8], [-35.7, -19.6]]) { a.box(x, F + .45, z, .5, .9, .5, '#b85a3a', 'stone', .2, .5, .3); a.box(x, F + .92, z, .34, .16, .34, TEAL, 'stone', .2, .5, .3); }
}
function hourglassArt(a) {
  const F = -16, hx = 2, hz = -34;
  hourglassFloors(a); buried(a);
  // the old minaret the sandway winds round
  for (let y = 0, i = 0; y < 16.5; y += 2.6, i++) drum((...p) => a.box(...p), -15, -8, y, y + 2.62, 4.2 - Math.max(0, y) * .03, SANDSTONE[i % 3], 'brick', i * .1);
  for (const [y, r_, c] of [[3, 4.7, CREAM], [10, 4.5, TEAL], [16.5, 4.6, CREAM]]) drum((...p) => a.box(...p), -15, -8, y, y + .5, r_, c, 'stone', .26);
  for (let i = 0; i < 5; i++) drum((...p) => a.box(...p), -15, -8, 17 + i * .9, 17.9 + i * .9, 3.6 - i * .7, i % 2 ? '#3ab0bc' : TEAL, 'roof', i * .26);
  a.box(-15, 22.4, -8, .2, 1.8, .2, '#d8b040', 'metal');
  for (let k = 0; k < 4; k++) { const t = k * PI / 2 + PI / 4; for (const y of [5.5, 12.5]) a.glow(-15 + Math.sin(t) * 3.9, y, -8 + Math.cos(t) * 3.9, .8, 1.5, .1, '#ffd27a', 0, t, 0); }
  /* the hourglass: taller than any tower */
  drum((...p) => a.box(...p), hx, hz, F, -5, 7.4, SANDSTONE[1], 'brick');
  for (const y of [-5, 25.2]) { drum((...p) => a.box(...p), hx, hz, y - .9, y - .2, y > 0 ? 6.6 : 8, WOOD, 'wood', .26); drum((...p) => a.box(...p), hx, hz, y - .2, y + .2, y > 0 ? 6.9 : 8.4, '#d8b040', 'metal'); }
  for (let k = 0; k < 4; k++) { const t = k * PI / 2 + PI / 4, x = hx + Math.sin(t) * 6.6, z = hz + Math.cos(t) * 6.6; a.box(x, 9.4, z, .9, 29, .9, '#d8b040', 'metal', 0, t, 0); for (const y of [-2, 10.2, 22]) a.box(x, y, z, 1.4, .9, 1.4, WOOD, 'wood', 0, t, 0); }
  // the two glass bulbs, drawn as curved ribs and thin rings; sand heaped within
  const radius = y => y < 10.2 ? 1 + 4.9 * Math.sin(Math.min(1, (10.2 - y) / 9) * PI / 2) * (y < -1 ? Math.max(.6, (y + 4.6) / 3.6) : 1) : 1 + 4.9 * Math.sin(Math.min(1, (y - 10.2) / 9) * PI / 2) * (y > 21 ? Math.max(.6, (24.4 - y) / 3.4) : 1);
  for (let k = 0; k < 10; k++) {
    const t = k / 10 * TAU + .31;
    let last = null;
    for (let y = -4.4; y <= 24.3; y += 1.6) { const r = radius(y), p = [hx + Math.sin(t) * r, y, hz + Math.cos(t) * r]; if (last) beam((...v) => a.box(...v), last, p, .14, '#bfe8ff', 'plain'); last = p; }
  }
  for (const y of [-2.4, 1.4, 6, 10.2, 14.4, 19, 22.8]) { const r = radius(y); for (let i = 0; i < 20; i++) { const t = i / 20 * TAU; a.box(hx + Math.sin(t) * r, y, hz + Math.cos(t) * r, TAU * r / 20 * .96, .14, .12, y === 10.2 ? '#d8b040' : '#bfe8ff', 'plain', 0, t, 0); } }
  for (let y = -4.6, i = 0; y < 2.4; y += .8, i++) drum((...p) => a.box(...p), hx, hz, y, y + .82, Math.max(.6, 4.8 - i * .55), i % 2 ? '#f0c060' : '#e8b450', 'sand', i * .2);
  for (let y = 11, i = 0; y < 17.6; y += .8, i++) drum((...p) => a.box(...p), hx, hz, y, y + .82, Math.min(radius(y + .4) - .45, 1 + i * .62), i % 2 ? '#f0c060' : '#e8b450', 'sand', i * .2);
  const grains = a.group(hx, 0, hz, (b, l) => { for (let i = 0; i < 26; i++) l.box(Math.sin(i * 2.4) * .14, i * .34, Math.cos(i * 1.7) * .14, .22, .3, .22, i % 3 ? '#ffd870' : '#fff0b8'); });
  grains.position.y = 2;
  a.anim((dt, t) => { grains.position.y = 2 - (t * 3 % .34); });
  a.sparkle(hx, 2.6, hz, 2.4, ['#ffd870', '#fff0b8'], 6, .8);
  // the crown above the top cap
  for (const [x, z] of CROWN) { a.box(x, 29.2, z, .5, 7, .5, '#d8b040', 'metal'); a.glow(x, 33, z, .9, .9, .9, '#8ae8ff', .6, .78, 0); }
  // the sundial gnomon on the neck side
  a.box(hx, 12.6, -23.6, 2.6, .7, 2.6, '#d8b040', 'metal', 0, .78, 0);
  /* caravan stop: tents, jars and the glass-neck road */
  for (const [x, z, c] of [[-39.6, 28, '#c83a4a'], [-28.6, 36.4, '#3a6ab8']]) { for (let i = 0; i < 4; i++) a.box(x, 4.4 + i * .8, z, 3 - i * .7, .82, 3 - i * .7, i % 2 ? '#f4ecd8' : c, 'cloth', 0, .1 * i, 0); a.box(x, 8, z, .12, 1.2, .12, WOOD); }
  jar(a, -38.2, 4, 35.8, 1.2); jar(a, -37, 4, 36.4, .8, '#c87a44'); mirror(a, -29.8, 4, 28, -.7);
  /* drowned street: sand-coloured houses round a clear square, awning stalls */
  house(a, -22, 0, 1.9, 6, 5, 0, 0, '#c83a4a'); house(a, -18, 0, 1.9, 3.6, 4.4, 0, 1); house(a, -26.4, 0, 10.6, 4.4, 4.6, PI / 2, 2, '#3a9a6a');
  stall(a, -22.6, 0, 17.4, '#c83a4a', PI); stall(a, -16, 0, 17.4, '#3a6ab8', PI); jar(a, -11, 0, 17.6); jar(a, -11.2, 0, 16.2, .7, '#c87a44'); jar(a, -25.6, 0, 3, .9);
  // beetle trails: little blue beetles on a dotted line
  for (let i = 0; i < 22; i++) { const x = -25 + i * .72, z = 14.6 + Math.sin(i * .6) * 1.5; a.box(x, .012, z, .22, .016, .16, '#9a6a3a'); if (i % 5 === 0) { a.box(x, .07, z, .4, .12, .56, '#2a6ad8', 'metal', 0, 1.2, 0); a.glow(x + .2, .12, z, .08, .04, .08, '#8ae8ff'); } }
  /* oasis: water, palms, tents */
  a.box(31.8, 6.012, 20.6, 2.6, .02, 4.6, '#3ac8d8'); a.glow(31.8, 6.03, 20.6, 1.6, .012, 3, '#8af0f0'); for (let i = 0; i < 10; i++) a.box(30.5 + (i % 2) * 2.6, 6.14, 18.6 + Math.floor(i / 2) * 1.05, .5, .28, .8, i % 2 ? '#d8b888' : '#c8a878', 'stone', 0, i, 0);
  palm(a, 33.4, 6, 18, 7, -.12, F); palm(a, 33.4, 6, 23.6, 5, .14, F); palm(a, 16, 6, 23.8, 6, -.16, F);
  stall(a, 20, 6, 9.2, '#3a9a6a', 0); jar(a, 16.4, 6, 9.4, 1.1);
  /* glass waist: the square round the neck */
  mirror(a, 12.6, 14, -4.6, -.8); jar(a, -4.4, 14, -4.6); jar(a, -3.2, 14, -4.4, .75, '#c87a44'); stall(a, 12.2, 14, -12, '#8a4ab8', -PI / 2);
  for (const x of [-4.8, 12.8]) { a.box(x, 16.4, -19.8, .8, 4.8, .8, SANDSTONE[2], 'brick'); a.box(x, 19, -19.8, 1.2, .4, 1.2, CREAM, 'stone'); a.glow(x, 19.7, -19.8, .6, .9, .6, '#ffb83a', 0, PI / 4, 0); }
  /* roof row: flat roofs, domes, washing lines */
  for (const [x, z, k] of [[34, -12.4, 0], [34, -23.6, 1]]) { a.box(x, 11.2, z, 2.4, 2.4, 2.4, SANDSTONE[k], 'brick'); for (let i = 0; i < 4; i++) drum((...p) => a.box(...p), x, z, 12.4 + i * .5, 12.9 + i * .5, 1.3 - i * .3, i % 2 ? TEAL : '#3ab0bc', 'roof', i * .26); a.box(x, 14.8, z, .1, 1, .1, '#d8b040', 'metal'); }
  house(a, 24, 10, -11, 4, 2.6, PI, 1); jar(a, 24.6, 10, -24.6); jar(a, 25.8, 10, -24.8, .8, '#c87a44'); mirror(a, 34.6, 10, -18, -PI / 2);
  beam((...v) => a.box(...v), [34.8, 14, -12.4], [34.8, 14, -23.6], .08, '#d8c8a0', 'cloth', 1, 10);
  for (let i = 1; i < 10; i++) a.box(34.8, 13.2 - Math.sin(i / 10 * PI) * 1, -12.4 - i * 1.12, .06, .9, .8, ['#c83a4a', '#f4ecd8', '#3a6ab8', '#e8a020'][i % 4], 'cloth');
  /* camel gate: two stone camels and banners */
  for (const e of [-1, 1]) {
    const x = -39 + e * 4.6, z = -30.2;
    a.box(x, 14.6, z, 1.6, 1.6, 3.2, '#d8a864', 'stone'); a.box(x, 15.8, z - .2, 1, .9, 1.4, '#c89a58', 'stone'); for (const u of [-.55, .55]) for (const v of [-1.2, 1.2]) a.box(x + u, 12.9, z + v, .42, 1.6, .42, '#c89a58', 'stone');
    a.box(x, 16, z + 1.9, .7, 2.2, .7, '#d8a864', 'stone', -.45, 0, 0); a.box(x, 17.2, z + 2.6, .8, .75, 1.3, '#d8a864', 'stone'); a.box(x, 15.3, z, 1.8, .2, 2, e > 0 ? '#c83a4a' : '#3a6ab8', 'cloth');
  }
  /* buried shop: shelves of old clocks and the weather bird */
  for (let i = 0; i < 4; i++) { a.box(-35.7, -5.3 + (i % 2) * .5, -23.4 + i * 1.4, .7, 1.4, 1, WOOD, 'wood'); a.glow(-35.3, -4.9 + (i % 2) * .5, -23.4 + i * 1.4, .05, .6, .6, '#f4ecd8', PI / 4, 0, 0); }
  a.box(-29, -5.5, -23.4, .8, 1, .8, '#d8b040', 'metal'); a.box(-29, -4.6, -23.4, .6, .6, .8, '#3ab0bc', 'scale'); a.box(-29, -4.15, -23.1, .45, .45, .45, '#3ab0bc', 'scale'); a.box(-29, -4.15, -22.75, .2, .14, .3, '#ffb347'); a.box(-29, -4.6, -24, .18, .2, .8, '#2a8a98', 'scale', -.5, 0, 0);
  /* sleeping scorpions guard the long northern road */
  for (const [x, z, yaw] of [[24.6, -36, 1.2], [-20, -28, .4], [-6, 30, -.8], [6, -2, 2.4]]) { const y = a.ground(x, z); if (y > -3) scorpionRock(a, x, y, z, yaw); }
  /* far dunes, ruined arches and a low sun */
  for (let i = 0; i < 22; i++) { const t = i / 22 * TAU, r = 62 + (i % 3) * 9, x = Math.sin(t) * r, z = Math.cos(t) * r - 6; for (let k = 0; k < 3; k++) a.far(x, F + 1.5 + k * 3 + (i % 4), z, 22 - k * 6, 3.2, 14 - k * 3.4, k % 2 ? '#d8a468' : '#c8945c', 'sand', 0, t, 0); }
  for (let k = 0; k < 2; k++) a.glow(-44, 26, -92, 12 - k * 3, 12 - k * 3, .4 + k * .2, k ? '#fff0c0' : '#ffb060', 0, 0, k * PI / 4);
}
const hourglass = (() => {
  const sites = {
    a: S(-18, 0, 10, 14, 12), b: S(24, 6, 16, 14, 12), c: S(4, 14, -12, 14, 12), top: S(2, 26, -34, 6, 6), lm: S(2, 14, -18.6, 4, 3),
    hide: S(-32, -6, -20, 5, 5), npc: S(-31, 4, 30), s0: S(20.6, 10, -16), s1: S(13.4, 14, -14)
  };
  const wall = (x0, z0, x1, z1, y) => [up(x0, z0, x1, z1, y), bare(x0, z0, x1, z1)];
  const dune = (x, z, rr, y) => ({ op: 'hill', at: [x, z], r: rr, y, r1: rr * .15, rough: .4 });
  const rise = { flag: 'flip', on: true };
  // dunes and sandstone mesas over a town the sand swallowed
  const land = {
    cell: 1.5, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 45, skin: 'dune', rock: 'sandstone',
    bands: [{ above: 3, skin: 'sandstone2' }, { above: 8, skin: 'sandstone' }, { above: 13, skin: 'sandstone3' }, { above: 19, skin: 'sandstone2' }],
    ops: [
      { op: 'bumps', shape: R(-45, 24, 45, 45), amp: .16, freq: .2 },
      dune(-40, 4, 8, 3.6), dune(37, 36, 9, 4), dune(-12, 41, 8, 2.6), dune(14, 40, 9, 3), dune(38, -38, 9, 4.2), dune(-38, -40, 8, 3), dune(-15, -28, 12, 4.8), dune(3, 38, 11, 4.6), dune(26, -39, 10, 4.4), dune(42, -2, 8, 3.6), dune(-40, 16, 8, 3.6),
      // the caravan stop, the oasis, the glass waist, its porch, the roofs, the camel gate and the minaret's footing
      lv(-42, 27, -27, 40.5, 4), lv(15, 7.5, 34.5, 25.5, 6), lv(-6, -21, 10.5, -3, 14), lv(12, -12, 18, -6, 14), lv(12, -15, 13.5, -12, 14), lv(19.5, -27, 37.5, -10.5, 10), lv(-45, -33, -33, -21, 12),
      // the porch's screen and its one door
      lv(10.5, -12, 12, -6, 14), ...wall(10.5, -21, 12, -12, 19), ...wall(10.5, -6, 12, -3, 19),
      // the drowned street, its sunk ruins and the pit before the buried shop
      lv(-27, 1.5, -9, 19.5, 0), lv(-36, -15, -27, -3, -6), lv(34.5, 27, 43.5, 39, -5),
      // sand ramps: down to the drowned street, up to the porch from either side, up to the roofs
      way([[-34, 4, 28.5], [-33, 2, 19], [-26.5, 0, 14]], 4.5, { skin: 'ramp' }),
      way([[-12, 0, 1], [-4, 4, 1.5], [6, 7, 0], [14, 11, -1.5], [15.5, 14, -8.5]], 4.5, { skin: 'ramp' }),
      way([[18, 6, 9], [21, 10, 0], [16, 14, -8.5]], 4.5, { skin: 'ramp' }),
      way([[33, 6, 9], [38, 8, 0], [35, 10, -11]], 4.5, { skin: 'ramp' }),
      way([[-27, 0, 4], [-37, -2, 2], [-40, -5, -6], [-35, -6, -9]], 4.5, { skin: 'ramp' }),
      way([[28, 0, 42.75], [39, -5, 38]], 4.5, { skin: 'ramp' }),
      // the long ways round the glass and home along the dune ridge
      way([[4, 14, -20], [12, 17, -29], [9, 20, -40], [-2, 23, -42], [-6, 24.5, -37.5], [-3.5, 26, -34.5]], 4.5, { skin: 'ramp' }),
      way([[-3, 26, -31], [-12, 24, -30], [-22, 20, -35], [-30, 16.5, -37], [-35, 14, -35], [-37.5, 12, -30.5]], 4.8, { skin: 'ramp' }),
      // the buried shop and the buried stair out of it
      hall(R(-37.5, -25.5, -27, -15), -6, 4.4, { skin: 'shop' }),
      tunnel([[-31.5, -6, -13.5], [-31.5, -6, -18]], 4.5, 3.6, { skin: 'shop' }),
      tunnel([[-28.5, -6, -21], [-21, -3.5, -20], [-15, -.5, -17], [-10, 0, -13]], 4.5, 3.8, { skin: 'shop' }),
      // a ruined pinnacle only the well rope reaches
      lv(40.5, 12, 45, 19.5, 4),
      tint(R(-42, 27, -27, 40.5), 'stone', { y: 4 }), tint(R(-27, 1.5, -9, 19.5), 'street', { y: 0 }), tint(R(15, 7.5, 34.5, 25.5), 'oasis', { y: 6 }),
      tint(R(-6, -21, 10.5, -3), 'waist', { y: 14 }), tint(R(10.5, -15, 18, -6), 'waist', { y: 14 }), tint(R(19.5, -27, 37.5, -10.5), 'roofs', { y: 10 }),
      tint(R(-45, -33, -33, -21), 'stone', { y: 12 }), tint(R(40.5, 12, 45, 19.5), 'roofs', { y: 4 })
    ]
  };
  const pieces = [
    // the upper bulb you stand on
    O(2, 26, -34, 6, { skin: 'gilt' }),
    // the rope bridge over the dunes, and the sun-bleached beam from the roofs to the porch (the thin way)
    Br([-27.4, 4, 32], [15.3, 6, 22], 3, { skin: 'rope', sag: .7 }),
    Br([19.8, 10, -18], [13.6, 14, -14], 2.6, { skin: 'beam', sag: .1 }),
    // well ropes: over to the pinnacle and, from the roofs, out to the minaret's gallery
    { k: 'vineswing', pivot: [37.5, 15, 15], a: [34, 6, 15], b: [42, 4, 15], dur: 1.6, style: 'rope' },
    Climb([22, -10.5], [26, -10.5], 0, 10, 0, 'cloth'),
    // the sand geyser beside the minaret, and the lift of sand in the well by the oasis
    { k: 'pad', kind: 'geyser', x: -22, y: 0, z: 3, to: [-31, 4, 29], h: 4, every: 5 },
    Zip([-2, 26, -30], [-10.8, 0, 13.6], { shortcut: true, speed: 14 }),
    Zip([-37, 12, -22.5], [-36, 4, 29], { shortcut: true }),
    // the shop's own front door, shut until the glass is turned
    { k: 'wall', a: [-34.5, -6, -15.2], b: [-28.5, -6, -15.2], h: 3.4, skin: 'shop', doors: [{ at: 3, w: 3, h: 3, when: { flag: 'flip' } }] },
    // things that block
    { k: 'column', x: -15, z: -8, r: 4.3, y0: 0, y1: 16.5, hide: true },
    ...blocks(1.1, 1.4, [[-38.2, 4, 35.8], [-37, 4, 36.4], [-11, 0, 17.6], [-11.2, 0, 16.2], [-25.6, 0, 3], [16.4, 6, 9.4], [-4.4, 14, -4.6], [-3.2, 14, -4.4], [24.6, 10, -24.6], [25.8, 10, -24.8]]),
    ...blocks(1, 3, [[-29.8, 4, 28], [34.6, 10, -18]]), ...blocks(3, 2, [[-39.6, 4, 28], [-28.6, 4, 36.4]]),
    ...blocks(.5, 4, CROWN.map(([x, z]) => [x, 26, z])),
    Solid(-22, 1.9, 6.2, 1.7, 0, 5.4), Solid(-18, 1.9, 3.6, 1.7, 0, 4.8), Solid(-26.4, 10.6, 1.7, 4.6, 0, 5),
    Solid(-22.6, 17.4, 2.7, 1.1, 0, 1.1), Solid(-16, 17.4, 2.7, 1.1, 0, 1.1), Solid(20, 9.2, 2.7, 1.1, 6, 7.1),
    Solid(31.7, 20.6, 3.2, 4.8, 6, 6.4), Solid(33.4, 18, .8, .8, 6, 10), Solid(33.4, 23.6, .8, .8, 6, 9), Solid(16, 23.8, .8, .8, 6, 9),
    Solid(24, -11, 4, 1.7, 10, 13), Solid(34, -12.4, 2.4, 2.4, 10, 12.4), Solid(34, -23.6, 2.4, 2.4, 10, 12.4),
    Solid(-43.6, -30.2, 1.8, 3.4, 12, 16), Solid(-34.4, -30.2, 1.8, 3.4, 12, 16),
    Solid(-31.4, -23.6, 1.5, 1.5, -6, -5.2), Solid(-28.8, -16.8, 1.1, 1.1, -6, -5.4)
  ];
  return {
    name: 'The Hourglass Desert', line: 'Turn the glass and the streets change places.', feel: 'open',
    theme: { sky: ['#4a2a6a', '#ffb87a'], fog: [58, 160], sun: '#ffd9a0', light: [.76, .66, .56], air: ['#ffd9a0'], abyss: { type: 'water', colors: ['#a87048', '#c89a60', '#e8c488'] } },
    floorY: -16, palette: { top: '#e8c088', side: '#b87a50', under: '#7a4a30', trim: '#fff0c0', pattern: 'sand' },
    skins: {
      dune: { top: '#e8c47c', side: '#c8945c', under: '#8a5a34', trim: '#f8dca0', pattern: 'sand' },
      sandstone: { top: '#c8905a', side: '#b87a4c', under: '#7a4a30', trim: '#f4dcae', pattern: 'brick' }, sandstone2: { top: '#c8905a', side: '#cc9460', under: '#7a4a30', trim: '#f4dcae', pattern: 'brick' },
      sandstone3: { top: '#c8905a', side: '#a86a44', under: '#6a3a28', trim: '#f4dcae', pattern: 'brick' }, ramp: { top: '#f4d498', side: '#c8945c', under: '#8a5a34', trim: '#fff0c0', pattern: 'sand' },
      stone: { top: '#e8c890', side: '#b87a50', under: '#7a4a30', trim: '#fff0c0', pattern: 'stone' }, street: { top: '#d8a878', side: '#b87a50', under: '#7a4a30', trim: '#fff0c0', pattern: 'stone' },
      oasis: { top: '#a8c078', side: '#b87a50', under: '#7a4a30', trim: '#fff0c0', pattern: 'sand' }, waist: { top: '#e0b878', side: '#8a5a2a', under: '#5a3418', trim: '#d8b040', pattern: 'brick' },
      gilt: { top: '#8cc8dc', side: '#a87820', under: '#6a4a10', trim: '#fff4b0', pattern: 'metal' }, roofs: { top: '#d89870', side: '#a86a44', under: '#6a3a28', trim: '#f4dcae', pattern: 'brick' },
      shop: { top: '#a8805a', side: '#7a5438', under: '#4a2e1e', trim: '#d8b888', pattern: 'brick', roof: '#2a9aa8' }, beam: { top: '#9a5c3c', side: '#6a3c22', under: '#4a2814', trim: '#f4dcae', pattern: 'wood' },
      rope: { top: '#a86040', side: '#6a3a24', under: '#3a2014', trim: '#f4dcae', pattern: 'wood' }
    },
    land, pieces,
    start: [-34, 4, 33], exit: [-39, 12, -27.4], hazard: null, cast: 'hourglass',
    flags: ['flip'],
    switches: [
      { flag: 'flip', k: 'bell', at: [-2, 14, -18.6], mode: 'toggle' }, { flag: 'flip', k: 'lever', at: [-11, 0, 17], mode: 'toggle' },
      { flag: 'flip', k: 'lever', at: [-35.4, -6, -18], mode: 'toggle' }, { flag: 'flip', k: 'lever', at: [33.6, 10, -20], mode: 'toggle' },
      { flag: 'flip', k: 'lever', at: [28, 0, -2], mode: 'toggle' }
    ],
    volumes: [
      // sand that lies deep over the west ruins until the glass is turned, and fills the east ones when it is
      { k: 'water', id: 'westsand', x: -31.5, z: -9, w: 10, d: 12, bed: -8, levels: [-.2, -9], level: { flag: 'flip', secs: 5 }, kind: 'sand', deep: 'swim' },
      { k: 'water', id: 'eastsand', x: 39, z: 33, w: 9, d: 12, bed: -7, levels: [-9, -.2], level: { flag: 'flip', secs: 5 }, kind: 'sand', deep: 'swim' },
      // the sand well under the roofs: turn the glass and ride it up
      { k: 'water', id: 'well', x: 30.75, z: -7.5, w: 4.5, d: 6, bed: -1, levels: [-.5, 10.5], level: { flag: 'flip', secs: 6 }, kind: 'sand', deep: 'swim' },
      { k: 'dark', x: -25, y: -7, z: -19, w: 28, d: 14, h: 5.4, ambient: .42 }
    ],
    lights: [{ at: [-32, -3.4, -20], r: 8 }, { at: [-22, -2, -20.5], r: 6 }, { at: [-13, 1.5, -15], r: 5 }],
    sites, graph: 'a|b > c > top', terraces: terracesOf(sites),
    marks: marksFrom(sites, [-34, 4, 36.2, PI], [-39, 12, -30, 0]),
    gates: [
      { id: 'g1', x: 11.25, y: 14, z: -9, w: 6, yaw: PI / 2, needs: ['a', 'b'], any: true },
      { id: 'g2', x: 8, y: 15.6, z: -24.5, w: 5.6, yaw: -.73, needs: ['c'] }
    ],
    mechanic: { id: 'flip_sand', family: 'world flip' },
    props: ['awning stalls', 'water jars', 'beetle trails', 'scorpion rocks', 'signal mirrors'],
    checkpoints: [[-34, 4, 32], [-18, 0, 10], [24, 6, 16], [4, 14, -12], [2, 26, -31], [28, 10, -18], [-39, 12, -25], [-32, -6, -20], [15, 14, -10]],
    secrets: [[2, 26, -39], [42.5, 4, 17], [-30.2, -6, -24.6]],
    chests: [[-33.4, -6, -24.6], [42, -5, 37], [34, 10, -19.6], [-43, 12, -23]],
    nooks: [[-33.4, -6, -24.6], [42, -5, 37], [42.5, 4, 17], [-43, 12, -23], [2, 26, -39]],
    find: { id: 'bird', name: 'The Weather Bird', at: [-29, -6, -21.8], r: 2, v: 'HOLD', p: { pads: [{ x: -29, y: -6, z: -21.6 }], n: 1, secs: 3, label: 'Uncover the bird, then wait for its song' } },
    zones: [wind(2, 20, -34, 14, 8), vista(-34, 4, 28.6), { x: -23, y: -6, z: -19, w: 24, d: 12, h: 5, pitch: .55, dist: 5.6 }],
    arrive: { style: 'walk', name: 'The glass neck', prop: noProp },
    leave: { style: 'walk', name: 'The camel gate', hint: 'Walk between the camels', prop: noProp },
    art: a => {
      hourglassArt(a);
      tunnelLights(a, land, ['#ffd27a', '#8ae8ff'], 4.5);
      // the sunk town: column stumps, arches and pot shards in the two pits the sand keeps and gives back
      for (const [x, z, h] of [[-35, -5, 3], [-28.4, -5.4, 1.8], [-35.2, -12.6, 4.2], [-28.2, -13, 2.6], [36, 28.4, 3.6], [42.4, 28.8, 2], [36.2, 37.6, 2.4]]) {
        const y = a.ground(x, z, -3);
        if (!(y > -8)) continue;
        for (let k = 0; k < h; k += .9) drum((...p) => a.box(...p), x, z, y + k, y + Math.min(h, k + .84), .45, k % 1.8 < .9 ? CREAM : SANDSTONE[0], 'stone', k);
        a.box(x, y + h + .15, z, 1.2, .3, 1.2, TEAL, 'stone', 0, .5, 0);
      }
      for (let i = 0; i < 26; i++) { const west = i % 2, x = west ? -34.6 + a.R() * 6 : 36 + a.R() * 6.6, z = west ? -13 + a.R() * 9 : 29 + a.R() * 9, y = a.ground(x, z, -3); if (y > -8) a.box(x, y + .06, z, .3 + a.R() * .6, .12, .2 + a.R() * .4, i % 3 ? '#b85a3a' : TEAL, 'stone', 0, i, 0); }
      // the walls round the sand well, and a mark that says what it does
      for (const e of [-1, 1]) { a.box(30.75 + e * 2.6, 5, -7.5, .5, 10, 6, SANDSTONE[2], 'brick'); a.box(30.75 + e * 2.6, 10.2, -7.5, .8, .4, 6.3, CREAM, 'stone'); }
      for (let k = 0; k < 3; k++) a.glow(33.62, 2.4 + k * 2.4, -5.4, .06, 1.1, 1.1, '#ffd860', PI / 4, 0, 0);
      // dry grass and bleached bones out on the dunes
      for (let i = 0; i < 90; i++) { const x = -43 + a.R() * 86, z = -43 + a.R() * 86, y = a.ground(x, z); if (y < -.3 || y > 4.7 || (Math.abs(x + 18) < 10 && Math.abs(z - 10) < 10)) continue; if (i % 5) for (let k = -1; k <= 1; k++) a.box(x + k * .16, y + .26, z + k * .07, .08, .56, .08, '#c8a84a', 'leaf', 0, i, k * .35); else { a.box(x, y + .1, z, 1.2, .18, .2, '#f4ecd8', 'bone', 0, i, 0); a.box(x + .5, y + .28, z, .18, .6, .18, '#f4ecd8', 'bone', 0, i, .7); } }
    }
  };
})();

/* ===================================================================================================================
 * 55. THE PINBALL CATHEDRAL: a giant machine. Three playfields you cross as the ball, a backbox to climb, service
 * tunnels under the glass, and flippers and bumpers that fling you.
 * =================================================================================================================== */
const PINK = '#ff3ad8', AQUA = '#3affea', LEMON = '#ffe83a', CHROME = '#c8d0e8';
// a mushroom bumper's body (the fling itself is a volume)
function mushroom(a, x, y, z, c, r = 1) {
  drum((...p) => a.box(...p), x, z, y, y + .5, r * .5, CHROME, 'metal'); drum((...p) => a.box(...p), x, z, y + .5, y + .9, r, c, 'cloth', .26); drum((...p) => a.box(...p), x, z, y + .9, y + 1.1, r * .7, '#ffffff', 'cloth');
  a.glow(x, y + 1.13, z, r * .7, .06, r * .7, c, 0, .78, 0);
}
// a support leg: chrome post with a lit collar
function post(a, x, z, top, F, c) {
  a.box(x, (top + F) / 2, z, .7, top - F, .7, '#6a70a0', 'metal'); a.box(x, (top + F) / 2, z, .5, top - F - .02, .5, CHROME, 'metal', 0, PI / 4, 0);
  a.box(x, top - .2, z, 1.3, .4, 1.3, CHROME, 'metal'); a.glow(x, top - .55, z, 1, .18, 1, c); a.glow(x, F + 1, z, 1, .2, 1, c);
}
// the underside of a playfield: a glowing-edged slab of the cabinet, on posts
function table(a, x, z, w, d, top, F, c) {
  const under = top - .62;
  a.box(x, under - .4, z, w - .3, .8, d - .3, '#241a58', 'metal'); a.glow(x, under - .5, z + d / 2 - .12, w - 1, .16, .08, c); a.glow(x, under - .5, z - d / 2 + .12, w - 1, .16, .08, c);
  a.glow(x + w / 2 - .12, under - .5, z, .08, .16, d - 1, c); a.glow(x - w / 2 + .12, under - .5, z, .08, .16, d - 1, c);
  for (const e of [-1, 1]) for (const g of [-1, 1]) if (w > 9 || e === g) post(a, x + e * (w / 2 - 1.2), z + g * (d / 2 - 1.2), under - .8, F, c);
}
function chevron(a, x, y, z, yaw, c) {
  for (const e of [-1, 1]) a.glow(x + Math.cos(yaw) * e * .36, y + .014, z - Math.sin(yaw) * e * .36, .18, .012, 1, c, 0, yaw + e * .75, 0);
}
// the two rubber arms beside each launch pad, angled the way it throws: x, y, z, turn
const FLIPPERS = [[10.6, 2, 14.8, [12.5, -10.4]], [-2, 14, -22.5, [33.5, -36.5]]].flatMap(([x, y, z, to]) => {
  const yaw = Math.atan2(to[0] - x, to[1] - z);
  return [-1, 1].map(e => [x + Math.cos(yaw) * e * 2.5, y, z - Math.sin(yaw) * e * 2.5, yaw - e * .3]);
});
// three playfields that are three different games, a score reel up top and lit ways between
function pinballFloors(a) {
  /* lower field: two lanes that feed the big flipper pad, and the bonus */
  const lane = (pts, c) => pts.slice(1).forEach((q, i) => {
    const p = pts[i], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), nx = dz / L * .8, nz = -dx / L * .8;
    for (const e of [-1, 1]) stroke(a, p[0] + nx * e, p[1] + nz * e, q[0] + nx * e, q[1] + nz * e, 2, .2, c, 2 + i * .1, true);
    for (let d = .8; d < L; d += 1.4) for (const e of [-1, 1]) { const u = d / L; lightUp(a, p[0] + dx * u - e * dz / L * .26, 2, p[1] + dz * u + e * dx / L * .26, .2, .72, '#ffffff', yaw + e * .8, 4); }
  });
  lane([[-6.6, 29], [-1, 27.4], [7, 24], [10, 16.8]], PINK); lane([[-6.4, 15.6], [1, 16], [8.4, 14.8]], AQUA);
  flat(a, .4, 2, 21, 11, 3.4, '#1a0c34', 0, 1); for (const e of [-1, 1]) lightUp(a, .4, 2, 21 + e * 1.8, 11.4, .18, LEMON, 0, 3);
  floorWord(a, 'BONUS', .4, 2, 21, .48, LEMON, 0, 5, true);
  for (let i = 0; i < 6; i++) { const x = -4.6 + i * 2.1; blot(a, x, 2, 24.9 - i * .5, .55, i % 2 ? AQUA : '#ffffff', 3 + i * .05, true); }
  /* drop-target field: the score ladder */
  [['100', 5.6, '#3a2a8a', AQUA], ['500', 0, '#8a2a7a', LEMON], ['1000', -5.6, '#a82a4a', '#ffffff']].forEach(([n, z, band, ink]) => {
    flat(a, -28, 10, z, 12.6, 3.9, band, 0, 1); for (const e of [-1, 1]) lightUp(a, -28, 10, z + e * 2.05, 12.6, .16, ink, 0, 3);
    floorWord(a, n, -28, 10, z, .5, ink, 0, 4, true);
    for (const e of [-1, 1]) for (let k = 0; k < 2; k++) lightUp(a, -28 + e * (5.2 + k * .6), 10, z, .34, .34, ink, PI / 4, 5);
  });
  /* upper field: the sunburst and the word everyone is after */
  for (let k = 0; k < 18; k++) { const t = k / 18 * TAU; for (let i = 0; i < 4; i++) { const r = 1.5 + i * 1.25; flat(a, 6 + Math.sin(t) * r, 14, -17 + Math.cos(t) * r, .25 + i * .27, 1.28, k % 2 ? '#e8a018' : '#6a3ad8', t, 1 + (k % 2) * .5); } }
  blot(a, 6, 14, -17, 2.3, '#ffffff', 3); blot(a, 6, 14, -17, 1.8, PINK, 5);
  for (let k = 0; k < 2; k++) lightUp(a, 6, 14, -17, 2.1, 2.1, LEMON, k * PI / 4, 7 + k * .2);
  flat(a, 6, 14, -10.6, 12.6, 2.8, '#14103c', 0, 5); floorWord(a, 'JACKPOT', 6, 14, -10.6, .43, '#ffffff', 0, 8, true);
  for (let i = 0; i < 9; i++) lightUp(a, .4 + i * 1.4, 14, -12.4, .42, .42, i % 2 ? PINK : AQUA, PI / 4, 8);
  /* the backbox shelf: the high score */
  panel(a, -11.6, 24, -36, 7.4, 3.2, '#10082a', CHROME, .24); floorWord(a, '1990', -11.6, 24, -36, .42, '#ff8a3a', 0, 4, true);
  /* loop deck: round and round */
  for (let i = 0; i < 22; i++) { const t = i / 24 * TAU + .3; lightUp(a, 32 + Math.sin(t) * 3.8, 8, -20 + Math.cos(t) * 3.8, 1, .5, i % 3 ? AQUA : '#ffffff', t, 2 + (i % 2) * .3); }
  for (const [u, q] of [[.55, .7], [-.55, -.7]]) lightUp(a, 32 + Math.sin(.3) * 3.8 + u, 8, -20 + Math.cos(.3) * 3.8 + .35, .45, 1.9, LEMON, q, 5);
  for (let k = 0; k < 2; k++) lightUp(a, 32, 8, -20, 2.6, 2.6, k ? PINK : '#ffffff', k * PI / 4, 3 + k);
  /* coin door: GO, this way */
  floorWord(a, 'GO', 29, 0, 34.4, .34, LEMON, 0, 3, true);
  for (let k = 0; k < 3; k++) for (const e of [-1, 1]) lightUp(a, 26.8 - k * .9, 0, 35.8 + e * .42, .22, 1.15, AQUA, e * .75 + PI, 3);
  /* the cup's landing: a spill of coins */
  for (let i = 0; i < 24; i++) { const x = 28 + a.R() * 8, z = -41.4 + a.R() * 6.6; blot(a, x, 14, z, .3 + (i % 3) * .08, i % 2 ? '#ffe27a' : '#e8a818', 1 + i * .1); }
}
function pinballArt(a) {
  const F = -14;
  pinballFloors(a);
  /* the playfield far below: painted lanes, stars and rings of lamps */
  a.far(0, F - .5, -2, 98, 1, 98, '#160c40', 'metal');
  for (let i = -5; i <= 5; i++) a.far(i * 8.6, F + .03, -2, .4, .06, 92, i % 2 ? '#3a1a6a' : '#1a2a6a');
  for (const [x, z, r, c] of [[-14, -6, 9, PINK], [16, 8, 7, AQUA], [-24, 26, 6, LEMON], [20, -34, 6, PINK], [2, 20, 11, '#5a3ad8']]) {
    for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; a.glow(x + Math.sin(t) * r, F + .12, z + Math.cos(t) * r, .8, .1, .8, i % 2 ? c : '#ffffff', 0, t, 0); }
    a.glow(x, F + .11, z, r * .5, .08, r * .5, c, 0, .78, 0); a.glow(x, F + .1, z, r * .5, .08, r * .5, c);
  }
  /* the cabinet walls: chrome rails, lit side art */
  for (const [x, yaw] of [[-48, PI / 2], [48, -PI / 2]]) {
    a.far(x, -3, -2, 1.6, 24, 98, '#2a1a5a', 'metal'); a.far(x, 9.4, -2, 2.6, .9, 98, CHROME, 'metal');
    for (let i = 0; i < 12; i++) { const z = -44 + i * 8, c = [PINK, AQUA, LEMON][i % 3], fx = x - Math.sign(x) * .9; a.glow(fx, -1 + (i % 2) * 3, z, .12, 3.2, 3.2, c, PI / 4, 0, 0); a.glow(fx - Math.sign(x) * .02, -1 + (i % 2) * 3, z, .1, 1.6, 1.6, '#ffffff', PI / 4, 0, 0); a.glow(x - Math.sign(x) * 1.4, 10.1, z, .7, .5, .7, c); }
  }
  a.far(0, -7, 48, 98, 14, 1.6, '#2a1a5a', 'metal'); a.far(0, .2, 48, 98, .8, 2.4, CHROME, 'metal');
  /* the backbox: the landmark. A neon sign, a jackpot wheel, chasing bulbs */
  const bz = -47;
  a.far(-12, 24, bz - .8, 46, 40, 1.4, '#1a1048', 'metal'); a.far(-12, 2, bz - .6, 36, 24, 1.4, '#241a58', 'metal');
  for (const e of [-1, 1]) { a.far(-12 + e * 23.6, 14, bz, 2.6, 62, 2.6, CHROME, 'metal'); for (let y = -8; y < 44; y += 5) a.glow(-12 + e * 23.6, y, bz + 1.5, 1.6, 1.6, .2, y % 10 === 2 ? PINK : AQUA, 0, 0, PI / 4); }
  word(lit(a), 'SUPPE', -14, 38, bz + .3, 1.02, LEMON, 0, .2); word((x, y, z, w, h, d, c) => a.glow(x, y, z, w, h, d, c), 'JACKPOT', -12, 30.6, bz + .3, .58, PINK, 0, .2);
  // the last letter is still dark: somebody bit the fuse
  for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (FONT.R[r * 3 + k] === '1') a.box(-2.8 + k * 1.02, 40.04 - r * 1.02, bz + .25, 1, 1, .12, '#5a4a7a', 'metal');
  const bulbs = [0, 1, 2].map(j => a.group(-12, 24, bz + .5, (b, l) => { for (let i = j; i < 72; i += 3) { const u = i / 72 * 4, side = Math.floor(u), f = u - side - .5, W = 44, H = 37; const x = side === 0 ? f * W : side === 2 ? -f * W : side === 1 ? W / 2 : -W / 2, y = side === 0 ? H / 2 : side === 2 ? -H / 2 : side === 1 ? -f * H : f * H; l.box(x, y, 0, .8, .8, .4, ['#ffe83a', '#ff3ad8', '#3affea'][j]); } }));
  a.anim((dt, t) => bulbs.forEach((g, j) => { const on = Math.floor(t * 5) % 3 === j; g.scale.z = 1; g.position.z = bz + (on ? .6 : .1); }));
  const wheel = a.group(-12, 19, bz + 1, (b, l) => {
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; l.box(Math.cos(t) * 5.2, Math.sin(t) * 5.2, 0, 2.3, 2.1, .3, [PINK, AQUA, LEMON, '#ffffff'][i % 4], 'plain', 0, 0, t); b.box(Math.cos(t) * 2.6, Math.sin(t) * 2.6, .1, 4.4, .24, .3, CHROME, 'metal', 0, 0, t); b.box(Math.cos(t) * 6.6, Math.sin(t) * 6.6, .1, .6, .6, .6, CHROME, 'metal', 0, 0, t); }
    l.box(0, 0, .4, 2, 2, .4, '#fff2a8', 'plain', 0, 0, PI / 4);
  });
  a.anim((dt, t) => { wheel.rotation.z = t * (.35 + .9 * Math.max(0, Math.sin(t * .2))); });
  a.glow(-12, 26.4, bz + 1.6, 1, 2, .3, '#ff5a4a', 0, 0, PI / 4);
  /* playfields */
  table(a, 30, 36, 10, 8, 0, F, LEMON); table(a, 2, 22, 21, 17, 2, F, PINK); table(a, -28, 0, 15, 19, 10, F, AQUA); table(a, 6, -16, 21, 17, 14, F, LEMON);
  table(a, -12, -36, 12, 8, 24, F, PINK); table(a, 32, -20, 12, 14, 8, F, AQUA); table(a, 32, -38, 10, 8, 14, F, LEMON);
  // inlaid lanes and arrows on each field
  for (let i = 0; i < 3; i++) chevron(a, -2, 14.02, -20.4 - i * .8, 0, AQUA);
  // flippers that flank the launch pads (the rubber arms point the way you fly)
  for (const [px, y, pz, yaw] of FLIPPERS) { a.box(px, y + .35, pz, .55, .7, 2.8, CHROME, 'metal', 0, yaw, 0); a.box(px, y + .76, pz, .66, .18, 2.9, '#e8404a', 'cloth', 0, yaw, 0); }
  /* coin door: a coin slot taller than a goblin, coins */
  a.box(24.4, 2.6, 38.6, .8, 6.4, 3, CHROME, 'metal'); for (const z of [37.9, 39.3]) { a.box(24.9, 3.2, z, .2, 2.2, 1.1, '#3a3a5a', 'metal'); a.glow(25.02, 3.2, z, .06, 1.5, .24, '#ff8a3a'); }
  for (let i = 0; i < 6; i++) drum((...p) => a.box(...p), 25.8 + (i % 2) * .5, 39 - (i % 3) * .2, .02 + i * .14, .15 + i * .14, .62, i % 2 ? '#ffd860' : '#e8b83a', 'metal', i * .2);
  /* bumper bodies where the flings are */
  for (const [x, y, z, c] of [[-9.6, 10, -8.2, PINK], [-9.8, 2, 28.8, AQUA], [15, 14, -9.2, LEMON], [37, 8, -26, PINK], [-34, 10, -8, AQUA]]) mushroom(a, x, y, z, c, .95);
  /* drop targets: a row of little standing tabs on the drop-target deck */
  for (let i = 0; i < 5; i++) { const z = -5 + i * 2.5; a.box(-35, 10.7, z, .24, 1.4, 1.7, [PINK, LEMON, AQUA][i % 3], 'cloth'); a.box(-35, 11.5, z, .34, .2, 1.8, '#ffffff', 'metal'); a.glow(-34.86, 10.8, z, .04, .7, .7, '#ffffff', PI / 4, 0, 0); }
  for (let i = 0; i < 4; i++) { a.box(-22.6 - i * 3.4, 10.012, 8.2, 1.4, .02, 1.4, '#1a1048', 'metal'); a.glow(-22.6 - i * 3.4, 10.03, 8.2, .9, .012, .9, [PINK, LEMON, AQUA, PINK][i], 0, .78, 0); }
  /* spinner gates over the wire ramps: thin frames a goblin walks under */
  for (const [x, y, z, yaw] of [[-17.6, 11, -8.8, Math.atan2(6, -9.6)], [33.4, 8, -26.4, .4]]) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const e of [-1, 1]) a.box(x + c * e * 1.7, y + 1.6, z - s * e * 1.7, .2, 3.6, .2, CHROME, 'metal');
    a.box(x, y + 3.4, z, 3.6, .16, .16, CHROME, 'metal', 0, yaw, 0);
    const flap = a.group(x, y + 3.4, z, (b, l) => { b.box(0, -.35, 0, 2.6, .6, .1, '#e8404a', 'metal'); l.box(0, -.35, .07, 1.6, .2, .03, '#ffffff'); });
    flap.rotation.y = yaw; a.anim((dt, t) => { flap.rotation.x = t * 3; flap.rotation.order = 'YXZ'; });
  }
  /* the silver ball rolls its own rail below the fields */
  const rail = [[24, -4, 26], [-18, -6, 12], [-22, -2, -22], [16, 2, -30], [24, -1, 0]];
  for (let i = 0; i < rail.length; i++) { const p = rail[i], q = rail[(i + 1) % rail.length]; for (const e of [-.7, .7]) beam((...v) => a.box(...v), [p[0] + e, p[1] - 1.5, p[2]], [q[0] + e, q[1] - 1.5, q[2]], .14, CHROME, 'metal'); a.box(p[0], (p[1] - 1.5 + F) / 2, p[2], .4, p[1] - 1.5 - F, .4, '#6a70a0', 'metal'); }
  const silver = a.group(24, -4, 26, (b, l) => { ball((...p) => b.box(...p), 0, 0, 0, 1.5, CHROME, 'metal'); l.box(-.55, .75, 1.02, .45, .45, .12, '#ffffff'); });
  const lens = rail.map((p, i) => Math.hypot(...p.map((v, k) => rail[(i + 1) % rail.length][k] - v))), total = lens.reduce((s, v) => s + v, 0);
  a.anim((dt, t) => { let q = (t * 9) % total, i = 0; while (q > lens[i]) q -= lens[i++]; const p = rail[i], n = rail[(i + 1) % rail.length], u = q / lens[i]; silver.position.set(p[0] + (n[0] - p[0]) * u, p[1] + (n[1] - p[1]) * u, p[2] + (n[2] - p[2]) * u); silver.rotation.z = -t * 5; });
  /* jackpot cup: a golden goblet behind the exit */
  for (const [y, r] of [[14, 2], [14.6, .7], [15.4, .7], [16.2, 1.6], [17, 2.4], [17.8, 2.8]]) drum((...p) => a.box(...p), 32, -44.6, y, y + .85, r, '#ffd860', 'metal', y);
  post(a, 32, -44.6, 14, F, LEMON); a.glow(32, 18.75, -44.6, 3.6, .12, 3.6, '#fff8c8', 0, .5, 0); a.sparkle(32, 19.4, -44.6, 2, ['#ffe83a', '#ffffff'], 6, 1.4);
  for (let i = 0; i < 4; i++) chevron(a, 30, -6, 1.6 + i * 1.6, 0, ['#8affb0', LEMON][i % 2]);
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) a.glow(30 + e * 3.2, -5.99, 1 + i * 1.2, .3, .012, .7, '#3affea');
  /* the ball trough: spare balls racked along the back */
  for (let i = 0; i < 4; i++) ball((...p) => a.box(...p), 33.4, -5.35, .9 + i * 1.5, .6, CHROME, 'metal');
  /* wire ramp hoops along the narrow bridge */
  post(a, -13.4, -15, 11.4, F, LEMON);
  for (const [p, q] of [[[-20.6, 10, -4], [-14.6, 12, -13.6]], [[-11.8, 12, -15.2], [-4.4, 14, -13]]]) for (let i = 1; i < 4; i++) { const u = i / 4, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, z = p[2] + (q[2] - p[2]) * u, yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), c = Math.cos(yaw), s = Math.sin(yaw); for (const e of [-1, 1]) a.box(x + c * e * 1.6, y - .2, z - s * e * 1.6, .12, 1.6, .12, CHROME, 'metal', 0, yaw, -e * .25); a.box(x, y - 1, z, 3.2, .12, .12, CHROME, 'metal', 0, yaw, 0); }
  a.sparkle(-12, 40, -44, 12, ['#ffe83a', '#ff3ad8', '#3affea'], 4, -.3);
}
const pinball = (() => {
  const sites = {
    a: S(2, 2, 22, 14, 12), b: S(-28, 10, 0, 13, 14), c: S(6, 14, -16, 14, 12), top: S(-12, 24, -36, 8, 6), lm: S(-12, 24, -38.4, 4, 2),
    hide: S(30, -6, 4, 5, 5), npc: S(27.4, 0, 34.4), s0: S(-20.6, 10, -4), s1: S(-4.4, 14, -14)
  };
  const bump = (x, y, z, dir) => ({ k: 'bumper', x, y, z, r: .95, force: 8.5, vy: 4.5, dir });
  const pieces = withJoints(squared([
    D(30, 0, 36, 10, 8, { skin: 'coin' }), D(2, 2, 22, 21, 17, { skin: 'lower' }), D(-28, 10, 0, 15, 19, { skin: 'drop' }),
    D(6, 14, -16, 21, 17, { skin: 'upper' }), D(-12, 24, -36, 12, 8, { skin: 'back' }), D(32, 8, -20, 12, 14, { skin: 'loop' }), D(32, 14, -38, 10, 8, { skin: 'cup' }),
    // the north and east sides stand open on their posts: a goblin thrown off the plunger landed in those walls for good
    Rm(30, -6, 4, 9, 9, { skin: 'trough', h: 4, roof: 'glass', doors: [{ side: 's', w: 3 }, { side: 'w', w: 3 }, { side: 'n', w: 8 }, { side: 'e', w: 8 }] }),
    Pa([[25.2, 0, 34], [16.4, 1, 33.4], [12.3, 2, 27]], 3.6, { skin: 'lane' }),
    St([[-8.4, 2, 20], [-22, 6, 20], [-28, 10, 9.4]], 3, { skin: 'lane' }),
    { k: 'pad', x: 10.6, y: 2, z: 14.8, to: [10, 14, -33], h: 4, skin: 'back' },
    // the gatehouse tray behind the upper field, and its one lane in
    D(12, 14, -33, 9, 5, { skin: 'loop' }), Pa([[12.5, 14, -30.8], [12.5, 14, -24.2]], 3.2, { skin: 'lane' }),
    Br([-20.6, 10, -4], [-14.6, 12, -13.6], 2.4, { skin: 'wire' }), O(-13.4, 12, -15, 2.2, { skin: 'spiral' }), Br([-11.8, 12, -15.2], [-4.4, 14, -13], 2.4, { skin: 'wire' }),
    St([[12.4, 2, 18], [20, 4, 6], [28, 8, -13.1]], 3, { skin: 'lane' }),
    St([[26.6, 8, -23.6], [16.2, 14, -32.8]], 2.4, { skin: 'wire' }),
    // B-T: round the backbox leg; C-T: the flipper that only the drop targets raise
    Pa([[-29.4, 10, -9.4], [-30, 10, -15]], 3, { skin: 'wire' }),
    ...Hx(-30, -22, 7, 3, 10, 24, 0, 2.5 * PI, { skin: 'spiral' }),
    Pa([[-23, 24, -22], [-23, 24, -31], [-17, 24, -33.4]], 3, { skin: 'spiral' }),
    { k: 'pad', id: 'flipT', x: -2, y: 14, z: -22.5, to: [33.5, 14, -36.5], h: 4, skin: 'lane', when: { flag: 'multi', on: true } },
    St([[32, 8, -26.9], [32, 8, -29], [41, 11, -31], [40, 14, -40], [36.9, 14, -40]], 3, { skin: 'lane' }),
    Pa([[27.1, 14, -39], [19, 14, -37.5], [15.8, 14, -34.8]], 3, { skin: 'wire' }),
    // A-H and the service tunnel H-B under the glass
    St([[12.4, 2, 24], [22, -2, 18], [30, -6, 8.4]], 3, { skin: 'tunnel' }),
    St([[25.6, -6, 4], [6, -2, 4], [-10, 2, -2], [-10, 6, 10], [-20.6, 10, 7]], 3, { skin: 'tunnel' }),
    Zip([-17.4, 24, -39], [34, 0, 33], { shortcut: true }),
    // S-R: the shooter lane carriage
    D(37.1, 0, 36, 4, 4, { id: 'plunger', skin: 'plunger', route: { pts: [[37.1, 0, 36], [41, 1, 24], [40.1, 8, -18]], period: 20, stops: 2.5, loop: false } }),
    // the express flipper back down, and the multiball hatch ledge
    { k: 'pad', x: -34.4, y: 10, z: 8.6, to: [-4, 2, 27], h: 3, skin: 'lane' },
    D(-33, 10, 11.3, 3, 3.6, { skin: 'spiral', when: { flag: 'multi', on: true } }), D(-33, 10, 14.6, 5, 3, { skin: 'back' }),
    // things that block
    Solid(24.4, 38.6, .9, 2.8, 0, 5.8), Solid(25.9, 39, 1.5, 1.5, 0, 1), ...FLIPPERS.map(([x, y, z, yaw]) => Solid(x, z, .7, 2.8, y, y + .9, { yaw })), Solid(-9.6, -8.2, 1.7, 1.7, 10, 11.1), Solid(-35, 0, .5, 12, 10, 11.6),
    Solid(33.4, 3.1, 1.4, 5.8, -6, -4.6)
  ].filter(p => !(p.k === 'block' && p.x === -9.6))), [[12.1, 26.7], [-28.2, 9.1], [-20.8, -3.7], [12.2, 18.3], [12.8, -24.1], [12.1, 24.2], [30.2, 8.1]]);
  return {
    name: 'The Pinball Cathedral', line: 'Mind the bumpers. Chase the jackpot.', feel: 'wacky', style: 'walkways',
    theme: { sky: ['#08001c', '#2a1a6a'], fog: [55, 150], sun: '#e8d8ff', light: [.72, .66, .88], air: ['#ff3ad8', '#3affea', '#ffe83a'], abyss: { type: 'stars', colors: ['#0a0424', '#1a0e48', '#ffe83a'] } },
    floorY: -18, palette: { top: '#3a3a8a', side: '#24206a', under: '#141040', trim: '#3affea', pattern: 'metal' },
    skins: {
      coin: { top: '#6a5ab0', side: '#3a2a7a', under: '#1a1048', trim: '#ffe83a', pattern: 'metal' }, lower: { top: '#7a2a8a', side: '#3a1a5a', under: '#1a0c34', trim: '#ff3ad8', pattern: 'metal' },
      drop: { top: '#1a6a8a', side: '#123a5a', under: '#0a2034', trim: '#3affea', pattern: 'metal' }, upper: { top: '#3a3aa0', side: '#24206a', under: '#141040', trim: '#ffe83a', pattern: 'metal' },
      back: { top: '#8a3a7a', side: '#4a1a4a', under: '#2a0c2a', trim: '#ff3ad8', pattern: 'metal' }, loop: { top: '#24788a', side: '#1a4a6a', under: '#0e2a3c', trim: '#3affea', pattern: 'metal' },
      cup: { top: '#d8a830', side: '#8a6a20', under: '#4a3810', trim: '#fff2a8', pattern: 'metal' }, lane: { top: '#d8486a', side: '#8a2a4a', under: '#4a1428', trim: '#ffe83a', pattern: 'wood' },
      wire: { top: '#b8c0e0', side: '#6a70a0', under: '#3a3e6a', trim: '#3affea', pattern: 'metal' }, spiral: { top: '#8a6ad8', side: '#4a3a8a', under: '#2a1e54', trim: '#ff3ad8', pattern: 'metal' },
      tunnel: { top: '#4a5478', side: '#2a3050', under: '#161a30', trim: '#8affb0', pattern: 'metal' }, trough: { top: '#585a88', side: '#30325a', under: '#1a1c34', trim: '#8affb0', pattern: 'metal', roof: '#8ab8d8' },
      plunger: { top: '#ffd23a', side: '#a87820', under: '#6a4a10', trim: '#ffffff', pattern: 'metal' }
    },
    pieces,
    start: [30, 0, 37], exit: [32, 14, -39], hazard: null, cast: 'pinball',
    flags: ['multi'],
    switches: [{ flag: 'multi', k: 'plate', at: [-26, 10, -7.4], mode: 'once' }, { flag: 'multi', k: 'bell', at: [13.4, 14, -22], mode: 'once' }],
    volumes: [
      bump(-9.8, 2, 28.8, [.9, -.45]), bump(15, 14, -9.2, [-.8, -.6]), bump(37, 8, -26, [-1, .5]), bump(-34, 10, -8, [.8, .6])
    ],
    sites, graph: 'a|b > c > top', terraces: terracesOf(sites),
    marks: marksFrom(sites, [30, 0, 39.2, PI], [32, 14, -40.8, 0]),
    gates: [
      { id: 'g1', x: 12.5, y: 14, z: -27.4, w: 3.6, yaw: 0, needs: ['a', 'b'], any: true },
      { id: 'g1b', x: -8.1, y: 13, z: -14.1, w: 2.8, yaw: 1.28, needs: ['a', 'b'], any: true },
      { id: 'g2', x: -29.7, y: 10, z: -12.4, w: 3.4, yaw: .11, needs: ['c'] }
    ],
    mechanic: { id: 'flippers', family: 'flinger' },
    props: ['flipper arms', 'mushroom bumpers', 'drop targets', 'silver ball', 'spinner gates'],
    checkpoints: [[30, 0, 36], [2, 2, 22], [-28, 10, 0], [6, 14, -16], [-12, 24, -34], [32, 8, -20], [30, -6, 4], [32, 14, -38]],
    secrets: [[-7, 24, -39], [-33, 10, 14.6], [27.2, -6, 1]],
    chests: [[32.4, -6, 7.4], [-17, 24, -33], [-33.8, 10, -8.6], [36, 8, -14.6]],
    find: { id: 'tilt', name: 'Tilt It', at: [-28, 10, 0], r: 2, v: 'HOLD', p: { pads: [{ x: -34, y: 10, z: 2 }, { x: -22.4, y: 10, z: 2 }], label: 'Lean both ways at once' } },
    zones: [wind(-30, 17, -22, 10, 8), vista(29, 0, 33.6)],
    arrive: { style: 'walk', name: 'The flipper arch', prop: noProp },
    leave: { style: 'walk', name: 'The jackpot cup', hint: 'Walk into the jackpot', prop: noProp },
    art: pinballArt
  };
})();

/* ---------- phones: the dark places get their stone and timber lifted a step (glows are left alone) ---------- */
function brighten(map, k, tint = [1, 1, 1]) {
  const up = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
    ? '#' + [1, 3, 5].map((i, n) => Math.round(Math.min(255, 255 * (1 - (1 - parseInt(c.slice(i, i + 2), 16) / 255) ** k) * tint[n])).toString(16).padStart(2, '0')).join('') : c;
  for (const s of [map.palette, ...Object.values(map.skins ?? {})]) for (const key of ['top', 'side', 'under']) if (s?.[key]) s[key] = up(s[key]);
  const art = map.art, paintWith = w => (x, y, z, sx, sy, sz, c, ...r) => w(x, y, z, sx, sy, sz, up(c), ...r);
  map.art = a => art({ ...a, box: paintWith(a.box), far: paintWith(a.far), group: (x, y, z, build) => a.group(x, y, z, (b, l) => build?.({ ...b, box: paintWith(b.box) }, l)) });
}
export const MAPS = { toybox, sky_spire, shadow_archive, cathedral, hourglass, pinball };
brighten(MAPS.shadow_archive, 1.45);
brighten(MAPS.cathedral, 1.15);
