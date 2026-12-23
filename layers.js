// Layered walkable surfaces: decks, ramps, spirals and bridges you can walk over and under.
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
  const W = { map, groups: [], solids: [], dyn: [], pads: [], gates: [], grid: new Map(), floorY: map.floorY ?? -10, stamp: 0 };
  const list = [...(map.pieces ?? [])];
  if (castlePieces) for (const c of map.castles ?? []) { const { part, ...opts } = c; for (const p of castlePieces(part, opts) ?? []) list.push({ ...p, castle: true }); }
  list.forEach((p, n) => addPiece(W, p, n));
  for (const d of map.gates ?? []) addGate(W, d);
  return W;
}

function group(W, p, x, y, z, yaw = 0) {
  const g = { p, id: p.id, n: W.groups.length, x, y, z, yaw, home: { x, y, z, yaw }, on: p.on !== false, move: p.move, blink: p.blink, solids: [], dyn: !!(p.move || p.blink || p.dynamic || p.on === false), flash: false };
  W.groups.push(g); if (g.dyn) W.dyn.push(g);
  return g;
}

function solid(W, g, s) {
  s.g = g; s.n = W.solids.length; s.lx ??= 0; s.ly ??= 0; s.lz ??= 0; s.lyaw ??= 0; s.walk ??= true; s.open ??= !!g.p.open; s.thick ??= g.p.thick ?? .6; s.seen = 0;
  g.solids.push(s); W.solids.push(s); place(s);
  if (!g.dyn) bucket(W, s);
  return s;
}

function place(s) {                        // world transform of a solid from its group's
  const g = s.g, c = Math.cos(g.yaw), n = Math.sin(g.yaw);
  s.x = g.x + s.lx * c + s.lz * n; s.z = g.z - s.lx * n + s.lz * c; s.y = g.y + s.ly; s.yaw = g.yaw + s.lyaw;
  s.c = Math.cos(s.yaw); s.s = Math.sin(s.yaw);
}

function bbox(s) {                         // [x0, z0, x1, z1] in the world
  if (s.kind !== 'rect') { const r = s.kind === 'round' ? s.r1 : s.r + s.w / 2; return [s.x - r, s.z - r, s.x + r, s.z + r]; }
  const xs = [], zs = [];
  for (const lx of [-s.hw, s.hw]) for (const lz of [s.z0, s.z1]) { xs.push(s.x + lx * s.c + lz * s.s); zs.push(s.z - lx * s.s + lz * s.c); }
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
  if (list) for (let i = 0; i < list.length; i++) { const s = list[i]; if (s.g.on && f(s)) return true; }
  for (let i = 0; i < W.dyn.length; i++) { const g = W.dyn[i]; if (!g.on) continue; for (let k = 0; k < g.solids.length; k++) if (f(g.solids[k])) return true; }
  return false;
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

// movers and blinkers are pure functions of the floor's time
function animate(W, t) {
  for (const g of W.dyn) {
    if (g.move && !g.held) { const u = moverU(g.move, t), h = g.home, to = g.move.to; setGroup(g, h.x + to[0] * u, h.y + to[1] * u, h.z + to[2] * u, h.yaw); }
    if (g.blink && !g.held) { const left = blinkLeft(g.blink, t); g.on = left > 0; g.flash = left > 0 && left < .8; }
  }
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
  if (s.kind === 'rect') {
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
    if (lx >= -s.hw - E && lx <= s.hw + E && lz >= s.z0 - E && lz <= s.z1 + E) out[n++] = s.ramp ? s.y + rampY(s.ramp, lz) : s.y;
  } else if (s.kind === 'round') {
    const d = Math.hypot(dx, dz);
    if (d >= s.r0 - E && d <= s.r1 + E) out[n++] = s.y;
  } else {
    const d = Math.hypot(dx, dz);
    if (Math.abs(d - s.r) <= s.w / 2 + E) turns(s, Math.atan2(dx, dz) - s.yaw, f => out[n++] = s.y + helixY(s, f));
  }
  return n;
}

const under = (s, top) => s.bot !== undefined ? s.y + s.bot : top - s.thick;

// signed distance in plan from (x, z) to the footprint, and the upper faces at the nearest point
function reach(s, x, z) {
  const dx = x - s.x, dz = z - s.z;
  if (s.kind === 'rect') {
    const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, qx = Math.abs(lx) - s.hw, qz = Math.abs(lz - (s.z0 + s.z1) / 2) - (s.z1 - s.z0) / 2;
    out[0] = s.ramp ? s.y + rampY(s.ramp, clamp(lz, s.z0, s.z1)) : s.y; out.n = 1;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
  }
  const d = Math.hypot(dx, dz);
  if (s.kind === 'round') { out[0] = s.y; out.n = 1; return s.r0 > 0 ? Math.max(d - s.r1, s.r0 - d) : d - s.r1; }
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

const walkEdge = (G, a, b, diag, skip) => {
  if (Math.abs(G.y[a] - G.y[b]) > (diag ? .57 : .47)) return false;
  const x = (G.x[a] + G.x[b]) / 2, z = (G.z[a] + G.z[b]) / 2, y = (G.y[a] + G.y[b]) / 2;
  return stands(G.W, x, z, y - STEP, y + STEP) && !blockedAt(G.W, x, z, RAD, y + KERB, y + TALL, null, skip);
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
    if (to >= 0 && Math.abs(G.y[to] - p.to[1]) < .6) nodesNear(G, g.x, g.z, 1.1, (n, d) => { if (d <= 1.1 && Math.abs(G.y[n] - g.y) < .6) link(G, n, to); });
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
    if (!['deck', 'disc', 'ramp', 'path', 'helix', 'block', 'column', 'pad'].includes(p.k)) { err(`unknown piece kind '${p.k}'`); continue; }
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
        if (!s.walk || s.gate) return false;
        const dx = x - s.x, dz = z - s.z;           // only clearly inside, so touching edges do not count
        if (s.kind === 'rect') { const lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) > s.hw - .05 || lz < s.z0 + .05 || lz > s.z1 - .05) return false; }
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
  for (const end_ of [1, 0]) {                        // lifts at their far end, then at home
    for (const g of W.dyn) if (g.move) { const h = g.home, to = g.move.to; setGroup(g, h.x + to[0] * end_, h.y + to[1] * end_, h.z + to[2] * end_, h.yaw); }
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
    if (p.open || p.move || (p.k !== 'ramp' && p.k !== 'path')) continue;
    const P = p.k === 'ramp' ? [p.a, p.b] : p.pts, n = P.length - 1;
    for (const [a, b] of [[P[0], P[1]], [P[n], P[n - 1]]]) { const L = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1; end(g, a[0], a[1], a[2], (a[0] - b[0]) / L, (a[2] - b[2]) / L); }
  }

  // things that must stand on a floor
  const floored = (pt, what, tol = .5) => { if (pt && !stands(W, pt[0], pt[2], pt[1] - tol, pt[1] + tol)) err(`${what} ${fmt(...pt)} is not on a floor`); };
  floored(map.start, 'start');
  if (climb) { floored(map.exit, 'exit'); if (!map.exit) err('climb map has no exit'); }
  (map.checkpoints ?? []).forEach((c, i) => floored(c, `checkpoint ${i}`));
  for (const d of map.gates ?? []) floored([d.x, d.y, d.z], `gate ${d.id}`);
  for (const { p } of W.pads) { floored([p.x, p.y, p.z], 'pad'); if (p.to) floored(p.to, 'pad landing'); }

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

export function createLayers(THREE, scene, kit, { emit, tone, castles, castlePieces } = {}) {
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
        if (mat === kit.MATS.world || mat === kit.MATS.body) { mesh.castShadow = true; mesh.receiveShadow = true; }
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
  function edge(C, w, s, F, pts, pal, look) {
    const rail = [];
    let run = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], mx = (a.l[0] + b.l[0]) / 2 + a.n[0] * .3, mz = (a.l[1] + b.l[1]) / 2 + a.n[1] * .3;
      const [wx, wz] = F.world(mx, mz);
      if (beyond(C, wx, wz, s.y + (a.y + b.y) / 2, s)) { if (run.length) rail.push(run), run = []; continue; }
      if (!run.length) run.push(a);
      run.push(b);
    }
    if (run.length) rail.push(run);
    const put = (p, inset) => F.at(p.l[0] - p.n[0] * inset, p.l[1] - p.n[1] * inset);
    for (const r of rail) {
      if (s.open) {                                    // no curb: broken teeth hang under the lip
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
        const sec = (lz, l, r) => ({ l: F.at(l, lz), r: F.at(r, lz), y: ym ?? Y(lz), b: Y(lz) - s.thick });
        if (stairs) risers(w, F.at(-hw, a), F.at(hw, a), prev ?? Y(a), ym ?? Y(a), F.at(0, a - 1), F.at(0, a + 1), pal);
        prev = ym ?? Y(b);
        for (let c = 0; c < cols.length; c++) {
          const [x0, x1] = cols[c], S = [sec(a, x0, x1), sec(b, x0, x1)];
          w.face([[S[0].l[0], S[0].y, S[0].l[1]], [S[0].r[0], S[0].y, S[0].r[1]], [S[1].r[0], S[1].y, S[1].r[1]], [S[1].l[0], S[1].y, S[1].l[1]]], [0, 1, 0], shadeOf(i, cols[c][2], (a + b) / 2), pal.pattern);
        }
        if (planks) { const p = F.at(0, a + .025); w.box(p[0], (ym ?? Y(a)) + .004, p[1], .05, .006, hw * 2 - .1, shade(pal.top, .55), 'plain', 0, Math.atan2(F.at(1, 0)[0] - F.at(0, 0)[0], F.at(1, 0)[1] - F.at(0, 0)[1]), 0); }
        const S = [sec(a, -hw, hw), sec(b, -hw, hw)];
        sides(w, S, pal);
        if (stairs) {                                    // a bright nosing on every step
          const p = F.at(0, R.dy > 0 ? a + .07 : b - .07), side = F.at(1, 0), o = F.at(0, 0);
          w.box(p[0], (ym ?? Y(a)) + .006, p[1], .11, .012, hw * 2 - .5, pal.trim, 'plain', 0, Math.atan2(side[0] - o[0], side[1] - o[1]), 0);
        }
      }
      if (stairs) risers(w, F.at(-hw, s.z1), F.at(hw, s.z1), prev, Y(s.z1), F.at(0, s.z1 - 1), F.at(0, s.z1 + 1), pal);
      for (const [lz, dir] of [[z0, -1], [s.z1, 1]]) {   // end caps
        const l = F.at(-hw, lz), r = F.at(hw, lz), f = F.at(0, lz + dir), o = F.at(0, lz), y = Y(lz);
        w.face([[l[0], y, l[1]], [r[0], y, r[1]], [r[0], y - .16, r[1]], [l[0], y - .16, l[1]]], [f[0] - o[0], 0, f[1] - o[1]], shade(pal.trim, .9));
        w.face([[l[0], y - .16, l[1]], [r[0], y - .16, r[1]], [r[0], y - s.thick, r[1]], [l[0], y - s.thick, l[1]]], [f[0] - o[0], 0, f[1] - o[1]], pal.side, pal.sideKind);
      }
      if (look === 'branch') for (let lz = z0 + .6; lz < s.z1 - .3; lz += 1.1) {
        for (const e of [-1, 1]) { const p = F.at(e * (hw - .04), lz), n = noise(p[0], p[1]); w.box(p[0], Y(lz) - s.thick * .55, p[1], .34 + n * .2, s.thick * .8, .8, shade(pal.side, .85 + n * .3), 'bark', 0, F.local ? s.lyaw : s.yaw, e * .2); }
        const p = F.at((noise(lz, s.n) - .5) * hw, lz); w.box(p[0], Y(lz) + .006, p[1], .12, .008, 1, shade(pal.top, .72), 'bark', sloped ? -Math.atan2(Y(lz + .5) - Y(lz - .5), 1) : 0, F.local ? s.lyaw : s.yaw, 0);
      }
      keel(C, w, s, F, pal, look, hw, z0, d, Y);
    } else wall(C, w, s, F, pal, hw, z0, d, jit);
    if (s.walk) {
      const line = (from, to, normal) => {
        const len = Math.hypot(to[0] - from[0], to[1] - from[1]), m = Math.max(1, Math.round(len / .75));
        const marks = new Set(Array.from({ length: m + 1 }, (_, i) => i / m));
        if (sloped && from[1] !== to[1]) for (const b of [R.fa, R.len - R.fb]) { const u = (b - from[1]) / (to[1] - from[1]); if (u > .02 && u < .98) marks.add(u); }
        return [...marks].sort((a, b) => a - b).map(u => { const l = [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u]; return { l, n: normal, y: s.ramp ? rampY(s.ramp, l[1]) : 0 }; });
      };
      for (const pts of [line([-hw, z0], [-hw, s.z1], [-1, 0]), line([hw, z0], [hw, s.z1], [1, 0]), line([-hw, z0], [hw, z0], [0, -1]), line([-hw, s.z1], [hw, s.z1], [0, 1])]) edge(C, w, s, F, pts, pal, look);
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
        if (!clear(x, z, floorY, bottom - .3, s)) continue;
        const foot = floorY - 3, H = bottom - foot, r = clamp(half * .3, .45, 1.1);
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

  function drawGroup(C, w, g) {
    if (g.p.hide) return;
    const pal = paletteOf(C.W.map, g.p), look = g.p.look ?? (g.p.k === 'block' || g.p.k === 'column' ? null : 'stone');
    for (const s of g.solids) {
      if (s.gate) continue;
      const F = frameOf(s, g.dyn);
      const jit = -(s.part === 'land' ? 0 : s.ramp ? .012 : s.kind === 'helix' ? .016 : s.bot !== undefined ? .002 : .006) - (s.n % 3) * .0022;
      if (s.kind === 'rect') drawRect(C, w, s, F, pal, look, jit);
      else if (s.kind === 'round') drawRound(C, w, s, F, pal, look, jit);
      else drawHelix(C, w, s, F, pal, look, jit);
    }
    holds(C, w, g);
  }

  // a piece that can move gets a mesh of its own, built around its origin
  function ownMesh(C, g) {
    const root = new THREE.Group(), w = writer(); C.root.add(root);
    drawGroup(C, w, g);
    const mesh = w.mesh(root, kit.MATS.world);
    root.position.set(g.x, g.y, g.z); root.rotation.y = g.yaw; root.visible = g.on;
    if (g.p.move && !g.p.hide) {                        // a glowing keel strip marks what moves
      const l = writer(), s = g.solids[0];
      if (s.kind === 'rect') for (const e of [-1, 1]) { l.box(s.lx + e * (s.hw + .02), s.ly - s.thick * .6, s.lz + (s.z0 + s.z1) / 2, .05, .09, (s.z1 - s.z0) * .7, '#ffd66a'); l.box(s.lx, s.ly - s.thick * .6, s.lz + (e < 0 ? s.z0 - .02 : s.z1 + .02), s.hw * 1.4, .09, .05, '#ffd66a'); }
      else if (s.kind === 'round') for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; l.box(s.lx + Math.sin(a) * (s.r1 + .02), s.ly - s.thick * .6, s.lz + Math.cos(a) * (s.r1 + .02), .4, .09, .05, '#ffd66a', 'plain', 0, a, 0); }
      l.mesh(root, kit.MATS.worldGlow);
    }
    C.dynViews.push({ g, root, mesh });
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
        b.mesh(g, kit.MATS.world); l.mesh(g, kit.MATS.worldGlow);
        return g;
      },
      anim(f) { C.anims.push(f); },
      R: rand, rr: (lo, hi) => lo + rand() * (hi - lo), pick: list => list[rand() * list.length | 0],
      sparkle(x, y, z, spread, colors, perSecond, up = .4) { C.emitters.push({ kind: 'spark', x, y, z, spread, colors, rate: perSecond, up, acc: rand() }); },
      smoke(x, y, z, colors, rate) { C.emitters.push({ kind: 'smoke', x, y, z, colors, rate, acc: rand() }); },
      fire(x, y, z, colors, big = 1) { C.fires.push({ x, y, z, colors: Array.isArray(colors) ? colors : [colors], big: big === true ? 1.7 : big || 1, t: rand() * 9 }); C.emitters.push({ kind: 'ember', x, y: y + .3, z, colors, rate: 2.5, acc: rand() }); },
      drip(x, y, z, color) { C.emitters.push({ kind: 'drip', x, y, z, colors: color, rate: .8, acc: rand() }); }
    };
    return { a, finish: () => { far.mesh(C.root, kit.MATS.body); } };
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
  let time = 0, focusY = 0, terrace = null;
  const bodies = new WeakMap();                       // per-goblin memory: take-off, lift, checkpoint
  const mem = body => { let m = bodies.get(body); if (!m || m.map !== cur?.W) bodies.set(body, m = { map: cur?.W, air: false, base: body.y, peak: body.y, free: true, on: null, anchor: null, cp: null, cool: null, fly: null, last: null }); return m; };
  const eye = { x: 0, z: 0 };

  L.load = (map, R) => {
    L.clear();
    const rand = R ?? lcg(layerSeed);
    const W = compile(map, castlePieces);
    const C = cur = { W, probes: [W], root: new THREE.Group(), own: [], timed: [], chunks: new Map(), anims: [], emitters: [], fires: [], dynViews: [], padViews: [], gateViews: [], castleViews: [], frame: 0, graph: null, routeGraph: null };
    scene.add(C.root);
    L.map = map; L.theme = map.theme ?? null; L.active = true; time = 0; terrace = null; focusY = map.start?.[1] ?? 0;
    // edges near a lift's far dock need no curb either
    const ghosts = { grid: new Map(), dyn: [] };
    for (const g of W.groups) if (g.move) { const to = g.move.to, gg = { ...g, x: g.home.x + to[0], y: g.home.y + to[1], z: g.home.z + to[2], on: true, solids: [] }; gg.solids = g.solids.map(s => { const c = { ...s, g: gg }; place(c); return c; }); ghosts.dyn.push(gg); }
    C.probes.push(ghosts);
    animate(W, 0);
    const blinking = W.dyn.filter(g => g.blink || !g.on);
    const was = blinking.map(g => g.on); blinking.forEach(g => { if (g.blink) g.on = true; });
    for (const g of W.dyn) if (g.move) setGroup(g, g.home.x, g.home.y, g.home.z, g.home.yaw);
    const seeded = lcg(Math.floor(rand() * 2147483000));
    const art = artContext(C, seeded);
    const chunkOf = g => { const s = g.solids?.[0] ?? g.g; const key = Math.floor((s.x + 48) / 32) + ',' + Math.floor((s.z + 48) / 32); let c = C.chunks.get(key); if (!c) C.chunks.set(key, c = { lit: writer(), glow: writer() }); return c.lit; };
    const ranges = [];
    for (const g of W.groups) {
      if (!g.solids.length || W.gates.some(q => q.g === g)) continue;
      if (g.dyn) { ownMesh(C, g); continue; }
      const w = chunkOf(g), from = w.size;
      drawGroup(C, w, g);
      if (g.id !== undefined) ranges.push({ g, w, from, to: w.size });
    }
    blinking.forEach((g, i) => g.on = was[i]);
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
    for (const c of C.chunks.values()) { meshes.set(c.lit, c.lit.mesh(C.root, kit.MATS.world)); c.glow.mesh(C.root, kit.MATS.worldGlow); }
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

  const dummy = new THREE.Object3D();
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
      const g = v.g;
      v.root.visible = g.on; v.root.position.set(g.x, g.y, g.z); v.root.rotation.y = g.yaw;
      if (v.mesh) v.mesh.material = g.flash && Math.floor(time * 9) % 2 ? kit.MATS.worldGlow : kit.MATS.world;
    }
    for (const v of C.gateViews) { if (v.gate.open && v.gate.t < 1) v.gate.t = Math.min(1, v.gate.t + dt / 1.1); poseGate(v); }
    for (const v of C.padViews) {
      const g = v.pad.g; v.root.position.set(g.x, g.y, g.z); v.root.visible = g.on;
      v.kick += dt;
      if (v.kind === 'gust') { v.top.rotation.y += dt * 3.2; if (dt && Math.random() < dt * 10) puff(g.x + Math.random() - .5, g.y + .3, g.z + Math.random() - .5, ['#ffffff', '#bfe8ff'], { n: 1, speed: .3, up: 4, g: -1, life: .9, size: .09 }); }
      else v.top.position.y = v.kick < .6 ? Math.sin(v.kick * 22) * .28 * (1 - v.kick / .6) : Math.sin(time * 2.6 + g.x) * .025;
    }
  }

  L.update = (dt, t) => {
    if (!cur) return;
    const C = cur;
    time = t ?? time + dt; C.frame++;
    animate(C.W, time);
    syncViews(C, dt);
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
  L.setTerrace = id => { terrace = id == null ? null : (typeof id === 'number' ? L.map?.terraces?.[id] : L.map?.terraces?.find(t => t.id === id)) ?? null; };
  L.focus = y => { focusY = y; };
  L.ground = (x, z, y) => { if (!cur) return null; const g = topIn(cur.W, x, z, -Infinity, y + STEP); return g ? { y: g.y, piece: g.s.g.p } : null; };
  L.ceiling = (x, z, y) => cur ? ceilingAt(cur.W, x, z, y) : Infinity;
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
  // stick to whatever lift or event piece is underfoot
  function carry(body, m) {
    const a = m.anchor;
    if (!a) return;
    const g = a.g;
    if (!g.on) { m.anchor = null; return; }
    if (g.x === a.x && g.y === a.y && g.z === a.z && g.yaw === a.yaw) return;
    if (!m.air || topIn(cur.W, body.x, body.z, -Infinity, body.y + STEP)?.s.g === g || topIn(cur.W, body.x - (g.x - a.x), body.z - (g.z - a.z), -Infinity, body.y + STEP + Math.abs(g.y - a.y))?.s.g === g) {
      const t = g.yaw - a.yaw, c = Math.cos(t), n = Math.sin(t), dx = body.x - a.x, dz = body.z - a.z;
      body.x = g.x + dx * c + dz * n; body.z = g.z - dx * n + dz * c;
      if (!m.air) body.y += g.y - a.y;
      if (m.last) { m.last.x = body.x; m.last.y = body.y; m.last.z = body.z; }
    }
    a.x = g.x; a.y = g.y; a.z = g.z; a.yaw = g.yaw;
  }
  const hook = (m, s) => { const g = s?.g; if (g && (g.dyn || g.id !== undefined)) { if (m.anchor?.g !== g) m.anchor = { g, x: g.x, y: g.y, z: g.z, yaw: g.yaw }; } else m.anchor = null; };

  // a goblin that was placed somewhere else by the game starts fresh
  function settle(body, m) {
    if (m.last && Math.hypot(body.x - m.last.x, body.y - m.last.y, body.z - m.last.z) > 2.5) { m.air = false; m.fly = null; m.anchor = null; m.on = null; m.peak = body.y; m.base = body.y; m.free = true; }
    (m.last ??= {}).x = body.x; m.last.y = body.y; m.last.z = body.z;
  }

  const supported = (x, z, lo, hi) => { let n = 0; for (let k = 0; k < 5; k++) if (stands(cur.W, x + SAMPLES[k][0], z + SAMPLES[k][1], lo, hi)) n += k ? 1 : 8; return n; };

  function tryStep(body, m, x, z, r) {
    const air = m.air, feet = body.y;
    if (blockedAt(cur.W, x, z, r, feet + (air ? LAND : KERB), feet + TALL, body)) return false;
    const free = air ? m.free : m.on?.open;
    if (free) return true;
    const base = air ? m.base : feet, lo = base - STEP, hi = Math.max(feet, base) + STEP;
    const next = supported(x, z, lo, hi);
    if (next === 12) return true;
    const now = supported(body.x, body.z, lo, hi);
    return now < 12 && next >= 8 && next >= now;       // already over an edge: let it walk back on
  }

  const SLIDES = [.35, -.35, .7, -.7, 1.05, -1.05, 1.38, -1.38];
  L.move = (body, dx, dz, r = RAD) => {
    if (!cur) return { hit: false };
    const m = mem(body);
    settle(body, m);
    carry(body, m);
    if (m.fly) return { hit: false };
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
    m.last.x = body.x; m.last.y = body.y; m.last.z = body.z;
    eye.x = body.x; eye.z = body.z;
    return { hit };
  };

  L.jump = (body, vy = 6) => {
    if (!cur) return false;
    const m = mem(body);
    settle(body, m);
    if (m.air || m.fly) return false;
    const g = topIn(cur.W, body.x, body.z, body.y - STEP, body.y + STEP);
    if (!g && !m.on) return false;
    body.vy = vy; m.air = true; m.base = m.peak = body.y; m.free = !!(g?.s ?? m.on)?.open; m.hop = g?.s ?? m.on;
    return true;
  };

  function findCheckpoint(body, m) {
    const map = L.map;
    for (const c of map.checkpoints ?? []) if (Math.hypot(body.x - c[0], body.z - c[2]) < 3.5 && Math.abs(body.y - c[1]) < 1.2) { m.cp = c; return; }
    for (const t of map.terraces ?? []) if (Math.abs(body.x - t.x) < t.w / 2 && Math.abs(body.z - t.z) < t.d / 2 && Math.abs(body.y - t.y) < .3) m.cp = [t.x, t.y, t.z];
  }
  function safeSpot(cp) {
    const has = p => p && topIn(cur.W, p[0], p[2], p[1] - 1, p[1] + 1);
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
    puff(g.x, g.y + .5, g.z, p.kind === 'leaf' ? ['#8ae85a', '#fff2a8'] : p.kind === 'gust' ? ['#ffffff', '#bfe8ff'] : ['#ffd66a', '#ff5a6a', '#fff'], { n: 26, speed: 4, up: 6, life: .8, size: .14 });
    sing(180, p.kind === 'gust' ? 700 : 900, .35, p.kind === 'spring' || !p.kind ? 'square' : 'sine', .13);
  }

  L.physics = (body, dt) => {
    const res = { landed: false, fell: false, pad: null };
    if (!cur) return res;
    const m = mem(body);
    settle(body, m);
    carry(body, m);
    body.vy ??= 0;
    eye.x = body.x; eye.z = body.z;
    const done = () => { m.last.x = body.x; m.last.y = body.y; m.last.z = body.z; return res; };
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
    // movers that drive into a goblin push it out
    for (const g of cur.W.dyn) if (g.move && g.on && m.anchor?.g !== g) for (const s of g.solids) {
      const sd = reach(s, body.x, body.z);
      if (sd >= RAD) continue;
      let hit = false;
      for (let k = 0; k < out.n; k++) if (out[k] > body.y + STEP && under(s, out[k]) < body.y + TALL) hit = true;
      if (!hit) continue;
      const ax = reach(s, body.x + .05, body.z) - sd, az = reach(s, body.x, body.z + .05) - sd, len = Math.hypot(ax, az);
      if (len > 1e-4) { const push = Math.min(.5, RAD - sd), x = body.x + ax / len * push, z = body.z + az / len * push; if (supported(x, z, body.y - STEP, body.y + STEP) >= 8) { body.x = x; body.z = z; } }
    }
    if (!m.air) {
      if (body.vy > 0) { m.air = true; m.base = m.peak = body.y; m.free = !!m.on?.open; m.hop = null; }
      else {
        const g = topIn(cur.W, body.x, body.z, body.y - STEP, body.y + STEP);
        if (g) {
          body.y = g.y; body.vy = 0; m.on = g.s; hook(m, g.s);
          if (!g.s.g.dyn) findCheckpoint(body, m);
          let onPad = false;
          for (const pad of cur.W.pads) {
            if (!pad.g.on) continue;
            const d = Math.hypot(body.x - pad.g.x, body.z - pad.g.z), level_ = Math.abs(body.y - pad.g.y) <= .6;
            if (m.cool === pad && level_ && d <= 1.4) onPad = true;
            else if (level_ && d <= 1.1 && m.cool !== pad) { launch(body, m, pad); res.pad = pad.p; return done(); }
          }
          if (!onPad) m.cool = null;
          return done();
        }
        m.air = true; m.hop = null; m.base = m.peak = body.y; m.free = m.on ? (!!m.on.open || !m.on.g.on || !!m.on.g.blink) : true; body.vy = Math.min(0, body.vy);
      }
    }
    for (let left = dt; left > 1e-6;) {                 // small slices, swept: nothing is skipped at any frame rate
      const h = Math.min(left, 1 / 60); left -= h;
      const y0 = body.y, was = body.vy;
      body.vy = Math.max(was - GRAV * h, -32);
      let y1 = y0 + (was + body.vy) / 2 * h;
      if (body.vy > 0 || was > 0) { const c = ceilingAt(cur.W, body.x, body.z, y0 + .5); if (y1 + 1.5 > c) { y1 = Math.max(y0, c - 1.5); body.vy = 0; } }
      if (body.vy <= 0) {
        let g = topIn(cur.W, body.x, body.z, y1 - 1e-3, y0 + LAND);
        if (!g) { const d = topIn(cur.W, body.x, body.z, y1 - 1e-3, y0 + STEP); if (d?.s.g.dyn) g = d; }   // a lift coming up to meet you
        // a hop that only just misses another ledge still catches its lip
        if (!g && m.hop && m.free) for (let k = 0; k < 8 && !g; k++) {
          const x = body.x + Math.sin(k * .785) * RAD, z = body.z + Math.cos(k * .785) * RAD, lip = topIn(cur.W, x, z, y1 - 1e-3, y0 + LAND, s => s === m.hop);
          if (lip) { g = lip; body.x = x; body.z = z; }
        }
        if (g) {
          const drop = m.peak - g.y;
          body.y = g.y; body.vy = 0; m.air = false; m.on = g.s; m.hop = null; hook(m, g.s);
          res.landed = true;
          if (drop > DROP) { res.fell = 'hard'; res.drop = drop; puff(body.x, g.y + .1, body.z, ['#d8d0c0', '#ffffff'], { n: 24, speed: 4.5, up: 1.5, life: .6, size: .2 }); sing(120, 50, .25, 'sawtooth', .14); }
          if (!g.s.g.dyn) findCheckpoint(body, m);
          return done();
        }
      }
      body.y = y1; m.peak = Math.max(m.peak, y1);
      if (body.y < cur.W.floorY + 1) { res.fell = 'void'; res.drop = m.peak - body.y; respawn(body, m); return done(); }
    }
    return done();
  };

  /* ---------- monsters ---------- */
  const terraceOf = m => L.map?.terraces?.find(t => Math.abs(m.x - t.x) <= t.w / 2 + .1 && Math.abs(m.z - t.z) <= t.d / 2 + .1 && Math.abs((m.y ?? t.y) - t.y) < .6);
  L.walk = (mob, tx, tz, speed, dt) => {
    if (!cur) return false;
    mob.y ??= L.heightAt(mob.x, mob.z);
    const r = clamp(mob.r ?? mob.radius ?? RAD, .2, .8), T_ = terraceOf(mob);
    const leash = (x, z) => !T_ || ((Math.abs(x - T_.x) <= T_.w / 2 - .35 || Math.abs(x - T_.x) < Math.abs(mob.x - T_.x)) && (Math.abs(z - T_.z) <= T_.d / 2 - .35 || Math.abs(z - T_.z) < Math.abs(mob.z - T_.z)));
    const lifts = s => !!s.g.move || !!s.g.blink;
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
    return moved;
  };

  L.route = (from, to, max = 12) => {
    if (!cur) return [];
    let G = cur.routeGraph;
    if (!G) {                                           // walking only; gates are checked as they stand
      G = cur.routeGraph = newGraph(cur.W);
      const still = s => !!s.gate || !!s.g.move || !!s.g.blink;
      const off = cur.W.dyn.filter(g => g.move || g.blink), was = off.map(g => g.on); off.forEach(g => g.on = false);
      sample(G, cur.W.solids.filter(s => !still(s)), s => s.gate, 0, null, true);
      off.forEach((g, i) => g.on = was[i]);
    }
    const a = closestNode(G, from.x, from.y, from.z), b = closestNode(G, to.x, to.y, to.z);
    if (a < 0 || b < 0) return [];
    const shut = n => cur.W.gates.some(q => !q.open && Math.abs(G.y[n] - q.d.y) < 1.5 && q.g.solids.some(s => reach(s, G.x[n], G.z[n]) < RAD));
    const res = search(G, a, b, { cost: n => shut(n) ? 1e6 : 1 });
    const end = res.found >= 0 ? b : res.closest;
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
      while (j + 1 < path.length && j - i < 24 && straight(path[i], path[j + 1])) j++;
      pts.push({ x: G.x[path[j]], y: G.y[path[j]], z: G.z[path[j]] }); i = j;
    }
    return pts;
  };

  /* ---------- the drop-in floor for missions and crawl ---------- */
  L.area = (id, R) => {
    const map = L.map, k = typeof id === 'number' ? id : map?.terraces?.findIndex(t => t.id === id);
    const t = map?.terraces?.[k];
    if (!t || !cur) return null;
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
    const areas = (map.terraces ?? []).map((t, k) => L.area(k, R));
    const gates = (map.gates ?? []).map((d, k) => {
      const cells = [], seen = new Set();
      for (let u = -d.w / 2; u <= d.w / 2 + .01; u += .5) { const c = [toCell(d.x + Math.cos(d.yaw ?? 0) * u), toCell(d.z - Math.sin(d.yaw ?? 0) * u)], s = c.join(); if (!seen.has(s)) { seen.add(s); cells.push(c); } }
      const [i, j] = cell([d.x, d.y, d.z]);
      return { k, cells, i, j, x: d.x, z: d.z };
    });
    const spots = [...(map.secrets ?? []).map(cell), ...areas.flatMap(a => a ? a.slots.slice(0, 2) : [])];
    const start = cell(map.start ?? [0, 0, 0]);
    return { g, start, exit: map.exit ? cell(map.exit) : start, hazards: [], spots, land: { pits: new Set(), bridges: new Set(), props: new Map() }, terrain: (x, z) => L.heightAt(x, z), N, areas, gates, nooks: [] };
  };

  L.openGate = (k, instant) => {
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
  L.camera = (body, yaw, vel) => {
    const none = { yaw: null, pitch: null, dist: null };
    if (!cur) return none;
    let zone = null, best = Infinity;
    for (const z of L.map.zones ?? []) {
      const d = Math.hypot(body.x - z.x, body.z - z.z);
      if (d <= z.r && Math.abs(body.y - z.y) <= (z.h ?? 3) && d < best) { best = d; zone = z; }
    }
    if (!zone) return none;
    const res = { yaw: typeof zone.yaw === 'number' ? zone.yaw : null, pitch: zone.pitch ?? null, dist: zone.dist ?? null };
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
  };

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
