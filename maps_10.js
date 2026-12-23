// Story maps, packet 10: the Dry Well Farm, the Singing Shaft, the Card Citadel, the Quiet Moon and the Kite
// Monastery. Pure data and functions for layers.js: no imports.
// Collision is all in `pieces`; art() only draws. Anything solid that art shows on a floor has a hidden block.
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

/* ================= land =================
   Solid ground, not walkways: ops fill a 1 u height grid (plateaus, stepped slopes, cuttings, caves), which is
   then merged into as few solid blocks as will do. Stepped slopes rise at most .35 a cell so no curb is drawn. */
const hsh = (i, j, s = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function noise2(x, z, s = 0) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hsh(i, j, s) * (1 - a) + hsh(i + 1, j, s) * a) * (1 - b) + (hsh(i, j + 1, s) * (1 - a) + hsh(i + 1, j + 1, s) * a) * b;
}
// distance to a polyline of [x, z] or [x, y, z], and the height there (stepped)
function along(pts, x, z, land = 1.5) {
  let best = 1e9, y = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const p = pts[k], q = pts[k + 1], k3 = p.length - 1, ex = q[0] - p[0], ez = q[k3] - p[k3];
    const u = Math.max(0, Math.min(1, ((x - p[0]) * ex + (z - p[k3]) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(x - p[0] - ex * u, z - p[k3] - ez * u);
    if (d >= best) continue;
    best = d;
    if (k3 === 2) {
      const dy = q[1] - p[1], len = Math.hypot(ex, ez), a = k ? land : 0, b = k + 2 < pts.length ? land : 0, m = Math.max(1, Math.floor(len - a - b));   // a step a cell
      const t = Math.max(0, Math.min(1, (u * len - a) / Math.max(.5, len - a - b)));
      y = +(p[1] + dy * Math.floor(t * m + .25) / m).toFixed(3);    // never two steps at once on a half cell
    }
  }
  return [best, y];
}
function landGrid(base) {
  const N = 90, at = i => i - 44.5;
  const top = Array(N * N).fill(null), low = Array(N * N).fill(null);   // [y, skin, bottom]; low = a floor under a roof
  const each = f => { for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) f(i * N + j, at(i), at(j)); };
  const inside = s => typeof s === 'function' ? s
    : s.box ? (x, z) => x > s.box[0] && x < s.box[2] && z > s.box[1] && z < s.box[3]
      : s.line ? (x, z) => along(s.line, x, z)[0] <= s.w / 2
        : (x, z) => Math.hypot(x - s.x, z - s.z) < s.r * (1 + (s.rough ?? 0) * (noise2(x / 4, z / 4, s.seed ?? 3) - .5) * 2);
  const G = {
    top, low, base,
    y(x, z) { const i = Math.floor(x + 45), j = Math.floor(z + 45), c = i >= 0 && j >= 0 && i < N && j < N ? top[i * N + j] : null; return c ? c[0] : null; },
    set(s, y, skin) { const f = inside(s); each((k, x, z) => { if (f(x, z)) { top[k] = [y, skin, base]; low[k] = null; } }); return G; },
    cut(s) { const f = inside(s); each((k, x, z) => { if (f(x, z)) top[k] = low[k] = null; }); return G; },
    shape(f) { each((k, x, z) => { const c = f(x, z, top[k]?.[0] ?? null); if (c !== undefined) { top[k] = c && [c[0], c[1], base]; low[k] = null; } }); return G; },
    trail(pts, w, skin) { each((k, x, z) => { const [d, y] = along(pts, x, z); if (d <= w / 2) { top[k] = [y, skin, base]; low[k] = null; } }); return G; },
    // a passage h high under the rock: where less than .6 of roof would be left it is an open cutting
    cave(pts, w, h, skin) {
      each((k, x, z) => {
        const [d, y] = along(pts, x, z);
        if (d > w / 2) return;
        const c = top[k];
        if (c && c[0] - y - h >= .6) { c[2] = +(y + h).toFixed(3); low[k] = [y, skin, base]; } else { top[k] = [y, skin, base]; low[k] = null; }
      });
      return G;
    },
    // empty a box for a room piece (it brings its own floor and walls), keeping what rock is above its roof
    hollow(box, floor, h) {
      const f = inside({ box });
      each((k, x, z) => { if (!f(x, z)) return; const c = top[k]; low[k] = null; if (c && c[0] - floor - h >= .6) c[2] = floor + h; else top[k] = null; });
      return G;
    },
    pieces() {
      const out = [];
      for (const L of [top, low]) {
        const key = L.map(c => c && c[0] + '|' + c[1] + '|' + c[2]), done = new Uint8Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const k = key[i * N + j];
          if (!k || done[i * N + j]) continue;
          let w = 1, d = 1;
          while (i + w < N && key[(i + w) * N + j] === k && !done[(i + w) * N + j]) w++;
          grow: while (j + d < N) { for (let a = i; a < i + w; a++) if (key[a * N + j + d] !== k || done[a * N + j + d]) break grow; d++; }
          for (let a = i; a < i + w; a++) for (let b = j; b < j + d; b++) done[a * N + b] = 1;
          const [y, skin, bot] = L[i * N + j];
          out.push({ k: 'deck', x: -45 + i + w / 2, y, z: -45 + j + d / 2, w, d, thick: +(y - bot).toFixed(3), skin, hold: 'none' });
        }
      }
      return out;
    },
    // keep the ground over a buried way, with h of air under it; where too little would be left, open it up
    roof(pts, w, h) {
      each((k, x, z) => {
        const [d, y] = along(pts, x, z), c = top[k];
        if (d > w / 2 || !c || c[0] <= y + .5) return;
        if (c[0] - y - h >= .6) c[2] = +(y + h).toFixed(3); else top[k] = null;
      });
      return G;
    },
    // rock strata laid on every cliff face taller than 1.2 u: fn(box) is called per band
    faces(fn) {
      const h = (i, j) => i >= 0 && j >= 0 && i < N && j < N ? top[i * N + j] : null;
      for (const [di, dj] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) for (let line = 0; line < N; line++) {
        let run = null;
        const flush = () => { if (run) fn(run); run = null; };
        for (let u = 0; u <= N; u++) {
          const i = dj ? u : line, j = dj ? line : u, c = u < N ? h(i, j) : null, o = c && h(i + di, j + dj);
          const lo = c ? Math.max(o ? o[0] : -999, c[2]) : 0;
          if (!c || c[0] - lo < 1.2) { flush(); continue; }
          if (run && (run.y !== c[0] || run.lo !== lo || run.len >= 4)) flush();
          if (!run) run = { y: c[0], lo, len: 0, di, dj, x: at(i) + di * .5, z: at(j) + dj * .5 };
          run.len++;
        }
        flush();
      }
    }
  };
  return G;
}
// two worn ruts along a way over the ground, drawn only where the ground runs on: they lead the eye across it
function ruts(a, G, pts, c, gap = .7) {
  for (let k = 0; k + 1 < pts.length; k++) {
    const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    for (let d = .4, i = 0; d < len; d += 1.5, i++) for (const side of [-gap, gap]) {
      const x = x0 + ux * d + uz * side, z = z0 + uz * d - ux * side, y = G.y(x, z);
      if (y !== null && G.y(x + ux * .6, z + uz * .6) === y && G.y(x - ux * .6, z - uz * .6) === y) a.box(x, y + .014, z, .3, .02, i % 3 ? 1.15 : .7, c, 'sand', 0, Math.atan2(ux, uz), 0);
    }
  }
}
// bands of rock colour along a cliff face, and a knob or two so it does not read as one flat wall
function strata(a, G, cols, { gap = 2.6, max = 5, kind = 'stone', knobs = .16 } = {}) {
  G.faces(f => {
    const alongX = f.dj !== 0, mid = (f.len - 1) / 2, x = f.x + (alongX ? mid : 0), z = f.z + (alongX ? 0 : mid);
    for (let n = 0, y = f.y - 1; n < max && y > f.lo + .4; n++, y -= gap) {
      const c = cols[(n + (hsh(Math.round(x / 6), Math.round(z / 6)) > .5 ? 1 : 0)) % cols.length], h = .34 + hsh(Math.round(x), Math.round(z), n) * .3;
      a.box(x + f.di * .06, y - h / 2, z + f.dj * .06, alongX ? f.len + .02 : .14, h, alongX ? .14 : f.len + .02, c, kind);
      if (hsh(Math.round(x * 3), n, Math.round(z * 3)) < knobs) { const s = .5 + hsh(n, Math.round(x + z)) * .7; a.box(x + f.di * .12, y - h - s / 2, z + f.dj * .12, s, s, s, c, kind, 0, hsh(n, 3) * 1.2, 0); }
    }
  });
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
   10. THE DRY WELL FARM: one solid mesa of fields with cliffs into the cloud, a sinkhole well with ledges
   winding down it, terraced knolls, a root cellar, and a windmill whose sails carry you up to the loft
   ================================================================================================ */
const sky_farm = (() => {
  const SAIL = { cx: 14, cy: 21, z: -23, r: 5, period: 12 };
  const sail = i => deck(SAIL.cx, 16, SAIL.z, 3.2, 3.2, { id: 'sail' + i, skin: 'canvas', thick: .3, orbit: { cx: SAIL.cx, cy: SAIL.cy, r: SAIL.r, period: SAIL.period, phase: i * SAIL.period / 3, plane: 'x' } });
  // THE MESA: one great farm table-land with cliffs into the cloud, a sinkhole in the middle of it
  const G = landGrid(-22);
  G.set((x, z) => { const bx = Math.floor(x / 5) * 5 + 2.5, bz = Math.floor(z / 5) * 5 + 2.5; return Math.pow(Math.abs(bx / 41), 3) + Math.pow(Math.abs((bz - 1) / 43), 3) + (hsh(bx, bz, 11) - .5) * .24 < 1; }, 8, 'turf');
  G.set({ box: [17, 11, 33, 27] }, 8, 'grass');
  G.set({ box: [-33, -1, -15, 17] }, 8, 'field');
  // the south west falls away in farm terraces; the scarecrow keeps a knoll in the west
  G.shape((x, z, y) => { if (y !== 8 || x > -6 || z < 17.5) return; const u = Math.min(1, Math.max(0, (Math.floor(z) - 18) / 13)); return [+(8 - 4 * Math.round(u * 12) / 12).toFixed(3), u < 1 ? 'terrace' : 'melon']; });
  G.shape((x, z, y) => { const dx = Math.abs(x + 37), dz = Math.abs(z + 4), d = Math.max(dx, dz); if (d >= 8 || y !== 8) return; const n = Math.floor(8 - d); return n ? [+(8 + n * .34).toFixed(2), 'terrace'] : undefined; });
  G.cut({ line: [[15, 45], [12, 29], [13, 20]], w: 6 });                       // the dry ravine the lane bridge crosses
  // THE DRY WELL: an eight-sided sinkhole with two ledges winding down its wall, one from each side
  G.shape((x, z) => {
    const ax = Math.abs(x), az = Math.abs(z);
    if (ax >= 16 || az >= 16 || ax + az >= 26.5) return;
    if (ax < 11.6 && az < 11.6) return [-4, 'bottom'];
    // how far along its ledge: from the middle of one side wall, round the end wall, to the other; corners are landings
    const north = z < 0, E = 11.6, corner = ax > E && az > E, side = !corner && ax >= az, az_ = Math.min(az, E), ax_ = Math.max(-E, Math.min(E, x));
    const run = side ? (north === (x < 0) ? az_ : 3 * E + (E - az_)) : corner ? (north === (x < 0) ? E : 3 * E) : north ? E + (ax_ + E) : E + (E - ax_);
    const u = Math.max(0, Math.min(1, (Math.floor(run) - 1) / (Math.floor(4 * E) - 3)));   // flat at both ends
    return [+(8 - 12 * u).toFixed(3), 'ledge'];
  });
  G.set({ box: [-29, -25, -15, -15] }, 12, 'jetty');                           // X the vane rock
  G.set({ box: [15, -18, 31, -3] }, 16, 'mill'); G.set({ box: [21, -33, 39, -3] }, 16, 'mill');                               // C the mill hill
  G.set({ box: [10, -37, 18, -28] }, 26, 'loft'); G.set({ box: [12, -40, 16, -36] }, 26, 'loft');   // T the windmill's pinnacle
  G.trail([[-5, 8, 34], [-9, 8, 34], [-22, 4, 34], [-25, 4, 34], [-25, 4, 30], [-25, 8, 16]], 4, 'lane');   // S-A down the terraces and back up
  G.trail([[-27, 8, 1], [-27, 8, -1], [-27, 12, -15.5]], 4, 'lane');       // A-X
  G.trail([[22, 8, 12], [34, 12, 12], [36.5, 12, 12], [36.5, 12, 8], [36.5, 16, -7], [36.5, 16, -8], [32, 16, -8]], 5, 'lane');   // O-C round the cliff
  G.cave([[-11, -4, -8], [-11, -6, -15]], 4, 5, 'cellar');                       // the root tunnel under the ledge
  G.cut({ box: [-15, -23, -7, -15] });                                          // H the root cellar
  G.cut({ box: [-18, -20, -16, -18] }); G.cave([[-15.5, -6, -19], [-15, -6, -19]], 1.9, 4, 'cellar');   // the hoist shaft and its little passage                                         // the hoist shaft up to the vane rock

  const pieces = [
    ...G.pieces(),
    bridge([5.5, 8, 32], [20, 8, 23.6], { skin: 'wood', sag: .35, w: 2.8 }),   // S-O over the ravine
    room(-11, -6, -19, 8, 8, { skin: 'cellar', wall: true, roof: 'cave', h: 4.4, doors: [door('s'), door('w', 0, 2.8)] }),   // H
    lift(-17, -6, -19, 2, 2, [0, 18, 0], { skin: 'iron', shortcut: true }),                    // H-X
    bridge([-15.2, 12, -21.6], [-2.4, 14, -11.4], { skin: 'wood', sag: .5 }),
    deck(-1, 14, -11, 3.6, 3.6, { skin: 'wood', thick: .5 }),
    bridge([.6, 14, -10.8], [15.4, 16, -13.6], { skin: 'wood', sag: .5 }),
    deck(14, 16, -19.2, 4, 4.4, { skin: 'wood', thick: .4 }),                  // boarding step
    sail(0), sail(1), sail(2),
    deck(14, 26, -26.3, 4, 3.5, { skin: 'wood', thick: .4 }),                  // loft porch
    deck(5.9, 21, -23, 3.1, 3.2, { skin: 'loft', thick: .4, open: true }),     // the sail nest
    pad(17.2, 16, -5.4, [13, 26, -31], { kind: 'gust' }),                      // C-T
    deck(10.95, 16, -5.8, 8.1, 2.8, { skin: 'wood', thick: .4 }),              // the hoist landing
    lift(5.8, -3.96, -5.8, 2.4, 2.6, [0, 19.96, 0], { skin: 'iron', speed: 6, shortcut: true, when: { flag: 'hoist' } }),
    { k: 'door', a: [-6.3, -4, 5.6], ayaw: PI / 2, b: [-5.3, 8, 31], byaw: PI / 2, color: '#6ac8ff', shortcut: true, when: { flag: 'hoist' } },   // the old drain
    zip([10.6, 26, -29.5], [-23, 12, -23], { shortcut: true }),               // T-X
    zip([10.6, 26, -36], [-21, 8, 5], { shortcut: true }),                    // T-A
    // props you can bump into
    hid(-37, 10.72, -4, .8, 2.6, .8),                                          // scarecrow
    hid(-31, 8, 14.6, 1.8, 1.4, 1.6), hid(-4.8, 8, 30, 1.6, 1.4, 1.6), hid(30, 8, 23.5, 1.8, 2, 1.8),   // hay
    hid(4.9, 8, 30.2, 1.2, 1.3, 1.2), hid(29, 16, -15.8, 1.4, 1.4, 1.4), hid(28.6, 8, 21, 1.3, 1.3, 1.3),
    hid(36, 8, 20, 6, 4, 7),                                                   // the barn
    hid(0, G.y(0, -12.5), -12.6, 2.2, 2, 2),                                   // the old spout on the north ledge
    hid(-13.8, -6, -22, 1, 1.6, 1),
    ...[[35, 16, -28], [25, 16, -30], [2, 8, -38], [-8, 8, -37]].map(([x, y, z]) => hid(x, y, z, 2.6, 2.6, 2.6))   // haystacks
  ];
  function art(a) {
    const OCH = ['#b4683c', '#c8804a', '#9a5434', '#d29458', '#8a4a32'];
    strata(a, G, OCH, { gap: 5, max: 3, knobs: .08 });
    // the well wall: roots, moss and little lamps set into the cliffs round the shaft
    let n = 0;
    G.faces(f => {
      const r = Math.hypot(f.x, f.z);
      if (r > 19 || f.y - f.lo < 2.5 || ++n % 3) return;
      const x = f.x + f.di * .2, z = f.z + f.dj * .2, t = f.dj ? 0 : PI / 2;
      if (n % 2) { a.box(x, f.y - 2.2, z, .24, a.rr(1.4, 3), .24, '#5a3a22', 'bark', a.rr(-.2, .2), t, a.rr(-.3, .3)); a.box(x, f.y - .5, z, 1.1, .5, .3, '#7a9a3a', 'leaf', 0, t, 0); }
      else { a.box(x, f.y - 1.3, z, .5, .12, .5, '#3a2a20', 'metal', 0, t, 0); a.glow(x, f.y - 1.64, z, .34, .46, .34, '#ffc84a', 0, t, 0); }
    });
    // the dry bed: cracked mud, a last puddle and the bucket ring
    for (let i = 0; i < 40; i++) paint(a, a.rr(-6.4, 6.4), -4, a.rr(-6.4, 6.4), a.rr(.6, 1.6), .08, '#7a4632', a.rr(0, PI));
    for (let i = 0; i < 6; i++) paint(a, -2 + a.rr(-.9, .9), -3.996, 2.4 + a.rr(-.7, .7), a.rr(.6, 1.4), a.rr(.5, 1.1), '#5ab0d8', a.rr(0, 2));
    a.drip(-2, 7, 2.4, '#8ad8ff');
    // the old drain doors: stone frames that wake with the hoist
    for (const [x, y, z] of [[-6.95, -4, 5.6], [-5.95, 8, 31]]) {
      for (const s of [-1, 1]) a.box(x, y + 1.3, z + s * .95, .5, 2.6, .4, '#8a6a52', 'stone');
      a.box(x, y + 2.85, z, .6, .5, 2.5, '#e8c890', 'stone'); a.box(x - .2, y + 1.25, z, .12, 2.5, 1.5, '#1a2c3a');
      for (let k = 0; k < 4; k++) a.glow(x - .1, y + .5 + k * .5, z + Math.sin(k * 2.3) * .4, .05, .14, .5, '#6ac8ff');
    }
    // rock buttresses shoulder the mesa up out of the cloud, so its sides are not one wall
    for (const [x, z, y, r] of [[-43, 30, -2, 3.6], [-45, 8, 4, 3.2], [-44, -18, -7, 3.8], [-30, 45, -5, 3.4], [-6, 47, 1, 2.8], [24, 46, -3, 3.6], [42, 32, 3, 3], [45, 8, -6, 4], [44, -24, 6, 3.2], [-22, -43, 2, 3], [34, -40, -1, 3.4]]) {
      needle(a, x, z, -23, y, r, OCH, 'sand', x < 0 ? 1.4 : -1.4);
      a.box(x, y + .2, z, r * 1.6, .4, r * 1.6, '#9ab048', 'leaf', 0, a.rr(0, 1), 0); blob(a, x, y + 1.1, z, .8, '#7aa03a', 'leaf', a.rr(0, 2));
    }
    // great haystacks with a fork in one, and rows of bound sheaves at the back of the fields
    for (const [x, y, z] of [[35, 16, -28], [25, 16, -30], [2, 8, -38], [-8, 8, -37]]) {
      for (let k = 0; k < 4; k++) octa(a, x, y + k * .7, y + k * .7 + .75, z, 1.55 - k * .34, k % 2 ? '#e0bc58' : '#ecc860', 'sand', k * .5);
      a.box(x, y + 3.2, z, .12, 1, .12, '#6a4426', 'wood');
    }
    a.box(26.6, 17.4, -28.4, .12, 2.6, .12, '#8a5a2e', 'wood', 0, 0, .5); a.box(27.3, 18.6, -28.4, .7, .1, .1, '#8a8a96', 'metal', 0, 0, .5);
    for (const [x0, y, z0, dx, dz, n] of [[37.6, 16, -24, 0, 2.6, 6], [23, 16, -32, 2.6, 0, 3], [-6, 8, -40, 2.4, 0, 3], [18, 8, 34, 2.4, 1.2, 5]]) for (let k = 0; k < n; k++) {
      const x = x0 + dx * k, z = z0 + dz * k;
      if (G.y(x, z) !== y) continue;
      for (const s of [-1, 0, 1]) a.box(x + s * .18, y + .55, z, .2, 1.1, .2, '#d8b060', 'sand', 0, k, s * .22);
      a.box(x, y + .55, z, .56, .12, .3, '#a86a2a', 'cloth', 0, k, 0); a.box(x, y + 1.14, z, .66, .2, .4, '#f0d068', 'sand', 0, k, 0);
    }
    // far table-lands standing out of the cloud
    for (const [x, z, y, r] of [[-54, 14, 3, 3.4], [56, -4, 9, 3.6], [-48, 46, -2, 3], [50, 44, 6, 3], [-50, -40, 10, 3.6], [52, -36, 16, 3.2]]) {
      needle(a, x, z, -23, y, r, OCH, 'sand');
      a.box(x, y + .25, z, r * 2, .5, r * 2, '#9ab048', 'leaf', 0, a.rr(0, 1), 0);
      for (let k = 0; k < 3; k++) { const dx = a.rr(-r * .6, r * .6), dz = a.rr(-r * .6, r * .6); a.box(x + dx, y + 1, z + dz, .3, 1.2, .3, '#6a4426', 'bark'); blob(a, x + dx, y + 2, z + dz, a.rr(.7, 1.1), k % 2 ? '#7aa03a' : '#96b84a', 'leaf', a.rr(0, 2)); }
    }
    // the ground between the places: furrow lines and dry tufts, never on the lanes
    for (let i = 0; i < 170; i++) {
      const x = a.rr(-40, 40), z = a.rr(-30, 42), y = G.y(x, z);
      if (y === null || Math.hypot(x, z) < 18 || y > 11) continue;
      if (G.y(x + .8, z) !== y || G.y(x - .8, z) !== y) continue;
      for (let k = 0; k < 3; k++) a.box(x + (k - 1) * .16, y + .13 + (k % 2) * .05, z + (k % 2) * .14, .08, .28, .08, a.pick(['#d8b060', '#a8a048', '#8a9a3a']), 'leaf', a.rr(-.3, .3), a.R() * 3, a.rr(-.3, .3));
    }
    for (let k = 0; k < 7; k++) for (let i = 0; i < 9; i++) { const x = -38 + i * 1.6, z = 20 + k * 1.7; if (G.y(x, z) === 8 && G.y(x + .9, z) === 8) paint(a, x, 8, z, 1.6, .55, k % 2 ? '#a87040' : '#b88048', 0, 'sand'); }
    // cart ruts worn across the mesa between the lanes
    for (const way of [[[0, 31], [-2, 22], [-13, 17], [-15, 12]], [[3, 31], [8, 22], [9, 12], [20, 10]], [[-18, -1], [-19, -8], [-20, -15]], [[20, 24], [33, 27], [34, 15], [31, 13]], [[-12, -26], [-6, -30], [6, -30], [9, -38]]]) ruts(a, G, way, '#8a6438');
    // split rail fence along the ravine
    for (let k = 0; k <= 9; k++) { const u = k / 9, x = 17.6 - u * 1.4 + Math.sin(u * 3) * .3, z = 38 - u * 17; if (G.y(x, z) === 8 && Math.abs(z - 24) > 3) { a.box(x, 8.45, z, .2, .9, .2, '#6a4426', 'wood'); a.box(x, 8.72, z - .9, .1, .12, 1.8, '#8a5a2e', 'wood'); } }

    // carrot field: furrows, leafy tops along the edges, placards on stakes
    for (let i = 0; i < 9; i++) {
      paint(a, -24, 8, 1.4 + i * 1.65, 14.6, .62, '#8a5430', 0, 'sand');
      for (let k = 0; k < 14; k++) {
        const x = -30.8 + k * 1.05 + (i % 2) * .4, edge = x < -30 || x > -18 || i === 0 || i === 8;
        if (!edge && (k + i) % 3) continue;
        a.box(x, 8.07, 1.4 + i * 1.65, .26, .14, .26, '#e8802a', 'plain', 0, k, 0); a.box(x, 8.2, 1.4 + i * 1.65, .14, .22, .34, '#5aa03a', 'leaf', .3, k, 0);
      }
    }
    for (const [x, z, face] of [[-32.3, 4, '#ffd23a'], [-32.3, 8, '#ff6a5a'], [-32.3, 12, '#6ac8ff'], [-15.7, 13, '#8ae85a']]) {
      a.box(x, 8.7, z, .14, 1.4, .14, '#6a4426', 'wood'); a.box(x, 9.5, z, .1, .8, 1.1, '#f4e4b8', 'wood'); a.box(x + (x < -24 ? .07 : -.07), 9.55, z, .04, .4, .4, face, 'plain', PI / 4, 0, 0);
    }
    // the scarecrow on his knoll
    const Y = 10.72 - 8;
    a.box(-37, 9.2 + Y, -4, .2, 2.4, .2, '#6a4426', 'bark'); a.box(-37, 9.6 + Y, -4, 1.9, .16, .16, '#6a4426', 'bark');
    a.box(-37, 9.3 + Y, -4, .8, .9, .46, '#c84a3a', 'cloth'); a.box(-37, 10.15 + Y, -4, .62, .6, .58, '#e8c070', 'sand'); a.box(-37, 10.55 + Y, -4, 1.1, .12, 1.1, '#8a6030', 'sand', 0, .4, 0); a.box(-37, 10.8 + Y, -4, .56, .42, .56, '#8a6030', 'sand', 0, .4, 0);
    for (const s of [-1, 1]) { a.box(-37 + s * .14, 10.2 + Y, -3.69, .1, .1, .04, '#2a1a10'); a.box(-37 + s * 1.05, 9.55 + Y, -4, .34, .34, .34, '#f0d068', 'sand', s, .4, 0); }
    // hay bales
    for (const [x, z, n] of [[-31, 14.6, 1], [-4.8, 30, 1], [30, 23.5, 2]]) for (let k = 0; k < n; k++) {
      a.box(x, 8.7 + k * .9 - k * .002, z, 1.7 - k * .3, 1.2 - k * .3, 1.5 - k * .2, '#ecc860', 'sand', 0, k * .5, 0);
      a.box(x, 8.7 + k * .9, z, .14, 1.23 - k * .3, 1.53 - k * .2, '#a86a2a', 'cloth', 0, k * .5, 0);
    }
    // seed barrels
    for (const [x, y, z] of [[4.9, 8, 30.2], [29, 16, -15.8], [-13.8, -6, -22]]) {
      octa(a, x, y, y + 1.2, z, .55, '#a8703a', 'wood'); for (const h of [.25, .95]) octa(a, x, y + h, y + h + .1, z, .6, '#4a4048', 'metal'); a.box(x, y + 1.24, z, .7, .08, .7, '#f0d880', 'sand', 0, .5, 0);
    }
    // the pumpkin patch beside the start lane, vines and all
    for (let i = 0; i < 11; i++) {
      const x = -10 - (i % 6) * 2.3 - (i > 5 ? .9 : 0), z = i > 5 ? 41.4 : 39.4 - (i % 3) * .5, y = G.y(x, z), r = .45 + (i % 3) * .2;
      if (y === null) continue;
      octa(a, x, y, y + r * 1.3, z, r, i % 3 ? '#f08a28' : '#e0701c', 'plain', i); a.box(x, y + r * 1.45, z, .14, .3, .14, '#5a7a2a', 'bark', .2, i, 0);
      a.box(x + .7, y + .08, z + .1, 1.2, .08, .16, '#5a7a2a', 'leaf', 0, i, 0); a.box(x + 1, y + .12, z + .3, .5, .05, .4, '#7aa03a', 'leaf', 0, i, 0);
    }
    // beanpoles of the orchard, along the far edges
    for (let i = 0; i < 6; i++) {
      const x = 32.4, z = 15 + i * 1.7, y = G.y(x, z) ?? 8;
      a.box(x, y + 1.8, z, .14, 3.6, .14, '#8a6030', 'wood', 0, 0, -.06); for (let k = 0; k < 5; k++) a.box(x + Math.sin(k * 2) * .22, y + .6 + k * .66, z + Math.cos(k * 2) * .22, .52, .2, .34, k % 2 ? '#6ab03a' : '#8ac84a', 'leaf', 0, k * 2, .3);
    }
    paint(a, 24, 8, 18, 3.2, 10, '#8a9a3a', .1, 'leaf');
    for (let i = 0; i < 24; i++) paint(a, a.rr(18, 30), 8.004, a.rr(13, 23), a.rr(.2, .5), a.rr(.2, .5), a.pick(['#fff2a8', '#ffffff', '#c8e86a']), a.R());
    // the red barn at the orchard's edge
    a.box(36, 10.2, 20, 6, 4.4, 7, '#c0442e', 'wood'); for (const s of [-1, 1]) a.box(36 + s * 1.75, 13.3, 20, 4.1, .5, 7.8, '#5a3a3a', 'roof', 0, 0, s * -.6);
    a.box(32.95, 9.6, 20, .12, 2.6, 2.4, '#f4e4c8', 'wood'); for (const s of [-1, 1]) beam(a, [32.86, 8.5, 20 - s * 1], [32.86, 10.7, 20 + s * 1], .16, '#c0442e', 'wood'); a.glow(32.9, 12.6, 20, .1, .8, .8, '#ffd27a');
    // the lane: ruts, stones, a signpost
    for (const x of [-1.2, 1.2]) paint(a, x, 8, 34, .5, 9.6, '#a87a48', 0, 'sand');
    a.box(5.4, 9, 36, .18, 2, .18, '#6a4426', 'wood'); a.box(4.9, 9.8, 36, 1.3, .4, .12, '#e8c478', 'wood', 0, 0, .1); a.box(5.8, 9.3, 36, 1.1, .36, .12, '#e8c478', 'wood', 0, 0, -.12);

    // the jetty: rail posts, a weather vane and the windsock
    for (const z of [-25.2, -14.8]) for (let x = -27.6; x <= -20.5; x += 2.3) a.box(x, 10.8, z, .3, 2.6, .3, '#6a4426', 'wood');
    a.box(-28.6, 14.5, -25, .2, 5, .2, '#4a4048', 'metal'); a.box(-28.6, 17.2, -25, 2.2, .14, .14, '#e8b83a', 'metal'); a.box(-27.4, 17.2, -25, .5, .6, .1, '#e8b83a', 'metal', 0, 0, .785); a.box(-29.7, 17.2, -25, .4, .9, .1, '#c0442e', 'metal');
    const sock = a.group(-28.6, 16.4, -25, (b) => { for (let i = 0; i < 5; i++) b.box(.4 + i * .45, -i * .04, 0, .46, .7 - i * .11, .7 - i * .11, i % 2 ? '#f4f0e0' : '#e8582a', 'cloth'); });
    a.anim((dt, t) => { sock.rotation.y = .6 + Math.sin(t * .7) * .5; sock.rotation.z = -.15 + Math.sin(t * 2.3) * .08; });
    // green pipes that wait to gurgle
    beam(a, [8.4, 14.8, -4], [8.4, -3.4, -1], .34, '#4a8a6a', 'metal'); beam(a, [8.4, -3.4, -1], [6.8, -4.6, -1], .34, '#4a8a6a', 'metal');

    // the hoist: two posts, a great wheel and the swinging bucket
    for (const x of [4.4, 7.2]) { a.box(x, 7, -7.6, .4, 26, .4, '#6a4426', 'wood'); for (let y = -4; y < 18; y += 4) a.box(x, y, -7.6, .5, .16, .5, '#4a4048', 'metal'); }
    a.box(5.8, 20, -7.6, 3.4, .4, .4, '#6a4426', 'wood'); a.box(5.8, 20, -6.6, .3, .3, 2, '#4a4048', 'metal');
    const wheel = a.group(5.8, 20, -5.8, (b) => { for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(0, Math.cos(t) * 1.5, Math.sin(t) * 1.5, .3, .22, .84, '#8a5a2e', 'wood', t, 0, 0); if (i % 2 === 0) b.box(0, Math.cos(t) * .75, Math.sin(t) * .75, .14, 1.5, .14, '#b4813f', 'wood', t, 0, 0); } });
    a.anim((dt, t) => { wheel.rotation.x = t * .35; });
    const bucket = a.group(3.7, 19, -7.9, (b) => { b.box(0, -3, 0, .08, 6, .08, '#d8c090', 'cloth'); b.box(0, -6.5, 0, 1.3, 1.1, 1.3, '#a8703a', 'wood'); b.box(0, -6.1, 0, 1.4, .14, 1.4, '#4a4048', 'metal'); b.box(0, -5.9, 0, 1.1, .1, 1.1, '#5ab0d8'); });
    a.anim((dt, t) => { bucket.rotation.x = Math.sin(t * 1.1) * .08; });

    // the working wheel: three canvas sails whose tips you stand on, turning with the floors
    const hubZ = SAIL.z - 1.95;
    const wheelArt = a.group(SAIL.cx, SAIL.cy, hubZ, (b) => {
      for (let i = 0; i < 3; i++) {
        const t = i * TAU / 3, s = Math.sin(t), c = Math.cos(t), at = d => [s * d, -c * d];
        const p = at(2.5); b.box(p[0], p[1], 0, .3, 5, .24, '#6a4426', 'wood', 0, 0, t);
        for (let k = 0; k < 4; k++) { const q = at(1.3 + k * .8); b.box(q[0] + c * .55, q[1] + s * .55, -.04, 1.2, .72, .08, k % 2 ? '#e8582a' : '#f8ecd0', 'cloth', 0, 0, t); }
        const e = at(5); b.box(e[0], e[1] - .26, .5, .2, .2, 1.3, '#6a4426', 'wood');
      }
      b.box(0, 0, 0, 1.1, 1.1, .8, '#8a5a2e', 'wood', 0, 0, .4); b.box(0, 0, .45, .5, .5, .2, '#e8b83a', 'metal', 0, 0, .8);
    });
    a.anim((dt, t) => { wheelArt.rotation.z = TAU * t / SAIL.period; });
    a.box(SAIL.cx, SAIL.cy, hubZ - 2.2, .9, .9, 4.4, '#6a4426', 'wood');

    // THE OLD WINDMILL: a tower from the clouds, taller than everything, with four slow sails
    const TX = 14, TZ = -43.2;
    for (let i = 0; i < 14; i++) {
      const y = -23 + i * 4, r = 5.6 - i * .2;
      octa(a, TX, y, y + 4.02, TZ, r * .66, i % 2 ? '#fff6de' : '#ffe8c4', 'plain', i * .06);
      if (i % 2 === 0) octa(a, TX, y + 3.7, y + 4.1, TZ, r * .72, '#c8603a', 'wood', i * .06);
    }
    for (const [y, dx] of [[16, -1.4], [24.5, 1.2], [29, 0]]) { a.box(TX + dx, y, TZ + 3 - y * .02, 1.1, 1.7, .2, '#4a2a22', 'wood'); a.glow(TX + dx, y, TZ + 3.12 - y * .02, .72, 1.3, .1, '#ffd27a'); }
    for (let k = 0; k < 5; k++) octa(a, TX, 33 + k * 1.3, 34.35 + k * 1.3, TZ, 3.5 - k * .72, k % 2 ? '#a8302a' : '#c83a2a', 'roof', k * .3);
    a.box(TX, 40.6, TZ, .2, 2.4, .2, '#e8b83a', 'metal'); a.box(TX + .7, 41.3, TZ, 1.4, .7, .1, '#e8582a', 'cloth');
    const big = a.group(TX, 31, TZ + 3.9, (b) => {
      for (let i = 0; i < 4; i++) {
        const t = i * PI / 2 + .3, s = Math.sin(t), c = Math.cos(t), at = d => [s * d, -c * d];
        const p = at(5.8); b.box(p[0], p[1], i * .012, .42, 11.6, .3, '#5a3a22', 'wood', 0, 0, t);
        for (let k = 0; k < 8; k++) { const q = at(2.8 + k * 1.15); b.box(q[0] + c * 1.25, q[1] + s * 1.25, -.06 + i * .012, 2.3, .2, .12, '#8a5a2e', 'wood', 0, 0, t); }
        for (let k = 0; k < 4; k++) { const q = at(3.3 + k * 2.3); b.box(q[0] + c * 1.25, q[1] + s * 1.25, -.16 + i * .012, 2.2, 2.2, .06, k % 2 ? '#e8d8b8' : '#fff4dc', 'cloth', 0, 0, t); }
      }
      b.box(0, 0, .2, 1.6, 1.6, 1.2, '#a8603a', 'wood', 0, 0, .785);
    });
    a.anim((dt, t) => { big.rotation.z = -t * .22; });
    // loft rails, sacks of flour and the tail vane's post
    for (const x of [9.7, 18.3]) for (let z = -35.6; z <= -28.6; z += 2.3) a.box(x, 25, z, .26, 1.8, .26, '#8a5a2e', 'wood');
    for (const [x, z] of [[19.2, -30], [19.3, -33.6], [8.8, -32]]) blob(a, x, 26, z, .62, '#fff2cc', 'plain', a.rr(0, 2));
    // the root cellar: shelves of roots, dangling onions, a candle
    for (let k = 0; k < 3; k++) { a.box(-7.75, -5 + k * 1, -20.6, .5, .12, 3, '#8a5a2e', 'wood'); for (let i = 0; i < 5; i++) a.box(-7.8, -4.76 + k * 1, -21.8 + i * .6, .34, .36, .34, a.pick(['#e8802a', '#c85a8a', '#e8d070', '#a8d060']), 'plain', 0, i, 0); }
    for (let i = 0; i < 6; i++) a.box(-13 + i * .9, -2.7, -22.3, .4, .5, .4, i % 2 ? '#d8a050' : '#f0e0c0', 'cloth', 0, i, 0);
    a.box(-9, -5.75, -22, .3, .5, .3, '#f4ecd8'); a.fire(-9, -5.4, -22, ['#ffb347', '#ff7a2a'], .5);
    // the sleeping stone in the orchard and its one bucket
    blob(a, 28.6, 8.1, 21, .62, '#9a9ab0', 'stone', .5); for (const s of [-1, 1]) a.box(28.6 + s * .22, 8.45, 21.62, .24, .05, .05, '#3a3a48');
    // the mill floor: a great millstone ring, spilled grain and chalk tallies
    for (let k = 0; k < 28; k++) { const t = k / 28 * TAU; paint(a, 22 + Math.sin(t) * 4.6, 16, -10 + Math.cos(t) * 4.6, 1.06, .5, k % 2 ? '#d8d0c0' : '#c0b4a0', t, 'stone'); }
    for (let k = 0; k < 8; k++) { const t = k / 8 * TAU; paint(a, 22 + Math.sin(t) * 2.3, 16 + k * .001, -10 + Math.cos(t) * 2.3, .2, 4, '#b47840', t, 'wood'); }
    for (let i = 0; i < 70; i++) { const t = a.rr(0, TAU), r = a.rr(0, 1) * 2.4, c = i % 2 ? [26.6, -5.2] : [17.6, -13.6]; paint(a, c[0] + Math.sin(t) * r, 16.004, c[1] + Math.cos(t) * r, a.rr(.12, .34), a.rr(.08, .2), a.pick(['#fff0a0', '#ffe070', '#fff8d0']), a.R() * 3); }
    for (let i = 0; i < 6; i++) paint(a, 27.4, 16, -15 + i * .34, i === 5 ? .1 : .9, .1, '#fff6e8', i === 5 ? .9 : 0);
    // a broken stone spout juts from the north ledge: the last drip the well has
    const SY = G.y(0, -12.5);
    a.box(0, SY + .7, -12.6, 2.2, 1.4, 1.8, '#b07858', 'crack'); a.box(0, SY + 1.55, -12.2, 1.4, .34, 2.2, '#e8c890', 'stone'); a.box(0, SY + 1.76, -12.2, .8, .1, 2.1, '#5ab0d8'); a.drip(0, SY + 1.5, -11, '#8ad8ff');
    // washing strung across the mouth of the well, and the root cellar's dark shaft under the hoist
    for (const [p, q] of [[[-16, 10, 4], [15.5, 10, 6]]]) { beam(a, p, q, .07, '#d8c090', 'cloth'); for (let k = 2; k < 15; k++) { const u = k / 16; a.box(p[0] + (q[0] - p[0]) * u, p[1] - .5, p[2] + (q[2] - p[2]) * u, .8, a.rr(.6, 1.1), .1, a.pick(['#e8582a', '#f4f0e0', '#6ac8ff', '#ffd23a']), 'cloth'); } }
    a.box(-17, -13, -19, 2, .2, 2, '#1a0e0a');
    // bottom of the well: dry tufts, rope coils and the rings the water left
    for (let k = 0; k < 36; k++) { const t = k / 36 * TAU; paint(a, Math.sin(t) * 4.4, -4, Math.cos(t) * 4.4, .8, .12, '#c89068', t); if (k % 2) paint(a, Math.sin(t) * 2.2, -3.998, Math.cos(t) * 2.2, .42, .1, '#c89068', t); }
    for (let i = 0; i < 46; i++) { const side = i % 4, u = a.rr(-6.6, 6.6), x = side < 2 ? u : side === 2 ? -6.7 : 6.7, z = side < 2 ? (side ? 6.7 : -6.7) : u; a.box(x, -3.86, z, .12, .26, .12, a.pick(['#d8b060', '#c89848', '#a8a048']), 'leaf', a.rr(-.4, .4), a.R() * 3, a.rr(-.4, .4)); }
    // the far farm: windpumps, haystacks and soft clouds far below
    farOff(a, true, f => { for (let i = 0; i < 26; i++) { const t = a.rr(0, TAU), r = a.rr(30, 52), x = Math.sin(t) * r, z = Math.cos(t) * r; cloud(f, x, a.rr(-20, -13), z, a.rr(2, 4), '#f0c498', '#ffecd0'); } });
    for (const [x, y, z] of [[-60, 8, -40], [58, 18, -54], [-52, 24, -66]]) { a.far(x, y, z, 20, 6, 14, '#c8804a', 'sand'); a.far(x, y + 3.4, z, 21, .8, 15, '#9ab048', 'leaf'); a.far(x, y - 6, z, 12, 7, 9, '#a8603a', 'sand'); a.far(x + 4, y + 8, z, 1, 9, 1, '#f0e4cc'); for (let k = 0; k < 4; k++) a.far(x + 4, y + 12.5, z + .6, .4, 8, .2, '#fff4dc', 'cloth', 0, 0, k * PI / 4); }
    a.sparkle(14, 23, -23, 6, ['#fff2a8', '#ffffff'], 2, .3);
    a.sparkle(0, -1, 0, 7, ['#ffd890', '#fff0c8'], 1.4, .5);
  }

  return finish({
    id: 'sky_farm', name: 'The Dry Well Farm', line: 'No rain since the landlord took it back. Follow the well down.', cast: 'seed',
    theme: { sky: ['#2f6cc0', '#ffd49c'], fog: [52, 150], sun: '#fff0c0', light: [.95, .84, .68], air: ['#ffe0a8', '#fff4d8'], abyss: { type: 'cloud', colors: ['#cf8e6c', '#f0c498', '#ffecd0'] } },
    floorY: -22,
    palette: { top: '#d09a5a', side: '#b06a40', under: '#77402f', trim: '#f4dea8', pattern: 'sand' },
    skins: {
      lane: { top: '#e0c094', side: '#a4724e', under: '#6e4634', trim: '#f6e2bc', pattern: 'stone' },
      field: { top: '#b87844', side: '#a86238', under: '#70402c', trim: '#f4dea8', pattern: 'sand' },
      grass: { top: '#a8b453', side: '#a4683c', under: '#6e4030', trim: '#e8dc8a', pattern: 'leaf' },
            bottom: { top: '#b87852', side: '#70402e', under: '#46261e', trim: '#e8b080', pattern: 'sand' },
      cellar: { top: '#7a5238', side: '#8a5a40', under: '#3a241a', trim: '#c89060', wall: '#8a5c40', pattern: 'brick' },
      turf: { top: '#c49a5c', side: '#a8623a', under: '#70402c', trim: '#b4b04c', pattern: 'sand' },
      melon: { top: '#9aa848', side: '#a8623a', under: '#70402c', trim: '#c8cc60', pattern: 'leaf' },
      terrace: { top: '#b4b04c', side: '#a8623a', under: '#70402c', trim: '#d8cc68', pattern: 'leaf' },
      ledge: { top: '#d89a68', side: '#8a4a34', under: '#5a3028', trim: '#f0c890', pattern: 'stone' },
      jetty: { top: '#c48c48', side: '#9a5a34', under: '#5c3a20', trim: '#f0cc80', pattern: 'wood' },
      wood: { top: '#c48c48', side: '#8a5a2e', under: '#5c3a20', trim: '#f0cc80', pattern: 'wood' },
      iron: { top: '#8a7a70', side: '#54443c', under: '#342a26', trim: '#e8b83a', pattern: 'metal' },
      mill: { top: '#ecc86c', side: '#b47840', under: '#7a4a30', trim: '#fbe8a8', pattern: 'sand' },
      loft: { top: '#d86a48', side: '#a04230', under: '#6a2a22', trim: '#fff0d0', pattern: 'wood' },
      canvas: { top: '#fff0d0', side: '#e8582a', under: '#a8422a', trim: '#e8582a', pattern: 'cloth' }
    },
    pieces: docked(pieces),
    flags: ['hoist'],
    switches: [sw('hoist', 'lever', 10, 16, -6.6, 'once')],
    volumes: [], lights: [],
    graph: 'a+b > c > top',
    gates: [gate('g1', 36.5, 12, 9, 0, ['a', 'b'], { w: 5.6 }), gate('g2', -1, 14, -11, 1.75, ['a', 'b'], { w: 3.7 })],
    start: [0, 8, 36], exit: [-26, 12, -20],
    portals: { in: { x: 0, y: 8, z: 38.2, yaw: PI }, out: { x: -27.4, y: 12, z: -20, yaw: PI / 2 } },
    sites: {
      a: site(-24, 8, 8, 16, 16), b: site(0, -4, 0, 14, 14), c: site(22, 16, -10, 16, 14), top: site(14, 26, -32, 9, 9),
      lm: site(14, 16, -19, 4, 4), hide: site(-11, -6, -19, 8, 8), npc: site(-3, 8, 32), s0: site(0, -4, -9.5), s1: site(-13.5, 8, -.6)
    },
    zones: [
      { x: 0, y: 8, z: 36, r: 5, yaw: -.16, pitch: .17, dist: 9 },
      { x: 0, y: 2, z: 0, r: 16.5, h: 6, yaw: 'path', pitch: .98, dist: 7.4 },
      { x: 0, y: -4, z: 0, r: 8, h: 1.4, pitch: .7, dist: 8.8 },
      { x: 22, y: 16, z: -11, r: 8, pitch: .46, dist: 8.8 }
    ],
    checkpoints: [[0, 8, 36], [-24, 8, 8], [0, -4, 2], [22, 16, -10], [-23, 12, -20], [24, 8, 18], [-11, -6, -19], [14, 26, -32]],
    secrets: [[14, 26, -39.2], [5.6, 21, -23], [-13.6, -6, -21.6], [29, 16, -4.5]],
    chests: [[-18, 8, 1.6], [19, 8, 22.6], [-9, -6, -17], [-26.5, 12, -16.5]],
    find: { id: 'farm_stone', name: 'The Sleeping Stone', at: [28.6, 8, 19.6], r: 2, v: 'CARRY', p: { at: spot(19, 8, 14), to: spot(28.6, 8, 19.6) } },
    mechanic: { id: 'sail_wheel', family: 'orbit sweep' },
    props: ['scarecrow', 'hay bales', 'seed barrels', 'pumpkin patch', 'carrot placards', 'bucket hoist', 'canvas windmill', 'red barn'],
    art
  });
})();

/* ================================================================================================
   20. THE SINGING SHAFT: a closed cavern of chambers and winding passages cut into one mass of rock,
   from the lip down to the blue pool, then an echo ride back up
   ================================================================================================ */
const river_caves = (() => {
  // the echo bells (each with its cluster of crystals)
  const BELLS = [[-3, 16, 33], [33.6, 8, 8], [-12.4, -4, -20], [19.4, 2, -24]];
  // THE CAVERN: chambers and winding passages cut into one mass of rock
  const G = landGrid(-18);
  G.set({ box: [-36, 25, -24, 35] }, 24, 'lip');                               // S shaft lip
  G.set({ box: [-6, 19, 10, 33] }, 16, 'violet');                              // A upper grotto
  G.set({ box: [21, -9, 35, 9] }, 8, 'rose');                                  // B horn gallery
  G.set({ box: [-14, -28, 6, -12] }, -4, 'blue');                              // C song pool
  G.set({ box: [-33, -17, -23, -7] }, 6, 'teal');                              // T eel shelf
  G.set({ box: [29, 25, 39, 35] }, 24, 'lip');                                 // X high crack
  G.trail([[-24, 24, 30], [-14, 21, 30], [-14, 21, 40], [1, 18, 40], [1, 16, 33]], 4, 'rock');              // S-A
  G.trail([[9, 16, 23], [22, 12, 23], [22, 8, 8]], 4, 'rock');                                                  // A-B
  G.trail([[29, 8, -8], [29, 7, -13], [16, 3.5, -13], [16, 2, -21], [25, 2, -21], [25, 2, -23]], 4, 'rock');        // B-D
  G.trail([[18, 2, -31.7], [12, 2, -31.7], [12, -4, -13], [5, -4, -13]], 4, 'rock');                             // D-C
  G.trail([[-6, 16, 19], [-30, 11, 19], [-30, 8.5, 4], [-36, 8.5, 4], [-36, 6, -8], [-30, 6, -10]], 4, 'rock');                    // A-T
  G.trail([[-25, 6, -15], [-25, 1, -33], [-9, -4, -33], [-9, -4, -27]], 4, 'rock');                             // T-C
  G.trail([[-10, -4, -13], [-10, -4, -11], [-10, -8, 8], [-16, -8, 8]], 4, 'rock');                             // C-H
  G.trail([[8, 16, 31], [8, 16, 37], [23, 20, 37], [23, 20, 40], [38, 24, 40], [38, 24, 33]], 4, 'rock');                     // A-X
  G.trail([[-31, 6, -12], [-40, 6, -12], [-40, 6, 9]], 4, 'rock');                                              // T to the dripstone
  G.cut({ box: [17, -34, 31, -22] }); G.cut({ box: [-24.5, 2.5, -15.5, 12.5] });                                 // D and H bring their own floors
  // the rock round it all: high behind a floor, low where it stands between a floor and the eye
  const roomY = (x, z) => x > 17 && x < 31 && z > -34 && z < -22 ? 2 : x > -24.5 && x < -15.5 && z > 2.9 && z < 12.5 ? -8 : null;
  const floorAt = (x, z) => G.y(x, z) ?? roomY(x, z);
  const LOW = [[-45, 9, -32.5, 25.5, -2], [35, -8, 45, 8, -6], [-25, -44, 14, -36, -10], [-24, -36, -13, -27, -10], [-8, -34, 0, -28, -8], [31, -31, 43, -25, -4], [-28, 6, -24, 10, -12], [10, 17.5, 33, 22.5, 12], [-25, -8, -21, 3.5, 2], [-9, -16, -3, -11, -6], [-26, 22, -18, 26, 12]];
  const R = landGrid(-18);
  R.shape((x, z) => {
    if (Math.hypot(x, z) > 46.5 || floorAt(x, z) !== null) return;
    let need = -99, want = -99, cap = 99;
    for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) {
      const y = floorAt(x + dx, z + dz), d = Math.hypot(dx, dz);
      if (y === null || d > 7) continue;
      if (d < 1.5) need = Math.max(need, y + 1.3);
      if (d <= 5) want = Math.max(want, y + 4 + hsh(Math.floor(x / 4), Math.floor(z / 4), 5) * 4);
      if (dz < 0 && Math.abs(dx) <= -dz + 1) cap = Math.min(cap, y + 1.4 - dz * .5);
    }
    let top = Math.max(need, Math.min(cap, want > -99 ? want : -11 + hsh(Math.floor(x / 6), Math.floor(z / 6), 9) * 6));
    top = Math.ceil(top / 2) * 2;
    for (const [x0, z0, x1, z1, m] of LOW) if (x > x0 && x < x1 && z > z0 && z < z1) top = Math.min(top, m);
    return [top, 'rock'];
  });
  const ROCKS = R.pieces();
  const pieces = [
    ...G.pieces(),
    ...ROCKS.map(p => ({ k: 'block', hide: true, x: p.x, z: p.z, w: p.w, d: p.d, y0: p.y - p.thick, y1: p.y })),
    ...BELLS.flatMap(([x, y, z]) => [hid(x - 1.25, y, z - .3, .4, 1.6, .4), hid(x + 1.25, y, z - .3, .4, 1.3, .4), hid(x, y, z - .8, .4, 2.2, .4)]),
    hid(18.6, 2, -23.6, 1.3, 2.2, 1.3), hid(29.6, 2, -23.4, 1.3, 2.2, 1.3), hid(22.4, 2, -32.8, 1.3, 2.2, 1.3), hid(29.6, 2, -32.6, 1.3, 2.2, 1.3),
    room(-20, -8, 8, 9, 9, { walls: 'esw', skin: 'newt', doors: [door('w', 0, 2.6), door('e', 0, 3.4)] }),       // H newt hollow
    deck(-26.2, -8, 8, 3.8, 3.4, { skin: 'newt', thick: .5 }),                  // the newts' back step
    room(24, 2, -28, 14, 12, { skin: 'crystal', roof: 'cave', h: 5, doors: [door('s', 1, 3.6), door('w', -3.7, 3.6), door('e', 0, 3)] }),   // D crystal room
    deck(34, 2, -28, 6.4, 3, { skin: 'crystal', thick: .5 }), deck(39, 2, -28, 4, 4.4, { skin: 'crystal' }),    // the unlit ledge
    deck(-23, 6, -2.1, 4, 10.6, { skin: 'teal', thick: .6 }),                   // the rock tongue over the hollow
    ladder(-22.3, 3.3, -8, 6, 0, { style: 'vine' }),                            // H-T
    helix(-39, 16, 4, 6, 24, PI, PI * 7, { skin: 'drip', look: 'stone', skipDock: 'both' }),
    path([[-40, 6, 8], [-39, 6, 12]], { skin: 'rock' }),
    path([[-39, 24, 20], [-36.6, 24, 24.4], [-34, 24, 27]], { skin: 'rock' }),
    deck(-39, 6, 11.6, 3, 1.6, { skin: 'rock', thick: .35 }), deck(-39, 24, 20.4, 3, 1.6, { skin: 'drip', thick: .35 }),
    zip([-25.2, 24, 33.6], [-18.4, -8, 9.6]),                                   // S-H slide
    zip([30.4, 24, 26], [30, 8, 7.4], { shortcut: true, when: { flag: 'line' } }),        // X-B
    lift(-6, -3.96, -13.2, 2.6, 2.4, [-19, 27.96, 37.4], { skin: 'echo', speed: 9, shortcut: true, when: { flag: 'echo_lift' } }),   // C-S echo lift
    deck(-4, -4, -30, 4.6, 4.8, { skin: 'blue', thick: .5 }),                   // behind the choir
    deck(19, 16, 20, 18.4, 3, { skin: 'rock', thick: .5 }), deck(30.5, 16, 20, 5, 5, { skin: 'violet', thick: .8 }),   // the rock arch and its lookout
    // the two moss bridges over the chasm: only one holds at a time (quest switch)
    deck(36.4, 8, 3.2, 3.2, 3, { id: 'q_swapA', skin: 'moss', thick: .35 }),
    deck(36.4, 8, -2, 3.2, 3, { id: 'q_swapB', skin: 'moss', thick: .35, on: false }),
    deck(39.6, 8, .6, 3.4, 8.6, { skin: 'moss', thick: .5 }),
    // props you can bump into
    hid(34.3, 8, -7.8, 1.4, 2.6, 1.6), hid(34.7, 8, -3.6, .7, 1.6, 1.2),       // stone horns
    hid(9.2, 16, 32.2, 1.4, 2.2, 1.4),                                          // the ear trumpet shrine
    hid(-35.2, 24, 34.3, 1.2, 2.4, 1.2), hid(30.4, 24, 34, 1.4, 2.4, 1.4),
    hid(22.8, 8, -8, 1.4, 2.4, 1.2)
  ];

  function art(a) {
    const ROCK = ['#2c4058', '#35506a', '#26344c', '#3f5a74', '#2a3048'];
    const WARM = ['#8a5a62', '#70485a', '#9a6a64'];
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
    // the shaft walls: ringed rock all round, open above
    farOff(a, false, f => {
      for (let i = 0; i < 46; i++) {
        const t = i / 46 * TAU, x = Math.sin(t) * 58, z = Math.cos(t) * 58;
        for (let k = 0; k < 5; k++) f.box(x + a.rr(-1.6, 1.6), -12 + k * 10 + a.rr(-2, 2), z + a.rr(-1.6, 1.6), a.rr(6, 8.6), 10.6, a.rr(4, 6), ROCK[(k + i) % 5], k % 2 ? 'stone' : 'crack', 0, t + a.rr(-.25, .25), 0);
      }
    });
    farOff(a, true, f => { for (let i = 0; i < 46; i += 3) { const t = i / 46 * TAU; crystals(Math.sin(t) * 54.4, -2 + (i % 4) * 8, Math.cos(t) * 54.4, 1.2, i % 2 ? '#3ac8e8' : '#b86ae8', '#e8f8ff', 4, f); } });
    // glowing veins that run up the shaft
    farOff(a, true, f => { for (let i = 0; i < 30; i++) {
      const t = i / 30 * TAU + .07, col = ['#48d8f0', '#c878f0', '#48e0b0', '#ff8ad0'][i % 4];
      let y = -12 + (i % 5) * 4, w = t;
      for (let k = 0; k < 9; k++) { const x = Math.sin(w) * 53.6, z = Math.cos(w) * 53.6; f.glow(x, y, z, .34, 2.6, .34, col, a.rr(-.2, .2), w, a.rr(-.5, .5)); y += 2.3; w += a.rr(-.022, .022); }
    } });
    // the rock mass itself, in bands, with a lighter lip on every shelf
    ROCKS.forEach((p, i) => {
      const y0 = p.y - p.thick, c = ROCK[(Math.floor(p.y / 2) + 50) % 5];
      a.box(p.x, (y0 + p.y) / 2, p.z, p.w, p.y - y0, p.d, c, i % 3 ? 'stone' : 'crack');
      a.box(p.x, p.y + .06, p.z, p.w - .16, .12, p.d - .16, ['#3a5276', '#425a7c', '#34486a'][i % 3], 'stone');
    });
    // the arch stands on a crystal pillar; on its lookout an old listener's stool and a glowing cluster
    needle(a, 30.5, 20, -16, 15.2, 2.4, ['#4a6a8a', '#3a5678', '#5a7a9a'], 'crack');
    crystals(32.2, 16, 21.6, .5, '#ff8ad0', '#ffffff', 4);
    a.box(31.4, 16.25, 18.8, .8, .5, .8, '#8a5a4a', 'wood', 0, .4, 0); a.box(29.6, 16.3, 21.8, .3, .6, .3, '#c89a4a', 'metal', .5, .3, 0);
    for (let k = 0; k < 7; k++) a.glow(12 + k * 2.7, 15.3, 20 + (k % 2 ? 1.2 : -1.2), .16, .5, .16, k % 2 ? '#8ae8ff' : '#c878f0', 0, k, 0);
    // teeth of rock on the high walls, crystals and glow fungus breaking out of them
    ROCKS.forEach((p, i) => {
      if (i % 3 || p.y < -6 || p.w * p.d < 3) return;
      const x = p.x + (hsh(i, 1) - .5) * (p.w - .8), z = p.z + (hsh(i, 2) - .5) * (p.d - .8), h = .5 + hsh(i, 3) * 1.6;
      if (i % 9 === 0) crystals(x, p.y - .2, z, .26 + hsh(i, 4) * .3, ['#48d8f0', '#c878f0', '#48e0b0', '#ff8ad0'][(i / 9 | 0) % 4], '#f0fcff', 3);
      else if (i % 9 === 3) { a.box(x, p.y + h * .2, z, .2, h * .4, .2, '#c8d8e8'); a.glow(x, p.y + h * .45, z, .8, .2, .8, i % 2 ? '#8affc0' : '#ffb0e0', 0, i, 0); }
      else { a.box(x, p.y + h / 2, z, .8, h, .8, ROCK[i % 5], 'stone', 0, i, 0); a.box(x, p.y + h + .25, z, .4, .6, .4, ROCK[(i + 1) % 5], 'stone', 0, i + .8, 0); }
    });
    needle(a, -39, 16, 4, 27, 1.7, ['#4a6a8a', '#3a5678', '#5a7a9a'], 'crack');   // the dripstone column the spiral winds round
    for (let i = 0; i < 16; i++) { const t = i * 1.7, y = 8 + i * 1.05; a.glow(-39 + Math.sin(t) * 1.75, y, 16 + Math.cos(t) * 1.75, .2, .5, .2, i % 2 ? '#8ae8ff' : '#ff9ae0', 0, t, .3); }

    // the pool choir: crystals taller than houses, in a great half ring behind the song pool
    const choir = [[-31, -27, 3.4, '#38b8e8'], [-20, -40.5, 4.2, '#8a7af0'], [-14, -42, 3.6, '#48e0d0'], [-6, -41.5, 4.8, '#4aa0ff'], [3, -41, 5.2, '#c878f0'], [10, -39.5, 3.2, '#48d8f0'], [17, -40, 2.6, '#ff8ad0'], [-28, -39, 3, '#ffd27a']];
    choir.forEach(([x, z, s, col], i) => { crystals(x, -12 + (i % 3), z, s, col, '#f0fcff', 6); });
    // each singer has a mouth that opens
    const mouths = a.group(0, 0, 0, (b) => {
      for (const [x, z, s] of [[-20, -40.5, 4.2], [-6, -41.5, 4.8], [3, -41, 5.2], [-14, -42, 3.6]]) { const y = -12 + s * 2.4, f = z + s * .42 + .1; b.box(x - .55, y + .7, f, .4, .2, .1, '#12203c'); b.box(x + .55, y + .7, f, .4, .2, .1, '#12203c'); b.box(x, y - .25, f, .8, .8, .1, '#12203c'); }
    });
    a.anim((dt, t) => { mouths.position.y = Math.max(0, Math.sin(t * 2.2)) * .18; });
    // the falling river
    for (let i = 0; i < 7; i++) a.glow(-28 + i * .7, 14 + (i % 3) * 1.4, -41 - (i % 2) * .3, .62, 54, .2, i % 2 ? '#5ac8f0' : '#a8e8ff');
    const fall = a.group(-26, 0, -40.6, (b, l) => { for (let i = 0; i < 34; i++) l.box((i * 7 % 11) * .45 - 2.4, i * 1.6 - 14, .1 * (i % 3), .2, 1.1, .1, '#e8fcff'); });
    a.anim((dt, t) => { fall.position.y = 12 - (t * 9) % 6.4; });
    for (let i = 0; i < 16; i++) a.glow(-26 + a.rr(-3.4, 3.4), -4.6, -39 + a.rr(-1.5, 2.5), a.rr(.5, 1.4), .3, a.rr(.5, 1.2), '#e8fcff', 0, i, 0);
    a.smoke(-26, -4.2, -39, ['#bfeaff', '#e8fcff'], 2);

    // the floor stones of the pool, ringed with ripples that never move
    for (let k = 0; k < 30; k++) { const t = k / 30 * TAU; paint(a, -4 + Math.sin(t) * 7.2, -4, -20 + Math.cos(t) * 7.2, 1, .14, '#8ae8ff', t); }
    for (let k = 0; k < 18; k++) { const t = k / 18 * TAU; paint(a, -4 + Math.sin(t) * 4, -4, -20 + Math.cos(t) * 4, .8, .12, '#5aa8d8', t); }
    // echo rings cut into the floors, like a sound still spreading
    for (const [x, y, z, col] of [[2, 16, 26, '#d8b0ff'], [28, 8, 0, '#ffc0d0'], [-30, 24, 30, '#ffd8a8'], [-28, 6, -12, '#a8ffe0'], [24, 2, -28, '#e8c8ff']]) {
      for (const [r, n] of [[1.2, 10], [2.7, 18], [4.3, 26]]) { if (r > 3 && x !== 2 && x !== 28) continue; for (let k = 0; k < n; k++) { const t = k / n * TAU; paint(a, x + Math.sin(t) * r, y, z + Math.cos(t) * r, TAU * r / n * .66, .12, col, t); } }
    }
    // lamp posts of crystal that light the walkways (matching the lamps)
    for (const [x, y, z] of LAMPS) { a.box(x, y - 1.15, z, .2, .8, .2, '#3a4a6a', 'metal'); a.box(x, y - .72, z, .5, .12, .5, '#8ac8e8', 'stone', 0, .785, 0); }
    // echo crystals round each bell
    for (const [x, y, z] of BELLS) {
      for (const [dx, dz, h, col] of [[-1.25, -.3, 1.7, '#ffd27a'], [1.25, -.3, 1.3, '#ff9ae0'], [0, -.8, 2.3, '#8affd8']]) { a.glow(x + dx, y + h / 2, z + dz, .26, h, .26, col, 0, dx, dx * -.14); a.box(x + dx, y + .1, z + dz, .5, .2, .5, '#243454', 'stone', 0, .6, 0); }
    }

    // upper grotto: moss cushions, hanging glow worms and the shrine of ear trumpets
    for (const [cx, cz] of [[-4.6, 20.6], [-4.8, 31.6], [8.4, 26], [4, 32], [-2, 24]]) for (let i = 0; i < 9; i++) { const t = i * 2.4; paint(a, cx + Math.sin(t) * i * .14, 16 + i * .001, cz + Math.cos(t) * i * .14, .46 - i * .02, .46 - i * .02, a.pick(['#5ab89a', '#6ac87a', '#4a9aa8']), t, 'leaf'); if (i % 4 === 1) a.glow(cx + Math.sin(t) * i * .17, 16.07, cz + Math.cos(t) * i * .17, .1, .1, .1, '#c8ffe8'); }
    a.box(9.2, 16.5, 32.2, 1.3, 1, 1.3, '#5a4a6a', 'stone'); a.box(9.2, 17.4, 32.2, .36, .9, .36, '#d8a848', 'metal', 0, 0, .3);
    for (let k = 0; k < 4; k++) { const t = k * 1.6; a.box(9.2 + Math.sin(t) * .42, 17.7 + k * .22, 32.2 + Math.cos(t) * .42, .3 + k * .1, .3 + k * .1, .3 + k * .1, '#e8c060', 'metal', .4, t, .4); }
    for (const [x, z] of [[7.6, 33.4], [10.8, 29], [-6.8, 33]]) { a.box(x, 16.1, z, .5, .2, .5, '#c89a4a', 'metal', 0, x, 0); a.box(x, 16.35, z, .26, .4, .26, '#c89a4a', 'metal', .5, x, 0); }
    for (let i = 0; i < 6; i++) crystals(-6 + i * 3, 14.6, 34.6, .5 + (i % 2) * .3, i % 2 ? '#c878f0' : '#48d8f0', '#ffffff', 3);
    // horn gallery: stone horns and the stalactite organ along the east wall
    for (const [x, z, s] of [[34.3, -7.8, 1], [34.7, -3.6, .7]]) {
      a.box(x, 8 + .6 * s, z, .7 * s, 1.2 * s, .9 * s, '#6a5a78', 'stone');
      for (let k = 0; k < 5; k++) a.box(x + k * .32 * s, 8 + 1.3 * s + k * .3 * s, z, (.36 + k * .2) * s, (.36 + k * .2) * s, (.36 + k * .2) * s, k === 4 ? '#f0d8b0' : '#b8a098', 'bone', 0, 0, -.75);
      a.glow(x + 1.6 * s, 8 + 3.1 * s, z, .1, .5 * s, .5 * s, '#2a1a30', 0, 0, -.75);
    }
    for (let i = 0; i < 13; i++) {
      const z = -6 + i * 1.05, h = 3 + Math.sin(i * .9) * 2 + 2;
      if (z > -1 && z < 5.4) continue;
      a.box(35.6, 7 + h / 2, z, .6, h, .6, i % 2 ? '#8a6a8a' : '#a88aa0', 'bone', 0, .785, 0); a.glow(35.25, 8.6, z, .1, .8, .28, i % 3 ? '#ffd27a' : '#ff9ae0');
      a.box(35.6, 7.2 + h, z, .42, .5, .42, '#c8a8c0', 'bone', 0, .2, 0);
    }
    for (let i = 0; i < 18; i++) paint(a, a.rr(21.6, 34.4), 8, a.rr(-8.4, 8.4), a.rr(.5, 1.3), a.rr(.4, 1), a.pick(['#a87080', '#8a5a78', '#b88a80']), a.rr(0, 3), 'stone');
    a.box(22.8, 9.2, -8, .9, 2.4, .7, WARM[0], 'stone'); a.box(22.8, 10.6, -8, 1.3, .5, .9, WARM[2], 'stone');
    // eel shelf: kelp-pale streamers and the eel itself asleep in a loop under the pool
    for (let i = 0; i < 5; i++) a.box(-33.6, 6.6 + i * .2, -16 + i * 2, .2, 2.2 + i % 2, .2, '#5ad8a8', 'leaf', 0, 0, .2);
    const eel = a.group(-19, -5.2, -26, (b, l) => { for (let i = 0; i < 22; i++) { const t = i / 22 * PI * 1.5; b.box(Math.sin(t) * 4.4, Math.sin(i * .8) * .25, -Math.cos(t) * 3.4, 1.15 - i * .035, .7 - i * .018, 1.15 - i * .035, i % 3 ? '#4a7a6a' : '#6aa888', 'scale', 0, t, 0); if (i % 4 === 1) l.box(Math.sin(t) * 4.4, .5, -Math.cos(t) * 3.4, .26, .1, .26, '#b8ffd8'); } l.box(.3, .3, -3.6, .26, .26, .26, '#fff27a'); l.box(-.3, .3, -3.6, .26, .26, .26, '#fff27a'); });
    a.anim((dt, t) => { eel.position.y = -5 + Math.sin(t * .9) * .3; eel.rotation.y = Math.sin(t * .35) * .35; });
    // newt hollow: eggs, tiny stools, a warm glow
    for (let i = 0; i < 9; i++) a.glow(-23.4 + a.rr(-.5, .9), -7.85, 11 + a.rr(-.6, .7), .24, .3, .24, '#a8ffe0', 0, i, 0);
    for (let k = 0; k < 22; k++) { const t = k / 22 * TAU; paint(a, -20 + Math.sin(t) * 2.6, -8, 8 + Math.cos(t) * 2.6, .5, .14, '#c8ffb0', t); }
    for (const [x, z] of [[-24, 4], [-24, 12], [-16.2, 4], [-16.2, 12]]) { a.box(x, -7.7, z, .16, .6, .16, '#d8e8c0'); a.glow(x, -7.34, z, .56, .18, .56, '#8affc0', 0, x, 0); }
    for (const [x, z] of [[-17, 11.2], [-18.6, 11.6], [-26.8, 9]]) { a.box(x, -7.88, z, .32, .24, .32, '#8a5a4a', 'wood', 0, x, 0); a.box(x, -7.72, z, .48, .08, .48, '#e8a878', 'cloth', 0, x, 0); }
    for (let i = 0; i < 8; i++) a.box(-23.8 + i * 1.1, -3.6, 12.2, .12, .9 + (i % 3) * .3, .12, '#4aa878', 'leaf', 0, 0, a.rr(-.3, .3));
    // glow beads climbing the edge of the dripstone corkscrew
    for (let i = 0; i <= 60; i++) { const t = PI + i / 60 * PI * 7, y = 6 + 18 * i / 60; a.glow(-39 + Math.sin(t) * 5.72, y - .25, 16 + Math.cos(t) * 5.72, .18, .26, .18, ['#8affd8', '#8ae8ff', '#e0b0ff', '#ffb0e0'][i % 4], 0, t, 0); }
    // crystal room: clusters in the corners, a chandelier of quartz
    for (const [x, z, c] of [[18.6, -23.6, '#c878f0'], [29.6, -23.4, '#48d8f0'], [22.4, -32.8, '#48d8f0'], [29.6, -32.6, '#ff8ad0']]) crystals(x, 2, z, .55, c, '#ffffff', 4);
    for (let i = 0; i < 7; i++) a.glow(24 + Math.sin(i * .9) * 1.3, 6.3 - (i % 2) * .4, -28 + Math.cos(i * .9) * 1.3, .22, .9, .22, i % 2 ? '#e8c8ff' : '#c8f8ff', 0, i, 0);
    crystals(39.6, 2, -30.6, .42, '#ffd27a', '#ffffff', 3);
    // the lip and the high crack: warm last daylight
    for (let i = 1; i < 9; i++) { a.box(-37.8 - (i % 2) * .6, 24.4 + i % 3 * .5, 24.6 + i * 1.2, 1.4, 1.8 + (i % 3), 1.2, WARM[i % 3], 'stone', 0, i * .4, 0); }
    for (let i = 0; i < 8; i++) a.box(-35.6 + i * 1.5, 23.8, 36.2, 1.5, 1.6 + (i % 2), 1.4, WARM[(i + 1) % 3], 'stone', 0, i * .5, 0);
    for (const s of [-1, 1]) { a.box(40.8, 27.5, 30 + s * 3.8, 3, 9, 2.6, WARM[0], 'stone', 0, 0, s * .06); a.box(41.2, 33.4, 30 + s * 1.9, 3, 5, 2.4, WARM[2], 'stone', s * .5, 0, 0); }
    a.glow(43.4, 28, 30, .4, 8, 4.2, '#ffd8a0');
    a.box(-35.2, 25.2, 34.3, .9, 2.4, .9, '#5a4a6a', 'stone'); a.glow(-35.2, 26.8, 34.3, .5, .7, .5, '#ffd27a', 0, .7, 0);
    a.box(30.4, 25.2, 34, .9, 2.4, .9, '#5a4a6a', 'stone'); a.glow(30.4, 26.8, 34, .5, .7, .5, '#ffd27a', 0, .7, 0);
    // glow worm stars high over the shaft, and stalactites away from the ways
    for (let i = 0; i < 130; i++) a.glow(a.rr(-44, 44), a.rr(36, 54), a.rr(-44, 44), .22, a.rr(.2, .8), .22, a.pick(['#a8fff0', '#a8d0ff', '#ffc8f0']));
    for (const [x, z, y, h] of [[-12, 4, 30, 12], [8, -4, 34, 15], [-30, -34, 30, 14], [42, 16, 34, 13], [14, 8, 36, 10], [-10, 40, 36, 12], [32, -42, 26, 12], [-42, -26, 30, 14]]) {
      for (let k = 0; k < 4; k++) a.box(x, y - k * h / 4, z, 3.2 - k * .7, h / 4 + .1, 3.2 - k * .7, ROCK[k], 'stone', 0, k * .7, 0);
      a.glow(x, y - h + h / 8 - .3, z, .34, .7, .34, '#8ae8ff', 0, .7, 0);
      a.drip(x, y - h - .6, z, '#8ad8ff');
    }
    a.sparkle(-4, 0, -22, 10, ['#8ae8ff', '#ff9ae0', '#ffffff'], 3.5, .25);
    a.sparkle(2, 19, 26, 8, ['#a8fff0', '#ffc8f0'], 1.2, .2);
  }
  // the standing lamps (also in `lights`) and the echo bells
  const LAMPS = [[-35.4, 26.2, 34.4], [-25.6, 26.2, 34.4], [-5.4, 18.2, 32.4], [9.4, 18.2, 19.6], [21.6, 10.2, 7.4], [21.6, 10.2, -5], [-13.4, -1.8, -27.4], [5.4, -1.8, -12.6], [-32.4, 8.2, -16.4], [38.4, 26.2, 34.4], [-16.2, -5.8, 12], [-38.6, 8.4, -4], [-14, 12.4, 2], [12, 4.4, -31], [-17, 26.4, 37], [25, 22.4, 37], [17, 14.4, 12]];
  const lit = (at, r, o) => ({ at, r, ...o });
  const lights = [
    ...LAMPS.map(q => lit(q, 7.5)),
    lit([-12, 23, 37], 8), lit([17, 18, 18], 8), lit([22, 9, -13], 7), lit([12, 2, -24], 7), lit([-4, -1, -20], 11), lit([-30, 13, 6], 7), lit([-20, -1, -12], 7), lit([-39, 13, 16], 8), lit([-39, 22, 16], 8),
    // what a struck bell shows, for a few seconds
    lit([2, 20, 26], 17, { flag: 'echo_a' }), lit([-18, 15, 14], 16, { flag: 'echo_a' }), lit([-28, 9, -2], 14, { flag: 'echo_a' }),
    lit([28, 12, 0], 17, { flag: 'echo_b' }), lit([20, 14, 18], 14, { flag: 'echo_b' }), lit([31, 6, -16], 13, { flag: 'echo_b' }),
    lit([-4, 1, -20], 20, { flag: 'echo_c' }), lit([-24, 3, -20], 15, { flag: 'echo_c' }), lit([-18, -3, -2], 14, { flag: 'echo_c' }),
    lit([24, 6, -28], 16, { flag: 'echo_d' }), lit([37, 5, -28], 9, { flag: 'echo_d' }), lit([10, 3, -32], 13, { flag: 'echo_d' }),
    // newt lamps: the first goblin to touch one carries it
    lit([-22, -6.4, 9], 9, { carry: true }), lit([4, 17.6, 30], 9, { carry: true }), lit([31, 9.6, 3], 9, { carry: true })
  ];

  return finish({
    id: 'river_caves', name: 'The Singing Shaft', line: 'The river goes down. So do you.', cast: 'jelly',
    theme: { sky: ['#02030c', '#10324e'], fog: [44, 130], sun: '#a8e0ff', light: [.66, .68, .86], air: ['#8affff', '#ff8ad8'], abyss: { type: 'water', colors: ['#04182a', '#0a3450', '#6af0ff'] } },
    floorY: -16,
    palette: { top: '#6a8aa4', side: '#34465e', under: '#1e2a40', trim: '#9ad8f8', pattern: 'stone' },
    skins: {
      lip: { top: '#c49a88', side: '#7a5258', under: '#3a2834', trim: '#ffd8a8', pattern: 'stone' },
      violet: { top: '#8a7ab8', side: '#4c4474', under: '#262244', trim: '#e0b8ff', pattern: 'stone' },
      rose: { top: '#b47c94', side: '#6a4260', under: '#32203a', trim: '#ffc8d8', pattern: 'stone' },
      blue: { top: '#5a8ac8', side: '#2a4a80', under: '#182a50', trim: '#8af0ff', pattern: 'stone' },
      teal: { top: '#5a9a94', side: '#2e5a62', under: '#1a3440', trim: '#a8ffe0', pattern: 'stone' },
      newt: { top: '#7a9a6a', side: '#44604c', under: '#22342c', trim: '#c8ffb0', pattern: 'stone' },
      crystal: { top: '#a488c8', side: '#5a4a88', under: '#2a2450', trim: '#f0d0ff', wall: '#54467e', pattern: 'stone' },
      rock: { top: '#7490a8', side: '#3c5470', under: '#222e46', trim: '#b8e8f8', pattern: 'stone' },
      drip: { top: '#88a8c0', side: '#4a6488', under: '#2a3a58', trim: '#d8f8ff', pattern: 'crack' },
      echo: { top: '#8af0e0', side: '#3a7a90', under: '#1e4058', trim: '#ffffff', pattern: 'rune' },
      moss: { top: '#4a8a6a', side: '#2a5448', under: '#16302c', trim: '#a8ffb0', pattern: 'leaf' }
    },
    pieces: docked(pieces),
    flags: ['echo_a', 'echo_b', 'echo_c', 'echo_d', 'line', 'echo_lift'],
    switches: [
      ...BELLS.map((q, i) => sw('echo_' + 'abcd'[i], 'bell', q[0], q[1], q[2], 'timed', { secs: 9 })),
      sw('line', 'lever', 34, 8, 5.8, 'once'),                                  // drops the home line from the high crack
      sw('echo_lift', 'crank', -2.4, -4, -13, 'once')                           // wakes the echo lift from the bottom
    ],
    lights,
    volumes: [
      { k: 'water', id: 'pool', x: -5, z: -28, w: 38, d: 32, bed: -16, levels: [-4.75] },
      { k: 'dark', x: 0, y: -16, z: 0, w: 100, h: 56, d: 100, ambient: .54 }
    ],
    graph: 'a > b|c > top',
    gates: [
      gate('g1', 22, 11, 18, PI, ['a'], { w: 4.4 }),
      gate('g2', -25, 3, -26, PI, ['a'], { w: 4.4 }),
      gate('g3', -10, -6.1, -1, 0, ['a'], { w: 4.4 })
    ],
    start: [-31, 24, 31], exit: [35.6, 24, 30],
    portals: { in: { x: -35, y: 24, z: 31, yaw: PI / 2 }, out: { x: 37.6, y: 24, z: 30, yaw: -PI / 2 } },
    sites: {
      a: site(2, 16, 26, 16, 14), b: site(28, 8, 0, 14, 18), c: site(-4, -4, -20, 20, 16), top: site(-30, 24, 30, 12, 10),
      lm: site(-4, -4, -27, 4, 2), hide: site(-20, -8, 8, 9, 9), npc: site(-28, 24, 27), s0: site(-24.6, 24, 30.4), s1: site(-5.4, 16, 27)
    },
    zones: [
      { x: -30, y: 24, z: 30, r: 6.5, yaw: -.55, pitch: .54, dist: 8.8 },
      { x: -4, y: -4, z: -18, r: 9, pitch: .5, dist: 8.8 },
      { x: -39, y: 15, z: 16, r: 7.5, h: 10, yaw: 'path', pitch: .9, dist: 6.6 }
    ],
    checkpoints: [[-30, 24, 31], [2, 16, 26], [28, 8, 0], [-4, -4, -18], [-28, 6, -12], [-20, -8, 8], [24, 2, -28], [34, 24, 30]],
    secrets: [[-4, -4, -31.4], [39.6, 2, -28], [-27, -8, 8], [40, 8, .6]],
    chests: [[-33, 24, 34], [-3.6, 16, 21], [24, 8, 7.4], [20, 2, -32]],
    find: { id: 'cave_drawer', name: 'The Drawer That Hears Whispers', at: [-31, 6, -15], r: 2, v: 'HOLD', p: { at: spot(-31, 6, -15), pads: [spot(-31, 6, -15)], latch: true } },
    mechanic: { id: 'echo_light', family: 'darkness' },
    props: ['glow jelly jars', 'stone horns', 'stalactite organ', 'moss cushions', 'brass ear trumpets', 'crystal choir', 'sleeping eel'],
    art
  });
})();

/* ================================================================================================
   30. THE CARD CITADEL: the card table is the ground, with squared-up decks as hills, card storeys above
   and a room torn open under the felt
   ================================================================================================ */
const game_cards = (() => {
  const fold = o => ({ crumble: { after: 1.5, warn: .7, back: 4 }, ...o });
  // tents of two cards and stakes of chips standing about the felt
  const TENTS = [[-27, -1, .4, 1], [-4, -22, 1.2, 0], [20, 27.5, -.5, 3], [-33, 31, 1.7, 2], [33, -29, .3, 1]], STAKES = [[8, -30, '#3a6ac8', 5], [-10, 28, '#d8303a', 4], [36, -18, '#3a9a5a', 4], [-26, 30, '#2c2450', 3]];
  // THE TABLE is the ground: green felt, with two great stacks standing on it and a room torn open beneath
  const G = landGrid(-14);
  G.set((x, z) => Math.abs(x) < 41 && z > -39 && z < 42 && Math.abs(x) + Math.abs(z - 1) < 70, 0, 'felt');
  G.set({ box: [-33, -18, -14, 26] }, 4, 'face');                               // A a squared-up deck the size of a hill
  G.set({ box: [14, -34, 40, -4] }, 8, 'back');                                // J the taller decks of the back row
  G.set({ box: [20, -19, 28, -13] }, 0, 'felt'); G.set({ box: [14, -18, 28, -14] }, 0, 'felt');   // the gap the loose cards cover
  G.set({ box: [14, 7, 30, 21] }, 12, 'noir');                                 // B the tall black deck
  G.trail([[-6, 0, 37], [-22, 0, 37], [-22, 4, 22]], 4, 'lean');               // S-A
  G.trail([[8, 0, 36], [37, 0, 30], [37, 8, -6]], 4, 'lean2');                 // S-J, the long ramp of cards
  G.trail([[22, 8, -5], [22, 12, 8]], 4, 'lean2');                             // J-B
  G.trail([[-13, 0, -13], [2, -5, -13], [2, -5, 1.5]], 3.4, 'under');          // the tear in the felt, down to H
  G.hollow([-3, 1, 7, 11], -5, 4);                                             // H
  G.cut({ box: [4, 3, 6, 5] });                                                // the ladder's hole
  const pieces = [
    ...G.pieces(),
    deck(-20, 20, -16, 16, 16, { skin: 'crown' }),                              // C crown storey
    deck(4, 28, -28, 10, 10, { skin: 'ace' }),                                  // T ace peak
    room(0, -5, 6, 10, 10, { walls: 'wsn', skin: 'under', doors: [door('n', 2, 3.2), door('s', 0, 2.6)] }),     // H under the felt
    deck(2, -5, -.2, 3.4, 2.6, { skin: 'under', thick: .4 }),
    // the chip pillars that hold the upper storeys stand on the table
    ...[[-24, -20], [-16, -12], [4, -28], [-34, -30]].map(([x, z]) => hid(x, 0, z, 2.6, 3.4, 2.6)),
    // J jack gallery: a rim of cards round four that will not stay standing
    deck(24, 8, -21, 14, 4, { skin: 'face' }), deck(24, 8, -11, 14, 4, { skin: 'face' }),
    deck(19, 8, -16, 4, 6, { skin: 'face' }), deck(29, 8, -16, 4, 6, { skin: 'face' }),
    deck(22.5, 8, -17.5, 3, 3, fold({ skin: 'back', thick: .25 })), deck(25.5, 8, -17.5, 3, 3, fold({ skin: 'noir', thick: .25 })),
    deck(22.5, 8, -14.5, 3, 3, fold({ skin: 'noir', thick: .25 })), deck(25.5, 8, -14.5, 3, 3, fold({ skin: 'back', thick: .25 })),
    deck(-34, 16, -30, 10, 10, { skin: 'back' }),                               // X discard chute
    // A-B: the joker bridge, with a card in the middle that folds
    bridge([-14.2, 4, 12.4], [-1.4, 8, 19.2], { skin: 'joker', sag: .3 }),
    deck(0, 8, 19.6, 3.4, 3.4, fold({ skin: 'joker', thick: .25 })),
    bridge([1.4, 8, 19.2], [14.2, 12, 12.6], { skin: 'joker', sag: .3 }),
    stairs([[-33, 4, 9], [-41, 9.5, 2], [-37, 15, -13], [-27.8, 20, -16]], { skin: 'lean', w: 2.8 }),     // A-C
    bridge([14.2, 12, 8], [2, 16, -3], { skin: 'back', sag: .3 }),               // B-C
    deck(.6, 16, -4.4, 3.6, 3.6, { skin: 'back', thick: .4 }),
    bridge([-.8, 16, -5.6], [-12.2, 20, -13], { skin: 'back', sag: .3 }),
    stairs([[14, 8, -20], [5, 12, -16], [-2, 16, -19.4], [-12.2, 20, -21]], { skin: 'lean2', w: 2.8 }),        // J-C
    stairs([[-14, 20, -23.8], [-9, 24, -34], [-.8, 28, -30]], { skin: 'lean', w: 2.6 }),                        // C-T
    // B-T: the card spiral
    path([[16, 12, 7.4], [12, 12, 1], [10, 12, -4]], { skin: 'noir' }),
    helix(10, -8.5, 4.5, 12, 28, 0, PI * 5, { skin: 'spiral', look: 'stone', skipDock: 'both' }),
    path([[10, 28, -13], [6.4, 28, -23.2]], { skin: 'ace' }),
    // H-J
    ladder(5.1, 4, -5, 8, -PI / 2),
    deck(7, 8, 4, 3.8, 3, { skin: 'under', thick: .4 }),
    path([[17.4, 8, -11], [12, 8, -2], [8, 8, 3.6]], { skin: 'under' }),
    // C-X
    deck(-30.2, 16, -23, 4, 7, { skin: 'back', thick: .4 }),
    ladder(-28.1, -21.4, 16, 20, -PI / 2),
    zip([-37.4, 16, -27], [-3.4, 0, 37.4], { shortcut: true }),                  // X-S
    zip([8.2, 28, -24], [29, 8, -11.6], { shortcut: true }),                     // T-J
    zip([15.6, 12, 19.6], [1.5, 0, 34], { shortcut: true }),                   // a string straight off the black deck
    zip([-13.4, 20, -9.4], [-4.6, 0, 37], { shortcut: true, speed: 14 }),        // the crown's kite string home
    // red suits or black: only one of these two cards is solid at a time (quest switch)
    deck(31.8, 12, 11, 3.8, 3, { id: 'q_swapA', skin: 'red', thick: .25 }),
    deck(31.8, 12, 17, 3.8, 3, { id: 'q_swapB', skin: 'noir', thick: .25, on: false }),
    deck(35.6, 12, 14, 4, 10, { skin: 'ace', thick: .5 }),
    // three loose cards out to the hat
    deck(-30, 20, -5.6, 3, 3, fold({ skin: 'back', thick: .25, open: true })),
    deck(-33.6, 20, -5.6, 3, 3, fold({ skin: 'noir', thick: .25, open: true })),
    deck(-24.8, 20, -5.6, 4, 5, { skin: 'back', thick: .4, open: true }),
    deck(4, 28, -34.6, 4, 3.4, { skin: 'ace', thick: .4 }),                      // behind the peak
    // props you can bump into
    ...TENTS.map(([x, z]) => hid(x, G.y(x, z) ?? 0, z, 3, 4.6, 3)), ...STAKES.map(([x, z, , n]) => hid(x, G.y(x, z) ?? 0, z, 2.2, n * .9, 2.2)),
    hid(-4.8, 0, 33.6, 1.4, 1.6, 1.4), hid(4.8, 0, 39, 1.4, 1.6, 1.4),
    hid(-28.8, 4, 19.8, 1.4, 2.4, 1.4), hid(28.8, 12, 19.8, 1.4, 2.4, 1.4), hid(28.8, 12, 8.4, 1.4, 1.6, 1.4),
    hid(-26.8, 20, -22.6, 1.4, 2.4, 1.4)
  ];

  function art(a) {
    const RED = '#d8303a', INK = '#2c2450', CREAM = '#fdf6e8';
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
      const flat = (dx, dy, dz, bw, bh, col, bd = .08, kind = 'plain') => { const p = at(dx, dy, dz); a.box(p[0], p[1], p[2], bw, bh, bd, col, kind, lean, turn, 0); };
      flat(0, h / 2, 0, w, h, face ? CREAM : '#b8303c', th);
      const f = th / 2 + .05;
      for (const s of [-1, 1]) { flat(s * (w / 2 - .22), h / 2, f, .2, h - .6, face ? (suit < 2 ? RED : INK) : '#ffe8b0'); flat(0, h / 2 + s * (h / 2 - .22), f + .004, w - .24, .2, face ? (suit < 2 ? RED : INK) : '#ffe8b0'); }
      if (face) {
        const mid = at(0, h / 2, f + .06); pip(mid[0], mid[1], mid[2], w * .36, suit, turn);
        for (const s of [-1, 1]) { const c = at(s * (w / 2 - w * .2), h / 2 + s * -(h / 2 - w * .24), f + .07); pip(c[0], c[1], c[2], w * .13, suit, turn); }
      } else for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) flat((i - 1) * w * .26, h * (.16 + j * .17), f + .03, .42, .42, (i + j) % 2 ? '#ffd86a' : '#ffe8b0', .06);
    };
    // a stack of striped betting chips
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
    // the table: a wooden rim round the felt, a rug far below, chalk rings, a fallen hand and stacks of stakes
    G.faces(f => { if (f.y !== 0 || f.lo > -13) return; const along_ = f.dj !== 0, mid = (f.len - 1) / 2, x = f.x + (along_ ? mid : 0) + f.di * .5, z = f.z + (along_ ? 0 : mid) + f.dj * .5; a.box(x, -.35, z, along_ ? f.len + .9 : 1.1, 1.2, along_ ? 1.1 : f.len + .9, '#8a4a2a', 'wood'); a.box(x, .3, z, along_ ? f.len + .9 : .7, .14, along_ ? .7 : f.len + .9, '#b06a38', 'wood'); });
    // the sides of the two great decks: a stripe for every few cards
    strata(a, G, ['#b8303c', '#fdf6e8', '#2c2450', '#fdf6e8'], { gap: 1.3, max: 9, kind: 'plain', knobs: 0 });
    a.box(0, -15.4, 0, 120, .6, 120, '#7a3a52', 'cloth');
    for (let k = 0; k < 40; k++) { const t = k / 40 * TAU; paint(a, Math.sin(t) * 16, 0, 14 + Math.cos(t) * 16, 2.4, .34, '#e8dca0', t); }
    for (let k = 0; k < 30; k++) { const t = k / 30 * TAU; paint(a, 4 + Math.sin(t) * 11, .002, -24 + Math.cos(t) * 11, 1.8, .26, '#e8dca0', t); }
    // cards lying where they were dealt
    const flat = (x, z, turn, suit) => { if (G.y(x, z) !== 0) return; a.box(x, .06, z, 3, .1, 4.4, CREAM, 'plain', 0, turn, 0); a.box(x, .13, z, 1.1, .05, 1.1, suit < 2 ? RED : INK, 'plain', 0, turn + .785, 0); };
    [[-8, 22, .3, 0], [-2, 13, -.4, 2], [8, 17, .9, 1], [-30, -8, .2, 3], [-8, -16, 1.3, 1], [10, -9, -.6, 2], [22, 34, .5, 0], [-32, 34, -.8, 1], [20, -33, .15, 3], [-12, -34, -1.1, 0], [33, -28, .7, 2]].forEach(q => flat(...q));
    // standing card tents and tall stakes: things to walk round
    for (const [x, z, turn, suit] of TENTS) { const y = G.y(x, z) ?? 0; card(x, y, z - 1.1, 3.4, 5.4, suit, turn, .34, true, .24); card(x, y, z + 1.1, 3.4, 5.4, (suit + 2) % 4, turn + PI, .34, true, .24); }
    for (const [x, z, c, n] of STAKES) { const y = G.y(x, z) ?? 0; chips(x, z, y, y + n * .9, 1.3, c); }
    // chip pillars that hold the storeys up
    for (const [x, z, y, c] of [[-24, -20, 19, '#3a9a5a'], [-16, -12, 19, RED], [4, -28, 27, '#d8a020'], [-34, -30, 15, INK], [22, -21, 7.1, '#3a6ac8'], [28, -11, 7.1, RED], ]) chips(x, z, -14.6, y - .4, x === 4 ? 2.2 : 1.7, c);

    // the two leaning wings: tents of cards rising outside the walks
    for (let i = 0; i < 3; i++) {
      const z = 24 - i * 17;
      card(-44, -14, z, 9, 15, i % 4, PI / 2, .26); card(-44, -.6, z - 3, 8, 13, (i + 1) % 4, PI / 2, -.26); card(-44, 12, z - 6, 7, 12, (i + 2) % 4, PI / 2, .24);
      a.box(-44, -.9, z - 2, 8, .3, 9, CREAM, 'plain', 0, 0, 0);
      card(44, -14, z - 6, 9, 15, (i + 1) % 4, -PI / 2, .26); card(44, -.6, z - 9, 8, 13, (i + 3) % 4, -PI / 2, -.26); card(44, 12, z - 12, 7, 12, i % 4, -PI / 2, .24);
      a.box(44, -.9, z - 8, 8, .3, 9, CREAM);
    }
    for (let i = 0; i < 4; i++) card(-22 + i * 9.5, -14, -46, 8.6, 14 + (i % 2) * 2, (i + 2) % 4, 0, i % 2 ? .2 : -.2);
    for (let i = 0; i < 3; i++) card(-19 + i * 9.5, 0, -47.6, 8, 13, i, 0, i % 2 ? -.2 : .2);

    // THE FOUR ACE PEAK: a tall pyramid of aces round the top storey, with a paper crown above it
    card(4, 11, -42, 11, 24, 3, 0, .2);
    card(-12, 11, -41, 9, 22, 1, .6, .26);
    card(17, 11, -36, 9, 22, 0, -.6, .26);
    card(4, 23, -46, 9, 20, 2, 0, .12);
    const CY = 42;
    for (let k = 0; k < 10; k++) {
      const t = k / 10 * TAU, x = 4 + Math.sin(t) * 4.6, z = -45 + Math.cos(t) * 4.6;
      a.box(x, CY, z, 3, 3.4, .3, '#ffd23a', 'cloth', 0, t, 0);
      a.box(x, CY + 2.8, z, 2, 2, .3, '#ffd23a', 'cloth', 0, t, .785);
      a.glow(x, CY + 4.5, z, .6, .6, .6, k % 2 ? '#ff6a7a' : '#8ae8ff', .7, t, .7);
      a.box(x, CY - .9, z + .001 * k, 3.05, .5, .42, RED, 'cloth', 0, t, 0);
    }
    for (const [x, c] of [[-1.5, '#ff5a6a'], [9.5, '#5ac8ff']]) { a.box(x, 29.6, -33.5, .3, 3.4, .3, '#d8a020', 'metal'); a.glow(x, 31.6, -33.5, .7, .7, .7, c, .7, .4, .7); }

    // inlaid suits on each storey floor
    const inlay = (x, y, z, s, suit) => {
      const col = suit < 2 ? RED : INK, put = (dx, dz, w, d, ry = 0, o = 0) => a.box(x + dx * s, y + .012 + o, z + dz * s, w * s, .02, d * s, col, 'plain', 0, ry, 0);
      if (suit === 0) { put(-.27, -.2, .56, .56, .785); put(.27, -.2, .56, .56, .785, .002); put(0, .1, .7, .7, .785, .004); }
      else if (suit === 1) put(0, 0, .84, .84, .785);
      else if (suit === 2) { put(0, -.38, .5, .5); put(-.34, .06, .5, .5, 0, .002); put(.34, .06, .5, .5, 0, .004); put(0, .44, .2, .5, 0, .006); }
      else { put(-.26, .1, .54, .54, .785); put(.26, .1, .54, .54, .785, .002); put(0, -.2, .66, .66, .785, .004); put(0, .55, .2, .5, 0, .006); }
    };
    inlay(-22, 4, 14, 4.6, 0); inlay(22, 12, 14, 4.6, 3); inlay(-20, 20, -16, 5.4, 1); inlay(4, 28, -28, 3.4, 3); inlay(0, 0, 36, 2.6, 2);
    for (const [x, y, z] of [[-28.4, 4, 8.6], [-15.6, 4, 19.4], [15.6, 12, 19.4], [-26.4, 20, -9.6], [-13.6, 20, -22.4], [29.4, 8, -21.6]]) inlay(x, y, z, 1.1, (x > 0 ? 3 : 0));
    // every storey is a card face: a ruled border and small suits in the corners
    for (const [x, y, z, w, d, suit] of [[-22, 4, 14, 16, 14, 0], [22, 12, 14, 16, 14, 3], [-20, 20, -16, 16, 16, 1], [4, 28, -28, 10, 10, 3]]) {
      const col = suit < 2 ? RED : INK;
      for (const s of [-1, 1]) { paint(a, x + s * (w / 2 - 1), y + .002, z, .2, d - 2, col); paint(a, x, y + .004, z + s * (d / 2 - 1), w - 2, .2, col); paint(a, x + s * (w / 2 - 1.45), y + .006, z, .08, d - 2.9, '#d8a020'); paint(a, x, y + .008, z + s * (d / 2 - 1.45), w - 2.9, .08, '#d8a020'); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) inlay(x + sx * (w / 2 - 2.3), y + .01, z + sz * (d / 2 - 2.3), 1, suit);
    }
    // little card fans along the edges (on blocks)
    for (const [x, y, z, turn] of [[-28.8, 4, 19.8, .5], [28.8, 12, 19.8, -.5], [-26.8, 20, -22.6, .5]]) {
      a.box(x, y + .35, z, 1.2, .7, 1.2, '#d8a020', 'metal', 0, turn, 0);
      for (let k = -2; k <= 2; k++) { const rz = k * -.3; a.box(x + Math.sin(-rz) * 1, y + .65 + Math.cos(rz), z - k * .03, .9, 1.7, .08, CREAM, 'plain', 0, turn, rz); pip(x + Math.sin(-rz) * 1.25, y + .65 + Math.cos(rz) * 1.3, z + .08 - k * .03, .34, (k + 2) % 4, turn); }
    }
    for (const [x, y, z] of [[-4.8, 0, 33.6], [4.8, 0, 39], [28.8, 12, 8.4]]) chips(x, z, y, y + 1.4, .65, x < 0 ? '#3a9a5a' : RED);
    // the shuffler wheel on the east side, forever riffling
    const wheel = a.group(39, 25, 1, (b) => {
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.box(0, Math.cos(t) * 5, Math.sin(t) * 5, .2, 3.2, 1.8, i % 2 ? '#fdf6e8' : '#b8303c', 'plain', t, 0, 0); b.box(.2, Math.cos(t) * 2.2, Math.sin(t) * 2.2, .3, 4.2, .24, '#d8a020', 'metal', t, 0, 0); }
      b.box(.3, 0, 0, .8, 1.6, 1.6, '#ffd86a', 'metal', .785, 0, 0);
    });
    a.anim((dt, t) => { wheel.rotation.x = t * .4; });
    a.box(40.4, 5, 1, 1.2, 40, 1.2, '#8a4a2a', 'wood');
    // the thrown top hat, stuck mid air beside the crown storey
    const hat = a.group(-37.4, 22.4, -6, (b) => { b.box(0, 0, 0, 3.6, .3, 3.6, '#1c1638', 'cloth'); b.box(0, 1.3, 0, 2.2, 2.6, 2.2, '#1c1638', 'cloth'); b.box(0, .55, 0, 2.34, .5, 2.34, '#d8303a', 'cloth'); b.box(0, 2.64, 0, 2.1, .1, 2.1, '#3a2c68', 'cloth'); });
    a.anim((dt, t) => { hat.position.y = 22.4 + Math.sin(t * 1.3) * .5; hat.rotation.z = .35 + Math.sin(t * .8) * .2; hat.rotation.y = t * .6; });
    // loose cards drifting in the atrium
    const flutter = [[-7, 16, 1], [8, 22, 14], [-3, 30, -10], [18, 24, -30]].map(([x, y, z], i) => [a.group(x, y, z, (b) => { b.box(0, 0, 0, 1.4, 2, .07, CREAM); b.box(0, 0, .06, .55, .55, .04, i % 2 ? '#2c2450' : '#d8303a', 'plain', 0, 0, .785); b.box(0, 0, -.06, 1.2, 1.8, .04, '#b8303c', 'cloth'); }), x, y, z]);
    a.anim((dt, t) => flutter.forEach(([g, x, y, z], i) => { g.position.set(x + Math.sin(t * .5 + i * 2) * 2, y + Math.sin(t * .9 + i) * 1.2, z + Math.cos(t * .4 + i) * 1.4); g.rotation.set(Math.sin(t + i) * .6, t * (.5 + i * .12), Math.cos(t * .7 + i) * .5); }));
    // under the felt: stray coins, a lost button and fluff
    for (let i = 0; i < 14; i++) paint(a, a.rr(-4, 4), -5, a.rr(2, 10), a.rr(.4, .9), a.rr(.4, .9), a.pick(['#e8b83a', '#e8b83a', '#8a8aa8', '#d8d0c0']), a.rr(0, 3));
    for (let i = 0; i < 9; i++) a.box(-4.9 + i * 1.22, -.55, 1.1, 1.18, .7, .22, '#2a7a5a', 'cloth');
    a.glow(-4.2, -2.4, 10.2, .34, .5, .34, '#ffd27a', 0, .7, 0);
    // bunting of paper suits strung high across the atrium
    for (const [p, q] of [[[-30, 16, 20], [-1, 19, 26]], [[1, 19, 26], [30, 23, 20]], [[-28, 33, -8], [-1, 40, -33]], [[9, 40, -33], [31, 22, -9]]]) {
      beam(a, p, q, .08, '#d8c090', 'cloth');
      for (let k = 1; k < 12; k++) { const u = k / 12; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - .5, p[2] + (q[2] - p[2]) * u, .6, .8, .08, [RED, CREAM, INK, '#ffd23a'][k % 4], 'cloth', 0, k, .785); }
    }
    a.sparkle(4, 30, -28, 6, ['#fff2a8', '#ffffff', '#ff9ab0'], 2.4, .2);
  }

  return finish({
    id: 'game_cards', name: 'The Card Citadel', line: 'Do not sneeze. Seriously.', cast: 'toybox',
    theme: { sky: ['#34388c', '#ffc4a4'], fog: [58, 170], sun: '#fff4e0', light: [.93, .88, .84], air: ['#ffb0a0', '#ffffff'], abyss: { type: 'cloud', colors: ['#c0708a', '#eca0a0', '#ffe2cc'] } },
    floorY: -16,
    palette: { top: '#f4ead8', side: '#c8b8a8', under: '#8a3a4a', trim: '#d8303a', pattern: 'plain' },
    skins: {
      felt: { top: '#3a9a6a', side: '#6a3a2a', under: '#4a2418', trim: '#4ab47c', pattern: 'cloth' },
      face: { top: '#f8e8cc', side: '#d8c8b4', under: '#b8303c', trim: '#d8303a', pattern: 'plain' },
      noir: { top: '#d0c8f4', side: '#b8b0cc', under: '#2c2450', trim: '#3a2c6a', pattern: 'plain' },
      crown: { top: '#f8dc98', side: '#d8b068', under: '#a8602a', trim: '#d8303a', pattern: 'plain' },
      ace: { top: '#ffffff', side: '#ffd86a', under: '#c89020', trim: '#ffc830', pattern: 'plain' },
      under: { top: '#8a6a7c', side: '#6a4a5c', under: '#38243a', trim: '#e8c478', wall: '#6a3a52', pattern: 'wood' },
      back: { top: '#c84a52', side: '#f0e4d0', under: '#f0e4d0', trim: '#ffe8b0', pattern: 'cloth' },
      joker: { top: '#8a5ac8', side: '#f0e4d0', under: '#3a2a6a', trim: '#ffd86a', pattern: 'cloth' },
      red: { top: '#e8505a', side: '#f8e8e0', under: '#8a2030', trim: '#ffffff', pattern: 'cloth' },
      lean: { top: '#f8e8d0', side: '#b8303c', under: '#8a2030', trim: '#c8303a', pattern: 'plain' },
      lean2: { top: '#e0e4f4', side: '#332a5c', under: '#221a44', trim: '#332a5c', pattern: 'plain' },
      spiral: { top: '#f4b8b0', side: '#b8303c', under: '#70202c', trim: '#ffe8b0', pattern: 'plain' }
    },
    pieces: docked(pieces),
    flags: [], switches: [], volumes: [], lights: [],
    graph: 'b+a > c > top',
    gates: [
      gate('g1', -40, 9.5, 2, 2.94, ['a', 'b'], { w: 3.8 }),
      gate('g2', .6, 16, -4.4, -2.3, ['a', 'b'], { w: 3.9 }),
      gate('g3', 5, 12, -16, -1.9, ['a', 'b'], { w: 3.8 }),
      gate('g4', 12, 12, 1, -2.76, ['c'], { w: 3.6 })
    ],
    start: [-3, 0, 37.6], exit: [-34, 16, -30],
    portals: { in: { x: 0, y: 0, z: 39.4, yaw: PI }, out: { x: -36.4, y: 16, z: -31.5, yaw: PI / 2 } },
    sites: {
      a: site(-22, 4, 14, 16, 14), b: site(22, 12, 14, 16, 14), c: site(-20, 20, -16, 16, 16), top: site(4, 28, -28, 10, 10),
      lm: site(4, 28, -31.6, 4, 2), hide: site(0, -5, 6, 10, 10), npc: site(2.8, 0, 34), s0: site(-15, 4, 12.6), s1: site(15, 12, 12.6)
    },
    zones: [
      { x: 0, y: 0, z: 37, r: 5.5, yaw: -.08, pitch: .16, dist: 9.4 },
      { x: 10, y: 20, z: -8.5, r: 7.4, h: 9, yaw: 'path', pitch: .9, dist: 6.8 },
      { x: 0, y: 8, z: 16, r: 14, h: 4.5, pitch: .66, dist: 8 }
    ],
    checkpoints: [[0, 0, 37], [-22, 4, 14], [22, 12, 14], [-20, 20, -16], [4, 28, -28], [24, 8, -21], [-34, 16, -30], [0, -5, 6], [20, 0, 33]],
    secrets: [[4, 28, -35.6], [36.2, 12, 14], [-34, 20, -5.6], [-3.6, -5, 9.4]],
    chests: [[-28.6, 4, 12], [29, 12, 10.6], [-36, 0, 12], [-36.6, 16, -33.6]],
    find: { id: 'card_flip', name: 'The Face Down Card', at: [-2, -5, 8], r: 2, v: 'POSE', p: { seq: [2] } },
    mechanic: { id: 'collapse_rebuild', family: 'sinking footing' },
    props: ['betting chip pillars', 'riffle wheel', 'card fans', 'thrown top hat', 'suit inlays', 'paper crown', 'folding cards'],
    art
  });
})();

/* ================================================================================================
   40. THE QUIET MOON: a grey plain with craters sunk into it, highlands and a peak standing on it,
   and a lava tube running underneath
   ================================================================================================ */
const moon = (() => {
  const rock = (x, y, z, w, d, o) => deck(x, y, z, w, d, { skin: 'float', thick: .5, open: true, ...o });
  const chunky = (x, z, u) => [Math.floor(x / u) * u + u / 2, Math.floor(z / u) * u + u / 2];
  // THE MOON ITSELF: a grey plain to the edge of the dark, with craters sunk into it and highlands standing on it
  const G = landGrid(-22);
  G.set((x, z) => { const [bx, bz] = chunky(x, z, 5); return Math.hypot(bx, bz * .98) < 44 + hsh(bx, bz, 2) * 4; }, 0, 'dust');
  // shallow craters you can walk down into, each with its own floor
  const bowl = (cx, cz, r, depth) => G.shape((x, z, y) => { const d = Math.hypot(x - cx, z - cz); if (y !== 0 || d >= r) return; const n = Math.min(Math.round(depth / .34), Math.floor((r - d) / 1.5)); return n ? [+(-n * .34).toFixed(2), 'deep'] : undefined; });
  bowl(-1, 9.5, 6.5, 1.4); bowl(28, 27, 9.5, 2); bowl(-14, -32, 9.5, 2); bowl(29, -33, 9.5, 1.7);
  G.set((x, z) => { const [bx, bz] = chunky(x, z, 3); return Math.hypot(bx + 22, bz + 6) < 15; }, -4, 'deep');   // C the deep crater
  G.cut((x, z) => Math.hypot(x + 33, z - 14) < 7.5);                          // a sinkhole, with the corkscrew down it
  G.set({ box: [-34, 2, -27, 9] }, -4, 'deep');                               // its lip into the deep crater
  G.set({ box: [-37, 26, -25, 38] }, 6, 'lander');                             // S the landing mound
  G.set({ box: [-38, -38, -26, -26] }, 6, 'mouse'); G.set({ box: [-26, -35, -20, -31] }, 6, 'crest');   // M and its launch ledge
  G.set({ box: [20, -12, 42, 12] }, 12, 'ridge'); G.set({ box: [20, -22, 30, -12] }, 12, 'ridge'); G.set({ box: [36, -22, 42, -12] }, 12, 'ridge');   // B the highland
  G.cut({ box: [30, -20, 36, -12] }); G.set({ box: [31, -19, 35, -12] }, 12, 'crest');                  // its launch spur
  G.set({ box: [11, -5, 21, 5] }, 8, 'pad');                                    // X the home butte
  G.set({ box: [-4, -36, 8, -24] }, 20, 'glass');                               // T the peak of the long glass
  G.trail([[-26, 6, 31], [-9, 0, 31], [-9, 0, 28]], 4, 'crest');                // S-A
  G.trail([[-7, 0, 22], [-11, 0, 22], [-11, -4, 8], [-13, -4, 0]], 4, 'crest');   // A-C
  G.trail([[-30, -4, -15], [-42, 0, -16], [-42, 6, -34], [-37, 6, -34]], 4, 'crest');   // C-M
  // the rilles that fence the launch ledge off the sea of dust
  G.cut({ box: [11, 14, 21, 16] }); G.cut({ box: [11, 21, 21, 23] }); G.cut({ box: [18, 14, 21, 23] });
  // UNDERGROUND: the lava tube and its ways in, roofed by the moon
  G.roof([[-14, -4, -10], [-10, -4, -16], [4, -10, -22], [.4, -16, -9], [.4, -16, -2]], 5, 5);   // C-H
  G.roof([[2, -16, -2], [6.2, -16, -3], [10, -16, -8.4], [12.6, -16, -15]], 5, 4.6);
  G.hollow([-2.5, -6.5, 6.5, 2.6], -16, 4.4); G.hollow([-.6, 2.4, 4.6, 15.1], -16, 4);   // H and the tube
  G.cut({ box: [0, 14, 4, 17] });                                               // the chain shaft
  G.cut((x, z) => Math.hypot(x - 17, z + 15) < 6.6);                     // the shaft the long coil climbs
  const pieces = [
    ...G.pieces(),
    room(2, -16, -2, 9, 9, { skin: 'tube', roof: 'cave', h: 4.4, doors: [door('n', -1.6, 3.4), door('s', 0, 3.2), door('e', -1, 3.4)] }),       // H
    room(2, -16, 8.8, 5, 12.6, { walls: 'ew', skin: 'tube', roof: 'cave', h: 4 }),                                                               // the tube
    deck(2, -16, 16, 4.4, 2.4, { skin: 'tube', thick: .5 }),
    pad(16.2, 0, 18.5, [24, 12, 2], { h: 3 }),                                  // A-B
    pad(33, 12, -17.6, [5.4, 20, -28], { h: 3 }),                               // B-T
    pad(-21.6, 6, -33, [-1.6, 20, -31], { h: 3 }),                              // M-T
    path([[-31, 6, 27.4], [-33, 6, 19]], { skin: 'crest' }),                    // S-C: out to the corkscrew
    helix(-33, 14, 5, 6, -4, 0, PI * 3, { skin: 'crest', look: 'stone', skipDock: 'both' }),
    path([[-33, -4, 9], [-30, -4, 5], [-26, -4, 1.6]], { skin: 'crest' }),
    stairs([[-14, -4, -10], [-10, -4, -16], [4, -10, -22], [.4, -16, -9], [.4, -16, -5.2]], { skin: 'tube' }),        // C-H
    // H-B: up out of the tube by the long coil
    path([[6.2, -16, -3], [10, -16, -8.4], [12.6, -16, -15]], { skin: 'tube' }),
    helix(17, -15, 4.5, -16, 12, -PI / 2, -PI * 5, { skin: 'coil', look: 'stone', skipDock: 'both' }),
    path([[21.5, 12, -15], [24, 12, -11]], { skin: 'crest' }),
    ladder(21.1, -.6, 8, 12, -PI / 2, { style: 'chain' }),                       // B-X
    stairs([[3, 20, -26], [3, 20, -23], [-3, 15, -13], [3, 11, -4], [8, 8, -1], [11.4, 8, -1]], { skin: 'crest' }),        // T-X
    zip([12, 8, 3.8], [6, 0, 19], { speed: 9 }),                                 // X-A
    zip([-3, 20, -28], [-28, 6, 29.6], { shortcut: true, speed: 14 }),           // T-S
    { k: 'door', a: [-22, -4, 1.3], ayaw: PI, b: [-26.6, 6, 33.6], byaw: -PI / 2, color: '#8ae8ff', shortcut: true, when: { flag: 'hatch' } },     // the steam hatch
    ladder(2, 16.9, -16, 0, PI, { style: 'chain' }),                             // A-H
    // floating rocks: long low-gravity hops
    rock(-35, 6, -39.4, 3, 3), rock(-40.6, 7.4, -41.4, 3.4, 3.4), rock(-43, 9.6, -37, 3, 3),
    rock(-23.5, 6.4, 27.4, 3, 3), rock(-21, 7.6, 23.6, 3, 3), rock(-20, 9, 18.6, 3, 3),
    rock(30, 12, 13.5, 3, 3), rock(30, 9, 17.8, 3, 3), rock(27.6, 6.5, 21.6, 3, 3), rock(23.4, 4, 24.4, 3, 3),   // the long fall home: down only
    deck(2, 20, -37.4, 3.4, 4.8, { skin: 'glass', thick: .4 }),                  // behind the long glass
    // props you can bump into
    hid(-35.2, 6, 28, 1.4, 3, 1.4), hid(-25.4, 6, 36.2, 1.2, 1, 1.2),            // lander legs
    hid(34.1, 12, 3, 1.4, 1.4, 1.4), hid(22, 12, -11.3, 1.6, 1.8, 1.4),        // the camp
    hid(-32, 6, -37, 2, 2.2, 2), hid(-27.4, 6, -37, 2, 2, 2), hid(-37, 6, -27.6, 1.6, 1.8, 1.6),        // mouse houses
    hid(9.6, 0, 29.8, 1.4, 1.4, 1.4), hid(-34.4, 6, -27.1, 1.4, 1.2, 1.3),
    hid(-17, G.y(-17, 29.8), 29.8, 1.8, 1.8, 2.2), hid(-7, 0, 19, 1.6, 1.8, 4),      // boulders the ways bend round
    ...[[-17, 20], [8, 9], [-22, -20]].map(([x, z]) => hid(x, 0, z, 2.4, 3, 2.4))   // standing stones
  ];

  function art(a) {
    const GREY = ['#8a889a', '#7a788a', '#6a687a', '#9a98aa', '#5a586c'];
    // a crater rim: a jagged ring of boulders round a centre, below or well outside the walks
    const rim = (x, y, z, r, n, h, c = 0, skip) => {
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU, px = x + Math.sin(t) * r, pz = z + Math.cos(t) * r;
        if (skip?.(px, pz, t)) continue;
        const s = a.rr(1.4, 2.4), hh = h * a.rr(.55, 1.25);
        a.box(px, y + hh / 2, pz, s, hh, s * 1.2, GREY[(i + c) % 5], 'stone', a.rr(-.15, .15), t, a.rr(-.15, .15));
        if (i % 2 === 0) a.box(px, y + hh + .2, pz, s * .66, .6, s * .66, '#c8c6d8', 'stone', 0, t + .5, 0);
      }
    };
    // the far moonscape: grey hills and great ring craters at the edge of the world
    for (let i = 0; i < 44; i++) { const t = i / 44 * TAU, r = a.rr(52, 66), s = a.rr(7, 14); a.far(Math.sin(t) * r, -20 + a.rr(-2, 8), Math.cos(t) * r, s, s * a.rr(.5, 1.1), s, GREY[i % 5], 'stone', .2, t, .15); }
    for (const [x, y, z, r] of [[-58, -16, -30, 14], [54, -18, 36, 17], [30, -22, -62, 12]]) for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; a.far(x + Math.sin(t) * r, y + 3, z + Math.cos(t) * r, 5.4, 6 + (i % 3) * 2, 3.4, GREY[(i + 1) % 5], 'stone', 0, t, 0); }
    // old rover tracks from the landing mound to every place worth going
    for (const way of [[[-9, 29], [-4, 23]], [[6, 19], [12, 18.5]], [[6, 17], [3, 8], [8, 0], [8, -7], [1, -9]], [[-9, 22], [-16, 21], [-24, 24], [-28, 26]], [[8, 26], [18, 30], [22, 27]], [[-1, -9], [-4, -20], [-8, -30]], [[4, -9], [14, -26], [24, -31]]]) ruts(a, G, way, '#8c889e', .8);
    // three clusters of old standing stones, ringed by their own pale dust
    for (const [x, z] of [[-17, 20], [8, 9], [-22, -20]]) {
      for (const [dx, dz, h, w] of [[0, 0, 5.4, 1.2], [1, .5, 2.8, .8], [-.8, .7, 1.7, .7], [.4, -1, 3.6, .7]]) { a.box(x + dx, h / 2, z + dz, w, h, w, GREY[(h * 2 | 0) % 5], 'stone', dz * .07, dx + dz, -dx * .07); a.box(x + dx, h + .1, z + dz, w * .55, .34, w * .55, '#c8c6d8', 'stone', 0, dx, 0); }
      a.glow(x, 5.8, z, .3, .3, .3, '#8ae8ff', .7, .4, .7);
      for (let k = 0; k < 16; k++) { const t = k / 16 * TAU; paint(a, x + Math.sin(t) * 3, 0, z + Math.cos(t) * 3, .8, .2, '#dcd8ea', t, 'sand'); }
    }
    // the two great boulders the ways bend round
    for (const [x, z, w, d] of [[-17, 29.8, 1.8, 2.2], [-7, 19, 1.6, 4]]) { const y = G.y(x, z) ?? 0; a.box(x, y + .7, z, w, 1.6, d, GREY[0], 'stone', 0, .12, .05); a.box(x, y + 1.7, z - .2, w * .6, .7, d * .6, GREY[3], 'stone', 0, .5, -.1); a.box(x + .2, y + 2.1, z, w * .3, .3, d * .3, '#c8c6d8', 'stone', 0, .9, 0); }
    // boulders round the lips of the craters: low, so the drop still reads
    const lip = (cx, cz, r, y, n) => { for (let i = 0; i < n; i++) { const t = i / n * TAU, x = cx + Math.sin(t) * r, z = cz + Math.cos(t) * r; if (G.y(x, z) !== y || G.y(x + 1.5, z) !== y || G.y(x - 1.5, z) !== y) continue; const s = a.rr(.5, 1.3); a.box(x, y + s * .35, z, s, s * .7, s, GREY[i % 5], 'stone', a.rr(-.2, .2), t, a.rr(-.2, .2)); if (i % 3 === 0) a.box(x + .2, y + s * .85, z, s * .5, s * .4, s * .5, '#c8c6d8', 'stone', 0, t, 0); } };
    lip(-22, -6, 17, 0, 54); lip(-33, 14, 10, 0, 30); lip(28, 27, 10, 0, 28); lip(-13, -33, 10, 0, 28); lip(30, -33, 10, 0, 28); lip(2, 24, 17, 0, 30);
    strata(a, G, ['#7a788a', '#8a889a', '#6a687a'], { gap: 4.5, max: 4, knobs: .2 });
    // peaks on the highland's far side and jagged teeth along the edge of the plain
    for (const [x, z, y, h] of [[40, -20, 12, 7], [40.5, -10, 12, 5], [39, 6, 12, 4], [24, -20.5, 12, 4], [6.5, -35, 20, 3], [-3, -34.5, 20, 2.4]]) {
      for (let k = 0; k < 4; k++) a.box(x, y + h * (k + .5) / 4, z, 2.6 - k * .55, h / 4 + .06, 2.6 - k * .55, GREY[(k + Math.abs(x | 0)) % 5], 'stone', 0, k * .5, 0);
    }
    for (let i = 0; i < 70; i++) { const t = i / 70 * TAU, x = Math.sin(t) * 42.5, z = Math.cos(t) * 42.5; if (G.y(x, z) !== 0 || z > 20) continue; const h = a.rr(1, 4.5); a.box(x, h / 2, z, a.rr(1.2, 2.6), h, a.rr(1.2, 2.6), GREY[i % 5], 'stone', a.rr(-.2, .2), t, a.rr(-.2, .2)); }
    // THE BLUE WORLD with a bite out of it, hanging over the long glass
    const EX = -20, EY = 36, EZ = -104, R = 19, S = 2.6;
    const bite = (dx, dy) => Math.hypot(dx - 17, dy - 9) < 10 || Math.hypot(dx - 13.4, dy - 18) < 4.4 || Math.hypot(dx - 20.4, dy + 1) < 4.4;
    farOff(a, true, f => { for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      const dx = i * S, dy = j * S, d = Math.hypot(dx, dy);
      if (d > R + .4 || bite(dx, dy)) continue;
      const land = Math.sin(dx * .23 + dy * .11) + Math.sin(dy * .31 - dx * .08 + 2) > .7, cap = dy > 13.5 || dy < -15, cl = Math.sin(dx * .5 + 1) * Math.sin(dy * .9) > .75;
      const dep = Math.sqrt(Math.max(0, R * R - d * d)) * .34, shade = dx + dy * .4 < -12;
      f.glow(EX + dx, EY + dy, EZ + dep, S + .02, S + .02, 2, cap || cl ? '#eaf8ff' : land ? (shade ? '#3a9a5a' : '#5ac86a') : (shade ? '#1e5ab0' : d > R - 2.4 ? '#7ad0ff' : '#2e78d8'));
    }
    // tooth marks round the bite, one front tooth missing
    for (let k = 0; k < 9; k++) {
      if (k === 4) continue;
      const t = -2.7 - (k - 4) * .24, px = 17 + Math.cos(t) * 10.6, py = 9 + Math.sin(t) * 10.6;
      if (Math.hypot(px, py) < R) f.glow(EX + px, EY + py, EZ + 7, 1.5, 1.5, .6, '#ffd8a0', 0, 0, t + .785);
    }
    for (let i = 0; i < 24; i++) f.glow(EX + 15 + a.rr(-2, 9), EY + 8 + a.rr(-8, 9), EZ + a.rr(-1, 5), .7, .7, .7, i % 2 ? '#5ac86a' : '#7ad0ff', a.R(), a.R(), 0);
    // stars near enough to twinkle
    for (let i = 0; i < 150; i++) { const t = a.rr(0, TAU), r = a.rr(70, 105), s = a.rr(.18, .55); f.glow(Math.sin(t) * r, a.rr(-6, 78), Math.cos(t) * r, s, s, s, a.pick(['#ffffff', '#ffffff', '#ffe8b0', '#b8d8ff']), .7, t, .7); } });

    // THE LONG GLASS: a great dish on a mast, aimed at the world
    for (const s of [-1, 1]) { beam(a, [2 + s * 6.4, 8, -40.5], [2 + s * 1.2, 27, -42.5], .7, '#8a8a96', 'metal'); a.box(2 + s * 6.4, 7.6, -40.5, 1.8, .6, 1.8, '#5a586c', 'metal'); }
    a.box(2, 16, -42.6, 1.6, 24, 1.6, '#a8a8b8', 'metal'); for (let y = 8; y < 28; y += 3.4) a.box(2, y, -42.6, 2.2, .3, 2.2, '#c8a85a', 'metal');
    const dish = a.group(2, 28.6, -42, (b, l) => {
      b.box(0, 0, -.6, 3.2, 3.2, .7, '#8a8a96', 'metal', 0, 0, .785);
      for (let ring = 1; ring <= 3; ring++) { const r = ring * 2.25, n = 6 + ring * 6; for (let i = 0; i < n; i++) { const t = i / n * TAU; b.box(Math.sin(t) * r, Math.cos(t) * r, ring * ring * .2 - .4, TAU * r / n + .1, 2.3, .26, (i + ring) % 2 ? '#e8ecf4' : '#c8ccdc', 'metal', -Math.cos(t) * ring * .17, Math.sin(t) * ring * .17, -t); } }
      for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; l.box(Math.sin(t) * 7.9, Math.cos(t) * 7.9, 1.6, .45, .45, .3, i % 2 ? '#8ae8ff' : '#fff2b0'); }
      for (let i = 0; i < 3; i++) { const t = i / 3 * TAU + .5; for (let k = 1; k < 6; k++) b.box(Math.sin(t) * 6.6 * (1 - k / 6), Math.cos(t) * 6.6 * (1 - k / 6), 1 + k * .75, .2, .2, .9, '#c8a85a', 'metal'); }
      l.box(0, 0, 5.6, .9, .9, .9, '#8ae8ff', .6, .6, 0);
    });
    a.anim((dt, t) => { dish.rotation.set(-.5 + Math.sin(t * .17) * .03, -.14 + Math.sin(t * .11) * .06, 0); });
    // the deck of the long glass: brass rings and an eyepiece stand at the edge
    for (let k = 0; k < 20; k++) { const t = k / 20 * TAU; paint(a, 2 + Math.sin(t) * 3.6, 20, -30 + Math.cos(t) * 3.6, 1, .14, '#e8c060', t, 'metal'); }
    for (const x of [-3.4, 7.4]) { a.box(x, 19.6, -34.4, .9, 1.6, .9, '#8a6a3a', 'metal'); a.glow(x, 20.6, -34.4, .3, .3, .3, '#8ae8ff'); }

    // THE LANDER by the start, with gold foil and crooked legs
    const LX = -39.4, LZ = 37;
    for (const s of [-1, 1]) for (const d of [-1, 1]) { beam(a, [LX + s * 2, 8, LZ + d * 1.6], [LX + s * 4, 3, LZ + d * 3.2], .34, '#c8ccd8', 'metal'); a.box(LX + s * 4, 2.8, LZ + d * 3.2, 1.3, .3, 1.3, '#8a8a96', 'metal'); }
    a.box(LX, 8.4, LZ, 5.4, 3.2, 4.8, '#e8b83a', 'metal'); for (let i = 0; i < 6; i++) a.box(LX - 2.2 + i * .88, 8.4 + (i % 2) * .5, LZ - 2.44, .8, 1.6, .1, i % 2 ? '#c89a2a' : '#ffd860', 'metal', 0, 0, a.rr(-.2, .2));
    a.box(LX, 11.4, LZ, 3.8, 3, 3.6, '#e8ecf4', 'metal'); a.box(LX, 13.2, LZ, 2.6, .7, 2.6, '#c8ccd8', 'metal', 0, .785, 0);
    a.box(LX + 1.95, 11.5, LZ - .6, .12, 1.4, 1.4, '#2a3a68'); a.glow(LX + 2.02, 11.5, LZ - .6, .06, 1, 1, '#8ae8ff', .785, 0, 0);
    a.box(LX + .6, 15, LZ, .14, 3, .14, '#c8ccd8', 'metal'); a.glow(LX + .6, 16.6, LZ, .34, .34, .34, '#ff5a4a');
    for (const [x, z] of [[-35.2, 28], [-25.4, 36.2]]) { a.box(x, 6.4, z, 1.1, .8, 1.1, '#8a8a96', 'metal', 0, .6, 0); beam(a, [x, 6.6, z], [x - .5, 8.4, z + .4], .28, '#c8ccd8', 'metal'); }

    // the steam hatches: riveted rings that hiss
    // (turn = which way the ring faces)
    for (const [x, y, z, turn] of [[-22, -4, 1.95, PI], [-25.95, 6, 33.6, -PI / 2]]) {
      const cs = Math.cos(turn), sn = Math.sin(turn), at = (u, v) => [x + cs * u + sn * v, z - sn * u + cs * v];
      for (let k = 0; k < 10; k++) { const t = k / 10 * TAU, q = at(Math.sin(t) * 1.15, 0); a.box(q[0], y + 1.25 + Math.cos(t) * 1.15, q[1], .75, .45, .5, '#8a8a96', 'metal', 0, turn, -t); }
      const d = at(0, -.14), g = at(0, -.05), f = at(0, .1);
      a.box(d[0], y + 1.25, d[1], 1.9, 1.9, .14, '#141c34', 'plain', 0, turn, 0); a.glow(g[0], y + 1.25, g[1], .5, .5, .05, '#8ae8ff', 0, turn, .785);
      a.box(x, y + .12, z, 2.6, .24, .7, '#5a586c', 'stone', 0, turn, 0); a.smoke(f[0], y + 2.4, f[1], ['#d8e8ff', '#ffffff'], .8);
    }
    // flags of odd socks
    const socks = [[-25.6, 6, 27.6, '#ff6a7a'], [-6.4, 0, 30.4, '#ffd23d'], [34.4, 12, -7, '#5ad8ff'], [-31.2, -4, -13.4, '#8aff8a'], [20.6, 8, -4.6, '#c88aff']];
    for (const [x, y, z, c] of socks) {
      a.box(x, y + 1.5, z, .1, 3, .1, '#c8ccd8', 'metal');
      a.box(x + .45, y + 2.6, z, .9, .46, .1, c, 'cloth'); a.box(x + .7, y + 2.2, z, .42, .5, .11, c, 'cloth'); a.box(x + .98, y + 2.02, z, .5, .26, .12, '#f4ecd8', 'cloth'); a.box(x + .12, y + 2.6, z, .2, .48, .12, '#f4ecd8', 'cloth');
    }
    // cheese wedges, here and there
    const wedge = (x, y, z, s, ry) => { for (let k = 0; k < 4; k++) a.box(x + Math.cos(ry) * k * .28 * s, y + (.42 - k * .09) * s, z - Math.sin(ry) * k * .28 * s, .3 * s, (.84 - k * .18) * s, (.9 - k * .15) * s, '#ffd23d', 'sand', 0, ry, 0); a.box(x, y + .5 * s, z + .47 * s, .18 * s, .18 * s, .04, '#c8901a', 'plain', 0, ry, 0); };
    wedge(-34.6, 6, -27, 1.2, .5); wedge(9.6, 0, 29.8, 1.3, 2.4); wedge(-30, -4, -11, .5, 4);
    // the mouse village: round houses with lit windows, under the rim
    const house = (x, z, r, c) => {
      octa(a, x, 6, 6 + r * 1.2, z, r, c, 'stone'); octa(a, x, 6 + r * 1.2, 6 + r * 1.6, z, r * .8, '#c8a878', 'sand'); octa(a, x, 6 + r * 1.6, 6 + r * 1.95, z, r * .5, '#a8885a', 'sand');
      a.glow(x, 6 + r * .7, z + r * .93, r * .34, r * .4, .1, '#ffd27a'); a.box(x + r * .45, 6 + r * .3, z + r * .9, r * .28, r * .6, .14, '#4a2a1a', 'wood', 0, .3, 0);
      for (const s of [-1, 1]) a.box(x + s * r * .55, 6 + r * 2, z, r * .4, r * .4, .14, '#e8b8c8', 'cloth', 0, 0, .785);
    };
    house(-32, -37, 1.1, '#e8d8a0'); house(-27.4, -37, 1, '#d8c090'); house(-37, -27.6, .85, '#f0e0b0');
    for (const [x, z, r] of [[-35, -44, 1.3], [-28, -43.6, 1.1], [-31, -41.6, 1.1], [-23.6, -41, .9], [-44.5, -25, 1]]) { needle(a, x, z, -6, 5.6, 1, GREY, 'stone'); house(x, z, r, '#e0cc98'); }
    // mouse sentry hats on poles, watching the dust
    for (const [x, y, z] of [[-26.6, 6, -26.6], [-31.6, -4, .8], [-13.8, -4, -13]]) { a.box(x, y + .7, z, .1, 1.4, .1, '#8a6a4a', 'wood'); a.box(x, y + 1.45, z, .7, .12, .7, '#8a8a96', 'metal', 0, .4, 0); a.box(x, y + 1.66, z, .42, .34, .42, '#a8a8b8', 'metal', 0, .4, 0); a.box(x, y + 1.95, z, .1, .26, .1, '#ff6a5a', 'metal'); }
    // ridge camp: a tent, a stove with a kettle of stars
    for (const s of [-1, 1]) a.box(34.1 + s * .4, 12.62, 3, 1.1, .16, 1.4, s > 0 ? '#e8582a' : '#c84a22', 'cloth', 0, 0, s * -.85);
    a.box(22, 12.5, -11.3, 1.4, 1, 1.3, '#5a586c', 'metal'); a.box(22, 13.4, -11.3, .8, .8, .8, '#8a8a96', 'metal', 0, .785, 0); a.fire(22, 13.05, -10.75, ['#8ae8ff', '#c88aff'], .5); a.smoke(22, 14, -11.3, ['#d8e0ff', '#c8c6d8'], 1);
    // the rover, parked on the home pad's shoulder
    for (const s of [-1, 1]) for (const d of [-1, 0, 1]) a.box(20.4 + d * 1, 8.4, 6.1 + s * .9, .8, .8, .4, '#3a3848', 'metal', 0, 0, .785);
    a.box(20.4, 9, 6.1, 2.6, .5, 1.6, '#c8ccd8', 'metal'); a.box(19.6, 9.9, 6.1, .12, 1.4, .12, '#8a8a96', 'metal'); a.box(19.6, 10.7, 6.1, .7, .46, .5, '#e8ecf4', 'metal'); a.glow(19.6, 10.7, 6.38, .26, .26, .06, '#8ae8ff');
    // the home pad's painted rings and lamps
    for (let k = 0; k < 24; k++) { const t = k / 24 * TAU; paint(a, 16 + Math.sin(t) * 3.9, 8, Math.cos(t) * 3.9, .9, .2, k % 2 ? '#ffd23d' : '#f4f4fa', t); }
    // launch arrows before each pad
    for (const [x, y, z, ry] of [[13.6, 0, 18.5, PI / 2], [33, 12, -15, PI], [-23.8, 6, -33, PI / 2]]) for (let k = 0; k < 2; k++) for (const s of [-1, 1]) paint(a, x + Math.cos(ry) * s * .34 + Math.sin(ry) * k * .6, y + k * .001, z - Math.sin(ry) * s * .34 + Math.cos(ry) * k * .6, .22, .8, '#8ae8ff', ry - s * .8);
    // footprints nobody made, to the buried music box
    for (let i = 0; i < 9; i++) paint(a, -29 - i * .7 + (i % 2) * .34, 6, -30.6 + i * .28, .24, .4, '#4a4a68', -1.1);
    // craters painted and ringed on the floors
    for (const [x, y, z, r] of [[-2, 0, 20.4, 1.2], [7, 0, 27.6, .8], [31, 12, -10, 1], [25, 12, 1, .7], [-25, -4, -10, 2], [-17, -4, -3, 1.1], [-34, 6, -34.6, .7], [-30, 6, 35, .8]]) {
      for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; a.box(x + Math.sin(t) * r, y + .05, z + Math.cos(t) * r, r * .55, .1, .22, '#c8c6d8', 'stone', 0, t, 0); }
      paint(a, x, y, z, r * 1.2, r * 1.2, '#5a586c', .785, 'sand');
    }
    // wind-less ripples in the sea of dust
    for (let i = 0; i < 9; i++) for (let k = 0; k < 9; k++) { const x = -5.6 + k * 1.9 + (i % 2) * .6, z = 18.4 + i * 1.45 + Math.sin(k * .9 + i) * .34; paint(a, x, 0, z, 1.5, .14, (i + k) % 3 ? '#dcd8ea' : '#aaa6bc', Math.sin(k * .7 + i * 1.3) * .22, 'sand'); }
    // the deep crater floor: rings of an old blow, with rays running out
    for (const [r, n, c] of [[2.6, 20, '#aab4dc'], [5.4, 34, '#98a2cc']]) for (let k = 0; k < n; k++) { const t = k / n * TAU; paint(a, -22 + Math.sin(t) * r, -4, -6 + Math.cos(t) * r, TAU * r / n * .7, .24, c, t, 'stone'); }
    for (let k = 0; k < 11; k++) { const t = k / 11 * TAU + .3; paint(a, -22 + Math.sin(t) * 4.1, -3.998, -6 + Math.cos(t) * 4.1, .16, 2.2 + (k % 3) * .5, '#c8d0f0', t); }
    a.glow(-22, -3.975, -6, .9, .02, .9, '#8ae8ff', 0, .785, 0);
    for (let i = 0; i < 80; i++) { const [x, y, z, w, d] = a.pick([[2, 0, 24, 8, 6], [-22, -4, -6, 8, 7], [28, 12, -4, 6, 7], [-32, 6, -32, 5, 5]]); paint(a, x + a.rr(-w, w), y + .002, z + a.rr(-d, d), a.rr(.15, .6), a.rr(.15, .5), a.pick(['#9a98aa', '#6a687a', '#b8b6c8']), a.rr(0, 3), 'sand'); }
    // glow stones that light the lava tube
    for (const [x, z] of [[-1.8, -5.8], [5.8, -5.8], [-1.8, 1.8], [5.8, 1.8], [0, 6.4], [4, 10.6], [0, 14.2]]) { a.glow(x, -15.7, z, .34, .6, .34, '#ff9a5a', .2, x, .2); a.box(x, -15.9, z, .7, .2, .7, '#4a3448', 'stone', 0, z, 0); }
    for (let i = 0; i < 30; i++) paint(a, a.rr(-2, 6), -16, a.rr(-6, 14), a.rr(.4, 1.3), .1, a.pick(['#ff7a3a', '#c85a3a', '#ffb060']), a.rr(0, 3));
    for (let i = 0; i < 8; i++) a.glow(18.45, -13 + i * 3.4, -15 + i * .02, .5, .5, .5, i % 2 ? '#ff9a5a' : '#8ae8ff', .7, i, .7);
    a.box(17, -3, -15, 2.6, 28, 2.6, '#4a3448', 'crack'); for (let y = -14; y < 12; y += 4) a.box(17, y, -15, 3.2, .6, 3.2, '#6a5468', 'stone', 0, y, 0);

    // pebbles that have not come down yet
    const float = [0, 1].map(odd => a.group(0, 0, 0, (b) => {
      [[-36, 12, 24], [-18, 9, 40], [14, 14, 34], [40, 22, -18], [-42, 16, -8], [-8, 26, -44], [24, 27, -36], [-40, 24, -44], [8, 6, -14], [38, 2, 8]].forEach(([x, y, z], i) => {
        if (i % 2 !== odd) return;
        const s = .9 + (i % 3) * .5; b.box(x, y, z, s, s * .7, s, GREY[i % 5], 'stone', .5, i, .3); b.box(x + s * .5, y + s * .3, z, s * .5, s * .5, s * .5, GREY[(i + 2) % 5], 'stone', .2, i, .8); b.box(x - s, y - s * .4, z + s * .4, s * .3, s * .3, s * .3, GREY[(i + 3) % 5], 'stone');
      });
    }));
    a.anim((dt, t) => float.forEach((g, i) => { g.position.y = Math.sin(t * .4 + i * 2.6) * .9; }));
    a.sparkle(2, 27, -36, 9, ['#8ae8ff', '#ffffff', '#fff2b0'], 2, .1);
  }

  return finish({
    id: 'moon', name: 'The Quiet Moon', line: 'Everything falls slowly, except the rocks.', cast: 'moon',
    theme: { sky: ['#000004', '#1c1c44'], fog: [70, 200], sun: '#e8ecff', light: [.86, .86, .96], air: ['#c8c6d8'], abyss: { type: 'stars', colors: ['#04040c', '#141430', '#8a88c0'] } },
    floorY: -24,
    palette: { top: '#b0aec0', side: '#6a687a', under: '#3a3a4c', trim: '#e0def0', pattern: 'stone' },
    skins: {
      lander: { top: '#c8c4d4', side: '#7a788a', under: '#3a3a4c', trim: '#ffd23d', pattern: 'stone' },
      dust: { top: '#c4c0cc', side: '#8a8698', under: '#4a4858', trim: '#f0eefc', pattern: 'sand' },
      ridge: { top: '#c0aaa0', side: '#8a706c', under: '#46383c', trim: '#ffd8b8', pattern: 'sand' },
      deep: { top: '#8a94bc', side: '#4a547c', under: '#262c48', trim: '#b8d0ff', pattern: 'sand' },
      glass: { top: '#8a8ab0', side: '#5a5880', under: '#2c2c48', trim: '#ffd87a', pattern: 'metal' },
      mouse: { top: '#d4c49c', side: '#8a785c', under: '#463c34', trim: '#fff0b8', pattern: 'sand' },
      pad: { top: '#8a8ca0', side: '#54566c', under: '#2c2e40', trim: '#ffd23d', pattern: 'metal' },
      crest: { top: '#a8a6ba', side: '#605e74', under: '#34344a', trim: '#dcdaf0', pattern: 'stone' },
      float: { top: '#d8d4ec', side: '#7a749a', under: '#40406a', trim: '#8ae8ff', pattern: 'stone' },
      tube: { top: '#9a6a74', side: '#5a3848', under: '#2c1c2c', trim: '#ff9a5a', wall: '#6a4458', pattern: 'stone' },
      coil: { top: '#a07a86', side: '#5e4256', under: '#302036', trim: '#ffb878', pattern: 'stone' }
    },
    pieces: docked(pieces),
    flags: ['hatch'], switches: [sw('hatch', 'valve', -29.4, -4, -3, 'once')], lights: [],
    // pts: [] keeps L.calm(site) from switching the whole moon's gravity back on while a mission runs
    volumes: [{ k: 'grav', x: 0, y: -8.3, z: 0, w: 92, h: 66, d: 92, g: 7, pts: [] }],
    graph: 'a|c > b > top',
    gates: [
      gate('g1', 11.6, 0, 18.5, PI / 2, ['a', 'c'], { w: 3.2, any: true }),
      gate('g2', 10, -16, -8.4, 2.66, ['a', 'c'], { w: 3.8, any: true }),
      gate('g3', -25, 6, -33, PI / 2, ['b'], { w: 3.6 }),
      gate('g4', 33, 12, -13.6, PI, ['b'], { w: 3.6 }),
      gate('g5', -3, 15, -13, .59, ['b'], { w: 3.8 })
    ],
    start: [-30, 6, 33], exit: [17, 8, 1.6],
    portals: { in: { x: -30, y: 6, z: 36, yaw: PI }, out: { x: 17, y: 8, z: 4.2, yaw: PI } },
    sites: {
      a: site(2, 0, 24, 18, 14), b: site(28, 12, -4, 14, 16), c: site(-22, -4, -6, 18, 16), top: site(2, 20, -30, 10, 10),
      lm: site(2, 20, -33.8, 4, 2), hide: site(2, -16, -2, 9, 9), npc: site(-27.4, 6, 29.6), s0: site(11.6, 8, -1), s1: site(3, 20, -25.6)
    },
    zones: [
      { x: -30, y: 6, z: 33, r: 5.5, yaw: -.18, pitch: .14, dist: 9.4 },
      { x: 2, y: 0, z: 24, r: 10, pitch: .6, dist: 8.4 },
      { x: 2, y: 20, z: -30, r: 6, yaw: .1, pitch: .12, dist: 9.4 },
      { x: -33, y: 1, z: 14, r: 7.4, h: 6, yaw: 'path', pitch: .9, dist: 7 },
      { x: 17, y: -2, z: -15, r: 7, h: 15, yaw: 'path', pitch: .9, dist: 6.8 }
    ],
    checkpoints: [[-30, 6, 32], [2, 0, 24], [28, 12, -4], [-22, -4, -6], [2, 20, -30], [2, -16, -2], [-32, 6, -32], [16, 8, 0]],
    secrets: [[2, 20, -39], [-43, 9.6, -37], [-20, 9, 18.6], [2, -16, 9]],
    chests: [[-5.6, 0, 18.4], [33.4, 12, -1.8], [-29, -4, 0], [-28, 6, -30]],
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
    id: 'kites', name: 'The Kite Monastery', line: 'Sit still while the wind tries to move you.', cast: 'kites',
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
    gates: [gate('g1', -8, 22, -28.2, -2.67, ['a', 'b', 'c'], { w: 3.6 })],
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
