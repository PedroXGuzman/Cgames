// Story maps, packet 9: the Carnival After Midnight, the Thousand Wheels, the Marble Run, the Last
// Lighthouse, the Ghost Railway and the Throne on the Volcano. The wheels, the lighthouse and the volcano are
// terrain.js land (map.land); the carnival and the railway are block land built here; the marble run is a toy
// in a giant's bathtub. Gates sit where nothing gets round them: fences, cuttings, bridges and one-way cables.
// Data for layers.js plus art(a). `walks`, `tour`, `walkSpots` and `walkFlags` are only for headless walk tests.
import { surfacesAt } from './layers.js';

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const tone = (c, f) => '#' + rgb(c).map(v => Math.round(clamp(v * f, 0, 255)).toString(16).padStart(2, '0')).join('');

/* ================================ building ================================ */
// every way also records the line a goblin walks along it
function plan() {
  const pieces = [], walks = {}, props = [];
  const add = p => { pieces.push(p); return p; };
  const P = {
    pieces, walks, props, add,
    deck: (x, y, z, w, d, o = {}) => add({ k: 'deck', x, y, z, w, d, ...o }),
    disc: (x, y, z, r, o = {}) => add({ k: 'disc', x, y, z, r, ...o }),
    room: (x, y, z, w, d, o = {}) => add({ k: 'room', x, y, z, w, d, ...o }),
    st(name, pts, o = {}) { walks[name] = { pts }; return add({ k: 'stairs', pts, w: 3, ...o }); },
    br(name, a, b, o = {}) { walks[name] = { pts: [a, b] }; return add({ k: 'bridge', a, b, w: 3, sag: 0, ...o }); },
    pa(name, pts, o = {}) { walks[name] = { pts }; return add({ k: 'path', pts, w: 3, ...o }); },
    sp(name, o) {                                        // a spiral round (x, z)
      const s = { k: 'helix', w: 3, a0: 0, flat: .25, ...o }, total = Math.abs(s.sweep), dir = Math.sign(s.sweep), n = Math.ceil(total * s.r / 1.3);
      walks[name] = { pts: Array.from({ length: n + 1 }, (_, i) => {
        const f = total * i / n, a = s.a0 + f * dir, y = s.y0 + (s.y1 - s.y0) * clamp((f - s.flat) / Math.max(.001, total - 2 * s.flat), 0, 1);
        return [s.x + Math.sin(a) * s.r, y, s.z + Math.cos(a) * s.r];
      }) };
      return add(s);
    },
    ramp(name, a, b, w, o = {}) { walks[name] = { pts: [a, b] }; return add({ k: 'ramp', a, b, w, hold: 'none', ...o }); },
    lad(name, o) { walks[name] = { kind: 'ladder', ...o }; return add({ k: 'ladder', ...o }); },
    zip(name, a, b, o = {}) { walks[name] = { kind: 'zip', a, b }; return add({ k: 'zip', a, b, ...o }); },
    lift(name, o) { walks[name] = { kind: 'lift', ...o }; return add({ k: 'lift', mode: 'call', speed: 5, ...o }); },
    // a ride: a goblin waits at `from` until the deck is at e0, stands on it until it is at e1, steps off to `to`
    ride(name, piece, from, e0, e1, to) { walks[name] = { kind: 'mov', piece, from, to, e0, e1 }; },
    // a solid thing standing on a floor: what you bump into; `draw(a, K)` paints it
    prop(x, y, z, w, h, d, draw) { add({ k: 'block', x, z, y0: y, y1: y + h, w, d, hide: true }); if (draw) props.push((a, K) => draw(x, y, z, a, K)); }
  };
  return P;
}
const site = (x, y, z, w, d) => ({ x, y, z, w, d });
const noProp = () => {};
// marks (story ids), terraces (old campaign steps) and the two gateways, all from the sites
function finish(map, P, gateIn, gateOut) {
  const S = map.sites, marks = {};
  for (const [k, q] of Object.entries(S)) marks['q_' + k] = [q.x, q.y, q.z];
  marks.gate_in = gateIn; marks.gate_out = gateOut;
  const facing = (g, t) => ({ x: g[0], y: g[1], z: g[2], yaw: Math.atan2(t[0] - g[0], t[2] - g[2]) });
  map.marks = marks;
  map.portals = { in: facing(gateIn, map.start), out: facing(gateOut, map.exit) };
  for (const g of [map.portals.in, map.portals.out]) for (const e of [-3.4, 3.4]) P.add({ k: 'block', x: g.x + Math.cos(g.yaw) * e, z: g.z - Math.sin(g.yaw) * e, y0: g.y, y1: g.y + 6.5, w: .8, d: .8, hide: true });
  map.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), x: S[k].x, y: S[k].y, z: S[k].z, w: S[k].w, d: S[k].d }));
  map.pieces = P.pieces; map.walks = P.walks; map.hazard = null;
  map.arrive = { style: 'walk', name: map.arriveName, prop: noProp };
  map.leave = { style: 'walk', name: 'The home gate', hint: map.homeHint, prop: noProp };
  delete map.arriveName; delete map.homeHint;
  return map;
}

/* ================================== drawing ================================== */
// A drawing kit that never puts scenery inside the space over a floor (3.2 u), so art needs no collision.
function painter(map, a) {
  const floors = new Map();
  const at = (i, j) => {
    const key = i * 512 + j;
    let v = floors.get(key);
    if (!v) floors.set(key, v = surfacesAt(map, i, j).map(s => s.y));
    return v;
  };
  const clear = (x, y, z, w, h, d, yaw = 0) => {
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hw = (w * c + d * s) / 2 + .15, hd = (w * s + d * c) / 2 + .15;
    const y0 = y - h / 2, y1 = y + h / 2;
    for (let i = Math.round(x - hw); i <= Math.round(x + hw); i++)
      for (let j = Math.round(z - hd); j <= Math.round(z + hd); j++)
        for (const f of at(i, j)) if (y1 > f + .14 && y0 < f + 3.2) return false;
    return true;
  };
  const K = {
    a, clear,
    // the same calls without the clearance test, for things that stand on a hidden block
    raw: {
      box: (x, y, z, w, h, d, c, kind = 'plain', ry = 0, rx = 0, rz = 0) => a.box(x, y, z, w, h, d, c, kind, rx, ry, rz),
      glow: (x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) => a.glow(x, y, z, w, h, d, c, rx, ry, rz)
    },
    box(x, y, z, w, h, d, c, kind = 'plain', ry = 0, rx = 0, rz = 0) { if (clear(x, y, z, w, h, d, ry)) a.box(x, y, z, w, h, d, c, kind, rx, ry, rz); },
    glow(x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) { if (clear(x, y, z, w, h, d, ry)) a.glow(x, y, z, w, h, d, c, rx, ry, rz); },
    // flat paint on a floor
    decal(x, y, z, w, d, c, ry = 0, lift = .03, kind = 'plain') { a.box(x, y + lift / 2 + .002, z, w, lift, d, c, kind, 0, ry, 0); },
    lit(x, y, z, w, d, c, ry = 0, lift = .03) { a.glow(x, y + lift / 2 + .002, z, w, lift, d, c, 0, ry, 0); },
    paintRing(x, y, z, r, c, n = 28, w = .2, lift = .03, glow = false) { for (let i = 0; i < n; i++) { const t = i / n * TAU; (glow ? K.lit : K.decal)(x + Math.sin(t) * r, y, z + Math.cos(t) * r, TAU * r / n * .8, w, c, t, lift + (i % 2) * .004); } },
    // an eight-sided drum from y0 up to y1, in bands
    drum(x, y0, z, y1, r, cols, kind = 'plain', band = 99, glow = false) {
      for (let y = y0, i = 0; y < y1 - .01; y += band, i++) {
        const h = Math.min(band, y1 - y), c = Array.isArray(cols) ? cols[i % cols.length] : cols, put = glow ? (p, q, s, t, u, v, ry) => K.glow(p, q, s, t, u, v, c, ry) : (p, q, s, t, u, v, ry) => K.box(p, q, s, t, u, v, c, kind, ry);
        put(x, y + h / 2, z, r * 1.85, h, r * .78, 0); put(x, y + h / 2 - .003, z, r * .78, h, r * 1.85, 0); put(x, y + h / 2 - .006, z, r * 1.42, h, r * 1.42, 0); put(x, y + h / 2 - .009, z, r * 1.42, h, r * 1.42, PI / 4);
      }
    },
    // a squat round lump
    ball(x, y, z, r, c, kind = 'plain', glow = false) {
      const put = glow ? (p, q, s, t, u, v) => K.glow(p, q, s, t, u, v, c) : (p, q, s, t, u, v) => K.box(p, q, s, t, u, v, c, kind);
      put(x, y, z, r * 1.95, r * 1.15, r * 1.15); put(x, y, z, r * 1.15, r * 1.95, r * 1.15); put(x, y, z, r * 1.15, r * 1.15, r * 1.95); put(x, y, z, r * 1.6, r * 1.6, r * 1.6);
    },
    // a straight run from p to q (rope, pipe, chain, beam)
    beam(p, q, t, c, kind = 'plain', glow = false, o = {}) {
      const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.hypot(dx, dy, dz);
      if (l < .01) return;
      const n = Math.max(1, Math.ceil(l / (o.seg ?? 5))), rx = -Math.asin(dy / l), ry = Math.atan2(dx, dz);
      for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = p[0] + dx * u, y = p[1] + dy * u, z = p[2] + dz * u; if (!clear(x, y, z, t, Math.abs(dy) / n + t, t)) continue; glow ? a.glow(x, y, z, t, t, l / n + .06, c, rx, ry, 0) : a.box(x, y, z, t, t, l / n + .06, c, kind, rx, ry, 0); }
    },
    // little things along a sagging line (lanterns, bunting, washing)
    string(p, q, n, sag, draw) { for (let i = 0; i <= n; i++) { const u = i / n; draw(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - sag * 4 * u * (1 - u), p[2] + (q[2] - p[2]) * u, i); } },
    // beads or posts beside a way, just outside its width
    edge(pts, off, step, draw) {
      let carry = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, y0, z0] = pts[i], [x1, y1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
        if (L < .01) continue;
        const nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
        for (; carry < L; carry += step) for (const s of [-1, 1]) { const u = carry / L; draw(x0 + (x1 - x0) * u + nx * off * s, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u + nz * off * s, s, i); }
        carry -= L;
      }
    },
    // the rock under a floor: rings of blocks round a core, narrowing as it goes down, banded by height
    crag(x, z, w, d, top, bot, cols, kind = 'stone', o = {}) {
      const step = o.step ?? 3, taper = o.taper ?? .25, H = top - bot, round = o.round ?? false;
      for (let y = top, n = 0; y > bot + .01; y -= step, n++) {
        const k = 1 - taper * (top - y) / H, hw = w / 2 * k, hd = d / 2 * k, hh = Math.min(step, y - bot) + .06, cy = y - hh / 2 + .03, col = cols[n % cols.length];
        const per = Math.max(5, Math.round((hw + hd) * 4 / (o.grain ?? 4.5)));
        for (let i = 0; i < per; i++) {
          const r = hash(x + i, y, z), u = (i + (n % 2) * .5) / per * 4, side = u | 0, f = u - side - .5, t = (i + (n % 2) * .5) / per * TAU;
          const px = round ? x + Math.sin(t) * (hw - 1) : x + (side === 0 ? f * 2 * hw : side === 2 ? -f * 2 * hw : side === 1 ? hw - 1 : -hw + 1);
          const pz = round ? z + Math.cos(t) * (hd - 1) : z + (side === 1 ? f * 2 * hd : side === 3 ? -f * 2 * hd : side === 0 ? -hd + 1 : hd - 1);
          K.box(px, cy - r * .12, pz, 2.2 + r * 1.1, hh, 2.2 + hash(r, i) * 1.1, tone(col, .92 + r * .16), kind, round ? t : (r - .5) * .4);
        }
        if (hw > 2.6 && hd > 2.6) K.box(x, cy, z, hw * (round ? 1.4 : 2) - 2, hh - .1, hd * (round ? 1.4 : 2) - 2, col, kind, round ? PI / 4 : 0);
      }
    },
    // a surround for the story's gateway: room for a 5 x 6 opening inside it
    archway(x, y, z, yaw, post, top) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const e of [-1, 1]) for (let i = 0; i < 7; i++) post(x + c * 3.4 * e, y + .5 + i, z - s * 3.4 * e, i, e);
      for (let i = -3; i <= 3; i++) top(x + c * i * 1.1, y + 7.4 + (9 - i * i) * .12, z - s * i * 1.1, i, yaw);
    }
  };
  return K;
}
const artOf = (map, P, draw) => a => { const K = painter(map, a); for (const f of P.props) f(a, K); draw(a, K); };


/* =============================== block land ================================ */
// (carnival and railway) Real ground: a height map of 2 u cells, merged into solid blocks. Heights .4 apart can be walked up.
// Shapes are painted in order, [test, y, skin]; y = null cuts the ground away (water, a gorge, a ramp, a room).
const CELL = 2, G0 = -44, GN = 44;
const Rc = (x0, z0, x1, z1) => (x, z) => x > x0 && x < x1 && z > z0 && z < z1;
const Ci = (cx, cz, r, rz = r) => (x, z) => Math.hypot((x - cx) / r, (z - cz) / rz) < 1;
const Po = pts => (x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const nearLine = (pts, r) => (x, z) => pts.some((a, i) => { const b = pts[i + 1]; if (!b) return false; const dx = b[0] - a[0], dz = b[1] - a[1], u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u) < r; });
// a crag nobody climbs: three stacked rings of rock
const mount = (x, z, r, h, skin, at = 0) => [[Ci(x, z, r), at + h * .5, skin], [Ci(x, z, r * .66), at + h * .8, skin], [Ci(x, z, r * .36), at + h * 1.2, skin]];
function terrain(P, base, shapes, open = []) {
  const H = new Array(GN * GN).fill(null), S = new Array(GN * GN).fill(null);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = G0 + i * CELL + 1, z = G0 + j * CELL + 1;
    for (const [test, y, skin] of shapes) if (test(x, z)) { H[j * GN + i] = typeof y === 'function' ? Math.round(y(x, z) / .4) * .4 : y; if (skin) S[j * GN + i] = skin; }
  }
  const used = new Uint8Array(GN * GN), same = (i, j, y) => !used[j * GN + i] && H[j * GN + i] !== null && Math.abs(H[j * GN + i] - y) < .01;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const y = H[j * GN + i];
    if (y === null || used[j * GN + i]) continue;
    let w = 1, d = 1;
    while (i + w < GN && same(i + w, j, y)) w++;
    grow: while (j + d < GN) { for (let k = 0; k < w; k++) if (!same(i + k, j + d, y)) break grow; d++; }
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) used[(j + b) * GN + i + a] = 1;
    P.add({ k: 'block', x: G0 + (i + w / 2) * CELL, z: G0 + (j + d / 2) * CELL, w: w * CELL, d: d * CELL, y0: base, y1: y, top: true, hide: true, ...(open.includes(S[j * GN + i]) ? { open: true } : {}) });
  }
  return { H, S, base, at: (x, z) => { const i = Math.floor((x - G0) / CELL), j = Math.floor((z - G0) / CELL); return i < 0 || j < 0 || i >= GN || j >= GN ? null : H[j * GN + i]; } };
}
// paint the ground: a textured top per cell, banded rock down every face that shows, a bright lip on every edge
function drawLand(art, T, pal, edge) {
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const y = T.H[j * GN + i];
    if (y === null) continue;
    const x = G0 + i * CELL + 1, z = G0 + j * CELL + 1, p = pal[T.S[j * GN + i]] ?? pal.ground, r = hash(i, j), patch = hash(i >> 2, j >> 2, 5);
    art.box(x, y - .25, z, CELL, .5, CELL, tone(p.top[patch < .5 ? 0 : 1], .95 + r * .1), p.kind ?? 'plain');
    if (p.fleck && r > 1 - p.fleck[0]) art.box(x + (hash(j, i) - .5) * 1.3, y + .012, z + (hash(i, j, 2) - .5) * 1.3, .2 + r * .2, .02, .2 + hash(i, j, 3) * .3, p.fleck[1 + (i + j) % (p.fleck.length - 1)], 'plain', 0, r * 3, 0);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = T.at(x + dx * CELL, z + dz * CELL) ?? T.base, drop = y - n;
      if (drop < .1) continue;
      const ex = x + dx * (1 - .16), ez = z + dz * (1 - .16), w = dx ? .32 : CELL, d = dz ? .32 : CELL;
      art.box(x + dx * .93, y - .05, z + dz * .93, dx ? .16 : CELL, .12, dz ? .16 : CELL, p.lip);
      if (drop < .55) continue;
      for (let t = y - .1, k = 0; t > n + .02; k++) {
        const h = Math.min(t - n, 1.5 + hash(i * 3 + dx, j * 3 + dz, k)), jut = hash(i + k, j - k, dx) * .1;
        art.box(ex - dx * jut, t - h / 2, ez - dz * jut, w, h + .04, d, tone(p.side[(k + (hash(i >> 1, j >> 1, k) > .6 ? 1 : 0)) % p.side.length], .92 + hash(i, k, j) * .14), p.rock ?? 'stone');
        t -= h;
      }
      edge?.(x + dx, y, z + dz, n, dx, dz, hash(i + dx * 7, j + dz * 7), T.S[j * GN + i]);
    }
  }
}
// the earth packed under a ramp, so nothing hangs in the air
function packRamp(art, a, b, w, base, cols, kind = 'stone') {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.ceil(L / 1.5), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u, top = Math.min(a[1] + (b[1] - a[1]) * i / n, a[1] + (b[1] - a[1]) * (i + 1) / n) - .28;
    if (top - base > .1) art.box(x, (top + base) / 2, z, w - .06, top - base, L / n + .02, tone(cols[i % cols.length], .9 + hash(i, x) * .2), kind, 0, yaw, 0);
  }
}

/* ================================================================================================
   9  The Carnival After Midnight: a fairground down in a grassy hollow. Midway on the floor, a carousel
      on its knoll with the ghost tunnel running through it, the coaster hill, and a great wheel.
   ================================================================================================ */
const carnival = (() => {
  const P = plan(), base = -4;
  const d = (x, z) => Math.pow(Math.pow(x / 45, 4) + Math.pow(z / 45, 4), .25);
  const T = terrain(P, base, [
    [() => true, 0, 'grass'],
    [(x, z) => d(x, z) > .84, 2.8, 'hill'], [(x, z) => d(x, z) > .9, 5.6, 'hill'], [(x, z) => d(x, z) > .96, 8.8, 'hill'],
    [Rc(-34, 8, -14, 28), 0, 'dirt'], [nearLine([[-6, 34], [-6, 20], [-20, 16]], 3), 0, 'dirt'], [nearLine([[-6, 20], [-4, 10]], 3), 0, 'dirt'],
    [Rc(8, -2, 36, 22), 6, 'knoll'],                                    // the carousel knoll
    [Rc(-36, -34, -14, -10), 12, 'crest'],                              // the coaster hill
    [Rc(24, -32, 38, -14), 12, 'crest'],                                // the turnstile hill
    [Rc(14, 22, 18, 34), null], [Rc(-4, 20, 8, 24), null],              // two dirt ramps up the knoll
    [Rc(-14, -18, 10, -14), null],                                      // the ramp up the coaster hill
    [Rc(28, -14, 32, -2), null],                                        // and from the knoll to the turnstile
    [Rc(8, -2, 36, 4), null],                                           // the ghost tunnel
    [Rc(-12, -10, 4, 6), null],                                         // the big top's floor
    // the boating lake, two ponds and three wooded crags break up the meadow
    [Po([[10, 46], [22, 26], [46, 16], [46, 46]]), null], [Ci(-44, 44, 17), null], [Ci(-44, -2, 11), null], ...mount(0, 31, 3.6, 6, 'hill'), ...mount(-18, -3, 6, 7, 'hill'), ...mount(37.5, -6, 4.5, 6, 'hill'), ...mount(14, -32, 8, 8, 'hill'),
    [Ci(8, 30, 6), null], [Ci(34, 10, 4), null], [Ci(-14, 40, 6), null], ...mount(24, -40, 9, 9, 'hill'), ...mount(-40, 22, 5, 7, 'hill'), ...mount(22, -10, 5.5, 6, 'hill'),
    [Rc(-46, -46, -36, 46), null], [Ci(4, 36, 6), null], [Rc(-34, -40, -14, -34), null], [Ci(-22, 34, 7), null], [Ci(46, -8, 6), null], [Ci(-20, 2, 4), null],
    [Rc(30, -36, 36, -32), 5.6, 'hill']                                // a pit behind the turnstile hill that nothing could climb out of
  ], ['hill']);      // a goblin that lands on a crag from the wheel can always hop off it again
  const dirtRamps = [[[16, 0, 34], [16, 6, 22], 4], [[-4, 0, 22], [8, 6, 22], 4], [[10, 0, -16], [-14, 12, -16], 4], [[30, 6, -2], [30, 12, -14], 4]];
  dirtRamps.forEach(([a, b, w], i) => P.ramp('ramp' + i, a, b, w, { skin: 'ramp' }));
  // the coaster hill's forecourt: the ramp and the great wheel both set you down here, behind the fence
  for (const [a, b] of [[[-17.5, 12, -12.8], [-17.5, 12, -18]], [[-17.5, 12, -22], [-17.5, 12, -28.2]], [[-17.5, 12, -12.8], [-13.4, 12, -12.8]], [[-17.5, 12, -28.2], [-13.4, 12, -28.2]]]) P.add({ k: 'wall', a, b, h: 4, skin: 'tent' });
  // safety netting behind the great wheel: no leaping from a gondola (or the brink) onto the helter-skelter past its gate
  const nets = [[[-13.4, 12, -27.4], [3, 12, -27.4], 15], [[-13.6, 12, -30.2], [-13.6, 12, -27.4], 7],
    [[-13.4, 15.5, -27.4], [-13.4, 15.5, -12.8], 11.5]];      // hung over the forecourt: the step off the wheel passes under it, a leap from a high gondola does not
  for (const [a, b, h] of nets) P.add({ k: 'wall', a, b, h, t: .2, hide: true });
  // the big top: a room open to the sky, striped walls, four doors
  P.room(-4, 0, -2, 16, 16, { h: 4, skin: 'tent', doors: ['n', 's', 'e', 'w'].map(side => ({ side, at: 0, w: 4, h: 3.4 })) });
  // the ghost ride runs right through the knoll; its roof is the knoll's own turf
  P.room(22, 0, 1, 28, 6, { h: 6, roof: 'flat', roofWalk: true, look: 'stone', skin: 'ghost', walls: 'nsew', doors: [{ side: 'w', at: 0, w: 4, h: 3.4 }, { side: 'e', at: 0, w: 4, h: 3.4 }] });
  P.walks.tunnel = { pts: [[6, 0, 1], [38, 0, 1]] };
  // a trampoline and a way down
  P.add({ k: 'pad', x: 38, y: 0, z: 12, to: [31, 6, 12] });
  // the great wheel: eight gondolas, stopping at eight stations on the way round
  const wheel = { cx: -.4, cy: 12, z: -24, r: 12, leg: 5.5, stop: 2.5 };
  const stations = Array.from({ length: 8 }, (_, k) => [wheel.cx + Math.sin(k * PI / 4) * wheel.r, wheel.cy - Math.cos(k * PI / 4) * wheel.r, wheel.z]);
  const cars = stations.map((q, k) => P.deck(q[0], q[1], q[2], 3.2, 3.2, { skin: k % 2 ? 'carA' : 'carB', hold: 'none', thick: .4, route: { pts: stations, period: 44, stops: wheel.stop, phase: k * wheel.leg } }));
  P.ride('wheel', cars[0], [-.4, 0, -21], stations[0], stations[6], [-16, 12, -24]);
  P.br('wheel-X', [13.2, 12, -24], [24, 12, -24], { skin: 'coaster', w: 3, style: 'planks', shortcut: true });
  // the helter-skelter: off the coaster hill, twice and a half round its tower to the crow's nest
  P.br('C-helter', [-14, 12, -32], [-11.4, 12, -35], { skin: 'coaster', w: 3 });
  P.sp('helter', { x: -6, z: -35, r: 5.5, y0: 12, y1: 24, a0: -PI / 2, sweep: PI * 5, skin: 'helter', look: 'stairs' });
  P.br('helter-T', [-.5, 24, -35], [4, 24, -35], { skin: 'coaster', style: 'planks' });
  P.deck(9, 24, -35, 10, 8, { skin: 'crest', hold: 'none' });
  P.zip('slide', [12, 24, -33], [28, 12, -24], { shortcut: true });
  P.zip('T-S', [5, 24, -33], [-2, 0, 28], { shortcut: true });
  P.zip('C-A', [-33, 12, -12], [-24, 0, 22], { shortcut: true });
  // the banner walk a quest can hang right across the fair
  P.add({ k: 'bridge', id: 'q_bonus', a: [-14, 12, -12], b: [24, 12, -16], w: 3, sag: 0, skin: 'coaster', style: 'planks', on: false, shortcut: true });

  // booths, shies and prizes you walk round
  const stall = (x, y, z, col, face) => P.prop(x, y, z, 1.6, 2.2, 3, (px, py, pz, a) => {
    a.box(px, py + .55, pz, 1.5, 1.1, 2.9, '#8a4a2a', 'wood'); a.box(px + face * .76, py + .7, pz, .06, .6, 2.7, col, 'cloth');
    for (const e of [-1.35, 1.35]) a.box(px - face * .5, py + 1.8, pz + e, .18, 2.6, .18, '#e8d8b8', 'wood');
    for (let i = 0; i < 7; i++) a.box(px + face * .1, py + 3.25 - .03 * (i % 2), pz - 1.5 + i * .5, 2.1, .16, .48, i % 2 ? col : '#f4e8d0', 'cloth', 0, 0, -face * .22);
    for (let i = 0; i < 4; i++) a.box(px, py + 1.34, pz - .9 + i * .6, .42, .46, .4, ['#ff5ad8', '#5ad8ff', '#ffd23d', '#8aff8a'][i], 'fur');
    a.glow(px + face * 1.1, py + 3.05, pz, .16, .16, 3, '#ffd27a');
  });
  stall(-33, 0, 12, '#c8243a', 1); stall(-33, 0, 17, '#2a3a8a', 1); stall(-33, 0, 22, '#3a9a6a', 1);
  stall(-18, 0, 29, '#e8a82a', -1); stall(-12, 0, 13, '#8a3ac8', -1); stall(12, 0, 24, '#2a8ac8', -1);
  const bumper = (x, y, z, col, turn) => P.prop(x, y, z, 1.7, 1, 1.7, (px, py, pz, a) => {
    a.box(px, py + .3, pz, 1.7, .36, 1.3, '#2a2438', 'metal', 0, turn, 0); a.box(px, py + .62, pz, 1.35, .46, 1.0, col, 'metal', 0, turn, 0); a.box(px, py + .95, pz, .5, .3, .9, tone(col, .7), 'cloth', 0, turn, 0); a.box(px, py + 1.9, pz, .08, 1.7, .08, '#c8ccd8', 'metal', .14, turn, 0); a.glow(px, py + 2.75, pz, .22, .22, .22, '#8affff');
  });
  bumper(-22, 0, 33, '#d8344a', .5); bumper(8, 0, 36, '#2a7ad8', -.9); bumper(20, 0, -6, '#e8a82a', .9); bumper(-36, 0, 3, '#8a3ac8', .2);
  const tree = (x, y, z, s = 1) => P.prop(x, y, z, 1.2, 4 * s, 1.2, (px, py, pz, a) => {
    a.box(px, py + s, pz, .5, 2 * s, .5, '#4a3028', 'bark');
    for (let k = 0; k < 4; k++) a.box(px, py + (2 + k * .75) * s, pz, (2.6 - k * .6) * s, .8 * s, (2.6 - k * .6) * s, k % 2 ? '#2a6a58' : '#1e5448', 'leaf', 0, k * .7, 0);
  });
  [[-30, 0, -4], [36, 0, 8], [-28, 0, 30], [-14, 0, 37], [6, 0, 37], [22, 0, -8], [34, 6, 20], [34, 6, 6], [-34, 12, -32], [36, 12, -30], [36, 12, -16], [-32, 0, 7]].forEach(([x, y, z], i) => tree(x, y, z, .8 + hash(i) * .5));
  P.prop(32, 6, 17, 2.4, 2.6, 2.4, (x, y, z, a) => {                  // the big prize
    const c = '#e878b8'; a.box(x, y + .7, z, 1.9, 1.4, 1.5, c, 'fur'); a.box(x, y + 1.95, z, 1.4, 1.1, 1.2, c, 'fur');
    for (const e of [-.55, .55]) { a.box(x + e, y + 2.65, z, .45, .45, .4, tone(c, .8), 'fur'); a.box(x + e * 1.9, y + .8, z - .2, .5, .9, .6, c, 'fur', 0, 0, e); a.box(x + e, y + .2, z - .9, .6, .5, .8, tone(c, .85), 'fur'); a.glow(x + e * .55, y + 2.05, z - .62, .14, .14, .04, '#1a0a20'); }
    a.box(x, y + 1.45, z - .7, .9, .25, .2, '#ffd23d', 'cloth');
  });
  P.prop(-32, 12, -14, .9, 2.9, .9, (x, y, z, a) => { a.box(x, y + .6, z, 1, 1.2, 1, '#3a1a5a', 'wood'); a.box(x, y + 1.85, z, .8, 1.3, .8, '#8ad8ff', 'metal'); a.box(x, y + 1.75, z - .1, .4, .55, .3, '#d8a878', 'cloth'); a.box(x, y + 2.17, z - .1, .55, .24, .4, '#c8243a', 'cloth'); a.box(x, y + 2.65, z, 1.1, .3, 1.1, '#ffd23d', 'metal'); a.glow(x, y + 3, z, .3, .3, .3, '#ff5ad8', 0, .78, .78); });

  stall(12.6, 6, 18.6, '#c8243a', 1); stall(12.6, 6, 6.4, '#2a3a8a', 1);
  bumper(32.6, 6, 2, '#3a9a6a', .7); bumper(12, 6, 1, '#d8344a', -.4);
  // the coconut shy and the strength bell on the coaster hill
  P.prop(-34.6, 12, -22, 1.2, 1.6, 3.2, (x, y, z, a) => { a.box(x, y + .15, z, 1.2, .3, 3.2, '#7a4a2a', 'wood'); for (let i = -1; i <= 1; i++) { a.box(x, y + .8, z + i, .18, 1.1, .18, '#e8d8b8', 'wood'); a.box(x, y + 1.55, z + i, .5, .5, .5, '#7a5232', 'fur', i, 0, .3); } a.box(x - .6, y + 1.5, z, .12, 2.4, 3.4, '#3a2a6a', 'cloth'); });
  P.prop(-18, 12, -12.4, 1.4, 4, 1, (x, y, z, a) => { a.box(x, y + .25, z, 1.6, .5, 1.1, '#6a4a2a', 'wood'); a.box(x, y + 2.6, z, .5, 4.4, .3, '#c8243a', 'wood'); for (let i = 0; i < 6; i++) a.glow(x, y + .9 + i * .65, z + .18, .5, .14, .06, ['#8aff8a', '#8aff8a', '#ffd23d', '#ffd23d', '#ff5a5a', '#ff5a5a'][i]); a.box(x, y + 5, z, 1, .8, .8, '#e8b83a', 'metal'); });

  // the ticket kiosk in the middle of the way: you walk round it
  P.prop(-10, 0, 19.8, 3.6, 4, 4.4, (x, y, z, a) => { a.box(x, y + 1.2, z, 3.4, 2.4, 4.2, '#2a3a8a', 'wood'); for (let i = -2; i <= 2; i++) { a.box(x + i * .68, y + 2.75, z, .66, .5, 4.6, i % 2 ? '#c8243a' : '#f4e8d0', 'cloth'); } for (let k = 0; k < 3; k++) a.box(x, y + 3.15 + k * .34, z, 2.8 - k * .9, .36, 3.6 - k * 1.1, k % 2 ? '#f4e8d0' : '#c8243a', 'cloth'); for (const s of [-1, 1]) { a.glow(x, y + 1.6, z + s * 2.12, 1.8, 1, .06, '#ffd27a'); a.glow(x + s * 1.72, y + 1.6, z, .06, 1, 2.2, '#ffd27a'); } a.glow(x, y + 4.4, z, .5, .5, .5, '#ff5ad8'); });

  // a mirror maze front on the knoll, over the ghost tunnel
  P.prop(23, 6, 2.8, 10, 4, 2.6, (x, y, z, a) => { a.box(x, y + 1.8, z, 9.8, 3.6, 2.2, '#2a3a8a', 'wood'); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) { a.box(x + i * 1.12, y + 1.5, z + s * 1.12, .9, 2.6, .08, i % 2 ? '#d8f8ff' : '#a8c8e8', 'metal'); a.glow(x + i * 1.12, y + 3.1, z + s * 1.18, .3, .3, .06, ['#ff5a5a', '#ffd23d', '#5ad8ff', '#8aff8a', '#ff8ae8'][(i + 4) % 5]); } a.box(x, y + 3.85, z, 10.2, .5, 2.8, '#c8243a', 'cloth'); a.box(x, y + 4.4, z, 7, .6, 1.8, '#f4e8d0', 'cloth'); });

  // the unclaimed prizes, piled where the ramp tops out
  P.prop(30.4, 12, -17, 5, 3, 2.4, (x, y, z, a) => { const c = ['#e878b8', '#5ad8ff', '#ffd23d', '#8aff8a', '#c87aff']; for (let i = 0; i < 9; i++) { const dx = (i % 4) * 1.25 - 1.9 + (i > 3 ? .5 : 0), dy = i > 6 ? 2.1 : i > 3 ? 1.35 : .55; a.box(x + dx, y + dy, z + (i % 2) * .3 - .15, 1.1, 1.05, 1.3, c[i % 5], i % 2 ? 'fur' : 'cloth', 0, i * .5, 0); a.box(x + dx, y + dy + .56, z + (i % 2) * .3 - .15, .3, .12, 1.36, '#f4e8d0', 'cloth', 0, i * .5, 0); } });

  const sites = {
    a: site(-24, 0, 18, 14, 12), b: site(22, 6, 12, 14, 12), c: site(-24, 12, -22, 14, 12), top: site(9, 24, -35, 8, 6),
    lm: site(-.4, 0, -19, 3, 3), hide: site(21, 0, 1, 6, 4), npc: site(-10.4, 0, 31, 2, 2), s0: site(10, 0, -10, 1, 1), s1: site(-4, 0, 9, 1, 1)
  };
  const map = {
    id: 'carnival', name: 'The Carnival After Midnight', line: 'The rides are running. Nobody can get off.', cast: 'carnival', feel: 'wacky', style: 'walkways', arriveName: 'The ticket arch', homeHint: 'Push through the turnstile',
    theme: { sky: ['#0a0420', '#5a2a6a'], fog: [52, 165], sun: '#e8d0ff', light: [.82, .74, .98], air: ['#ffd27a', '#ff5ad8'], abyss: { type: 'dark', colors: ['#12082a', '#2a104a', '#ffd27a'] } },
    floorY: -8,
    palette: { top: '#8a5a54', side: '#5a2e40', under: '#34182c', trim: '#ffd23d', pattern: 'wood' },
    skins: {
      ramp: { top: '#b88a5c', side: '#7a5238', under: '#4a3020', trim: '#ffd27a', pattern: 'sand' },
      tent: { top: '#c8a86a', side: '#c8243a', under: '#5a1430', trim: '#ffd23d', pattern: 'cloth', wall: '#c8344a' },
      ghost: { top: '#3f7a54', side: '#4a5a5a', under: '#1c2428', trim: '#8affb0', pattern: 'stone', wall: '#4a5a62' },
      carA: { top: '#e8b83a', side: '#a8243a', under: '#5a1430', trim: '#fff2a8', pattern: 'metal' },
      carB: { top: '#48c0c8', side: '#2a3a8a', under: '#161e48', trim: '#d8ffff', pattern: 'metal' },
      coaster: { top: '#c85a4a', side: '#8a2a30', under: '#501820', trim: '#f4e8d0', pattern: 'wood' },
      crest: { top: '#d8a848', side: '#a85a24', under: '#5a2c14', trim: '#fff2a8', pattern: 'wood' },
      helter: { top: '#f4e8d0', side: '#c8243a', under: '#6a1020', trim: '#ffd23d', pattern: 'wood' }
    },
    start: [-6, 0, 32], exit: [31, 12, -22],
    checkpoints: [[-6, 0, 32], [-24, 0, 18], [22, 6, 12], [-24, 12, -22], [9, 24, -35], [31, 12, -22], [-4, 0, -2], [21, 0, 1]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: -17.5, y: 12, z: -20, w: 4, yaw: PI / 2, needs: ['a', 'b'], any: true }, { id: 'g2', x: -12.7, y: 12, z: -33.5, w: 3, yaw: 2.28, needs: ['c'] }],
    zones: [{ x: -6, y: 0, z: 32, r: 5, yaw: -.12, pitch: .34, dist: 6 }, { x: -.4, y: 0, z: -19, r: 4, yaw: .12, pitch: .3, dist: 11 }, { x: 9, y: 24, z: -35, r: 5, yaw: -.6, pitch: .6, dist: 9 }],
    secrets: [[32, 0, 1], [12, 24, -37], [-9, 0, -8]],
    chests: [[32.6, 0, 2.4], [12.4, 24, -38], [-10, 0, -8.4], [36, 12, -23]],
    props: ['striped stall', 'big top', 'bulb arch', 'giant plush prize', 'bumper car husk', 'ghost tunnel', 'helter-skelter'],
    mechanic: { id: 'ferris', family: 'turning ride' },
    find: { id: 'fortune', name: 'The Fortune Booth', at: [-32, 12, -16], r: 2, v: 'PICK', p: { at: { x: -30.4, y: 12, z: -15 }, options: [{ icon: 'star', right: true }, { icon: 'skull' }, { icon: 'moon' }] } },
    walkFlags: [], walkSpots: {},
    tour: [[-6, 0, 24], [-18, 0, 18], '@a', [-13, 0, 16], [-7, 0, 16], [-4, 0, 22], 'ramp1', '@b', [30, 6, -2], 'ramp3:back', [21, 6, 1], [30, 6, -2], 'ramp3', [27, 12, -18], [31, 12, -22]]
  };
  finish(map, P, [-6, 0, 36.8], [31, 12, -28]);

  map.art = artOf(map, P, (art, K) => {
    const R = art.R, red = '#c8243a', cream = '#f4e8d0', blue = '#2a3a8a', gold = '#ffd23d', lamps = ['#ff5a5a', '#ffd23d', '#5ad8ff', '#8aff8a', '#ff8ae8'];
    drawLand(art, T, {
      ground: { top: ['#3f7a54', '#468258'], side: ['#6a4060', '#583456', '#74486a'], lip: '#6ab070' },
      grass: { top: ['#3f7a54', '#478458'], side: ['#6a4060', '#583456'], lip: '#6ab070', kind: 'leaf', fleck: [.22, '#ffd27a', '#8ad88a', '#ff9ad0'] },
      dirt: { top: ['#a87850', '#9c6e4a'], side: ['#7a5038', '#684430'], lip: '#c8986a', kind: 'sand', fleck: [.16, '#ffe9b0', '#ff9ab0', '#8ad8ff'] },
      hill: { top: ['#2a5c4c', '#326652'], side: ['#4a2e54', '#3c2448', '#563660'], lip: '#4a8a66', kind: 'leaf' },
      knoll: { top: ['#4a8a5c', '#549464'], side: ['#8a4a54', '#74384c', '#9a5a58'], lip: '#8ac878', kind: 'leaf', fleck: [.2, '#fff2a8', '#ff9ad0'] },
      crest: { top: ['#b8864a', '#aa7a44'], side: ['#8a4a54', '#74384c', '#9a5a58'], lip: '#ffd27a', kind: 'sand' }
    }, (x, y, z, n, dx, dz, r, skin) => {                  // bulbs strung along the knoll and hill brows
      if (skin !== 'hill' && y - n > 3) K.glow(x - dx * .9, y - .5 - r * .3, z - dz * .9, .24, .24, .24, lamps[(Math.round(x + z) % 5 + 5) % 5]);
    });
    for (const [a, b, w] of dirtRamps) { packRamp(art, a, b, w, base, ['#7a5038', '#684430']); K.edge([a, b], w / 2 + .15, 3, (x, y, z) => { K.box(x, y + .45, z, .16, 1.1, .16, cream, 'wood'); K.glow(x, y + 1.08, z, .22, .22, .22, lamps[(Math.round(x + z) % 5 + 5) % 5]); }); }
    // pine woods round the rim
    for (let i = 0; i < 150; i++) {
      const t = i / 150 * TAU, rr = .93 + (i % 3) * .025, c = Math.cos(t), s = Math.sin(t), m = 45 * rr / Math.pow(c * c * c * c + s * s * s * s, .25), x = clamp(c * m, -43, 43), z = clamp(s * m, -43, 43), y = T.at(x, z);
      if (y === null) continue;
      const h = 1.6 + R() * 2.6;
      for (let k = 0; k < 3; k++) K.box(x, y + .5 + k * h * .36, z, h * (.8 - k * .22), h * .42, h * (.8 - k * .22), k % 2 ? '#24604e' : '#1a4a42', 'leaf', R());
    }
    // the big top: a striped roof ring held open on four masts, and the sawdust ring inside
    for (let i = 0; i < 40; i++) {
      const t = i / 40 * TAU, c = i % 2 ? red : cream, sx = Math.sin(t), sz = Math.cos(t);
      for (let k = 0; k < 3; k++) { const r = 9.6 - k * 1.7; K.box(-4 + sx * r, 7 + k * 1.5, -2 + sz * r, TAU * r / 40 + .1, .5, 1.9, c, 'cloth', t, -.62); }
      K.box(-4 + sx * 9.9, 5.9, -2 + sz * 9.9, 1.1, .8, .16, i % 2 ? cream : red, 'cloth', t); K.glow(-4 + sx * 10.3, 6.5, -2 + sz * 10.3, .26, .26, .26, lamps[i % 5], t);
    }
    for (const [x, z] of [[-12.4, -10.4], [4.4, -10.4], [-12.4, 6.4], [4.4, 6.4]]) { K.box(x, 6, z, .5, 12, .5, gold, 'metal'); K.box(x + .7, 11.6, z, 1.2, .8, .1, red, 'cloth'); }
    K.box(-4, 13.5, -2, .4, 6, .4, gold, 'metal'); K.box(-3, 16, -2, 1.8, 1.1, .1, red, 'cloth'); K.glow(-4, 16.8, -2, .6, .6, .6, gold, .7, .7);
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; K.decal(-4 + Math.sin(t) * 2.6, 0, -2 + Math.cos(t) * 2.6, .5, 5, i % 2 ? red : cream, t, .02 + i * .001); }
    K.paintRing(-4, 0, -2, 5.6, red, 34, .34, .04); K.paintRing(-4, 0, -2, 6.3, cream, 38, .22, .044);
    // the midway floor: chalked rings in the site, pennants from pole to pole
    K.paintRing(-24, 0, 18, 5.8, gold, 34, .22, .02); K.paintRing(-24, 0, 18, 2.4, cream, 16, .18, .024);
    const bunting = (p, q, sag = .9) => {
      const n = Math.max(6, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / .9)), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]);
      K.string(p, q, n, sag, (x, y, z, i) => { art.box(x, y, z, .07, .07, .5, cream, 'cloth', 0, yaw, 0); if (i % 2) art.box(x, y - .26, z, .3, .4, .06, lamps[i % 5], 'cloth', 0, yaw + PI / 2, .78); else art.glow(x, y - .16, z, .16, .2, .16, lamps[(i >> 1) % 5]); });
    };
    const posts = (list, y) => { for (const [x, z] of list) { art.box(x, y + 2.6, z, .2, 5.2, .2, cream, 'wood'); art.glow(x, y + 5.35, z, .34, .34, .34, gold, 0, .7, .7); } for (let i = 0; i + 1 < list.length; i++) bunting([list[i][0], y + 5, list[i][1]], [list[i + 1][0], y + 5, list[i + 1][1]]); };
    posts([[-32, 25.6], [-32, 9], [-18, 9]], 0); posts([[-12.4, 26], [-32, 25.6]], 0); posts([[-10, 26], [-2, 26]], 0);
    posts([[12, 20.6], [32, 20.6], [34.6, 8]], 6); posts([[-34.6, -11.4], [-34.6, -28]], 12); posts([[25, -31], [37, -31], [37, -15]], 12);
    // THE LANDMARK: the great wheel, turning in step with its gondolas
    const big = art.group(wheel.cx, wheel.cy, wheel.z - 2.1, (b, l) => {
      for (const rr of [13.4, 9]) for (let i = 0; i < 48; i++) { const t = i / 48 * TAU; b.box(Math.sin(t) * rr, -Math.cos(t) * rr, rr > 10 ? 0 : -.1, TAU * rr / 48 + .08, rr > 10 ? .36 : .22, .24, rr > 10 ? cream : '#c8ccd8', 'metal', 0, 0, t); if (rr > 10) l.box(Math.sin(t) * (rr + .45), -Math.cos(t) * (rr + .45), .1, .36, .36, .2, lamps[i % 5], 'plain', 0, 0, t); }
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.box(Math.sin(t) * 6.7, -Math.cos(t) * 6.7, -.05 - (i % 2) * .02, .18, 13.4, .14, i % 2 ? '#c8ccd8' : red, 'metal', 0, 0, t); l.box(Math.sin(t) * 4, -Math.cos(t) * 4, .06, .2, .2, .1, lamps[(i + 2) % 5]); }
      b.box(0, 0, .05, 2.6, 2.6, .4, red, 'metal', 0, 0, PI / 4); b.box(0, 0, .1, 2.3, 2.3, .4, gold, 'metal'); l.box(0, 0, .34, 1, 1, .08, '#fff6c8', 'plain', 0, 0, PI / 4);
    });
    art.anim((dt, t) => { const q = t % 44, n = Math.floor(q / wheel.leg), r = q - n * wheel.leg; big.rotation.z = (n + (r < wheel.stop ? 0 : smooth((r - wheel.stop) / (wheel.leg - wheel.stop)))) * PI / 4; });
    for (const e of [-1, 1]) art.box(wheel.cx + e * 4, 3.6, wheel.z - 3.6, .8, 17.6, .8, '#c8ccd8', 'metal', 0, 0, e * .44);
    art.box(wheel.cx, wheel.cy, wheel.z - 2.8, .9, .9, 2.4, '#8a8a98', 'metal');
    // the helter-skelter's tower
    for (let y = base, i = 0; y < 27; y += 2.6, i++) K.drum(-6, y, -35, Math.min(27, y + 2.6), 2.7, i % 2 ? red : cream, 'wood');
    for (const [y, r, c] of [[27, 3.6, red], [28, 2.8, cream], [29, 2, red], [30, 1.2, cream], [31, .5, gold]]) K.drum(-6, y, -35, y + 1.02, r, c, 'cloth');
    K.glow(-6, 33, -35, .5, 1.2, .5, gold);
    // the carousel on its knoll: a scalloped crown high overhead on gold poles, horses flying round
    for (const t of [.8, 2.35, 3.95, 5.5]) K.box(22 + Math.sin(t) * 11, 11, 12 + Math.cos(t) * 11, .4, 10, .4, gold, 'metal');
    for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, x = 22 + Math.sin(t) * 10.8, z = 12 + Math.cos(t) * 10.8, c = i % 2 ? red : cream; K.box(x, 15.8, z, 1.75, .8, .2, c, 'cloth', t); K.box(x, 15.2, z, 1, .45, .18, c, 'cloth', t); K.glow(x, 16.4, z, .24, .24, .24, lamps[i % 5], t); }
    const herd = art.group(22, 6, 12, (b, l) => {
      for (let i = 0; i < 8; i++) {
        const t = i / 8 * TAU, x = Math.sin(t) * 10.4, z = Math.cos(t) * 10.4, c = ['#f4f0e8', '#e8a0c0', '#a8d8e8', '#e8d08a'][i % 4], y = 5.6 + (i % 2) * .5, f = t + PI / 2;
        const P_ = (lx, ly, lz, w, h, d, col, kind = 'plain') => b.box(x + lx * Math.cos(f) + lz * Math.sin(f), y + ly, z - lx * Math.sin(f) + lz * Math.cos(f), w, h, d, col, kind, 0, f, 0);
        P_(0, 0, 0, .7, .7, 1.6, c, 'fur'); P_(0, .55, .8, .45, .9, .5, c, 'fur'); P_(0, 1.05, 1.1, .42, .42, .8, c, 'fur'); P_(0, 1.0, .65, .16, .8, .4, gold, 'fur'); P_(0, .5, 0, .8, .14, .6, red, 'cloth');
        for (const [lx, lz] of [[-.25, .6], [.25, .7], [-.25, -.6], [.25, -.65]]) P_(lx, -.6, lz, .18, .7, .18, c, 'fur');
        P_(0, 1.7, 0, .1, 3, .1, gold, 'metal');
      }
    });
    art.anim((dt, t) => { herd.rotation.y = t * TAU / 26; herd.position.y = 6 + Math.sin(t * 1.7) * .25; });
    const star = (x, y, z, r, c1, c2) => {
      for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, long = i % 2 ? .62 : 1; for (let k = 0; k < 5; k++) { const dd = r * long * (.28 + k * .16); K.decal(x + Math.sin(t) * dd, y, z + Math.cos(t) * dd, r * .15 * (1 - k * .19), r * long * .17, i % 2 ? c2 : c1, t, .03 + i * .001); } }
      K.paintRing(x, y, z, r * 1.08, c1, 30, .2, .034); K.decal(x, y, z, r * .3, r * .3, c2, PI / 4, .044);
    };
    star(22, 6, 12, 5, red, '#3a5a9a'); star(-24, 12, -22, 4.4, red, cream); star(31, 12, -22, 3, '#8aff8a', cream); star(9, 24, -35, 2.8, red, cream);
    // the ghost ride: a grinning face over each mouth, green eyes and old rails inside
    for (const [x, s] of [[7.4, -1], [36.6, 1]]) {
      art.box(x, 4.9, 1, .5, 1.6, 5.2, '#5a6a68', 'bone');
      for (const e of [-1, 1]) { art.glow(x + s * .3, 5.1, 1 + e * 1.2, .1, .5, .8, '#8affb0', 0, 0, 0); art.box(x, 1.8, 1 + e * 2.6, .7, 3.6, .6, '#3a4a48', 'bone'); }
      for (let i = 0; i < 6; i++) art.box(x + s * .1, 3.8, -.3 + i * .52, .16, .5, .26, cream, 'bone', (i % 2 - .5) * .3, 0, 0);
    }
    for (let i = 0; i < 14; i++) { const x = 11 + i * 1.6, z = i % 2 ? -1.4 : 3.4; K.glow(x, 1.6 + (i % 3) * .5, z, .14, .14, .08, '#8affb0'); K.glow(x + .34, 1.6 + (i % 3) * .5, z, .14, .14, .08, '#8affb0'); }
    for (const e of [-.6, .6]) K.decal(21, 0, 1 + e, 25, .14, '#8a98a8', 0, .025);
    for (let i = 0; i < 20; i++) K.decal(9 + i * 1.3, 0, 1, .3, 1.8, '#4a3426', 0, .018);
    // the trampoline
    K.paintRing(38, 0, 12, 1.5, red, 18, .4, .06); K.decal(38, 0, 12, 2, 2, '#1a1a2a', PI / 4, .08); K.lit(38, 0, 12, .8, .8, gold, 0, .1);
    // lamp posts, balloons
    for (const [x, y, z, c] of [[-15, 0, 9.6, '#ff8ae8'], [-1, 0, 20, gold], [12, 0, 26, '#5ad8ff'], [-20, 0, -8, gold], [33, 0, -6, '#8aff8a'], [10.5, 6, 20, gold], [-15.4, 12, -28, '#5ad8ff']]) {
      art.box(x, y + 1.7, z, .16, 3.4, .16, '#c8ccd8', 'metal'); art.glow(x, y + 3.6, z, .55, .55, .55, c, 0, .6, .6);
    }
    for (let i = 0; i < 30; i++) {
      const q = [[-33, 0, 7], [33, 6, -1], [-35, 12, -20], [13, 0, 37], [-16, 0, 34], [37, 12, -20], [5, 0, 8]][i % 7], x = q[0] + R() - .5, z = q[2] + R() - .5, c = lamps[i % 5], h = 3.4 + R() * 2.4;
      K.beam([x, q[1], z], [x + (R() - .5), q[1] + h, z + (R() - .5)], .05, cream); K.ball(x + (R() - .5), q[1] + h + .4, z, .34 + R() * .12, c, 'cloth');
    }
    // the two gates: a lit marquee over the forecourt fence and another over the way to the helter-skelter
    for (const g of map.gates) {
      const c = Math.cos(g.yaw), s = Math.sin(g.yaw), half = g.w / 2 + .9;
      for (const e of [-1, 1]) { const x = g.x + c * e * half, z = g.z - s * e * half; for (let i = 0; i < 7; i++) art.box(x, g.y + .5 + i, z, .5, 1.02, .5, i % 2 ? red : cream, 'wood', 0, g.yaw, 0); art.glow(x, g.y + 7.3, z, .5, .5, .5, gold, 0, .7, .7); }
      art.box(g.x, g.y + 6.2, g.z, half * 2 + .6, 1.1, .3, red, 'cloth', 0, g.yaw, 0);
      for (let i = -4; i <= 4; i++) for (const f of [-.2, .2]) art.glow(g.x + c * i * half / 4.4 + s * f, g.y + 6.2 + (i % 2) * .16, g.z - s * i * half / 4.4 + c * f, .26, .26, .1, lamps[(i + 4) % 5], 0, g.yaw, 0);
    }
    // the netting itself: tarred ropes between striped poles
    for (const [a, b, h] of nets) {
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), n = Math.ceil(L / 1.8);
      for (let y = 1.2; y < h; y += 1.5) art.box((a[0] + b[0]) / 2, a[1] + y, (a[2] + b[2]) / 2, .06, .06, L, '#8a7aa8', 'cloth', 0, yaw, 0);
      for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[2] + (b[2] - a[2]) * i / n; art.box(x, a[1] + h / 2, z, .1, h, .1, i % 4 ? '#8a7aa8' : cream, 'cloth'); if (i % 4 === 0) art.glow(x, a[1] + h + .25, z, .3, .3, .3, lamps[i % 5]); }
    }
    art.box(-13.4, 19.6, -12.8, .3, 15.2, .3, cream, 'wood'); art.glow(-13.4, 27.4, -12.8, .34, .34, .34, gold, 0, .7, .7);      // the hung net's north pole
    // the ticket arch you came by, and the turnstile home
    const arch = (x, y, z, yaw) => K.archway(x, y, z, yaw, (px, py, pz, i) => { K.raw.box(px, py, pz, .8, 1, .8, i % 2 ? red : cream, 'wood'); K.raw.glow(px, py, pz + .46, .2, .2, .1, lamps[i % 5]); }, (px, py, pz, i) => { art.box(px, py, pz, 1.15, .7, .7, i % 2 ? gold : red, 'wood', 0, yaw, 0); art.glow(px, py + .55, pz, .3, .3, .3, lamps[(i + 3) % 5], 0, .7, .7); });
    arch(-6, 0, 36.8, PI); arch(31, 12, -28, 0);
    // far off: other tents, a moon
    for (let i = 0; i < 18; i++) {
      const t = i / 18 * TAU + .2, dd = 66 + hash(i, 3) * 22, x = Math.sin(t) * dd, z = Math.cos(t) * dd, y = -4 + hash(i, 5) * 10, s = 6 + hash(i, 7) * 7;
      art.far(x, y - 6, z, s * 2, 12, s * 2, '#1c3a3a', 'leaf', 0, t, 0);
      for (let k = 0; k < 4; k++) art.far(x, y + k * s * .24, z, s * (1 - k * .24), s * .25, s * (1 - k * .24), k % 2 ? '#e8d0c0' : i % 2 ? '#8a2a48' : '#34448a', 'cloth', 0, t, 0);
      art.far(x, y + s * 1.2, z, .5, 1.6, .5, gold);
    }
    art.far(-62, 50, -86, 8, 8, 2, '#fff2d8'); art.far(-62, 50, -85.6, 6, 10, 2, '#fff2d8'); art.far(-62, 50, -85.3, 10, 6, 2, '#fff2d8');
    // the coaster: two red rails on a white trestle round the back of the fair, a cart for ever on it
    const rail = [[-42, 14, 6], [-43, 20, -16], [-37, 27, -37], [-20, 22, -44], [-4, 31, -44], [16, 24, -43], [34, 30, -37], [43, 18, -22], [42, 13, 2], [42, 12, 24]];
    for (let i = 0; i + 1 < rail.length; i++) {
      const a = rail[i], b = rail[i + 1], L = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L;
      for (const s of [-.6, .6]) K.beam([a[0] + nx * s, a[1], a[2] + nz * s], [b[0] + nx * s, b[1], b[2] + nz * s], .26, red, 'metal');
      for (let u = 0; u < 1; u += 2.2 / L) K.box(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - .12, a[2] + (b[2] - a[2]) * u, 1.7, .14, .3, cream, 'wood', Math.atan2(b[0] - a[0], b[2] - a[2]));
      K.beam([a[0], (T.at(a[0], a[2]) ?? base), a[2]], [a[0], a[1], a[2]], .45, cream, 'wood');
    }
    const cart = art.group(0, 0, 0, (b, l) => { for (let k = 0; k < 3; k++) { b.box(0, .5, -k * 1.7, 1.5, .8, 1.4, k ? blue : red, 'metal'); b.box(0, 1.05, -k * 1.7 - .4, 1.3, .5, .3, gold, 'cloth'); l.box(0, .55, -k * 1.7 + .72, .5, .2, .04, '#fff2a8'); } });
    art.anim((dt, t) => { const u = (t * .62) % (rail.length - 1), i = u | 0, f = u - i, a = rail[i], b = rail[i + 1]; cart.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); cart.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]); cart.rotation.x = -Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])); });
    art.sparkle(-.4, 12, -23, 12, lamps, 5, -.3); art.sparkle(22, 10, 12, 9, [gold, cream], 4, .3); art.sparkle(21, 2, 1, 3, ['#8affb0'], 3, .4);
  });
  return map;
})();

/* ================================================================================================
   19  The Thousand Wheels: a mill valley stepping up in terraces, cut by a race you can swim. A loaf
       the size of a hill, paddle wheels for lifts, flour-sack balloons, a millstone island, houses
       adrift overhead and water that falls upwards.
   ================================================================================================ */
const wheels = (() => {
  const P = plan(), WATER = -1;
  const trails = {
    hill: [[-36, 0, 5], [-38, 4, -3], [-36, 8, -12]],
    road: [[40, 0, 40], [40, 4, 31], [34, 8, 22]],
    cutting: [[37, 8, -3], [39, 13, -14], [33, 18, -23]]
  };
  for (const [k, pts] of Object.entries(trails)) P.walks[k] = { pts };
  P.walks.cellar = { pts: [[42, 0, 12], [31, 0, 12]] };

  // crossings: the rolling pin over the race, the millstone island, the high planks by way of the race stack
  P.br('S-E', [5.4, 0, 30], [18, 0, 30], { skin: 'pin', w: 4, style: 'planks', sag: 0 });
  P.br('W-M', [-10.4, 0, 2.2], [-4.2, 3, 2.4], { skin: 'sluice', w: 3, style: 'planks', sag: 0 });
  P.br('M-E', [4.2, 3, 1.8], [10.6, 0, -1], { skin: 'sluice', w: 3, style: 'planks', sag: 0 });
  P.br('H-Y1', [-12.5, 8, -13], [-.5, 8, -11], { skin: 'sluice', w: 3, style: 'planks', sag: .2 });
  P.br('H-Y2', [4.2, 8, -10], [16.6, 8, -3], { skin: 'sluice', w: 3, style: 'planks', sag: .2 });
  // the high bridges to the clutch turret, by way of the needle
  P.br('C-T', [10, 18, -18.6], [-3.8, 22, -22], { skin: 'loft', w: 3, style: 'planks', sag: .2 });
  P.br('C-T2', [-7.6, 22, -23.8], [-21.6, 26, -37.4], { skin: 'loft', w: 3, style: 'planks', sag: .2 });
  // the loaf that rose: a warm bridge of bread a quest can raise from the west hill to the terrace
  P.add({ k: 'bridge', id: 'q_bonus', a: [-13, 8, -9], b: [16.5, 8, 5], w: 3, sag: 0, skin: 'bread', style: 'planks', on: false, shortcut: true });

  // two great paddle wheels: the sluice sends the race to one or the other, and only the fed wheel turns
  const orbit = (cx, cy, r, period, k) => ({ plane: 'x', cx, cy, r, period, phase: k * period / 4 });
  const paddle = (cx, cy, z, r, period, gate, skin) => Array.from({ length: 4 }, (_, k) => {
    const t = k * PI / 2;
    return P.deck(cx + Math.sin(t) * r, cy - Math.cos(t) * r, z, 3, 3, { skin, hold: 'none', thick: .4, orbit: orbit(cx, cy, r, period, k), ...gate });
  });
  const west = paddle(-21, 4, -6.6, 4, 16, { freeze: 'sluice' }, 'paddle');
  const east = paddle(22, 4, 25.4, 4, 16, { run: 'sluice' }, 'paddle2');
  P.ride('west', west[0], [-21, 0, -3.6], [-21, 0, -6.6], [-21, 8, -6.6], [-21, 8, -10]);
  P.ride('east', east[0], [22, 0, 28.4], [22, 0, 25.4], [22, 8, 25.4], [22, 8, 22]); P.walks.east.flag = 'sluice';
  // flour-sack balloons, a washing-net to climb, a puff of dough that throws you up the hill
  P.lift('sacks', { x: 27.5, y: 0, z: 35, w: 3.2, d: 3.2, look: 'balloon', color: '#f4ecd8', speed: 5, mode: 'call', pts: [[27.5, 12, 33], [27, 12, 26], [27, 8, 22]] });
  P.lift('rise', { x: 23, y: 18, z: -37.6, w: 3, d: 3, look: 'balloon', color: '#e8c890', speed: 4, mode: 'call', pts: [[23, 28, -37.6], [29.8, 26, -38]] });
  P.add({ k: 'climb', a: [-31, -8], b: [-26, -8], y0: 0, y1: 8, yaw: 0, style: 'web' });
  P.add({ k: 'climb', a: [32, -34], b: [37, -34], y0: 18, y1: 26, yaw: 0, style: 'cloth' });
  P.add({ k: 'pad', kind: 'mushroom', x: -15.5, y: 0, z: -1.5, to: [-15, 8, -11.5], r: 1.3 });
  P.zip('chute', [16, 18, -17.6], [4, 0, 24], { shortcut: true });
  P.zip('T-A', [-37, 26, -33], [-33, 0, 4], { shortcut: true });
  P.zip('X-B', [38, 26, -34.6], [37, 8, 4], { shortcut: true });
  // the bakers' pantry with its plate
  P.room(-37, 0, 24, 6, 8, { h: 4, roof: 'flat', skin: 'pantry', doors: [{ side: 'e', at: 0, w: 3, h: 3, when: { flag: 'pantry' } }] });

  const sack = (x, y, z, n = 3) => P.prop(x, y, z, 1.6, 1.4, 1.4, (px, py, pz, a) => {
    for (let i = 0; i < n; i++) { const dx = [-.36, .38, 0][i], dy = i === 2 ? .84 : .38; a.box(px + dx, py + dy, pz + (i === 2 ? 0 : (i - .5) * .12), .76, .8, .9, i === 1 ? '#e8d8b4' : '#f4e8c8', 'cloth', 0, i * .4, 0); a.box(px + dx, py + dy + .46, pz, .3, .2, .34, '#c8a878', 'cloth'); }
  });
  const basket = (x, y, z) => P.prop(x, y, z, 1.3, 1, 1.3, (px, py, pz, a) => { a.box(px, py + .3, pz, 1.1, .6, 1.1, '#b8864a', 'wood', 0, .5, 0); a.box(px, py + .66, pz, 1.3, .14, 1.3, '#8a5a2a', 'wood', 0, .5, 0); a.box(px, py + .84, pz, .9, .34, .9, '#f4e4bc', 'cloth', 0, .5, 0); });
  const paddles = (x, y, z) => P.prop(x, y, z, 1.2, 3, .6, (px, py, pz, a) => { for (const e of [-.34, .34]) { a.box(px + e, py + 1.4, pz, .12, 2.6, .12, '#c89a5a', 'wood', 0, 0, e * .25); a.box(px + e * 1.9, py + 2.8, pz, .66, .9, .1, '#d8b070', 'wood', 0, 0, e * .25); } a.box(px, py + .25, pz, 1.2, .5, .5, '#6a4a30', 'wood'); });
  sack(-35, 0, 11); sack(-35, 0, 15); basket(-17, 0, 9); paddles(-18, 0, 22.6); sack(-20, 0, 26, 2); basket(-33, 0, 33);
  sack(18, 8, 4.4, 2); basket(18.4, 8, 21); paddles(38, 8, 17); sack(38, 8, 11);
  sack(9.6, 18, -20); basket(37, 18, -27); paddles(37.4, 18, -23); sack(-17, 8, -30); basket(-37, 8, -24); sack(20, 0, -12); basket(27, 0, -10);
  // a mill cottage: stone walls, a red roof, a lit window
  const house = (x, y, z, w, d, roof = '#a8483a') => P.prop(x, y, z, w, 3.4, d, (px, py, pz, a) => {
    a.box(px, py + 1.2, pz, w, 2.4, d, '#d8c8a8', 'stone'); a.box(px, py + .2, pz, w + .2, .4, d + .2, '#7a6a5a', 'stone');
    for (let k = 0; k < 4; k++) a.box(px, py + 2.6 + k * .5, pz, w + .5 - k * w * .24, .52, d + .5, tone(roof, 1 - k * .07), 'roof');
    a.box(px + w * .26, py + 4, pz - d * .2, .6, 2, .6, '#8a4a3a', 'brick'); a.box(px - w * .22, py + .9, pz + d / 2 + .02, 1, 1.8, .1, '#6a3c24', 'wood'); a.glow(px + w * .22, py + 1.4, pz + d / 2 + .03, .9, .9, .08, '#ffd66a');
  });
  house(-35, 0, -1.6, 4, 3.4); house(11, 18, -37.6, 4, 3.4, '#8a3a4a'); house(-6, 0, 40.4, 4.4, 4); house(-35, 8, -29, 5, 4, '#3a6a72'); house(37, 8, 21.4, 4, 3.6, '#3a6a72');
  const tree = (x, y, z, s) => P.prop(x, y, z, 1.2, 4 * s, 1.2, (px, py, pz, a) => {
    a.box(px, py + s, pz, .55, 2 * s, .55, '#6a4830', 'bark');
    a.box(px, py + 2.6 * s, pz, 2.6 * s, 1.5 * s, 2.6 * s, '#4a8a3a', 'leaf', 0, .5, 0); a.box(px, py + 3.5 * s, pz, 1.7 * s, 1.1 * s, 1.7 * s, '#6aa848', 'leaf', 0, 1.1, 0);
    for (let k = 0; k < 4; k++) a.box(px + Math.sin(k * 1.7) * 1.2 * s, py + (2.4 + (k % 2) * .8) * s, pz + Math.cos(k * 1.7) * 1.2 * s, .3, .3, .3, '#e8a83a', 'plain', .5, .5, 0);
  });
  [[-24, 0, 37], [-40, 0, 37], [-40, 0, 14], [-18, 0, -1.5], [20, 0, 41], [34, 0, 41], [-4, 0, 17], [-18, 8, -16], [-38, 8, -18], [13, 18, -38], [-30, 0, 30]].forEach(([x, y, z], i) => tree(x, y, z, .8 + hash(i, 3) * .5));
  P.prop(-27, 26, -34.4, 2.4, 2.2, 2.4, (x, y, z, a) => { a.box(x, y + .3, z, 1.4, .6, 1.4, '#6a6478', 'stone'); a.box(x, y + 1.2, z, .22, 1.4, .22, '#8a5a32', 'wood', .3, 0, 0); for (const yaw of [0, PI / 4]) a.box(x, y + 1.9, z, 1.3, .2, .24, '#c85a3a', 'metal', 0, yaw, 0); });   // the clutch
  // the old millstone stands on edge in the middle of the island: you walk round it
  P.prop(0, 3, -.6, 1.4, 4.4, 4, (x, y, z, a) => { for (let k = 0; k < 3; k++) a.box(x, y + 2.2, z, 1.2 - k * .02, 4.4, 1.9, '#b8ae9c', 'stone', k * PI / 3, 0, 0); a.box(x, y + 2.2, z, 1.5, 1, 1, '#4a4440', 'stone', .4, 0, 0); });
  // a flour barge wedged across the race
  P.prop(11, -4, 24.3, 11, 4.9, 5.6, (x, y, z, a) => {
    a.box(x, y + 3.2, z, 11, 1.4, 5.4, '#8a5a34', 'wood'); a.box(x, y + 4, z, 11.4, .3, 5.8, '#c89a5a', 'wood');
    for (let i = 0; i < 7; i++) a.box(x - 4.2 + i * 1.4, y + 4.55 + (i % 3 === 1 ? .2 : 0), z + (i % 3) * 1.5 - 1.5, 1.1, .8 + (i % 3 === 1 ? .4 : 0), 1.3, i % 2 ? '#e8d8b4' : '#f4ecd8', 'cloth', 0, i * .4, 0);
    a.box(x - 3, y + 6.2, z, .2, 3, .2, '#5a3a24', 'wood'); a.box(x - 2.2, y + 7, z, 1.5, 1.1, .08, '#c83a3a', 'cloth');
  });
  // a stack of spare millstones on the grinders' terrace
  P.prop(31, 8, 2.6, 4.2, 2.4, 2, (x, y, z, a) => { for (let i = 0; i < 4; i++) { const dx = [-1.2, .2, 1.3, -.4][i], h = i > 2 ? 1.6 : .55; for (const t of [0, PI / 4]) a.box(x + dx, y + h + t * .01, z, 1.5, 1.05, 1.5, i % 2 ? '#b8ae9c' : '#a89c8a', 'stone', 0, t + i, 0); a.box(x + dx, y + h + .56, z, .4, .08, .4, '#4a4440', 'stone'); } });

  const sites = {
    a: site(-26, 0, 17, 14, 14), b: site(31, 8, 13, 14, 12), c: site(21, 18, -26, 16, 12), top: site(-31, 26, -38, 8, 8),
    lm: site(0, 3, 3.6, 2, 2), hide: site(32, 0, 12, 8, 5), npc: site(-4, 0, 30, 2, 2), s0: site(-14, 0, 0, 1, 1), s1: site(15, 0, -4, 1, 1)
  };
  const map = {
    id: 'river_wheels', name: 'The Thousand Wheels', line: 'Half of them go forwards. Half go back.', cast: 'kitchen', feel: 'wacky', arriveName: 'The turning waterwheel', homeHint: 'Step between the paddles',
    theme: { sky: ['#4a7ac8', '#ffdca8'], fog: [56, 172], sun: '#fff0c0', light: [.8, .76, .66], air: ['#ffffff', '#f4ecd8'], abyss: { type: 'water', colors: ['#1c5668', '#2a8290', '#e0fff4'] } },
    floorY: -14,
    palette: { top: '#c4a27c', side: '#8a6a50', under: '#54402f', trim: '#f0dcae', pattern: 'wood' },
    skins: {
      meadow: { top: '#80b04a', side: '#a87858', under: '#54402f', trim: '#b8e068', pattern: 'leaf' },
      cliff: { top: '#a89078', side: '#8a7468', under: '#54402f', trim: '#d8c8a0', pattern: 'stone' },
      bank: { top: '#6a9c48', side: '#8a6a78', under: '#4a3440', trim: '#a8d060', pattern: 'leaf' },
      terrace: { top: '#c8a472', side: '#b86648', under: '#6a3428', trim: '#f0dcae', pattern: 'sand' },
      mill: { top: '#d4b484', side: '#a85a42', under: '#5e3024', trim: '#fff0c0', pattern: 'sand' },
      turret: { top: '#b4a890', side: '#77708a', under: '#443e56', trim: '#ffd66a', pattern: 'brick' },
      crust: { top: '#d8943a', side: '#a86024', under: '#6a3a14', trim: '#ffe0a0', pattern: 'sand' },
      path: { top: '#d0ac74', side: '#8a6440', under: '#54402f', trim: '#f0dcae', pattern: 'sand' },
      bed: { top: '#2a5a60', side: '#4c5a62', under: '#2e424c', trim: '#7ac8c8', pattern: 'stone' },
      cellar: { top: '#9a8468', side: '#6a5248', under: '#34282a', trim: '#f4ecd8', pattern: 'brick' },
      sluice: { top: '#a8845c', side: '#6a4c34', under: '#3e2c20', trim: '#e8d0a0', pattern: 'wood' },
      pin: { top: '#e0b070', side: '#b87a40', under: '#7a4a24', trim: '#fff0d0', pattern: 'wood' },
      loft: { top: '#e0bc84', side: '#a8543c', under: '#5e3024', trim: '#fff0c0', pattern: 'wood' },
      paddle: { top: '#d8883a', side: '#8a4a24', under: '#502a14', trim: '#fff0c0', pattern: 'wood' },
      paddle2: { top: '#4aa0a8', side: '#2a6470', under: '#163a44', trim: '#e0fff4', pattern: 'wood' },
      pantry: { top: '#d8b078', side: '#8a5a40', under: '#503424', trim: '#ffe0b0', pattern: 'wood', wall: '#a86a48' },
      bread: { top: '#e8b05a', side: '#b86a24', under: '#7a4014', trim: '#fff0c0', pattern: 'sand' }
    },
    land: {
      cell: 1, box: [-44, -44, 44, 44], base: -10, y: -4, seed: 19, skin: 'bed', rock: 'cliff',
      ops: [
        // the valley walls, ragged, at the west and north
        { op: 'raise', shape: { line: [[-45, -2], [-45, -44]], w: 8, rough: .7 }, y: 32 },
        { op: 'raise', shape: { line: [[-20, -45], [26, -45]], w: 5, rough: .6 }, y: 30 },
        { op: 'raise', shape: { poly: [[-18, -46], [-9, -46], [-10, -34], [-18, -40]] }, y: 31 },
        // the two banks of the race (the bed between them is deep water), and the millstone island in its moat
        { op: 'paint', shape: { rect: [0, 0, 92, 92] }, walk: false },
        { op: 'raise', shape: { poly: [[-45, -45], [-11, -45], [-11, -27], [-3, -13], [-6, -9], [-10.3, -2], [-10.3, 6], [-6, 11], [6, 23], [8, 45], [-45, 45]], rough: .25 }, y: 0 },
        { op: 'raise', shape: { poly: [[-1, -45], [45, -45], [45, 45], [18, 45], [16, 22], [6, 11], [10.4, 4], [10.4, -2], [7, -8], [8, -13], [-1, -27]], rough: .25 }, y: 0 },
        { op: 'raise', shape: { at: [0, 1.6], r: 5.2 }, y: 3 },
        { op: 'paint', shape: { at: [0, 1.6], r: 5.5 }, skin: 'turret' },
        { op: 'paint', shape: { poly: [[-45, -45], [-9, -45], [-9, -12], [-10.6, -2], [-10.6, 6], [-6, 12], [5, 24], [7, 45], [-45, 45]] }, skin: 'meadow' },
        { op: 'paint', shape: { poly: [[-1, -45], [45, -45], [45, 45], [18, 45], [17, 22], [7, 11], [11, 4], [11, -2], [8, -8], [9, -13], [0, -27]] }, skin: 'meadow' },
        // the loaf that would not stop rising
        { op: 'raise', shape: { at: [-15, 37], r: 1.5 }, y: 4, edge: 'slope', run: 8 },
        { op: 'paint', shape: { at: [-15, 37], r: 6.6 }, skin: 'crust' },
        // the west hill, the grinders' terrace, the mill cliff, the turret crag and the bread shelf
        { op: 'raise', shape: { rect: [-41, -5, 4, 7] }, y: 30 },
        { op: 'raise', shape: { poly: [[-42, -8], [-13, -8], [-9.5, -14], [-8.5, -26], [-10, -34], [-42, -34]] }, y: 8 },
        { op: 'paint', shape: { rect: [-27, -21, 32, 28] }, skin: 'bank' },
        { op: 'raise', shape: { poly: [[16, -6], [44, -6], [44, 2], [40, 2], [40, 24], [16, 24]] }, y: 8 },
        { op: 'paint', shape: { rect: [30, 9, 30, 32] }, skin: 'terrace' },
        { op: 'raise', shape: { poly: [[8, -17], [45, -17], [45, -40], [8, -40]] }, y: 18 },
        { op: 'paint', shape: { rect: [26, -29, 36, 24] }, skin: 'mill' },
        { op: 'raise', shape: { rect: [-31, -39, 20, 12] }, y: 26 },
        { op: 'raise', shape: { rect: [-41.5, -36, 2, 5] }, y: 26 },                 // closes the slot between the turret and the west wall
        { op: 'raise', shape: { rect: [37.5, -39, 15, 10] }, y: 26 },
        { op: 'paint', shape: { rect: [-31, -39, 20, 12] }, skin: 'turret' }, { op: 'paint', shape: { rect: [37.5, -39, 15, 10] }, skin: 'turret' },
        { op: 'raise', shape: { at: [1.8, -10.6], r: 3.2 }, y: 8 },                    // the stack in the race
        { op: 'raise', shape: { at: [-6, -22], r: 2.9 }, y: 22 },                    // the needle
        { op: 'paint', shape: { at: [1.8, -10.6], r: 3.6 }, skin: 'turret' }, { op: 'paint', shape: { at: [-6, -22], r: 3.3 }, skin: 'turret' },
        // the gate cutting: the only way up to the mill, a slot through a buttress of brick
        { op: 'raise', shape: { poly: [[-22, -46], [-7, -46], [-8, -31], [-18, -32.5], [-22, -34]] }, y: 13 },
        { op: 'raise', shape: { rect: [38.75, -11.5, 12.5, 11] }, y: 23 },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.cutting },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.hill },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.road },
        // the flour cellar, tunnelled under the grinders' terrace from the east alley
        { op: 'cave', shape: { rect: [31.5, 12, 11, 8] }, y: 0, h: 5, skin: 'cellar' },
        { op: 'cave', pts: [[44, 0, 12], [36, 0, 12]], w: 4.5, h: 4.4, skin: 'cellar' }
      ]
    },
    flags: ['sluice', 'pantry'],
    volumes: [{ k: 'water', id: 'race', x: 1, z: 0, w: 34, d: 92, bed: -6, levels: [WATER], deep: 'swim' }],
    switches: [{ flag: 'sluice', k: 'lever', at: [36, 8, 6.5], mode: 'toggle' }, { flag: 'sluice', k: 'lever', at: [-24, 0, -1], mode: 'toggle' }, { flag: 'pantry', k: 'plate', at: [-31, 0, 29], mode: 'hold' }],
    lights: [{ at: [31, 3.6, 12], r: 9 }],
    start: [0, 0, 32], exit: [35, 26, -38],
    checkpoints: [[0, 0, 32], [-26, 0, 17], [31, 8, 13], [21, 18, -26], [-31, 26, -38], [35, 26, -38], [0, 3, 3.6], [32, 0, 12]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: 37.7, y: 9.7, z: -6.8, w: 5, yaw: 2.96, needs: ['a', 'b'], any: true }, { id: 'g2', x: 2.4, y: 20.2, z: -20.5, w: 3, yaw: -1.81, needs: ['c'] }],
    zones: [{ x: 0, y: 0, z: 32, r: 5, yaw: .28, pitch: .36, dist: 8 }, { x: 0, y: 3, z: 2, r: 6, yaw: 0, pitch: .46, dist: 10 }, { x: -21, y: 0, z: -4, r: 5, yaw: .3, pitch: .4, dist: 11 }, { x: 22, y: 0, z: 27, r: 5, yaw: -.3, pitch: .4, dist: 11 }],
    secrets: [[-38.6, 0, 24], [28, 0, 14.5], [-25, 26, -42], [-15, 4, 37]],
    chests: [[-38.6, 0, 22], [28.4, 0, 9.6], [-24, 26, -42], [40.5, 26, -42]],
    nooks: [[-38.6, 0, 24], [28, 0, 14.5], [-25, 26, -42], [-15, 4, 37], [22, 0, -11], [-6, 22, -21.8], [1.8, 8, -10.6]],
    props: ['flour sack', 'rolling millstone', 'bread paddle', 'mill cottage', 'proving basket', 'grain silo'],
    mechanic: { id: 'wheel_ride', family: 'turning ride' },
    find: { id: 'loafprints', name: 'The Floury Ghost', at: [-6, 0, 28], r: 2, v: 'TRACK', p: { trail: [{ x: -12, y: 0, z: 27 }, { x: -20, y: 0, z: 30 }, { x: -27, y: 0, z: 30 }, { x: -30, y: 0, z: 35 }] } },
    walkFlags: ['pantry'], walkSpots: {},
    tour: [[-12, 0, 20], '@a', [-13, 0, 2], 'W-M', [0, 3, 3.6], 'M-E', [28, 0, 30], 'road', '@b', [28, 8, 0], 'cutting', '@c', 'C-T', 'C-T2', '@top']
  };
  finish(map, P, [0, 0, 38.4], [35, 26, -41.6]);

  map.art = artOf(map, P, (art, K) => {
    const R = art.R, wood = '#8a5a34', dark = '#5a3a24', iron = '#4a4658', foam = '#e8fff8', flour = '#f4ecd8';
    const ground = (x, z) => { const y = art.ground(x, z); return Number.isFinite(y) ? y : -40; };
    // foam where the race meets its banks, and lily-white streaks down the middle
    for (let x = -16.5; x <= 18.5; x += 1) for (let z = -43.5; z <= 43.5; z += 1) {
      if (ground(x, z) > WATER - 1) continue;
      if (hash(x, z, 4) > .93) art.glow(x, WATER + .02, z, .14, .04, .8 + hash(x, z, 5), hash(z, x) > .5 ? foam : '#8ad8e8');
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (hash(x, z, 3) > .4 && ground(x + dx, z + dz) > WATER) { art.box(x + dx * .3, WATER + .03, z + dz * .3, dx ? .3 : .7, .07, dz ? .3 : .7, foam, 'snow'); break; }
    }
    // the two working wheels: rim, spokes, hub and a flume feeding each
    const ringAt = (cx, cy, z, r, col) => {
      for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; art.box(cx + Math.sin(t) * r, cy - Math.cos(t) * r, z, TAU * r / 28 + .1, .4, .4, col, 'wood', 0, 0, t); }
      for (let i = 0; i < 8; i++) { const t = i * PI / 8; art.box(cx, cy, z - .02 * (i % 2), .26, r * 2, .22, dark, 'wood', 0, 0, t); }
      art.box(cx, cy, z + .1, 1.2, 1.2, .6, iron, 'metal', 0, 0, PI / 4);
    };
    ringAt(-21, 4, -7.75, 5, wood); ringAt(22, 4, 24.2, 5, '#3a6a72');
    const flume = (from, to) => { K.beam(from, to, .9, wood, 'wood'); K.beam([from[0], from[1] + .5, from[2]], [to[0], to[1] + .5, to[2]], .5, '#8ad8e8', 'plain'); };
    flume([-14.5, 11, -7.8], [-19, 9.6, -7.8]); flume([15, 11, 24.4], [20, 9.6, 24.4]);
    // THE LANDMARK: the wheel wall, five wheels turning on a white fall at the head of the valley
    for (let x = -44; x <= 44; x += 3.4) { const h = 34 + Math.sin(x * .17) * 6 + hash(x) * 4; art.far(x, h / 2 - 9, -52 - hash(x, 2) * 2, 3.6, h, 4, x % 6.8 ? '#8a7268' : '#7a645c', 'stone'); art.far(x, h - 8.4, -52, 3.8, 1.2, 5, '#6a9a4a', 'leaf'); }
    for (let x = -22; x <= 10; x += 1.3) {
      const w = .5 + hash(x, 1) * .8, z = -49.6 + hash(x, 2) * .9;
      for (let y = -6 + hash(x, 3) * 2, i = 0; y < 26 + hash(x, 4) * 4; i++) { const h = 1.6 + hash(x, i) * 5; art.far(x + Math.sin(i * 1.9 + x) * .18, y + h / 2, z + (i % 2) * .1, w * (.6 + hash(i, x) * .5), h, .2, ['#f4fffc', '#d4f4f4', '#a8e0ec'][(i + Math.round(x + 40)) % 3], 'snow'); y += h + (hash(i, x, 2) > .8 ? .8 : -.2); }
    }
    const wall = [[-28, 30, 5.6, .34], [-15, 40, 5, -.46], [-2, 30, 7.4, .28], [11, 40, 5.6, -.4], [24, 33, 5, .52]];
    const turning = wall.map(([x, y, r, v], k) => ({ v, g: art.group(x, y, -46.6 + (k % 2) * .5, b => {
      const c = ['#a86a3a', '#8a4a2a', '#c08448'][k % 3];
      for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; b.box(Math.sin(t) * r, Math.cos(t) * r, 0, TAU * r / 24 + .1, .8, .8, c, 'wood', 0, 0, -t); if (i % 2 === 0) b.box(Math.sin(t) * (r + .9), Math.cos(t) * (r + .9), 0, .4, 1.4, 1.3, dark, 'wood', 0, 0, -t); }
      for (let i = 0; i < 4; i++) b.box(0, 0, .02 * i, .5, r * 2, .4, c, 'wood', 0, 0, i * PI / 4);
      b.box(0, 0, .3, 1.6, 1.6, .5, iron, 'metal', 0, 0, PI / 4);
    }) }));
    art.anim((dt, t) => { for (const w of turning) w.g.rotation.z = t * w.v; });
    // water that has made up its mind to go the other way
    for (const [x, z] of [[-5.5, -40], [13, 40], [-1.5, -5]]) art.sparkle(x, 4, z, 2.4, [foam, '#8ad8e8'], 22, -3);
    // the giant rolling pin under the crossing, and its two handles
    for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; art.box(12.5, -1.5 + Math.sin(t) * 1.3, 30 + Math.cos(t) * 2.2, 13, .5, .6, i % 2 ? '#e0b070' : '#d09c5c', 'wood', t, 0, 0); }
    for (const x of [3.6, 21.4]) { art.box(x, -1.5, 30, 1.2, 1.6, 2.4, '#c8883a', 'wood'); art.box(x + (x < 10 ? -1.2 : 1.2), -1.5, 30, 1.6, .8, 1, '#8a4a24', 'wood'); }
    // the loaf: slashed crust, a pat of butter big enough to sit on the summit, steam
    for (let k = -1; k <= 1; k++) for (let u = -3.4; u <= 3.4; u += .7) { const x = -15 + u * .55 + k * 2.6, z = 37 + u * .75 - k * .6; K.glow(x, ground(x, z) + .06, z, .7, .1, .34, '#ffe0a0', .9); }
    art.box(-17.5, ground(-17.5, 35) + .5, 35, 1.8, .9, 1.4, '#ffe86a', 'plain', 0, .4, .14); art.smoke(-15, 4.6, 37, ['#fff6e0', '#f4ecd8'], 3);
    // houses adrift on flour-sack balloons, turning slowly overhead
    const adrift = [[-26, 34, 20, '#a8483a'], [24, 38, -2, '#3a6a72'], [-8, 44, -16, '#e8a83a'], [36, 30, 34, '#8a3a4a']].map(([x, y, z, c], k) => art.group(x, y, z, (b, l) => {
      b.box(0, 0, 0, 3, 2.2, 2.6, '#d8c8a8', 'stone'); b.box(0, -1.3, 0, 3.4, .5, 3, '#7a6a5a', 'stone');
      for (let i = 0; i < 4; i++) b.box(0, 1.3 + i * .45, 0, 3.4 - i * .8, .46, 3, c, 'roof');
      l.box(.7, 0, 1.33, .7, .8, .05, '#ffd66a'); l.box(-.8, 0, 1.33, .6, .7, .05, '#ffd66a');
      b.box(0, 4.6, 0, .08, 3, .08, dark, 'wood');
      for (const [dx, dy, dz, s] of [[0, 8, 0, 3.2], [-1.6, 7, .6, 2.2], [1.7, 6.8, -.5, 2.4], [.2, 9.8, .3, 2]]) { b.box(dx, dy, dz, s, s * .9, s, flour, 'cloth', 0, dx, 0); b.box(dx, dy + s * .55, dz, s * .3, s * .3, s * .3, '#c8a878', 'cloth'); }
      for (let i = 0; i < 3; i++) b.box(.2 * i - .2, -2.4 - i * .8, 0, .5, .5, .5, dark, 'wood', 0, i, 0);
    }));
    art.anim((dt, t) => adrift.forEach((g, i) => { g.position.y = [34, 38, 44, 30][i] + Math.sin(t * .5 + i * 2) * 1.6; g.rotation.y = t * (i % 2 ? -.12 : .1) + i; }));
    // a whisk, a spoon and two eggs that somebody's giant left on the valley rim
    for (let i = 0; i < 6; i++) { const t = i / 6 * PI; for (let k = 0; k <= 10; k++) { const u = k / 10 * PI; art.far(-54 + Math.sin(u) * Math.cos(t) * 5, 30 - Math.cos(u) * 8, -6 + Math.sin(u) * Math.sin(t) * 5, .5, 2.4, .5, '#c8ccd8', 'metal'); } }
    art.far(-54, 45, -6, 1.6, 16, 1.6, '#c89a5a', 'wood');
    art.far(54, 24, 18, 1.8, 30, 1.8, '#c89a5a', 'wood', .2, 0, .2); art.far(51, 9, 15, 6, 8, 3, '#d8b070', 'wood', .2, 0, .2);
    for (const [x, z] of [[-52, 30], [-50, 40]]) for (const [y, w] of [[1, 6], [5, 7], [9, 5.4], [12, 3]]) art.far(x, y, z, w, 4.2, w, '#fff6e0', 'plain', 0, x, 0);
    // grain silos along the mill cliff
    for (const [x, z, h] of [[40.5, -30, 7], [40.5, -25, 5], [16, -38.6, 5]]) { K.box(x, 18 + h / 2, z, 2.4, h, 2.4, '#e8d8b0', 'wood'); K.box(x, 18 + h + .4, z, 2.8, .8, 2.8, '#a8543c', 'roof'); K.box(x, 18 + h + 1.2, z, 1.6, .8, 1.6, '#a8543c', 'roof'); }
    // floors: the millstone's grooves, the sunburst at the mill, furrows, floury footprints
    K.paintRing(0, 3, 1.6, 4.4, '#9a9084', 30, .24, .03);
    K.paintRing(21, 18, -26, 5.4, '#a86a44', 30, .3, .02); for (let i = 0; i < 8; i++) K.decal(21 + Math.sin(i * PI / 4) * 2.7, 18, -26 + Math.cos(i * PI / 4) * 2.7, .24, 5.4, '#a86a44', i * PI / 4, .022 + i * .001);
    K.paintRing(-26, 0, 17, 5.6, '#fff6d8', 32, .26, .02); K.paintRing(31, 8, 13, 4.8, '#8a5a34', 28, .24, .02);
    for (let i = -5; i <= 5; i += 2) K.decal(-26 + i, 0, 17, .4, 10, '#8a6a40', 0, .012);
    for (let i = 0; i < 60; i++) { const x = -33 + hash(i, 1) * 14, z = 10 + hash(i, 2) * 14; art.box(x, .2, z, .1, .4, .1, '#d8c050', 'leaf'); art.box(x, .46, z, .18, .2, .18, '#f0d860', 'leaf', 0, i, 0); }
    for (let i = 0; i < 50; i++) { const q = map.sites[i % 2 ? 'b' : 'c'], x = q.x + (hash(i, 11) - .5) * (q.w + 4), z = q.z + (hash(i, 12) - .5) * (q.d + 4); if (Math.abs(ground(x, z) - q.y) < .1) K.decal(x, q.y, z, .3 + hash(i, 13) * .9, .3 + hash(i, 14) * .5, flour, hash(i, 15) * 3, .014 + (i % 3) * .002); }
    for (const [x, y, z, r_] of [[35, 8, 19, 2.2], [21.5, 8, 6, 1.6], [14, 18, -36, 2], [30, 18, -22, 1.5]]) { K.paintRing(x, y, z, r_, '#6a4a30', 16, .4, .02); for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; K.decal(x + Math.sin(t) * (r_ + .34), y, z + Math.cos(t) * (r_ + .34), .34, .4, '#6a4a30', t, .022); } K.decal(x, y, z, .7, .7, '#4a4658', PI / 4, .03); }
    for (let i = 0; i < 90; i++) { const q = map.sites[i % 2 ? 'b' : 'c'], x = q.x + (hash(i, 21) - .5) * (q.w + 6), z = q.z + (hash(i, 22) - .5) * (q.d + 6); if (Math.abs(ground(x, z) - q.y) < .1) art.box(x, q.y + .05, z, .12 + hash(i, 23) * .14, .1, .12, i % 3 ? '#e8c860' : '#c89a40', 'plain', 0, i, 0); }
    for (const [x, z] of [[-10, 28], [-14, 28.4], [-18, 29.6], [-23, 30.4], [-27, 30]]) for (const e of [-.18, .18]) K.decal(x + e, 0, z + e * 2, .2, .34, '#fffaf0', .5, .045);
    K.paintRing(-31, 26, -38, 3.2, '#ffd66a', 22, .26, .03); K.paintRing(35, 26, -38, 3, '#e8a83a', 20, .26, .03);
    // chimney smoke and lanterns
    for (const [x, y, z] of [[-33.9, 5.6, -2.3], [12, 23.6, -38], [-4.8, 5.6, 39.6]]) art.smoke(x, y, z, ['#f4ecd8', '#d8d0c8'], 3);
    for (const [x, z] of [[-6.6, 33], [6, 24], [-12, 7], [17, -9.5], [23, 34], [-14, -12], [31, -5], [30, -22]]) { const y = ground(x, z); art.box(x, y + 1.3, z, .18, 2.8, .18, dark, 'wood'); art.glow(x, y + 2.9, z, .44, .54, .44, '#ffd27a'); art.box(x, y + 3.3, z, .66, .2, .66, dark, 'wood'); }
    // the cellar: lanterns and hanging hams in the dark, sacks to the roof
    for (let i = 0; i < 5; i++) { const x = 27.5 + i * 2.2; art.glow(x, 3.6, 8.3, .3, .4, .2, '#ffd27a'); art.box(x + 1, 4.1, 15.6, .5, 1, .4, '#a85a42', 'cloth'); art.box(x, 4.8, 15.6, .08, .5, .08, dark, 'wood'); }
    for (let i = 0; i < 7; i++) art.box(26.6 + (i % 2) * .5, .4 + (i > 3 ? .7 : 0), 9.4 + (i % 4) * 1.5, .9, .8, 1.1, i % 2 ? '#e8d8b4' : flour, 'cloth', 0, i, 0);
    // the gates stand in mill frames: great cogs on posts
    for (const g of map.gates) {
      const cs = Math.cos(g.yaw), sn = Math.sin(g.yaw);
      for (const e of [-1, 1]) {
        const x = g.x + cs * e * (g.w / 2 + 1.1), z = g.z - sn * e * (g.w / 2 + 1.1);
        art.box(x, g.y + 2.6, z, .6, 6.4, .6, wood, 'wood', 0, g.yaw, 0);
        for (let i = 0; i < 8; i++) { const t = i / 8 * TAU + e * .2; art.box(x + cs * Math.sin(t) * .95, g.y + 6.4 + Math.cos(t) * .95, z - sn * Math.sin(t) * .95, .4, .4, .34, '#c8a060', 'wood', 0, g.yaw, -t); }
        art.box(x, g.y + 6.4, z, 1.4, 1.4, .3, '#a87840', 'wood', 0, g.yaw, PI / 4); art.box(x, g.y + 6.4, z, .4, .4, .5, iron, 'metal', 0, g.yaw, 0);
      }
      art.box(g.x, g.y + 5.3, g.z, g.w + 2.6, .5, .5, wood, 'wood', 0, g.yaw, 0);
    }
    // the gates home: a ring of paddles you step through
    const ring = (x, y, z, yaw) => K.archway(x, y, z, yaw, (px, py, pz, i, e) => { K.raw.box(px, py, pz, .6, 1.06, .7, wood, 'wood', yaw); K.raw.box(px + Math.cos(yaw) * e * .6, py, pz - Math.sin(yaw) * e * .6, .7, .24, 1.2, '#d8883a', 'wood', yaw); }, (px, py, pz, i) => { art.box(px, py, pz, 1.2, .55, .7, wood, 'wood', 0, yaw, i * -.09); art.box(px, py + .65, pz, .26, .8, 1.2, '#d8883a', 'wood', 0, yaw, i * -.3); });
    ring(0, 0, 38.4, PI); ring(35, 26, -41.6, 0);
    art.sparkle(-4, WATER, -24, 5, [foam, '#bfeef4'], 7, 1); art.sparkle(12, WATER, 36, 4, [foam], 4, 1); art.sparkle(-6, -2, -46, 16, [foam], 6, 1.5);
  });
  return map;
})();

/* ================================================================================================
   29  The Marble Run: a bath-time marble run in a giant's tub. Funnel plazas, glass gutters wound
      round them, a summit of velvet, a rubber duck the size of a house and the tiles all round
   ================================================================================================ */
const marbles = (() => {
  const P = plan();
  P.deck(34, 16, 32, 10, 10, { skin: 'gate', hold: 'none' });
  P.deck(10, 10, 22, 16, 14, { skin: 'funnel1', hold: 'none' });
  P.deck(-26, 4, 8, 16, 16, { skin: 'seesaw', hold: 'none' });
  P.deck(4, -2, -17, 18, 14, { skin: 'basin', hold: 'none' });
  P.deck(-18, 20, -32, 10, 10, { skin: 'velvet', hold: 'none' });
  P.deck(28, 6, 4, 12, 12, { skin: 'gatehouse', hold: 'none' });
  P.deck(-18, 10, -4, 10, 10, { skin: 'velvet', hold: 'none' });
  P.room(34, 2, -18, 9, 9, { h: 4, skin: 'drawer', doors: [{ side: 'w', at: 0, w: 3, h: 3 }, { side: 's', at: -.4, w: 3, h: 3 }] });
  // the gutters
  const G1 = [[29.4, 16, 34.4], [23, 14, 40], [13, 12, 41], [9, 10, 35], [9, 10, 28.8]], G2 = [[-20, 4, .5], [-14, 1, -7], [-2, -2, -3], [3.4, -2, -3]], G3 = [[-28, 4, .6], [-36, 9, -12], [-36, 14, -24], [-29, 18, -34]];
  P.st('S-A', G1, { skin: 'gutter', under: 'open' });
  P.br('B-isle', [-18.2, 4, 12], [-9.4, 7, 22], { skin: 'glass', w: 2.8, style: 'planks' });
  P.deck(-7.6, 7, 22.8, 4.4, 4.4, { skin: 'velvet', hold: 'none' });
  P.br('isle-A', [-5.6, 7, 22.6], [2.2, 10, 19], { skin: 'glass', w: 2.8, style: 'planks' });
  P.st('B-C', G2, { skin: 'gutter2', under: 'open' });
  P.deck(6, -2, -3, 6, 4, { skin: 'basin', hold: 'none' });            // the landing under the basin's gate
  P.st('C-G', [[14.8, -2, -3], [24, 2, -11], [26, 6, -2]], { skin: 'gutter', under: 'open' });
  P.st('G-A', [[25, 6, 9.7], [23, 8, 16.5], [17.8, 10, 18]], { skin: 'gutter2', under: 'open' });
  P.br('G-H', [31, 6, -1.6], [33.6, 2, -13.8], { skin: 'glass', style: 'planks' });
  P.zip('H-C', [32, 2, -14.8], [13.6, -2, -2.6]);                    // out of the drawer, down to the landing
  // the double corkscrew between the first funnel and the basin
  P.pa('C-cork', [[6, -2, -10.4], [6, -2, -3]], { skin: 'basin' });
  P.sp('cork', { x: 6, z: 4, r: 5.5, y0: -2, y1: 10, a0: PI, sweep: PI * 3, skin: 'glass', look: 'stairs' });
  P.pa('cork-A', [[6, 10, 9.5], [6, 10, 15.4]], { skin: 'gutter' });
  // the long climb to the velvet summit
  P.pa('C-big', [[-4.4, -2, -18.5], [-6, -2, -20.7]], { skin: 'basin' });
  P.sp('big', { x: -11, z: -24, r: 6, y0: -2, y1: 20, a0: .98, sweep: TAU * 2.25, skin: 'gutter2', look: 'stairs' });
  P.br('big-T', [-7.7, 20, -29], [-13.2, 20, -29.2], { skin: 'glass' });
  // the outside gutter climbs to a lonely ledge short of the summit; from the summit a cable drops to the velvet
  P.st('B-T', G3, { skin: 'gutter', under: 'open' });
  P.deck(-28.6, 18, -35.2, 4, 3.4, { skin: 'velvet', hold: 'none' });
  P.zip('T-X', [-21.6, 20, -27.6], [-19.5, 10, -5.5]);
  P.lad('ladder', { x: -22.2, z: 1.2, y0: 4, y1: 10, yaw: 0, style: 'ladder' });
  // ledges beside the gutters to stand in while a marble goes by
  for (const [x, y, z] of [[-39.4, 9, -12], [-39.4, 14, -24]]) P.deck(x, y, z, 3.6, 3, { skin: 'velvet', hold: 'none' });
  P.deck(23, 14, 43, 3, 2.8, { skin: 'velvet', hold: 'none' });
  // the flipper lift from the drop gate to the summit, the chute down to the gate house
  P.zip('T-S', [-13.6, 20, -36.4], [30.4, 16, 33], { shortcut: true });
  // the marble tube: pull the lever in the basin and it sucks you back up to the drop gate
  P.add({ k: 'door', a: [10.5, -2, -20], ayaw: 0, b: [37.6, 16, 30], byaw: -PI / 2, color: '#3affea', oneWay: true, when: { flag: 'tube' }, shortcut: true });
  P.zip('S-G', [30.4, 16, 28.4], [28, 6, 8.6]);
  // one slow old marble rolls between the see-saw yard and the first funnel: hop on top and ride
  const slow = P.disc(-16.45, 4, 3, 1.6, { skin: 'ride', hold: 'none', thick: .5, route: { pts: [[-16.45, 4, 3], [-8, 7, 10], [.45, 10, 17]], period: 22, stops: 3, loop: false } });
  P.ride('slow', slow, [-20, 4, 3], [-16.45, 4, 3], [.45, 10, 17], [4, 10, 18]);
  P.deck(-8, 7, 7.3, 3, 3, { skin: 'velvet', hold: 'none' });
  // the gate house's back room, held by a plate
  P.room(37, 6, 4, 6, 8, { h: 4, roof: 'flat', skin: 'drawer', doors: [{ side: 'w', at: 0, w: 3, h: 3, when: { flag: 'gatehouse' } }] });
  P.pa('cork-ledge', [[8.6, -2, -3], [12.4, -2, -3]], { skin: 'basin' });
  P.deck(13.4, -2, -3, 3, 3, { skin: 'velvet', hold: 'none' });

  const bollard = (x, y, z, c) => P.prop(x, y, z, .9, 1.2, .9, (px, py, pz, a, K) => { for (const yaw of [0, PI / 4]) { a.box(px, py + .35 + yaw * .01, pz, .8, .7, .8, '#3a3466', 'metal', 0, yaw, 0); a.box(px, py + .85 + yaw * .01, pz, .9, .34, .9, c, 'metal', 0, yaw, 0); } a.glow(px, py + 1.12, pz, .4, .18, .4, '#fff6c8'); });
  const cup = (x, y, z, c) => P.prop(x, y, z, 1.6, 1.3, 1.6, (px, py, pz, a) => { a.box(px, py + .2, pz, 1, .4, 1, '#c8a048', 'metal'); a.box(px, py + .55, pz, 1.4, .3, 1.4, '#7a2a5a', 'fur'); for (const e of [-.7, .7]) { a.box(px + e, py + .85, pz, .2, .55, 1.6, '#9a3a6a', 'fur'); a.box(px, py + .85, pz + e, 1.2, .55, .2, '#9a3a6a', 'fur'); } a.box(px, py + 1.05, pz, .9, .9, .9, c, 'metal', .6, .7, 0); });
  bollard(-2.9, -2, -11.6, '#ff6ae0'); bollard(11.4, -2, -22.6, '#3affea'); bollard(11.4, -2, -16.6, '#ffe83a');
  bollard(37.6, 16, 36, '#3affea'); bollard(3.4, 10, 27.8, '#ffe83a'); bollard(-33, 4, 14.6, '#3affea');
  cup(-32.8, 4, 1.6, '#e8485a'); cup(-21.6, 20, -36, '#f4f0ff'); cup(16.8, 10, 27.6, '#48a8e8');
  P.prop(-33.2, 4, 8, 1.2, 2.4, 3, (x, y, z, a) => {        // the see-saw
    a.box(x, y + .5, z, 1, 1, .8, '#c8a048', 'metal'); a.box(x, y + 1.25, z, .8, .24, 3.2, '#e8e0ff', 'wood', .28, 0, 0); a.box(x, y + 2, z - 1.2, .8, .8, .8, '#ff5a8a', 'metal', .5, .5, 0); a.box(x, y + .95, z + 1.2, .8, .8, .8, '#5ad8ff', 'metal', .3, .9, 0);
  });
  P.prop(23.2, 6, 9, 1.4, 2.6, 1, (x, y, z, a) => { a.box(x, y + 1.2, z, 1.2, 2.4, .7, '#4a3a8a', 'metal'); for (let i = 0; i < 3; i++) a.glow(x, y + .7 + i * .6, z - .4, .36, .36, .1, ['#ff3a5a', '#ffe83a', '#3aff8a'][2 - i]); a.box(x, y + 2.55, z, 1.4, .2, .9, '#ffe83a', 'metal'); });

  const sites = {
    a: site(10, 10, 22, 14, 12), b: site(-26, 4, 8, 14, 14), c: site(4, -2, -17, 16, 12), top: site(-18, 20, -32, 8, 8),
    lm: site(6, -2, -3, 3, 3), hide: site(34, 2, -18, 7, 7), npc: site(31, 16, 35, 2, 2), s0: site(29.4, 16, 34.4, 1, 1), s1: site(9, 10, 28.8, 1, 1)
  };
  const roll = (pts, speed, every, phase) => ({ k: 'roller', pts, r: .55, speed, every, phase });
  const map = {
    id: 'game_marbles', name: 'The Marble Run', line: 'Down the gutters. The marbles have right of way.', cast: 'clock', feel: 'wacky', style: 'walkways', arriveName: 'The looping glass gutter', homeHint: 'Drop into the bell cup',
    theme: { sky: ['#6aa8c8', '#f4d0d8'], fog: [60, 190], sun: '#fff4e0', light: [.9, .88, .94], air: ['#ffffff', '#bff0ff'], abyss: { type: 'water', colors: ['#3a8ca8', '#62b8c8', '#f4ffff'] } },
    floorY: -16,
    palette: { top: '#4a46a0', side: '#2c2870', under: '#181446', trim: '#3affea', pattern: 'metal' },
    skins: {
      gutter: { top: '#8a5ac8', side: '#4a2a86', under: '#28184c', trim: '#ffe83a', pattern: 'metal' },
      gutter2: { top: '#3a8ac0', side: '#245488', under: '#142e50', trim: '#ff6ae0', pattern: 'metal' },
      glass: { top: '#8ac8e8', side: '#4a7ab8', under: '#2a4a7a', trim: '#f4ffff', pattern: 'soft' },
      gate: { top: '#54489c', side: '#30286c', under: '#1a1442', trim: '#ffe83a', pattern: 'stone' },
      funnel1: { top: '#6a3c8c', side: '#48225c', under: '#281234', trim: '#3affea', pattern: 'stone' },
      seesaw: { top: '#2c6c8c', side: '#1a425c', under: '#0e2434', trim: '#ff6ae0', pattern: 'stone' },
      basin: { top: '#3a3478', side: '#8a2a78', under: '#481040', trim: '#3affea', pattern: 'stone' },
      velvet: { top: '#9a3a6a', side: '#c8a048', under: '#6a4a20', trim: '#ffe8a0', pattern: 'cloth' },
      gatehouse: { top: '#48589c', side: '#c8a048', under: '#6a4a20', trim: '#ffe83a', pattern: 'stone' },
      drawer: { top: '#a87850', side: '#7a4a30', under: '#4a2a1c', trim: '#ffd890', pattern: 'wood', wall: '#8a5838' },
      flipper: { top: '#ff5a8a', side: '#a82a5a', under: '#601030', trim: '#fff0f8', pattern: 'metal' },
      ride: { top: '#f4f0ff', side: '#e8485a', under: '#8a2030', trim: '#ffe83a', pattern: 'metal' }
    },
    flags: ['gatehouse', 'tube'],
    switches: [{ flag: 'gatehouse', k: 'plate', at: [24, 6, -.4], mode: 'hold' }, { flag: 'tube', k: 'lever', at: [12.2, -2, -19.6], mode: 'once' }],
    volumes: [roll(G1, 4, 4.6, 0), roll([...G3].reverse(), 5.5, 5, 1.7), roll(G2, 4, 6, 3)],
    start: [34, 16, 33], exit: [-18, 10, -4],
    checkpoints: [[34, 16, 33], [10, 10, 22], [-26, 4, 8], [4, -2, -17], [28, 6, 4], [-18, 20, -32], [-18, 10, -4], [34, 2, -18]],
    sites, graph: 'b|a > c > top',
    gates: [{ id: 'g1', x: 6, y: -2, z: -7.6, w: 3, yaw: PI, needs: ['a', 'b'], any: true }, { id: 'g2', x: -10.4, y: 20, z: -29.1, w: 3, yaw: -1.61, needs: ['c'] }],
    zones: [{ x: 34, y: 16, z: 33, r: 6, yaw: .72, pitch: .34, dist: 6 }, { x: 4, y: -2, z: -10, r: 5, yaw: -.1, pitch: .5, dist: 9.5 }, { x: -18, y: 20, z: -32, r: 6, yaw: -.75, pitch: .66, dist: 9 }],
    secrets: [[-8, 7, 6.6], [37.4, 6, 4], [13.4, -2, -3]],
    chests: [[-8.6, 7, 6.4], [38.2, 6, 2], [36.6, 2, -20.4], [14.2, -2, -2.4]],
    props: ['glass funnel', 'striped marble', 'traffic signal', 'velvet cup', 'bumper bollard', 'see-saw'],
    mechanic: { id: 'marble_lanes', family: 'fixed lanes' },
    find: { id: 'blackmarble', name: 'The One Black Marble', at: [-23, 4, 14], r: 2, v: 'PUSH', p: { path: [{ x: -23, y: 4, z: 14 }, { x: -31, y: 4, z: 14 }, { x: -31, y: 4, z: 3 }] } },
    walkFlags: ['gatehouse'], walkSpots: {},
    tour: ['S-A', '@a', '~isle-A', '~B-isle', '@b', 'B-C', 'C-cork:back', '@c', [-3, -2, -17], 'C-big', 'big', 'big-T', '@top', 'T-X', '@X', 'ladder:back', [-22, 4, 6], '@b', 'B-isle', 'isle-A', '@a', 'S-A:back']
  };
  finish(map, P, [34, 16, 36.4], [-18, 10, -8.4]);

  map.art = artOf(map, P, (art, K) => {
    const R = art.R, glass = '#a8d8ff', brass = '#c8a048', white = '#f4f0ff';
    const cols = ['#ff3a5a', '#ffb02e', '#ffe83a', '#3aff8a', '#3ad8ff', '#8a6aff', '#ff6ae0'];
    // a glass funnel under each plaza: rings of pale panes narrowing to a spout full of marbles
    const funnel = (x, y, z, r, col, depth = 11) => {
      for (let i = 0; i < 4; i++) {
        const k = 1 - i / 4 * .8, rr = r * k, yy = y - 1 - i * depth / 4, n = Math.max(9, Math.round(rr * 2.6));
        for (let j = 0; j < n; j++) { const t = (j + (i % 2) * .5) / n * TAU; K.box(x + Math.sin(t) * rr, yy - depth / 8, z + Math.cos(t) * rr, TAU * rr / n * .55, depth / 4 + .2, .16, j % 4 === 0 ? col : glass, j % 4 === 0 ? 'metal' : 'plain', t, -.42); }
        for (let j = 0; j < n; j++) { const t = j / n * TAU; K.box(x + Math.sin(t) * rr, yy, z + Math.cos(t) * rr, TAU * rr / n + .06, .2, .26, i % 2 ? brass : col, 'metal', t); }
      }
      K.drum(x, y - depth - 4, z, y - depth - 1, 1.1, [brass, glass], 'metal', .6);
      for (let i = 0; i < 7; i++) { const t = i * 2.4, d = r * .24 * (i % 3); K.ball(x + Math.sin(t) * d, y - depth + 1.2 + (i % 2) * .9, z + Math.cos(t) * d, .7, cols[i], 'metal'); }
    };
    funnel(34, 16, 32, 6.4, '#ffe83a', 9); funnel(10, 10, 22, 9, '#ff6ae0'); funnel(-26, 4, 8, 9.6, '#3affea'); funnel(4, -2, -17, 9.4, '#8a6aff', 8.5);
    funnel(-18, 20, -32, 6, '#ffb02e', 14); funnel(28, 6, 4, 7.2, '#3aff8a', 10); funnel(-18, 10, -4, 6, '#ffe83a', 9);
    // every gutter: raised glass lips, brass ribs under them and beads of light
    for (const name of ['S-A', 'B-C', 'C-G', 'G-A', 'B-T', 'B-isle', 'isle-A', 'G-H']) {
      const pts = P.walks[name].pts, off = name.includes('isle') ? 1.62 : 1.74;
      K.edge(pts, off, 2.5, (x, y, z, s, i) => { K.box(x, y + .2, z, .24, .5, .24, glass, 'plain'); K.glow(x, y + .55, z, .13, .13, .13, cols[((Math.round(x * .7 + z * .7) % 7) + 7) % 7]); });
      K.edge(pts, off - .2, 4.6, (x, y, z) => K.box(x, y - 1, z, .28, 1.1, .28, brass, 'metal'));
    }
    // supports: brass stilts with marbles for knuckles
    for (const [x, y, z] of [[23, 14, 40], [13, 12, 41], [9, 10, 35], [-8, 7, 16], [-14, 1, -12], [24, 2, -11], [23, 8, 16.5], [-36, 9, -12], [-36, 14, -24], [-8, 7, 6.4]]) { K.box(x, (y - 16) / 2 - .6, z, .5, y + 15, .5, brass, 'metal'); K.ball(x, y - 2.2, z, .6, cols[(Math.round(x + z) % 7 + 7) % 7], 'metal'); }
    // THE LANDMARK: two glass helices twisting far up out of the basin, rainbow marbles racing in them
    for (let i = 0; i < 100; i++) for (const e of [0, 1]) {
      const y = -14 + i * .51, t = i * .255 + e * PI, x = 6 + Math.sin(t) * 2.5, z = 4 + Math.cos(t) * 2.5;
      art.box(x, y, z, 1.05, .2, .34, e ? '#c8e8ff' : '#e8c8ff', 'plain', 0, t, 0);
      if (i % 2 === 0) art.glow(6 + Math.sin(t) * 3, y + .1, 4 + Math.cos(t) * 3, .18, .18, .18, cols[(i / 2) % 7]);
    }
    for (let y = -14; y < 36; y += 7) { K.drum(6, y, 4, y + .34, 3.1, brass, 'metal'); }
    K.drum(6, -16, 4, 38, .5, [white, '#8a6aff'], 'metal', 2); K.ball(6, 39.4, 4, 1.6, '#ff3ad8', 'metal'); K.glow(6, 39.4, 4, 1, 1, 3.3, '#ffffff', .7);
    const racers = Array.from({ length: 4 }, (_, i) => art.group(6, 0, 4, (b, l) => { const c = cols[i * 2 % 7]; for (const [rx, ry] of [[0, 0], [0, .78], [.78, 0]]) l.box(0, 0, 0, .9, .9, .9, c, 'plain', rx, ry, 0); b.box(0, 0, 0, 1.05, .2, 1.05, white, 'metal'); }));
    art.anim((dt, t) => racers.forEach((g, i) => { const u = ((t * 6 + i * 25) % 99), y = -14 + (98 - u) * .51, a = (98 - u) * .255 + (i % 2) * PI; g.position.set(6 + Math.sin(a) * 2.5, y + .55, 4 + Math.cos(a) * 2.5); g.rotation.x = t * 7; }));
    // the bathroom all round: tiled walls, the white lip of the tub, a window of steam
    const tile = ['#bfe4ea', '#d8f0f2', '#a8d4e0', '#f4ffff'];
    for (let i = -9; i <= 8; i++) for (let y = 0; y < 9; y++) {
      const u = i * 6.4 + 3.2, yy = -17 + y * 6.4 + 3.2, pick = y === 4 ? '#e87aa0' : tile[(hash(i, y) * 4) | 0];
      art.far(u, yy, -60, 6.1, 6.1, 1, pick, 'metal'); art.far(-60, yy, u, 1, 6.1, 6.1, pick, 'metal'); art.far(60, yy, u, 1, 6.1, 6.1, pick, 'metal'); art.far(u, yy, 62, 6.1, 6.1, 1, pick, 'metal');
    }
    for (let i = -8; i <= 8; i++) { const u = i * 6.4; for (const [x, z, w, d] of [[u, -53, 6.5, 6], [-53, u, 6, 6.5], [53, u, 6, 6.5]]) { art.far(x, -13, z, w, 7, d, '#f4f4fa', 'metal'); art.far(x, -9.2, z, w, 1.4, d + 1, '#ffffff', 'metal'); } }
    // two great brass taps pouring, a shelf of bottles, a round mirror
    for (const x of [-22, -6]) { art.far(x, 20, -57, 3, 3, 6, brass, 'metal'); art.far(x, 18, -53.6, 2.6, 3, 2.6, brass, 'metal'); art.far(x, 23.4, -57, 1.2, 4, 1.2, brass, 'metal'); art.far(x, 26, -57, 6, 1.4, 1.4, x < -10 ? '#e85a6a' : '#4a9ae8', 'metal'); for (let y = 16, i = 0; y > -15; y -= 2.4, i++) art.glow(x + Math.sin(i * 1.7) * .4, y, -53.6, 1.4 - (i % 2) * .4, 2.2, 1.4, i % 3 ? '#8ad8f0' : '#e8ffff'); }
    art.far(30, 14, -57, 22, 1, 6, '#c89a6a', 'wood');
    for (const [x, h, c] of [[22, 11, '#ff8ab0'], [27, 7, '#7ae8a0'], [32, 13, '#b890ff'], [38, 8, '#ffd23d']]) { art.far(x, 14.5 + h / 2, -57, 3.6, h, 3.6, c); art.far(x, 15.5 + h, -57, 1.6, 2, 1.6, '#ffffff', 'metal'); }
    for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; art.far(-59, 24 + Math.sin(t) * 13, 4 + Math.cos(t) * 13, 1, 3.2, 3.2, brass, 'metal', t); }
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j < 7) art.far(-59.4, 24 + j * 4.4, 4 + i * 4.4, .6, 4.4, 4.4, (i + j) % 3 ? '#c8e8f8' : '#f4ffff', 'metal');
    // THE DUCK, bobbing in the bathwater, and a bar of soap going round
    const duck = art.group(36, -14, -28, (b, l) => { const y = '#ffd83a'; b.box(0, 1.5, 0, 9, 4.6, 12, y); b.box(0, 4.4, -.5, 7, 1.6, 9, y); b.box(0, 3.4, -6.6, 5, 2.6, 2.4, y, 'plain', .5, 0, 0); b.box(0, 8, 2.6, 5.6, 5.4, 5.6, y); b.box(0, 7.2, 6.4, 3.4, 1, 2.4, '#ff8a2a'); b.box(0, 6.2, 6.2, 3, .8, 1.8, '#e8701a'); for (const e of [-1, 1]) { b.box(e * 2.85, 9, 4, .2, 1.4, 1.2, '#1a1a2a'); l.box(e * 2.98, 9.4, 4.3, .06, .4, .4, '#ffffff'); b.box(e * 4.7, 2.4, -.6, .8, 2.6, 6, '#f4c020'); } });
    duck.rotation.y = -.8; art.anim((dt, t) => { duck.position.y = -14 + Math.sin(t * .8) * .5; duck.rotation.z = Math.sin(t * .6) * .05; });
    const soap = art.group(-34, -15.2, 30, b => { b.box(0, 0, 0, 7, 2, 4.6, '#f8a8c8'); b.box(0, 1.1, 0, 5.6, .4, 3.4, '#ffc0d8'); });
    art.anim((dt, t) => { soap.position.set(-30 + Math.sin(t * .12) * 8, -15.2, 30 + Math.cos(t * .12) * 6); soap.rotation.y = t * .1; });
    // foam heaped round the tub and bubbles drifting up
    for (let i = 0; i < 90; i++) { const t = hash(i, 1) * TAU, d = 30 + hash(i, 2) * 20, r = 1 + hash(i, 3) * 2.6; art.far(Math.sin(t) * d, -15.6 + r * .2, Math.cos(t) * d, r, r * .6, r, i % 4 ? '#ffffff' : '#e8f4ff', 'snow', 0, i, 0); }
    const bubbles = Array.from({ length: 14 }, (_, i) => art.group(0, 0, 0, (b, l) => { const r = .5 + hash(i, 4) * .9; for (const e of [-1, 1]) { l.box(e * r, 0, 0, .08, r * 1.3, r * 1.3, '#e8ffff'); l.box(0, e * r, 0, r * 1.3, .08, r * 1.3, '#d8f4ff'); } l.box(-r * .4, r * .4, r * .8, r * .3, r * .3, .06, '#ffffff'); }));
    art.anim((dt, t) => bubbles.forEach((g, i) => { const u = (t * (1 + hash(i) * .8) + i * 7) % 56; g.position.set(Math.sin(i * 2.39) * (34 + i) + Math.sin(t + i) * 1.2, -15 + u, Math.cos(i * 2.39) * (30 + i)); g.rotation.y = t * .3 + i; }));
    const track = [[-52, 34, -20], [-36, 28, -46], [-8, 20, -50], [24, 12, -46], [48, 4, -10], [46, -4, 26], [20, -8, 46]];
    for (let i = 0; i + 1 < track.length; i++) { const a = track[i], b = track[i + 1]; for (const e of [-.7, .7]) K.beam([a[0], a[1], a[2] + e], [b[0], b[1], b[2] + e], .3, glass, 'plain'); for (let u = .1; u < 1; u += .2) art.far(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - .5, a[2] + (b[2] - a[2]) * u, 1.9, .2, 1.9, brass, 'metal'); }
    const runners = Array.from({ length: 3 }, (_, i) => art.group(0, 0, 0, (b, l) => { for (const [rx, ry] of [[0, 0], [0, .78], [.78, 0]]) b.box(0, 0, 0, 1.6, 1.6, 1.6, cols[i * 2 + 1], 'metal', rx, ry, 0); }));
    art.anim((dt, t) => runners.forEach((g, i) => { const u = (t * .45 + i * 2) % (track.length - 1), k = u | 0, f = u - k, a = track[k], b = track[k + 1]; g.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + .9, a[2] + (b[2] - a[2]) * f); g.rotation.x = t * 5; }));
    // floor paint: a bullseye in each funnel, lane numbers on the gate, chalk arrows
    const target = (x, y, z, r, a, b) => { for (let i = 0; i < 4; i++) K.paintRing(x, y, z, r - i * r / 4.4, i % 2 ? a : b, Math.round(34 - i * 7), .3, .02 + i * .002); K.decal(x, y, z, .8, .8, a, PI / 4, .04); };
    target(10, 10, 22, 5.6, '#ff6ae0', '#8a6aff'); target(-26, 4, 8, 5.8, '#3affea', '#48a8e8'); target(4, -2, -17, 5.4, '#ffe83a', '#ff6ae0'); target(-18, 20, -32, 3.6, '#ffe8a0', brass); target(28, 6, 4, 4.4, '#3aff8a', '#ffe83a'); target(-18, 10, -4, 3.6, '#ffe8a0', '#ffffff');
    for (let i = 0; i < 4; i++) { K.lit(31.4 + i * 1.7, 16, 29.4, .5, 1.8, cols[i * 2], 0, .03); K.decal(31.4 + i * 1.7, 16, 28.2, .9, .2, white, 0, .034); }
    // the release gate and the two gateways: rings of glass
    const hoop = (x, y, z, yaw) => K.archway(x, y, z, yaw, (px, py, pz, i) => { K.raw.box(px, py, pz, .6, 1.04, .6, glass, 'plain', yaw); K.raw.glow(px, py, pz, .66, .22, .66, cols[i % 7], yaw); }, (px, py, pz, i) => { art.box(px, py, pz, 1.2, .5, .6, glass, 'plain', 0, yaw, i * -.09); art.glow(px, py + .42, pz, .34, .34, .34, cols[(i + 7) % 7], 0, .7, .7); });
    hoop(34, 16, 36.4, PI); hoop(-18, 10, -8.4, 0);
    // the bell over the exit cup, and the champion's flags on the summit
    art.box(-23.6, 13, -6.6, .3, 6, .3, brass, 'metal'); art.box(-22.2, 16, -6.6, 3.2, .3, .3, brass, 'metal'); art.box(-21, 15.2, -6.6, 1.2, 1.2, 1.2, '#e8b83a', 'metal'); art.box(-21, 14.5, -6.6, 1.7, .4, 1.7, '#e8b83a', 'metal');
    for (const [x, z, c] of [[-23.6, -37.6, '#ff3a5a'], [-12.4, -37.6, '#3ad8ff'], [-23.6, -26.6, '#ffe83a']]) { art.box(x, 22.4, z, .16, 5.6, .16, white, 'metal'); art.box(x + .8, 24.6, z, 1.5, .9, .1, c, 'cloth'); }
    // the drawer of lost marbles, and stars going by
    for (let i = 0; i < 16; i++) { const x = 37.3 - (i % 3) * .5, z = -21.4 + (i % 8) * .9; K.box(x, 2.2 + (i > 7 ? .34 : 0), z, .38, .38, .38, cols[i % 7], 'metal', i, .6); }
    art.sparkle(6, 14, 4, 6, cols, 6, -1); art.sparkle(-18, 23, -32, 4, ['#ffe8a0'], 3, .3);
  });
  return map;
})();

/* ================================================================================================
   39  The Last Lighthouse: a broken headland in a sea you can swim. The landing beach, the west cove,
       the sea cave with its blowhole, the gate cutting up to the high moor, the bell rock, and the tower
       standing alone in its own chasm, with bridges of its light.
   ================================================================================================ */
const lighthouse = (() => {
  const P = plan(), tower = { x: -24, z: -33 }, SEA = -.6;
  // the cliff paths are land (below); these are the lines a goblin walks
  const trails = {
    cliffpath: [[30, 0, 19], [36, 2.5, 13], [34, 5.5, 7], [27, 8, 2]],
    causeway: [[-16, 6, 11], [-7, 7, 4], [5, 8, 1]],
    cutting: [[16, 8, -4], [16, 11, -12], [12, 13, -17], [5, 14, -18]],
    shelf: [[-30, 6, 9], [-30, 8, 1]]
  };
  for (const [k, pts] of Object.entries(trails)) P.walks[k] = { pts };
  P.walks.cave = { pts: [[-40, 0, -12], [-25, 0, -12]] };

  // over the inlet, from the landing beach to the west cove
  P.br('A-B', [.7, 0, 32.2], [-6, 3, 37.4], { skin: 'plank', w: 3, style: 'planks', sag: 0 });
  P.deck(-8, 3, 38, 4, 4, { skin: 'plank', hold: 'none' });
  P.br('islet-B', [-9, 3, 36.4], [-15, 6, 31], { skin: 'plank', w: 3, style: 'planks', sag: 0 });
  // ways up that are not stairs: rock climbs, the keeper's basket crane, the blowhole, a rope swing
  P.add({ k: 'climb', a: [-31, 40], b: [-25, 40], y0: 0, y1: 6, yaw: 0, style: 'rock' });
  P.add({ k: 'climb', a: [16.5, 8], b: [22, 8], y0: 0, y1: 8, yaw: 0, style: 'vine' });
  P.lift('boat', { x: 40.5, y: 0, z: 15, w: 3, d: 3, look: 'basket', speed: 6, mode: 'call', pts: [[40.5, 10, 12], [30, 10.5, 3], [25.5, 8, 2]] });
  P.add({ k: 'pad', kind: 'geyser', x: -29, y: 0, z: -10, to: [-30, 8, -1], every: 4, r: 1.3 });
  P.add({ k: 'vineswing', id: 'stack-swing', pivot: [32.75, 27, -4.25], a: [29, 8, -2], b: [37, 8, -6.5], dur: 1.7, style: 'rope' });
  // the tower: a bridge over the chasm, two turns of iron stair and the lamp floor
  P.br('C-tower', [-11.5, 14, -33], [-17, 14, -33], { skin: 'iron', w: 3, sag: 0 });
  P.sp('tower', { x: tower.x, z: tower.z, r: 7, y0: 14, y1: 30, a0: PI / 2, sweep: PI * 4, skin: 'iron', look: 'stairs' });
  P.pa('tower-T', [[-17, 30, -33], [-20.5, 30, -33]], { skin: 'lamp', hold: 'none' });
  P.disc(tower.x, 30, tower.z, 5.4, { skin: 'lamp', hold: 'none' });
  // the bell rock: the keeper's own basket across from the moor
  P.lift('bellrun', { x: 6, y: 14, z: -38, w: 3, d: 3, look: 'basket', speed: 5, mode: 'call', pts: [[12, 14.5, -38], [25, 8, -38]] });
  P.zip('T-E', [-23, 30, -37.6], [27, 8, -36], { shortcut: true });
  P.zip('T-S', [-23, 30, -28.6], [16, 0, 36], { shortcut: true });
  P.zip('C-A', [-28, 14, -11], [-34, 6, 16], { shortcut: true });
  // bridges of light: solid while the beam lies on them, or while the great lens is aimed to hold one
  const beam = 12, lit = (ax, az, bx, bz) => { const a = Math.atan2((ax + bx) / 2 - tower.x, (az + bz) / 2 - tower.z); return { on: 6, off: 6, phase: ((3 - a * beam / TAU) % beam + beam) % beam }; };
  const ray = (name, a, b, held) => {
    const blink = lit(a[0], a[2], b[0], b[2]);
    P.br(name, a, b, { skin: 'light', w: 3, style: 'planks', blink });
    P.add({ k: 'bridge', a, b, w: 3, sag: 0, skin: 'light', style: 'planks', when: { flag: 'lens', on: held, secs: .6 } });
    P.walks[name].blink = blink;
  };
  ray('E-C', [22.3, 8, -28], [7, 14, -28], true);
  ray('skerry', [-40, 8, -3], [-40, 8, -20], false);
  // the bell keeper's locked hut
  P.room(36, 8, -30, 6, 7, { h: 4, roof: 'flat', skin: 'hut', doors: [{ side: 'w', at: 0, w: 3, h: 3, when: { flag: 'bellroom' } }] });

  const pot = (x, y, z) => P.prop(x, y, z, 1.3, 1.3, 1.3, (px, py, pz, a) => { a.box(px - .1, py + .3, pz, 1.1, .6, .8, '#7a5a38', 'wood', 0, .3, 0); a.box(px - .1, py + .62, pz, 1.14, .08, .84, '#c8a878', 'cloth', 0, .3, 0); a.box(px + .15, py + .95, pz + .1, .8, .55, .6, '#6a4a2e', 'wood', 0, -.4, 0); a.box(px + .5, py + .2, pz - .5, .28, .4, .28, '#e85a3a', 'plain'); });
  const post = (x, y, z) => P.prop(x, y, z, .7, 2.6, .7, (px, py, pz, a) => { for (let i = 0; i < 5; i++) a.box(px, py + .25 + i * .5, pz, .5, .5, .5, i % 2 ? '#f4ecd8' : '#c83a3a', 'wood'); a.glow(px, py + 2.85, pz, .42, .42, .42, '#ffd27a', 0, .6, .6); });
  const coil = (x, y, z) => P.prop(x, y, z, 1.2, .8, 1.2, (px, py, pz, a) => { for (let i = 0; i < 4; i++) for (const yaw of [0, PI / 4]) a.box(px, py + .12 + i * .18 + yaw * .01, pz, 1.1 - i * .14, .16, 1.1 - i * .14, i % 2 ? '#c8a878' : '#a8885a', 'cloth', 0, yaw + i * .2, 0); });
  const boulder = (x, y, z, s) => P.prop(x, y, z, 2 * s, 2.2 * s, 2 * s, (px, py, pz, a) => { a.box(px, py + .8 * s, pz, 2 * s, 1.6 * s, 1.8 * s, '#5a6072', 'stone', .1, hash(x, z) * 3, .12); a.box(px + .3 * s, py + 1.8 * s, pz - .2 * s, 1.2 * s, 1 * s, 1.2 * s, '#6a7084', 'stone', .2, hash(z, x) * 3, 0); a.box(px - .7 * s, py + .2 * s, pz + .7 * s, .8 * s, .4 * s, .8 * s, '#3a5a4a', 'leaf', 0, .7, 0); });
  pot(3, 0, 40); pot(39, 0, 34); coil(28, 0, 39); post(5, 0, 18); post(23, 0, 15); post(27, 0, 40); boulder(6, 0, 37, 1.1); boulder(38, 0, 24, 1.3); boulder(22, 0, 38, .8);
  post(-17, 6, 36); coil(-17, 6, 20); post(-39, 6, 12); boulder(-38, 6, 31, 1.6); boulder(-19, 6, 17, 1.4); boulder(-19, 6, 27, 1.5); boulder(-38, 6, 20, .9);
  boulder(-4, 14, -40, 1.6); boulder(3, 14, -22, 1.1); boulder(-24, 14, -20, 1.2); boulder(0, 14, -9, 1); post(-9, 14, -29.4); post(-9, 14, -36.6); boulder(-20, 14, -18, .8); boulder(-32, 14, -17, 1.3);
  boulder(8, 8, 5, 1.1); post(23, 8, 5); post(41, 8, -18); boulder(30, 8, -39, 1.3); post(25, 8, -16);
  P.prop(31, 8, -18, 1.8, 2.4, 1.8, (x, y, z, a) => {        // the foghorn
    a.box(x, y + .5, z, 1, 1, 1, '#4a5060', 'metal'); for (let i = 0; i < 4; i++) a.box(x, y + 1.4 + i * .06, z + .3 - i * .42, .6 + i * .3, .6 + i * .3, .46, i % 2 ? '#c8984a' : '#e8b85a', 'metal'); a.box(x, y + 1.6, z - 1.4, 1, 1, .1, '#2a2018', 'metal');
  });
  // ribs of a wrecked ship on the cove strand
  for (let i = 0; i < 4; i++) P.prop(-20 + i * .2, 0, 40.4 + i * 1.1, .6, 2.4, .6, (x, y, z, a) => { a.box(x + .2, y + 1.2, z, .4, 2.6, .4, '#3a2a22', 'wood', 0, 0, -.3); a.box(x + .8, y + 2.3, z, 1, .3, .4, '#3a2a22', 'wood', 0, 0, -.5); });

  const sites = {
    a: site(14, 0, 27, 14, 12), b: site(-28, 6, 20, 14, 12), c: site(-8, 14, -18, 14, 12), top: site(tower.x, 30, tower.z, 7, 7),
    lm: site(-6, 14, -35, 3, 3), hide: site(-30, 0, -12, 6, 6), npc: site(36, 0, 28, 2, 2), s0: site(4, 0, 32, 1, 1), s1: site(-17, 6, 32, 1, 1)
  };
  const map = {
    id: 'lighthouse', name: 'The Last Lighthouse', line: 'Somebody has to stand at an edge and say stop.', cast: 'lighthouse', feel: 'open', arriveName: 'The ship’s lantern', homeHint: 'Walk into the lantern',
    theme: { sky: ['#0a1030', '#5a7ab0'], fog: [58, 170], sun: '#d8e4ff', light: [.74, .82, 1], air: ['#bfe8ff'], abyss: { type: 'water', colors: ['#081a38', '#123258', '#9ad0ff'] } },
    floorY: -14,
    palette: { top: '#8a8a78', side: '#4a5060', under: '#2a3040', trim: '#d8d0b0', pattern: 'stone' },
    skins: {
      moor: { top: '#66905e', side: '#6a5e58', under: '#2a3040', trim: '#b8e098', pattern: 'leaf' },
      cliff: { top: '#8a8a94', side: '#687084', under: '#2a3040', trim: '#c8d0e0', pattern: 'stone' },
      sand: { top: '#d8bc84', side: '#8a7460', under: '#4a3e34', trim: '#fff0c0', pattern: 'sand' },
      cove: { top: '#7a9a62', side: '#7a6458', under: '#3a2e28', trim: '#c8e8a0', pattern: 'leaf' },
      ledge: { top: '#b0a488', side: '#6a6470', under: '#2a3040', trim: '#f0ece0', pattern: 'stone' },
      bell: { top: '#8aa278', side: '#5a6272', under: '#2a3040', trim: '#d8e8c0', pattern: 'leaf' },
      path: { top: '#c4ac82', side: '#6a5e58', under: '#2a3040', trim: '#f0dcae', pattern: 'sand' },
      bed: { top: '#1c3a58', side: '#24324a', under: '#101828', trim: '#4a6a8a', pattern: 'stone' },
      cave: { top: '#4a7068', side: '#2e3a48', under: '#18202a', trim: '#8affd8', pattern: 'stone' },
      lamp: { top: '#c8a85a', side: '#2a3040', under: '#1a1e2c', trim: '#fff2a8', pattern: 'metal' },
      plank: { top: '#9a7650', side: '#5a4030', under: '#30221a', trim: '#d8c8a0', pattern: 'wood' },
      iron: { top: '#7a8494', side: '#3a4050', under: '#20242e', trim: '#f0c860', pattern: 'metal' },
      light: { top: '#fff2a8', side: '#e8c860', under: '#b89838', trim: '#ffffff', pattern: 'soft' },
      hut: { top: '#a88860', side: '#6a4838', under: '#382820', trim: '#f4ecd8', pattern: 'wood', wall: '#c8bca0' }
    },
    land: {
      cell: 1, box: [-44, -44, 44, 44], base: -10, y: -6, seed: 39, skin: 'bed', rock: 'cliff',
      ops: [
        { op: 'paint', shape: { rect: [0, 0, 90, 90] }, walk: false },
        // the landing beach (and where goblins camp), the west cove headland and its strand
        { op: 'raise', shape: { poly: [[0, 34], [3, 17], [14, 13], [30, 14], [44, 11], [43, 40], [33, 44], [17, 40], [7, 44]], rough: .3 }, y: 0 },
        { op: 'raise', shape: { poly: [[-41, 7], [-30, 3], [-14, 8], [-13, 24], [-16, 36], [-28, 40], [-41, 36]], rough: .35 }, y: 6 },
        { op: 'level', shape: { rect: [-28, 36.5, 12, 7] }, y: 6 },
        { op: 'raise', shape: { poly: [[-38, 40], [-17, 40], [-13, 44], [-40, 44]] }, y: 0 },
        { op: 'level', site: 'b', margin: 2 },
        { op: 'raise', shape: { rect: [19, 10.5, 9, 5] }, y: 0 },                     // the strand under the ledge
        // the gatehouse ledge and the high moor
        { op: 'raise', shape: { poly: [[3, -8], [24, -8], [30, -2], [30, 4], [24, 8], [9, 8], [4, 4]] }, y: 8 },
        { op: 'raise', shape: { poly: [[-34, -8], [-6, -6], [8, -10], [8, -40], [-2, -44], [-14, -43], [-13, -33], [-16, -26], [-23, -21], [-34, -18]], rough: .2 }, y: 14 },
        { op: 'level', site: 'c', margin: 1 },
        { op: 'dig', shape: { at: [-24, -33], r: 10.2 }, y: -6 },                      // the chasm round the tower
        // the bell rock, the lonely stack and the western skerry
        { op: 'raise', shape: { poly: [[23, -14], [34, -18], [42, -16], [44, -30], [39, -42], [26, -42], [22, -30]], rough: .25 }, y: 8 },
        { op: 'raise', shape: { at: [39, -7], r: 3.4 }, y: 8 },
        { op: 'raise', shape: { rect: [-40, -23, 7, 8] }, y: 8 },
        { op: 'raise', shape: { rect: [-33.5, -1, 17, 8] }, y: 8 },                   // the blowhole shelf
        // the gate cutting: a fang of rock between the ledge and the moor, the path cut through it
        { op: 'raise', shape: { rect: [16, -15, 12, 14] }, y: 19 },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.cutting },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.cliffpath },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.causeway },
        { op: 'trail', w: 4, skin: 'path', pts: trails.shelf },
        { op: 'cave', shape: { at: [-6, 3.5], r: 3.2 }, y: -6, h: 9.5 },                // swim under the causeway arch
        { op: 'paint', shape: { at: [-6, 3.5], r: 3.2 }, walk: false, y: -6 },
        // the sea cave under the moor, and the blowhole broken up through its roof
        { op: 'cave', pts: [[-40, 0, -12], [-32, 0, -12], [-24, 0, -13]], w: 7, h: 6, skin: 'cave', under: 'stalactite' },
        { op: 'dig', shape: { at: [-29, -8.4], r: 3 }, y: 0 },
        { op: 'paint', shape: { at: [-29, -10], r: 3 }, skin: 'cave' },
        { op: 'paint', shape: { poly: [[2, -8], [31, -8], [31, 9], [2, 9]] }, skin: 'ledge' },
        { op: 'paint', shape: { rect: [33, -28, 24, 32] }, skin: 'bell' },
        { op: 'paint', shape: { at: [39, -7], r: 4 }, skin: 'bell' },
        { op: 'paint', shape: { rect: [-40, -23, 9, 10] }, skin: 'ledge' },
        { op: 'paint', shape: { rect: [-33.5, -1, 19, 9] }, skin: 'cove' },
        { op: 'paint', shape: { poly: [[-41, 3], [-14, 3], [-12, 40], [-41, 40]] }, skin: 'cove' },
        { op: 'paint', shape: { rect: [22, 28, 46, 34] }, skin: 'sand' }, { op: 'paint', shape: { rect: [-27, 42, 28, 5] }, skin: 'sand' },
        { op: 'paint', shape: { rect: [-13, -25, 43, 38] }, skin: 'moor' },
        // the foot of the cliff path stays walkable floor: a steep cell here let a goblin swim into the bank
        { op: 'level', shape: { rect: [34, 12.5, 2, 1] }, y: 2.4 }
      ]
    },
    flags: ['lens', 'bellroom'],
    volumes: [
      { k: 'water', id: 'sea', x: 0, z: 0, w: 112, d: 112, bed: -10, levels: [SEA], deep: 'swim' },
      // past the buoys the current takes you and sets you back ashore, short of the bitten edge
      ...[[0, -83, 220, 54], [0, 83, 220, 54], [-83, 0, 54, 112], [83, 0, 54, 112]].map(([x, z, w, d], i) => ({ k: 'water', id: 'race' + i, x, z, w, d, bed: -10, levels: [SEA], deep: 'reset' }))
    ],
    switches: [{ flag: 'lens', k: 'crank', at: [-24, 30, -36.4], mode: 'toggle' }, { flag: 'lens', k: 'crank', at: [-1, 14, -12], mode: 'toggle' }, { flag: 'bellroom', k: 'plate', at: [27, 8, -21], mode: 'hold' }],
    lights: [{ at: [-36, 3, -12], r: 7 }, { at: [-26, 3, -13], r: 7 }],
    start: [33, 0, 33], exit: [30, 8, -30],
    checkpoints: [[33, 0, 33], [14, 0, 27], [-28, 6, 20], [-8, 14, -18], [30, 8, -26], [tower.x, 30, tower.z], [-30, 0, -12], [20, 8, 0]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: 16, y: 9.3, z: -7, w: 5, yaw: PI, needs: ['a', 'b'], any: true }, { id: 'g2', x: -29.1, y: 16.85, z: -37.7, w: 3, yaw: -.742, needs: ['c'] }],
    zones: [{ x: 33, y: 0, z: 33, r: 5, yaw: .72, pitch: .36, dist: 8.5 }, { x: tower.x, y: 30, z: tower.z, r: 6, yaw: .3, pitch: .72, dist: 9 }, { x: 30, y: 8, z: -26, r: 5, yaw: .9, pitch: .46, dist: 9 }],
    secrets: [[-25, 0, -14.5], [-40, 8, -24], [37, 8, -30], [39, 8, -7]],
    chests: [[-25, 0, -10.6], [-41, 8, -25], [37.4, 8, -32], [-3, 14, -42]],
    nooks: [[-25, 0, -14.5], [-40, 8, -24], [37, 8, -30], [39, 8, -7], [-35, 0, 42], [-3, 14, -42], [-36, 8, -2]],
    props: ['wrecked ribs', 'lobster pot', 'foghorn', 'warning post', 'boat crane', 'rope coil'],
    mechanic: { id: 'light_bridges', family: 'light solid' },
    find: { id: 'gullkey', name: 'The Gull With A Key', at: [32, 0, 24], r: 2, v: 'TRACK', p: { trail: [{ x: 24, y: 0, z: 36 }, { x: 16, y: 0, z: 38 }, { x: 9, y: 0, z: 36 }] } },
    walkFlags: ['bellroom', 'lens'], walkSpots: {},
    tour: [[24, 0, 30], '@a', [3, 0, 32], 'A-B', 'islet-B', '@b', 'causeway', 'cutting', '@c', [-9, 14, -33], 'C-tower', 'tower', 'tower-T', '@top']
  };
  finish(map, P, [33, 0, 39.4], [30, 8, -36.4]);

  map.art = artOf(map, P, (art, K) => {
    const R = art.R, white = '#f0ece0', red = '#c83a3a', iron = '#2a3040', wood = '#5a4030', rock = ['#4a5060', '#3c4250', '#565c6c'], foam = '#e8f8ff';
    const ground = (x, z) => { const y = art.ground(x, z); return Number.isFinite(y) ? y : -40; };
    // surf where the sea meets rock
    for (let x = -43.5; x <= 43.5; x += 1) for (let z = -43.5; z <= 43.5; z += 1) {
      if (ground(x, z) > SEA - 2 || hash(x, z, 3) < .35) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ground(x + dx, z + dz) > SEA) { art.box(x + dx * .28, SEA + .03, z + dz * .28, dx ? .34 : .5 + hash(x, z) * .5, .08, dz ? .34 : .5 + hash(z, x) * .5, foam, 'snow'); break; }
    }
    // THE LANDMARK: the striped tower standing in its chasm, the lamp room and the great beam
    for (let y = -10, i = 0; y < 29.3; y += 3.4, i++) { const top = Math.min(29.3, y + 3.4), r = 5.5 - (y + 10) * .012; K.drum(tower.x, y, tower.z, top, r, i % 2 ? red : white, 'brick'); }
    for (const [y, a] of [[18, 1.3], [21.5, 2.3], [25.5, .4], [3, .9], [9, -.7], [9, 2.4]]) { const r = 5.2; art.glow(tower.x + Math.sin(a) * r, y, tower.z + Math.cos(a) * r, .9, 1.5, .2, '#ffd27a', 0, a, 0); art.box(tower.x + Math.sin(a) * r, y + .95, tower.z + Math.cos(a) * r, 1.3, .3, .5, iron, 'metal', 0, a, 0); }
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU + .39, x = tower.x + Math.sin(t) * 5.9, z = tower.z + Math.cos(t) * 5.9; art.box(x, 35.6, z, .24, 11, .24, iron, 'metal'); }
    for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; art.box(tower.x + Math.sin(t) * 6, 41, tower.z + Math.cos(t) * 6, 1.65, .6, .6, iron, 'metal', 0, t, 0); }
    for (const [y, r, c] of [[41.3, 5.6, red], [42.3, 4.4, red], [43.3, 3, red], [44.3, 1.7, red], [45.3, .5, '#fff2a8']]) K.drum(tower.x, y, tower.z, y + 1.02, r, c, 'roof');
    const lamp = art.group(tower.x, 38, tower.z, (b, l) => { l.box(0, 0, 0, 2.2, 3, 2.2, '#fff2a8'); l.box(0, 0, 0, 2.2, 3, 2.2, '#fffbe0', 'plain', 0, .785, 0); b.box(0, -1.8, 0, 3, .5, 3, iron, 'metal'); b.box(0, 1.8, 0, 3, .4, 3, iron, 'metal'); });
    const ray_ = art.group(tower.x, 38, tower.z, (b, l) => { for (let i = 1; i < 19; i++) l.box(0, -i * .42, i * 2.5, .3 + i * .19, .16, 1.5, i % 2 ? '#fff6c8' : '#ffe88a'); });
    art.anim((dt, t) => { const a = t % beam / beam * TAU; ray_.rotation.y = a; lamp.rotation.y = a; });
    // where each bridge of light will be: lantern posts at both ends, and motes along the way
    for (const [a, b] of [[[22.3, 8, -28], [7, 14, -28]], [[-40, 8, -3], [-40, 8, -20]]]) {
      for (const q of [a, b]) for (const s of [-2.1, 2.1]) { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), x = q[0] - (b[2] - a[2]) / L * s, z = q[2] + (b[0] - a[0]) / L * s; art.box(x, q[1] + .5, z, .3, 1.6, .3, iron, 'metal'); art.glow(x, q[1] + 1.55, z, .5, .5, .5, '#fff2a8', 0, .7, .7); }
      for (let u = .08; u < 1; u += .1) art.glow(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - .7, a[2] + (b[2] - a[2]) * u, .16, .16, .16, '#fff2a8', .7, .7, .7);
    }
    // the sea cave: glowing shards, drips, old crates and a smugglers' lamp in the dark
    for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, x = -39 + i * .8, z = -12.4 + s * 3.2, h = .5 + hash(i, 1) * 1.6; art.glow(x, .3 + h * .3 + hash(i, 2) * 1.8, z, .22, h * .5, .22, i % 3 ? '#5affc8' : '#8ab8ff', 0, i, .4 * s); }
    for (let i = 0; i < 30; i++) K.decal(-39 + R() * 15, 0, -15 + R() * 5.6, .22 + R() * .4, .2, i % 3 ? '#8aa8a0' : '#5affc8', R() * 3, .02 + (i % 4) * .002);
    art.box(-27, .5, -15.4, 1, 1, 1, '#7a5a38', 'wood', 0, .4, 0); art.glow(-27, 1.3, -15.4, .4, .5, .4, '#ffd27a'); art.box(-23.4, .35, -13.8, .9, .7, .7, '#8a6a48', 'wood');
    // the blowhole: a ring of wet stones and spray
    K.paintRing(-29, 0, -10, 1.7, '#e8f8ff', 14, .3, .05); art.smoke(-29, .4, -10, ['#e8f8ff', '#bfe8ff'], 2.2); art.sparkle(-29, 4, -10, 1.6, [foam, '#bfe8ff'], 14, 5);
    // moor: stone walls along the brink, heather, a cairn and sheep-bitten tufts
    for (let i = 0; i < 26; i++) { const x = -32 + i * 1.5; if (ground(x, -7.6) > 13) art.box(x, 14.3, -7.4 + hash(i) * .2, 1.1, .6 + hash(i, 2) * .3, .5, '#8a8a94', 'stone', 0, hash(i, 3) * .3, 0); }
    for (let i = 0; i < 150; i++) { const x = -32 + hash(i, 5) * 39, z = -42 + hash(i, 6) * 33, y = ground(x, z); if (y < 13.9 || y > 14.1 || (x > -15 && x < -1 && z > -24 && z < -12)) continue; K.box(x, y + .16, z, .3, .3, .3, ['#8a6aa8', '#a88ac8', '#6a8a50'][i % 3], 'leaf', hash(i, 7) * 3); }
    for (let k = 0; k < 6; k++) art.box(-3 + (k % 2) * .1, 14.2 + k * .34, -43, 1.3 - k * .19, .34, 1.2 - k * .17, k % 2 ? '#8a8a94' : '#aaaab4', 'stone', 0, k, 0);
    // shells and tide lines on the sand
    for (let i = 0; i < 90; i++) { const x = 2 + hash(i, 5) * 40, z = 15 + hash(i, 6) * 27, y = ground(x, z); if (y !== 0) continue; if (i % 3) K.decal(x, 0, z, 1.2 + hash(i, 7) * 2, .16, '#c8a870', .15, .014 + (i % 4) * .001); else art.box(x, .06, z, .24, .12, .2, i % 2 ? '#f4ecd8' : '#e89a8a', 'bone', 0, i, 0); }
    for (let i = 0; i < 70; i++) { const q = map.sites[['a', 'b', 'c'][i % 3]], x = q.x + (hash(i, 11) - .5) * (q.w + 5), z = q.z + (hash(i, 12) - .5) * (q.d + 5); if (Math.abs(ground(x, z) - q.y) > .1) continue; if (i % 3 === 0) K.decal(x, q.y, z, .5 + hash(i, 13), .3, '#8a7058', hash(i, 14) * 3, .012); else { art.box(x, q.y + .09, z, .14, .18, .14, i % 3 === 1 ? '#8ac86a' : '#b89ad8', 'leaf', 0, i, 0); art.box(x + .2, q.y + .06, z + .12, .1, .12, .1, '#f4ecd8', 'leaf', 0, i, 0); } }
    for (const [x, z] of [[8.5, 33.5], [-34.5, 26.5]]) { const y = ground(x, z); for (let i = 0; i < 6; i++) art.box(x + Math.sin(i) * .7, y + .12, z + Math.cos(i) * .7, .4, .24, .3, '#6a6a74', 'stone', 0, i, 0); art.fire(x, y + .2, z, ['#ff8a2a', '#ffd27a'], .9); art.box(x + 1.4, y + .3, z, .4, .6, 1.6, '#6a4a30', 'wood', 0, .3, 0); }
    K.paintRing(-8, 14, -18, 5.6, white, 36, .24, .02);
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, L = i % 2 ? 3 : 4.8; K.decal(-8 + Math.sin(t) * L / 2, 14, -18 + Math.cos(t) * L / 2, i % 2 ? .24 : .4, L, i === 4 ? red : white, t, .022 + i * .001); }
    K.paintRing(14, 0, 27, 4.8, '#f0e0b0', 30, .22, .02); K.paintRing(-28, 6, 20, 4.6, '#d8c890', 28, .22, .02); K.paintRing(30, 8, -28, 3.4, '#e8f0c8', 24, .24, .02);
    // the storm gate: ship's timbers over the cutting and an iron arch high on the tower stair
    for (const [g, c, top] of [[map.gates[0], wood, 6.2], [map.gates[1], iron, 5.6]]) {
      const cs = Math.cos(g.yaw), sn = Math.sin(g.yaw);
      for (const e of [-1, 1]) { const x = g.x + cs * e * (g.w / 2 + 1), z = g.z - sn * e * (g.w / 2 + 1); art.box(x, g.y + top / 2 - 1, z, .7, top + 2, .7, c, 'wood', 0, g.yaw, e * .06); art.glow(x, g.y + top + .5, z, .6, .7, .6, '#fff2a8', 0, .7, 0); }
      art.box(g.x, g.y + top - .2, g.z, g.w + 3, .5, .6, c, 'wood', 0, g.yaw, 0);
      for (let i = -2; i <= 2; i++) { art.box(g.x + cs * i * .9, g.y + top - 1 + (i % 2) * .2, g.z - sn * i * .9, .1, 1, .1, iron, 'metal'); art.glow(g.x + cs * i * .9, g.y + top - 1.7 + (i % 2) * .2, g.z - sn * i * .9, .3, .36, .3, i % 2 ? '#ff8a5a' : '#ffd27a'); }
    }
    // the bitten edge: far out the sea stops at a tooth-marked brink, and past it there is nothing
    for (let i = 0; i < 40; i++) {
      const u = i / 39, x = 66 + Math.sin(u * PI * 7) * 4 - u * 4, z = -70 + u * 140, bite = Math.abs(Math.sin(u * PI * 7));
      art.far(x + 8, SEA + .1, z, 10, .2, 3.8, '#05060c'); art.far(x + 3 - bite * 2, SEA + .2, z, 1.4 + bite, 1.2, 3.6, '#e8f4ff', 'snow'); art.far(x + 17, SEA, z, 14, .1, 3.8, '#000004');
      if (i % 3 === 0) art.far(x + 4, SEA + 1 + bite * 2, z, 1.1, 2.6, 1.4, '#c8d8f0', 'snow');
    }
    // a ring of buoys where the tide race begins: swim past them and you are swept back
    for (let u = -52; u <= 52; u += 8) for (const [x, z] of [[u, -55.5], [u, 55.5], [-55.5, u], [55.5, u]]) { art.far(x, SEA + .2, z, .8, .7, .8, '#c83a3a', 'wood'); art.far(x, SEA + .75, z, .5, .4, .5, '#f0ece0', 'wood'); art.far(x, SEA + 1.12, z, .24, .3, .24, '#ffd27a'); }
    // boats on the water and sea stacks far out
    const hull = (x, z, yaw, c) => {
      const c_ = Math.cos(yaw), s = Math.sin(yaw), put = (lx, y, lz, w, h, d, col, kind) => art.box(x + lx * c_ + lz * s, y, z - lx * s + lz * c_, w, h, d, col, kind, 0, yaw, 0);
      put(0, SEA, 0, 2.2, 1, 5, c, 'wood'); put(0, SEA, 2.8, 1.3, .9, 1.3, c, 'wood'); put(0, SEA + .6, 0, 2.5, .24, 5.2, '#f4ecd8', 'wood');
      put(0, SEA + 3, .4, .22, 5, .22, wood, 'wood'); put(.8, SEA + 3.4, .4, 1.4, 2.8, .08, '#e8e0c8', 'cloth'); art.glow(x, SEA + 5.8, z, .4, .4, .4, '#ffd27a');
    };
    for (const [x, z, yaw, c] of [[-6, 22, .3, '#c83a3a'], [52, 20, 1.5, '#2a7aa8'], [-52, 2, -.9, '#e8a83a'], [14, -52, -.2, '#8a5ac8']]) hull(x, z, yaw, c);
    for (const [x, z, h] of [[-58, -20, 20], [-52, 32, 11], [14, -60, 24], [36, -56, 14], [-10, 58, 9], [54, -44, 16]]) for (let k = 0; k < 4; k++) art.far(x + hash(x, k) * 2, -8 + h * (k + .5) / 4, z + hash(z, k) * 2, 7 - k * 1.3, h / 4 + .1, 7 - k * 1.3, rock[k % 3], 'stone', 0, k, 0);
    // the road from the landing
    for (let i = 0; i < 26; i++) K.decal(31 - i * .65 + hash(i) * .4, 0, 31 - Math.sin(i * .2) * 3, 1.3, 1, '#a89470', .3, .016 + (i % 3) * .002);
    // the arrival lantern and the home one: iron frames as tall as a house
    const lantern = (x, y, z, yaw) => K.archway(x, y, z, yaw, (px, py, pz, i) => { K.raw.box(px, py, pz, .5, 1.04, .5, iron, 'metal', yaw); if (i === 6) K.raw.glow(px, py + .7, pz, .7, .7, .7, '#ffd27a', yaw); }, (px, py, pz, i) => { art.box(px, py, pz, 1.16, .5, .6, iron, 'metal', 0, yaw, i * -.09); if (i === 0) { art.glow(px, py + 1, pz, 1, 1.2, 1, '#fff2a8', 0, yaw + .7, 0); art.box(px, py + 1.8, pz, 1.6, .3, 1.6, red, 'roof', 0, yaw, 0); } });
    lantern(33, 0, 39.4, PI); lantern(30, 8, -36.4, 0);
    // gulls, and stars far out
    const gulls = Array.from({ length: 3 }, (_, i) => art.group(0, 0, 0, b => { b.box(0, 0, 0, .3, .24, .8, white, 'fur'); for (const s of [-1, 1]) b.box(s * .65, .1, 0, 1, .08, .4, white, 'fur', 0, 0, s * .3); b.box(0, 0, .5, .14, .1, .26, '#e8a83a'); }));
    art.anim((dt, t) => gulls.forEach((g, i) => { const a = t * (.2 + i * .03) + i * 1.4, r = 14 + i * 4; g.position.set(tower.x + Math.sin(a) * r, 30 + i * 2.2 + Math.sin(t + i) * .8, tower.z + 10 + Math.cos(a) * r); g.rotation.y = a + PI / 2; }));
    for (let i = 0; i < 40; i++) art.far(Math.sin(i * 2.39) * 85, 14 + hash(i) * 45, Math.cos(i * 2.39) * 85, .45, .45, .45, '#e8f4ff');
    art.sparkle(tower.x, 39, tower.z, 3, ['#fff2a8', '#ffffff'], 4, .2); art.sparkle(62, 1, 0, 30, ['#d8f0ff'], 5, .6); art.sparkle(-32, 2, -12, 5, ['#8affd8'], 3, .4);
  });
  return map;
})();

/* ================================================================================================
   49  The Ghost Railway: a mountain pass at midnight. Stations on their own shelves, a tunnel through
      the black hill to the goods yard, a ravine with trains that are not there, and the clock in it.
   ================================================================================================ */
const railway = (() => {
  const P = plan(), base = -14;
  const T = terrain(P, base, [
    [Po([[-44, 4], [-8, 6], [-6, 14], [-9, 34], [-16, 44], [-44, 44]]), 6, 'parlour'],
    [Rc(-8, 12, -6, 34), 6, 'parlour'],
    [Rc(-36, 4, -6, 12), 0, 'cutting'],                                  // the cutting before the tunnel
    [Po([[-44, -44], [-8, -44], [-6, -30], [-6, -12], [-44, -12]]), 0, 'yard'],
    [Rc(-44, -12, -6, 4), 18, 'hill'], [Rc(-44, -44, -40, -12), 20, 'hill'], [Rc(-44, 4, -40, 12), 16, 'hill'],
    [Po([[16, -4], [42, -4], [44, 26], [34, 30], [16, 24]]), 12, 'upper'],
    [Po([[16, -40], [30, -44], [44, -40], [44, -20], [16, -20]]), 6, 'goods'],
    [Rc(40, -20, 44, -6), 20, 'hill'], [Rc(40, 30, 44, 44), 22, 'hill'],
    [Rc(-2, -44, 14, -30), 22, 'signal'],                                // the signal rock in the ravine
    [Rc(2, 30, 16, 44), 12, 'mouth'],                                    // the tunnel mouth home
    [Ci(20.6, -36, 7.6), null],                                          // the well of the iron coil
    [Rc(-36, 8, -22, 12), null], [Rc(34, -12, 36, -12), null],            // the two ramps
    [Rc(-24, -12, -16, 4), null],                                        // the tunnel
    [Ci(-46, 46, 13), null], [Ci(-46, -46, 6), null], [Ci(46, 12, 7), null], ...mount(-36, -2.5, 3.6, 6, 'hill', 18), ...mount(-10, -2, 4.5, 6, 'hill', 18), ...mount(-37, 19, 4.5, 6, 'hill', 6),
    [Rc(-46, -10, -40, 2), null], [Ci(-28, -4, 4), null], [Ci(-44, 40, 8), null], [Ci(38, 24, 6), null], [Ci(-40, -26, 6), null]
  ]);
  const ramps = [[[-22, 0, 10], [-36, 6, 10], 4]];
  ramps.forEach(([a, b, w], i) => P.ramp('ramp' + i, a, b, w, { skin: 'sleepers' }));
  // the switchback from the goods yard up to the upper station
  const bank = [[28, 6, -22], [28, 6, -18], [39, 9, -13], [28, 12, -4]];
  P.pa('ramp1', bank, { w: 4, skin: 'sleepers', hold: 'none' });
  // through the hill: a long black tunnel, lamps and whispers
  P.room(-20, 0, -4, 8, 16, { h: 8, roof: 'flat', skin: 'arches', walls: 'ew', doors: [] });
  P.walks.tunnel = { pts: [[-20, 0, 8], [-20, 0, -16]] };
  // the great viaduct between the two stations
  P.br('A-B', [-6, 6, 17], [16, 12, 7], { skin: 'viaduct', w: 3, style: 'planks' });
  // the ghost spans: only there while the midnight goods is passing
  const goods = { on: 10, off: 8, phase: 0 }, span = (name, a, b) => { P.br(name, a, b, { skin: 'ghost', w: 3, style: 'planks', blink: goods }); P.walks[name].blink = goods; };
  span('P-ghost', [16, 6, -22.6], [10.6, 3, -15.6]);
  P.deck(9, 3, -15, 4, 4, { skin: 'refuge', hold: 'none' });
  span('ghost-C', [7.4, 3, -15], [-7, 0, -20.2]);
  // the iron coil up to the signal box
  P.pa('P-coil', [[30, 6, -36], [25.6, 6, -36]], { skin: 'viaduct', hold: 'none' });
  P.sp('coil', { x: 20.6, z: -36, r: 5, y0: 6, y1: 22, a0: PI / 2, sweep: -PI * 5, skin: 'iron', look: 'stairs' });
  P.br('coil-T', [15.6, 22, -36], [13, 22, -36], { skin: 'iron', w: 3, sag: 0 });
  // an iron fence rings the coil's well, so the only way onto the stair is through its gate
  const coilFence = Array.from({ length: 15 }, (_, i) => { const a = PI / 2 + .25 + i * (TAU - .5) / 14; return [20.6 + Math.sin(a) * 7.25, 6, -36 + Math.cos(a) * 7.25]; });
  for (let i = 0; i + 1 < coilFence.length; i++) P.add({ k: 'wall', a: coilFence[i], b: coilFence[i + 1], h: 2.4, t: .3, hide: true });
  // over the hill: a long rope walk from the signal rock, and the crest right above the tunnel
  P.deck(-20, 18, -4, 8, 16, { skin: 'crest', hold: 'none' });
  P.br('T-hill', [-2, 22, -31], [-8, 18, -10], { skin: 'sleepers', w: 3, style: 'planks', sag: .3 });
  // the tunnel mouth: a span from the upper station, and the sleeper walk back down to platform one
  P.br('B-X', [19, 12, 24], [13, 12, 32], { skin: 'viaduct', w: 3, style: 'planks', sag: 0 });
  P.br('X-A', [2, 12, 38], [-10, 6, 36], { skin: 'sleepers', w: 3, style: 'planks', sag: .2 });
  // the ghost carriage that shuttles up to the upper station
  const car = P.deck(-1.8, 6, 27, 8.4, 3.4, { skin: 'carriage', hold: 'none', route: { pts: [[-1.8, 6, 27], [5, 9, 24], [11.8, 12, 20]], period: 26, stops: 4, loop: false } });
  P.ride('carriage', car, [-8, 6, 27], [-1.8, 6, 27], [11.8, 12, 20], [19, 12, 20]);
  P.zip('T-S', [2, 22, -34], [-30, 6, 22], { shortcut: true });
  P.room(-34, 0, -30, 6, 7, { h: 4, roof: 'flat', skin: 'lamproom', doors: [{ side: 'e', at: 0, w: 3, h: 3, when: { flag: 'lamproom' } }] });

  const trolley = (x, y, z, turn) => P.prop(x, y, z, 1.8, 1.6, 1.3, (px, py, pz, a) => { a.box(px, py + .45, pz, 1.7, .18, 1.1, '#7a5a3a', 'wood', 0, turn, 0); for (const e of [-.6, .6]) a.box(px + e, py + .2, pz, .3, .4, 1.2, '#2a2430', 'metal', 0, turn, 0); for (const [dx, dy, w, h, c] of [[-.4, .84, .7, .6, '#8a4a3a'], [.42, .78, .6, .5, '#3a5a6a'], [-.1, 1.36, .8, .4, '#c8a85a']]) { a.box(px + dx, py + dy, pz, w, h, .8, c, 'cloth', 0, turn + dx * .3, 0); a.box(px + dx, py + dy + h / 2 + .05, pz, w * .4, .1, .14, '#e8d8b0', 'metal', 0, turn, 0); } });
  const lampPost = (x, y, z) => P.prop(x, y, z, .7, 3.4, .7, (px, py, pz, a) => { a.box(px, py + 1.6, pz, .2, 3.2, .2, '#2c3a4c', 'metal'); a.box(px, py + 3.5, pz, 1, .16, .2, '#2c3a4c', 'metal'); for (const e of [-.42, .42]) { a.glow(px + e, py + 3.2, pz, .34, .46, .34, '#ffe0a0'); a.box(px + e, py + 3.48, pz, .46, .12, .46, '#2c3a4c', 'metal'); } });
  const bench = (x, y, z, face) => P.prop(x, y, z, 2.8, 1.1, .9, (px, py, pz, a) => { a.box(px, py + .55, pz, 2.6, .16, .7, '#3a6a58', 'wood'); a.box(px, py + 1.05, pz - face * .34, 2.6, .6, .12, '#3a6a58', 'wood'); for (const e of [-1.15, 1.15]) a.box(px + e, py + .3, pz, .16, .6, .7, '#2c3a4c', 'metal'); });
  // a dead wagon left on a siding
  const wagon = (x, y, z, c) => P.prop(x, y, z, 5, 2.6, 2.4, (px, py, pz, a) => { a.box(px, py + 1.5, pz, 4.8, 2, 2.2, c, 'wood'); a.box(px, py + 2.6, pz, 5.1, .3, 2.5, '#2a2430', 'roof'); a.box(px, py + 1.5, pz, 1.2, 1.7, 2.26, '#2a2430', 'wood'); for (const e of [-1.7, 1.7]) for (const f of [-1.15, 1.15]) a.box(px + e, py + .4, pz + f, .9, .8, .16, '#1a1a22', 'metal', 0, 0, .78); });
  wagon(-36, 0, -18, '#6a3a3a'); wagon(-18, 0, -40, '#3a5a6a'); wagon(22, 6, -28, '#5a4a6a'); wagon(36, 12, 22, '#3a6a58');
  trolley(-29, 6, 16, .2); trolley(33, 6, -37, 1.4); trolley(-10, 0, -34, .8);
  lampPost(-38, 6, 38); lampPost(-30, 6, 38); lampPost(-9, 6, 13); lampPost(-9, 6, 33); lampPost(17.4, 12, 0); lampPost(38, 12, -3); lampPost(38, 12, 16); lampPost(-8, 0, -13.4); lampPost(-28, 0, -13.4); lampPost(32, 6, -41);
  bench(-20, 6, 40, -1); bench(-30, 6, 16, 1); bench(37, 12, -1, 1);
  const pine = (x, y, z, h) => P.prop(x, y, z, 1.1, h, 1.1, (px, py, pz, a) => { a.box(px, py + h * .2, pz, .4, h * .4, .4, '#3a2c24', 'bark'); for (let k = 0; k < 4; k++) a.box(px, py + h * (.34 + k * .2), pz, 2.4 - k * .55, h * .22, 2.4 - k * .55, k % 2 ? '#1c4a44' : '#143a38', 'leaf', 0, k * .8 + x, 0); });
  [[-39, -10], [-39, 1], [-31, -10.6], [-27, 1.6], [-13, -10.4], [-10, 1.4], [-31, -1], [-22, -10.8]].forEach(([x, z], i) => pine(x, 18, z, 3 + hash(i, 4) * 2));
  // the station house: you walk round its west end to the tunnel mouth
  P.prop(31, 12, 18, 18, 5, 2.4, (x, y, z, a) => {
    a.box(x, y + 1.6, z, 17.8, 3.2, 2.2, '#8a4a3a', 'brick'); for (let k = 0; k < 3; k++) a.box(x, y + 3.45 + k * .5, z, 18.4 - k * .5, .52, 3 - k * .9, k % 2 ? '#242c3c' : '#2e384c', 'roof');
    for (let i = -3; i <= 3; i++) { a.box(x + i * 2.4, y + 1.6, z, 1.3, 1.7, 2.3, '#3a2a2a', 'wood'); a.glow(x + i * 2.4, y + 1.75, z, 1, 1.2, 2.36, i % 2 ? '#ffd27a' : '#8affd8'); }
    a.box(x - 7, y + 5, z, 2, 2, 1, '#c8a85a', 'metal'); a.glow(x - 7, y + 5, z, 1.5, 1.5, 1.06, '#e8fff4'); a.box(x - 7, y + 5.25, z + .56, .14, .6, .04, '#1a1a22', 'metal'); a.box(x - 7, y + 5.25, z - .56, .14, .6, .04, '#1a1a22', 'metal');
  });
  P.prop(37, 12, 6, 1.6, 2.6, 1.6, (x, y, z, a) => {         // lost property
    a.box(x, y + 1.3, z, 1.4, 2.6, 1, '#5a4430', 'wood'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) a.box(x - .34 + j * .68, y + .5 + i * .76, z - .54, .56, .6, .1, ['#8a4a3a', '#3a5a6a', '#c8a85a'][(i + j) % 3], 'cloth'); a.glow(x, y + 2.8, z - .5, .6, .2, .1, '#8affd8');
  });
  // the waiting room: a stove and a ticket window
  P.prop(-39.4, 6, 30, 1.3, 2.6, 2.2, (x, y, z, a) => { a.box(x, y + 1.3, z, 1.1, 2.6, 2, '#4a3a58', 'wood'); a.glow(x + .58, y + 1.5, z, .06, .8, 1.1, '#ffd27a'); for (let i = -2; i <= 2; i++) a.box(x + .64, y + 1.5, z + i * .24, .06, .9, .05, '#2a2430', 'metal'); a.box(x, y + 2.75, z, 1.5, .25, 2.3, '#c8a85a', 'metal'); });
  P.prop(-.6, 22, -42.8, .8, 1.8, .8, (x, y, z, a) => { a.box(x, y + .6, z, .7, 1.2, .7, '#3a4658', 'metal'); for (let i = -1; i <= 1; i++) a.box(x + i * .22, y + 1.6, z, .1, .9, .1, i ? '#c83a3a' : '#c8a85a', 'metal', i * .3, 0, i * .2); });   // signal levers

  const sites = {
    a: site(-21, 6, 27, 14, 12), b: site(28, 12, 9, 14, 12), c: site(-21, 0, -27, 14, 12), top: site(6, 22, -37, 8, 8),
    lm: site(34, 6, -31, 3, 3), hide: site(-20, 0, -4, 6, 8), npc: site(-31, 6, 34, 2, 2), s0: site(-6, 6, 17, 1, 1), s1: site(16, 12, 7, 1, 1)
  };
  const map = {
    id: 'railway', name: 'The Ghost Railway', line: 'Every lost guest wants to get somewhere.', cast: 'railway', feel: 'open', style: 'walkways', arriveName: 'The signal arch', homeHint: 'Walk into the tunnel mouth',
    theme: { sky: ['#02040a', '#1f4450'], fog: [44, 140], sun: '#b8e8e0', light: [.72, .94, .98], air: ['#8affd8'], abyss: { type: 'stars', colors: ['#02060c', '#0c2430', '#8affd8'] } },
    floorY: -18,
    palette: { top: '#6a6a78', side: '#465468', under: '#242c38', trim: '#8affd8', pattern: 'stone' },
    skins: {
      sleepers: { top: '#8a6448', side: '#3a2c24', under: '#221a16', trim: '#c8d0d8', pattern: 'wood' },
      viaduct: { top: '#a89478', side: '#556478', under: '#2c3648', trim: '#c8d0d8', pattern: 'wood' },
      iron: { top: '#7a8c9c', side: '#3a4658', under: '#202a36', trim: '#8affd8', pattern: 'metal' },
      ghost: { top: '#a8fff0', side: '#4ac8b0', under: '#2a8878', trim: '#f4fffc', pattern: 'soft' },
      refuge: { top: '#a8905a', side: '#556478', under: '#2c3648', trim: '#ffe070', pattern: 'metal' },
      carriage: { top: '#7ae8d0', side: '#2c5a68', under: '#14303a', trim: '#e8fff8', pattern: 'wood' },
      arches: { top: '#4a4048', side: '#5a3c40', under: '#2a1c20', trim: '#c8a890', pattern: 'brick', wall: '#5a404c' },
      crest: { top: '#2e4e4c', side: '#3a4858', under: '#202a36', trim: '#4a7a70', pattern: 'stone' },
      lamproom: { top: '#8a6a50', side: '#5a4438', under: '#32261e', trim: '#ffe0a0', pattern: 'wood', wall: '#6a5468' }
    },
    flags: ['lamproom'],
    switches: [{ flag: 'lamproom', k: 'plate', at: [-27, 0, -36], mode: 'hold' }],
    start: [-34, 6, 33], exit: [9, 12, 38],
    checkpoints: [[-34, 6, 33], [-21, 6, 27], [28, 12, 9], [-21, 0, -27], [6, 22, -37], [34, 6, -31], [9, 12, 38], [-20, 0, -4]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: 27.6, y: 6, z: -36, w: 3, yaw: -PI / 2, needs: ['c'] }, { id: 'g2', x: 13.4, y: 22, z: -36, w: 3, yaw: -PI / 2, needs: ['c'] }],
    zones: [{ x: -34, y: 6, z: 33, r: 5, yaw: -.9, pitch: .34, dist: 6 }, { x: 6, y: 22, z: -37, r: 6, yaw: .5, pitch: .6, dist: 9 }, { x: -20, y: 0, z: 8, r: 4, yaw: 0, pitch: .34, dist: 8 }],
    secrets: [[-38.8, 0, -42], [-34, 0, -30], [-35, 18, -8]],
    chests: [[-38.8, 0, -40], [-34.6, 0, -31.6], [9.8, 3, -16], [-37, 18, -8]],
    props: ['luggage trolley', 'dead wagon', 'ticket stove', 'hanging station lamp', 'signal levers', 'station clock'],
    mechanic: { id: 'ghost_trains', family: 'timed by clock' },
    find: { id: 'lostcase', name: 'The Lost Property Rack', at: [37, 12, 4], r: 2, v: 'PICK', p: { at: { x: 33, y: 12, z: 2 }, options: [{ icon: 'star', right: true }, { icon: 'moon' }, { icon: 'skull' }] } },
    walkFlags: ['lamproom'], walkSpots: {},
    tour: [[-30, 6, 28], '@a', [-9, 6, 18], 'A-B', '@b', [28, 12, -2], 'ramp1:back', 'P-ghost', 'ghost-C', '@c', [-20, 0, -14], 'tunnel:back', 'ramp0', [-37.5, 6, 14], [-30, 6, 18], '@a']
  };
  finish(map, P, [-34, 6, 39.4], [9, 12, 42.4]);

  map.art = artOf(map, P, (art, K) => {
    const R = art.R, stone = '#556478', dark = '#3a4658', deep = '#2a3648', brass = '#c8a85a', ghost = '#8affd8', white = '#e8fff4', iron = '#2c3a4c';
    const rock = ['#3a4858', '#303c4c', '#465264'];
    drawLand(art, T, {
      ground: { top: ['#4a5a68', '#54646e'], side: rock, lip: '#8aa0b0' },
      parlour: { top: ['#8a6a6a', '#7e6064'], side: ['#6a4a54', '#5a3e4a', '#765660'], lip: '#e8c890', rock: 'brick', fleck: [.1, '#c8a890', '#4a3038'] },
      cutting: { top: ['#5a5654', '#64605e'], side: rock, lip: '#8aa0b0', fleck: [.3, '#8a8a92', '#3a3438'] },
      yard: { top: ['#6a6258', '#746a5e'], side: rock, lip: '#a8a098', kind: 'sand', fleck: [.22, '#9a968c', '#3a3438', '#5a7a4a'] },
      upper: { top: ['#8a98a0', '#808e98'], side: ['#4a5a70', '#3e4c62', '#566680'], lip: '#f4e070', rock: 'brick' },
      goods: { top: ['#7a7480', '#6e6874'], side: ['#4a5a70', '#3e4c62', '#566680'], lip: '#f4e070', rock: 'brick', fleck: [.1, '#c8c0b0'] },
      signal: { top: ['#8a6a4a', '#7e5e42'], side: rock, lip: '#ffe0a0' },
      mouth: { top: ['#6a6a7a', '#606070'], side: ['#8a4a3a', '#763e32', '#965646'], lip: ghost, rock: 'brick' },
      hill: { top: ['#2a4a48', '#325450'], side: rock, lip: '#4a7a70', kind: 'leaf' }
    });
    for (const [a, b, w] of [...ramps, [bank[1], bank[2], 4], [bank[2], bank[3], 4]]) { packRamp(art, a, b, w, base, rock); K.edge([a, b], w / 2 + .1, 3, (x, y, z) => { K.box(x, y + .35, z, .24, .9, .24, iron, 'metal'); }); }
    // mist lying at the bottom of the ravine
    for (let i = 0; i < 90; i++) art.glow(-4 + hash(i, 1) * 22, -12 + hash(i, 2) * 2.4, -30 + hash(i, 3) * 72, 1.6 + hash(i, 4) * 3, .14, .5, i % 3 ? '#1f4a50' : '#2e6a68');
    // the hill over the tunnel: rock above the vault, two brick portals, pines along the crest
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const x = -23 + i * 2, z = -11 + j * 2, h = 17.6 + hash(i, j, 2) * .4 - 8.5; art.box(x, 8.5 + h / 2 - .3, z, 2.02, h - .6, 2.02, rock[(i + j) % 3], 'stone'); K.decal(x, 18, z, 2, 2, hash(i, j) < .5 ? '#2a4a48' : '#325450', 0, .012, 'leaf'); }
    for (const z of [-12.3, 4.3]) { for (const e of [-1, 1]) for (let y = 0; y < 7; y += 1) art.box(-20 + e * 4.4, y + .5, z, 1.3, 1.02, .8, y % 2 ? '#8a4a3a' : '#965646', 'brick'); for (let i = -4; i <= 4; i++) art.box(-20 + i * 1.05, 8.6 - i * i * .09, z, 1.1, 1, .9, i % 2 ? '#8a4a3a' : '#763e32', 'brick'); art.box(-20, 9.7, z, 1.1, 1.1, 1, brass, 'metal', 0, 0, PI / 4); art.glow(-20, 9.7, z + (z > 0 ? .52 : -.52), .4, .4, .06, ghost, 0, 0, PI / 4); }
    for (let i = 24; i < 44; i++) { const x = i < 24 ? -42 + hash(i, 1) * 34 : -42.4 + hash(i, 1) * 1, z = i < 24 ? -10.5 + hash(i, 2) * 13 : -40 + (i - 24) * 3.6, y = T.at(x, z); if (y === null || y < 16) continue; const h = 2 + hash(i, 3) * 2.6; for (let k = 0; k < 3; k++) K.box(x, y + .5 + k * h * .36, z, h * (.7 - k * .2), h * .42, h * (.7 - k * .2), k % 2 ? '#1c4a44' : '#143a38', 'leaf', hash(i, k)); }
    // lanterns and green eyes all the way through the dark
    for (let i = 0; i < 6; i++) { const z = -10.4 + i * 2.7, s = i % 2 ? 1 : -1; art.glow(-20 + s * 3.45, 3.2, z, .14, .6, .44, i % 3 ? '#ffd27a' : ghost); art.box(-20 + s * 3.5, 3.7, z, .24, .2, .6, iron, 'metal'); K.glow(-20 - s * 3.4, 1.2 + (i % 3), z + 1, .06, .12, .12, ghost); K.glow(-20 - s * 3.4, 1.2 + (i % 3), z + 1.34, .06, .12, .12, ghost); }
    // arches under the viaducts
    const pier = (x, y, z, w = 1.6) => { for (let yy = base, i = 0; yy < y - .6; yy += 3, i++) K.box(x, yy + Math.min(3, y - .6 - yy) / 2, z, w, Math.min(3, y - .6 - yy), w, i % 2 ? dark : stone, 'brick'); };
    const arch = (ax, az, bx, bz, y) => { const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / .9), yaw = Math.atan2(bx - ax, bz - az), rise = Math.min(3.4, L * .4); for (let i = 0; i < n; i++) { const u = (i + .5) / n, h = Math.sin(u * PI) * rise; K.box(ax + (bx - ax) * u, y - 1.2 - (rise - h) / 2 - .2, az + (bz - az) * u, 1.2, .7 + (rise - h), L / n + .08, i % 2 ? stone : '#5e6e84', 'brick', yaw); } };
    pier(5, 8.4, 12); pier(9, 9.4, 10.2); pier(-4, 6, 16); pier(14, 11, 8); pier(9, 2.6, -15, 2.4); pier(-3.5, 9, 36.9, 1.2); 
    arch(-4, 16, 5, 12, 6.4); arch(5, 12, 14, 8, 9.6);
    // rails: bright steel with sleepers across the shelves and along the lines
    const track = (x, y, z, len, ry) => { const c = Math.cos(ry), s = Math.sin(ry); for (let i = -len / 2; i < len / 2; i += 1.1) K.decal(x + s * i, y, z + c * i, 2, .38, '#4a3426', ry, .03); for (const e of [-.62, .62]) K.decal(x + c * e, y, z - s * e, .18, len, '#c8d0d8', ry, .07); };
    track(-20, 0, -4, 24, 0); track(-20, 0, -34.6, 26, PI / 2); track(-20, 0, -19.4, 26, PI / 2); track(34, 12, 9, 26, 0); track(30, 6, -28, 14, 0); track(-30, 6, 27, 16, 0); track(-20, 0, 6, 24, PI / 2);
    for (let i = 0; i < 14; i++) { K.decal(-27 + i * 1.3, 6, 33.6, .6, .24, '#f4e070', 0, .02); K.decal(21 + i * 1.1, 12, 1.4, .6, .24, '#f4e070', 0, .02); }
    K.paintRing(-21, 6, 27, 4.4, ghost, 26, .2, .02); K.paintRing(6, 22, -37, 3, '#ffe0a0', 20, .2, .02); K.paintRing(-21, 0, -27, 4.8, '#c8c0b0', 30, .22, .02); K.paintRing(28, 12, 9, 4.6, '#f4e070', 28, .2, .02);
    for (const name of ['A-B', 'B-X', 'X-A']) K.edge(P.walks[name].pts, 1.75, 3.2, (x, y, z, s) => { K.box(x, y + .25, z, .2, .9, .2, iron, 'metal'); if (s > 0) K.glow(x, y + .8, z, .18, .18, .18, ghost); });
    // THE LANDMARK: the midnight clock tower, standing up out of the ravine
    const CX = 5, CZ = -5;
    for (let y = base, i = 0; y < 24; y += 3, i++) K.drum(CX, y, CZ, Math.min(24, y + 3), 3 - i * .05, i % 2 ? dark : stone, 'brick');
    K.drum(CX, 24, CZ, 25.2, 3.6, deep, 'brick'); K.drum(CX, 25.2, CZ, 33.6, 2.6, dark, 'brick');
    for (const [dx, dz, yaw] of [[0, 1, 0], [-1, 0, -PI / 2], [1, 0, PI / 2]]) {
      const cx = CX + dx * 2.75, cz = CZ + dz * 2.75, c = Math.cos(yaw), s = Math.sin(yaw);
      for (const r of [0, .39, .78, 1.17]) art.glow(cx, 29.4, cz, 4.2, 4.2, .2 - r * .02, white, 0, yaw, r);
      for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; art.box(cx + Math.sin(t) * 2.4 * c + dx * .06, 29.4 + Math.cos(t) * 2.4, cz - Math.sin(t) * 2.4 * s + dz * .06, .3, .62, .3, brass, 'metal', 0, yaw, -t); }
      art.box(cx + dx * .2, 30.2, cz + dz * .2, .24, 1.8, .16, iron, 'metal', 0, yaw, 0); art.box(cx + dx * .2 - c * .05, 30.5, cz + dz * .2, .18, 2.4, .12, iron, 'metal', 0, yaw, .06);
    }
    for (const [y, r] of [[34, 3.6], [35.2, 2.8], [36.4, 2], [37.6, 1.2], [38.8, .5]]) K.drum(CX, y - .4, CZ, y + .8, r, deep, 'roof');
    K.glow(CX, 40.4, CZ, .5, 1.2, .5, ghost);
    // the midnight goods: it appears on the ghost spans, bell and lamps first
    const loco = (b, l, len) => {
      l.box(0, .3, 0, 2.9, .2, len, '#4ac8b0');
      for (const e of [-1.7, 1.7]) { for (let i = -len / 2 + 1; i < len / 2; i += 2.2) { b.box(e * .84, -.55, i, .24, 1, 1, '#4a6a78', 'metal'); l.box(e * .9, -.55, i, .06, .3, .3, white); } l.box(e, .9, 0, .12, .12, len - 1, ghost); }
      b.box(0, -1.1, 0, 2.2, .3, len - .6, iron, 'metal');
    };
    const spanned = [[[16, 6, -22.6], [10.6, 3, -15.6]], [[7.4, 3, -15], [-7, 0, -20.2]]].map(([a, b]) => {
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), tilt = -Math.atan2(b[1] - a[1], L);
      const g = art.group((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .1, (a[2] + b[2]) / 2, (bb, l) => loco(bb, l, L * .9));
      g.rotation.order = 'YXZ'; g.rotation.y = yaw; g.rotation.x = tilt;
      for (const q of [a, b]) for (const e of [-2.1, 2.1]) { const x = q[0] - (b[2] - a[2]) / L * e, z = q[2] + (b[0] - a[0]) / L * e; art.box(x, q[1] + 1.2, z, .26, 3, .26, iron, 'metal'); art.box(x, q[1] + 2.9, z, .7, .8, .7, iron, 'metal'); }
      return g;
    });
    const warn = art.group(0, 0, 0, (b, l) => { for (const q of [[16, 6, -22.6], [10.6, 3, -15.6], [7.4, 3, -15], [-7, 0, -20.2]]) for (const e of [-2.1, 2.1]) l.box(q[0] + e * .5, q[1] + 2.9, q[2] + e * .86, .5, .56, .5, '#ffb03a'); });
    art.anim((dt, t) => { const q = t % (goods.on + goods.off), here = q < goods.on; for (const g of spanned) g.visible = here && (q < goods.on - .9 || Math.floor(t * 8) % 2 === 0); warn.visible = q > goods.on + goods.off - 1.6 || (here && Math.floor(t * 4) % 2 === 0); });
    // the coil's fence: iron posts and two rails, green lamps on every third one
    for (let i = 0; i + 1 < coilFence.length; i++) {
      const a = coilFence[i], b = coilFence[i + 1];
      for (const h of [1.1, 2.2]) art.box((a[0] + b[0]) / 2, 6 + h, (a[2] + b[2]) / 2, .12, .12, Math.hypot(b[0] - a[0], b[2] - a[2]), iron, 'metal', 0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0);
      for (let u = 0; u < 1; u += .34) art.box(a[0] + (b[0] - a[0]) * u, 7.2, a[2] + (b[2] - a[2]) * u, .14, 2.5, .14, iron, 'metal');
      art.box(a[0], 4.6, a[2], .3, 2.8, .3, dark, 'brick'); if (i % 3 === 0) art.glow(a[0], 8.65, a[2], .26, .3, .26, ghost);
    }
    // two far viaducts, one high and one low, each with a lit train going round
    const loop = (r, y, v, cars, col) => {
      for (let i = 0; i < 56; i++) { const t = i / 56 * TAU, x = Math.sin(t) * r, z = Math.cos(t) * r; art.far(x, y - .6, z, TAU * r / 56 + .2, 1, 3, stone, 'brick', 0, t, 0); if (i % 4 === 0) { art.far(x, (y - 20) / 2, z, 2, y + 20, 2, dark, 'brick'); art.far(x, y - 2, z, 4.4, 1.2, 2.4, dark, 'brick', 0, t, 0); } }
      for (let k = 0; k < cars; k++) {
        const g = art.group(0, y, 0, (b, l) => { b.box(0, 1.2, 0, 2.4, 2.2, 5, k ? '#2c4a58' : iron, 'metal'); b.box(0, 2.5, 0, 2.6, .4, 5.3, deep, 'roof'); for (const e of [-1.23, 1.23]) for (let w = -1.6; w <= 1.6; w += 1.07) l.box(e, 1.5, w, .06, .8, .7, col); if (!k) { b.box(0, 2.9, 1.8, .8, 1.4, .8, iron, 'metal'); l.box(0, 1.2, 2.55, 1, 1, .1, white); } });
        art.anim((dt, t) => { const a = t * v - k * 6 / r; g.position.set(Math.sin(a) * r, y, Math.cos(a) * r); g.rotation.y = a + PI / 2; });
      }
    };
    loop(62, 4, .12, 5, ghost); loop(70, 26, -.09, 4, '#ffe0a0');
    const signal = (x, y, z, raise) => { art.box(x, y + 3, z, .3, 6, .3, iron, 'metal'); art.box(x + .9, y + 5.6 + raise * .5, z, 2.2, .45, .14, '#c83a3a', 'wood', 0, 0, raise * .5); art.glow(x - .25, y + 5.6, z, .4, .4, .4, raise ? ghost : '#ff5a4a'); };
    signal(2, 22, -31, 1); signal(10, 22, -31, 0); signal(17.6, 12, 21, 1); signal(-38.6, 0, -24, 0); signal(42, 6, -34, 1);
    // the platform canopy you wait under
    for (let i = -8; i <= 8; i += 1.3) art.box(-21 + i, 11.2, 40.6, 1.2, .2, 3, Math.round(i / 1.3) % 2 ? '#c83a3a' : white, 'cloth', .12, 0, 0);
    for (const x of [-29, -13]) art.box(x, 8.6, 41.8, .3, 5, .3, iron, 'metal');
    const cases = art.group(0, 0, 0, (b, l) => { for (let i = 0; i < 12; i++) { const x = -30 + hash(i) * 66, y = 26 + hash(i, 2) * 10, z = -44 + hash(i, 3) * 20; b.box(x, y, z, 1.3, .9, .5, ['#8a4a3a', '#3a5a6a', '#c8a85a'][i % 3], 'cloth', hash(i, 4), i, .4); l.box(x, y + .6, z, .2, .2, .2, ghost); } });
    art.anim((dt, t) => { cases.position.y = Math.sin(t * .5) * 1.2; });
    // the signal arch you arrive by, and the tunnel mouth home
    const gate = (x, y, z, yaw, mouth) => {
      K.archway(x, y, z, yaw, (px, py, pz, i) => { K.raw.box(px, py, pz, .7, 1.02, .7, i % 2 ? dark : stone, 'brick', yaw); }, (px, py, pz, i) => { art.box(px, py, pz, 1.18, .7, .9, stone, 'brick', 0, yaw, i * -.09); if (i === 0) { art.box(px, py - .8, pz, .1, 1, .1, iron, 'metal'); art.glow(px, py - 1.4, pz, .5, .6, .5, ghost, 0, yaw, 0); } });
      if (mouth) for (let i = -4; i <= 4; i++) for (const d of [1.2, 2.4]) art.box(x + i * .95, y + 4 + (16 - i * i) * .2, z + d, 1, 2, 1.1, d > 2 ? deep : dark, 'brick');
    };
    gate(-34, 6, 39.4, PI, false); gate(9, 12, 42.4, PI, true);
    for (let i = 0; i < 46; i++) art.far(Math.sin(i * 2.39) * 78, hash(i) * 56 - 8, Math.cos(i * 2.39) * 78, .4, .4, .4, i % 6 ? white : ghost);
    art.sparkle(CX, 31, CZ, 4, [ghost, white], 4, -.3); art.sparkle(-21, 1, -27, 8, [ghost], 3, .4); art.sparkle(-20, 2, -4, 3, [ghost], 3, .3); art.sparkle(9, 13, 42, 3, [ghost], 4, .5);
  });
  return map;
})();

/* ================================================================================================
   59  The Throne on the Volcano: one true cone. Ash plain and lava pools at its foot, the farm and the
       vent shelf on its flank, a lava tube through its side, the crater lake, the rim cut into its
       shoulder and the king's needle above it all.
   ================================================================================================ */
const volcano = (() => {
  const P = plan();
  // the switchbacks and passes are land (below); these are the lines a goblin walks
  const trails = {
    road: [[1, 0, 29], [3, 1, 25], [1, 4, 19], [-4, 4, 18]],
    farm: [[-1.5, 4, 11], [7, 7, 8], [12, 9.5, 14], [17, 12, 12], [20, 12, 11]],
    shoulder: [[29, 12, 5], [35, 13.5, 1], [37, 15.5, -4], [34, 16, -9]],
    pass: [[31, 16, -11], [26, 17.5, -17], [20, 20, -19], [15, 20, -19]],
    exit: [[14, 20, -23], [20, 21, -27], [26, 23, -27], [31, 24, -24]],
    spire: [[4, 20, -25], [3, 22, -32], [-1, 24.5, -36.5], [-8, 28, -38.5], [-14, 31, -39], [-20, 32, -38]]
  };
  for (const [k, pts] of Object.entries(trails)) P.walks[k] = { pts };
  P.walks.tube = { pts: [[-2, 4, 8], [6, 4, 1], [12, 4, 0], [31, 4, 0], [36, 4, 3]] };

  // ways up that are not stairs: vent geysers, an updraft, rock and bone to climb, an ore cart
  P.add({ k: 'pad', kind: 'geyser', x: -3, y: 4, z: 20.5, to: [19, 12, 16], every: 4.5, r: 1.2 });
  P.add({ k: 'pad', kind: 'geyser', x: 28, y: 12, z: 5.5, to: [32, 16, -8], every: 5.5, phase: 2, r: 1.2 });
  P.add({ k: 'climb', a: [-29, -8.5], b: [-29, -3.5], y0: 11, y1: 20, yaw: PI / 2, style: 'bone' });
  P.add({ k: 'climb', a: [-18, 15], b: [-18, 9], y0: 4, y1: 12, yaw: PI / 2, style: 'chain' });
  P.lift('H-C', { x: 37.5, y: 4, z: 4.6, w: 3, d: 3, look: 'cart', speed: 6, mode: 'call', color: '#8a6a58', pts: [[41, 8.5, -1], [41, 13, -8], [36.5, 16, -10]] });
  // floating crust on the crater lake: from the chain beach out to the goat's rock
  P.add({ k: 'deck', x: -23, y: 11, z: -6, w: 3.6, d: 3.6, skin: 'crust', hold: 'none', float: { water: 'lava', off: 1 }, route: { pts: [[-23, 11, -6], [-18, 11, -11], [-14, 11, -16.6]], period: 24, stops: 3, loop: false } });
  P.walks.raft = { kind: 'mov' };
  P.br('rib', [-29.3, 20, -13], [-24.6, 20, -13], { skin: 'bone', style: 'planks', sag: .3 });
  P.zip('T-A', [-22.2, 32, -32.6], [-31, 20, -3], { shortcut: true });
  // a god's rib bridges the farm to a lookout stack
  P.br('farm-rib', [-18.5, 12, 14], [-9.5, 12, 25], { skin: 'bone', style: 'planks', sag: 0 });
  P.zip('C-S', [33.5, 24, -19], [31, 12, 17], { shortcut: true });
  P.zip('W-S', [-33, 12, 15.2], [-34, 0, 30], { shortcut: true });
  P.room(36.5, 12, 13.6, 6, 7, { h: 4, roof: 'flat', skin: 'kiln', doors: [{ side: 'w', at: 0, w: 3, h: 3, when: { flag: 'kiln' } }] });

  const sites = {
    a: site(-10, 4, 15, 14, 12), b: site(24, 12, 12, 14, 12), c: site(8, 20, -19, 14, 12), top: site(-22, 32, -38, 8, 8),
    lm: site(-2, 20, -20, 3, 3), hide: site(18, 4, 0, 10, 5), npc: site(-31, 0, 31, 2, 2), s0: site(2, 0, 30, 1, 1), s1: site(-2, 4, 14, 1, 1)
  };
  const map = {
    id: 'volcano', name: 'The Throne on the Volcano', line: 'He has your chairs, and he is sitting on the tallest.', cast: 'volcano', feel: 'open', arriveName: 'The black glass gate', homeHint: 'Walk into the chimney gate',
    theme: { sky: ['#1c0400', '#c84018'], fog: [60, 175], sun: '#ffd0a0', light: [1, .88, .82], air: ['#ff5a1f', '#ffb02e'], abyss: { type: 'lava', colors: ['#2a0804', '#8a1a08', '#ff8a1a'] } },
    floorY: -14,
    palette: { top: '#5a3a40', side: '#3a2428', under: '#1c1014', trim: '#ff8a3a', pattern: 'stone' },
    skins: {
      ash: { top: '#94807a', side: '#4a3a38', under: '#2a2020', trim: '#ffb02e', pattern: 'sand' },
      basalt: { top: '#80606a', side: '#6c464c', under: '#1c1014', trim: '#c85a3a', pattern: 'stone' },
      cliff: { top: '#6a484c', side: '#64383a', under: '#241418', trim: '#b45a3a', pattern: 'stone' },
      farm: { top: '#b07c52', side: '#5a3a30', under: '#2a181a', trim: '#e8c868', pattern: 'sand' },
      path: { top: '#bc9a7c', side: '#4a3a38', under: '#2a2020', trim: '#ffd27a', pattern: 'sand' },
      vents: { top: '#8e7a88', side: '#4a3440', under: '#2a1c24', trim: '#ffb02e', pattern: 'stone' },
      ember: { top: '#a0645a', side: '#7a3430', under: '#1c1014', trim: '#ff5a1f', pattern: 'stone' },
      glassy: { top: '#6a547e', side: '#2a1c38', under: '#100a18', trim: '#c86aff', pattern: 'metal' },
      tube: { top: '#54343c', side: '#3a2024', under: '#1c0e10', trim: '#ff5a1f', pattern: 'stone', wall: '#4a2a34' },
      bone: { top: '#c8b498', side: '#8a7460', under: '#4a3c30', trim: '#f0e0c0', pattern: 'bone' },
      crust: { top: '#4a2a28', side: '#ff6a1f', under: '#c83a08', trim: '#ffb02e', pattern: 'stone' },
      kiln: { top: '#8a5a48', side: '#6a3428', under: '#381a12', trim: '#ffd27a', pattern: 'brick', wall: '#8a4a38' }
    },
    land: {
      cell: 1, box: [-44, -44, 44, 44], base: -10, y: -6, seed: 59, skin: 'basalt', rock: 'cliff', bands: [{ above: 25, skin: 'ember' }],
      ops: [
        { op: 'raise', shape: { poly: [[-44, 30], [-40, 40], [-28, 44], [-20, 38], [-8, 43], [4, 40], [18, 44], [24, 36], [36, 40], [44, 30], [39, 18], [39, 9], [37, 0], [37, -14], [38, -34], [44, -42], [28, -44], [6, -40], [-10, -44], [-30, -43], [-44, -40], [-38, -22], [-44, -6], [-40, 10]], rough: .5 }, y: 0 },
        { op: 'paint', shape: { rect: [0, 34, 88, 20] }, skin: 'ash' },
        { op: 'mount', at: [-2, -18], r: 45, y: 31, r1: 9, crag: .45, rough: .4 },
        { op: 'raise', shape: { at: [-22, -38], r: 6.2 }, y: 32 },
        { op: 'raise', shape: { at: [33, -25], r: 8, rough: .5 }, y: 21 },          // a little cone budding on the flank
        { op: 'paint', shape: { at: [-6, -16], r: 25, rough: .4 }, walk: false },    // the summit is bare crag
        { op: 'paint', shape: { rect: [-3, -42.5, 30, 5] }, walk: false },
        { op: 'raise', shape: { at: [-19, -12], r: 16, rough: .5 }, y: 20 },
        { op: 'level', shape: { at: [-22, -38], r: 5.8 }, y: 32 },
        { op: 'level', shape: { rect: [31.5, -23, 9, 9] }, y: 24 },
        { op: 'level', site: 'c', margin: 1 }, { op: 'level', site: 'b', margin: 1 }, { op: 'level', site: 'a', margin: 1.5 },
        { op: 'level', shape: { rect: [-2, -20, 6, 6] }, y: 20 },
        { op: 'paint', shape: { rect: [-10, 15, 17, 15] }, skin: 'farm' }, { op: 'paint', shape: { rect: [24, 12, 16, 14] }, skin: 'vents' },
        { op: 'level', shape: { rect: [36.5, 13.5, 9, 9] }, y: 12 },
        { op: 'level', shape: { rect: [33, -10, 10, 10] }, y: 16 },                  // the shoulder under the pass
        { op: 'level', shape: { rect: [-26.75, 10, 17.5, 12] }, y: 12 },                   // the hanging garden, west
        { op: 'raise', shape: { rect: [23, -19, 8, 17] }, y: 26 },                   // the rock the pass is cut through
        // its shoulder, run out under the plateau: the bare crag below the pass cannot be crept along and up round the gate
        { op: 'raise', shape: { rect: [17, -12, 6, 6] }, y: 26 }, { op: 'paint', shape: { rect: [17, -12, 6, 6] }, walk: false },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.road },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.farm },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.shoulder },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.pass },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.exit },
        { op: 'trail', w: 4.5, skin: 'path', pts: trails.spire },
        // the crater lake, its chain beach and the goat's rock
        { op: 'level', shape: { poly: [[-29, -19], [-23, -24], [-13, -23], [-8, -17], [-9, -5], [-14, -1], [-29, -1]] }, y: 8 },
        { op: 'level', shape: { rect: [-27, -6, 4, 6] }, y: 11 },
        { op: 'level', shape: { rect: [-12, -20.5, 5, 5] }, y: 11 },
        { op: 'trail', w: 4, skin: 'path', pts: [[-30, 12, 10], [-35, 16, 1], [-31, 20, -8]] },   // garden to the lake's shoulder
        { op: 'level', shape: { rect: [-8, 26, 4.6, 4.6] }, y: 12 },
        // the lava tube: in from the farm, out on the east flank
        { op: 'cave', pts: [[-2, 4, 8], [6, 4, 1], [12, 4, 0], [31, 4, 0], [36, 4, 3]], w: 6, h: 5.5, skin: 'tube', under: 'stalactite' },
        { op: 'level', shape: { rect: [38, 6.5, 6, 7] }, y: 4 },
        { op: 'cave', pts: [[-22, 20, -25], [-22, 20, -33]], w: 4, h: 3.6 },        // the niche under the needle
        { op: 'level', shape: { rect: [-23, -13, 4, 4] }, y: 20 },                 // the lonely stack in the lake
        // lava eating into the plain
        { op: 'dig', shape: { at: [-39, -6], r: 7, rough: .5 }, y: -7 }, { op: 'dig', shape: { at: [31, 37], r: 8, rough: .5 }, y: -7 }, { op: 'dig', shape: { at: [-15, 41], r: 5, rough: .4 }, y: -7 },
        // one-cell slots a goblin could drop into and never leave
        { op: 'raise', shape: { rect: [-18.5, -43.5, 1, 1] }, y: 32 },
        { op: 'raise', shape: { rect: [24, -43.5, 2, 1] }, y: 6 }
      ]
    },
    flags: ['vent', 'kiln'],
    volumes: [
      { k: 'water', id: 'lava', kind: 'lava', x: -19, z: -12, w: 20, d: 22, bed: -10, levels: [10, 18], level: { flag: 'vent', secs: 6 }, deep: 'reset' },
      { k: 'water', id: 'sea', kind: 'lava', x: 0, z: 0, w: 220, d: 220, bed: -10, levels: [-3.6], deep: 'reset' },
      { k: 'wind', x: -25, y: 0, z: 18.6, w: 3.4, h: 12, d: 3.4, v: [0, 9, 0] }          // the hot breath up to the garden
    ],
    switches: [{ flag: 'vent', k: 'valve', at: [30.5, 12, 7], mode: 'toggle' }, { flag: 'vent', k: 'valve', at: [-31, 20, -1], mode: 'toggle' }, { flag: 'kiln', k: 'plate', at: [27, 12, 17], mode: 'hold' }],
    lights: [{ at: [8, 6.5, 0], r: 8 }, { at: [22, 6.5, 0], r: 8 }],
    start: [-34, 0, 33], exit: [32, 24, -23],
    checkpoints: [[-34, 0, 33], [-10, 4, 15], [24, 12, 12], [8, 20, -19], [-22, 32, -38], [32, 24, -23], [18, 4, 0], [33, 16, -9]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: 23, y: 18.75, z: -18, w: 5, yaw: -1.89, needs: ['a', 'b'] }, { id: 'g2', x: 3.5, y: 21, z: -28.5, w: 5, yaw: -2.98, needs: ['c'] }],
    zones: [{ x: -34, y: 0, z: 33, r: 5, yaw: -.75, pitch: .35, dist: 9.5 }, { x: 8, y: 20, z: -19, r: 7, yaw: .95, pitch: .62, dist: 9.5 }, { x: -22, y: 32, z: -38, r: 6, yaw: -.5, pitch: .5, dist: 10 }],
    secrets: [[36.5, 12, 13.6], [-12, 11, -20.5], [-22, 20, -32], [-23, 20, -13]],
    chests: [[37.5, 12, 15], [-13, 11, -19], [-22, 20, -31], [-7, 12, 27]],
    nooks: [[36.5, 12, 13.6], [-12, 11, -20.5], [-22, 20, -32], [-33, 12, 14], [-22.5, 20, -12.5], [-7, 12, 27], [39, 4, 5], [-27, 11, -5]],
    props: ['sunhat row', 'pepper crop', 'vent cap', 'black fang', 'chair stack', 'black throne'],
    mechanic: { id: 'lava_crust', family: 'drift rafts' },
    find: { id: 'goat', name: 'The Fireproof Goat', at: [-12, 11, -21], r: 2, v: 'HOLD', p: { pads: [{ x: -12, y: 11, z: -21 }], n: 1, secs: 4, label: 'Stay by the goat till it trusts you' } },
    walkFlags: ['kiln'], walkSpots: {},
    tour: [[1, 0, 29], 'road', '@a', 'farm', '@b', 'shoulder', 'pass', '@c', 'spire', '@top']
  };
  finish(map, P, [-34, 0, 39.4], [32, 24, -27]);

  map.art = artOf(map, P, (art, K) => {
    const R = art.R, hot = '#ff6a1f', gold = '#ffb02e', pale = '#ffe08a', black = '#1c1014', wood = '#8a5a32';
    const chairC = ['#a86a3a', '#8a4a2a', '#c8905a', '#6a8a9a', '#a8404a'];
    const ground = (x, z) => { const y = art.ground(x, z); return Number.isFinite(y) ? y : -40; };
    const chair = (x, y, z, t, c, s = 1) => { const C = Math.cos(t), S = Math.sin(t); art.box(x, y + .42 * s, z, .9 * s, .13 * s, .9 * s, c, 'wood', 0, t, 0); art.box(x - S * .4 * s, y + .85 * s, z - C * .4 * s, .9 * s, .75 * s, .12 * s, c, 'wood', 0, t, 0); for (const e of [-.34, .34]) for (const f of [-.34, .34]) art.box(x + (e * C + f * S) * s, y + .2 * s, z - (e * S - f * C) * s, .12 * s, .4 * s, .12 * s, c, 'wood'); };
    const stack = (x, z, n) => { const y = ground(x, z); for (let k = 0; k < n; k++) chair(x, y + k * .66, z, k * 1.3 + x, chairC[k % 5]); };
    stack(-41, 40, 4); stack(33.5, 18, 3); stack(14.5, -26, 3); stack(-25.5, -41, 3); stack(-35, 14.5, 3); stack(-21.8, -14.2, 4); stack(-6.6, 27, 3); stack(36, -13.5, 2); stack(40, -40, 5);
    // THE LANDMARK: the tiny black throne on its needle, a ring of fire behind it, stolen chairs circling it
    for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; art.glow(-22 + Math.sin(t) * 3.9, 35.6 + Math.cos(t) * 3.9, -43, .9, .34, .3, i % 2 ? gold : pale, 0, 0, -t); }
    art.box(-22, 32.35, -41.2, 3.4, .7, 2.2, black, 'metal'); art.box(-22, 33.3, -41.2, 2.6, .6, 1.7, '#8a1a2a', 'cloth'); art.box(-22, 35.6, -42, 3, 4.8, .4, black, 'metal'); art.box(-22, 35.4, -41.75, 2, 3.8, .1, '#8a1a2a', 'cloth'); art.glow(-22, 36.6, -41.66, 1.1, 1.1, .1, gold, 0, 0, PI / 4);
    for (const e of [-1, 1]) { art.box(-22 + e * 1.5, 34.1, -41.2, .46, 1.1, 1.8, black, 'metal'); art.glow(-22 + e * 1.55, 35.6, -41.8, .16, 4.8, .4, gold); art.box(-22 + e * 1.4, 38.4, -42, .5, 1.6, .5, black, 'metal'); art.glow(-22 + e * 1.4, 39.5, -42, .45, .7, .45, hot, 0, .7, 0); }
    for (let i = 0; i < 22; i++) { const t = i * 1.9, r = 4.4 + (i % 3) * 1.2; chair(-22 + Math.sin(t) * r, 39 + i * .34 + (i % 2), -42 + Math.cos(t) * r * .55, t + 2, chairC[i % 5], .85); }
    K.decal(-22, 32, -37.4, 2.2, 6, '#8a1a2a', 0, .02); for (const e of [-1.2, 1.2]) K.decal(-22 + e, 32, -37.4, .2, 6, '#ffd23a', 0, .03);
    // black fangs crown the flanks, away from the ways
    for (let i = 0, n = 0; i < 900 && n < 70; i++) {
      const x = -43 + R() * 86, z = -43 + R() * 86, y = ground(x, z), slope = Math.abs(ground(x + 1, z) - y) + Math.abs(ground(x, z + 1) - y);
      if (slope < 1.6 || y > 28 || (x > -35 && x < -6 && z > -28 && z < 8)) continue;
      const h = 1.2 + R() * 2.8; n++;
      for (let k = 0; k < 3; k++) K.box(x + k * .1, y + h * (k + .5) / 3 - .2, z, 1.2 - k * .36, h / 3 + .1, 1.2 - k * .36, k % 2 ? '#241830' : '#30202c', 'crack', k * .6 + i, 0, k * .05);
      if (n % 5 === 0) K.glow(x, y + h * .4, z + .6, .14, h * .4, .14, hot);
    }
    // rivers of fire down the outer cone
    for (const [x0, z0, x1, z1] of [[-30, -34, -42, -24], [10, -35, 18, -43], [-13, 6, -20, 27], [22, -4, 27, -9], [28, -33, 40, -36], [8, -4, 16, 6]]) for (let u = 0; u <= 1; u += .045) {
      const x = x0 + (x1 - x0) * u + Math.sin(u * 17 + x0) * .8, z = z0 + (z1 - z0) * u, y = ground(x, z);
      K.glow(x, y + .06, z, .9 + R() * .5, .07, .9 + R() * .5, R() < .4 ? gold : hot, R() * 3);
    }
    // the farm: furrows, sunhats on stakes, pepper crops
    for (let i = -6; i <= 6; i += 3) for (let j = -4; j <= 4; j += 1.5) { K.decal(-10 + i, 4, 15 + j, .5, 1.2, '#5a3628', 0, .02); K.decal(-10 + i, 4, 15 + j, .22, .3, i % 2 ? '#8ac84a' : '#e8301a', j, .07); }
    const hat = (x, z, t) => { const y = ground(x, z); art.box(x, y + .7, z, .14, 1.4, .14, wood, 'wood'); art.box(x, y + 1.45, z, 1.05, .12, 1.05, '#d8b858', 'cloth', 0, t, 0); art.box(x, y + 1.68, z, .55, .36, .55, '#e8c868', 'cloth', 0, t, 0); art.box(x, y + 1.58, z, .6, .12, .6, '#c83a2a', 'cloth', 0, t, 0); art.smoke(x, y + 1.9, z, ['#6a5a58', '#8a7a74'], .5); };
    const peppers = (x, z) => { const y = ground(x, z); art.box(x, y + .15, z, 2, .3, .9, '#4a2a1a', 'sand'); for (let i = -1; i <= 1; i++) { art.box(x + i * .65, y + .5, z, .12, .5, .12, '#3a7a2a', 'leaf'); art.box(x + i * .65, y + .82, z, .55, .3, .55, '#4a9a3a', 'leaf', 0, i, 0); art.box(x + i * .65 + .2, y + .62, z + .2, .14, .36, .14, i ? '#e8301a' : '#ff8a1a', 'plain', 0, 0, .3); } };
    for (const [x, z, t] of [[-19, 9, .2], [-19, 21, .9], [-1, 8, 1.4], [-14, 22.5, 2]]) hat(x, z, t);
    peppers(-15, 8.2); peppers(-6, 8.2); peppers(-7, 23);
    // the hanging garden: a warm nook with its own bench of bones
    for (const [x, z] of [[-31, 15], [-26, 15.2], [-33.5, 9.5]]) peppers(x, z);
    hat(-24.5, 10, .6);
    // vents: stone mouths, caps, smoke
    for (const [x, z] of [[-3, 20.5], [28, 5.5], [-25, 18.6], [18, 7], [30, 17.5]]) { const y = ground(x, z); K.paintRing(x, y, z, 1.3, '#2a1418', 12, .36, .05); K.paintRing(x, y, z, .9, hot, 10, .2, .07, true); art.smoke(x, y + .2, z, ['#8a7a7a', '#c8b8b0'], 1.4); }
    art.sparkle(-25, 6, 18.6, 1.6, [gold, pale], 12, 5);
    // braziers beside the climb
    for (const [x, z] of [[-38, 37], [-30, 37], [-7, 23.6], [3, 27], [13, 17.5], [39, -6], [28.5, -5.5], [15, -13.6], [1, -12.6], [9, -26.5], [-27, -41], [-17.5, -34]]) { const y = ground(x, z); art.box(x, y + .7, z, .24, 1.6, .24, '#4a4458', 'metal'); art.box(x, y + 1.6, z, .7, .3, .7, black, 'metal'); art.fire(x, y + 1.9, z, [hot, gold, pale], .8); }
    // inside the tube: glowing seams, black glass teeth, old bones and lamps
    for (let i = 0; i < 18; i++) { const x = 6 + i * 1.5, e = i % 2 ? 1 : -1; art.glow(x, 4.7 + (i % 3) * .8, e * 3.02, .5 + (i % 4) * .2, .14, .08, i % 3 ? hot : gold, 0, 0, (i % 5 - 2) * .2); K.lit(x + .4, 4, e * 2.1, .7, .18, i % 3 ? '#c8400c' : hot, i, .02); if (i % 3 === 0) art.box(x, 4.3, -e * 2.7, .9, .3, .3, '#d8cab0', 'bone', 0, i, 0); }
    for (const x of [8, 15, 22, 29]) { art.box(x, 8.4, 0, .12, 1.6, .12, '#4a4458', 'metal'); art.glow(x, 7.4, 0, .46, .56, .46, x % 2 ? '#ffb02e' : '#ffe08a'); }
    // the goat on its rock, with its cheese
    art.box(-10.6, 11.75, -22, .6, .55, 1.1, '#e8e0d0', 'fur'); art.box(-10.6, 12.25, -21.4, .46, .5, .5, '#e8e0d0', 'fur'); for (const e of [-.18, .18]) { art.box(-10.6 + e, 12.62, -21.5, .1, .34, .1, '#8a6a4a', 'bone', 0, 0, e); art.box(-10.6 + e, 11.28, -22.4, .14, .5, .14, '#c8c0b0'); art.box(-10.6 + e, 11.28, -21.6, .14, .5, .14, '#c8c0b0'); art.glow(-10.6 + e * .8, 12.34, -21.13, .08, .08, .04, '#2a1418'); }
    art.box(-13.6, 11.25, -22.4, .7, .45, .7, '#ffd23d', 'plain', 0, .5, 0);
    // rim: the crater's chalked ring, chairs tipped over, cooled tongues of lava
    K.paintRing(8, 20, -19, 5.6, hot, 34, .28, .02, true); K.paintRing(8, 20, -19, 2.6, gold, 18, .2, .024, true);
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU + .2; K.lit(8 + Math.sin(t) * 4.1, 20, -19 + Math.cos(t) * 4.1, .14, 2.6, i % 2 ? hot : gold, t, .026 + i * .001); }
    for (let i = 0; i < 22; i++) K.decal(1 + hash(i, 1) * 14, 20, -25 + hash(i, 2) * 12, 1.5 + hash(i, 3) * 2, .34, '#3a1c22', hash(i, 4) * 3, .013 + i * .0003);
    K.paintRing(24, 12, 12, 5.4, '#c8b8c0', 30, .3, .02); K.paintRing(32, 24, -23, 3, '#ffd27a', 20, .28, .03);
    // lamps up the cart rail
    for (const [x, y, z] of [[42.6, 8.5, -1], [42.6, 13, -8]]) { art.box(x, y / 2, z, .3, y, .3, '#4a4458', 'metal'); art.glow(x, y + .4, z, .5, .6, .5, gold); }
    // the two gates stand in frames of black glass teeth and bone
    for (const g of map.gates) {
      const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
      for (const e of [-1, 1]) { const x = g.x + c * e * (g.w / 2 + 1.2), z = g.z - s * e * (g.w / 2 + 1.2); for (let k = 0; k < 6; k++) art.box(x, g.y + .2 + k * 1.1, z, 1.3 - k * .13, 1.14, 1.3 - k * .13, k % 2 ? '#241830' : '#30202c', 'crack', 0, g.yaw + k * .3, 0); art.glow(x, g.y + 7, z, .5, .9, .5, hot, 0, .7, 0); }
      for (let i = -3; i <= 3; i++) art.box(g.x + c * i * .95, g.y + 6.2 - i * i * .08, g.z - s * i * .95, 1, .5, .6, '#d8cab0', 'bone', 0, g.yaw, i * -.08);
      chair(g.x, g.y + 6.5, g.z, g.yaw + PI, '#c8905a', 1.1);
    }
    // glowing seams in the cliff faces: wherever the ground jumps up beside open floor
    for (let x = -42; x <= 42; x += 2) for (let z = -42; z <= 40; z += 2) {
      const y = ground(x + .5, z + .5);
      if (!Number.isFinite(y) || hash(x, z, 9) > .3) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const up = ground(x + .5 + dx, z + .5 + dz);
        if (!(up - y > 3)) continue;
        const h = Math.min(up - y - .6, 1.4 + hash(x, z, 2) * 2.4), px = x + .5 + dx * .5 - dx * .04, pz = z + .5 + dz * .5 - dz * .04;
        for (let k = 0; k < 3; k++) art.glow(px + (dz ? (k - 1) * .16 : 0), y + .3 + h * (k + .5) / 3, pz + (dx ? (k - 1) * .16 : 0), dx ? .06 : .14, h / 3 + .08, dz ? .06 : .14, k % 2 ? gold : hot);
        break;
      }
    }
    // the black glass gates home
    const glassGate = (x, y, z, yaw) => K.archway(x, y, z, yaw, (px, py, pz, i) => { K.raw.box(px, py, pz, .56, 1.04, .56, black, 'metal', yaw + i * .1); if (i % 2) K.raw.glow(px, py, pz, .6, .1, .6, hot, yaw + i * .1); }, (px, py, pz, i) => { art.box(px, py + Math.abs(i % 2) * .2, pz, 1.15, .9, .8, black, 'metal', 0, yaw, i * -.09); art.glow(px, py - .5, pz, .9, .1, .84, gold, 0, yaw, i * -.09); if (i === 0) art.glow(px, py + 1.1, pz, .7, 1.1, .7, hot, 0, yaw + .7, 0); });
    glassGate(-34, 0, 39.4, PI); glassGate(32, 24, -27, 0);
    // the worn road up from the gate
    for (let i = 0; i < 40; i++) { const x = -33 + i * .9 + hash(i) * .5, z = 33 + Math.sin(i * .2) * 1.6 - i * .1; K.decal(x, 0, z, 1.3, 1.1, '#b89a86', .3, .018 + (i % 3) * .002); }
    // far off: black needles standing in the lake of fire, and the plume over the crater
    for (let i = 0; i < 24; i++) { const t = i / 24 * TAU + .1, d = 62 + hash(i, 1) * 22, x = Math.sin(t) * d, z = Math.cos(t) * d, h = 8 + hash(i, 2) * 30, c = ['#3a2428', '#2c1a1e', '#4a2e30'][i % 3]; art.far(x, -10 + h / 2, z, 4.4, h, 4.4, c, 'crack', 0, t, 0); art.far(x, -10 + h + 2, z, 2.2, 4, 2.2, c, 'crack', 0, t + .7, 0); art.far(x, -9.4, z, 8, .5, 8, hot, 'plain', 0, t, 0); }
    for (let i = 0; i < 30; i++) K.lit(7 + hash(i, 4) * 22, 4, -2.6 + hash(i, 5) * 5.2, .9 + hash(i, 6), .12, i % 3 ? hot : gold, hash(i, 7) * 3, .02 + (i % 4) * .002);
    art.smoke(-19, 21, -13, ['#4a2a28', '#6a4a44', '#2a1418'], 6); art.fire(-19, 11, -13, [hot, gold, pale], 5);
    art.sparkle(-19, 12, -12, 9, [hot, gold, pale], 10, 2); art.sparkle(-22, 40, -40, 5, [gold, hot], 5, .8); art.sparkle(18, 5, 0, 8, [hot, '#8a7a74'], 3, .6);
  });
  return map;
})();

export const MAPS = { carnival, river_wheels: wheels, game_marbles: marbles, lighthouse, railway, volcano, };
