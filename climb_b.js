// Elevation maps, set B: the last four river floors and the first four shadow floors. Pure data and art, no imports.
const PI = Math.PI, TAU = PI * 2;
const WAY = '#9affd8';                     // wayfire: marks the route and nothing else

/* ---------- piece shorthands ---------- */
const D = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const R = (a, b, w, o) => ({ k: 'ramp', a, b, w, ...o });
const P = (w, pts, o) => ({ k: 'path', pts, w, ...o });
const Q = (x, z, r, w, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o });
const O = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const T = (id, x, y, z, w, d) => ({ id, x, y, z, w, d });
const G = (id, x, y, z, w, yaw, after) => ({ id, x, y, z, w, yaw, after });
const Z = (x, y, z, r, yaw, pitch = .84, dist = 7.4, h = 3) => ({ x, y, z, r, h, yaw, pitch, dist });
// a flush inlaid rug: a border and a two-tone medallion, level with the floor it decorates (no curbs, nothing to trip on)
function rug(x, y, z, w, d, border = 'inlay', fill = 'inlay2', r = 3.6) {
  const o = { hold: 'none', thick: .3 }, hw = w / 2 - 1.5, hd = d / 2 - 1.5, a = { ...o, skin: border };
  return [D(x, y + .014, z - hd, hw * 2, .5, a), D(x, y + .014, z + hd, hw * 2, .5, a), D(x - hw + .25, y + .014, z, .5, hd * 2 - .5, a), D(x + hw - .25, y + .014, z, .5, hd * 2 - .5, a),
    O(x, y + .014, z, r, a), O(x, y + .024, z, r - .5, { ...o, skin: fill }), D(x, y + .034, z, r * .9, r * .9, { ...a, yaw: PI / 4 }), D(x, y + .044, z, r * .9 - .7, r * .9 - .7, { ...o, skin: fill, yaw: PI / 4 })];
}
// a flush slab over each corner of a stair path, so the two flights' step edges never cross on the landing
const landings = (pts, skin) => pts.map(([x, y, z]) => D(x, y + .014, z, 4.9, 4.9, { skin, hold: 'none', thick: .3 }));
// a camera zone about half way along a sloping leg
const Zm = (a, b, yaw, pitch, dist) => Z((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[2] - a[2]) / 2 + 1, yaw, pitch, dist, Math.abs(b[1] - a[1]) / 2 + 2);
const NORTH = 0, SOUTH = PI, WEST = PI / 2, EAST = -PI / 2;

/* ---------- drawing helpers ---------- */
// boxes in a turned local frame
function at(a, x, y, z, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), X = (lx, lz) => x + lx * c + lz * s, Zz = (lx, lz) => z - lx * s + lz * c;
  return {
    box: (lx, ly, lz, w, h, d, col, kind, rx = 0, ry = 0, rz = 0) => a.box(X(lx, lz), y + ly, Zz(lx, lz), w, h, d, col, kind, rx, yaw + ry, rz),
    far: (lx, ly, lz, w, h, d, col, kind, rx = 0, ry = 0, rz = 0) => a.far(X(lx, lz), y + ly, Zz(lx, lz), w, h, d, col, kind, rx, yaw + ry, rz),
    glow: (lx, ly, lz, w, h, d, col, rx = 0, ry = 0, rz = 0) => a.glow(X(lx, lz), y + ly, Zz(lx, lz), w, h, d, col, rx, yaw + ry, rz)
  };
}
// eight-sided post from y0 to y1 (f is a.box, a.far or a builder's box)
function octa(f, x, z, y0, y1, r, col, kind = 'plain') {
  const s = r * 1.84;
  f(x, (y0 + y1) / 2, z, s, y1 - y0, s * .72, col, kind); f(x, (y0 + y1) / 2, z, s * .72, y1 - y0 - .016, s, col, kind);
  f(x, (y0 + y1) / 2, z, s * .76, y1 - y0 - .032, s * .76, col, kind, 0, PI / 4, 0);
}
function clump(f, x, y, z, r, cols, rr) {
  const t = rr(0, PI);
  f(x, y, z, r * 2, r * .9, r * 2, cols[0], 'leaf', 0, t, 0);
  f(x + rr(-.2, .2) * r, y + r * .55, z + rr(-.2, .2) * r, r * 1.35, r * .7, r * 1.35, cols[1], 'leaf', 0, t + .7, 0);
  f(x + r * .75, y - r * .2, z + rr(-.4, .4) * r, r, r * .7, r, cols[2], 'leaf', 0, t + .3, 0);
  f(x - r * .7, y - r * .1, z - rr(-.4, .4) * r, r * 1.1, r * .6, r * 1.1, cols[2], 'leaf', 0, t + 1.1, 0);
}
// rope from p to q with a sag; bead(x, y, z, i) hangs things on it
function strand(f, p, q, sag, n, col, bead) {
  let a = p;
  for (let i = 1; i <= n; i++) {
    const u = i / n, b = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - sag * 4 * u * (1 - u), p[2] + (q[2] - p[2]) * u];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), len = Math.hypot(flat, dy);
    f((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, .07, .07, len + .03, col, 'cloth', -Math.atan2(dy, flat), Math.atan2(dx, dz), 0);
    if (i < n) bead?.(b[0], b[1], b[2], i);
    a = b;
  }
}
// a paper lantern hanging with its top at y
function lantern(a, x, y, z, col, s = 1, cap = '#3a2430') {
  a.box(x, y - .06 * s, z, .42 * s, .12 * s, .42 * s, cap);
  a.glow(x, y - .48 * s, z, .72 * s, .66 * s, .72 * s, col);
  a.glow(x, y - .48 * s, z, .56 * s, .76 * s, .56 * s, col, 0, PI / 4, 0);
  a.box(x, y - .48 * s, z, .76 * s, .07 * s, .76 * s, cap, 'plain', 0, PI / 4, 0);
  a.box(x, y - .92 * s, z, .34 * s, .12 * s, .34 * s, cap); a.box(x, y - 1.12 * s, z, .08 * s, .3 * s, .08 * s, '#ffd27a');
}

/* the floors of a map, so wayfire motes can keep clear of them */
function floorsNear(map, x, y, z, m = .3) {
  const seg = (a, b, w, fa = 0, fb = 0) => { const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, s = ((x - a[0]) * dx + (z - a[2]) * dz) / L, v = Math.abs((x - a[0]) * dz - (z - a[2]) * dx) / L; return s > -m && s < L + m && v < w / 2 + m ? a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (s - fa) / Math.max(.01, L - fa - fb))) : null; };
  const hit = h => h !== null && y > h - .4 && y < h + 3.3;
  return map.pieces.some(p => {
    if (p.k === 'deck' || (p.k === 'block' && p.top)) { const to = p.move?.to ?? [0, 0, 0]; return [0, .5, 1].some(u => Math.abs(x - p.x - to[0] * u) < p.w / 2 + m && Math.abs(z - p.z - to[2] * u) < p.d / 2 + m && hit((p.y ?? p.y1) + to[1] * u)); }
    if (p.k === 'disc') return Math.hypot(x - p.x, z - p.z) < p.r + m && hit(p.y);
    if (p.k === 'ramp') return hit(seg(p.a, p.b, p.w));
    if (p.k === 'path') return p.pts.some((q, i) => (i + 1 < p.pts.length && hit(seg(q, p.pts[i + 1], p.w, i > 0 ? .7 * p.w : 0, i + 2 < p.pts.length ? .7 * p.w : 0))) || (i > 0 && i + 1 < p.pts.length && Math.hypot(x - q[0], z - q[2]) < .7 * p.w + m && hit(q[1])));
    if (p.k === 'helix') return Math.abs(Math.hypot(x - p.x, z - p.z) - p.r) < p.w / 2 + m && y > Math.min(p.y0, p.y1) - .4 && y < Math.max(p.y0, p.y1) + 3.3;
    return false;
  });
}
// route entries are [x, y, z]; { ride } crosses on a mover
const legs = route => { const out = []; let prev = null; for (const q of route) { if (q.ride) { prev = q.ride[1]; continue; } if (prev) out.push([prev, q]); prev = q; } return out; };
// the mint trail: drifting sparks over the route and a small bright mote just off its edge
function wayfire(a, map, step = 6.5) {
  const spots = [];
  let carry = 3;
  for (const [p, q] of legs(map.route)) {
    const dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz);
    while (carry < L) { const u = carry / L; spots.push([p[0] + dx * u, p[1] + (q[1] - p[1]) * u, p[2] + dz * u, dz / L, -dx / L]); carry += step; }
    carry -= L;
  }
  const rate = Math.min(1.3, 24 / spots.length), g = a.group(0, 0, 0, (b, l) => spots.forEach(([x, y, z, nx, nz], i) => {
    a.sparkle(x, y + .5, z, .7, [WAY, '#d8fff0'], rate, .7);
    for (const e of i % 2 ? [1, -1] : [-1, 1]) {
      let done = false;
      for (const off of [3, 3.6, 4.4]) {
        const mx = x + nx * e * off, mz = z + nz * e * off, my = y + .45;
        if (floorsNear(map, mx, my, mz)) continue;
        l.box(mx, my, mz, .24, .34, .24, WAY, 'plain', 0, PI / 4, 0); l.box(mx, my, mz, .34, .14, .34, '#d8fff0', 'plain', 0, 0, 0);
        l.box(mx, my - .34, mz, .1, .12, .1, WAY);
        done = true; break;
      }
      if (done) break;
    }
  }));
  a.anim((dt, t) => { g.position.y = Math.sin(t * 1.7) * .09; });
}
// timber or stone legs under a sloping walk, down into the abyss
function piers(a, map, col, kind, every = 9, skip = () => false) {
  for (const [p, q] of legs(map.route)) {
    const dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz), n = Math.floor(L / every);
    for (let i = 1; i <= n; i++) {
      const u = i / (n + 1), x = p[0] + dx * u, y = p[1] + (q[1] - p[1]) * u - 1.9, z = p[2] + dz * u;
      if (skip(x, y, z)) continue;
      let clear = true;
      for (let h = y - 1; h > map.floorY; h -= 2) if (floorsNear(map, x, h, z, .6)) clear = false;
      if (!clear) continue;
      a.box(x, (y + map.floorY - 2) / 2, z, .7, y - map.floorY + 2, .7, col, kind);
      for (let h = y - 2.5; h > map.floorY + 1; h -= 5) { a.box(x, h, z, 1, .3, 1, col, kind, 0, PI / 4, 0); }
      a.box(x, y + .1, z, 2.2, .35, 1, col, kind, 0, Math.atan2(dx, dz), 0);
    }
  }
}

/* ---------- the things that carry the goblins between floors ---------- */
// (the egg raft and the tube capsule match the ones drawn by the maps before and after this set)
function eggRaft(b, l) {
  for (let i = -3; i <= 3; i++) { b.box(i * .58, -.2 - (Math.abs(i) % 2) * .03, 0, .56, .42, 4.6 - Math.abs(i) * .22, i % 2 ? '#a8743e' : '#94622f', 'bark'); for (const e of [-1, 1]) b.box(i * .58, -.2, e * (2.32 - Math.abs(i) * .11), .4, .32, .06, '#e8c890', 'wood'); }
  for (const z of [-1.55, 1.55]) b.box(0, .012, z, 4.3, .05, .24, '#d8c088', 'cloth');
  // the nest and the spirit egg at the stern
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(.0 + Math.sin(t) * .68, .14, -1.5 + Math.cos(t) * .56, .44, .2, .22, i % 2 ? '#c8a050' : '#a87c38', 'bark', 0, t, .15); }
  [[.32, .72], [.62, .9], [.94, .82], [1.22, .56], [1.42, .28]].forEach(([y, w], i) => l.box(0, y, -1.5, w, .34, w, i % 2 ? '#bff8ff' : '#e8ffff', 'plain', 0, i * .4, 0));
  for (const [x, y, z] of [[.46, .7, -1.2], [-.44, .95, -1.35], [.2, 1.2, -1.2]]) l.box(x, y, z, .14, .14, .14, '#ffc85a', 'plain', .6, .7, 0);
  // mast, a patched sail and a lantern
  b.box(1.75, 1.45, -1.2, .18, 3, .18, '#6a4424', 'wood'); b.box(1.75, 2.75, -1.2, .12, .12, 1.9, '#6a4424', 'wood'); b.box(1.77, 1.9, -1.2, .07, 1.55, 1.7, '#f0e4c4', 'cloth'); b.box(1.8, 1.6, -.9, .05, .55, .6, '#d8603a', 'cloth'); b.box(1.8, 2.3, -1.6, .05, .4, .45, '#3a9a8a', 'cloth');
  b.box(-1.75, .65, 1.6, .14, 1.3, .14, '#6a4424', 'wood'); b.box(-1.75, 1.34, 1.6, .42, .1, .42, '#4a3018', 'wood'); l.box(-1.75, 1.55, 1.6, .28, .3, .28, '#ffc85a'); b.box(-1.75, 1.76, 1.6, .46, .1, .46, '#4a3018', 'wood', 0, .78, 0);
}
function basket(b, l) {
  b.box(0, -.12, 0, 3.2, .24, 3.2, '#8a5c30', 'wood');
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; for (let r = 0; r < 2; r++) b.box(Math.sin(a) * 1.65, .14 + r * .24, Math.cos(a) * 1.65, .54, .23, .18, (i + r) % 2 ? '#c89650' : '#a87838', 'cloth', 0, a, 0); b.box(Math.sin(a) * 1.65, .6, Math.cos(a) * 1.65, .56, .12, .28, '#6a4426', 'wood', 0, a, 0); }
  for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) strand(b.box.bind(b), [x, .6, z], [0, 7, 0], 0, 8, '#e8c88a');
  b.box(0, 7.1, 0, .9, .35, .9, '#4a4a58', 'metal'); b.box(0, 13, 0, .14, 12, .14, '#e8c88a', 'cloth');
  l.box(0, 7.5, 0, .3, .4, .3, '#ffd27a'); for (const e of [-1, 1]) { b.box(e * 1.75, .9, 0, .12, .6, .12, '#6a4426', 'wood'); l.box(e * 1.75, 1.34, 0, .34, .34, .34, '#ff9a5a'); }
}
function flumeLog(b, l) {
  b.box(0, -.18, 0, 2.5, .36, 5, '#8a5a34', 'bark');
  for (const e of [-1, 1]) { b.box(e * 1.34, .12, 0, .46, .7, 5, '#6a4426', 'bark'); b.box(e * 1.34, .5, 0, .3, .1, 4.9, '#a87844', 'wood'); b.box(e * 1.62, -.1, 0, .18, .34, 4.6, '#54361e', 'bark'); }
  for (const e of [-1, 1]) { b.box(0, .12, e * 2.6, 2.6, .66, .3, '#e0b878', 'wood'); b.box(0, .14, e * 2.77, 1.5, .4, .06, '#b88850', 'wood'); b.box(0, .14, e * 2.8, .6, .18, .06, '#8a5a34', 'wood'); }
  b.box(1.5, .7, -1.6, .2, .5, .2, '#6a4426', 'bark', 0, 0, -.5); b.box(1.75, 1, -1.6, .5, .16, .4, '#5ab84a', 'leaf');
  for (let i = 0; i < 6; i++) l.box((i % 2 ? 1 : -1) * (1.8 + (i % 3) * .12), .05 + (i % 3) * .14, -2 + i * .7, .12, .12, .24, '#d8f8ff');
}
function whirlBarrel(b, l) {
  b.box(0, -.14, 0, 2.6, .24, 2.6, '#7a5030', 'wood'); b.box(0, -.15, 0, 2.6, .22, 2.6, '#7a5030', 'wood', 0, PI / 4, 0);
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, h = .78 + (i % 2) * .06; b.box(Math.sin(a) * 1.55, h / 2 - .1, Math.cos(a) * 1.55, .55, h, .22, i % 2 ? '#a8703c' : '#8c5a30', 'wood', 0, a, 0); for (const y of [.08, .54]) b.box(Math.sin(a) * 1.68, y, Math.cos(a) * 1.68, .6, .12, .08, '#8a94a8', 'metal', 0, a, 0); }
  for (let i = 0; i < 26; i++) { const a = i * .62, r = 1.95 + i * .035; l.box(Math.sin(a) * r, .04 + (i % 3) * .02, Math.cos(a) * r, .4, .05, .14, i % 3 ? '#6ae8ff' : '#e8ffff', 'plain', 0, a, 0); }
}
function chimneyPot(b, l) {
  b.box(0, -.04, 0, 2.7, .1, 2.7, '#141018'); b.box(0, -.045, 0, 2.7, .1, 2.7, '#141018', 'plain', 0, PI / 4, 0);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; for (let r = 0; r < 2; r++) b.box(Math.sin(a + r * .2) * 1.72, .09 + r * .19, Math.cos(a + r * .2) * 1.72, .66, .18, .42, (i + r) % 3 ? '#9a4a3a' : '#7a362e', 'brick', 0, a + r * .2, 0); b.box(Math.sin(a) * 1.76, .46, Math.cos(a) * 1.76, .72, .13, .56, '#d8b888', 'stone', 0, a, 0); }
  b.box(1.9, .9, -.5, .1, 1.7, .1, '#c8a070', 'wood', 0, 0, -.3); b.box(2.17, 1.8, -.5, .6, .5, .6, '#2a2430', 'fur');
  for (let i = 0; i < 5; i++) l.box(Math.sin(i * 2.4) * .9, .03, Math.cos(i * 2.4) * .9, .12, .03, .12, '#ff8a3a');
}
function laundryBarge(b, l) {
  b.box(0, -.22, 0, 3.6, .4, 5.4, '#6a4a3a', 'wood'); for (const e of [-1, 1]) { b.box(e * 1.9, .05, 0, .24, .34, 5.4, '#8a5c3a', 'wood'); b.box(e * 1.2, -.2, -2.95, 1.1, .34, .6, '#5a3a2c', 'wood', 0, e * .5, 0); b.box(e * 1.9, .42, -2.4, .18, 2.6, .18, '#4a3628', 'wood'); }
  b.box(0, -.2, -3, 1.6, .36, .7, '#5a3a2c', 'wood'); b.box(0, 1.55, -2.4, 3.9, .05, .05, '#e8d8b0', 'cloth');
  [['#e8ecf8', .7, .95, -1.25], ['#d8453a', .45, .6, -.4], ['#5a8ad8', .8, .7, .4], ['#ffd27a', .3, .75, 1.25]].forEach(([c, w, h, x]) => b.box(x, 1.52 - h / 2, -2.4, w, h, .08, c, 'cloth'));
  b.box(1.1, .25, 1.9, 1, .5, 1, '#9aa0b0', 'metal'); b.box(1.1, .56, 1.9, .9, .16, .9, '#f4f4ff', 'snow'); b.box(-1.2, .2, 2, .9, .4, .7, '#c8b090', 'cloth');
  l.box(-1.9, 1.85, -2.4, .3, .36, .3, '#ffd27a'); l.box(1.9, 1.85, -2.4, .3, .36, .3, '#ffd27a');
}
function giantCake(b, l) {
  const tier = (y, h, s, c, k = 'cloth') => { b.box(0, y, 0, s, h, s * .72, c, k); b.box(0, y - .004, 0, s * .72, h, s, c, k); b.box(0, y - .008, 0, s * .76, h, s * .76, c, k, 0, PI / 4, 0); };
  tier(.02, .2, 4.2, '#ffd8e8'); tier(-.34, .5, 4, '#e8a860'); tier(-.66, .16, 4.06, '#a84a58'); tier(-1, .52, 4, '#e8a860'); tier(-1.36, .2, 4.7, '#d8dce8', 'metal');
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, x = Math.sin(a) * 1.9, z = Math.cos(a) * 1.9; b.box(x, -.16 - (i % 3) * .09, z, .4, .28 + (i % 3) * .18, .22, '#ffd8e8', 'cloth', 0, a, 0); if (i % 2) { b.box(x * .92, .38, z * .92, .14, .52, .14, i % 4 === 1 ? '#8ac8ff' : '#fff2a8'); l.box(x * .92, .76, z * .92, .13, .22, .13, '#ffb347', 'plain', 0, PI / 4, 0); } else { b.box(x * .93, .24, z * .93, .34, .26, .34, '#d8243a', 'plain', 0, a, 0); l.box(x * .93 + .06, .34, z * .93 + .1, .07, .07, .07, '#ffd0d8'); } }
}
function drum(put, x, y0, y1, z, r, c, k = 'plain', n = 8, turn = 0) {
  const s = 2 * r * Math.tan(PI / n);
  for (let i = 0; i < n / 2; i++) put(x, (y0 + y1) / 2 - i * .004, z, s, y1 - y0, r * 2, c, k, 0, turn + i * TAU / n, 0);
}
function pneuTube(b, l) {
  drum(b.box, 0, -.12, .03, 0, 1.75, '#7a5a2a', 'metal', 12);
  drum(b.box, 0, .02, .05, 0, 1.45, '#8a2a44', 'cloth', 12);
  for (const z of [-1.55, 1.55]) {
    for (let i = 0; i <= 8; i++) { const a = -.15 + i / 8 * (PI + .3), x = Math.cos(a) * 1.85, y = Math.sin(a) * 1.85; if (Math.abs(x) > .9 || z < 0) b.box(x, y, z, .78, .26, .3, '#d8a84a', 'metal', 0, 0, a + PI / 2); }
  }
  for (const s of [-1, 1]) {
    for (const y of [.25, .85]) b.box(s * 1.86, y, 0, .14, .14, 3.1, '#c8963a', 'metal');
    b.box(s * 1.8, .55, 0, .06, .46, 2.9, '#4a3a5a', 'metal');
    for (const z of [-.8, .2, 1.1]) l.box(s * 1.84, .55, z, .06, .24, .34, '#ffd86a');
  }
  l.box(0, 1.9, -1.55, .34, .34, .2, '#ffd86a', 'plain', 0, 0, .785);
}

/* ================= 1. river_market: the night market in the treetops ================= */
function marketStall(a, x, y, z, yaw, cloth, goods) {
  const f = at(a, x, y - .75, z, yaw);
  f.box(0, -.2, 0, 4.2, .4, 2.8, '#6a4630', 'wood'); f.box(0, -.55, 0, 3, .34, 2, '#4a3024', 'bark');
  for (const e of [-1, 1]) { f.box(e * 1.9, 1.6, -1.15, .2, 3.2, .2, '#5a3a28', 'wood'); f.box(e * 1.9, 1.3, 1.1, .18, 2.6, .18, '#5a3a28', 'wood'); }
  f.box(0, .55, .75, 3.4, 1.1, .7, '#8a5c38', 'wood'); f.box(0, 1.14, .8, 3.6, .14, .9, '#c89458', 'wood');
  for (let i = -3; i <= 3; i++) { f.box(i * .62, 3.28, .1, .6, .14, 3, i % 2 ? cloth : '#f4e4c8', 'cloth', .18, 0, 0); f.box(i * .62, 2.8, 1.6, .5, .34, .08, i % 2 ? cloth : '#f4e4c8', 'cloth'); }
  for (let i = -2; i <= 2; i++) { f.box(i * .62, 1.34, .8, .44, .28, .44, '#8a6234', 'cloth'); f.glow(i * .62, 1.58, .8, .26, .24, .26, goods[(i + 2) % goods.length], 0, .6, 0); }
  f.box(0, 1.5, -1.2, 3.6, .12, .4, '#5a3a28', 'wood'); for (let i = -2; i <= 2; i++) f.box(i * .7, 1.8, -1.2, .4, .5, .34, i % 2 ? '#3a8a7a' : '#c8603a', 'stone');
  f.glow(-1.9, 2.4, 1.35, .46, .54, .46, '#ffb347'); f.box(-1.9, 2.72, 1.35, .3, .1, .3, '#3a2430'); f.glow(1.9, 2.4, 1.35, .46, .54, .46, '#ff6a5a'); f.box(1.9, 2.72, 1.35, .3, .1, .3, '#3a2430');
}
function marketArt(a) {
  const tx = 0, tz = -8, bark = ['#6a4632', '#5a3a2a', '#7a543a'];
  // the grandfather tree
  for (let y = -12, i = 0; y < 34; y += 4.6, i++) { const r = 3.9 - y * .028 + (i % 2) * .22; octa(a.box, tx, tz, y, y + 4.62, r, bark[i % 3], 'bark'); for (let k = 0; k < 5; k++) { const t = k * 1.256 + i * .7; a.box(tx + Math.sin(t) * r * .95, y + 2.3, tz + Math.cos(t) * r * .95, .7, 4.4, .7, bark[(i + k) % 3], 'bark', 0, t, Math.sin(i + k) * .09); } }
  for (let k = 0; k < 7; k++) { const t = k / 7 * TAU + .3; for (let s = 0; s < 4; s++) a.box(tx + Math.sin(t) * (4.4 + s * 1.7), -6.4 - s * 1.35, tz + Math.cos(t) * (4.4 + s * 1.7), 2 - s * .3, 2.6 - s * .35, 2.6, bark[s % 3], 'bark', 0, t, 0); }
  // a lit door and windows carved in the trunk
  const door = at(a, tx, 0, tz + 4.15, 0);
  door.box(0, 2.3, -.1, 3, 4.8, .4, '#c89458', 'wood'); door.glow(0, 2.1, .12, 2.2, 4.2, .1, '#ffb347'); door.glow(0, 4.3, .12, 1.6, .6, .12, '#ffb347');
  door.box(0, 2.1, .2, .18, 4.2, .1, '#6a4630', 'wood'); door.box(0, 2.8, .22, 2.3, .16, .1, '#6a4630', 'wood'); door.box(0, 4.85, .1, 3.6, .5, .8, '#8a5c38', 'wood');
  for (const [y, t] of [[9, .5], [12.5, -.6], [16, .2], [21, -.2], [24.5, .9], [14, 2.6], [8, -2.4], [19, 3.6]]) { const r = 3.9 - y * .028 + .3, f = at(a, tx + Math.sin(t) * r, y, tz + Math.cos(t) * r, t); f.box(0, 0, 0, 1.5, 1.8, .3, '#c89458', 'wood'); f.glow(0, 0, .18, 1.05, 1.35, .08, '#ffd27a'); f.box(0, 0, .25, .12, 1.4, .05, '#6a4630', 'wood'); f.box(0, 0, .25, 1.1, .12, .05, '#6a4630', 'wood'); f.box(0, -1.05, .2, 1.7, .22, .5, '#8a5c38', 'wood'); }
  // great limbs under the decks and up into the crown
  const limb = (p, q, w) => { const n = 7; for (let i = 0; i < n; i++) { const u = (i + .5) / n, dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], flat = Math.hypot(dx, dz); a.box(p[0] + dx * u, p[1] + dy * u + Math.sin(u * PI) * .5, p[2] + dz * u, w * (1 - u * .45), w * (1 - u * .45), Math.hypot(flat, dy) / n + .35, bark[i % 3], 'bark', -Math.atan2(dy, flat), Math.atan2(dx, dz), 0); } };
  limb([2, -1, -9], [20, 5.6, -13], 2.4); limb([-2, 12.6, -10], [-21, 14.8, -15], 2.2); limb([-1, 13, -11], [-22, 14.6, -31], 1.8); limb([0, -6, -6], [1, -3.6, 18], 2.2);
  const green = ['#2f6a54', '#4a8a60', '#25544a'];
  for (const [x, y, z, r] of [[0, 36, -10, 7], [9, 32, -18, 5], [-10, 31, -19, 5.5], [13, 30, -3, 3.6], [-9, 34, -1, 4], [3, 40, -14, 4.5], [-3, 29, -24, 4.5], [18, 34, -24, 4], [-19, 36, -8, 3.6]]) { clump(a.box, x, y, z, r, green, a.rr); limb([tx, y - 7, tz], [x, y - 1, z], 1.5); lantern(a, x + r * .5, y - r * .6, z + r * .4, '#ffb347', 1.4); strand(a.box, [x - r * .6, y - r * .5, z], [x - r * .6, y - r * .5 - 4, z], 0, 3, '#c8a070'); lantern(a, x - r * .6, y - r * .5 - 4, z, '#ff7a5a', 1); }
  // stalls hang just beyond the floors
  const fruit = [['#ff8a3a', '#ffd23d', '#ff5a6a'], ['#6ad8c8', '#c8f06a', '#ff9ab0'], ['#d88aff', '#ffd23d', '#6ac8ff']];
  marketStall(a, -13.4, 0, 19, PI / 2, '#2a7a7a', fruit[1]); marketStall(a, 13.4, 0, 20, -PI / 2, '#c8506a', fruit[0]); marketStall(a, 13.4, 0, 29, -PI / 2, '#3a5a9a', fruit[2]);
  marketStall(a, 19, 8, -27, 0, '#d8603a', fruit[0]); marketStall(a, 29, 8, -27, 0, '#8a4a9a', fruit[2]); marketStall(a, 37.4, 8, -14, -PI / 2, '#2a7a7a', fruit[1]);
  marketStall(a, -37.4, 17, -6, PI / 2, '#c8506a', fruit[0]); marketStall(a, -10.6, 17, -20, -PI / 2, '#d8a03a', fruit[1]);
  // lantern strings high over the market
  const col = ['#ffb347', '#ff6a5a', '#ffd27a', '#ff9ab0'];
  const string = (p, q, sag) => strand(a.box, p, q, sag, 10, '#4a3040', (x, y, z, i) => { if (i % 2) lantern(a, x, y, z, col[(i >> 1) % 4], .72); });
  for (const x of [-11, 11]) { a.box(x, 2.5, 33.6, .3, 9, .3, '#5a3a28', 'wood'); a.box(x, 2.5, 14.4, .3, 9, .3, '#5a3a28', 'wood'); }
  string([-11, 7, 33.6], [11, 7, 33.6], 1); string([-11, 7, 14.4], [11, 7, 14.4], 1.2); string([11, 7, 33.6], [11, 7, 14.4], .8);
  string([14, 13.4, -26], [34, 13.4, -26], 1); string([-35, 23, -24.6], [-35, 23, -4], 1.1); string([-33, 22.6, -42], [-15, 22.6, -42], 1.3);
  for (const [x, z, h] of [[14, -26, 13.4], [34, -26, 13.4]]) a.box(x, h - 4, z, .3, 8.4, .3, '#5a3a28', 'wood');
  for (const [x, z] of [[-35, -24.6], [-35, -4], [-33, -42], [-15, -42]]) a.box(x, 18.8, z, .3, 8.6, .3, '#5a3a28', 'wood');
  // the moon gate of the top market, beyond the exit plaza
  for (const e of [-1, 1]) { a.box(-24 + e * 7.4, 18, -43, 1.1, 13, 1.1, '#a8403a', 'wood'); a.box(-24 + e * 7.4, 11.4, -43, 1.7, .9, 1.7, '#e8b870', 'wood'); }
  a.box(-24, 24.2, -43, 18.4, .9, 1.3, '#a8403a', 'wood'); a.box(-24, 25.2, -43, 20, .5, 1.9, '#3a2430', 'roof'); for (const e of [-1, 1]) a.box(-24 + e * 10.3, 25.7, -43, 1.6, .4, 1.9, '#3a2430', 'roof', 0, 0, e * .4);
  lantern(a, -24, 23.6, -43, '#ffd27a', 2);
  // the forest walls
  for (let i = 0; i < 30; i++) {
    const t = i / 30 * TAU + a.rr(-.05, .05), r = a.rr(57, 70), x = Math.sin(t) * r, z = Math.cos(t) * r - 4, top = Math.cos(t) > .5 ? a.rr(-6, 0) : a.rr(4, 17), w = a.rr(2.2, 3.6);
    octa(a.far, x, z, -12, top, w / 2, '#35283a', 'bark');
    clump(a.far, x, top + 1, z, a.rr(4.6, 6.4), ['#1f4a46', '#2f6a54', '#183a3e'], a.rr);
    if (i % 2) clump(a.far, x * .94, top - 6, z * .94, 3.4, ['#245048', '#356a50', '#1c4040'], a.rr);
    if (i % 3 === 0) { const gx = x * .9, gz = z * .9; a.glow(gx, top - 3, gz, .7, .9, .7, col[i % 4]); a.glow(gx + 2, top - 7, gz, .5, .7, .5, col[(i + 1) % 4]); }
  }
  // drifting lantern boats on the river below
  const boats = a.group(0, -9.6, 0, (b, l) => { for (const [x, z] of [[-30, 30], [-33, 4], [28, 24], [34, 36], [-12, -40], [20, -44], [-38, -36], [6, 44]]) { b.box(x, .15, z, 1.6, .3, .9, '#6a4630', 'wood'); l.box(x, .7, z, .6, .7, .6, '#ffb347'); b.box(x, 1.1, z, .4, .12, .4, '#3a2430'); } });
  a.anim((dt, t) => { boats.position.x = Math.sin(t * .09) * 3; boats.position.z = Math.cos(t * .07) * 2; boats.position.y = -9.6 + Math.sin(t * 1.3) * .06; });
  const swing = [[-13.6, 6.5, 8], [13.6, 14.8, -2], [-13, 24, -40]].map(([x, y, z]) => a.group(x, y, z, (b, l) => { b.box(0, -1, 0, .1, 2, .1, '#c8a070', 'cloth'); b.box(0, -2.1, 0, 1, .24, 1, '#3a2430'); l.box(0, -3.1, 0, 1.7, 1.7, 1.7, '#ff7a4a'); l.box(0, -3.1, 0, 1.36, 1.9, 1.36, '#ffb347', 'plain', 0, PI / 4, 0); b.box(0, -4.1, 0, .9, .24, .9, '#3a2430'); b.box(0, -4.6, 0, .2, .8, .2, '#ffd27a'); }));
  a.anim((dt, t) => swing.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.1 + i * 2) * .12; g.rotation.x = Math.sin(t * .8 + i) * .07; }));
  a.sparkle(0, 7, 6, 14, ['#ffe86a', '#ffd27a'], 3, .15); a.sparkle(-20, 22, -18, 10, ['#ffb0c8', '#ffd27a'], 2, -.3);
  piers(a, market, '#5a3a2a', 'bark', 11, (x, y, z) => Math.hypot(x, z + 8) < 15);
  wayfire(a, market);
}
const market = {
  name: 'The Treetop Night Market', line: 'Everything is for sale. Mind the drop.',
  theme: { sky: ['#1e1a48', '#f08a6a'], fog: [38, 125], sun: '#ffc890', light: [.74, .6, .56], air: ['#ffd27a', '#ff9ab0'], abyss: { type: 'water', colors: ['#0e3a46', '#1a6466', '#8ae0c8'] } },
  floorY: -10, palette: { top: '#a8744a', side: '#6e442e', under: '#44281f', trim: '#e8b870', pattern: 'wood' },
  skins: { jade: { top: '#4f8a78', side: '#4a5a48', under: '#2c3830', trim: '#d8c080', pattern: 'wood' }, rose: { top: '#a85a4c', side: '#6a3438', under: '#3e2028', trim: '#f0c078', pattern: 'wood' }, gold: { top: '#c89650', side: '#7a3438', under: '#46202a', trim: '#ffdc8a', pattern: 'wood' }, inlay: { top: '#e8c078', pattern: 'wood' }, inlay2: { top: '#2e5e5c', pattern: 'cloth' } },
  pieces: [
    D(0, 0, 38.5, 10, 9, { skin: 'jade', hold: 'root' }),
    D(0, 0, 24, 20, 20, { skin: 'jade', hold: 'root', thick: .8 }),
    R([0, 0, 14], [0, 0, 3], 5, { look: 'bridge' }),
    Q(0, -8, 11, 5, 0, 8, 0, -PI, { look: 'plank', hold: 'chain' }),
    R([0, 8, -19], [14, 8, -19], 5, { look: 'bridge' }),
    D(24, 8, -14, 20, 20, { skin: 'rose', hold: 'root', thick: .8 }),
    P(5, [[24, 8, -4], [24, 11, 8], [6, 14, 8], [-14, 16, 8], [-24, 16.5, 3], [-24, 17, -4]], { look: 'rope' }),
    D(-24, 17, -14, 20, 20, { skin: 'gold', hold: 'root', thick: .8 }),
    D(-24, 17, -32.5, 17, 17, { skin: 'gold', hold: 'root' }),
    P(4, [[-10, 0, 26], [-20, -3, 26]], { look: 'branch', skin: 'jade' }), O(-23.5, -3, 26, 4, { skin: 'jade', look: 'branch', hold: 'root' }),
    R([-34, 17, -14], [-38, 17, -14], 3.5, { look: 'rope' }), O(-41, 17, -14, 3.5, { look: 'branch', hold: 'root' }),
    { k: 'column', x: 0, z: -8, r: 4.4, y0: -10, y1: 30, hide: true },
    ...rug(0, 0, 24, 20, 20), ...rug(24, 8, -14, 20, 20), ...rug(-24, 17, -14, 20, 20), ...rug(-24, 17, -32.5, 17, 17)
  ],
  castles: [],
  start: [0, 0, 38.5], exit: [-24, 17, -32.5],
  checkpoints: [[0, 0, 37], [0, 0, 29], [6, 8, -19], [24, 8, -14], [6, 14, 8], [-24, 17, -9]],
  zones: [Z(0, 0, 25, 11, NORTH), Z(0, 4, -8, 15, 'path', .86, 7.8, 6), Z(7, 8, -19, 7, EAST, .8, 7), Z(24, 8, -14, 11, NORTH), Zm([24, 8, -4], [24, 11, 8], SOUTH, .86, 7.2), Z(24, 11, 8, 4, WEST), Zm([22, 11, 8], [-14, 16, 8], WEST, .82, 7.4), Zm([-24, 16, 6], [-24, 17, -4], NORTH, .8, 7), Z(-24, 17, -14, 11, NORTH), Z(-24, 17, -32.5, 10, NORTH, .72, 8)],
  marks: { tree: [0, 0, -8], nest: [-23.5, -3, 26], crow: [-41, 17, -14] },
  terraces: [T('t1', 0, 0, 24, 20, 20), T('t2', 24, 8, -14, 20, 20), T('t3', -24, 17, -14, 20, 20)],
  gates: [G('g1', 0, 0, 14.4, 5, 0, 't1'), G('g2', 24, 8, -4.4, 5, 0, 't2')],
  secrets: [[-24, -3, 26], [-41, 17, -14]],
  route: [[0, 0, 38.5], [0, 0, 24], [0, 0, 14], [0, 0, 3], [-7.8, 2, -.2], [-11, 4, -8], [-7.8, 6, -15.8], [0, 8, -19], [14, 8, -19], [24, 8, -14], [24, 8, -4], [24, 11, 8], [6, 14, 8], [-14, 16, 8], [-24, 16.5, 3], [-24, 17, -4], [-24, 17, -14], [-24, 17, -32.5]],
  cast: 'shrine', hazard: ['gust', { name: 'LANTERN GUST', color: '#ffb0c8' }],
  arrive: { style: 'slide', name: 'The Egg Raft', prop: eggRaft },
  leave: { style: 'rise', name: 'The Counterweight', hint: 'Climb into the basket', prop: basket },
  art: marketArt
};

/* ================= 2. river_wheels: mill stairs up the falls ================= */
function wheelsArt(a) {
  const rock = ['#5a6e7a', '#687c86', '#4c5e6c'];
  // the falls: a tiered cliff across the north, water pouring over it
  for (let i = -7; i <= 7; i++) {
    const x = i * 8, h = 27 + Math.abs(Math.sin(i * 1.9)) * 9 + Math.abs(i) * .6;
    a.far(x, (h - 12) / 2, -55, 8.3, h + 12, 8, rock[(i + 9) % 3], 'stone');
    a.far(x + 1, h * .55 - 6, -50.6, 7, h * .55 + 4, 3, rock[(i + 10) % 3], 'stone');
    a.far(x - 1, h * .18 - 8, -48, 6.4, h * .2 + 7, 3, rock[(i + 11) % 3], 'stone');
    a.far(x, h + .4, -54.6, 8.6, 1, 9, '#6a9a5a', 'leaf');
    if (i % 2) clump(a.far, x, h + 2, -55, 2.6, ['#3a7a4a', '#5a9a54', '#2c5e42'], a.rr);
  }
  const falls = [[-34, 30, 7], [-12, 33, 9], [12, 29, 5]];
  for (const [x, h, w] of falls) {
    for (let k = 0; k < w; k++) { const fx = x - w / 2 + k + .5; a.glow(fx, h * .5 + 4, -48.9 - (k % 3) * .12, 1.02, h - 8, .3, k % 3 === 0 ? '#d8f4ff' : k % 3 === 1 ? '#9ad4e8' : '#7abcd8'); a.glow(fx, -2, -46.2 - (k % 2) * .2, 1.02, 14, .3, k % 2 ? '#9ad4e8' : '#bfe8f4'); }
    a.glow(x, 6.4, -47.4, w + 1, 1, 2.6, '#f4ffff');
    for (let k = 0; k < w + 2; k++) a.glow(x - w / 2 - .6 + k, -8.8 + a.rr(-.3, .5), -44.2 + a.rr(-1, 1), a.rr(1, 1.8), a.rr(.8, 1.6), a.rr(1, 1.8), '#f4ffff', 0, a.rr(0, 1), 0);
    a.smoke(x, -8, -44, ['#f4ffff', '#d8f4ff'], 1.2);
  }
  const streak = [0, 1].map(j => a.group(0, 0, -48.5, (b, l) => { for (const [x, h, w] of falls) for (let k = 0; k < w; k += 2) for (let s = 0; s < 4; s++) l.box(x - w / 2 + k + .5 + j, h - 5 - s * 8 - (k * 3 % 7), .02 * j, .28, 3, .1, '#ffffff'); }));
  a.anim((dt, t) => streak.forEach((g, j) => { g.position.y = -((t * (9 + j * 2) + j * 4) % 8); }));
  // the great wheel
  const wheel = a.group(33, 13, -30, (b, l) => {
    for (const z of [-1.5, 1.5]) {
      for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; b.box(Math.cos(t) * 13.4, Math.sin(t) * 13.4, z, 3.1, 1.1, .55, i % 2 ? '#a8703c' : '#946030', 'wood', 0, 0, t + PI / 2); b.box(Math.cos(t) * 9, Math.sin(t) * 9, z, 2.1, .55, .4, '#7a4e2a', 'wood', 0, 0, t + PI / 2); }
      for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; b.box(Math.cos(t) * 6.7, Math.sin(t) * 6.7, z, 13.4, .85, .45, '#8a5a32', 'wood', 0, 0, t); }
      for (let i = 0; i < 8; i++) { const t = i / 8 * TAU + .39; b.box(Math.cos(t) * 13.4, Math.sin(t) * 13.4, z * 1.22, .7, .7, .2, '#e8b84a', 'metal', 0, 0, t); }
    }
    for (let i = 0; i < 20; i++) { const t = i / 20 * TAU; b.box(Math.cos(t) * 14.5, Math.sin(t) * 14.5, 0, 2.3, .34, 3.6, '#c08850', 'wood', 0, 0, t); b.box(Math.cos(t) * 13.6, Math.sin(t) * 13.6, 0, .3, 1.5, 3.3, '#8a5a32', 'wood', 0, 0, t + PI / 2); if (i % 2) l.box(Math.cos(t) * 15.7, Math.sin(t) * 15.7, 0, .3, .2, 2.8, '#d8f8ff', 'plain', 0, 0, t); }
    for (const [w, c] of [[3.4, '#e8b84a'], [2.4, '#c8953a']]) b.box(0, 0, 0, w, w, 4.4 + (3.4 - w), c, 'metal', 0, 0, w);
    l.box(0, 0, 3, .9, .9, .2, '#fff2a8', 'plain', 0, 0, PI / 4);
  });
  a.anim((dt, t) => { wheel.rotation.z = -t * .22; });
  // the mill house holds the axle
  a.box(33, 13, -34, 1.6, 1.6, 5, '#8a94a8', 'metal');
  for (const [x, w, h] of [[34, 15, 24], [46, 9, 17]]) {
    a.box(x, (h - 12) / 2, -41, w, h + 12, 8, '#e8d8b4', 'stone'); for (let y = 2; y < h; y += 6) a.box(x, y, -40.9, w + .3, .45, 8.1, '#7a4e2a', 'wood');
    for (let k = -1; k <= 1; k++) { a.box(x + k * w * .46, (h - 12) / 2, -36.85, .45, h + 12, .2, '#7a4e2a', 'wood'); if (k < 1) for (let y = 5; y < h - 2; y += 6) { const wx = x + (k + .5) * w * .46; a.box(wx, y, -36.9, 1.9, 2.5, .2, '#7a4e2a', 'wood'); a.glow(wx, y, -36.76, 1.4, 2, .08, '#ffd27a'); a.box(wx, y, -36.7, .12, 2, .06, '#7a4e2a', 'wood'); a.box(wx, y - 1.4, -36.6, 2.1, .24, .5, '#c8603a', 'wood'); } }
    for (let s = 0; s < 5; s++) a.box(x, h + .5 + s * 1.2, -41, w + 1.6 - s * (w / 5.6), 1.25, 10 - s * .5, s % 2 ? '#b8543a' : '#c8643e', 'roof');
  }
  a.box(30, 33, -42, 2, 8, 2, '#a85a44', 'brick'); a.smoke(30, 37.6, -42, ['#f4ecd8', '#d8d0c0'], 1.5);
  // a wooden flume feeds the wheel
  for (let z = -48; z <= -33; z += 2.5) { a.box(33, 29.4, z, 3, .3, 2.55, '#8a5a32', 'wood'); for (const e of [-1, 1]) a.box(33 + e * 1.6, 30, z, .3, 1.2, 2.55, '#a8703c', 'wood'); a.glow(33, 29.7, z, 2.6, .2, 2.5, '#9ad4e8'); }
  for (const z of [-46, -34.6]) for (const e of [-1, 1]) a.box(33 + e * 2.4, 16, z, .5, 28, .5, '#6a4426', 'wood');
  a.glow(33, 27.6, -31.6, 2.2, 3.4, .3, '#bfe8f4');
  // the giant's larder: copper pot, loaves and sacks on rocks at the sides
  const plinth = (x, z, y, w) => { a.box(x, (y - 12) / 2, z, w, y + 12, w, rock[0], 'stone'); a.box(x, y + .2, z, w + .8, .5, w + .8, '#6a9a5a', 'leaf'); };
  plinth(-44, -18, 8, 9);
  for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; a.box(-44 + Math.sin(t) * 4, 12, -18 + Math.cos(t) * 4, 1.5, 7, .7, i % 2 ? '#c8703c' : '#b86034', 'metal', 0, t, 0); a.box(-44 + Math.sin(t) * 4.3, 15.7, -18 + Math.cos(t) * 4.3, 1.6, .7, 1, '#e8a85a', 'metal', 0, t, 0); }
  a.glow(-44, 15.2, -18, 6.6, .4, 6.6, '#ffe0a0', 0, .4, 0); a.smoke(-44, 16.4, -18, ['#ffffff', '#f4ecd8'], 1.6);
  a.box(-41, 21, -17, .9, 14, .9, '#a8743c', 'wood', 0, 0, -.45);
  plinth(45, 6, 7, 6);
  for (const [dx, dy, dz, t] of [[0, 1.3, -1, .3], [.3, 1.3, 1.4, -.4], [0, 3, 0, 1.2]]) { const f = at(a, 45 + dx, 7 + dy, 6 + dz, t); f.box(0, 0, 0, 3.4, 1.4, 1.8, '#c88a48', 'sand'); f.box(0, .8, 0, 3, .5, 1.5, '#e0a860', 'sand'); for (let k = -1; k <= 1; k++) f.box(k, 1.08, 0, .24, .12, 1.3, '#f4dca0', 'sand', 0, .5, 0); }
  plinth(-41, 14, -1, 5);
  for (const [dx, dz, s] of [[-1, -1, 1], [1, -.4, .85], [-.2, 1.2, .9]]) { a.box(-41 + dx, .2 + s, 14 + dz, 1.8 * s, 2 * s, 1.6 * s, '#e8dcc0', 'cloth'); a.box(-41 + dx, .4 + s * 2, 14 + dz, .8 * s, .5 * s, .8 * s, '#e8dcc0', 'cloth', 0, .7, 0); a.box(-41 + dx, .2 + s * 2, 14 + dz, 1 * s, .18, 1 * s, '#c8603a', 'cloth'); }
  // green banks and little mills on the far shores
  const hill = ['#5a9a5a', '#6aaa60', '#4a8652'];
  for (let i = 0; i < 24; i++) {
    const t = i / 24 * TAU, r = a.rr(60, 72), x = Math.sin(t) * r, z = Math.cos(t) * r; if (z < -44) continue;
    const h = z > 30 ? a.rr(-6, -2) : a.rr(0, 11), w = a.rr(12, 18);
    a.far(x, (h - 12) / 2, z, w, h + 12, w, hill[i % 3], 'leaf', 0, t, 0); a.far(x, h + 1.4, z, w * .6, 2.8, w * .6, hill[(i + 1) % 3], 'leaf', 0, t + .5, 0);
    if (i % 3 === 0) { a.far(x * .97, h + 4, z * .97, 3, 3.2, 3, '#f0e4c4', 'stone', 0, t, 0); a.far(x * .97, h + 6.3, z * .97, 3.8, 1.4, 3.8, '#c8643e', 'roof', 0, t, 0); a.far(x * .97, h + 7.4, z * .97, 2, 1, 2, '#c8643e', 'roof', 0, t, 0); }
    else clump(a.far, x * .96, h + 3.6, z * .96, 2.4, ['#2f7a4a', '#4a9a58', '#276240'], a.rr);
  }
  // small paddle wheels beside the ferry and the loft
  const paddle = [[8, 9.5, -22.5, 3.6], [-24, 2.5, -20.5, 3], [41.6, 13, 8, 2.6]].map(([x, y, z, r], n) => { a.box(x, (y - 12) / 2, z - .8, .8, y + 12, .8, '#6a4426', 'wood'); return a.group(x, y, z, (b, l) => { for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; b.box(Math.cos(t) * r * .55, Math.sin(t) * r * .55, 0, r * 1.1, .28, .3, '#8a5a32', 'wood', 0, 0, t); b.box(Math.cos(t) * r, Math.sin(t) * r, 0, .9, .25, 1.6, '#c08850', 'wood', 0, 0, t); } b.box(0, 0, .1, .9, .9, .9, '#e8b84a', 'metal', 0, 0, .7); l.box(0, 0, .6, .3, .3, .1, '#fff2a8'); }); });
  a.anim((dt, t) => paddle.forEach((g, i) => { g.rotation.z = t * (i % 2 ? .8 : -.65); }));
  a.sparkle(0, 14, -30, 16, ['#ffffff', '#f4ecd8'], 3, -.2);
  piers(a, wheels, '#7a5232', 'wood', 8);
  wayfire(a, wheels);
}
const wheels = {
  name: 'The Thousand Wheels', line: 'The mill grinds. The river insists.',
  theme: { sky: ['#4a7ac8', '#ffe0b4'], fog: [42, 140], sun: '#fff0c0', light: [.72, .68, .6], air: ['#ffffff', '#f4ecd8'], abyss: { type: 'water', colors: ['#1c5668', '#2a8290', '#e0fff4'] } },
  floorY: -10, palette: { top: '#c4a27c', side: '#8a6a50', under: '#54402f', trim: '#f0dcae', pattern: 'wood' },
  skins: { wet: { top: '#7e9a98', side: '#56707a', under: '#34464e', trim: '#d8d8b8', pattern: 'stone' }, stone: { top: '#b4a890', side: '#887866', under: '#52483e', trim: '#f4e4b8', pattern: 'stone' }, loft: { top: '#d8b078', side: '#a85a3c', under: '#5e3224', trim: '#ffe0a0', pattern: 'wood' }, inlay: { top: '#ecd8a4', pattern: 'stone' }, inlay2: { top: '#a8644a', pattern: 'brick' } },
  pieces: [
    D(-26, 0, 39, 10, 9, { skin: 'wet', hold: 'pillar' }),
    D(-24, 0, 24.5, 20, 20, { skin: 'wet', hold: 'pillar', thick: .8 }),
    P(5, [[-14, 0, 24.5], [-2, 4, 24.5], [-2, 8.5, 8], [12, 10, 8]], { look: 'stairs', skin: 'stone' }),
    D(22, 10, 12, 20, 20, { skin: 'stone', hold: 'pillar', thick: .8 }),
    R([22, 10, 2], [22, 14, -6], 5, { look: 'stairs' }),
    D(22, 14, -9, 7, 6, { hold: 'pillar' }),
    D(15, 14, -9, 7, 6, { id: 'ferry', skin: 'loft', move: { to: [-12, 0, 0], period: 9, hold: 2 } }),
    D(-3, 14, -9, 5, 6, { hold: 'pillar' }),
    P(5, [[-3, 14, -12], [-3, 18.5, -25], [-16, 22, -25]], { look: 'stairs' }),
    D(-26, 22, -20, 20, 20, { skin: 'loft', hold: 'pillar', thick: .8 }),
    D(-26, 22, -37.5, 15, 15, { skin: 'loft', hold: 'pillar' }),
    P(4, [[-24, 0, 14.5], [-24, 0, -6]], { look: 'plank', skin: 'wet' }), O(-24, 0, -10, 4, { skin: 'wet', hold: 'pillar' }),
    D(35, 10, 8, 6, 6, { id: 'hoist', skin: 'loft', move: { to: [0, 7, 0], period: 8, hold: 2 } }),
    D(35, 17, 0, 6, 10, { skin: 'loft', hold: 'pillar' }),
    ...landings([[-2, 4, 24.5], [-2, 8.5, 8]], 'stone'), ...landings([[-3, 18.5, -25]]),
    ...rug(-24, 0, 24.5, 20, 20), ...rug(22, 10, 12, 20, 20), ...rug(-26, 22, -20, 20, 20), ...rug(-26, 22, -37.5, 15, 15)
  ],
  castles: [],
  start: [-26, 0, 39], exit: [-26, 22, -37.5],
  checkpoints: [[-26, 0, 37], [-22, 0, 24], [-2, 8.5, 8], [22, 10, 12], [-3, 14, -9], [-20, 22, -24]],
  zones: [Z(-24, 0, 25, 11, NORTH), Zm([-14, 0, 24.5], [-2, 4, 24.5], EAST, .82, 7), Zm([-2, 4, 22], [-2, 8.5, 10], NORTH, .76, 7.4), Zm([0, 8.5, 8], [12, 10, 8], EAST), Z(22, 10, 12, 11, NORTH), Zm([22, 10, 2], [22, 14, -6], NORTH, .76, 7.2), Z(9, 14, -9, 11, WEST, .82, 8.2), Zm([-3, 14, -12], [-3, 18.5, -25], NORTH, .76, 7.4), Zm([-3, 18.5, -25], [-16, 22, -25], WEST), Z(-26, 22, -20, 10, NORTH), Z(-26, 22, -37.5, 9, NORTH, .66, 8)],
  marks: { wheel: [33, 13, -30], cellar: [-24, 0, -10], loft: [35, 17, -2] },
  terraces: [T('t1', -24, 0, 24.5, 20, 20), T('t2', 22, 10, 12, 20, 20), T('t3', -26, 22, -20, 20, 20)],
  gates: [G('g1', -14.4, 0, 24.5, 5, PI / 2, 't1'), G('g2', 22, 10, 2.4, 5, 0, 't2')],
  secrets: [[-24, 0, -10], [35, 17, -2]],
  route: [[-26, 0, 39], [-24, 0, 24.5], [-14, 0, 24.5], [-2, 4, 24.5], [-2, 8.5, 8], [12, 10, 8], [22, 10, 12], [22, 10, 2], [22, 14, -6], [22, 14, -9], { ride: [[18.2, 14, -9], [-3, 14, -9]], id: 'ferry' }, [-3, 14, -12], [-3, 18.5, -25], [-16, 22, -25], [-26, 22, -20], [-26, 22, -37.5]],
  cast: 'kitchen', hazard: ['sweep', { color: '#e8ecf8', name: 'THE MILL BLADE', look: 'knife' }],
  arrive: { style: 'rise', name: 'The Counterweight', prop: basket },
  leave: { style: 'slide', name: 'The Flume Log', hint: 'Sit in the log', prop: flumeLog },
  art: wheelsArt
};

/* ================= 3. river_caves: down the shaft where the river falls ================= */
function jellyfish(a, x, y, z, s, cols) {
  const g = a.group(x, y, z, (b, l) => {
    [[5, 0, 1], [4.4, .8, 1], [3.3, 1.55, 1], [1.8, 2.15, 2]].forEach(([w, h, c]) => { l.box(0, h * s, 0, w * s, .85 * s, w * s * .7, cols[c === 1 ? 0 : 1]); l.box(0, h * s - .02, 0, w * s * .7, .84 * s, w * s, cols[c === 1 ? 0 : 1]); l.box(0, h * s - .04, 0, w * s * .76, .83 * s, w * s * .76, cols[0], 'plain', 0, PI / 4, 0); });
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; l.box(Math.sin(t) * 2.4 * s, -.5 * s, Math.cos(t) * 2.4 * s, .5 * s, .4 * s, .5 * s, cols[2], 'plain', 0, t, 0); }
    for (const e of [-1, 1]) l.box(e * .9 * s, .5 * s, 2.55 * s, .55 * s, .8 * s, .2, '#140828');
    for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; for (let k = 0; k < 5; k++) l.box(Math.sin(t) * (1.7 - k * .1) * s + Math.sin(k * 1.7 + i) * .28 * s, (-1.1 - k * 1.15) * s, Math.cos(t) * (1.7 - k * .1) * s, (.34 - k * .045) * s, 1.2 * s, (.34 - k * .045) * s, k % 2 ? cols[1] : cols[2]); }
  });
  a.anim((dt, t) => { g.position.y = y + Math.sin(t * .9 + x) * 1.1; const q = Math.sin(t * 1.8 + x) * .06; g.scale.set(1 + q, 1 - q, 1 + q); });
  return g;
}
function cavesArt(a) {
  const rock = ['#2c4264', '#38547a', '#243452', '#465a86'];
  // the shaft wall: tall behind and beside, low to the south
  for (let i = 0; i < 40; i++) {
    const t = i / 40 * TAU, s = -Math.cos(t), r = 61 + Math.sin(i * 2.7) * 2.5, x = Math.sin(t) * r, z = Math.cos(t) * r - 2;
    const h = s > -.3 ? 27 + s * 12 + a.rr(-3, 4) : a.rr(2, 9);
    a.far(x, (h - 14) / 2, z, 10.4, h + 14, 7, rock[i % 4], 'stone', 0, t, 0);
    a.far(x * .93, h * a.rr(.1, .5) - 5, z * .93, 7, a.rr(2, 4), 4, rock[(i + 1) % 4], 'crack', 0, t + a.rr(-.2, .2), 0);
    a.far(x * .93, h * a.rr(.55, .9), z * .93, 5.5, 1.2, 3.5, rock[(i + 2) % 4], 'stone', 0, t, 0);
    if (s > -.3 && i % 2) for (let k = 0; k < 3; k++) a.far(x * .9 + k - 1, h - 1.2 - k * 1.4, z * .9, 1.6 - k * .45, 2.4, 1.6 - k * .45, rock[(i + k) % 4], 'stone', 0, t, 0);
    if (s > -.3) for (let k = 0; k < 3; k++) { const y = -4 + k * 9 + (i % 4) * 1.7; if (y > h - 2) continue; a.far(x * .925, y, z * .925, 8.4, .7, 1.6, '#54709c', 'stone', 0, t, 0); if ((i + k) % 2) for (let q = -1; q <= 1; q++) a.glow(x * .91 + Math.cos(t) * q * 2.2, y + .6, z * .91 - Math.sin(t) * q * 2.2, .45, .45 + (q ? 0 : .4), .45, ['#6ae8ff', '#ff8ae0', '#b8a0ff'][(i + k) % 3], 0, t, 0); }
    if (i % 2 === 0) { const cx = x * .9, cz = z * .9, y = a.rr(-5, Math.max(2, h - 8)), c = a.pick(['#ff6ad8', '#6ae8ff', '#b88aff']); for (const [dx, dy, w, tilt] of [[0, 0, 1, 0], [1.1, -.6, .7, -.5], [-1, -.7, .6, .55]]) a.glow(cx + dx, y + dy, cz, w, w * 3.2, w, c, .2, t, tilt); a.far(cx, y - 2, cz, 3.6, 1.2, 3, rock[2], 'stone', 0, t, 0); }
  }
  // the river comes down the middle
  a.box(0, 44.5, -6, 11, 3, 11, rock[1], 'stone'); a.box(0, 43.6, -6, 9, 2, 9, rock[3], 'stone', 0, PI / 4, 0); a.far(0, 45.5, -30, 6, 3, 48, rock[0], 'stone');
  for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; a.box(Math.sin(t) * 4.4, 41.6 - (i % 3), -6 + Math.cos(t) * 4.4, 1.6, 3 + (i % 3) * 1.6, 1.6, rock[i % 4], 'stone', 0, t, 0); }
  for (const [w, d, t] of [[3.9, 2.8, 0], [2.8, 3.9, 0], [2.95, 2.95, PI / 4]]) a.glow(0, 16.5 - w * .002, -6, w, 53 - w * .002, d, '#1e6a9a', 0, t, 0);
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.glow(Math.sin(t) * 2.15, 16.5, -6 + Math.cos(t) * 2.15, .55, 53, .55, i % 2 ? '#3aa8d8' : '#6ad0ee', 0, t, 0); }
  const flow = [0, 1].map(j => a.group(0, 0, -6, (b, l) => { for (let i = 0; i < 8; i++) { const t = (i + j * .5) / 8 * TAU; for (let y = -4; y < 40; y += 11) l.box(Math.sin(t) * 2.55, y + (i * 5 + j * 3) % 11, Math.cos(t) * 2.55, .34, 2.6 - j, .34, j ? '#bff4ff' : '#ffffff', 'plain', 0, t, 0); } }));
  a.anim((dt, t) => flow.forEach((g, j) => { g.position.y = -((t * (10 - j * 2.5)) % 11); }));
  for (let i = 0; i < 18; i++) { const t = i / 18 * TAU, r = a.rr(2.6, 4.8); a.glow(Math.sin(t) * r, -9.3 + a.rr(-.2, .6), -6 + Math.cos(t) * r, a.rr(.9, 2), a.rr(.6, 1.3), a.rr(.9, 2), i % 3 ? '#d8fbff' : '#8ae8ff', 0, t, 0); }
  a.smoke(0, -8, -6, ['#d8fbff', '#6ac8e8'], 2.4);
  // the deep court: jellyfish
  jellyfish(a, 0, 35, -6, 1.5, ['#ff7ad0', '#ffc0ec', '#8a3aa8']);
  jellyfish(a, -37, 17, 14, .95, ['#5ae0ff', '#c8f8ff', '#2a6aa8']);
  jellyfish(a, 39, 27, -37, 1.1, ['#b88aff', '#e0ccff', '#5a3aa0']);
  jellyfish(a, 14, 2, 34, .75, ['#ff9a6a', '#ffd8b0', '#a84a68']);
  jellyfish(a, -41, 8, -40, .8, ['#ff7ad0', '#ffc0ec', '#8a3aa8']);
  jellyfish(a, -30, 27, 27, .7, ['#5ae0ff', '#c8f8ff', '#2a6aa8']);
  // the mouth of the cave above the first floor, warm with daylight
  for (const e of [-1, 1]) { a.box(e * 13.5, 18, 36, 3, 62, 3, rock[1], 'stone', 0, e * .3, 0); a.box(e * 12.4, 30, 36, 2, 6, 3.6, rock[3], 'stone', 0, -e * .2, e * .1); a.glow(e * 11.6, 27.4, 34.6, .5, .9, .5, '#ffd27a'); a.box(e * 11.6, 28, 34.6, .7, .2, .7, '#4a3428', 'metal'); }
  // glow caps on rock stacks in the pool
  const stack = (x, z, h, c) => { octa(a.box, x, z, -12, h, 2.2, rock[0], 'stone'); octa(a.box, x, z, h, h + 1, 2.8, rock[3], 'stone'); for (const [dx, dz, s] of [[0, 0, 1], [1.4, .8, .6], [-1.2, 1, .5]]) { a.box(x + dx, h + 1 + s * .8, z + dz, .4 * s, 1.8 * s, .4 * s, '#c8d8e8', 'bone'); a.glow(x + dx, h + 1.1 + s * 1.8, z + dz, 1.9 * s, .5 * s, 1.9 * s, c, 0, .4, 0); a.glow(x + dx, h + 1.5 + s * 1.8, z + dz, 1.2 * s, .4 * s, 1.2 * s, c); } a.sparkle(x, h + 3, z, 1.6, [c], .7, .5); };
  stack(-35, 6, -3, '#6ae8ff'); stack(36, 20, -2, '#ff7ad0'); stack(10, -41, -4, '#b88aff'); stack(-41, 34, 3, '#6ae8ff');
  a.sparkle(0, 20, -6, 16, ['#8ae8ff', '#ff9ae0', '#ffffff'], 4, -.25);
  piers(a, caves, '#22344c', 'stone', 9);
  wayfire(a, caves);
}
const caves = {
  name: 'The Singing Shaft', line: 'The river goes down. So do you.',
  theme: { sky: ['#02030c', '#10324e'], fog: [36, 112], sun: '#a8e0ff', light: [.52, .56, .74], air: ['#8affff', '#ff8ad8'], abyss: { type: 'water', colors: ['#04182a', '#0a3450', '#6af0ff'] } },
  floorY: -10, palette: { top: '#5a7488', side: '#34465e', under: '#1e2a40', trim: '#8ac8e8', pattern: 'stone' },
  skins: { sun: { top: '#a8807a', side: '#6a4a52', under: '#3a2834', trim: '#ffd0a0', pattern: 'stone' }, violet: { top: '#70689c', side: '#44406a', under: '#242240', trim: '#d8a8ff', pattern: 'stone' }, deep: { top: '#3e8288', side: '#24525e', under: '#122c38', trim: '#8ae8ff', pattern: 'stone' }, inlay: { top: '#90bcd4', pattern: 'stone' }, inlay2: { top: '#2e3c62', pattern: 'rune' } },
  pieces: [
    D(0, 24, 39.5, 10, 8, { skin: 'sun', hold: 'pillar' }),
    D(0, 24, 25.5, 20, 20, { skin: 'sun', hold: 'pillar', thick: .8 }),
    R([0, 24, 15.5], [0, 24, 5], 4.5, { look: 'bridge', skin: 'sun' }),
    Q(0, -6, 11, 5, 24, 12, 0, -1.5 * PI, { look: 'stone', hold: 'pillar', skin: 'sun' }),
    R([11, 12, -6], [19, 12, -6], 4.5, { look: 'bridge' }),
    D(29, 12, -6, 20, 20, { skin: 'violet', hold: 'pillar', thick: .8 }),
    R([31, 12, -16], [31, 12, -30], 4.5, { look: 'bridge' }),
    Q(22, -30, 9, 4.5, 12, 4, PI / 2, PI, { look: 'stairs', hold: 'pillar' }),
    P(4.5, [[13, 4, -30], [12, 3.5, -22], [0, 2, -17], [-14, 0, -20]], { look: 'stone', hold: 'pillar' }),
    D(-24, 0, -20, 20, 20, { skin: 'deep', hold: 'pillar', thick: .8 }),
    D(-24, 0, -37.5, 15, 15, { skin: 'deep', hold: 'pillar' }),
    P(4, [[-10, 24, 25.5], [-20, 21, 25.5]], { look: 'stone', skin: 'sun' }), O(-23.5, 21, 25.5, 4, { skin: 'sun', hold: 'root' }),
    R([-34, 0, -20], [-40, 2.5, -20], 4, { skin: 'deep' }), D(-42.5, 2.5, -20, 5, 6, { skin: 'deep', hold: 'pillar' }),
    ...rug(0, 24, 25.5, 20, 20), ...rug(29, 12, -6, 20, 20), ...rug(-24, 0, -20, 20, 20)
  ],
  castles: [],
  start: [0, 24, 39.5], exit: [-24, 0, -37.5],
  checkpoints: [[0, 24, 38], [0, 24, 22], [11, 12, -6], [29, 12, -6], [31, 12, -28], [-20, 0, -20]],
  zones: [Z(0, 24, 26, 11, NORTH), Z(0, 18, -6, 15, 'path', .9, 7.6, 7), Z(29, 12, -6, 11, NORTH), Z(31, 12, -24, 7, NORTH, .8, 7), Z(22, 8, -30, 12, 'path', .88, 7.4, 6), Zm([13, 4, -30], [12, 3.5, -22], SOUTH, .86, 7), Zm([10, 3, -21], [-13, 0, -20], WEST, .9, 7), Z(-24, 0, -20, 11, NORTH), Z(-24, 0, -37.5, 9, NORTH, .7, 8)],
  marks: { falls: [0, 0, -6], grotto: [-23.5, 21, 25.5], pearl: [-42.5, 2.5, -20] },
  terraces: [T('t1', 0, 24, 25.5, 20, 20), T('t2', 29, 12, -6, 20, 20), T('t3', -24, 0, -20, 20, 20)],
  gates: [G('g1', 0, 24, 15.9, 4.5, 0, 't1'), G('g2', 31, 12, -15.6, 4.5, 0, 't2')],
  secrets: [[-23.5, 21, 25.5], [-42.5, 2.5, -20]],
  route: [[0, 24, 39.5], [0, 24, 25.5], [0, 24, 15.5], [0, 24, 5], [-7.8, 22.5, 1.8], [-11, 20.2, -6], [-7.8, 18, -13.8], [0, 15.8, -17], [7.8, 13.5, -13.8], [11, 12, -6], [19, 12, -6], [29, 12, -6], [31, 12, -16], [31, 12, -30], [28.4, 10, -36.4], [22, 8, -39], [15.6, 6, -36.4], [13, 4, -30], [12, 3.5, -22], [0, 2, -17], [-14, 0, -20], [-24, 0, -20], [-24, 0, -37.5]],
  cast: 'jelly', hazard: ['rain', { color: '#8affff', name: 'STINGERS', fx: 'zap' }],
  arrive: { style: 'slide', name: 'The Flume Log', prop: flumeLog },
  leave: { style: 'drop', name: 'The Whirlpool Barrel', hint: 'Hop in the barrel', prop: whirlBarrel },
  art: cavesArt
};

/* ================= 4. river_sea: coral towers under a ceiling of water ================= */
function coral(f, x, y, z, s, col, tip, rr) {
  f(x, y + s, z, s * .55, s * 2, s * .55, col, 'scale');
  for (let i = 0; i < 4; i++) {
    const t = i * PI / 2 + rr(-.4, .4), up = s * (1 + i * .45), len = s * rr(.8, 1.3), ex = Math.sin(t) * len, ez = Math.cos(t) * len;
    f(x + ex / 2, y + up, z + ez / 2, s * .34, s * .34, len, col, 'scale', 0, t, 0);
    f(x + ex, y + up + s * .5, z + ez, s * .34, s * 1.2, s * .34, col, 'scale');
    f(x + ex, y + up + s * 1.2, z + ez, s * .48, s * .3, s * .48, tip, 'bone');
  }
  f(x, y + s * 3, z, s * .34, s * 2, s * .34, col, 'scale'); f(x, y + s * 4.1, z, s * .5, s * .34, s * .5, tip, 'bone');
}
function seaArt(a) {
  const cx = 0, cz = -4, shell = ['#f4d8c0', '#e8a89a', '#f8e4d0', '#d88a90'];
  // the mother conch: whorls winding up to a pearl
  for (let y = -12, i = 0; y < 27; y += 2.6, i++) {
    const r = y < 8 ? 5.4 : 5.4 - (y - 8) * .19;
    octa(a.box, cx + Math.sin(i * .9) * .3, cz + Math.cos(i * .9) * .3, y, y + 2.62, r, shell[i % 2 ? 2 : 0], 'bone');
    for (let k = 0; k < 14; k++) { const t = k / 14 * TAU, yy = y + k / 14 * 2.6; a.box(cx + Math.sin(t) * (r + .25), yy, cz + Math.cos(t) * (r + .25), r * .5, .55, .7, shell[1], 'scale', 0, t, -.06); if (k % 4 === i % 4 && y > -4) a.box(cx + Math.sin(t) * (r + 1), yy + .2, cz + Math.cos(t) * (r + 1), .5, .5, 1.6, shell[3], 'bone', -.35, t, 0); }
  }
  for (let k = 0; k < 150; k++) { const t = k * .27, y = -7 + k * .225, r = (y < 8 ? 5.4 : 5.4 - (y - 8) * .19) + .5; a.box(cx + Math.sin(t) * r, y, cz + Math.cos(t) * r, r * .34, .75, .7, k % 6 < 3 ? '#fff4e4' : '#f8c8b8', 'bone', 0, t, 0); }
  const mouth = at(a, cx, 0, cz + 5.7, 0);
  mouth.box(0, 4, -.2, 4.4, 6.4, .5, '#ff7a96', 'scale'); mouth.glow(0, 3.8, .1, 3.2, 5.2, .12, '#ffb0c0'); mouth.glow(0, 3.6, .16, 1.9, 3.8, .12, '#ffe0d8'); mouth.box(0, 7.5, -.1, 3.4, .8, .8, shell[3], 'bone'); mouth.box(0, .5, -.1, 3.4, .8, .8, shell[3], 'bone');
  for (const [y, w] of [[27, 4], [28.4, 2.8]]) a.box(cx, y, cz, w, 1.5, w, shell[1], 'scale', 0, y, 0);
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.box(cx + Math.sin(t) * 2.3, 29.6, cz + Math.cos(t) * 2.3, .7, 2.4, .4, shell[3], 'bone', .35, t, 0); }
  const pearl = a.group(cx, 33, cz, (b, l) => { for (const [w, h, d] of [[3.2, 2.2, 2.2], [2.2, 3.2, 2.2], [2.2, 2.2, 3.2], [2.8, 2.8, 2.8]]) l.box(0, 0, 0, w, h, d, '#fff4f8'); l.box(-.8, .8, 1.66, .7, .7, .1, '#ffffff'); l.box(.7, -.7, 1.66, .5, .5, .1, '#d8b0e8'); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; l.box(Math.cos(t) * 3.4, Math.sin(t) * 3.4, 0, 1.3, .2, .2, '#ffe0f0', 'plain', 0, 0, t); } });
  a.anim((dt, t) => { pearl.position.y = 33 + Math.sin(t * .8) * .5; pearl.rotation.y = Math.sin(t * .4) * .5; });
  // the bones of something enormous, arching across the north
  const bone = ['#e8e0d0', '#d8ccc0', '#c0b4b0'];
  for (let n = 0; n < 4; n++) {
    const z = -51 - n * 6.5, w = 33 - n * 3.5, h = 40 - n * 3;
    for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i + .5) / 9 * PI / 2, x = e * Math.cos(t) * w, y = -10 + Math.sin(t) * h; a.far(x, y, z, 2.6 - i * .13, Math.hypot(w * Math.sin(t), h * Math.cos(t)) * PI / 18 + 1, 2.4, bone[n % 3], 'bone', 0, 0, e * Math.atan2(w * Math.sin(t), h * Math.cos(t))); }
    a.far(0, h - 10 + .4, z, 4.6, 3, 3.6, bone[(n + 1) % 3], 'bone'); a.far(0, h - 7.6, z, 1.4, 2.4, 1.6, bone[2], 'bone'); a.far(0, h - 10, z - 3.2, 2, 1.8, 3.6, bone[2], 'bone');
  }
  // coral towers standing in the deep all around
  const pinks = [['#ff6a8a', '#ffd0d8'], ['#ff9a4a', '#ffe0b0'], ['#a86ad8', '#e8c8ff'], ['#e8486a', '#ffb0b0'], ['#38b8a8', '#c8fff0']];
  for (let i = 0; i < 22; i++) {
    const t = i / 22 * TAU + a.rr(-.08, .08), r = a.rr(52, 64), x = Math.sin(t) * r, z = Math.cos(t) * r; if (z < -44 && Math.abs(x) < 36) continue;
    const top = z > 20 ? a.rr(-8, -3) : a.rr(0, 14), c = pinks[i % 5];
    octa(a.far, x, z, -12, top, a.rr(1.8, 3), i % 2 ? '#7a5a78' : '#5a5a80', 'crack'); octa(a.far, x, z, top, top + 1.2, 3.4, i % 2 ? '#9a7a90' : '#7a7aa0', 'stone');
    coral(a.far, x, top + 1, z, a.rr(1.3, 2.2), c[0], c[1], a.rr);
    if (i % 3 === 0) a.glow(x * .96, top - 3, z * .96, .9, .9, .9, c[1], .7, t, .7);
  }
  for (const [x, z, h, c] of [[36, 6, -4, 0], [-12, 36, -5, 1], [38, -6, 2, 2], [-40, -28, 3, 3], [12, 40, -6, 4], [-30, 30, -4, 2]]) { octa(a.box, x, z, -12, h, 1.8, '#7a5a78', 'crack'); coral(a.box, x, h, z, 1.3, pinks[c][0], pinks[c][1], a.rr); }
  // kelp
  const kelp = [[-47, -14], [47, 10], [-22, -46], [42, -44], [-46, 30]].map(([x, z], n) => a.group(x, -10, z, b => { for (let s = 0; s < 3; s++) for (let i = 0; i < 9 + n % 3 * 2 - s * 2; i++) { const bx = s * 1.6 - 1.6 + Math.sin(i * .8 + s) * .6; b.box(bx, i * 2.1 + 1, s - 1, .5, 2.3, .4, i % 2 ? '#2a9a7a' : '#22806a', 'leaf'); b.box(bx + (i % 2 ? .8 : -.8), i * 2.1 + 1.2, s - 1, 1.3, .7, .2, '#3ab88a', 'leaf', 0, 0, i % 2 ? .5 : -.5); } }));
  a.anim((dt, t) => kelp.forEach((g, i) => { g.rotation.z = Math.sin(t * .7 + i * 1.7) * .07; g.rotation.x = Math.sin(t * .5 + i) * .05; }));
  // the ceiling of water: bright ripple lines far above, and light falling from them
  for (let i = 0; i < 110; i++) { const t = i * 2.39, r = 62 + (i % 7) * 5; a.glow(Math.sin(t) * r, 40 + Math.sin(i * 1.7) * 3 + (i % 7), Math.cos(t) * r, a.rr(2.5, 6), .25, .6, i % 3 ? '#8ae8e0' : '#e8ffff', 0, t + a.rr(-.3, .3), 0); }
  for (let i = 0; i < 9; i++) { const t = i / 9 * TAU + .2, r = 66 + (i % 3) * 3; for (let k = 0; k < 4; k++) a.glow(Math.sin(t) * r + Math.cos(t) * k * .9, 40 - k * 6, Math.cos(t) * r - Math.sin(t) * k * .9, .7 - k * .15, 6, .2, k < 2 ? '#8ae4d8' : '#6cd4cc', 0, t, .15); }
  // two shoals
  const shoal = [[38, 10, '#ffd23d'], [41, 31, '#bfe8ff']].map(([r, y, c], n) => a.group(0, y, -4, (b, l) => { for (let i = 0; i < 16; i++) { const t = i / 16 * .9 + (i % 3) * .03, rr = r + 16 + (i % 4), x = Math.sin(t) * rr, z = Math.cos(t) * rr, yy = (i * 7 % 5) * .5 - 1; l.box(x, yy, z, .9, .42, .24, c, 'plain', 0, t, 0); l.box(x - Math.cos(t) * .65, yy, z + Math.sin(t) * .65, .34, .55, .16, c, 'plain', 0, t, 0); } }));
  a.anim((dt, t) => shoal.forEach((g, i) => { g.rotation.y = t * (i ? -.07 : .1); }));
  a.sparkle(0, 6, -4, 18, ['#e8ffff', '#8ae8e0'], 4, 1); a.sparkle(20, 6, 24, 10, ['#e8ffff'], 1.5, 1); a.sparkle(cx, 33, cz, 4, ['#ffd0f0', '#ffffff'], 2, .2);
  piers(a, sea, '#8a5a70', 'crack', 9, (x, y, z) => Math.hypot(x, z + 4) < 8);
  wayfire(a, sea);
}
const sea = {
  name: 'The Coral Sea Stair', line: 'Look up. That is the surface. Do not drink it.',
  theme: { sky: ['#08365e', '#62d8d0'], fog: [40, 135], sun: '#e8fff0', light: [.66, .74, .76], air: ['#e8ffff', '#ffb0c0'], abyss: { type: 'water', colors: ['#083e5c', '#12707e', '#bff8e8'] } },
  floorY: -10, palette: { top: '#e2bc98', side: '#b06a74', under: '#683c5a', trim: '#fff0d8', pattern: 'sand' },
  skins: { low: { top: '#9ac0b4', side: '#4a7a88', under: '#284a62', trim: '#e8f8d8', pattern: 'sand' }, mid: { top: '#e8a898', side: '#a8506a', under: '#5e2c4c', trim: '#ffe0c8', pattern: 'scale' }, high: { top: '#f4dcb4', side: '#d8707c', under: '#843c60', trim: '#ffffff', pattern: 'sand' }, inlay: { top: '#fff2dc', pattern: 'bone' }, inlay2: { top: '#c86a86', pattern: 'scale' } },
  pieces: [
    D(24, 0, 39.5, 10, 9, { skin: 'low', hold: 'pillar' }),
    D(22, 0, 25, 20, 20, { skin: 'low', hold: 'pillar', thick: .8 }),
    P(5, [[12, 0, 25], [0, 1, 22], [0, 1.5, 9]], { skin: 'low' }),
    Q(0, -4, 13, 5, 1.5, 12, 0, 1.5 * PI, { look: 'stone', hold: 'pillar' }),
    R([-13, 12, -4], [-19, 12, -4], 5, { skin: 'mid' }),
    D(-29, 12, -4, 20, 20, { skin: 'mid', hold: 'pillar', thick: .8 }),
    P(5, [[-28, 12, -14], [-28, 15, -24], [-14, 18, -18], [0, 20.5, -17], [5, 22, -28], [11, 22, -28]], { look: 'stone' }),
    D(20, 22, -28, 18, 20, { skin: 'high', hold: 'pillar', thick: .8 }),
    D(36.5, 22, -28, 15, 16, { skin: 'high', hold: 'pillar' }),
    D(-41.5, 12, -2, 5, 6, { id: 'tide', skin: 'low', move: { to: [0, -8, 0], period: 9, hold: 2 } }),
    D(-41.5, 4, 6, 5, 10, { skin: 'low', hold: 'pillar' }),
    P(4, [[32, 0, 25], [39, -3, 25]], { skin: 'low' }), O(42, -3, 25, 3, { skin: 'mid', hold: 'pillar' }),
    { k: 'column', x: 0, z: -4, r: 5.8, y0: -10, y1: 27, hide: true },
    ...rug(22, 0, 25, 20, 20), ...rug(-29, 12, -4, 20, 20), ...rug(20, 22, -28, 18, 20), ...rug(36.5, 22, -28, 15, 16)
  ],
  castles: [],
  start: [24, 0, 39.5], exit: [36.5, 22, -28],
  checkpoints: [[24, 0, 37], [20, 0, 24], [0, 1, 22], [-29, 12, -4], [0, 20.5, -17], [16, 22, -28]],
  zones: [Z(22, 0, 26, 11, NORTH), Zm([12, 0, 25], [0, 1, 22], WEST), Zm([0, 1, 21], [0, 1.5, 11], NORTH, .8, 7), Z(0, 7, -4, 17, 'path', .86, 7.8, 8), Z(-29, 12, -4, 11, NORTH), Zm([-28, 12, -14], [-28, 15, -24], NORTH, .76, 7.2), Zm([-27, 15, -23], [-1, 20.5, -17], EAST, .82, 7.4), Zm([0, 20.5, -19], [5, 22, -28], NORTH, .8, 7), Z(20, 22, -28, 10, EAST), Z(36.5, 22, -28, 9, EAST, .72, 8)],
  marks: { conch: [0, 0, -4], grotto: [-41.5, 4, 9], pearl: [42, -3, 25] },
  terraces: [T('t1', 22, 0, 25, 20, 20), T('t2', -29, 12, -4, 20, 20), T('t3', 20, 22, -28, 18, 20)],
  gates: [G('g1', 12.4, 0, 25, 5, PI / 2, 't1'), G('g2', -28, 12, -13.6, 5, 0, 't2')],
  secrets: [[-41.5, 4, 9], [42, -3, 25]],
  route: [[24, 0, 39.5], [22, 0, 25], [12, 0, 25], [0, 1, 22], [0, 1.5, 9], [9.2, 2.8, 5.2], [13, 4.8, -4], [9.2, 6.7, -13.2], [0, 8.7, -17], [-9.2, 10.7, -13.2], [-13, 12, -4], [-19, 12, -4], [-29, 12, -4], [-28, 12, -14], [-28, 15, -24], [-14, 18, -18], [0, 20.5, -17], [5, 22, -28], [11, 22, -28], [20, 22, -28], [36.5, 22, -28]],
  cast: 'leviathan', hazard: ['tide', { color: '#6ae8ff', name: 'RIP TIDE', safe: 'Stand on the shells' }],
  arrive: { style: 'drop', name: 'The Whirlpool Barrel', prop: whirlBarrel },
  leave: {
    style: 'walk', name: 'The Deep Gate', hint: 'Swim down to the deep',
    prop(b, l) {                            // a shell arch over the last steps
      for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const t = i / 9 * PI / 2; b.box(3.6, Math.sin(t) * 6 + .4, e * Math.cos(t) * 4.2, 1.2 - i * .06, 1.3, 1.2 - i * .06, i % 2 ? '#f4d8c0' : '#e8949a', 'bone'); if (i % 2) l.box(2.9, Math.sin(t) * 6 + .4, e * Math.cos(t) * 4.2, .14, .34, .34, '#fff4f8'); }
      b.box(3.6, 6.6, 0, 1.1, 1.1, 1.6, '#e8949a', 'bone'); l.box(3, 6.6, 0, .2, .7, .7, '#fff4f8', 'plain', PI / 4, 0, 0);
    }
  },
  art: seaArt
};

/* ================= 5. shadow_roofs: rooftops over lamplit canals ================= */
// a house standing in the canal, its roof the floor above it
function house(a, x, z, top, w, d, floorY, wall, lit = .55, lip = .66) {
  const y1 = top - lip, y0 = floorY - 2, h = y1 - y0;
  if (h < 2) return;
  a.box(x, y0 + h / 2, z, w - .5, h, d - .5, wall, 'brick');
  a.box(x, y1 - .2, z, w - .15, .4, d - .15, '#c8a878', 'stone'); a.box(x, floorY + .5, z, w, 1, d, '#2a2434', 'stone');
  for (let y = y1 - 4.4; y > floorY + 3; y -= 4.4) a.box(x, y + 2.1, z, w - .3, .25, d - .3, '#8a6a70', 'stone');
  for (const [nx, nz, half, len] of [[0, 1, d / 2, w], [0, -1, d / 2, w], [1, 0, w / 2, d], [-1, 0, w / 2, d]]) {
    const n = Math.max(1, Math.floor((len - 1.5) / 3.4));
    for (let i = 0; i < n; i++) for (let y = y1 - 2.2; y > floorY + 2.2; y -= 4.4) {
      const u = (i - (n - 1) / 2) * 3.4, px = x + nx * (half - .2) + nz * u, pz = z + nz * (half - .2) + nx * u, on = a.R() < lit, yaw = nx ? PI / 2 : 0;
      a.box(px, y, pz, 1.5, 2.1, .2, '#3a2838', 'wood', 0, yaw, 0);
      (on ? a.glow : a.box)(px + nx * .08, y, pz + nz * .08, 1.1, 1.7, .12, on ? (a.R() < .8 ? '#ffc25a' : '#ff8a5a') : '#1c2244', ...(on ? [0, yaw, 0] : ['plain', 0, yaw, 0]));
      a.box(px + nx * .16, y, pz + nz * .16, .1, 1.7, .08, '#3a2838', 'wood', 0, yaw, 0);
      a.box(px + nx * .2, y - 1.15, pz + nz * .2, 1.8, .18, .4, '#c8a878', 'stone', 0, yaw, 0);
    }
  }
}
function chimney(a, x, z, y0, y1, w, smoke = 0) {
  a.box(x, (y0 + y1) / 2, z, w, y1 - y0, w, '#8a4438', 'brick'); a.box(x, y1 - .7, z, w * 1.18, .25, w * 1.18, '#c8a878', 'stone');
  a.box(x, y1 + .15, z, w * 1.3, .3, w * 1.3, '#a85a48', 'stone'); for (const e of [-1, 1]) a.box(x + e * w * .25, y1 + .6, z, w * .3, .6, w * .3, '#c8704a', 'brick');
  if (smoke) a.smoke(x, y1 + 1.2, z, ['#8a88a8', '#6a6888'], smoke);
}
function washing(a, p, q, sag = .5) {
  const cols = ['#e8ecf8', '#d8605a', '#6a9ad8', '#e8c870', '#a888d8', '#8ac8a8'];
  strand(a.box, p, q, sag, 8, '#c8b890', (x, y, z, i) => { const w = .8 + (i % 3) * .25, h = .9 + (i % 2) * .7; a.box(x, y - h / 2, z, w, h, .08, cols[i % 6], 'cloth', 0, Math.atan2(q[0] - p[0], q[2] - p[2]) + PI / 2, 0); });
}
function roofsArt(a) {
  const F = -12, brick = ['#7a3c40', '#5c3a58', '#6a4448', '#4c3c62'];
  house(a, -26, 39, 0, 10, 9, F, brick[1]); house(a, -24, 24.5, 0, 20, 20, F, brick[0]); house(a, 26, 4, 10, 20, 20, F, brick[2]); house(a, -22, -24, 20, 16, 16, F, brick[3]); house(a, 42, 4, 8, 4, 5, F, brick[1]);
  // the last roof stands on piers, so the low walk can pass underneath
  for (const [x, z] of [[-30.7, -14.7], [-30.7, 2.7], [-13.3, -14.7], [-13.3, 2.7]]) { a.box(x, 3.7, z, 2.2, 31.4, 2.2, brick[3], 'brick'); for (const y of [4, 12, 18.8]) a.box(x, y, z, 2.6, .4, 2.6, '#c8a878', 'stone'); a.glow(x, 14, z + 1.16, .7, 1.1, .1, '#ffc25a'); }
  for (const x of [-30.7, -13.3]) a.box(x, 18, -6, 1, 1.4, 15, brick[3], 'brick'); a.box(-22, 18, -14.7, 15, 1.4, 1, brick[3], 'brick');
  // chimneys stand beyond the roof edges
  for (const [x, z, y1, w, s] of [[-35.6, 18, 3.4, 1.8, .9], [-35.6, 31, 2.2, 1.4, 0], [-12, 33.6, 2.8, 1.6, .8], [37.6, -3, 13.6, 1.8, .9], [37.6, 12.6, 12.6, 1.4, 0], [-33.8, -13, 23.8, 1.8, .8], [-31.6, -29, 24, 1.8, .9], [-31.6, -18.6, 22.6, 1.3, 0], [-12.6, -30, 23, 1.5, .7]]) chimney(a, x, z, F, y1, w, s);
  // washing lines strung low between the houses
  washing(a, [-31, -2, 14.8], [-31, -3.4, 4], .6); washing(a, [-14, -1.6, 17], [-4, -3, 30], 1); washing(a, [16, 7, 13], [4, 2, 17], 1.2); washing(a, [-14, -4, 30], [12, -3, 30], 1.6); washing(a, [16, 6, -5], [4, 3.4, -10], 1); washing(a, [-31, -6, 36], [-34, -7, 45], .5);
  // the Lamplight Clock
  const tx = 5, tz = -32;
  a.box(tx, 9, tz, 9, 42, 9, '#6a3a50', 'brick'); a.box(tx, F + 1.4, tz, 11, 3, 11, '#3a2c44', 'stone');
  for (const y of [-2, 8, 18, 30]) a.box(tx, y, tz, 9.8, .6, 9.8, '#c8a878', 'stone');
  for (const e of [-1, 1]) for (const f of [-1, 1]) a.box(tx + e * 4.5, 10, tz + f * 4.5, .9, 40, .9, '#8a5a68', 'stone');
  for (const y of [3, 13]) for (const e of [-1, 1]) { a.box(tx + e * 2.2, y, tz + 4.6, 1.7, 4.4, .2, '#c8a878', 'stone'); a.glow(tx + e * 2.2, y, tz + 4.72, 1.1, 3.8, .1, '#ffb050'); a.box(tx + e * 2.2, y, tz + 4.82, .12, 3.8, .06, '#3a2838', 'wood'); }
  a.box(tx, 35, tz, 11.4, 10, 11.4, '#7a4458', 'brick'); a.box(tx, 30.2, tz, 12.2, .7, 12.2, '#e8c88a', 'stone'); a.box(tx, 40.2, tz, 12.4, .8, 12.4, '#e8c88a', 'stone');
  for (const [nx, nz] of [[0, 1], [1, 0], [-1, 0]]) {
    const f = at(a, tx + nx * 5.75, 35.2, tz + nz * 5.75, nx * PI / 2);
    f.glow(0, 0, 0, 7.4, 5.2, .15, '#fff0c0'); f.glow(0, 0, .002, 5.2, 7.4, .15, '#fff0c0'); f.glow(0, 0, .004, 6.4, 6.4, .14, '#fff0c0');
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; f.box(Math.sin(t) * 4, Math.cos(t) * 4, .1, 1.65, .55, .35, '#c8953a', 'metal', 0, 0, -t); if (i % 4 === 0) f.box(Math.sin(t) * 2.9, Math.cos(t) * 2.9, .2, .3, .8, .1, '#3a2838', 'metal', 0, 0, -t); }
    f.box(.0, 1.3, .3, .34, 3, .12, '#2a1c30', 'metal'); f.box(.85, .4, .34, .42, 2.2, .12, '#2a1c30', 'metal', 0, 0, -1.1); f.box(0, 0, .4, .8, .8, .15, '#c8953a', 'metal', 0, 0, PI / 4);
  }
  for (let s = 0; s < 8; s++) a.box(tx, 41.2 + s * 1.5, tz, 11 - s * 1.35, 1.55, 11 - s * 1.35, s % 2 ? '#2e3a6a' : '#384678', 'roof');
  a.box(tx, 54, tz, .3, 3, .3, '#c8953a', 'metal'); a.glow(tx, 56, tz, 1, 1, 1, '#ffe08a', .6, PI / 4, .6);
  for (const e of [-1, 1]) for (const f of [-1, 1]) { a.box(tx + e * 5.4, 42, tz + f * 5.4, 1.2, 3, 1.2, '#c8a878', 'stone'); a.box(tx + e * 5.4, 44.2, tz + f * 5.4, .7, 1.6, .7, '#384678', 'roof'); }
  // the biggest chimney of all, behind the last roof
  chimney(a, -22, -41, F, 33, 7.6, 2);
  for (const y of [6, 18, 28]) a.box(-22, y, -41, 8.4, .7, 8.4, '#c8a878', 'stone');
  a.glow(-22, 24, -37.15, 1.8, 2.6, .1, '#ff8a3a'); a.box(-22, 25.6, -37.1, 2.6, .5, .4, '#c8a878', 'stone');
  // the city beyond
  for (let i = 0; i < 34; i++) {
    const t = i / 34 * TAU, r = a.rr(58, 74), x = Math.sin(t) * r, z = Math.cos(t) * r, h = z > 24 ? a.rr(-8, -3) : a.rr(0, 17), w = a.rr(7, 11), f = at(a, x, 0, z, t);
    f.far(0, (h - 14) / 2, 0, w, h + 14, 7, ['#241c40', '#2c2048', '#1c1a38'][i % 3], 'brick');
    for (let s = 0; s < 3; s++) f.far(0, h + .5 + s, 0, w - s * w * .3, 1.05, 7.4 - s, '#1a1630', 'roof');
    for (let k = 0; k < 4; k++) f.glow(((k % 2) - .5) * w * .45, h - 2.2 - (k >> 1) * 3.4, -3.6, .9, 1.2, .1, (k + i) % 5 ? '#ffb050' : '#8ab0ff');
    if (i % 4 === 0) f.far(w * .3, h + 4, 0, 1.4, 5, 1.4, '#3a2038', 'brick');
  }
  // a huge moon
  const moon = at(a, -34, 40, -88, 0);
  moon.glow(0, 0, 0, 19, 12, 1, '#e8ecff'); moon.glow(0, 0, -.1, 12, 19, 1, '#e8ecff'); moon.glow(0, 0, .02, 16, 16, 1, '#e8ecff');
  for (const [x, y, s] of [[-4, 3, 3.4], [3, -2, 2.6], [1, 5, 1.8], [-2, -5, 2]]) moon.glow(x, y, .6, s, s, .2, '#c0c8f0');
  // canal lamps
  for (const [x, z] of [[-10, 36], [8, 38], [28, 30], [40, 18], [-40, 6], [-6, 4], [-38, 40], [18, -12], [36, -16], [-4, -20]]) { if (x === -4) continue; a.box(x, F + 2.4, z, .35, 4.8, .35, '#2a2438', 'metal'); a.box(x, F + 5.3, z, 1.1, .18, 1.1, '#2a2438', 'metal'); a.glow(x, F + 4.8, z, .7, .8, .7, '#ffc25a'); a.glow(x, F + .12, z, 2.2, .1, 2.2, '#c8803a', 0, PI / 4, 0); }
  // the ghost train crosses a far viaduct
  for (let x = -56; x <= 56; x += 14) a.far(x, -5, -66, 2.4, 16, 3.4, '#3a3458', 'brick');
  a.far(0, 3.4, -66, 118, 1.2, 4.4, '#4a4068', 'brick');
  const train = a.group(0, 5, -66, (b, l) => { for (let i = 0; i < 4; i++) { const x = -i * 6; b.box(x, .8, 0, 5.4, 2.4, 2.6, '#2c3a5c', 'metal'); b.box(x, 2.2, 0, 5, .4, 2.8, '#1c2440', 'metal'); for (const k of [-1.6, 0, 1.6]) l.box(x + k, 1, 1.34, .9, 1, .06, '#a8c8ff'); } l.box(2.9, .8, 0, .2, .8, .8, '#fff8d8'); b.box(1.6, 2.9, 0, .8, 1.2, .8, '#1c2440', 'metal'); });
  a.anim((dt, t) => { train.position.x = ((t * 7 + 40) % 150) - 70; });
  a.sparkle(0, 6, 16, 18, ['#ffd27a', '#ff9a5a'], 1.5, .25);
  piers(a, roofs, '#5a3c44', 'wood', 8);
  wayfire(a, roofs);
}
const roofs = {
  name: 'The Lamplit Roofs', line: 'Quietly now. The city has ears, and chimneys.',
  theme: { sky: ['#08081e', '#453a72'], fog: [38, 125], sun: '#b8c4ff', light: [.56, .54, .76], air: ['#ffd27a'], abyss: { type: 'water', colors: ['#0a1428', '#152c48', '#ffb85a'] } },
  floorY: -12, palette: { top: '#565a88', side: '#6e3a44', under: '#32202e', trim: '#d8b478', pattern: 'roof' },
  skins: { plank: { top: '#8a6a58', side: '#5a3a38', under: '#32201e', trim: '#d8b478', pattern: 'wood' }, teal: { top: '#3e6c7a', side: '#4a3458', under: '#281c34', trim: '#e8c88a', pattern: 'roof' }, plum: { top: '#705082', side: '#6e3a44', under: '#32202e', trim: '#ffd890', pattern: 'roof' }, lead: { top: '#66709a', side: '#3e3c5c', under: '#232238', trim: '#ffe0a0', pattern: 'roof' }, inlay: { top: '#c8a86c', pattern: 'metal' }, inlay2: { top: '#343a64', pattern: 'roof' } },
  pieces: [
    D(-26, 0, 39, 10, 9, { skin: 'teal', hold: 'none' }),
    D(-24, 0, 24.5, 20, 20, { skin: 'teal', hold: 'none', thick: .8 }),
    P(5, [[-14, 0, 24.5], [0, 4, 24.5], [0, 8, 7], [16, 10, 7]], { look: 'stairs', skin: 'plank', hold: 'none' }),
    D(26, 10, 4, 20, 20, { skin: 'plum', hold: 'none', thick: .8 }),
    P(5, [[26, 10, -6], [26, 14, -18], [10, 17, -18], [-4, 19, -6], [-12, 20, -6]], { look: 'plank', skin: 'plank', hold: 'none' }),
    D(-22, 20, -6, 20, 20, { skin: 'lead', hold: 'none', thick: .8 }),
    D(-22, 20, -24, 16, 16, { skin: 'lead', hold: 'none' }),
    P(4, [[-24, 0, 14.5], [-24, 0, -6]], { look: 'plank', skin: 'plank', hold: 'none' }), O(-24, 0, -10, 4, { skin: 'plank', hold: 'pillar' }),
    R([36, 10, 4], [40, 8, 4], 4, { look: 'plank', skin: 'plank' }), D(42, 8, 4, 4, 5, { skin: 'teal', hold: 'none' }),
    ...landings([[0, 4, 24.5], [0, 8, 7]], 'plank'),
    ...rug(-24, 0, 24.5, 20, 20), ...rug(26, 10, 4, 20, 20), ...rug(-22, 20, -6, 20, 20), ...rug(-22, 20, -24, 16, 16)
  ],
  castles: [],
  start: [-26, 0, 39], exit: [-22, 20, -24],
  checkpoints: [[-26, 0, 37], [-22, 0, 24], [0, 4, 24.5], [26, 10, 4], [10, 17, -18], [-20, 20, -6]],
  zones: [Z(-24, 0, 25, 11, NORTH), Zm([-14, 0, 24.5], [0, 4, 24.5], EAST, .82, 7), Zm([0, 4, 22], [0, 8, 9], NORTH, .76, 7.4), Zm([2, 8, 7], [16, 10, 7], EAST), Z(26, 10, 4, 11, NORTH), Zm([26, 10, -6], [26, 14, -18], NORTH, .74, 7.2), Zm([26, 14, -18], [10, 17, -18], WEST, .82, 7.6), Zm([10, 17, -18], [-12, 20, -6], WEST, .84, 7.6), Z(-22, 20, -6, 10, NORTH), Z(-22, 20, -24, 9, NORTH, .68, 8)],
  marks: { clock: [5, 0, -32], cellar: [-24, 0, -10], loft: [42, 8, 4] },
  terraces: [T('t1', -24, 0, 24.5, 20, 20), T('t2', 26, 10, 4, 20, 20), T('t3', -22, 20, -6, 20, 20)],
  gates: [G('g1', -14.4, 0, 24.5, 5, PI / 2, 't1'), G('g2', 26, 10, -5.6, 5, 0, 't2')],
  secrets: [[-24, 0, -10], [42, 8, 4]],
  route: [[-26, 0, 39], [-24, 0, 24.5], [-14, 0, 24.5], [0, 4, 24.5], [0, 8, 7], [16, 10, 7], [26, 10, 4], [26, 10, -6], [26, 14, -18], [10, 17, -18], [-4, 19, -6], [-12, 20, -6], [-22, 20, -6], [-22, 20, -24]],
  cast: 'railway', hazard: ['sweep', { color: '#a8c8ff', name: 'THE GHOST TRAIN', look: 'train' }],
  arrive: { style: 'walk', name: 'On tiptoe', prop: null },
  leave: { style: 'drop', name: 'The Biggest Chimney', hint: 'Down the chimney', prop: chimneyPot },
  art: roofsArt
};

/* ================= 6. shadow_locks: brick galleries on rising water ================= */
function locksArt(a) {
  const F = -10, brick = ['#7e4844', '#6c3c44', '#8e5648'];
  // the drowned bell tower in the middle of the basin
  const tx = -2, tz = -12;
  for (const e of [-1, 1]) for (const f of [-1, 1]) { a.box(tx + e * 3.2, 9, tz + f * 3.2, 1.7, 42, 1.7, brick[0], 'brick'); for (const y of [-4, 6, 16, 23]) a.box(tx + e * 3.2, y, tz + f * 3.2, 2.1, .5, 2.1, '#c8a878', 'stone'); }
  a.box(tx, F + 1.6, tz, 9, 3.4, 9, '#2c3a3a', 'stone');
  for (const y of [6, 16]) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const f = at(a, tx + nx * 3.2, y, tz + nz * 3.2, nx ? PI / 2 : 0); for (const e of [-1, 1]) { f.box(e * 1.9, -.9, 0, 1.8, .9, 1.1, brick[1], 'brick', 0, 0, e * .5); f.box(e * .75, -.2, 0, 1.6, .8, 1.1, brick[2], 'brick', 0, 0, e * .24); } f.box(0, 0, 0, .9, 1, 1.2, '#c8a878', 'stone'); f.box(0, .8, 0, 6.6, .6, .9, brick[1], 'brick'); }
  a.box(tx, 30.6, tz, 9.6, 1.4, 9.6, '#c8a878', 'stone'); for (let s = 0; s < 6; s++) a.box(tx, 31.8 + s * 1.4, tz, 8.6 - s * 1.35, 1.45, 8.6 - s * 1.35, s % 2 ? '#2a5a58' : '#346a66', 'roof');
  a.box(tx, 41, tz, .3, 2.4, .3, '#c8a878', 'metal'); a.box(tx, 41.4, tz, 1.6, .3, .3, '#c8a878', 'metal');
  for (const e of [-1, 1]) a.box(tx + e * 3.2, 27, tz, 1, .9, 6.4, '#4a3024', 'wood');
  a.box(tx, 27.4, tz, 7.4, .7, .9, '#4a3024', 'wood');
  const bell = a.group(tx, 27, tz, (b, l) => { b.box(0, -.7, 0, .8, 1, .8, '#6a4a28', 'metal'); [[2.2, 1.2, -1.7], [2.8, 1.4, -2.9], [3.3, 1.2, -4.1], [4.2, .8, -5], [5, .5, -5.6]].forEach(([w, h, y], i) => { const c = i % 2 ? '#c89048' : '#b07c3c'; b.box(0, y, 0, w, h, w * .72, c, 'metal'); b.box(0, y - .004, 0, w * .72, h, w, c, 'metal'); b.box(0, y - .008, 0, w * .76, h, w * .76, c, 'metal', 0, PI / 4, 0); }); b.box(0, -6.3, 0, .8, 1, .8, '#3a2c20', 'metal'); l.box(0, -4.1, 1.72, 1.6, .24, .1, '#ffe08a'); for (const e of [-1, 1]) l.box(e * .6, -3, 1.46, .5, .3, .1, '#8affe8'); });
  a.anim((dt, t) => { bell.rotation.z = Math.sin(t * 1.15) * .22; });
  // lock guides beside the two lifts
  for (const [x, z, y] of [[-9.6, -3.2, 12], [-3.4, -3.2, 12], [-9.6, 5.2, 12], [-3.4, 5.2, 12], [-2.6, -34.2, 25], [3.6, -34.2, 25], [-2.6, -25.8, 25], [3.6, -25.8, 25]]) { a.box(x, (y + F - 2) / 2, z, .45, y - F + 2, .45, '#3a4a44', 'metal'); a.box(x, y + .2, z, .8, .4, .8, '#d8b070', 'metal'); a.glow(x, y + .65, z, .35, .45, .35, '#ffc25a'); }
  // the vault walls and their arches
  for (let i = 0; i < 26; i++) {
    const t = i / 26 * TAU, r = 55, x = Math.sin(t) * r, z = Math.cos(t) * r - 3, north = -Math.cos(t), h = north > -.35 ? 24 + north * 9 : 0, f = at(a, x, 0, z, t);
    if (!h) { f.far(0, -8, 0, 13.6, 7, 5, brick[i % 3], 'brick'); f.far(0, -4.3, 0, 13.8, .6, 5.6, '#8a7a68', 'stone'); continue; }
    f.far(-4.9, (h - 12) / 2, 0, 3.6, h + 12, 5, brick[i % 3], 'brick'); f.far(4.9, (h - 12) / 2, 0, 3.6, h + 12, 5, brick[(i + 1) % 3], 'brick');
    f.far(0, (h * .55 - 12) / 2, 1.2, 6.4, h * .55 + 12, 2.6, '#2e4444', 'brick');
    f.far(0, h - 2.4, 0, 6.4, 4.8, 5, brick[(i + 2) % 3], 'brick'); for (const e of [-1, 1]) f.far(e * 2.3, h - 5.4, -.2, 3, 1.6, 4.4, '#8a6a58', 'stone', 0, 0, -e * .6); f.far(0, h - 4.8, -.3, 2.2, 1.2, 4.6, '#c8a878', 'stone');
    f.far(0, h + .5, 0, 13.6, 1.2, 5.8, '#8a7a68', 'stone'); f.far(-4.9, h * .5, -2.8, 4.2, .7, .8, '#8a7a68', 'stone'); f.far(4.9, h * .5, -2.8, 4.2, .7, .8, '#8a7a68', 'stone');
    if (i % 2 === 0) { f.glow(0, h * .55 + 3.2, .4, 3.8, 5.4, .2, '#2a8a9a'); f.glow(0, h * .55 + 3.6, .25, 1.4, 3.4, .1, '#e8b850'); f.glow(0, h * .55 + 2.2, .2, 3.8, .2, .1, '#14242a'); f.glow(0, h * .55 + 3.2, .2, .2, 5.4, .1, '#14242a'); }
    else { f.far(0, 3.4, -.6, 3, 2.6, 2, '#8a7a68', 'stone'); for (let k = 0; k < 2; k++) f.glow(-.55 + k * 1.1, 3.3, -1.66, .8, 1.5, .1, '#0a1618'); f.glow(0, -4.4, -1.2, 1.6, 13, .3, '#6ac8b0'); f.glow(0, -10, -2.2, 3.4, .7, 2.4, '#d8fff4'); a.smoke(x * .93, F + .8, (z + 3) * .93 - 3, ['#c8fff0', '#7ac0b0'], .45); }
    f.glow(-4.9, h * .5 - 1.5, -2.9, .7, 1, .4, '#ffc25a');
  }
  // lock gates standing in the water
  const gate = (x, z, yaw, h) => { const f = at(a, x, 0, z, yaw); for (const e of [-1, 1]) { f.box(e * 3.4, (h + F - 2) / 2, 0, 1.4, h - F + 2, 1.6, brick[2], 'brick'); f.box(e * 3.4, h + .3, 0, 1.8, .5, 2, '#c8a878', 'stone'); f.glow(e * 3.4, h + 1, 0, .5, .7, .5, '#ffc25a'); for (let i = 0; i < 3; i++) f.box(e * (.3 + i * 1), (h - 1 + F) / 2, e * 0 + Math.abs(i - 2) * .3, 1.02, h - 1 - F, .5, i % 2 ? '#4a3428' : '#5c4030', 'wood'); } for (const y of [F + 2, h - 2]) f.box(0, y, .5, 5.6, .5, .5, '#3a4a44', 'metal'); };
  gate(-40, -3, .9, 1); gate(34, 26, -.7, 2); gate(10, 38, .2, -2); gate(36, -28, .8, 6);
  a.box(-37, -1, -28, 4, 18, 4, brick[0], 'brick'); a.box(-37, 8.3, -28, 4.6, .6, 4.6, '#c8a878', 'stone');
  const sluice = a.group(-37, 6, -25.6, (b, l) => { for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.box(Math.cos(t) * 3, Math.sin(t) * 3, 0, 1.3, .45, .45, '#d8a848', 'metal', 0, 0, t + PI / 2); } for (let i = 0; i < 4; i++) b.box(0, 0, 0, 6.4, .34, .3, '#c8953a', 'metal', 0, 0, i * PI / 4); b.box(0, 0, .25, 1, 1, .4, '#8a6a30', 'metal', 0, 0, .6); });
  a.anim((dt, t) => { sluice.rotation.z = Math.sin(t * .35) * 2; });
  // green lamps afloat
  for (const [x, z] of [[-40, 18], [-10, 32], [6, 20], [32, -14], [18, 30], [-38, 38], [10, -40], [32, 14]]) { a.box(x, F + .2, z, 1.6, .4, 1.6, '#3a2c24', 'wood'); a.glow(x, F + .9, z, .55, .9, .55, '#8affc8'); a.box(x, F + 1.45, z, .8, .14, .8, '#3a4a44', 'metal'); }
  a.sparkle(tx, 20, tz, 10, ['#ffe08a', '#8affe8'], 1.5, .3); a.sparkle(-8, -6, 14, 20, ['#c8fff0'], 2, .5);
  a.drip(-6, 24, -15, '#8ad8c8'); a.drip(2, 24, -9, '#8ad8c8');
  piers(a, locks, '#4a2a2c', 'brick', 8);
  wayfire(a, locks);
}
const locks = {
  name: 'The Lantern Locks', line: 'The water goes up. Sometimes it takes you with it.',
  theme: { sky: ['#061216', '#2e6460'], fog: [38, 118], sun: '#d8ffe8', light: [.56, .66, .62], air: ['#8affc8', '#ffd27a'], abyss: { type: 'water', colors: ['#04201e', '#0e3e38', '#7ae0b8'] } },
  floorY: -10, palette: { top: '#a8644e', side: '#6e3a34', under: '#3a2228', trim: '#d8b070', pattern: 'brick' },
  skins: { moss: { top: '#647c70', side: '#4a3438', under: '#2a1e24', trim: '#c8b880', pattern: 'stone' }, amber: { top: '#b88656', side: '#6e3a34', under: '#3a2228', trim: '#ffd890', pattern: 'brick' }, lift: { top: '#8a6648', side: '#4a5a54', under: '#2a3432', trim: '#e8c070', pattern: 'wood' }, inlay: { top: '#d8b474', pattern: 'metal' }, inlay2: { top: '#35524e', pattern: 'stone' } },
  pieces: [
    D(-26, 6, 39, 10, 9, { skin: 'moss', hold: 'pillar' }),
    D(-24, 6, 24.5, 20, 20, { skin: 'moss', hold: 'pillar', thick: .8 }),
    P(5, [[-24, 6, 14.5], [-24, 1, 1], [-10, 1, 1]], { look: 'stairs' }),
    D(-6.5, 1, 1, 7, 7, { id: 'lock1', skin: 'lift', move: { to: [0, 6, 0], period: 9, hold: 2 } }),
    R([-3, 7, 1], [6, 10, 1], 5, { look: 'stairs' }),
    D(16, 10, -2, 20, 20, { skin: 'moss', hold: 'pillar', thick: .8 }),
    P(5, [[16, 10, -12], [16, 14, -30], [4, 16, -30]], { look: 'stairs' }),
    D(.5, 16, -30, 7, 7, { id: 'lock2', skin: 'lift', move: { to: [0, 4, 0], period: 8, hold: 2, phase: 3 } }),
    R([-3, 20, -30], [-12, 22, -30], 5, { look: 'stairs' }),
    D(-22, 22, -30, 20, 20, { skin: 'amber', hold: 'pillar', thick: .8 }),
    D(-22, 22, -12, 16, 16, { skin: 'amber', hold: 'pillar' }),
    P(4, [[-24, 1, -2], [-24, 1, -14]], { look: 'stone', skin: 'moss', hold: 'pillar' }), O(-24, 1, -17, 4, { skin: 'moss', hold: 'pillar' }),
    R([26, 10, -2], [34, 12, -2], 4, { look: 'stairs' }), D(37, 12, -2, 6, 6, { skin: 'amber', hold: 'pillar' }),
    ...landings([[-24, 1, 1], [16, 14, -30]]),
    ...rug(-24, 6, 24.5, 20, 20), ...rug(16, 10, -2, 20, 20), ...rug(-22, 22, -30, 20, 20), ...rug(-22, 22, -12, 16, 16)
  ],
  castles: [],
  start: [-26, 6, 39], exit: [-22, 22, -12],
  checkpoints: [[-26, 6, 37], [-22, 6, 24], [-24, 1, 1], [16, 10, -2], [4, 16, -30], [-20, 22, -30]],
  zones: [Z(-24, 6, 25, 11, NORTH), Zm([-24, 6, 14.5], [-24, 1, 3], NORTH, .92, 7.4), Z(-13, 1, 1, 10, EAST, .82, 8), Z(-6, 4, 1, 4, EAST, .8, 8, 5), Zm([-3, 7, 1], [6, 10, 1], EAST), Z(16, 10, -2, 11, NORTH), Zm([16, 10, -12], [16, 14, -30], NORTH, .76, 7.4), Zm([16, 14, -30], [4, 16, -30], WEST), Z(.5, 18, -30, 5, WEST, .8, 8, 4), Zm([-3, 20, -30], [-12, 22, -30], WEST), Z(-22, 22, -30, 9, SOUTH), Z(-22, 22, -13, 9, SOUTH, .72, 8)],
  marks: { bell: [-2, 0, -12], cellar: [-24, 1, -17], box: [37, 12, -2] },
  terraces: [T('t1', -24, 6, 24.5, 20, 20), T('t2', 16, 10, -2, 20, 20), T('t3', -22, 22, -30, 20, 20)],
  gates: [G('g1', -24, 6, 14.9, 5, 0, 't1'), G('g2', 16, 10, -11.6, 5, 0, 't2')],
  secrets: [[-24, 1, -17], [37, 12, -2]],
  route: [[-26, 6, 39], [-24, 6, 24.5], [-24, 6, 14.5], [-24, 1, 1], [-10, 1, 1], { ride: [[-6.5, 1, 1], [-3, 7, 1]], id: 'lock1' }, [6, 10, 1], [16, 10, -2], [16, 10, -12], [16, 14, -30], [4, 16, -30], { ride: [[.5, 16, -30], [-3, 20, -30]], id: 'lock2' }, [-12, 22, -30], [-22, 22, -30], [-22, 22, -12]],
  cast: 'cathedral', hazard: ['rings', { color: '#ffd27a', name: 'THE TOLL' }],
  arrive: { style: 'drop', name: 'The Biggest Chimney', prop: chimneyPot },
  leave: { style: 'sail', name: 'The Laundry Barge', hint: 'Board the laundry barge', prop: laundryBarge },
  art: locksArt
};

/* ================= 7. shadow_gala: the ballroom ================= */
function column(a, x, z, y0, y1, r) {
  octa(a.box, x, z, y0, y1, r, '#d8ccc0', 'stone');
  for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.box(x + Math.sin(t) * r, (y0 + y1) / 2, z + Math.cos(t) * r, r * .22, y1 - y0 - 2, r * .22, '#f0e8dc', 'stone', 0, t, 0); }
  for (const [y, w, h] of [[y1 - .2, 3.1, .4], [y1 - .65, 2.5, .5], [y1 - 1.15, 2.2, .25]]) a.box(x, y, z, r * w, h, r * w, '#e8c05a', 'metal');
}
function mask(a, x, y, z, yaw, gown) {
  const f = at(a, x, y, z, yaw);
  f.box(0, .5, 0, 1.3, 1, 1.3, gown, 'cloth'); f.box(0, 1.2, 0, .9, .6, .9, gown, 'cloth'); f.box(0, 1.8, 0, .7, .7, .55, gown, 'cloth');
  f.box(0, 2.45, 0, .55, .6, .5, '#f4ecec', 'bone'); f.box(0, 2.55, .28, .66, .24, .08, '#e8c05a', 'metal'); for (const e of [-1, 1]) f.glow(e * .15, 2.56, .34, .12, .09, .03, '#2a1438'); f.box(0, 2.95, -.05, .7, .45, .6, '#2a1c30', 'fur'); f.box(.2, 3.4, 0, .14, .6, .3, '#d8b0ff', 'cloth', 0, 0, -.4);
  f.box(-.6, 2, .2, .2, .9, .2, gown, 'cloth', -.5, 0, .4); f.box(.62, 2.2, .15, .2, .9, .2, gown, 'cloth', -.3, 0, -.9);
}
function galaArt(a) {
  const F = -12, cx = 0, cz = -6;
  // the great chandelier in the stairwell
  const chand = a.group(cx, 14, cz, (b, l) => {
    b.box(0, 1, 0, .7, 11, .7, '#e8c05a', 'metal'); b.box(0, -5, 0, 1.4, 1.4, 1.4, '#e8c05a', 'metal', .6, PI / 4, .6); l.box(0, -6.6, 0, .7, 1.6, .7, '#e0d0ff', 'plain', 0, PI / 4, 0);
    for (const [r, y, n] of [[7.4, -2.6, 16], [5, 1, 12], [2.8, 4.4, 8]]) {
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU, u = (i + .5) / n * TAU, x = Math.sin(t) * r, z = Math.cos(t) * r;
        b.box(Math.sin(u) * r * .99, y, Math.cos(u) * r * .99, r * TAU / n + .1, .24, .3, '#e8c05a', 'metal', 0, u, 0);
        b.box(x, y + .42, z, .2, .7, .2, '#f4ecd8', 'bone'); b.box(x, y + .1, z, .55, .12, .55, '#c8953a', 'metal'); l.box(x, y + .98, z, .26, .42, .26, i % 2 ? '#ffd27a' : '#fff0c0', 'plain', 0, PI / 4, 0);
        l.box(Math.sin(u) * r, y - .55, Math.cos(u) * r, .2, .5, .2, '#d8c8ff', 'plain', 0, u, 0); l.box(Math.sin(u) * r, y - 1.1, Math.cos(u) * r, .3, .34, .3, '#ffffff', 'plain', 0, u + .7, 0);
        if (i % 2 === 0) b.box(x / 2, y + 1.3, z / 2, .16, .16, Math.hypot(r, 2.6), '#c8953a', 'metal', Math.atan2(2.6, r), t, 0);
      }
    }
  });
  a.anim((dt, t) => { chand.rotation.y = t * .07; chand.position.x = cx + Math.sin(t * .6) * .12; });
  for (let y = 20.5, i = 0; y < 43; y += 1, i++) a.box(cx, y, cz, i % 2 ? .24 : .7, 1.1, i % 2 ? .7 : .24, '#c8953a', 'metal');
  for (let i = 0; i < 20; i++) { const t = i / 20 * TAU; a.box(cx + Math.sin(t) * 4.6, 43.6, cz + Math.cos(t) * 4.6, 1.6, .9, 1, '#e8c05a', 'metal', 0, t, 0); if (i % 2) a.glow(cx + Math.sin(t) * 3.2, 43.5, cz + Math.cos(t) * 3.2, .8, .3, .8, '#d8b8ff'); }
  a.box(cx, 44.4, cz, 7, .8, 7, '#4a2a5a', 'cloth'); a.box(cx, 44.4, cz, 7, .78, 7, '#4a2a5a', 'cloth', 0, PI / 4, 0);
  a.sparkle(cx, 12, cz, 7, ['#ffffff', '#d8c8ff', '#ffd27a'], 4, -.5);
  // the lower ballroom, seen down the stairwell, where the waltz never stops
  for (let i = -5; i <= 4; i++) for (let j = -5; j <= 4; j++) { const x = i * 2 + 1, z = j * 2 + 1; if (Math.hypot(x, z) > 10.2) continue; a.box(cx + x, -9.4, cz + z, 2, .6, 2, (i + j) & 1 ? '#d8c8b8' : '#4a2a52', 'stone'); }
  for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; a.box(cx + Math.sin(t) * 10.6, -9.3, cz + Math.cos(t) * 10.6, 2.45, .9, .7, '#e8c05a', 'metal', 0, t, 0); }
  octa(a.box, cx, cz, F - 2, -9.6, 7, '#3a2448', 'stone');
  const waltz = [0, 1].map(j => a.group(cx, -9.1, cz, (b, l) => {
    const gowns = j ? ['#8a2a5a', '#2a6a7a'] : ['#d8a040', '#5a3a9a', '#c84a5a'];
    gowns.forEach((c, i) => { const t = i / gowns.length * TAU, r = j ? 3.6 : 7.4, x = Math.sin(t) * r, z = Math.cos(t) * r; b.box(x - .4, .55, z, 1.2, 1.1, 1.2, c, 'cloth'); b.box(x - .4, 1.4, z, .65, .7, .5, c, 'cloth'); b.box(x - .4, 2.05, z, .5, .5, .45, '#f4ecec', 'bone'); l.box(x - .4, 2.1, z + .25, .5, .14, .04, '#ffd27a'); b.box(x + .5, .8, z, .5, 1.6, .5, '#1c1428', 'cloth'); b.box(x + .5, 1.95, z, .5, .5, .45, '#f4ecec', 'bone'); b.box(x + .5, 2.35, z, .6, .4, .55, '#1c1428', 'cloth'); b.box(x + .05, 1.5, z + .3, 1, .18, .18, '#1c1428', 'cloth'); });
  }));
  a.anim((dt, t) => waltz.forEach((g, j) => { g.rotation.y = t * (j ? -.55 : .3); g.position.y = -9.1 + Math.abs(Math.sin(t * 2.4 + j)) * .12; }));
  // the hall: windows, mirrors, curtains
  const bay = (x, z, yaw, i) => {
    const f = at(a, x, 0, z, yaw);
    f.far(0, 10, 0, 12.2, 46, 2, '#3a2250', 'cloth'); f.far(-6, 10, 1.2, 1.8, 46, 1.4, '#c8bcb4', 'stone'); f.far(-6, 32.6, 1.3, 2.8, 1.4, 2, '#e8c05a', 'metal'); f.far(-6, -7, 1.3, 2.8, 2, 2, '#e8c05a', 'metal');
    f.far(0, 33.6, 1, 12.4, 1.6, 2.4, '#c8bcb4', 'stone'); f.far(0, -8, 1.3, 12.4, .8, 2, '#e8c05a', 'metal');
    if (i % 2) {                       // a moonlit window
      f.glow(0, 13, 1.1, 5.4, 17, .2, '#6a7ad0'); f.glow(0, 22, 1.12, 4.4, 2, .2, '#7a8ae0'); f.glow(0, 23.6, 1.14, 2.8, 1.4, .2, '#8a9ae8');
      for (const k of [-1.35, 0, 1.35]) f.glow(k, 13.5, 1.24, .18, 18, .1, '#2a1c48'); for (let y = 7; y < 22; y += 3.6) f.glow(0, y, 1.24, 5.4, .18, .1, '#2a1c48');
      f.far(0, 4, 1.6, 6.6, .9, 1.4, '#e8c05a', 'metal');
    } else {                           // a gilt mirror
      f.far(0, 13.5, 1.1, 6, 15, .5, '#e8c05a', 'metal'); f.glow(0, 13.5, 1.4, 4.8, 13.6, .1, '#5a5a9a'); f.glow(-.8, 15.4, 1.48, .5, 9, .06, '#b8b8f0', 0, 0, -.5); f.glow(1, 11, 1.48, .3, 5, .06, '#b8b8f0', 0, 0, -.5);
      f.far(0, 22, 1.4, 3, 1.8, .6, '#e8c05a', 'metal', 0, 0, PI / 4); f.glow(0, 22, 1.76, .8, .8, .1, '#ff6a9a', 0, 0, PI / 4);
    }
    for (const e of [-1, 1]) { f.far(e * 3.9, 15, 1.9, 2, 24, .8, '#8a2444', 'cloth'); f.far(e * 4.9, 15, 2.1, 1, 23.6, .8, '#6a1a38', 'cloth'); f.far(e * 3.6, 8.4, 2.4, 2.8, .6, .7, '#e8c05a', 'metal'); }
    f.far(0, 27, 2, 10, 2.4, .9, '#8a2444', 'cloth'); for (let k = -4; k <= 4; k++) f.far(k * 1.1, 25.6 - (k % 2 ? .4 : 0), 2.3, .8, .7, .4, '#e8c05a', 'cloth');
  };
  for (let i = -4; i <= 4; i++) bay(i * 12, -53, 0, i + 4);
  for (let i = 0; i < 5; i++) { bay(-53, -41 + i * 12, PI / 2, i); bay(53, -41 + i * 12, -PI / 2, i + 1); }
  // marble columns under the stairs and galleries
  for (const [x, z, h] of [[-21, -8, 12], [21, 12, 9], [-20, 10, 9], [-22, -24, 14], [20, -22, 14], [-24, 40, 3]]) { column(a, x, z, F - 2, h, 1.2); a.glow(x, h + .7, z, .7, 1, .7, '#ffd27a'); a.box(x, h + .1, z, 1.6, .25, 1.6, '#c8953a', 'metal'); }
  // masked guests on plinths
  const plinth = (x, z, y, yaw, c) => { a.box(x, (y - 1 + F - 2) / 2, z, 2.2, y - 1 - F + 2, 2.2, '#c8bcb4', 'stone'); a.box(x, y - .9, z, 2.8, .4, 2.8, '#e8c05a', 'metal'); mask(a, x, y - .7, z, yaw, c); };
  plinth(-15.4, 19, 0, PI / 2, '#8a2a5a'); plinth(-15.4, 30, 0, PI / 2, '#2a6a7a'); plinth(15.4, 31, 0, -PI / 2, '#d8a040'); plinth(-15.6, -28, 10, PI / 2, '#5a3a9a'); plinth(-15.6, -40, 10, PI / 2, '#c84a5a'); plinth(43.4, 2, 20, -PI / 2, '#2a6a7a'); plinth(43.4, 16, 20, -PI / 2, '#8a2a5a');
  // a gilt doorway stands beyond the way out
  for (const e of [-1, 1]) { column(a, 30 + e * 7, 31, F - 2, 28, 1.1); a.box(30 + e * 4.6, 24.5, 31.3, 3, 8, .5, '#8a2444', 'cloth', 0, 0, -e * .22); a.box(30 + e * 3.9, 21.4, 31.3, 1.4, .5, .8, '#e8c05a', 'metal'); }
  for (let i = 0; i <= 10; i++) { const t = i / 10 * PI; a.box(30 - Math.cos(t) * 7, 28 + Math.sin(t) * 3.6, 31, 2.5, 1.1, 1.2, i % 2 ? '#e8c05a' : '#d8ccc0', 'stone', 0, 0, Math.atan2(Math.cos(t) * 3.6, Math.sin(t) * 7)); }
  a.glow(30, 32.6, 30.4, 1.6, 1.6, .2, '#d8b0ff', 0, 0, PI / 4); a.glow(30, 32.6, 30.3, .7, .7, .1, '#ffffff', 0, 0, PI / 4);
  // candelabra to the south of the entrance
  for (const e of [-1, 1]) for (const z of [36.4, 43]) { a.box(e * 6.6, -4, z, .5, 12, .5, '#c8953a', 'metal'); a.box(e * 6.6, 2.1, z, 2, .25, .3, '#e8c05a', 'metal'); for (const k of [-.8, 0, .8]) { a.box(e * 6.6 + k, 2.55 + (k ? 0 : .3), z, .2, .7, .2, '#f4ecd8', 'bone'); a.glow(e * 6.6 + k, 3.05 + (k ? 0 : .3), z, .18, .34, .18, '#ffc25a', 0, PI / 4, 0); if (!k && z < 40) a.fire(e * 6.6, 3.2, z, ['#ffb347', '#ffe08a'], .35); } }
  piers(a, gala, '#b8aaa0', 'stone', 9, (x, y, z) => Math.hypot(x - cx, z - cz) < 18);
  wayfire(a, gala);
}
// a chequered floor made of flush tiles
function chequer(x, y, z, w, d, n, m, a, b) {
  const list = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) list.push(D(x - w / 2 + (i + .5) * w / n, y, z - d / 2 + (j + .5) * d / m, w / n, d / m, { skin: (i + j) % 2 ? a : b, hold: 'none', thick: .8 }));
  return list;
}
const gala = {
  name: 'The Masquerade', line: 'Dance if asked. Do not remove your shadow.',
  theme: { sky: ['#0e0620', '#4a2660'], fog: [42, 135], sun: '#e8d8ff', light: [.7, .62, .74], air: ['#ffd27a', '#d8b8ff'], abyss: { type: 'water', colors: ['#120820', '#261642', '#c8b0ff'] } },
  floorY: -12, palette: { top: '#9a3450', side: '#c8b8ac', under: '#5a4668', trim: '#e8c05a', pattern: 'cloth' },
  skins: { ivory: { top: '#e4d6c4', side: '#a89890', under: '#4a3a5a', trim: '#e8c05a', pattern: 'stone' }, plum: { top: '#6a3466', side: '#a89890', under: '#4a3a5a', trim: '#e8c05a', pattern: 'stone' }, teal: { top: '#2e6e78', side: '#a89890', under: '#3a3458', trim: '#e8c05a', pattern: 'stone' }, gold: { top: '#d8ac58', side: '#a89890', under: '#5a3a50', trim: '#ffe08a', pattern: 'stone' }, wood: { top: '#8a5438', side: '#5a3428', under: '#32201c', trim: '#e8c05a', pattern: 'wood' }, inlay: { top: '#e4bc60', pattern: 'metal' }, inlay2: { top: '#7a2448', pattern: 'cloth' } },
  pieces: [
    D(0, 0, 39.5, 10, 9, { skin: 'wood', hold: 'pillar' }),
    ...chequer(0, 0, 25, 24, 20, 6, 5, 'plum', 'ivory'),
    R([0, 0, 15], [0, 0, 8], 6),
    Q(0, -6, 14, 5, 0, 10, 0, -PI, { look: 'stairs' }),
    Q(0, -6, 14, 5, 0, 10, 0, PI, { look: 'stairs' }),
    R([0, 10, -20], [0, 10, -23], 6),
    ...chequer(0, 10, -33, 24, 20, 6, 5, 'teal', 'ivory'),
    P(5, [[12, 10, -33], [38, 15, -33], [38, 20, -14], [30, 20, -14], [30, 20, -10]], { look: 'stairs' }),
    ...chequer(30, 20, 0, 20, 20, 5, 5, 'gold', 'plum'),
    D(30, 20, 18, 16, 16, { skin: 'gold', hold: 'pillar', thick: .8 }),
    P(4, [[12, 0, 23], [24, 0, 23], [30, 0, 13], [30, 0, 0]], { skin: 'wood', look: 'plank', hold: 'pillar' }), O(30, 0, -3, 4, { skin: 'plum', hold: 'pillar' }),
    R([-12, 10, -33], [-28, 10, -33], 4, { look: 'bridge', skin: 'wood' }), O(-31, 10, -33, 4, { skin: 'plum', hold: 'pillar' }),
    ...landings([[38, 15, -33], [38, 20, -14], [30, 20, -14]]),
    ...rug(0, 0, 25, 24, 20), ...rug(0, 10, -33, 24, 20), ...rug(30, 20, 0, 20, 20), ...rug(30, 20, 18, 16, 16)
  ],
  castles: [],
  start: [0, 0, 39.5], exit: [30, 20, 18],
  checkpoints: [[0, 0, 37], [0, 0, 22], [0, 10, -20], [0, 10, -32], [38, 15, -33], [30, 20, -6]],
  zones: [Z(0, 0, 26, 11, NORTH), Z(0, 0, 11, 6, NORTH, .8, 7.6), Z(0, 5, -6, 18, 'path', .88, 7.8, 7), Z(0, 10, -33, 11, NORTH), Zm([12, 10, -33], [38, 15, -33], EAST, .82, 7.2), Zm([38, 15, -31], [38, 20, -14], SOUTH, .8, 7.4), Z(32, 20, -14, 6, SOUTH, .82, 7.4), Z(30, 20, 0, 11, SOUTH), Z(30, 20, 18, 9, SOUTH, .7, 8)],
  marks: { chandelier: [0, 0, -6], balcony: [30, 0, -3], box: [-31, 10, -33] },
  terraces: [T('t1', 0, 0, 25, 24, 20), T('t2', 0, 10, -33, 24, 20), T('t3', 30, 20, 0, 20, 20)],
  gates: [G('g1', 0, 0, 14.6, 6, 0, 't1'), G('g2', 11.6, 10, -33, 5, PI / 2, 't2')],
  secrets: [[30, 0, -3], [-31, 10, -33]],
  route: [[0, 0, 39.5], [0, 0, 25], [0, 0, 8], [-9.9, 2.5, 3.9], [-14, 5, -6], [-9.9, 7.5, -15.9], [0, 10, -20], [0, 10, -33], [12, 10, -33], [38, 15, -33], [38, 20, -14], [30, 20, -14], [30, 20, -10], [30, 20, 0], [30, 20, 18]],
  cast: 'mirror', hazard: ['tiles', { color: '#d8b0ff', name: 'THE WALTZ' }],
  arrive: { style: 'sail', name: 'The Laundry Barge', prop: laundryBarge },
  leave: { style: 'slide', name: 'The Giant Cake', hint: 'Sit on the cake', prop: giantCake },
  art: galaArt
};

/* ================= 8. shadow_archive: the tower of drawers ================= */
const DRAWERS = ['#9a6238', '#865430', '#a86e40'];
function drawer(f, g, lx, ly, lz, c, w = 2.6) {
  f(lx, ly, lz, w, 1.85, .3, c, 'wood'); f(lx, ly - .25, lz + .24, .9, .18, .2, '#e8c05a', 'metal'); f(lx, ly + .38, lz + .18, 1.1, .5, .06, '#f4ecd8', 'cloth'); f(lx - .2, ly + .4, lz + .22, .5, .08, .02, '#2a2448', 'plain');
}
function archiveArt(a) {
  const F = -12, tx = 0, tz = -8;
  // the great card tower
  a.box(tx, 14, tz, 11.5, 54, 11.5, '#4a2a1c', 'wood');
  for (const [nx, nz, yaw] of [[0, 1, 0], [-1, 0, -PI / 2], [1, 0, PI / 2], [0, -1, PI]]) {
    const f = at(a, tx + nx * 5.85, 0, tz + nz * 5.85, yaw);
    for (let y = -8, row = 0; y < 37; y += 2.15, row++) {
      if (row % 6 === 5) { f.box(0, y, .1, 12.6, .55, .8, '#e8c05a', 'wood'); continue; }
      for (let c = 0; c < 4; c++) { const x = -4.2 + c * 2.8; if (nx < 0 && y > 9 && y < 16) continue; if (nz >= 0 || row % 2) drawer(f.box, f.glow, x, y, (row * 3 + c) % 11 === 0 ? .5 : .08, DRAWERS[(row + c * 2) % 3]); }
      if (row % 5 === 2 && nz >= 0) f.glow(-4.2 + (row % 4) * 2.8, y - .25, .42, .5, .12, .06, '#ffd27a');
    }
  }
  for (const e of [-1, 1]) for (const g of [-1, 1]) { a.box(tx + e * 5.9, 14, tz + g * 5.9, 1.1, 54, 1.1, '#3a2016', 'wood'); for (const y of [-4, 9, 22, 36]) a.box(tx + e * 5.9, y, tz + g * 5.9, 1.5, .5, 1.5, '#e8c05a', 'metal'); }
  a.box(tx, 41.6, tz, 14.4, 1.4, 14.4, '#3a2016', 'wood'); a.box(tx, 42.8, tz, 13.4, 1, 13.4, '#e8c05a', 'metal');
  for (const e of [-1, 1]) for (const g of [-1, 1]) { a.box(tx + e * 3.6, 46, tz + g * 3.6, .8, 5.6, .8, '#c8953a', 'metal'); a.glow(tx + e * 6, 44.2, tz + g * 6, .5, .9, .5, '#ffc25a', 0, PI / 4, 0); if (g > 0) a.fire(tx + e * 6, 43.8, tz + g * 6, ['#ffb347', '#ffe08a'], .8); }
  a.glow(tx, 46, tz, 5, 4.4, 5, '#ffd880', 0, PI / 4, 0); for (let s = 0; s < 5; s++) a.box(tx, 49.6 + s * 1.2, tz, 10 - s * 2, 1.25, 10 - s * 2, s % 2 ? '#2a3458' : '#343e68', 'roof');
  a.box(tx, 56.4, tz, .4, 2.2, .4, '#e8c05a', 'metal');
  // drawers that open by themselves
  const open = [[-5.85, 5, -10.8, -PI / 2], [1.4, 16.5, -2.15, 0], [-4.2, 27.5, -2.15, 0], [5.85, 9, -5.2, PI / 2], [4.2, 5, -2.15, 0]].map(([x, y, z, yaw]) => {
    const g = a.group(x, y, z, b => { const f = b.box.bind(b); f(0, -.75, -.9, 2.5, .2, 2.2, '#7a4a2a', 'wood'); for (const e of [-1, 1]) f(e * 1.2, -.2, -.9, .16, 1, 2.2, '#7a4a2a', 'wood'); drawer(f, null, 0, 0, .2, '#b87c48'); for (let i = 0; i < 5; i++) f((i % 2 ? .12 : -.12), .05 + (i % 3) * .1, -.25 - i * .36, 1.9, 1, .1, i % 2 ? '#f4ecd8' : '#e0d4b4', 'cloth'); });
    g.rotation.y = yaw; return [g, x, z, yaw];
  });
  a.anim((dt, t) => open.forEach(([g, x, z, yaw], i) => { const q = Math.pow(Math.max(0, Math.sin(t * .8 + i * 1.9)), 2) * 1.5; g.position.x = x + Math.sin(yaw) * q; g.position.z = z + Math.cos(yaw) * q; }));
  // a drawer pulled out to walk on
  a.box(-10, 11.1, -4.85, 8.2, .9, .35, '#865430', 'wood'); a.box(-10, 11.1, -11.15, 8.2, .9, .35, '#865430', 'wood'); a.box(-14.2, 10.9, -8, .4, 1.3, 6.6, '#a86e40', 'wood'); a.box(-14.55, 10.6, -8, .25, .3, 1.8, '#e8c05a', 'metal');
  // loose pages wheel around the tower
  const pages = [0, 1].map(j => a.group(tx, 0, tz, (b, l) => { for (let i = 0; i < 14; i++) { const t = i / 14 * TAU + j * .3, r = 11 + (i % 3) * 1.6 + j * 18, y = 40 + (i * 5 % 9) * .8 + j; b.box(Math.sin(t) * r, y, Math.cos(t) * r, 1.2, .1, 1.6, i % 3 ? '#f4ecd8' : '#e8dcb8', 'cloth', (i % 5) * .3 - .6, t, (i % 3) * .4); l.box(Math.sin(t) * r, y + .09, Math.cos(t) * r, .8, .04, .12, '#8a6ad8', 'plain', (i % 5) * .3 - .6, t, (i % 3) * .4); } }));
  a.anim((dt, t) => pages.forEach((g, j) => { g.rotation.y = t * (j ? -.06 : .13); g.position.y = Math.sin(t * .7 + j * 2) * 1.2; }));
  // rolling ladders: stiles, rails and wheels beside the sloping walks
  const ladder = (p, q, w) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], flat = Math.hypot(dx, dz), ux = dx / flat, uz = dz / flat, len = Math.hypot(flat, dy), tip = -Math.atan2(dy, flat), yaw = Math.atan2(dx, dz);
    for (const e of [-1, 1]) {
      const ox = uz * e * (w / 2 + .34), oz = -ux * e * (w / 2 + .34);
      a.box((p[0] + q[0]) / 2 + ox, (p[1] + q[1]) / 2 - .35, (p[2] + q[2]) / 2 + oz, .3, .55, len * .93, '#c89a5a', 'wood', tip, yaw, 0);
      for (let s = 2.5; s < flat - 1; s += 3.2) { const u = s / flat, x = p[0] + dx * u + ox, y = p[1] + dy * u, z = p[2] + dz * u + oz; a.box(x, y + .25, z, .14, .9, .14, '#e8c05a', 'metal'); a.box(x, y + .76, z, .26, .2, .26, '#e8c05a', 'metal', 0, PI / 4, 0); }
      for (const u of [.04, .96]) a.box(p[0] + dx * u + ox, p[1] + dy * u - .65, p[2] + dz * u + oz, .34, .7, .7, '#3a2a30', 'metal', PI / 4, yaw, 0);
    }
  };
  ladder([-22, 3, 21.5], [-22, 12, -.5], 5); ladder([24, 13, -26.5], [24, 22, -2], 5);
  // the stacks all around
  const spines = ['#a8303a', '#2c5a9a', '#3a7a4a', '#c8902c', '#6a3a8a', '#d8c8a0', '#8a4a2a'];
  for (let i = 0; i < 26; i++) {
    const t = i / 26 * TAU, r = 55 + (i % 2) * 3, x = Math.sin(t) * r, z = Math.cos(t) * r - 4, h = -Math.cos(t) > -.35 ? 26 - Math.cos(t) * 9 + (i % 3) * 3 : -1, f = at(a, x, 0, z, t + PI);
    for (const e of [-1, 1]) f.far(e * 6.1, (h - 12) / 2, 0, .8, h + 12, 2.4, '#3a2218', 'wood');
    f.far(0, (h - 12) / 2, -1, 12.4, h + 12, .5, '#24140e', 'wood');
    for (let y = -8, row = 0; y < h - 1; y += 4.4, row++) {
      f.far(0, y, 0, 12.4, .45, 2.4, '#5a3420', 'wood');
      for (let k = -5.6, n = 0; k < 4.6; n++) { const w = 1.1 + ((i * 7 + row * 3 + n * 5) % 4) * .45, hh = 2.6 + ((i + row * 5 + n * 3) % 4) * .4; f.far(k + w / 2, y + .22 + hh / 2, .1, w - .12, hh, 1.6, spines[(i + row * 2 + n * 3) % 7], 'cloth', 0, 0, (n + row + i) % 9 === 0 ? -.18 : 0); if ((n + row) % 3 === 0) f.glow(k + w / 2, y + .22 + hh * .72, .93, w * .6, .16, .05, '#ffd27a'); k += w + .05; }
    }
    f.far(0, h + .4, 0, 13.4, .9, 3, '#e8c05a', 'wood');
    if (h > 0 && i % 3 === 0) { a.box(x * .93, h - 6, z * .93, 1, 2.6, 1, '#f4ecd8', 'bone'); a.glow(x * .93, h - 4, z * .93, .8, 1.3, .8, '#ffc25a', 0, PI / 4, 0); if (i % 9 === 0) a.fire(x * .93, h - 4.4, z * .93, ['#ffb347', '#ffe08a'], 1.4); a.box(x * .93, h - 7.6, z * .93, 2.2, .4, 2.2, '#c8953a', 'metal'); }
  }
  // brass message tubes climbing the corners
  for (const [x, z, h] of [[-41, -39, 34], [41, -39, 40], [-43, 8, 22]]) { for (let y = -12, i = 0; y < h; y += 2, i++) { a.box(x, y + 1, z, 1.3, 1.9, 1.3, i % 2 ? '#d8a848' : '#c09038', 'metal', 0, PI / 4, 0); if (i % 3 === 0) a.box(x, y + 2, z, 1.9, .4, 1.9, '#e8c05a', 'metal', 0, PI / 4, 0); } a.glow(x, h + 1, z, 1.2, 1.2, 1.2, '#fff2a8', .6, PI / 4, .6); }
  // hanging reading lamps
  for (const [x, z, y] of [[-14, 33, 6], [15, 29, 7], [-12, -41, 18], [12, -20, 19], [36, 16, 28]]) { a.box(x, y + 9, z, .12, 16, .12, '#c8953a', 'metal'); a.box(x, y + 1, z, 2.4, .7, 2.4, '#2a6a4a', 'metal'); a.box(x, y + 1.5, z, 1.4, .4, 1.4, '#2a6a4a', 'metal'); a.glow(x, y + .5, z, 1.7, .3, 1.7, '#fff0b0'); }
  a.sparkle(tx, 20, tz, 16, ['#f4ecd8', '#ffd27a'], 3.5, -.3);
  piers(a, archive, '#4a2a1a', 'wood', 9);
  wayfire(a, archive);
}
const archive = {
  name: 'The Drawer Tower', line: 'Everything ever lost is filed here. Somewhere.',
  theme: { sky: ['#0c0a22', '#5a3c56'], fog: [42, 135], sun: '#ffd8a0', light: [.72, .62, .54], air: ['#f4ecd8', '#ffd27a'], abyss: { type: 'dark', colors: ['#100a14', '#2a1a20', '#e8b860'] } },
  floorY: -12, palette: { top: '#a87448', side: '#5e3822', under: '#321c14', trim: '#e8c05a', pattern: 'wood' },
  skins: { ink: { top: '#46568a', side: '#4a2c20', under: '#2a1812', trim: '#e8c05a', pattern: 'cloth' }, oxblood: { top: '#8a3a4a', side: '#4a2c20', under: '#2a1812', trim: '#e8c05a', pattern: 'cloth' }, parch: { top: '#d0b478', side: '#6a4028', under: '#3a2216', trim: '#fff0b0', pattern: 'cloth' }, drawer: { top: '#c89460', side: '#865430', under: '#4a2a1a', trim: '#e8c05a', pattern: 'wood' }, inlay: { top: '#e4bc60', pattern: 'metal' }, inlay2: { top: '#2e2850', pattern: 'rune' } },
  pieces: [
    D(0, 0, 39.5, 10, 9, { hold: 'pillar' }),
    D(0, 0, 25, 20, 20, { skin: 'ink', hold: 'pillar', thick: .8 }),
    P(5, [[-10, 0, 25], [-22, 3, 25], [-22, 12, -4], [-22, 12, -30], [-10, 12, -30]], { look: 'plank' }),
    D(0, 12, -30, 20, 20, { skin: 'oxblood', hold: 'pillar', thick: .8 }),
    P(5, [[10, 12, -30], [24, 13, -30], [24, 22, -2]], { look: 'plank' }),
    D(24, 22, 8, 20, 20, { skin: 'parch', hold: 'pillar', thick: .8 }),
    D(6, 22, 9, 16, 16, { skin: 'parch', hold: 'chain' }),
    R([-19.5, 12, -8], [-14, 12, -8], 4, { look: 'plank' }), D(-10, 12, -8, 8, 6, { skin: 'drawer', hold: 'none' }),
    P(4, [[10, 0, 25], [24, 0, 25], [24, 0, 10]], { look: 'plank', hold: 'pillar' }), O(24, 0, 6, 4, { skin: 'oxblood', hold: 'pillar' }),
    { k: 'block', x: 0, z: -8, w: 12, d: 12, y0: -12, y1: 40, hide: true },
    ...rug(0, 0, 25, 20, 20), ...rug(0, 12, -30, 20, 20), ...rug(24, 22, 8, 20, 20), ...rug(6, 22, 9, 16, 16)
  ],
  castles: [],
  start: [0, 0, 39.5], exit: [6, 22, 9],
  checkpoints: [[0, 0, 37], [0, 0, 22], [-22, 3, 25], [0, 12, -30], [24, 13, -30], [24, 22, 4]],
  zones: [Z(0, 0, 26, 11, NORTH), Zm([-10, 0, 25], [-22, 3, 25], WEST, .82, 7), Zm([-22, 3, 23], [-22, 12, -4], NORTH, .76, 7.6), Z(-22, 12, -17, 13, NORTH, .82, 7.4), Zm([-20, 12, -30], [-10, 12, -30], EAST), Z(0, 12, -30, 11, NORTH), Zm([10, 12, -30], [24, 13, -30], EAST), Zm([24, 13, -28], [24, 22, -2], SOUTH, .8, 7.4), Z(24, 22, 8, 10, WEST), Z(6, 22, 9, 9, WEST, .72, 8)],
  marks: { tower: [0, 0, -8], drawer: [-9, 12, -8], nook: [24, 0, 6] },
  terraces: [T('t1', 0, 0, 25, 20, 20), T('t2', 0, 12, -30, 20, 20), T('t3', 24, 22, 8, 20, 20)],
  gates: [G('g1', -9.6, 0, 25, 5, PI / 2, 't1'), G('g2', 9.6, 12, -30, 5, PI / 2, 't2')],
  secrets: [[-9, 12, -8], [24, 0, 6]],
  route: [[0, 0, 39.5], [0, 0, 25], [-10, 0, 25], [-22, 3, 25], [-22, 12, -4], [-22, 12, -30], [-10, 12, -30], [0, 12, -30], [10, 12, -30], [24, 13, -30], [24, 22, -2], [24, 22, 8], [6, 22, 9]],
  cast: 'library', hazard: ['gust', { name: 'PAPER STORM', color: '#f4ecd8' }],
  arrive: { style: 'slide', name: 'The Giant Cake', prop: giantCake },
  leave: { style: 'zip', name: 'The Pneumatic Tube', hint: 'Get in the tube', prop: pneuTube },
  art: archiveArt
};

export const MAPS = {
  river_market: market, river_wheels: wheels, river_caves: caves, river_sea: sea,
  shadow_roofs: roofs, shadow_locks: locks, shadow_gala: gala, shadow_archive: archive
};
