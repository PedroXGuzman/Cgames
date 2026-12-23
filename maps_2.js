// Story maps, packet 2: the Giant's Kitchen, the Cloud Pastures, the Lamplit Roofs, the Brass Orrery,
// the Walking Mountain and the Paper Valley. Pure data and functions for layers.js: no imports.
// Collision is all in `pieces`; art() only draws. Anything solid that art shows on a floor has a hidden block.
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
   2. THE GIANT'S KITCHEN: floor, table and counter are three storeys round a sulking stove
   ================================================================================================ */
const kitchen = (() => {
  const vent = (x, y, z, phase) => disc(x, y + .3, z, 1.25, { id: 'lid' + phase, skin: 'copper', thick: .3, bounce: { vy: 18.6, every: 4, phase } });
  const pieces = [
    // floor storey
    deck(-30, 0, 30, 12, 12, { skin: 'mat' }),                                  // S doormat
    deck(-16.5, 0, 29, 15, 8, { skin: 'tile' }),                                // the tiled walk east
    deck(0, 0, 26, 18, 14, { skin: 'tile' }),                                   // A by the stove
    deck(8.75, 0, 17, 7.5, 5, { skin: 'tile' }),
    deck(24, 0, 6, 24, 28, { skin: 'board' }),                                  // under the table
    deck(-19.5, 0, 16, 7, 22, { skin: 'tile' }),                                // the pantry lane
    room(-11, 0, 22, 6, 6, 's', { skin: 'glass', roof: 'glass', h: 3.6 }),      // the jam jar
    // table, counter, shelf
    deck(26, 8, 2, 16, 20, { skin: 'table', thick: 1 }),                        // B table top
    deck(-2, 16, -20, 20, 14, { skin: 'marble', thick: .9 }),                   // C counter
    deck(-30, 24, -22, 10, 10, { skin: 'shelf', thick: .7 }),                   // T high shelf
    deck(-28, 8, 4, 14, 12, { skin: 'iron' }),                                  // P pan rack
    deck(26, 16, -16, 10, 12, { skin: 'shelf' }),                               // X dumbwaiter hatch
    room(30, -6, 34, 8, 8, 'nw', { skin: 'cellar', roof: 'cave' }),             // H mousehole cellar
    // S-A and A-B: drawer stairs
    stairs([[9, 0, 24], [17, 4, 22], [24, 8, 12]], { skin: 'drawer' }),
    // B-C: more drawers
    stairs([[20, 8, -8], [16, 12, -18], [8, 16, -20]], { skin: 'drawer' }),
    // C-P, P-S, P-A
    stairs([[-12, 16, -16], [-24, 12, -10], [-27, 8, -2]], { skin: 'spoon', rail: 'both' }),
    stairs([[-30, 8, -2 + 12], [-30, 0, 24]], { skin: 'drawer' }),
    stairs([[-21, 8, -.5], [-12, 4, 3], [-4, 0, 19]], { skin: 'spoon' }),
    // C-T: a spoon-handle plank, then the ladder
    bridge([-12, 16, -24], [-18, 16, -30], { sag: 0, skin: 'spoon', w: 2.6 }),
    deck(-20, 16, -30.4, 4.4, 4.4, { skin: 'shelf' }),
    bridge([-22.2, 16, -30.4], [-28, 16, -30.4], { sag: .2, skin: 'spoon', w: 2.6 }),
    deck(-30, 16, -29.6, 4.4, 5, { skin: 'shelf' }),
    ladder(-30, -27, 16, 24, PI),
    zip([-30, 24, -18], [-27, 8, 3], { shortcut: true }),
    // C-X: the breadstick, which sags
    bridge([8, 16, -25], [13.2, 16, -30.4], { sag: .35, skin: 'bread' }), deck(15, 16, -31, 4.4, 4.4, { skin: 'bread' }), bridge([16.4, 16, -30], [23.4, 16, -22], { sag: .7, skin: 'bread' }),
    lift(28, 8, -9, 4, 2.4, [0, 8, 0], { skin: 'iron' }),                        // B-X dumbwaiter
    stairs([[9, 0, 31], [26, -6, 34]], { skin: 'drawer' }),                     // A-H
    lift(30, -6, 28, 4, 4, [0, 14, -14], { skin: 'iron', shortcut: true }),      // H-B
    // behind the stovepipe
    deck(-2, 16, -29.5, 5, 5, { skin: 'iron' }),
    // kettle lids
    vent(15.5, 0, 4, 0), vent(23, 8, -6.6, 2), vent(-19.6, 0, 8.6, 1),
    deck(-15.5, 8, 11.5, 4.4, 4, { skin: 'shelf', open: true }),                            // the crumb shelf
    // the locked pantry on the pan rack
    { k: 'room', x: -32.4, y: 8, z: 1.4, w: 5, d: 5, h: 3.6, roof: 'flat', walls: 'nesw', skin: 'cellar', doors: [{ side: 'e', w: 2.4, h: 2.8, when: { flag: 'pantry' } }] },

    // props you can bump into
    hid(-7.6, 0, 31.4, 1.7, 4, 1.7), hid(7.6, 0, 20.6, 1.7, 4, 1.7),           // salt and pepper
    hid(-16.5, 0, 32.2, 7, 1.7, 1.5),                                          // rolling pin
    hid(32.6, 8, 10.4, 2.4, 2.4, 2.4),                                         // plate stack on the table
    hid(19.4, 0, -6.4, 1.6, 7, 1.6), hid(32.6, 0, -6.4, 1.6, 7, 1.6), hid(19.4, 0, 10.4, 1.6, 7, 1.6), hid(32.6, 0, 10.4, 1.6, 7, 1.6),   // table legs
    hid(-34.2, 8, 8.8, 1.4, 2.6, 1.4), hid(33, 8, -5.2, 2, 3.4, 3.2)       // the teapot
  ];

  function art(a) {
    const FL = -12;
    // the far kitchen: tiled walls, a window full of evening
    for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
      const x = -44 + i * 8, y = FL + 3 + j * 6;
      if (y > 14 && y < 33 && ((x > -36 && x < -18) || (x > 16 && x < 34))) continue;
      a.box(x, y, -46, 7.8, 5.8, 1, (i + j) % 2 ? '#d8b490' : '#c8a080', 'stone');
    }
    for (const wx of [-28, 24]) {
      a.glow(wx, 23, -46.3, 17, 18, .4, '#ffc486'); a.glow(wx, 18, -46, 17, 6, .4, '#ff9a6a'); a.glow(wx + 3, 28, -45.9, 4, 4, .2, '#fff6d8', 0, 0, .785);
      for (const dx of [-8.8, 0, 8.8]) a.box(wx + dx, 23, -45.4, .8, 19, .8, '#8a5a3a', 'wood');
      for (const dy of [-9.2, 0, 9.2]) a.box(wx, 23 + dy, -45.3, 18.4, .8, .9, '#8a5a3a', 'wood');
      a.box(wx, 13, -44.5, 20, .9, 3, '#a8743c', 'wood');
    }
    for (let j = 0; j < 7; j++) for (let i = 0; i < 10; i++) for (const s of [-1, 1]) if (s < 0 || j < 5) a.box(s * 46.5, FL + 3 + j * 6, -38 + i * 9, 1, 5.8, 8.8, (i + j) % 2 ? '#c89a74' : '#b88a68', 'stone');
    // the wall behind you, with the great door the cook went out by, ajar on a lit hall
    for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { const x = -44 + i * 8; if (j < 5 && x > 0 && x < 24) continue; a.box(x, FL + 3 + j * 6, 48, 7.8, 5.8, 1, (i + j) % 2 ? '#c89a74' : '#b88a68', 'stone'); }
    a.box(8, 3, 48.2, 14, 30, .6, '#8a5630', 'wood'); for (const y of [-6, 3, 12]) a.box(8, y, 47.8, 11, 6.6, .3, '#6a3e24', 'wood'); a.box(2.6, 3, 47.5, .8, .8, .6, '#e8c060', 'metal');
    a.glow(19.6, 3, 48.6, 8, 30, .3, '#ffd9a0');
    // strings of garlic and onions hang on the west wall
    for (const z of [-30, -14, 2]) for (let k = 0; k < 7; k++) { a.box(-45.6, 33 - k * 1.3, z + (k % 2) * .5, 1.3, 1.1, 1.3, z === -14 ? '#d8743a' : '#f4ecd8', 'cloth', 0, k, 0); a.box(-45.6, 34, z, .2, 3, .2, '#8a7a4a', 'cloth'); }

    // THE STOVE with a face in its pot and no fire in its belly. The pot sits at counter height, looking at you.
    a.box(-2, -1.3, -40, 24, 21.6, 10, '#3c3c4a', 'metal');
    for (const s of [-1, 1]) { a.box(-2 + s * 12.3, -1.3, -40, 1.2, 22.4, 10.6, '#2c2c38', 'metal'); a.box(-2 + s * 9, -10.5, -34.6, 3, 3, 1.4, '#2c2c38', 'metal'); }
    a.box(-2, 10.1, -39.6, 26, 1.4, 11.6, '#585868', 'metal'); a.box(-2, 12.3, -38.5, 9, 3.2, 8, '#2c2c38', 'metal');
    a.box(-2, -.3, -34.8, 14, 10, .8, '#50505e', 'metal'); a.box(-2, -.7, -34.35, 11, 7, .2, '#14101a', 'plain');
    for (let k = 0; k < 6; k++) a.box(-7 + k * 2, -.7, -34.2, .5, 7, .2, '#6a6a7c', 'metal');
    a.box(-2, 4.3, -34, 10, .7, .9, '#c8a050', 'metal');
    for (const dx of [-9, -5.5, 5.5, 9]) { a.box(-2 + dx, 7.7, -34.7, 2, 2, .7, '#2c2c38', 'metal', 0, 0, .785); a.box(-2 + dx, 8, -34.3, .4, 1.3, .2, '#c8603a', 'metal', 0, 0, dx * .1); }
    for (let k = 0; k < 5; k++) a.glow(-6 + k * 2, -4.6, -34.1, 1.1, .5, .3, k % 2 ? '#5a2a20' : '#6a3420');   // the last sad embers
    // the pot
    drum(a, -2, 13.8, 22.5, -38.5, 6.2, '#8a8a9c', 'metal'); drum(a, -2, 22.5, 23.7, -38.5, 6.9, '#b0b0c2', 'metal'); drum(a, -2, 23.5, 24.1, -38.5, 5.9, '#5a4a3a');
    for (const s of [-1, 1]) { a.box(-2 + s * 7.4, 20, -38.5, 1.8, 1, 1.6, '#8a8a9c', 'metal'); a.box(-2 + s * 8.4, 18.9, -38.5, .7, 3, 1.4, '#8a8a9c', 'metal'); }
    for (const s of [-1, 1]) { a.box(-2 + s * 2.2, 20.4, -32.2, 2.2, .5, .4, '#1a1420'); a.box(-2 + s * 2.2, 19.8, -32.25, 1.4, .4, .3, '#2a2230'); a.box(-2 + s * 2.3, 21.8, -32.2, 2.4, .5, .4, '#3a3444', 'metal', 0, 0, s * -.24); a.box(-2 + s * 3.8, 18.2, -32.3, 1.3, .9, .2, '#d89090'); }
    a.box(-2, 16.8, -32.2, 3.6, .6, .4, '#1a1420'); for (const s of [-1, 1]) a.box(-2 + s * 2, 16.2, -32.2, .7, .9, .4, '#1a1420', 'plain', 0, 0, s * .5);
    a.box(7.5, 25, -39, 1.3, 16, 1.3, '#a8743c', 'wood', 0, 0, -.5); blob(a, 11.6, 32.5, -39, 2.1, '#c08a4c', 'wood');     // the wooden spoon
    a.box(-12, 18.5, -43, 2.6, 18, 2.6, '#3c3c4a', 'metal'); for (const y of [15, 21.5, 27.6]) a.box(-12, y, -43, 3.2, .6, 3.2, '#585868', 'metal');
    const snore = a.group(-2, 26, -35.5, (b, l) => { for (let k = 0; k < 3; k++) l.box(k * 1.2, k * 1.6, 0, .9 + k * .4, .9 + k * .4, .3, '#c8d8e8', 'plain', 0, 0, .785); });
    a.anim((dt, t) => { snore.position.y = 26 + (t * .5) % 2.5; snore.visible = (t * .5) % 2.5 < 2; });
    a.smoke(-2, 25, -38.5, ['#c8c8d8', '#a8a8c0'], 1.4);

    // the kitchen floor, a very long way down, and things the giant dropped there
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) a.box(-44 + i * 8, -11.9, -44 + j * 8, 7.9, .2, 7.9, (i + j) % 2 ? '#8a4a36' : '#c8a888', 'stone');
    for (const [x, z] of [[30, 26], [40, 26], [30, 36], [40, 36]]) a.box(x, -6, z + 2, 1.6, 12, 1.6, '#6a3e24', 'wood');
    a.box(35, .4, 33, 12, .9, 12, '#8a5630', 'wood'); for (const x of [30, 35, 40]) a.box(x, 6, 39.4, 1.2, 10.4, .8, '#8a5630', 'wood'); a.box(35, 11.6, 39.4, 11.6, 1.6, 1, '#a8703c', 'wood');   // his chair
    a.box(-36, -10.6, -2, 1, .8, 14, '#c8ccd8', 'metal', 0, .5, 0); for (const k of [-1, 0, 1]) a.box(-31.5 + k * 1.2, -10.6, 6.6 - k * .7, .5, .6, 4.4, '#c8ccd8', 'metal', 0, .5, 0);                       // a fork
    a.box(-14, -10.2, -2, 6, 3, 10, '#c83a4a', 'cloth', 0, -.4, 0); a.box(-12.4, -8.4, -5.6, 6.4, 3, 3.6, '#a82a3a', 'cloth', 0, -.4, 0);                                                              // a slipper
    drum(a, 2, -11.8, -6, -2, 3.2, '#e8ecf4'); drum(a, 2, -6.2, -5.8, -2, 2.6, '#6a4028'); a.box(5.8, -8.6, -2, 1, 3, 1.2, '#e8ecf4');

    // the way the cook left the counter: flour, a board, peas and a coffee ring (all flat)
    for (let i = 0; i < 40; i++) paint(a, 2.4 + a.rr(-2.4, 2.4) * a.R(), 16, -17 + a.rr(-2.4, 2.4) * a.R(), a.rr(.2, .9), a.rr(.2, .7), '#fffaf0', a.R() * 3);
    paint(a, -5.4, 16.002, -20, 5.4, 7, '#c89058', .2); for (let k = 0; k < 5; k++) paint(a, -5.4, 16.006, -22.4 + k * 1.3, 3.6, .07, '#8a5a30', .2 + k * .05);
    for (let i = 0; i < 18; i++) paint(a, -5.4 + a.rr(-1.8, 1.8), 16.012, -19.6 + a.rr(-2.6, 2.6), .28, .28, a.pick(['#6ab04a', '#6ab04a', '#e8802a']), a.R());
    for (let k = 0; k < 20; k++) { const q = k / 20 * TAU; paint(a, 4 + Math.sin(q) * 1.7, 16.004, -23 + Math.cos(q) * 1.7, .56, .16, '#8a5a40', q); }
    // a soup spill on the floor and the giant's own muddy bootprint
    for (let i = 0; i < 26; i++) paint(a, -2.6 + a.rr(-2, 2) * a.R(), .004, 29 + a.rr(-1.6, 1.6) * a.R(), a.rr(.4, 1.3), a.rr(.4, 1), a.pick(['#e8a030', '#d88a20', '#f0b840']), a.R() * 3);
    for (const [dz, w, d] of [[0, 2.4, 2.6], [-2.2, 2, 1.2]]) paint(a, 3.6, .008, 23.4 + dz, w, d, '#7a4a34', -.3);
    // the plate laid on the table
    for (const [r, c] of [[5, '#f4f4fa'], [3.6, '#c8d8f0'], [3.2, '#f4f4fa']]) for (let k = 0; k < 4; k++) paint(a, 26, 8 + (6 - r) * .006 + k * .0005, 2, r * 2 * .414, r * 2, c, k * PI / 4);
    // things standing around the counter's edge, out of the way
    drum(a, -16.5, 12, 19.6, -14, 1.9, '#4a8ac8'); drum(a, -16.5, 19.4, 19.8, -14, 1.5, '#5a3a28'); a.box(-19, 16.4, -14, 1, 3.4, 1, '#4a8ac8'); a.box(-16.5, 11.7, -14, 4.6, .6, 4.6, '#8a5630', 'wood');
    drum(a, 12.4, 13, 17.4, -28.6, 1.5, '#d8c0a0', 'stone'); for (let k = 0; k < 4; k++) { a.box(12 + k * .35, 19.6, -28.6 + (k % 2) * .4, .3, 5.4, .3, '#a8743c', 'wood', 0, 0, (k - 1.5) * .16); blob(a, 12 + (k - 1.5) * .9 + k * .35, 22.3, -28.6 + (k % 2) * .4, .45, k % 2 ? '#c8ccd8' : '#c08a4c'); }

    // cupboards under the counter
    a.box(-2, 2, -21, 19, 26, 12.4, '#7a4a32', 'wood'); a.box(-2, 15.1, -20, 19.6, .5, 13.4, '#e8dcc8', 'stone');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = -8.4 + i * 6.4, y = -3 + j * 11.5;
      a.box(x, y, -14.7, 5.6, 9.6, .3, '#9a6440', 'wood'); a.box(x, y, -14.5, 4, 7.6, .2, '#8a5636', 'wood'); a.box(x + 2, y + .5, -14.25, .6, .6, .5, '#e8c060', 'metal');
    }
    // backsplash and the cellar rats' holes, with a gap for the way behind the stovepipe
    for (const [x, w] of [[-8.4, 7], [4.4, 7]]) {
      a.box(x, 17.1, -27.35, w, 2.2, .5, '#c8603a', 'stone'); a.box(x, 18.4, -27.3, w + .2, .4, .7, '#e8dcc8', 'stone');
      for (let k = -1; k <= 1; k += 2) { a.box(x + k * 1.6, 16.55, -27.02, 1, 1.05, .12, '#140c10'); a.box(x + k * 1.6, 17.1, -27.02, .7, .3, .12, '#140c10'); }
    }
    for (let i = 0; i < 9; i++) paint(a, -10 + i * 2.2, 16, -13.6, 1.5, .5, i % 2 ? '#c8c0d0' : '#b8b0c4');

    // the table: cloth, legs, a place laid for someone very large
    for (const [x, z] of [[19.4, -6.4], [32.6, -6.4], [19.4, 10.4], [32.6, 10.4]]) {
      a.box(x, -2.6, z, 1.5, 19.4, 1.5, '#8a5630', 'wood');
      for (const y of [1, 3, 5.6]) a.box(x, y, z, 1.9, .5, 1.9, '#a8703c', 'wood', 0, .785, 0);
    }
    for (const [x, z, w, d] of [[26, -7.7, 13, .4], [26, 11.7, 13, .4]]) a.box(x, 6.8, z, w, .7, d, '#8a5630', 'wood');
    checks(a, 26, 8, 2, 15, 19, 2.4, '#d8584a', .08);
    for (let i = 0; i < 16; i++) { a.box(34.15, 7.3 - (i % 2) * .2, -7.6 + i * 1.28, .14, 1.2 + (i % 2) * .4, 1.05, i % 2 ? '#d8584a' : '#f4e4d0', 'cloth'); }
    for (let k = 0; k < 6; k++) drum(a, 32.6, 8 + k * .4, 8.3 + k * .4, 10.4, 1.35 - (k % 2) * .08, k % 2 ? '#e8ecf4' : '#c8d8f0', 'plain', k * .2);
    a.box(35.4, 8.1, 3, .7, .3, 11, '#c8ccd8', 'metal'); a.box(36.6, 8.1, 3, .7, .3, 11, '#c8ccd8', 'metal'); for (const z of [-3, -2, -1]) a.box(36.6 + (z + 2) * .5, 8.1, -3.9 + z * 0, .28, .3, 2.6, '#c8ccd8', 'metal');
    // floor boards, joists, and the drop between
    for (let i = 0; i < 9; i++) paint(a, 13.6 + i * 2.6, 0, 6, .14, 27.6, '#6a4430');
    for (const [x, z, w, d] of [[-30, 30, 11, 11], [-16.5, 29, 14, 7], [0, 26, 17, 13], [24, 6, 22, 26], [-19.5, 16, 6, 20]]) {
      for (let k = 0; k < 3; k++) a.box(x - w / 2 + .8 + k * (w - 1.6) / 2, -1.15, z, .7, 1.1, d, '#5a3826', 'wood');
      for (const s of [-1, 1]) a.box(x + s * (w / 2 - 1), -6.6, z + (d / 2 - 1), .9, 10.6, .9, '#4a2c20', 'wood');
    }
    checks(a, 0, 0, 26, 16, 12, 2, '#c8603a', .1);
    checks(a, -16.5, 0, 29, 14, 6, 2, '#c8603a', .1);
    checks(a, -19.5, 0, 16, 6, 20, 2, '#b8886a', .1);
    // doormat bristles and lettering
    for (let i = 0; i < 9; i++) paint(a, -34 + i, 0, 26.2, .34, 1.2, '#8a6a3a');
    for (const [dx, dz, w, d] of [[-4.6, 0, .4, 9], [4.6, 0, .4, 9], [0, -4.6, 9, .4]]) paint(a, -30 + dx, 0, 30 + dz, w, d, '#e8c868');

    // salt and pepper towers
    for (const [x, z, c, top] of [[-7.6, 31.4, '#f4f4fa', '#c8ccd8'], [7.6, 20.6, '#4a3a34', '#c8ccd8']]) {
      drum(a, x, 0, 2.9, z, .85, c); drum(a, x, 2.9, 3.6, z, .7, top, 'metal'); a.box(x, 3.75, z, .6, .3, .6, top, 'metal', 0, .785, 0);
      a.box(x, 1.5, z + (x < 0 ? -.9 : .9), .7, .9, .1, x < 0 ? '#4a8ac8' : '#f4e4c8');
    }
    // the rolling pin, lying like a felled log
    a.box(-16.5, .85, 32.2, 5.4, 1.5, 1.5, '#d8a868', 'wood'); a.box(-16.5, .85, 32.2, 5.4, 1.5, 1.5, '#c89858', 'wood', .785, 0, 0);
    for (const s of [-1, 1]) { a.box(-16.5 + s * 3.2, .85, 32.2, 1, .7, .7, '#8a5630', 'wood'); a.box(-16.5 + s * 2.6, .85, 32.2, .3, 1.7, 1.7, '#8a5630', 'wood'); }
    // flour sack, its footprints, and the tin it hid
    blob(a, -23.6, .5, 14.5, 1.1, '#e8dcc0', 'cloth', .4); a.box(-23.4, 1.9, 14.5, 1.2, .7, 1.2, '#d8c8a8', 'cloth', .3, .2, .3);
    for (let k = 0; k < 9; k++) paint(a, -22 + k * .5 + (k % 2) * .5, 0, 15.6 + k * .55, .34, .46, '#fff6e8', .6);
    drum(a, -16.9, 0, .8, 21.6, .55, '#c85a5a', 'metal'); a.box(-16.9, .92, 21.6, .9, .2, .9, '#e8c060', 'metal', 0, .4, 0);
    // the jam jar: lid band and label
    for (let k = 0; k < 8; k++) { a.box(-13.4 + k * .7, 4.2, 25.15, .5, .5, .1, k % 2 ? '#e8e0d0' : '#c83a4a', 'cloth'); }
    for (const [x, z] of [[-12.6, 20.4], [-9.6, 21], [-10.8, 19.8]]) blob(a, x, .35, z, .35, '#c82a4a');
    a.box(-14.7, 3.2, 22, .3, 1.6, 4, '#f4e4c8', 'cloth');

    // a teapot as big as a shed at the table's edge, still steaming
    for (const [y0, y1, r] of [[8, 8.5, 1], [8.5, 9.3, 1.45], [9.3, 10.6, 1.6], [10.6, 11.3, 1.3], [11.3, 11.7, .8]]) drum(a, 33, y0, y1, -5.2, r, y0 === 9.3 ? '#5a8ad0' : '#e8ecf4', 'plain', y0);
    a.box(33, 11.95, -5.2, .5, .5, .5, '#e8c060', 'metal', 0, .785, 0);
    beam(a, [33, 9.4, -3.9], [33, 11.6, -2.6], .55, '#e8ecf4'); for (const [y, z, h] of [[10.9, -6.9, .4], [9.2, -6.9, .4], [10.05, -7.3, 1.7]]) a.box(33, y, z, .4, h, .7, '#e8ecf4');
    a.smoke(33, 12, -2.4, ['#ffffff', '#d8d8e8'], 1);
    // the pan rack: hooks and hanging pans on the far edge, well clear of heads
    for (const x of [-35.8, -20.2]) for (const z of [-2.8, 10.8]) if (x < -30) a.box(x, 2, z, .5, 26, .5, '#4a4658', 'metal');
    a.box(-35.8, 15, 4, .4, .4, 14, '#8a88a0', 'metal');
    for (let i = 0; i < 4; i++) { const z = -1 + i * 3.6, r = 1.2 + (i % 2) * .4; a.box(-35.8, 13.6, z, .16, 2.6, .16, '#8a88a0', 'metal'); a.box(-35.8, 12.2 - r, z, .5, r * 2, r * 2, i % 2 ? '#d8844a' : '#6a6a78', 'metal', .785, 0, 0); a.box(-35.5, 12.2 - r, z, .2, r * 1.3, r * 1.3, '#3a3444', 'metal', .785, 0, 0); }
    drum(a, -34.2, 8, 10.6, 8.8, .65, '#d8844a', 'metal');
    a.box(-28, 6.9, 4, 12, .6, 10, '#3a3a48', 'metal');
    for (const [x, z] of [[-34, -1], [-22, -1], [-34, 9], [-22, 9]]) a.box(x, -2, z, .5, 17.4, .5, '#4a4658', 'metal');

    // the high shelf, its brackets, jars behind
    for (const x of [-33, -27]) { a.box(x, 22.6, -26.4, .6, 2.4, 1.2, '#6a3e24', 'wood'); a.box(x, 21.4, -26, .6, .6, 3.2, '#6a3e24', 'wood', .7, 0, 0); }
    a.box(-35.6, 25.4, -22, .5, 3.6, 10, '#8a5630', 'wood');
    for (const [z, c] of [[-26, '#e85a5a'], [-23, '#e8b82a'], [-20, '#6ab85a'], [-17.8, '#8a6ac8']]) { drum(a, -37, 24, 26.4, z, 1, c); drum(a, -37, 26.4, 26.9, z, .7, '#c8ccd8', 'metal'); a.box(-37, 23.6, z, 2.4, .6, 2.4, '#8a5630', 'wood'); }
    paint(a, -30, 24, -22, 3.4, 2.4, '#f4ecd0', .3); paint(a, -30, 24.01, -22.4, 2.4, .2, '#8a6a4a', .3); paint(a, -30, 24.01, -21.7, 2.2, .2, '#8a6a4a', .3);
    // the dumbwaiter shaft behind the home gate
    for (const x of [22.4, 29.6]) { a.box(x, 12, -23, .7, 24, .7, '#6a3e24', 'wood'); a.box(x, 19, -22.8, .14, 10, .14, '#d8c0a0', 'cloth'); }
    a.box(26, 24.2, -23, 8.2, 1, 1.2, '#6a3e24', 'wood'); a.box(26, 24.2, -22.2, 2, 2, .4, '#c89a4a', 'metal', 0, 0, .785);
    // bread board under the breadstick, crumbs
    for (let i = 0; i < 24; i++) a.box(10 + a.R() * 9, 13.8 - a.R() * 2.5, -24.6 + a.R() * 2, .25, .25, .25, '#d8a860', 'sand', a.R(), a.R(), 0);
    // the mouse cellar: candle stub, cheese
    a.box(33, -5.4, 36.6, 1.6, 1.1, 1.3, '#ffd23d', 'sand', 0, .5, 0); a.box(32.8, -4.75, 36.6, .4, .1, .4, '#c8901a');
    a.box(27.2, -5.5, 37, .4, 1, .4, '#f4ecd8'); a.fire(27.2, -4.9, 37, ['#ffb347', '#ff7a2a'], .5);
    // kettles sunk under their lids: steam climbs in the last second and bursts on the beat
    for (const [x, y, z, phase] of [[15.5, 0, 4, 0], [23, 8, -6.6, 2], [-19.6, 0, 8.6, 1]]) {
      a.box(x, y - 1.6, z, 2.2, 2.8, 2.2, '#c86a38', 'metal', 0, .785, 0); a.box(x, y - 1.6, z, 2.3, 2.6, 2.3, '#d87a44', 'metal');
      for (let k = 0; k < 8; k++) { const q = k / 8 * TAU; paint(a, x + Math.sin(q) * 1.6, y, z + Math.cos(q) * 1.6, .5, .2, '#fff2c8', q); }
      const steam = a.group(x, y, z, (b, l) => { for (let k = 0; k < 7; k++) l.box(Math.sin(k * 2.4) * .7, .6 + k * .55, Math.cos(k * 2.4) * .7, .34, .34, .34, k % 2 ? '#ffffff' : '#d8f0ff', 'plain', k, k, 0); });
      a.anim((dt, t) => { const q = (((t + phase) % 4) + 4) % 4, u = q < .5 ? 1 : q > 2.9 ? (q - 2.9) / 1.1 * .55 : 0; steam.visible = u > 0; steam.scale.set(1, q < .5 ? 1.2 + q * 2.4 : u, 1); });
    }
    // soft light on the storeys
    for (const [x, y, z] of [[-24.5, 0, 25.4], [9.4, 0, 33.4], [34.6, 0, 19], [-11.6, 16, -13.6], [7.6, 16, -13.6], [-35.4, 8, 10.6]]) lamp(a, x, y, z);
    for (let i = 0; i < 6; i++) a.sparkle(-30 + i * 12, 14 + (i % 3) * 5, -10 + (i % 2) * 16, 6, ['#ffe8b0', '#fff6d8'], .7, .1);
  }

  return finish({
    id: 'kitchen', name: 'The Giant’s Kitchen', line: 'You are not on the menu. Yet.', cast: 'kitchen',
    theme: { sky: ['#3a2418', '#f0c890'], fog: [52, 150], sun: '#ffd9a0', light: [.95, .84, .72], air: ['#fff0d0', '#ffd8a0'], abyss: { type: 'dark', colors: ['#24140e', '#3a2216', '#a86a30'] } },
    floorY: -12,
    palette: { top: '#c89460', side: '#8a5a3a', under: '#4a2e22', trim: '#f4e4c8', pattern: 'wood' },
    skins: {
      tile: { top: '#e8dcc0', side: '#a85a42', under: '#5a3428', trim: '#f8f0dc', pattern: 'stone' },
      mat: { top: '#b8904a', side: '#6a4a26', under: '#3a2a18', trim: '#e8c868', pattern: 'sand' },
      board: { top: '#a8764a', side: '#6a4430', under: '#3a241a', trim: '#d8a870', pattern: 'wood' },
      table: { top: '#f4e4d0', side: '#8a5630', under: '#5a3620', trim: '#d8584a', pattern: 'cloth' },
      marble: { top: '#e4e0e8', side: '#a8a0b4', under: '#5a5468', trim: '#fff8f0', pattern: 'stone' },
      shelf: { top: '#b87c48', side: '#7a4a2a', under: '#4a2c1a', trim: '#f0c878', pattern: 'wood' },
      iron: { top: '#72727e', side: '#44444f', under: '#2a2a34', trim: '#c8a860', pattern: 'metal' },
      drawer: { top: '#c88c54', side: '#8a5430', under: '#4a2a18', trim: '#ffd27a', pattern: 'wood' },
      spoon: { top: '#d8ac6c', side: '#9a6a34', under: '#5a3a1c', trim: '#f4d8a0', pattern: 'wood' },
      bread: { top: '#e8b864', side: '#a86a28', under: '#6a4016', trim: '#ffe0a0', pattern: 'sand' },
      copper: { top: '#e88a4a', side: '#a85428', under: '#6a3418', trim: '#ffd0a0', pattern: 'metal' },
      glass: { top: '#d86a7a', side: '#8ab8c8', under: '#4a6a78', trim: '#e8f8ff', wall: '#9accd8', pattern: 'stone' },
      cellar: { top: '#8a6a52', side: '#5a4034', under: '#33221c', trim: '#c89a70', wall: '#76553f', pattern: 'brick' }
    },
    pieces: docked(pieces),
    flags: ['pantry'],
    switches: [sw('pantry', 'plate', -23.4, 8, -.4, 'hold', { need: 1 })],
    volumes: [],
    start: [-31, 0, 31.8], exit: [27, 16, -17],
    portals: { in: { x: -31, y: 0, z: 35, yaw: PI }, out: { x: 27, y: 16, z: -19.6, yaw: 0 } },
    sites: {
      a: site(0, 0, 26, 18, 14), b: site(26, 8, 2, 16, 20), c: site(-2, 16, -20, 20, 14), top: site(-30, 24, -22, 10, 10),
      lm: site(-2, 16, -25.4, 6, 2), hide: site(30, -6, 34, 8, 8), npc: site(-27.4, 0, 28.6), s0: site(8.6, 0, 24), s1: site(24, 8, 11)
    },
    graph: 'a > b|c > top',
    gates: [gate('g1', 10.2, .2, 23.7, 1.82, ['a']), gate('g2', -14, 16, -26, -.79, ['b', 'c'], { any: true })],
    zones: [{ x: -2, y: 16, z: -24.5, r: 4.5, pitch: .34, dist: 8.5 }],          // look up at the pot's face
    checkpoints: [[-31, 0, 31], [0, 0, 26], [26, 8, 2], [-2, 16, -18], [-26, 8, 4], [26, 16, -16], [30, -6, 34]],
    secrets: [[-2, 16, -30.5], [-33, 8, 1.4], [-15.5, 8, 11.5]],
    chests: [[-11, 0, 20.6], [31.5, -6, 36.4], [29, 0, -3], [-26, 8, -.4]],
    find: { id: 'flour_tin', name: 'The Flour Tin', at: [-17.6, 0, 21.4], r: 2, v: 'POSE', p: { at: { x: -17.6, y: 0, z: 21.4 }, seq: [2, 1], label: 'Match the painted faces' } },
    props: ['stacked plates', 'rolling pin log', 'salt and pepper towers', 'hanging ladle pans', 'walk-in jam jar'],
    mechanic: { id: 'kettle_vents', family: 'timed launch' },
    art
  });
})();

/* ================================================================================================
   12. THE CLOUD PASTURES: cloud shelves wound round one enormous sleeping sky-cow
   ================================================================================================ */
const sky_pastures = (() => {
  const puffy = (x, y, z, r = 1.35) => disc(x, y, z, r, { id: `puff${x}_${z}`, skin: 'puff', look: 'cloud', open: true, sink: { rate: .7, max: 1.6, back: 1.1 } });
  const shelf = (x, y, z, w, d, skin, o) => deck(x, y, z, w, d, { skin, look: 'cloud', hold: 'cloud', ...o });
  const cushion = (x, y, z, w, d, r, skin, o) => rounded(x, y, z, w, d, r, { skin, look: 'cloud', hold: 'none', ...o }).map((p, i) => i ? p : { ...p, hold: o?.hold ?? 'cloud' });
  const pieces = [
    ...cushion(-34, 6, 30, 10, 10, 2.6, 'grass'),                                 // S stile
    ...cushion(-18, 0, 6, 16, 14, 3.4, 'parched'),                                // A parched shelf
    ...cushion(8, 8, 18, 14, 16, 4.6, 'hide', { hold: 'none' }),                  // B on the cow's rump
    ...cushion(6, 16, -14, 18, 14, 5.4, 'hide', { hold: 'none' }),                // C on the cow's shoulders
    ...cushion(31, 24, -28, 10, 10, 3, 'sunny'),                                  // T rainbow head
    ...cushion(-24, 10, -26, 14, 12, 3.2, 'grass'),                               // R lamb ledge
    ...cushion(22, 16, 8, 10, 10, 3, 'sunny'),                                    // X weathervane
    room(28, -4, 16, 9, 9, 'wne', { skin: 'rain', roof: 'cave' }),
    shelf(34.5, -4, 16, 4, 4, 'path', { hold: 'none' }),               // H rain pocket
    stairs([[-33, 6, 25], [-33, 3, 16], [-25.5, 0, 9]], { skin: 'path', w: 3.4 }),   // S-A
    stairs([[-12, 0, 13], [-10, 4, 23], [1, 8, 22]], { skin: 'path' }),            // A-B
    ramp([3.6, 8, 10], [8.4, 16, -7], 3.4, { skin: 'hide' }),                       // B-C up her side
    stairs([[-20, 0, -1], [-24, 10, -20]], { skin: 'path' }),                   // A-R
    bridge([-17, 10, -24], [-3, 16, -18], { sag: .2, skin: 'rainbow', w: 3 }),  // R-C
    stairs([[15, 16, -18], [23, 20, -15], [28, 24, -23]], { skin: 'gold', when: { flag: 'sun', on: true } }),   // C-T, a rainbow
    lift(-20, 10, -34, 4, 4, [51, 14, -1], { skin: 'puff', mode: 'call', speed: 8, when: 'sun' }),             // R-T cloud ferry
    stairs([[30, 24, -23], [34, 20, -11], [25.5, 16, 3]], { skin: 'path' }),  // T-X
    bridge([17, 16, 9], [12, 16, -7], { sag: .25, skin: 'wool' }),              // X-C
    stairs([[15, 8, 22], [31, 2, 30], [34.5, -4, 18]], { skin: 'path' }),   // B-H
    lift(29, -4, 9, 4, 5, [0, 20, 0], { skin: 'puff', mode: 'call' }),          // H-X
    zip([-1.4, 16, -9.6], [-13, 0, 3], { shortcut: true }),                         // C-A, the slide down
    zip([22, 16, 12], [-33, 6, 29], { shortcut: true }),                        // and the long slide home
    { k: 'deck', id: 'raft', x: -36.5, y: 6, z: 23, w: 4, d: 4, skin: 'puff', look: 'cloud', route: { pts: [[-36.5, 6, 23], [-38, 8, 1], [-22, 10, -18]], period: 26, stops: 3, loop: false } },   // S-R

    // under her belly: stepping clouds that sink
    puffy(-7.2, 0, 0), puffy(-3.6, 0, -1.6), shelf(2, 0, -2, 5.4, 5, 'sunny', { hold: 'none', open: true }), puffy(7, 0, -1.4), puffy(10.8, 0, 0), puffy(14.4, 0, 2),
    shelf(18, 0, 5, 4.4, 4.4, 'path', { hold: 'none', open: true }),
    shelf(-9.6, 0, 0, 2.4, 3, 'path', { hold: 'none', open: true }), shelf(7.6, 8, 26.6, 3, 2.4, 'path', { hold: 'none', open: true }),   // where the hopping starts
    stairs([[18, 0, 7], [19, -2, 12], [23.5, -4, 16]], { skin: 'path' }),
    // the haystack pocket, only by hopping
    puffy(5.6, 8, 28), puffy(2, 8, 30), shelf(-2.4, 8, 31, 4.6, 4.6, 'straw', { hold: 'none', open: true }),
    // behind her head
    bridge([12, 16, -20.6], [20, 16, -31], { sag: .2, skin: 'wool' }), shelf(22.6, 16, -32.5, 5.6, 5, 'grass', { hold: 'none' }),
    // the lambs' den, held shut until someone stands on the bell
    { k: 'room', x: -28, y: 10, z: -28.5, w: 5.4, d: 5.4, h: 3.6, roof: 'dome', skin: 'rain', doors: [{ side: 's', w: 2.4, h: 2.8, when: { flag: 'baa' } }] },

    hid(-38.4, 6, 26, 1.2, 1.4, 1.2), hid(-25, 0, -.2, 1.6, 2, 1.6), hid(-25, 0, 12.2, 1.6, 2, 1.6), hid(-29.8, 10, -21.4, 1.8, 2.2, 1.8), hid(34.6, 24, -31.6, 1.4, 3, 1.4), hid(-25.2, 0, 6, 1.2, 4, 1.2)      // the dead tree
  ];

  function art(a) {
    const W = '#f8f4ee', K = '#443a54', P = '#f2a0b4', S = '#d8cee0', HORN = '#e8cc90';
    // black patches as big as rooms, the same ones on her sides and on the floors you walk
    const spots = [[-4, 12, -19, 5.8], [16, 9, -14, 5], [4, 14, -3, 4.4], [-2, 7, -4, 3.6], [15, 5, 17, 5.2], [3, 7, 26, 4.8], [13, 14, -23, 4.6], [2, 6, 13, 3.4], [-3, 9, 8, 3.2], [11, 8, 13, 2.6], [1, 15.5, -18, 3.4], [12, 16, -9, 2.8]];
    const patch = (x, y, z) => spots.some(([px, py, pz, r]) => Math.hypot(x - px, (y - py) * 1.1, z - pz) < r + Math.sin(x * 1.7 + z * .9) * .7 + Math.sin(y * 2.1 - z * 1.3) * .5);
    // HER BODY: one long round cow from shoulders to rump. [z, centre x, half width, top, bottom]
    const ramp = z => 15.1 - 8 * (z + 7) / 17;
    const prof = [[-25, 6, 7, 12, 7.5], [-22, 6, 11, 15.3, 5.2], [-8, 6, 11, 15.3, 4.8], [-6, 6, 10, ramp(-6), 4.8], [8, 7, 9, ramp(8), 4.8], [11.5, 8, 7.4, 7.3, 2.6], [24, 8, 7.4, 7.3, 2.2], [27, 8, 6, 6.6, 3], [29, 8, 3.6, 5.4, 4]];
    const at = z => { if (z < prof[0][0] || z > prof[prof.length - 1][0]) return null; let i = 0; while (z > prof[i + 1][0]) i++; const p = prof[i], q = prof[i + 1], u = (z - p[0]) / (q[0] - p[0]); return p.map((v, k) => v + (q[k] - v) * u); };
    const body = (x, z) => { const p = at(z); if (!p) return null; const [, cx, hw, top, bot] = p, u = Math.abs(x - cx) / hw; if (u >= 1) return null; const f = Math.pow(1 - u * u * u, .5), ym = (top + bot) / 2; return [ym - (ym - bot) * f, ym + (top - ym) * Math.min(1, f * 1.18)]; };
    voxels(a, -4.7, 17, -24.4, 29, 1.85, body, (x, y, z) => patch(x, y, z) ? K : y < 5.6 && z < 10 ? S : W, 'snow');
    // her udder under the hind end, and four thick legs down into the cloud with dark hooves
    a.box(8, .7, 19, 6, 3, 6, P, 'cloth'); a.box(8, 1.4, 19, 7, 1.6, 4.6, P, 'cloth'); for (const [x, z] of [[6, 17], [10, 17], [6, 21], [10, 21]]) a.box(x, -1.3, z, .9, 1.6, .9, '#d87c94', 'cloth');
    for (const [x, z, top] of [[-1.6, -20, 7], [13.6, -20, 7], [3, 24.6, 4], [13, 24.6, 4]]) {
      a.box(x, (top - 9) / 2, z, 3.8, top + 9, 3.8, W, 'snow'); a.box(x, -4, z + .3, 4.3, 2.2, 4.3, x < 8 ? K : W, x < 8 ? 'fur' : 'snow');
      a.box(x, -10, z, 4.6, 2.2, 4.8, '#2e2638', 'stone'); a.box(x, -10.4, z + 2.45, .3, 1.4, .1, '#6a5a78');
      cloud(a, x, -11, z, 3.6, '#c8a0d4', '#f4d4ec');
    }
    // the tail: up off her rump, over in a curl, a great black tuft
    for (const [p, q] of [[[8, 5.6, 28.6], [6, 6, 32]], [[6, 6, 32], [1, 9, 33]], [[1, 9, 33], [-1.6, 13, 31.6]]]) beam(a, p, q, .9, W, 'snow');
    blob(a, -2.2, 14.2, 31, 1.7, K, 'fur', .5); blob(a, -2.8, 15.8, 30.4, 1, K, 'fur', 1);
    // a scruff of mane along her shoulders, behind the floor
    for (let i = 0; i < 11; i++) { const x = -1.2 + i * 1.45, h = 1 + (i % 3) * .45, c = i % 4 ? '#5a4c66' : K; a.box(x, 14.6 + h / 2, -22.4, 1.7, h, 1.2, c, 'fur', 0, i * .5, (i % 3 - 1) * .2); a.box(x + .3, 14.8 + h, -22.4, .9, .9, .8, c, 'fur', 0, i, .7); }
    // HER HEAD, asleep beside the parched shelf and turned to face you as you climb in: skull, huge pink muzzle,
    // ears, horns, lashes and a bell you could live in. It rests on a pillow of cloud.
    const HX = -10.4, HY = 3, HZ = -11.6;
    for (const [p, q, t] of [[[3, 10, -15], [-5, 6, -15], 7], [[-4, 6, -15], [-9, 4, -13], 6.2]]) beam(a, p, q, t, W, 'snow');
    const skull = (x, z) => { const u = Math.abs(x - HX) / 6.2, v = Math.abs(z - HZ) / 5.4, r = u * u * u + v * v * v; if (r >= 1) return null; const f = Math.pow(1 - r, .4); return [HY - 5.4 * f, HY + 5.8 * f]; };
    voxels(a, HX - 5.9, HX + 6, HZ - 4.9, HZ + 5, 1.4, skull, (x, y, z) => Math.hypot(x - HX - 5, y - HY - 5, z - HZ - 1) < 3.8 || Math.hypot(x - HX + 4.4, y - HY - 4, z - HZ + 3) < 3.2 ? K : W, 'snow');
    const F = HZ + 5.4;    // the front of her face
    for (const [w, h, d] of [[8.6, 4.2, 3.4], [7.2, 5.4, 3.2], [9.6, 2.8, 3]]) a.box(HX, HY - 2.8, F, w, h, d, P, 'cloth');
    for (const s of [-1, 1]) {
      // small slanted nostrils, high and wide, so the muzzle never reads as a second face
      a.box(HX + s * 3, HY - 1.5, F + 1.75, .6, 1.1, .3, '#b85a78', 'plain', 0, 0, s * .7);
      // eyes shut in two long happy curves, heavy lashes under them
      const ex = HX + s * 2.8;
      for (const [dx, dy, r] of [[-1.15, .55, -.65], [-.42, .08, -.18], [.42, .08, .18], [1.15, .55, .65]]) a.box(ex + dx, HY + 2.2 + dy, F + .55, .95, .4, .6, '#2e2440', 'plain', 0, 0, r);
      for (const dx of [-.75, 0, .75]) a.box(ex + dx * 1.2, HY + 1.6 + Math.abs(dx) * .35, F + .6, .2, .6, .4, '#2e2440', 'plain', 0, 0, dx * .5);
      a.box(HX + s * 4.7, HY + .3, F + .1, 1.7, 1, .4, '#f4a8b8');
      a.box(HX + s * 7.2, HY + 2.6, HZ, 3.8, 2.6, 1.8, s > 0 ? K : W, 'snow', 0, 0, s * -.3); a.box(HX + s * 8.9, HY + 1.9, HZ, 1.8, 1.6, 1.5, s > 0 ? K : W, 'snow', 0, 0, s * -.45); a.box(HX + s * 7.3, HY + 2.4, HZ + 1, 2.9, 1.4, .3, P, 'cloth', 0, 0, s * -.3);
      a.box(HX + s * 4, HY + 5.9, HZ - .4, 2.6, 1.3, 1.3, HORN, 'bone', 0, 0, s * .5); a.box(HX + s * 5.4, HY + 7.3, HZ - .4, 1.1, 2, 1.1, HORN, 'bone', 0, 0, s * -.2); a.box(HX + s * 5.2, HY + 8.6, HZ - .4, .66, 1, .66, '#fff2cc', 'bone');
    }
    for (let i = 0; i < 5; i++) a.box(HX - 1.7 + i * .85, HY + 6 + (i % 2) * .5, HZ + 2, .75, 1.4, .75, K, 'fur', .3, i, (i - 2) * .2);
    for (const [dx, dy, r] of [[-1.9, .3, -.5], [0, 0, 0], [1.9, .3, .5]]) a.box(HX + dx, HY - 4.3 + dy, F + 1.72, 2, .3, .2, '#a84a68', 'plain', 0, 0, r);
    a.box(HX, HY - 6, HZ + 2.6, 8.4, 1, 3.4, '#c8404e', 'cloth'); a.box(HX, HY - 7.6, F - .2, 2.6, 2.4, 2, '#f0c040', 'metal'); a.box(HX, HY - 9, F - .2, 3.4, .7, 2.6, '#d8a828', 'metal'); a.box(HX, HY - 9.7, F - .2, .7, .7, .7, '#7a5a18', 'metal');
    cloud(a, HX, HY - 8.4, HZ - 1, 6, '#c8a0d4', '#f8dcec');
    // a snore bubble swelling at her nose, and Z after Z
    const bubble = a.group(HX + 3.8, HY - 1.6, F + 3, (b, l) => { l.box(0, 0, 0, 1, .7, .7, '#cfeeff'); l.box(0, 0, 0, .7, 1, .7, '#cfeeff'); l.box(0, 0, 0, .7, .7, 1, '#e8f8ff'); l.box(-.22, .26, .5, .2, .2, .06, '#ffffff'); });
    a.anim((dt, t) => { const q = (t * .28) % 1; bubble.scale.setScalar(.35 + Math.sin(q * PI) * 1.8); bubble.position.x = HX + 3.6 + q * .9; });
    const zs = a.group(HX - 7, HY + 8, HZ, (b, l) => { for (let k = 0; k < 3; k++) { const q = .7 + k * .35, x = -k * 1.3, y = k * 1.4; l.box(x, y + q / 2, 0, q, .18, .12, '#ffffff'); l.box(x, y - q / 2, 0, q, .18, .12, '#ffffff'); l.box(x, y, 0, .18, q * 1.25, .12, '#ffffff', 'plain', 0, 0, -.72); } });
    a.anim((dt, t) => { const q = (t * .25) % 1; zs.position.set(HX - 7 - q * 2, HY + 7 + q * 4, HZ + 2); zs.scale.setScalar(.6 + q * .6); });
    // the same patches on the floors you walk, and soft tufts of hide round their rims
    for (const [x0, x1, y, z0, z1, rr] of [[1, 15, 8, 10, 26, 4.6], [-3, 15, 16, -21, -7, 5.4]]) {
      const inside = (x, z) => { const dx = Math.max(x0 + rr - x, 0, x - x1 + rr), dz = Math.max(z0 + rr - z, 0, z - z1 + rr); return Math.hypot(dx, dz) < rr - .45 && x > x0 + .4 && x < x1 - .4 && z > z0 + .4 && z < z1 - .4; };
      for (let x = x0 + .5; x < x1; x += 1) for (let z = z0 + .5; z < z1; z += 1) if (inside(x, z) && patch(x, y - 1.2, z)) paint(a, x, y + ((x * 7 + z * 3) % 1) * .004, z, 1.02, 1.02, '#544866', 0, 'fur');
    }
    // the whorls every cow has in the middle of her back and rump
    for (const [cx, y, cz, c] of [[6, 16, -14, '#e0b8c8'], [8, 8, 18, '#c8b4d8']]) for (let k = 0; k < 46; k++) { const q = k * .42, r = .35 + k * .062; paint(a, cx + Math.sin(q) * r, y + .02 + (k % 3) * .002, cz + Math.cos(q) * r, .55, .18, c, q); }
    // the rain pocket is a sulking little storm cloud with a door in it
    cloud(a, 27.4, 1.3, 15.6, 3, '#6a70ac', '#9aa4d8'); for (const [x, z] of [[24.4, 12.2], [31, 12.4], [26, 21]]) a.drip(x, -.2, z, ['#8ad8ff', '#ffffff']);
    // her brand, a little rain cloud, painted on the rump
    for (const [dx, dz, w, d] of [[0, 0, 2.6, .9], [-.4, -.6, 1.2, .9], [.7, -.5, .9, .8]]) paint(a, 5 + dx, 8.012, 22 + dz, w, d, '#7ab8f0'); for (const dx of [-.8, 0, .8]) paint(a, 5 + dx, 8.012, 23, .2, .7, '#7ab8f0', .4);
    // the rainbow under the rainbow bridge, and a faint one where the sun would draw the next
    const hues = ['#ff6a7a', '#ffb04a', '#ffe85a', '#7ae07a', '#6ac8ff', '#b08aff'];
    hues.forEach((c, i) => { const s = (i - 2.5) * .46; a.glow(-10 + s * -.39, 12.35 - (Math.abs(i - 2.5) * .02), -21 + s * .92, 15.2, .1, .42, c, 0, .4, .37); });
    for (let k = 0; k < 11; k++) { const u = k / 10, x = k < 6 ? 15 + k * 1.45 : 23 + (k - 6) * 1.1, z = k < 6 ? -18 + k * .55 : -15 - (k - 6) * 1.8; a.glow(x, 15.2 + u * 8, z + 1.9, .34, .34, .34, hues[k % 6], k, k, 0); }
    // the sun gong's frame stands behind the switch
    for (const x of [10.2, 13]) a.box(x, 17.8, -21.4, .34, 3.6, .34, '#8a5a32', 'wood'); a.box(11.6, 19.6, -21.4, 3.2, .34, .44, '#8a5a32', 'wood'); a.glow(11.6, 21.2, -21.4, 2.2, 2.2, .3, '#ffd23a', 0, 0, .785); a.glow(11.6, 21.2, -21.38, 2.2, 2.2, .28, '#ffb02a'); a.box(11.6, 18.6, -21.3, .12, 1.6, .12, '#c8a878', 'cloth'); a.box(11.6, 17.6, -21.3, 1.5, 1.5, .2, '#e8b82a', 'metal', 0, 0, .785);

    // the stile and the gate clouds
    for (let i = 0; i < 5; i++) { a.box(-38.6, 6.6, 27 + i * 2, .26, 1.3, .26, '#8a5a32', 'wood'); }
    for (const y of [6.6, 7.1]) a.box(-38.6, y, 31, .14, .16, 8.4, '#a8743c', 'wood');
    a.box(-38.4, 6.7, 26, 1.1, 1.4, 1.1, '#c89a5a', 'wood');
    // the parched shelf: cracks, dead tufts, a dry trough; puffs and churns
    for (let i = 0; i < 18; i++) { const x = -26 + a.R() * 16, z = a.R() < .5 ? -.6 + a.R() * .5 : 12.4 + a.R() * .5; a.box(x, .3, z, .14, .6 + a.R() * .5, .14, '#b89a52', 'leaf', a.rr(-.4, .4), a.R(), a.rr(-.4, .4)); }
    drum(a, -25.2, 0, 3.4, 6, .5, '#8a6a52', 'bark');
    for (const [p, q, t] of [[[-25.2, 3, 6], [-27.2, 5.6, 5], .42], [[-25.2, 3.2, 6], [-23.8, 6.4, 7], .36], [[-26.6, 5, 5.3], [-26.8, 7.2, 3.8], .22], [[-24.2, 5.6, 6.7], [-22.4, 6.6, 7.8], .2], [[-25.2, 3.4, 6], [-25.6, 6.8, 6.6], .26]]) beam(a, p, q, t, '#7a5c48', 'bark');
    for (let k = 0; k < 22; k++) { const q = k / 22 * TAU; paint(a, -15.4 + Math.sin(q) * 2.6, .004, 3.6 + Math.cos(q) * 1.9, .9, .3, '#e8d4b0', q); }
    paint(a, -15.4, .002, 3.6, 3.6, 2.6, '#a87c4a', .2);
    for (const z of [-.2, 12.2]) { drum(a, -25, 0, 1.6, z, .7, '#c8ccd8', 'metal'); drum(a, -25, 1.6, 2, z, .42, '#a8a8b8', 'metal'); a.box(-25, 2.1, z, .8, .14, .8, '#c8ccd8', 'metal'); }
    // hay bales and pennants on the floors' outer rims (outside the clear middle)
    for (const [x, y, z] of [[-24, 6, 36.6], [33.6, 15.2, 12.6]]) cloud(a, x, y - 2, z, 1.4, '#c8a0d4', '#f4e0f4');
    for (const [x, y, z, c] of [[2.6, 8, 24.6, '#ff8ab0'], [13.4, 8, 11.6, '#ffd23a'], [-1.4, 16, -19.4, '#6ac8ff'], [14, 16, -12, '#ff8ab0']]) { a.box(x + (x < 8 ? -1.9 : 1.9), y + .4, z, .18, 3.4, .18, '#8a5a32', 'wood'); a.box(x + (x < 8 ? -2.4 : 2.4), y + 1.7, z, .9, .6, .08, c, 'cloth'); }
    // bell-wether crook and hay on the lamb ledge
    drum(a, -29.8, 10, 11.8, -21.4, .9, '#e8c058', 'sand'); drum(a, -29.8, 11.8, 12.3, -21.4, .6, '#d8ac40', 'sand');
    a.box(-31.2, 12, -22, .18, 4, .18, '#8a5a32', 'wood'); a.box(-30.8, 14, -22, .9, .18, .18, '#8a5a32', 'wood'); a.box(-30.4, 13.5, -22, .5, .5, .5, '#e8b83a', 'metal');
    for (const [x, y, z] of [[-22, 10, -31.4], [-19, 10, -30.8], [-30.4, 10, -30.6], [-4, 8, 29.6], [-.6, 8, 32.8]]) { blob(a, x, y + .5, z, .55, W, 'snow'); a.box(x + .5, y + .8, z + .3, .4, .4, .4, K, 'fur'); }
    a.box(-3.8, 8.7, 32.6, 2, 1.4, 1.4, '#e8c058', 'sand', 0, .4, 0); a.box(-3.6, 9.6, 32.6, 1.4, .7, 1, '#d8ac40', 'sand', 0, .7, 0);
    // dew prisms
    for (const [x, y, z] of [[-27, 1.4, 6], [-9.2, 1.4, 12.6], [-22, 11.6, -18.4]]) { a.glow(x, y, z, .34, 1.1, .34, '#bff4ff', 0, .785, 0); a.glow(x, y, z, .5, .5, .5, '#ffffff', .785, 0, .785); a.box(x, y - 1, z, .14, .9, .14, '#8a7ab0', 'metal'); a.sparkle(x, y, z, .7, ['#bff4ff', '#ffffff'], .8, .3); }
    // the weathervane
    drum(a, 27.8, -2, 19.4, 13.6, .18, '#8a5a32', 'wood');
    a.box(27.8, 20, 13.6, 2.6, .16, .16, '#3a3448', 'metal', 0, .4, 0); a.box(29, 20, 13.1, .5, .6, .2, '#3a3448', 'metal', 0, .4, .785); a.box(26.8, 20.6, 14, 1.2, .9, .2, '#e8483a', 'metal', 0, .4, 0); a.box(26.4, 21.2, 14.2, .4, .6, .2, '#e8483a', 'metal', 0, .4, 0);
    // the windmill post on the rainbow head
    drum(a, 34.6, 24, 27, -31.6, .7, '#f4ecd8', 'wood'); a.box(34.6, 27.4, -31.6, 1.6, .8, 1.6, '#c8603a', 'roof', 0, .785, 0);
    const sails = a.group(34.6, 26.6, -30.8, b => { for (let k = 0; k < 4; k++) b.box(Math.sin(k * PI / 2) * 1.2, Math.cos(k * PI / 2) * 1.2, 0, .5, 2, .1, k % 2 ? '#ff8ab0' : '#ffd23a', 'cloth', 0, 0, -k * PI / 2); });
    a.anim((dt, t) => { sails.rotation.z = t * 1.1; });
    // the rain pocket: a puddle and drips
    paint(a, 30, -4, 18.4, 2.6, 2, '#6ac8ff', .3); for (const [x, z] of [[29, 18.6], [31, 17.6], [26, 19]]) a.drip(x, -.4, z, ['#8ad8ff', '#ffffff']);
    // flowers on the grassy places
    for (const [cx, y, cz, rx, rz] of [[-34, 6, 30, 4.4, 4.4], [-24, 10, -26, 6, 5], [31, 24, -28, 4, 4], [22, 16, 8, 4.2, 4.2]]) for (let i = 0; i < 12; i++) { const x = cx + a.rr(-rx, rx), z = cz + a.rr(-rz, rz); paint(a, x, y, z, .22, .22, a.pick(['#ffd23a', '#ff8ab0', '#ffffff', '#b08aff']), .785); }
    // the sky around: banks of cloud at every height, and a far moon-pale sun
    for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; cloud(a, Math.sin(q) * a.rr(54, 62), a.rr(-10, 26), Math.cos(q) * a.rr(54, 62), a.rr(2, 4.5), '#d8b0e0', '#ffe8f0'); }
    for (const [x, y, z, s] of [[-18, -5.6, 6, 4], [-34, -.6, 30, 2.6], [-24, 3.4, -26, 3.4], [31, 17, -28, 2.6], [22, 9, 4, 2], [8, 1, 20, 3], [6, -9, -10, 5], [-2, -9, 14, 4]]) cloud(a, x, y, z, s, '#c8a8e0', '#f4e0f4');
  }

  return finish({
    id: 'sky_pastures', name: 'The Cloud Pastures', line: 'Step soft. She is full of rain.', cast: 'sleeper',
    theme: { sky: ['#4a55c4', '#ffc4cc'], fog: [52, 150], sun: '#fff0d8', light: [.94, .86, .98], air: ['#ffffff', '#ffd0e8'], abyss: { type: 'cloud', colors: ['#8a78c4', '#d8a4d0', '#ffdce8'] } },
    floorY: -14,
    palette: { top: '#e4def4', side: '#b4a4dc', under: '#8a78bc', trim: '#ffffff', pattern: 'snow' },
    skins: {
      grass: { top: '#8acc72', side: '#b4a4dc', under: '#8a78bc', trim: '#ffffff', pattern: 'leaf' },
      sunny: { top: '#b4dc7a', side: '#c4b0e4', under: '#9484c4', trim: '#fff6d8', pattern: 'leaf' },
      parched: { top: '#c89c62', side: '#a890c4', under: '#7a66a4', trim: '#f0dcc0', pattern: 'crack' },
      hide: { top: '#fffaf4', side: '#e8e0ea', under: '#b8a8c8', trim: '#f0e6ee', pattern: 'snow' },
      straw: { top: '#e4bc50', side: '#b4a4dc', under: '#8a78bc', trim: '#ffe8a0', pattern: 'sand' },
      path: { top: '#d8d0f0', side: '#a896d4', under: '#7a68ac', trim: '#fff0c8', pattern: 'snow' },
      puff: { top: '#f8f4ff', side: '#d8ccf0', under: '#b0a0d8', trim: '#ffffff', pattern: 'snow' },
      wool: { top: '#f4e4cc', side: '#c8a880', under: '#8a6a4a', trim: '#ffffff', pattern: 'cloth' },
      rainbow: { top: '#ff8aa0', side: '#8a78e0', under: '#5ac8c8', trim: '#ffe85a', pattern: 'cloth' },
      gold: { top: '#ffd870', side: '#ff8aa0', under: '#8a78e0', trim: '#ffffff', pattern: 'cloth' },
      rain: { top: '#8aa0d8', side: '#8890c8', under: '#5a5e98', trim: '#d8ecff', wall: '#9098d0', pattern: 'snow' }
    },
    pieces: docked(pieces),
    flags: ['sun', 'baa'],
    switches: [sw('sun', 'bell', 11.6, 16, -19.6, 'once'), sw('baa', 'plate', -19.4, 10, -22.4, 'hold', { need: 1 })],
    volumes: [],
    start: [-35.6, 6, 31], exit: [21.2, 16, 6.8],
    portals: { in: { x: -35.6, y: 6, z: 33.6, yaw: PI }, out: { x: 21.2, y: 16, z: 4.2, yaw: 0 } },
    sites: {
      a: site(-18, 0, 6, 16, 14), b: site(8, 8, 18, 14, 16), c: site(6, 16, -14, 18, 14), top: site(31, 24, -28, 10, 10),
      lm: site(13, 16, -9.5, 3, 3), hide: site(28, -4, 16, 9, 9), npc: site(-31.4, 6, 27.6), s0: site(-17.4, 10, -24.2), s1: site(-2.6, 16, -17.8)
    },
    graph: 'a > b+c > top',
    gates: [gate('g1', -11.6, .7, 15, .2, ['a']), gate('g2', 13.6, 16, -18, 1.23, ['b', 'c'])],
    zones: [],
    checkpoints: [[-35, 6, 30], [-18, 0, 6], [8, 8, 18], [6, 16, -14], [-24, 10, -24], [31, 24, -28], [22, 16, 9], [28, -4, 16]],
    secrets: [[22.6, 16, -32.5], [-2.4, 8, 31], [-28, 10, -28.5]],
    chests: [[2, 0, -3.6], [30.6, -4, 13.6], [34, 24, -25], [-28, 10, -23]],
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
    id: 'shadow_roofs', name: 'The Lamplit Roofs', line: 'Every shadow here is filed somewhere.', cast: 'railway',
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
    gates: [gate('g1', 28.1, 10.2, 16.8, PI, ['a', 'b']), gate('g2', 15, 16, -23.2, PI, ['c']), gate('g3', -30.8, 13, -9.2, -2.8, ['c'])],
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
    planet('earth', [[-8, 8, 2.8], [-10, 12, -6], [-7, 16, -15], [-6, 18, -18]], 24, 0, 'earth'),   // O-C
    { k: 'disc', id: 'jove', x: 0, y: 10, z: 26, r: 2.5, skin: 'jove', thick: .5, orbit: { cx: 0, cz: 6, r: 20, period: 52, phase: 8 } },
    bridge([-23.8, 4, 8.1], [-22, 4, -11], { sag: 0, skin: 'arm', w: 2.6 }),        // A-C: an arm, then the spiral
    helix(-22, -16, 5, 4, 18, 0, -3.5 * PI, { skin: 'brass', look: 'stairs' }),
    bridge([-17, 18, -16], [-8.3, 18, -25.2], { sag: 0, skin: 'arm', w: 2.6 }),
    stairs([[26, 10, 7.8], [28, 13, -6], [22, 16, -18], [7.7, 18, -23.8]]),           // B-C
    stairs([[5.4, 18, -19.9], [15.4, 22, -18], [13, 26, -6.4], [4.2, 26, -7.4]]),                          // C-T
    lift(7.6, 8, 4, 4, 4, [0, 18, -7], { skin: 'arm' }),                          // O-T
    bridge([-8.6, 18, -30], [-27, 14, -28], { sag: .2, skin: 'arm' }),            // C-X
    bridge([-33, 14, -23], [-36, 9, -9], { sag: .2, skin: 'arm' }), gear(-36, 9, -7, 4.6, 4.6), bridge([-35, 9, -5], [-30, 4, 8.4], { sag: .2, skin: 'arm' }),   // X-A
    stairs([[31, 10, 9], [37, 3, -8], [33, -4, -23.5]]),                        // B-H
    lift(25, -4, -28, 5, 5, [-13.5, 22, 0], { skin: 'arm', mode: 'call' }),     // H-C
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
    id: 'game_orrery', name: 'The Brass Orrery', line: 'It has been one minute to for years.', cast: 'moon',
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
    gates: [gate('g1', 26.2, 10.3, 7.8, 3.0, ['a', 'b']), gate('g2', 7.85, 19.2, -19.45, 1.38, ['c']), gate('g3', 4.9, 26, -4, PI / 2, ['c'])],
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
   42. THE WALKING MOUNTAIN: up a walking giant, knee to horn
   ================================================================================================ */
const titanwalk = (() => {
  const tilt = (x, y, z, w, d, phase) => deck(x, y, z, w, d, { skin: 'saddle', tilt: { by: 'time', period: 7, max: .15, axis: 'x', phase } });
  const sway = { amp: .55, period: 7 };
  const land = (x, y, z, w, d, skin = 'moss', o) => deck(x, y, z, w, d, { skin, ...o });
  const pieces = [
    land(-27, 0, 32, 10, 10, 'rock'),                                           // S knee ledge
    ...rounded(-24, 6, 6, 16, 16, 4.5, { skin: 'moss' }),                          // A hip meadow
    land(14, 14, 14, 18, 14, 'village'),                                        // B shoulder village
    ...rounded(3, 22, -18, 18, 16, 2, { skin: 'frost' }),                          // C other shoulder, above the frost line
    ...rounded(23, 32, -32, 10, 10, 2.5, { skin: 'crown' }),                       // T head crown
    ...rounded(34, 18, -6, 12, 14, 3.5, { skin: 'rock' }),                         // R goat ridge
    land(-37, 4, 36, 10, 10, 'saddle'),                                         // X tail rope
    room(-30, 14, -30, 9, 9, 'se', { skin: 'ear', roof: 'cave' }),              // H ear cave
    stairs([[-27, 0, 27], [-31, 3, 20], [-25, 6, 14]], { skin: 'rock' }),        // S-A
    ladder(-32, 33, 0, 4, PI / 2, { style: 'rope' }),                           // S-X
    bridge([-32, 4, 40], [-8, 4, 35], { sag: .5, skin: 'rope', sway }),          // X-B: beard rope, stone stair, rope
    helix(-8, 30, 5, 4, 14, 0, 2.5 * PI, { skin: 'rock', look: 'stairs' }),
    bridge([-3, 14, 30], [8, 14, 21], { sag: .3, skin: 'rope' }),
    stairs([[-16, 6, 8], [-7, 10, 4]], { skin: 'rock' }), tilt(-4.5, 10, 4, 5, 5, 0), stairs([[-2, 10, 5], [5, 14, 12]], { skin: 'rock' }),   // A-B
    bridge([-18, 6, -2], [-11.5, 6, -8], { sag: .2, skin: 'rope' }),            // A-C round the spine stone
    helix(-11.5, -13, 5, 6, 22, 0, -3.5 * PI, { skin: 'rock', look: 'stairs' }),
    bridge([18, 14, 7], [11, 22, -10], { sag: .4, skin: 'rope', sway }),         // B-C
    stairs([[-28, 6, -2], [-34, 10, -13], [-30, 14, -25.5]], { skin: 'rock' }), // A-H
    stairs([[-25.5, 14, -30], [-15, 18, -27], [-6, 22, -23]], { skin: 'rock' }),   // H-C
    stairs([[23, 14, 18], [28.7, 16, 13]], { skin: 'village' }), tilt(31.2, 16, 12.4, 5, 5, 3.5), stairs([[31.6, 16, 10], [32, 18, 1]], { skin: 'village' }),   // B-R
    bridge([28, 18, -10], [12, 22, -15], { sag: .4, skin: 'rope', sway: { amp: .5, period: 7, phase: 3.5 } }),   // R-C
    stairs([[36, 18, -13], [40, 23, -24], [36, 28, -37], [28, 32, -32]], { skin: 'rock' }),   // R-T
    helix(12, -31, 4.5, 22, 32, 0, 2.5 * PI, { skin: 'horn', look: 'stairs' }), // C-T, round the little horn
    deck(17.8, 32, -31, 1.8, 3.6, { skin: 'crown', thick: .4 }),                  // the step from the little horn
    zip([24.4, 32, -27.7], [19, 14, 9], { shortcut: true }),                        // T-B
    zip([21, 32, -27.7], [-30.4, 0, 29], { shortcut: true, speed: 14 }),        // the long slide home
    // behind the crown
    bridge([23, 32, -37], [23, 32, -40], { sag: 0, skin: 'rope', w: 2.6 }), land(23, 32, -42.2, 5, 4.6, 'moss'),
    // the pocket in the beard, over a swinging rope
    bridge([-32, 6, 8], [-40, 6, 8], { sag: .3, skin: 'rope', sway: { amp: .7, period: 7 } }), land(-42, 6, 8, 5, 6, 'saddle'),
    // the goatherd's store, open to whoever has a friend on the bell
    { k: 'room', x: 37.2, y: 18, z: -2.2, w: 5.4, d: 5.4, h: 3.6, roof: 'gable', skin: 'hut', doors: [{ side: 'w', w: 2.4, h: 2.8, when: { flag: 'goat' } }] },
    // a stilt hut you can walk into, on the village's back porch
    room(25.6, 14, 8.6, 5, 5.6, 'w', { skin: 'hut', roof: 'gable', h: 3.6 }),

    hid(22, 14, 14, 1.4, 2.6, 1.4), hid(6.4, 14, 19.8, 1.6, 2.6, 1.6), hid(-30.8, 6, 12.8, 1.8, 3, 1.8), hid(-5, 22, -25, 1.6, 3.4, 1.6),
    hid(27, 32, -35.8, 1.4, 4, 1.4)
  ];

  function art(a) {
    const R1 = '#8a8478', R2 = '#7a7468', R3 = '#9a9488', MOSS = '#5a9a48', LEAF = '#4a9444';
    const rock = (x, y, z, w, h, d, ry = 0) => { a.box(x, y, z, w, h, d, a.pick([R1, R2, R3]), 'stone', 0, ry, 0); };
    // the body: hip, ribs, shoulders, all of it under the paths
    a.box(-24, -1, 6, 14, 12, 14, R1, 'stone'); a.box(-24, 4.6, 6, 15.4, 1, 15.4, MOSS, 'leaf');
    a.box(-8, -4, 6, 20, 12, 16, R2, 'stone', 0, .1, 0); a.box(-8, 2.4, 6, 18, 1.2, 14, MOSS, 'leaf', 0, .1, 0);
    a.box(13, 4, 14, 15, 16, 12, R3, 'stone'); a.box(13, 12.8, 14, 16.8, 1, 13.4, MOSS, 'leaf'); a.box(26.6, 8, 18, 5, 11.4, 5, R2, 'stone');
    a.box(2, 9, -10, 14, 16, 12, R2, 'stone', 0, -.08, 0); a.box(3, 17.6, -18, 16, 7.6, 14, R1, 'stone');
    a.box(34, 8, -6, 10, 18, 12, R2, 'stone'); a.box(-30, 3, -26, 10, 20, 8, R1, 'stone');
    for (let i = 0; i < 40; i++) { const t = [[-24, -2, 6, 8], [13, 4, 14, 8.6], [2, 10, -16, 9], [34, 6, -6, 6]][i % 4], q = a.R() * TAU; rock(t[0] + Math.sin(q) * t[3] * .9, t[1] + a.rr(-6, 4), t[2] + Math.cos(q) * t[3] * .75, a.rr(1.6, 3.4), a.rr(1.4, 3), a.rr(1.6, 3.4), a.R() * 3); }
    for (let i = 0; i < 26; i++) { const t = [[-24, 4.6, 6, 8], [13, 12.6, 14, 7], [3, 20.6, -18, 8.6]][i % 3], q = a.R() * TAU; a.box(t[0] + Math.sin(q) * t[3], t[1] - a.rr(.5, 3), t[2] + Math.cos(q) * t[3] * .8, .5, a.rr(1.4, 3.4), .5, MOSS, 'leaf'); }
    // legs that step every seven seconds, far down in the cloud
    for (const [x, z, ph] of [[-24, 6, 0], [13, 14, 3.5], [3, -18, 0], [34, -6, 3.5]]) {
      const leg = a.group(x, -8, z, b => { b.box(0, -2, 0, 8, 10, 8, R2, 'stone'); b.box(0, -8, 1.4, 10, 4, 11, R1, 'crack'); b.box(0, 1, 4.2, 4, 3, 1, MOSS, 'leaf'); });
      a.anim((dt, t) => { const q = (((t + ph) % 7) + 7) % 7, u = q < 1.2 ? Math.sin(q / 1.2 * PI) : 0; leg.position.y = -8 + u * 2.4; leg.position.z = z + (q < 1.2 ? Math.cos(q / 1.2 * PI) * .8 : -.8); });
    }
    // the arms swinging at his sides
    for (const [x, z, s] of [[-40, -10, -1], [43, 16, 1]]) { a.box(x, 12, z, 5, 18, 7, R2, 'stone', 0, 0, s * .2); a.box(x + s * 2, 0, z, 7, 7, 8, R1, 'crack'); }
    // THE HEAD: mossy, sleepy eyed, bearded, with a wood on top and a horn to call with
    a.box(25, 22, -38.6, 17, 17, 6, R3, 'stone'); a.box(24, 28.6, -34, 8.6, 5.4, 10, R1, 'stone'); a.box(24, 22, -31, 14, 9, 7, R3, 'stone');
    a.box(24, 29.6, -28.6, 12, 1.6, 2.2, R2, 'stone'); a.box(24, 30.6, -28.4, 12.6, .7, 2.4, MOSS, 'leaf');
    for (const s of [-1, 1]) {
      a.box(24 + s * 3.4, 27.6, -27.2, 3.6, 2.2, .6, '#2a2418'); const eye = a.group(24 + s * 3.4, 27.4, -26.8, (b, l) => l.box(0, 0, 0, 2.4, 1.2, .2, '#ffd86a'));
      a.anim((dt, t) => { eye.scale.y = (t % 9) < .35 ? .1 : .7 + Math.sin(t * .4) * .2; });
      a.box(24 + s * 3.4, 28.6, -27, 4, .6, .9, R2, 'stone', 0, 0, s * -.12); a.box(24 + s * 8.2, 25, -33, 2.4, 6, 4, R2, 'stone', 0, 0, s * .2);
    }
    a.box(24, 24.6, -27, 3.2, 4.4, 3.4, R2, 'stone'); a.box(24, 23, -26, 4.4, 1.8, 2, R1, 'stone');
    a.box(24, 20.6, -27.4, 8.6, 1.3, .6, '#2a2418');
    for (let i = 0; i < 22; i++) { const x = 18 + (i % 11) * 1.2, len = 4 + ((i * 7) % 5); a.box(x + a.rr(-.2, .2), 19.6 - len / 2, -28 + (i > 10 ? -1.2 : .2), .85, len, .7, i % 3 ? '#6a8a4a' : '#8a7a52', i % 3 ? 'leaf' : 'bark', 0, 0, a.rr(-.12, .12)); }
    const tree = (x, y, z, s) => { a.box(x, y + s * .7, z, s * .28, s * 1.4, s * .28, '#6a4828', 'bark'); a.box(x, y + s * 1.7, z, s * 1.2, s * .8, s * 1.2, LEAF, 'leaf', 0, a.R(), 0); a.box(x, y + s * 2.4, z, s * .7, s * .7, s * .7, '#5aa84a', 'leaf', 0, a.R(), 0); };
    for (const [x, y, z, s] of [[17, 30.6, -40, 2.4], [32, 30.6, -40, 2], [31.6, 27, -28.6, 1.4], [15.6, 27, -35, 1.6], [20, 30.6, -40.6, 1.5], [29, 30.6, -40.6, 2.6]]) tree(x, y, z, s);
    // the great horn
    let hx = 32, hy = 30, hz = -36;
    for (let i = 0; i < 9; i++) { const r = 3.2 - i * .3; a.box(hx, hy, hz, r, 2.6, r, i % 2 ? '#e8dcc0' : '#d0c0a0', 'bone', 0, i * .2, -.55 + i * .07); hx += 1.25 - i * .09; hy += 1.7 + i * .06; }
    drum(a, 27, 32, 36, -35.8, .55, '#c8a868', 'bone'); a.box(27, 36.4, -35.8, 1.7, 1, 1.7, '#e8c060', 'metal');
    const horn = a.group(27, 37.6, -35.8, (b, l) => { for (let k = 0; k < 2; k++) l.box(0, 0, 0, 1.6 + k, .12, 1.6 + k, '#fff2a8', 'plain', 0, k * .785, 0); });
    a.anim((dt, t) => { const q = t % 7; horn.visible = q > 5.8; const k = 1 + Math.max(0, q - 5.8) * 1.5; horn.scale.set(k, 1, k); });
    // the little horn and the spine stone the stairs wind round
    drum(a, 12, 10, 30, -31, 2.4, '#d0c0a0', 'bone'); for (let i = 0; i < 5; i++) drum(a, 12 + i * .4, 30 + i * 2, 32.4 + i * 2, -31 - i * .3, 2 - i * .4, i % 2 ? '#e8dcc0' : '#d0c0a0', 'bone');
    drum(a, -11.5, -6, 22, -13, 2.8, R2, 'stone'); for (let i = 0; i < 4; i++) drum(a, -11.5, 22 + i * 1.6, 23.6 + i * 1.6, -13, 2.4 - i * .55, R3, 'stone', i);
    for (let y = -2; y < 20; y += 5) drum(a, -11.5, y, y + .7, -13, 3.1, MOSS, 'leaf', y);
    drum(a, -8, -8, 12, 30, 2.8, R1, 'stone'); tree(-8, 14.4, 30, 1.7);
    // the ear: a great curl of stone round the cave
    for (let i = 0; i < 12; i++) { const q = -.2 + i / 11 * 3.6; a.box(-30 + Math.cos(q) * 7.5, 17 + Math.sin(q) * 7.5, -36.4, 3, 3, 2.4, i % 2 ? '#a89488' : '#98847a', 'stone', 0, 0, q); }
    a.box(-30, 16, -35.6, 7, 6, 1, '#4a3a40', 'stone');
    // the village: stilt huts, goat pens, ladders
    const hutBox = (x, y, z, w, c) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.box(x + sx * w * .36, y - 1.6, z + sz * w * .36, .34, 3.4, .34, '#6a4828', 'wood'); a.box(x, y + 1.4, z, w, 2.6, w, c, 'wood'); a.box(x, y + 3.1, z, w + .7, .7, w + .7, '#c85a3a', 'roof'); a.box(x, y + 3.75, z, w * .6, .7, w + .3, '#d86a44', 'roof'); a.glow(x, y + 1.2, z + w / 2 + .05, .8, 1, .1, '#ffd27a'); };
    hutBox(2, 12.6, 25.4, 3.4, '#c8a878'); hutBox(19.4, 14.4, 3.6, 3, '#a8886a'); hutBox(9, 22, -31, 3.2, '#c8a878'); hutBox(-35, 3, 0, 3, '#a8886a');
    for (const [x, y, z] of [[22, 14, 14], [6.4, 14, 19.8], [-30.8, 6, 12.8]]) { drum(a, x, y, y + 2, z, .75, '#c8a060', 'sand'); a.box(x, y + 2.3, z, 1.9, .6, 1.9, '#a8743c', 'roof', 0, .785, 0); }
    for (let i = 0; i < 5; i++) a.box(34.6 + i * 1.3, 18.5, 1.3, .2, 1.1, .2, '#8a5a32', 'wood'); a.box(37.2, 18.8, 1.3, 5.6, .14, .14, '#a8743c', 'wood');
    const goat = (x, y, z, ry) => { a.box(x, y + .6, z, 1.1, .7, .6, '#f4f0e8', 'fur', 0, ry, 0); a.box(x + Math.cos(ry) * .65, y + 1.1, z - Math.sin(ry) * .65, .5, .5, .45, '#f4f0e8', 'fur', 0, ry, 0); a.box(x + Math.cos(ry) * .65, y + 1.5, z - Math.sin(ry) * .65, .2, .4, .5, '#c8a868', 'bone', 0, ry, 0); for (const d of [-.35, .35]) a.box(x + Math.cos(ry) * d, y + .15, z - Math.sin(ry) * d, .16, .4, .4, '#6a5a4a', 'fur', 0, ry, 0); };
    goat(41.3, 18, -2.4, 2.6); goat(29.4, 18, 2.4, .4);
    // prayer flags strung over the gaps, out of the way
    for (const [p, q] of [[[5.4, 18.6, 21], [-7, 15.5, 36]], [[23, 19, 7], [30, 23, -13]], [[-32, 12, 14], [-42, 11, 2]]]) {
      beam(a, p, q, .07, '#e8d8b0', 'cloth');
      for (let k = 1; k < 10; k++) { const u = k / 10; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - .35, p[2] + (q[2] - p[2]) * u, .5, .6, .08, ['#e85a4a', '#ffd23a', '#4a9ad8', '#6ac86a', '#ffffff'][k % 5], 'cloth', 0, -Math.atan2(q[2] - p[2], q[0] - p[0]), 0); }
    }
    // geyser mouths at the meadow's edge, ear stones, flowers, posts to hold on to
    for (const [x, z] of [[-30.6, 1], [-18, 12.4]]) { for (let k = 0; k < 8; k++) { const q = k / 8 * TAU; paint(a, x + Math.sin(q) * .8, 6, z + Math.cos(q) * .8, .66, .3, '#c8c0b0', q); } paint(a, x, 6.004, z, 1, 1, '#4a6a7a', .785); a.smoke(x, 6.3, z, ['#ffffff', '#d8f0ff'], 1.1); }
    for (let i = 0; i < 34; i++) { const t = [[-24, 6, 6, 7.4, 7.4], [3, 22, -18, 8.4, 7.4], [-27, 0, 32, 4, 4]][i % 3]; paint(a, t[0] + a.rr(-t[3], t[3]), t[1], t[2] + a.rr(-t[4], t[4]), .22, .22, a.pick(['#ffd23a', '#ffffff', '#ff8ab0', '#8ab8ff']), .785); }
    for (const [x, y, z] of [[-7.4, 10, 1.2], [-1.6, 10, 1.2], [29.2, 16, 15], [33.4, 16, 9.8]]) lamp(a, x, y, z, '#ffd27a', '#6a4828', 1.2);
    for (const [x, y, z] of [[-31.6, 0, 27.6], [-22.6, 0, 36.6], [5.4, 14, 7.4], [22.6, 14, 20.6], [-5.4, 22, -10.4], [18.6, 32, -36.6], [28.6, 18, -12.6], [-41.6, 4, 40.6]]) lamp(a, x, y, z, '#ffd27a', '#6a4828', 1.5);
    // the nest in the eyebrow and its lost chick
    a.box(18.8, 32.2, -35.8, 1.4, .4, 1.4, '#8a6a3a', 'bark', 0, .5, 0); for (const s of [-.3, .3]) a.box(18.8 + s, 32.55, -35.8, .34, .34, .34, '#f4f0e8');
    blob(a, 2, 22.3, -11, .3, '#ffd23a', 'fur');
    // trails the villagers have worn, moss in the hollows, chips of his own skin
    const trail = (y, pts, w) => { for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); for (let d = 0; d < L; d += .8) paint(a, p[0] + dx * d / L + a.rr(-.2, .2), y + .002 + (d % 2.4) * .002, p[1] + dz * d / L + a.rr(-.2, .2), w * a.rr(.8, 1.15), 1.1, a.pick(['#a89064', '#98825a', '#b09a70']), Math.atan2(dx, dz)); } };
    trail(6, [[-25, 13], [-22, 8], [-24, 2], [-20, -1.4]], 1.6); trail(6, [[-22, 8], [-17, 8]], 1.4);
    for (const [cx, y, cz, rx, rz] of [[-24, 6, 6, 6, 6]]) {
      for (let i = 0; i < 16; i++) paint(a, cx + a.rr(-rx, rx), y + .006, cz + a.rr(-rz, rz), a.rr(.8, 2), a.rr(.6, 1.4), a.pick(['#4a8a3a', '#9ac860', '#3a7a34']), a.R() * 3);
      for (let i = 0; i < 9; i++) { const x = cx + a.rr(-rx, rx), z = cz + a.rr(-rz, rz); a.box(x, y + .03, z, a.rr(.25, .6), .05, a.rr(.2, .5), '#b4ae9c', 'stone', 0, a.R() * 3, 0); }
    }
    // the village square: a woven ring rug and market mats, each with its border
    for (const [x, z, w, d, c1, c2] of [[14, 14, 6, 6, '#b8483a', '#e8c068'], [8.4, 11, 3.4, 2.6, '#3a6a9a', '#e8dcc0'], [19.6, 17.6, 3, 3.4, '#5a8a4a', '#f0d890']]) {
      paint(a, x, 14, z, w, d, c2); paint(a, x, 14.006, z, w - .5, d - .5, c1);
      paint(a, x, 14.012, z, w * .5, d * .5, c2, .785); paint(a, x, 14.018, z, w * .26, d * .26, c1, .785);
      for (let k = 0; k < w * 3; k++) for (const e of [-1, 1]) paint(a, x - w / 2 + .17 + k / 3, 14, z + e * (d / 2 + .2), .14, .4, c2);
    }
    // awnings and strings of lanterns along the village's open sides
    for (const [x, z, ry, c] of [[8.5, 22.4, 0, '#e85a4a'], [16, 22.6, 0, '#4a9ad8'], [24.6, 17.6, PI / 2, '#ffd23a']]) {
      for (const e of [-1, 1]) a.box(x + Math.cos(ry) * e * 2, 10.6, z - Math.sin(ry) * e * 2, .26, 12, .26, '#6a4828', 'wood');
      for (let k = 0; k < 6; k++) a.box(x + Math.cos(ry) * (k - 2.5) * .75, 16.9 - (k % 2) * .06, z - Math.sin(ry) * (k - 2.5) * .75, .75, .2, 1.7, k % 2 ? '#f4ecd8' : c, 'cloth', 0, ry, 0);
      for (let k = 0; k < 4; k++) a.glow(x + Math.cos(ry) * (k - 1.5) * 1.1, 16.3 - (k % 3) * .12, z - Math.sin(ry) * (k - 1.5) * 1.1, .34, .46, .34, k % 2 ? '#ffb45a' : '#ffe8a8', 0, .785, 0);
    }
    // the frost shoulder: standing stones older than the village, rime, drifts, a ring cut into his skin
    for (const [x, z, h] of [[13.4, -13.6, 6], [14.2, -18, 8.4], [13.6, -22.4, 5.4], [-7.6, -18, 7.4], [-7.4, -22.6, 5]]) {
      a.box(x, 22 - 5 + h / 2, z, 1.5, 10 + h, 1.2, '#8e98a8', 'stone', 0, x, .05 * (x % 3)); a.box(x, 22 + h + .2, z, 1.7, .5, 1.4, '#f4f8ff', 'snow', 0, x, 0);
      a.glow(x, 22 + h * .62, z + .72, .5, .5, .1, '#8ae8ff', 0, 0, .785);
    }
    for (let k = 0; k < 40; k++) { const q = k / 40 * TAU; paint(a, 3 + Math.sin(q) * 6.4, 22.004, -18 + Math.cos(q) * 5.8, 1.05, .24, '#6ac0e8', q); }
    for (let k = 0; k < 8; k++) { const q = k / 8 * TAU; paint(a, 3 + Math.sin(q) * 2.2, 22.01, -18 + Math.cos(q) * 2.2, .3, 1.5, '#6ac0e8', q); }
    for (const [x, z, w, d] of [[-3.6, -23.6, 3.4, 2], [-4.2, -12.4, 2, 2.4], [9.6, -23.4, 2.6, 2.2], [9.8, -12.2, 3, 1.8]]) { paint(a, x, 22.008, z, w, d, '#ffffff', x, 'snow'); paint(a, x + .5, 22.014, z - .4, w * .6, d * .7, '#eef6ff', x + 1, 'snow'); }
    // trees leaning out over the meadow's rim, and hay the villagers cut there
    for (const [x, y, z, sz] of [[-33.8, 4.4, 1.4, 3.4], [-34, 3.6, 12.6, 2.6], [-15, 3.4, -3, 2.4]]) tree(x, y, z, sz);
    for (const [x, z] of [[-30.4, 12.4], [-18.2, .6], [-29.6, -.2]]) { paint(a, x, 6.01, z, 1.7, 1.5, '#e8c860', x, 'sand'); paint(a, x, 6.016, z, 1.1, .9, '#f4dc80', x + .8, 'sand'); }
    // the tail rope hanging away into the cloud
    beam(a, [-42.4, 4, 36], [-44.4, -10, 32], 1, '#b89a68', 'cloth'); for (let y = -8; y < 3; y += 2) a.box(-43.2 + y * .12, y, 33.6 + y * .25, 1.6, .5, 1.6, '#8a6a3a', 'cloth');
    // cloud round his knees, birds, far peaks going the other way
    for (let i = 0; i < 30; i++) { const q = i / 30 * TAU; cloud(a, Math.sin(q) * a.rr(30, 52), a.rr(-14, -9), Math.cos(q) * a.rr(28, 50), a.rr(2.4, 4.6), '#d8e8f8', '#ffffff'); }
    for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + .2, x = Math.sin(q) * 62, z = Math.cos(q) * 62, h = a.rr(14, z > 20 ? 18 : 36); for (let k = 0; k < 6; k++) { const w = 17 * (1 - k * .15); a.far(x, -16 + h * (k + .5) / 6, z, w, h / 6 + .1, w, k > 3 ? '#f4f8ff' : k % 2 ? '#8292ba' : '#7484ac', k > 3 ? 'snow' : 'stone', 0, .785 + k * .12, 0); } }
    for (let k = 0; k < 5; k++) { const bird = a.group(0, 30, 0, b => { b.box(-.6, 0, 0, 1.1, .1, .34, '#f4f4fa'); b.box(.6, 0, 0, 1.1, .1, .34, '#f4f4fa'); }); a.anim((dt, t) => { const q = t * .2 + k * .4; bird.position.set(Math.sin(q) * 30 + k * 1.3, 36 + k * .8 + Math.sin(t * 3 + k), Math.cos(q) * 24 - 8); bird.rotation.set(0, q + PI / 2, Math.sin(t * 6 + k) * .35); }); }
  }

  return finish({
    id: 'titanwalk', name: 'The Walking Mountain', line: 'He has not noticed you. Keep it that way.', cast: 'titanwalk',
    theme: { sky: ['#3a6ab8', '#cfe8f8'], fog: [58, 170], sun: '#fff0d0', light: [.96, .94, .92], air: ['#ffffff', '#c8e8a8'], abyss: { type: 'cloud', colors: ['#8aa8d0', '#d0e0f4', '#ffffff'] } },
    floorY: -16,
    palette: { top: '#9a9488', side: '#6e685e', under: '#47423c', trim: '#c8c2b0', pattern: 'stone' },
    skins: {
      moss: { top: '#78ae4e', side: '#6e685e', under: '#47423c', trim: '#a8d870', pattern: 'leaf' },
      rock: { top: '#a8a294', side: '#746e62', under: '#4a453e', trim: '#d8d2bc', pattern: 'stone' },
      village: { top: '#b89468', side: '#76583a', under: '#48341f', trim: '#ecd0a0', pattern: 'wood' },
      frost: { top: '#bccad4', side: '#6a7488', under: '#444c5e', trim: '#f0f6ff', pattern: 'snow' },
      crown: { top: '#8ab458', side: '#7a7468', under: '#4a453e', trim: '#ffe08a', pattern: 'leaf' },
      saddle: { top: '#c86a4a', side: '#86402c', under: '#522416', trim: '#ffd27a', pattern: 'cloth' },
      rope: { top: '#c8a472', side: '#86683e', under: '#523e22', trim: '#f0dcac', pattern: 'wood' },
      horn: { top: '#e8dcc0', side: '#b4a484', under: '#7a6c52', trim: '#fff6dc', pattern: 'bone' },
      ear: { top: '#b09084', side: '#84685e', under: '#543f3a', trim: '#e0c0b0', wall: '#96786c', pattern: 'stone' },
      hut: { top: '#b88a5a', side: '#8a5e38', under: '#523620', trim: '#f0c888', wall: '#c09868', pattern: 'wood' }
    },
    pieces: docked(pieces),
    flags: ['goat'],
    switches: [sw('goat', 'plate', 29.6, 18, -2, 'hold', { need: 1 })],
    volumes: [],
    start: [-27, 0, 32.4], exit: [-37.6, 4, 36],
    portals: { in: { x: -27, y: 0, z: 35, yaw: PI }, out: { x: -40.4, y: 4, z: 36, yaw: PI / 2 } },
    sites: {
      a: site(-24, 6, 6, 16, 16), b: site(14, 14, 14, 18, 14), c: site(3, 22, -18, 18, 16), top: site(23, 32, -32, 10, 10),
      lm: site(23, 32, -35, 3, 2), hide: site(-30, 14, -30, 9, 9), npc: site(-23.6, 0, 29.6), s0: site(-16.4, 6, 8), s1: site(5.4, 14, 12)
    },
    graph: 'a|b > c > top',
    gates: [gate('g1', 13, 22.2, -26.8, PI, ['c']), gate('g2', 36.4, 18.4, -13.8, 2.9, ['c'])],
    zones: [{ x: -11.5, y: 14, z: -13, r: 7, h: 9, yaw: 'path', pitch: .95 }, { x: -8, y: 9, z: 30, r: 7, h: 6, yaw: 'path', pitch: .95 }, { x: 12, y: 27, z: -31, r: 6, h: 6, yaw: 'path', pitch: .95 }],
    checkpoints: [[-27, 0, 32], [-24, 6, 6], [14, 14, 14], [3, 22, -18], [23, 32, -32], [34, 18, -4], [-37, 4, 36], [-30, 14, -30], [-42, 6, 8]],
    secrets: [[23, 32, -42.2], [-42, 6, 8], [37.2, 18, -2.2]],
    chests: [[-32, 14, -32], [25.8, 14, 8.6], [29.4, 18, -11], [-42.8, 6, 5.8]],
    find: { id: 'lost_chick', name: 'The Eyebrow Nest', at: [2, 22, -11], r: 2, v: 'LEAD', p: { at: { x: 2, y: 22, z: -11 }, to: { x: 8, y: 22, z: -24 }, actorColor: '#ffd23a', label: 'Lead the chick home' } },
    props: ['stilt huts', 'goat pens', 'ear stones', 'root ladders', 'geyser mouths'],
    mechanic: { id: 'step_tilt', family: 'ground tilt' },
    art
  });
})();

/* ================================================================================================
   52. THE PAPER VALLEY: a pop-up book whose hills fold into ramps
   ================================================================================================ */
const origami = (() => {
  const page = (x, y, z, w, d, skin, o) => deck(x, y, z, w, d, { skin, thick: .4, ...o });
  const paper = (pts, skin = 'white', o) => stairs(pts, { skin, ...o });
  const pieces = [
    page(34, 0, 32, 10, 10, 'white'),                                           // S page corner
    page(8, 0, 20, 18, 16, 'village'),                                          // A flat village
    page(23, 0, 26, 12, 6, 'white'),                                            // S-A
    page(34, 8, -6, 12, 14, 'red'),                                             // D pagoda fold
    page(-26, 8, 14, 16, 14, 'blue'),                                           // B fan terrace
    page(12, 14, -16, 18, 14, 'gold'),                                          // C crane plateau
    page(-18, 24, -28, 10, 10, 'red'),                                          // T crane head
    page(34, 16, -30, 10, 10, 'blue'),                                          // X ribbon end
    room(-30, -6, -4, 9, 9, 'we', { skin: 'torn', roof: 'cave' }),              // H torn gap
    paper([[34, 0, 27], [40, 4, 14], [36, 8, 1]]),                              // S-D
    // A-B: the great sheet. Flat it runs under the terrace; folded on its crease it is a ramp up to it
    page(-9.5, 0, 17.5, 17, 5, 'sheet', { id: 'sheet', tilt: { by: 'flag', flag: 'fold_b', pivot: 'e', max: -.47, axis: 'x', secs: 2.4 } }),
    page(-21, 0, 17.5, 6, 5, 'torn'),
    // A-C: a stair that only stands once its crease is pressed
    paper([[6, 0, 12], [-4, 5, 4], [6, 10, -2], [10, 14, -9]], 'gold', { when: { flag: 'fold_c', on: true, secs: 1.4 } }),
    paper([[28, 8, -2], [23, 10, -2.5], [23, 14, -16]]), page(23, 14, -18, 5, 4, 'gold'),   // D-C
    bridge([-18, 8, 10.5], [-11.2, 11, 12], { sag: .1, skin: 'ribbon', w: 2.6 }), page(-9, 11, 12, 4.6, 4.6, 'white'), bridge([-8, 11, 9.8], [3, 14, -11], { sag: .2, skin: 'ribbon', w: 2.6 }),   // B-C
    bridge([-28, 8, 7], [-31, 8, -4], { sag: .2, skin: 'ribbon', w: 2.6 }), page(-31, 8, -6.5, 5, 5, 'white'), bridge([-30, 8, -9], [-28, 8, -19], { sag: .2, skin: 'ribbon', w: 2.6 }),   // B-T
    helix(-28, -24, 5, 8, 24, 0, 2.5 * PI, { skin: 'white', look: 'stairs' }),
    paper([[3, 14, -21], [-4, 19, -27], [-13, 24, -28]], 'red'),                // C-T
    paper([[32, 8, -13], [32, 11, -20], [42, 13.5, -20], [42, 16, -26]]), page(41.7, 16, -28.5, 5.6, 5, 'blue'),   // D-X
    ramp([29, 16, -28], [21, 14, -20], 3, { skin: 'ribbon' }),                  // X-C
    bridge([-34, 8, 9], [-39.4, 8, 0], { sag: .1, skin: 'ribbon', w: 2.6 }), helix(-39.4, -4, 4, -6, 8, PI / 2, 3.5 * PI, { skin: 'torn', look: 'stairs' }),   // B-H
    paper([[-25.5, -6, -4], [-13, -3, 6], [-1, 0, 12.5]], 'torn'),              // H-A
    zip([-15, 24, -24], [31, 0, 30], { shortcut: true }),                       // T-S
    zip([-19, 8, 19.8], [31.6, 0, 35], { shortcut: true }),                        // B-S, a ribbon home
    paper([[17, 0, 16], [26, 4, 10], [29, 8, 1]], 'village'),                   // A-D
    // behind the crane
    page(10, 14, -26, 5, 6, 'white'),
    // a sealed envelope on the pagoda fold
    { k: 'room', x: 37, y: 8, z: -8.4, w: 5.4, d: 5.4, h: 3.6, roof: 'gable', skin: 'torn', doors: [{ side: 'w', w: 2.4, h: 2.8, when: { flag: 'seal' } }] },

    hid(.4, 0, 27, 1.8, 3, 1.8), hid(15.6, 0, 27, 1.8, 3, 1.8), hid(-33, 8, 19.6, 1.6, 2.4, 1.6), hid(4.6, 14, -21.6, 1.6, 2, 1.6), hid(38, 16, -26.4, 1.6, 3, 1.6)
  ];

  function art(a) {
    const RED = '#e85a4a', WHITE = '#fff6e4', CREAM = '#f4e4c8', BLUE = '#6aa0d0', GOLD = '#e8b82a', INK = '#2a2438';
    // a pop-up peak: two cut-out triangles slotted through each other, pale at the tip
    const fold = (x, y, z, w, h, c1, c2, ry = 0) => {
      const n = 9;
      for (let k = 0; k < n; k++) {
        const u = k / n, q = w * (1 - u * .94), yy = y + h * (k + .5) / n, tip = k >= n - 2;
        a.box(x, yy, z, q, h / n + .04, .34, tip ? '#fff6e4' : k % 2 ? c1 : c2, 'cloth', 0, ry, 0);
        a.box(x, yy + .002, z, .34, h / n + .03, q * .8, tip ? '#f4ecd8' : k % 2 ? c2 : c1, 'cloth', 0, ry, 0);
      }
    };
    // THE GREAT CRANE: her body hangs behind the valley and her neck bends all the way down to the top page,
    // so the last climb ends face to face with her
    a.box(6, 21, -43, 8, 8, 6, WHITE, 'cloth', 0, 0, .785); a.box(6, 19.6, -40.4, 5, 5, 2, RED, 'cloth', 0, 0, .785); a.box(6, 21, -40, 2.2, 2.2, 1.8, GOLD, 'cloth', 0, 0, .785);
    for (const [p, q, t, c] of [[[3, 22, -43], [-4, 27, -42], 3.4, WHITE], [[-4, 27, -42], [-10, 33, -41], 2.8, CREAM], [[-10, 33, -41], [-16.4, 29, -38.8], 2.3, WHITE]]) { beam(a, p, q, t, c, 'cloth'); beam(a, [p[0], p[1] + t / 2, p[2]], [q[0], q[1] + t / 2, q[2]], t * .28, RED, 'cloth'); }
    const HX = -18, HY = 26, HZ = -37;
    a.box(HX, HY, HZ, 4.6, 4.6, 3.4, WHITE, 'cloth', 0, 0, .785); a.box(HX, HY, HZ - .3, 5, 5, 2.6, CREAM, 'cloth');
    a.box(HX, HY + 3.4, HZ, 2, 2, 2.2, RED, 'cloth', 0, 0, .785); a.box(HX, HY + 4.8, HZ, .9, 1.4, 1, GOLD, 'cloth', 0, 0, .785);
    for (const e of [-1, 1]) {
      a.box(HX + e * 1.6, HY + .7, HZ + 1.9, 1.5, 1.5, .3, GOLD, 'cloth'); a.box(HX + e * 1.6, HY + .7, HZ + 2.1, .9, .9, .2, INK); a.glow(HX + e * 1.6 - .22, HY + .95, HZ + 2.24, .3, .3, .06, '#ffffff');
      a.box(HX + e * 3.6, HY - .6, HZ, .4, 4.4, 2.6, RED, 'cloth', 0, 0, e * .5);
    }
    for (let i = 0; i < 6; i++) { const u = i / 6; a.box(HX, HY - 1 - i * .72, HZ + 2 + i * .46, 2.2 - u * 1.8, 1 - u * .5, .8, i % 2 ? '#d89a20' : GOLD, 'cloth', .5, 0, 0); }
    for (let i = 0; i < 8; i++) a.box(9.6 + i * .95, 24 + i * 1.6, -44, 3.4 - i * .38, 2.6, 2.2 - i * .22, i > 5 ? RED : WHITE, 'cloth', 0, 0, -.55);
    const wings = [-1, 1].map(s => a.group(6 + s * 2, 23, -44, b => { for (let i = 0; i < 11; i++) { const u = i / 10; b.box(s * (1.4 + i * 2.3), i * .92, -i * .12, 2.8, 8 - u * 6.8, 1, i % 2 ? WHITE : RED, 'cloth', 0, 0, s * .38); b.box(s * (1.4 + i * 2.3), i * .92 + 4.1 - u * 3.4, -i * .12, 2.9, .5, 1.3, GOLD, 'cloth', 0, 0, s * .38); } }));
    a.anim((dt, t) => { const f = Math.sin(t * 1.1); wings[0].rotation.z = -f * .2; wings[1].rotation.z = f * .2; wings.forEach(w => { w.position.y = 23 - f * .9; }); });
    for (const [x, z] of [[3, -44], [10, -45]]) a.box(x, 2, z, .9, 34, .9, CREAM, 'wood');
    // folded hills: what each place stands on
    fold(12, -12, -17, 18, 24, '#e8c070', '#d8a850'); fold(-26, -12, 13, 16, 18, '#8ab8d8', '#6a98c0'); fold(34, -12, -6, 13, 18, '#e87a6a', '#c85a50');
    fold(34, -12, -31, 10, 26, '#8ab8d8', '#6a98c0', .3); fold(-18, -12, -29, 11, 34, '#f4ecd8', '#d8c8a8', -.2); fold(34, -12, 33, 10, 10, CREAM, '#d8c4a0', 1.4); fold(9, -12, 21, 17, 10, '#d8e0b0', '#b8c890', 1.5);
    // and all round the valley
    for (let i = 0; i < 24; i++) { const q = i / 24 * TAU, r = a.rr(52, 62), x = Math.sin(q) * r, z = Math.cos(q) * r; fold(x, -16, z, a.rr(10, 18), a.rr(8, z > 20 ? 16 : 34), ['#f4ecd8', '#e87a6a', '#8ab8d8', '#e8c070'][i % 4], ['#d8c8a8', '#c85a50', '#6a98c0', '#c89a48'][i % 4], q); }
    a.glow(-34, 34, -44, 11, 11, .5, '#ffe0a0', 0, 0, .785); a.glow(-34, 34, -44.02, 11, 11, .4, '#ffc880'); a.glow(-34, 34, -44.04, 8, 14, .4, '#ffc880', 0, 0, 0);
    // every page is creased into four folded faces, two catching the light and two not
    const facets = (x, y, z, w, d, lit, dim) => {
      const n = 14;
      for (let k = 0; k < n; k++) {
        const q = 1 - (k + .5) / n, sx = w / 2 / n + .03, sz = d / 2 / n + .03;
        paint(a, x, y + .001, z - d / 2 * q, w * q, sz, lit[0]); paint(a, x, y + .001, z + d / 2 * q, w * q, sz, dim[0]);
        paint(a, x - w / 2 * q, y + .003, z, sx, d * q, lit[1]); paint(a, x + w / 2 * q, y + .003, z, sx, d * q, dim[1]);
      }
    };
    facets(34, 0, 32, 9, 9, ['#fffaee', '#f8f0dc'], ['#d8c6a8', '#e8dac0']);
    facets(8, 0, 20, 17, 15, ['#e4ecb8', '#d4dca4'], ['#a8b470', '#c0ca88']);
    facets(-26, 8, 14, 15, 13, ['#b4daf0', '#9cc8e4'], ['#5c8ab4', '#7ca8cc']);
    facets(12, 14, -16, 17, 13, ['#fadc94', '#eecc78'], ['#c4943c', '#dcb058']);
    facets(34, 8, -6, 11, 13, ['#f8a494', '#ec8c7c'], ['#b84c42', '#d46a5c']);
    facets(-18, 24, -28, 9, 9, ['#f8a494', '#ec8c7c'], ['#b84c42', '#d46a5c']);
    facets(34, 16, -30, 9, 9, ['#b4daf0', '#9cc8e4'], ['#5c8ab4', '#7ca8cc']);
    for (const [x, y, z, c1, c2, h] of [[-3, 0, 29.4, '#e87a6a', '#c85a50', 7], [19.6, 0, 11.4, '#8ab8d8', '#6a98c0', 8], [-36.4, 8, 23, '#f4ecd8', '#d8c8a8', 8], [-15.6, 8, 23.6, '#e8c070', '#d8a850', 5], [.8, 14, -25.6, '#e87a6a', '#c85a50', 8], [41.6, 0, 36, '#8ab8d8', '#6a98c0', 6], [-25.8, 24, -35, '#f4ecd8', '#d8c8a8', 5]]) fold(x, y - 9, z, 4.4, 9 + h, c1, c2, x * .3);
    // creases: ruled lines on every page
    for (const [x, y, z, w, d] of [[8, 0, 20, 17, 15], [34, 0, 32, 9, 9], [-26, 8, 14, 15, 13], [12, 14, -16, 17, 13], [34, 8, -6, 11, 13], [-18, 24, -28, 9, 9], [34, 16, -30, 9, 9]]) {
      for (const s of [-1, 1]) beam(a, [x - w / 2, y + .016, z + s * d / 2], [x + w / 2, y + .016, z - s * d / 2], .05, '#fffaf0');
    }
    // drawn on the pages: a river and fields round the village, a gold star on the plateau
    for (let i = 0; i < 17; i++) paint(a, i - .2, .006, 24.6 + Math.sin(i * .55) * 1.5, 1.25, .9, i % 2 ? '#7ab8e0' : '#8ac8ea', -Math.cos(i * .55) * .65);
    for (const [x, z, w, d, c] of [[3.4, 16.8, 3.6, 2.8, '#e8c870'], [13, 17.6, 4, 3, '#a8c878'], [13.6, 21.6, 2.6, 2, '#e8a878']]) { paint(a, x, .008, z, w, d, c, .12); for (let k = 0; k < 4; k++) paint(a, x, .012, z - d / 2 + .4 + k * d / 4.4, w * .86, .1, '#8a7a50', .12); }
    for (const q of [0, PI / 4, PI / 2, -PI / 4]) paint(a, 12, 14 + .008 + q * .001, -16, 7.4, .5, '#e86a5a', q); paint(a, 12, 14.014, -16, 2.2, 2.2, '#fff6e4', PI / 4);
    for (const [x, z] of [[-30, 10], [-22, 18.4], [-21.6, 10.4], [-31, 18]]) for (let k = 0; k < 6; k++) paint(a, x + Math.sin(k) * .5, 8.006 + k * .001, z + Math.cos(k) * .5, .7, .24, '#e85a4a', k * PI / 3);
    // the sheet's crease and its arrows
    for (let k = 0; k < 6; k++) paint(a, .4, 0, 15.3 + k * .85, .26, .5, '#e85a4a');
    for (const [x, y, z] of [[2.6, 0, 13.4], [14.5, 0, 13.2]]) { for (const s of [-1, 1]) paint(a, x + s * .34, y + .014, z + 1.3, .14, .8, INK, s * .7); }
    // the flat drawing of a chest, waiting to be folded
    for (const [dx, dz, w, d] of [[0, -1.1, 2.6, .14], [0, 1.1, 2.6, .14], [-1.3, 0, .14, 2.2], [1.3, 0, .14, 2.2], [0, -.2, 2.6, .12], [0, .25, .5, .5]]) paint(a, -28 + dx, 8.014, 16 + dz, w, d, INK);
    // paper houses round the village edge
    const house = (x, y, z, c, s = 1) => { a.box(x, y + .8 * s, z, 1.6 * s, 1.6 * s, 1.6 * s, WHITE, 'cloth'); for (const e of [-1, 1]) a.box(x + e * .48 * s, y + 2 * s, z, 1.35 * s, .18, 1.9 * s, c, 'cloth', 0, 0, -e * .7); a.box(x, y + .45 * s, z + .82 * s, .5 * s, .9 * s, .1, INK); };
    house(.4, 0, 27, RED); house(15.6, 0, 27, BLUE); house(31.4, 0, 36, RED, .8); house(-33, 8, 19.6, GOLD, .9); house(4.6, 14, -21.6, BLUE, .9);
    for (const [x, y, z, c] of [[-7, -2, 28, RED], [20, 1, 12, BLUE], [24, -3, -8, GOLD]]) { a.box(x, y - 4, z, .3, 8, .3, '#c8a878', 'wood'); for (let q = 0; q < 4; q++) a.box(x, y + q * 1.3, z, 3.8 - q * .9, 1.4, 3.8 - q * .9, q % 2 ? CREAM : c, 'cloth', 0, .785 + q * .2, 0); }
    // fan arches along the fan terrace's far side
    for (let i = 0; i < 11; i++) { const q = -1.45 + i * .29; a.box(-35.6, 9 + Math.cos(q) * 2.8, 14 + Math.sin(q) * 5.6, .14, 5.4, 1.35, i % 2 ? RED : CREAM, 'cloth', q * .9, 0, 0); }
    a.box(-35.6, 9, 14, .5, .9, .9, GOLD, 'metal');
    // pagoda on the fold, and the ribbon's end
    for (let i = 0; i < 4; i++) { a.box(43, 9 + i * 3.4, -2, 4 - i * .7, 2.6, 4 - i * .7, WHITE, 'cloth'); a.box(43, 10.6 + i * 3.4, -2, 5.6 - i * .9, .6, 5.6 - i * .9, i % 2 ? BLUE : RED, 'cloth', 0, 0, 0); a.glow(43, 9 + i * 3.4, -.1 - i * .35, .7, 1, .1, '#ffd27a'); }
    a.box(43, -2, -2, 2, 20, 2, CREAM, 'wood'); a.box(43, 23.4, -2, .4, 2.4, .4, GOLD, 'metal');
    for (let k = 0; k < 16; k++) a.box(39.8 + Math.sin(k * .8) * .5, 17 - k * 1.3, -36 + k * .1, 1.6, 1.4, .1, RED, 'cloth', 0, k * .4, Math.sin(k) * .4);
    drum(a, 38, 16, 18.2, -26.4, .3, CREAM, 'wood'); a.box(38, 19, -26.4, 1.5, 1.5, 1.5, RED, 'cloth', 0, .785, 0); a.glow(38, 19, -26.4, 1, 1, 1.6, '#ffd27a', 0, .785, 0);
    // inkstones and brushes
    for (const [x, y, z] of [[29.6, 0, 36.4], [-20.4, 8, 8.4], [19.6, 14, -10.4]]) { a.box(x, y + .25, z, 1.1, .5, 1, INK, 'stone'); a.box(x, y + .52, z, .7, .06, .6, '#4a4468'); a.box(x + .2, y + .8, z, .14, 1.5, .14, '#c8a878', 'wood', .5, 0, .6); }
    // paper boats in the torn gap and afloat in the air
    const boat = (b, c) => { b.box(0, 0, 0, 2.4, .5, 1, c, 'cloth'); b.box(-1.4, .25, 0, 1, .36, .7, c, 'cloth', 0, 0, -.6); b.box(1.4, .25, 0, 1, .36, .7, c, 'cloth', 0, 0, .6); b.box(0, .75, 0, 1.1, 1.1, .14, WHITE, 'cloth', 0, 0, .785); };
    [[-16, -4, 24, WHITE], [20, 4, -2, RED], [-40, 3, 24, BLUE], [2, -6, -8, GOLD]].forEach(([x, y, z, c], i) => { const g = a.group(x, y, z, b => boat(b, c)); a.anim((dt, t) => { g.position.y = y + Math.sin(t * .8 + i * 2) * .5; g.rotation.y = i + t * .1; g.rotation.z = Math.sin(t * 1.1 + i) * .08; }); });
    // paper lantern foxes and fortune folders
    for (const [x, y, z] of [[29.4, 0, 27.4], [-18.6, 8, 20.4], [28.6, 8, -12.4], [-13.6, 24, -23.6], [3.6, 14, -9.6], [16.4, 0, 12.6]]) {
      a.box(x, y + .7, z, .14, 1.4, .14, '#8a6a4a', 'wood'); a.glow(x, y + 1.7, z, .8, .7, .7, '#ffd9a0'); a.box(x, y + 2.15, z, .9, .16, .8, RED, 'cloth'); for (const s of [-1, 1]) a.box(x + s * .3, y + 2.4, z, .24, .34, .2, RED, 'cloth', 0, 0, s * .3); a.box(x, y + 1.75, z + .37, .1, .1, .06, INK);
    }
    for (const [x, y, z] of [[24.4, 0, 28.4], [-33.4, 8, 8.4]]) for (let k = 0; k < 4; k++) { const q = k * PI / 2; a.box(x + Math.sin(q) * .35, y + .5, z + Math.cos(q) * .35, .6, .8, .6, k % 2 ? RED : BLUE, 'cloth', .5, q, 0); }
    // drifting scraps and the place cards the crane will carry
    for (let i = 0; i < 9; i++) a.sparkle(-30 + i * 8, 6 + (i % 4) * 7, -18 + (i % 3) * 16, 5, ['#ffffff', '#ffb0a0', '#ffe8a0'], 1.1, -.2);
    for (let k = 0; k < 7; k++) { const c = a.group(8, 30, -34, b => { b.box(0, 0, 0, .9, .6, .06, WHITE, 'cloth'); b.box(0, 0, .05, .5, .1, .02, INK); }); a.anim((dt, t) => { const q = t * .25 + k * TAU / 7; c.position.set(8 + Math.sin(q) * 17, 29 + Math.sin(q * 2 + k) * 2.5, -28 + Math.cos(q) * 9); c.rotation.set(Math.sin(t + k) * .3, q, Math.sin(t * 1.3 + k) * .3); }); }
  }

  return finish({
    id: 'origami', name: 'The Paper Valley', line: 'Fold or be folded.', cast: 'origami',
    theme: { sky: ['#c8708a', '#fff0d8'], fog: [58, 165], sun: '#ffe0b0', light: [.98, .9, .86], air: ['#ffb0a0', '#ffffff'], abyss: { type: 'cloud', colors: ['#d8a8a0', '#f4d8c0', '#fff6e4'] } },
    floorY: -16,
    palette: { top: '#f4ecd8', side: '#d8c4a4', under: '#a89478', trim: '#e85a4a', pattern: 'cloth' },
    skins: {
      white: { top: '#f6efdc', side: '#ddc9a8', under: '#a89478', trim: '#e85a4a', pattern: 'cloth' },
      village: { top: '#d4dca4', side: '#b0b878', under: '#808858', trim: '#fff6e4', pattern: 'cloth' },
      red: { top: '#e88272', side: '#c05a50', under: '#88382e', trim: '#fff6e4', pattern: 'cloth' },
      blue: { top: '#94c0dc', side: '#6492b8', under: '#42688a', trim: '#fff6e4', pattern: 'cloth' },
      gold: { top: '#ecc878', side: '#c49844', under: '#8a6a28', trim: '#fff6e4', pattern: 'cloth' },
      sheet: { top: '#fffaf0', side: '#e85a4a', under: '#e85a4a', trim: '#e85a4a', pattern: 'cloth' },
      ribbon: { top: '#e8687a', side: '#b03c58', under: '#782440', trim: '#ffe8a0', pattern: 'cloth' },
      torn: { top: '#c8b494', side: '#9a8468', under: '#6a5844', trim: '#fff6e4', wall: '#b09a7c', pattern: 'cloth' }
    },
    pieces: docked(pieces),
    flags: ['fold_b', 'fold_c', 'seal'],
    switches: [sw('fold_b', 'plate', 2.6, 0, 13.4, 'toggle'), sw('fold_b', 'plate', -22.6, 0, 19, 'toggle'), sw('fold_c', 'plate', 14.5, 0, 13.2, 'toggle'), sw('seal', 'plate', 31, 8, -7, 'hold', { need: 1 })],
    volumes: [],
    start: [34, 0, 32.6], exit: [34, 16, -31],
    portals: { in: { x: 34, y: 0, z: 35.4, yaw: PI }, out: { x: 34, y: 16, z: -33.6, yaw: 0 } },
    sites: {
      a: site(8, 0, 20, 18, 16), b: site(-26, 8, 14, 16, 14), c: site(12, 14, -16, 18, 14), top: site(-18, 24, -28, 10, 10),
      lm: site(9, 14, -21, 3, 3), hide: site(-30, -6, -4, 9, 9), npc: site(30.8, 0, 30), s0: site(6, 0, 12.4), s1: site(10, 14, -9.4)
    },
    graph: 'a|b > c > top',
    gates: [gate('g1', 2.4, 14.4, -21.5, -2.28, ['c']), gate('g2', -28.4, 8, -17, -2.95, ['c'])],
    zones: [{ x: -18, y: 24, z: -29, r: 5, pitch: .42, dist: 9 },      // look the crane in the eye
      { x: -28, y: 16, z: -24, r: 7, h: 9, yaw: 'path', pitch: .95 }, { x: -39.4, y: 1, z: -4, r: 6, h: 8, yaw: 'path', pitch: .95 }],
    checkpoints: [[34, 0, 32], [8, 0, 20], [-26, 8, 14], [12, 14, -16], [-18, 24, -28], [34, 8, -4], [34, 16, -30], [-30, -6, -4], [-21, 0, 17.5]],
    secrets: [[10, 14, -27.4], [-22, 0, 16], [37, 8, -8.4]],
    chests: [[-33, -6, -7], [-20, 0, 19], [11.4, 14, -27], [29.4, 8, -11.4]],
    find: { id: 'flat_chest', name: 'The Drawn Chest', at: [-28, 8, 16], r: 2, v: 'TRACE', p: { at: { x: -28, y: 8, z: 16 }, shape: [[-1.3, -1.1], [1.3, -1.1], [1.3, 1.1], [-1.3, 1.1], [-1.3, -1.1]], label: 'Walk the creases' } },
    props: ['paper boats', 'fortune folders', 'fan arches', 'inkstone blocks', 'paper lantern foxes'],
    mechanic: { id: 'hinge_fold', family: 'ground tilt' },
    art
  });
})();

export const MAPS = { kitchen, sky_pastures, shadow_roofs, game_orrery, titanwalk, origami };
