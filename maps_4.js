// Story maps, packet 4: the Chocolate Works, the Cloud Castle, the Masquerade, the Leviathan, the Dragon's Hoard, the Skeleton Wedding.
// Pure data and art for layers.js, no imports.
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

/* =====================================================================================================
   1. choco: three vats on a chocolate flood, belts between them, and the gumball tower with its jammed tap
   ===================================================================================================== */
const choco = (() => {
  const FLOOD = -8;
  const belt = (x, y, z, w, d, v) => D(x, y, z, w, d, { skin: 'belt', belt: { v, flip: 'rev' }, thick: .5 });
  // a vat lid: a still round floor and a belt ring that runs one way round its rim
  const vat = (x, y, z, dir, skin) => [O(x, y, z, 8.6, { skin, hold: 'none', thick: .8 }), O(x, y, z, 10.6, { r0: 8.6, skin: 'belt', belt: { w: dir * .17, flip: 'rev' }, thick: .8, hold: 'none' })];
  const pieces = [
    // S: the loading dock
    D(0, 4, 37, 12, 10, { skin: 'plank' }),
    // the three vats
    ...vat(-24, 0, 16, 1, 'wafer'),
    ...vat(24, 6, 14, -1, 'foil'),
    ...vat(0, 12, -18, 1, 'cream'),
    // S -> A: the dock stairs; S -> B: the liquorice pipe walk (s0, s1)
    S(3.4, [[-6, 4, 36], [-22, 0, 36], [-22, 0, 24]], { skin: 'wafer' }),
    BR([5.6, 4, 33], [21, 6, 22.4], 2.6, { skin: 'liquorice', sag: .2 }),
    // A -> D: a belt that runs you to the pit hub; D, the hub
    belt(-12.9, 0, 14, 6.2, 3.4, [1.8, 0]), D(-8.1, 0, 11, 3.4, 9.4, { skin: 'steel' }), D(-5.7, 0, 8, 1.4, 3.4, { skin: 'steel' }),
    O(0, 0, 6, 4.6, { skin: 'steel' }),
    // D -> B: the cog stairs
    S(3.2, [[4, 0, 8], [14.2, 6, 11.2]], { skin: 'steel' }),
    // D -> C: along the drip gallery to the tall ladder
    D(0, 0, -3.4, 3.4, 10, { skin: 'steel' }),
    LD(0, -7.15, 0, 12, 0, { style: 'chain', skin: 'steel' }),
    // A -> C: the long wafer switchback
    S(3.4, [[-26, 0, 7.4], [-26, 0, 5.4], [-26, 6, -7], [-17, 6, -7], [-17, 12, -21], [-9.4, 12, -21]], { skin: 'wafer' }),
    // B -> C: two catwalks and a turning landing
    BR([20.3, 6, 4.5], [17, 9, -4], 2.8, { skin: 'wafer', sag: .2 }), D(16.8, 9, -5.4, 4.4, 4.4, { skin: 'steel', hold: 'pillar' }),
    BR([15.4, 9, -7], [8.8, 12, -14], 2.8, { skin: 'wafer', sag: .08 }),
    // C -> T: round the gumball tower
    HX(0, -35, 6.6, 3.2, 12, 20, 0, PI * 1.5, { skin: 'foil', look: 'stairs' }),
    O(0, 20, -35, 4.6, { skin: 'foil', hold: 'none', thick: .8 }), D(-5, 20, -35, 2, 3.2, { skin: 'foil' }),
    // C -> X, the wrapper chute to the home gate
    BR([8.8, 12, -24], [23.2, 12, -24], 3, { skin: 'liquorice', sag: .3 }),
    D(28, 12, -22, 10, 10, { skin: 'foil' }),
    // X -> B: a wrapper ramp that unrolls once someone pulls the cord at the home end
    P(3.4, [[30, 12, -17], [35, 9, -9], [31, 6, 1.6], [28.4, 6, 5.6]], { skin: 'foil', shortcut: true, when: { flag: 'chute', on: true } }),
    // A -> H: down into the drain pipes
    S(3, [[-32, 0, 12], [-37, 0, 12], [-37, -5, -6]], { skin: 'steel' }),
    RM(-36, -5, -10, 8, 8, { h: 4, roof: 'cave', skin: 'pipe', doors: [{ side: 's', at: -1, w: 3 }, { side: 'n', at: 0, w: 3 }] }),
    // H -> C: the syrup piston and a catwalk that drops into place from above
    LF(-36, -5, -15.6, 3.2, 3.2, [0, 17, 0], { skin: 'foil', shortcut: true }),
    BR([-34.4, 12, -15.8], [-18.4, 12, -20.4], 2.8, { skin: 'liquorice', sag: .2, shortcut: true, when: { flag: 'piston', on: true } }),
    // the zips down from the crown
    ZP([3, 20, -32.2], [25, 12, -25], { shortcut: false }),
    ZP([-3, 20, -32.2], [19, 6, 9]),
    ZP([0, 20, -31], [-3.6, 4, 33.6]),
    // the cocoa cellar: a low way under the cream vat and the long stairs, from the pit hub round to the wafer vat
    P(3, [[-3.4, 0, 3.4], [-7, 0, -3], [-7, 0, -22], [-22, 0, -22], [-22, 0, 8.6]], { skin: 'pipe' }),
    // goods waiting on the lids, clear of the calm middles
    HB(-31, 0, 19.4, 1.8, 1.8, 2.2), HB(-30.2, 0, 9.2, 1.6, 1.6, 1.6), HB(-16.8, 0, 10.6, 1.4, 1.4, 1.4),
    HB(16.8, 6, 19.8, 1.8, 1.8, 1.8), HB(31.4, 6, 9, 1.8, 1.8, 1.8),
    HB(-7, 12, -12.8, 1.6, 1.6, 1.8), HB(-7.2, 12, -23.8, 1.6, 1.6, 2.4), HB(7, 12, -18.6, 1.2, 1.2, 1.4),
    // solid props
    HB(-4.8, 4, 41, 1.8, 1.6), HB(-38.6, -5, -12.6, 1, 1), HB(-33.6, -5, -12.4, 1.2, 1.2), HB(5.2, 4, 41, 1.1, 1), HB(-3.65, 0, 7, .3, .3, 3), HB(-1.55, 0, 7, .3, .3, 3),
    // secret behind the tower: a ledge off the far side of the spiral
    D(0, 17.3, -43.9, 3.6, 1.9, { skin: 'plank' }),
    // secret up a belt that fights you until the hub lever is thrown
    belt(-28, 0, 28.6, 2.8, 9.4, [0, -5.6]), D(-28, 0, 35.2, 4.6, 4, { skin: 'foil', hold: 'pillar' }),
    // secret behind the foil door: somebody holds the plate (alone, it stays up a few seconds)
    D(32.6, 6, 14, 1.4, 3.2, { skin: 'foil' }),
    RM(36.8, 6, 14, 7, 8, { h: 4, roof: 'flat', skin: 'cream', doors: [{ side: 'w', at: 0, w: 3, id: 'foil', when: { flag: 'foil' } }] })
  ];

  function art(a) {
    const choc = ['#5a2e1a', '#6a3a22', '#4a2414'], steel = '#c8ccd8', dark = '#7a7e90', copper = '#c8804a', gold = '#f4c040';
    // a great copper vat under each lid, with chocolate running over its lip
    const vatBody = (x, z, y, r, col) => {
      octa(a.box, x, z, FLOOD - 3, y - 1.4, r, col, 'metal');
      for (const h of [y - 2.2, y - 5, FLOOD + .8]) if (h > FLOOD) hoop(a.box, x, h, z, r + .12, 28, .34, .3, steel, 'metal');
      for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; a.box(x + Math.sin(t) * (r + .3), y - 2.2, z + Math.cos(t) * (r + .3), .22, .22, .22, '#f4e4b8', 'metal', 0, t, 0); }
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU + .2, h = a.rr(1.2, 4.2); a.box(x + Math.sin(t) * (r + .06), y - 1.4 - h / 2, z + Math.cos(t) * (r + .06), a.rr(.5, 1.3), h, .22, choc[i % 3], 'plain', 0, t, 0); }
      for (let i = 0; i < 5; i++) { const t = i * 1.3 + .7; a.drip(x + Math.sin(t) * (r + .3), y - 1.8, z + Math.cos(t) * (r + .3), ['#6a3a22']); }
    };
    vatBody(-24, 16, 0, 9.4, copper); vatBody(24, 14, 6, 9.4, '#b8604a'); octa(a.box, 0, -18, 5.4, 10.4, 9.8, '#a86a48', 'metal'); hoop(a.box, 0, 5.8, -18, 9.92, 32, .34, .3, steel, 'metal'); hoop(a.box, 0, 9.8, -18, 9.92, 32, .34, .3, steel, 'metal');
    for (let i = 0; i < 20; i++) { const t = i / 20 * TAU + .2, h = a.rr(.8, 3); a.box(Math.sin(t) * 9.86, 10.4 - h / 2, -18 + Math.cos(t) * 9.86, a.rr(.5, 1.3), h, .22, choc[i % 3], 'plain', 0, t, 0); }
    for (const [x, z] of [[-3.6, -13], [3.6, -13], [3.6, -23], [-3.6, -23]]) { octa(a.box, x, z, FLOOD - 3, 6.2, .9, dark, 'metal'); hoop(a.box, x, 3.6, z, 1, 10, .4, .2, gold, 'metal'); }
    // vat-glow and dripping pipes down in the cellar
    for (let z = -18; z <= -2; z += 5) { a.box(-9.2, 2.4, z, .24, 4.8, .24, dark, 'metal'); a.glow(-9.2, 4.9, z, .5, .5, .5, '#ffc14a'); }
    for (let x = -20; x <= -10; x += 5) { a.box(x, 1.8, -24.2, .24, 3.6, .24, dark, 'metal'); a.glow(x, 3.7, -24.2, .5, .5, .5, '#ffc14a'); }
    for (let i = 0; i < 6; i++) a.drip(-4 + i * 1.6, 5.8, -15 - (i % 3) * 3, ['#6a3a22']);
    octa(a.box, 0, 6, FLOOD - 3, -.8, 4.2, dark, 'metal'); hoop(a.box, 0, -2, 6, 4.3, 18, .4, .3, gold, 'metal');
    octa(a.box, 28, -22, FLOOD - 3, 11.2, 1.6, dark, 'metal'); octa(a.box, 16.8, -5.4, FLOOD - 3, 8.2, 1, dark, 'metal');
    octa(a.box, -28, 35.2, FLOOD - 3, -.8, 1.2, dark, 'metal');
    // wafer crosshatch on the wafer lid
    for (let i = -5; i <= 5; i += 2) { a.box(-24 + i, .008, 16, .09, .012, 11.8, '#b8823a', 'plain'); a.box(-24, .011, 16 + i, 11.8, .012, .09, '#b8823a', 'plain'); }
    inlay(a, 0, 12, -18, 6.6, gold, 40, .26); inlay(a, 24, 6, 14, 5.6, '#ff8ab0', 36, .3); inlay(a, 0, 0, 6, 4.4, gold, 30, .2);
    // THE GUMBALL TOWER and its crown
    const TX = 0, TZ = -35;
    octa(a.box, TX, TZ, FLOOD - 3, 19.1, 3.9, '#e8d8d0', 'brick');
    for (let y = -4, i = 0; y < 19; y += 3.2, i++) hoop(a.box, TX, y, TZ, 4.0, 22, .7, .26, i % 2 ? '#d8486a' : '#f8f0e8', 'cloth');
    for (let y = -1; y < 16; y += 4.6) for (const t of [0, 1.3, -1.3]) a.glow(TX + Math.sin(t) * 4.12, y, TZ + Math.cos(t) * 4.12, .9, 1.2, .14, '#ffd86a', 0, t, 0);
    // the machine: a neck, a glass globe full of gumballs and a gold crown, standing behind the platform
    const GX = 0, GZ = -48.5, GY = 31;
    octa(a.box, GX, GZ, FLOOD - 3, 22.5, 2.6, '#c83a4a', 'metal'); octa(a.box, GX, GZ, 22.5, 24.6, 4.4, '#e8506a', 'metal');
    hoop(a.box, GX, 24.8, GZ, 4.6, 20, .5, .5, gold, 'metal');
    const balls = ['#ff5a8a', '#5ad8ff', '#ffd23d', '#8aff8a', '#b88aff', '#ff8a3a'];
    for (let i = 0; i < 62; i++) {
      const u = a.R(), v = a.R(), th = u * TAU, ph = Math.acos(1 - 2 * v), r = 5.4 * Math.cbrt(.35 + .65 * a.R());
      orb(a.box, GX + Math.sin(ph) * Math.sin(th) * r, GY + Math.cos(ph) * r * .92, GZ + Math.sin(ph) * Math.cos(th) * r * .7, .72, balls[i % 6], 'plain');
    }
    for (let k = 0; k < 6; k++) { const t = k / 6 * TAU + .26; for (let j = 1; j < 9; j++) { const ph = j / 9 * PI; a.glow(GX + Math.sin(ph) * Math.sin(t) * 6.4, GY + Math.cos(ph) * 6.2, GZ + Math.sin(ph) * Math.cos(t) * 5.2, .14, 1.4, .14, '#dff4ff'); } }
    octa(a.box, GX, GZ, 36.6, 38, 3, gold, 'metal');
    for (let i = 0; i < 7; i++) { const t = i / 7 * TAU; a.box(GX + Math.sin(t) * 2.6, 39, GZ + Math.cos(t) * 2.6, .8, 2.4, .8, gold, 'metal', 0, t, 0); orb(a.box, GX + Math.sin(t) * 2.6, 40.6, GZ + Math.cos(t) * 2.6, .46, balls[i % 6]); }
    a.sparkle(GX, GY + 4, GZ + 5, 5, balls, 4, -1);
    // THE JAMMED TAP: a silver pipe out of the tower's flank, pouring chocolate down past the catwalks into the flood
    const px = 13, pz = -35;
    for (let x = 4; x < 12.5; x += 1) a.box(x + .5, 7.2, pz, 1.02, 2.2, 2.2, x % 3 ? steel : '#e8ecf4', 'metal');
    hoop((x, y, z, w, h, d, c, k, rx, ry) => a.box(x, y, z, w, h, d, c, k, 0, ry, 0), 12.6, 7.2, pz, 1.5, 12, 2.6, .3, gold, 'metal');
    a.box(px, 6.6, pz, 2.6, 3.4, 2.6, steel, 'metal'); a.box(px, 4.6, pz, 1.9, .9, 1.9, gold, 'metal');
    a.box(px, 9.4, pz, .5, 2.2, .5, dark, 'metal'); hoop(a.box, px, 10.8, pz, 1.6, 14, .34, .34, '#e83a4a', 'cloth'); a.box(px, 10.8, pz, 3.2, .26, .3, '#e83a4a', 'metal'); a.box(px, 10.8, pz, .3, .26, 3.2, '#e83a4a', 'metal');
    const stream = a.group(px, 0, pz, (b, l) => { for (let i = 0; i < 14; i++) b.box(Math.sin(i * 1.9) * .12, 4 - i * .95, Math.cos(i * 1.3) * .1, 1.5 + (i % 3) * .12, 1.0, 1.5 + (i % 2) * .14, choc[i % 3], 'plain', 0, i * .5, 0); });
    a.anim((dt, t) => { stream.position.x = px + Math.sin(t * 9) * .05; stream.scale.set(1 + Math.sin(t * 7) * .08, 1, 1 - Math.sin(t * 7) * .06); });
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; orb(a.box, px + Math.sin(t) * 2, FLOOD + .15, pz + Math.cos(t) * 2, .5 + (i % 3) * .2, i % 2 ? '#8a5a3a' : '#c8a078'); }
    a.smoke(px, FLOOD + 1, pz, ['#c8a078', '#8a5a3a'], 3);
    // turning cog stacks under the upper lid and beside the gantry
    const cog = (x, y, z, r, col, sp, yaw = 0) => {
      const still = at(a, x, y, z, yaw), draw = b => { const n = Math.round(r * 5); for (let i = 0; i < n; i++) { const t = i / n * TAU; b.box(Math.sin(t) * r, Math.cos(t) * r, 0, .55, .7, .6, col, 'metal', 0, 0, -t); b.box(Math.sin(t) * r * .82, Math.cos(t) * r * .82, 0, TAU * r * .82 / n + .1, .5, .44, col, 'metal', 0, 0, -t); } for (let i = 0; i < 4; i++) b.box(0, 0, .02 * i, r * 1.7, .34, .3, col, 'metal', 0, 0, i * PI / 4); b.box(0, 0, 0, r * .5, r * .5, .8, gold, 'metal', 0, 0, PI / 4); };
      if (!sp) return draw(still);
      const g = a.group(x, y, z, draw); g.rotation.y = yaw; a.anim((dt, t) => g.rotation.z = t * sp);
    };
    cog(-6.5, 6, -10.6, 2.6, copper, .5); cog(-2.4, 8.6, -10.9, 1.6, steel, -.8); cog(6.4, 5, -10.6, 3, '#b0603a', 0);
    cog(9.4, 1.6, 5.4, 2.2, steel, 0); cog(12.8, -1.2, 5.2, 1.5, copper, 0); cog(33.4, 2, 6, 2.4, copper, 0, PI / 2); cog(33.4, -1.6, 9.8, 1.7, steel, 0, PI / 2);
    // cocoa sacks on the wafer vat's corners and the dock
    const sack = (x, y, z, s, t) => { a.box(x, y + .45 * s, z, .9 * s, .9 * s, .7 * s, '#c8a070', 'cloth', 0, t, 0); a.box(x, y + 1 * s, z, .46 * s, .28 * s, .4 * s, '#b08858', 'cloth', 0, t, 0); a.box(x, y + .5 * s, z, .36 * s, .36 * s, .74 * s, '#6a3a22', 'plain', 0, t, .785); };
    for (const [x, y, z, s, t] of [[-34.3, -.6, 8, 1.3, .3], [-32.8, -.6, 6.4, 1, 1.2], [-34.9, -.6, 9.9, .9, .1], [-14.6, -.6, 25, 1.2, .8], [-5.2, 4, 41.2, 1, .2], [-4.2, 4, 41.4, .8, 1], [-5.4, 4, 40.7, .7, 2], [5.2, 4, 41, 1.1, -.4]]) sack(x, y, z, s, t);
    // cog stacks and the striped valve wheel trio on the foil gantry
    // cog stacks standing beside the gantry
    for (let i = 0; i < 9; i++) octa(a.box, 35.4, 5.2, i * .9, i * .9 + .7, 1.3 - (i % 2) * .35, i % 2 ? steel : copper, 'metal');
    octa(a.box, 35.4, 5.2, FLOOD - 3, 0, .6, dark, 'metal');
    ['#e83a4a', '#5ad87a', '#ffd23d'].forEach((c, i) => {
      const x = 22.4 + i * 2.1, z = 1.6 + i * .3, y = 7.8;
      a.box(x, 1.8, z - .3, .34, 11, .34, dark, 'metal');
      for (let q = 0; q < 12; q++) { const t = q / 12 * TAU; a.box(x + Math.sin(t) * .8, y + Math.cos(t) * .8, z, .46, .22, .2, q % 2 ? c : '#f8f0e8', 'metal', 0, 0, -t); }
      a.box(x, y, z, 1.56, .16, .14, c, 'metal'); a.box(x, y, z - .01, .16, 1.56, .14, c, 'metal'); a.box(x, y, z + .06, .34, .34, .2, gold, 'metal', 0, 0, PI / 4);
    });
    // LID ONE, the wafer works: a giant whisk turning overhead, pressed bars laid out, stacks of wafers
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!i && !j) continue; const x = -24 + i * 3.6, z = 16 + j * 3.6; a.box(x, .022, z, 2.6, .02, 1.7, '#6a3a22'); for (let u = -1; u <= 1; u++) for (let v = 0; v < 2; v++) a.box(x + u * .8, .038, z - .4 + v * .8, .66, .016, .66, '#8a5232'); }
    for (const [x, z, n] of [[-31, 19.4, 9], [-30.2, 9.2, 6], [-16.8, 10.6, 5]]) for (let i = 0; i < n; i++) { a.box(x, .12 + i * .25, z, 1.7, .2, 1.4, i % 2 ? '#e0a858' : '#f4c878', 'wood', 0, i * .09, 0); a.box(x, .24 + i * .25, z, 1.6, .05, 1.3, '#fff0c8', 'plain', 0, i * .09, 0); }
    { a.box(-36.4, 1, 3.4, 1.4, 24, 1.4, dark, 'metal'); a.box(-30.2, 12.4, 9.7, .9, .9, 18, steel, 'metal', 0, -.78, 0); a.box(-24, 11, 16, 2.4, 2.4, 2.4, '#e83a4a', 'metal');
      const whisk = a.group(-24, 10, 16, b => { b.box(0, -.3, 0, .5, 1.6, .5, steel, 'metal'); for (let k = 0; k < 4; k++) { const t = k * PI / 4; for (let q = 0; q <= 8; q++) { const u = q / 8 * PI, r = Math.cos(u) * 2.6, y = -.8 - Math.sin(u) * 2.6; b.box(Math.cos(t) * r, y, Math.sin(t) * r, .22, .9, .22, '#e8ecf4', 'metal', 0, -t, 0); } } });
      a.anim((dt, t) => whisk.rotation.y = t * 1.7); }
    // LID TWO, the wrapping press: a stamp on a gantry, crinkled foil, wrapped bonbons
    for (let i = 0; i < 20; i++) { const t = i * 2.4, r = 2.2 + (i % 5) * 1.1; a.box(24 + Math.sin(t) * r, 6.018 + (i % 4) * .002, 14 + Math.cos(t) * r, .9, .012, .9, i % 2 ? '#fff0a0' : '#e8a020', 'metal', 0, t, 0); }
    for (const [x, z, c] of [[16.8, 19.8, '#8a5ac8'], [31.4, 9, '#e83a5a']]) { a.box(x, 6.9, z, 1.7, 1.7, 1.7, c, 'metal', 0, PI / 4, 0); a.box(x, 6.9, z, 1.5, 1.9, 1.5, c, 'metal'); for (const e of [-1, 1]) { a.box(x + e * 1.2, 6.9, z, .5, .5, .5, c, 'metal', .785, 0, .785); a.box(x + e * 1.6, 6.9, z, .24, 1.2, 1.2, '#fff0a0', 'metal', .785, 0, 0); } }
    { for (const x of [12.9, 35.4]) { a.box(x, 3, 6, .9, 23, .9, dark, 'metal'); a.glow(x, 15, 6, .8, .8, .8, '#ff5a7a'); }
      a.box(24.15, 14.2, 6, 23.4, 1.1, 1.1, '#e83a4a', 'metal'); for (let x = 15; x < 34; x += 3) a.box(x, 14.2, 6.6, 1.2, .6, .12, '#f8f0e8', 'metal');
      const stamp = a.group(24, 12, 6, (b, l) => { b.box(0, 0, 0, .9, 3.4, .9, steel, 'metal'); b.box(0, -2, 0, 4.2, .9, 2.4, gold, 'metal'); b.box(0, -2.55, 0, 3.6, .24, 1.9, '#c8882a', 'metal'); l.box(0, -2, 1.24, 1.4, .34, .06, '#fff2a8'); });
      a.anim((dt, t) => stamp.position.y = 12 - Math.pow(Math.max(0, Math.sin(t * 2)), 6) * 1.6); }
    // LID THREE, the cream works: a great piping bag squeezing from above, peaks of cream with cherries
    for (const [x, z, h] of [[-7, -12.8, 4], [-7.2, -23.8, 5], [7, -18.6, 3]]) { for (let i = 0; i < h; i++) { const r = .85 - i * .15; a.box(x, 12.2 + i * .42, z, r * 2, .44, r * 1.4, '#fff8f0', 'snow', 0, i * .5, 0); a.box(x, 12.2 + i * .42, z, r * 1.4, .43, r * 2, '#fff8f0', 'snow', 0, i * .5, 0); } orb(a.box, x, 12.3 + h * .42, z, .34, '#e8204a'); }
    for (let q = 0; q < 46; q++) { const t = q * .42, r = 1 + q * .11; a.box(Math.cos(t) * r, 12.018 + (q % 3) * .002, -18 + Math.sin(t) * r, .7, .012, .34, '#fff8f0', 'snow', 0, -t - PI / 2, 0); }
    { const y = 22; for (let i = 0; i < 6; i++) { const w = 4.4 - i * .66; a.box(0, y - i * .95, -18, w, 1, w * .8, i % 2 ? '#ff8ab0' : '#f8f0e8', 'cloth', 0, i * .2, 0); } a.box(0, 16.2, -18, 1, .9, 1, steel, 'metal'); a.drip(0, 15.6, -18, ['#fff8f0']); strand(a.box, [0, 23, -18], [-14, 34, -30], .6, 7, steel, .24); strand(a.box, [0, 23, -18], [14, 34, -30], .6, 7, steel, .24); }
    // the gumball cannon in the corner of the cream vat
    { const f = at(a, -10, 11.6, -25.8, PI / 4);
      octa(a.box, -10, -25.8, 6, 11.6, 1.5, dark, 'metal');
      f.box(0, .35, 0, 1.5, .5, 1.1, '#6a3a22', 'wood'); for (const s of [-1, 1]) f.box(s * .85, .45, 0, .24, .9, .9, gold, 'metal', .785, 0, 0);
      f.box(0, 1.05, .2, .9, .9, 2, '#e83a4a', 'metal', -.35, 0, 0); f.box(0, 1.42, 1.2, 1.1, 1.1, .34, gold, 'metal', -.35, 0, 0);
      for (let i = 0; i < 3; i++) orb(f.box, -.9 + i * .34, .28, -.9 + (i % 2) * .2, .24, ['#5ad8ff', '#ffd23d', '#8aff8a'][i]); }
    // the mystery mould press on the hub's rim
    { a.box(-2.6, .04, 7, 1.8, .06, 1.8, gold, 'metal'); for (const s of [-1, 1]) a.box(-2.6 + s * 1.05, 1.9, 7, .26, 3.8, .26, dark, 'metal'); a.box(-2.6, 3.9, 7, 2.4, .4, .7, dark, 'metal');
      const die = a.group(-2.6, 3.2, 7, (b, l) => { b.box(0, .3, 0, .3, .8, .3, steel, 'metal'); b.box(0, -.1, 0, 1.4, .34, 1.4, gold, 'metal'); l.box(0, -.3, 0, .5, .04, .5, '#fff2a8', 'plain', 0, .785, 0); });
      a.anim((dt, t) => die.position.y = 3.2 + Math.max(0, Math.sin(t * 1.4)) * .25); }
    // candy-cane lamp posts and lollipops
    const cane = (x, y, z, h) => { for (let i = 0; i < h * 2; i++) a.box(x, y + .25 + i * .5, z, .26, .5, .26, i % 2 ? '#f8f0e8' : '#e83a5a', 'plain'); a.box(x + .3, y + h + .05, z, .8, .26, .26, '#e83a5a'); a.glow(x + .62, y + h - .36, z, .34, .4, .34, '#ffe08a'); };
    for (const [x, y, z] of [[-6.4, 4, 32.4], [6.4, 4, 37.6], [-32, -.4, 24.4], [-15.4, -.4, 8.4], [32, 5.6, 22.4], [13.4, 5.6, 22], [-8.2, 11.6, -10], [8.2, 11.6, -26], [33.6, 12, -16.8]]) cane(x, y, z, 2.6);
    const lolly = (x, y, z, c, h) => { a.box(x, y + h / 2, z, .5, h, .5, '#fff6f0'); for (let q = 0; q < 22; q++) { const t = q * .72, r = .3 + q * .13; a.box(x + Math.cos(t) * r, y + h + 2 + Math.sin(t) * r, z, 1.1, 1.1, .8 - q * .008, q % 2 ? c : '#fff6f0', 'cloth', 0, 0, t); } };
    for (const [x, z, c, h] of [[-43, 26, '#ff5a8a', 6], [-44, -30, '#5ad8ff', 11], [43, 30, '#ffd23d', 7], [42, -38, '#8aff8a', 13], [-24, -40, '#b88aff', 8], [22, -42, '#ff5a8a', 9]]) lolly(x, FLOOD, z, c, h);
    // gold foil drapes on the dock and behind the home end
    const drape = (x, y, z, w, h, yaw) => { const f = at(a, x, y, z, yaw); f.box(0, h + .1, 0, w + .3, .24, .3, dark, 'metal'); for (let i = 0; i < w / .5; i++) f.box(-w / 2 + .25 + i * .5, h - (h * (.8 + (i % 3) * .08)) / 2, (i % 2) * .12, .48, h * (.8 + (i % 3) * .08), .14, i % 2 ? '#f4c040' : '#ffe08a', 'metal'); };
    drape(-33.6, FLOOD + 1, 30, 6, 16, PI / 2); drape(42.6, 2, 8, 9, 14, -PI / 2); drape(36, 8, -26, 7, 10, -PI / 2);
    // drain pipes into the nook
    for (const [x, y] of [[-41, -3], [-41, 1.4]]) for (let z = -22; z < 10; z += 2) { a.box(x, y, z + 1, 1.4, 1.4, 2.02, z % 4 ? '#8a8ea0' : '#a8acbc', 'metal'); if (!(z % 8)) a.box(x, y, z, 1.7, 1.7, .4, copper, 'metal'); }
    a.glow(-38.6, -2.2, -12.6, .3, .9, .3, '#ffd86a'); a.box(-38.6, -4.2, -12.6, .8, 1.5, .8, '#6a3a22', 'wood'); a.box(-33.6, -4.5, -12.4, 1.1, 1, 1.1, '#6a3a22', 'wood', 0, .4, 0);
    // marshmallows, wafers and slow swirls riding the flood
    for (let i = 0; i < 46; i++) {
      const x = a.rr(-42, 42), z = a.rr(-42, 42), k = i % 3;
      if (k === 0) { a.box(x, FLOOD + .28, z, a.rr(1, 1.8), .56, a.rr(1, 1.8), i % 2 ? '#fff6f0' : '#ffc8d8', 'cloth', 0, a.rr(0, 3), 0); a.box(x, FLOOD + .6, z, .7, .16, .7, '#ffffff', 'cloth', 0, a.rr(0, 3), 0); }
      else if (k === 1) { const t = a.rr(0, 3); a.box(x, FLOOD + .16, z, 2.6, .3, 1.7, '#e0a858', 'wood', 0, t, a.rr(-.12, .12)); a.box(x, FLOOD + .34, z, 2.2, .06, .14, '#b8823a', 'plain', 0, t, 0); }
      else for (let q = 0; q < 16; q++) { const t = q * .55 + i, r = .5 + q * .2; a.box(x + Math.cos(t) * r, FLOOD + .06 + q * .001, z + Math.sin(t) * r, .7, .06, .26, '#c8966a', 'plain', 0, -t - PI / 2, 0); }
    }
    // chocolate-block cliffs, chimneys and falls all round
    const slab = (x, z, w, h, d, yaw = 0) => { const f = at(a, x, FLOOD - 3, z, yaw); for (let y = 0; y < h; y += 4) for (let u = -w / 2; u < w / 2; u += 5) { const k = a.rr(-.6, .6); f.far(u + 2.5, y + 2, k, 4.8, 3.8, d, choc[((u + y) | 0) & 1 ? 0 : 1], 'plain'); f.far(u + 2.5, y + 2, k + d / 2 + .08, 3.4, 2.6, .16, choc[2], 'plain'); } for (let u = -w / 2; u < w / 2; u += 2.6) f.far(u + 1.3, h - a.rr(0, 1.6), d / 2 + .3, 2.2, a.rr(1.4, 4), .5, '#f8ecdc', 'plain'); };
    slab(-30, -62, 40, 28, 5); slab(34, -58, 34, 22, 5, -.3); slab(-60, -6, 56, 20, 5, PI / 2); slab(60, 0, 52, 24, 5, -PI / 2);
    for (const [x, z, h] of [[-26, -56, 44], [-34, -54, 36], [30, -52, 40], [52, -34, 34]]) { octa(a.far, x, z, FLOOD - 3, h, 2.2, '#c86a5a', 'brick'); octa(a.far, x, z, h, h + 1.2, 2.7, '#f8ecdc'); a.smoke(x, h + 2, z, ['#ffd8c8', '#ff8ab0'], 4); }
    for (const [x, z] of [[18, -57], [-46, -34]]) { for (let y = FLOOD; y < 20; y += 2) a.far(x + Math.sin(y) * .3, y, z + 3, 4.6, 2.05, 1, choc[((y / 2) | 0) % 3 & 1], 'plain'); a.far(x, 21, z + 2.4, 6, 1.4, 3, steel, 'metal'); }
  }

  return finish({
    id: 'choco', name: 'The Chocolate Works', line: 'The machines never stopped.', cast: 'choco',
    theme: { sky: ['#6a2a62', '#ffc8b8'], fog: [46, 135], sun: '#ffe8c8', light: [.98, .86, .82], air: ['#ffd8a8', '#ff8ab0'], abyss: { type: 'water', colors: ['#3a1c10', '#5a2e1a', '#c8966a'] } },
    floorY: -12,
    palette: { top: '#c89868', side: '#8a5232', under: '#54301e', trim: '#fff0dc', pattern: 'stone' },
    skins: {
      wafer: { top: '#eab868', side: '#c08040', under: '#8a5228', trim: '#fff0c8', pattern: 'wood' },
      foil: { top: '#f0c454', side: '#c8882a', under: '#8a5a1a', trim: '#fff6c8', pattern: 'metal' },
      cream: { top: '#f8e4d0', side: '#d87890', under: '#8a4258', trim: '#ffffff', pattern: 'stone' },
      steel: { top: '#b8bccc', side: '#7a7e94', under: '#4a4c60', trim: '#f4c040', pattern: 'metal' },
      belt: { top: '#54485c', side: '#3a3044', under: '#2a2230', trim: '#c8ccd8', pattern: 'metal' },
      liquorice: { top: '#4a2c3a', side: '#2a1620', under: '#1a0c14', trim: '#ff5a7a', pattern: 'wood' },
      plank: { top: '#c88a58', side: '#96603a', under: '#6a4026', trim: '#ffe0b0', pattern: 'wood' },
      pipe: { top: '#8a8ea2', side: '#6a5a68', under: '#3a2c38', trim: '#c8804a', pattern: 'metal' }
    },
    start: [0, 4, 37], exit: [28.5, 12, -23],
    sites: {
      a: site(-24, 0, 16, 16, 16), b: site(24, 6, 14, 16, 16), c: site(0, 12, -18, 18, 16), top: site(0, 20, -35, 8, 8), lm: site(0, 20, -36.5, 4, 4),
      hide: site(-36, -5, -10, 6, 6), npc: site(-3.4, 4, 36, 2, 2), s0: site(6.4, 4, 32.4, 1, 1), s1: site(21.4, 6, 22.4, 1, 1)
    },
    graph: 'a+b > c > top',
    gates: [
      gate('g1', -26, 0, 6, 3.6, 0, ['a', 'b']),
      gate('g2', 10.2, 11.45, -12.9, 3.4, -.75, ['a', 'b']),
      gate('g3', 0, 0, -4.6, 3.4, 0, ['a', 'b'])
    ],
    marks: { gate_in: [0, 4, 41.4, PI], gate_out: [32.4, 12, -23, -PI / 2], centre: [0, 0, 6] },
    pieces,
    flags: ['rev', 'foil', 'chute', 'piston'],
    switches: [
      { flag: 'rev', k: 'lever', at: [2.6, 0, 8.6], mode: 'toggle' },
      { flag: 'foil', k: 'plate', at: [30.8, 6, 20.6], mode: 'hold' },
      { flag: 'chute', k: 'valve', at: [24.4, 12, -17.8], mode: 'once' },
      { flag: 'piston', k: 'crank', at: [-12, 12, -19.2], mode: 'once' }
    ],
    volumes: [{ k: 'water', id: 'flood', x: 0, z: 0, w: 90, d: 90, bed: -12, levels: [FLOOD], kind: 'choco', deep: 'reset' }],
    zones: [cam(0, 4, 37.5, 4.5, { pitch: .42, dist: 9.8 }), cam(0, 12, -25, 4, { pitch: .4, dist: 9.5 }), spiral(0, 16, -35, 9.4, 5), cam(14, 9, -6, 7, { h: 4, pitch: .9 })],
    checkpoints: [[0, 4, 37], [-24, 0, 16], [24, 6, 14], [0, 12, -18], [0, 0, 6], [0, 20, -35], [28, 12, -22], [-36, -5, -10]],
    secrets: [[0, 17.3, -43.9], [-28, 0, 35.2], [38, 6, 14]],
    chests: [[-29, 0, 22], [30.6, 6, 12], [-34, -5, -10], [31, 12, -25.5]],
    find: { id: 'choco_mould', name: 'The Mystery Mould', at: [-2.6, 0, 7], r: 2, v: 'HOLD', p: { pads: [[-2.6, 0, 7]], latch: true } },
    props: ['cocoa sacks', 'cog stacks', 'gumball cannon', 'gold foil drapes', 'striped valve wheel trio', 'mould press'],
    mechanic: { id: 'conveyor', family: 'belt' },
    art
  });
})();

/* =====================================================================================================
   14. sky_castle: a real walled castle: bailey, wall walks, great hall, corner towers, cellar and keep
   ===================================================================================================== */
const sky_castle = (() => {
  const pieces = [
    D(0, 0, 37, 10, 10, { skin: 'timber' }),                 // S: the causeway
    D(0, 0, 16, 20, 14, { skin: 'meadow' }),                 // A: the outer bailey
    D(-28, 8, -2, 14, 16, { skin: 'court' }),                // B: the west wall tower
    D(4, 12, -18, 20, 16, { skin: 'hall' }),                 // C: the great hall
    RM(4, 12, -18, 20, 16, { h: 3.6, floor: false, roof: 'none', skin: 'court', doors: [{ side: 's', at: 5, w: 3.4 }, { side: 'w', at: 0, w: 3.2 }, { side: 'e', at: -1.5, w: 3 }, { side: 'e', at: 4, w: 3 }, { side: 'n', at: 0, w: 3.4 }] }),
    D(4, 26, -36, 8, 7, { skin: 'gilt' }),                   // T: the keep roof
    D(30, 8, -10, 14, 14, { skin: 'court' }),                // E: the east wall tower
    D(28, 12, -16, 10, 10, { skin: 'gilt' }),                // X: the sally port
    // the drawbridge (s0, s1) and the cellar stairs
    BR([0, 0, 32], [0, 0, 23], 3.4, { skin: 'timber', sag: .15 }),
    S(3.2, [[5, 0, 36], [18, -3, 37], [30, -6, 32], [30, -6, 20.5]], { skin: 'court' }),
    // bailey to the towers, the walls walks, and the long stair up to the hall
    S(3.4, [[-10, 0, 18], [-18, 4, 22.4], [-26, 8, 18], [-26, 8, 6]], { skin: 'court' }),
    S(3.4, [[10, 0, 14], [22, 4, 12], [27, 8, 1], [27, 8, -3]], { skin: 'court' }),
    BR([-21, 8, -6], [-6, 12, -18], 3, { skin: 'timber', sag: .3 }),
    BR([23, 8, -10], [14, 12, -14], 2.8, { skin: 'timber', sag: .15 }),
    S(3.4, [[-8, 0, 9], [-8, 5, -2], [9, 12, -2], [9, 12, -10]], { skin: 'hall' }),
    // C -> T: round the white keep
    D(4, 12, -27.6, 3.4, 3.4, { skin: 'court' }),
    HX(4, -36, 7, 3, 12, 26, 0, PI * 2.5, { skin: 'court', look: 'stairs' }),
    D(9.8, 26, -36, 3.8, 3.2, { skin: 'gilt' }),
    // E -> X by the ladder, C -> X along the gallery
    LD(28, -10.8, 8, 12, 0, { skin: 'timber' }),
    D(18.5, 12, -19.5, 9.4, 3, { skin: 'court' }),
    // S/A -> H: the cellar, H -> E by the bucket hoist
    S(3, [[10, 0, 20], [25.5, -6, 17]], { skin: 'court' }),
    RM(30, -6, 16, 9, 9, { h: 4, roof: 'flat', skin: 'cellar', doors: [{ side: 'w', at: 1, w: 3 }, { side: 's', at: 0, w: 3.2 }, { side: 'n', at: 2, w: 3 }] }),
    LF(32, -6, 10, 3, 3, [0, 14, 0], { skin: 'timber' }),
    D(32.6, 8, 2.8, 3, 11.6, { skin: 'timber' }),
    // the ways home: a zip from the keep, and a second stair that drops when someone pulls the lever up there
    ZP([.9, 26, -33.3], [-24, 8, -7]), ZP([7.1, 26, -33.3], [6.6, 0, 12]),
    D(24.2, 8, -22.2, 3.2, 10.6, { skin: 'timber' }), D(22.4, 8, -28.3, 3.4, 2.8, { skin: 'timber' }),
    HX(22, -34, 5, 3, 8, 26, 0, PI * 3.5, { skin: 'timber', look: 'stairs', shortcut: true, when: { flag: 'stair', on: true } }),
    D(13.6, 26, -35.4, 7.4, 3, { skin: 'gilt', shortcut: true, when: { flag: 'stair', on: true } }),
    // THE COUNTERWEIGHTS: the plate on the west tower lowers one bridge and lifts the other
    D(-28, 8, -12.7, 3.2, 5.4, { skin: 'timber', when: { flag: 'weight', on: true } }), D(-28, 8, -18, 6.4, 5.4, { skin: 'gilt' }),
    D(38.2, 8, -8, 2.6, 3.2, { skin: 'timber', when: { flag: 'weight', not: true, on: true } }), D(42, 8, -8, 5.2, 5.4, { skin: 'gilt' }),
    // secret behind the keep, and one behind the oubliette's barred door
    D(-6.8, 20.5, -36, 5.2, 3.4, { skin: 'gilt' }),
    D(35.2, -6, 16, 1.6, 3.2, { skin: 'court' }),
    RM(39.4, -6, 16, 7, 7, { h: 4, roof: 'flat', skin: 'cellar', doors: [{ side: 'w', at: 0, w: 3, id: 'oubliette', when: { flag: 'oubliette' } }] }),
    // things that stand in the way
    HB(27.9, -6, 12.5, 3.4, 1.4, 1), HB(33, -6, 19.5, 2.2, 1.4, 1.4), HB(-4.5, 0, 40.8, .7, .7, 3), HB(4.5, 0, 40.8, .7, .7, 3), HB(-9.4, 0, 9.6, .5, .5, 3), HB(9.4, 0, 9.6, .5, .5, 3),
    HB(31.4, 12, -19.8, 1.8, 1.4, 2), HB(-34, 8, 4.8, .7, .7, 3), HB(36, 8, -4, .7, .7, 3),
    HB(-8.4, 0, 13.6, 2.4, 3, 1.6), HB(8.4, 0, 11, 1.2, 1.2, 2.4), HB(8.4, 0, 17.4, 1.2, 1.2, 2.4), HB(-32, 8, -8.8, 2.4, 1.4, 1.6), HB(32.6, 8, -15.2, 2, 1.6, 2),
    HB(-3.6, 12, -23.4, 1.4, 2.8, 1), HB(11.8, 12, -23.4, 1.4, 2.8, 1), HB(-3.6, 12, -12.8, 1.4, 2.8, 1), HB(11.8, 12, -11.8, 1.4, 2.2, 1), HB(-.4, 12, -25, 2, 1, 1.4),
    HB(-9, 0, 22, 1.2, 1.2, 2), HB(9, 0, 22, 1.2, 1.2, 2), HB(-34, 8, -9, 1.2, 1.2, 2.2), HB(12.4, 12, -24.4, 1.6, 1.6, 2)
  ];

  function art(a) {
    const stone = ['#e8e4f4', '#d8d4ec', '#c4bee0'], white = '#f6f2ff', dark = '#6a5f96', roof = ['#e7788e', '#d2637f'], gold = '#ffcc55', wood = '#a8784e', iron = '#5a5680', cyan = '#3fb6c9';
    // a round tower body with string courses and lit slits
    const drum = (x, z, y0, y1, r, f = a.far) => {
      octa(f, x, z, y0, y1, r, stone[1], 'brick');
      for (let y = y0 + 3; y < y1 - 1; y += 5) { hoop(f, x, y, z, r + .08, 14, .4, .26, stone[2], 'brick'); for (let k = 0; k < 4; k++) { const t = k / 4 * TAU + y; a.glow(x + Math.sin(t) * (r + .02), y + 2, z + Math.cos(t) * (r + .02), .28, 1, .12, '#ffd27a', 0, t, 0); } }
    };
    // a cone roof with its flag
    const cone = (x, z, y, r, col = 0) => {
      for (let i = 0; i < 6; i++) octa(a.box, x, z, y + i * r * .34, y + (i + 1) * r * .34, r * (1.2 - i * .19), roof[(i + col) % 2], 'roof');
      const top = y + r * 2.04; a.box(x, top + 1.2, z, .16, 2.4, .16, gold, 'metal');
      const flag = a.group(x, top + 2, z, b => { for (let i = 0; i < 4; i++) b.box(.4 + i * .5, 0, 0, .52, .9 - i * .12, .08, i % 2 ? '#2a9ab0' : cyan, 'cloth'); });
      a.anim((dt, t) => { flag.rotation.y = Math.sin(t * 2.4 + x) * .35; flag.scale.x = 1 + Math.sin(t * 7 + z) * .08; });
    };
    const crenels = (x0, z0, x1, z1, y, step = 1.6, col = white) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / (step * 1.4))); for (let i = 0; i <= n; i++) a.box(x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, .7, .7, .7, col, 'brick'); };
    const curtain = (x0, z0, x1, z1, y0, y1) => { const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0); a.far((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 1.4, y1 - y0, len, stone[0], 'brick', 0, yaw, 0); a.far((x0 + x1) / 2, y1 - .1, (z0 + z1) / 2, 2, .4, len, stone[2], 'brick', 0, yaw, 0); for (let y = y0 + 4; y < y1 - 1; y += 4) a.far((x0 + x1) / 2, y, (z0 + z1) / 2, 1.7, .3, len - .2, stone[2], 'brick', 0, yaw, 0); crenels(x0, z0, x1, z1, y1 + .4); };
    // THE WHITE KEEP, with flags snapping
    drum(4, -36, -18, 25.3, 4.2); hoop(a.box, 4, 24.6, -36, 4.5, 20, .9, .5, stone[0], 'brick');
    for (const [x, z, h] of [[-5.4, -46.4, 30], [13.6, -46.4, 33], [4, -48.6, 36]]) { drum(x, z, -18, h, 2); cone(x, z, h, 2.2, x > 0 ? 1 : 0); }
    a.box(4, 30.5, -40.6, 3.4, 4, .14, '#d8344a', 'cloth'); a.box(4, 30.5, -40.5, 1.2, 1.2, .1, gold, 'metal', 0, 0, PI / 4);
    // the mass of the castle below every floor
    drum(-28, -2, -18, 7.3, 6.4); drum(30, -10, -18, 7.3, 6); drum(-28, -18, -18, 7.3, 2.2); drum(42, -8, -18, 7.3, 1.8); drum(31, -20, -18, 11.2, 1.4);
    for (const [x0, z0, x1, z1, h] of [[-9, 10, 9, 10, -1], [9, 10, 9, 22, -1], [9, 22, -9, 22, -1], [-9, 22, -9, 10, -1], [-5, -25, 13, -25, 11], [13, -25, 13, -11, 11], [13, -11, -5, -11, -1.6], [-5, -11, -5, -25, 11]]) curtain(x0, z0, x1, z1, -18, h);
    // turrets at the corners
    for (const [x, z, y, r, c] of [[-38, -12, 17, 2.8, 0], [-37.6, 9, 14, 2.4, 1], [40, -19, 19, 2.8, 1], [39.6, 3.4, 15, 2.2, 0], [-13, 27, 6, 2.2, 1], [13.6, 27.4, 6, 2.2, 0], [-10, -29.4, 20, 2.2, 0]]) { drum(x, z, -18, y, r); cone(x, z, y, r + .1, c); }
    // gatehouse over the drawbridge
    for (const s of [-1, 1]) { drum(s * 6, 24.6, -18, 6.5, 1.8); cone(s * 6, 24.6, 6.5, 1.9, s > 0 ? 1 : 0); strand(a.box, [s * 4.4, 5.2, 24.4], [s * 2, .5, 31.6], .2, 7, iron, .16); }
    a.box(0, 5.2, 24.4, 8.4, 1.4, 1.6, stone[0], 'brick'); crenels(-4, 24.4, 4, 24.4, 6.4, 1.4);
    for (let i = -3; i <= 3; i++) { a.box(i * .5, 4.2, 24.4, .14, 1.4, .2, iron, 'metal'); a.box(i * .5, 3.4, 24.4, .24, .24, .24, iron, 'metal', 0, 0, PI / 4); }
    // the bailey at work: a hay cart, two straw knights to hit, a well-worn practice ring
    { const x = -8.4, z = 13.6; a.box(x, .9, z, 2, .5, 2.8, wood, 'wood'); a.box(x, 1.6, z, 1.7, .9, 2.4, '#e8c860', 'sand'); a.box(x + .1, 2.2, z - .2, 1.2, .5, 1.6, '#f4d878', 'sand', 0, .4, 0); for (const s of [-1, 1]) { a.box(x + s * 1.1, .6, z + .5, .2, 1.2, 1.2, '#6a4224', 'wood'); a.box(x + s * 1.1, .6, z + .5, .18, 1.2, 1.2, '#6a4224', 'wood', .785, 0, 0); } a.box(x, .7, z - 1.9, .2, .2, 1.4, wood, 'wood', -.3, 0, 0); }
    for (const [x, z] of [[8.4, 11], [8.4, 17.4]]) { a.box(x, 1, z, .26, 2, .26, wood, 'wood'); a.box(x, 1.4, z, .8, 1, .6, '#e8c860', 'sand'); a.box(x, 1.55, z, 1.6, .22, .22, wood, 'wood'); a.box(x, 2.2, z, .56, .56, .56, '#d8c8a0', 'cloth'); a.box(x, 2.56, z, .7, .2, .7, iron, 'metal'); a.box(x - .42, 1.4, z, .05, .5, .5, '#d8344a', 'cloth', .785, 0, 0); }
    // painted marks on the tower tops: the archers' target out west, the watchman's chequer out east
    for (const [r, c] of [[4.6, '#d8344a'], [3.5, '#f6f2ff'], [2.4, '#d8344a'], [1.3, '#f6f2ff'], [.5, gold]]) octa(a.box, -28, -2, 7.9, 8.006 + (5 - r) * .002, r, c, 'cloth');
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (!((i + j) & 1)) a.box(30 + i * 1.3, 8.008, -10 + j * 1.3, 1.28, .012, 1.28, Math.abs(i) + Math.abs(j) > 3 ? '#8a84b8' : '#2a9ab0', 'stone');
    // the west tower's ballista, aimed at the clouds; the east tower's long spyglass
    { const f = at(a, -32, 8, -8.8, .5); f.box(0, .6, 0, .7, 1.2, .7, wood, 'wood'); f.box(0, 1.35, 0, .5, .36, 2.8, wood, 'wood'); for (const s of [-1, 1]) f.box(s * .9, 1.4, -.9, 1.8, .24, .26, '#8a5a34', 'wood', 0, s * .4, 0); f.box(0, 1.62, -.4, .14, .14, 2.8, '#c4c8e0', 'metal'); f.box(0, 1.62, -1.9, .36, .36, .36, iron, 'metal', 0, 0, .785); }
    { const f = at(a, 32.6, 8, -15.2, -.5); for (const s of [-1, 1]) f.box(s * .4, .9, 0, .16, 1.9, .16, wood, 'wood', 0, 0, s * .3); f.box(0, 2, 0, .6, .6, 2, gold, 'metal', .3, 0, 0); f.box(0, 2.34, -1.1, .84, .84, .5, gold, 'metal', .3, 0, 0); f.glow(0, 2.42, -1.38, .6, .6, .06, '#8ad8ff', .3); }
    // the great hall: feast tables down both walls and the landlord's empty chair
    for (const [x, z, d] of [[-3.6, -23.4, 2.8], [11.8, -23.4, 2.8], [-3.6, -12.8, 2.8], [11.8, -11.8, 2.2]]) { a.box(x, 13, z, 1.4, .16, d, '#f4ecd8', 'cloth'); a.box(x, 12.5, z, 1.1, .9, d - .4, '#8a5a34', 'wood'); for (let i = 0; i < d - .4; i++) { a.box(x, 13.18, z - d / 2 + .6 + i, .5, .2, .5, i % 2 ? '#e8a050' : '#c85a5a', 'plain', 0, .6, 0); candle(a, x + .4, 13.08, z - d / 2 + 1 + i, .34); } }
    { const x = -.4, z = -25; a.box(x, 12.5, z, 2, 1, 1.4, gold, 'metal'); a.box(x, 14.4, z - .5, 2.2, 3.4, .4, gold, 'metal'); a.box(x, 14.2, z - .26, 1.4, 2.4, .1, '#d8344a', 'cloth'); for (const s of [-1, 1]) { a.box(x + s * .9, 13.3, z, .3, .6, 1.2, gold, 'metal'); orb(a.box, x + s * 1, 16.3, z - .5, .3, '#8ad8ff'); } }
    // long banners on the hall walls and by the bailey
    const banner = (x, y, z, yaw, col) => { const f = at(a, x, y, z, yaw); f.box(0, 0, 0, 1.8, .2, .2, gold, 'metal'); f.box(0, -1.4, 0, 1.4, 2.6, .1, col, 'cloth'); f.box(0, -3, 0, .9, .9, .09, col, 'cloth', 0, 0, PI / 4); f.box(0, -1.3, .07, .6, .6, .06, gold, 'cloth', 0, 0, PI / 4); };
    for (const x of [-3.2, .2, 7.6]) banner(x, 15.3, -25.2, 0, x > 1 ? '#3fb6c9' : '#d8344a');
    for (const z of [-22.4, -16]) { banner(-5.3, 15.3, z, PI / 2, '#d8344a'); }
    for (const x of [-9.4, 9.4]) { a.box(x, 2.4, 9.6, .2, 4.8, .2, wood, 'wood'); banner(x, 4.8, 9.8, 0, '#3fb6c9'); }
    // empty armour stands
    const armour = (x, y, z, yaw) => { const f = at(a, x, y, z, yaw); f.box(0, .1, 0, 1, .2, 1, wood, 'wood'); for (const s of [-1, 1]) f.box(s * .2, .6, 0, .24, .8, .28, '#a8acc8', 'metal'); f.box(0, 1.34, 0, .8, .7, .48, '#c4c8e0', 'metal'); for (const s of [-1, 1]) { f.box(s * .54, 1.5, 0, .3, .3, .5, '#8a8eb0', 'metal'); f.box(s * .56, 1.1, 0, .18, .6, .2, '#a8acc8', 'metal'); } f.box(0, 1.95, 0, .46, .46, .46, '#c4c8e0', 'metal'); f.box(0, 1.98, .24, .34, .08, .03, '#2a2040'); f.box(0, 2.34, -.05, .12, .34, .4, '#d8344a', 'cloth'); };
    armour(-9, 0, 22, .6); armour(9, 0, 22, -.6); armour(-34, 8, -9, .8); armour(12.4, 12, -24.4, -.5);
    // the siege ladle, big enough to bathe in
    { a.box(36, 9.6, 1.2, .5, 3.4, .5, wood, 'wood'); a.box(39, 11.4, 1.2, 6.6, .4, .4, iron, 'metal', 0, 0, .18); for (let i = 0; i < 3; i++) octa(a.box, 42.6, 1.2, 10.4 + i * .5, 10.9 + i * .5, 1 + i * .25, iron, 'metal'); octa(a.box, 42.6, 1.2, 11.8, 11.9, 1.4, '#8ad8ff'); drum(36, 1.2, -18, 8, 1.2); a.drip(42.6, 10.2, 1.2, ['#bfe8ff']); }
    // the bill-hound baskets in the cellar, and the barrels labelled for winter
    for (const [x, z] of [[27, 12.6], [28.8, 12.4]]) { octa(a.box, x, z, -6, -5.5, .7, '#b8864a', 'wood'); a.box(x, -5.38, z, 1, .24, .8, '#d8344a', 'cloth'); a.box(x + .1, -5.14, z, .6, .34, .4, '#7a5a4a', 'fur'); a.box(x + .46, -5.0, z, .26, .26, .3, '#7a5a4a', 'fur'); }
    for (const [x, y, z] of [[33.4, -6, 19.4], [32.6, -4.8, 19.6]]) { octa(a.box, x, z, y, y + 1.1, .6, wood, 'wood'); hoop(a.box, x, y + .3, z, .62, 10, .12, .1, iron, 'metal'); a.box(x, y + .7, z - .66, .5, .3, .04, '#f4ecd8', 'cloth'); }
    lamp(a, 26.4, -6, 19.6, 1.8, '#ffd27a'); lamp(a, -34, 8, 4.8, 2.6, '#ffd27a'); lamp(a, 36, 8, -4, 2.6, '#ffd27a'); lamp(a, -4.4, 0, 40.8, 2.6, '#ffd27a'); lamp(a, 4.4, 0, 40.8, 2.6, '#ffd27a');
    // the portcullis winch by the sally port
    { const x = 31.4, z = -19.8; a.box(x, 12.5, z, 1.4, 1, 1, stone[2], 'brick'); a.box(x, 13.3, z, .5, 1, .5, wood, 'wood'); a.box(x, 13.8, z, 1.6, .8, .8, wood, 'wood'); for (let i = 0; i < 8; i++) a.box(x, 13.8 + Math.sin(i * PI / 4) * .9, z + Math.cos(i * PI / 4) * .9, .24, .2, .5, gold, 'metal', -i * PI / 4, 0, 0); strand(a.box, [x, 13.8, z], [33.4, 12.4, -11.4], .1, 6, iron, .14); }
    // the court's inlays: a compass in the bailey, the carpet up the hall, a sun on the keep
    hoop(a.box, 0, .012, 16, 5.6, 40, .016, .34, '#9a88d8'); hoop(a.box, 0, .014, 16, 4.6, 36, .016, .14, gold);
    for (let i = 0; i < 8; i++) a.box(Math.sin(i * PI / 4) * 2.4, .012 + (i % 2) * .002, 16 + Math.cos(i * PI / 4) * 2.4, .34, .014, 4.6 - (i % 2) * 2, '#9a88d8', 'plain', 0, i * PI / 4, 0);
    a.box(4, 12.006, -18, 3, .012, 15, '#c8506a', 'cloth'); for (const s of [-1, 1]) a.box(4 + s * 1.65, 12.01, -18, .24, .012, 15, gold, 'cloth');
    for (let i = -2; i <= 2; i++) a.box(4, 12.016, -18 + i * 3, 1, .012, 1, gold, 'cloth', 0, PI / 4, 0);
    hoop(a.box, 4, 26.012, -36, 2.6, 24, .016, .24, '#c8506a'); for (let i = 0; i < 12; i++) a.box(4 + Math.sin(i * PI / 6) * 1.5, 26.01, -36 + Math.cos(i * PI / 6) * 1.5, .18, .012, 1.2, '#c8506a', 'plain', 0, i * PI / 6, 0);
    // puffs of cloud in the moat of sky, and other keeps far off
    for (const [x, y, z, s] of [[-16, -12, 30, 4], [18, -13, 4, 3.4], [-12, -11, -6, 3], [44, -12, 26, 5], [-42, -13, 28, 5], [46, -10, -36, 4], [-44, -12, -36, 4], [14, -14, 46, 4]])
      for (let i = 0; i < 5; i++) { const px = x + (i - 2) * s * .5, r = s * (.5 - Math.abs(i - 2) * .1); a.far(px, y + r * .3, z + Math.sin(i * 2) * s * .3, r * 2, r * 1.1, r * 1.8, i % 2 ? '#f4ecff' : '#d8d0f4'); }
    for (const [x, y, z, s] of [[-54, 4, -78, 1.3], [50, 12, -70, 1]]) { a.far(x, y - 4, z, 24 * s, 4, 12 * s, '#d8cef4'); a.far(x, y - 8, z, 14 * s, 4, 8 * s, '#c4b6e8'); for (const [u, h, w] of [[-8, 12, 4], [-2, 20, 5], [5, 15, 4.5], [10, 9, 3.4]]) { a.far(x + u * s, y + h * s / 2 - 2, z, w * s, h * s, w * s, '#ece6fa'); for (let i = 0; i < 4; i++) a.far(x + u * s, y + h * s - 2 + i * 1.1 * s, z, (w + 1 - i * 1.4) * s, 1.2 * s, (w + 1 - i * 1.4) * s, roof[i % 2]); } }
    a.sparkle(4, 30, -36, 8, ['#fff2a8', '#ffffff'], 3, -.3);
  }

  return finish({
    id: 'sky_castle', name: 'The Cloud Castle', line: 'The landlord’s own front door. It is rude to knock.', cast: 'charge',
    theme: { sky: ['#3656c8', '#ffd2bc'], fog: [48, 140], sun: '#fff4dc', light: [.94, .88, .96], air: ['#ffffff', '#ffe0c8'], abyss: { type: 'cloud', colors: ['#8c92d8', '#c8bce8', '#fff0f0'] } },
    floorY: -18,
    palette: { top: '#dcd6ee', side: '#b6b0da', under: '#8a84b8', trim: '#ffffff', pattern: 'stone' },
    skins: {
      court: { top: '#d4cee8', side: '#b8b2dc', under: '#8a84b8', trim: '#ffffff', pattern: 'stone' },
      hall: { top: '#c8a4c0', side: '#a890c0', under: '#7a6898', trim: '#ffe8b0', pattern: 'brick' },
      meadow: { top: '#b4d8b4', side: '#a0a8d0', under: '#7a80ac', trim: '#f4fff0', pattern: 'leaf' },
      timber: { top: '#cc9668', side: '#96684a', under: '#684632', trim: '#f4d098', pattern: 'wood' },
      gilt: { top: '#f8d896', side: '#d0a070', under: '#9a7060', trim: '#fff6d0', pattern: 'stone' },
      cellar: { top: '#8a86a8', side: '#6a6490', under: '#484468', trim: '#c4bee0', pattern: 'brick' }
    },
    start: [0, 0, 37], exit: [28, 12, -16.5],
    sites: {
      a: site(0, 0, 16, 20, 14), b: site(-28, 8, -2, 14, 16), c: site(4, 12, -18, 20, 16), top: site(4, 26, -36, 7, 6), lm: site(4, 26, -38, 2, 1),
      hide: site(30, -6, 16, 6, 6), npc: site(-3, 0, 37.5, 2, 2), s0: site(0, 0, 32, 1, 1), s1: site(0, 0, 23, 1, 1)
    },
    graph: 'a > b|c > top',
    gates: [
      gate('g1', -8, .5, 8, 3.6, 0, ['a']),
      gate('g2', -8.6, 11.3, -15.9, 3.4, -.9, ['a']),
      gate('g3', 16.4, 10.9, -13, 3.2, 1.15, ['a']),
      gate('g4', 17, 12, -19.5, 3.2, PI / 2, ['a']),
      gate('g5', 4, 12, -27.6, 3.6, 0, ['b', 'c'], { any: true }),
      gate('g6', -13, 1.5, 19.65, 3.6, -1.07, ['a'])
    ],
    marks: { gate_in: [0, 0, 41, PI], gate_out: [28, 12, -20.2, 0], centre: [4, 12, -18], keep: [4, 26, -36] },
    pieces,
    flags: ['weight', 'stair', 'oubliette'],
    switches: [
      { flag: 'weight', k: 'plate', at: [-22.6, 8, -8.6], mode: 'hold' },
      { flag: 'stair', k: 'lever', at: [1.2, 26, -38.4], mode: 'once' },
      { flag: 'oubliette', k: 'plate', at: [27, -6, 19], mode: 'hold' }
    ],
    zones: [cam(0, 0, 37, 4.5, { pitch: .44, dist: 9.8 }), cam(0, 0, 25, 4, { pitch: .5, dist: 9 }), spiral(4, 19, -36, 9, 9), spiral(22, 17, -34, 7, 10)],
    checkpoints: [[0, 0, 37], [0, 0, 16], [-28, 8, -2], [4, 12, -18], [4, 26, -36], [30, 8, -10], [28, 12, -16], [30, -6, 16]],
    secrets: [[-28, 8, -18.4], [-8, 20.5, -36], [41, -6, 16]],
    chests: [[-8.4, 0, 11], [-33, 8, 3.6], [43, 8, -8], [35.4, 8, -5]],
    find: { id: 'sky_castle_armour', name: 'The Shy Armour', at: [35, 8, -13], r: 2, v: 'SNEAK', p: { watchers: [[35, 8, -13]], cycle: [3, 3] } },
    props: ['empty armour stands', 'long banners', 'a siege ladle', 'the bill-hound baskets', 'a portcullis winch'],
    mechanic: { id: 'counterweight', family: 'counterweight' },
    art
  });
})();

/* =====================================================================================================
   24. shadow_gala: a round ballroom of turning rings, two mezzanines, a chandelier and the room behind the wall
   ===================================================================================================== */
const shadow_gala = (() => {
  const CZ = 8, ring = (dir, phase) => ({ period: 16, notches: 8, hold: 1.3, dir, phase, cx: 0, cz: CZ });
  // an arc of gilt rail that rides one of the turning floors: the way in is wherever the gap is
  const rail = (ang, r, len, spin) => BK(Math.sin(ang) * r, 0, .95, CZ + Math.cos(ang) * r, len, .34, { yaw: ang, skin: 'gilt', spin });
  const pieces = [
    D(0, 4, 36, 14, 8, { skin: 'porch' }),                   // S: the carriage door
    // A: the dance floor. A still middle and two rings that turn against each other
    O(0, 0, CZ, 8.2, { skin: 'ballroom', thick: .8, hold: 'none' }),
    O(0, 0, CZ, 10.6, { r0: 8.2, skin: 'ringa', thick: .8, spin: ring(1, 0), hold: 'none' }),
    O(0, 0, CZ, 13, { r0: 10.6, skin: 'ringb', thick: .8, spin: ring(-1, 0), hold: 'none' }),
    ...[0, 1, 2].map(i => rail(i * TAU / 3 + .5, 10.35, 7.4, ring(1, 0))),
    D(-28, 10, -4, 14, 18, { skin: 'mezz' }),                // B: west mezzanine
    D(28, 10, -2, 14, 18, { skin: 'mezz' }),                 // C: east mezzanine
    D(0, 16, -32, 14, 10, { skin: 'loft' }),                 // T: the chandelier loft
    RM(-28, 4, -32, 10, 10, { h: 4, roof: 'flat', skin: 'cloak', doors: [{ side: 's', at: -3, w: 3 }, { side: 'e', at: 0, w: 3 }] }),   // H
    D(28, -4, 28, 10, 10, { skin: 'pantry' }),               // K: the butler's pantry
    D(16, 10, -10, 10, 10, { skin: 'porch' }),               // X: the balcony
    // the grand stairs: down to the floor, and up to each mezzanine (s0, s1 on the west one)
    S(3.6, [[0, 4, 32], [0, 4, 29.6], [-11, 2, 29], [-11, 2, 23], [-3, 0, 20.6]], { skin: 'carpet' }),
    S(2.8, [[-7, 4, 36], [-20, 8, 35], [-27, 10, 24], [-27, 10, 5]], { skin: 'carpet' }),
    S(2.8, [[7, 4, 36], [21, 4, 36], [37.6, 7, 33], [37.6, 9, 23], [30, 10, 19], [30, 10, 7]], { skin: 'carpet' }),
    // the curtain cord: hang on and swing from the east mezzanine home to the door
    ZP([26.4, 10, 5.2], [6, 4, 34]),
    D(-13.6, 0, 9, 3, 3, { skin: 'mezz' }), D(10.2, 0, 16.6, 3.4, 3.4, { skin: 'mezz' }),
    S(3, [[-15, 0, 9], [-16.8, 0, 9], [-16.8, 10, -12], [-21, 10, -12]], { skin: 'carpet' }),
    S(3, [[11.6, 0, 16.6], [17, 0, 16.6], [17, 10, -5], [21, 10, -5]], { skin: 'carpet' }),
    // the chandelier chain walks up to the loft
    BR([-23.4, 10, -13], [-19, 13, -22], 2.6, { skin: 'chain', sag: .25 }), D(-17.6, 13, -23.8, 4.2, 4.2, { skin: 'loft', hold: 'pillar' }), BR([-15.6, 13, -24.6], [-7, 16, -29], 2.6, { skin: 'chain', sag: .25 }),
    BR([29, 10, -11], [23.4, 13, -29.4], 2.6, { skin: 'chain', sag: .3 }), D(22, 13, -31, 4, 4, { skin: 'loft', hold: 'pillar' }),
    BR([20, 13, -31.6], [7, 16, -34], 2.6, { skin: 'chain', sag: .35 }),
    // X -> T, the narrow gallery stair
    S(3, [[13, 10, -15], [13, 16, -29], [7, 16, -29]], { skin: 'carpet' }),
    // B -> H -> T: behind the wall, through the cloakroom and up the ropes
    S(3, [[-31, 10, -13], [-31, 4, -27]], { skin: 'cloak' }),
    D(-15.2, 4, -32, 15.8, 3, { skin: 'cloak' }),
    LD(-7, -32, 4, 16, -PI / 2, { style: 'rope', skin: 'loft' }),
    // S -> K and the dumb waiter back up to C
    S(3, [[7, 4, 33], [23, -4, 28]], { skin: 'pantry' }),
    LF(25, -4, 21.4, 3, 3, [0, 14, 0], { skin: 'gilt' }),
    D(25, 10, 13.5, 3, 13, { skin: 'porch' }),
    // the way back: a cushion that throws you from the loft to the middle of the floor
    { k: 'pad', x: 0, y: 16, z: -28.4, to: [0, 0, 3], shortcut: true },
    // secret behind the chandelier loft
    D(0, 16, -39.8, 3, 5.8, { skin: 'loft' }), D(0, 16, -43, 6, 1.8, { skin: 'loft' }),
    // secret on the gliding stage: ride it out from the ring to the quartet's balcony
    D(-9.6, 0, -1.6, 3.2, 3.2, { skin: 'gilt', route: { pts: [[-9.6, 0, -1.6], [-11.7, 0, -8.6]], period: 12, stops: 2.5, loop: false } }), D(-12, 0, -12.6, 4.4, 5.2, { skin: 'ballroom' }),
    // secret in the sacristy of spoons: somebody stands on the plate
    D(34, -4, 28, 2.2, 3.2, { skin: 'pantry' }),
    RM(38.6, -4, 28, 7, 7, { h: 4, roof: 'flat', skin: 'cloak', doors: [{ side: 'w', at: 0, w: 3, id: 'silver', when: { flag: 'silver' } }] }),
    // things that stand in the way
    HB(-22.6, 10, 3.6, 2.4, 2, 2.2), HB(-33.4, 10, 3, 1.4, 1.4, 1.4), HB(24, 10, -9.6, 4, 1.4, 1.2), HB(22.6, 10, 5.4, 1.6, 1.6, 3),
    HB(-34.2, 10, -11.6, 1.4, 1.4, 2), HB(34.2, 10, 4.8, 1.2, 1.2, 2), HB(-34.4, 10, -12.4, .7, .7, 3), HB(34.4, 10, -10.4, .7, .7, 3), HB(34.4, 10, 6.4, .7, .7, 3), HB(20.4, 10, -14.4, .7, .7, 3), HB(-12, 0, -13, 1, 1, 1), HB(-34, 10, 3.6, 1.2, 1.2, 2), HB(31.6, -4, 24.6, 2.4, 1.6, 1.2), HB(-24.6, 4, -35.6, 1.4, 1.4, 2)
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
    const MZ = -46, MY = 30;
    orb(a.box, 0, MY, MZ - 2, 4.6, '#f4ecec', 'bone');
    a.box(0, MY + 1, MZ + 2.8, 9.6, 3, .8, gold, 'metal'); for (const s of [-1, 1]) { a.box(s * 5.4, MY + 2.4, MZ + 2.4, 2.6, 1.4, .6, gold, 'metal', 0, 0, s * .6); for (let i = 0; i < 4; i++) a.box(s * (5.6 + i * .7), MY + 4 + i * 1.1, MZ + 2 - i * .2, .7, 2.6 + i * .4, .3, i % 2 ? '#d8b0ff' : '#8a5ac8', 'cloth', 0, 0, -s * (.4 + i * .14)); }
    a.glow(-2.2, MY + 1, MZ + 3.3, 2, 1.1, .1, '#2a1438'); a.glow(-2.2, MY + 1, MZ + 3.4, .6, .9, .1, '#d8b0ff');
    const wink = a.group(2.2, MY + 1, MZ + 3.34, (b, l) => { l.box(0, 0, 0, 2, 1.1, .1, '#2a1438'); l.box(0, 0, .08, .6, .9, .06, '#d8b0ff'); });
    a.anim((dt, t) => wink.scale.y = (t % 5) > 4.6 ? .08 : 1);
    a.box(0, MY - 3.2, MZ + 2.6, 3.4, .5, .3, '#c83a5a', 'cloth'); for (const s of [-1, 1]) a.box(s * 1.9, MY - 2.9, MZ + 2.6, .9, .4, .3, '#c83a5a', 'cloth', 0, 0, s * .5);
    // the ballroom floor: lit squares in the middle, a star at its heart, gilt borders on the turning rings
    for (let i = -5; i <= 4; i++) for (let j = -5; j <= 4; j++) { const x = i * 1.5 + .75, z = j * 1.5 + .75; if (Math.hypot(x, z) > 7 || (i + j) & 1) continue; a.box(x, .006, CZ + z, 1.42, .012, 1.42, (i & 1) ? '#e8d8c8' : '#d8c4e0', 'stone'); }
    hoop(a.box, 0, .012, CZ, 7.6, 48, .016, .28, gold, 'metal');
    for (let i = 0; i < 4; i++) a.box(0, .014 + i * .002, CZ, 5 - i * .2, .012, .4, gold, 'metal', 0, i * PI / 4, 0);
    const waltz = [[9.4, 1], [11.8, -1]].map(([r, dir]) => a.group(0, .02, CZ, (b, l) => { for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; l.box(Math.sin(t) * r, 0, Math.cos(t) * r, .5, .012, .5, i % 3 ? '#8a70d8' : '#fff0c0', 'plain', 0, t + PI / 4, 0); b.box(Math.sin(t + .26) * r, -.004, Math.cos(t + .26) * r, 1.1, .012, .16, gold, 'metal', 0, t + .26, 0); } }));
    a.anim((dt, t) => waltz.forEach((g, i) => { const q = (t + 0) / 16 * 8, k = Math.floor(q), r = (q - k) * 2, u = r <= 1.3 ? 0 : (r - 1.3) / .7; g.rotation.y = (i ? -1 : 1) * TAU * (k + u * u * (3 - 2 * u)) / 8; }));
    // rugs on the mezzanines and in the loft, flush with the floor
    const rug = (x, y, z, w, d, c) => { a.box(x, y + .006, z, w, .012, d, c, 'cloth'); for (const s of [-1, 1]) { a.box(x + s * (w / 2 - .3), y + .013, z, .22, .012, d - .4, gold, 'cloth'); a.box(x, y + .015, z + s * (d / 2 - .3), w - .4, .012, .22, gold, 'cloth'); } for (const [k, q] of [[3.6, '#e8c8a0'], [2.6, c], [1.4, gold]]) a.box(x, y + .018 + (3.6 - k) * .002, z, k, .012, k, q, 'cloth', 0, PI / 4, 0); };
    rug(0, 16, -32, 8, 6, '#8a2444');
    // THE ORCHESTRA FLOOR: a ring of music laid in the boards, a grand piano, a drum, and a harp two storeys tall
    octa(a.box, -28, -4, 9.9, 10.008, 5.8, '#4a2068', 'cloth');
    for (const r of [5, 4.55, 4.1, 3.65, 3.2]) hoop(a.box, -28, 10.012, -4, r, 36, .016, .12, gold);
    for (let i = 0; i < 16; i++) { const t = i * .39, r = 3 + (i * 3 % 5) * .6; a.box(-28 + Math.sin(t) * r, 10.02, -4 + Math.cos(t) * r, .56, .016, .4, cream, 'plain', 0, t + .5, 0); a.box(-28 + Math.sin(t) * r + .28, 10.022, -4 + Math.cos(t) * r - .42, .1, .016, .84, cream); }
    { const x = -22.6, z = 3.6; for (const [u, v] of [[-.9, -.6], [.9, -.6], [0, .7]]) a.box(x + u, 10.4, z + v, .18, .8, .18, '#1c1428', 'wood'); a.box(x, 11.1, z - .2, 2.3, .6, 1.3, '#1c1428', 'wood'); a.box(x + .5, 11.1, z + .7, 1.1, .6, .8, '#1c1428', 'wood'); a.box(x - .2, 12.05, z - .7, 2.3, .14, 1.4, '#2a2040', 'wood', -.7, 0, 0); a.box(x, 11.3, z - 1, 2, .12, .34, '#f4ecd8'); for (let i = 0; i < 7; i++) a.box(x - .8 + i * .26, 11.38, z - 1.04, .12, .08, .22, '#1c1428'); }
    { const x = -33.4, z = 3; octa(a.box, x, z, 10, 11.2, .66, velvet, 'cloth'); hoop(a.box, x, 11.2, z, .66, 12, .14, .12, gold, 'metal'); octa(a.box, x, z, 11.2, 11.26, .62, cream, 'bone'); }
    { const x = -37.4, z = -5; a.box(x, 12, z + 3.6, .7, 16, .7, gold, 'metal'); orb(a.box, x, 20.4, z + 3.6, .7, gold, 'metal'); for (let i = 0; i <= 8; i++) { const u = i / 8; a.box(x, 18.6 - Math.sin(u * PI) * 1.6 + u * .4, z + 3.6 - u * 7.6, .5, .6, 1.2, gold, 'metal', Math.cos(u * PI) * .5, 0, 0); } strand(a.box, [x, 19, z - 4], [x, 5, z + 3.6], 0, 6, gold2, .4); for (let i = 1; i < 9; i++) { const u = i / 9, zz = z + 3.6 - u * 7.6, lo = 5 + u * 14, hi = 18.4 - Math.sin(u * PI) * 1.6; if (hi - lo > .5) a.glow(x, (lo + hi) / 2, zz, .08, hi - lo, .08, '#fff0c0'); } column(x, z, -16, 4.6, 1.2); }
    // THE MIDNIGHT SUPPER: a clock laid in the floor, a buffet, a tower of glasses and a great clock about to strike
    hoop(a.box, 28, 10.012, -2, 5.4, 44, .016, .34, gold); hoop(a.box, 28, 10.014, -2, 4, 36, .016, .12, gold);
    for (let i = 0; i < 12; i++) a.box(28 + Math.sin(i * PI / 6) * 4.7, 10.016, -2 + Math.cos(i * PI / 6) * 4.7, .22, .016, i % 3 ? .6 : 1, '#2a1438', 'plain', 0, i * PI / 6, 0);
    a.box(28, 10.022, -3.9, .24, .016, 4, '#2a1438'); a.box(28 - .9, 10.026, -3.2, .34, .016, 2.8, '#2a1438', 'plain', 0, .64, 0);
    { const x = 24, z = -9.6; a.box(x, 10.55, z, 4, 1, 1.3, cream, 'cloth'); a.box(x, 11.08, z, 4.1, .08, 1.4, velvet, 'cloth'); for (let i = 0; i < 5; i++) { octa(a.box, x - 1.6 + i * .8, z, 11.12, 11.2, .34, '#e8e8f4', 'metal'); a.box(x - 1.6 + i * .8, 11.4, z, .34, .4, .34, ['#e8a0b0', '#f4c870', '#b8e0a0'][i % 3], 'plain', 0, .7, 0); } }
    { const x = 22.6, z = 5.4; for (let lv = 0; lv < 4; lv++) for (let i = 0; i < 4 - lv; i++) for (let j = 0; j < 4 - lv; j++) { a.glow(x + (i - (3 - lv) / 2) * .34, 10.3 + lv * .6, z + (j - (3 - lv) / 2) * .34, .22, .26, .22, (i + j + lv) % 2 ? '#d8b0ff' : '#ffd27a'); a.box(x + (i - (3 - lv) / 2) * .34, 10.1 + lv * .6, z + (j - (3 - lv) / 2) * .34, .06, .16, .06, '#e8e8f4', 'metal'); } }
    { const x = 38, z = -2; column(x, z, -16, 10.4, 1.6); a.box(x, 12.6, z, 2.2, 4.4, 3.4, '#5a3a1a', 'wood'); a.box(x, 17.6, z, 1.8, 5.6, 5.6, '#5a3a1a', 'wood'); a.box(x, 21, z, 2, 1, 6, gold, 'metal'); a.box(x, 22, z, 1.4, 1.2, 1.4, gold, 'metal', .785, 0, 0); a.box(x - 1, 17.6, z, .12, 4.6, 4.6, cream, 'bone'); a.box(x - 1, 17.6, z, .1, 4.6, 4.6, cream, 'bone', .785, 0, 0); for (let i = 0; i < 12; i++) a.box(x - 1.12, 17.6 + Math.cos(i * PI / 6) * 2, z + Math.sin(i * PI / 6) * 2, .06, .4, .16, '#2a1438', 'plain', i * PI / 6, 0, 0); a.box(x - 1.16, 18.5, z, .06, 1.8, .18, '#2a1438'); a.box(x - 1.18, 18.2, z - .25, .06, 1.3, .24, '#2a1438', 'plain', -.4, 0, 0);
      const bob = a.group(x - 1.2, 14.6, z, b => { b.box(0, -1.2, 0, .1, 2.4, .14, gold2, 'metal'); b.box(0, -2.5, 0, .14, .9, .9, gold, 'metal', .785, 0, 0); });
      a.anim((dt, t) => bob.rotation.x = Math.sin(t * 2.36) * .3); }
    // the lonely portrait that wants someone to dance with
    { const x = -28, z = -13.9; a.box(x, 12.6, z, 3.4, 4.4, .3, gold, 'metal'); a.box(x, 12.6, z + .18, 2.8, 3.8, .1, '#2a1c48', 'cloth'); a.box(x, 11.7, z + .28, 1.3, 1.7, .1, '#c84a5a', 'cloth'); a.box(x, 13.1, z + .3, .8, .9, .1, '#f4ecec', 'bone'); a.glow(x - .2, 13.2, z + .38, .14, .1, .04, '#d8b0ff'); a.glow(x + .2, 13.2, z + .38, .14, .1, .04, '#d8b0ff'); a.box(x, 13.75, z + .3, 1, .5, .14, '#2a1420', 'fur'); a.box(x, 15.3, z, 1, .6, .4, gold, 'metal', 0, 0, PI / 4); a.box(x, 10.2, z - .1, .3, 1, .3, gold2, 'metal'); }
    // the pillar that holds the floor, and the lower ballroom far beneath where the waltz never stops
    column(0, CZ, -16, -.9, 4);
    for (let i = -6; i <= 5; i++) for (let j = -6; j <= 5; j++) { const x = i * 2 + 1, z = j * 2 + 1; if (Math.hypot(x, z) > 12.4) continue; a.far(x, -16, CZ - 24 + z, 2, .6, 2, (i + j) & 1 ? '#d8c8b8' : '#4a2a52', 'stone'); }
    hoop(a.far, 0, -15.8, CZ - 24, 12.8, 32, .9, .7, gold, 'metal');
    const dancers = [0].map(j => a.group(0, -15.6, CZ - 24, (b, l) => {
      const gowns = ['#d8a040', '#5a3a9a', '#c84a5a', '#8a2a5a', '#2a6a7a'];
      gowns.forEach((c, i) => { const t = i / gowns.length * TAU, r = i % 2 ? 5 : 8.6, x = Math.sin(t) * r, z = Math.cos(t) * r; b.box(x - .4, .55, z, 1.2, 1.1, 1.2, c, 'cloth'); b.box(x - .4, 1.4, z, .65, .7, .5, c, 'cloth'); b.box(x - .4, 2.05, z, .5, .5, .45, '#f4ecec', 'bone'); l.box(x - .4, 2.1, z + .25, .5, .14, .04, '#ffd27a'); b.box(x + .5, .8, z, .5, 1.6, .5, '#1c1428', 'cloth'); b.box(x + .5, 1.95, z, .5, .5, .45, '#f4ecec', 'bone'); b.box(x + .05, 1.5, z + .3, 1, .18, .18, '#1c1428', 'cloth'); });
    }));
    a.anim((dt, t) => dancers.forEach((g, j) => { g.rotation.y = t * (j ? -.55 : .3); g.position.y = -15.6 + Math.abs(Math.sin(t * 2.4 + j)) * .14; }));
    // the pillars under the mezzanines and the loft
    for (const [x, z, y1, r] of [[-32, -10, 9.2, 1.3], [-32, 2, 9.2, 1.3], [-24, 2, 9.2, 1.3], [32, -8, 9.2, 1.3], [32, 4, 9.2, 1.3], [24, -8, 9.2, 1.3], [-4, -33, 15.2, 1.4], [4, -33, 15.2, 1.4], [16, -10, 9.2, 1.6], [28, 28, -4.8, 2.6], [0, 36, 3.2, 2.4]]) column(x, z, -16, y1, r);
    // the walls of the round house: windows, gilt mirrors and velvet, standing well back
    for (let i = 0; i < 22; i++) {
      const t = i / 22 * TAU, south = Math.cos(t) > .45; if (south) continue;
      const x = Math.sin(t) * 52, z = Math.cos(t) * 52 - 4, f = at(a, x, 0, z, t + PI);
      f.far(0, 8, -1, 15.2, 48, 1.6, night, 'cloth'); f.far(-7.4, 8, 0, 1.6, 48, 1.4, '#c8bcb4', 'stone'); f.far(-7.4, 31, .2, 2.6, 1.4, 2, gold, 'metal'); f.far(0, 32.4, 0, 15.4, 1.4, 2, '#c8bcb4', 'stone');
      if (i % 2) { f.glow(0, 13, 0, 5.4, 17, .2, '#6a7ad0'); f.glow(0, 22, .05, 3.8, 2, .2, '#8a9ae8'); for (const k of [-1.35, 0, 1.35]) f.glow(k, 13.5, .14, .18, 18, .1, '#2a1c48'); for (let y = 7; y < 22; y += 3.6) f.glow(0, y, .14, 5.4, .18, .1, '#2a1c48'); }
      else { f.far(0, 13.5, 0, 6, 15, .4, gold, 'metal'); f.glow(0, 13.5, .25, 4.8, 13.6, .1, '#5a5a9a'); f.glow(-.8, 15.4, .34, .5, 9, .06, '#b8b8f0', 0, 0, -.5); }
      for (const e of [-1, 1]) { f.far(e * 4.4, 14, .7, 2, 24, .8, velvet, 'cloth'); f.far(e * 5.4, 14, .9, 1, 23.6, .8, velvet2, 'cloth'); f.far(e * 4.1, 7.4, 1.2, 2.8, .6, .7, gold, 'metal'); }
    }
    // velvet curtains on gilt rails at the door and beside the balconies
    const curtain = (x, y, z, yaw, w, h) => { const f = at(a, x, y, z, yaw); f.box(0, h + .1, 0, w + .4, .2, .2, gold, 'metal'); for (let i = 0; i < w / .5; i++) { const d = h * (.9 + (i % 3) * .04); f.box(-w / 2 + .25 + i * .5, h - d / 2, (i % 2) * .14, .48, d, .16, i % 2 ? velvet : velvet2, 'cloth'); } };
    curtain(-8.6, 3, 39.6, 0, 2.6, 5); curtain(8.6, 3, 39.6, 0, 2.6, 5); curtain(-36.2, 9, -4, PI / 2, 9, 6); curtain(36.2, 9, -2, -PI / 2, 9, 6); curtain(0, 15, -46.6, 0, 8, 6);
    // gilt rails lamps at the stair heads
    for (const [x, y, z] of [[-6.6, 4, 39.4], [6.6, 4, 39.4], [-34.4, 10, 4.4], [34.4, 10, 6.4], [-34.4, 10, -12.4], [34.4, 10, -10.4], [6.6, 16, -36.4], [-6.6, 16, -36.4], [20.4, 10, -14.4]]) lamp(a, x, y, z, 1.8, '#ffd27a', '#5a3a1a');
    // the string quartet of puppets on the balcony over the floor
    { a.box(-12, .5, -13, .9, 1, .9, '#5a3a1a', 'wood');
      const players = [[-13.4, -13.8, '#d8a040'], [-13.6, -11.2, '#5a3a9a'], [-11.6, -15, '#c84a5a'], [-10.4, -14.6, '#2a8a7a']];
      const band = a.group(0, 0, 0, (b, l) => players.forEach(([x, z, c]) => { const px = x - (x < -12 ? .9 : 0), pz = z - (x < -12 ? 0 : 1); b.box(px, .5, pz, .6, 1, .5, c, 'cloth'); b.box(px, 1.35, pz, .46, .46, .42, '#f4ecec', 'bone'); l.box(px - .1, 1.4, pz + .23, .08, .1, .02, '#2a1438'); l.box(px + .1, 1.4, pz + .23, .08, .1, .02, '#2a1438'); b.box(px + .45, .8, pz + .25, .34, .9, .2, '#8a4a20', 'wood', 0, 0, -.4); b.box(px + .5, 1.5, pz + .25, .08, .7, .08, '#5a2a10', 'wood', 0, 0, -.4); b.box(px, 3, pz, .03, 2.8, .03, '#c8c0e0', 'cloth'); }));
      a.anim((dt, t) => band.position.y = Math.abs(Math.sin(t * 2.36)) * .12); }
    // punch fountain tiers on the pantry, silver on the shelves
    { const x = 31.6, z = 24.6; for (let i = 0; i < 4; i++) { octa(a.box, x, z, -4 + i * .9, -3.75 + i * .9, 1.15 - i * .24, '#e8e8f4', 'metal'); octa(a.box, x, z, -3.75 + i * .9, -3.68 + i * .9, 1 - i * .24, '#d8486a', 'plain'); if (i < 3) octa(a.box, x, z, -3.68 + i * .9, -3.1 + i * .9, .14, gold, 'metal'); } a.sparkle(x, 0, z, .5, ['#d8486a', '#ff8ab0'], 8, -2); }
    for (let i = 0; i < 6; i++) { a.box(23.6, -1.8, 24.4 + i * 1.4, .6, .1, .8, '#5a3a1a', 'wood'); octa(a.box, 23.6, 24.4 + i * 1.4, -1.75, -1.4, .2, i % 2 ? gold : '#e8e8f4', 'metal'); }
    // the mask stands, and the coats and jarred shadows in the cloakroom
    const stand = (x, y, z, yaw, c) => { const f = at(a, x, y, z, yaw); f.box(0, .1, 0, .8, .2, .8, gold, 'metal'); f.box(0, .9, 0, .14, 1.6, .14, gold2, 'metal'); f.box(0, 1.85, .08, .9, .6, .12, c, 'bone'); for (const s of [-1, 1]) f.box(s * .2, 1.92, .16, .18, .12, .02, '#2a1438'); f.box(.3, 2.35, 0, .12, .7, .08, '#d8b0ff', 'cloth', 0, 0, -.4); };
    stand(-34.2, 10, -11.6, .9, '#f4ecec'); stand(34.2, 10, 4.8, -.9, gold); stand(-34, 10, 3.6, 1.4, '#ffb0c8'); stand(-24.6, 4, -35.6, .4, '#c8f0ff');
    for (let i = 0; i < 6; i++) { const x = -31.4 + i * 1.35; a.box(x, 7.1, -36.5, .12, .12, .5, gold, 'metal'); a.box(x, 6.3, -36.45, .8, 1.3, .24, [velvet, '#2a6a7a', '#5a3a9a'][i % 3], 'cloth'); }
    for (let i = 0; i < 5; i++) { a.glow(-32.3, 6.6, -34.4 + i * 1.2, .4, .5, .4, '#4a2a6a'); a.box(-32.3, 6.94, -34.4 + i * 1.2, .3, .14, .3, gold2, 'metal'); }
    a.sparkle(0, 12, HZ0, 7, ['#ffffff', crystal, '#ffd27a'], 5, -.5); a.sparkle(0, 3, CZ, 10, ['#d8b0ff', '#ffd27a'], 2, .2);
  }

  return finish({
    id: 'shadow_gala', name: 'The Masquerade', line: 'The rich borrow jarred shadows to hide twice as well.', cast: 'wedding',
    theme: { sky: ['#12082a', '#5a2a6a'], fog: [50, 145], sun: '#ffe0c0', light: [.95, .82, .9], air: ['#d8b0ff', '#ffd27a'], abyss: { type: 'dark', colors: ['#180c2c', '#2a1448', '#8a5ac8'] } },
    floorY: -20,
    palette: { top: '#b890b0', side: '#8a5a7a', under: '#4a2a50', trim: '#e8c05a', pattern: 'stone' },
    skins: {
      porch: { top: '#c8a8c0', side: '#8a5a7a', under: '#4a2a50', trim: '#e8c05a', pattern: 'stone' },
      ballroom: { top: '#7a4a7a', side: '#5a3060', under: '#341c44', trim: '#e8c05a', pattern: 'stone' },
      ringa: { top: '#a83458', side: '#6a1a38', under: '#3a0c20', trim: '#e8c05a', pattern: 'wood' },
      ringb: { top: '#d8b878', side: '#a88a4a', under: '#6a5020', trim: '#fff0c0', pattern: 'wood' },
      mezz: { top: '#d8ccc0', side: '#a89890', under: '#6a5a6a', trim: '#e8c05a', pattern: 'stone' },
      loft: { top: '#8a70b0', side: '#5a4880', under: '#342850', trim: '#e8c05a', pattern: 'wood' },
      carpet: { top: '#a82a50', side: '#d8ccc0', under: '#8a7a80', trim: '#e8c05a', pattern: 'cloth' },
      cloak: { top: '#6a5a78', side: '#4a3a5a', under: '#2a2040', trim: '#b8a0c8', pattern: 'brick' },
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
      gate('g1', -16.8, 2.05, 4.6, 3.4, 0, ['a']),
      gate('g2', 17, 2.05, 12, 3.4, 0, ['a']),
      gate('g3', -10.6, 5.1, 35.7, 3.2, 1.65, ['a']),
      gate('g4', 11, 4, 36, 3.2, PI / 2, ['a']),
      gate('g5', 25, 10, 12, 3.4, 0, ['a'])
    ],
    marks: { gate_in: [0, 4, 39.4, PI], gate_out: [18.6, 10, -12, -PI / 4], centre: [0, 0, CZ] },
    pieces,
    flags: ['silver'],
    switches: [{ flag: 'silver', k: 'plate', at: [26, -4, 31.4], mode: 'hold' }],
    zones: [cam(0, 4, 36, 4.5, { pitch: .42, dist: 10 }), cam(0, 0, -2, 4.5, { pitch: .34, dist: 10.5 }), spiral(17, 5, 5, 6, 7), spiral(-16.8, 5, -2, 6, 7)],
    checkpoints: [[0, 4, 37], [0, 0, 8], [-28, 10, -4], [28, 10, -2], [0, 16, -32], [28, -4, 28], [16, 10, -10], [-28, 4, -32]],
    secrets: [[0, 16, -43], [-11.2, 0, -11], [40, -4, 28]],
    chests: [[31.4, -4, 31], [-33.4, 10, 1], [33, 10, -9.4], [-26.4, 4, -34.4]],
    find: { id: 'gala_portrait', name: 'The Lonely Portrait', at: [-28, 10, -11], r: 2, v: 'POSE', p: { seq: ['HELLO', 'HA-HA', 'DANCE'], mirror: true } },
    props: ['velvet curtains', 'gilt rails', 'a string quartet of puppets', 'punch fountain tiers', 'mask stands'],
    mechanic: { id: 'turntable', family: 'step between turns' },
    art
  });
})();

/* =====================================================================================================
   34. leviathan: in at the mouth, down the throat, round the stomach, up the ribs to the heart, out on top
   ===================================================================================================== */
const leviathan = (() => {
  const soft = { amp: .4, period: 5 };
  // the three winding ways, shared by the floors and the art that dresses them
  const GULLET = [[0, 0, 9.6], [-8, 1, 8], [-8, 4.5, -4], [4, 8, -4]];
  const GUT = [[-21, -6, 1.8], [-21, -6, -4], [-37.5, -.8, -7], [-37.5, 3, -21], [-23, 8, -15], [-13, 8, -14]];
  const SPINE = [[-17, 8, -26], [-32, 14, -31], [-20, 20, -42.5], [-3, 26, -37], [-7, 26, -16], [0, 26, -14]];
  const LUNG = [[33, 4, .3], [41, 10, -13], [40, 16, -30], [30, 18, -28], [27, 18, -23]];
  const pieces = [
    // S: the tongue
    O(30, 8, 34, 6, { skin: 'tongue' }),
    // A: the gullet shore, a round slick of meat
    O(6, 0, 24, 9.6, { skin: 'flesh' }),
    // B: the stomach, a round bowl with a rim that swells
    O(-26, -6, 8, 8.8, { skin: 'belly' }),
    O(-26, -6, 8, 10.8, { r0: 8.8, skin: 'soft', heave: soft }),
    // C: the rib cage   T: the heart chamber   D: the wreck   X: the blowhole
    O(-6, 8, -18, 10.6, { skin: 'bone' }),
    O(22, 18, -18, 8.6, { skin: 'heartrock' }),
    D(30, 4, 6, 12, 12, { skin: 'deckwood' }),
    O(4, 26, -14, 5.8, { skin: 'bone' }),
    // S -> A: round the lower lip     S -> D: the gristle strand (s0, s1)     D -> A
    S(3.4, [[25, 8, 37], [8, 0, 37], [8, 0, 31]], { skin: 'soft' }),
    BR([30, 8, 29.4], [33.4, 4, 11.6], 2.6, { skin: 'gristle', sag: .4 }),
    S(3.4, [[24, 4, 11.6], [23, 2.6, 18.5], [14, 0, 20]], { skin: 'bone' }),
    // A -> B: down the back of the throat
    S(3.4, [[-3.2, 0, 22.2], [-12, -2.8, 28], [-22, -6, 21.5], [-22, -6, 14]], { skin: 'soft' }),
    // B -> C: round the coils of the gut
    P(3, GUT, { skin: 'gut' }),
    // A -> C: over the swelling floor, up the ribbed gullet, or through the pinching passage
    D(0, 0, 13.6, 3.8, 3, { skin: 'soft', heave: soft }), D(0, 0, 10.4, 3.8, 3.4, { skin: 'soft' }),
    P(3.2, GULLET, { skin: 'throat' }),
    D(4.5, 8, -3, 3.4, 14.4, { skin: 'soft' }), D(4.5, 8, -10, 3.4, 4.4, { skin: 'soft' }),
    RM(4.5, 8, -2.6, 5, 7, { walls: 'ew', floor: false, roof: 'cave', h: 4, skin: 'throat', doors: [{ side: 'w', at: -1.4, w: 3.2 }] }),
    BK(4.5, 8, 10.8, -.4, 3.4, .8, { skin: 'throat', cycle: { open: 3.6, shut: 2.2, phase: 2.2 } }),
    // C -> T: the sternum switchback     D -> T: the long climb between the lungs
    S(3.2, [[3, 8, -18.5], [5.4, 8, -18.5], [14, 13, -24], [14, 13, -30], [26, 18, -30], [26, 18, -23]], { skin: 'bone' }),
    P(3, LUNG, { skin: 'gristle' }),
    // T -> X: the narrow climb to the blowhole
    S(2.8, [[18, 18, -10.5], [18, 22, -2], [6, 26, -2], [6, 26, -9]], { skin: 'bone' }),
    // C -> X: up the backbone, vertebra by vertebra
    P(3, SPINE, { skin: 'bone' }),
    D(-15.5, 8, -25.5, 5, 3.4, { skin: 'bone' }),
    // B -> H: gristle strand to the appendix     H -> C: the vertebra ladder
    BR([-31.5, -6, 2.4], [-33, -8, -19.8], 2.6, { skin: 'gristle', sag: .5 }),
    RM(-34, -8, -24, 9, 9, { h: 4, roof: 'cave', skin: 'throat', doors: [{ side: 's', at: 1, w: 3 }, { side: 'e', at: 0, w: 3 }] }),
    D(-22.7, -8, -24, 14.2, 3, { skin: 'bone' }),
    LD(-15.4, -24, -8, 8, -PI / 2, { style: 'vine', skin: 'gristle' }),
    // the ways back: out of the blowhole and down to the tongue, and down the heart string to the shore
    ZP([8, 26, -17.8], [27, 8, 30.6]),
    ZP([26.8, 18, -13], [12, 0, 18.6]),
    // swallowed things that stand on the rims, clear of the calm middles
    HB(14.2, 0, 23, 1.4, 3, 1.4), HB(-2.2, 0, 27, 1.6, 2.4, 1.2), HB(-33.4, -6, 7, 1.4, 2.6, 1.4), HB(-14.3, 8, -20.5, 1.2, 2, 2.4), HB(2.6, 8, -23, 1.2, 1.2, 3),
    // secret behind the heart
    D(32.4, 18, -19, 6, 2.6, { skin: 'gristle' }), D(35, 18, -22.6, 4.4, 5.4, { skin: 'heartrock' }),
    // secret on the swell: a pad of gut that lifts you to a ledge
    D(-38.4, -6, 8, 3, 3.4, { skin: 'soft', heave: { amp: 4, period: 8 } }), D(-42, -2, 8, 4.2, 4.6, { skin: 'deckwood' }),
    // secret behind the valve: one holds the plate (alone it stays open a few seconds)
    HB(34.9, 4, .4, 2.2, 1.2, 1), HB(34.5, 4, 9.4, 1.5, 3, 2.4),
    D(36.4, 4, 6, 1.4, 3.2, { skin: 'deckwood' }),
    RM(40.4, 4, 6, 7, 7, { h: 4, roof: 'flat', skin: 'throat', doors: [{ side: 'w', at: 0, w: 3, id: 'valve', when: { flag: 'valve' } }] })
  ];

  function art(a) {
    const flesh = ['#8a2c48', '#a03a58', '#7a2440', '#b04a68'], bone = '#f0e0c8', bone2 = '#d8c4a8', gum = '#c85a78', wood = '#8a5a34', pink = ['#e8849c', '#d86c88', '#f098ac'];
    // veins across the shore, rings in the stomach, a breastbone on the cage, gold veins to the heart
    const vein = (x, y, z, ang, len, col, w) => { let px = x, pz = z, t = ang; for (let i = 0; i < len; i++) { a.box(px, y + .006 + (i % 3) * .001, pz, w, .012, 1.05, col, 'plain', 0, t, 0); px += Math.sin(t) * .95; pz += Math.cos(t) * .95; t += Math.sin(i * 2.3 + ang * 5) * .5; w *= .93; } };
    for (let k = 0; k < 7; k++) vein(6, 0, 24, k * .9 + .3, 8, '#d8607c', .46);
    for (const r of [2.2, 4.2, 6.2, 8]) hoop(a.box, -26, -5.99, 8, r, 30, .012, .4, '#a8506a', 'plain', i => (i + Math.round(r)) % 7 === 0);
    for (let z = -25; z <= -11; z += 2.2) { a.box(-6, 8.01, z, 2, .014, 1.3, '#c8b094', 'bone'); for (const e of [-1, 1]) { a.box(-6 + e * 2.6, 8.012, z + .3, 2.8, .012, .55, '#b89c80', 'bone', 0, -e * .25, 0); a.box(-6 + e * 5.2, 8.008, z + 1, 2.4, .012, .45, '#b89c80', 'bone', 0, -e * .6, 0); } }
    for (let k = -2; k <= 2; k++) vein(22 + k * 1.4, 18, -22.6, k * .42, 9, '#ffb04a', .34);
    // the walls of the belly: great folds all round, darker the lower they hang
    for (let i = 0; i < 46; i++) {
      const t = i / 46 * TAU, x = Math.sin(t) * 57, z = Math.cos(t) * 57, south = Math.max(0, Math.cos(t));
      for (let y = -16, k = 0; y < 30 - south * 22; y += 6, k++) {
        const bulge = Math.sin(k * 1.9 + i * 1.3) * 2.2 + (y > 16 ? (y - 16) * .45 : 0);
        a.far(x - Math.sin(t) * bulge, y, z - Math.cos(t) * bulge, 8.2, 6.2, 5, flesh[(i + k) % 4], 'scale', 0, t, 0);
        if ((i + k) % 5 === 0) a.glow(x - Math.sin(t) * (bulge + 2.6), y + 1, z - Math.cos(t) * (bulge + 2.6), .8, .8, .2, '#c8ff7a', 0, t, 0);
      }
    }
    // the ribs: pale hoops rising from the flanks and curving in high overhead
    for (const s of [-1, 1]) for (const z of [-36, -12, 12, 34]) {
      let px = s * 46.5, py = -14;
      for (let i = 1; i <= 12; i++) {
        const u = i / 12, x = s * (46.5 - 22 * u * u * u), y = -14 + 54 * Math.sin(u * PI / 2);
        const dx = x - px, dy = y - py, len = Math.hypot(dx, dy);
        a.box((x + px) / 2, (y + py) / 2, z, 2.6 - u * 1.3, len + .5, 2.2 - u, i % 3 ? bone : bone2, 'bone', 0, 0, -Math.atan2(dx, dy));
        px = x; py = y;
      }
    }
    // THE BACKBONE under the long climb: a vertebra every few steps, its spurs sticking out
    along(SPINE, 3, 2.4, (x, y, z, yaw, i) => {
      const f = at(a, x, y, z, yaw);
      f.box(0, -1.5, 0, 4, 1.5, 1.7, i % 2 ? bone : bone2, 'bone'); f.box(0, -3.1, 0, 1.8, 1.8, 1.4, bone2, 'bone');
      for (const s of [-1, 1]) f.box(s * 2.9, -1.3, 0, 2.2, .6, .7, bone, 'bone', 0, 0, s * .45);
      f.box(0, -4.6, 0, .8, 1.6, .8, bone, 'bone', 0, 0, .785);
    });
    // THE GUT: fat pink coils slung under the way from the stomach
    along(GUT, 3, 1.5, (x, y, z, yaw, i) => {
      const f = at(a, x, y, z, yaw), r = 1.9 + Math.sin(i * 2.1) * .25;
      f.box(0, -r - .45, 0, r * 2.2, r * 1.7, 1.6, pink[i % 3], 'scale'); f.box(0, -r - .45, 0, r * 1.6, r * 2.2, 1.45, pink[i % 3], 'scale');
      if (i % 3 === 0) { f.box(0, -r - .45, 0, r * 2.4, r * 1.9, .34, '#a83c60', 'scale'); }
    });
    // THE GULLET: rings of muscle arching over the stair out of the shore
    along(GULLET, 3.2, 3.1, (x, y, z, yaw, i) => {
      const f = at(a, x, y, z, yaw);
      for (let q = 0; q <= 8; q++) { const t = q / 8 * PI; f.box(-Math.cos(t) * 2.5, Math.sin(t) * 3.9 + .2, 0, 1.25, .75, .7, q % 2 ? '#b04a68' : '#c85a78', 'scale', 0, 0, PI / 2 - t); }
      for (const s of [-1, 1]) f.box(s * 2.6, -.9, 0, .8, 2.2, .8, '#8a2c48', 'scale');
      if (i % 2) f.glow(0, 3.75, 0, .5, .25, .5, '#c8ff7a');
    });
    // THE LUNGS: two great breathing sacs beside the climb to the heart
    const lung = (x, y, z, s, ph) => {
      const g = a.group(x, y, z, b => {
        for (const [dx, dy, dz, r] of [[0, 0, 0, 4.4], [.3, 4.6, -.4, 3.3], [-.2, -4.4, .8, 3.6], [0, 1, 3.6, 3], [.2, 7.6, -1, 1.9]]) orb(b.box.bind(b), dx * s, dy, dz, r * .8, '#d87890', 'scale');
        for (let i = 0; i < 9; i++) b.box(-s * 3.7, -5 + i * 1.5, Math.sin(i * 1.7) * 2.4, .3, 1.8, .4, '#7a58c8', 'plain', Math.sin(i) * .7, 0, 0);
        b.box(0, 11, -1, 1.2, 4, 1.2, bone2, 'bone', 0, 0, s * .3);
      });
      a.anim((dt, t) => { const k = 1 + Math.sin(t * .9 + ph) * .07; g.scale.set(k, 1 + Math.sin(t * .9 + ph) * .04, k); });
    };
    lung(47, 6, -16, 1, 0); lung(33, -1, -14, -1, 1.6);
    // the mouth: rows of teeth either side of the tongue and above it
    for (let i = 0; i < 7; i++) {
      const x = 19 + i * 4.4;
      for (const [zz, up] of [[43.6, 1], [43.6, -1]]) { const h = 4 - Math.abs(i - 3) * .4, y = up > 0 ? 4 : 24; for (let q = 0; q < 4; q++) a.box(x, y + up * (h * (q + .5) / 3.2), zz, 3 - q * .75, h / 3.1, 2.4 - q * .55, q % 2 ? '#f4e4cc' : '#fff6e4', 'bone'); a.box(x, y - up * .7, zz, 3.6, 1.8, 3, gum, 'scale'); }
    }
    for (let i = 0; i < 5; i++) { const z = 27 + i * 3.6; for (let q = 0; q < 4; q++) a.box(40.6 - q * .12, 7.4 + q * 1.1, z, 1.9 - q * .45, 1.15, 2.4 - q * .55, q % 2 ? '#f4e4cc' : '#fff6e4', 'bone'); a.box(40.8, 5.4, z, 3, 2.4, 3.2, gum, 'scale'); }
    // the tongue's groove and buds, and its root falling into the dark
    for (let z = 29.4; z <= 39; z += 1.2) a.box(30, 8.01, z, .34, .014, 1, '#a8305a');
    for (let i = 0; i < 40; i++) a.box(a.rr(26.4, 33.6), 8.014 + (i % 3) * .002, a.rr(30, 38.4), .26, .016, .26, '#ffb0c4');
    octa(a.box, 31, 35, -16, 6.8, 3.4, '#a83c60', 'scale');
    const uvula = a.group(30, 26, 40, b => { b.box(0, -2.5, 0, 1.2, 5, 1.2, '#c84a70', 'scale'); orb(b.box.bind(b), 0, -6, 0, 1.7, '#d85a80', 'scale'); });
    a.anim((dt, t) => uvula.rotation.z = Math.sin(t * 1.3) * .14);
    // under every floor, the meat that holds it
    const stalk = (x, z, top, r, col) => { octa(a.box, x, z, -18, top, r * .66, col, 'scale'); octa(a.box, x, z, top - 2.4, top - .1, r, col, 'scale'); hoop(a.box, x, top - 1, z, r + .1, 14, .5, .4, gum, 'scale'); };
    stalk(6, 24, -.8, 7.6, flesh[2]); stalk(-26, 8, -6.8, 7, flesh[1]); stalk(-6, -18, 7.2, 5, bone2); stalk(22, -18, 17.2, 5.4, flesh[3]); stalk(4, -14, 25.2, 2.2, bone2); stalk(-34, -24, -8.8, 3, flesh[0]);
    // the stomach bowl: rings of soft wall rising round it, below the rim
    for (let k = 0; k < 4; k++) hoop(a.box, -26, -12.6 + k * 1.5, 8, 14.2 - (3 - k) * 1.1, 34, 1.6, 1.4, i => flesh[(i + k) % 4], 'scale', i => { const t = i / 34 * TAU, x = -26 + Math.sin(t) * 13, z = 8 + Math.cos(t) * 13; return x > -22 || z < -1; });
    for (const [x, z] of [[-40, -1], [-38, 21], [-15, 2]]) { orb(a.box, x, -8.6, z, 1.4, '#d8a0b0', 'scale'); a.glow(x, -7.1, z, 1.2, .3, 1.2, '#d8ff8a'); a.sparkle(x, -6.6, z, 1.2, ['#d8ff8a', '#ffffff'], 1.6, .9); }
    // what the stomach is still working on: a boot, a ship's wheel and a church bell, half sunk beyond the rim
    { const x = -28, z = -5.5; a.box(x - 6, -6.6, 22, 3, 5.4, 3, '#6a4224', 'cloth', 0, .5, .25); a.box(x - 4.6, -8.6, 22.6, 5, 2, 3.2, '#54341c', 'cloth', 0, .5, .25);
      for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.box(-13.6 + Math.sin(t) * 2.6, -4.4 + Math.cos(t) * 2.6, 11, 1.5, .5, .5, wood, 'wood', 0, 0, -t); if (i % 2 === 0) a.box(-13.6 + Math.sin(t) * 1.6, -4.4 + Math.cos(t) * 1.6, 11, .3, 3.6, .3, wood, 'wood', 0, 0, -t); }
      a.box(x, -7, z - 2.6, 3.6, 3, 3.6, '#c8a85a', 'metal', .3, 0, .4); a.box(x + .8, -8.6, z - 2.2, 4.4, .8, 4.4, '#a88838', 'metal', .3, 0, .4); }
    // THE HEART, lit from inside, beating above the chamber
    const HXx = 22, HY = 24.2, HZ = -34;
    const heart = a.group(HXx, HY, HZ, (b, l) => {
      const o = orb, f = b.box.bind(b), g = l.box.bind(l);
      o(f, -2.6, 1.8, 0, 3.6, '#e8486a', 'scale'); o(f, 2.6, 1.8, 0, 3.6, '#d83a60', 'scale'); o(f, 0, -1.6, 0, 3.9, '#e04468', 'scale'); o(f, 0, -5, 0, 2, '#c83058', 'scale');
      for (const [x, y, w, h] of [[-1.6, .6, .5, 4.6], [.9, -1.8, .5, 5], [2.8, 2.2, .45, 3.2], [-3.4, 2.6, .45, 2.6], [0, 1.6, 3.8, .45], [-1.4, -3.4, 2.6, .4]]) g(x, y, 4.55, w, h, .25, '#ffc86a');
      f(-2, 7, 0, 1.8, 5, 1.8, '#a8284a', 'scale', 0, 0, .3); f(2.4, 7.2, 0, 1.6, 6, 1.6, '#7a58c8', 'scale', 0, 0, -.35); f(.2, 6.6, -1, 1.7, 4, 1.7, '#4a7ac8', 'scale');
    });
    a.anim((dt, t) => { const q = (t * 1.15) % 1, k = q < .12 ? Math.sin(q / .12 * PI) * .13 : q > .2 && q < .32 ? Math.sin((q - .2) / .12 * PI) * .09 : 0; heart.scale.set(1 + k, 1 + k * .7, 1 + k); });
    for (const [x, y, z] of [[10, 44, -46], [36, 42, -46], [44, 32, -36], [6, 24, -50]]) strand(a.box, [HXx, HY + 3, HZ], [x, y, z], 3, 10, '#a8284a', .9, 'scale');
    a.sparkle(HXx, HY, HZ + 5, 5, ['#ffd86a', '#ff8aa0'], 6, .5);
    // THE WRECK: the back half of a boat under the planks, mast, sail and all
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) a.box(30 + s * (6.3 - i * .7), 3.2 - i * 1.1, 6, .5, 1.12, 12.6 - i * 1.4, i % 2 ? wood : '#6a4224', 'wood', 0, 0, s * .45);
    a.box(30, -1.4, 6, 8, .5, 8, '#5a361c', 'wood'); octa(a.box, 30, 6, -16, -1.6, 2.2, flesh[1], 'scale');
    a.box(36.5, 10, 11.6, .5, 14, .5, wood, 'wood'); a.box(36.5, 15.6, 11.6, .3, .3, 6, wood, 'wood');
    a.box(36.6, 12.8, 11.6, .1, 5, 5.4, '#e8dcc0', 'cloth'); a.box(36.68, 13.4, 12.8, .06, 1.6, 1.4, '#c84a4a', 'cloth');
    for (let i = 0; i < 4; i++) { a.box(34 + i * .5, 4.45, .5, .4, .9, .4, '#e0b870', 'bark', 0, i, .5); a.box(34.2 + i * .5, 4.95, .6, .7, .3, .34, '#d8a860', 'bark', .4, i * 2, 0); }   // ginger
    a.box(34.4, 5.2, 10.9, .2, 2.4, .2, wood, 'wood'); a.box(34.4, 5.2, 7.9, .2, 2.4, .2, wood, 'wood'); a.box(34.5, 5, 9.4, 1.3, .2, 2.8, '#d8c8a0', 'cloth');   // the sailor's hammock
    // the captain's half of the boat, wedged by the shore
    { const f = at(a, 19, -.3, 29.6, -.5); for (let i = 0; i < 4; i++) f.box(0, -2.2 + i * .9, 0, 2.6 + i * .8, .92, 5 + i * .5, i % 2 ? wood : '#6a4224', 'wood'); f.box(0, 1.9, -2.6, .3, 3, .3, wood, 'wood'); f.glow(0, 3.6, -2.6, .6, .7, .6, '#ffd86a'); }
    // a lamp on a giant fork stuck in the shore
    { const x = -4.6, z = 29.6; a.box(x, 1.5, z, .5, 7, .5, '#c8ccd8', 'metal', 0, 0, .14); a.box(x - .52, 5.2, z, 2.2, .5, .5, '#c8ccd8', 'metal', 0, 0, .14); for (const s of [-1, 0, 1]) a.box(x - .66 + s * .8, 6.3 + s * .1, z, .3, 2, .3, '#dfe4f0', 'metal', 0, 0, .14);
      a.box(x - .3, 4, z + .7, .08, 1.1, .08, '#5a4a3a'); a.box(x - .3, 3.36, z + .7, .6, .14, .6, '#5a4a3a', 'metal'); a.glow(x - .3, 2.95, z + .7, .46, .6, .46, '#ffd86a'); a.box(x - .3, 2.58, z + .7, .6, .14, .6, '#5a4a3a', 'metal'); }
    // gristle nets slung between things, out of reach of anyone's head
    for (const [p, q] of [[[-44, 18, 8], [-20, 24, 22]], [[-20, 24, 22], [-4, 17, 40]], [[14, 36, -40], [44, 28, -8]], [[18, -6, 0], [-4, -10, 8]]]) {
      strand(a.box, p, q, 3, 12, '#e0b0b8', .16, 'cloth', (x, y, z, i) => { if (i % 2) a.box(x, y - 1.2, z, .08, 2.4, .08, '#e0b0b8', 'cloth'); });
      strand(a.box, [p[0], p[1] - 2.4, p[2]], [q[0], q[1] - 2.4, q[2]], 3, 12, '#c89098', .12, 'cloth');
    }
    // barnacle knobs on the rims
    const knob = (x, y, z, s) => { octa(a.box, x, z, y - .4, y + .7 * s, .55 * s, '#c8d0b8', 'stone'); a.glow(x, y + .7 * s + .02, z, .3 * s, .1, .3 * s, '#3a6a5a'); };
    for (const [x, y, z, s] of [[-12.9, 7.6, -9.4, 1.2], [-16.9, 7.6, -19, .9], [-9, 7.6, -28.9, 1], [15.4, 17.6, -12, 1.1], [29.6, 17.6, -12.4, .9], [-2.2, 25.6, -12, .9], [9.9, 25.6, -15, 1], [-38.6, -8.4, -18.8, 1.1]]) knob(x, y, z, s);
    // THE CHAMBERS: what rings each one, taller toward the far side so you walk into it
    // rib stubs cupping the cage
    for (let i = 0; i < 11; i++) {
      const t = PI * .6 + i * PI * .082; if (Math.abs(i - 5) === 5) continue;
      const x = -6 + Math.sin(t) * 11.3, z = -18 + Math.cos(t) * 11.3, h = 5.2 - Math.abs(i - 5) * .35;
      for (let q = 0; q < 5; q++) { const k = q * q * .09; a.box(x - Math.sin(t) * k, 8 + q * h / 5 - .6, z - Math.cos(t) * k, .7 - q * .08, h / 5 + .3, .7 - q * .08, q % 2 ? bone2 : bone, 'bone', 0, t, 0); }
    }
    // arteries bowing round the heart chamber, pulsing knots on them
    for (const t of [PI * .72, PI * .9, PI * 1.12, PI * 1.3]) {
      const x = 22 + Math.sin(t) * 9, z = -18 + Math.cos(t) * 9;
      strand(a.box, [x, 17, z], [22 + Math.sin(t) * 3, 26.5, -30 + Math.cos(t) * 2], -1.4, 8, '#a8284a', .5, 'scale', (px, py, pz, i) => { if (i % 2) a.glow(px, py, pz, .6, .6, .6, '#ffb04a', 0, t, .785); });
    }
    // the gullet shore: a swallowed anchor and a heap of casks
    { const x = 14.2, z = 23; a.box(x, 1.7, z, .45, 3.4, .45, '#8a8ea0', 'metal', 0, 0, .12); a.box(x - .15, 2.9, z, 2.2, .4, .4, '#8a8ea0', 'metal', 0, 0, .12); a.box(x + .2, .3, z, .5, .5, 3, '#8a8ea0', 'metal'); for (const e of [-1, 1]) a.box(x + .2, .8, z + e * 1.5, .5, 1.2, .5, '#a8acbc', 'metal', -e * .4, 0, 0); hoop(a.box, x - .28, 3.8, z, .55, 10, .2, .2, '#c8a85a', 'metal'); }
    for (const [x, y, z] of [[-2.7, 0, 27], [-1.6, 0, 27.3], [-2.2, 1, 27.1]]) { octa(a.box, x, z, y, y + 1, .52, wood, 'wood'); hoop(a.box, x, y + .25, z, .55, 10, .12, .1, '#4a4c60', 'metal'); hoop(a.box, x, y + .75, z, .55, 10, .12, .1, '#4a4c60', 'metal'); }
    // the stomach: a church bell's clapper post and a crate going soft
    { a.box(-33.4, -4.9, 7, .9, 2.4, .9, wood, 'wood', 0, .4, .2); a.box(-33.9, -3.6, 7, 1.6, 1.6, 1.6, '#8a5a34', 'wood', .4, .6, .2); a.glow(-33.4, -5.94, 7, 2.6, .04, 2.6, '#c8ff7a', 0, .6, 0); a.smoke(-33.4, -4, 7, ['#d8ff8a'], 1.2); }
    // old egg sacs stuck to the cage
    for (const [x, z, n] of [[-14.3, -20.5, 4], [2.6, -23, 3]]) for (let i = 0; i < n; i++) { const q = x + (i % 2) * .3 - .15, w = z + (i - n / 2) * .7; orb(a.box, q, 8.5 + (i % 2) * .5, w, .5, '#e8d8a0', 'scale'); a.glow(q, 8.5 + (i % 2) * .5, w + .52, .24, .24, .04, '#d8ff8a'); }
    // acid bubbling far below
    for (let i = 0; i < 40; i++) { const x = a.rr(-40, 40), z = a.rr(-40, 40), s = a.rr(.5, 1.7); a.box(x, -15.6 + s * .4, z, s, s * .8, s, '#a8e838', 'plain', 0, a.rr(0, 3), 0); a.glow(x, -15.6 + s * .84, z, s * .4, .08, s * .4, '#f0ffc0'); if (i % 5 === 0) a.smoke(x, -15, z, ['#b8ff4a', '#e8ffb0'], 1.4); }
    for (const [x, y, z] of [[-10, 30, 6], [14, 34, 14], [-30, 24, -14], [30, 30, 20]]) a.drip(x, y, z, ['#c8ff7a']);
  }

  return finish({
    id: 'leviathan', name: 'Belly of the Leviathan', line: 'Something this big can still get a stomach ache.', cast: 'leviathan',
    theme: { sky: ['#1a0610', '#7a2440'], fog: [48, 140], sun: '#ffd0c0', light: [1, .84, .86], air: ['#ffb0c0', '#c8ff7a'], abyss: { type: 'lava', colors: ['#2a3a14', '#7ab828', '#d8ff6a'] } },
    floorY: -16,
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
      throat: { top: '#8a2c50', side: '#6a1c3c', under: '#3a0c20', trim: '#e86888', pattern: 'scale' }
    },
    start: [30.5, 8, 35], exit: [4, 26, -15.5],
    sites: {
      a: site(6, 0, 24, 18, 14), b: site(-26, -6, 8, 16, 16), c: site(-6, 8, -18, 18, 16), top: site(22, 18, -18, 10, 10), lm: site(22, 18, -22, 3, 3),
      hide: site(-34, -8, -24, 6, 6), npc: site(27.4, 8, 36, 2, 2), s0: site(30, 8, 29, 1, 1), s1: site(30, 4, 11.6, 1, 1)
    },
    graph: 'a+b > c > top',
    gates: [
      gate('g1', 4.5, 8, -6.6, 3.8, 0, ['a', 'b']),
      gate('g2', -18, 8, -14.5, 3.4, PI / 2, ['a', 'b']),
      gate('g3', -19, -8, -24, 3.2, PI / 2, ['a', 'b']),
      gate('g4', 28.8, 18, -26, 3.6, -.54, ['c'])
    ],
    marks: { gate_in: [31, 8, 38.6, PI], gate_out: [4, 26, -18.2, 0], centre: [-6, 8, -18] },
    pieces,
    flags: ['valve'],
    switches: [{ flag: 'valve', k: 'plate', at: [26, 4, 1.6], mode: 'hold' }],
    zones: [cam(22, 18, -20.5, 3.6, { pitch: .3, dist: 10.5 }), cam(30, 8, 36, 4.5, { pitch: .5, dist: 9 }), cam(-37.5, 3, -18, 4, { pitch: .9, dist: 8.5, h: 4 }), cam(-19, 20, -43, 5, { pitch: .7, dist: 9, h: 4 }), cam(14, 13, -26, 6, { pitch: .5, dist: 9.5, h: 4 })],
    checkpoints: [[30.5, 8, 35], [6, 0, 24], [-26, -6, 8], [-6, 8, -18], [22, 18, -18], [30, 4, 6], [4, 26, -14], [-34, -8, -24]],
    secrets: [[35.4, 18, -23.6], [-42.5, -2, 8], [42, 4, 6]],
    chests: [[11.4, 0, 30], [-31, -6, 13], [25.8, 4, 10.4], [-36.4, -8, -26]],
    find: { id: 'leviathan_post', name: 'The Swallowed Post Sack', at: [11, 0, 27], r: 2, v: 'CARRY', p: { to: [32.6, 4, 9.4], thing: 'one letter' } },
    props: ['swallowed boat halves', 'a lamp on a fork', 'breathing lungs', 'a swallowed boot and ship wheel', 'gristle nets', 'sailor hammock'],
    mechanic: { id: 'peristalsis', family: 'heave' },
    art
  });
})();

/* =====================================================================================================
   44. hoard: the coin mountain in a domed cave, climbed from three sides, with the dragon asleep on top
   ===================================================================================================== */
const hoard = (() => {
  const slide = (x, z, s = 1.8) => ({ skin: 'coins', belt: { v: [x * s, z * s] } });
  // the two ways to the crown: up the sleeping dragon's tail, or round the back of the peak on a coin ledge
  const TAIL = [[-2, 18, -21], [-1, 18, -25.5], [3.8, 23, -39.6], [18.6, 28, -40.4], [19, 28, -33]];
  const LEDGE = [[30, 10, -9], [30, 10, -13], [42.6, 17, -27.2], [37, 23, -42.5], [25.5, 28, -33.6], [23, 28, -31]];
  const pieces = [
    D(34, 8, 30, 10, 10, { skin: 'cave' }),                  // S: the thief's hole
    O(10, 0, 24, 9.6, { skin: 'coins' }),                    // A: the coin shore
    O(-26, 10, 14, 9, { skin: 'marble' }),                   // B: the great platter
    O(-8, 18, -14, 10, { skin: 'coins' }),                   // C: the nest on the summit
    O(20, 28, -30, 6, { skin: 'crown' }),                    // T: the crown peak
    D(28, 10, -4, 12, 14, { skin: 'marble' }),               // K: the cart gallery
    D(-29, 14, -13, 10, 10, { skin: 'planks' }),             // X: the carters' door
    // S -> A, and the chain walk S -> K (s0, s1)
    S(3.4, [[29.4, 8, 33], [15, 0, 34.4], [11, 0, 31]], { skin: 'cave' }),
    BR([34, 8, 25], [30, 10, 4.4], 2.6, { skin: 'chain', sag: .45 }), D(30, 10, 3.6, 3, 1.6, { skin: 'chain' }),
    // K -> A, A -> B
    S(3, [[22, 10, 1], [4, 5, 1], [4, 0, 16.8]], { skin: 'marble' }),
    S(3.4, [[1, 0, 26], [-10, 4.5, 29], [-22, 10, 26], [-22, 10, 21]], { skin: 'marble' }),
    // B -> C by the stairs, K -> C up the sliding coins
    S(3.2, [[-23, 10, 5.6], [-23, 18, -10], [-15.8, 18, -10]], { skin: 'marble' }),
    RP([22, 10, -8], [13, 14, -5], 3.6, slide(.95, -.31)), D(11.5, 14, -5, 3, 4, { skin: 'marble' }), RP([10, 14, -5], [1, 18, -12], 3.6, slide(.79, .61)),
    // C -> X (narrow), X -> B
    S(2.6, [[-17.9, 18, -15.5], [-25, 14, -15.5]], { skin: 'planks' }),
    S(3, [[-29, 14, -8], [-29, 10, 7]], { skin: 'planks' }),
    // C -> T up the tail, K -> T round the peak
    P(3.4, TAIL, { skin: 'wyrm' }),
    P(3, LEDGE, { skin: 'coins' }),
    // A -> H, the gold tunnel; H -> B, up the thief's long rope
    S(3, [[8.6, 0, 14.8], [8.6, -6, 3.3], [1, -6, 3.3]], { skin: 'cave' }),
    RM(-4, -6, 6, 10, 9, { h: 4, roof: 'cave', skin: 'tunnel', doors: [{ side: 'e', at: -2.7, w: 3 }, { side: 'w', at: -2, w: 3 }] }),
    D(-12.7, -6, 4, 8, 4, { skin: 'cave' }),
    LD(-16.4, 4.6, -6, 10, PI / 2, { style: 'rope', skin: 'planks' }),
    D(-18.4, 10, 6, 5.6, 5, { skin: 'marble' }),
    // the ways back down
    ZP([20, 28, -25.7], [33, 8, 27]),
    ZP([-4, 18, -7], [8, 0, 19]),
    // secret behind the dragon
    D(-14.6, 18, -23.5, 2.6, 9, { skin: 'coins' }), D(-16.4, 18, -30, 4.8, 4.4, { skin: 'crown' }),
    // secret down the coin chute: surf down, walk hard to get back
    RP([-31, 10, 20], [-31, 4, 34.6], 3.2, { flatA: 2.6, ...slide(0, 1, 2) }), D(-31, 4, 36.4, 6, 4, { skin: 'planks' }),
    // secret in the strongroom: somebody stands on the plate
    D(34.8, 10, -6, 1.8, 3.2, { skin: 'marble' }),
    RM(39, 10, -6, 7, 7, { h: 4, roof: 'flat', skin: 'tunnel', doors: [{ side: 'w', at: 0, w: 3, id: 'strong', when: { flag: 'strong' } }] }),
    // treasure that stands on the rims, clear of the calm middles
    HB(17.6, 0, 22, 2, 3.6, 2), HB(2.2, 0, 20.4, 1.6, 1.6, 1.4), HB(-33.6, 10, 14, .8, 4, 3), HB(-9, 18, -22.8, 3.4, 1.6, 2), HB(-12.4, 18, -6.4, 2, 1.6, 1.4)
  ];

  function art(a) {
    const gold = ['#e8b020', '#d89a18', '#f4c838', '#c88a10'], bright = '#fff0a0', gems = ['#ff5a8a', '#5ad8ff', '#8aff8a', '#c88aff'];
    const red = '#b8323a', redD = '#8a1e2c', horn = '#f0e0c0';
    // a heap of coins: stacked eight-sided layers, speckled, with the odd gem
    const heap = (x, z, y0, y1, r0, r1, n = 40, layers = 7, f = a.box) => {
      for (let i = 0; i < layers; i++) { const u0 = i / layers, u1 = (i + 1) / layers; octa(f, x, z, y0 + (y1 - y0) * u0, y0 + (y1 - y0) * u1, r0 + (r1 - r0) * u0, gold[i % 4], 'sand'); }
      for (let i = 0; i < n; i++) {
        const u = a.R(), t = a.R() * TAU, r = (r0 + (r1 - r0) * u) * .98, y = y0 + (y1 - y0) * u;
        if (i % 11 === 0) a.glow(x + Math.sin(t) * r, y + .2, z + Math.cos(t) * r, .34, .34, .34, gems[i % 4], .6, t, .6);
        else f(x + Math.sin(t) * r, y, z + Math.cos(t) * r, .7, .14, .7, i % 3 ? '#ffd84a' : bright, 'metal', Math.cos(t) * .5, t, -Math.sin(t) * .5);
      }
    };
    // loose coins lying flat on a round floor
    const strewn = (x, y, z, r, n) => { for (let i = 0; i < n; i++) { const t = a.R() * TAU, q = Math.sqrt(a.R()) * (r - .5); a.box(x + Math.sin(t) * q, y + .01 + (i % 5) * .002, z + Math.cos(t) * q, .42, .014, .42, i % 3 ? '#ffd84a' : bright, 'metal', 0, i, 0); if (i % 9 === 0) a.glow(x + Math.sin(t) * q, y + .05, z + Math.cos(t) * q, .2, .05, .2, gems[i % 4], 0, i, 0); } };
    strewn(10, 0, 24, 9.6, 80); strewn(-8, 18, -14, 10, 90);
    // little counted stacks left round the rims, low enough to wade through
    for (const [x, y, z, q] of [[10, 0, 24, 9.6], [-8, 18, -14, 10], [-26, 10, 14, 9]]) for (let i = 0; i < 26; i++) { const t = i * 2.4, k = q - .5 - (i % 3) * .45, h = 2 + (i * 7) % 4; for (let j = 0; j < h; j++) octa(a.box, x + Math.sin(t) * k + (j % 2) * .03, z + Math.cos(t) * k, y + j * .11, y + j * .11 + .08, .26, j % 2 ? '#ffd84a' : bright, 'metal'); }
    // THE MOUNTAIN: the great heap under the nest, the crown peak beside it, and the foothills
    heap(-8, -14, -15, 17.2, 14.6, 8.4, 130, 10);
    heap(20, -30, -15, 26.6, 12, 3.6, 90, 12);
    for (const [x, z, y1, r0] of [[5, -22, 9, 9], [-24, -22, -1, 9], [16, 6, -5, 8], [-2, 24, -4, 9], [-30, -2, -5, 8], [26, 18, -7, 8], [10, 24, -1, 8.6]]) heap(x, z, -15, y1, r0, r0 * .3, 18, 4, a.far);
    for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, r = a.rr(30, 44); heap(Math.sin(t) * r, Math.cos(t) * r, -15, a.rr(-11, -7), a.rr(5, 9), 1, 4, 3, a.far); }
    a.sparkle(-8, 6, 0, 10, [bright, '#ffffff'], 9, .4); a.sparkle(10, 2, 26, 8, [bright], 4, .3); a.sparkle(-8, 20, -22, 7, [bright, '#ffffff'], 6, .5);
    // banks of coin clinging under the ledge round the peak
    along(LEDGE, 3, 3.4, (x, y, z, yaw, i) => { if (y > 10.5) heap(x, z, y - 5.5 - (i % 3), y - .7, .7, 2.1, 5, 3); });
    // THE DRAGON, curled along the back of the summit, wings pitched like tents
    for (const [x, y, z, r] of [[-11, 18.6, -27, 2.4], [-9.4, 19.4, -28.6, 3.2], [-7, 19.4, -29, 3.4], [-5.4, 18.8, -28.4, 2.6]]) { a.box(x, y, z, r * 2, r * 1.5, r * 1.7, red, 'scale'); a.box(x, y + r * .72, z, r * 1.5, r * .5, r * 1.3, redD, 'scale'); a.box(x, y - r * .5, z + r * .7, r * 1.6, r * .7, r * .5, '#f0b050', 'scale'); }
    for (let i = 0; i < 9; i++) a.box(-12.4 + i * .9, 21.3 + Math.sin(i * .6) * 1.6, -28.4, .5, 1.3, .5, horn, 'bone', 0, 0, PI / 4);
    // her tail is the way up: fat coils under the floor and a ridge of spines down both sides
    along(TAIL, 3.4, 1.3, (x, y, z, yaw, i) => {
      const f = at(a, x, y, z, yaw), k = 1 - Math.min(.55, i * .018);
      f.box(0, -.6 - 1.3 * k, 0, 4.2 * k, 2.3 * k, 1.5, i % 2 ? red : '#a82c34', 'scale'); f.box(0, -.7 - 2.5 * k, 0, 2.4 * k, .7 * k, 1.5, '#f0b050', 'scale');
      for (const s of [-1, 1]) { f.box(s * 2, -.35, 0, .55, .7, 1.2, redD, 'scale'); if (i % 2) f.box(s * 2.15, .3, 0, .3, .85 * k + .2, .3, horn, 'bone', 0, 0, -s * .45); }
      if (i % 7 === 3) f.box(0, -4 * k - .6, 0, .7, 2.6 * k, .7, redD, 'scale');
    });
    const head = a.group(-6.6, 18.2, -25.6, (b, l) => {
      b.box(0, .6, 0, 3.2, 2, 2.8, red, 'scale'); b.box(1.9, .3, .3, 2.2, 1.3, 2, red, 'scale'); b.box(2.8, .9, .9, .4, .3, .4, redD, 'scale'); b.box(2.8, .9, -.3, .4, .3, .4, redD, 'scale');
      for (let i = 0; i < 4; i++) b.box(1.2 + i * .55, -.42, 1.24, .2, .4, .12, horn, 'bone');
      for (const s of [-1, 1]) { b.box(-1, 2.2, s * .9, .5, 1.8, .5, horn, 'bone', s * .2, 0, .6); b.box(-1.9, 3.1, s * 1.1, .34, 1, .34, horn, 'bone', s * .3, 0, .9); }
      b.box(.5, 1.45, 1.42, 1, .2, .16, redD, 'scale', 0, 0, -.1); b.box(.5, 1.12, 1.42, .9, .12, .1, '#2a0a10');        // a shut eye
    });
    const eye = a.group(-6.1, 19.32, -24.12, (b, l) => { l.box(0, 0, 0, .8, .3, .06, '#ffe25a'); l.box(0, 0, .05, .16, .3, .04, '#3a0a10'); });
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
    // goblets as pillars under the floors
    const goblet = (x, z, top, r) => {
      octa(a.box, x, z, -15, -13.8, r * .8, gold[1], 'metal'); octa(a.box, x, z, -13.8, top - r, r * .24, gold[0], 'metal');
      for (let y = -10; y < top - r - 1; y += 4) octa(a.box, x, z, y, y + .6, r * .38, gold[2], 'metal');
      octa(a.box, x, z, top - r, top - r * .5, r * .6, gold[2], 'metal'); octa(a.box, x, z, top - r * .5, top, r, gold[2], 'metal');
      hoop(a.box, x, top - .28, z, r + .12, 16, .22, .26, bright, 'metal'); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; a.glow(x + Math.sin(t) * (r + .04), top - r * .3, z + Math.cos(t) * (r + .04), .36, .46, .12, gems[i % 4], 0, t, PI / 4); }
    };
    goblet(-26, 14, 9.2, 6); goblet(28, -4, 9.2, 4.4); goblet(34, 30, 7.2, 3.4); goblet(-29, -13, 13.2, 3.2); goblet(-31, 35.6, 3.2, 1.8); goblet(39, -6, 9.2, 2.4);
    // the platter the thief's friends dine on: a silver rim and a painted blue ring
    hoop(a.box, -26, .012 + 10, 14, 7.6, 40, .016, .34, '#5a8ac8'); hoop(a.box, -26, 10.014, 14, 6.4, 36, .016, .16, '#c8a040', 'metal'); hoop(a.box, -26, 9.5, 14, 9.1, 40, .5, .3, '#f8f4ec');
    // plate stacks
    const plates = (x, y, z, n, r) => { for (let i = 0; i < n; i++) { const w = r * (1 - (i % 3) * .04), ox = Math.sin(i * 2.1) * .07; octa(a.box, x + ox, z, y + i * .2, y + i * .2 + .12, w, '#f8f4ec', 'plain'); octa(a.box, x + ox, z, y + i * .2 + .12, y + i * .2 + .18, w * .8, i % 4 ? '#d8d0c4' : '#5a8ac8', 'plain'); } };
    for (const [x, z, n] of [[-33, 9.4, 9], [-32.4, 18.6, 12], [-19, 19, 6]]) plates(x, 10, z, n, .8);
    for (const [x, z, n] of [[-42, 12, 40], [-41, 17, 26], [40, 14, 34]]) plates(x, -12, z, n, 1.8);
    // a mirror-bright shield stood on the platter's rim
    { const x = -33.6, z = 14; for (const [w, h, c] of [[3.2, 3.6, '#c8a040'], [2.6, 3, '#d8dcea'], [1, 1.2, gems[0]]]) { a.box(x + (3.2 - w) * .1, 12.1, z, .3, h, w, c, 'metal'); a.box(x + (3.2 - w) * .1, 12.1, z, .28, h * .74, w * .74, c, 'metal', PI / 4, 0, 0); } }
    // a goblet fallen on the shore, pouring its coins out
    { const x = 17.6, z = 22; for (let i = 0; i < 6; i++) { const r = .5 + i * .2; a.box(x + 1.4 - i * .55, 1.3, z, .56, r * 2, r * 1.5, gold[2], 'metal'); a.box(x + 1.4 - i * .55, 1.3, z, .54, r * 1.5, r * 2, gold[2], 'metal'); } a.box(x + 2.2, 1.3, z, .4, 1.7, 1.7, gold[1], 'metal'); heap(x - 2.2, z, -.3, .34, 1.1, .5, 10, 2); }
    // little drifts on the rims
    heap(2.2, 20.4, 0, 1.6, 1, .2, 14, 4); heap(-12.4, -6.4, 18, 19.6, 1.1, .2, 14, 4);
    // the nest: a ring of her treasure behind, a standing crown and three great gems
    heap(-9, -22.8, 18, 20, 1.8, .4, 24, 4);
    for (const [x, y, z, c, s] of [[-10.2, 20.1, -22.4, gems[1], .42], [-8.8, 20.4, -22.7, gems[0], .6], [-7.8, 19.8, -22.2, gems[2], .34]]) { a.glow(x, y, z, s * .7, s, s * .7, c, 0, PI / 4, 0); a.glow(x, y, z, s, s * .6, s, c, 0, 0, 0); }
    // scales you can see from the shore
    { const x = 19.4, z = 24; a.box(x + 2, -1, z, 1, 12, 1, gold[1], 'metal'); a.box(x + 2, 5.2, z, .6, .5, 7, gold[2], 'metal');
      for (const s of [-1, 1]) { for (const e of [-1, 1]) strand(a.box, [x + 2, 5, z + s * 3.3], [x + 2 + e * 1.2, -.9, z + s * 3.3], 0, 1, '#c8a040', .1); octa(a.box, x + 2, z + s * 3.3, -1.3, -1, 1.7, gold[2], 'metal'); } }
    // the great crown gong, behind the peak
    { const x = 27, z = -38;
      for (const s of [-1, 1]) { a.box(x + s * 4.6, 29.5, z - 4, .8, 13, .8, '#7a2030', 'wood'); a.box(x + s * 4.6, 36.3, z - 4, 1.2, .8, 1.2, gold[2], 'metal'); }
      a.box(x, 35.6, z - 4, 10, .7, .7, '#7a2030', 'wood');
      for (let i = 0; i < 7; i++) a.box(x - 3.6 + i * 1.2, 36.6 + (i % 2 ? .2 : .9), z - 4, .8, i % 2 ? 1.2 : 2.6, .6, gold[2], 'metal');
      const gong = a.group(x, 35.2, z - 4, (b, l) => { for (const s of [-1, 1]) b.box(s * 1.4, -1, 0, .14, 2.2, .14, '#c8a040', 'metal'); for (let i = 0; i < 3; i++) b.box(0, -3.8, .06 * i, 4.6 - i * 1.3, 4.6 - i * 1.3, .3, gold[i], 'metal', 0, 0, PI / 4 * (i % 2)); b.box(0, -3.8, 0, 4.4, 4.4, .24, gold[0], 'metal', 0, 0, PI / 4); l.box(0, -3.8, .36, .9, .9, .1, bright, 'plain', 0, 0, PI / 4); });
      a.anim((dt, t) => gong.rotation.x = Math.sin(t * 1.2) * .05); }
    // the cart gallery: crockery carts
    const cart = (x, y, z, yaw) => { const f = at(a, x, y, z, yaw); f.box(0, .7, 0, 2.4, .9, 1.5, '#8a5a2a', 'wood'); f.box(0, 1.22, 0, 2.6, .14, 1.7, '#c8a040', 'metal'); for (const s of [-1, 1]) for (const e of [-.8, .8]) { f.box(e, .32, s * .82, .64, .64, .16, '#4a3020', 'wood'); f.box(e, .32, s * .82, .64, .64, .14, '#4a3020', 'wood', 0, 0, PI / 4); } for (let i = 0; i < 3; i++) f.box(-.7 + i * .7, 1.55, 0, .1, .7, .7, '#f8f4ec', 'plain', PI / 4, 0, 0); };
    cart(35.6, 10, -10.4, .3); cart(24, 10, -12.4, -.1);
    // the carters' door
    { for (const s of [-1, 1]) a.box(-34.8, 17.5, -13 + s * 3.6, 1.2, 7, 1.2, '#6a4224', 'wood'); a.box(-34.8, 21.6, -13, 1.4, 1.2, 9, '#6a4224', 'wood'); a.glow(-35, 17.4, -13, .2, 6, 5.6, '#ffd890'); for (let i = -2; i <= 2; i++) a.box(-34.7, 17.4, -13 + i * 1.2, .24, 6.6, .2, '#8a5a2a', 'wood'); }
    // the thief's hole: a ragged burrow mouth, his rope and his lantern
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) a.box(34.5 + s * (6.6 - i * .2), 6.4 + i * 1.3, 35.6 + i * .12, 2.2 - i * .35, 1.4, 2.2 - i * .3, i % 2 ? '#5a3a2a' : '#6a4632', 'stone', 0, i * .4, s * i * .05);
    for (let i = 0; i < 16; i++) a.box(a.rr(30, 38.5), 8.012 + (i % 3) * .002, a.rr(33, 34.8), .34, .016, .34, i % 2 ? '#ffd84a' : bright, 'metal', 0, i, 0);
    lamp(a, 39.4, 8, 25.4, 2.2, '#ffc14a'); lamp(a, 3.4, 0, 29.4, 2.2, '#ffc14a'); lamp(a, -31, 10, 7.8, 2.6, '#ffc14a'); lamp(a, 33.4, 10, 1.8, 2.6, '#ffc14a'); lamp(a, -33.4, 14, -17.4, 2.2, '#ffc14a');
    // the domed cave: dark rock all round, veined with gold, and teeth of stone from the roof
    for (let i = 0; i < 40; i++) {
      const t = i / 40 * TAU, south = Math.max(0, Math.cos(t));
      for (let y = -16, k = 0; y < 44 - south * 36; y += 7, k++) {
        const lean = y > 18 ? (y - 18) * (y - 18) * .022 : 0, r = 60 - lean + Math.sin(i * 2.7 + k) * 1.8;
        a.far(Math.sin(t) * r, y, Math.cos(t) * r, 9.8, 7.2, 5, ['#3a1c14', '#4a241a', '#2c1410'][(i + k * 2) % 3], 'stone', 0, t, 0);
        if ((i * 3 + k) % 7 === 0) a.glow(Math.sin(t) * (r - 2.6), y, Math.cos(t) * (r - 2.6), 2.2, .3, .2, '#ffb020', 0, t, .6 - (i % 3) * .5);
      }
    }
    for (let i = 0; i < 30; i++) { const t = i * 2.4, r = 16 + (i % 7) * 5, x = Math.sin(t) * r, z = Math.cos(t) * r * .9 - 8, h = 3 + (i % 5) * 1.4; a.box(x, 47 - h / 2, z, 2.4, h, 2.4, '#3a1c14', 'stone'); a.box(x, 47 - h - 1, z, 1.2, 2, 1.2, '#4a241a', 'stone'); }
    // a shaft of light falling on the summit
    for (let i = 0; i < 16; i++) a.glow(-19 + i * .5, 46 - i * 1.3, -34 + i * .36, .18, 1.4, .18, '#fff4c8', 0, 0, .36);
  }

  return finish({
    id: 'hoard', name: 'The Dragon’s Hoard', line: 'She has counted every coin nine times.', cast: 'hoard',
    theme: { sky: ['#160600', '#7a3a14'], fog: [50, 145], sun: '#ffdca0', light: [1, .86, .62], air: ['#ffd23d', '#fff0a0'], abyss: { type: 'water', colors: ['#8a5a08', '#c8901a', '#fff0a0'] } },
    floorY: -16,
    palette: { top: '#c8a870', side: '#8a6438', under: '#5a3c22', trim: '#ffe080', pattern: 'stone' },
    skins: {
      coins: { top: '#f0c030', side: '#c88a10', under: '#8a5a08', trim: '#fff0a0', pattern: 'scale' },
      wyrm: { top: '#c84440', side: '#8a1e2c', under: '#5a101c', trim: '#f0b050', pattern: 'scale' },
      marble: { top: '#e4dcd4', side: '#a89890', under: '#6a5a5a', trim: '#ffd84a', pattern: 'stone' },
      cave: { top: '#8a5a44', side: '#5a3a2a', under: '#3a2418', trim: '#d8a860', pattern: 'stone' },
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
      gate('g2', -23, 11.3, 3, 3.4, 0, ['a', 'b'], { any: true }),
      gate('g3', -20.8, 16.4, -15.5, 2.8, PI / 2, ['a', 'b'], { any: true }),
      gate('g4', -1.2, 18, -24.6, 3.8, -.22, ['c']),
      gate('g5', 30, 10, -11.6, 3.6, 0, ['c'])
    ],
    marks: { gate_in: [34.5, 8, 34.6, PI], gate_out: [-33.4, 14, -13, PI / 2], centre: [-8, 18, -14] },
    pieces,
    flags: ['strong'],
    switches: [{ flag: 'strong', k: 'plate', at: [24, 10, 1.2], mode: 'hold' }],
    zones: [cam(34, 8, 31, 5, { pitch: .46, dist: 9.6 }), cam(20, 28, -28, 4, { pitch: .5, dist: 9.6 }), cam(-8, 18, -18.6, 4, { pitch: .42, dist: 10 }),
      cam(1.5, 20.5, -32, 6, { pitch: .62, dist: 9.4, h: 5 }), cam(40, 17, -28, 6, { pitch: .7, dist: 9.4, h: 4 }), cam(36, 23, -41, 5, { pitch: .7, dist: 9.4, h: 4 })],
    checkpoints: [[34, 8, 31], [10, 0, 24], [-26, 10, 14], [-8, 18, -14], [20, 28, -30], [28, 10, -4], [-29, 14, -13], [-4, -6, 6]],
    secrets: [[-16.4, 18, -30], [-31, 4, 36], [40.5, 10, -6]],
    chests: [[16.4, 0, 28], [-31.4, 10, 17.4], [-15.4, 18, -8.4], [-7.4, -6, 8.4]],
    find: { id: 'hoard_coin', name: 'The Coin She Never Counted', at: [4.2, 0, 27], r: 2, v: 'CARRY', p: { to: [0, 18, -18], thing: 'one sticky coin' } },
    props: ['coin dunes', 'plate stacks', 'the great crown gong', 'goblets as pillars', 'a fallen goblet', 'scales as big as carts'],
    mechanic: { id: 'scree_slide', family: 'downhill' },
    art
  });
})();

/* =====================================================================================================
   54. wedding: a bone chapel. Banquet hall and organ loft, a gallery above, the crypt kitchen below
   ===================================================================================================== */
const wedding = (() => {
  const pieces = [
    D(-34, 4, 32, 10, 10, { skin: 'garden' }),               // S: the lychgate
    D(-16, 0, 16, 18, 16, { skin: 'hall' }),                 // A: the banquet hall, walled
    RM(-16, 0, 16, 18, 16, { h: 3.6, floor: false, roof: 'none', skin: 'chapel', doors: [{ side: 's', at: -4, w: 3.2 }, { side: 'e', at: 2, w: 3.6 }, { side: 'n', at: 6, w: 3.2 }, { side: 'n', at: -7, w: 3.2 }] }),
    D(22, 8, 18, 16, 14, { skin: 'loft' }),                  // B: the organ loft
    D(6, 14, -16, 20, 16, { skin: 'chapelfloor' }),          // C: the chapel gallery
    D(-20, 24, -28, 10, 10, { skin: 'belfry' }),             // T: the bell stage
    D(-34, 10, -6, 10, 14, { skin: 'loft' }),                // V: the vestry
    D(10, 10, -1, 10, 14, { skin: 'garden' }),               // X: the carriage gate
    // S -> A: along the lych walk and down the ladder
    D(-24.5, 4, 32, 9, 3, { skin: 'garden' }), D(-20, 4, 27.4, 3, 6.2, { skin: 'garden' }),
    LD(-20, 24.2, 0, 4, PI, { skin: 'loft' }),
    // S -> V, A -> B (s0, s1: the aisle), A -> C, A -> V
    S(3, [[-36, 4, 27], [-37.5, 7, 15], [-35, 10, 1]], { skin: 'garden' }),
    S(3.6, [[-7, 0, 18], [3, 4, 24.6], [14, 8, 18]], { skin: 'aisle' }),
    S(2.8, [[-10, 0, 8], [-10, 7, -6], [5, 14, -6], [5, 14, -8]], { skin: 'bonewalk' }),
    S(3, [[-23, 0, 8], [-23, 10, -11], [-29, 10, -11]], { skin: 'chapel' }),
    // B -> C: the rib walk
    BR([20, 8, 11], [19.4, 14, -9.3], 2.6, { skin: 'bonewalk' }),
    // V -> T by the belfry spiral, C -> T by the narrow buttress stair
    D(-32, 10, -15.4, 3.4, 4.8, { skin: 'chapel' }),
    HX(-32, -22, 4.5, 3, 10, 24, 0, -PI * 3, { skin: 'chapel', look: 'stairs' }),
    D(-28.4, 24, -26.5, 7.4, 3.2, { skin: 'belfry' }),
    S(2.8, [[-4, 14, -16.5], [-11, 17.4, -11], [-19, 21, -12.4], [-19, 24, -23]], { skin: 'bonewalk' }),
    // B -> H: the well stair into the crypt kitchen
    D(33.4, 8, 10.4, 7.8, 4, { skin: 'loft' }),
    HX(36, 4, 4.5, 3, 8, -8, 0, PI * 3, { skin: 'crypt', look: 'stairs' }),
    D(34, -8, -.5, 6.6, 3, { skin: 'crypt' }), D(32, -8, -3.6, 3, 4, { skin: 'crypt' }),
    RM(32, -8, -10, 9, 9, { h: 4, roof: 'cave', skin: 'crypt', doors: [{ side: 's', at: 0, w: 3 }, { side: 'w', at: 0, w: 3 }] }),
    // H -> C: the coffin hoist and a gallery back to the chapel
    LF(25.9, -8, -10, 3.2, 3.2, [0, 22, 0], { skin: 'loft' }),
    D(20.2, 14, -10.8, 8.8, 3, { skin: 'chapel' }),
    // C -> X, X -> B
    LD(10, -7.8, 10, 14, 0, { style: 'rope', skin: 'loft' }),
    S(3, [[12, 10, 6], [17, 8, 11]], { skin: 'garden' }),
    // V -> C: the two rose bridges with a landing between
    BR([-29, 10, -4], [-17.6, 12, -1.6], 2.6, { skin: 'rosewalk' }), D(-15.8, 12, -1.5, 4, 4, { skin: 'chapel' }), BR([-14, 12, -2.6], [-4, 14, -10], 2.6, { skin: 'rosewalk' }),
    // the bride's swing home
    ZP([-23, 24, -24], [-34, 4, 30]),
    // THE PIPE PISTONS: two organ pipes that rise in turn up to the singers' ledge, and the nook behind the pipes
    D(28, 8, 9.7, 2.8, 2.8, { skin: 'brass', heave: { amp: 4, period: 8 } }), D(28, 12, 6.9, 2.8, 2.8, { skin: 'brass', heave: { amp: 4, period: 8, phase: 4 } }),
    D(27.6, 16, 3.3, 4.4, 4.4, { skin: 'loft' }),
    D(28, 16, -.1, 2.4, 2.6, { skin: 'loft' }), D(28, 16, -3.4, 5.4, 4.4, { skin: 'crypt' }),
    // secret behind the bell
    D(-20, 24, -33.8, 2.6, 1.8, { skin: 'belfry' }), D(-20, 24, -37, 5, 4.8, { skin: 'belfry' }),
    // secret in the sacristy: somebody stands on the plate
    D(-39.4, 10, -6, 1.2, 3.2, { skin: 'loft' }),
    RM(-42, 10, -6, 5, 6, { h: 3.6, roof: 'flat', skin: 'crypt', doors: [{ side: 'e', at: 0, w: 3, id: 'vestry', when: { flag: 'vestry' } }] }),
    // pews either side of the aisle
    ...[-22.6, -20.2, -13.2].map(z => HB(-2.4, 14, z, 2.4, .9, 1.2)), ...[-22.6, -20.2, -17.8, -15.4, -13].map(z => HB(14.4, 14, z, 2.4, .9, 1.2)),
    // furniture that stands in the way
    HB(-16.5, 0, 22.8, 8, 1, 1), HB(-23.2, 0, 10.6, 2.4, 2.4, 2.2), HB(15, 8, 14.6, 1.6, 2, 1.6), HB(-38, 4, 28.4, 1.1, 1.1, 1.4), HB(29, -8, -13.6, 2.6, 1.2, 1),
    HB(14.8, 8, 24, .3, .3, 1.4), HB(29, 8, 24.2, .3, .3, 1.4),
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
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i + j) & 1) a.box(-21 + i * 2, .006, 11 + j * 2, 1.9, .012, 1.9, '#e8d8cc', 'wood');
    hoop(a.box, -16, .014, 16, 7.4, 40, .016, .3, '#8a2a5a', 'cloth');
    // a wheel window laid into the belfry floor
    for (const r of [1.4, 3.2]) hoop(a.box, -20, 24.012, -28, r, 24, .016, .22, '#f0e4cc', 'bone'); for (let i = 0; i < 8; i++) a.box(-20 + Math.sin(i * PI / 4) * 2.3, 24.01, -28 + Math.cos(i * PI / 4) * 2.3, .18, .012, 1.7, '#f0e4cc', 'bone', 0, i * PI / 4, 0);
    // THE BONE ORGAN: pipes from the crypt to the rafters, parted where the secret walk goes through
    for (let i = 0; i < 14; i++) {
      const x = 21.6 + i * .61, door = x > 26.2 && x < 29.4, h = 36 - Math.abs(i - 7) * 1.7 + (i % 2) * 1.6, z = .5 + (i % 2) * .3, lo = door ? 21 : -16;
      octa(a.box, x, z, lo, h, .28, i % 2 ? bone : brass, i % 2 ? 'bone' : 'metal'); octa(a.box, x, z, h, h + .5, .4, brass, 'metal');
      a.box(x, (door ? 23 : 19) + (i % 3) * .6, z + .32, .26, .9, .08, '#1a0a14'); a.glow(x, h + .7, z, .24, .3, .24, '#ffd27a');
    }
    for (const x of [21, 29.75]) { octa(a.box, x, .6, -16, 34, .25, bone2, 'bone'); orb(a.box, x, 35, .6, .8, bone, 'bone'); a.box(x, 36.2, .6, .25, .9, .25, brass, 'metal'); }
    a.box(25.4, 29, .5, 9, 1, 1, wood, 'wood'); a.box(25.4, 20.6, .7, 9, .5, .8, brass, 'metal');
    for (let i = -4; i <= 4; i++) a.box(25.4 + i * .9, 30.4 + (4 - Math.abs(i)) * .6, .5, .45, 1.6, .5, bone, 'bone', 0, 0, -i * .1);
    a.sparkle(26, 26, 3, 6, ['#ff8ac8', '#ffd27a'], 7, -1);
    // the keyboard, on the loft's edge
    for (let i = 0; i < 12; i++) a.box(30.7, 9.1, 13.6 + i * .6, 1.1, .16, .5, i % 3 === 1 ? '#1a1018' : '#f4ecd8');
    a.box(30.9, 8.5, 16.9, 1.2, 1, 7.6, wood, 'wood');
    // the icing cannon
    { const f = at(a, 15, 8, 14.6, 0); f.box(0, .4, 0, 1.4, .6, 1, wood, 'wood'); for (const s of [-1, 1]) f.box(s * .8, .45, 0, .2, .9, .9, brass, 'metal', .785); f.box(0, 1.1, .2, .9, .9, 1.9, cloth, 'cloth', -.4); f.box(0, 1.55, 1.1, .6, .6, .5, '#ff8ac8', 'cloth', -.4); f.box(0, 1.85, 1.5, .3, .3, .4, '#ffffff', 'cloth', -.4); }
    // the long candlelit table down the hall, chairs behind it
    a.box(-16.5, .86, 22.8, 8, .16, 1.2, cloth, 'cloth'); a.box(-16.5, .44, 22.8, 7.6, .7, .9, wood, 'wood'); a.box(-16.5, .96, 22.8, 8, .02, .4, '#8a2a5a', 'cloth');
    for (let i = 0; i < 9; i++) { const x = -20.1 + i * .9; if (i % 3 === 1) candle(a, x, .97, 22.8, .5); else { a.box(x, 1, 23, .46, .06, .46, '#f4f0ff'); a.box(x, 1.14, 22.5, .18, .3, .18, brass, 'metal'); } }
    for (let i = 0; i < 5; i++) { const x = -20 + i * 1.8; a.box(x, .5, 23.3, .7, .12, .5, wood, 'wood'); a.box(x, 1.1, 23.55, .7, 1.1, .12, wood, 'wood'); a.box(x, 1.72, 23.55, .3, .3, .3, bone, 'bone'); }
    // the cake that fell: tiers lying where they landed
    { a.box(-23.2, .55, 10.6, 2.4, 1.1, 2.4, '#fff2f8', 'snow', 0, .3, 0); a.box(-23.4, 1.45, 10.5, 1.7, .8, 1.7, '#ffd0e8', 'snow', .12, .9, .2); a.box(-22.7, 2.05, 10.9, 1, .6, 1, '#fff2f8', 'snow', .5, .2, .6);
      for (let i = 0; i < 12; i++) a.box(-23.2 + Math.sin(i * .52) * 1.3, 1.02 - (i % 2) * .2, 10.6 + Math.cos(i * .52) * 1.3, .26, .4, .26, rose[i % 3], 'cloth');
      for (const [x, z] of [[-21.4, 9.2], [-24.2, 12.6], [-20.8, 11.2]]) a.box(x, .05, z, .9, .08, .7, '#fff2f8', 'snow', 0, x, 0); }
    // candelabra on the hall walls and chandeliers overhead
    for (const [x, z] of [[-25, 8], [-7, 8], [-25, 24], [-7, 24]]) { a.box(x, 3.75, z, .7, .2, .7, brass, 'metal'); candle(a, x, 3.85, z, .5); }
    for (const [x, y, z] of [[-16, 11, 16], [6, 27, -16], [22, 20, 19]]) {
      for (let i = 0; i < 6; i++) a.box(x, y + 1.4 + i * 1.6, z, .14, 1.4, .14, iron, 'metal');
      hoop(a.box, x, y, z, 2.4, 18, .16, .2, bone, 'bone'); hoop(a.box, x, y + .9, z, 1.2, 10, .14, .18, bone2, 'bone');
      for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; candle(a, x + Math.sin(t) * 2.4, y + .08, z + Math.cos(t) * 2.4, .42); a.box(x + Math.sin(t) * 1.8, y + .45, z + Math.cos(t) * 1.8, .1, .1, 1.3, bone, 'bone', -.6, t, 0); }
    }
    // rose arches over the walks
    arch(-28.4, 4, 32, 3.6, 3.6, PI / 2); arch(-20, 4, 28.6, 3.6, 3.6, 0); arch(-5.6, .5, 18.6, 4.6, 3.6, PI / 2 - .58); arch(12.4, 7.3, 19, 4.6, 3.6, PI / 2 + .54);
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
    { a.box(10, 14.2, 7.4, 8, .5, .5, iron, 'metal'); for (const s of [-1, 1]) { a.box(10 + s * 4, 12, 7.4, .6, 5, .6, iron, 'metal'); orb(a.box, 10 + s * 4, 15, 7.4, .5, bone, 'bone'); }
      const f = at(a, 2.4, 10, 1.4, 0); f.box(0, 1, 0, 2.4, 1.4, 4, iron, 'wood'); f.box(0, 2, 0, 2.6, .3, 4.2, '#8a2a5a', 'cloth'); f.glow(-1.24, 1.2, 0, .06, .7, 2.6, '#ffb0d8'); for (const s of [-1, 1]) for (const e of [-1.4, 1.4]) { f.box(s * 1.4, .2, e, .2, 1.5, 1.5, bone2, 'bone'); f.box(s * 1.4, .2, e, .18, 1.5, 1.5, bone2, 'bone', .785); } for (let i = 0; i < 5; i++) f.box(0, 2.4, -1.6 + i * .8, .4, .4, .4, rose[i % 3], 'cloth', .5, i, .4);
      for (let i = 0; i < 6; i++) a.box(2 + (i % 2) * 1.2, 9, -.6 + i * .7, .5, .5, .5, rose[i % 3], 'cloth', .5, i, .4); }
    // the crypt kitchen
    a.box(35.4, -7.4, -13.4, 1.8, 1.2, 1.4, iron, 'metal'); a.fire(35.4, -6.7, -13.4, ['#8aff8a', '#d8ff8a'], 1); a.box(29, -7.5, -13.6, 2.4, 1, 1, wood, 'wood'); for (let i = 0; i < 4; i++) a.box(28.2 + i * .6, -6.75, -13.6, .4, .5, .4, rose[i % 3], 'cloth');
    // the nave's ruined arcade: tall pointed arches in stone down both flanks, pinnacles on the piers
    const stone = ['#8a7294', '#9a84a6', '#746082'];
    for (const s of [-1, 1]) {
      const X = s * 47;
      for (let k = 0; k <= 4; k++) {
        const z = -40 + k * 20;
        octa(a.far, X, z, -18, 17, 1.7, stone[0], 'brick'); octa(a.far, X, z, 17, 18, 2.2, bone2, 'bone'); octa(a.far, X, z, 18, 23, 1, stone[1], 'brick'); a.far(X, 24.4, z, 1.2, 3, 1.2, stone[2], 'brick', 0, PI / 4, 0); a.far(X, 26.6, z, .6, 1.8, .6, bone, 'bone', 0, PI / 4, 0);
        if (k === 4) continue;
        for (const e of [0, 1]) for (let q = 0; q < 8; q++) { const u = (q + .5) / 8, zz = z + (e ? 20 - u * 10 : u * 10), y = 17 + Math.sin(u * PI / 2) * 11; a.far(X, y, zz, 1.4, 1.5, 1.9, q % 2 ? stone[1] : stone[2], 'brick', (e ? 1 : -1) * Math.cos(u * PI / 2) * 1.05, 0, 0); }
        orb(a.box, X, 29, z + 10, .9, bone, 'bone');
      }
    }
    // the pews of bone, garlanded, and the chancel arch with its rose window at the head of the aisle
    for (const [x, zs] of [[-2.4, [-22.6, -20.2, -13.2]], [14.4, [-22.6, -20.2, -17.8, -15.4, -13]]]) for (const [i, z] of zs.entries()) { a.box(x, 14.45, z, 2.4, .2, .8, '#5a3a4a', 'wood'); a.box(x, 15, z + .34, 2.4, .9, .16, '#5a3a4a', 'wood'); for (const e of [-1, 1]) { a.box(x + e * 1.2, 14.7, z, .24, 1.4, .9, bone2, 'bone'); orb(a.box, x + e * 1.2, 15.6, z, .24, bone, 'bone'); } bloom(x, 15.6, z + .36, i); }
    arch(6, 14, -24.2, 8.4, 6, 0);
    { const x = 6, y = 24.5, z = -31; for (const [r, n, c] of [[5.4, 30, bone2], [3.4, 22, bone], [1.4, 12, bone2]]) for (let i = 0; i < n; i++) { const t = i / n * TAU; a.box(x + Math.sin(t) * r, y + Math.cos(t) * r, z, TAU * r / n + .1, .6, .7, c, 'bone', 0, 0, -t); }
      const pane = ['#ff5aa8', '#8a5aff', '#5ad8ff', '#ffd23d']; for (let i = 0; i < 12; i++) { const t = i * PI / 6 + PI / 12; a.glow(x + Math.sin(t) * 4.4, y + Math.cos(t) * 4.4, z, 1.5, 1.5, .12, pane[i % 4], 0, 0, -t); a.glow(x + Math.sin(t) * 2.4, y + Math.cos(t) * 2.4, z, .9, 1.3, .12, pane[(i + 2) % 4], 0, 0, -t); a.box(x + Math.sin(t - PI / 12) * 3.2, y + Math.cos(t - PI / 12) * 3.2, z, .24, 4.4, .3, bone, 'bone', 0, 0, -t + PI / 12); }
      a.glow(x, y, z, 1.5, 1.5, .2, '#fff0c0', 0, 0, .785); for (const e of [-1, 1]) octa(a.box, x + e * 5.4, z, -18, y, .5, stone[0], 'brick'); }
    // stained glass in the far walls
    const glass = ['#ff5aa8', '#8a5aff', '#5ad8ff', '#ffd23d', '#ff8a5a'];
    const window_ = (x, y, z, yaw, k) => { const f = at(a, x, y, z, yaw); f.far(0, 0, -.6, 10, 26, 1, '#2a1430', 'stone'); for (let i = -2; i <= 2; i++) for (let j = 0; j < 7; j++) f.glow(i * 1.6, -9 + j * 3 + (j === 6 ? -Math.abs(i) * 1.1 : 0), 0, 1.3, 2.6, .12, glass[Math.abs(i + j * 2 + k) % 5]); for (let i = -2.5; i <= 2.5; i++) f.far(i * 1.6, 0, .1, .26, 22, .3, bone2, 'bone'); for (let i = 0; i <= 8; i++) { const t = i / 8 * PI; f.far(-Math.cos(t) * 4.6, 10 + Math.sin(t) * 4.6, .2, 2, 1, .8, bone, 'bone', 0, 0, t + PI / 2); } };
    window_(-30, 14, -56, 0, 0); window_(0, 22, -58, 0, 1); window_(30, 14, -56, 0, 2); window_(-56, 12, -18, PI / 2, 3); window_(-56, 12, 20, PI / 2, 4); window_(56, 12, -18, -PI / 2, 1); window_(56, 12, 20, -PI / 2, 2);
    // columns of skulls and stone under the floors
    const column = (x, z, top, r) => { octa(a.box, x, z, -18, top - .8, r, '#7a6478', 'brick'); octa(a.box, x, z, top - .8, top - .1, r * 1.35, bone2, 'bone'); for (let y = -12; y < top - 2; y += 4.5) { hoop(a.box, x, y, z, r * 1.06, 10, .7, .5, i => i % 2 ? bone : bone2, 'bone'); a.glow(x, y, z + r * 1.06 + .28, .16, .16, .06, '#ff8ac8'); } };
    column(-34, 32, 3.4, 2.6); column(-16, 16, -.6, 5); column(22, 18, 7.4, 4); column(6, -16, 13.4, 4.6); column(-20, -28, 23.4, 2.6); column(-34, -6, 9.4, 3); column(10, -1, 9.4, 2.4); column(32, -10, -8.8, 3);
    // the graveyard far below, and the moon
    for (let i = 0; i < 90; i++) { const x = a.rr(-46, 46), z = a.rr(-46, 46), t = a.rr(-.4, .4); a.far(x, -16.6, z, 3, .8, 3.6, '#2c1c34', 'stone'); if (i % 3 === 0) { a.far(x, -14.8, z, .4, 3, .4, bone2, 'bone', 0, 0, t); a.far(x - Math.sin(t) * .6, -14.2, z, 1.8, .4, .4, bone2, 'bone', 0, 0, t); } else { a.far(x, -15.4, z, 1.4, 1.8, .5, '#8a7a94', 'stone', 0, t, t * .4); a.far(x, -14.3, z, 1, .5, .5, '#8a7a94', 'stone', 0, t, t * .4); } if (i % 11 === 0) a.glow(x + 1.2, -15.2, z, .3, .5, .3, '#8aff8a'); }
    for (const [w, h] of [[14, 8], [11, 11], [8, 14]]) a.glow(-38, 40, -60 - w * .01, w, h, 1, '#fff4d8');
    a.sparkle(-16, 6, 16, 8, rose, 3, -.5); a.sparkle(6, 20, -16, 9, rose, 3, -.5);
    for (const [x, y, z] of [[-3.4, 14, -23.2], [15.4, 14, -23.2], [-3.4, 14, -8.8], [15.4, 14, -8.8], [14.8, 8, 24], [29, 8, 24.2], [-38.4, 10, .4], [-24.4, 24, -23.6], [-15.6, 24, -23.6]]) candle(a, x, y, z, 1.1);
  }

  return finish({
    id: 'wedding', name: 'The Skeleton Wedding', line: 'Four hundred years in the planning.', cast: 'wedding',
    theme: { sky: ['#14041c', '#6a3a6a'], fog: [48, 140], sun: '#f4e0ff', light: [.92, .84, 1], air: ['#ffd0e8', '#ffffff'], abyss: { type: 'dark', colors: ['#1c0c28', '#2c1840', '#8a5aa8'] } },
    floorY: -18,
    palette: { top: '#b09ab8', side: '#6a5474', under: '#3a2c44', trim: '#e8d0f0', pattern: 'stone' },
    skins: {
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
      gate('g1', -10, 1.1, 6, 3.2, 0, ['a', 'b'], { any: true }),
      gate('g2', 19.5, 12.9, -6, 3, .03, ['a', 'b'], { any: true }),
      gate('g3', -5.6, 13.7, -8.8, 3, -.9, ['a', 'b'], { any: true }),
      gate('g4', 23, 14, -10.8, 3.2, PI / 2, ['a', 'b'], { any: true }),
      gate('g5', 14.4, 9.05, 8.4, 3.2, PI / 4, ['a', 'b'], { any: true }),
      gate('g6', -13, 18.3, -11.35, 3, PI / 2 - .17, ['c']),
      gate('g7', -32, 10, -15.2, 3.6, 0, ['c'])
    ],
    marks: { gate_in: [-33, 4, 36, PI], gate_out: [5.6, 10, -1, PI / 2], centre: [6, 14, -16] },
    pieces,
    flags: ['vestry'],
    switches: [{ flag: 'vestry', k: 'plate', at: [-37.4, 10, -1.6], mode: 'hold' }],
    zones: [cam(-33, 4, 33, 4.5, { pitch: .46, dist: 9.6 }), cam(22, 8, 19, 5, { pitch: .42, dist: 10 }), spiral(-32, 17, -22, 7.4, 9), spiral(36, 0, 4, 7.4, 10)],
    checkpoints: [[-33, 4, 33], [-16, 0, 16], [22, 8, 18], [6, 14, -16], [-20, 24, -28], [-34, 10, -6], [10, 10, -1], [32, -8, -10]],
    secrets: [[27.6, 16, 3.3], [-20, 24, -37], [-42, 10, -6]],
    chests: [[-23.6, 0, 22], [15.8, 8, 23.6], [.6, 14, -22.8], [28, 16, -3.4]],
    find: { id: 'wedding_bouquet', name: 'The Bouquet', at: [2, 14, -20], r: 2, v: 'POSE', p: { seq: ['HELLO', 'DANCE'] } },
    props: ['collapsed cake tiers', 'long candlelit table', 'rose arches', 'icing cannon', 'a jaw on a cushion', 'bone organ pipes'],
    mechanic: { id: 'pipe_pistons', family: 'timed by clock' },
    art
  });
})();

export const MAPS = { choco, sky_castle, shadow_gala, leviathan, hoard, wedding };
