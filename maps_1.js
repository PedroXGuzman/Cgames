// Packet 1 of the map catalog (CONTRACT3_MAPS 12): birthday, sky_stalk, river_sea, game_dice, blades, anvil.
// Pure data plus art(a). Art has no collision; anything that would cross a walkway is dropped by `safe`.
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
    else if (p.k === 'lift') { const n = Math.ceil(Math.hypot(...p.to) / .8); for (let i = 0; i <= n; i++) rect(p.x + p.to[0] * i / n, p.y + p.to[1] * i / n, p.z + p.to[2] * i / n, p.w, p.d); }
    else if (p.k === 'zip') line(p.a, p.b, 1.2);
    else if (p.k === 'ladder') { for (let y = p.y0; y <= p.y1; y += .8) rect(p.x + Math.sin(p.yaw) * .4, y, p.z + Math.cos(p.yaw) * .4, 1.4, .6, p.yaw); }
  }
  return grid;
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
   1. birthday: a four-tier cake with a bite out of it. Climb round it, over it and into it.
   ===================================================================================================== */
const birthday = (() => {
  // visible floor plus an unseen sticky skin just over it: deep frosting, drawn by the art
  const frosted = p => {
    const q = { ...p, hide: true, surf: 'sticky' };
    if (p.k === 'ramp') { q.a = [p.a[0], p.a[1] + .012, p.a[2]]; q.b = [p.b[0], p.b[1] + .012, p.b[2]]; }
    else if (p.k === 'path') q.pts = p.pts.map(v => [v[0], v[1] + .012, v[2]]);
    else q.y = p.y + .012;
    delete q.id;
    return [{ ...p, skin: 'frost' }, q];
  };
  const pieces = [
    // the tablecloth where you arrive
    deck(0, 0, 34, 16, 12, { skin: 'cloth' }),
    // to the plate edge: the short wade through frosting, or the long way round on wafer strips
    ...frosted(ramp([-6, 0, 29], [-17, 2, 19], 4.6, { flatB: 3 })),
    path([[-7.5, 0, 36], [-22, 0, 37], [-33, 2, 24], [-30, 2, 17]], 3, { skin: 'wafer', look: 'plank', open: true }),
    disc(-32.6, 1, 31.9, 1.9, { skin: 'icing', open: true }),
    disc(-23, 2, 14, 9.6, { skin: 'board' }),                                    // A plate edge
    // icing-drip stair up the side of the cake
    stairs([[7, 0, 30], [22, 4, 28], [22, 8, 16.8]], 3.2, { skin: 'icing', rail: 'both' }),
    deck(22, 8, 10, 16, 14, { skin: 'mint' }),                                   // B second tier
    // into the cake: the sponge room
    stairs([[-14, 2, 14], [-8, 5, 12], [-4, 8, 2], [0, 8, 2]], 3, { skin: 'icing', rail: 'both' }),
    room(4, 8, 2, 10, 10, { h: 4, roof: 'flat', skin: 'crumb', doors: [{ side: 'w', at: 0, w: 3.2 }, { side: 'n', at: -3, w: 3.2 }] }),
    { k: 'door', a: [7.8, 8, 2], ayaw: -PI / 2, b: [15.2, 8, 8], byaw: PI / 2, color: '#ff7aa8' },
    deck(1, 8, -5.5, 8, 5, { skin: 'crumb' }),                                   // the porch behind it
    ...frosted(path([[4, 8, -6], [10, 8, -2], [15, 8, 4.5]], 3.2)),              // frosting ledge round the cake
    ladder(-2, -6.5, 8, 14, 0, { when: { flag: 'sugar' }, style: 'rope' }),
    // two candy-cane bridges up to the third tier
    bridge([24, 8, 3.5], [12.8, 11, -8.6], 3, { skin: 'candy', sag: .25 }),
    disc(12, 11, -10, 2.6, { skin: 'icing' }),
    bridge([11, 11, -10.6], [-1.5, 14, -18], 3, { skin: 'candy', sag: .3 }),
    deck(-10, 14, -14, 18, 14, { skin: 'cream' }),                               // C third tier
    // the spiral from the plate up the cake's shoulder
    deck(-27.5, 2, 5.5, 4, 6, { skin: 'board' }),
    helix(-28, -4, 7, 3.5, 2, 14, 0, -PI * 1.5, { skin: 'wafer', look: 'stairs', flat: .55 }),
    deck(-19.6, 14, -6.3, 3, 3.6, { skin: 'icing' }),
    // round the crown tier to the candles
    helix(3, -28, 8.2, 3.2, 14, 22, -.52, 3.66, { skin: 'icing', look: 'stairs' }),
    deck(3, 22, -34.8, 3.2, 3.4, { skin: 'icing' }),
    disc(3, 22, -28, 6, { skin: 'icing' }),                                      // T candle crown
    deck(-3.5, 22, -28, 6, 5, { skin: 'icing' }),                                // the ledge behind the great candle
    column(-1.6, -28, 22, 31, .9, { hide: true }),
    // down: the zip from the crown, the switchback stair, and the ribbon path home
    zip([0, 22, -23.5], [-30, 4, -30], { shortcut: true }),
    stairs([[-18, 14, -11], [-20.2, 14, -12.6], [-23, 11.5, -25], [-24, 9, -38], [-37, 4, -38], [-32.5, 4, -32]], 3, { skin: 'wafer', rail: 'both' }),
    disc(-29, 4, -30, 6, { skin: 'board' }),                                     // X doily jetty
    path([[-29, 4, -25.5], [-31, 4, -17], [-41, 4, -12], [-41, 2, 4], [-31, 2, 12]], 3, { skin: 'ribbon', look: 'plank', when: { flag: 'ribbon', on: true }, shortcut: true }),
    zip([-26, 4, -27], [-4, 0, 30], { shortcut: true, when: { flag: 'ribbon' } }),
    // the larder under the plate
    deck(13, 0, 34, 11, 3, { skin: 'wafer' }),
    ladder(18.8, 34, -6, 0, PI / 2),
    room(24, -6, 34, 10, 10, { h: 4, walls: 'nes', roof: 'flat', skin: 'larder', doors: [{ side: 'n', at: 0, w: 3.6 }] }),
    deck(24, -6, 23, 3.6, 12, { skin: 'larder' }),
    ladder(24, 17.45, -6, 8, 0, { when: { flag: 'larder' }, shortcut: true })
  ];
  const { sites, marks, terraces } = places({
    a: [-23, 2, 14, 14, 12], b: [22, 8, 10, 16, 14], c: [-10, 14, -14, 18, 14], top: [3, 22, -28, 6, 6],
    lm: [-4.5, 22, -28, 4, 4], hide: [24, -6, 34, 8, 8], npc: [-5, 0, 31, 3, 3], s0: [7, 0, 30, 3, 3], s1: [22, 8, 16.4, 3, 3]
  }, { in: [0, 0, 38.4], out: [-29, 4, -33] });
  const grid = walkIndex(pieces);

  function art(a) {
    const s = kitFor(a, grid);
    const WHITE = '#fff6f2', PINK = '#ff7aa8', BLUE = '#7ad8e8', JAM = '#d8334a', SPONGE = '#f2c070', SPONGE2 = '#dc9c50', GOLD = '#ffd66a';
    const candle = (x, y, z, h, c, r = .2, lit = true) => {
      if (!s.free(x, y + h / 2, z, .5, h + .8, .5)) return false;
      a.box(x, y + h / 2, z, r * 2, h, r * 2, c, 'cloth');
      for (let k = 0; k * .42 < h - .2; k++) a.box(x, y + .25 + k * .42, z, r * 2 + .05, .09, r * 2 + .05, WHITE, 'plain', 0, 0, .14);
      a.box(x, y + h + .1, z, .06, .22, .06, '#3a2a1a');
      if (lit) { a.glow(x, y + h + .34, z, .2, .34, .2, '#ffb02e', 0, .8, 0); a.glow(x, y + h + .42, z, .1, .24, .1, '#fff2b0'); }
      return true;
    };
    // a tier of cake: sponge wedges, two jam seams, a cream rim with drips and a ring of candles
    const shadeOf = { '#ff9cc0': '#f488b0', '#bfeaf0': '#a8dce6', '#fff2e8': '#f6e4da', '#d8b8f4': '#c8a4ec' };
    const tier = (cx, cz, r, y0, y1, sponge, icing, candles) => {
      const n = Math.round(TAU * r / 2.5), cut = [];
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU, sx = Math.sin(t), cz_ = Math.cos(t), w = TAU * r / n * 1.04, H = y1 - y0;
        const at = q => [cx + sx * q, cz + cz_ * q];
        const [x, z] = at(r - 1.3);
        const ok = s.box(x, (y0 + y1) / 2 - .02 - (i % 2) * .004, z, w, H - .04, 2.6, i % 2 ? sponge : shadeOf[sponge], 'snow', 0, t, 0);
        cut[i] = !ok;
        if (!ok) continue;
        for (const [f, c, th] of [[.34, JAM, .42], [.67, GOLD, .26]]) { const [jx, jz] = at(r + .03); s.box(jx, y0 + H * f, jz, w, th, .12, c, 'plain', 0, t, 0); }
        const [ix, iz] = at(r - .55);
        s.box(ix, y1 - .2 - (i % 3) * .004, iz, w, .36, 1.3, icing, 'snow', 0, t, 0);
        const drip = .5 + ((i * 7) % 5) * .38, [dx, dz] = at(r + .12);
        s.box(dx + cz_ * .4, y1 - drip / 2 - .12, dz - sx * .4, .7, drip, .24, icing, 'snow', 0, t, 0);
        const [px, pz] = at(r - .45);
        if (i % 2 === 0) { s.box(px, y1 + .14, pz, .62, .3, .62, WHITE, 'snow', 0, t + .7, 0); s.box(px, y1 + .34, pz, .34, .26, .34, icing, 'snow', 0, t, 0); }
        else if (candles) candle(px, y1 - .02, pz, 1 + (i % 3) * .35, [PINK, BLUE, GOLD, '#9aff8a'][(i >> 1) % 4], .17);
      }
      // the inside of the cake, and the cut faces where a bite was taken
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n * TAU, len = r - 2.4, w = TAU * len / n * 1.2, x = cx + Math.sin(t) * len / 2, z = cz + Math.cos(t) * len / 2;
        s.box(x, y1 - .5 - (i % 5) * .012, z, w, .8, len, SPONGE, 'sand', 0, t, 0);
        const j = (i + 1) % n;
        if (cut[i] !== cut[j]) {
          const q = (i + 1) / n * TAU, H = y1 - y0;
          for (const [f0, f1, c] of [[0, .3, SPONGE2], [.3, .38, JAM], [.38, .64, SPONGE], [.64, .72, WHITE], [.72, .93, SPONGE2], [.93, 1, icing]]) s.box(cx + Math.sin(q) * (len / 2 + .6), y0 + H * (f0 + f1) / 2, cz + Math.cos(q) * (len / 2 + .6), .34, H * (f1 - f0), len - 1.2, c, 'sand', 0, q, 0);
        }
      }
    };
    tier(-4, -8, 22, -6.4, 1.5, '#ff9cc0', WHITE, true);
    tier(-2, -12, 15, 1.5, 7.5, '#bfeaf0', PINK, true);
    tier(-9, -15, 10.5, 7.5, 13.5, '#fff2e8', BLUE, true);
    tier(3, -28, 5.8, 13.5, 21.5, '#d8b8f4', WHITE, false);

    // the cake stand: a silver plate and a fat stem going down to the table
    for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; s.box(-4 + Math.sin(t) * 23.6, -6.7, -8 + Math.cos(t) * 23.6, TAU * 23.6 / 40 * 1.05, .6, 3.2, i % 2 ? '#dfe4f4' : '#c2c8e0', 'metal', 0, t, 0); }
    drum(s, -4, -8, -7.4, -6.6, 22.4, '#b4bad4', 'metal');
    drum(s, -4, -8, -12.6, -7.3, 6, '#cdd3ea', 'metal'); drum(s, -4, -8, -12.8, -12, 10, '#b4bad4', 'metal');
    // the party table, far below: a checked cloth
    for (let i = -5; i <= 4; i++) for (let j = -5; j <= 4; j++) if ((i + j) & 1) a.box(i * 10 + 5, -13.4, j * 10 + 5, 10, .2, 10, '#e8586a', 'cloth'); else a.box(i * 10 + 5, -13.42, j * 10 + 5, 10, .2, 10, '#fbe6ea', 'cloth');

    // the hundredth candle: the tallest thing on the crown
    for (let k = 0; k < 9; k++) a.box(-1.6, 22 + .65 + k * 1.3, -28, 1.5, 1.3, 1.5, k % 2 ? WHITE : '#e8334a', 'cloth', 0, k * .12, 0);
    a.box(-1.6, 34, -28, .14, .8, .14, '#3a2a1a');
    a.glow(-1.6, 35.3, -28, 1.3, 2, 1.3, '#ff8a2a', 0, .6, 0); a.glow(-1.6, 36, -28, .8, 1.8, .8, '#ffd23a', 0, 1.4, 0); a.glow(-1.6, 35, -28, .5, .9, .5, '#fff8d0');
    a.fire(-1.6, 36.2, -28, ['#ff8a2a', '#ffd23a'], 2.4);
    a.smoke(-1.6, 38, -28, ['#d8c8e8', '#fff0f8'], .7);
    // little candles round the crown
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU + .2; candle(3 + Math.sin(t) * 5.6, 22, -28 + Math.cos(t) * 5.6, .9, [GOLD, PINK, BLUE][i % 3], .14); }

    // floor work: piped borders and doilies, so each room of the party reads at a glance
    ring(a, -23, 2, 14, 8.6, PINK, 36, .5); ring(a, -23, 2, 14, 7.6, WHITE, 36, .18);
    for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; a.box(-23 + Math.sin(t) * 9.1, 2.008, 14 + Math.cos(t) * 9.1, .7, .012, .7, WHITE, 'cloth', 0, t + PI / 4, 0); }
    spokes(a, -23, 2, 14, 2, 5.6, '#ffc8da', 8, .5); ring(a, -23, 2, 14, 2, PINK, 16, .5);
    // B: the party table laid on a mint cake board, with a plate where the guests stand
    for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) if ((i + j) & 1) a.box(15 + i * 2, 8.006, 4 + j * 2, 2, .01, 2, '#9ad8c0', 'cloth');
    ring(a, 22, 8, 10, 5.2, WHITE, 36, .7); ring(a, 22, 8, 10, 4.2, PINK, 36, .18); ring(a, 22, 8, 10, 6.1, GOLD, 40, .12);
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.box(22 + Math.sin(t) * 2.6, 8.012, 10 + Math.cos(t) * 2.6, .9, .012, .34, [PINK, BLUE, GOLD][i % 3], 'plain', 0, t, 0); }
    // C: a great piped rosette on the cream, sprinkles all round it
    for (let i = 0; i < 66; i++) { const t = i * .24, r = .6 + i * .085; a.box(-10 + Math.sin(t) * r, 14.006 + (i % 3) * .001, -14 + Math.cos(t) * r, .75, .012, .42, i % 9 < 5 ? '#ff9cc0' : '#ffc4da', 'snow', 0, t + PI / 2, 0); }
    for (let i = 0; i < 30; i++) { const x = -10 + a.rr(-8.4, 8.4), z = -14 + a.rr(-6.4, 6.4); a.box(x, 14.016, z, .46, .016, .13, a.pick([BLUE, GOLD, '#7ad87a', '#c87aff']), 'plain', 0, a.rr(0, PI), 0); }
    // strawberries, cherries and meringues crowd the edges of every room
    const berry = (x, y, z, q) => { if (!s.free(x, y + q * .6, z, q * 1.1, q * 1.3, q * 1.1)) return; a.box(x, y + q * .62, z, q, q * .8, q, '#e8334a', 'scale', 0, q * 7, 0); a.box(x, y + q * .18, z, q * .62, q * .36, q * .62, '#c8203c', 'scale', 0, q * 7, 0); a.box(x, y + q * 1.08, z, q * .8, q * .16, q * .8, '#4ab04a', 'leaf', 0, q * 3, 0); a.box(x, y + q * 1.24, z, q * .2, q * .3, q * .2, '#3a8a3a', 'leaf'); };
    const meringue = (x, y, z, q, c) => { if (!s.free(x, y + q * .7, z, q, q * 1.4, q)) return; for (let k = 0; k < 4; k++) a.box(x, y + q * (.18 + k * .32), z, q * (1 - k * .22), q * .34, q * (1 - k * .22), k % 2 ? WHITE : c, 'snow', 0, k * .6, 0); };
    for (let i = 0; i < 22; i++) { const t = i / 22 * TAU; (i % 3 ? meringue : berry)(-23 + Math.sin(t) * 10.5, 1.5, 14 + Math.cos(t) * 10.5, i % 3 ? .9 : 1.25, PINK); }
    for (let i = 0; i < 9; i++) { (i % 2 ? meringue : berry)(31, 8, 3.6 + i * 1.6, i % 2 ? 1 : 1.4, BLUE); (i % 2 ? berry : meringue)(14.4 + i * 2, 8, 18, i % 2 ? 1.2 : .9, PINK); }
    for (let i = 0; i < 10; i++) { (i % 2 ? meringue : berry)(-19 + i * 2, 14, -22, i % 2 ? 1 : 1.5, PINK); (i % 2 ? berry : meringue)(-.1, 14, -20 + i * 1.4, i % 2 ? 1.1 : .8, BLUE); }
    ring(a, 3, 22, -28, 4.6, GOLD, 24, .24); spokes(a, 3, 22, -28, 1, 4.2, WHITE, 10, .24);
    // the tablecloth underfoot
    for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) if ((i + j) & 1) a.box(i * 2.2, .008, 34 + j * 2.3, 2.2, .012, 2.3, '#e8586a', 'cloth');

    // deep frosting: dollops and swirls on the sticky stretches (you wade them)
    const dollop = (x, y, z, q) => { a.box(x, y + q * .18, z, q, q * .36, q, '#ffd0e2', 'snow', 0, q * 9, 0); a.box(x, y + q * .42, z, q * .6, q * .26, q * .6, WHITE, 'snow', 0, q * 5, 0); a.box(x, y + q * .6, z, q * .28, q * .18, q * .28, '#ffd0e2', 'snow', 0, q * 3, 0); };
    for (let i = 0; i < 46; i++) { const u = a.R(), e = a.rr(-1.9, 1.9); const x = -6 - 11 * u, z = 29 - 10 * u, y = Math.min(2, 2 * u * 14.9 / 11.9); dollop(x + e * .66, y - .06, z - e * .75, a.rr(.2, .46)); }
    for (let i = 0; i < 30; i++) { const u = a.R(), first = a.R() < .5, x = first ? 4 + 6 * u : 10 + 5 * u, z = first ? -6 + 4 * u : -2 + 6.5 * u; dollop(x + a.rr(-.9, .9), 8 - .04, z + a.rr(-.9, .9), a.rr(.2, .4)); }

    // candy canes hold the bridges up; icing swags hang from their rails
    const cane = (x, y0, y1, z, turn) => { for (let k = 0, y = y0; y < y1; y += .6, k++) s.box(x, y + .3, z, .55, .6, .55, k % 2 ? WHITE : '#e8334a', 'cloth'); s.box(x + Math.sin(turn) * .45, y1 + .25, z + Math.cos(turn) * .45, .55, .55, 1.3, '#e8334a', 'cloth', 0, turn, 0); s.box(x + Math.sin(turn) * 1, y1 - .2, z + Math.cos(turn) * 1, .55, .7, .55, WHITE, 'cloth'); };
    cane(26, 1.5, 11, 3, -2.3); cane(21.6, 1.5, 11, 1, .8); cane(14.4, 1, 14, -12, -2.3); cane(10, 1, 14, -7.4, .8); cane(.6, 7.5, 17, -20.2, -2.3); cane(-.8, 7.5, 17.4, -15.4, .8);

    // the sponge room: a table with the missing slice, a lantern, shelves of sprinkles
    for (const [x, z] of [[0, -2.2], [8, 6.2]]) { a.glow(x, 11.1, z, .5, .6, .5, '#ffd27a'); a.box(x, 11.45, z, .7, .12, .7, '#8a5a32', 'wood'); a.box(x, 11.8, z, .06, .6, .06, '#3a2a1a'); }
    for (let i = 0; i < 6; i++) a.box(3.4 + i * .7, 10.9 + (i % 2) * .08, -2.2, .4, .5, .4, [PINK, BLUE, GOLD][i % 3], 'metal'); a.box(6, 10.55, -2.2, 6, .12, .5, '#8a5a32', 'wood');
    a.box(7.9, 10.75, -2.2, 1, .2, .42, SPONGE, 'sand'); a.box(7.9, 10.93, -2.2, 1, .14, .42, JAM); a.box(7.9, 11.1, -2.2, 1, .2, .42, PINK, 'snow');

    // the larder under the plate: jars, a cheese wheel, sacks of sugar
    for (let i = 0; i < 6; i++) { const x = 20.6 + i * 1.5; s.box(x, -4.5, 38.1, 1, 1.2, .8, ['#e8a0b8', '#a8d8e8', '#f4d080'][i % 3], 'metal'); s.box(x, -3.8, 38.1, .7, .2, .6, '#8a5a32', 'wood'); }
    s.box(24, -5.2, 38.2, 9, .14, 1.1, '#8a5a32', 'wood');
    for (const [x, z, q] of [[27.8, 36.6, 1.1], [27.6, 38, .9], [20.4, 30.4, 1]]) { s.box(x, -6 + q / 2, z, q, q, q, '#e8dcc8', 'cloth', 0, q, 0); s.box(x, -6 + q + .15, z, q * .5, .3, q * .5, '#c8b898', 'cloth', 0, q, .2); }
    drum(s, 27.6, 30.6, -6, -5.2, 1, '#f4c84a', 'sand'); a.glow(20.2, -3.6, 37.4, .3, .4, .3, '#ffd27a');

    // the cake knife stuck by the start, a fork to match, paper crowns and gumdrop boulders
    for (let k = 0; k < 8; k++) s.box(-10.2 - k * .12, .2 + k * .75, 27.6, .9 - k * .05, .76, .16, '#dfe4f4', 'metal', 0, .5, .16);
    s.box(-11.3, 6.8, 27.6, .7, 2.2, .5, '#e8334a', 'cloth', 0, .5, .16);
    const gum = (x, y, z, q, c) => { s.box(x, y + q * .3, z, q * 1.2, q * .6, q * 1.2, c, 'snow', 0, q, 0); s.box(x, y + q * .72, z, q * .9, q * .4, q * .9, c, 'snow', 0, q + .5, 0); s.box(x, y + q, z, q * .5, q * .3, q * .5, c, 'snow', 0, q, 0); };
    for (const [x, y, z, q, c] of [[-13, -.1, 38, 1.4, '#ff5a8a'], [10, -.1, 39, 1.8, '#5ad8ff'], [-31.5, 1.4, 8, 1.6, '#9aff8a'], [-33, 1.4, 19.5, 1.3, '#ffd23d'], [31, 7.6, 2, 1.5, '#c87aff'], [-20.6, 13.6, -22.4, 1.5, '#ff5a8a'], [-36.5, 3.6, -33, 1.7, '#5ad8ff'], [-24, 3.6, -33.6, 1.2, '#ffd23d']]) gum(x, y, z, q, c);
    // presents round the plate, with ribbons and bows
    const present = (x, y, z, q, c, rib, turn) => { s.box(x, y + q / 2, z, q, q, q, c, 'cloth', 0, turn, 0); s.box(x, y + q / 2, z, q * .2, q + .06, q + .06, rib, 'plain', 0, turn, 0); s.box(x, y + q / 2, z, q + .05, q + .05, q * .2, rib, 'plain', 0, turn, 0); s.box(x - .2 * q, y + q + .18 * q, z, q * .34, .2 * q, q * .2, rib, 'cloth', 0, turn, .5); s.box(x + .2 * q, y + q + .18 * q, z, q * .34, .2 * q, q * .2, rib, 'cloth', 0, turn, -.5); };
    present(34, -13.2, 26, 7, '#7a5ad8', GOLD, .4); present(36, -6.2, 27, 4, '#ff7aa8', WHITE, .9); present(-38, -13.2, 34, 8, '#3fb6c9', '#ff5a8a', .2);
    present(38, -13.2, -20, 11, '#e8485a', GOLD, .7); present(36, -2.2, -21, 5, '#9aff8a', '#7a5ad8', .2); present(18, -13.2, -40, 6, '#ffd23d', '#e8334a', 1.1);
    present(-18, -13.2, -38, 9, '#ff7aa8', BLUE, .5); present(30, 3.5, 16.5, 1.2, '#3fb6c9', GOLD, .3);
    // balloons bob beyond the table, tied down with string
    [[-38, 17, -8, PINK], [-35, 22, -36, BLUE], [30, 24, -30, GOLD], [38, 18, 2, '#9aff8a'], [18, 30, -42, '#c87aff'], [-26, 28, -41, '#ff5a5a'], [34, 12, 34, BLUE]].forEach(([x, y, z, c], i) => {
      const g = a.group(x, y, z, b => { b.box(0, 0, 0, 2.6, 3.2, 2.6, c, 'cloth'); b.box(0, 0, 0, 3.1, 2.4, 2, c, 'cloth'); b.box(0, 0, 0, 2, 2.4, 3.1, c, 'cloth'); b.box(0, -1.8, 0, .5, .4, .5, c, 'cloth'); for (let k = 0; k < 7; k++) b.box(Math.sin(k) * .2, -2.4 - k * .8, 0, .08, .85, .08, WHITE); b.box(-.7, .8, 1.56, .5, .8, .04, WHITE); });
      a.anim((dt, t) => { g.position.y = y + Math.sin(t * .7 + i) * .8; g.rotation.z = Math.sin(t * .5 + i * 2) * .08; });
    });
    // bunting from the great candle out to poles
    for (const [px, py, pz] of [[-21, 26, -30], [21, 25, -22], [16, 29, -38]]) {
      cord(a, [-1.6, 31, -28], [px, py, pz], '#f4ecd8', .08, 1.6, 1.4);
      for (let i = 1; i < 12; i++) { const u = i / 12; a.box(-1.6 + (px + 1.6) * u, 31 + (py - 31) * u - Math.sin(u * PI) * 1.6 - .42, -28 + (pz + 28) * u, .55, .65, .08, [PINK, BLUE, GOLD, '#9aff8a'][i % 4], 'cloth', 0, Math.atan2(px + 1.6, pz + 28) + PI / 2, 0); }
      for (let y = -13; y < py; y += 2) s.box(px, y + 1, pz, .4, 2, .4, (y & 2) ? WHITE : '#e8334a', 'cloth');
    }
    // switches get a plate to stand by
    for (const [x, y, z] of [[-3.5, 14, -9], [27.5, -6, 31], [-32.5, 4, -29]]) ring(a, x, y, z, .9, GOLD, 12, .18);
    a.sparkle(-10, 18, -14, 9, [PINK, GOLD, BLUE], 3, -.5);
    a.sparkle(-23, 6, 14, 8, [WHITE, PINK], 2, -.4);
  }

  return {
    id: 'birthday', name: 'The Birthday Siege', line: 'She is a hundred today. Somebody bit her cake.',
    theme: { sky: ['#4a2a8a', '#ffc0d4'], fog: [48, 135], sun: '#fff0d8', light: [.96, .84, .9], air: ['#ff5a8a', '#ffd23d', '#5ad8ff', '#7aff9a'], abyss: { type: 'cloud', colors: ['#b878b8', '#e8a8c8', '#ffe4ec'] } },
    floorY: -16,
    palette: { top: '#f6dcae', side: '#e8a860', under: '#a86a3a', trim: '#fff6f2', pattern: 'sand' },
    skins: {
      cloth: { top: '#fbe6ea', side: '#e8a0b0', under: '#a85a70', trim: '#ffffff', pattern: 'cloth' },
      frost: { top: '#ffa8c8', side: '#e87098', under: '#a84a6a', trim: '#ffe0ec', pattern: 'snow' },
      board: { top: '#f4e4f0', side: '#c8b0d0', under: '#8a6a98', trim: '#ffd66a', pattern: 'cloth' },
      wafer: { top: '#e8b868', side: '#b87a38', under: '#7a4a20', trim: '#fff0c8', pattern: 'wood' },
      icing: { top: '#fdf0f4', side: '#ff98b8', under: '#c8607e', trim: '#ffffff', pattern: 'snow' },
      mint: { top: '#bce8d4', side: '#f0c078', under: '#8a5428', trim: '#fff6f2', pattern: 'cloth' },
      cream: { top: '#fff0dc', side: '#e8a860', under: '#8a5428', trim: '#ff8ab8', pattern: 'snow' },
      crumb: { top: '#eeb870', side: '#c8844a', under: '#7a4a28', trim: '#ffd8e4', pattern: 'sand', wall: '#f0c484', roof: '#ff8ab0' },
      candy: { top: '#f8f0f0', side: '#e8485a', under: '#a82a3a', trim: '#ff5a6a', pattern: 'cloth' },
      ribbon: { top: '#8a6ad8', side: '#6a4ab0', under: '#4a2a80', trim: '#ffd66a', pattern: 'cloth' },
      larder: { top: '#b88a5a', side: '#8a5a38', under: '#4a2a18', trim: '#e8c898', pattern: 'wood', wall: '#c89a68', roof: '#9a6a40' }
    },
    pieces,
    flags: ['sugar', 'larder', 'ribbon'],
    switches: [
      { flag: 'sugar', k: 'lever', at: [-3.5, 14, -9], mode: 'once' },
      { flag: 'larder', k: 'lever', at: [27.5, -6, 31], mode: 'once' },
      { flag: 'ribbon', k: 'bell', at: [-32.5, 4, -29], mode: 'once' }
    ],
    volumes: [], lights: [],
    start: [0, 0, 33], exit: [-29, 4, -30],
    checkpoints: [[0, 0, 33], [-23, 2, 14], [22, 8, 10], [-10, 14, -14], [3, 22, -28], [-29, 4, -30]],
    sites, marks, terraces, graph: 'a+b > c > top',
    gates: [gate('g1', -19.6, 14, -6.9, 3, 0, ['a', 'b']), gate('g2', -.6, 14, -17.5, 3.4, -2.42, ['a', 'b']), gate('g3', .2, 14, -20.3, 3.4, 1.22, ['c'])],
    zones: [
      { x: 0, y: 0, z: 34, r: 8, pitch: .6, dist: 8.6 },
      { x: -28, y: 8, z: -4, r: 10, h: 7, yaw: 'path', pitch: .82, dist: 7.6 },
      { x: 3, y: 18, z: -28, r: 10.5, h: 5, yaw: 'path', pitch: .82, dist: 7.6 }
    ],
    secrets: [[-32.6, 1, 31.9], [-5.4, 22, -28], [27, -6, 37]],
    chests: [[-29.5, 2, 12], [28, 8, 15], [-17, 14, -19], [7.6, 8, -1]],
    find: { id: 'birthday_present', name: 'The Present That Hops', at: [28.2, 8, 5.5], r: 2, v: 'POSE', p: { seq: [1] } },
    mechanic: { id: 'deep_frosting', family: 'sticky' },
    props: ['gumdrop boulders', 'sugar piping rails', 'paper crowns', 'fallen presents', 'party popper pads', 'hundred candles', 'cake knife', 'candy canes'],
    cast: 'birthday', hazard: null,
    arrive: { style: 'walk', name: 'The candle door', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the candle door', prop() {} },
    art
  };
})();

/* =====================================================================================================
   2. sky_stalk: one beanstalk as thick as a tower. Out on leaves, back into the trunk, up into cloud.
   ===================================================================================================== */
const sky_stalk = (() => {
  const vine = (pts, w = 3, o) => stairs(pts, w, { skin: 'vine', rail: 'both', ...o });
  const tight = (a, b) => bridge(a, b, 2.4, { skin: 'tendril', sag: .3 });
  const rest = (x, y, z) => disc(x, y, z, 2.8, { skin: 'young', tilt: { max: .12, by: 'weight' } });   // a leaf that tips under you
  const pieces = [
    disc(0, 0, 34, 6.6, { skin: 'soil' }),                                       // S root gate
    vine([[-5, 0, 32], [-16, 2, 29], [-19, 4, 22], [-19, 4, 19]], 3.2),
    disc(-18, 4, 12, 10, { skin: 'leaf' }),                                      // A first leaf
    // into the trunk
    vine([[-10, 4, 9], [-7, 4, 7], [2, 8, 0], [2, 8, -4.5]]),
    room(2, 8, -8, 9, 9, { h: 4, skin: 'trunk', doors: [{ side: 's', at: 0, w: 3.2 }, { side: 'e', at: -1.2, w: 3.2 }, { side: 'n', at: 0, w: 3.2 }] }),
    deck(2, 8, -1.8, 7, 3.6, { skin: 'trunk' }),                                 // the porch
    deck(2, 8, -14.5, 4, 4, { skin: 'young' }),                                  // behind the stalk
    deck(8.5, 8, -8.5, 5, 2.2, { skin: 'trunk' }),
    helix(12, -15, 4.5, 3, 8, 14, 0, -PI * 1.5, { skin: 'vine', look: 'branch' }),
    deck(16.2, 14, -11.2, 3.4, 7.6, { skin: 'trunk' }),
    disc(20, 14, -2, 10, { skin: 'bark' }),                                      // B knot hollow
    // the lift up the hollow of the stalk (wakes when the sap tap is hit)
    lift(-.3, 8.06, -10, 3, 3, [0, 15.94, 0], { skin: 'young', mode: 'call', when: { flag: 'sap' } }),
    deck(1.8, 24, -10, 1.7, 3, { skin: 'young' }),
    path([[-1.2, 24, -10], [-9, 24, -16]], 3, { skin: 'vine', look: 'branch' }),
    // the long vine switchback round the outside
    vine([[13, 14, 2], [9, 14, 2], [-7, 18, 5], [-20, 21, 1], [-20, 24, -10], [-18, 24, -13]]),
    disc(-16, 24, -20, 10.2, { skin: 'leaf2' }),                                 // C sag leaf
    // up round the cloud bud
    path([[-7, 24, -20], [1.5, 24, -23], [-2.4, 24, -34]], 3, { skin: 'vine', look: 'branch' }),
    helix(6, -34, 8.4, 3.2, 24, 36, -PI / 2, -PI * 1.5, { skin: 'vine', look: 'branch' }),
    deck(6, 36, -26.8, 3.2, 3.6, { skin: 'young' }),
    disc(6, 36, -34, 6, { skin: 'bud' }),                                        // T cloud bud
    // the tightrope home: four vines and three tipping leaves
    tight([.5, 36, -35], [-17, 35, -27]), rest(-19, 35, -26),
    tight([-20.5, 35, -24.6], [-36.5, 33, -11.4]), rest(-38, 33, -10),
    tight([-37, 33, -8], [-27.6, 31, 10]), rest(-27, 31, 12),
    tight([-28.2, 31, 14.2], [-36.5, 30, 31]),
    disc(-38, 30, 35, 5.5, { skin: 'young' }),                                   // X tendril curl
    zip([-41.4, 30, 36.5], [13, 14, 5], { shortcut: true }),
    pad(-9.5, 4, 14, [12.5, 14, 4], { h: 5, kind: 'leaf' }),
    zip([-23, 24, -16], [-25, 4, 8], { shortcut: true }),                        // the vine slide
    // the sagging leaf: walk out to the tip and it lowers you to the hidden one
    deck(-31.5, 4, 12, 9, 6, { skin: 'young', tilt: { max: .45, by: 'weight', pivot: 'e' } }),
    disc(-38.5, 0, 12, 3.2, { skin: 'leaf2' }),
    pad(-40, 0, 12, [-24, 4, 12], { h: 4, kind: 'leaf' }),
    // down among the roots
    vine([[5, 0, 30], [14, -3, 30], [17, -6, 22.5], [16, -6, 18], [11.5, -6, 18]], 3, { skin: 'root' }),
    room(8, -6, 18, 10, 10, { h: 4, roof: 'cave', skin: 'roots', doors: [{ side: 'n', at: 0, w: 3.6 }, { side: 'e', at: 0, w: 3.2 }] }),
    deck(6, -6, 6, 5, 15, { skin: 'roots' }),
    ladder(5, .45, -6, 8, 0, { style: 'vine' }),
    path([[15.5, -6, 18], [18, -6, 10.3]], 3, { skin: 'root' }),
    lift(18, -5.94, 9, 3, 3, [0, 19.94, 0], { skin: 'young', mode: 'call', when: { flag: 'vine' }, shortcut: true })
  ];
  const { sites, marks, terraces } = places({
    a: [-18, 4, 12, 14, 14], b: [20, 14, -2, 14, 14], c: [-16, 24, -20, 14, 14], top: [6, 36, -34, 6, 6],
    lm: [2, 8, -6, 4, 4], hide: [-38.5, 0, 12, 4, 4], npc: [-3.5, 0, 32, 3, 3], s0: [13, 14, 2, 3, 3], s1: [-18, 24, -13, 3, 3]
  }, { in: [0, 0, 38], out: [-38, 30, 38] });
  const grid = walkIndex(pieces);

  function art(a) {
    const s = kitFor(a, grid);
    const G = ['#1f5a36', '#2a7038', '#3a8a3a', '#4aa03c', '#62b640', '#7ecb46'], VEIN = '#d8f890', BARK = '#5a7a30', DEW = '#e8fbff';
    const tint = y => G[Math.max(0, Math.min(5, Math.floor((y + 16) / 12)))];
    const CX = 2, CZ = -8;
    // the stalk: a solid core below the hollow and above the lift, twisting vines all the way
    for (let y = -20; y < 4; y += 4) drum(s, CX, CZ, y, y + 4.05, 5.2, tint(y), 'bark', y * .11);
    drum(s, CX, CZ, 4, 7.3, 4.9, tint(8), 'bark', .2);
    for (let y = 28; y < 56; y += 4) drum(s, CX, CZ, y, y + 4.05, Math.max(2.2, 4.6 - (y - 28) * .075), tint(y), 'bark', y * .11);
    for (let k = 0; k < 6; k++) for (let i = 0, y = -20; y < 58; y += 1.15, i++) {
      const t = k * TAU / 6 + y * .12, thin = Math.max(.4, 1 - Math.max(0, y - 30) * .022), R = 5.7 * thin;
      const w = (k % 2 ? 1.1 : 1.7) * thin;
      s.box(CX + Math.sin(t) * R, y, CZ + Math.cos(t) * R, w, 1.5, w, tint(y + (k % 3) * 6), 'bark', 0, t, (k % 2 ? 1 : -1) * .14);
      if (i % 7 === 3 && k % 2 === 0) { s.box(CX + Math.sin(t) * (R + 1.1), y, CZ + Math.cos(t) * (R + 1.1), .3, .3, 1.8, '#a8d860', 'bark', .2, t, 0); s.box(CX + Math.sin(t) * (R + 2.1), y + .3, CZ + Math.cos(t) * (R + 2.1), .3, .9, .3, '#c8ec78', 'leaf', 0, t, .4); }
    }
    // a great leaf: blade, midrib and side veins, on a stem back to the stalk
    const leaf = (x, y, z, len, yaw, c1, c2) => {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, w = Math.sin(u * PI * .92 + .12) * len * .52; s.box(x + fx * (u - .5) * len, y - Math.abs(u - .5) * len * .09 - (i % 2) * .012, z + fz * (u - .5) * len, w, .22, len / 9 + .06, i % 2 ? c1 : c2, 'leaf', 0, yaw, 0); if (i % 2) for (const e of [-1, 1]) s.box(x + fx * (u - .5) * len + fz * e * w * .24, y - Math.abs(u - .5) * len * .09 + .14, z + fz * (u - .5) * len - fx * e * w * .24, w * .46, .05, .18, VEIN, 'plain', 0, yaw + e * .5, 0); }
      s.box(x, y + .13, z, .22, .06, len * .9, VEIN, 'plain', 0, yaw, 0);
    };
    for (let i = 0; i < 17; i++) {
      const t = i * 2.4, y = -10 + i * 3.9, len = 7 + (i % 3) * 2.5, R = 6 + len * .55;
      leaf(CX + Math.sin(t) * R, y, CZ + Math.cos(t) * R, len, t, G[3 + (i % 2)], G[2 + (i % 2)]);
      cord(a, [CX + Math.sin(t) * 4.8, y - 2.4, CZ + Math.cos(t) * 4.8], [CX + Math.sin(t) * (R - len * .45), y - .4, CZ + Math.cos(t) * (R - len * .45)], '#4a8a34', .5, -.8, 1.6, 'bark');
    }
    // every walking leaf hangs from the stalk on a fat stem, with ribs under it
    for (const [x, y, z, r] of [[-18, 4, 12, 10], [20, 14, -2, 10], [-16, 24, -20, 10.2], [6, 36, -34, 6], [-38, 30, 35, 5.5]]) {
      const far = Math.hypot(x - CX, z - CZ);
      cord(a, [CX + (x - CX) / far * 4.6, y - 9, CZ + (z - CZ) / far * 4.6], [x, y - 1.6, z], '#3f7c30', 1.5, -2.5, 2, 'bark');
      for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; a.box(x + Math.sin(t) * r * .45, y - .75 - (i % 2) * .02, z + Math.cos(t) * r * .45, .5, .5, r * .9, '#4a8a34', 'bark', 0, t, 0); s.box(x + Math.sin(t) * (r + .7), y - .5, z + Math.cos(t) * (r + .7), 2.6, .26, 1.7, i % 2 ? G[3] : G[4], 'leaf', .25, t, 0); }
    }
    // veins on the leaf floors, and dew that catches the sun
    for (const [x, y, z, r, base] of [[-18, 4, 12, 10, 2.55], [-16, 24, -20, 10.2, -1], [6, 36, -34, 6, .4]]) {
      stripe(a, x - Math.sin(base) * r, z - Math.cos(base) * r, x + Math.sin(base) * r, z + Math.cos(base) * r, y, .46, VEIN);
      for (let i = -3; i <= 3; i++) for (const e of [-1, 1]) { const px = x + Math.sin(base) * i * r * .22, pz = z + Math.cos(base) * i * r * .22, L = r * (.62 - Math.abs(i) * .08), t = base + e * 1.05; stripe(a, px, pz, px + Math.sin(t) * L, pz + Math.cos(t) * L, y + .002 * e, .15, VEIN); }
    }
    for (let i = 0; i < 6; i++) { ring(a, 20, 14 + i * .0006, -2, 1.5 + i * 1.45, i % 2 ? '#c89a5a' : '#8a5a30', 14 + i * 6, .2); }
    for (const [x, y, z, r] of [[-18, 4, 12, 10], [-16, 24, -20, 10.2], [-38, 30, 35, 5.5]]) for (let i = 0; i < 9; i++) { const t = i * .7 + r; if (s.free(x + Math.sin(t) * (r + .5), y + .4, z + Math.cos(t) * (r + .5), .7, .7, .7)) { a.glow(x + Math.sin(t) * (r + .5), y + .3, z + Math.cos(t) * (r + .5), .46, .46, .46, DEW, .5, t, .5); a.box(x + Math.sin(t) * (r + .5), y + .02, z + Math.cos(t) * (r + .5), .7, .12, .7, '#4a8a34', 'leaf', 0, t, 0); } }
    // leaf edges curl up round their rooms, serrated, and tiny blooms dot the margins
    for (const [x, y, z, r, c1, c2] of [[-18, 4, 12, 10, G[4], G[5]], [-16, 24, -20, 10.2, '#3f9a54', '#66c070'], [-38, 30, 35, 5.5, '#a6d456', '#c8ec78']]) {
      const n = Math.round(r * 4.6);
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU, h = .7 + Math.abs(Math.sin(i * .9)) * 1.5 + (i % 2) * .4, R = r + .42;
        if (!s.box(x + Math.sin(t) * R, y + h / 2 - .5, z + Math.cos(t) * R, TAU * R / n * 1.05, h, .34, i % 2 ? c1 : c2, 'leaf', .34, t, 0)) continue;
        if (i % 2) s.box(x + Math.sin(t) * (R + h * .2), y + h - .25, z + Math.cos(t) * (R + h * .2), .4, .6, .2, c2, 'leaf', .5, t, .78);
      }
      for (let i = 0; i < 16; i++) { const t = i * 2.4, q = r - .7 - (i % 3) * .35, px = x + Math.sin(t) * q, pz = z + Math.cos(t) * q; for (let k = 0; k < 5; k++) a.box(px + Math.sin(k * 1.257) * .26, y + .012 + k * .001, pz + Math.cos(k * 1.257) * .26, .24, .014, .34, i % 3 ? '#fff6e0' : '#ffd84a', 'plain', 0, k * 1.257, 0); a.box(px, y + .03, pz, .2, .02, .2, '#e8862a'); }
    }
    for (let i = 0; i < 34; i++) { const t = i * 2.399, q = 2.6 + (i % 7) * 1.05; a.box(20 + Math.sin(t) * q, 14.012 + (i % 4) * .001, -2 + Math.cos(t) * q, .9, .012, .7, i % 2 ? '#7aa83a' : '#8ec04a', 'leaf', 0, t, 0); }
    // B is a hollow in a knot: a bark rim curls round its far side
    for (let i = 0; i < 26; i++) { const t = -1.1 + i * .14 + PI / 2, x = 20 + Math.sin(t) * 10.8, z = -2 + Math.cos(t) * 10.8, h = 2 + Math.sin(i * 1.7) * .9 + (i % 3); s.box(x, 14 + h / 2 - 2, z, 1.6, h + 2, 1.4, i % 2 ? '#6a4a28' : '#7a5830', 'bark', 0, t, 0); s.box(x, 14 + h, z, 1.8, .5, 1.6, '#8ac050', 'leaf', 0, t, 0); }
    // the roots, and the soil clod they grip
    drum(s, 0, 34, -5, -.7, 5.6, '#7a5030', 'sand'); drum(s, 0, 34, -9, -5, 3.8, '#684020', 'stone');
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; cord(s, [Math.sin(t) * 4, -3, 34 + Math.cos(t) * 4], [Math.sin(t) * 11, -12 - (i % 3) * 2, 34 + Math.cos(t) * 11], '#8a6a40', .7, -1.5, 1.4, 'bark'); }
    for (let i = 0; i < 13; i++) { const t = i / 13 * TAU, R = 9 + (i % 3) * 2; cord(s, [CX + Math.sin(t) * 4.5, -6 - (i % 4), CZ + Math.cos(t) * 4.5], [CX + Math.sin(t) * R * 1.6, -15, CZ + Math.cos(t) * R * 1.6], '#6a7a34', 1.1 - (i % 3) * .2, -3, 1.8, 'bark'); cord(s, [8 + Math.sin(t) * 5.6, -1.6, 18 + Math.cos(t) * 5.6], [8 + Math.sin(t) * 9, -11, 18 + Math.cos(t) * 9], '#8a6a40', .6, -1.8, 1.4, 'bark'); }
    for (const [x, z] of [[3.75, 15], [3.75, 21], [12.25, 15], [12.25, 21]]) { a.box(x, -3.7, z, .3, .24, .5, '#8a6a40', 'bark'); a.glow(x, -3.45, z, .34, .3, .6, '#9affd8'); a.glow(x, -3.25, z, .2, .18, .36, '#d8fff0'); }
    // bean pods hang fat and lumpy under the leaves
    const pod = (x, y, z, turn) => { cord(a, [x, y + 3, z], [x, y, z], '#4a8a34', .2, 0, 1, 'bark'); for (let k = 0; k < 6; k++) a.box(x + Math.sin(turn) * k * k * .06, y - k * .72, z + Math.cos(turn) * k * k * .06, 1.1 - Math.abs(k - 2.5) * .18, .9, 1.1 - Math.abs(k - 2.5) * .18, k % 2 ? '#8ac83a' : '#a0d848', 'leaf', 0, turn, 0); };
    pod(-25, 1.4, 19, .4); pod(-11, 1.4, 19.4, 2); pod(27.5, 11.4, 4, 4); pod(-23, 21.4, -27, 3.4); pod(-9, 21.4, -27.5, 1); pod(.5, 34, -29, 5.2); pod(-41, 27.4, 40, 2.4);
    // aphid barricades and ladybird shells
    const aphid = (x, y, z) => { if (!s.free(x, y + .5, z, 1.2, 1, 1.2)) return; a.box(x, y + .45, z, .9, .7, 1.1, '#b8e060', 'scale', 0, x, 0); a.box(x, y + .9, z, .5, .34, .6, '#c8f070', 'scale', 0, x, 0); a.glow(x - .2, y + .7, z + .55, .14, .14, .06, '#2a1a10'); a.glow(x + .2, y + .7, z + .55, .14, .14, .06, '#2a1a10'); };
    for (const [x, y, z] of [[-9, 24, -12], [-26.6, 24, -23], [-6, 24, -23.4], [29, 14.2, -7.5], [-42.5, 29.8, 31]]) aphid(x, y, z);
    for (const [x, y, z, q] of [[-27, 3.8, 19, 1.7], [12, 13.8, 7.6, 1.3], [1, 35.6, -40.5, 1.4]]) { s.box(x, y + q * .35, z, q * 1.6, q * .7, q * 1.6, '#e8403a', 'cloth', 0, .5, 0); s.box(x, y + q * .8, z, q * 1.1, q * .34, q * 1.1, '#e8403a', 'cloth', 0, .5, 0); for (const [dx, dz] of [[-.4, .3], [.45, -.2], [0, -.5]]) s.box(x + dx * q, y + q * .9, z + dz * q, q * .34, q * .2, q * .34, '#1a1020', 'plain', 0, .5, 0); s.box(x, y + q * .3, z + q, q * .7, q * .5, q * .6, '#1a1020', 'plain', 0, .5, 0); }
    // curled tendrils where you leave
    { const curl = i => { const t = i * .36, r = 3.4 - i * .09; return [-43.4 + Math.cos(t) * r * .5, 31.5 + i * .26 + Math.sin(t) * r, 39 + Math.cos(t) * r * .5]; }; cord(s, [-41.5, 28, 37], curl(0), '#5a9a38', .8, 0, 1, 'bark'); for (let i = 0; i < 32; i++) cord(s, curl(i), curl(i + 1), i % 2 ? '#8ad050' : '#a8e060', .55 - i * .009, 0, 1, 'bark'); }
    // the sap tap and the sleeping vine
    a.box(4.8, 8.9, -4.4, .5, .5, .4, '#c87a1a', 'metal'); a.glow(4.8, 8.6, -4.5, .14, .4, .14, '#ffb84a'); a.drip(4.8, 8.5, -4.5, '#ffb84a');
    // cloud rings round the top of the world
    const cloud = (x, y, z, q) => { for (let k = 0; k < 5; k++) { const r = q * (k ? .55 : 1), dx = k ? (k < 3 ? -1 : 1) * q * .9 : 0, dz = k ? (k % 2 ? -1 : 1) * q * .4 : 0; s.glow(x + dx, y - k * .05, z + dz, r * 1.7, r * .5, r * 1.5, '#e4f4ea', 0, k * .5, 0); s.glow(x + dx, y + r * .34 - k * .02, z + dz, r * 1.2, r * .3, r * 1.1, '#ffffff', 0, k * .9, 0); } };
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + .4; cloud(CX + Math.sin(t) * (13 + (i % 3) * 5), 48 + (i % 4) * 2, CZ + Math.cos(t) * (13 + (i % 3) * 5), 3 + (i % 3)); }
    for (const [x, y, z, q] of [[34, 6, 24, 3], [36, 22, -22, 4], [-42, 14, -30, 4], [-20, -8, 38, 3], [28, 30, 30, 3.4]]) cloud(x, y, z, q);
    a.sparkle(2, 30, -8, 9, ['#d8ff8a', '#ffffff'], 5, .8);
    a.sparkle(6, 39, -34, 6, ['#ffffff', '#e4f4ea'], 3, .2);
    a.sparkle(8, -3, 18, 4, ['#9affd8'], 2, .2);
    for (const [x, y, z] of [[4.8, 8, -5], [5, -6, 21]]) ring(a, x, y, z, .7, '#ffd66a', 10, .16);
  }

  return {
    id: 'sky_stalk', name: 'The Colossal Beanstalk', line: 'The stalk is tired of holding everyone up.',
    theme: { sky: ['#1c7ec4', '#d4f4c4'], fog: [52, 150], sun: '#fff6c0', light: [.82, .94, .74], air: ['#d8ff8a', '#ffffff'], abyss: { type: 'cloud', colors: ['#8fc4ae', '#cbead0', '#f6fff0'] } },
    floorY: -18,
    palette: { top: '#6db446', side: '#3f7c34', under: '#27552a', trim: '#cdf28c', pattern: 'leaf' },
    skins: {
      leaf: { top: '#70b848', side: '#41803a', under: '#27552a', trim: '#d4f490', pattern: 'leaf' },
      leaf2: { top: '#4ea85a', side: '#2f7444', under: '#1f4e30', trim: '#b8f0a0', pattern: 'leaf' },
      young: { top: '#a6d456', side: '#5e9838', under: '#3a6a2a', trim: '#f4ffb0', pattern: 'leaf' },
      vine: { top: '#c4a862', side: '#6e7a30', under: '#3e5424', trim: '#e4f49c', pattern: 'wood' },
      tendril: { top: '#9ac84a', side: '#5a7a28', under: '#3a5420', trim: '#e4f49c', pattern: 'bark' },
      bark: { top: '#b0824a', side: '#6a4a28', under: '#452f1a', trim: '#e8c888', pattern: 'wood' },
      trunk: { top: '#b89458', side: '#5a7a30', under: '#34501e', trim: '#d8f890', pattern: 'bark', wall: '#6a8a38' },
      root: { top: '#a88458', side: '#6a4a30', under: '#452f1a', trim: '#d8c090', pattern: 'wood' },
      roots: { top: '#8a6a48', side: '#5a3e28', under: '#38261a', trim: '#c8a878', pattern: 'bark', wall: '#76583a' },
      soil: { top: '#a8804e', side: '#7a5030', under: '#523418', trim: '#c8f08a', pattern: 'sand' },
      bud: { top: '#d8f0a0', side: '#8ab850', under: '#5a8030', trim: '#ffffff', pattern: 'leaf' }
    },
    pieces,
    flags: ['sap', 'vine'],
    switches: [{ flag: 'sap', k: 'valve', at: [4.8, 8, -5], mode: 'once' }, { flag: 'vine', k: 'lever', at: [5, -6, 21], mode: 'once' }],
    volumes: [], lights: [],
    start: [0, 0, 34], exit: [-38, 30, 35],
    checkpoints: [[0, 0, 34], [-18, 4, 12], [20, 14, -2], [-16, 24, -20], [6, 36, -34], [-38, 30, 35]],
    sites, marks, terraces, graph: 'a|b > c > top',
    gates: [gate('g1', 9, 14, 2, 3, -1.385, ['a', 'b'], true), gate('g2', -.5, 24, -28.6, 3, -2.8, ['c'])],
    zones: [
      { x: 12, y: 11, z: -15, r: 6.5, h: 4, yaw: 'path', pitch: .9, dist: 7 },
      { x: 6, y: 30, z: -34, r: 10.5, h: 7, yaw: 'path', pitch: .82, dist: 7.6 }
    ],
    secrets: [[1, 8, -15], [-39.5, 0, 11], [27.5, 14, -5]],
    chests: [[-23, 4, 6], [26, 14, 4], [-23, 24, -25], [11.2, -6, 15]],
    find: { id: 'stalk_pod', name: 'The Rattling Bean Pod', at: [27, 14, -7.5], r: 2, v: 'BEAT', p: { bpm: 90, hits: 4, act: 'stand' } },
    mechanic: { id: 'weight_dip', family: 'weight tilt' },
    props: ['curled leaf hammocks', 'ladybird shells', 'aphid barricades', 'bean pods', 'dew globes', 'glow caps', 'sap tap'],
    cast: 'seed', hazard: null,
    arrive: { style: 'walk', name: 'The shoot arch', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the bean arch', prop() {} },
    art
  };
})();

/* =====================================================================================================
   3. river_sea: coral towers against a standing wall of sea. The tide owns everything low.
   ===================================================================================================== */
const river_sea = (() => {
  const steps = (pts, skin, w = 3) => stairs(pts, w, { skin, rail: 'both' });
  const span = (a, b) => bridge(a, b, 3, { skin: 'arch', sag: .35 });
  const pieces = [
    deck(34, 4, 20, 10, 12, { skin: 'sand' }),                                   // S shell beach
    steps([[31, 4, 23], [31, 4, 26.2], [28, 2, 34], [21, 0, 34], [19, 0, 30]], 'shell'),
    steps([[34, 4, 14.5], [35.5, 6, 6], [31, 8, -1.8], [27, 8, -3]], 'coral'),
    deck(14, 0, 26, 16, 14, { skin: 'reef' }),                                   // A low reef: floods at high water
    span([6.5, 0, 24], [-.9, 4, 18.2]), disc(-3, 4, 16.6, 2.6, { skin: 'coral' }), bridge([-5.3, 4, 16.9], [-14.5, 8, 18.6], 3, { skin: 'arch', sag: .25 }),
    deck(-22, 8, 18, 16, 14, { skin: 'pearl' }),                                 // B clam tower
    // down into the sunken bell, dry only when the tide is out
    path([[12, 0, 19.1], [2, -6, 8.5], [1.5, -6, 4]], 3, { skin: 'coral' }),
    room(0, -6, 2, 10, 10, { h: 4, walls: 'nes', roof: 'dome', skin: 'bell', doors: [{ side: 's', at: 1.5, w: 3.6 }, { side: 'e', at: -1, w: 3.6 }] }),
    // the shell spiral from the bell up to the clam
    helix(-11, 2, 7, 3, -6, 8, PI / 2, PI * 3, { skin: 'shell', look: 'stairs', flat: .6 }),
    deck(-18, 8, 6.4, 3, 10.2, { skin: 'shell' }),
    steps([[-16, 8, 11.5], [-10, 11, 0], [-10, 14, -11.5]], 'coral'),
    deck(-16, 14, -18, 18, 14, { skin: 'kelp' }),                                // C kelp terrace
    // the high spans, which never flood
    deck(24, 8, -8, 14, 14, { skin: 'pearl' }),                                  // D pearl dishes
    span([17.5, 8, -8], [6.8, 11, -12.2]), disc(5, 11, -13, 2.8, { skin: 'coral' }), span([3.2, 11, -13.8], [-7.5, 14, -18]),
    // the nursery tower
    deck(-9, 14, -25.4, 3.4, 1.8, { skin: 'kelp' }),
    helix(-9, -31.5, 5.5, 3, 14, 24, 0, -4.5, { skin: 'shell', look: 'stairs' }),
    path([[-4.4, 24, -33], [4, 24, -30]], 3, { skin: 'shell' }),
    disc(8, 24, -30, 5.5, { skin: 'nursery' }),                                  // T high shell
    deck(8, 24, -37, 5, 4, { skin: 'nursery' }),                                 // behind the shell, at the wall of sea
    deck(27, 8, -15.5, 3, 5, { skin: 'pearl' }),
    helix(27, -24, 7.6, 3, 8, 24, 0, PI * 1.5, { skin: 'coral', look: 'stairs', shortcut: true }),   // shut until the kelp is tended
    path([[19.4, 24, -24], [12.5, 24, -28.5]], 3, { skin: 'coral', shortcut: true }),
    // the tide gate under the kelp terrace, and the ways in and out of it
    deck(-18, 8, -12, 10, 10, { skin: 'sand' }),                                 // X tide gate
    ladder(-18, -10.55, 8, 14, 0, { style: 'rope' }),
    span([-21, 8, -7.5], [-25, 8, 11.5]),
    path([[4, -6, 1], [7.4, -6, .4], [9.4, -6, -10], [16.6, -6, -10]], 3, { skin: 'bell' }),
    ladder(16.55, -10, -6, 8, -PI / 2, { style: 'chain' }),
    zip([4, 24, -33], [-15, 8, -9], { shortcut: true }),
    zip([11.6, 24, -31], [33, 4, 16.5], { shortcut: true }),                     // the kelp line home to the beach
    // a floating shell by the reef, and the sandbar it can carry you down to
    disc(3.5, -6, 28, 2.6, { skin: 'nursery', float: { water: 'tide', off: 0 }, open: true }),
    deck(-2, -6, 28, 6, 5, { skin: 'sand', open: true })
  ];
  const { sites, marks, terraces } = places({
    a: [14, 0, 26, 14, 12], b: [-22, 8, 18, 14, 12], c: [-16, 14, -18, 16, 12], top: [8, 24, -30, 6, 6],
    lm: [8, 24, -34, 3, 3], hide: [-2, -6, 28, 4, 4], npc: [31.5, 4, 23, 3, 3], s0: [6.5, 0, 24, 3, 3], s1: [-14.5, 8, 18.6, 3, 3]
  }, { in: [36, 4, 25], out: [-18, 8, -15.4] });
  const grid = walkIndex(pieces);

  function art(a) {
    const s = kitFor(a, grid);
    const CORAL = ['#e8607a', '#f08a4a', '#c85ac0', '#e8b04a', '#8a6ae0'], PEARL = '#fdf4ff', WEED = ['#1f8a5a', '#36aa62', '#5ac86a'];
    // a coral tower: knobbed bands down to the seabed, with branching antlers
    const branch = (x, y, z, c, dx, dz, k = 1) => {
      if (!s.box(x + dx * .7 * k, y + .2 * k, z + dz * .7 * k, .7 * k, .6 * k, .7 * k, c, 'scale', 0, dx, 0)) return;
      s.box(x + dx * 1.4 * k, y + .9 * k, z + dz * 1.4 * k, .55 * k, 1.2 * k, .55 * k, c, 'scale', dz * .3, 0, -dx * .3);
      s.box(x + dx * 1.75 * k + dz * .35, y + 1.8 * k, z + dz * 1.75 * k - dx * .35, .36 * k, .9 * k, .36 * k, c, 'scale', 0, 1, .2);
      s.box(x + dx * 1.3 * k - dz * .35, y + 1.7 * k, z + dz * 1.3 * k + dx * .35, .3 * k, .7 * k, .3 * k, '#ffd0d8', 'scale');
    };
    const tower = (x, y, z, r, hue) => {
      let at = y - .7, i = 0;
      while (at > -12 && i < 12) {
        const h = 2.6 + (i % 3) * .8, q = r * (i ? .62 + (i % 2) * .16 + i * .035 : .92);
        drum(s, x, z, at - h, at, q, CORAL[(hue + (i >> 1)) % 5], i % 2 ? 'scale' : 'stone', i * .4);
        drum(s, x, z, at - h - .12, at - h + .3, q + .35, CORAL[(hue + 2) % 5], 'scale', i * .2);
        for (let j = 0; j < 2; j++) { const t = i * 2.1 + j * 3.2 + hue; branch(x + Math.sin(t) * q, at - h * .6, z + Math.cos(t) * q, CORAL[(hue + j + i) % 5], Math.sin(t), Math.cos(t), .7 + (j % 2) * .5); }
        at -= h; i++;
      }
    };
    tower(14, 0, 26, 5.5, 0); tower(-22, 8, 18, 5.5, 2); tower(-16, 14, -18, 6, 4); tower(8, 24, -30, 3.6, 1);
    tower(24, 8, -8, 5, 3); tower(34, 4, 20, 3.6, 1); tower(-18, 8, -12, 2.6, 0); tower(5, 11, -13, 1.6, 2);
    tower(8, 24, -37, 1.3, 4); tower(-9, 14, -31.5, 2.4, 3); tower(27, 8, -24, 3.4, 4);
    // coral grows up round the rims of the rooms from the towers below
    const bloom = (x, z, y, ox, oz, c, h) => {
      if (!s.box(x + ox * .7, y - 1.6, z + oz * .7, ox ? 1.6 : .9, 1.6, oz ? 1.6 : .9, c, 'scale')) return;
      if (!s.box(x + ox * 1.25, y - .5 + h / 2, z + oz * 1.25, .7, h + 1.4, .7, c, 'scale')) return;
      for (const e of [-1, 1]) { const bx = x + ox * 1.25 + oz * e * .65, bz = z + oz * 1.25 - ox * e * .65; s.box(bx, y + h * (e > 0 ? .45 : .2), bz, oz ? .8 : .4, .4, ox ? .8 : .4, c, 'scale'); s.box(x + ox * 1.25 + oz * e * 1.05, y + h * (e > 0 ? .45 : .2) + .65, z + oz * 1.25 - ox * e * 1.05, .42, 1.3, .42, c, 'scale'); }
      s.box(x + ox * 1.25, y + h + .3, z + oz * 1.25, .5, .4, .5, '#ffd8d0', 'scale');
    };
    for (const [x, y, z, hw, hd, hue] of [[14, 0, 26, 8, 7, 0], [-22, 8, 18, 8, 7, 2], [-16, 14, -18, 9, 7, 4], [24, 8, -8, 7, 7, 3], [34, 4, 20, 5, 6, 1]]) {
      for (const [fx, fz, ox, oz, h] of [[-1, -.55, -1, 0, 2.4], [-1, .6, -1, 0, 1.4], [1, -.5, 1, 0, 1.6], [1, .65, 1, 0, 2.6], [-.6, -1, 0, -1, 2], [.65, -1, 0, -1, 1.2], [-.55, 1, 0, 1, 1], [.6, 1, 0, 1, 1.5]]) bloom(x + fx * hw, z + fz * hd, y, ox, oz, CORAL[(hue + (h * 5 | 0)) % 5], h);
      for (let i = 0; i < 9; i++) { const t = i * .7 + hue, q = .84; a.box(x + Math.max(-1, Math.min(1, Math.sin(t) * 1.4)) * hw * q, y + .012 + i * .001, z + Math.max(-1, Math.min(1, Math.cos(t) * 1.4)) * hd * q, .5 + (i % 3) * .2, .016, .4, i % 2 ? PEARL : '#f4b8c8', 'bone', 0, t * 2, 0); }
    }
    // the standing wall of held-back sea, with light moving through it
    const DEEP = [['#0b3050', '#0e3a5e'], ['#11496e', '#14567c'], ['#1a688c', '#1f789a'], ['#2a8cac', '#349cb8']];
    for (let i = -11; i <= 11; i++) {
      const x = i * 4, h = 46 + Math.sin(i * .9) * 3 + (i % 2) * 1.5, z = -43.6 - Math.cos(i * .7) * .8, H = [.34, .27, .22, .17];
      for (let k = 0, y = -13; k < 4; y += h * H[k], k++) a.glow(x, y + h * H[k] / 2, z, 4.04, h * H[k] + .02, 1.2, DEEP[k][(i + 12) % 2]);
      a.glow(x, -12.6 + h, z + .2, 4.1, .9, 1.8, '#bff4ff'); a.glow(x + 1, -11.8 + h, z + .5, 1.8, .8, 1.4, '#ffffff');
      for (let k = 0; k < 6; k++) { const y = -6 + k * 6.2 + Math.cos(i + k * 2) * 2; a.glow(x + Math.sin(i * 3.7 + k) * 1.4, y, z + .62, 1.6 + (k % 3), .16 + (k % 2) * .1, .04, k % 3 ? '#4ab0c8' : '#9ae8f0', 0, 0, Math.sin(i + k) * .16); }
    }
    // fish behind the glass of the sea
    const fish = (x, y, z, q, c, phase, run) => {
      const g = a.group(x, y, z, (b, l) => { b.box(0, 0, 0, q * 2, q * .9, q * .3, c, 'scale'); b.box(q * 1.2, 0, 0, q * .5, q * .6, q * .26, c, 'scale'); b.box(-q * 1.35, 0, 0, q * .6, q * 1.3, q * .12, '#ffd66a', 'scale'); b.box(0, q * .55, 0, q * .9, q * .3, q * .1, '#ffd66a', 'scale'); l.box(q * 1.1, q * .18, q * .17, q * .18, q * .18, .06, '#ffffff'); });
      a.anim((dt, t) => { const u = t * .13 + phase; g.position.x = x + Math.sin(u) * run; g.position.y = y + Math.sin(u * 3) * .5; g.rotation.y = Math.cos(u) > 0 ? 0 : PI; });
    };
    [[-20, 12, 1.6, '#e8804a'], [8, 28, 2.2, '#8ae0c8'], [24, 16, 1.2, '#e8607a'], [-32, 24, 1.3, '#e8d04a'], [-6, 6, 1, '#c88aff'], [30, 30, 1.5, '#6ab8ff']].forEach(([x, y, q, c], i) => fish(x, y, -42.2, q, c, i * 1.7, 9 + (i % 3) * 3));
    // something very big passes, far down in the wall
    { const g = a.group(0, 18, -44.4, (b, l) => { b.box(0, 0, .4, 13, 6, .8, '#08304c', 'scale'); b.box(-8, 1, .4, 4, 2.4, .7, '#08304c', 'scale'); b.box(-10.6, 2.8, .4, 1.6, 4, .6, '#08304c', 'scale'); l.box(4.6, 1.2, .86, 1.8, 1.1, .05, '#e8f8a8'); l.box(4.9, 1.2, .9, .4, 1.1, .05, '#0a1a2a'); });
      a.anim((dt, t) => { g.position.x = Math.sin(t * .045) * 24; g.scale.x = Math.cos(t * .045) > 0 ? 1 : -1; }); }
    // kelp: rooted on the seabed, fronds swaying
    const kelp = (x, z, top, i) => {
      for (let y = -12; y < top - 4; y += 2.4) s.box(x + Math.sin(y * .5 + i) * .35, y + 1.2, z, .34, 2.5, .34, WEED[0], 'leaf', 0, i, 0);
      if (!s.free(x, top - 2, z, 1.6, 4, 1.6)) return;
      const g = a.group(x, top - 4, z, b => { for (let q = 0; q < 4; q++) { b.box(0, q * 1.1 + .55, 0, .3, 1.15, .3, WEED[1], 'leaf'); for (const e of [-1, 1]) b.box(e * .5, q * 1.1 + .4 + e * .2, 0, .8, .2, .46, WEED[q % 2 + 1], 'leaf', 0, q, e * .5); } });
      a.anim((dt, t) => { g.rotation.z = Math.sin(t * .9 + i) * .13; });
    };
    [[-27, -13, 19], [-21, -27.5, 16], [-25, -5.5, 12], [-33, 12, 12], [6, 35.5, 4], [41, 14, 8], [33, -10, 12], [-28, 27, 10]].forEach(([x, z, top], i) => kelp(x, z, top, i));
    // the giant clam on its tower, mouth open, one pearl
    { const cx = -32.4, cz = 18;
      for (let i = 0; i < 7; i++) { const t = (i - 3) * .3; s.box(cx - Math.cos(t) * 1.2, 7.8, cz + Math.sin(t) * 3.6, 3.4, .5, 1.2, i % 2 ? '#e8a0c8' : '#f4c0dc', 'bone', 0, t, -.12); s.box(cx - 1.8 - Math.cos(t) * .6, 10, cz + Math.sin(t) * 3.6, .6, 4.4 - Math.abs(i - 3) * .5, 1.2, i % 2 ? '#e8a0c8' : '#f4c0dc', 'bone', 0, t, .42); s.box(cx - .4, 8.3, cz + Math.sin(t) * 3.4, 1.6, .26, .9, '#8a2a6a', 'cloth', 0, t, 0); }
      if (s.free(cx, 8.9, cz, 1.4, 1.4, 1.4)) { a.glow(cx, 9, cz, 1.1, 1.1, 1.1, PEARL, .6, .7, .2); a.glow(cx, 9, cz, 1.4, .5, .5, '#ffd8f4'); }
      a.box(cx + 1, 7.2, cz, 3.6, 1, 4, '#c8407a', 'scale'); }
    // floors: sand ripples, a scallop rose, starfish, mother-of-pearl dishes
    for (let i = 0; i < 6; i++) { for (let k = -6; k <= 6; k++) a.box(14 + k * 1.1, .006 + (k % 2) * .001, 21.6 + i * 1.8 + Math.sin(k + i) * .3, 1.1, .01, .16, '#e8c890', 'sand', 0, Math.cos(k + i) * .35, 0); }
    ring(a, -22, 8, 18, 5.6, '#e8a0c8', 36, .5); spokes(a, -22, 8, 18, 1, 5.2, '#f4c8e0', 14, .5); ring(a, -22, 8.002, 18, 2.4, PEARL, 20, .5);
    const star = (x, y, z, q, c, turn) => { for (let k = 0; k < 5; k++) { const t = k * TAU / 5 + turn; a.box(x + Math.sin(t) * q * .5, y + .012 + k * .001, z + Math.cos(t) * q * .5, q * .34, .024, q, c, 'sand', 0, t, 0); } a.box(x, y + .03, z, q * .5, .03, q * .5, '#ffd8a0', 'sand', 0, turn, 0); };
    [[9, 0, 22, 1.2, 0], [19.4, 0, 30, .9, 2], [8, 0, 31, .7, 4], [37, 4, 24.5, .9, 1], [31, 4, 16, .7, 3], [-21, 14, -23, 1, 0], [-10, 14, -13, .8, 2], [-15, 8, -15, .7, 1], [-2.8, -6, 5, .8, 0], [-4, -6, 27, 1, 3]].forEach(([x, y, z, q, t], i) => star(x, y, z, q, CORAL[i % 5], t));
    for (const [x, z, r] of [[20.6, -4.6, 1.7], [27.6, -11.4, 1.7], [20.8, -11.8, 1.2], [28, -4, 1.1]]) { ring(a, x, 8, z, r, '#bfe8ff', 18, .34); ring(a, x, 8.002, z, r * .55, '#f4c8f0', 12, .4); a.box(x, 8.016, z, .5, .02, .5, PEARL, 'snow', 0, x, 0); }
    ring(a, 24, 8, -8, 6, '#c8b8f0', 36, .24);
    for (let i = 0; i < 40; i++) { const t = i * 2.399, q = 1.4 + i * .17; a.box(-16 + Math.sin(t) * q * 1.2, 14.01 + (i % 3) * .001, -18 + Math.cos(t) * q * .8, .24, .014, 1.3, i % 2 ? '#2a7a4a' : '#56b070', 'leaf', 0, t * 1.3, 0); }
    ring(a, 8, 24, -30, 4.4, '#ffd66a', 26, .22); ring(a, 8, 24.002, -30, 2.2, PEARL, 16, .4);
    // the nursery crown: a ribbed shell standing behind the top, and egg cups
    for (let i = 0; i < 11; i++) { const t = (i - 5) * .24; s.box(8 + Math.sin(t) * 9, 23 + Math.cos(t) * 5.2, -40.4, 1.6, 9 - Math.abs(i - 5) * .7, .6, i % 2 ? '#ffc0d8' : '#fff0f6', 'bone', 0, 0, -t); }
    for (const [x, z] of [[1.6, -34.6], [14.4, -34.2], [13.8, -25.2]]) { if (s.free(x, 25, z, 1.4, 2, 1.4)) { drum(a, x, z, 23.4, 24.5, .7, '#e8a0c8', 'bone'); a.glow(x, 25, z, .7, .95, .7, '#e0fff4', 0, .5, 0); } }
    // the bell hangs from a chain; an anchor rests on the beach
    for (let k = 0, y = .6; y < 22; y += .85, k++) s.box(0, y, 2, k % 2 ? .66 : .2, 1, k % 2 ? .2 : .66, '#8a9aa8', 'metal');
    ring(a, 0, -6, 2, 3.2, '#d8a848', 22, .3); for (const x of [-4.7, 4.7]) for (const z of [-2.7, 6.7]) s.box(x, -1.6, z, .8, .5, .8, '#d8a848', 'metal', 0, .7, 0);
    a.glow(-3.4, -3.4, -1.6, .4, .55, .4, '#ffd27a'); a.box(3.4, -5.6, -1.6, .5, .8, .5, '#4a8a7a', 'metal'); a.glow(3.4, -5, -1.6, .2, .3, .2, '#e8fff8');
    s.box(38.4, 5.4, 15.6, .5, 3, .5, '#5a6a78', 'metal', 0, 0, .2); s.box(38.1, 6.7, 15.6, 2, .4, .4, '#5a6a78', 'metal', 0, 0, .2); for (const e of [-1, 1]) s.box(38.7 + e * 1, 4.4, 15.6, 1.4, .5, .5, '#5a6a78', 'metal', 0, 0, e * .5);
    // shells on the beach, snails on the reef
    for (const [x, y, z, q] of [[39.6, 3.6, 24, 1.3], [40, 3.6, 19, .8], [28.4, 3.8, 14.2, .8], [22.8, -.2, 19.4, 1.1], [5.2, -.3, 19.6, .9]]) { for (let k = 0; k < 4; k++) s.box(x, y + .2 + k * q * .34, z, q * (1.3 - k * .3), q * .36, q * (1.3 - k * .3), k % 2 ? '#fff0e0' : '#f4a878', 'bone', 0, k * .5 + x, 0); }
    a.sparkle(8, 25, -38, 9, ['#e0f8ff', '#ffffff'], 6, 1.2); a.sparkle(0, -3, 2, 4, ['#bfe8ff'], 3, 1); a.sparkle(-22, 9, 18, 9, ['#bfe8ff', '#ffffff'], 3, 1.1); a.sparkle(14, 2, 26, 9, ['#bfe8ff'], 3, 1.2);
    // arch of the tide gate
    for (let i = 0; i < 9; i++) { const t = (i - 4) * .36; s.box(-18 + Math.sin(t) * 4.6, 8 + Math.cos(t) * 3.4, -17.6, 1.8, 1, .8, CORAL[i % 5], 'scale', 0, 0, -t); }
  }

  return {
    id: 'river_sea', name: 'The Coral Sea Stair', line: 'The sea is running out of a hole with tooth marks.',
    theme: { sky: ['#0a3f68', '#86d8d4'], fog: [48, 140], sun: '#e8fff0', light: [.8, .94, 1], air: ['#bfe8ff', '#ffffff'], abyss: { type: 'water', colors: ['#0e4a6a', '#157a92', '#bff4ff'] } },
    floorY: -13,
    palette: { top: '#f0d8a8', side: '#c89a6a', under: '#8a6248', trim: '#fff4dc', pattern: 'sand' },
    skins: {
      sand: { top: '#f4dcac', side: '#d0a472', under: '#946a4a', trim: '#fff4dc', pattern: 'sand' },
      reef: { top: '#e8c49a', side: '#e8607a', under: '#9a3a5a', trim: '#ffd0c0', pattern: 'sand' },
      coral: { top: '#f09a84', side: '#d8546e', under: '#8a3050', trim: '#ffd8c8', pattern: 'scale' },
      shell: { top: '#f8e4d8', side: '#d8a0b0', under: '#9a6a88', trim: '#ffffff', pattern: 'bone' },
      pearl: { top: '#d8cce8', side: '#9a7ac8', under: '#5a4a90', trim: '#f8f0ff', pattern: 'scale' },
      kelp: { top: '#6ab890', side: '#2f7a68', under: '#1c4a50', trim: '#bff0c8', pattern: 'stone' },
      arch: { top: '#f4a47a', side: '#c85a68', under: '#7a3048', trim: '#ffe0c8', pattern: 'scale' },
      nursery: { top: '#fdeaf2', side: '#f0a0c0', under: '#a85a88', trim: '#fff8ff', pattern: 'bone' },
      bell: { top: '#b89a68', side: '#8a6a3a', under: '#4a3820', trim: '#e8c878', pattern: 'metal', wall: '#b08a48', roof: '#c89a4a' }
    },
    pieces,
    flags: [], switches: [],
    volumes: [{ k: 'water', id: 'tide', x: 0, z: 0, w: 90, d: 90, bed: -9, levels: [-6.35, .4], level: { period: 40, hold: 8 }, deep: 'reset', wash: [[29.5, 4, 22], [-16, 8, 14]] }],
    lights: [],
    start: [34, 4, 20], exit: [-18, 8, -12],
    checkpoints: [[34, 4, 20], [14, 0, 26], [-22, 8, 18], [-16, 14, -18], [8, 24, -30], [-18, 8, -12], [24, 8, -8]],
    sites, marks, terraces, graph: 'b|a > c > top',
    gates: [gate('g1', -8, 14, -18.2, 3, -1.945, ['a', 'b'], true), gate('g2', -10, 14, -12, 3, 0, ['a', 'b'], true), gate('g3', -9, 14, -25.4, 3.4, 0, ['c']), gate('g4', 27, 8, -15.4, 3, 0, ['c'])],
    zones: [
      { x: -11, y: 1, z: 2, r: 9.5, h: 7, yaw: 'path', pitch: .9, dist: 7.6 },
      { x: -9, y: 19, z: -31.5, r: 7.5, h: 5.5, yaw: 'path', pitch: .9, dist: 7.4 },
      { x: 27, y: 16, z: -24, r: 8.5, h: 8, yaw: 'path', pitch: .86, dist: 7.6 }
    ],
    secrets: [[-3.5, -6, 29], [8, 24, -38], [-21.6, 8, -15.6]],
    chests: [[20, 0, 31], [-28, 8, 23], [29, 8, -13], [3.4, -6, -1.4]],
    find: { id: 'sea_bottle', name: 'The Bottle Post', at: [0, -6, -1], r: 2, v: 'HOLD', p: { latch: true } },
    mechanic: { id: 'tide', family: 'water level' },
    props: ['giant clam', 'shell spiral stairs', 'sea snail herd', 'mother of pearl dishes', 'anchor and chain', 'kelp ropes', 'sunken bell'],
    cast: 'jelly', hazard: null,
    arrive: { style: 'walk', name: 'The wall of water', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the tide gate', prop() {} },
    art
  };
})();

/* =====================================================================================================
   4. game_dice: the inside of a dice game. The great die in the middle turns and changes where you can go.
   ===================================================================================================== */
const game_dice = (() => {
  const steps = (pts, skin, w = 3) => stairs(pts, w, { skin, rail: 'both' });
  const turn = { period: 48, notches: 4, hold: 10, cx: 0, cz: -2 };
  const spun = p => ({ ...p, spin: turn, freeze: 'peg' });                       // the die and all that rides it
  const pip = (x, z, w, d, y0) => spun({ k: 'block', x, z, y0, y1: y0 + 1.5, w, d, skin: 'pip' });
  const pieces = [
    deck(34, 0, 0, 10, 12, { skin: 'leather' }),                                 // S cup mouth
    ramp([30, 0, 5.5], [17.5, 4, 19], 3.6, { skin: 'ivory', flatB: 3 }),
    pad(30.5, 0, -3, [13, 12, -2], { h: 4 }),                                    // the cup spring to the die
    deck(10, 4, 24, 16, 14, { skin: 'felt' }),                                   // A pip hall
    steps([[6, 4, 18], [6, 4, 15.5], [17, 8, 13.6], [19, 8, 9], [4, 12, 11.4], [2, 12, 11]], 'ivory'),
    // the turning cube, with a tongue at each of its two doors
    spun(room(0, 12, -2, 14, 14, { h: 5, roof: 'flat', skin: 'die', doors: [{ side: 's', at: 0, w: 3.4 }, { side: 'w', at: 0, w: 3.4 }] })),
    spun(deck(0, 12, 6.7, 3.4, 3.4, { skin: 'brass' })),
    spun(deck(-8.7, 12, -2, 3.4, 3.4, { skin: 'brass' })),
    pip(7.14, -4.6, .3, 1.9, 14.6), pip(7.14, .6, .3, 1.9, 12.9),
    // the four still ledges round it
    deck(0, 12, 10.6, 6, 4.6, { skin: 'ebony' }), deck(0, 12, -14.6, 6, 4.6, { skin: 'ebony' }),
    deck(-12.5, 12, -2, 4.6, 6, { skin: 'ebony' }), deck(12.5, 12, -2, 4.6, 6, { skin: 'ebony' }),
    disc(-8.55, 12, 6.55, 1.8, { skin: 'brass', open: true }),                     // the corner you only reach with the die half turned
    steps([[-13, 12, -1], [-15.5, 12, 1], [-20, 14, 8]], 'ivory'),
    deck(-26, 14, 14, 16, 14, { skin: 'velvet' }),                               // B baffle loft
    bridge([2.5, 4, 24], [-8.7, 9, 29.4], 3, { skin: 'peg', sag: .3 }), disc(-10.2, 9, 30.2, 2.3, { skin: 'brass' }), bridge([-11.6, 9, 28.8], [-19.9, 14, 20.9], 3, { skin: 'peg', sag: .3 }),
    steps([[1, 12, -16.5], [-1, 16, -29], [-12, 20, -27], [-14, 20, -27]], 'ivory'),
    steps([[-28, 14, 8], [-31, 17, -5], [-20, 20, -10], [-20, 20, -15]], 'ivory'),
    deck(-20, 20, -22, 16, 16, { skin: 'tray' }),                                // C tray deck
    path([[-14, 20, -29.5], [-4, 20, -36], [3.8, 20, -26]], 3, { skin: 'brass', look: 'plank' }),
    deck(-4, 20, -36.5, 4, 5, { skin: 'brass' }),
    helix(12, -26, 8.2, 3.2, 20, 30, -PI / 2, -4.4, { skin: 'ivory', look: 'stairs' }),
    deck(12.5, 30, -19.8, 6, 4, { skin: 'brass' }),
    disc(12, 30, -26, 5.5, { skin: 'house' }),                                   // T house face
    lift(12, 12.06, -7.2, 3.6, 4.6, [-1, 17.94, -10], { skin: 'brass', speed: 5 }),
    steps([[12, 30, -29], [12, 30, -32], [15, 26, -43], [27.2, 20, -40]], 'ivory'),
    deck(31.6, 20, -40, 10, 10, { skin: 'velvet' }),                               // X spout
    // the pouring spout: a spiral shortcut all the way back to the start
    path([[34, 20, -38], [37, 20, -24]], 3, { skin: 'brass', look: 'plank', when: { flag: 'spout', on: true }, shortcut: true }),
    helix(37, -18, 6, 3, 20, 0, PI, -(PI + TAU), { skin: 'brass', look: 'stairs', when: { flag: 'spout', on: true }, shortcut: true }),
    path([[37, 0, -12], [35, 0, -5]], 3, { skin: 'brass', look: 'plank', when: { flag: 'spout', on: true }, shortcut: true }),
    // the felt pit under it all
    steps([[17, 4, 28], [19.6, 4, 29], [22, 1, 38], [35, -3, 39], [37, -6, 30], [33, -6, 30]], 'leather'),
    room(30, -6, 30, 9, 9, { h: 4, skin: 'pit', doors: [{ side: 'e', at: 0, w: 3.4 }, { side: 'n', at: -2.5, w: 3.4 }] }),
    path([[28, -6, 27], [18, -6, 3], [16.8, -6, -.2]], 3, { skin: 'leather', look: 'plank' }),
    lift(16.8, -5.94, -2, 3.8, 3.6, [0, 17.94, 0], { skin: 'brass', speed: 5 })
  ];
  const { sites, marks, terraces } = places({
    a: [10, 4, 24, 14, 12], b: [-26, 14, 14, 14, 12], c: [-20, 20, -22, 14, 14], top: [12, 30, -26, 6, 6],
    lm: [0, 12, -2, 6, 6], hide: [30, -6, 30, 6, 6], npc: [31, 0, -3.5, 3, 3], s0: [2.5, 4, 24, 3, 3], s1: [-19.9, 14, 20.6, 3, 3]
  }, { in: [37.6, 0, 0], out: [31.6, 20, -43] });
  const grid = walkIndex([...pieces, disc(0, 12, -2, 10.2)]);                    // the die sweeps this circle

  function art(a) {
    const s = kitFor(a, grid);
    const IVORY = '#f4ecd8', INK = '#1a1428', BRASS = '#e0b048', RED = '#d8334a', FELT = '#1f8a5a', CHIP = ['#d8334a', '#2a6ad8', '#e8b02a', '#8a3ab8', '#f0f0f0'];
    // a die: the body and its pips, turned about its middle
    const die = (x, y, z, q, c, pipC, yaw = 0) => {
      if (!s.box(x, y, z, q, q, q, c, 'bone', 0, yaw, 0)) return;
      const C = Math.cos(yaw), S = Math.sin(yaw), put = (lx, ly, lz, w, h, d) => a.box(x + lx * C + lz * S, y + ly, z - lx * S + lz * C, w, h, d, pipC, 'plain', 0, yaw, 0), e = q * .5 + .02, o = q * .26, p = q * .17;
      for (const [u, v] of [[-o, o], [o, -o], [0, 0]]) put(u, v, e, p, p, .06);
      for (const [u, v] of [[-o, -o], [o, o]]) put(e, v, u, .06, p, p);
      for (const [u, v] of [[-o, -o], [-o, o], [o, -o], [o, o]]) put(u, e, v, p, .06, p);
      put(-e, 0, 0, .06, p * 1.4, p * 1.4);
    };
    // towers of stacked dice hold the rooms up
    const prop = (x, y, z, q) => { let at = y - .7, i = 0; while (at > -14 && i < 9) { die(x + Math.sin(i * 2.6) * .35, at - q / 2 - .02, z + Math.cos(i * 1.9) * .35, q, i % 2 ? IVORY : (i % 4 ? '#e8d8b8' : RED), i % 4 === 0 && i % 2 === 0 ? IVORY : INK, i * .5 + x); at -= q + .04; i++; } };
    prop(10, 4, 24, 4.6); prop(-26, 14, 14, 4.8); prop(-20, 20, -22, 5.2); prop(12, 30, -26, 3.2); prop(30, 20, -40, 3.6); prop(34, 0, 0, 3.4); prop(30, -6, 30, 3.2);
    // the cradle of the great die: two brass rings and their posts, outside the circle it sweeps
    for (const [y, r] of [[9.2, 11.4], [19.2, 11.2]]) for (let i = 0; i < 44; i++) { const t = i / 44 * TAU; s.box(Math.sin(t) * r, y, -2 + Math.cos(t) * r, TAU * r / 44 * 1.04, .5, .5, i % 4 ? BRASS : '#fff0b0', 'metal', 0, t, 0); }
    for (let i = 0; i < 6; i++) { const t = i * TAU / 6 + .55, x = Math.sin(t) * 11.4, z = -2 + Math.cos(t) * 11.4; for (let y = -12; y < 20; y += 2) s.box(x, y + 1, z, .7, 2.02, .7, (y & 2) ? BRASS : '#b8862a', 'metal', 0, t, 0); a.glow(x, 20.3, z, .5, .7, .5, '#ffd66a', 0, t + .8, 0); }
    for (let i = 0; i < 4; i++) { const t = i * PI / 2 + PI / 4; cord(a, [Math.sin(t) * 2, 9.6, -2 + Math.cos(t) * 2], [Math.sin(t) * 11, 9.2, -2 + Math.cos(t) * 11], '#b8862a', .4, 0, 2, 'metal'); }
    drum(s, 0, -2, 8.4, 9.6, 2.4, '#b8862a', 'metal'); for (let y = -13; y < 8.4; y += 3) drum(s, 0, -2, y, y + 3.02, 1.5 + (y < -9 ? 1.4 : 0), (y & 1) ? BRASS : '#c89a38', 'metal', y * .2);
    // roof of the die: its own face, in glowing pips that do not turn
    for (const [u, v] of [[-3, -3], [3, -3], [0, 0], [-3, 3], [3, 3]]) { a.box(u, 17.9, -2 + v, 1.6, .2, 1.6, BRASS, 'metal', 0, PI / 4, 0); a.glow(u, 18.05, -2 + v, 1, .16, 1, '#ff5a6a', 0, PI / 4, 0); }
    // inside the die: rings that read the same however it has turned, and a lantern in the middle of its ceiling
    ring(a, 0, 12, -2, 5, BRASS, 40, .4); ring(a, 0, 12.002, -2, 3.6, RED, 32, .3); ring(a, 0, 12.004, -2, 1.4, IVORY, 16, .9); spokes(a, 0, 12, -2, 2, 3.3, IVORY, 12, .3);
    a.glow(0, 16.4, -2, 1.1, .5, 1.1, '#ffd66a', 0, PI / 4, 0); a.box(0, 16.8, -2, 1.5, .3, 1.5, BRASS, 'metal', 0, PI / 4, 0);
    // the cup mouth: its floor is a great throw of pips
    ring(a, 34, 0, 0, 3.9, BRASS, 30, .24); for (const [u, v] of [[-2, -2.4], [2, 2.4], [0, 3.6], [-2.6, 2.6], [2.6, -2.6]]) ring(a, 34 + u, 0.002, v, .5, IVORY, 10, .34);
    // giant dice tumbling in glass chutes at the back
    [[-38, 30, -36, 0], [-8, 38, -44, 1.7], [42, 30, 14, 3.1], [-42, 6, 30, 4.4]].forEach(([x, y, z, ph]) => {
      for (const e of [-2.8, 2.8]) for (const f of [-2.8, 2.8]) for (let h = y - 9; h < y + 9; h += 3) s.box(x + e, h + 1.5, z + f, .22, 3.02, .22, '#bfe8ff', 'metal');
      for (const h of [y - 9, y, y + 9]) { for (const e of [-2.8, 2.8]) { s.box(x + e, h, z, .3, .3, 5.9, BRASS, 'metal'); s.box(x, h, z + e, 5.9, .3, .3, BRASS, 'metal'); } }
      const g = a.group(x, y, z, b => { b.box(0, 0, 0, 3, 3, 3, IVORY, 'bone'); for (const [u, v] of [[-.8, .8], [.8, -.8], [0, 0]]) { b.box(u, v, 1.52, .55, .55, .06, INK); b.box(1.52, v, u, .06, .55, .55, RED); b.box(u, 1.52, v, .55, .06, .55, INK); } });
      a.anim((dt, t) => { const u = ((t + ph * 2) % 8) / 8; g.position.y = y + 7 - 14 * u; g.rotation.set(t * 1.7 + ph, t * 1.1, t * .9); });
    });
    // chip stacks like pillars round the floors, and little dice scattered at the very edges
    const chips = (x, y, z, n, c) => { if (!s.free(x, y + n * .2, z, 1.3, n * .4, 1.3)) return; for (let k = 0; k < n; k++) { const col = k % 3 === 2 ? IVORY : c; a.box(x, y + .17 + k * .36, z, 1.15, .32, 1.15, col, 'cloth', 0, k * .3, 0); a.box(x, y + .165 + k * .36, z, 1.14, .31, 1.14, col, 'cloth', 0, k * .3 + PI / 4, 0); } };
    for (let i = 0; i < 7; i++) { chips(1.2, 4, 18 + i * 2, 2 + (i * 3) % 5, CHIP[i % 5]); chips(19, 4, 18.4 + i * 2, 1 + (i * 2) % 4, CHIP[(i + 2) % 5]); chips(-35.2, 14, 8 + i * 2, 2 + (i * 5) % 4, CHIP[(i + 1) % 5]); }
    for (const [x, y, z, q, c] of [[20.5, 3.4, 33, 2.2, IVORY], [-35.5, 13.6, 23, 2.4, RED], [-30, 19.6, -32.5, 2.6, IVORY], [-10.4, 19.6, -16, 1.4, RED], [38.5, -.2, 8, 2, IVORY], [24, 19.6, -45, 1.8, RED], [36, -6.4, 24, 2.4, IVORY], [24.2, -6.2, 33, 1.6, RED]]) die(x, y + q / 2, z, q, c, c === RED ? IVORY : INK, x * .3);
    // the cups: a leather dice cup behind the start, another pouring at the spout
    const cup = (x, z, y0, h, r, gap) => { for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; if (gap !== undefined && Math.abs(Math.atan2(Math.sin(t - gap), Math.cos(t - gap))) < .9) continue; s.box(x + Math.sin(t) * r, y0 + h / 2, z + Math.cos(t) * r, TAU * r / 18 * 1.05, h, .6, i % 2 ? '#7a3a28' : '#8a4632', 'cloth', 0, t, 0); s.box(x + Math.sin(t) * (r + .12), y0 + h - .2, z + Math.cos(t) * (r + .12), TAU * r / 18 * 1.08, .4, .7, BRASS, 'metal', 0, t, 0); } };
    cup(34, 0, -.6, 3.4, 8, -PI / 2); cup(30, -42, 19.4, 3, 7.4, 0);
    // B: the baffles, brass pegs round the loft
    for (let i = 0; i < 8; i++) for (const z of [5.6, 22.4]) { const x = -33 + i * 2; if (!s.box(x, 15, z, .34, 2.2 + (i % 2), .34, BRASS, 'metal')) continue; s.box(x, 16.3 + (i % 2) * .5, z, .6, .34, .6, CHIP[i % 3], 'metal', 0, PI / 4, 0); }
    // C: the rim of a felt tray
    for (const [x, z, w, d] of [[-20, -30.6, 16.6, .7], [-28.6, -22, .7, 16.6], [-11.4, -18, .7, 7], [-23, -13.4, 8, .7]]) s.box(x, 20.5, z, w, 1.2, d, '#6a3a22', 'wood');
    // painted tables: betting lines on the felt, pips on the velvet, the house face on top
    for (const [x0, z0, x1, z1] of [[4.6, 19.4, 15.4, 19.4], [4.6, 28.6, 15.4, 28.6], [4.6, 19.4, 4.6, 28.6], [15.4, 19.4, 15.4, 28.6], [10, 19.4, 10, 28.6]]) stripe(a, x0, z0, x1, z1 + .001, 4, .18, '#f8f0c8');
    for (const [x, z] of [[7.3, 21.7], [12.7, 26.3], [10, 24], [7.3, 26.3], [12.7, 21.7]]) { a.box(x, 4.012, z, 1.3, .014, 1.3, IVORY, 'plain', 0, PI / 4, 0); a.box(x, 4.022, z, .6, .012, .6, RED, 'plain', 0, PI / 4, 0); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) a.box(-31 + i * 2, 14.01, 10 + j * 2, 1.4, .012, 1.4, '#a8509a', 'cloth', 0, PI / 4, 0); else a.box(-31 + i * 2, 14.012, 10 + j * 2, .4, .014, .4, '#ffd66a', 'plain', 0, PI / 4, 0);
    ring(a, -20, 20, -22, 5.8, '#f8f0c8', 40, .28); ring(a, -20, 20.002, -22, 3, RED, 28, .5); spokes(a, -20, 20, -22, 3.3, 5.5, '#f8f0c8', 6, .2);
    for (const [u, v, w, d] of [[0, .9, 3.2, .4], [-1.4, 2.2, .4, 2.6], [1.4, 2.2, .4, 2.6], [0, 3.4, 3.2, .4], [-.8, -.2, .4, 2.6], [.8, -.2, .4, 2.6], [0, 2.7, .8, 1.2]]) a.box(12 + u * .9, 30.014, -28 + v, w * .9, .016, d, '#c8442a', 'wood');
    ring(a, 12, 30, -26, 4.6, BRASS, 30, .3);
    // lamps hung low over the gaming tables, and the weathercock die
    for (const [x, y, z] of [[2, 11, 32], [-36, 21, 20], [-30, 27, -30], [20.5, 37, -31]]) { if (!s.box(x, y, z, 2.6, .5, 1.6, '#1f6a4a', 'metal')) continue; a.glow(x, y - .32, z, 2.1, .16, 1.1, '#fff0b0'); a.box(x, y + .45, z, 1.6, .4, 1, '#1f6a4a', 'metal'); for (let h = y + .6; h < y + 8; h += 1.6) a.box(x, h + .8, z, .1, 1.6, .1, '#c8a040', 'metal'); }
    { s.box(18.6, 31.5, -30, .16, 3, .16, BRASS, 'metal'); if (s.free(18.6, 34, -30, 1.8, 1.8, 1.8)) { const g = a.group(18.6, 33.8, -30, b => { b.box(0, 0, 0, 1.2, 1.2, 1.2, RED, 'bone'); for (const [u, v] of [[-.3, .3], [.3, -.3]]) b.box(u, v, .62, .22, .22, .05, IVORY); b.box(1.2, 0, 0, 1, .18, .1, BRASS, 'metal'); b.box(-1.1, 0, 0, .7, .7, .08, BRASS, 'metal'); }); a.anim((dt, t) => { g.rotation.y = Math.sin(t * .31) * 2.4 + t * .2; }); } }
    // the pit: felt, a loaded die, drifts of spare chips
    for (let i = 0; i < 9; i++) a.box(27.2 + (i * 1.9) % 6, -5.98 + i * .002, 27.4 + (i * 2.7) % 5.6, .9, .014, .9, CHIP[i % 5], 'cloth', 0, i, 0);
    a.glow(26.2, -2.8, 26.2, .4, .6, .4, '#ffd27a'); a.glow(33.8, -2.8, 33.8, .4, .6, .4, '#ffd27a');
    for (const [x, y, z] of [[2.2, 12, 11.6], [33, 20, -37]]) ring(a, x, y, z, .75, '#fff0b0', 10, .16);
    a.sparkle(0, 20, -2, 11, ['#ffd66a', '#ffffff'], 4, -.3); a.sparkle(12, 33, -26, 5, ['#ffd66a'], 2, .4);
  }

  return {
    id: 'game_dice', name: 'The Dice Tower', line: 'It has been rolling since Tuesday.',
    theme: { sky: ['#101a40', '#8a4a78'], fog: [52, 150], sun: '#ffe8c0', light: [.92, .86, .96], air: ['#ffd66a', '#ff7aa8'], abyss: { type: 'dark', colors: ['#10241e', '#175040', '#e8c060'] } },
    floorY: -16,
    palette: { top: '#f4ecd8', side: '#c8a878', under: '#7a5a40', trim: '#ffd66a', pattern: 'bone' },
    skins: {
      leather: { top: '#a85a3a', side: '#7a3a28', under: '#4a2018', trim: '#e8b860', pattern: 'cloth' },
      ivory: { top: '#f4ecd8', side: '#c8b090', under: '#8a7058', trim: '#d8334a', pattern: 'bone' },
      felt: { top: '#2a9a68', side: '#6a3a22', under: '#3a2012', trim: '#e8b860', pattern: 'cloth' },
      die: { top: '#3a2c50', side: '#e8dcc0', under: '#8a7a68', trim: '#d8334a', pattern: 'wood', wall: '#f4ecd8', roof: '#f4ecd8' },
      pit: { top: '#1f7a52', side: '#5a2a1c', under: '#2a1410', trim: '#e8b860', pattern: 'cloth', wall: '#8a4632' },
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
    switches: [{ flag: 'peg', k: 'lever', at: [2.2, 12, 11.6], mode: 'toggle' }, { flag: 'spout', k: 'crank', at: [33, 20, -37], mode: 'once' }],
    volumes: [], lights: [],
    start: [34, 0, 0], exit: [31.6, 20, -40],
    checkpoints: [[34, 0, 0], [10, 4, 24], [-26, 14, 14], [-20, 20, -22], [12, 30, -26], [31.6, 20, -40], [0, 12, 10.6]],
    sites, marks, terraces, graph: 'b|a > c > top',
    gates: [gate('g1', 0, 12, -15.4, 6, 0, ['a', 'b'], true), gate('g2', .1, 20, -30.8, 3, .66, ['c'])],
    zones: [
      { x: 12, y: 25, z: -26, r: 10.5, h: 6, yaw: 'path', pitch: .82, dist: 7.6 },
      { x: 37, y: 10, z: -18, r: 8, h: 11, yaw: 'path', pitch: .9, dist: 7.4 }
    ],
    secrets: [[-8.55, 12, 6.55], [-4, 20, -38], [33, -6, 33]],
    chests: [[16, 4, 29], [-32, 14, 19], [-26, 20, -28], [33, 20, -43.4]],
    find: { id: 'dice_loaded', name: 'The Loaded Die', at: [30, -6, 30], r: 2, v: 'BEAT', p: { bpm: 80, hits: 4, act: 'attack' } },
    mechanic: { id: 'tumble_room', family: 'rotate to rewire' },
    props: ['dice cups', 'pip bollards', 'felt drapes', 'glass dice chutes', 'weathercock die', 'chip stacks', 'brass gimbal'],
    cast: 'clock', hazard: null,
    arrive: { style: 'walk', name: 'The unfolding die', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the die door', prop() {} },
    art
  };
})();

/* =====================================================================================================
   5. blades: an old battlefield split by a black rift. Low barrows to the south, high barrows to the
      north, and the giants' dropped swords are the only ways between them.
   ===================================================================================================== */
const blades = (() => {
  // solid ground: a barrow that goes all the way down, so nothing here floats
  const mesa = (x0, x1, z0, z1, y, skin) => ({ k: 'block', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y0: -16, y1: y, top: true, skin });
  const blade = (pts, w = 4) => stairs(pts, w, { skin: 'flat', rail: 'both' });
  const strap = (a, b) => bridge(a, b, 3, { skin: 'leather', sag: .3 });
  const stone = (x, z, y, w, d, h) => ({ k: 'block', x, z, w, d, y0: y, y1: y + h, hide: true });   // solid, drawn by the art
  const P1 = deck(8, 4.8, 4, 5, 4, { skin: 'flat', swing: { pivot: [8, 22.8, 4], amp: .7, period: 9, plane: 'x' } });
  const MESAS = [
    mesa(14.5, 39, 23, 41, 0, 'moor'),                                            // S pilgrim field
    mesa(-7, 15, 13, 31, 0, 'forge'),                                             // A forge ring
    mesa(-17, -6.5, 22, 31.5, 0, 'moor'),                                         // the west spur
    mesa(21.6, 36, -13.5, 3.5, 9, 'camp'),                                          // D squire camp
    mesa(-34, -18, -18, -2, 12, 'guard'),                                         // B crossguard barrow
    mesa(-3, 15, -32.5, -17.5, 18, 'shield'),                                     // C shield barrow
    mesa(24, 36, -40, -28, 14, 'road')                                            // X red gap
  ];
  // standing stones and barrow mounds: cover and corners on the open ground
  const STONES = [
    [17, 38.8, 0, 3.4, 2, 2.2], [37.4, 39, 0, 2, 2.6, 3], [19, 30, 0, 1.6, 1.6, 2.4],
    [-5.4, 29.6, 0, 1.8, 1.8, 2.8], [15, 25.7, 0, 3, 6.5, 3.4], [13.4, 14.6, 0, 1.6, 1.6, 3.4], [-15.4, 30, 0, 2, 2, 2.4],
    [-33.1, -7.4, 12, 1.6, 1.6, 3.2], [-18.9, -2.9, 12, 1.6, 1.6, 2.4], [-23, -17, 12, 1.4, 1.4, 4],
    [-1.6, -31, 18, 1.6, 1.6, 4.4], [13.6, -31, 18, 1.6, 1.6, 4.4], [25, -39, 14, 1.4, 1.4, 4], [35, -39, 14, 1.4, 1.4, 4],
    [34.6, 2.2, 9, 1.6, 1.6, 2.6], [23, 2.2, 9, 1.4, 1.4, 3.4]
  ];
  const pieces = [
    ...MESAS,
    ...STONES.map(([x, z, y, w, d, h]) => stone(x, z, y, w, d, h)),
    // up the long fallen blade to the squire camp
    { k: 'ramp', a: [32, 0, 23.2], b: [32, 9, 3.2], w: 4.4, skin: 'flat' },
    // west over the rift to the crossguard
    blade([[-11, 0, 23.5], [-14, 0, 18.5], [-28, 5, 16], [-23.8, 8.6, 7], [-28, 12, -2.4]]),
    // the sword standing in the rift: spiral up it to the shield
    deck(-8, 0, 11.2, 4, 6.4, { skin: 'forge' }),
    helix(-10, 4, 5.5, 3, 0, 18, 0, -PI * 3, { skin: 'iron', look: 'stairs', flat: .55 }),
    bridge([-10, 18, -1.5], [-1, 18, -17.7], 3, { skin: 'leather', sag: .3 }),
    strap([-18.2, 12, -14], [-2.8, 18, -24]),                                     // the crossguard strap
    blade([[21.8, 9, -10], [10, 12, -3], [12, 18, -17.7]], 3.2),                  // the camp's broken blade
    strap([14.8, 18, -28], [24.2, 14, -33]),
    blade([[32, 9, -13.4], [36, 11.4, -21], [32, 14, -28.2]], 3),
    // to the pommel of the hero's sword: the high road from the shield, or the second spiral
    blade([[6, 18, -32.3], [2, 23, -41], [-12, 28, -41], [-15.5, 30, -34.4]], 3),
    disc(-18, 30, -30, 5.5, { skin: 'pommel' }),                                  // T pommel
    deck(-18.6, 30, -37, 3.8, 4, { skin: 'pommel' }),
    deck(-34, 12, -19.2, 4, 3, { skin: 'guard' }),
    helix(-36, -26, 6, 3, 12, 30, 0, -PI * 3, { skin: 'iron', look: 'stairs' }),
    path([[-36, 30, -32], [-30, 30, -31], [-23, 30, -30]], 3, { skin: 'iron', look: 'plank' }),
    zip([-16.4, 30, -27], [27, 0, 31.6], { shortcut: true }),                 // the long pennant line home, over everything
    zip([13.6, 18, -19], [37.6, 0, 27], { shortcut: true }),                   // the pennant line back to the pilgrim field
    zip([-19.6, 12, -5.4], [-4.5, 0, 22], { shortcut: true }),                        // and one from the crossguard to the spur
    // under the spur, the buried helm; the chain lift comes up beside the crossguard
    stairs([[-16.8, 0, 27], [-26.6, -6, 30]], 3, { skin: 'iron', rail: 'both' }),
    room(-31, -6, 30, 9, 9, { h: 4, roof: 'dome', skin: 'helm', doors: [{ side: 'e', at: 0, w: 3.4 }, { side: 'n', at: -.5, w: 3.4 }] }),
    path([[-31.5, -6, 25.6], [-39, -6, 17], [-32.5, -6, 9], [-32.5, -6, 1.2]], 3, { skin: 'iron' }),
    lift(-32.5, -5.94, -.35, 3.4, 3.6, [0, 17.94, 0], { skin: 'guard', speed: 5 }),
    // the sword that never stopped swinging: board it from the spiral, ride it to the camp
    P1,
    deck(19.6, 9, 7.7, 4, 3.4, { skin: 'guard', open: true })
  ];
  const { sites, marks, terraces } = places({
    a: [4, 0, 22, 14, 12], b: [-26, 12, -10, 14, 12], c: [6, 18, -25, 16, 12], top: [-18, 30, -30, 6, 6],
    lm: [-18, 30, -33, 3, 3], hide: [-31, -6, 30, 4, 4], npc: [33, 0, 31, 3, 3], s0: [-18.2, 12, -14, 3, 3], s1: [-2.8, 18, -24, 3, 3]
  }, { in: [30, 0, 39.6], out: [30, 14, -38.4] });
  const grid = walkIndex([...pieces, ...MESAS.map(m => ({ k: 'deck', x: m.x, y: m.y1, z: m.z, w: m.w, d: m.d }))]);

  function art(a) {
    const s = kitFor(a, grid);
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
        if (glow && i % 2 === 0) { a.glow(q[0] + S * (th * .5 + .1), q[1], q[2] + C * (th * .5 + .1), w * .1, H / n * .55, .06, RUNE, 0, yaw, -lean); a.glow(q[0] + S * (th * .5 + .1), q[1] + .2, q[2] + C * (th * .5 + .1), w * .24, .14, .06, RUNE, 0, yaw, -lean); }
      }
      const g = at(H + w * .12); s.box(g[0], g[1], g[2], w * 2.6, w * .28, w * .4, GOLD, 'metal', 0, yaw, -lean);
      for (const e of [-1, 1]) { const q = at(H + w * .02, e * w * 1.35); s.box(q[0], q[1], q[2], w * .26, w * .55, w * .34, GOLD, 'metal', 0, yaw, -e * .4); }
      for (let k = 0; k < 4; k++) { const q = at(H + w * (.4 + k * .3)); s.box(q[0], q[1], q[2], w * .34, w * .31, w * .34, k % 2 ? WRAP : '#4a1a2a', 'cloth', 0, yaw, -lean); }
      const t = at(H + w * 1.75); s.box(t[0], t[1], t[2], w * .6, w * .6, w * .6, GOLD, 'metal', 0, yaw + PI / 4, PI / 4);
    };

    // barrow cliffs: broken rock down every face, strata, and roots of old iron
    const EARTH = ['#5e4048', '#6e4a4a', '#4a3240', '#7a5a52'];
    MESAS.forEach((m, mi) => {
      const x0 = m.x - m.w / 2, x1 = m.x + m.w / 2, z0 = m.z - m.d / 2, z1 = m.z + m.d / 2, y = m.y1;
      for (const [ax, az, bx, bz, ox, oz] of [[x0, z1, x1, z1, 0, 1], [x1, z1, x1, z0, 1, 0], [x1, z0, x0, z0, 0, -1], [x0, z0, x0, z1, -1, 0]]) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 3.2)), yaw = Math.atan2(bx - ax, bz - az);
        for (let i = 0; i < n; i++) {
          const u = (i + .5) / n, px = ax + (bx - ax) * u, pz = az + (bz - az) * u, k = (i * 7 + mi * 3) % 5;
          for (let j = 0, top = y - 1.1 - k * .3; top > -15 && j < 4; j++) {
            const h = 2.4 + ((i + j * 2 + mi) % 3) * 1.3, out = .35 + ((i * 3 + j) % 4) * .28;
            s.box(px + ox * out * .5, top - h / 2, pz + oz * out * .5, out + .5, h, L / n * (.7 + (j % 2) * .25), EARTH[(k + j) % 4], j % 2 ? 'stone' : 'crack', (i % 3 - 1) * .05, yaw, 0);
            top -= h + .25;
          }
          // the lip: tufts of dead grass hang over, and now and then a skull-sized stone
          s.box(px + ox * .22, y - .34, pz + oz * .22, .42, .62, L / n * .92, k % 2 ? '#8a8a58' : '#76704a', 'leaf', 0, yaw, 0);
          if (k === 1) s.box(px + ox * .7, y - .3, pz + oz * .7, .8, .7, .8, '#b8a8a0', 'bone', 0, i + mi, 0);
          if (k === 3 && y > 4) for (let q = 0; q < 4; q++) s.box(px + ox * (1.05 + q * .12), y - 1 - q * 1.1, pz + oz * (1.05 + q * .12), .22, 1.15, .5, RUST, 'metal', oz * .12, yaw, -ox * .12);
        }
      }
    });
    // the standing stones and barrow mounds that are solid
    STONES.forEach(([x, z, y, w, d, h], i) => {
      a.box(x, y + h * .42, z, w, h * .84, d, i % 2 ? '#7a6a78' : '#6a5a6a', 'stone', 0, 0, 0);
      a.box(x, y + h * .9, z, w * .7, h * .2, d * .7, '#8a7a86', 'stone', 0, .5, 0);
      a.box(x, y + .15, z, w + .24, .3, d + .24, '#54503a', 'leaf', 0, 0, 0);
      if (i % 3 === 0) a.glow(x, y + h * .5, z + d / 2 + .03, .18, .7, .03, RUNE);
    });

    // the rift floor: black mud, bones and a thousand small swords
    for (let i = -5; i <= 4; i++) for (let j = -5; j <= 4; j++) a.box(i * 10 + 5, -16.3 - ((i * 3 + j) & 3) * .05, j * 10 + 5, 10, .4, 10, (i + j) & 1 ? '#2a1424' : '#22101e', 'crack');
    for (let i = 0; i < 90; i++) { const x = a.rr(-44, 44), z = a.rr(-44, 44), h = a.rr(1.4, 4), t = a.rr(-.45, .45), yw = a.rr(0, PI); if (!s.box(x, -16 + h / 2, z, .3, h, .08, i % 3 ? '#8a86a0' : RUST, 'metal', 0, yw, t)) continue; s.box(x - Math.sin(t) * h * .46 * Math.cos(yw), -16 + h * .92, z + Math.sin(t) * h * .46 * Math.sin(yw), 1, .2, .22, GOLD, 'metal', 0, yw, t); }
    for (let i = 0; i < 40; i++) { const x = a.rr(-42, 42), z = a.rr(-42, 42); s.box(x, -15.8, z, a.rr(.5, 1.6), .4, a.rr(.3, .7), '#b8a8a0', 'bone', 0, a.rr(0, PI), 0); }
    // the field of the fallen: giants' swords all round, leaning as they fell
    [[-43, 40, -16, 2, 2.2, .14, .5], [-43, 9, -16, 18, 3, .08, 1.2], [13, -44, -16, 26, 3.4, -.1, .1], [43, -24, -16, 20, 3, -.12, 1.4], [43, 16, -16, 6, 2.4, .2, 1.8], [44, 44, -16, 6, 2, -.16, .9], [8, 43, -16, -4, 1.8, .22, -.2], [-22, 43, -16, 8, 2.6, -.14, .4], [12, -4, -16, -2, 2.4, .3, .7], [-18, -24, -16, 4, 2.2, -.25, 2.4]]
      .forEach(([x, z, y0, y1, w, lean, yaw]) => sword(x, z, y0, y1, w, lean, yaw, STEEL, w > 2.5));
    // the sword the first spiral winds round
    sword(-10, 4, -16, 21, 3.6, 0, 0, '#c8c8dc', true);
    // the hero's sword: its pommel is the top of the world
    { const x = -18, z = -30;
      for (let i = 0; i < 9; i++) { const y = -16 + i * 3.95, k = Math.min(1, .2 + i * .22);
        a.box(x, y + 1.98, z, 9 * k, 3.97, 1.5, i % 2 ? '#d4d4e8' : '#c4c2da', 'metal'); a.box(x, y + 1.98, z, 1.4 * k, 3.95, 1.62, DARK, 'metal');
        for (const e of [-1, 1]) a.glow(x + e * 4.62 * k, y + 1.98, z, .34, 3.95, .8, '#f4f4ff');
        if (i > 0 && i < 8) { a.glow(x, y + 1.7, z + .84, .3, 2, .06, RUNE); a.glow(x + (i % 2 ? .3 : -.3), y + 2.5, z + .85, 1, .26, .06, RUNE); a.glow(x + (i % 3 - 1) * .4, y + 1, z + .85, .7, .22, .06, RUNE, 0, 0, i % 2 ? .6 : -.6); } }
      s.box(x, 20.4, z, 20, 2.2, 3, GOLD, 'metal'); s.box(x, 20.4, z, 6, 3, 3.6, '#e0c070', 'metal');
      for (const e of [-1, 1]) { s.box(x + e * 10.2, 19.8, z, 2, 3.6, 2.8, GOLD, 'metal', 0, 0, e * .35); s.glow(x + e * 10.4, 19.6, z + 1.55, .9, .9, .1, '#ff3a6a', 0, 0, PI / 4); }
      for (let i = 0; i < 6; i++) s.box(x, 22 + i * .95, z, 2.8, .96, 2.8, i % 2 ? WRAP : '#4a1a2a', 'cloth', 0, i % 2 * .25, 0);
      drum(s, x, z, 27.4, 29.3, 5.2, GOLD, 'metal'); drum(a, x, z, 27, 27.5, 3.4, '#a88a40', 'metal'); a.glow(x, 28.4, z + 5.3, 1.6, 1.6, .2, '#ff3a6a', 0, 0, PI / 4);
      a.sparkle(x, 22, z + 3, 7, [RUNE, '#ffffff'], 10, .7);
      for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; if (s.free(x + Math.sin(t) * 6.1, 30.6, z + Math.cos(t) * 6.1, .9, 1.2, .9)) { a.box(x + Math.sin(t) * 6, 30.1, z + Math.cos(t) * 6, .7, 1.4, .7, GOLD, 'metal', 0, t, 0); if (i % 3 === 0) a.glow(x + Math.sin(t) * 6, 31, z + Math.cos(t) * 6, .34, .34, .34, RUNE, .6, t, .6); } }
    }
    // the swinging sword itself: chains from the sky, the flat of the blade underfoot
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
    // fullers and edges on the fallen blades, so they read as swords underfoot
    const fuller = (p, q, w) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], H = Math.hypot(dx, dz), L = Math.hypot(H, dy), n = Math.ceil(L / 2); for (let i = 0; i < n; i++) { const u = (i + .5) / n; a.box(p[0] + dx * u, p[1] + dy * u + .012, p[2] + dz * u, w, .012, L / n * .9, RUNE, 'metal', -Math.atan2(dy, H), Math.atan2(dx, dz), 0); } };
    fuller([32, 0, 23.2], [32, 9, 3.2], .34);
    for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, z = 23.2 - 20 * u, y = 9 * u; for (const e of [-1, 1]) s.box(32 + e * 2.45, y - .34, z, .5, .34, 2.3, EDGE, 'metal', .42, 0, 0); }
    // its hilt lies across the foot of the camp
    for (let k = 0; k < 4; k++) s.box(32, -1.2 - k * .2, 24.6 + k * 1.1, 1.6, 1.4, 1.2, k % 2 ? WRAP : '#4a1a2a', 'cloth');

    // A, the forge ring: coal fires, a bellows and the cold anvil floor
    for (const [x, z] of [[-5, 15.4], [13.2, 23], [-4.6, 26]]) { drum(a, x, z, -.2, .7, .8, '#3a3040', 'stone'); a.fire(x, .7, z, ['#ff5a1f', '#ffb02e'], 1.3); }
    ring(a, 4, 0, 22, 5.6, '#ff8a3a', 40, .16); ring(a, 4, .002, 22, 5.1, '#3a2c38', 40, .5); ring(a, 4, .004, 22, 2.2, '#3a2c38', 20, .4); spokes(a, 4, 0, 22, 2.4, 4.8, '#6a5060', 9, .3);
    // the pilgrim field: a trodden road, ruts and dry grass
    for (let i = 0; i < 16; i++) a.box(30 - i * 1.15 + Math.sin(i) * .4, .006 + (i % 2) * .001, 33.5 - i * .55, 1.7, .012, 2.2, '#9a8470', 'sand', 0, -1.1, 0);
    for (let i = 0; i < 70; i++) { const x = a.rr(15.5, 38), z = a.rr(24, 40); a.box(x, .1, z, .08, a.rr(.14, .3), .26, a.pick(['#9a9a5a', '#b0a060', '#6a7a48']), 'leaf', 0, a.rr(0, PI), a.rr(-.3, .3)); }
    for (let i = 0; i < 30; i++) { const x = a.rr(-16, -8), z = a.rr(23, 31); a.box(x, .09, z, .08, a.rr(.12, .26), .24, '#9a9a5a', 'leaf', 0, a.rr(0, PI), a.rr(-.3, .3)); }
    // B, the crossguard barrow: gold ends and a ruby
    for (const x of [-34, -18]) { s.box(x, 11, -10, 2.4, 1.8, 7, GOLD, 'metal'); s.glow(x + (x < -26 ? -1.25 : 1.25), 11, -10, .1, .9, .9, '#ff3a6a', PI / 4); }
    ring(a, -26, 12, -10, 4.8, '#8a6a30', 34, .4); ring(a, -26, 12.002, -10, 1.6, '#c8405a', 16, .8);
    // C, the great shield laid in the barrow: rim, boss and quarters
    ring(a, 6, 18, -25, 6.6, GOLD, 48, .5); ring(a, 6, 18.002, -25, 4.2, '#8a2a3a', 36, 1.2); ring(a, 6, 18.004, -25, 1.5, GOLD, 16, .6); spokes(a, 6, 18, -25, 1.9, 6.3, GOLD, 4, .5, PI / 4);
    // D, the squire's camp: a gauntlet for a tent, a fire and a torn banner
    for (let k = 0; k < 4; k++) s.box(38 - .1 * k, 10.3 + k * .15, -9 + k * 1.5, 1.7 - k * .12, 2.6 + k * .4, 1.25, k % 2 ? DARK : '#6a6684', 'metal', -.2, 0, 0);
    s.box(38, 9.9, -2.4, 2.4, 1.8, 2.6, '#6a6684', 'metal'); s.box(38, 11, -2.4, 2.7, .4, 2.9, GOLD, 'metal');
    drum(a, 23.6, -12, 9, 9.35, .9, '#4a3a40', 'stone'); a.fire(23.6, 9.4, -12, ['#ff5a1f', '#ffd23a'], 1);
    a.box(34.8, 12.4, -12, .26, 6.8, .26, '#5a3a28', 'wood'); for (let k = 0; k < 5; k++) a.box(33.9 + (k === 4 ? .45 : k * .06), 15 - k * .72, -12 + (k % 2) * .08, 1.8 - (k === 4 ? .9 : k * .12), .7, .1, k % 2 ? RED : '#a82a4a', 'cloth');
    for (let i = 0; i < 5; i++) a.box(23 + i * 1.5, 9.012, -10 + (i % 2) * .3, 1.3, .014, 2, i % 2 ? '#8a6a52' : '#6a4a40', 'cloth', 0, i * .12, 0);
    // rust flowers, small shields and fallen arrows on every barrow
    const flower = (x, y, z, i) => { a.box(x, y + .3, z, .1, .6, .1, '#5a4a30', 'bark'); for (let k = 0; k < 5; k++) a.box(x + Math.sin(k * 1.257) * .2, y + .62, z + Math.cos(k * 1.257) * .2, .2, .08, .26, i % 2 ? RUST : '#d87a3a', 'metal', 0, k * 1.257, 0); a.glow(x, y + .68, z, .14, .12, .14, '#ffd27a'); };
    MESAS.forEach((m, mi) => { for (let i = 0; i < 12; i++) { const t = i * 2.399 + mi, x = m.x + Math.sin(t) * (m.w / 2 - .7), z = m.z + Math.cos(t) * (m.d / 2 - .7); if (i % 3 === 0) flower(x, m.y1, z, i); else a.box(x, m.y1 + .012 + i * .0006, z, .09, .016, 1.1, '#c8b890', 'wood', 0, t * 3, 0); } });
    for (const [x, y, z, t] of [[36, .2, 27, .4], [-5.6, .2, 20, 1.2], [-32.6, 12.2, -6, 2.4], [-1.8, 18.2, -23, .8], [25, 14.2, -30, 2]]) { a.box(x, y, z, 1.6, .14, 1.6, '#7a2a3a', 'metal', 0, t, 0); a.box(x, y + .06, z, .5, .2, .5, GOLD, 'metal', 0, t, 0); }
    // the helm that talks: brow, eye slits and a red plume over the buried room
    s.box(-31, -1.7, 34.8, 8, .8, 1, GOLD, 'metal'); for (let i = 0; i < 9; i++) s.box(-31, .2 + Math.sin(i / 8 * PI) * 3.4, 26.5 + i * .95, .7, 2.2, 1, i % 2 ? RED : '#a82a4a', 'cloth');
    drum(a, -31, 30, -16, -6.7, 6, '#5a5670', 'metal');
    for (const x of [-33.6, -28.4]) a.glow(x, -3.3, 34.56, 1.7, .5, .06, '#ffd27a');
    // the red gap: two colossal hilts crossed over the way out
    for (const e of [-1, 1]) sword(30 + e * 7.6, -43.6, 4, 22, 1.8, -e * .42, 0, STEEL, true);
    ring(a, 30, 0, 34, 3.4, GOLD, 26, .2); ring(a, 30, 14, -36, 3.4, GOLD, 26, .2);
    a.sparkle(4, 4, 22, 8, ['#ffd27a', '#ff8a3a'], 4, .8); a.sparkle(30, 18, -38, 5, ['#ff5a7a', '#c8a0ff'], 3, .5); a.sparkle(6, 22, -25, 9, ['#c8a0ff'], 2, .4); a.sparkle(-6, -10, 0, 30, ['#c8a0ff', '#ff8a5a'], 3, .6);
  }

  return {
    id: 'blades', name: 'Graveyard of Giant Blades', line: 'Whoever carried these lost.',
    theme: { sky: ['#180828', '#b4485e'], fog: [50, 140], sun: '#ffc8a0', light: [.95, .78, .88], air: ['#c8a0ff', '#ffd27a'], abyss: { type: 'dark', colors: ['#2a1022', '#5a2038', '#ffb070'] } },
    floorY: -16,
    palette: { top: '#8a7486', side: '#5a4458', under: '#3a2838', trim: '#c8a85a', pattern: 'stone' },
    skins: {
      moor: { top: '#857c5c', side: '#5e4048', under: '#3a2430', trim: '#b0a878', pattern: 'sand' },
      forge: { top: '#8a6a64', side: '#543c4a', under: '#362430', trim: '#ff9a4a', pattern: 'brick' },
      camp: { top: '#a08468', side: '#5e4048', under: '#3a2a2a', trim: '#d8a878', pattern: 'sand' },
      guard: { top: '#778468', side: '#5a4450', under: '#382838', trim: '#e0c070', pattern: 'stone' },
      shield: { top: '#a84a58', side: '#5e3444', under: '#421824', trim: '#e0c070', pattern: 'metal' },
      road: { top: '#94808c', side: '#5e4450', under: '#3a2c38', trim: '#d8b8a0', pattern: 'stone' },
      flat: { top: '#d4d0e8', side: '#8a86a4', under: '#5a5670', trim: '#8ac8ff', pattern: 'metal' },
      leather: { top: '#b06a48', side: '#6a2a34', under: '#421a24', trim: '#e8b860', pattern: 'wood' },
      iron: { top: '#9a90b4', side: '#5a5274', under: '#2e2840', trim: '#e0d8f8', pattern: 'metal' },
      pommel: { top: '#e0c478', side: '#a8843a', under: '#6a5020', trim: '#fff0b8', pattern: 'metal' },
      helm: { top: '#6a6480', side: '#484258', under: '#2c2838', trim: '#c8a85a', pattern: 'metal', wall: '#5e5874', roof: '#7a7494' }
    },
    pieces,
    flags: [], switches: [], volumes: [], lights: [],
    start: [30, 0, 34], exit: [30, 14, -36],
    checkpoints: [[30, 0, 34], [4, 0, 22], [-26, 12, -10], [6, 18, -25], [-18, 30, -30], [30, 14, -36], [28, 9, -5]],
    sites, marks, terraces, graph: 'a+b > c > top',
    gates: [gate('g1', -1.4, 18, -17, 3.4, 2.63, ['a', 'b']), gate('g2', -3.2, 18, -23.8, 3.4, 2.15, ['a', 'b']), gate('g3', 12, 18, -17.4, 3.6, 3.0, ['a', 'b']), gate('g4', 15.2, 18, -28.2, 3.4, 2.06, ['a', 'b']), gate('g5', 6, 18, -32.6, 3.4, PI, ['c']), gate('g6', -34, 12, -19.2, 3.4, PI / 2, ['c'])],
    zones: [
      { x: -10, y: 9, z: 4, r: 7.8, h: 10, yaw: 'path', pitch: .92, dist: 7.4 },
      { x: -36, y: 21, z: -26, r: 8, h: 10, yaw: 'path', pitch: .92, dist: 7.4 }
    ],
    secrets: [[-18, 30, -38], [19.6, 9, 8], [-34.2, -6, 33]],
    chests: [[36, 0, 34], [-31, 12, -5.5], [11.5, 18, -30], [33.5, 9, -7]],
    find: { id: 'blade_helm', name: 'The Helm With A Voice', at: [-31, -6, 30], r: 2, v: 'PICK', p: { rounds: 3 } },
    mechanic: { id: 'pendulum', family: 'pendulum' },
    props: ['snapped hilts', 'dented shields', 'rust flowers', 'gauntlet tent', 'torn banner', 'hanging swords', 'buried helm'],
    cast: 'blades', hazard: null,
    arrive: { style: 'walk', name: 'The crossed hilts', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the crossed hilts', prop() {} },
    art
  };
})();

/* =====================================================================================================
   6. anvil: the forge at the middle of the world. An anvil you stand on, a hammer that keeps its own time.
   ===================================================================================================== */
const anvil = (() => {
  const steps = (pts, skin, w = 3) => stairs(pts, w, { skin, rail: 'both' });
  const chain = (a, b) => bridge(a, b, 2.4, { skin: 'chain', sag: .4 });
  const links = (x, y, z) => disc(x, y, z, 2.6, { skin: 'plate' });
  const pieces = [
    deck(0, 8, 38, 12, 8, { skin: 'soot' }),                                     // S soot stair
    steps([[-4, 8, 38], [-6, 8, 38], [-18, 6, 34], [-24, 4, 22.5], [-24, 4, 20]], 'brick'),
    path([[6, 8, 38], [18, 9, 32], [26, 12, 14]], 3, { skin: 'brick', look: 'stairs' }),
    deck(-26, 4, 14, 16, 16, { skin: 'ingot' }),                                 // A ingot yard
    deck(28, 12, 6, 14, 18, { skin: 'bellows' }),                                // B bellows gallery
    deck(0, 20, -6, 18, 16, { skin: 'face' }),                                   // C the anvil face
    // the chains across the moat, in front of the anvil
    chain([-18, 4, 17.5], [-.5, 8, 16.9]), links(2, 8, 16.6), chain([4.5, 8, 16], [21.2, 12, 10]),
    // up to the face: the chimney spiral and the bellows stair
    deck(-19, 4, 5, 3.5, 3, { skin: 'ingot' }),
    helix(-19, -4, 8, 3, 4, 20, 0, -PI * 3, { skin: 'plate', look: 'stairs' }),
    path([[-19, 20, -12], [-8.6, 20, -11]], 3, { skin: 'plate' }),
    steps([[23, 12, -2], [20, 12, -2], [19, 16, -14], [9.4, 20, -12], [8, 20, -12]], 'brick'),
    // the long chain walk round to the quench trough
    chain([-34, 4, 12], [-41.1, 8, -5.7]), links(-42, 8, -8), chain([-41, 8, -10.3], [-35, 10, -21.7]), links(-34, 10, -24), chain([-31.6, 10, -24.6], [-20, 12, -27]),
    deck(-14, 12, -30, 12, 12, { skin: 'trough' }),                              // W quench trough
    steps([[-9, 12, -30], [-7, 12, -30], [3, 16, -26], [-7, 20, -13.5], [-7, 20, -12]], 'brick'),
    deck(7, 16, -26, 6, 4, { skin: 'plate' }),                                   // behind the anvil
    // to the hammer pivot, three ways
    steps([[3, 20, -12], [3, 20, -14.5], [16, 24, -18], [13, 30, -32], [6, 30, -31]], 'plate'),
    path([[-19, 12, -33], [-21.8, 12, -34.6]], 3, { skin: 'plate' }),
    helix(-28, -36.5, 6.5, 3, 12, 30, 1.27, -6.3, { skin: 'plate', look: 'stairs' }),
    path([[-21.8, 30, -34.5], [-3, 30, -34]], 3, { skin: 'plate' }),
    disc(2, 30, -32, 5.5, { skin: 'pivot' }),                                    // T hammer pivot
    steps([[28, 12, -1], [28, 12, -4], [34, 14, -11], [31, 16, -19.5], [31, 16, -21]], 'brick'),
    deck(30, 16, -24, 10, 10, { skin: 'soot' }),                                 // X ladle gate
    steps([[30, 16, -28], [31, 16, -30], [38, 21, -40], [24, 26, -42], [9, 30, -42], [4, 30, -36]], 'plate'),
    zip([2, 30, -27.5], [2, 8, 35], { shortcut: true }),
    // under the yard: the slag cellar, and the climb to the trough
    steps([[-30, 4, 8], [-30, 4, 6], [-33, 0, -6], [-33, -4, -18]], 'brick'),
    room(-34, -4, -22, 9, 9, { h: 4, skin: 'slag', doors: [{ side: 's', at: 1, w: 3.4 }, { side: 'e', at: 0, w: 3.4 }] }),
    path([[-31, -4, -22], [-20.9, -4, -26]], 3, { skin: 'slag' }),
    ladder(-20.45, -26, -4, 12, -PI / 2, { style: 'chain' }),
    // heat vents throw you upward
    deck(-27.5, 3, -23, 4, 5, { skin: 'plate', open: true }),
    deck(18.8, 18, 13, 4, 4, { skin: 'plate' }),
    path([[16.9, 18, 12], [12, 20, 7], [8, 20, .6]], 3, { skin: 'plate' })
  ];
  const { sites, marks, terraces } = places({
    a: [-26, 4, 14, 14, 14], b: [28, 12, 6, 14, 14], c: [0, 20, -6, 16, 14], top: [2, 30, -32, 6, 6],
    lm: [0, 20, -12, 3, 3], hide: [-34, -4, -22, 4, 4], npc: [3.5, 8, 35.5, 3, 3], s0: [-34, 4, 12.3, 3, 3], s1: [-19.8, 12, -27, 3, 3]
  }, { in: [0, 8, 41], out: [30, 16, -27.4] });
  const grid = walkIndex(pieces);

  function art(a) {
    const s = kitFor(a, grid);
    const IRON = '#4a4456', IRON2 = '#5c5468', DARK = '#2e2836', HOT = '#ff7a1f', GOLD = '#ffc04a', BRICK = '#7a4438', COAL = '#241c22';
    // the colossal anvil under the face: foot, waist, shoulders, horn and heel
    const slab = (x, y0, y1, z, w, d, c) => { s.box(x, (y0 + y1) / 2, z, w, y1 - y0, d, c, 'metal'); };
    slab(0, -14, -9, -6, 24, 16, IRON); slab(0, -9, -6.5, -6, 19, 13, IRON2); slab(0, -6.5, 8, -6, 9, 8, DARK); slab(0, -4, 6, -6, 11, 6, IRON); slab(0, 8, 11.5, -6, 13, 11, IRON2); slab(0, 11.5, 15, -6, 17, 14, IRON);
    slab(0, 15, 18.2, -6, 19.6, 17.4, IRON2); slab(0, 18.2, 19.3, -6, 20.4, 18, '#8a8498');
    for (let i = 0; i < 8; i++) slab(10.6 + i * 1.35, 14.6 + i * .34, 18.9 - i * .06, -6, 1.4, 8.4 - i * 1, i % 2 ? IRON2 : '#66607a');
    slab(-11.6, 15.4, 18.8, -6, 3.2, 10, IRON);
    for (const y of [-9, 8, 15, 18.2]) for (const e of [-1, 1]) { const hw = y < 0 ? 12.05 : y < 9 ? 6.55 : y < 17 ? 8.55 : 9.85, hd = y < 0 ? 8.05 : y < 9 ? 5.55 : y < 17 ? 7.05 : 8.75; s.glow(0, y, -6 + e * hd, hw * 2 - 1, .16, .12, HOT); s.glow(e * hw, y, -6, .12, .16, hd * 2 - 1, HOT); }
    for (const [u, v] of [[0, 3], [-.8, 2.2], [.8, 2.2], [0, 1], [0, -.2]]) a.glow(u, 1 + v, -1.96 + .02, .7, .9, .06, GOLD, 0, 0, PI / 4);
    // islands of black glass in the moat hold everything else up
    const crag = (x, y, z, r) => { let at = y - .75, i = 0; while (at > -13 && i < 9) { const h = 2.6 + (i % 3), q = r * (.55 + Math.min(.5, i * .09)) * (i % 2 ? 1.08 : .92); drum(s, x, z, at - h, at, q, i % 2 ? '#2c2230' : '#3a2c38', 'crack', i * .5 + x); if (i % 2 === 0) for (let k = 0; k < 3; k++) { const t = k * 2.1 + i; s.glow(x + Math.sin(t) * (q + .02), at - h * .55, z + Math.cos(t) * (q + .02), .16, h * .7, .1, HOT, 0, t, .3); } at -= h; i++; } };
    crag(-26, 4, 14, 7); crag(28, 12, 6, 6.4); crag(-14, 12, -30, 5); crag(30, 16, -24, 4.4); crag(0, 8, 38, 4.6); crag(2, 30, -32, 3); crag(-34, -4, -22, 4.6);
    for (const [x, y, z] of [[2, 8, 16.6], [-42, 8, -8], [-34, 10, -24]]) { for (let h = y - 1.4; h > -13; h -= 1.7) s.box(x, h, z, (h * 10 | 0) % 2 ? .9 : .3, 1.72, (h * 10 | 0) % 2 ? .3 : .9, '#6a6478', 'metal'); }
    // the great hammer on its pivot, high over the face, never quite still
    for (const e of [-1, 1]) { for (let y = -14; y < 40; y += 3) s.box(e * 10, y + 1.5, -43.6, 2.2, 3.02, 2.2, (y & 1) ? BRICK : '#8a5244', 'brick'); s.box(e * 10, 40.6, -43.6, 3, 1.2, 3, IRON, 'metal'); }
    a.box(0, 39, -43.6, 22, 1.4, 1.4, IRON2, 'metal');
    { const g = a.group(0, 39, -43.6, (b, l) => {
        const L = 37.6, dy = -6, pitch = Math.atan2(-dy, L);
        for (let i = 0; i < 12; i++) { const u = (i + .5) / 12; b.box(0, dy * u, L * u, 1.3 - u * .3, 1.3 - u * .3, L / 12 + .1, i % 3 ? '#6a4628' : '#8a5a32', 'wood', pitch, 0, 0); if (i % 3 === 0) b.box(0, dy * u, L * u, 1.7, 1.7, .5, IRON, 'metal', pitch, 0, 0); }
        b.box(0, dy - .6, L, 5.6, 4.6, 5, IRON2, 'metal'); b.box(0, dy - .6, L, 6.2, 1.2, 5.6, IRON, 'metal'); b.box(0, dy - 3.1, L, 4.8, .5, 4.2, DARK, 'metal');
        l.box(0, dy - 3.4, L, 4, .14, 3.4, HOT); for (const e of [-1, 1]) l.box(e * 2.83, dy - .2, L, .06, 1.6, 1.6, GOLD, 'plain', PI / 4, 0, 0);
        b.box(0, 0, 0, 2.6, 2.6, 2.6, IRON, 'metal', PI / 4, 0, 0);
      });
      a.anim((dt, t) => { const p = (t % 5) / 5; g.rotation.x = -.11 + Math.sin(p * PI * 2) * .045 + (p > .9 ? (p - .9) * .5 : 0); }); }
    // A, the ingot yard: rails, stacked bars and a little cart
    for (const z of [19.6, 21]) stripe(a, -33.4, z, -19, z + .001, 4, .2, '#8a8498', 'metal');
    for (let x = -33; x <= -19.4; x += 1.1) a.box(x, 4.005, 20.3, .3, .008, 2, '#6a4628', 'wood');
    const ingots = (x, y, z, turn, n) => { for (let k = 0; k < n; k++) for (let i = 0; i < n - k; i++) s.box(x + Math.cos(turn) * (i + k * .5 - n / 2) * .86, y + .2 + k * .4, z - Math.sin(turn) * (i + k * .5 - n / 2) * .86, .8, .38, 1.5, (i + k) % 3 ? GOLD : '#ffd878', 'metal', 0, turn, 0); };
    ingots(-35.4, 4, 9, PI / 2, 4); ingots(-35.6, 4, 18.6, PI / 2, 3); ingots(-22, 4, 23.6, 0, 3);
    for (let i = 0; i < 5; i++) a.box(-30 + i * 2, 4.012, 9 + (i % 2) * .5, 1.2, .016, .6, '#c89a3a', 'metal', 0, i * .7, 0);
    for (const x of [-31.4, -20.6]) stripe(a, x, 7.2, x + .001, 18.6, 4, .2, '#8a8498', 'metal');
    ring(a, -26, 4, 14, 4.6, '#c89a4a', 36, .22); ring(a, -26, 4.002, 14, 2.2, '#3e2a24', 22, .6); for (let i = 0; i < 4; i++) a.box(-26 + Math.sin(i * PI / 2 + PI / 4) * 3.4, 4.014, 14 + Math.cos(i * PI / 2 + PI / 4) * 3.4, 1.6, .016, .8, '#ffc04a', 'metal', 0, i * PI / 2 + PI / 4, 0);
    // chimneys that breathe
    const stack_ = (x, y, z, h) => { for (let k = 0; k < h; k++) s.box(x, y + k * 1.4 + .7, z, 2 - k * .08, 1.42, 2 - k * .08, k % 2 ? BRICK : '#8a5244', 'brick'); if (!s.box(x, y + h * 1.4 + .25, z, 2.3, .5, 2.3, IRON, 'metal')) return; a.glow(x, y + h * 1.4 + .55, z, 1.3, .14, 1.3, HOT); a.fire(x, y + h * 1.4 + .5, z, ['#ff5a1f', '#ffb02e'], 2); a.smoke(x, y + h * 1.4 + 1.8, z, ['#3a3038', '#5a4a50'], 1.2); };
    stack_(-36, -1, 24, 7); stack_(36.8, 8, 16.5, 6); stack_(36.8, 8, -1, 8); stack_(-8, -2, 43, 8); stack_(8.6, -2, 43, 7);
    // B, the bellows gallery: two pairs that pump, and a great gear laid in the floor
    for (const [x, z, turn, ph] of [[37.2, 3, -PI / 2, 0], [37.2, 10.6, -PI / 2, 2.4]]) {
      s.box(x, 11.3, z, 3.4, .5, 4, '#6a4628', 'wood', 0, turn, 0);
      if (!s.free(x, 13, z, 3, 3, 3.6)) continue;
      const g = a.group(x, 11.6, z, b => { for (let k = 0; k < 5; k++) b.box(0, .2 + k * .3, 0, 3 - (k % 2) * .5, .3, 3.4 - (k % 2) * .5, k % 2 ? '#7a2a20' : '#9a3a28', 'cloth'); b.box(0, 1.8, 0, 3.4, .34, 3.8, '#6a4628', 'wood'); b.box(0, 2.1, 0, .4, .4, 1.6, IRON, 'metal'); });
      g.rotation.y = turn; a.anim((dt, t) => { g.scale.y = .75 + Math.sin(t * 2.2 + ph) * .25; });
    }
    ring(a, 28, 12, 6, 4.6, '#c89a4a', 36, .5); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.box(28 + Math.sin(t) * 5.2, 12.008, 6 + Math.cos(t) * 5.2, .7, .012, .8, '#c89a4a', 'metal', 0, t, 0); } spokes(a, 28, 12, 6, 1, 4.4, '#a87a30', 6, .4); ring(a, 28, 12.002, 6, 1.2, '#c89a4a', 14, .5);
    // C, the face itself: the mark where the hammer lands
    ring(a, 0, 20, -6, 4.2, '#c8c0d8', 40, .24); ring(a, 0, 20.002, -6, 3.1, HOT, 36, .14); spokes(a, 0, 20, -6, 4.6, 6.6, '#2e2836', 16, .12);
    for (let i = 0; i < 14; i++) { const t = i * 2.4, q = 1 + (i % 5) * .5; a.box(Math.sin(t) * q, 20.006 + i * .0004, -6 + Math.cos(t) * q, .12, .008, 1.3, '#2e2836', 'plain', 0, t * 2.3, 0); }
    // tongs for arches, over the stair foot and the ladle gate
    for (const [x, y, z, w] of [[0, 8, 33.4, 7.6], [30, 16, -19.6, 6.4]]) for (const e of [-1, 1]) { for (let k = 0; k < 7; k++) { const u = k / 6; s.box(x + e * (w - Math.sin(u * PI / 2) * (w - .6)), y + .4 + k * .85, z, .7, 1, .6, IRON2, 'metal', 0, 0, e * (.1 + u * .6)); } s.box(x + e * .5, y + 6.4, z, 1.4, .5, .5, GOLD, 'metal', 0, 0, e * .5); }
    // W, the quench trough: cold water, chutes and a great coiled spring
    s.box(-14, 12.4, -37.2, 11, 1, 1.8, '#6a4628', 'wood'); a.glow(-14, 12.95, -37.2, 10.4, .08, 1.3, '#4ab8e8'); a.smoke(-14, 13.2, -37.2, ['#e8f8ff', '#bfe0f0'], 1.4);
    for (let i = 0; i < 9; i++) { s.box(-20 + i * .1, 19 - i * .66, -39.8 + i * .28, 1, .2, 1.4, '#8a6a4a', 'wood', .5, 0, 0); a.glow(-20 + i * .1, 19.13 - i * .66, -39.8 + i * .28, .6, .06, 1.3, '#8ae0ff', .5, 0, 0); }
    a.drip(-19.2, 13.2, -37.2, '#8ae0ff'); ring(a, -14, 12, -30, 3.8, '#4ab8e8', 30, .5); ring(a, -14, 12.002, -30, 2.6, '#bfeaff', 24, .14);
    // gear pins stick out round the pivot
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; s.box(2 + Math.sin(t) * 6.6, 29.2, -32 + Math.cos(t) * 6.6, 1, 1.2, 1.6, '#c89a4a', 'metal', 0, t, 0); }
    ring(a, 2, 30, -32, 4.2, '#8a6a30', 28, .4); ring(a, 2, 30.002, -32, 1.6, HOT, 14, .2);
    // the slag cellar: a wall of lucky horseshoes, slag pots, coal
    for (const [x, y] of [[-37, -2.4], [-35.6, -1.2], [-34, -2.6], [-32.6, -1.4], [-31, -2.2]]) { a.box(x - .3, y, -25.82, .16, .8, .08, '#d8d0e8', 'metal'); a.box(x + .3, y, -25.82, .16, .8, .08, '#d8d0e8', 'metal'); a.box(x, y + .42, -25.82, .76, .16, .08, '#d8d0e8', 'metal'); }
    for (const z of [-19.4, -24.6]) { a.box(-37.7, -1.9, z, .5, .3, .9, IRON, 'metal'); a.glow(-37.7, -1.68, z, .4, .14, .8, HOT); }
    for (const [x, y, z] of [[-30.6, -4, -18.8], [36, 16, -20], [-5, 8, 41.4]]) for (let i = 0; i < 6; i++) s.box(x + Math.sin(i * 2) * .5, y + .18 + (i % 2) * .2, z + Math.cos(i * 2) * .5, .5, .36, .5, COAL, 'crack', 0, i, 0);
    // the vents glow where they lift you
    for (const [x, y, z] of [[22.8, 12, 13], [-31, -4, -25]]) { ring(a, x, y, z, 1.1, HOT, 14, .24); ring(a, x, y + .002, z, .55, GOLD, 10, .2); a.sparkle(x, y + 3, z, 1.2, ['#ff7a1f', '#ffd23a'], 8, 2.4); }
    // soot stair: a lamp post and a quench barrel by the smith
    drum(s, -7.2, 34.8, 6.4, 9.1, .6, '#6a4628', 'wood'); a.glow(-7.2, 9.14, 34.8, .8, .06, .8, '#4ab8e8');
    s.box(5.4, 9.4, 35.2, .24, 2.8, .24, IRON, 'metal'); a.glow(5.4, 11, 35.2, .34, .44, .34, '#ffd27a'); a.box(5.4, 11.3, 35.2, .7, .16, .7, IRON, 'metal');
    // hanging chains from the dark above
    for (const [x, z, y] of [[-12, 8, 26], [13, 5, 30], [-24, -22, 34], [20, -34, 40], [-38, 2, 24], [40, -12, 30]]) for (let h = y; h < y + 20; h += 1.5) a.box(x, h, z, (h * 2 | 0) % 2 ? .7 : .24, 1.52, (h * 2 | 0) % 2 ? .24 : .7, '#6a6478', 'metal');
    a.sparkle(0, 24, -6, 10, ['#ff7a1f', '#ffd23a'], 4, .8); a.sparkle(2, 33, -32, 6, ['#ffd23a'], 2, .8);
  }

  return {
    id: 'anvil', name: 'The Anvil of the World', line: 'The hammer keeps its own time.',
    theme: { sky: ['#1c0a14', '#d0581e'], fog: [50, 140], sun: '#ffd0a0', light: [.98, .78, .72], air: ['#ff5a1f', '#ffb02e'], abyss: { type: 'lava', colors: ['#2e1018', '#ff5a1f', '#ffd23a'] } },
    floorY: -15,
    palette: { top: '#7a7084', side: '#4a4456', under: '#2e2836', trim: '#ffb04a', pattern: 'metal' },
    skins: {
      soot: { top: '#7e6a68', side: '#544448', under: '#362a30', trim: '#e89a5a', pattern: 'brick' },
      brick: { top: '#a86a54', side: '#7a4438', under: '#4a2824', trim: '#ffc078', pattern: 'brick' },
      plate: { top: '#8a8298', side: '#565066', under: '#36303e', trim: '#ffb04a', pattern: 'metal' },
      chain: { top: '#8a8498', side: '#4a4456', under: '#2e2836', trim: '#c8c0d8', pattern: 'metal' },
      ingot: { top: '#8c7868', side: '#6a4a3a', under: '#3e2a24', trim: '#ffc04a', pattern: 'stone' },
      bellows: { top: '#8a5a4a', side: '#6a3428', under: '#3e1e1a', trim: '#e8a84a', pattern: 'wood' },
      face: { top: '#a8a2ba', side: '#6a647c', under: '#46405a', trim: '#e8e0f8', pattern: 'metal' },
      trough: { top: '#6a8494', side: '#44586a', under: '#2a3644', trim: '#8ae0ff', pattern: 'stone' },
      pivot: { top: '#c8a060', side: '#8a6a30', under: '#5a4420', trim: '#fff0b0', pattern: 'metal' },
      slag: { top: '#6a5458', side: '#46363c', under: '#2c2026', trim: '#ff8a3a', pattern: 'crack', wall: '#5a464a' }
    },
    pieces,
    flags: [], switches: [], lights: [],
    volumes: [
      { k: 'wind', x: 22.8, y: 12, z: 13, w: 2.6, h: 6, d: 2.6, v: [0, 7, 0] },
      { k: 'wind', x: -31, y: -4, z: -25, w: 2.4, h: 6, d: 2.4, v: [0, 7, 0] },
      // the one falling strike this map is allowed: a fixed square on the face, only while someone is on it
      { k: 'strike', site: 'c', squares: [[0, 20, -6, 3]], cycle: { period: 5, warn: 1.8 }, look: 'hammer' }
    ],
    start: [0, 8, 37.5], exit: [30, 16, -24],
    checkpoints: [[0, 8, 37.5], [-26, 4, 14], [28, 12, 6], [0, 20, -6], [2, 30, -32], [30, 16, -24], [-14, 12, -30]],
    sites, marks, terraces, graph: 'a+b > c > top',
    gates: [gate('g1', -10.4, 20, -11.2, 3, 1.475, ['a', 'b']), gate('g2', 4.2, 20, -14.9, 3, 1.93, ['c'])],
    zones: [
      { x: -19, y: 12, z: -4, r: 10, h: 9, yaw: 'path', pitch: .9, dist: 7.6 },
      { x: -28, y: 21, z: -36.5, r: 8.5, h: 10, yaw: 'path', pitch: .9, dist: 7.6 }
    ],
    secrets: [[8.6, 16, -26], [-26.4, 3, -23], [-36.4, -4, -25]],
    chests: [[-32, 4, 20], [33, 12, 13], [-18, 12, -34], [33, 16, -27]],
    find: { id: 'anvil_shoes', name: 'The Lucky Horseshoe Wall', at: [-34, -4, -24], r: 2, v: 'PICK', p: { rounds: 3 } },
    mechanic: { id: 'hammer_beat', family: 'falling strike fixed' },
    props: ['ingot carts', 'chimney bellows', 'tong arches', 'water chutes', 'gear pins', 'chimney stacks', 'horseshoe wall'],
    cast: 'anvil', hazard: null,
    arrive: { style: 'walk', name: 'The white-hot horseshoe', prop() {} },
    leave: { style: 'walk', name: 'The way home', hint: 'Step through the horseshoe', prop() {} },
    art
  };
})();

export const MAPS = { birthday, sky_stalk, river_sea, game_dice, blades, anvil };
