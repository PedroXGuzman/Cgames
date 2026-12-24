// Layered walkable surfaces: decks, ramps, spirals and bridges you can walk over and under.
import { motion, periodOf, cycleAt, beatAt, beltAt, waterAt, tiltClock, spinAt, createMechanics, SURF, VOLUMES, SWITCHES, BEHAVIOURS } from './mechanics.js';
import { landOf, cellY, checkLand, meshLand, landMaterial, shapeOf } from './terrain.js';
const TAU = Math.PI * 2, E = .02;
const RAD = .38, TALL = 1.7, STEP = .45, LAND = .25, GRAV = 18, DROP = 6;
const KERB = .53;                          // a slab this far above the feet blocks (a little over STEP: radius reaches ahead)
const N = 61, T = 1.5, BOUND = 45;
const SAMPLES = [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]];
const HASH = 4, HN = 26, HO = 52;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const noise = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const toWorld = i => (i - (N - 1) / 2) * T;
const toCell = x => Math.floor(x / T + (N - 1) / 2 + .5);
const lcg = seed => { let s = (Math.abs(seed | 0) % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };

/* ================= geometry model: groups of solids ================= */
// A group is one source piece (it can move); a solid is one simple shape of it.
function compile(map, castlePieces) {
  const W = { map, groups: [], solids: [], dyn: [], pads: [], gates: [], rooms: [], ladders: [], zips: [], doors: [], lifts: [], grid: new Map(), floorY: map.floorY ?? -10, stamp: 0, flagSet: new Set(), climbs: [], swings: [], land: map.land ? landOf(map) : null };
  W.cond = list => [].concat(list).every(f => W.flagSet.has(f));
  W.waterY = id => (map.volumes ?? []).find(v => v.k === 'water' && v.id === id)?.levels[0] ?? 0;
  const list = [...(map.pieces ?? [])];
  if (castlePieces) for (const c of map.castles ?? []) { const { part, ...opts } = c; for (const p of castlePieces(part, opts) ?? []) list.push({ ...p, castle: true }); }
  list.forEach((p, n) => addPiece(W, p, n));
  for (const d of map.gates ?? []) addGate(W, d);
  return W;
}

const CARRIED = ['spin', 'orbit', 'swing', 'route', 'heave', 'float'];
function group(W, p, x, y, z, yaw = 0) {
  const g = { p, id: p.id, n: W.groups.length, x, y, z, yaw, home: { x, y, z, yaw }, on: p.on !== false, base: p.on !== false, move: p.move, blink: p.blink, solids: [], flash: false, rad: 0 };
  g.carrier = CARRIED.some(k => p[k]);
  g.states = p.when && p.k !== 'lift' && p.k !== 'door' && p.k !== 'ladder' ? [].concat(p.when) : null;
  g.u = g.states?.map(() => 0);
  g.lift = p.k === 'lift' ? { u: 0, dir: 0, t0: 0, stand: 0, fresh: true, empty: 0 } : null;
  g.anim = !!(g.carrier || g.lift || g.states || p.tilt || p.cycle || p.sink || p.crumble);
  g.lag = 0; g.sunk = 0; g.load = 0; g.fallen = 0; g.calmK = 0; g.tv = [0, 0]; g.cyc = null;
  g.dyn = !!(p.move || p.blink || p.dynamic || p.on === false || g.anim || (p.k === 'bridge' && p.sway));
  W.groups.push(g); if (g.dyn) W.dyn.push(g);
  return g;
}

function solid(W, g, s) {
  s.g = g; s.n = W.solids.length; s.lx ??= 0; s.ly ??= 0; s.lz ??= 0; s.lyaw ??= 0; s.walk ??= true; s.open ??= !!g.p.open; s.thick ??= g.p.thick ?? .6; s.seen = 0; s.off ??= false; s.tp = null;
  g.solids.push(s); W.solids.push(s); place(s);
  const reachOut = s.kind === 'rect' ? Math.hypot(s.hw, Math.max(Math.abs(s.z0), Math.abs(s.z1))) : s.kind === 'round' ? s.r1 : s.kind === 'poly' ? Math.max(...s.pts.map(q => Math.hypot(...q))) : s.r + s.w / 2;
  g.rad = Math.max(g.rad, Math.hypot(s.lx, s.lz) + reachOut + 2);
  if (!g.dyn) bucket(W, s);
  return s;
}

function place(s) {                        // world transform of a solid from its group's
  const g = s.g, c = Math.cos(g.yaw), n = Math.sin(g.yaw);
  s.x = g.x + s.lx * c + s.lz * n; s.z = g.z - s.lx * n + s.lz * c; s.y = g.y + s.ly; s.yaw = g.yaw + s.lyaw;
  s.c = Math.cos(s.yaw); s.s = Math.sin(s.yaw);
}

function bbox(s) {                         // [x0, z0, x1, z1] in the world
  if (s.kind === 'round' || s.kind === 'helix') { const r = s.kind === 'round' ? s.r1 : s.r + s.w / 2; return [s.x - r, s.z - r, s.x + r, s.z + r]; }
  const xs = [], zs = [];
  for (const [lx, lz] of s.kind === 'poly' ? s.pts : [[-s.hw, s.z0], [-s.hw, s.z1], [s.hw, s.z0], [s.hw, s.z1]]) { xs.push(s.x + lx * s.c + lz * s.s); zs.push(s.z - lx * s.s + lz * s.c); }
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
}

const hk = (i, j) => i * HO + j;
const hc = v => clamp(Math.floor((v + HO) / HASH), 0, HN - 1);
function bucket(W, s) {
  const [x0, z0, x1, z1] = bbox(s);
  for (let i = hc(x0 - 1); i <= hc(x1 + 1); i++) for (let j = hc(z0 - 1); j <= hc(z1 + 1); j++) { const k = hk(i, j); if (!W.grid.has(k)) W.grid.set(k, []); W.grid.get(k).push(s); }
}

// call f(solid) for every live solid near (x, z); stops if f returns true
function near(W, x, z, f) {
  const list = W.grid.get(hk(hc(x), hc(z)));
  if (list) for (let i = 0; i < list.length; i++) { const s = list[i]; if (s.g.on && !s.off && f(s)) return true; }
  for (let i = 0; i < W.dyn.length; i++) {
    const g = W.dyn[i];
    if (!g.on || (g.x - x) * (g.x - x) + (g.z - z) * (g.z - z) > g.rad * g.rad) continue;
    for (let k = 0; k < g.solids.length; k++) if (!g.solids[k].off && f(g.solids[k])) return true;
  }
  return W.land ? W.land.near(x, z, f) : false;                 // solid ground is collided cell by cell
}

const rampSpec = (dy, len, fa = 0, fb = 0) => ({ dy, len, fa, fb });

function rampSolid(W, g, a, b, w, fa, fb, extra) {
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz);
  return solid(W, g, { kind: 'rect', lx: a[0] - g.home.x, ly: a[1] - g.home.y, lz: a[2] - g.home.z, lyaw: Math.atan2(dx, dz), hw: w / 2, z0: 0, z1: L, w, ramp: rampSpec(b[1] - a[1], L, fa, fb), ...extra });
}

function addPiece(W, p, n) {
  switch (p.k) {
    case 'deck': { const g = group(W, p, p.x, p.y, p.z, p.yaw ?? 0); solid(W, g, { kind: 'rect', hw: p.w / 2, z0: -p.d / 2, z1: p.d / 2, w: p.w }); break; }
    case 'disc': { const g = group(W, p, p.x, p.y, p.z); solid(W, g, { kind: 'round', r0: p.r0 ?? 0, r1: p.r }); break; }
    case 'ramp': { const g = group(W, p, p.a[0], p.a[1], p.a[2]); rampSolid(W, g, p.a, p.b, p.w, p.flatA ?? 0, p.flatB ?? 0, { part: 'ramp' }); break; }
    case 'path': {
      const P = p.pts, q = .7 * p.w, g = group(W, p, P[0][0], P[0][1], P[0][2]);
      for (let i = 0; i + 1 < P.length; i++) rampSolid(W, g, P[i], P[i + 1], p.w, i > 0 ? q : 0, i + 2 < P.length ? q : 0, { part: 'seg' });
      for (let i = 1; i + 1 < P.length; i++) solid(W, g, { kind: 'round', part: 'land', lx: P[i][0] - g.home.x, ly: P[i][1] - g.home.y, lz: P[i][2] - g.home.z, r0: 0, r1: q, w: p.w });
      break;
    }
    case 'helix': { const g = group(W, p, p.x, p.y0, p.z); solid(W, g, { kind: 'helix', r: p.r, w: p.w, a0: p.a0 ?? 0, sweep: p.sweep, flat: p.flat ?? .25, dy: p.y1 - p.y0 }); break; }
    case 'block': { const g = group(W, p, p.x, p.y1, p.z, p.yaw ?? 0); solid(W, g, { kind: 'rect', hw: p.w / 2, z0: -p.d / 2, z1: p.d / 2, w: p.w, bot: p.y0 - p.y1, walk: !!p.top }); break; }
    case 'column': { const g = group(W, p, p.x, p.y1, p.z); solid(W, g, { kind: 'round', r0: 0, r1: p.r, bot: p.y0 - p.y1, walk: !!p.top }); break; }
    case 'pad': { const g = group(W, p, p.x, p.y, p.z); W.pads.push({ g, p }); break; }
    case 'room': addRoom(W, p); break;
    case 'wall': {
      const y = Math.min(p.a[1], p.b[1]), len = Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]), t = p.t ?? .6, h = p.h ?? 3;
      const g = group(W, p, p.a[0], y, p.a[2], Math.atan2(p.b[0] - p.a[0], p.b[2] - p.a[2]));
      wallRun(W, g, (u0, u1, y0, y1) => ({ lz: 0, hw: t / 2, z0: u0, z1: u1, w: t }), 0, len, h, p.doors ?? []);
      break;
    }
    case 'arch': {
      const w = p.w ?? 4, h = p.h ?? 4, t = p.t ?? 1, g = group(W, p, p.x, p.y, p.z, p.yaw ?? 0);
      for (const e of [-1, 1]) solid(W, g, { kind: 'rect', lx: e * (w / 2 + .4), ly: h, hw: .4, z0: -t / 2, z1: t / 2, w: .8, bot: -h, walk: false, part: 'arch' });
      solid(W, g, { kind: 'rect', ly: h + .8, hw: w / 2 + .8, z0: -t / 2, z1: t / 2, w: w + 1.6, bot: -.8, walk: false, part: 'lintel' });
      break;
    }
    case 'stairs': addStairs(W, p); break;
    case 'bridge': {
      const A = p.a, B = p.b, len = Math.hypot(B[0] - A[0], B[2] - A[2]), m = Math.max(2, Math.round(len / 2.4)), sag = p.sag ?? .4;
      const g = group(W, p, A[0], A[1], A[2]);
      const at = i => { const u = i / m; return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - sag * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u]; };
      for (let i = 0; i < m; i++) {
        const s = rampSolid(W, g, at(i), at(i + 1), p.w ?? 3, 0, 0, { part: 'span', thick: p.thick ?? .3 });
        s.mid = (i + .5) / m; s.lx0 = s.lx; s.lz0 = s.lz;
      }
      break;
    }
    case 'ladder': { const g = group(W, p, p.x, p.y0, p.z, p.yaw ?? 0); W.ladders.push({ g, p }); break; }
    case 'zip': { const g = group(W, p, p.a[0], p.a[1], p.a[2]); W.zips.push({ g, p }); break; }
    case 'door': { const g = group(W, p, p.a[0], p.a[1], p.a[2]); W.doors.push({ g, p }); break; }
    case 'lift': {
      const path = p.pts ? liftPath(p) : null;
      if (path) { const end = path.pts[path.pts.length - 1]; p = { ...p, to: [end[0] - p.x, end[1] - p.y, end[2] - p.z] }; }
      const g = group(W, p, p.x, p.y, p.z); g.path = path;
      solid(W, g, { kind: 'rect', hw: p.w / 2, z0: -p.d / 2, z1: p.d / 2, w: p.w, thick: p.thick ?? .4 }); W.lifts.push(g); break;
    }
    case 'climb': { const g = group(W, p, p.a[0], p.y0, p.a[1], p.yaw ?? 0); W.climbs.push({ g, p }); break; }
    case 'vineswing': { const g = group(W, p, p.a[0], p.a[1], p.a[2]); W.swings.push({ g, p }); break; }
  }
}

// a lift that follows a polyline: home, then `pts`
function liftPath(p) {
  const pts = [[p.x, p.y, p.z]];
  for (const q of p.pts) { const a = pts[pts.length - 1]; if (Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]) > .01) pts.push(q); }
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  return { pts, at, len: at[at.length - 1] || 1 };
}
function alongPath(path, u) {
  const d = clamp(u, 0, 1) * path.len, P = path.pts;
  let i = 0;
  while (i < P.length - 2 && path.at[i + 1] < d) i++;
  const k = clamp((d - path.at[i]) / Math.max(1e-6, path.at[i + 1] - path.at[i]), 0, 1), a = P[i], b = P[i + 1] ?? a;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// a straight wall from u0 to u1 with door gaps; `shape(u0, u1)` places one stretch of it
function wallRun(W, g, shape, u0, u1, h, doors, side) {
  const put = (a, b, y0, y1, extra) => { if (b - a > .05 && y1 - y0 > .05) solid(W, g, { kind: 'rect', ...shape(a, b), ly: y1, bot: y0 - y1, walk: false, open: false, part: 'wall', side, ...extra }); };
  let at = u0;
  for (const d of [...doors].sort((a, b) => (a.at ?? 0) - (b.at ?? 0))) {
    const w = d.w ?? 3, dh = Math.min(d.h ?? 3, h), lo = Math.max(at, (d.at ?? 0) - w / 2), hi = Math.min(u1, (d.at ?? 0) + w / 2);
    put(at, lo, 0, h);
    put(lo, hi, dh, h, { part: 'lintel' });
    // a door with a `when` is shut until it holds; one with only an id stands open until L.set shuts it
    if (d.when || d.id) put(lo, hi, 0, dh, { part: 'leaf', door: d, id: d.id, off: !d.when });
    at = hi;
  }
  put(at, u1, 0, h);
}

function addRoom(W, p) {
  const g = group(W, p, p.x, p.y, p.z, p.yaw ?? 0), w = p.w, d = p.d, h = p.h ?? 4, t = .6, walls = p.walls ?? 'nesw', roof = p.roof ?? 'none';
  if (p.floor !== false) solid(W, g, { kind: 'rect', hw: w / 2, z0: -d / 2, z1: d / 2, w, part: 'floor' });
  const has = c => walls.includes(c);
  for (const side of ['n', 'e', 's', 'w']) {
    if (!has(side)) continue;
    const along = side === 'n' || side === 's';
    const at = side === 'n' ? -d / 2 + t / 2 : side === 's' ? d / 2 - t / 2 : side === 'w' ? -w / 2 + t / 2 : w / 2 - t / 2;
    const u0 = along ? -w / 2 : -d / 2 + (has('n') ? t : 0), u1 = along ? w / 2 : d / 2 - (has('s') ? t : 0);
    const shape = along ? (a, b) => ({ lx: (a + b) / 2, lz: at, hw: (b - a) / 2, z0: -t / 2, z1: t / 2, w: b - a })
      : (a, b) => ({ lx: at, lz: (a + b) / 2, hw: t / 2, z0: -(b - a) / 2, z1: (b - a) / 2, w: t });
    wallRun(W, g, shape, u0, u1, h, (p.doors ?? []).filter(q => q.side === side), side);
  }
  if (p.roofWalk) solid(W, g, { kind: 'rect', ly: h, hw: w / 2, z0: -d / 2, z1: d / 2, w, thick: .4, part: 'roofdeck' });
  else if (roof !== 'none') solid(W, g, { kind: 'rect', ly: h + .4, hw: w / 2, z0: -d / 2, z1: d / 2, w, bot: -.4, walk: false, part: 'roof' });
  W.rooms.push({ g, p, w, d, h, roof });
}

function hull(points) {                    // convex outline of a few plan points
  const P = points.map(q => [Math.round(q[0] * 1e4) / 1e4, Math.round(q[1] * 1e4) / 1e4]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);   // rounded, or near-twins eat a corner
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(P), ...half([...P].reverse())];
}

// each flight's direction, and how far short of a corner it stops to leave room for the landing
function stairCuts(P, w) {
  const dir = [], len = [];
  for (let i = 0; i + 1 < P.length; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][2] - P[i][2], L = Math.hypot(dx, dz) || 1; dir.push([dx / L, dz / L]); len.push(L); }
  const cut = P.map((_, i) => {
    if (!i || i === P.length - 1) return 0;
    const turn = Math.acos(clamp(dir[i - 1][0] * dir[i][0] + dir[i - 1][1] * dir[i][1], -1, 1));
    return clamp(turn > 2.2 ? w * .75 : w / 2 * Math.tan(turn / 2), .4, Math.min(w * .75, len[i - 1] / 2, len[i] / 2));
  });
  return { dir, len, cut };
}

// flights of steps between landings; the landing is its own flat shape, so steps never cross it
function addStairs(W, p) {
  const P = p.pts, w = p.w ?? 3, rail = p.rail ?? 'both', g = group(W, p, P[0][0], P[0][1], P[0][2]);
  const base = p.under === 'solid' ? Math.min(...P.map(q => q[1])) - .6 - P[0][1] : undefined;
  const { dir, cut } = stairCuts(P, w);
  const open = { open: rail === 'none', openSide: rail === 'left' ? -1 : rail === 'right' ? 1 : 0, lbase: base };
  for (let i = 0; i + 1 < P.length; i++) {
    const a = [P[i][0] + dir[i][0] * cut[i], P[i][1], P[i][2] + dir[i][1] * cut[i]];
    const b = [P[i + 1][0] - dir[i][0] * cut[i + 1], P[i + 1][1], P[i + 1][2] - dir[i][1] * cut[i + 1]];
    rampSolid(W, g, a, b, w, 0, 0, { part: 'stair', ...open });
  }
  for (let i = 1; i + 1 < P.length; i++) {
    const pts = [], d0 = dir[i - 1], d1 = dir[i], q = cut[i];
    for (const [d, k] of [[d0, -q], [d1, q]]) for (const e of [-1, 1]) pts.push([d[0] * k + d[1] * e * w / 2, d[1] * k - d[0] * e * w / 2]);
    const mx = d0[0] - d1[0], mz = d0[1] - d1[1], L = Math.hypot(mx, mz);
    if (L > .1) { const out_ = Math.min(w * .72, q + w * .1); pts.push([mx / L * out_, mz / L * out_]); }
    solid(W, g, { kind: 'poly', part: 'land', pts: hull(pts), lx: P[i][0] - g.home.x, ly: P[i][1] - g.home.y, lz: P[i][2] - g.home.z, w, lbase: base, open: rail === 'none' });
  }
}

function addGate(W, d) {
  const g = group(W, { id: d.id }, d.x, d.y, d.z, d.yaw ?? 0); g.dyn = true; if (!W.dyn.includes(g)) W.dyn.push(g);
  solid(W, g, { kind: 'rect', hw: d.w / 2 + .3, z0: -.35, z1: .35, w: d.w + .6, bot: -5, ly: 5, walk: false, gate: true });
  W.gates.push({ g, d, open: false, t: 0 });
}

// move a group; its solids follow
function setGroup(g, x, y, z, yaw) { g.x = x; g.y = y; g.z = z; g.yaw = yaw; for (const s of g.solids) place(s); }

function moverU(m, t) {                    // 0 at home .. 1 away, waiting `hold` at each end
  const hold = m.hold ?? 1, P = m.period, go = Math.max(.1, (P - 2 * hold) / 2);
  const q = (((t + (m.phase ?? 0)) % P) + P) % P;
  return q < hold ? 0 : q < hold + go ? smooth((q - hold) / go) : q < 2 * hold + go ? 1 : 1 - smooth((q - 2 * hold - go) / go);
}
const blinkLeft = (b, t) => { const P = b.on + b.off, q = (((t + (b.phase ?? 0)) % P) + P) % P; return q < b.on ? b.on - q : 0; };

// the top of a tilting piece becomes a plane: y = top + h + gx * lx + gz * lz
function tiltPlane(g) {
  const T = g.p.tilt, max = T.max ?? .3, [a, b] = g.tv, pivot = T.pivot ?? 'c';
  for (const s of g.solids) {
    if (s.kind === 'helix' || s.ramp) continue;
    const hx = s.kind === 'rect' ? s.hw : s.r1 ?? 1, hz = s.kind === 'rect' ? (s.z1 - s.z0) / 2 : s.r1 ?? 1, mz = s.kind === 'rect' ? (s.z0 + s.z1) / 2 : 0;
    let gx = 0, gz = 0, h = 0;
    if (pivot === 'n') { gz = -max * a; h = -gz * (mz - hz); }
    else if (pivot === 's') { gz = max * a; h = -gz * (mz + hz); }
    else if (pivot === 'w') { gx = -max * a; h = gx * hx; }
    else if (pivot === 'e') { gx = max * a; h = -gx * hx; }
    else { gx = -max * a; gz = -max * b; h = -gz * mz; }
    s.tp = gx || gz ? { gx, gz, h } : null;
  }
}

// where a piece with behaviour fields is at floor time t
function placePiece(W, g, t) {
  const p = g.p, h = g.home, clock = t - g.lag;
  const o = g.carrier ? motion(p, h, clock) : { x: h.x, y: h.y, z: h.z, yaw: h.yaw };
  if (g.calmK > 0 && g.carrier) { const k = smooth(g.calmK); o.x += (h.x - o.x) * k; o.y += (h.y - o.y) * k; o.z += (h.z - o.z) * k; o.yaw += Math.atan2(Math.sin(h.yaw - o.yaw), Math.cos(h.yaw - o.yaw)) * k; }
  let on = g.base;
  if (g.states) g.states.forEach((w, i) => {
    const u = g.u[i], k = smooth(u);
    if (w.to) { o.x += w.to[0] * k; o.y += w.to[1] * k; o.z += w.to[2] * k; }
    if (w.yaw) o.yaw += w.yaw * k;
    if (w.on !== undefined) on = on && (w.on ? u > .9 : u < .1);
  });
  if (g.lift) { const to = p.to, u = smooth(g.lift.u) * .3 + g.lift.u * .7; if (g.path) { const q = alongPath(g.path, u); o.x = q[0]; o.y = q[1]; o.z = q[2]; } else { o.x += to[0] * u; o.y += to[1] * u; o.z += to[2] * u; } }
  if (p.float) o.y = W.waterY(p.float.water) + (p.float.off ?? 0);
  o.y -= g.sunk;
  if (p.cycle) { g.cyc = cycleAt(p.cycle, clock); on = on && g.cyc.shut && g.calmK < .5; }
  if (g.fallen) on = false;
  setGroup(g, o.x, o.y, o.z, o.yaw); g.on = on;
  if (p.tilt) tiltPlane(g);
}

// sideways swing of a slung bridge: each span moves a little, most in the middle
function sway(g, t, riders = 0) {
  const w = g.p.sway, o = w.amp * (1 + .25 * Math.max(0, riders - 1)) * Math.sin(TAU * ((t - g.lag) + (w.phase ?? 0)) / w.period) * (1 - g.calmK);
  g.swing = o;
  for (const s of g.solids) { const k = o * Math.sin(Math.PI * s.mid); s.lx = s.lx0 + Math.cos(s.lyaw) * k; s.lz = s.lz0 - Math.sin(s.lyaw) * k; place(s); }
}

// movers, blinkers and behaviour pieces follow the floor's clock (and whatever state the host has set)
function animate(W, t) {
  for (const g of W.dyn) {
    if (g.held) continue;
    if (g.move) { const u = moverU(g.move, t - (g.lag ?? 0)) * (1 - (g.calmK ?? 0)), h = g.home, to = g.move.to; setGroup(g, h.x + to[0] * u, h.y + to[1] * u, h.z + to[2] * u, h.yaw); }
    else if (g.anim) placePiece(W, g, t);
    else if (g.p.sway) sway(g, t, g.riders);
    if (g.blink) { const left = blinkLeft(g.blink, t); g.on = left > 0; g.flash = left > 0 && left < .8; }
  }
}

// set every `when` piece straight to where its flags say (for checks and late joiners)
function settleStates(W) {
  for (const g of W.groups) if (g.states) g.states.forEach((w, i) => { g.u[i] = W.cond(w.flag) !== !!w.not ? 1 : 0; });
  for (const s of W.solids) if (s.door?.when) s.off = W.cond(s.door.when.flag ?? s.door.when) !== !!s.door.when.not;
}

/* ---------- local shape queries ---------- */
const out = [];                            // scratch: tops of one solid at one point
const rampY = (r, lz) => r.dy * clamp((lz - r.fa) / Math.max(.001, r.len - r.fa - r.fb), 0, 1);
const helixY = (s, f) => s.dy * clamp((Math.abs(f) - s.flat) / Math.max(.001, Math.abs(s.sweep) - 2 * s.flat), 0, 1);

// every angle of the spiral that passes over direction t
function turns(s, t, f) {
  const lo = Math.min(0, s.sweep), hi = Math.max(0, s.sweep);
  for (let n = Math.ceil((lo + s.a0 - t - 1e-6) / TAU); ; n++) { const v = t + TAU * n - s.a0; if (v > hi + 1e-6) break; f(clamp(v, lo, hi)); }
}

// fill `out` with the heights of the solid's upper face over (x, z); returns how many
function faces(s, x, z) {
  const dx = x - s.x, dz = z - s.z;
  let n = 0;
  if (s.kind === 'cell') {
    if (Math.abs(dx) <= s.sz / 2 + E && Math.abs(dz) <= s.sz / 2 + E) out[n++] = cellY(s, s.t, x, z);
  } else if (s.kind === 'rect') {
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
    if (lx >= -s.hw - E && lx <= s.hw + E && lz >= s.z0 - E && lz <= s.z1 + E) out[n++] = s.ramp ? s.y + rampY(s.ramp, lz) : s.tp ? s.y + tiltAt(s, lx, lz) : s.y;
  } else if (s.kind === 'round') {
    const d = Math.hypot(dx, dz);
    if (d >= s.r0 - E && d <= s.r1 + E) out[n++] = s.tp ? s.y + tiltAt(s, dx * s.c - dz * s.s, dx * s.s + dz * s.c) : s.y;
  } else if (s.kind === 'poly') {
    if (polyDistance(s.pts, dx * s.c - dz * s.s, dx * s.s + dz * s.c) <= E) out[n++] = s.y;
  } else {
    const d = Math.hypot(dx, dz);
    if (Math.abs(d - s.r) <= s.w / 2 + E) turns(s, Math.atan2(dx, dz) - s.yaw, f => out[n++] = s.y + helixY(s, f));
  }
  return n;
}

const under = (s, top) => s.kind === 'cell' ? out.b : s.lbase !== undefined ? s.g.y + s.lbase : s.bot !== undefined ? s.y + s.bot : top - s.thick;
const tiltAt = (s, lx, lz) => s.tp.h + s.tp.gx * lx + s.tp.gz * lz;

// signed distance from a point to a convex outline
function polyDistance(pts, x, z) {
  let inside = true, best = Infinity, sign = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ex = b[0] - a[0], ez = b[1] - a[1], px = x - a[0], pz = z - a[1];
    const side = Math.sign(ex * pz - ez * px);
    if (side) { if (!sign) sign = side; else if (side !== sign) inside = false; }
    const u = clamp((px * ex + pz * ez) / (ex * ex + ez * ez || 1), 0, 1);
    best = Math.min(best, Math.hypot(px - ex * u, pz - ez * u));
  }
  return inside ? -best : best;
}

// signed distance in plan from (x, z) to the footprint, and the upper faces at the nearest point
function reach(s, x, z) {
  const dx = x - s.x, dz = z - s.z;
  if (s.kind === 'cell') {                                     // cellY clamps, so these are the nearest point's
    out[0] = cellY(s, s.t, x, z); out.b = cellY(s, s.b, x, z); out.n = 1;
    const qx = Math.abs(dx) - s.sz / 2, qz = Math.abs(dz) - s.sz / 2;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
  }
  if (s.kind === 'rect') {
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = Math.abs(lx) - s.hw, qz = Math.abs(lz - (s.z0 + s.z1) / 2) - (s.z1 - s.z0) / 2;
    out[0] = s.ramp ? s.y + rampY(s.ramp, clamp(lz, s.z0, s.z1)) : s.tp ? s.y + tiltAt(s, clamp(lx, -s.hw, s.hw), clamp(lz, s.z0, s.z1)) : s.y; out.n = 1;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
  }
  if (s.kind === 'poly') { out[0] = s.y; out.n = 1; return polyDistance(s.pts, dx * s.c - dz * s.s, dx * s.s + dz * s.c); }
  const d = Math.hypot(dx, dz);
  if (s.kind === 'round') { out[0] = s.tp ? s.y + tiltAt(s, dx * s.c - dz * s.s, dx * s.s + dz * s.c) : s.y; out.n = 1; return s.r0 > 0 ? Math.max(d - s.r1, s.r0 - d) : d - s.r1; }
  const t = Math.atan2(dx, dz) - s.yaw, band = Math.abs(d - s.r) - s.w / 2;
  let n = 0;
  turns(s, t, f => out[n++] = s.y + helixY(s, f));
  out.n = n;
  if (n) return band;
  // just past an end of the spiral
  const a = t - s.a0, gap = e => Math.abs(Math.atan2(Math.sin(a - e), Math.cos(a - e))) * s.r;
  const g0 = gap(0), g1 = gap(s.sweep);
  out[0] = s.y + helixY(s, g0 < g1 ? 0 : s.sweep); out.n = 1;
  return Math.hypot(Math.max(band, 0), Math.min(g0, g1));
}

/* ---------- world queries ---------- */
// highest walkable top within [lo, hi] at a point, or null; returns { y, s }
function topIn(W, x, z, lo, hi, skip) {
  let best = -Infinity, hit = null;
  near(W, x, z, s => {
    if (!s.walk || (skip && skip(s))) return false;
    const n = faces(s, x, z);
    for (let k = 0; k < n; k++) if (out[k] >= lo && out[k] <= hi && out[k] > best) { best = out[k]; hit = s; }
    return false;
  });
  return hit ? { y: best, s: hit } : null;
}
const stands = (W, x, z, lo, hi) => near(W, x, z, s => { if (!s.walk) return false; const n = faces(s, x, z); for (let k = 0; k < n; k++) if (out[k] >= lo && out[k] <= hi) return true; return false; });

// is there solid material in the band (lo, hi) within r of the point? `from` allows moving out of an overlap
function blockedAt(W, x, z, r, lo, hi, from, skip) {
  return near(W, x, z, s => {
    if (skip && skip(s)) return false;
    const sd = reach(s, x, z);
    if (sd >= r - 1e-4) return false;
    let hit = false;
    for (let k = 0; k < out.n; k++) if (out[k] > lo + 1e-4 && under(s, out[k]) < hi - 1e-4) hit = true;
    if (!hit) return false;
    if (from) {
      const was = reach(s, from.x, from.z);
      if (was < r - 1e-4 && sd >= was - 1e-6) for (let k = 0; k < out.n; k++) if (out[k] > lo + 1e-4 && under(s, out[k]) < hi - 1e-4) return false;
    }
    return true;
  });
}

function inside(W, x, y, z) {
  return near(W, x, z, s => {
    if (reach(s, x, z) > 0) return false;
    for (let k = 0; k < out.n; k++) if (y < out[k] - 1e-3 && y > under(s, out[k]) + 1e-3) return true;
    return false;
  });
}

function ceilingAt(W, x, z, y) {
  let best = Infinity;
  near(W, x, z, s => {
    if (reach(s, x, z) > 0) return false;
    for (let k = 0; k < out.n; k++) { const u = under(s, out[k]); if (u >= y - 1e-3 && u < best) best = u; }
    return false;
  });
  return best;
}

const SWIM = .7;                              // how far under the surface a swimmer's feet hang
// a climb face: along (tx, tz) from a to b, and (nx, nz) out of the rock
const faceOf = p => {
  const dx = p.b[0] - p.a[0], dz = p.b[1] - p.a[1], len = Math.hypot(dx, dz) || 1;
  return { len, tx: dx / len, tz: dz / len, nx: Math.sin(p.yaw ?? 0), nz: Math.cos(p.yaw ?? 0) };
};
// a rope swing's way: an arc under the pivot from a (u 0) to b (u 1)
const swingAt = (p, u) => {
  const [px, py, pz] = p.pivot, a = [p.a[0] - px, p.a[1] - py, p.a[2] - pz], b = [p.b[0] - px, p.b[1] - py, p.b[2] - pz];
  const la = Math.hypot(...a), lb = Math.hypot(...b), v = a.map((q, i) => q + (b[i] - q) * u), lv = Math.hypot(...v) || 1, len = la + (lb - la) * u;
  return [px + v[0] / lv * len, py + v[1] / lv * len, pz + v[2] / lv * len];
};

const cache = new WeakMap();
const pure = map => { let W = cache.get(map); if (!W) cache.set(map, W = compile(map)); return W; };

/** every walkable height over (x, z) at floor time t, lowest first */
export function surfacesAt(map, x, z, t = 0) {
  const W = pure(map), list = [];
  animate(W, t);
  near(W, x, z, s => { if (s.walk) { const n = faces(s, x, z); for (let k = 0; k < n; k++) list.push({ y: out[k], piece: s.g.p }); } return false; });
  return list.sort((a, b) => a.y - b.y);
}

/* ================= the surface graph (routing and map checks) ================= */
const GS = .75, GI = 61, GW = GI * 2 + 1;
const cellKey = (i, j) => (i + GI) * GW + j + GI;

function solidExtent(W) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const s of W.solids) { if (!s.walk) continue; const b = bbox(s); x0 = Math.min(x0, b[0]); z0 = Math.min(z0, b[1]); x1 = Math.max(x1, b[2]); z1 = Math.max(z1, b[3]); }
  if (W.land) { x0 = Math.min(x0, W.land.x0); z0 = Math.min(z0, W.land.z0); x1 = Math.max(x1, W.land.x1); z1 = Math.max(z1, W.land.z1); }
  return [clamp(x0, -BOUND, BOUND), clamp(z0, -BOUND, BOUND), clamp(x1, -BOUND, BOUND), clamp(z1, -BOUND, BOUND)];
}

const newGraph = W => ({ W, x: [], y: [], z: [], open: [], tag: [], cells: new Map(), links: new Map(), count: 0 });
function addNode(G, i, j, y, open, tag) {
  const k = cellKey(i, j);
  let list = G.cells.get(k);
  if (!list) G.cells.set(k, list = []);
  for (const n of list) if (Math.abs(G.y[n] - y) < .3 && G.tag[n] === tag) return n;
  const n = G.count++;
  G.x[n] = i * GS; G.y[n] = y; G.z[n] = j * GS; G.open[n] = open; G.tag[n] = tag; list.push(n);
  return n;
}
const link = (G, a, b) => { let l = G.links.get(a); if (!l) G.links.set(a, l = []); l.push(b); };

// can a goblin stand here? (open ledges only need their middle supported)
function standable(W, x, z, y, open, skip) {
  if (blockedAt(W, x, z, RAD, y + KERB, y + TALL, null, skip)) return false;
  if (open) return true;
  for (const [a, b] of SAMPLES) if (!stands(W, x + a, z + b, y - STEP, y + STEP)) return false;
  return true;
}

// sample the walkable tops of some solids into graph nodes
function sample(G, solids, skipBlock, tag, ids, railed) {
  const W = G.W, seen = new Set();
  for (const s of solids) {
    if (!s.walk || !s.g.on) continue;
    const [x0, z0, x1, z1] = bbox(s);
    for (let i = Math.ceil(x0 / GS - .01); i <= Math.floor(x1 / GS + .01); i++) for (let j = Math.ceil(z0 / GS - .01); j <= Math.floor(z1 / GS + .01); j++) {
      const x = i * GS, z = j * GS, n = faces(s, x, z);
      if (!n) continue;
      const ys = out.slice(0, n);
      for (const y of ys) {
        const key = cellKey(i, j) + ':' + Math.round(y * 4);
        if (seen.has(key)) continue;
        seen.add(key);
        if (standable(W, x, z, y, s.open && !railed, skipBlock)) { const id = addNode(G, i, j, y, s.open, tag); ids?.push(id); }
      }
    }
  }
}

// Land goes into a graph straight from its grid. `hops` (the player's graph, not the monsters') also marks
// ledges you may walk off (land's version of an open edge) and links the ledges you can hop up.
function sampleLand(G, skip, hops) {
  const W = G.W, land = W.land;
  if (!land) return;
  const ids = [], far = new Set();
  for (let i = Math.ceil(land.x0 / GS); i <= Math.floor(land.x1 / GS); i++) for (let j = Math.ceil(land.z0 / GS); j <= Math.floor(land.z1 / GS); j++) {
    const x = i * GS, z = j * GS, list = land.col(x, z);
    if (!list) continue;
    // is any piece about? if not, the land alone answers, much faster
    const busy = W.grid.has(hk(hc(x), hc(z))) || W.dyn.some(g => g.solids.length && (g.x - x) * (g.x - x) + (g.z - z) * (g.z - z) <= g.rad * g.rad);
    for (const s of list) {
      if (!s.walk) continue;
      const y = cellY(s, s.t, x, z);
      let ok = true;
      if (busy) ok = standable(W, x, z, y, false, skip);
      else {
        for (let k = 0; k < 5 && ok; k++) if (!land.floor(x + SAMPLES[k][0], z + SAMPLES[k][1], y - STEP, y + STEP)) ok = false;
        // headroom: only the cells within a goblin's radius can get in the way (four at most)
        const i1 = Math.min(land.nx - 1, Math.floor((x + RAD - land.x0) / land.c)), j1 = Math.min(land.nz - 1, Math.floor((z + RAD - land.z0) / land.c));
        for (let ci = Math.max(0, Math.floor((x - RAD - land.x0) / land.c)); ci <= i1 && ok; ci++) for (let cj = Math.max(0, Math.floor((z - RAD - land.z0) / land.c)); cj <= j1 && ok; cj++) {
          const near_ = land.grid[ci * land.nz + cj];
          if (near_) for (const o of near_) if (o.y > y + KERB && reach(o, x, z) < RAD - 1e-4 && out[0] > y + KERB + 1e-4 && out.b < y + TALL - 1e-4) { ok = false; break; }
        }
      }
      if (!ok) continue;
      const n = addNode(G, i, j, y, false, 0);
      ids.push(n);
      if (!busy) (G.pure ??= new Set()).add(n);
      if (s.surf === 'slide') (G.slide ??= new Set()).add(n);
    }
  }
  if (!hops) return;
  const floorAt = (x, z, lo, hi) => stands(W, x, z, lo, hi);
  for (const n of ids) {
    const x = G.x[n], y = G.y[n], z = G.z[n];
    // a ledge: just past here the ground is somewhere below, not far
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const px = x + dx * GS, pz = z + dz * GS;
      if (!floorAt(px, pz, y - STEP, y + STEP) && floorAt(px, pz, y - DROP, y - STEP) && !blockedAt(W, px, pz, .2, y + KERB, y + TALL, null, skip)) { G.open[n] = true; break; }
    }
    // a ledge above you that one hop reaches
    nodesNear(G, x, z, 1.6, (b, d) => {
      const up = G.y[b] - y;
      if (up <= .47 || up > 1.0 || d > 1.6 || d < .5 || far.has(b * 100000 + n)) return;
      if (blockedAt(W, (x + G.x[b]) / 2, (z + G.z[b]) / 2, .2, G.y[b] + KERB, G.y[b] + TALL, null, skip)) return;
      link(G, n, b);
    });
  }
}

const walkEdge = (G, a, b, diag, skip) => {
  if (Math.abs(G.y[a] - G.y[b]) > (diag ? .57 : .47)) return false;
  if (G.slide && G.y[b] > G.y[a] + .02 && (G.slide.has(a) || G.slide.has(b))) return false;    // slides only go down
  const x = (G.x[a] + G.x[b]) / 2, z = (G.z[a] + G.z[b]) / 2, y = (G.y[a] + G.y[b]) / 2;
  // the monsters' graph on land remembers every answer until a flag changes (L.walk still has the last word)
  const key = G.memo ? a * 65536 + b : null;
  let ok = key === null ? undefined : G.memo.get(key);
  if (ok === undefined) { ok = stands(G.W, x, z, y - STEP, y + STEP) && !blockedAt(G.W, x, z, RAD, y + KERB, y + TALL, null, skip); if (key !== null) G.memo.set(key, ok); }
  return ok;
};

function nodesNear(G, x, z, r, f) {
  const k = Math.ceil(r / GS), ci = Math.round(x / GS), cj = Math.round(z / GS);
  for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) {
    if (Math.abs(i) > GI || Math.abs(j) > GI) continue;
    const list = G.cells.get(cellKey(i, j));
    if (list) for (const n of list) f(n, Math.hypot(G.x[n] - x, G.z[n] - z));
  }
}

function closestNode(G, x, y, z, r = 2.5) {
  let best = -1, score = Infinity;
  for (let grow = r; grow <= r * 4 && best < 0; grow *= 2) nodesNear(G, x, z, grow, (n, d) => { const v = d + Math.abs(G.y[n] - y) * 3; if (v < score) { score = v; best = n; } });
  return best;
}

// A* (or a flood when there is no goal). cost(n) scales a step into node n.
function search(G, from, goal, { skip, cost, stop } = {}) {
  const best = new Map([[from, 0]]), back = new Map(), heap = [[0, from]], done = new Set();
  const h = n => goal === undefined ? 0 : Math.hypot(G.x[n] - G.x[goal], G.z[n] - G.z[goal], G.y[n] - G.y[goal]);
  const push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top; };
  let closest = from, ch = h(from);
  const relax = (a, b, len) => {
    const g = best.get(a) + len * (cost ? cost(b) : 1);
    if (g < (best.get(b) ?? Infinity)) { best.set(b, g); back.set(b, a); push(g + h(b), b); }
  };
  while (heap.length) {
    const a = pop()[1];
    if (done.has(a)) continue;
    done.add(a);
    if (a === goal || stop?.(a)) return { found: a, back, done };
    if (goal !== undefined && h(a) < ch) { ch = h(a); closest = a; }
    const ci = Math.round(G.x[a] / GS), cj = Math.round(G.z[a] / GS);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const list = G.cells.get(cellKey(ci + di, cj + dj));
      if (list) for (const b of list) {
        if (done.has(b) || (G.tag[a] && G.tag[b] && G.tag[a] !== G.tag[b])) continue;
        if (walkEdge(G, a, b, di && dj, skip)) relax(a, b, GS * (di && dj ? 1.414 : 1));
      }
    }
    for (const b of G.links.get(a) ?? []) if (!done.has(b)) relax(a, b, Math.hypot(G.x[a] - G.x[b], G.y[a] - G.y[b], G.z[a] - G.z[b]));
  }
  return { found: -1, back, done, closest };
}
const trail = (back, n) => { const p = [n]; while (back.has(n)) p.push(n = back.get(n)); return p.reverse(); };

// the graph a player can cross: walking, lifts, pads, hops and drops off open ledges
function playerGraph(W) {
  const G = newGraph(W), gates = s => s.gate, movers = W.groups.filter(g => g.move), held = [];
  for (const g of W.dyn) if (g.blink) { g.on = true; g.held = true; held.push(g); }
  // a copy of every lift at its far end, so the landings at both ends are supported
  const ghosts = movers.map(g => {
    const to = g.move.to, ghost = { ...g, x: g.home.x + to[0], y: g.home.y + to[1], z: g.home.z + to[2], on: true, move: null, solids: [], dyn: true };
    ghost.solids = g.solids.map(s => { const c = { ...s, g: ghost }; place(c); return c; });
    setGroup(g, g.home.x, g.home.y, g.home.z, g.home.yaw);
    return ghost;
  });
  W.dyn.push(...ghosts);
  const moving = s => !!s.g.move || ghosts.includes(s.g);
  sample(G, W.solids.filter(s => !s.gate && !s.g.move), gates, 0);
  sampleLand(G, gates, true);
  movers.forEach((g, m) => {
    for (const [end, grp] of [[1, g], [2, ghosts[m]]]) {
      const ids = [];
      sample(G, grp.solids, s => gates(s) || (moving(s) && s.g !== grp), m * 2 + end, ids);
      if (end === 1) g.nodes = ids; else {
        const to = g.move.to;
        for (const a of g.nodes) nodesNear(G, G.x[a] + to[0], G.z[a] + to[2], 1, (b, d) => { if (G.tag[b] === m * 2 + 2 && d < .8 && Math.abs(G.y[b] - G.y[a] - to[1]) < .3) { link(G, a, b); link(G, b, a); } });
      }
    }
  });
  // lift nodes step on and off the ground at either end
  for (let n = 0; n < G.count; n++) if (G.tag[n]) nodesNear(G, G.x[n], G.z[n], 1.6, (b, d) => {
    if (G.tag[b] || d > 1.6 || Math.abs(G.y[b] - G.y[n]) > .47) return;
    const x = (G.x[n] + G.x[b]) / 2, z = (G.z[n] + G.z[b]) / 2;
    if (stands(W, x, z, G.y[n] - STEP, G.y[n] + STEP) && !blockedAt(W, x, z, RAD, G.y[n] + STEP, G.y[n] + TALL, null, s => gates(s) || moving(s))) { link(G, n, b); link(G, b, n); }
  });
  for (const { g, p } of W.pads) {
    const to = closestNode(G, p.to[0], p.to[1], p.to[2], 1.5);
    const r = p.r ?? 1.1;
    if (to >= 0 && Math.abs(G.y[to] - p.to[1]) < .6) nodesNear(G, g.x, g.z, r, (n, d) => { if (d <= r && Math.abs(G.y[n] - g.y) < .6) link(G, n, to); });
  }
  // hops between open ledges (gap <= 2, rise <= .8) and drops off them
  for (let a = 0; a < G.count; a++) if (G.open[a]) nodesNear(G, G.x[a], G.z[a], 3.4, (b, d) => {
    const up = G.y[b] - G.y[a], drop = up < -STEP;
    if (d > (drop ? 2.8 : 3.4) || d < 1 || up > .8 || (!G.open[b] && !drop)) return;
    if (!drop) {                                       // measure the hole actually jumped
      const n = Math.ceil(d / .1), lo = Math.min(G.y[a], G.y[b]) - STEP, hi = Math.max(G.y[a], G.y[b]) + STEP;
      let hole = 0;
      for (let i = 1; i < n; i++) if (!stands(W, G.x[a] + (G.x[b] - G.x[a]) * i / n, G.z[a] + (G.z[b] - G.z[a]) * i / n, lo, hi)) hole += d / n;
      if (hole > 2.05) return;
    }
    for (const k of [.3, .5, .7]) if (blockedAt(W, G.x[a] + (G.x[b] - G.x[a]) * k, G.z[a] + (G.z[b] - G.z[a]) * k, .2, G.y[a] + 1, G.y[a] + TALL, null, gates)) return;
    link(G, a, b);
  });
  W.dyn.length -= ghosts.length;
  for (const g of held) g.held = false;
  G.ghosts = ghosts;
  return G;
}

// run f with the graph's lift copies in place
function withGraph(G, f) {
  const W = G.W, held = [];
  for (const g of W.dyn) if (g.blink) { g.on = true; g.held = true; held.push(g); }
  W.dyn.push(...G.ghosts);
  try { return f(); } finally { W.dyn.length -= G.ghosts.length; for (const g of held) g.held = false; }
}

/* ================= map checks ================= */
const SKIP_GATES = s => s.gate;
const fmt = (x, y, z) => `(${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`;
const label = g => g.p.id ?? `${g.p.k ?? 'gate'}#${g.n}${g.p.castle ? ' (castle)' : ''}`;

/** problems with a map: limits, bounds, and (climb maps) start -> t1 -> t2 -> t3 -> exit. [] is good. */
export function validateMap(map, { castlePieces } = {}) {
  const errs = [], err = t => { if (!errs.includes(t) && errs.length < 60) errs.push(t); };
  if (!map || !Array.isArray(map.pieces)) return ['map has no pieces[]'];
  if (!map.start) err('map has no start');
  const floorY = map.floorY;
  if (!Number.isFinite(floorY)) err('map has no floorY');
  const W = compile(map, castlePieces);
  const climb = !!map.terraces;

  for (const p of map.pieces) {
    const name = p.id ?? p.k;
    if (!KINDS.includes(p.k)) { err(`unknown piece kind '${p.k}'`); continue; }
    checkPiece(map, p, name, err);
    if ((p.k === 'ramp' || p.k === 'path' || p.k === 'helix') && !(p.w >= 3)) err(`${name}: width ${p.w} is under 3`);
    const slope = (dy, L, fa, fb, at) => {
      const run = L - fa - fb;
      if (Math.abs(dy) < 1e-6) return;
      if (run <= 0 || run < 2 * Math.abs(dy) - 1e-4) err(`${name}: slope over .5 at ${at} (rise ${dy.toFixed(2)} in ${Math.max(0, run).toFixed(2)})`);
    };
    if (p.k === 'ramp') slope(p.b[1] - p.a[1], Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]), p.flatA ?? 0, p.flatB ?? 0, fmt(...p.a));
    if (p.k === 'path') for (let i = 0; i + 1 < p.pts.length; i++) { const a = p.pts[i], b = p.pts[i + 1], q = .7 * p.w; slope(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]), i > 0 ? q : 0, i + 2 < p.pts.length ? q : 0, `segment ${i} ${fmt(...a)}`); }
    if (p.k === 'helix') {
      const run = Math.abs(p.sweep) - 2 * (p.flat ?? .25), dy = Math.abs(p.y1 - p.y0);
      slope(dy, run * p.r, 0, 0, 'the spiral');
      if (Math.abs(p.sweep) > TAU - p.w / p.r && dy * TAU / run < 4.5 - 1e-4) err(`${name}: spiral rises ${(dy * TAU / run).toFixed(2)} a turn, needs 4.5`);
    }
    if (p.k === 'pad' && !(p.to?.length === 3)) err(`${name}: pad has no 'to'`);
  }

  checkExtras(map, err);
  checkLand(map, err);
  checkTravel(map, err);
  animate(W, 0); settleStates(W);

  // bounds and floor
  let lowest = Infinity, highest = -Infinity;
  for (const g of W.groups) for (const s of g.solids) {
    if (!s.walk) continue;
    const b = bbox(s), to = g.move?.to ?? [0, 0, 0];
    const dy = s.ramp ? s.ramp.dy : s.kind === 'helix' ? s.dy : 0;
    const y0 = s.y + Math.min(0, dy) + Math.min(0, to[1]), y1 = s.y + Math.max(0, dy) + Math.max(0, to[1]);
    lowest = Math.min(lowest, y0); highest = Math.max(highest, y1);
    const lim = BOUND + .05;
    if (Math.min(b[0], b[0] + to[0]) < -lim || Math.min(b[1], b[1] + to[2]) < -lim || Math.max(b[2], b[2] + to[0]) > lim || Math.max(b[3], b[3] + to[2]) > lim) err(`${label(g)}: leaves the x,z bounds of +-45`);
    if (y0 < -40 || y1 > 60) err(`${label(g)}: height outside -40..60`);
  }
  if (Number.isFinite(floorY) && lowest < Infinity && floorY > lowest - 3 + 1e-4) err(`floorY ${floorY} must be at least 3 under the lowest floor (${lowest.toFixed(1)})`);

  // two floors over one spot differ by <= .45 or >= 3.5
  const found = new Set();
  const [ex0, ez0, ex1, ez1] = solidExtent(W);
  const overlap = () => {
    for (let x = Math.ceil(ex0 * 2) / 2 + .013; x <= ex1; x += .5) for (let z = Math.ceil(ez0 * 2) / 2 + .017; z <= ez1; z += .5) {
      const tops = [];
      near(W, x, z, s => {
        if (!s.walk || s.gate || s.g.carrier || s.g.lift || s.g.p.tilt || s.g.p.float || s.g.p.sway) return false;   // moving floors are judged by the walk, not here
        const dx = x - s.x, dz = z - s.z;           // only clearly inside, so touching edges do not count
        if (s.kind === 'cell' && (Math.abs(dx) > s.sz / 2 - .03 || Math.abs(dz) > s.sz / 2 - .03 || near(W, x, z, o => o.kind !== 'cell' && reach(o, x, z) <= 0 && out[0] > cellY(s, s.t, x, z) + .05 && under(o, out[0]) < cellY(s, s.t, x, z) + .05))) return false;     // buried under a piece is not a floor
        if (s.kind === 'rect') { const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.hw - .05 || lz < s.z0 + .05 || lz > s.z1 - .05) return false; }
        if (s.kind === 'poly' && reach(s, x, z) > -.05) return false;
        const n = faces(s, x, z); for (let k = 0; k < n; k++) tops.push([out[k], s.g]);
        return false;
      });
      for (let a = 0; a < tops.length; a++) for (let b = a + 1; b < tops.length; b++) {
        const d = Math.abs(tops[a][0] - tops[b][0]);
        if (d > .46 && d < 3.5 - 1e-3) {
          const key = tops[a][1].n + '/' + tops[b][1].n;
          if (!found.has(key)) { found.add(key); err(`${label(tops[a][1])} and ${label(tops[b][1])} are ${d.toFixed(2)} apart over ${fmt(x, Math.max(tops[a][0], tops[b][0]), z)} (need <= .45 or >= 3.5)`); }
        }
      }
    }
  };
  for (const g of W.dyn) if (g.blink) g.on = true;
  for (const end_ of [1, 0]) {                        // lifts at their far end, then at home; switched pieces both ways
    W.flagSet = new Set(end_ ? map.flags ?? [] : []); settleStates(W); animate(W, 0);
    for (const g of W.dyn) if (g.move) { const h = g.home, to = g.move.to; setGroup(g, h.x + to[0] * end_, h.y + to[1] * end_, h.z + to[2] * end_, h.yaw); }
    for (const g of W.dyn) if (g.blink) g.on = true;
    overlap();
  }

  // ramp and path ends meet their deck at the same height
  const end = (g, x, y, z, dx, dz) => {
    let same = false, off = null;
    for (const k of [0, .35]) near(W, x + dx * k, z + dz * k, s => {
      if (!s.walk || s.g === g) return false;
      const n = faces(s, x + dx * k, z + dz * k);
      for (let q = 0; q < n; q++) { const d = Math.abs(out[q] - y); if (d <= .1) same = true; else if (d < 1.5) off = out[q]; }
      return false;
    });
    if (!same && off !== null) err(`${label(g)}: end at ${fmt(x, y, z)} meets a floor at y ${off.toFixed(2)}`);
  };
  for (const g of W.groups) {
    const p = g.p;
    if (p.open || p.move || p.when || (p.k !== 'ramp' && p.k !== 'path' && p.k !== 'stairs' && p.k !== 'bridge')) continue;
    const P = p.k === 'ramp' || p.k === 'bridge' ? [p.a, p.b] : p.pts, n = P.length - 1;
    for (const [a, b] of [[P[0], P[1]], [P[n], P[n - 1]]]) { const L = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1; end(g, a[0], a[1], a[2], (a[0] - b[0]) / L, (a[2] - b[2]) / L); }
  }

  // things that must stand on a floor
  const floored = (pt, what, tol = .5) => { if (pt && !stands(W, pt[0], pt[2], pt[1] - tol, pt[1] + tol)) err(`${what} ${fmt(...pt)} is not on a floor`); };
  animate(W, 0);
  floored(map.start, 'start');
  if (climb) { floored(map.exit, 'exit'); if (!map.exit) err('climb map has no exit'); }
  (map.checkpoints ?? []).forEach((c, i) => floored(c, `checkpoint ${i}`));
  for (const d of map.gates ?? []) floored([d.x, d.y, d.z], `gate ${d.id}`);
  for (const { p } of W.pads) { floored([p.x, p.y, p.z], 'pad'); if (p.to) floored(p.to, 'pad landing'); }
  for (const { p } of W.climbs) if (p.y1 > p.y0 && p.a?.length === 2 && p.b?.length === 2) {
    const f = faceOf(p), mid = f.len / 2, x = p.a[0] + f.tx * mid, z = p.a[1] + f.tz * mid;
    floored([x + f.nx * .55, p.y0, z + f.nz * .55], 'climb foot'); floored([x - f.nx * .9, p.y1, z - f.nz * .9], 'climb head');
  }
  for (const { p } of W.swings) if (point(p.pivot) && point(p.a) && point(p.b)) {
    floored(p.a, 'swing start'); floored(p.b, 'swing end');
    for (let u = .15; u < .9; u += .05) { const q = swingAt(p, u); if (inside(W, q[0], q[1] + .6, q[2])) { err(`${p.id ?? 'vineswing'}: the swing passes through rock at ${fmt(...q)}`); break; } }
  }
  for (const { p } of W.lifts.map(g => ({ p: g.p }))) if (p.pts) for (const q of [...p.pts]) if (Math.abs(q[0]) > BOUND || Math.abs(q[2]) > BOUND) err(`lift ${p.id ?? ''}: path leaves +-45`);
  const beside = (q, yaw, d) => [q[0] + Math.sin(yaw ?? 0) * d, q[1], q[2] + Math.cos(yaw ?? 0) * d];
  for (const { p } of W.ladders) if (p.y1 > p.y0) { floored(beside([p.x, p.y0, p.z], p.yaw, .5), 'ladder foot'); floored(beside([p.x, p.y1, p.z], p.yaw, -.8), 'ladder head'); }
  for (const { p } of W.zips) if (point(p.a) && point(p.b)) { floored(p.a, 'zip start'); floored(p.b, 'zip end'); }
  for (const { p } of W.doors) if (point(p.a) && point(p.b)) { floored(beside(p.a, p.ayaw, 1.25), 'door a'); floored(beside(p.b, p.byaw, 1.25), 'door b'); }

  if (map.sites) {                                    // story maps: sites, not three terraces (mapcheck does the rest)
    for (const [id, q] of Object.entries(map.sites)) floored([q.x, q.y, q.z], `site ${id}`, .2);
    (map.secrets ?? []).forEach((c, i) => floored(c, `secret ${i}`));
    (map.chests ?? []).forEach((c, i) => floored(c, `chest ${i}`));
    return errs;
  }
  if (!climb) return errs;

  // terraces: big, flat and clear
  if (map.terraces.length !== 3) err(`needs 3 terraces, has ${map.terraces.length}`);
  for (const t of map.terraces) {
    if (t.w < 17.9 || t.d < 17.9) err(`terrace ${t.id}: ${t.w}x${t.d} is under 18x18`);
    let bad = 0;
    for (let x = t.x - t.w / 2 + .75; x <= t.x + t.w / 2 - .7; x += 1.5) for (let z = t.z - t.d / 2 + .75; z <= t.z + t.d / 2 - .7; z += 1.5)
      if (!stands(W, x, z, t.y - .05, t.y + .05) || blockedAt(W, x, z, .4, t.y + .06, t.y + TALL, null, SKIP_GATES)) bad++;
    if (bad) err(`terrace ${t.id}: ${bad} spots are missing floor or have something on them`);
  }
  if (map.exit) {
    const [x0, y, z0] = map.exit; let bad = 0;
    for (let x = x0 - 6.5; x <= x0 + 6.6; x += 1.625) for (let z = z0 - 6.5; z <= z0 + 6.6; z += 1.625) if (!stands(W, x, z, y - .05, y + .05) || blockedAt(W, x, z, .4, y + .06, y + 3, null, SKIP_GATES)) bad++;
    if (bad) err(`exit plaza is not a clear flat 13.5x13.5 (${bad} bad spots)`);
  }

  // reachability, in order
  if (!map.start || !map.exit) return errs;
  const G = playerGraph(W);
  withGraph(G, () => {
    const inT = t => n => Math.abs(G.y[n] - t.y) < .3 && Math.abs(G.x[n] - t.x) <= t.w / 2 - 1 && Math.abs(G.z[n] - t.z) <= t.d / 2 - 1;
    const nearPt = (p, r) => n => Math.hypot(G.x[n] - p[0], G.z[n] - p[2]) <= r && Math.abs(G.y[n] - p[1]) < .7;
    const first = closestNode(G, ...map.start);
    if (first < 0) { err('nothing to stand on near the start'); return; }
    const legs = [...map.terraces.map(t => [t.id, inT(t)]), ['the exit', nearPt(map.exit, 1.6)]];
    let from = first, fromName = 'start', route = [];
    for (const [name, test] of legs) {
      const res = search(G, from, undefined, { skip: SKIP_GATES, stop: test, cost: n => narrow(W, G, n) ? 6 : 1 });
      if (res.found < 0) { err(`${name} is not reachable from ${fromName}`); return; }
      route.push(...trail(res.back, res.found));
      from = res.found; fromName = name;
    }
    let thin = 0, at = -1;
    for (const n of route) if (narrow(W, G, n)) { thin += GS; at = n; }
    if (thin > 2.3) err(`main route uses ways narrower than 4 (near ${fmt(G.x[at], G.y[at], G.z[at])})`);
    const all = search(G, first, undefined, { skip: SKIP_GATES }).done;
    const some = test => { for (const n of all) if (test(n)) return true; return false; };
    (map.secrets ?? []).forEach((s, i) => { if (!some(nearPt(s, 1.6))) err(`secret ${i} ${fmt(...s)} is not reachable`); });
    (map.checkpoints ?? []).forEach((s, i) => { if (!some(nearPt(s, 2))) err(`checkpoint ${i} ${fmt(...s)} is not reachable`); });
  });
  return errs;
}

const KINDS = ['deck', 'disc', 'ramp', 'path', 'helix', 'block', 'column', 'pad', 'room', 'wall', 'arch', 'stairs', 'bridge', 'ladder', 'zip', 'door', 'lift', 'climb', 'vineswing'];
const point = q => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite);

function checkPiece(map, p, name, err) {
  const flags = [...[].concat(p.when ?? []).flatMap(w => [].concat(w.flag ?? [])), ...[p.run, p.freeze, p.belt?.flip, p.tilt?.flag].filter(Boolean)];
  for (const f of flags) if (!(map.flags ?? []).includes(f)) err(`${name}: unknown flag '${f}'`);
  if (p.float && !(map.volumes ?? []).some(v => v.k === 'water' && v.id === p.float.water)) err(`${name}: floats on unknown water '${p.float.water}'`);
  if (p.k === 'room') {
    if (!(p.w >= 4 && p.d >= 4)) err(`${name}: room under 4x4`);
    const y = (p.yaw ?? 0) / (Math.PI / 2); if (Math.abs(y - Math.round(y)) > .01) err(`${name}: room yaw must be a multiple of PI/2`);
    if ((p.h ?? 4) < 3.5) err(`${name}: room height under 3.5`);
    for (const d of p.doors ?? []) {
      if (!(p.walls ?? 'nesw').includes(d.side)) err(`${name}: door on a missing wall '${d.side}'`);
      const half = (d.side === 'n' || d.side === 's' ? p.w : p.d) / 2;
      if (Math.abs(d.at ?? 0) + (d.w ?? 3) / 2 > half - .3) err(`${name}: door on side ${d.side} runs past the corner`);
      if ((d.w ?? 3) < 2 || (d.h ?? 3) < 2.2) err(`${name}: door too small`);
    }
  }
  if (p.k === 'wall' && !(point(p.a) && point(p.b))) err(`${name}: wall needs a and b`);
  if (p.k === 'stairs' || p.k === 'bridge') {
    if (!((p.w ?? 3) >= 2.4)) err(`${name}: width ${p.w} is under 2.4`);
    const P = p.k === 'bridge' ? [p.a, p.b] : p.pts;
    if (!P?.every(point)) { err(`${name}: bad points`); return; }
    for (let i = 0; i + 1 < P.length; i++) {
      const run = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][2] - P[i][2]), rise = Math.abs(P[i + 1][1] - P[i][1]) + (p.k === 'bridge' ? 4 * (p.sag ?? .4) : 0);
      const flat = p.k === 'stairs' ? (c => c[i] + c[i + 1])(stairCuts(P, p.w ?? 3).cut) : 0;
      if (rise > .6 * Math.max(.01, run - flat) + 1e-4) err(`${name}: slope over .6 (rise ${rise.toFixed(2)} in ${(run - flat).toFixed(2)})`);
    }
  }
  if (p.k === 'ladder' && !(p.y1 > p.y0)) err(`${name}: ladder needs y1 above y0`);
  if (p.k === 'zip' && !(point(p.a) && point(p.b) && (p.winch || p.b[1] < p.a[1]))) err(`${name}: a zip line runs downhill from a to b`);
  if (p.k === 'door' && !(point(p.a) && point(p.b))) err(`${name}: door needs a and b`);
  if (p.k === 'lift' && !((point(p.to) || (p.pts?.length && p.pts.every(point))) && p.w >= 2 && p.d >= 2)) err(`${name}: lift needs w, d >= 2 and to`);
  if (p.k === 'climb' && !(p.a?.length === 2 && p.b?.length === 2 && p.y1 > p.y0 && Number.isFinite(p.yaw))) err(`${name}: climb needs a, b as [x, z], y1 above y0 and yaw`);
  if (p.k === 'vineswing' && !(point(p.pivot) && point(p.a) && point(p.b) && p.pivot[1] > Math.max(p.a[1], p.b[1]) + 1)) err(`${name}: vineswing needs a pivot above a and b`);
  if (p.k === 'pad' && p.every !== undefined && !(p.every >= 1)) err(`${name}: a pad beat is at least 1 s`);
  if (p.cycle && !(p.cycle.open > 0 && p.cycle.shut > 0)) err(`${name}: cycle needs open and shut`);
  if (p.tilt && (p.tilt.max ?? .3) > ((p.tilt.pivot ?? 'c') === 'c' ? .3 : .5) + 1e-6) err(`${name}: tilt max too steep`);
}

// nothing that carries a goblin may take it through solid land (the ride ignores walls)
function checkTravel(map, err) {
  const land = map.land && map.land.box && map.land.ops ? landOf(map) : null;
  if (!land) return;
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const through = (name, pts, skip = 1.6) => {
    const ends = [pts[0], pts[pts.length - 1]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], n = Math.ceil(dist(a, b) / .4) || 1;
      for (let k = 0; k <= n; k++) {
        const q = [0, 1, 2].map(c => a[c] + (b[c] - a[c]) * k / n);
        if (ends.some(e => dist(q, e) < skip)) continue;
        if (land.solidAt(q[0], q[1] + .5, q[2]) || land.solidAt(q[0], q[1] + 1.2, q[2])) { err(`${name}: the way runs through solid land near ${fmt(...q)}`); return; }
      }
    }
  };
  (map.pieces ?? []).forEach((p, i) => {
    const name = `piece ${i} (${p.k}${p.id ? ' ' + p.id : ''})`;
    if (p.k === 'zip' && p.a && p.b) through(name, [p.a, p.b]);
    else if (p.k === 'lift' && (p.pts || p.to)) through(name, p.pts ? [[p.x, p.y, p.z], ...p.pts] : [[p.x, p.y, p.z], [p.x + p.to[0], p.y + p.to[1], p.z + p.to[2]]]);
    else if (p.k === 'vineswing' && p.pivot) through(name, Array.from({ length: 13 }, (_, k) => swingAt(p, k / 12)));
    else if (p.k === 'pad' && p.to) {                  // the same arc launch() throws you on
      const apex = Math.max(p.y, p.to[1]) + (p.h ?? 3), v = Math.sqrt(2 * GRAV * (apex - p.y)), T_ = v / GRAV + Math.sqrt(2 * (apex - p.to[1]) / GRAV);
      through(name, Array.from({ length: 25 }, (_, k) => { const u = k / 24, t = T_ * u; return [p.x + (p.to[0] - p.x) * u, p.y + v * t - GRAV / 2 * t * t, p.z + (p.to[2] - p.z) * u]; }));
    } else if (p.k === 'climb' && p.a && p.b) {
      const f = faceOf(p);
      for (let u = .2; u <= f.len - .2 + 1e-6; u += .8) {
        const x = p.a[0] + f.tx * u + f.nx * .42, z = p.a[1] + f.tz * u + f.nz * .42;
        for (let y = p.y0; y <= p.y1; y += .5) if (land.solidAt(x, y + 1.2, z) || land.solidAt(x, y + .5, z) && y > p.y0 + .5) { err(`${name}: climbing it goes into solid land near ${fmt(x, y, z)}`); return; }
      }
    }
  });
}

function checkExtras(map, err) {
  const flags = map.flags ?? [];
  if (flags.length > 30) err(`${flags.length} flags, the wire holds 30`);
  for (const s of map.switches ?? []) { if (!flags.includes(s.flag)) err(`switch: unknown flag '${s.flag}'`); if (!SWITCHES.includes(s.k)) err(`switch: unknown kind '${s.k}'`); if (!point(s.at)) err('switch: bad position'); }
  for (const l of map.lights ?? []) if (l.flag && !flags.includes(l.flag)) err(`light: unknown flag '${l.flag}'`);
  for (const v of map.volumes ?? []) {
    if (!VOLUMES.includes(v.k)) err(`unknown volume kind '${v.k}'`);
    if (v.k === 'strike') {
      if (map.id && map.id !== 'chess' && map.id !== 'anvil') err('falling strikes are only for chess and anvil');
      if (!map.sites?.[v.site]) err(`strike: unknown site '${v.site}'`);
      if (!v.squares?.every(q => q.length === 4)) err('strike: squares are [x,y,z,r]');
    }
    if (v.k === 'water' && !(v.id && v.levels?.length >= 1)) err('water needs id and levels');
    if (v.k === 'water' && v.deep !== undefined && !['reset', 'slow', 'swim', 'wade'].includes(v.deep)) err(`water: unknown deep '${v.deep}'`);
    if (v.k === 'veil' && !(v.w > 0 && v.d > 0 && v.h > 0)) err('veil needs w, h, d');
  }
  for (const c of map.clocks ?? []) if (!flags.includes(c.flag) || !(c.period > 0 && c.on > 0)) err(`clock: needs a known flag, period and on ('${c.flag}')`);
  if (map.sites && map.hazard) err('story maps set hazard = null');
}

// is this node only held up by a way narrower than 4?
function narrow(W, G, n) {
  const x = G.x[n], z = G.z[n], y = G.y[n];
  let wide = false, thin = false;
  near(W, x, z, s => {
    if (!s.walk) return false;
    const k = faces(s, x, z);
    for (let q = 0; q < k; q++) if (Math.abs(out[q] - y) < .45) { if ((s.kind === 'helix' || s.ramp) && s.w < 4) thin = true; else if (s.part !== 'land' || s.w >= 4) wide = true; }
    return false;
  });
  return thin && !wide;
}

/* ================= the route graph of a whole map, mechanics and all ================= */
/**
 * Every place a goblin can stand and every way between them: walking, hops and drops, stairs, ladders,
 * lifts, moving and turning floors (sampled through their cycle), zips, doors, pads, bounces, updrafts.
 * flags: names that are set, or 'any' for both states of everything. gates: 'open', 'shut' or a Set of ids.
 * Returns {nodes: [{x, y, z, open}], links: [[from, to]], adj}.
 */
export function routeGraph(map, { flags = [], t = 0, gates = 'open', noShortcuts = false, castlePieces } = {}) {
  const W = compile(map, castlePieces), any = flags === 'any';
  W.flagSet = new Set(any ? [] : flags === 'all' ? map.flags ?? [] : flags);
  const water = (map.volumes ?? []).filter(v => v.k === 'water');
  const levelAt = v => v.level?.flag ? v.levels[[].concat(v.level.flag).every(f => W.flagSet.has(f)) ? 1 : 0] ?? v.levels[0] : v.level?.period ? waterAt(v, t) : v.levels[0];
  W.waterY = id => { const v = water.find(q => q.id === id); return v ? levelAt(v) : 0; };
  const hidden = g => noShortcuts && g.p.shortcut;
  const isCarrier = g => g.solids.some(q => q.walk) && !!(g.move || g.carrier || g.lift || g.p.tilt || g.states?.some(w => w.to || w.yaw));
  const carriers = W.groups.filter(g => isCarrier(g) && !hidden(g));
  // barriers that open
  for (const q of W.gates) if (gates === 'open' || (gates !== 'shut' && gates.has(q.d.id))) { q.g.on = false; }
  settleStates(W);
  for (const g of W.groups) {
    if (hidden(g)) { g.on = false; if (!g.dyn) promoteStatic(W, g); continue; }
    if (g.blink) g.on = true;
    else if (g.anim && !isCarrier(g)) { placePiece(W, g, t); if (g.p.cycle) g.on = false; else if (g.states) g.on = any || g.on; }
  }
  if (any) for (const s of W.solids) if (s.part === 'leaf') s.off = true;

  const phase = k => { const q = (k % 12) / 12; return q < .5 ? q * 2 : 2 - q * 2; };
  const setPose = k => {
    for (const g of carriers) {
      const h = g.home;
      if (g.move) { const u = k === 0 ? 0 : phase(k), to = g.move.to; setGroup(g, h.x + to[0] * u, h.y + to[1] * u, h.z + to[2] * u, h.yaw); g.on = true; continue; }
      if (g.states) g.states.forEach((w, i) => { g.u[i] = any ? (k >> 1) & 1 : W.cond(w.flag) !== !!w.not ? 1 : 0; });
      if (g.lift) g.lift.u = k & 1;
      if (g.p.tilt) { const v = g.p.tilt.by === 'flag' ? (any ? k & 1 : W.cond(g.p.tilt.flag) ? 1 : 0) : [0, 1, -1][k % 3], ax = g.p.tilt.axis ?? 'both'; g.tv = [ax === 'z' ? 0 : v, ax === 'x' ? 0 : ax === 'both' && (g.p.tilt.by ?? 'weight') === 'weight' ? 0 : v]; }
      placePiece(W, g, t + (periodOf(g.p) || 0) * (k / 24));
      if (g.p.float) { const v = water.find(q => q.id === g.p.float.water); if (v) setGroup(g, g.x, (any ? v.levels[k & 1] ?? v.levels[0] : levelAt(v)) + (g.p.float.off ?? 0), g.z, g.yaw); }
      if (any && g.states) g.on = true;
    }
  };
  setPose(0);

  const G = newGraph(W), moving = new Set(carriers), shut = s => s.gate && !s.g.on;
  sample(G, W.solids.filter(s => !s.gate && !s.off && !moving.has(s.g)), shut, 0);
  sampleLand(G, shut, true);
  const statics = G.count, local = new Map();
  // floors under deep water are not floors
  const drowned = new Set();
  const wet = v => { const q = water.find(w => w === v); return (any ? Math.min(...q.levels) : levelAt(q)); };
  for (let n = 0; n < statics; n++) for (const v of water) if ((v.deep ?? 'reset') === 'reset' && Math.abs(G.x[n] - v.x) <= v.w / 2 && Math.abs(G.z[n] - v.z) <= v.d / 2 && wet(v) - G.y[n] >= .6) drowned.add(n);
  const rides = carriers.map(g => {
    const ids = [];
    sample(G, g.solids, shut, g.n + 1, ids);
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
    for (const n of ids) { const dx = G.x[n] - g.x, dz = G.z[n] - g.z; local.set(n, [dx * c - dz * s, G.y[n] - g.y, dx * s + dz * c]); }
    return { g, ids };
  });

  // water you swim in: points on the surface, which you paddle across, climb out of and drop into
  const swims = [], wading = [];
  for (const v of water) {
    if (v.deep !== 'swim') continue;
    const levels = any ? [...new Set(v.levels)] : [levelAt(v)], columns = new Map(), here = G.count;
    for (const level of levels) {
      const y = level - SWIM, ids = new Map();
      for (let i = Math.ceil((v.x - v.w / 2) / GS); i <= Math.floor((v.x + v.w / 2) / GS); i++) for (let j = Math.ceil((v.z - v.d / 2) / GS); j <= Math.floor((v.z + v.d / 2) / GS); j++) {
        const x = i * GS, z = j * GS;
        if (stands(W, x, z, y, level + .2) || blockedAt(W, x, z, RAD, y + .45, y + TALL, null, shut)) continue;
        const n = addNode(G, i, j, y, false, 0);
        ids.set(cellKey(i, j), n);
        const col = columns.get(cellKey(i, j));
        if (col !== undefined && col !== n) swims.push([col, n], [n, col]);      // a rising tide carries you up
        columns.set(cellKey(i, j), n);
        for (const [di, dj] of [[-1, 0], [0, -1], [-1, -1], [1, -1]]) { const b = ids.get(cellKey(i + di, j + dj)); if (b !== undefined) swims.push([n, b], [b, n]); }
      }
      wading.push([y, [...ids.values()], here]);
    }
  }
  for (const [y, ids, below] of wading) for (const n of ids) nodesNear(G, G.x[n], G.z[n], 1.7, (b, d) => {
    if (b >= below) return;
    const up = G.y[b] - y;
    if (up >= -.1 && up <= SWIM + 1.05) swims.push([n, b], [b, n]); else if (up > 0 && up <= DROP) swims.push([b, n]);
  });

  const adj = Array.from({ length: G.count }, () => new Set());
  const add = (a, b) => { if (a !== b && !drowned.has(a) && !drowned.has(b)) adj[a].add(b); };
  const both = (a, b) => { add(a, b); add(b, a); };
  const pos = n => [G.x[n], G.y[n], G.z[n]];
  // walking: the static floors among themselves, and each carrier among itself
  for (let n = 0; n < G.count; n++) {
    const ci = Math.round(G.x[n] / GS), cj = Math.round(G.z[n] / GS);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      for (const b of G.cells.get(cellKey(ci + di, cj + dj)) ?? []) if (G.tag[b] === G.tag[n] && walkEdge(G, n, b, di && dj, shut)) add(n, b);
    }
  }
  // stepping on and off the things that carry, at every point of their cycle
  if (carriers.length) for (let k = 0; k < 24; k++) {
    setPose(k);
    const at = new Map(), hash = new Map();
    const cellOf = (x, z) => Math.floor(x / 1.5) * 1000 + Math.floor(z / 1.5);
    for (const { g, ids } of rides) {
      if (!g.on) continue;
      const c = Math.cos(g.yaw), s = Math.sin(g.yaw);
      for (const n of ids) {
        const [lx, ly, lz] = local.get(n), q = [g.x + lx * c + lz * s, g.y + ly, g.z - lx * s + lz * c];
        at.set(n, q);
        const key = cellOf(q[0], q[2]); if (!hash.has(key)) hash.set(key, []); hash.get(key).push(n);
      }
    }
    const meets = (p, q) => {
      const d = Math.hypot(p[0] - q[0], p[2] - q[2]);
      if (d > 1.6 || Math.abs(p[1] - q[1]) > .47) return false;
      const x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2, y = (p[1] + q[1]) / 2;
      return stands(W, x, z, y - STEP, y + STEP) && !blockedAt(W, x, z, RAD, y + KERB, y + TALL, null, shut);
    };
    for (const [n, q] of at) {
      nodesNear(G, q[0], q[2], 1.6, b => { if (b < statics && meets(q, pos(b))) both(n, b); });
      const i = Math.floor(q[0] / 1.5), j = Math.floor(q[2] / 1.5);
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const b of hash.get((i + a) * 1000 + j + c) ?? []) if (b > n && G.tag[b] !== G.tag[n] && meets(q, at.get(b))) both(n, b);
    }
  }
  setPose(0);

  // hops across gaps and drops off open ledges (long and floaty where gravity is low)
  const gravAt = n => (map.volumes ?? []).find(v => v.k === 'grav' && Math.abs(G.x[n] - v.x) <= v.w / 2 && Math.abs(G.z[n] - v.z) <= v.d / 2 && G.y[n] >= v.y - .5 && G.y[n] <= v.y + (v.h ?? 4))?.g ?? GRAV;
  for (let a = 0; a < G.count; a++) {
    if (!G.open[a] || drowned.has(a)) continue;
    const g = gravAt(a), far = Math.min(8.5, 3.4 * Math.max(1, GRAV / g * .95)), high = Math.max(.8, 18 / g - .2);
    nodesNear(G, G.x[a], G.z[a], far, (b, d) => {
      const up = G.y[b] - G.y[a], drop = up < -STEP;
      if (b >= statics && b !== a && G.tag[b] === G.tag[a]) return;
      if (d > (drop ? Math.max(2.8, far - .6) : far) || d < 1 || up > high || (!G.open[b] && !drop)) return;
      if (!drop) {
        const m = Math.ceil(d / .1), lo = Math.min(G.y[a], G.y[b]) - STEP, hi = Math.max(G.y[a], G.y[b]) + STEP;
        let hole = 0;
        for (let i = 1; i < m; i++) if (!stands(W, G.x[a] + (G.x[b] - G.x[a]) * i / m, G.z[a] + (G.z[b] - G.z[a]) * i / m, lo, hi)) hole += d / m;
        if (hole > (g < GRAV ? far - .6 : 2.05)) return;
      }
      for (const k of [.3, .5, .7]) if (blockedAt(W, G.x[a] + (G.x[b] - G.x[a]) * k, G.z[a] + (G.z[b] - G.z[a]) * k, .2, G.y[a] + 1, G.y[a] + TALL, null, s => s.gate)) return;
      add(a, b);
    });
  }

  for (const [a, b] of swims) add(a, b);

  // fixtures
  const node = (x, y, z, r = 1.3) => { let best = -1, score = Infinity; nodesNear(G, x, z, r, (n, d) => { const dy = Math.abs(G.y[n] - y); if (dy < .7 && d + dy < score && !drowned.has(n)) { score = d + dy; best = n; } }); return best; };
  const join = (a, b, two) => { if (a < 0 || b < 0) return; two ? both(a, b) : add(a, b); };
  const live = w => any || !w || W.cond(w.flag ?? w) !== !!w.not;
  for (const { g, p } of W.ladders) if (!hidden(g) && live(p.when)) { const n = [Math.sin(p.yaw ?? 0), Math.cos(p.yaw ?? 0)]; join(node(p.x + n[0] * .5, p.y0, p.z + n[1] * .5), node(p.x - n[0] * .8, p.y1, p.z - n[1] * .8), true); }
  for (const { g, p } of W.zips) if (!hidden(g) && live(p.when)) join(node(...p.a), node(...p.b), false);
  for (const { g, p } of W.climbs) if (!hidden(g) && live(p.when)) {
    const f = faceOf(p);
    for (let u = .5; u <= f.len - .4; u += 1.2) join(node(p.a[0] + f.tx * u + f.nx * .55, p.y0, p.a[1] + f.tz * u + f.nz * .55), node(p.a[0] + f.tx * u - f.nx * .9, p.y1, p.a[1] + f.tz * u - f.nz * .9), true);
  }
  for (const { g, p } of W.swings) if (!hidden(g) && live(p.when)) join(node(...p.a), node(...p.b), true);
  for (const { g, p } of W.doors) if (!hidden(g) && live(p.when)) for (const [b, byaw, ok] of [[p.b, p.byaw ?? 0, !p.alt || any || !W.cond(p.alt.flag)], [p.alt?.b, p.alt?.byaw ?? 0, p.alt && (any || W.cond(p.alt.flag))]]) {
    if (!ok || !b) continue;
    join(node(...p.a), node(b[0] + Math.sin(byaw) * 1.25, b[1], b[2] + Math.cos(byaw) * 1.25), false);
    if (!p.oneWay) join(node(...b), node(p.a[0] + Math.sin(p.ayaw ?? 0) * 1.25, p.a[1], p.a[2] + Math.cos(p.ayaw ?? 0) * 1.25), false);
  }
  for (const { g, p } of W.pads) if (!hidden(g)) { const to = node(...p.to, 1.5), r = p.r ?? 1.1; if (to >= 0) nodesNear(G, g.x, g.z, r, (n, d) => { if (d <= r && Math.abs(G.y[n] - g.y) < .6) add(n, to); }); }
  // bouncy floors and rising air reach places above
  const lift = (from, h, far) => {
    const seen = new Set();
    nodesNear(G, G.x[from], G.z[from], far, (b, d) => {
      const up = G.y[b] - G.y[from];
      if (up < .5 || up > h || d > far) return;
      const key = Math.round(G.y[b]) + ':' + Math.round(G.x[b] / 2.5) + ':' + Math.round(G.z[b] / 2.5);
      if (!seen.has(key)) { seen.add(key); add(from, b); }
    });
  };
  for (let n = 0; n < G.count; n++) {
    const s = topIn(W, G.x[n], G.z[n], G.y[n] - .2, G.y[n] + .2)?.s, bc = s?.g.p.bounce;
    if (bc) lift(n, bc.vy * bc.vy / (2 * GRAV) - .15, Math.min(6, bc.vy * .4 + 1));
    for (const v of map.volumes ?? []) if (v.k === 'wind' && v.v[1] > 2 && live(v.when) && Math.abs(G.x[n] - v.x) <= v.w / 2 && Math.abs(G.z[n] - v.z) <= v.d / 2 && G.y[n] >= v.y - .6 && G.y[n] < v.y + (v.h ?? 4)) lift(n, v.y + (v.h ?? 4) + 1.5 - G.y[n], Math.max(v.w, v.d) / 2 + 3.5);
  }

  const nodes = Array.from({ length: G.count }, (_, n) => ({ x: G.x[n], y: G.y[n], z: G.z[n], open: !!G.open[n], drowned: drowned.has(n) }));
  const links = [];
  adj.forEach((set, a) => set.forEach(b => links.push([a, b])));
  return { nodes, links, adj };
}

// a static piece that must be hidden from the queries
function promoteStatic(W, g) { for (const s of g.solids) s.off = true; }

/* ---------- walking the graph ---------- */
const nearestNode = (G, p, r = 4) => { let best = -1, score = Infinity; G.nodes.forEach((n, i) => { if (n.drowned) return; const d = Math.hypot(n.x - p[0], n.z - p[2]), dy = Math.abs(n.y - p[1]); if (dy < 1.5 && d < r && d + dy * 3 < score) { score = d + dy * 3; best = i; } }); return best; };
const gap3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function shortest(G, from, to, banned) {
  if (from < 0 || to < 0) return null;
  const best = new Map([[from, 0]]), back = new Map(), heap = [[0, from]];
  const push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top; };
  while (heap.length) {
    const [d, a] = pop();
    if (a === to) { const path = trail(back, to); return { path, length: d }; }
    if (d > best.get(a)) continue;
    for (const b of G.adj[a]) {
      if (banned?.has(b)) continue;
      const v = d + gap3(G.nodes[a], G.nodes[b]);
      if (v < (best.get(b) ?? Infinity)) { best.set(b, v); back.set(b, a); push(v, b); }
    }
  }
  return null;
}
const flood = (adj, from) => { const seen = new Set(from.filter(n => n >= 0)), todo = [...seen]; while (todo.length) for (const b of adj[todo.pop()]) if (!seen.has(b)) { seen.add(b); todo.push(b); } return seen; };

// the graph shrunk to 4 u patches; small gaps are filled in so that only real loops are counted
function patches(G, live, size = 4) {
  const patch = new Map(), members = [];
  const cellOf = n => Math.floor(G.nodes[n].x / size) + ':' + Math.floor(G.nodes[n].z / size);
  const und = G.nodes.map(() => []);
  for (const a of live) for (const b of G.adj[a]) if (live.has(b)) { und[a].push(b); und[b].push(a); }
  for (const n of live) {
    if (patch.has(n)) continue;
    const id = members.length, cell = cellOf(n), list = [n];
    patch.set(n, id);
    for (let i = 0; i < list.length; i++) for (const b of und[list[i]]) if (!patch.has(b) && cellOf(b) === cell) { patch.set(b, id); list.push(b); }
    members.push(list);
  }
  const ways = members.map(() => new Set()), edges = new Map();
  for (const a of live) for (const b of und[a]) { const x = patch.get(a), y = patch.get(b); if (x !== y) { ways[x].add(y); ways[y].add(x); } }
  ways.forEach((set, x) => set.forEach(y => { if (x < y) edges.set(x + ':' + y, edges.size); }));
  const eid = (x, y) => edges.get(x < y ? x + ':' + y : y + ':' + x);
  // loop count = edges - patches + pieces - (independent small faces)
  const pivots = new Map();
  let rank = 0;
  const addFace = list => {
    let v = list.sort((a, b) => b - a);
    while (v.length) {
      const q = pivots.get(v[0]);
      if (!q) { pivots.set(v[0], v); rank++; return; }
      const set = new Set(v); for (const e of q) set.has(e) ? set.delete(e) : set.add(e);
      v = [...set].sort((a, b) => b - a);
    }
  };
  ways.forEach((set, x) => {
    const list = [...set].filter(y => y > x);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const y = list[i], z = list[j];
      if (ways[y].has(z)) addFace([eid(x, y), eid(x, z), eid(y, z)]);
      for (const w of ways[y]) if (w > x && w !== z && ways[z].has(w)) addFace([eid(x, y), eid(x, z), eid(y, w), eid(z, w)]);
    }
  });
  let parts = 0;
  const seen = new Set();
  members.forEach((_, i) => { if (seen.has(i)) return; parts++; const todo = [i]; seen.add(i); while (todo.length) for (const b of ways[todo.pop()]) if (!seen.has(b)) { seen.add(b); todo.push(b); } });
  return { members, ways, loops: edges.size - members.length + parts - rank, und };
}

// how many separate ways lead away from a spot, judged on rings around it
function waysFrom(G, und, from, radii = [7, 10, 13]) {
  const dist = new Map([[from, 0]]), todo = [from], max = Math.max(...radii) + 2.5;
  for (let i = 0; i < todo.length; i++) { const a = todo[i], d = dist.get(a); if (d > max) continue; for (const b of und[a]) if (!dist.has(b)) { dist.set(b, d + gap3(G.nodes[a], G.nodes[b]) * .93); todo.push(b); } }
  let best = 0;
  for (const r of radii) {
    const ring = new Set(todo.filter(n => dist.get(n) > r && dist.get(n) <= r + 2.2)), seen = new Set();
    let count = 0;
    for (const n of ring) {
      if (seen.has(n)) continue;
      const list = [n]; seen.add(n);
      for (let i = 0; i < list.length; i++) for (const b of und[list[i]]) if (ring.has(b) && !seen.has(b)) { seen.add(b); list.push(b); }
      if (list.length >= 2) count++;
    }
    best = Math.max(best, count);
  }
  return best;
}

// straighten a zigzag route into its true legs
function legs(pts, eps = 1.6) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], u = L ? clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / L, 0, 1) : 0, d = Math.hypot(p.x - a.x - dx * u, p.z - a.z - dz * u); if (d > far) { far = d; at = i; } }
  return far > eps ? [...legs(pts.slice(0, at + 1), eps).slice(0, -1), ...legs(pts.slice(at), eps)] : [a, b];
}

const SITE_MIN = { a: [14, 12], b: [14, 12], c: [14, 12], top: [5, 5] };

/** the anti-linearity and playability checks of a story map. [] is good. */
export function checkMap(map, opts = {}) {
  const errs = [], err = (id, t) => errs.push(`${id}: ${t}`);
  for (const t of validateMap(map, opts)) err('V1', t);
  if (!map?.sites) { err('V1', 'story map has no sites'); return errs; }
  if (!map.start || !map.exit) { err('V1', 'needs start and exit'); return errs; }
  const S = map.sites, at = q => [q.x, q.y, q.z];
  for (const id of ['a', 'b', 'c', 'top']) if (!S[id]) err('V1', `no site '${id}'`);
  if (!['a', 'b', 'c', 'top'].every(id => S[id])) return errs;
  for (const [id, [w, d]] of Object.entries(SITE_MIN)) if (Math.max(S[id].w, S[id].d) < w || Math.min(S[id].w, S[id].d) < d) err('sites', `${id} is ${S[id].w}x${S[id].d}, needs ${w}x${d}`);
  if (Math.abs(S.c.y - S.a.y) < 4) err('sites', 'c must differ from a by 4 u or more in height');
  if (S.npc && Math.hypot(S.npc.x - map.start[0], S.npc.z - map.start[2]) > 8.5) err('sites', 'npc is more than 8 u from the start');
  for (const [k, p] of Object.entries(map.marks ?? {})) if (k.startsWith('q_') && S[k.slice(2)] && Math.hypot(p[0] - S[k.slice(2)].x, p[1] - S[k.slice(2)].y, p[2] - S[k.slice(2)].z) > .6) err('sites', `mark ${k} is not the site centre`);
  const W = compile(map, opts.castlePieces);
  animate(W, 0); settleStates(W);
  for (const id of ['a', 'b', 'c']) {                  // calm floors: the middle 12 x 12 is flat and clear
    const q = S[id];
    let bad = 0;
    for (let x = -5.6; x <= 5.61; x += 1.4) for (let z = -5.6; z <= 5.61; z += 1.4) if (!stands(W, q.x + x, q.z + z, q.y - .05, q.y + .05) || blockedAt(W, q.x + x, q.z + z, .35, q.y + .06, q.y + TALL, null, SKIP_GATES)) bad++;
    if (bad) err('sites', `${id}: ${bad} spots of the 12x12 core are missing floor or blocked`);
  }

  const G = routeGraph(map, { ...opts, flags: 'any' });
  const start = nearestNode(G, map.start), exit = nearestNode(G, map.exit);
  const terrain = !!W.land && map.style !== 'walkways';                 // the extra checks of solid ground
  if (start < 0) { err('P1', 'nothing to stand on at the start'); return errs; }
  const live = flood(G.adj, [start]);
  const siteNode = {};
  for (const id of ['a', 'b', 'c', 'top']) { siteNode[id] = nearestNode(G, at(S[id])); if (siteNode[id] < 0 || !live.has(siteNode[id])) err('P1', `site ${id} is not reachable`); }
  if (exit < 0 || !live.has(exit)) err('P1', 'the exit is not reachable');
  const P = patches(G, live);
  // on land, open ground is its own junction: you may set off from it in nearly any direction
  const openGround = q => !!W.land && Array.from({ length: 16 }, (_, i) => i * Math.PI / 8).filter(a => { let found = false; nearNodes(q.x + Math.sin(a) * 7, q.z + Math.cos(a) * 7, o => found ||= Math.abs(o.y - q.y) < 3.5); return found; }).length >= 12;
  const lattice = new Map();
  if (W.land) for (const n of live) { const o = G.nodes[n], k = Math.round(o.x) * 1000 + Math.round(o.z); if (!lattice.has(k)) lattice.set(k, []); lattice.get(k).push(o); }
  const nearNodes = (x, z, f) => { for (const o of lattice.get(Math.round(x) * 1000 + Math.round(z)) ?? []) f(o); };

  if (P.loops < 4) err('L1', `only ${P.loops} loops (needs 4)`);
  const junctions = [];
  P.members.forEach(list => {
    if (list.length < 4) return;
    const n = list[list.length >> 1], q = G.nodes[n];
    if (junctions.length < 3 && !junctions.some(j => Math.hypot(j.x - q.x, j.z - q.z) < 10 && Math.abs(j.y - q.y) < 3) && (waysFrom(G, P.und, n) >= 3 || openGround(q))) junctions.push(q);
  });
  if (junctions.length < 3) err('L2', `only ${junctions.length} junctions with 3 ways (needs 3)`);
  const out_ = waysFrom(G, P.und, start, [6, 9, 12]);
  if (out_ < 2 && !openGround(G.nodes[start])) err('L2', 'the start has only one way out');
  for (const id of ['a', 'b', 'c']) {
    const way = shortest(G, start, siteNode[id]);
    if (!way) continue;
    const mid = G.nodes[way.path[way.path.length >> 1]], banned = new Set();
    G.nodes.forEach((n, i) => { if (Math.hypot(n.x - mid.x, n.z - mid.z) <= 4 && Math.abs(n.y - mid.y) < 3 && i !== start && i !== siteNode[id]) banned.add(i); });
    if (!shortest(G, start, siteNode[id], banned)) err('L3', `only one way to site ${id} (through ${fmt(mid.x, mid.y, mid.z)})`);
  }

  const ys = [...live].map(n => G.nodes[n].y), lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi - lo < 20) err('H1', `height span ${(hi - lo).toFixed(1)} (needs 20)`);
  const levels = [];
  const counts = [];
  for (let y = lo; y <= hi + .01; y += .5) counts.push([ys.filter(v => Math.abs(v - y) < 2).length, y]);
  const holds = W.land ? Math.min(ys.length * .1, 150 / (GS * GS)) : ys.length * .1;     // on broad land, 150 u2 is a level
  for (const [n, y] of counts.sort((a, b) => b[0] - a[0])) if (n >= holds && levels.every(v => Math.abs(v - y) >= 4)) levels.push(y);
  if (levels.length < 3) err('H2', `only ${levels.length} levels hold ${W.land ? '10% of the floor or 150 u2' : '10% of the floor'} (needs 3, 4 u apart)`);
  const cells = new Map();
  for (const n of live) { const q = G.nodes[n], k = Math.round(q.x / 1.5) + ':' + Math.round(q.z / 1.5), e = cells.get(k) ?? [q.y, q.y]; cells.set(k, [Math.min(e[0], q.y), Math.max(e[1], q.y)]); }
  const over = new Set([...cells].filter(([, e]) => e[1] - e[0] >= 3.5).map(([k]) => k));
  let crossings = 0;
  const done = new Set();
  for (const k of over) { if (done.has(k)) continue; crossings++; const todo = [k]; done.add(k); while (todo.length) { const [i, j] = todo.pop().split(':').map(Number); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = (i + a) + ':' + (j + b); if (over.has(q) && !done.has(q)) { done.add(q); todo.push(q); } } } }
  if (crossings < 2) err('H3', `${crossings} places where one way passes over another (needs 2)`);
  if (!W.rooms.some(r => r.p.walls !== '' && [...live].some(n => Math.abs(G.nodes[n].x - r.g.x) < r.w / 2 - 1 && Math.abs(G.nodes[n].z - r.g.z) < r.d / 2 - 1 && Math.abs(G.nodes[n].y - r.g.y) < .3))
    && !(W.land && [...live].filter(n => W.land.ceiling(G.nodes[n].x, G.nodes[n].z, G.nodes[n].y + 1.5) - G.nodes[n].y < 9).length >= 40)) err('H3', 'no room you can go inside');
  if (terrain) checkTerrain(map, W, G, live, err);

  // the walk as first played (no later shortcuts): start, the sites in order, the top, the exit
  const F = routeGraph(map, { ...opts, flags: 'any', noShortcuts: true });
  const stops = [map.start, ...planOrder(map).filter(id => S[id]).map(id => at(S[id])), map.exit];
  const walk = [];
  let length = 0;
  for (let i = 0; i + 1 < stops.length; i++) {
    let H = F, way = shortest(H, nearestNode(H, stops[i]), nearestNode(H, stops[i + 1]));
    if (!way) { H = G; way = shortest(H, nearestNode(H, stops[i]), nearestNode(H, stops[i + 1])); }
    if (way) { walk.push(...way.path.map(n => H.nodes[n])); length += way.length; }
  }
  if (walk.length > 2) {
    const net = Math.hypot(map.exit[0] - map.start[0], map.exit[2] - map.start[2]);
    if (net / length > .4) err('D1', `start to exit is ${(net / length).toFixed(2)} of the walk (at most .40)`);
    const L_ = legs(walk);
    // a ride (zip, door, ladder) is not a straight run, so measure those on the walked stretches between them
    let stretch = [walk[0]], longest = 0;
    const measure = () => { const q = legs(stretch); for (let i = 0; i + 1 < q.length; i++) longest = Math.max(longest, Math.hypot(q[i + 1].x - q[i].x, q[i + 1].z - q[i].z)); };
    for (let i = 1; i < walk.length; i++) { if (Math.hypot(walk[i].x - walk[i - 1].x, walk[i].z - walk[i - 1].z) > 3.6) { measure(); stretch = []; } stretch.push(walk[i]); }
    measure();
    let north = 0, total = 0, turn = 0, before = null;
    for (let i = 0; i + 1 < L_.length; i++) {
      const dx = L_[i + 1].x - L_[i].x, dz = L_[i + 1].z - L_[i].z, d = Math.hypot(dx, dz);
      if (d < .5) continue;
      total += d; if (-dz / d > .5) north += d;
      const a = Math.atan2(dx, dz);
      if (before !== null) turn += Math.abs(Math.atan2(Math.sin(a - before), Math.cos(a - before)));
      before = a;
    }
    if (north / total > .55) err('D2', `${Math.round(north / total * 100)}% of the walk heads north (at most 55%)`);
    if (turn < TAU * .75) err('D3', `the walk turns ${Math.round(turn * 180 / Math.PI)} degrees in all (needs 270)`);
    const run = terrain && map.feel === 'open' ? 32 : 24;
    if (longest > run) err('D3', `a straight run of ${longest.toFixed(1)} u (at most ${run})`);
  }

  // T5: things to find off the path
  if (terrain) {
    const nooks = (map.nooks ?? [...(map.secrets ?? []), ...(map.chests ?? [])]).filter(p => { const n = nearestNode(G, p, 2.5); return n >= 0 && live.has(n) && walk.every(q => Math.hypot(q.x - p[0], q.z - p[2]) > 4 || Math.abs(q.y - p[1]) > 2.5); });
    if (nooks.length < 4) err('T5', `only ${nooks.length} nooks off the path with something in them (needs 4; list them in map.nooks)`);
  }

  // barriers only in graph order, no shortcuts
  const finished = new Set();
  let from = map.start;
  for (const id of planOrder(map)) {
    if (!S[id]) continue;
    const open = new Set((map.gates ?? []).filter(d => d.needs?.length && (d.any ? d.needs.some(n => finished.has(n)) : d.needs.every(n => finished.has(n)))).map(d => d.id));
    const H = routeGraph(map, { ...opts, flags: 'any', gates: open, noShortcuts: true });
    const a = nearestNode(H, from), b = nearestNode(H, at(S[id]));
    if (!shortest(H, a, b)) err('P1', `site ${id} cannot be reached in order (after ${[...finished].join(', ') || 'the start'})`);
    finished.add(id); from = at(S[id]);
  }

  // no soft locks: from everywhere, in every switch state, a way back to a checkpoint
  const flags = map.flags ?? [], states = flags.length ? [[], flags, ...flags.slice(0, 10).map(f => [f])] : [[]];
  const tides = (map.volumes ?? []).filter(v => v.k === 'water' && v.level?.period).map(v => v.level.period / 2 - (v.level.phase ?? 0));
  for (const state of states) for (const t of [0, ...tides.slice(0, 2)]) {
    const H = routeGraph(map, { ...opts, flags: state, t });
    const here = nearestNode(H, map.start);
    if (here < 0) continue;
    // on land a goblin may also jump off any ledge, however deep, so those drops count as ways down
    const adj = W.land ? leaps(W, H) : H.adj;
    const back = H.nodes.map(() => []);
    adj.forEach((set, a) => set.forEach(b => back[b].push(a)));
    const home = flood(back, [here, ...(map.checkpoints ?? []).map(c => nearestNode(H, c)), ...(W.land ? wetside(map, H) : [])]);
    const stuck = [...flood(adj, [here])].filter(n => !home.has(n) && !H.nodes[n].open);
    if (stuck.length > 3) { const q = H.nodes[stuck[0]]; err('P2', `${stuck.length} spots with no way back (${state.length ? state.join('+') + ' set, ' : ''}near ${fmt(q.x, q.y, q.z)})`); break; }
  }

  // a shortcut that opens later and saves 30% of a walk back
  const short = routeGraph(map, { ...opts, flags: 'any' }), plain = routeGraph(map, { ...opts, flags: [], noShortcuts: true, gates: 'open' });
  const saves = [at(S.top), at(S.c), at(S.b), map.exit].some(p => {
    const a = shortest(short, nearestNode(short, p), nearestNode(short, map.start)), b = shortest(plain, nearestNode(plain, p), nearestNode(plain, map.start));
    return a && (!b || a.length < b.length * .7);
  });
  if (!saves) err('P3', 'no later shortcut cuts a walk back by 30% (mark it shortcut: true)');

  // the camera can see the goblin along the walk, turned one way or another
  let blind = 0, where = null, last = null;
  for (const q of walk) {
    if (last && Math.hypot(q.x - last.x, q.y - last.y, q.z - last.z) < 2) continue;
    last = q;
    const room = W.rooms.find(r => Math.abs(q.x - r.g.x) < r.w / 2 && Math.abs(q.z - r.g.z) < r.d / 2 && q.y > r.g.y - .5 && q.y < r.g.y + r.h - .3);
    const pitch = room ? 1 : .8, dist = room ? clamp(.45 * Math.min(room.w, room.d), 4.8, 6.6) : 6.6;
    const roofed = terrain && W.land.ceiling(q.x, q.z, q.y + 1.5) - q.y < 9;
    // on land the camera pulls in or tilts up (cameraClip), so 4 u of clear sight is enough
    const clear = (W.land ? [roofed ? .52 : pitch, 1.2] : [pitch]).some(tilt => Array.from({ length: 8 }, (_, i) => i * Math.PI / 4).some(yaw => {
      const dx = Math.sin(yaw) * Math.cos(tilt) * dist, dy = Math.sin(tilt) * dist, dz = Math.cos(yaw) * Math.cos(tilt) * dist;
      for (let u = .12; u <= (W.land ? Math.min(1, 4 / dist) : 1); u += .04) {
        const x = q.x + dx * u, y = q.y + 1 + dy * u, z = q.z + dz * u;
        if (near(W, x, z, s => { if ((room && s.g === room.g) || s.gate) return false; if (reach(s, x, z) > 0) return false; for (let k = 0; k < out.n; k++) if (y < out[k] - 1e-3 && y > under(s, out[k]) + 1e-3) return true; return false; })) return false;
      }
      return true;
    }));
    if (!clear) { blind++; where ??= q; }
  }
  if (blind) err('C1', `the goblin cannot be seen at ${blind} points of the walk (first ${fmt(where.x, where.y, where.z)})`);
  return errs;
}

// spots beside water that sends you back: stepping in is a way home too
function wetside(map, H) {
  const list = (map.volumes ?? []).filter(v => v.k === 'water' && (v.deep ?? 'reset') === 'reset');
  return H.nodes.map((q, n) => list.some(v => Math.abs(q.x - v.x) <= v.w / 2 + 1.5 && Math.abs(q.z - v.z) <= v.d / 2 + 1.5 && (v.bed ?? -10) <= q.y + .5) ? n : -1).filter(n => n >= 0);
}

// the walk graph plus every jump off a land ledge to ground further down, sliding off any rock on the way
function leaps(W, H) {
  const at = new Map(), land = W.land;
  H.nodes.forEach((q, n) => { const k = cellKey(Math.round(q.x / GS), Math.round(q.z / GS)); if (!at.has(k)) at.set(k, []); at.get(k).push(n); });
  return H.adj.map((set, a) => {
    const q = H.nodes[a];
    // (only bare land lets you jump off: a floor piece laid on it keeps its rails)
    if (q.drowned || topIn(W, q.x, q.z, q.y - STEP, q.y + STEP)?.s.kind !== 'cell') return set;
    const i = Math.round(q.x / GS), j = Math.round(q.z / GS), out_ = new Set(set);
    const landOn = (x, z, top) => {
      for (let n = 0; n < 60; n++) {
        const s = land.solidAt(x, top - .05, z);
        if (!s) return;
        if (s.walk) break;
        const k = Math.hypot(s.gx, s.gz);
        if (k < 1e-3) return;
        x -= s.gx / k * .4; z -= s.gz / k * .4;
        top = land.topBelow(x, z, top + .1);
      }
      const ci = Math.round(x / GS), cj = Math.round(z / GS);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const b of at.get(cellKey(ci + di, cj + dj)) ?? []) if (Math.abs(H.nodes[b].y - top) < .9 && q.y - H.nodes[b].y > STEP && !H.nodes[b].drowned) out_.add(b);
    };
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (at.get(cellKey(i + di, j + dj))?.some(b => Math.abs(H.nodes[b].y - q.y) <= STEP)) continue;       // no ledge this way
      for (let k = 1; k <= 4; k++) {
        const x = (i + di * k) * GS, z = (j + dj * k) * GS;
        if (blockedAt(W, x, z, .2, q.y + 1, q.y + TALL, null, o => o.gate)) break;      // a wall or cliff in the way
        const top = land.topBelow(x, z, q.y + 1.2);
        if (top > -Infinity && top < q.y - STEP) landOn(x, z, top);
        for (const b of at.get(cellKey(i + di * k, j + dj * k)) ?? []) { const up = H.nodes[b].y - q.y; if (up > -STEP && up <= .8 && !H.nodes[b].drowned) out_.add(b); }     // or across a gap
      }
    }
    return out_;
  });
}

// T1..T4 of a land map: broad solid ground, no holes, two ways up that are not stairs, closed-in where it says so
function checkTerrain(map, W, G, live, err) {
  const land = W.land, nodes = [...live].map(n => G.nodes[n]);
  const at = new Map();
  for (const q of nodes) { const k = cellKey(Math.round(q.x / GS), Math.round(q.z / GS)); if (!at.has(k)) at.set(k, []); at.get(k).push(q); }
  const has = (i, j, y, tol) => at.get(cellKey(i, j))?.some(q => Math.abs(q.y - y) <= tol);
  const area = nodes.length * GS * GS;
  if (area < 2200) err('T1', `${Math.round(area)} u2 of walkable floor (needs 2200)`);
  // a way is wide where some square of standable points, about 4 u across, covers it
  const block = (i, j, y, k, tol) => { for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) if (!has(i + a, j + b, y, tol)) return false; return true; };
  const wide = new Set();
  let patch = false;
  for (const q of nodes) {
    const i = Math.round(q.x / GS), j = Math.round(q.z / GS);
    if (block(i, j, q.y, 5, 2.4)) for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) wide.add(cellKey(i + a, j + b) + ':' + Math.round(q.y / 3));
    if (!patch && block(i, j, q.y, 24, 4)) patch = true;
  }
  const thin = nodes.filter(q => { const k = cellKey(Math.round(q.x / GS), Math.round(q.z / GS)), l = Math.round(q.y / 3); return !wide.has(k + ':' + l) && !wide.has(k + ':' + (l - 1)) && !wide.has(k + ':' + (l + 1)); }).length;
  if (!patch) err('T1', 'no open patch of 18 x 18');
  if (thin > nodes.length * .2) err('T1', `${Math.round(thin / nodes.length * 100)}% of the floor is on ways narrower than 4 (at most 20%)`);

  const bottomless = (map.bottomless ?? []).map(sh => shapeOf(sh, map.land.seed ?? 1));
  let holes = 0, where = null;
  for (let i = 0; i < land.nx; i++) for (let j = 0; j < land.nz; j++) {
    if (land.grid[i * land.nz + j]) continue;
    const x = land.x0 + (i + .5) * land.c, z = land.z0 + (j + .5) * land.c;
    if (!bottomless.some(b => b.sd(x, z) <= .75)) { holes++; where ??= [x, z]; }
  }
  if (holes) err('T2', `${holes} cells with no ground outside bottomless (first ${where[0]}, ${where[1]})`);

  const ways = new Set(), rises = (a, b, by = 2) => Math.abs(b - a) >= by;
  if (W.ladders.some(({ p }) => rises(p.y0, p.y1))) ways.add('ladder');
  if (W.climbs.length) ways.add('climb');
  if (W.lifts.some(g => g.path ? Math.max(...g.path.pts.map(q => q[1])) - Math.min(...g.path.pts.map(q => q[1])) >= 2 : Math.abs(g.p.to[1]) >= 2)) ways.add('lift');
  if (W.pads.some(({ p }) => p.to && rises(p.y, p.to[1]))) ways.add('pad');
  if ((map.pieces ?? []).some(p => p.bounce)) ways.add('bounce');
  if ((map.volumes ?? []).some(v => v.k === 'wind' && v.v[1] > 2)) ways.add('updraft');
  if ((map.volumes ?? []).some(v => v.k === 'water' && v.deep === 'swim' && (v.levels.length > 1 || v.level?.period))) ways.add('swim');
  if (W.zips.some(({ p }) => p.winch && p.b[1] - p.a[1] >= 2)) ways.add('winch');
  if (W.swings.some(({ p }) => rises(p.a[1], p.b[1], 1.5))) ways.add('swing');
  if ((map.switches ?? []).some(q => q.k === 'boulder')) ways.add('boulder');
  const slope = (map.land.ops ?? []).some(o => (o.op === 'trail' && o.pts.some(q => rises(q[1], o.pts[0][1], 4))) || (o.op === 'hill' && o.y - (map.land.y ?? 0) >= 4) || (o.op === 'heights') || (o.op === 'ridge' && o.side === 'slope'));
  if (slope) ways.add('slope');
  if (ways.size < 2) err('T3', `only ${ways.size} way up besides stairs and ramps (${[...ways].join(', ') || 'none'}; needs 2)`);
  const stairs = (map.pieces ?? []).filter(p => p.k === 'stairs').length;
  if (stairs > 2) err('T3', `${stairs} stairs pieces (at most 2, for buildings)`);

  if (map.feel === 'enclosed') {
    let shut = 0, seen = 0;
    for (let n = 0; n < nodes.length; n += 3) {
      const q = nodes[n];
      seen++;
      let closed = ceilingAt(W, q.x, q.z, q.y + 1) - q.y <= 12;
      for (let a = 0; a < 8 && !closed; a++) for (let d = 1; d <= 8 && !closed; d++) if (inside(W, q.x + Math.sin(a * Math.PI / 4) * d, q.y + 3, q.z + Math.cos(a * Math.PI / 4) * d)) closed = true;
      if (closed) shut++;
    }
    if (shut < seen * .6) err('T4', `only ${Math.round(shut / seen * 100)}% of an enclosed map has a ceiling or a wall close by (needs 60%)`);
  }
}

const BANNED = ['wishing well', 'vault', 'merchant', 'anvil', 'statue', 'altar', 'cage', 'obelisk'];
/** checks across maps (an object by id, or a list with ids): twins, repeated props and mechanics. [] is good. */
export function checkCatalog(maps, opts = {}) {
  const errs = [], list = Array.isArray(maps) ? maps.map((m, i) => [m.id ?? i, m]) : Object.entries(maps);
  const shape = list.map(([id, map]) => {
    const G = routeGraph(map, { ...opts, flags: 'any' }), live = flood(G.adj, [nearestNode(G, map.start)]);
    const pts = [...live].map(n => G.nodes[n]), mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, mz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
    const turns = Array.from({ length: 8 }, (_, k) => new Set(pts.map(p => { let x = p.x - mx, z = p.z - mz; if (k & 4) x = -x; if (k & 1) [x, z] = [z, -x]; if (k & 2) { x = -x; z = -z; } return Math.floor(x / 3 + .5) + ':' + Math.floor(z / 3 + .5); })));
    const P = patches(G, live, 7), ys = P.members.map(m => Math.round(G.nodes[m[0]].y / 4)), base = Math.min(...ys);
    // land maps would always look alike in plan, so they are compared by height: 4 u bands per 3 u cell
    const low = Math.min(...pts.map(p => p.y));
    const bands = Array.from({ length: 8 }, (_, k) => { const cells = new Map(); for (const p of pts) { let x = p.x - mx, z = p.z - mz; if (k & 4) x = -x; if (k & 1) [x, z] = [z, -x]; if (k & 2) { x = -x; z = -z; } const at = Math.floor(x / 3 + .5) + ':' + Math.floor(z / 3 + .5); cells.set(at, Math.max(cells.get(at) ?? 0, Math.floor((p.y - low) / 4))); } return cells; });
    return { id, map, turns, bands, sig: P.ways.map((w, i) => w.size + '@' + (ys[i] - base)).sort().join(',') };
  });
  for (let i = 0; i < shape.length; i++) for (let j = i + 1; j < shape.length; j++) {
    const a = shape[i], b = shape[j];
    let best = 0;
    if (a.map.land || b.map.land) {
      for (const t of b.bands) { let same = 0, both = 0; for (const [c, h] of t) if (a.bands[0].has(c)) { both++; if (a.bands[0].get(c) === h) same++; } best = Math.max(best, same / (a.bands[0].size + t.size - both)); }
      if (best > .5) errs.push(`S1: ${a.id} and ${b.id} have ${best.toFixed(2)} of their ground at alike heights (at most .50)`);
    } else {
      for (const t of b.turns) { let both = 0; for (const c of t) if (a.turns[0].has(c)) both++; best = Math.max(best, both / (a.turns[0].size + t.size - both)); }
      if (best > .62) errs.push(`S1: ${a.id} and ${b.id} have footprints ${best.toFixed(2)} alike (at most .62)`);
    }
    if (a.sig === b.sig) errs.push(`S2: ${a.id} and ${b.id} have the same room graph and levels`);
  }
  const tally = (f, what) => {
    const seen = new Map();
    for (const [id, map] of list) for (const name of new Set(f(map))) { if (!seen.has(name)) seen.set(name, []); seen.get(name).push(id); }
    for (const [name, ids] of seen) if (ids.length > 2) errs.push(`R1: ${what} '${name}' on ${ids.length} maps (${ids.join(', ')})`);
  };
  tally(m => (m.props ?? []).map(p => String(p).toLowerCase()), 'prop');
  tally(m => BANNED.filter(b => (m.props ?? []).some(p => String(p).toLowerCase().includes(b))), 'banned prop');
  tally(m => m.mechanic ? [m.mechanic.family ?? m.mechanic] : [], 'mechanic family');
  for (const [id, m] of list) { if (!m.props) errs.push(`R1: ${id} declares no props[]`); if (!m.mechanic) errs.push(`R1: ${id} declares no mechanic`); }
  return errs;
}

/** the other requirements of a climb map: height, a crossing, gates that really block, counts */
export function auditMap(map, { castlePieces } = {}) {
  const errs = [];
  if (!map.terraces) return errs;
  const W = compile(map, castlePieces);
  animate(W, 0);
  let lo = Infinity, hi = -Infinity, cross = false;
  const [x0, z0, x1, z1] = solidExtent(W);
  for (let x = x0 + .26; x <= x1; x += .75) for (let z = z0 + .27; z <= z1; z += .75) {
    let a = Infinity, b = -Infinity;
    near(W, x, z, s => { if (!s.walk) return false; const n = faces(s, x, z); for (let k = 0; k < n; k++) { a = Math.min(a, out[k]); b = Math.max(b, out[k]); } return false; });
    if (b > -Infinity) { lo = Math.min(lo, a); hi = Math.max(hi, b); if (b - a >= 3.5) cross = true; }
  }
  if (hi - lo < 14) errs.push(`only ${(hi - lo).toFixed(1)} between lowest and highest floor (needs 14)`);
  if (!cross) errs.push('no route passes over or under another');
  if ((map.gates ?? []).length !== 2) errs.push(`needs 2 gates, has ${(map.gates ?? []).length}`);
  if ((map.secrets ?? []).length !== 2) errs.push(`needs 2 secrets, has ${(map.secrets ?? []).length}`);
  if ((map.checkpoints ?? []).length < 3) errs.push('needs 3 or more checkpoints');
  const G = playerGraph(W);
  withGraph(G, () => {
    const first = closestNode(G, ...map.start);
    (map.gates ?? []).forEach((d, k) => {
      const t = map.terraces[k + 1], gate = W.gates[k].g;
      if (!t) return;
      const res = search(G, first, undefined, { skip: s => s.gate && s.g !== gate, stop: n => Math.abs(G.y[n] - t.y) < .3 && Math.abs(G.x[n] - t.x) <= t.w / 2 - 1 && Math.abs(G.z[n] - t.z) <= t.d / 2 - 1 });
      if (res.found >= 0) errs.push(`gate ${d.id} can be walked around: ${t.id} is reachable while it is shut`);
    });
  });
  return errs;
}

/* ================= arriving and leaving ================= */
const pose = o => ({ dx: 0, dy: 0, dz: 0, spin: 0, flip: 0, scale: 1, hide: false, ...o });

export function arrivePose(style, u) {
  const k = clamp(u, 0, 1), r = 1 - k, out_ = 1 - r * r * r;                  // out_: fast then gentle
  switch (style) {
    case 'rise': return pose({ dy: -11 * r * r });
    case 'drop': { const f = k < .75 ? 1 - (k / .75) ** 2 : 0, b = k < .75 ? 0 : Math.sin((k - .75) / .25 * Math.PI) * .7; return pose({ dy: 13 * f + b, spin: r * r * 3 }); }
    case 'slide': return pose({ dz: 13 * r * r, dy: 4 * r * r, spin: Math.sin(k * 9) * r * .3 });
    case 'launch': return pose({ dz: 16 * r, dy: Math.sin(k * Math.PI) * 6 + 2 * r, flip: -r * TAU });
    case 'sail': return pose({ dz: 15 * (1 - smooth(k)), dy: Math.sin(k * 14) * .22 * r, spin: Math.sin(k * 7) * .12 * r });
    case 'swallow': return pose({ dz: 4 * (1 - out_), dy: Math.sin(k * Math.PI) * 3, spin: r * TAU, scale: .15 + .85 * out_ });
    case 'zip': return pose({ dz: 20 * (1 - out_), dy: 9 * (1 - out_), spin: r * .4 });
    default: return pose({ dz: 3.5 * r });
  }
}

export function leavePose(style, u) {
  const k = clamp(u, 0, 1), a = k * k;                                        // a: speeding up
  switch (style) {
    case 'rise': return pose({ dy: 18 * a, spin: a * 1.4 });
    case 'drop': return pose({ dy: -9 * a, spin: a * 7, scale: 1 - .35 * a, hide: k > .93 });
    case 'slide': return pose({ dz: -18 * a, dy: -4 * a, spin: Math.sin(k * 8) * .25, hide: k > .97 });
    case 'launch': return pose({ dz: -20 * k, dy: 16 * Math.sin(k * Math.PI * .75), flip: a * TAU, hide: k > .96 });
    case 'sail': return pose({ dz: -18 * smooth(k), dy: Math.sin(k * 14) * .22 + a, spin: Math.sin(k * 7) * .14 });
    case 'swallow': return pose({ dy: Math.sin(k * Math.PI) * 2 - a, spin: a * 12, scale: Math.max(.05, 1 - a), hide: k > .9 });
    case 'zip': return pose({ dz: -24 * a, dy: 11 * a, flip: -k * .3, hide: k > .97 });
    default: return pose({ dz: -6 * k, hide: k > .95 });
  }
}

/* ================= building it in the world ================= */
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = v => '#' + v.map(n => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')).join('');
const shade = (c, f) => hex(rgb(c).map(v => v * f));
const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * k)); };
const WAYFIRE_GOLD = '#ffd66a';

/** the order the sites of a map are played in: '>' then, '+' and '|' in an order the seeded R picks */
export function planOrder(map, R) {
  return String(map.graph ?? 'a > b > c > top').split('>').flatMap(stage => {
    const ids = stage.split(/[+|]/).map(q => q.trim()).filter(Boolean);
    if (R) for (let i = ids.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return ids;
  });
}

export function createLayers(THREE, scene, kit, { emit, tone, castles, castlePieces, onEvent } = {}) {
  const puff = (x, y, z, c, o) => emit?.(x, y, z, c, o);
  const sing = (...a) => tone?.(...a);

  /* ---------- a mesh writer that speaks the kit's atlas format ---------- */
  function writer() {
    const pos = [], nor = [], col = [], uv = [], tile = [];
    const color = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3(), turn = new THREE.Matrix3(), m4 = new THREE.Matrix4(), eu = new THREE.Euler();
    const cube = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), P = cube.attributes.position, Q = cube.attributes.normal, U = cube.attributes.uv;
    const tileOf = kind => { const k = Math.max(0, kit.TILES.indexOf(kind)); return [(k % 4) * .25, .75 - (k >> 2) * .25]; };
    const D = .62;                                              // texture repeats per unit
    const W = {
      get size() { return pos.length / 3; },
      // a flat polygon, turned to face `face` = [x, y, z]
      face(pts, face, c, kind = 'plain') {
        const [tu, tv] = tileOf(kind);
        color.set(c);
        for (let i = 1; i + 1 < pts.length; i++) {
          let a = pts[0], b = pts[i], d = pts[i + 1];
          let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
          const L = Math.hypot(nx, ny, nz);
          if (L < 1e-7) continue;
          nx /= L; ny /= L; nz /= L;
          if (nx * face[0] + ny * face[1] + nz * face[2] < 0) { [b, d] = [d, b]; nx = -nx; ny = -ny; nz = -nz; }
          for (const q of [a, b, d]) {
            pos.push(q[0], q[1], q[2]); nor.push(nx, ny, nz); col.push(color.r, color.g, color.b); tile.push(tu, tv);
            const ay = Math.abs(ny);
            if (ay > .6) uv.push(q[0] * D, q[2] * D); else uv.push((Math.abs(nx) > Math.abs(nz) ? q[2] : q[0]) * D, q[1] * D);
          }
        }
        return W;
      },
      // the same call as kit.builder().box
      box(x, y, z, w, h, d, c, kind = 'plain', rx = 0, ry = 0, rz = 0) {
        const [tu, tv] = tileOf(kind);
        turn.setFromMatrix4(m4.makeRotationFromEuler(eu.set(rx, ry, rz, 'YXZ')));
        color.set(c);
        for (let i = 0; i < P.count; i++) {
          v.set(P.getX(i) * w, P.getY(i) * h, P.getZ(i) * d).applyMatrix3(turn);
          n.set(Q.getX(i), Q.getY(i), Q.getZ(i)).applyMatrix3(turn);
          pos.push(x + v.x, y + v.y, z + v.z); nor.push(n.x, n.y, n.z);
          const f = i / 6 | 0, dim = f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h];
          uv.push(U.getX(i) * Math.max(.3, dim[0] * 1.2), U.getY(i) * Math.max(.3, dim[1] * 1.2));
          tile.push(tu, tv); col.push(color.r, color.g, color.b);
        }
        return W;
      },
      mesh(parent, mat) {
        if (!pos.length) return null;
        const geo = new THREE.BufferGeometry();
        for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['tile', tile, 2]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
        geo.computeBoundingSphere(); geo.computeBoundingBox();
        const mesh = new THREE.Mesh(geo, mat);
        if (mat === kit.MATS.world || mat === kit.MATS.body || mat.userData?.shadow) { mesh.castShadow = true; mesh.receiveShadow = true; }
        parent.add(mesh);
        return mesh;
      }
    };
    return W;
  }

  /* ---------- solids, drawn closed: tops, sides, finished undersides ---------- */
  // a strip of cross-sections { l:[x,z], r:[x,z], y, b } as one closed solid
  function strip(w, S, top, side, under_, kind, sideKind, lip) {
    const n = S.length - 1, at = (q, p, y) => [q[p][0], y, q[p][1]];
    for (let i = 0; i < n; i++) {
      const a = S[i], c = S[i + 1];
      const out = [a.l[0] + c.l[0] - a.r[0] - c.r[0], 0, a.l[1] + c.l[1] - a.r[1] - c.r[1]], back = [-out[0], 0, -out[2]];
      if (top) w.face([at(a, 'l', a.y), at(a, 'r', a.y), at(c, 'r', c.y), at(c, 'l', c.y)], [0, 1, 0], typeof top === 'function' ? top(i) : top, kind);
      w.face([at(a, 'l', a.b), at(a, 'r', a.b), at(c, 'r', c.b), at(c, 'l', c.b)], [0, -1, 0], under_, sideKind);
      for (const [p, dir] of [['l', out], ['r', back]]) {
        const h = lip ? Math.min(.16, (a.y - a.b) * .45) : 0;
        if (h) w.face([at(a, p, a.y), at(c, p, c.y), at(c, p, c.y - h), at(a, p, a.y - h)], dir, lip, 'plain');
        w.face([at(a, p, a.y - h), at(c, p, c.y - h), at(c, p, c.b), at(a, p, a.b)], dir, side, sideKind);
      }
    }
    for (const [i, j] of [[0, 1], [n, n - 1]]) {
      const a = S[i], c = S[j], dir = [a.l[0] + a.r[0] - c.l[0] - c.r[0], 0, a.l[1] + a.r[1] - c.l[1] - c.r[1]];
      w.face([at(a, 'l', a.y), at(a, 'r', a.y), at(a, 'r', a.b), at(a, 'l', a.b)], dir, side, sideKind);
    }
  }

  // a convex outline [[x, z]] pushed down from y to b
  function prism(w, pts, y, b, top, side, bottom, kind = 'plain', sideKind = 'stone', lip = null) {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    if (top) w.face(pts.map(p => [p[0], y, p[1]]), [0, 1, 0], top, kind);
    if (bottom) w.face(pts.map(p => [p[0], b, p[1]]), [0, -1, 0], bottom, sideKind);
    const h = lip ? Math.min(.16, (y - b) * .45) : 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      let nx = q[1] - p[1], nz = p[0] - q[0];
      if (nx * ((p[0] + q[0]) / 2 - cx) + nz * ((p[1] + q[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      if (h) w.face([[p[0], y, p[1]], [q[0], y, q[1]], [q[0], y - h, q[1]], [p[0], y - h, p[1]]], [nx, 0, nz], lip);
      w.face([[p[0], y - h, p[1]], [q[0], y - h, q[1]], [q[0], b, q[1]], [p[0], b, p[1]]], [nx, 0, nz], side, sideKind);
    }
  }
  const circle = (x, z, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => [x + Math.sin(a0 + i / n * TAU) * r, z + Math.cos(a0 + i / n * TAU) * r]);

  function paletteOf(map, p) {
    const base = { top: '#8a93a8', side: '#5a6078', under: '#3c4054', trim: '#d8dcea', pattern: 'stone', ...map.palette };
    const skin = p.skin ? map.skins?.[p.skin] : null;
    const c = { ...base, ...skin };
    c.sideKind = ['wood', 'bark'].includes(c.pattern) ? 'bark' : ['snow', 'cloth', 'leaf'].includes(c.pattern) ? c.pattern : c.pattern === 'brick' ? 'brick' : 'stone';
    return c;
  }

  /* ---------- rooms and the dark: a copy of the world material that can cut walls away and dim ---------- */
  const U = {
    uCutOn: { value: 0 }, uCutBox: { value: new THREE.Vector4() }, uCutY: { value: new THREE.Vector3() }, uCutDir: { value: new THREE.Vector2(0, 1) },
    uDarkN: { value: 0 }, uDarkBox: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uDarkY: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uRing: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, -999, 0)) },
    uRingR: { value: new THREE.Vector2(2.6, 4.2) },            // how far each goblin's own light reaches
    uFocus: { value: new THREE.Vector4() }                     // the local goblin; w = 1 while it has rock overhead
  };
  function cutMaterial(base, dims) {
    const mat = base.clone();
    mat.onBeforeCompile = (shader, renderer) => {
      base.onBeforeCompile(shader, renderer);
      Object.assign(shader.uniforms, U);
      shader.vertexShader = 'varying vec3 vAtW;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vAtW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = `varying vec3 vAtW; uniform float uCutOn; uniform vec4 uCutBox; uniform vec3 uCutY; uniform vec2 uCutDir;
        uniform int uDarkN; uniform vec4 uDarkBox[4]; uniform vec3 uDarkY[4]; uniform vec4 uLamp[8]; uniform vec3 uRing[4]; uniform vec2 uRingR;\n` + shader.fragmentShader.replace('void main() {', `void main() {
        if (uCutOn > 0.5) {
          vec2 mid = (uCutBox.xy + uCutBox.zw) * 0.5, half_ = (uCutBox.zw - uCutBox.xy) * 0.5, q = vAtW.xz - mid;
          if (abs(q.x) < half_.x + 0.2 && abs(q.y) < half_.y + 0.2 && vAtW.y > uCutY.x + 1.2 && vAtW.y < uCutY.x + uCutY.z) {
            if (vAtW.y > uCutY.x + uCutY.y - 0.45) discard;
            vec2 r = abs(q) / half_;
            vec2 n = r.x > r.y ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y));
            if (max(r.x, r.y) > 0.78 && dot(n, uCutDir) > 0.35) discard;
          }
        }`);
      if (dims) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        for (int i = 0; i < 4; i++) {
          if (i < uDarkN && vAtW.x > uDarkBox[i].x && vAtW.x < uDarkBox[i].z && vAtW.z > uDarkBox[i].y && vAtW.z < uDarkBox[i].w && vAtW.y > uDarkY[i].x && vAtW.y < uDarkY[i].y) {
            float lit = 0.0;                                   // a negative ambient is a veil: lamps do not reach in
            if (uDarkY[i].z >= 0.0) for (int j = 0; j < 8; j++) if (uLamp[j].w > 0.0) lit = max(lit, 1.0 - smoothstep(uLamp[j].w * 0.55, uLamp[j].w, distance(vAtW, uLamp[j].xyz)));
            for (int j = 0; j < 4; j++) lit = max(lit, 1.0 - smoothstep(uRingR.x, uRingR.y, distance(vAtW, uRing[j])));
            outgoingLight *= mix(abs(uDarkY[i].z), 1.0, floor(lit * 4.0 + 0.5) * 0.25);
          }
        }
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => (base.customProgramCacheKey?.() ?? '') + '|layers-cut' + (dims ? 'D' : '');
    mat.userData.shadow = dims;
    return mat;
  }
  let cutWorld = null, cutGlow = null, landMat = null, roofMat = null;

  /* ---------- everything about one loaded map ---------- */
  let cur = null, layerSeed = 1;
  const L = { active: false, map: null, theme: null };

  // is there floor just past an edge? (then no curb is drawn there)
  const beyond = (C, x, z, y, self) => {
    let yes = false;
    const own = !!(self.g.p.move || self.g.p.rail);        // moving things rail all round
    for (const probe of C.probes) if (near(probe, x, z, s => { if (!s.walk || s.n === self.n || (own && s.g !== self.g)) return false; const n = faces(s, x, z); for (let k = 0; k < n; k++) if (Math.abs(out[k] - y) < .36) return true; return false; })) yes = true;
    return yes;
  };

  // map a point of a solid to mesh space (frame) and to the world
  function frameOf(s, local) {
    const g = s.g, x = local ? s.lx : s.x, z = local ? s.lz : s.z, yaw = local ? s.lyaw : s.yaw, y = local ? s.ly : s.y;
    const c = Math.cos(yaw), n = Math.sin(yaw);
    return {
      y, local,
      at: (lx, lz) => [x + lx * c + lz * n, z - lx * n + lz * c],
      world: (lx, lz) => [s.x + lx * s.c + lz * s.s, s.z - lx * s.s + lz * s.c]
    };
  }

  /* ---------- edges: low curbs where you cannot fall, ragged lips where you can ---------- */
  // pts: samples along an edge { l:[lx,lz] edge point, n:[nx,nz] outward, y rise above the solid's base }
  function edge(C, w, s, F, pts, pal, look, open = s.open) {
    const rail = [];
    let run = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], mx = (a.l[0] + b.l[0]) / 2 + a.n[0] * .3, mz = (a.l[1] + b.l[1]) / 2 + a.n[1] * .3;
      const [wx, wz] = F.world(mx, mz);
      const [ix, iz] = F.world((a.l[0] + b.l[0]) / 2 - a.n[0] * .15, (a.l[1] + b.l[1]) / 2 - a.n[1] * .15);
      if (beyond(C, wx, wz, s.y + (a.y + b.y) / 2, s) || walled(C, ix, iz, s.y + (a.y + b.y) / 2)) { if (run.length) rail.push(run), run = []; continue; }
      if (!run.length) run.push(a);
      run.push(b);
    }
    if (run.length) rail.push(run);
    const put = (p, inset) => F.at(p.l[0] - p.n[0] * inset, p.l[1] - p.n[1] * inset);
    for (const r of rail) {
      if (open) {                                      // no curb: broken teeth hang under the lip
        for (let i = 0; i + 1 < r.length; i++) {
          const a = put(r[i], -.04), b = put(r[i + 1], -.04), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], y = F.y + (r[i].y + r[i + 1].y) / 2;
          const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), k = noise(m[0], m[1]);
          w.box(m[0], y - .2 - k * .14, m[1], .14, .3 + k * .28, Math.hypot(b[0] - a[0], b[1] - a[1]) * .55, shade(pal.side, .72), pal.sideKind, 0, yaw, 0);
          w.box(m[0], y - .045, m[1], .12, .08, Math.hypot(b[0] - a[0], b[1] - a[1]) * .96, shade(pal.side, .6), 'plain', 0, yaw, 0);
        }
        continue;
      }
      const tall = look === 'bridge' || look === 'rope';
      const hi = look === 'cloud' ? .2 : .14, wide = .26;
      const sec = r.map(p => ({ l: put(p, -.03), r: put(p, wide - .03), y: F.y + p.y + hi, b: F.y + p.y - .05 }));
      if (look !== 'cloud') strip(w, sec, shade(pal.trim, 1), shade(pal.trim, .82), shade(pal.trim, .6), 'plain', 'plain');
      let walked = 0;
      for (let i = 0; i < r.length; i++) {
        if (i) { const a = put(r[i - 1], 0), b = put(r[i], 0); walked += Math.hypot(a[0] - b[0], a[1] - b[1]); }
        const endOfRun = i === 0 || i === r.length - 1;
        const q = put(r[i], .12), y = F.y + r[i].y;
        if (look === 'cloud') {
          const o = put(r[i], -.2), k = noise(o[0], o[1], 3), soft = mix(pal.trim, '#ffffff', .45);
          for (const yaw of [k, k + .785]) w.box(o[0], y - .34 - k * .16 - (yaw > k ? .012 : 0), o[1], .8 + k * .45, .5 + k * .2, .8 + k * .45, shade(soft, .9 + k * .1), 'plain', 0, yaw, 0);
          w.box(q[0], y + .05 + k * .03, q[1], .34 + k * .2, .16 + k * .1, .5, soft, 'plain', 0, k * 3, 0);
          continue;
        }
        if (!endOfRun && walked < (tall ? 1.7 : 3.1)) continue;
        walked = 0;
        const h = tall ? .92 : .42;
        w.box(q[0], y + h / 2, q[1], .24, h, .24, shade(pal.trim, .78), look === 'rope' || look === 'plank' ? 'wood' : 'stone');
        w.box(q[0], y + h + .06, q[1], .36, .14, .36, shade(pal.trim, 1.12), 'plain', 0, .785, 0);
      }
      if (tall) for (let i = 0; i + 1 < r.length; i++) {
        const a = put(r[i], .12), b = put(r[i + 1], .12), ya = F.y + r[i].y, yb = F.y + r[i + 1].y;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]), tip = -Math.atan2(yb - ya, len);
        const sag = look === 'rope' ? .12 * (i % 2) : 0;
        w.box((a[0] + b[0]) / 2, (ya + yb) / 2 + .82 - sag, (a[1] + b[1]) / 2, look === 'rope' ? .08 : .16, look === 'rope' ? .08 : .13, len + .06, look === 'rope' ? '#c8a878' : pal.trim, look === 'rope' ? 'cloth' : 'stone', tip, yaw, 0);
        if (look === 'bridge') w.box((a[0] + b[0]) / 2, (ya + yb) / 2 + .42, (a[1] + b[1]) / 2, .12, .1, len + .06, shade(pal.trim, .7), 'stone', tip, yaw, 0);
      }
    }
  }

  const walled = (C, x, z, y) => near(C.W, x, z, s => (s.part === 'wall' || s.part === 'arch') && reach(s, x, z) <= 0 && out[0] > y + .5 && under(s, out[0]) <= y + .1);

  // how far down there is nothing to walk on, under a solid's footprint points
  function roomUnder(C, s, pts) {
    let room = 99;
    for (const [x, z, y] of pts) for (const probe of C.probes) near(probe, x, z, o => {
      if (!o.walk || o === s || o.g === s.g) return false;
      const n = faces(o, x, z);
      for (let k = 0; k < n; k++) if (out[k] < y - 1) room = Math.min(room, y - out[k]);
      return false;
    });
    return room;
  }

  function drawRect(C, w, s, F, pal, look, jit) {
    const hw = s.hw, d = s.z1 - s.z0, z0 = s.z0, slab = s.bot === undefined;
    const Y = lz => F.y + (s.ramp ? rampY(s.ramp, lz) : 0) + jit;
    const R = s.ramp, sloped = R && Math.abs(R.dy) > .01;
    const planks = look === 'plank' || look === 'rope', stairs = look === 'stairs' && sloped;
    const grain = (lz, k = 0) => { const [x, z] = F.world(k, lz); return noise(Math.round(x * 2), Math.round(z * 2)); };
    const botAt = lz => s.lbase !== undefined ? F.y - s.ly + s.lbase : Y(lz) - s.thick;
    if (slab) {
      // cut the length at the slope breaks and every metre or so
      const step = stairs ? .6 : planks ? .7 : look === 'branch' ? 1 : R ? 1.3 : 2.4;
      const cuts = [z0, s.z1];
      if (sloped) cuts.push(R.fa, R.len - R.fb);
      const base = [...new Set(cuts)].filter(v => v >= z0 && v <= s.z1).sort((a, b) => a - b), zs = [base[0]];
      for (let i = 1; i < base.length; i++) { const m = Math.max(1, Math.ceil((base[i] - base[i - 1]) / step - .01)); for (let k = 1; k <= m; k++) zs.push(base[i - 1] + (base[i] - base[i - 1]) * k / m); }
      const across = R || planks ? 1 : Math.max(1, Math.ceil(hw * 2 / 2.4)), cols = Array.from({ length: across }, (_, i) => [-hw + i * hw * 2 / across, -hw + (i + 1) * hw * 2 / across, i]);
      const shadeOf = (i, c, lz) => {
        const n = grain(lz, c);
        if (planks) return mix(shade(pal.top, i % 2 ? .9 : 1.06), pal.trim, n * .08);
        if (stairs) return shade(pal.top, .96 + n * .08);
        return shade(pal.top, ((i + c) % 2 ? .955 : 1.035) + (n - .5) * .05);
      };
      let prev = null;
      for (let i = 0; i + 1 < zs.length; i++) {
        const a = zs[i], b = zs[i + 1], flat = stairs && (Y(a) !== Y(b));
        const ym = flat ? Y((a + b) / 2) : null;
        const sec = (lz, l, r) => ({ l: F.at(l, lz), r: F.at(r, lz), y: ym ?? Y(lz), b: botAt(lz) });
        if (stairs) risers(w, F.at(-hw, a), F.at(hw, a), prev ?? Y(a), ym ?? Y(a), F.at(0, a - 1), F.at(0, a + 1), pal);
        prev = ym ?? Y(b);
        for (let c = 0; c < cols.length; c++) {
          const [x0, x1] = cols[c], S = [sec(a, x0, x1), sec(b, x0, x1)];
          w.face([[S[0].l[0], S[0].y, S[0].l[1]], [S[0].r[0], S[0].y, S[0].r[1]], [S[1].r[0], S[1].y, S[1].r[1]], [S[1].l[0], S[1].y, S[1].l[1]]], [0, 1, 0], shadeOf(i, cols[c][2], (a + b) / 2), pal.pattern);
        }
        if (planks) { const p = F.at(0, a + .025); w.box(p[0], (ym ?? Y(a)) + .004, p[1], .05, .006, hw * 2 - .1, shade(pal.top, .55), 'plain', 0, Math.atan2(F.at(1, 0)[0] - F.at(0, 0)[0], F.at(1, 0)[1] - F.at(0, 0)[1]), 0); }
        const S = [sec(a, -hw, hw), sec(b, -hw, hw)];
        sides(w, S, pal);
        if (stairs && flat) {                            // a bright nosing on every step (never on a landing)
          const p = F.at(0, R.dy > 0 ? a + .07 : b - .07), side = F.at(1, 0), o = F.at(0, 0);
          w.box(p[0], (ym ?? Y(a)) + .006, p[1], .11, .012, hw * 2 - .5, pal.trim, 'plain', 0, Math.atan2(side[0] - o[0], side[1] - o[1]), 0);
        }
      }
      if (stairs) risers(w, F.at(-hw, s.z1), F.at(hw, s.z1), prev, Y(s.z1), F.at(0, s.z1 - 1), F.at(0, s.z1 + 1), pal);
      if (s.lbase !== undefined) for (const e of [-1, 1]) {
        const a = F.at(e * (hw - .012), z0), b = F.at(e * (hw - .012), s.z1), o = F.at(0, z0), q = F.at(e, z0);
        w.face([[a[0], botAt(z0), a[1]], [b[0], botAt(s.z1), b[1]], [b[0], Y(s.z1) - .22, b[1]], [a[0], Y(z0) - .22, a[1]]], [q[0] - o[0], 0, q[1] - o[1]], shade(pal.side, .9), pal.sideKind);
      }
      for (const [lz, dir] of [[z0, -1], [s.z1, 1]]) {   // end caps
        const l = F.at(-hw, lz), r = F.at(hw, lz), f = F.at(0, lz + dir), o = F.at(0, lz), y = Y(lz);
        w.face([[l[0], y, l[1]], [r[0], y, r[1]], [r[0], y - .16, r[1]], [l[0], y - .16, l[1]]], [f[0] - o[0], 0, f[1] - o[1]], shade(pal.trim, .9));
        w.face([[l[0], y - .16, l[1]], [r[0], y - .16, r[1]], [r[0], botAt(lz), r[1]], [l[0], botAt(lz), l[1]]], [f[0] - o[0], 0, f[1] - o[1]], pal.side, pal.sideKind);
      }
      if (look === 'branch') for (let lz = z0 + .6; lz < s.z1 - .3; lz += 1.1) {
        for (const e of [-1, 1]) { const p = F.at(e * (hw - .04), lz), n = noise(p[0], p[1]); w.box(p[0], Y(lz) - s.thick * .55, p[1], .34 + n * .2, s.thick * .8, .8, shade(pal.side, .85 + n * .3), 'bark', 0, F.local ? s.lyaw : s.yaw, e * .2); }
        const p = F.at((noise(lz, s.n) - .5) * hw, lz); w.box(p[0], Y(lz) + .006, p[1], .12, .008, 1, shade(pal.top, .72), 'bark', sloped ? -Math.atan2(Y(lz + .5) - Y(lz - .5), 1) : 0, F.local ? s.lyaw : s.yaw, 0);
      }
      if (s.lbase === undefined) keel(C, w, s, F, pal, look, hw, z0, d, Y);
    } else wall(C, w, s, F, pal, hw, z0, d, jit);
    if (s.walk) {
      const line = (from, to, normal) => {
        const len = Math.hypot(to[0] - from[0], to[1] - from[1]), m = Math.max(1, Math.round(len / .75));
        const marks = new Set(Array.from({ length: m + 1 }, (_, i) => i / m));
        if (sloped && from[1] !== to[1]) for (const b of [R.fa, R.len - R.fb]) { const u = (b - from[1]) / (to[1] - from[1]); if (u > .02 && u < .98) marks.add(u); }
        return [...marks].sort((a, b) => a - b).map(u => { const l = [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u]; return { l, n: normal, y: s.ramp ? rampY(s.ramp, l[1]) : 0 }; });
      };
      const ends = s.part === 'stair' ? [] : [line([-hw, z0], [hw, z0], [0, -1]), line([-hw, s.z1], [hw, s.z1], [0, 1])];
      edge(C, w, s, F, line([-hw, z0], [-hw, s.z1], [-1, 0]), pal, look, s.open || s.openSide === -1);
      edge(C, w, s, F, line([hw, z0], [hw, s.z1], [1, 0]), pal, look, s.open || s.openSide === 1);
      for (const pts of ends) edge(C, w, s, F, pts, pal, look);
    }
  }

  // the face between two steps, turned toward the lower one
  function risers(w, l, r, before, after, back, ahead, pal) {
    if (Math.abs(after - before) < .02) return;
    const to = after > before ? back : ahead, from = after > before ? ahead : back, hi = Math.max(before, after), lo = Math.min(before, after);
    w.face([[l[0], hi, l[1]], [r[0], hi, r[1]], [r[0], lo, r[1]], [l[0], lo, l[1]]], [to[0] - from[0], 0, to[1] - from[1]], shade(pal.side, 1.08), pal.sideKind);
  }

  // the two long faces of a two-section piece, trim band over body
  function sides(w, S, pal) {
    const [a, c] = S;
    const under_ = [[a.l[0], a.b, a.l[1]], [a.r[0], a.b, a.r[1]], [c.r[0], c.b, c.r[1]], [c.l[0], c.b, c.l[1]]];
    w.face(under_, [0, -1, 0], pal.under, pal.sideKind);
    for (const [p, o] of [['l', 'r'], ['r', 'l']]) {
      const dir = [a[p][0] + c[p][0] - a[o][0] - c[o][0], 0, a[p][1] + c[p][1] - a[o][1] - c[o][1]];
      w.face([[a[p][0], a.y, a[p][1]], [c[p][0], c.y, c[p][1]], [c[p][0], c.y - .16, c[p][1]], [a[p][0], a.y - .16, a[p][1]]], dir, shade(pal.trim, .9));
      w.face([[a[p][0], a.y - .16, a[p][1]], [c[p][0], c.y - .16, c[p][1]], [c[p][0], c.b, c[p][1]], [a[p][0], a.b, a[p][1]]], dir, pal.side, pal.sideKind);
    }
  }

  // a rocky (or rooted, or cloudy) belly under a slab, never deeper than the room below allows
  function keel(C, w, s, F, pal, look, hw, z0, d, Y) {
    const pts = [];
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const lx = -hw + hw * i / 2, lz = z0 + d * j / 4, [x, z] = F.world(lx, lz); pts.push([x, z, s.y + (s.ramp ? rampY(s.ramp, lz) : 0)]); }
    const room = roomUnder(C, s, pts), k = clamp((room - 2.4 - s.thick) * .7, 0, clamp(Math.min(hw * 2, d) * .2, .35, 2.2));
    if (k < .15 || s.g.p.hold === 'none') return;
    const tint = look === 'cloud' ? mix(pal.under, '#ffffff', .25) : pal.under, kind = look === 'cloud' ? 'snow' : pal.sideKind;
    if (s.ramp) {                                      // a spine beam following the slope
      const m = Math.max(1, Math.round(d / 2));
      for (let i = 0; i < m; i++) {
        const a = z0 + d * i / m, b = z0 + d * (i + 1) / m;
        const sec = lz => ({ l: F.at(-hw * .5, lz), r: F.at(hw * .5, lz), y: Y(lz) - s.thick + .02, b: Y(lz) - s.thick - k * .55 });
        strip(w, [sec(a), sec(b)], null, shade(tint, .9), shade(tint, .7), kind, kind);
      }
      return;
    }
    const layer = (inset, top, bot, f) => { const ix = hw - hw * inset, a = z0 + d * inset / 2, b = z0 + d - d * inset / 2; prism(w, [F.at(-ix, a), F.at(ix, a), F.at(ix, b), F.at(-ix, b)], F.y - s.thick - top, F.y - s.thick - bot, null, shade(tint, f), shade(tint, f * .75), kind, kind); };
    layer(.14, -.02, k * .45, .94); layer(.4, k * .45, k * .8, .8); if (k > .8) layer(.68, k * .8, k * 1.2, .66);
    for (let i = 0; i < Math.min(14, Math.round((hw + d / 2) * .8)); i++) {
      const lx = (noise(s.n, i) - .5) * hw * 1.6, lz = z0 + d / 2 + (noise(i, s.n, 2) - .5) * d * .8, p = F.at(lx, lz), h = k * (.4 + noise(i, i, s.n) * .8);
      w.box(p[0], F.y - s.thick - h / 2 - k * .25, p[1], .3 + noise(i, 3) * .5, h, .3 + noise(i, 5) * .5, shade(tint, .7 + noise(i, 9) * .25), kind, 0, noise(i, 7) * 3, 0);
    }
  }

  // block pieces: a wall body with courses, plinth and capstones
  function wall(C, w, s, F, pal, hw, z0, d, jit) {
    const y1 = F.y + jit, y0 = F.y + s.bot, rect = (m, a = 0) => [F.at(-hw - m, z0 - m), F.at(hw + m, z0 - m), F.at(hw + m, z0 + d + m), F.at(-hw - m, z0 + d + m)];
    prism(w, rect(0), y1, y0, shade(pal.top, 1), pal.side, shade(pal.under, .8), pal.pattern, pal.sideKind, shade(pal.trim, .92));
    const bands = Math.min(8, Math.floor((y1 - y0) / 2.2));
    for (let i = 1; i <= bands; i++) { const y = y1 - i * 2.2; if (y > y0 + .5) prism(w, rect(.07), y, y - .18, shade(pal.trim, .75), shade(pal.side, .78), shade(pal.side, .5), 'plain', pal.sideKind); }
    if (y1 - y0 > 2) prism(w, rect(.2), y0 + .8, y0, shade(pal.under, 1.2), pal.under, shade(pal.under, .7), 'stone', 'stone');
    for (let i = 0; i < Math.min(30, Math.round((hw + d / 2) * (y1 - y0) / 6)); i++) {          // odd stones standing proud
      const face = i % 4, u = noise(s.n, i) * 2 - 1, y = y0 + .9 + noise(i, s.n, 4) * Math.max(0, y1 - y0 - 1.8);
      const p = face < 2 ? F.at(u * (hw - .4), face ? z0 - .03 : z0 + d + .03) : F.at(face === 2 ? -hw - .03 : hw + .03, z0 + d / 2 + u * (d / 2 - .4));
      w.box(p[0], y, p[1], .5, .3, .5, shade(pal.side, noise(i, 2) > .5 ? 1.14 : .84), 'stone', 0, F.local ? s.lyaw : s.yaw, 0);
    }
  }

  function drawRound(C, w, s, F, pal, look, jit) {
    const y = F.y + jit, r = s.r1, r0 = s.r0, o = F.at(0, 0), slab = s.bot === undefined;
    const n = clamp(Math.round(r * 7), 16, 56);
    if (slab) {
      const rings_ = Math.max(1, Math.round((r - r0) / 2.2));
      for (let k = 0; k < rings_; k++) {                 // concentric paving, flush and closed
        const a = r0 + (r - r0) * k / rings_, b = r0 + (r - r0) * (k + 1) / rings_, parts = Math.max(6, Math.round(b * 2.4));
        for (let i = 0; i < n; i++) {
          const t = i / n * TAU, u = (i + 1) / n * TAU, p = (ang, rad) => [o[0] + Math.sin(ang) * rad, y, o[1] + Math.cos(ang) * rad];
          const c = shade(pal.top, ((Math.floor(i / n * parts) + k) % 2 ? .955 : 1.035) + (look === 'branch' && k % 2 ? -.12 : 0));
          w.face(a > .01 ? [p(t, a), p(t, b), p(u, b), p(u, a)] : [p(0, 0), p(t, b), p(u, b)], [0, 1, 0], c, pal.pattern);
        }
      }
      const outer = circle(o[0], o[1], r, n);
      if (r0 <= 0) prism(w, outer, y, y - s.thick, null, pal.side, pal.under, 'plain', pal.sideKind, shade(pal.trim, .9));
      else {
        const sec = i => { const t = i / n * TAU; return { l: [o[0] + Math.sin(t) * r, o[1] + Math.cos(t) * r], r: [o[0] + Math.sin(t) * r0, o[1] + Math.cos(t) * r0], y, b: y - s.thick }; };
        for (let i = 0; i < n; i++) sides(w, [sec(i), sec(i + 1)], pal);
      }
      if (s.part !== 'land') {
        const pts = []; for (let i = 0; i < 8; i++) for (const k of [.35, .9]) pts.push([s.x + Math.sin(i * .785) * r * k, s.z + Math.cos(i * .785) * r * k, s.y]);
        const room = roomUnder(C, s, [...pts, [s.x, s.z, s.y]]), deep = clamp((room - 2.4 - s.thick) * .7, 0, clamp(r * .45, .35, 2.6));
        if (deep > .15 && s.g.p.hold !== 'none') {
          const tint = look === 'cloud' ? mix(pal.under, '#ffffff', .25) : pal.under, kind = look === 'cloud' ? 'snow' : pal.sideKind, m = Math.max(10, n >> 1);
          [[.86, -.02, .42, .94], [.62, .42, .76, .8], [.36, .76, 1.1, .66]].forEach(([k, a, b, f], i) => { if (r0 < r * k - .5) prism(w, circle(o[0], o[1], r * k, m, i * .4), y - s.thick - a * deep, y - s.thick - b * deep, null, shade(tint, f), shade(tint, f * .75), kind, kind); });
        }
      }
    } else {                                             // towers and trunks
      const y1 = y, y0 = F.y + s.bot, m = clamp(Math.round(r * 8), 12, 28), ring_ = (rad, a, b, side, top, kind = pal.sideKind) => prism(w, circle(o[0], o[1], rad, m), a, b, top, side, shade(side, .6), 'plain', kind);
      prism(w, circle(o[0], o[1], r, m), y1, y0, shade(pal.top, 1), pal.side, shade(pal.under, .8), pal.pattern, pal.sideKind, shade(pal.trim, .92));
      for (let at = y1 - 2.6, i = 0; at > y0 + .5 && i < 14; at -= 2.6, i++) ring_(r + .09, at, at - .22, shade(pal.side, .76), shade(pal.trim, .7));
      if (y1 - y0 > 2) ring_(r + .28, y0 + 1, y0, pal.under, shade(pal.under, 1.2));
      for (let i = 0; i < m; i += 2) { const t = (i + .5) / m * TAU, h = (y1 - y0) * (.35 + noise(s.n, i) * .5); w.box(o[0] + Math.sin(t) * r, y1 - .3 - h / 2, o[1] + Math.cos(t) * r, r * .22, h, .14, shade(pal.side, noise(i, 6) > .5 ? 1.1 : .86), pal.sideKind, 0, t, 0); }
    }
    if (s.walk) for (const [rad, dir] of r0 > 0 ? [[r, 1], [r0, -1]] : [[r, 1]]) {
      const m = Math.max(12, Math.round(TAU * rad / .75)), pts = [];
      for (let i = 0; i <= m; i++) { const t = i / m * TAU; pts.push({ l: [Math.sin(t) * rad, Math.cos(t) * rad], n: [Math.sin(t) * dir, Math.cos(t) * dir], y: 0 }); }
      edge(C, w, s, F, pts, pal, look);
    }
  }

  function drawHelix(C, w, s, F, pal, look, jit) {
    const r = s.r, hw = s.w / 2, total = Math.abs(s.sweep), dir = Math.sign(s.sweep), o = F.at(0, 0);
    const stairs = look === 'stairs', planks = look === 'plank' || look === 'rope';
    const m = Math.ceil(total * r / (stairs ? .62 : planks ? .7 : .85));
    const Y = f => F.y + helixY(s, f) + jit;
    const ang = f => (F.local ? s.lyaw : s.yaw) + s.a0 + f * dir;
    const pt = (f, rad) => [o[0] + Math.sin(ang(f)) * rad, o[1] + Math.cos(ang(f)) * rad];
    let prev = null;
    const riser = (f, next) => { if (stairs) risers(w, pt(f, r + hw), pt(f, r - hw), prev ?? Y(f), next, pt(f - .5 / r, r), pt(f + .5 / r, r), pal); };
    for (let i = 0; i < m; i++) {
      const a = total * i / m, b = total * (i + 1) / m, ym = stairs && Y(a) !== Y(b) ? Y((a + b) / 2) : null;
      const sec = f => ({ l: pt(f, r + hw), r: pt(f, r - hw), y: ym ?? Y(f), b: Y(f) - s.thick });
      const S = [sec(a), sec(b)], n = noise(i, s.n);
      w.face([[S[0].l[0], S[0].y, S[0].l[1]], [S[0].r[0], S[0].y, S[0].r[1]], [S[1].r[0], S[1].y, S[1].r[1]], [S[1].l[0], S[1].y, S[1].l[1]]], [0, 1, 0], planks ? shade(pal.top, i % 2 ? .9 : 1.06) : shade(pal.top, (i % 2 ? .955 : 1.035) + (n - .5) * .05), pal.pattern);
      sides(w, S, pal);
      if (stairs || planks) { const f = stairs ? (dir ? a : b) : a, c = pt(f + .06 / r, r); w.box(c[0], (ym ?? Y(a)) + .005, c[1], s.w - .5, .01, .08, stairs ? pal.trim : shade(pal.top, .55), 'plain', 0, ang(f) - Math.PI / 2, 0); }
      riser(a, ym ?? Y(a));
      prev = ym ?? Y(b);
      if (i % 2 === 0) {                                 // a bracket under the outer half
        const f = (a + b) / 2, c = pt(f, r - hw * .2);
        w.box(c[0], Y(f) - s.thick - .16, c[1], .3, .34, s.w * .8, shade(pal.under, .85), pal.sideKind, 0, ang(f), 0);
      }
    }
    riser(total, Y(total));
    for (const [f, k] of [[0, -1], [total, 1]]) {
      const l = pt(f, r + hw), q = pt(f, r - hw), y = Y(f), away = pt(f + k * .2, r), here = pt(f, r);
      w.face([[l[0], y, l[1]], [q[0], y, q[1]], [q[0], y - s.thick, q[1]], [l[0], y - s.thick, l[1]]], [away[0] - here[0], 0, away[1] - here[1]], pal.side, pal.sideKind);
    }
    // edges, in the solid's own frame (angle measured from its yaw)
    const local = (f, rad) => [Math.sin(s.a0 + f * dir) * rad, Math.cos(s.a0 + f * dir) * rad];
    for (const [rad, side] of [[r + hw, 1], [r - hw, -1]]) {
      const cnt = Math.ceil(total * rad / .75), pts = [];
      for (let i = 0; i <= cnt; i++) { const f = total * i / cnt, a = s.a0 + f * dir; pts.push({ l: local(f, rad), n: [Math.sin(a) * side, Math.cos(a) * side], y: helixY(s, f) }); }
      edge(C, w, s, F, pts, pal, look);
    }
    for (const [f, k] of [[0, -1], [total, 1]]) {
      const a = s.a0 + f * dir, t = [Math.cos(a) * dir * k, -Math.sin(a) * dir * k], pts = [0, .33, .67, 1].map(u => ({ l: local(f, r - hw + s.w * u), n: t, y: helixY(s, f) }));
      edge(C, w, s, F, pts, pal, look);
    }
  }

  /* ---------- what holds a floating piece up ---------- */
  function holds(C, w, g) {
    const hold = g.p.hold;
    if (!hold || hold === 'none') return;
    const floorY = C.W.floorY, pal = paletteOf(C.W.map, g.p), spots = [];
    for (const s of g.solids) {
      if (s.kind === 'rect') {
        if (s.ramp) for (let lz = Math.min(2.5, s.z1 / 2); lz < s.z1; lz += 7) spots.push([s, 0, lz, s.y + rampY(s.ramp, lz), s.hw]);
        else for (const lx of [-1, 1]) for (const lz of [-1, 1]) spots.push([s, lx * Math.max(0, s.hw - 1.1), (s.z0 + s.z1) / 2 + lz * Math.max(0, (s.z1 - s.z0) / 2 - 1.1), s.y, s.hw]);
      } else if (s.kind === 'round') { if (s.part !== 'land') for (let i = 0; i < (s.r1 > 3 ? 4 : 1); i++) spots.push([s, s.r1 > 3 ? Math.sin(i * 1.57 + .785) * s.r1 * .68 : 0, s.r1 > 3 ? Math.cos(i * 1.57 + .785) * s.r1 * .68 : 0, s.y, s.r1]); else spots.push([s, 0, 0, s.y, s.r1]); }
      else for (let f = .5; f < Math.abs(s.sweep); f += 1.6) { const a = s.a0 + f * Math.sign(s.sweep); spots.push([s, Math.sin(a) * s.r, Math.cos(a) * s.r, s.y + helixY(s, f), s.w / 2]); }
    }
    const world = (s, lx, lz) => [s.x + lx * s.c + lz * s.s, s.z - lx * s.s + lz * s.c];
    const clear = (x, z, lo, hi, s) => { for (const [a, b] of [[0, 0], [.9, 0], [-.9, 0], [0, .9], [0, -.9]]) for (const probe of C.probes) if (near(probe, x + a, z + b, o => { if (o.g === s.g) return false; const n = faces(o, x + a, z + b); for (let k = 0; k < n; k++) if (out[k] > lo && out[k] < hi) return true; return false; })) return false; return true; };
    const local = g.dyn;
    const put = (x, y, z) => { if (!local) return [x, y, z]; const c = Math.cos(g.yaw), n = Math.sin(g.yaw), dx = x - g.x, dz = z - g.z; return [dx * c - dz * n, y - g.y, dx * n + dz * c]; };
    const box = (x, y, z, sx, sy, sz, col, kind, ry = 0) => { const p = put(x, y, z); w.box(p[0], p[1], p[2], sx, sy, sz, col, kind, 0, ry, 0); };
    if (hold === 'balloon') {
      const s = g.solids[0], [x0, z0, x1, z1] = bbox(s), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const wide = x1 - x0 <= z1 - z0, half = (wide ? x1 - x0 : z1 - z0) / 2;
      for (const e of [-1, 1]) {
        const bx = cx + (wide ? e * (half + 1.7) : 0), bz = cz + (wide ? 0 : e * (half + 1.7)), by = s.y + 6.2;
        [[1.7, -1.5], [2.8, -.7], [3.3, .3], [2.9, 1.3], [1.9, 2.1], [.8, 2.6]].forEach(([d, dy], i) => { const col = i % 2 ? pal.trim : mix(pal.top, '#ff6a5a', .55); box(bx, by + dy, bz, d, .9, d, col, 'cloth'); box(bx, by + dy, bz, d * .92, .88, d * .92, shade(col, .9), 'cloth', .785); });
        box(bx, by - 2.2, bz, .7, .5, .7, '#6a4a2a', 'wood');
        for (const q of [-1, 1]) {                       // two ropes down to the near edge
          const ax = cx + (wide ? e * half : q * half * .6), az = cz + (wide ? q * half * .6 : e * half), ay = s.y - .2;
          const dx = bx - ax, dy = by - 2.2 - ay, dz = bz - az, len = Math.hypot(dx, dy, dz), from = put(ax, ay, az), to = put(bx, by - 2.2, bz);
          for (let i = 0; i < Math.ceil(len / .5); i++) { const u = (i + .5) / Math.ceil(len / .5); w.box(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u, .07, len / Math.ceil(len / .5) + .1, .07, '#c8a878', 'cloth', Math.atan2(Math.hypot(to[0] - from[0], to[2] - from[2]), to[1] - from[1]), Math.atan2(to[0] - from[0], to[2] - from[2]), 0); }
        }
      }
      return;
    }
    let placed = 0;
    for (const [s, lx, lz, y, half] of spots) {
      const [x, z] = world(s, lx, lz), bottom = y - s.thick;
      if (hold === 'pillar' || hold === 'root') {
        const ground = C.W.land ? C.W.land.topBelow(x, z, bottom - .3) : -Infinity;
        if (ground === -Infinity && !clear(x, z, floorY, bottom - .3, s)) continue;
        const foot = ground > -Infinity ? ground - .2 : floorY - 3, H = bottom - foot, r = clamp(half * .3, .45, 1.1);
        if (ground > -Infinity && H < .9) { placed++; continue; }
        if (hold === 'pillar') {
          box(x, foot + H / 2, z, r * 1.5, H, r * 1.5, pal.under, 'stone'); box(x, foot + H / 2, z, r * 1.42, H - .02, r * 1.42, shade(pal.under, .86), 'stone', .785);
          box(x, bottom - .25, z, r * 2.3, .5, r * 2.3, pal.side, 'stone'); box(x, bottom - .62, z, r * 1.9, .26, r * 1.9, shade(pal.side, .8), 'stone', .785);
          box(x, floorY + .3, z, r * 2.5, 1.4, r * 2.5, shade(pal.under, .75), 'stone');
          for (let at = bottom - 4.5; at > floorY + 2; at -= 4.5) box(x, at, z, r * 1.85, .34, r * 1.85, shade(pal.side, .8), 'stone');
        } else {
          const m = Math.max(2, Math.ceil(H / 1.3));
          for (let i = 0; i < m; i++) {
            const u = i / m, t = r * (1.5 - u * .7) + (i === m - 1 ? .6 : 0), ox = Math.sin(i * .9 + s.n) * .28 * Math.min(1, u * 3), oz = Math.cos(i * .7 + s.n) * .28 * Math.min(1, u * 3);
            box(x + ox, bottom - H * (i + .5) / m, z + oz, t, H / m + .14, t, shade(pal.side, .85 + noise(i, s.n) * .28), 'bark', i * .5);
            if (i % 3 === 1) box(x + ox + Math.cos(i) * t * .7, bottom - H * (i + .5) / m, z + oz + Math.sin(i) * t * .7, .22, H / m * 1.4, .22, shade(pal.side, .72), 'bark', i);
          }
        }
        placed++;
      } else if (hold === 'chain') {
        if (!clear(x, z, y + .5, y + 30, s)) continue;
        const top = Math.min(y + 15, 62);
        for (let at = y, i = 0; at < top; at += .42, i++) box(x, at + .2, z, i % 2 ? .1 : .3, .5, i % 2 ? .3 : .1, '#5a5870', 'metal');
        box(x, y + .08, z, .5, .16, .5, '#8a88a0', 'metal');
        const puffC = mix(C.W.map.theme?.sky?.[1] ?? '#c8d0e8', '#ffffff', .6);
        for (let i = 0; i < 6; i++) box(x + (noise(i, s.n) - .5) * 2.4, top + noise(s.n, i) * 1, z + (noise(i, 8) - .5) * 2.4, 1.8, 1.1, 1.8, shade(puffC, .92 + noise(i, 4) * .1), 'snow', i);
        placed++;
      }
    }
    if (hold === 'cloud' || (!placed && hold)) {          // a raft of cloud (also the fallback)
      for (const s of g.solids) {
        const [x0, z0, x1, z1] = bbox(s);
        const pts = [[s.x, s.z, s.y]];
        for (const u of [.15, .5, .85]) for (const v of [.15, .5, .85]) pts.push([x0 + (x1 - x0) * u, z0 + (z1 - z0) * v, s.y]);
        const room = roomUnder(C, s, pts), depth = clamp((room - 2.4 - s.thick), 0, 2);
        if (depth < .5) continue;
        const soft = mix(C.W.map.theme?.sky?.[1] ?? '#c8d0e8', '#ffffff', .65);
        for (let x = x0 + .6; x < x1; x += 1.7) for (let z = z0 + .6; z < z1; z += 1.7) {
          if (!stands(C.W, x, z, s.y - 8, s.y + 8)) continue;
          const k = noise(x, z), h = depth * (.45 + k * .5), sz = 1.5 + k * .8;
          box(x, s.y - s.thick - h / 2 + .02, z, sz, h, sz, shade(soft, .84 + k * .16), 'snow', k * 2);
        }
      }
    }
  }

  const corners = (s, F, m = 0) => [F.at(-s.hw - m, s.z0 - m), F.at(s.hw + m, s.z0 - m), F.at(s.hw + m, s.z1 + m), F.at(-s.hw - m, s.z1 + m)];
  const outline = (s, F) => s.kind === 'poly' ? s.pts.map(q => F.at(...q)) : corners(s, F);

  // a stretch of wall (or a post, or the stone over a door): body, cap and skirting
  function drawWall(C, w, s, F, pal) {
    const y1 = F.y, y0 = F.y + s.bot, body = pal.wall ?? mix(pal.side, pal.top, .25), tall = y1 - y0 > 1.3;
    if (s.part === 'leaf') return;                     // door leaves have meshes of their own
    prism(w, corners(s, F), y1, y0, shade(pal.trim, .96), body, shade(pal.under, .9), 'plain', pal.sideKind, shade(pal.trim, .9));
    if (s.part === 'wall' && tall && y0 - F.y + s.ly - s.bot < .1) prism(w, corners(s, F, .06), y0 + .28, y0 + .002, shade(body, .7), shade(body, .72), null, 'plain', 'stone');
    if (s.part === 'wall' && s.g.p.crenel) { const long = s.z1 - s.z0 > s.hw * 2, len = long ? s.z1 - s.z0 : s.hw * 2; for (let u = .45; u < len - .3; u += 1.2) { const q = long ? F.at(0, s.z0 + u) : F.at(-s.hw + u, (s.z0 + s.z1) / 2); w.box(q[0], y1 + .24, q[1], long ? s.hw * 2 : .6, .5, long ? .6 : s.z1 - s.z0, shade(body, 1.08), pal.sideKind, 0, F.local ? s.lyaw : s.yaw, 0); } }
  }

  const ARCH = { stone: ['#8a8aa0', 'stone'], wood: ['#8a5a32', 'wood'], bone: ['#e8ddc4', 'bone'], root: ['#6a4a30', 'bark'], crystal: ['#8ac8f0', 'metal'] };
  function drawArch(C, w, s, F) {
    const [c, kind] = ARCH[s.g.p.style ?? 'stone'] ?? ARCH.stone, y1 = F.y, y0 = F.y + s.bot, yaw = F.local ? s.lyaw : s.yaw, mid = F.at(0, 0);
    prism(w, corners(s, F), y1, y0, shade(c, 1.1), c, shade(c, .65), kind, kind);
    if (s.part === 'lintel') { prism(w, corners(s, F, .14), y1 + .16, y1 - .02, shade(c, 1.2), shade(c, .85), shade(c, .6), kind, kind); w.box(mid[0], (y0 + y1) / 2, mid[1], .7, .7, s.z1 - s.z0 + .1, '#ffd66a', 'rune', 0, yaw, .785); }
    else for (const y of [y0 + .22, y1 - .22]) prism(w, corners(s, F, .12), y + .2, y - .2, shade(c, 1.15), shade(c, .8), shade(c, .6), kind, kind);
  }

  // one span of a slung bridge: a closed slab so nothing shows through, planks on top, ropes unless open
  function drawSpan(C, w, s, F, pal) {
    const R = s.ramp, L = s.z1, Y = lz => F.y + R.dy * clamp(lz / L, 0, 1), hw = s.hw, yaw = F.local ? s.lyaw : s.yaw, tip = -Math.atan2(R.dy, L);
    const sec = lz => ({ l: F.at(-hw, lz), r: F.at(hw, lz), y: Y(lz) - .03, b: Y(lz) - s.thick });
    strip(w, [sec(0), sec(L)], shade(pal.top, .5), shade(pal.side, .8), shade(pal.under, .8), 'plain', pal.sideKind);
    const n = Math.max(1, Math.round(L / .6));
    for (let i = 0; i < n; i++) { const lz = (i + .5) * L / n, q = F.at(0, lz); w.box(q[0], Y(lz) - .03, q[1], hw * 2 - .06, .05, L / n - .07, mix(shade(pal.top, i % 2 ? .9 : 1.08), pal.trim, noise(s.n, i) * .12), 'wood', tip, yaw, 0); }
    if (s.g.p.open) return;
    for (const e of [-1, 1]) {
      const q = F.at(e * (hw - .08), L / 2), a = F.at(e * (hw - .08), .12);
      w.box(q[0], (Y(0) + Y(L)) / 2 + .82, q[1], .07, .07, Math.hypot(L, R.dy) + .04, '#d8b888', 'cloth', tip, yaw, 0);
      w.box(a[0], Y(.12) + .42, a[1], .12, .9, .12, shade(pal.trim, .7), 'wood', 0, yaw, 0);
    }
  }

  function drawLanding(C, w, s, F, pal, jit) {
    const y = F.y + jit, b = s.lbase !== undefined ? F.y - s.ly + s.lbase : y - s.thick;
    prism(w, outline(s, F), y, b, shade(pal.top, 1.04), pal.side, pal.under, pal.pattern, pal.sideKind, shade(pal.trim, .9));
    const P = s.pts, cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length;
    for (let i = 0; i < P.length; i++) {                // kerbs wherever a landing's edge drops away
      const a = P[i], c = P[(i + 1) % P.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      let nx = (c[1] - a[1]) / len, nz = (a[0] - c[0]) / len;
      if (nx * ((a[0] + c[0]) / 2 - cx) + nz * ((a[1] + c[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
      const m = Math.max(1, Math.round(len / .75));
      edge(C, w, s, F, Array.from({ length: m + 1 }, (_, k) => ({ l: [a[0] + (c[0] - a[0]) * k / m, a[1] + (c[1] - a[1]) * k / m], n: [nx, nz], y: 0 })), pal, 'stone', s.open);
    }
  }

  // how a special floor reads: ice streaks, honey blobs, slow lumps, creaking boards, cracks
  function overlay(C, w, s, F, pal) {
    const p = s.g.p, surf = typeof p.surf === 'string' ? p.surf : p.surf?.kind;
    if (!s.walk || (!surf && !p.crumble && !p.bounce && p.look !== 'boulder')) return;
    const Y = (lx, lz) => F.y + (s.ramp ? rampY(s.ramp, lz) : 0) + .004;
    const round = s.kind === 'round', hw = round ? s.r1 * .7 : s.hw, z0 = round ? -s.r1 * .7 : s.z0, z1 = round ? s.r1 * .7 : s.z1;
    if (s.kind === 'helix' || s.kind === 'poly') return;
    const sheet = (col, inset, kind = 'plain') => {
      if (round) { const o = F.at(0, 0), c = circle(o[0], o[1], s.r1 - inset, 20); w.face(c.map(q => [q[0], Y(0, 0), q[1]]), [0, 1, 0], col, kind); return; }
      const cuts = [z0 + inset, z1 - inset];
      if (s.ramp) for (const v of [s.ramp.fa, s.ramp.len - s.ramp.fb]) if (v > cuts[0] && v < z1 - inset) cuts.push(v);
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i++) { const q = [[-hw + inset, cuts[i]], [hw - inset, cuts[i]], [hw - inset, cuts[i + 1]], [-hw + inset, cuts[i + 1]]]; w.face(q.map(([lx, lz]) => { const a = F.at(lx, lz); return [a[0], Y(lx, lz), a[1]]; }), [0, 1, 0], col, kind); }
    };
    const scatter = (per, f) => { const n = Math.min(70, Math.round(hw * 2 * (z1 - z0) / per)); for (let i = 0; i < n; i++) { const lx = (noise(s.n, i, 1) - .5) * (hw * 2 - .8), lz = z0 + .4 + noise(i, s.n, 2) * (z1 - z0 - .8), q = F.at(lx, lz); f(q[0], Y(lx, lz), q[1], noise(i, 3, s.n), i); } };
    const yaw = F.local ? s.lyaw : s.yaw;
    if (p.look === 'boulder') for (let i = 0; i < 9; i++) {       // a tumbled rock, flat on top
      const q = F.at((noise(s.n, i) - .5) * (hw * 2 - .7), z0 + .35 + noise(i, s.n, 5) * (z1 - z0 - .7)), k = .5 + noise(i, 4, s.n) * .5;
      w.box(q[0], Y(0, 0) - s.thick - k * .35, q[1], k * 1.3, k, k * 1.2, shade(pal.side, .8 + noise(i, 6) * .35), 'crack', noise(i, 7) - .5, noise(i, 8) * 3, 0);
    }
    if (surf === 'ice') { sheet('#bfe6ff', .1, 'snow'); scatter(5, (x, y, z, k) => { w.box(x, y + .006, z, .09, .006, .7 + k, '#ffffff', 'plain', 0, yaw + .7, 0); w.box(x + .22, y + .006, z + .1, .05, .006, .3 + k * .4, '#ffffff', 'plain', 0, yaw + .7, 0); }); }
    else if (surf === 'sticky') { sheet('#e8a828', .18); scatter(4, (x, y, z, k) => { for (const a of [0, .785]) w.box(x, y + .02 + a * .004, z, .4 + k * .5, .05, .4 + k * .5, k > .5 ? '#c87a10' : '#ffc83a', 'plain', 0, a, 0); }); }
    else if (surf === 'slow') { sheet(shade(pal.top, .72), .14, 'sand'); scatter(2.2, (x, y, z, k) => w.box(x, y + .05, z, .24 + k * .3, .1 + k * .1, .24 + k * .3, mix(pal.top, '#f4ecd8', .35 + k * .4), 'snow', 0, k * 3, 0)); }
    else if (surf === 'squeak') { sheet('#a8784a', .1, 'wood'); for (let lz = z0 + .5; lz < z1 - .2; lz += .7) { const q = F.at(0, lz); w.box(q[0], Y(0, lz) + .006, q[1], hw * 2 - .3, .006, .07, '#5a3a1a', 'plain', 0, yaw, 0); for (const e of [-1, 1]) { const n = F.at(e * (hw - .35), lz + .3); w.box(n[0], Y(0, lz) + .02, n[1], .12, .03, .12, '#e8d8a0', 'metal', 0, yaw + .785, 0); } } }
    else if (surf === 'grip') { sheet('#c87850', .12, 'cloth'); scatter(3, (x, y, z) => { w.box(x, y + .008, z, .3, .008, .07, '#f0c890', 'plain', 0, .785, 0); w.box(x, y + .009, z, .3, .008, .07, '#f0c890', 'plain', 0, -.785, 0); }); }
    if (p.crumble) scatter(3, (x, y, z, k) => { w.box(x, y + .008, z, .06, .008, .6 + k * .5, shade(pal.under, .7), 'plain', 0, k * 6, 0); w.box(x, y + .009, z, .05, .008, .35 + k * .3, shade(pal.under, .7), 'plain', 0, k * 6 + 1.2, 0); });
    if (p.bounce) scatter(Math.max(9, hw * 2 * (z1 - z0) / 3), (x, y, z, k, i) => { for (const [r, h, col] of [[.95, .03, '#ff5a6a'], [.6, .055, '#ffffff'], [.32, .08, '#ffd23a']]) for (const a of [0, .785]) w.box(x, y + h / 2 + a * .003, z, r, h, r, col, 'cloth', 0, a, 0); });
  }

  function drawRoof(C, w, room) {
    const g = room.g, s = g.solids.find(q => q.part === 'roof' || q.part === 'roofdeck');
    if (!s || g.p.hide) return;
    const pal = paletteOf(C.W.map, g.p), F = frameOf(s, g.dyn), col = pal.roof ?? mix(pal.trim, '#a8483a', .5), roof = room.roof;
    if (s.part === 'roofdeck') { drawRect(C, w, s, F, pal, g.p.look ?? 'stone', -.006); return; }
    const y0 = F.y - .4, hw = s.hw, hd = (s.z1 - s.z0) / 2, yaw = F.local ? s.lyaw : s.yaw;
    if (roof === 'glass') {
      for (let lx = -hw; lx <= hw + .01; lx += hw * 2 / Math.max(2, Math.round(hw))) { const q = F.at(lx, 0); w.box(q[0], y0 + .1, q[1], .14, .18, hd * 2, shade(pal.trim, .9), 'metal', 0, yaw, 0); }
      for (let lz = -hd; lz <= hd + .01; lz += hd * 2 / Math.max(2, Math.round(hd))) { const q = F.at(0, lz); w.box(q[0], y0 + .12, q[1], hw * 2, .16, .14, shade(pal.trim, .9), 'metal', 0, yaw, 0); }
    } else if (roof === 'gable') {
      const long = hd >= hw, hi = y0 + clamp(Math.min(hw, hd) * .6, 1, 2.4), o = .35;
      const P = (a, b, y) => { const q = long ? F.at(a, b) : F.at(b, a); return [q[0], y, q[1]]; }, A = long ? hw + o : hd + o, B = long ? hd + o : hw + o;
      w.face([P(-A, -B, y0), P(A, -B, y0), P(A, B, y0), P(-A, B, y0)], [0, -1, 0], pal.under, 'wood');
      for (const e of [-1, 1]) {
        const up = P(e, 0, 0), o0 = P(0, 0, 0);
        w.face([P(e * A, -B, y0), P(e * A, B, y0), P(0, B, hi), P(0, -B, hi)], [(up[0] - o0[0]) * (hi - y0), A, (up[2] - o0[2]) * (hi - y0)], shade(col, e > 0 ? 1 : .86), 'roof');
        const end = P(0, e, 0);
        w.face([P(-A, e * (B - o), y0), P(A, e * (B - o), y0), P(0, e * (B - o), hi)], [end[0] - o0[0], 0, end[2] - o0[2]], pal.side, pal.sideKind);
      }
      const q = F.at(0, 0); w.box(q[0], hi + .05, q[1], long ? .3 : B * 2, .18, long ? B * 2 : .3, shade(col, .7), 'wood', 0, yaw, 0);
    } else if (roof === 'dome') {
      const o = F.at(0, 0), r = Math.min(hw, hd);
      prism(w, corners(s, F), y0 + .4, y0, shade(col, .8), pal.side, pal.under, 'roof', pal.sideKind);
      for (let i = 0; i < 5; i++) { const a = i / 5 * 1.45, b = (i + 1) / 5 * 1.45; prism(w, circle(o[0], o[1], r * Math.cos(a) * .98, 16, i * .2), y0 + .4 + r * .55 * Math.sin(b), y0 + .4 + r * .55 * Math.sin(a), shade(col, 1.1 - i * .03), shade(col, .92 - i * .02), null, 'roof', 'roof'); }
      w.box(o[0], y0 + .5 + r * .55, o[1], .4, .5, .4, '#ffd66a', 'metal', 0, .785, 0);
    } else {
      prism(w, corners(s, F), y0 + .4, y0, shade(roof === 'cave' ? pal.under : col, 1.05), pal.side, pal.under, roof === 'cave' ? 'stone' : 'roof', pal.sideKind, shade(pal.trim, .9));
      if (roof === 'cave') for (let i = 0; i < Math.min(40, hw * hd); i++) { const q = F.at((noise(i, s.n) - .5) * (hw * 2 - 1.2), (noise(s.n, i, 4) - .5) * (hd * 2 - 1.2)), k = noise(i, 9, s.n); w.box(q[0], y0 + .4 + k * .4, q[1], 1 + k * 1.6, .8 + k, 1 + noise(i, 2) * 1.6, shade(pal.under, .8 + k * .4), 'stone', 0, k * 3, 0); }
    }
  }

  // frames round a room's doorways, drawn with the walls
  function doorFrames(C, w, g) {
    const pal = paletteOf(C.W.map, g.p);
    for (const s of g.solids) {
      if (s.part !== 'lintel' || !g.solids.length || g.p.k === 'arch') continue;
      const F = frameOf(s, g.dyn), y = F.y + s.bot, floor = F.y - (g.p.k === 'wall' || g.p.k === 'room' ? g.p.h ?? (g.p.k === 'room' ? 4 : 3) : 0), long = s.z1 - s.z0 > s.hw * 2, yaw = F.local ? s.lyaw : s.yaw;
      const mid = F.at(0, (s.z0 + s.z1) / 2), c = shade(pal.trim, 1.05);
      w.box(mid[0], y + .02, mid[1], long ? s.hw * 2 + .2 : s.hw * 2 + .24, .2, long ? s.z1 - s.z0 + .24 : s.z1 - s.z0 + .2, c, 'wood', 0, yaw, 0);
      for (const e of [-1, 1]) { const q = long ? F.at(0, (s.z0 + s.z1) / 2 + e * ((s.z1 - s.z0) / 2 + .1)) : F.at(e * (s.hw + .1), (s.z0 + s.z1) / 2); w.box(q[0], (floor + y) / 2, q[1], long ? s.hw * 2 + .16 : .22, y - floor, long ? .22 : s.z1 - s.z0 + .16, c, 'wood', 0, yaw, 0); }
    }
  }

  function drawGroup(C, w, g) {
    if (g.p.hide || g.path) return;                            // a path lift is drawn with its look
    const pal = paletteOf(C.W.map, g.p), look = g.p.look ?? (g.p.k === 'block' || g.p.k === 'column' ? null : g.p.k === 'stairs' ? 'stairs' : 'stone');
    for (const s of g.solids) {
      if (s.gate || s.part === 'roof' || s.part === 'roofdeck') continue;
      const F = frameOf(s, g.dyn);
      const jit = -(s.part === 'land' ? 0 : s.ramp ? .012 : s.kind === 'helix' ? .016 : s.bot !== undefined ? .002 : .006) - (s.n % 3) * .0022;
      const from = w.size;
      if (g.p.k === 'arch') drawArch(C, w, s, F);
      else if (s.part === 'wall' || s.part === 'lintel' || s.part === 'leaf') drawWall(C, w, s, F, pal);
      else if (s.part === 'span') { drawSpan(C, w, s, F, pal); s.vr = [from, w.size]; }
      else if (s.kind === 'poly') drawLanding(C, w, s, F, pal, jit);
      else if (s.kind === 'rect') drawRect(C, w, s, F, pal, look, jit);
      else if (s.kind === 'round') drawRound(C, w, s, F, pal, look, jit);
      else drawHelix(C, w, s, F, pal, look, jit);
      overlay(C, w, s, F, pal);
    }
    if (g.p.k === 'room' || g.p.k === 'wall') doorFrames(C, w, g);
    holds(C, w, g);
  }

  /* ---------- fixtures: ladders, zip lines, doorways, lifts, door leaves, belts ---------- */
  const meshOf = (parent, build, mat) => { const w = writer(); build(w); return w.mesh(parent, mat); };
  const DOORC = ['#ff8a5a', '#6ac8ff', '#8aff8a', '#ffd66a', '#d88aff', '#ff6a9a'];

  function drawFixtures(C, chunkOf, glowOf) {
    const W = C.W;
    for (const { g, p } of W.ladders) {
      const root = new THREE.Group(); C.root.add(root); C.ladderViews.push({ root, p });
      const yaw = p.yaw ?? 0, n = [Math.sin(yaw), Math.cos(yaw)], t = [n[1], -n[0]], half = (p.w ?? 1.4) / 2 - .1, H = p.y1 - p.y0, style = p.style ?? 'ladder';
      const col = { ladder: '#a8743a', vine: '#4a9a3a', rope: '#d8b888', chain: '#8a88a0' }[style], kind = style === 'chain' ? 'metal' : style === 'vine' ? 'leaf' : style === 'rope' ? 'cloth' : 'wood';
      meshOf(root, w => {
        const at = (u, y, o = .1) => [p.x + t[0] * u + n[0] * o, y, p.z + t[1] * u + n[1] * o];
        for (const e of [-1, 1]) w.box(...at(e * half, p.y0 + (H + .9) / 2), .12, H + .9, .12, col, kind, 0, yaw, 0);
        for (let y = p.y0 + .3, i = 0; y <= p.y1 + .02; y += .42, i++) w.box(...at(style === 'vine' ? Math.sin(i * 1.7) * .08 : 0, y), half * 2, .09, .1, shade(col, i % 2 ? 1.15 : .95), kind, 0, yaw, style === 'vine' ? Math.sin(i * 2.3) * .15 : 0);
        if (style === 'vine') for (let y = p.y0 + .5, i = 0; y < p.y1; y += .7, i++) w.box(...at((i % 2 ? half : -half) * 1.15, y), .34, .22, .08, '#7ac84a', 'leaf', 0, yaw, i);
        for (const e of [-1, 1]) w.box(...at(e * half, p.y1 + .9, -.05), .18, .18, .34, '#ffd66a', 'metal', 0, yaw, 0);
      }, C.matW);
    }
    for (const { g, p } of W.zips) {
      const [a, b] = [p.a, p.b], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz), tip = -Math.atan2(dy, L), side = [dz / L, -dx / L];
      for (const q of [a, b]) {
        const w = chunkOf(g);
        w.box(q[0] + side[0] * .9, q[1] + 1.35, q[2] + side[1] * .9, .26, 2.7, .26, '#8a5a32', 'wood');
        w.box(q[0] + side[0] * .45, q[1] + 2.55, q[2] + side[1] * .45, .16, .16, 1.1, '#8a5a32', 'wood', 0, yaw + Math.PI / 2, 0);
      }
      const n = Math.ceil(Math.hypot(L, dy) / 2);
      for (let i = 0; i < n; i++) { const u = (i + .5) / n; chunkOf(g).box(a[0] + dx * u, a[1] + dy * u + 2.4, a[2] + dz * u, .07, .07, Math.hypot(L, dy) / n + .05, '#d8d0c0', 'metal', tip, yaw, 0); }
      const root = new THREE.Group(); C.root.add(root); root.position.set(a[0], a[1], a[2]);
      meshOf(root, w => { w.box(0, 2.3, 0, .3, .2, .36, '#ffd66a', 'metal'); w.box(0, 2.0, 0, .08, .5, .08, '#8a88a0', 'metal'); w.box(0, 1.74, 0, .7, .1, .1, '#c85a4a', 'wood'); }, C.matW);
      C.zipViews.push({ p, root });
    }
    W.doors.forEach(({ g, p }, i) => {
      const col = p.color ?? DOORC[i % DOORC.length];
      for (const [q, yaw, live] of [[p.a, p.ayaw ?? 0, true], [p.b, p.byaw ?? 0, !p.oneWay]]) {
        const c = Math.cos(yaw), n = Math.sin(yaw), at = (lx, lz) => [q[0] + lx * c + lz * n, q[2] - lx * n + lz * c], w = chunkOf(g);
        for (const e of [-1, 1]) { const o = at(e * .95, 0); w.box(o[0], q[1] + 1.3, o[1], .34, 2.6, .4, '#6a5a78', 'stone', 0, yaw, 0); w.box(o[0], q[1] + 2.72, o[1], .46, .24, .52, col, 'metal', 0, yaw, 0); }
        const t = at(0, 0); w.box(t[0], q[1] + 2.75, t[1], 1.7, .3, .42, '#6a5a78', 'stone', 0, yaw, 0);
        w.box(t[0], q[1] + .02, t[1], 1.6, .03, .7, shade(col, .7), 'rune', 0, yaw, 0);
        glowOf(g).box(t[0], q[1] + 3.1, t[1], .34, .34, .34, col, 'plain', 0, yaw + .785, .785);
        if (!live) continue;
        const veil = new THREE.Group(); veil.position.set(t[0], q[1], t[1]); veil.rotation.y = yaw; C.root.add(veil);
        meshOf(veil, m => { m.box(0, 1.3, 0, 1.56, 2.55, .06, shade(col, .55)); for (let k = 0; k < 9; k++) m.box((noise(i, k) - .5) * 1.2, .3 + k * .25, 0, .5, .06, .09, col); }, C.matG);
        C.veils.push({ veil, p });
      }
    });
    drawClimbs(C);
    for (const { p } of W.swings) {
      const col = { vine: '#4a9a3a', rope: '#d8b888', tongue: '#e86a8a', chain: '#8a88a0' }[p.style ?? 'vine'] ?? '#4a9a3a';
      const wide = p.style === 'tongue' ? .34 : .14, rope = new THREE.Group(), knot = new THREE.Group(); rope.position.set(...p.pivot); C.root.add(rope, knot);
      meshOf(rope, w => { w.box(0, -.5, 0, wide, 1, wide, col, p.style === 'chain' ? 'metal' : p.style === 'vine' ? 'leaf' : 'cloth'); }, C.matW);
      meshOf(knot, w => { w.box(0, 0, 0, .46, .3, .46, shade(col, .8), 'cloth'); w.box(0, .2, 0, .3, .2, .3, '#ffd66a', 'metal', 0, .785, 0); }, C.matW);
      const w = chunkOf({ x: p.pivot[0], z: p.pivot[2] });
      w.box(p.pivot[0], p.pivot[1] + .2, p.pivot[2], .7, .4, .7, '#6a4a30', 'bark'); w.box(p.pivot[0], p.pivot[1] + .5, p.pivot[2], .4, .25, .4, '#ffd66a', 'metal', 0, .785, 0);
      for (const q of [p.a, p.b]) w.box(q[0], q[1] + .012, q[2], 1.1, .024, 1.1, '#d8a848', 'rune', 0, .785, 0);
      C.swingViews.push({ p, rope, knot });
    }
    for (const g of W.lifts) {
      const p = g.p;
      const view = C.dynViews.find(v => v.g === g);
      if (g.path) { drawPathLift(C, g, view, chunkOf, glowOf); continue; }
      if (view) meshOf(view.root, w => { for (const e of [-1, 1]) for (const f of [-1, 1]) w.box(e * (p.w / 2 - .14), .3, f * (p.d / 2 - .14), .16, .6, .16, '#ffd66a', 'metal'); w.box(0, .012, 0, Math.min(1.2, p.w - .8), .01, .18, '#ffd66a'); w.box(0, .014, 0, .18, .01, Math.min(1.2, p.d - .8), '#ffd66a'); }, C.matW);
      // two guide rails run the whole way, with a wheel block at the head of each
      const flat = Math.hypot(p.to[0], p.to[2]), run = Math.hypot(flat, p.to[1]);
      for (const e of [-1, 1]) {
        const ox = p.x + e * (p.w / 2 + .14), oz = p.z + e * (p.d / 2 - .3), top = p.y + Math.max(0, p.to[1]) + 2.4, bot = p.y + Math.min(0, p.to[1]) - .5, w = chunkOf(g);
        if (flat < .1) { w.box(ox, (top + bot) / 2, oz, .1, top - bot, .1, '#5a5468', 'metal'); w.box(ox, top + .08, oz, .34, .22, .34, '#c89a4a', 'metal', 0, .785, 0); w.box(ox, bot, oz, .28, .16, .28, '#4a4458', 'metal'); }
        else w.box(ox + p.to[0] / 2, p.y + p.to[1] / 2 - .5, oz + p.to[2] / 2, .12, .12, run + .4, '#5a5468', 'metal', -Math.atan2(p.to[1], flat), Math.atan2(p.to[0], p.to[2]), 0);
      }
      if ((p.mode ?? 'rider') === 'call') for (const k of [0, 1]) { const x = p.x + p.to[0] * k + p.w / 2 + .5, y = p.y + p.to[1] * k, z = p.z + p.to[2] * k; chunkOf(g).box(x, y + .45, z, .24, .9, .24, '#6a6478', 'metal'); glowOf(g).box(x, y + 1.02, z, .34, .24, .34, '#8aff8a'); }
    }
    for (const s of W.solids) {
      if (s.part === 'leaf') {
        const g = s.g, root = new THREE.Group(), pal = paletteOf(W.map, g.p); root.position.set(s.x, s.y, s.z); root.rotation.y = s.yaw; C.root.add(root);
        const long = s.z1 - s.z0 > s.hw * 2, len = long ? s.z1 - s.z0 : s.hw * 2, mz = (s.z0 + s.z1) / 2, H = -s.bot;
        meshOf(root, w => { const n = Math.max(2, Math.round(len / .5)); for (let i = 0; i < n; i++) { const u = (i + .5) / n * len - len / 2; w.box(long ? 0 : u, -H / 2, long ? mz + u : mz, long ? .3 : len / n + .004, H, long ? len / n + .004 : .3, shade(mix(pal.side, '#7a4a2a', .6), i % 2 ? .9 : 1.1), 'wood'); } for (const y of [-H * .25, -H * .75]) w.box(0, y, mz, long ? .36 : len - .1, .2, long ? len - .1 : .36, '#4a4658', 'metal'); }, C.matW);
        C.leaves.push({ s, root });
      }
      const p = s.g.p, surface = s.walk && s.part !== 'roof';
      if (p.belt && surface) drawBelt(C, s);
      if (p.bounce?.every && surface) {
        const ring = new THREE.Group(), r = s.kind === 'rect' ? Math.min(s.hw, (s.z1 - s.z0) / 2) - .25 : s.r1 - .25; C.root.add(ring);
        meshOf(ring, w => { for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; w.box(Math.sin(a) * r, 0, Math.cos(a) * r, r * .26, .05, .16, i % 2 ? '#fff2a8' : '#ff6a9a', 'plain', 0, a, 0); } }, kit.MATS.worldGlow);
        C.swells.push({ s, ring, was: 0 });
      }
      if (p.cycle && !s.walk) { const F = frameOf(s, false), base = s.y + (s.bot ?? -s.thick); const m = meshOf(C.root, w => { for (const q of [corners(s, F, .06)]) for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]); w.box((a[0] + b[0]) / 2, base + .03, (a[1] + b[1]) / 2, .14, .03, len, '#ff8a3a', 'plain', 0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0); } }, kit.MATS.worldGlow); if (m) C.warns.push({ g: s.g, mesh: m }); }
    }
  }

  // a lift that walks, rolls or floats along a path: its way is dotted (or railed), its look rides with it
  function drawPathLift(C, g, view, chunkOf, glowOf) {
    const p = g.p, P = g.path.pts, look = p.look ?? 'basket';
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i], b = P[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), flat = Math.hypot(b[0] - a[0], b[2] - a[2]), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      if (look === 'cart') {
        const tip = -Math.atan2(b[1] - a[1], flat), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - .5, mz = (a[2] + b[2]) / 2;
        for (const e of [-1, 1]) chunkOf({ x: mx, z: mz }).box(mx + Math.cos(yaw) * e * p.w * .34, my, mz - Math.sin(yaw) * e * p.w * .34, .14, .12, len + .1, '#5a5468', 'metal', tip, yaw, 0);
        for (let d = .4; d < len; d += .9) { const x = a[0] + (b[0] - a[0]) * d / len, z = a[2] + (b[2] - a[2]) * d / len; chunkOf({ x, z }).box(x, a[1] + (b[1] - a[1]) * d / len - .62, z, p.w * .9, .1, .26, '#7a4a2a', 'wood', tip, yaw, 0); }
      } else for (let d = 1; d < len - .4; d += 1.6) { const x = a[0] + (b[0] - a[0]) * d / len, z = a[2] + (b[2] - a[2]) * d / len; glowOf({ x, z }).box(x, a[1] + (b[1] - a[1]) * d / len - .25, z, .16, .08, .16, '#ffd66a', 'plain', 0, .785, 0); }
    }
    for (const q of [P[0], P[P.length - 1]]) glowOf({ x: q[0], z: q[2] }).box(q[0] + p.w / 2 + .2, q[1] + .5, q[2], .24, .3, .24, '#8aff8a');
    if (!view) return;
    const hw = p.w / 2, hd = p.d / 2, a = P[0], b = P[1], face = Math.atan2(b[0] - a[0], b[2] - a[2]);
    const lit = writer(), lamp = writer();
    if (look === 'creature') {                         // the saddle blanket is the platform; head, horns and legs stand proud of it
      const fur = p.color ?? '#b8885a', c = Math.cos(face), n = Math.sin(face), at = (lx, lz) => [lx * c + lz * n, -lx * n + lz * c];
      const part = (lx, y, lz, w, h, d, col, kind = 'fur') => { const [x, z] = at(lx, lz); lit.box(x, y, z, w, h, d, col, kind, 0, face, 0); };
      part(0, -.62, 0, p.w + .3, .9, p.d + .1, fur);
      part(0, -.066, 0, p.w, .16, p.d, p.saddle ?? '#d8453a', 'cloth'); for (const e of [-1, 1]) { part(e * (hw - .08), .018, 0, .16, .016, p.d - .1, '#ffd66a', 'cloth'); part(0, .016, e * (hd - .08), p.w - .1, .016, .16, '#ffd66a', 'cloth'); }
      part(0, -.2, hd + .35, p.w * .34, .9, .6, shade(fur, .95));
      part(0, .42, hd + .72, p.w * .46, .7, .8, shade(fur, 1.1)); part(0, .28, hd + 1.24, p.w * .28, .36, .34, shade(fur, 1.25));
      for (const e of [-1, 1]) { part(e * .34, .98, hd + .62, .18, .46, .18, '#8a6a4a', 'bone'); part(e * .42, 1.2, hd + .42, .18, .18, .4, '#8a6a4a', 'bone'); part(e * (p.w * .23), .52, hd + .98, .06, .16, .16, '#1a1420', 'plain'); for (const f of [-1, 1]) part(e * (hw + .02), -1.3, f * (hd - .3), .42, 1.05, .42, shade(fur, .75)); }
      part(0, -.2, -hd - .25, .28, .5, .28, shade(fur, 1.2));
    } else {
      lit.box(0, -.138, 0, p.w, .3, p.d, look === 'balloon' ? '#c8a878' : '#a8763a', 'wood');
      const wood = look === 'cart' ? '#8a5a32' : '#b8884a';
      for (const e of [-1, 1]) { lit.box(e * (hw - .09), .22, 0, .18, .44, p.d, wood, 'wood'); for (const f of [-1, 1]) lit.box(e * (hw - .1), .46, f * (hd - .1), .22, .16, .22, '#ffd66a', 'metal'); }
      lit.box(0, .22, -hd + .09, p.w - .36, .44, .18, shade(wood, .85), 'wood');
      if (look === 'cart') for (const e of [-1, 1]) for (const f of [-1, 1]) lit.box(e * (hw + .06), -.34, f * (hd - .35), .16, .46, .46, '#3a3448', 'metal', .785, 0, 0);
      if (look === 'balloon') {
        [[1.6, 3.4], [2.8, 4.2], [3.4, 5.2], [3, 6.2], [1.8, 7], [.8, 7.5]].forEach(([d, y], i) => { const col = i % 2 ? '#ffd66a' : p.color ?? '#e85a5a'; lit.box(0, y, 0, d, .95, d, col, 'cloth'); lit.box(0, y, 0, d * .92, .93, d * .92, shade(col, .88), 'cloth', 0, .785, 0); });
        for (const e of [-1, 1]) for (const f of [-1, 1]) lit.box(e * (hw - .2), 1.7, f * (hd - .2), .07, 3, .07, '#c8a878', 'cloth');
        lamp.box(0, 2.7, 0, .3, .34, .3, '#ffb347');
      }
    }
    try { p.draw?.(lit, lamp); } catch (e) { console.warn('lift draw', e); }
    lit.mesh(view.root, C.matW); lamp.mesh(view.root, C.matG);
  }

  // faces you can climb: a marked strip of the cliff with holds in its own style, a lip at the head
  const CLIMB = { rock: ['#a89880', '#e8d8b0', 'stone'], vine: ['#2a5a2a', '#6ac84a', 'leaf'], web: ['#8a8a9a', '#f4f4ff', 'cloth'], ice: ['#7ab8d8', '#e8f8ff', 'snow'], bone: ['#8a7a68', '#e8ddc4', 'bone'], cloth: ['#8a2a4a', '#e86a8a', 'cloth'] };
  function drawClimbs(C) {
    for (const { p } of C.W.climbs) {
      const [dark, light, kind] = CLIMB[p.style ?? 'rock'] ?? CLIMB.rock, f = faceOf(p), H = p.y1 - p.y0, yaw = p.yaw ?? 0, root = new THREE.Group(); C.root.add(root);
      const at = (u, out_) => [p.a[0] + f.tx * u + f.nx * out_, p.a[1] + f.tz * u + f.nz * out_];
      const along = Math.atan2(f.tx, f.tz) - Math.PI / 2;
      meshOf(root, w => {
        const mid = at(f.len / 2, .03);
        w.box(mid[0], p.y0 + H / 2, mid[1], f.len, H, .06, dark, kind, 0, along, 0);
        if (p.style === 'vine' || p.style === 'web' || p.style === 'cloth') for (let u = .3, i = 0; u < f.len; u += .55, i++) { const q = at(u, .1); w.box(q[0], p.y0 + H / 2, q[1], .12, H - (i % 3) * .15, .1, i % 2 ? light : shade(light, .8), kind, 0, along, 0); }
        for (let y = p.y0 + .35, row = 0; y < p.y1 - .1; y += .55, row++) for (let u = .28 + (row % 2) * .27; u < f.len - .1; u += .62) {
          const q = at(u + (noise(row, u) - .5) * .14, .13);
          w.box(q[0], y + (noise(u, row) - .5) * .14, q[1], p.style === 'web' ? .56 : .26, p.style === 'vine' ? .2 : .11, .14, noise(row, u, 3) > .5 ? light : shade(light, .82), kind, 0, along, p.style === 'web' ? (row % 2 ? .5 : -.5) : 0);
        }
        for (let u = .2; u <= f.len - .1; u += Math.max(.8, (f.len - .4) / Math.ceil(f.len / 1.6))) { const q = at(u, -.12); w.box(q[0], p.y1 + .2, q[1], .2, .42, .2, '#ffd66a', 'metal', 0, yaw, 0); }
        const foot = at(f.len / 2, .7); w.box(foot[0], p.y0 + .014, foot[1], Math.min(2, f.len), .02, .5, '#d8a848', 'plain', 0, along, 0);
      }, C.matW);
      C.ladderViews.push({ root, p });
    }
  }

  // moving chevrons show which way a belt carries you; they stay inside the floor
  function drawBelt(C, s) {
    const b = s.g.p.belt, root = new THREE.Group(); C.root.add(root);
    const round = s.kind === 'round';
    if (round) {
      const r = (s.r0 + s.r1) / 2 + (s.r0 ? 0 : s.r1 * .2);
      root.position.set(s.x, s.y + .012, s.z);
      meshOf(root, w => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r, head = a + (Math.sign(b.w ?? 1) > 0 ? Math.PI / 2 : -Math.PI / 2); for (const e of [-1, 1]) w.box(x - Math.sin(head + e * .8) * .25, 0, z - Math.cos(head + e * .8) * .25, .14, .012, .55, '#fff2a8', 'plain', 0, head + e * .8, 0); } }, kit.MATS.worldGlow);
      C.belts.push({ s, root, round: true, off: 0 });
      return;
    }
    const [vx, vz] = b.v ?? [0, 1], speed = Math.hypot(vx, vz) || 1, lx = (vx * s.c - vz * s.s) / speed, lz = (vx * s.s + vz * s.c) / speed;
    const alongX = Math.abs(lx) > Math.abs(lz), sign = Math.sign(alongX ? lx : lz) || 1, S = 1.5;
    const lo = alongX ? -s.hw : s.z0, hi = alongX ? s.hw : s.z1, across = alongX ? (s.z0 + s.z1) / 2 : 0, half = alongX ? (s.z1 - s.z0) / 2 : s.hw;
    const Y = z => s.y + (s.ramp ? rampY(s.ramp, z) : 0) + .012;
    const n = Math.max(0, Math.floor((hi - lo - .8 - S) / S) + 1), parts = [];
    for (let i = 0; i < n; i++) {
      const piece = new THREE.Group(); root.add(piece); parts.push(piece);
      meshOf(piece, w => { for (const e of [-1, 1]) { const q = e * Math.min(.45, half - .4); if (alongX) w.box(-sign * .2, 0, q, .14, .012, Math.min(.75, half), '#fff2a8', 'plain', 0, -sign * e * .9, 0); else w.box(q, 0, -sign * .2, Math.min(.75, half), .012, .14, '#fff2a8', 'plain', 0, sign * e * .65, 0); } }, kit.MATS.worldGlow);
    }
    C.belts.push({ s, root, parts, alongX, sign, S, lo, across, Y, off: 0, speed });
  }

  function stepBelts(C, dt, t) {
    for (const v of C.belts) {
      const s = v.s, b = s.g.p.belt, flip = b.flip && C.W.cond(b.flip), rest = C.M.calmAt(s.x, s.y, s.z);
      const k = rest ? 0 : beltAt({ v: [1, 0], period: b.period, phase: b.phase }, 0, 0, 0, 0, t, flip)[0];
      v.root.visible = s.g.on;
      if (v.round) { v.off += (b.w ?? 0) * k * dt; v.root.position.set(s.x, s.y + .012, s.z); v.root.rotation.y = v.off; continue; }
      v.off += v.speed * k * v.sign * dt;
      v.parts.forEach((piece, i) => {
        const u = v.lo + .4 + v.S / 2 + (((i * v.S + v.off) % (v.parts.length * v.S)) + v.parts.length * v.S) % (v.parts.length * v.S) - v.S / 4;
        const lx = v.alongX ? u : 0, lz = v.alongX ? v.across : u;
        piece.position.set(s.x + lx * s.c + lz * s.s, v.Y(lz), s.z - lx * s.s + lz * s.c); piece.rotation.y = s.yaw;
      });
    }
  }

  // a piece that can move gets a mesh of its own, built around its origin
  function ownMesh(C, g) {
    const root = new THREE.Group(), w = writer(); C.root.add(root);
    drawGroup(C, w, g);
    const mesh = w.mesh(root, C.matW);
    root.position.set(g.x, g.y, g.z); root.rotation.y = g.yaw; root.visible = g.on;
    const spans = g.p.k === 'bridge' && g.p.sway && mesh ? { base: mesh.geometry.attributes.position.array.slice() } : null;
    let foot = 0;
    for (const s of g.solids) foot = Math.min(foot, s.ly + (s.bot ?? -s.thick));
    if (g.p.move && !g.p.hide) {                        // a glowing keel strip marks what moves
      const l = writer(), s = g.solids[0];
      if (s.kind === 'rect') for (const e of [-1, 1]) { l.box(s.lx + e * (s.hw + .02), s.ly - s.thick * .6, s.lz + (s.z0 + s.z1) / 2, .05, .09, (s.z1 - s.z0) * .7, '#ffd66a'); l.box(s.lx, s.ly - s.thick * .6, s.lz + (e < 0 ? s.z0 - .02 : s.z1 + .02), s.hw * 1.4, .09, .05, '#ffd66a'); }
      else if (s.kind === 'round') for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; l.box(s.lx + Math.sin(a) * (s.r1 + .02), s.ly - s.thick * .6, s.lz + Math.cos(a) * (s.r1 + .02), .4, .09, .05, '#ffd66a', 'plain', 0, a, 0); }
      l.mesh(root, kit.MATS.worldGlow);
    }
    C.dynViews.push({ g, root, mesh, spans, foot, shown: null });
  }
  // first set() on a piece that was merged with the scenery: cut it out and give it its own mesh
  function promote(C, g) {
    g.dyn = true; C.W.dyn.push(g);
    for (const list of C.W.grid.values()) for (let i = list.length - 1; i >= 0; i--) if (list[i].g === g) list.splice(i, 1);
    const cut = C.ranges.get(g);
    if (cut?.mesh) { const p = cut.mesh.geometry.attributes.position; p.array.fill(0, cut.from * 3, cut.to * 3); p.needsUpdate = true; }
    ownMesh(C, g);
  }

  /* ---------- pads ---------- */
  function drawPad(C, pad, scenery) {
    const { g, p } = pad, root = new THREE.Group(); root.position.set(g.x, g.y, g.z); C.root.add(root);
    const moves = g.dyn || g.id !== undefined, pal = paletteOf(C.W.map, p), kind = p.kind ?? 'spring', base = writer(), top = new THREE.Group(), t = writer(), gl = writer();
    // the still parts can join the scenery mesh, unless an event may move this pad
    const stamp = (w, f) => moves ? f(w, 0, 0, 0) : f(scenery, g.x, g.y, g.z);
    root.add(top);
    const face = Math.atan2(p.to[0] - p.x, p.to[2] - p.z);
    if (kind === 'spring') {
      prism(base, circle(0, 0, 1.15, 14), .12, -.05, '#4a4458', '#3a3448', null, 'metal', 'metal');
      for (let i = 0; i < 4; i++) prism(t, circle(0, 0, .62 - (i % 2) * .08, 12), .17 + i * .08, .12 + i * .08, '#d8dce8', '#9aa0b8', null, 'metal', 'metal');
      prism(t, circle(0, 0, .95, 14), .52, .4, '#ff5a6a', '#b82a44', '#8a1a30', 'cloth', 'cloth');
      prism(t, circle(0, 0, .55, 12), .545, .52, '#ffd66a', '#c89a2a', null, 'cloth', 'cloth');
    } else if (kind === 'geyser') {
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, k = noise(i, 3); base.box(Math.sin(a) * .85, .08 + k * .08, Math.cos(a) * .85, .42, .2 + k * .2, .36, shade('#8a7a6a', .85 + k * .3), 'stone', 0, a, 0); }
      prism(base, circle(0, 0, .75, 12), .06, -.05, '#3a7ab8', '#2a5a80', null, 'plain', 'stone');
      for (let k = 0; k < 6; k++) { const d = 1 - k * .1; for (const a of [0, .785]) gl.box(0, .5 + k * .7, 0, d * .8 - a * .05, .75, d * .8 - a * .05, k % 2 ? '#e8f8ff' : '#9ad8ff', 'plain', 0, a + k * .4, 0); }
      for (const a of [0, .785]) gl.box(0, 4.7, 0, 1.5 - a * .1, .4, 1.5 - a * .1, '#ffffff', 'plain', 0, a, 0);
    } else if (kind === 'mushroom') {
      prism(base, circle(0, 0, .42, 10), .34, -.05, '#f4ecd8', '#d8ccb0', null, 'bone', 'bone');
      prism(t, circle(0, 0, 1.15, 14), .58, .34, '#e84a78', '#b82a5a', '#f4ecd8', 'cloth', 'cloth');
      prism(t, circle(0, 0, .8, 12), .7, .58, '#ff6a94', '#d83a6a', null, 'cloth', 'cloth');
      for (let i = 0; i < 6; i++) { const a = i * 1.05; t.box(Math.sin(a) * (.3 + noise(i, 2) * .4), .72, Math.cos(a) * (.3 + noise(i, 2) * .4), .2, .05, .2, '#fff6f0', 'plain', 0, a, 0); }
    } else if (kind === 'cannon') {
      for (const e of [-1, 1]) base.box(Math.cos(face) * e * .7, .32, -Math.sin(face) * e * .7, .22, .66, .66, '#8a5a32', 'wood', 0, face, 0);
      for (let i = 0; i < 4; i++) t.box(Math.sin(face) * (i * .3 - .35), .4 + i * .2, Math.cos(face) * (i * .3 - .35), .86 - i * .05, .7 - i * .05, .5, i === 3 ? '#c8a85a' : '#4a4658', 'metal', -.55, face, 0);
    } else if (kind === 'catapult') {
      for (const e of [-1, 1]) { base.box(Math.cos(face) * e * .75, .14, -Math.sin(face) * e * .75, .24, .28, 2.2, '#7a4a2a', 'wood', 0, face, 0); base.box(Math.cos(face) * e * .75, .62, -Math.sin(face) * e * .75, .2, .9, .2, '#8a5a32', 'wood', 0, face, 0); }
      prism(t, circle(0, 0, .8, 8), .22, .06, '#a8743a', '#7a4a2a', null, 'wood', 'wood');
      t.box(-Math.sin(face) * .9, .16, -Math.cos(face) * .9, .24, .16, 1.2, '#8a5a32', 'wood', 0, face, 0);
    } else if (kind === 'leaf') {
      const pts = [[0, -1.3], [.75, -.75], [1.05, .15], [.55, .95], [0, 1.5], [-.55, .95], [-1.05, .15], [-.75, -.75]];
      const rot = pts.map(([x, z]) => [x * Math.cos(face) + z * Math.sin(face), -x * Math.sin(face) + z * Math.cos(face)]);
      prism(t, rot, .16, .04, '#6ac84a', '#3a8a34', '#2a6a2a', 'leaf', 'leaf');
      for (let i = -2; i <= 3; i++) { t.box(Math.sin(face) * i * .4, .172, Math.cos(face) * i * .4, .14, .02, .44, '#c8f08a', 'plain', 0, face, 0); if (i < 3) for (const e of [-1, 1]) t.box(Math.sin(face) * i * .4 + Math.cos(face) * e * .34, .17, Math.cos(face) * i * .4 - Math.sin(face) * e * .34, .09, .016, .7, '#b0e070', 'plain', 0, face + e * .8, 0); }
      prism(base, circle(0, 0, .35, 8), .06, -.1, '#3a8a34', '#2a6a2a', null, 'leaf', 'bark');
    } else {
      prism(base, circle(0, 0, 1.15, 16), .08, -.05, pal.under, pal.side, null, 'stone', 'stone');
      prism(base, circle(0, 0, .75, 12), .1, .05, '#6a8ac0', '#4a6090', null, 'metal', 'metal');
      for (let i = 0; i < 4; i++) base.box(0, .104 + i * .001, 0, 1.3 - i * .06, .006, .1, '#dff2ff', 'plain', 0, i * .785, 0);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; gl.box(Math.sin(a) * .93, .1, Math.cos(a) * .93, .16, .04, .34, i % 2 ? '#c8f0ff' : '#8ac8ff', 'plain', 0, a + .6, 0); }
      for (let i = 0; i < 9; i++) { const a = i * 2.1, r = .35 + i * .06; gl.box(Math.sin(a) * r, .3 + i * .22, Math.cos(a) * r, .5, .07, .1, i % 2 ? '#ffffff' : '#bfe8ff', 'plain', 0, a, 0); }
    }
    base.mesh(root, kit.MATS.world); t.mesh(top, kit.MATS.world); const glow = gl.mesh(top, kit.MATS.worldGlow);
    if (kind === 'geyser') top.scale.y = .04;
    // arrows on the floor pointing where it throws you
    const arrow = writer();
    let fits = true;
    for (let d = 1.2; d <= 2; d += .4) if (!stands(C.W, g.x + Math.sin(face) * d, g.z + Math.cos(face) * d, g.y - .1, g.y + .1)) fits = false;
    if (fits) {
      stamp(arrow, (w, ox, oy, oz) => { for (const d of [1.45, 1.85]) for (const e of [-1, 1]) w.box(ox + Math.sin(face) * d + Math.cos(face) * e * .17, oy + .016, oz + Math.cos(face) * d - Math.sin(face) * e * .17, .12, .024, .46, '#d8a848', 'plain', 0, face + e * .85, 0); });
      arrow.mesh(root, kit.MATS.world);
    }
    C.padViews.push({ pad, root, top, glow, kind, kick: 9 });
  }

  /* ---------- gates ---------- */
  function drawGate(C, gate) {
    const { g, d } = gate, root = new THREE.Group(); root.position.set(d.x, d.y, d.z); root.rotation.y = d.yaw ?? 0; C.root.add(root);
    const pal = paletteOf(C.W.map, {}), half = d.w / 2, b = writer(), shut = writer(), open = writer();
    for (const e of [-1, 1]) {
      const x = e * (half + .34);
      b.box(x, .25, 0, .95, .5, 1.05, pal.under, 'stone'); b.box(x, 2.2, 0, .62, 3.6, .72, pal.side, pal.sideKind);
      for (const y of [1.2, 2.6]) b.box(x, y, 0, .74, .2, .84, shade(pal.trim, .8), 'stone');
      b.box(x, 4.12, 0, .86, .26, .96, pal.trim, 'stone'); b.box(x, 4.4, 0, .5, .3, .56, shade(pal.side, .8), 'stone', 0, .785, 0);
      b.box(x, 4.95, 0, .5, .1, .5, '#3a3448', 'metal'); b.box(x, 4.62, 0, .1, .2, .1, '#3a3448', 'metal');
      shut.box(x, 4.76, 0, .34, .3, .34, '#ff7a3d'); open.box(x, 4.76, 0, .36, .32, .36, '#fff2a8');
    }
    b.box(0, .02, 0, d.w, .04, .7, shade(pal.trim, .7), 'rune');
    b.mesh(root, kit.MATS.world);
    const lampShut = shut.mesh(root, kit.MATS.worldGlow), lampOpen = open.mesh(root, kit.MATS.worldGlow); lampOpen.visible = false;
    // the leaves swing to the side where the floor stays level (away from you if both do)
    const zx = Math.sin(d.yaw ?? 0), zz = Math.cos(d.yaw ?? 0), exit = C.W.map.exit, away = exit && (exit[0] - d.x) * zx + (exit[2] - d.z) * zz >= 0 ? 1 : -1;
    const level_ = side => [1, 2].every(k => stands(C.W, d.x + zx * side * k, d.z + zz * side * k, d.y - .2, d.y + .2));
    const leaves = [-1, 1].map(e => {
      const pivot = new THREE.Group(); pivot.position.set(e * half, 0, 0); root.add(pivot);
      const w = writer(), r = writer(), lw = half - .03, cx = -e * lw / 2;
      const planks = Math.max(2, Math.round(lw / .42));
      for (let i = 0; i < planks; i++) { const x = -e * (i + .5) * lw / planks, h = 2.7 + Math.sin((1 - (i + .5) / planks) * 1.45 + .12) * .8; w.box(x, h / 2 + .05, 0, lw / planks + .004, h, .24, shade(mix(pal.side, '#7a4a2a', .45), i % 2 ? .9 : 1.08), 'wood'); w.box(x, h + .12, 0, lw / planks * .5, .16, .16, pal.trim, 'metal', 0, 0, .785); }
      for (const y of [.55, 1.95]) { w.box(cx, y, 0, lw - .06, .22, .34, '#4a4658', 'metal'); for (let i = 0; i < 3; i++) w.box(-e * lw * (.2 + i * .3), y, 0, .1, .1, .42, pal.trim, 'metal'); }
      for (const z of [-.14, .14]) { const x = -e * (lw - .02); r.box(x, 1.25, z, .14, .5, .03, '#ffb347', 'plain', 0, 0, .785); r.box(x, 1.25, z, .14, .5, .03, '#ffb347', 'plain', 0, 0, -.785); r.box(-e * lw * .5, 1.27, z, .09, .9, .03, '#ffd27a'); r.box(-e * lw * .5, 1.5, z, .34, .09, .03, '#ffd27a'); }
      w.mesh(pivot, kit.MATS.world); r.mesh(pivot, kit.MATS.worldGlow);
      return { pivot, e };
    });
    C.gateViews.push({ gate, root, leaves, lampShut, lampOpen, swing: level_(away) || !level_(-away) ? away : -away });
  }
  function poseGate(v) {
    const u = v.gate.t, k = smooth(u) + Math.sin(u * Math.PI) * .06;
    for (const l of v.leaves) l.pivot.rotation.y = l.e * v.swing * k * 1.72;
    v.lampShut.visible = !v.gate.open; v.lampOpen.visible = v.gate.open;
  }

  /* ---------- sky and abyss ---------- */
  const vec = c => { const v = rgb(c); return new THREE.Vector3(v[0] / 255, v[1] / 255, v[2] / 255); };
  const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){return vn(p)*0.55+vn(p*2.13+7.1)*0.3+vn(p*4.7+3.3)*0.15;}`;
  function sky(C) {
    const t = C.W.map.theme ?? {}, [top, horizon] = t.sky ?? ['#2a3a6a', '#8aa0d0'], type = t.abyss?.type ?? 'cloud';
    const lum = rgb(top).reduce((a, b) => a + b, 0) / 765;
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { top: { value: vec(top) }, horizon: { value: vec(horizon) }, sunC: { value: vec(t.sun ?? '#fff2c8') }, stars: { value: type === 'stars' ? 1 : lum < .22 ? .65 : 0 }, clouds: { value: type === 'dark' || type === 'stars' ? .12 : .55 }, time: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0); gl_Position.z=0.0; }',
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunC; uniform float stars; uniform float clouds; uniform float time; varying vec3 vDir; ${NOISE}
        void main(){
          vec3 d=normalize(vDir);
          float h=d.y;
          vec3 c=mix(horizon,top,smoothstep(0.0,0.55,h));
          vec2 q=vec2(atan(d.x,d.z)*38.0, h*70.0);
          vec2 cell=floor(q);
          float band=smoothstep(0.015,0.07,h)*(1.0-smoothstep(0.16,0.36,h));
          float n=fbm(vec2(cell.x*0.11+time*0.02, cell.y*0.3));
          c=mix(c,mix(horizon,vec3(1.0),0.35),step(0.6,n)*band*clouds);
          c=mix(c,mix(horizon,vec3(1.0),0.6),step(0.72,n)*band*clouds);
          vec3 sd=normalize(vec3(-0.45,0.36,-0.82));
          float s=dot(d,sd);
          c=mix(c,sunC,smoothstep(0.93,1.0,s)*0.45);
          vec3 sq=floor(d*70.0)/70.0;
          c=mix(c,sunC,step(0.9984,dot(normalize(sq+0.0071),sd)));
          vec2 sc=floor(vec2(atan(d.x,d.z)*95.0, asin(clamp(d.y,-1.0,1.0))*95.0));
          float r=h21(sc);
          c+=vec3(step(0.9935,r)*stars*smoothstep(0.02,0.2,h)*(0.55+0.45*sin(time*2.0+r*900.0)));
          if(h<0.0) c=horizon;
          gl_FragColor=vec4(c,1.0);
        }`
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
    mesh.frustumCulled = false; mesh.renderOrder = -1000;
    mesh.onBeforeRender = (r, sc, camera) => { const dx = camera.position.x - eye.x, dz = camera.position.z - eye.z, d = Math.hypot(dx, dz); if (d > .01) U.uCutDir.value.set(dx / d, dz / d); };
    C.root.add(mesh); C.own.push(mat); C.timed.push(mat.uniforms.time);
  }

  function abyss(C) {
    const map = C.W.map, t = map.theme ?? {}, a = t.abyss ?? { type: 'cloud', colors: ['#c8d4f0', '#e4ecff', '#ffffff'] };
    const type = Math.max(0, ['cloud', 'water', 'lava', 'dark', 'stars'].indexOf(a.type));
    const [near_, far_] = t.fog ?? [34, 100], horizon = t.sky?.[1] ?? '#8aa0d0';
    const mat = new THREE.ShaderMaterial({
      fog: false,
      uniforms: { a: { value: vec(a.colors[0]) }, b: { value: vec(a.colors[1] ?? a.colors[0]) }, c: { value: vec(a.colors[2] ?? a.colors[1] ?? a.colors[0]) }, horizon: { value: vec(horizon) }, fogNear: { value: Math.max(near_, 30) }, fogFar: { value: clamp(far_ * 1.6, 110, 285) }, time: { value: 0 }, kind: { value: type } },
      vertexShader: 'varying vec3 vAt; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vAt=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform vec3 a; uniform vec3 b; uniform vec3 c; uniform vec3 horizon; uniform float fogNear; uniform float fogFar; uniform float time; uniform int kind; varying vec3 vAt; ${NOISE}
        void main(){
          vec2 at=floor(vAt.xz*1.6)/1.6;
          vec3 col=a;
          if(kind==0){
            float n=fbm(at*0.085+vec2(time*0.035,time*0.012));
            float m=fbm(at*0.21-vec2(time*0.05,0.0));
            float v=n*0.72+m*0.28;
            col=mix(a,b,smoothstep(0.36,0.62,v)); col=mix(col,c,step(0.6,v)*0.65); col=mix(col,c,step(0.68,v));
          } else if(kind==1){
            float n=fbm(at*0.07+vec2(time*0.04,time*0.025));
            col=mix(a,b,step(0.52,n)*0.7+step(0.66,n)*0.3);
            float w=sin(at.x*0.55+n*9.0+time*0.7)*sin(at.y*0.9-n*7.0-time*0.9);
            col=mix(col,c,step(0.82,w)*0.75);
            col=mix(col,c,step(0.9975,h21(at+floor(time*3.0)*0.01))*0.9);
          } else if(kind==2){
            float n=fbm(at*0.11+vec2(time*0.018,-time*0.012));
            float k=abs(n-0.5);
            float pulse=0.8+0.2*sin(time*1.7+n*20.0);
            col=a*(0.8+0.35*fbm(at*0.4));
            col=mix(col,b*pulse,step(k,0.07)); col=mix(col,c*pulse,step(k,0.028));
            col=mix(col,b,step(0.71,fbm(at*0.19+time*0.03))*pulse);
          } else if(kind==3){
            float n=fbm(at*0.06+vec2(sin(time*0.11)*2.0,time*0.03));
            float m=fbm(at*0.13+n*4.0);
            col=mix(a,b,smoothstep(0.55,0.75,m));
            col=mix(col,c,step(0.994,h21(at*0.73))*(0.5+0.5*sin(time*1.5+h21(at)*40.0)));
          } else {
            float n=fbm(at*0.035+vec2(time*0.006,0.0));
            float m=fbm(at*0.09+n*3.0);
            col=mix(a,b,smoothstep(0.48,0.8,m)*0.85);
            float r=h21(floor(vAt.xz*1.1));
            col=mix(col,c,step(0.988,r)*(0.6+0.4*sin(time*2.2+r*700.0)));
          }
          float f=smoothstep(fogNear,fogFar,length(vAt-cameraPosition));
          gl_FragColor=vec4(mix(col,horizon,f),1.0);
        }`
    });
    const geo = new THREE.CircleGeometry(330, 40); geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = C.W.floorY; mesh.frustumCulled = false; mesh.renderOrder = -900;
    mesh.onBeforeRender = (r, s, camera) => { mesh.position.x = camera.position.x; mesh.position.z = camera.position.z; mesh.updateMatrixWorld(); };
    C.root.add(mesh); C.own.push(mat); C.timed.push(mat.uniforms.time);
    // low humps that give the surface depth
    if (type !== 3 && type !== 4) {
      const w = writer(), rr = lcg(91);
      for (let i = 0; i < (type === 0 ? 70 : 34); i++) {
        const ang = rr() * TAU, rad = 8 + Math.sqrt(rr()) * 80, x = Math.sin(ang) * rad, z = Math.cos(ang) * rad;
        if (type === 0) {                                // a billow: overlapping rounded lumps with a crown
          const s = 2 + rr() * 4, c = mix(a.colors[1] ?? a.colors[0], a.colors[2] ?? '#ffffff', .25 + rr() * .5);
          for (let k = 0; k < 5; k++) {
            const px = x + (k ? (rr() - .5) * s * 2 : 0), pz = z + (k ? (rr() - .5) * s : 0), r = s * (k ? .35 + rr() * .3 : .75), h = .5 + r * .35;
            for (const yaw of [0, .785]) w.box(px, C.W.floorY + h * .3 - (yaw ? .02 : 0), pz, r * 1.5, h * .6, r * 1.5, mix(c, a.colors[0], .35), 'plain', 0, yaw, 0);
            w.box(px, C.W.floorY + h * .72, pz, r * 1.05, h * .4, r * 1.05, c, 'plain', 0, .39, 0);
          }
        }
        else { const s = .8 + rr() * 2.4; for (let k = 0; k < 3; k++) { const h = 1 + rr() * 1.8 - k * .3; w.box(x + (rr() - .5) * s, C.W.floorY + h / 2 - .4, z + (rr() - .5) * s, s * (1 - k * .22), h, s * (1 - k * .22), type === 2 ? shade(a.colors[0], .7 + rr() * .3) : mix('#4a5468', horizon, .2 + rr() * .2), type === 2 ? 'crack' : 'stone', 0, rr() * 3, 0); } w.box(x, C.W.floorY + .04, z, s * 2.1, .08, s * 2.1, a.colors[2] ?? a.colors[0], 'plain', 0, rr() * 3, 0); }
      }
      C.humps = w.mesh(C.root, type === 0 ? kit.MATS.glow : kit.MATS.body);
      if (C.humps) { C.humps.castShadow = false; C.humps.receiveShadow = false; }
    }
  }

  /* ---------- the drawing context for a map's art ---------- */
  function artContext(C, rand) {
    const chunk = (x, z) => {
      const key = Math.floor((x + 48) / 32) + ',' + Math.floor((z + 48) / 32);
      let c = C.chunks.get(key);
      if (!c) C.chunks.set(key, c = { lit: writer(), glow: writer() });
      return c;
    };
    const far = writer();
    const a = {
      box(x, y, z, w, h, d, color, kind = 'plain', rx = 0, ry = 0, rz = 0) { chunk(x, z).lit.box(x, y, z, w, h, d, color, kind, rx, ry, rz); return a; },
      glow(x, y, z, w, h, d, color, rx = 0, ry = 0, rz = 0) { chunk(x, z).glow.box(x, y, z, w, h, d, color, 'plain', rx, ry, rz); return a; },
      far(x, y, z, w, h, d, color, kind = 'plain', rx = 0, ry = 0, rz = 0) { far.box(x, y, z, w, h, d, color, kind, rx, ry, rz); return a; },
      group(x, y, z, build) {
        const g = new THREE.Group(); g.position.set(x, y, z); C.root.add(g);
        const b = writer(), l = writer();
        build?.(b, l);
        b.mesh(g, C.matW); l.mesh(g, C.matG);
        return g;
      },
      anim(f) { C.anims.push(f); },
      R: rand, rr: (lo, hi) => lo + rand() * (hi - lo), pick: list => list[rand() * list.length | 0],
      sparkle(x, y, z, spread, colors, perSecond, up = .4) { C.emitters.push({ kind: 'spark', x, y, z, spread, colors, rate: perSecond, up, acc: rand() }); },
      smoke(x, y, z, colors, rate) { C.emitters.push({ kind: 'smoke', x, y, z, colors, rate, acc: rand() }); },
      fire(x, y, z, colors, big = 1) { C.fires.push({ x, y, z, colors: Array.isArray(colors) ? colors : [colors], big: big === true ? 1.7 : big || 1, t: rand() * 9 }); C.emitters.push({ kind: 'ember', x, y: y + .3, z, colors, rate: 2.5, acc: rand() }); },
      drip(x, y, z, color) { C.emitters.push({ kind: 'drip', x, y, z, colors: color, rate: .8, acc: rand() }); }
    };
    // far scenery still dissolves when a goblin at the edge of the world puts it between himself and the camera
    return { a, finish: () => { far.mesh(C.root, kit.MATS.world); } };
  }

  /* ---------- vehicles that bring you and take you away ---------- */
  function vehicle(C, spec, at) {
    const g = new THREE.Group(); g.position.set(...at); C.root.add(g);
    if (spec?.prop) {
      const b = writer(), l = writer();
      try { spec.prop(b, l); } catch (e) { console.warn('prop', e); }
      b.mesh(g, kit.MATS.world); l.mesh(g, kit.MATS.worldGlow);
    }
    return g;
  }

  function makeExit(C) {
    const map = C.W.map;
    if (!map.exit) return null;
    const [x, y, z] = map.exit, spec = map.leave ?? {}, style = spec.style ?? 'walk';
    const group_ = new THREE.Group(), prop = vehicle(C, spec, [x, y, z]), beacon = new THREE.Group();
    C.root.add(group_); group_.add(prop, beacon); beacon.position.set(x, y, z);
    // a ring on the floor, shown shut and lit
    const dim = writer(), lit = writer();
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * TAU, x_ = Math.sin(a), z_ = Math.cos(a);
      dim.box(x_ * 2.25, .016, z_ * 2.25, .54, .024, .3, i % 2 ? '#6a5a4a' : '#8a7452', 'plain', 0, a, 0);
      if (i % 2 === 0) lit.box(x_ * 2.25, .036, z_ * 2.25, .42, .024, .18, WAYFIRE_GOLD, 'plain', 0, a, 0);
      if (i % 7 === 0) dim.box(x_ * 2.62, .02, z_ * 2.62, .28, .03, .28, '#8a7452', 'plain', 0, a + .785, 0);
    }
    const ringDim = dim.mesh(beacon, kit.MATS.worldGlow), ringLit = lit.mesh(beacon, kit.MATS.worldGlow);
    const arrows = new THREE.Group(), aw = writer(); beacon.add(arrows);
    for (let k = 0; k < 3; k++) for (const e of [-1, 1]) aw.box(e * .34, 6.1 - k * .75, 0, .95, .24, .24, k ? (k === 1 ? '#ffe9a0' : WAYFIRE_GOLD) : '#fff8d8', 'plain', 0, 0, e * .75);
    aw.mesh(arrows, kit.MATS.glow);
    const beamMat = new THREE.MeshBasicMaterial({ color: '#ffc860', transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beamGeo = new THREE.CylinderGeometry(.55, 1.25, 26, 12, 1, true); beamGeo.translate(0, 19, 0);
    const beam = new THREE.Mesh(beamGeo, beamMat); beacon.add(beam); C.own.push(beamMat);
    const X = { open: false, t: 0, clock: 0, riding: 0, called: -9 };
    const look = () => { ringLit.visible = X.open; ringDim.visible = true; arrows.visible = X.open; beam.visible = X.open; };
    look();
    const tick = dt => {
      X.clock += dt;
      if (X.open) {
        X.t = Math.min(1, X.t + dt * .9);
        arrows.position.y = Math.sin(X.clock * 3) * .28 + (1 - smooth(X.t)) * 8;
        arrows.rotation.y += dt * 1.7;
        beam.scale.set(smooth(X.t), 1, smooth(X.t)); beamMat.opacity = .12 + Math.sin(X.clock * 2.4) * .04;
        if (Math.random() < dt * 14) { const a = Math.random() * TAU; puff(x + Math.sin(a) * 2.2, y + .2, z + Math.cos(a) * 2.2, [WAYFIRE_GOLD, '#fff8d8'], { n: 1, speed: .15, up: 2.6, g: -1.2, life: 1.6, size: .1 }); }
      }
      if (X.riding > 0 && (X.riding -= dt) <= 0) { prop.position.set(x, y, z); prop.rotation.set(0, 0, 0); look(); }
    };
    const ex = {
      group: group_,
      open() {
        if (X.open) return;
        X.open = true; X.t = 0; look();
        puff(x, y + 1, z, [WAYFIRE_GOLD, '#fff', '#ffb347'], { n: 60, speed: 6, up: 6, life: 1.2, size: .16 });
        [392, 523, 659, 784].forEach((f, i) => sing(f, f * 1.01, .35, 'triangle', .1, i * .09));
      },
      update(dt) { X.called = C.frame; tick(dt); },
      ride(u) {
        const p = leavePose(style, u);
        if (style !== 'walk') { prop.position.set(x + p.dx, y + p.dy, z + p.dz); prop.rotation.y = p.spin; X.riding = 1.2; arrows.visible = false; beam.visible = false; }
        return p;
      },
      dispose() { group_.parent?.remove(group_); group_.traverse(o => o.geometry?.dispose()); beamMat.dispose(); C.exit = null; }
    };
    return { ex, state: X, tick, def: { name: spec.name ?? 'The way on', hint: spec.hint ?? 'Walk into the light', radius: 2, seconds: style === 'walk' ? 2 : 3 } };
  }

  /* ================= runtime ================= */
  let time = 0, focusY = 0, terrace = null, host = true;
  const bodies = new WeakMap();                       // per-goblin memory: take-off, lift, checkpoint
  const mem = body => { let m = bodies.get(body); if (!m || m.map !== cur?.W) bodies.set(body, m = { map: cur?.W, air: false, base: body.y, peak: body.y, free: true, on: null, anchor: null, cp: null, cool: null, fly: null, last: null }); return m; };
  const eye = { x: 0, y: 0, z: 0 };

  L.load = (map, R) => {
    L.clear();
    const rand = R ?? lcg(layerSeed);
    const W = compile(map, castlePieces);
    const C = cur = { W, probes: [W], root: new THREE.Group(), own: [], timed: [], chunks: new Map(), anims: [], emitters: [], fires: [], dynViews: [], padViews: [], gateViews: [], castleViews: [], ladderViews: [], zipViews: [], swingViews: [], veils: [], leaves: [], belts: [], warns: [], swells: [], frame: 0, graph: null, routeGraph: null, seen: new Map(), done: new Set(), queue: [], synced: false };
    scene.add(C.root);
    const special = W.rooms.length > 0 || (map.volumes ?? []).some(v => v.k === 'dark' || v.k === 'veil');
    if (special && !cutWorld) { cutWorld = cutMaterial(kit.MATS.world, true); cutGlow = cutMaterial(kit.MATS.worldGlow, false); }
    C.matW = special ? cutWorld : kit.MATS.world; C.matG = special ? cutGlow : kit.MATS.worldGlow;
    U.uCutOn.value = 0; U.uDarkN.value = 0; U.uFocus.value.set(0, -999, 0, 0);
    U.uRingR.value.set(...(map.lantern ?? map.land?.lantern ?? [2.6, 4.2]));
    C.M = createMechanics({ THREE, kit, map, root: C.root, writer, own: C.own, puff, sing, event: e => { if (e.type === 'flag') { if (W.land) C.stale = true; else C.routeGraph = null; } C.queue.push(e); if (C.queue.length > 64) C.queue.shift(); onEvent?.(e); } });
    W.cond = C.M.cond; W.waterY = id => C.M.level(id) ?? 0;
    // which mechanics reach which site, so they can rest while something happens there
    for (const g of W.groups) {
      g.sites = [];
      if (!(g.carrier || g.move || g.states || g.p.tilt || g.p.cycle || g.p.sink || g.p.crumble || g.p.sway)) continue;
      for (const [id, q] of Object.entries(map.sites ?? {})) if (g.solids.some(s => { const [x0, z0, x1, z1] = bbox(s); return x0 < q.x + q.w / 2 - .5 && x1 > q.x - q.w / 2 + .5 && z0 < q.z + q.d / 2 - .5 && z1 > q.z - q.d / 2 + .5 && Math.abs(s.y - q.y) < 4; })) g.sites.push(id);
    }
    for (const g of W.groups) g.pushes = !!(g.move || g.carrier || g.lift || g.p.cycle || g.states?.some(w => w.to || w.yaw));
    L.map = map; L.theme = map.theme ?? null; L.active = true; time = 0; terrace = null; focusY = map.start?.[1] ?? 0;
    // edges near a lift's far dock need no curb either
    const ghosts = { grid: new Map(), dyn: [] };
    for (const g of W.groups) if (g.move) { const to = g.move.to, gg = { ...g, x: g.home.x + to[0], y: g.home.y + to[1], z: g.home.z + to[2], on: true, solids: [] }; gg.solids = g.solids.map(s => { const c = { ...s, g: gg }; place(c); return c; }); ghosts.dyn.push(gg); }
    C.probes.push(ghosts);
    animate(W, 0);
    const blinking = W.dyn.filter(g => g.blink || !g.on);
    const was = blinking.map(g => g.on); blinking.forEach(g => { g.on = true; });
    for (const g of W.dyn) if (g.move) setGroup(g, g.home.x, g.home.y, g.home.z, g.home.yaw);
    const seeded = lcg(Math.floor(rand() * 2147483000));
    const art = artContext(C, seeded);
    if (W.land) {
      landMat ??= landMaterial(THREE, kit, U, false); roofMat ??= landMaterial(THREE, kit, U, true);
      for (const chunk_ of meshLand(THREE, kit, map, W.land)) {
        const mesh = new THREE.Mesh(chunk_.geo, chunk_.roof ? roofMat : landMat);
        mesh.receiveShadow = true; mesh.castShadow = !chunk_.roof && map.feel !== 'enclosed'; C.root.add(mesh);      // no sun underground
      }
      art.a.ground = (x, z, under_) => W.land.topBelow(x, z, under_);
    }
    const chunk = g => { const s = g.solids?.[0] ?? g.g ?? g; const key = Math.floor((s.x + 48) / 32) + ',' + Math.floor((s.z + 48) / 32); let c = C.chunks.get(key); if (!c) C.chunks.set(key, c = { lit: writer(), glow: writer() }); return c; };
    const chunkOf = g => chunk(g).lit, glowOf = g => chunk(g).glow;
    const ranges = [];
    for (const g of W.groups) {
      if (!g.solids.length || W.gates.some(q => q.g === g)) continue;
      if (g.dyn) { ownMesh(C, g); continue; }
      const w = chunkOf(g), from = w.size;
      drawGroup(C, w, g);
      if (g.id !== undefined) ranges.push({ g, w, from, to: w.size });
    }
    const roofs = writer();
    for (const room of W.rooms) {
      if (!room.g.dyn) { drawRoof(C, roofs, room); continue; }
      const view = C.dynViews.find(v => v.g === room.g), w = writer();
      if (view) { drawRoof(C, w, room); const m = w.mesh(view.root, C.matW); if (m) m.castShadow = false; }
    }
    const roofMesh = roofs.mesh(C.root, C.matW); if (roofMesh) roofMesh.castShadow = false;      // so the sun still lights a room
    drawFixtures(C, chunkOf, glowOf);
    blinking.forEach((g, i) => g.on = was[i]);
    settleStates(W);
    animate(W, 0);
    sky(C); abyss(C);
    for (const gate of W.gates) drawGate(C, gate);
    for (const pad of W.pads) drawPad(C, pad, chunkOf(pad));
    if (castles) for (const c of map.castles ?? []) {
      const { part, ...opts } = c;
      try { const view = castles.build(part, opts); if (view?.group) { C.root.add(view.group); C.castleViews.push(view); } } catch (e) { console.warn('castle', part, e); }
    }
    try { map.art?.(art.a); } catch (e) { console.warn('map art', e); }
    art.finish();
    const meshes = new Map();
    for (const c of C.chunks.values()) { meshes.set(c.lit, c.lit.mesh(C.root, C.matW)); c.glow.mesh(C.root, C.matG); }
    C.ranges = new Map(ranges.map(r => [r.g, { mesh: meshes.get(r.w), from: r.from, to: r.to }]));
    C.chunks.clear();
    // flames share one instanced mesh
    if (C.fires.length) {
      const fm = new THREE.MeshBasicMaterial({ color: '#ffffff' }), mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fm, C.fires.length * 3), col = new THREE.Color();
      let i = 0;
      for (const f of C.fires) for (let k = 0; k < 3; k++) mesh.setColorAt(i++, col.set(k === 2 ? '#fff6c8' : f.colors[k % f.colors.length]));
      mesh.frustumCulled = false; C.root.add(mesh); C.own.push(fm); C.fireMesh = mesh;
    }
    C.arrive = vehicle(C, map.arrive, map.start ?? [0, 0, 0]);
    C.exit = makeExit(C);
    stepFires(C, 0);
    syncViews(C, 0);
  };

  L.clear = () => {
    if (cur) {
      for (const v of cur.castleViews) { cur.root.remove(v.group); v.dispose?.(); }
      cur.exit?.ex.dispose();
      scene.remove(cur.root);
      cur.root.traverse(o => o.geometry?.dispose());
      for (const m of cur.own) m.dispose();
      cur = null;
    }
    L.active = false; L.map = null; L.theme = null; terrace = null;
  };

  const dummy = new THREE.Object3D(), ropeDir = new THREE.Vector3(), ropeDown = new THREE.Vector3(0, -1, 0);
  function stepFires(C, t) {
    if (!C.fireMesh) return;
    let i = 0;
    for (const f of C.fires) for (let k = 0; k < 3; k++) {
      const w = Math.sin(t * (9 + k * 3) + f.t + k), s = f.big * (.34 - k * .09);
      dummy.position.set(f.x + w * .05 * f.big, f.y + f.big * (.14 + k * .2) + Math.abs(w) * .06, f.z + Math.cos(t * 7 + f.t + k * 2) * .05 * f.big);
      dummy.scale.set(s, s * (1.3 + w * .35), s); dummy.rotation.set(0, t * (k + 1) + f.t, 0); dummy.updateMatrix();
      C.fireMesh.setMatrixAt(i++, dummy.matrix);
    }
    C.fireMesh.instanceMatrix.needsUpdate = true;
  }

  function syncViews(C, dt) {
    for (const v of C.dynViews) {
      const g = v.g, T = g.p.tilt, root = v.root;
      let show = g.on, x = g.x, y = g.y, sy = 1;
      if (g.p.cycle && g.cyc) { const k = g.cyc.u * (1 - g.calmK); show = k > .02; sy = Math.max(.02, k); y += v.foot * (1 - sy); }
      if (g.states && !g.fallen) g.states.forEach((w, i) => { if (w.on !== undefined) { const k = w.on ? g.u[i] : 1 - g.u[i]; show = k > .02; y -= (1 - k) * 1.2; } });
      if (g.p.crumble && !g.fallen && g.load > g.p.crumble.after - (g.p.crumble.warn ?? .6)) x += Math.sin(time * 45) * .06;
      root.visible = show;
      if (T) {                                          // a sheared matrix keeps the drawn top exactly where goblins stand
        const q = g.solids[0]?.tp;
        root.matrixAutoUpdate = false;
        root.matrix.makeRotationY(g.yaw);
        if (q) root.matrix.multiply(shear.set(1, 0, 0, 0, q.gx, 1, q.gz, q.h, 0, 0, 1, 0, 0, 0, 0, 1));
        root.matrix.setPosition(x, y, g.z); root.matrixWorldNeedsUpdate = true;
      } else { root.position.set(x, y, g.z); root.rotation.y = g.yaw; root.scale.y = sy; }
      const step = g.p.spin?.notches && g.calmK < .5 && spinAt(g.p.spin, time - g.lag).tell;
      if (step && !v.told && Math.hypot(g.x - eye.x, g.z - eye.z) < 18) sing(120, 160, .7, 'square', .06);
      v.told = step;
      if (v.mesh) v.mesh.material = (g.flash && Math.floor(time * 9) % 2) || (step && Math.floor(time * 6) % 2) ? kit.MATS.worldGlow : C.matW;
      if (v.spans) {
        const at = v.mesh.geometry.attributes.position;
        const A = g.p.a, B = g.p.b, dx = B[0] - A[0], dz = B[2] - A[2], L2 = dx * dx + dz * dz, len = Math.sqrt(L2), base = v.spans.base;
        for (let i = 0; i < at.count; i++) { const u = clamp((base[i * 3] * dx + base[i * 3 + 2] * dz) / L2, 0, 1), k = (g.swing ?? 0) * Math.sin(Math.PI * u); at.array[i * 3] = base[i * 3] + dz / len * k; at.array[i * 3 + 2] = base[i * 3 + 2] - dx / len * k; }
        at.needsUpdate = true;
      }
    }
    for (const v of C.leaves) { const s = v.s; v.root.visible = !s.off && s.g.on; v.root.position.set(s.x, s.y, s.z); v.root.rotation.y = s.yaw; }
    for (const v of C.swells) {
      const s = v.s, k = s.g.calmK > .5 ? 0 : beatAt(s.g.p.bounce, time).swell;
      v.ring.visible = s.g.on && k > 0; v.ring.position.set(s.x, s.y + .06 + k * .22, s.z); v.ring.scale.setScalar(.55 + k * .5);
      if (k > 0 && !v.was && Math.hypot(s.x - eye.x, s.z - eye.z) < 14) sing(330, 660, .7, 'triangle', .06);
      v.was = k;
    }
    for (const v of C.warns) v.mesh.visible = !!v.g.cyc?.warn && v.g.calmK < .5 && Math.floor(time * 8) % 2 === 0;
    for (const v of C.veils) v.veil.visible = !v.p.when || C.W.cond(v.p.when.flag ?? v.p.when);
    for (const v of C.ladderViews) v.root.visible = !v.p.when || C.W.cond(v.p.when.flag ?? v.p.when) !== !!v.p.when.not;
    for (const v of C.swingViews) {
      const s = C.swung?.p === v.p && C.frame - C.swung.frame < 2 ? C.swung.at : v.p.a, to = ropeDir.set(s[0] - v.p.pivot[0], s[1] + 1.25 - v.p.pivot[1], s[2] - v.p.pivot[2]), len = to.length();
      v.rope.scale.y = len; v.rope.quaternion.setFromUnitVectors(ropeDown, to.normalize());
      v.knot.position.set(v.p.pivot[0] + to.x * len, v.p.pivot[1] + to.y * len, v.p.pivot[2] + to.z * len);
      const shown = !v.p.when || C.W.cond(v.p.when.flag ?? v.p.when) !== !!v.p.when.not; v.rope.visible = v.knot.visible = shown;
    }
    for (const v of C.zipViews) { const q = C.riding?.p === v.p ? C.riding.u : 0; v.root.position.set(v.p.a[0] + (v.p.b[0] - v.p.a[0]) * q, v.p.a[1] + (v.p.b[1] - v.p.a[1]) * q, v.p.a[2] + (v.p.b[2] - v.p.a[2]) * q); }
    for (const v of C.gateViews) { if (v.gate.open && v.gate.t < 1) v.gate.t = Math.min(1, v.gate.t + dt / 1.1); poseGate(v); }
    for (const v of C.padViews) {
      const g = v.pad.g; v.root.position.set(g.x, g.y, g.z); v.root.visible = g.on;
      v.kick += dt;
      const beat = v.pad.p.every ? beatAt(v.pad.p, time).swell : 0;
      if (beat && !v.swelled && Math.hypot(g.x - eye.x, g.z - eye.z) < 14) sing(v.kind === 'geyser' ? 90 : 300, v.kind === 'geyser' ? 180 : 600, .8, 'triangle', .07);
      v.swelled = beat > 0;
      if (v.kind === 'geyser') {                          // bubbles for .8 s, then a column of water
        v.top.scale.y = v.kick < .9 ? .1 + Math.sin(v.kick / .9 * Math.PI) * .95 : .04 + beat * .12;
        v.top.visible = v.kick < .9 || beat > 0;
        if (beat && dt && Math.random() < dt * 30) puff(g.x + Math.random() - .5, g.y + .15, g.z + Math.random() - .5, ['#ffffff', '#bfe8ff'], { n: 1, speed: .6, up: 2.5, g: 5, life: .5, size: .12 });
      }
      else if (v.kind === 'mushroom') v.top.position.y = v.kick < .6 ? -Math.sin(v.kick * 22) * .22 * (1 - v.kick / .6) : beat * .16;
      else if (v.kind === 'catapult') v.top.position.y = v.kick < .7 ? Math.sin(v.kick / .7 * Math.PI) * .9 : -beat * .08;
      else if (v.kind === 'cannon') v.top.position.y = v.kick < .5 ? -Math.sin(v.kick * 6) * .1 : Math.sin(time * 40) * .02 * beat;
      else if (v.kind === 'gust') { v.top.rotation.y += dt * 3.2; if (dt && Math.random() < dt * 10) puff(g.x + Math.random() - .5, g.y + .3, g.z + Math.random() - .5, ['#ffffff', '#bfe8ff'], { n: 1, speed: .3, up: 4, g: -1, life: .9, size: .09 }); }
      else v.top.position.y = v.kick < .6 ? Math.sin(v.kick * 22) * .28 * (1 - v.kick / .6) : Math.sin(time * 2.6 + g.x) * .025;
    }
  }

  /* ---------- what goblins change: sinking, breaking, tipping, lifts, switches ---------- */
  // goblins this device has moved lately, when the game does not pass the party in
  const recent = C => { const list = []; for (const [body, frame] of C.seen) if (C.frame - frame > 30) C.seen.delete(body); else list.push(body); return list; };
  const approach = (v, to, step) => v < to ? Math.min(to, v + step) : Math.max(to, v - step);

  function simulate(C, dt, who) {
    const W = C.W, riders = new Map();
    for (const s of W.solids) if (s.door?.when) s.off = W.cond(s.door.when.flag ?? s.door.when) !== !!s.door.when.not;
    for (const p of who) {
      const top = topIn(W, p.x, p.z, p.y - STEP, p.y + .25);
      if (!top || !top.s.g.dyn) continue;
      let list = riders.get(top.s.g); if (!list) riders.set(top.s.g, list = []);
      list.push({ p, s: top.s });
    }
    for (const g of W.dyn) {
      const p = g.p, on = riders.get(g) ?? [];
      g.calmK = approach(g.calmK ?? 0, g.sites?.some(id => C.M.calm.has(id)) ? 1 : 0, dt / 1.5);
      g.riders = on.length;
      if (p.run && !W.cond(p.run)) g.lag += dt;
      if (p.freeze && W.cond(p.freeze)) g.lag += dt;
      g.states?.forEach((w, i) => { g.u[i] = approach(g.u[i], W.cond(w.flag) !== !!w.not ? 1 : 0, dt / (w.secs ?? 1.2)); });
      if (p.sink) g.sunk = approach(g.sunk, on.length && !g.calmK ? p.sink.max : 0, (on.length && !g.calmK ? p.sink.rate * Math.min(2, on.length) : p.sink.back ?? p.sink.rate) * dt);
      if (p.crumble) {
        const c = p.crumble;
        if (!g.fallen) {
          const before = g.load;
          g.load = Math.max(0, g.load + (on.length && !g.calmK ? dt * (1 + .4 * (on.length - 1)) : -dt * .6));
          if (before <= c.after - (c.warn ?? .6) && g.load > c.after - (c.warn ?? .6)) sing(180, 90, .4, 'sawtooth', .07);
          if (g.load >= c.after) { g.fallen = time || .001; g.load = 0; puff(g.x, g.y, g.z, ['#d8d0c0', '#8a8078'], { n: 20, speed: 3, up: 1, life: .7, size: .2 }); }
        } else if (time - g.fallen >= (c.back ?? 4) && !who.some(q => g.solids.some(s => reach(s, q.x, q.z) < RAD && q.y > s.y - TALL && q.y < s.y - .1))) g.fallen = 0;
      }
      if (p.tilt) {
        const T = p.tilt, axis = T.axis ?? (T.by === 'weight' || !T.by ? 'both' : 'z');
        let a = 0, b = 0;
        if ((T.by ?? 'weight') === 'weight') for (const { p: q, s } of on) {
          const dx = q.x - s.x, dz = q.z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
          const hx = s.kind === 'rect' ? s.hw : s.r1, hz = s.kind === 'rect' ? (s.z1 - s.z0) / 2 : s.r1, mz = s.kind === 'rect' ? (s.z0 + s.z1) / 2 : 0, P = T.pivot ?? 'c';
          if (P === 'n') a += clamp((lz - mz + hz) / (hz * 2), 0, 1); else if (P === 's') a += clamp((mz + hz - lz) / (hz * 2), 0, 1);
          else if (P === 'w') a += clamp((lx + hx) / (hx * 2), 0, 1); else if (P === 'e') a += clamp((hx - lx) / (hx * 2), 0, 1);
          else { a += lx / hx; b += (lz - mz) / hz; }
        } else {
          let v = 0;
          if (T.by === 'flag') v = W.cond(T.flag) ? 1 : 0;
          else { const q = tiltClock(T, time - g.lag); v = q.v; if (q.tell && !g.told) sing(98, 98, .8, 'sawtooth', .09); g.told = q.tell; }
          const hinge = (T.pivot ?? 'c') !== 'c';
          if (hinge || axis === 'x') a = v; if (!hinge && axis !== 'x') b = v;
        }
        if (axis === 'x') b = 0; else if (axis === 'z' && (T.pivot ?? 'c') === 'c') a = 0;
        const rest = g.calmK > 0 ? 0 : 1, speed = (T.by === 'time' ? 4 : T.by === 'flag' ? 1 / (T.secs ?? 1.2) : 1.1) * dt;
        g.tv[0] = approach(g.tv[0], clamp(a, -1, 1) * rest, speed); g.tv[1] = approach(g.tv[1], clamp(b, -1, 1) * rest, speed);
      }
    }
    for (const g of W.lifts) stepLift(C, g, dt, who, riders);
  }

  // a lift's way is kept as (direction, start time), so every device draws the same ride
  function stepLift(C, g, dt, who, riders) {
    const p = g.p, L_ = g.lift, mode = p.mode ?? 'rider', T = Math.max(.2, Math.hypot(...p.to) / (p.speed ?? 3)), on = riders.get(g)?.length ?? 0;
    if (p.when && !C.W.cond(p.when.flag ?? p.when)) return;
    if (mode === 'pair') {
      const other = C.W.lifts.find(q => q.id === p.pair);
      if (other && other.p.pair === g.id && other.n < g.n) return;                  // the first of the two drives both
      const w = on - (other ? riders.get(other)?.length ?? 0 : 0);
      if (w) L_.u = clamp(L_.u + Math.sign(w) * dt / T, 0, 1);
      if (other) other.lift.u = L_.u;
      return;
    }
    if (L_.dir) L_.u = clamp(L_.dir > 0 ? (time - L_.t0) / T : 1 - (time - L_.t0) / T, 0, 1);
    const go = d => { if (L_.dir === d) return; L_.t0 = time - (d > 0 ? L_.u : 1 - L_.u) * T; L_.dir = d; L_.fresh = false; L_.empty = 0; sing(d > 0 ? 160 : 220, d > 0 ? 240 : 140, .3, 'square', .05); };
    const resting = L_.dir === 0 || L_.u === (L_.dir > 0 ? 1 : 0);
    if (!on) { L_.fresh = true; L_.stand = 0; L_.empty += dt; } else { L_.empty = 0; L_.stand += dt; }
    if (resting && on && L_.fresh && L_.stand > .6) go(L_.u > .5 ? -1 : 1);
    if (mode === 'call') {
      for (const q of who) for (const k of [0, 1]) if (resting && Math.abs(L_.u - k) > .5 && Math.hypot(q.x - (p.x + p.to[0] * k + p.w / 2 + .5), q.z - (p.z + p.to[2] * k)) < 1.3 && Math.abs(q.y - (p.y + p.to[1] * k)) < .8) go(k ? 1 : -1);
    } else if (resting && !on && L_.u === 1 && L_.empty > 3) go(-1);
  }

  const shear = new THREE.Matrix4();
  // the room that holds a point, if any
  function roomAt(W, x, y, z) {
    for (const r of W.rooms) {
      const g = r.g, dx = x - g.x, dz = z - g.z, c = Math.cos(g.yaw), n = Math.sin(g.yaw), lx = dx * c - dz * n, lz = dx * n + dz * c;
      if (!g.on || (r.roof === 'none' && !r.p.roofWalk && !(r.p.walls ?? 'nesw').length)) continue;
      if (Math.abs(lx) < r.w / 2 - .2 && Math.abs(lz) < r.d / 2 - .2 && y > g.y - .5 && y < g.y + r.h - .3) return r;
    }
    return null;
  }

  function uniforms(C, who) {
    const room = roomAt(C.W, eye.x, eye.y, eye.z);
    U.uCutOn.value = room ? 1 : 0;
    if (room) {
      const g = room.g, turned = Math.abs(Math.sin(g.yaw)) > .7, hx = (turned ? room.d : room.w) / 2, hz = (turned ? room.w : room.d) / 2;
      U.uCutBox.value.set(g.x - hx, g.z - hz, g.x + hx, g.z + hz);
      U.uCutY.value.set(g.y, room.roof === 'none' && !room.p.roofWalk ? 99 : room.h, room.h + 3.2);
    }
    const land = C.W.land;
    U.uFocus.value.set(eye.x, eye.y, eye.z, land && land.ceiling(eye.x, eye.z, eye.y + 1.5) - eye.y < 10 ? 1 : 0);
    const darks = C.M.darks(eye);
    U.uDarkN.value = darks.length;
    if (!darks.length) return;
    darks.forEach((v, i) => { U.uDarkBox.value[i].set(v.x - v.w / 2, v.z - v.d / 2, v.x + v.w / 2, v.z + v.d / 2); U.uDarkY.value[i].set(v.y - .8, v.y + (v.h ?? 6), v.ambient ?? .25); });
    const lamps = C.M.lightsNear(eye, who);
    for (let i = 0; i < 8; i++) { const q = lamps[i]; if (q) U.uLamp.value[i].set(q[0], q[1], q[2], q[3]); else U.uLamp.value[i].w = 0; }
    for (let i = 0; i < 4; i++) { const q = who[i]; U.uRing.value[i].set(q ? q.x : 0, q ? q.y + .6 : -999, q ? q.z : 0); }
  }

  L.update = (dt, t, party) => {
    if (!cur) return;
    const C = cur;
    time = t ?? time + dt; C.frame++;
    const who = party?.length ? party : recent(C);
    C.party = who;
    simulate(C, dt, who);
    C.M.update(dt, time, who, host);
    animate(C.W, time);
    syncViews(C, dt);
    stepBelts(C, dt, time);
    uniforms(C, who);
    for (const u of C.timed) u.value = time % 1000;
    if (C.humps) C.humps.position.set(Math.sin(time * .045) * 3, Math.sin(time * .3) * .12, Math.cos(time * .037) * 2);
    for (const f of C.anims) f(dt, time);
    for (const v of C.castleViews) v.update?.(dt, time);
    stepFires(C, time);
    for (const e of C.emitters) {
      e.acc += dt * e.rate;
      if (e.acc < 1) continue;
      let n = Math.min(3, Math.floor(e.acc)); e.acc %= 1;
      if (Math.hypot(e.x - eye.x, e.z - eye.z) > 42) continue;
      while (n-- > 0) {
        if (e.kind === 'spark') puff(e.x + (Math.random() - .5) * e.spread * 2, e.y + (Math.random() - .5) * e.spread, e.z + (Math.random() - .5) * e.spread * 2, e.colors, { n: 1, speed: .2, up: Math.max(0, e.up), g: e.up < 0 ? -e.up : 0, life: 1.8, size: .09 });
        else if (e.kind === 'smoke') puff(e.x, e.y, e.z, e.colors, { n: 1, speed: .3, up: .7, g: -.25, life: 2.4, size: .32 });
        else if (e.kind === 'ember') puff(e.x, e.y, e.z, e.colors, { n: 1, speed: .25, up: 1.4, g: -.8, life: .9, size: .07 });
        else puff(e.x, e.y, e.z, e.colors, { n: 1, speed: 0, up: 0, g: 7, life: 1.1, size: .09 });
      }
    }
    if (C.exit && C.exit.state.called < C.frame - 2) C.exit.tick(dt);
  };

  /* ---------- queries ---------- */
  const level = () => terrace ? terrace.y : focusY;
  const siteOf = id => typeof id === 'number' ? L.map?.terraces?.[id] : L.map?.sites?.[id] ?? L.map?.terraces?.find(t => t.id === id);
  L.setTerrace = id => { terrace = id == null ? null : siteOf(id) ?? null; };
  L.focus = y => { focusY = y; };
  L.ground = (x, z, y) => { if (!cur) return null; const g = topIn(cur.W, x, z, -Infinity, y + STEP); return g ? { y: g.y, piece: g.s.g.p } : null; };
  L.ceiling = (x, z, y) => cur ? ceilingAt(cur.W, x, z, y) : Infinity;
  /** the ground a monster or a dropped thing can stand on at (x, z) near height y; null where there is none */
  L.footing = (x, z, y, r = .3) => {
    if (!cur) return null;
    const g = topIn(cur.W, x, z, y - .8, y + .8);
    return !g || blockedAt(cur.W, x, z, r, g.y + KERB, g.y + TALL) ? null : g.y;
  };
  L.heightAt = (x, z) => {
    if (!cur) return 0;
    if (terrace && Math.abs(x - terrace.x) <= terrace.w / 2 && Math.abs(z - terrace.z) <= terrace.d / 2) return terrace.y;
    let best = null;
    const at = level();
    near(cur.W, x, z, s => { if (!s.walk) return false; const n = faces(s, x, z); for (let k = 0; k < n; k++) if (best === null || Math.abs(out[k] - at) < Math.abs(best - at)) best = out[k]; return false; });
    return best ?? at;
  };
  L.solid = (i, j) => {
    if (!cur) return true;
    const x = toWorld(i), z = toWorld(j), y = level(), g = topIn(cur.W, x, z, y - 1.2, y + 1.2);
    return !g || blockedAt(cur.W, x, z, .3, g.y + STEP, g.y + TALL);
  };
  L.blocksShot = (x, y, z) => !!cur && inside(cur.W, x, y, z);
  // a and b are feet positions; the ray runs a.lift / b.lift above them (1.1 if not given)
  L.canSee = (a, b) => {
    if (!cur) return true;
    const ay = a.y + (a.lift ?? 1.1), by = b.y + (b.lift ?? 1.1), dx = b.x - a.x, dy = by - ay, dz = b.z - a.z;
    const n = Math.ceil(Math.hypot(dx, dy, dz) / .2);
    for (let i = 1; i < n; i++) if (inside(cur.W, a.x + dx * i / n, ay + dy * i / n, a.z + dz * i / n)) return false;
    return true;
  };

  /* ---------- moving goblins ---------- */
  // stick to whatever lift, bridge or turning floor is underfoot
  function carry(body, m) {
    const a = m.anchor;
    if (!a) return;
    const s = a.s, g = s.g;
    if (!g.on || s.off) { m.anchor = null; return; }
    if (s.x === a.x && s.y === a.y && s.z === a.z && s.yaw === a.yaw) return;
    if (!m.air || topIn(cur.W, body.x, body.z, -Infinity, body.y + STEP)?.s.g === g || topIn(cur.W, body.x - (s.x - a.x), body.z - (s.z - a.z), -Infinity, body.y + STEP + Math.abs(s.y - a.y))?.s.g === g) {
      const t = s.yaw - a.yaw, c = Math.cos(t), n = Math.sin(t), dx = body.x - a.x, dz = body.z - a.z;
      body.x = s.x + dx * c + dz * n; body.z = s.z - dx * n + dz * c;
      if (!m.air) body.y += s.y - a.y;
      if (m.last) { m.last.x = body.x; m.last.y = body.y; m.last.z = body.z; }
    }
    a.x = s.x; a.y = s.y; a.z = s.z; a.yaw = s.yaw;
  }
  const hook = (m, s) => { const g = s?.g; if (g && (g.dyn || g.id !== undefined)) { if (m.anchor?.s !== s) m.anchor = { s, x: s.x, y: s.y, z: s.z, yaw: s.yaw }; } else m.anchor = null; };

  // a goblin that was placed somewhere else by the game starts fresh
  function settle(body, m) {
    if (m.last && Math.hypot(body.x - m.last.x, body.y - m.last.y, body.z - m.last.z) > 2.5) { m.air = false; m.fly = null; m.anchor = null; m.on = null; m.peak = body.y; m.base = body.y; m.free = true; m.ladder = null; m.zip = null; m.kick = null; m.trail = null; m.iv = null; m.climb = null; m.swing = null; m.swim = false; m.rock = 0; }
    (m.last ??= {}).x = body.x; m.last.y = body.y; m.last.z = body.z;
  }

  const supported = (x, z, lo, hi) => { let n = 0; for (let k = 0; k < 5; k++) if (stands(cur.W, x + SAMPLES[k][0], z + SAMPLES[k][1], lo, hi)) n += k ? 1 : 8; return n; };

  function tryStep(body, m, x, z, r) {
    const air = m.air, feet = body.y;
    if (blockedAt(cur.W, x, z, r, feet + (air ? LAND : KERB), feet + TALL, body)) return false;
    // the land's own edge is a wall: nothing is out there (unless the map says it is bottomless)
    const land = cur.W.land;
    if (land && !cur.W.map.bottomless && (x < land.x0 + .2 || x > land.x1 - .2 || z < land.z0 + .2 || z > land.z1 - .2) && !stands(cur.W, x, z, cur.W.floorY, feet + STEP)) return false;
    const free = air ? m.free : m.on?.open;
    if (free) return true;
    const e = !air && m.on?.openSide ? m.on : null;       // a stair with a rail on one side only
    if (e && ((x - e.x) * e.c - (z - e.z) * e.s) * e.openSide > e.hw - .35) return true;
    const base = air ? m.base : feet, lo = base - STEP, hi = Math.max(feet, base) + STEP;
    const next = supported(x, z, lo, hi);
    if (next === 12) return true;
    // off a land ledge you may drop where there is ground (or deep water to swim) not far below
    if (!air && m.on?.kind === 'cell' && SAMPLES.every(([a, b]) => stands(cur.W, x + a, z + b, feet - DROP, hi) || swimmable(x + a, z + b, feet))) return true;
    const now = supported(body.x, body.z, lo, hi);
    return now < 12 && next >= 8 && next >= now;       // already over an edge: let it walk back on
  }

  /* ---------- deep water you swim in ---------- */
  // the surface over a point, if it is water deep enough to swim in
  function swimLevel(x, z) {
    for (const v of cur.W.map.volumes ?? []) if (v.k === 'water' && v.deep === 'swim' && Math.abs(x - v.x) <= v.w / 2 && Math.abs(z - v.z) <= v.d / 2) return cur.M.level(v.id);
    return null;
  }
  const swimmable = (x, z, feet) => { const y = swimLevel(x, z); return y !== null && y <= feet + STEP && y >= feet - DROP && !stands(cur.W, x, z, y - .6, y + .1); };
  function leaveWater(body, m, g, x, z) {
    body.x = x; body.z = z; body.y = g.y; body.vy = 0;
    m.swim = false; m.air = false; m.on = g.s; m.hop = null; m.peak = m.base = g.y; hook(m, g.s);
  }
  // paddle: walls stop you, and a bank up to 1 above the water is climbed out onto
  function paddle(body, m, dx, dz, r) {
    let hit = false;
    const len = Math.hypot(dx, dz), n = Math.ceil(len / .12);
    for (let i = 0; i < n && m.swim; i++) {
      const sx = dx / n, sz = dz / n, ahead = (r + .2) / len, px = body.x + dx * ahead, pz = body.z + dz * ahead, top = body.y + SWIM;
      const g = topIn(cur.W, px, pz, body.y - .1, top + 1.05);
      if (g && !blockedAt(cur.W, px, pz, r * .6, g.y + KERB, g.y + TALL, body)) { leaveWater(body, m, g, px, pz); break; }
      // a bank a touch too steep to stand on (not bare rock) is scrambled up to the floor just past it
      const lip = cur.W.land?.solidAt(px, top - .2, pz);
      if (!g && lip && !lip.walk && !lip.rock) for (const e of [.5, 1, 1.5]) {
        const qx = px + dx / len * e, qz = pz + dz / len * e, up = topIn(cur.W, qx, qz, body.y - .1, top + 1.05);
        if (up && !blockedAt(cur.W, qx, qz, r * .6, up.y + KERB, up.y + TALL, body)) { leaveWater(body, m, up, qx, qz); break; }
      }
      if (!m.swim) break;
      let nx = body.x + sx, nz = body.z + sz;
      const free = (x, z) => !blockedAt(cur.W, x, z, r, body.y + .45, body.y + TALL, body);
      if (!free(nx, nz)) {
        hit = true;
        let ok = false;
        for (const a of SLIDES) { const c = Math.cos(a), s_ = Math.sin(a); nx = body.x + (sx * c - sz * s_) * c; nz = body.z + (sx * s_ + sz * c) * c; if (free(nx, nz)) { ok = true; break; } }
        if (!ok) break;
      }
      body.x = nx; body.z = nz;
    }
    return hit;
  }

  /* ---------- climbing faces ---------- */
  function grabFace(body, m, dx, dz) {
    const len = Math.hypot(dx, dz);
    if (len < 1e-5) return false;
    for (const { p } of cur.W.climbs) {
      if (!allowed(p.when)) continue;
      const f = faceOf(p), rx = body.x - p.a[0], rz = body.z - p.a[1], u = rx * f.tx + rz * f.tz, front = rx * f.nx + rz * f.nz, into = -(dx * f.nx + dz * f.nz) / len;
      if (u < -.1 || u > f.len + .1) continue;
      const foot = body.y >= p.y0 - .4 && body.y < p.y1 - .6 && front > -.1 && front < .8 && into > .6;
      const top = Math.abs(body.y - p.y1) < .5 && front > -1 && front < .25 && into < -.6;
      if (!foot && !top) continue;
      m.climb = p; m.air = false; m.on = null; m.anchor = null; m.iv = null; body.vy = 0;
      const at = clamp(u, .2, f.len - .2);
      body.x = p.a[0] + f.tx * at + f.nx * .42; body.z = p.a[1] + f.tz * at + f.nz * .42; body.y = top ? p.y1 - .06 : Math.max(body.y, p.y0);
      sing(280, 340, .07, 'square', .06);
      return true;
    }
    return false;
  }
  function climbFace(body, m, dx, dz, dt) {
    const p = m.climb, f = faceOf(p), len = Math.hypot(dx, dz);
    if (len < 1e-5) return;
    const up = -(dx * f.nx + dz * f.nz) / len, side = (dx * f.tx + dz * f.tz) / len, step = dt > 0 ? dt : len / 4.3;
    if (Math.abs(up) > .35) body.y += Math.sign(up) * 2.6 * step;
    let u = (body.x - p.a[0]) * f.tx + (body.z - p.a[1]) * f.tz;
    if (Math.abs(side) > .35) u = clamp(u + Math.sign(side) * 2 * step, .2, f.len - .2);
    body.x = p.a[0] + f.tx * u + f.nx * .42; body.z = p.a[1] + f.tz * u + f.nz * .42;
    const off = (front, y) => {
      const x = p.a[0] + f.tx * u + f.nx * front, z = p.a[1] + f.tz * u + f.nz * front, g = topIn(cur.W, x, z, y - STEP, y + STEP);
      if (!g) return false;
      body.x = x; body.z = z; body.y = g.y; m.climb = null; m.on = g.s; m.peak = m.base = g.y; hook(m, g.s);
      return true;
    };
    if (body.y >= p.y1) { if (!off(-.85, p.y1)) body.y = p.y1; }
    else if (body.y <= p.y0 && up < 0) { body.y = p.y0; off(.55, p.y0); }
  }

  // the way down from a floor at a point: [dx, dz] of steepest descent (rise per unit)
  function downhill(s, x, z) {
    if (s.kind === 'cell') {
      const u = clamp((x - s.x0) / s.sz, 0, 1), v = clamp((z - s.z0) / s.sz, 0, 1), t = s.t;
      return [-((t[1] - t[0]) * (1 - v) + (t[3] - t[2]) * v) / s.sz, -((t[2] - t[0]) * (1 - u) + (t[3] - t[1]) * u) / s.sz];
    }
    if (s.ramp) { const g = s.ramp.dy / Math.max(.001, s.ramp.len - s.ramp.fa - s.ramp.fb); return [-g * s.s, -g * s.c]; }
    return [0, 0];
  }

  const SLIDES = [.35, -.35, .7, -.7, 1.05, -1.05, 1.38, -1.38];
  function slide(body, m, dx, dz, r) {
    let hit = false;
    if (!m.air && !m.on) m.on = topIn(cur.W, body.x, body.z, body.y - STEP, body.y + STEP)?.s ?? null;
    const n = Math.ceil(Math.hypot(dx, dz) / .12), sx = dx / n, sz = dz / n;
    for (let i = 0; i < n; i++) {
      let nx = body.x + sx, nz = body.z + sz;
      if (!tryStep(body, m, nx, nz, r)) {
        hit = true;
        let ok = false;
        for (const a of SLIDES) {                       // slide along rails and walls
          const c = Math.cos(a), s = Math.sin(a);
          nx = body.x + (sx * c - sz * s) * c; nz = body.z + (sx * s + sz * c) * c;
          if (tryStep(body, m, nx, nz, r)) { ok = true; break; }
        }
        if (!ok) break;
      }
      body.x = nx; body.z = nz;
      if (!m.air) {
        const g = topIn(cur.W, nx, nz, body.y - STEP, body.y + STEP);
        if (g) { body.y = g.y; m.on = g.s; hook(m, g.s); }
      }
    }
    return hit;
  }

  const surfOf = s => {
    const v = s?.kind === 'cell' ? s.surf : s?.g.p.surf;
    if (!v) return null;
    if (typeof v === 'string') return v;
    const q = (((time + (v.phase ?? 0)) % v.period) + v.period) % v.period;
    return q < v.on ? v.kind : null;                  // a surface that comes and goes
  };
  const allowed = w => !w || cur.W.cond(w.flag ?? w) !== !!w.not;

  // walk into the face of a ladder (or back over its top) to take hold
  function grab(body, m, dx, dz) {
    const len = Math.hypot(dx, dz);
    if (len < 1e-5) return false;
    for (const { p } of cur.W.ladders) {
      const yaw = p.yaw ?? 0, nx = Math.sin(yaw), nz = Math.cos(yaw), rx = body.x - p.x, rz = body.z - p.z;
      const front = rx * nx + rz * nz, across = rx * nz - rz * nx, into = -(dx * nx + dz * nz) / len;
      if (Math.abs(across) > (p.w ?? 1.4) / 2 + .1 || !allowed(p.when)) continue;
      const foot = body.y >= p.y0 - .4 && body.y < p.y1 - .6 && front > -.1 && front < .8 && into > .6;
      const top = Math.abs(body.y - p.y1) < .5 && front > -.9 && front < .25 && into < -.6;
      if (!foot && !top) continue;
      m.ladder = p; m.air = false; m.on = null; m.anchor = null; m.iv = null; body.vy = 0;
      body.x = p.x + nx * .42; body.z = p.z + nz * .42; body.y = top ? p.y1 - .06 : Math.max(body.y, p.y0);
      sing(300, 360, .07, 'square', .06);
      return true;
    }
    return false;
  }

  function climb(body, m, dx, dz, dt) {
    const p = m.ladder, yaw = p.yaw ?? 0, nx = Math.sin(yaw), nz = Math.cos(yaw), len = Math.hypot(dx, dz);
    if (len < 1e-5) return;
    const v = -(dx * nx + dz * nz) / len;                      // forward into the rungs climbs, back descends
    if (Math.abs(v) < .3) return;
    body.y += Math.sign(v) * (dt > 0 ? 3 * dt : len * .7);
    const off = (x, y, z) => { body.x = x; body.z = z; body.y = y; m.ladder = null; m.on = topIn(cur.W, x, z, y - STEP, y + STEP)?.s ?? null; m.peak = m.base = y; hook(m, m.on); };
    if (body.y >= p.y1) off(p.x - nx * .8, p.y1, p.z - nz * .8);
    else if (body.y <= p.y0 && v < 0) off(body.x, p.y0, body.z);
  }

  L.move = (body, dx, dz, r = RAD, dt) => {
    if (!cur) return { hit: false };
    const m = mem(body);
    settle(body, m);
    carry(body, m);
    if (m.fly || m.zip || m.swing) return { hit: false };
    const done = hit => { m.last.x = body.x; m.last.y = body.y; m.last.z = body.z; eye.x = body.x; eye.y = body.y; eye.z = body.z; return { hit }; };
    if (m.ladder) { climb(body, m, dx, dz, dt); return done(false); }
    if (m.climb) { climbFace(body, m, dx, dz, dt); return done(false); }
    if (grab(body, m, dx, dz) || grabFace(body, m, dx, dz)) return done(false);
    if (m.swim) return done(paddle(body, m, dx, dz, r));
    const surf = m.air ? null : surfOf(m.on);
    if (surf === 'slide') {                             // you can steer across a slide, never walk up it
      const [wx, wz] = downhill(m.on, body.x, body.z), L2 = Math.hypot(wx, wz);
      if (L2 > .04) { const up = -(dx * wx + dz * wz) / L2; if (up > 0) { dx += wx / L2 * up; dz += wz / L2 * up; } }
    }
    if (dt > 0) {                                       // ice keeps your momentum
      const vx = dx / dt, vz = dz / dt;
      m.iv ??= { x: vx, z: vz };
      if (surf === 'ice') { const k = Math.min(1, dt * 1.8); m.iv.x += (vx - m.iv.x) * k; m.iv.z += (vz - m.iv.z) * k; dx = m.iv.x * dt; dz = m.iv.z * dt; }
      else if (!m.air) { m.iv.x = vx; m.iv.z = vz; }
      m.stepped = true;
    }
    const hit = slide(body, m, dx, dz, r);
    if (surf === 'squeak') cur.M.squeak(Math.hypot(dx, dz) * .06);
    return done(hit);
  };

  L.climbing = body => !!cur && !!(mem(body).ladder || mem(body).climb);
  L.swimming = body => !!cur && !!mem(body).swim;
  /** let go of a ladder or zip line (the roll button) */
  L.release = body => { if (!cur) return false; const m = mem(body); if (!m.ladder && !m.zip && !m.climb) return false; m.ladder = null; m.zip = null; m.climb = null; m.air = true; m.free = true; m.on = null; m.base = m.peak = body.y; body.vy = 0; return true; };
  /** what is underfoot: {kind, speed}. The game scales walking speed by `speed`. */
  L.surface = body => {
    if (!cur) return { kind: null, speed: 1 };
    const m = mem(body);
    let kind = m.air ? null : surfOf(m.on), speed = (SURF[kind]?.speed ?? 1) * (m.speed ?? 1);
    if (m.water > 0) kind = 'water'; else if (!kind && m.chill > 1) kind = 'cold';
    return { kind, speed };
  };

  L.jump = (body, vy = 6) => {
    if (!cur) return false;
    const m = mem(body);
    settle(body, m);
    if (m.ladder || m.zip || m.climb) { L.release(body); body.vy = vy * .5; return true; }
    if (m.swim) { m.swim = false; body.vy = vy; m.air = true; m.base = m.peak = body.y; m.free = true; m.hop = null; return true; }
    if (m.air || m.fly || m.swing || (SURF[surfOf(m.on)]?.noHop)) return false;
    const g = topIn(cur.W, body.x, body.z, body.y - STEP, body.y + STEP);
    if (!g && !m.on) return false;
    const from = g?.s ?? m.on;                          // land has no rails: you may jump off it
    body.vy = vy; m.air = true; m.base = m.peak = body.y; m.free = from?.kind === 'cell' || !!from?.open; m.hop = from;
    return true;
  };

  function findCheckpoint(body, m) {
    const map = L.map;
    for (const c of map.checkpoints ?? []) if (Math.hypot(body.x - c[0], body.z - c[2]) < 3.5 && Math.abs(body.y - c[1]) < 1.2) { m.cp = c; return; }
    for (const t of map.terraces ?? []) if (Math.abs(body.x - t.x) < t.w / 2 && Math.abs(body.z - t.z) < t.d / 2 && Math.abs(body.y - t.y) < .3) m.cp = [t.x, t.y, t.z];
  }
  function safeSpot(cp) {
    const wet = p => (cur.W.map.volumes ?? []).some(v => v.k === 'water' && (v.deep ?? 'reset') === 'reset' && Math.abs(p[0] - v.x) < v.w / 2 && Math.abs(p[2] - v.z) < v.d / 2 && cur.M.level(v.id) - p[1] >= .6);
    const has = p => p && !wet(p) && topIn(cur.W, p[0], p[2], p[1] - 1, p[1] + 1);
    for (const p of [cp, L.map.start, ...(L.map.checkpoints ?? [])]) { const g = has(p); if (g) return [p[0], g.y, p[2]]; }
    for (const g of cur.W.dyn) if (g.on) for (const s of g.solids) if (s.walk) { const [x0, z0, x1, z1] = bbox(s), x = (x0 + x1) / 2, z = (z0 + z1) / 2, top = topIn(cur.W, x, z, -99, 99); if (top) return [x, top.y, z]; }
    return L.map.start ?? [0, 0, 0];
  }
  L.checkpoint = body => [...safeSpot(mem(body).cp)];

  function respawn(body, m) {
    const low = cur.W.floorY + 1;
    puff(body.x, low, body.z, ['#ffffff', '#c8d8ff', '#8aa0d0'], { n: 34, speed: 5, up: 7, life: .9, size: .24 });
    const [x, y, z] = safeSpot(m.cp);
    body.x = x; body.y = y; body.z = z; body.vy = 0;
    m.air = false; m.hop = null; m.fly = null; m.anchor = null; m.on = topIn(cur.W, x, z, y - STEP, y + STEP)?.s ?? null; m.peak = m.base = y; hook(m, m.on);
    m.ladder = null; m.zip = null; m.kick = null; m.trail = null; m.iv = null; m.water = 0; m.chill = 0; m.climb = null; m.swing = null; m.swim = false; m.rock = 0;
    m.last = { x, y, z };
    puff(x, y + .2, z, ['#fff2a8', '#ffffff'], { n: 20, speed: 3, up: 4, life: .7, size: .13 });
    sing(520, 140, .3, 'triangle', .14);
  }

  function launch(body, m, pad) {
    const p = pad.p, g = pad.g, apex = Math.max(body.y, p.to[1]) + (p.h ?? 3);
    const v = Math.sqrt(2 * GRAV * (apex - body.y)), T_ = v / GRAV + Math.sqrt(2 * (apex - p.to[1]) / GRAV);
    m.fly = { pad, t: 0, T: T_, v, x: body.x, y: body.y, z: body.z, to: p.to };
    m.air = true; m.anchor = null; m.on = null; m.cool = pad; body.vy = v;
    const view = cur.padViews.find(q => q.pad === pad); if (view) view.kick = 0;
    const soft = p.kind === 'gust' || p.kind === 'geyser';
    puff(g.x, g.y + .5, g.z, p.kind === 'leaf' ? ['#8ae85a', '#fff2a8'] : soft ? ['#ffffff', '#bfe8ff'] : p.kind === 'mushroom' ? ['#ff8ac8', '#d88aff', '#fff'] : ['#ffd66a', '#ff5a6a', '#fff'], { n: p.kind === 'geyser' ? 60 : 26, speed: 4, up: p.kind === 'geyser' ? 12 : 6, life: .8, size: .14 });
    sing(180, soft ? 700 : 900, .35, p.kind === 'spring' || !p.kind || p.kind === 'catapult' ? 'square' : p.kind === 'cannon' ? 'sawtooth' : 'sine', .13);
  }

  // put a goblin somewhere else and let it start fresh from there
  function place_(body, m, x, y, z) {
    body.x = x; body.y = y; body.z = z; body.vy = 0;
    m.air = false; m.hop = null; m.anchor = null; m.on = topIn(cur.W, x, z, y - STEP, y + STEP)?.s ?? null; m.peak = m.base = y; hook(m, m.on); m.iv = null; m.kick = null; m.swim = false; m.rock = 0;
    m.last = { x, y, z };
  }

  // the nearest clear floor beside a point, within 3 u: [x, y, z] or null
  function footing(x, y, z) {
    for (let r = .4; r <= 3; r += .4) for (let k = 0; k < 12; k++) {
      const px = x + Math.sin(k * Math.PI / 6) * r, pz = z + Math.cos(k * Math.PI / 6) * r, g = topIn(cur.W, px, pz, y - 3, y + 2.2);
      if (g && !blockedAt(cur.W, px, pz, RAD, g.y + KERB, g.y + TALL) && !blockedAt(cur.W, (x + px) / 2, (z + pz) / 2, .2, Math.max(y, g.y) + .6, Math.max(y, g.y) + TALL)) return [px, g.y, pz];
    }
    return null;
  }

  // water too deep: a splash and back to the last checkpoint (or washed to a named ledge)
  function drown(body, m, q) {
    const wet = q.kind === 'lava' ? ['#ff7a2a', '#ffd23a'] : q.kind === 'sand' ? ['#d8b468', '#f4dca0'] : ['#bfe8ff', '#ffffff', '#3a8ad8'];
    puff(body.x, body.y + .8, body.z, wet, { n: 30, speed: 4, up: 6, life: .8, size: .2 }); sing(260, 80, .35, 'sine', .14);
    if (q.wash?.length) { const w = q.wash.reduce((a, b) => Math.hypot(a[0] - body.x, a[2] - body.z) < Math.hypot(b[0] - body.x, b[2] - body.z) ? a : b); place_(body, m, w[0], w[1], w[2]); }
    else respawn(body, m);
    m.water = 0;
  }

  function sendBack(body, m, far) {
    const trail = m.trail ?? [];
    let at = [body.x, body.y, body.z], left = far, spot = null;
    for (let i = trail.length - 1; i >= 0 && left > 0; i--) { left -= Math.hypot(trail[i][0] - at[0], trail[i][2] - at[2]); at = spot = trail[i]; trail.length = i; }
    spot ??= safeSpot(m.cp);
    puff(body.x, body.y + 1, body.z, ['#ffe25a', '#7a5ad8'], { n: 20, speed: 3, up: 2, life: .6, size: .14 });
    place_(body, m, spot[0], spot[1], spot[2]);
    puff(body.x, body.y + 1, body.z, ['#ffe25a', '#ffffff'], { n: 16, speed: 2, up: 2, life: .5, size: .12 }); sing(700, 200, .3, 'triangle', .12);
  }

  // things you set off by walking up to them
  function triggers(body, m, res) {
    if (m.door) { const p = m.door; if ([p.a, p.b, p.alt?.b].every(q => !q || Math.hypot(body.x - q[0], body.z - q[2]) > 1.4 || Math.abs(body.y - q[1]) > 1.2)) m.door = null; }
    for (const { p } of cur.W.doors) {
      if (m.door === p || !allowed(p.when)) continue;
      const other = p.alt && cur.W.cond(p.alt.flag);
      const b = other ? p.alt.b : p.b, byaw = (other ? p.alt.byaw : p.byaw) ?? 0;
      for (const [from, to, yaw, live] of [[p.a, b, byaw, true], [b, p.a, p.ayaw ?? 0, !p.oneWay]]) {
        if (!live || Math.hypot(body.x - from[0], body.z - from[2]) > .75 || Math.abs(body.y - from[1]) > .8) continue;
        const x = to[0] + Math.sin(yaw) * 1.25, z = to[2] + Math.cos(yaw) * 1.25;
        place_(body, m, x, to[1], z); m.door = p; m.cool = null;
        res.door = { x, y: to[1], z, yaw, camYaw: yaw + Math.PI, color: p.color };
        sing(440, 880, .25, 'sine', .12);
        return true;
      }
    }
    if (m.swingCool && [m.swingCool.a, m.swingCool.b].every(q => Math.hypot(body.x - q[0], body.z - q[2]) > 1.6 || Math.abs(body.y - q[1]) > 2)) m.swingCool = null;
    for (const { p } of cur.W.swings) {
      if (m.swingCool === p || !allowed(p.when)) continue;
      for (const [from, back] of [[p.a, false], [p.b, true]]) {
        if (Math.hypot(body.x - from[0], body.z - from[2]) > .9 || Math.abs(body.y - from[1]) > .8) continue;
        m.swing = { p, t: 0, back }; m.swingCool = p; m.on = null; m.anchor = null; sing(240, 420, .5, 'sine', .1);
        return true;
      }
    }
    if (m.zipCool && Math.hypot(body.x - m.zipCool.a[0], body.z - m.zipCool.a[2]) > 1.6) m.zipCool = null;
    for (const { g, p } of cur.W.zips) {
      if (g.asleep || m.zipCool === p || !allowed(p.when) || Math.hypot(body.x - p.a[0], body.z - p.a[2]) > 1.1 || Math.abs(body.y - p.a[1]) > .7) continue;
      const party = cur.party?.length ? cur.party : [body];
      if ((p.need ?? 1) > 1 && party.filter(q => Math.hypot(q.x - p.a[0], q.z - p.a[2]) < 1.9 && Math.abs(q.y - p.a[1]) < 1).length < Math.min(p.need, party.length)) continue;
      m.zip = { p, u: 0 }; m.zipCool = p; m.on = null; m.anchor = null; sing(200, 500, .4, 'sawtooth', .08);
      return true;
    }
    return false;
  }

  L.physics = (body, dt) => {
    const res = { landed: false, fell: false, pad: null, door: null, reset: null, watched: false, bumped: false };
    if (!cur) return res;
    const m = mem(body);
    settle(body, m);
    carry(body, m);
    body.vy ??= 0;
    cur.seen.set(body, cur.frame);
    eye.x = body.x; eye.y = body.y; eye.z = body.z;
    const done = () => { m.last.x = body.x; m.last.y = body.y; m.last.z = body.z; eye.x = body.x; eye.y = body.y; eye.z = body.z; return res; };
    if (m.ladder) {                                     // holding on: no gravity
      if (!allowed(m.ladder.when)) L.release(body); else { body.vy = 0; return done(); }
    }
    if (m.climb) {
      if (!allowed(m.climb.when)) L.release(body); else { body.vy = 0; return done(); }
    }
    if (m.swing) {
      const q = m.swing, { p } = q, dur = p.dur ?? 1.6;
      q.t = Math.min(dur, q.t + dt);
      const k = (1 - Math.cos(Math.PI * q.t / dur)) / 2;
      [body.x, body.y, body.z] = swingAt(p, q.back ? 1 - k : k); body.vy = 0;
      cur.swung = { p, at: [body.x, body.y, body.z], frame: cur.frame };
      if (q.t >= dur) { const to = q.back ? p.a : p.b; m.swing = null; place_(body, m, to[0], to[1], to[2]); res.landed = true; findCheckpoint(body, m); if (!m.on) { m.air = true; m.free = true; } }
      return done();
    }
    if (m.zip) {
      const z = m.zip, { a, b } = z.p;
      z.u = Math.min(1, z.u + (z.p.speed ?? (z.p.winch ? 6 : 9)) * dt / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
      body.x = a[0] + (b[0] - a[0]) * z.u; body.y = a[1] + (b[1] - a[1]) * z.u; body.z = a[2] + (b[2] - a[2]) * z.u; body.vy = 0;
      cur.riding = z;
      if (z.u >= 1) { m.zip = null; cur.riding = null; place_(body, m, b[0], b[1], b[2]); res.landed = true; findCheckpoint(body, m); if (!m.on) { m.air = true; m.free = true; } }
      return done();
    }
    if (m.fly) {                                        // a pad's throw: a fixed arc, over everything
      const f = m.fly;
      f.t = Math.min(f.T, f.t + dt);
      const u = f.t / f.T;
      body.x = f.x + (f.to[0] - f.x) * u; body.z = f.z + (f.to[2] - f.z) * u; body.y = f.y + f.v * f.t - GRAV / 2 * f.t * f.t; body.vy = f.v - GRAV * f.t;
      if (u >= 1) {
        body.x = f.to[0]; body.y = f.to[1]; body.z = f.to[2]; body.vy = 0; m.fly = null; m.air = false; res.landed = true;
        m.on = topIn(cur.W, body.x, body.z, body.y - STEP, body.y + STEP)?.s ?? null; hook(m, m.on); m.peak = body.y;
        m.cool = cur.W.pads.find(q => q.g.on && Math.hypot(body.x - q.g.x, body.z - q.g.z) <= 1.4 && Math.abs(body.y - q.g.y) <= .6) ?? null;
        if (!m.on) { m.air = true; m.free = true; m.base = body.y; } else findCheckpoint(body, m);
      }
      return done();
    }
    // movers, closing walls and shutting doors that drive into a goblin push it out
    const shove = s => {
      const sd = reach(s, body.x, body.z);
      if (sd >= RAD) return;
      let hit = false;
      for (let k = 0; k < out.n; k++) if (out[k] > body.y + STEP && under(s, out[k]) < body.y + TALL) hit = true;
      if (!hit) return;
      const ax = reach(s, body.x + .05, body.z) - sd, az = reach(s, body.x, body.z + .05) - sd, len = Math.hypot(ax, az);
      if (len > 1e-4) { const push = Math.min(.5, RAD - sd), x = body.x + ax / len * push, z = body.z + az / len * push; if (supported(x, z, body.y - STEP, body.y + STEP) >= 8) { body.x = x; body.z = z; } }
    };
    for (const g of cur.W.dyn) if (g.pushes && g.on && m.anchor?.s.g !== g) for (const s of g.solids) if (!s.off) shove(s);
    for (const v of cur.leaves) if (!v.s.off && v.s.g.on) shove(v.s);
    // wind, water, cold, watching eyes, bumpers
    const fx = cur.M.effects(body, m, dt, time, cur.party ?? []);
    (m.was ??= {}).x = body.x; m.was.z = body.z;
    m.water = fx.water; m.speed = fx.speed;
    if (fx.reset) { res.reset = fx.reset.kind; drown(body, m, fx.reset); return done(); }
    if (fx.watched) { res.watched = true; sendBack(body, m, fx.watched.back); return done(); }
    res.bumped = fx.bumped;
    let vx = fx.vx, vz = fx.vz;
    if (m.kick) {
      if (m.kick.vy) { body.vy = m.kick.vy; m.kick.vy = 0; if (!m.air) { m.air = true; m.base = m.peak = body.y; m.free = !!m.on?.open; m.hop = null; } }   // a shove never throws you off a railed floor
      vx += m.kick.x; vz += m.kick.z;
      const k = Math.exp(-dt * 3); m.kick.x *= k; m.kick.z *= k;
      if (Math.hypot(m.kick.x, m.kick.z) < .3) m.kick = null;
    }
    if (!m.air && m.on) {
      const b = m.on.g.p.belt;
      if (b && !cur.M.calmAt(body.x, body.y, body.z)) { const [bx, bz] = beltAt(b, body.x, body.z, m.on.x, m.on.z, time, b.flip && cur.W.cond(b.flip)); vx += bx; vz += bz; }
      if (m.iv && !m.stepped && surfOf(m.on) === 'ice') { vx += m.iv.x; vz += m.iv.z; const k = Math.exp(-dt * .9); m.iv.x *= k; m.iv.z *= k; }
    }
    m.stepped = false;
    // wading past your depth: from here on you swim
    if (fx.swim !== undefined && !m.air && !m.swim && body.y < fx.swim - SWIM + .05) { m.swim = true; m.on = null; m.anchor = null; }
    if (!m.air && m.on && surfOf(m.on) === 'slide') {
      const [wx, wz] = downhill(m.on, body.x, body.z), k = Math.hypot(wx, wz);
      if (k > .04) { vx += wx / k * 6.5; vz += wz / k * 6.5; }
    }
    if (m.swim) {                                       // bob at the surface; rising water carries you up
      const top = swimLevel(body.x, body.z);
      if (top === null) { m.swim = false; m.air = true; m.free = true; m.base = m.peak = body.y; }
      else {
        if (vx || vz) paddle(body, m, vx * dt, vz * dt, RAD);
        if (!m.swim) return done();
        const float = top - SWIM, shallow = topIn(cur.W, body.x, body.z, float - .05, top);
        if (shallow) leaveWater(body, m, shallow, body.x, body.z);
        else { body.y += clamp(float - body.y, -3 * dt, 3 * dt); body.vy = 0; m.on = null; m.air = false; }
        return done();
      }
    }
    if (vx || vz) slide(body, m, vx * dt, vz * dt, RAD);
    if (fx.lift > 2 && !m.air) { m.air = true; m.base = m.peak = body.y; m.free = true; m.hop = null; body.vy = fx.lift * .5; }
    if (!m.air) {
      if (body.vy > 0) { m.air = true; m.base = m.peak = body.y; m.free = !!m.on?.open; m.hop = null; }
      else {
        const g = topIn(cur.W, body.x, body.z, body.y - STEP, body.y + STEP);
        if (g) {
          body.y = g.y; body.vy = 0; m.on = g.s; m.rock = 0; hook(m, g.s);
          if (!g.s.g.dyn) {
            findCheckpoint(body, m);
            const t = (m.trail ??= []), last = t[t.length - 1];
            if (!last || Math.hypot(last[0] - body.x, last[2] - body.z) > .6) { t.push([body.x, body.y, body.z]); if (t.length > 40) t.shift(); }
          }
          const bc = g.s.g.p.bounce;
          if (bc && !(m.bounced > time) && (!bc.every || beatAt(bc, time).fire) && !(bc.every && g.s.g.calmK > .5)) {
            body.vy = bc.vy; m.bounced = time + .35; m.air = true; m.free = true; m.hop = g.s; m.base = m.peak = body.y; res.pad = bc;
            puff(body.x, body.y + .2, body.z, ['#ff5a6a', '#ffd23a', '#ffffff'], { n: 18, speed: 3, up: 5, life: .6, size: .13 }); sing(180, 760, .3, 'square', .1);
          } else {
            let onPad = false;
            for (const pad of cur.W.pads) {
              if (!pad.g.on || pad.g.asleep) continue;
              const d = Math.hypot(body.x - pad.g.x, body.z - pad.g.z), level_ = Math.abs(body.y - pad.g.y) <= .6, r = pad.p.r ?? 1.1;
              if (m.cool === pad && level_ && d <= r + .3) onPad = true;
              else if (level_ && d <= r && m.cool !== pad && (!pad.p.every || beatAt(pad.p, time).fire)) { launch(body, m, pad); res.pad = pad.p; return done(); }
            }
            if (!onPad) m.cool = null;
            triggers(body, m, res);
            return done();
          }
        } else { m.air = true; m.hop = null; m.base = m.peak = body.y; m.free = m.on ? (m.on.kind === 'cell' || !!m.on.open || !!m.on.openSide || !m.on.g.on || !!m.on.g.blink) : true; body.vy = Math.min(0, body.vy); }
      }
    }
    const grav = fx.g;
    for (let left = dt; left > 1e-6;) {                 // small slices, swept: nothing is skipped at any frame rate
      const h = Math.min(left, 1 / 60); left -= h;
      const y0 = body.y, was = body.vy;
      body.vy = fx.lift > 0 ? was + (fx.lift - was) * Math.min(1, h * 7) : Math.max(was - grav * h, -32);
      let y1 = y0 + (was + body.vy) / 2 * h;
      if (body.vy > 0 || was > 0) { const c = ceilingAt(cur.W, body.x, body.z, y0 + .5); if (y1 + 1.5 > c) { y1 = Math.max(y0, c - 1.5); body.vy = 0; } }
      if (body.vy <= 0) {
        let g = topIn(cur.W, body.x, body.z, y1 - 1e-3, y0 + LAND);
        if (!g) { const d = topIn(cur.W, body.x, body.z, y1 - 1e-3, y0 + STEP); if (d?.s.g.dyn) g = d; }   // a lift coming up to meet you
        // a hop that only just misses another ledge still catches its lip
        if (!g && m.hop && m.free) for (let k = 0; k < 8 && !g; k++) {
          const x = body.x + Math.sin(k * .785) * RAD, z = body.z + Math.cos(k * .785) * RAD, lip = topIn(cur.W, x, z, y1 - 1e-3, y0 + LAND, s => s === m.hop);
          // on land the neighbour of that lip may be a cliff: never catch with the goblin inside its face
          if (lip && !(lip.s.kind === 'cell' && blockedAt(cur.W, x, z, RAD * .9, lip.y + KERB, lip.y + TALL))) { g = lip; body.x = x; body.z = z; }
        }
        if (!g && cur.W.land) {                       // steep rock holds you up too, and tips you off
          const top = cur.W.land.topBelow(body.x, body.z, y0 + KERB + .07), s_ = cur.W.land.solidAt(body.x, top - .05, body.z);
          // once on rock you stay on it all the way down, a brisk slide rather than a slow bounce
          if (y1 < top || (m.rock > 0 && body.vy <= 0 && s_ && !s_.walk && y0 - top < .45)) {
            y1 = top; body.vy = 0;
            const [wx, wz] = s_ ? downhill(s_, body.x, body.z) : [0, 0], k = Math.hypot(wx, wz) || 1;
            for (const a of [0, .8, -.8, 1.55, -1.55]) {    // straight downhill, or along the crack at its foot
              const c = Math.cos(a), sn = Math.sin(a);
              let x = body.x + (wx * c - wz * sn) / k * 7 * h, z = body.z + (wx * sn + wz * c) / k * 7 * h;
              if (!cur.W.map.bottomless) {              // rock that runs down to the edge of the world must not tip you off it
                const l = cur.W.land;
                x = clamp(x, l.x0 + .2, l.x1 - .2); z = clamp(z, l.z0 + .2, l.z1 - .2);
              }
              if ((!a || cur.W.land.topBelow(x, z, top + .1) < top - .01) && !blockedAt(cur.W, x, z, .25, top + .35, top + TALL)) { body.x = x; body.z = z; break; }
            }
            if (!(m.rock > 0) && m.peak - top > DROP * GRAV / grav) { res.fell = 'hard'; res.drop = m.peak - top; }
            m.peak = top;                                   // sliding down is not falling
            if (!(m.rock > 0) || top < m.rockLow - .5) { m.rockLow = top; m.rock = 0; }      // still getting somewhere
            m.rock += h;
            if (m.rock > .6) {                              // caught in a crack: hop to the nearest footing
              const spot = footing(body.x, top, body.z);
              if (spot) { place_(body, m, ...spot); res.landed = true; return done(); }
            }
            if (m.rock > 1.6) { body.y = y1; res.fell = 'void'; res.drop = m.peak - body.y; respawn(body, m); return done(); }   // wedged: give up
          }
        }
        if (g) {
          const drop = m.peak - g.y;
          body.y = g.y; body.vy = 0; m.air = false; m.on = g.s; m.hop = null; m.rock = 0; hook(m, g.s);
          res.landed = true;
          if (drop > DROP * GRAV / grav) { res.fell = 'hard'; res.drop = drop; puff(body.x, g.y + .1, body.z, ['#d8d0c0', '#ffffff'], { n: 24, speed: 4.5, up: 1.5, life: .6, size: .2 }); sing(120, 50, .25, 'sawtooth', .14); }
          if (!g.s.g.dyn) findCheckpoint(body, m);
          return done();
        }
      }
      body.y = y1; m.peak = Math.max(m.peak, y1);
      if (fx.swim !== undefined && body.vy <= 0 && body.y <= fx.swim - SWIM) {          // into the water: no harm done
        m.swim = true; m.air = false; m.on = null; m.hop = null; body.y = fx.swim - SWIM; body.vy = 0;
        puff(body.x, fx.swim, body.z, ['#bfe8ff', '#ffffff'], { n: 20, speed: 3, up: 4, life: .6, size: .16 }); sing(300, 120, .25, 'sine', .1);
        return done();
      }
      if (body.y < cur.W.floorY + 1) { res.fell = 'void'; res.drop = m.peak - body.y; respawn(body, m); return done(); }
    }
    return done();
  };

  /* ---------- monsters ---------- */
  const holdsMob = (t, m) => Math.abs(m.x - t.x) <= t.w / 2 + .1 && Math.abs(m.z - t.z) <= t.d / 2 + .1 && Math.abs((m.y ?? t.y) - t.y) < .6;
  const terraceOf = m => L.map?.terraces?.find(t => holdsMob(t, m)) ?? Object.values(L.map?.sites ?? {}).find(t => t.w >= 8 && holdsMob(t, m)) ?? cur.W.rooms.map(r => ({ x: r.g.x, y: r.g.y, z: r.g.z, w: (Math.abs(Math.sin(r.g.yaw)) > .7 ? r.d : r.w) - 1.2, d: (Math.abs(Math.sin(r.g.yaw)) > .7 ? r.w : r.d) - 1.2 })).find(t => holdsMob(t, m));
  const mobs = new WeakMap();
  const lifts = s => !!s.g.move || !!s.g.blink || !!s.g.lift || !!(s.g.p.orbit || s.g.p.swing || s.g.p.route);

  /** carry a monster that stands on a turning floor, swaying bridge or belt (L.walk does this itself) */
  L.ride = (mob, dt = 0) => {
    if (!cur || mob.y === undefined) return;
    let q = mobs.get(mob);
    if (!q || q.map !== cur.W) mobs.set(mob, q = { map: cur.W, anchor: null, air: false, last: null });
    if (q.at && Math.hypot(mob.x - q.at[0], mob.z - q.at[1]) > 1.5) q.anchor = null;   // the game moved it
    carry(mob, q);
    const s = topIn(cur.W, mob.x, mob.z, mob.y - STEP, mob.y + STEP, lifts)?.s;
    const b = s?.g.p.belt;
    if (b && dt && !cur.M.calmAt(mob.x, mob.y, mob.z)) { const [vx, vz] = beltAt(b, mob.x, mob.z, s.x, s.z, time, b.flip && cur.W.cond(b.flip)), x = mob.x + vx * dt, z = mob.z + vz * dt; if (!blockedAt(cur.W, x, z, .3, mob.y + KERB, mob.y + TALL) && stands(cur.W, x, z, mob.y - STEP, mob.y + STEP)) { mob.x = x; mob.z = z; } }
    hook(q, s);
    q.at = [mob.x, mob.z];
  };

  L.walk = (mob, tx, tz, speed, dt) => {
    if (!cur) return false;
    mob.y ??= L.heightAt(mob.x, mob.z);
    L.ride(mob, dt);
    const r = clamp(mob.r ?? mob.radius ?? RAD, .2, .8), T_ = terraceOf(mob);
    const leash = (x, z) => !T_ || ((Math.abs(x - T_.x) <= T_.w / 2 - .35 || Math.abs(x - T_.x) < Math.abs(mob.x - T_.x)) && (Math.abs(z - T_.z) <= T_.d / 2 - .35 || Math.abs(z - T_.z) < Math.abs(mob.z - T_.z)));
    const ok = (x, z) => {
      if (!leash(x, z) || blockedAt(cur.W, x, z, r, mob.y + KERB, mob.y + TALL, mob)) return false;
      for (const [a, b] of SAMPLES) if (!topIn(cur.W, x + a, z + b, mob.y - STEP, mob.y + STEP, lifts)) return false;
      return true;
    };
    let left = Math.min(speed * dt, Math.hypot(tx - mob.x, tz - mob.z)), moved = false;
    while (left > 1e-4) {
      const step = Math.min(left, .12), a0 = Math.atan2(tx - mob.x, tz - mob.z);
      left -= step;
      let went = false;
      for (const off of [0, .5, -.5, 1.0, -1.0, 1.45, -1.45]) {
        const k = off ? Math.cos(off) * .9 + .1 : 1, x = mob.x + Math.sin(a0 + off) * step * k, z = mob.z + Math.cos(a0 + off) * step * k;
        if (!ok(x, z)) continue;
        mob.x = x; mob.z = z;
        const g = topIn(cur.W, x, z, mob.y - STEP, mob.y + STEP, lifts); if (g) mob.y = g.y;
        went = moved = true; break;
      }
      if (!went) break;
    }
    const q = mobs.get(mob); if (q) { hook(q, topIn(cur.W, mob.x, mob.z, mob.y - STEP, mob.y + STEP, lifts)?.s); q.at = [mob.x, mob.z]; }
    return moved;
  };

  L.route = (from, to, max = 12) => {
    if (!cur) return [];
    let G = cur.routeGraph;
    // on land a rebuild costs a visible hitch, and clocks flip flags every few seconds: at most one every 6 s
    if (G && cur.stale && Math.abs(time - G.built) > 6) G = null;
    if (!G) {                                           // walking only; gates are checked as they stand
      G = cur.routeGraph = newGraph(cur.W);
      const still = s => !!s.gate || lifts(s);
      const off = cur.W.dyn.filter(g => g.solids.length && lifts(g.solids[0])), was = off.map(g => g.on); off.forEach(g => g.on = false);
      sample(G, cur.W.solids.filter(s => !still(s)), s => s.gate, 0, null, true);
      sampleLand(G, s => s.gate, false);
      if (cur.W.land) { G.memo = new Map(); G.lines = new Map(); G.islands = new Map(); }
      G.built = time; cur.stale = false;
      off.forEach((g, i) => g.on = was[i]);
    }
    const a = closestNode(G, from.x, from.y, from.z), b = closestNode(G, to.x, to.y, to.z);
    if (a < 0 || b < 0) return [];
    const shut = n => cur.W.gates.some(q => !q.open && Math.abs(G.y[n] - q.d.y) < 1.5 && q.g.solids.some(s => reach(s, G.x[n], G.z[n]) < RAD));
    // on land, once a flood has shown what cannot be reached from here, head straight for the nearest spot that can
    let goal = b;
    const island = G.islands?.get(a);
    if (island && !island.has(b)) { let d = Infinity; for (const n of island) { const v = Math.hypot(G.x[n] - G.x[b], G.y[n] - G.y[b], G.z[n] - G.z[b]); if (v < d) { d = v; goal = n; } } }
    const res = search(G, a, goal, { cost: n => shut(n) ? 1e6 : 1 });
    const end = res.found >= 0 ? goal : res.closest;
    if (res.found < 0 && G.islands && !G.slide) for (const n of res.done) G.islands.set(n, res.done);
    const known = (p, q) => { if (!G.lines) return straight(p, q); const k = p * 65536 + q; let v = G.lines.get(k); if (v === undefined) G.lines.set(k, v = straight(p, q)); return v; };
    let path = trail(res.back, end);
    const stop = path.findIndex(shut); if (stop >= 0) path = path.slice(0, stop);
    // pull the string tight
    const straight = (p, q) => {
      const n = Math.ceil(Math.hypot(G.x[q] - G.x[p], G.z[q] - G.z[p]) / .4);
      let y = G.y[p];
      for (let i = 1; i <= n; i++) {
        const x = G.x[p] + (G.x[q] - G.x[p]) * i / n, z = G.z[p] + (G.z[q] - G.z[p]) * i / n, g = topIn(cur.W, x, z, y - STEP, y + STEP);
        if (!g || !standable(cur.W, x, z, g.y, false)) return false;
        y = g.y;
      }
      return Math.abs(y - G.y[q]) < .3;
    };
    const pts = [];
    for (let i = 0; i < path.length - 1 && pts.length < max;) {
      let j = i + 1;
      while (j + 1 < path.length && j - i < 24 && known(path[i], path[j + 1])) j++;
      pts.push({ x: G.x[path[j]], y: G.y[path[j]], z: G.z[path[j]] }); i = j;
    }
    return pts;
  };

  /* ---------- the drop-in floor for missions and crawl ---------- */
  L.area = (id, R) => {
    const map = L.map, t = siteOf(id);
    if (!t || !cur) return null;
    const at = typeof id === 'number' ? id : map.terraces?.findIndex(q => q.id === id) ?? -1, k = at >= 0 ? at : Math.max(0, Object.keys(map.sites ?? {}).indexOf(id));
    const rand = R ?? lcg(k + 7), shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; } return list; };
    const open = [], set = new Set(), key = (i, j) => i * 100 + j;
    for (let i = toCell(t.x - t.w / 2); i <= toCell(t.x + t.w / 2); i++) for (let j = toCell(t.z - t.d / 2); j <= toCell(t.z + t.d / 2); j++) {
      const x = toWorld(i), z = toWorld(j);
      if (Math.abs(x - t.x) > t.w / 2 - .65 || Math.abs(z - t.z) > t.d / 2 - .65 || !stands(cur.W, x, z, t.y - .1, t.y + .1) || blockedAt(cur.W, x, z, .5, t.y + STEP, t.y + TALL, null, SKIP_GATES)) continue;
      open.push([i, j]); set.add(key(i, j));
    }
    const gap = (c, x, z) => Math.hypot(toWorld(c[0]) - x, toWorld(c[1]) - z);
    let cells = open.filter(c => (!map.start || Math.abs(map.start[1] - t.y) > 2 || gap(c, map.start[0], map.start[2]) > 6) && (map.gates ?? []).every(d => Math.abs(d.y - t.y) > 2 || gap(c, d.x, d.z) > 3.5));
    if (cells.length < 12) cells = open;
    const block = (c, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (!set.has(key(c[0] + a, c[1] + b))) return false; return true; };
    const centred = [...open].sort((a, b) => gap(a, t.x, t.z) - gap(b, t.x, t.z));
    let middle = null;
    for (let r = 4; r >= 0 && !middle; r--) middle = centred.find(c => block(c, r));
    const roomy = shuffle(cells.filter(c => block(c, 1))), points = roomy.slice(0, 1);
    while (points.length < 3 && roomy.length) points.push(roomy.reduce((best, c) => { const s = q => Math.min(...points.map(p => Math.hypot(p[0] - q[0], p[1] - q[1]))); return s(c) > s(best) ? c : best; }));
    const bag = shuffle([...cells]);
    let slots = [];
    for (let apart = 3; apart >= 2; apart--) {
      // the random pick first, then a tidy lattice if it leaves too few
      for (const list of [bag, [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])]) {
        slots = [];
        for (const c of list) if (slots.every(s => Math.max(Math.abs(s[0] - c[0]), Math.abs(s[1] - c[1])) >= apart)) slots.push(c);
        if (slots.length >= 10) break;
      }
      if (slots.length >= 10) break;
    }
    const is = open.map(c => c[0]), js = open.map(c => c[1]);
    const box = { i0: Math.min(...is), i1: Math.max(...is), j0: Math.min(...js), j1: Math.max(...js) };
    return { k, cells: shuffle(cells.slice()), points, slots, middle, box, ci: toCell(t.x), cj: toCell(t.z) };
  };

  L.layout = R => {
    const map = L.map;
    if (!map || !cur) return null;
    const g = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => topIn(cur.W, toWorld(i), toWorld(j), -99, 99) ? 0 : 1));
    const cell = p => [toCell(p[0]), toCell(p[2])];
    const order = map.sites ? planOrder(map, R).filter(id => id === 'a' || id === 'b' || id === 'c') : null;
    const areas = order ? order.map(id => L.area(id, R)) : (map.terraces ?? []).map((t, k) => L.area(k, R));
    const barrier = (d, k) => {
      const cells = [], seen = new Set();
      for (let u = -d.w / 2; u <= d.w / 2 + .01; u += .5) { const c = [toCell(d.x + Math.cos(d.yaw ?? 0) * u), toCell(d.z - Math.sin(d.yaw ?? 0) * u)], s = c.join(); if (!seen.has(s)) { seen.add(s); cells.push(c); } }
      const [i, j] = cell([d.x, d.y, d.z]);
      return { k, cells, i, j, x: d.x, z: d.z };
    };
    let gates = (map.gates ?? []).map(barrier);
    if (order) {                                        // gates[k]: the barriers that fall once area k is done
      const done = new Set(), open = new Set();
      gates = order.map(id => {
        done.add(id);
        const now = (map.gates ?? []).map((d, k) => [d, k]).filter(([d, k]) => !open.has(k) && needsMet(d, done));
        now.forEach(([, k]) => open.add(k));
        return now.length ? { ...barrier(...now[0]), ids: now.map(([d]) => d.id) } : undefined;
      });
    }
    const spots = [...(map.chests ?? []).map(cell), ...(map.secrets ?? []).map(cell), ...areas.flatMap(a => a ? a.slots.slice(0, 2) : [])];
    const start = cell(map.start ?? [0, 0, 0]);
    return { g, start, exit: map.exit ? cell(map.exit) : start, hazards: [], spots, land: { pits: new Set(), bridges: new Set(), props: new Map() }, terrain: (x, z) => L.heightAt(x, z), N, areas, gates, order, nooks: [] };
  };

  const needsMet = (d, done) => !!d.needs?.length && (d.any ? d.needs.some(n => done.has(n)) : d.needs.every(n => done.has(n)));
  /** a site is finished: its mechanics rest for good and any barrier it satisfies opens */
  L.done = (id, instant) => {
    if (!cur) return [];
    cur.done.add(id); cur.M.calm.add(id);
    return (L.map.gates ?? []).filter(d => needsMet(d, cur.done) && L.openGate(d.id, instant)).map(d => d.id);
  };
  // pads and zip lines that start inside an arena sleep until it is won, or they would fling you out of the fight
  L.doze = (id, on) => {
    const t = cur?.W.map.sites?.[id]; if (!t) return;
    const inside = (x, y, z) => Math.abs(x - t.x) <= t.w / 2 + .5 && Math.abs(z - t.z) <= t.d / 2 + .5 && Math.abs(y - t.y) < 2.5;
    for (const { g, p } of cur.W.pads) if (inside(p.x, p.y, p.z)) g.asleep = on;
    for (const { g, p } of cur.W.zips) if (inside(...p.a)) g.asleep = on;
  };
  // the pads and zip heads round one spot rest for this floor: nothing snatches a goblin out of an open way out
  L.still = (x, y, z, r) => {
    if (!cur) return;
    const near_ = (a, b, c) => Math.hypot(a - x, c - z) <= r && Math.abs(b - y) < 2.5;
    for (const { g, p } of cur.W.pads) if (near_(p.x, p.y, p.z)) g.asleep = true;
    for (const { g, p } of cur.W.zips) if (near_(...p.a)) g.asleep = true;
  };
  L.calm = (id, on = true) => { if (!cur) return; if (on) cur.M.calm.add(id); else if (!cur.done.has(id)) cur.M.calm.delete(id); };
  L.flag = name => !!cur && cur.M.flag(name);
  L.setFlag = (name, on) => !!cur && cur.M.set(name, on);
  /** an attack landed at (x, y, z): returns the switches it reaches. Guests send these to the host, who calls L.work. */
  L.hit = (x, y, z, r = 1.2) => cur ? cur.M.hit(x, y, z, r, host) : [];
  L.work = i => { if (cur && host) cur.M.work(i); };
  L.host = on => { if (on !== undefined) host = !!on; return host; };
  L.noise = () => cur ? cur.M.noise() : 0;
  /** warnings, strikes, flag changes and alarms since the last call */
  L.events = () => cur ? cur.queue.splice(0) : [];

  /* ---------- what the host has decided, in at most 24 numbers ---------- */
  const tenth = v => Math.round(v * 10) / 10;
  L.state = () => {
    if (!cur) return [];
    const W = cur.W, M = cur.M;
    let bits = 0;
    M.flags.forEach((on, i) => { if (on) bits += 2 ** i; });
    W.gates.forEach((q, i) => { if (q.open && i < 12) bits += 2 ** (30 + i); });
    const moves = [], broken = [], tipped = [];
    for (const g of W.lifts) if (g.p.mode === 'pair') { if (g.lift.u > .01) tipped.push([g.n * 2, g.lift.u]); } else if (g.lift.u > .001 || g.lift.dir > 0) moves.push([g.n, g.lift.t0, g.lift.dir || 1]);
    for (const g of W.dyn) if (g.lag > .05) moves.push([g.n, g.lag, 2]);
    M.holder.forEach((who, i) => { if (who >= 0) moves.push([i, who, 4]); });
    for (const g of W.dyn) if (g.fallen) broken.push([g.n, g.fallen]);
    for (const g of W.dyn) if (g.p.tilt) for (const k of [0, 1]) if (Math.abs(g.tv[k]) > .05) tipped.push([g.n * 2 + k, g.tv[k]]);
    const a = [bits];
    let room = 24 - 4;
    for (const [list, size, max] of [[moves, 3, 99], [broken, 2, 5], [tipped, 2, 99]]) {
      const n = Math.min(list.length, max, Math.floor(room / size));
      room -= n * size;
      a.push(n, ...list.slice(0, n).flat().map(tenth));
    }
    return a;
  };
  L.apply = a => {
    if (!cur || !Array.isArray(a) || !a.length) return;
    const W = cur.W, M = cur.M, first = !cur.synced;
    cur.synced = true;
    let at = 0;
    const next = () => +a[at++] || 0;
    const bits = next();
    const clocked = name => L.map.clocks?.some(c => c.flag === name);         // those run on the floor's clock here too
    M.names.forEach((name, i) => { if (!clocked(name)) M.set(name, Math.floor(bits / 2 ** i) % 2 === 1); });
    W.gates.forEach((q, i) => { if (i < 12 && Math.floor(bits / 2 ** (30 + i)) % 2 === 1) L.openGate(i, first); });
    const moved = new Set(), lagged = new Set(), broke = new Set(), tip = new Map();
    for (let n = next(); n > 0; n--) {
      const i = next(), v = next(), kind = next();
      if (kind === 4) M.holder[i] = v;
      else if (W.groups[i]) { const g = W.groups[i]; if (kind === 2) { g.lag = v; lagged.add(g); } else if (g.lift) { g.lift.t0 = v; g.lift.dir = kind; g.lift.fresh = false; moved.add(g); } }
    }
    for (let n = next(); n > 0; n--) { const g = W.groups[next()], t = next(); if (g) { g.fallen = t; broke.add(g); } }
    for (let n = next(); n > 0; n--) { const key = next(); tip.set(key, next()); }
    for (const g of W.lifts) {
      if (g.p.mode !== 'pair') { if (!moved.has(g) && g.lift.u > .001) { g.lift.u = 0; g.lift.dir = 0; } continue; }
      const other = W.lifts.find(q => q.id === g.p.pair);
      if (other && other.p.pair === g.id && other.n < g.n) continue;
      g.lift.u = tip.get(g.n * 2) ?? 0; if (other) other.lift.u = g.lift.u;
    }
    for (const g of W.dyn) {
      if (g.lag && !lagged.has(g) && !g.p.run && !g.p.freeze) g.lag = 0;
      if (g.fallen && !broke.has(g) && time - g.fallen > 1) g.fallen = 0;
      if (g.p.tilt) for (const k of [0, 1]) g.tv[k] = tip.get(g.n * 2 + k) ?? 0;
    }
    if (first) { settleStates(W); animate(W, time); }       // a late joiner sees things where they are, not moving there
  };

  L.openGate = (k, instant) => {
    if (Array.isArray(k)) return k.map(q => L.openGate(q, instant)).some(Boolean);
    const gate = typeof k === 'number' ? cur?.W.gates[k] : cur?.W.gates.find(q => q.d.id === k);
    if (!gate || gate.open) return false;
    gate.open = true; gate.g.on = false; gate.t = instant ? 1 : 0;
    const view = cur.gateViews.find(v => v.gate === gate); if (view) poseGate(view);
    if (!instant) {
      const d = gate.d;
      puff(d.x, d.y + 1.6, d.z, [WAYFIRE_GOLD, '#fff2a8', '#ffffff'], { n: 46, speed: 5, up: 4, life: 1, size: .15 });
      sing(90, 60, .7, 'sawtooth', .12); [330, 440, 554].forEach((f, i) => sing(f, f, .25, 'square', .07, .35 + i * .1));
    }
    return true;
  };

  L.set = (id, patch) => {
    if (!cur) return;
    if (patch.on !== undefined) for (const s of cur.W.solids) if (s.part === 'leaf' && s.id === id) { s.off = !patch.on; cur.routeGraph = null; }
    for (const g of cur.W.groups) {
      if (g.id !== id) continue;
      if (patch.on !== undefined) g.on = !!patch.on;
      const move = ['x', 'y', 'z', 'yaw'].some(k => patch[k] !== undefined);
      if (!g.dyn && (move || patch.on !== undefined)) promote(cur, g);
      cur.routeGraph = null;
      if (move || patch.on !== undefined) g.held = true;   // the event now drives it, not its own clock
      if (move) setGroup(g, patch.x ?? g.x, patch.y ?? g.y, patch.z ?? g.z, patch.yaw ?? g.yaw);
      const view = cur.dynViews.find(v => v.g === g);
      if (view) { view.root.visible = g.on; view.root.position.set(g.x, g.y, g.z); view.root.rotation.y = g.yaw; }
    }
  };

  /* ---------- camera hints ---------- */
  // is the camera's point inside something solid? (thin floors do not count: they dissolve)
  const inRock = (x, y, z, room) => !!cur.W.land?.solidAt(x, y, z) || near(cur.W, x, z, s => {
    if (s.kind === 'cell' || s.gate || s.bot === undefined || (room && s.g === room.g) || reach(s, x, z) > 0) return false;
    for (let k = 0; k < out.n; k++) if (y < out[k] - 1e-3 && y > under(s, out[k]) + 1e-3) return true;
    return false;
  });
  /** how far along the sight line from `from` (the goblin's head) to `to` the camera may stand, 0..1; never closer than 2.4 u */
  L.cameraClip = (from, to) => {
    if (!cur) return 1;
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, len = Math.hypot(dx, dy, dz);
    if (len < 2.4) return 1;
    const room = roomAt(cur.W, from.x, from.y - 1, from.z);
    for (let d = .8; d < len + .39; d += .4) {
      const k = Math.min(d, len) / len, x = from.x + dx * k, y = from.y + dy * k, z = from.z + dz * k;
      if (inRock(x, y, z, room) || inRock(x, y + .4, z, room)) {
        // keep 2.4 u when that point is clear; with rock that close behind, come nearer rather than sit inside it
        const q = 2.4 / len, near2 = !cur.W.land || !inRock(from.x + dx * q, from.y + dy * q, from.z + dz * q, room);
        return Math.min(1, Math.max(d - .4, near2 ? 2.4 : 1.1) / len);
      }
    }
    return 1;
  };
  // how far out from a goblin's head the camera can sit along (yaw, pitch) before it meets rock
  function freeRun(body, yaw, pitch, dist) {
    const dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
    for (let d = .8; d <= dist + .3; d += .4) {
      const x = body.x + dx * d, y = body.y + 1.25 + dy * d, z = body.z + dz * d;
      if (inRock(x, y, z) || inRock(x, y + .4, z)) return d - .4;
    }
    return dist;
  }
  // does land stand between the goblin and a camera at this tilt?
  function hidden(body, yaw, pitch, dist) {
    const land = cur.W.land;
    if (!land) return false;
    const dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
    for (let d = 1; d <= dist + .3; d += .6) if (land.solidAt(body.x + dx * d, body.y + 1.2 + dy * d, body.z + dz * d)) return true;
    return false;
  }
  // on land: keep under roofs, look down over whatever rises in the way, face a climb
  function landCamera(body, yaw, res) {
    const land = cur.W.land, m = mem(body);
    if (m.climb) return { ...res, yaw: m.climb.yaw, pitch: .34, dist: 6.2 };
    if (land.ceiling(body.x, body.z, body.y + 1.5) - body.y < 9) {
      const at = res.yaw ?? yaw ?? 0, want = res.pitch ?? .52, far = res.dist ?? 5.4;
      // backed against the rock: look from higher or lower, whichever leaves the camera most room
      let best = want, room = freeRun(body, at, want, far);
      for (const p of [.8, 1.1, .3, 1.35]) {          // nearly straight down only if it really helps
        if (room >= 2.8) break;
        const r = freeRun(body, at, p, far);
        if (r > room + (p > 1.2 ? .8 : .3)) { best = p; room = r; }
      }
      return { ...res, pitch: best, dist: far, roofed: true };
    }
    const face = res.yaw ?? yaw ?? 0, pitch = res.pitch ?? .8, dist = res.dist ?? 6.6;
    let tilt = pitch;
    while (tilt < 1.35 && hidden(body, face, tilt, dist)) tilt += .2;
    // hold a raised view a moment, so it does not bob while you pass a rock
    if (tilt > pitch) m.tilt = { v: Math.min(tilt, 1.35), until: time + .8 };
    else if (m.tilt && time < m.tilt.until) tilt = m.tilt.v;
    return tilt > pitch ? { ...res, pitch: Math.min(tilt, 1.35) } : res;
  }

  L.camera = (body, yaw, vel) => {
    const res = hintCamera(body, yaw, vel);
    return cur?.W.land ? landCamera(body, yaw, res) : res;
  };
  function hintCamera(body, yaw, vel) {
    const none = { yaw: null, pitch: null, dist: null, room: null };
    if (!cur) return none;
    const inside_ = roomAt(cur.W, body.x, body.y, body.z), room = inside_ ? inside_.p.id ?? true : null;
    let zone = null, best = Infinity;
    for (const z of L.map.zones ?? []) {
      const d = Math.hypot(body.x - z.x, body.z - z.z), within = z.w ? Math.abs(body.x - z.x) <= z.w / 2 && Math.abs(body.z - z.z) <= z.d / 2 : d <= z.r;
      if (within && Math.abs(body.y - z.y) <= (z.h ?? 3) && d < best) { best = d; zone = z; }
    }
    if (!zone) return inside_ ? { yaw: null, pitch: 1, dist: clamp(.45 * Math.min(inside_.w, inside_.d), 4.8, 6.6), room } : none;
    const res = { yaw: typeof zone.yaw === 'number' ? zone.yaw : null, pitch: zone.pitch ?? null, dist: zone.dist ?? null, room };
    if (zone.fog) res.fog = zone.fog;
    if (zone.yaw === 'path') {
      // the slope or spiral underfoot, preferred over flat landings
      let tan = null;
      near(cur.W, body.x, body.z, s => {
        if (!s.walk || (!s.ramp && s.kind !== 'helix')) return false;
        const n = faces(s, body.x, body.z);
        for (let k = 0; k < n; k++) if (Math.abs(out[k] - body.y) < .8) {
          if (s.ramp) tan = [s.s, s.c]; else { const t = Math.atan2(body.x - s.x, body.z - s.z); tan = [Math.cos(t), -Math.sin(t)]; }
          return true;
        }
        return false;
      });
      if (tan) {
        const vx = vel?.x ?? vel?.vx ?? 0, vz = vel?.z ?? vel?.vz ?? 0;
        const moving = Math.hypot(vx, vz) > .6;
        const hx = moving ? vx : -Math.sin(yaw ?? 0), hz = moving ? vz : -Math.cos(yaw ?? 0);
        const dir = tan[0] * hx + tan[1] * hz >= 0 ? 1 : -1;
        res.yaw = Math.atan2(-tan[0] * dir, -tan[1] * dir);
      }
    }
    return res;
  }

  L.exit = () => cur?.exit ? { def: cur.exit.def, ex: cur.exit.ex } : null;

  // the ride in: call with u 0..1; moves the arrive prop and returns the goblins' offset from start
  L.arrive = u => {
    if (!cur) return pose({});
    const style = L.map.arrive?.style ?? 'walk', p = arrivePose(style, u), [x, y, z] = L.map.start ?? [0, 0, 0];
    if (style !== 'walk') { cur.arrive.position.set(x + p.dx, y + p.dy, z + p.dz); cur.arrive.rotation.y = p.spin; }
    return p;
  };
  L.arriveInfo = () => L.map?.arrive ? { style: L.map.arrive.style ?? 'walk', name: L.map.arrive.name ?? '', seconds: L.map.arrive.style === 'walk' ? 1.5 : 3 } : null;

  return L;
}
